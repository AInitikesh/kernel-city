#!/usr/bin/env python3
"""T8 indirect call resolver.

    indirect.py tu    [--only a.c b.c]  # T7's libclang pass + T8's scan, in the T2 image -> t8 cache
    indirect.py merge                   # cache + data/symbols.json -> indirect edges in data/calls.json
    indirect.py all                     # tu, merge

The libclang pass is T7's (pipeline/T7/extract_tu.py --indirect), so one parse
gives both T7's functions and T8's scan; its cache goes to
$KC_BUILD_ROOT/t8-cache/<arch>-<config> (T7's own cache is not touched).
Defaults: arm64 defconfig from T2 at $KC_BUILD_ROOT/arm64-defconfig.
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
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(T7))

DEFAULT_ROOT = os.environ.get("KC_BUILD_ROOT", "/home/nbhad/claude/kernel-build")
IMAGE = "kernel-city/t2-build:llvm"


def paths(a):
    root = Path(a.root)
    name = f"{a.arch}-{a.config}"
    return {
        "build": Path(a.build) if a.build else root / name,
        "src": Path(a.src) if a.src else root / "src-28a2330",
        "cache": Path(a.cache) if a.cache else root / "t8-cache" / name,
        "files_tsv": ROOT / "data" / "build" / name / "files.tsv",
    }


def cmd_tu(a, p):
    p["cache"].mkdir(parents=True, exist_ok=True)
    runtime = os.environ.get("KC_CONTAINER", "docker")
    inner = ["python3", f"{T7}/extract_tu.py", "--indirect", "--build", str(p["build"]),
             "--src", str(p["src"]), "--cache", str(p["cache"]), "--jobs", str(a.jobs)]
    if a.only:
        inner += ["--only", *a.only]
    cmd = [runtime, "run", "--rm", "--platform", "linux/amd64", "--user", f"{os.getuid()}:{os.getgid()}",
           "-v", f"{p['build']}:{p['build']}:ro", "-v", f"{p['src']}:{p['src']}:ro",
           "-v", f"{p['cache']}:{p['cache']}", "-v", f"{T7}:{T7}:ro", "-v", f"{HERE}:{HERE}:ro",
           a.image, *inner]
    print("+", " ".join(cmd), flush=True)
    return subprocess.call(cmd)


def cmd_merge(a, p):
    import resolve
    return resolve.main(build=p["build"], src=p["src"], cache=p["cache"], files_tsv=p["files_tsv"],
                        data=Path(a.data), max_targets=a.max_targets, only=a.only)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("step", choices=["tu", "merge", "all"])
    ap.add_argument("--root", default=DEFAULT_ROOT)
    ap.add_argument("--arch", default="arm64")
    ap.add_argument("--config", default="defconfig")
    ap.add_argument("--build"), ap.add_argument("--src"), ap.add_argument("--cache")
    ap.add_argument("--data", default=str(ROOT / "data"), help="dir with symbols.json and calls.json")
    ap.add_argument("--jobs", type=int, default=os.cpu_count() or 4)
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--max-targets", type=int, default=None,
                    help="skip (struct, field) pairs with more targets than this (default: resolve.MAX_TARGETS)")
    ap.add_argument("--image", default=IMAGE)
    a = ap.parse_args(argv)
    p = paths(a)
    if a.step == "all":
        return cmd_tu(a, p) or cmd_merge(a, p)
    return globals()[f"cmd_{a.step}"](a, p)


if __name__ == "__main__":
    sys.exit(main())
