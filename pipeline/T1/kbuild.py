"""Static Kbuild parser: which directory Makefile selects a source, under which symbol.

No .config is evaluated (that is T2's job). For each directory Makefile (or
Kbuild, which kbuild prefers when both exist) we read top-level assignments

    obj-y / obj-m / obj-$(CONFIG_X) / lib-y / lib-$(CONFIG_X)   += a.o sub/b.o comp.o
    comp-y / comp-objs / comp-$(CONFIG_Y)                        += c.o d.o

and map each object to a source next to it (.c, then .S, then .rs).

Conditions:
  * 'y' for obj-y/obj-m/lib-y/comp-y/comp-objs, else the symbol without CONFIG_.
  * A member of a composite takes the composite's condition, and its own
    if it has one (bfq-iosched.o in bfq-y under obj-$(CONFIG_IOSCHED_BFQ)
    -> IOSCHED_BFQ).
  * Inside 'ifdef CONFIG_X', 'ifeq ($(CONFIG_X),y)' and 'ifneq ($(CONFIG_X),)'
    blocks the block's symbol is combined with ' && '. Assignments under any
    other conditional (else branches, ifeq on non-config variables) are skipped,
    because their condition can't be expressed as a Kconfig symbol.
"""
from __future__ import annotations

import posixpath
import re
from collections import defaultdict

ASSIGN_RE = re.compile(
    r"^([A-Za-z0-9_.-]+?)-(y|m|objs|\$\(CONFIG_([A-Za-z0-9_]+)\))\s*(?::=|\+=|\?=|=)\s*(.*)$")
TOP_LHS = ("obj", "lib")
SRC_EXTS = (".c", ".S", ".rs")

IF_CONFIG = [
    re.compile(r"^ifdef\s+CONFIG_([A-Za-z0-9_]+)$"),
    re.compile(r"^ifeq\s*\(\s*\$\(CONFIG_([A-Za-z0-9_]+)\)\s*,\s*y\s*\)$"),
    re.compile(r"^ifeq\s*\(\s*y\s*,\s*\$\(CONFIG_([A-Za-z0-9_]+)\)\s*\)$"),
    re.compile(r"^ifneq\s*\(\s*\$\(CONFIG_([A-Za-z0-9_]+)\)\s*,\s*\)$"),
]


def _join(a: str, b: str) -> str:
    if a == "y":
        return b
    if b == "y":
        return a
    return f"{a} && {b}"


def parse_makefile(text: str) -> list[tuple[str, str, list[str]]]:
    """(lhs, condition, tokens) for each assignment whose condition is expressible."""
    joined = re.sub(r"\\\n", " ", text)
    out: list[tuple[str, str, list[str]]] = []
    stack: list[str | None] = []  # symbol, or None for an unknown condition
    for line in joined.split("\n"):
        s = line.split("#", 1)[0].strip()
        if not s:
            continue
        if re.match(r"^(ifdef|ifndef|ifeq|ifneq)\b", s):
            sym = None
            for rx in IF_CONFIG:
                m = rx.match(s)
                if m:
                    sym = m.group(1)
                    break
            stack.append(sym)
            continue
        if re.match(r"^else\b", s):
            if stack:
                stack[-1] = None
            continue
        if s == "endif" or s.startswith("endif "):
            if stack:
                stack.pop()
            continue
        if any(x is None for x in stack):
            continue
        m = ASSIGN_RE.match(s)
        if not m:
            continue
        cond = m.group(3) or "y"
        for sym in reversed(stack):
            cond = _join(sym, cond)
        out.append((m.group(1), cond, m.group(4).split()))
    return out


def kbuild_map(makefile_path: str, text: str, existing: set[str] | frozenset[str]) -> dict[str, dict]:
    """Map source path -> {makefile, condition, object} for one directory Makefile."""
    d = posixpath.dirname(makefile_path)
    assigns = parse_makefile(text)
    members: dict[str, list[tuple[str, str]]] = defaultdict(list)
    for lhs, cond, toks in assigns:
        if lhs not in TOP_LHS:
            for t in toks:
                members[lhs].append((t, cond))
    result: dict[str, dict] = {}

    def source_for(obj: str) -> str | None:
        stem = posixpath.normpath(posixpath.join(d, obj[:-2])) if d else posixpath.normpath(obj[:-2])
        for ext in SRC_EXTS:
            if stem + ext in existing:
                return stem + ext
        return None

    def add(obj: str, cond: str, top: str, seen: frozenset = frozenset()):
        if not obj.endswith(".o"):
            return
        name = obj[:-2]
        if name in members and name not in seen:
            for sub, mcond in members[name]:
                add(sub, _join(cond, mcond), top, seen | {name})
            return
        src = source_for(obj)
        if src and src not in result:
            result[src] = {"makefile": makefile_path, "condition": cond, "object": top}

    for lhs, cond, toks in assigns:
        if lhs not in TOP_LHS:
            continue
        for t in toks:
            var = re.fullmatch(r"\$\(([A-Za-z0-9_.-]+)-(y|objs)\)", t)
            if var:
                for obj, mcond in members.get(var.group(1), []):
                    add(obj, _join(cond, mcond), obj)
                continue
            add(t, cond, t)
    return result
