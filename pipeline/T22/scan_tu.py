#!/usr/bin/env python3
"""T22 stage 1: per-TU driver-model scan with libclang (runs inside kernel-city/t2-build:llvm).

Use `drivers.py scan`, which starts the container; this file is what runs inside it.
It parses the .c entries of compile_commands.json whose main file mentions a driver
structure (regex prefilter, see PREFILTER) and writes one JSON document per TU to
$KC_BUILD_ROOT/t22-cache/<arch>-<config>/ (T7's and T8's caches are not touched).

Flags come from T7's extract_tu.clang_args, and T8's scan_indirect.Scanner is reused
for struct naming, expression stripping and the member-call sites, so struct keys
("<name>|<file>:<line>") are the same as T8's.

Per TU it records (all positions are expansion locations, as T7/T8 do):

  records   struct keys that are "driver structures": `device_driver` itself, or a
            struct with an embedded (not pointer) `struct device_driver` member
  vars      file-scope variables, with their initialiser flattened to dotted field
            paths, of four kinds:
              driver  a driver structure (or an array of them, e.g. phy_driver[])
              bus     a struct bus_type
              table   an array of *_device_id / amba_id (match tables)
              group   an array of pointers to driver structures
                      (platform_register_drivers)
            values: {"f": [fn, target, static], "sk": struct_key}  function
                    {"s": "text"}                                 string literal
                    {"v": [var, file, line]}                      &var / var
  regs      calls in a function body that pass a driver/group variable:
            [caller_file, caller, caller_start, caller_spelled, callee, line, token, var, var_file, var_line]
            token = the identifier written at the call's expansion location, i.e. the
            macro used (module_platform_driver, i2c_add_driver) or the function itself
  fnargs    functions passed as call arguments (callbacks, e.g. bus_for_each_dev(...,
            __driver_attach)): [caller_file, caller, caller_start, callee, line, fn, target, static]
  bus_sets  `x.bus = &some_bus_type` in a function body:
            [fn_file, fn, fn_start, [driver struct keys of the fn's pointer params], bus, bus_file, bus_line]
  macros    initcall / driver-registration / *_DECLARE macro uses in the main file:
            [macro, first identifier argument, line]
  sites     T8's member-call sites, kept for driver structures and bus_type
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import time
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "T7"))
sys.path.insert(0, str(HERE.parent / "T8"))
import extract_tu  # noqa: E402  (T7: clang_args, _rel, name_spelled)
import scan_indirect  # noqa: E402  (T8: Scanner)

SCAN_VERSION = "t22-1"
PREFILTER = re.compile(rb"_driver\b|device_id\b|\bamba_id\b|bus_type\b|_DECLARE\s*\(")
MACRO_RX = re.compile(r"^(module_init|module_exit|\w*initcall\w*|module_\w*driver\w*|builtin_\w*driver\w*|"
                      r"\w+_DECLARE|OF_DECLARE_\d|MODULE_DEVICE_TABLE)$")
MAX_ENTRIES = 4000

# ---------------------------------------------------------------- pure helpers


def cache_name(rel: str, args: list[str]) -> str:
    h = hashlib.sha1("\0".join([SCAN_VERSION, rel, *args]).encode()).hexdigest()[:16]
    return rel.replace("/", "__") + "." + h + ".json"


_ESC = {"n": "\n", "t": "\t", "r": "\r", "0": "\0", "\\": "\\", '"': '"', "'": "'", "a": "\a", "b": "\b",
        "f": "\f", "v": "\v"}


def decode_c_string(spelling: str) -> str | None:
    """Value of a C string literal as written ("a" "b" concatenated, simple escapes).
    Returns None for prefixed (L"", u8"") or malformed literals."""
    out, i, n = [], 0, len(spelling)
    seen = False
    while i < n:
        ch = spelling[i]
        if ch.isspace():
            i += 1
            continue
        if ch != '"':
            return None
        seen = True
        i += 1
        while i < n and spelling[i] != '"':
            c = spelling[i]
            if c == "\\" and i + 1 < n:
                e = spelling[i + 1]
                if e == "x":
                    m = re.match(r"[0-9a-fA-F]+", spelling[i + 2:])
                    if not m:
                        return None
                    out.append(chr(int(m.group(0), 16) & 0xFF))
                    i += 2 + len(m.group(0))
                    continue
                if e in "01234567":
                    m = re.match(r"[0-7]{1,3}", spelling[i + 1:])
                    out.append(chr(int(m.group(0), 8)))
                    i += 1 + len(m.group(0))
                    continue
                out.append(_ESC.get(e, e))
                i += 2
                continue
            out.append(c)
            i += 1
        if i >= n:
            return None
        i += 1
    return "".join(out) if seen else None


def ident_at(data: bytes, line: int, col: int) -> str | None:
    """The C identifier starting at (1-based) line/column of a file's bytes."""
    if line < 1 or col < 1:
        return None
    pos = 0
    for _ in range(line - 1):
        pos = data.find(b"\n", pos)
        if pos < 0:
            return None
        pos += 1
    m = re.match(rb"[A-Za-z_][A-Za-z0-9_]*", data[pos + col - 1:pos + col - 1 + 128])
    return m.group(0).decode() if m else None


def is_table_record(name: str | None) -> bool:
    return bool(name) and (name.endswith("device_id") or name == "amba_id")


# ---------------------------------------------------------------- libclang part

_ci = None
_seen: set = set()
_text_cache: dict = {}


def _init(libfile: str):
    global _ci
    import clang.cindex as ci
    ci.Config.set_library_file(libfile)
    _ci = ci


def _text(path: str) -> bytes:
    t = _text_cache.get(path)
    if t is None:
        if len(_text_cache) > 2000:
            _text_cache.clear()
        t = _text_cache[path] = Path(path).read_bytes()
    return t


class DriverScanner(scan_indirect.Scanner):
    def __init__(self, ci, directory, src):
        super().__init__(ci, directory, src)
        self.driverish: dict = {}   # record decl hash -> struct key or None
        self.records: dict = {}     # struct key -> {"name": ...}
        self.T = ci.TypeKind

    # ---- types
    def record_decl(self, t):
        t = t.get_canonical()
        if t.kind != self.T.RECORD:
            return None
        return t.get_declaration()

    def record_key(self, decl) -> str | None:
        name = scan_indirect.clean_record_name(decl.spelling) or scan_indirect.clean_record_name(decl.type.spelling)
        if not name:
            return None
        loc = decl.location
        return f"{name}|{self.rel(loc.file) or '?'}:{loc.line}"

    def driver_key(self, t) -> str | None:
        """Struct key if type t is a driver structure, else None."""
        decl = self.record_decl(t)
        if decl is None:
            return None
        h = decl.hash
        if h in self.driverish:
            return self.driverish[h]
        key = None
        name = scan_indirect.clean_record_name(decl.spelling) or ""
        member = None
        if name == "device_driver":
            member = ""
        else:
            member = self.embedded_driver(t.get_canonical(), 0)
        if member is not None:
            key = self.record_key(decl)
        self.driverish[h] = key
        if key:
            self.records[key] = {"name": key.split("|")[0], "member": member}
        return key

    def embedded_driver(self, t, depth):
        """Dotted path of an embedded `struct device_driver` member (two levels deep at
        most, e.g. phy_driver.mdiodrv.driver), or None."""
        for f in t.get_fields():
            ft = f.type.get_canonical()
            if ft.spelling == "struct device_driver":
                return f.spelling
            if depth < 1 and ft.kind == self.T.RECORD:
                sub = self.embedded_driver(ft, depth + 1)
                if sub is not None:
                    return f.spelling + "." + sub
        return None

    def is_bus(self, t) -> str | None:
        decl = self.record_decl(t)
        if decl is not None and scan_indirect.clean_record_name(decl.spelling) == "bus_type":
            return self.record_key(decl)
        return None

    def classify_var(self, var):
        """(kind, struct_key, is_array) for a variable type, or None."""
        t = var.type.get_canonical()
        arr = t.kind in (self.T.CONSTANTARRAY, self.T.INCOMPLETEARRAY)
        el = t.element_type.get_canonical() if arr else t
        if arr and el.kind == self.T.POINTER:
            k = self.driver_key(el.get_pointee())
            return ("group", k, True) if k else None
        k = self.driver_key(el)
        if k:
            return ("driver", k, arr)
        k = self.is_bus(el)
        if k:
            return ("bus", k, arr)
        decl = self.record_decl(el)
        if decl is not None:
            name = scan_indirect.clean_record_name(decl.spelling)
            # arrays (match tables), or one entry (IRQCHIP_DECLARE & co: __of_table_<name>)
            if is_table_record(name):
                return ("table", self.record_key(decl), arr)
        return None

    # ---- values
    def var_ref(self, c, depth=0):
        """A file-scope VAR_DECL an expression names (through casts, parens, &, member access)."""
        K = self.K
        if depth > 10:
            return None
        k = c.kind
        if k == K.DECL_REF_EXPR:
            r = c.referenced
            if r is not None and r.kind == K.VAR_DECL:
                return r
            return None
        kids = [ch for ch in c.get_children() if ch.kind != K.TYPE_REF]
        if k in (K.UNEXPOSED_EXPR, K.PAREN_EXPR, K.CSTYLE_CAST_EXPR, K.UNARY_OPERATOR, K.MEMBER_REF_EXPR,
                 K.ARRAY_SUBSCRIPT_EXPR) and kids:
            return self.var_ref(kids[0], depth + 1)
        return None

    def loc_of(self, cur):
        loc = cur.location
        return self.rel(loc.file), loc.line

    def value(self, field, val):
        K = self.K
        fns = self.fn_refs(val)
        if fns:
            fn = fns[0]
            return {"f": [fn.spelling, self.target(fn), fn.storage_class == self.ci.StorageClass.STATIC],
                    "sk": self.struct_key(field) if field is not None else None}
        v = self.strip(val)
        while v.kind in (K.CSTYLE_CAST_EXPR,):
            kids = [ch for ch in v.get_children() if ch.kind != K.TYPE_REF]
            if len(kids) != 1:
                break
            v = self.strip(kids[0])
        if v.kind == K.STRING_LITERAL:
            s = decode_c_string(v.spelling)
            return {"s": s} if s is not None else None
        r = self.var_ref(val)
        if r is not None:
            f, line = self.loc_of(r)
            return {"v": [r.spelling, f, line]}
        return None

    def flatten(self, il, out: dict, prefix: str, depth=0):
        """Initialiser list -> {dotted.path: value}. Mirrors T8's walk_init."""
        K = self.K
        if depth > 8:
            return
        t = il.type.get_canonical()
        fields = list(t.get_fields()) if t.kind == self.T.RECORD else None
        designated = False
        for i, ch in enumerate(il.get_children()):
            field, val = None, ch
            if ch.kind == K.UNEXPOSED_EXPR:
                kids = list(ch.get_children())
                if len(kids) >= 2:
                    designated = True
                    val = kids[-1]
                    mrefs = [x for x in kids[:-1] if x.kind == K.MEMBER_REF]
                    if mrefs:
                        field = mrefs[-1].referenced
            if field is None and not designated and fields is not None and i < len(fields):
                field = fields[i]
            if field is None or field.kind != K.FIELD_DECL:
                continue
            path = prefix + field.spelling
            v = self.strip(val)
            if v.kind == K.INIT_LIST_EXPR:
                if v.type.get_canonical().kind == self.T.RECORD:
                    self.flatten(v, out, path + ".", depth + 1)
                continue
            x = self.value(field, val)
            if x is not None:
                out[path] = x

    def entries(self, init, is_array: bool) -> list[dict]:
        K = self.K
        if not is_array:
            d: dict = {}
            self.flatten(init, d, "")
            return [d]
        res = []
        for ch in init.get_children():
            v = self.strip(ch)
            if v.kind == K.INIT_LIST_EXPR:
                d = {}
                self.flatten(v, d, "")
                res.append(d)
            else:
                # array of pointers (groups): &drv
                r = self.var_ref(ch)
                if r is not None:
                    f, line = self.loc_of(r)
                    res.append({"": {"v": [r.spelling, f, line]}})
                else:
                    res.append({})
            if len(res) >= MAX_ENTRIES:
                break
        return res

    def var(self, cur, frel):
        K = self.K
        cls = self.classify_var(cur)
        if cls is None:
            return None
        kind, skey, arr = cls
        init = None
        for ch in cur.get_children():
            if ch.kind == K.INIT_LIST_EXPR:
                init = ch
        if init is None:
            return None
        ents = self.entries(init, arr)
        return {"name": cur.spelling, "file": frel, "line": cur.location.line, "kind": kind, "struct": skey,
                "array": arr, "static": cur.storage_class == self.ci.StorageClass.STATIC, "entries": ents}

    # ---- function bodies
    def body(self, fn, frel, path, out):
        K = self.K
        assign_op = getattr(self.ci, "BinaryOperator", None)
        fname = fn.location.file.name
        start = fn.extent.start.line
        data = _text(path)
        spelled = None
        for c in fn.walk_preorder():
            k = c.kind
            if k == K.CALL_EXPR:
                loc = c.location
                if loc.file is None or loc.file.name != fname:
                    continue
                ref = c.referenced
                callee = ref.spelling if ref is not None and ref.kind == K.FUNCTION_DECL else None
                for a in c.get_arguments():
                    fns = self.fn_refs(a)
                    if fns and callee:
                        g = fns[0]
                        out["fnargs"].append([frel, fn.spelling, start, callee, loc.line, g.spelling,
                                              self.target(g), g.storage_class == self.ci.StorageClass.STATIC])
                        continue
                    r = self.var_ref(a)
                    if r is None:
                        continue
                    cls = self.classify_var(r)
                    if cls is None or cls[0] not in ("driver", "group"):
                        continue
                    if spelled is None:
                        ext = fn.extent
                        span = data[ext.start.offset:ext.end.offset].decode("utf-8", "replace")
                        spelled = extract_tu.name_spelled(fn.spelling, span)
                    vf, vl = self.loc_of(r)
                    out["regs"].append([frel, fn.spelling, start, spelled, callee, loc.line,
                                        ident_at(data, loc.line, loc.column), r.spelling, vf, vl])
            elif k == K.BINARY_OPERATOR:
                if assign_op is None or c.binary_operator != assign_op.Assign:
                    continue
                kids = list(c.get_children())
                if len(kids) != 2:
                    continue
                lhs = self.strip(kids[0])
                if lhs.kind != K.MEMBER_REF_EXPR or lhs.spelling != "bus":
                    continue
                r = self.var_ref(kids[1])
                if r is None or not self.is_bus(r.type):
                    continue
                params = []
                for p in fn.get_arguments():
                    pt = p.type.get_canonical()
                    if pt.kind == self.T.POINTER:
                        dk = self.driver_key(pt.get_pointee())
                        if dk:
                            params.append(dk)
                bf, bl = self.loc_of(r)
                out["bus_sets"].append([frel, fn.spelling, start, params, r.spelling, bf, bl])


def parse_tu(job):
    entry, src, cache_dir = job
    ci = _ci
    args = extract_tu.clang_args(entry)
    main = os.path.normpath(os.path.join(entry["directory"], entry["file"]))
    rel = extract_tu._rel(main, entry["directory"], src)
    out_path = Path(cache_dir) / cache_name(rel, args)
    if out_path.exists():
        return rel, "cached", 0.0
    t0 = time.time()
    os.chdir(entry["directory"])
    try:
        tu = ci.Index.create().parse(main, args=args,
                                     options=ci.TranslationUnit.PARSE_DETAILED_PROCESSING_RECORD)
    except ci.TranslationUnitLoadError as e:
        return rel, f"error: {e}", time.time() - t0
    K = ci.CursorKind
    n_err = sum(1 for d in tu.diagnostics if d.severity >= ci.Diagnostic.Error)
    s = DriverScanner(ci, entry["directory"], src)
    out = {"file": rel, "version": SCAN_VERSION, "n_errors": n_err, "vars": [], "regs": [], "fnargs": [],
           "bus_sets": [], "macros": []}
    for cur in tu.cursor.get_children():
        k = cur.kind
        f = cur.location.file
        if f is None:
            continue
        if k == K.MACRO_INSTANTIATION:
            if f.name == main and MACRO_RX.match(cur.spelling):
                toks = [t.spelling for t in cur.get_tokens()][:12]
                arg = next((t for t in toks[2:] if re.match(r"^[A-Za-z_]\w*$", t)), None) \
                    if len(toks) > 2 and toks[1] == "(" else None
                out["macros"].append([cur.spelling, arg, cur.location.line])
            continue
        if k not in (K.VAR_DECL, K.FUNCTION_DECL):
            continue
        frel = rel if f.name == main else s.rel(f)
        if frel is None:
            continue
        if frel != rel:
            # headers and #included files: once per worker
            key = (k == K.VAR_DECL, frel, cur.spelling, cur.location.line)
            if key in _seen:
                continue
            _seen.add(key)
        if k == K.VAR_DECL:
            v = s.var(cur, frel)
            if v is not None:
                out["vars"].append(v)
        elif cur.is_definition() and frel.endswith(".c"):
            s.body(cur, frel, os.path.normpath(os.path.join(entry["directory"], f.name)), out)
    # T8's member-call sites, restricted to driver structures and bus_type
    ind = scan_indirect.scan(ci, tu, main, rel, entry["directory"], src)
    keep = set(s.records)
    out["sites"] = [x for x in ind["sites"] if x[4] in keep or x[4].startswith("bus_type|")]
    out["records"] = s.records
    out["seconds"] = round(time.time() - t0, 2)
    tmp = out_path.with_suffix(".tmp")
    tmp.write_text(json.dumps(out, separators=(",", ":")))
    tmp.rename(out_path)
    return rel, f"{len(out['vars'])} vars, {len(out['regs'])} regs", out["seconds"]


def select_jobs(entries, src, only=None, prefilter=True):
    jobs = []
    for e in entries:
        main_ = os.path.normpath(os.path.join(e["directory"], e["file"]))
        rel = extract_tu._rel(main_, e["directory"], src)
        if rel is None or not rel.endswith(".c"):
            continue
        if only:
            if rel not in only:
                continue
        elif prefilter and not PREFILTER.search(Path(main_).read_bytes()):
            continue
        jobs.append(e)
    return jobs


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--build", required=True)
    ap.add_argument("--src", required=True)
    ap.add_argument("--cache", required=True)
    ap.add_argument("--jobs", type=int, default=os.cpu_count() or 4)
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--lib", default="libclang-19.so.1")
    a = ap.parse_args(argv)
    src = os.path.normpath(a.src)
    entries = json.loads((Path(a.build) / "compile_commands.json").read_text())
    jobs = [(e, src, a.cache) for e in select_jobs(entries, src, a.only)]
    Path(a.cache).mkdir(parents=True, exist_ok=True)
    print(f"{len(jobs)} translation units, {a.jobs} workers", flush=True)
    t0, done, bad = time.time(), 0, 0
    with Pool(a.jobs, initializer=_init, initargs=(a.lib,)) as pool:
        for rel, status, secs in pool.imap_unordered(parse_tu, jobs, chunksize=2):
            done += 1
            bad += status.startswith("error")
            if status.startswith("error") or done % 250 == 0 or len(jobs) < 50:
                print(f"[{done}/{len(jobs)} {time.time() - t0:.0f}s] {rel}: {status}", flush=True)
    print(f"done: {done} TUs, {bad} failed to load, {time.time() - t0:.0f}s", flush=True)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
