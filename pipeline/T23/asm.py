"""T23 core: the arm64 assembly entry path, read from the linked vmlinux.

Pure functions (no docker, no kernel build), so the unit tests can drive them with
small text snippets. extract.py runs llvm-nm / llvm-objdump / llvm-symbolizer in the
T2 image and feeds their output here.

Model
-----
- A *group* is one function-sized region of .text: an ELF symbol with a non-zero
  st_size (SYM_*_END sets it for assembly, the compiler for C). Every name at the
  same (address, size) is an alias of the group (e.g. SYM_FUNC_ALIAS, or the
  ``__pi_`` copy of a symbol that the position-independent code links against).
  Zero-size names inside a group (SYM_INNER_LABEL, plain ``label:``) belong to it.
  A zero-size name outside every group (``_text``) is its own group up to the next
  symbol.
- Branches are read from llvm-objdump: bl, b, b.<cond>, cbz/cbnz, tbz/tbnz to an
  address, and br/blr through a register loaded by adrp(+add), adr, or an ldr from
  a literal pool (whose 8 bytes are read from the ELF file). A branch to an address
  in the caller's own group is a local jump, not an edge.
- Each group is mapped to a source definition:
    .S   the SYM_*_START(name) .. SYM_*_END(name) lines (language "asm")
    .c   a function definition found at the DWARF line (language "c")
    lds  a ``name = .;`` assignment in the linker script (``_text``, the ELF entry)
  The DWARF file of the group's first address decides which; without DWARF the
  label is searched in every built .S file and must be unique.
"""
from __future__ import annotations

import bisect
import re
import struct
from dataclasses import dataclass, field
from pathlib import Path

TEXT_TYPES = set("tTwW")
PI_PREFIX = "__pi_"
NAME_RE = r"[A-Za-z_][A-Za-z0-9_]*"


# ---------------------------------------------------------------- symbol table
@dataclass
class NmSym:
    addr: int
    size: int
    type: str
    name: str


def parse_nm(text: str) -> list[NmSym]:
    """``llvm-nm -n -S --defined-only`` output -> text symbols (mapping symbols dropped)."""
    out = []
    for ln in text.splitlines():
        parts = ln.split()
        if len(parts) == 4:
            a, s, t, n = parts
        elif len(parts) == 3:
            a, t, n = parts
            s = "0"
        else:
            continue
        if t not in TEXT_TYPES or "$" in n or n.startswith(".L"):
            continue
        out.append(NmSym(int(a, 16), int(s, 16), t, n))
    out.sort(key=lambda x: (x.addr, -x.size, x.name))
    return out


@dataclass
class Group:
    start: int
    end: int
    names: list[str]            # aliases at start, sorted
    inner: list[str] = field(default_factory=list)   # zero-size names inside
    static: bool = True          # every alias is local (t)

    @property
    def key(self) -> int:
        return self.start


class Groups:
    def __init__(self, syms: list[NmSym]):
        sized: dict[tuple[int, int], Group] = {}
        for s in syms:
            if s.size > 0:
                g = sized.get((s.addr, s.size))
                if g is None:
                    g = sized[(s.addr, s.size)] = Group(s.addr, s.addr + s.size, [])
                g.names.append(s.name)
                g.static = g.static and s.type in "tw"
        # if two sized groups start at one address, keep the larger one (aliases differ only in size)
        by_start: dict[int, Group] = {}
        for g in sorted(sized.values(), key=lambda g: (g.start, -(g.end - g.start))):
            if g.start in by_start:
                by_start[g.start].names += g.names
            else:
                by_start[g.start] = g
        groups = sorted(by_start.values(), key=lambda g: g.start)
        starts = [g.start for g in groups]
        all_addrs = sorted({s.addr for s in syms})
        loose: list[Group] = []
        for s in syms:
            if s.size:
                continue
            g = self._containing(groups, starts, s.addr)
            if g is not None:
                if s.addr == g.start:
                    if s.name not in g.names:
                        g.names.append(s.name)
                elif s.name not in g.inner:
                    g.inner.append(s.name)
                continue
            # a zero-size symbol outside every sized group: up to the next address
            i = bisect.bisect_right(all_addrs, s.addr)
            end = all_addrs[i] if i < len(all_addrs) else s.addr + 4
            j = bisect.bisect_right(starts, s.addr)
            if j < len(starts):
                end = min(end, starts[j])
            same = [x for x in loose if x.start == s.addr]
            if same:
                same[0].names.append(s.name)
                same[0].static = same[0].static and s.type in "tw"
            else:
                loose.append(Group(s.addr, end, [s.name], static=s.type in "tw"))
        self.groups = sorted(groups + loose, key=lambda g: g.start)
        for g in self.groups:
            g.names.sort()
        self.starts = [g.start for g in self.groups]
        self.by_name: dict[str, list[Group]] = {}
        for g in self.groups:
            for n in g.names:
                self.by_name.setdefault(n, []).append(g)

    @staticmethod
    def _containing(groups, starts, addr):
        i = bisect.bisect_right(starts, addr) - 1
        while i >= 0:
            g = groups[i]
            if g.start <= addr < g.end:
                return g
            if g.start < addr - (1 << 20):
                break
            i -= 1
        return None

    def at(self, addr: int) -> Group | None:
        return self._containing(self.groups, self.starts, addr)

    def named(self, name: str) -> Group | None:
        gs = self.by_name.get(name, [])
        return gs[0] if len(gs) == 1 else None


# ---------------------------------------------------------------- ELF reading
class Elf:
    """Just enough ELF64 little-endian to read bytes at a virtual address."""

    def __init__(self, path: Path):
        self.f = open(path, "rb")
        h = self.f.read(64)
        assert h[:4] == b"\x7fELF" and h[4] == 2 and h[5] == 1, "not an ELF64 LE file"
        self.entry = struct.unpack_from("<Q", h, 24)[0]
        shoff = struct.unpack_from("<Q", h, 40)[0]
        shentsize, shnum = struct.unpack_from("<HH", h, 58)
        self.sections = []
        self.f.seek(shoff)
        raw = self.f.read(shentsize * shnum)
        for i in range(shnum):
            _n, typ, _fl, addr, off, size = struct.unpack_from("<IIQQQQ", raw, i * shentsize)
            if typ == 1 and addr:          # SHT_PROGBITS, allocated
                self.sections.append((addr, size, off))

    def read(self, vaddr: int, n: int) -> bytes | None:
        for addr, size, off in self.sections:
            if addr <= vaddr and vaddr + n <= addr + size:
                self.f.seek(off + vaddr - addr)
                return self.f.read(n)
        return None

    def u64(self, vaddr: int) -> int | None:
        b = self.read(vaddr, 8)
        return struct.unpack("<Q", b)[0] if b else None


# ---------------------------------------------------------------- disassembly
@dataclass
class Insn:
    addr: int
    mnem: str
    ops: str


HDR_RE = re.compile(r"^([0-9a-f]+) <([^>]+)>:\s*$")
INSN_RE = re.compile(r"^\s*([0-9a-f]+):\s+(.*)$")


def parse_objdump(text: str) -> dict[int, list[Insn]]:
    """``llvm-objdump -d --no-show-raw-insn`` -> {block start address: instructions}.
    Data words (.word/.xword, shown with raw bytes) are skipped."""
    blocks: dict[int, list[Insn]] = {}
    cur = None
    for ln in text.splitlines():
        m = HDR_RE.match(ln)
        if m:
            cur = blocks.setdefault(int(m.group(1), 16), [])
            continue
        m = INSN_RE.match(ln)
        if not m or cur is None:
            continue
        body = m.group(2).split("//")[0].rstrip()
        parts = body.split("\t")
        parts = [p for p in parts if p.strip()]
        if not parts:
            continue
        mnem = parts[0].strip()
        if not re.fullmatch(r"[a-z][a-z0-9.]*", mnem):     # raw bytes first: a data word
            continue
        if mnem.startswith("."):
            continue
        cur.append(Insn(int(m.group(1), 16), mnem, parts[1].strip() if len(parts) > 1 else ""))
    return blocks


DIRECT = {"bl", "b", "cbz", "cbnz", "tbz", "tbnz"}
CALLS = {"bl", "blr"}
ADDR_RE = re.compile(r"0x([0-9a-f]+)")
REG_RE = re.compile(r"^[xw](\d+)$")


def _reg(op: str) -> int | None:
    m = REG_RE.match(op.strip())
    return int(m.group(1)) if m else None


def _imm(op: str) -> int | None:
    op = op.strip()
    if not op.startswith("#"):
        return None
    try:
        return int(op[1:], 0)
    except ValueError:
        return None


@dataclass
class Branch:
    addr: int          # instruction address
    target: int
    mnem: str
    how: str           # "direct" | "literal" | "adrp" | "adr"

    @property
    def is_call(self) -> bool:
        return self.mnem in CALLS


def branches(insns: list[Insn], u64=None) -> list[Branch]:
    """Branch targets in one group's instructions, in address order.
    Registers loaded by adrp/add/adr/ldr-literal are tracked in a linear sweep;
    bl clobbers x0-x18; any other write to a register forgets it."""
    regs: dict[int, tuple[int, str]] = {}
    out = []
    for ins in insns:
        m, ops = ins.mnem, [o.strip() for o in ins.ops.split(",")] if ins.ops else []
        base = m.split(".")[0]
        if base in DIRECT or (m.startswith("b.") and len(m) > 2):
            a = ADDR_RE.search(ops[-1]) if ops else None
            if a:
                out.append(Branch(ins.addr, int(a.group(1), 16), m, "direct"))
            if m == "bl":
                for r in range(19):
                    regs.pop(r, None)
            continue
        if m in ("br", "blr") and ops:
            r = _reg(ops[0])
            if r is not None and r in regs:
                out.append(Branch(ins.addr, regs[r][0], m, regs[r][1]))
            if m == "blr":
                for r in range(19):
                    regs.pop(r, None)
            continue
        dst = _reg(ops[0]) if ops else None
        if m == "adrp" and dst is not None:
            a = ADDR_RE.search(ins.ops)
            if a:
                regs[dst] = (int(a.group(1), 16), "adrp")
                continue
        elif m == "adr" and dst is not None:
            a = ADDR_RE.search(ins.ops)
            if a:
                regs[dst] = (int(a.group(1), 16), "adr")
                continue
        elif m == "add" and dst is not None and len(ops) == 3:
            src, imm = _reg(ops[1]), _imm(ops[2])
            if src in regs and imm is not None:
                regs[dst] = (regs[src][0] + imm, regs[src][1])
                continue
        elif m == "ldr" and dst is not None and len(ops) == 2 and u64 is not None:
            a = ADDR_RE.fullmatch(ops[1].split()[0]) if ops[1] else None
            if a:
                v = u64(int(a.group(1), 16))
                if v is not None:
                    regs[dst] = (v, "literal")
                    continue
        if dst is not None:
            regs.pop(dst, None)
    return out


# ---------------------------------------------------------------- source index
START_RE = re.compile(rf"^\s*(SYM_[A-Z0-9_]*START[A-Z0-9_]*)\(\s*({NAME_RE})\b")
END_RE = re.compile(rf"^\s*SYM_[A-Z0-9_]*END[A-Z0-9_]*\(\s*({NAME_RE})\s*\)")
ALIAS_RE = re.compile(rf"^\s*SYM_[A-Z0-9_]*ALIAS[A-Z0-9_]*\(\s*({NAME_RE})\s*,\s*({NAME_RE})\s*\)")
INNER_RE = re.compile(rf"^\s*SYM_INNER_LABEL[A-Z_]*\(\s*({NAME_RE})\s*,")
LABEL_RE = re.compile(rf"^({NAME_RE}):")
EXPORT_RE = re.compile(rf"\b(EXPORT_SYMBOL(?:_GPL|_NS|_NS_GPL|_FOR_MODULES)?)\(\s*({NAME_RE})\b")


@dataclass
class AsmDef:
    name: str
    start: int
    end: int
    macro: str
    text: str


class AsmFile:
    """Definitions spelled in one .S file."""

    def __init__(self, path: str, text: str):
        self.path = path
        self.lines = text.split("\n")
        self.defs: dict[str, list[AsmDef]] = {}
        self.aliases: dict[str, str] = {}        # alias -> target name
        self.exports: dict[str, str] = {}
        self.labels: dict[str, int] = {}
        open_: dict[str, tuple[int, str, str]] = {}
        for i, ln in enumerate(self.lines, 1):
            code = ln.split("//")[0]
            m = START_RE.match(code)
            if m:
                open_[m.group(2)] = (i, m.group(1), " ".join(ln.split()))
                continue
            m = END_RE.match(code)
            if m and m.group(1) in open_:
                s, mac, txt = open_.pop(m.group(1))
                self.defs.setdefault(m.group(1), []).append(AsmDef(m.group(1), s, i, mac, txt))
                continue
            m = ALIAS_RE.match(code)
            if m:
                self.aliases[m.group(1)] = m.group(2)
                continue
            m = INNER_RE.match(code) or LABEL_RE.match(code)
            if m:
                self.labels.setdefault(m.group(1), i)
            for em in EXPORT_RE.finditer(code):
                self.exports.setdefault(em.group(2), em.group(1))

    def find(self, names: list[str], line: int | None = None) -> AsmDef | None:
        """The START..END definition of one of these names (an alias resolves to its
        target); with a DWARF line, the definition that contains it wins."""
        cands = []
        for n in names:
            for d in self.defs.get(n, []):
                cands.append(d)
            t = self.aliases.get(n)
            if t:
                for d in self.defs.get(t, []):
                    cands.append(d)
        if not cands:
            return None
        if line is not None:
            inside = [d for d in cands if d.start <= line <= d.end]
            if inside:
                cands = inside
        # prefer a name that is itself spelled in a START macro over an alias's target
        direct = [d for d in cands if d.name in names]
        return (direct or cands)[0]

    def line_mentioning(self, names: list[str], lo: int, hi: int) -> int | None:
        """First code line in lo..hi (after the opening line) that spells one of names."""
        pats = [re.compile(rf"(?<![A-Za-z0-9_]){re.escape(n)}(?![A-Za-z0-9_])") for n in names]
        for i in range(lo + 1, min(hi, len(self.lines)) + 1):
            code = self.lines[i - 1].split("//")[0]
            if any(p.search(code) for p in pats):
                return i
        return None


LDS_ASSIGN_RE = r"^\s*{name}\s*=\s*\.\s*;"


def lds_assignment(text: str, name: str) -> int | None:
    pat = re.compile(LDS_ASSIGN_RE.format(name=re.escape(name)))
    for i, ln in enumerate(text.split("\n"), 1):
        if pat.match(ln):
            return i
    return None


# ---------------------------------------------------------------- C definitions
def _strip_c(text: str, strings: bool = True) -> str:
    """Blank out comments and (unless strings=False) string and char literals,
    keeping every offset and line the same."""
    out, i, n = [], 0, len(text)
    while i < n:
        c = text[i]
        if text.startswith("/*", i):
            j = text.find("*/", i + 2)
            j = n if j < 0 else j + 2
            out.append(re.sub(r"[^\n]", " ", text[i:j])); i = j
        elif text.startswith("//", i):
            j = text.find("\n", i)
            j = n if j < 0 else j
            out.append(" " * (j - i)); i = j
        elif c in "\"'":
            j = i + 1
            while j < n and text[j] != c:
                j += 2 if text[j] == "\\" else 1
            j = min(j + 1, n)
            body = text[i + 1:j - 1]
            out.append(c + (re.sub(r"[^\n]", " ", body) if strings else body) + c if j - i >= 2 else text[i:j]); i = j
        else:
            out.append(c); i += 1
    return "".join(out)


def c_definition(text: str, name: str, near: int | None) -> tuple[int, int, str, bool] | None:
    """Find the definition of C function `name`: (start_line, end_line, signature,
    kernel_doc). start_line is the first line of the declaration (return type and
    attributes, like T7), end_line the closing brace. With `near` (a DWARF line), the
    definition whose body contains it is chosen."""
    clean = _strip_c(text)
    nocomment = _strip_c(text, strings=False)
    raw = text.split("\n")
    line_of = lambda off: clean.count("\n", 0, off) + 1          # noqa: E731
    pat = re.compile(rf"(?<![A-Za-z0-9_]){re.escape(name)}\s*\(")
    found = []
    for m in pat.finditer(clean):
        ln = line_of(m.start())
        if raw[ln - 1].lstrip().startswith("#"):
            continue
        # the declarator must be at top level: brace depth 0 before the name
        if clean.count("{", 0, m.start()) != clean.count("}", 0, m.start()):
            continue
        j, depth = m.end() - 1, 0
        while j < len(clean):
            if clean[j] == "(":
                depth += 1
            elif clean[j] == ")":
                depth -= 1
                if depth == 0:
                    break
            j += 1
        k = j + 1
        while k < len(clean) and clean[k] not in "{;=,)":
            k += 1
        if k >= len(clean) or clean[k] != "{":
            continue
        depth, e = 0, k
        while e < len(clean):
            if clean[e] == "{":
                depth += 1
            elif clean[e] == "}":
                depth -= 1
                if depth == 0:
                    break
            e += 1
        if e >= len(clean):
            continue
        start = ln
        while start > 1:
            prev = _line(clean, start - 1).strip()
            if (not prev or prev.endswith((";", "}", "{")) or raw[start - 2].lstrip().startswith("#")
                    or raw[start - 2].strip().endswith("*/")):
                break
            start -= 1
        sig = " ".join(nocomment[_offset(clean, start):k].split())
        found.append((start, line_of(e), sig))
    if not found:
        return None
    if near is not None:
        inside = [f for f in found if f[0] <= near <= f[1]]
        if inside:
            found = inside
    s, e, sig = found[0]
    kdoc = False
    j = s - 2
    if j >= 0 and raw[j].strip().endswith("*/"):
        while j >= 0 and "/*" not in raw[j]:
            j -= 1
        kdoc = j >= 0 and "/**" in raw[j]
    return s, e, sig, kdoc


def _offset(text: str, line: int) -> int:
    off = 0
    for _ in range(line - 1):
        off = text.index("\n", off) + 1
    return off


def _line(text: str, line: int) -> str:
    off = _offset(text, line)
    end = text.find("\n", off)
    return text[off:] if end < 0 else text[off:end]
