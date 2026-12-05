#!/usr/bin/env python3
"""make demo-T1: summarise a tree.json (default data/tree.json).

Everything printed is read from the document, which is read from the tree.
"""
from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main(argv: list[str]) -> int:
    path = Path(argv[1] if len(argv) > 1 else ROOT / "data" / "tree.json")
    doc = json.loads(path.read_text())
    files, dirs, secs, kconf = doc["files"], doc["dirs"], doc.get("maintainers", []), doc.get("kconfig", [])
    k = doc["kernel"]
    print(f"tree.json  Linux {k['version']} at {k['commit'][:12]} ({k.get('describe', '?')})")
    print(f"scope      {', '.join(doc.get('scope') or ['whole tree'])}")
    total = sum(f["lines"] for f in files)
    print(f"files      {len(files):,}   dirs {len(dirs):,}   lines {total:,}   "
          f"bytes {sum(f['bytes'] for f in files):,}")
    print(f"MAINTAINERS sections {len(secs):,}   files with an owner "
          f"{sum(1 for f in files if f.get('maintainers')):,}")
    print(f"Kconfig symbols {len(kconf):,}   Kbuild-selected sources "
          f"{sum(1 for f in files if 'kbuild' in f):,}")
    print(f"skipped    {doc['generated_by'].get('skipped')}")

    print("\nlanguages (files / lines)")
    lc, ll = Counter(), Counter()
    for f in files:
        lc[f["language"]] += 1
        ll[f["language"]] += f["lines"]
    for lang, n in lc.most_common():
        print(f"  {lang:9} {n:7,} {ll[lang]:11,}")

    print("\ntop-level districts by lines")
    top = sorted((d for d in dirs if "/" not in d["path"]), key=lambda d: -d["lines"])
    for d in top[:12]:
        owner = secs[d["maintainers"][0]]["title"] if d.get("maintainers") else "-"
        print(f"  {d['path']:14} {d['files']:6,} files {d['lines']:11,} lines   {owner}")

    print("\nbiggest files")
    for f in sorted(files, key=lambda f: -f["lines"])[:5]:
        print(f"  {f['lines']:8,}  {f['path']}")

    for want in ("fs/ext4/file.c", "mm/filemap.c", "block/blk-core.c"):
        f = next((f for f in files if f["path"] == want), None)
        if not f:
            continue
        print(f"\n{f['path']}: {f['lines']:,} lines, {f['bytes']:,} bytes, {f['language']}")
        if "kbuild" in f:
            kb = f["kbuild"]
            print(f"  built by {kb['makefile']} into {kb['object']} when {kb['condition']}")
        for i in f.get("maintainers", [])[:3]:
            s = secs[i]
            people = ", ".join(p["name"] for p in s.get("maintainers", [])[:3])
            print(f"  {s['title']} [{s.get('status', '?')}]  {people}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
