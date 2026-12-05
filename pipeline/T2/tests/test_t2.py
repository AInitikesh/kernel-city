"""Unit tests for the T2 build harness. They need no kernel build: kbuild
outputs are recreated in a temp dir with paths taken from the fixture slice."""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(ROOT / "tools"))

import t2_kbuild as C  # noqa: E402
import importlib.util as _ilu  # noqa: E402
_spec = _ilu.spec_from_file_location("t2_harness", HERE.parent / "harness.py")
H = _ilu.module_from_spec(_spec)
_spec.loader.exec_module(H)
import check_refs  # noqa: E402
import validate  # noqa: E402

# Real paths from fixtures/samples/tree.sample.json.
FILEMAP, READAHEAD, EXT4_FILE, EXT4_READPAGE, BLK_CORE, READ_WRITE = (
    "mm/filemap.c", "mm/readahead.c", "fs/ext4/file.c", "fs/ext4/readpage.c",
    "block/blk-core.c", "fs/read_write.c")


def test_paths_are_in_fixture_tree():
    known = check_refs.known_paths()
    for p in (FILEMAP, READAHEAD, EXT4_FILE, EXT4_READPAGE, BLK_CORE, READ_WRITE):
        assert p in known


# ----------------------------------------------------------------------- ar
def ar_header(name: str, size: int) -> bytes:
    h = f"{name:<16}{0:<12}{0:<6}{0:<6}{644:<8}{size:<10}`\n".encode()
    assert len(h) == 60
    return h


def make_thin(names: list[str]) -> bytes:
    """GNU-format thin archive: short names 'x/', long names via '//' table."""
    longtab, members = b"", []
    for n in names:
        if len(n) < 16:
            members.append(ar_header(n + "/", 1234))
        else:
            members.append(ar_header(f"/{len(longtab)}", 1234))
            longtab += (n + "/\n").encode()
    out = b"!<thin>\n"
    if longtab:
        out += ar_header("//", len(longtab)) + longtab + (b"\n" if len(longtab) & 1 else b"")
    return out + b"".join(members)


def test_parse_thin_archive_short_and_long_names():
    names = ["a.o", "mm/filemap.o", "fs/ext4/readpage.o", "block/blk-core.o"]
    thin, got = C.parse_ar(make_thin(names))
    assert thin and got == names


def test_parse_regular_archive_skips_data_and_symtab():
    body = b"xyz"  # odd size -> padded
    data = (b"!<arch>\n" + ar_header("/", 4) + b"\0\0\0\0" + ar_header("foo.o/", 3) + body + b"\n"
            + ar_header("bar.o/", 2) + b"ab")
    thin, got = C.parse_ar(data)
    assert not thin and got == ["foo.o", "bar.o"]


def test_parse_ar_rejects_garbage():
    with pytest.raises(ValueError):
        C.parse_ar(b"hello")


def test_archive_objects_flattens_nested(tmp_path):
    out = tmp_path
    (out / "mm").mkdir()
    (out / "mm" / "built-in.a").write_bytes(make_thin(["filemap.o", "readahead.o"]))
    (out / "vmlinux.a").write_bytes(make_thin(["mm/built-in.a", "block/blk-core.o"]))
    assert C.archive_objects(out / "vmlinux.a", out) == {
        "mm/filemap.o", "mm/readahead.o", "block/blk-core.o"}


@pytest.mark.skipif(not any(shutil.which(t) for t in ("llvm-ar", "llvm-ar-14", "ar")),
                    reason="no ar tool on host")
def test_parse_real_thin_archive(tmp_path):
    tool = next(t for t in ("llvm-ar", "llvm-ar-14", "ar") if shutil.which(t))
    (tmp_path / "fs" / "ext4").mkdir(parents=True)
    objs = ["fs/ext4/readpage.o", "fs/ext4/file.o"]
    for o in objs:
        (tmp_path / o).write_bytes(b"\0" * 8)
    subprocess.run([tool, "cDPrST", "vmlinux.a", *objs], cwd=tmp_path, check=True)
    assert C.archive_objects(tmp_path / "vmlinux.a", tmp_path) == set(objs)


# ------------------------------------------------------------ kbuild files
def test_output_of_command_and_arguments():
    assert C.output_of({"command": "clang -c -o mm/filemap.o /s/mm/filemap.c"}) == "mm/filemap.o"
    assert C.output_of({"arguments": ["clang", "-omm/filemap.o"]}) == "mm/filemap.o"
    assert C.output_of({"command": "clang -c x.c"}) is None


def test_read_compile_commands(tmp_path):
    src, out = tmp_path / "src", tmp_path / "out"
    cc = [
        {"directory": str(out), "file": str(src / FILEMAP),
         "command": f"clang -c -o mm/filemap.o {src / FILEMAP}"},
        {"directory": str(out), "file": "lib/gen.c", "command": "clang -c -o lib/gen.o lib/gen.c"},
    ]
    (tmp_path / "cc.json").write_text(json.dumps(cc))
    assert C.read_compile_commands(tmp_path / "cc.json", src, out) == [
        {"src": FILEMAP, "obj": "mm/filemap.o"},
        {"src": "OUT:lib/gen.c", "obj": "lib/gen.o"},
    ]


def test_read_modules(tmp_path):
    (tmp_path / "fs" / "ext4").mkdir(parents=True)
    (tmp_path / "modules.order").write_text("fs/ext4/ext4.o\nblock/solo.ko\n")
    (tmp_path / "fs" / "ext4" / "ext4.mod").write_text("fs/ext4/file.o\nfs/ext4/readpage.o\n")
    assert C.read_modules(tmp_path) == {
        "ext4": ["fs/ext4/file.o", "fs/ext4/readpage.o"],
        "solo": ["block/solo.o"],
    }


def test_included_sources(tmp_path):
    src, out = tmp_path / "src", tmp_path / "out"
    cmd = (f"savedcmd_mm/filemap.o := clang ...\n\n"
           f"source_mm/filemap.o := {src}/{FILEMAP}\n\n"
           f"deps_mm/filemap.o := \\\n"
           f"  {src}/{FILEMAP} \\\n"
           f"  {src}/{READAHEAD} \\\n"
           f"  {src}/include/linux/fs.h \\\n"
           f"  $(wildcard include/config/X) \\\n"
           f"  include/generated/foo.c \\\n\n"
           f"mm/filemap.o: $(deps_mm/filemap.o)\n")
    assert C.included_sources(cmd, src, out, FILEMAP) == [READAHEAD]
    assert C.cmd_file(out, "mm/filemap.o") == out / "mm" / ".filemap.o.cmd"


# ---------------------------------------------------------------- classify
def test_classify_all_statuses():
    cc = [{"src": FILEMAP, "obj": "mm/filemap.o"},
          {"src": EXT4_FILE, "obj": "fs/ext4/file.o"},
          {"src": BLK_CORE, "obj": "block/blk-core.o"},
          {"src": "OUT:gen.c", "obj": "gen.o"}]
    cl = C.classify(
        src_files=[FILEMAP, READAHEAD, EXT4_FILE, EXT4_READPAGE, BLK_CORE, READ_WRITE, "mm/x.h"],
        cc=cc, builtin_objs={"mm/filemap.o"}, lib_objs={"block/blk-core.o"},
        modules={"ext4": ["fs/ext4/file.o"]}, includes={FILEMAP: [READAHEAD]})
    f = cl.files
    assert f[FILEMAP].status == "builtin" and f[FILEMAP].reason == "in vmlinux.a"
    assert f[READAHEAD].status == "builtin" and "#included by mm/filemap.c" in f[READAHEAD].reason
    assert (f[EXT4_FILE].status, f[EXT4_FILE].module) == ("module", "ext4")
    assert f[BLK_CORE].status == "builtin" and "lib.a" in f[BLK_CORE].reason
    assert f[EXT4_READPAGE].status == "not_built" and f[READ_WRITE].status == "not_built"
    assert "mm/x.h" not in f
    assert cl.modules == {"ext4": [EXT4_FILE]} and cl.generated == 1


def test_classify_builtin_beats_module_include():
    cl = C.classify([FILEMAP, READAHEAD],
                    [{"src": FILEMAP, "obj": "mm/filemap.o"}, {"src": READAHEAD, "obj": "mm/readahead.o"}],
                    builtin_objs={"mm/readahead.o"}, lib_objs=set(),
                    modules={"m": ["mm/filemap.o"]}, includes={FILEMAP: [READAHEAD]})
    assert cl.files[READAHEAD].status == "builtin"
    assert cl.files[FILEMAP].status == "module"


# --------------------------------------------------------- emit -> overlay
def fake_build(tmp_path: Path):
    """A tiny but complete kbuild output tree for collect()."""
    src, out = tmp_path / "src", tmp_path / "out"
    for p in (FILEMAP, READAHEAD, EXT4_FILE, EXT4_READPAGE, BLK_CORE, READ_WRITE):
        (src / p).parent.mkdir(parents=True, exist_ok=True)
        (src / p).write_text("/* */\n")
    (out / "fs" / "ext4").mkdir(parents=True)
    (out / "mm").mkdir()
    entries = [(FILEMAP, "mm/filemap.o"), (EXT4_FILE, "fs/ext4/file.o"), (READ_WRITE, "fs/read_write.o")]
    (out / "compile_commands.json").write_text(json.dumps([
        {"directory": str(out), "file": str(src / s), "command": f"clang -c -o {o} {src / s}"}
        for s, o in entries]))
    (out / "vmlinux.a").write_bytes(make_thin(["mm/filemap.o", "fs/read_write.o"]))
    (out / "modules.order").write_text("fs/ext4/ext4.o\n")
    (out / "fs/ext4/ext4.mod").write_text("fs/ext4/file.o\n")
    (out / "mm" / ".filemap.o.cmd").write_text(
        f"deps_mm/filemap.o := \\\n  {src}/{FILEMAP} \\\n  {src}/{READAHEAD} \\\n\n")
    return src, out


def test_collect_end_to_end(tmp_path):
    src, out = fake_build(tmp_path)
    cl = H.collect(src, out)
    st = {p: r.status for p, r in cl.files.items()}
    assert st == {FILEMAP: "builtin", READAHEAD: "builtin", EXT4_FILE: "module",
                  READ_WRITE: "builtin", EXT4_READPAGE: "not_built", BLK_CORE: "not_built"}


def test_overlay_validates_and_refs_resolve():
    rows = [
        {"path": FILEMAP, "status": "builtin", "module": "", "reason": "in vmlinux.a"},
        {"path": EXT4_FILE, "status": "module", "module": "ext4", "reason": "member of ext4.ko"},
        {"path": EXT4_READPAGE, "status": "not_built", "module": "", "reason": "no compile command"},
        {"path": "arch/x86/not/in/fixture.c", "status": "not_built", "module": "", "reason": "x"},
    ]
    doc = H.build_overlay(rows, {"toolchain": "Debian clang version 19.1.7"}, "arm64", "defconfig",
                          check_refs.known_paths(), "fixtures/samples/tree.sample.json")
    assert validate.validate_doc(doc) == []
    assert check_refs.check_doc(doc) == []
    assert [f["path"] for f in doc["files"]] == [FILEMAP, EXT4_FILE, EXT4_READPAGE]
    assert doc["modules"] == [{"name": "ext4", "files": [EXT4_FILE]}]
    assert "3 of 4" in doc["generated_by"]["provenance"]
    full = H.build_overlay(rows, {}, "arm64", "defconfig", None, "")
    assert len(full["files"]) == 4 and validate.validate_doc(full) == []


def test_config_name():
    assert H.config_name("defconfig") == "defconfig"
    assert H.config_name("/x/y/my.config") == "my"


def test_parse_cmd_source_target_and_host():
    tgt = ("savedcmd_mm/filemap.o := clang -Wp,-MMD --target=aarch64-linux-gnu -c -o mm/filemap.o "
           "/s/mm/filemap.c\n\nsource_mm/filemap.o := /s/mm/filemap.c\n")
    host = ("savedcmd_scripts/x.o := clang -Wp,-MMD -O2 -c -o scripts/x.o /s/mm/readahead.c\n\n"
            "source_scripts/x.o := /s/mm/readahead.c\n")
    assert C.parse_cmd_source(tgt) == ("mm/filemap.o", "/s/mm/filemap.c", True)
    assert C.parse_cmd_source(host) == ("scripts/x.o", "/s/mm/readahead.c", False)
    assert C.parse_cmd_source("savedcmd_x := ld -o x\n") is None


def test_cmd_scan_finds_objects_missing_from_compile_commands(tmp_path):
    """compile_commands.json skips objects outside vmlinux.a/modules; .cmd files don't."""
    src, out = fake_build(tmp_path)
    (out / "block").mkdir()
    (out / "block" / ".blk-core.o.cmd").write_text(
        f"savedcmd_block/blk-core.o := clang --target=aarch64-linux-gnu -c -o block/blk-core.o "
        f"{src}/{BLK_CORE}\n\nsource_block/blk-core.o := {src}/{BLK_CORE}\n")
    (out / "fs" / "ext4" / ".host.o.cmd").write_text(
        f"savedcmd_fs/ext4/host.o := clang -c -o fs/ext4/host.o {src}/{EXT4_READPAGE}\n\n"
        f"source_fs/ext4/host.o := {src}/{EXT4_READPAGE}\n")
    entries, host = C.read_cmd_sources(out, src)
    assert entries == [{"src": BLK_CORE, "obj": "block/blk-core.o"}] and host == {EXT4_READPAGE}
    f = H.collect(src, out).files
    assert f[BLK_CORE].status == "builtin" and "not in vmlinux.a" in f[BLK_CORE].reason
    assert f[EXT4_READPAGE].status == "not_built" and "host program" in f[EXT4_READPAGE].reason
