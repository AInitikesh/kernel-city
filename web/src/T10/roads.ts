// Pure: which roads to draw for a selection. A road is every call edge between
// one caller file and one callee file with the same kind and confidence,
// collapsed into one arc. No three.js here, so it is unit-tested in node.
//
// Focus = the selected function, every function in the selected file, or every
// function under the selected directory. Hop 1 = the focus's direct callees
// ("out") and callers ("in"). Each expansion adds one more hop outward on both
// sides (callees of callees, callers of callers), up to MAX_HOPS.

import type { CallEdge, SymbolId } from "../shared/contracts";

export const MAX_HOPS = 3;

/** What roads needs from the data. T5's DataIndex satisfies it. */
export interface CallSource {
  symbol(id: SymbolId): { file: string } | undefined;
  callers(id: SymbolId): readonly CallEdge[];
  callees(id: SymbolId): readonly CallEdge[];
  symbolsInFile(path: string): readonly { id: SymbolId }[];
  allSymbols(): readonly { id: SymbolId; file: string }[];
}

export type Focus =
  | { kind: "symbol"; id: SymbolId }
  | { kind: "file"; path: string }
  | { kind: "dir"; path: string };

export type Direction = "out" | "in";

export interface Road {
  /** File of the callers (arc start). */
  from: string;
  /** File of the callees (arc end). */
  to: string;
  kind: CallEdge["kind"];
  confidence: CallEdge["confidence"];
  /** Relative to the focus: "out" = the focus side calls, "in" = calls into the focus side. */
  dir: Direction;
  /** Smallest hop at which any of its edges was reached (1 = touches the focus). */
  hop: number;
  /** Number of edges collapsed into this road. */
  edges: number;
  /** Sum of edge.count (call sites). */
  calls: number;
  /** A few of the edges, for tooltips and tests. */
  sample: CallEdge[];
}

export interface RoadSet {
  focus: Focus;
  hops: number;
  roads: Road[];
  /** Edges whose callee is null (not in symbols.json): counted, not drawn. */
  unresolved: number;
  /** Total distinct edges reached. */
  edgeCount: number;
}

const SAMPLE = 4;

/** Symbol ids that make up the focus. */
export function focusSymbols(data: CallSource, focus: Focus): SymbolId[] {
  if (focus.kind === "symbol") return data.symbol(focus.id) ? [focus.id] : [];
  if (focus.kind === "file") return data.symbolsInFile(focus.path).map((s) => s.id);
  const prefix = focus.path === "" ? "" : focus.path + "/";
  return data.allSymbols().filter((s) => s.file.startsWith(prefix)).map((s) => s.id);
}

/** File of a symbol id: from the data, else the part before ':' (ids are `<path>:<name>`). */
export function fileOf(data: CallSource, id: SymbolId): string {
  return data.symbol(id)?.file ?? id.slice(0, id.lastIndexOf(":"));
}

/** Breadth-first walk from the focus, `hops` steps out along callees and in along callers. */
export function collectRoads(data: CallSource, focus: Focus, hops = 1): RoadSet {
  const h = Math.max(1, Math.min(MAX_HOPS, Math.floor(hops)));
  const start = focusSymbols(data, focus);
  const seenEdge = new Set<CallEdge>();
  const reached: { e: CallEdge; dir: Direction; hop: number }[] = [];
  let unresolved = 0;

  for (const dir of ["out", "in"] as const) {
    const visited = new Set<SymbolId>(start);
    let frontier = start;
    for (let hop = 1; hop <= h && frontier.length; hop++) {
      const next: SymbolId[] = [];
      for (const s of frontier) {
        const list = dir === "out" ? data.callees(s) : data.callers(s);
        for (const e of list) {
          if (seenEdge.has(e)) continue;
          seenEdge.add(e);
          if (e.callee === null) { unresolved++; continue; }
          reached.push({ e, dir, hop });
          const other = dir === "out" ? e.callee : e.caller;
          if (!visited.has(other)) { visited.add(other); next.push(other); }
        }
      }
      frontier = next;
    }
  }

  const byKey = new Map<string, Road>();
  for (const { e, dir, hop } of reached) {
    const from = fileOf(data, e.caller);
    const to = fileOf(data, e.callee!);
    const key = `${from}\u0000${to}\u0000${e.kind}\u0000${e.confidence}\u0000${dir}`;
    let r = byKey.get(key);
    if (!r) {
      r = { from, to, kind: e.kind, confidence: e.confidence, dir, hop, edges: 0, calls: 0, sample: [] };
      byKey.set(key, r);
    }
    r.edges++;
    r.calls += e.count ?? 1;
    r.hop = Math.min(r.hop, hop);
    if (r.sample.length < SAMPLE) r.sample.push(e);
  }
  const roads = [...byKey.values()].sort(
    (a, b) => a.hop - b.hop || b.calls - a.calls || cmp(a.from, b.from) || cmp(a.to, b.to) || cmp(a.dir, b.dir) || cmp(a.kind, b.kind),
  );
  return { focus, hops: h, roads, unresolved, edgeCount: seenEdge.size };
}

/** Number of distinct roads touching each file (as either end). Same-file loops count once. */
export function roadDegree(roads: readonly Road[]): Map<string, number> {
  const deg = new Map<string, number>();
  for (const r of roads) {
    deg.set(r.from, (deg.get(r.from) ?? 0) + 1);
    if (r.to !== r.from) deg.set(r.to, (deg.get(r.to) ?? 0) + 1);
  }
  return deg;
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
