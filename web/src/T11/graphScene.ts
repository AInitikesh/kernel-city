// The "Call graph" view: a layered caller/callee graph of the selection, drawn
// on a Canvas 2D. Callers are to the left of the focus, callees to the right,
// one column per hop. Dashed = indirect and unconfirmed (as T10's roads).
//
// The SceneSlot interface only passes file/dir picks, but the graph needs the
// call data and the selected function. It gets them from a GraphContext:
//   attach(ctx), which the T5 shell calls after every mount (SceneSlot.attach,
//   T18) with its ShellContext (data, store, select, registerCommand), or a
//   demo calls. Duck-typed, no import from T5.
// Without a context it graphs the highlighted file or dir from `source`, if given.
import type { SymbolId } from "../shared/contracts";
import type { Focus } from "../T10/roads";
import { buildGraph, graphSummary, layoutGraph, MAX_GRAPH_HOPS, type GEdge, type GNode, type Graph, type GraphLayout, type GraphSource } from "./graph";
import type { ScenePick, SceneSlot, SceneStats } from "../shared/scene";
import { font, hexInt, paletteHex } from "../design/tokens";
import { intCss, mixInt, sceneCss } from "../design/scene";
import { onThemeChange, theme } from "../design/theme";
import { Pinch } from "../design/pinch";
import { fitRect, lerpView, panBy, toScreen, toWorld, zoomAt, type View } from "./viewport";

export type GraphSelection =
  | { kind: "file"; path: string }
  | { kind: "dir"; path: string }
  | { kind: "symbol"; id: SymbolId }
  | null;

export interface GraphCommand {
  id: string; title: string; key?: string; group?: string; enabled?(): boolean; run(): void;
}

/** The part of T5's ShellContext the graph uses. */
export interface GraphContext {
  data: GraphSource;
  store: { get(): { selection: GraphSelection }; subscribe(l: (s: { selection: GraphSelection }, prev: { selection: GraphSelection }) => void): () => void };
  select(sel: GraphSelection, opts?: { focus?: boolean }): void;
  registerCommand?(cmd: GraphCommand): () => void;
}

export function isGraphContext(x: unknown): x is GraphContext {
  const c = x as GraphContext | null;
  return !!c && typeof c === "object" && !!c.data && typeof c.data.callers === "function" &&
    typeof c.data.callees === "function" && !!c.store && typeof c.store.get === "function" && typeof c.select === "function";
}

export function focusOf(sel: GraphSelection): Focus | null {
  if (!sel) return null;
  return sel.kind === "symbol" ? { kind: "symbol", id: sel.id } : { kind: sel.kind, path: sel.path };
}

function focusKey(f: Focus | null): string {
  return !f ? "" : f.kind === "symbol" ? `s:${f.id}` : `${f.kind}:${f.path}`;
}

export const NODE_W = 210;
export const NODE_H = 20;
/** CSS px reserved for the legend before it can be measured (3 lines + padding + gap). */
const LEGEND_H = 72;
const COL_GAP = 280;
const ROW_GAP = 28;
/**
 * Compact geometry for narrow scenes (a phone, or desktop with the Tours column and a
 * pane open): narrower nodes and tighter columns, so a width-limited graph is drawn
 * about 45% larger and its text stays readable. Long labels are cut with an ellipsis.
 */
const COMPACT_NODE_W = 150;
const COMPACT_COL_GAP = 190;
/** Use compact geometry when the full-size fit would draw node text below this (CSS px). */
const READABLE_FONT_PX = 12;
/** Graph colours from the T26 tokens of the theme in effect (read per draw, so a theme switch repaints). */
function gc() {
  const t = theme();
  const sc = sceneCss(t);
  const bg = hexInt(sc.background);
  const out = paletteHex(t.ramps.roads.out), inn = paletteHex(t.ramps.roads.in);
  return {
    bg: sc.background, out, inn, dim: t.color["text-muted"], text: t.color["text-primary"],
    focus: t.color["accent"], focusText: t.color["accent-fg"], sel: sc.selection,
    callerFill: intCss(mixInt(bg, hexInt(inn), 0.22)), calleeFill: intCss(mixInt(bg, hexInt(out), 0.22)),
    nodeFill: intCss(mixInt(bg, hexInt(t.color["text-muted"]), 0.18)),
    legendBg: sc.labelBg, warn: t.color["warn"], mono: font.mono,
  };
}

export interface GraphSceneOptions {
  /** Fixed context (demo/tests). Otherwise the shell's attach(). */
  context?: GraphContext;
  /** Data for pick-driven graphs when no context is found. */
  source?: GraphSource;
}

export class GraphScene implements SceneSlot {
  readonly id = "graph-2d";
  private canvas: HTMLCanvasElement | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private ctx: GraphContext | null;
  private unsubs: (() => void)[] = [];
  private cleanup: (() => void)[] = [];
  private pick: ScenePick | null = null;
  private hops = 1;
  private graph: Graph | null = null;
  private lay: GraphLayout | null = null;
  private key = "";
  private viewKey = "";
  private view: View = { cx: 0, cz: 0, scale: 1, w: 1, h: 1 };
  private dpr = 1;
  private raf = 0;
  private anim: { from: View; to: View; t0: number } | null = null;
  private hover: GNode | null = null;
  private pickCbs = new Set<(p: ScenePick | null) => void>();
  private hoverCbs = new Set<(p: ScenePick | null) => void>();
  private lastMs = 0;
  private buildMs = 0;
  private frames: number[] = [];

  constructor(private opts: GraphSceneOptions = {}) {
    this.ctx = opts.context ?? null;
  }

  /** Give the scene the shell context (data, selection, commands). */
  attach(ctx: GraphContext): void {
    if (this.ctx === ctx && this.unsubs.length) return;
    this.detach();
    this.ctx = ctx;
    if (this.canvas) this.bindContext();
    this.refresh();
  }

  /* ---------- SceneSlot ---------- */

  mount(el: HTMLElement): void {
    const c = document.createElement("canvas");
    c.className = "kc-t11-graph";
    c.setAttribute("aria-label", "Caller and callee graph");
    c.style.display = "block";
    c.style.width = "100%";
    c.style.height = "100%";
    c.style.touchAction = "none";
    el.append(c);
    this.canvas = c;
    this.ctx2d = c.getContext("2d", { alpha: false });
    this.bindInput(c);
    if (this.ctx) this.bindContext();
    this.offTheme?.();
    this.offTheme = onThemeChange(() => this.invalidate()); // T26: colours are read per draw
    this.invalidate();
  }

  private offTheme: (() => void) | null = null;

  unmount(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.offTheme?.();
    this.offTheme = null;
    this.detach();
    for (const f of this.cleanup) f();
    this.cleanup = [];
    this.canvas?.remove();
    this.canvas = null;
    this.ctx2d = null;
    this.anim = null;
  }

  resize(width: number, height: number): void {
    if (!this.canvas) return;
    this.dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(width * this.dpr)), h = Math.max(1, Math.round(height * this.dpr));
    // The shell calls resize when the overlay chips change height too (--kc-safe-top),
    // so refit then even if the canvas size is unchanged.
    const top = this.safeTop(), bottom = this.safeBottom();
    if (this.canvas.width === w && this.canvas.height === h && top === this.fittedTop && bottom === this.fittedBottom) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.view = { ...this.view, w, h };
    this.fit(false);
  }

  /** --kc-safe-top and --kc-safe-bottom at the last fit. */
  private fittedTop = -1;
  private fittedBottom = -1;

  setLayout(): void {
    // The graph does not use the city layout.
    this.invalidate();
  }

  highlight(pick: ScenePick | null): void {
    this.pick = pick;
    this.refresh();
  }

  focus(pick: ScenePick): void {
    // Centre the node for this file, if the graph has one.
    const n = this.graph?.nodes.find((n) => n.file === pick.path || n.id === pick.path);
    const p = n && this.lay?.pos.get(n.id);
    if (!p || !n) return;
    // The graph's own focus node is its centre: fit the whole graph instead, so the
    // column headings stay clear of the legend.
    if (n.focus) { this.fit(true); return; }
    // Otherwise centre the node in the area below the overlay chips and the legend.
    const top = (this.safeTop() + this.legendHeight()) * this.dpr;
    const bottom = this.safeBottom() * this.dpr;
    this.animateTo({ ...this.view, cx: p.x, cz: p.y - (top - bottom) / 2 / this.view.scale });
  }

  home(): void {
    this.fit(true);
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
    this.frames = this.frames.filter((t) => now - t < 1000);
    const g = this.graph;
    return {
      fps: this.frames.length || undefined,
      objects: g ? g.nodes.length : 0,
      objectsLabel: "nodes",
      note: g ? `graph: ${graphSummary(g)}; built in ${this.buildMs.toFixed(0)} ms` : "graph: nothing selected",
    };
  }

  /* ---------- extras ---------- */

  getGraph(): Graph | null { return this.graph; }
  getHops(): number { return this.hops; }

  setHops(h: number): void {
    const n = Math.max(1, Math.min(MAX_GRAPH_HOPS, h));
    if (n === this.hops) return;
    this.hops = n;
    this.key = "";
    this.refresh();
  }

  /* ---------- internals ---------- */

  private bindContext(): void {
    const ctx = this.ctx;
    if (!ctx || this.unsubs.length) return;
    this.unsubs.push(ctx.store.subscribe((s, prev) => { if (s.selection !== prev.selection) this.refresh(); }));
    if (ctx.registerCommand) {
      const on = () => !!this.canvas;
      this.unsubs.push(
        ctx.registerCommand({ id: "graph-more-hops", title: "Call graph: one more hop", key: "=", group: "Call graph", enabled: on, run: () => this.setHops(this.hops + 1) }),
        ctx.registerCommand({ id: "graph-fewer-hops", title: "Call graph: one hop fewer", key: "-", group: "Call graph", enabled: on, run: () => this.setHops(this.hops - 1) }),
      );
    }
  }

  private detach(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
  }

  private currentFocus(): Focus | null {
    if (this.ctx) return focusOf(this.ctx.store.get().selection);
    return this.pick ? { kind: this.pick.kind, path: this.pick.path } : null;
  }

  private source(): GraphSource | null {
    return this.ctx?.data ?? this.opts.source ?? null;
  }

  /** Rebuild the graph if the focus or hops changed. */
  refresh(): void {
    const f = this.currentFocus();
    const view = `${focusKey(f)}#${this.hops}#${this.source() ? 1 : 0}`;
    // T25: the data generation (T17 shards, T21 initcall edges, trace-confirmed edges)
    // is part of the key, so an open graph rebuilds when call data arrives. Only a
    // new focus or hop count refits the camera.
    const gen = (this.source() as { generation?: number } | null)?.generation ?? 0;
    const key = `${view}#${gen}`;
    if (key === this.key) { this.invalidate(); return; }
    const refit = view !== this.viewKey;
    this.key = key;
    this.viewKey = view;
    const src = this.source();
    const t0 = performance.now();
    this.graph = f && src ? buildGraph(src, f, this.hops) : null;
    // Keep the current geometry; a refit below picks full or compact for the scene.
    this.lay = this.graph ? layoutGraph(this.graph, this.geom.colGap, ROW_GAP) : null;
    this.buildMs = performance.now() - t0;
    this.hover = null;
    if (refit) this.fit(false);
    else this.invalidate();
  }

  /** Node width and column gap in world units: full size, or compact in narrow scenes. */
  private geom = { nodeW: NODE_W, colGap: COL_GAP };

  /** The graph's bounds for the current layout and node width. */
  private bounds(): { minX: number; minY: number; maxX: number; maxY: number } {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const half = this.geom.nodeW / 2;
    for (const p of this.lay!.pos.values()) {
      minX = Math.min(minX, p.x - half); maxX = Math.max(maxX, p.x + half);
      minY = Math.min(minY, p.y - NODE_H); maxY = Math.max(maxY, p.y + NODE_H);
    }
    return { minX, minY, maxX, maxY };
  }

  /** Pick full or compact geometry for the scene size, re-laying out if it changes. */
  private chooseGeometry(availH: number): void {
    if (!this.graph) return;
    const want = (g: { nodeW: number; colGap: number }) => {
      if (g.colGap !== this.geom.colGap) this.lay = layoutGraph(this.graph!, g.colGap, ROW_GAP);
      this.geom = g;
    };
    want({ nodeW: NODE_W, colGap: COL_GAP });
    const b = this.bounds();
    const sw = (this.view.w * 0.92) / Math.max(1, b.maxX - b.minX);
    const sh = (availH * 0.92) / Math.max(1, b.maxY - b.minY + 60);
    // Width-limited and the text would be small: go compact.
    const s = Math.min(sw, sh, 1.6 * this.dpr);
    if (sw < sh && 12 * s < READABLE_FONT_PX * this.dpr) want({ nodeW: COMPACT_NODE_W, colGap: COMPACT_COL_GAP });
  }

  private fit(animate: boolean): void {
    if (!this.lay || !this.lay.pos.size) { this.invalidate(); return; }
    // Leave room for the column headings (world units) and, in screen space, for the
    // overlay chips the shell floats over the scene plus the legend under them.
    this.fittedTop = this.safeTop();
    this.fittedBottom = this.safeBottom();
    const top = (this.fittedTop + this.legendHeight()) * this.dpr;
    const bottom = this.fittedBottom * this.dpr; // the phone sheet
    const availH = Math.max(1, this.view.h - top - bottom);
    this.chooseGeometry(availH);
    const { minX, minY, maxX, maxY } = this.bounds();
    const f = fitRect({ minX, minZ: minY - 60, maxX, maxZ: maxY }, this.view.w, availH, 0.04, 1.6 * this.dpr);
    const to: View = { ...f, h: this.view.h, cz: f.cz - (top - bottom) / 2 / f.scale };
    if (animate) this.animateTo(to);
    else { this.view = to; this.invalidate(); }
  }

  private animateTo(to: View): void {
    this.anim = { from: { ...this.view }, to, t0: performance.now() };
    this.invalidate();
  }

  invalidate(): void {
    if (this.raf || !this.canvas) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      if (this.anim) {
        const t = Math.min(1, (performance.now() - this.anim.t0) / 400);
        this.view = lerpView(this.anim.from, { ...this.anim.to, w: this.view.w, h: this.view.h }, t);
        if (t >= 1) this.anim = null;
      }
      this.draw();
      if (this.anim) this.invalidate();
    });
  }

  nodeAt(cssX: number, cssY: number): GNode | null {
    if (!this.graph || !this.lay) return null;
    const [x, y] = toWorld(this.view, cssX * this.dpr, cssY * this.dpr);
    for (const n of this.graph.nodes) {
      const p = this.lay.pos.get(n.id)!;
      if (Math.abs(x - p.x) <= this.geom.nodeW / 2 && Math.abs(y - p.y) <= NODE_H / 2) return n;
    }
    return null;
  }

  private draw(): void {
    const G = gc();
    const c = this.ctx2d;
    if (!c) return;
    const t0 = performance.now();
    const v = this.view, d = this.dpr;
    c.fillStyle = G.bg;
    c.fillRect(0, 0, v.w, v.h);
    const g = this.graph, lay = this.lay;
    c.font = `${Math.round(12 * d)}px ${G.mono}`;
    c.textBaseline = "middle";
    if (!g || !lay) {
      c.fillStyle = G.dim;
      const msg = !this.source()
        ? "Call graph: no call data loaded."
        : "Select a function, file or directory (Ctrl+K) to see its callers and callees.";
      c.fillText(msg, 20 * d, 30 * d);
      this.lastMs = performance.now() - t0;
      return;
    }
    const byId = new Map(g.nodes.map((n) => [n.id, n]));
    const s = v.scale;
    // Column headings.
    c.fillStyle = G.dim;
    c.textAlign = "center";
    for (let col = lay.minCol; col <= lay.maxCol; col++) {
      const [sx, sy] = toScreen(v, col * this.geom.colGap, -lay.height / 2 - 30);
      const label = col === 0 ? "focus" : `${col < 0 ? "callers" : "callees"}${Math.abs(col) > 1 ? ` (hop ${Math.abs(col)})` : ""}`;
      c.fillText(label, sx, Math.max(sy, 50 * d));
    }
    c.textAlign = "left";
    // Edges.
    c.lineWidth = Math.max(1, 1.2 * d);
    for (const e of g.edges) this.drawEdge(c, e, byId, lay);
    c.setLineDash([]);
    c.globalAlpha = 1;
    // Nodes.
    const fontPx = Math.max(6, 12 * s);
    const showText = fontPx >= 5;
    c.font = `${fontPx.toFixed(1)}px ${G.mono}`;
    for (const n of g.nodes) {
      const p = lay.pos.get(n.id)!;
      const [sx, sy] = toScreen(v, p.x - this.geom.nodeW / 2, p.y - NODE_H / 2);
      const w = this.geom.nodeW * s, h = NODE_H * s;
      if (sx > v.w || sy > v.h || sx + w < 0 || sy + h < 0) continue;
      c.fillStyle = n.focus ? G.focus : n.col < 0 ? G.callerFill : n.col > 0 ? G.calleeFill : G.nodeFill;
      c.fillRect(sx, sy, w, h);
      const sel = this.isSelected(n);
      if (sel || n === this.hover) {
        c.strokeStyle = G.sel;
        c.lineWidth = (sel ? 2 : 1) * d;
        c.strokeRect(sx, sy, w, h);
      }
      if (showText) {
        c.fillStyle = n.focus ? G.focusText : G.text;
        c.fillText(nodeLabel(c, n, w - 8 * s), sx + 4 * s, sy + h / 2);
      }
    }
    this.drawLegend(c, g);
    const t1 = performance.now();
    this.lastMs = t1 - t0;
    this.frames.push(t1);
  }

  private isSelected(n: GNode): boolean {
    const sel = this.ctx?.store.get().selection;
    if (sel?.kind === "symbol") return n.id === sel.id;
    const p = sel ?? this.pick;
    return !!p && p.kind === "file" && n.kind === "file" && n.id === p.path;
  }

  private drawEdge(c: CanvasRenderingContext2D, e: GEdge, byId: Map<string, GNode>, lay: GraphLayout): void {
    const G = gc();
    const a = byId.get(e.from), b = byId.get(e.to);
    if (!a || !b) return;
    const pa = lay.pos.get(a.id)!, pb = lay.pos.get(b.id)!;
    const out = b.col > 0 || (a.col >= 0 && b.col >= 0);
    c.strokeStyle = out ? G.out : G.inn;
    c.globalAlpha = Math.abs(a.col) > 1 || Math.abs(b.col) > 1 ? 0.45 : 0.85;
    c.setLineDash(e.kind === "indirect" && e.confidence === "unconfirmed" ? [6 * this.dpr, 4 * this.dpr] : []);
    c.beginPath();
    const v = this.view;
    if (a.col < b.col) {
      const [x0, y0] = toScreen(v, pa.x + this.geom.nodeW / 2, pa.y);
      const [x1, y1] = toScreen(v, pb.x - this.geom.nodeW / 2, pb.y);
      const mx = (x0 + x1) / 2;
      c.moveTo(x0, y0);
      c.bezierCurveTo(mx, y0, mx, y1, x1, y1);
    } else {
      // Same column or backwards (recursion, callers calling each other): loop on the outer side.
      const side = a.col < 0 || (a.col === 0 && b.col < 0) ? -1 : 1;
      const [x0, y0] = toScreen(v, pa.x + (side * this.geom.nodeW) / 2, pa.y);
      const [x1, y1] = toScreen(v, pb.x + (side * this.geom.nodeW) / 2, pb.y);
      const bulge = side * (30 + Math.abs(pa.y - pb.y) * 0.3) * v.scale;
      c.moveTo(x0, y0);
      c.bezierCurveTo(x0 + bulge, y0, x1 + bulge, y1, x1, y1);
    }
    c.stroke();
    c.globalAlpha = 1;
  }

  /** CSS px of the scene's top edge covered by the shell's overlay chips (0 if none). */
  private safeTop(): number {
    return this.safeVar("--kc-safe-top");
  }

  /** CSS px of the scene's bottom edge covered by the phone's bottom sheet (0 if none). */
  private safeBottom(): number {
    return this.safeVar("--kc-safe-bottom");
  }

  private safeVar(name: string): number {
    const el = this.canvas?.parentElement;
    if (!el || typeof getComputedStyle === "undefined") return 0;
    return parseFloat(getComputedStyle(el).getPropertyValue(name)) || 0;
  }

  /**
   * The legend's lines, each wrapped at word boundaries to fit the canvas width
   * (phones), with the original line index for colouring.
   */
  private legendLines(c: CanvasRenderingContext2D, g: Graph): { text: string; i: number }[] {
    const G = gc();
    const d = this.dpr;
    const f = g.focus;
    const title = f.kind === "symbol" ? `${f.id}` : `${f.kind} ${f.path || "(root)"}`;
    const lines = [
      title,
      graphSummary(g),
      "left: callers   right: callees   dashed: indirect, unconfirmed   = / - : hops",
    ];
    c.font = `${Math.round(11 * d)}px ${G.mono}`;
    const maxW = Math.max(80 * d, this.view.w - 32 * d);
    const out: { text: string; i: number }[] = [];
    lines.forEach((line, i) => {
      let cur = "";
      for (const word of line.split(/(\s+)/)) {
        const next = cur + word;
        if (cur.trim() && c.measureText(next).width > maxW) { out.push({ text: cur.trimEnd(), i }); cur = word.trimStart(); }
        else cur = next;
      }
      if (cur.trim()) out.push({ text: cur.trimEnd(), i });
    });
    return out;
  }

  /** CSS px the legend box takes, plus a gap below it. */
  private legendHeight(): number {
    const c = this.ctx2d;
    if (!c || !this.graph) return LEGEND_H;
    return this.legendLines(c, this.graph).length * 16 + 8 + 16;
  }

  private drawLegend(c: CanvasRenderingContext2D, g: Graph): void {
    const G = gc();
    const d = this.dpr;
    const top = this.safeTop();
    const lines = this.legendLines(c, g);
    const w = Math.max(...lines.map((l) => c.measureText(l.text).width)) + 16 * d;
    c.fillStyle = G.legendBg;
    c.fillRect(8 * d, (8 + top) * d, w, (lines.length * 16 + 8) * d);
    lines.forEach((l, k) => {
      c.fillStyle = l.i === 0 ? G.focus : g.omittedNodes > 0 && l.i === 1 ? G.warn : G.text;
      c.fillText(l.text, 16 * d, (20 + top + k * 16) * d);
    });
  }

  private bindInput(cv: HTMLCanvasElement): void {
    let down: { x: number; y: number; moved: boolean; id: number } | null = null;
    const css = (e: MouseEvent): [number, number] => {
      const r = cv.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      cv.addEventListener(type, fn as EventListener, o);
      this.cleanup.push(() => cv.removeEventListener(type, fn as EventListener, o));
    };
    // T26 touch: two fingers pinch-zoom and pan.
    const pinch = new Pinch(cv, {
      zoom: (x, y, f) => { this.view = zoomAt(this.view, x * this.dpr, y * this.dpr, f, 0.02 * this.dpr, 4 * this.dpr); },
      pan: (dx, dy) => { this.view = panBy(this.view, dx * this.dpr, dy * this.dpr); this.anim = null; this.invalidate(); },
    });
    on("pointerdown", (e) => {
      pinch.down(e);
      if (pinch.active) { down = null; return; }
      if (e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
      cv.setPointerCapture?.(e.pointerId);
    });
    on("pointercancel", (e) => { pinch.up(e); down = null; });
    on("pointermove", (e) => {
      if (pinch.move(e)) return;
      if (down && e.pointerId === down.id) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!down.moved && Math.hypot(dx, dy) < 4) return;
        down.moved = true;
        this.anim = null;
        this.view = panBy(this.view, dx * this.dpr, dy * this.dpr);
        down.x = e.clientX; down.y = e.clientY;
        this.invalidate();
        return;
      }
      const [x, y] = css(e);
      const n = this.nodeAt(x, y);
      if (n !== this.hover) {
        this.hover = n;
        cv.style.cursor = n ? "pointer" : "default";
        const p: ScenePick | null = n ? { kind: "file", path: n.file } : null;
        for (const cb of this.hoverCbs) cb(p);
        this.invalidate();
      }
    });
    on("pointerup", (e) => {
      pinch.up(e);
      if (!down || e.pointerId !== down.id) return;
      const moved = down.moved;
      down = null;
      cv.releasePointerCapture?.(e.pointerId);
      if (moved) return;
      const [x, y] = css(e);
      const n = this.nodeAt(x, y);
      // A click on empty canvas does nothing: clearing the selection would empty the graph.
      if (n) this.choose(n);
    });
    on("wheel", (e) => {
      e.preventDefault();
      this.anim = null;
      const [x, y] = css(e);
      const k = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1;
      this.view = zoomAt(this.view, x * this.dpr, y * this.dpr, Math.exp(-e.deltaY * k * 0.0015), 0.02 * this.dpr, 4 * this.dpr);
      this.invalidate();
    }, { passive: false });
  }

  /** Click on a node: functions select the symbol (re-centring the graph), files report a pick. */
  choose(n: GNode): void {
    if (n.kind === "function" && this.ctx) this.ctx.select({ kind: "symbol", id: n.id });
    else for (const cb of this.pickCbs) cb({ kind: "file", path: n.file });
  }
}

/** Truncate `text` from the left with an ellipsis so it fits `maxW` px. */
export function fitText(c: { measureText(t: string): { width: number } }, text: string, maxW: number): string {
  if (c.measureText(text).width <= maxW) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (c.measureText("…" + text.slice(mid)).width <= maxW) hi = mid;
    else lo = mid + 1;
  }
  return "…" + text.slice(lo);
}

/** Cut `text` on the right to fit `maxW`: "start_kern…". */
export function fitTextEnd(c: { measureText(t: string): { width: number } }, text: string, maxW: number): string {
  if (c.measureText(text).width <= maxW) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (c.measureText(text.slice(0, mid) + "…").width <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return text.slice(0, lo) + "…";
}

/**
 * A node's label in `maxW`. Files keep their name and lose the directory ("…/fs/read_write.c").
 * Functions show "name()" or "name [asm]"; when that is too wide the decoration goes first,
 * then the name is cut on the right, so the start of the name, which identifies it, stays.
 */
export function nodeLabel(c: { measureText(t: string): { width: number } }, n: { kind: string; label: string }, maxW: number): string {
  if (n.kind === "file") return fitText(c, n.label, maxW);
  const asm = n.label.endsWith(" [asm]");
  const full = asm ? n.label : `${n.label}()`;
  if (c.measureText(full).width <= maxW) return full;
  return fitTextEnd(c, asm ? n.label.slice(0, -6) : n.label, maxW);
}
