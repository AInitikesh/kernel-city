// Guided walkthroughs (T24): the tour document. The JSON Schema is
// web/src/T24/tour.schema.json; pipeline/T24/check_tours.py checks every anchor
// and fact against the real data (make check-T24). See docs/tours.md.

/** A claimed call edge. `absent: true` claims the static graph has NO such edge. */
export interface EdgeClaim {
  caller: string;
  callee: string;
  kind?: "direct" | "indirect" | "initcall";
  confidence?: "confirmed" | "unconfirmed";
  /** calls.json edge.source (libclang, initializer-scan, driver-model, objdump, linker-section). */
  source?: string;
  /** The static call graph has no edge between the two (e.g. a function passed as an argument). */
  absent?: boolean;
  /** Confirmed by the boot trace (edge.confirmed_by "trace:..."). */
  observed?: boolean;
  /** Short label shown in the step card. */
  note?: string;
}

/** What one step makes the app show. Every id is checked by make check-T24. */
export interface Anchors {
  /** Select one thing: a symbol id, a file path or a directory path. */
  select?: { sym?: string; file?: string; dir?: string };
  view?: "city" | "map" | "graph";
  /** Call graph hops (1-3), with view "graph". */
  hops?: number;
  /** Fly the camera / fit the graph to the selection (default true). */
  focus?: boolean;
  /** Overlays to turn on for this step (ids as in view links: initcalls, trace, roads...). */
  overlays?: string[];
  /** Pane to open ("source", "drivers"); omitted = the pane the user had before the tour. */
  pane?: string;
  /** Seek T13's trace replay: the trace (pack overlay name or bundled file) and the event index. */
  trace?: { trace: string; event: number; fn: string };
  /** Mark a row of T21's initcall list. */
  initcall?: { order: number; function: string; level: string };
  /** Open a driver in T22's Drivers pane (driver id). */
  driver?: string;
  /** A device tree node T22 matched (shown in the card). */
  dt_node?: { tree: string; path: string; compatible: string };
  /** Edges this step talks about (shown in the card, solid or dashed as in the data). */
  edges?: EdgeClaim[];
}

/** A number or fact the text cites, checked against the data. */
export type Fact =
  | { kind: "initcalls_total"; value: number }
  | { kind: "initcall_level_count"; level: string; value: number }
  | { kind: "initcall_level_sync"; level: string; value: number }
  | { kind: "initcall_macro_count"; macro: string; value: number }
  | { kind: "initcall"; function: string; order: number; level: string; position: number; macro?: string }
  | { kind: "trace_events"; trace: string; value: number }
  | { kind: "trace_calls"; trace: string; fn: string; value: number }
  | { kind: "confirmed_edges"; value: number; source?: string }
  | { kind: "callers"; symbol: string; value: number }
  | { kind: "drivers_total"; value: number }
  | { kind: "drivers_registered_by"; how: string; value: number }
  | { kind: "dt_nodes_matched"; tree: string; driver: string; value: number }
  | { kind: "symbol_line"; symbol: string; value: number }
  | { kind: "runner_line"; symbol: string; value: number };

export interface Step {
  title: string;
  /** 1-4 short paragraphs, Markdown subset: `code`, **bold**, *emphasis*. */
  text: string[];
  anchors: Anchors;
  /** Where the step's claims come from: static analysis, the QEMU boot trace, or both. */
  evidence?: "static" | "observed" | "both";
  /** "Look for" hints. */
  look?: string[];
  facts?: Fact[];
}

export interface Tour {
  tour: 1;
  id: string;
  title: string;
  summary: string;
  level: "intro" | "intermediate" | "advanced";
  /** "fixtures": every id is in fixtures/ too (shown in ?fixtures=1); "data": needs data/. */
  requires: "fixtures" | "data";
  /** Minutes, roughly. */
  minutes?: number;
  steps: Step[];
}

/** One line per tour for the list, without loading the steps' views. */
export interface TourInfo {
  id: string;
  title: string;
  summary: string;
  level: Tour["level"];
  requires: Tour["requires"];
  minutes?: number;
  steps: number;
}
