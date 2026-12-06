// ShardedDataIndex: T5's DataIndex over the packed data, with symbols and call
// edges loaded per shard on demand. Everything the base class answers from the
// tree and layout is unchanged; symbol and call lookups answer from the shards
// loaded so far.
//
// Completeness rule: symbolsInFile(f), callees(id) and callers(id) are complete
// once the shard holding f (or id's file) is loaded, and empty before that.
// isLoaded(path) says which. Use ensureFiles / ensureSymbols / ensureDir /
// ensureAround before reading, and onChange to repaint when shards arrive.

import type { CallEdge, KSymbol, SymbolId } from "../shared/contracts";
import { DataIndex, type Docs } from "../T5/data";
import type { Selection } from "../T5/types";
import { fileOfSymbolId } from "./decode";
import type { DecodedShard } from "./decode";
import type { Pack } from "./loader";

export interface EnsureResult {
  /** Shards loaded by this call (already-loaded ones are not counted). */
  loaded: number[];
  /** Shards wanted but skipped because of maxShards. */
  skipped: number[];
}

export class ShardedDataIndex extends DataIndex {
  private symsL = new Map<SymbolId, KSymbol>();
  private byFileL = new Map<string, KSymbol[]>();
  private outL = new Map<SymbolId, CallEdge[]>();
  private inL = new Map<SymbolId, CallEdge[]>();
  private allL: KSymbol[] = [];
  private done = new Set<number>();
  private pending = new Map<number, Promise<void>>();
  private listeners = new Set<(shards: number[]) => void>();

  constructor(docs: Docs, readonly pack: Pack) {
    super(docs);
  }

  /* ------------------------------------------------------------ lookups */

  override symbol(id: SymbolId): KSymbol | undefined {
    return this.symsL.get(id);
  }
  override allSymbols(): readonly KSymbol[] {
    return this.allL;
  }
  override symbolsInFile(path: string): readonly KSymbol[] {
    return this.byFileL.get(path) ?? [];
  }
  override callees(id: SymbolId): readonly CallEdge[] {
    return this.outL.get(id) ?? [];
  }
  override callers(id: SymbolId): readonly CallEdge[] {
    return this.inL.get(id) ?? [];
  }

  override fileCallStats(path: string): { functions: number; callsOut: number; callsIn: number; exported: number } {
    const fns = this.symbolsInFile(path);
    let callsOut = 0;
    let callsIn = 0;
    let exported = 0;
    for (const s of fns) {
      callsOut += this.callees(s.id).length;
      callsIn += this.callers(s.id).filter((e) => fileOfSymbolId(e.caller) !== path).length;
      if (s.exported) exported++;
    }
    return { functions: fns.length, callsOut, callsIn, exported };
  }

  /* ------------------------------------------------------------ loading */

  /** Shards loaded so far. */
  loadedShards(): number[] {
    return [...this.done].sort((a, b) => a - b);
  }

  /** Is the shard holding this file loaded? True for files with no symbols at all. */
  async isLoaded(path: string): Promise<boolean> {
    const s = await this.pack.shardOfFile(path);
    return s === undefined || s < 0 || this.done.has(s);
  }

  /** Called with the new shard ids after each ensure* that loaded something. */
  onChange(cb: (shards: number[]) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  async ensureShards(ids: Iterable<number>, opts: { maxShards?: number } = {}): Promise<EnsureResult> {
    const want = [...new Set(ids)].filter((s) => s >= 0 && !this.done.has(s)).sort((a, b) => a - b);
    const max = opts.maxShards ?? Infinity;
    const take = want.slice(0, max);
    const skipped = want.slice(take.length);
    await Promise.all(take.map((s) => this.loadShard(s)));
    if (take.length) for (const cb of this.listeners) cb(take);
    return { loaded: take, skipped };
  }

  async ensureFiles(paths: Iterable<string>, opts?: { maxShards?: number }): Promise<EnsureResult> {
    const ids: number[] = [];
    for (const p of paths) {
      const s = await this.pack.shardOfFile(p);
      if (s !== undefined && s >= 0) ids.push(s);
    }
    return this.ensureShards(ids, opts);
  }

  ensureSymbols(ids: Iterable<SymbolId>, opts?: { maxShards?: number }): Promise<EnsureResult> {
    return this.ensureFiles([...ids].map(fileOfSymbolId), opts);
  }

  /** Every shard with files under dir ("" = all). maxShards caps big dirs (drivers/ is about half the kernel). */
  async ensureDir(dir: string, opts?: { maxShards?: number }): Promise<EnsureResult> {
    return this.ensureShards(await this.pack.shardsUnder(dir), opts);
  }

  /**
   * Load what the selection needs, then the shards of its neighbours `hops`
   * steps out along callers and callees (so roads, the call graph and the
   * source gutter can name the other end). Directories load their own shards
   * up to maxShards and no neighbours.
   */
  async ensureAround(sel: Selection, hops = 1, opts: { maxShards?: number } = {}): Promise<EnsureResult> {
    if (!sel) return { loaded: [], skipped: [] };
    const res: EnsureResult = { loaded: [], skipped: [] };
    const add = (r: EnsureResult) => {
      res.loaded.push(...r.loaded);
      res.skipped.push(...r.skipped);
    };
    if (sel.kind === "dir") {
      add(await this.ensureDir(sel.path, opts));
      return res;
    }
    let frontier: SymbolId[];
    if (sel.kind === "file") {
      add(await this.ensureFiles([sel.path], opts));
      frontier = this.symbolsInFile(sel.path).map((s) => s.id);
    } else {
      add(await this.ensureSymbols([sel.id], opts));
      frontier = [sel.id];
    }
    for (let h = 0; h < hops && frontier.length; h++) {
      const next = new Set<SymbolId>();
      for (const id of frontier) {
        for (const e of this.callees(id)) if (e.callee) next.add(e.callee);
        for (const e of this.callers(id)) next.add(e.caller);
      }
      add(await this.ensureSymbols(next, opts));
      frontier = [...next];
    }
    return res;
  }

  private loadShard(id: number): Promise<void> {
    let p = this.pending.get(id);
    if (!p) {
      p = this.pack.shard(id).then((sh) => this.addShard(sh));
      p.catch(() => this.pending.delete(id));
      this.pending.set(id, p);
    }
    return p;
  }

  private addShard(sh: DecodedShard): void {
    if (this.done.has(sh.shard)) return;
    for (const s of sh.symbols) {
      this.symsL.set(s.id, s);
      const list = this.byFileL.get(s.file);
      if (list) list.push(s);
      else this.byFileL.set(s.file, [s]);
      this.allL.push(s);
    }
    for (const f of sh.files) this.byFileL.get(f)?.sort((a, b) => a.start_line - b.start_line);
    // callees(x) and callers(x) for x in this shard come only from this shard.
    const local = new Set(sh.symbols.map((s) => s.id));
    const incoming = new Map<SymbolId, { ord: number; edge: CallEdge }[]>();
    for (const x of sh.out) {
      const list = this.outL.get(x.edge.caller);
      if (list) list.push(x.edge);
      else this.outL.set(x.edge.caller, [x.edge]);
      if (x.edge.callee && local.has(x.edge.callee)) push(incoming, x.edge.callee, x);
    }
    for (const x of sh.in) if (x.edge.callee) push(incoming, x.edge.callee, x);
    for (const [callee, list] of incoming) {
      list.sort((a, b) => a.ord - b.ord);
      this.inL.set(callee, list.map((x) => x.edge));
    }
    // T25: edges confirmed at run time (confirmEdges) apply to shards loaded later.
    for (const id of local) {
      const o = this.outL.get(id);
      if (o) this.applyConfirmed(o);
      const i = this.inL.get(id);
      if (i) this.applyConfirmed(i);
    }
    this.done.add(sh.shard);
    this.touch();
  }

  protected override edgeMaps(): Map<SymbolId, CallEdge[]>[] {
    return [this.outL, this.inL];
  }
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
  const a = m.get(k);
  if (a) a.push(v);
  else m.set(k, [v]);
}
