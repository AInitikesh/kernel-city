#!/usr/bin/env python3
"""make demo-T14: summary of a context overlay. Everything printed is read from the document."""
from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main(path: str) -> int:
    doc = json.loads(Path(path).read_text())
    st = doc["generated_by"].get("stats", {})
    b = doc.get("build", {})
    print(f"T14 context overlay {path}: {doc['kernel']['version']} @ {doc['kernel']['commit'][:12]}, "
          f"{b.get('arch')} {b.get('config')}")
    for k, v in st.items():
        print(f"  {k:42s} {v}")
    syms = doc["symbols"]
    files: dict[str, Counter] = {}
    for e in syms:
        files.setdefault(e["id"].split(":")[0], Counter())[e["context"]] += 1
    print("\nFiles with the most may_sleep functions:")
    for f, c in sorted(files.items(), key=lambda kv: -kv[1]["may_sleep"])[:8]:
        print(f"  {f:50s} " + "  ".join(f"{k} {v}" for k, v in sorted(c.items())))
    print("\nFiles with the most atomic (called under a spinlock/RCU/irq-off) functions:")
    for f, c in sorted(files.items(), key=lambda kv: -kv[1]["atomic"])[:8]:
        print(f"  {f:50s} " + "  ".join(f"{k} {v}" for k, v in sorted(c.items())))
    prims = Counter(l["primitive"] for e in syms for l in e.get("locks", []))
    print("\nLock primitives:", ", ".join(f"{k} {v}" for k, v in prims.most_common(12)))
    print("\nExamples:")
    shown = Counter()
    for e in syms:
        if shown[e["context"]] >= 2 or not e["evidence"] and e["context"] != "unknown":
            continue
        shown[e["context"]] += 1
        print(f"  {e['context']:9s} {e['id']}")
        for ev in e["evidence"][:3]:
            print(f"            {ev['marker']} line {ev['line']}" + (f" via {ev['via']}" if "via" in ev else ""))
        for lk in e.get("locks", [])[:2]:
            print(f"            lock {lk['primitive']}({lk.get('lock', '')}) line {lk['line']}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else str(ROOT / "data/overlay/context.json")))
