// Pure: turns roads into 3D polylines over the city. No three.js.
//
// - A road between two buildings is a raised arc (quadratic Bezier) from roof to roof.
//   Higher for longer roads, so long roads pass over short ones.
// - A road inside one file (caller and callee in the same file) is a small loop
//   over the roof: "out" loops stand in the x-y plane, "in" loops in z-y.
// - Edge bundling for busy files: when a file has at least `bundleThreshold`
//   roads in the current set, every road touching it is routed through the
//   district hierarchy (Holten 2006, hierarchical edge bundling): the control
//   polygon goes from the caller up through its districts' centres to just
//   below the lowest common ancestor, then down the callee's districts. The
//   polygon is straightened by `beta` and drawn as a clamped uniform cubic
//   B-spline. Roads from one busy file then share a trunk and fan out near
//   their targets.

import type { LayoutDoc } from "../shared/contracts";
import type { Road } from "./roads";
import { roadDegree } from "./roads";

export interface Anchor {
  /** Roof centre. */
  x: number;
  y: number;
  z: number;
  /** Footprint, for loop size. */
  w: number;
  d: number;
}

export type AnchorFn = (path: string) => Anchor | null;

export interface RouteOptions {
  /** A file with at least this many roads gets its roads bundled. 0 disables bundling. */
  bundleThreshold?: number;
  /** Bundling strength, 0 = straight, 1 = follows the hierarchy exactly. */
  beta?: number;
}

export const DEFAULT_ROUTE: Required<RouteOptions> = { bundleThreshold: 12, beta: 0.85 };

export type RouteShape = "arc" | "loop" | "bundled";

export interface RoutedRoad {
  road: Road;
  shape: RouteShape;
  /** Flat xyz polyline, at least 2 points. */
  points: Float32Array;
}

export interface RouteResult {
  routed: RoutedRoad[];
  /** Roads with an end that has no building in the layout. */
  missing: number;
  /** Files whose roads were bundled. */
  busyFiles: string[];
}

interface DistrictPt {
  cx: number;
  cz: number;
  depth: number;
}

type P3 = [number, number, number];

export class Router {
  readonly opts: Required<RouteOptions>;
  private districts = new Map<string, DistrictPt>();
  private maxDepth = 0;
  private diag: number;
  private maxHeight: number;

  constructor(layout: LayoutDoc, private anchor: AnchorFn, opts: RouteOptions = {}) {
    this.opts = { ...DEFAULT_ROUTE, ...opts };
    for (const d of layout.districts) {
      this.districts.set(d.path, { cx: d.x + d.w / 2, cz: d.z + d.d / 2, depth: d.depth });
      this.maxDepth = Math.max(this.maxDepth, d.depth);
    }
    const b = layout.bounds;
    this.diag = Math.max(1, Math.hypot(b.max_x - b.min_x, b.max_z - b.min_z));
    let mh = 0;
    for (const bl of layout.buildings) mh = Math.max(mh, bl.height);
    this.maxHeight = mh;
  }

  route(roads: readonly Road[]): RouteResult {
    const t = this.opts.bundleThreshold;
    const deg = roadDegree(roads);
    const busy = new Set<string>();
    if (t > 0) for (const [f, n] of deg) if (n >= t) busy.add(f);
    const routed: RoutedRoad[] = [];
    let missing = 0;
    for (const road of roads) {
      const a = this.anchor(road.from);
      const b = this.anchor(road.to);
      if (!a || !b) { missing++; continue; }
      if (road.from === road.to) {
        routed.push({ road, shape: "loop", points: this.loop(a, road.dir === "out" ? 0 : 1) });
      } else if (busy.has(road.from) || busy.has(road.to)) {
        const poly = this.controlPolygon(road.from, a, road.to, b);
        if (poly.length > 2) routed.push({ road, shape: "bundled", points: bspline(straighten(poly, this.opts.beta), this.segmentsFor(a, b)) });
        else routed.push({ road, shape: "arc", points: this.arc(a, b) });
      } else {
        routed.push({ road, shape: "arc", points: this.arc(a, b) });
      }
    }
    return { routed, missing, busyFiles: [...busy].sort() };
  }

  /** Ancestor districts of a file path that exist in the layout, deepest first. */
  chain(path: string): string[] {
    const out: string[] = [];
    let p = path;
    for (;;) {
      const i = p.lastIndexOf("/");
      if (i < 0) break;
      p = p.slice(0, i);
      if (this.districts.has(p)) out.push(p);
    }
    return out;
  }

  /** Caller roof, its districts below the LCA, the callee's districts below the LCA, callee roof. */
  controlPolygon(from: string, a: Anchor, to: string, b: Anchor): P3[] {
    const ca = this.chain(from);
    const cb = this.chain(to);
    const inB = new Set(cb);
    const lca = ca.find((d) => inB.has(d));
    const up = lca === undefined ? ca : ca.slice(0, ca.indexOf(lca));
    const down = (lca === undefined ? cb : cb.slice(0, cb.indexOf(lca))).reverse();
    const pts: P3[] = [[a.x, a.y, a.z]];
    for (const d of [...up, ...down]) pts.push(this.districtPoint(d));
    pts.push([b.x, b.y, b.z]);
    return pts;
  }

  private districtPoint(path: string): P3 {
    const d = this.districts.get(path)!;
    // Above the tallest building; higher-level districts a little higher, so trunks pass over branches.
    const base = this.maxHeight * 1.05 + this.diag * 0.01;
    return [d.cx, base + this.diag * 0.012 * (this.maxDepth - d.depth), d.cz];
  }

  private segmentsFor(a: Anchor, b: Anchor): number {
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    return Math.max(8, Math.min(48, Math.ceil(dist / (this.diag / 64))));
  }

  arc(a: Anchor, b: Anchor): Float32Array {
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const top = Math.max(a.y, b.y) + dist * 0.35 + this.diag * 0.004;
    // Quadratic Bezier with control point at mid, raised so the apex is at `top`.
    const cx = (a.x + b.x) / 2;
    const cz = (a.z + b.z) / 2;
    const cy = 2 * top - (a.y + b.y) / 2;
    const n = this.segmentsFor(a, b);
    const out = new Float32Array((n + 1) * 3);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      out[i * 3] = u * u * a.x + 2 * u * t * cx + t * t * b.x;
      out[i * 3 + 1] = u * u * a.y + 2 * u * t * cy + t * t * b.y;
      out[i * 3 + 2] = u * u * a.z + 2 * u * t * cz + t * t * b.z;
    }
    return out;
  }

  loop(a: Anchor, plane: 0 | 1): Float32Array {
    const r = Math.max(Math.min(a.w, a.d) * 0.35, this.diag * 0.001);
    const n = 12;
    const out = new Float32Array((n + 1) * 3);
    for (let i = 0; i <= n; i++) {
      const ang = (Math.PI * i) / n;
      const off = -r * Math.cos(ang);
      out[i * 3] = a.x + (plane === 0 ? off : 0);
      out[i * 3 + 1] = a.y + r * 1.4 * Math.sin(ang);
      out[i * 3 + 2] = a.z + (plane === 1 ? off : 0);
    }
    return out;
  }
}

/** Holten's straightening: P_i' = beta * P_i + (1 - beta) * (P_0 + i/(n-1) * (P_last - P_0)). */
export function straighten(pts: P3[], beta: number): P3[] {
  const n = pts.length;
  const p0 = pts[0]!;
  const pn = pts[n - 1]!;
  return pts.map((p, i) => {
    const t = i / (n - 1);
    return [0, 1, 2].map((k) => beta * p[k]! + (1 - beta) * (p0[k]! + t * (pn[k]! - p0[k]!))) as P3;
  });
}

/** Clamped uniform cubic B-spline through the end points, `segments` samples in total (approx.). */
export function bspline(ctrl: P3[], segments: number): Float32Array {
  const c = [ctrl[0]!, ctrl[0]!, ...ctrl, ctrl[ctrl.length - 1]!, ctrl[ctrl.length - 1]!];
  const spans = c.length - 3;
  const per = Math.max(2, Math.ceil(segments / spans));
  const out: number[] = [];
  for (let s = 0; s < spans; s++) {
    const [p0, p1, p2, p3] = [c[s]!, c[s + 1]!, c[s + 2]!, c[s + 3]!];
    for (let j = s === 0 ? 0 : 1; j <= per; j++) {
      const t = j / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const b0 = (1 - t) ** 3 / 6;
      const b1 = (3 * t3 - 6 * t2 + 4) / 6;
      const b2 = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
      const b3 = t3 / 6;
      for (let k = 0; k < 3; k++) out.push(b0 * p0[k]! + b1 * p1[k]! + b2 * p2[k]! + b3 * p3[k]!);
    }
  }
  return new Float32Array(out);
}
