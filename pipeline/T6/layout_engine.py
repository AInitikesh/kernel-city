"""Kernel City layout engine (T6): tree documents in, layout documents out.

Pure functions, no I/O. ``build_layouts`` takes the pinned tree plus any number
of tag trees and returns one layout document per input.

How the city is laid out
------------------------
* A **building** is a file. Its *footprint* is a square whose side comes from a
  small set of size classes (``SIZE_CLASSES``) picked from the line count, so a
  file that grows by a few lines keeps its footprint. Its *height* is
  continuous: ``HEIGHT_BASE + sqrt(lines) * HEIGHT_SCALE``.
* A **district** is a directory. Bottom-up, each directory packs its own files
  into one near-square *file block*, then packs that block together with its
  subdirectory plots, and finally adds a border (``PAD`` by depth). Packing is a
  deterministic skyline bottom-left packer that tries a few target widths and
  keeps the most compact, squarest result.
* Roads are the gaps: ``FILE_GAP`` between buildings, ``ROAD`` between sibling
  plots.

Stability across tags
---------------------
All inputs (the pin and every tag) are laid out **together, once**, over the
union of their files. A file's *slot* is sized from its largest line count over
all inputs, and every district plot is sized from the union. Each output then
reuses the same slots and plots:

* a file has the same centre (x, z) in every layout it appears in;
* a district has the same rectangle in every layout it appears in;
* only the building's footprint (its own size class, never bigger than its
  slot) and height change from tag to tag; files missing from a tag are left
  out of that tag's layout and their slot stays empty.

So T15 can animate rise and sink without anything sliding sideways. The price:
adding a new tag to the set re-packs the union, so regenerate every layout
(pin included) in one command whenever the tag set changes.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field

SCHEMA_VERSION = "1.0.0"

# Footprint side lengths, in world units. 1 is the smallest building (schema).
SIZE_CLASSES = (1.0, 1.5, 2.0, 3.0, 4.0, 6.0, 8.0, 12.0, 16.0, 24.0, 32.0, 48.0)
FOOTPRINT_EXP = 0.3        # raw side = lines ** 0.3 / 2, rounded up to a class
FOOTPRINT_DIV = 2.0
HEIGHT_BASE = 0.25
HEIGHT_SCALE = 0.5         # height = 0.25 + sqrt(lines) / 2
FILE_GAP = 0.5             # street between buildings
ROAD = 0.75                # road between sibling plots
PAD = {1: 3.0, 2: 1.0}     # plot border by depth; deeper levels use PAD_DEFAULT
PAD_DEFAULT = 0.5
WIDTH_FACTORS = (0.85, 1.0, 1.15, 1.35, 1.6)
EPS = 1e-9
FILES_KEY = "\0files"   # sorts before any path among equal sizes


def footprint(lines: int) -> float:
    raw = max(1.0, max(lines, 0) ** FOOTPRINT_EXP / FOOTPRINT_DIV)
    for s in SIZE_CLASSES:
        if raw <= s + EPS:
            return s
    return SIZE_CLASSES[-1]


def height(lines: int) -> float:
    return round(HEIGHT_BASE + math.sqrt(max(lines, 0)) * HEIGHT_SCALE, 4)


def pad(depth: int) -> float:
    return PAD.get(depth, PAD_DEFAULT)


# ---------------------------------------------------------------- packing

def skyline_pack(sizes: list[tuple[float, float]], width: float) -> tuple[list[tuple[float, float]], float, float]:
    """Pack rectangles (w, d) in the given order into a strip of the given width.

    Bottom-left skyline: each rectangle goes where its bottom edge (z) is
    lowest, ties broken by smallest x. Returns (positions, used_w, used_d).
    """
    segs: list[list[float]] = [[0.0, 0.0, width]]  # [x, z_top, seg_width], left to right
    out: list[tuple[float, float]] = []
    used_w = used_d = 0.0
    for w, d in sizes:
        best = None  # (z, x, i)
        for i in range(len(segs)):
            x = segs[i][0]
            if x + w > width + EPS:
                break
            z = 0.0
            j, reach = i, x + w
            while j < len(segs) and segs[j][0] < reach - EPS:
                if segs[j][1] > z:
                    z = segs[j][1]
                j += 1
            if best is None or z < best[0] - EPS or (abs(z - best[0]) <= EPS and x < best[1]):
                best = (z, x, i)
        assert best is not None, "rectangle wider than strip"
        z, x, i = best
        out.append((x, z))
        used_w = max(used_w, x + w)
        used_d = max(used_d, z + d)
        # update the skyline over [x, x + w)
        new = [x, z + d, w]
        rebuilt: list[list[float]] = segs[:i]
        k = i
        end = x + w
        while k < len(segs) and segs[k][0] + segs[k][2] <= end + EPS:
            k += 1
        rebuilt.append(new)
        if k < len(segs) and segs[k][0] < end - EPS:
            sx, sz, sw = segs[k]
            rebuilt.append([end, sz, sx + sw - end])
            k += 1
        rebuilt.extend(segs[k:])
        merged: list[list[float]] = []
        for s in rebuilt:
            if merged and abs(merged[-1][1] - s[1]) <= EPS:
                merged[-1][2] += s[2]
            else:
                merged.append(list(s))
        segs = merged
    return out, used_w, used_d


def pack(sizes: list[tuple[float, float]]) -> tuple[list[tuple[float, float]], float, float]:
    """Pack (w, d) rectangles, in the given order, as compactly and squarely as we can.

    Tries a few strip widths around sqrt(total area); keeps the best by
    bounding-box area times sqrt(aspect ratio). Deterministic.
    """
    if not sizes:
        return [], 0.0, 0.0
    if len(sizes) == 1:
        return [(0.0, 0.0)], sizes[0][0], sizes[0][1]
    area = sum(w * d for w, d in sizes)
    maxw = max(w for w, _ in sizes)
    side = math.sqrt(area)
    best = None
    tried: set[float] = set()
    for f in WIDTH_FACTORS:
        width = max(maxw, side * f)
        if width in tried:
            continue
        tried.add(width)
        pos, uw, ud = skyline_pack(sizes, width)
        score = uw * ud * math.sqrt(max(uw, ud) / min(uw, ud))
        if best is None or score < best[0] - EPS:
            best = (score, pos, uw, ud)
    return best[1], best[2], best[3]


# ---------------------------------------------------------------- union layout

@dataclass
class _Dir:
    path: str
    depth: int
    files: list[str] = field(default_factory=list)
    subdirs: list[str] = field(default_factory=list)
    w: float = 0.0
    d: float = 0.0
    # relative placements, from this plot's min corner
    rel_files: dict[str, tuple[float, float]] = field(default_factory=dict)   # file -> centre
    rel_dirs: dict[str, tuple[float, float]] = field(default_factory=dict)    # subdir -> min corner


@dataclass
class UnionLayout:
    slots: dict[str, float]                       # file -> slot side (footprint at max lines)
    centres: dict[str, tuple[float, float]]       # file -> (x, z)
    plots: dict[str, tuple[float, float, float, float]]  # dir -> (x, z, w, d)
    bounds: dict[str, float]


def parent(path: str) -> str:
    return path.rsplit("/", 1)[0] if "/" in path else ""


def _sort_key(name: str, w: float, d: float):
    return (-d, -w, name)


def layout_union(max_lines: dict[str, int]) -> UnionLayout:
    """Lay out the union of files (path -> largest line count over all inputs)."""
    slots = {p: footprint(n) for p, n in max_lines.items()}
    dirs: dict[str, _Dir] = {"": _Dir("", 0)}

    def ensure(dpath: str) -> _Dir:
        node = dirs.get(dpath)
        if node is None:
            node = dirs[dpath] = _Dir(dpath, dpath.count("/") + 1)
            ensure(parent(dpath)).subdirs.append(dpath)
        return node

    for p in sorted(slots):
        ensure(parent(p)).files.append(p)

    # bottom-up: deepest first
    for node in sorted(dirs.values(), key=lambda n: (-n.depth, n.path)):
        items: list[tuple[str, float, float]] = []   # (key, w, d) including roads
        leaf = not node.subdirs
        inset = 0.0 if leaf else ROAD / 2
        block: dict[str, tuple[float, float]] = {}
        if node.files:
            fs = sorted(node.files, key=lambda p: _sort_key(p, slots[p], slots[p]))
            sizes = [(slots[p] + FILE_GAP, slots[p] + FILE_GAP) for p in fs]
            pos, bw, bd = pack(sizes)
            block = {p: (x + sz[0] / 2, z + sz[1] / 2) for p, (x, z), sz in zip(fs, pos, sizes)}
            items.append((FILES_KEY, bw + 2 * inset, bd + 2 * inset))
        for sd in node.subdirs:
            c = dirs[sd]
            items.append((sd, c.w + ROAD, c.d + ROAD))
        items.sort(key=lambda it: _sort_key(it[0], it[1], it[2]))
        pos, cw, cd = pack([(w, d) for _, w, d in items])
        placed = {k: xy for (k, _, _), xy in zip(items, pos)}
        border = pad(node.depth) if node.depth else 0.0
        if block:
            bx, bz = placed[FILES_KEY]
            for p, (cx, cz) in block.items():
                node.rel_files[p] = (border + bx + inset + cx, border + bz + inset + cz)
        for sd in node.subdirs:
            x, z = placed[sd]
            node.rel_dirs[sd] = (border + x + ROAD / 2, border + z + ROAD / 2)
        node.w = cw + 2 * border
        node.d = cd + 2 * border

    # top-down: absolute coordinates
    centres: dict[str, tuple[float, float]] = {}
    plots: dict[str, tuple[float, float, float, float]] = {}
    stack = [("", 0.0, 0.0)]
    while stack:
        dpath, x0, z0 = stack.pop()
        node = dirs[dpath]
        if dpath:
            plots[dpath] = (x0, z0, node.w, node.d)
        for p, (cx, cz) in node.rel_files.items():
            centres[p] = (x0 + cx, z0 + cz)
        for sd, (dx, dz) in node.rel_dirs.items():
            stack.append((sd, x0 + dx, z0 + dz))
    root = dirs[""]
    bounds = {"min_x": 0.0, "min_z": 0.0, "max_x": root.w, "max_z": root.d}
    return UnionLayout(slots, centres, plots, bounds)


# ---------------------------------------------------------------- documents

def _r(v: float) -> float:
    return round(v, 4)


def layout_doc(tree: dict, union: UnionLayout, tag: str | None, generated_by: dict) -> dict:
    """One layout document for one tree, using the shared union placement."""
    buildings = []
    present_dirs: set[str] = set()
    for f in sorted(tree["files"], key=lambda f: f["path"]):
        p = f["path"]
        cx, cz = union.centres[p]
        s = footprint(f["lines"])
        assert s <= union.slots[p] + EPS
        b = {"path": p, "x": _r(cx), "z": _r(cz), "w": s, "d": s, "height": height(f["lines"])}
        dpath = parent(p)
        if dpath:
            b["district"] = dpath
        buildings.append(b)
        while dpath and dpath not in present_dirs:
            present_dirs.add(dpath)
            dpath = parent(dpath)
    districts = []
    for dpath in sorted(present_dirs):
        x, z, w, d = union.plots[dpath]
        districts.append({"path": dpath, "x": _r(x), "z": _r(z), "w": _r(w), "d": _r(d),
                          "depth": dpath.count("/") + 1})
    doc = {
        "contract": "layout",
        "schema_version": SCHEMA_VERSION,
        "kernel": dict(tree["kernel"]),
        "generated_by": generated_by,
    }
    if tag is not None:
        doc["tag"] = tag
    doc.update({"bounds": {k: _r(v) for k, v in union.bounds.items()},
                "districts": districts, "buildings": buildings})
    return doc


def union_lines(trees: list[dict]) -> dict[str, int]:
    out: dict[str, int] = {}
    for t in trees:
        for f in t["files"]:
            n = f["lines"]
            if n > out.get(f["path"], -1):
                out[f["path"]] = n
    return out


def build_layouts(inputs: list[tuple[str | None, dict]], generated_by: dict) -> list[dict]:
    """inputs: (tag or None for the pin, tree document). Returns layouts in the same order."""
    union = layout_union(union_lines([t for _, t in inputs]))
    tags = [tag for tag, _ in inputs if tag is not None]
    gb = dict(generated_by)
    gb["params"] = {
        "size_classes": list(SIZE_CLASSES),
        "footprint": f"smallest class >= max(1, lines^{FOOTPRINT_EXP}/{FOOTPRINT_DIV:g})",
        "height": f"{HEIGHT_BASE:g} + sqrt(lines) * {HEIGHT_SCALE:g}",
        "file_gap": FILE_GAP, "road": ROAD, "pad": {str(k): v for k, v in PAD.items()} | {"default": PAD_DEFAULT},
        "union_of": ["pin"] + tags,
        "union_files": len(union.slots),
    }
    return [layout_doc(tree, union, tag, gb) for tag, tree in inputs]
