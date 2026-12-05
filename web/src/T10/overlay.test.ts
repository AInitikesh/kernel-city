// The overlay against T4's real CityScene (with a fake WebGL-free view, as in
// T4's own slot.test.ts) and a minimal ShellContext over T5's Store and DataIndex.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { CallsDoc, LayoutDoc, SymbolsDoc, TreeDoc } from "../shared/contracts";
import { CityModel } from "../T4/cityModel";
import type { CityView, CityViewOptions } from "../T4/cityView";
import { CityScene } from "../T4/slot";
import { DataIndex } from "../T5/data";
import { Store } from "../T5/store";
import type { Command, SceneSlot, ShellContext } from "../T5/types";
import { RoadsOverlay } from "./overlay";
import { createOverlay } from "./slot";

const fx = (name: string) => JSON.parse(readFileSync(join(__dirname, "../../../fixtures/samples", name), "utf8"));
const layout = fx("layout.sample.json") as LayoutDoc;
const data = new DataIndex({
  tree: fx("tree.sample.json") as TreeDoc, layout,
  symbols: fx("symbols.sample.json") as SymbolsDoc, calls: fx("calls.sample.json") as CallsDoc, source: "fixtures",
});

function fakeCity() {
  let invalidations = 0;
  const factory = (_el: HTMLElement, l: LayoutDoc, opts: CityViewOptions): CityView => {
    const scene = new THREE.Scene();
    const model = new CityModel(l);
    if (opts.overlays) scene.add(opts.overlays);
    return {
      model, scene, on: () => () => {}, resize: () => {}, setLayout: () => {}, flyTo: () => {}, flyToDistrict: () => {},
      resetView: () => {}, invalidate: () => { invalidations++; }, dispose: () => { opts.overlays?.removeFromParent(); },
      stats: () => ({ fps: 0, frameMs: 0, drawCalls: 0, triangles: 0, instances: 0, buildings: 0 }),
    } as unknown as CityView;
  };
  const city = new CityScene({}, factory);
  city.mount({} as HTMLElement);
  city.setLayout(layout);
  return { city, invalidations: () => invalidations };
}

function fakeCtx(sceneRef: { s: SceneSlot | null }) {
  const store = new Store();
  const cmds = new Map<string, Command>();
  const ctx: ShellContext = {
    data, store,
    select: (sel) => store.set({ selection: sel }),
    scene: () => sceneRef.s,
    registerCommand: (c) => { cmds.set(c.id, c); return () => { cmds.delete(c.id); }; },
  };
  return { ctx, store, cmds };
}

describe("T10 roads overlay in the T4 city", () => {
  it("createOverlay is the roads OverlaySlot with key R", () => {
    const o = createOverlay();
    expect(o.id).toBe("roads");
    expect(o.key).toBe("R");
  });

  it("draws for the selection, expands and collapses hops, never touches building colours", () => {
    const { city } = fakeCity();
    const ref = { s: city as SceneSlot | null };
    const { ctx, store, cmds } = fakeCtx(ref);
    const model = city.view()!.model;
    const before = Array.from({ length: model.index.count }, (_, i) => model.getColor(i).getHex());

    const o = new RoadsOverlay();
    o.setEnabled(true, ctx);
    expect(city.overlays.children).toContain(o.layer.group);
    expect(o.summary).toBeNull(); // nothing selected yet
    expect(cmds.has("roads-expand") && cmds.has("roads-collapse")).toBe(true);

    store.set({ selection: { kind: "symbol", id: "fs/read_write.c:vfs_read" } });
    expect(o.summary!.hops).toBe(1);
    expect(o.summary!.dashed).toBe(0);
    cmds.get("roads-expand")!.run();
    expect(o.summary!.hops).toBe(2);
    expect(o.summary!.dashed).toBeGreaterThan(0); // new_sync_read -> f_op->read_iter
    expect(o.layer.stats.dashed).toBe(o.summary!.dashed);
    cmds.get("roads-collapse")!.run();
    expect(o.summary!.hops).toBe(1);

    cmds.get("roads-expand")!.run();
    store.set({ selection: { kind: "file", path: "mm/readahead.c" } });
    expect(o.summary!.hops).toBe(1); // new selection resets hops
    expect(o.summary!.drawn).toBeGreaterThan(0);

    const after = Array.from({ length: model.index.count }, (_, i) => model.getColor(i).getHex());
    expect(after).toEqual(before);

    o.setEnabled(false, ctx);
    expect(city.overlays.children).not.toContain(o.layer.group);
    expect(cmds.size).toBe(0);
    expect(o.layer.stats.segments).toBe(0);
    store.set({ selection: { kind: "file", path: "fs/read_write.c" } });
    expect(o.summary).toBeNull(); // unsubscribed
  });

  it("hover previews when nothing is selected", () => {
    const { city } = fakeCity();
    const { ctx, store } = fakeCtx({ s: city });
    const o = new RoadsOverlay();
    o.setEnabled(true, ctx);
    store.set({ hover: { kind: "file", path: "fs/ext4/file.c" } });
    expect(o.summary?.focus).toEqual({ kind: "file", path: "fs/ext4/file.c" });
    store.set({ hover: null });
    expect(o.summary).toBeNull();
  });

  it("survives a remount and a switch to a non-city view", () => {
    const { city } = fakeCity();
    const ref = { s: city as SceneSlot | null };
    const { ctx, store } = fakeCtx(ref);
    const o = new RoadsOverlay();
    o.setEnabled(true, ctx);
    store.set({ selection: { kind: "file", path: "fs/read_write.c" } });
    const drawn = o.summary!.drawn;

    city.unmount();
    city.mount({} as HTMLElement); // new view: onView re-runs and redraws
    expect(o.summary!.drawn).toBe(drawn);
    expect(city.view()!.scene.children).toContain(city.overlays);

    ref.s = { id: "map" } as SceneSlot; // shell switched to another view, then calls setEnabled(true) again
    o.setEnabled(true, ctx);
    expect(city.overlays.children).not.toContain(o.layer.group);
    ref.s = city;
    o.setEnabled(true, ctx);
    expect(city.overlays.children).toContain(o.layer.group);
    expect(city.overlays.children.filter((c) => c === o.layer.group).length).toBe(1);
  });
});
