// The tour step runner (T24). Each step drives the shell through its existing
// hooks: one navigate() for selection, view, overlays and pane (one history
// entry, with #tour=<id>&step=<n> in the link), then the scene (fly or fit, graph
// hops), T13's replay (seek), T21's initcall list (mark a row) and T22's Drivers
// pane (open a driver). The user's overlays and pane are restored on exit.
import type { AppState } from "../T5/store";
import type { OverlaySlot, PaneSlot, SceneSlot, Selection } from "../T5/types";
import type { Step, Tour } from "./types";

/** What the runner needs from T5's Shell (Shell implements all of it). */
export interface TourHost {
  readonly store: { get(): AppState; subscribe(l: (s: AppState, p: AppState) => void): () => void };
  navigate(patch: Partial<AppState>, opts?: { extras?: Record<string, string> | null; history?: "push" | "replace" }): Promise<void>;
  scene(): SceneSlot | null;
  focusSelection(): void;
  overlay(id: string): OverlaySlot | undefined;
  pane(id: string): PaneSlot | undefined;
  showPanel(id: string | null, opts?: { atLeast?: "peek" | "half" }): void;
}

export const PANEL_ID = "tours";
export const LINK_KEYS = ["tour", "step"];

export type History = "push" | "replace";

/** Selection for a step's anchors. */
export function stepSelection(step: Step): Selection | undefined {
  const s = step.anchors.select;
  if (!s) return undefined;
  if (s.sym) return { kind: "symbol", id: s.sym };
  if (s.file) return { kind: "file", path: s.file };
  if (s.dir) return { kind: "dir", path: s.dir };
  return undefined;
}

/** Trace entry keys to try for a trace name: T17's pack first, then bundled files (T13). */
export function traceKeys(name: string): string[] {
  return [`pack:${name}`, `${name}.json`];
}

/** "#tour=boot-arm64&step=3" -> { id, step: 2 } (0-based); null without a tour key. */
export function parseTourHash(hash: string): { id: string; step: number } | null {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const id = p.get("tour");
  if (!id) return null;
  const n = parseInt(p.get("step") ?? "1", 10);
  return { id, step: Number.isFinite(n) && n > 0 ? n - 1 : 0 };
}

type Listener = () => void;

export class TourRunner {
  tour: Tour | null = null;
  index = -1;
  /** The user's overlays and pane when the tour started; restored on exit. */
  base: { overlays: Record<string, boolean>; pane: string | null } | null = null;
  /** Problems while applying the last step (an anchor the app couldn't show). */
  notes: string[] = [];
  /** Resolves when the current step's side effects are done (tests, e2e). */
  settled: Promise<void> = Promise.resolve();
  private seq = 0;
  /** The next step applied is the tour's first view: open the phone sheet to half. */
  private opening = false;
  private listeners = new Set<Listener>();

  constructor(private host: TourHost) {}

  get running(): boolean {
    return !!this.tour;
  }

  get step(): Step | null {
    return this.tour?.steps[this.index] ?? null;
  }

  onChange(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private emit(): void {
    for (const l of [...this.listeners]) l();
  }

  /** Start a tour (or switch to another) at a 0-based step. */
  start(tour: Tour, step = 0, history: History = "push"): Promise<void> {
    this.opening = true;
    if (!this.tour) {
      const s = this.host.store.get();
      this.base = { overlays: { ...s.overlays }, pane: s.pane };
    }
    this.tour = tour;
    return this.go(step, history);
  }

  go(i: number, history: History = "push"): Promise<void> {
    const t = this.tour;
    if (!t) return Promise.resolve();
    this.index = Math.max(0, Math.min(t.steps.length - 1, i));
    this.emit();
    this.settled = this.apply(t, this.index, history);
    return this.settled;
  }

  next(): Promise<void> {
    return this.tour && this.index < this.tour.steps.length - 1 ? this.go(this.index + 1) : Promise.resolve();
  }

  prev(): Promise<void> {
    return this.tour && this.index > 0 ? this.go(this.index - 1) : Promise.resolve();
  }

  /** Leave the tour. `restore`: put the user's overlays and pane back (one history entry). */
  async exit(opts: { restore?: boolean; history?: History } = {}): Promise<void> {
    if (!this.tour) return;
    const base = this.base;
    this.tour = null;
    this.index = -1;
    this.base = null;
    this.notes = [];
    ++this.seq;
    this.emit();
    if (opts.restore !== false && base) {
      await this.host.navigate({ overlays: base.overlays, pane: base.pane }, { extras: null, history: opts.history ?? "push" });
    } else await this.host.navigate({}, { extras: null, history: "replace" });
  }

  /** Apply one step: state in one navigate(), then the views' own hooks. */
  private async apply(t: Tour, i: number, history: History): Promise<void> {
    const seq = ++this.seq;
    const step = t.steps[i]!;
    const a = step.anchors;
    const base = this.base ?? { overlays: {}, pane: null };
    this.notes = [];
    const overlays: Record<string, boolean> = { ...base.overlays };
    for (const id of a.overlays ?? []) {
      if (this.host.overlay(id)) overlays[id] = true;
      else this.notes.push(`overlay ${id} is not available in this build`);
    }
    const patch: Partial<AppState> = { overlays, pane: a.pane ?? base.pane };
    const sel = stepSelection(step);
    if (sel !== undefined) patch.selection = sel;
    if (a.view) patch.view = a.view;
    await this.host.navigate(patch, { extras: { tour: t.id, step: String(i + 1) }, history });
    if (seq !== this.seq) return;
    if (sel && this.host.store.get().selection === null) this.notes.push("the selected function is not in the loaded data");
    this.host.showPanel(PANEL_ID, this.opening ? { atLeast: "half" } : undefined);
    this.opening = false;

    const scene = this.host.scene() as (SceneSlot & { setHops?: (n: number) => void }) | null;
    if (a.view === "graph" && a.hops && typeof scene?.setHops === "function") scene.setHops(a.hops);
    if (a.focus !== false && sel) this.host.focusSelection();

    const jobs: Promise<unknown>[] = [];
    if (a.trace) {
      const tr = this.host.overlay("trace") as (OverlaySlot & { open?: (file: string, step: number) => Promise<boolean> }) | undefined;
      if (typeof tr?.open === "function") {
        const ev = a.trace.event;
        jobs.push((async () => {
          for (const key of traceKeys(a.trace!.trace)) {
            if (seq !== this.seq) return;
            if (await tr.open!(key, ev)) return;
          }
          this.notes.push(`trace ${a.trace!.trace} is not in this build`);
        })());
      }
    }
    if (a.initcall) {
      const ic = this.host.overlay("initcalls") as (OverlaySlot & { showOrder?: (o: number) => Promise<boolean> }) | undefined;
      if (typeof ic?.showOrder === "function")
        jobs.push(ic.showOrder(a.initcall.order).then((ok) => { if (!ok) this.notes.push(`initcall ${a.initcall!.order} is not in this build`); }));
    }
    if (a.driver) {
      const dp = this.host.pane("drivers") as (PaneSlot & { openDriver?: (id: string) => void; ready?: () => Promise<void> }) | undefined;
      if (typeof dp?.openDriver === "function") {
        jobs.push((async () => {
          await dp.ready?.();
          if (seq === this.seq && this.host.store.get().pane === "drivers") dp.openDriver!(a.driver!);
        })());
      }
    }
    await Promise.allSettled(jobs);
    if (seq === this.seq && this.notes.length) this.emit();
  }

  /**
   * A hash change (back/forward, a pasted link): follow #tour=&step= without
   * adding history. Returns a promise for tests.
   */
  async followHash(hash: string, load: (id: string) => Promise<Tour>): Promise<void> {
    const want = parseTourHash(hash);
    if (!want) {
      if (this.tour) await this.exit({ restore: false });
      return;
    }
    if (this.tour?.id === want.id) {
      if (want.step !== this.index) await this.go(want.step, "replace");
      return;
    }
    const tour = await load(want.id);
    await this.start(tour, want.step, "replace");
  }
}
