// three.js: routed roads -> two LineSegments (solid and dashed), one draw call each.
// Never touches building colours; everything lives in the overlay group.
// depthTest is off so roads stay visible through tall buildings (x-ray).
//
// Colour: orange = calls out of the focus side, cyan = calls into it. Each road
// fades from dim at the caller end to full at the callee end, so direction reads
// without arrowheads. Further hops are dimmer; busier roads are brighter.
// Dashed: indirect edges that are still `unconfirmed` (calls.schema.json).

import * as THREE from "three";
import type { RoutedRoad } from "./routing";
import { refInt } from "../design/scene";
import { theme } from "../design/theme";

/** Road colours from the T26 tokens (ramps.roads) of the theme in effect. */
export const COLORS = {
  get out(): number { return refInt(theme().ramps.roads.out); },
  get in(): number { return refInt(theme().ramps.roads.in); },
};

export interface RoadLayerStats {
  solid: number;
  dashed: number;
  segments: number;
}

export interface RoadLayerOptions {
  /** World length of one dash (and gap is 0.6 of it). */
  dashSize?: number;
}

/** True when a road must be drawn dashed. */
export function isDashed(r: RoutedRoad): boolean {
  return r.road.kind === "indirect" && r.road.confidence === "unconfirmed";
}

/** Brightness factor for a road: by hop and by call count. Range about 0.35..1. */
export function roadIntensity(hop: number, calls: number): number {
  const byHop = hop <= 1 ? 1 : hop === 2 ? 0.6 : 0.4;
  const byCalls = Math.min(1, 0.7 + 0.1 * Math.log2(Math.max(1, calls)));
  return byHop * byCalls;
}

export class RoadLayer {
  readonly group = new THREE.Group();
  readonly solid: THREE.LineSegments;
  readonly dashed: THREE.LineSegments;
  private solidMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false });
  private dashedMat: THREE.LineDashedMaterial;
  stats: RoadLayerStats = { solid: 0, dashed: 0, segments: 0 };

  constructor(opts: RoadLayerOptions = {}) {
    const dash = opts.dashSize ?? 1;
    this.dashedMat = new THREE.LineDashedMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, dashSize: dash, gapSize: dash * 0.6 });
    this.group.name = "T10.roads";
    this.solid = new THREE.LineSegments(new THREE.BufferGeometry(), this.solidMat);
    this.solid.name = "T10.roads.solid";
    this.dashed = new THREE.LineSegments(new THREE.BufferGeometry(), this.dashedMat);
    this.dashed.name = "T10.roads.dashed";
    for (const l of [this.solid, this.dashed]) {
      l.renderOrder = 5;
      l.frustumCulled = false;
      this.group.add(l);
    }
  }

  setDashSize(d: number): void {
    this.dashedMat.dashSize = d;
    this.dashedMat.gapSize = d * 0.6;
  }

  set(routed: readonly RoutedRoad[]): void {
    const solid = routed.filter((r) => !isDashed(r));
    const dashed = routed.filter(isDashed);
    replaceGeometry(this.solid, build(solid, false));
    replaceGeometry(this.dashed, build(dashed, true));
    this.stats = {
      solid: solid.length,
      dashed: dashed.length,
      segments: this.solid.geometry.getAttribute("position").count / 2 + this.dashed.geometry.getAttribute("position").count / 2,
    };
  }

  clear(): void {
    this.set([]);
  }

  dispose(): void {
    this.solid.geometry.dispose();
    this.dashed.geometry.dispose();
    this.solidMat.dispose();
    this.dashedMat.dispose();
    this.group.removeFromParent();
  }
}

function replaceGeometry(l: THREE.LineSegments, g: THREE.BufferGeometry): void {
  l.geometry.dispose();
  l.geometry = g;
}

/** Segment pairs, per-vertex colours, and (for dashes) a lineDistance that restarts at each road. */
function build(roads: readonly RoutedRoad[], withDistance: boolean): THREE.BufferGeometry {
  let segs = 0;
  for (const r of roads) segs += r.points.length / 3 - 1;
  const pos = new Float32Array(segs * 6);
  const col = new Float32Array(segs * 6);
  const dist = withDistance ? new Float32Array(segs * 2) : null;
  const c = new THREE.Color();
  let v = 0;
  for (const r of roads) {
    const p = r.points;
    const n = p.length / 3;
    const base = new THREE.Color(COLORS[r.road.dir]).multiplyScalar(roadIntensity(r.road.hop, r.road.calls));
    let acc = 0;
    for (let i = 0; i < n - 1; i++) {
      for (const j of [i, i + 1]) {
        pos[v * 3] = p[j * 3]!; pos[v * 3 + 1] = p[j * 3 + 1]!; pos[v * 3 + 2] = p[j * 3 + 2]!;
        c.copy(base).multiplyScalar(0.35 + 0.65 * (j / (n - 1)));
        col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
        if (dist) {
          if (j === i + 1) acc += Math.hypot(p[j * 3]! - p[i * 3]!, p[j * 3 + 1]! - p[i * 3 + 1]!, p[j * 3 + 2]! - p[i * 3 + 2]!);
          dist[v] = acc;
        }
        v++;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  if (dist) g.setAttribute("lineDistance", new THREE.BufferAttribute(dist, 1));
  return g;
}
