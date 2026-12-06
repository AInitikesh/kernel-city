#!/usr/bin/env python3
"""T20: a real function_graph boot trace of the pinned kernel under QEMU.

    boottrace.py all          # every step below, in order (make boot-trace-T20)
    boottrace.py image        # docker image kernel-city/t20-qemu (qemu-system-arm)
    boottrace.py kernel       # arm64 defconfig + pipeline/T20/trace.config -> Image (T2's image, LLVM=1)
    boottrace.py fnset        # how the trace kernel's function set differs from defconfig's
    boottrace.py initramfs    # nolibc /init (clang, aarch64) -> initramfs.cpio
    boottrace.py dtb          # QEMU virt device tree (dumpdtb, same machine options) + .dts
    boottrace.py boot         # boot under QEMU, capture to a raw virtio disk, split the frames
    boottrace.py convert      # kernel `trace` text -> trace-cmd report text (T13's input)
    boottrace.py parse        # analyze + overview + focus + cut:
    boottrace.py analyze      #   every call of the full capture: resolution, edge confirmation (streaming)
    boottrace.py overview     #   depth-limited selection -> T13 parse_trace.py --captured -> data/trace-<name>.json
    boottrace.py focus        #   full-depth subtrees of chosen roots -> data/trace-<name>-<root>.json
    boottrace.py cut          #   fixture-clean cut -> data/overlay/trace-<name>-cut.json (committed)

All kernel-side work runs in containers; nothing is installed on the host.
Paths (KC_BUILD_ROOT, default /home/nbhad/claude/kernel-build):
    src-28a2330/                 pinned source tree (T2)
    arm64-defconfig/             T2's defconfig build (read only here)
    arm64-defconfig-trace/       this task's build: defconfig + trace.config, target Image
    t20/                         init, initramfs.cpio, capture disk scratch
    qemu-virt/virt.dtb, .dts     the device tree QEMU hands the kernel (for T22)
    traces/<run>/                raw capture (trace, kmsg, stats...), dmesg.log, boot.report.txt,
                                 analysis.json (every call; confirmed indirect edges), selections' reports
    traces/fnset-diff.json       trace build vs defconfig: .config and System.map text symbols
    traces/initcall_debug.log    the initcall_debug lines of the boot log (for T21)
"""
from __future__ import annotations

import argparse
import json
import mmap
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))

import t20_trace as TT  # noqa: E402

COMMIT = "28a23309c8e40d651faf4cc3cc9b71458a11b987"
BUILD_IMAGE = "kernel-city/t2-build:llvm"
QEMU_IMAGE = "kernel-city/t20-qemu"
DEFAULT_ROOT = os.environ.get("KC_BUILD_ROOT", "/home/nbhad/claude/kernel-build")

# QEMU machine. The same options are used for dumpdtb and for the boot, so the
# device tree T22 reads is the one the traced kernel saw (bootargs and initrd
# addresses in /chosen included).
MACHINE = "virt"
CPU = "cortex-a57"
SMP = 2
MEM_MB = 6144
DISK_GB = 8


def run(cmd: list[str], **kw) -> subprocess.CompletedProcess:
    print("+ " + " ".join(cmd), flush=True)
    return subprocess.run(cmd, check=True, **kw)


def runtime() -> str:
    for rt in (os.environ.get("KC_CONTAINER"), "docker", "podman"):
        if rt and shutil.which(rt):
            return rt
    sys.exit("error: no container runtime (docker or podman) found")


class Paths:
    def __init__(self, a):
        self.root = Path(a.root).resolve()
        self.src = self.root / f"src-{COMMIT[:7]}"
        self.base = self.root / "arm64-defconfig"
        self.out = self.root / "arm64-defconfig-trace"
        self.work = self.root / "t20"
        self.dtdir = self.root / "qemu-virt"
        self.traces = self.root / "traces"
        self.run = self.traces / a.run
        self.image = self.out / "arch/arm64/boot/Image"
        self.initramfs = self.work / "initramfs.cpio"


def cmdline(a) -> str:
    """Kernel command line of the traced boot. Every limit is listed here."""
    parts = [
        "console=ttyAMA0",
        "quiet",                      # loglevel 4 on the console; the full log is in the buffer (kmsg)
        f"log_buf_len={a.log_buf}",
        "initcall_debug",
        "ftrace=function_graph",
        f"trace_buf_size={a.buf}",    # per CPU
        "trace_options=nooverwrite",  # when full, drop new events: keep the start of the boot
        "panic=-1",
    ]
    if a.max_depth:
        parts.append(f"ftrace_graph_max_depth={a.max_depth}")
    if a.notrace:
        parts.append(f"ftrace_notrace={a.notrace}")
    return " ".join(parts)


def qemu_args(a, p: Paths, extra_machine: str = "") -> list[str]:
    m = MACHINE + (("," + extra_machine) if extra_machine else "")
    return ["qemu-system-aarch64", "-M", m, "-cpu", CPU, "-smp", str(SMP), "-m", str(MEM_MB),
            "-nographic", "-no-reboot", "-nic", "none",
            "-kernel", str(p.image), "-initrd", str(p.initramfs), "-append", cmdline(a)]


def container(image: str, mounts: list[tuple[Path, bool]], script: str, workdir: Path | None = None):
    cmd = [runtime(), "run", "--rm", "--platform", "linux/amd64", "--user", f"{os.getuid()}:{os.getgid()}",
           "-e", "HOME=/tmp"]
    for path, rw in mounts:
        cmd += ["-v", f"{path}:{path}:{'rw' if rw else 'ro'}"]
    if workdir:
        cmd += ["-w", str(workdir)]
    run(cmd + [image, "bash", "-euo", "pipefail", "-c", script])


# ---------------------------------------------------------------------- image
def cmd_image(a, p: Paths):
    run([runtime(), "build", "--platform", "linux/amd64", "-t", QEMU_IMAGE, str(HERE)])


# --------------------------------------------------------------------- kernel
def make(p: Paths, *targets: str, jobs: int = 12) -> str:
    return " ".join(["make", "-C", str(p.src), f"O={p.out}", "ARCH=arm64", "LLVM=1", f"-j{jobs}", *targets])


def cmd_kernel(a, p: Paths):
    if not (p.src / ".kc-commit").exists():
        sys.exit(f"error: no source tree at {p.src} (run T2: harness.py src)")
    p.out.mkdir(parents=True, exist_ok=True)
    frag = HERE / "trace.config"
    want = [l.split("=")[0] for l in frag.read_text().splitlines() if l.startswith("CONFIG_")]
    check = " && ".join(f"grep -qx '{w}=y' .config" for w in want)
    script = " && ".join([
        "export KBUILD_BUILD_TIMESTAMP=2026-12-04 KBUILD_BUILD_USER=kernel-city KBUILD_BUILD_HOST=t20-build",
        "cat /etc/kc-toolchain > toolchain.txt",
        # defconfig, then the fragment, then olddefconfig fills dependencies/defaults
        "if [ ! -f .kc-t20-config ] || ! cmp -s .kc-t20-config " + str(frag) + "; then "
        + make(p, "defconfig") + f" && cat {frag} >> .config && " + make(p, "olddefconfig")
        + f" && cp {frag} .kc-t20-config; fi",
        check,
        make(p, "Image", jobs=a.jobs),
        make(p, "headers_install", f"INSTALL_HDR_PATH={p.out}/kc-hdr"),
    ])
    container(BUILD_IMAGE, [(p.src, False), (HERE, False), (p.out, True)], script, p.out)
    print(f"kernel ready: {p.image}")


# ---------------------------------------------------------------------- fnset
def cmd_fnset(a, p: Paths):
    """Compare text symbols (System.map) and .config of the trace build with T2's defconfig build."""
    sj = ROOT / "data/symbols.json"
    names = {x["name"] for x in json.loads(sj.read_text())["symbols"]} if sj.exists() else None
    res = TT.fnset_diff(p.base, p.out, names)
    out = p.traces / "fnset-diff.json"
    p.traces.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(res, indent=1) + "\n")
    s = res["summary"]
    print(f"config: {len(res['config_changed'])} options differ ({', '.join(sorted(res['config_changed'])[:12])}...)")
    print(f"text symbols: defconfig {s['base_text']}, trace {s['trace_text']}; only in trace {s['only_trace']} "
          f"{res['only_trace_categories']['counts']}, only in defconfig {s['only_base']} "
          f"{res['only_base_categories']['counts']}")
    print(f"wrote {out}")


# ------------------------------------------------------------------ initramfs
def cmd_initramfs(a, p: Paths):
    p.work.mkdir(parents=True, exist_ok=True)
    hdr = p.out / "kc-hdr/include"
    if not hdr.exists():
        sys.exit(f"error: {hdr} missing (run the kernel step: it installs the uapi headers)")
    nolibc = p.src / "tools/include/nolibc"
    spec = p.work / "initramfs.list"
    spec.write_text("dir /dev 0755 0 0\nnod /dev/console 0600 0 0 c 5 1\n"
                    f"file /init {p.work}/init 0755 0 0\n")
    script = " && ".join([
        f"clang --target=aarch64-linux-gnu -static -nostdlib -nostdinc -ffreestanding -fno-stack-protector "
        f"-fno-asynchronous-unwind-tables -Os -Wall -include {nolibc}/nolibc.h -I{nolibc} -I{hdr} "
        f"-isystem $(clang -print-resource-dir)/include -fuse-ld=lld -o {p.work}/init {HERE}/init/init.c",
        f"cc -O2 -o {p.work}/gen_init_cpio {p.src}/scripts/gen_init_cpio.c",
        f"{p.work}/gen_init_cpio {spec} > {p.initramfs}",
    ])
    container(BUILD_IMAGE, [(p.src, False), (HERE, False), (p.out, False), (p.work, True)], script, p.work)
    print(f"initramfs ready: {p.initramfs} ({p.initramfs.stat().st_size} bytes)")


# ------------------------------------------------------------------------ dtb
def cmd_dtb(a, p: Paths):
    p.dtdir.mkdir(parents=True, exist_ok=True)
    dtb = p.dtdir / "virt.dtb"
    q = qemu_args(a, p, f"dumpdtb={dtb}")
    dtc = p.base / "scripts/dtc/dtc"
    container(QEMU_IMAGE, [(p.out, False), (p.work, False), (p.dtdir, True)],
              " ".join(f"'{x}'" for x in q) + " >/dev/null 2>&1 || test -s " + str(dtb))
    container(BUILD_IMAGE, [(p.base, False), (p.dtdir, True)],
              f"{dtc} -I dtb -O dts -o {p.dtdir}/virt.dts {dtb} 2> {p.dtdir}/dtc-warnings.txt || true")
    (p.dtdir / "README.txt").write_text(
        "QEMU virt device tree, dumped by Kernel City T20 (pipeline/T20/boottrace.py dtb).\n"
        f"Machine options (identical to the traced boot): {' '.join(q[1:9])}\n"
        f"Kernel command line in /chosen: {cmdline(a)}\n"
        f"QEMU: {subprocess.run([runtime(), 'run', '--rm', QEMU_IMAGE, 'cat', '/etc/kc-qemu'], capture_output=True, text=True).stdout.strip()}\n"
        f"virt.dts: {dtc} -I dtb -O dts (warnings in dtc-warnings.txt)\n")
    print(f"device tree: {dtb} ({dtb.stat().st_size} bytes), {p.dtdir}/virt.dts")


# ----------------------------------------------------------------------- boot
def cmd_boot(a, p: Paths):
    p.run.mkdir(parents=True, exist_ok=True)
    disk = p.work / "capture.img"
    if disk.exists():
        disk.unlink()
    with open(disk, "wb") as f:
        f.truncate(DISK_GB << 30)
    q = qemu_args(a, p) + ["-drive", f"file={disk},format=raw,if=none,id=cap",
                           "-device", "virtio-blk-device,drive=cap"]
    console = p.run / "console.log"
    t0 = time.time()
    container(QEMU_IMAGE, [(p.out, False), (p.work, True), (p.run, True)],
              f"timeout {a.timeout} " + " ".join(f"'{x}'" for x in q) + f" > {console} 2>&1 < /dev/null")
    secs = time.time() - t0
    sections = split_capture(disk, p.run)
    disk.unlink()
    meta = {"commit": COMMIT, "machine": MACHINE, "cpu": CPU, "smp": SMP, "mem_mb": MEM_MB,
            "cmdline": cmdline(a), "wall_seconds": round(secs, 1), "sections": sections,
            "kernel_image": str(p.image), "initramfs": str(p.initramfs)}
    (p.run / "capture.json").write_text(json.dumps(meta, indent=1) + "\n")
    kmsg = p.run / "kmsg"
    if kmsg.exists():
        dmesg = TT.kmsg_to_dmesg(kmsg.read_text(errors="replace"))
        (p.run / "dmesg.log").write_text(dmesg)
        ic = "".join(l + "\n" for l in dmesg.splitlines() if TT.INITCALL_RE.search(l))
        (p.traces / "initcall_debug.log").write_text(ic)
        print(f"initcall_debug lines: {ic.count(chr(10))} -> {p.traces / 'initcall_debug.log'}")
    print(f"boot done in {secs:.0f}s; sections: " + ", ".join(f"{k} {v}" for k, v in sections.items()))


def split_capture(disk: Path, outdir: Path) -> dict[str, int]:
    """Cut the framed sections the init wrote to the raw disk into files."""
    sizes: dict[str, int] = {}
    with open(disk, "rb") as f, mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as m:
        if not m[:22].startswith(b"@@KCT20 CAPTURE v1@@"):
            sys.exit("error: no capture header on the disk (did /init run? see console.log)")
        pos = 0
        while True:
            b = m.find(b"\n@@KCT20 BEGIN ", pos)
            if b < 0:
                break
            e = m.find(b"@@\n", b + 15)
            name = m[b + 15:e].decode()
            start = e + 3
            endtag = b"\n@@KCT20 END " + name.encode() + b" "
            end = m.find(endtag, start)
            if end < 0:
                print(f"warning: section {name} has no end marker (disk full or init stopped)")
                end = m.find(b"\x00" * 4096, start)
                if end < 0:
                    end = len(m)
            fn = outdir / name.replace("/", "_")
            with open(fn, "wb") as o:
                o.write(m[start:end])
            sizes[name] = end - start
            pos = end + 1
        if m.find(b"\n@@KCT20 DONE@@\n", pos - 1 if pos else 0) < 0:
            print("warning: no DONE marker")
    return sizes


# -------------------------------------------------------------------- convert
def cmd_convert(a, p: Paths):
    src = p.run / "trace"
    dst = p.run / "boot.report.txt"
    st = TT.convert_file(src, dst)
    st["ring_buffer"] = TT.ring_buffer_stats(p.run)
    (p.run / "convert-stats.json").write_text(json.dumps(st, indent=1) + "\n")
    print(f"{dst}: {st['funcgraph']} function_graph lines, {st['irq_markers']} irq markers, "
          f"{st['switch_markers']} context-switch blocks, {st['other']} other lines")


# ---------------------------------------------------------------------- parse
# Full-depth subtree overlays ("focus"): driver probes of devices QEMU really
# provides, and the initramfs unpack.
FOCUS = ["virtio_blk_init", "virtio_mmio_init", "pl011_init", "do_populate_rootfs"]


def t13_parse(report: Path, out: Path, name: str):
    """T13's parse_trace.py, as a command, --captured."""
    cmd = [sys.executable, str(ROOT / "pipeline/T13/parse_trace.py"), str(report), "--captured",
           "--symbols", str(ROOT / "data/symbols.json"), "--name", name, "--out", str(out)]
    if (ROOT / "data/calls.json").exists():
        cmd += ["--calls", str(ROOT / "data/calls.json")]
    run(cmd)


def cmd_analyze(a, p: Paths):
    """Every call of the full capture: resolution and edge confirmation (streaming)."""
    t0 = time.time()
    symbols = json.loads((ROOT / "data/symbols.json").read_text())
    calls = json.loads((ROOT / "data/calls.json").read_text()) if (ROOT / "data/calls.json").exists() else None
    fx = {x["id"] for x in json.loads((ROOT / "fixtures/samples/symbols.sample.json").read_text())["symbols"]}
    r = TT.analyze_full(p.run / "boot.report.txt", symbols, calls, allowed=fx)
    (p.run / "cut-candidates.json").write_text(json.dumps(r["cut_candidates"]) + "\n")
    fnset = json.loads((p.traces / "fnset-diff.json").read_text()) if (p.traces / "fnset-diff.json").exists() else None
    only_trace = set(fnset["only_trace"]) if fnset else set()
    unres = r["unresolved"]
    cls = r["classes"]
    confirmed = []
    if cls:
        for (caller, callee), n, e in sorted(cls["indirect"], key=lambda x: (-x[1], x[0])):
            confirmed.append({"caller": caller, "callee": callee, "observed": n, "file": e["file"],
                              "line": e["line"], "via": e.get("via"),
                              "confidence_in_calls_json": e["confidence"],
                              "confirmed_by": f"trace:{a.name}"})
    summary = {
        "scope": "every call in the capture (all tasks, all depths)",
        "calls": r["calls"], "resolved": r["resolved"],
        "resolved_pct": round(100 * r["resolved"] / max(1, r["calls"]), 2),
        "resolution": r["resolution"],
        "tasks": r["tasks"],
        "unresolved_unique_names": len(unres),
        "unresolved_calls_named_only_in_trace_build": sum(n for k, n in unres.items() if k in only_trace),
        "unresolved_unique_names_only_in_trace_build": sum(1 for k in unres if k in only_trace),
        "observed_pairs": len(r["pairs"]),
        "pairs_direct": len(cls["direct"]) if cls else None,
        "pairs_indirect": len(confirmed),
        "pairs_indirect_unconfirmed_in_calls_json": sum(1 for c in confirmed if c["confidence_in_calls_json"] == "unconfirmed"),
        "pairs_trace_only": len(cls["trace_only"]) if cls else None,
        "indirect_edges_in_calls_json": sum(1 for e in calls["edges"] if e["kind"] == "indirect") if calls else None,
        "first_call": r["first"], "last_call": r["last"],
        "seconds": round(time.time() - t0),
    }
    out = {"summary": summary, "confirmed_indirect": confirmed,
           "trace_only_top": [{"caller": k[0], "callee": k[1], "observed": n}
                              for k, n in sorted(cls["trace_only"], key=lambda x: -x[1])[:300]] if cls else [],
           "unresolved_top": unres.most_common(300),
           "ambiguous_top": r["ambiguous"].most_common(100)}
    (p.run / "analysis.json").write_text(json.dumps(out, indent=1) + "\n")
    print(json.dumps(summary, indent=1))


def overview_rule(a):
    d1, d0 = a.pid1_depth, a.other_depth
    return (lambda pid, cpu, depth: depth <= (d1 if pid == 1 else d0)), (
        f"pid 1 (the boot thread: initcalls, then the exec of /init) to depth {d1}, every other task to depth {d0}; "
        "deeper calls are left out (their callers keep their exit and duration)")


def cmd_overview(a, p: Paths):
    rule, text = overview_rule(a)
    rep = p.run / "overview.report.txt"
    fs = TT.filter_report(p.run / "boot.report.txt", rep, rule)
    out = ROOT / "data" / f"trace-{a.name}.json"
    t13_parse(rep, out, a.name)
    finish(a, p, out, {"kind": "overview", "filter": text, **fs}, rep)


def cmd_focus(a, p: Paths):
    for root in a.focus.split(","):
        rep = p.run / f"focus-{root}.report.txt"
        info = TT.extract_subtree(p.run / "boot.report.txt", rep, root)
        if not info:
            print(f"focus {root}: not in the trace")
            continue
        out = ROOT / "data" / f"trace-{a.name}-{root}.json"
        t13_parse(rep, out, f"{a.name}-{root}")
        finish(a, p, out, {"kind": "focus", "filter": f"the complete subtree of the first call of {root} "
                           f"(pid {info['pid']}, all depths, interrupts on that task included); other tasks left out",
                           **info}, rep)


def finish(a, p: Paths, out: Path, selection: dict, report: Path):
    capture = json.loads((p.run / "capture.json").read_text())
    stats = TT.finish_overlay(out, capture, p.run, ROOT / "data/calls.json", ROOT / "data/symbols.json",
                              p.traces / "fnset-diff.json", selection, report)
    s = stats["summary"]
    print(f"{out.relative_to(ROOT)}: {s['events']} events, {s['resolved_pct']}% resolved, "
          f"{s['pairs_indirect_unconfirmed_now_confirmed']} unconfirmed indirect edges confirmed, "
          f"{out.stat().st_size / 1e6:.1f} MB")


def cmd_cut(a, p: Paths):
    cands = json.loads((p.run / "cut-candidates.json").read_text())
    base = json.loads((ROOT / "data" / f"trace-{a.name}.json").read_text())
    cut = TT.cut_from_candidates(cands, base, Path(a.cut))
    print(f"cut: {a.cut}: {cut}")


def cmd_parse(a, p: Paths):
    for f in (cmd_analyze, cmd_overview, cmd_focus, cmd_cut):
        print(f"== {f.__name__[4:]}", flush=True)
        f(a, p)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("step", choices=["all", "image", "kernel", "fnset", "initramfs", "dtb", "boot", "convert", "parse",
                                     "analyze", "overview", "focus", "cut"])
    ap.add_argument("--root", default=DEFAULT_ROOT)
    ap.add_argument("--run", default="boot-qemu-virt", help="capture name under traces/")
    ap.add_argument("--jobs", type=int, default=12)
    ap.add_argument("--buf", default="1536M", help="trace_buf_size (per CPU)")
    ap.add_argument("--log-buf", default="32M")
    ap.add_argument("--max-depth", type=int, default=0, help="ftrace_graph_max_depth (0 = no limit)")
    ap.add_argument("--notrace", default="", help="ftrace_notrace globs (comma separated)")
    ap.add_argument("--timeout", type=int, default=7200, help="seconds before QEMU is killed")
    ap.add_argument("--name", default="boot-qemu-virt", help="trace name in the overlay")
    ap.add_argument("--pid1-depth", type=int, default=3, help="overview: deepest level kept for pid 1")
    ap.add_argument("--other-depth", type=int, default=0, help="overview: deepest level kept for other tasks")
    ap.add_argument("--focus", default=",".join(FOCUS), help="roots of full-depth subtree overlays")
    ap.add_argument("--cut", default=str(ROOT / "data/overlay/trace-boot-qemu-virt-cut.json"))
    a = ap.parse_args(argv)
    p = Paths(a)
    steps = {"image": cmd_image, "kernel": cmd_kernel, "fnset": cmd_fnset, "initramfs": cmd_initramfs,
             "dtb": cmd_dtb, "boot": cmd_boot, "convert": cmd_convert, "parse": cmd_parse,
             "analyze": cmd_analyze, "overview": cmd_overview, "focus": cmd_focus, "cut": cmd_cut}
    order = ["image", "kernel", "fnset", "initramfs", "dtb", "boot", "convert", "parse"]
    for s in (order if a.step == "all" else [a.step]):
        print(f"== {s}", flush=True)
        steps[s](a, p)
    return 0


if __name__ == "__main__":
    sys.exit(main())
