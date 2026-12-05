"""End-to-end tests against a real kernel repo. Skipped unless KERNEL_REPO points
at a clone holding the pinned commit (pipeline/T0/fetch_kernel.sh).

Run on the fixture slice and compare with fixtures/samples/tree.sample.json,
which T0 cut from the same commit: files, line counts, byte counts, languages
and dir totals must agree exactly.
"""
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "pipeline" / "T1"))
sys.path.insert(0, str(ROOT / "tools"))

from extract_tree import PINNED_COMMIT, Repo, build_tree  # noqa: E402

REPO = os.environ.get("KERNEL_REPO", "")
SAMPLE = json.loads((ROOT / "fixtures" / "samples" / "tree.sample.json").read_text())


def have_repo() -> bool:
    if not REPO or not Path(REPO).exists():
        return False
    r = subprocess.run(["git", "-C", REPO, "cat-file", "-e", PINNED_COMMIT + "^{commit}"],
                       capture_output=True)
    return r.returncode == 0


pytestmark = pytest.mark.skipif(not have_repo(), reason="KERNEL_REPO with the pinned commit not set")


@pytest.fixture(scope="module")
def slice_doc():
    return build_tree(Repo(REPO), PINNED_COMMIT, SAMPLE["scope"])


def test_slice_validates(slice_doc):
    import validate
    assert validate.validate_doc(slice_doc) == []


def test_slice_files_match_sample(slice_doc):
    def key(f):
        return (f["path"], f["dir"], f["lines"], f["bytes"], f["language"])
    assert [key(f) for f in slice_doc["files"]] == [key(f) for f in SAMPLE["files"]]


def test_slice_dirs_match_sample(slice_doc):
    def key(d):
        return (d["path"], d["files"], d["lines"])
    assert [key(d) for d in slice_doc["dirs"]] == [key(d) for d in SAMPLE["dirs"]]


def test_slice_kernel_identity(slice_doc):
    assert slice_doc["kernel"] == SAMPLE["kernel"]


def test_slice_maintainers_superset_of_sample(slice_doc):
    mine = [s["title"] for s in slice_doc["maintainers"]]
    theirs = [s["title"] for s in SAMPLE["maintainers"]]
    by_path = {f["path"]: f for f in slice_doc["files"]}
    for f in SAMPLE["files"]:
        want = {theirs[i] for i in f.get("maintainers", [])}
        got = {mine[i] for i in by_path[f["path"]].get("maintainers", [])}
        assert want <= got, f["path"]
