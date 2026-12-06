// Renders tokens.ts as CSS custom properties (tokens.css). Pure, so a test can
// check the committed tokens.css matches; `make tokens-T26` rewrites the file.
import {
  breakpoints, cssColor, elevation, font, motion, paletteHex, radius, ramps, scene, space,
  SUBSYSTEMS, subsystems, themes, touchTarget, type, weight, z, type ThemeName,
} from "./tokens";

const rem = (px: number) => `${+(px / 16).toFixed(4)}rem`;

/** Aliases kept for the panes written before T26 (T9, T21, T22 read these). */
const LEGACY: Record<string, string> = {
  "--kc-bg": "var(--kc-surface-base)",
  "--kc-panel": "var(--kc-surface-raised)",
  "--kc-panel-2": "var(--kc-surface-hover)",
  "--kc-line": "var(--kc-border-subtle)",
  "--kc-text": "var(--kc-text-primary)",
  "--kc-dim": "var(--kc-text-muted)",
  "--kc-accent": "var(--kc-accent-text)",
  "--kc-link": "var(--kc-text-link)",
  "--kc-mono": "var(--kc-font-mono)",
  "--kc-sans": "var(--kc-font-ui)",
};

function themeVars(name: ThemeName): string[] {
  const t = themes[name];
  const out: string[] = [`color-scheme: ${name};`];
  for (const k of Object.keys(t) as (keyof typeof t)[]) out.push(`--kc-${k}: ${cssColor(t[k])};`);
  for (const [k, v] of Object.entries(elevation[name])) out.push(`--kc-elev-${k}: ${v};`);
  for (const s of SUBSYSTEMS) out.push(`--kc-sub-${s}: ${paletteHex(subsystems[name][s])};`);
  const r = ramps[name];
  r.churn.forEach((c, i) => out.push(`--kc-churn-${i}: ${paletteHex(c)};`));
  for (const [k, v] of Object.entries(r.age)) out.push(`--kc-age-${k}: ${paletteHex(v)};`);
  for (const [k, v] of Object.entries(r.context)) out.push(`--kc-ctx-${k.replace("_", "-")}: ${paletteHex(v)};`);
  out.push(`--kc-fog: ${paletteHex(r.config.fog)};`);
  for (const [k, v] of Object.entries(r.trace)) out.push(`--kc-trace-${k}: ${paletteHex(v)};`);
  for (const [k, v] of Object.entries(r.roads)) out.push(`--kc-road-${k}: ${paletteHex(v)};`);
  for (const [k, v] of Object.entries(r.owners)) out.push(`--kc-owner-${k}: ${paletteHex(v)};`);
  const sc = scene[name];
  out.push(`--kc-scene-bg: ${paletteHex(sc.background)};`, `--kc-scene-label-bg: ${cssColor(sc.labelBg)};`);
  return out;
}

function staticVars(): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(space)) out.push(`--kc-space-${k}: ${v}px;`);
  for (const [k, v] of Object.entries(radius)) out.push(`--kc-radius-${k}: ${v}px;`);
  out.push(`--kc-font-ui: ${font.ui};`, `--kc-font-mono: ${font.mono};`);
  for (const [k, v] of Object.entries(type)) out.push(`--kc-fs-${k}: ${rem(v.size)};`, `--kc-lh-${k}: ${v.line};`);
  for (const [k, v] of Object.entries(weight)) out.push(`--kc-weight-${k}: ${v};`);
  for (const [k, v] of Object.entries(motion.duration)) out.push(`--kc-dur-${k}: ${v}ms;`);
  for (const [k, v] of Object.entries(motion.easing)) out.push(`--kc-ease-${k}: ${v};`);
  for (const [k, v] of Object.entries(z)) out.push(`--kc-z-${k}: ${v};`);
  out.push(`--kc-touch: ${touchTarget}px;`);
  out.push(`/* breakpoints (use in media queries as literals): tablet ${breakpoints.tablet}px, desktop ${breakpoints.desktop}px */`);
  for (const [k, v] of Object.entries(LEGACY)) out.push(`${k}: ${v};`);
  return out;
}

const block = (sel: string, lines: string[], indent = "") =>
  `${indent}${sel} {\n${lines.map((l) => `${indent}  ${l}`).join("\n")}\n${indent}}`;

/** The full tokens.css text. */
export function renderTokensCss(): string {
  const parts = [
    "/* GENERATED from web/src/design/tokens.ts by `make tokens-T26`. Do not edit by hand. */",
    block(":root", staticVars()),
    "/* Dark \"Neon night\" is the default; light follows the device unless the user picked a theme. */",
    block(':root, :root[data-theme="dark"]', themeVars("dark")),
    block(':root[data-theme="light"]', themeVars("light")),
    "@media (prefers-color-scheme: light) {\n" + block(":root:not([data-theme])", themeVars("light"), "  ") + "\n}",
    "@media (prefers-reduced-motion: reduce) {\n" +
      block(":root", Object.keys(motion.duration).map((k) => `--kc-dur-${k}: 0ms;`), "  ") + "\n}",
  ];
  return parts.join("\n\n") + "\n";
}
