#!/usr/bin/env python3
"""Compare data/initcalls.json with a real boot's initcall_debug log.

    compare_log.py [--log /home/nbhad/claude/kernel-build/traces/initcall_debug.log] [--json out.json]

The log lines are the kernel's own (init/main.c trace_initcall_start_cb):
    calling  <fn>+0x<off>/0x<size> @ <pid>
    initcall <fn>+0x<off>/0x<size> returned <ret> after <n> usecs
Lines may carry a dmesg timestamp prefix ("[    0.123456] "). Initcalls of loadable
modules also print "calling" (from do_init_module); they are not in vmlinux, so they
show as log-only. Exits 0 when the log is missing (prints how to run later), else 0
with a report; --strict exits 1 if the common initcalls are not in the same order.
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_LOG = "/home/nbhad/claude/kernel-build/traces/initcall_debug.log"
CALLING = re.compile(r"calling\s+([A-Za-z_][A-Za-z0-9_.]*)\+0x[0-9a-f]+/0x[0-9a-f]+(?:\s+\[([^\]]+)\])?\s+@\s+(\d+)")
RETURNED = re.compile(r"initcall\s+([A-Za-z_][A-Za-z0-9_.]*)\+0x[0-9a-f]+/0x[0-9a-f]+(?:\s+\[([^\]]+)\])?\s+returned\s+(-?\d+)\s+after\s+(\d+)\s+usecs")


def parse_log(text: str) -> list[dict]:
    """[{name, module, ret, usecs}] in call order."""
    calls: list[dict] = []
    open_by_name: dict[str, list[dict]] = {}
    for line in text.splitlines():
        m = CALLING.search(line)
        if m:
            rec = {"name": m.group(1), "module": m.group(2), "ret": None, "usecs": None}
            calls.append(rec)
            open_by_name.setdefault(m.group(1), []).append(rec)
            continue
        m = RETURNED.search(line)
        if m and open_by_name.get(m.group(1)):
            rec = open_by_name[m.group(1)].pop(0)
            rec["ret"], rec["usecs"] = int(m.group(3)), int(m.group(4))
    return calls


def compare(doc: dict, calls: list[dict]) -> dict:
    ours = [ic["function"] for ic in doc["initcalls"]]
    theirs = [c["name"] for c in calls if not c["module"]]
    sm = difflib.SequenceMatcher(a=ours, b=theirs, autojunk=False)
    matched = sum(b.size for b in sm.get_matching_blocks())
    ours_only, log_only, replaced = [], [], []
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "delete":
            ours_only += ours[i1:i2]
        elif tag == "insert":
            log_only += theirs[j1:j2]
        elif tag == "replace":
            replaced.append({"ours": ours[i1:i2], "log": theirs[j1:j2]})
    # Are the initcalls both sides know run in the same relative order?
    common = set(ours) & set(theirs)
    a = [n for n in ours if n in common]
    b = [n for n in theirs if n in common]
    same_order = a == b
    first_diff = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), None)
    by_name = {ic["function"]: ic for ic in doc["initcalls"]}
    failed = [{"name": c["name"], "ret": c["ret"], "level": by_name.get(c["name"], {}).get("level")}
              for c in calls if c["ret"] not in (None, 0) and not c["module"]]
    return {
        "ours": len(ours), "log_calls": len(calls), "log_builtin": len(theirs),
        "log_modules": sum(1 for c in calls if c["module"]),
        "matched_in_sequence": matched, "common_names": len(common),
        "same_relative_order": same_order,
        "first_order_difference": None if first_diff is None else {"index": first_diff, "ours": a[first_diff], "log": b[first_diff]},
        "ours_only": ours_only, "log_only": log_only, "replaced": replaced,
        "nonzero_returns": failed,
        "ours_only_by_level": _by_level(doc, ours_only),
    }


def _by_level(doc, names):
    lv = {ic["function"]: ic["level"] for ic in doc["initcalls"]}
    out: dict[str, int] = {}
    for n in names:
        out[lv.get(n, "?")] = out.get(lv.get(n, "?"), 0) + 1
    return out


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--log", default=DEFAULT_LOG)
    ap.add_argument("--doc", default=str(ROOT / "data" / "initcalls.json"))
    ap.add_argument("--json", help="write the full report here")
    ap.add_argument("--strict", action="store_true")
    a = ap.parse_args(argv)
    log = Path(a.log)
    if not log.exists():
        print(f"no initcall_debug log at {log} yet; rerun `make compare-T21` once T20 saves it")
        return 0
    doc = json.loads(Path(a.doc).read_text())
    calls = parse_log(log.read_text(errors="replace"))
    rep = compare(doc, calls)
    short = {k: v for k, v in rep.items() if not isinstance(v, list)}
    print(json.dumps(short, indent=1))
    print(f"ours only ({len(rep['ours_only'])}): {rep['ours_only'][:40]}")
    print(f"log only ({len(rep['log_only'])}): {rep['log_only'][:40]}")
    print(f"replaced runs ({len(rep['replaced'])}): {rep['replaced'][:10]}")
    print(f"non-zero returns ({len(rep['nonzero_returns'])}): {rep['nonzero_returns'][:20]}")
    if a.json:
        Path(a.json).write_text(json.dumps(rep, indent=1) + "\n")
    return 1 if a.strict and not rep["same_relative_order"] else 0


if __name__ == "__main__":
    sys.exit(main())
