"""Pure helpers for T2: read kbuild output and decide, per source file, whether
the chosen config builds it into vmlinux, as a module, or not at all.

Inputs (all inside the build directory OUT):
  compile_commands.json   one entry per compiled .c/.S (source -> object)
  vmlinux.a               thin archive of every built-in object
  **/lib.a                thin archives of lib-y objects (linked if referenced)
  modules.order + *.mod   module objects and their member objects
  .<obj>.cmd              deps_<obj> lists every file the compiler read, which
                          catches .c files that are #included by another .c

Nothing here runs a tool; everything is parsed in Python so it is testable.
"""
from __future__ import annotations

import json
import os
import re
import shlex
from dataclasses import dataclass, field
from pathlib import Path

SOURCE_EXTS = (".c", ".S")


# --------------------------------------------------------------------------- ar
def parse_ar(data: bytes) -> tuple[bool, list[str]]:
    """Return (is_thin, member names) of a GNU/LLVM ar archive.

    Symbol tables ("/", "/SYM64/") and the long-name table ("//") are skipped.
    In a thin archive member data is not stored, only the header.
    """
    if data.startswith(b"!<thin>\n"):
        thin = True
    elif data.startswith(b"!<arch>\n"):
        thin = False
    else:
        raise ValueError("not an ar archive")
    pos, longnames, names = 8, b"", []
    while pos + 60 <= len(data):
        hdr = data[pos:pos + 60]
        if hdr[58:60] != b"`\n":
            raise ValueError(f"bad ar header at {pos}")
        raw = hdr[0:16].decode().rstrip()
        size = int(hdr[48:58].decode().strip() or 0)
        pos += 60
        special = raw in ("/", "//", "/SYM64/")
        has_data = special or not thin
        if raw == "//":
            longnames = data[pos:pos + size]
        elif not special:
            if raw.startswith("/") and raw[1:].isdigit():
                off = int(raw[1:])
                end = longnames.index(b"\n", off)
                name = longnames[off:end].decode()
            else:
                name = raw
            names.append(name[:-1] if name.endswith("/") else name)
        if has_data:
            pos += size + (size & 1)
    return thin, names


def archive_objects(archive: Path, out: Path, _seen: set | None = None) -> set[str]:
    """Objects (paths relative to OUT) in a thin archive, flattening nested .a."""
    seen = _seen if _seen is not None else set()
    thin, names = parse_ar(archive.read_bytes())
    objs: set[str] = set()
    for n in names:
        p = Path(n) if os.path.isabs(n) else archive.parent / n
        p = Path(os.path.normpath(p))
        if p.suffix == ".a" and p.exists() and p not in seen:
            seen.add(p)
            objs |= archive_objects(p, out, seen)
        else:
            objs.add(rel(p, out))
    return objs


# ------------------------------------------------------------- kbuild metadata
def rel(p: Path | str, base: Path) -> str:
    p = Path(p)
    try:
        return p.relative_to(base).as_posix()
    except ValueError:
        return p.as_posix()


def output_of(entry: dict) -> str | None:
    args = entry.get("arguments") or shlex.split(entry.get("command", ""))
    for i, a in enumerate(args):
        if a == "-o" and i + 1 < len(args):
            return args[i + 1]
        if a.startswith("-o") and len(a) > 2:
            return a[2:]
    return None


def read_compile_commands(path: Path, src: Path, out: Path) -> list[dict]:
    """[{src: path rel to SRC (or 'OUT:<rel>' if generated), obj: rel to OUT}]"""
    res = []
    for e in json.loads(path.read_text()):
        d = Path(e.get("directory", out))
        f = Path(e["file"]) if os.path.isabs(e["file"]) else d / e["file"]
        f = Path(os.path.normpath(f))
        o = output_of(e)
        obj = rel(Path(os.path.normpath(d / o)), out) if o else None
        try:
            s = f.relative_to(src).as_posix()
        except ValueError:
            s = "OUT:" + rel(f, out)
        res.append({"src": s, "obj": obj})
    return res


def read_modules(out: Path) -> dict[str, list[str]]:
    """module name -> member objects (rel to OUT), from modules.order and .mod files."""
    order = out / "modules.order"
    mods: dict[str, list[str]] = {}
    if not order.exists():
        return mods
    for line in order.read_text().split():
        base = re.sub(r"\.(ko|o)$", "", line.strip())
        if not base:
            continue
        name = Path(base).name
        modf = out / (base + ".mod")
        members = [t for t in modf.read_text().split() if t.endswith(".o")] if modf.exists() else []
        mods[name] = members or [base + ".o"]
    return mods


def parse_cmd_source(cmd_text: str) -> tuple[str, str, bool] | None:
    """(object, source path, is_target) from a .<obj>.o.cmd file, or None.

    is_target is False for host programs (scripts/, dtc...): with LLVM=1 the
    target compiler is invoked with --target=<triple>, the host one without.
    """
    m = re.search(r"^source_(\S+)\s*:=\s*(\S+)\s*$", cmd_text, re.M)
    if not m:
        return None
    saved = re.search(r"^(?:saved)?cmd_\S+\s*:=(.*)$", cmd_text, re.M)
    return m.group(1), m.group(2), bool(saved and "--target=" in saved.group(1))


def read_cmd_sources(out: Path, src: Path) -> tuple[list[dict], set[str]]:
    """Every compiled object found by its .cmd file.

    Returns (target entries like read_compile_commands(), host-only sources).
    compile_commands.json omits objects outside vmlinux.a/modules (vDSO, EFI
    stub lib.a...), so this scan is the complete list of what was compiled.
    """
    entries, host = [], set()
    for cf in out.rglob(".*.o.cmd"):
        parsed = parse_cmd_source(cf.read_text(errors="replace"))
        if not parsed:
            continue
        obj, s, target = parsed
        sp = Path(os.path.normpath(Path(s) if os.path.isabs(s) else out / s))
        try:
            srel = sp.relative_to(src).as_posix()
        except ValueError:
            srel = "OUT:" + rel(sp, out)
        if target:
            entries.append({"src": srel, "obj": rel(Path(os.path.normpath(out / obj)), out)})
        elif not srel.startswith("OUT:"):
            host.add(srel)
    return entries, host


def cmd_file(out: Path, obj: str) -> Path:
    p = Path(obj)
    return out / p.parent / f".{p.name}.cmd"


def included_sources(cmd_text: str, src: Path, out: Path, main: str) -> list[str]:
    """.c/.S files in a .cmd file's deps_ list other than the main source."""
    m = re.search(r"^deps_\S+\s*:=(.*?)(?:\n\s*\n|\Z)", cmd_text, re.S | re.M)
    if not m:
        return []
    found = []
    for tok in m.group(1).replace("\\\n", " ").split():
        if tok.startswith("$(") or tok.endswith(")") or not tok.endswith(SOURCE_EXTS):
            continue
        p = Path(tok) if os.path.isabs(tok) else out / tok
        p = Path(os.path.normpath(p))
        try:
            r = p.relative_to(src).as_posix()
        except ValueError:
            continue
        if r != main:
            found.append(r)
    return found


# ------------------------------------------------------------------- classify
@dataclass
class Result:
    status: str
    reason: str
    module: str | None = None


@dataclass
class Classification:
    files: dict[str, Result] = field(default_factory=dict)
    modules: dict[str, list[str]] = field(default_factory=dict)  # name -> source paths
    generated: int = 0


def classify(src_files: list[str], cc: list[dict], builtin_objs: set[str],
             lib_objs: set[str], modules: dict[str, list[str]],
             includes: dict[str, list[str]] | None = None,
             host: set[str] | None = None) -> Classification:
    """Decide a status for every .c/.S file in src_files (paths rel to SRC).

    cc        read_compile_commands() output
    includes  main source -> other .c/.S it #includes (from .cmd deps)
    host      sources compiled only for host programs (read_cmd_sources())
    """
    obj2mod = {o: name for name, objs in modules.items() for o in objs}
    rank = {"builtin": 3, "module": 2, "not_built": 0}
    out = Classification()

    def put(path: str, r: Result):
        cur = out.files.get(path)
        if cur is None or rank[r.status] > rank[cur.status]:
            out.files[path] = r

    for e in cc:
        s, obj = e["src"], e["obj"]
        if s.startswith("OUT:"):
            out.generated += 1
            continue
        if obj in builtin_objs:
            r = Result("builtin", "in vmlinux.a")
        elif obj in obj2mod:
            r = Result("module", f"member of {obj2mod[obj]}.ko", obj2mod[obj])
        elif obj in lib_objs:
            r = Result("builtin", "lib-y in a lib.a (linked into vmlinux if referenced)")
        else:
            r = Result("builtin", "compiled, but not in vmlinux.a, a lib.a or a module "
                                  "(e.g. vDSO, EFI stub or other image part)")
        put(s, r)
        for inc in (includes or {}).get(s, []):
            put(inc, Result(r.status, f"#included by {s} ({r.reason})", r.module))

    for s in src_files:
        if s.endswith(SOURCE_EXTS) and s not in out.files:
            if s in (host or ()):
                out.files[s] = Result("not_built", "compiled only as a host program, not into the kernel")
            else:
                out.files[s] = Result("not_built", "not compiled in this build")

    for path, r in out.files.items():
        if r.module:
            out.modules.setdefault(r.module, []).append(path)
    for v in out.modules.values():
        v.sort()
    return out
