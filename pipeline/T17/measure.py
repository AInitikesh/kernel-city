#!/usr/bin/env python3
"""Measure the first view of the T17 demo build (make measure-T17).

    python3 pipeline/T17/measure.py web/dist/T17 [--pkg data/pkg] [--budget 2000000]

"First view" = everything the page fetches before the city is drawn:
the entry HTML, its JS/CSS chunks and their static imports, the T*/slot.ts
chunks the app loads at startup (and their static imports), and the pack's
core.json.gz. Read from Vite's build manifest. Lazy parts (detail, shards,
names, overlays, source) are listed separately.

Sizes: "wire" assumes the host gzips text (JS/CSS/HTML at gzip -6, what most
static hosts and CDNs do); the .gz parts are sent as they are. "raw" is with
no HTTP compression at all. Exit status 1 if the wire total is over --budget.
"""
from __future__ import annotations

import argparse
import gzip
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SLOT = re.compile(r"(^|/)src/T\d+/slot\.ts$")


def wire(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    if path.name.endswith(".gz"):
        return len(data), len(data)
    return len(data), len(gzip.compress(data, 6, mtime=0))


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("dist", help="build output (web/dist/T17)")
    ap.add_argument("--pkg", default=str(ROOT / "data" / "pkg"))
    ap.add_argument("--entry", default="src/T17/demo.html")
    ap.add_argument("--budget", type=int, default=2_000_000)
    a = ap.parse_args(argv)
    dist = Path(a.dist)
    man = json.loads((dist / ".vite" / "manifest.json").read_text())

    first: set[str] = set()

    def take(key: str, follow_dynamic_slots: bool):
        e = man[key]
        if e["file"] in first:
            return
        first.add(e["file"])
        for c in e.get("css", []):
            first.add(c)
        for k in e.get("imports", []):
            take(k, False)
        if follow_dynamic_slots:
            for k in e.get("dynamicImports", []):
                if SLOT.search(k):
                    take(k, False)

    take(a.entry, True)
    rows = [("index.html" if a.entry.endswith(".html") else a.entry, dist / a.entry)]
    rows += [(f, dist / f) for f in sorted(first)]
    pkg = Path(a.pkg)
    core = json.loads(gzip.decompress((pkg / "core.json.gz").read_bytes()))
    rows.append(("pkg/core.json.gz", pkg / "core.json.gz"))

    total_raw = total_wire = 0
    print(f"{'first view':58} {'raw':>11} {'wire':>11}")
    for name, p in rows:
        r, w = wire(p)
        total_raw += r
        total_wire += w
        print(f"  {name:56} {r:>11,} {w:>11,}")
    print(f"  {'TOTAL':56} {total_raw:>11,} {total_wire:>11,}")
    parts = core["parts"]
    lazy = [("detail (maintainers, kbuild)", parts["detail"]["bytes"])]
    if parts.get("kconfig"):
        lazy.append(("kconfig", parts["kconfig"]["bytes"]))
    if parts.get("symbols"):
        lazy.append(("names index (palette)", parts["symbols"]["names"]["bytes"]))
    sh = parts["shards"]
    if sh:
        lazy.append((f"{len(sh)} symbol/call shards (median {sorted(s['bytes'] for s in sh)[len(sh) // 2]:,}, "
                     f"max {max(s['bytes'] for s in sh):,})", sum(s["bytes"] for s in sh)))
    for n, o in sorted(parts["overlays"].items()):
        lazy.append((f"overlay {n}", o["bytes"]))
    if parts.get("src"):
        lazy.append((f"source: {parts['src']['packs']} packs + index", parts["src"]["packs_bytes"] + parts["src"]["bytes"]))
    print("lazy parts (fetched on demand, gzip as stored)")
    for n, b in lazy:
        print(f"  {n:68} {b:>11,}")
    ok = total_wire <= a.budget
    print(f"first view {total_wire / 1e6:.2f} MB with HTTP gzip ({total_raw / 1e6:.2f} MB without): "
          f"{'under' if ok else 'OVER'} the {a.budget / 1e6:.1f} MB budget")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
