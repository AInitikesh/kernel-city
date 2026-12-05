#!/usr/bin/env python3
"""T14: execution-context and locks overlay (contract "overlay", kind "context").

    python3 pipeline/T14/context_scan.py build \
        --src /home/nbhad/claude/kernel-build/src-28a2330 \
        --symbols data/symbols.json --calls data/calls.json \
        --out data/context.json [--subset-out data/overlay/context.json]

No libclang. Functions and their line ranges come from T7's symbols.json; the
call graph comes from T7's calls.json (direct, resolved edges only). Each
function body is read from the source tree, comments, strings, character
literals and preprocessor lines are blanked, and the body is tokenised.

Per function the scan records:
- **sleep markers** called in the body (might_sleep, cond_resched, msleep,
  mutex_lock, down_write, wait_event*, ...; see SLEEP_MARKERS / SLEEP_LOCKS);
- **lock primitives** taken (spin_lock*, raw_spin_lock*, read/write_lock*,
  xa_lock*, rcu_read_lock*, preempt_disable, local_irq_*, mutexes, rwsems,
  guard()/scoped_guard(), trylocks), with the lock expression text;
- **atomic regions**: textual spans between an atomic acquire (spinlock, rwlock,
  RCU read side, preempt/irq/bh off, atomic guard) and its matching release;
- for every call site: the callee name, whether it sits in an atomic region,
  and whether it is *unconditional* (brace depth 1 of the body, no earlier
  return/goto).

Context rules (hints, not proofs):
- A function **must sleep** if a sleep marker or a call to a must-sleep
  function is unconditional and outside atomic regions. Fixpoint over direct
  edges.
- A function **may sleep** if it has a sleep marker outside its own atomic
  regions, or calls a must-sleep function from outside them. Inherited
  evidence carries `via` = the callee and `line` = the call site.
  Propagation stops at "may": a callee that only *may* sleep does not make its
  callers may_sleep (otherwise the whole graph saturates).
- A function is **atomic** if some caller calls it from inside an atomic
  region. Evidence: `marker` = the primitive held, `via` = the caller,
  `line` = the callee's own start line (lines always refer to the function's
  own file). One hop only.
- **mixed** = both. **unknown** = neither; emitted only when it takes locks.
"""
from __future__ import annotations

import argparse
import bisect
import json
import re
import sys
import time
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path

try:
    import orjson

    def _loads(b: bytes):
        return orjson.loads(b)
except ImportError:  # pragma: no cover
    def _loads(b: bytes):
        return json.loads(b)

ROOT = Path(__file__).resolve().parents[2]
PIN = "28a23309c8e40d651faf4cc3cc9b71458a11b987"
TOOL = "pipeline/T14/context_scan.py"
SCANNER_VERSION = "t14-1"

# Caps per function, to keep the document small.
MAX_DIRECT = 8
MAX_VIA = 3
MAX_CALLERS = 3
MAX_LOCKS = 16

# --------------------------------------------------------------------------
# Primitive tables
# --------------------------------------------------------------------------

def _atomic_lock_table() -> dict[str, str]:
    """acquire -> release for spinning locks (no sleeping allowed while held)."""
    t: dict[str, str] = {}
    sfx = {"": "", "_irq": "_irq", "_irqsave": "_irqrestore", "_bh": "_bh",
           "_nested": "", "_irqsave_nested": "_irqrestore", "_nest_lock": ""}
    for base in ("spin", "raw_spin", "read", "write"):
        for a, r in sfx.items():
            t[f"{base}_lock{a}"] = f"{base}_unlock{r}"
    for a, r in {"": "", "_irq": "_irq", "_irqsave": "_irqrestore", "_bh": "_bh"}.items():
        t[f"xa_lock{a}"] = f"xa_unlock{r}"
        t[f"write_seqlock{a}"] = f"write_sequnlock{r}"
        t[f"read_seqlock_excl{a}"] = f"read_sequnlock_excl{r}"
    t.update({
        "bit_spin_lock": "bit_spin_unlock",
        "rcu_read_lock": "rcu_read_unlock",
        "rcu_read_lock_bh": "rcu_read_unlock_bh",
        "rcu_read_lock_sched": "rcu_read_unlock_sched",
        "preempt_disable": "preempt_enable",
        "preempt_disable_notrace": "preempt_enable_notrace",
        "local_irq_disable": "local_irq_enable",
        "local_irq_save": "local_irq_restore",
        "local_bh_disable": "local_bh_enable",
        "get_cpu": "put_cpu",
    })
    return t


ATOMIC_ACQUIRE = _atomic_lock_table()
# Some releases have alternative spellings.
RELEASE_ALIASES = {"preempt_enable_no_resched": "preempt_enable",
                   "sched_preempt_enable_no_resched": "preempt_enable"}
ATOMIC_RELEASE = set(ATOMIC_ACQUIRE.values()) | set(RELEASE_ALIASES)
# Acquires that take no lock argument (or whose argument is not a lock).
NO_LOCK_ARG = {"rcu_read_lock", "rcu_read_lock_bh", "rcu_read_lock_sched", "preempt_disable",
               "preempt_disable_notrace", "local_irq_disable", "local_irq_save", "local_bh_disable",
               "get_cpu"}

# Sleeping locks: a sleep marker *and* a lock.
SLEEP_LOCKS = {
    "mutex_lock", "mutex_lock_nested", "mutex_lock_interruptible", "mutex_lock_killable", "mutex_lock_io",
    "mutex_lock_interruptible_nested", "mutex_lock_killable_nested",
    "down", "down_interruptible", "down_killable", "down_timeout",
    "down_read", "down_write", "down_read_killable", "down_write_killable", "down_read_interruptible",
    "down_read_nested", "down_write_nested",
    "percpu_down_read", "percpu_down_write", "rt_mutex_lock",
    "mmap_read_lock", "mmap_write_lock", "mmap_read_lock_killable", "mmap_write_lock_killable",
    "inode_lock", "inode_lock_shared", "inode_lock_nested",
    "filemap_invalidate_lock", "filemap_invalidate_lock_shared",
    "folio_lock", "lock_page", "lock_buffer",
}
# Trylocks: recorded as locks, give no context.
TRY_LOCKS = {
    "spin_trylock", "spin_trylock_irq", "spin_trylock_irqsave", "spin_trylock_bh",
    "raw_spin_trylock", "raw_spin_trylock_irqsave", "read_trylock", "write_trylock",
    "mutex_trylock", "down_trylock", "down_read_trylock", "down_write_trylock",
    "mmap_read_trylock", "folio_trylock", "trylock_page", "trylock_buffer", "inode_trylock",
}
SLEEP_MARKERS = {
    "might_sleep", "might_fault", "cond_resched",
    "msleep", "msleep_interruptible", "ssleep", "usleep_range",
    "schedule", "schedule_timeout", "schedule_timeout_interruptible", "schedule_timeout_uninterruptible",
    "schedule_timeout_killable", "schedule_timeout_idle", "io_schedule", "io_schedule_timeout",
    "wait_for_completion", "wait_for_completion_interruptible", "wait_for_completion_killable",
    "wait_for_completion_timeout", "wait_for_completion_io", "wait_for_completion_io_timeout",
    "wait_for_completion_interruptible_timeout", "wait_for_completion_killable_timeout",
    "synchronize_rcu", "synchronize_srcu", "synchronize_rcu_expedited", "rcu_barrier",
    "flush_work", "flush_delayed_work", "flush_workqueue", "drain_workqueue",
    "cancel_work_sync", "cancel_delayed_work_sync",
    "wait_on_bit", "wait_on_bit_io", "wait_on_buffer", "folio_wait_locked", "folio_wait_writeback",
    "kthread_stop",
}
SLEEP_PREFIXES = ("wait_event",)  # wait_event, wait_event_interruptible, ... (all block)

ATOMIC_GUARD_PREFIX = ("spinlock", "raw_spinlock", "read_lock", "write_lock")
ATOMIC_GUARD_EXACT = {"rcu", "preempt", "preempt_notrace", "irq", "irqsave"}
SLEEP_GUARD_PREFIX = ("mutex", "rwsem")


def is_sleep_marker(name: str) -> bool:
    return name in SLEEP_MARKERS or name in SLEEP_LOCKS or name.startswith(SLEEP_PREFIXES)


def guard_kind(gtype: str) -> str | None:
    """'atomic', 'sleep', 'lock' (neither) for a guard() type."""
    if "try" in gtype:
        return "lock"
    if gtype in ATOMIC_GUARD_EXACT or gtype.startswith(ATOMIC_GUARD_PREFIX):
        return "atomic"
    if gtype.startswith(SLEEP_GUARD_PREFIX):
        return "sleep"
    return "lock"

# --------------------------------------------------------------------------
# Source blanking and tokenising
# --------------------------------------------------------------------------

_LEX = re.compile(r'//[^\n]*|/\*.*?\*/|"(?:\\.|[^"\\\n])*"|\'(?:\\.|[^\'\\\n])*\'', re.S)


def blank(text: str) -> str:
    """Blank comments, string/char literals and preprocessor lines; keep offsets and newlines."""
    def rep(m: re.Match) -> str:
        s = m.group(0)
        if s.startswith('"') or s.startswith("'"):
            return s[0] + re.sub(r"[^\n]", " ", s[1:-1]) + s[-1] if len(s) >= 2 else s
        return re.sub(r"[^\n]", " ", s)
    out = _LEX.sub(rep, text)
    lines = out.split("\n")
    cont = False
    for i, ln in enumerate(lines):
        if cont or ln.lstrip().startswith("#"):
            cont = ln.rstrip().endswith("\\")
            lines[i] = " " * len(ln)
    return "\n".join(lines)


JUMPS = {"return", "goto", "break", "continue"}
_TOK = re.compile(r"[A-Za-z_]\w*|[(){};,]")


@dataclass
class Site:
    name: str
    line: int
    atomic: str | None      # primitive of the innermost atomic region held, or None
    top: bool               # unconditional: depth 1, no earlier return/goto


@dataclass
class Lock:
    primitive: str
    line: int
    lock: str | None
    kind: str               # atomic | sleep | lock


@dataclass
class FnScan:
    sites: list[Site] = field(default_factory=list)
    locks: list[Lock] = field(default_factory=list)


def _match_paren(s: str, i: int) -> int:
    """Index of the ')' matching s[i] == '(' (or len(s))."""
    d = 0
    for j in range(i, len(s)):
        c = s[j]
        if c == "(":
            d += 1
        elif c == ")":
            d -= 1
            if d == 0:
                return j
    return len(s)


def _args(s: str, open_i: int) -> list[str]:
    close = _match_paren(s, open_i)
    inner = s[open_i + 1:close]
    out, d, cur = [], 0, []
    for c in inner:
        if c in "([{":
            d += 1
        elif c in ")]}":
            d -= 1
        if c == "," and d == 0:
            out.append("".join(cur)); cur = []
        else:
            cur.append(c)
    out.append("".join(cur))
    return [" ".join(a.split()) for a in out]


def _is_member(s: str, off: int) -> bool:
    """True if the identifier at off follows '.' or '->' (a call through a struct member)."""
    j = off - 1
    while j >= 0 and s[j] in " \t\n":
        j -= 1
    return j >= 0 and (s[j] == "." or (s[j] == ">" and j > 0 and s[j - 1] == "-"))


def scan_body(text: str, first_line: int) -> FnScan:
    """Scan one function's blanked source text. first_line = line number of text[0]."""
    res = FnScan()
    body = text.find("{")
    if body < 0:
        return res
    nl = [0] + [m.end() for m in re.finditer("\n", text)]
    def line_of(off: int) -> int:
        return first_line + bisect.bisect_right(nl, off) - 1

    toks = [(m.group(0), m.start()) for m in _TOK.finditer(text, body)]
    depth = 0
    exited = False                   # a return/goto was seen
    # held atomic regions: [acquire, release, lock_expr, release_depth or None, release_on_semicolon_depth]
    held: list[list] = []
    pending_scoped: list | None = None   # scoped_guard entry waiting for its statement
    # A block whose last statement is a jump (`spin_unlock(&l); continue;`) does not
    # fall through, so the regions held when it opened are restored when it closes.
    snapshots: list[list] = []
    stmt_start, stmt_kw, last_jump = True, "", False
    # if/else: the else branch starts from the state at its `if`; after the
    # whole statement the regions of both branches are held (union).
    if_state: dict[int, list] = {}
    pending_else: list[tuple[int, list]] = []

    def stmt_end(d: int, k: int) -> None:
        nonlocal held, pending_else
        if not pending_else or (k + 1 < n and toks[k + 1][0] == "else"):
            return
        keep = []
        for pd, then_state in pending_else:
            if pd == d:
                held = held + [h for h in then_state if h not in held]
            else:
                keep.append((pd, then_state))
        pending_else = keep
    n = len(toks)
    k = 0
    prev_dead = False                # the previous token ended a branch that jumps away
    while k < n:
        t, off = toks[k]
        dead = False
        if stmt_start and t not in "{};,()" and t != "else":
            stmt_kw, stmt_start = t, False
        if t == "{":
            depth += 1
            snapshots.append(list(held))
            stmt_start, last_jump = True, False
            if pending_scoped is not None:
                pending_scoped[3] = depth - 1   # release when depth returns to this
                pending_scoped = None
        elif t == "}":
            depth -= 1
            snap = snapshots.pop() if snapshots else held
            if last_jump:
                held, dead = snap, True
            held = [h for h in held if h[3] is None or depth > h[3]]
            stmt_start, last_jump = True, False
            if depth <= 0:
                break
            stmt_end(depth, k)
        elif t == ";":
            last_jump = dead = stmt_kw in JUMPS
            stmt_start = True
            if pending_scoped is not None:       # one-statement scoped_guard
                held = [h for h in held if h is not pending_scoped]
                pending_scoped = None
            stmt_end(depth, k)
        elif t == "if":
            if_state[depth] = list(held)
        elif t == "else":
            pending_else.append((depth, [] if prev_dead else held))
            held = list(if_state.get(depth, held))
        elif t in ("return", "goto"):
            exited = True
        elif k + 1 < n and toks[k + 1][0] == "(" and not _is_member(text, off):
            line = line_of(off)
            paren = toks[k + 1][1]
            atomic_now = held[-1][0] if held else None
            if t in ("guard", "scoped_guard"):
                gargs = _args(text, paren)
                gtype = gargs[0] if gargs else ""
                gk = guard_kind(gtype)
                prim = f"{t}({gtype})"
                if t == "guard":
                    close = _match_paren(text, paren)
                    m = re.match(r"\s*\(", text[close + 1:])
                    expr = _args(text, close + 1 + m.end() - 1)[0] if m else None
                else:
                    expr = gargs[1] if len(gargs) > 1 else None
                res.locks.append(Lock(prim, line, expr or None, gk or "lock"))
                if gk == "sleep":
                    res.sites.append(Site(prim, line, atomic_now, depth == 1 and not exited))
                if gk == "atomic":
                    entry = [prim, None, expr, depth if t == "guard" else None]
                    held.append(entry)
                    if t == "scoped_guard":
                        pending_scoped = entry
                # skip past the guard's argument list(s)
                close = _match_paren(text, paren)
                while k < n and toks[k][1] <= close:
                    k += 1
                prev_dead = False
                continue
            if t in ATOMIC_ACQUIRE:
                a = _args(text, paren)
                expr = None if t in NO_LOCK_ARG else (a[-1] if t == "bit_spin_lock" else a[0]) or None
                res.locks.append(Lock(t, line, expr, "atomic"))
                held.append([t, ATOMIC_ACQUIRE[t], expr, None])
            elif t in ATOMIC_RELEASE:
                rel = RELEASE_ALIASES.get(t, t)
                a = _args(text, paren)
                expr = a[-1] if t == "bit_spin_unlock" else (a[0] if a else None)
                idx = None
                for j in range(len(held) - 1, -1, -1):
                    if held[j][1] == rel and (held[j][2] is None or held[j][2] == expr):
                        idx = j; break
                if idx is None:
                    for j in range(len(held) - 1, -1, -1):
                        if held[j][1] == rel:
                            idx = j; break
                if idx is not None:
                    del held[idx]
            elif t in SLEEP_LOCKS or t in TRY_LOCKS:
                a = _args(text, paren)
                res.locks.append(Lock(t, line, a[0] or None, "sleep" if t in SLEEP_LOCKS else "lock"))
            if t not in ATOMIC_ACQUIRE and t not in ATOMIC_RELEASE:
                res.sites.append(Site(t, line, atomic_now, depth == 1 and not exited))
        prev_dead = dead
        k += 1
    return res

# --------------------------------------------------------------------------
# Whole-kernel analysis
# --------------------------------------------------------------------------

def scan_all(src: Path, symbols: list[dict], log=print) -> dict[str, FnScan]:
    by_file: dict[str, list[dict]] = defaultdict(list)
    for s in symbols:
        by_file[s["file"]].append(s)
    out: dict[str, FnScan] = {}
    missing = 0
    for i, (f, syms) in enumerate(sorted(by_file.items())):
        p = src / f
        try:
            text = blank(p.read_text(errors="replace"))
        except FileNotFoundError:
            missing += 1
            continue
        lines = text.split("\n")
        for s in syms:
            seg = "\n".join(lines[s["start_line"] - 1: s["end_line"]])
            out[s["id"]] = scan_body(seg, s["start_line"])
        if i and i % 2000 == 0:
            log(f"  scanned {i}/{len(by_file)} files")
    if missing:
        log(f"  {missing} files missing under {src}")
    return out


@dataclass
class Result:
    entries: list[dict]
    stats: dict


def analyse(symbols: list[dict], edges: list[dict], scans: dict[str, FnScan]) -> Result:
    sym_by_id = {s["id"]: s for s in symbols}
    # caller -> callee_name -> (callee id, first edge line)
    out_edges: dict[str, dict[str, tuple[str, int]]] = defaultdict(dict)
    for e in edges:
        if e.get("kind", "direct") != "direct" or not e.get("callee") or e["caller"] not in sym_by_id:
            continue
        if e["callee"] not in sym_by_id:
            continue
        out_edges[e["caller"]].setdefault(e["callee_name"], (e["callee"], e["line"]))

    # Resolved call sites per caller: (callee id, line, atomic, top)
    call_sites: dict[str, list[tuple[str, int, str | None, bool]]] = {}
    for cid, names in out_edges.items():
        sc = scans.get(cid)
        seen: set[str] = set()
        lst = []
        if sc:
            for st in sc.sites:
                hit = names.get(st.name)
                if hit:
                    lst.append((hit[0], st.line, st.atomic, st.top))
                    seen.add(st.name)
        for nm, (callee, line) in names.items():   # macro-expanded calls not spelled in the body
            if nm not in seen:
                lst.append((callee, line, None, False))
        call_sites[cid] = lst

    # Direct markers (outside own atomic regions)
    direct: dict[str, list[dict]] = {}
    must: dict[str, str] = {}          # id -> root marker
    ignored_in_atomic = 0
    for sid, sc in scans.items():
        ev = []
        for st in sc.sites:
            if not is_sleep_marker(st.name) and not st.name.startswith(("guard(", "scoped_guard(")):
                continue
            if st.atomic:
                ignored_in_atomic += 1
                continue
            ev.append({"marker": st.name, "line": st.line})
            if st.top and sid not in must:
                must[sid] = st.name
        s = sym_by_id.get(sid)
        if not ev and s and (s["name"] in SLEEP_MARKERS or s["name"] in SLEEP_LOCKS):
            # The definition of a sleep primitive itself (e.g. schedule): it sleeps by definition.
            ev.append({"marker": s["name"], "line": s["start_line"]})
            must.setdefault(sid, s["name"])
        if ev:
            direct[sid] = ev

    # must-sleep fixpoint (unconditional, unlocked call to a must-sleep callee)
    rev: dict[str, list[tuple[str, bool]]] = defaultdict(list)
    for cid, lst in call_sites.items():
        for callee, _line, atomic, top in lst:
            if not atomic:
                rev[callee].append((cid, top))
    frontier = list(must)
    while frontier:
        nxt = []
        for callee in frontier:
            for caller, top in rev.get(callee, ()):
                if top and caller not in must:
                    must[caller] = must[callee]
                    nxt.append(caller)
        frontier = nxt

    # Inherited may_sleep, and atomic-by-caller
    direct_lines = {sid: {e["line"] for e in ev} for sid, ev in direct.items()}
    inherited: dict[str, list[dict]] = defaultdict(list)
    atomic_ev: dict[str, list[dict]] = defaultdict(list)
    atomic_callers: Counter = Counter()
    for cid, lst in sorted(call_sites.items()):
        seen_via: set[str] = set()
        seen_callee: set[str] = set()
        for callee, line, atomic, _top in sorted(lst, key=lambda x: x[1]):
            if atomic:
                if callee not in seen_callee and callee != cid:
                    seen_callee.add(callee)
                    atomic_callers[callee] += 1
                    if len(atomic_ev[callee]) < MAX_CALLERS:
                        atomic_ev[callee].append({"marker": atomic, "line": sym_by_id[callee]["start_line"], "via": cid})
            elif callee in must and callee != cid and callee not in seen_via:
                seen_via.add(callee)
                if line not in direct_lines.get(cid, ()):   # already a direct marker on this line
                    inherited[cid].append({"marker": must[callee], "line": line, "via": callee})

    entries = []
    ctx_count: Counter = Counter()
    for sid in sorted(set(direct) | set(inherited) | set(atomic_ev) | {k for k, v in scans.items() if v.locks}):
        if sid not in sym_by_id:
            continue
        sleeps = direct.get(sid, [])[:MAX_DIRECT] + sorted(inherited.get(sid, []), key=lambda e: e["line"])[:MAX_VIA]
        at = atomic_ev.get(sid, [])
        ctx = "mixed" if sleeps and at else "may_sleep" if sleeps else "atomic" if at else "unknown"
        ctx_count[ctx] += 1
        ent: dict = {"id": sid, "context": ctx, "evidence": sleeps + at}
        sc = scans.get(sid)
        if sc and sc.locks:
            locks = []
            for lk in sc.locks[:MAX_LOCKS]:
                d = {"primitive": lk.primitive, "line": lk.line}
                if lk.lock:
                    d["lock"] = lk.lock
                locks.append(d)
            ent["locks"] = locks
        entries.append(ent)
    stats = {
        "functions": len(symbols),
        "functions_scanned": len(scans),
        "entries": len(entries),
        "context": dict(sorted(ctx_count.items())),
        "direct_sleepers": len(direct),
        "must_sleep": len(must),
        "inherited_only": len(set(inherited) - set(direct)),
        "called_under_atomic_lock": len(atomic_ev),
        "with_locks": sum(1 for v in scans.values() if v.locks),
        "markers_ignored_inside_own_atomic_region": ignored_in_atomic,
    }
    return Result(entries, stats)


PROVENANCE = (
    "Text scan of each function body (line ranges from T7's symbols.json) in the source tree at the pinned "
    "commit, with comments, strings and preprocessor lines blanked; call graph from T7's calls.json (direct, "
    "resolved edges). may_sleep: a sleep marker (might_sleep, cond_resched, msleep, schedule*, wait_event*, "
    "wait_for_completion*, mutex/rwsem/semaphore locks, ...) in the body outside its own atomic regions, or a call "
    "from outside them to a function that sleeps unconditionally (evidence.via = that callee, line = call site); "
    "only unconditional sleepers propagate. atomic: called by some function from inside a textual spinlock / "
    "rwlock / RCU / preempt / irq / bh-off region (evidence.via = that caller, line = this function's start line, "
    "one hop). mixed: both. unknown: neither, listed only when it takes locks. Regions are textual (no control "
    "flow); both #if branches are scanned. Hints, not proofs."
)


def make_doc(base: dict, res: Result, provenance: str = PROVENANCE, extra_stats: dict | None = None) -> dict:
    build = dict(base.get("build") or {"arch": "arm64", "config": "defconfig"})
    build["extractor"] = "regex"
    gb = {"task": "T14", "tool": TOOL, "scanner_version": SCANNER_VERSION, "provenance": provenance,
          "inputs": {"symbols": base.get("generated_by", {}).get("tool"),
                     "symbols_extractor": (base.get("build") or {}).get("extractor")},
          "stats": {**res.stats, **(extra_stats or {})}}
    return {"contract": "overlay", "schema_version": "1.0.0", "kernel": base["kernel"],
            "overlay": "context", "generated_by": gb, "build": build, "symbols": res.entries}


def subset(doc: dict, keep_ids: set[str]) -> dict:
    """Restrict a context doc to keep_ids; evidence whose via is outside keep_ids is dropped."""
    out_syms = []
    dropped = 0
    for e in doc["symbols"]:
        if e["id"] not in keep_ids:
            continue
        ev = [x for x in e["evidence"] if "via" not in x or x["via"] in keep_ids]
        dropped += len(e["evidence"]) - len(ev)
        out_syms.append({**e, "evidence": ev})
    gb = dict(doc["generated_by"])
    gb["provenance"] = (gb["provenance"] + f" SUBSET: only the {len(out_syms)} functions that are also in "
                        "fixtures/samples/symbols.sample.json; contexts were computed on the whole kernel, but evidence "
                        "whose via is outside that slice is omitted, so some entries have fewer (or no) evidence items "
                        "than the full data/context.json.")
    gb["stats"] = {**gb.get("stats", {}), "subset_entries": len(out_syms), "subset_evidence_dropped": dropped}
    return {**doc, "generated_by": gb, "symbols": out_syms}


def load(p: Path) -> dict:
    return _loads(p.read_bytes())


def write(doc: dict, out: Path) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, indent=None, separators=(",", ":")) + "\n")


def cmd_build(a) -> int:
    t0 = time.time()
    log = lambda m: print(m, file=sys.stderr, flush=True)
    sd = load(Path(a.symbols))
    if sd["kernel"]["commit"] != PIN:
        log(f"symbols.json is pinned to {sd['kernel']['commit']}, expected {PIN}")
        return 1
    log(f"loaded {len(sd['symbols'])} symbols ({time.time() - t0:.0f}s)")
    cd = load(Path(a.calls))
    log(f"loaded {len(cd['edges'])} edges ({time.time() - t0:.0f}s)")
    scans = scan_all(Path(a.src), sd["symbols"], log)
    log(f"scanned bodies ({time.time() - t0:.0f}s)")
    res = analyse(sd["symbols"], cd["edges"], scans)
    del cd
    doc = make_doc(sd, res)
    write(doc, Path(a.out))
    log(f"wrote {a.out}: {len(res.entries)} entries {res.stats['context']} ({time.time() - t0:.0f}s)")
    if a.subset_out:
        keep = {s["id"] for s in load(Path(a.subset_ids))["symbols"]}
        sub = subset(doc, keep)
        if a.pretty_subset:
            Path(a.subset_out).parent.mkdir(parents=True, exist_ok=True)
            Path(a.subset_out).write_text(json.dumps(sub, indent=1) + "\n")
        else:
            write(sub, Path(a.subset_out))
        log(f"wrote {a.subset_out}: {len(sub['symbols'])} entries")
    return 0


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("build", help="scan and write the context overlay")
    b.add_argument("--src", default="/home/nbhad/claude/kernel-build/src-28a2330")
    b.add_argument("--symbols", default=str(ROOT / "data/symbols.json"))
    b.add_argument("--calls", default=str(ROOT / "data/calls.json"))
    b.add_argument("--out", default=str(ROOT / "data/context.json"))
    b.add_argument("--subset-out", default=None, help="also write a subset restricted to --subset-ids")
    b.add_argument("--subset-ids", default=str(ROOT / "fixtures/samples/symbols.sample.json"))
    b.add_argument("--pretty-subset", action="store_true")
    a = ap.parse_args(argv)
    return cmd_build(a)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
