// @vitest-environment happy-dom
// T18: DOM tests of the integrated shell (T5) with the real panes, scenes and
// overlays plugged in, on the fixtures. Checks the integration hooks
// (SceneSlot.attach, ctx.overlay, the overlay host, refreshData, prepare) and
// that no key is bound twice in any view.
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { LayoutDoc, TreeDoc } from "../shared/contracts";
import type { ScenePick, SceneSlot } from "../shared/scene";
import { DataIndex } from "../T5/data";
import { formatCombo } from "../T5/keymap";
import { createShell, type Shell } from "../T5/shell";
import type { Command, OverlaySlot, ViewId } from "../T5/types";
import { createSourcePane } from "../T9/pane";
import { ShardedDataIndex } from "../T17/index";
import { Pack, type PartFetcher } from "../T17/loader";
import { createScenes } from "../T11/slot";
import { createOverlay as roads } from "../T10/slot";
import { createOverlay as config } from "../T12/slot";
import { createOverlay as trace } from "../T13/slot";
import { createOverlay as context } from "../T14/slot";
import { createOverlay as history } from "../T15/slot";
import { createOverlay as owners } from "../T16/slot";
import { InitcallsOverlay } from "../T21/overlay";
import { DriversPane } from "../T22/pane";
import type { DriversDoc, InitcallsDoc } from "../shared/contracts";
import { attachTours, TOUR_KEYS } from "../T24/slot";

const ROOT = join(__dirname, "../../..");
const json = <T>(p: string): T => JSON.parse(readFileSync(join(ROOT, p), "utf8")) as T;
const docs = () => ({
  tree: json<TreeDoc>("fixtures/samples/tree.sample.json"),
  layout: json<LayoutDoc>("fixtures/samples/layout.sample.json"),
  symbols: json("fixtures/samples/symbols.sample.json"),
  calls: json("fixtures/samples/calls.sample.json"),
  source: "fixtures",
}) as ConstructorParameters<typeof DataIndex>[0];

/** A WebGL-free city scene: records what the shell asks of it. */
class FakeScene implements SceneSlot {
  readonly id = "fake-city";
  el: HTMLElement | null = null;
  attached: unknown[] = [];
  highlights: (ScenePick | null)[] = [];
  mount(el: HTMLElement) { this.el = el; const c = document.createElement("canvas"); el.append(c); }
  unmount() { this.el = null; }
  attach(ctx: unknown) { this.attached.push(ctx); }
  resize() {}
  setLayout() {}
  highlight(p: ScenePick | null) { this.highlights.push(p); }
  focus() {}
  home() {}
  onPick() { return () => {}; }
}

// T25: T21's initcalls overlay and T22's Drivers pane, on their fixture samples.
const initcalls = () => new InitcallsOverlay(async () => json<InitcallsDoc>("fixtures/samples/initcalls.sample.json"));
const drivers = () => new DriversPane(async () => json<DriversDoc>("fixtures/samples/drivers.sample.json"));
const overlays = (): OverlaySlot[] => [roads(), config(), trace(), context(), history(), owners(), initcalls()];
let shell: Shell | null = null;
afterEach(() => { shell?.destroy(); shell = null; location.hash = ""; });

function make(data: DataIndex = new DataIndex(docs()), opts: Partial<Parameters<typeof createShell>[0]> = {}) {
  const root = document.createElement("div");
  document.body.append(root);
  const city = new FakeScene();
  const scenes: Partial<Record<ViewId, SceneSlot>> = { city, ...createScenes() };
  shell = createShell({ root, data, scenes, panes: [createSourcePane(), drivers()], overlays: overlays(), ...opts });
  return { shell, city, root };
}

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const commands = (s: Shell): Command[] => (s as unknown as { commands: Command[] }).commands;

describe("T18 shell integration (happy-dom)", () => {
  it("renders the frame, the overlay host and the inspector for a selection", () => {
    const { shell, root } = make();
    expect(root.querySelector('[data-testid="kc-shell"]')).toBeTruthy();
    const host = shell.overlayHost();
    expect(host.classList.contains("kc-overlay-host")).toBe(true);
    expect(root.querySelector('[data-testid="kc-scene"]')!.contains(host)).toBe(true);
    shell.select({ kind: "symbol", id: "fs/ext4/file.c:ext4_file_read_iter" });
    const insp = root.querySelector('[data-testid="kc-inspector"]')!.textContent!;
    expect(insp).toContain("ext4_file_read_iter()");
    expect(root.querySelector(".kc-crumbs")!.textContent).toContain("ext4_file_read_iter()");
    expect(location.hash).toContain("sym=fs/ext4/file.c:ext4_file_read_iter");
  });

  it("calls SceneSlot.attach after every mount and keeps the host across view switches", () => {
    const { shell, city } = make();
    expect(city.attached).toEqual([shell]);
    shell.setView("graph");
    expect(shell.scene()!.id).toBe("graph-2d");
    expect(shell.overlayHost().isConnected).toBe(true);
    shell.setView("city");
    expect(city.attached).toEqual([shell, shell]);
    expect(city.el!.lastElementChild).toBe(shell.overlayHost());
  });

  it("exposes overlays by id", () => {
    const { shell } = make();
    expect(shell.overlay("roads")?.label).toBe("Roads");
    expect(shell.overlay("history")?.id).toBe("history");
    expect(shell.overlay("nope")).toBeUndefined();
  });

  it("palette: typing searches, Enter selects", async () => {
    const { shell, root } = make();
    shell.openPalette("");
    const input = root.querySelector<HTMLInputElement>(".kc-palette-input")!;
    input.value = "ext4_file_read_iter";
    input.dispatchEvent(new Event("input"));
    const first = root.querySelector(".kc-pal-item")!.textContent!;
    expect(first).toContain("ext4_file_read_iter()");
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(shell.store.get().selection).toEqual({ kind: "symbol", id: "fs/ext4/file.c:ext4_file_read_iter" });
    expect(shell.store.get().palette).toBe(false);
  });

  it("palette lists symbolNames instead of the loaded symbols when given", async () => {
    const names = [{ id: "fs/ext4/file.c:ext4_file_read_iter", name: "ext4_file_read_iter", file: "fs/ext4/file.c", start_line: 1 }];
    const { shell, root } = make(undefined, { symbolNames: async () => names });
    shell.openPalette("@");
    await tick();
    const items = [...root.querySelectorAll(".kc-pal-item")].map((e) => e.textContent);
    expect(items).toEqual(["fnext4_file_read_iter()fs/ext4/file.c:1"]);
  });

  it("a disabled command does not swallow its key", () => {
    const { shell } = make();
    let ran = 0;
    shell.registerCommand({ id: "a", title: "a", key: "Q", enabled: () => false, run: () => {} });
    shell.registerCommand({ id: "b", title: "b", key: "Q", run: () => ran++ });
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "q" }));
    expect(ran).toBe(1);
  });

  it("no key is bound twice in any view, with every pane and overlay on", async () => {
    const { shell } = make();
    // T24: the Tours panel and its step keys (registered for the whole session).
    const tours = attachTours(shell);
    await tours.ready();
    shell.showPanel("tours");
    for (const o of ["roads", "config", "trace", "context", "history", "owners", "initcalls"]) shell.toggleOverlay(o);
    // Only one pane is open at a time: check with the source pane, then with T22's Drivers pane.
    for (const pane of ["source", "drivers"]) {
      shell.togglePane(pane);
      await tick(10);
      for (const view of ["city", "map", "graph"] as ViewId[]) {
        shell.setView(view);
        await tick(10);
        const seen = new Map<string, string>();
        const dups: string[] = [];
        for (const c of commands(shell)) {
          if (!c.key) continue;
          const k = formatCombo(c.key, false);
          if (seen.has(k)) dups.push(`${pane}/${view}: ${k} is ${seen.get(k)} and ${c.id}`);
          else seen.set(k, c.id);
        }
        expect(dups).toEqual([]);
        // The clashes T18 resolved stay resolved.
        if (pane === "source") expect(seen.get("[")).toBe("src-prev-fn");
        expect(seen.get(",")).toBe("trace-prev");
        expect(seen.get("Shift+Left")).toBe("history-prev");
        expect(seen.get("{")).toBe("roads-collapse");
        // T21 (initcalls overlay) and T22 (Drivers pane) keys are in the map (T25).
        expect(seen.get("N")).toBe("overlay-initcalls");
        expect(seen.get("J")).toBe("initcalls-next");
        expect(seen.get("K")).toBe("initcalls-prev");
        expect(seen.get("V")).toBe("pane-drivers");
        if (pane === "drivers") expect(seen.get("Shift+V")).toBe("drivers-graph");
        // T24's keys: Tours panel and step controls.
        expect(seen.get(formatCombo(TOUR_KEYS.panel, false))).toBe("tours");
        expect(seen.get(formatCombo(TOUR_KEYS.next, false))).toBe("tours-next");
        expect(seen.get(formatCombo(TOUR_KEYS.prev, false))).toBe("tours-prev");
        expect(seen.get(formatCombo(TOUR_KEYS.exit, false))).toBe("tours-exit");
      }
    }
  });
});

describe("T18 shell on T17's sharded index (happy-dom)", () => {
  const fsFetcher = (dir: string): PartFetcher => async (name) => new Uint8Array(await readFile(join(dir, name)));
  const packed = async () => {
    const pack = new Pack(fsFetcher(join(__dirname, "../T17/fixture-pkg")), "fixtures (packed)");
    return new ShardedDataIndex(await pack.docs(), pack);
  };

  it("prepare loads a symbol's shard before selecting it; refreshData re-renders", async () => {
    const data = await packed();
    const id = "fs/ext4/file.c:ext4_file_read_iter";
    expect(data.symbol(id)).toBeUndefined();
    const { shell, root } = make(data, { prepare: (sel) => (sel?.kind === "symbol" ? data.ensureSymbols([sel.id]) : Promise.resolve()) });
    shell.select({ kind: "symbol", id });
    expect(shell.store.get().selection).toBeNull(); // not yet: its shard is loading
    await tick(50);
    expect(shell.store.get().selection).toEqual({ kind: "symbol", id });
    expect(root.querySelector(".kc-crumbs")!.textContent).toContain("ext4_file_read_iter()");

    shell.select({ kind: "file", path: "mm/filemap.c" });
    const before = root.querySelector('[data-testid="kc-inspector"]')!.textContent!;
    await data.ensureFiles(["mm/filemap.c"]);
    shell.refreshData();
    const after = root.querySelector('[data-testid="kc-inspector"]')!.textContent!;
    expect(after).not.toEqual(before);
    expect(after).toContain("Functions (122)");
    expect(after).toContain("page_cache_delete()");
  });

  it("a view link to a symbol in an unloaded shard is kept (prepare runs before the check)", async () => {
    const data = await packed();
    location.hash = "#sym=fs/ext4/file.c:ext4_file_read_iter";
    const { shell } = make(data, { prepare: (sel) => (sel?.kind === "symbol" ? data.ensureSymbols([sel.id]) : Promise.resolve()) });
    await tick(50);
    expect(shell.store.get().selection).toEqual({ kind: "symbol", id: "fs/ext4/file.c:ext4_file_read_iter" });
  });

  it("an invented symbol in a link still selects nothing", async () => {
    const data = await packed();
    location.hash = "#sym=fs/ext4/file.c:ext4_invented_fn";
    const { shell } = make(data, { prepare: (sel) => (sel?.kind === "symbol" ? data.ensureSymbols([sel.id]) : Promise.resolve()) });
    await tick(50);
    expect(shell.store.get().selection).toBeNull();
  });
});
