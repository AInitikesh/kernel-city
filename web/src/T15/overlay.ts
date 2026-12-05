// T15 History overlay for T5's shell: slider across tags, rise and sink, churn colours.
//
// Attaches through T4's overlay hook (asCityScene / onView) and height API.
// Building heights change, and T10's roads don't follow on their own, so after
// every rise/sink T15 calls the roads overlay's rebuild() (T10 handoff). T15
// owns building colours while it is on (T4: overlay colours don't compose).
import type { LayoutDoc } from "../shared/contracts";
import { asCityScene, type CityScene } from "../T4/slot";
import type { CityView } from "../T4/cityView";
import type { Command, OverlaySlot, ShellContext } from "../T5/types";
import { COLOR_MODES } from "./colors";
import { HistoryController } from "./controller";
import { loadChurn, loadTagLayouts, resolveHistory, type LoadedChurn } from "./data";
import { HistoryPanel } from "./panel";

/** Find another overlay registered with the shell, without a public accessor in T5 (see handoff). */
export function findOverlay(ctx: ShellContext, id: string): unknown {
  const c = ctx as unknown as { overlay?: (id: string) => unknown; overlays?: unknown };
  if (typeof c.overlay === "function") return c.overlay(id) ?? null;
  if (c.overlays instanceof Map) return c.overlays.get(id) ?? null;
  return null;
}

/** Ask T10's roads overlay to re-anchor on the current roofs, if it is on. */
export function rebuildRoads(ctx: ShellContext): boolean {
  if (!ctx.store.get().overlays["roads"]) return false;
  const roads = findOverlay(ctx, "roads") as { rebuild?: () => void } | null;
  if (!roads || typeof roads.rebuild !== "function") return false;
  roads.rebuild();
  return true;
}

export interface HistoryData { churn: LoadedChurn | null; tags: LayoutDoc[]; error?: string }

export class HistoryOverlay implements OverlaySlot {
  readonly id = "history";
  readonly label = "History";
  readonly key = "Y";
  ctl: HistoryController | null = null;
  private ctlLayout: LayoutDoc | null = null;
  private panel: HistoryPanel | null = null;
  private ctx: ShellContext | null = null;
  private city: CityScene | null = null;
  private offView: (() => void) | null = null;
  private offCmds: (() => void)[] = [];
  private data: Promise<HistoryData> | null = null;
  private enabled = false;

  constructor(private load: () => Promise<HistoryData> = defaultLoad) {}

  setEnabled(on: boolean, ctx: ShellContext): void {
    this.enabled = on;
    this.offView?.();
    this.offView = null;
    if (!on) {
      this.offCmds.forEach((f) => f());
      this.offCmds = [];
      this.teardown();
      rebuildRoads(ctx);
      this.ctx = null;
      return;
    }
    this.ctx = ctx;
    if (!this.offCmds.length) this.offCmds = this.commands().map((c) => ctx.registerCommand(c));
    const city = asCityScene(ctx.scene());
    if (city !== this.city) this.teardown();
    if (!city) return; // map/graph view; re-attached on the next setEnabled(true)
    this.city = city;
    this.data ??= this.load().catch((e: unknown) => ({ churn: null, tags: [], error: String(e) }));
    void this.data.then((d) => {
      if (!this.enabled || this.city !== city || this.offView) return;
      this.offView = city.onView((v) => this.attach(v, d));
    });
  }

  /** Resolves when data is loaded and the controller is attached (tests, demo). */
  async ready(): Promise<void> {
    await this.data;
    await Promise.resolve();
  }

  private attach(v: CityView, d: HistoryData): void {
    const layout = v.model.layout;
    if (this.ctl && this.ctlLayout !== layout) this.teardown(false);
    if (!this.ctl) {
      const churn = d.churn?.churn ?? null;
      const { history, note } = resolveHistory(layout, d.tags, churn);
      this.ctl = new HistoryController(history, churn);
      this.ctlLayout = layout;
      this.ctl.onSettled(() => { if (this.ctx) rebuildRoads(this.ctx); });
      const src = d.churn ? `colours: ${d.churn.source}` : `colours: none (${d.error ?? "no churn data"})`;
      if (typeof document !== "undefined") this.panel = new HistoryPanel(this.ctl, `${note}. ${src}`);
    }
    this.ctl.attach(v);
    const host = v.renderer.domElement.parentElement;
    if (host && this.panel && this.panel.root.parentElement !== host) {
      if (getComputedStyle(host).position === "static") host.style.position = "relative";
      host.append(this.panel.root);
    }
    if (this.ctx) rebuildRoads(this.ctx);
  }

  private teardown(restore = true): void {
    if (restore) this.ctl?.dispose(); else this.ctl?.detach(false);
    this.ctl = null;
    this.ctlLayout = null;
    this.panel?.dispose();
    this.panel = null;
    if (restore) this.city = null;
  }

  private commands(): Command[] {
    const on = () => !!this.ctl?.history;
    return [
      { id: "history-prev", title: "History: previous tag", key: ",", group: "Overlays", enabled: on, run: () => this.ctl?.prev() },
      { id: "history-next", title: "History: next tag", key: ".", group: "Overlays", enabled: on, run: () => this.ctl?.next() },
      { id: "history-play", title: "History: play / pause", key: "Shift+Y", group: "Overlays", enabled: on, run: () => this.ctl?.togglePlay() },
      {
        id: "history-mode", title: "History: next colour mode", group: "Overlays", enabled: () => !!this.ctl,
        run: () => {
          const c = this.ctl;
          if (!c) return;
          const ids = COLOR_MODES.map((m) => m.id).filter((m) => m === "none" || !!c.churn);
          c.setMode(ids[(ids.indexOf(c.state().mode) + 1) % ids.length]!);
        },
      },
    ];
  }
}

async function defaultLoad(): Promise<HistoryData> {
  const [churn, tags] = await Promise.all([loadChurn().catch(() => null), loadTagLayouts().catch(() => [])]);
  return { churn, tags };
}
