#!/usr/bin/env python3
"""make demo-T3: summarise a churn document (default data/churn.json)."""
from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main(argv: list[str]) -> int:
    path = Path(argv[0]) if argv else ROOT / "data" / "churn.json"
    doc = json.loads(path.read_text())
    files = doc["files"]
    w = doc["window"]
    print(f"{path.relative_to(ROOT) if path.is_relative_to(ROOT) else path}")
    print(f"  window   {w['from']}..{w['to'][:12]}  ({doc['kernel'].get('describe', doc['kernel']['commit'])})")
    print(f"  tags     {' '.join(w.get('tags', []))}")
    print(f"  files    {len(files)} touched, {sum(f['commits'] for f in files)} file-commits")
    print(f"  source   {doc['generated_by']['provenance']}")

    print("\nTop 15 files by commits")
    for f in sorted(files, key=lambda f: (-f["commits"], f["path"]))[:15]:
        print(f"  {f['commits']:5d}  {f['authors']:4d} authors  last {f['last_commit']}  "
              f"{f['last_tag'] or '(untagged)':10s}  {f['path']}")

    by_dir = Counter()
    for f in files:
        by_dir[f["path"].split("/")[0] if "/" in f["path"] else "(top)"] += f["commits"]
    print("\nFile-commits by top-level directory")
    for d, n in by_dir.most_common(12):
        print(f"  {n:7d}  {d}")

    first = Counter(f["first_tag"] for f in files if f["first_tag"])
    last = Counter(f["last_tag"] or "(after last tag)" for f in files)
    print("\nNew files per tag (first_tag)        Files whose last change landed in (last_tag)")
    tags = w.get("tags", [])
    for t in tags + ["(after last tag)"]:
        n_first = "     -" if t.startswith("(") else f"{first.get(t, 0):6d}"
        print(f"  {t:18s} {n_first}             {last.get(t, 0):6d}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
