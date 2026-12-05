// Pure data side of the renderer: turns a LayoutDoc into flat typed arrays,
// a path index and render chunks. No three.js, no DOM, so it is unit-tested.
import type { LayoutDoc } from "../shared/contracts";

/** One render chunk: a district subtree (or a spatial tile of a big one). */
export interface Chunk {
  /** Stable key, e.g. "mm/damon" or "drivers/gpu#3" for a split tile. */
  key: string;
  /** District path this chunk was grouped under (truncated to chunkDepth). */
  district: string;
  /** Building indices in render order: most prominent first (LOD keeps a prefix). */
  order: Uint32Array;
  /** Axis-aligned bounds of all buildings in the chunk. */
  minX: number; minZ: number; maxX: number; maxZ: number; maxY: number;
}

export interface CityIndex {
  count: number;
  paths: string[];
  /** Per building, flat: centre x, centre z, w, d, height. */
  x: Float32Array; z: Float32Array; w: Float32Array; d: Float32Array; h: Float32Array;
  /** Enclosing district path (from layout, else dirname). */
  district: string[];
  byPath: Map<string, number>;
  chunks: Chunk[];
  /** For building i: which chunk and which slot inside chunk.order. */
  chunkOf: Int32Array;
  slotOf: Int32Array;
  maxHeight: number;
  bounds: { minX: number; minZ: number; maxX: number; maxZ: number };
}

export interface IndexOptions {
  /** District depth used to group buildings into chunks (default 2). */
  chunkDepth?: number;
  /** Chunks above this size are split into spatial tiles (default 4096). */
  maxChunk?: number;
}

export function dirname(path: string): string {
  const i = path.lastIndexOf("/");
  return i < 0 ? "" : path.slice(0, i);
}

export function truncatePath(path: string, depth: number): string {
  if (!path) return "";
  const parts = path.split("/");
  return parts.slice(0, depth).join("/");
}

/** Prominence used for LOD ordering: roughly how much screen a building takes. */
export function prominence(w: number, d: number, h: number): number {
  return Math.max(w, d) * Math.max(h, 0.25);
}

export function buildIndex(layout: LayoutDoc, opts: IndexOptions = {}): CityIndex {
  const chunkDepth = opts.chunkDepth ?? 2;
  const maxChunk = opts.maxChunk ?? 4096;
  const bs = layout.buildings;
  const n = bs.length;
  const x = new Float32Array(n), z = new Float32Array(n), w = new Float32Array(n);
  const d = new Float32Array(n), h = new Float32Array(n);
  const paths: string[] = new Array(n);
  const district: string[] = new Array(n);
  const byPath = new Map<string, number>();
  let maxHeight = 0;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;

  const groups = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const b = bs[i]!;
    x[i] = b.x; z[i] = b.z; w[i] = b.w; d[i] = b.d; h[i] = b.height;
    paths[i] = b.path;
    district[i] = b.district ?? dirname(b.path);
    byPath.set(b.path, i);
    if (b.height > maxHeight) maxHeight = b.height;
    minX = Math.min(minX, b.x - b.w / 2); maxX = Math.max(maxX, b.x + b.w / 2);
    minZ = Math.min(minZ, b.z - b.d / 2); maxZ = Math.max(maxZ, b.z + b.d / 2);
    const key = truncatePath(district[i]!, chunkDepth) || "(root)";
    let g = groups.get(key);
    if (!g) groups.set(key, (g = []));
    g.push(i);
  }
  if (n === 0) {
    const bb = layout.bounds;
    minX = bb.min_x; minZ = bb.min_z; maxX = bb.max_x; maxZ = bb.max_z;
  }

  const chunks: Chunk[] = [];
  const keys = [...groups.keys()].sort();
  for (const key of keys) {
    const members = groups.get(key)!;
    for (const [suffix, tile] of splitTiles(members, x, z, maxChunk)) {
      chunks.push(makeChunk(suffix ? `${key}#${suffix}` : key, key, tile, x, z, w, d, h));
    }
  }

  const chunkOf = new Int32Array(n).fill(-1);
  const slotOf = new Int32Array(n).fill(-1);
  chunks.forEach((c, ci) => c.order.forEach((b, s) => { chunkOf[b] = ci; slotOf[b] = s; }));

  return {
    count: n, paths, x, z, w, d, h, district, byPath, chunks, chunkOf, slotOf, maxHeight,
    bounds: { minX, minZ, maxX, maxZ },
  };
}

/** Split a member list into square-ish spatial tiles of at most maxChunk. */
function splitTiles(members: number[], x: Float32Array, z: Float32Array, maxChunk: number): [string, number[]][] {
  if (members.length <= maxChunk) return [["", members]];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const i of members) {
    x0 = Math.min(x0, x[i]!); x1 = Math.max(x1, x[i]!);
    z0 = Math.min(z0, z[i]!); z1 = Math.max(z1, z[i]!);
  }
  const k = Math.ceil(Math.sqrt(members.length / maxChunk) * 1.5);
  const sx = (x1 - x0) / k || 1, sz = (z1 - z0) / k || 1;
  const tiles = new Map<number, number[]>();
  for (const i of members) {
    const tx = Math.min(k - 1, Math.floor((x[i]! - x0) / sx));
    const tz = Math.min(k - 1, Math.floor((z[i]! - z0) / sz));
    const t = tz * k + tx;
    let arr = tiles.get(t);
    if (!arr) tiles.set(t, (arr = []));
    arr.push(i);
  }
  return [...tiles.keys()].sort((a, b) => a - b).map((t) => [String(t), tiles.get(t)!]);
}

function makeChunk(
  key: string, districtKey: string, members: number[],
  x: Float32Array, z: Float32Array, w: Float32Array, d: Float32Array, h: Float32Array,
): Chunk {
  const sorted = members.slice().sort((a, b) => {
    const pa = prominence(w[a]!, d[a]!, h[a]!), pb = prominence(w[b]!, d[b]!, h[b]!);
    return pb - pa || a - b;
  });
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity, maxY = 0;
  for (const i of sorted) {
    minX = Math.min(minX, x[i]! - w[i]! / 2); maxX = Math.max(maxX, x[i]! + w[i]! / 2);
    minZ = Math.min(minZ, z[i]! - d[i]! / 2); maxZ = Math.max(maxZ, z[i]! + d[i]! / 2);
    maxY = Math.max(maxY, h[i]!);
  }
  return { key, district: districtKey, order: Uint32Array.from(sorted), minX, minZ, maxX, maxZ, maxY };
}
