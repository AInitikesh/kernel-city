// T5 plug-in: web/src/main.ts (task/T5) loads ./T*/slot.ts and uses
// createScene() as the "city" view. The shell owns the selection; this scene
// only reports picks and draws the highlight it is told to.
//
// Overlay hook (T10, T12-T16): the SceneSlot interface has no way to draw into
// the scene, so CityScene adds one. From an OverlaySlot:
//
//   import { asCityScene } from "../T4/slot";
//   const city = asCityScene(ctx.scene());          // null if another view is active
//   const off = city?.onView((view) => {            // now, and after every remount/setLayout
//     view.model.setColors((i, path) => ...);      // tint buildings
//   });
//   city?.overlays.add(myRoadsObject);             // persistent THREE.Group in the scene
//
import * as THREE from "three";
import type { LayoutDoc } from "../shared/contracts";
import { CityView, type CityViewOptions, type PointerPick } from "./cityView";
import type { SceneSlot, ScenePick, SceneStats } from "../shared/scene";

export type { SceneSlot, ScenePick, SceneStats } from "../shared/scene";

/** Convert the renderer's pointer result to the shell's pick. */
export function toScenePick(p: PointerPick): ScenePick | null {
  if (p.file) return { kind: "file", path: p.file.path };
  if (p.district) return { kind: "dir", path: p.district };
  return null;
}

type ViewFactory = (el: HTMLElement, layout: LayoutDoc, opts: CityViewOptions) => CityView;

export class CityScene implements SceneSlot {
  readonly id = "city";
  /**
   * Persistent group for overlay objects (roads, signboards, trace routes).
   * It is re-added to each new view, so it survives view switches and setLayout().
   * Objects use world coordinates from layout.json (y up, ground at 0).
   */
  readonly overlays = new THREE.Group();
  private el: HTMLElement | null = null;
  private layout: LayoutDoc | null = null;
  private v: CityView | null = null;
  private size: [number, number] | null = null;
  private highlighted: ScenePick | null = null;
  private pickCbs = new Set<(p: ScenePick | null) => void>();
  private hoverCbs = new Set<(p: ScenePick | null) => void>();
  private viewCbs = new Set<(v: CityView) => void>();
  private lastFrameAt = 0;

  constructor(private opts: CityViewOptions = {}, private factory: ViewFactory = (el, l, o) => new CityView(el, l, o)) {
    this.overlays.name = "T4.overlays";
  }

  /* ---------- SceneSlot ---------- */

  mount(el: HTMLElement): void {
    this.el = el;
    if (this.layout) this.createView();
  }

  unmount(): void {
    this.v?.dispose();
    this.v = null;
    this.el = null;
  }

  resize(width: number, height: number): void {
    this.size = [width, height];
    this.v?.resize(width, height);
  }

  setLayout(layout: LayoutDoc): void {
    this.layout = layout;
    if (!this.el) return;
    if (!this.v) { this.createView(); return; }
    this.v.setLayout(layout);
    this.applyHighlight();
    this.viewCbs.forEach((cb) => cb(this.v!));
  }

  highlight(pick: ScenePick | null): void {
    this.highlighted = pick;
    this.applyHighlight();
  }

  focus(pick: ScenePick): void {
    if (!this.v) return;
    if (pick.kind === "file") this.v.flyTo(pick.path);
    else this.v.flyToDistrict(pick.path);
  }

  home(): void {
    this.v?.resetView(true);
  }

  onPick(cb: (pick: ScenePick | null) => void): () => void {
    this.pickCbs.add(cb);
    return () => { this.pickCbs.delete(cb); };
  }

  onHover(cb: (pick: ScenePick | null) => void): () => void {
    this.hoverCbs.add(cb);
    return () => { this.hoverCbs.delete(cb); };
  }

  stats(): SceneStats {
    if (!this.v) return { note: "city not mounted" };
    const s = this.v.stats();
    const idle = performance.now() - this.lastFrameAt > 1000;
    return {
      fps: idle ? undefined : Math.round(s.fps),
      drawCalls: s.drawCalls,
      objects: s.buildings,
      note: `${s.instances.toLocaleString()}/${s.buildings.toLocaleString()} buildings drawn${idle ? ", idle (renders on demand)" : ""}`,
    };
  }

  /* ---------- overlay hook ---------- */

  /** The live renderer, or null while unmounted or before a layout arrives. */
  view(): CityView | null {
    return this.v;
  }

  /**
   * Call cb with the live view now (if any) and whenever a new view or layout
   * appears (remount, setLayout). Building indices change then, so overlays
   * should re-apply colours/heights in cb. Returns an unsubscribe fn.
   */
  onView(cb: (view: CityView) => void): () => void {
    this.viewCbs.add(cb);
    if (this.v) cb(this.v);
    return () => { this.viewCbs.delete(cb); };
  }

  /* ---------- internals ---------- */

  private createView(): void {
    const v = this.factory(this.el!, this.layout!, { ...this.opts, selectOnClick: false, autoResize: false, overlays: this.overlays });
    this.v = v;
    if (this.size) v.resize(this.size[0], this.size[1]);
    v.on("click", (p) => { const sp = toScenePick(p); this.pickCbs.forEach((cb) => cb(sp)); });
    v.on("hover", (p) => { const sp = toScenePick(p); this.hoverCbs.forEach((cb) => cb(sp)); });
    v.on("frame", () => { this.lastFrameAt = performance.now(); });
    this.applyHighlight();
    this.viewCbs.forEach((cb) => cb(v));
  }

  private applyHighlight(): void {
    const v = this.v;
    if (!v) return;
    const p = this.highlighted;
    v.model.setSelected(p?.kind === "file" ? v.model.indexOf(p.path) : -1);
    v.model.setSelectedDistrict(p?.kind === "dir" ? v.model.districtIndexOf(p.path) : -1);
    v.invalidate();
  }
}

/** The overlay hook: returns the scene as a CityScene if it is one. */
export function asCityScene(scene: unknown): CityScene | null {
  return scene instanceof CityScene ? scene : null;
}

/** Entry point used by T5's main.ts. */
export function createScene(): SceneSlot {
  return new CityScene();
}
