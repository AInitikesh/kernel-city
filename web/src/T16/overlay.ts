// The Owners overlay for T5's shell: district signboards from MAINTAINERS
// (T1's tree.json), drawn into T4's persistent overlay group.
//
//   O        toggle the overlay (shell toggle key)
//   Shift+O  board density: fewer / normal / more
//
// Selecting a directory, file or function always gives its directory a detailed
// board, whatever its size on screen.

import { mountOverlayEl } from "../shared/overlayHost";
import * as THREE from "three";
import type { LayoutDoc, TreeDoc } from "../shared/contracts";
import type { CityView } from "../T4/cityView";
import { asCityScene, type CityScene } from "../T4/slot";
import type { Command, OverlaySlot, Selection, ShellContext } from "../T5/types";
import { boardLines, canvasPainter, measureCharWidth, measureLines, SignboardLayer, type Painter } from "./boardLayer";
import { buildCandidates } from "./candidates";
import { fmt, OwnersIndex } from "./owners";
import { placeBoards, type Candidate, type Placed } from "./placement";

export interface Density { name: string; minPx: number; detailPx: number; maxBoards: number }

export const DENSITIES: readonly Density[] = [
  { name: "fewer", minPx: 200, detailPx: 560, maxBoards: 24 },
  { name: "normal", minPx: 100, detailPx: 380, maxBoards: 60 },
  { name: "more", minPx: 60, detailPx: 240, maxBoards: 120 },
];

/** Minimal view surface the controller needs (CityView satisfies it). */
export interface BoardView {
  camera: THREE.PerspectiveCamera;
  renderer: { getSize(target: THREE.Vector2): THREE.Vector2 };
  model: { layout: LayoutDoc; index: { h: ArrayLike<number>; district: readonly string[] } };
  invalidate(): void;
  onBeforeFrame(fn: (dt: number) => boolean | void): () => void;
}

/**
 * Binds signboards to one view: rebuilds candidates for its layout and re-places
 * boards whenever the camera, viewport, density or forced district changes.
 */
export class SignboardController {
  readonly layer: SignboardLayer;
  cands: Candidate[] = [];
  placed: Placed[] = [];
  density = 1;
  private view: BoardView | null = null;
  private offFrame: (() => void) | null = null;
  private forcedPath: string | null = null;
  private lastKey = "";
  private charW: number;
  private sizes = new Map<string, { w: number; h: number }>();
  private byPath = new Map<string, number>();
  onChange: (() => void) | null = null;

  constructor(readonly owners: OwnersIndex, painter: Painter = canvasPainter(), charW = measureCharWidth()) {
    this.layer = new SignboardLayer(painter);
    this.charW = charW;
  }

  attach(view: BoardView): void {
    this.detach();
    this.view = view;
    this.cands = buildCandidates(view.model.layout, view.model.index, this.owners);
    this.byPath = new Map(this.cands.map((c, i) => [c.path, i]));
    this.lastKey = "";
    this.offFrame = view.onBeforeFrame(() => this.update());
    view.invalidate();
  }

  detach(): void {
    this.offFrame?.(); this.offFrame = null;
    this.view = null;
    this.placed = [];
    this.layer.clear();
  }

  /** Directory that always gets a detailed board (selection), or null. */
  setForced(path: string | null): void {
    this.forcedPath = path;
    this.view?.invalidate();
  }

  setDensity(d: number): void {
    this.density = ((d % DENSITIES.length) + DENSITIES.length) % DENSITIES.length;
    this.lastKey = "";
    this.view?.invalidate();
  }

  /** Re-place boards if anything changed. Returns true when the boards changed (so the frame is drawn). */
  update(): boolean {
    const v = this.view;
    if (!v) return false;
    const cam = v.camera;
    cam.updateMatrixWorld();
    const size = v.renderer.getSize(new THREE.Vector2());
    const key = [...cam.matrixWorld.elements, ...cam.projectionMatrix.elements, size.x, size.y, this.density, this.forcedPath].join(",");
    if (key === this.lastKey) return false;
    this.lastKey = key;

    const dens = DENSITIES[this.density]!;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const focalPx = size.y / (2 * tanHalf);
    const viewM = cam.matrixWorldInverse;
    const proj = cam.projectionMatrix;
    const p = new THREE.Vector3();
    const project = (x: number, y: number, z: number) => {
      p.set(x, y, z).applyMatrix4(viewM);
      const depth = -p.z;
      if (depth <= 0) return null;
      p.applyMatrix4(proj);
      return { sx: (p.x + 1) * 0.5 * size.x, sy: (1 - p.y) * 0.5 * size.y, depth };
    };
    const forced = this.forcedPath !== null ? this.byPath.get(this.forcedPath) : undefined;
    this.placed = placeBoards(this.cands, project, {
      viewportW: size.x, viewportH: size.y, focalPx,
      minPx: dens.minPx, detailPx: dens.detailPx, maxBoards: dens.maxBoards, pad: 4,
      measure: (c, detail) => this.measure(c, detail),
      forced,
    });
    this.layer.show(this.placed, this.cands, (c) => this.owners.board(c.path)!, this.charW, (2 * tanHalf) / size.y);
    this.onChange?.();
    return true;
  }

  private measure(c: Candidate, detail: boolean): { w: number; h: number } {
    const id = (detail ? "D:" : "C:") + c.path;
    let s = this.sizes.get(id);
    if (!s) {
      s = measureLines(boardLines(this.owners.board(c.path)!, detail), this.charW);
      this.sizes.set(id, s);
    }
    return s;
  }
}

/** Directory whose board a selection forces. */
export function forcedDir(sel: Selection, ctx: Pick<ShellContext, "data">): string | null {
  if (!sel) return null;
  if (sel.kind === "dir") return sel.path;
  if (sel.kind === "file") return ctx.data.file(sel.path)?.dir ?? null;
  const s = ctx.data.symbol(sel.id);
  return s ? ctx.data.file(s.file)?.dir ?? null : null;
}

export class OwnersOverlay implements OverlaySlot {
  readonly id = "owners";
  readonly label = "Owners";
  readonly key = "O";
  ctl: SignboardController | null = null;
  private tree: TreeDoc | null = null;
  private ctx: ShellContext | null = null;
  private city: CityScene | null = null;
  private offView: (() => void) | null = null;
  private offStore: (() => void) | null = null;
  private offCmds: (() => void)[] = [];
  private legend: HTMLElement | null = null;

  constructor(private painter?: Painter) {}

  setEnabled(on: boolean, ctx: ShellContext): void {
    this.detachScene();
    if (!on) {
      this.offStore?.(); this.offStore = null;
      this.offCmds.forEach((f) => f()); this.offCmds = [];
      this.ctx = null;
      return;
    }
    this.ctx = ctx;
    if (!this.ctl || this.tree !== ctx.data.tree) {
      this.ctl?.layer.dispose();
      this.tree = ctx.data.tree;
      this.ctl = new SignboardController(new OwnersIndex(ctx.data.tree), this.painter);
    }
    const ctl = this.ctl;
    ctl.onChange = () => this.renderLegend();
    if (!this.offStore) {
      this.offStore = ctx.store.subscribe((s, prev) => {
        if (s.selection !== prev.selection) ctl.setForced(forcedDir(s.selection, ctx));
      });
    }
    ctl.setForced(forcedDir(ctx.store.get().selection, ctx));
    if (!this.offCmds.length) this.offCmds = this.commands().map((c) => ctx.registerCommand(c));
    const city = asCityScene(ctx.scene());
    if (!city) return; // map/graph view active; re-attached on the next setEnabled(true)
    this.city = city;
    city.overlays.add(ctl.layer.group);
    this.offView = city.onView((v) => { ctl.attach(v); this.mountLegend(v); });
  }

  /**
   * The tree gained maintainers after the first view (T17's pack.detail()):
   * rebuild the owners index and boards if the overlay is on (T18).
   */
  refresh(): void {
    const ctx = this.ctx;
    this.detachScene();
    this.offStore?.(); this.offStore = null;
    this.ctl?.layer.dispose();
    this.ctl = null;
    this.tree = null;
    if (ctx) this.setEnabled(true, ctx);
  }

  private commands(): Command[] {
    const on = () => !!this.ctx;
    return [
      {
        id: "owners-density", title: "Owners: board density (fewer / normal / more)", key: "Shift+O", group: "Overlays", enabled: on,
        run: () => this.ctl?.setDensity(this.ctl.density + 1),
      },
    ];
  }

  private detachScene(): void {
    this.offView?.(); this.offView = null;
    this.ctl?.detach();
    if (this.city && this.ctl) this.city.overlays.remove(this.ctl.layer.group);
    this.city?.view()?.invalidate();
    this.city = null;
    this.legend?.remove(); this.legend = null;
  }

  private mountLegend(v: CityView): void {
    this.legend?.remove(); this.legend = null;
    const host = v.renderer?.domElement?.parentElement;
    if (!host || typeof document === "undefined") return;
    const el = document.createElement("div");
    el.className = "kc-t16-legend";
    el.style.cssText =
      "position:absolute;right:8px;bottom:8px;max-width:40%;padding:4px 8px;font:12px/1.4 ui-monospace,monospace;" +
      "color:#ddd;background:rgba(10,12,16,.78);border-radius:4px;pointer-events:none;white-space:pre-wrap;z-index:2";
    mountOverlayEl(el, this.ctx, host); // T18: the shell's overlay host when there is one
    this.legend = el;
    this.renderLegend();
  }

  private renderLegend(): void {
    if (!this.legend || !this.ctl) return;
    this.legend.textContent = legendText(this.ctl);
  }
}

export function legendText(ctl: SignboardController): string {
  const d = DENSITIES[ctl.density]!;
  return [
    `Owners (MAINTAINERS): ${ctl.placed.length} boards, ${fmt(ctl.cands.length)} districts`,
    "blue: one section covers the dir   amber: no single section, top sections by files",
    `Shift+O density: ${d.name}   zoom in for more boards`,
  ].join("\n");
}
