// The three.js scene graph for one layout, without a renderer or DOM:
// instanced buildings (one InstancedMesh per district chunk), district plots,
// and hover and selection markers.
// Works in node (tests) because it never touches WebGL.
import * as THREE from "three";
import type { LayoutDoc } from "../shared/contracts";
import { buildIndex, truncatePath, type CityIndex, type IndexOptions } from "./cityIndex";
import { chunkProminence, distanceToBox, visibleCount, type LodParams } from "./lod";
import { PickGrid, type PickHit, type Ray3 } from "./picking";
import { mixInt, sceneInts, subsystemColor } from "../design/scene";

export type ColorLike = THREE.ColorRepresentation;

/** Minimum drawn height so zero-line files still show as a slab. */
export const MIN_HEIGHT = 0.05;

// Colours come from the T26 design tokens: one colour per subsystem (mm, fs, net,
// drivers, ...), tuned per theme. applyTheme() repaints after a theme switch.

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** BoxGeometry faces are +x, -x, +y, -y, +z, -z (6 indices each); remove -y. */
function dropBottomFace(g: THREE.BoxGeometry): void {
  const idx = g.getIndex()!;
  const keep = Array.from(idx.array as ArrayLike<number>).filter((_, k) => k < 18 || k >= 24);
  g.setIndex(keep);
  g.clearGroups();
  g.addGroup(0, keep.length, 0);
}

/**
 * A tint layer: return a colour for building i, or null to keep `below` (the
 * base colour with every lower layer applied). `out` is scratch space.
 */
export type TintFn = (i: number, path: string, below: THREE.Color, out: THREE.Color) => ColorLike | null | undefined;

interface TintLayer {
  id: string;
  priority: number;
  fn: TintFn;
}

/**
 * The one colour priority rule (T18): base colour, then History churn (T15),
 * then Context (T14), then Config fog last, so files the config does not build
 * always read as fog. Higher numbers draw on top.
 */
export const TINT_PRIORITY = { history: 10, context: 20, config: 30 } as const;

export interface CityModelOptions extends IndexOptions {
  /** Override the default building colour. */
  baseColor?: (index: number, path: string) => ColorLike;
}

export class CityModel {
  readonly layout: LayoutDoc;
  readonly index: CityIndex;
  /** Everything T4 draws. Add it to a scene. */
  readonly root = new THREE.Group();
  /** One InstancedMesh per chunk, same order as index.chunks. */
  readonly chunkMeshes: THREE.InstancedMesh[] = [];
  /** District ground plots (one instance per district). */
  readonly plots: THREE.InstancedMesh;
  readonly hoverMarker: THREE.Mesh;
  readonly selectMarker: THREE.LineSegments;
  /** Outline of the highlighted district (ground plot). */
  readonly districtMarker: THREE.LineSegments;
  readonly picker: PickGrid;
  private prom: Float32Array[];
  private visible: Int32Array;
  private baseColors: Float32Array; // rgb per building
  private geometry: THREE.BoxGeometry;
  private material: THREE.MeshLambertMaterial;
  hovered = -1;
  selected = -1;
  /** Index into layout.districts of the highlighted district, or -1. */
  selectedDistrict = -1;
  private districtByPath = new Map<string, number>();

  constructor(layout: LayoutDoc, opts: CityModelOptions = {}) {
    this.layout = layout;
    layout.districts.forEach((d, k) => this.districtByPath.set(d.path, k));
    this.index = buildIndex(layout, opts);
    this.root.name = "T4.city";
    const ix = this.index;

    this.geometry = new THREE.BoxGeometry(1, 1, 1);
    this.geometry.translate(0, 0.5, 0); // base at y = 0
    dropBottomFace(this.geometry); // never visible: 10 triangles per building, not 12
    this.material = new THREE.MeshLambertMaterial({ color: 0xffffff });

    this.baseColors = new Float32Array(ix.count * 3);
    this.baseOpt = opts.baseColor;
    this.computeBaseColors();

    const buildings = new THREE.Group();
    buildings.name = "T4.buildings";
    ix.chunks.forEach((chunk, ci) => {
      const mesh = new THREE.InstancedMesh(this.geometry, this.material, chunk.order.length);
      mesh.name = `T4.chunk:${chunk.key}`;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(chunk.order.length * 3), 3);
      mesh.userData = { chunk: ci };
      this.chunkMeshes.push(mesh);
      buildings.add(mesh);
    });
    this.writeAllMatrices();
    this.resetColors();
    this.prom = chunkProminence(ix);
    this.visible = new Int32Array(ix.chunks.length).map((_, ci) => ix.chunks[ci]!.order.length);

    this.plots = this.makePlots();
    this.picker = new PickGrid(ix);

    this.hoverMarker = new THREE.Mesh(
      this.geometry,
      new THREE.MeshBasicMaterial({ color: sceneInts().hover, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    this.hoverMarker.name = "T4.hover";
    this.hoverMarker.visible = false;
    this.hoverMarker.renderOrder = 10;
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
    this.selectMarker = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: sceneInts().selection, depthTest: false }));
    this.selectMarker.name = "T4.selection";
    this.selectMarker.visible = false;
    this.selectMarker.renderOrder = 11;

    const plotEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5));
    this.districtMarker = new THREE.LineSegments(plotEdges, new THREE.LineBasicMaterial({ color: sceneInts().district, depthTest: false }));
    this.districtMarker.name = "T4.districtSelection";
    this.districtMarker.visible = false;
    this.districtMarker.renderOrder = 11;

    this.root.add(this.plots, buildings, this.hoverMarker, this.selectMarker, this.districtMarker);
  }

  /** Index of a district path in layout.districts, or -1. */
  districtIndexOf(path: string): number {
    return this.districtByPath.get(path) ?? -1;
  }

  /** Deepest district whose plot contains ground point (x, z), or -1. */
  districtAt(x: number, z: number): number {
    let best = -1, bestDepth = 0;
    const ds = this.layout.districts;
    for (let k = 0; k < ds.length; k++) {
      const d = ds[k]!;
      if (d.depth > bestDepth && x >= d.x && x <= d.x + d.w && z >= d.z && z <= d.z + d.d) { best = k; bestDepth = d.depth; }
    }
    return best;
  }

  /** Outline a district (index into layout.districts), -1 clears. */
  setSelectedDistrict(k: number): void {
    const d = this.layout.districts[k];
    this.selectedDistrict = d ? k : -1;
    this.districtMarker.visible = !!d;
    if (!d) return;
    const top = 0.02 * d.depth;
    this.districtMarker.position.set(d.x, 0, d.z);
    this.districtMarker.scale.set(d.w, Math.max(top, 0.05) + 0.3, d.d);
  }

  /** Top-level district of building i: its depth-1 ancestor in layout.districts, else first path segment. */
  topDistrict(i: number): string {
    const key = this.index.district[i]!;
    let top = this.topCache.get(key);
    if (top === undefined) this.topCache.set(key, (top = this.findTop(i)));
    return top;
  }

  private topCache = new Map<string, string>();

  private findTop(i: number): string {
    let p = this.index.district[i]!;
    for (;;) {
      const k = this.districtByPath.get(p);
      if (k !== undefined && this.layout.districts[k]!.depth <= 1) return p;
      const up = p.lastIndexOf("/");
      if (up < 0) return truncatePath(this.index.district[i]! || this.index.paths[i]!, 1);
      p = p.slice(0, up);
    }
  }

  /** Default colour: the subsystem colour of the top-level district (T26 tokens), small lightness jitter per district. */
  defaultColor(i: number, out = new THREE.Color()): THREE.Color {
    const top = this.topDistrict(i);
    out.set(subsystemColor(top));
    const jitter = (((hash(this.index.district[i]!) % 17) - 8) / 8) * sceneInts().jitter;
    out.offsetHSL(0, 0, jitter);
    return out;
  }

  private baseOpt?: (index: number, path: string) => ColorLike;

  private computeBaseColors(): void {
    const ix = this.index;
    const c = new THREE.Color();
    for (let i = 0; i < ix.count; i++) {
      if (this.baseOpt) c.set(this.baseOpt(i, ix.paths[i]!));
      else this.defaultColor(i, c);
      this.baseColors[i * 3] = c.r; this.baseColors[i * 3 + 1] = c.g; this.baseColors[i * 3 + 2] = c.b;
    }
  }

  /**
   * Repaint for the theme in effect (T26): base colours, plots and markers. Tint
   * layers are recomposed on top, so overlays that read the theme repaint too.
   */
  applyTheme(): void {
    this.computeBaseColors();
    this.composeTints();
    this.paintPlots(this.plots);
    const s = sceneInts();
    (this.hoverMarker.material as THREE.MeshBasicMaterial).color.setHex(s.hover);
    (this.selectMarker.material as THREE.LineBasicMaterial).color.setHex(s.selection);
    (this.districtMarker.material as THREE.LineBasicMaterial).color.setHex(s.district);
  }

  /** Building index for a path, or -1. */
  indexOf(path: string): number {
    return this.index.byPath.get(path) ?? -1;
  }

  private writeMatrix(i: number): void {
    const ix = this.index;
    const mesh = this.chunkMeshes[ix.chunkOf[i]!]!;
    const a = mesh.instanceMatrix.array as Float32Array;
    const o = ix.slotOf[i]! * 16;
    a.fill(0, o, o + 16);
    a[o] = ix.w[i]!;
    a[o + 5] = Math.max(ix.h[i]!, MIN_HEIGHT);
    a[o + 10] = ix.d[i]!;
    a[o + 12] = ix.x[i]!;
    a[o + 14] = ix.z[i]!;
    a[o + 15] = 1;
  }

  private writeAllMatrices(): void {
    for (let i = 0; i < this.index.count; i++) this.writeMatrix(i);
    for (const m of this.chunkMeshes) {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingBox();
      m.computeBoundingSphere();
    }
  }

  /** Set one building's colour (overlays). */
  setColor(i: number, color: ColorLike): void {
    if (i < 0 || i >= this.index.count) return;
    const c = color instanceof THREE.Color ? color : new THREE.Color(color);
    const mesh = this.chunkMeshes[this.index.chunkOf[i]!]!;
    const a = mesh.instanceColor!.array as Float32Array;
    const o = this.index.slotOf[i]! * 3;
    a[o] = c.r; a[o + 1] = c.g; a[o + 2] = c.b;
    mesh.instanceColor!.needsUpdate = true;
  }

  /**
   * Recolour every building. Return null/undefined from fn to keep the base
   * colour. Faster than calling setColor in a loop.
   */
  setColors(fn: (i: number, path: string) => ColorLike | null | undefined): void {
    const c = new THREE.Color();
    const ix = this.index;
    for (let i = 0; i < ix.count; i++) {
      const v = fn(i, ix.paths[i]!);
      if (v === null || v === undefined) c.setRGB(this.baseColors[i * 3]!, this.baseColors[i * 3 + 1]!, this.baseColors[i * 3 + 2]!);
      else c.set(v);
      const a = this.chunkMeshes[ix.chunkOf[i]!]!.instanceColor!.array as Float32Array;
      const o = ix.slotOf[i]! * 3;
      a[o] = c.r; a[o + 1] = c.g; a[o + 2] = c.b;
    }
    for (const m of this.chunkMeshes) m.instanceColor!.needsUpdate = true;
  }

  /** Current colour of building i. */
  getColor(i: number, out = new THREE.Color()): THREE.Color {
    const a = this.chunkMeshes[this.index.chunkOf[i]!]!.instanceColor!.array as Float32Array;
    const o = this.index.slotOf[i]! * 3;
    return out.setRGB(a[o]!, a[o + 1]!, a[o + 2]!);
  }

  /** Base colours only. Tint layers are dropped too (they would be stale). */
  resetColors(): void {
    this.tints.clear();
    this.setColors(() => null);
  }

  /* ---------- tint layers (T18: one colour priority rule for overlays) ---------- */

  private tints = new Map<string, TintLayer>();

  /**
   * Add, replace (fn) or remove (null) a tint layer, then recompose every
   * building's colour. Layers compose over the base colour in ascending
   * `priority` (TINT_PRIORITY): each gets the colour below it and returns its
   * own colour, or null to let the colour below show through.
   */
  setTint(id: string, priority: number, fn: TintFn | null): void {
    if (fn) this.tints.set(id, { id, priority, fn });
    else if (!this.tints.delete(id)) return;
    this.composeTints();
  }

  hasTint(id: string): boolean {
    return this.tints.has(id);
  }

  /** Ids of the active tint layers, bottom first. */
  tintOrder(): string[] {
    return [...this.tints.values()].sort((a, b) => a.priority - b.priority || (a.id < b.id ? -1 : 1)).map((l) => l.id);
  }

  /** Recompute every building's colour from the base colour and the tint layers. */
  composeTints(): void {
    const layers = this.tintOrder().map((id) => this.tints.get(id)!);
    const below = new THREE.Color();
    const out = new THREE.Color();
    const ix = this.index;
    for (let i = 0; i < ix.count; i++) {
      below.setRGB(this.baseColors[i * 3]!, this.baseColors[i * 3 + 1]!, this.baseColors[i * 3 + 2]!);
      for (const l of layers) {
        const v = l.fn(i, ix.paths[i]!, below, out);
        if (v !== null && v !== undefined) below.set(v);
      }
      const a = this.chunkMeshes[ix.chunkOf[i]!]!.instanceColor!.array as Float32Array;
      const o = ix.slotOf[i]! * 3;
      a[o] = below.r; a[o + 1] = below.g; a[o + 2] = below.b;
    }
    for (const m of this.chunkMeshes) m.instanceColor!.needsUpdate = true;
  }

  /**
   * Change building heights (history slider, overlays). fn returns the new
   * height in world units, or null to keep it. Picking follows.
   */
  setHeights(fn: (i: number, path: string, current: number) => number | null | undefined): void {
    const ix = this.index;
    let maxH = 0;
    for (let i = 0; i < ix.count; i++) {
      const v = fn(i, ix.paths[i]!, ix.h[i]!);
      if (v !== null && v !== undefined && Number.isFinite(v)) ix.h[i] = Math.max(0, v);
      maxH = Math.max(maxH, ix.h[i]!);
    }
    ix.maxHeight = maxH;
    ix.chunks.forEach((c) => { c.maxY = 0; c.order.forEach((b) => { c.maxY = Math.max(c.maxY, ix.h[b]!); }); });
    this.writeAllMatrices();
    this.refreshMarkers();
  }

  /** Apply LOD from a camera position; returns the number of instances drawn. */
  updateLod(cam: { x: number; y: number; z: number }, p: LodParams): number {
    let total = 0;
    this.index.chunks.forEach((c, ci) => {
      const dist = distanceToBox(cam.x, cam.y, cam.z, c.minX, c.maxX, c.maxY, c.minZ, c.maxZ);
      const k = visibleCount(this.prom[ci]!, dist, p);
      this.visible[ci] = k;
      this.chunkMeshes[ci]!.count = k;
      total += k;
    });
    return total;
  }

  /** True if building i is drawn at the current LOD. */
  isDrawn(i: number): boolean {
    const ci = this.index.chunkOf[i]!;
    return ci >= 0 && this.index.slotOf[i]! < this.visible[ci]! && this.chunkMeshes[ci]!.visible;
  }

  /** Nearest drawn building along a ray. */
  pickRay(r: Ray3, accept?: (i: number) => boolean): PickHit | null {
    return this.picker.pick(r, (i) => this.isDrawn(i) && (!accept || accept(i)));
  }

  setHovered(i: number): void {
    this.hovered = i >= 0 && i < this.index.count ? i : -1;
    this.refreshMarkers();
  }

  setSelected(i: number): void {
    this.selected = i >= 0 && i < this.index.count ? i : -1;
    this.refreshMarkers();
  }

  private refreshMarkers(): void {
    this.placeMarker(this.hoverMarker, this.hovered, 1.04);
    this.placeMarker(this.selectMarker, this.selected, 1.08);
  }

  private placeMarker(m: THREE.Object3D, i: number, grow: number): void {
    m.visible = i >= 0;
    if (i < 0) return;
    const ix = this.index;
    m.position.set(ix.x[i]!, 0, ix.z[i]!);
    m.scale.set(ix.w[i]! * grow, Math.max(ix.h[i]!, MIN_HEIGHT) * grow + 0.02, ix.d[i]! * grow);
  }

  /** World-space centre of building i's roof (anchor for roads and labels). */
  roofOf(i: number, out = new THREE.Vector3()): THREE.Vector3 {
    const ix = this.index;
    return out.set(ix.x[i]!, Math.max(ix.h[i]!, MIN_HEIGHT), ix.z[i]!);
  }

  /** World-space box of building i. */
  boxOf(i: number, out = new THREE.Box3()): THREE.Box3 {
    const ix = this.index;
    out.min.set(ix.x[i]! - ix.w[i]! / 2, 0, ix.z[i]! - ix.d[i]! / 2);
    out.max.set(ix.x[i]! + ix.w[i]! / 2, Math.max(ix.h[i]!, MIN_HEIGHT), ix.z[i]! + ix.d[i]! / 2);
    return out;
  }

  private makePlots(): THREE.InstancedMesh {
    const ds = this.layout.districts;
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0.5, -0.5, 0.5); // min corner at origin, top at y=0
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(ds.length, 1));
    mesh.name = "T4.plots";
    mesh.count = ds.length;
    const m = new THREE.Matrix4();
    ds.forEach((d, k) => {
      const lift = 0.02 * d.depth; // nested plots sit slightly higher
      m.makeScale(d.w, 0.02 + lift, d.d).setPosition(d.x, lift, d.z);
      mesh.setMatrixAt(k, m);
    });
    this.paintPlots(mesh);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    return mesh;
  }

  /** District plots: the theme's plot colour, stepping by depth (T26). */
  private paintPlots(mesh: THREE.InstancedMesh): void {
    const s = sceneInts();
    const c = new THREE.Color();
    this.layout.districts.forEach((d, k) => {
      c.setHex(mixInt(s.plotFrom, s.plotTo, Math.min(d.depth, 5) / 5));
      mesh.setColorAt(k, c);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.plots.geometry.dispose();
    (this.plots.material as THREE.Material).dispose();
    (this.hoverMarker.material as THREE.Material).dispose();
    this.selectMarker.geometry.dispose();
    this.districtMarker.geometry.dispose();
    (this.districtMarker.material as THREE.Material).dispose();
    (this.selectMarker.material as THREE.Material).dispose();
    for (const m of this.chunkMeshes) m.dispose();
    this.plots.dispose();
    this.root.removeFromParent();
  }
}
