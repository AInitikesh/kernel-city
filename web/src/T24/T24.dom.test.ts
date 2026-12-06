// @vitest-environment happy-dom
// T24: the Tours panel in the real T5 shell, on the fixtures (no data/ needed):
// panel and button, the tour list, a deep link, next / back through history,
// exit restoring the user's overlays, and the keys.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { LayoutDoc, TreeDoc } from "../shared/contracts";
import type { ScenePick, SceneSlot } from "../shared/scene";
import { DataIndex } from "../T5/data";
import { createShell, type Shell } from "../T5/shell";
import type { ViewId } from "../T5/types";
import { createScenes } from "../T11/slot";
import { createOverlay as roads } from "../T10/slot";
import { createOverlay as owners } from "../T16/slot";
import { attachTours } from "./slot";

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
  focused: ScenePick[] = [];
  mount(el: HTMLElement) { el.append(document.createElement("canvas")); }
  unmount() {}
  resize() {}
  setLayout() {}
  highlight() {}
  focus(p: ScenePick) { this.focused.push(p); }
  home() {}
  onPick() { return () => {}; }
}

let shell: Shell | null = null;
const handles: { dispose(): void }[] = [];
afterEach(() => { handles.splice(0).forEach((x) => x.dispose()); shell?.destroy(); shell = null; history.replaceState(null, "", "#"); });
const attach = (s: Shell) => { const t = attachTours(s); handles.push(t); return t; };
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function make() {
  const root = document.createElement("div");
  document.body.append(root);
  const city = new FakeScene();
  const scenes: Partial<Record<ViewId, SceneSlot>> = { city, ...createScenes() };
  shell = createShell({ root, data: new DataIndex(docs()), scenes, overlays: [roads(), owners()] });
  return { shell, root, city };
}

describe("T24 Tours in the shell (happy-dom, fixtures)", () => {
  it("adds a Tours button and side panel; the panel lists the tours, data-only ones disabled in fixture mode", async () => {
    const { shell, root } = make();
    const tours = attach(shell);
    const btn = root.querySelector('.kc-side-btn[data-panel="tours"]') as HTMLButtonElement;
    expect(btn).toBeTruthy();
    expect(btn.getAttribute("aria-keyshortcuts")).toBe("G");
    btn.click();
    expect(shell.openPanel()).toBe("tours");
    const app = await tours.ready();
    await tick(20);
    const cards = [...root.querySelectorAll(".kc-t24-tour")] as HTMLElement[];
    expect(cards.map((c) => c.dataset.tour)).toEqual(["boot-arm64", "driver-virtio-mmio", "initcall-levels", "rootfs", "read-path"]);
    const startOf = (id: string) => cards.find((c) => c.dataset.tour === id)!.querySelector("button") as HTMLButtonElement;
    expect(startOf("boot-arm64").disabled).toBe(true);
    expect(startOf("read-path").disabled).toBe(false);
    expect(app.runner.running).toBe(false);
    btn.click();
    expect(shell.openPanel()).toBe(null);
  });

  it("runs a tour: step card, selection, view, link keys, next/back, exit restores overlays", async () => {
    const { shell, root, city } = make();
    shell.toggleOverlay("owners");
    const app = await attach(shell).ready();
    await app.start("read-path");
    expect(shell.store.get().selection).toEqual({ kind: "symbol", id: "fs/read_write.c:ksys_read" });
    expect(shell.store.get().view).toBe("graph");
    expect(location.hash).toContain("tour=read-path");
    expect(location.hash).toContain("step=1");
    const card = () => root.querySelector('[data-testid="kc-t24-step"]') as HTMLElement;
    expect(card().dataset.step).toBe("1");
    expect(card().querySelector(".kc-t24-evidence")).toBeNull();
    expect(root.querySelector('.kc-t24-edge[data-style="solid"]')).toBeTruthy();
    (root.querySelector('[data-testid="kc-t24-next"]') as HTMLButtonElement).click();
    await app.runner.settled;
    expect(card().dataset.step).toBe("2");
    expect(shell.store.get().pane).toBe(null); // no source pane registered in this shell
    await app.runner.next();
    expect(root.querySelector('.kc-t24-edge[data-style="dashed"]')).toBeTruthy();
    // A hash change to an earlier step (what Back does) steps back through the tour.
    // (happy-dom's history.back() is unreliable; the browser walk checks real Back.)
    const prevLink = location.hash.replace(/sym=[^&]*/, "sym=fs/read_write.c:vfs_read").replace("step=3", "step=2");
    location.hash = prevLink;
    await tick(30);
    await app.runner.settled;
    expect(app.runner.index).toBe(1);
    // Last step: city view, roads + trace overlays requested; trace isn't registered here (noted).
    await app.runner.go(5);
    expect(shell.store.get().view).toBe("city");
    expect(shell.store.get().overlays).toEqual({ owners: true, roads: true });
    expect(app.runner.notes.join()).toContain("overlay trace is not available");
    expect(city.focused.length).toBeGreaterThan(0);
    (root.querySelector('[data-testid="kc-t24-finish"]') as HTMLButtonElement).click();
    await tick(10);
    expect(app.runner.running).toBe(false);
    expect(shell.store.get().overlays).toEqual({ owners: true });
    expect(location.hash).not.toContain("tour=");
  });

  it("a deep link starts the tour at its step without a history entry", async () => {
    history.replaceState(null, "", "#tour=read-path&step=4");
    const { shell } = make();
    const before = history.length;
    const tours = attach(shell);
    const app = await tours.ready();
    await tick(30);
    await app.runner.settled;
    expect(app.runner.index).toBe(3);
    expect(shell.store.get().selection).toEqual({ kind: "symbol", id: "fs/ext4/file.c:ext4_file_read_iter" });
    expect(history.length).toBe(before);
    expect(location.hash).toMatch(/sym=fs\/ext4\/file\.c:ext4_file_read_iter.*tour=read-path&step=4/);
  });

  it("keys: G toggles the panel; Shift+N / Shift+P / Shift+G work only while a tour runs", async () => {
    const { shell } = make();
    const app = await attach(shell).ready();
    const key = (k: string, shiftKey = false) => window.dispatchEvent(new KeyboardEvent("keydown", { key: k, shiftKey, bubbles: true }));
    key("g");
    expect(shell.openPanel()).toBe("tours");
    key("N", true);
    expect(app.runner.running).toBe(false);
    await app.start("read-path");
    key("N", true);
    await app.runner.settled;
    expect(app.runner.index).toBe(1);
    key("P", true);
    await app.runner.settled;
    expect(app.runner.index).toBe(0);
    key("G", true);
    await tick(10);
    expect(app.runner.running).toBe(false);
  });
});
