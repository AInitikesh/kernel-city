"""Kernel City pack format (T17): encode and decode.

The pack is a directory of gzip-compressed JSON parts (``*.json.gz``) plus
optional binary source packs (``src/*.pack.gz``). Nothing in it ends in
``.json``, so ``tools/validate.py`` (which walks ``data/**/*.json``) skips it.
Every part decodes back to exactly the contract documents it came from; the
``decode_*`` functions here mirror ``web/src/T17/decode.ts`` and are what the
tests and ``package.py --verify`` use to prove that.

Parts
-----
core.json.gz        first view: the full tree and layout documents (columnar),
                    minus ``tree.kconfig``; plus the table of every other part.
kconfig.json.gz     ``tree.kconfig`` (lazy).
names.json.gz       every symbol's id, name, file and line (palette search, lazy).
sym/NNNN.json.gz    one shard of symbols + call edges for a group of files.
overlay/*.json.gz   overlay documents (config, context, churn), gzip of the doc.
src/index.json.gz   source packs index; src/NNNN.pack.gz the bytes (lazy).

Shards
------
Files are grouped into shards by directory (see ``plan_shards``). A shard holds
the symbols defined in its files, every edge whose caller is one of them
(``out``) and every edge whose callee is one of them but whose caller is not
(``in``). Loading a shard therefore gives complete ``symbolsInFile``,
``callees`` and ``callers`` for its files. Each edge carries its ordinal in
``calls.json`` so the loader can rebuild the original order.
"""
from __future__ import annotations

import gzip
import math
import json
from collections import Counter, defaultdict

try:  # tools/validate.py, to check that a core-only tree is still a valid document
    import sys as _sys
    from pathlib import Path as _Path
    _sys.path.insert(0, str(_Path(__file__).resolve().parents[2] / "tools"))
    from validate import validate_doc as _validate_doc

    def validate_tree(doc: dict) -> list[str]:
        return _validate_doc(doc)
except ImportError:  # jsonschema missing
    validate_tree = None

FORMAT = "kernel-city-pack"
FORMAT_VERSION = 1


# ----------------------------------------------------------------- io helpers
def dumps(obj) -> bytes:
    return json.dumps(obj, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode()


def gz(data: bytes) -> bytes:
    """Deterministic gzip (mtime 0, level 9), so repacking gives identical bytes."""
    return gzip.compress(data, compresslevel=9, mtime=0)


def ungz(data: bytes) -> bytes:
    return gzip.decompress(data) if data[:2] == b"\x1f\x8b" else data


class Table:
    """String/value interning table: value -> small int, in first-seen order."""

    def __init__(self):
        self.index: dict = {}
        self.values: list = []

    def add(self, v) -> int:
        k = json.dumps(v, sort_keys=True) if isinstance(v, (list, dict)) else (type(v).__name__, v)
        i = self.index.get(k)
        if i is None:
            i = self.index[k] = len(self.values)
            self.values.append(v)
        return i


def header(doc: dict, drop: tuple[str, ...]) -> dict:
    return {k: v for k, v in doc.items() if k not in drop}


def file_path(dir_path: str, name: str) -> str:
    return f"{dir_path}/{name}" if dir_path else name


def derived_id(file: str, name: str, start: int, dup: bool) -> str:
    return f"{file}:{name}@{start}" if dup else f"{file}:{name}"


# ----------------------------------------------------------------------- core
def encode_core(tree: dict, layout: dict) -> dict:
    """Columnar tree + layout. Raises if a building or district can't be keyed."""
    dirs = tree["dirs"]
    files = tree["files"]
    dir_index = {d["path"]: i for i, d in enumerate(dirs)}
    dir_index.setdefault("", -1)  # the root has no TreeDir entry

    mlists = Table()
    langs = Table()
    kb_mk, kb_cond = Table(), Table()
    f_dir, f_name, f_lines, f_bytes, f_lang, f_maint = [], [], [], [], [], []
    kb_i, kb_m, kb_c, kb_o = [], [], [], []
    raw_files = {}
    for i, f in enumerate(files):
        d = f["dir"]
        name = f["path"][len(d) + 1:] if d else f["path"]
        di = dir_index.get(d)
        ok = di is not None and file_path(d, name) == f["path"] and set(f) <= {
            "path", "dir", "lines", "bytes", "language", "maintainers", "kbuild"}
        kb = f.get("kbuild")
        if kb is not None and set(kb) != {"makefile", "condition", "object"}:
            ok = False
        if not ok:
            raw_files[i] = f
            di, name = -2, ""
        f_dir.append(di)
        f_name.append(name)
        f_lines.append(f.get("lines", 0))
        f_bytes.append(f.get("bytes", 0))
        f_lang.append(langs.add(f.get("language")))
        f_maint.append(mlists.add(f["maintainers"]) if "maintainers" in f else -1)
        if kb is not None and ok:
            kb_i.append(i)
            rel = kb["makefile"][len(d) + 1:] if d and kb["makefile"].startswith(d + "/") else None
            kb_m.append(MAKEFILE_CODES[rel] if rel in MAKEFILE_CODES else kb_mk.add(kb["makefile"]) + 2)
            kb_c.append(kb_cond.add(kb["condition"]))
            kb_o.append(None if kb["object"] == default_object(name) else kb["object"])

    d_raw = {}
    d_path, d_files, d_lines, d_maint = [], [], [], []
    for i, d in enumerate(dirs):
        if set(d) - {"path", "files", "lines", "maintainers"}:
            d_raw[i] = d
        d_path.append(d["path"])
        d_files.append(d["files"])
        d_lines.append(d["lines"])
        d_maint.append(mlists.add(d["maintainers"]) if "maintainers" in d else -1)

    core_tree = {
        "header": header(tree, ("files", "dirs", "maintainers", "kconfig")),
        "has_kconfig": "kconfig" in tree,
        "languages": langs.values,
        "dirs": {"path": d_path, "files": d_files, "lines": d_lines, "raw": d_raw},
        "files": {"dir": f_dir, "name": f_name, "lines": f_lines, "bytes": f_bytes,
                  "lang": f_lang, "raw": raw_files},
    }
    # Optional tree fields nothing needs before the first selection: loaded next.
    detail = {
        "has_maintainers": "maintainers" in tree,
        "maintainers": tree.get("maintainers", []),
        "mlists": mlists.values,
        "file_maint": f_maint,
        "dir_maint": d_maint,
        "kbuild": {"file": delta(kb_i), "makefile": kb_m, "condition": kb_c, "object": kb_o,
                   "makefiles": kb_mk.values, "conditions": kb_cond.values},
    }

    # Layout: buildings/districts keyed to tree order when the paths line up.
    file_index = {f["path"]: i for i, f in enumerate(files)}
    bld = layout["buildings"]
    dst = layout["districts"]
    b_aligned = len(bld) == len(files) and all(b["path"] == f["path"] for b, f in zip(bld, files))
    d_aligned = len(dst) == len(dirs) and all(a["path"] == b["path"] for a, b in zip(dst, dirs))
    # x, z: eighths relative to the district origin; w, d: index into a size table;
    # height: ten-thousandths, as a residual from 0.25 + sqrt(lines) / 2 (T6's formula,
    # used only as a predictor, so any other height still round-trips exactly).
    B = {k: [] for k in ("x8", "z8", "wd", "h", "district")}
    sizes = Table()
    b_raw, b_path = {}, []
    for i, b in enumerate(bld):
        if not b_aligned:
            b_path.append(b["path"])
        di = -1
        if "district" in b:
            di = dir_index.get(b["district"], -1)
            if di < 0 or not d_aligned:
                b_raw[i] = b
                di = -1
        ox8 = eighths(dst[di]["x"]) if di >= 0 else 0
        oz8 = eighths(dst[di]["z"]) if di >= 0 else 0
        lines = files[i]["lines"] if b_aligned else 0
        x8, z8 = eighths(b.get("x")), eighths(b.get("z"))
        h = b.get("height")
        h4 = int(round(h * 1e4)) if isinstance(h, (int, float)) else None
        if (set(b) - {"path", "x", "z", "w", "d", "height", "district"} or None in (x8, z8, ox8, oz8, h4)
                or h4 / 1e4 != h or not isinstance(b.get("w"), (int, float))
                or not isinstance(b.get("d"), (int, float))):
            b_raw[i] = b
        if i in b_raw:
            for k in B:
                B[k].append(0)
            continue
        B["x8"].append(x8 - ox8)
        B["z8"].append(z8 - oz8)
        B["wd"].append(sizes.add([b["w"], b["d"]]))
        B["h"].append(h4 - predict_h4(lines))
        B["district"].append(di)
    B["sizes"] = sizes.values
    D = {k: [] for k in ("x", "z", "w", "d", "depth")}
    d_lpath, dl_raw = [], {}
    for i, d in enumerate(dst):
        if not d_aligned:
            d_lpath.append(d["path"])
        if set(d) - {"path", "x", "z", "w", "d", "depth"}:
            dl_raw[i] = d
        for k in D:
            D[k].append(d[k])
    if b_aligned:
        B.pop("path", None)
    else:
        B["path"] = b_path
    if not d_aligned:
        D["path"] = d_lpath
    del file_index
    core_layout = {
        "header": header(layout, ("districts", "buildings")),
        "buildings": {**B, "aligned": b_aligned, "raw": b_raw},
        "districts": {**D, "aligned": d_aligned, "raw": dl_raw},
    }
    return {"tree": core_tree, "layout": core_layout, "detail": detail}


MAKEFILES = ("Makefile", "Kbuild")
MAKEFILE_CODES = {m: i for i, m in enumerate(MAKEFILES)}


def default_object(name: str) -> str:
    i = name.rfind(".")
    return (name[:i] if i > 0 else name) + ".o"


def eighths(v) -> int | None:
    """v * 8 as an int if v is an exact multiple of 1/8, else None."""
    if not isinstance(v, (int, float)) or isinstance(v, bool):
        return None
    e = v * 8
    return int(e) if float(e).is_integer() and abs(e) < 2 ** 50 else None


def predict_h4(lines: int) -> int:
    """floor((0.25 + sqrt(lines) * 0.5) * 1e4 + 0.5): the same IEEE operations as decode.ts."""
    return math.floor((0.25 + math.sqrt(lines) * 0.5) * 1e4 + 0.5)


def delta(xs: list[int]) -> list[int]:
    out, prev = [], 0
    for x in xs:
        out.append(x - prev)
        prev = x
    return out


def undelta(xs: list[int]) -> list[int]:
    out, acc = [], 0
    for x in xs:
        acc += x
        out.append(acc)
    return out


def _rawmap(m: dict) -> dict[int, dict]:
    return {int(k): v for k, v in m.items()}


def decode_core(core: dict, detail: dict | None = None, kconfig: list | None = None) -> tuple[dict, dict]:
    """Tree and layout documents. Without ``detail`` the tree has no maintainers or
    kbuild records (both optional in the schema); without ``kconfig`` no kconfig."""
    t = core["tree"]
    dirs_c = t["dirs"]
    d_raw = _rawmap(dirs_c["raw"])
    dirs = []
    for i, p in enumerate(dirs_c["path"]):
        if i in d_raw:
            dirs.append(d_raw[i]); continue
        dirs.append({"path": p, "files": dirs_c["files"][i], "lines": dirs_c["lines"][i]})
    fc = t["files"]
    f_raw = _rawmap(fc["raw"])
    files = []
    for i, name in enumerate(fc["name"]):
        if i in f_raw:
            files.append(f_raw[i]); continue
        di = fc["dir"][i]
        dp = dirs_c["path"][di] if di >= 0 else ""
        files.append({"path": file_path(dp, name), "dir": dp, "lines": fc["lines"][i], "bytes": fc["bytes"][i],
                      "language": t["languages"][fc["lang"][i]]})
    tree = dict(t["header"])
    tree["files"] = files
    tree["dirs"] = dirs
    if detail is not None:
        attach_detail(core, tree, detail)
    if t["has_kconfig"] and kconfig is not None:
        tree["kconfig"] = kconfig
    return tree, decode_layout(core, files)


def attach_detail(core: dict, tree: dict, detail: dict) -> None:
    """Add maintainers and kbuild records to a tree decoded without them (in place)."""
    t = core["tree"]
    dirs_c, fc = t["dirs"], t["files"]
    d_raw, f_raw = _rawmap(dirs_c["raw"]), _rawmap(fc["raw"])
    mlists = detail["mlists"]
    for i, d in enumerate(tree["dirs"]):
        if i not in d_raw and detail["dir_maint"][i] >= 0:
            d["maintainers"] = mlists[detail["dir_maint"][i]]
    kb = detail["kbuild"]
    kbuild = {}
    for j, i in enumerate(undelta(kb["file"])):
        m = kb["makefile"][j]
        dp = dirs_c["path"][fc["dir"][i]] if fc["dir"][i] >= 0 else ""
        obj = kb["object"][j]
        kbuild[i] = {"makefile": f"{dp}/{MAKEFILES[m]}" if m < 2 else kb["makefiles"][m - 2],
                     "condition": kb["conditions"][kb["condition"][j]],
                     "object": default_object(fc["name"][i]) if obj is None else obj}
    for i, f in enumerate(tree["files"]):
        if i in f_raw:
            continue
        if detail["file_maint"][i] >= 0:
            f["maintainers"] = mlists[detail["file_maint"][i]]
        if i in kbuild:
            f["kbuild"] = kbuild[i]
    if detail["has_maintainers"]:
        tree["maintainers"] = detail["maintainers"]


def decode_layout(core: dict, files: list[dict]) -> dict:
    dirs_c = core["tree"]["dirs"]
    lc = core["layout"]
    B, D = lc["buildings"], lc["districts"]
    b_raw, dl_raw = _rawmap(B["raw"]), _rawmap(D["raw"])
    buildings = []
    for i in range(len(B["x8"])):
        if i in b_raw:
            buildings.append(b_raw[i]); continue
        di = B["district"][i]
        ox8 = round(D["x"][di] * 8) if di >= 0 else 0
        oz8 = round(D["z"][di] * 8) if di >= 0 else 0
        w, d = B["sizes"][B["wd"][i]]
        lines = files[i]["lines"] if B["aligned"] else 0
        b = {"path": files[i]["path"] if B["aligned"] else B["path"][i],
             "x": (ox8 + B["x8"][i]) / 8, "z": (oz8 + B["z8"][i]) / 8, "w": w, "d": d,
             "height": (predict_h4(lines) + B["h"][i]) / 1e4}
        if di >= 0:
            b["district"] = dirs_c["path"][di]
        buildings.append(b)
    districts = []
    for i in range(len(D["x"])):
        if i in dl_raw:
            districts.append(dl_raw[i]); continue
        districts.append({"path": dirs_c["path"][i] if D["aligned"] else D["path"][i],
                          "x": D["x"][i], "z": D["z"][i], "w": D["w"][i], "d": D["d"][i], "depth": D["depth"][i]})
    layout = dict(lc["header"])
    layout["districts"] = districts
    layout["buildings"] = buildings
    return layout


# --------------------------------------------------------------------- shards
def symbol_file(sym_id: str) -> str:
    return sym_id.rsplit(":", 1)[0]  # names never contain ":"; paths might


def plan_shards(tree: dict, symbols: list[dict], edges: list[dict], target: int) -> tuple[list[int], list[list[int]]]:
    """Group files into shards of about ``target`` weight (approximate raw bytes).

    Returns (shard of each file in tree order, -1 for files with no symbols or
    edges; the file indices of each shard). Groups are subtrees: a directory
    whose whole subtree fits is one shard; a bigger one is split into its big
    children (recursively) and buckets of consecutive small children and own files.
    """
    files = tree["files"]
    fidx = {f["path"]: i for i, f in enumerate(files)}
    weight = [0] * len(files)
    sym_file = {}
    for s in symbols:
        i = fidx[s["file"]]
        sym_file[s["id"]] = i
        weight[i] += 120 + len(s.get("signature") or "")
    for e in edges:
        ci = sym_file.get(e["caller"])
        if ci is None:
            ci = fidx[symbol_file(e["caller"])]
        weight[ci] += 40 + (110 if "via" in e else 0)
        if e["callee"] is not None:
            ce = sym_file.get(e["callee"], fidx.get(symbol_file(e["callee"])))
            if ce is not None and ce != ci:
                weight[ce] += 40 + (110 if "via" in e else 0)

    children: dict[str, list[str]] = defaultdict(list)
    own: dict[str, list[int]] = defaultdict(list)
    all_dirs = [d["path"] for d in tree["dirs"]]
    for d in all_dirs:
        parent = d.rsplit("/", 1)[0] if "/" in d else ""
        children[parent].append(d)
    for i, f in enumerate(files):
        if weight[i]:
            own[f["dir"]].append(i)
    sub: dict[str, int] = {}

    def subtree(d: str) -> int:
        if d not in sub:
            sub[d] = sum(weight[i] for i in own[d]) + sum(subtree(c) for c in children[d])
        return sub[d]

    def members(d: str) -> list[int]:
        out = list(own[d])
        for c in children[d]:
            out += members(c)
        return out

    shards: list[list[int]] = []

    def split(d: str):
        if subtree(d) == 0:
            return
        if subtree(d) <= target or not children[d]:
            shards.append(members(d))
            return
        bucket: list[int] = []
        bw = 0

        def flush():
            nonlocal bucket, bw
            if bucket:
                shards.append(bucket)
            bucket, bw = [], 0

        # own files first, chunked by weight
        for i in own[d]:
            if bw and bw + weight[i] > target:
                flush()
            bucket.append(i); bw += weight[i]
        for c in sorted(children[d]):
            w = subtree(c)
            if w == 0:
                continue
            if w > target:
                split(c)
                continue
            if bw and bw + w > target:
                flush()
            bucket += members(c); bw += w
        flush()

    split("")
    shard_of = [-1] * len(files)
    for s, mem in enumerate(shards):
        mem.sort()
        for i in mem:
            shard_of[i] = s
    return shard_of, shards


SYM_KEYS = {"id", "name", "kind", "file", "start_line", "end_line", "static", "inline", "exported",
            "kernel_doc", "signature"}
EDGE_KEYS = {"caller", "callee", "callee_name", "kind", "confidence", "file", "line", "count", "via",
             "source", "confirmed_by"}


def encode_shard(shard_id: int, file_paths: list[str], syms: list[dict], out_edges: list[tuple[int, dict]],
                 in_edges: list[tuple[int, dict]]) -> dict:
    """syms: symbols of these files (doc order). *_edges: (ordinal in calls.json, edge), ordinal-sorted."""
    fl = {p: i for i, p in enumerate(file_paths)}
    kinds, exports, classes = Table(), Table(), Table()
    per_file_names = Counter((s["file"], s["name"]) for s in syms)
    local = {}
    S = {k: [] for k in ("file", "name", "kind", "start", "end", "flags", "exported", "signature")}
    s_raw = {}
    for i, s in enumerate(syms):
        local[s["id"]] = i
        dup = per_file_names[(s["file"], s["name"])] > 1
        flags = (1 if s["static"] else 0)
        if "inline" in s:
            flags |= 8 | (2 if s["inline"] else 0)
        if "kernel_doc" in s:
            flags |= 16 | (4 if s["kernel_doc"] else 0)
        if "signature" in s:
            flags |= 32
        S["file"].append(fl[s["file"]])
        S["name"].append(s["name"])
        S["kind"].append(kinds.add(s["kind"]))
        S["start"].append(s["start_line"])
        S["end"].append(s["end_line"] - s["start_line"])
        S["flags"].append(flags)
        S["exported"].append(exports.add(s["exported"]))
        S["signature"].append(s.get("signature"))
        if (set(s) - SYM_KEYS or derived_id(s["file"], s["name"], s["start_line"], dup) != s["id"]
                or not isinstance(s["static"], bool)):
            s_raw[i] = s
    refs = Table()

    def ref(sym_id):
        if sym_id is None:
            return None
        i = local.get(sym_id)
        return i if i is not None else -1 - refs.add(sym_id)

    def edges(lst):
        E = {k: [] for k in ("ord", "caller", "callee", "name", "line", "count", "cls")}
        e_via, e_raw = [], {}
        prev = 0
        for j, (o, e) in enumerate(lst):
            E["ord"].append(o - prev); prev = o
            E["caller"].append(ref(e["caller"]))
            E["callee"].append(ref(e["callee"]))
            derived = e["callee"].rsplit(":", 1)[1].split("@", 1)[0] if e["callee"] else None
            E["name"].append(None if derived == e["callee_name"] and derived is not None else e["callee_name"])
            E["line"].append(e["line"])
            E["count"].append(e.get("count"))
            E["cls"].append(classes.add([e["kind"], e["confidence"], e["source"]]))
            if "via" in e:
                e_via.append([j, e["via"]])
            if set(e) - EDGE_KEYS or "confirmed_by" in e or e["file"] != symbol_file(e["caller"]) \
                    or "count" not in e:
                e_raw[j] = e
        return {**E, "via": e_via, "raw": e_raw}

    out = edges(out_edges)
    inn = edges(in_edges)
    return {"format": FORMAT, "format_version": FORMAT_VERSION, "shard": shard_id, "files": file_paths,
            "kinds": kinds.values, "exports": exports.values, "classes": classes.values, "refs": refs.values,
            "symbols": {**S, "raw": s_raw}, "out": out, "in": inn}


def decode_shard(sh: dict) -> tuple[list[dict], list[tuple[int, dict]], list[tuple[int, dict]]]:
    """Returns (symbols, out edges, in edges); edges as (ordinal, edge)."""
    S = sh["symbols"]
    files = sh["files"]
    s_raw = _rawmap(S["raw"])
    cnt = Counter((S["file"][i], S["name"][i]) for i in range(len(S["name"])))
    syms = []
    for i, name in enumerate(S["name"]):
        if i in s_raw:
            syms.append(s_raw[i]); continue
        f = files[S["file"][i]]
        fl = S["flags"][i]
        s = {"id": derived_id(f, name, S["start"][i], cnt[(S["file"][i], name)] > 1), "name": name,
             "kind": sh["kinds"][S["kind"][i]], "file": f, "start_line": S["start"][i],
             "end_line": S["start"][i] + S["end"][i], "static": bool(fl & 1)}
        if fl & 8:
            s["inline"] = bool(fl & 2)
        s["exported"] = sh["exports"][S["exported"][i]]
        if fl & 16:
            s["kernel_doc"] = bool(fl & 4)
        if fl & 32:
            s["signature"] = S["signature"][i]
        syms.append(s)

    def sid(r):
        if r is None:
            return None
        return syms[r]["id"] if r >= 0 else sh["refs"][-1 - r]

    def edges(E):
        e_raw = _rawmap(E["raw"])
        via = {j: v for j, v in E["via"]}
        out, o = [], 0
        for j in range(len(E["ord"])):
            o += E["ord"][j]
            if j in e_raw:
                out.append((o, e_raw[j])); continue
            caller, callee = sid(E["caller"][j]), sid(E["callee"][j])
            kind, conf, source = sh["classes"][E["cls"][j]]
            name = E["name"][j]
            if name is None:
                name = callee.rsplit(":", 1)[1].split("@", 1)[0]
            e = {"caller": caller, "callee": callee, "callee_name": name, "kind": kind, "confidence": conf,
                 "file": symbol_file(caller), "line": E["line"][j], "count": E["count"][j]}
            if j in via:
                e["via"] = via[j]
            e["source"] = source
            out.append((o, e))
        return out

    return syms, edges(sh["out"]), edges(sh["in"])


# ---------------------------------------------------------------------- names
def encode_names(tree: dict, symbols: list[dict]) -> dict:
    """Every symbol: name, file (tree index), start line; ids derived like shards."""
    fidx = {f["path"]: i for i, f in enumerate(tree["files"])}
    cnt = Counter((s["file"], s["name"]) for s in symbols)
    order = sorted(range(len(symbols)), key=lambda i: (fidx[symbols[i]["file"]], symbols[i]["start_line"], i))
    N = {"name": [], "file": [], "start": [], "ids": {}}
    prev = 0
    for j, i in enumerate(order):
        s = symbols[i]
        fi = fidx[s["file"]]
        N["name"].append(s["name"])
        N["file"].append(fi - prev); prev = fi
        N["start"].append(s["start_line"])
        if derived_id(s["file"], s["name"], s["start_line"], cnt[(s["file"], s["name"])] > 1) != s["id"]:
            N["ids"][j] = s["id"]
    return {"format": FORMAT, "format_version": FORMAT_VERSION, **N}


def decode_names(names: dict, tree_files: list[str]) -> list[dict]:
    files = undelta(names["file"])
    cnt = Counter(zip(files, names["name"]))
    ids = _rawmap(names["ids"])
    out = []
    for j, n in enumerate(names["name"]):
        f = tree_files[files[j]]
        sid = ids.get(j) or derived_id(f, n, names["start"][j], cnt[(files[j], n)] > 1)
        out.append({"id": sid, "name": n, "file": f, "start_line": names["start"][j]})
    return out
