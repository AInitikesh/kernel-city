#!/usr/bin/env python3
"""T7 symbol and call extractor (direct calls only; T8 adds indirect ones).

    extract.py tu      [--only a.c b.c]   # libclang over every TU, in the T2 image -> per-TU cache
    extract.py merge                      # cache -> data/symbols.json + data/calls.json
    extract.py check                      # exports and functions vs System.map
    extract.py all                        # tu, merge, check

Defaults: arm64 defconfig, LLVM=1 build from T2 at $KC_BUILD_ROOT/arm64-defconfig
(KC_BUILD_ROOT defaults to /home/nbhad/claude/kernel-build), source tree
$KC_BUILD_ROOT/src-28a2330, cache $KC_BUILD_ROOT/t7-cache/arm64-defconfig.
The build dir and source tree are mounted read-only.
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))

DEFAULT_ROOT = os.environ.get("KC_BUILD_ROOT", "/home/nbhad/claude/kernel-build")
IMAGE = "kernel-city/t2-build:llvm"


def paths(a):
    root = Path(a.root)
    name = f"{a.arch}-{a.config}"
    return {
        "build": Path(a.build) if a.build else root / name,
        "src": Path(a.src) if a.src else root / "src-28a2330",
        "cache": Path(a.cache) if a.cache else root / "t7-cache" / name,
        "files_tsv": ROOT / "data" / "build" / name / "files.tsv",
    }


def cmd_tu(a, p):
    p["cache"].mkdir(parents=True, exist_ok=True)
    runtime = os.environ.get("KC_CONTAINER", "docker")
    inner = ["python3", f"{HERE}/extract_tu.py", "--build", str(p["build"]), "--src", str(p["src"]),
             "--cache", str(p["cache"]), "--jobs", str(a.jobs)]
    if a.only:
        inner += ["--only", *a.only]
    cmd = [runtime, "run", "--rm", "--platform", "linux/amd64", "--user", f"{os.getuid()}:{os.getgid()}",
           "-v", f"{p['build']}:{p['build']}:ro", "-v", f"{p['src']}:{p['src']}:ro",
           "-v", f"{p['cache']}:{p['cache']}", "-v", f"{HERE}:{HERE}:ro", a.image, *inner]
    print("+", " ".join(cmd), flush=True)
    return subprocess.call(cmd)


def cmd_merge(a, p):
    import merge
    return merge.main(build=p["build"], src=p["src"], cache=p["cache"], files_tsv=p["files_tsv"],
                      out_dir=Path(a.out), arch=a.arch, config=a.config)


def cmd_check(a, p):
    import check_systemmap
    return check_systemmap.main(Path(a.out), p["build"] / "System.map", p["files_tsv"])


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("step", choices=["tu", "merge", "check", "all"])
    ap.add_argument("--root", default=DEFAULT_ROOT)
    ap.add_argument("--arch", default="arm64")
    ap.add_argument("--config", default="defconfig")
    ap.add_argument("--build"), ap.add_argument("--src"), ap.add_argument("--cache")
    ap.add_argument("--out", default=str(ROOT / "data"))
    ap.add_argument("--jobs", type=int, default=os.cpu_count() or 4)
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--image", default=IMAGE)
    a = ap.parse_args(argv)
    p = paths(a)
    if a.step == "all":
        return cmd_tu(a, p) or cmd_merge(a, p) or cmd_check(a, p)
    return globals()[f"cmd_{a.step}"](a, p)


if __name__ == "__main__":
    sys.exit(main())
