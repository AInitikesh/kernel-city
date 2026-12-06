// The lazily loaded half of the Tours feature (T24): library, runner and panel,
// wired to the shell. slot.ts loads this on the first open or #tour= link.
import type { Shell } from "../T5/shell";
import type { ViewId } from "../T5/types";
import { TourLibrary } from "./loader";
import { ToursPanel } from "./panel";
import { TourRunner } from "./runner";

export interface ToursApp {
  library: TourLibrary;
  runner: TourRunner;
  panel: ToursPanel;
  /** Start a tour by id at a 0-based step. */
  start(id: string, step?: number): Promise<void>;
  /** Follow the current location.hash (back/forward, pasted links). */
  followHash(): Promise<void>;
}

type ShellLike = Pick<Shell, "store" | "navigate" | "scene" | "focusSelection" | "overlay" | "pane" | "showPanel" | "data" | "select" | "setView" | "hasView">;

export function createToursApp(shell: ShellLike, mount: HTMLElement, library = new TourLibrary()): ToursApp {
  const runner = new TourRunner(shell);
  const mode: "pack" | "fixtures" = (shell.data as unknown as { pack?: unknown }).pack ? "pack" : "fixtures";
  const app: ToursApp = {
    library,
    runner,
    panel: null as unknown as ToursPanel,
    async start(id, step = 0) {
      const t = await library.load(id);
      await runner.start(t, step);
    },
    async followHash() {
      await runner.followHash(location.hash, (id) => library.load(id));
    },
  };
  app.panel = new ToursPanel(runner, {
    mode,
    list: () => library.list(),
    startTour: (id) => void app.start(id).catch((e) => console.error("tour failed to start", e)),
    select: (sel) => shell.select(sel, { focus: true }),
    openView: (v) => shell.setView(v),
    openPane: (id) => shell.store.set({ pane: id }),
    close: () => shell.showPanel(null),
    symbolExists: (id) => !!shell.data.symbol(id) || /^[^\s:]+:[A-Za-z_]\w*$/.test(id),
    hasView: (v: ViewId) => shell.hasView(v),
    hasPane: (id) => !!shell.pane(id),
  });
  mount.replaceChildren(app.panel.root);
  return app;
}
