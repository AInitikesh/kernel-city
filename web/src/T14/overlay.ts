// The Context overlay for T5's shell: tints T4's buildings by execution context
// (may sleep / atomic / mixed / locks only) from the T14 context overlay document,
// and shows a legend with the selected file's or function's evidence.
//
// Colours: one tint layer ("context") in T4's tint stack (T18). The stack fixes
// the order between tinting overlays: base, History (T15), Context, Config fog.
import { mountOverlayEl } from "../shared/overlayHost";
import type { ContextOverlay } from "../shared/contracts";
import { TINT_PRIORITY } from "../T4/cityModel";
import type { CityView } from "../T4/cityView";
import { asCityScene } from "../T4/slot";
import type { OverlaySlot, Selection, ShellContext } from "../T5/types";
import { COLORS, ContextIndex, fileClass, fileColor, LABELS } from "./contextModel";

/** Default loader: the committed overlay (fixture slice). T17 swaps in data/ loading. */
export async function loadContextDoc(): Promise<ContextOverlay> {
  const m = await import("../../../data/overlay/context.json");
  return (m.default ?? m) as unknown as ContextOverlay;
}

export function assertContextDoc(doc: unknown): ContextOverlay {
  const d = doc as Partial<ContextOverlay>;
  if (d?.contract !== "overlay" || d.overlay !== "context" || !Array.isArray(d.symbols))
    throw new Error("not a context overlay document");
  if (!/^1\./.test(String(d.schema_version))) throw new Error(`unsupported schema_version ${d.schema_version}`);
  return d as ContextOverlay;
}

const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");

export class ContextOverlaySlot implements OverlaySlot {
  readonly id = "context";
  readonly label = "Context";
  readonly key = "X";
  /** True while the context tint layer is on a city model. */
  tinted = false;
  index: ContextIndex | null = null;
  private ctx: ShellContext | null = null;
  private view: CityView | null = null;
  private offView: (() => void) | null = null;
  private offStore: (() => void) | null = null;
  private legend: HTMLElement | null = null;
  private loading: Promise<void> | null = null;
  private gen = 0;

  /**
   * complete: the shell's DataIndex holds every symbol (fixtures). With T17's
   * sharded index, symbols load per selection, so entries are not filtered by
   * data.symbol() and colours don't use per-file function counts (they would
   * change as shards arrive). tools/check_refs.py checks data/context.json
   * against data/symbols.json instead (T18).
   */
  constructor(private load: () => Promise<ContextOverlay> = loadContextDoc, private complete = true) {}

  /** Resolves once the document is loaded and the current view tinted (for tests). */
  ready(): Promise<void> {
    return this.loading ?? Promise.resolve();
  }

  setEnabled(on: boolean, ctx: ShellContext): void {
    this.detach();
    const gen = ++this.gen;
    if (!on) {
      this.offStore?.(); this.offStore = null;
      this.ctx = null;
      return;
    }
    this.ctx = ctx;
    if (!this.offStore) {
      this.offStore = ctx.store.subscribe((s, prev) => {
        if (s.selection !== prev.selection || s.hover !== prev.hover) this.renderLegend();
      });
    }
    const attach = () => {
      if (gen !== this.gen) return; // toggled again while loading
      const city = asCityScene(ctx.scene());
      if (!city) return; // another view is active; setEnabled(true) comes again on switch
      this.offView = city.onView((v) => { this.view = v; this.mountLegend(v); this.paint(); });
    };
    if (this.index) { attach(); return; }
    this.loading = this.load()
      .then((doc) => {
        this.index = new ContextIndex(assertContextDoc(doc), this.complete ? (id) => ctx.data.symbol(id) !== undefined : undefined);
        attach();
      })
      .catch((err) => { console.error("T14 context overlay failed to load", err); });
  }

  /** Tint the current view. */
  paint(): void {
    const v = this.view;
    const ix = this.index;
    const ctx = this.ctx;
    if (!v || !ix || !ctx) return;
    const complete = this.complete;
    v.model.setTint("context", TINT_PRIORITY.context, (_i, path) =>
      fileColor(ix.file(path), complete ? ctx.data.symbolsInFile(path).length || undefined : undefined));
    this.tinted = true;
    this.renderLegend();
    v.invalidate();
  }

  private detach(): void {
    this.offView?.(); this.offView = null;
    if (this.view && this.tinted) this.view.model.setTint("context", TINT_PRIORITY.context, null);
    this.tinted = false;
    this.view?.invalidate();
    this.view = null;
    this.legend?.remove(); this.legend = null;
  }

  private mountLegend(v: CityView): void {
    this.legend?.remove(); this.legend = null;
    const host = (v as { renderer?: { domElement?: HTMLElement } }).renderer?.domElement?.parentElement;
    if (!host || typeof document === "undefined") return;
    const el = document.createElement("div");
    el.className = "kc-t14-legend";
    el.style.cssText =
      "position:absolute;right:8px;bottom:8px;max-width:45%;padding:4px 8px;font:12px/1.4 ui-monospace,monospace;" +
      "color:#ddd;background:rgba(10,12,16,.78);border-radius:4px;pointer-events:none;white-space:pre-wrap;z-index:2";
    mountOverlayEl(el, this.ctx, host); // T18: the shell's overlay host when there is one
    this.legend = el;
  }

  private renderLegend(): void {
    if (!this.legend || !this.ctx) return;
    const s = this.ctx.store.get();
    this.legend.replaceChildren();
    const line = (text: string, color?: number) => {
      const row = document.createElement("div");
      if (color !== undefined) {
        const sw = document.createElement("span");
        sw.style.cssText = `display:inline-block;width:10px;height:10px;margin-right:6px;background:${hex(color)}`;
        row.append(sw);
      }
      row.append(text);
      this.legend!.append(row);
    };
    for (const l of legendLines(this.index, s.selection, s.hover?.kind === "file" ? s.hover.path : null)) line(l.text, l.color);
  }
}

export interface LegendLine { text: string; color?: number }

/** Legend text (pure, tested): key, totals, then the focus's breakdown. */
export function legendLines(ix: ContextIndex | null, sel: Selection, hoverFile: string | null): LegendLine[] {
  if (!ix) return [{ text: "Context: loading..." }];
  const t = ix.totals;
  const out: LegendLine[] = [
    { text: `Context (${ix.doc.build?.arch ?? "?"} ${ix.doc.build?.config ?? "?"}, text scan, hints not proofs)` },
    { text: `may sleep ${t.may_sleep}`, color: COLORS.may_sleep },
    { text: `atomic ${t.atomic}`, color: COLORS.atomic },
    { text: `mixed ${t.mixed}`, color: COLORS.mixed },
    { text: `locks only ${t.unknown}`, color: COLORS.locks },
    { text: "no entries", color: COLORS.none },
  ];
  if (sel?.kind === "symbol") {
    const e = ix.symbol(sel.id);
    if (!e) { out.push({ text: `${sel.id}: no context entry` }); return out; }
    out.push({ text: `${e.id}: ${LABELS[e.context]}` });
    for (const ev of e.evidence.slice(0, 6))
      out.push({ text: `  ${ev.marker} line ${ev.line}${ev.via ? ` via ${ev.via}` : ""}` });
    for (const lk of (e.locks ?? []).slice(0, 6))
      out.push({ text: `  lock ${lk.primitive}${lk.lock ? ` ${lk.lock}` : ""} line ${lk.line}` });
    return out;
  }
  const path = sel?.kind === "file" ? sel.path : hoverFile;
  if (path) {
    const f = ix.file(path);
    if (!f) out.push({ text: `${path}: no entries` });
    else {
      const cls = fileClass(f);
      out.push({ text: `${path}: may sleep ${f.may_sleep}, atomic ${f.atomic}, mixed ${f.mixed}, locks only ${f.unknown}; ` +
        `${f.locks} lock calls in ${f.locking} functions (${cls === "locks" ? "locks only" : cls.replace("_", " ")})` });
    }
  }
  return out;
}
