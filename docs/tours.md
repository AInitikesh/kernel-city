# How to write a tour

A tour is one JSON file in `web/src/T24/tours/<id>.json`, checked against
[`web/src/T24/tour.schema.json`](../web/src/T24/tour.schema.json). The app finds it
automatically (each tour is its own lazily loaded chunk). The text is what people will
trust, so every claim must come from the data or the source at the pinned commit
(AGENTS.md rule 5). `make check-T24` enforces most of that.

## Shape

```json
{
  "$schema": "../tour.schema.json",
  "tour": 1,
  "id": "my-tour",
  "title": "Short title",
  "summary": "One or two sentences for the list.",
  "level": "intro | intermediate | advanced",
  "requires": "data | fixtures",
  "minutes": 5,
  "steps": [
    {
      "title": "vfs_read(): checks, then the file's own read",
      "evidence": "static | observed | both",
      "text": ["1-4 short paragraphs. `code`, **bold**, *emphasis* only."],
      "anchors": { "select": { "sym": "fs/read_write.c:vfs_read" }, "view": "graph", "hops": 1, "pane": "source",
                   "edges": [{ "caller": "...", "callee": "...", "kind": "direct", "confidence": "confirmed" }] },
      "look": ["Optional hints: what to look for on screen."],
      "facts": [{ "kind": "initcall_level_count", "level": "6", "value": 1163 }]
    }
  ]
}
```

`requires: "fixtures"` means every id is also in `fixtures/` (the tour is listed in
`?fixtures=1` and checked in CI without `data/`). `"data"` tours need `data/`.

## Anchors: what the step shows

| Anchor | Effect | Checked |
|---|---|---|
| `select` `{sym | file | dir}` | selects it (loads its shard first) | the symbol / path exists |
| `view` + `hops` | city, map or graph; graph hops 1-3 | hops only with graph |
| `focus` | default true: fly the camera / fit the graph | |
| `overlays` | turned on for this step, on top of the user's own; restored on exit | ids from the schema |
| `pane` | `source` or `drivers`; omitted = the user's pane | |
| `trace` `{trace, event, fn}` | T13 replay: that trace (pack overlay name, e.g. `trace-boot-qemu-virt`), seeked to the event index | event `event` is a call of `fn`; needs `overlays: ["trace"]` |
| `initcall` `{order, function, level}` | marks the row in T21's list | order, function and level match `initcalls.json`; needs the `initcalls` overlay |
| `driver` | opens it in T22's Drivers pane | the driver id exists; needs `pane: "drivers"` |
| `dt_node` `{tree, path, compatible}` | shown in the card | node exists, has that compatible, and is matched by `driver` |
| `edges` | listed in the card, solid or dashed | each edge exists with the kind / confidence / source claimed; `absent: true` claims there is none; `observed: true` requires `confirmed_by: trace:...` |

## Rules `make check-T24` enforces

- **Code spans.** `` `name()` `` must be a function in the data. A span with a `/` must be a
  path in the tree. Any other span must be a symbol name, a known initcall macro, driver,
  bus or compatible string, or be spelled (whitespace-insensitive) in the source of a file the
  step anchors (selected symbol or file, edge ends, driver, initcall). So quote code exactly as
  it is written, and anchor the file it is in.
- **Numbers.** Every number of two or more digits outside code spans must equal a fact value, an
  anchor number (trace event, initcall order and position) or a line of an anchored symbol or
  edge. Add a `facts` entry for each count you cite; the validator recomputes it.
- **Evidence.** `observed`/`both` needs a captured (not synthetic) trace anchor or an edge
  claimed `observed`. A synthetic trace anchor needs the word SYNTHETIC in the text.
- **No timings.** Trace durations are inflated by QEMU emulation and tracing; anything like
  `15 ms` is rejected.

Fact kinds: `initcalls_total`, `initcall_level_count`, `initcall_level_sync`,
`initcall_macro_count`, `initcall` (function, order, level, position, macro), `trace_events`,
`trace_calls` (calls of `fn` in a trace), `confirmed_edges` (optionally per `source`), `callers`
(distinct callers of a symbol), `drivers_total`, `drivers_registered_by`, `dt_nodes_matched`,
`symbol_line`, `runner_line`.

## What the validator cannot check

Prose about behaviour. Describe what a function does from its code or kernel-doc (open it in
the source pane), keep it short, and say "the trace shows" only for what the trace shows. When
the static graph and the trace disagree (an inlined function, a callback argument), say so: it
is usually the most instructive part of the step.

## Workflow

```sh
python3 pipeline/T24/check_tours.py            # fixture tours, plus all tours if data/ is present
make demo-T24                                  # serve; open #tour=<id>&step=1
make walk-T24                                  # every tour end to end, phone + desktop, both themes
```

To find trace event indices, load the trace JSON (`data/trace-*.json`) and search
`events[i].name`; to find edges, look them up in `data/calls.json` (or the inspector).
