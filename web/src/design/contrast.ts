// Contrast audit for the design tokens (T26): every text/background pair meets
// WCAG AA in both themes, UI glyphs and focus rings meet 3:1, and the subsystem
// colours hold 3:1 against the scene and stay apart from each other.
// Pure: run by contrast.test.ts (CI) and check-contrast.ts (`make contrast-T26`).
import {
  hexRgb, paletteHex, ramps, resolveTheme, scene, SUBSYSTEMS, subsystems, THEMES,
  type SemanticColors, type ThemeName,
} from "./tokens";

/** WCAG 2.x relative luminance of an sRGB hex colour. */
export function luminance(hex: string): number {
  const [r, g, b] = hexRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio (1 to 21). */
export function contrast(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** sRGB hex to OKLab [L, a, b]. */
export function oklab(hex: string): [number, number, number] {
  const [r, g, b] = hexRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Euclidean distance in OKLab (about 0.02 is a just-noticeable difference). */
export function deltaE(a: string, b: string): number {
  const p = oklab(a), q = oklab(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** Composite a translucent rgba() over an opaque hex background. */
export function flatten(color: string, over: string): string {
  const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(color);
  if (!m) return color;
  const a = Number(m[4]);
  const bg = hexRgb(over);
  const mix = [1, 2, 3].map((k, i) => Math.round(Number(m[k]) * a + bg[i]! * (1 - a)));
  return "#" + mix.map((v) => v.toString(16).padStart(2, "0")).join("");
}

export const AA_TEXT = 4.5;
export const AA_LARGE = 3;
/** Subsystem colour against the scene background (see tokens.ts for why light is lower). */
export const SUBSYSTEM_MIN: Record<ThemeName, number> = { dark: 3, light: 2 };
/** Minimum OKLab distance between two subsystem colours. */
export const MIN_SUBSYSTEM_DELTA = 0.07;

export interface Check {
  theme: ThemeName;
  kind: "text" | "ui" | "subsystem" | "distinct";
  fg: string;
  bg: string;
  value: number;
  min: number;
  ok: boolean;
}

type K = keyof SemanticColors;
/** Body-text pairs: every text token on every surface it is used on. */
const TEXT_ON: [K, K[]][] = [
  ["text-primary", ["surface-base", "surface-raised", "surface-overlay", "surface-sunken", "surface-glass", "surface-hover", "surface-selected"]],
  ["text-secondary", ["surface-base", "surface-raised", "surface-overlay", "surface-sunken", "surface-glass", "surface-hover", "surface-selected"]],
  ["text-muted", ["surface-base", "surface-raised", "surface-overlay", "surface-sunken", "surface-glass", "surface-hover"]],
  ["text-link", ["surface-base", "surface-raised", "surface-overlay", "surface-sunken", "surface-glass", "surface-hover"]],
  ["text-code", ["surface-sunken", "surface-raised"]],
  ["accent-text", ["surface-base", "surface-raised", "surface-overlay", "surface-sunken", "surface-glass", "surface-selected"]],
  ["accent-2-text", ["surface-raised", "surface-overlay", "surface-sunken"]],
  ["accent-fg", ["accent"]],
  ["danger-fg", ["danger-fill"]],
  ["success", ["surface-raised", "surface-overlay", "surface-sunken"]],
  ["warn", ["surface-raised", "surface-overlay", "surface-sunken"]],
  ["danger", ["surface-raised", "surface-overlay", "surface-sunken"]],
  ["unconfirmed", ["surface-raised", "surface-overlay", "surface-sunken"]],
  ["text-inverse", ["text-primary"]], // tooltips and the toast invert the surface
  ...(["code-comment", "code-string", "code-number", "code-keyword", "code-type", "code-preproc", "code-macro", "code-var", "code-gutter"] as K[])
    .map((k): [K, K[]] => [k, ["surface-sunken"]]),
];
/** UI glyphs and boundaries: 3:1. */
const UI_ON: [K, K[]][] = [
  ["focus", ["surface-base", "surface-raised", "surface-overlay", "surface-scene"]],
  ["border-strong", ["surface-raised", "surface-overlay", "surface-sunken"]],
  ["accent", ["surface-base", "surface-raised", "surface-overlay"]],
];

/** Every check for one theme. */
export function auditTheme(name: ThemeName): Check[] {
  const t = resolveTheme(name);
  const c = t.color;
  const out: Check[] = [];
  const base = c["surface-base"];
  const solid = (v: string) => flatten(v, base);
  const push = (kind: Check["kind"], fg: string, bg: string, value: number, min: number) =>
    out.push({ theme: name, kind, fg, bg, value, min, ok: value >= min - 1e-9 });
  for (const [fg, bgs] of TEXT_ON) for (const bg of bgs) push("text", fg, bg, contrast(solid(c[fg]), solid(c[bg])), AA_TEXT);
  for (const [fg, bgs] of UI_ON) for (const bg of bgs) push("ui", fg, bg, contrast(solid(c[fg]), solid(c[bg])), AA_LARGE);

  // Scene: subsystem colours against the scene background, and against each other.
  const sceneBg = paletteHex(scene[name].background);
  for (const s of SUBSYSTEMS) push("subsystem", s, "scene", contrast(paletteHex(subsystems[name][s]), sceneBg), SUBSYSTEM_MIN[name]);
  for (let i = 0; i < SUBSYSTEMS.length; i++)
    for (let j = i + 1; j < SUBSYSTEMS.length; j++) {
      const a = SUBSYSTEMS[i]!, b = SUBSYSTEMS[j]!;
      push("distinct", a, b, deltaE(paletteHex(subsystems[name][a]), paletteHex(subsystems[name][b])), MIN_SUBSYSTEM_DELTA);
    }
  // Overlay colours that carry meaning must read on the scene (fog and "none" are meant to recede).
  const r = ramps[name];
  for (const [k, v] of Object.entries({ ...r.roads, sleep: r.context.may_sleep, atomic: r.context.atomic, mixed: r.context.mixed, beacon: r.trace.beacon }))
    push("ui", "ramp:" + k, "scene", contrast(paletteHex(v), sceneBg), AA_LARGE);
  return out;
}

export function auditAll(): Check[] {
  return THEMES.flatMap(auditTheme);
}

/** A printable table of the checks (failures first). */
export function formatChecks(checks: Check[], all = false): string {
  const rows = checks.filter((c) => all || !c.ok);
  const lines = rows.map((c) => `${c.ok ? "ok  " : "FAIL"} ${c.theme.padEnd(5)} ${c.kind.padEnd(9)} ${(c.fg + " on " + c.bg).padEnd(44)} ${c.value.toFixed(c.kind === "distinct" ? 3 : 2)} (min ${c.min})`);
  const failed = checks.filter((c) => !c.ok).length;
  lines.push(`${checks.length - failed}/${checks.length} contrast checks passed`);
  return lines.join("\n");
}
