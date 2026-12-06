#!/usr/bin/env python3
"""Package Kernel City data for the browser (T17).

    python3 pipeline/T17/package.py                      # data/*.json -> data/pkg/
    python3 pipeline/T17/package.py --src                # also pack source files (needs the kernel clone)
    python3 pipeline/T17/package.py --verify             # decode data/pkg/ and compare with data/*.json
    python3 pipeline/T17/package.py --fixtures --out DIR # pack fixtures/samples (tests, demo fallback)

Inputs are the pipeline outputs in data/ (T1 tree, T6 layout, T7/T8 symbols and
calls, T3 churn, T14 context, T21 initcalls, T22 drivers, T20 trace-*.json) and T2's data/build/<arch>-<config>/files.tsv for the
full config overlay. Nothing is recomputed: every part decodes back to exactly
the input documents (see kcpack.py and --verify). Output parts end in .json.gz
or .pack.gz, so tools/validate.py, which walks data/**/*.json, skips them.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import struct
import subprocess
import sys
import time
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import kcpack as K  # noqa: E402

COMMIT = "28a23309c8e40d651faf4cc3cc9b71458a11b987"
SHARD_TARGET = 1_500_000  # approximate raw JSON bytes per symbol/call shard
SRC_TARGET = 1_000_000  # raw source bytes per source pack


def log(msg: str) -> None:
    print(msg, flush=True)


def load(path: Path) -> dict:
    t = time.time()
    doc = json.loads(path.read_text())
    log(f"read {path} ({path.stat().st_size / 1e6:.1f} MB, {time.time() - t:.1f}s)")
    return doc


class Writer:
    """Writes parts under out/ and records them for the core's part table."""

    def __init__(self, out: Path):
        self.out = out
        self.parts: dict[str, dict] = {}

    def put(self, name: str, obj=None, raw: bytes | None = None) -> dict:
        raw = K.dumps(obj) if raw is None else raw
        data = K.gz(raw)
        p = self.out / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)
        info = {"file": name, "bytes": len(data), "raw_bytes": len(raw)}
        self.parts[name] = info
        return info


# ---------------------------------------------------------------- config overlay
def full_config_overlay(data: Path, arch: str, config: str) -> dict | None:
    """T2's config overlay over every tree path, built from files.tsv (as `make overlay-T2` does)."""
    build = data / "build" / f"{arch}-{config}"
    if not (build / "files.tsv").exists():
        committed = data / "overlay" / f"config-{arch}-{config}.json"
        return json.loads(committed.read_text()) if committed.exists() else None
    sys.path.insert(0, str(ROOT / "pipeline" / "T2"))
    sys.path.insert(0, str(ROOT / "tools"))
    import check_refs  # noqa: F401  (harness imports it)
    import harness
    tree = json.loads((data / "tree.json").read_text())
    known = frozenset([f["path"] for f in tree["files"]] + [d["path"] for d in tree["dirs"]])
    return harness.build_overlay(harness.read_tsv(build / "files.tsv"), harness.read_info(build / "build-info.txt"),
                                 arch, config, known, "data/tree.json")


# ------------------------------------------------------------------------ main
# Whole documents of other contracts, packed as-is and loaded on demand (T22: drivers).
DOC_NAMES = ("initcalls", "drivers")


def trace_info(doc: dict) -> dict:
    """T25: what the Trace overlay's picker shows before a trace is fetched."""
    t = doc.get("trace", {})
    cap = doc.get("generated_by", {}).get("capture") or {}
    sel = cap.get("selection") or {}
    info = {"name": t.get("name"), "synthetic": t.get("synthetic", True) is not False, "events": len(doc.get("events", []))}
    if cap.get("qemu"):
        info["machine"] = cap["qemu"]
    if sel.get("kind"):
        info["selection"] = sel["kind"]
    if sel.get("root"):
        info["root"] = sel["root"]
    return info


def package(tree: dict, layout: dict, symbols_doc: dict | None, calls_doc: dict | None,
            overlays: dict[str, dict], out: Path, target: int = SHARD_TARGET, src_index: dict | None = None,
            docs: dict[str, dict] | None = None) -> dict:
    out.mkdir(parents=True, exist_ok=True)
    for old in list(out.glob("sym/*.json.gz")) + list(out.glob("overlay/*.json.gz")) + list(out.glob("doc/*.json.gz")):
        old.unlink()
    w = Writer(out)
    t0 = time.time()

    core = K.encode_core(tree, layout)
    detail_part = w.put("detail.json.gz", core.pop("detail"))
    kconfig_part = w.put("kconfig.json.gz", tree["kconfig"]) if "kconfig" in tree else None

    shard_parts: list[dict] = []
    file_shard = [-1] * len(tree["files"])
    sym_meta = None
    if symbols_doc is not None and calls_doc is not None:
        syms = symbols_doc["symbols"]
        edges = calls_doc["edges"]
        file_shard, groups = K.plan_shards(tree, syms, edges, target)
        paths = [f["path"] for f in tree["files"]]
        fidx = {p: i for i, p in enumerate(paths)}
        sym_shard = {s["id"]: file_shard[fidx[s["file"]]] for s in syms}
        by_shard_syms: list[list[dict]] = [[] for _ in groups]
        for s in syms:
            by_shard_syms[sym_shard[s["id"]]].append(s)
        out_e: list[list] = [[] for _ in groups]
        in_e: list[list] = [[] for _ in groups]
        for o, e in enumerate(edges):
            cs = sym_shard.get(e["caller"])
            if cs is None:
                cs = file_shard[fidx[K.symbol_file(e["caller"])]]
            out_e[cs].append((o, e))
            if e["callee"] is not None:
                ts = sym_shard.get(e["callee"])
                if ts is None:
                    fi = fidx.get(K.symbol_file(e["callee"]))
                    ts = file_shard[fi] if fi is not None else -1
                if ts >= 0 and ts != cs:
                    in_e[ts].append((o, e))
        for s, mem in enumerate(groups):
            fpaths = [paths[i] for i in mem]
            enc = K.encode_shard(s, fpaths, by_shard_syms[s], out_e[s], in_e[s])
            info = w.put(f"sym/{s:04d}.json.gz", enc)
            info.update({"files": len(mem), "symbols": len(by_shard_syms[s]), "out": len(out_e[s]),
                         "in": len(in_e[s]), "first": fpaths[0], "last": fpaths[-1]})
            shard_parts.append(info)
        names_part = w.put("names.json.gz", K.encode_names(tree, syms))
        sym_meta = {
            "symbols_header": K.header(symbols_doc, ("symbols",)),
            "calls_header": K.header(calls_doc, ("edges",)),
            "symbols": len(syms), "edges": len(edges), "names": names_part,
        }
        log(f"{len(groups)} shards, {sum(p['bytes'] for p in shard_parts) / 1e6:.1f} MB gz "
            f"({sum(p['raw_bytes'] for p in shard_parts) / 1e6:.1f} MB raw), {time.time() - t0:.0f}s")

    ov_parts = {}
    for name, doc in overlays.items():
        ov_parts[name] = w.put(f"overlay/{name}.json.gz", doc)
        ov_parts[name]["overlay"] = doc.get("overlay")
        if doc.get("overlay") == "trace":
            ov_parts[name]["trace"] = trace_info(doc)
    # T21: other whole documents (initcalls), gzip of the doc, loaded on demand.
    doc_parts = {name: dict(w.put(f"doc/{name}.json.gz", doc), contract=doc.get("contract"))
                 for name, doc in (docs or {}).items()}

    core.update({
        "format": K.FORMAT, "format_version": K.FORMAT_VERSION,
        "kernel": tree["kernel"],
        "generated_by": {"task": "T17", "tool": "pipeline/T17/package.py",
                         "provenance": "Repack of the T1/T6/T7/T8/T3/T14/T2 documents in data/ into gzip-compressed "
                                       "columnar parts; decodes back to the same documents (package.py --verify)."},
        "file_shard": rle(file_shard),
        "parts": {"detail": detail_part, "kconfig": kconfig_part, "shards": shard_parts, "overlays": ov_parts, "src": src_index,
                  "symbols": sym_meta, **({"docs": doc_parts} if doc_parts else {})},
    })
    if doc_parts:
        core["parts"]["docs"] = doc_parts
    core_info = w.put("core.json.gz", core)
    log(f"core.json.gz {core_info['bytes'] / 1e6:.2f} MB gz ({core_info['raw_bytes'] / 1e6:.1f} MB raw)")
    return core


def rle(xs: list[int]) -> list[list[int]]:
    out: list[list[int]] = []
    for x in xs:
        if out and out[-1][0] == x:
            out[-1][1] += 1
        else:
            out.append([x, 1])
    return out


def unrle(runs: list[list[int]]) -> list[int]:
    return [v for v, n in runs for _ in range(n)]


# ----------------------------------------------------------------------- verify
def read_part(out: Path, name: str):
    return json.loads(K.ungz((out / name).read_bytes()))


def verify(out: Path, tree: dict, layout: dict, symbols_doc: dict | None, calls_doc: dict | None,
           overlays: dict[str, dict], docs: dict[str, dict] | None = None) -> list[str]:
    """Decode every part and compare with the input documents. Returns problems."""
    bad = []
    core = read_part(out, "core.json.gz")
    parts = core["parts"]
    kconfig = read_part(out, parts["kconfig"]["file"]) if parts.get("kconfig") else None
    t1, l1 = K.decode_core(core)
    if l1 != layout:
        bad.append("layout differs")
    stripped = {k: v for k, v in tree.items() if k not in ("maintainers", "kconfig")}
    stripped["files"] = [{k: v for k, v in f.items() if k not in ("maintainers", "kbuild")} for f in tree["files"]]
    stripped["dirs"] = [{k: v for k, v in d.items() if k != "maintainers"} for d in tree["dirs"]]
    if t1 != stripped:
        bad.append("tree without detail differs")
    if K.validate_tree is not None and K.validate_tree(t1):
        bad.append("tree without detail is not a valid tree document")
    t2, l2 = K.decode_core(core, read_part(out, parts["detail"]["file"]), kconfig)
    if t2 != tree:
        bad.append("tree differs")
    if l2 != layout:
        bad.append("layout differs")
    if symbols_doc is not None and calls_doc is not None:
        meta = parts["symbols"]
        if {**meta["symbols_header"], "symbols": symbols_doc["symbols"]} != symbols_doc:
            bad.append("symbols header differs")
        edges = calls_doc["edges"]
        got_syms: dict[str, dict] = {}
        got_edges: list = [None] * len(edges)
        file_shard = unrle(core["file_shard"])
        paths = [f["path"] for f in tree["files"]]
        pidx = {p: i for i, p in enumerate(paths)}
        for s, info in enumerate(parts["shards"]):
            syms, oe, ie = K.decode_shard(read_part(out, info["file"]))
            for x in syms:
                if x["id"] in got_syms:
                    bad.append(f"symbol twice: {x['id']}")
                got_syms[x["id"]] = x
            for o, e in oe:
                if got_edges[o] is not None:
                    bad.append(f"edge {o} twice")
                got_edges[o] = e
            for o, e in ie:
                if e != edges[o]:
                    bad.append(f"in-edge {o} differs in shard {s}")
            dec = read_part(out, info["file"])
            for p in dec["files"]:
                if file_shard[pidx[p]] != s:
                    bad.append(f"{p}: file_shard mismatch")
        want = {x["id"]: x for x in symbols_doc["symbols"]}
        if got_syms != want:
            bad.append(f"symbols differ ({len(got_syms)} decoded, {len(want)} expected)")
        if got_edges != edges:
            n = sum(1 for a, b in zip(got_edges, edges) if a != b)
            bad.append(f"edges differ ({n} of {len(edges)})")
        names = K.decode_names(read_part(out, meta["names"]["file"]), paths)
        if sorted(n["id"] for n in names) != sorted(want):
            bad.append("names index ids differ")
        for n in names:
            s = want.get(n["id"])
            if not s or s["name"] != n["name"] or s["file"] != n["file"] or s["start_line"] != n["start_line"]:
                bad.append(f"names index entry wrong: {n['id']}")
                break
    for name, doc in overlays.items():
        if read_part(out, parts["overlays"][name]["file"]) != doc:
            bad.append(f"overlay {name} differs")
    for name, doc in (docs or {}).items():
        info = parts.get("docs", {}).get(name)
        if not info or read_part(out, info["file"]) != doc:
            bad.append(f"document {name} differs")
    return bad


# ------------------------------------------------------------------ source packs
def utf16_key(s: str) -> bytes:
    """Sort key matching JavaScript's default string comparison (UTF-16 code units)."""
    return s.encode("utf-16-be", "surrogatepass")


def _pack_one(args):
    out_name, out_dir, entries = args  # entries: [(path, blob, bytes)]
    head, chunks, off = [], [], 0
    for path, blob, data in entries:
        head.append([path, off, len(data), blob])
        chunks.append(data)
        off += len(data)
    h = K.dumps({"format": K.FORMAT, "format_version": K.FORMAT_VERSION, "files": head})
    raw = b"KCSRC1\n" + struct.pack("<I", len(h)) + h + b"".join(chunks)
    data = K.gz(raw)
    (Path(out_dir) / out_name).write_bytes(data)
    return out_name, len(data), len(raw)


def pack_sources(repo: Path, tree: dict, out: Path, target: int = SRC_TARGET, jobs: int = 0,
                 commit: str = COMMIT) -> dict:
    """Pack every tree file's bytes at the pinned commit (git cat-file), verified by blob id."""
    src = out / "src"
    src.mkdir(parents=True, exist_ok=True)
    for old in src.glob("*.pack.gz"):
        old.unlink()
    ls = subprocess.run(["git", "-C", str(repo), "ls-tree", "-r", "-z", commit], check=True,
                        capture_output=True).stdout.split(b"\0")
    blobs = {}
    for rec in ls:
        if not rec:
            continue
        meta, path = rec.split(b"\t", 1)
        mode, typ, oid = meta.split()
        if typ == b"blob":
            blobs[path.decode()] = oid.decode()
    paths = sorted((f["path"] for f in tree["files"]), key=utf16_key)
    missing = [p for p in paths if p not in blobs]
    if missing:
        raise SystemExit(f"{len(missing)} tree paths not in git ls-tree at {commit[:12]}, e.g. {missing[:3]}")
    cat = subprocess.Popen(["git", "-C", str(repo), "cat-file", "--batch"], stdin=subprocess.PIPE,
                           stdout=subprocess.PIPE)
    jobs_list, cur, size, packs = [], [], 0, []
    t0 = time.time()

    def flush():
        nonlocal cur, size
        if cur:
            name = f"{len(jobs_list):04d}.pack.gz"
            jobs_list.append((name, str(src), cur))
            packs.append({"file": f"src/{name}", "first": cur[0][0], "last": cur[-1][0], "count": len(cur)})
        cur, size = [], 0

    for p in paths:
        oid = blobs[p]
        cat.stdin.write(oid.encode() + b"\n")
        cat.stdin.flush()
        hdr = cat.stdout.readline().split()
        n = int(hdr[2])
        data = cat.stdout.read(n)
        cat.stdout.read(1)
        if hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest() != oid:
            raise SystemExit(f"{p}: blob id mismatch")
        if size and size + n > target:
            flush()
        cur.append((p, oid, data))
        size += n
    flush()
    cat.stdin.close()
    cat.wait()
    log(f"read {len(paths)} blobs in {time.time() - t0:.0f}s; compressing {len(jobs_list)} packs")
    with Pool(jobs or os.cpu_count() or 4) as pool:
        results = {name: (b, r) for name, b, r in pool.imap_unordered(_pack_one, jobs_list, chunksize=4)}
    for pk in packs:
        b, r = results[pk["file"][4:]]
        pk["bytes"], pk["raw_bytes"] = b, r
    index = {"format": K.FORMAT, "format_version": K.FORMAT_VERSION, "commit": commit,
             "order": "utf16", "packs": packs}
    raw = K.dumps(index)
    data = K.gz(raw)
    (src / "index.json.gz").write_bytes(data)
    total = sum(p["bytes"] for p in packs)
    log(f"src: {len(packs)} packs, {total / 1e6:.1f} MB gz, {sum(p['raw_bytes'] for p in packs) / 1e6:.1f} MB raw")
    return {"file": "src/index.json.gz", "bytes": len(data), "raw_bytes": len(raw), "packs": len(packs),
            "packs_bytes": total}


# ------------------------------------------------------------------------- cli
def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", default=str(ROOT / "data"), help="input directory (data/)")
    ap.add_argument("--out", default=None, help="output directory (default <data>/pkg)")
    ap.add_argument("--fixtures", action="store_true", help="pack fixtures/samples instead of data/")
    ap.add_argument("--src", action="store_true", help="also pack source files at the pin")
    ap.add_argument("--repo", default=os.environ.get("KERNEL_REPO", "/home/nbhad/claude/kernel-src-28a2330"))
    ap.add_argument("--arch", default="arm64")
    ap.add_argument("--config", default="defconfig")
    ap.add_argument("--target", type=int, default=SHARD_TARGET, help="shard size target (raw bytes)")
    ap.add_argument("--verify", action="store_true", help="only decode out/ and compare with the inputs")
    a = ap.parse_args(argv)

    data = Path(a.data)
    out = Path(a.out) if a.out else data / "pkg"
    if a.fixtures:
        sm = ROOT / "fixtures" / "samples"
        tree, layout = load(sm / "tree.sample.json"), load(sm / "layout.sample.json")
        symbols, calls = load(sm / "symbols.sample.json"), load(sm / "calls.sample.json")
        overlays = {}
        for p in sorted(sm.glob("overlay.*.sample.json")):
            doc = load(p)
            if doc.get("overlay") in ("config", "context", "churn"):
                name = doc["overlay"] if doc["overlay"] != "config" else \
                    f"config-{doc['build']['arch']}-{doc['build']['config']}"
                overlays[name] = doc
        docs = {n: load(sm / f"{n}.sample.json") for n in DOC_NAMES if (sm / f"{n}.sample.json").exists()}
    else:
        tree, layout = load(data / "tree.json"), load(data / "layout.json")
        symbols = load(data / "symbols.json") if (data / "symbols.json").exists() else None
        calls = load(data / "calls.json") if (data / "calls.json").exists() else None
        overlays = {}
        cfg = full_config_overlay(data, a.arch, a.config)
        if cfg:
            overlays[f"config-{a.arch}-{a.config}"] = cfg
        for name in ("context", "churn"):
            if (data / f"{name}.json").exists():
                overlays[name] = load(data / f"{name}.json")
        # T25: T20's captured trace overlays (data/trace-*.json, 0.2-22 MB each), loaded
        # only when picked in the Trace overlay. data/overlay/trace-*.json stay with T13's glob.
        for p in sorted(data.glob("trace-*.json")):
            overlays[p.stem] = load(p)
        docs ={n: load(data / f"{n}.json") for n in DOC_NAMES if (data / f"{n}.json").exists()}

    if a.verify:
        bad = verify(out, tree, layout, symbols, calls, overlays, docs)
        for b in bad[:50]:
            log("FAIL " + b)
        log("verify: " + ("ok, every part decodes to its input document" if not bad else f"{len(bad)} problems"))
        return 1 if bad else 0

    src_index = None
    if a.src:
        src_index = pack_sources(Path(a.repo), tree, out)
    elif (out / "src" / "index.json.gz").exists():
        idx = read_part(out, "src/index.json.gz")
        if idx.get("commit") == COMMIT:
            raw = (out / "src" / "index.json.gz").read_bytes()
            src_index = {"file": "src/index.json.gz", "bytes": len(raw), "raw_bytes": len(K.ungz(raw)),
                         "packs": len(idx["packs"]), "packs_bytes": sum(p["bytes"] for p in idx["packs"])}
            log("keeping existing source packs (rerun with --src to rebuild)")
    package(tree, layout, symbols, calls, overlays, out, a.target, src_index, docs)
    return 0


if __name__ == "__main__":
    sys.exit(main())
