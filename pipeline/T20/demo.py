#!/usr/bin/env python3
"""make demo-T20: what the boot capture holds and how it imported.

Reads $KC_BUILD_ROOT/traces/<run>/{capture,import-stats}.json and the overlays
(data/trace-boot-qemu-virt.json if built, and the committed cut).
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BUILD = Path(os.environ.get("KC_BUILD_ROOT", "/home/nbhad/claude/kernel-build"))
RUN = BUILD / "traces" / os.environ.get("T20_RUN", "boot-qemu-virt")
FULL = ROOT / "data/trace-boot-qemu-virt.json"
CUT = ROOT / "data/overlay/trace-boot-qemu-virt-cut.json"


def show_events(doc: dict, n: int, max_depth: int):
    shown = 0
    for e in doc["events"]:
        if e["kind"] == "exit" or e["depth"] > max_depth:
            continue
        sym = e.get("symbol") or "? (not in data/symbols.json)"
        print(f"  {e['t_us']:>14.3f} us  cpu{e['cpu']} pid{e.get('pid', 0):<4} {'  ' * e['depth']}{e['name']}  [{sym}]")
        shown += 1
        if shown >= n:
            break


def main() -> int:
    cap = RUN / "capture.json"
    if cap.exists():
        c = json.loads(cap.read_text())
        print(f"Capture {RUN}: QEMU {c['machine']} {c['cpu']} x{c['smp']}, {c['mem_mb']} MB, {c['wall_seconds']} s wall")
        print(f"  cmdline: {c['cmdline']}")
        for k, v in c["sections"].items():
            print(f"  section {k}: {v} bytes")
    else:
        print(f"no capture at {RUN} (make boot-trace-T20)")
    st = RUN / "analysis.json"
    if st.exists():
        s = json.loads(st.read_text())
        print("Full capture, every call (T13's Resolver, streaming):")
        for k, v in s["summary"].items():
            print(f"  {k}: {v}")
        print(f"  confirmed indirect edges (first 10 of {len(s['confirmed_indirect'])}):")
        for e in s["confirmed_indirect"][:10]:
            via = e.get("via") or {}
            print(f"    {e['caller']} -> {e['callee']}  x{e['observed']}  via {via.get('struct')}.{via.get('field')}")
    if FULL.exists():
        doc = json.loads(FULL.read_text())
        sel = doc["generated_by"]["capture"]["selection"]
        print(f"Overview overlay {FULL.relative_to(ROOT)}: {len(doc['events'])} events ({sel['filter']}).")
        print("  Initcalls run by pid 1, in order (first 30 traced):")
        # initcall names from the boot's own initcall_debug log ("calling  foo+0x0/0x40 @ 1")
        icl = BUILD / "traces/initcall_debug.log"
        names = {l.split("calling  ", 1)[1].split("+", 1)[0] for l in icl.read_text().splitlines()
                 if "calling  " in l} if icl.exists() else set()
        evs = doc["events"]
        shown = 0
        for e in evs:
            if e.get("pid") == 1 and e["kind"] != "exit" and e["name"] in names:
                print(f"    t+{e['t_us'] / 1e6:8.3f} s  {e['name']}  [{e.get('symbol') or '? not in data/symbols.json'}]")
                shown += 1
                if shown >= 30:
                    break
        for f in sorted(ROOT.glob("data/trace-boot-qemu-virt-*.json")):
            d = json.loads(f.read_text())
            s = d["generated_by"]["capture"]["import"]
            print(f"Focus overlay {f.relative_to(ROOT)}: {s['events']} events, {s['resolved_pct']}% resolved, "
                  f"{s['pairs_indirect_unconfirmed_now_confirmed']} indirect edges confirmed")
    if CUT.exists():
        doc = json.loads(CUT.read_text())
        print(f"Committed cut {CUT.relative_to(ROOT)}: {len(doc['events'])} events, roots "
              + ", ".join(doc["generated_by"]["cut"]["roots"][:8]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
