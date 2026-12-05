// Module annexes: every file the config builds as a module gets a lower block
// grafted onto the +x/+z corner of its building, in a colour per module. The
// block pokes out of the two walls by ANNEX_OUT (T6 leaves 0.5 between
// buildings, and neighbours' annexes face the other way, so they never touch).
// When the focus file is a module file, the annexes of that module light up
// and thin lines link them, so a module spread over several directories reads
// as one thing.
//
// One InstancedMesh for all annexes plus one LineSegments for the links: two
// draw calls. Annexes are not LOD-culled (arm64 defconfig: 4,838 module files).
// T12 never changes building heights; if T15 does, call build() again.

import * as THREE from "three";
import type { ConfigIndex } from "./configIndex";

/** How far an annex reaches out of its building's walls, in world units. */
export const ANNEX_OUT = 0.2;

/** The subset of T4's CityModel used here. */
export interface AnnexModel {
  index: { count: number; paths: readonly string[] };
  boxOf(i: number, out?: THREE.Box3): THREE.Box3;
  indexOf(path: string): number;
}

export interface Annex {
  building: number;
  path: string;
  module: string;
  /** Centre of the footprint and the size of the box (y from 0 to h). */
  x: number; z: number; w: number; d: number; h: number;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Stable colour for a module name. */
export function moduleColor(name: string, out = new THREE.Color()): THREE.Color {
  const h = hash(name);
  return out.setHSL((h % 360) / 360, 0.7, 0.5 + ((h >>> 9) % 10) / 100);
}

/** Annex box for a building box: lower, a corner of the footprint, reaching ANNEX_OUT past two walls. */
export function annexBox(b: THREE.Box3): { x: number; z: number; w: number; d: number; h: number } {
  const bw = b.max.x - b.min.x, bd = b.max.z - b.min.z, bh = b.max.y - b.min.y;
  const w = 0.4 * bw + ANNEX_OUT, d = 0.4 * bd + ANNEX_OUT;
  // Lower than the roof so the top face never z-fights with it.
  const h = Math.max(0.05, Math.min(bh * 0.9, Math.max(bh * 0.45, 0.5)));
  return { x: b.max.x + ANNEX_OUT - w / 2, z: b.max.z + ANNEX_OUT - d / 2, w, d, h };
}

/** Pure: the annexes for a model and a config. */
export function computeAnnexes(model: AnnexModel, cfg: ConfigIndex): Annex[] {
  const out: Annex[] = [];
  const box = new THREE.Box3();
  for (let i = 0; i < model.index.count; i++) {
    const path = model.index.paths[i]!;
    const mod = cfg.moduleOf(path);
    if (!mod) continue;
    out.push({ building: i, path, module: mod, ...annexBox(model.boxOf(i, box)) });
  }
  return out;
}

export class AnnexLayer {
  readonly group = new THREE.Group();
  annexes: Annex[] = [];
  focusModule: string | null = null;
  private mesh: THREE.InstancedMesh | null = null;
  private links: THREE.LineSegments | null = null;
  private readonly geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  private readonly material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  private readonly linkMaterial = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false });

  constructor() {
    this.group.name = "T12.config";
  }

  build(model: AnnexModel, cfg: ConfigIndex): void {
    this.clear();
    this.annexes = computeAnnexes(model, cfg);
    if (!this.annexes.length) return;
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, this.annexes.length);
    mesh.name = "T12.annexes";
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.annexes.length * 3), 3);
    const m = new THREE.Matrix4();
    this.annexes.forEach((a, k) => {
      m.makeScale(a.w, a.h, a.d).setPosition(a.x, 0, a.z);
      mesh.setMatrixAt(k, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.mesh = mesh;
    this.group.add(mesh);
    this.setFocusModule(this.focusModule);
  }

  /** Light up one module's annexes and link them; null shows every module in its own colour. */
  setFocusModule(name: string | null): void {
    this.focusModule = name;
    if (this.links) { this.group.remove(this.links); this.links.geometry.dispose(); this.links = null; }
    const mesh = this.mesh;
    if (!mesh) return;
    const c = new THREE.Color();
    const white = new THREE.Color(0xffffff);
    const members: Annex[] = [];
    this.annexes.forEach((a, k) => {
      moduleColor(a.module, c);
      if (name !== null) {
        if (a.module === name) { c.lerp(white, 0.35); members.push(a); }
        else c.multiplyScalar(0.45);
      }
      mesh.setColorAt(k, c);
    });
    mesh.instanceColor!.needsUpdate = true;
    if (members.length < 2) return;
    // A star from the first member (in path order) to the others, above the annex tops.
    const pos: number[] = [];
    const hub = members[0]!;
    for (const a of members.slice(1)) pos.push(hub.x, hub.h + 0.3, hub.z, a.x, a.h + 0.3, a.z);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    this.linkMaterial.color.copy(moduleColor(name!, c)).lerp(white, 0.5);
    this.links = new THREE.LineSegments(g, this.linkMaterial);
    this.links.name = "T12.moduleLinks";
    this.links.renderOrder = 10;
    this.group.add(this.links);
  }

  get linkCount(): number {
    return this.links ? (this.links.geometry.getAttribute("position").count / 2) : 0;
  }

  clear(): void {
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.dispose(); this.mesh = null; }
    if (this.links) { this.group.remove(this.links); this.links.geometry.dispose(); this.links = null; }
    this.annexes = [];
  }

  dispose(): void {
    this.clear();
    this.geometry.dispose();
    this.material.dispose();
    this.linkMaterial.dispose();
  }
}
