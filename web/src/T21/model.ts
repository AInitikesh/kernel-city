// T21: the initcall model on the front end. Pure (no DOM): grouping by level,
// stepping, and turning the linker-proven runner -> initcall edges into call
// edges the call graph, the inspector and T9's gutter already understand.
import type { CallEdge, Initcall, InitcallsDoc, InitcallLevelInfo, SymbolId } from "../shared/contracts";

export interface LevelGroup {
  info: InitcallLevelInfo;
  /** Indexes into doc.initcalls, in run order. */
  rows: number[];
}

export class InitcallModel {
  readonly levels: LevelGroup[];
  private bySymbol = new Map<SymbolId, number>();
  private byFunction = new Map<string, number[]>();

  constructor(readonly doc: InitcallsDoc) {
    const byLevel = new Map<string, LevelGroup>();
    this.levels = doc.levels.map((info) => {
      const g = { info, rows: [] as number[] };
      byLevel.set(info.level, g);
      return g;
    });
    doc.initcalls.forEach((ic, i) => {
      byLevel.get(ic.level)?.rows.push(i);
      if (ic.symbol) this.bySymbol.set(ic.symbol, i);
      const list = this.byFunction.get(ic.function) ?? [];
      list.push(i);
      this.byFunction.set(ic.function, list);
    });
  }

  get length(): number {
    return this.doc.initcalls.length;
  }

  at(i: number): Initcall | undefined {
    return this.doc.initcalls[i];
  }

  /** Row of the initcall whose function is this symbol, if any. */
  indexOfSymbol(id: SymbolId): number | undefined {
    return this.bySymbol.get(id);
  }

  /** Rows of a function name (several for e.g. phy_module_init in different drivers). */
  indexesOfFunction(name: string): readonly number[] {
    return this.byFunction.get(name) ?? [];
  }

  levelOf(i: number): number {
    const lv = this.doc.initcalls[i]?.level;
    return this.levels.findIndex((g) => g.info.level === lv);
  }

  /** Next/previous initcall in run order, clamped. -1 = nothing selected yet. */
  step(i: number, delta: number): number {
    if (!this.length) return -1;
    if (i < 0) return delta > 0 ? 0 : this.length - 1;
    return Math.max(0, Math.min(this.length - 1, i + delta));
  }

  /** First initcall of the next/previous non-empty level. */
  stepLevel(i: number, delta: number): number {
    const cur = i < 0 ? (delta > 0 ? -1 : this.levels.length) : this.levelOf(i);
    for (let l = cur + delta; l >= 0 && l < this.levels.length; l += delta) {
      const first = this.levels[l]?.rows[0];
      if (first !== undefined) return first;
    }
    return i;
  }

  /** Filter rows by a case-insensitive substring of function, file, macro or macro_arg. */
  filter(q: string): Set<number> | null {
    const s = q.trim().toLowerCase();
    if (!s) return null;
    const out = new Set<number>();
    this.doc.initcalls.forEach((ic, i) => {
      const hay = `${ic.function} ${ic.file ?? ""} ${ic.macro ?? ""} ${ic.macro_arg ?? ""}`.toLowerCase();
      if (hay.includes(s)) out.add(i);
    });
    return out;
  }
}

/** Level heading, e.g. "6 device" or "early". */
export function levelLabel(info: InitcallLevelInfo): string {
  return info.level === info.name ? info.name : `${info.level} ${info.name}`;
}

/**
 * The runner -> initcall edges as call edges. kind "indirect" (the call is
 * through a pointer) but confidence "confirmed" (the linker put the pointer in
 * the array), so the graph draws them solid. via names the array: struct
 * initcall_entry_t, field = the level name, table = the array's start symbol.
 */
export function toCallEdges(doc: InitcallsDoc): CallEdge[] {
  const levelOf = new Map(doc.initcalls.map((ic) => [ic.order, ic.level]));
  const info = new Map(doc.levels.map((l) => [l.level, l]));
  return doc.edges.map((e) => {
    const lv = info.get(levelOf.get(e.order) ?? "early");
    return {
      caller: e.caller,
      callee: e.callee,
      callee_name: e.callee_name,
      kind: "indirect",
      confidence: "confirmed",
      file: e.file,
      line: e.line,
      via: { struct: "initcall_entry_t", field: lv?.name ?? "initcall", table: lv?.start_symbol },
      source: "linker-section",
      confirmed_by: `vmlinux ${lv?.sections.join(", ") ?? "initcall array"} (T21)`,
    } satisfies CallEdge;
  });
}

/** What the edge installer needs from T5's DataIndex (or T17's ShardedDataIndex). */
export interface EdgeHost {
  callees(id: SymbolId): readonly CallEdge[];
  callers(id: SymbolId): readonly CallEdge[];
}

const installed = new WeakMap<object, { out: Map<SymbolId, CallEdge[]>; in: Map<SymbolId, CallEdge[]>; keys: Set<string> }>();

/**
 * Add extra call edges to a data index, on this instance only: callees(x) and
 * callers(x) return the index's own edges followed by the extra ones. Idempotent
 * per (index, tag, position): installing the same edge list twice with the same
 * tag adds nothing. Returns how many edges were added.
 */
export function installEdges(data: EdgeHost, edges: readonly CallEdge[], tag = "initcalls"): number {
  let state = installed.get(data);
  if (!state) {
    state = { out: new Map(), in: new Map(), keys: new Set() };
    installed.set(data, state);
    const st = state;
    const own = { callees: data.callees.bind(data), callers: data.callers.bind(data) };
    data.callees = (id) => {
      const extra = st.out.get(id);
      return extra ? [...own.callees(id), ...extra] : own.callees(id);
    };
    data.callers = (id) => {
      const extra = st.in.get(id);
      return extra ? [...own.callers(id), ...extra] : own.callers(id);
    };
  }
  let added = 0;
  for (const [i, e] of edges.entries()) {
    const key = `${tag}\t${i}`;
    if (state.keys.has(key)) continue;
    state.keys.add(key);
    const list = state.out.get(e.caller) ?? [];
    list.push(e);
    state.out.set(e.caller, list);
    if (e.callee) {
      const back = state.in.get(e.callee) ?? [];
      back.push(e);
      state.in.set(e.callee, back);
    }
    added++;
  }
  // T25: tell views that cache on the data generation (T11's graph) to rebuild.
  if (added) (data as { touch?: () => void }).touch?.();
  return added;
}
