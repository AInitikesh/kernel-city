#!/usr/bin/env python3
"""SYNTHETIC tag layouts for exercising T15's history slider. NOT KERNEL DATA.

Real per-tag layouts need T1's tree at each tag, which needs file contents
(blobs) at those tags. The shared kernel clone has only commits and trees, and
fetching blobs has not been approved. Until then this script invents N older
"tags" from the pin's tree and lays them out with T6's engine, exactly as the
real ones would be (one union packing, so positions are stable):

    python3 pipeline/T15/synth_tags.py --tree data/tree.json --out-dir web/src/T15/generated

Writes <out-dir>/pin.json (the pin's real files, packed with the synthetic
union, so it differs from data/layout.json) and <out-dir>/SYNTHETIC-<k>.json,
k = 1 (oldest) .. N. Every document has generated_by.synthetic = true and a
provenance that starts with "SYNTHETIC". Never write these into data/.

How the invented history works, walking back from the pin (deterministic, seeded):
  - each file gets a birth step; most files existed at every synthetic tag, a
    few percent are "added" at each step after the oldest;
  - about a third of the files were smaller in the past (line counts scaled
    down per step), so they rise over time;
  - a few invented files (<dir>/SYNTHETIC_removed_<n>.c) exist at older tags
    and are gone at the pin, so the slider has something to sink.
"""
from __future__ import annotations

import argparse
import copy
import json
import random
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "pipeline" / "T6"))
from layout_engine import build_layouts  # noqa: E402

SYNTHETIC_PREFIX = "SYNTHETIC-"
REMOVED_STEM = "SYNTHETIC_removed_"
PROVENANCE = (
    "SYNTHETIC: invented history for testing T15's slider, NOT KERNEL DATA. Tag trees were derived "
    "from the pin's tree by pipeline/T15/synth_tags.py (files dropped, line counts scaled, invented "
    "SYNTHETIC_removed_* files added), then laid out with T6's engine (pipeline/T6/layout_engine.py) "
    "over the union of all inputs."
)


def tag_names(n: int) -> list[str]:
    return [f"{SYNTHETIC_PREFIX}{k}" for k in range(1, n + 1)]


def synth_trees(pin: dict, n: int, seed: int = 15, born: float = 0.04, grow: float = 0.35,
                removed_per_step: int | None = None) -> list[tuple[str, dict]]:
    """Return [(tag, tree)] oldest first. Step k (1..n) is n-k+1 steps before the pin."""
    rnd = random.Random(seed)
    files = sorted(pin["files"], key=lambda f: f["path"])
    # birth: 0 = existed at every synthetic tag; s in 2..n = first present at tag s; n+1 = only at the pin
    birth: dict[str, int] = {}
    shrink: dict[str, float] = {}
    for f in files:
        r = rnd.random()
        birth[f["path"]] = 0 if r >= born * n else 2 + int(r / born) % n
        shrink[f["path"]] = rnd.uniform(0.55, 0.95) if rnd.random() < grow else 1.0
    dirs = sorted({f["dir"] for f in files if f.get("dir")})
    removed = []  # (path, dir, lines, death step: absent from this step on)
    if removed_per_step is None:
        removed_per_step = max(2, len(files) // 1000)
    for k in range(removed_per_step * n):
        d = dirs[rnd.randrange(len(dirs))] if dirs else ""
        path = f"{d}/{REMOVED_STEM}{k}.c" if d else f"{REMOVED_STEM}{k}.c"
        removed.append((path, d, rnd.randint(20, 3000), 2 + k % n))
    out = []
    for step, tag in enumerate(tag_names(n), start=1):
        back = n - step + 1  # how many steps before the pin
        t = copy.deepcopy(pin)
        t["files"] = []
        for f in files:
            if birth[f["path"]] > step:
                continue
            g = dict(f)
            g["lines"] = max(0, int(f["lines"] * shrink[f["path"]] ** back))
            t["files"].append(g)
        for path, d, lines, death in removed:
            if step < death:
                t["files"].append({"path": path, "dir": d, "lines": lines, "bytes": lines * 30, "language": "c"})
        # T6 reads only files; dirs/maintainers are kept from the pin unchanged.
        t["generated_by"] = {**pin.get("generated_by", {}), "synthetic": True, "provenance": PROVENANCE}
        out.append((tag, t))
    return out


def build(pin: dict, n: int, seed: int) -> list[dict]:
    inputs: list[tuple[str | None, dict]] = [(None, pin)] + list(synth_trees(pin, n, seed))
    gb = {"task": "T15", "tool": "pipeline/T15/synth_tags.py", "provenance": PROVENANCE,
          "synthetic": True, "seed": seed}
    return build_layouts(inputs, gb)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tree", required=True, help="tree document at the pin (data/tree.json or the fixture)")
    ap.add_argument("--out-dir", required=True, help="where to write pin.json and SYNTHETIC-<k>.json")
    ap.add_argument("--tags", type=int, default=3, help="number of synthetic tags (default 3)")
    ap.add_argument("--seed", type=int, default=15)
    args = ap.parse_args(argv)
    out = Path(args.out_dir).resolve()
    if (ROOT / "data") in out.parents or out == ROOT / "data":
        raise SystemExit("refusing to write SYNTHETIC layouts into data/")
    t0 = time.time()
    pin = json.loads(Path(args.tree).read_text())
    if pin.get("contract") != "tree":
        raise SystemExit(f"{args.tree}: not a tree document")
    docs = build(pin, args.tags, args.seed)
    out.mkdir(parents=True, exist_ok=True)
    names = ["pin"] + tag_names(args.tags)
    for name, doc in zip(names, docs):
        (out / f"{name}.json").write_text(json.dumps(doc, separators=(",", ":")) + "\n")
        print(f"wrote {out / (name + '.json')}: {len(doc['buildings'])} buildings (SYNTHETIC history)")
    (out / "manifest.json").write_text(json.dumps(
        {"synthetic": True, "tree": args.tree, "order": names[1:] + ["pin"], "seed": args.seed}, indent=1) + "\n")
    print(f"done in {time.time() - t0:.1f}s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
