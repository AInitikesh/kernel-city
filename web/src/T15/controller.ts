// T15 controller: owns the slider state and applies it to a T4 CityView
// (heights, churn colours, ghost buildings). Shared by the shell overlay and the
// standalone demo. No DOM.
import type { CityView } from "../T4/cityView";
import { TINT_PRIORITY } from "../T4/cityModel";
import { HeightAnimation, makeWriter, type WriteStats, type WriterKind } from "./animator";
import { fileColor, type ColorMode } from "./colors";
import { GhostLayer, ghostMoves } from "./ghosts";
import { PIN_STEP, type ChurnIndex, type History } from "./history";

export interface ControllerOptions {
  writer?: WriterKind;
  durationMs?: number;
  /** Time each step is shown while playing. */
  playStepMs?: number;
  mode?: ColorMode;
}

export interface ControllerState {
  step: number;
  steps: number;
  mode: ColorMode;
  playing: boolean;
  animating: boolean;
  /** Buildings with height 0 at this step (not yet added), among the scene's buildings. */
  absent: number;
  ghosts: number;
  lastAnimation: WriteStats | null;
}

export class HistoryController {
  readonly ghosts = new GhostLayer();
  private view: CityView | null = null;
  private paths: string[] = [];
  private pathSet = new Set<string>();
  private base: Float32Array = new Float32Array(0);
  private shown: Float32Array = new Float32Array(0);
  private targets = new Map<number, Float32Array>();
  private anim: HeightAnimation | null = null;
  private offFrame: (() => void) | null = null;
  private stepIx: number;
  private mode: ColorMode;
  private playTimer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<(s: ControllerState) => void>();
  private settledCbs = new Set<() => void>();
  private lastStats: WriteStats | null = null;
  writerKind: WriterKind;
  durationMs: number;
  playStepMs: number;

  constructor(readonly history: History | null, readonly churn: ChurnIndex | null, opts: ControllerOptions = {}) {
    this.stepIx = history ? history.steps.length - 1 : 0;
    this.mode = opts.mode ?? (churn ? "commits" : "none");
    this.writerKind = opts.writer ?? "fast";
    this.durationMs = opts.durationMs ?? 900;
    this.playStepMs = opts.playStepMs ?? 1600;
  }

  /* ---------- attach to a view ---------- */

  /** Attach to a (new) view. The view's layout heights are the pin heights to restore later. */
  attach(view: CityView): void {
    if (this.view === view) return;
    this.detach(false);
    this.view = view;
    const ix = view.model.index;
    this.paths = Array.from(ix.paths);
    this.pathSet = new Set(this.paths);
    this.base = Float32Array.from(view.model.layout.buildings.map((b) => b.height));
    this.targets.clear();
    this.shown = this.target(this.stepIx);
    view.model.setHeights((i) => this.shown[i]!);
    view.overlays.add(this.ghosts.group);
    this.ghosts.set(ghostMoves([], this.ghostsAt(this.stepIx)), 1);
    this.applyColors();
    view.invalidate();
    this.emit();
  }

  /** Detach; if restore, put back the layout's own heights and colours. */
  detach(restore = true): void {
    this.anim?.finish();
    this.anim = null;
    this.offFrame?.();
    this.offFrame = null;
    const v = this.view;
    if (!v) return;
    if (restore) {
      v.model.setHeights((i) => this.base[i]!);
      v.model.setTint("history", TINT_PRIORITY.history, null);
    }
    v.overlays.remove(this.ghosts.group);
    this.ghosts.clear();
    v.invalidate();
    this.view = null;
  }

  dispose(): void {
    this.pause();
    this.detach(true);
    this.ghosts.dispose();
  }

  /* ---------- state ---------- */

  get step(): number {
    return this.stepIx;
  }

  get stepId(): string | null {
    return this.history?.steps[this.stepIx]?.id ?? null;
  }

  state(): ControllerState {
    let absent = 0;
    for (let i = 0; i < this.shown.length; i++) if (this.shown[i]! <= 0 && this.base[i]! > 0) absent++;
    return {
      step: this.stepIx, steps: this.history?.steps.length ?? 0, mode: this.mode,
      playing: this.playTimer !== null, animating: !!this.anim && !this.anim.done,
      absent, ghosts: this.ghosts.count, lastAnimation: this.lastStats,
    };
  }

  onChange(cb: (s: ControllerState) => void): () => void {
    this.listeners.add(cb);
    return () => { this.listeners.delete(cb); };
  }

  /** Called when an animation has finished and heights are at rest (e.g. to rebuild roads). */
  onSettled(cb: () => void): () => void {
    this.settledCbs.add(cb);
    return () => { this.settledCbs.delete(cb); };
  }

  private emit(): void {
    const s = this.state();
    this.listeners.forEach((cb) => cb(s));
  }

  /* ---------- actions ---------- */

  setMode(mode: ColorMode): void {
    this.mode = mode;
    this.applyColors();
    this.view?.invalidate();
    this.emit();
  }

  setStep(s: number, animate = true): void {
    if (!this.history) return;
    const n = this.history.steps.length;
    const to = Math.max(0, Math.min(n - 1, Math.round(s)));
    const prev = this.stepIx;
    this.stepIx = to;
    const v = this.view;
    if (!v) { this.emit(); return; }
    const from = this.anim && !this.anim.done ? this.anim.current() : this.shown;
    this.anim?.finish();
    this.offFrame?.();
    this.offFrame = null;
    const target = this.target(to);
    const moves = ghostMoves(this.ghostsAt(prev), this.ghostsAt(to));
    if (this.mode === "age") this.applyColors();
    if (!animate || this.durationMs <= 0) {
      this.anim = null;
      makeWriter(v.model, this.writerKind).end(target);
      this.shown = target;
      this.ghosts.set(moves, 1);
      this.ghosts.settle();
      v.invalidate();
      this.settled();
      return;
    }
    const anim = new HeightAnimation(from, target, makeWriter(v.model, this.writerKind), this.durationMs);
    this.anim = anim;
    this.ghosts.set(moves, 0);
    let elapsed = 0;
    this.offFrame = v.onBeforeFrame((dtSeconds) => {
      if (anim !== this.anim) return false;
      const dt = dtSeconds * 1000; // CityView passes seconds
      elapsed += dt;
      const more = anim.tick(dt);
      this.ghosts.setT(elapsed / this.durationMs);
      if (!more) {
        this.shown = target;
        this.lastStats = anim.stats();
        this.ghosts.settle();
        this.offFrame = null;
        this.anim = null;
        this.settled(); // before this frame renders, so roads re-anchor in the same frame
      }
      return more;
    });
    this.emit();
  }

  next(): void { this.setStep(this.stepIx + 1); }
  prev(): void { this.setStep(this.stepIx - 1); }

  play(): void {
    if (!this.history || this.playTimer) return;
    if (this.stepIx >= this.history.steps.length - 1) this.setStep(0);
    this.playTimer = setInterval(() => {
      if (!this.history || this.stepIx >= this.history.steps.length - 1) { this.pause(); return; }
      this.next();
    }, this.playStepMs);
    this.emit();
  }

  pause(): void {
    if (this.playTimer) clearInterval(this.playTimer);
    this.playTimer = null;
    this.emit();
  }

  togglePlay(): void {
    if (this.playTimer) this.pause(); else this.play();
  }

  /** Run any pending animation to its end now (tests, view switches). */
  finishNow(): void {
    const a = this.anim;
    if (!a || a.done) return;
    a.finish();
    this.shown = a.to;
    this.lastStats = a.stats();
    this.offFrame?.();
    this.offFrame = null;
    this.ghosts.setT(1);
    this.ghosts.settle();
    this.settled();
  }

  /* ---------- internals ---------- */

  private settled(): void {
    this.view?.invalidate();
    this.settledCbs.forEach((cb) => cb());
    this.emit();
  }

  /** Heights of the scene's buildings at step s (cached per view). */
  private target(s: number): Float32Array {
    let t = this.targets.get(s);
    if (!t) {
      t = this.history ? this.history.heightsFor(this.paths, this.base, s) : Float32Array.from(this.base);
      for (let i = 0; i < t.length; i++) if (Number.isNaN(t[i]!)) t[i] = this.base[i]!;
      this.targets.set(s, t);
    }
    return t;
  }

  private ghostsAt(s: number) {
    return this.history ? this.history.ghostsAt(this.pathSet, s) : [];
  }

  private applyColors(): void {
    const v = this.view;
    if (!v) return;
    const churn = this.churn;
    // T18: one tint layer in T4's stack (base < history < context < config fog).
    if (!churn || this.mode === "none") { v.model.setTint("history", TINT_PRIORITY.history, null); return; }
    const id = this.stepId;
    const tag = id && id !== PIN_STEP ? id : null;
    const mode = this.mode;
    v.model.setTint("history", TINT_PRIORITY.history, (_i, path) => fileColor(mode, path, churn, tag));
  }
}
