"""Tests for pipeline/T13/parse_trace.py.

Inline report snippets below are test inputs in the trace-cmd report format.
They are not captures. Function names in them come from
fixtures/samples/symbols.sample.json unless a test builds its own symbols doc
to exercise duplicate-name resolution.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(ROOT / "tools"))

import parse_trace as pt  # noqa: E402
from check_refs import check_doc  # noqa: E402
from validate import validate_doc  # noqa: E402

SAMPLE = HERE.parent / "samples" / "synthetic-ext4-read.report.txt"
COMMITTED = ROOT / "data" / "overlay" / "trace-synthetic-ext4-read.json"
FIX_SYMBOLS = json.loads((ROOT / "fixtures/samples/symbols.sample.json").read_text())
FIX_CALLS = json.loads((ROOT / "fixtures/samples/calls.sample.json").read_text())


def line(comm_pid: str, cpu: int, ts: str, ev: str, dur: str, body: str, flags: str = "") -> str:
    f = f" {flags}" if flags else ""
    return f"{comm_pid:>16}  [{cpu:03d}]{f}  {ts}: funcgraph_{ev}: {dur:>17}|  {body}"


def overlay(text: str, symbols=FIX_SYMBOLS, calls=None, synthetic=True) -> dict:
    return pt.build_overlay(text, name="t", source="t.txt", synthetic=synthetic, symbols_doc=symbols,
                            symbols_path="fixtures/samples/symbols.sample.json", calls_doc=calls)


# ---------- the synthetic sample ----------

def test_sample_is_marked_synthetic():
    assert pt.is_marked_synthetic(SAMPLE.read_text())


def test_sample_parses_valid_and_reference_clean_against_fixtures():
    doc = overlay(SAMPLE.read_text(), calls=FIX_CALLS)
    assert validate_doc(doc) == []
    assert check_doc(doc, source="fixture") == []
    st = doc["generated_by"]["stats"]
    assert st["events"] == 61 and st["unresolved"] == 0
    assert st["unmatched_exits"] == 0 and st["open_at_end"] == 0 and st["depth_mismatches"] == 0
    assert st["skipped_lines"] == 0 and st["header_lines"] == 18
    assert st["cpus"] == [2, 5] and st["pids"] == [1907, 2381]
    ev = doc["events"]
    assert ev[0] == {"t_us": 0.0, "cpu": 2, "pid": 2381, "depth": 0, "kind": "entry",
                     "name": "ksys_read", "symbol": "fs/read_write.c:ksys_read"}
    # The long wait: a leaf with a "!" duration marker.
    wait = next(e for e in ev if e["name"] == "folio_put_wait_locked")
    assert wait["kind"] == "leaf" and wait["duration_us"] == 412.3 and wait["depth"] == 8
    # Entries and exits balance per task.
    for pid in (1907, 2381):
        opens = sum(1 for e in ev if e["pid"] == pid and e["kind"] == "entry")
        closes = sum(1 for e in ev if e["pid"] == pid and e["kind"] == "exit")
        assert opens == closes
    # Timestamps never go backwards.
    assert all(a["t_us"] <= b["t_us"] for a, b in zip(ev, ev[1:]))


def test_committed_overlay_is_synthetic_valid_and_clean():
    doc = json.loads(COMMITTED.read_text())
    assert doc["trace"]["synthetic"] is True
    assert doc["generated_by"]["provenance"].startswith("SYNTHETIC")
    assert validate_doc(doc) == []
    assert check_doc(doc, source="fixture") == []


@pytest.mark.skipif(not (ROOT / "data/symbols.json").exists(), reason="data/symbols.json (T7) not present")
def test_committed_overlay_matches_a_fresh_parse_against_t7():
    syms = json.loads((ROOT / "data/symbols.json").read_text())
    doc = pt.build_overlay(SAMPLE.read_text(), name="synthetic-ext4-read", source=SAMPLE.name, synthetic=True,
                           symbols_doc=syms, symbols_path="data/symbols.json")
    committed = json.loads(COMMITTED.read_text())
    assert doc["events"] == committed["events"]
    assert check_doc(doc, source="auto") == []


# ---------- format variations ----------

def test_markers_flags_and_nanoseconds():
    text = "\n".join([
        line("bash-10", 1, "100.000000100", "entry", "", "vfs_read() {", flags="d..1."),
        line("bash-10", 1, "100.000000300", "entry", "0.250 us  ", "  rw_verify_area();", flags="d..1."),
        line("bash-10", 1, "100.000150300", "exit", "! 150.200 us  ", "}", flags="d..1."),
    ])
    ev = overlay(text)["events"]
    assert [(e["kind"], e["name"], e["depth"], e["t_us"]) for e in ev] == [
        ("entry", "vfs_read", 0, 0.0), ("leaf", "rw_verify_area", 1, 0.2), ("exit", "vfs_read", 0, 150.2)]
    assert ev[1]["duration_us"] == 0.25 and ev[2]["duration_us"] == 150.2
    assert "duration_us" not in ev[0]


def test_tail_comments_retval_and_unmatched_exits():
    text = "\n".join([
        # exit of a call entered before the trace began: named by funcgraph-tail
        line("cat-5", 0, "1.000001", "exit", "3.000 us  ", "    } /* filemap_read */"),
        # exit with no name and nothing open: dropped and counted
        line("cat-5", 0, "1.000002", "exit", "4.000 us  ", "  }"),
        line("cat-5", 0, "1.000003", "entry", "", "  new_sync_read() {"),
        line("cat-5", 0, "1.000004", "entry", "0.100 us  ", "    ext4_file_read_iter(); /* = 0x1000 */"),
        line("cat-5", 0, "1.000005", "exit", "2.000 us  ", "  } /* new_sync_read = 0x1000 */"),
    ])
    doc = overlay(text)
    ev = doc["events"]
    assert [(e["kind"], e["name"], e["symbol"]) for e in ev] == [
        ("exit", "filemap_read", "mm/filemap.c:filemap_read"),
        ("entry", "new_sync_read", "fs/read_write.c:new_sync_read"),
        ("leaf", "ext4_file_read_iter", "fs/ext4/file.c:ext4_file_read_iter"),
        ("exit", "new_sync_read", "fs/read_write.c:new_sync_read"),
    ]
    assert doc["generated_by"]["stats"]["unmatched_exits"] == 1
    assert validate_doc(doc) == []


def test_other_events_lost_markers_irq_arrows_and_unknown_names():
    text = "\n".join([
        "CPU:3 [LOST 42 EVENTS]",
        "          <idle>-0     [003]  9.000001: sched_switch:         prev_comm=swapper/3 ==> next_comm=cat",
        line("cat-7", 3, "9.000002", "entry", "", "vfs_read() {"),
        line("cat-7", 3, "9.000003", "entry", "", "  ==========> |"),
        line("cat-7", 3, "9.000004", "entry", "0.300 us  ", "  not_a_kernel_function_xyz();"),
        line("cat-7", 3, "9.000005", "exit", "3.000 us  ", "}"),
        "garbage that is not a trace line",
    ])
    doc = overlay(text)
    st = doc["generated_by"]["stats"]
    assert st["lost_events"] == 42
    assert st["other_events"] == {"sched_switch": 1}
    assert st["skipped_lines"] == 2  # the irq arrow and the garbage line
    assert st["unresolved_names"] == ["not_a_kernel_function_xyz"]
    unk = doc["events"][1]
    assert unk["symbol"] is None and unk["name"] == "not_a_kernel_function_xyz"
    assert validate_doc(doc) == []
    assert check_doc(doc, source="fixture") == []


def test_clone_suffix_resolves_to_base_symbol():
    text = line("cat-1", 0, "1.000000", "entry", "0.500 us  ", "filemap_get_pages.isra.0();")
    ev = overlay(text)["events"][0]
    assert ev["symbol"] == "mm/filemap.c:filemap_get_pages" and ev["name"] == "filemap_get_pages"


def test_interleaved_tasks_keep_separate_stacks():
    text = "\n".join([
        line("a-1", 0, "1.000000", "entry", "", "vfs_read() {"),
        line("b-2", 1, "1.000001", "entry", "", "vfs_write() {"),
        line("a-1", 0, "1.000002", "exit", "2.000 us  ", "}"),
        line("b-2", 1, "1.000003", "exit", "2.000 us  ", "}"),
    ])
    ev = overlay(text)["events"]
    assert [(e["pid"], e["kind"], e["name"]) for e in ev] == [
        (1, "entry", "vfs_read"), (2, "entry", "vfs_write"), (1, "exit", "vfs_read"), (2, "exit", "vfs_write")]


# ---------- duplicate names ----------

def _dup_symbols() -> dict:
    """A test-only symbols doc: the real ids of three fixture functions plus two
    copies of one static name in two files, to exercise disambiguation."""
    base = {"kind": "function", "static": True, "exported": None, "start_line": 1, "end_line": 2}
    syms = [
        {**base, "id": "fs/read_write.c:vfs_read", "name": "vfs_read", "file": "fs/read_write.c", "static": False},
        {**base, "id": "mm/filemap.c:filemap_read", "name": "filemap_read", "file": "mm/filemap.c", "static": False},
        {**base, "id": "fs/read_write.c:helper", "name": "helper", "file": "fs/read_write.c"},
        {**base, "id": "mm/filemap.c:helper", "name": "helper", "file": "mm/filemap.c"},
        {**base, "id": "block/blk-core.c:helper", "name": "helper", "file": "block/blk-core.c"},
    ]
    return {"contract": "symbols", "schema_version": "1.0.0", "kernel": FIX_SYMBOLS["kernel"], "symbols": syms}


def test_duplicate_name_by_parent_file_and_by_call_edge():
    syms = _dup_symbols()
    r = pt.Resolver(syms)
    assert r.resolve("helper", "fs/read_write.c:vfs_read") == "fs/read_write.c:helper"
    assert r.resolve("helper", "mm/filemap.c:filemap_read") == "mm/filemap.c:helper"
    assert r.resolve("helper", None) is None
    calls = {"edges": [{"caller": "fs/read_write.c:vfs_read", "callee": "block/blk-core.c:helper", "callee_name": "helper"}]}
    r2 = pt.Resolver(syms, calls)
    assert r2.resolve("helper", "fs/read_write.c:vfs_read") == "block/blk-core.c:helper"
    assert r2.counts["by_call_edge"] == 1 and r.counts["ambiguous"] == 1


def test_duplicate_name_only_global_wins():
    syms = _dup_symbols()
    syms["symbols"][3]["static"] = False
    assert pt.Resolver(syms).resolve("helper", None) == "mm/filemap.c:helper"


# ---------- CLI ----------

def test_cli_refuses_captured_for_a_synthetic_file(tmp_path, capsys):
    with pytest.raises(SystemExit):
        pt.main([str(SAMPLE), "--captured", "--symbols", str(ROOT / "fixtures/samples/symbols.sample.json"),
                 "--out", str(tmp_path / "x.json")])
    assert "SYNTHETIC" in capsys.readouterr().err


def test_cli_requires_a_provenance_flag(tmp_path):
    with pytest.raises(SystemExit):
        pt.main([str(SAMPLE), "--out", str(tmp_path / "x.json")])


def test_cli_writes_named_output(tmp_path):
    out = tmp_path / "o.json"
    rc = pt.main([str(SAMPLE), "--synthetic", "--symbols", str(ROOT / "fixtures/samples/symbols.sample.json"),
                  "--calls", str(ROOT / "fixtures/samples/calls.sample.json"), "--out", str(out)])
    assert rc == 0
    doc = json.loads(out.read_text())
    assert doc["trace"] == {"name": "synthetic-ext4-read", "source": SAMPLE.name, "tracer": "function_graph", "synthetic": True}


def test_unmarked_file_parsed_as_captured_is_not_synthetic(tmp_path):
    rep = tmp_path / "r.txt"
    rep.write_text(line("cat-1", 0, "1.000000", "entry", "0.500 us  ", "vfs_read();") + "\n")
    out = tmp_path / "o.json"
    pt.main([str(rep), "--captured", "--symbols", str(ROOT / "fixtures/samples/symbols.sample.json"), "--out", str(out)])
    doc = json.loads(out.read_text())
    assert doc["trace"]["synthetic"] is False and not doc["generated_by"]["provenance"].startswith("SYNTHETIC")
