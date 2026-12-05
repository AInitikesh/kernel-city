"""Tests for T15's SYNTHETIC tag generator (fixture tree only, writes to tmp)."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "pipeline" / "T15"))
sys.path.insert(0, str(ROOT / "pipeline" / "T6"))
sys.path.insert(0, str(ROOT / "tools"))

import synth_tags as S  # noqa: E402
from checks import check_layout, check_stable  # noqa: E402

TREE = json.loads((ROOT / "fixtures/samples/tree.sample.json").read_text())


@pytest.fixture(scope="module")
def docs():
    return S.build(TREE, 3, 15)


def test_all_marked_synthetic(docs):
    for d in docs:
        assert d["generated_by"]["synthetic"] is True
        assert d["generated_by"]["provenance"].startswith("SYNTHETIC")
    assert [d.get("tag") for d in docs] == [None, "SYNTHETIC-1", "SYNTHETIC-2", "SYNTHETIC-3"]


def test_valid_and_stable(docs):
    from validate import validate_doc  # tools/validate.py
    for d in docs:
        assert validate_doc(d) == []
        assert check_layout(d) == []
    for d in docs[1:]:
        assert check_stable(docs[0], d) == []
    assert all(d["generated_by"]["params"]["union_of"] == ["pin", "SYNTHETIC-1", "SYNTHETIC-2", "SYNTHETIC-3"] for d in docs)


def test_pin_has_exactly_the_real_files(docs):
    assert sorted(b["path"] for b in docs[0]["buildings"]) == sorted(f["path"] for f in TREE["files"])


def test_history_has_rises_sinks_and_removals(docs):
    pin = {b["path"]: b for b in docs[0]["buildings"]}
    old = {b["path"]: b for b in docs[1]["buildings"]}
    added_since = set(pin) - set(old)
    removed = set(old) - set(pin)
    grew = [p for p in set(pin) & set(old) if pin[p]["height"] > old[p]["height"]]
    assert added_since and removed and grew
    # invented paths are recognisable and only ever in tag layouts
    assert all(S.REMOVED_STEM in p for p in removed)
    assert not any(S.REMOVED_STEM in p for p in pin)


def test_deterministic():
    a = S.build(TREE, 2, 7)
    b = S.build(TREE, 2, 7)
    assert json.dumps(a) == json.dumps(b)


def test_refuses_data_dir(tmp_path):
    with pytest.raises(SystemExit):
        S.main(["--tree", str(ROOT / "fixtures/samples/tree.sample.json"), "--out-dir", str(ROOT / "data" / "x")])


def test_cli_writes_manifest(tmp_path):
    assert S.main(["--tree", str(ROOT / "fixtures/samples/tree.sample.json"), "--out-dir", str(tmp_path), "--tags", "2"]) == 0
    m = json.loads((tmp_path / "manifest.json").read_text())
    assert m["synthetic"] is True and m["order"] == ["SYNTHETIC-1", "SYNTHETIC-2", "pin"]
    assert (tmp_path / "SYNTHETIC-2.json").exists() and (tmp_path / "pin.json").exists()
