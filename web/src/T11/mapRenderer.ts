// Draws the 2D map into any Canvas 2D-like context. No DOM access here, so a
// counting mock context lets node tests and the benchmark see how much work a
// frame does.
//
// Level of detail:
//  - Zoomed out (scale <= the overview bitmap's scale): one drawImage of a
//    prerendered overview of every plot and building. Constant cost per frame.
//  - Zoomed in: only buildings in the viewport (grid culling) that are at least
//    `lodPixels` wide on screen, batched into one path per colour.
//  - District plots are drawn when at least `minPlotPx` wide; labels when the
//    plot is wide enough for its name.
import { intCss, mixInt, sceneCss, sceneInts } from "../design/scene";
import { queryBuildings, type MapIndex, type Rect } from "./mapIndex";
import { toScreen, visibleRect, type View } from "./viewport";

/** The subset of CanvasRenderingContext2D the map uses. */
export interface Ctx2D {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  font: string;
  textBaseline: CanvasTextBaseline;
  globalAlpha: number;
  imageSmoothingEnabled: boolean;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  rect(x: number, y: number, w: number, h: number): void;
  fill(): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): { width: number };
  drawImage(img: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void;
  save(): void;
  restore(): void;
  setLineDash(segments: number[]): void;
}

/** Scene background of the theme in effect (T26 tokens). */
export function background(): string {
  return sceneCss().background;
}

/** District plot colour by depth, as T4 paints its plots (T26 tokens). */
export function plotColor(depth: number): string {
  const s = sceneInts();
  return intCss(mixInt(s.plotFrom, s.plotTo, Math.min(depth, 5) / 5));
}

export interface Overview {
  image: CanvasImageSource;
  /** Bitmap pixels per world unit. */
  scale: number;
  /** World rectangle the bitmap covers (its top-left is minX, minZ). */
  rect: Rect;
  width: number;
  height: number;
}

export interface DrawOptions {
  lodPixels?: number;
  minPlotPx?: number;
  overview?: Overview | null;
  labels?: boolean;
  /** Device pixel ratio, for font size and line widths. */
  dpr?: number;
  selected?: { kind: "file" | "dir"; path: string } | null;
  hovered?: { kind: "file" | "dir"; path: string } | null;
  /** Colour override per building (overlays); null keeps the base colour. The overview must be rebuilt with the same function. */
  colorOf?: ((i: number, path: string) => string | null) | null;
}

export interface FrameInfo {
  mode: "overview" | "vector";
  buildings: number;
  plots: number;
  labels: number;
  fills: number;
}

/** Scratch buffers reused across frames. */
export class Scratch {
  out: Uint32Array;
  stamp: Uint32Array;
  tick = 0;
  buckets: number[][] = [];
  constructor(n: number) {
    this.out = new Uint32Array(Math.max(1, n));
    this.stamp = new Uint32Array(Math.max(1, n));
  }
}

const DEFAULTS = { lodPixels: 1, minPlotPx: 3 };

export function drawMap(ctx: Ctx2D, ix: MapIndex, v: View, scratch: Scratch, o: DrawOptions = {}): FrameInfo {
  const dpr = o.dpr ?? 1;
  const info: FrameInfo = { mode: "vector", buildings: 0, plots: 0, labels: 0, fills: 0 };
  ctx.fillStyle = background();
  ctx.fillRect(0, 0, v.w, v.h);
  const r = visibleRect(v);

  const ov = o.overview;
  if (ov && v.scale <= ov.scale * 1.0001) {
    info.mode = "overview";
    const [dx, dy] = toScreen(v, ov.rect.minX, ov.rect.minZ);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(ov.image, 0, 0, ov.width, ov.height, dx, dy, ov.width * (v.scale / ov.scale), ov.height * (v.scale / ov.scale));
  } else {
    info.plots = drawPlots(ctx, ix, v, r, o.minPlotPx ?? DEFAULTS.minPlotPx);
    const b = drawBuildings(ctx, ix, v, r, scratch, o.lodPixels ?? DEFAULTS.lodPixels, o.colorOf ?? null);
    info.buildings = b.count;
    info.fills = b.fills;
  }
  if (o.labels !== false) info.labels = drawLabels(ctx, ix, v, r, dpr);
  const sc = sceneCss();
  if (o.hovered) outline(ctx, ix, v, o.hovered, sc.hover, 1 * dpr);
  if (o.selected) outline(ctx, ix, v, o.selected, o.selected.kind === "file" ? sc.selection : sc.district, 2 * dpr);
  return info;
}

export function drawPlots(ctx: Ctx2D, ix: MapIndex, v: View, r: Rect, minPx: number): number {
  let n = 0;
  let depth = -1;
  for (const d of ix.districts) {
    if (d.w * v.scale < minPx && d.d * v.scale < minPx) continue;
    if (d.x > r.maxX || d.x + d.w < r.minX || d.z > r.maxZ || d.z + d.d < r.minZ) continue;
    if (d.depth !== depth) {
      if (depth >= 0) ctx.fill();
      depth = d.depth;
      ctx.fillStyle = plotColor(d.depth);
      ctx.beginPath();
    }
    const [sx, sy] = toScreen(v, d.x, d.z);
    ctx.rect(sx, sy, d.w * v.scale, d.d * v.scale);
    n++;
  }
  if (depth >= 0) ctx.fill();
  return n;
}

export function drawBuildings(
  ctx: Ctx2D, ix: MapIndex, v: View, r: Rect, s: Scratch, lodPixels: number,
  colorOf: ((i: number, path: string) => string | null) | null,
): { count: number; fills: number } {
  s.tick = (s.tick + 1) >>> 0 || 1;
  const m = queryBuildings(ix, r, lodPixels / v.scale, s.out, s.stamp, s.tick);
  // Bucket by colour so each colour is one path and one fill.
  const extra = new Map<string, number>();
  const styles = ix.palette.slice();
  const buckets = s.buckets;
  for (const b of buckets) if (b) b.length = 0;
  for (let p = 0; p < m; p++) {
    const i = s.out[p]!;
    let c = ix.color[i]!;
    if (colorOf) {
      const css = colorOf(i, ix.paths[i]!);
      if (css) {
        let k = extra.get(css);
        if (k === undefined) { k = styles.length; styles.push(css); extra.set(css, k); }
        c = k;
      }
    }
    (buckets[c] ??= []).push(i);
  }
  // Buildings under 2 px get no gap; bigger ones get a thin street so blocks read.
  const gap = v.scale >= 6 ? 0.5 : 0;
  let fills = 0;
  for (let c = 0; c < buckets.length; c++) {
    const list = buckets[c];
    if (!list || !list.length) continue;
    ctx.fillStyle = styles[c]!;
    ctx.beginPath();
    for (const i of list) {
      const [sx, sy] = toScreen(v, ix.x0[i]!, ix.z0[i]!);
      const w = (ix.x1[i]! - ix.x0[i]!) * v.scale, h = (ix.z1[i]! - ix.z0[i]!) * v.scale;
      ctx.rect(sx + gap, sy + gap, Math.max(1, w - 2 * gap), Math.max(1, h - 2 * gap));
    }
    ctx.fill();
    fills++;
  }
  return { count: m, fills };
}

const MAX_LABELS = 400;

export function drawLabels(ctx: Ctx2D, ix: MapIndex, v: View, r: Rect, dpr: number): number {
  const sc = sceneCss();
  const px = Math.round(11 * dpr);
  ctx.font = `${px}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textBaseline = "top";
  let n = 0;
  // Placed label boxes: a label that would overlap one already drawn (a parent's,
  // since districts are sorted by depth) is skipped.
  const placed: number[] = [];
  for (const d of ix.districts) {
    if (n >= MAX_LABELS) break;
    const w = d.w * v.scale, h = d.d * v.scale;
    // Roughly 0.62 em per monospace character.
    const name = d.depth <= 1 ? d.path : d.path.slice(d.path.lastIndexOf("/") + 1);
    const need = name.length * px * 0.62 + 6 * dpr;
    if (w < need || h < px * 2.2) continue;
    if (d.x > r.maxX || d.x + d.w < r.minX || d.z > r.maxZ || d.z + d.d < r.minZ) continue;
    const [sx, sy] = toScreen(v, d.x, d.z);
    const x = Math.max(sx, 0) + 3 * dpr, y = Math.max(sy, 0) + 2 * dpr;
    if (x + need > sx + w || y + px > sy + h) continue;
    const bx0 = x - 2 * dpr, by0 = y - 1 * dpr, bx1 = x + need, by1 = y + px + 2 * dpr;
    let clash = false;
    for (let k = 0; k < placed.length && !clash; k += 4) {
      clash = bx0 < placed[k + 2]! && bx1 > placed[k]! && by0 < placed[k + 3]! && by1 > placed[k + 1]!;
    }
    if (clash) continue;
    placed.push(bx0, by0, bx1, by1);
    ctx.fillStyle = sc.labelBg;
    ctx.fillRect(x - 2 * dpr, y - 1 * dpr, need - 2 * dpr, px + 3 * dpr);
    ctx.fillStyle = d.depth <= 1 ? sc.labelStrong : sc.label;
    ctx.fillText(name, x, y);
    n++;
  }
  return n;
}

function outline(ctx: Ctx2D, ix: MapIndex, v: View, p: { kind: "file" | "dir"; path: string }, style: string, lw: number): void {
  let x0: number, z0: number, x1: number, z1: number;
  if (p.kind === "file") {
    const i = ix.byPath.get(p.path);
    if (i === undefined) return;
    x0 = ix.x0[i]!; z0 = ix.z0[i]!; x1 = ix.x1[i]!; z1 = ix.z1[i]!;
  } else {
    const k = ix.districtByPath.get(p.path);
    if (k === undefined) return;
    const d = ix.districts[k]!;
    x0 = d.x; z0 = d.z; x1 = d.x + d.w; z1 = d.z + d.d;
  }
  const [sx, sy] = toScreen(v, x0, z0);
  let w = (x1 - x0) * v.scale, h = (z1 - z0) * v.scale;
  // Keep tiny targets visible: at least 8 px, centred.
  const min = 8 * (lw / 2 || 1);
  let ox = sx, oy = sy;
  if (w < min) { ox -= (min - w) / 2; w = min; }
  if (h < min) { oy -= (min - h) / 2; h = min; }
  ctx.strokeStyle = style;
  ctx.lineWidth = lw;
  ctx.strokeRect(ox, oy, w, h);
}

/** Render the whole city once into `ctx` at `scale` px per unit: plots and every building. */
export function drawOverview(
  ctx: Ctx2D, ix: MapIndex, scale: number, width: number, height: number,
  colorOf: ((i: number, path: string) => string | null) | null = null,
): void {
  const b = ix.bounds;
  const v: View = { cx: b.minX + width / 2 / scale, cz: b.minZ + height / 2 / scale, scale, w: width, h: height };
  ctx.fillStyle = background();
  ctx.fillRect(0, 0, width, height);
  const r = visibleRect(v);
  drawPlots(ctx, ix, v, r, 1.5);
  drawBuildings(ctx, ix, v, r, new Scratch(ix.count), 0, colorOf);
}

/** Bitmap size and scale for the overview, capped at `maxSide` px and `maxPixels`. */
export function overviewSize(ix: MapIndex, maxSide = 4096, maxPixels = 12e6): { width: number; height: number; scale: number } {
  const b = ix.bounds;
  const W = Math.max(1e-6, b.maxX - b.minX), H = Math.max(1e-6, b.maxZ - b.minZ);
  let scale = maxSide / Math.max(W, H);
  if (W * H * scale * scale > maxPixels) scale = Math.sqrt(maxPixels / (W * H));
  return { width: Math.ceil(W * scale), height: Math.ceil(H * scale), scale };
}

