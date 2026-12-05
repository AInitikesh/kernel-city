"""Tests for T7. Unit tests need no libclang; the data tests run against
data/symbols.json + data/calls.json when they were made by T7 (skipped otherwise)."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(ROOT / "tools"))

import check_systemmap as csm  # noqa: E402
import extract_tu as xt  # noqa: E402
import merge  # noqa: E402
from validate import validate_doc  # noqa: E402

B = "/k/build"
S = "/k/src"


# ------------------------------------------------------------- extract_tu helpers

def test_clang_args_drops_output_deps_and_source_however_spelled():
    e = {"directory": B, "file": f"{S}/arch/arm64/kvm/hyp/exception.c",
         "command": f"clang -Wp,-MMD,a/.x.o.d -nostdinc -I./include -DX='\"y z\"' -c "
                    f"-o arch/arm64/kvm/hyp/vhe/../exception.o {S}/arch/arm64/kvm/hyp/vhe/../exception.c"}
    assert xt.clang_args(e) == ["-nostdinc", "-I./include", '-DX="y z"']


def test_clang_args_arguments_form():
    e = {"directory": B, "file": "mm/filemap.c",
         "arguments": ["clang", "-O2", "-c", "-o", "mm/filemap.o", "mm/filemap.c"]}
    assert xt.clang_args(e) == ["-O2"]


def test_cache_name_depends_on_args_and_version():
    a = xt.cache_name("mm/filemap.c", ["-O2"])
    assert a == xt.cache_name("mm/filemap.c", ["-O2"])
    assert a != xt.cache_name("mm/filemap.c", ["-O1"])
    assert a.startswith("mm__filemap.c.") and a.endswith(".json")


DEFS = {
    # bodies as libclang tokenises them (from include/linux/export.h and fs/ext4/ext4.h)
    "EXPORT_SYMBOL": ["_EXPORT_SYMBOL", "(", "sym", ",", '""', ")"],
    "EXPORT_SYMBOL_FOR_EXT4_TEST": ["EXPORT_SYMBOL_FOR_MODULES", "(", "sym", ",", '"ext4-test"', ")"],
    "EXPORT_SYMBOL_FOR_KVM": [],
    "EXPORT_SYMBOL_IF_KUNIT": ["EXPORT_SYMBOL_NS", "(", "symbol", ",", '"EXPORTED_FOR_KUNIT_TESTING"', ")"],
    "EXPORT_SYMBOL_ACPI_LIB": ["__EXPORT_SYMBOL", "(", "sym", ",", '"GPL"', ",", '"ACPI"', ")"],
}


@pytest.mark.parametrize("name,want", [
    ("EXPORT_SYMBOL", "EXPORT_SYMBOL"),
    ("EXPORT_SYMBOL_GPL", "EXPORT_SYMBOL_GPL"),
    ("EXPORT_SYMBOL_FOR_MODULES", "EXPORT_SYMBOL_FOR_MODULES"),
    ("EXPORT_SYMBOL_FOR_EXT4_TEST", "EXPORT_SYMBOL_FOR_MODULES"),
    ("EXPORT_SYMBOL_IF_KUNIT", "EXPORT_SYMBOL_NS"),
    ("EXPORT_SYMBOL_ACPI_LIB", "EXPORT_SYMBOL_NS_GPL"),
    ("EXPORT_SYMBOL_FOR_KVM", None),      # compiled out: empty expansion
    ("EXPORT_SYMBOL_UNKNOWN", None),
])
def test_resolve_export(name, want):
    assert xt.resolve_export(name, DEFS) == want


def test_kernel_doc_before():
    lines = ["/**", " * vfs_x - do x", " */", "int vfs_x(void)", "{", "}",
             "/* plain */", "int y(void)", "{", "}", "", "int z(void)"]
    assert xt.kernel_doc_before(lines, 4)
    assert not xt.kernel_doc_before(lines, 8)
    assert not xt.kernel_doc_before(lines, 12)
    assert not xt.kernel_doc_before(lines, 1)


def test_name_spelled_rejects_macro_pasted_names():
    assert xt.name_spelled("vfs_read", "ssize_t vfs_read (struct file *f)\n{}")
    assert not xt.name_spelled("__do_sys_read", "SYSCALL_DEFINE3(read, unsigned int, fd)\n{}")
    assert not xt.name_spelled("read", "SYSCALL_DEFINE3(read_x, int)")


# ------------------------------------------------------------- merge rules

def fn(file, name, start, end=None, static=False, calls=(), inline=False):
    return {"name": name, "file": file, "start_line": start, "end_line": end or start + 3,
            "static": static, "inline": inline, "kernel_doc": False,
            "signature": f"int {name}(void)", "calls": [list(c) for c in calls]}


def tu(file, functions, exports=(), dropped=()):
    return {"file": file, "functions": functions, "exports": [list(e) for e in exports],
            "dropped": [list(d) for d in dropped], "n_errors": 0}


UNITS = {"mm/a.c": "vmlinux", "mm/b.c": "vmlinux", "drivers/m/x.c": "m", "drivers/n/y.c": "n"}


def docs():
    hdr = fn("include/linux/h.h", "helper", 10, static=True, inline=True,
             calls=[(11, 5, "core", None, False)])
    return [
        tu("mm/a.c", [
            hdr,
            fn("mm/a.c", "local", 5, static=True),
            fn("mm/a.c", "core", 20, calls=[(21, 3, "local", ["mm/a.c", 5], True),
                                             (22, 3, "local", ["mm/a.c", 5], True),
                                             (23, 3, "helper", ["include/linux/h.h", 10], True),
                                             (24, 3, "probe", None, False),
                                             (25, 3, "memcpy", None, False)]),
            fn("mm/a.c", "twice", 40), fn("mm/a.c", "twice", 50),
        ], exports=[("core", "EXPORT_SYMBOL_GPL", 30, "EXPORT_SYMBOL_GPL"),
                    ("some_table", "EXPORT_SYMBOL", 31, "EXPORT_SYMBOL")]),
        tu("mm/b.c", [hdr, fn("mm/b.c", "local", 7, static=True),
                      fn("mm/b.c", "user", 12, calls=[(13, 2, "core", None, False),
                                                       (14, 2, "local", ["mm/b.c", 7], True)])]),
        tu("drivers/m/x.c", [fn("drivers/m/x.c", "probe", 3, calls=[(4, 1, "core", None, False)])]),
        tu("drivers/n/y.c", [fn("drivers/n/y.c", "probe", 3)]),
    ]


def edge(edges, caller, name):
    return [e for e in edges if e["caller"] == caller and e["callee_name"] == name]


def test_build_docs_symbols_ids_dedupe_exports():
    syms, _edges, stats = merge.build_docs(docs(), UNITS)
    ids = [s["id"] for s in syms]
    assert ids.count("include/linux/h.h:helper") == 1  # header function seen in two TUs
    assert "mm/a.c:twice" in ids and "mm/a.c:twice@50" in ids
    assert "mm/a.c:local" in ids and "mm/b.c:local" in ids
    by = {s["id"]: s for s in syms}
    assert by["mm/a.c:core"]["exported"] == "EXPORT_SYMBOL_GPL"
    assert by["mm/b.c:user"]["exported"] is None
    assert stats["export_uses_not_matched_to_a_function"] == 1  # some_table is data


def test_build_docs_edges():
    _syms, edges, stats = merge.build_docs(docs(), UNITS)
    [e] = edge(edges, "mm/a.c:core", "local")
    assert e["callee"] == "mm/a.c:local" and e["count"] == 2 and e["line"] == 21
    assert edge(edges, "mm/b.c:user", "local")[0]["callee"] == "mm/b.c:local"  # static, same file
    assert edge(edges, "mm/b.c:user", "core")[0]["callee"] == "mm/a.c:core"    # extern, unique
    assert edge(edges, "mm/a.c:core", "helper")[0]["callee"] == "include/linux/h.h:helper"
    assert edge(edges, "include/linux/h.h:helper", "core")[0]["callee"] == "mm/a.c:core"
    # probe is defined in two modules and vmlinux calls it: ambiguous -> null
    assert edge(edges, "mm/a.c:core", "probe")[0]["callee"] is None
    assert edge(edges, "mm/a.c:core", "memcpy")[0]["callee"] is None
    # module calls into vmlinux
    assert edge(edges, "drivers/m/x.c:probe", "core")[0]["callee"] == "mm/a.c:core"
    assert stats["call_sites_unresolved"] == 2
    assert all(e["kind"] == "direct" and e["confidence"] == "confirmed" for e in edges)


def test_pick_global_prefers_callers_unit():
    g = {"probe": [{"id": "drivers/m/x.c:probe", "file": "drivers/m/x.c"},
                   {"id": "drivers/n/y.c:probe", "file": "drivers/n/y.c"}]}
    assert merge.pick_global("probe", "n", g, UNITS) == "drivers/n/y.c:probe"
    assert merge.pick_global("probe", "vmlinux", g, UNITS) is None
    assert merge.pick_global("nope", "n", g, UNITS) is None


def test_documents_validate():
    syms, edges, stats = merge.build_docs(docs(), UNITS)
    s = merge.header("symbols", "arm64", "defconfig", "clang", stats, "test") | {"symbols": syms}
    c = merge.header("calls", "arm64", "defconfig", "clang", stats, "test") | {"edges": edges}
    assert validate_doc(s) == []
    assert validate_doc(c) == []


def test_read_units(tmp_path):
    p = tmp_path / "files.tsv"
    p.write_text("# path\tstatus\tmodule\treason\nmm/a.c\tbuiltin\t\tx\n"
                 "fs/x/y.c\tmodule\tfs/x/x\tx\narch/x86/z.c\tnot_built\t\tx\n")
    assert merge.read_units(p) == {"mm/a.c": "vmlinux", "fs/x/y.c": "fs/x/x"}


def test_system_map_check(tmp_path):
    m = tmp_path / "System.map"
    m.write_text("ffff0001 T core\nffff0002 r __ksymtab_core\nffff0003 t local\nffff0004 r __ksymtab_tbl\n")
    text, ks = csm.read_map(m)
    assert text == {"core", "local"} and ks == {"core", "tbl"}
    syms, _e, _s = merge.build_docs(docs(), UNITS)
    r = csm.check(syms, UNITS, text, ks)
    assert r["exported_builtin"] == 1 and r["exported_builtin_missing_ksymtab"] == 0
    assert r["ksymtab_matched_to_function"] == 1
    assert "mm/b.c:user" in r["global_missing_examples"]


# ------------------------------------------------------------- real data (when present)

DATA = ROOT / "data"


def _real(name):
    p = DATA / name
    if not p.exists():
        pytest.skip(f"data/{name} not generated (make symbols-T7)")
    d = json.loads(p.read_text())
    if d["build"].get("extractor") != "libclang":
        pytest.skip("not T7 output")
    return d


def test_real_matches_fixture_symbols():
    """Functions of the vendored fixture files have the same lines as T0's regex scan."""
    real = {s["id"]: s for s in _real("symbols.json")["symbols"]}
    sample = json.loads((ROOT / "fixtures/samples/symbols.sample.json").read_text())["symbols"]
    agree = [s for s in sample if s["id"] in real
             and (real[s["id"]]["start_line"], real[s["id"]]["end_line"]) == (s["start_line"], s["end_line"])]
    # the regex scan also lists #ifdef'd-out and non-defconfig variants, so not all are present
    assert len(agree) >= 0.85 * len(sample), (len(agree), len(sample))
    v = real["fs/read_write.c:vfs_read"]
    assert not v["static"] and v["exported"] is None  # no EXPORT_SYMBOL(vfs_read) at the pin
    assert real["fs/read_write.c:vfs_setpos"]["exported"] == "EXPORT_SYMBOL"  # fs/read_write.c:89


def test_real_contains_fixture_direct_edges():
    real = {(e["caller"], e["callee"]) for e in _real("calls.json")["edges"]}
    syms = {s["id"] for s in _real("symbols.json")["symbols"]}
    sample = json.loads((ROOT / "fixtures/samples/calls.sample.json").read_text())["edges"]
    both = [(e["caller"], e["callee"]) for e in sample
            if e["kind"] == "direct" and e["caller"] in syms and e["callee"] in syms]
    hit = [x for x in both if x in real]
    assert len(hit) >= 0.9 * len(both), (len(hit), len(both))
