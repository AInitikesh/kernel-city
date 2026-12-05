#!/usr/bin/env python3
"""make demo-T2: summarise the real build and the config overlay it produced."""
from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--arch", default="arm64")
    ap.add_argument("--config", default="defconfig")
    a = ap.parse_args()
    name = f"{a.arch}-{a.config}"
    bdir = ROOT / "data" / "build" / name
    info = dict(l.split("=", 1) for l in (bdir / "build-info.txt").read_text().splitlines() if "=" in l)
    print(f"Kernel City T2: {a.arch} {a.config} build of {info['commit'][:12]} with LLVM=1")
    print(f"  toolchain:        {info['toolchain_full']}")
    print(f"  make targets:     {info['targets']}")
    print(f"  compile_commands: {info['compile_commands']} ({info['compile_commands_entries']}"
          " entries)")
    print(f"  generated sources compiled (module .mod.c etc., not in the tree): {info['generated_sources_compiled']}")
    print(f"  modules:          {info['modules']}")
    for k in ("builtin", "module", "not_built"):
        print(f"  {k + ':':17} {info.get('files_' + k, 0)} .c/.S files")

    rows = [l.split("\t") for l in (bdir / "files.tsv").read_text().splitlines() if l and not l.startswith("#")]
    by_top: dict[str, Counter] = defaultdict(Counter)
    for path, status, _mod, _reason in rows:
        by_top[path.split("/")[0]][status] += 1
    print("\n== Per top-level directory (from data/build/%s/files.tsv)" % name)
    print(f"  {'dir':<12}{'builtin':>9}{'module':>8}{'not_built':>11}")
    for top in sorted(by_top, key=lambda t: -sum(by_top[t].values()))[:14]:
        c = by_top[top]
        print(f"  {top:<12}{c['builtin']:>9}{c['module']:>8}{c['not_built']:>11}")

    doc = json.loads((ROOT / "data" / "overlay" / f"config-{name}.json").read_text())
    st = Counter(f["status"] for f in doc["files"])
    print(f"\n== Overlay data/overlay/config-{name}.json: {len(doc['files'])} files, "
          f"{len(doc['modules'])} modules ({dict(st)})")
    print("  " + doc["generated_by"]["provenance"].split("Scope: ")[-1])
    fx = {f["path"]: f for f in doc["files"]}
    for p in ("fs/read_write.c", "mm/filemap.c", "mm/readahead.c", "fs/ext4/file.c",
              "fs/ext4/readpage.c", "block/blk-core.c"):
        if p in fx:
            f = fx[p]
            print(f"  {p:<22} {f['status']:<10} {f.get('module', '')} {f['reason']}")
    not_built = sorted(p for p, f in fx.items() if f["status"] == "not_built")
    print(f"  not built in the slice ({len(not_built)}), first 8: {', '.join(not_built[:8])}")
    for m in doc["modules"][:6]:
        print(f"  module {m['name']}: {', '.join(m['files'][:4])}{' ...' if len(m['files']) > 4 else ''}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
