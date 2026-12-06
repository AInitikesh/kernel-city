// Read-only index over the contract documents. Everything the shell displays
// (paths, symbols, maintainers) is looked up here, so nothing is invented.

import type {
  CallEdge,
  CallsDoc,
  KSymbol,
  LayoutDoc,
  MaintainerSection,
  SymbolId,
  SymbolsDoc,
  TreeDir,
  TreeDoc,
  TreeFile,
} from "../shared/contracts";
import { isCompatible } from "../shared/contracts";

export interface Docs {
  tree: TreeDoc;
  layout: LayoutDoc;
  symbols?: SymbolsDoc;
  calls?: CallsDoc;
  /** "fixtures" or "data": shown in the status bar. */
  source: string;
}

export class DataIndex {
  readonly tree: TreeDoc;
  readonly layout: LayoutDoc;
  readonly symbolsDoc?: SymbolsDoc;
  readonly callsDoc?: CallsDoc;
  readonly source: string;

  private files = new Map<string, TreeFile>();
  private dirs = new Map<string, TreeDir>();
  private syms = new Map<SymbolId, KSymbol>();
  private symsByFile = new Map<string, KSymbol[]>();
  private out = new Map<SymbolId, CallEdge[]>();
  private in = new Map<SymbolId, CallEdge[]>();
  private childDirs = new Map<string, string[]>();
  private childFiles = new Map<string, string[]>();
  /** Edges confirmed at run time (confirmEdges), by edgeKey. */
  private confirmed = new Map<string, CallEdge>();
  private gen = 0;

  constructor(docs: Docs) {
    if (!isCompatible(docs.tree, "tree")) throw new Error("tree document: wrong contract or major version");
    if (!isCompatible(docs.layout, "layout")) throw new Error("layout document: wrong contract or major version");
    if (docs.symbols && !isCompatible(docs.symbols, "symbols")) throw new Error("symbols document: incompatible");
    if (docs.calls && !isCompatible(docs.calls, "calls")) throw new Error("calls document: incompatible");
    this.tree = docs.tree;
    this.layout = docs.layout;
    this.symbolsDoc = docs.symbols;
    this.callsDoc = docs.calls;
    this.source = docs.source;

    for (const f of docs.tree.files) {
      this.files.set(f.path, f);
      push(this.childFiles, f.dir, f.path);
    }
    for (const d of docs.tree.dirs) {
      this.dirs.set(d.path, d);
      const parent = parentPath(d.path);
      if (parent !== null) push(this.childDirs, parent, d.path);
    }
    for (const s of docs.symbols?.symbols ?? []) {
      this.syms.set(s.id, s);
      push(this.symsByFile, s.file, s);
    }
    for (const list of this.symsByFile.values()) list.sort((a, b) => a.start_line - b.start_line);
    for (const e of docs.calls?.edges ?? []) {
      push(this.out, e.caller, e);
      if (e.callee) push(this.in, e.callee, e);
    }
  }

  get kernel() {
    return this.tree.kernel;
  }

  /**
   * Bumped whenever the call data changes after construction (confirmEdges, T17
   * shard loads, T21's installEdges). Views cache their graph key on it (T11).
   */
  get generation(): number {
    return this.gen;
  }
  /** Note that the call data changed (see generation). */
  touch(): void {
    this.gen++;
  }

  /**
   * T25 (requested by T13 and T20): apply edges a captured trace confirmed.
   * Each given edge replaces the edge with the same (caller, callee, kind) in
   * callees() and callers(), so Roads, the call graph, the inspector and the
   * source gutter draw it solid. Only indirect edges that are still unconfirmed
   * change. Confirmations are kept, so shards loaded later (T17) get them too.
   * Returns how many edges in the loaded data changed.
   */
  confirmEdges(edges: readonly CallEdge[]): number {
    let added = 0;
    for (const e of edges) {
      if (e.confidence !== "confirmed" || !e.callee) continue;
      const k = edgeKey(e);
      if (!this.confirmed.has(k)) {
        this.confirmed.set(k, e);
        added++;
      }
    }
    if (!added) return 0;
    let changed = 0;
    for (const m of this.edgeMaps()) for (const list of m.values()) changed += this.applyConfirmed(list);
    if (changed) this.touch();
    return changed;
  }

  /** Edges confirmed so far through confirmEdges(). */
  confirmedEdges(): CallEdge[] {
    return [...this.confirmed.values()];
  }

  /** The caller->edges and callee->edges maps confirmEdges rewrites. */
  protected edgeMaps(): Map<SymbolId, CallEdge[]>[] {
    return [this.out, this.in];
  }

  /** Replace unconfirmed edges in a list by their confirmed copies, in place. */
  protected applyConfirmed(list: CallEdge[]): number {
    if (!this.confirmed.size) return 0;
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i]!;
      if (e.confidence !== "unconfirmed") continue;
      const c = this.confirmed.get(edgeKey(e));
      if (!c) continue;
      list[i] = { ...e, confidence: "confirmed", confirmed_by: c.confirmed_by };
      n++;
    }
    return n;
  }

  get build() {
    return this.symbolsDoc?.build ?? this.callsDoc?.build;
  }

  file(path: string): TreeFile | undefined {
    return this.files.get(path);
  }
  dir(path: string): TreeDir | undefined {
    return this.dirs.get(path);
  }
  symbol(id: SymbolId): KSymbol | undefined {
    return this.syms.get(id);
  }
  hasPath(path: string): boolean {
    return this.files.has(path) || this.dirs.has(path);
  }

  allFiles(): readonly TreeFile[] {
    return this.tree.files;
  }
  allDirs(): readonly TreeDir[] {
    return this.tree.dirs;
  }
  allSymbols(): readonly KSymbol[] {
    return this.symbolsDoc?.symbols ?? [];
  }

  symbolsInFile(path: string): readonly KSymbol[] {
    return this.symsByFile.get(path) ?? [];
  }
  callees(id: SymbolId): readonly CallEdge[] {
    return this.out.get(id) ?? [];
  }
  callers(id: SymbolId): readonly CallEdge[] {
    return this.in.get(id) ?? [];
  }
  subdirs(path: string): readonly string[] {
    return this.childDirs.get(path) ?? [];
  }
  filesIn(path: string): readonly string[] {
    return this.childFiles.get(path) ?? [];
  }

  /** MAINTAINERS sections for a file or dir, most specific first. */
  maintainers(path: string): MaintainerSection[] {
    const idx = this.files.get(path)?.maintainers ?? this.dirs.get(path)?.maintainers ?? [];
    const all = this.tree.maintainers ?? [];
    return idx.map((i) => all[i]).filter((m): m is MaintainerSection => !!m);
  }

  /** Total incoming and outgoing call edges for all functions in a file. */
  fileCallStats(path: string): { functions: number; callsOut: number; callsIn: number; exported: number } {
    const fns = this.symbolsInFile(path);
    let callsOut = 0;
    let callsIn = 0;
    let exported = 0;
    for (const s of fns) {
      callsOut += this.callees(s.id).length;
      callsIn += this.callers(s.id).filter((e) => this.syms.get(e.caller)?.file !== path).length;
      if (s.exported) exported++;
    }
    return { functions: fns.length, callsOut, callsIn, exported };
  }
}

/** Identity of an edge for confirmation: caller, callee and kind. */
export function edgeKey(e: Pick<CallEdge, "caller" | "callee" | "kind">): string {
  return `${e.caller}|${e.callee ?? ""}|${e.kind}`;
}

/** Parent directory of a tree path, or null at the top. "mm/filemap.c" -> "mm". */
export function parentPath(path: string): string | null {
  const i = path.lastIndexOf("/");
  return i < 0 ? null : path.slice(0, i);
}

export function basename(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
  const a = m.get(k);
  if (a) a.push(v);
  else m.set(k, [v]);
}

/**
 * Load the fixture slice. Vite code-splits these JSON imports; T17's packaged
 * data/ loader can replace this function without touching the shell.
 */
export async function loadFixtureDocs(): Promise<Docs> {
  const [tree, layout, symbols, calls] = await Promise.all([
    import("../../../fixtures/samples/tree.sample.json"),
    import("../../../fixtures/samples/layout.sample.json"),
    import("../../../fixtures/samples/symbols.sample.json"),
    import("../../../fixtures/samples/calls.sample.json"),
  ]);
  return {
    tree: tree.default as unknown as TreeDoc,
    layout: layout.default as unknown as LayoutDoc,
    symbols: symbols.default as unknown as SymbolsDoc,
    calls: calls.default as unknown as CallsDoc,
    source: "fixtures",
  };
}
