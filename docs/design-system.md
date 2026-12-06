# Kernel City design system

Everything visual in the app comes from one place: `web/src/design/`. Gallery of every token
and component, in both themes: `make demo-T26`, then open http://127.0.0.1:5226/design.html.
Screenshots: `docs/design/screenshots/`.

## Files

| File | What |
|---|---|
| `tokens.ts` | Source of truth: base palette, semantic colours per theme, subsystem palette, overlay ramps, scene colours, scales (space, radius, type, weight, motion, z, breakpoints, touch target) |
| `tokens.css` | **Generated** from `tokens.ts` by `make tokens-T26` (`css.ts` renders it). A test fails if it drifts |
| `contrast.ts`, `check-contrast.ts` | WCAG and distinctness audit; `make contrast-T26` |
| `theme.ts` | Current theme, toggle, persistence (`localStorage["kc-theme"]`), `onThemeChange` for canvas/WebGL repaint |
| `scene.ts` | Theme colours as numbers for three.js and Canvas 2D: `subsystemColor(path)`, `sceneInts()`, `mixInt` |
| `components.css` | The `ds-*` components, styled only with `var(--kc-*)` |
| `panes.css` | Restyles the existing panes (T13, T21, the overlay host items) under `.kc-shell`, without touching their code |
| `sheet.ts` | Bottom sheet: snaps, drag, flick, keyboard |
| `pinch.ts` | Two-finger pinch and pan for the Canvas 2D scenes |
| `icons.ts` | Inline SVG icons (`icon(name)`, `iconSvg(name)`), stroke `currentColor` |
| `boot.css`, `boot.ts` | Loading screen in `index.html`, removed when the shell mounts |
| `brand/` | `logo.svg` (also the favicon), `apple-touch-icon.png` (180 px render of the logo) |
| `gallery.ts` | The `web/design.html` gallery |

## Themes

Two themes map the same semantic names onto the base palette:

- **Neon night** (`dark`): deep navy surfaces, vivid accents (cyan accent, pink second accent), glowing selection.
- **Bright daylight** (`light`): warm off-white (sand) surfaces, deeper accents (violet accent), soft shadows.

Selection order: a stored choice (`localStorage["kc-theme"]`), else `prefers-color-scheme`.
An inline script in `index.html` applies the stored choice before the first paint, so there is
no flash. `<html data-theme="dark|light">` carries the theme; without the attribute, the CSS
falls back to the media query. `Shift+L`, the top-bar sun/moon button, or the "Switch dark /
light theme" row in the phone's actions menu toggles and stores it. While nothing is stored,
the app follows device changes live.

Canvas and WebGL code reads colours through `theme()` / `scene.ts` and subscribes with
`onThemeChange(cb)` (returns an unsubscribe). T4 recomposes its tint stack, T10 rebuilds the
roads, T11 rebuilds its index, T15 re-renders its legend, T16 rekeys its board textures.

## Tokens

CSS variables are all `--kc-*`:

| Group | Variables |
|---|---|
| Surfaces | `surface-base`, `-scene`, `-raised`, `-overlay`, `-sunken`, `-glass`, `-hover`, `-selected` |
| Text | `text-primary`, `-secondary`, `-muted`, `-inverse`, `-link`, `-code`, and `code-*` syntax colours |
| Lines and focus | `border-subtle`, `border-strong`, `focus`, `glow` |
| Accents and status | `accent`, `accent-fg`, `accent-soft`, `accent-text`, `accent-2`, `success`, `warn`, `danger`, `danger-fill`, `unconfirmed`, `scrim` |
| Scales | `space-0..11` (2-48 px), `radius-xs..pill`, `fs-xs..xxl`, `lh-*`, `weight-*`, `dur-*`, `ease-*`, `z-*`, `elev-0..3`, `touch` (44 px) |
| Data colours | `sub-<subsystem>`, `churn-0..7`, `age-*`, `ctx-*`, `fog`, `trace-*`, `road-out`, `road-in`, `owner-*`, `scene-bg` |

The pre-T26 names (`--kc-bg`, `--kc-panel`, `--kc-text`, `--kc-dim`, `--kc-accent`, `--kc-mono`, ...)
remain as aliases, so older pane CSS keeps working.

Fonts are system stacks only (no web fonts, nothing added to the first view). Motion durations
drop to 0 under `prefers-reduced-motion`.

### Subsystem palette

One colour per top-level directory, used by the city (T4), the 2D map and graph (T11), the
trace timeline (T13), the inspector accent and every legend: `mm`, `fs`, `net`, `drivers`,
`arch`, `kernel`, `block`, `sound`, `security`, `include`, `tools`, `Documentation`, and `other`
for everything else (`subsystemOf(path)`).

### Overlay ramps

Per theme: churn (8 sequential bins), age, context (may sleep / atomic / mixed / locks / none),
config fog with its mix, trace (past, current, beacon, cursor, lane), roads (calls out / calls
in), owner boards.

**Colour is never the only cue.** Legends always name each class; unconfirmed edges are dashed;
inspector rows carry text; the selected building has an outline as well as a colour.

### Contrast rules (tested)

`contrast.test` and `make contrast-T26` check both themes:

- Every text token on every surface it is used on: WCAG AA (4.5:1), large titles 3:1.
- Syntax colours on `surface-sunken`: 4.5:1.
- UI glyphs (focus ring, strong border, accent): 3:1.
- Subsystem colours against the scene background: 3:1 (dark), 2:1 (light; buildings are
  shaded 3D shapes with outlines, not text), and pairwise OKLab distance at least 0.07.
- Ramp colours against the scene.

## Components

All in `components.css`, each with hover, `:focus-visible`, `:active` and disabled states:
`ds-btn` (`--primary`, `--outline`, `--sm`), `ds-icon-btn`, `ds-kbd`, `ds-seg` (segmented
control; `aria-selected`), `ds-chip` (overlay toggles; `aria-pressed`, `--_c` sets the
colour), `ds-card`, `ds-row` (list rows), `ds-badge` (variants: accent, ok, warn, danger,
solid-danger, unconfirmed), tooltips (`data-tip`, shown only on hover-capable devices and
always duplicated by `aria-label`), `ds-legend` + `ds-swatch`, `ds-input`, `ds-select`,
`ds-slider`, `ds-timeline`, `ds-panel`, `ds-sheet`, `ds-topbar`, `ds-bottombar`, `ds-scrim`
+ `ds-dialog` (command palette, keyboard map), `ds-toast`, `ds-empty`, `ds-spinner`.
On coarse pointers every interactive component is at least 44 px tall.

## Layout

`layoutFor(window.innerWidth)` sets `data-layout` on `.kc-shell`:

| Layout | Width | Shape |
|---|---|---|
| desktop | 1024 px and up | top bar with crumbs, view tabs, search, theme, help; overlay chips float over the scene; pane and inspector are side columns |
| tablet | 640-1023 px | same, compact top bar (icon view tabs, icon search), narrower columns |
| phone | under 640 px | full-screen scene; top bar is logo, search, menu; bottom bar has the three views, Layers and Details; panes, inspector, overlay chips and legends live in a bottom sheet |

The phone sheet snaps to closed, peek (176 px), half (52%) and full. Drag the handle (a flick
moves one snap), tap it to cycle, or focus it and use the arrow keys; the chevron closes it.
Selecting something opens it at peek. Tabs in the sheet: Details (inspector), the open pane
(Source, Drivers, ...), Layers (chips and legends). The menu button opens "Actions": every
command as a tappable row, including the theme switch.

Touch: one finger orbits the city, two fingers pinch-zoom and pan, tap selects, double-tap
flies to the building. The 2D map and graph pan with one finger and pinch with two; double-tap
on the map focuses. No information is hover-only: hover text is repeated in the inspector
and status bar.

`index.html` sets `viewport-fit=cover`; the top bar, bottom bar and sheet pad with
`env(safe-area-inset-*)`. Sizes are in px from tokens but text reflows, so the app stays usable
at 200% zoom (at that zoom a desktop window gets the tablet or phone layout).

Performance: no per-frame DOM work was added. Sheet drags write one height per animation frame;
theme changes repaint once. The first view stays under 2 MB (`make measure-T17`).

## Adding a pane or overlay

1. Use `ds-*` classes and `var(--kc-*)` in its CSS. No hex values; if a colour is missing, add
   a semantic token to `tokens.ts` for both themes, run `make tokens-T26`, `make contrast-T26`.
2. Canvas or WebGL colours: read them from `theme()` (or `scene.ts`) at draw time and
   subscribe with `onThemeChange` to repaint; unsubscribe on unmount.
3. Panes plug in through T5's `PaneSlot`; on phones the shell puts them in the sheet as a tab
   automatically. Legends mounted through `ctx.overlay` land in the Layers tab on phones.
4. Every colour-coded item needs a text or shape cue as well.
5. Check it in the gallery and both themes at 390, 820 and 1440 px (`make shots-T26`).
