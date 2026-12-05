// CPU picking: a uniform grid over the ground plane; a ray walks the cells
// it crosses (2D DDA) and slab-tests only the boxes in them. 100k boxes pick
// in well under a millisecond, with no GPU readback. Pure math; unit-tested.
import type { CityIndex } from "./cityIndex";

export interface Ray3 { ox: number; oy: number; oz: number; dx: number; dy: number; dz: number }
export interface PickHit { index: number; t: number; point: [number, number, number] }

export class PickGrid {
  readonly cell: number;
  readonly nx: number;
  readonly nz: number;
  readonly x0: number;
  readonly z0: number;
  private start: Uint32Array; // CSR offsets, length nx*nz+1
  private items: Uint32Array;

  constructor(private index: CityIndex, targetPerCell = 8) {
    const { minX, minZ, maxX, maxZ } = index.bounds;
    const W = Math.max(maxX - minX, 1e-3), D = Math.max(maxZ - minZ, 1e-3);
    const cells = Math.max(1, Math.min(1 << 20, Math.ceil(index.count / targetPerCell)));
    this.cell = Math.sqrt((W * D) / cells) || 1;
    this.nx = Math.max(1, Math.ceil(W / this.cell));
    this.nz = Math.max(1, Math.ceil(D / this.cell));
    this.x0 = minX; this.z0 = minZ;
    const nc = this.nx * this.nz;
    const counts = new Uint32Array(nc + 1);
    this.forEachCell((_b, c) => { counts[c + 1]!++; });
    for (let c = 0; c < nc; c++) counts[c + 1]! += counts[c]!;
    this.start = counts;
    this.items = new Uint32Array(counts[nc]!);
    const fill = counts.slice(0, nc);
    this.forEachCell((b, c) => { this.items[fill[c]!++] = b; });
  }

  private cellRange(b: number): [number, number, number, number] {
    const ix = this.index;
    const cx0 = this.clampX(Math.floor((ix.x[b]! - ix.w[b]! / 2 - this.x0) / this.cell));
    const cx1 = this.clampX(Math.floor((ix.x[b]! + ix.w[b]! / 2 - this.x0) / this.cell));
    const cz0 = this.clampZ(Math.floor((ix.z[b]! - ix.d[b]! / 2 - this.z0) / this.cell));
    const cz1 = this.clampZ(Math.floor((ix.z[b]! + ix.d[b]! / 2 - this.z0) / this.cell));
    return [cx0, cx1, cz0, cz1];
  }

  private forEachCell(fn: (b: number, c: number) => void): void {
    for (let b = 0; b < this.index.count; b++) {
      const [cx0, cx1, cz0, cz1] = this.cellRange(b);
      for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) fn(b, cz * this.nx + cx);
    }
  }

  private clampX(c: number): number { return Math.min(this.nx - 1, Math.max(0, c)); }
  private clampZ(c: number): number { return Math.min(this.nz - 1, Math.max(0, c)); }

  /** Ray/box slab test against building b (box from y=0 to height*heightScale). */
  hitBox(b: number, r: Ray3, heightScale = 1): number {
    const ix = this.index;
    const hw = ix.w[b]! / 2, hd = ix.d[b]! / 2;
    return slab(r, ix.x[b]! - hw, ix.x[b]! + hw, 0, Math.max(ix.h[b]! * heightScale, 0.05), ix.z[b]! - hd, ix.z[b]! + hd);
  }

  /**
   * Nearest building hit by the ray, or null. `accept(i)` filters buildings
   * (e.g. ones hidden by LOD or by an overlay).
   */
  pick(r: Ray3, accept?: (i: number) => boolean, heightScale = 1): PickHit | null {
    const maxY = Math.max(this.index.maxHeight * heightScale, 0.05);
    // Clip the ray to the slab of the whole city.
    const W = this.nx * this.cell, D = this.nz * this.cell;
    let tmin = 0, tmax = Infinity;
    const clip = slabRange(r, this.x0, this.x0 + W, 0, maxY, this.z0, this.z0 + D);
    if (!clip) return null;
    [tmin, tmax] = clip;
    tmin = Math.max(tmin, 0);
    if (tmin > tmax) return null;

    // 2D DDA over cells from tmin to tmax.
    const px = r.ox + r.dx * tmin, pz = r.oz + r.dz * tmin;
    let cx = this.clampX(Math.floor((px - this.x0) / this.cell));
    let cz = this.clampZ(Math.floor((pz - this.z0) / this.cell));
    const stepX = r.dx > 0 ? 1 : -1, stepZ = r.dz > 0 ? 1 : -1;
    const nextBoundary = (c: number, step: number, o: number) => o + (step > 0 ? c + 1 : c) * this.cell;
    let tMaxX = r.dx !== 0 ? (nextBoundary(cx, stepX, this.x0) - r.ox) / r.dx : Infinity;
    let tMaxZ = r.dz !== 0 ? (nextBoundary(cz, stepZ, this.z0) - r.oz) / r.dz : Infinity;
    const tDeltaX = r.dx !== 0 ? this.cell / Math.abs(r.dx) : Infinity;
    const tDeltaZ = r.dz !== 0 ? this.cell / Math.abs(r.dz) : Infinity;

    let best = Infinity, bestI = -1;
    let tEnter = tmin;
    for (let guard = 0; guard < this.nx + this.nz + 2; guard++) {
      if (tEnter > best || tEnter > tmax) break;
      const c = cz * this.nx + cx;
      for (let k = this.start[c]!; k < this.start[c + 1]!; k++) {
        const b = this.items[k]!;
        const t = this.hitBox(b, r, heightScale);
        if (t >= 0 && (t < best || (t === best && b < bestI)) && (!accept || accept(b))) { best = t; bestI = b; }
      }
      if (tMaxX < tMaxZ) { tEnter = tMaxX; tMaxX += tDeltaX; cx += stepX; if (cx < 0 || cx >= this.nx) break; }
      else { tEnter = tMaxZ; tMaxZ += tDeltaZ; cz += stepZ; if (cz < 0 || cz >= this.nz) break; }
    }
    if (bestI < 0) return null;
    return { index: bestI, t: best, point: [r.ox + r.dx * best, r.oy + r.dy * best, r.oz + r.dz * best] };
  }

  /** Brute force reference (tests only). */
  pickBrute(r: Ray3, accept?: (i: number) => boolean): PickHit | null {
    let best = Infinity, bestI = -1;
    for (let b = 0; b < this.index.count; b++) {
      const t = this.hitBox(b, r);
      if (t >= 0 && (t < best || (t === best && b < bestI)) && (!accept || accept(b))) { best = t; bestI = b; }
    }
    return bestI < 0 ? null : { index: bestI, t: best, point: [r.ox + r.dx * best, r.oy + r.dy * best, r.oz + r.dz * best] };
  }
}

function slabRange(r: Ray3, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): [number, number] | null {
  let tn = -Infinity, tf = Infinity;
  const axes: [number, number, number, number][] = [[r.ox, r.dx, x0, x1], [r.oy, r.dy, y0, y1], [r.oz, r.dz, z0, z1]];
  for (const [o, dd, lo, hi] of axes) {
    if (dd === 0) { if (o < lo || o > hi) return null; continue; }
    let a = (lo - o) / dd, b = (hi - o) / dd;
    if (a > b) [a, b] = [b, a];
    tn = Math.max(tn, a); tf = Math.min(tf, b);
    if (tn > tf) return null;
  }
  return [tn, tf];
}

/** Entry distance of a ray into a box, or -1 if missed or behind. */
function slab(r: Ray3, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): number {
  const s = slabRange(r, x0, x1, y0, y1, z0, z1);
  if (!s || s[1] < 0) return -1;
  return Math.max(s[0], 0);
}
