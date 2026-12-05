// make demo-T17: the full app (every slot main.ts loads) on the packed data,
// the way T18 is meant to wire it into main.ts:
//   1. pack.docs() -> ShardedDataIndex (first view: core.json.gz only)
//   2. after the first frame: pack.detail(tree) (maintainers, kbuild)
//   3. on each selection: data.ensureAround(selection), then re-render
//   4. overlays that take a loader get the pack's overlay documents
//
//   /src/T17/demo.html              data/pkg if built, else the committed fixture pack
//   /src/T17/demo.html?fixtures=1   the fixture pack
//
// window.kernelCityT17.firstView reports what was fetched before the first frame.
import { createShell, StubScene } from "../T5";
import type { OverlaySlot, PaneSlot, SceneSlot, Selection, ViewId } from "../T5";
import { stubSourcePane } from "../T5/stubPane";
import { ConfigOverlaySlot } from "../T12/overlay";
import { ContextOverlaySlot } from "../T14/overlay";
import { ShardedDataIndex } from "./index";
import { defaultPack, fixturePack } from "./loader";

type SlotModule = {
  createScene?: () => SceneSlot;
  createScenes?: () => Partial<Record<ViewId, SceneSlot>>;
  createPane?: () => PaneSlot;
  createOverlay?: () => OverlaySlot;
};

const slotModules = import.meta.glob<SlotModule>("../T*/slot.ts");
const q = new URLSearchParams(location.search);

interface FirstView {
  ms: number;
  parts: { name: string; bytes: number }[];
  partBytes: number;
  /** Every resource the page fetched before the first frame (performance API). */
  resources: { name: string; transfer: number; body: number }[];
  transferBytes: number;
}

async function main(): Promise<void> {
  const root = document.getElementById("app")!;
  root.textContent = "Loading Kernel City (packed data)...";
  const pack = q.has("fixtures") ? fixturePack() : defaultPack();
  const docs = await pack.docs();
  const data = new ShardedDataIndex(docs, pack);

  const scenes: Partial<Record<ViewId, SceneSlot>> = {};
  const panes: PaneSlot[] = [];
  const overlays: OverlaySlot[] = [];
  for (const [path, load] of Object.entries(slotModules).sort()) {
    try {
      const m = await load();
      if (path.startsWith("../T4/") && m.createScene) scenes.city = m.createScene();
      else if (m.createScenes) Object.assign(scenes, m.createScenes());
      if (m.createPane) panes.push(m.createPane());
      if (path.startsWith("../T12/")) overlays.push(new ConfigOverlaySlot(() => pack.configOverlay()));
      else if (path.startsWith("../T14/")) overlays.push(new ContextOverlaySlot(() => pack.contextOverlay()));
      else if (m.createOverlay) overlays.push(m.createOverlay());
    } catch (err) {
      console.error(`slot ${path} failed to load`, err);
    }
  }
  scenes.city ??= new StubScene();
  if (!panes.some((p) => p.id === "source")) panes.push(stubSourcePane());

  const shell = createShell({ root, data, scenes, panes, overlays });
  const state = { pack, data, shell, firstView: null as FirstView | null, detail: false, lastEnsure: null as unknown };
  (window as unknown as { kernelCityT17?: unknown }).kernelCityT17 = state;

  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const res = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
      state.firstView = {
        ms: Math.round(performance.now()),
        parts: pack.fetched.map((p) => ({ name: p.name, bytes: p.bytes })),
        partBytes: pack.fetchedBytes(),
        resources: res.map((r) => ({ name: r.name, transfer: r.transferSize, body: r.encodedBodySize })),
        transferBytes: res.reduce((n, r) => n + r.transferSize, 0),
      };
      console.info("T17 first view", state.firstView);
      // Second wave: maintainers and kbuild for the inspector and the Owners overlay.
      void pack.detail(docs.tree).then(() => {
        state.detail = true;
        refresh();
      });
    }),
  );

  // Symbols and calls follow the selection (plus one hop of neighbours).
  let gen = 0;
  // The store ignores equal values, so re-render by clearing and restoring the
  // selection (T18: a "data changed" event in the shell would be cleaner).
  const refresh = () => {
    const sel: Selection = shell.store.get().selection;
    if (!sel) return;
    shell.store.set({ selection: null });
    shell.store.set({ selection: sel });
  };
  shell.store.subscribe((s, prev) => {
    if (s.selection === prev.selection || !s.selection) return;
    const mine = ++gen;
    void data.ensureAround(s.selection, 1, { maxShards: 12 }).then((r) => {
      state.lastEnsure = r;
      if (mine === gen && r.loaded.length) refresh();
    });
  });
}

main().catch((err) => {
  console.error(err);
  const root = document.getElementById("app");
  if (root) root.textContent = "Kernel City failed to start: " + String(err);
});
