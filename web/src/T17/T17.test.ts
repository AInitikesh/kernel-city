import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { CallEdge, CallsDoc, KSymbol, LayoutDoc, SymbolsDoc, TreeDoc } from "../shared/contracts";
import { DataIndex, loadFixtureDocs } from "../T5/data";
import { gitBlobId } from "../T9/source";
import { decodeCore, fileOfSymbolId, nameOfSymbolId, predictH4, unrle, type CorePack } from "./decode";
import { ShardedDataIndex } from "./index";
import { fixturePack, gunzip, Pack, type PartFetcher } from "./loader";
import { findPack, parseSrcPack, srcPackProvider, type SrcIndex } from "./srcpack";

const ROOT = resolve(__dirname, "../../..");
const FIX_PKG = join(__dirname, "fixture-pkg");
const DATA = join(ROOT, "data");
const DATA_PKG = join(DATA, "pkg");

const fsFetcher = (dir: string): PartFetcher => async (name) => new Uint8Array(await readFile(join(dir, name)));
const sample = <T>(name: string): T => JSON.parse(readFileSync(join(ROOT, "fixtures/samples", name), "utf8")) as T;

function withoutDetail(tree: TreeDoc): TreeDoc {
  const { maintainers: _m, kconfig: _k, ...rest } = tree as TreeDoc & { kconfig?: unknown };
  return {
    ...rest,
    files: tree.files.map(({ maintainers: _a, kbuild: _b, ...f }) => f),
    dirs: tree.dirs.map(({ maintainers: _a, ...d }) => d),
  } as TreeDoc;
}

describe("fixture pack: documents", () => {
  const tree = sample<TreeDoc>("tree.sample.json");
  const layout = sample<LayoutDoc>("layout.sample.json");

  it("first view gives the layout and the tree without the optional detail", async () => {
    const pack = new Pack(fsFetcher(FIX_PKG), "fixtures (packed)");
    const docs = await pack.docs();
    expect(docs.layout).toEqual(layout);
    expect(docs.tree).toEqual(withoutDetail(tree));
    expect(pack.fetched.map((p) => p.name)).toEqual(["core.json.gz"]);
    // symbols/calls carry the real headers, no records yet
    expect(docs.symbols!.build).toEqual(sample<SymbolsDoc>("symbols.sample.json").build);
    expect(docs.symbols!.symbols).toEqual([]);
    expect(docs.calls!.edges).toEqual([]);
  });

  it("detail() and kconfig() complete the tree exactly", async () => {
    const pack = new Pack(fsFetcher(FIX_PKG));
    const docs = await pack.docs();
    await pack.detail(docs.tree);
    await pack.detail(docs.tree); // idempotent
    (docs.tree as TreeDoc & { kconfig?: unknown }).kconfig = await pack.kconfig();
    expect(docs.tree).toEqual(tree);
  });

  it("overlays round-trip", async () => {
    const pack = new Pack(fsFetcher(FIX_PKG));
    expect(await pack.overlayNames()).toEqual(["churn", "config-arm64-defconfig", "context"]);
    expect(await pack.contextOverlay()).toEqual(sample("overlay.context.sample.json"));
    expect(await pack.churnOverlay()).toEqual(sample("overlay.churn.sample.json"));
    expect(await pack.configOverlay()).toEqual(sample("overlay.config.sample.json"));
    await expect(pack.overlay("nope")).rejects.toThrow(/not in the pack/);
  });

  it("shards hold every symbol once and rebuild calls.json in order", async () => {
    const pack = new Pack(fsFetcher(FIX_PKG));
    const core = await pack.core();
    expect(core.parts.shards.length).toBeGreaterThan(1);
    const symbols = sample<SymbolsDoc>("symbols.sample.json").symbols;
    const edges = sample<CallsDoc>("calls.sample.json").edges;
    const got = new Map<string, KSymbol>();
    const out: (CallEdge | undefined)[] = new Array(edges.length);
    for (let s = 0; s < core.parts.shards.length; s++) {
      const sh = await pack.shard(s);
      for (const x of sh.symbols) {
        expect(got.has(x.id)).toBe(false);
        got.set(x.id, x);
      }
      for (const { ord, edge } of sh.out) out[ord] = edge;
      for (const { ord, edge } of sh.in) expect(edge).toEqual(edges[ord]);
    }
    expect(got).toEqual(new Map(symbols.map((s) => [s.id, s])));
    expect(out).toEqual(edges);
  });

  it("names index lists every symbol with its file and line", async () => {
    const pack = new Pack(fsFetcher(FIX_PKG));
    await pack.docs();
    const names = await pack.names();
    const symbols = sample<SymbolsDoc>("symbols.sample.json").symbols;
    expect(names.length).toBe(symbols.length);
    const byId = new Map(symbols.map((s) => [s.id, s]));
    for (const n of names) {
      const s = byId.get(n.id)!;
      expect(s).toBeDefined();
      expect([n.name, n.file, n.start_line]).toEqual([s.name, s.file, s.start_line]);
    }
  });
});

describe("ShardedDataIndex", () => {
  async function both() {
    const full = new DataIndex(await loadFixtureDocs());
    const pack = new Pack(fsFetcher(FIX_PKG));
    const lazy = new ShardedDataIndex(await pack.docs(), pack);
    return { full, lazy, pack };
  }

  it("answers like DataIndex once everything is loaded", async () => {
    const { full, lazy } = await both();
    const seen: number[][] = [];
    lazy.onChange((s) => seen.push(s));
    const r = await lazy.ensureDir("");
    expect(r.skipped).toEqual([]);
    expect(seen.length).toBe(1);
    expect(lazy.allSymbols().length).toBe(full.allSymbols().length);
    for (const s of full.allSymbols()) {
      expect(lazy.symbol(s.id)).toEqual(s);
      expect(lazy.callees(s.id)).toEqual(full.callees(s.id));
      expect(lazy.callers(s.id)).toEqual(full.callers(s.id));
    }
    for (const f of full.allFiles()) {
      expect(lazy.symbolsInFile(f.path)).toEqual(full.symbolsInFile(f.path));
      expect(lazy.fileCallStats(f.path)).toEqual(full.fileCallStats(f.path));
    }
    expect(lazy.build).toEqual(full.build);
    expect(lazy.kernel).toEqual(full.kernel);
  });

  it("loads only the shard a file needs, and its answers are already complete", async () => {
    const { full, lazy, pack } = await both();
    expect(lazy.symbolsInFile("mm/filemap.c")).toEqual([]);
    expect(await lazy.isLoaded("mm/filemap.c")).toBe(false);
    const r = await lazy.ensureFiles(["mm/filemap.c"]);
    expect(r.loaded.length).toBe(1);
    expect(await lazy.isLoaded("mm/filemap.c")).toBe(true);
    expect(pack.fetched.filter((p) => p.name.startsWith("sym/")).length).toBe(1);
    const fns = full.symbolsInFile("mm/filemap.c");
    expect(fns.length).toBeGreaterThan(0);
    expect(lazy.symbolsInFile("mm/filemap.c")).toEqual(fns);
    for (const s of fns) {
      expect(lazy.callers(s.id)).toEqual(full.callers(s.id));
      expect(lazy.callees(s.id)).toEqual(full.callees(s.id));
    }
    // a second ensure for the same file fetches nothing
    expect((await lazy.ensureFiles(["mm/filemap.c"])).loaded).toEqual([]);
  });

  it("ensureAround loads the neighbours' shards so both ends resolve", async () => {
    const { full, lazy } = await both();
    // pick a function with a callee defined in another shard
    const pack = lazy.pack;
    let pick: KSymbol | undefined;
    for (const s of full.allSymbols()) {
      const mine = await pack.shardOfFile(s.file);
      for (const e of full.callees(s.id)) {
        if (e.callee && (await pack.shardOfFile(fileOfSymbolId(e.callee))) !== mine) pick = s;
      }
      if (pick) break;
    }
    expect(pick).toBeDefined();
    await lazy.ensureAround({ kind: "symbol", id: pick!.id }, 1);
    for (const e of full.callees(pick!.id)) if (e.callee) expect(lazy.symbol(e.callee)).toEqual(full.symbol(e.callee));
    for (const e of full.callers(pick!.id)) expect(lazy.symbol(e.caller)).toEqual(full.symbol(e.caller));
  });

  it("maxShards caps a directory load and reports the rest", async () => {
    const { lazy, pack } = await both();
    const all = await pack.shardsUnder("");
    const r = await lazy.ensureDir("", { maxShards: 2 });
    expect(r.loaded.length).toBe(2);
    expect(r.loaded.length + r.skipped.length).toBe(all.length);
    expect(await pack.shardsUnder("fs/ext4")).not.toEqual([]);
    expect(await pack.shardsUnder("no/such/dir")).toEqual([]);
  });

  it("detail() makes maintainers() answer like DataIndex", async () => {
    const { full, lazy, pack } = await both();
    expect(lazy.maintainers("mm/filemap.c")).toEqual([]);
    await pack.detail(lazy.tree);
    expect(lazy.maintainers("mm/filemap.c")).toEqual(full.maintainers("mm/filemap.c"));
    expect(lazy.file("fs/ext4/file.c")).toEqual(full.file("fs/ext4/file.c"));
  });
});

describe("helpers", () => {
  it("gunzip passes through bytes a host already inflated", async () => {
    const plain = new TextEncoder().encode('{"a":1}');
    expect(await gunzip(plain)).toBe(plain);
    const gz = new Uint8Array(await new Response(new Blob([plain]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
    expect(new TextDecoder().decode(await gunzip(gz))).toBe('{"a":1}');
  });

  it("symbol id parts and run lengths", () => {
    expect(fileOfSymbolId("fs/ext4/file.c:ext4_file_read_iter")).toBe("fs/ext4/file.c");
    expect(nameOfSymbolId("fs/ext4/file.c:foo@12")).toBe("foo");
    expect([...unrle([[3, 2], [-1, 1], [0, 3]])]).toEqual([3, 3, -1, 0, 0, 0]);
    expect(predictH4(0)).toBe(2500);
  });

  it("the default fixture pack resolves its parts through Vite", () => {
    const p = fixturePack();
    expect(p.source).toBe("fixtures (packed)");
  });
});

describe("source packs", () => {
  async function makePack(files: [string, Uint8Array][]): Promise<Uint8Array> {
    const blobs = await Promise.all(files.map(([, b]) => gitBlobId(b)));
    let off = 0;
    const head = files.map(([p, b], i) => {
      const e = [p, off, b.length, blobs[i]];
      off += b.length;
      return e;
    });
    const h = new TextEncoder().encode(JSON.stringify({ format: "kernel-city-pack", format_version: 1, files: head }));
    const magic = new TextEncoder().encode("KCSRC1\n");
    const buf = new Uint8Array(magic.length + 4 + h.length + off);
    buf.set(magic, 0);
    new DataView(buf.buffer).setUint32(magic.length, h.length, true);
    buf.set(h, magic.length + 4);
    let o = magic.length + 4 + h.length;
    for (const [, b] of files) {
      buf.set(b, o);
      o += b.length;
    }
    return new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  }

  it("finds the pack by binary search over UTF-16 order", () => {
    const idx = {
      packs: [
        { file: "src/0000.pack.gz", first: "a", last: "c" },
        { file: "src/0001.pack.gz", first: "d/x", last: "m" },
      ],
    } as SrcIndex;
    expect(findPack(idx, "b")).toBe(0);
    expect(findPack(idx, "d/x")).toBe(1);
    expect(findPack(idx, "cz")).toBe(-1);
    expect(findPack(idx, "z")).toBe(-1);
  });

  it("serves vendored fixture files verified against their pinned blob", async () => {
    const manifest = JSON.parse(readFileSync(join(ROOT, "fixtures/manifest.json"), "utf8")) as {
      vendored: { path: string; blob: string }[];
    };
    const files = manifest.vendored
      .map((v) => v.path)
      .sort()
      .map((p): [string, Uint8Array] => [p, new Uint8Array(readFileSync(join(ROOT, "fixtures/src", p)))]);
    const half = Math.ceil(files.length / 2);
    const parts: Record<string, Uint8Array> = {
      "src/0000.pack.gz": await makePack(files.slice(0, half)),
      "src/0001.pack.gz": await makePack(files.slice(half)),
    };
    const index = {
      format: "kernel-city-pack", format_version: 1, commit: "28a23309c8e40d651faf4cc3cc9b71458a11b987", order: "utf16",
      packs: [
        { file: "src/0000.pack.gz", first: files[0]![0], last: files[half - 1]![0], count: half, bytes: 0, raw_bytes: 0 },
        { file: "src/0001.pack.gz", first: files[half]![0], last: files[files.length - 1]![0], count: 0, bytes: 0, raw_bytes: 0 },
      ],
    };
    parts["src/index.json.gz"] = new TextEncoder().encode(JSON.stringify(index));
    const prov = srcPackProvider({ fetchPart: async (n) => parts[n]! });
    for (const v of manifest.vendored) {
      const f = (await prov.load(v.path))!;
      expect(f.expectedBlob).toBe(v.blob);
      expect(f.blob).toBe(v.blob);
    }
    expect(await prov.load("mm/no-such-file.c")).toBeNull();
    expect(() => parseSrcPack(new TextEncoder().encode("nope"))).toThrow();
  });
});

const hasRealPack = existsSync(join(DATA_PKG, "core.json.gz")) && existsSync(join(DATA, "tree.json")) && existsSync(join(DATA, "layout.json"));

describe.skipIf(!hasRealPack)("real data/pkg (skipped without data/)", () => {
  it("core decodes to data/layout.json and data/tree.json", async () => {
    const pack = new Pack(fsFetcher(DATA_PKG));
    const docs = await pack.docs();
    const tree = JSON.parse(readFileSync(join(DATA, "tree.json"), "utf8")) as TreeDoc;
    const layout = JSON.parse(readFileSync(join(DATA, "layout.json"), "utf8")) as LayoutDoc;
    expect(docs.layout).toEqual(layout);
    await pack.detail(docs.tree);
    (docs.tree as TreeDoc & { kconfig?: unknown }).kconfig = await pack.kconfig();
    expect(docs.tree).toEqual(tree);
  }, 120_000);

  it("first view is one part, well under 2 MB", async () => {
    const core = JSON.parse(new TextDecoder().decode(await gunzip(new Uint8Array(readFileSync(join(DATA_PKG, "core.json.gz")))))) as CorePack;
    const bytes = readFileSync(join(DATA_PKG, "core.json.gz")).length;
    expect(bytes).toBeLessThan(1_500_000);
    expect(decodeCore(core).layout.buildings.length).toBe(core.tree.files.name.length);
  });

  it("a real shard answers callers of a core mm function", async () => {
    const pack = new Pack(fsFetcher(DATA_PKG));
    const data = new ShardedDataIndex(await pack.docs(), pack);
    await data.ensureFiles(["mm/filemap.c"]);
    const fns = data.symbolsInFile("mm/filemap.c");
    expect(fns.length).toBeGreaterThan(50);
    const busiest = [...fns].sort((a, b) => data.callers(b.id).length - data.callers(a.id).length)[0]!;
    expect(data.callers(busiest.id).length).toBeGreaterThan(10);
    for (const e of data.callers(busiest.id)) expect(e.callee).toBe(busiest.id);
  }, 60_000);

  it.skipIf(!existsSync(join(DATA_PKG, "src/index.json.gz")))("source packs serve mm/filemap.c at the pinned blob", async () => {
    const manifest = JSON.parse(readFileSync(join(ROOT, "fixtures/manifest.json"), "utf8")) as {
      vendored: { path: string; blob: string }[];
    };
    const prov = srcPackProvider({ fetchPart: fsFetcher(DATA_PKG) });
    for (const v of manifest.vendored) {
      const f = (await prov.load(v.path))!;
      expect(f.blob).toBe(v.blob);
      expect(f.expectedBlob).toBe(v.blob);
    }
  }, 60_000);
});
