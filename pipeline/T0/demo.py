#!/usr/bin/env python3
"""make demo-T0: show the contracts, the fixture slice and a walk through the samples."""
import json
import subprocess
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FIX = ROOT / "fixtures"


def load(name):
    return json.loads((FIX / "samples" / name).read_text())


def main() -> int:
    sys.stdout.reconfigure(line_buffering=True)
    man = json.loads((FIX / "manifest.json").read_text())
    k = man["kernel"]
    print(f"Kernel City fixtures: Linux {k['version']} at {k['commit'][:12]} ({k['describe']})")
    print(f"Slice: {', '.join(man['slice'])}")
    print(f"  {man['slice_files']} files, {man['slice_lines']:,} lines listed in tree.sample.json")
    print(f"  vendored verbatim: {', '.join(v['path'] for v in man['vendored'])}")
    print(f"  MAINTAINERS sections: {man['maintainers_excerpt']['sections']}\n")

    print("== Schema validation (tools/validate.py)")
    r1 = subprocess.run([sys.executable, str(ROOT / "tools/validate.py")])
    print("\n== Reference check (tools/check_refs.py)")
    r2 = subprocess.run([sys.executable, str(ROOT / "tools/check_refs.py")])

    tree, syms, calls = load("tree.sample.json"), load("symbols.sample.json"), load("calls.sample.json")
    print("\n== Samples")
    print(f"tree:     {len(tree['files'])} files, {len(tree['dirs'])} dirs, "
          f"languages {dict(Counter(f['language'] for f in tree['files']).most_common(4))}")
    biggest = sorted(tree["files"], key=lambda f: -f["lines"])[:3]
    print("          largest: " + ", ".join(f"{f['path']} ({f['lines']})" for f in biggest))
    ext4 = next(f for f in tree["files"] if f["path"] == "fs/ext4/file.c")
    owners = [tree["maintainers"][i]["title"] for i in ext4.get("maintainers", [])]
    print(f"          fs/ext4/file.c -> {owners}")
    exp = Counter(s["exported"] for s in syms["symbols"])
    print(f"symbols:  {len(syms['symbols'])} functions, exported {sum(v for k, v in exp.items() if k)}, "
          f"kernel-doc {sum(s.get('kernel_doc', False) for s in syms['symbols'])}")
    kinds = Counter(e["kind"] for e in calls["edges"])
    print(f"calls:    {dict(kinds)}")
    for e in [e for e in calls["edges"] if e["kind"] == "indirect"][:3]:
        print(f"          {e['caller']} --{e['via']['table']}.{e['via']['field']}--> {e['callee']} (unconfirmed)")
    lay = load("layout.sample.json")
    print(f"layout:   {len(lay['districts'])} districts, {len(lay['buildings'])} buildings, bounds {lay['bounds']}")
    for name in ("config", "churn", "context", "trace"):
        o = load(f"overlay.{name}.sample.json")
        n = len(o.get("files") or o.get("symbols") or o.get("events"))
        print(f"overlay:  {name:8s} {n} entries — {o['generated_by']['provenance'][:70]}...")
    tr = load("overlay.trace.sample.json")
    print("\n== Synthetic trace (first 8 events)")
    for ev in tr["events"][:8]:
        mark = {"entry": "{", "exit": "}", "leaf": "();"}[ev["kind"]]
        print(f"  {ev['t_us']:6.2f} us  {'  ' * ev['depth']}{ev['name']} {mark}")
    return r1.returncode or r2.returncode


if __name__ == "__main__":
    sys.exit(main())
