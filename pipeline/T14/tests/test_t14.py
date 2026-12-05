"""T14 tests: scanner unit tests, the fixture slice end to end, and the committed overlay."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "pipeline/T14"))
sys.path.insert(0, str(ROOT / "tools"))

import context_scan as cs  # noqa: E402
import check_refs  # noqa: E402
import validate  # noqa: E402

SAMPLES = ROOT / "fixtures/samples"
COMMITTED = ROOT / "data/overlay/context.json"


def scan(src: str):
    return cs.scan_body(cs.blank(src), 1)


def sites(src: str):
    return {(s.name, s.line): s for s in scan(src).sites}


def test_blank_keeps_lines_and_hides_comments_and_strings():
    src = 'int f(void)\n{\n\t/* mutex_lock(x) */\n\tpr_info("msleep(1)");\n#define X mutex_lock(y)\n}\n'
    out = cs.blank(src)
    assert out.count("\n") == src.count("\n") and len(out) == len(src)
    assert "mutex_lock" not in out and "msleep" not in out
    assert "pr_info" in out


def test_spinlock_region_and_unconditional_sites():
    s = sites("void f(void)\n{\n\tmight_sleep();\n\tspin_lock(&a->l);\n\tfoo();\n\tspin_unlock(&a->l);\n\tbar();\n\tif (x)\n\t\treturn;\n\tbaz();\n}\n")
    assert s[("might_sleep", 3)].top and s[("might_sleep", 3)].atomic is None
    assert s[("foo", 5)].atomic == "spin_lock"
    assert s[("bar", 7)].atomic is None and s[("bar", 7)].top
    assert not s[("baz", 10)].top  # after a return


def test_lock_expression_and_irqsave():
    r = scan("void f(void)\n{\n\tspin_lock_irqsave(&q->lock, flags);\n\tg();\n\tspin_unlock_irqrestore(&q->lock, flags);\n\tmutex_lock(&m);\n}\n")
    assert [(l.primitive, l.line, l.lock) for l in r.locks] == [
        ("spin_lock_irqsave", 3, "&q->lock"), ("mutex_lock", 6, "&m")]
    s = {x.name: x for x in r.sites}
    assert s["g"].atomic == "spin_lock_irqsave" and s["mutex_lock"].atomic is None


def test_unlock_then_jump_restores_region():
    src = ("void f(void)\n{\n\tspin_lock(&l);\n\tif (x) {\n\t\tspin_unlock(&l);\n\t\treturn;\n\t}\n"
           "\tg();\n\tspin_unlock(&l);\n\th();\n}\n")
    s = sites(src)
    assert s[("g", 8)].atomic == "spin_lock"
    assert s[("h", 10)].atomic is None


def test_if_else_branches_are_exclusive():
    src = ("void f(void)\n{\n\tif (atomic)\n\t\traw_spin_lock_irqsave(&a, fl);\n\telse\n\t\tmutex_lock(&m);\n"
           "\tg();\n}\n")
    s = sites(src)
    assert s[("mutex_lock", 6)].atomic is None
    assert s[("g", 7)].atomic == "raw_spin_lock_irqsave"  # union after the if/else


def test_dead_branch_does_not_leak_into_union():
    src = ("void f(void)\n{\n\tspin_lock(&l);\n\tif (a) {\n\t\tspin_unlock(&l);\n\t\treturn;\n\t} else {\n"
           "\t\tspin_unlock(&l);\n\t}\n\tmutex_lock(&m);\n}\n")
    assert sites(src)[("mutex_lock", 10)].atomic is None


def test_guards():
    src = ("void f(void)\n{\n\tscoped_guard(spinlock_irqsave, &d->lock) {\n\t\tg();\n\t}\n\th();\n"
           "\tguard(mutex)(&d->m);\n\tk();\n}\n")
    r = scan(src)
    s = {x.name: x for x in r.sites}
    assert s["g"].atomic == "scoped_guard(spinlock_irqsave)"
    assert s["h"].atomic is None
    assert "guard(mutex)" in s and s["guard(mutex)"].top
    assert [(l.primitive, l.lock) for l in r.locks] == [
        ("scoped_guard(spinlock_irqsave)", "&d->lock"), ("guard(mutex)", "&d->m")]


def test_member_calls_are_not_markers():
    s = sites("void f(void)\n{\n\tops->schedule(x);\n\tdev.down(y);\n}\n")
    assert not s


def _sym(sid, start, end):
    path, name = sid.split(":")
    return {"id": sid, "name": name, "file": path, "start_line": start, "end_line": end}


def test_analyse_propagation_and_atomic():
    syms = [_sym("a.c:leaf", 1, 4), _sym("a.c:mid", 5, 9), _sym("a.c:top", 10, 14),
            _sym("a.c:cond", 15, 20), _sym("a.c:locked", 21, 26), _sym("a.c:helper", 27, 29)]
    src = {
        "a.c:leaf": "void leaf(void)\n{\n\tmight_sleep();\n}",
        "a.c:mid": "void mid(void)\n{\n\tleaf();\n\n}",
        "a.c:top": "void top(void)\n{\n\tif (x)\n\t\tmid();\n}",
        "a.c:cond": "void cond(void)\n{\n\tif (x)\n\t\tcond_resched();\n\n}",
        "a.c:locked": "void locked(void)\n{\n\tspin_lock(&l);\n\thelper();\n\tleaf();\n\tspin_unlock(&l);\n}",
        "a.c:helper": "void helper(void)\n{\n}",
    }
    scans = {s["id"]: cs.scan_body(cs.blank(src[s["id"]]), s["start_line"]) for s in syms}
    e = lambda a, b, line: {"caller": a, "callee": b, "callee_name": b.split(":")[1], "kind": "direct", "line": line}
    edges = [e("a.c:mid", "a.c:leaf", 7), e("a.c:top", "a.c:mid", 13),
             e("a.c:locked", "a.c:helper", 24), e("a.c:locked", "a.c:leaf", 25)]
    res = cs.analyse(syms, edges, scans)
    by = {x["id"]: x for x in res.entries}
    assert by["a.c:leaf"]["context"] == "mixed"          # sleeps, and called under spin_lock
    assert by["a.c:mid"]["evidence"] == [{"marker": "might_sleep", "line": 7, "via": "a.c:leaf"}]
    assert by["a.c:top"]["context"] == "may_sleep"       # mid sleeps unconditionally
    assert by["a.c:cond"]["context"] == "may_sleep"
    assert by["a.c:helper"] == {"id": "a.c:helper", "context": "atomic",
                                "evidence": [{"marker": "spin_lock", "line": 27, "via": "a.c:locked"}]}
    # locked: its leaf() call is inside its own region, so no inherited sleep
    assert by["a.c:locked"]["context"] == "unknown" and by["a.c:locked"]["locks"][0]["primitive"] == "spin_lock"


def test_fixture_slice_end_to_end(tmp_path):
    out = tmp_path / "ctx.json"
    rc = cs.main(["build", "--src", str(ROOT / "fixtures/src"),
                  "--symbols", str(SAMPLES / "symbols.sample.json"),
                  "--calls", str(SAMPLES / "calls.sample.json"), "--out", str(out)])
    assert rc == 0
    doc = json.loads(out.read_text())
    assert validate.validate_doc(doc) == []
    assert check_refs.check_doc(doc, "fixture") == []
    by = {x["id"]: x for x in doc["symbols"]}
    # Same marker as T0's hand-checked sample entry
    assert {"marker": "down_write", "line": 178} in by["fs/ext4/file.c:ext4_release_file"]["evidence"]
    _assert_lines_in_source(doc)


def _assert_lines_in_source(doc):
    """Every direct evidence/lock line is inside the function and spells the marker there."""
    syms = check_refs.known_symbols("fixture")
    for e in doc["symbols"]:
        s = syms[e["id"]]
        src = (ROOT / "fixtures/src" / s["file"]).read_text().split("\n")
        items = [(x["marker"], x["line"]) for x in e["evidence"] if "via" not in x]
        items += [(x["primitive"], x["line"]) for x in e.get("locks", [])]
        for marker, line in items:
            assert s["start_line"] <= line <= s["end_line"], (e["id"], marker, line)
            word = marker.split("(")[0] if "(" in marker else marker
            if marker.startswith(("guard(", "scoped_guard(")):
                word = marker.split("(")[1].rstrip(")")
            if line != s["start_line"]:   # primitive definitions use their own start line
                assert word in src[line - 1], (e["id"], marker, line, src[line - 1])


def test_committed_overlay_is_valid_and_reference_clean():
    doc = json.loads(COMMITTED.read_text())
    assert doc["overlay"] == "context" and doc["generated_by"]["task"] == "T14"
    assert validate.validate_doc(doc) == []
    assert check_refs.check_doc(doc, "fixture") == []
    sample_ids = set(check_refs.known_symbols("fixture"))
    for e in doc["symbols"]:
        for ev in e["evidence"]:
            assert "via" not in ev or ev["via"] in sample_ids
    _assert_lines_in_source(doc)


@pytest.mark.skipif(not (ROOT / "data/context.json").exists(), reason="full overlay not built")
def test_full_overlay_valid():
    doc = json.loads((ROOT / "data/context.json").read_text())
    assert doc["kernel"]["commit"] == cs.PIN
    assert len(doc["symbols"]) > 10000
