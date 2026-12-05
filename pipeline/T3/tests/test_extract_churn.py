"""Tests for pipeline/T3/extract_churn.py.

Unit tests build a tiny git repo with tags. The fixture test runs against the
real kernel repo (KERNEL_REPO, default /home/.../kernel-src-28a2330) and is
skipped when it isn't there.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(ROOT / "tools"))

import extract_churn as ec  # noqa: E402
from validate import validate_doc  # noqa: E402

ENV = dict(os.environ, GIT_AUTHOR_DATE="2026-01-01T00:00:00Z", GIT_COMMITTER_DATE="2026-01-01T00:00:00Z",
           GIT_CONFIG_GLOBAL="/dev/null", GIT_CONFIG_SYSTEM="/dev/null")


def g(repo: Path, *args: str, author: str = "a@x.org") -> str:
    env = dict(ENV, GIT_AUTHOR_NAME="A", GIT_AUTHOR_EMAIL=author, GIT_COMMITTER_NAME="C",
               GIT_COMMITTER_EMAIL="c@x.org")
    return subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True,
                          text=True, env=env).stdout


def commit(repo: Path, files: dict[str, str | None], msg: str, author: str = "a@x.org") -> str:
    for p, content in files.items():
        f = repo / p
        if content is None:
            g(repo, "rm", "-q", p)
            continue
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(content)
        g(repo, "add", p)
    g(repo, "commit", "-q", "-m", msg, author=author)
    return g(repo, "rev-parse", "HEAD").strip()


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    """
    v1: mm/a.c, mm/b.c, fs/x.c
    c1: edit mm/a.c (alice)           -> tag v2
    c2: add mm/new.c, edit mm/a.c (bob)  -> tag v3
    c3: edit mm/new.c, delete mm/b.c (alice), add fs/sub/y.c
    side branch from v2 merged after c3: edit fs/x.c (carol)
    """
    r = tmp_path / "r"
    r.mkdir()
    g(r, "init", "-q", "-b", "main")
    commit(r, {"mm/a.c": "1\n", "mm/b.c": "1\n", "fs/x.c": "1\n"}, "base")
    g(r, "tag", "v1")
    commit(r, {"mm/a.c": "1\n2\n"}, "c1", author="alice@x.org")
    g(r, "tag", "-a", "-m", "v2", "v2")          # annotated: must be peeled
    commit(r, {"mm/new.c": "n\n", "mm/a.c": "1\n2\n3\n"}, "c2", author="bob@x.org")
    g(r, "tag", "v3")
    g(r, "switch", "-q", "-c", "side", "v2")
    side = commit(r, {"fs/x.c": "1\nside\n"}, "side", author="carol@x.org")
    g(r, "switch", "-q", "main")
    commit(r, {"mm/new.c": "n\nm\n", "mm/b.c": None, "fs/sub/y.c": "y\n"}, "c3", author="Alice@x.org")
    g(r, "merge", "-q", "--no-ff", "-m", "merge side", "side")
    assert side
    return r


def run(repo: Path, **kw) -> dict:
    args = dict(frm="v1", to="main", specs=[], lines=False, tag_glob="v*", expect=None)
    args.update(kw)
    return ec.extract(ec.Repo(str(repo)), args["frm"], args["to"], args["specs"], args["lines"],
                      args["tag_glob"], args["expect"])


def by_path(doc: dict) -> dict[str, dict]:
    return {f["path"]: f for f in doc["files"]}


def test_counts_tags_and_schema(repo: Path):
    doc = run(repo)
    assert validate_doc(doc) == []
    assert doc["window"]["tags"] == ["v2", "v3"]
    f = by_path(doc)
    assert set(f) == {"mm/a.c", "mm/new.c", "fs/x.c", "fs/sub/y.c"}   # mm/b.c deleted: not listed
    assert f["mm/a.c"]["commits"] == 2 and f["mm/a.c"]["authors"] == 2
    assert f["mm/a.c"]["first_tag"] is None                          # exists at v1
    assert f["mm/a.c"]["last_tag"] == "v3"
    assert f["mm/new.c"]["commits"] == 2
    assert f["mm/new.c"]["authors"] == 2                             # alice + bob (email case-folded)
    assert f["mm/new.c"]["first_tag"] == "v3"
    assert f["mm/new.c"]["last_tag"] is None                         # last change after v3
    assert f["fs/sub/y.c"]["first_tag"] is None and f["fs/sub/y.c"]["last_tag"] is None
    assert f["fs/x.c"]["commits"] == 1                               # merge commit not counted
    assert len(f["fs/x.c"]["last_commit"]) == 12
    assert "lines_added" not in f["mm/a.c"]


def test_symlinks_skipped(repo: Path):
    """T1's tree.json has no symlinks, so churn must not list them (T18)."""
    (repo / "mm/link.c").symlink_to("a.c")
    g(repo, "add", "mm/link.c")
    g(repo, "commit", "-q", "-m", "link")
    f = by_path(run(repo))
    assert "mm/link.c" not in f and "mm/a.c" in f


def test_lines(repo: Path):
    f = by_path(run(repo, lines=True))
    assert f["mm/a.c"]["lines_added"] == 2 and f["mm/a.c"]["lines_removed"] == 0
    assert f["mm/new.c"]["lines_added"] == 2


def test_paths_filter_one_level_glob(repo: Path):
    f = by_path(run(repo, specs=["mm", "fs/*"]))
    assert set(f) == {"mm/a.c", "mm/new.c", "fs/x.c"}              # fs/sub/y.c not one level


def test_window_from_later_tag(repo: Path):
    doc = run(repo, frm="v2")
    assert doc["window"]["tags"] == ["v3"]
    f = by_path(doc)
    assert f["mm/a.c"]["commits"] == 1
    assert f["fs/x.c"]["commits"] == 1                               # side branch based on v2


def test_count_mismatch_refused(repo: Path):
    with pytest.raises(SystemExit, match="expected"):
        run(repo, expect=999)
    n = int(g(repo, "rev-list", "--count", "v1..main"))
    assert run(repo, expect=n)["files"]


def test_shallow_boundary_inside_window_refused(repo: Path, tmp_path: Path):
    shallow = tmp_path / "shallow"
    subprocess.run(["git", "clone", "-q", "--depth=2", "--no-single-branch", f"file://{repo}", str(shallow)],
                   check=True, env=ENV, capture_output=True)
    g(shallow, "fetch", "-q", "--depth=2", "origin", "refs/tags/*:refs/tags/*")
    with pytest.raises(SystemExit, match="shallow-boundary"):
        run(shallow, to="origin/main")


def test_quoted_paths():
    assert ec.unquote('"a\\tb.c"') == "a\tb.c"
    assert ec.unquote("plain.c") == "plain.c"
    assert ec.in_paths("fs/read_write.c", ["fs/*"])
    assert not ec.in_paths("fs/ext4/file.c", ["fs/*"])
    assert ec.in_paths("fs/ext4/file.c", ["fs/ext4/"])


# ---------------------------------------------------------------- real kernel

KERNEL_REPO = os.environ.get("KERNEL_REPO", "/home/nbhad/claude/kernel-src-28a2330")


def _have_kernel() -> bool:
    p = subprocess.run(["git", "-C", KERNEL_REPO, "cat-file", "-e", f"{ec.COMMIT}^{{commit}}"],
                       capture_output=True)
    return p.returncode == 0


@pytest.mark.skipif(not _have_kernel(), reason="kernel repo not fetched")
def test_matches_fixture_sample_on_slice():
    """T3 on T0's slice and window must agree with T0's independently made sample."""
    sample = json.loads((ROOT / "fixtures/samples/overlay.churn.sample.json").read_text())
    doc = ec.extract(ec.Repo(KERNEL_REPO), "v7.4-rc4", ec.COMMIT, ["mm", "block", "fs/ext4", "fs/*"],
                     False, "v7.*", 1660)
    assert validate_doc(doc) == []
    assert doc["window"]["tags"] == sample["window"]["tags"]
    ours, theirs = by_path(doc), by_path(sample)
    assert set(ours) == set(theirs)
    for p, t in theirs.items():
        for k in ("commits", "authors", "last_commit", "last_tag", "first_tag"):
            assert ours[p][k] == t[k], (p, k)
    # Files added inside the window get a tag (20 fs/ext4 KUnit files, all new in
    # v7.4-rc5; T18 fixed the sample, which had null); everything else stays null.
    at_from = ec.tree_paths(ec.Repo(KERNEL_REPO), "v7.4-rc4", ["mm", "block", "fs/ext4", "fs/*"])
    for p, f in ours.items():
        assert (f["first_tag"] is None) == (p in at_from), p
    assert sum(f["first_tag"] == "v7.4-rc5" for f in ours.values()) == 20
