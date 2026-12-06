"""Schemas are valid, every sample validates, and the schemas reject obvious mistakes."""
import copy
import json
import sys
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import validate  # noqa: E402

CONTRACTS = ["tree", "symbols", "calls", "layout", "overlay", "initcalls", "drivers"]
SAMPLES = sorted((ROOT / "fixtures" / "samples").glob("*.json"))
PINNED = "28a23309c8e40d651faf4cc3cc9b71458a11b987"


def load(name):
    return json.loads((ROOT / "fixtures" / "samples" / name).read_text())


@pytest.mark.parametrize("name", CONTRACTS)
def test_schema_is_valid_2020_12(name):
    schema = json.loads((ROOT / "contracts" / f"{name}.schema.json").read_text())
    Draft202012Validator.check_schema(schema)
    assert schema["$schema"].endswith("2020-12/schema")
    assert "schema_version" in schema["required"] and "contract" in schema["required"]


def test_every_contract_has_a_sample():
    contracts = {json.loads(p.read_text())["contract"] for p in SAMPLES}
    assert contracts == set(CONTRACTS)
    overlays = {json.loads(p.read_text()).get("overlay") for p in SAMPLES} - {None}
    assert overlays == {"config", "churn", "context", "trace"}


@pytest.mark.parametrize("path", SAMPLES, ids=lambda p: p.name)
def test_sample_validates_and_is_pinned(path):
    doc = json.loads(path.read_text())
    assert validate.validate_doc(doc) == []
    assert doc["kernel"]["commit"] == PINNED
    assert doc["kernel"]["version"] == "7.4-rc5"


def mutate(doc, fn):
    d = copy.deepcopy(doc)
    fn(d)
    return validate.validate_doc(d)


def test_rejects_wrong_major_version():
    assert mutate(load("tree.sample.json"), lambda d: d.update(schema_version="2.0.0"))


def test_rejects_short_commit():
    assert mutate(load("symbols.sample.json"), lambda d: d["kernel"].update(commit="28a2330"))


def test_rejects_unknown_field():
    assert mutate(load("layout.sample.json"), lambda d: d["buildings"][0].update(colour="red"))


def test_indirect_edge_requires_via():
    calls = load("calls.sample.json")
    idx = next(i for i, e in enumerate(calls["edges"]) if e["kind"] == "indirect")
    assert mutate(calls, lambda d: d["edges"][idx].pop("via"))


def test_direct_edge_cannot_be_unconfirmed():
    calls = load("calls.sample.json")
    idx = next(i for i, e in enumerate(calls["edges"]) if e["kind"] == "direct")
    assert mutate(calls, lambda d: d["edges"][idx].update(confidence="unconfirmed"))


def test_overlay_kind_must_match_body():
    assert mutate(load("overlay.churn.sample.json"), lambda d: d.update(overlay="trace"))


def test_symbol_id_format():
    assert mutate(load("symbols.sample.json"), lambda d: d["symbols"][0].update(id="no-colon"))


def test_initcall_needs_symbol_or_unresolved():
    doc = load("initcalls.sample.json")
    assert mutate(doc, lambda d: d["initcalls"][0].pop("unresolved"))
    assert mutate(doc, lambda d: d["initcalls"][0].update(symbol="mm/filemap.c:filemap_read"))


def test_initcall_edge_is_confirmed_linker_edge():
    doc = load("initcalls.sample.json")
    edge = {"caller": "init/main.c:do_one_initcall", "callee": None, "callee_name": "kswapd_init",
            "kind": "initcall", "confidence": "confirmed", "source": "linker-section",
            "file": "init/main.c", "line": 1432, "order": 707}
    assert not mutate(doc, lambda d: d["edges"].append(dict(edge)))
    assert mutate(doc, lambda d: d["edges"].append(dict(edge, confidence="unconfirmed")))
    assert mutate(doc, lambda d: d["edges"].append(dict(edge, kind="indirect")))
