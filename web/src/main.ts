// App entry. Loads the data, builds the T5 shell and plugs scenes, panes and
// overlays into it. Tasks plug in by exporting a factory from web/src/<task>/slot.ts,
// which main.ts picks up with import.meta.glob:
//   web/src/T4/slot.ts   export function createScene(): SceneSlot   -> "city" view
//   web/src/T11/slot.ts  export function createScenes(): { map?: SceneSlot; graph?: SceneSlot }
//   web/src/T9/slot.ts   export function createPane(): PaneSlot     -> source pane
//   T10, T12-T16         export function createOverlay(): OverlaySlot
//
// Data (T18 integration):
//   /                 T17's pack: data/pkg if it was built (make package-T17), else the
//                     committed fixture pack. First view = core.json.gz only; MAINTAINERS
//                     and kbuild after the first frame; symbols and calls per selection.
//   /?fixtures=1      the fixture documents through T5's loader (unsharded), as in CI.
//
// window.kernelCity is the shell; window.kernelCityApp has the pack, the data index
// and what the first view fetched (for the end-to-end tests).
import { createShell, DataIndex, loadFixtureDocs, StubScene } from "./T5";
import type { OverlaySlot, PaneSlot, SceneSlot, Selection, ViewId } from "./T5";
import type { Shell } from "./T5/shell";
import { stubSourcePane } from "./T5/stubPane";
import { chainProvider, cachedProvider, fixtureProvider, type SourceProvider } from "./T9/source";
import { createSourcePane } from "./T9/pane";
import { ConfigOverlaySlot } from "./T12/overlay";
import { ContextOverlaySlot } from "./T14/overlay";
import { loadChurn, loadTagLayouts } from "./T15/data";
import { HistoryOverlay } from "./T15/overlay";
import { ShardedDataIndex } from "./T17/index";
import { defaultPack, type Pack } from "./T17/loader";

type SlotModule = {
  createScene?: () => SceneSlot;
  createScenes?: () => Partial<Record<ViewId, SceneSlot>>;
  createPane?: () => PaneSlot;
  createOverlay?: () => OverlaySlot;
  /** T24: called with the shell once it exists (side panels, link keys, commands). */
  attachShell?: (shell: Shell) => void;
};

const slotModules = import.meta.glob<SlotModule>("./T*/slot.ts");
const query = new URLSearchParams(location.search);

/** How many shards one selection may pull in (T17: hub headers fan out widely). */
const MAX_SHARDS = 12;

export interface AppState {
  mode: "pack" | "fixtures";
  pack: Pack | null;
  data: DataIndex;
  shell: Shell;
  /** Resources fetched before the first frame (performance API), set after two frames. */
  firstView: { ms: number; transferBytes: number; resources: { name: string; transfer: number }[] } | null;
  detail: boolean;
  /** Shard loads in flight (0 = idle); the e2e tests wait on this. */
  pending: number;
}

/** T9's provider: the vendored fixture files, then T17's source packs (loaded on first use). */
function sourceProvider(): SourceProvider {
  let packs: Promise<SourceProvider | null> | null = null;
  const lazy: SourceProvider = {
    label: "pack:data/pkg/src",
    has: () => undefined,
    async load(path) {
      packs ??= import("./T17/srcpack").then((m) => m.dataSrcProvider());
      const p = await packs;
      return p ? p.load(path) : null;
    },
  };
  return cachedProvider(chainProvider([fixtureProvider(), lazy]));
}

/** T21's initcall edges from the pack, installed on the data index. Returns how many were added. */
async function installInitcallEdges(pack: Pack, data: DataIndex): Promise<number> {
  const doc = await pack.initcalls();
  if (!doc) return 0;
  const { installEdges, toCallEdges } = await import("./T21/model");
  return installEdges(data, toCallEdges(doc));
}

async function main(): Promise<void> {
  const root = document.getElementById("app");
  if (!root) throw new Error("#app missing");
  root.textContent = "Loading Kernel City...";

  const fixturesMode = query.has("fixtures");
  const pack = fixturesMode ? null : defaultPack();
  const data: DataIndex = pack ? new ShardedDataIndex(await pack.docs(), pack) : new DataIndex(await loadFixtureDocs());
  const sharded = data instanceof ShardedDataIndex ? data : null;

  const scenes: Partial<Record<ViewId, SceneSlot>> = {};
  const panes: PaneSlot[] = [];
  const overlays: OverlaySlot[] = [];
  const attachers: ((shell: Shell) => void)[] = [];
  for (const [path, load] of Object.entries(slotModules).sort()) {
    try {
      const m = await load();
      if (path.startsWith("./T4/") && m.createScene) scenes.city = m.createScene();
      else if (m.createScenes) Object.assign(scenes, m.createScenes());
      if (pack && path.startsWith("./T9/")) panes.push(createSourcePane({ provider: sourceProvider() }));
      else if (m.createPane) panes.push(m.createPane());
      // Overlays whose documents come from the pack (T12 config, T14 context, T15 churn).
      if (pack && path.startsWith("./T12/")) overlays.push(new ConfigOverlaySlot(() => pack.configOverlay()));
      else if (pack && path.startsWith("./T14/")) overlays.push(new ContextOverlaySlot(() => pack.contextOverlay(), false));
      else if (pack && path.startsWith("./T15/"))
        overlays.push(new HistoryOverlay(async () => ({
          churn: await loadChurn(pack).catch(() => null),
          tags: await loadTagLayouts().catch(() => []),
        })));
      else if (m.createOverlay) overlays.push(m.createOverlay());
      if (m.attachShell) attachers.push(m.attachShell);
    } catch (err) {
      console.error(`slot ${path} failed to load`, err);
    }
  }
  scenes.city ??= new StubScene();
  if (!panes.some((p) => p.id === "source")) panes.push(stubSourcePane());

  const state: AppState = { mode: pack ? "pack" : "fixtures", pack, data, shell: null as unknown as Shell, firstView: null, detail: !pack, pending: 0 };
  const track = <T>(p: Promise<T>): Promise<T> => {
    state.pending++;
    return p.finally(() => state.pending--);
  };

  const shell = createShell({
    root, data, scenes, panes, overlays,
    // Sharded data: a symbol (palette pick, view link, a caller from a skipped shard)
    // is shown once its shard is loaded.
    prepare: sharded ? (sel) => (sel?.kind === "symbol" ? track(sharded.ensureSymbols([sel.id])) : Promise.resolve()) : undefined,
    symbolNames: pack ? () => pack.names() : undefined,
  });
  state.shell = shell;
  const w = window as unknown as { kernelCity?: unknown; kernelCityApp?: AppState };
  w.kernelCity = shell;
  w.kernelCityApp = state;
  for (const a of attachers) {
    try { a(shell); } catch (err) { console.error("slot attach failed", err); }
  }
  if (!pack || !sharded) return;

  // Re-render once per frame at most when shards arrive.
  let queued = false;
  const refresh = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      shell.refreshData();
    });
  };
  sharded.onChange(refresh);

  // Symbols and calls follow the selection, plus one hop of neighbours.
  const around = (sel: Selection) => {
    if (sel) void track(sharded.ensureAround(sel, 1, { maxShards: MAX_SHARDS })).catch((err) => console.error("shard load failed", err));
  };
  shell.store.subscribe((s, prev) => {
    if (s.selection !== prev.selection) around(s.selection);
  });
  around(shell.store.get().selection);

  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const res = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
      state.firstView = {
        ms: Math.round(performance.now()),
        transferBytes: res.reduce((n, r) => n + r.transferSize, 0),
        resources: res.map((r) => ({ name: r.name, transfer: r.transferSize })),
      };
      // Second wave: MAINTAINERS sections and kbuild for the inspector and the Owners overlay.
      void track(pack.detail(data.tree)).then(() => {
        state.detail = true;
        shell.refreshData();
        (shell.overlay("owners") as { refresh?: () => void } | undefined)?.refresh?.();
      }, (err) => console.error("detail failed", err));
      // T25: T21's initcall edges (do_one_initcall -> each initcall, console_init -> each
      // console initcall) join the call data at startup, so the graph, roads and inspector
      // expand do_one_initcall without the Initcalls overlay on. 135 KB gz, after the first view.
      void track(installInitcallEdges(pack, data)).then((n) => { if (n) shell.refreshData(); },
        (err) => console.error("initcall edges failed", err));
    }),
  );
}

main().catch((err) => {
  console.error(err);
  const root = document.getElementById("app");
  if (root) root.textContent = "Kernel City failed to start: " + String(err);
});
