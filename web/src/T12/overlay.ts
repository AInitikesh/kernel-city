// The build-config overlay for T5's shell: buildings of files the chosen config
// does not compile go into fog, and files built as modules get annexes.
// Input: T2's config overlay (data/overlay/config-<arch>-<config>.json).
// It attaches through T4's overlay hook (asCityScene(ctx.scene())).
// Colours: one tint layer ("config") in T4's tint stack, on top of every other
// layer (T18's priority rule), so not-built files always read as fog. The fog
// colour comes from paint.ts (fogged()).

import { mountOverlayEl } from "../shared/overlayHost";
import type { ConfigOverlay, TreeFile } from "../shared/contracts";
import { TINT_PRIORITY, type CityModel } from "../T4/cityModel";
import type { CityView } from "../T4/cityView";
import { asCityScene, type CityScene } from "../T4/slot";
import type { OverlaySlot, Selection, ShellContext } from "../T5/types";
import { AnnexLayer } from "./annexes";
import { describeCondition } from "./condition";
import { ConfigIndex, formatCounts, type StatusCounts } from "./configIndex";
import { fogged as fogColor } from "./paint";

export type ConfigLoader = () => Promise<ConfigOverlay>;

const STATUS_TEXT = {
  builtin: "built in (vmlinux)",
  module: "built as a module",
  not_built: "not built (fog)",
  unknown: "unknown (not listed: headers and other non-source files)",
} as const;

/** Lines describing one file under the config. Pure; every fact comes from the overlay or the tree. */
export function describeFile(path: string, cfg: ConfigIndex, treeFile?: TreeFile): string[] {
  const e = cfg.entry(path);
  const lines = [`${path}: ${STATUS_TEXT[e.status]}`];
  if (e.status === "module" && e.module) {
    const m = cfg.module(e.module);
    lines.push(`module ${e.module}.ko` + (m ? ` (${m.files.length} source file${m.files.length === 1 ? "" : "s"})` : ""));
  }
  if (e.reason) lines.push(`why: ${e.reason}`);
  const kb = treeFile?.kbuild;
  const cond = describeCondition(kb?.condition);
  if (cond) lines.push(`Kbuild: ${cond}` + (kb?.makefile ? `  (${kb.makefile}${kb.object ? `, ${kb.object}` : ""})` : ""));
  return lines;
}

export interface ConfigSummary {
  label: string;
  counts: StatusCounts;
  fogged: number;
  annexes: number;
  modulesInView: number;
  modulesInConfig: number;
}

/** The path the focus refers to: a file, the file of a function, a dir, or the hovered file. */
export function focusPath(sel: Selection, hover: { kind: "file" | "dir"; path: string } | null): { kind: "file" | "dir"; path: string } | null {
  if (sel) {
    if (sel.kind === "symbol") return { kind: "file", path: sel.id.slice(0, sel.id.indexOf(":")) };
    return { kind: sel.kind, path: sel.path };
  }
  return hover ?? null;
}

export class ConfigOverlaySlot implements OverlaySlot {
  readonly id = "config";
  readonly label = "Config";
  readonly key = "B";
  readonly annexes = new AnnexLayer();
  cfg: ConfigIndex | null = null;
  /** The city model that carries the "config" tint layer, if any. */
  fogModel: CityModel | null = null;
  summary: ConfigSummary | null = null;
  error: string | null = null;
  private loading: Promise<void> | null = null;
  private ctx: ShellContext | null = null;
  private city: CityScene | null = null;
  private view: CityView | null = null;
  private offView: (() => void) | null = null;
  private offStore: (() => void) | null = null;
  private legend: HTMLElement | null = null;

  constructor(private loader: ConfigLoader) {}

  /** Resolves once the overlay document is loaded (or failed). */
  ready(): Promise<void> {
    this.loading ??= this.loader().then(
      (doc) => { this.cfg = new ConfigIndex(doc); },
      (err) => { this.error = String(err instanceof Error ? err.message : err); },
    ).then(() => { if (this.ctx) this.repaint(); });
    return this.loading;
  }

  setEnabled(on: boolean, ctx: ShellContext): void {
    this.detachScene();
    if (!on) {
      this.offStore?.(); this.offStore = null;
      this.ctx = null;
      this.summary = null;
      return;
    }
    this.ctx = ctx;
    if (!this.offStore) {
      this.offStore = ctx.store.subscribe((s, prev) => {
        if (s.selection !== prev.selection || s.hover !== prev.hover) this.refocus();
      });
    }
    void this.ready();
    const city = asCityScene(ctx.scene());
    if (!city) return; // map/graph view: re-attached on the next setEnabled(true)
    this.city = city;
    city.overlays.add(this.annexes.group);
    this.offView = city.onView((v) => {
      // A new view or layout means a new CityModel: the old one is gone with its layer.
      if (this.fogModel !== v.model) this.fogModel = null;
      this.view = v;
      this.mountLegend(v);
      this.repaint();
    });
  }

  /** Fog, annexes and legend for the current view. Safe to call repeatedly. */
  repaint(): void {
    const v = this.view;
    if (!v) return;
    const cfg = this.cfg;
    if (cfg) {
      const model = v.model;
      let fogged = 0;
      for (const p of model.index.paths) if (cfg.status(p) === "not_built") fogged++;
      model.setTint("config", TINT_PRIORITY.config, (_i, path, below, out) =>
        cfg.status(path) === "not_built" ? fogColor(below, out) : null);
      this.fogModel = model;
      this.annexes.build(model, cfg);
      const paths = model.index.paths;
      this.summary = {
        label: cfg.label,
        counts: cfg.count(paths),
        fogged,
        annexes: this.annexes.annexes.length,
        modulesInView: new Set(this.annexes.annexes.map((a) => a.module)).size,
        modulesInConfig: cfg.moduleCount,
      };
    }
    this.refocus();
  }

  /** Update the module highlight and the legend for the selection or hover. */
  private refocus(): void {
    const ctx = this.ctx;
    const cfg = this.cfg;
    if (ctx && cfg) {
      const s = ctx.store.get();
      const f = focusPath(s.selection, s.hover);
      const mod = f?.kind === "file" ? cfg.moduleOf(f.path) ?? null : null;
      if (mod !== this.annexes.focusModule) this.annexes.setFocusModule(mod);
    }
    this.renderLegend();
    this.view?.invalidate();
  }

  private detachScene(): void {
    this.offView?.(); this.offView = null;
    this.fogModel?.setTint("config", TINT_PRIORITY.config, null);
    this.fogModel = null;
    this.annexes.clear();
    if (this.city) this.city.overlays.remove(this.annexes.group);
    this.view?.invalidate();
    this.city = null;
    this.view = null;
    this.legend?.remove(); this.legend = null;
  }

  /** Legend text for the current state. */
  legendText(): string {
    if (this.error) return `Config: could not load the config overlay (${this.error})`;
    const cfg = this.cfg, s = this.summary;
    if (!cfg || !s) return "Config: loading...";
    const lines = [
      `Config ${s.label}` + (cfg.doc.build.compiler ? `  (${cfg.doc.build.compiler})` : ""),
      `buildings: ${formatCounts(s.counts)}`,
      `fog = not built   coloured annex = built as a module (${s.modulesInView} of ${s.modulesInConfig} modules have files here)`,
    ];
    const ctx = this.ctx;
    if (ctx) {
      const st = ctx.store.get();
      const f = focusPath(st.selection, st.hover);
      if (f?.kind === "file" && this.view?.model.indexOf(f.path) !== -1) {
        lines.push("", ...describeFile(f.path, cfg, ctx.data.file(f.path)));
      } else if (f?.kind === "dir") {
        lines.push("", `${f.path}/: ${formatCounts(cfg.countUnder(f.path, this.view?.model.index.paths ?? []))}`);
      }
    }
    return lines.join("\n");
  }

  private mountLegend(v: CityView): void {
    this.legend?.remove(); this.legend = null;
    const host = (v as { renderer?: { domElement?: HTMLElement } }).renderer?.domElement?.parentElement;
    if (!host || typeof document === "undefined") return;
    const el = document.createElement("div");
    el.className = "kc-t12-legend";
    el.style.cssText =
      "position:absolute;right:8px;bottom:8px;max-width:45%;padding:4px 8px;font:12px/1.4 ui-monospace,monospace;" +
      "color:#ddd;background:rgba(10,12,16,.78);border-radius:4px;pointer-events:none;white-space:pre-wrap;z-index:2";
    mountOverlayEl(el, this.ctx, host); // T18: the shell's overlay host when there is one
    this.legend = el;
  }

  private renderLegend(): void {
    if (this.legend) this.legend.textContent = this.legendText();
  }
}
