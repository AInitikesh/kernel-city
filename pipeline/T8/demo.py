#!/usr/bin/env python3
"""make demo-T8: summary of the indirect edges in data/calls.json.

Everything printed is read from data/calls.json.
"""
from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main(focus: str = "fs/read_write.c:__kernel_read") -> int:
    cd = json.loads((ROOT / "data/calls.json").read_text())
    g = cd["generated_by"].get("indirect")
    if not g:
        print("data/calls.json has no T8 edges: run make indirect-T8")
        return 1
    edges = cd["edges"]
    ind = [e for e in edges if e["kind"] == "indirect"]
    print(f"T8 indirect calls: {cd['kernel']['version']} @ {cd['kernel']['commit'][:12]}, "
          f"{cd['build']['arch']} {cd['build']['config']}, {g['scan_version']}")
    for k, v in g["stats"].items():
        print(f"  {k:36s} {v}")
    print(f"  {'direct edges':36s} {len(edges) - len(ind)}")
    print(f"  {'indirect edges':36s} {len(ind)}  ({sum(e['count'] for e in ind)} site-target pairs)")
    by_sf = Counter((e["via"]["struct"], e["via"]["field"]) for e in ind)
    print("\nmost edges per struct.field:")
    for (s, f), n in by_sf.most_common(12):
        print(f"  {n:7d}  {s}.{f}")
    print(f"\nindirect callees of {focus}:")
    for e in ind:
        if e["caller"] == focus:
            v = e["via"]
            print(f"  {e['file']}:{e['line']}  -> {e['callee']}  "
                  f"via {v['struct']}.{v['field']} in {v.get('table', '(assignment)')} "
                  f"{v.get('table_file')}:{v.get('table_line')}")
    return 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:]))
