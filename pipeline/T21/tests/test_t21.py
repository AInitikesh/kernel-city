"""T21 tests: parsing of the LLVM dumps (synthetic, no build needed) + checks on the real data (skipped if absent)."""
import json
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(ROOT / "tools"))

import compare_log  # noqa: E402
import initcalls as ic  # noqa: E402

REAL = ROOT / "data" / "initcalls.json"
MAP = Path("/home/nbhad/claude/kernel-build/arm64-defconfig/System.map")


def _hexline(addr: int, data: bytes) -> str:
    groups = [data[i:i + 4].hex() for i in range(0, len(data), 4)]
    return f" {addr:016x} " + " ".join(groups) + "  ................"


def synthetic():
    """Two levels: early with 1 entry, level 6 with 2 entries (one sync), no console."""
    base = 0xFFFF800082294530
    funcs = {"foo_init": 0xFFFF800081FE9548, "bar_driver_init": 0xFFFF800081FE9600, "baz_init6": 0xFFFF800081FE9700}
    entries = [(base, "foo_init"), (base + 4, "bar_driver_init"), (base + 8, "baz_init6")]
    raw = b"".join(((funcs[f] - a) & 0xFFFFFFFF).to_bytes(4, "little") for a, f in entries)
    nm = "\n".join([
        f"{funcs['foo_init']:016x} t foo_init",
        f"{funcs['bar_driver_init']:016x} t bar_driver_init",
        f"{funcs['baz_init6']:016x} T baz_init6",
        f"{base:016x} D __initcall_start",
        f"{base:016x} d __initcall__kmod_foo__1_10_foo_initearly",
        f"{base + 4:016x} D __initcall0_start",
        f"{base + 4:016x} D __initcall1_start",
        f"{base + 4:016x} D __initcall2_start",
        f"{base + 4:016x} D __initcall3_start",
        f"{base + 4:016x} D __initcall4_start",
        f"{base + 4:016x} D __initcall5_start",
        f"{base + 4:016x} D __initcall6_start",
        f"{base + 4:016x} d __initcall__kmod_bar__2_20_bar_driver_init6",
        f"{base + 8:016x} d __initcall__kmod_baz__3_30_baz_init66s",
        f"{base + 12:016x} D __initcall7_start",
        f"{base + 12:016x} D __initcall_end",
    ])
    dump = "vmlinux:\tfile format elf64-littleaarch64\nContents of section .init.data:\n" + \
        _hexline(base - 16, bytes(16)) + "\n" + _hexline(base, raw + bytes(4)) + "\n"
    return nm, dump, funcs


def test_read_entries_follows_prel32_offsets():
    nm_text, dump, funcs = synthetic()
    entries = ic.read_entries(ic.parse_nm(nm_text), dump)
    assert [(e["level"], e["position"]) for e in entries] == [("early", 0), ("6", 0), ("6", 1)]
    assert [e["function_symbols"] for e in entries] == [["foo_init"], ["bar_driver_init"], ["baz_init6"]]
    assert entries[2]["function_address"] == funcs["baz_init6"]


def test_split_entry_uses_level_for_suffix():
    # a function whose name ends in the level digit, registered with the _sync macro
    sp = ic.split_entry("__initcall__kmod_baz__3_30_baz_init66s", "6")
    assert sp == {"modname": "baz", "line": 30, "function": "baz_init6", "id": "6s"}
    assert ic.split_entry("__initcall__kmod_x__1_2_fn6", "6")["function"] == "fn"
    assert ic.split_entry("__initcall__kmod_do_mounts__9_100_fn_rootfs", "5")["id"] == "rootfs"
    assert ic.split_entry("__initcall__kmod_vt__636_4029_con_initcon", "console")["function"] == "con_init"
    assert ic.section_of_id("6s") == ".initcall6s.init" and ic.section_of_id("con") == ".con_initcall.init"


def test_hexdump_gap_is_an_error():
    with pytest.raises(ValueError):
        ic.parse_hexdump(" ffff800000000000 00000000  ....", 0xFFFF800000000000, 0xFFFF800000000008)


def test_archive_symbols():
    text = ("vmlinux.a(fs/ext4/super.o):\tfile format elf64-littleaarch64\n"
            "0000000000000000 l       .initcall6.init\t0000000000000000 __initcall__kmod_ext4__1_7751_ext4_init_fs6\n")
    assert ic.parse_archive_syms(text) == {
        "__initcall__kmod_ext4__1_7751_ext4_init_fs6": ("fs/ext4/super.o", ".initcall6.init")}


def test_macro_and_file_picking():
    assert ic.macro_on_line("module_init(ext4_init_fs);", "ext4_init_fs") == "module_init"
    assert ic.macro_arg("module_platform_driver(foo_driver);", "module_platform_driver") == "foo_driver"
    lines = {
        "a.c": ["", "#include \"b.c\""],
        "b.c": ["static int __init foo_init(void) { return 0; }", "core_initcall(foo_init);"],
        "m.c": ["module_platform_driver(bar_driver);", "module_phy_driver(drivers);"],
        "x.c": ["module_platform_driver_probe(qux_driver,", "\t\t\t     qux_probe);"],
    }
    has = lambda f, n: (f, n) == ("b.c", "foo_init")  # noqa: E731
    assert ic.pick_file("foo_init", 2, ["a.c", "b.c"], lines.get, has)[:2] == ("b.c", "symbol+line")
    assert ic.pick_file("bar_driver_init", 1, ["m.c"], lines.get, has)[:2] == ("m.c", "line")
    assert ic.pick_file("phy_module_init", 2, ["m.c"], lines.get, has)[:2] == ("m.c", "object+macro")
    f, how, stmt = ic.pick_file("qux_driver_init", 2, ["x.c"], lines.get, has)
    assert how == "line" and stmt.startswith("module_platform_driver_probe(")
    assert ic.renamed_by_define(["#define init_elf_binfmt\t\tinit_compat_elf_binfmt"], "init_compat_elf_binfmt") == "init_elf_binfmt"


def test_parse_deps():
    cmd = "source_x.o := /s/a.c\n\ndeps_x.o := \\\n  /s/a.c \\\n  /s/include/linux/x.h \\\n  $(wildcard include/config/X) \\\n  /s/k/b.c \\\n\nx.o: $(deps_x.o)\n"
    assert ic.parse_deps(cmd, "/s") == ["a.c", "include/linux/x.h", "k/b.c"]


def test_compare_log_parsing_and_order():
    log = "\n".join([
        "[    0.010000] calling  foo_init+0x0/0x40 @ 1",
        "[    0.010100] initcall foo_init+0x0/0x40 returned 0 after 3 usecs",
        "[    0.020000] calling  bar_init+0x0/0x10 @ 1",
        "[    0.020100] initcall bar_init+0x0/0x10 returned -19 after 1 usecs",
        "[    5.000000] calling  mod_init+0x0/0x10 [somemod] @ 120",
    ])
    calls = compare_log.parse_log(log)
    assert [(c["name"], c["module"], c["ret"]) for c in calls] == [
        ("foo_init", None, 0), ("bar_init", None, -19), ("mod_init", "somemod", None)]
    doc = {"initcalls": [{"function": n, "level": "6"} for n in ("foo_init", "skipped_init", "bar_init")]}
    rep = compare_log.compare(doc, calls)
    assert rep["same_relative_order"] and rep["ours_only"] == ["skipped_init"] and rep["log_modules"] == 1
    assert rep["nonzero_returns"] == [{"name": "bar_init", "ret": -19, "level": "6"}]


@pytest.mark.skipif(not REAL.exists(), reason="data/initcalls.json not built (make initcalls-T21)")
def test_real_document_is_valid_and_clean():
    import check_refs
    import validate
    doc = json.loads(REAL.read_text())
    assert validate.validate_doc(doc) == []
    assert check_refs.check_doc(doc) == []
    st = doc["generated_by"]["stats"]
    assert st["problems"] == 0 and st["file_unverified"] == 0
    levels = [lv["level"] for lv in doc["levels"]]
    assert levels == ["early", "0", "1", "2", "3", "4", "5", "6", "7", "console"]
    ext4 = next(i for i in doc["initcalls"] if i["function"] == "ext4_init_fs")
    assert (ext4["symbol"], ext4["level"], ext4["macro"]) == ("fs/ext4/super.c:ext4_init_fs", "6", "module_init")
    assert len(doc["edges"]) == len(doc["initcalls"])
    assert {e["caller"] for e in doc["edges"]} == {"init/main.c:do_one_initcall", "kernel/printk/printk.c:console_init"}


@pytest.mark.skipif(not (REAL.exists() and MAP.exists()), reason="needs data/initcalls.json and T2's System.map")
def test_real_document_matches_system_map():
    # Load T21's demo.py by path: a bare `import demo` can pick up another
    # task's demo module already imported by the same pytest run.
    import importlib.util
    spec = importlib.util.spec_from_file_location("t21_demo", HERE.parent / "demo.py")
    demo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(demo)
    doc = json.loads(REAL.read_text())
    assert demo.check_system_map(doc, MAP.read_text()) == []
