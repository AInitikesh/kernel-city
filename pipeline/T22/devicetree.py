"""T22 device tree linkage: FDT blobs -> nodes and compatible strings -> drivers.

* parse_fdt(): a pure-Python flattened device tree reader (no host packages).
* compile_board(): an in-tree arm64 board DTS compiled the way scripts/Makefile.dtbs
  does (cpp with scripts/dtc/include-prefixes, then the in-tree dtc that T2's build
  compiled), inside the T2 image.
* match_tree(): the kernel's OF matching, simplified: a node's compatible strings are
  tried in order (most specific first) and the first one that some driver's
  of_match_table lists wins (of_match_node's scoring prefers earlier compatibles).
  Nodes that a driver does not claim are tried against the early OF tables
  (IRQCHIP_DECLARE, TIMER_OF_DECLARE, CLK_OF_DECLARE ...); nodes with
  "arm,primecell" become AMBA devices, matched at run time by peripheral id
  against amba_driver id tables, so they are reported as "amba" with the amba
  drivers as candidates only when no compatible matched.
"""
from __future__ import annotations

import json
import os
import struct
import subprocess
from pathlib import Path

FDT_MAGIC = 0xD00DFEED
FDT_BEGIN_NODE, FDT_END_NODE, FDT_PROP, FDT_NOP, FDT_END = 1, 2, 3, 4, 9
QEMU_VIRT_DTB = "qemu-virt/virt.dtb"   # under $KC_BUILD_ROOT, written by T20


def _strings(val: bytes) -> list[str]:
    if not val:
        return []
    return [s.decode("utf-8", "replace") for s in val.rstrip(b"\0").split(b"\0")]


def parse_fdt(blob: bytes) -> list[dict]:
    """Every node: {"path", "props": {name: bytes}} in tree order."""
    if len(blob) < 40:
        raise ValueError("not a device tree blob (too short)")
    magic, totalsize, off_struct, off_strings, _rsv, _ver, _lc, _boot, size_strings, size_struct = \
        struct.unpack(">10I", blob[:40])
    if magic != FDT_MAGIC:
        raise ValueError("not a device tree blob (bad magic)")
    strings = blob[off_strings:off_strings + size_strings]
    pos, end = off_struct, off_struct + size_struct
    stack: list[str] = []
    nodes: list[dict] = []
    cur: list[dict] = []
    while pos < end:
        (tok,) = struct.unpack(">I", blob[pos:pos + 4])
        pos += 4
        if tok == FDT_BEGIN_NODE:
            e = blob.index(b"\0", pos)
            name = blob[pos:e].decode("utf-8", "replace")
            pos = (e + 4) & ~3
            stack.append(name)
            path = "/" + "/".join(s for s in stack[1:]) if len(stack) > 1 else "/"
            node = {"path": path, "props": {}}
            nodes.append(node)
            cur.append(node)
        elif tok == FDT_END_NODE:
            stack.pop()
            cur.pop()
        elif tok == FDT_PROP:
            ln, nameoff = struct.unpack(">II", blob[pos:pos + 8])
            pos += 8
            val = blob[pos:pos + ln]
            pos = (pos + ln + 3) & ~3
            e = strings.index(b"\0", nameoff)
            cur[-1]["props"][strings[nameoff:e].decode()] = val
        elif tok == FDT_NOP:
            continue
        elif tok == FDT_END:
            break
        else:
            raise ValueError(f"bad FDT token {tok} at {pos - 4}")
    return nodes


def tree_nodes(blob: bytes) -> tuple[dict, list[dict]]:
    """(root info, nodes with a compatible property: path, compatible[], status)."""
    nodes = parse_fdt(blob)
    root = nodes[0]["props"] if nodes else {}
    info = {"model": (_strings(root.get("model", b"")) or [None])[0], "compatible": _strings(root.get("compatible", b"")),
            "nodes_total": len(nodes)}
    out = []
    for n in nodes:
        c = n["props"].get("compatible")
        if c is None or n["path"] == "/":
            continue
        st = (_strings(n["props"].get("status", b"")) or ["okay"])[0]
        out.append({"path": n["path"], "compatible": _strings(c), "status": "okay" if st in ("okay", "ok") else st})
    return info, out


def match_tree(nodes: list[dict], drivers: list[dict], of_declare: list[dict]) -> dict:
    """Fill node["match"]; return stats."""
    by_compat: dict[str, list[str]] = {}
    for d in drivers:
        for c in (d.get("of_match") or {}).get("compatible", []):
            by_compat.setdefault(c, [])
            if d["id"] not in by_compat[c]:
                by_compat[c].append(d["id"])
    decl: dict[str, list[int]] = {}
    for i, o in enumerate(of_declare):
        decl.setdefault(o["compatible"], []).append(i)
    amba = [d["id"] for d in drivers if d.get("bus") == "amba"]
    matched_drivers: set[str] = set()
    st = {"nodes_with_compatible": len(nodes), "enabled": 0, "matched_driver": 0, "matched_of_declare": 0,
          "amba_runtime": 0, "unmatched": 0, "disabled": 0}
    for n in nodes:
        m = None
        for c in n["compatible"]:
            if c in by_compat:
                m = {"by": "driver", "compatible": c, "drivers": by_compat[c]}
                break
        if m is None:
            for c in n["compatible"]:
                if c in decl:
                    m = {"by": "of_declare", "compatible": c, "of_declare": decl[c]}
                    break
        if m is None and "arm,primecell" in n["compatible"]:
            m = {"by": "amba", "compatible": "arm,primecell", "drivers": amba}
        n["match"] = m
        if n["status"] != "okay":
            st["disabled"] += 1
            continue
        st["enabled"] += 1
        if m is None:
            st["unmatched"] += 1
        elif m["by"] == "driver":
            st["matched_driver"] += 1
            matched_drivers.update(m["drivers"])
        elif m["by"] == "of_declare":
            st["matched_of_declare"] += 1
        else:
            st["amba_runtime"] += 1
    with_of = [d for d in drivers if (d.get("of_match") or {}).get("compatible")]
    st["drivers_with_of_match"] = len(with_of)
    st["drivers_matched"] = len(matched_drivers)
    st["drivers_unmatched"] = len(with_of) - len([d for d in with_of if d["id"] in matched_drivers])
    return st


def apply_matches(doc: dict) -> None:
    """Re-run matching for every device tree in a drivers document (after a re-merge)."""
    for t in doc.get("devicetrees", []):
        t["stats"] = match_tree(t["nodes"], doc["drivers"], doc["of_declare"])


def compile_board(p: dict, board: str, image: str, out_dir: Path) -> Path:
    """arch/arm64/boot/dts/<board>.dts -> <out_dir>/<name>.dtb with cpp + the in-tree dtc, in the T2 image."""
    src, build = p["src"], p["build"]
    dts = src / "arch/arm64/boot/dts" / f"{board}.dts"
    if not dts.exists():
        raise FileNotFoundError(dts)
    dtc = build / "scripts/dtc/dtc"
    if not dtc.exists():
        raise FileNotFoundError(f"{dtc} (T2's build compiles the in-tree dtc)")
    out_dir.mkdir(parents=True, exist_ok=True)
    name = Path(board).name
    tmp = out_dir / f"{name}.dts.tmp"
    dtb = out_dir / f"{name}.dtb"
    inc = src / "scripts/dtc/include-prefixes"
    script = (f"clang -E -nostdinc -I {inc} -undef -D__DTS__ -x assembler-with-cpp -o {tmp} {dts} && "
              f"{dtc} -q -o {dtb} -b 0 -i {dts.parent} -i {inc} {tmp}")
    runtime = os.environ.get("KC_CONTAINER", "docker")
    cmd = [runtime, "run", "--rm", "--platform", "linux/amd64", "--user", f"{os.getuid()}:{os.getgid()}",
           "-v", f"{src}:{src}:ro", "-v", f"{build}:{build}:ro", "-v", f"{out_dir}:{out_dir}",
           image, "sh", "-c", script]
    print("+", " ".join(cmd), flush=True)
    subprocess.run(cmd, check=True)
    return dtb


def tree_entry(tid: str, title: str, source: str, kind: str, blob: bytes) -> dict:
    info, nodes = tree_nodes(blob)
    return {"id": tid, "title": title, "source": source, "kind": kind, "model": info["model"],
            "compatible": info["compatible"], "nodes_total": info["nodes_total"], "nodes": nodes}


def main(p: dict, a) -> int:
    path = p["data"] / "drivers.json"
    if not path.exists():
        print("data/drivers.json missing: run `drivers.py merge` first")
        return 1
    doc = json.loads(path.read_text())
    trees = []
    dtbs = a.dtb if a.dtb is not None else [str(p["root"] / QEMU_VIRT_DTB)]
    for d in dtbs:
        dp = Path(d)
        if not dp.exists():
            print(f"skip {dp}: not there (T20 writes the QEMU virt device tree)")
            continue
        tid = "qemu-virt" if dp.name == "virt.dtb" else dp.stem
        title = "QEMU virt machine (arm64), dumped by T20" if tid == "qemu-virt" else dp.name
        try:  # not a tree path: name it relative to the build root, as T20 does
            source = "$KC_BUILD_ROOT/" + str(dp.resolve().relative_to(Path(p["root"]).resolve()))
        except ValueError:
            source = str(dp)
        trees.append(tree_entry(tid, title, source, "dtb", dp.read_bytes()))
    if a.board:
        out_dir = p["root"] / "t22-cache" / "dt"
        dtb = compile_board(p, a.board, a.image, out_dir)
        trees.append(tree_entry(Path(a.board).name, f"arch/arm64/boot/dts/{a.board}.dts (in-tree, compiled with "
                                "scripts/dtc)", f"arch/arm64/boot/dts/{a.board}.dts", "dts", dtb.read_bytes()))
    doc["devicetrees"] = trees
    apply_matches(doc)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(doc, separators=(",", ":")) + "\n")
    tmp.rename(path)
    for t in trees:
        print(f"{t['id']}: {t['model']!r}, {t['nodes_total']} nodes, {len(t['nodes'])} with compatible")
        for k, v in t["stats"].items():
            print(f"  {k}: {v}")
    return 0
