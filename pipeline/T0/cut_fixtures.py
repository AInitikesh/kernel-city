#!/usr/bin/env python3
"""Cut the Kernel City fixture slice from a kernel repo at the pinned commit.

    python3 pipeline/T0/cut_fixtures.py --repo /path/to/linux [--out fixtures]

The repo must contain commit 28a23309c8e4 and tags v7.4-rc4 and v7.4-rc5
(pipeline/T0/fetch_kernel.sh makes one). Everything is read from git objects
at the pinned commit, never from a working tree, so the output is reproducible.

Output (all under --out):
  manifest.json             what was cut, with blob ids of every vendored file
  src/<path>                verbatim source files (small selection, see SOURCES)
  MAINTAINERS.slice         verbatim MAINTAINERS sections that match the slice
  samples/*.json            one sample per contract, validated by tools/validate.py

The symbols, calls and context samples are made by a regex scan of the vendored
sources (kernel coding style: function braces at column 0). They are real facts
from the tree but incomplete; T7/T8/T14 replace them with libclang output. The
trace sample is synthetic (built from the sample call graph) and says so.
"""
from __future__ import annotations

import argparse
import fnmatch
import hashlib
import json
import math
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

COMMIT = "28a23309c8e40d651faf4cc3cc9b71458a11b987"
CHURN_FROM = "v7.4-rc4"
CHURN_TAGS = ["v7.4-rc5"]
# Counts from the full commit graph (GitHub compare API, torvalds/linux, checked 2026-12-05).
# A shallow fetch can silently miss commits near its boundary; the cutter refuses to write
# churn unless the local repo agrees, and uses this describe string when the repo is shallow.
EXPECTED_WINDOW_COMMITS = 1660          # git rev-list --count v7.4-rc4..COMMIT
EXPECTED_DESCRIBE = "v7.4-rc5-539-g28a23309c8e4"
SCHEMA_VERSION = "1.0.0"
TOOL = "pipeline/T0/cut_fixtures.py"

# The slice: mm/, block/, fs/ext4/ recursively, plus "fs core" = files directly in fs/.
SLICE_PREFIXES = ("mm/", "block/", "fs/ext4/")
SLICE_SCOPE = ["mm/", "block/", "fs/ext4/", "fs/*"]  # F:-style; fs/* = files directly in fs/
SLICE_PATHSPEC = ["mm", "block", "fs/ext4", ":(glob)fs/*"]  # same set, as a git log pathspec
SLICE_DESCRIPTION = ["mm/", "block/", "fs/ext4/", "fs/* (files directly in fs/, no subdirectories)"]

# Verbatim sources: one read path through all four areas.
SOURCES = [
    "fs/read_write.c",
    "fs/ext4/file.c",
    "fs/ext4/readpage.c",
    "mm/filemap.c",
    "mm/readahead.c",
    "block/blk-core.c",
]
# Kbuild inputs for T1/T2/T12 tests.
BUILD_FILES = [
    "mm/Makefile",
    "block/Makefile",
    "fs/Makefile",
    "fs/ext4/Makefile",
    "fs/ext4/Kconfig",
    "block/Kconfig",
]


def in_slice(path: str) -> bool:
    return path.startswith(SLICE_PREFIXES) or (path.startswith("fs/") and path.count("/") == 1)


# ---------------------------------------------------------------- git helpers

class Repo:
    def __init__(self, path: Path):
        self.path = path

    def git(self, *args: str) -> str:
        return subprocess.run(["git", "-C", str(self.path), *args], check=True,
                              capture_output=True, text=True).stdout

    def ok(self, *args: str) -> bool:
        return subprocess.run(["git", "-C", str(self.path), *args],
                              capture_output=True).returncode == 0

    def blobs(self, specs: list[str]) -> dict[str, bytes]:
        """Read many blobs with one cat-file --batch process."""
        proc = subprocess.run(["git", "-C", str(self.path), "cat-file", "--batch"],
                              input="".join(s + "\n" for s in specs).encode(),
                              capture_output=True, check=True)
        out, pos, res = proc.stdout, 0, {}
        for spec in specs:
            nl = out.index(b"\n", pos)
            header = out[pos:nl].split()
            if header[-1] == b"missing":
                raise SystemExit(f"missing object: {spec}")
            size = int(header[2])
            res[spec] = out[nl + 1: nl + 1 + size]
            pos = nl + 1 + size + 1
        return res


def kept_manifest_keys(path: Path) -> dict:
    """Manifest keys other tasks added that this script does not produce, kept as they
    are when the manifest is rewritten: `vendored_asm` and `vendored_asm_note` (T23's
    assembly files outside the slice; tests/test_fixtures.py checks them) and any
    other `vendored_*` list. Without this, a rerun would drop the key while leaving
    the files, and test_no_unlisted_vendored_files would fail (T23 request, done by T25)."""
    if not path.exists():
        return {}
    old = json.loads(path.read_text())
    return {k: v for k, v in old.items() if k.startswith("vendored_")}


def git_blob_id(data: bytes) -> str:
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


def count_lines(data: bytes) -> int:
    return data.count(b"\n") + (1 if data and not data.endswith(b"\n") else 0)


def language(path: str) -> str:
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


# ---------------------------------------------------------------- MAINTAINERS

FIELD_RE = re.compile(r"^([A-Z]):\s*(.*)$")


def parse_maintainers(text: str) -> list[dict]:
    """Sections are blank-line separated blocks: a title line then 'X:\\t' lines."""
    sections = []
    for block in re.split(r"\n\s*\n", text):
        lines = [l for l in block.split("\n") if l.strip()]
        if len(lines) < 2 or FIELD_RE.match(lines[0]):
            continue
        fields = [FIELD_RE.match(l) for l in lines[1:]]
        if not all(fields):
            continue
        sec = {"title": lines[0].strip(), "raw": "\n".join(lines), "fields": defaultdict(list)}
        for m in fields:
            sec["fields"][m.group(1)].append(m.group(2).strip())
        sections.append(sec)
    return sections


def pattern_matches(pattern: str, path: str) -> int:
    """get_maintainer.pl F:/X: semantics. Returns match specificity (0 = no match)."""
    if pattern.endswith("/"):
        return len(pattern) if path.startswith(pattern) else 0
    if any(c in pattern for c in "*?["):
        rx = "".join("[^/]*" if c == "*" else "[^/]" if c == "?" else re.escape(c) for c in pattern)
        return len(pattern) if re.fullmatch(rx, path) else 0
    if path == pattern or path.startswith(pattern + "/"):
        return len(pattern)
    return 0


def section_match(sec: dict, path: str) -> int:
    f = sec["fields"]
    if any(pattern_matches(x, path) for x in f.get("X", [])):
        return 0
    best = max((pattern_matches(p, path) for p in f.get("F", [])), default=0)
    for n in f.get("N", []):
        try:
            if re.search(n, path):
                best = max(best, 1)
        except re.error:
            pass
    return best


def person(text: str) -> dict:
    m = re.match(r'^\s*"?([^"<]*?)"?\s*<([^>]+)>', text)
    if m:
        return {"name": m.group(1).strip() or m.group(2), "email": m.group(2)}
    if "@" in text and " " not in text.strip():
        return {"name": text.strip(), "email": text.strip()}
    return {"name": text.strip()}


def section_json(sec: dict) -> dict:
    f = sec["fields"]
    out = {"title": sec["title"]}
    if f.get("S"):
        out["status"] = f["S"][0]
    for key, letter in (("maintainers", "M"), ("reviewers", "R")):
        if f.get(letter):
            out[key] = [person(x) for x in f[letter]]
    for key, letter in (("lists", "L"), ("trees", "T"), ("files", "F"), ("excludes", "X")):
        if f.get(letter) or key == "files":
            out[key] = list(f.get(letter, []))
    return out


# ---------------------------------------------------------------- Kbuild / Kconfig

ASSIGN_RE = re.compile(r"^([A-Za-z0-9_-]+)-(y|objs|\$\(CONFIG_([A-Za-z0-9_]+)\))\s*[:+]?=\s*(.*)$")


def parse_makefile(text: str) -> list[tuple[str, str, list[str]]]:
    """Return (lhs, condition, tokens) for top-level assignments; skips ifdef blocks."""
    joined = re.sub(r"\\\n", " ", text)
    out, depth = [], 0
    for line in joined.split("\n"):
        s = line.split("#", 1)[0].strip()
        if re.match(r"^(ifdef|ifndef|ifeq|ifneq)\b", s):
            depth += 1
            continue
        if s == "endif":
            depth -= 1
            continue
        if depth or not s:
            continue
        m = ASSIGN_RE.match(s)
        if m:
            cond = "y" if m.group(2) in ("y", "objs") else m.group(3)
            out.append((m.group(1), cond, m.group(4).split()))
    return out


def kbuild_map(makefile_path: str, text: str, existing: set[str]) -> dict[str, dict]:
    """Map source path -> {makefile, condition, object} for one directory Makefile."""
    d = makefile_path.rsplit("/", 1)[0]
    assigns = parse_makefile(text)
    members: dict[str, list[tuple[str, str]]] = defaultdict(list)  # composite -> [(obj, cond)]
    for lhs, cond, toks in assigns:
        if lhs != "obj":
            for t in toks:
                members[lhs].append((t, cond))
    result: dict[str, dict] = {}

    def add(obj: str, cond: str, top: str):
        src = f"{d}/{obj[:-2]}.c"
        if obj.endswith(".o") and src in existing and src not in result:
            result[src] = {"makefile": makefile_path, "condition": cond, "object": top}

    for lhs, cond, toks in assigns:
        if lhs != "obj":
            continue
        for t in toks:
            var = re.fullmatch(r"\$\(([A-Za-z0-9_-]+)-y\)", t)
            if var:
                for obj, mcond in members.get(var.group(1), []):
                    add(obj, mcond if cond == "y" else cond, obj)
                continue
            if not t.endswith(".o"):
                continue
            name = t[:-2]
            if name in members:
                for obj, mcond in members[name]:
                    add(obj, cond if mcond == "y" else mcond, t)
            else:
                add(t, cond, t)
    return result


def parse_kconfig(path: str, text: str) -> list[dict]:
    syms, cur = [], None
    for i, line in enumerate(text.split("\n"), 1):
        m = re.match(r"^\s*(?:menu)?config\s+([A-Za-z0-9_]+)\s*$", line)
        if m:
            cur = {"name": m.group(1), "type": "unknown", "defined_in": path, "line": i}
            syms.append(cur)
            continue
        if cur is None:
            continue
        s = line.strip()
        m = re.match(r'^(bool|tristate|string|int|hex)(?:\s+"([^"]*)")?', s)
        if m:
            cur["type"] = m.group(1)
            if m.group(2):
                cur["prompt"] = m.group(2)
            continue
        m = re.match(r"^def_(bool|tristate)\b", s)
        if m:
            cur["type"] = m.group(1)
            continue
        m = re.match(r"^depends on\s+(.*)$", s)
        if m:
            cur["depends_on"] = (cur["depends_on"] + " && " if "depends_on" in cur else "") + m.group(1)
            continue
        if re.match(r"^(menu|endmenu|if|endif|choice|endchoice|source|comment)\b", s):
            cur = None
    return syms


# ---------------------------------------------------------------- C scan (fixture grade)

def strip_c(text: str) -> str:
    """Blank comments, string/char literals and preprocessor lines; keep line structure."""
    out, i, n = [], 0, len(text)
    while i < n:
        c = text[i]
        if text.startswith("/*", i):
            j = text.find("*/", i + 2)
            j = n if j < 0 else j + 2
            out.append(re.sub(r"[^\n]", " ", text[i:j]))
            i = j
        elif text.startswith("//", i):
            j = text.find("\n", i)
            j = n if j < 0 else j
            out.append(" " * (j - i))
            i = j
        elif c in "\"'":
            j = i + 1
            while j < n and text[j] != c:
                j += 2 if text[j] == "\\" else 1
            j = min(j + 1, n)
            out.append(c + re.sub(r"[^\n]", " ", text[i + 1:j - 1]) + c)
            i = j
        else:
            out.append(c)
            i += 1
    lines = "".join(out).split("\n")
    in_pp = False
    for k, line in enumerate(lines):
        if in_pp or line.lstrip().startswith("#"):
            in_pp = line.rstrip().endswith("\\")
            lines[k] = ""
    return "\n".join(lines)


ATTRIBUTE_NAMES = {"__attribute__", "__printf", "__scanf", "__aligned", "__section",
                   "__must_hold", "__acquires", "__releases", "__cond_acquires",
                   "__no_context_analysis", "__diag_ignore", "__alloc_size"}
KEYWORDS = {"if", "for", "while", "switch", "return", "sizeof", "typeof", "__typeof__",
            "alignof", "_Alignof", "offsetof", "do", "case", "defined", "else", "goto",
            "__builtin_expect", "likely", "unlikely"}
EXPORT_RE = re.compile(r"^\s*(EXPORT_SYMBOL(?:_GPL|_NS|_NS_GPL|_FOR_MODULES)?)\s*\(\s*(\w+)", re.M)
CALL_RE = re.compile(r"(->|\.)?\s*\b([A-Za-z_]\w*)\s*\(")


def function_name(decl: str) -> str | None:
    if "(" not in decl or "=" in decl.split("(", 1)[0]:
        return None
    for m in re.finditer(r"\b([A-Za-z_]\w*)\s*\(", decl):
        name = m.group(1)
        if name in ATTRIBUTE_NAMES:
            continue
        return name
    return None


def scan_functions(path: str, raw: str) -> tuple[list[dict], list[str]]:
    s = strip_c(raw)
    sl, rl = s.split("\n"), raw.split("\n")
    funcs, skipped = [], []
    exports = {m.group(2): m.group(1) for m in EXPORT_RE.finditer(s)}
    seen: dict[str, int] = {}
    for i, line in enumerate(sl):
        if line.rstrip() != "{":
            continue
        decl_lines, j = [], i - 1
        while j >= 0 and len(decl_lines) < 12:
            t = sl[j].rstrip()
            if not t.strip() or t.endswith((";", "}", "{")) or t.strip().endswith(":"):
                break
            decl_lines.insert(0, t)
            j -= 1
        if not decl_lines:
            continue
        decl = " ".join(x.strip() for x in decl_lines)
        name = function_name(decl)
        if not name:
            continue
        if name.isupper() or re.fullmatch(r"[A-Z0-9_]+", name):
            skipped.append(f"{path}:{j + 2}: macro-defined function {name}(...)")
            continue
        end = next((k for k in range(i + 1, len(sl)) if sl[k].rstrip() == "}"), None)
        if end is None:
            continue
        start = j + 2  # 1-based first decl line
        kdoc = False
        if start >= 2 and rl[start - 2].strip() == "*/":
            k = start - 3
            while k >= 0 and not rl[k].lstrip().startswith("/*"):
                k -= 1
            kdoc = k >= 0 and rl[k].lstrip().startswith("/**")
        seen[name] = seen.get(name, 0) + 1
        sid = f"{path}:{name}" + (f"@{start}" if seen[name] > 1 else "")
        toks = set(re.findall(r"\w+", decl.split(name + "(", 1)[0] if name + "(" in decl else decl))
        funcs.append({
            "id": sid, "name": name, "kind": "function", "file": path,
            "start_line": start, "end_line": end + 1,
            "static": "static" in toks,
            "inline": bool(toks & {"inline", "__always_inline"}),
            "exported": exports.get(name),
            "kernel_doc": kdoc,
            "signature": re.sub(r"\s+", " ", decl).strip(),
            "_body": (i + 1, end),  # 0-based [start, end) in stripped lines
        })
    return funcs, skipped


def paren_arg(line: str, open_idx: int) -> str:
    depth, k = 0, open_idx
    while k < len(line):
        if line[k] == "(":
            depth += 1
        elif line[k] == ")":
            depth -= 1
            if depth == 0:
                return re.sub(r"\s+", " ", line[open_idx + 1:k]).strip()
        k += 1
    return re.sub(r"\s+", " ", line[open_idx + 1:]).strip()


SLEEP_MARKERS = re.compile(r"^(might_sleep|might_sleep_if|might_fault|cond_resched|msleep|"
                           r"schedule|mutex_lock\w*|down_read\w*|down_write\w*|"
                           r"wait_event\w*|wait_for_completion\w*)$")
LOCK_PRIMS = re.compile(r"^(spin_lock\w*|spin_trylock\w*|raw_spin_lock\w*|read_lock\w*|"
                        r"write_lock\w*|mutex_lock\w*|mutex_trylock|rcu_read_lock|"
                        r"xa_lock\w*|down_read\w*|down_write\w*|local_irq_save|local_irq_disable)$")


# ---------------------------------------------------------------- layout (placeholder)

def pack(items: list[dict], pad: float = 1.0) -> tuple[float, float]:
    """Shelf-pack items (each with w, d) in place; sets rx, rz (relative min corner)."""
    area = sum((it["w"] + pad) * (it["d"] + pad) for it in items) or 1
    target = max(math.sqrt(area) * 1.3, max((it["w"] for it in items), default=1) + pad)
    x = z = row_d = 0.0
    width = 0.0
    for it in sorted(items, key=lambda t: (-t["d"], t["key"])):
        if x > 0 and x + it["w"] > target:
            z += row_d + pad
            x, row_d = 0.0, 0.0
        it["rx"], it["rz"] = x, z
        x += it["w"] + pad
        width = max(width, x - pad)
        row_d = max(row_d, it["d"])
    return width, z + row_d


def build_layout(files: list[dict], dirs: list[dict]) -> tuple[list[dict], list[dict], dict]:
    children: dict[str, list[str]] = defaultdict(list)
    dir_paths = {d["path"] for d in dirs}
    for d in dir_paths:
        parent = d.rsplit("/", 1)[0] if "/" in d else ""
        children[parent].append(d)
    files_in: dict[str, list[dict]] = defaultdict(list)
    for f in files:
        files_in[f["dir"]].append(f)

    sizes: dict[str, dict] = {}

    def size(dpath: str) -> dict:
        items = []
        for f in files_in.get(dpath, []):
            side = round(max(1.0, math.sqrt(f["lines"]) / 6), 2)
            items.append({"key": f["path"], "kind": "b", "w": side, "d": side, "f": f})
        for c in sorted(children.get(dpath, [])):
            sub = size(c)
            items.append({"key": c, "kind": "d", "w": sub["w"], "d": sub["d"]})
        w, d = pack(items)
        sizes[dpath] = {"items": items, "w": w + 2, "d": d + 2}
        return sizes[dpath]

    root = size("")
    districts, buildings = [], []

    def place(dpath: str, x0: float, z0: float):
        for it in sizes[dpath]["items"]:
            ax, az = x0 + 1 + it["rx"], z0 + 1 + it["rz"]
            if it["kind"] == "b":
                f = it["f"]
                buildings.append({"path": f["path"], "x": round(ax + it["w"] / 2, 2),
                                  "z": round(az + it["d"] / 2, 2), "w": it["w"], "d": it["d"],
                                  "height": round(max(0.5, f["lines"] / 100), 2),
                                  "district": f["dir"]})
            else:
                districts.append({"path": it["key"], "x": round(ax, 2), "z": round(az, 2),
                                  "w": round(it["w"], 2), "d": round(it["d"], 2),
                                  "depth": it["key"].count("/") + 1})
                place(it["key"], ax, az)

    place("", 0.0, 0.0)
    bounds = {"min_x": 0.0, "min_z": 0.0, "max_x": round(root["w"], 2), "max_z": round(root["d"], 2)}
    return districts, buildings, bounds


# ---------------------------------------------------------------- main

def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--repo", required=True, type=Path)
    ap.add_argument("--out", default=Path(__file__).resolve().parents[2] / "fixtures", type=Path)
    args = ap.parse_args()
    repo, out = Repo(args.repo), args.out

    if not repo.ok("cat-file", "-e", f"{COMMIT}^{{commit}}"):
        print(f"error: commit {COMMIT} not found in {args.repo}", file=sys.stderr)
        return 2
    shallow = repo.git("rev-parse", "--is-shallow-repository").strip() == "true"
    # git describe counts commits it can see, so it undercounts in a shallow repo.
    describe = EXPECTED_DESCRIBE if shallow else repo.git("describe", "--tags", "--abbrev=12", COMMIT).strip()
    window = int(repo.git("rev-list", "--count", f"{CHURN_FROM}..{COMMIT}").strip())
    if window != EXPECTED_WINDOW_COMMITS:
        print(f"error: {CHURN_FROM}..{COMMIT[:12]} has {window} commits locally, expected "
              f"{EXPECTED_WINDOW_COMMITS}. The shallow history is too short; refetch with an "
              f"earlier SHALLOW_EXCLUDE.", file=sys.stderr)
        return 2
    if shallow:
        boundary = set((args.repo / ".git" / "shallow").read_text().split())
        inside = boundary & set(repo.git("rev-list", f"{CHURN_FROM}..{COMMIT}").split())
        if inside:
            print(f"error: {len(inside)} shallow-boundary commits fall inside {CHURN_FROM}..; their "
                  "diffs would count whole files as added. Refetch with an earlier SHALLOW_EXCLUDE.",
                  file=sys.stderr)
            return 2
    mk = repo.blobs([f"{COMMIT}:Makefile"])[f"{COMMIT}:Makefile"].decode()
    v = dict(re.findall(r"^(VERSION|PATCHLEVEL|SUBLEVEL|EXTRAVERSION)\s*=\s*(\S*)", mk, re.M))
    version = f"{v['VERSION']}.{v['PATCHLEVEL']}" + (f".{v['SUBLEVEL']}" if v.get("SUBLEVEL", "0") != "0" else "") + v.get("EXTRAVERSION", "")
    kernel = {"version": version, "commit": COMMIT, "describe": describe}
    print(f"kernel {version} at {describe}")

    # --- tree listing and blob contents for the slice
    entries = []
    # No -l: sizes would make a partial clone fetch every blob under fs/, in or out of the slice.
    for line in repo.git("ls-tree", "-r", COMMIT, "--", "mm", "block", "fs").splitlines():
        meta, path = line.split("\t", 1)
        mode, typ, oid = meta.split()
        if typ == "blob" and in_slice(path) and mode != "120000":
            entries.append((path, oid))
    contents = repo.blobs([f"{COMMIT}:{p}" for p, _ in entries])
    entries = [(p, oid, len(contents[f"{COMMIT}:{p}"])) for p, oid in entries]
    existing = {p for p, _, _ in entries}

    # --- MAINTAINERS
    maint_text = repo.blobs([f"{COMMIT}:MAINTAINERS"])[f"{COMMIT}:MAINTAINERS"].decode()
    all_sections = parse_maintainers(maint_text)
    slice_sections = [s for s in all_sections if any(section_match(s, p) for p in existing)]
    sec_index = {id(s): i for i, s in enumerate(slice_sections)}

    # --- Kbuild
    kbuild: dict[str, dict] = {}
    for mf in ("mm/Makefile", "block/Makefile", "fs/Makefile", "fs/ext4/Makefile"):
        kbuild.update(kbuild_map(mf, contents[f"{COMMIT}:{mf}"].decode(), existing))
    kconfig = []
    for kc in ("fs/ext4/Kconfig", "block/Kconfig"):
        kconfig += parse_kconfig(kc, contents[f"{COMMIT}:{kc}"].decode())

    # --- tree sample
    files = []
    for path, oid, size in sorted(entries):
        data = contents[f"{COMMIT}:{path}"]
        f = {"path": path, "dir": path.rsplit("/", 1)[0], "lines": count_lines(data),
             "bytes": size, "language": language(path)}
        ms = sorted(((section_match(s, path), sec_index[id(s)]) for s in slice_sections), reverse=True)
        f["maintainers"] = [i for score, i in ms if score > 0]
        if path in kbuild:
            f["kbuild"] = kbuild[path]
        files.append(f)
    dir_stats: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for f in files:
        parts = f["path"].split("/")[:-1]
        for k in range(1, len(parts) + 1):
            st = dir_stats["/".join(parts[:k])]
            st[0] += 1
            st[1] += f["lines"]
    dirs = [{"path": d, "files": n, "lines": l} for d, (n, l) in sorted(dir_stats.items())]
    for d in dirs:
        ms = sorted(((section_match(s, d["path"] + "/"), sec_index[id(s)]) for s in slice_sections), reverse=True)
        d["maintainers"] = [i for score, i in ms if score > 0]

    gen = lambda prov: {"task": "T0", "tool": TOOL, "provenance": prov}
    head = lambda contract: {"contract": contract, "schema_version": SCHEMA_VERSION, "kernel": kernel}
    tree = {**head("tree"),
            "generated_by": gen("git ls-tree + blob line counts at the pinned commit; MAINTAINERS "
                                "sections matching the slice; Kbuild from the four directory "
                                "Makefiles (assignments inside ifdef blocks skipped); Kconfig "
                                "from fs/ext4/Kconfig and block/Kconfig only."),
            "scope": SLICE_SCOPE,
            "files": files, "dirs": dirs,
            "maintainers": [section_json(s) for s in slice_sections],
            "kconfig": kconfig}

    # --- vendored sources and C scan
    symbols, skipped, bodies = [], [], {}
    stripped = {}
    for path in SOURCES:
        raw = contents[f"{COMMIT}:{path}"].decode()
        funcs, sk = scan_functions(path, raw)
        stripped[path] = strip_c(raw).split("\n")
        symbols += funcs
        skipped += sk
    by_name: dict[str, list[dict]] = defaultdict(list)
    for s in symbols:
        by_name[s["name"]].append(s)

    def resolve(name: str, from_file: str) -> dict | None:
        cands = by_name.get(name, [])
        same = [c for c in cands if c["file"] == from_file]
        if same:
            return same[0]
        ext = [c for c in cands if not c["static"]]
        return ext[0] if len(ext) == 1 else None

    build = {"arch": "arm64", "config": "defconfig", "extractor": "regex"}
    edges: dict[tuple, dict] = {}
    context = []
    for s in symbols:
        lines = stripped[s["file"]]
        b0, b1 = s["_body"]
        evidence, locks = [], []
        for li in range(b0, b1):
            line = lines[li]
            for m in CALL_RE.finditer(line):
                member, name = m.group(1), m.group(2)
                if member or name in KEYWORDS:
                    continue
                if SLEEP_MARKERS.match(name):
                    evidence.append({"marker": name, "line": li + 1})
                if LOCK_PRIMS.match(name):
                    lk = {"primitive": name, "line": li + 1}
                    arg = paren_arg(line, line.index("(", m.start(2)))
                    if arg:
                        lk["lock"] = arg
                    locks.append(lk)
                tgt = resolve(name, s["file"])
                if tgt is None:
                    continue
                key = (s["id"], tgt["id"], "direct")
                if key in edges:
                    edges[key]["count"] += 1
                else:
                    edges[key] = {"caller": s["id"], "callee": tgt["id"], "callee_name": name,
                                  "kind": "direct", "confidence": "confirmed", "file": s["file"],
                                  "line": li + 1, "count": 1, "source": "regex"}
        if evidence or locks:
            ent = {"id": s["id"], "context": "may_sleep" if evidence else "unknown", "evidence": evidence}
            if locks:
                ent["locks"] = locks
            context.append(ent)

    # indirect: struct file_operations initialisers, called through ->f_op->field(
    tables = []
    for path in SOURCES:
        text = "\n".join(stripped[path])
        for m in re.finditer(r"^(?:static\s+)?(?:const\s+)?struct\s+(\w+)\s+(\w+)\s*=\s*\{(.*?)^\};",
                             text, re.M | re.S):
            line0 = text.count("\n", 0, m.start()) + 1
            for fm in re.finditer(r"\.(\w+)\s*=\s*(\w+)\s*,?", m.group(3)):
                tgt = resolve(fm.group(2), path)
                if tgt:
                    tables.append({"struct": m.group(1), "table": m.group(2), "field": fm.group(1),
                                   "target": tgt, "table_file": path, "table_line": line0})
    fop_fields = defaultdict(list)
    for t in tables:
        if t["struct"] == "file_operations":
            fop_fields[t["field"]].append(t)
    for s in symbols:
        lines = stripped[s["file"]]
        b0, b1 = s["_body"]
        for li in range(b0, b1):
            for m in re.finditer(r"\bf_op\s*->\s*(\w+)\s*\(", lines[li]):
                for t in fop_fields.get(m.group(1), []):
                    key = (s["id"], t["target"]["id"], "indirect")
                    if key in edges:
                        edges[key]["count"] += 1
                        continue
                    edges[key] = {"caller": s["id"], "callee": t["target"]["id"],
                                  "callee_name": t["target"]["name"], "kind": "indirect",
                                  "confidence": "unconfirmed", "file": s["file"], "line": li + 1,
                                  "count": 1,
                                  "via": {"struct": t["struct"], "field": t["field"], "table": t["table"],
                                          "table_file": t["table_file"], "table_line": t["table_line"]},
                                  "source": "initializer-scan"}
    for s in symbols:
        del s["_body"]

    scan_prov = ("Regex scan of the vendored sources in fixtures/src (column-0 braces, comments and "
                 "strings blanked). Only functions defined in those files; macro-defined functions "
                 "(e.g. SYSCALL_DEFINEn) skipped. Not a build: arm64 defconfig is the declared "
                 "default, not evaluated.")
    symbols_doc = {**head("symbols"), "build": build, "generated_by": gen(scan_prov), "symbols": symbols}
    calls_doc = {**head("calls"), "build": build,
                 "generated_by": gen(scan_prov + " Direct edges only between fixture functions. "
                                     "Indirect edges: struct file_operations initialisers matched "
                                     "to '->f_op->field(' call sites, marked unconfirmed."),
                 "edges": sorted(edges.values(), key=lambda e: (e["caller"], e["line"], e["callee"]))}

    # --- layout (placeholder packing; T6 owns the real algorithm)
    districts, buildings, bounds = build_layout(files, dirs)
    layout_doc = {**head("layout"),
                  "generated_by": gen("Placeholder shelf packing of the tree sample: footprint "
                                      "sqrt(lines)/6, height lines/100. For T4 to render; T6 "
                                      "replaces it."),
                  "bounds": bounds, "districts": districts, "buildings": buildings}

    # --- overlays
    cfg_files = [{"path": p, "status": "builtin",
                  "reason": f"obj-y in {kb['makefile']} (unconditional in its Makefile; .config not evaluated)"}
                 for p, kb in sorted(kbuild.items()) if kb["condition"] == "y"]
    config_doc = {**head("overlay"), "overlay": "config",
                  "generated_by": gen("Makefile scan only. Files not listed are unknown; T2 replaces "
                                      "this with compile_commands.json from a real arm64 defconfig build."),
                  "build": {"arch": "arm64", "config": "defconfig"}, "files": cfg_files}

    churn: dict[str, dict] = {}
    log = repo.git("log", "--no-merges", "--format=@%H %ae", "--numstat", f"{CHURN_FROM}..{COMMIT}",
                   "--", *SLICE_PATHSPEC)
    cur, authors = None, defaultdict(set)
    for line in log.splitlines():
        if line.startswith("@"):
            cur = line[1:].split(" ", 1)
            continue
        if not line.strip() or cur is None:
            continue
        add, rem, path = line.split("\t", 2)
        if not in_slice(path) or path not in existing:
            continue
        c = churn.setdefault(path, {"path": path, "commits": 0, "lines_added": 0, "lines_removed": 0,
                                    "last_commit": cur[0]})
        c["commits"] += 1
        if add != "-":
            c["lines_added"] += int(add)
            c["lines_removed"] += int(rem)
        authors[path].add(cur[1])
    tag_contains = {}
    # first_tag (T18): the earliest window tag whose tree has the path, for paths new in
    # the window; null for paths that already existed at CHURN_FROM.
    def tag_paths(rev: str) -> set[str]:
        return set(repo.git("ls-tree", "-r", "--name-only", rev, "--", *SLICE_PATHSPEC[:3], "fs").splitlines())
    at_from = tag_paths(CHURN_FROM)
    tag_trees = {t: tag_paths(t) for t in CHURN_TAGS}
    for c in churn.values():
        c["authors"] = len(authors[c["path"]])
        c["first_tag"] = None if c["path"] in at_from else next(
            (t for t in CHURN_TAGS if c["path"] in tag_trees[t]), None)
        lc = c["last_commit"]
        if lc not in tag_contains:
            tag_contains[lc] = next((t for t in CHURN_TAGS if repo.ok("merge-base", "--is-ancestor", lc, t)), None)
        c["last_tag"] = tag_contains[lc]
        c["last_commit"] = lc[:12]
    churn_doc = {**head("overlay"), "overlay": "churn",
                 "generated_by": gen(f"git log --no-merges --numstat {CHURN_FROM}..{COMMIT[:12]} over the "
                                     "slice. first_tag is the earliest window tag containing a file added in the "
                                     f"window, null for files present at {CHURN_FROM}. Author emails are "
                                     "counted, not stored."),
                 "window": {"from": CHURN_FROM, "to": COMMIT, "tags": CHURN_TAGS},
                 "files": sorted(churn.values(), key=lambda c: c["path"])}

    context_doc = {**head("overlay"), "overlay": "context",
                   "generated_by": gen(scan_prov + " Direct markers only (no transitive propagation); "
                                       "'atomic' is never inferred here."),
                   "build": build, "symbols": context}

    # synthetic trace from the sample call graph
    out_edges = defaultdict(list)
    seen_sites = set()
    for e in sorted(calls_doc["edges"], key=lambda e: (e["kind"], not e["callee"].startswith("fs/ext4/"))):
        if e["callee"] == e["caller"]:
            continue
        if e["kind"] == "indirect":
            if (e["caller"], e["line"]) in seen_sites:
                continue
            seen_sites.add((e["caller"], e["line"]))
        out_edges[e["caller"]].append(e)
    sym_by_id = {s["id"]: s for s in symbols}
    root = "fs/read_write.c:vfs_read" if "fs/read_write.c:vfs_read" in sym_by_id else \
        max(out_edges, key=lambda k: len(out_edges[k]))
    events, t = [], [0.0]

    def walk(sid: str, depth: int, stack: tuple):
        kids = [e["callee"] for e in sorted(out_edges.get(sid, []), key=lambda e: e["line"])
                if e["callee"] not in stack][:3] if depth < 5 else []
        name = sym_by_id[sid]["name"]
        start = t[0]
        if not kids:
            t[0] += 0.5
            events.append({"t_us": round(start, 3), "cpu": 0, "pid": 1, "depth": depth, "kind": "leaf",
                           "name": name, "symbol": sid, "duration_us": 0.5})
            return
        events.append({"t_us": round(start, 3), "cpu": 0, "pid": 1, "depth": depth, "kind": "entry",
                       "name": name, "symbol": sid})
        t[0] += 0.25
        for k in kids:
            walk(k, depth + 1, stack + (sid,))
        t[0] += 0.25
        events.append({"t_us": round(t[0], 3), "cpu": 0, "pid": 1, "depth": depth, "kind": "exit",
                       "name": name, "symbol": sid, "duration_us": round(t[0] - start, 3)})

    walk(root, 0, ())
    trace_doc = {**head("overlay"), "overlay": "trace",
                 "generated_by": gen("SYNTHETIC: a depth-first walk of the sample call graph "
                                     f"from {root}, first 3 callees per function by source line "
                                     "(direct edges, plus one unconfirmed indirect target per call "
                                     "site, fs/ext4 preferred), depth <= 5, fixed 0.25 us steps. "
                                     "Not captured from a kernel; must not be used to confirm edges."),
                 "trace": {"name": "synthetic-vfs_read", "tracer": "function_graph", "synthetic": True},
                 "events": events}

    # --- write
    (out / "src").mkdir(parents=True, exist_ok=True)
    (out / "samples").mkdir(parents=True, exist_ok=True)
    vendored = []
    for path in SOURCES + BUILD_FILES:
        data = contents[f"{COMMIT}:{path}"]
        dst = out / "src" / path
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_bytes(data)
        vendored.append({"path": path, "blob": git_blob_id(data), "lines": count_lines(data), "bytes": len(data)})
    excerpt = "\n\n".join(s["raw"] for s in slice_sections) + "\n"
    (out / "MAINTAINERS.slice").write_text(excerpt)

    def dump(name: str, doc: dict):
        (out / "samples" / name).write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")

    dump("tree.sample.json", tree)
    dump("symbols.sample.json", symbols_doc)
    dump("calls.sample.json", calls_doc)
    dump("layout.sample.json", layout_doc)
    dump("overlay.config.sample.json", config_doc)
    dump("overlay.churn.sample.json", churn_doc)
    dump("overlay.context.sample.json", context_doc)
    dump("overlay.trace.sample.json", trace_doc)

    manifest = {
        "kernel": kernel,
        "remote": "https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git",
        "slice": SLICE_DESCRIPTION,
        "slice_files": len(files),
        "slice_lines": sum(f["lines"] for f in files),
        "vendored": vendored,
        "maintainers_excerpt": {"file": "MAINTAINERS.slice", "sections": len(slice_sections),
                                "source_blob": git_blob_id(maint_text.encode())},
        "churn_window": f"{CHURN_FROM}..{COMMIT}",
        "scan_skipped": skipped,
        "regenerate": "pipeline/T0/fetch_kernel.sh $KERNEL_REPO && "
                      "python3 pipeline/T0/cut_fixtures.py --repo $KERNEL_REPO",
    }
    manifest.update(kept_manifest_keys(out / "manifest.json"))
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1) + "\n")

    print(f"slice: {len(files)} files, {manifest['slice_lines']} lines, {len(dirs)} dirs, "
          f"{len(slice_sections)} MAINTAINERS sections")
    print(f"symbols: {len(symbols)} (skipped {len(skipped)}), edges: {len(edges)} "
          f"({sum(1 for e in edges.values() if e['kind'] == 'indirect')} indirect), "
          f"context: {len(context)}, churn files: {len(churn)}, trace events: {len(events)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
