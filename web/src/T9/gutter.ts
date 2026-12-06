// Call-count gutter model. Pure: built from the symbols and calls documents only,
// so every name it can show is a symbol id or callee_name from the data.
//
// For a file it answers, per line:
//   - definition lines: the function defined there, its caller and callee counts
//   - call-site lines: the edges whose call site is on that line
//   - which function encloses the line (for the sticky header)

import type { CallEdge, CallsDoc, KSymbol, SymbolId, SymbolsDoc } from "../shared/contracts";

export interface DefMark {
  symbol: KSymbol;
  /** Distinct call sites that call this function (direct + indirect). */
  callers: number;
  /** Of those, indirect and unconfirmed. */
  callersUnconfirmed: number;
  /** Call sites inside this function. */
  callees: number;
}

export interface SiteMark {
  edges: CallEdge[];
  /** Sum of edge counts (an edge's `count` is calls on that line, default 1). */
  calls: number;
  /** True if every edge on the line is indirect/unconfirmed. */
  unconfirmedOnly: boolean;
}

export interface FileGutter {
  path: string;
  defs: Map<number, DefMark>;
  sites: Map<number, SiteMark>;
  /** Functions in the file sorted by start line. */
  functions: KSymbol[];
  maxCallers: number;
}

/** Index of symbols and edges for the gutter, built once per data set. */
export class CallIndex {
  private symbols = new Map<SymbolId, KSymbol>();
  private byFile = new Map<string, KSymbol[]>();
  private byName = new Map<string, KSymbol[]>();
  private sitesByFile = new Map<string, CallEdge[]>();
  private incoming = new Map<SymbolId, CallEdge[]>();
  private outgoing = new Map<SymbolId, CallEdge[]>();
  protected cache = new Map<string, FileGutter>();
  /** Bumped when the data under the index changes (DataCallIndex); gutters built earlier are stale. */
  gen = 0;

  constructor(symbols?: SymbolsDoc, calls?: CallsDoc) {
    for (const s of symbols?.symbols ?? []) {
      this.symbols.set(s.id, s);
      push(this.byFile, s.file, s);
      push(this.byName, s.name, s);
    }
    for (const l of this.byFile.values()) l.sort((a, b) => a.start_line - b.start_line);
    for (const e of calls?.edges ?? []) {
      push(this.sitesByFile, e.file, e);
      push(this.outgoing, e.caller, e);
      if (e.callee) push(this.incoming, e.callee, e);
    }
  }

  symbol(id: SymbolId): KSymbol | undefined {
    return this.symbols.get(id);
  }
  callers(id: SymbolId): readonly CallEdge[] {
    return this.incoming.get(id) ?? [];
  }
  callees(id: SymbolId): readonly CallEdge[] {
    return this.outgoing.get(id) ?? [];
  }
  /** All functions with this name (several when static helpers share a name). */
  named(name: string): readonly KSymbol[] {
    return this.byName.get(name) ?? [];
  }
  functionsIn(path: string): readonly KSymbol[] {
    return this.byFile.get(path) ?? [];
  }
  /** Edges whose call site is in `path`. */
  sitesIn(path: string): readonly CallEdge[] {
    return this.sitesByFile.get(path) ?? [];
  }

  /** Function whose line range contains `line`, innermost (latest start) first. */
  enclosing(path: string, line: number): KSymbol | undefined {
    const fns = this.functionsIn(path);
    if (!fns.length) return undefined;
    let lo = 0;
    let hi = fns.length - 1;
    let best = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (fns[mid]!.start_line <= line) {
        best = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    for (let i = best; i >= 0; i--) {
      const s = fns[i]!;
      if (s.end_line >= line) return s;
      if (i < best - 8) break; // ranges don't nest deeply in C
    }
    return undefined;
  }

  gutter(path: string): FileGutter {
    const hit = this.cache.get(path);
    if (hit) return hit;
    const g: FileGutter = { path, defs: new Map(), sites: new Map(), functions: [...this.functionsIn(path)], maxCallers: 0 };
    for (const s of g.functions) {
      const inc = this.callers(s.id);
      const sites = new Set(inc.map((e) => `${e.file}:${e.line}:${e.caller}`));
      const unconf = new Set(inc.filter((e) => e.confidence === "unconfirmed").map((e) => `${e.file}:${e.line}:${e.caller}`));
      const outSites = new Set(this.callees(s.id).map((e) => `${e.line}:${e.callee ?? e.callee_name}`));
      const mark: DefMark = { symbol: s, callers: sites.size, callersUnconfirmed: unconf.size, callees: outSites.size };
      // Two #ifdef variants can share a start line only if the data is wrong; keep the first.
      if (!g.defs.has(s.start_line)) g.defs.set(s.start_line, mark);
      g.maxCallers = Math.max(g.maxCallers, mark.callers);
    }
    for (const e of this.sitesIn(path)) {
      let m = g.sites.get(e.line);
      if (!m) g.sites.set(e.line, (m = { edges: [], calls: 0, unconfirmedOnly: true }));
      m.edges.push(e);
      if (e.confidence === "confirmed") m.unconfirmedOnly = false;
    }
    for (const m of g.sites.values()) {
      // Indirect candidates on one line are one call with several possible targets.
      const direct = m.edges.filter((e) => e.kind === "direct");
      const indirectFields = new Set(m.edges.filter((e) => e.kind === "indirect").map((e) => e.via?.field ?? e.callee_name));
      m.calls = direct.reduce((n, e) => n + (e.count ?? 1), 0) + indirectFields.size;
      m.edges.sort((a, b) => (a.kind === b.kind ? a.callee_name.localeCompare(b.callee_name) : a.kind === "direct" ? -1 : 1));
    }
    this.cache.set(path, g);
    return g;
  }
}

/** The part of T5's DataIndex a DataCallIndex reads. */
export interface CallSource {
  symbol(id: SymbolId): KSymbol | undefined;
  symbolsInFile(path: string): readonly KSymbol[];
  callers(id: SymbolId): readonly CallEdge[];
  callees(id: SymbolId): readonly CallEdge[];
  allSymbols(): readonly KSymbol[];
}

/**
 * A CallIndex that reads T5's DataIndex instead of whole documents (T18). With
 * T17's sharded index, symbols and edges arrive per shard: call invalidate()
 * when they do (ShardedDataIndex.onChange), and gutters are rebuilt from what is
 * loaded. A file's gutter is complete once its shard is loaded (callers of its
 * functions travel with the shard).
 */
export class DataCallIndex extends CallIndex {
  private names: Map<string, KSymbol[]> | null = null;

  constructor(private src: CallSource) {
    super();
  }

  invalidate(): void {
    this.cache.clear();
    this.names = null;
    this.gen++;
  }

  override symbol(id: SymbolId): KSymbol | undefined {
    return this.src.symbol(id);
  }
  override callers(id: SymbolId): readonly CallEdge[] {
    return this.src.callers(id);
  }
  override callees(id: SymbolId): readonly CallEdge[] {
    return this.src.callees(id);
  }
  override functionsIn(path: string): readonly KSymbol[] {
    return this.src.symbolsInFile(path);
  }
  override named(name: string): readonly KSymbol[] {
    if (!this.names) {
      this.names = new Map();
      for (const s of this.src.allSymbols()) push(this.names, s.name, s);
    }
    return this.names.get(name) ?? [];
  }
  override sitesIn(path: string): readonly CallEdge[] {
    const out: CallEdge[] = [];
    for (const s of this.src.symbolsInFile(path)) for (const e of this.src.callees(s.id)) if (e.file === path) out.push(e);
    return out;
  }
}

/** Short gutter label for a definition line: "12" callers (with "+" if some are unconfirmed). */
export function defLabel(m: DefMark): string {
  if (m.callers === 0) return "";
  const n = m.callers > 999 ? "999+" : String(m.callers);
  return m.callersUnconfirmed > 0 && m.callersUnconfirmed === m.callers ? `${n}?` : n;
}

/** Tooltip for a definition line, using only data from the index. */
export function defTitle(m: DefMark): string {
  const parts = [`${m.symbol.name}: ${m.callers} caller site${m.callers === 1 ? "" : "s"}`];
  if (m.callersUnconfirmed) parts.push(`${m.callersUnconfirmed} indirect, unconfirmed`);
  parts.push(`${m.callees} call site${m.callees === 1 ? "" : "s"} inside`);
  return parts.join(", ");
}

export function siteTitle(m: SiteMark): string {
  return m.edges
    .map((e) =>
      e.kind === "direct"
        ? `calls ${e.callee_name}${(e.count ?? 1) > 1 ? ` x${e.count}` : ""}`
        : `may call ${e.callee_name} via .${e.via?.field ?? "?"}${e.via?.table ? ` of ${e.via.table}` : ""} (unconfirmed)`,
    )
    .join("\n");
}

/**
 * Where on a source line each call's callee name appears, so the pane can turn
 * it into a link. Only direct edges with a resolved callee; the name must be a
 * whole identifier followed by "(" (allowing spaces), or for T23's objdump edges
 * (assembly) a whole identifier, optionally with the __pi_ prefix.
 */
export function calleeSpans(text: string, edges: readonly CallEdge[]): { start: number; end: number; edge: CallEdge }[] {
  const out: { start: number; end: number; edge: CallEdge }[] = [];
  const seen = new Set<string>();
  for (const e of edges) {
    if (e.kind !== "direct" || !e.callee || seen.has(e.callee_name)) continue;
    seen.add(e.callee_name);
    // T23: assembly branches spell the target without "(" (bl start_kernel), and position-
    // independent code may spell it with the __pi_ prefix (bl __pi_early_map_kernel)
    const re = e.source === "objdump"
      ? new RegExp(`(?<![A-Za-z0-9_])(?:__pi_)?${escapeRe(e.callee_name)}(?![A-Za-z0-9_])`, "g")
      : new RegExp(`(?<![A-Za-z0-9_])${escapeRe(e.callee_name)}(?=\\s*\\()`, "g");
    for (let m = re.exec(text); m; m = re.exec(text)) out.push({ start: m.index, end: m.index + m[0].length, edge: e });
  }
  return out.sort((a, b) => a.start - b.start);
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
  const a = m.get(k);
  if (a) a.push(v);
  else m.set(k, [v]);
}
