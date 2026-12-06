"""Tests for T8. Unit tests need no libclang (scan results are written by hand,
with names and lines from fixtures/src); the data tests run against data/calls.json
when it holds T8's indirect edges (skipped otherwise)."""
from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(ROOT / "pipeline" / "T7"))
sys.path.insert(0, str(ROOT / "tools"))

import resolve  # noqa: E402
import scan_indirect  # noqa: E402
from check_refs import check_doc  # noqa: E402
from validate import validate_doc  # noqa: E402

FOPS = "file_operations|include/linux/fs.h:1923"


def sym(file, name, start, static=False):
    return {"id": f"{file}:{name}", "name": name, "file": file, "start_line": start, "static": static}


# names and lines as in fixtures/src (fs/read_write.c, fs/ext4/file.c, mm/filemap.c)
SYMS = [
    sym("fs/read_write.c", "__kernel_read", 488),
    sym("fs/read_write.c", "vfs_read", 534),
    sym("fs/ext4/file.c", "ext4_file_read_iter", 132, static=True),
    sym("mm/filemap.c", "generic_file_read_iter", 3003),
]

SCAN_RW = {
    "sites": [
        ["fs/read_write.c", "__kernel_read", 488, 512, FOPS, "read_iter"],
        ["fs/read_write.c", "vfs_read", 534, 552, FOPS, "read"],
        ["include/linux/fs.h", "not_a_symbol", 10, 12, FOPS, "read_iter"],
    ],
    "assigns": [
        [FOPS, "read_iter", "generic_file_read_iter", None, False, "generic_ro_fops", "fs/read_write.c", 29],
    ],
}
SCAN_EXT4 = {
    "sites": [],
    "assigns": [
        [FOPS, "read_iter", "ext4_file_read_iter", ["fs/ext4/file.c", 132], True,
         "ext4_file_operations", "fs/ext4/file.c", 1058],
        [FOPS, "read_iter", "ext4_unknown_fn", None, True, "x", "fs/ext4/file.c", 1],  # unresolvable
    ],
}


def test_clean_record_name():
    assert scan_indirect.clean_record_name("struct file_operations") == "file_operations"
    assert scan_indirect.clean_record_name("const struct file_operations") == "file_operations"
    assert scan_indirect.clean_record_name("file_operations") == "file_operations"
    assert scan_indirect.clean_record_name("struct (unnamed at include/x.h:3:2)") is None
    assert scan_indirect.clean_record_name("struct foo::(anonymous union at x.h:3:2)") is None
    assert scan_indirect.clean_record_name("") is None


def test_build_indirect_links_sites_to_table_targets():
    edges, st = resolve.build_indirect([SCAN_RW, SCAN_EXT4], SYMS, {})
    got = {(e["caller"], e["callee"]): e for e in edges}
    assert set(got) == {("fs/read_write.c:__kernel_read", "fs/ext4/file.c:ext4_file_read_iter"),
                        ("fs/read_write.c:__kernel_read", "mm/filemap.c:generic_file_read_iter")}
    e = got[("fs/read_write.c:__kernel_read", "fs/ext4/file.c:ext4_file_read_iter")]
    assert e["kind"] == "indirect" and e["confidence"] == "unconfirmed"
    assert e["source"] == "initializer-scan"
    assert (e["file"], e["line"]) == ("fs/read_write.c", 512)  # the call-site line, in the caller's file
    assert e["via"] == {"struct": "file_operations", "field": "read_iter", "table": "ext4_file_operations",
                        "table_file": "fs/ext4/file.c", "table_line": 1058}
    assert st["call_sites_caller_not_a_symbol"] == 1
    assert st["call_sites_no_known_target"] == 1  # vfs_read: no .read in any table here
    assert st["assignments_unresolved"] == 1


def test_build_indirect_collapses_sites_and_dedupes_tus():
    s2 = copy.deepcopy(SCAN_RW)
    s2["sites"].append(["fs/read_write.c", "__kernel_read", 488, 520, FOPS, "read_iter"])
    edges, _ = resolve.build_indirect([s2, SCAN_RW, SCAN_EXT4, SCAN_EXT4], SYMS, {})
    for e in edges:
        assert e["count"] == 2 and e["line"] == 512


def test_build_indirect_fanout_cap():
    edges, st = resolve.build_indirect([SCAN_RW, SCAN_EXT4], SYMS, {}, max_targets=1)
    assert edges == [] and st["call_sites_skipped_fanout"] == 1 and st["struct_fields_skipped_fanout"] == 1


def test_assignment_without_table_and_struct_identity():
    other = "file_operations|drivers/x/y.c:5"  # same name, different struct definition
    scan = {"sites": [["fs/read_write.c", "vfs_read", 534, 552, FOPS, "read"],
                      ["fs/read_write.c", "__kernel_read", 488, 512, other, "read_iter"]],
            "assigns": [[FOPS, "read", "generic_file_read_iter", None, False, None, "mm/filemap.c", 4000]]}
    edges, _ = resolve.build_indirect([scan], SYMS, {})
    assert len(edges) == 1
    assert edges[0]["via"] == {"struct": "file_operations", "field": "read",
                               "table_file": "mm/filemap.c", "table_line": 4000}


def calls_doc():
    return json.loads((ROOT / "fixtures/samples/calls.sample.json").read_text())


def test_add_to_calls_is_idempotent_and_valid():
    doc = calls_doc()
    direct = [e for e in doc["edges"] if e["kind"] == "direct"]
    edges, st = resolve.build_indirect([SCAN_RW, SCAN_EXT4], SYMS, {})
    resolve.add_to_calls(doc, edges, st, "test")
    resolve.add_to_calls(doc, edges, st, "test")
    assert sum(e["kind"] == "indirect" for e in doc["edges"]) == len(edges)
    assert sum(e["kind"] == "direct" for e in doc["edges"]) == len(direct)
    assert doc["generated_by"]["indirect"]["task"] == "T8"
    assert validate_doc(doc) == []
    assert check_doc(doc, source="fixtures") == []


# ------------------------------------------------------------- real data (optional)

CALLS = ROOT / "data" / "calls.json"


@pytest.fixture(scope="module")
def real():
    if not CALLS.exists() or CALLS.stat().st_size < 10_000_000:
        pytest.skip("no real data/calls.json")
    doc = json.loads(CALLS.read_text())
    if "indirect" not in doc["generated_by"]:
        pytest.skip("data/calls.json has no T8 edges yet")
    return doc


def test_real_vfs_to_ext4(real):
    hit = [e for e in real["edges"] if e["kind"] == "indirect"
           and e["caller"] == "fs/read_write.c:__kernel_read"
           and e["callee"] == "fs/ext4/file.c:ext4_file_read_iter"]
    assert len(hit) == 1
    e = hit[0]
    assert e["via"]["struct"] == "file_operations" and e["via"]["field"] == "read_iter"
    assert e["file"] == "fs/read_write.c" and e["confidence"] in ("unconfirmed", "confirmed")


def test_real_indirect_edges_are_well_formed(real):
    # T8's own edges (T22 adds source "driver-model" indirect edges after T8)
    ind = [e for e in real["edges"] if e["kind"] == "indirect" and e["source"] != "driver-model"]
    assert len(ind) > 10_000
    for e in ind:
        assert e["callee"] and e["source"] == "initializer-scan"
        # T25 marks edges seen in a real trace confirmed, naming the trace
        assert e["confidence"] == "unconfirmed" or (
            e["confidence"] == "confirmed" and e.get("confirmed_by", "").startswith("trace:"))
        assert e["file"] == e["caller"].split(":", 1)[0]
