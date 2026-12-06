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

const TOP_HUES: Record<string, number> = { fs: 28, mm: 140, block: 210, kernel: 280, drivers: 330, net: 180, arch: 50, lib: 100, include: 0 };

function hueOf(file: string | null): number {
  if (!file) return 0;
  const top = file.split("/")[0]!;
  if (top in TOP_HUES) return TOP_HUES[top]!;
  let h = 0;
  for (const c of top) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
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
  ctx.font = "9px " + font.mono;
  ctx.textBaseline = "middle";
  const onStack = new Set(r.stackAt(step));
  for (const lane of lanes) {
    ctx.fillStyle = th.color["surface-hover"];
    ctx.fillRect(LABEL_W, lane.y, W, lane.h);
    ctx.fillStyle = th.color["text-muted"];
    ctx.fillText(lane.label, 2, lane.y + ROW_H / 2);
  }
  const laneY = new Map(lanes.map((l) => [l.pid, l.y]));
  for (const s of r.spans) {
    const [a, b] = spanX(r, s, axis, W);
    const y = (laneY.get(s.pid) ?? 0) + s.depth * ROW_H;
    const past = s.step <= step;
    const file = s.symbol ? fileOf(s.symbol) : null;
    ctx.fillStyle = onStack.has(s.step) ? paletteHex(th.ramps.trace.beacon) : file ? subsystemCss(file, th) : th.color["text-muted"];
    ctx.globalAlpha = onStack.has(s.step) || past ? 1 : 0.4; // later calls fade
    ctx.fillRect(LABEL_W + a, y + 1, Math.max(1, b - a - 1), ROW_H - 2);
    ctx.globalAlpha = 1;
    if (b - a > 40) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(LABEL_W + a, y, b - a - 2, ROW_H);
      ctx.clip();
      ctx.fillStyle = th.name === "dark" || onStack.has(s.step) ? "#040617" : "#ffffff";
      ctx.fillText((s.symbol ? "" : "? ") + s.name, LABEL_W + a + 2, y + ROW_H / 2);
      ctx.restore();
    }
  }
  const cx = LABEL_W + stepX(r, step, axis, W);
  ctx.fillStyle = paletteHex(th.ramps.trace.cursor);
  ctx.fillRect(Math.round(cx) - 1, 0, 2, H);
}
