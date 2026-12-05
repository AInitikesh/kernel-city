// Source packs for T9's source pane: a SourceProvider over data/pkg/src/.
//
// pipeline/T17/package.py --src reads every tree file at the pin with
// `git cat-file --batch` (checking each blob id), and packs about 1 MB of raw
// source per pack: gzip("KCSRC1\n" + u32le header length + header JSON + bytes),
// header = { files: [[path, offset, length, blob]] }. src/index.json.gz lists
// the packs with their first and last path (sorted by UTF-16 code units, as
// JavaScript compares strings), so a path's pack is a binary search away.
//
// The source packs are big (about 270 MB gz for the whole tree), so they are
// not globbed by loader.ts; import srcPackProvider from here only where they
// are deployed, or pass any PartFetcher (e.g. baseFetcher("https://cdn/pkg/")).

import { gitBlobId, splitLines, type SourceFile, type SourceProvider } from "../T9/source";
import { checkFormat } from "./decode";
import { gunzip, urlFetcher, type PartFetcher } from "./loader";

export interface SrcIndex {
  format: string;
  format_version: number;
  commit: string;
  order: "utf16";
  packs: { file: string; first: string; last: string; count: number; bytes: number; raw_bytes: number }[];
}

const MAGIC = "KCSRC1\n";

/** Parse one source pack (already gunzipped) into path -> bytes + blob. */
export function parseSrcPack(buf: Uint8Array): Map<string, { bytes: Uint8Array; blob: string }> {
  const magic = new TextDecoder().decode(buf.subarray(0, MAGIC.length));
  if (magic !== MAGIC) throw new Error("not a Kernel City source pack");
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const hlen = view.getUint32(MAGIC.length, true);
  const start = MAGIC.length + 4;
  const head = JSON.parse(new TextDecoder().decode(buf.subarray(start, start + hlen))) as {
    format: string; format_version: number; files: [string, number, number, string][];
  };
  checkFormat(head, "source pack");
  const body = start + hlen;
  const out = new Map<string, { bytes: Uint8Array; blob: string }>();
  for (const [path, off, len, blob] of head.files) out.set(path, { bytes: buf.subarray(body + off, body + off + len), blob });
  return out;
}

/** Index of the pack that would hold `path` (last pack whose first path <= path), or -1. */
export function findPack(index: SrcIndex, path: string): number {
  let lo = 0;
  let hi = index.packs.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (index.packs[mid]!.first <= path) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found >= 0 && path <= index.packs[found]!.last ? found : -1;
}

export interface SrcPackOptions {
  /** Fetches "src/index.json.gz" and "src/NNNN.pack.gz". */
  fetchPart: PartFetcher;
  /** Packs kept in memory (each is about 1 MB raw). Default 8. */
  cachePacks?: number;
}

/** T9 SourceProvider over the source packs. Files are verified against their pinned blob id. */
export function srcPackProvider(opts: SrcPackOptions): SourceProvider & { index(): Promise<SrcIndex> } {
  const label = "pack:data/pkg/src";
  const max = opts.cachePacks ?? 8;
  let indexP: Promise<SrcIndex> | null = null;
  const packs = new Map<number, Promise<Map<string, { bytes: Uint8Array; blob: string }>>>();
  const index = (): Promise<SrcIndex> => {
    indexP ??= opts.fetchPart("src/index.json.gz").then(async (b) => {
      const idx = JSON.parse(new TextDecoder().decode(await gunzip(b))) as SrcIndex;
      checkFormat(idx, "src/index.json.gz");
      return idx;
    });
    indexP.catch(() => (indexP = null));
    return indexP;
  };
  const pack = (i: number, file: string) => {
    let p = packs.get(i);
    if (p) {
      packs.delete(i); // LRU: move to the end
      packs.set(i, p);
      return p;
    }
    p = opts.fetchPart(file).then(async (b) => parseSrcPack(await gunzip(b)));
    p.catch(() => packs.delete(i));
    packs.set(i, p);
    while (packs.size > max) packs.delete(packs.keys().next().value!);
    return p;
  };
  return {
    label,
    index,
    has: () => undefined,
    async load(path: string): Promise<SourceFile | null> {
      const idx = await index();
      const i = findPack(idx, path);
      if (i < 0) return null;
      const entry = (await pack(i, idx.packs[i]!.file)).get(path);
      if (!entry) return null;
      const text = new TextDecoder("utf-8").decode(entry.bytes);
      let blob: string | undefined;
      try {
        blob = await gitBlobId(entry.bytes);
      } catch {
        blob = undefined; // no WebCrypto (plain http on a LAN host)
      }
      return { path, text, lines: splitLines(text), blob, expectedBlob: entry.blob, origin: label };
    },
  };
}

// data/pkg/src/* as URLs. Only modules that import this file pull the source
// packs into a production build (about 1,400 files, 270 MB).
const srcParts = import.meta.glob<string>("../../../data/pkg/src/*.gz", { query: "?url", import: "default", eager: true });

/** srcPackProvider over data/pkg/src as bundled by Vite, or null when it wasn't built. */
export function dataSrcProvider(): ReturnType<typeof srcPackProvider> | null {
  const prefix = "../../../data/pkg/";
  if (!(prefix + "src/index.json.gz" in srcParts)) return null;
  return srcPackProvider({ fetchPart: urlFetcher((name) => srcParts[prefix + name]) });
}
