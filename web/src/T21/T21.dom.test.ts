// @vitest-environment happy-dom
// T21: the Boot: initcalls overlay inside the real T5 shell, with every other
// pane and overlay on (as in T18's key-map test, plus this one).
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { InitcallsDoc, LayoutDoc, TreeDoc } from "../shared/contracts";
import type { ScenePick, SceneSlot } from "../shared/scene";
import { DataIndex } from "../T5/data";
import { formatCombo } from "../T5/keymap";
import { createShell, type Shell } from "../T5/shell";
import type { Command, OverlaySlot, ViewId } from "../T5/types";
import { createSourcePane } from "../T9/pane";
import { createScenes } from "../T11/slot";
import { createOverlay as roads } from "../T10/slot";
import { createOverlay as config } from "../T12/slot";
import { createOverlay as trace } from "../T13/slot";
import { createOverlay as context } from "../T14/slot";
import { createOverlay as history } from "../T15/slot";
import { createOverlay as owners } from "../T16/slot";
import { ShardedDataIndex } from "../T17/index";
import { Pack, type PartFetcher } from "../T17/loader";
import { InitcallsOverlay } from "./overlay";
import { createOverlay as initcalls } from "./slot";

const ROOT = join(__dirname, "../../..");
const json = <T>(p: string): T => JSON.parse(readFileSync(join(ROOT, p), "utf8")) as T;
const docs = () => ({
  tree: json<TreeDoc>("fixtures/samples/tree.sample.json"),
  layout: json<LayoutDoc>("fixtures/samples/layout.sample.json"),
  symbols: json("fixtures/samples/symbols.sample.json"),
  calls: json("fixtures/samples/calls.sample.json"),
  source: "fixtures",
}) as ConstructorParameters<typeof DataIndex>[0];

class FakeScene implements SceneSlot {
  readonly id = "fake-city";
  mount(el: HTMLElement) { el.append(document.createElement("canvas")); }
  unmount() {}
  resize() {}
  setLayout() {}
  highlight(_p: ScenePick | null) {}
  focus() {}
  home() {}
  onPick() { return () => {}; }
}

let shell: Shell | null = null;
afterEach(() => { shell?.destroy(); shell = null; location.hash = ""; document.body.replaceChildren(); });

function make(overlays: OverlaySlot[], data: DataIndex = new DataIndex(docs())) {
  const root = document.createElement("div");
  document.body.append(root);
  const scenes: Partial<Record<ViewId, SceneSlot>> = { city: new FakeScene(), ...createScenes() };
  shell = createShell({ root, data, scenes, panes: [createSourcePane()], overlays });
  return { shell, root };
}
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const commands = (s: Shell): Command[] => (s as unknown as { commands: Command[] }).commands;
const sampleLoader = async () => json<InitcallsDoc>("fixtures/samples/initcalls.sample.json");

describe("T21 Boot: initcalls overlay (happy-dom)", () => {
  it("lists the initcalls by level and a click selects the row's file or symbol", async () => {
    const ov = new InitcallsOverlay(sampleLoader);
    const { shell, root } = make([ov]);
    shell.toggleOverlay("initcalls");
    await tick(10);
    const panel = root.querySelector('[data-testid="kc-initcalls"]')!;
    expect(panel).toBeTruthy();
    expect(shell.overlayHost().contains(panel)).toBe(true);
    const rows = panel.querySelectorAll(".kc-t21-row");
    expect(rows.length).toBe(json<InitcallsDoc>("fixtures/samples/initcalls.sample.json").initcalls.length);
    const heads = [...panel.querySelectorAll(".kc-t21-lv")].map((e) => e.textContent!);
    expect(heads[0]).toMatch(/^early/);
    expect(heads.some((t) => t.startsWith("6 device"))).toBe(true);
    // ext4_init_fs: the fixture symbols lack it, so the row selects fs/ext4/super.c
    const ext4 = [...rows].find((r) => r.querySelector(".kc-t21-fn")!.textContent === "ext4_init_fs") as HTMLElement;
    ext4.click();
    expect(shell.store.get().selection).toEqual({ kind: "file", path: "fs/ext4/super.c" });
    expect(ext4.classList.contains("kc-on")).toBe(true);
    // J steps to the next initcall in run order
    const next = ov.model!.step(ov.current, 1);
    commands(shell).find((c) => c.id === "initcalls-next")!.run();
    expect(ov.current).toBe(next);
    // turning it off removes the panel and its commands
    shell.toggleOverlay("initcalls");
    expect(root.querySelector('[data-testid="kc-initcalls"]')).toBeNull();
    expect(commands(shell).some((c) => c.id === "initcalls-next")).toBe(false);
  });

  it("filters rows", async () => {
    const ov = new InitcallsOverlay(sampleLoader);
    const { shell, root } = make([ov]);
    shell.toggleOverlay("initcalls");
    await tick(10);
    const input = root.querySelector<HTMLInputElement>(".kc-t21-filter")!;
    input.value = "ext4";
    input.dispatchEvent(new Event("input"));
    const fns = [...root.querySelectorAll(".kc-t21-row .kc-t21-fn")].map((e) => e.textContent);
    expect(fns).toContain("ext4_init_fs");
    expect(fns.every((f) => typeof f === "string")).toBe(true);
    expect(fns.length).toBeLessThan(10);
  });

  it("no key is bound twice in any view with every pane and overlay on, initcalls included", async () => {
    const { shell } = make([roads(), config(), trace(), context(), history(), owners(), new InitcallsOverlay(sampleLoader)]);
    shell.togglePane("source");
    for (const o of ["roads", "config", "trace", "context", "history", "owners", "initcalls"]) shell.toggleOverlay(o);
    await tick(10);
    for (const view of ["city", "map", "graph"] as ViewId[]) {
      shell.setView(view);
      await tick(10);
      const seen = new Map<string, string>();
      const dups: string[] = [];
      for (const c of commands(shell)) {
        if (!c.key) continue;
        const k = formatCombo(c.key, false);
        if (seen.has(k)) dups.push(`${view}: ${k} is ${seen.get(k)} and ${c.id}`);
        else seen.set(k, c.id);
      }
      expect(dups).toEqual([]);
      expect(seen.get("N")).toBe("overlay-initcalls");
      expect(seen.get("J")).toBe("initcalls-next");
      expect(seen.get("Shift+K")).toBe("initcalls-prev-level");
    }
  });

  it("loads the document from T17's pack when the data index has one", async () => {
    const fsFetcher = (dir: string): PartFetcher => async (name) => new Uint8Array(await readFile(join(dir, name)));
    const pack = new Pack(fsFetcher(join(__dirname, "../T17/fixture-pkg")), "fixtures (packed)");
    const doc = await pack.initcalls();
    expect(doc?.contract).toBe("initcalls");
    const data = new ShardedDataIndex(await pack.docs(), pack);
    const { shell, root } = make([initcalls()], data);
    shell.toggleOverlay("initcalls");
    await tick(50);
    expect(root.querySelectorAll(".kc-t21-row").length).toBe(doc!.initcalls.length);
  });
});
