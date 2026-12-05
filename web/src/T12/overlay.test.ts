// The config overlay against T4's real CityScene (with a WebGL-free view, as in
// T4's and T10's slot tests) and a minimal ShellContext over T5's Store and DataIndex.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { ConfigOverlay, LayoutDoc, TreeDoc } from "../shared/contracts";
import { CityModel, TINT_PRIORITY } from "../T4/cityModel";
import type { CityView, CityViewOptions } from "../T4/cityView";
import { CityScene } from "../T4/slot";
import { DataIndex } from "../T5/data";
import { Store } from "../T5/store";
import type { SceneSlot, ShellContext } from "../T5/types";
import { ConfigIndex } from "./configIndex";
import { ConfigOverlaySlot, describeFile, focusPath } from "./overlay";
import { fogged } from "./paint";
import { createOverlay } from "./slot";

const root = join(__dirname, "../../..");
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"));
const layout = json("fixtures/samples/layout.sample.json") as LayoutDoc;
const tree = json("fixtures/samples/tree.sample.json") as TreeDoc;
const committed = json("data/overlay/config-arm64-defconfig.json") as ConfigOverlay;
const data = new DataIndex({ tree, layout, source: "fixtures" });
const treePaths = new Set(tree.files.map((f) => f.path));

/** TEST INPUT, NOT KERNEL DATA: fixture paths with invented module membership (never displayed). */
function testModuleDoc(): ConfigOverlay {
  const files = ["fs/ext4/acl.c", "fs/ext4/file.c", "fs/ext4/inode.c"];
  return {
    ...committed,
    files: [...committed.files.filter((f) => !files.includes(f.path)), ...files.map((path) => ({ path, status: "module" as const, module: "testmod" }))],
    modules: [{ name: "testmod", files }],
  };
}

function fakeCity() {
  const factory = (_el: HTMLElement, l: LayoutDoc, opts: CityViewOptions): CityView => {
    const scene = new THREE.Scene();
    let model = new CityModel(l);
    if (opts.overlays) scene.add(opts.overlays);
    const v = {
      get model() { return model; }, scene, on: () => () => {}, resize: () => {},
      setLayout: (nl: LayoutDoc) => { model = new CityModel(nl); }, flyTo: () => {}, flyToDistrict: () => {},
      resetView: () => {}, invalidate: () => {}, dispose: () => { opts.overlays?.removeFromParent(); },
      stats: () => ({ fps: 0, frameMs: 0, drawCalls: 0, triangles: 0, instances: 0, buildings: 0 }),
    };
    return v as unknown as CityView;
  };
  const city = new CityScene({}, factory);
  city.mount({} as HTMLElement);
  city.setLayout(layout);
  return city;
}

function fakeCtx(scene: SceneSlot | null) {
  const store = new Store();
  const ctx: ShellContext = {
    data, store, select: (sel) => store.set({ selection: sel }), scene: () => scene, registerCommand: () => () => {},
  };
  return { ctx, store };
}

const hexes = (m: CityModel) => Array.from({ length: m.index.count }, (_, i) => m.getColor(i).getHex());

describe("T12 config overlay in the T4 city", () => {
  it("createOverlay is the config OverlaySlot with key B", () => {
    const o = createOverlay();
    expect(o.id).toBe("config");
    expect(o.key).toBe("B");
  });

  it("fogs not_built buildings, adds its group, and restores colours when turned off", async () => {
    const city = fakeCity();
    const { ctx } = fakeCtx(city);
    const model = city.view()!.model;
    const before = hexes(model);
    const o = new ConfigOverlaySlot(async () => committed);
    o.setEnabled(true, ctx);
    await o.ready();
    const cfg = new ConfigIndex(committed);
    expect(city.overlays.children).toContain(o.annexes.group);
    expect(o.summary!.fogged).toBe(cfg.count(model.index.paths).not_built);
    expect(o.summary!.label).toBe("arm64 defconfig");
    const i = model.indexOf("mm/nommu.c");
    expect(model.getColor(i).getHex()).not.toBe(before[i]);
    expect(model.getColor(model.indexOf("mm/filemap.c")).getHex()).toBe(before[model.indexOf("mm/filemap.c")]);

    o.setEnabled(false, ctx);
    expect(city.overlays.children).not.toContain(o.annexes.group);
    expect(hexes(model)).toEqual(before);
  });

  it("fogs over a lower tint layer (T18 priority) and uncovers it when turned off", async () => {
    const city = fakeCity();
    const { ctx } = fakeCtx(city);
    const model = city.view()!.model;
    const k = model.indexOf("mm/nommu.c");
    const green = new THREE.Color(0x00ff00);
    model.setTint("context", TINT_PRIORITY.context, (i) => (i === k ? green : null)); // say T14
    const o = new ConfigOverlaySlot(async () => committed);
    o.setEnabled(true, ctx);
    await o.ready();
    expect(model.tintOrder()).toEqual(["context", "config"]);
    expect(model.getColor(k).getHex()).toBe(fogged(green).getHex());
    // T14 re-tinting later doesn't lift the fog: the stack order decides, not call order.
    model.setTint("context", TINT_PRIORITY.context, (i) => (i === k ? green : null));
    expect(model.getColor(k).getHex()).toBe(fogged(green).getHex());
    o.setEnabled(false, ctx);
    expect(model.getColor(k).getHex()).toBe(0x00ff00);
  });

  it("re-applies after setLayout (new model) and a remount", async () => {
    const city = fakeCity();
    const { ctx } = fakeCtx(city);
    const o = new ConfigOverlaySlot(async () => committed);
    o.setEnabled(true, ctx);
    await o.ready();
    city.setLayout(layout); // new CityModel with base colours
    const m2 = city.view()!.model;
    expect(o.fogModel).toBe(m2);
    expect(m2.hasTint("config")).toBe(true);
    city.unmount();
    city.mount({} as HTMLElement);
    const m3 = city.view()!.model;
    expect(o.fogModel).toBe(m3);
    expect(m3.hasTint("config")).toBe(true);
    expect(o.summary!.fogged).toBe(new ConfigIndex(committed).count(m3.index.paths).not_built);
  });

  it("waits for a city view (map/graph active) and attaches on the next setEnabled", async () => {
    const { ctx } = fakeCtx(null);
    const o = new ConfigOverlaySlot(async () => committed);
    o.setEnabled(true, ctx);
    await o.ready();
    expect(o.summary).toBeNull();
    expect(o.cfg).not.toBeNull();
  });

  it("module annexes light up for the selected module file", async () => {
    const city = fakeCity();
    const { ctx, store } = fakeCtx(city);
    const o = new ConfigOverlaySlot(async () => testModuleDoc());
    o.setEnabled(true, ctx);
    await o.ready();
    expect(o.summary!.annexes).toBe(3);
    expect(o.annexes.focusModule).toBeNull();
    store.set({ selection: { kind: "symbol", id: "fs/ext4/file.c:ext4_file_read_iter" } });
    expect(o.annexes.focusModule).toBe("testmod");
    expect(o.annexes.linkCount).toBe(2);
    store.set({ selection: { kind: "file", path: "mm/filemap.c" } });
    expect(o.annexes.focusModule).toBeNull();
  });

  it("reports a load error in the legend instead of throwing", async () => {
    const { ctx } = fakeCtx(fakeCity());
    const o = new ConfigOverlaySlot(async () => { throw new Error("HTTP 404"); });
    o.setEnabled(true, ctx);
    await o.ready();
    expect(o.legendText()).toMatch(/could not load.*HTTP 404/);
  });
});

describe("legend text (DoD 3: only paths from the tree, names from the overlay)", () => {
  const cfg = new ConfigIndex(committed);

  it("describes a file with its status, reason and Kbuild expression", () => {
    const lines = describeFile("fs/ext4/acl.c", cfg, data.file("fs/ext4/acl.c"));
    expect(lines[0]).toBe("fs/ext4/acl.c: built in (vmlinux)");
    expect(lines.join("\n")).toMatch(/why: in vmlinux\.a/);
    expect(lines.join("\n")).toMatch(/Kbuild: CONFIG_EXT4_FS_POSIX_ACL\s+\(fs\/ext4\/Makefile, ext4\.o\)/);
    expect(describeFile("fs/ext4/ext4.h", cfg, data.file("fs/ext4/ext4.h"))[0]).toMatch(/unknown/);
  });

  it("names modules from the overlay", () => {
    const m = new ConfigIndex(testModuleDoc());
    expect(describeFile("fs/ext4/inode.c", m)[1]).toBe("module testmod.ko (3 source files)");
  });

  it("focus resolves symbols to their file", () => {
    expect(focusPath({ kind: "symbol", id: "fs/read_write.c:vfs_read" }, null)).toEqual({ kind: "file", path: "fs/read_write.c" });
    expect(focusPath(null, { kind: "dir", path: "mm" })).toEqual({ kind: "dir", path: "mm" });
    expect(focusPath(null, null)).toBeNull();
  });

  it("every path the legend can show for a layout building is a tree path", async () => {
    const city = fakeCity();
    const { ctx, store } = fakeCtx(city);
    const o = new ConfigOverlaySlot(async () => committed);
    o.setEnabled(true, ctx);
    await o.ready();
    const pathLike = /\b(?:[a-z0-9_.-]+\/)+[A-Za-z0-9_.-]+\.(?:c|h|S)\b|\b[a-z0-9_-]+\/Makefile\b|\b(?:[a-z0-9_-]+\/)+Makefile\b/g;
    for (const b of layout.buildings) {
      store.set({ selection: { kind: "file", path: b.path } });
      const text = o.legendText();
      for (const p of text.match(pathLike) ?? []) expect(treePaths.has(p), `${p} in legend for ${b.path}`).toBe(true);
    }
    for (const d of tree.dirs) {
      store.set({ selection: { kind: "dir", path: d.path } });
      expect(o.legendText()).toContain(`${d.path}/: builtin`);
    }
  });
});
