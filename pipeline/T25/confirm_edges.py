#!/usr/bin/env python3
"""T25: mark the indirect call edges a captured trace observed as confirmed.

    confirm_edges.py pairs    # one streaming pass over T20's full boot capture:
                              #   every observed caller->callee pair -> observed-pairs.json
    confirm_edges.py apply    # data/calls.json: indirect, unconfirmed edges whose
                              #   (caller, callee) pair the trace observed get
                              #   confidence "confirmed" and confirmed_by "trace:<name>"
    confirm_edges.py check    # how many edges are confirmed, by source (no writes)

Evidence, strongest first (the union of what exists is used):
  1. $KC_BUILD_ROOT/traces/<run>/observed-pairs.json   every pair in the full capture
     (13.8M calls; written by `pairs`, about 3 min).
  2. $KC_BUILD_ROOT/traces/<run>/analysis.json         T20's confirmed_indirect list
     (computed before T22's driver-model edges existed).
  3. data/trace-<run>*.json                            T20's overview and focus overlays
     (captured, not synthetic): pairs from their per-task stacks.

Only `kind: "indirect"` edges with `confidence: "unconfirmed"` change, whatever
their source (T8 initializer-scan, T22 driver-model). Direct edges are already
confirmed. A synthetic trace never confirms anything.

Idempotent: edges this step confirmed earlier (confirmed_by "trace:...", recorded
in generated_by.confirm) are reset to unconfirmed first, then the evidence is
applied again, so rerunning after T8 or T22 rewrote calls.json is safe.
Order in `make data-T18`: after indirect-T8, drivers-T22 and asm-T23.

The schema already has `confidence` and `confirmed_by` on edges, and allows
extra keys in generated_by, so no contract change is needed.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DEFAULT_ROOT = os.environ.get("KC_BUILD_ROOT", "/home/nbhad/claude/kernel-build")
DEFAULT_RUN = "boot-qemu-virt"
COMMIT = "28a23309c8e40d651faf4cc3cc9b71458a11b987"


def log(msg: str) -> None:
    print(f"[T25] {msg}", file=sys.stderr, flush=True)


# ------------------------------------------------------------------ evidence
def pairs_from_events(events: list[dict]) -> Counter:
    """(caller, callee) for each entry/leaf event whose enclosing frame is in the
    trace, with the stack kept per task (pid; pid 0 per CPU) and by depth, as
    T13's Replay and T20's observed_calls do."""
    stacks: dict[tuple, list[tuple[int, str | None]]] = defaultdict(list)
    pairs: Counter = Counter()
    for ev in events:
        pid = ev.get("pid", 0)
        st = stacks[(pid, ev["cpu"] if pid == 0 else -1)]
        d = ev["depth"]
        while st and st[-1][0] >= d:
            st.pop()
        if ev["kind"] == "exit":
            continue
        parent = st[-1][1] if st and st[-1][0] == d - 1 else None
        if parent and ev.get("symbol"):
            pairs[(parent, ev["symbol"])] += 1
        if ev["kind"] == "entry":
            st.append((d, ev.get("symbol")))
    return pairs


def overlay_evidence(doc: dict) -> tuple[str, Counter] | None:
    """Pairs from a trace overlay, or None if it is synthetic (never evidence)."""
    if doc.get("overlay") != "trace" or doc.get("trace", {}).get("synthetic", True) is not False:
        return None
    return doc["trace"]["name"], pairs_from_events(doc["events"])


def load_evidence(build_root: Path, run: str, data: Path) -> tuple[dict[tuple[str, str], str], list[dict]]:
    """Map (caller, callee) -> confirmed_by, and a description of each source used."""
    seen: dict[tuple[str, str], str] = {}
    used: list[dict] = []
    tag = f"trace:{run}"
    rundir = build_root / "traces" / run
    full = rundir / "observed-pairs.json"
    if full.exists():
        doc = json.loads(full.read_text())
        for caller, callee, _n in doc["pairs"]:
            seen.setdefault((caller, callee), tag)
        used.append({"file": f"$KC_BUILD_ROOT/traces/{run}/{full.name}", "kind": "full capture, every observed pair", "pairs": len(doc["pairs"]),
                     "calls": doc.get("calls")})
    ana = rundir / "analysis.json"
    if ana.exists():
        lst = json.loads(ana.read_text()).get("confirmed_indirect", [])
        for c in lst:
            seen.setdefault((c["caller"], c["callee"]), c.get("confirmed_by") or tag)
        used.append({"file": f"$KC_BUILD_ROOT/traces/{run}/{ana.name}", "kind": "T20 confirmed_indirect", "pairs": len(lst)})
    for p in sorted(data.glob(f"trace-{run}*.json")):
        ev = overlay_evidence(json.loads(p.read_text()))
        if not ev:
            continue
        name, pairs = ev
        # The focus overlays are selections of the same capture: name the capture.
        for k in pairs:
            seen.setdefault(k, tag if name.startswith(run) else f"trace:{name}")
        used.append({"file": f"data/{p.name}",
                     "kind": "captured trace overlay", "pairs": len(pairs)})
    return seen, used


# ------------------------------------------------------------------ apply
def reset(calls: dict) -> int:
    """Undo an earlier run: edges this step confirmed go back to unconfirmed."""
    prev = calls.get("generated_by", {}).get("confirm")
    if not prev:
        return 0
    n = 0
    for e in calls["edges"]:
        if e.get("kind") == "indirect" and str(e.get("confirmed_by", "")).startswith("trace:") \
                and e.get("source") in ("initializer-scan", "driver-model"):
            e["confidence"] = "unconfirmed"
            del e["confirmed_by"]
            n += 1
    del calls["generated_by"]["confirm"]
    return n


def apply(calls: dict, seen: dict[tuple[str, str], str], used: list[dict]) -> dict:
    """Confirm observed indirect unconfirmed edges in place. Returns stats."""
    undone = reset(calls)
    by_source: Counter = Counter()
    pairs: set[tuple[str, str]] = set()
    for e in calls["edges"]:
        if e.get("kind") != "indirect" or e.get("confidence") != "unconfirmed" or not e.get("callee"):
            continue
        k = (e["caller"], e["callee"])
        tag = seen.get(k)
        if not tag:
            continue
        e["confidence"] = "confirmed"
        e["confirmed_by"] = tag
        by_source[e.get("source", "?")] += 1
        pairs.add(k)
    stats = {
        "task": "T25",
        "tool": "pipeline/T25/confirm_edges.py",
        "rule": "indirect edges with confidence unconfirmed whose (caller, callee) pair a captured "
                "(non-synthetic) trace observed -> confidence confirmed, confirmed_by trace:<run>",
        "evidence": used,
        "observed_pairs": len(seen),
        "confirmed_edges": sum(by_source.values()),
        "confirmed_pairs": len(pairs),
        "by_source": dict(sorted(by_source.items())),
        "reset_from_previous_run": undone,
    }
    calls["generated_by"]["confirm"] = stats
    return stats


def summarize(calls: dict) -> dict:
    c: Counter = Counter()
    for e in calls["edges"]:
        if e.get("kind") == "indirect":
            c[(e.get("source"), e.get("confidence"), bool(e.get("confirmed_by")))] += 1
    return {f"{s}/{conf}{'/by' if by else ''}": n for (s, conf, by), n in sorted(c.items(), key=str)}


# ------------------------------------------------------------------ pairs
def cmd_pairs(a) -> int:
    sys.path.insert(0, str(ROOT / "pipeline" / "T20"))
    import t20_trace as TT  # T20's streaming analysis (T13's parser and Resolver)
    rundir = Path(a.root) / "traces" / a.run
    report = rundir / "boot.report.txt"
    if not report.exists():
        log(f"{report} missing (make boot-trace-T20)")
        return 1
    t0 = time.time()
    data = Path(a.data)
    symbols = json.loads((data / "symbols.json").read_text())
    calls = json.loads((data / "calls.json").read_text())
    log(f"streaming {report} ({report.stat().st_size / 1e9:.1f} GB)")
    r = TT.analyze_full(report, symbols, calls)
    pairs = sorted([c, d, n] for (c, d), n in r["pairs"].items())
    out = {"run": a.run, "commit": COMMIT, "calls": r["calls"], "resolved": r["resolved"],
           "tool": "pipeline/T25/confirm_edges.py pairs (T20 analyze_full, T13 Resolver)",
           "seconds": round(time.time() - t0), "pairs": pairs}
    (rundir / "observed-pairs.json").write_text(json.dumps(out) + "\n")
    log(f"{len(pairs)} observed pairs over {r['calls']} calls -> {rundir / 'observed-pairs.json'} ({out['seconds']} s)")
    return 0


def cmd_apply(a) -> int:
    data = Path(a.data)
    path = data / "calls.json"
    if not path.exists():
        log("data/calls.json missing; nothing to confirm")
        return 1
    if path.is_symlink():
        log("data/calls.json is a symlink; refusing to rewrite a shared file (copy it in)")
        return 1
    seen, used = load_evidence(Path(a.root), a.run, data)
    if not seen:
        log("no trace evidence found; calls.json unchanged")
        return 0
    calls = json.loads(path.read_text())
    st = apply(calls, seen, used)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(calls, indent=1) + "\n")
    tmp.replace(path)
    log(json.dumps({k: v for k, v in st.items() if k != "evidence"}))
    return 0


def cmd_check(a) -> int:
    calls = json.loads((Path(a.data) / "calls.json").read_text())
    print(json.dumps({"confirm": calls.get("generated_by", {}).get("confirm"), "indirect": summarize(calls)}, indent=1))
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["pairs", "apply", "check"])
    ap.add_argument("--data", default=str(ROOT / "data"))
    ap.add_argument("--root", default=DEFAULT_ROOT, help="KC_BUILD_ROOT")
    ap.add_argument("--run", default=DEFAULT_RUN)
    a = ap.parse_args(argv)
    return {"pairs": cmd_pairs, "apply": cmd_apply, "check": cmd_check}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
