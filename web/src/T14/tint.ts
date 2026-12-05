// Set-and-restore building tints on a T4 CityModel, without clobbering other overlays.
//
// Protocol (documented in docs/handoff/T14.md):
//  apply(): for every building, remember the colour it has *now* (prev) and the
//           colour T14 writes (mine). Buildings fn() returns null for are left as
//           they are (not reset to T4's base colour, unlike setColors' null).
//  restore(): put prev back only where the building still shows `mine`. If another
//           overlay (T12 fog, T15 churn) recoloured it after T14, its colour stays.
// Whoever applies last is on top; turning an overlay off uncovers what was under it,
// as long as overlays are turned off in reverse order. Out of order, the other
// overlay's colour is kept and T14's prev is dropped for that building.
import * as THREE from "three";

/** The part of T4's CityModel this needs (kept small so tests can fake it). */
export interface Colorable {
  index: { count: number; paths: readonly string[] };
  getColor(i: number, out?: THREE.Color): THREE.Color;
  setColors(fn: (i: number, path: string) => THREE.ColorRepresentation | null | undefined): void;
}

export class TintSession {
  private prev: Float32Array | null = null;
  private mine: Float32Array | null = null;
  private model: Colorable | null = null;

  get active(): boolean {
    return this.model !== null;
  }

  /** Tint model with fn. Restores any earlier session on another model first. */
  apply(model: Colorable, fn: (i: number, path: string) => number | null): void {
    if (this.model && this.model !== model) this.drop();
    else if (this.model === model) this.restore();
    const n = model.index.count;
    const prev = new Float32Array(n * 3);
    const mine = new Float32Array(n * 3).fill(-1);
    const c = new THREE.Color();
    const out = new Array<number | null>(n);
    for (let i = 0; i < n; i++) {
      model.getColor(i, c);
      prev[i * 3] = c.r; prev[i * 3 + 1] = c.g; prev[i * 3 + 2] = c.b;
      const v = fn(i, model.index.paths[i]!);
      out[i] = v;
      if (v !== null) {
        c.setHex(v);
        mine[i * 3] = c.r; mine[i * 3 + 1] = c.g; mine[i * 3 + 2] = c.b;
      }
    }
    const keep = new THREE.Color();
    model.setColors((i) => {
      const v = out[i];
      if (v !== null && v !== undefined) return v;
      return keep.setRGB(prev[i * 3]!, prev[i * 3 + 1]!, prev[i * 3 + 2]!); // setColors copies it
    });
    this.model = model; this.prev = prev; this.mine = mine;
  }

  /** Undo this session's tint where it is still showing. Returns how many buildings were restored. */
  restore(): number {
    const { model, prev, mine } = this;
    this.drop();
    if (!model || !prev || !mine) return 0;
    const c = new THREE.Color();
    const eps = 1e-4;
    const back = new Uint8Array(model.index.count);
    let restored = 0;
    for (let i = 0; i < model.index.count; i++) {
      if (mine[i * 3]! < 0) continue;
      model.getColor(i, c);
      if (Math.abs(c.r - mine[i * 3]!) < eps && Math.abs(c.g - mine[i * 3 + 1]!) < eps && Math.abs(c.b - mine[i * 3 + 2]!) < eps) {
        back[i] = 1; restored++;
      }
    }
    const tmp = new THREE.Color();
    model.setColors((i) => {
      if (back[i]) return tmp.setRGB(prev[i * 3]!, prev[i * 3 + 1]!, prev[i * 3 + 2]!); // setColors copies it
      model.getColor(i, c);
      return c;
    });
    return restored;
  }

  /** Forget the session without touching colours (the model was replaced). */
  drop(): void {
    this.model = null; this.prev = null; this.mine = null;
  }
}
