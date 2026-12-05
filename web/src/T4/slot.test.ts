import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { LayoutDoc } from "../shared/contracts";
import { CityModel } from "./cityModel";
import type { CityView, CityViewOptions, PointerPick } from "./cityView";
import { asCityScene, CityScene, createScene, toScenePick, type ScenePick } from "./slot";

const fixture = (): LayoutDoc =>
  JSON.parse(readFileSync(join(__dirname, "../../../fixtures/samples/layout.sample.json"), "utf8")) as LayoutDoc;

/** Stand-in for CityView (no WebGL in node) built on the real CityModel. */
function fakeFactory(log: string[]) {
  const views: { opts: CityViewOptions; emit: (t: string, e: unknown) => void; model: CityModel }[] = [];
  const factory = (_el: HTMLElement, layout: LayoutDoc, opts: CityViewOptions): CityView => {
    const handlers = new Map<string, ((e: unknown) => void)[]>();
    const rec = {
      opts,
      model: new CityModel(layout),
      emit: (t: string, e: unknown) => handlers.get(t)?.forEach((h) => h(e)),
    };
    views.push(rec);
    const v = {
      get model() { return rec.model; },
      on: (t: string, h: (e: unknown) => void) => { handlers.set(t, [...(handlers.get(t) ?? []), h]); return () => {}; },
      resize: (w: number, h: number) => log.push(`resize ${w}x${h}`),
      setLayout: (l: LayoutDoc) => { rec.model = new CityModel(l); log.push("setLayout"); },
      flyTo: (p: string) => log.push(`flyTo ${p}`),
      flyToDistrict: (p: string) => log.push(`flyToDistrict ${p}`),
      resetView: () => log.push("resetView"),
      invalidate: () => {},
      dispose: () => log.push("dispose"),
      stats: () => ({ fps: 60, frameMs: 1, drawCalls: 12, triangles: 100, instances: 400, buildings: 465 }),
    };
    return v as unknown as CityView;
  };
  return { factory, views };
}

const el = {} as HTMLElement;

describe("T4 slot for the T5 shell", () => {
  it("createScene returns the city SceneSlot and asCityScene recognises it", () => {
    const s = createScene();
    expect(s.id).toBe("city");
    expect(asCityScene(s)).toBe(s);
    expect(asCityScene({ id: "city" })).toBeNull();
  });

  it("toScenePick: building, then district, then null", () => {
    const file = { index: 0, path: "mm/filemap.c" } as PointerPick["file"];
    expect(toScenePick({ file, district: null })).toEqual({ kind: "file", path: "mm/filemap.c" });
    expect(toScenePick({ file: null, district: "fs/ext4" })).toEqual({ kind: "dir", path: "fs/ext4" });
    expect(toScenePick({ file: null, district: null })).toBeNull();
  });

  it("lifecycle: view is created on mount+layout, passes the shell options, survives remount", () => {
    const log: string[] = [];
    const { factory, views } = fakeFactory(log);
    const s = new CityScene({}, factory);
    s.mount(el);
    expect(s.view()).toBeNull();
    s.resize(800, 600);
    s.setLayout(fixture());
    expect(views.length).toBe(1);
    expect(views[0]!.opts.selectOnClick).toBe(false);
    expect(views[0]!.opts.autoResize).toBe(false);
    expect(views[0]!.opts.overlays).toBe(s.overlays);
    expect(log).toContain("resize 800x600");

    const seen: number[] = [];
    s.onView(() => seen.push(views.length));
    s.unmount();
    expect(log).toContain("dispose");
    expect(s.view()).toBeNull();
    s.mount(el);
    expect(views.length).toBe(2);
    expect(seen).toEqual([1, 2]);
  });

  it("highlight does not move the camera; focus and home do", () => {
    const log: string[] = [];
    const { factory, views } = fakeFactory(log);
    const s = new CityScene({}, factory);
    s.highlight({ kind: "file", path: "mm/filemap.c" }); // before mount: kept
    s.mount(el);
    s.setLayout(fixture());
    const m = views[0]!.model;
    expect(m.selected).toBe(m.indexOf("mm/filemap.c"));
    s.highlight({ kind: "dir", path: "fs/ext4" });
    expect(m.selected).toBe(-1);
    expect(m.selectedDistrict).toBe(m.districtIndexOf("fs/ext4"));
    expect(m.districtMarker.visible).toBe(true);
    s.highlight(null);
    expect(m.selectedDistrict).toBe(-1);
    expect(log.some((l) => l.startsWith("fly") || l === "resetView")).toBe(false);
    s.focus({ kind: "file", path: "fs/read_write.c" });
    s.focus({ kind: "dir", path: "block" });
    s.home();
    expect(log).toEqual(expect.arrayContaining(["flyTo fs/read_write.c", "flyToDistrict block", "resetView"]));
  });

  it("reports clicks and hovers as ScenePicks with layout paths", () => {
    const { factory, views } = fakeFactory([]);
    const s = new CityScene({}, factory);
    s.mount(el);
    s.setLayout(fixture());
    const picks: (ScenePick | null)[] = [];
    const hovers: (ScenePick | null)[] = [];
    const off = s.onPick((p) => picks.push(p));
    s.onHover((p) => hovers.push(p));
    const m = views[0]!.model;
    const i = m.indexOf("block/blk-core.c");
    views[0]!.emit("click", { file: { index: i, path: "block/blk-core.c" }, district: null });
    views[0]!.emit("click", { file: null, district: "mm/kasan" });
    views[0]!.emit("click", { file: null, district: null });
    views[0]!.emit("hover", { file: null, district: "mm" });
    expect(picks).toEqual([{ kind: "file", path: "block/blk-core.c" }, { kind: "dir", path: "mm/kasan" }, null]);
    expect(hovers).toEqual([{ kind: "dir", path: "mm" }]);
    for (const p of [...picks, ...hovers]) {
      if (!p) continue;
      const known = p.kind === "file" ? m.indexOf(p.path) >= 0 : m.districtIndexOf(p.path) >= 0;
      expect(known, p.path).toBe(true);
    }
    off();
    views[0]!.emit("click", { file: null, district: null });
    expect(picks.length).toBe(3);
  });

  it("districtAt finds the deepest plot under a ground point", () => {
    const m = new CityModel(fixture());
    const d = m.layout.districts[m.districtIndexOf("mm/damon/tests")]!;
    expect(m.layout.districts[m.districtAt(d.x + d.w / 2, d.z + d.d / 2)]!.path).toBe("mm/damon/tests");
    expect(m.districtAt(-100, -100)).toBe(-1);
  });
});
