// Pure data side of the 2D map: flat typed arrays, a uniform spatial grid for
// culling and picking, and one colour bucket per building. No DOM, no three.js,
// so it is unit-tested and benchmarked in node.
//
// Grid cells list their buildings largest first, so a level-of-detail query
// ("buildings at least s world units wide in this rectangle") stops early in
// every cell instead of scanning all 97k buildings.
import type { District, LayoutDoc } from "../shared/contracts";

export interface Rect { minX: number; minZ: number; maxX: number; maxZ: number }

export interface MapIndex {
  count: number;
  paths: string[];
  byPath: Map<string, number>;
  /** Footprint min/max corners per building (world units). */
  x0: Float32Array; z0: Float32Array; x1: Float32Array; z1: Float32Array;
  /** max(w, d): the LOD key. */
  size: Float32Array;
  /** Colour bucket per building, index into `palette`. */
  color: Uint16Array;
  palette: string[];
  /** Districts sorted by depth, then path (draw order). */
  districts: District[];
  districtByPath: Map<string, number>;
  bounds: Rect;
  grid: Grid;
}

export interface Grid {
  minX: number; minZ: number; cell: number; nx: number; nz: number;
  /** CSR: items of cell c are items[start[c] .. start[c+1]), largest first. */
  start: Uint32Array;
  items: Uint32Array;
}

/**
 * Same colours as T4's CityModel, so the 2D map matches the 3D city: the T26
 * subsystem palette of the theme in effect, with the same per-district jitter.
 */
export { subsystemColor } from "../design/scene";

import { subsystemColor } from "../design/scene";
import { theme } from "../design/theme";

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function dirname(path: string): string {
  const i = path.lastIndexOf("/");
  return i < 0 ? "" : path.slice(0, i);
}

const toLinear = (c: number) => (c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4));
const toSRGB = (c: number) => (c < 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 0.41666) - 0.055);

/**
 * CSS colour for a hex colour with lightness offset, computed like T4's
 * `new THREE.Color(hex).offsetHSL(0, 0, dl)`: three.js works in linear sRGB, so
 * the HSL offset is applied to linear values and the result converted back.
 */
export function shade(hex: number, dl: number): string {
  const r = toLinear(((hex >> 16) & 255) / 255), g = toLinear(((hex >> 8) & 255) / 255), b = toLinear((hex & 255) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l <= 0.5 ? d / (max + min) : d / (2 - max - min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  const l2 = Math.min(1, Math.max(0, l + dl));
  const q = l2 <= 0.5 ? l2 * (1 + s) : l2 + s - l2 * s, p = 2 * l2 - q;
  const hue = (t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * 6 * (2 / 3 - t) : p;
  };
  const out = [hue(h + 1 / 3), hue(h), hue(h - 1 / 3)].map((c) => Math.round(Math.min(1, Math.max(0, toSRGB(c))) * 255));
  return "#" + out.map((c) => c.toString(16).padStart(2, "0")).join("");
}

export interface MapIndexOptions {
  /** Target average buildings per grid cell (default 24). */
  perCell?: number;
}

export function buildMapIndex(layout: LayoutDoc, opts: MapIndexOptions = {}): MapIndex {
  const bs = layout.buildings;
  const n = bs.length;
  const x0 = new Float32Array(n), z0 = new Float32Array(n), x1 = new Float32Array(n), z1 = new Float32Array(n);
  const size = new Float32Array(n);
  const color = new Uint16Array(n);
  const paths: string[] = new Array(n);
  const byPath = new Map<string, number>();

  const districts = layout.districts.slice().sort((a, b) => a.depth - b.depth || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const districtByPath = new Map<string, number>();
  districts.forEach((d, k) => districtByPath.set(d.path, k));

  // Colour: hue from the top-level district, lightness jitter from the district.
  const topCache = new Map<string, string>();
  const topOf = (dist: string, path: string): string => {
    let t = topCache.get(dist);
    if (t !== undefined) return t;
    let p = dist;
    t = "";
    while (p) {
      const k = districtByPath.get(p);
      if (k !== undefined && districts[k]!.depth <= 1) { t = p; break; }
      const up = p.lastIndexOf("/");
      if (up < 0) { t = (dist || path).split("/")[0]!; break; }
      p = p.slice(0, up);
    }
    if (!t) t = (dist || path).split("/")[0]!;
    topCache.set(dist, t);
    return t;
  };
  const palette: string[] = [];
  const bucketOf = new Map<number, number>();
  const th = theme();

  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    const b = bs[i]!;
    paths[i] = b.path;
    byPath.set(b.path, i);
    x0[i] = b.x - b.w / 2; x1[i] = b.x + b.w / 2;
    z0[i] = b.z - b.d / 2; z1[i] = b.z + b.d / 2;
    size[i] = Math.max(b.w, b.d);
    if (x0[i]! < minX) minX = x0[i]!;
    if (z0[i]! < minZ) minZ = z0[i]!;
    if (x1[i]! > maxX) maxX = x1[i]!;
    if (z1[i]! > maxZ) maxZ = z1[i]!;
    const dist = b.district ?? dirname(b.path);
    const base = subsystemColor(topOf(dist, b.path), th);
    const ji = hash(dist) % 17;
    const key = base * 17 + ji;
    let c = bucketOf.get(key);
    if (c === undefined) {
      c = palette.length;
      palette.push(shade(base, ((ji - 8) / 8) * th.scene.jitter));
      bucketOf.set(key, c);
    }
    color[i] = c;
  }
  const lb = layout.bounds;
  minX = Math.min(minX, lb.min_x); minZ = Math.min(minZ, lb.min_z);
  maxX = Math.max(maxX, lb.max_x); maxZ = Math.max(maxZ, lb.max_z);
  if (!Number.isFinite(minX)) { minX = 0; minZ = 0; maxX = 1; maxZ = 1; }
  const bounds = { minX, minZ, maxX, maxZ };

  const grid = buildGrid(bounds, n, x0, z0, x1, z1, size, opts.perCell ?? 24);
  return { count: n, paths, byPath, x0, z0, x1, z1, size, color, palette, districts, districtByPath, bounds, grid };
}

function buildGrid(
  b: Rect, n: number, x0: Float32Array, z0: Float32Array, x1: Float32Array, z1: Float32Array,
  size: Float32Array, perCell: number,
): Grid {
  const area = Math.max(1e-6, (b.maxX - b.minX) * (b.maxZ - b.minZ));
  const cell = Math.max(1, Math.sqrt((area * perCell) / Math.max(1, n)));
  const nx = Math.max(1, Math.ceil((b.maxX - b.minX) / cell));
  const nz = Math.max(1, Math.ceil((b.maxZ - b.minZ) / cell));
  const cells = nx * nz;
  const cx = (v: number) => Math.min(nx - 1, Math.max(0, Math.floor((v - b.minX) / cell)));
  const cz = (v: number) => Math.min(nz - 1, Math.max(0, Math.floor((v - b.minZ) / cell)));
  const counts = new Uint32Array(cells + 1);
  for (let i = 0; i < n; i++) {
    for (let j = cz(z0[i]!); j <= cz(z1[i]!); j++) for (let k = cx(x0[i]!); k <= cx(x1[i]!); k++) counts[j * nx + k]!++;
  }
  const start = new Uint32Array(cells + 1);
  for (let c = 0; c < cells; c++) start[c + 1] = start[c]! + counts[c]!;
  const fill = start.slice(0, cells);
  const items = new Uint32Array(start[cells]!);
  // Insert largest first, so each cell's list ends up sorted by size (desc).
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => size[b]! - size[a]! || a - b);
  for (const i of order) {
    for (let j = cz(z0[i]!); j <= cz(z1[i]!); j++) for (let k = cx(x0[i]!); k <= cx(x1[i]!); k++) items[fill[j * nx + k]!++] = i;
  }
  return { minX: b.minX, minZ: b.minZ, cell, nx, nz, start, items };
}

/**
 * Buildings overlapping `r` with size >= minSize, written into `out` (deduplicated).
 * `stamp` is a per-building scratch array; pass the same one with a fresh `tick` each call.
 * Returns how many were written.
 */
export function queryBuildings(
  ix: MapIndex, r: Rect, minSize: number, out: Uint32Array, stamp: Uint32Array, tick: number,
): number {
  const g = ix.grid;
  const kx0 = Math.max(0, Math.floor((r.minX - g.minX) / g.cell));
  const kx1 = Math.min(g.nx - 1, Math.floor((r.maxX - g.minX) / g.cell));
  const kz0 = Math.max(0, Math.floor((r.minZ - g.minZ) / g.cell));
  const kz1 = Math.min(g.nz - 1, Math.floor((r.maxZ - g.minZ) / g.cell));
  let m = 0;
  for (let j = kz0; j <= kz1; j++) {
    for (let k = kx0; k <= kx1; k++) {
      const c = j * g.nx + k;
      const end = g.start[c + 1]!;
      for (let p = g.start[c]!; p < end; p++) {
        const i = g.items[p]!;
        if (ix.size[i]! < minSize) break;
        if (stamp[i] === tick) continue;
        stamp[i] = tick;
        if (ix.x1[i]! < r.minX || ix.x0[i]! > r.maxX || ix.z1[i]! < r.minZ || ix.z0[i]! > r.maxZ) continue;
        out[m++] = i;
      }
    }
  }
  return m;
}

/** Building containing world point (x, z), or -1. */
export function buildingAt(ix: MapIndex, x: number, z: number): number {
  const g = ix.grid;
  const k = Math.floor((x - g.minX) / g.cell), j = Math.floor((z - g.minZ) / g.cell);
  if (k < 0 || j < 0 || k >= g.nx || j >= g.nz) return -1;
  const c = j * g.nx + k;
  for (let p = g.start[c]!; p < g.start[c + 1]!; p++) {
    const i = g.items[p]!;
    if (x >= ix.x0[i]! && x <= ix.x1[i]! && z >= ix.z0[i]! && z <= ix.z1[i]!) return i;
  }
  return -1;
}

/** Deepest district plot containing (x, z), as an index into ix.districts, or -1. */
export function districtAt(ix: MapIndex, x: number, z: number): number {
  let best = -1;
  for (let k = ix.districts.length - 1; k >= 0; k--) {
    const d = ix.districts[k]!;
    if (x >= d.x && x <= d.x + d.w && z >= d.z && z <= d.z + d.d) {
      if (best < 0 || d.depth > ix.districts[best]!.depth) best = k;
      // Sorted by depth: the first hit from the end is the deepest.
      break;
    }
  }
  return best;
}

/** World rectangle of a file or dir path, or null. */
export function rectOfPath(ix: MapIndex, kind: "file" | "dir", path: string): Rect | null {
  if (kind === "file") {
    const i = ix.byPath.get(path);
    if (i === undefined) return null;
    return { minX: ix.x0[i]!, minZ: ix.z0[i]!, maxX: ix.x1[i]!, maxZ: ix.z1[i]! };
  }
  const k = ix.districtByPath.get(path);
  if (k === undefined) return null;
  const d = ix.districts[k]!;
  return { minX: d.x, minZ: d.z, maxX: d.x + d.w, maxZ: d.z + d.d };
}
