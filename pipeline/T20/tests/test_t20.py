"""T20 unit tests: no QEMU, no kernel build. The format samples below follow
kernel/trace/trace_functions_graph.c at the pin (print_graph_abs_time,
print_graph_cpu, print_graph_proc, print_graph_duration); the function names
are fixture-slice functions so the parsed result can be checked against
fixtures/samples/symbols.sample.json."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
T20 = HERE.parent
ROOT = T20.parents[1]
sys.path.insert(0, str(T20))
sys.path.insert(0, str(ROOT / "pipeline/T13"))
sys.path.insert(0, str(ROOT / "tools"))

import t20_trace as TT  # noqa: E402
import boottrace as BT  # noqa: E402
import parse_trace as PT  # noqa: E402

FX_SYMBOLS = ROOT / "fixtures/samples/symbols.sample.json"
CUT = ROOT / "data/overlay/trace-boot-qemu-virt-cut.json"

# Kernel tracefs text, options funcgraph-abstime + funcgraph-proc + funcgraph-tail.
KTRACE = """\
# tracer: function_graph
#
# entries-in-buffer/entries-written: 9/9   #P:2
#
#     TIME        CPU  TASK/PID         DURATION                  FUNCTION CALLS
#      |          |     |    |           |   |                     |   |   |   |
    1.234567 |   0)   swapper-1    |               |  ksys_read() {
    1.234568 |   0)   swapper-1    |               |    vfs_read() {
    1.234569 |   0)   swapper-1    |   0.500 us    |      rw_verify_area();
    1.234570 |   0)   swapper-1    |  ==========> |
    1.234571 |   0)   swapper-1    |  <========== |
    1.234580 |   0)   swapper-1    | + 11.250 us   |    } /* vfs_read */
    1.234590 |   0)   swapper-1    | + 23.000 us   |  } /* ksys_read */
 ------------------------------------------
   0)   swapper-1    =>  kworker-12
 ------------------------------------------

    1.300000 |   1)  kworker-12    | $ 1234567 us  |  } /* ksys_read */
"""


def test_convert_matches_t13_format():
    out: list[str] = []
    st = TT.convert_text(KTRACE.splitlines(True), out.append)
    assert st["funcgraph"] == 6 and st["irq_markers"] == 2 and st["switch_markers"] == 1
    raws = PT.parse_lines("".join(out))
    assert [(r.kind, r.name, r.depth) for r in raws] == [
        ("entry", "ksys_read", 0), ("entry", "vfs_read", 1), ("leaf", "rw_verify_area", 2),
        ("exit", "vfs_read", 1), ("exit", "ksys_read", 0), ("exit", "ksys_read", 0)]
    assert raws[0].pid == 1 and raws[0].comm == "swapper" and raws[0].cpu == 0
    assert raws[2].duration_us == 0.5 and raws[3].duration_us == 11.25 and raws[5].duration_us == 1234567
    assert raws[5].pid == 12 and raws[5].cpu == 1
    assert raws[0].ts_ns == 1_234_567_000


def test_convert_lost_passthrough_and_comm_with_dash():
    kind, line = TT.convert_line("CPU:1 [LOST 42 EVENTS]")
    assert kind == "lost" and "[LOST 42 EVENTS]" in line
    kind, line = TT.convert_line("    2.000001 |   1)  kworke-123   |   1.000 us    |  filemap_read();")
    assert kind == "funcgraph"
    r = PT.parse_lines(line)[0]
    assert r.comm == "kworke" and r.pid == 123 and r.name == "filemap_read"
    kind, line = TT.convert_line("    2.000001 |   1)  ksoft-ir-3   |   1.000 us    |  filemap_read();")
    assert PT.parse_lines(line)[0].comm == "ksoft-ir"


def test_header_info(tmp_path):
    p = tmp_path / "trace"
    p.write_text(KTRACE)
    assert TT.header_info(p) == {"entries_in_buffer": 9, "entries_written": 9}


def test_kmsg_to_dmesg_and_initcalls():
    kmsg = ("6,1,0,-;Booting Linux on physical CPU 0x0000000000 [0x411fd070]\n"
            "7,500,1234567,-;calling  ext4_init_fs+0x0/0x1a0 @ 1\n"
            " SUBSYSTEM=foo\n"
            "7,501,1300001,-;initcall ext4_init_fs+0x0/0x1a0 returned 0 after 65 usecs\n")
    d = TT.kmsg_to_dmesg(kmsg)
    lines = d.splitlines()
    assert lines[0] == "[    0.000000] Booting Linux on physical CPU 0x0000000000 [0x411fd070]"
    assert lines[1] == "[    1.234567] calling  ext4_init_fs+0x0/0x1a0 @ 1"
    assert [l for l in lines if TT.INITCALL_RE.search(l)] == lines[1:]


def test_observed_calls_and_classify():
    ev = [
        {"kind": "entry", "depth": 0, "cpu": 0, "pid": 1, "symbol": "a:f", "name": "f"},
        {"kind": "leaf", "depth": 1, "cpu": 0, "pid": 1, "symbol": "a:g", "name": "g"},
        {"kind": "entry", "depth": 0, "cpu": 1, "pid": 2, "symbol": "b:h", "name": "h"},
        {"kind": "leaf", "depth": 1, "cpu": 1, "pid": 2, "symbol": "a:g", "name": "g"},
        {"kind": "leaf", "depth": 1, "cpu": 0, "pid": 1, "symbol": "a:k", "name": "k"},
        {"kind": "exit", "depth": 0, "cpu": 0, "pid": 1, "symbol": "a:f", "name": "f"},
        {"kind": "leaf", "depth": 3, "cpu": 0, "pid": 1, "symbol": "a:g", "name": "g"},  # parent not traced
    ]
    pairs = TT.observed_calls(ev)
    assert pairs == {("a:f", "a:g"): 1, ("b:h", "a:g"): 1, ("a:f", "a:k"): 1}
    calls = {"edges": [
        {"caller": "a:f", "callee": "a:g", "kind": "direct", "confidence": "confirmed"},
        {"caller": "b:h", "callee": "a:g", "kind": "indirect", "confidence": "unconfirmed", "file": "b", "line": 3},
    ]}
    c = TT.classify_pairs(pairs, calls)
    assert len(c["direct"]) == 1 and len(c["indirect"]) == 1 and c["trace_only"] == [(("a:f", "a:k"), 1)]


def test_split_capture(tmp_path):
    disk = tmp_path / "disk.img"
    body = (b"@@KCT20 CAPTURE v1@@\n"
            b"\n@@KCT20 BEGIN current_tracer@@\nfunction_graph\n\n@@KCT20 END current_tracer 15@@\n"
            b"\n@@KCT20 BEGIN per_cpu/cpu0/stats@@\nentries: 3\n\n@@KCT20 END per_cpu/cpu0/stats 11@@\n"
            b"\n@@KCT20 DONE@@\n")
    disk.write_bytes(body + b"\0" * 8192)
    sizes = BT.split_capture(disk, tmp_path)
    assert sizes == {"current_tracer": 15, "per_cpu/cpu0/stats": 11}
    assert (tmp_path / "current_tracer").read_text() == "function_graph\n"
    assert (tmp_path / "per_cpu_cpu0_stats").read_text() == "entries: 3\n"


def test_cmdline_states_every_limit():
    class A:
        buf, log_buf, max_depth, notrace = "1536M", "32M", 0, ""
    c = BT.cmdline(A)
    for want in ("ftrace=function_graph", "initcall_debug", "trace_buf_size=1536M", "trace_options=nooverwrite"):
        assert want in c
    assert "ftrace_graph_max_depth" not in c
    A.max_depth, A.notrace = 9, "printk*"
    c = BT.cmdline(A)
    assert "ftrace_graph_max_depth=9" in c and "ftrace_notrace=printk*" in c


def test_trace_fragment_is_minimal():
    lines = [l for l in (T20 / "trace.config").read_text().splitlines() if l.startswith("CONFIG_")]
    assert lines == ["CONFIG_FTRACE=y", "CONFIG_FUNCTION_TRACER=y", "CONFIG_FUNCTION_GRAPH_TRACER=y"]


def test_make_cut_keeps_only_complete_fixture_subtrees(tmp_path):
    fx = {s["name"]: s["id"] for s in json.loads(FX_SYMBOLS.read_text())["symbols"]}
    a, b, c = fx["ksys_read"], fx["vfs_read"], fx["rw_verify_area"]

    def ev(kind, depth, name, sym, pid=1):
        return {"t_us": 0, "cpu": 0, "pid": pid, "depth": depth, "kind": kind, "name": name, "symbol": sym}
    events = [
        ev("entry", 0, "ksys_read", a), ev("entry", 1, "vfs_read", b), ev("leaf", 2, "rw_verify_area", c),
        ev("exit", 1, "vfs_read", b), ev("exit", 0, "ksys_read", a),
        ev("entry", 0, "ksys_read", a), ev("leaf", 1, "not_in_slice", None), ev("exit", 0, "ksys_read", a),
    ]
    doc = {"contract": "overlay", "schema_version": "1.0.0", "kernel": {}, "overlay": "trace",
           "generated_by": {"task": "T13", "tool": "x", "provenance": "Captured: test", "stats": {}},
           "trace": {"name": "t", "synthetic": False}, "events": events}
    full = tmp_path / "full.json"
    full.write_text(json.dumps(doc))
    out = tmp_path / "cut.json"
    r = TT.make_cut(full, out, FX_SYMBOLS)
    cut = json.loads(out.read_text())
    assert r["subtrees"] == 1 and len(cut["events"]) == 5
    assert cut["events"] == events[:5]
    assert cut["generated_by"]["provenance"].startswith("CUT of a captured trace")
    assert cut["trace"]["synthetic"] is False


@pytest.mark.skipif(not CUT.exists(), reason="no committed cut")
def test_committed_cut_is_fixture_clean():
    import check_refs
    import validate
    doc = json.loads(CUT.read_text())
    assert doc["overlay"] == "trace" and doc["trace"]["synthetic"] is False
    assert check_refs.check_doc(doc, "fixture") == []
    fx = {s["id"] for s in json.loads(FX_SYMBOLS.read_text())["symbols"]}
    assert all(e["symbol"] in fx for e in doc["events"])
    assert "CUT of a captured trace" in doc["generated_by"]["provenance"]
    assert validate.validate_doc(doc) == []


def test_cut_collector_keeps_complete_maximal_slice_subtrees(tmp_path):
    ok = {"a:f", "a:g", "a:h"}
    cc = TT.CutCollector(ok, keep=10)
    k = (1, -1)

    def ev(kind, d, sym, t):
        return {"t_ns": t, "cpu": 0, "pid": 1, "depth": d, "kind": kind,
                "name": sym.split(":")[1] if sym else "x", "symbol": sym}
    seq = [
        ev("entry", 0, None, 1),          # root outside the slice
        ev("entry", 1, "a:f", 2), ev("leaf", 2, "a:g", 3), ev("leaf", 2, "a:h", 4), ev("exit", 1, "a:f", 5),
        ev("entry", 1, "a:f", 6), ev("leaf", 2, None, 7), ev("exit", 1, "a:f", 8),   # disqualified
        ev("entry", 1, "a:g", 9), ev("leaf", 2, "a:h", 10),                          # never exits
        ev("exit", 0, None, 11),
    ]
    for e in seq:
        cc.event(k, e)
    res = cc.result()
    assert [[e["t_ns"] for e in c] for c in res] == [[2, 3, 4, 5]]
    base = {"contract": "overlay", "schema_version": "1.0.0", "kernel": {"version": "x"},
            "generated_by": {"task": "T13", "tool": "t", "provenance": "Captured: test THIS FILE IS A SELECTION x"}}
    out = tmp_path / "cut.json"
    r = TT.cut_from_candidates(res, base, out)
    doc = json.loads(out.read_text())
    assert r["events"] == 4 and doc["events"][0]["t_us"] == 0 and doc["trace"]["synthetic"] is False
    assert "THIS FILE IS A SELECTION" not in doc["generated_by"]["provenance"]
