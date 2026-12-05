#!/usr/bin/env python3
"""T2 build harness: build the pinned kernel for one ARCH + .config in a
container with LLVM=1, keep compile_commands.json, and emit which files that
config builds.

    harness.py all     --repo R            # src + image + build + emit + overlay
    harness.py src     --repo R            # pinned source tree (git archive) under KC_BUILD_ROOT
    harness.py image                       # docker/podman image from pipeline/T2/Dockerfile
    harness.py build                       # make <config>; make vmlinux modules; compile_commands.json
    harness.py emit                        # build dir -> data/build/<name>/{files.tsv,config,build-info.txt}
    harness.py overlay                     # files.tsv -> data/overlay/config-<name>.json
    harness.py smoke [--file F]            # libclang (in the image) parses F from compile_commands.json

Defaults: ARCH=arm64, config=defconfig, build root /home/nbhad/claude/kernel-build
(override with KC_BUILD_ROOT or --root). A config is a make target such as
'defconfig', or a path to a .config file (then 'olddefconfig' fills it in).

The source tree and build directory are bind-mounted into the container at the
same absolute paths, so compile_commands.json is usable on the host (T7).
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(ROOT / "tools"))

import t2_kbuild as C  # noqa: E402

COMMIT = "28a23309c8e40d651faf4cc3cc9b71458a11b987"
KERNEL = {"version": "7.4-rc5", "commit": COMMIT, "describe": "v7.4-rc5-539-g28a23309c8e4"}
IMAGE = "kernel-city/t2-build:llvm"
DEFAULT_ROOT = os.environ.get("KC_BUILD_ROOT", "/home/nbhad/claude/kernel-build")
STAMP = ".kc-commit"


def run(cmd: list[str], **kw) -> subprocess.CompletedProcess:
    print("+ " + " ".join(cmd), flush=True)
    return subprocess.run(cmd, check=True, **kw)


def runtime() -> str:
    for rt in (os.environ.get("KC_CONTAINER"), "docker", "podman"):
        if rt and shutil.which(rt):
            return rt
    sys.exit("error: no container runtime (docker or podman) found")


def config_name(config: str) -> str:
    return config if not config.endswith(".config") and "/" not in config else Path(config).stem or "custom"


class Paths:
    def __init__(self, a):
        self.root = Path(a.root).resolve()
        self.src = self.root / f"src-{COMMIT[:7]}"
        self.name = f"{a.arch}-{config_name(a.config)}"
        self.out = self.root / self.name
        self.data_build = ROOT / "data" / "build" / self.name
        self.overlay = ROOT / "data" / "overlay" / f"config-{self.name}.json"


# ------------------------------------------------------------------------ src
def cmd_src(a, p: Paths):
    """Materialise the tree at COMMIT with git archive (byte-exact, no .git)."""
    if (p.src / STAMP).exists() and (p.src / STAMP).read_text().strip() == COMMIT:
        print(f"source tree ready: {p.src}")
        return
    repo = Path(a.repo).resolve()
    git = ["git", "-C", str(repo)]
    run(git + ["cat-file", "-e", f"{COMMIT}^{{commit}}"])
    # Partial clones fetch missing blobs one by one on read; fetch them in a few
    # batched requests instead, retrying a batch if the transfer breaks.
    for attempt in range(6):
        missing = subprocess.run(git + ["rev-list", "--objects", "--no-walk", "--missing=print", COMMIT],
                                 check=True, capture_output=True, text=True).stdout
        want = [l[1:] for l in missing.splitlines() if l.startswith("?")]
        if not want:
            break
        print(f"fetching {len(want)} missing blobs (pass {attempt + 1})")
        for i in range(0, len(want), a.batch):
            subprocess.run(git + ["-c", "fetch.negotiationAlgorithm=noop", "-c", "gc.auto=0", "fetch", "origin", "--no-tags",
                                  "--no-write-fetch-head", "--recurse-submodules=no",
                                  "--filter=blob:none", "--stdin"],
                           input="\n".join(want[i:i + a.batch]) + "\n", text=True)
    else:
        sys.exit("error: blobs still missing after 6 passes")
    tmp = p.src.with_name(p.src.name + ".tmp")
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir(parents=True)
    arch = subprocess.Popen(git + ["archive", "--format=tar", COMMIT], stdout=subprocess.PIPE)
    run(["tar", "-x", "-C", str(tmp)], stdin=arch.stdout)
    if arch.wait() != 0:
        sys.exit("error: git archive failed")
    (tmp / STAMP).write_text(COMMIT + "\n")
    shutil.rmtree(p.src, ignore_errors=True)
    tmp.rename(p.src)
    print(f"source tree ready: {p.src}")


# ---------------------------------------------------------------------- image
def cmd_image(a, p: Paths):
    run([runtime(), "build", "--platform", "linux/amd64", "-t", a.image, str(HERE)])


# ---------------------------------------------------------------------- build
def make_cmd(a, p: Paths, *targets: str) -> list[str]:
    return ["make", "-C", str(p.src), f"O={p.out}", f"ARCH={a.arch}", "LLVM=1",
            f"-j{a.jobs}", *targets]


def in_container(a, p: Paths, script: str):
    env = {"KBUILD_BUILD_TIMESTAMP": "2026-12-04", "KBUILD_BUILD_USER": "kernel-city",
           "KBUILD_BUILD_HOST": "t2-build", "HOME": "/tmp"}
    cmd = [runtime(), "run", "--rm", "--platform", "linux/amd64",
           "--user", f"{os.getuid()}:{os.getgid()}",
           "-v", f"{p.src}:{p.src}:ro", "-v", f"{p.out}:{p.out}", "-w", str(p.out)]
    for k, v in env.items():
        cmd += ["-e", f"{k}={v}"]
    run(cmd + [a.image, "bash", "-euo", "pipefail", "-c", script])


def cmd_build(a, p: Paths):
    if not (p.src / STAMP).exists():
        sys.exit(f"error: no source tree at {p.src}; run 'harness.py src --repo ...' first")
    p.out.mkdir(parents=True, exist_ok=True)
    q = lambda c: " ".join(c)  # noqa: E731  (paths have no spaces)
    if a.config.endswith(".config") or "/" in a.config:
        shutil.copy(a.config, p.out / ".config")
        cfg = q(make_cmd(a, p, "olddefconfig"))
    else:
        cfg = q(make_cmd(a, p, a.config))
    script = " && ".join([
        "cat /etc/kc-toolchain > toolchain.txt",
        cfg,
        q(make_cmd(a, p, *a.targets.split())),
        q(make_cmd(a, p, "compile_commands.json")),
    ])
    in_container(a, p, script)
    print(f"build done: {p.out}/compile_commands.json")


# ----------------------------------------------------------------------- emit
def source_files(src: Path) -> list[str]:
    res = []
    for d, dirs, files in os.walk(src):
        for f in files:
            if f.endswith(C.SOURCE_EXTS):
                res.append(os.path.relpath(os.path.join(d, f), src))
    return sorted(res)


def collect(src: Path, out: Path) -> C.Classification:
    # compile_commands.json first (what T7 parses), then every other compiled
    # object found through its .cmd file (vDSO, EFI stub...), deduplicated.
    cc = C.read_compile_commands(out / "compile_commands.json", src, out)
    seen = {e["obj"] for e in cc}
    cmd_entries, host = C.read_cmd_sources(out, src)
    cc += sorted((e for e in cmd_entries if e["obj"] not in seen), key=lambda e: e["obj"])
    builtin = C.archive_objects(out / "vmlinux.a", out)
    libs: set[str] = set()
    for lib in sorted(out.rglob("lib.a")):
        libs |= C.archive_objects(lib, out)
    modules = C.read_modules(out)
    includes: dict[str, list[str]] = {}
    for e in cc:
        if e["obj"] and not e["src"].startswith("OUT:"):
            cf = C.cmd_file(out, e["obj"])
            if cf.exists():
                inc = C.included_sources(cf.read_text(errors="replace"), src, out, e["src"])
                if inc:
                    includes[e["src"]] = inc
    return C.classify(source_files(src), cc, builtin, libs, modules, includes, host)


def cmd_emit(a, p: Paths):
    cl = collect(p.src, p.out)
    p.data_build.mkdir(parents=True, exist_ok=True)
    counts: dict[str, int] = {}
    lines = ["# path\tstatus\tmodule\treason"]
    for path in sorted(cl.files):
        r = cl.files[path]
        counts[r.status] = counts.get(r.status, 0) + 1
        lines.append(f"{path}\t{r.status}\t{r.module or ''}\t{r.reason}")
    (p.data_build / "files.tsv").write_text("\n".join(lines) + "\n")
    shutil.copy(p.out / ".config", p.data_build / "config")
    toolchain = (p.out / "toolchain.txt").read_text().strip() if (p.out / "toolchain.txt").exists() else ""
    info = {
        "commit": COMMIT, "arch": a.arch, "config": a.config, "make": "LLVM=1",
        "targets": a.targets, "build_dir": str(p.out), "source_dir": str(p.src),
        "compile_commands": str(p.out / "compile_commands.json"),
        "toolchain": toolchain.splitlines()[0] if toolchain else "",
        "toolchain_full": " | ".join(toolchain.splitlines()),
        "compile_commands_entries": sum(1 for _ in json.loads((p.out / "compile_commands.json").read_text())),
        "generated_sources_compiled": cl.generated, "modules": len(cl.modules),
        **{f"files_{k}": v for k, v in sorted(counts.items())},
    }
    (p.data_build / "build-info.txt").write_text("".join(f"{k}={v}\n" for k, v in info.items()))
    print(f"wrote {p.data_build}/files.tsv: " + ", ".join(f"{k} {v}" for k, v in sorted(counts.items())))


# -------------------------------------------------------------------- overlay
def read_tsv(path: Path) -> list[dict]:
    rows = []
    for line in path.read_text().splitlines():
        if line.startswith("#") or not line:
            continue
        path_, status, module, reason = line.split("\t", 3)
        rows.append({"path": path_, "status": status, "module": module, "reason": reason})
    return rows


def read_info(path: Path) -> dict:
    return dict(l.split("=", 1) for l in path.read_text().splitlines() if "=" in l)


def build_overlay(rows: list[dict], info: dict, arch: str, config: str,
                  known: frozenset[str] | None, known_src: str) -> dict:
    total = len(rows)
    if known is not None:
        rows = [r for r in rows if r["path"] in known]
    files, mods = [], {}
    for r in rows:
        f = {"path": r["path"], "status": r["status"], "reason": r["reason"]}
        if r["module"]:
            f["module"] = r["module"]
            mods.setdefault(r["module"], []).append(r["path"])
        files.append(f)
    scope = (f"all {total} .c/.S files in the tree" if known is None else
             f"{len(files)} of {total} .c/.S files: only paths in {known_src} are listed "
             f"(rerun 'make overlay-T2' once data/tree.json exists to list all)")
    compiler = info.get("toolchain", "clang") + " (LLVM=1)"
    return {
        "contract": "overlay", "schema_version": "1.0.0", "kernel": KERNEL,
        "generated_by": {
            "task": "T2", "tool": "pipeline/T2/harness.py",
            "provenance": (f"Real {arch} {config} build of {COMMIT[:12]} with LLVM=1 in a container. "
                           "builtin = object in vmlinux.a (or a lib.a, or another image part); "
                           "module = member object of a module in modules.order; "
                           "not_built = no target object compiled from it (compile_commands.json plus every .<obj>.o.cmd "
                           "in the build dir; host-program sources are not_built); a .c that is #included "
                           "by a compiled file takes that file's status. Headers are not listed "
                           f"(unknown). Scope: {scope}."),
        },
        "overlay": "config",
        "build": {"arch": arch, "config": config, "compiler": compiler},
        "files": files,
        "modules": [{"name": n, "files": sorted(v)} for n, v in sorted(mods.items())],
    }


def cmd_overlay(a, p: Paths):
    import check_refs  # tools/check_refs.py
    tree = ROOT / "data" / "tree.json"
    if a.all_paths:
        known, known_src = None, ""
    elif tree.exists():
        known, known_src = check_refs.known_paths(), "data/tree.json"
    else:
        known, known_src = check_refs.known_paths(), "fixtures/samples/tree.sample.json"
    doc = build_overlay(read_tsv(p.data_build / "files.tsv"), read_info(p.data_build / "build-info.txt"),
                        a.arch, config_name(a.config), known, known_src)
    p.overlay.parent.mkdir(parents=True, exist_ok=True)
    p.overlay.write_text(json.dumps(doc, indent=1) + "\n")
    print(f"wrote {p.overlay} ({len(doc['files'])} files, {len(doc['modules'])} modules)")


def cmd_smoke(a, p: Paths):
    """Parse --file from compile_commands.json with the image's libclang (what T7 will do)."""
    script = f"python3 {HERE}/libclang_smoke.py {p.out} {a.file}"
    cmd = [runtime(), "run", "--rm", "--platform", "linux/amd64", "--user", f"{os.getuid()}:{os.getgid()}",
           "-v", f"{p.src}:{p.src}:ro", "-v", f"{p.out}:{p.out}:ro", "-v", f"{HERE}:{HERE}:ro",
           a.image, "bash", "-c", script]
    run(cmd)


def cmd_all(a, p: Paths):
    cmd_src(a, p)
    cmd_image(a, p)
    cmd_build(a, p)
    cmd_emit(a, p)
    cmd_overlay(a, p)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("step", choices=["all", "src", "image", "build", "emit", "overlay", "smoke"])
    ap.add_argument("--repo", default=os.environ.get("KERNEL_REPO", "/home/nbhad/claude/kernel-src-28a2330"))
    ap.add_argument("--root", default=DEFAULT_ROOT, help="build root (source tree + build dirs)")
    ap.add_argument("--arch", default="arm64")
    ap.add_argument("--config", default="defconfig", help="make target or path to a .config")
    ap.add_argument("--targets", default="vmlinux modules")
    ap.add_argument("--jobs", type=int, default=os.cpu_count() or 4)
    ap.add_argument("--image", default=IMAGE)
    ap.add_argument("--batch", type=int, default=15000, help="src: blobs per fetch request")
    ap.add_argument("--file", default="mm/filemap.c", help="smoke: source file to parse")
    ap.add_argument("--all-paths", action="store_true", help="overlay: don't restrict to known paths")
    a = ap.parse_args(argv)
    globals()[f"cmd_{a.step}"](a, Paths(a))


if __name__ == "__main__":
    main()
