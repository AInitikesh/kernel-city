// The Roads overlay for T5's shell. Draws caller/callee arcs for the current
// selection into T4's persistent overlay group (asCityScene(ctx.scene()).overlays).
// It never recolours buildings, so it composes with T12/T14/T15 tints.
//
// Focus: the selection (function, file or directory). With nothing selected,
// the hovered building is previewed. "}" adds one hop, "{" goes back to one hop (T18 key map);
// a new selection resets to one hop.

import { onThemeChange } from "../design/theme";
import { mountOverlayEl } from "../shared/overlayHost";
import * as THREE from "three";
import type { LayoutDoc } from "../shared/contracts";
import type { CityView } from "../T4/cityView";
import { asCityScene, type CityScene } from "../T4/slot";
import type { Command, OverlaySlot, Selection, ShellContext } from "../T5/types";
import { RoadLayer } from "./roadLayer";
import { collectRoads, MAX_HOPS, type CallSource, type Focus, type RoadSet } from "./roads";
import { Router, type Anchor, type AnchorFn, type RouteOptions, type RouteResult } from "./routing";

/** Most roads drawn at once (heaviest first, nearest hop first). */
export const MAX_DRAWN = 4000;

export interface RoadsSummary {
  focus: Focus | null;
  hops: number;
  roads: number;
  drawn: number;
  truncated: number;
  dashed: number;
  bundled: number;
  loops: number;
  missing: number;
  unresolved: number;
  edges: number;
  busyFiles: string[];
}

export function focusFrom(sel: Selection, hover: { kind: "file" | "dir"; path: string } | null): Focus | null {
  if (sel) return sel.kind === "symbol" ? { kind: "symbol", id: sel.id } : { kind: sel.kind, path: sel.path };
  if (hover?.kind === "file") return { kind: "file", path: hover.path };
  return null;
}

/** Anchor function over a T4 model: roof centre and footprint of a building. */
export function modelAnchors(model: { indexOf(p: string): number; roofOf(i: number, out?: THREE.Vector3): THREE.Vector3; index: { w: Float32Array; d: Float32Array } }): AnchorFn {
  const v = new THREE.Vector3();
  return (path) => {
    const i = model.indexOf(path);
    if (i < 0) return null;
    model.roofOf(i, v);
    return { x: v.x, y: v.y, z: v.z, w: model.index.w[i]!, d: model.index.d[i]! } satisfies Anchor;
  };
}

/** Pure pipeline used by the overlay and the demo: roads for a focus, routed over a layout. */
export function computeRoads(
  data: CallSource,
  layout: LayoutDoc,
  anchors: AnchorFn,
  focus: Focus,
  hops: number,
  route: RouteOptions = {},
  maxDrawn = MAX_DRAWN,
): { set: RoadSet; result: RouteResult; summary: RoadsSummary } {
  const set = collectRoads(data, focus, hops);
  const drawnRoads = set.roads.slice(0, maxDrawn);
  const result = new Router(layout, anchors, route).route(drawnRoads);
  const summary: RoadsSummary = {
    focus,
    hops: set.hops,
    roads: set.roads.length,
    drawn: result.routed.length,
    truncated: set.roads.length - drawnRoads.length,
    dashed: result.routed.filter((r) => r.road.kind === "indirect" && r.road.confidence === "unconfirmed").length,
    bundled: result.routed.filter((r) => r.shape === "bundled").length,
    loops: result.routed.filter((r) => r.shape === "loop").length,
    missing: result.missing,
    unresolved: set.unresolved,
    edges: set.edgeCount,
    busyFiles: result.busyFiles,
  };
  return { set, result, summary };
}

export class RoadsOverlay implements OverlaySlot {
  readonly id = "roads";
  readonly label = "Roads";
  readonly key = "R";
  readonly layer = new RoadLayer();
  hops = 1;
  summary: RoadsSummary | null = null;
  private ctx: ShellContext | null = null;
  private city: CityScene | null = null;
  private view: CityView | null = null;
  private offView: (() => void) | null = null;
  private offTheme: (() => void) | null = null;
  private offStore: (() => void) | null = null;
  private offCmds: (() => void)[] = [];
  private legend: HTMLElement | null = null;

  constructor(private route: RouteOptions = {}) {}

  setEnabled(on: boolean, ctx: ShellContext): void {
    this.detachScene();
    if (!on) {
      this.offStore?.(); this.offStore = null;
      this.offCmds.forEach((f) => f()); this.offCmds = [];
      this.ctx = null;
      this.summary = null;
      this.layer.clear();
      return;
    }
    this.ctx = ctx;
    if (!this.offStore) {
      this.offStore = ctx.store.subscribe((s, prev) => {
        if (s.selection !== prev.selection) { this.hops = 1; this.rebuild(); }
        else if (!s.selection && s.hover !== prev.hover) this.rebuild();
      });
    }
    if (!this.offCmds.length) this.offCmds = this.commands().map((c) => ctx.registerCommand(c));
    const city = asCityScene(ctx.scene());
    if (!city) return; // another view (map/graph) is active; re-attached on the next setEnabled(true)
    this.city = city;
    city.overlays.add(this.layer.group);
    this.offView = city.onView((v) => { this.view = v; this.mountLegend(v); this.rebuild(); });
    this.offTheme?.();
    this.offTheme = onThemeChange(() => this.rebuild()); // T26: road colours follow the theme
  }

  /** Change the hop count (clamped to 1..MAX_HOPS) and redraw. */
  setHops(h: number): void {
    this.hops = Math.max(1, Math.min(MAX_HOPS, h));
    this.rebuild();
  }

  rebuild(): void {
    const ctx = this.ctx;
    const v = this.view;
    if (!ctx || !v) return;
    const s = ctx.store.get();
    const focus = focusFrom(s.selection, s.hover);
    if (!focus) {
      this.layer.clear();
      this.summary = null;
    } else {
      const layout = v.model.layout;
      const { result, summary } = computeRoads(ctx.data, layout, modelAnchors(v.model), focus, this.hops, this.route);
      const b = layout.bounds;
      this.layer.setDashSize(Math.max(0.05, Math.hypot(b.max_x - b.min_x, b.max_z - b.min_z) * 0.004));
      this.layer.set(result.routed);
      this.summary = summary;
    }
    this.renderLegend();
    v.invalidate();
  }

  private commands(): Command[] {
    const on = () => !!this.ctx;
    return [
      { id: "roads-expand", title: "Roads: expand one hop", key: "}", group: "Overlays", enabled: on, run: () => this.setHops(this.hops + 1) },
      { id: "roads-collapse", title: "Roads: back to one hop", key: "{", group: "Overlays", enabled: on, run: () => this.setHops(1) },
    ];
  }

  private detachScene(): void {
    this.offView?.(); this.offView = null;
    if (this.city) this.city.overlays.remove(this.layer.group);
    this.view?.invalidate();
    this.city = null;
    this.view = null;
    this.legend?.remove(); this.legend = null;
  }

  private mountLegend(v: CityView): void {
    this.legend?.remove(); this.legend = null;
    const host = (v as { renderer?: { domElement?: HTMLElement } }).renderer?.domElement?.parentElement;
    if (!host || typeof document === "undefined") return;
    const el = document.createElement("div");
    el.className = "kc-t10-legend";
    el.style.cssText =
      "position:absolute;left:8px;bottom:8px;max-width:60%;padding:4px 8px;font:12px/1.4 ui-monospace,monospace;" +
      "color:#ddd;background:rgba(10,12,16,.78);border-radius:4px;pointer-events:none;white-space:pre-wrap;z-index:2";
    mountOverlayEl(el, this.ctx, host); // T18: the shell's overlay host when there is one
    this.legend = el;
  }

  private renderLegend(): void {
    if (!this.legend) return;
    this.legend.textContent = legendText(this.summary);
  }
}

export function legendText(s: RoadsSummary | null): string {
  if (!s || !s.focus) return "Roads: select or hover a file, function or directory";
  const f = s.focus;
  const name = f.kind === "symbol" ? f.id : f.path;
  const parts = [
    `Roads for ${name}: ${s.drawn} roads, ${s.edges} call edges, hop ${s.hops}/${MAX_HOPS}`,
    "orange: calls out   cyan: called by   dim end = caller   dashed: indirect, unconfirmed",
  ];
  const extra: string[] = [];
  if (s.dashed) extra.push(`${s.dashed} dashed`);
  if (s.loops) extra.push(`${s.loops} same-file loops`);
  if (s.bundled) extra.push(`${s.bundled} bundled (busy: ${s.busyFiles.slice(0, 3).join(", ")}${s.busyFiles.length > 3 ? ", ..." : ""})`);
  if (s.truncated) extra.push(`${s.truncated} more not drawn`);
  if (s.unresolved) extra.push(`${s.unresolved} calls to targets outside symbols.json`);
  if (s.missing) extra.push(`${s.missing} roads to files not in the layout`);
  if (extra.length) parts.push(extra.join("   "));
  parts.push("] expand one hop   [ back to one hop");
  return parts.join("\n");
}
