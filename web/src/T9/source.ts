// Source loading for the T9 pane. The pane never reads files directly; it asks a
// SourceProvider, so the fixture slice (12 vendored files) and the full tree
// (served later by T17/T18 as static files) plug in the same way.
//
//   fixtureProvider()          fixtures/src/** bundled lazily with Vite (?raw)
//   httpProvider({ base })     GET <base>/<path>, e.g. "/data/src" or a CDN prefix
//   chainProvider([a, b])      first provider that has the file wins
//   cachedProvider(p, n)       LRU over loaded files
//
// Every loaded file can be checked against its git blob id at the pinned commit
// (sha1("blob <bytes>\0" + content)), so the pane can say "verified at 28a2330".

import manifest from "../../../fixtures/manifest.json";
import { sha1 } from "./sha1";

export interface SourceFile {
  path: string;
  text: string;
  /** Lines without their trailing "\n". A final newline doesn't add an empty line. */
  lines: string[];
  /** Git blob id of the bytes served, computed in the browser. */
  blob?: string;
  /** Blob id the provider expected for this path at the pin, if it knows one. */
  expectedBlob?: string;
  /** Which provider served it, e.g. "fixtures" or "http:/data/src". */
  origin: string;
}

export interface SourceProvider {
  readonly label: string;
  /** Sync availability hint: true/false if known without loading, undefined if unknown. */
  has(path: string): boolean | undefined;
  /** Load a file, or null if this provider doesn't have it. Rejects only on real errors. */
  load(path: string): Promise<SourceFile | null>;
}

/** Split text into lines the way `wc -l` counts them (a final "\n" ends the last line). */
export function splitLines(text: string): string[] {
  if (text === "") return [];
  const lines = text.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/** Git blob id (sha1 of "blob <len>\0<bytes>") as 40 lowercase hex chars. */
export async function gitBlobId(bytes: Uint8Array): Promise<string> {
  const head = new TextEncoder().encode(`blob ${bytes.length}\0`);
  const buf = new Uint8Array(head.length + bytes.length);
  buf.set(head, 0);
  buf.set(bytes, head.length);
  // WebCrypto exists only in secure contexts (https, localhost); over plain http on a
  // LAN host fall back to the pure-JS digest so the blob is still verified.
  const subtle = globalThis.crypto?.subtle;
  const digest = subtle ? new Uint8Array(await subtle.digest("SHA-1", buf)) : sha1(buf);
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Did the served bytes match the pinned blob? null when there is nothing to compare. */
export function verified(f: SourceFile): boolean | null {
  if (!f.blob || !f.expectedBlob) return null;
  return f.blob === f.expectedBlob;
}

async function makeFile(path: string, bytes: Uint8Array, origin: string, expectedBlob?: string): Promise<SourceFile> {
  const text = new TextDecoder("utf-8").decode(bytes);
  let blob: string | undefined;
  try {
    blob = await gitBlobId(bytes);
  } catch {
    blob = undefined; // hashing failed: show the file unverified
  }
  return { path, text, lines: splitLines(text), blob, expectedBlob, origin };
}

/* ---------- fixtures ---------- */

const FIXTURE_PREFIX = "../../../fixtures/src/";

/** Pinned blob ids of the vendored fixture files, from fixtures/manifest.json. */
type Vendored = { path: string; blob: string }[];
export const FIXTURE_BLOBS: ReadonlyMap<string, string> = new Map(
  // vendored_asm: T23's arm64 entry-path files (head.S and friends)
  [...(manifest as { vendored: Vendored }).vendored, ...((manifest as { vendored_asm?: Vendored }).vendored_asm ?? [])].map(
    (v) => [v.path, v.blob],
  ),
);

type RawLoader = () => Promise<string>;

/**
 * The 12 files vendored in fixtures/src. Each becomes its own lazy chunk, so the
 * first view doesn't pay for mm/filemap.c until someone opens it.
 */
export function fixtureProvider(
  loaders: Record<string, RawLoader> = import.meta.glob<string>("../../../fixtures/src/**/*", {
    query: "?raw",
    import: "default",
  }),
): SourceProvider {
  const byPath = new Map<string, RawLoader>();
  for (const [k, fn] of Object.entries(loaders)) {
    if (k.startsWith(FIXTURE_PREFIX)) byPath.set(k.slice(FIXTURE_PREFIX.length), fn);
  }
  return {
    label: "fixtures",
    has: (path) => byPath.has(path),
    async load(path) {
      const fn = byPath.get(path);
      if (!fn) return null;
      // ?raw gives a UTF-8 string; re-encoding is exact for UTF-8 files, which the
      // blob check then proves.
      const bytes = new TextEncoder().encode(await fn());
      return makeFile(path, bytes, "fixtures", FIXTURE_BLOBS.get(path));
    },
  };
}

/** The file list the fixture provider can serve (for tests and the empty state). */
export function fixturePaths(): string[] {
  return [...FIXTURE_BLOBS.keys()].sort();
}

/* ---------- full tree over HTTP ---------- */

export interface HttpProviderOptions {
  /** URL prefix; the file is fetched from `${base}/${path}`. No trailing slash needed. */
  base: string;
  /**
   * Optional { path: blob } index (e.g. `${base}/index.json` loaded by the caller).
   * When given, has() is exact, unknown paths aren't fetched, and blobs are verified.
   */
  blobs?: ReadonlyMap<string, string>;
  fetch?: typeof fetch;
}

/**
 * Serve source as static files laid out like the tree: `${base}/mm/filemap.c`.
 * Gzip/brotli is left to HTTP Content-Encoding, so the bytes hashed are the
 * file's own bytes.
 */
export function httpProvider(opts: HttpProviderOptions): SourceProvider {
  const base = opts.base.replace(/\/+$/, "");
  const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => globalThis.fetch(...a));
  return {
    label: `http:${base}`,
    has: (path) => (opts.blobs ? opts.blobs.has(path) : undefined),
    async load(path) {
      if (!isTreePath(path)) return null;
      if (opts.blobs && !opts.blobs.has(path)) return null;
      const res = await doFetch(`${base}/${path.split("/").map(encodeURIComponent).join("/")}`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`GET ${path}: HTTP ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      return makeFile(path, bytes, `http:${base}`, opts.blobs?.get(path));
    },
  };
}

/** Load a `{ "files": { path: blob } }` or `{ path: blob }` index for httpProvider. */
export async function loadBlobIndex(url: string, doFetch: typeof fetch = globalThis.fetch): Promise<Map<string, string>> {
  const res = await doFetch(url);
  if (!res.ok) throw new Error(`GET ${url}: HTTP ${res.status}`);
  const j = (await res.json()) as Record<string, unknown>;
  const files = (j.files && typeof j.files === "object" ? j.files : j) as Record<string, unknown>;
  const m = new Map<string, string>();
  for (const [k, v] of Object.entries(files)) if (typeof v === "string" && /^[0-9a-f]{40}$/.test(v)) m.set(k, v);
  return m;
}

/** A relative tree path: no leading slash, no "..", no empty segments. */
export function isTreePath(path: string): boolean {
  if (!path || path.startsWith("/") || path.includes("\\")) return false;
  return path.split("/").every((seg) => seg !== "" && seg !== "." && seg !== "..");
}

/* ---------- combinators ---------- */

export function chainProvider(providers: SourceProvider[]): SourceProvider {
  return {
    label: providers.map((p) => p.label).join(" > "),
    has(path) {
      let unknown = false;
      for (const p of providers) {
        const h = p.has(path);
        if (h) return true;
        if (h === undefined) unknown = true;
      }
      return unknown ? undefined : false;
    },
    async load(path) {
      for (const p of providers) {
        if (p.has(path) === false) continue;
        const f = await p.load(path);
        if (f) return f;
      }
      return null;
    },
  };
}

/** Keep the last `max` files (and in-flight loads) so flipping between files is instant. */
export function cachedProvider(inner: SourceProvider, max = 24): SourceProvider {
  const cache = new Map<string, Promise<SourceFile | null>>();
  return {
    label: inner.label,
    has: (path) => inner.has(path),
    load(path) {
      const hit = cache.get(path);
      if (hit) {
        cache.delete(path);
        cache.set(path, hit);
        return hit;
      }
      const p = inner.load(path);
      p.catch(() => cache.delete(path));
      cache.set(path, p);
      while (cache.size > max) cache.delete(cache.keys().next().value as string);
      return p;
    },
  };
}

/** What the pane uses unless told otherwise: the fixture slice, cached. */
export function defaultProvider(): SourceProvider {
  return cachedProvider(fixtureProvider());
}
