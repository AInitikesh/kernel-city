"""T22 tests. Unit tests need no libclang; the real-data tests run when data/drivers.json exists."""
from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
T22 = HERE.parent
ROOT = T22.parents[1]
sys.path.insert(0, str(T22))
sys.path.insert(0, str(ROOT / "tools"))

import build_drivers as B  # noqa: E402
import devicetree as DT  # noqa: E402
import scan_tu as S  # noqa: E402

DATA = ROOT / "data" / "drivers.json"
SAMPLE = ROOT / "fixtures" / "samples" / "drivers.sample.json"
real = pytest.mark.skipif(not DATA.exists(), reason="data/drivers.json not built (make drivers-T22)")


# ---------------------------------------------------------------- scan helpers

def test_decode_c_string():
    assert S.decode_c_string('"virtio,mmio"') == "virtio,mmio"
    assert S.decode_c_string('"arm," "pl011"') == "arm,pl011"
    assert S.decode_c_string(r'"a\tb\x41\101"') == "a\tbAA"
    assert S.decode_c_string('L"x"') is None
    assert S.decode_c_string('"unterminated') is None


def test_ident_at():
    data = b"static int x;\nmodule_platform_driver(foo_driver);\n"
    assert S.ident_at(data, 2, 1) == "module_platform_driver"
    assert S.ident_at(data, 1, 8) == "int"
    assert S.ident_at(data, 9, 1) is None


def test_table_record_names():
    assert S.is_table_record("of_device_id")
    assert S.is_table_record("platform_device_id")
    assert S.is_table_record("amba_id")
    assert not S.is_table_record("ida")


def test_prefilter():
    assert S.PREFILTER.search(b"module_platform_driver(x);")
    assert S.PREFILTER.search(b"static const struct of_device_id m[] = {")
    assert S.PREFILTER.search(b"IRQCHIP_DECLARE(gic_v3, ...)")
    assert not S.PREFILTER.search(b"int main(void) { return 0; }")


# ---------------------------------------------------------------- FDT reader

def make_fdt(nodes):
    """nodes: [(depth_change, name, {prop: bytes})] in tree order, as begin/end tokens."""
    strings = bytearray()
    stroff = {}
    st = bytearray()

    def s_off(n):
        if n not in stroff:
            stroff[n] = len(strings)
            strings.extend(n.encode() + b"\0")
        return stroff[n]

    def node(name, props, children):
        st.extend(struct.pack(">I", 1))
        nm = name.encode() + b"\0"
        st.extend(nm + b"\0" * ((4 - len(nm) % 4) % 4))
        for k, v in props.items():
            st.extend(struct.pack(">III", 3, len(v), s_off(k)))
            st.extend(v + b"\0" * ((4 - len(v) % 4) % 4))
        for c in children:
            node(*c)
        st.extend(struct.pack(">I", 2))

    node(*nodes)
    st.extend(struct.pack(">I", 9))
    off_struct = 40 + 16
    off_strings = off_struct + len(st)
    total = off_strings + len(strings)
    hdr = struct.pack(">10I", DT.FDT_MAGIC, total, off_struct, off_strings, 40, 17, 16, 0, len(strings), len(st))
    return hdr + b"\0" * 16 + bytes(st) + bytes(strings)


def test_parse_fdt_and_match():
    blob = make_fdt(("", {"model": b"linux,dummy-virt\0", "compatible": b"linux,dummy-virt\0"}, [
        ("pl011@9000000", {"compatible": b"arm,pl011\0arm,primecell\0"}, []),
        ("virtio_mmio@a000000", {"compatible": b"virtio,mmio\0"}, []),
        ("intc@8000000", {"compatible": b"arm,gic-v3\0"}, []),
        ("off@0", {"compatible": b"virtio,mmio\0", "status": b"disabled\0"}, []),
        ("mystery@1", {"compatible": b"vendor,unknown\0"}, []),
        ("memory@40000000", {"device_type": b"memory\0"}, []),
    ]))
    info, nodes = DT.tree_nodes(blob)
    assert info["model"] == "linux,dummy-virt"
    assert info["nodes_total"] == 7
    assert [n["path"] for n in nodes] == ["/pl011@9000000", "/virtio_mmio@a000000", "/intc@8000000", "/off@0", "/mystery@1"]
    drivers = [
        {"id": "drivers/virtio/virtio_mmio.c:virtio_mmio_driver", "bus": "platform",
         "of_match": {"compatible": ["virtio,mmio"]}},
        {"id": "drivers/tty/serial/amba-pl011.c:pl011_driver", "bus": "amba"},
        {"id": "drivers/x.c:unused", "bus": "platform", "of_match": {"compatible": ["vendor,other"]}},
    ]
    decl = [{"compatible": "arm,gic-v3"}]
    st = DT.match_tree(nodes, drivers, decl)
    assert nodes[0]["match"]["by"] == "amba"
    assert nodes[1]["match"] == {"by": "driver", "compatible": "virtio,mmio",
                                 "drivers": ["drivers/virtio/virtio_mmio.c:virtio_mmio_driver"]}
    assert nodes[2]["match"]["by"] == "of_declare" and nodes[2]["match"]["of_declare"] == [0]
    assert nodes[4]["match"] is None
    assert st == {"nodes_with_compatible": 5, "enabled": 4, "matched_driver": 1, "matched_of_declare": 1,
                  "amba_runtime": 1, "unmatched": 1, "disabled": 1, "drivers_with_of_match": 2,
                  "drivers_matched": 1, "drivers_unmatched": 1}


def test_parse_fdt_rejects_garbage():
    with pytest.raises(ValueError):
        DT.parse_fdt(b"\0" * 64)


# ---------------------------------------------------------------- merge rules

def fn(name, file, line, static=True):
    return {"f": [name, [file, line], static], "sk": "platform_driver|include/linux/platform_device.h:278"}


SK_PD = "platform_driver|include/linux/platform_device.h:278"
SK_BUS = "bus_type|include/linux/device/bus.h:81"


def synthetic_scans():
    """Shapes as scan_tu writes them, with names and lines from the tree."""
    core = {
        "file": "drivers/base/platform.c", "records": {SK_PD: {"name": "platform_driver", "member": "driver"}},
        "vars": [{"name": "platform_bus_type", "file": "drivers/base/platform.c", "line": 1578, "kind": "bus",
                  "struct": SK_BUS, "array": False, "static": False,
                  "entries": [{"name": {"s": "platform"},
                               "match": {"f": ["platform_match", ["drivers/base/platform.c", 1437], True], "sk": SK_BUS},
                               "probe": {"f": ["platform_probe", ["drivers/base/platform.c", 1482], True], "sk": SK_BUS}}]}],
        "regs": [], "macros": [],
        "fnargs": [["drivers/base/dd.c", "driver_attach", 1315, "bus_for_each_dev", 1318, "__driver_attach",
                    ["drivers/base/dd.c", 1240], True]],
        "bus_sets": [["drivers/base/platform.c", "__platform_driver_register", 989, [SK_PD], "platform_bus_type",
                      "include/linux/platform_device.h", 52]],
        "sites": [["drivers/base/platform.c", "platform_probe", 1482, 1508, SK_PD, "probe"],
                  ["drivers/base/dd.c", "call_driver_probe", 620, 627, SK_BUS, "probe"]],
    }
    drv = {
        "file": "drivers/virtio/virtio_mmio.c", "records": {SK_PD: {"name": "platform_driver", "member": "driver"}},
        "vars": [
            {"name": "virtio_mmio_match", "file": "drivers/virtio/virtio_mmio.c", "line": 803, "kind": "table",
             "struct": "of_device_id|include/linux/device-id/of.h:8", "array": True, "static": True,
             "entries": [{"compatible": {"s": "virtio,mmio"}}, {}]},
            {"name": "virtio_mmio_driver", "file": "drivers/virtio/virtio_mmio.c", "line": 817, "kind": "driver",
             "struct": SK_PD, "array": False, "static": True,
             "entries": [{"probe": fn("virtio_mmio_probe", "drivers/virtio/virtio_mmio.c", 589),
                          "driver.name": {"s": "virtio-mmio"},
                          "driver.of_match_table": {"v": ["virtio_mmio_match", "drivers/virtio/virtio_mmio.c", 803]}}]},
        ],
        "regs": [["drivers/virtio/virtio_mmio.c", "virtio_mmio_init", 830, True, "__platform_driver_register", 832,
                  "platform_driver_register", "virtio_mmio_driver", "drivers/virtio/virtio_mmio.c", 817],
                 ["drivers/virtio/virtio_mmio.c", "virtio_mmio_exit", 835, True, "platform_driver_unregister", 837,
                  "platform_driver_unregister", "virtio_mmio_driver", "drivers/virtio/virtio_mmio.c", 817]],
        "macros": [["module_init", "virtio_mmio_init", 841]],
        "fnargs": [], "bus_sets": [], "sites": [],
    }
    return [core, drv]


def sym(file, name, line, static=True):
    return {"id": f"{file}:{name}", "name": name, "file": file, "start_line": line, "static": static}


SYMS = [
    sym("drivers/base/platform.c", "platform_match", 1437), sym("drivers/base/platform.c", "platform_probe", 1482),
    sym("drivers/base/platform.c", "__platform_driver_register", 989, False),
    sym("drivers/base/driver.c", "driver_register", 222, False),
    sym("drivers/base/bus.c", "bus_add_driver", 650, False),
    sym("drivers/base/dd.c", "driver_attach", 1315, False), sym("drivers/base/bus.c", "bus_for_each_dev", 360, False),
    sym("drivers/base/dd.c", "__driver_attach", 1240), sym("drivers/base/base.h", "driver_match_device", 172),
    sym("drivers/base/dd.c", "driver_probe_device", 830), sym("drivers/base/dd.c", "really_probe", 650),
    sym("drivers/base/dd.c", "call_driver_probe", 620),
    sym("drivers/virtio/virtio_mmio.c", "virtio_mmio_probe", 589),
    sym("drivers/virtio/virtio_mmio.c", "virtio_mmio_init", 830),
]


def edge(a, b, kind="direct", via=None):
    e = {"caller": a, "callee": b, "callee_name": b.split(":")[1], "kind": kind,
         "confidence": "confirmed" if kind == "direct" else "unconfirmed", "file": a.split(":")[0], "line": 1,
         "source": "libclang" if kind == "direct" else "initializer-scan"}
    if via:
        e["via"] = via
    return e


P, D = "drivers/base/platform.c:", "drivers/base/dd.c:"
CALLS = [
    edge(P + "__platform_driver_register", "drivers/base/driver.c:driver_register"),
    edge("drivers/base/driver.c:driver_register", "drivers/base/bus.c:bus_add_driver"),
    edge("drivers/base/bus.c:bus_add_driver", D + "driver_attach"),
    edge(D + "driver_attach", "drivers/base/bus.c:bus_for_each_dev"),
    edge(D + "__driver_attach", "drivers/base/base.h:driver_match_device"),
    edge(D + "__driver_attach", D + "driver_probe_device"),
    edge(D + "driver_probe_device", D + "really_probe"),
    edge(D + "really_probe", D + "call_driver_probe"),
    edge("drivers/base/base.h:driver_match_device", P + "platform_match", "indirect", {"struct": "bus_type", "field": "match"}),
    edge(D + "call_driver_probe", P + "platform_probe", "indirect", {"struct": "bus_type", "field": "probe"}),
]


def test_build_drivers_rules():
    status = {"drivers/virtio/virtio_mmio.c": ("builtin", None)}
    body, edges, stats = B.build(synthetic_scans(), SYMS, CALLS, {}, status)
    assert [b["id"] for b in body["buses"]] == ["platform"]
    bus = body["buses"][0]
    assert bus["driver_structs"] == ["platform_driver"]
    assert bus["register"] == [P + "__platform_driver_register"]
    assert bus["dispatch"]["driver_probe"] == [P + "platform_probe"]
    (d,) = body["drivers"]
    assert d["id"] == "drivers/virtio/virtio_mmio.c:virtio_mmio_driver"
    assert d["name"] == "virtio-mmio" and d["bus"] == "platform" and d["build"] == "builtin"
    assert d["probe"] == "drivers/virtio/virtio_mmio.c:virtio_mmio_probe"
    assert d["of_match"]["compatible"] == ["virtio,mmio"] and d["of_match"]["entries"] == 1
    (r,) = d["registration"]  # the unregister call is not a registration
    assert r["callee"] == P + "__platform_driver_register" and r["how"] == "platform_driver_register"
    assert r["from"] == "drivers/virtio/virtio_mmio.c:virtio_mmio_init"
    assert r["initcall"] == {"macro": "module_init", "line": 841}
    # platform_probe -> virtio_mmio_probe is new; call_driver_probe -> platform_probe is already in calls
    pairs = {(e["caller"], e["callee"]) for e in edges}
    assert pairs == {(P + "platform_probe", "drivers/virtio/virtio_mmio.c:virtio_mmio_probe")}
    e = edges[0]
    assert e["source"] == "driver-model" and e["confidence"] == "unconfirmed" and e["kind"] == "indirect"
    assert e["via"] == {"struct": "platform_driver", "field": "probe", "table": "virtio_mmio_driver",
                        "table_file": "drivers/virtio/virtio_mmio.c", "table_line": 817}
    assert stats["driver_model_pairs_already_in_calls"] == 1
    # the flow goes through the bus_for_each_dev callback
    (f,) = body["flows"]
    assert [s["symbol"] for s in f["probe_path"]] == [
        P + "__platform_driver_register", "drivers/base/driver.c:driver_register", "drivers/base/bus.c:bus_add_driver",
        D + "driver_attach", D + "__driver_attach", D + "driver_probe_device", D + "really_probe",
        D + "call_driver_probe", P + "platform_probe"]
    assert [s["edge"] for s in f["probe_path"]][4] == "callback"
    assert f["match_path"][-1]["symbol"] == P + "platform_match"


def test_merge_edges_idempotent():
    calls = {"edges": [dict(e) for e in CALLS], "generated_by": {"task": "T7", "tool": "x"}}
    _, edges, stats = B.build(synthetic_scans(), SYMS, CALLS, {}, {})
    B.merge_edges(calls, edges, stats)
    once = json.dumps(calls, sort_keys=True)
    B.merge_edges(calls, edges, stats)
    assert json.dumps(calls, sort_keys=True) == once
    assert sum(e["source"] == "driver-model" for e in calls["edges"]) == 1
    keys = [(e["caller"], e["callee_name"], e["callee"] or "", e["kind"]) for e in calls["edges"]]
    assert keys == sorted(keys)


def test_dijkstra_prefers_cheap_edges():
    adj = {"a": [("b", 1, "direct"), ("z", 8, "indirect")], "b": [("c", 1, "direct")], "c": [("z", 1, "direct")]}
    assert B.dijkstra(adj, "a", {"z"}) == [("a", None), ("b", "direct"), ("c", "direct"), ("z", "direct")]
    assert B.dijkstra(adj, "a", {"nowhere"}) is None


# ---------------------------------------------------------------- documents

def test_sample_validates_and_is_reference_clean():
    import check_refs
    import validate
    doc = json.loads(SAMPLE.read_text())
    assert validate.validate_doc(doc) == []
    assert check_refs.check_doc(doc, "fixture") == []


@real
def test_real_document_valid_and_clean():
    import check_refs
    import validate
    doc = json.loads(DATA.read_text())
    assert validate.validate_doc(doc) == []
    assert check_refs.check_doc(doc, "auto") == []


@real
def test_sample_is_an_excerpt_of_real_data():
    import check_refs
    doc = json.loads(DATA.read_text())
    sample = json.loads(SAMPLE.read_text())
    real_drivers = {d["id"]: d for d in doc["drivers"]}
    for d in sample["drivers"]:
        assert real_drivers.get(d["id"]) == d, d["id"]
    real_buses = {b["id"]: b for b in doc["buses"]}
    for b in sample["buses"]:
        assert real_buses.get(b["id"]) == b, b["id"]
    # and the sample's references exist in the real data
    assert check_refs.check_doc(sample, "auto") == []


@real
def test_real_platform_probe_dispatch():
    """The point of T22: platform_driver.probe (skipped by T8's fan-out cap) is linked per driver."""
    doc = json.loads(DATA.read_text())
    plat = next(b for b in doc["buses"] if b["id"] == "platform")
    assert plat["probe"] == "drivers/base/platform.c:platform_probe"
    assert "drivers/base/platform.c:platform_probe" in plat["dispatch"]["driver_probe"]
    vm = next(d for d in doc["drivers"] if d["id"] == "drivers/virtio/virtio_mmio.c:virtio_mmio_driver")
    assert vm["bus"] == "platform" and vm["probe"] == "drivers/virtio/virtio_mmio.c:virtio_mmio_probe"
    assert "virtio,mmio" in vm["of_match"]["compatible"]
    flow = next(f for f in doc["flows"] if f["bus"] == "platform"
                and f["register"] == "drivers/base/platform.c:__platform_driver_register")
    syms = [s["symbol"] for s in flow["probe_path"]]
    assert "drivers/base/dd.c:really_probe" in syms and syms[-1] == "drivers/base/platform.c:platform_probe"
    calls = ROOT / "data" / "calls.json"
    if calls.exists():
        edges = json.loads(calls.read_text())["edges"]
        assert any(e["source"] == "driver-model" and e["caller"] == "drivers/base/platform.c:platform_probe"
                   and e["callee"] == vm["probe"] for e in edges)
