// Level of detail by district chunk. Each chunk's buildings are stored most
// prominent first, so LOD is just "draw the first k": k is the number of
// buildings whose projected size, seen from the chunk's nearest point, is at
// least minPixels. Pure math; unit-tested.
import { prominence, type CityIndex } from "./cityIndex";

export interface LodParams {
  /** Buildings smaller than this on screen (px) are dropped. 0 disables LOD. */
  minPixels: number;
  /** Viewport height in px and vertical field of view in degrees. */
  viewportHeight: number;
  fovDeg: number;
  /** Always keep at least this many per chunk (the landmarks). */
  minKeep: number;
}

export const DEFAULT_LOD: LodParams = { minPixels: 1.5, viewportHeight: 1080, fovDeg: 50, minKeep: 8 };

/** Per chunk: prominence values in render order (descending). */
export function chunkProminence(index: CityIndex): Float32Array[] {
  return index.chunks.map((c) => {
    const p = new Float32Array(c.order.length);
    c.order.forEach((b, s) => { p[s] = prominence(index.w[b]!, index.d[b]!, index.h[b]!); });
    return p;
  });
}

/** Distance from a point to an axis-aligned box [minX..maxX]x[0..maxY]x[minZ..maxZ]. */
export function distanceToBox(
  px: number, py: number, pz: number,
  minX: number, maxX: number, maxY: number, minZ: number, maxZ: number,
): number {
  const dx = Math.max(minX - px, 0, px - maxX);
  const dy = Math.max(0 - py, 0, py - maxY);
  const dz = Math.max(minZ - pz, 0, pz - maxZ);
  return Math.hypot(dx, dy, dz);
}

/** Number of leading buildings to draw for a chunk at the given distance. */
export function visibleCount(prom: Float32Array, distance: number, p: LodParams): number {
  const n = prom.length;
  if (p.minPixels <= 0 || distance <= 0) return n;
  // projected px = prominence * focal / distance, focal = (H/2) / tan(fov/2)
  const focal = p.viewportHeight / 2 / Math.tan((p.fovDeg * Math.PI) / 360);
  const threshold = (p.minPixels * distance) / focal;
  // prom is descending: binary search for the first value below threshold
  let lo = 0, hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (prom[mid]! >= threshold) lo = mid + 1;
    else hi = mid;
  }
  return Math.min(n, Math.max(lo, p.minKeep));
}
