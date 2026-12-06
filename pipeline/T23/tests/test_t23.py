"""T23 tests: parsers on real snippets, the committed sample, merge, and (if present) the real data."""
from __future__ import annotations

import functools
import json
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
T23 = HERE.parent
ROOT = T23.parents[1]
sys.path.insert(0, str(T23))
sys.path.insert(0, str(ROOT / "tools"))
import asm as A  # noqa: E402
import check_refs  # noqa: E402
import extract as X  # noqa: E402
import validate  # noqa: E402

FIX_SRC = ROOT / "fixtures" / "src"
SAMPLE_S = T23 / "fixtures" / "asm.symbols.sample.json"
SAMPLE_C = T23 / "fixtures" / "asm.calls.sample.json"
MANIFEST = json.loads((ROOT / "fixtures" / "manifest.json").read_text())
BUILD = Path(X.DEFAULT_ROOT) / "arm64-defconfig"

# llvm-nm -n -S --defined-only excerpt of the arm64 defconfig vmlinux
NM = """\
ffff800080000000 0000000000000000 T _text
ffff800080000000 0000000000000000 t __pi__text
ffff800080000000 0000000000000000 t $x
ffff800080010000 0000000000000000 T _stext
ffff800081fd00f0 000000000000006c T primary_entry
ffff800081fd015c 0000000000000410 T init_kernel_el
ffff800081fd016c 0000000000000000 t init_el1
ffff800081fd0198 0000000000000000 t init_el2
ffff800081fd056c 000000000000003c T secondary_holding_pen
ffff800081fd0594 0000000000000000 t pen
ffff800081fd0690 000000000000004c t __primary_switch
ffff800081fd06dc 0000000000000030 t __pi_idmap_cpu_replace_ttbr1
ffff800081fd06dc 0000000000000030 T idmap_cpu_replace_ttbr1
ffff800081fea21c 0000000000000088 t __primary_switched
ffff800081fe03bc 0000000000000384 T start_kernel
ffff800082130000 0000000000001000 d __pi_init_idmap_pg_dir
"""

# llvm-objdump -d --no-show-raw-insn excerpt (primary_entry and __primary_switch)
OBJDUMP = """\
ffff800081fd00f0 <primary_entry>:
ffff800081fd00f0:      \tbl\t0xffff800081fea198 <record_mmu_state>
ffff800081fd0104:      \tadrp\tx0, 0xffff800082130000 <__pi_init_idmap_pg_dir>
ffff800081fd010c:      \tbl\t0xffff800081fe7560 <__pi_create_init_idmap>
ffff800081fd0110:      \tcbnz\tx19, 0xffff800081fd0130 <primary_entry+0x40>
ffff800081fd0120:      \tadrp\tx2, 0xffff80008003f000 <do_gpf_ptw+0xc>
ffff800081fd0124:      \tadd\tx2, x2, #0xf6c
ffff800081fd0128:      \tblr\tx2
ffff800081fd014c:      \tbl\t0xffff800081fd015c <init_kernel_el>
ffff800081fd0158:      \tb\t0xffff800081fd0690 <__primary_switch>

ffff800081fd0690 <__primary_switch>:
ffff800081fd0690:      \tbti\tc
ffff800081fd06b4:      \tbl\t0xffff800081fe6dd8 <__pi_early_map_kernel>
ffff800081fd06b8:      \tldr\tx8, 0xffff800081fd06d0 <__primary_switch+0x40>
ffff800081fd06bc:      \tadrp\tx0, 0xffff800080000000 <_text>
ffff800081fd06c0:      \tbr\tx8
ffff800081fd06c4:      \tudf\t#0x0
ffff800081fd06d0: 1c a2 fe 81  \t.word\t0x81fea21c
ffff800081fd06d4: 00 80 ff ff  \t.word\t0xffff8000
"""


# ------------------------------------------------------------------ parsers
def test_nm_groups_aliases_inner_and_loose():
    G = A.Groups(A.parse_nm(NM))
    assert "$x" not in G.by_name and "__pi_init_idmap_pg_dir" not in G.by_name   # mapping and data symbols
    g = G.named("init_kernel_el")
    assert g.inner == ["init_el1", "init_el2"] and G.at(0xffff800081fd0198) is g
    assert G.at(0xffff800081fd0594) is G.named("secondary_holding_pen") and G.named("pen") is None
    alias = G.named("idmap_cpu_replace_ttbr1")
    assert alias.names == ["__pi_idmap_cpu_replace_ttbr1", "idmap_cpu_replace_ttbr1"] and not alias.static
    text = G.at(0xffff800080000000)
    assert text.names == ["__pi__text", "_text"] and text.end == 0xffff800080010000 and not text.static


def test_objdump_branches_direct_adrp_literal():
    blocks = A.parse_objdump(OBJDUMP)
    assert set(blocks) == {0xffff800081fd00f0, 0xffff800081fd0690}
    assert all(not i.mnem.startswith(".") for b in blocks.values() for i in b)     # data words skipped
    lit = {0xffff800081fd06d0: 0xffff800081fea21c}
    pe = A.branches(blocks[0xffff800081fd00f0], lit.get)
    got = [(b.mnem, hex(b.target), b.how) for b in pe]
    assert ("blr", hex(0xffff80008003ff6c), "adrp") in got          # adr_l x2, dcache_inval_poc; blr x2
    assert ("b", "0xffff800081fd0690", "direct") in got and ("cbnz", "0xffff800081fd0130", "direct") in got
    ps = A.branches(blocks[0xffff800081fd0690], lit.get)
    assert [(b.mnem, b.target, b.how) for b in ps][-1] == ("br", 0xffff800081fea21c, "literal")
    assert not ps[-1].is_call and ps[0].is_call


def test_bl_clobbers_registers():
    ins = [A.Insn(0, "adrp", "x2, 0x1000 <a>"), A.Insn(4, "bl", "0x2000 <f>"), A.Insn(8, "blr", "x2")]
    assert [b.mnem for b in A.branches(ins)] == ["bl"]


# ------------------------------------------------------------------ source on vendored files
def test_asm_definitions_in_head_S():
    af = A.AsmFile("arch/arm64/kernel/head.S", (FIX_SRC / "arch/arm64/kernel/head.S").read_text())
    d = af.find(["primary_entry"])
    assert (d.start, d.end, d.text) == (85, 131, "SYM_CODE_START(primary_entry)")
    assert af.find(["__primary_switched"]).start == 219
    assert af.labels["init_el2"] == 285 and af.find(["init_el2"]) is None     # inner label, not a group
    assert af.line_mentioning(["start_kernel"], 219, 247) == 245
    assert af.line_mentioning(["__primary_switched"], 507, 522) == 519      # ldr x8, =__primary_switched


def test_c_definition_matches_t7_lines():
    main = (FIX_SRC / "init/main.c").read_text()
    st, en, sig, _ = A.c_definition(main, "start_kernel", None)
    assert (st, en) == (1056, 1269) and sig.endswith("void start_kernel(void)")
    mk = (FIX_SRC / "arch/arm64/kernel/pi/map_kernel.c").read_text()
    assert A.c_definition(mk, "early_map_kernel", 243)[:2] == (242, 290)
    assert '__section(".idmap.text")' in A.c_definition(mk, "set_ttbr0_for_lpa2", None)[2]


def test_entry_is_a_linker_script_assignment():
    lds = (FIX_SRC / X.LDS).read_text()
    assert A.lds_assignment(lds, "_text") == 192
    assert "ENTRY(_text)" in lds


# ------------------------------------------------------------------ committed sample
def load_sample():
    return json.loads(SAMPLE_S.read_text()), json.loads(SAMPLE_C.read_text())


def test_sample_validates():
    for p in (SAMPLE_S, SAMPLE_C):
        assert validate.validate_file(p) == [], p


def test_sample_symbols_are_spelled_in_vendored_files():
    sdoc, _ = load_sample()
    vendored = {e["path"] for e in MANIFEST["vendored_asm"]}
    for s in sdoc["symbols"]:
        assert s["file"] in vendored, s["id"]
        assert check_refs.check_symbol_in_source(s) is None
    assert {s.get("language", "c") for s in sdoc["symbols"]} == {"asm", "c"}


def test_sample_edges_refer_to_sample_symbols_and_lines():
    sdoc, cdoc = load_sample()
    ids = {s["id"]: s for s in sdoc["symbols"]}
    for e in cdoc["edges"]:
        assert e["caller"] in ids and (e["callee"] is None or e["callee"] in ids)
        assert e["source"] == "objdump" and e["kind"] == "direct" and e["confidence"] == "confirmed"
        if e["callee"]:
            assert ids[e["callee"]]["name"] == e["callee_name"]
        assert (FIX_SRC / e["file"]).exists()


def test_first_instruction_reaches_start_kernel_in_sample():
    sdoc, cdoc = load_sample()
    chain = X.boot_path(sdoc["symbols"], cdoc["edges"], X.ENTRY_ID, "init/main.c:start_kernel")
    assert chain is not None
    assert [e["callee_name"] for e in chain] == ["primary_entry", "__primary_switch", "__primary_switched",
                                                 "start_kernel"]
    assert chain[0]["file"] == "arch/arm64/kernel/head.S" and chain[0]["line"] == 62     # b primary_entry
    sec = X.boot_path(sdoc["symbols"], cdoc["edges"], "arch/arm64/kernel/head.S:secondary_entry",
                      "arch/arm64/kernel/smp.c:secondary_start_kernel")
    assert [e["callee_name"] for e in sec] == ["secondary_startup", "__secondary_switched", "secondary_start_kernel"]


# ------------------------------------------------------------------ merge
def _docs(tmp: Path):
    sdoc, cdoc = load_sample()
    t7 = [s for s in sdoc["symbols"] if s.get("language") is None and s["file"] in ("init/main.c",
                                                                                     "arch/arm64/kernel/smp.c")]
    s = {"contract": "symbols", "schema_version": "1.0.0", "kernel": sdoc["kernel"], "build": sdoc["build"],
         "generated_by": {"task": "T7", "tool": "x"}, "symbols": t7}
    c = {"contract": "calls", "schema_version": "1.0.0", "kernel": sdoc["kernel"], "build": cdoc["build"],
         "generated_by": {"task": "T7", "tool": "x"}, "edges": []}
    asm = {"version": "test", "roots": [], "stats": {},
           "symbols": [x for x in sdoc["symbols"] if x not in t7], "edges": cdoc["edges"]}
    sp, cp = tmp / "symbols.json", tmp / "calls.json"
    sp.write_text(json.dumps(s)); cp.write_text(json.dumps(c))
    return asm, sp, cp


def test_merge_is_additive_and_idempotent(tmp_path):
    asm, sp, cp = _docs(tmp_path)
    X.merge(asm, sp, cp)
    first = sp.read_bytes(), cp.read_bytes()
    X.merge(asm, sp, cp)
    assert (sp.read_bytes(), cp.read_bytes()) == first
    s, c = json.loads(first[0]), json.loads(first[1])
    assert s["schema_version"] == c["schema_version"] == "1.1.0"
    assert s["generated_by"]["task"] == "T7" and s["generated_by"]["asm"]["task"] == "T23"
    assert len(s["symbols"]) == 2 + len(asm["symbols"]) and len(c["edges"]) == len(asm["edges"])
    assert validate.validate_doc(s) == [] and validate.validate_doc(c) == []
    assert any(e["callee"] == "init/main.c:start_kernel" and e["caller"].endswith(":__primary_switched")
               for e in c["edges"])


def test_merge_refuses_unknown_callees(tmp_path):
    asm, sp, cp = _docs(tmp_path)
    asm["edges"] = asm["edges"] + [dict(asm["edges"][0], callee="init/main.c:no_such_fn", callee_name="no_such_fn")]
    with pytest.raises(RuntimeError):
        X.merge(asm, sp, cp)


# ------------------------------------------------------------------ real build and data (skipped if absent)
@pytest.mark.skipif(not (BUILD / "vmlinux").exists(), reason="T2 build not present")
def test_real_elf_entry_and_literal():
    elf = A.Elf(BUILD / "vmlinux")
    assert elf.entry == 0xffff800080000000
    sm = {ln.split()[2]: int(ln.split()[0], 16) for ln in (BUILD / "System.map").read_text().splitlines()
          if ln.endswith((" _text", " __primary_switched", " __primary_switch"))}
    assert sm["_text"] == elf.entry
    # __primary_switch's literal pool holds __primary_switched (ldr x8, =__primary_switched)
    words = [elf.u64(sm["__primary_switch"] + off) for off in range(0, 0x50, 4)]
    assert sm["__primary_switched"] in words


@functools.lru_cache(maxsize=1)
def _real():
    sp, cp = ROOT / "data" / "symbols.json", ROOT / "data" / "calls.json"
    if not (sp.exists() and cp.exists()):
        return None
    s = json.loads(sp.read_text())
    if "asm" not in s.get("generated_by", {}):
        return None
    return s, json.loads(cp.read_text())


@pytest.mark.skipif(_real() is None, reason="data/ has no T23 merge")
def test_real_data_boot_path():
    s, c = _real()
    asm_ids = set(s["generated_by"]["asm"]["symbol_ids"])
    edges = [e for e in c["edges"] if e["source"] == "objdump"]
    chain = X.boot_path(s["symbols"], edges, X.ENTRY_ID, "init/main.c:start_kernel")
    assert chain and chain[-1]["caller"] == "arch/arm64/kernel/head.S:__primary_switched"
    ids = {x["id"] for x in s["symbols"]}
    assert asm_ids <= ids and all(e["callee"] is None or e["callee"] in ids for e in edges)


def test_t17_shard_roundtrip_keeps_language_and_cross_file_edges():
    sys.path.insert(0, str(ROOT / "pipeline" / "T17"))
    import kcpack as K
    sdoc, cdoc = load_sample()
    files = sorted({s["file"] for s in sdoc["symbols"]} | {e["file"] for e in cdoc["edges"]})
    syms = list(sdoc["symbols"])
    ids = {s["id"] for s in syms}
    out_e = [(i, e) for i, e in enumerate(cdoc["edges"]) if e["caller"] in ids]
    in_e = [(i, e) for i, e in enumerate(cdoc["edges"]) if e["callee"] in ids]
    sh = json.loads(K.dumps(K.encode_shard(0, files, syms, out_e, in_e)))
    got_s, got_out, got_in = K.decode_shard(sh)
    assert got_s == syms and got_out == out_e and got_in == in_e
    assert any(s.get("language") == "asm" for s in got_s)
    assert any(e["file"] != e["caller"].rsplit(":", 1)[0] for _, e in got_out)     # _text -> primary_entry
