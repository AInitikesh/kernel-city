#!/usr/bin/env python3
"""T7 stage 1: parse every C translation unit of a kbuild with libclang.

Runs inside the T2 image (kernel-city/t2-build:llvm: clang 19 + python3-clang 19,
the same clang that compiled the kernel). Use `extract.py tu`, which starts the
container; this file is what runs inside it.

For each .c entry of compile_commands.json it writes one JSON file to the cache
dir with:
  functions  definitions whose name is spelled in the tree (file, lines, static,
             inline, kernel-doc, signature) and the direct calls in each body
  exports    EXPORT_SYMBOL* uses in the main file that expand to a real export
A cache file is keyed by the source path, the exact compile command and
EXTRACTOR_VERSION, so reruns only parse what changed. ASTs themselves are not
kept on disk (a kernel TU's .ast is 20-60 MB; 9k of them would not fit).

Functions defined in headers (static inline) are emitted by the first TU of each
worker that sees them, so the header set is complete only over a full cache.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shlex
import sys
import time
from multiprocessing import Pool
from pathlib import Path

EXTRACTOR_VERSION = "t7-1"
EXPORT_KINDS = ("EXPORT_SYMBOL", "EXPORT_SYMBOL_GPL", "EXPORT_SYMBOL_NS",
                "EXPORT_SYMBOL_NS_GPL", "EXPORT_SYMBOL_FOR_MODULES")


# ---------------------------------------------------------------- pure helpers
# (no libclang; unit-tested on the host)

def clang_args(entry: dict) -> list[str]:
    """Compiler flags of a compile_commands entry without the compiler, -c, -o <obj>,
    the source itself and -Wp,-MMD (which would make libclang write .d files)."""
    args = entry.get("arguments") or shlex.split(entry["command"])
    d = entry.get("directory", "")
    main = os.path.normpath(os.path.join(d, entry["file"]))
    keep, skip = [], False
    for a in args[1:]:
        if skip:
            skip = False
            continue
        if a == "-o":
            skip = True
            continue
        if a == "-c" or a.startswith("-Wp,-MMD"):
            continue
        # the source, however it is spelled (e.g. arch/arm64/kvm/hyp/vhe/../exception.c)
        if not a.startswith("-") and os.path.normpath(os.path.join(d, a)) == main:
            continue
        keep.append(a)
    return keep


def cache_name(rel: str, args: list[str]) -> str:
    h = hashlib.sha1("\0".join([EXTRACTOR_VERSION, rel, *args]).encode()).hexdigest()[:16]
    return rel.replace("/", "__") + "." + h + ".json"


def resolve_export(name: str, macro_defs: dict[str, list[str]], depth: int = 0) -> str | None:
    """Which of the five export macros a (possibly wrapper) macro expands to.

    macro_defs maps a macro name to its active definition's body tokens. Returns
    None if the chain ends in an empty expansion (export compiled out)."""
    if name in EXPORT_KINDS:
        return name
    if depth > 8:
        return None
    body = macro_defs.get(name)
    if not body:
        return None
    for i, tok in enumerate(body):
        if tok in EXPORT_KINDS or (tok.startswith("EXPORT_SYMBOL") and tok in macro_defs):
            return resolve_export(tok, macro_defs, depth + 1)
        if tok == "_EXPORT_SYMBOL":
            return "EXPORT_SYMBOL_GPL" if '"GPL"' in body[i:] else "EXPORT_SYMBOL"
        if tok == "__EXPORT_SYMBOL":
            rest = body[i:]
            if any(t.startswith('"module:') for t in rest):
                return "EXPORT_SYMBOL_FOR_MODULES"
            return "EXPORT_SYMBOL_NS_GPL" if '"GPL"' in rest else "EXPORT_SYMBOL_NS"
    return None


def kernel_doc_before(lines: list[str], start_line: int) -> bool:
    """True if a /** ... */ comment ends on the line directly above start_line."""
    i = start_line - 2
    if i < 0 or not lines[i].rstrip().endswith("*/"):
        return False
    while i >= 0:
        s = lines[i].lstrip()
        if "/*" in s:
            return s.startswith("/**") and not s.startswith("/***")
        i -= 1
    return False


def name_spelled(name: str, text: str) -> bool:
    """The function name, followed by '(', appears in its source span (so it is not
    a name pasted together by a macro such as SYSCALL_DEFINE3)."""
    return re.search(r"\b" + re.escape(name) + r"\s*\(", text) is not None


def collapse_ws(s: str) -> str:
    return " ".join(s.split())


# ---------------------------------------------------------------- libclang part

_ci = None
_seen_headers: set = set()
_text_cache: dict = {}
_indirect = None  # T8 hook: pipeline/T8/scan_indirect.scan, set by --indirect


def enable_indirect():
    """T8 hook: also run T8's function-pointer scan on every TU. The cache key gets
    T8's scan version, so T7-only cache files stay valid next to these."""
    global EXTRACTOR_VERSION, _indirect
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "T8"))
    import scan_indirect
    _indirect = scan_indirect.scan
    EXTRACTOR_VERSION = "t7-1+" + scan_indirect.SCAN_VERSION


def _init(libfile: str, indirect: bool = False):
    global _ci
    import clang.cindex as ci
    ci.Config.set_library_file(libfile)
    _ci = ci
    if indirect:
        enable_indirect()


def _text(path: str) -> bytes:
    t = _text_cache.get(path)
    if t is None:
        if len(_text_cache) > 4000:
            _text_cache.clear()
        t = _text_cache[path] = Path(path).read_bytes()
    return t


def _rel(name: str, directory: str, src: str) -> str | None:
    p = os.path.normpath(os.path.join(directory, name))
    if p.startswith(src + "/"):
        return p[len(src) + 1:]
    return None


def _function(cur, rel: str, path: str, src: str, directory: str):
    ci = _ci
    ext = cur.extent
    if ext.start.file is None or ext.start.file.name != cur.location.file.name:
        return None
    start, end = ext.start.line, ext.end.line
    data = _text(path)
    body = None
    for ch in cur.get_children():
        if ch.kind == ci.CursorKind.COMPOUND_STMT:
            body = ch
    if body is None:
        return None
    span = data[ext.start.offset:ext.end.offset].decode("utf-8", "replace")
    name = cur.spelling
    if not name_spelled(name, span):
        return {"dropped": name}
    sig = data[ext.start.offset:body.extent.start.offset].decode("utf-8", "replace")
    lines = data.decode("utf-8", "replace").split("\n")
    calls = []
    for c in cur.walk_preorder():
        if c.kind != ci.CursorKind.CALL_EXPR:
            continue
        ref = c.referenced
        if ref is None or ref.kind != ci.CursorKind.FUNCTION_DECL:
            continue  # calls through pointers: T8
        cname = ref.spelling
        if not cname or cname.startswith("__builtin") or ref.location.file is None:
            continue
        loc = c.location
        if loc.file is None or loc.file.name != cur.location.file.name:
            continue
        target = None
        d = ref.get_definition()
        if d is not None and d.extent.start.file is not None:
            trel = _rel(d.extent.start.file.name, directory, src)
            if trel:
                target = [trel, d.extent.start.line]
        static = ref.storage_class == ci.StorageClass.STATIC
        calls.append([loc.line, loc.column, cname, target, static])
    return {
        "name": name, "file": rel, "start_line": start, "end_line": end,
        "static": cur.storage_class == ci.StorageClass.STATIC,
        "inline": bool(ci.conf.lib.clang_Cursor_isFunctionInlined(cur)),
        "kernel_doc": kernel_doc_before(lines, start),
        "signature": collapse_ws(sig),
        "calls": calls,
    }


def parse_tu(job):
    entry, src, cache_dir = job
    ci = _ci
    args = clang_args(entry)
    main = os.path.normpath(os.path.join(entry["directory"], entry["file"]))
    rel = _rel(main, entry["directory"], src)
    out = Path(cache_dir) / cache_name(rel, args)
    if out.exists():
        return rel, "cached", 0.0
    t0 = time.time()
    os.chdir(entry["directory"])
    try:
        tu = ci.Index.create().parse(main, args=args,
                                     options=ci.TranslationUnit.PARSE_DETAILED_PROCESSING_RECORD)
    except ci.TranslationUnitLoadError as e:
        return rel, f"error: {e}", time.time() - t0
    errors = [str(d) for d in tu.diagnostics if d.severity >= ci.Diagnostic.Error]
    functions, dropped, exports, macro_defs, export_uses = [], [], [], {}, []
    for cur in tu.cursor.get_children():
        k = cur.kind
        if k == ci.CursorKind.MACRO_DEFINITION:
            if "EXPORT_SYMBOL" in cur.spelling:
                macro_defs[cur.spelling] = [t.spelling for t in cur.get_tokens()][1:]
            continue
        f = cur.location.file
        if f is None:
            continue
        if k == ci.CursorKind.MACRO_INSTANTIATION:
            if cur.spelling.startswith("EXPORT_SYMBOL") and f.name == main:
                export_uses.append(cur)
            continue
        if k != ci.CursorKind.FUNCTION_DECL or not cur.is_definition():
            continue
        if f.name == main:
            frel = rel
        else:
            frel = _rel(f.name, entry["directory"], src)
            if frel is None:
                continue
            key = (frel, cur.spelling, cur.extent.start.line)
            if key in _seen_headers:
                continue
            _seen_headers.add(key)
        fn = _function(cur, frel, os.path.normpath(os.path.join(entry["directory"], f.name)),
                       src, entry["directory"])
        if fn is None:
            continue
        if "dropped" in fn:
            dropped.append([frel, fn["dropped"], cur.extent.start.line])
        else:
            functions.append(fn)
    for cur in export_uses:
        toks = [t.spelling for t in cur.get_tokens()]
        if len(toks) < 3 or toks[1] != "(":
            continue
        kind = resolve_export(cur.spelling, macro_defs)
        if kind:
            exports.append([toks[2], kind, cur.location.line, cur.spelling])
    doc = {"file": rel, "version": EXTRACTOR_VERSION, "errors": errors[:20], "n_errors": len(errors),
           "functions": functions, "dropped": dropped, "exports": exports,
           "seconds": round(time.time() - t0, 2)}
    if _indirect is not None:
        doc["indirect"] = _indirect(ci, tu, main, rel, entry["directory"], src)
        doc["seconds"] = round(time.time() - t0, 2)
    tmp = out.with_suffix(".tmp")
    tmp.write_text(json.dumps(doc, separators=(",", ":")))
    tmp.rename(out)
    return rel, f"{len(functions)} fns, {len(errors)} errors", doc["seconds"]


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--build", required=True, help="kbuild output dir with compile_commands.json")
    ap.add_argument("--src", required=True, help="source tree root")
    ap.add_argument("--cache", required=True, help="per-TU result dir")
    ap.add_argument("--jobs", type=int, default=os.cpu_count() or 4)
    ap.add_argument("--only", nargs="*", help="repo-relative .c files to parse (default: all)")
    ap.add_argument("--lib", default="libclang-19.so.1")
    ap.add_argument("--indirect", action="store_true", help="also run T8's scan (pipeline/T8)")
    a = ap.parse_args(argv)
    if a.indirect:
        enable_indirect()
    src = os.path.normpath(a.src)
    entries = json.loads((Path(a.build) / "compile_commands.json").read_text())
    jobs = []
    for e in entries:
        main_ = os.path.normpath(os.path.join(e["directory"], e["file"]))
        rel = _rel(main_, e["directory"], src)
        if rel is None or not rel.endswith(".c"):
            continue
        if a.only and rel not in a.only:
            continue
        jobs.append((e, src, a.cache))
    Path(a.cache).mkdir(parents=True, exist_ok=True)
    print(f"{len(jobs)} translation units, {a.jobs} workers", flush=True)
    t0, done, bad = time.time(), 0, 0
    with Pool(a.jobs, initializer=_init, initargs=(a.lib, a.indirect), maxtasksperchild=None) as pool:
        for rel, status, secs in pool.imap_unordered(parse_tu, jobs, chunksize=4):
            done += 1
            bad += status.startswith("error")
            if status.startswith("error") or done % 250 == 0 or len(jobs) < 50:
                print(f"[{done}/{len(jobs)} {time.time() - t0:.0f}s] {rel}: {status}", flush=True)
    print(f"done: {done} TUs, {bad} failed to load, {time.time() - t0:.0f}s", flush=True)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
