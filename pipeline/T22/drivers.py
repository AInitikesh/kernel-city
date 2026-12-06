#!/usr/bin/env python3
"""T22 driver model layer.

    drivers.py scan  [--only a.c b.c]  # libclang driver scan in the T2 image -> t22 cache
    drivers.py merge                   # cache + symbols/calls/files.tsv -> data/drivers.json,
                                       #   driver-model edges added to data/calls.json
    drivers.py dt                      # device tree(s) -> matches in data/drivers.json
    drivers.py all                     # scan, merge, dt

Defaults: arm64 defconfig from T2 at $KC_BUILD_ROOT/arm64-defconfig, cache at
$KC_BUILD_ROOT/t22-cache/<arch>-<config> (T7's and T8's caches are not touched).
Run after T7 (symbols-T7) and T8 (indirect-T8): T8's merge drops every indirect
edge, including T22's, so rerun `make drivers-T22` after it.
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
T7 = ROOT / "pipeline" / "T7"
T8 = ROOT / "pipeline" / "T8"
sys.path.insert(0, str(HERE))

DEFAULT_ROOT = os.environ.get("KC_BUILD_ROOT", "/home/nbhad/claude/kernel-build")
IMAGE = "kernel-city/t2-build:llvm"


def paths(a):
    root = Path(a.root)
    name = f"{a.arch}-{a.config}"
    return {
        "root": root,
        "build": Path(a.build) if a.build else root / name,
        "src": Path(a.src) if a.src else root / "src-28a2330",
        "cache": Path(a.cache) if a.cache else root / "t22-cache" / name,
        "files_tsv": ROOT / "data" / "build" / name / "files.tsv",
        "data": Path(a.data),
    }


def docker_base(p, extra_vols=()):
    runtime = os.environ.get("KC_CONTAINER", "docker")
    cmd = [runtime, "run", "--rm", "--platform", "linux/amd64", "--user", f"{os.getuid()}:{os.getgid()}",
           "-v", f"{p['build']}:{p['build']}:ro", "-v", f"{p['src']}:{p['src']}:ro",
           "-v", f"{T7}:{T7}:ro", "-v", f"{T8}:{T8}:ro", "-v", f"{HERE}:{HERE}:ro"]
    for v in extra_vols:
        cmd += ["-v", v]
    return cmd


def cmd_scan(a, p):
    p["cache"].mkdir(parents=True, exist_ok=True)
    inner = ["python3", f"{HERE}/scan_tu.py", "--build", str(p["build"]), "--src", str(p["src"]),
             "--cache", str(p["cache"]), "--jobs", str(a.jobs)]
    if a.only:
        inner += ["--only", *a.only]
    cmd = docker_base(p, [f"{p['cache']}:{p['cache']}"]) + [a.image, *inner]
    print("+", " ".join(cmd), flush=True)
    return subprocess.call(cmd)


def cmd_merge(a, p):
    import build_drivers as merge
    return merge.main(build=p["build"], src=p["src"], cache=p["cache"], files_tsv=p["files_tsv"],
                      data=p["data"], add_edges=not a.no_edges)


def cmd_dt(a, p):
    import devicetree
    return devicetree.main(p, a)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("step", choices=["scan", "merge", "dt", "all"])
    ap.add_argument("--root", default=DEFAULT_ROOT)
    ap.add_argument("--arch", default="arm64")
    ap.add_argument("--config", default="defconfig")
    ap.add_argument("--build"), ap.add_argument("--src"), ap.add_argument("--cache")
    ap.add_argument("--data", default=str(ROOT / "data"))
    ap.add_argument("--jobs", type=int, default=max(1, (os.cpu_count() or 4) - 2))
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--no-edges", action="store_true", help="merge: don't touch data/calls.json")
    ap.add_argument("--dtb", action="append", default=None,
                    help="dt: device tree blob(s) (default: QEMU virt from T20, plus the board DTS)")
    ap.add_argument("--board", default="broadcom/bcm2711-rpi-4-b",
                    help="dt: in-tree arm64 board DTS to compile with the in-tree dtc ('' to skip)")
    ap.add_argument("--image", default=IMAGE)
    a = ap.parse_args(argv)
    p = paths(a)
    if a.step == "all":
        return cmd_scan(a, p) or cmd_merge(a, p) or cmd_dt(a, p)
    return globals()[f"cmd_{a.step}"](a, p)


if __name__ == "__main__":
    sys.exit(main())
