"""Geometric invariants of a layout document (used by tests and the demo).

    check_layout(doc) -> list of error strings (empty when sound)
    check_stable(a, b) -> errors where a shared file or district moved between two layouts
"""
from __future__ import annotations

from collections import defaultdict

EPS = 1e-6


def _parent(p: str) -> str:
    return p.rsplit("/", 1)[0] if "/" in p else ""


def _overlap(a, b) -> bool:
    """a, b = (x0, z0, x1, z1); touching edges do not count."""
    return a[0] < b[2] - EPS and b[0] < a[2] - EPS and a[1] < b[3] - EPS and b[1] < a[3] - EPS


def _inside(inner, outer) -> bool:
    return (inner[0] >= outer[0] - EPS and inner[1] >= outer[1] - EPS
            and inner[2] <= outer[2] + EPS and inner[3] <= outer[3] + EPS)


def _sweep_overlaps(rects: list[tuple[str, tuple]], limit: int = 20) -> list[str]:
    """Pairs of overlapping rectangles among siblings (sort-and-sweep on x)."""
    errs: list[str] = []
    rs = sorted(rects, key=lambda r: r[1][0])
    active: list[tuple[str, tuple]] = []
    for name, r in rs:
        active = [a for a in active if a[1][2] > r[0] + EPS]
        for an, ar in active:
            if _overlap(ar, r):
                errs.append(f"overlap: {an} and {name}")
                if len(errs) >= limit:
                    return errs
        active.append((name, r))
    return errs


def check_layout(doc: dict) -> list[str]:
    errs: list[str] = []
    bnd = doc["bounds"]
    world = (bnd["min_x"], bnd["min_z"], bnd["max_x"], bnd["max_z"])
    plots = {d["path"]: (d["x"], d["z"], d["x"] + d["w"], d["z"] + d["d"]) for d in doc["districts"]}
    depth = {d["path"]: d["depth"] for d in doc["districts"]}
    for p, dep in depth.items():
        if dep != p.count("/") + 1:
            errs.append(f"district {p}: depth {dep}")
    # children of each parent ("" = root): plots and building footprints share the parent's space
    kids: dict[str, list[tuple[str, tuple]]] = defaultdict(list)
    for p, r in plots.items():
        par = _parent(p)
        outer = plots.get(par, world) if par else world
        if par and par not in plots:
            errs.append(f"district {p}: parent {par} missing")
        if not _inside(r, outer):
            errs.append(f"district {p} outside {par or 'bounds'}")
        kids[par].append((p, r))
    for b in doc["buildings"]:
        p = b["path"]
        par = _parent(p)
        if b.get("district", "") != par:
            errs.append(f"building {p}: district {b.get('district')!r}, expected {par!r}")
        r = (b["x"] - b["w"] / 2, b["z"] - b["d"] / 2, b["x"] + b["w"] / 2, b["z"] + b["d"] / 2)
        outer = plots.get(par, world) if par else world
        if par and par not in plots:
            errs.append(f"building {p}: district {par} missing")
        if not _inside(r, outer):
            errs.append(f"building {p} outside {par or 'bounds'}")
        kids[par].append((p, r))
    for par, rs in kids.items():
        errs += _sweep_overlaps(rs)
    return errs


def check_stable(a: dict, b: dict) -> list[str]:
    """Shared buildings keep their centre; shared districts keep their rectangle; bounds equal."""
    errs: list[str] = []
    if a["bounds"] != b["bounds"]:
        errs.append("bounds differ")
    ab = {x["path"]: (x["x"], x["z"]) for x in a["buildings"]}
    for x in b["buildings"]:
        if x["path"] in ab and ab[x["path"]] != (x["x"], x["z"]):
            errs.append(f"building {x['path']} moved")
    ad = {x["path"]: (x["x"], x["z"], x["w"], x["d"]) for x in a["districts"]}
    for x in b["districts"]:
        if x["path"] in ad and ad[x["path"]] != (x["x"], x["z"], x["w"], x["d"]):
            errs.append(f"district {x['path']} moved")
    return errs


def fill_ratio(doc: dict) -> float:
    """Building footprint area / world area."""
    bnd = doc["bounds"]
    world = (bnd["max_x"] - bnd["min_x"]) * (bnd["max_z"] - bnd["min_z"])
    return sum(b["w"] * b["d"] for b in doc["buildings"]) / world if world else 0.0
