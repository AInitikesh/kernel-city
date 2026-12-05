"""T6 layout engine tests. Fixture tests always run; real-tree tests need data/tree.json."""
import copy
import json
import random
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "pipeline" / "T6"))
sys.path.insert(0, str(ROOT / "tools"))

import layout_engine as L  # noqa: E402
from build_layout import main as cli  # noqa: E402
from check_refs import check_doc  # noqa: E402
from checks import check_layout, check_stable  # noqa: E402
from validate import validate_doc  # noqa: E402

TREE = json.loads((ROOT / "fixtures" / "samples" / "tree.sample.json").read_text())
REAL_TREE = ROOT / "data" / "tree.json"
GB = {"task": "T6", "tool": "pipeline/T6/build_layout.py"}


def build(*inputs):
    return L.build_layouts(list(inputs), GB)


@pytest.fixture(scope="module")
def pin():
    return build((None, TREE))[0]


# ---------------------------------------------------------------- sizes

def test_footprint_classes_monotonic_and_min_one():
    prev = 0
    for n in [0, 1, 10, 50, 100, 500, 1000, 5000, 10**4, 10**5, 10**6, 10**8]:
        s = L.footprint(n)
        assert s in L.SIZE_CLASSES and s >= 1 and s >= prev
        prev = s
    assert L.footprint(0) == 1.0


def test_footprint_absorbs_small_changes():
    # most +/-2% line changes keep the size class
    same = sum(L.footprint(n) == L.footprint(int(n * 1.02)) for n in range(50, 20000, 37))
    assert same / len(range(50, 20000, 37)) > 0.9


def test_height_monotonic_positive():
    hs = [L.height(n) for n in (0, 1, 100, 10000)]
    assert hs == sorted(hs) and hs[0] > 0


# ---------------------------------------------------------------- packing

@pytest.mark.parametrize("seed", range(5))
def test_skyline_no_overlap_and_within_width(seed):
    rnd = random.Random(seed)
    sizes = [(rnd.choice([1, 1.5, 2, 3, 8, 20]), rnd.choice([1, 2, 5, 13])) for _ in range(200)]
    sizes.sort(key=lambda s: (-s[1], -s[0]))
    pos, uw, ud = L.pack(sizes)
    rects = [(x, z, x + w, z + d) for (x, z), (w, d) in zip(pos, sizes)]
    for r in rects:
        assert r[0] >= 0 and r[1] >= 0 and r[2] <= uw + 1e-9 and r[3] <= ud + 1e-9
    for i in range(len(rects)):
        for j in range(i + 1, len(rects)):
            a, b = rects[i], rects[j]
            assert not (a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]), (i, j)
    assert sum(w * d for w, d in sizes) / (uw * ud) > 0.7


def test_pack_edge_cases():
    assert L.pack([]) == ([], 0.0, 0.0)
    assert L.pack([(3.0, 2.0)]) == ([(0.0, 0.0)], 3.0, 2.0)


# ---------------------------------------------------------------- fixture layout

def test_fixture_layout_valid_and_reference_clean(pin):
    assert validate_doc(pin) == []
    assert check_doc(pin) == []
    assert check_layout(pin) == []


def test_every_file_and_dir_once(pin):
    assert sorted(b["path"] for b in pin["buildings"]) == sorted(f["path"] for f in TREE["files"])
    assert sorted(d["path"] for d in pin["districts"]) == sorted(d["path"] for d in TREE["dirs"])
    assert len({b["path"] for b in pin["buildings"]}) == len(pin["buildings"])


def test_sizes_follow_lines(pin):
    lines = {f["path"]: f["lines"] for f in TREE["files"]}
    for b in pin["buildings"]:
        assert b["w"] == b["d"] == L.footprint(lines[b["path"]])
        assert b["height"] == L.height(lines[b["path"]])


def test_kernel_block_and_no_tag(pin):
    assert pin["kernel"] == TREE["kernel"]
    assert "tag" not in pin
    assert pin["generated_by"]["params"]["union_of"] == ["pin"]


def test_deterministic(pin):
    again = build((None, copy.deepcopy(TREE)))[0]
    assert json.dumps(again) == json.dumps(pin)
    # input order of files does not matter
    shuffled = copy.deepcopy(TREE)
    random.Random(1).shuffle(shuffled["files"])
    assert json.dumps(build((None, shuffled))[0]) == json.dumps(pin)


def test_districts_nest_and_buildings_inside(pin):
    plots = {d["path"]: d for d in pin["districts"]}
    for b in pin["buildings"]:
        d = plots[b["district"]]
        assert d["x"] <= b["x"] - b["w"] / 2 and b["x"] + b["w"] / 2 <= d["x"] + d["w"]
        assert d["z"] <= b["z"] - b["d"] / 2 and b["z"] + b["d"] / 2 <= d["z"] + d["d"]


# ---------------------------------------------------------------- stability across tags

def derived_tag_tree(seed: int, drop: float = 0.15, grow: float = 0.3):
    """A SYNTHETIC 'other tag' for tests only: fixture files with some dropped,
    some line counts changed, and one invented file. Never written to data/."""
    rnd = random.Random(seed)
    t = copy.deepcopy(TREE)
    files = []
    for f in t["files"]:
        if rnd.random() < drop:
            continue
        if rnd.random() < grow:
            f["lines"] = max(0, int(f["lines"] * rnd.uniform(0.3, 3.0)))
        files.append(f)
    files.append({"path": "mm/synthetic_new_file.c", "dir": "mm", "lines": 4321, "bytes": 1, "language": "c"})
    t["files"] = files
    return t


@pytest.mark.parametrize("seed", range(3))
def test_positions_identical_across_tags(seed):
    tag = derived_tag_tree(seed)
    a, b = build((None, TREE), ("vX", tag))
    assert validate_doc(a) == [] and validate_doc(b) == []
    assert check_layout(a) == [] and check_layout(b) == []
    assert check_stable(a, b) == []
    assert b["tag"] == "vX" and "tag" not in a
    # the pin layout does not show the tag-only file; the tag layout does
    assert "mm/synthetic_new_file.c" not in {x["path"] for x in a["buildings"]}
    assert "mm/synthetic_new_file.c" in {x["path"] for x in b["buildings"]}
    # dropped files leave their slot empty in the tag layout
    assert len(b["buildings"]) == len(tag["files"])


def test_footprint_never_exceeds_slot_across_tags():
    tag = derived_tag_tree(7, grow=1.0)
    a, b = build((None, TREE), ("vX", tag))
    # check_layout already rules out overlaps in each; also overlay both and check none collide
    merged = copy.deepcopy(a)
    seen = {x["path"] for x in a["buildings"]}
    for x in b["buildings"]:
        if x["path"] not in seen:
            merged["buildings"].append(x)
        else:
            i = next(i for i, y in enumerate(merged["buildings"]) if y["path"] == x["path"])
            if x["w"] > merged["buildings"][i]["w"]:
                merged["buildings"][i] = x
    for d in b["districts"]:
        if d["path"] not in {y["path"] for y in merged["districts"]}:
            merged["districts"].append(d)
    assert check_layout(merged) == []


def test_three_inputs_share_one_union():
    t1, t2 = derived_tag_tree(1), derived_tag_tree(2)
    a, b, c = build((None, TREE), ("v1", t1), ("v2", t2))
    assert check_stable(a, b) == [] and check_stable(a, c) == [] and check_stable(b, c) == []
    assert a["generated_by"]["params"]["union_of"] == ["pin", "v1", "v2"]


def test_cli_writes_pin_and_tags(tmp_path):
    tag = tmp_path / "tree-vX.json"
    tag.write_text(json.dumps(derived_tag_tree(3)))
    out = tmp_path / "layout.json"
    assert cli(["--tree", str(ROOT / "fixtures/samples/tree.sample.json"), "--out", str(out),
                "--tag", f"vX={tag}", "--tag-dir", str(tmp_path / "layout")]) == 0
    a = json.loads(out.read_text())
    b = json.loads((tmp_path / "layout" / "vX.json").read_text())
    assert validate_doc(a) == [] and validate_doc(b) == [] and check_stable(a, b) == []


def test_cli_rejects_bad_tag(tmp_path):
    with pytest.raises(SystemExit):
        cli(["--tree", str(ROOT / "fixtures/samples/tree.sample.json"), "--out", str(tmp_path / "x.json"),
             "--tag", "novalue"])


# ---------------------------------------------------------------- real tree (local only)

@pytest.mark.skipif(not REAL_TREE.exists(), reason="data/tree.json not built (make data-T1)")
def test_real_tree_layout_sound():
    tree = json.loads(REAL_TREE.read_text())
    doc = build((None, tree))[0]
    assert len(doc["buildings"]) == len(tree["files"])
    assert len(doc["districts"]) == len(tree["dirs"])
    assert check_layout(doc) == []
    b = doc["bounds"]
    w, d = b["max_x"] - b["min_x"], b["max_z"] - b["min_z"]
    assert 0.6 < w / d < 1.6
