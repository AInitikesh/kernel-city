// T14 context overlay: pure model, tint protocol, and the overlay against T4's
// real CityScene/CityModel with a WebGL-free view (as in T10's tests).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { CallsDoc, ContextOverlay, LayoutDoc, SymbolsDoc, TreeDoc } from "../shared/contracts";
import { CityModel } from "../T4/cityModel";
import type { CityView, CityViewOptions } from "../T4/cityView";
import { CityScene } from "../T4/slot";
import { DataIndex } from "../T5/data";
import { Store } from "../T5/store";
import type { Command, SceneSlot, ShellContext } from "../T5/types";
import { COLORS, ContextIndex, fileClass, fileColor, fileOf } from "./contextModel";
import { assertContextDoc, ContextOverlaySlot, legendLines } from "./overlay";
import { createOverlay } from "./slot";
import { TintSession } from "./tint";

const root = join(__dirname, "../../..");
const fx = (name: string) => JSON.parse(readFileSync(join(root, "fixtures/samples", name), "utf8"));
const layout = fx("layout.sample.json") as LayoutDoc;
const data = new DataIndex({
  tree: fx("tree.sample.json") as TreeDoc, layout,
  symbols: fx("symbols.sample.json") as SymbolsDoc, calls: fx("calls.sample.json") as CallsDoc, source: "fixtures",
});
const committed = JSON.parse(readFileSync(join(root, "data/overlay/context.json"), "utf8")) as ContextOverlay;
const sampleCtx = fx("overlay.context.sample.json") as ContextOverlay;
const known = (id: string) => data.symbol(id) !== undefined;

function fakeCity() {
  const factory = (_el: HTMLElement, l: LayoutDoc, opts: CityViewOptions): CityView => {
    const scene = new THREE.Scene();
    const model = new CityModel(l);
    if (opts.overlays) scene.add(opts.overlays);
    return {
      model, scene, on: () => () => {}, resize: () => {}, setLayout: () => {}, flyTo: () => {}, flyToDistrict: () => {},
      resetView: () => {}, invalidate: () => {}, dispose: () => { opts.overlays?.removeFromParent(); },
      stats: () => ({ fps: 0, frameMs: 0, drawCalls: 0, triangles: 0, instances: 0, buildings: 0 }),
    } as unknown as CityView;
  };
  const city = new CityScene({}, factory);
  city.mount({} as HTMLElement);
  city.setLayout(layout);
  return city;
}

function fakeCtx(scene: SceneSlot | null) {
  const store = new Store();
  const ctx: ShellContext = {
    data, store,
    select: (sel) => store.set({ selection: sel }),
    scene: () => scene,
    registerCommand: (_c: Command) => () => {},
  };
  return { ctx, store };
}

const colors = (m: CityModel) => Array.from({ length: m.index.count }, (_, i) => m.getColor(i).getHex());

describe("T14 context model", () => {
  it("the committed overlay is a context doc whose every id and via is in the fixture symbols (DoD 3)", () => {
    expect(assertContextDoc(committed).overlay).toBe("context");
    for (const e of committed.symbols) {
      expect(known(e.id)).toBe(true);
      for (const ev of e.evidence) if (ev.via) expect(known(ev.via)).toBe(true);
    }
    const ix = new ContextIndex(committed, known);
    expect(ix.dropped).toBe(0);
    for (const p of ix.byFile.keys()) expect(data.hasPath(p)).toBe(true);
  });

  it("drops entries and via evidence not in the loaded data", () => {
    const doc: ContextOverlay = {
      ...sampleCtx,
      symbols: [
        { id: "mm/invented.c:nope", context: "may_sleep", evidence: [{ marker: "might_sleep", line: 3 }] },
        { id: "fs/ext4/file.c:ext4_release_file", context: "may_sleep",
          evidence: [{ marker: "down_write", line: 178 }, { marker: "might_sleep", line: 178, via: "kernel/x.c:invented" }] },
      ],
    };
    const ix = new ContextIndex(doc, known);
    expect(ix.dropped).toBe(1);
    expect(ix.symbol("fs/ext4/file.c:ext4_release_file")!.evidence).toEqual([{ marker: "down_write", line: 178 }]);
  });

  it("fileOf handles @line suffixes", () => {
    expect(fileOf("mm/filemap.c:foo@120")).toBe("mm/filemap.c");
  });

  it("classifies and colours files", () => {
    const f = { path: "a.c", may_sleep: 3, atomic: 0, mixed: 0, unknown: 0, locking: 0, locks: 0 };
    expect(fileClass(f)).toBe("may_sleep");
    expect(fileColor(f)).toBe(COLORS.may_sleep);
    expect(fileClass({ ...f, may_sleep: 0, atomic: 2 })).toBe("atomic");
    expect(fileClass({ ...f, mixed: 1 })).toBe("mixed");
    expect(fileClass({ ...f, may_sleep: 0, unknown: 4 })).toBe("locks");
    expect(fileColor(undefined)).toBe(COLORS.none);
    expect(fileColor(f, 30)).not.toBe(COLORS.may_sleep); // weaker when few functions have entries
  });
});

describe("T14 tint protocol", () => {
  it("restores what was under it, and keeps a later overlay's colour", () => {
    const m = new CityModel(layout);
    const base = colors(m);
    // another overlay (e.g. T12 fog) paints building 0 first
    m.setColor(0, 0x111111);
    const before = colors(m);
    const t = new TintSession();
    t.apply(m, (i) => (i < 3 ? 0xff0000 : null));
    expect(m.getColor(1).getHex()).toBe(0xff0000);
    expect(m.getColor(5).getHex()).toBe(before[5]); // null keeps the current colour, not T4's base
    m.setColor(2, 0x00ff00); // a later overlay repaints building 2
    expect(t.restore()).toBe(2);
    expect(m.getColor(0).getHex()).toBe(0x111111);
    expect(m.getColor(1).getHex()).toBe(base[1]);
    expect(m.getColor(2).getHex()).toBe(0x00ff00);
    expect(t.active).toBe(false);
  });
});

describe("T14 overlay in the T4 city", () => {
  it("createOverlay is the context OverlaySlot with key X", () => {
    const o = createOverlay();
    expect(o.id).toBe("context");
    expect(o.key).toBe("X");
  });

  it("tints on enable, restores on disable, legend follows the selection", async () => {
    const city = fakeCity();
    const { ctx, store } = fakeCtx(city);
    const model = city.view()!.model;
    const before = colors(model);

    const o = new ContextOverlaySlot(async () => committed);
    o.setEnabled(true, ctx);
    await o.ready();
    const ix = o.index!;
    const i = model.indexOf("fs/ext4/file.c");
    expect(i).toBeGreaterThanOrEqual(0);
    expect(model.getColor(i).getHex()).toBe(fileColor(ix.file("fs/ext4/file.c"), data.symbolsInFile("fs/ext4/file.c").length));
    const tinted = colors(model);
    expect(tinted).not.toEqual(before);

    store.set({ selection: { kind: "symbol", id: "fs/ext4/file.c:ext4_release_file" } });
    const lines = legendLines(ix, store.get().selection, null).map((l) => l.text);
    expect(lines.some((t) => t.includes("down_write line 178"))).toBe(true);

    o.setEnabled(false, ctx);
    expect(colors(model)).toEqual(before);
  });

  it("does nothing outside the city view", async () => {
    const { ctx } = fakeCtx(null);
    const o = new ContextOverlaySlot(async () => committed);
    o.setEnabled(true, ctx);
    await o.ready();
    expect(o.tint.active).toBe(false);
  });
});
