// The live renderer: WebGL, camera, map controls, render loop, LOD updates,
// pointer picking and events. This is the public entry point for T5, T10 and
// the overlays (see docs/handoff/T4.md for the API).
import * as THREE from "three";
import { MapControls } from "three/examples/jsm/controls/MapControls.js";
import type { Building, LayoutDoc } from "../shared/contracts";
import { CityModel, type CityModelOptions } from "./cityModel";
import { sceneInts } from "../design/scene";
import { onThemeChange } from "../design/theme";
import { DEFAULT_LOD, type LodParams } from "./lod";

export interface PickResult {
  index: number;
  path: string;
  building: Building;
  /** World-space hit point. */
  point: THREE.Vector3;
}

/** What is under the pointer: a building, else the deepest district plot. */
export interface PointerPick {
  file: PickResult | null;
  /** District path (as in layout.json) under the pointer when no building is hit. */
  district: string | null;
}

export interface FrameStats {
  /** Frames per second over the last ~0.5 s of rendered frames. */
  fps: number;
  /** Mean CPU time spent in update+render per frame (ms). */
  frameMs: number;
  drawCalls: number;
  triangles: number;
  /** Building instances drawn after LOD. */
  instances: number;
  buildings: number;
}

export interface CityEvents {
  /** Pointer moved onto a different building or district. */
  hover: PointerPick;
  /** Left click without drag (empty ground gives {file: null, district: null}). */
  click: PointerPick;
  /** Building selection changed via select() or click (when selectOnClick). */
  select: PickResult | null;
  /** After every rendered frame. */
  frame: FrameStats;
  /** Camera moved (controls, flyTo, resetView). */
  camera: THREE.PerspectiveCamera;
  /** A new layout was loaded with setLayout(); indices changed. */
  layout: CityModel;
}

export interface CityViewOptions extends CityModelOptions {
  /** Render every animation frame, not only when something changed (benchmarks). */
  continuous?: boolean;
  /** LOD screen-size threshold in px (default 1.5); 0 draws everything. */
  lodPixels?: number;
  /** Pass a renderer (tests, shared canvas). Otherwise one is created. */
  renderer?: THREE.WebGLRenderer;
  background?: THREE.ColorRepresentation;
  /** Don't attach pointer handlers (T5 may route input itself). */
  noPointer?: boolean;
  /** Click selects the building (default true). The T5 slot sets false: the shell owns selection. */
  selectOnClick?: boolean;
  /** Watch the container with a ResizeObserver (default true). Otherwise call resize(w, h). */
  autoResize?: boolean;
  /** Use this group as `overlays` (so overlay objects survive a view being recreated). */
  overlays?: THREE.Group;
  /** Keep the drawing buffer (screenshots, headless tests). Slightly slower. */
  preserveDrawingBuffer?: boolean;
}

type Listener<K extends keyof CityEvents> = (e: CityEvents[K]) => void;

export class CityView {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: MapControls;
  model: CityModel;
  /** Free group for other tasks (roads, labels, signboards). Survives setLayout(). */
  readonly overlays: THREE.Group;
  readonly container: HTMLElement;
  private lod: LodParams;
  private continuous: boolean;
  private dirty = true;
  private raf = 0;
  private listeners = new Map<keyof CityEvents, Set<(e: never) => void>>();
  private resizeObs?: ResizeObserver;
  private frameTimes: number[] = [];
  private cpuMs = 0;
  private lastStats: FrameStats;
  private flight: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t0: number; dur: number } | null = null;
  private pendingHover: { x: number; y: number } | null = null;
  private downAt: { x: number; y: number } | null = null;
  private frameHooks = new Set<(dt: number) => boolean | void>();
  private lastFrame = 0;
  private opts: CityViewOptions;

  constructor(container: HTMLElement, layout: LayoutDoc, opts: CityViewOptions = {}) {
    this.container = container;
    this.opts = opts;
    this.continuous = !!opts.continuous;
    this.lod = { ...DEFAULT_LOD, minPixels: opts.lodPixels ?? DEFAULT_LOD.minPixels };
    this.renderer = opts.renderer ?? new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: !!opts.preserveDrawingBuffer });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);

    const th = sceneInts();
    const bg = new THREE.Color(opts.background ?? th.background);
    this.scene.background = bg;
    this.hemi = new THREE.HemisphereLight(th.sky, th.ground, th.hemi);
    this.scene.add(this.hemi);
    const sun = (this.sun = new THREE.DirectionalLight(0xffffff, th.sun));
    sun.position.set(0.5, 1, 0.3);
    this.scene.add(sun);
    // T26: repaint on a theme switch (one recolour pass; nothing per frame).
    this.offTheme = onThemeChange(() => this.applyTheme());

    this.camera = new THREE.PerspectiveCamera(this.lod.fovDeg, 1, 0.1, 1e6);
    this.controls = new MapControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.screenSpacePanning = false;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    // T26 touch: one finger orbits, two fingers pinch-zoom and pan.
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.controls.addEventListener("change", () => { this.invalidate(); this.emit("camera", this.camera); });

    this.model = new CityModel(layout, opts);
    this.scene.add(this.model.root);
    this.overlays = opts.overlays ?? new THREE.Group();
    if (!this.overlays.name) this.overlays.name = "T4.overlays";
    this.scene.add(this.overlays);
    this.lastStats = { fps: 0, frameMs: 0, drawCalls: 0, triangles: 0, instances: 0, buildings: this.model.index.count };
    this.fitScene();
    this.resetView();

    this.resize();
    if (opts.autoResize !== false && typeof ResizeObserver !== "undefined") {
      this.resizeObs = new ResizeObserver(() => this.resize());
      this.resizeObs.observe(container);
    }
    if (!opts.noPointer) this.attachPointer();
    this.raf = requestAnimationFrame(this.tick);
  }

  /* ---------------- events ---------------- */

  on<K extends keyof CityEvents>(type: K, fn: Listener<K>): () => void {
    let set = this.listeners.get(type);
    if (!set) this.listeners.set(type, (set = new Set()));
    const s = set as Set<Listener<K>>;
    s.add(fn);
    return () => s.delete(fn);
  }

  private emit<K extends keyof CityEvents>(type: K, e: CityEvents[K]): void {
    (this.listeners.get(type) as Set<Listener<K>> | undefined)?.forEach((fn) => fn(e));
  }

  /**
   * Run fn before every rendered frame with dt in seconds (animations,
   * T15 rise/sink). Return true to keep frames coming. Returns an unsubscribe.
   */
  onBeforeFrame(fn: (dt: number) => boolean | void): () => void {
    this.frameHooks.add(fn);
    this.invalidate();
    return () => this.frameHooks.delete(fn);
  }

  /* ---------------- picking ---------------- */

  /** Pick at client (CSS px) coordinates. */
  pickAt(clientX: number, clientY: number): PickResult | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    return this.pickNdc(ndc.x, ndc.y);
  }

  /** Pick at normalised device coordinates (-1..1). */
  pickNdc(x: number, y: number): PickResult | null {
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(x, y), this.camera);
    const o = rc.ray.origin, d = rc.ray.direction;
    const hit = this.model.pickRay({ ox: o.x, oy: o.y, oz: o.z, dx: d.x, dy: d.y, dz: d.z });
    return hit ? this.result(hit.index, new THREE.Vector3(...hit.point)) : null;
  }

  private result(i: number, point?: THREE.Vector3): PickResult {
    return { index: i, path: this.model.index.paths[i]!, building: this.model.layout.buildings[i]!, point: point ?? this.model.roofOf(i) };
  }

  /** Select a building by path or index (null clears). Emits "select". */
  select(target: string | number | null): PickResult | null {
    const i = target === null ? -1 : typeof target === "number" ? target : this.model.indexOf(target);
    this.model.setSelected(i);
    this.invalidate();
    const r = i >= 0 ? this.result(i) : null;
    this.emit("select", r);
    return r;
  }

  get selected(): PickResult | null {
    return this.model.selected >= 0 ? this.result(this.model.selected) : null;
  }

  private attachPointer(): void {
    const el = this.renderer.domElement;
    el.addEventListener("pointermove", (e) => { this.pendingHover = { x: e.clientX, y: e.clientY }; this.invalidate(); });
    el.addEventListener("pointerleave", () => { this.pendingHover = null; this.setHover(-1, -1); });
    el.addEventListener("pointerdown", (e) => { this.downAt = { x: e.clientX, y: e.clientY }; });
    el.addEventListener("pointerup", (e) => {
      if (!this.downAt || e.button !== 0) return;
      const moved = Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y);
      this.downAt = null;
      if (moved > (e.pointerType === "touch" ? 10 : 4)) return; // a drag, not a click (fingers wobble more)
      const p = this.pointerPickAt(e.clientX, e.clientY);
      this.emit("click", p);
      if (this.opts.selectOnClick !== false) this.select(p.file ? p.file.index : null);
      // T26: double-tap flies to the building (touch browsers send no dblclick here).
      if (e.pointerType === "touch") {
        const now = e.timeStamp || performance.now();
        const last = this.lastTap;
        this.lastTap = { t: now, x: e.clientX, y: e.clientY };
        if (last && now - last.t < 350 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30) {
          this.lastTap = null;
          if (p.file) this.flyTo(p.file.index);
        }
      }
    });
    el.addEventListener("dblclick", (e) => {
      const hit = this.pickAt(e.clientX, e.clientY);
      if (hit) this.flyTo(hit.index);
    });
  }

  private hoverDistrict = -1;
  private lastTap: { t: number; x: number; y: number } | null = null;

  private setHover(i: number, k: number): void {
    if (i >= 0) k = -1;
    if (i === this.model.hovered && k === this.hoverDistrict) return;
    this.model.setHovered(i);
    this.hoverDistrict = k;
    this.invalidate();
    this.emit("hover", { file: i >= 0 ? this.result(i) : null, district: k >= 0 ? this.model.layout.districts[k]!.path : null });
  }

  /** Building under client (CSS px) coordinates, else the district plot there. */
  pointerPickAt(clientX: number, clientY: number): PointerPick {
    const file = this.pickAt(clientX, clientY);
    if (file) return { file, district: null };
    const k = this.groundDistrictAt(clientX, clientY);
    return { file: null, district: k >= 0 ? this.model.layout.districts[k]!.path : null };
  }

  private groundDistrictAt(clientX: number, clientY: number): number {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), this.camera);
    const { origin: o, direction: d } = rc.ray;
    if (d.y >= 0) return -1;
    const t = -o.y / d.y;
    return this.model.districtAt(o.x + d.x * t, o.z + d.z * t);
  }

  /* ---------------- camera ---------------- */

  private fitRadius = 100;
  private center = new THREE.Vector3();

  private fitScene(): void {
    const b = this.model.index.bounds;
    this.center.set((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
    this.fitRadius = Math.max(b.maxX - b.minX, b.maxZ - b.minZ, 10) * 0.75;
    this.camera.far = this.fitRadius * 20;
    this.camera.near = Math.max(0.05, this.fitRadius / 20000);
    this.controls.maxDistance = this.fitRadius * 6;
    this.controls.minDistance = 1;
    this.camera.updateProjectionMatrix();
    this.scene.fog = new THREE.Fog(this.scene.background as THREE.Color, this.fitRadius * 2.5, this.fitRadius * 8);
  }

  /** Overview of the whole city. */
  resetView(animate = false): void {
    const pos = this.center.clone().add(new THREE.Vector3(0.0, 1.15, 1.0).multiplyScalar(this.fitRadius * 1.45));
    this.moveCamera(pos, this.center.clone(), animate ? 600 : 0);
  }

  /** Fly to a building (path or index) or a world point. */
  flyTo(target: string | number | THREE.Vector3, durationMs = 700): void {
    let focus: THREE.Vector3, size: number;
    if (target instanceof THREE.Vector3) { focus = target.clone(); size = 20; }
    else {
      const i = typeof target === "number" ? target : this.model.indexOf(target);
      if (i < 0) return;
      const ix = this.model.index;
      focus = new THREE.Vector3(ix.x[i]!, Math.max(ix.h[i]!, 0.05) / 2, ix.z[i]!);
      size = Math.max(ix.w[i]!, ix.d[i]!, ix.h[i]!, 4);
    }
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    if (dir.y < 0.35) { dir.y = 0.6; dir.normalize(); }
    const pos = focus.clone().add(dir.multiplyScalar(size * 3.5 + 10));
    this.moveCamera(pos, focus, durationMs);
  }

  /** Fly to a district (ground plot) by path. */
  flyToDistrict(path: string, durationMs = 700): void {
    const d = this.model.layout.districts.find((x) => x.path === path);
    if (!d) return;
    const focus = new THREE.Vector3(d.x + d.w / 2, 0, d.z + d.d / 2);
    const r = Math.max(d.w, d.d);
    const pos = focus.clone().add(new THREE.Vector3(0, 1.0, 0.9).multiplyScalar(r * 0.9 + 10));
    this.moveCamera(pos, focus, durationMs);
  }

  private moveCamera(pos: THREE.Vector3, target: THREE.Vector3, dur: number): void {
    if (dur <= 0) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      this.flight = null;
      this.invalidate();
      this.emit("camera", this.camera);
      return;
    }
    this.flight = { from: this.camera.position.clone(), to: pos, tFrom: this.controls.target.clone(), tTo: target, t0: performance.now(), dur };
    this.invalidate();
  }

  /* ---------------- loop ---------------- */

  /** Request a redraw on the next animation frame. */
  invalidate(): void {
    this.dirty = true;
  }

  setContinuous(on: boolean): void { this.continuous = on; this.invalidate(); }

  /** LOD threshold in screen px; 0 disables LOD. */
  setLodPixels(px: number): void { this.lod.minPixels = px; this.invalidate(); }

  stats(): FrameStats { return { ...this.lastStats }; }

  private tick = (now: number): void => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = this.lastFrame ? Math.min((now - this.lastFrame) / 1000, 0.1) : 0;
    this.lastFrame = now;

    let animating = false;
    if (this.flight) {
      const f = this.flight;
      const u = Math.min(1, (now - f.t0) / f.dur);
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      this.camera.position.lerpVectors(f.from, f.to, e);
      this.controls.target.lerpVectors(f.tFrom, f.tTo, e);
      this.emit("camera", this.camera);
      if (u >= 1) this.flight = null;
      animating = true;
    }
    for (const hook of this.frameHooks) if (hook(dt)) animating = true;
    // controls.update() returns true while damping is still moving
    if (this.controls.update()) animating = true;
    if (!(this.dirty || animating || this.continuous)) return;
    this.dirty = false;

    const t0 = performance.now();
    if (this.pendingHover) {
      const h = this.pickAt(this.pendingHover.x, this.pendingHover.y);
      const k = h ? -1 : this.groundDistrictAt(this.pendingHover.x, this.pendingHover.y);
      this.pendingHover = null;
      this.setHover(h ? h.index : -1, k);
    }
    const instances = this.model.updateLod(this.camera.position, this.lod);
    this.renderer.render(this.scene, this.camera);
    const t1 = performance.now();

    this.cpuMs = this.cpuMs * 0.9 + (t1 - t0) * 0.1;
    this.frameTimes.push(now);
    while (this.frameTimes.length > 1 && now - this.frameTimes[0]! > 500) this.frameTimes.shift();
    const span = this.frameTimes.length > 1 ? now - this.frameTimes[0]! : 0;
    const info = this.renderer.info.render;
    this.lastStats = {
      fps: span > 0 ? ((this.frameTimes.length - 1) * 1000) / span : 0,
      frameMs: this.cpuMs,
      drawCalls: info.calls,
      triangles: info.triangles,
      instances,
      buildings: this.model.index.count,
    };
    this.emit("frame", this.lastStats);
  };

  /** Resize the canvas (CSS px). Without arguments, use the container's size. */
  resize(width?: number, height?: number): void {
    const w = Math.max(1, Math.round(width ?? this.container.clientWidth));
    const h = Math.max(1, Math.round(height ?? this.container.clientHeight));
    this.renderer.setSize(w, h, true);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.lod.viewportHeight = h;
    this.invalidate();
  }

  /** Swap in another layout (another tag, real data). Keeps the camera. */
  setLayout(layout: LayoutDoc): void {
    const sel = this.model.selected >= 0 ? this.model.index.paths[this.model.selected] : undefined;
    const district = this.model.selectedDistrict >= 0 ? this.model.layout.districts[this.model.selectedDistrict]!.path : undefined;
    this.model.dispose();
    this.model = new CityModel(layout, this.opts);
    if (district) this.model.setSelectedDistrict(this.model.districtIndexOf(district));
    this.hoverDistrict = -1;
    this.scene.add(this.model.root);
    this.fitScene();
    if (sel) this.model.setSelected(this.model.indexOf(sel));
    this.lastStats.buildings = this.model.index.count;
    this.invalidate();
    this.emit("layout", this.model);
  }

  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private offTheme: () => void;

  /** Apply the theme in effect (T26): background, fog, lights, then the model's colours. */
  applyTheme(): void {
    const th = sceneInts();
    if (this.opts.background === undefined) (this.scene.background as THREE.Color).setHex(th.background);
    if (this.scene.fog) (this.scene.fog as THREE.Fog).color.copy(this.scene.background as THREE.Color);
    this.hemi.color.setHex(th.sky);
    this.hemi.groundColor.setHex(th.ground);
    this.hemi.intensity = th.hemi;
    this.sun.intensity = th.sun;
    this.model.applyTheme();
    this.invalidate();
  }

  dispose(): void {
    this.offTheme();
    cancelAnimationFrame(this.raf);
    this.resizeObs?.disconnect();
    this.controls.dispose();
    this.model.dispose();
    this.overlays.removeFromParent();
    if (!this.opts.renderer) this.renderer.dispose();
    this.renderer.domElement.remove();
    this.listeners.clear();
  }
}
