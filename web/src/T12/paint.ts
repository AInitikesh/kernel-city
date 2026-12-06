// Building colours for the config overlay: fog for files the config does not
// compile. How colours are set and restored (T4 has no compositing, and T14/T15
// also tint):
//
//  - apply(): reads each building's CURRENT colour (whatever T4 or another
//    overlay left there), and writes a fogged version of it for not_built
//    files only. Every other building is written back unchanged, so tints from
//    overlays that ran earlier survive. For each building it changes, it keeps
//    the colour it found and the colour it wrote.
//  - restore(): for each building it changed, puts back the colour it found,
//    but only if the building still shows the colour T12 wrote. If another
//    overlay has repainted that building since, T12 leaves it alone.
//  - It never calls model.resetColors(), which would wipe other overlays.
//
// A ledger belongs to one CityModel. After setLayout() or a remount T4 builds a
// new model with base colours, so the old ledger is dropped, not restored.

import * as THREE from "three";
import type { ConfigStatus } from "./configIndex";
import { refInt } from "../design/scene";
import { theme } from "../design/theme";

/** The colour fogged buildings are pulled towards: ramps.config.fog of the T26 theme in effect (near the scene background). */
export const FOG_COLOR = 0x2a2f38; // legacy constant (dark); fogged() reads the theme
/** How far towards the fog colour a not_built building goes (0 = unchanged, 1 = all fog). */
export const FOG_MIX = 0.8;

/** The subset of T4's CityModel used here (so tests can use a plain object). */
export interface PaintModel {
  index: { count: number; paths: readonly string[] };
  getColor(i: number, out?: THREE.Color): THREE.Color;
  setColor(i: number, color: THREE.Color): void;
  setColors(fn: (i: number, path: string) => THREE.Color | null | undefined): void;
}

const fog = new THREE.Color(FOG_COLOR);

/** Fogged version of a colour: desaturated, then mixed towards the theme's fog colour. */
export function fogged(src: THREE.Color, out = new THREE.Color(), mix = theme().ramps.config.mix): THREE.Color {
  fog.setHex(refInt(theme().ramps.config.fog));
  const l = 0.2126 * src.r + 0.7152 * src.g + 0.0722 * src.b;
  return out.setRGB(l, l, l).lerp(src, 0.25).lerp(fog, mix);
}

export class ColorLedger {
  /** Building index -> colour found (exact floats) and colour written (hex). */
  private changed = new Map<number, { r: number; g: number; b: number; wrote: number }>();

  constructor(readonly model: PaintModel) {}

  get size(): number {
    return this.changed.size;
  }

  has(i: number): boolean {
    return this.changed.has(i);
  }

  /**
   * Fog every building whose status is not_built. Calls restore() first, so it
   * is safe to call again (e.g. after the status source changes).
   */
  apply(statusOf: (path: string) => ConfigStatus, mix = FOG_MIX): number {
    this.restore();
    const cur = new THREE.Color();
    const out = new THREE.Color();
    const m = this.model;
    m.setColors((i, path) => {
      m.getColor(i, cur);
      if (statusOf(path) !== "not_built") return cur;
      fogged(cur, out, mix);
      const wrote = out.getHex();
      this.changed.set(i, { r: cur.r, g: cur.g, b: cur.b, wrote });
      return out.setHex(wrote); // write exactly the hex we remember, so restore() can compare
    });
    return this.changed.size;
  }

  /** Put back what apply() found, where the building still shows T12's colour. Returns how many were restored. */
  restore(): number {
    const m = this.model;
    const c = new THREE.Color();
    let n = 0;
    for (const [i, f] of this.changed) {
      if (i >= m.index.count) continue;
      if (m.getColor(i, c).getHex() !== f.wrote) continue; // someone else painted it since
      m.setColor(i, c.setRGB(f.r, f.g, f.b));
      n++;
    }
    this.changed.clear();
    return n;
  }
}
