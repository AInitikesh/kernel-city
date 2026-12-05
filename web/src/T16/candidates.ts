// Signboard candidates for a layout: one per district that tree.json knows,
// anchored over the district centre, above the tallest roof inside it but never
// higher than MAX_LIFT x the district's size (one tower in a big district would
// otherwise push the board off screen; boards draw over buildings anyway). Pure.

import type { LayoutDoc } from "../shared/contracts";
import type { OwnersIndex } from "./owners";
import { nearestAncestor, type Candidate } from "./placement";

/** Highest a board anchor goes, as a fraction of the district footprint size. */
export const MAX_LIFT = 0.06;

export interface BuildingHeights {
  /** Building height per layout.buildings index. */
  h: ArrayLike<number>;
  /** Enclosing district path per building. */
  district: readonly string[];
}

export function buildCandidates(layout: LayoutDoc, heights: BuildingHeights, owners: OwnersIndex): Candidate[] {
  const ds = layout.districts;
  const byPath = new Map<string, number>();
  ds.forEach((d, k) => byPath.set(d.path, k));

  // tallest roof per district, then folded into ancestors (deepest first)
  const roof = new Float64Array(ds.length);
  for (let i = 0; i < heights.district.length; i++) {
    let k = byPath.get(heights.district[i]!);
    if (k === undefined) k = nearestAncestor(heights.district[i]! + "/x", byPath);
    if (k >= 0 && heights.h[i]! > roof[k]!) roof[k] = heights.h[i]!;
  }
  const parentOf = ds.map((d) => nearestAncestor(d.path, byPath));
  const order = ds.map((_, k) => k).sort((a, b) => ds[b]!.depth - ds[a]!.depth);
  for (const k of order) {
    const p = parentOf[k]!;
    if (p >= 0 && roof[k]! > roof[p]!) roof[p] = roof[k]!;
  }

  // candidates: districts that tree.json has a board for
  const cand: Candidate[] = [];
  const candOf = new Int32Array(ds.length).fill(-1);
  for (let k = 0; k < ds.length; k++) {
    const d = ds[k]!;
    const b = owners.board(d.path);
    if (!b) continue;
    const size = Math.max(d.w, d.d);
    candOf[k] = cand.length;
    cand.push({
      k, path: d.path, parent: -1, key: b.key,
      x: d.x + d.w / 2, z: d.z + d.d / 2, y: Math.min(roof[k]!, size * MAX_LIFT) + size * 0.03,
      size,
    });
  }
  for (const c of cand) {
    for (let p = parentOf[c.k]!; p >= 0; p = parentOf[p]!) {
      if (candOf[p]! >= 0) { c.parent = candOf[p]!; break; }
    }
  }
  return cand;
}
