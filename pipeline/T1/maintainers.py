"""MAINTAINERS parser and file matcher with scripts/get_maintainer.pl semantics.

Matching rules (from the get_maintainer.pl at the pinned commit: the MAINTAINERS
reader, file_match_pattern and the F:/N:/X: loop in get_maintainers):
  * An F:/X: pattern is turned into a regex: '.' is literal, '**' -> '(?:.*)',
    '*' -> '.*', '?' -> '.', anything else (e.g. '[ch]') is passed through as
    regex. It is matched at the start of the path ('^pattern', no end anchor).
  * A pattern ending in '/' matches everything below that directory.
  * Any other pattern matches only if the path and the pattern contain the same
    number of '/' (or the pattern contains '**'), so 'mm/*' covers
    mm/filemap.c but not mm/damon/core.c.
  * A pattern that names a directory gets a '/' appended (get_maintainer does
    this with -d on the converted pattern, so only for patterns without '.',
    '*' or '?'; we test against the git tree's directories).
  * 'THE REST' is dropped when another matching section has a mailing list
    (L: not marked subscribers-only), as get_maintainer does by default.
  * If any X: pattern matches, the section does not apply.
  * N: is a regex searched in the path.
  * Specificity: number of '/' in the F: pattern, +1 if it doesn't end in '/',
    -1 for patterns starting with '*' (THE REST); N: matches get 0. When several
    lines of one section match, the last one in the section decides. Sections are
    listed most specific first. get_maintainer breaks ties in Perl hash order
    (random); we break them in MAINTAINERS order, so output is deterministic.
K: (content keywords) is not evaluated: it needs file contents and is a
patch-matching heuristic, not ownership.
"""
from __future__ import annotations

import re
from collections import defaultdict

FIELD_RE = re.compile(r"^([A-Z]):\s*(.*)$")
GLOB_CHARS = "*?["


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
        sections.append({"title": lines[0].strip(), "fields": dict(fields),
                         "lines": [(fm.group(1), fm.group(2).strip()) for fm in matches]})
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


def _to_regex(p: str) -> re.Pattern:
    rx = p.replace(".", "\\.").replace("**", "\0").replace("*", ".*").replace("?", ".")
    rx = rx.replace("\0", "(?:.*)")
    try:
        return re.compile(rx)
    except re.error:
        return re.compile("".join(".*" if c == "*" else "." if c == "?" else re.escape(c) for c in p))


class Pattern:
    __slots__ = ("raw", "rx", "deep", "slashes", "trailing", "specificity", "key")

    def __init__(self, raw: str, dirs: frozenset[str] | set[str] = frozenset()):
        p = raw.strip()
        if p.startswith("./"):
            p = p[2:]
        if not any(c in p for c in "*?.") and not p.endswith("/") and p in dirs:
            p += "/"
        self.raw = p
        self.rx = _to_regex(p)
        self.deep = "**" in p
        self.slashes = p.count("/")
        self.trailing = p.endswith("/")
        spec = self.slashes + (0 if self.trailing else 1)
        self.specificity = -1 if p.startswith("*") else spec  # '*' and '**' alike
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
        return self.trailing or self.deep or path.count("/") == self.slashes


def ancestors(path: str) -> list[str]:
    """'' plus every proper prefix directory of path ('a/b/c.c' -> '', 'a', 'a/b')."""
    parts = path.split("/")[:-1]
    return [""] + ["/".join(parts[: i + 1]) for i in range(len(parts))]


class Matcher:
    """Index of all F:/X:/N: patterns for fast per-path lookup."""

    def __init__(self, sections: list[dict], dirs: set[str] | frozenset[str] = frozenset()):
        self.sections = sections
        # entries are (section index, line order within the section, pattern)
        self.f_index: dict[str, list[tuple[int, int, Pattern]]] = defaultdict(list)
        self.x_index: dict[str, list[tuple[int, int, Pattern]]] = defaultdict(list)
        self.n_rx: list[tuple[int, int, re.Pattern]] = []
        self.bad_regex: list[tuple[str, str]] = []
        self.the_rest = next((i for i, s in enumerate(sections) if s["title"] == "THE REST"), None)
        self.has_list = {i for i, s in enumerate(sections)
                         if any("subscribers-only" not in l for l in s["fields"].get("L", []))}
        for i, sec in enumerate(sections):
            lines = sec.get("lines") or [(k, v) for k, vs in sec["fields"].items() for v in vs]
            for order, (letter, raw) in enumerate(lines):
                if letter == "F":
                    pat = Pattern(raw, dirs)
                    self.f_index[pat.key].append((i, order, pat))
                elif letter == "X":
                    pat = Pattern(raw, dirs)
                    self.x_index[pat.key].append((i, order, pat))
                elif letter == "N":
                    try:
                        self.n_rx.append((i, order, re.compile(raw, re.X)))
                    except re.error as e:
                        self.bad_regex.append((sec["title"], f"{raw}: {e}"))

    def match(self, path: str, use_n: bool = True) -> list[int]:
        """Section indexes covering path, most specific first."""
        return [i for i, _ in self.match_scored(path, use_n)]

    def match_scored(self, path: str, use_n: bool = True) -> list[tuple[int, int]]:
        """(section index, specificity) covering path, most specific first.

        As in get_maintainer, a section's specificity is that of its *last*
        matching F:/N: line (each match overwrites the previous one).
        """
        keys = ancestors(path)
        excluded = {i for k in keys for i, _, p in self.x_index.get(k, ()) if p.match(path)}
        last: dict[int, tuple[int, int]] = {}  # section -> (line order, specificity)
        for k in keys:
            for i, order, p in self.f_index.get(k, ()):
                if i not in excluded and p.match(path) and order > last.get(i, (-1, 0))[0]:
                    last[i] = (order, p.specificity)
        if use_n:
            for i, order, rx in self.n_rx:
                if i not in excluded and order > last.get(i, (-1, 0))[0] and rx.search(path):
                    last[i] = (order, 0)
        if self.the_rest in last and any(i in self.has_list for i in last if i != self.the_rest):
            del last[self.the_rest]
        return [(i, last[i][1]) for i in sorted(last, key=lambda i: (-last[i][1], i))]

    def match_dir(self, d: str) -> list[int]:
        """Sections whose F: patterns cover directory d as a whole.

        The directory is matched as the path 'd/' with the same rules, so
        'block/' and '*/' cover 'block', 'fs/*' covers 'fs' but not 'fs/ext4',
        and file patterns such as 'fs/ext4/file.c' never cover a directory.
        N: regexes are not used for directories.
        """
        return self.match(d + "/", use_n=False)
