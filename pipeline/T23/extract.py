#!/usr/bin/env python3
"""T23: the arm64 assembly entry path, from the linked vmlinux.

    python3 pipeline/T23/extract.py extract   # vmlinux -> $KC_BUILD_ROOT/t23-cache/<arch>-<config>/asm.json
    python3 pipeline/T23/extract.py merge     # asm.json -> data/symbols.json + data/calls.json (idempotent)
    python3 pipeline/T23/extract.py check     # path _text -> start_kernel, names vs System.map
    python3 pipeline/T23/extract.py sample    # fixture-sized sample -> pipeline/T23/fixtures/
    python3 pipeline/T23/extract.py all       # extract, merge, check

Ground truth is the binary: llvm-nm / llvm-objdump / llvm-symbolizer from the T2
image (kernel-city/t2-build:llvm, LLVM 19, the toolchain that linked it) over T2's
read-only build of arm64 defconfig. Starting at the ELF entry point (_text) and the
other ways into the kernel that are not calls (secondary_entry,
secondary_holding_pen, the exception vectors and the EL2 hyp stub vectors), every
assembly group reached by a branch is added, plus the C functions that T7 did not
parse (the position-independent arch/arm64/kernel/pi/ objects, linked with a __pi_
prefix). Branches into C functions T7 already has become edges to T7's symbols.

Must run after T7 (symbols-T7) and T8 (indirect-T8): merge drops what an earlier
T23 merge added (symbols with generated_by.asm.symbol_ids, edges with source
"objdump") and adds the new result, so reruns are safe; T8 keeps direct edges.
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
from collections import deque
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import asm as A  # noqa: E402

DEFAULT_ROOT = os.environ.get("KC_BUILD_ROOT", "/home/nbhad/claude/kernel-build")
IMAGE = "kernel-city/t2-build:llvm"
VERSION = "t23-1"
LDS = "arch/arm64/kernel/vmlinux.lds.S"
# Ways into the kernel that are not calls: the ELF entry point is added from the header.
EXTRA_ROOTS = ["secondary_entry", "secondary_holding_pen", "vectors", "__hyp_stub_vectors"]
FIXTURE_FILES = [
    "arch/arm64/kernel/head.S", "arch/arm64/kernel/hyp-stub.S", "arch/arm64/mm/proc.S",
    LDS, "arch/arm64/kernel/pi/map_kernel.c", "init/main.c", "arch/arm64/kernel/smp.c",
]


def log(*a):
    print(*a, file=sys.stderr, flush=True)


# ------------------------------------------------------------------ tool runner
class Llvm:
    def __init__(self, build: Path, image: str, cache: Path):
        self.build, self.image, self.cache = build, image, cache
        self.vmlinux = build / "vmlinux"

    def run(self, args: list[str], stdin: str | None = None, cache_name: str | None = None) -> str:
        if cache_name:
            c = self.cache / cache_name
            if c.exists() and c.stat().st_mtime >= self.vmlinux.stat().st_mtime:
                return c.read_text()
        runtime = os.environ.get("KC_CONTAINER", "docker")
        cmd = [runtime, "run", "--rm", "-i", "--platform", "linux/amd64", "--user", f"{os.getuid()}:{os.getgid()}",
               "-v", f"{self.build}:{self.build}:ro", self.image, *args]
        log("+", " ".join(cmd[:12]), "..." if len(cmd) > 12 else "")
        r = subprocess.run(cmd, input=stdin, capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError(f"{args[0]} failed: {r.stderr[-2000:]}")
        if cache_name:
            (self.cache / cache_name).write_text(r.stdout)
        return r.stdout

    def nm(self) -> str:
        return self.run(["llvm-nm", "-n", "-S", "--defined-only", str(self.vmlinux)], cache_name="nm.txt")

    def objdump(self, names: list[str], tag: str) -> str:
        return self.run(["llvm-objdump", "-d", "--no-show-raw-insn", "--disassemble-symbols=" + ",".join(names),
                         str(self.vmlinux)], cache_name=f"objdump-{tag}.txt")

    def symbolize(self, addrs: list[int], tag: str) -> dict[int, list[dict]]:
        stdin = "".join(f"0x{a:x}\n" for a in addrs)
        out = self.run(["llvm-symbolizer", "--output-style=JSON", f"--obj={self.vmlinux}"], stdin=stdin)
        res = {}
        for ln in out.splitlines():
            ln = ln.strip()
            if not ln:
                continue
            d = json.loads(ln)
            res[int(d["Address"], 16)] = d.get("Symbol", [])
        return res


# ------------------------------------------------------------------ helpers
def load_built(files_tsv: Path) -> dict[str, str]:
    out = {}
    for ln in files_tsv.read_text().splitlines():
        if ln.startswith("#"):
            continue
        p = ln.split("\t")
        if len(p) >= 2:
            out[p[0]] = p[1]
    return out


def rel(path: str, src: Path) -> str | None:
    s = str(src).rstrip("/") + "/"
    if path.startswith(s):
        return os.path.normpath(path[len(s):])
    return None


def frame_loc(frames: list[dict], src: Path) -> tuple[str | None, int | None]:
    """Outermost frame (the function the address is in, after inlining) -> (path, line)."""
    if not frames:
        return None, None
    f = frames[-1]
    path = rel(f.get("FileName") or "", src)
    line = f.get("Line") or None
    return (path, line) if path else (None, None)


# ------------------------------------------------------------------ extract
def extract(build: Path, src: Path, cache: Path, files_tsv: Path, symbols_json: Path, image: str,
            arch: str, config: str) -> dict:
    t0 = time.time()
    cache.mkdir(parents=True, exist_ok=True)
    ll = Llvm(build, image, cache)
    elf = A.Elf(build / "vmlinux")
    nm = A.parse_nm(ll.nm())
    G = A.Groups(nm)
    built = load_built(files_tsv)
    built_S = sorted(p for p, st in built.items() if p.endswith(".S") and st == "builtin")
    asm_files: dict[str, A.AsmFile] = {}

    def asm_file(p: str) -> A.AsmFile:
        if p not in asm_files:
            asm_files[p] = A.AsmFile(p, (src / p).read_text(errors="replace"))
        return asm_files[p]

    t7 = json.loads(symbols_json.read_text())
    t7_by_file_name: dict[tuple[str, str], list[dict]] = {}
    for s in t7["symbols"]:
        if s.get("language", "c") == "asm":
            continue
        t7_by_file_name.setdefault((s["file"], s["name"]), []).append(s)
    prior = set(t7.get("generated_by", {}).get("asm", {}).get("symbol_ids", []))

    entry = G.at(elf.entry)
    assert entry is not None and entry.start == elf.entry, "no symbol at the ELF entry point"
    roots = [entry] + [g for g in (G.named(n) for n in EXTRA_ROOTS) if g is not None]

    resolved: dict[int, dict] = {}   # group start -> {"kind": "asm"|"c-new"|"c-t7"|"none", "sym" or "id", "name"}
    stats = {"unmapped_groups": [], "ambiguous": []}

    def resolve_group(g: A.Group, frames: list[dict]) -> dict:
        if g.start in resolved:
            return resolved[g.start]
        path, line = frame_loc(frames, src)
        r = None
        names = list(g.names)
        if path and path.endswith(".S"):
            af = asm_file(path)
            d = af.find(names, line)
            if d is not None:
                r = {"kind": "asm", "file": path, "def": d}
            else:
                # e.g. _text: placed by the linker script, its first instructions are head.S's image header
                for n in names:
                    ln = A.lds_assignment((src / LDS).read_text(), n)
                    if ln:
                        r = {"kind": "asm", "file": LDS, "def": A.AsmDef(n, ln, ln, "linker script",
                                                                       " ".join((src / LDS).read_text().split("\n")[ln - 1].split()))}
                        break
        elif path and (path.endswith(".c") or path.endswith(".h")):
            cn = [n[len(A.PI_PREFIX):] if n.startswith(A.PI_PREFIX) else n for n in names]
            for n in dict.fromkeys(cn):
                hits = t7_by_file_name.get((path, n), [])
                if hits:
                    if len(hits) > 1 and line:
                        hits = [h for h in hits if h["start_line"] <= line <= h["end_line"]] or hits
                    if hits[0]["id"] not in prior:
                        r = {"kind": "c-t7", "id": hits[0]["id"], "name": n, "file": path}
                        break
            if r is None:
                text = (src / path).read_text(errors="replace")
                for n in dict.fromkeys(cn):
                    d = A.c_definition(text, n, line)
                    if d:
                        r = {"kind": "c-new", "file": path, "name": n, "def": d}
                        break
        if r is None and not path:
            hits = []
            for p in built_S:
                d = asm_file(p).find(names)
                if d is not None:
                    hits.append((p, d))
            if len(hits) == 1:
                r = {"kind": "asm", "file": hits[0][0], "def": hits[0][1]}
            elif len(hits) > 1:
                stats["ambiguous"].append({"names": names, "files": [h[0] for h in hits]})
        if r is None:
            r = {"kind": "none", "name": names[0]}
            stats["unmapped_groups"].append({"names": names, "file": path, "line": line})
        r["group"] = g
        resolved[g.start] = r
        return r

    # BFS over groups, one objdump + symbolizer run per round
    seen = {g.start for g in roots}
    frontier = list(roots)
    disasm: dict[int, list[A.Insn]] = {}
    rounds = 0
    while frontier:
        rounds += 1
        names = sorted({n for g in frontier for n in g.names + g.inner})
        blocks = A.parse_objdump(ll.objdump(names, f"r{rounds}-{len(names)}"))
        for g in frontier:
            ins = []
            for start, lst in blocks.items():
                if g.start <= start < g.end:
                    ins += [i for i in lst if g.start <= i.addr < g.end]
            ins.sort(key=lambda i: i.addr)
            disasm[g.start] = ins
        frames = ll.symbolize([g.start for g in frontier], f"r{rounds}")
        nxt = []
        tgt_groups = []
        for g in frontier:
            r = resolve_group(g, frames.get(g.start, []))
            if r["kind"] not in ("asm", "c-new"):
                continue
            for b in A.branches(disasm[g.start], elf.u64):
                tg = G.at(b.target)
                if tg is None or tg.start == g.start:
                    continue
                tgt_groups.append(tg)
        new = list({tg.start: tg for tg in tgt_groups if tg.start not in resolved}.values())
        if new:
            fr = ll.symbolize([tg.start for tg in new], f"t{rounds}")
            for tg in new:
                r = resolve_group(tg, fr.get(tg.start, []))
                if r["kind"] in ("asm", "c-new") and tg.start not in seen:
                    seen.add(tg.start)
                    nxt.append(tg)
        frontier = nxt
        if rounds > 60:
            raise RuntimeError("BFS did not converge")

    # symbols
    existing_ids = {s["id"] for s in t7["symbols"] if s["id"] not in prior}
    sym_of: dict[int, dict] = {}
    symbols = []
    for start, r in sorted(resolved.items(), key=lambda kv: (kv[1].get("file", ""), kv[0])):
        g = r["group"]
        if r["kind"] == "asm":
            d: A.AsmDef = r["def"]
            sid = f"{r['file']}:{d.name}"
            if sid in existing_ids:
                sid += f"@{d.start}"
            af = asm_file(r["file"]) if r["file"].endswith(".S") and r["file"] != LDS else None
            exp = None
            if af is not None:
                exp = next((af.exports[n] for n in [d.name, *g.names] if n in af.exports), None)
            s = {"id": sid, "name": d.name, "kind": "function", "file": r["file"], "start_line": d.start,
                 "end_line": d.end, "static": g.static, "inline": False, "exported": exp,
                 "kernel_doc": False, "signature": d.text, "language": "asm"}
        elif r["kind"] == "c-new":
            st, en, sig, kdoc = r["def"]
            sid = f"{r['file']}:{r['name']}"
            if sid in existing_ids:
                sid += f"@{st}"
            s = {"id": sid, "name": r["name"], "kind": "function", "file": r["file"], "start_line": st,
                 "end_line": en, "static": g.static, "inline": False, "exported": None,
                 "kernel_doc": kdoc, "signature": sig, "language": "c"}
        else:
            continue
        existing_ids.add(sid)
        symbols.append(s)
        sym_of[start] = s

    def callee_of(tg: A.Group) -> tuple[str | None, str]:
        r = resolved.get(tg.start)
        if r and tg.start in sym_of:
            return sym_of[tg.start]["id"], sym_of[tg.start]["name"]
        if r and r["kind"] == "c-t7":
            return r["id"], r["name"]
        n = tg.names[0]
        return None, (n[len(A.PI_PREFIX):] if n.startswith(A.PI_PREFIX) else n)

    # edges: lines from DWARF where it lands in the caller's file and range, else the source line
    # in the caller's range that spells the target (or one of its aliases)
    pending = []
    for start, s in sym_of.items():
        g = resolved[start]["group"]
        for b in A.branches(disasm.get(start, []), elf.u64):
            tg = G.at(b.target)
            if tg is None or tg.start == g.start:
                continue
            pending.append((s, g, tg, b))
    frames = ll.symbolize(sorted({b.addr for *_, b in pending}), "branches") if pending else {}
    acc: dict[tuple, dict] = {}
    line_from = {"dwarf": 0, "source": 0, "dwarf_other_file": 0, "symbol_start": 0}
    for s, g, tg, b in pending:
        callee, cname = callee_of(tg)
        path, line = frame_loc(frames.get(b.addr, []), src)
        efile, eline = s["file"], None
        alias = list(tg.names) + [n[len(A.PI_PREFIX):] for n in tg.names if n.startswith(A.PI_PREFIX)] + [cname]
        dw = line if path == s["file"] and line and s["start_line"] <= line <= s["end_line"] else None
        if s["file"] != LDS:
            # Assembler DWARF lines drift after macro expansions, and a C tail call can carry
            # the function's opening line, so a line that spells the target (or an alias) wins:
            # the DWARF line if it does, else the first such line in the caller.
            sf = asm_file(s["file"])
            if dw and sf.line_mentioning(alias, dw - 1, dw) == dw and not s["file"].endswith(".S"):
                eline = dw; line_from["dwarf"] += 1
            else:
                eline = sf.line_mentioning(alias, s["start_line"], s["end_line"])
                if eline:
                    line_from["source"] += 1
        if eline is None and dw:
            eline = dw; line_from["dwarf"] += 1
        if eline is None and path and line:
            efile, eline = path, line; line_from["dwarf_other_file"] += 1     # e.g. _text: head.S's image header
        if eline is None:
            eline = s["start_line"]; line_from["symbol_start"] += 1
        k = (s["id"], callee or "", cname)
        e = acc.get(k)
        if e is None:
            acc[k] = {"caller": s["id"], "callee": callee, "callee_name": cname, "kind": "direct",
                      "confidence": "confirmed", "file": efile, "line": eline, "count": 1, "source": "objdump",
                      "_sites": {b.addr}, "_how": {b.how}, "_mn": {b.mnem}}
        else:
            if b.addr not in e["_sites"]:
                e["_sites"].add(b.addr)
                e["count"] = len(e["_sites"])
            if (efile, eline) < (e["file"], e["line"]) and efile == e["file"]:
                e["line"] = eline
            e["_how"].add(b.how); e["_mn"].add(b.mnem)
    edges, how = [], {}
    for e in acc.values():
        for h in e.pop("_how"):
            how[h] = how.get(h, 0) + 1
        e.pop("_sites"); e.pop("_mn")
        edges.append(e)
    edges.sort(key=lambda e: (e["caller"], e["callee_name"], e["callee"] or ""))

    pi_names = sorted({n for r in resolved.values() for n in r["group"].names if n.startswith(A.PI_PREFIX)
                       and r["kind"] in ("asm", "c-new", "c-t7")})
    stats.update({
        "rounds": rounds, "groups_reached": len(resolved),
        "asm_symbols": sum(1 for s in symbols if s["language"] == "asm"),
        "c_symbols_added": sum(1 for s in symbols if s["language"] == "c"),
        "edges": len(edges), "edges_to_t7": sum(1 for e in edges if e["callee"] and e["callee"] not in {x["id"] for x in symbols}),
        "edges_unresolved": sum(1 for e in edges if e["callee"] is None),
        "edge_line_from": line_from, "edges_by_branch_kind": how,
        "pi_prefixed_names_reached": len(pi_names), "seconds": round(time.time() - t0, 1),
    })
    roots_out = [{"name": resolved[g.start]["def"].name if resolved[g.start]["kind"] == "asm" else g.names[0],
                  "address": f"0x{g.start:x}", "why": "ELF entry point (e_entry)" if g is entry else "entered without a call"}
                 for g in roots]
    return {"version": VERSION, "arch": arch, "config": config, "kernel": t7["kernel"],
            "roots": roots_out, "pi_names": pi_names, "symbols": symbols, "edges": edges, "stats": stats}


# ------------------------------------------------------------------ merge
PROVENANCE = ("T23: assembly entry path of arm64 defconfig read from the linked vmlinux with LLVM 19 "
              "(llvm-nm symbol table and sizes, llvm-objdump branches: bl, b, b.cond, cbz/cbnz, tbz/tbnz, and "
              "br/blr through a register loaded by adrp+add, adr or a literal-pool ldr read from the ELF file; "
              "llvm-symbolizer DWARF lines). Reached from the ELF entry point _text and the non-call entries "
              "secondary_entry, secondary_holding_pen, vectors, __hyp_stub_vectors. Symbols: assembly groups "
              "(language asm, SYM_*_START..SYM_*_END lines; _text is the linker-script assignment) and the "
              "position-independent arch/arm64/kernel/pi/ C functions T7 does not parse (language c, linked as "
              "__pi_<name>). Edges: source objdump, direct, confirmed.")


def merge(asm_doc: dict, symbols_path: Path, calls_path: Path) -> dict:
    sdoc = json.loads(symbols_path.read_text())
    cdoc = json.loads(calls_path.read_text())
    prior = set(sdoc.get("generated_by", {}).get("asm", {}).get("symbol_ids", []))
    sdoc["symbols"] = [s for s in sdoc["symbols"] if s["id"] not in prior and s.get("language") != "asm"]
    ids = {s["id"] for s in sdoc["symbols"]}
    clash = [s["id"] for s in asm_doc["symbols"] if s["id"] in ids]
    if clash:
        raise RuntimeError(f"T23 ids clash with existing symbols: {clash[:5]}")
    sdoc["symbols"] += asm_doc["symbols"]
    ids |= {s["id"] for s in asm_doc["symbols"]}
    bad = [e for e in asm_doc["edges"] if e["callee"] and e["callee"] not in ids]
    if bad:
        raise RuntimeError(f"T23 edges name unknown callees (rerun extract after T7): {bad[:3]}")
    info = {"task": "T23", "tool": "pipeline/T23/extract.py", "extractor_version": asm_doc["version"],
            "provenance": PROVENANCE, "roots": asm_doc["roots"], "stats": asm_doc["stats"],
            "symbol_ids": [s["id"] for s in asm_doc["symbols"]]}
    sdoc["generated_by"]["asm"] = info
    sdoc["schema_version"] = bump(sdoc["schema_version"])
    cdoc["edges"] = [e for e in cdoc["edges"] if e["source"] != "objdump"] + asm_doc["edges"]
    cdoc["edges"].sort(key=lambda e: (e["caller"], e["callee_name"], e["callee"] or "", e["kind"]))
    cdoc["generated_by"]["asm"] = {k: v for k, v in info.items() if k != "symbol_ids"}
    cdoc["schema_version"] = bump(cdoc["schema_version"])
    write_json(symbols_path, sdoc)
    write_json(calls_path, cdoc)
    return {"symbols": len(asm_doc["symbols"]), "edges": len(asm_doc["edges"])}


def bump(v: str) -> str:
    """language / "objdump" arrived in schema 1.1.0."""
    major, minor, patch = (int(x) for x in v.split("."))
    return v if (major, minor) >= (1, 1) else "1.1.0"


def write_json(p: Path, doc: dict) -> None:
    tmp = p.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(doc, separators=(",", ":")))
    tmp.replace(p)


# ------------------------------------------------------------------ check
def boot_path(symbols: list[dict], edges: list[dict], start: str, goal: str) -> list[dict] | None:
    """Shortest caller->callee chain of edges from symbol id `start` to `goal`."""
    out: dict[str, list[dict]] = {}
    for e in edges:
        if e["callee"]:
            out.setdefault(e["caller"], []).append(e)
    prev: dict[str, dict | None] = {start: None}
    q = deque([start])
    while q:
        u = q.popleft()
        if u == goal:
            chain = []
            while prev[u] is not None:
                chain.append(prev[u]); u = prev[u]["caller"]
            return chain[::-1]
        for e in out.get(u, []):
            if e["callee"] not in prev:
                prev[e["callee"]] = e
                q.append(e["callee"])
    return None


ENTRY_ID = f"{LDS}:_text"
GOALS = [("init/main.c:start_kernel", ENTRY_ID),
         ("arch/arm64/kernel/smp.c:secondary_start_kernel", "arch/arm64/kernel/head.S:secondary_entry")]


def spelled(text_lines: list[str], names: list[str], lo: int, hi: int, call: bool) -> bool:
    import re
    span = "\n".join(text_lines[lo - 1:hi])
    tail = r"\s*\(" if call else r"(?![A-Za-z0-9_])"
    return any(re.search(r"(?<![A-Za-z0-9_])" + re.escape(n) + tail, span) for n in names)


def check(symbols_path: Path, calls_path: Path, system_map: Path | None, src: Path | None = None) -> int:
    sdoc = json.loads(symbols_path.read_text())
    cdoc = json.loads(calls_path.read_text())
    asm_ids = set(sdoc["generated_by"].get("asm", {}).get("symbol_ids", []))
    syms = [s for s in sdoc["symbols"] if s["id"] in asm_ids]
    edges = [e for e in cdoc["edges"] if e["source"] == "objdump"]
    bad = 0
    for goal, start in GOALS:
        chain = boot_path(syms, edges, start, goal)
        if chain is None:
            print(f"FAIL no path {start} -> {goal}"); bad += 1; continue
        print(f"ok   {start} -> {goal} in {len(chain)} edges:")
        for e in chain:
            print(f"       {e['caller'].split(':')[-1]:>24} -> {e['callee_name']:<24} {e['file']}:{e['line']}")
    callers = [e["caller"] for e in cdoc["edges"] if e["callee"] == "init/main.c:start_kernel"]
    print(("ok   " if callers else "FAIL ") + f"start_kernel callers: {callers}")
    bad += not callers
    if system_map and system_map.exists():
        names = {ln.split()[2] for ln in system_map.read_text().splitlines() if len(ln.split()) == 3}
        miss = [s["id"] for s in syms if s["name"] not in names and A.PI_PREFIX + s["name"] not in names]
        print(("ok   " if not miss else "FAIL ") + f"{len(syms) - len(miss)}/{len(syms)} T23 symbol names in System.map"
              + (f"; missing {miss[:5]}" if miss else ""))
        bad += bool(miss)
    if src and src.is_dir():
        lines = {}
        get = lambda p: lines.setdefault(p, (src / p).read_text(errors="replace").split("\n"))  # noqa: E731
        miss = [x["id"] for x in syms
                if not spelled(get(x["file"]), [x["name"]], x["start_line"], x["end_line"], x.get("language") != "asm")]
        print(("ok   " if not miss else "FAIL ") + f"{len(syms) - len(miss)}/{len(syms)} T23 symbol names spelled "
              f"on their lines at the pin" + (f"; not: {miss[:5]}" if miss else ""))
        bad += bool(miss)
        nolines = []
        for e in edges:
            n = e["callee_name"]
            names = [n, A.PI_PREFIX + n, n[len(A.PI_PREFIX):] if n.startswith(A.PI_PREFIX) else n]
            if not spelled(get(e["file"]), names, e["line"], e["line"], False):
                nolines.append(f"{e['caller'].split(':')[-1]}->{e['callee_name']} {e['file']}:{e['line']}")
        print(f"info {len(edges) - len(nolines)}/{len(edges)} objdump edges sit on a line that spells the callee"
              + (f"; the rest are inside macros or inlined wrappers, e.g. {nolines[:3]}" if nolines else ""))
    return 1 if bad else 0


# ------------------------------------------------------------------ sample
def sample(symbols_path: Path, calls_path: Path, out: Path) -> dict:
    """Fixture-sized documents: T23 symbols and edges in FIXTURE_FILES, plus the C callees there."""
    sdoc = json.loads(symbols_path.read_text())
    cdoc = json.loads(calls_path.read_text())
    asm_ids = set(sdoc["generated_by"]["asm"]["symbol_ids"])
    files = set(FIXTURE_FILES)
    keep = {s["id"]: s for s in sdoc["symbols"] if s["id"] in asm_ids and s["file"] in files}
    edges = [e for e in cdoc["edges"] if e["source"] == "objdump" and e["caller"] in keep]
    by_id = {s["id"]: s for s in sdoc["symbols"]}
    for e in edges:
        c = e["callee"]
        if c and c not in keep and by_id[c]["file"] in files:
            keep[c] = by_id[c]
    edges = [e for e in edges if e["callee"] is None or e["callee"] in keep]
    gb = {"task": "T23", "tool": "pipeline/T23/extract.py sample",
          "provenance": "Sample of the T23 merge of data/symbols.json and data/calls.json: the T23 symbols and "
                        "objdump edges whose files are vendored in fixtures/src (vendored_asm in "
                        "fixtures/manifest.json), plus their C callees there (from T7)."}
    head = {"schema_version": "1.1.0", "kernel": sdoc["kernel"], "build": sdoc["build"], "generated_by": gb}
    out.mkdir(parents=True, exist_ok=True)
    ss = {"contract": "symbols", **head, "symbols": sorted(keep.values(), key=lambda s: (s["file"], s["start_line"]))}
    cs = {"contract": "calls", **head, "build": cdoc["build"], "edges": edges}
    (out / "asm.symbols.sample.json").write_text(json.dumps(ss, indent=1) + "\n")
    (out / "asm.calls.sample.json").write_text(json.dumps(cs, indent=1) + "\n")
    return {"symbols": len(ss["symbols"]), "edges": len(edges)}


# ------------------------------------------------------------------ main
def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("step", choices=["extract", "merge", "check", "sample", "all"])
    ap.add_argument("--root", default=DEFAULT_ROOT)
    ap.add_argument("--arch", default="arm64")
    ap.add_argument("--config", default="defconfig")
    ap.add_argument("--data", default=str(ROOT / "data"))
    ap.add_argument("--image", default=IMAGE)
    a = ap.parse_args(argv)
    root, name, data = Path(a.root), f"{a.arch}-{a.config}", Path(a.data)
    build, src, cache = root / name, root / "src-28a2330", root / "t23-cache" / name
    files_tsv = data / "build" / name / "files.tsv"
    asm_json = cache / "asm.json"
    sp, cp = data / "symbols.json", data / "calls.json"
    rc = 0
    if a.step in ("extract", "all"):
        doc = extract(build, src, cache, files_tsv, sp, a.image, a.arch, a.config)
        asm_json.write_text(json.dumps(doc, indent=1, default=str))
        log(f"wrote {asm_json}: {doc['stats']['asm_symbols']} asm + {doc['stats']['c_symbols_added']} C symbols, "
            f"{doc['stats']['edges']} edges ({doc['stats']['seconds']}s)")
        if doc["stats"]["unmapped_groups"]:
            log(f"  {len(doc['stats']['unmapped_groups'])} groups without a spelled definition, e.g. "
                + ", ".join(u["names"][0] for u in doc["stats"]["unmapped_groups"][:8]))
    if a.step in ("merge", "all"):
        r = merge(json.loads(asm_json.read_text()), sp, cp)
        log(f"merged {r['symbols']} symbols and {r['edges']} edges into {sp} and {cp}")
    if a.step in ("check", "all"):
        rc = check(sp, cp, build / "System.map", src)
    if a.step == "sample":
        r = sample(sp, cp, HERE / "fixtures")
        log(f"wrote {r['symbols']} symbols and {r['edges']} edges to {HERE / 'fixtures'}")
    return rc


if __name__ == "__main__":
    sys.exit(main())
