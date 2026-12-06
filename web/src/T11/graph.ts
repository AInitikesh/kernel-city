// Pure: the caller/callee graph for a focus, and its layered layout.
//
// Focus on a function: nodes are functions. The focus sits in column 0,
// callees of hop k in column +k, callers of hop k in column -k.
// Focus on a file or directory: nodes are files, built from T10's roads
// (collectRoads), with the focus files in column 0.
//
// The graph is capped (MAX_NODES, MAX_PER_COLUMN). Nearest hop and busiest
// nodes are kept first; the result says how many nodes and edges were left out.
import type { CallEdge, SymbolId } from "../shared/contracts";
import { collectRoads, fileOf, type CallSource, type Focus } from "../T10/roads";

export const MAX_NODES = 160;
export const MAX_PER_COLUMN = 48;
export const MAX_GRAPH_HOPS = 3;

/** What the graph needs from the data. T5's DataIndex satisfies it. */
export interface GraphSource extends CallSource {
  symbol(id: SymbolId): { file: string; name?: string; language?: string } | undefined;
}

export interface GNode {
  /** Symbol id (function level) or file path (file level). */
  id: string;
  kind: "function" | "file";
  label: string;
  file: string;
  /** Signed hop: <0 callers, 0 focus, >0 callees. */
  col: number;
  /** Call sites on edges touching this node (ranking). */
  weight: number;
  focus: boolean;
  /** Row within its column, set by layoutGraph. */
  row: number;
}

export interface GEdge {
  from: string;
  to: string;
  kind: CallEdge["kind"];
  confidence: CallEdge["confidence"];
  /** Number of call edges merged (file level) or 1. */
  edges: number;
  /** Call sites. */
  calls: number;
}

export interface Graph {
  focus: Focus;
  level: "function" | "file";
  hops: number;
  nodes: GNode[];
  edges: GEdge[];
  /** Before the cap. */
  totalNodes: number;
  totalEdges: number;
  omittedNodes: number;
  omittedEdges: number;
  /** Calls whose callee is not in symbols.json (not drawn). */
  unresolved: number;
  cap: { maxNodes: number; maxPerColumn: number };
}

export interface GraphOptions {
  maxNodes?: number;
  maxPerColumn?: number;
}

/** Function name for a symbol id: from the data, else parsed from `<path>:<name>[@line]`. */
export function nameOf(data: GraphSource, id: SymbolId): string {
  const n = data.symbol(id)?.name;
  if (n) return n;
  const s = id.slice(id.lastIndexOf(":") + 1);
  const at = s.indexOf("@");
  return at < 0 ? s : s.slice(0, at);
}

export function buildGraph(data: GraphSource, focus: Focus, hops = 1, o: GraphOptions = {}): Graph {
  const h = Math.max(1, Math.min(MAX_GRAPH_HOPS, Math.floor(hops)));
  const g = focus.kind === "symbol" ? functionGraph(data, focus.id, h) : fileGraph(data, focus, h);
  return cap({ ...g, focus, hops: h }, o.maxNodes ?? MAX_NODES, o.maxPerColumn ?? MAX_PER_COLUMN);
}

type Raw = Omit<Graph, "focus" | "hops" | "omittedNodes" | "omittedEdges" | "totalNodes" | "totalEdges" | "cap">;

function functionGraph(data: GraphSource, id: SymbolId, h: number): Raw {
  const nodes = new Map<string, GNode>();
  if (!data.symbol(id)) return { level: "function", nodes: [], edges: [], unresolved: 0 };
  const add = (sid: SymbolId, col: number): void => {
    const cur = nodes.get(sid);
    if (cur && Math.abs(cur.col) <= Math.abs(col)) return;
    if (cur) { cur.col = col; return; }
    // T23: assembly symbols (head.S and friends) are marked, so the boot path reads as such
    // The .S path also tells when the symbol's shard is not loaded yet.
    const file = fileOf(data, sid);
    const asm = data.symbol(sid)?.language === "asm" || file.endsWith(".S");
    const label = nameOf(data, sid) + (asm ? " [asm]" : "");
    nodes.set(sid, { id: sid, kind: "function", label, file, col, weight: 0, focus: col === 0, row: 0 });
  };
  add(id, 0);
  const seen = new Set<CallEdge>();
  const reached: CallEdge[] = [];
  let unresolved = 0;
  for (const dir of [1, -1] as const) {
    let frontier: SymbolId[] = [id];
    const visited = new Set<SymbolId>([id]);
    for (let hop = 1; hop <= h && frontier.length; hop++) {
      const next: SymbolId[] = [];
      for (const s of frontier) {
        for (const e of dir > 0 ? data.callees(s) : data.callers(s)) {
          if (e.callee === null) { if (!seen.has(e)) { seen.add(e); unresolved += e.count ?? 1; } continue; }
          if (!seen.has(e)) { seen.add(e); reached.push(e); }
          const other = dir > 0 ? e.callee : e.caller;
          if (visited.has(other)) continue;
          visited.add(other);
          add(other, dir * hop);
          next.push(other);
        }
      }
      frontier = next;
    }
  }
  // One edge per (caller, callee, kind, confidence).
  const byKey = new Map<string, GEdge>();
  for (const e of reached) {
    const key = `${e.caller}\u0000${e.callee}\u0000${e.kind}\u0000${e.confidence}`;
    let ge = byKey.get(key);
    if (!ge) byKey.set(key, (ge = { from: e.caller, to: e.callee!, kind: e.kind, confidence: e.confidence, edges: 0, calls: 0 }));
    ge.edges++;
    ge.calls += e.count ?? 1;
  }
  return { level: "function", nodes: [...nodes.values()], edges: [...byKey.values()], unresolved };
}

function fileGraph(data: GraphSource, focus: Focus, h: number): Raw {
  const set = collectRoads(data, focus, h);
  const prefix = focus.kind === "dir" ? (focus.path === "" ? "" : focus.path + "/") : null;
  const inFocus = (f: string) => (focus.kind === "file" ? f === focus.path : f.startsWith(prefix!));
  const nodes = new Map<string, GNode>();
  const add = (f: string, col: number): void => {
    if (inFocus(f)) col = 0;
    const cur = nodes.get(f);
    if (cur && Math.abs(cur.col) <= Math.abs(col)) return;
    if (cur) { cur.col = col; cur.focus = col === 0; return; }
    nodes.set(f, { id: f, kind: "file", label: f, file: f, col, weight: 0, focus: col === 0, row: 0 });
  };
  if (focus.kind === "file") add(focus.path, 0);
  for (const r of set.roads) {
    if (r.dir === "out") { add(r.from, r.hop - 1); add(r.to, r.hop); }
    else { add(r.to, -(r.hop - 1)); add(r.from, -r.hop); }
  }
  const byKey = new Map<string, GEdge>();
  for (const r of set.roads) {
    const key = `${r.from}\u0000${r.to}\u0000${r.kind}\u0000${r.confidence}`;
    let ge = byKey.get(key);
    if (!ge) byKey.set(key, (ge = { from: r.from, to: r.to, kind: r.kind, confidence: r.confidence, edges: 0, calls: 0 }));
    ge.edges += r.edges;
    ge.calls += r.calls;
  }
  return { level: "file", nodes: [...nodes.values()], edges: [...byKey.values()], unresolved: set.unresolved };
}

function cap(g: Omit<Graph, "omittedNodes" | "omittedEdges" | "totalNodes" | "totalEdges" | "cap">, maxNodes: number, maxPerCol: number): Graph {
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  for (const e of g.edges) {
    const a = byId.get(e.from), b = byId.get(e.to);
    if (a) a.weight += e.calls;
    if (b && b !== a) b.weight += e.calls;
  }
  const ranked = g.nodes.slice().sort(
    (a, b) => Number(b.focus) - Number(a.focus) || Math.abs(a.col) - Math.abs(b.col) || b.weight - a.weight || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  const perCol = new Map<number, number>();
  const kept: GNode[] = [];
  for (const n of ranked) {
    if (kept.length >= maxNodes) break;
    const c = perCol.get(n.col) ?? 0;
    if (c >= maxPerCol) continue;
    perCol.set(n.col, c + 1);
    kept.push(n);
  }
  const keep = new Set(kept.map((n) => n.id));
  const edges = g.edges.filter((e) => keep.has(e.from) && keep.has(e.to));
  return {
    ...g,
    nodes: kept,
    edges,
    totalNodes: g.nodes.length,
    totalEdges: g.edges.length,
    omittedNodes: g.nodes.length - kept.length,
    omittedEdges: g.edges.length - edges.length,
    cap: { maxNodes, maxPerColumn: maxPerCol },
  };
}

export interface GraphLayout {
  /** Node id -> centre (abstract units: 1 column = colGap, 1 row = rowGap). */
  pos: Map<string, { x: number; y: number }>;
  minCol: number;
  maxCol: number;
  width: number;
  height: number;
}

/**
 * Layered layout: columns by `col`; rows ordered by the barycentre of the
 * neighbours in the column nearer the focus (one sweep out on each side), so
 * edges cross less. Sets node.row.
 */
export function layoutGraph(g: Graph, colGap = 260, rowGap = 30): GraphLayout {
  const cols = new Map<number, GNode[]>();
  for (const n of g.nodes) {
    let a = cols.get(n.col);
    if (!a) cols.set(n.col, (a = []));
    a.push(n);
  }
  const nbrs = new Map<string, string[]>();
  for (const e of g.edges) {
    (nbrs.get(e.from) ?? nbrs.set(e.from, []).get(e.from)!).push(e.to);
    (nbrs.get(e.to) ?? nbrs.set(e.to, []).get(e.to)!).push(e.from);
  }
  const row = new Map<string, number>();
  const keys = [...cols.keys()];
  const minCol = keys.length ? Math.min(...keys) : 0, maxCol = keys.length ? Math.max(...keys) : 0;
  const centre0 = cols.get(0) ?? [];
  centre0.sort((a, b) => b.weight - a.weight || (a.label < b.label ? -1 : 1));
  centre0.forEach((n, i) => row.set(n.id, i - (centre0.length - 1) / 2));
  const sweep = (c: number) => {
    const list = cols.get(c);
    if (!list) return;
    const bary = new Map<string, number>();
    for (const n of list) {
      const rs = (nbrs.get(n.id) ?? []).map((m) => row.get(m)).filter((r): r is number => r !== undefined);
      bary.set(n.id, rs.length ? rs.reduce((s, r) => s + r, 0) / rs.length : Infinity);
    }
    list.sort((a, b) => bary.get(a.id)! - bary.get(b.id)! || b.weight - a.weight || (a.label < b.label ? -1 : 1));
    list.forEach((n, i) => row.set(n.id, i - (list.length - 1) / 2));
  };
  for (let c = 1; c <= maxCol; c++) sweep(c);
  for (let c = -1; c >= minCol; c--) sweep(c);
  const pos = new Map<string, { x: number; y: number }>();
  let maxRows = 1;
  for (const [c, list] of cols) {
    maxRows = Math.max(maxRows, list.length);
    for (const n of list) {
      n.row = row.get(n.id) ?? 0;
      pos.set(n.id, { x: c * colGap, y: n.row * rowGap });
    }
  }
  return { pos, minCol, maxCol, width: (maxCol - minCol + 1) * colGap, height: maxRows * rowGap };
}

/** One-line summary for the legend, including what the cap left out. */
export function graphSummary(g: Graph): string {
  const what = g.level === "function" ? "functions" : "files";
  let s = `${g.nodes.length} ${what}, ${g.edges.length} edges, ${g.hops} hop${g.hops > 1 ? "s" : ""}`;
  if (g.omittedNodes > 0) s += ` | ${g.omittedNodes} ${what} and ${g.omittedEdges} edges left out (cap ${g.cap.maxNodes}, ${g.cap.maxPerColumn} per column)`;
  if (g.unresolved > 0) s += ` | ${g.unresolved} unresolved calls not drawn`;
  return s;
}
