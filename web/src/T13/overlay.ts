// The Trace overlay for T5's shell (OverlaySlot id "trace", key T).
//
// Loads a trace overlay document (data/overlay/trace-*.json, from
// pipeline/T13/parse_trace.py, or a file the user picks), draws the route the
// trace took through the city with T10's road layer, and replays it: a marker
// travels along each call, a beacon stands over the running function's
// building, and a timeline panel shows every task as a flame chart.
//
//   .  /  ,        step forward / back one event
//   P              play / pause
//   > / <          jump to the next / previous call into another file
//
// Stepping by hand (or pausing) selects the current function in the shell, so
// the inspector and source pane follow. Playback does not, to keep history clean.
// A SYNTHETIC trace is labelled as such and never confirms edges.

import { mountOverlayEl } from "../shared/overlayHost";
import type { TraceOverlay } from "../shared/contracts";
import type { CityView } from "../T4/cityView";
import { asCityScene, type CityScene } from "../T4/slot";
import { modelAnchors } from "../T10/overlay";
import type { Command, OverlaySlot, ShellContext } from "../T5/types";
import { CLASS_LABEL, formatUs, Replay, type CallClass, type EdgeSource } from "./replay";
import type { DataIndex } from "../T5/data";
import { RouteLayer } from "./routeLayer";
import { chartHeight, LABEL_W, stepAt, TimelineRenderer, type Axis } from "./timeline";
import { asTrace, bundledTraces, packTraces, type TraceEntry, type TracePack } from "./traces";

/** Steps per second at speed 1. */
export const BASE_RATE = 4;
export const SPEEDS = [0.25, 1, 4, 16, 64];

export function statusText(r: Replay, step: number, data: EdgeSource): string {
  const e = r.events[step];
  if (!e) return "Empty trace";
  const sym = r.symbols[step];
  const file = sym ? data.symbol(sym)?.file : null;
  const where = sym ? `${sym}` : `${e.name} (not in the loaded symbols)`;
  const what = e.kind === "exit" ? "returns from" : e.kind === "leaf" ? "calls and returns" : "enters";
  const lines = [
    `step ${step + 1}/${r.length}   t = ${formatUs(e.t_us)}   cpu ${e.cpu}${e.pid !== undefined ? `   pid ${e.pid}` : ""}   depth ${e.depth}` +
      (e.duration_us !== undefined ? `   took ${formatUs(e.duration_us)}` : ""),
    `${what} ${where}${file && !sym?.startsWith(file + ":") ? `  (${file})` : ""}`,
  ];
  const c = r.calls[step];
  if (c) {
    const from = c.caller ?? "(unresolved caller)";
    let how = CLASS_LABEL[c.cls];
    if (c.cls === "via-inline") how += ` ${c.via!.join(" -> ")}`;
    if (c.edge?.via) how += ` (.${c.edge.via.field}${c.edge.via.table ? ` of ${c.edge.via.table}` : ""})`;
    if (c.cls === "indirect-unconfirmed") how += r.synthetic ? "; a captured trace would confirm it" : "; confirmed by this trace";
    lines.push(`called from ${from}: ${how}`);
  }
  return lines.join("\n");
}

export function summaryText(r: Replay): string {
  const s = r.summary();
  const parts = (Object.keys(s.byClass) as CallClass[]).filter((k) => s.byClass[k]).map((k) => `${s.byClass[k]} ${k}`);
  const conf = s.synthetic
    ? s.confirmable ? `${s.confirmable} unconfirmed indirect edge(s) observed; not confirmed (synthetic)` : ""
    : s.confirmed ? `${s.confirmed} indirect edge(s) confirmed by this trace` : "";
  return [
    `${s.name}: ${s.events} events, ${s.calls} calls (${parts.join(", ") || "none"}), ${s.transitions} distinct, ` +
      `${s.pids.length} task(s), ${formatUs(s.duration_us)}`,
    conf,
  ].filter(Boolean).join("\n");
}

export const SYNTHETIC_BANNER = "SYNTHETIC TRACE: hand-written, not captured from a kernel. It confirms no call edges.";

export class TraceOverlaySlot implements OverlaySlot {
  readonly id = "trace";
  readonly label = "Trace";
  readonly key = "T";
  readonly layer = new RouteLayer();
  replay: Replay | null = null;
  step = 0;
  playing = false;
  speed = 1;
  axis: Axis = "steps";
  follow = false;
  error: string | null = null;
  traces: TraceEntry[];
  current: string | null = null;
  /** Edges the last loaded trace confirmed in the shared data (T25). */
  confirmedNow = 0;
  private ctx: ShellContext | null = null;
  /** The shell context while enabled. */
  get shell(): ShellContext | null { return this.ctx; }
  private city: CityScene | null = null;
  private view: CityView | null = null;
  private offView: (() => void) | null = null;
  private offFrame: (() => void) | null = null;
  private offCmds: (() => void)[] = [];
  private panel: Panel | null = null;
  private acc = 0;
  private loading: Promise<void> | null = null;

  constructor(traces?: TraceEntry[]) {
    this.traces = traces ?? bundledTraces();
  }

  setEnabled(on: boolean, ctx: ShellContext): void {
    this.detachScene();
    if (!on) {
      this.pause({ quiet: true });
      this.offCmds.forEach((f) => f()); this.offCmds = [];
      this.ctx = null;
      this.layer.clear();
      return;
    }
    this.ctx = ctx;
    if (!this.offCmds.length) this.offCmds = this.commands().map((c) => ctx.registerCommand(c));
    const city = asCityScene(ctx.scene());
    if (!city) return; // map/graph view: re-attached on the next setEnabled(true)
    this.city = city;
    city.overlays.add(this.layer.group);
    this.offView = city.onView((v) => {
      this.view = v;
      this.layer.setLayout(v.model.layout, modelAnchors(v.model));
      this.mountPanel(v);
      this.redraw(true);
    });
    if (!this.replay && !this.loading) void this.listPack(ctx).then(() => {
      if (!this.replay && !this.loading && this.ctx && this.traces.length) void this.loadEntry(this.traces[0]!);
    });
  }

  private packListed: Promise<void> | null = null;
  /**
   * T25: add the pack's trace overlays (T20's captured boot traces) in front of
   * the bundled ones, once. Without a pack (fixtures, task demos) nothing changes.
   */
  listPack(ctx: ShellContext): Promise<void> {
    const pack = (ctx.data as unknown as { pack?: Partial<TracePack> }).pack;
    if (!pack || typeof pack.traceOverlays !== "function" || typeof pack.overlay !== "function") return Promise.resolve();
    this.packListed ??= packTraces(pack as TracePack).then((list) => {
      const have = new Set(this.traces.map((t) => t.file));
      this.traces = [...list.filter((t) => !have.has(t.file)), ...this.traces];
      this.panel?.syncControls();
    }, (err) => console.error("trace list failed", err));
    return this.packListed;
  }

  /**
   * T24 (guided tours): show trace `file` (an entry key such as
   * "pack:trace-boot-qemu-virt" or "trace-synthetic-ext4-read.json") at `step`.
   * The overlay must be enabled. Loads the trace if another one is shown.
   * Does not select (the tour selects). Resolves false if the trace is unknown.
   */
  async open(file: string, step: number): Promise<boolean> {
    const ctx = this.ctx;
    if (!ctx) return false;
    await this.listPack(ctx);
    if (this.loading) await this.loading;
    if (this.current !== file) {
      const t = this.traces.find((x) => x.file === file);
      if (!t) return false;
      await this.loadEntry(t);
    }
    if (!this.replay || this.current !== file) return false;
    this.pause({ quiet: true });
    this.seek(step, { select: false });
    this.panel?.syncControls();
    return true;
  }

  /** Load a bundled trace. */
  async loadEntry(t: TraceEntry): Promise<void> {
    const p = (async () => {
      try {
        const doc = asTrace(await t.load());
        // T18: with T17's sharded DataIndex, the shards of the traced functions must be loaded.
        // T25: a boot trace touches about 1,100 files (75 shards, 11 MB), so the trace is shown
        // at once on provisional ids (file from the id, checked against the tree) and rebuilt,
        // at the same step, with call classes once its shards are in.
        const data = this.ctx?.data as unknown as { ensureSymbols?: (ids: string[]) => Promise<unknown> } | undefined;
        const ids = [...new Set((doc.events ?? []).map((e) => e.symbol).filter((s): s is string => !!s))];
        if (!data || typeof data.ensureSymbols !== "function" || ids.every((id) => this.ctx!.data.symbol(id))) {
          this.setTrace(doc, t.file);
          return;
        }
        const shards = data.ensureSymbols(ids);
        this.setTrace(doc, t.file, provisionalSource(this.ctx!.data));
        this.shardsPending = true;
        this.panel?.render();
        await shards;
        this.shardsPending = false;
        if (this.ctx && this.replay?.doc === doc) this.install(doc, t.file, this.ctx.data, true);
      } catch (err) {
        this.shardsPending = false;
        this.fail(err);
      }
    })();
    this.loading = p;
    await p;
    this.loading = null;
  }

  /** True while the shards of the loaded trace's functions are still arriving. */
  shardsPending = false;

  /** Load a trace document (already parsed JSON). Throws if it is not a trace overlay. */
  setTrace(doc: TraceOverlay, label: string, source?: EdgeSource): void {
    if (!this.ctx) throw new Error("trace overlay is not enabled");
    this.install(asTrace(doc), label, source ?? this.ctx.data, false);
  }

  private install(doc: TraceOverlay, label: string, source: EdgeSource, keepStep: boolean): void {
    const ctx = this.ctx!;
    const wasPlaying = keepStep && this.playing;
    this.pause({ quiet: true });
    this.replay = new Replay(doc, source);
    this.current = label;
    this.error = null;
    if (!keepStep) this.step = 0;
    this.step = Math.min(this.step, Math.max(0, this.replay.length - 1));
    // T25: a captured trace confirms the unconfirmed indirect edges it observed, for
    // the whole app (Roads, call graph, inspector, gutter), not only this replay.
    // Synthetic traces confirm nothing (confirmedEdges() is empty).
    const conf = this.replay.confirmedEdges();
    const data = ctx.data as { confirmEdges?: (e: typeof conf) => number };
    this.confirmedNow = conf.length && typeof data.confirmEdges === "function" ? data.confirmEdges(conf) : 0;
    if (this.confirmedNow) ctx.refreshData?.();
    this.panel?.syncControls();
    this.redraw(true);
    if (wasPlaying) this.play();
  }

  fail(err: unknown): void {
    this.error = String(err instanceof Error ? err.message : err);
    this.replay = null;
    this.layer.clear();
    this.redraw(true);
  }

  /** Go to a step. `select`: also select its function in the shell. */
  seek(step: number, opts: { select?: boolean } = {}): void {
    const r = this.replay;
    if (!r || !r.length) return;
    this.step = Math.max(0, Math.min(r.length - 1, step));
    this.acc = 0;
    if (opts.select ?? !this.playing) this.selectCurrent();
    this.redraw(true);
  }

  stepBy(d: number): void {
    this.pause();
    this.seek(this.step + d, { select: true });
  }

  jumpFile(dir: 1 | -1): void {
    if (!this.replay) return;
    this.pause();
    const s = this.replay.nextFileChange(this.step, dir);
    if (s >= 0) this.seek(s, { select: true });
  }

  play(): void {
    const r = this.replay;
    if (!r || !this.view || this.playing) return;
    if (this.step >= r.length - 1) this.seek(0, { select: false });
    this.playing = true;
    this.acc = 0;
    this.offFrame = this.view.onBeforeFrame((dt) => this.tick(dt));
    this.panel?.syncControls();
  }

  pause(opts: { quiet?: boolean } = {}): void {
    if (!this.playing) return;
    this.playing = false;
    this.offFrame?.(); this.offFrame = null;
    if (opts.quiet) return;
    this.selectCurrent();
    this.panel?.syncControls();
    this.redraw(false);
  }

  toggle(): void {
    if (this.playing) this.pause(); else this.play();
  }

  /** Per-frame playback. Returns true while it wants more frames. */
  tick(dt: number): boolean {
    const r = this.replay;
    if (!this.playing || !r) return false;
    this.acc += dt * BASE_RATE * this.speed;
    let moved = false;
    while (this.acc >= 1) {
      this.acc -= 1;
      if (this.step >= r.length - 1) { this.pause(); return false; }
      this.step++;
      moved = true;
    }
    if (moved) this.redraw(true);
    this.layer.setProgress(this.acc);
    return true;
  }

  private selectCurrent(): void {
    const id = this.replay?.symbols[this.step];
    if (this.ctx && id) this.ctx.select({ kind: "symbol", id }, { focus: false });
  }

  /** Redraw route (if `route`), beacon, marker, timeline and status. */
  redraw(route: boolean): void {
    const r = this.replay;
    const v = this.view;
    if (r && v && route) {
      this.layer.set(r.roadsAt(this.step));
      const file = r.fileAt(this.step);
      const i = file ? v.model.indexOf(file) : -1;
      this.layer.setBeacon(i >= 0 ? v.model.roofOf(i) : null, v.model.index.maxHeight * 0.35);
      if (this.follow && file && i >= 0 && file !== this.lastFollowed) v.flyTo(file);
      this.lastFollowed = file;
    }
    this.panel?.render();
    v?.invalidate();
  }
  private lastFollowed: string | null = null;

  private commands(): Command[] {
    const on = () => !!this.ctx && !!this.replay;
    const g = "Trace";
    return [
      { id: "trace-next", title: "Trace: step forward", key: ".", group: g, enabled: on, run: () => this.stepBy(1) },
      { id: "trace-prev", title: "Trace: step back", key: ",", group: g, enabled: on, run: () => this.stepBy(-1) },
      { id: "trace-play", title: "Trace: play / pause", key: "P", group: g, enabled: on, run: () => this.toggle() },
      { id: "trace-next-file", title: "Trace: next call into another file", key: ">", group: g, enabled: on, run: () => this.jumpFile(1) },
      { id: "trace-prev-file", title: "Trace: previous call into another file", key: "<", group: g, enabled: on, run: () => this.jumpFile(-1) },
    ];
  }

  private detachScene(): void {
    this.pause({ quiet: true });
    this.offView?.(); this.offView = null;
    if (this.city) this.city.overlays.remove(this.layer.group);
    this.view?.invalidate();
    this.city = null;
    this.view = null;
    this.panel?.dispose(); this.panel = null;
  }

  private mountPanel(v: CityView): void {
    this.panel?.dispose(); this.panel = null;
    const host = (v as { renderer?: { domElement?: HTMLElement } }).renderer?.domElement?.parentElement;
    if (!host || typeof document === "undefined") return;
    this.panel = new Panel(this, host);
  }
}

/**
 * T25: symbol lookups for a trace whose shards are still loading. A known symbol is
 * used as is; an unknown id whose file is in the tree is taken at its word (trace
 * overlays are check_refs-clean against data/symbols.json), with no call edges yet.
 */
export function provisionalSource(data: Pick<DataIndex, "symbol" | "callees" | "file">): EdgeSource {
  return {
    symbol(id) {
      const s = data.symbol(id);
      if (s) return s;
      const i = id.indexOf(":");
      if (i <= 0 || !data.file(id.slice(0, i))) return undefined;
      return { file: id.slice(0, i), name: id.slice(i + 1).replace(/@[0-9]+$/, "") };
    },
    callees: (id) => data.callees(id),
  };
}

/** The DOM panel: banner, controls, status and the timeline canvas. Bottom of the scene slot. */
class Panel {
  readonly el: HTMLElement;
  private banner: HTMLElement;
  private status: HTMLElement;
  private summary: HTMLElement;
  private canvas: HTMLCanvasElement;
  private playBtn: HTMLButtonElement;
  private select: HTMLSelectElement;
  private speedSel: HTMLSelectElement;
  private axisSel: HTMLSelectElement;
  private followBox: HTMLInputElement;
  private timeline = new TimelineRenderer();

  constructor(private o: TraceOverlaySlot, host: HTMLElement) {
    const el = (this.el = document.createElement("div"));
    el.className = "kc-t13-panel";
    el.style.cssText =
      "position:absolute;left:8px;right:8px;bottom:8px;max-height:36%;overflow:auto;padding:6px 8px;z-index:3;" +
      "font:12px/1.4 ui-monospace,monospace;color:#ddd;background:rgba(10,12,16,.8);border-radius:4px";
    // Keys typed in the panel must not reach the scene; clicks must not pick buildings.
    el.addEventListener("pointerdown", (e) => e.stopPropagation());

    this.banner = div("background:#b00020;color:#fff;padding:2px 6px;margin-bottom:4px;font-weight:bold;display:none");
    this.banner.className = "kc-t13-banner";
    const controls = div("display:flex;gap:6px;align-items:center;flex-wrap:wrap");
    this.select = document.createElement("select");
    this.select.title = "Trace";
    this.select.addEventListener("change", () => {
      const t = o.traces.find((x) => x.file === this.select.value);
      if (t) void o.loadEntry(t);
    });
    const btn = (label: string, title: string, fn: () => void) => {
      const b = document.createElement("button");
      b.textContent = label; b.title = title;
      b.addEventListener("click", fn);
      controls.append(b);
      return b;
    };
    controls.append(this.select);
    btn("|<", "First event", () => { o.pause(); o.seek(0, { select: true }); });
    btn("<", "Step back (,)", () => o.stepBy(-1));
    this.playBtn = btn("Play", "Play / pause (P)", () => o.toggle());
    btn(">", "Step forward (.)", () => o.stepBy(1));
    btn(">|", "Last event", () => { o.pause(); o.seek((o.replay?.length ?? 1) - 1, { select: true }); });
    this.speedSel = document.createElement("select");
    this.speedSel.title = "Playback speed";
    for (const s of SPEEDS) this.speedSel.append(new Option(`${s * BASE_RATE} steps/s`, String(s)));
    this.speedSel.addEventListener("change", () => { o.speed = Number(this.speedSel.value); });
    this.axisSel = document.createElement("select");
    this.axisSel.title = "Timeline axis";
    this.axisSel.append(new Option("axis: steps", "steps"), new Option("axis: time", "time"));
    this.axisSel.addEventListener("change", () => { o.axis = this.axisSel.value as Axis; this.render(); });
    const fl = document.createElement("label");
    this.followBox = document.createElement("input");
    this.followBox.type = "checkbox";
    this.followBox.addEventListener("change", () => { o.follow = this.followBox.checked; });
    fl.append(this.followBox, " follow camera");
    const file = document.createElement("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.title = "Load a trace overlay JSON made by pipeline/T13/parse_trace.py";
    file.style.maxWidth = "220px";
    file.addEventListener("change", async () => {
      const f = file.files?.[0];
      if (!f) return;
      try { o.setTrace(JSON.parse(await f.text()), f.name); } catch (err) { o.fail(err); }
    });
    controls.append(this.speedSel, this.axisSel, fl, file);

    this.status = div("white-space:pre-wrap;margin-top:4px");
    this.summary = div("white-space:pre-wrap;color:#9aa;margin-top:2px");
    this.canvas = document.createElement("canvas");
    this.canvas.style.cssText = "display:block;width:100%;margin-top:4px;cursor:pointer";
    this.canvas.addEventListener("click", (e) => {
      const r = o.replay;
      if (!r) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left - LABEL_W;
      if (x < 0) return;
      o.pause();
      o.seek(stepAt(r, x, e.clientY - rect.top, o.axis, rect.width - LABEL_W), { select: true });
    });
    el.append(this.banner, controls, this.status, this.summary, this.canvas);
    mountOverlayEl(el, o.shell, host, { wide: true }); // T18: the shell's overlay host when there is one
    this.syncControls();
  }

  syncControls(): void {
    const o = this.o;
    this.select.replaceChildren(...o.traces.map((t) => new Option(t.label ?? t.file, t.file)));
    if (o.current && !o.traces.some((t) => t.file === o.current)) this.select.append(new Option(o.current, o.current));
    if (!o.traces.length && !o.current) this.select.append(new Option("no bundled traces", ""));
    if (o.current) this.select.value = o.current;
    this.playBtn.textContent = o.playing ? "Pause" : "Play";
    this.speedSel.value = String(o.speed);
    this.axisSel.value = o.axis;
    this.followBox.checked = o.follow;
  }

  render(): void {
    const o = this.o;
    const r = o.replay;
    this.banner.style.display = r?.synthetic ? "block" : "none";
    this.banner.textContent = SYNTHETIC_BANNER;
    this.playBtn.textContent = o.playing ? "Pause" : "Play";
    if (!r) {
      this.status.textContent = o.error ? `Trace: ${o.error}` : "Trace: loading...";
      this.summary.textContent = "";
      this.canvas.style.display = "none";
      return;
    }
    const data = o.shell?.data;
    this.status.textContent = data ? statusText(r, o.step, data) : "";
    this.summary.textContent = summaryText(r) +
      (o.shardsPending ? "\nloading the traced functions' call data; call classes follow" : "") +
      (o.confirmedNow ? `\n${o.confirmedNow} edge(s) newly marked confirmed in the call data (Roads, graph, inspector)` : "") +
      (o.layer.missing ? `\n${o.layer.missing} route segment(s) touch files that are not in the layout` : "") +
      "\nroute: orange = calls taken so far (dim = later), cyan + marker = this call, dashed = not proven by an edge or a captured trace";
    this.canvas.style.display = "block";
    const w = Math.max(200, this.canvas.clientWidth || this.el.clientWidth - 16);
    const h = chartHeight(r);
    const dpr = window.devicePixelRatio || 1;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.canvas.style.height = `${h}px`;
    }
    const g = this.canvas.getContext("2d");
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.timeline.draw(g, r, o.step, o.axis, w, dpr, (id) => data?.symbol(id)?.file ?? null);
  }

  dispose(): void {
    this.el.remove();
  }
}

function div(css: string): HTMLDivElement {
  const d = document.createElement("div");
  d.style.cssText = css;
  return d;
}
