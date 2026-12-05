// Pure 2D camera: world (x, z) <-> canvas pixels. Shared by the map and the graph.
import type { Rect } from "./mapIndex";

export interface View {
  /** World point at the canvas centre. */
  cx: number;
  cz: number;
  /** Canvas pixels per world unit (device pixels). */
  scale: number;
  /** Canvas size in device pixels. */
  w: number;
  h: number;
}

export function toScreen(v: View, x: number, z: number): [number, number] {
  return [(x - v.cx) * v.scale + v.w / 2, (z - v.cz) * v.scale + v.h / 2];
}

export function toWorld(v: View, sx: number, sy: number): [number, number] {
  return [(sx - v.w / 2) / v.scale + v.cx, (sy - v.h / 2) / v.scale + v.cz];
}

/** World rectangle visible in the view. */
export function visibleRect(v: View): Rect {
  const hw = v.w / 2 / v.scale, hh = v.h / 2 / v.scale;
  return { minX: v.cx - hw, minZ: v.cz - hh, maxX: v.cx + hw, maxZ: v.cz + hh };
}

/** View that fits `r` with `margin` (fraction of the canvas) on each side. */
export function fitRect(r: Rect, w: number, h: number, margin = 0.06, maxScale = Infinity): View {
  const rw = Math.max(1e-6, r.maxX - r.minX), rh = Math.max(1e-6, r.maxZ - r.minZ);
  const s = Math.min((w * (1 - 2 * margin)) / rw, (h * (1 - 2 * margin)) / rh, maxScale);
  return { cx: (r.minX + r.maxX) / 2, cz: (r.minZ + r.maxZ) / 2, scale: Math.max(1e-6, s), w, h };
}

/** Zoom by `factor` keeping the world point under screen (sx, sy) fixed. */
export function zoomAt(v: View, sx: number, sy: number, factor: number, minScale = 0, maxScale = Infinity): View {
  const scale = Math.min(maxScale, Math.max(minScale, v.scale * factor));
  const [wx, wz] = toWorld(v, sx, sy);
  return { ...v, scale, cx: wx - (sx - v.w / 2) / scale, cz: wz - (sy - v.h / 2) / scale };
}

export function panBy(v: View, dx: number, dy: number): View {
  return { ...v, cx: v.cx - dx / v.scale, cz: v.cz - dy / v.scale };
}

/** Interpolate two views; scale is interpolated in log space. t in [0, 1]. */
export function lerpView(a: View, b: View, t: number): View {
  const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  return {
    cx: a.cx + (b.cx - a.cx) * e,
    cz: a.cz + (b.cz - a.cz) * e,
    scale: Math.exp(Math.log(a.scale) + (Math.log(b.scale) - Math.log(a.scale)) * e),
    w: b.w, h: b.h,
  };
}
