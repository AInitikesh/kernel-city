// Stub scene for the demo: a top-down Canvas 2D drawing of layout.json that
// implements SceneSlot. It stands in for T4's three.js city until that merges.
// Drag to pan, wheel to zoom, click to pick, hover for the status bar.

import type { Building, District, LayoutDoc } from "../shared/contracts";
import type { ScenePick, SceneSlot, SceneStats } from "./types";

interface View {
  cx: number; // world x at canvas centre
  cz: number;
  scale: number; // px per world unit
}

/** Pure picking helper (tested): topmost building, else deepest district, at world (x, z). */
export function pickAt(layout: LayoutDoc, x: number, z: number): ScenePick | null {
  for (const b of layout.buildings) {
    if (Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2) return { kind: "file", path: b.path };
  }
  let best: District | null = null;
  for (const d of layout.districts) {
    if (x >= d.x && x <= d.x + d.w && z >= d.z && z <= d.z + d.d && (!best || d.depth > best.depth)) best = d;
  }
  return best ? { kind: "dir", path: best.path } : null;
}

/** World-space rectangle of a pick, for focusing. */
export function rectOf(layout: LayoutDoc, pick: ScenePick): { x: number; z: number; w: number; d: number } | null {
  if (pick.kind === "file") {
    const b = layout.buildings.find((b) => b.path === pick.path);
    return b ? { x: b.x - b.w / 2, z: b.z - b.d / 2, w: b.w, d: b.d } : null;
  }
  const d = layout.districts.find((d) => d.path === pick.path);
  return d ? { x: d.x, z: d.z, w: d.w, d: d.d } : null;
}

export class StubScene implements SceneSlot {
  readonly id = "stub-2d";
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private layout: LayoutDoc | null = null;
  private view: View = { cx: 0, cz: 0, scale: 1 };
  private w = 0;
  private hgt = 0;
  private dpr = 1;
  private hl: ScenePick | null = null;
  private hov: ScenePick | null = null;
  private pickCbs = new Set<(p: ScenePick | null) => void>();
  private hoverCbs = new Set<(p: ScenePick | null) => void>();
  private maxH = 1;
  private frames = 0;
  private fps = 0;
  private lastFpsT = 0;
  private raf = 0;
  private dirty = true;
  private cleanup: (() => void)[] = [];

  mount(el: HTMLElement): void {
    const c = document.createElement("canvas");
    c.className = "kc-stub-canvas";
    c.setAttribute("aria-label", "City map (stub scene)");
    el.append(c);
    this.canvas = c;
    this.ctx = c.getContext("2d");
    this.bindInput(c);
    const loop = (t: number) => {
      if (this.dirty) {
        this.draw();
        this.dirty = false;
      }
      this.frames++;
      if (t - this.lastFpsT > 1000) {
        this.fps = Math.round((this.frames * 1000) / (t - this.lastFpsT || 1));
        this.frames = 0;
        this.lastFpsT = t;
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  unmount(): void {
    cancelAnimationFrame(this.raf);
    for (const f of this.cleanup) f();
    this.cleanup = [];
    this.canvas?.remove();
    this.canvas = null;
    this.ctx = null;
  }

  resize(width: number, height: number): void {
    if (!this.canvas) return;
    this.dpr = window.devicePixelRatio || 1;
    this.w = width;
    this.hgt = height;
    this.canvas.width = Math.max(1, Math.round(width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(height * this.dpr));
    this.canvas.style.width = width + "px";
    this.canvas.style.height = height + "px";
    if (this.layout && this.view.scale === 1) this.home();
    this.dirty = true;
  }

  setLayout(layout: LayoutDoc): void {
    this.layout = layout;
    this.maxH = Math.max(1, ...layout.buildings.map((b) => b.height));
    this.home();
  }

  highlight(pick: ScenePick | null): void {
    this.hl = pick;
    this.dirty = true;
  }

  focus(pick: ScenePick): void {
    if (!this.layout) return;
    const r = rectOf(this.layout, pick);
    if (!r) return;
    const pad = pick.kind === "file" ? Math.max(r.w, r.d) * 4 : Math.max(r.w, r.d) * 0.15;
    this.fit(r.x - pad, r.z - pad, r.w + 2 * pad, r.d + 2 * pad);
  }

  home(): void {
    if (!this.layout) return;
    const b = this.layout.bounds;
    this.fit(b.min_x, b.min_z, b.max_x - b.min_x, b.max_z - b.min_z, 0.95);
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
    return { fps: this.fps, objects: this.layout?.buildings.length ?? 0, note: "stub 2D scene (T4 pending)" };
  }

  private fit(x: number, z: number, w: number, d: number, margin = 1): void {
    if (!this.w || !this.hgt) return;
    this.view = {
      cx: x + w / 2,
      cz: z + d / 2,
      scale: Math.min(this.w / Math.max(w, 1e-3), this.hgt / Math.max(d, 1e-3)) * margin,
    };
    this.dirty = true;
  }

  private toWorld(px: number, py: number): [number, number] {
    return [(px - this.w / 2) / this.view.scale + this.view.cx, (py - this.hgt / 2) / this.view.scale + this.view.cz];
  }

  private bindInput(c: HTMLCanvasElement): void {
    let drag: { x: number; y: number; moved: boolean } | null = null;
    const on = <K extends keyof HTMLElementEventMap>(t: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      c.addEventListener(t, f as EventListener, o);
      this.cleanup.push(() => c.removeEventListener(t, f as EventListener));
    };
    on("pointerdown", (e) => {
      drag = { x: e.offsetX, y: e.offsetY, moved: false };
      c.setPointerCapture(e.pointerId);
    });
    on("pointermove", (e) => {
      if (drag) {
        const dx = e.offsetX - drag.x;
        const dy = e.offsetY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
        if (drag.moved) {
          this.view.cx -= dx / this.view.scale;
          this.view.cz -= dy / this.view.scale;
          drag.x = e.offsetX;
          drag.y = e.offsetY;
          this.dirty = true;
        }
        return;
      }
      if (!this.layout) return;
      const [x, z] = this.toWorld(e.offsetX, e.offsetY);
      const p = pickAt(this.layout, x, z);
      if (p?.path !== this.hov?.path) {
        this.hov = p;
        this.dirty = true;
        for (const cb of this.hoverCbs) cb(p);
      }
    });
    on("pointerup", (e) => {
      const d = drag;
      drag = null;
      if (d && !d.moved && this.layout) {
        const [x, z] = this.toWorld(e.offsetX, e.offsetY);
        const p = pickAt(this.layout, x, z);
        for (const cb of this.pickCbs) cb(p);
      }
    });
    on("pointerleave", () => {
      if (this.hov) {
        this.hov = null;
        this.dirty = true;
        for (const cb of this.hoverCbs) cb(null);
      }
    });
    on(
      "wheel",
      (e) => {
        e.preventDefault();
        const [x, z] = this.toWorld(e.offsetX, e.offsetY);
        const k = Math.exp(-e.deltaY * 0.0015);
        this.view.scale = Math.min(400, Math.max(0.2, this.view.scale * k));
        // Keep the point under the cursor fixed.
        this.view.cx = x - (e.offsetX - this.w / 2) / this.view.scale;
        this.view.cz = z - (e.offsetY - this.hgt / 2) / this.view.scale;
        this.dirty = true;
      },
      { passive: false },
    );
  }

  private draw(): void {
    const ctx = this.ctx;
    if (!ctx || !this.layout) return;
    const s = this.view.scale;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = "#0f1217";
    ctx.fillRect(0, 0, this.w, this.hgt);
    ctx.setTransform(this.dpr * s, 0, 0, this.dpr * s, this.dpr * (this.w / 2 - this.view.cx * s), this.dpr * (this.hgt / 2 - this.view.cz * s));

    const ds = [...this.layout.districts].sort((a, b) => a.depth - b.depth);
    for (const d of ds) {
      ctx.fillStyle = d.depth === 1 ? "#171c24" : "#1d2430";
      ctx.fillRect(d.x, d.z, d.w, d.d);
      ctx.lineWidth = 1 / s;
      ctx.strokeStyle = "#2c3644";
      ctx.strokeRect(d.x, d.z, d.w, d.d);
    }
    for (const b of this.layout.buildings) this.drawBuilding(ctx, b, false);

    const hl = this.hl;
    if (hl) {
      const r = rectOf(this.layout, hl);
      if (r) {
        ctx.lineWidth = 2.5 / s;
        ctx.strokeStyle = "#ffcc4d";
        ctx.strokeRect(r.x, r.z, r.w, r.d);
      }
    }
    if (this.hov && this.hov.path !== hl?.path) {
      const r = rectOf(this.layout, this.hov);
      if (r) {
        ctx.lineWidth = 1.5 / s;
        ctx.strokeStyle = "#8fb8ff";
        ctx.strokeRect(r.x, r.z, r.w, r.d);
      }
    }

    // District labels in screen space, only when big enough to read.
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillStyle = "#9aa7b8";
    for (const d of ds) {
      const px = (d.x - this.view.cx) * s + this.w / 2;
      const pz = (d.z - this.view.cz) * s + this.hgt / 2;
      if (d.w * s > 70 && d.d * s > 30) ctx.fillText(d.path + "/", px + 4, pz + 13);
    }
  }

  private drawBuilding(ctx: CanvasRenderingContext2D, b: Building, _hl: boolean): void {
    const t = Math.sqrt(b.height / this.maxH);
    const l = 30 + Math.round(t * 45);
    ctx.fillStyle = `hsl(212, 35%, ${l}%)`;
    ctx.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
  }
}
