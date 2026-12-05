// Which districts get a signboard this frame. Pure (no three.js), so it is unit-tested.
//
// Level of detail: a district is a candidate only when its footprint spans at
// least `minPx` on screen. Candidates are taken largest first; a board is dropped
// when its screen rectangle overlaps one already placed, or when an ancestor
// district with the same owner already has a board (signboards mark where
// ownership changes). Large districts get the detailed board, smaller ones the
// two-line board. At most `maxBoards` are placed.

export interface Candidate {
  /** Index into layout.districts. */
  k: number;
  path: string;
  /** Index of the nearest ancestor candidate, or -1. */
  parent: number;
  /** Owner key (OwnerBoard.key). */
  key: string;
  /** Anchor: district centre on the ground, board above `y`. */
  x: number; z: number; y: number;
  /** World footprint size used for LOD: max(w, d). */
  size: number;
}

export interface ScreenPoint {
  /** CSS px from the viewport's left/top. */
  sx: number; sy: number;
  /** Distance along the view direction (> 0 in front of the camera). */
  depth: number;
}

export type Project = (x: number, y: number, z: number) => ScreenPoint | null;

export interface PlaceParams {
  viewportW: number;
  viewportH: number;
  /** Viewport px per world unit at depth 1: viewportH / (2 tan(fov / 2)). */
  focalPx: number;
  /** A district needs at least this many px of footprint to get a board. */
  minPx: number;
  /** ...and this many for the detailed board. */
  detailPx: number;
  maxBoards: number;
  /** Gap kept between boards, px. */
  pad: number;
  /** Board size in px for candidate c. */
  measure(c: Candidate, detail: boolean): { w: number; h: number };
  /** Always place this candidate index (selected district) if it is in view, detailed. */
  forced?: number;
}

export interface Placed {
  c: number;
  detail: boolean;
  /** Screen rectangle, CSS px. The board's bottom centre sits on the anchor. */
  x0: number; y0: number; x1: number; y1: number;
  px: number;
}

export function placeBoards(cands: readonly Candidate[], project: Project, p: PlaceParams): Placed[] {
  const pending: { c: number; px: number; pt: ScreenPoint }[] = [];
  for (let c = 0; c < cands.length; c++) {
    const cand = cands[c]!;
    const pt = project(cand.x, cand.y, cand.z);
    if (!pt || pt.depth <= 0) continue;
    const px = (cand.size * p.focalPx) / pt.depth;
    if (px < p.minPx && c !== p.forced) continue;
    // anchor must be on screen (with a small margin)
    if (pt.sx < -20 || pt.sx > p.viewportW + 20 || pt.sy < -20 || pt.sy > p.viewportH + 20) continue;
    pending.push({ c, px, pt });
  }
  pending.sort((a, b) => (b.c === p.forced ? 1 : 0) - (a.c === p.forced ? 1 : 0) || b.px - a.px || a.c - b.c);

  const placed: Placed[] = [];
  const shown = new Set<number>();
  for (const q of pending) {
    if (placed.length >= p.maxBoards) break;
    const cand = cands[q.c]!;
    const forced = q.c === p.forced;
    if (!forced && ancestorHasKey(cands, shown, cand)) continue;
    const detail = forced || q.px >= p.detailPx;
    let r = rectFor(q.pt, p.measure(cand, detail));
    if (!forced && overlapsAny(placed, r, p.pad)) {
      if (!detail) continue;
      // try the compact board before giving up
      r = rectFor(q.pt, p.measure(cand, false));
      if (overlapsAny(placed, r, p.pad)) continue;
      placed.push({ c: q.c, detail: false, ...r, px: q.px });
    } else {
      placed.push({ c: q.c, detail, ...r, px: q.px });
    }
    shown.add(q.c);
  }
  return placed;
}

function rectFor(pt: ScreenPoint, s: { w: number; h: number }) {
  return { x0: pt.sx - s.w / 2, x1: pt.sx + s.w / 2, y0: pt.sy - s.h, y1: pt.sy };
}

function overlapsAny(placed: readonly Placed[], r: { x0: number; y0: number; x1: number; y1: number }, pad: number): boolean {
  for (const o of placed) {
    if (r.x0 < o.x1 + pad && r.x1 > o.x0 - pad && r.y0 < o.y1 + pad && r.y1 > o.y0 - pad) return true;
  }
  return false;
}

function ancestorHasKey(cands: readonly Candidate[], shown: ReadonlySet<number>, cand: Candidate): boolean {
  for (let a = cand.parent; a >= 0; a = cands[a]!.parent) {
    if (shown.has(a) && cands[a]!.key === cand.key) return true;
  }
  return false;
}

/** Index of the nearest ancestor path in `byPath`, or -1. */
export function nearestAncestor(path: string, byPath: ReadonlyMap<string, number>): number {
  let p = path;
  for (;;) {
    const i = p.lastIndexOf("/");
    if (i < 0) return -1;
    p = p.slice(0, i);
    const k = byPath.get(p);
    if (k !== undefined) return k;
  }
}
