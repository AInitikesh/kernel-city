// Scene colours for WebGL (T4, T10, T12, T13, T14, T15, T16) and Canvas 2D (T11,
// T13 timeline), read from the tokens of the theme in effect. No three.js here,
// so the 2D map and node tests can use it.
import { theme } from "./theme";
import { hexInt, paletteHex, subsystemOf, type PaletteRef, type ResolvedTheme, type Subsystem } from "./tokens";

export { subsystemOf };
export type { Subsystem };

/** Hex of a palette ref as a number (three.js colour). */
export function refInt(ref: PaletteRef): number {
  return hexInt(paletteHex(ref));
}

/** Subsystem colour (number) for a path in the theme in effect. */
export function subsystemColor(path: string, t: ResolvedTheme = theme()): number {
  return hexInt(t.subsystem[subsystemOf(path)]);
}

/** Subsystem colour (CSS hex) for a path in the theme in effect. */
export function subsystemCss(path: string, t: ResolvedTheme = theme()): string {
  return t.subsystem[subsystemOf(path)];
}

/** The scene colours of the theme in effect, as numbers. */
export function sceneInts(t: ResolvedTheme = theme()) {
  const s = t.scene;
  return {
    background: refInt(s.background),
    plotFrom: refInt(s.plotFrom),
    plotTo: refInt(s.plotTo),
    hover: refInt(s.hover),
    selection: refInt(s.selection),
    district: refInt(s.district),
    sky: refInt(s.sky),
    ground: refInt(s.ground),
    sun: s.sun,
    hemi: s.hemi,
    jitter: s.jitter,
  };
}

/** The scene colours of the theme in effect, as CSS strings (Canvas 2D). */
export function sceneCss(t: ResolvedTheme = theme()) {
  const s = t.scene;
  return {
    background: paletteHex(s.background),
    plotFrom: paletteHex(s.plotFrom),
    plotTo: paletteHex(s.plotTo),
    hover: paletteHex(s.hover),
    selection: paletteHex(s.selection),
    district: paletteHex(s.district),
    label: paletteHex(s.label),
    labelStrong: paletteHex(s.labelStrong),
    labelBg: typeof s.labelBg === "string" ? paletteHex(s.labelBg) : t.color["surface-glass"],
  };
}

/** Linear blend of two hex numbers (t in 0..1). */
export function mixInt(a: number, b: number, t: number): number {
  const ch = (x: number, s: number) => (x >> s) & 255;
  const m = (s: number) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t);
  return (m(16) << 16) | (m(8) << 8) | m(0);
}

export function intCss(n: number): string {
  return "#" + n.toString(16).padStart(6, "0");
}
