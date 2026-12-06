#!/usr/bin/env python3
"""Check that every kernel path and symbol a document mentions exists (DoD item 3).

    python3 tools/check_refs.py                # all fixtures/samples and data/ documents
    python3 tools/check_refs.py doc.json ...   # specific documents

Documents under fixtures/samples/ are always checked against the sample tree and
symbols. Other documents use data/tree.json and data/symbols.json if present, else
the samples (source="auto").
For symbols defined in a vendored file (fixtures/src/<path>), the name must also
appear on the symbol's start..end lines of that file.

Front-end tasks can import known_paths() / known_symbols() from here in tests.
"""
from __future__ import annotations

import json
import sys
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "fixtures"
DATA = ROOT / "data"


SAMPLES = FIXTURES / "samples"


def _load(real: str, fixture: str, source: str) -> dict:
    p = DATA / real
    use_real = source == "auto" and p.exists()
    return json.loads((p if use_real else SAMPLES / fixture).read_text())


@lru_cache(maxsize=None)
def known_paths(source: str = "auto") -> frozenset[str]:
    tree = _load("tree.json", "tree.sample.json", source)
    return frozenset([f["path"] for f in tree["files"]] + [d["path"] for d in tree["dirs"]])


@lru_cache(maxsize=None)
def tag_paths(tag: str) -> frozenset[str] | None:
    """Paths of the tag tree data/tree/<tag>.json (T6/T15 history layouts), or None."""
    p = DATA / "tree" / f"{tag}.json"
    if not p.exists():
        return None
    tree = json.loads(p.read_text())
    return frozenset([f["path"] for f in tree["files"]] + [d["path"] for d in tree["dirs"]])


@lru_cache(maxsize=None)
def known_symbols(source: str = "auto") -> dict[str, dict]:
    syms = _load("symbols.json", "symbols.sample.json", source)
    return {s["id"]: s for s in syms["symbols"]}


def check_symbol_in_source(sym: dict) -> str | None:
    src = FIXTURES / "src" / sym["file"]
    if not src.exists():
        return None
    lines = src.read_text(errors="replace").split("\n")
    span = "\n".join(lines[sym["start_line"] - 1: sym["end_line"]])
    if sym["name"] + "(" not in span.replace(" (", "("):
        return f"{sym['id']}: name not found in {sym['file']}:{sym['start_line']}-{sym['end_line']}"
    return None


def check_doc(doc: dict, source: str = "auto") -> list[str]:
    """source: "auto" (data/ if present, else samples) or "fixture" (samples only)."""
    paths, syms = known_paths(source), known_symbols(source)
    errs: list[str] = []

    def path(p: str, where: str):
        if p not in paths:
            errs.append(f"{where}: unknown path {p!r}")

    def sym(s: str | None, where: str):
        if s is not None and s not in syms:
            errs.append(f"{where}: unknown symbol {s!r}")

    c = doc.get("contract")
    if c == "tree":
        for i, f in enumerate(doc["files"]):
            for m in f.get("maintainers", []):
                if m >= len(doc.get("maintainers", [])):
                    errs.append(f"files/{i}: maintainer index {m} out of range")
    elif c == "symbols":
        for i, s in enumerate(doc["symbols"]):
            path(s["file"], f"symbols/{i}")
            if s["end_line"] < s["start_line"]:
                errs.append(f"symbols/{i}: end_line before start_line")
            e = check_symbol_in_source(s)
            if e:
                errs.append(e)
    elif c == "calls":
        for i, e in enumerate(doc["edges"]):
            sym(e["caller"], f"edges/{i}.caller")
            sym(e["callee"], f"edges/{i}.callee")
            path(e["file"], f"edges/{i}.file")
            if e["callee"] and syms.get(e["callee"], {}).get("name", e["callee_name"]) != e["callee_name"]:
                errs.append(f"edges/{i}: callee_name does not match callee")
    elif c == "layout":
        if doc.get("tag") and source != "fixture":
            # A tag layout names paths that exist at its tag, not at the pin.
            tp = tag_paths(doc["tag"])
            if tp is None:
                return [f"layout for tag {doc['tag']!r}: no tag tree data/tree/{doc['tag']}.json to check against"]
            paths = tp
        for i, b in enumerate(doc["buildings"]):
            path(b["path"], f"buildings/{i}")
        for i, d in enumerate(doc["districts"]):
            path(d["path"], f"districts/{i}")
    elif c == "overlay":
        for i, f in enumerate(doc.get("files", [])):
            path(f["path"], f"files/{i}")
        for i, s in enumerate(doc.get("symbols", [])):
            sym(s["id"], f"symbols/{i}")
        for i, ev in enumerate(doc.get("events", [])):
            sym(ev.get("symbol"), f"events/{i}")
            if ev.get("symbol") in syms and syms[ev["symbol"]]["name"] != ev["name"]:
                errs.append(f"events/{i}: name does not match symbol")
    elif c == "initcalls":
        runners = {}
        for i, r in enumerate(doc["runners"]):
            path(r["file"], f"runners/{i}.file")
            sym(r["id"], f"runners/{i}.id")
            if r["id"] in syms and syms[r["id"]]["name"] != r["name"]:
                errs.append(f"runners/{i}: name does not match id")
            runners[r["id"]] = r
        orders = {}
        for i, ic in enumerate(doc["initcalls"]):
            where = f"initcalls/{i}"
            if "file" in ic:
                path(ic["file"], where + ".file")
            sym(ic.get("symbol"), where + ".symbol")
            s = syms.get(ic.get("symbol"))
            if s and s["name"] != ic["function"]:
                errs.append(f"{where}: function does not match symbol")
            if ic["order"] in orders:
                errs.append(f"{where}: duplicate order {ic['order']}")
            orders[ic["order"]] = ic
        for i, e in enumerate(doc["edges"]):
            where = f"edges/{i}"
            sym(e["caller"], where + ".caller")
            sym(e["callee"], where + ".callee")
            path(e["file"], where + ".file")
            if e["caller"] not in runners:
                errs.append(f"{where}: caller is not a runner")
            ic = orders.get(e["order"])
            if ic is None:
                errs.append(f"{where}: no initcall with order {e['order']}")
            elif ic.get("symbol") != e["callee"] or ic["function"] != e["callee_name"]:
                errs.append(f"{where}: callee does not match initcall {e['order']}")
    return errs


def main(argv: list[str]) -> int:
    targets = [Path(a) for a in argv] or sorted((FIXTURES / "samples").glob("*.json")) + (
        sorted(DATA.rglob("*.json")) if DATA.is_dir() else [])
    bad = 0
    for t in targets:
        source = "fixture" if t.resolve().is_relative_to(SAMPLES) else "auto"
        errs = check_doc(json.loads(t.read_text()), source)
        print(("FAIL " if errs else "ok   ") + str(t.relative_to(ROOT) if t.is_relative_to(ROOT) else t))
        for e in errs[:20]:
            print("     " + e)
        bad += bool(errs)
    print(f"{len(targets) - bad}/{len(targets)} reference-clean")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
