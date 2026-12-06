// The "Map (2D)" view: a top-down Canvas 2D map of layout.json that implements
// T5's SceneSlot. It is also the fallback when the 3D city is too slow.
//
// Drag pans, the wheel zooms about the pointer, a click picks, a double-click
// focuses. It renders only when something changes (on-demand rAF).
import type { LayoutDoc } from "../shared/contracts";
import { onThemeChange } from "../design/theme";
import { Pinch } from "../design/pinch";
import { buildingAt, buildMapIndex, districtAt, rectOfPath, type MapIndex } from "./mapIndex";
import { drawMap, drawOverview, overviewSize, Scratch, type Ctx2D, type FrameInfo, type Overview } from "./mapRenderer";
import type { ScenePick, SceneSlot, SceneStats } from "../shared/scene";
import { fitRect, lerpView, panBy, toWorld, zoomAt, type View } from "./viewport";

export interface MapSceneOptions {
  /** Minimum on-screen building width in CSS px (LOD). Default 1. */
  lodPixels?: number;
  /** Disable the overview bitmap (always vector). For benchmarks. */
  noOverview?: boolean;
  /** Overview bitmap longest side in px. Default 4096. */
  overviewSide?: number;
}

const ANIM_MS = 450;

export class MapScene implements SceneSlot {
  readonly id = "map-2d";
  private el: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private layout: LayoutDoc | null = null;
  private ix: MapIndex | null = null;
  private scratch: Scratch | null = null;
  private overview: Overview | null = null;
  private view: View = { cx: 0, cz: 0, scale: 1, w: 1, h: 1 };
  private hasView = false;
  private dpr = 1;
  private sel: ScenePick | null = null;
  private hov: ScenePick | null = null;
  private pickCbs = new Set<(p: ScenePick | null) => void>();
  private hoverCbs = new Set<(p: ScenePick | null) => void>();
  private raf = 0;
  private anim: { from: View; to: View; t0: number } | null = null;
  private cleanup: (() => void)[] = [];
  private colorOf: ((i: number, path: string) => string | null) | null = null;
  // stats
  private frameTimes: number[] = [];
  private lastFrame: FrameInfo | null = null;
  private lastMs = 0;
  private overviewMs = 0;

  constructor(private opts: MapSceneOptions = {}) {}

  /* ---------- SceneSlot ---------- */

  mount(el: HTMLElement): void {
    this.el = el;
    const c = document.createElement("canvas");
    c.className = "kc-t11-map";
    c.setAttribute("aria-label", "Kernel City 2D map");
    c.style.display = "block";
    c.style.width = "100%";
    c.style.height = "100%";
    c.style.touchAction = "none";
    c.style.cursor = "grab";
    el.append(c);
    this.canvas = c;
    this.ctx = c.getContext("2d", { alpha: false });
    this.bindInput(c);
    // T26: rebuild the colour buckets and the overview bitmap on a theme switch.
    const offTheme = onThemeChange(() => {
      if (!this.layout) return;
      this.ix = buildMapIndex(this.layout);
      this.overview = null;
      this.invalidate();
    });
    this.cleanup.push(offTheme);
    this.invalidate();
  }

  unmount(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    for (const f of this.cleanup) f();
    this.cleanup = [];
    this.canvas?.remove();
    this.canvas = null;
    this.ctx = null;
    this.el = null;
    this.anim = null;
  }

  resize(width: number, height: number): void {
    if (!this.canvas) return;
    this.dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(width * this.dpr)), h = Math.max(1, Math.round(height * this.dpr));
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    const first = !this.hasView || this.view.w <= 1;
    this.view = { ...this.view, w, h };
    if (first && this.ix) this.home(false);
    this.invalidate();
  }

  setLayout(layout: LayoutDoc): void {
    if (layout === this.layout && this.ix) { this.invalidate(); return; }
    this.layout = layout;
    this.ix = buildMapIndex(layout);
    this.scratch = new Scratch(this.ix.count);
    this.overview = null;
    this.hasView = false;
    if (this.view.w > 1) this.home(false);
    this.invalidate();
  }

  highlight(pick: ScenePick | null): void {
    this.sel = pick;
    this.invalidate();
  }

  focus(pick: ScenePick): void {
    if (!this.ix) return;
    const r = rectOfPath(this.ix, pick.kind, pick.path);
    if (!r) return;
    // Show a file with some of its neighbourhood; a district fills the view.
    const pad = pick.kind === "file" ? 12 : 0;
    const to = fitRect({ minX: r.minX - pad, minZ: r.minZ - pad, maxX: r.maxX + pad, maxZ: r.maxZ + pad }, this.view.w, this.view.h, 0.08, (pick.kind === "file" ? 16 : 80) * this.dpr);
    this.animateTo(to);
  }

  home(animate = true): void {
    if (!this.ix) return;
    const to = fitRect(this.ix.bounds, this.view.w, this.view.h, 0.03);
    this.hasView = true;
    if (animate) this.animateTo(to);
    else { this.view = to; this.invalidate(); }
  }

  onPick(cb: (p: ScenePick | null) => void): () => void {
    this.pickCbs.add(cb);
    return () => this.pickCbs.delete(cb);
  }

  onHover(cb: (p: ScenePick | null) => void): () => void {
    this.hoverCbs.add(cb);
    return () => this.hoverCbs.delete(cb);
  }

  stats(): SceneStats {
    const now = performance.now();
    this.frameTimes = this.frameTimes.filter((t) => now - t < 1000);
    const f = this.lastFrame;
    const note = f
      ? `2D ${f.mode}: ${f.buildings.toLocaleString()} buildings drawn, ${f.plots} plots, ${this.lastMs.toFixed(1)} ms/frame${this.overviewMs ? `; overview bitmap built in ${this.overviewMs.toFixed(0)} ms` : ""}`
      : "2D map";
    return {
      fps: this.frameTimes.length ? this.frameTimes.length : undefined,
      drawCalls: f ? (f.mode === "overview" ? 1 : f.fills + 1) : undefined,
      objects: this.ix?.count,
      note,
    };
  }

  /* ---------- extras (overlays, tests, demo) ---------- */

  /** Colour override per building (CSS colour or null for the base colour). Pass null to reset. */
  setColors(fn: ((i: number, path: string) => string | null) | null): void {
    this.colorOf = fn;
    this.overview = null;
    this.invalidate();
  }

  getView(): View { return { ...this.view }; }
  setView(v: Partial<View>): void { this.view = { ...this.view, ...v }; this.hasView = true; this.invalidate(); }
  index(): MapIndex | null { return this.ix; }
  lastFrameInfo(): { info: FrameInfo | null; ms: number; overviewMs: number } { return { info: this.lastFrame, ms: this.lastMs, overviewMs: this.overviewMs }; }

  /** Draw now (synchronously) and return the time it took. For benchmarks. */
  drawNow(): number {
    this.draw();
    return this.lastMs;
  }

  /** Pick at canvas CSS-pixel coordinates. */
  pickAtCss(x: number, y: number): ScenePick | null {
    if (!this.ix) return null;
    const [wx, wz] = toWorld(this.view, x * this.dpr, y * this.dpr);
    const i = buildingAt(this.ix, wx, wz);
    if (i >= 0) return { kind: "file", path: this.ix.paths[i]! };
    const k = districtAt(this.ix, wx, wz);
    return k >= 0 ? { kind: "dir", path: this.ix.districts[k]!.path } : null;
  }

  invalidate(): void {
    if (this.raf || !this.canvas) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.frame();
    });
  }

  /* ---------- internals ---------- */

  private animateTo(to: View): void {
    this.hasView = true;
    this.anim = { from: { ...this.view }, to, t0: performance.now() };
    this.invalidate();
  }

  private frame(): void {
    if (this.anim) {
      const t = Math.min(1, (performance.now() - this.anim.t0) / ANIM_MS);
      this.view = lerpView(this.anim.from, { ...this.anim.to, w: this.view.w, h: this.view.h }, t);
      if (t >= 1) this.anim = null;
    }
    this.draw();
    if (this.anim) this.invalidate();
  }

  private ensureOverview(): void {
    if (this.overview || this.opts.noOverview || !this.ix || typeof document === "undefined") return;
    const { width, height, scale } = overviewSize(this.ix, this.opts.overviewSide ?? 4096);
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const ctx = c.getContext("2d", { alpha: false });
    if (!ctx) return;
    const t0 = performance.now();
    drawOverview(ctx as unknown as Ctx2D, this.ix, scale, width, height, this.colorOf);
    ctx.getImageData(0, 0, 1, 1); // flush, so the time below includes rasterising
    this.overviewMs = performance.now() - t0;
    this.overview = { image: c, scale, width, height, rect: this.ix.bounds };
  }

  private draw(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ix || !this.scratch) return;
    const t0 = performance.now();
    // Only build the overview once the view is zoomed out far enough to use it.
    if (!this.overview && !this.opts.noOverview) {
      const s = overviewSize(this.ix, this.opts.overviewSide ?? 4096).scale;
      if (this.view.scale <= s) this.ensureOverview();
    }
    this.lastFrame = drawMap(ctx as unknown as Ctx2D, this.ix, this.view, this.scratch, {
      lodPixels: (this.opts.lodPixels ?? 1) * this.dpr,
      overview: this.overview,
      dpr: this.dpr,
      selected: this.sel,
      hovered: this.hov && !(this.sel && this.sel.path === this.hov.path) ? this.hov : null,
      colorOf: this.colorOf,
    });
    const t1 = performance.now();
    this.lastMs = t1 - t0;
    this.frameTimes.push(t1);
  }

  private bindInput(c: HTMLCanvasElement): void {
    let down: { x: number; y: number; moved: boolean; id: number } | null = null;
    let lastTap: { t: number; x: number; y: number } | null = null;
    const css = (e: MouseEvent): [number, number] => {
      const r = c.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      c.addEventListener(type, fn as EventListener, o);
      this.cleanup.push(() => c.removeEventListener(type, fn as EventListener, o));
    };
    // T26 touch: two fingers pinch-zoom and pan (a pinch cancels the one-finger drag and pick).
    const pinch = new Pinch(c, {
      zoom: (x, y, f) => {
        const minScale = this.ix ? fitRect(this.ix.bounds, this.view.w, this.view.h, 0.03).scale / 4 : 0;
        this.view = zoomAt(this.view, x * this.dpr, y * this.dpr, f, minScale, 200 * this.dpr);
        this.hasView = true;
      },
      pan: (dx, dy) => { this.view = panBy(this.view, dx * this.dpr, dy * this.dpr); this.anim = null; this.invalidate(); },
    });
    on("pointerdown", (e) => {
      pinch.down(e);
      if (pinch.active) { down = null; return; }
      if (e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
      c.setPointerCapture?.(e.pointerId);
    });
    on("pointercancel", (e) => { pinch.up(e); down = null; });
    on("pointermove", (e) => {
      if (pinch.move(e)) return;
      if (down && e.pointerId === down.id) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!down.moved && Math.hypot(dx, dy) < 4) return;
        if (!down.moved) c.style.cursor = "grabbing";
        down.moved = true;
        this.anim = null;
        this.view = panBy(this.view, dx * this.dpr, dy * this.dpr);
        down.x = e.clientX; down.y = e.clientY;
        this.invalidate();
        return;
      }
      const [x, y] = css(e);
      const p = this.pickAtCss(x, y);
      if (p?.path !== this.hov?.path || p?.kind !== this.hov?.kind) {
        this.hov = p;
        for (const cb of this.hoverCbs) cb(p);
        this.invalidate();
      }
    });
    on("pointerup", (e) => {
      pinch.up(e);
      if (!down || e.pointerId !== down.id) return;
      const moved = down.moved;
      down = null;
      c.style.cursor = "grab";
      c.releasePointerCapture?.(e.pointerId);
      if (moved) return;
      const [x, y] = css(e);
      const p = this.pickAtCss(x, y);
      for (const cb of this.pickCbs) cb(p);
      // T26: double-tap focuses, like double-click.
      if (e.pointerType === "touch") {
        const now = e.timeStamp || performance.now();
        if (lastTap && now - lastTap.t < 350 && Math.hypot(x - lastTap.x, y - lastTap.y) < 30 && p) { this.focus(p); lastTap = null; }
        else lastTap = { t: now, x, y };
      }
    });
    on("pointerleave", () => {
      if (this.hov) {
        this.hov = null;
        for (const cb of this.hoverCbs) cb(null);
        this.invalidate();
      }
    });
    on("dblclick", (e) => {
      const [x, y] = css(e);
      const p = this.pickAtCss(x, y);
      if (p) this.focus(p);
    });
    on("wheel", (e) => {
      e.preventDefault();
      this.anim = null;
      const [x, y] = css(e);
      const k = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1;
      const factor = Math.exp(-e.deltaY * k * 0.0015);
      const minScale = this.ix ? fitRect(this.ix.bounds, this.view.w, this.view.h, 0.03).scale / 4 : 0;
      this.view = zoomAt(this.view, x * this.dpr, y * this.dpr, factor, minScale, 200 * this.dpr);
      this.hasView = true;
      this.invalidate();
    }, { passive: false });
  }
}
