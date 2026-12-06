#!/usr/bin/env python3
"""make demo-T21: check data/initcalls.json against System.map, then summarise it.

The System.map check is independent of the llvm-nm dump the extractor used:
every entry symbol and every target function must sit at the recorded address,
the entries of each level must fill [start, end) with no gap, and the number of
__initcall__kmod_ symbols must equal the number of entries.
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_MAP = "/home/nbhad/claude/kernel-build/arm64-defconfig/System.map"


def check_system_map(doc: dict, map_text: str) -> list[str]:
    by_addr = defaultdict(set)
    by_name = {}
    kmod = 0
    for line in map_text.splitlines():
        parts = line.split()
        if len(parts) != 3:
            continue
        a = int(parts[0], 16)
        by_addr[a].add(parts[2])
        by_name.setdefault(parts[2], a)
        kmod += parts[2].startswith("__initcall__kmod_")
    errs = []
    ics = doc["initcalls"]
    if kmod != len(ics):
        errs.append(f"System.map has {kmod} __initcall__kmod_ symbols, document has {len(ics)} entries")
    for ic in ics:
        ea, fa = int(ic["entry_address"], 16), int(ic["function_address"], 16)
        if ic.get("entry") not in by_addr.get(ea, ()):
            errs.append(f"{ic['order']}: {ic.get('entry')} not at {ea:#x} in System.map")
        if ic["function"] not in by_addr.get(fa, ()):
            errs.append(f"{ic['order']}: {ic['function']} not at {fa:#x} in System.map")
    for lv in doc["levels"]:
        lo, hi = by_name.get(lv["start_symbol"]), by_name.get(lv["end_symbol"])
        mine = sorted(int(ic["entry_address"], 16) for ic in ics if ic["level"] == lv["level"])
        want = list(range(lo, hi, 4)) if lo is not None and hi is not None else None
        if mine != want:
            errs.append(f"level {lv['level']}: entries do not fill {lv['start_symbol']}..{lv['end_symbol']}")
    orders = [ic["order"] for ic in ics]
    if orders != list(range(len(ics))):
        errs.append("orders are not 0..n-1 in sequence")
    return errs


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--doc", default=str(ROOT / "data" / "initcalls.json"))
    ap.add_argument("--map", default=DEFAULT_MAP)
    a = ap.parse_args(argv)
    doc = json.loads(Path(a.doc).read_text())
    st = doc["generated_by"].get("stats", {})
    print(f"T21 initcalls: {doc['kernel']['version']} @ {doc['kernel']['commit'][:12]}, "
          f"{doc['build']['arch']} {doc['build']['config']}")
    rc = 0
    if Path(a.map).exists():
        errs = check_system_map(doc, Path(a.map).read_text())
        print(f"System.map check ({a.map}): {'OK' if not errs else f'{len(errs)} problems'}")
        for e in errs[:20]:
            print("  ", e)
        rc = 1 if errs else 0
    else:
        print(f"System.map not found at {a.map}: check skipped")
    for k, v in st.items():
        print(f"  {k:18s} {v}")
    runners = {r["name"]: r for r in doc["runners"]}
    print("\nlevels in run order:")
    for lv in doc["levels"]:
        r = runners[lv["runner"]]
        print(f"  {lv['level']:>7s} {lv['name']:9s} {lv['count']:5d}  via {r['id']}:{r['line']}  sections {', '.join(lv['sections'])}")
    macros = Counter(ic.get("macro") for ic in doc["initcalls"])
    print("\nmost used registering macros:", ", ".join(f"{m} {n}" for m, n in macros.most_common(8)))
    print("\nfirst initcall of each level:")
    seen = set()
    for ic in doc["initcalls"]:
        if ic["level"] in seen:
            continue
        seen.add(ic["level"])
        where = ic.get("symbol") or f"{ic.get('file')}:{ic.get('line')} ({ic.get('unresolved')})"
        print(f"  {ic['level']:>7s} #{ic['position']:<4d} {ic['macro'] if 'macro' in ic else '?':24s} {where}")
    ext4 = [ic for ic in doc["initcalls"] if ic["function"] == "ext4_init_fs"]
    if ext4:
        ic = ext4[0]
        print(f"\next4_init_fs: order {ic['order']}, level {ic['level']} position {ic['position']}, "
              f"{ic.get('macro')} at {ic.get('file')}:{ic.get('line')}, section {ic['section']}")
    return rc


if __name__ == "__main__":
    sys.exit(main())
