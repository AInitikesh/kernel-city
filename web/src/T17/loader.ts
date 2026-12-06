// T17 data loader: reads the packed data/pkg/ parts (pipeline/T17/package.py)
// and returns the same documents the fixture loader does.
//
//   const pack = defaultPack();                 // data/pkg if built, else the fixture pack
//   const docs = await pack.docs();             // { tree, layout, symbols, calls, source } (first view)
//   const data = new ShardedDataIndex(docs, pack);   // see index.ts
//   pack.detail(docs.tree)                       // maintainers + kbuild, right after the first view
//   await data.ensureAround(selection)           // symbols and calls for the selection's shards
//   pack.overlay("context")                      // whole overlay documents, on demand
//   pack.drivers()                               // T22's drivers document, on demand
//
// Every part is gzip. A host that serves it with Content-Encoding: gzip gets
// decompressed by the browser; otherwise we inflate it with DecompressionStream.

import type {
  ChurnOverlay,
  ConfigOverlay,
  ContextOverlay,
  InitcallsDoc,
  DriversDoc,
  KconfigSymbol,
  OverlayDoc,
  TreeDoc,
} from "../shared/contracts";
import { isCompatible } from "../shared/contracts";
import type { Docs } from "../T5/data";
import {
  attachDetail,
  checkFormat,
  decodeCore,
  decodeNames,
  decodeShard,
  unrle,
  type CorePack,
  type DecodedShard,
  type DetailPack,
  type NamesPack,
  type PackTraceInfo,
  type ShardPack,
  type SymbolName,
} from "./decode";

/** Fetches a part's bytes by its name in the pack, e.g. "core.json.gz". */
export type PartFetcher = (name: string) => Promise<Uint8Array>;

export async function gunzip(buf: Uint8Array): Promise<Uint8Array> {
  if (buf.length < 2 || buf[0] !== 0x1f || buf[1] !== 0x8b) return buf; // already inflated by the host
  const stream = new Blob([buf as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** A fetcher over URLs: resolve(name) gives the URL of a part (undefined: not in the pack). */
export function urlFetcher(
  resolve: (name: string) => string | undefined | Promise<string | undefined>,
  doFetch: typeof fetch = (...a) => fetch(...a),
): PartFetcher {
  return async (name) => {
    const url = await resolve(name);
    if (!url) throw new Error(`pack part ${name} is missing (run make package-T17)`);
    const res = await doFetch(url);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  };
}

/** Resolve part names against a base URL, e.g. "/data/pkg/" or a CDN prefix. */
export function baseFetcher(base: string, doFetch?: typeof fetch): PartFetcher {
  const b = base.endsWith("/") ? base : base + "/";
  return urlFetcher((name) => b + name, doFetch);
}

export interface PartStat {
  name: string;
  /** Bytes as received (compressed unless the host inflated them). */
  bytes: number;
  ms: number;
}

const decoder = new TextDecoder();

export class Pack {
  /** Name shown in the status bar ("data" or "fixtures"). */
  readonly source: string;
  private corePromise: Promise<CorePack> | null = null;
  private shardCache = new Map<number, Promise<DecodedShard>>();
  private detailPromise: Promise<void> | null = null;
  private namesPromise: Promise<SymbolName[]> | null = null;
  private fileShardArr: Int32Array | null = null;
  private fileIndex: Map<string, number> | null = null;
  /** Every part fetched so far, in order (for first-view measurements). */
  readonly fetched: PartStat[] = [];

  constructor(private fetchPart: PartFetcher, source = "data") {
    this.source = source;
  }

  /** Raw bytes of a part (gunzipped), recorded in `fetched`. */
  async bytes(name: string): Promise<Uint8Array> {
    const t0 = performance.now();
    const raw = await this.fetchPart(name);
    this.fetched.push({ name, bytes: raw.length, ms: performance.now() - t0 });
    return gunzip(raw);
  }

  async json<T>(name: string): Promise<T> {
    return JSON.parse(decoder.decode(await this.bytes(name))) as T;
  }

  core(): Promise<CorePack> {
    this.corePromise ??= this.json<CorePack>("core.json.gz").then((c) => {
      checkFormat(c, "core.json.gz");
      return c;
    });
    return this.corePromise;
  }

  /**
   * The first view: tree (without maintainers/kbuild, see detail()) and layout,
   * plus empty symbols/calls documents carrying the real headers (build info),
   * so DataIndex works unchanged. Symbols and calls come per shard.
   */
  async docs(): Promise<Docs> {
    const core = await this.core();
    const { tree, layout } = decodeCore(core);
    const meta = core.parts.symbols;
    const docs: Docs = { tree, layout, source: this.source };
    if (meta) {
      docs.symbols = { ...meta.symbols_header, symbols: [] } as unknown as Docs["symbols"];
      docs.calls = { ...meta.calls_header, edges: [] } as unknown as Docs["calls"];
    }
    this.fileIndex = new Map(tree.files.map((f, i) => [f.path, i]));
    return docs;
  }

  /**
   * Add MAINTAINERS sections (tree.maintainers, files[].maintainers,
   * dirs[].maintainers) and kbuild records to the tree from docs(), in place.
   * Idempotent; T18 can start it right after the first frame.
   */
  detail(tree: TreeDoc): Promise<void> {
    this.detailPromise ??= (async () => {
      const core = await this.core();
      attachDetail(core, tree, await this.json<DetailPack>(core.parts.detail.file));
    })();
    return this.detailPromise;
  }

  /** tree.kconfig (22k Kconfig symbols, nothing in the UI uses it yet). */
  async kconfig(): Promise<KconfigSymbol[]> {
    const core = await this.core();
    return core.parts.kconfig ? this.json<KconfigSymbol[]>(core.parts.kconfig.file) : [];
  }

  /** Shard of each tree file (tree order); -1 for files with no symbols or edges. */
  async fileShards(): Promise<Int32Array> {
    if (!this.fileShardArr) this.fileShardArr = unrle((await this.core()).file_shard);
    return this.fileShardArr;
  }

  /** Shard holding a file's symbols and edges, -1 if none, undefined if not a tree file. */
  async shardOfFile(path: string): Promise<number | undefined> {
    const shards = await this.fileShards();
    const i = (await this.paths()).get(path);
    return i === undefined ? undefined : shards[i];
  }

  /** Shard ids holding files under a directory ("" = every shard), ascending. */
  async shardsUnder(dir: string): Promise<number[]> {
    const shards = await this.fileShards();
    const prefix = dir ? dir + "/" : "";
    const out = new Set<number>();
    for (const [path, i] of await this.paths()) {
      if (shards[i]! >= 0 && path.startsWith(prefix)) out.add(shards[i]!);
    }
    return [...out].sort((a, b) => a - b);
  }

  private async paths(): Promise<Map<string, number>> {
    if (!this.fileIndex) {
      const { tree } = decodeCore(await this.core());
      this.fileIndex = new Map(tree.files.map((f, i) => [f.path, i]));
    }
    return this.fileIndex;
  }

  shard(id: number): Promise<DecodedShard> {
    let p = this.shardCache.get(id);
    if (!p) {
      p = this.core().then(async (core) => {
        const info = core.parts.shards[id];
        if (!info) throw new Error(`no shard ${id}`);
        return decodeShard(await this.json<ShardPack>(info.file));
      });
      p.catch(() => this.shardCache.delete(id));
      this.shardCache.set(id, p);
    }
    return p;
  }

  /** Every symbol's id, name, file and line (about 1.5 MB gz on the real tree): palette search. */
  names(): Promise<SymbolName[]> {
    this.namesPromise ??= (async () => {
      const core = await this.core();
      const meta = core.parts.symbols;
      if (!meta) return [];
      const { tree } = decodeCore(core);
      return decodeNames(await this.json<NamesPack>(meta.names.file), tree.files);
    })();
    return this.namesPromise;
  }

  /** Names of the overlay documents in the pack, e.g. ["churn", "config-arm64-defconfig", "context"]. */
  async overlayNames(): Promise<string[]> {
    return Object.keys((await this.core()).parts.overlays).sort();
  }

  /** Trace overlays in the pack (T20's captured boot traces), with what the core says about each. */
  async traceOverlays(): Promise<{ name: string; bytes: number; info: PackTraceInfo }[]> {
    const ov = (await this.core()).parts.overlays;
    return Object.entries(ov)
      .filter(([, p]) => p.overlay === "trace")
      .map(([name, p]) => ({ name, bytes: p.bytes, info: p.trace ?? { name, synthetic: true, events: 0 } }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /** A whole overlay document, checked against the overlay contract. */
  async overlay<T extends OverlayDoc = OverlayDoc>(name: string): Promise<T> {
    const info = (await this.core()).parts.overlays[name];
    if (!info) throw new Error(`overlay ${name} is not in the pack`);
    const doc = await this.json<T>(info.file);
    if (!isCompatible(doc, "overlay")) throw new Error(`overlay ${name}: wrong contract or major version`);
    return doc;
  }

  /** Loaders in the shapes the overlay slots take (T12, T14, T15). */
  configOverlay(arch = "arm64", config = "defconfig"): Promise<ConfigOverlay> {
    return this.overlay<ConfigOverlay>(`config-${arch}-${config}`);
  }
  contextOverlay(): Promise<ContextOverlay> {
    return this.overlay<ContextOverlay>("context");
  }
  churnOverlay(): Promise<ChurnOverlay> {
    return this.overlay<ChurnOverlay>("churn");
  }

  /** T21's initcalls document, or null when the pack has none (older packs, no data/initcalls.json). */
  async initcalls(): Promise<InitcallsDoc | null> {
    const info = (await this.core()).parts.docs?.initcalls;
    if (!info) return null;
    const doc = await this.json<InitcallsDoc>(info.file);
    if (!isCompatible(doc, "initcalls")) throw new Error("initcalls: wrong contract or major version");
    return doc;
  }

  /** T22's drivers document, or null if this pack has none. */
  async drivers(): Promise<DriversDoc | null> {
    const info = (await this.core()).parts.docs?.drivers;
    if (!info) return null;
    const doc = await this.json<DriversDoc>(info.file);
    if (!isCompatible(doc, "drivers")) throw new Error("drivers: wrong contract or major version");
    return doc;
  }

  /** Sum of bytes fetched so far (as received). */
  fetchedBytes(): number {
    return this.fetched.reduce((n, p) => n + p.bytes, 0);
  }
}

/* ------------------------------------------------------------ default packs */

// data/pkg is gitignored: the glob is empty when it hasn't been built, and the
// fixture pack (committed, made from fixtures/samples) is used instead.
// Source packs (data/pkg/src) are left out here on purpose; see srcpack.ts.
const dataParts = import.meta.glob<string>(
  ["../../../data/pkg/*.json.gz", "../../../data/pkg/sym/*.json.gz", "../../../data/pkg/overlay/*.json.gz", "../../../data/pkg/doc/*.json.gz"],
  { query: "?url", import: "default", eager: true },
);
// Lazy: the fixture parts are tiny, and Vite would inline them (base64) into the
// entry chunk if they were eager.
const fixtureParts = import.meta.glob<string>(
  ["./fixture-pkg/*.json.gz", "./fixture-pkg/sym/*.json.gz", "./fixture-pkg/overlay/*.json.gz", "./fixture-pkg/doc/*.json.gz"],
  { query: "?url", import: "default" },
);

function globResolver(glob: Record<string, string>, prefix: string): (name: string) => string | undefined {
  return (name) => glob[prefix + name];
}

export function hasDataPack(): boolean {
  return "../../../data/pkg/core.json.gz" in dataParts;
}

/** The packed data/ (make package-T17). */
export function dataPack(): Pack {
  return new Pack(urlFetcher(globResolver(dataParts, "../../../data/pkg/")), "data");
}

/** The committed pack of fixtures/samples (make pack-fixtures-T17). */
export function fixturePack(): Pack {
  return new Pack(urlFetcher((name) => fixtureParts["./fixture-pkg/" + name]?.()), "fixtures (packed)");
}

/** data/pkg if it was built, else the fixture pack. */
export function defaultPack(): Pack {
  return hasDataPack() ? dataPack() : fixturePack();
}

/** Drop-in for T5's loadFixtureDocs(): the first-view documents from the default pack. */
export async function loadPackedDocs(pack: Pack = defaultPack()): Promise<Docs> {
  return pack.docs();
}
