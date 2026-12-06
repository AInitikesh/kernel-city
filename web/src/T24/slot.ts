// T24 guided tours: the eager half, kept tiny for the first view. main.ts calls
// attachShell(shell) once the shell exists. It adds the "Tours" side panel (top-bar
// button; a sheet tab on phones), the keys, and the #tour=<id>&step=<n> link keys.
// Everything else (tours, runner, panel UI) loads on first use from ./app.
import type { Shell } from "../T5/shell";
import type { SidePanel } from "../T5/types";
import type { ToursApp } from "./app";

export const TOURS_PANEL = "tours";
/** Keys (checked against T18's key map; see web/src/T18/shell.dom.test.ts). */
export const TOUR_KEYS = { panel: "G", next: "Shift+N", prev: "Shift+P", exit: "Shift+G" } as const;

/** A route icon (two stops and a path), in the design system's icon style. */
function tourIcon(): Element {
  const t = document.createElement("template");
  t.innerHTML = '<svg class="ds-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.5"/></svg>';
  return t.content.firstElementChild!;
}

type ToursShell = Pick<Shell, "registerPanel" | "showPanel" | "openPanel" | "togglePanel" | "registerLinkKeys" | "registerCommand"> & Parameters<typeof import("./app").createToursApp>[0];

export interface ToursHandle {
  /** Load the tours UI (idempotent). */
  ready(): Promise<ToursApp>;
  /** Stop following hash changes (tests; the app never detaches). */
  dispose(): void;
}

export function attachTours(shell: ToursShell, opts: { load?: () => Promise<typeof import("./app")> } = {}): ToursHandle {
  const el = document.createElement("section");
  el.setAttribute("aria-label", "Guided tours");
  let app: Promise<ToursApp> | null = null;
  let loaded: ToursApp | null = null;
  const ready = (): Promise<ToursApp> => {
    app ??= (opts.load ?? (() => import("./app")))().then((m) => {
      loaded = m.createToursApp(shell, el);
      (window as unknown as { kernelCityTours?: ToursApp }).kernelCityTours = loaded;
      return loaded;
    });
    return app;
  };
  const panel: SidePanel = {
    id: TOURS_PANEL,
    title: "Tours",
    el,
    key: TOUR_KEYS.panel,
    icon: tourIcon,
    onShow: (open) => { if (open) void ready(); },
  };
  shell.registerPanel(panel);
  shell.registerLinkKeys(["tour", "step"]);
  const running = () => !!loaded?.runner.running;
  shell.registerCommand({ id: "tours", title: "Tours: open or close the guided tours", key: TOUR_KEYS.panel, group: "Tours", run: () => shell.togglePanel(TOURS_PANEL) });
  shell.registerCommand({ id: "tours-next", title: "Tours: next step", key: TOUR_KEYS.next, group: "Tours", enabled: running, run: () => void loaded?.runner.next() });
  shell.registerCommand({ id: "tours-prev", title: "Tours: previous step", key: TOUR_KEYS.prev, group: "Tours", enabled: running, run: () => void loaded?.runner.prev() });
  shell.registerCommand({ id: "tours-exit", title: "Tours: exit the tour", key: TOUR_KEYS.exit, group: "Tours", enabled: running, run: () => void loaded?.runner.exit() });

  // #tour=<id>&step=<n>: on load and on every hash change (back/forward step through the tour).
  const follow = () => {
    if (!/[#&]tour=/.test(location.hash) && !running()) return;
    void ready().then((a) => a.followHash()).catch((e) => console.error("tour link failed", e));
  };
  window.addEventListener("hashchange", follow);
  follow();
  return { ready, dispose: () => window.removeEventListener("hashchange", follow) };
}

/** main.ts plug-in point. */
export function attachShell(shell: Shell): void {
  attachTours(shell);
}
