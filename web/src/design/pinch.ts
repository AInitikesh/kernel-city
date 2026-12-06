// Two-finger pinch zoom and pan for the Canvas 2D scenes (T26: T11 map and graph).
// Feed it the canvas's pointer events; while two pointers are down it calls
// zoom(cssX, cssY, factor) about the midpoint and pan(dx, dy) as the midpoint moves.
export interface PinchHandlers {
  zoom(cssX: number, cssY: number, factor: number): void;
  pan(dx: number, dy: number): void;
}

export class Pinch {
  private pts = new Map<number, { x: number; y: number }>();
  private last: { d: number; mx: number; my: number } | null = null;

  constructor(private el: HTMLElement, private h: PinchHandlers) {}

  /** True while two or more pointers are down: single-pointer drag and pick must stand aside. */
  get active(): boolean {
    return this.pts.size >= 2;
  }

  down(e: PointerEvent): void {
    this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pts.size === 2) this.last = this.measure();
  }

  /** Returns true when the event was part of a pinch. */
  move(e: PointerEvent): boolean {
    if (!this.pts.has(e.pointerId)) return false;
    this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pts.size < 2 || !this.last) return false;
    const m = this.measure();
    const r = this.el.getBoundingClientRect();
    if (this.last.d > 0 && m.d > 0) this.h.zoom(m.mx - r.left, m.my - r.top, m.d / this.last.d);
    this.h.pan(m.mx - this.last.mx, m.my - this.last.my);
    this.last = m;
    return true;
  }

  up(e: PointerEvent): void {
    this.pts.delete(e.pointerId);
    if (this.pts.size < 2) this.last = null;
  }

  private measure(): { d: number; mx: number; my: number } {
    const [a, b] = [...this.pts.values()] as [{ x: number; y: number }, { x: number; y: number }];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }
}
