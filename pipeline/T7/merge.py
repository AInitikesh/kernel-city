"""T7 stage 2: merge the per-TU cache into data/symbols.json and data/calls.json.

Pure Python, runs on the host. The resolution rules live in build_docs() so they
can be tested without libclang.
"""
from __future__ import annotations

import json
import os
from collections import defaultdict
from pathlib import Path

from extract_tu import EXTRACTOR_VERSION, cache_name, clang_args

KERNEL = {"version": "7.4-rc5", "commit": "28a23309c8e40d651faf4cc3cc9b71458a11b987",
          "describe": "v7.4-rc5-539-g28a23309c8e4"}
SCHEMA_VERSION = "1.0.0"
TOOL = "pipeline/T7/extract.py"


def read_units(files_tsv: Path) -> dict[str, str]:
    """path -> 'vmlinux' or the module name, for files compiled in this config."""
    units = {}
    if not files_tsv.exists():
        return units
    for line in files_tsv.read_text().splitlines():
        if line.startswith("#"):
            continue
        parts = line.split("\t")
        if len(parts) < 3:
            continue
        path, status, module = parts[0], parts[1], parts[2]
        if status == "builtin":
            units[path] = "vmlinux"
        elif status == "module":
            units[path] = module or "?"
    return units


def assign_ids(funcs: list[dict]) -> None:
    """'<path>:<name>', and '@<start_line>' for the 2nd+ definition of a name in one file."""
    by = defaultdict(list)
    for f in funcs:
        by[(f["file"], f["name"])].append(f)
    for (path, name), group in by.items():
        group.sort(key=lambda f: f["start_line"])
        for i, f in enumerate(group):
            f["id"] = f"{path}:{name}" if i == 0 else f"{path}:{name}@{f['start_line']}"


def pick_global(name: str, caller_unit: str | None, global_defs: dict, units: dict) -> str | None:
    """Resolve an extern call by name, as the linker would: the unique non-static
    definition, preferring the caller's own link unit (vmlinux or its module)."""
    cands = global_defs.get(name, [])
    if len(cands) == 1:
        return cands[0]["id"]
    if not cands:
        return None
    want = caller_unit or "vmlinux"
    same = [c for c in cands if units.get(c["file"]) == want]
    if len(same) == 1:
        return same[0]["id"]
    if want != "vmlinux":  # a module may call into vmlinux
        core = [c for c in cands if units.get(c["file"]) == "vmlinux"]
        if len(core) == 1 and not same:
            return core[0]["id"]
    return None


def build_docs(tu_docs: list[dict], units: dict[str, str]) -> tuple[list[dict], list[dict], dict]:
    """tu_docs: per-TU cache documents. Returns (symbols, edges, stats)."""
    funcs: dict[tuple, dict] = {}
    exports, dropped = [], set()
    for d in tu_docs:
        for f in d["functions"]:
            key = (f["file"], f["name"], f["start_line"])
            if key not in funcs:
                funcs[key] = f
        for sym, kind, line, _macro in d["exports"]:
            exports.append((d["file"], sym, kind, line))
        for x in d.get("dropped", []):
            dropped.add(tuple(x))
    syms = sorted(funcs.values(), key=lambda f: (f["file"], f["start_line"], f["name"]))
    assign_ids(syms)

    global_defs = defaultdict(list)
    for s in syms:
        if not s["static"]:
            global_defs[s["name"]].append(s)

    # exports: the non-static function of that name in the exporting file, else the unique global one
    by_file_name = defaultdict(list)
    for s in syms:
        by_file_name[(s["file"], s["name"])].append(s)
    exported = {}
    unmatched = 0
    for path, sym, kind, _line in exports:
        hit = [s for s in by_file_name.get((path, sym), []) if not s["static"]]
        if not hit and len(global_defs.get(sym, [])) == 1:
            hit = global_defs[sym]
        if hit:
            for s in hit:
                exported[s["id"]] = kind
        else:
            unmatched += 1  # data exports (e.g. generic_ro_fops) or not a function here

    symbols = []
    for s in syms:
        symbols.append({
            "id": s["id"], "name": s["name"], "kind": "function", "file": s["file"],
            "start_line": s["start_line"], "end_line": s["end_line"],
            "static": s["static"], "inline": s["inline"],
            "exported": exported.get(s["id"]),
            "kernel_doc": s["kernel_doc"], "signature": s["signature"],
        })

    key_to_id = {(s["file"], s["name"], s["start_line"]): s["id"] for s in syms}
    edges_acc: dict[tuple, dict] = {}
    unresolved = 0
    for s in syms:
        caller_unit = units.get(s["file"])
        sites = {}
        for line, col, cname, target, static in s["calls"]:
            sites.setdefault((line, col), (cname, target, static))
        for (line, col), (cname, target, static) in sorted(sites.items()):
            callee = None
            if target:
                callee = key_to_id.get((target[0], cname, target[1]))
            if callee is None and not static:
                callee = pick_global(cname, caller_unit, global_defs, units)
            if callee is None:
                unresolved += 1
            k = (s["id"], callee, cname)
            e = edges_acc.get(k)
            if e is None:
                edges_acc[k] = {"caller": s["id"], "callee": callee, "callee_name": cname,
                                "kind": "direct", "confidence": "confirmed", "file": s["file"],
                                "line": line, "count": 1, "source": "libclang"}
            else:
                e["count"] += 1
                e["line"] = min(e["line"], line)
    edges = sorted(edges_acc.values(), key=lambda e: (e["caller"], e["callee_name"], e["callee"] or ""))
    stats = {
        "translation_units": len(tu_docs),
        "tu_with_errors": sum(1 for d in tu_docs if d.get("n_errors")),
        "functions": len(symbols),
        "exported": sum(1 for s in symbols if s["exported"]),
        "export_uses_not_matched_to_a_function": unmatched,
        "macro_named_functions_dropped": len(dropped),
        "edges": len(edges),
        "call_sites": sum(e["count"] for e in edges),
        "call_sites_unresolved": unresolved,
    }
    return symbols, edges, stats


def load_cache(build: Path, src: Path, cache: Path) -> tuple[list[dict], list[str]]:
    entries = json.loads((build / "compile_commands.json").read_text())
    docs, missing = [], []
    s = str(src)
    for e in entries:
        main = os.path.normpath(os.path.join(e["directory"], e["file"]))
        if not main.startswith(s + "/") or not main.endswith(".c"):
            continue
        rel = main[len(s) + 1:]
        p = cache / cache_name(rel, clang_args(e))
        if p.exists():
            docs.append(json.loads(p.read_text()))
        else:
            missing.append(rel)
    return docs, missing


def header(contract: str, arch: str, config: str, compiler: str, stats: dict, provenance: str) -> dict:
    return {
        "contract": contract, "schema_version": SCHEMA_VERSION, "kernel": KERNEL,
        "build": {"arch": arch, "config": config, "compiler": compiler, "extractor": "libclang"},
        "generated_by": {"task": "T7", "tool": TOOL, "extractor_version": EXTRACTOR_VERSION,
                         "provenance": provenance, "stats": stats},
    }


PROVENANCE = (
    "libclang 19 (python3-clang, in the T2 image) over every .c entry of T2's compile_commands.json "
    "for {arch} {config}, LLVM=1, with kbuild's own flags. Functions: definitions in the source tree "
    "(.c files and headers) whose name followed by '(' is spelled in the definition, so macro-generated "
    "names such as __do_sys_read are left out. exported: the EXPORT_SYMBOL* macro used (wrappers resolved "
    "to the macro they expand to; exports compiled out are ignored). Calls: CALL_EXPR whose callee is a "
    "named function (no __builtin_*, no calls through pointers); a callee defined in the same TU is "
    "resolved exactly, an extern one by its unique non-static definition (same module or vmlinux first), "
    "else callee is null. Not parsed: assembly, generated .c files in the build dir, the vDSO and the EFI "
    "stub (absent from compile_commands.json)."
)


def main(build: Path, src: Path, cache: Path, files_tsv: Path, out_dir: Path, arch: str, config: str) -> int:
    docs, missing = load_cache(build, src, cache)
    print(f"{len(docs)} TU results in cache, {len(missing)} missing")
    if missing:
        print("  missing:", *missing[:10])
    units = read_units(files_tsv)
    symbols, edges, stats = build_docs(docs, units)
    stats["tu_missing_from_cache"] = len(missing)
    compiler = "clang 19.1.7 (LLVM=1)"
    info = files_tsv.parent / "build-info.txt"
    if info.exists():
        for line in info.read_text().splitlines():
            if line.startswith("toolchain="):
                compiler = line.split("=", 1)[1] + " (LLVM=1)"
    prov = PROVENANCE.format(arch=arch, config=config)
    sdoc = header("symbols", arch, config, compiler, stats, prov) | {"symbols": symbols}
    cdoc = header("calls", arch, config, compiler, stats, prov) | {"edges": edges}
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, doc in (("symbols.json", sdoc), ("calls.json", cdoc)):
        (out_dir / name).write_text(json.dumps(doc, separators=(",", ":")) + "\n")
    for k, v in stats.items():
        print(f"  {k}: {v}")
    print(f"wrote {out_dir / 'symbols.json'} and {out_dir / 'calls.json'}")
    return 0
