#!/usr/bin/env python3
"""T21 exact initcall model: initcall arrays of the linked vmlinux -> data/initcalls.json.

    extract.py dump        # LLVM tools in T2's image -> text dumps in the cache dir
    extract.py build       # dumps + data/symbols.json + source at the pin -> data/initcalls.json
    extract.py all         # dump, build
    extract.py sample      # data/initcalls.json -> fixtures/samples/initcalls.sample.json (slice only)

Defaults: arm64 defconfig from T2 at $KC_BUILD_ROOT/arm64-defconfig (read-only),
source tree $KC_BUILD_ROOT/src-28a2330, cache $KC_BUILD_ROOT/t21-cache/arm64-defconfig.
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(ROOT / "pipeline" / "T2"))

import initcalls as ic  # noqa: E402

DEFAULT_ROOT = os.environ.get("KC_BUILD_ROOT", "/home/nbhad/claude/kernel-build")
IMAGE = "kernel-city/t2-build:llvm"
EXTRACTOR_VERSION = "t21-1"
PIN = "28a23309c8e40d651faf4cc3cc9b71458a11b987"
KERNEL = {"version": "7.4-rc5", "commit": PIN, "describe": "v7.4-rc5-539-g28a23309c8e4"}


def paths(a):
    root = Path(a.root)
    name = f"{a.arch}-{a.config}"
    return {
        "build": Path(a.build) if a.build else root / name,
        "src": Path(a.src) if a.src else root / "src-28a2330",
        "cache": Path(a.cache) if a.cache else root / "t21-cache" / name,
    }


def tool(a, p, args: list[str]) -> str:
    """Run one LLVM tool in T2's image with the build dir mounted read-only; return stdout."""
    runtime = os.environ.get("KC_CONTAINER", "docker")
    cmd = [runtime, "run", "--rm", "--platform", "linux/amd64", "--user", f"{os.getuid()}:{os.getgid()}",
           "-v", f"{p['build']}:{p['build']}:ro", "-w", str(p["build"]), a.image, *args]
    print("+", " ".join(cmd[-len(args):]), flush=True)
    return subprocess.run(cmd, check=True, capture_output=True, text=True).stdout


def cmd_dump(a, p):
    c = p["cache"]
    c.mkdir(parents=True, exist_ok=True)
    b = p["build"]
    nm = tool(a, p, ["llvm-nm", "-n", "--defined-only", f"{b}/vmlinux"])
    (c / "nm.txt").write_text(nm)
    parsed = ic.parse_nm(nm)
    ends = [parsed.by_name[n] for n in ("__initcall_end", "__con_initcall_end") if n in parsed.by_name]
    stop = max(ends) + 16
    (c / "initdata.txt").write_text(tool(a, p, [
        "llvm-objdump", "-s", "-j", ".init.data", f"--stop-address={stop:#x}", f"{b}/vmlinux"]))
    (c / "sections.txt").write_text(tool(a, p, ["llvm-readelf", "-S", "-W", f"{b}/vmlinux"]))
    arch = tool(a, p, ["llvm-objdump", "-t", f"{b}/vmlinux.a"])
    keep = [ln for ln in arch.splitlines() if "file format" in ln or "__initcall__kmod_" in ln]
    (c / "archive.txt").write_text("\n".join(keep) + "\n")
    (c / "toolchain.txt").write_text(tool(a, p, ["llvm-nm", "--version"]))
    print(f"dumps in {c}")
    return 0


def object_sources(build: Path, src: Path, objs: set[str]) -> dict[str, str]:
    """object (rel to build) -> source (rel to src tree), from compile_commands.json, else the .cmd file."""
    import t2_kbuild as kb
    res = {}
    cc = build / "compile_commands.json"
    if cc.exists():
        for e in kb.read_compile_commands(cc, src, build):
            if e["obj"] in objs:
                res[e["obj"]] = e["src"]
    for o in objs - set(res):
        cf = kb.cmd_file(build, o)
        if cf.exists():
            parsed = kb.parse_cmd_source(cf.read_text(errors="replace"))
            if parsed:
                s = Path(parsed[1])
                s = Path(os.path.normpath(s if s.is_absolute() else build / s))
                try:
                    res[o] = s.relative_to(src).as_posix()
                except ValueError:
                    res[o] = "OUT:" + kb.rel(s, build)
    return res


class Source:
    def __init__(self, src: Path):
        self.src, self.cache = src, {}

    def lines(self, rel: str) -> list[str]:
        if rel not in self.cache:
            p = self.src / rel
            self.cache[rel] = p.read_text(errors="replace").split("\n") if p.is_file() else []
        return self.cache[rel]


def build_doc(cache: Path, symbols_doc: dict, src: Path, build: Path, arch: str, config: str) -> dict:
    nm = ic.parse_nm((cache / "nm.txt").read_text())
    entries = ic.read_entries(nm, (cache / "initdata.txt").read_text())
    archive = ic.parse_archive_syms((cache / "archive.txt").read_text())
    syms = symbols_doc["symbols"]
    by_file_name = defaultdict(list)
    by_id = {}
    for s in syms:
        by_file_name[(s["file"], s["name"])].append(s)
        by_id[s["id"]] = s
    objs = {archive[n][0] for e in entries for n in e["entry_symbols"] if n in archive}
    obj_src = object_sources(build, src, objs)
    source = Source(src)
    problems: list[str] = []
    problems_soft: list[str] = []
    how_counts: Counter = Counter()
    import t2_kbuild as kb

    def deps_of(obj):
        if not obj:
            return []
        cf = kb.cmd_file(build, obj)
        return ic.parse_deps(cf.read_text(errors="replace"), str(src)) if cf.exists() else []

    # runners: the functions that call through the arrays, and the line of that call
    runners = []
    runner_of = {}
    for name, r in ic.RUNNERS.items():
        cands = by_file_name.get((r["file"], name), [])
        sid = cands[0]["id"] if cands else None
        line = None
        if cands:
            s = cands[0]
            line = ic.call_line(source.lines(r["file"]), s["start_line"], s["end_line"], r["call"])
        if line is None:
            problems.append(f"runner {name}: call site not found in {r['file']}")
        runners.append({"id": sid, "name": name, "file": r["file"], "line": line, "levels": r["levels"]})
        for lv in r["levels"]:
            runner_of[lv] = runners[-1]

    out, edges = [], []
    level_rows = {}
    for order, e in enumerate(entries):
        lv = e["level"]
        rec = {"order": order, "level": lv, "position": e["position"]}
        if len(e["entry_symbols"]) != 1:
            problems.append(f"{lv}/{e['position']}: {len(e['entry_symbols'])} entry symbols at {e['entry_address']:#x}")
        ent = e["entry_symbols"][0] if e["entry_symbols"] else None
        sp = ic.split_entry(ent, lv) if ent else None
        if sp is None:
            # The function comes from the address; without an entry name we keep the address symbol.
            fn = e["function_symbols"][0] if e["function_symbols"] else None
            problems.append(f"{lv}/{e['position']}: entry symbol {ent!r} not parsed")
        else:
            fn = sp["function"]
        if fn not in e["function_symbols"]:
            problems.append(f"{lv}/{e['position']}: entry names {fn!r} but points at "
                            f"{e['function_symbols']} ({e['function_address']:#x})")
        obj, sec = archive.get(ent, (None, None)) if ent else (None, None)
        if sp and sec and sec != ic.section_of_id(sp["id"]):
            problems.append(f"{lv}/{e['position']}: section {sec} vs name suffix {sp['id']}")
        sec = sec or (ic.section_of_id(sp["id"]) if sp else None)
        main_src = obj_src.get(obj) if obj else None
        if main_src and main_src.startswith("OUT:"):
            main_src = None
        line = sp["line"] if sp else None
        cands = ([main_src] if main_src else []) + [d for d in deps_of(obj) if d != main_src]
        file, how, stmt = ic.pick_file(fn, line, cands, source.lines, lambda f, n: (f, n) in by_file_name)
        how_counts[how] += 1
        if how == "object" and line:
            problems_soft.append(f"{lv}/{e['position']}: {fn}: no file among {len(cands)} has the macro on line {line}")
        macro = ic.macro_on_line(stmt, fn) if stmt and how != "object" else None
        marg = ic.macro_arg(stmt, macro) if macro else None
        if marg == fn:
            marg = None
        sid = ic.resolve_symbol(fn, file, line, by_file_name) if fn else None
        rec.update({"function": fn, "symbol": sid, "file": file, "line": line, "macro": macro,
                    "macro_arg": marg,
                    "section": sec, "sync": bool(sec and sec.endswith("s.init") and not sec.endswith("rootfs.init")),
                    "object": obj, "entry": ent,
                    "entry_address": f"{e['entry_address']:016x}",
                    "function_address": f"{e['function_address']:016x}"})
        if sid is None:
            if file and file.endswith(".S"):
                reason = "assembly"
            elif file is None:
                reason = "no source file for object" if obj else "no object for entry"
            elif fn and main_src and file != main_src and ic.renamed_by_define(source.lines(main_src), fn):
                reason = f"renamed by #define in {main_src}"
            elif fn and not any(fn in ln for ln in source.lines(file)):
                reason = f"macro-generated by {macro}" if macro else "macro-generated"
            else:
                reason = "not in symbols.json"
            rec["unresolved"] = reason
        if sid and by_id[sid]["name"] != fn:
            problems.append(f"{sid} does not name {fn}")
        out.append({k: v for k, v in rec.items() if v is not None})
        run = runner_of[lv]
        if run["id"]:
            edge = {"caller": run["id"], "callee": sid, "callee_name": fn, "kind": "initcall",
                    "confidence": "confirmed", "source": "linker-section",
                    "file": run["file"], "line": run["line"], "order": order}
            edges.append(edge)
        row = level_rows.setdefault(lv, {"level": lv, "count": 0, "sections": []})
        row["count"] += 1
        if sec and sec not in row["sections"]:
            row["sections"].append(sec)

    levels = []
    for lid, lname, start, end in ic.LEVELS:
        if lid not in level_rows:
            continue
        r = level_rows[lid]
        levels.append({"level": lid, "name": lname, "start_symbol": start, "end_symbol": end,
                       "runner": runner_of[lid]["name"], "count": r["count"], "sections": r["sections"]})

    unresolved = Counter(r["unresolved"].split(" by ")[0] for r in out if "unresolved" in r)
    stats = {"initcalls": len(out), "resolved": sum(1 for r in out if "symbol" in r),
             "unresolved": dict(unresolved), "with_macro": sum(1 for r in out if "macro" in r),
             "edges": len(edges), "problems": len(problems),
             "file_from": dict(how_counts), "file_unverified": len(problems_soft),
             "per_level": {lv["level"]: lv["count"] for lv in levels}}
    toolchain = (cache / "toolchain.txt").read_text().strip().splitlines() if (cache / "toolchain.txt").exists() else []
    doc = {
        "contract": "initcalls", "schema_version": "1.0.0", "kernel": KERNEL,
        "build": {"arch": arch, "config": config, "compiler": symbols_doc["build"].get("compiler", "")},
        "generated_by": {
            "task": "T21", "tool": "pipeline/T21/extract.py", "extractor_version": EXTRACTOR_VERSION,
            "provenance": ("initcall arrays read from vmlinux .init.data (llvm-objdump -s), entries are "
                           "PREL32 offsets resolved to functions with llvm-nm; objects and input sections "
                           "from llvm-objdump -t vmlinux.a; symbol ids from data/symbols.json; macro from "
                           "the entry's source line at the pin" + (f"; {toolchain[1].strip()}" if len(toolchain) > 1 else "")),
            "stats": stats,
        },
        "runners": runners, "levels": levels, "initcalls": out, "edges": edges,
    }
    for ps in problems_soft:
        print("note:", ps)
    return doc, problems


def cmd_build(a, p):
    symbols = json.loads((Path(a.symbols)).read_text())
    doc, problems = build_doc(p["cache"], symbols, p["src"], p["build"], a.arch, a.config)
    for pr in problems[:50]:
        print("problem:", pr)
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, indent=1) + "\n")
    print(f"wrote {out}: {json.dumps(doc['generated_by']['stats'])}")
    return 1 if problems and a.strict else 0


def make_sample(doc: dict, tree: dict, syms: dict) -> dict:
    """Restrict a real document to the fixture slice (files in the sample tree)."""
    paths = {f["path"] for f in tree["files"]}
    ids = {s["id"] for s in syms["symbols"]}
    sample = json.loads(json.dumps(doc))
    keep = []
    for r in sample["initcalls"]:
        if r.get("file") not in paths:
            continue
        if r.get("symbol") and r["symbol"] not in ids:
            # the fixture symbols were regex-scanned; keep the name, not an id the sample lacks
            r.pop("symbol")
            r["unresolved"] = "not in fixture symbols"
        keep.append(r)
    sample["initcalls"] = keep
    # runners outside the slice (init/main.c, kernel/printk/printk.c) are dropped, and with
    # them their edges: a sample may only name paths and symbols the fixtures have
    sample["runners"] = [dict(run, id=run["id"] if run["id"] in ids else None)
                         for run in sample["runners"] if run["file"] in paths]
    orders = {r["order"] for r in keep}
    rids = {run["id"] for run in sample["runners"] if run["id"]}
    sample["edges"] = [dict(e, callee=e["callee"] if e["callee"] in ids else None)
                       for e in sample["edges"] if e["order"] in orders and e["caller"] in rids]
    sample["generated_by"]["provenance"] = ("SAMPLE: the fixture-slice subset of data/initcalls.json "
                                            "(extract.py sample); orders and positions are the real ones. "
                                            + sample["generated_by"]["provenance"])
    sample["generated_by"]["sample"] = True
    return sample


def cmd_sample(a, p):
    doc = json.loads(Path(a.out).read_text())
    tree = json.loads((ROOT / "fixtures/samples/tree.sample.json").read_text())
    syms = json.loads((ROOT / "fixtures/samples/symbols.sample.json").read_text())
    s = make_sample(doc, tree, syms)
    dst = ROOT / "fixtures/samples/initcalls.sample.json"
    dst.write_text(json.dumps(s, indent=1) + "\n")
    print(f"wrote {dst}: {len(s['initcalls'])} initcalls, {len(s['edges'])} edges")
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("step", choices=["dump", "build", "all", "sample"])
    ap.add_argument("--root", default=DEFAULT_ROOT)
    ap.add_argument("--arch", default="arm64")
    ap.add_argument("--config", default="defconfig")
    ap.add_argument("--build")
    ap.add_argument("--src")
    ap.add_argument("--cache")
    ap.add_argument("--image", default=IMAGE)
    ap.add_argument("--symbols", default=str(ROOT / "data" / "symbols.json"))
    ap.add_argument("--out", default=str(ROOT / "data" / "initcalls.json"))
    ap.add_argument("--strict", action="store_true", help="exit 1 if any cross-check fails")
    a = ap.parse_args(argv)
    p = paths(a)
    if a.step == "dump":
        return cmd_dump(a, p)
    if a.step == "build":
        return cmd_build(a, p)
    if a.step == "sample":
        return cmd_sample(a, p)
    return cmd_dump(a, p) or cmd_build(a, p)


if __name__ == "__main__":
    sys.exit(main())
