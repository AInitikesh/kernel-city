#!/usr/bin/env python3
"""Check that every kernel path and symbol a document mentions exists (DoD item 3).

    python3 tools/check_refs.py                # all fixtures/samples and data/ documents
    python3 tools/check_refs.py doc.json ...   # specific documents

Documents under fixtures/samples/ are always checked against the sample tree and
symbols. Other documents use data/tree.json and data/symbols.json if present, else
the samples (source="auto").
For symbols defined in a vendored file (fixtures/src/<path>), the name must also
appear on the symbol's start..end lines of that file: as "name(" for C, as a whole
word for assembly symbols (language "asm": SYM_*_START(name), a label, or "name = .;").

Front-end tasks can import known_paths() / known_symbols() from here in tests.
"""
from __future__ import annotations

import json
import re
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
    if sym.get("language") == "asm":
        # assembly: SYM_FUNC_START(name), a label or a linker-script assignment spells the name
        if not re.search(r"(?<![A-Za-z0-9_])" + re.escape(sym["name"]) + r"(?![A-Za-z0-9_])", span):
            return f"{sym['id']}: name not found in {sym['file']}:{sym['start_line']}-{sym['end_line']}"
        return None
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
    elif c == "drivers":
        errs += check_drivers(doc, path, sym, source, paths)
    return errs


def check_drivers(doc: dict, path, sym, source: str, paths: frozenset[str]) -> list[str]:
    """T22's drivers document: every file is a tree path, every function a symbol id, and
    the document's own cross references (bus ids, driver ids, of_declare indexes) resolve.

    The fixture slice (mm/, fs/, block/) has no drivers, so a fixture sample (an excerpt of
    the real data/drivers.json) is checked against the samples only for references that
    fall inside the slice's top-level directories; pipeline/T22's tests check the sample
    against data/ when it exists."""
    errs: list[str] = []
    tops = {p.split("/", 1)[0] for p in paths if "/" in p}

    def in_scope(p: str | None) -> bool:
        return source != "fixture" or (p is not None and p.split("/", 1)[0] in tops)

    def fpath(p: str | None, where: str):
        if p is not None and in_scope(p):
            path(p, where)

    def fsym(s: str | None, where: str):
        if s is not None and in_scope(s.split(":", 1)[0]):
            sym(s, where)

    bus_ids = {b["id"] for b in doc.get("buses", [])}
    for i, b in enumerate(doc.get("buses", [])):
        w = f"buses/{i}"
        fpath(b["file"], w)
        for k in ("match", "probe", "remove", "shutdown"):
            fsym(b.get(k), f"{w}.{k}")
        for s in b.get("register", []):
            fsym(s, f"{w}.register")
        for k, lst in b.get("dispatch", {}).items():
            for s in lst:
                fsym(s, f"{w}.dispatch.{k}")
    drv_ids = set()
    for i, d in enumerate(doc.get("drivers", [])):
        w = f"drivers/{i}"
        drv_ids.add(d["id"])
        fpath(d["file"], w)
        if d["bus"] is not None and d["bus"] not in bus_ids:
            errs.append(f"{w}: unknown bus {d['bus']!r}")
        for k in ("probe", "remove", "shutdown"):
            fsym(d.get(k), f"{w}.{k}")
        for k in ("of_match", "acpi_match", "id_table"):
            if k in d:
                fpath(d[k]["file"], f"{w}.{k}")
        for j, r in enumerate(d.get("registration", [])):
            fpath(r["file"], f"{w}.registration/{j}")
            fsym(r.get("callee"), f"{w}.registration/{j}.callee")
            fsym(r.get("from"), f"{w}.registration/{j}.from")
    n_decl = len(doc.get("of_declare", []))
    for i, o in enumerate(doc.get("of_declare", [])):
        fpath(o["file"], f"of_declare/{i}")
        fsym(o.get("init"), f"of_declare/{i}.init")
    for i, f in enumerate(doc.get("flows", [])):
        if f["bus"] not in bus_ids:
            errs.append(f"flows/{i}: unknown bus {f['bus']!r}")
        fsym(f["register"], f"flows/{i}.register")
        for k in ("match_path", "probe_path"):
            for st in f.get(k) or []:
                fsym(st["symbol"], f"flows/{i}.{k}")
    for i, t in enumerate(doc.get("devicetrees", [])):
        if t["kind"] == "dts":
            fpath(t["source"], f"devicetrees/{i}.source")
        for j, n in enumerate(t["nodes"]):
            m = n.get("match")
            if not m:
                continue
            for did in m.get("drivers", []):
                if did not in drv_ids:
                    errs.append(f"devicetrees/{i}/nodes/{j}: unknown driver {did!r}")
            for k in m.get("of_declare", []):
                if k >= n_decl:
                    errs.append(f"devicetrees/{i}/nodes/{j}: of_declare index {k} out of range")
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
