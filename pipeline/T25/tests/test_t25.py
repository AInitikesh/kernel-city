"""T25 tests: edge confirmation, trace overlays in T17's pack, cut_fixtures manifest keys.
Run without data/ (CI); the real-data checks skip when data/ is absent."""
from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "pipeline" / "T25"))
sys.path.insert(0, str(ROOT / "pipeline" / "T17"))
sys.path.insert(0, str(ROOT / "pipeline" / "T0"))
import confirm_edges as C  # noqa: E402
import package as P  # noqa: E402

SAMPLES = ROOT / "fixtures" / "samples"


def sample(name: str) -> dict:
    return json.loads((SAMPLES / name).read_text())


def ev(depth, kind, sym, pid=1, cpu=0):
    return {"t_us": 0.0, "cpu": cpu, "pid": pid, "depth": depth, "kind": kind, "name": sym.split(":")[-1] if sym else "x",
            "symbol": sym}


def captured(events, name="boot-test"):
    return {"contract": "overlay", "overlay": "trace", "trace": {"name": name, "synthetic": False}, "events": events}


# ------------------------------------------------------------ evidence
def test_pairs_from_events_per_task_stack():
    events = [
        ev(0, "entry", "a.c:a"), ev(1, "leaf", "b.c:b"),
        ev(0, "entry", "x.c:x", pid=2),           # another task interleaves
        ev(1, "entry", "c.c:c"), ev(2, "leaf", "d.c:d"), ev(1, "exit", "c.c:c"),
        ev(1, "leaf", "y.c:y", pid=2),
        ev(0, "exit", "a.c:a"),
        ev(1, "leaf", "e.c:e"),                    # parent not in the trace: no pair
    ]
    got = C.pairs_from_events(events)
    assert got == {("a.c:a", "b.c:b"): 1, ("a.c:a", "c.c:c"): 1, ("c.c:c", "d.c:d"): 1, ("x.c:x", "y.c:y"): 1}


def test_pid0_stacks_are_per_cpu():
    events = [ev(0, "entry", "a.c:a", pid=0, cpu=0), ev(0, "entry", "b.c:b", pid=0, cpu=1),
              ev(1, "leaf", "c.c:c", pid=0, cpu=0), ev(1, "leaf", "d.c:d", pid=0, cpu=1)]
    assert set(C.pairs_from_events(events)) == {("a.c:a", "c.c:c"), ("b.c:b", "d.c:d")}


def test_synthetic_traces_are_never_evidence():
    doc = json.loads((ROOT / "data/overlay/trace-synthetic-ext4-read.json").read_text())
    assert doc["trace"]["synthetic"] is True
    assert C.overlay_evidence(doc) is None
    name, pairs = C.overlay_evidence(captured([ev(0, "entry", "a.c:a"), ev(1, "leaf", "b.c:b")]))
    assert name == "boot-test" and pairs == {("a.c:a", "b.c:b"): 1}


# ------------------------------------------------------------ apply
def test_apply_confirms_only_observed_unconfirmed_indirect_edges_and_is_idempotent():
    calls = sample("calls.sample.json")
    ind = [e for e in calls["edges"] if e["kind"] == "indirect" and e["confidence"] == "unconfirmed" and e["callee"]]
    direct = next(e for e in calls["edges"] if e["kind"] == "direct" and e["callee"])
    target = ind[0]
    seen = {(target["caller"], target["callee"]): "trace:boot-test", (direct["caller"], direct["callee"]): "trace:boot-test"}
    before = copy.deepcopy(calls)
    st = C.apply(calls, seen, [{"file": "x", "kind": "test", "pairs": 2}])
    same_pair = [e for e in calls["edges"] if (e["caller"], e["callee"]) == (target["caller"], target["callee"]) and e["kind"] == "indirect"]
    assert st["confirmed_edges"] == len(same_pair) >= 1
    assert all(e["confidence"] == "confirmed" and e["confirmed_by"] == "trace:boot-test" for e in same_pair)
    # Nothing else changed; direct edges keep their fields.
    changed = [i for i, (a, b) in enumerate(zip(before["edges"], calls["edges"])) if a != b]
    assert len(changed) == len(same_pair)
    assert calls["generated_by"]["confirm"]["by_source"] == {"initializer-scan": len(same_pair)}
    # Rerun: reset, then the same result, byte for byte.
    once = json.dumps(calls, sort_keys=True)
    st2 = C.apply(calls, seen, [{"file": "x", "kind": "test", "pairs": 2}])
    assert st2["reset_from_previous_run"] == len(same_pair)
    assert json.dumps(calls, sort_keys=True).replace('"reset_from_previous_run": %d' % len(same_pair), '"reset_from_previous_run": 0') == once
    # No evidence: back to the input (plus the provenance block).
    C.apply(calls, {}, [])
    assert [e for e in calls["edges"]] == before["edges"]


def test_applied_sample_still_validates():
    sys.path.insert(0, str(ROOT / "tools"))
    import validate as V
    calls = sample("calls.sample.json")
    e = next(e for e in calls["edges"] if e["kind"] == "indirect" and e["callee"])
    C.apply(calls, {(e["caller"], e["callee"]): "trace:boot-test"}, [])
    assert V.validate_doc(calls) == []


def test_load_evidence_reads_overlays_and_analysis(tmp_path):
    data = tmp_path / "data"
    data.mkdir()
    (data / "trace-boot-test.json").write_text(json.dumps(captured([ev(0, "entry", "a.c:a"), ev(1, "leaf", "b.c:b")])))
    (data / "trace-boot-test-foo.json").write_text(json.dumps(captured([ev(0, "entry", "c.c:c"), ev(1, "leaf", "d.c:d")], "boot-test-foo")))
    run = tmp_path / "root" / "traces" / "boot-test"
    run.mkdir(parents=True)
    (run / "analysis.json").write_text(json.dumps({"confirmed_indirect": [
        {"caller": "e.c:e", "callee": "f.c:f", "confirmed_by": "trace:boot-test"}]}))
    seen, used = C.load_evidence(tmp_path / "root", "boot-test", data)
    assert seen == {("a.c:a", "b.c:b"): "trace:boot-test", ("c.c:c", "d.c:d"): "trace:boot-test",
                    ("e.c:e", "f.c:f"): "trace:boot-test"}
    assert [u["kind"] for u in used] == ["T20 confirmed_indirect", "captured trace overlay", "captured trace overlay"]
    assert all(not u["file"].startswith("/") for u in used)


# ------------------------------------------------------------ T17 packing of trace overlays
def test_trace_overlays_pack_lazily_with_picker_info(tmp_path):
    tree, layout = sample("tree.sample.json"), sample("layout.sample.json")
    symbols, calls = sample("symbols.sample.json"), sample("calls.sample.json")
    trace = json.loads((ROOT / "data/overlay/trace-synthetic-ext4-read.json").read_text())
    real = json.loads((ROOT / "data/overlay/trace-boot-qemu-virt-cut.json").read_text())
    overlays = {"context": sample("overlay.context.sample.json"), "trace-synthetic-ext4-read": trace,
                "trace-boot-qemu-virt-cut": real}
    P.package(tree, layout, symbols, calls, overlays, tmp_path, target=8000)
    assert P.verify(tmp_path, tree, layout, symbols, calls, overlays) == []
    core = P.read_part(tmp_path, "core.json.gz")
    ov = core["parts"]["overlays"]
    assert ov["trace-synthetic-ext4-read"]["trace"] == {"name": "synthetic-ext4-read", "synthetic": True, "events": len(trace["events"])}
    assert ov["trace-boot-qemu-virt-cut"]["trace"]["synthetic"] is False
    assert "trace" not in ov["context"]


def test_main_packs_data_trace_files(tmp_path, monkeypatch):
    """package.py main() picks up data/trace-*.json (T20) as overlays."""
    data = tmp_path / "data"
    data.mkdir()
    for n, s in (("tree", "tree"), ("layout", "layout"), ("symbols", "symbols"), ("calls", "calls")):
        (data / f"{n}.json").write_text((SAMPLES / f"{s}.sample.json").read_text())
    (data / "trace-boot-x.json").write_text((ROOT / "data/overlay/trace-boot-qemu-virt-cut.json").read_text())
    out = tmp_path / "pkg"
    assert P.main(["--data", str(data), "--out", str(out), "--target", "8000"]) == 0
    assert P.main(["--data", str(data), "--out", str(out), "--verify"]) == 0
    core = P.read_part(out, "core.json.gz")
    assert core["parts"]["overlays"]["trace-boot-x"]["overlay"] == "trace"


# ------------------------------------------------------------ T0 cut_fixtures
def test_cut_fixtures_keeps_vendored_asm(tmp_path):
    import cut_fixtures as CF
    m = json.loads((ROOT / "fixtures/manifest.json").read_text())
    assert "vendored_asm" in m
    p = tmp_path / "manifest.json"
    p.write_text(json.dumps(m))
    kept = CF.kept_manifest_keys(p)
    assert kept["vendored_asm"] == m["vendored_asm"]
    assert "vendored" not in kept and "kernel" not in kept
    assert CF.kept_manifest_keys(tmp_path / "missing.json") == {}


# ------------------------------------------------------------ real data (skipped in CI)
REAL = ROOT / "data" / "calls.json"


@pytest.mark.skipif(not REAL.exists(), reason="no data/calls.json")
def test_real_calls_have_trace_confirmed_edges():
    calls = json.loads(REAL.read_text())
    conf = calls["generated_by"].get("confirm")
    if not conf:
        pytest.skip("confirm-T25 not run on this data/calls.json")
    edges = [e for e in calls["edges"] if str(e.get("confirmed_by", "")).startswith("trace:")]
    assert len(edges) == conf["confirmed_edges"] >= 278
    assert all(e["kind"] == "indirect" and e["confidence"] == "confirmed" for e in edges)
    pairs = {(e["caller"], e["callee"]) for e in edges}
    assert ("drivers/base/platform.c:platform_probe", "drivers/virtio/virtio_mmio.c:virtio_mmio_probe") in pairs
    assert ("mm/pagewalk.c:walk_pte_range_inner", "mm/ptdump.c:ptdump_pte_entry") in pairs
