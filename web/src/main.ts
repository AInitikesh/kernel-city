// App entry (owned by T5). Loads the data, builds the shell and plugs scenes and
// panes into it. Other tasks plug in by exporting a factory from a known file;
// main.ts picks them up with import.meta.glob, so it builds whether or not they
// are merged yet:
//   web/src/T4/slot.ts   export function createScene(): SceneSlot   -> "city" view
//   web/src/T11/slot.ts  export function createScenes(): { map?: SceneSlot; graph?: SceneSlot }
//   web/src/T9/slot.ts   export function createPane(): PaneSlot     -> source pane
// Overlay tasks (T10, T12-T16) export createOverlay(): OverlaySlot from slot.ts.
import { createShell, DataIndex, loadFixtureDocs, StubScene } from "./T5";
import type { OverlaySlot, PaneSlot, SceneSlot, ViewId } from "./T5";
import { stubSourcePane } from "./T5/stubPane";

type SlotModule = {
  createScene?: () => SceneSlot;
  createScenes?: () => Partial<Record<ViewId, SceneSlot>>;
  createPane?: () => PaneSlot;
  createOverlay?: () => OverlaySlot;
};

const slotModules = import.meta.glob<SlotModule>("./T*/slot.ts");

async function main(): Promise<void> {
  const root = document.getElementById("app");
  if (!root) throw new Error("#app missing");
  root.textContent = "Loading Kernel City...";

  const data = new DataIndex(await loadFixtureDocs());
  const scenes: Partial<Record<ViewId, SceneSlot>> = {};
  const panes: PaneSlot[] = [];
  const overlays: OverlaySlot[] = [];

  for (const [path, load] of Object.entries(slotModules).sort()) {
    try {
      const m = await load();
      if (path.startsWith("./T4/") && m.createScene) scenes.city = m.createScene();
      else if (m.createScenes) Object.assign(scenes, m.createScenes());
      if (m.createPane) panes.push(m.createPane());
      if (m.createOverlay) overlays.push(m.createOverlay());
    } catch (err) {
      console.error(`slot ${path} failed to load`, err);
    }
  }
  scenes.city ??= new StubScene();
  if (!panes.some((p) => p.id === "source")) panes.push(stubSourcePane());

  const shell = createShell({ root, data, scenes, panes, overlays });
  (window as unknown as { kernelCity?: unknown }).kernelCity = shell;
}

main().catch((err) => {
  console.error(err);
  const root = document.getElementById("app");
  if (root) root.textContent = "Kernel City failed to start: " + String(err);
});
