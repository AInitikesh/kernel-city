#!/usr/bin/env python3
"""Check Kernel City's guided tours (T24) against the real data.

    python3 pipeline/T24/check_tours.py                  # fixture tours vs fixtures/, and every tour vs data/ if present
    python3 pipeline/T24/check_tours.py --mode fixtures  # only tours with "requires": "fixtures", against fixtures/
    python3 pipeline/T24/check_tours.py --mode data      # every tour against data/ (fails if data/ is missing)
    python3 pipeline/T24/check_tours.py --tours DIR      # another tour directory (tests)

What is checked, per tour (exit 1 on any error):

* the tour validates against web/src/T24/tour.schema.json;
* anchors resolve: the selected symbol, file or directory exists; a claimed edge exists
  with the kind, confidence and source claimed (or, with "absent": true, does not exist);
  the initcall order, function and level match data/initcalls.json; the driver id and the
  device tree node (with its compatible string, matched by that driver) are in
  data/drivers.json; the trace event index names the function claimed;
* facts (counts, orders, lines) equal what the data says;
* text (titles, paragraphs, "look for" hints): every `name()` code span is a function
  in the data; every code span with a "/" is a path in the tree; every other code span is a
  symbol name, a known macro/compatible/driver name, or is spelled in the source (at the
  pinned commit) of a file the step anchors; every number of two or more digits outside code
  spans equals a fact, an anchor number or a line of an anchored symbol or edge; no timings.

Source text comes from fixtures/src/, else from the kernel clone at the pin
($KERNEL_REPO, else /home/nbhad/claude/kernel-src-28a2330, else ~/src/linux-kc). Without
either, source spelling checks are reported as skipped, not passed.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[2]
PIN = "28a23309c8e40d651faf4cc3cc9b71458a11b987"
TOURS = ROOT / "web/src/T24/tours"
SCHEMA = ROOT / "web/src/T24/tour.schema.json"

CODE_RE = re.compile(r"`([^`]+)`")
# A number of 2+ digits (or with thousands separators) not glued to a word, e.g. not arm64, a57, rc5.
NUM_RE = re.compile(r"(?<![\w.\-+])(\d{1,3}(?:,\d{3})+|\d{2,})(?![\w])")
TIME_RE = re.compile(r"\b\d+(?:\.\d+)?\s*(?:ms|us|µs|ns|s|sec|secs|seconds|milliseconds|microseconds|minutes)\b")
PATH_RE = re.compile(r"^[\w.+-]+(/[\w.+-]*)+$")
WS_RE = re.compile(r"\s+")
IDENT_CALL_RE = re.compile(r"^([A-Za-z_][A-Za-z0-9_]*)\(\)$")


# ---------------------------------------------------------------- data


@dataclass
class Data:
    label: str
    symbols: dict[str, dict]
    names: dict[str, list[str]]
    edges: dict[tuple[str, str], list[dict]]
    files: set[str]
    dirs: set[str]
    initcalls: dict | None
    drivers: dict | None
    calls_doc_meta: dict
    trace_dirs: list[Path]
    confirmed_by_source: dict[str, int] = field(default_factory=dict)


def _load(p: Path) -> dict:
    with p.open() as f:
        return json.load(f)


def load_data(mode: str) -> Data:
    if mode == "fixtures":
        s = ROOT / "fixtures/samples"
        sym, calls, tree = _load(s / "symbols.sample.json"), _load(s / "calls.sample.json"), _load(s / "tree.sample.json")
        ic = _load(s / "initcalls.sample.json") if (s / "initcalls.sample.json").exists() else None
        dr = _load(s / "drivers.sample.json") if (s / "drivers.sample.json").exists() else None
        traces = [ROOT / "data/overlay", s]
    else:
        d = ROOT / "data"
        if not (d / "symbols.json").exists():
            raise SystemExit("data/symbols.json missing: run with --mode fixtures, or bring data/ in (see docs/handoff/T24.md)")
        sym, calls, tree = _load(d / "symbols.json"), _load(d / "calls.json"), _load(d / "tree.json")
        ic = _load(d / "initcalls.json") if (d / "initcalls.json").exists() else None
        dr = _load(d / "drivers.json") if (d / "drivers.json").exists() else None
        traces = [d, d / "overlay"]
    symbols = {x["id"]: x for x in sym["symbols"]}
    names: dict[str, list[str]] = {}
    for x in sym["symbols"]:
        names.setdefault(x["name"], []).append(x["id"])
    edges: dict[tuple[str, str], list[dict]] = {}
    conf: dict[str, int] = {}
    for e in calls["edges"]:
        if e.get("callee"):
            edges.setdefault((e["caller"], e["callee"]), []).append(e)
        if e.get("confirmed_by", "").startswith("trace:"):
            conf[e.get("source", "")] = conf.get(e.get("source", ""), 0) + 1
    if ic:  # T21's linker-section edges join the call data in the app (installEdges)
        for e in ic.get("edges", []):
            if e.get("callee"):
                edges.setdefault((e["caller"], e["callee"]), []).append({**e, "kind": "initcall"})
    files = {f["path"] for f in tree["files"]}
    dirs = {d["path"] for d in tree.get("dirs", [])}
    meta = {k: v for k, v in calls.items() if k != "edges"}
    del calls
    return Data(mode, symbols, names, edges, files, dirs, ic, dr, meta, traces, conf)


@lru_cache(maxsize=None)
def trace_doc(dirs: tuple[Path, ...], name: str) -> dict | None:
    for d in dirs:
        p = d / f"{name}.json"
        if p.exists():
            return _load(p)
    return None


# ---------------------------------------------------------------- source text


def kernel_repo() -> Path | None:
    for c in (os.environ.get("KERNEL_REPO"), "/home/nbhad/claude/kernel-src-28a2330", str(Path.home() / "src/linux-kc")):
        if c and (Path(c) / ".git").exists():
            return Path(c)
    return None


@lru_cache(maxsize=None)
def source(path: str) -> str | None:
    f = ROOT / "fixtures/src" / path
    if f.exists():
        return f.read_text(errors="replace")
    repo = kernel_repo()
    if not repo:
        return None
    r = subprocess.run(["git", "-C", str(repo), "show", f"{PIN}:{path}"], capture_output=True)
    return r.stdout.decode(errors="replace") if r.returncode == 0 else None


# ---------------------------------------------------------------- checks


@dataclass
class Report:
    errors: list[str] = field(default_factory=list)
    skipped: list[str] = field(default_factory=list)
    counts: dict[str, int] = field(default_factory=lambda: {"anchors": 0, "edges": 0, "facts": 0, "spans": 0, "numbers": 0})

    def err(self, where: str, msg: str) -> None:
        self.errors.append(f"{where}: {msg}")


def schema_errors(tour: dict) -> list[str]:
    v = Draft202012Validator(_load(SCHEMA))
    return [f"{'/'.join(map(str, e.absolute_path)) or '(root)'}: {e.message[:200]}" for e in v.iter_errors(tour)]


def check_edge(c: dict, data: Data, where: str, rep: Report) -> None:
    rep.counts["edges"] += 1
    for end in ("caller", "callee"):
        if c[end] not in data.symbols:
            rep.err(where, f"edge {end} {c[end]} is not a symbol")
    found = data.edges.get((c["caller"], c["callee"]), [])
    if c.get("absent"):
        if found:
            rep.err(where, f"edge {c['caller']} -> {c['callee']} claimed absent but the data has {len(found)}")
        return
    if not found:
        rep.err(where, f"edge {c['caller']} -> {c['callee']} not in the call data")
        return
    ok = [e for e in found
          if (not c.get("kind") or e.get("kind") == c["kind"])
          and (not c.get("confidence") or e.get("confidence") == c["confidence"])
          and (not c.get("source") or e.get("source") == c["source"])]
    if not ok:
        have = sorted({(e.get("kind"), e.get("confidence"), e.get("source")) for e in found}, key=str)
        rep.err(where, f"edge {c['caller']} -> {c['callee']}: claimed {c.get('kind')}/{c.get('confidence')}/{c.get('source')}, data has {have}")
    elif c.get("observed") and not any(str(e.get("confirmed_by", "")).startswith("trace:") for e in ok):
        rep.err(where, f"edge {c['caller']} -> {c['callee']} claimed observed, but no matching edge is confirmed by a trace")


def trace_event(data: Data, name: str, idx: int) -> dict | None:
    doc = trace_doc(tuple(data.trace_dirs), name)
    if not doc:
        return None
    ev = doc.get("events", [])
    return ev[idx] if 0 <= idx < len(ev) else {"_out_of_range": len(ev)}


def check_anchors(a: dict, data: Data, where: str, rep: Report, numbers: set[int], files: set[str]) -> None:
    sel = a.get("select")
    if sel:
        rep.counts["anchors"] += 1
        if "sym" in sel:
            s = data.symbols.get(sel["sym"])
            if not s:
                rep.err(where, f"select.sym {sel['sym']} is not a symbol")
            else:
                files.add(s["file"])
                numbers.update((s["start_line"], s["end_line"]))
        if "file" in sel:
            if sel["file"] not in data.files:
                rep.err(where, f"select.file {sel['file']} is not a file in the tree")
            files.add(sel["file"])
        if "dir" in sel and sel["dir"] not in data.dirs:
            rep.err(where, f"select.dir {sel['dir']} is not a directory in the tree")
    if "hops" in a and a.get("view") != "graph":
        rep.err(where, "hops needs view: graph")
    t = a.get("trace")
    if t:
        rep.counts["anchors"] += 1
        numbers.add(t["event"])
        e = trace_event(data, t["trace"], t["event"])
        if e is None:
            rep.err(where, f"trace {t['trace']} not found in {', '.join(str(d.relative_to(ROOT)) for d in data.trace_dirs)}")
        elif "_out_of_range" in e:
            rep.err(where, f"trace {t['trace']} has {e['_out_of_range']} events; index {t['event']} is out of range")
        else:
            if e.get("kind") == "exit":
                rep.err(where, f"trace {t['trace']} event {t['event']} is an exit, not a call")
            if e.get("name") != t["fn"]:
                rep.err(where, f"trace {t['trace']} event {t['event']} is {e.get('name')}, not {t['fn']}")
            if e.get("symbol"):
                files.add(data.symbols.get(e["symbol"], {}).get("file", ""))
        if "trace" not in a.get("overlays", []):
            rep.err(where, "a trace anchor needs the trace overlay on")
    ic = a.get("initcall")
    if ic:
        rep.counts["anchors"] += 1
        numbers.add(ic["order"])
        doc = data.initcalls
        hit = next((x for x in (doc or {}).get("initcalls", []) if x["order"] == ic["order"]), None)
        if not hit:
            rep.err(where, f"initcall order {ic['order']} not in initcalls.json")
        else:
            numbers.add(hit["position"])
            if hit["function"] != ic["function"] or hit["level"] != ic["level"]:
                rep.err(where, f"initcall order {ic['order']} is {hit['function']} (level {hit['level']}), not {ic['function']} (level {ic['level']})")
            if hit.get("file"):
                files.add(hit["file"])
                if hit.get("line"):
                    numbers.add(hit["line"])
        if "initcalls" not in a.get("overlays", []):
            rep.err(where, "an initcall anchor needs the initcalls overlay on")
    drv = None
    if a.get("driver"):
        rep.counts["anchors"] += 1
        drv = next((d for d in (data.drivers or {}).get("drivers", []) if d["id"] == a["driver"]), None)
        if not drv:
            rep.err(where, f"driver {a['driver']} not in drivers.json")
        else:
            files.add(drv["file"])
            numbers.add(drv["line"])
            for r in drv.get("registration", []):
                numbers.update(x for x in (r.get("line"), (r.get("initcall") or {}).get("line")) if x)
        if a.get("pane") != "drivers":
            rep.err(where, "a driver anchor needs pane: drivers")
    dt = a.get("dt_node")
    if dt:
        rep.counts["anchors"] += 1
        tree = next((t for t in (data.drivers or {}).get("devicetrees", []) if t["id"] == dt["tree"]), None)
        node = next((n for n in (tree or {}).get("nodes", []) if n["path"] == dt["path"]), None)
        if not node:
            rep.err(where, f"device tree node {dt['tree']}:{dt['path']} not in drivers.json")
        else:
            if dt["compatible"] not in node.get("compatible", []):
                rep.err(where, f"{dt['path']} has compatible {node.get('compatible')}, not {dt['compatible']}")
            if drv and drv["id"] not in ((node.get("match") or {}).get("drivers") or []):
                rep.err(where, f"{dt['path']} is not matched by {drv['id']}")
    for c in a.get("edges", []):
        check_edge(c, data, where, rep)
        for end in ("caller", "callee"):
            s = data.symbols.get(c[end])
            if s:
                files.add(s["file"])
        for e in data.edges.get((c["caller"], c["callee"]), []):
            if e.get("line"):
                numbers.add(e["line"])
            if e.get("file"):
                files.add(e["file"])


def check_fact(f: dict, data: Data, where: str, rep: Report, numbers: set[int], files: set[str]) -> None:
    rep.counts["facts"] += 1
    k = f["kind"]
    ic = (data.initcalls or {}).get("initcalls", [])
    lv = {x["level"]: x for x in (data.initcalls or {}).get("levels", [])}

    def expect(actual, claimed=None) -> None:
        claimed = f.get("value") if claimed is None else claimed
        if actual != claimed:
            rep.err(where, f"fact {k} {json.dumps({x: y for x, y in f.items() if x not in ('kind',)})}: the data says {actual}")

    if "value" in f:
        numbers.add(f["value"])
    if k == "initcalls_total":
        expect(len(ic))
    elif k == "initcall_level_count":
        expect(lv.get(f["level"], {}).get("count"))
        expect(sum(1 for x in ic if x["level"] == f["level"]))
    elif k == "initcall_level_sync":
        expect(sum(1 for x in ic if x["level"] == f["level"] and x.get("sync")))
    elif k == "initcall_macro_count":
        expect(sum(1 for x in ic if x.get("macro") == f["macro"]))
    elif k == "initcall":
        hit = [x for x in ic if x["function"] == f["function"] and x["order"] == f["order"]]
        if not hit:
            rep.err(where, f"fact initcall {f['function']} order {f['order']}: no such initcall")
        else:
            x = hit[0]
            numbers.update((x["order"], x["position"]))
            if x.get("line"):
                numbers.add(x["line"])
            if x.get("file"):
                files.add(x["file"])
            if (x["level"], x["position"]) != (f["level"], f["position"]) or (f.get("macro") and x.get("macro") != f["macro"]):
                rep.err(where, f"fact initcall {f['function']}: data has level {x['level']} position {x['position']} macro {x.get('macro')}")
    elif k == "trace_events":
        doc = trace_doc(tuple(data.trace_dirs), f["trace"])
        expect(len(doc["events"]) if doc else None)
    elif k == "trace_calls":
        doc = trace_doc(tuple(data.trace_dirs), f["trace"])
        expect(sum(1 for e in doc["events"] if e.get("name") == f["fn"] and e.get("kind") != "exit") if doc else None)
    elif k == "confirmed_edges":
        expect(data.confirmed_by_source.get(f["source"], 0) if f.get("source") else sum(data.confirmed_by_source.values()))
    elif k == "callers":
        expect(len({c for (c, d) in data.edges if d == f["symbol"]}))
    elif k == "drivers_total":
        expect(len((data.drivers or {}).get("drivers", [])))
    elif k == "drivers_registered_by":
        expect(sum(1 for d in (data.drivers or {}).get("drivers", []) if any(r.get("how") == f["how"] for r in d.get("registration", []))))
    elif k == "dt_nodes_matched":
        tree = next((t for t in (data.drivers or {}).get("devicetrees", []) if t["id"] == f["tree"]), {})
        expect(sum(1 for n in tree.get("nodes", []) if f["driver"] in ((n.get("match") or {}).get("drivers") or [])))
    elif k == "runner_line":
        r = next((x for x in (data.initcalls or {}).get("runners", []) if x["id"] == f["symbol"]), None)
        expect(r["line"] if r else None)
    elif k == "symbol_line":
        s = data.symbols.get(f["symbol"])
        expect(s["start_line"] if s else None)
        if s:
            files.add(s["file"])
    else:
        rep.err(where, f"unknown fact kind {k}")


def known_terms(data: Data) -> set[str]:
    t: set[str] = set()
    for x in (data.initcalls or {}).get("initcalls", []):
        if x.get("macro"):
            t.add(x["macro"])
    for x in (data.initcalls or {}).get("levels", []):
        t.update((x["level"], x["name"], x["start_symbol"], x["end_symbol"]))
        t.update(x.get("sections", []))
    dr = data.drivers or {}
    for d in dr.get("drivers", []):
        t.update(x for x in (d.get("name"), d.get("var"), d.get("struct")) if x)
        t.update((d.get("of_match") or {}).get("compatible", []))
        for r in d.get("registration", []):
            if r.get("how"):
                t.add(r["how"])
            if (r.get("initcall") or {}).get("macro"):
                t.add(r["initcall"]["macro"])
    for b in dr.get("buses", []):
        t.update(x for x in (b.get("name"), b.get("var")) if x)
    for tr in dr.get("devicetrees", []):
        t.add(tr["id"])
        for n in tr.get("nodes", []):
            t.add(n["path"])
            t.update(n.get("compatible", []))
    return t


def check_text(texts: list[tuple[str, str]], data: Data, rep: Report, numbers: set[int], files: set[str], terms: set[str]) -> None:
    srcs = [WS_RE.sub(" ", s) for s in (source(f) for f in sorted(files) if f) if s is not None]
    for where, txt in texts:
        for m in TIME_RE.finditer(CODE_RE.sub(" ", txt)):
            rep.err(where, f"timing '{m.group(0)}': the trace's durations are inflated by QEMU emulation and tracing; don't cite them")
        for span in CODE_RE.findall(txt):
            rep.counts["spans"] += 1
            m = IDENT_CALL_RE.match(span)
            if m:
                if m.group(1) not in data.names:
                    rep.err(where, f"`{span}`: no function named {m.group(1)} in the data")
                continue
            if PATH_RE.match(span):
                p = span.rstrip("/")
                if p not in data.files and p not in data.dirs:
                    rep.err(where, f"`{span}`: not a path in the tree")
                continue
            if span in data.names or span in terms or span in data.symbols:
                continue
            if not files:
                rep.err(where, f"`{span}`: not a symbol or known name, and the step anchors no source file to find it in")
            elif not srcs:
                rep.skipped.append(f"{where}: `{span}` (no source text available)")
            elif not any(WS_RE.sub(" ", span) in s for s in srcs):
                rep.err(where, f"`{span}`: not a symbol or known name, and not spelled in {', '.join(sorted(files))} at the pin")
        for m in NUM_RE.finditer(CODE_RE.sub(" ", txt)):
            rep.counts["numbers"] += 1
            n = int(m.group(1).replace(",", ""))
            if n not in numbers:
                rep.err(where, f"number {m.group(1)} is not backed by a fact, an anchor or an anchored line")


def check_tour(tour: dict, data: Data, rep: Report) -> None:
    tid = tour.get("id", "?")
    for e in schema_errors(tour):
        rep.err(tid, "schema: " + e)
    if rep.errors and any(x.startswith(tid + ": schema") for x in rep.errors):
        return
    terms = known_terms(data)
    tour_numbers: set[int] = set()
    steps = tour["steps"]
    per_step: list[tuple[set[int], set[str]]] = []
    for i, st in enumerate(steps, 1):
        where = f"{tid} step {i}"
        nums: set[int] = set()
        files: set[str] = set()
        check_anchors(st["anchors"], data, where, rep, nums, files)
        a = st["anchors"]
        if st.get("evidence") in ("observed", "both"):
            real = a.get("trace") and not (trace_doc(tuple(data.trace_dirs), a["trace"]["trace"]) or {}).get("trace", {}).get("synthetic", True)
            if not real and not any(c.get("observed") for c in a.get("edges", [])):
                rep.err(where, "evidence observed/both needs a captured (not synthetic) trace anchor or an edge claimed observed")
        if a.get("trace") and (trace_doc(tuple(data.trace_dirs), a["trace"]["trace"]) or {}).get("trace", {}).get("synthetic") \
                and "SYNTHETIC" not in " ".join(st["text"]):
            rep.err(where, "a synthetic trace anchor: the text must say SYNTHETIC")
        for f in st.get("facts", []):
            check_fact(f, data, where, rep, nums, files)
        per_step.append((nums, files))
        tour_numbers |= nums
    # Numbers anywhere in the tour may cite any step's facts (summary, recaps).
    for i, st in enumerate(steps, 1):
        where = f"{tid} step {i}"
        nums, files = per_step[i - 1]
        texts = [(where + " title", st["title"])] + [(f"{where} text {j}", t) for j, t in enumerate(st["text"], 1)]
        texts += [(f"{where} look {j}", t) for j, t in enumerate(st.get("look", []), 1)]
        check_text(texts, data, rep, tour_numbers | {len(steps)}, files, terms)
    all_files = set().union(*(f for _, f in per_step)) if per_step else set()
    check_text([(f"{tid} title", tour["title"]), (f"{tid} summary", tour["summary"])], data, rep, tour_numbers, all_files, terms)


def load_tours(d: Path) -> list[tuple[Path, dict]]:
    return [(p, _load(p)) for p in sorted(d.glob("*.json"))]


def run(mode: str, tours_dir: Path, verbose: bool = True) -> Report:
    data = load_data(mode)
    rep = Report()
    for p, t in load_tours(tours_dir):
        if mode == "fixtures" and t.get("requires") != "fixtures":
            continue
        before = len(rep.errors)
        check_tour(t, data, rep)
        if verbose:
            n = len(rep.errors) - before
            print(f"  [{mode}] {p.name}: {t.get('id')} ({len(t.get('steps', []))} steps) {'OK' if not n else f'{n} error(s)'}")
    return rep


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--mode", choices=["auto", "fixtures", "data"], default="auto")
    ap.add_argument("--tours", type=Path, default=TOURS)
    a = ap.parse_args(argv)
    modes = ["fixtures"] + (["data"] if (ROOT / "data/symbols.json").exists() else []) if a.mode == "auto" else [a.mode]
    if a.mode == "auto" and "data" not in modes:
        print("check-T24: data/ is absent, so only the fixture tours are checked (the real tours need data/)")
    failed = False
    for m in modes:
        rep = run(m, a.tours)
        for e in rep.errors:
            print("  ERROR " + e)
        for s in rep.skipped[:20]:
            print("  skipped " + s)
        c = rep.counts
        print(f"check-T24 [{m}]: {len(rep.errors)} error(s); checked {c['anchors']} anchors, {c['edges']} edges, {c['facts']} facts, "
              f"{c['spans']} code spans, {c['numbers']} numbers" + (f"; {len(rep.skipped)} source checks skipped" if rep.skipped else ""))
        failed |= bool(rep.errors)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
