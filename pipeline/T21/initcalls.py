"""T21: the exact initcall model, from the linked vmlinux (pure functions, no tools run here).

Inputs are the text outputs of the LLVM tools in T2's image (see extract.py dump):

- ``nm.txt``       ``llvm-nm -n --defined-only vmlinux``: the section markers
  (``__initcall_start``, ``__initcall<N>_start``, ``__initcall_end``,
  ``__con_initcall_start``/``_end``), the ``__initcall__kmod_*`` entry symbols and
  the function symbols the entries point at.
- ``initdata.txt`` ``llvm-objdump -s -j .init.data vmlinux``: the raw bytes of
  the initcall arrays.
- ``archive.txt``  ``llvm-objdump -t vmlinux.a``: which object (and which input
  section, e.g. ``.initcall6s.init``) defines each entry symbol.

arm64 has CONFIG_HAVE_ARCH_PREL32_RELOCATIONS, so every array entry is an
``initcall_entry_t``: a signed 32-bit offset from the entry's own address to the
function (include/linux/init.h, ``.long fn - .``). Order within a level is the
address order of the entries, which is link order. Nothing here is guessed from
names: the function is the symbol at entry + offset; the entry symbol's name is
only used to cross-check it, to read the macro's source line, and to find the object.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

# The runtime levels, in the order the kernel runs them (init/main.c):
# do_pre_smp_initcalls() runs [__initcall_start, __initcall0_start), then
# do_initcalls() runs initcall_levels[0..7], each [__initcall<N>_start, next start),
# and console_init() (kernel/printk/printk.c) runs [__con_initcall_start, _end).
# Level 5's range also holds .initcallrootfs.init (INIT_CALLS in vmlinux.lds.h).
LEVELS = [
    # id, name (initcall_level_names / trace_initcall_level), start marker, end marker
    ("early", "early", "__initcall_start", "__initcall0_start"),
    ("0", "pure", "__initcall0_start", "__initcall1_start"),
    ("1", "core", "__initcall1_start", "__initcall2_start"),
    ("2", "postcore", "__initcall2_start", "__initcall3_start"),
    ("3", "arch", "__initcall3_start", "__initcall4_start"),
    ("4", "subsys", "__initcall4_start", "__initcall5_start"),
    ("5", "fs", "__initcall5_start", "__initcall6_start"),
    ("6", "device", "__initcall6_start", "__initcall7_start"),
    ("7", "late", "__initcall7_start", "__initcall_end"),
    ("console", "console", "__con_initcall_start", "__con_initcall_end"),
]
# Which function runs each level, and the call through the pointer inside it.
RUNNERS = {
    "do_one_initcall": {"file": "init/main.c", "call": r"\bfn\s*\(\s*\)",
                        "levels": ["early", "0", "1", "2", "3", "4", "5", "6", "7"]},
    "console_init": {"file": "kernel/printk/printk.c", "call": r"\bcall\s*\(\s*\)",
                     "levels": ["console"]},
}
# Entry-name suffixes per runtime level (init.h: __define_initcall(fn, id) pastes id;
# the _sync variants use "<N>s"; rootfs_initcall uses "rootfs"; console "con").
SUFFIXES = {
    "early": ["early"], "console": ["con"],
    **{str(n): [f"{n}s", str(n)] for n in range(8)},
}
SUFFIXES["5"] = ["rootfss", "rootfs", "5s", "5"]
ENTRY_RE = re.compile(r"^__initcall__kmod_(?P<mod>.+?)__(?P<counter>\d+)_(?P<line>\d+)_(?P<rest>.+)$")
NM_RE = re.compile(r"^([0-9a-fA-F]+)\s+(\S)\s+(\S+)$")
SECTION_FOR_SUFFIX = {"early": ".initcallearly.init", "con": ".con_initcall.init"}
# Identifiers that can start a line but are not the registering macro.
NOT_MACROS = {"static", "int", "void", "if", "return", "while", "for", "sizeof", "__init", "__initdata"}


@dataclass
class Nm:
    by_name: dict[str, int] = field(default_factory=dict)
    by_addr: dict[int, list[tuple[str, str]]] = field(default_factory=dict)  # addr -> [(type, name)]


def parse_nm(text: str) -> Nm:
    nm = Nm()
    for line in text.splitlines():
        m = NM_RE.match(line.strip())
        if not m:
            continue
        addr, typ, name = int(m.group(1), 16), m.group(2), m.group(3)
        nm.by_name.setdefault(name, addr)
        nm.by_addr.setdefault(addr, []).append((typ, name))
    return nm


def parse_hexdump(text: str, lo: int, hi: int) -> bytes:
    """Bytes [lo, hi) from ``llvm-objdump -s`` output (address, then up to 4 groups of hex)."""
    out = bytearray(hi - lo)
    seen = 0
    for line in text.splitlines():
        parts = line.split()
        if len(parts) < 2 or not re.fullmatch(r"[0-9a-f]{8,16}", parts[0]):
            continue
        addr = int(parts[0], 16)
        if addr + 16 <= lo or addr >= hi:
            continue
        data = bytearray()
        for g in parts[1:5]:
            if not re.fullmatch(r"(?:[0-9a-f]{2}){1,4}", g):
                break
            data += bytes.fromhex(g)
        for i, b in enumerate(data):
            a = addr + i
            if lo <= a < hi:
                out[a - lo] = b
                seen += 1
    if seen != hi - lo:
        raise ValueError(f"hexdump covers {seen} of {hi - lo} bytes in [{lo:#x}, {hi:#x})")
    return bytes(out)


def parse_archive_syms(text: str) -> dict[str, tuple[str, str]]:
    """``llvm-objdump -t vmlinux.a`` -> {entry symbol: (object path, input section)}."""
    res: dict[str, tuple[str, str]] = {}
    obj = None
    hdr = re.compile(r"^\S+\((?P<obj>[^()]+)\):\s+file format")
    for line in text.splitlines():
        m = hdr.match(line)
        if m:
            obj = m.group("obj")
            continue
        if "__initcall__kmod_" not in line or obj is None:
            continue
        parts = line.split()
        name = parts[-1]
        sec = next((p for p in parts if p.startswith((".initcall", ".con_initcall"))), None)
        if name.startswith("__initcall__kmod_") and sec:
            if name in res and res[name] != (obj, sec):
                raise ValueError(f"entry symbol {name} defined in {res[name][0]} and {obj}")
            res[name] = (obj, sec)
    return res


def split_entry(name: str, level: str) -> dict | None:
    """Split an entry symbol given the runtime level its address is in.

    ``__initcall__kmod_<modname>__<counter>_<line>_<fn><id>``; <id> is known from
    the level (and tells sync / rootfs apart), so a function name ending in a digit
    is not ambiguous.
    """
    m = ENTRY_RE.match(name)
    if not m:
        return None
    rest = m.group("rest")
    for suf in SUFFIXES[level]:
        if rest.endswith(suf) and len(rest) > len(suf):
            return {"modname": m.group("mod"), "line": int(m.group("line")),
                    "function": rest[: -len(suf)], "id": suf}
    return None


def section_of_id(suffix: str) -> str:
    return SECTION_FOR_SUFFIX.get(suffix, f".initcall{suffix}.init")


def macro_on_line(line_text: str, fn: str) -> str | None:
    """The registering macro spelled on the entry's source line, e.g. module_init."""
    for m in re.finditer(r"\b([A-Za-z_][A-Za-z0-9_]*)\s*\(", line_text):
        name = m.group(1)
        if name in NOT_MACROS or name == fn:
            continue
        return name
    return None


def macro_arg(stmt: str, macro: str) -> str | None:
    """First argument of the macro call in the statement, if it is a plain identifier
    (module_platform_driver(foo_driver) -> foo_driver)."""
    m = re.search(r"\b" + re.escape(macro) + r"\s*\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*[,)]", stmt)
    return m.group(1) if m else None


def read_entries(nm: Nm, hexdump: str) -> list[dict]:
    """Every initcall entry in vmlinux, in run order, with the function it points at."""
    entries = []
    for lid, lname, start, end in LEVELS:
        if start not in nm.by_name or end not in nm.by_name:
            continue  # e.g. no console initcalls in this build
        lo, hi = nm.by_name[start], nm.by_name[end]
        if hi < lo or (hi - lo) % 4:
            raise ValueError(f"bad range {start}..{end}: {lo:#x}..{hi:#x}")
        raw = parse_hexdump(hexdump, lo, hi)
        for pos in range((hi - lo) // 4):
            ea = lo + 4 * pos
            off = int.from_bytes(raw[4 * pos: 4 * pos + 4], "little", signed=True)
            fa = (ea + off) & 0xFFFFFFFFFFFFFFFF
            names = [n for _t, n in nm.by_addr.get(ea, []) if n.startswith("__initcall__kmod_")]
            funcs = [n for t, n in nm.by_addr.get(fa, []) if t in "tTwW" and not n.startswith("$")]
            entries.append({"level": lid, "level_name": lname, "position": pos,
                            "entry_address": ea, "function_address": fa,
                            "entry_symbols": names, "function_symbols": funcs})
    return entries


def resolve_symbol(fn: str, file: str | None, line: int | None, by_file_name: dict) -> str | None:
    """symbols.json id of fn in file: the last definition that starts before the macro line."""
    if not file:
        return None
    cands = by_file_name.get((file, fn), [])
    if not cands:
        return None
    if len(cands) == 1 or line is None:
        return cands[0]["id"]
    before = [s for s in cands if s["start_line"] <= line]
    return max(before or cands, key=lambda s: s["start_line"])["id"]


def call_line(src_lines: list[str], start: int, end: int, pattern: str) -> int | None:
    rx = re.compile(pattern)
    for i in range(start, end + 1):
        if i - 1 < len(src_lines) and rx.search(src_lines[i - 1]):
            return i
    return None


def parse_deps(cmd_text: str, src_prefix: str) -> list[str]:
    """Source-tree files (.c/.h) an object was built from, from its .cmd deps_ list, in order."""
    m = re.search(r"^deps_\S+\s*:=(.*?)(?:\n\s*\n|\Z)", cmd_text, re.S | re.M)
    if not m:
        return []
    out = []
    pre = src_prefix.rstrip("/") + "/"
    for tok in m.group(1).replace("\\\n", " ").split():
        if tok.startswith("$(") or tok.endswith(")") or not tok.endswith((".c", ".h")):
            continue
        if tok.startswith(pre) and tok[len(pre):] not in out:
            out.append(tok[len(pre):])
    return out


def line_registers(line_text: str, fn: str) -> bool:
    """Does this source line register fn? Either it names fn, or it calls a macro whose
    first argument is a prefix of fn (module_platform_driver(foo_driver) -> foo_driver_init)."""
    if re.search(r"\b" + re.escape(fn) + r"\b", line_text):
        return True
    for m in re.finditer(r"\b[A-Za-z_][A-Za-z0-9_]*\s*\(\s*([A-Za-z_][A-Za-z0-9_]*)", line_text):
        arg = m.group(1)
        if fn.startswith(arg) and len(arg) >= 3:
            return True
    # module_cpu_feature_match(AES, aes_init) -> cpu_feature_match_AES_init
    m = MACRO_CALL.match(line_text)
    if m:
        args = re.findall(r"[A-Za-z_][A-Za-z0-9_]*", line_text[m.end():])
        if any(len(a) >= 3 and re.search(r"(^|_)" + re.escape(a) + r"(_|$)", fn) for a in args):
            return True
    return False


def renamed_by_define(lines: list[str], fn: str) -> str | None:
    """'#define old fn' in the main source (compat_binfmt_elf.c renames init_elf_binfmt)."""
    rx = re.compile(r"^\s*#\s*define\s+([A-Za-z_][A-Za-z0-9_]*)\s+" + re.escape(fn) + r"\s*$")
    for ln in lines:
        m = rx.match(ln)
        if m:
            return m.group(1)
    return None


def statement_at(lines: list[str], line: int, back: int = 6) -> str | None:
    """The text of the statement that ends on `line` (1-based): a macro invocation can span
    lines, and __LINE__ then names its last line. Earlier lines are added while they don't
    end a previous statement or block."""
    if not 0 < line <= len(lines):
        return None
    parts = [lines[line - 1]]
    k = line - 1
    while k > 0 and len(parts) <= back:
        prev = lines[k - 1].rstrip()
        if not prev or prev.endswith((";", "}", "{", "*/")) or prev.lstrip().startswith("#"):
            break
        parts.insert(0, prev)
        k -= 1
    return " ".join(p.strip() for p in parts)


MACRO_CALL = re.compile(r"^\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(")


def pick_file(fn: str, line: int | None, candidates: list[str], lines_of, has_symbol) -> tuple[str | None, str, str | None]:
    """The file whose line `line` holds the initcall macro for fn, and that statement.

    candidates: the object's main source first, then its deps. __LINE__ in the entry
    name is the line in the file where the macro was used, which may be a .c or .h
    included by the main source (kernel/sched/build_utility.c includes isolation.c).
    Returns (file, how, statement). how is, from strongest to weakest:
    "symbol+line" (fn is defined in the file and the statement registers it),
    "line" (the statement names fn, or a macro whose first argument starts fn),
    "object+macro" (the main source has a macro call there, e.g. module_phy_driver(drivers)
    making phy_module_init), "dep+initcall" (a dep has an *initcall/module_init call there,
    e.g. fn renamed by #define), "object" (unverified).
    """
    if not candidates:
        return None, "none", None
    if line is None:
        return candidates[0], "object", None
    stmts = {}

    def stmt(f):
        if f not in stmts:
            stmts[f] = statement_at(lines_of(f), line)
        return stmts[f]

    def ok(f):
        t = stmt(f)
        return t is not None and line_registers(t, fn)
    for f in candidates:
        if has_symbol(f, fn) and ok(f):
            return f, "symbol+line", stmt(f)
    for f in candidates:
        if ok(f):
            return f, "line", stmt(f)
    t = stmt(candidates[0])
    m = MACRO_CALL.match(t) if t else None
    if m and m.group(1) not in NOT_MACROS:
        return candidates[0], "object+macro", t
    for f in candidates[1:]:
        t = stmt(f)
        m = MACRO_CALL.match(t) if t else None
        if m and (m.group(1).endswith(("initcall", "initcall_sync")) or m.group(1) == "module_init"):
            return f, "dep+initcall", t
    return candidates[0], "object", stmt(candidates[0])
