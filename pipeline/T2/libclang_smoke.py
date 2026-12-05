#!/usr/bin/env python3
"""Smoke test for T7: parse one file from compile_commands.json with libclang.

Run inside the T2 image (it has python3-clang 19, matching the compiler):
    harness.py smoke [--file mm/filemap.c]
Prints the diagnostics count and the number of function definitions found.
"""
import json
import os
import shlex
import sys
from pathlib import Path

import clang.cindex as ci


def main(build: str, rel: str) -> int:
    out = Path(build)
    entries = json.loads((out / "compile_commands.json").read_text())
    e = next(x for x in entries if x["file"].endswith("/" + rel))
    args = e.get("arguments") or shlex.split(e["command"])
    # drop compiler, -c, -o <obj> and the source; keep every flag kbuild used
    keep, skip = [], False
    for a in args[1:]:
        if skip:
            skip = False
            continue
        if a == "-o":
            skip = True
            continue
        if a in ("-c", e["file"]) or a.startswith("-Wp,-MMD"):  # -Wp,-MMD writes a .d file
            continue
        keep.append(a)
    os.chdir(e["directory"])  # kbuild flags use -I./include etc., relative to the build dir
    ci.Config.set_library_file(sys.argv[3] if len(sys.argv) > 3 else "libclang-19.so.1")
    tu = ci.Index.create().parse(e["file"], args=keep)
    errs = [d for d in tu.diagnostics if d.severity >= ci.Diagnostic.Error]
    fns = [c.spelling for c in tu.cursor.get_children()
           if c.kind == ci.CursorKind.FUNCTION_DECL and c.is_definition() and c.location.file
           and c.location.file.name == e["file"]]
    print(f"{rel}: {len(errs)} errors, {len(fns)} function definitions; first: {', '.join(fns[:5])}")
    for d in errs[:5]:
        print("  ", d)
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2]))
