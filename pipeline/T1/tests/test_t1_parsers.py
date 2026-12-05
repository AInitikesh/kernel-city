"""T1 parser tests on the vendored real files in fixtures/ (no kernel repo needed)."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "pipeline" / "T1"))

from extract_tree import count_lines, kernel_version, language  # noqa: E402
from kbuild import kbuild_map, parse_makefile  # noqa: E402
from kconfig import parse_kconfig  # noqa: E402
from maintainers import Matcher, Pattern, parse_maintainers, person, section_json  # noqa: E402

FIX = ROOT / "fixtures"
SRC = FIX / "src"
SAMPLE = json.loads((FIX / "samples" / "tree.sample.json").read_text())
SLICE_FILES = {f["path"] for f in SAMPLE["files"]}
SLICE_DIRS = {d["path"] for d in SAMPLE["dirs"]}


# ---------------------------------------------------------------- MAINTAINERS

def sections():
    return parse_maintainers((FIX / "MAINTAINERS.slice").read_text())


def titles(secs, idxs):
    return [secs[i]["title"] for i in idxs]


def test_parse_maintainers_slice_has_all_66_sections():
    secs = sections()
    assert len(secs) == 66
    assert {s["title"] for s in secs} == {m["title"] for m in SAMPLE["maintainers"]}


def test_parse_maintainers_skips_preamble():
    text = ("List of maintainers\n===================\n\n"
            "Descriptions of section entries\n---\n\n"
            "\tM: *Mail* patches to: FullName <address@domain>\n\n"
            "Maintainers List\n----------------\n\n"
            "FOO\nM:\tA B <a@b.c>\nS:\tMaintained\nF:\tfoo/\n\n"
            "THE REST\nM:\tL T <t@l.org>\nF:\t*\nF:\t*/\n")
    secs = parse_maintainers(text)
    assert [s["title"] for s in secs] == ["FOO", "THE REST"]


def test_pattern_semantics_match_get_maintainer():
    assert Pattern("fs/ext4/").match("fs/ext4/sub/x.c")
    assert not Pattern("fs/ext4/").match("fs/ext2/file.c")
    assert Pattern("mm/*").match("mm/filemap.c")
    assert not Pattern("mm/*").match("mm/damon/core.c")
    assert Pattern("block/bfq-*").match("block/bfq-iosched.c")
    assert Pattern("include/linux/*aio*.h").match("include/linux/aio.h")
    assert Pattern("mm/filemap.c").match("mm/filemap.c")
    # a glob-free pattern naming a directory covers it recursively
    assert Pattern("fs/ext4", {"fs/ext4"}).match("fs/ext4/file.c")
    assert not Pattern("fs/ext4").match("fs/ext4/file.c")
    # THE REST
    assert Pattern("*/").match("drivers/x/y.c") and Pattern("*").match("Makefile")
    assert not Pattern("*").match("mm/filemap.c")
    assert Pattern("*/").specificity == -1


def test_matcher_orders_most_specific_first_and_honours_excludes():
    secs = parse_maintainers(
        "BROAD\nF:\tfs/\n\nNARROW\nF:\tfs/ext4/file.c\n\nGLOB\nF:\tfs/ext4/*\nX:\tfs/ext4/super.c\n\n"
        "NAMED\nN:\text4\n\nREST\nF:\t*\nF:\t*/\n")
    m = Matcher(secs, {"fs", "fs/ext4"})
    assert titles(secs, m.match("fs/ext4/file.c")) == ["NARROW", "GLOB", "BROAD", "NAMED", "REST"]
    assert titles(secs, m.match("fs/ext4/super.c")) == ["BROAD", "NAMED", "REST"]
    assert titles(secs, m.match_dir("fs/ext4")) == ["GLOB", "BROAD", "REST"] or \
        titles(secs, m.match_dir("fs/ext4")) == ["BROAD", "REST"]


def test_matcher_on_slice_covers_sample_sections():
    """Every section T0 found for a slice file is found by T1 too."""
    secs = sections()
    m = Matcher(secs, SLICE_DIRS)
    sample_titles = [s["title"] for s in SAMPLE["maintainers"]]
    for f in SAMPLE["files"]:
        want = {sample_titles[i] for i in f.get("maintainers", [])}
        got = set(titles(secs, m.match(f["path"])))
        assert want <= got, f["path"]


def test_ext4_file_is_owned_by_ext4_section():
    secs = sections()
    got = titles(secs, Matcher(secs, SLICE_DIRS).match("fs/ext4/file.c"))
    assert got[0] == "EXT4 FILE SYSTEM"


def test_person_and_section_json():
    assert person("Jens Axboe <axboe@kernel.dk>") == {"name": "Jens Axboe", "email": "axboe@kernel.dk"}
    assert person("x@y.org") == {"name": "x@y.org", "email": "x@y.org"}
    js = section_json(next(s for s in sections() if s["title"] == "BLOCK LAYER"))
    assert js["status"] == "Maintained" and "block/" in js["files"]
    assert js["maintainers"][0]["email"] == "axboe@kernel.dk"


# ---------------------------------------------------------------- Kbuild

def test_kbuild_ext4_composite_and_conditions():
    kb = kbuild_map("fs/ext4/Makefile", (SRC / "fs/ext4/Makefile").read_text(), SLICE_FILES)
    assert kb["fs/ext4/file.c"] == {"makefile": "fs/ext4/Makefile", "condition": "EXT4_FS", "object": "ext4.o"}
    assert kb["fs/ext4/acl.c"]["condition"] == "EXT4_FS && EXT4_FS_POSIX_ACL"
    assert kb["fs/ext4/inode-test.c"]["condition"] == "EXT4_KUNIT_TESTS"


def test_kbuild_block_bfq_and_partitions_dir_ignored():
    kb = kbuild_map("block/Makefile", (SRC / "block/Makefile").read_text(), SLICE_FILES)
    assert kb["block/bfq-iosched.c"] == {"makefile": "block/Makefile", "condition": "IOSCHED_BFQ", "object": "bfq.o"}
    assert kb["block/blk-core.c"]["condition"] == "y"
    assert not any(k.startswith("block/partitions/") for k in kb)


def test_kbuild_agrees_with_sample_outside_ifdef():
    """Where T0 (which skipped ifdef blocks) has an entry, T1 has the same one,
    except that T1 joins composite conditions with ' && '."""
    got = {}
    for mk in ("mm/Makefile", "block/Makefile", "fs/Makefile", "fs/ext4/Makefile"):
        got.update(kbuild_map(mk, (SRC / mk).read_text(), SLICE_FILES))
    for f in SAMPLE["files"]:
        if "kbuild" not in f:
            continue
        mine = got[f["path"]]
        assert mine["makefile"] == f["kbuild"]["makefile"]
        assert mine["object"] == f["kbuild"]["object"]
        assert f["kbuild"]["condition"] in mine["condition"].split(" && "), f["path"]


def test_kbuild_ifdef_blocks_are_folded():
    text = "ifdef CONFIG_MMU\nobj-y += a.o\nobj-$(CONFIG_X) += b.o\nelse\nobj-y += c.o\nendif\n" \
           "ifeq ($(CONFIG_Y),y)\nobj-y += d.o\nendif\nifeq ($(ARCH),x86)\nobj-y += e.o\nendif\n"
    existing = {f"m/{x}.c" for x in "abcde"}
    kb = kbuild_map("m/Makefile", text, existing)
    assert kb["m/a.c"]["condition"] == "MMU"
    assert kb["m/b.c"]["condition"] == "MMU && X"
    assert kb["m/d.c"]["condition"] == "Y"
    assert "m/c.c" not in kb and "m/e.c" not in kb
    assert parse_makefile(text)[0] == ("obj", "MMU", ["a.o"])


def test_kbuild_mm_ifdef_mmu_entries_present():
    kb = kbuild_map("mm/Makefile", (SRC / "mm/Makefile").read_text(), SLICE_FILES)
    # mm/Makefile has 'ifdef CONFIG_MMU' with obj-$(CONFIG_ADVISE_SYSCALLS) += madvise.o
    assert any(v["condition"].startswith("MMU") for v in kb.values())
    assert kb["mm/filemap.c"]["condition"] == "y"


def test_kbuild_subdir_objects_and_asm():
    kb = kbuild_map("a/Makefile", "obj-y += sub/x.o y.o\nobj-m += z.o\n", {"a/sub/x.c", "a/y.S", "a/z.rs"})
    assert kb["a/sub/x.c"]["object"] == "sub/x.o"
    assert kb["a/y.S"]["condition"] == "y" and kb["a/z.rs"]["condition"] == "y"


# ---------------------------------------------------------------- Kconfig

def test_kconfig_ext4_matches_sample():
    got = parse_kconfig("fs/ext4/Kconfig", (SRC / "fs/ext4/Kconfig").read_text())
    want = [k for k in SAMPLE["kconfig"] if k["defined_in"] == "fs/ext4/Kconfig"]
    assert [k["name"] for k in got] == [k["name"] for k in want]
    for g, w in zip(got, want):
        assert g == w, g["name"]


def test_kconfig_block_matches_sample():
    got = parse_kconfig("block/Kconfig", (SRC / "block/Kconfig").read_text())
    want = [k for k in SAMPLE["kconfig"] if k["defined_in"] == "block/Kconfig"]
    assert {k["name"] for k in got} == {k["name"] for k in want}
    for g in got:
        assert g["type"] in ("bool", "tristate", "string", "int", "hex", "unknown")


def test_kconfig_help_text_is_skipped():
    text = ('config FOO\n\tbool "Foo"\n\tdepends on BAR\n\thelp\n\t  Say Y.\n'
            '\t  depends on nothing here\n\t  bool "not a prompt"\n\n'
            'menuconfig BAZ\n\ttristate\n\tprompt "Baz thing"\n\tdepends on A || \\\n\t\tB\n'
            '\tdepends on C\n\nconfig QUX\n\tdef_bool y\n')
    got = parse_kconfig("x/Kconfig", text)
    assert got[0] == {"name": "FOO", "type": "bool", "defined_in": "x/Kconfig", "line": 1,
                      "prompt": "Foo", "depends_on": "BAR"}
    assert got[1]["prompt"] == "Baz thing" and got[1]["depends_on"] == "(A || B) && C"
    assert got[1]["line"] == 9
    assert got[2]["type"] == "bool" and got[2]["line"] == 16


# ---------------------------------------------------------------- small helpers

def test_count_lines_and_language():
    assert count_lines(b"") == 0 and count_lines(b"a\n") == 1 and count_lines(b"a\nb") == 2
    data = (SRC / "mm/filemap.c").read_bytes()
    assert count_lines(data) == next(f["lines"] for f in SAMPLE["files"] if f["path"] == "mm/filemap.c")
    for f in SAMPLE["files"]:
        assert language(f["path"]) == f["language"], f["path"]


def test_kernel_version():
    mk = "VERSION = 7\nPATCHLEVEL = 4\nSUBLEVEL = 0\nEXTRAVERSION = -rc5\nNAME = Baby Opossum\n"
    assert kernel_version(mk) == "7.4-rc5"


def test_pattern_char_class_and_double_star():
    assert Pattern("lib/locking*.[ch]").match("lib/locking-selftest-rlock.h")
    assert not Pattern("lib/locking*.[ch]").match("lib/locking-selftest.rs")
    assert Pattern("drivers/**/foo*.c").match("drivers/a/b/c/foo1.c")
    assert not Pattern("drivers/*/foo*.c").match("drivers/a/b/foo1.c")
    # names with '.' never get the directory slash (get_maintainer's -d sees '\.')
    assert not Pattern("drivers/x.y", {"drivers/x.y"}).match("drivers/x.y/z.c")


def test_last_matching_line_of_a_section_decides_specificity():
    # get_maintainer overwrites a section's value with each matching line, so a
    # trailing N: line (0) outranks nothing even after a deep F: match.
    secs = parse_maintainers("SOC\nF:\tarch/arm/boot/dts/imx/\nN:\timx\n\nOF\nF:\tarch/*/boot/dts/\n")
    m = Matcher(secs, {"arch", "arch/arm", "arch/arm/boot", "arch/arm/boot/dts", "arch/arm/boot/dts/imx"})
    assert m.match_scored("arch/arm/boot/dts/imx/a.dts") == [(1, 4), (0, 0)]


def test_the_rest_dropped_when_another_section_has_a_list():
    secs = parse_maintainers("A\nL:\tlist@x.org\nF:\ta/\n\nB\nF:\tb/\n\n"
                             "C\nL:\tsubs@x.org (subscribers-only)\nF:\tc/\n\n"
                             "THE REST\nL:\tlkml@x.org\nF:\t*\nF:\t*/\n")
    m = Matcher(secs, {"a", "b", "c"})
    assert titles(secs, m.match("a/x.c")) == ["A"]
    assert titles(secs, m.match("b/x.c")) == ["B", "THE REST"]
    assert titles(secs, m.match("c/x.c")) == ["C", "THE REST"]
    assert titles(secs, m.match("Makefile")) == ["THE REST"]
