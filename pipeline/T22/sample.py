#!/usr/bin/env python3
"""fixtures/samples/drivers.sample.json: a small excerpt of data/drivers.json.

The drivers the QEMU virt tree (or the board tree) matches, plus a few chosen ones
(a module, an i2c driver, a phy_driver array element, an AMBA driver), with their
buses, flows and the of_declare entries the kept device tree nodes point at.
Records are copied verbatim, so pipeline/T22/tests can check the sample is an
excerpt of the real document.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CHOSEN = [
    "drivers/virtio/virtio_mmio.c:virtio_mmio_driver",
    "drivers/tty/serial/amba-pl011.c:pl011_driver",
    "drivers/tty/serial/amba-pl011.c:arm_sbsa_uart_platform_driver",
    "drivers/rtc/rtc-pl031.c:pl031_driver",
    "drivers/gpio/gpio-pl061.c:pl061_gpio_driver",
    "drivers/i2c/i2c-core-base.c:dummy_driver",
    "drivers/net/phy/realtek/realtek_main.c:realtek_drvs#0",
]
MAX_DT_DRIVERS = 12


def main(argv=None) -> int:
    src = ROOT / "data" / "drivers.json"
    out = ROOT / "fixtures" / "samples" / "drivers.sample.json"
    doc = json.loads(src.read_text())
    by_id = {d["id"]: d for d in doc["drivers"]}
    keep: list[str] = [i for i in CHOSEN if i in by_id]
    # one module driver with a device tree match table
    mod = next((d for d in doc["drivers"] if d["build"] == "module" and d.get("of_match") and d["registration"]
                and d["probe"]), None)
    if mod:
        keep.append(mod["id"])
    trees = doc.get("devicetrees", [])[:1]
    for t in trees:
        for n in t["nodes"]:
            m = n.get("match") or {}
            if m.get("by") == "driver":
                for did in m["drivers"][:1]:
                    if did not in keep and len(keep) < len(CHOSEN) + 1 + MAX_DT_DRIVERS:
                        keep.append(did)
    kept = set(keep)
    drivers = [d for d in doc["drivers"] if d["id"] in kept]
    bus_ids = {d["bus"] for d in drivers if d["bus"]}
    buses = [b for b in doc["buses"] if b["id"] in bus_ids]
    regs = {r["callee"] for d in drivers for r in d["registration"] if r["callee"]}
    flows = [f for f in doc.get("flows", []) if f["bus"] in bus_ids and f["register"] in regs]
    decl_old = doc.get("of_declare", [])
    decl_new, remap = [], {}
    out_trees = []
    for t in trees:
        nodes = []
        for n in t["nodes"]:
            n = json.loads(json.dumps(n))
            m = n.get("match")
            if m and "drivers" in m:
                m["drivers"] = [x for x in m["drivers"] if x in kept]
            if m and "of_declare" in m:
                idx = []
                for k in m["of_declare"]:
                    if k not in remap:
                        remap[k] = len(decl_new)
                        decl_new.append(decl_old[k])
                    idx.append(remap[k])
                m["of_declare"] = idx
            nodes.append(n)
        t2 = {k: v for k, v in t.items() if k != "nodes"}
        t2["nodes"] = nodes
        t2["title"] = t["title"] + " (sample: driver lists cut to the sample's drivers)"
        out_trees.append(t2)
    sample = {
        "contract": "drivers", "schema_version": doc["schema_version"], "kernel": doc["kernel"], "build": doc["build"],
        "generated_by": {"task": "T22", "tool": "pipeline/T22/sample.py", "sample_of": "data/drivers.json",
                         "provenance": "Excerpt of data/drivers.json (records copied verbatim): " + str(len(drivers)) +
                                       " drivers, their buses and flows, and the first device tree. "
                                       + doc["generated_by"].get("provenance", "")},
        "buses": buses, "drivers": drivers, "of_declare": decl_new, "flows": flows, "devicetrees": out_trees,
    }
    out.write_text(json.dumps(sample, indent=1) + "\n")
    print(f"wrote {out}: {len(drivers)} drivers, {len(buses)} buses, {len(flows)} flows, "
          f"{len(out_trees)} device tree(s), {len(decl_new)} of_declare")
    return 0


if __name__ == "__main__":
    sys.exit(main())
