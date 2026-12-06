"""T24: the tour validator. Fixture tours are checked in CI (no data/ needed); the
real tours are checked whenever data/ is present. Negative cases make sure the
validator actually rejects invented ids, wrong counts and unbacked numbers."""
from __future__ import annotations

import copy
import importlib.util
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
spec = importlib.util.spec_from_file_location("t24_check_tours", ROOT / "pipeline/T24/check_tours.py")
ct = importlib.util.module_from_spec(spec)
sys.modules["t24_check_tours"] = ct
spec.loader.exec_module(ct)

TOURS = ROOT / "web/src/T24/tours"
HAVE_DATA = (ROOT / "data/symbols.json").exists() and (ROOT / "data/calls.json").exists()


@pytest.fixture(scope="module")
def fx():
    return ct.load_data("fixtures")


def read(name: str) -> dict:
    return json.loads((TOURS / name).read_text())


def errors_for(tour: dict, data) -> list[str]:
    rep = ct.Report()
    ct.check_tour(tour, data, rep)
    return rep.errors


def test_fixture_tours_pass_against_fixtures():
    rep = ct.run("fixtures", TOURS, verbose=False)
    assert rep.errors == []
    assert rep.counts["edges"] > 0 and rep.counts["spans"] > 0


def test_every_tour_validates_against_the_schema():
    for p in sorted(TOURS.glob("*.json")):
        assert ct.schema_errors(json.loads(p.read_text())) == [], p.name


def test_at_least_one_fixture_tour_and_the_four_required_tours():
    ids = {json.loads(p.read_text())["id"]: json.loads(p.read_text())["requires"] for p in TOURS.glob("*.json")}
    assert {"boot-arm64", "driver-virtio-mmio", "initcall-levels"} <= set(ids)
    assert "fixtures" in ids.values()


def test_rejects_invented_symbol(fx):
    t = read("read-path.json")
    t["steps"][0]["anchors"]["select"]["sym"] = "fs/read_write.c:vfs_read_invented"
    assert any("is not a symbol" in e for e in errors_for(t, fx))


def test_rejects_wrong_confidence_and_wrong_absent_claim(fx):
    t = read("read-path.json")
    t["steps"][2]["anchors"]["edges"][0]["confidence"] = "confirmed"
    t["steps"][0]["anchors"]["edges"][0]["absent"] = True
    errs = errors_for(t, fx)
    assert any("claimed indirect/confirmed" in e for e in errs)
    assert any("claimed absent" in e for e in errs)


def test_rejects_code_spans_not_in_data_or_source(fx):
    t = read("read-path.json")
    t["steps"][0]["text"][0] += " It also calls `made_up_helper()` and `mystery_field`, from `fs/nowhere.c`."
    errs = errors_for(t, fx)
    assert any("made_up_helper" in e for e in errs)
    assert any("mystery_field" in e for e in errs)
    assert any("fs/nowhere.c" in e for e in errs)


def test_rejects_unbacked_numbers_and_timings(fx):
    t = read("read-path.json")
    t["steps"][1]["text"][0] += " It runs 1,234 times and takes 15 ms."
    errs = errors_for(t, fx)
    assert any("number 1,234" in e for e in errs)
    assert any("timing" in e for e in errs)


def test_rejects_trace_index_naming_another_function(fx):
    t = read("read-path.json")
    t["steps"][-1]["anchors"]["trace"]["event"] = 8
    assert any("not filemap_get_pages" in e for e in errors_for(t, fx))


def test_synthetic_trace_must_be_labelled(fx):
    t = read("read-path.json")
    t["steps"][-1]["text"] = [x.replace("SYNTHETIC", "hand-written") for x in t["steps"][-1]["text"]]
    assert any("SYNTHETIC" in e for e in errors_for(t, fx))


@pytest.mark.skipif(not HAVE_DATA, reason="data/ absent: the real tours are checked when it is present")
def test_real_tours_pass_against_data():
    rep = ct.run("data", TOURS, verbose=False)
    assert rep.errors == []


@pytest.mark.skipif(not HAVE_DATA, reason="data/ absent")
def test_real_data_rejects_wrong_counts():
    data = ct.load_data("data")
    t = read("initcall-levels.json")
    bad = copy.deepcopy(t)
    bad["steps"][0]["facts"][0]["value"] = 1946
    assert any("initcalls_total" in e for e in errors_for(bad, data))
    bad = copy.deepcopy(read("driver-virtio-mmio.json"))
    bad["steps"][5]["anchors"]["dt_node"]["compatible"] = "virtio,pci"
    assert any("not virtio,pci" in e for e in errors_for(bad, data))
