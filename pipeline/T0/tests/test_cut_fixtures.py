"""Unit tests for the fixture cutter's parsers, run on the vendored real files."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "pipeline" / "T0"))
import cut_fixtures as cf  # noqa: E402

SRC = ROOT / "fixtures" / "src"


def test_pattern_matches_get_maintainer_semantics():
    assert cf.pattern_matches("fs/ext4/", "fs/ext4/file.c")
    assert cf.pattern_matches("fs/ext4/", "fs/ext4/sub/x.c")
    assert not cf.pattern_matches("fs/ext4/", "fs/ext2/file.c")
    assert cf.pattern_matches("mm/*", "mm/filemap.c")
    assert not cf.pattern_matches("mm/*", "mm/damon/core.c")
    assert cf.pattern_matches("mm/filemap.c", "mm/filemap.c")
    assert not cf.pattern_matches("mm/filemap.c", "mm/filemap.cc")


def test_strip_c_keeps_lines_and_blanks_comments():
    src = 'int a; /* x\n y */ char *s = "f(oo)";\n#define X(y) \\\n  y\nint b;\n'
    out = cf.strip_c(src)
    assert out.count("\n") == src.count("\n")
    assert "x" not in out and "f(oo)" not in out and "define" not in out
    assert "int b;" in out


def test_parse_makefile_skips_ifdef_blocks():
    mk = "obj-y := a.o \\\n  b.o\nifdef CONFIG_X\nobj-y += c.o\nendif\nobj-$(CONFIG_D) += d.o\n"
    got = cf.parse_makefile(mk)
    assert ("obj", "y", ["a.o", "b.o"]) in got
    assert ("obj", "D", ["d.o"]) in got
    assert all("c.o" not in toks for _, _, toks in got)


def test_kbuild_map_composite_object_on_real_ext4_makefile():
    text = (SRC / "fs/ext4/Makefile").read_text()
    m = cf.kbuild_map("fs/ext4/Makefile", text, {"fs/ext4/file.c", "fs/ext4/readpage.c"})
    assert m["fs/ext4/file.c"] == {"makefile": "fs/ext4/Makefile", "condition": "EXT4_FS", "object": "ext4.o"}


def test_scan_functions_on_vendored_sources_points_at_real_lines():
    for path in cf.SOURCES:
        raw = (SRC / path).read_text()
        lines = raw.split("\n")
        funcs, _ = cf.scan_functions(path, raw)
        assert funcs, path
        for f in funcs:
            span = "\n".join(lines[f["start_line"] - 1: f["end_line"]])
            assert f["name"] in span
            assert lines[f["end_line"] - 1].rstrip() == "}"
            assert f["id"].startswith(path + ":")


def test_parse_kconfig_on_real_file():
    syms = cf.parse_kconfig("fs/ext4/Kconfig", (SRC / "fs/ext4/Kconfig").read_text())
    names = {s["name"]: s for s in syms}
    assert "EXT4_FS" in names  # obj-$(CONFIG_EXT4_FS) in the vendored Makefile
    assert names["EXT4_FS"]["type"] in ("bool", "tristate")
