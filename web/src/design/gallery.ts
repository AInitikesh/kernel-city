// T26 design gallery (web/design.html): every token and component, in the current
// theme, with the same toggle as the app. Pure presentation; no kernel data.
import logoSvg from "./brand/logo.svg?raw";
import { ICON_NAMES, iconSvg } from "./icons";
import { BottomSheet } from "./sheet";
import { initTheme, onThemeChange, theme, toggleTheme } from "./theme";
import { motion, palette, radius, space, SUBSYSTEMS, type as typeScale, z } from "./tokens";

initTheme();
const root = document.getElementById("gallery")!;

const css = `
body { margin: 0; background: var(--kc-surface-base); color: var(--kc-text-primary); font-family: var(--kc-font-ui); }
.g-wrap { max-width: 1120px; margin: 0 auto; padding: var(--kc-space-8) var(--kc-space-7) 120px;
  padding-left: max(var(--kc-space-7), env(safe-area-inset-left)); padding-right: max(var(--kc-space-7), env(safe-area-inset-right)); }
.g-head { display: flex; align-items: center; gap: var(--kc-space-5); flex-wrap: wrap; margin-bottom: var(--kc-space-8); }
.g-head svg.g-logo { width: 48px; height: 48px; }
.g-head h1 { font-size: var(--kc-fs-xl); margin: 0; flex: 1; }
h2 { font-size: var(--kc-fs-lg); margin: var(--kc-space-10) 0 var(--kc-space-5); }
h3 { font-size: var(--kc-fs-md); margin: var(--kc-space-7) 0 var(--kc-space-4); color: var(--kc-text-secondary); }
.g-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--kc-space-5); }
.g-sw { border-radius: var(--kc-radius-md); overflow: hidden; border: 1px solid var(--kc-border-subtle); background: var(--kc-surface-raised); }
.g-sw > div:first-child { height: 52px; }
.g-sw > div:last-child { padding: var(--kc-space-3) var(--kc-space-4); font: var(--kc-fs-xs)/1.4 var(--kc-font-mono); color: var(--kc-text-secondary); overflow-wrap: anywhere; }
.g-sw b { color: var(--kc-text-primary); font-family: var(--kc-font-ui); font-size: var(--kc-fs-sm); display: block; }
.g-ramp { display: flex; gap: 2px; margin: var(--kc-space-2) 0 var(--kc-space-5); flex-wrap: wrap; }
.g-ramp span { flex: 1 1 36px; min-width: 36px; height: 30px; border-radius: var(--kc-radius-xs); }
.g-hues { display: grid; grid-template-columns: 90px repeat(7, 1fr); gap: 2px; font: var(--kc-fs-xs) var(--kc-font-mono); color: var(--kc-text-muted); align-items: center; }
.g-hues span { height: 26px; border-radius: 3px; }
.g-row { display: flex; flex-wrap: wrap; gap: var(--kc-space-4); align-items: center; margin: var(--kc-space-4) 0; }
.g-scale { display: flex; align-items: flex-end; gap: var(--kc-space-5); flex-wrap: wrap; font: var(--kc-fs-xs) var(--kc-font-mono); color: var(--kc-text-muted); }
.g-scale div { text-align: center; }
.g-scale i { display: block; background: var(--kc-accent); margin: 0 auto var(--kc-space-2); }
.g-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: var(--kc-space-6); }
.g-demo-dialog { position: static; animation: none; }
.g-toast { position: static; transform: none; animation: none; display: inline-block; }
.g-sheet { position: fixed; }
code { font-family: var(--kc-font-mono); font-size: 0.92em; }
`;

function h(html: string): string { return html; }
function sw(name: string, value: string, note = ""): string {
  return `<div class="g-sw"><div style="background:${value}"></div><div><b>${name}</b>${value}${note ? "<br>" + note : ""}</div></div>`;
}

function render(): void {
  const t = theme();
  const hex = (r: string) => {
    const [hue, step] = r.split(".") as [keyof typeof palette, string];
    return (palette[hue] as Record<string, string>)[step] ?? r;
  };
  const semantic = Object.entries(t.color).map(([k, v]) => sw(k, v, `var(--kc-${k})`)).join("");
  const subs = SUBSYSTEMS.map((s) => sw(s, t.subsystem[s], `var(--kc-sub-${s})`)).join("");
  const hues = Object.entries(palette).map(([name, steps]) =>
    `<span>${name}</span>` + [...Object.values(steps).slice(0, 7), ...Array(Math.max(0, 7 - Object.values(steps).length)).fill("")].map((v) => (v ? `<span title="${name} ${v}" style="background:${v}"></span>` : "<span></span>")).join(""),
  ).join("");
  const R = t.ramps;
  const ramp = (label: string, refs: readonly string[]) =>
    `<h3>${label}</h3><div class="g-ramp">${refs.map((r) => `<span title="${r}" style="background:${hex(r)}"></span>`).join("")}</div>`;

  root.innerHTML = h(`
<style>${css}</style>
<div class="g-wrap">
  <header class="g-head">
    ${logoSvg.replace("<svg", '<svg class="g-logo" aria-hidden="true"')}
    <h1>Kernel City design system <span class="ds-badge ds-badge--accent">${t.name}</span></h1>
    <button class="ds-btn ds-btn--outline" id="g-theme" aria-label="Switch theme">${iconSvg(t.name === "dark" ? "sun" : "moon", 18)}<span>${t.name === "dark" ? "Bright daylight" : "Neon night"}</span></button>
    <a class="ds-btn" href="./">${iconSvg("city", 18)}<span>Open the app</span></a>
  </header>
  <p class="ds-muted">Tokens live in <code>web/src/design/tokens.ts</code>; <code>tokens.css</code> is generated from it. Every component below is styled only with <code>var(--kc-*)</code>. Notes: <code>docs/design-system.md</code>.</p>

  <h2>Semantic colours</h2>
  <div class="g-grid">${semantic}</div>

  <h2>Subsystem palette</h2>
  <p class="ds-muted">Used by the city (T4), roads (T10), the 2D views (T11) and every legend. Each colour is paired with its name or path in the UI, never shown alone.</p>
  <div class="g-grid">${subs}</div>

  <h2>Overlay ramps</h2>
  ${ramp("Churn: commits per file (T15)", R.churn)}
  ${ramp("Age: before, unknown, new here, oldest to newest (T15)", [R.age.before, R.age.unknown, R.age.newHere, R.age.rampFrom, R.age.rampTo])}
  ${ramp("Context: may sleep, atomic, mixed, locks, none (T14)", [R.context.may_sleep, R.context.atomic, R.context.mixed, R.context.locks, R.context.none])}
  ${ramp("Trace: past, current, beacon, cursor, lane (T13)", [R.trace.past, R.trace.current, R.trace.beacon, R.trace.cursor, R.trace.laneFrom, R.trace.laneTo])}
  ${ramp("Roads: calls out, calls in (T10); config fog (T12); owner boards (T16)", [R.roads.out, R.roads.in, R.config.fog, R.owners.section, R.owners.summary])}

  <h2>Base palette</h2>
  <div class="g-hues">${hues}</div>

  <h2>Scales</h2>
  <h3>Spacing (px)</h3>
  <div class="g-scale">${Object.entries(space).map(([k, v]) => `<div><i style="width:${v}px;height:${v}px"></i>${k}: ${v}</div>`).join("")}</div>
  <h3>Radius</h3>
  <div class="g-scale">${Object.entries(radius).map(([k, v]) => `<div><i style="width:44px;height:44px;border-radius:${Math.min(v, 22)}px"></i>${k}</div>`).join("")}</div>
  <h3>Type</h3>
  ${Object.entries(typeScale).map(([k, v]) => `<div style="font-size:${(v as { size: number }).size}px;margin:4px 0">${k} ${(v as { size: number }).size}px: The quick kernel jumps over the lazy scheduler</div>`).join("")}
  <h3>Elevation</h3>
  <div class="g-row">${[0, 1, 2, 3].map((n) => `<div class="ds-card" style="box-shadow:var(--kc-elev-${n});padding:20px 28px">elev-${n}</div>`).join("")}</div>
  <h3>Motion and layers</h3>
  <p class="ds-muted ds-mono">${Object.entries(motion).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(" · ")}</p>
  <p class="ds-muted ds-mono">z: ${Object.entries(z).map(([k, v]) => `${k} ${v}`).join(" · ")}</p>

  <h2>Icons</h2>
  <div class="g-row">${ICON_NAMES.map((n) => `<span class="ds-icon-btn" role="img" aria-label="${n}" data-tip="${n}">${iconSvg(n, 20)}</span>`).join("")}</div>

  <h2>Components</h2>
  <div class="g-cols">
    <div>
      <h3>Buttons (default, primary, outline, disabled)</h3>
      <div class="g-row">
        <button class="ds-btn">Default</button>
        <button class="ds-btn ds-btn--primary">Primary</button>
        <button class="ds-btn ds-btn--outline">Outline</button>
        <button class="ds-btn" disabled>Disabled</button>
        <button class="ds-btn ds-btn--sm">Small</button>
      </div>
      <h3>Icon buttons and keys</h3>
      <div class="g-row">
        <button class="ds-icon-btn" aria-label="Search" data-tip="Search">${iconSvg("search")}</button>
        <button class="ds-icon-btn" aria-label="Layers" aria-pressed="true" data-tip="Pressed">${iconSvg("layers")}</button>
        <button class="ds-icon-btn" aria-label="Disabled" disabled>${iconSvg("close")}</button>
        <span class="ds-kbd">Ctrl</span><span class="ds-kbd">K</span>
      </div>
      <h3>Segmented control</h3>
      <div class="ds-seg" role="tablist">
        <button class="ds-seg__item" role="tab" aria-selected="true">${iconSvg("city", 16)} City</button>
        <button class="ds-seg__item" role="tab" aria-selected="false">${iconSvg("map", 16)} Map</button>
        <button class="ds-seg__item" role="tab" aria-selected="false">${iconSvg("graph", 16)} Graph</button>
      </div>
      <h3>Chips (overlay toggles)</h3>
      <div class="g-row">
        <button class="ds-chip" aria-pressed="true" style="--_c:${hex(R.roads.out)}"><span class="ds-chip__dot"></span>Roads <span class="ds-chip__key">R</span></button>
        <button class="ds-chip" aria-pressed="false" style="--_c:${hex(R.config.fog)}"><span class="ds-chip__dot"></span>Config <span class="ds-chip__key">B</span></button>
        <button class="ds-chip" disabled><span class="ds-chip__dot"></span>Disabled</button>
      </div>
      <h3>Badges</h3>
      <div class="g-row">
        <span class="ds-badge">default</span><span class="ds-badge ds-badge--accent">accent</span>
        <span class="ds-badge ds-badge--ok">exported</span><span class="ds-badge ds-badge--warn">may sleep</span>
        <span class="ds-badge ds-badge--danger">atomic</span><span class="ds-badge ds-badge--solid-danger">error</span>
        <span class="ds-badge ds-badge--unconfirmed">unconfirmed</span>
      </div>
      <h3>Inputs and slider</h3>
      <div class="g-row">
        <input class="ds-input" placeholder="Search files and symbols" aria-label="Demo input" />
        <select class="ds-select" aria-label="Demo select"><option>arm64 defconfig</option></select>
      </div>
      <input class="ds-slider" type="range" min="0" max="10" value="6" aria-label="Demo slider" style="width:100%" />
      <h3>Timeline</h3>
      <canvas class="ds-timeline" id="g-timeline" height="48" tabindex="0" aria-label="Demo timeline"></canvas>
    </div>
    <div>
      <h3>Card with list rows</h3>
      <div class="ds-card" style="padding:0">
        <div class="ds-card__title" style="padding:12px 16px 4px">Callers</div>
        <button class="ds-row"><span class="ds-swatch" style="background:var(--kc-sub-mm)"></span><span class="ds-row__main">Row with swatch and label</span><span class="ds-row__meta">12</span></button>
        <button class="ds-row"><span class="ds-swatch ds-swatch--dashed"></span><span class="ds-row__main">Dashed: unconfirmed edge</span><span class="ds-row__meta">3</span></button>
        <button class="ds-row" disabled><span class="ds-row__main">Disabled row</span></button>
      </div>
      <h3>Legend</h3>
      <div class="ds-legend"><div class="ds-legend__title">Subsystems (legends keep pre-wrap text)</div>${SUBSYSTEMS.slice(0, 6).map((s) => `<div><span class="ds-swatch" style="background:var(--kc-sub-${s})"></span>${s}</div>`).join("")}</div>
      <h3>Dialog</h3>
      <div class="ds-dialog g-demo-dialog" role="dialog" aria-label="Demo dialog">
        <div class="ds-dialog__head"><span class="ds-dialog__title">Keyboard map</span><button class="ds-icon-btn ds-icon-btn--sm" aria-label="Close">${iconSvg("close", 16)}</button></div>
        <div class="ds-dialog__body"><div class="g-row"><span class="ds-kbd">?</span> this help <span class="ds-kbd">Shift</span><span class="ds-kbd">L</span> theme</div></div>
      </div>
      <h3>Toast, empty and loading states</h3>
      <div class="ds-toast g-toast" role="status">Bright daylight theme</div>
      <div class="ds-empty"><div class="ds-empty__icon">${iconSvg("target", 28)}</div><div class="ds-empty__title">Nothing selected</div><div class="ds-muted">Pick a building to see its details.</div></div>
      <div class="g-row"><span class="ds-spinner" role="progressbar" aria-label="Loading"></span><span class="ds-muted">Loading</span></div>
      <h3>Bottom sheet</h3>
      <button class="ds-btn ds-btn--primary" id="g-sheet-open">${iconSvg("chevronUp", 18)} Open the demo sheet</button>
    </div>
  </div>
</div>
<section class="ds-sheet g-sheet" id="g-sheet" aria-label="Demo bottom sheet">
  <button class="ds-sheet__handle" id="g-sheet-handle" aria-label="Resize sheet"></button>
  <div style="padding:0 20px 20px;overflow:auto">
    <p><b>Bottom sheet.</b> Drag the handle, flick it, or focus it and press the arrow keys. Snaps: peek, half, full, closed.</p>
    <button class="ds-btn" id="g-sheet-close">Close</button>
  </div>
</section>`);

  document.getElementById("g-theme")!.addEventListener("click", () => toggleTheme());
  drawTimeline();
  wireSheet();
}

function drawTimeline(): void {
  const c = document.getElementById("g-timeline") as HTMLCanvasElement;
  const w = (c.width = c.clientWidth || 400);
  const g = c.getContext("2d");
  if (!g) return;
  const t = theme();
  SUBSYSTEMS.forEach((s, i) => {
    g.fillStyle = t.subsystem[s];
    g.fillRect((i / SUBSYSTEMS.length) * w, 8 + (i % 3) * 10, w / SUBSYSTEMS.length - 2, 8);
  });
  g.fillStyle = t.color["accent"];
  g.fillRect(w * 0.42, 0, 2, 48);
}

let sheet: BottomSheet | null = null;
function wireSheet(): void {
  sheet?.dispose();
  const el = document.getElementById("g-sheet")!;
  sheet = new BottomSheet({ el, handle: document.getElementById("g-sheet-handle")!, avail: () => window.innerHeight - 48 });
  sheet.enable(true);
  document.getElementById("g-sheet-open")!.addEventListener("click", () => sheet!.set("half"));
  document.getElementById("g-sheet-close")!.addEventListener("click", () => sheet!.set("closed"));
}

onThemeChange(render);
render();
