"""Fixtures are verbatim from the pinned tree and every reference in the samples resolves."""
import hashlib
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
FIX = ROOT / "fixtures"
sys.path.insert(0, str(ROOT / "tools"))
import check_refs  # noqa: E402

MANIFEST = json.loads((FIX / "manifest.json").read_text())


def blob_id(data: bytes) -> str:
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


def test_manifest_pinned():
    assert MANIFEST["kernel"]["commit"] == "28a23309c8e40d651faf4cc3cc9b71458a11b987"


# vendored_asm (T23): arm64 entry-path files outside the slice, so not in tree.sample.json
VENDORED_ALL = MANIFEST["vendored"] + MANIFEST.get("vendored_asm", [])


@pytest.mark.parametrize("entry", VENDORED_ALL, ids=lambda e: e["path"])
def test_vendored_file_is_verbatim(entry):
    data = (FIX / "src" / entry["path"]).read_bytes()
    assert blob_id(data) == entry["blob"], "file differs from the git blob at the pinned commit"


def test_no_unlisted_vendored_files():
    listed = {e["path"] for e in VENDORED_ALL}
    present = {str(p.relative_to(FIX / "src")) for p in (FIX / "src").rglob("*") if p.is_file()}
    assert present == listed


def test_vendored_files_are_in_tree_sample():
    tree = json.loads((FIX / "samples" / "tree.sample.json").read_text())
    by_path = {f["path"]: f for f in tree["files"]}
    for e in MANIFEST["vendored"]:
        assert by_path[e["path"]]["lines"] == e["lines"]
        assert by_path[e["path"]]["bytes"] == e["bytes"]


def test_fixture_slice_is_small():
    total = sum(p.stat().st_size for p in FIX.rglob("*") if p.is_file())
    assert total < 3_000_000, f"fixtures/ is {total} bytes"


def test_maintainers_excerpt_matches_tree_sample():
    tree = json.loads((FIX / "samples" / "tree.sample.json").read_text())
    text = (FIX / "MAINTAINERS.slice").read_text()
    for sec in tree["maintainers"]:
        assert sec["title"] + "\n" in text


@pytest.mark.parametrize("path", sorted((FIX / "samples").glob("*.json")), ids=lambda p: p.name)
def test_sample_references_exist(path):
    assert check_refs.check_doc(json.loads(path.read_text()), "fixture") == []
