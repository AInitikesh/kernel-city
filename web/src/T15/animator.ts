// T15 rise and sink: interpolate building heights between two steps and write
// them into T4's CityModel.
//
// Measured on the real 97,291-building layout (node, see perf.test.ts and the
// handoff): T4's model.setHeights() costs about 28 ms per call, almost all of it
// in three.js computeBoundingBox/Sphere over every instance of every chunk. That
// is too slow for every frame at 60 fps. Writing only the y scale of each
// instance matrix costs about 0.5 ms. So there are two writers:
//
//   "api"  model.setHeights() every update, throttled so the write takes at most
//          about half the frame time (so ~15-20 updates/s at 97k on a fast CPU).
//   "fast" (default) one setHeights() at the start with the per-building maximum
//          of the two steps (so chunk bounds and culling cover the whole motion),
//          direct y-scale writes for the frames in between, and one setHeights()
//          with the final heights at the end, so picking, markers and bounds are
//          exact at rest. It reads T4's public `index` and `chunkMeshes` fields and
//          the instance-matrix layout of CityModel.writeMatrix; T4 is asked for an
//          official fast path in the handoff. If those fields are missing it falls
//          back to "api".
import type { CityModel } from "../T4/cityModel";
import { MIN_HEIGHT } from "../T4/cityModel";

export type WriterKind = "api" | "fast";

export interface HeightWriter {
  readonly kind: WriterKind;
  /** Called once before an animation from `from` to `to`. */
  begin(from: Float32Array, to: Float32Array): void;
  /** Write intermediate heights. */
  frame(h: Float32Array): void;
  /** Write final heights: picking, outlines and bounds must be exact afterwards. */
  end(h: Float32Array): void;
}

export function apiWriter(model: CityModel): HeightWriter {
  const set = (h: Float32Array) => model.setHeights((i) => h[i]!);
  return { kind: "api", begin: () => {}, frame: set, end: set };
}

interface FastFields {
  index: { count: number; h: Float32Array; chunkOf: ArrayLike<number>; slotOf: ArrayLike<number> };
  chunkMeshes: { instanceMatrix: { array: ArrayLike<number>; needsUpdate: boolean } }[];
}

export function canFastWrite(model: CityModel): boolean {
  const m = model as unknown as Partial<FastFields>;
  const ix = m.index;
  return !!ix && ix.h instanceof Float32Array && !!ix.chunkOf && !!ix.slotOf && Array.isArray(m.chunkMeshes) &&
    m.chunkMeshes.every((c) => c.instanceMatrix?.array instanceof Float32Array);
}

export function fastWriter(model: CityModel): HeightWriter {
  if (!canFastWrite(model)) return apiWriter(model);
  const m = model as unknown as FastFields;
  const ix = m.index;
  const arrays = m.chunkMeshes.map((c) => c.instanceMatrix.array as Float32Array);
  const write = (h: Float32Array) => {
    for (let i = 0; i < ix.count; i++) {
      const v = h[i]!;
      ix.h[i] = v;
      arrays[ix.chunkOf[i]!]![ix.slotOf[i]! * 16 + 5] = v > MIN_HEIGHT ? v : MIN_HEIGHT;
    }
    for (const c of m.chunkMeshes) c.instanceMatrix.needsUpdate = true;
  };
  return {
    kind: "fast",
    begin(from, to) {
      model.setHeights((i) => Math.max(from[i]!, to[i]!)); // bounds cover the whole motion
      write(from);
    },
    frame: write,
    end: (h) => model.setHeights((i) => h[i]!),
  };
}

export function makeWriter(model: CityModel, kind: WriterKind): HeightWriter {
  return kind === "fast" ? fastWriter(model) : apiWriter(model);
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Interpolate a -> b at eased t into out. NaN in b means "keep a". */
export function lerpHeights(a: Float32Array, b: Float32Array, t: number, out: Float32Array): Float32Array {
  const e = easeInOutCubic(Math.min(1, Math.max(0, t)));
  for (let i = 0; i < out.length; i++) {
    const x = a[i]!, y = Number.isNaN(b[i]!) ? x : b[i]!;
    out[i] = x + (y - x) * e;
  }
  return out;
}

export interface WriteStats { writes: number; meanMs: number; maxMs: number; lastMs: number }

/**
 * One rise-and-sink animation. Drive it with tick(dtMs) from CityView.onBeforeFrame;
 * it returns true while it wants more frames.
 */
export class HeightAnimation {
  private t = 0;
  private sinceWrite = Infinity;
  private buf: Float32Array;
  private times: number[] = [];
  done = false;

  constructor(
    readonly from: Float32Array,
    readonly to: Float32Array,
    private writer: HeightWriter,
    readonly durationMs = 900,
    /** Writes may use at most this share of wall time ("api" writer at 97k needs throttling). */
    private budget = 0.5,
    private now: () => number = () => performance.now(),
  ) {
    this.buf = new Float32Array(from.length);
    this.timed(() => writer.begin(from, to));
  }

  private timed(fn: () => void): void {
    const t0 = this.now();
    fn();
    this.times.push(this.now() - t0);
  }

  tick(dtMs: number): boolean {
    if (this.done) return false;
    this.t += dtMs;
    this.sinceWrite += dtMs;
    if (this.t >= this.durationMs) {
      this.finish();
      return false;
    }
    const last = this.times[this.times.length - 1] ?? 0;
    if (this.sinceWrite * this.budget >= last) {
      lerpHeights(this.from, this.to, this.t / this.durationMs, this.buf);
      this.timed(() => this.writer.frame(this.buf));
      this.sinceWrite = 0;
    }
    return true;
  }

  /** Jump to the end (also used when a new animation interrupts this one). */
  finish(): void {
    if (this.done) return;
    this.done = true;
    const final = lerpHeights(this.from, this.to, 1, this.buf);
    this.timed(() => this.writer.end(final));
  }

  /** Heights currently shown (for starting a new animation mid-way). */
  current(): Float32Array {
    return this.done ? lerpHeights(this.from, this.to, 1, new Float32Array(this.buf.length)) :
      lerpHeights(this.from, this.to, this.t / this.durationMs, new Float32Array(this.buf.length));
  }

  stats(): WriteStats {
    const n = this.times.length;
    const sum = this.times.reduce((a, x) => a + x, 0);
    return { writes: n, meanMs: n ? sum / n : 0, maxMs: n ? Math.max(...this.times) : 0, lastMs: this.times[n - 1] ?? 0 };
  }
}
