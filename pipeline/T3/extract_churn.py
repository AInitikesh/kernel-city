#!/usr/bin/env python3
"""T3 history extractor: commits per file over a window, first and last tag.

    python3 pipeline/T3/extract_churn.py --repo $KERNEL_REPO --out data/churn.json
    python3 pipeline/T3/extract_churn.py --repo ... --from v7.4-rc4 --lines \\
        --paths mm block fs/ext4 'fs/*' --out /tmp/slice.json   # the fixture's window

Output validates against contracts/overlay.schema.json (overlay "churn").

Only commits and trees are read (``git log --raw --no-renames``), so a
``--filter=blob:none`` repo is enough. ``--lines`` adds lines_added/removed
from ``--numstat``; that needs blobs and lazily fetches them, so it is meant for
small windows or slices only.

Before reading anything the script checks the history is complete
(see verify_history): no shallow-boundary commit inside the window, no missing
trees, and (for the default window) the exact full-graph commit count. A
shallow cut inside the window silently drops commits and inflates churn.
Missing objects never trigger a lazy fetch here: the log runs with the
promisor remote disabled, so it fails instead of hanging for hours.

Per file (only files that exist at --to and were touched in the window):
  commits        non-merge commits touching the file (no rename following)
  authors        distinct author emails (counted, never stored)
  last_commit    12-hex id of the newest such commit (git log order)
  last_tag       earliest window tag containing last_commit, else null
  first_tag      earliest window tag whose tree has the path; null if the path
                 already exists at --from (it predates the window) or if no
                 window tag has it yet (added after the last tag)
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from collections import defaultdict
from fnmatch import fnmatchcase
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
COMMIT = "28a23309c8e40d651faf4cc3cc9b71458a11b987"
VERSION = "7.4-rc5"
# git describe undercounts in shallow repos; this is the full-graph value (T0 handoff).
DESCRIBE = "v7.4-rc5-539-g28a23309c8e4"
DEFAULT_FROM = "v7.0"
# Full-graph commit counts of <from>..COMMIT, merges included: GitHub GraphQL
# history.totalCount of COMMIT minus that of <from> (both count ancestors, and
# <from> is an ancestor of COMMIT). The compare API caps at 10000 so it can't check
# the big windows; for v7.4-rc4 it agrees (1660, as in T0's handoff).
# A mismatch means the local history is wrong.
EXPECTED_COUNTS = {
    "v7.0": 79671,
    "v7.1": 62396,
    "v7.2": 44563,
    "v7.3": 24303,
    "v7.4-rc4": 1660,
}
TAG_GLOB = "v7.*"
SCHEMA_VERSION = "1.0.0"


class Repo:
    def __init__(self, path: str):
        self.path = path

    def run(self, *args: str, offline: bool = False, check: bool = True) -> subprocess.CompletedProcess:
        cmd = ["git", "-C", self.path, "-c", "core.quotePath=false"]
        if offline:
            # Point the partial-clone promisor at a remote that doesn't exist, so a
            # missing object is an error instead of a silent one-object fetch.
            cmd += ["-c", "extensions.partialClone=kc-offline-no-such-remote"]
        env = dict(os.environ, GIT_TERMINAL_PROMPT="0")
        p = subprocess.run(cmd + list(args), capture_output=True, text=True, env=env,
                           errors="surrogateescape")
        if check and p.returncode != 0:
            raise SystemExit(f"error: git {' '.join(args[:4])}... failed:\n{p.stderr.strip()[:2000]}")
        return p

    def git(self, *args: str, offline: bool = False) -> str:
        return self.run(*args, offline=offline).stdout

    def ok(self, *args: str) -> bool:
        return self.run(*args, check=False).returncode == 0

    def git_dir(self) -> Path:
        return Path(self.path) / self.git("rev-parse", "--git-dir").strip()


def unquote(path: str) -> str:
    """Undo git's C-style quoting of unusual paths ("a\\tb")."""
    if not (path.startswith('"') and path.endswith('"')):
        return path
    raw = path[1:-1].encode("latin-1", "backslashreplace").decode("unicode_escape")
    return raw.encode("latin-1").decode("utf-8", "surrogateescape")


def in_paths(path: str, specs: list[str]) -> bool:
    """Match like the T0 slice: 'dir' or 'dir/' is recursive, globs match one level."""
    if not specs:
        return True
    for s in specs:
        if any(c in s for c in "*?["):
            if fnmatchcase(path, s) and "/" not in path[len(s.split("*")[0]):]:
                return True
        elif path == s.rstrip("/") or path.startswith(s.rstrip("/") + "/"):
            return True
    return False


def pathspec(specs: list[str]) -> list[str]:
    return [f":(glob){s}" if any(c in s for c in "*?[") else s for s in specs]


# ---------------------------------------------------------------- history checks

def verify_history(repo: Repo, frm: str, to: str, expect: int | None) -> dict:
    """Refuse to continue unless frm..to is complete. Returns facts for provenance."""
    window = repo.git("rev-list", f"{frm}..{to}").split()
    shallow_file = repo.git_dir() / "shallow"
    shallow = set(shallow_file.read_text().split()) if shallow_file.exists() else set()
    inside = shallow & set(window)
    if inside:
        raise SystemExit(f"error: {len(inside)} shallow-boundary commits lie inside {frm}..{to[:12]}; "
                         f"their parents are missing, so churn would be wrong. Run "
                         f"pipeline/T3/fetch_history.sh <repo> {frm}")
    if expect is not None and len(window) != expect:
        raise SystemExit(f"error: {frm}..{to[:12]} has {len(window)} commits locally, expected "
                         f"{expect} (full graph). History is incomplete or the window is wrong.")
    boundary = [l[1:] for l in repo.git("rev-list", "--boundary", f"{frm}..{to}").split() if l.startswith("-")]
    missing = [l[1:] for l in repo.git("rev-list", "--objects", "--filter=blob:none", "--missing=print",
                                       f"{frm}..{to}").splitlines() if l.startswith("?")]
    if boundary:
        missing += [l[1:] for l in repo.git("rev-list", "--objects", "--filter=blob:none", "--missing=print",
                                            "--no-walk", *boundary).splitlines() if l.startswith("?")]
    if missing:
        raise SystemExit(f"error: {len(missing)} trees missing in {frm}..{to[:12]} (e.g. {missing[0]}). "
                         f"Run pipeline/T3/fetch_history.sh <repo> {frm}")
    return {"commits_in_window": len(window), "shallow": bool(shallow), "count_checked": expect is not None}


# ---------------------------------------------------------------- tags

def window_tags(repo: Repo, frm: str, to: str, glob: str) -> list[str]:
    """Tags matching glob whose commit lies in frm..to, oldest first (by ancestry depth)."""
    in_window = set(repo.git("rev-list", f"{frm}..{to}").split())
    tags = []
    for line in repo.git("for-each-ref", "--format=%(refname:short) %(objectname) %(*objectname)",
                         f"refs/tags/{glob}").splitlines():
        name, obj, peeled = (line.split() + [""])[:3]
        c = peeled or obj
        if c in in_window:
            tags.append((name, c))
    # Mainline tags form a chain, so ancestor count orders them strictly.
    depth = {c: int(repo.git("rev-list", "--count", f"{frm}..{c}")) for _, c in tags}
    tags.sort(key=lambda t: depth[t[1]])
    return [n for n, _ in tags]


def commit_tag_map(repo: Repo, frm: str, tags: list[str]) -> dict[str, str]:
    """commit -> earliest tag in `tags` that contains it."""
    out: dict[str, str] = {}
    prev = frm
    for t in tags:
        for c in repo.git("rev-list", f"{prev}..{t}").split():
            out.setdefault(c, t)
        prev = t
    return out


def tree_paths(repo: Repo, rev: str, specs: list[str], regular_only: bool = False) -> set[str]:
    """Paths of blobs at `rev`. With regular_only, only modes 100644/100755: symlinks
    (120000) and submodules are left out, as T1's tree.json leaves them out (T18)."""
    # ls-tree takes no :(glob) magic: list each glob's literal directory, filter below.
    prefixes = sorted({s.split("*")[0].split("?")[0].split("[")[0].rpartition("/")[0] or "."
                       if any(c in s for c in "*?[") else s for s in specs})
    out = repo.git("ls-tree", "-r", rev, "--", *prefixes, offline=True)
    paths = set()
    for line in out.splitlines():
        meta, _, p = line.partition("\t")
        if regular_only and meta.split(" ", 1)[0] not in ("100644", "100755"):
            continue
        p = unquote(p)
        if in_paths(p, specs):
            paths.add(p)
    return paths


# ---------------------------------------------------------------- log

def read_log(repo: Repo, frm: str, to: str, specs: list[str], lines: bool):
    """Yield (commit, author_email, [(path, added|None, removed|None)])."""
    # --full-history: with a pathspec, plain log prunes side branches TREESAME at the merge.
    args = ["log", "--no-merges", "--no-renames", "--full-history", "--format=@%H %ae"]
    args += ["--numstat"] if lines else ["--raw", "--no-abbrev"]
    args += [f"{frm}..{to}", "--", *pathspec(specs)]
    # --raw needs only trees: run offline. --numstat needs blobs: allow lazy fetch.
    text = repo.git(*args, offline=not lines)
    cur = None
    for line in text.splitlines():
        if line.startswith("@"):
            if cur:
                yield cur
            h, _, email = line[1:].partition(" ")
            cur = (h, email.lower(), [])
        elif not line.strip() or cur is None:
            continue
        elif line.startswith(":"):                       # :100644 100644 a b M\tpath
            cur[2].append((unquote(line.split("\t", 1)[1]), None, None))
        else:                                            # added\tremoved\tpath
            a, r, p = line.split("\t", 2)
            cur[2].append((unquote(p), None if a == "-" else int(a), None if r == "-" else int(r)))
    if cur:
        yield cur


def extract(repo: Repo, frm: str, to: str, specs: list[str], lines: bool, tag_glob: str,
            expect: int | None) -> dict:
    to_full = repo.git("rev-parse", f"{to}^{{commit}}").strip()
    facts = verify_history(repo, frm, to_full, expect)
    tags = window_tags(repo, frm, to_full, tag_glob)
    tag_of = commit_tag_map(repo, frm, tags)
    existing = tree_paths(repo, to_full, specs, regular_only=True)
    at_from = tree_paths(repo, frm, specs)

    churn: dict[str, dict] = {}
    authors: dict[str, set] = defaultdict(set)
    for commit, email, changes in read_log(repo, frm, to_full, specs, lines):
        for path, add, rem in changes:
            if path not in existing or not in_paths(path, specs):
                continue
            c = churn.get(path)
            if c is None:
                c = churn[path] = {"path": path, "commits": 0, "last_commit": commit}
                if lines:
                    c["lines_added"] = c["lines_removed"] = 0
            c["commits"] += 1
            if lines and add is not None:
                c["lines_added"] += add
                c["lines_removed"] += rem
            authors[path].add(email)

    # first_tag: earliest window tag whose tree contains the path, for paths new in the window
    new_paths = {p for p in churn if p not in at_from}
    first_tag: dict[str, str] = {}
    remaining = set(new_paths)
    for t in tags:
        if not remaining:
            break
        have = tree_paths(repo, t, specs) & remaining
        for p in have:
            first_tag[p] = t
        remaining -= have

    files = []
    for path in sorted(churn):
        c = churn[path]
        lc = c["last_commit"]
        c["authors"] = len(authors[path])
        c["first_tag"] = first_tag.get(path)
        c["last_tag"] = tag_of.get(lc)
        c["last_commit"] = lc[:12]
        files.append(c)

    scope = " ".join(specs) if specs else "the whole tree"
    prov = (f"git log --no-merges --no-renames {'--numstat' if lines else '--raw'} {frm}..{to_full[:12]} "
            f"over {scope}; {facts['commits_in_window']} commits in the window (merges included), "
            f"history checked complete (no shallow boundary inside, no missing trees"
            f"{', count matches the full graph' if facts['count_checked'] else ''}). Only files present "
            f"at {to_full[:12]} are listed; renames are not followed. first_tag is null for files that "
            f"already exist at {frm} or are not yet in a tag. Author emails are counted, not stored.")
    return {
        "contract": "overlay",
        "schema_version": SCHEMA_VERSION,
        "kernel": {"version": VERSION, "commit": to_full, "describe": DESCRIBE} if to_full == COMMIT
                  else {"version": VERSION, "commit": to_full},
        "overlay": "churn",
        "generated_by": {"task": "T3", "tool": "pipeline/T3/extract_churn.py", "provenance": prov},
        "window": {"from": frm, "to": to_full, "tags": tags},
        "files": files,
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--repo", required=True, help="kernel repo (pipeline/T0/fetch_kernel.sh + T3/fetch_history.sh)")
    ap.add_argument("--from", dest="frm", default=DEFAULT_FROM, help="exclusive lower bound (tag)")
    ap.add_argument("--to", default=COMMIT, help="inclusive upper bound (default: the pinned commit)")
    ap.add_argument("--paths", nargs="*", default=[], help="limit to these dirs / one-level globs")
    ap.add_argument("--lines", action="store_true", help="add lines_added/removed (needs blobs)")
    ap.add_argument("--tags", default=TAG_GLOB, help="glob of tags to report (default v7.*)")
    ap.add_argument("--expect-count", type=int, default=None,
                    help="required commit count of the window (default: built-in table)")
    ap.add_argument("--out", default=str(ROOT / "data" / "churn.json"))
    a = ap.parse_args(argv)

    repo = Repo(a.repo)
    expect = a.expect_count if a.expect_count is not None else (
        EXPECTED_COUNTS.get(a.frm) if a.to in (COMMIT, COMMIT[:12]) else None)
    doc = extract(repo, a.frm, a.to, a.paths, a.lines, a.tags, expect)
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {out}: {len(doc['files'])} files, window {a.frm}..{doc['window']['to'][:12]}, "
          f"tags {', '.join(doc['window']['tags']) or '-'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
