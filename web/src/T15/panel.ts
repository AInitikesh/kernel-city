// The history slider panel (DOM). Shared by the shell overlay and the demo.
import { COLOR_MODES, hex, legendRows, type ColorMode } from "./colors";
import type { ControllerState, HistoryController } from "./controller";
import { onThemeChange } from "../design/theme";

// T26: styled with the design tokens (web/src/design/tokens.css); fallbacks keep the demo readable without them.
const CSS = `
.kc-t15-panel { position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%); z-index: 5;
  width: min(760px, calc(100% - 24px)); box-sizing: border-box; padding: 10px 14px 8px; border-radius: var(--kc-radius-lg, 10px);
  background: var(--kc-surface-glass, rgba(12, 16, 22, 0.88)); color: var(--kc-text-primary, #d8dee9);
  border: 1px solid var(--kc-border-subtle, transparent); box-shadow: var(--kc-elev-2, none);
  font: var(--kc-fs-xs, 12px)/1.5 var(--kc-font-mono, ui-monospace, monospace); }
.kc-ovh-item.kc-t15-panel { position: relative; left: auto; bottom: auto; transform: none; width: 100%; }
.kc-t15-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.kc-t15-row + .kc-t15-row { margin-top: 4px; }
.kc-t15-panel input[type=range] { flex: 1; min-width: 160px; accent-color: var(--kc-accent, #ffb454); }
.kc-t15-tag { min-width: 12em; text-align: right; color: var(--kc-accent-text, #ffe08a); font-weight: 600; }
.kc-t15-ticks { display: flex; justify-content: space-between; color: var(--kc-text-muted, #7d8899); font-size: 10px; margin: 0 4px; }
.kc-t15-legend { display: flex; flex-wrap: wrap; gap: 2px 12px; color: var(--kc-text-secondary, #aab4c3); }
.kc-t15-legend i { display: inline-block; width: 10px; height: 10px; margin-right: 4px; vertical-align: -1px; border-radius: 3px;
  box-shadow: 0 0 0 1px var(--kc-border-subtle, transparent); }
.kc-t15-note { color: var(--kc-text-muted, #7d8899); }
.kc-t15-synth { color: var(--kc-danger-fg, #fff); background: var(--kc-danger-fill, #8a2f2f); padding: 0 6px; border-radius: 3px; font-weight: bold; }
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export class HistoryPanel {
  readonly root: HTMLElement;
  private range: HTMLInputElement;
  private tag: HTMLElement;
  private play: HTMLButtonElement;
  private mode: HTMLSelectElement;
  private legend: HTMLElement;
  private note: HTMLElement;
  private perf: HTMLElement;
  private ticks: HTMLElement;
  private off: () => void;

  constructor(private ctl: HistoryController, note: string, extraPerf = "") {
    if (!document.getElementById("kc-t15-style")) {
      const s = el("style");
      s.id = "kc-t15-style";
      s.textContent = CSS;
      document.head.append(s);
    }
    const h = ctl.history;
    this.root = el("div", "kc-t15-panel");
    this.root.addEventListener("pointerdown", (e) => e.stopPropagation());
    this.root.addEventListener("keydown", (e) => e.stopPropagation());

    const r1 = el("div", "kc-t15-row");
    this.play = el("button", undefined, "Play");
    this.play.title = "Play through the tags (Shift+Y)";
    this.play.onclick = () => ctl.togglePlay();
    this.range = el("input", "ds-slider");
    this.range.type = "range";
    this.range.setAttribute("aria-label", "Tag");
    this.range.min = "0";
    this.range.max = String(Math.max(0, (h?.steps.length ?? 1) - 1));
    this.range.step = "1";
    this.range.disabled = !h;
    this.range.oninput = () => ctl.setStep(Number(this.range.value));
    this.tag = el("span", "kc-t15-tag");
    r1.append(this.play, this.range, this.tag);

    this.ticks = el("div", "kc-t15-ticks");
    const steps = h?.steps ?? [];
    const every = Math.max(1, Math.ceil(steps.length / 8));
    steps.forEach((s, k) => { if (k % every === 0 || k === steps.length - 1) this.ticks.append(el("span", undefined, s.id === "pin" ? "pin" : s.id)); });

    const r2 = el("div", "kc-t15-row");
    this.mode = el("select");
    for (const m of COLOR_MODES) {
      const o = el("option", undefined, m.label);
      o.value = m.id;
      if (m.id !== "none" && !ctl.churn) o.disabled = true;
      this.mode.append(o);
    }
    this.mode.onchange = () => ctl.setMode(this.mode.value as ColorMode);
    this.legend = el("div", "kc-t15-legend");
    r2.append(this.mode, this.legend);

    const r3 = el("div", "kc-t15-row kc-t15-note");
    if (h?.synthetic) r3.append(el("span", "kc-t15-synth", "SYNTHETIC tags: invented history, not kernel data"));
    r3.append(el("span", undefined, note));
    this.note = r3;
    this.perf = el("div", "kc-t15-row kc-t15-note");
    this.perf.dataset.extra = extraPerf;

    this.root.append(r1, this.ticks, r2, this.note, this.perf);
    const offData = ctl.onChange((s) => this.update(s));
    const offTheme = onThemeChange(() => this.update(ctl.state())); // T26: legend swatches follow the theme
    this.off = () => { offData(); offTheme(); };
    this.update(ctl.state());
  }

  update(s: ControllerState): void {
    const h = this.ctl.history;
    const step = h?.steps[s.step];
    if (document.activeElement !== this.range) this.range.value = String(s.step);
    else if (Number(this.range.value) !== s.step && !s.animating) this.range.value = String(s.step);
    this.tag.textContent = step ? `${step.label}  ${s.step + 1}/${s.steps}` : "no history";
    this.play.textContent = s.playing ? "Pause" : "Play";
    this.mode.value = s.mode;
    this.legend.replaceChildren(...legendRows(s.mode, this.ctl.churn).map(([c, label]) => {
      const span = el("span");
      const sw = el("i");
      sw.style.background = hex(c);
      span.append(sw, document.createTextNode(label));
      return span;
    }));
    const a = s.lastAnimation;
    this.perf.textContent =
      `${s.absent.toLocaleString()} buildings not present at this step` +
      (s.ghosts ? `, ${s.ghosts.toLocaleString()} ghost buildings (deleted before the pin)` : "") +
      (a ? ` | last rise/sink: ${a.writes} height writes, mean ${a.meanMs.toFixed(1)} ms, max ${a.maxMs.toFixed(1)} ms (${this.ctl.writerKind})` : "") +
      (this.perf.dataset.extra ? ` | ${this.perf.dataset.extra}` : "");
  }

  dispose(): void {
    this.off();
    this.root.remove();
  }
}
