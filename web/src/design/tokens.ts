// Kernel City design tokens (T26): the single source of truth for colour, type,
// spacing, radius, elevation, motion, z-index and breakpoints.
//
//   palette        base hues (shared by both themes)
//   themes         dark "Neon night" and light "Bright daylight": the same semantic
//                  names, each mapped onto a palette entry (or a palette entry + alpha)
//   subsystems     one colour per top-level kernel area, tuned per theme; the 3D city,
//                  the 2D map, roads and every legend read it, so a colour means the
//                  same subsystem everywhere
//   ramps          overlay colours per theme (churn, context, config fog, trace, roads)
//
// tokens.css is generated from this file (`make tokens-T26`) and a test keeps the
// two in sync. Never hand-edit tokens.css.

/* ------------------------------------------------------------------ palette */

/**
 * Base hues. Each hue has steps 200 (lightest) to 800 (darkest), made in OKLCH at
 * fixed lightness (200: L .92, 300: .86, 400: .79, 500: .70, 600: .60, 700: .50,
 * 800: .40) so the same step has about the same lightness across hues.
 * Neutrals: navy (cool, dark theme), sand (warm, light theme), ink (light-theme text).
 */
export const palette = {
  pink: { 200: "#ffd8e9", 300: "#febad9", 400: "#ff92c7", 500: "#f164af", 600: "#cd4290", 700: "#a42c71", 800: "#7a1b52" },
  magenta: { 200: "#fdd5ff", 300: "#fbb4ff", 400: "#f091f6", 500: "#d76ede", 600: "#b64ebd", 700: "#913797", 800: "#6b2470" },
  violet: { 200: "#e9dffe", 300: "#d9c6fe", 400: "#c7a8fe", 500: "#b17ffe", 600: "#935edf", 700: "#7444b4", 800: "#552f86" },
  indigo: { 200: "#dee3fe", 300: "#c6cdfe", 400: "#aab4fe", 500: "#8992fe", 600: "#6a6dee", 700: "#5152c1", 800: "#3a3990" },
  blue: { 200: "#d5e6ff", 300: "#b6d3fe", 400: "#90bcfe", 500: "#5c9eff", 600: "#297cef", 700: "#145ec1", 800: "#084491" },
  sky: { 200: "#cce9fe", 300: "#a1d9ff", 400: "#69c5fe", 500: "#08aaf2", 600: "#058ac5", 700: "#036b9a", 800: "#014d71" },
  cyan: { 200: "#b6f0ff", 300: "#6ee4ff", 400: "#10d0f1", 500: "#0eb1cd", 600: "#0090a8", 700: "#016f82", 800: "#02515f" },
  teal: { 200: "#a5f6f0", 300: "#34eee5", 400: "#05d6ce", 500: "#08b6af", 600: "#0a938e", 700: "#02736e", 800: "#035350" },
  mint: { 200: "#b2f6d7", 300: "#68eeba", 400: "#01dba0", 500: "#08ba87", 600: "#01976d", 700: "#047554", 800: "#00563c" },
  green: { 200: "#c1f4c7", 300: "#8dea9c", 400: "#61d779", 500: "#27bd53", 600: "#069a3e", 700: "#02782e", 800: "#035720" },
  lime: { 200: "#d5efb6", 300: "#b6e27b", 400: "#9bce49", 500: "#7db205", 600: "#659003", 700: "#4d7002", 800: "#375101" },
  yellow: { 200: "#efe7a9", 300: "#e3d45d", 400: "#d0bd0a", 500: "#b1a103", 600: "#8f8207", 700: "#6f6502", 800: "#514903" },
  amber: { 200: "#ffe0b0", 300: "#fec66b", 400: "#f3ab05", 500: "#cf910a", 600: "#a87504", 700: "#835a01", 800: "#604102" },
  orange: { 200: "#feddc6", 300: "#fec396", 400: "#ffa154", 500: "#e87f07", 600: "#bd6706", 700: "#944f04", 800: "#6c3803" },
  coral: { 200: "#fedcd3", 300: "#fec0b0", 400: "#fe9d85", 500: "#fd6844", 600: "#da4620", 700: "#af2f09", 800: "#821e00" },
  red: { 200: "#ffdbd9", 300: "#febebb", 400: "#fe9b98", 500: "#ff6367", 600: "#da4149", 700: "#af2934", 800: "#831922" },
  navy: {
    50: "#f3f5fc", 100: "#e3e7f6", 200: "#c9d0e9", 300: "#a6b0d2", 400: "#828db5", 500: "#5d6995", 600: "#3f4a76",
    700: "#28325c", 750: "#1f284e", 800: "#171e40", 850: "#0f1533", 900: "#080d25", 950: "#040617",
  },
  sand: {
    50: "#fcfaf6", 100: "#f8f3eb", 200: "#f0e8dc", 300: "#e0d6c6", 400: "#c1b6a4", 500: "#998e7b", 600: "#756a58",
    700: "#554c3c", 800: "#3a3224", 900: "#201a10",
  },
  ink: { 600: "#68657f", 700: "#4c4a62", 800: "#2d2b3e", 900: "#161423" },
  white: { 0: "#ffffff" },
  black: { 0: "#000000" },
} as const;

export type Hue = keyof typeof palette;
/** A palette reference: "navy.900", "pink.400", "white.0". */
export type PaletteRef = { [H in Hue]: `${H}.${keyof (typeof palette)[H] & (string | number)}` }[Hue];
/** A palette reference with an alpha, for scrims and glass surfaces. */
export type ColorValue = PaletteRef | { ref: PaletteRef; alpha: number };

/** Hex of a palette reference. */
export function paletteHex(ref: PaletteRef): string {
  const [h, s] = ref.split(".") as [Hue, string];
  const v = (palette[h] as Record<string, string>)[s];
  if (!v) throw new Error("unknown palette ref " + ref);
  return v;
}

/** CSS colour of a token value: hex, or rgba() when it has an alpha. */
export function cssColor(v: ColorValue): string {
  if (typeof v === "string") return paletteHex(v);
  const [r, g, b] = hexRgb(paletteHex(v.ref));
  return `rgba(${r}, ${g}, ${b}, ${v.alpha})`;
}

export function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hexInt(hex: string): number {
  return parseInt(hex.slice(1), 16);
}

/* ------------------------------------------------------------ scales */

/** Spacing scale, px. */
export const space = { 0: 0, 1: 2, 2: 4, 3: 6, 4: 8, 5: 12, 6: 16, 7: 20, 8: 24, 9: 32, 10: 40, 11: 48 } as const;
/** Corner radius scale, px. */
export const radius = { xs: 4, sm: 6, md: 10, lg: 14, xl: 20, pill: 999 } as const;

/** System font stacks only: nothing is downloaded. */
export const font = {
  ui: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", "Noto Sans", Ubuntu, Cantarell, sans-serif',
  mono: 'ui-monospace, "SF Mono", SFMono-Regular, "Cascadia Mono", "Roboto Mono", Menlo, Consolas, "Liberation Mono", monospace',
} as const;

/** Type scale: size px / line height (unitless). Sizes are in rem in CSS, so text follows browser zoom. */
export const type = {
  xs: { size: 11, line: 1.4 },
  sm: { size: 12, line: 1.45 },
  md: { size: 13, line: 1.5 },
  lg: { size: 15, line: 1.45 },
  xl: { size: 18, line: 1.35 },
  xxl: { size: 24, line: 1.25 },
} as const;
export const weight = { regular: 400, medium: 500, semibold: 600, bold: 700 } as const;

/** Motion. `prefers-reduced-motion: reduce` sets every duration to 0 in tokens.css. */
export const motion = {
  duration: { instant: 80, fast: 140, base: 220, slow: 360 },
  easing: {
    standard: "cubic-bezier(0.2, 0, 0, 1)",
    out: "cubic-bezier(0, 0, 0.2, 1)",
    in: "cubic-bezier(0.4, 0, 1, 1)",
    spring: "cubic-bezier(0.34, 1.4, 0.64, 1)",
  },
} as const;

/** Stacking layers. */
export const z = { scene: 0, overlay: 3, chrome: 10, bar: 15, sheet: 20, popover: 30, modal: 40, toast: 50, boot: 60 } as const;

/** Breakpoints (min widths, px): phone < 640 <= tablet < 1024 <= desktop. */
export const breakpoints = { tablet: 640, desktop: 1024 } as const;
export type LayoutName = "phone" | "tablet" | "desktop";
export function layoutFor(width: number): LayoutName {
  return width < breakpoints.tablet ? "phone" : width < breakpoints.desktop ? "tablet" : "desktop";
}

/** Minimum touch target, px (WCAG 2.5.5). */
export const touchTarget = 44;

/* ------------------------------------------------------------ themes */

export type ThemeName = "dark" | "light";
export const THEMES: readonly ThemeName[] = ["dark", "light"];

/** Semantic colour names. Both themes define every one. */
export interface SemanticColors {
  "surface-base": ColorValue;     // app background
  "surface-scene": ColorValue;    // 3D/2D scene background
  "surface-raised": ColorValue;   // panels, cards, bars
  "surface-overlay": ColorValue;  // dialogs, popovers, the sheet
  "surface-sunken": ColorValue;   // inputs, code
  "surface-glass": ColorValue;    // translucent chrome over the scene
  "surface-hover": ColorValue;
  "surface-selected": ColorValue;
  "text-primary": ColorValue;
  "text-secondary": ColorValue;
  "text-muted": ColorValue;
  "text-inverse": ColorValue;
  "text-link": ColorValue;
  "text-code": ColorValue;
  "border-subtle": ColorValue;
  "border-strong": ColorValue;
  "focus": ColorValue;
  "accent": ColorValue;           // primary brand colour (filled controls)
  "accent-fg": ColorValue;        // text and icons on accent
  "accent-soft": ColorValue;      // tinted backgrounds
  "accent-text": ColorValue;      // accent used as text on surfaces
  "accent-2": ColorValue;         // secondary brand colour
  "accent-2-text": ColorValue;
  "success": ColorValue;
  "warn": ColorValue;
  "danger": ColorValue;
  "danger-fg": ColorValue;        // text on a danger fill
  "danger-fill": ColorValue;
  "unconfirmed": ColorValue;      // dashed, unconfirmed edges (text and outline)
  "scrim": ColorValue;
  "shadow": ColorValue;
  "glow": ColorValue;             // dark: neon glow; light: soft warm shadow tint
  // Source highlighting (T9), on surface-sunken.
  "code-comment": ColorValue;
  "code-string": ColorValue;
  "code-number": ColorValue;
  "code-keyword": ColorValue;
  "code-type": ColorValue;
  "code-preproc": ColorValue;
  "code-macro": ColorValue;
  "code-var": ColorValue;
  "code-gutter": ColorValue;
}

export const themes: Record<ThemeName, SemanticColors> = {
  dark: {
    "surface-base": "navy.950",
    "surface-scene": "navy.950",
    "surface-raised": "navy.900",
    "surface-overlay": "navy.850",
    "surface-sunken": "navy.950",
    "surface-glass": { ref: "navy.900", alpha: 0.86 },
    "surface-hover": "navy.800",
    "surface-selected": "navy.750",
    "text-primary": "navy.50",
    "text-secondary": "navy.200",
    "text-muted": "navy.300",
    "text-inverse": "navy.950",
    "text-link": "cyan.300",
    "text-code": "navy.100",
    "border-subtle": "navy.750",
    "border-strong": "navy.500",
    "focus": "yellow.300",
    "accent": "cyan.400",
    "accent-fg": "navy.950",
    "accent-soft": { ref: "cyan.400", alpha: 0.16 },
    "accent-text": "cyan.300",
    "accent-2": "pink.500",
    "accent-2-text": "pink.400",
    "success": "mint.400",
    "warn": "amber.300",
    "danger": "red.400",
    "danger-fg": "white.0",
    "danger-fill": "red.700",
    "unconfirmed": "violet.400",
    "scrim": { ref: "navy.950", alpha: 0.62 },
    "shadow": { ref: "black.0", alpha: 0.55 },
    "glow": { ref: "cyan.400", alpha: 0.35 },
    "code-comment": "navy.300",
    "code-string": "sky.300",
    "code-number": "amber.300",
    "code-keyword": "pink.400",
    "code-type": "orange.400",
    "code-preproc": "violet.400",
    "code-macro": "mint.400",
    "code-var": "blue.400",
    "code-gutter": "navy.400",
  },
  light: {
    "surface-base": "sand.100",
    "surface-scene": "sand.100",
    "surface-raised": "white.0",
    "surface-overlay": "white.0",
    "surface-sunken": "sand.200",
    "surface-glass": { ref: "white.0", alpha: 0.9 },
    "surface-hover": "sand.200",
    "surface-selected": "violet.200",
    "text-primary": "ink.900",
    "text-secondary": "ink.700",
    "text-muted": "ink.600",
    "text-inverse": "white.0",
    "text-link": "violet.700",
    "text-code": "ink.800",
    "border-subtle": "sand.300",
    "border-strong": "sand.600",
    "focus": "orange.600",
    "accent": "violet.700",
    "accent-fg": "white.0",
    "accent-soft": { ref: "violet.600", alpha: 0.12 },
    "accent-text": "violet.700",
    "accent-2": "pink.600",
    "accent-2-text": "pink.700",
    "success": "mint.700",
    "warn": "amber.700",
    "danger": "red.700",
    "danger-fg": "white.0",
    "danger-fill": "red.700",
    "unconfirmed": "violet.700",
    "scrim": { ref: "sand.900", alpha: 0.32 },
    "shadow": { ref: "sand.900", alpha: 0.14 },
    "glow": { ref: "orange.400", alpha: 0.18 },
    "code-comment": "ink.600",
    "code-string": "sky.800",
    "code-number": "amber.800",
    "code-keyword": "pink.700",
    "code-type": "orange.800",
    "code-preproc": "violet.700",
    "code-macro": "green.800",
    "code-var": "blue.800",
    "code-gutter": "ink.600",
  },
};

/** Elevation per theme (box-shadow). Dark adds a faint neon rim; light uses soft warm shadows. */
export const elevation: Record<ThemeName, Record<"0" | "1" | "2" | "3", string>> = {
  dark: {
    0: "none",
    1: "0 1px 2px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(110, 228, 255, 0.06)",
    2: "0 6px 18px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(110, 228, 255, 0.08)",
    3: "0 18px 48px rgba(0, 0, 0, 0.6), 0 0 24px rgba(16, 208, 241, 0.12)",
  },
  light: {
    0: "none",
    1: "0 1px 2px rgba(32, 26, 16, 0.08), 0 1px 1px rgba(32, 26, 16, 0.04)",
    2: "0 6px 16px rgba(32, 26, 16, 0.10), 0 2px 4px rgba(32, 26, 16, 0.06)",
    3: "0 18px 44px rgba(32, 26, 16, 0.16), 0 4px 10px rgba(32, 26, 16, 0.08)",
  },
};

/* ------------------------------------------------------- subsystem palette */

/** Top-level kernel areas with their own colour; every other top-level path is "other". */
export const SUBSYSTEMS = [
  "mm", "fs", "net", "drivers", "arch", "kernel", "block", "sound", "security", "include", "tools", "Documentation", "other",
] as const;
export type Subsystem = (typeof SUBSYSTEMS)[number];

/**
 * One colour per subsystem and theme. Dark: light, saturated steps that glow on
 * navy (at least 3:1 against the scene). Light: mid steps, bright enough to stay
 * colourful once three.js shades the blocks (at least 2:1 against the off-white;
 * the shaded sides add contrast, and colour is never the only cue: names are in
 * the inspector, legends and boards). Checked by contrast.ts, with pairwise distance.
 */
export const subsystems: Record<ThemeName, Record<Subsystem, PaletteRef>> = {
  dark: {
    mm: "pink.400",
    fs: "sky.400",
    net: "mint.400",
    drivers: "indigo.500",
    arch: "amber.400",
    kernel: "coral.500",
    block: "teal.300",
    sound: "lime.400",
    security: "red.600",
    include: "violet.300",
    tools: "yellow.200",
    Documentation: "blue.200",
    other: "navy.400",
  },
  light: {
    mm: "pink.500",
    fs: "sky.600",
    net: "mint.600",
    drivers: "indigo.500",
    arch: "orange.500",
    kernel: "coral.500",
    block: "teal.500",
    sound: "lime.500",
    security: "red.700",
    include: "violet.600",
    tools: "yellow.500",
    Documentation: "blue.700",
    other: "sand.500",
  },
};

/** Subsystem of a path: its first component if it is one of SUBSYSTEMS, else "other". */
export function subsystemOf(path: string): Subsystem {
  const slash = path.indexOf("/");
  const top = slash < 0 ? path : path.slice(0, slash);
  return (SUBSYSTEMS as readonly string[]).includes(top) && top !== "other" ? (top as Subsystem) : "other";
}

/* ------------------------------------------------------------ overlay ramps */

export interface Ramps {
  /** T15 commits per file, 8 sequential bins (0, 1, 2-3, ... 64+): low blends into the scene. */
  churn: readonly PaletteRef[];
  /** T15 age mode. */
  age: { before: PaletteRef; unknown: PaletteRef; newHere: PaletteRef; rampFrom: PaletteRef; rampTo: PaletteRef };
  /** T14 context. Shape cue: the legend names each class; atomic/sleep are a diverging pair. */
  context: { may_sleep: PaletteRef; atomic: PaletteRef; mixed: PaletteRef; locks: PaletteRef; none: PaletteRef };
  /** T12 config fog: not-built files are pulled towards `fog` by `mix`. */
  config: { fog: PaletteRef; mix: number };
  /** T13 trace replay. */
  trace: { past: PaletteRef; current: PaletteRef; beacon: PaletteRef; cursor: PaletteRef; laneFrom: PaletteRef; laneTo: PaletteRef };
  /** T10 roads (and T11 graph edges): calls out of the focus side, calls into it. */
  roads: { out: PaletteRef; in: PaletteRef };
  /** T16 owner boards. */
  owners: { section: PaletteRef; summary: PaletteRef };
}

export const ramps: Record<ThemeName, Ramps> = {
  dark: {
    churn: ["navy.750", "indigo.700", "blue.700", "cyan.600", "teal.400", "lime.400", "yellow.300", "coral.500"],
    age: { before: "navy.600", unknown: "magenta.400", newHere: "white.0", rampFrom: "blue.700", rampTo: "cyan.300" },
    context: { may_sleep: "blue.500", atomic: "coral.500", mixed: "magenta.400", locks: "amber.400", none: "navy.750" },
    config: { fog: "navy.850", mix: 0.8 },
    trace: { past: "orange.400", current: "cyan.300", beacon: "yellow.300", cursor: "red.500", laneFrom: "violet.600", laneTo: "cyan.500" },
    roads: { out: "orange.400", in: "cyan.300" },
    owners: { section: "sky.400", summary: "amber.400" },
  },
  light: {
    churn: ["sand.300", "blue.200", "blue.400", "sky.600", "teal.600", "lime.600", "amber.500", "coral.600"],
    age: { before: "sand.400", unknown: "magenta.600", newHere: "ink.900", rampFrom: "blue.300", rampTo: "blue.800" },
    context: { may_sleep: "blue.600", atomic: "coral.600", mixed: "magenta.600", locks: "amber.500", none: "sand.300" },
    config: { fog: "sand.200", mix: 0.8 },
    trace: { past: "orange.600", current: "sky.700", beacon: "magenta.600", cursor: "red.600", laneFrom: "violet.300", laneTo: "sky.400" },
    roads: { out: "orange.600", in: "sky.700" },
    owners: { section: "sky.700", summary: "amber.700" },
  },
};

/* ------------------------------------------------------------ scene colours */

/** Colours the WebGL and canvas scenes use beyond the subsystem palette. */
export interface SceneColors {
  background: PaletteRef;
  /** District plot at depth 0 and at the deepest level drawn (lerped by depth). */
  plotFrom: PaletteRef;
  plotTo: PaletteRef;
  hover: PaletteRef;
  selection: PaletteRef;
  district: PaletteRef;
  label: PaletteRef;
  labelStrong: PaletteRef;
  labelBg: ColorValue;
  /** Hemisphere sky/ground and sun intensity. */
  sky: PaletteRef;
  ground: PaletteRef;
  sun: number;
  hemi: number;
  /** District lightness jitter amplitude (HSL). */
  jitter: number;
}

export const scene: Record<ThemeName, SceneColors> = {
  dark: {
    background: "navy.950",
    plotFrom: "navy.850",
    plotTo: "navy.700",
    hover: "yellow.300",
    selection: "white.0",
    district: "yellow.300",
    label: "navy.100",
    labelStrong: "yellow.300",
    labelBg: { ref: "navy.950", alpha: 0.72 },
    sky: "navy.100",
    ground: "navy.800",
    sun: 1.7,
    hemi: 1.6,
    jitter: 0.06,
  },
  light: {
    background: "sand.100",
    plotFrom: "sand.300",
    plotTo: "sand.200",
    hover: "orange.500",
    selection: "ink.900",
    district: "orange.600",
    label: "ink.800",
    labelStrong: "violet.700",
    labelBg: { ref: "white.0", alpha: 0.82 },
    sky: "white.0",
    ground: "sand.400",
    sun: 1.5,
    hemi: 1.9,
    jitter: 0.06,
  },
};

/** Everything a consumer needs for one theme, resolved to hex. */
export interface ResolvedTheme {
  name: ThemeName;
  color: Record<keyof SemanticColors, string>;
  subsystem: Record<Subsystem, string>;
  ramps: Ramps;
  scene: SceneColors;
}

export function resolveTheme(name: ThemeName): ResolvedTheme {
  const t = themes[name];
  const color = {} as Record<keyof SemanticColors, string>;
  for (const k of Object.keys(t) as (keyof SemanticColors)[]) color[k] = cssColor(t[k]);
  const subsystem = {} as Record<Subsystem, string>;
  for (const s of SUBSYSTEMS) subsystem[s] = paletteHex(subsystems[name][s]);
  return { name, color, subsystem, ramps: ramps[name], scene: scene[name] };
}
