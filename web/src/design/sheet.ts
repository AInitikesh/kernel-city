// Bottom sheet (T26): the phone container for the inspector, panes and legends.
// Snap points closed / peek / half / full. Drag the handle (or swipe the header);
// a fast flick goes to the next snap in its direction, otherwise the nearest snap
// wins. The handle is a button: Enter/Space cycles, ArrowUp/ArrowDown step,
// Escape closes (when the sheet has focus). Pure snap maths is exported for tests.

export type Snap = "closed" | "peek" | "half" | "full";
export const SNAPS: readonly Snap[] = ["closed", "peek", "half", "full"];

/** Visible height (px) of each snap for an available height `avail` (viewport minus the top bar). */
export function snapHeights(avail: number, peek = 176): Record<Snap, number> {
  const full = Math.max(0, Math.round(avail));
  const pk = Math.min(peek, full);
  const half = Math.max(pk, Math.round(full * 0.52));
  return { closed: 0, peek: pk, half, full };
}

/** px/ms above which a release counts as a flick. */
export const FLICK_VELOCITY = 0.5;

/**
 * Where a drag released at visible height `h` with velocity `v` (px/ms, positive =
 * growing) settles. Flicks move one snap in their direction from the nearest
 * snap below/above; otherwise the nearest snap. `allowClosed` false keeps it open.
 */
export function settle(h: number, v: number, heights: Record<Snap, number>, allowClosed = true): Snap {
  const order = SNAPS.filter((s) => allowClosed || s !== "closed");
  if (Math.abs(v) >= FLICK_VELOCITY) {
    if (v > 0) return order.find((s) => heights[s] > h + 1) ?? order[order.length - 1]!;
    for (let i = order.length - 1; i >= 0; i--) if (heights[order[i]!] < h - 1) return order[i]!;
    return order[0]!;
  }
  let best = order[0]!;
  for (const s of order) if (Math.abs(heights[s] - h) < Math.abs(heights[best] - h)) best = s;
  return best;
}

/** The next snap up (+1) or down (-1) from `s`. */
export function step(s: Snap, dir: 1 | -1, allowClosed = true): Snap {
  const order = SNAPS.filter((x) => allowClosed || x !== "closed");
  const i = Math.max(0, order.indexOf(s));
  return order[Math.min(order.length - 1, Math.max(0, i + dir))]!;
}

export interface SheetOptions {
  /** The sheet element: its height is set to the visible height. */
  el: HTMLElement;
  /** The drag handle (a button). Pointer drags on `dragArea` (default: handle) move the sheet. */
  handle: HTMLElement;
  dragArea?: HTMLElement;
  /** Available height (px), e.g. viewport minus the top bar. */
  avail: () => number;
  peek?: number;
  onSnap?: (s: Snap) => void;
}

/** Drives a sheet element: drag, snap, keyboard. CSS animates `height` between snaps. */
export class BottomSheet {
  snap: Snap = "closed";
  /** Off on desktop/tablet: the element is then left alone (no height, no inert). */
  enabled = true;
  private o: SheetOptions;
  private drag: { y0: number; h0: number; t: number; y: number; v: number; id: number; moved: boolean } | null = null;
  private off: (() => void)[] = [];
  private raf = 0;
  private pendingH = -1;

  constructor(o: SheetOptions) {
    this.o = o;
    const area = o.dragArea ?? o.handle;
    const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement | Window, ev: K, fn: (e: HTMLElementEventMap[K]) => void) => {
      el.addEventListener(ev, fn as EventListener);
      this.off.push(() => el.removeEventListener(ev, fn as EventListener));
    };
    on(area, "pointerdown", (e) => this.down(e));
    on(area, "pointermove", (e) => this.move(e));
    on(area, "pointerup", (e) => this.up(e));
    on(area, "pointercancel", (e) => this.up(e));
    on(o.handle, "click", () => {
      if (this.suppressClick) { this.suppressClick = false; return; }
      this.set(this.snap === "full" ? "peek" : step(this.snap, 1));
    });
    on(o.handle, "keydown", (e) => {
      if (e.key === "ArrowUp") { e.preventDefault(); this.set(step(this.snap, 1)); }
      else if (e.key === "ArrowDown") { e.preventDefault(); this.set(step(this.snap, -1)); }
    });
    o.handle.setAttribute("aria-label", "Resize panel");
    this.render();
  }

  private suppressClick = false;

  heights(): Record<Snap, number> {
    return snapHeights(this.o.avail(), this.o.peek);
  }

  /** Go to a snap point (animated by CSS). */
  set(s: Snap): void {
    const was = this.snap;
    this.snap = s;
    this.render();
    if (s !== was) this.o.onSnap?.(s);
  }

  /** Open to at least `s` (does not shrink a taller sheet). */
  openAtLeast(s: Snap): void {
    if (SNAPS.indexOf(this.snap) < SNAPS.indexOf(s)) this.set(s);
  }

  /** Turn the sheet behaviour on (phone) or off (side panels). */
  enable(on: boolean): void {
    this.enabled = on;
    const el = this.o.el;
    if (!on) {
      delete el.dataset.snap;
      el.classList.remove("is-dragging", "ds-sheet");
      el.style.removeProperty("height");
      el.removeAttribute("inert");
      this.o.handle.removeAttribute("aria-expanded");
    } else {
      el.classList.add("ds-sheet");
      this.render();
    }
  }

  /** Re-apply the current snap (after a viewport resize). */
  render(): void {
    if (!this.enabled) return;
    const el = this.o.el;
    el.dataset.snap = this.snap;
    el.classList.remove("is-dragging");
    el.style.height = this.heights()[this.snap] + "px";
    this.o.handle.setAttribute("aria-expanded", String(this.snap !== "closed" && this.snap !== "peek"));
    el.toggleAttribute("inert", this.snap === "closed");
  }

  private down(e: PointerEvent): void {
    if (!this.enabled || (e.button !== undefined && e.button > 0)) return;
    // Buttons inside the drag area (tabs, close) keep their clicks unless the pointer moves.
    this.drag = { y0: e.clientY, h0: this.heights()[this.snap], t: e.timeStamp || performance.now(), y: e.clientY, v: 0, id: e.pointerId, moved: false };
  }

  private move(e: PointerEvent): void {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.abs(dy) < 6) return;
    if (!d.moved) {
      d.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      this.o.el.classList.add("is-dragging");
    }
    const now = e.timeStamp || performance.now();
    const dt = Math.max(1, now - d.t);
    d.v = 0.8 * (-(e.clientY - d.y) / dt) + 0.2 * d.v;
    d.t = now;
    d.y = e.clientY;
    const h = Math.max(0, Math.min(this.heights().full, d.h0 - dy));
    this.pendingH = h;
    // One style write per frame while dragging.
    if (!this.raf && typeof requestAnimationFrame === "function") {
      this.raf = requestAnimationFrame(() => {
        this.raf = 0;
        if (this.pendingH >= 0) this.o.el.style.height = this.pendingH + "px";
      });
    } else if (typeof requestAnimationFrame !== "function") this.o.el.style.height = h + "px";
  }

  private up(e: PointerEvent): void {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    if (!d.moved) return;
    this.suppressClick = true;
    setTimeout(() => (this.suppressClick = false), 0);
    // A drag that ends on a tab must not also click it.
    const stop = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener("click", stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 0);
    const h = Math.max(0, d.h0 - (e.clientY - d.y0));
    this.pendingH = -1;
    this.set(settle(h, d.v, this.heights()));
  }

  /** Feed a whole drag (tests, and programmatic gestures). */
  dragBy(dy: number, ms: number): Snap {
    const h0 = this.heights()[this.snap];
    const h = Math.max(0, Math.min(this.heights().full, h0 - dy));
    this.set(settle(h, -dy / Math.max(1, ms), this.heights()));
    return this.snap;
  }

  dispose(): void {
    if (this.raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.raf);
    for (const f of this.off) f();
  }
}
