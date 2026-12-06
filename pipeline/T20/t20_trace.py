"""T20 helpers: pure functions over the captured files (no containers, no QEMU).

- convert_text / convert_file: the kernel's own function_graph `trace` text
  (options funcgraph-abstime, funcgraph-proc, funcgraph-tail) -> the
  `trace-cmd report` line format T13's parse_trace.py reads. Nothing is
  reordered, merged or invented: one function_graph line in, one line out.
- kmsg_to_dmesg: /dev/kmsg records -> dmesg-style "[    1.234567] text" lines.
- fnset_diff: how the trace build's text symbols and .config differ from T2's defconfig build.
- observed_calls / finish_overlay: caller -> callee pairs seen in the trace,
  matched against calls.json (direct, indirect confirmed by this trace, trace-only).
- make_cut: the committed cut (see its docstring).
"""
from __future__ import annotations

import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

INITCALL_RE = re.compile(r"\] (calling  \S+ @ \d+|initcall \S+ returned -?\d+ after \d+ usecs)")

# "  12.345678 |   0)  swapper-1    |               |  start_kernel() {"
KLINE_RE = re.compile(
    r"^\s*(?P<sec>\d+)\.(?P<usec>\d{6}) \|\s+(?P<cpu>\d+)\)\s(?P<proc>.*?)\s\|\s(?P<rest>.*)$")
PROC_RE = re.compile(r"^\s*(?P<comm>.*)-(?P<pid>\d+)\s*$")
LOST_RE = re.compile(r"CPU:\s*(\d+) \[LOST (\d+) EVENTS\]")


def convert_line(line: str):
    """One kernel trace line -> (kind, report line or None).

    kind: funcgraph | irq | other. irq markers (==========> / <==========) and
    comments are dropped (counted by the caller); LOST lines pass through.
    """
    lost = LOST_RE.search(line)
    if lost:
        return "lost", f"CPU:{lost.group(1)} [LOST {lost.group(2)} EVENTS]"
    m = KLINE_RE.match(line)
    if not m:
        return "other", None
    pm = PROC_RE.match(m.group("proc"))
    if not pm:
        return "other", None
    rest = m.group("rest")
    if "==========>" in rest or "<==========" in rest:
        return "irq", None
    if "|" not in rest:
        return "other", None
    dur, body = rest.split("|", 1)
    stripped = body.strip()
    if stripped.startswith("/*"):
        return "comment", None
    event = "funcgraph_exit" if stripped.startswith("}") else "funcgraph_entry"
    comm = pm.group("comm").strip() or "<...>"
    out = (f"{comm}-{pm.group('pid')} [{int(m.group('cpu')):03d}] {m.group('sec')}.{m.group('usec')}: "
           f"{event}: {dur.strip():>12} |{body.rstrip()}")
    return "funcgraph", out


def convert_text(lines, write) -> dict:
    st = Counter()
    switch = 0
    for line in lines:
        line = line.rstrip("\n")
        if line.startswith(" ------------------------------------------"):
            switch += 1
            continue
        kind, out = convert_line(line)
        st[kind] += 1
        if out is not None:
            write(out + "\n")
    return {"funcgraph": st["funcgraph"], "irq_markers": st["irq"], "comments": st["comment"],
            "lost_lines": st["lost"], "switch_markers": switch // 2, "other": st["other"]}


def convert_file(src: Path, dst: Path) -> dict:
    with open(src, errors="replace") as f, open(dst, "w") as o:
        o.write(f"# Captured: function_graph boot trace of 7.4-rc5 (28a23309c8e4) under QEMU, converted from\n"
                f"# the kernel's tracefs 'trace' text by pipeline/T20/t20_trace.py ({src.name}).\n")
        st = convert_text(f, o.write)
    head = header_info(src)
    st.update(head)
    return st


def header_info(src: Path) -> dict:
    """entries-in-buffer/entries-written from the trace header."""
    with open(src, errors="replace") as f:
        for i, line in enumerate(f):
            m = re.search(r"entries-in-buffer/entries-written:\s*(\d+)/(\d+)", line)
            if m:
                return {"entries_in_buffer": int(m.group(1)), "entries_written": int(m.group(2))}
            if i > 40:
                break
    return {}


def kmsg_to_dmesg(text: str) -> str:
    out = []
    for line in text.splitlines():
        if not line or line.startswith(" "):
            continue  # dictionary continuation lines (" SUBSYSTEM=...")
        head, _, msg = line.partition(";")
        f = head.split(",")
        if len(f) < 3 or not f[2].isdigit():
            continue
        us = int(f[2])
        out.append(f"[{us // 1_000_000:5d}.{us % 1_000_000:06d}] {msg}")
    return "\n".join(out) + "\n"


# ---------------------------------------------------------------- fnset diff
def read_config(path: Path) -> dict[str, str]:
    res = {}
    for line in path.read_text().splitlines():
        m = re.match(r"^(CONFIG_\w+)=(.*)$", line)
        if m:
            res[m.group(1)] = m.group(2)
        m = re.match(r"^# (CONFIG_\w+) is not set$", line)
        if m:
            res[m.group(1)] = "n"
    return res


def text_symbols(system_map: Path) -> set[str]:
    out = set()
    for line in system_map.read_text().splitlines():
        p = line.split()
        if len(p) == 3 and p[1] in "tTwW":
            out.add(p[2])
    return out


TRACE_GLUE = ("__bpf_trace_", "trace_event_raw_event_", "trace_raw_output_", "perf_trace_", "__traceiter_",
              "__probestub_", "trace_event_get_offsets_", "__trace_", "trace_")
VENEER = "__CortexA53843419_"


def categorize(names, data_names: set[str] | None) -> dict:
    """Bucket text symbols: erratum veneers, tracepoint glue, names T7 knows
    (functions in the defconfig data that this build emitted out of line), and the rest."""
    cats = {"erratum_veneer": 0, "tracepoint_glue": 0, "in_defconfig_symbols_json": 0, "other": 0}
    examples: dict[str, list[str]] = {k: [] for k in cats}
    for n in names:
        if n.startswith(VENEER):
            k = "erratum_veneer"
        elif data_names is not None and n in data_names:
            k = "in_defconfig_symbols_json"
        elif n.startswith(TRACE_GLUE):
            k = "tracepoint_glue"
        else:
            k = "other"
        cats[k] += 1
        if len(examples[k]) < 40:
            examples[k].append(n)
    return {"counts": cats, "examples": examples}


def fnset_diff(base: Path, trace: Path, data_names: set[str] | None = None) -> dict:
    bc, tc = read_config(base / ".config"), read_config(trace / ".config")
    changed = {k: [bc.get(k, "absent"), tc.get(k, "absent")]
               for k in sorted(set(bc) | set(tc)) if bc.get(k, "n") != tc.get(k, "n")}
    bs, ts = text_symbols(base / "System.map"), text_symbols(trace / "System.map")
    only_t, only_b = sorted(ts - bs), sorted(bs - ts)
    return {
        "base_build": str(base), "trace_build": str(trace),
        "config_changed": changed,
        "summary": {"base_text": len(bs), "trace_text": len(ts), "common": len(bs & ts),
                    "only_trace": len(only_t), "only_base": len(only_b)},
        "only_trace_categories": categorize(only_t, data_names),
        "only_base_categories": categorize(only_b, data_names),
        "only_trace": only_t, "only_base": only_b,
    }


# ------------------------------------------------------------ observed calls
def observed_calls(events: list[dict]):
    """(caller symbol, callee symbol) for each entry/leaf event with a resolved
    enclosing frame. The stack is kept per task exactly as T13's parser does it
    (pid; pid 0 per CPU) and by depth, so a call whose parent frame was not in
    the trace (entered before tracing started) has no caller."""
    stacks: dict[tuple, list[tuple[int, str | None]]] = defaultdict(list)
    pairs: Counter = Counter()
    for ev in events:
        key = (ev.get("pid", 0), ev["cpu"] if ev.get("pid", 0) == 0 else -1)
        st = stacks[key]
        d = ev["depth"]
        if ev["kind"] == "exit":
            while st and st[-1][0] >= d:
                st.pop()
            continue
        while st and st[-1][0] >= d:
            st.pop()
        parent = st[-1][1] if st and st[-1][0] == d - 1 else None
        if parent and ev.get("symbol"):
            pairs[(parent, ev["symbol"])] += 1
        if ev["kind"] == "entry":
            st.append((d, ev.get("symbol")))
    return pairs


def classify_pairs(pairs: Counter, calls_doc: dict) -> dict:
    direct, indirect = set(), {}
    for e in calls_doc["edges"]:
        if not e.get("callee"):
            continue
        k = (e["caller"], e["callee"])
        if e["kind"] == "direct":
            direct.add(k)
        else:
            indirect[k] = e
    res = {"direct": [], "indirect": [], "trace_only": []}
    for k, n in pairs.items():
        if k in direct:
            res["direct"].append((k, n))
        elif k in indirect:
            res["indirect"].append((k, n, indirect[k]))
        else:
            res["trace_only"].append((k, n))
    return res


def finish_overlay(full: Path, capture: dict, rundir: Path, calls_path: Path, symbols_path: Path,
                   fnset_path: Path, selection: dict | None = None, report: Path | None = None) -> dict:
    """Add the capture description to T13's overlay and compute import stats."""
    doc = json.loads(full.read_text())
    events = doc["events"]
    s = doc["generated_by"]["stats"]
    conv = json.loads((rundir / "convert-stats.json").read_text()) if (rundir / "convert-stats.json").exists() else {}
    fnset = json.loads(fnset_path.read_text()) if fnset_path.exists() else None
    only_trace = set(fnset["only_trace"]) if fnset else set()
    unresolved = Counter(e["name"] for e in events if not e.get("symbol") and e["kind"] != "exit")
    unres_only_trace = sum(n for name, n in unresolved.items() if name in only_trace)
    pairs = observed_calls(events)
    cls = classify_pairs(pairs, json.loads(calls_path.read_text())) if calls_path.exists() else None
    confirmed = []
    if cls:
        for (caller, callee), n, e in sorted(cls["indirect"], key=lambda x: (-x[1], x[0])):
            confirmed.append({"caller": caller, "callee": callee, "observed": n, "file": e["file"],
                              "line": e["line"], "via": e.get("via"), "confidence_in_calls_json": e["confidence"]})
    first = next((e for e in events if e["kind"] != "exit"), None)
    last = next((e for e in reversed(events) if e["kind"] != "exit"), None)
    calls_events = sum(1 for e in events if e["kind"] != "exit")
    resolved_calls = sum(1 for e in events if e["kind"] != "exit" and e.get("symbol"))
    summary = {
        "events": len(events), "call_events": calls_events,
        "resolved_events": s["resolved"], "resolved_call_events": resolved_calls,
        "resolved_pct": round(100 * s["resolved"] / max(1, len(events)), 2),
        "unique_functions": len({e["name"] for e in events}),
        "unique_resolved_symbols": len({e["symbol"] for e in events if e.get("symbol")}),
        "unresolved_unique_names": len(unresolved),
        "unresolved_call_events_trace_build_only": unres_only_trace,
        "observed_pairs": len(pairs),
        "pairs_direct": len(cls["direct"]) if cls else None,
        "pairs_indirect_in_calls_json": len(cls["indirect"]) if cls else None,
        "pairs_indirect_unconfirmed_now_confirmed": sum(1 for c in confirmed if c["confidence_in_calls_json"] == "unconfirmed"),
        "pairs_trace_only": len(cls["trace_only"]) if cls else None,
        "first_call": first and {k: first.get(k) for k in ("name", "symbol", "pid", "cpu", "t_us")},
        "last_call": last and {k: last.get(k) for k in ("name", "symbol", "pid", "cpu", "t_us")},
        "pids": len(s["pids"]), "cpus": s["cpus"],
        "lost_events": s["lost_events"], "unmatched_exits": s["unmatched_exits"], "open_at_end": s["open_at_end"],
        "first_ts_us": first_ts_us(report) if report else None,
    }
    doc["generated_by"]["provenance"] = provenance(capture, conv, summary, selection)
    doc["generated_by"]["capture"] = {
        "task": "T20", "tool": "pipeline/T20/boottrace.py",
        "kernel_build": "arm64 defconfig + pipeline/T20/trace.config (CONFIG_FTRACE, CONFIG_FUNCTION_TRACER, "
                        "CONFIG_FUNCTION_GRAPH_TRACER), LLVM=1, target Image",
        "qemu": f"-M {capture['machine']} -cpu {capture['cpu']} -smp {capture['smp']} -m {capture['mem_mb']} (TCG)",
        "cmdline": capture["cmdline"],
        "starts": "core_initcall init_graph_trace() registers the function_graph tracer named by ftrace=; "
                  "nothing before that point is in the trace (see provenance)",
        "ends": "PID 1 (/init from the initramfs) writes 0 to tracing_on as its first action",
        "selection": selection,
        "convert": conv,
        "import": summary,
    }
    full.write_text(json.dumps(doc, indent=1) + "\n")
    stats = {"summary": summary, "confirmed_indirect": confirmed,
             "trace_only_top": [{"caller": k[0], "callee": k[1], "observed": n}
                                for k, n in sorted(cls["trace_only"], key=lambda x: -x[1])[:200]] if cls else [],
             "unresolved_top": unresolved.most_common(200)}
    return stats


def first_ts_us(report: Path) -> float | None:
    """Trace-clock time (us) of the earliest function_graph line of a report:
    T13's parser counts t_us from it, so t_us + first_ts_us is the boot clock."""
    PT = _t13()
    best = None
    with open(report, errors="replace") as f:
        for line in f:
            m = PT.LINE_RE.match(line)
            if m and m.group("event").startswith("funcgraph_"):
                ts = PT._ts_ns(m.group("sec"), m.group("frac"))
                best = ts if best is None else min(best, ts)
    return None if best is None else best / 1000


def ring_buffer_stats(rundir: Path) -> dict:
    """Sum the per-CPU ring buffer stats files the init dumped."""
    tot = Counter()
    cpus = 0
    for f in sorted(rundir.glob("per_cpu_cpu*_stats")):
        txt = f.read_text()
        if not txt.strip():
            continue
        cpus += 1
        for line in txt.splitlines():
            k, _, v = line.partition(":")
            if k.strip() in ("entries", "overrun", "commit overrun", "dropped events", "bytes"):
                tot[k.strip()] += int(v)
    return {"cpus": cpus, **dict(tot)}


def provenance(capture: dict, conv: dict, summary: dict, selection: dict | None = None) -> str:
    rb = conv.get("ring_buffer") or {}
    lost = ""
    if rb:
        lost = (f" Ring buffer: {rb.get('entries')} entries on {rb.get('cpus')} CPUs, overrun {rb.get('overrun')}, "
                f"dropped {rb.get('dropped events')} (buffer {capture.get('cmdline', '').split('trace_buf_size=')[-1].split()[0]} per CPU, not full).")
    sel = ""
    if selection:
        sel = (f" THIS FILE IS A SELECTION of the capture: {selection.get('filter')}. "
               "The selection is exact (no line inside it is dropped); the full capture is analysed in "
               "pipeline/T20 (make boot-trace-T20).")
    return ("Captured: real function_graph trace of the pinned kernel (7.4-rc5, 28a23309c8e4) booting under QEMU "
            f"{capture['machine']}/{capture['cpu']} x{capture['smp']} (TCG), arm64 defconfig plus FTRACE/FUNCTION_TRACER/"
            "FUNCTION_GRAPH_TRACER, LLVM=1. Kernel command line: " + capture["cmdline"] + ". "
            "Starts when the function_graph tracer is registered (core_initcall init_graph_trace); "
            "start_kernel, setup_arch, the scheduler/IRQ/timer setup, smp_init and the early initcalls ran before "
            "that and are NOT in this trace (see the initcall_debug log for their order). "
            "Ends when PID 1 stops tracing. Parsed by pipeline/T13/parse_trace.py after pipeline/T20/t20_trace.py "
            "converted the tracefs text to trace-cmd report lines; symbols resolved by name against data/symbols.json "
            "(arm64 defconfig, which lacks the tracing code itself)." + lost + sel)


# ---------------------------------------------------------------------- cut
def subtrees(events: list[dict]):
    """Yield (start, end) index ranges of complete call subtrees: an entry and
    everything up to its matching exit (same task, same depth), or a leaf."""
    open_: dict[tuple, list[tuple[int, int]]] = defaultdict(list)
    for i, ev in enumerate(events):
        key = (ev.get("pid", 0), ev["cpu"] if ev.get("pid", 0) == 0 else -1)
        if ev["kind"] == "leaf":
            yield (i, i + 1, key)
        elif ev["kind"] == "entry":
            open_[key].append((i, ev["depth"]))
        else:
            st = open_[key]
            while st and st[-1][1] > ev["depth"]:
                st.pop()
            if st and st[-1][1] == ev["depth"]:
                j, _ = st.pop()
                yield (j, i + 1, key)


def cut_from_candidates(cands: list[list[dict]], base_doc: dict, out: Path, max_events: int = 4000) -> dict:
    """The committed cut, from the full-capture candidates of CutCollector
    (complete maximal subtrees, every event in the fixture slice): the largest
    first up to max_events, then written in time order. t_us counts from the
    first kept event. Event fields follow T13's parser (name = symbol name)."""
    chosen, total = [], 0
    for c in cands:
        if total + len(c) > max_events:
            continue
        chosen.append(c)
        total += len(c)
    chosen.sort(key=lambda c: c[0]["t_ns"])
    t0 = chosen[0][0]["t_ns"] if chosen else 0
    events = []
    for c in chosen:
        for e in c:
            ev = {"t_us": round((e["t_ns"] - t0) / 1000, 3), "cpu": e["cpu"], "pid": e["pid"], "depth": e["depth"],
                  "kind": e["kind"], "name": e["name"], "symbol": e["symbol"]}
            if e.get("duration_us") is not None and e["kind"] != "entry":
                ev["duration_us"] = e["duration_us"]
            events.append(ev)
    roots = [c[0]["name"] for c in chosen]
    gb = dict(base_doc["generated_by"])
    gb["provenance"] = (
        f"CUT of a captured trace: {len(chosen)} complete call subtrees ({len(events)} events) of the real QEMU boot "
        f"capture, chosen from all 13.8M calls because every function in them (and no interrupt) is in the fixture "
        f"slice, so this file is reference-clean without data/. Within a subtree nothing is dropped; everything "
        f"between subtrees is omitted, so this is NOT the boot order (see data/trace-boot-qemu-virt.json, "
        f"make boot-trace-T20). t_us counts from the first kept event. Capture provenance: "
        + base_doc["generated_by"]["provenance"].split(" THIS FILE IS A SELECTION")[0])
    gb["cut"] = {"task": "T20", "from": "the full capture (traces/boot-qemu-virt/boot.report.txt)",
                 "subtrees": len(chosen), "events": len(events), "roots": roots,
                 "rule": "complete maximal subtrees whose every event resolves to a fixtures/samples/symbols.sample.json "
                         f"symbol; the largest first, at most {max_events} events in all, written in time order"}
    gb["stats"] = {"events": len(events), "resolved": len(events), "unresolved": 0,
                   "pids": sorted({e["pid"] for e in events}), "cpus": sorted({e["cpu"] for e in events})}
    gb.pop("capture", None)
    cut = {k: base_doc[k] for k in ("contract", "schema_version", "kernel")}
    cut.update({"generated_by": gb, "overlay": "trace",
                "trace": {"name": "boot-qemu-virt-cut", "source": "boot.report.txt (QEMU virt boot capture)",
                          "tracer": "function_graph", "synthetic": False},
                "events": events})
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(cut, indent=1) + "\n")
    return {"subtrees": len(chosen), "events": len(events), "roots": roots[:30]}


def make_cut(full: Path, out: Path, fixture_symbols: Path, max_events: int = 4000) -> dict:
    return make_cut_multi([full], out, fixture_symbols, max_events)


def make_cut_multi(srcs: list[Path], out: Path, fixture_symbols: Path, max_events: int = 4000) -> dict:
    """The committed cut: complete call subtrees of the real capture in which
    EVERY event is resolved to a symbol that exists in the fixture slice
    (fixtures/samples/symbols.sample.json), so it is reference-clean in a
    checkout without data/. Subtrees are taken from the imported overlays
    (srcs: overview and focus files, all selections of the same capture), the
    same subtree found in two files counts once, the largest are kept up to
    max_events, and they are written in time order. Events are copied
    unchanged (time, cpu, pid, depth, names); everything between the kept
    subtrees is omitted, which the provenance says.
    """
    fx = {s["id"] for s in json.loads(fixture_symbols.read_text())["symbols"]}
    docs = [json.loads(p.read_text()) for p in srcs]
    cands = []
    for di, doc in enumerate(docs):
        events = doc["events"]
        ok = [bool(e.get("symbol")) and e["symbol"] in fx for e in events]
        for a, b, key in subtrees(events):
            idx = [i for i in range(a, b) if task_key(events[i].get("pid", 0), events[i]["cpu"]) == key]
            if len(idx) >= 3 and all(ok[i] for i in idx):
                cands.append((len(idx), di, a, idx))
    cands.sort(key=lambda c: (-c[0], c[1], c[2]))
    chosen, used, seen_ev, total = [], set(), set(), 0

    for n, di, a, idx in cands:
        evs = docs[di]["events"]
        # absolute identity of an event across files: its timestamp relative to each
        # file's own start differs, so use (pid, cpu, name, kind, depth, duration, order)
        if any((di, i) in used for i in idx):
            continue
        sig = tuple((evs[i].get("pid", 0), evs[i]["cpu"], evs[i]["name"], evs[i]["kind"], evs[i].get("duration_us"))
                    for i in idx)
        if sig in seen_ev or total + n > max_events:
            continue
        seen_ev.add(sig)
        chosen.append((di, a, idx))
        used.update((di, i) for i in idx)
        total += n
    # time order: each overlay's t_us is relative to its own first event, so
    # order by the absolute time recorded by T13 (t0 is the file's first
    # timestamp); files of one capture share the trace clock via first_ts.
    def abs_us(di, i):
        first = docs[di]["generated_by"].get("capture", {}).get("import", {}).get("first_ts_us") or 0
        return first + docs[di]["events"][i]["t_us"]

    chosen.sort(key=lambda c: abs_us(c[0], c[2][0]))
    base = docs[0]
    t_min = min((abs_us(di, idx[0]) for di, _, idx in chosen), default=0)
    cut_events = []
    for di, _, idx in chosen:
        for i in idx:
            e = dict(docs[di]["events"][i])
            e["t_us"] = round(abs_us(di, i) - t_min, 3)
            cut_events.append(e)
    roots = [docs[di]["events"][a]["name"] for di, a, _ in chosen]
    files = sorted({str(srcs[di].name) for di, _, _ in chosen})
    cut = dict(base)
    gb = dict(base["generated_by"])
    gb["provenance"] = (
        f"CUT of a captured trace: {len(chosen)} complete call subtrees ({len(cut_events)} events) taken from the "
        f"imported selections {', '.join(files)} of the real QEMU boot capture, chosen because every function in "
        f"them is in the fixture slice (so this file is reference-clean without data/). Events are unchanged except "
        f"t_us, which counts from the first kept event; everything between the subtrees is omitted, so this is NOT "
        f"the boot order. Full capture and its selections: make boot-trace-T20. Capture provenance: "
        + base["generated_by"]["provenance"].split(" THIS FILE IS A SELECTION")[0])
    gb["cut"] = {"task": "T20", "from": files, "subtrees": len(chosen), "events": len(cut_events), "roots": roots,
                 "rule": "complete subtrees whose every event resolves to a fixtures/samples/symbols.sample.json "
                         f"symbol; largest first, duplicates across files once, at most {max_events} events, time order"}
    st = dict(gb.get("stats", {}))
    st.update({"events": len(cut_events), "resolved": len(cut_events), "unresolved": 0,
               "unresolved_names": [], "ambiguous_names": [],
               "pids": sorted({e.get("pid", 0) for e in cut_events}),
               "cpus": sorted({e["cpu"] for e in cut_events})})
    gb["stats"] = st
    gb.pop("capture", None)
    cut["generated_by"] = gb
    cut["trace"] = dict(base["trace"], name="boot-qemu-virt-cut", source=", ".join(files))
    cut["events"] = cut_events
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(cut, indent=1) + "\n")
    return {"subtrees": len(chosen), "events": len(cut_events), "roots": roots[:20], "files": files}


# ------------------------------------------------- report-level streaming
def _t13():
    p = str(Path(__file__).resolve().parents[1] / "T13")
    if p not in sys.path:
        sys.path.insert(0, p)
    import parse_trace
    return parse_trace


def line_info(line: str):
    """(pid, cpu, depth, is_exit, name) of a converted report line, or None."""
    PT = _t13()
    m = PT.LINE_RE.match(line)
    if not m or m.group("event") not in ("funcgraph_entry", "funcgraph_exit"):
        return None
    rest = m.group("rest")
    if "|" not in rest:
        return None
    body = rest.split("|", 1)[1]
    s = body.lstrip(" ")
    depth = max(0, (len(body) - len(s) - PT.INDENT_BASE) // PT.INDENT_STEP)
    is_exit = s.startswith("}")
    name = None if is_exit else s.split("(", 1)[0]
    return int(m.group("pid")), int(m.group("cpu")), depth, is_exit, name


def task_key(pid: int, cpu: int):
    return (pid, cpu if pid == 0 else -1)


def filter_report(src: Path, dst: Path, rule) -> dict:
    """Copy report lines for which rule(pid, cpu, depth) is true (comments and LOST lines kept)."""
    kept = dropped = 0
    with open(src, errors="replace") as f, open(dst, "w") as o:
        for line in f:
            info = line_info(line)
            if info is None:
                o.write(line)
                continue
            if rule(info[0], info[1], info[2]):
                o.write(line)
                kept += 1
            else:
                dropped += 1
    return {"kept_lines": kept, "dropped_lines": dropped}


def extract_subtree(src: Path, dst: Path, root: str, occurrence: int = 1) -> dict | None:
    """Copy the complete call subtree of the occurrence-th call of `root`
    (entry ... matching exit on the same task), with every line of that task
    in between (all depths, interrupts included). Other tasks' lines are left out."""
    PT = _t13()
    seen = 0
    key = depth0 = None
    n = 0
    with open(src, errors="replace") as f, open(dst, "w") as o:
        o.write(f"# Captured: complete subtree of {root} (call #{occurrence}) from {src.name}; "
                f"other tasks' lines omitted.\n")
        for line in f:
            info = line_info(line)
            if info is None:
                continue
            pid, cpu, depth, is_exit, name = info
            if key is None:
                if not is_exit and name and PT.base_name(name) == root:
                    seen += 1
                    if seen == occurrence:
                        key, depth0 = task_key(pid, cpu), depth
                        o.write(line)
                        n += 1
                        if line.rstrip().endswith(";"):
                            break  # a leaf: nothing below it
                continue
            if task_key(pid, cpu) != key:
                continue
            o.write(line)
            n += 1
            if is_exit and depth == depth0:
                break
    if key is None:
        dst.unlink()
        return None
    return {"root": root, "occurrence": occurrence, "pid": key[0], "lines": n, "root_depth": depth0}


class CutCollector:
    """Complete, maximal call subtrees of the full capture in which every event
    resolves to a symbol in `allowed` (the fixture slice). Fed one event at a
    time per task; keeps the `keep` largest. A subtree is complete when its
    root's exit is in the trace; an interrupt or any call outside the slice
    inside it disqualifies it (its own qualifying children then count)."""

    def __init__(self, allowed: set[str], keep: int = 400, min_events: int = 3):
        self.allowed, self.keep, self.min = allowed, keep, min_events
        self.frames: dict[tuple, list[dict]] = defaultdict(list)
        self.cands: list[tuple[int, int, list[dict]]] = []
        self.seq = 0

    def _emit(self, evs: list[dict]):
        if len(evs) >= self.min:
            self.seq += 1
            self.cands.append((len(evs), self.seq, evs))
            if len(self.cands) > 4 * self.keep:
                self.cands.sort(key=lambda c: (-c[0], c[1]))
                del self.cands[self.keep:]

    @staticmethod
    def _flat(items):
        out = []
        for it in items:
            if isinstance(it, list):
                out.extend(it)
            else:
                out.append(it)
        return out

    def _finalize(self, key, frame: dict, complete: bool):
        st = self.frames[key]
        parent = st[-1] if st else None
        if frame["ok"] and complete:
            sub = self._flat(frame["items"])
            if parent is not None and parent["ok"]:
                parent["items"].append(sub)
            else:
                self._emit(sub)
        else:
            for it in frame["items"]:
                if isinstance(it, list):
                    self._emit(it)
            if parent is not None and parent["ok"]:
                parent["ok"] = False
                for it in parent["items"]:
                    if isinstance(it, list):
                        self._emit(it)
                parent["items"] = [it for it in parent["items"] if not isinstance(it, list)]

    def _bad_parent(self, key):
        st = self.frames[key]
        if st and st[-1]["ok"]:
            p = st[-1]
            p["ok"] = False
            for it in p["items"]:
                if isinstance(it, list):
                    self._emit(it)
            p["items"] = []

    def event(self, key, ev: dict):
        st = self.frames[key]
        d = ev["depth"]
        while st and st[-1]["depth"] > d or (st and st[-1]["depth"] == d and ev["kind"] != "exit"):
            self._finalize(key, st.pop(), False)
        ok = bool(ev.get("symbol")) and ev["symbol"] in self.allowed
        if ev["kind"] == "exit":
            if st and st[-1]["depth"] == d:
                f = st.pop()
                if f["ok"]:
                    f["items"].append(ev)
                self._finalize(key, f, True)
            return
        if ev["kind"] == "leaf":
            if ok and st and st[-1]["ok"]:
                st[-1]["items"].append([ev])
            elif not ok:
                self._bad_parent(key)
            return
        if not ok:
            self._bad_parent(key)
        st.append({"depth": d, "ok": ok, "items": [ev] if ok else []})

    def result(self) -> list[list[dict]]:
        self.cands.sort(key=lambda c: (-c[0], c[1]))
        return [c[2] for c in self.cands[: self.keep]]


def analyze_full(report: Path, symbols_doc: dict, calls_doc: dict | None, chunk: int = 200_000,
                 allowed: set[str] | None = None) -> dict:
    """Every call in the full capture: resolution (T13's Resolver) and caller->callee
    pairs from the per-task depth stacks, in one streaming pass."""
    PT = _t13()
    res = PT.Resolver(symbols_doc, calls_doc)
    stacks: dict[tuple, list[tuple[int, str | None]]] = defaultdict(list)
    pairs: Counter = Counter()
    unresolved: Counter = Counter()
    st = {"calls": 0, "resolved": 0}
    tasks: set = set()
    ends: dict = {}
    cut = CutCollector(allowed) if allowed else None
    by_id = res.by_id

    def feed(lines):
        for r in PT.parse_lines("".join(lines)):
            key = task_key(r.pid, r.cpu)
            stack = stacks[key]
            closed = None
            while stack and stack[-1][0] >= r.depth:
                closed = stack.pop()
            if r.kind == "exit":
                if cut is not None and closed is not None and closed[0] == r.depth:
                    sym = closed[1]
                    cut.event(key, {"t_ns": r.ts_ns, "cpu": r.cpu, "pid": r.pid, "depth": r.depth, "kind": "exit",
                                    "name": by_id[sym]["name"] if sym else (r.name or ""), "symbol": sym,
                                    "duration_us": r.duration_us})
                continue
            parent = stack[-1][1] if stack and stack[-1][0] == r.depth - 1 else None
            sym = res.resolve(r.name, parent)
            st["calls"] += 1
            tasks.add(key)
            if sym:
                st["resolved"] += 1
                if parent:
                    pairs[(parent, sym)] += 1
            else:
                unresolved[r.name] += 1
            rec = {"name": r.name, "symbol": sym, "pid": r.pid, "cpu": r.cpu, "ts_ns": r.ts_ns}
            ends.setdefault("first", rec)
            ends["last"] = rec
            if cut is not None:
                ev = {"t_ns": r.ts_ns, "cpu": r.cpu, "pid": r.pid, "depth": r.depth, "kind": r.kind,
                      "name": by_id[sym]["name"] if sym else r.name, "symbol": sym}
                if r.kind == "leaf" and r.duration_us is not None:
                    ev["duration_us"] = r.duration_us
                cut.event(key, ev)
            if r.kind == "entry":
                stack.append((r.depth, sym))

    buf: list[str] = []
    with open(report, errors="replace") as f:
        for line in f:
            buf.append(line)
            if len(buf) >= chunk:
                feed(buf)
                buf = []
    feed(buf)
    cls = classify_pairs(pairs, calls_doc) if calls_doc else None
    return {"calls": st["calls"], "resolved": st["resolved"], "tasks": len(tasks),
            "resolution": dict(res.counts), "unresolved": unresolved, "ambiguous": res.ambiguous_names,
            "pairs": pairs, "classes": cls, "first": ends.get("first"), "last": ends.get("last"),
            "cut_candidates": cut.result() if cut else []}
