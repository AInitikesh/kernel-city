"""MAINTAINERS parser and file matcher with scripts/get_maintainer.pl semantics.

Matching rules (from get_maintainer.pl, file_match_pattern and the F:/N:/X: loop):
  * An F:/X: pattern is turned into a regex: '.' is literal, '*' -> '.*', '?' -> '.'.
    It is matched at the start of the path ('^pattern', not anchored at the end).
  * A pattern ending in '/' matches everything below that directory.
  * Any other pattern matches only if the path and the pattern contain the same
    number of '/', so 'mm/*' covers mm/filemap.c but not mm/damon/core.c.
  * A pattern without glob characters that names a directory gets a '/' appended
    (get_maintainer does this with -d on the working tree; we use the git tree).
  * If any X: pattern matches, the section does not apply.
  * N: is a regex searched in the path.
  * Specificity: number of '/' in the F: pattern, +1 if it doesn't end in '/',
    -1 for patterns starting with '*' (THE REST); N: matches get 0. Sections are
    listed most specific first, ties in MAINTAINERS order.
K: (content keywords) is not evaluated: it needs file contents and is a
patch-matching heuristic, not ownership.
"""
from __future__ import annotations

import re
from collections import defaultdict

FIELD_RE = re.compile(r"^([A-Z]):\s*(.*)$")
GLOB_CHARS = "*?"


def parse_maintainers(text: str) -> list[dict]:
    """Return sections as {'title', 'fields': {letter: [values]}} in file order.

    The real file has a preamble; sections start after the 'Maintainers List'
    heading. Text without that heading (e.g. fixtures/MAINTAINERS.slice) is
    parsed from the top. A block is a section only if every line after the
    title is a 'X:' field line.
    """
    m = re.search(r"^Maintainers List\s*\n-+\s*\n", text, re.M)
    if m:
        text = text[m.end():]
    sections = []
    for block in re.split(r"\n[ \t]*\n", text):
        lines = [l.rstrip() for l in block.split("\n") if l.strip()]
        if len(lines) < 2 or FIELD_RE.match(lines[0]):
            continue
        matches = [FIELD_RE.match(l) for l in lines[1:]]
        if not all(matches):
            continue
        fields: dict[str, list[str]] = defaultdict(list)
        for fm in matches:
            fields[fm.group(1)].append(fm.group(2).strip())
        sections.append({"title": lines[0].strip(), "fields": dict(fields)})
    return sections


def person(text: str) -> dict:
    m = re.match(r'^\s*"?([^"<]*?)"?\s*<([^>]+)>', text)
    if m:
        return {"name": m.group(1).strip() or m.group(2), "email": m.group(2)}
    t = text.strip()
    if "@" in t and " " not in t:
        return {"name": t, "email": t}
    return {"name": t}


def section_json(sec: dict) -> dict:
    f = sec["fields"]
    out: dict = {"title": sec["title"]}
    if f.get("S"):
        out["status"] = f["S"][0]
    for key, letter in (("maintainers", "M"), ("reviewers", "R")):
        if f.get(letter):
            out[key] = [person(x) for x in f[letter]]
    for key, letter in (("lists", "L"), ("trees", "T")):
        if f.get(letter):
            out[key] = list(f[letter])
    out["files"] = list(f.get("F", []))
    if f.get("X"):
        out["excludes"] = list(f["X"])
    return out


class Pattern:
    __slots__ = ("raw", "rx", "slashes", "trailing", "specificity", "key")

    def __init__(self, raw: str, dirs: frozenset[str] | set[str] = frozenset()):
        p = raw.strip()
        if p.startswith("./"):
            p = p[2:]
        if not any(c in p for c in GLOB_CHARS) and not p.endswith("/") and p in dirs:
            p += "/"
        self.raw = p
        self.rx = re.compile("".join(
            ".*" if c == "*" else "." if c == "?" else re.escape(c) for c in p))
        self.slashes = p.count("/")
        self.trailing = p.endswith("/")
        spec = self.slashes + (0 if self.trailing else 1)
        self.specificity = -1 if p.startswith("*") else spec
        # Directory that every matching path must lie in (or below): the part of
        # the literal prefix before its last '/'. Used to index patterns.
        lit = p
        for i, c in enumerate(p):
            if c in GLOB_CHARS:
                lit = p[:i]
                break
        self.key = lit.rsplit("/", 1)[0] if "/" in lit else ""

    def match(self, path: str) -> bool:
        if not self.rx.match(path):
            return False
        return self.trailing or path.count("/") == self.slashes


def ancestors(path: str) -> list[str]:
    """'' plus every proper prefix directory of path ('a/b/c.c' -> '', 'a', 'a/b')."""
    parts = path.split("/")[:-1]
    return [""] + ["/".join(parts[: i + 1]) for i in range(len(parts))]


class Matcher:
    """Index of all F:/X:/N: patterns for fast per-path lookup."""

    def __init__(self, sections: list[dict], dirs: set[str] | frozenset[str] = frozenset()):
        self.sections = sections
        self.f_index: dict[str, list[tuple[int, Pattern]]] = defaultdict(list)
        self.x_index: dict[str, list[tuple[int, Pattern]]] = defaultdict(list)
        self.n_rx: list[tuple[int, re.Pattern]] = []
        self.bad_regex: list[tuple[str, str]] = []
        for i, sec in enumerate(sections):
            f = sec["fields"]
            for raw in f.get("F", []):
                pat = Pattern(raw, dirs)
                self.f_index[pat.key].append((i, pat))
            for raw in f.get("X", []):
                pat = Pattern(raw, dirs)
                self.x_index[pat.key].append((i, pat))
            for raw in f.get("N", []):
                try:
                    self.n_rx.append((i, re.compile(raw, re.X)))
                except re.error as e:
                    self.bad_regex.append((sec["title"], f"{raw}: {e}"))

    def match(self, path: str, use_n: bool = True) -> list[int]:
        """Section indexes covering path, most specific first."""
        keys = ancestors(path)
        excluded = {i for k in keys for i, p in self.x_index.get(k, ()) if p.match(path)}
        best: dict[int, int] = {}
        for k in keys:
            for i, p in self.f_index.get(k, ()):
                if i not in excluded and p.match(path):
                    if p.specificity > best.get(i, -2):
                        best[i] = p.specificity
        if use_n:
            for i, rx in self.n_rx:
                if i not in excluded and i not in best and rx.search(path):
                    best[i] = 0
        return sorted(best, key=lambda i: (-best[i], i))

    def match_dir(self, d: str) -> list[int]:
        """Sections whose F: patterns cover directory d as a whole.

        The directory is matched as the path 'd/' with the same rules, so
        'block/' and '*/' cover 'block', 'fs/*' covers 'fs' but not 'fs/ext4',
        and file patterns such as 'fs/ext4/file.c' never cover a directory.
        N: regexes are not used for directories.
        """
        return self.match(d + "/", use_n=False)
