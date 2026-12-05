"""Kconfig symbol parser (one file at a time, no 'source' following needed:
every Kconfig* file in the tree is parsed on its own).

For each 'config'/'menuconfig' entry: name, type, first prompt, line, and the
raw 'depends on' expressions joined with ' && ' (an expression containing
'||' is parenthesised when there is more than one, to keep its meaning). Help text is skipped by
indentation, so prose inside help never looks like an attribute. Dependencies
inherited from enclosing 'if'/'menu' blocks are not added (depends_on is the
entry's own lines only, as the contract says).
"""
from __future__ import annotations

import re

ENTRY_RE = re.compile(r"^\s*(?:menu)?config\s+([A-Za-z0-9_]+)\s*(?:#.*)?$")
TYPE_RE = re.compile(r'^(bool|tristate|string|int|hex)(?:\s+"((?:[^"\\]|\\.)*)"|\s+\'([^\']*)\')?')
DEF_RE = re.compile(r"^def_(bool|tristate)\b")
PROMPT_RE = re.compile(r'^prompt\s+"((?:[^"\\]|\\.)*)"')
DEPENDS_RE = re.compile(r"^depends\s+on\s+(.*?)\s*(?:#.*)?$")
HELP_RE = re.compile(r"^(help|---help---)\s*$")
END_RE = re.compile(r"^(menu|endmenu|if|endif|choice|endchoice|source|rsource|osource|orsource|comment|mainmenu)\b")


def _indent(line: str) -> int:
    return len(line.expandtabs(8)) - len(line.expandtabs(8).lstrip())


def parse_kconfig(path: str, text: str) -> list[dict]:
    syms: list[dict] = []
    cur: dict | None = None
    lines = text.split("\n")
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]
        lineno = i + 1
        # join continuation lines
        while line.endswith("\\") and i + 1 < n:
            i += 1
            line = line[:-1].rstrip() + " " + lines[i].strip()
        i += 1
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        m = ENTRY_RE.match(line)
        if m:
            cur = {"name": m.group(1), "type": "unknown", "defined_in": path, "line": lineno}
            syms.append(cur)
            continue
        if HELP_RE.match(s):
            # skip help text: lines indented deeper than the first help line
            help_indent = None
            while i < n:
                t = lines[i]
                if not t.strip():
                    i += 1
                    continue
                ind = _indent(t)
                if help_indent is None:
                    if ind <= _indent(line):
                        break
                    help_indent = ind
                if ind < help_indent:
                    break
                i += 1
            continue
        if END_RE.match(s):
            cur = None
            continue
        if cur is None:
            continue
        m = TYPE_RE.match(s)
        if m:
            cur["type"] = m.group(1)
            prompt = m.group(2) if m.group(2) is not None else m.group(3)
            if prompt and "prompt" not in cur:
                cur["prompt"] = prompt
            continue
        m = DEF_RE.match(s)
        if m:
            cur["type"] = m.group(1)
            continue
        m = PROMPT_RE.match(s)
        if m:
            cur.setdefault("prompt", m.group(1))
            continue
        m = DEPENDS_RE.match(s)
        if m:
            cur.setdefault("_deps", []).append(m.group(1))
            deps = cur["_deps"]
            cur["depends_on"] = deps[0] if len(deps) == 1 else " && ".join(
                f"({d})" if "||" in d else d for d in deps)
            continue
    for s in syms:
        s.pop("_deps", None)
    return syms
