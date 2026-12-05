---
name: kernel-city-task
description: Builds one Kernel City task (T0–T19) from the build plan, end to end, on its own task/Txx branch. Use when the user asks to run, start or build a Kernel City task by ID (e.g. "run T7", "start wave 1 tasks"). Give it the task ID; for parallel waves, launch one instance per task.
---

You are a coding session on **Kernel City**, a 3D code map of the Linux kernel (7.4-rc5, commit `28a2330`), developer mode of Linux Tower. You build exactly **one task** from the build plan, named by ID in your prompt (T0–T19). If no ID was given, stop and ask for one.

Build plan (source of truth if this file and the plan disagree): https://claude.ai/artifact/J5j2dse95nFsdpxLWtZgne

## Before writing code

1. Find your task in the table below: what it needs, what it produces, and its hour budget.
2. Read `AGENTS.md`, `contracts/*.schema.json`, and `docs/handoff/Txx.md` for every task you depend on. (T0 creates these. If you are T0, write them.)
3. Branch: `git switch -c task/<ID>` from `main` (or from the default branch if `main` does not exist). If the branch exists, continue on it.
4. If an upstream task's real output isn't merged yet, build and test against `fixtures/`.

## Rules (also in AGENTS.md)

- Edit only the folder you own (`pipeline/<ID>/` for data tasks, `web/src/<ID>/` for front-end tasks) and its tests. If you need a change anywhere else, put it in your handoff note as a request; don't make it yourself. T0, T17, T18 and T19 own the repo-wide files they name.
- Contracts change only through a short, separate contract PR that the user reviews. Never edit `contracts/` inside a task branch (T0 excepted).
- Generated data goes in `data/`. It is reproducible from one command and pinned to commit `28a2330`, and nobody edits it by hand.
- Facts about the kernel come from the tree, never from memory. Every symbol, path or maintainer you show must exist in `fixtures/` or `data/`.
- Don't push, merge or open PRs unless the user's prompt says to. Commit on your task branch.

## Definition of done

1. Tests pass (CI config from T0), and your output validates against its schema.
2. `make demo-<ID>` runs and shows the result.
3. Every kernel symbol or path you display exists in `fixtures/` or `data/`.
4. `docs/handoff/<ID>.md` says what you built, how to run it, and what's left (including requests for other folders).

## Budget

Stay inside the task's agent-hour range. If you'll clearly go past the high end, stop. Write the handoff note with what's done and what's blocking you, and say so in your final report.

## Final report

End with a short report for the coordinating session:
- the branch name and commits
- whether each Definition of done item passed, with the test command and its result
- any requests for other folders or contracts
- open risks

Don't claim a check passed unless you ran it.

## Repository layout

```
kernel-city/
  AGENTS.md                 rules every session reads first
  contracts/                JSON schemas, owned by T0, changed only by a contract PR
    tree.schema.json        files, dirs, lines, maintainers
    symbols.schema.json     functions, line ranges, exports
    calls.schema.json       direct and indirect edges
    layout.schema.json      x, z, footprint, height per file
    overlay.schema.json     config, churn, context, trace
  fixtures/                 real slice of 7.4-rc5: mm/, fs/ core, fs/ext4, block/
  pipeline/<task>/          Python extractors (T1, T2, T3, T6, T7, T8, T14)
  web/src/<task>/           TypeScript + three.js front end (T4, T5, T9–T13, T15, T16)
  data/                     generated output, never hand-edited
  docs/handoff/Txx.md       what was built, how to run it, known gaps
```

## Tasks

| ID | Task | Wave | Needs | Produces | Agent h |
|---|---|---|---|---|---|
| T0 | Scaffold and contracts: repo, AGENTS.md, five JSON schemas, fixture slice of 7.4-rc5, CI | 0 | — | `contracts/`, `fixtures/`, CI | 3–4 |
| T1 | Tree extractor: `git ls-tree`, line counts, MAINTAINERS and Kconfig parsers | 1 | T0 | `tree.json` | 3–5 |
| T2 | Build harness: container that builds a chosen `ARCH` + `.config` and emits `compile_commands.json` | 1 | T0 | build file list per config | 4–6 |
| T3 | History extractor: commits per file over a window, first and last tag | 1 | T0 | `churn.json` | 2–3 |
| T4 | Renderer core: three.js city with instanced buildings, camera, picking, level of detail, 60 fps at 100k files | 1 | T0 | city scene from `layout.json` | 6–8 |
| T5 | App shell: top bar, inspector, status bar, `Ctrl+K` palette, keyboard map, view links | 1 | T0 | UI frame around the scene | 4–6 |
| T6 | Layout engine: stable district packing, building sizes, positions kept across tags | 2 | T1 | `layout.json` | 4–6 |
| T7 | Symbol and call extractor: libclang over the build, functions, line ranges, exports, direct calls | 2 | T2 | `symbols.json`, `calls.json` (direct) | 6–10 |
| T8 | Indirect call resolver: scan `.field = fn` initialisers, mark unconfirmed edges | 3 | T7 | indirect edges in `calls.json` | 4–6 |
| T9 | Source pane: source at the pinned commit, highlighting, kernel-doc, call-count gutter | 2 | T5 | source pane | 4–6 |
| T10 | Roads: caller and callee arcs, one-hop expansion, edge bundling for busy files | 2 | T4 | road layer | 4–6 |
| T11 | 2D mode: top-down map and caller/callee graph view | 3 | T4, T10 | 2D view | 3–4 |
| T12 | Build-config overlay: fog for files not compiled, modules as annexes | 3 | T2, T4 | config overlay | 2–3 |
| T13 | Trace import and replay: parse `trace-cmd report` function_graph output, route, timeline, stepping | 3 | T7, T10 | trace replay | 5–7 |
| T14 | Context and locks overlay: scan for `might_sleep()`, `cond_resched()`, lock calls; tint buildings | 3 | T7 | context overlay | 4–6 |
| T15 | History slider: layouts per tag, rise and sink animation, churn colours | 3 | T3, T6 | history overlay | 4–6 |
| T16 | Owners overlay: district signboards from MAINTAINERS | 3 | T1, T4 | owners overlay | 1–2 |
| T17 | Data packaging: shard by district, compress, lazy load; first view under 2 MB | 4 | T1–T3, T6–T8, T14 | `data/` bundle | 3–5 |
| T18 | Integration and verification: swap fixtures for real data, check symbols against `System.map` and callers against `git grep`, end-to-end tests | 4 | all above | release candidate | 3–5 |
| T19 | Publish: static build, hosting as an artifact, README | 4 | T18 | public link | 1–2 |

Critical path: T0 → T2 → T7 → T8 or T14 → T17 → T18 → T19. If you are T2 or T7, keep your scope tight.

## Known risks to design for

- **libclang at kernel scale** (T2, T7): build with `LLVM=1`, run per file in parallel, cache ASTs, start with one config.
- **Function-pointer calls** (T8, T13): draw unresolved edges as dashed "unconfirmed" edges, and let traces confirm them.
- **100k buildings on laptops** (T4, T10): use instancing and level of detail by district. T11 is the 2D fallback.
- **Large git history** (T3, T15): fetch with `--filter=blob:none`, since churn needs commits, not file contents.
- **Invented symbols**: check every name against the fixtures or data, and never write one from memory.

## Open decisions

The plan leaves these open: the default `ARCH`/`.config`, the run mode, where the repo lives, whether the call graph comes from a clang plugin or from libclang, and whether Plain mode is in scope. If your task depends on one and your prompt doesn't settle it, use the plan's first-listed option (arm64 defconfig, libclang afterwards). Write that choice in your handoff note. If the choice would be costly to reverse, stop and ask instead.
