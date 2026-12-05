#!/usr/bin/env python3
"""make demo-T7: summary of data/symbols.json and data/calls.json.

Everything printed is read from those two files.
"""
from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main(focus: str = "fs/read_write.c:vfs_read") -> int:
    sd = json.loads((ROOT / "data/symbols.json").read_text())
    cd = json.loads((ROOT / "data/calls.json").read_text())
    syms = {s["id"]: s for s in sd["symbols"]}
    edges = cd["edges"]
    st = sd["generated_by"].get("stats", {})
    print(f"T7 symbols and direct calls: {sd['kernel']['version']} @ {sd['kernel']['commit'][:12]}, "
          f"{sd['build']['arch']} {sd['build']['config']}, {sd['build'].get('compiler')}, {sd['build']['extractor']}")
    for k, v in st.items():
        print(f"  {k:40s} {v}")
    files = Counter(s["file"] for s in syms.values())
    print(f"  files with functions                     {len(files)}"
          f" ({sum(1 for f in files if f.endswith('.h'))} headers)")
    exp = Counter(s["exported"] for s in syms.values() if s["exported"])
    print("  exports by macro:", ", ".join(f"{k} {v}" for k, v in exp.most_common()))
    resolved = sum(e["count"] for e in edges if e["callee"])
    print(f"  call sites resolved to a symbol          {resolved}/{st.get('call_sites')}"
          f" ({100 * resolved / max(1, st.get('call_sites', 1)):.1f}%)")

    fan_in = Counter()
    for e in edges:
        if e["callee"]:
            fan_in[e["callee"]] += 1
    print("\nMost-called functions (distinct callers):")
    for sid, n in fan_in.most_common(8):
        print(f"  {n:6d}  {sid}")

    s = syms.get(focus)
    if s:
        print(f"\n{focus}  lines {s['start_line']}-{s['end_line']}  exported={s['exported']}")
        print(f"  {s['signature']}")
        print("  calls:")
        for e in edges:
            if e["caller"] == focus:
                print(f"    {e['file']}:{e['line']:<5} -> {e['callee'] or '(unresolved) ' + e['callee_name']}"
                      + (f" x{e['count']}" if e["count"] > 1 else ""))
        callers = [e for e in edges if e["callee"] == focus]
        print(f"  called from {len(callers)} functions, e.g.:")
        for e in callers[:8]:
            print(f"    {e['caller']}  ({e['file']}:{e['line']})")
    return 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:]))
