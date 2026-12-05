// The overlay against T4's real CityScene (WebGL-free fake view, as in T4/T10
// tests) and a minimal ShellContext over T5's Store and DataIndex.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { CallsDoc, LayoutDoc, SymbolsDoc, TraceOverlay, TreeDoc } from "../shared/contracts";
import { CityModel } from "../T4/cityModel";
import type { CityView, CityViewOptions } from "../T4/cityView";
import { CityScene } from "../T4/slot";
import { DataIndex } from "../T5/data";
import { Store } from "../T5/store";
import type { Command, SceneSlot, ShellContext } from "../T5/types";
import { BASE_RATE, TraceOverlaySlot } from "./overlay";
import { createOverlay } from "./slot";
import { bundledTraces, type TraceEntry } from "./traces";

const root = join(__dirname, "../../..");
const fx = (name: string) => JSON.parse(readFileSync(join(root, "fixtures/samples", name), "utf8"));
const layout = fx("layout.sample.json") as LayoutDoc;
const data = new DataIndex({
  tree: fx("tree.sample.json") as TreeDoc, layout,
  symbols: fx("symbols.sample.json") as SymbolsDoc, calls: fx("calls.sample.json") as CallsDoc, source: "fixtures",
});
const doc = JSON.parse(readFileSync(join(root, "data/overlay/trace-synthetic-ext4-read.json"), "utf8")) as TraceOverlay;
const entry: TraceEntry = { file: "trace-synthetic-ext4-read.json", load: async () => doc };

function fakeCity() {
  const hooks = new Set<(dt: number) => boolean | void>();
  const flights: string[] = [];
  const factory = (_el: HTMLElement, l: LayoutDoc, opts: CityViewOptions): CityView => {
    const scene = new THREE.Scene();
    const model = new CityModel(l);
    if (opts.overlays) scene.add(opts.overlays);
    return {
      model, scene, on: () => () => {}, resize: () => {}, setLayout: () => {}, flyTo: (p: string) => { flights.push(p); },
      flyToDistrict: () => {}, resetView: () => {}, invalidate: () => {}, dispose: () => { opts.overlays?.removeFromParent(); },
      onBeforeFrame: (fn: (dt: number) => boolean | void) => { hooks.add(fn); return () => hooks.delete(fn); },
      stats: () => ({ fps: 0, frameMs: 0, drawCalls: 0, triangles: 0, instances: 0, buildings: 0 }),
    } as unknown as CityView;
  };
  const city = new CityScene({}, factory);
  city.mount({} as HTMLElement);
  city.setLayout(layout);
  const frame = (dt: number) => { for (const h of [...hooks]) h(dt); };
  return { city, frame, hooks, flights };
}

function fakeCtx(scene: SceneSlot | null) {
  const store = new Store();
  const cmds = new Map<string, Command>();
  const ctx: ShellContext = {
    data, store,
    select: (sel) => store.set({ selection: sel }),
    scene: () => scene,
    registerCommand: (c) => { cmds.set(c.id, c); return () => { cmds.delete(c.id); }; },
  };
  return { ctx, store, cmds };
}

async function enabled() {
  const c = fakeCity();
  const s = fakeCtx(c.city);
  const o = new TraceOverlaySlot([entry]);
  o.setEnabled(true, s.ctx);
  await new Promise((r) => setTimeout(r, 0));
  return { ...c, ...s, o };
}

describe("T13 trace overlay in the T4 city", () => {
  it("createOverlay is the trace OverlaySlot with key T, and the committed trace is bundled", () => {
    const o = createOverlay();
    expect(o.id).toBe("trace");
    expect(o.key).toBe("T");
    expect(bundledTraces().map((t) => t.file)).toContain("trace-synthetic-ext4-read.json");
  });

  it("loads the first trace, draws the route, never touches building colours", async () => {
    const { city, o, cmds } = await enabled();
    const model = city.view()!.model;
    const before = Array.from({ length: model.index.count }, (_, i) => model.getColor(i).getHex());
    expect(o.replay?.synthetic).toBe(true);
    expect(city.overlays.children).toContain(o.layer.group);
    expect([...cmds.keys()].sort()).toEqual(["trace-next", "trace-next-file", "trace-play", "trace-prev", "trace-prev-file"]);
    o.seek(o.replay!.length - 1);
    expect(o.layer.routed.length).toBeGreaterThan(5);
    expect(o.layer.roads.stats.dashed).toBeGreaterThan(0); // synthetic: unproven calls stay dashed
    expect(o.layer.missing).toBe(0); // every file on the route is a fixture building
    const after = Array.from({ length: model.index.count }, (_, i) => model.getColor(i).getHex());
    expect(after).toEqual(before);
  });

  it("stepping selects the function, moves the beacon and the current call", async () => {
    const { o, cmds, store, city } = await enabled();
    cmds.get("trace-next")!.run();
    expect(o.step).toBe(1);
    expect(store.get().selection).toEqual({ kind: "symbol", id: "fs/read_write.c:vfs_read" });
    expect(o.layer.beacon.visible).toBe(true);
    const i = city.view()!.model.indexOf("fs/read_write.c");
    expect(o.layer.beacon.position.x).toBeCloseTo(city.view()!.model.roofOf(i).x);
    expect(o.layer.marker.visible).toBe(true); // ksys_read -> vfs_read
    cmds.get("trace-prev")!.run();
    expect(o.step).toBe(0);
    cmds.get("trace-next-file")!.run();
    expect(o.replay!.fileAt(o.step)).not.toBe("fs/read_write.c");
    expect(store.get().selection).toEqual({ kind: "symbol", id: o.replay!.symbols[o.step] });
  });

  it("plays through frame hooks without selecting, and selects on pause", async () => {
    const { o, store, frame, hooks } = await enabled();
    o.play();
    expect(o.playing).toBe(true);
    expect(hooks.size).toBe(1);
    frame(2.5 / BASE_RATE); // 2.5 steps at speed 1
    expect(o.step).toBe(2);
    expect(store.get().selection).toBeNull();
    o.pause();
    expect(hooks.size).toBe(0);
    expect(store.get().selection).toEqual({ kind: "symbol", id: o.replay!.symbols[2] });
    // Plays to the end and stops by itself.
    o.speed = 64;
    o.play();
    for (let k = 0; k < 20; k++) frame(0.1);
    expect(o.playing).toBe(false);
    expect(o.step).toBe(o.replay!.length - 1);
  });

  it("follow camera flies when the file changes", async () => {
    const { o, flights } = await enabled();
    o.follow = true;
    o.jumpFile(1);
    expect(flights.at(-1)).toBe(o.replay!.fileAt(o.step));
  });

  it("disabling removes the group and commands; a bad document is reported, not drawn", async () => {
    const { o, ctx, cmds, city } = await enabled();
    o.fail(new Error("x"));
    expect(o.replay).toBeNull();
    expect(o.error).toBe("x");
    expect(() => o.setTrace({ contract: "overlay", schema_version: "1.0.0", overlay: "churn" } as unknown as TraceOverlay, "bad")).toThrow();
    o.setEnabled(false, ctx);
    expect(city.overlays.children).not.toContain(o.layer.group);
    expect(cmds.size).toBe(0);
  });

  it("does nothing in a view that is not the city", () => {
    const { ctx, cmds } = fakeCtx(null);
    const o = new TraceOverlaySlot([entry]);
    o.setEnabled(true, ctx);
    expect(cmds.size).toBe(5);
    expect(o.layer.group.parent).toBeNull();
  });
});
