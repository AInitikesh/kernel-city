"""T8 stage 2: per-TU scan results + data/symbols.json -> indirect edges in data/calls.json.

Pure Python, runs on the host. The rules live in build_indirect() so they can be
tested without libclang:

* A call through a struct member (`f->f_op->read_iter(...)`) is linked to every
  function stored in that member of that struct type anywhere in the build, by an
  initialiser (`.read_iter = ext4_file_read_iter`) or by an assignment
  (`ops->read_iter = fn`). The struct is identified by name and definition site.
* Callee functions resolve like T7's direct calls: the definition the TU saw,
  else the unique non-static definition of that name (T7's merge.pick_global).
  Targets that do not resolve to a symbol are dropped (no null-callee indirect edges).
* (struct, field) pairs with more than max_targets functions are skipped: such
  sites (e.g. a generic callback) would add hundreds of edges that say little.
* Edges are collapsed per (caller, callee): count = distinct call sites,
  line = first call-site line in the caller's file, via = that site's table.
  All are kind "indirect", confidence "unconfirmed", source "initializer-scan".
"""
from __future__ import annotations

import json
import os
import time
from collections import defaultdict
from pathlib import Path

import extract_tu
from merge import pick_global, read_units

MAX_TARGETS = 512
TOOL = "pipeline/T8/indirect.py"
PROVENANCE = (
    "T8 initialiser scan, run inside T7's libclang 19 pass over every .c entry of compile_commands.json "
    "({arch} {config}, LLVM=1). Call sites: CALL_EXPR whose callee is a struct member (FIELD_DECL). "
    "Targets: functions stored in that member of the same struct type (name and definition site), by a "
    "designated, positional, nested or array initialiser of a variable, or by `x->field = fn` in a function "
    "body. Callees resolve as T7's direct calls do; unresolved targets are dropped. (struct, field) pairs "
    "with more than {max_targets} targets are skipped. Edges are unconfirmed until a trace confirms them. "
    "Not covered: calls through plain function-pointer variables or parameters, pointers passed as "
    "arguments (callbacks registered by function call), and macro-named functions T7 leaves out."
)


def struct_name(skey: str) -> str:
    return skey.split("|", 1)[0]


def build_indirect(tu_scans: list[dict], symbols: list[dict], units: dict[str, str],
                   max_targets: int = MAX_TARGETS) -> tuple[list[dict], dict]:
    """tu_scans: the "indirect" part of each per-TU cache doc. Returns (edges, stats)."""
    key_to_id = {(s["file"], s["name"], s["start_line"]): s["id"] for s in symbols}
    global_defs = defaultdict(list)
    for s in symbols:
        if not s["static"]:
            global_defs[s["name"]].append(s)

    # (struct_key, field) -> callee id -> best via
    targets: dict[tuple, dict] = defaultdict(dict)
    assigns_total = assigns_unresolved = 0
    seen_assign = set()
    for d in tu_scans:
        for a in d["assigns"]:
            skey, field, fname, tgt, static, table, tfile, tline = a
            k = (skey, field, fname, tuple(tgt) if tgt else None, table, tfile, tline)
            if k in seen_assign:
                continue
            seen_assign.add(k)
            assigns_total += 1
            callee = key_to_id.get((tgt[0], fname, tgt[1])) if tgt else None
            if callee is None and not static:
                callee = pick_global(fname, units.get(tfile), global_defs, units)
            if callee is None:
                assigns_unresolved += 1
                continue
            via = {"struct": struct_name(skey), "field": field}
            if table:
                via["table"] = table
            via["table_file"] = tfile
            via["table_line"] = tline
            rank = (table is None, tfile, tline, table or "")
            cur = targets[(skey, field)].get(callee)
            if cur is None or rank < cur[0]:
                targets[(skey, field)][callee] = (rank, fname, via)

    sites = set()
    for d in tu_scans:
        for cfile, cname, cstart, line, skey, field in d["sites"]:
            sites.add((cfile, cname, cstart, line, skey, field))

    edges_acc: dict[tuple, dict] = {}
    n_sites = no_caller = no_target = too_many = 0
    linked_sites = 0
    pairs_skipped = set()
    for cfile, cname, cstart, line, skey, field in sorted(sites, key=lambda s: (s[0], s[3], s[4], s[5], s[1])):
        n_sites += 1
        caller = key_to_id.get((cfile, cname, cstart))
        if caller is None:
            no_caller += 1
            continue
        tg = targets.get((skey, field))
        if not tg:
            no_target += 1
            continue
        if len(tg) > max_targets:
            too_many += 1
            pairs_skipped.add((skey, field))
            continue
        linked_sites += 1
        for callee, (_rank, fname, via) in sorted(tg.items()):
            k = (caller, callee)
            e = edges_acc.get(k)
            if e is None:
                edges_acc[k] = {"caller": caller, "callee": callee, "callee_name": fname,
                                "kind": "indirect", "confidence": "unconfirmed", "file": cfile,
                                "line": line, "count": 1, "via": dict(via), "source": "initializer-scan"}
            else:
                e["count"] += 1  # sites are visited in line order, so line/via stay the first site's
    edges = sorted(edges_acc.values(), key=lambda e: (e["caller"], e["callee_name"], e["callee"]))
    fan = sorted((len(v) for v in targets.values()), reverse=True)
    stats = {
        "assignments": assigns_total,
        "assignments_unresolved": assigns_unresolved,
        "struct_fields_with_targets": len(targets),
        "call_sites": n_sites,
        "call_sites_caller_not_a_symbol": no_caller,
        "call_sites_no_known_target": no_target,
        "call_sites_skipped_fanout": too_many,
        "struct_fields_skipped_fanout": len(pairs_skipped),
        "call_sites_linked": linked_sites,
        "max_targets": max_targets,
        "largest_fanouts": fan[:5],
        "edges": len(edges),
    }
    return edges, stats


def load_scans(build: Path, src: Path, cache: Path) -> tuple[list[dict], list[str]]:
    extract_tu.enable_indirect()
    entries = json.loads((build / "compile_commands.json").read_text())
    scans, missing = [], []
    s = str(src)
    for e in entries:
        main = os.path.normpath(os.path.join(e["directory"], e["file"]))
        if not main.startswith(s + "/") or not main.endswith(".c"):
            continue
        rel = main[len(s) + 1:]
        p = cache / extract_tu.cache_name(rel, extract_tu.clang_args(e))
        if p.exists():
            scans.append(json.loads(p.read_text())["indirect"])
        else:
            missing.append(rel)
    return scans, missing


def add_to_calls(calls: dict, edges: list[dict], stats: dict, provenance: str) -> dict:
    """Replace any earlier indirect edges in a calls document with these (idempotent)."""
    kept = [e for e in calls["edges"] if e["kind"] != "indirect"]
    allx = kept + edges
    allx.sort(key=lambda e: (e["caller"], e["callee_name"], e["callee"] or "", e["kind"]))
    calls["edges"] = allx
    calls["generated_by"]["indirect"] = {
        "task": "T8", "tool": TOOL, "scan_version": extract_tu.EXTRACTOR_VERSION,
        "provenance": provenance, "stats": stats,
    }
    return calls


def main(build: Path, src: Path, cache: Path, files_tsv: Path, data: Path,
         max_targets: int | None = None, only=None) -> int:
    t0 = time.time()
    max_targets = MAX_TARGETS if max_targets is None else max_targets
    scans, missing = load_scans(build, src, cache)
    print(f"{len(scans)} TU scans in cache, {len(missing)} missing")
    if missing:
        print("  missing:", *missing[:10])
    sdoc = json.loads((data / "symbols.json").read_text())
    units = read_units(files_tsv)
    edges, stats = build_indirect(scans, sdoc["symbols"], units, max_targets)
    stats["tu_missing_from_cache"] = len(missing)
    calls_path = data / "calls.json"
    calls = json.loads(calls_path.read_text())
    b = calls["build"]
    prov = PROVENANCE.format(arch=b["arch"], config=b["config"], max_targets=max_targets)
    add_to_calls(calls, edges, stats, prov)
    tmp = calls_path.with_suffix(".tmp")
    tmp.write_text(json.dumps(calls, separators=(",", ":")) + "\n")
    tmp.rename(calls_path)
    for k, v in stats.items():
        print(f"  {k}: {v}")
    print(f"wrote {len(edges)} indirect edges into {calls_path} ({time.time() - t0:.0f}s)")
    return 0
