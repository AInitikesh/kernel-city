#!/usr/bin/env python3
"""make demo-T6: summarise a layout, check its geometry, draw a top-down map.

    python3 pipeline/T6/demo.py data/layout.json [--svg data/layout-T6.svg]

Prints counts, size classes, the top-level districts, the tallest buildings
(paths straight from the layout), an ASCII map of the top-level districts and
the geometry check. Writes an SVG top-down map you can open in a browser.
"""
from __future__ import annotations

import argparse
import colorsys
import json
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from checks import check_layout, fill_ratio  # noqa: E402


def top(path: str) -> str:
    return path.split("/", 1)[0] if "/" in path else ""


def ascii_map(doc: dict, cols: int = 78, rows: int = 34) -> list[str]:
    b = doc["bounds"]
    sx = (b["max_x"] - b["min_x"]) / cols
    sz = (b["max_z"] - b["min_z"]) / rows
    tops = sorted((d for d in doc["districts"] if d["depth"] == 1), key=lambda d: -d["w"] * d["d"])
    letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
    grid = [["." for _ in range(cols)] for _ in range(rows)]
    legend = []
    for i, d in enumerate(tops):
        ch = letters[i] if i < len(letters) else "+"
        legend.append(f"{ch}={d['path']}")
        for r in range(rows):
            zc = b["min_z"] + (r + 0.5) * sz
            if not d["z"] <= zc < d["z"] + d["d"]:
                continue
            for c in range(cols):
                xc = b["min_x"] + (c + 0.5) * sx
                if d["x"] <= xc < d["x"] + d["w"]:
                    grid[r][c] = ch
    out = ["".join(row) for row in grid]
    line = ""
    for item in legend:
        if len(line) + len(item) + 2 > cols:
            out.append(line)
            line = ""
        line += item + "  "
    out.append(line)
    return out


def svg(doc: dict, path: Path) -> None:
    b = doc["bounds"]
    W, D = b["max_x"] - b["min_x"], b["max_z"] - b["min_z"]
    tops = sorted({top(d["path"]) for d in doc["districts"] if d["depth"] == 1})
    hue = {t: i / max(1, len(tops)) for i, t in enumerate(tops)}
    hmax = max((x["height"] for x in doc["buildings"]), default=1.0) or 1.0
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{b["min_x"]} {b["min_z"]} {W} {D}" '
             f'width="1600" height="{1600 * D / W:.0f}" style="background:#15171c">']
    for d in sorted(doc["districts"], key=lambda d: d["depth"]):
        if d["depth"] > 4:
            continue
        g = 30 + 12 * d["depth"]
        parts.append(f'<rect x="{d["x"]}" y="{d["z"]}" width="{d["w"]}" height="{d["d"]}" '
                     f'fill="rgb({g},{g},{g + 6})"><title>{d["path"]}</title></rect>')
    for x in doc["buildings"]:
        h = hue.get(top(x["path"]), 0.0)
        light = 0.35 + 0.45 * (x["height"] / hmax) ** 0.5
        r, g, bl = (int(255 * c) for c in colorsys.hls_to_rgb(h, light, 0.55))
        parts.append(f'<rect x="{x["x"] - x["w"] / 2}" y="{x["z"] - x["d"] / 2}" width="{x["w"]}" '
                     f'height="{x["d"]}" fill="#{r:02x}{g:02x}{bl:02x}"/>')
    parts.append("</svg>\n")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(parts))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("layout")
    ap.add_argument("--svg", help="write a top-down SVG map here")
    args = ap.parse_args()
    doc = json.loads(Path(args.layout).read_text())
    b = doc["bounds"]
    print(f"{args.layout}: layout {doc['schema_version']} for {doc['kernel']['version']} "
          f"({doc['kernel'].get('describe', doc['kernel']['commit'])})" + (f", tag {doc['tag']}" if "tag" in doc else ""))
    print(f"  {len(doc['buildings'])} buildings, {len(doc['districts'])} districts, "
          f"world {b['max_x'] - b['min_x']:.0f} x {b['max_z'] - b['min_z']:.0f} units, "
          f"footprints cover {100 * fill_ratio(doc):.1f}% of it")
    union = doc["generated_by"].get("params", {}).get("union_of")
    if union:
        print(f"  laid out over the union of: {', '.join(union)}")
    cls = Counter(x["w"] for x in doc["buildings"])
    print("  footprint classes: " + ", ".join(f"{k:g}:{v}" for k, v in sorted(cls.items())))
    print("\n  largest top-level districts (w x d):")
    for d in sorted((d for d in doc["districts"] if d["depth"] == 1), key=lambda d: -d["w"] * d["d"])[:10]:
        n = sum(1 for x in doc["buildings"] if top(x["path"]) == d["path"])
        print(f"    {d['path']:<16} {d['w']:7.1f} x {d['d']:7.1f}  at ({d['x']:.1f}, {d['z']:.1f})  {n} files")
    print("\n  tallest buildings:")
    for x in sorted(doc["buildings"], key=lambda x: -x["height"])[:8]:
        print(f"    {x['height']:7.1f}  {x['w']:g}x{x['d']:g}  {x['path']}")
    print("\n  top-level districts, top-down (x right, z down):")
    for line in ascii_map(doc):
        print("    " + line)
    errs = check_layout(doc)
    print(f"\n  geometry check: {'ok' if not errs else f'{len(errs)} problems'}"
          " (plots inside parents, buildings inside their district, no overlaps)")
    for e in errs[:10]:
        print("    " + e)
    if args.svg:
        svg(doc, Path(args.svg))
        print(f"  SVG map: {args.svg}")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main())
