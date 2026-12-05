// Ghost buildings: files that exist at a tag but not in the scene's layout (they
// were deleted before the pin). T4's model has one instance per scene building,
// so these are drawn by T15 in its own translucent InstancedMesh inside
// city.overlays. Ghosts are not pickable and show no names.
import * as THREE from "three";
import { easeInOutCubic } from "./animator";
import type { GhostBox } from "./history";

export const GHOST_COLOR = 0xb0b8c8;

/** A ghost moving between two steps: height h0 at the start, h1 at the end. */
export interface GhostMove { box: GhostBox; h0: number; h1: number }

/** Ghosts at `from` sink, ghosts at `to` rise; ones in both change height. */
export function ghostMoves(from: GhostBox[], to: GhostBox[]): GhostMove[] {
  const a = new Map(from.map((b) => [b.path, b]));
  const b = new Map(to.map((x) => [x.path, x]));
  const out: GhostMove[] = [];
  for (const [p, x] of a) out.push({ box: b.get(p) ?? x, h0: x.height, h1: b.get(p)?.height ?? 0 });
  for (const [p, x] of b) if (!a.has(p)) out.push({ box: x, h0: 0, h1: x.height });
  return out;
}

export class GhostLayer {
  readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh | null = null;
  private geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  private material = new THREE.MeshBasicMaterial({ color: GHOST_COLOR, transparent: true, opacity: 0.28, depthWrite: false });
  private moves: GhostMove[] = [];
  private mat = new THREE.Matrix4();

  constructor() {
    this.group.name = "T15.ghosts";
  }

  /** Ghosts shown at rest (h1 > 0). */
  get count(): number {
    return this.moves.filter((m) => m.h1 > 0).length;
  }

  set(moves: GhostMove[], t = 0): void {
    this.moves = moves;
    if (!this.mesh || this.mesh.instanceMatrix.count < moves.length) {
      if (this.mesh) { this.group.remove(this.mesh); this.mesh.dispose(); this.mesh = null; }
      if (moves.length) {
        this.mesh = new THREE.InstancedMesh(this.geometry, this.material, Math.max(64, moves.length));
        this.mesh.name = "T15.ghostMesh";
        this.mesh.renderOrder = 5;
        this.group.add(this.mesh);
      }
    }
    this.setT(t);
  }

  /** Position in the move, 0..1 (eased). */
  setT(t: number): void {
    const m = this.mesh;
    if (!m) return;
    const e = easeInOutCubic(Math.min(1, Math.max(0, t)));
    this.moves.forEach((g, k) => {
      const h = g.h0 + (g.h1 - g.h0) * e;
      this.mat.makeScale(g.box.w, Math.max(h, 0.001), g.box.d).setPosition(g.box.x, 0, g.box.z);
      m.setMatrixAt(k, this.mat);
    });
    m.count = this.moves.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }

  /** Drop ghosts that have sunk (after a move ends). */
  settle(): void {
    this.set(this.moves.filter((g) => g.h1 > 0).map((g) => ({ box: g.box, h0: g.h1, h1: g.h1 })), 1);
  }

  clear(): void {
    this.set([]);
    if (this.mesh) this.mesh.count = 0;
  }

  dispose(): void {
    this.mesh?.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}
