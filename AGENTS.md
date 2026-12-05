# AGENTS.md — rules for every Kernel City session

Kernel City is a 3D code map of the Linux kernel **7.4-rc5 at commit
`28a23309c8e40d651faf4cc3cc9b71458a11b987`** (`v7.4-rc5-539-g28a23309c8e4`,
torvalds/linux master on 2026-12-04). It is the developer mode of Linux Tower.
Every session builds **one task** (T0–T19) from the build plan:
https://claude.ai/artifact/J5j2dse95nFsdpxLWtZgne (the plan wins if it and this file disagree).

Read this file, `contracts/*.schema.json`, and `docs/handoff/Txx.md` for every
task you depend on before writing code.

## Rules

1. **Own one folder.** Edit only your folder and its tests:
   `pipeline/<ID>/` for data tasks (T1, T2, T3, T6, T7, T8, T14),
   `web/src/<ID>/` for front-end tasks (T4, T5, T9–T13, T15, T16).
   Anything you need changed elsewhere goes in your handoff note as a request.
   Repo-wide files are owned by T0 (scaffold, `contracts/`, `fixtures/`, `tools/`,
   `Makefile`, CI, `web/` root config, `web/src/shared/`), T17 (`data/` packaging),
   T18 (integration fixes anywhere) and T19 (README, publishing).
2. **Contracts change only through a contract PR.** A short, separate PR that
   touches only `contracts/` (and the matching samples), reviewed by the user,
   merged between waves. Never edit `contracts/` inside a task branch.
   Additive changes bump the minor `schema_version`; breaking ones bump the major.
3. **Fixtures first.** Build and test against `fixtures/` so you can start before
   upstream tasks finish. Real data replaces fixtures at integration (T18).
4. **Generated data is reproducible.** It goes in `data/`, comes from one command
   per task, is pinned to commit `28a2330`, and is never edited by hand. Only the
   small front-end overlays in `data/overlay/*.json` are committed; everything else
   in `data/` is gitignored and rebuilt with the task's `make` target.
5. **Facts come from the tree, never from memory.** Every symbol, path or
   maintainer you display must exist in `fixtures/` or `data/`.
   `python3 tools/check_refs.py <your output>` checks this.
6. **Git.** Work on `task/<ID>` branched from the default branch (`master` until
   `main` exists). Commit there. Don't push, merge or open PRs unless the user asks.

## Definition of done

1. Tests pass (`make ci`) and your output validates (`python3 tools/validate.py <file>`).
2. `make demo-<ID>` runs and shows the result.
3. Every kernel symbol or path you display exists in `fixtures/` or `data/`.
4. `docs/handoff/<ID>.md` says what you built, how to run it, what's left, and
   any requests for other folders or contracts.

## How the repo fits together

| Path | What | Owner |
|---|---|---|
| `contracts/*.schema.json` | JSON Schema (draft 2020-12) for tree, symbols, calls, layout, overlay | T0, contract PRs |
| `fixtures/src/` | verbatim files from the tree at the pinned commit | T0 |
| `fixtures/samples/*.json` | one valid sample per contract (four for overlay) | T0 |
| `fixtures/MAINTAINERS.slice` | verbatim MAINTAINERS sections covering the slice | T0 |
| `fixtures/manifest.json` | what was cut, blob ids, how to regenerate | T0 |
| `tools/validate.py` | schema validation for any document | T0 |
| `tools/check_refs.py` | path/symbol existence check (DoD 3) | T0 |
| `pipeline/<ID>/` | Python extractors; write to `data/` | each data task |
| `web/src/<ID>/` | TypeScript + three.js modules | each front-end task |
| `web/src/shared/contracts.ts` | TypeScript types mirroring the schemas | T0 |

Every document has top-level `"contract"` (which schema) and `"schema_version"`
(semver, major must match the schema). Symbol ids are `<path>:<name>`, with
`@<start_line>` appended for a repeated name in one file.

### Adding your demo and tests without touching shared files

The root `Makefile` includes `pipeline/*/task.mk` and `web/src/*/task.mk`.
Define your `demo-<ID>` (and optionally `test-<ID>`) target there:

```make
# pipeline/T1/task.mk
.PHONY: demo-T1
demo-T1:
	python3 pipeline/T1/extract_tree.py --repo $(KERNEL_REPO) --out data/tree.json
	python3 tools/validate.py data/tree.json
```

`make test` runs `pytest` over `tests/` and `pipeline/` (put Python tests in
`pipeline/<ID>/tests/test_*.py`) and, if `web/node_modules` exists, `npm test`
in `web/` (vitest picks up `web/src/<ID>/**/*.test.ts`).

## Defaults for open decisions

Until the user decides otherwise: **ARCH=arm64, `defconfig`, built with `LLVM=1`;
call graph from libclang run after the build.** Note in your handoff note any
choice you make that would be costly to reverse.

## Getting the kernel tree

```sh
pipeline/T0/fetch_kernel.sh ~/src/linux-kc    # shallow fetch of 28a2330 + tags v7.4-rc4/rc5
export KERNEL_REPO=~/src/linux-kc
```

Read files at the pinned commit with `git -C $KERNEL_REPO show 28a2330:<path>`
rather than from a working tree, so output stays pinned.
