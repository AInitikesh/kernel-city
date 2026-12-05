#!/usr/bin/env python3
"""Build Kernel City layouts (T6) from tree documents (T1).

    python3 pipeline/T6/build_layout.py --tree data/tree.json --out data/layout.json
    # history: lay out the pin and tags together so positions match across them
    python3 pipeline/T6/build_layout.py --tree data/tree.json --out data/layout.json \\
        --tag v7.4-rc4=data/tree/v7.4-rc4.json --tag-dir data/layout

Each --tag NAME=TREE writes <tag-dir>/NAME.json. All inputs are laid out over
the union of their files, so a file or district has the same position in every
output (see layout_engine.py). Output is deterministic.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from layout_engine import build_layouts  # noqa: E402

PROVENANCE = (
    "Computed from the tree document(s) named in 'inputs' (T1, git ls-tree + blob line counts at "
    "the commit). Footprint = size class from line count, height from sqrt(line count). Districts "
    "packed bottom-up with a deterministic skyline packer over the union of all inputs' files, "
    "so positions are identical across the pin and every tag in 'union_of'."
)


def load(path: str) -> dict:
    doc = json.loads(Path(path).read_text())
    if doc.get("contract") != "tree":
        raise SystemExit(f"{path}: not a tree document (contract={doc.get('contract')!r})")
    return doc


def write(doc: dict, out: Path, indent: int | None) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_suffix(out.suffix + ".tmp")
    tmp.write_text(json.dumps(doc, indent=indent, separators=None if indent else (",", ":")) + "\n")
    tmp.replace(out)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tree", required=True, help="tree document at the pinned commit")
    ap.add_argument("--out", required=True, help="layout for the pinned commit")
    ap.add_argument("--tag", action="append", default=[], metavar="NAME=TREE",
                    help="tree document for a tag; repeatable")
    ap.add_argument("--tag-dir", default="data/layout", help="where tag layouts go (NAME.json)")
    ap.add_argument("--indent", type=int, default=None, help="pretty-print (default: compact)")
    args = ap.parse_args(argv)

    t0 = time.time()
    inputs: list[tuple[str | None, dict]] = [(None, load(args.tree))]
    names = [args.tree]
    for spec in args.tag:
        name, sep, path = spec.partition("=")
        if not sep or not name or "/" in name:
            raise SystemExit(f"--tag wants NAME=TREE, got {spec!r}")
        inputs.append((name, load(path)))
        names.append(path)
    gb = {"task": "T6", "tool": "pipeline/T6/build_layout.py", "provenance": PROVENANCE,
          "inputs": names}
    docs = build_layouts(inputs, gb)
    outs = [Path(args.out)] + [Path(args.tag_dir) / f"{n}.json" for n, _ in inputs[1:]]
    for doc, out in zip(docs, outs):
        write(doc, out, args.indent)
        b = doc["bounds"]
        print(f"wrote {out}: {len(doc['buildings'])} buildings, {len(doc['districts'])} districts, "
              f"{b['max_x'] - b['min_x']:.0f} x {b['max_z'] - b['min_z']:.0f} units")
    print(f"done in {time.time() - t0:.1f}s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
