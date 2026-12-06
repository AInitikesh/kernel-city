// The timeline: a flame chart per task (one lane per pid, one row per call
// depth), with a cursor at the current step. The x axis is either steps (every
// event the same width, so short calls stay visible) or time (µs).
// Geometry is pure (tested); drawing uses Canvas 2D.
import { subsystemCss } from "../design/scene";
import { theme } from "../design/theme";
import { font, paletteHex } from "../design/tokens";
import type { Replay, Span } from "./replay";

export type Axis = "steps" | "time";

export const ROW_H = 10;
export const LANE_GAP = 6;
export const LABEL_W = 92;

export interface LaneBox {
  pid: number;
  y: number;
  h: number;
  label: string;
}

/** Vertical layout of the lanes. */
export function laneBoxes(r: Replay): LaneBox[] {
  let y = 0;
  return r.lanes.map((l) => {
    const h = (l.maxDepth + 1) * ROW_H;
    const box = { pid: l.pid, y, h, label: `pid ${l.pid}  cpu ${l.cpus.join(",")}` };
    y += h + LANE_GAP;
    return box;
  });
}

export function chartHeight(r: Replay): number {
  const b = laneBoxes(r);
  const last = b[b.length - 1];
  return last ? last.y + last.h : ROW_H;
}

/** x range of a span in a plot `width` px wide (after the label column). */
export function spanX(r: Replay, s: Span, axis: Axis, width: number): [number, number] {
  if (axis === "steps") {
    const n = Math.max(1, r.length);
    const a = s.step;
    const b = (s.exitStep < 0 ? r.length - 1 : s.exitStep) + 1;
    return [(a / n) * width, (b / n) * width];
  }
  const d = r.duration > 0 ? r.duration : 1;
  const x0 = (s.start / d) * width;
  const x1 = Math.max(x0 + 1, (s.end / d) * width);
  return [x0, x1];
}

/** x of the cursor for a step. */
export function stepX(r: Replay, step: number, axis: Axis, width: number): number {
  if (axis === "steps") return ((step + 0.5) / Math.max(1, r.length)) * width;
  const d = r.duration > 0 ? r.duration : 1;
  return ((r.events[step]?.t_us ?? 0) / d) * width;
}

/** The step a click at (x, y) in plot coordinates picks: the innermost span there, else the nearest step. */
export function stepAt(r: Replay, x: number, y: number, axis: Axis, width: number): number {
  const lanes = laneBoxes(r);
  const lane = lanes.find((l) => y >= l.y && y < l.y + l.h);
  if (lane) {
    const depth = Math.floor((y - lane.y) / ROW_H);
    for (const s of r.spans) {
      if (s.pid !== lane.pid || s.depth !== depth) continue;
      const [a, b] = spanX(r, s, axis, width);
      if (x >= a && x < b) return s.step;
    }
  }
  if (axis === "steps") return Math.max(0, Math.min(r.length - 1, Math.floor((x / width) * r.length)));
  return r.stepAtTime((x / width) * r.duration);
}



function drawSpan(
  ctx: CanvasRenderingContext2D, r: Replay, s: Span, axis: Axis, W: number, laneY: Map<number, number>,
  past: boolean, onStack: boolean, fileOf: (sym: string) => string | null,
): void {
  const [a, b] = spanX(r, s, axis, W);
  const y = (laneY.get(s.pid) ?? 0) + s.depth * ROW_H;
  const th = theme();
  const file = s.symbol ? fileOf(s.symbol) : null;
  ctx.fillStyle = onStack ? paletteHex(th.ramps.trace.beacon) : file ? subsystemCss(file, th) : th.color["text-muted"];
  ctx.globalAlpha = onStack || past ? 1 : 0.4; // later calls fade
  ctx.fillRect(LABEL_W + a, y + 1, Math.max(1, b - a - 1), ROW_H - 2);
  ctx.globalAlpha = 1;
  if (b - a > 40) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(LABEL_W + a, y, b - a - 2, ROW_H);
    ctx.clip();
    ctx.fillStyle = th.name === "dark" || onStack ? "#040617" : "#ffffff";
    ctx.fillText((s.symbol ? "" : "? ") + s.name, LABEL_W + a + 2, y + ROW_H / 2);
    ctx.restore();
  }
}

function drawLanes(ctx: CanvasRenderingContext2D, lanes: LaneBox[], W: number): void {
  const th = theme();
  ctx.font = "9px " + font.mono;
  ctx.textBaseline = "middle";
  for (const lane of lanes) {
    ctx.fillStyle = th.color["surface-hover"];
    ctx.fillRect(LABEL_W, lane.y, W, lane.h);
    ctx.fillStyle = th.color["text-muted"];
    ctx.fillText(lane.label, 2, lane.y + ROW_H / 2);
  }
}

/** Draw the chart. `fileOf` maps a symbol to its file (for colour). */
export function drawTimeline(
  ctx: CanvasRenderingContext2D, r: Replay, step: number, axis: Axis, cssWidth: number,
  fileOf: (sym: string) => string | null,
): void {
  const W = cssWidth - LABEL_W;
  const lanes = laneBoxes(r);
  const H = chartHeight(r);
  ctx.clearRect(0, 0, cssWidth, H);
  // T26: colours from the theme tokens; spans take their file's subsystem colour.
  const th = theme();
  drawLanes(ctx, lanes, W);
  const onStack = new Set(r.stackAt(step));
  const laneY = new Map(lanes.map((l) => [l.pid, l.y]));
  for (const s of r.spans) drawSpan(ctx, r, s, axis, W, laneY, s.step <= step, onStack.has(s.step), fileOf);
  const cx = LABEL_W + stepX(r, step, axis, W);
  ctx.fillStyle = paletteHex(th.ramps.trace.cursor);
  ctx.fillRect(Math.round(cx) - 1, 0, 2, H);
}

/** Above this many spans, TimelineRenderer draws from two cached layers. */
export const CACHE_SPANS = 4000;

/**
 * T25: the timeline for large traces (a 115k-event boot trace took about 150 ms
 * per redraw). Every span is drawn once into two offscreen layers, one in the
 * "already run" style and one in the "later" style. Each redraw copies the later
 * layer, the run layer clipped left of the cursor, then the few spans on the
 * current stack and the cursor. Spans that straddle the cursor show both styles,
 * split at it. Small traces are drawn exactly by drawTimeline.
 */
export class TimelineRenderer {
  private key = "";
  private layers: { past: HTMLCanvasElement; future: HTMLCanvasElement } | null = null;
  private rRef: Replay | null = null;

  draw(
    ctx: CanvasRenderingContext2D, r: Replay, step: number, axis: Axis, cssWidth: number, dpr: number,
    fileOf: (sym: string) => string | null,
  ): void {
    if (r.spans.length <= CACHE_SPANS || typeof document === "undefined") {
      drawTimeline(ctx, r, step, axis, cssWidth, fileOf);
      return;
    }
    const W = cssWidth - LABEL_W;
    const lanes = laneBoxes(r);
    const H = chartHeight(r);
    const laneY = new Map(lanes.map((l) => [l.pid, l.y]));
    const th = theme();
    const key = `${axis}|${cssWidth}|${dpr}|${H}|${th.name}`;
    if (!this.layers || key !== this.key || this.rRef !== r) {
      const mk = (past: boolean) => {
        const c = this.layers?.[past ? "past" : "future"] ?? document.createElement("canvas");
        c.width = Math.round(cssWidth * dpr);
        c.height = Math.round(H * dpr);
        const g = c.getContext("2d")!;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, cssWidth, H);
        drawLanes(g, lanes, W);
        for (const s of r.spans) drawSpan(g, r, s, axis, W, laneY, past, false, fileOf);
        return c;
      };
      this.layers = { past: mk(true), future: mk(false) };
      this.key = key;
      this.rRef = r;
    }
    const cx = LABEL_W + stepX(r, step, axis, W);
    ctx.clearRect(0, 0, cssWidth, H);
    ctx.drawImage(this.layers.future, 0, 0, cssWidth, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, cx, H);
    ctx.clip();
    ctx.drawImage(this.layers.past, 0, 0, cssWidth, H);
    ctx.restore();
    ctx.font = "9px " + font.mono;
    ctx.textBaseline = "middle";
    for (const st of r.stackAt(step)) {
      const s = r.spans[r.spanOfStep[st]!];
      if (s) drawSpan(ctx, r, s, axis, W, laneY, true, true, fileOf);
    }
    ctx.fillStyle = paletteHex(th.ramps.trace.cursor);
    ctx.fillRect(Math.round(cx) - 1, 0, 2, H);
  }
}
