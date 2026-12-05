#!/usr/bin/env python3
"""T13: parse `trace-cmd report` function_graph text into a trace overlay.

    python3 pipeline/T13/parse_trace.py REPORT.txt --captured  --out data/overlay/trace-<name>.json
    python3 pipeline/T13/parse_trace.py REPORT.txt --synthetic --out ...

Input is the text `trace-cmd report` prints for `trace-cmd record -p function_graph`:

     bash-1994  [002]  5237.442467: funcgraph_entry:                   |  vfs_read() {
     bash-1994  [002]  5237.442469: funcgraph_entry:        0.522 us   |    rw_verify_area();
     bash-1994  [002]  5237.442488: funcgraph_exit:       + 17.237 us  |  }

Accepted variations: latency flags after the CPU (`report -l`), duration markers
(+ ! # * @ $), nanosecond timestamps (`report -t`), `funcgraph-tail` comments
(`} /* vfs_read */`), `funcgraph-retval` comments (`/* = 0x0 */`), and compiler
suffixes on names (`foo.isra.0`, `.constprop.N`, `.part.N`, `.cold`).
Skipped and counted: header lines, other events (sched_switch, irq_handler_entry,
...), `[LOST n EVENTS]` markers, exits with no matching entry and no tail name.

Output: overlay.schema.json, overlay "trace". Each event's `symbol` is resolved
against T7's symbols.json by name; see Resolver for how duplicates are settled.

Whether the trace is real must be stated: --captured or --synthetic. A file
with a `# SYNTHETIC` line is always synthetic and --captured is refused.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOOL = "pipeline/T13/parse_trace.py"
PARSER_VERSION = "1"
NAME_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_.]*$")

# <comm>-<pid> [cpu] (flags)? <sec.frac>: funcgraph_<entry|exit>: <dur>? | <body>
LINE_RE = re.compile(
    r"^\s*(?P<comm>.*?)-(?P<pid>\d+)\s+\[(?P<cpu>\d+)\]\s+"
    r"(?:(?P<flags>[^\s:]{3,8})\s+)?"
    r"(?P<sec>\d+)\.(?P<frac>\d+):\s+"
    r"(?P<event>[A-Za-z_][\w]*):\s*(?P<rest>.*)$"
)
DUR_RE = re.compile(r"^(?:(?P<mark>[+!#*@$])\s*)?(?P<dur>\d+(?:\.\d+)?)\s*us\s*$")
ENTRY_RE = re.compile(r"^(?P<name>[A-Za-z_][\w.]*)\(\)\s*(?P<open>\{|;)\s*(?:/\*.*\*/)?\s*$")
EXIT_RE = re.compile(r"^\}\s*(?:/\*\s*(?P<name>[A-Za-z_][\w.]*)?.*\*/)?\s*$")
LOST_RE = re.compile(r"\[LOST (\d+) EVENTS\]")
SYNTHETIC_RE = re.compile(r"^\s*#\s*SYNTHETIC\b", re.M)
HEADER_RE = re.compile(r"^\s*(#|version\s*=|cpus=|CPU \d+ is empty)")
# function_graph prints "|  " then two spaces per depth level.
INDENT_BASE = 2
INDENT_STEP = 2


def base_name(name: str) -> str:
    """Strip compiler clone suffixes: foo.isra.0 / foo.constprop.0 / foo.cold -> foo."""
    return name.split(".", 1)[0]


@dataclass
class Raw:
    """One parsed function_graph line, before resolution."""
    ts_ns: int
    cpu: int
    pid: int
    comm: str
    depth: int
    kind: str            # entry | exit | leaf
    name: str | None     # None for an exit without a tail comment
    duration_us: float | None
    lineno: int


@dataclass
class Stats:
    lines: int = 0
    funcgraph_lines: int = 0
    other_events: Counter = field(default_factory=Counter)
    header_lines: int = 0
    skipped_lines: int = 0
    lost_events: int = 0
    unmatched_exits: int = 0
    open_at_end: int = 0
    depth_mismatches: int = 0


def _ts_ns(sec: str, frac: str) -> int:
    frac = (frac + "000000000")[:9]
    return int(sec) * 1_000_000_000 + int(frac)


def parse_lines(text: str, stats: Stats | None = None) -> list[Raw]:
    """Parse the report text into Raw records, in file order."""
    st = stats if stats is not None else Stats()
    out: list[Raw] = []
    for lineno, line in enumerate(text.splitlines(), 1):
        st.lines += 1
        lost = LOST_RE.search(line)
        if lost:
            st.lost_events += int(lost.group(1))
            continue
        if HEADER_RE.match(line):
            st.header_lines += 1
            continue
        m = LINE_RE.match(line)
        if not m:
            if line.strip():
                st.skipped_lines += 1
            continue
        ev = m.group("event")
        if ev not in ("funcgraph_entry", "funcgraph_exit"):
            st.other_events[ev] += 1
            continue
        rest = m.group("rest")
        if "|" not in rest:
            st.skipped_lines += 1
            continue
        dur_s, body = rest.split("|", 1)
        dur = None
        if dur_s.strip():
            dm = DUR_RE.match(dur_s.strip())
            if not dm:
                st.skipped_lines += 1
                continue
            dur = float(dm.group("dur"))
        indent = len(body) - len(body.lstrip(" "))
        stripped = body.strip()
        depth = max(0, (indent - INDENT_BASE) // INDENT_STEP)
        common = dict(ts_ns=_ts_ns(m.group("sec"), m.group("frac")), cpu=int(m.group("cpu")),
                      pid=int(m.group("pid")), comm=m.group("comm").strip(), depth=depth, lineno=lineno)
        if ev == "funcgraph_entry":
            em = ENTRY_RE.match(stripped)
            if not em:
                st.skipped_lines += 1  # e.g. "==========>" irq markers, /* comments */
                continue
            leaf = em.group("open") == ";"
            out.append(Raw(kind="leaf" if leaf else "entry", name=em.group("name"),
                           duration_us=dur if leaf else None, **common))
        else:
            xm = EXIT_RE.match(stripped)
            if not xm:
                st.skipped_lines += 1
                continue
            out.append(Raw(kind="exit", name=xm.group("name"), duration_us=dur, **common))
        st.funcgraph_lines += 1
    return out


class Resolver:
    """Name -> symbol id, using T7's symbols.json (and calls.json if given).

    1. Strip clone suffixes (.isra.0 ...) and look the name up.
    2. One candidate: take it.
    3. Several (same static name in many files): prefer a candidate the parent
       frame calls in calls.json; then one in the parent's file; then the only
       non-static one. Otherwise unresolved (null), counted as ambiguous.
    """

    def __init__(self, symbols_doc: dict, calls_doc: dict | None = None):
        self.by_name: dict[str, list[dict]] = defaultdict(list)
        self.by_id: dict[str, dict] = {}
        for s in symbols_doc["symbols"]:
            self.by_name[s["name"]].append(s)
            self.by_id[s["id"]] = s
        self.callees: dict[str, set[str]] = defaultdict(set)
        if calls_doc:
            ambiguous = {n for n, v in self.by_name.items() if len(v) > 1}
            for e in calls_doc["edges"]:
                if e.get("callee") and e.get("callee_name") in ambiguous:
                    self.callees[e["caller"]].add(e["callee"])
        self.counts: Counter = Counter()
        self.unresolved_names: Counter = Counter()
        self.ambiguous_names: Counter = Counter()

    def resolve(self, name: str, parent: str | None) -> str | None:
        cands = self.by_name.get(base_name(name), [])
        if len(cands) == 1:
            self.counts["unique"] += 1
            return cands[0]["id"]
        if not cands:
            self.counts["not_found"] += 1
            self.unresolved_names[name] += 1
            return None
        if parent:
            called = [c for c in cands if c["id"] in self.callees.get(parent, ())]
            if len(called) == 1:
                self.counts["by_call_edge"] += 1
                return called[0]["id"]
            pfile = self.by_id[parent]["file"] if parent in self.by_id else None
            same = [c for c in cands if c["file"] == pfile]
            if len(same) == 1:
                self.counts["by_parent_file"] += 1
                return same[0]["id"]
        glob = [c for c in cands if not c["static"]]
        if len(glob) == 1:
            self.counts["only_global"] += 1
            return glob[0]["id"]
        self.counts["ambiguous"] += 1
        self.ambiguous_names[name] += 1
        return None


def build_events(raws: list[Raw], resolver: Resolver, stats: Stats) -> list[dict]:
    """Match exits to entries per task, resolve symbols, make schema events."""
    if not raws:
        return []
    t0 = min(r.ts_ns for r in raws)
    stacks: dict[tuple[int, int], list[tuple[str, str | None, int]]] = defaultdict(list)
    events: list[dict] = []
    for r in raws:
        # function_graph keeps its return stack per task; pid 0 (idle) is per CPU.
        key = (r.pid, r.cpu if r.pid == 0 else -1)
        stack = stacks[key]
        parent = stack[-1][1] if stack else None
        ev: dict = {"t_us": round((r.ts_ns - t0) / 1000, 3), "cpu": r.cpu, "pid": r.pid, "depth": r.depth}
        if r.kind in ("entry", "leaf"):
            sym = resolver.resolve(r.name, parent)
            if stack and stack[-1][2] + 1 != r.depth:
                stats.depth_mismatches += 1
            if r.kind == "entry":
                stack.append((r.name, sym, r.depth))
        else:
            if stack and (r.name is None or base_name(stack[-1][0]) == base_name(r.name)):
                name, sym, _ = stack.pop()
                if r.name is None:
                    r.name = name
            elif r.name is not None:
                sym = resolver.resolve(r.name, None)  # exit of a call entered before the trace began
            else:
                stats.unmatched_exits += 1
                continue
        name = r.name
        if sym is not None:
            name = resolver.by_id[sym]["name"]  # resolved: the symbol's name (clone suffix dropped)
        if not NAME_RE.match(name or ""):
            stats.skipped_lines += 1
            continue
        ev["kind"] = r.kind
        ev["name"] = name
        ev["symbol"] = sym
        if r.duration_us is not None and r.kind != "entry":
            ev["duration_us"] = r.duration_us
        events.append(ev)
    stats.open_at_end = sum(len(s) for s in stacks.values())
    return events


def is_marked_synthetic(text: str) -> bool:
    return bool(SYNTHETIC_RE.search(text))


def build_overlay(text: str, *, name: str, source: str, synthetic: bool, symbols_doc: dict,
                  symbols_path: str, calls_doc: dict | None = None, calls_path: str | None = None,
                  provenance: str | None = None) -> dict:
    stats = Stats()
    raws = parse_lines(text, stats)
    resolver = Resolver(symbols_doc, calls_doc)
    events = build_events(raws, resolver, stats)
    resolved = sum(1 for e in events if e["symbol"])
    gen = {
        "task": "T13",
        "tool": TOOL,
        "parser_version": PARSER_VERSION,
        "provenance": provenance or (
            ("SYNTHETIC: hand-written function_graph text, not captured from a kernel; must not confirm call edges. "
             if synthetic else "Captured with trace-cmd (function_graph). ")
            + f"Parsed from {source}; symbols resolved by name against {symbols_path}"
            + (f" with call edges from {calls_path}" if calls_path else "") + "."),
        "synthetic": synthetic,
        "symbols_from": symbols_path,
        "stats": {
            "lines": stats.lines,
            "funcgraph_lines": stats.funcgraph_lines,
            "events": len(events),
            "resolved": resolved,
            "unresolved": len(events) - resolved,
            "resolution": dict(sorted(resolver.counts.items())),
            "unresolved_names": [n for n, _ in resolver.unresolved_names.most_common(50)],
            "ambiguous_names": [n for n, _ in resolver.ambiguous_names.most_common(50)],
            "other_events": dict(sorted(stats.other_events.items())),
            "header_lines": stats.header_lines,
            "skipped_lines": stats.skipped_lines,
            "lost_events": stats.lost_events,
            "unmatched_exits": stats.unmatched_exits,
            "open_at_end": stats.open_at_end,
            "depth_mismatches": stats.depth_mismatches,
            "cpus": sorted({e["cpu"] for e in events}),
            "pids": sorted({e["pid"] for e in events}),
        },
    }
    if calls_path:
        gen["calls_from"] = calls_path
    return {
        "contract": "overlay",
        "schema_version": "1.0.0",
        "kernel": symbols_doc["kernel"],
        "generated_by": gen,
        "overlay": "trace",
        "trace": {"name": name, "source": source, "tracer": "function_graph", "synthetic": synthetic},
        "events": events,
    }


def _rel(p: Path) -> str:
    try:
        return str(p.resolve().relative_to(ROOT))
    except ValueError:
        return str(p)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("report", type=Path, help="trace-cmd report text (function_graph)")
    real = ap.add_mutually_exclusive_group(required=True)
    real.add_argument("--captured", action="store_true", help="recorded on a running kernel")
    real.add_argument("--synthetic", action="store_true", help="not recorded on a kernel")
    ap.add_argument("--symbols", type=Path, default=ROOT / "data/symbols.json")
    ap.add_argument("--calls", type=Path, default=None, help="calls.json, to settle duplicate names (optional)")
    ap.add_argument("--name", help="trace name (default: file stem without .report)")
    ap.add_argument("--out", type=Path, help="default data/overlay/trace-<name>.json")
    a = ap.parse_args(argv)

    text = a.report.read_text(errors="replace")
    marked = is_marked_synthetic(text)
    if a.captured and marked:
        ap.error(f"{a.report} has a '# SYNTHETIC' line; it cannot be --captured")
    if not a.symbols.exists():
        ap.error(f"{a.symbols} not found (make symbols-T7, or pass --symbols)")
    name = a.name or re.sub(r"(\.report)?(\.txt)?$", "", a.report.name)
    symbols_doc = json.loads(a.symbols.read_text())
    calls_doc = json.loads(a.calls.read_text()) if a.calls else None
    doc = build_overlay(text, name=name, source=a.report.name, synthetic=a.synthetic or marked,
                        symbols_doc=symbols_doc, symbols_path=_rel(a.symbols),
                        calls_doc=calls_doc, calls_path=_rel(a.calls) if a.calls else None)
    out = a.out or ROOT / "data/overlay" / f"trace-{name}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, indent=1) + "\n")
    s = doc["generated_by"]["stats"]
    print(f"{_rel(out)}: {s['events']} events, {s['resolved']} resolved, {s['unresolved']} unresolved"
          f" ({'SYNTHETIC' if doc['trace']['synthetic'] else 'captured'})")
    if s["unresolved_names"]:
        print("  unresolved: " + ", ".join(s["unresolved_names"][:10]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
