// Pure model of a function_graph trace overlay (overlay.schema.json, kind "trace"):
// steps, call stacks, timeline spans, the calls the trace observed matched
// against calls.json, and T10 roads for the route up to a step.
// No three.js or DOM here, so it is unit-tested in node.
//
// A step is one event (entry, leaf or exit). Each entry or leaf is a call from
// the enclosing frame of the same task (pid) to the event's function. Those
// observed calls are matched to call edges:
//   direct                 a direct edge caller -> callee exists
//   indirect-confirmed     an indirect edge exists and is already confirmed
//   indirect-unconfirmed   an indirect edge exists, unconfirmed (T8). A captured
//                          trace confirms it; a SYNTHETIC trace never does.
//   via-inline             no edge, but caller -> inline fn (-> inline fn) -> callee
//                          exists: function_graph does not see inlined frames
//   trace-only             both ends are symbols but no edge or inline path explains it
//   unresolved             an end is not a symbol in the loaded data

import type { CallEdge, SymbolId, TraceEvent, TraceOverlay } from "../shared/contracts";
import { isCompatible } from "../shared/contracts";
import type { Road } from "../T10/roads";

/** What the replay needs from the data. T5's DataIndex satisfies it. */
export interface EdgeSource {
  symbol(id: SymbolId): { file: string; name: string; inline?: boolean } | undefined;
  callees(id: SymbolId): readonly CallEdge[];
}

export type CallClass =
  | "direct"
  | "indirect-confirmed"
  | "indirect-unconfirmed"
  | "via-inline"
  | "trace-only"
  | "unresolved";

export const CLASS_LABEL: Record<CallClass, string> = {
  direct: "direct call edge",
  "indirect-confirmed": "indirect edge, already confirmed",
  "indirect-unconfirmed": "indirect edge, unconfirmed in calls.json",
  "via-inline": "through inlined function(s)",
  "trace-only": "not in calls.json",
  unresolved: "function not in the loaded symbols",
};

/** One observed call (an entry or leaf event with an enclosing frame). */
export interface ObservedCall {
  step: number;
  caller: SymbolId | null;
  callee: SymbolId | null;
  cls: CallClass;
  edge?: CallEdge;
  /** Inline intermediates for via-inline. */
  via?: SymbolId[];
}

/** Distinct (caller, callee) pairs the trace observed. */
export interface Transition {
  caller: SymbolId;
  callee: SymbolId;
  cls: CallClass;
  edge?: CallEdge;
  via?: SymbolId[];
  count: number;
  firstStep: number;
}

/** A function's time on the stack, for the timeline. Leaves have exitStep === step. */
export interface Span {
  step: number;
  exitStep: number;
  pid: number;
  cpu: number;
  depth: number;
  start: number;
  end: number;
  name: string;
  symbol: SymbolId | null;
  /** True if the trace ended before this call returned. */
  open: boolean;
}

export interface ReplaySummary {
  name: string;
  synthetic: boolean;
  events: number;
  calls: number;
  resolvedEvents: number;
  transitions: number;
  byClass: Record<CallClass, number>;
  /** Indirect unconfirmed edges this trace observed. */
  confirmable: number;
  /** Edges this trace confirms (0 for synthetic traces). */
  confirmed: number;
  pids: number[];
  duration_us: number;
}

const INLINE_DEPTH = 2;

export class Replay {
  readonly doc: TraceOverlay;
  readonly events: readonly TraceEvent[];
  readonly synthetic: boolean;
  /** For each step: the step of the enclosing entry in the same task, or -1. */
  readonly parentStep: Int32Array;
  /** For each step: the symbol id if it exists in the data, else null. */
  readonly symbols: (SymbolId | null)[];
  /** Observed call per step (entry/leaf with a resolved frame), else null. */
  readonly calls: (ObservedCall | null)[];
  readonly transitions: Transition[];
  readonly spans: Span[];
  /** Span index per step (the span an entry/leaf opens, or an exit closes). */
  readonly spanOfStep: Int32Array;
  readonly lanes: { pid: number; cpus: number[]; maxDepth: number }[];
  readonly duration: number;

  constructor(doc: TraceOverlay, private data: EdgeSource) {
    if (!isCompatible(doc, "overlay") || doc.overlay !== "trace") throw new Error("not a trace overlay document");
    this.doc = doc;
    this.events = doc.events;
    this.synthetic = doc.trace.synthetic !== false;
    const n = this.events.length;
    this.parentStep = new Int32Array(n).fill(-1);
    this.spanOfStep = new Int32Array(n).fill(-1);
    this.symbols = this.events.map((e) => (e.symbol && data.symbol(e.symbol) ? e.symbol : null));
    this.calls = new Array(n).fill(null);
    this.spans = [];

    const stacks = new Map<string, number[]>();
    const laneMap = new Map<number, { pid: number; cpus: Set<number>; maxDepth: number }>();
    const trans = new Map<string, Transition>();
    const memo = new Map<string, Omit<ObservedCall, "step">>();
    let tEnd = 0;

    this.events.forEach((e, i) => {
      const pid = e.pid ?? -1;
      const key = pid === 0 || pid === -1 ? `${pid}/${e.cpu}` : String(pid);
      let stack = stacks.get(key);
      if (!stack) stacks.set(key, (stack = []));
      let lane = laneMap.get(pid);
      if (!lane) laneMap.set(pid, (lane = { pid, cpus: new Set(), maxDepth: 0 }));
      lane.cpus.add(e.cpu);
      lane.maxDepth = Math.max(lane.maxDepth, e.depth);
      tEnd = Math.max(tEnd, e.t_us + (e.kind === "leaf" ? e.duration_us ?? 0 : 0));

      const top = stack.length ? stack[stack.length - 1]! : -1;
      if (e.kind === "exit") {
        if (top >= 0 && this.events[top]!.name === e.name) {
          stack.pop();
          this.parentStep[i] = stack.length ? stack[stack.length - 1]! : -1;
          const si = this.spanOfStep[top]!;
          const sp = this.spans[si]!;
          sp.exitStep = i; sp.end = e.t_us; sp.open = false;
          this.spanOfStep[i] = si;
        } else {
          // Exit of a call entered before the trace began: a span from 0 (or its duration).
          this.parentStep[i] = top;
          const start = e.duration_us !== undefined ? Math.max(0, e.t_us - e.duration_us) : 0;
          this.spanOfStep[i] = this.spans.length;
          this.spans.push({ step: i, exitStep: i, pid, cpu: e.cpu, depth: e.depth, start, end: e.t_us, name: e.name, symbol: this.symbols[i]!, open: false });
        }
        return;
      }
      this.parentStep[i] = top;
      this.spanOfStep[i] = this.spans.length;
      const leaf = e.kind === "leaf";
      this.spans.push({
        step: i, exitStep: leaf ? i : -1, pid, cpu: e.cpu, depth: e.depth, start: e.t_us,
        end: leaf ? e.t_us + (e.duration_us ?? 0) : e.t_us, name: e.name, symbol: this.symbols[i]!, open: !leaf,
      });
      if (!leaf) stack.push(i);
      if (top < 0) return; // a root frame: nobody to be called from
      const caller = this.symbols[top]!;
      const callee = this.symbols[i]!;
      const mk = `${caller}\u0000${callee}`;
      let m = memo.get(mk);
      if (!m) memo.set(mk, (m = this.classify(caller, callee)));
      this.calls[i] = { step: i, ...m };
      if (caller && callee) {
        let t = trans.get(mk);
        if (!t) trans.set(mk, (t = { caller, callee, cls: m.cls, edge: m.edge, via: m.via, count: 0, firstStep: i }));
        t.count++;
      }
    });
    for (const sp of this.spans) if (sp.open) sp.end = Math.max(sp.end, tEnd);
    this.transitions = [...trans.values()];
    this.lanes = [...laneMap.values()]
      .map((l) => ({ pid: l.pid, cpus: [...l.cpus].sort((a, b) => a - b), maxDepth: l.maxDepth }))
      .sort((a, b) => firstStepOf(this.events, a.pid) - firstStepOf(this.events, b.pid));
    this.duration = tEnd;
  }

  get length(): number {
    return this.events.length;
  }

  /** Match one observed call against the call graph. */
  classify(caller: SymbolId | null, callee: SymbolId | null): Omit<ObservedCall, "step"> {
    if (!caller || !callee) return { caller, callee, cls: "unresolved" };
    const edges = this.data.callees(caller).filter((e) => e.callee === callee);
    const direct = edges.find((e) => e.kind === "direct");
    if (direct) return { caller, callee, cls: "direct", edge: direct };
    const unconf = edges.find((e) => e.kind === "indirect" && e.confidence === "unconfirmed");
    const conf = edges.find((e) => e.kind === "indirect" && e.confidence === "confirmed");
    if (conf) return { caller, callee, cls: "indirect-confirmed", edge: conf };
    if (unconf) return { caller, callee, cls: "indirect-unconfirmed", edge: unconf };
    const via = this.inlinePath(caller, callee);
    if (via) return { caller, callee, cls: "via-inline", via };
    return { caller, callee, cls: "trace-only" };
  }

  /** Breadth-first through inline callees (at most INLINE_DEPTH of them) to the target. */
  private inlinePath(from: SymbolId, to: SymbolId): SymbolId[] | null {
    let frontier: SymbolId[][] = [[from]];
    for (let d = 0; d < INLINE_DEPTH; d++) {
      const next: SymbolId[][] = [];
      for (const path of frontier) {
        for (const e of this.data.callees(path[path.length - 1]!)) {
          if (e.kind !== "direct" || !e.callee || path.includes(e.callee)) continue;
          if (!this.data.symbol(e.callee)?.inline) continue;
          const p = [...path, e.callee];
          if (this.data.callees(e.callee).some((x) => x.callee === to)) return p.slice(1);
          next.push(p);
        }
      }
      frontier = next;
    }
    return null;
  }

  /** Steps of the enclosing frames of a step, outermost first, then the step itself. */
  stackAt(step: number): number[] {
    const out: number[] = [];
    const e = this.events[step];
    if (!e) return out;
    // For an exit, show the frame that is returning.
    let s = e.kind === "exit" ? this.spans[this.spanOfStep[step]!]?.step ?? step : step;
    while (s >= 0) { out.push(s); s = this.parentStep[s]!; }
    return out.reverse();
  }

  /** File of the function a step is in (the returning function for an exit). */
  fileAt(step: number): string | null {
    const id = this.symbols[step];
    return id ? this.data.symbol(id)?.file ?? null : null;
  }

  /** First step at or after time t (µs). */
  stepAtTime(t: number): number {
    let lo = 0, hi = this.events.length - 1;
    if (hi < 0) return 0;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.events[mid]!.t_us < t) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  /** Next step that enters (or calls into) a different file than `step`, or -1. */
  nextFileChange(step: number, dir: 1 | -1 = 1): number {
    const f = this.fileAt(step);
    for (let s = step + dir; s >= 0 && s < this.events.length; s += dir) {
      if (this.events[s]!.kind !== "exit" && this.fileAt(s) && this.fileAt(s) !== f) return s;
    }
    return -1;
  }

  /** Indirect unconfirmed edges the trace observed (what a captured trace would confirm). */
  confirmableEdges(): CallEdge[] {
    return this.transitions.filter((t) => t.cls === "indirect-unconfirmed").map((t) => t.edge!);
  }

  /**
   * Edges this trace confirms: copies of the observed unconfirmed indirect edges
   * with confidence "confirmed" and confirmed_by "trace:<name>". Always empty for
   * a synthetic trace.
   */
  confirmedEdges(): CallEdge[] {
    if (this.synthetic) return [];
    return this.confirmableEdges().map((e) => ({ ...e, confidence: "confirmed", confirmed_by: `trace:${this.doc.trace.name}` }));
  }

  /**
   * Roads (T10's type) for the route: one per (caller file, callee file, kind,
   * confidence, state). State is carried in T10's fields: hop 1 = already taken
   * at `step`, hop 3 = later in the trace; dir "in" marks the call being made
   * at `step` (drawn in the other colour). Observed calls a captured trace
   * proves are confidence "confirmed" (solid); calls a synthetic trace shows
   * without an edge in calls.json stay "unconfirmed" (dashed).
   */
  roadsAt(step: number, opts: { future?: boolean } = {}): Road[] {
    // T25: incremental. Calls are grouped once per (caller file, callee file, kind,
    // confidence); each group keeps its call steps in order, so the taken/later
    // split at a step is a binary search per group instead of a scan of every call
    // (115k-event boot traces). roadsAtScan() is the reference implementation.
    const future = opts.future ?? true;
    const cur = this.calls[step] ?? null;
    const curOk = !!(cur && cur.caller && cur.callee);
    const out: Road[] = [];
    let curRoad: Road | null = null;
    for (const g of this.roadGroups()) {
      const ub = upperBound(g.steps, step);
      const hasCur = curOk && g.steps[ub - 1] === step;
      const taken = ub - (hasCur ? 1 : 0);
      const later = g.steps.length - ub;
      if (taken > 0) {
        const sample: CallEdge[] = [];
        for (const [edge, steps] of g.edges) {
          if (sample.length >= 4) break;
          const first = steps[0]!;
          if (first < step || (first === step && !hasCur) || (hasCur && steps.length > 1 && steps[1]! <= step)) sample.push(edge);
        }
        out.push({ from: g.from, to: g.to, kind: g.kind, confidence: g.confidence, dir: "out", hop: 1, edges: sample.length, calls: taken, sample, order: g.steps[0]! } as Road);
      }
      if (later > 0 && future) {
        const cands: [number, CallEdge][] = [];
        for (const [edge, steps] of g.edges) {
          const i = upperBound(steps, step);
          if (i < steps.length) cands.push([steps[i]!, edge]);
        }
        cands.sort((a, b) => a[0] - b[0]);
        const sample = cands.slice(0, 4).map((c) => c[1]);
        out.push({ from: g.from, to: g.to, kind: g.kind, confidence: g.confidence, dir: "out", hop: 3, edges: sample.length, calls: later, sample, order: g.steps[ub]! } as Road);
      }
      if (hasCur) {
        const sample = cur!.edge ? [cur!.edge] : [];
        curRoad = { from: g.from, to: g.to, kind: g.kind, confidence: g.confidence, dir: "in", hop: 1, edges: sample.length, calls: 1, sample };
      }
    }
    // Same order as the scan: by hop, then most calls, then first appearance.
    out.sort((a, b) => a.hop - b.hop || b.calls - a.calls || orderOf(a) - orderOf(b));
    for (const r of out) delete (r as { order?: number }).order;
    // Current call last, so it draws over the others.
    if (curRoad) out.push(curRoad);
    return out;
  }

  private groups: RoadGroup[] | null = null;
  /** Calls grouped by road (built on first use). */
  roadGroups(): RoadGroup[] {
    if (this.groups) return this.groups;
    const byKey = new Map<string, RoadGroup>();
    for (const c of this.calls) {
      if (!c || !c.caller || !c.callee) continue;
      const from = this.data.symbol(c.caller)!.file;
      const to = this.data.symbol(c.callee)!.file;
      const { kind, confidence } = this.roadStyle(c.cls);
      const key = `${from}\u0000${to}\u0000${kind}\u0000${confidence}`;
      let g = byKey.get(key);
      if (!g) byKey.set(key, (g = { from, to, kind, confidence, steps: [], edges: new Map() }));
      g.steps.push(c.step);
      if (c.edge) {
        const l = g.edges.get(c.edge);
        if (l) l.push(c.step); else g.edges.set(c.edge, [c.step]);
      }
    }
    return (this.groups = [...byKey.values()]);
  }

  roadsAtScan(step: number, opts: { future?: boolean } = {}): Road[] {
    const future = opts.future ?? true;
    const cur = this.calls[step] ?? null;
    const byKey = new Map<string, Road>();
    for (const c of this.calls) {
      if (!c || !c.caller || !c.callee) continue;
      const taken = c.step <= step;
      if (!taken && !future) continue;
      const from = this.data.symbol(c.caller)!.file;
      const to = this.data.symbol(c.callee)!.file;
      const { kind, confidence } = this.roadStyle(c.cls);
      const isCur = cur !== null && c.step === cur.step;
      const dir = isCur ? "in" : "out";
      const hop = isCur || taken ? 1 : 3;
      const key = `${from}\u0000${to}\u0000${kind}\u0000${confidence}\u0000${dir}\u0000${hop}`;
      let r = byKey.get(key);
      if (!r) byKey.set(key, (r = { from, to, kind, confidence, dir, hop, edges: 0, calls: 0, sample: [] }));
      r.calls++;
      if (c.edge && r.sample.length < 4 && !r.sample.includes(c.edge)) { r.sample.push(c.edge); r.edges++; }
    }
    // Current call last, so it draws over the others.
    return [...byKey.values()].sort((a, b) => (a.dir === "in" ? 1 : 0) - (b.dir === "in" ? 1 : 0) || a.hop - b.hop || b.calls - a.calls);
  }

  roadStyle(cls: CallClass): { kind: CallEdge["kind"]; confidence: CallEdge["confidence"] } {
    switch (cls) {
      case "direct":
      case "via-inline":
        return { kind: "direct", confidence: "confirmed" };
      case "indirect-confirmed":
        return { kind: "indirect", confidence: "confirmed" };
      default:
        // indirect-unconfirmed, trace-only: proven by a captured trace, not by a synthetic one.
        return { kind: "indirect", confidence: this.synthetic ? "unconfirmed" : "confirmed" };
    }
  }

  summary(): ReplaySummary {
    const byClass: Record<CallClass, number> = {
      direct: 0, "indirect-confirmed": 0, "indirect-unconfirmed": 0, "via-inline": 0, "trace-only": 0, unresolved: 0,
    };
    let calls = 0;
    for (const c of this.calls) if (c) { calls++; byClass[c.cls]++; }
    const confirmable = this.confirmableEdges().length;
    return {
      name: this.doc.trace.name,
      synthetic: this.synthetic,
      events: this.events.length,
      calls,
      resolvedEvents: this.symbols.filter(Boolean).length,
      transitions: this.transitions.length,
      byClass,
      confirmable,
      confirmed: this.synthetic ? 0 : confirmable,
      pids: this.lanes.map((l) => l.pid),
      duration_us: this.duration,
    };
  }
}

/** Calls of one road (caller file, callee file, kind, confidence), in step order. */
export interface RoadGroup {
  from: string;
  to: string;
  kind: CallEdge["kind"];
  confidence: CallEdge["confidence"];
  steps: number[];
  /** Distinct edges in order of first use, each with the steps that used it. */
  edges: Map<CallEdge, number[]>;
}

/** Index of the first element > x in an ascending array. */
export function upperBound(a: readonly number[], x: number): number {
  let lo = 0, hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid]! <= x) lo = mid + 1; else hi = mid;
  }
  return lo;
}

function orderOf(r: Road): number {
  return (r as { order?: number }).order ?? 0;
}

function firstStepOf(events: readonly TraceEvent[], pid: number): number {
  const i = events.findIndex((e) => (e.pid ?? -1) === pid);
  return i < 0 ? Infinity : i;
}

/** "12.3 µs", "1.20 ms", "2.00 s". */
export function formatUs(us: number): string {
  if (us < 1000) return `${+us.toFixed(3)} µs`;
  if (us < 1e6) return `${(us / 1000).toFixed(2)} ms`;
  return `${(us / 1e6).toFixed(2)} s`;
}
