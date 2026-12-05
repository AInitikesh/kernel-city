#!/usr/bin/env python3
"""T18 verification of the real data against the kernel at the pin.

    python3 pipeline/T18/verify.py [--data data] [--repo KERNEL_REPO] [--map System.map]
                                   [--files-tsv data/build/arm64-defconfig/files.tsv]
                                   [--sample 300] [--callees 40] [--seed 18] [--json out.json]

1. System.map (the arm64 defconfig vmlinux): which functions in symbols.json the
   linker kept, by linkage (exported, global, static, inline), for files built into
   vmlinux; and how many of the map's text symbols name a function in the data.
2. Call sites vs the source: for a seeded sample of direct edges, the call-site
   line (read with `git cat-file` at the pin) must contain the callee's name; for
   indirect edges, the table initializer named in `via` must contain `.field` and
   the callee name, and the call site must use `field`.
3. Callers vs `git grep`: for a seeded sample of callees, every `name(` hit in a
   built file inside a function the data knows is compared with the data's call
   sites for that callee (both directions).

Everything is read from git objects at the pinned commit. Prints a report and
exits 1 if a hard check fails (exported functions missing from __ksymtab_, or
more than 2% of sampled direct call-site lines with no call on them).
"""
from __future__ import annotations

import argparse
import bisect
import json
import random
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

COMMIT = "28a23309c8e40d651faf4cc3cc9b71458a11b987"
ROOT = Path(__file__).resolve().parents[2]


class Git:
    def __init__(self, repo: str):
        self.repo = repo
        self.p = subprocess.Popen(["git", "-C", repo, "cat-file", "--batch"], stdin=subprocess.PIPE,
                                  stdout=subprocess.PIPE)
        self.cache: dict[str, list[str]] = {}

    def lines(self, path: str) -> list[str]:
        if path in self.cache:
            return self.cache[path]
        self.p.stdin.write(f"{COMMIT}:{path}\n".encode())
        self.p.stdin.flush()
        head = self.p.stdout.readline().split()
        if len(head) < 3 or head[1] == b"missing":
            out: list[str] = []
        else:
            n = int(head[2])
            data = self.p.stdout.read(n)
            self.p.stdout.read(1)
            out = data.decode("utf-8", "replace").split("\n")
        if len(self.cache) > 2000:
            self.cache.clear()
        self.cache[path] = out
        return out

    def grep(self, pattern: str) -> list[tuple[str, int, str]]:
        r = subprocess.run(["git", "-C", self.repo, "grep", "-n", "-P", pattern, COMMIT, "--", "*.c", "*.h"],
                           capture_output=True, text=True, errors="replace")
        hits = []
        for line in r.stdout.splitlines():
            _, path, ln, text = line.split(":", 3)
            hits.append((path, int(ln), text))
        return hits


def read_map(path: Path) -> tuple[dict[str, str], set[str]]:
    text: dict[str, str] = {}
    ksymtab: set[str] = set()
    for line in path.read_text().splitlines():
        parts = line.split()
        if len(parts) != 3:
            continue
        _a, typ, name = parts
        if name.startswith("__ksymtab_"):
            ksymtab.add(name[len("__ksymtab_"):])
        elif typ in "TtWw":
            text.setdefault(name, typ)
    return text, ksymtab


def read_status(files_tsv: Path) -> dict[str, str]:
    st = {}
    for line in files_tsv.read_text().splitlines():
        if line.startswith("#"):
            continue
        parts = line.split("\t")
        if len(parts) >= 2:
            st[parts[0]] = parts[1]
    return st


def pct(a: int, b: int) -> str:
    return f"{100.0 * a / b:.2f}%" if b else "n/a"


def check_system_map(symbols: list[dict], status: dict[str, str], text: dict[str, str], ksymtab: set[str]) -> dict:
    builtin = [s for s in symbols if status.get(s["file"]) == "builtin" and s["file"].endswith(".c")]
    groups = {
        "exported": [s for s in builtin if s.get("exported")],
        "global (not static)": [s for s in builtin if not s.get("static")],
        "static, not inline": [s for s in builtin if s.get("static") and not s.get("inline")],
        "static inline": [s for s in builtin if s.get("static") and s.get("inline")],
    }
    out = {}
    for k, ss in groups.items():
        hit = sum(1 for s in ss if s["name"] in text)
        out[k] = {"functions": len(ss), "in_system_map": hit, "missing_examples": [s["id"] for s in ss if s["name"] not in text][:5]}
    exp = groups["exported"]
    out["exported with __ksymtab_"] = {"functions": len(exp), "in_system_map": sum(1 for s in exp if s["name"] in ksymtab),
                                        "missing_examples": [s["id"] for s in exp if s["name"] not in ksymtab][:5]}
    names = {s["name"] for s in symbols}
    glob_text = [n for n, t in text.items() if t in "TW"]
    out["map global text symbols naming a data function"] = {"functions": len(glob_text),
                                                              "in_system_map": sum(1 for n in glob_text if n in names),
                                                              "missing_examples": sorted(n for n in glob_text if n not in names)[:5]}
    return out


CALL_RE = "(?<![A-Za-z0-9_]){}(?![A-Za-z0-9_])"


def check_sites(edges: list[dict], git: Git, rng: random.Random, n: int) -> dict:
    direct = [e for e in edges if e["kind"] == "direct" and e["callee"]]
    unresolved = [e for e in edges if e["kind"] == "direct" and not e["callee"]]
    indirect = [e for e in edges if e["kind"] == "indirect"]
    res = {}
    for label, pool in (("direct, resolved", direct), ("direct, callee unresolved", unresolved)):
        sample = rng.sample(pool, min(n, len(pool)))
        ok, macro, bad = 0, 0, []
        for e in sample:
            lines = git.lines(e["file"])
            text = lines[e["line"] - 1] if 0 < e["line"] <= len(lines) else ""
            if re.search(CALL_RE.format(re.escape(e["callee_name"])), text):
                ok += 1
            elif re.search(r"[A-Za-z_][A-Za-z0-9_]*\s*\(", text):
                macro += 1  # the call comes from a macro used on this line (libclang reports the expansion site)
            else:
                bad.append(f"{e['file']}:{e['line']} {e['callee_name']}: {text.strip()[:80]}")
        res[label] = {"sampled": len(sample), "line_names_callee": ok, "line_has_other_call_macro": macro,
                      "line_has_no_call": len(bad), "examples_not": bad[:5]}
    sample = rng.sample(indirect, min(n, len(indirect)))
    init_ok, init_named, site_ok, bad = 0, 0, 0, []
    for e in sample:
        v = e["via"]
        tl = git.lines(v["table_file"]) if v.get("table_file") else []
        start = v.get("table_line") or 0
        # The initializer: from the table's line to its closing "};" (capped), must hold ".field = callee".
        body = []
        for i in range(max(0, start - 1), min(len(tl), start + 400)):
            body.append(tl[i])
            if tl[i].startswith("};"):
                break
        blob = "\n".join(body)
        if re.search(r"(\.|->)\s*" + re.escape(v["field"]) + r"\s*=\s*&?\s*" + re.escape(e["callee_name"]) + r"(?![A-Za-z0-9_])", blob):
            init_ok += 1
        elif re.search(CALL_RE.format(re.escape(e["callee_name"])), blob):
            init_named += 1  # named there, the field is set by a macro (e.g. SET_SYSTEM_SLEEP_PM_OPS)
        else:
            bad.append(f"{v.get('table_file')}:{start} .{v['field']} = {e['callee_name']} (table {v.get('table')})")
        lines = git.lines(e["file"])
        text = lines[e["line"] - 1] if 0 < e["line"] <= len(lines) else ""
        if re.search(CALL_RE.format(re.escape(v["field"])), text):
            site_ok += 1
    res["indirect (T8)"] = {"sampled": len(sample), "initializer_has_field_eq_callee": init_ok,
                            "initializer_names_callee_via_macro": init_named,
                            "call_site_uses_field": site_ok, "examples_not": bad[:5]}
    return res


def check_callers(symbols: list[dict], edges: list[dict], status: dict[str, str], git: Git,
                  rng: random.Random, n: int) -> dict:
    by_id = {s["id"]: s for s in symbols}
    by_file: dict[str, list[dict]] = defaultdict(list)
    for s in symbols:
        by_file[s["file"]].append(s)
    starts = {}
    for f, ss in by_file.items():
        ss.sort(key=lambda s: s["start_line"])
        starts[f] = [s["start_line"] for s in ss]
    names = defaultdict(int)
    for s in symbols:
        names[s["name"]] += 1
    sites: dict[str, set[tuple[str, int]]] = defaultdict(set)
    for e in edges:
        if e["kind"] == "direct" and e["callee"]:
            sites[e["callee"]].add((e["file"], e["line"]))

    def enclosing(path: str, line: int) -> dict | None:
        ss = by_file.get(path)
        if not ss:
            return None
        i = bisect.bisect_right(starts[path], line) - 1
        while i >= 0:
            if ss[i]["end_line"] >= line:
                return ss[i]
            i -= 1
            if i < 0 or ss[i]["end_line"] < line - 10000:
                break
        return None

    # Callees with a unique name (so a grep hit means this function), in built .c files, with 1..60 callers.
    callers: dict[str, set[str]] = defaultdict(set)
    for e in edges:
        if e["kind"] == "direct" and e["callee"]:
            callers[e["callee"]].add(e["caller"])
    pool = [s for s in symbols if names[s["name"]] == 1 and status.get(s["file"]) == "builtin"
            and 1 <= len(sites.get(s["id"], ())) <= 60]
    sample = rng.sample(pool, min(n, len(pool)))
    tot_d = tot_d_in_g = tot_g = tot_g_in_d = 0
    c_d = c_d_in_g = c_g = c_g_in_d = 0
    caller_misses: list[str] = []
    misses: list[str] = []
    extras: list[str] = []
    for s in sample:
        d = sites[s["id"]]
        hits = git.grep(r"(?<![A-Za-z0-9_])" + re.escape(s["name"]) + r"\s*\(")
        g = set()
        gc: set[str] = set()
        for path, ln, text in hits:
            if path == s["file"] and s["start_line"] <= ln <= s["end_line"] and ln == s["start_line"]:
                continue
            st = status.get(path)
            if path.endswith(".c") and st not in ("builtin", "module"):
                continue  # not built in this config
            fn = enclosing(path, ln)
            if fn is None or (fn["id"] == s["id"] and ln <= fn["start_line"] + 3):
                continue  # declarations, prototypes, the definition's own header lines
            stripped = text.strip()
            if stripped.startswith(("*", "//", "/*", "#define")):
                continue
            g.add((path, ln))
            gc.add(fn["id"])
        dc = callers[s["id"]]
        c_d += len(dc); c_d_in_g += len(dc & gc); c_g += len(gc); c_g_in_d += len(gc & dc)
        caller_misses += [f"{c} calls {s['name']} (grep) but the data has no such caller" for c in sorted(gc - dc)][:2]
        tot_d += len(d)
        tot_d_in_g += len(d & g)
        tot_g += len(g)
        tot_g_in_d += len(g & d)
        misses += [f"{p}:{ln} calls {s['name']} (grep) but no edge" for p, ln in sorted(g - d)][:2]
        extras += [f"{p}:{ln} edge to {s['name']} not found by grep" for p, ln in sorted(d - g)][:2]
    return {"callees_sampled": len(sample),
            "data_callers": c_d, "data_callers_found_by_grep": c_d_in_g, "grep_callers": c_g, "grep_callers_in_data": c_g_in_d,
            "grep_caller_not_in_data_examples": caller_misses[:8],
            "data_sites": tot_d, "data_sites_found_by_grep": tot_d_in_g,
            "grep_sites": tot_g, "grep_sites_in_data": tot_g_in_d, "grep_not_in_data_examples": misses[:8],
            "data_not_in_grep_examples": extras[:8]}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", default=str(ROOT / "data"))
    ap.add_argument("--repo", default="/home/nbhad/claude/kernel-src-28a2330")
    ap.add_argument("--map", default="/home/nbhad/claude/kernel-build/arm64-defconfig/System.map")
    ap.add_argument("--files-tsv", default=None)
    ap.add_argument("--sample", type=int, default=300)
    ap.add_argument("--callees", type=int, default=40)
    ap.add_argument("--seed", type=int, default=18)
    ap.add_argument("--json", default=None)
    a = ap.parse_args(argv)
    data = Path(a.data)
    files_tsv = Path(a.files_tsv) if a.files_tsv else next((data / "build").glob("*/files.tsv"))
    symbols = json.loads((data / "symbols.json").read_text())["symbols"]
    edges = json.loads((data / "calls.json").read_text())["edges"]
    status = read_status(files_tsv)
    text, ksymtab = read_map(Path(a.map))
    git = Git(a.repo)
    rng = random.Random(a.seed)

    report = {"system_map": check_system_map(symbols, status, text, ksymtab),
              "call_sites": check_sites(edges, git, rng, a.sample),
              "callers_vs_git_grep": check_callers(symbols, edges, status, git, rng, a.callees)}

    print(f"T18 verification at {COMMIT[:12]}: {len(symbols)} symbols, {len(edges)} edges")
    print(f"\n1. System.map ({a.map})")
    for k, r in report["system_map"].items():
        print(f"   {k:48s} {r['in_system_map']:>6}/{r['functions']:<6} {pct(r['in_system_map'], r['functions']):>8}"
              + (f"   not: {r['missing_examples'][:3]}" if r["missing_examples"] else ""))
    print(f"\n2. Call-site lines at the pin (seed {a.seed})")
    for k, r in report["call_sites"].items():
        if "line_names_callee" in r:
            print(f"   {k:30s} {r['line_names_callee']}/{r['sampled']} lines name the callee ({pct(r['line_names_callee'], r['sampled'])}), "
                  f"{r['line_has_other_call_macro']} via a macro on the line, {r['line_has_no_call']} with no call")
        else:
            print(f"   {k:30s} {r['initializer_has_field_eq_callee']}/{r['sampled']} initializers have .field = callee "
                  f"({pct(r['initializer_has_field_eq_callee'], r['sampled'])}), "
                  f"{r['initializer_names_callee_via_macro']} name it through a macro; "
                  f"{r['call_site_uses_field']}/{r['sampled']} call sites use the field")
        for ex in r["examples_not"][:3]:
            print(f"      not: {ex}")
    c = report["callers_vs_git_grep"]
    print(f"\n3. Callers vs git grep ({c['callees_sampled']} callees with unique names in built files)")
    print(f"   data callers found by grep:     {c['data_callers_found_by_grep']}/{c['data_callers']} ({pct(c['data_callers_found_by_grep'], c['data_callers'])})")
    print(f"   grep callers in the data:       {c['grep_callers_in_data']}/{c['grep_callers']} ({pct(c['grep_callers_in_data'], c['grep_callers'])})")
    for ex in c["grep_caller_not_in_data_examples"][:5]:
        print(f"      {ex}")
    print(f"   data call sites found by grep:  {c['data_sites_found_by_grep']}/{c['data_sites']} ({pct(c['data_sites_found_by_grep'], c['data_sites'])})")
    print(f"   grep call sites in the data:    {c['grep_sites_in_data']}/{c['grep_sites']} ({pct(c['grep_sites_in_data'], c['grep_sites'])})")
    for ex in c["grep_not_in_data_examples"][:5]:
        print(f"      {ex}")
    for ex in c["data_not_in_grep_examples"][:5]:
        print(f"      {ex}")
    if a.json:
        Path(a.json).write_text(json.dumps(report, indent=1) + "\n")

    sm = report["system_map"]["exported with __ksymtab_"]
    d = report["call_sites"]["direct, resolved"]
    # Hard: every exported builtin function is in __ksymtab_, and at most 2% of sampled direct
    # edges sit on a line with no call at all (named or through a macro).
    hard_ok = sm["in_system_map"] == sm["functions"] and d["line_has_no_call"] <= 0.02 * d["sampled"]
    print("\nhard checks:", "pass" if hard_ok else "FAIL")
    return 0 if hard_ok else 1


if __name__ == "__main__":
    sys.exit(main())
