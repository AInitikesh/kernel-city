#!/usr/bin/env python3
"""T1 tree extractor: files, dirs, line counts, MAINTAINERS and Kconfig -> tree.json.

    python3 pipeline/T1/extract_tree.py --repo $KERNEL_REPO --out data/tree.json
    python3 pipeline/T1/extract_tree.py --repo $KERNEL_REPO --scope mm/ --scope fs/* --out x.json

Everything is read from git objects at the pinned commit (git ls-tree and
git cat-file), never from a working tree, so the output depends only on the
commit. In a partial (blob:none) clone the needed blobs are fetched first in
one request. Output is deterministic: same commit, same bytes.

What is counted:
  * files = regular blobs (modes 100644/100755). Symlinks (120000) and
    submodules (160000) are skipped and counted in generated_by.skipped.
  * lines = number of '\\n', plus one if the last line has no newline.
  * dirs = every directory that contains a counted file (the root is not listed).
  * maintainers: see maintainers.py (get_maintainer.pl semantics). Only sections
    that cover at least one listed file or dir are kept, in MAINTAINERS order.
  * kbuild: see kbuild.py (static, no .config).
  * kconfig: every file whose name starts with 'Kconfig', see kconfig.py.
"""
from __future__ import annotations

import argparse
import json
import posixpath
import subprocess
import sys
import threading
import time
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from kbuild import kbuild_map  # noqa: E402
from kconfig import parse_kconfig  # noqa: E402
from maintainers import Matcher, Pattern, parse_maintainers, section_json  # noqa: E402

PINNED_COMMIT = "28a23309c8e40d651faf4cc3cc9b71458a11b987"
# git describe undercounts in a shallow clone (536 instead of 539); this is the
# value from the full graph, verified by T0 (docs/handoff/T0.md).
PINNED_DESCRIBE = "v7.4-rc5-539-g28a23309c8e4"
SCHEMA_VERSION = "1.0.0"
TOOL = "pipeline/T1/extract_tree.py"


def log(msg: str) -> None:
    print(f"[T1] {msg}", file=sys.stderr, flush=True)


# ---------------------------------------------------------------- classification

def language(path: str) -> str:
    """Same mapping as the T0 fixture cutter, so slice output matches the sample."""
    name = path.rsplit("/", 1)[-1]
    ext = name.rsplit(".", 1)[-1] if "." in name else ""
    if ext == "c":
        return "c"
    if ext == "h":
        return "c-header"
    if ext == "S":
        return "asm"
    if ext == "rs":
        return "rust"
    if name.startswith("Kconfig"):
        return "kconfig"
    if name in ("Makefile", "Kbuild") or name.startswith("Makefile."):
        return "makefile"
    if ext in ("sh", "py", "pl", "awk"):
        return "script"
    if ext in ("rst", "txt"):
        return "doc"
    if ext in ("dts", "dtsi"):
        return "dts"
    return "other"


def count_lines(data: bytes) -> int:
    return data.count(b"\n") + (1 if data and not data.endswith(b"\n") else 0)


def in_scope(path: str, scope: list[Pattern]) -> bool:
    return not scope or any(p.match(path) for p in scope)


def is_kbuild_file(path: str) -> bool:
    return posixpath.basename(path) in ("Makefile", "Kbuild")


def is_kconfig_file(path: str) -> bool:
    return posixpath.basename(path).startswith("Kconfig")


# ---------------------------------------------------------------- git

class Repo:
    def __init__(self, path: str):
        self.path = path

    def git(self, *args: str, input: bytes | None = None) -> bytes:
        return subprocess.run(["git", "-C", self.path, *args], input=input,
                              check=True, capture_output=True).stdout

    def text(self, *args: str) -> str:
        return self.git(*args).decode()

    def ls_tree(self, commit: str) -> list[tuple[str, str, str, str]]:
        """(mode, type, sha, path) for every entry, recursively.

        No '-l': sizes would make git fetch every missing blob one at a time in
        a partial clone. Sizes come from the blob stream instead.
        """
        out = self.git("ls-tree", "-r", "-z", "--full-tree", commit)
        rows = []
        for rec in out.split(b"\0"):
            if not rec:
                continue
            meta, path = rec.split(b"\t", 1)
            mode, typ, sha = meta.split()
            rows.append((mode.decode(), typ.decode(), sha.decode(), path.decode()))
        return rows

    def missing(self, commit: str) -> set[str]:
        out = self.git("rev-list", "--objects", "--missing=print", f"{commit}^{{tree}}")
        return {l[1:] for l in out.decode().split("\n") if l.startswith("?")}

    def prefetch(self, shas: list[str], attempts: int = 4) -> None:
        if not shas:
            return
        log(f"fetching {len(shas)} missing blobs in one request")
        data = "".join(s + "\n" for s in shas).encode()
        for i in range(attempts):
            try:
                self.git("-c", "fetch.negotiationAlgorithm=noop", "fetch", "origin",
                         "--no-tags", "--no-write-fetch-head", "--recurse-submodules=no",
                         "--filter=blob:none", "--stdin", input=data)
                return
            except subprocess.CalledProcessError as e:
                log(f"fetch attempt {i + 1} failed: {e.stderr.decode(errors='replace')[-300:]}")
                time.sleep(5)
        raise SystemExit("could not fetch blobs; rerun or fetch them manually")

    def stream_blobs(self, shas: list[str]):
        """Yield (sha, bytes) for shas, in order, through one cat-file --batch."""
        proc = subprocess.Popen(["git", "-C", self.path, "cat-file", "--batch"],
                                stdin=subprocess.PIPE, stdout=subprocess.PIPE)

        def feed():
            try:
                for s in shas:
                    proc.stdin.write(s.encode() + b"\n")
                proc.stdin.close()
            except BrokenPipeError:
                pass

        t = threading.Thread(target=feed, daemon=True)
        t.start()
        out = proc.stdout
        for s in shas:
            header = out.readline().split()
            if len(header) < 3 or header[1] == b"missing":
                proc.kill()
                raise SystemExit(f"missing object {s}; run without --no-prefetch")
            size = int(header[2])
            data = out.read(size)
            out.read(1)
            yield s, data
        t.join()
        proc.wait()

    def is_shallow(self) -> bool:
        return self.text("rev-parse", "--is-shallow-repository").strip() == "true"


def kernel_version(makefile: str) -> str:
    vals = {}
    for line in makefile.split("\n"):
        for key in ("VERSION", "PATCHLEVEL", "SUBLEVEL", "EXTRAVERSION"):
            if line.startswith(key) and "=" in line and key not in vals:
                lhs, rhs = line.split("=", 1)
                if lhs.strip() == key:
                    vals[key] = rhs.strip()
    return f"{vals.get('VERSION', '?')}.{vals.get('PATCHLEVEL', '?')}{vals.get('EXTRAVERSION', '')}"


# ---------------------------------------------------------------- build

def build_tree(repo: Repo, commit: str, scope_raw: list[str], prefetch: bool = True,
               describe: str | None = None) -> dict:
    commit = repo.text("rev-parse", f"{commit}^{{commit}}").strip()
    entries = repo.ls_tree(commit)
    all_dirs = set()
    for _, _, _, p in entries:
        d = posixpath.dirname(p)
        while d and d not in all_dirs:
            all_dirs.add(d)
            d = posixpath.dirname(d)
    scope = [Pattern(s, all_dirs) for s in scope_raw]

    skipped = {"symlinks": 0, "submodules": 0}
    files: list[tuple[str, str]] = []  # path, sha
    for mode, typ, sha, path in entries:
        if typ == "commit":
            skipped["submodules"] += in_scope(path, scope)
            continue
        if typ != "blob":
            continue
        if mode == "120000":
            skipped["symlinks"] += in_scope(path, scope)
            continue
        if in_scope(path, scope):
            files.append((path, sha))
    files.sort()
    by_path_sha = dict(files)
    tree_sha = {p: s for m, t, s, p in entries if t == "blob"}
    log(f"{len(files)} files in scope at {commit[:12]}")

    # Blobs we need contents of: every in-scope file, plus MAINTAINERS and Makefile.
    extra = [p for p in ("MAINTAINERS", "Makefile") if p not in by_path_sha]
    want = sorted({s for _, s in files} | {tree_sha[p] for p in extra})
    if prefetch:
        missing = repo.missing(commit)
        repo.prefetch(sorted(set(want) & missing))

    keep_text = {p for p, _ in files if is_kbuild_file(p) or is_kconfig_file(p)}
    keep_text |= {"MAINTAINERS", "Makefile"}
    keep_sha = {tree_sha[p]: p for p in keep_text if p in tree_sha}
    lines_by_sha: dict[str, int] = {}
    bytes_by_sha: dict[str, int] = {}
    texts: dict[str, str] = {}
    for sha, data in repo.stream_blobs(want):
        lines_by_sha[sha] = count_lines(data)
        bytes_by_sha[sha] = len(data)
        if sha in keep_sha:
            texts[sha] = data.decode("utf-8", errors="replace")

    def text_of(path: str) -> str:
        return texts[tree_sha[path]]

    # MAINTAINERS
    sections = parse_maintainers(text_of("MAINTAINERS"))
    matcher = Matcher(sections, all_dirs)
    if matcher.bad_regex:
        log(f"{len(matcher.bad_regex)} N: patterns are not valid Python regexes and were skipped")

    # Kbuild: nearest Makefile wins, so process the deepest directories first.
    existing = frozenset(by_path_sha)
    kb_files: dict[str, str] = {}
    for p in by_path_sha:
        if is_kbuild_file(p):
            d = posixpath.dirname(p)
            # kbuild prefers Kbuild over Makefile in the same directory
            if d not in kb_files or posixpath.basename(p) == "Kbuild":
                kb_files[d] = p
    kbuild: dict[str, dict] = {}
    for d in sorted(kb_files, key=lambda x: (-x.count("/") - (1 if x else 0), x)):
        for src, info in kbuild_map(kb_files[d], text_of(kb_files[d]), existing).items():
            kbuild.setdefault(src, info)

    # Kconfig
    kconfig: list[dict] = []
    for p in sorted(by_path_sha):
        if is_kconfig_file(p):
            kconfig.extend(parse_kconfig(p, text_of(p)))

    # Files and dirs
    out_files = []
    dir_files: dict[str, int] = defaultdict(int)
    dir_lines: dict[str, int] = defaultdict(int)
    used_sections: set[int] = set()
    file_secs: dict[str, list[int]] = {}
    for path, sha in files:
        n = lines_by_sha[sha]
        d = posixpath.dirname(path)
        while d:
            dir_files[d] += 1
            dir_lines[d] += n
            d = posixpath.dirname(d)
        secs = matcher.match(path)
        file_secs[path] = secs
        used_sections.update(secs)
    dir_secs = {d: matcher.match_dir(d) for d in dir_files}
    for secs in dir_secs.values():
        used_sections.update(secs)
    remap = {old: new for new, old in enumerate(sorted(used_sections))}

    for path, sha in files:
        rec = {"path": path, "dir": posixpath.dirname(path), "lines": lines_by_sha[sha],
               "bytes": bytes_by_sha[sha], "language": language(path)}
        if file_secs[path]:
            rec["maintainers"] = [remap[i] for i in file_secs[path]]
        if path in kbuild:
            rec["kbuild"] = kbuild[path]
        out_files.append(rec)

    out_dirs = []
    for d in sorted(dir_files):
        rec = {"path": d, "files": dir_files[d], "lines": dir_lines[d]}
        if dir_secs[d]:
            rec["maintainers"] = [remap[i] for i in dir_secs[d]]
        out_dirs.append(rec)

    if describe is None:
        if commit == PINNED_COMMIT and repo.is_shallow():
            describe = PINNED_DESCRIBE
        else:
            try:
                describe = repo.text("describe", "--tags", commit).strip()
            except subprocess.CalledProcessError:
                describe = None

    kernel = {"version": kernel_version(text_of("Makefile")), "commit": commit}
    if describe:
        kernel["describe"] = describe

    doc = {
        "contract": "tree",
        "schema_version": SCHEMA_VERSION,
        "kernel": kernel,
        "generated_by": {
            "task": "T1",
            "tool": TOOL,
            "provenance": (
                "git ls-tree -r at the pinned commit; line and byte counts from the blobs via "
                "git cat-file --batch; MAINTAINERS matched with get_maintainer.pl F:/N:/X: "
                "semantics (K: not evaluated), sections ordered most specific first; Kbuild "
                "from every directory Makefile/Kbuild, statically (no .config; ifdef CONFIG_ "
                "blocks folded into the condition, other conditional blocks skipped); Kconfig "
                "from every Kconfig* file, own 'depends on' lines only."),
            "skipped": skipped,
            "counts": {"files": len(out_files), "dirs": len(out_dirs),
                       "maintainers": len(remap), "kconfig": len(kconfig),
                       "kbuild": sum(1 for f in out_files if "kbuild" in f),
                       "lines": sum(f["lines"] for f in out_files)},
        },
    }
    if scope_raw:
        doc["scope"] = list(scope_raw)
    doc["files"] = out_files
    doc["dirs"] = out_dirs
    doc["maintainers"] = [section_json(sections[i]) for i in sorted(used_sections)]
    doc["kconfig"] = kconfig
    return doc


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", required=True, help="kernel git repo (pipeline/T0/fetch_kernel.sh)")
    ap.add_argument("--commit", default=PINNED_COMMIT)
    ap.add_argument("--out", required=True)
    ap.add_argument("--scope", action="append", default=[],
                    help="F:-style pattern to limit the tree ('mm/', 'fs/*'); repeatable")
    ap.add_argument("--no-prefetch", action="store_true", help="don't fetch missing blobs first")
    ap.add_argument("--describe", help="override git describe (shallow clones undercount)")
    args = ap.parse_args(argv)

    if not Path(args.repo, ".git").exists() and not Path(args.repo, "HEAD").exists():
        raise SystemExit(f"{args.repo} is not a git repo; fetch it with pipeline/T0/fetch_kernel.sh")
    t0 = time.time()
    doc = build_tree(Repo(args.repo), args.commit, args.scope, not args.no_prefetch, args.describe)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_suffix(out.suffix + ".tmp")
    tmp.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n")
    tmp.replace(out)
    c = doc["generated_by"]["counts"]
    log(f"wrote {out} ({out.stat().st_size / 1e6:.1f} MB): {c['files']} files, {c['dirs']} dirs, "
        f"{c['lines']} lines, {c['maintainers']} sections, {c['kconfig']} kconfig, "
        f"{c['kbuild']} kbuild in {time.time() - t0:.0f}s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
