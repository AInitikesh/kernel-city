"""Check data/symbols.json against the build's System.map.

- Every function marked exported and defined in a vmlinux (builtin) file must
  have a __ksymtab_<name> entry. Module exports are not in System.map.
- Every non-static function defined in a builtin .c file should be a text symbol
  (T/t/W) in System.map, unless the linker dropped it (lib-y, --gc-sections).
- Reverse: how many __ksymtab_ entries name a function in symbols.json (the rest
  are data exports or functions defined in assembly).
Prints a report; returns 1 if the exported check falls below 99%.
"""
from __future__ import annotations

import json
from pathlib import Path

from merge import read_units


def read_map(path: Path) -> tuple[set[str], set[str]]:
    text, ksymtab = set(), set()
    for line in path.read_text().splitlines():
        parts = line.split()
        if len(parts) != 3:
            continue
        _addr, typ, name = parts
        if name.startswith("__ksymtab_"):
            ksymtab.add(name[len("__ksymtab_"):])
        elif typ in "TtWw":
            text.add(name)
    return text, ksymtab


def check(symbols: list[dict], units: dict[str, str], text: set[str], ksymtab: set[str]) -> dict:
    exp = [s for s in symbols if s["exported"] and units.get(s["file"]) == "vmlinux"]
    exp_missing = sorted(s["id"] for s in exp if s["name"] not in ksymtab)
    glob = [s for s in symbols if not s["static"] and s["file"].endswith(".c")
            and units.get(s["file"]) == "vmlinux"]
    glob_missing = sorted(s["id"] for s in glob if s["name"] not in text)
    names = {s["name"] for s in symbols}
    return {
        "exported_builtin": len(exp), "exported_builtin_missing_ksymtab": len(exp_missing),
        "exported_missing_examples": exp_missing[:10],
        "global_builtin": len(glob), "global_builtin_not_in_map": len(glob_missing),
        "global_missing_examples": glob_missing[:10],
        "ksymtab_entries": len(ksymtab), "ksymtab_matched_to_function": len(ksymtab & names),
    }


def main(data: Path, system_map: Path, files_tsv: Path) -> int:
    symbols = json.loads((data / "symbols.json").read_text())["symbols"]
    text, ksymtab = read_map(system_map)
    r = check(symbols, read_units(files_tsv), text, ksymtab)
    pct = 100.0 * (1 - r["exported_builtin_missing_ksymtab"] / max(1, r["exported_builtin"]))
    gpct = 100.0 * (1 - r["global_builtin_not_in_map"] / max(1, r["global_builtin"]))
    print(f"System.map check ({system_map}):")
    print(f"  exported functions in builtin files: {r['exported_builtin']}, "
          f"with __ksymtab_ entry: {pct:.2f}%  missing e.g. {r['exported_missing_examples'][:5]}")
    print(f"  non-static functions in builtin .c files: {r['global_builtin']}, "
          f"in System.map: {gpct:.2f}%  missing e.g. {r['global_missing_examples'][:5]}")
    print(f"  __ksymtab_ entries: {r['ksymtab_entries']}, naming a function in symbols.json: "
          f"{r['ksymtab_matched_to_function']}")
    return 0 if pct >= 99.0 else 1
