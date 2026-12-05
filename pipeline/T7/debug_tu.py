#!/usr/bin/env python3
"""Debug helper: run `clang -fsyntax-only` (in the T2 image) with the exact flags
extract_tu.py gives libclang, for entries whose source matches argv[2]."""
import json
import os
import subprocess
import sys

from extract_tu import clang_args

build, rel = sys.argv[1], sys.argv[2]
for e in json.load(open(os.path.join(build, "compile_commands.json"))):
    if e["file"].endswith("/" + rel):
        os.chdir(e["directory"])
        r = subprocess.run(["clang", "-fsyntax-only", *clang_args(e), e["file"]],
                           capture_output=True, text=True)
        print(e["file"], "rc", r.returncode)
        print(r.stderr[-3000:])
