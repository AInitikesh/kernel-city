import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { LayoutDoc, TreeDoc } from "../shared/contracts";
import { CityModel } from "../T4/cityModel";
import type { CityView, CityViewOptions } from "../T4/cityView";
import { CityScene } from "../T4/slot";
import { DataIndex } from "../T5/data";
import { Store } from "../T5/store";
import type { Command, SceneSlot, ShellContext } from "../T5/types";
import { boardLines, measureLines, MAX_CHARS, type Painter } from "./boardLayer";
import { buildCandidates, MAX_LIFT } from "./candidates";
import { DENSITIES, forcedDir, OwnersOverlay, SignboardController, type BoardView } from "./overlay";
import { boardText, OwnersIndex, THE_REST } from "./owners";
import { placeBoards, type Candidate, type PlaceParams } from "./placement";
import { createOverlay } from "./slot";

const root = join(__dirname, "../../..");
const fx = <T>(name: string): T => JSON.parse(readFileSync(join(root, "fixtures/samples", name), "utf8")) as T;
const tree = fx<TreeDoc>("tree.sample.json");
const layout = fx<LayoutDoc>("layout.sample.json");
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const stubPainter: Painter = () => new THREE.Texture();

/** Every string a board shows must be built only from tree.json names, paths and numbers. */
function assertFromTree(t: TreeDoc, lines: string[]): void {
  const titles = new Set((t.maintainers ?? []).map((s) => s.title));
  const people = new Set((t.maintainers ?? []).flatMap((s) => (s.maintainers ?? []).map((p) => p.name)));
  const statuses = new Set((t.maintainers ?? []).map((s) => s.status).filter(Boolean));
  const dirs = new Set(t.dirs.map((d) => d.path));
  // a line clipped to MAX_CHARS ends with an ellipsis: its last item must be a prefix of a known name
  const known = (set: Set<string | undefined>, s: string, clipped: boolean): boolean =>
    set.has(s) || (clipped && [...set].some((x) => !!x && x.startsWith(s)));
  const [path, second, ...rest] = lines;
  expect(dirs.has(path!.replace(/…$/, "")) || [...dirs].some((d) => path!.endsWith("…") && d.startsWith(path!.slice(0, -1)))).toBe(true);
  const sClip = second!.endsWith("…");
  const owner = second!.replace(/…$/, "").replace(/: no single section$/, "");
  expect(known(titles, owner, sClip) || owner === "no MAINTAINERS section").toBe(true);
  for (const raw of rest) {
    const clipped = raw.endsWith("…");
    const l = raw.replace(/…$/, "");
    if (l.startsWith("M: ")) {
      const names = l.slice(3).replace(/ \+\d+$/, "").split("; ");
      names.forEach((n, i) => expect(known(people, n, clipped && i === names.length - 1), raw).toBe(true));
    } else if (/^[\d,]+  /.test(l)) {
      expect(known(titles, l.replace(/^[\d,]+  /, ""), clipped)).toBe(true);
    } else if (/^\+[\d,]+ more sections$|files only |files with no section$|^no files$/.test(l)) {
      // counts only, plus a covering title checked above
    } else {
      expect(known(statuses, l, clipped)).toBe(true);
    }
  }
}

describe("OwnersIndex on the fixture tree", () => {
  const ix = new OwnersIndex(tree);

  it("a directory covered by one section gets that section and its M: people", () => {
    const b = ix.board("fs/ext4")!;
    expect(b.kind).toBe("section");
    const sec = tree.maintainers![tree.dirs.find((d) => d.path === "fs/ext4")!.maintainers![0]!]!;
    expect(b.title).toBe(sec.title);
    expect(b.people).toEqual((sec.maintainers ?? []).map((p) => p.name));
    expect(b.status).toBe(sec.status ?? null);
  });

  it("child with the same owner shares the key; a different owner does not", () => {
    expect(ix.board("mm/tests")!.key).toBe(ix.board("mm")!.key);
    expect(ix.board("mm/kasan")!.key).not.toBe(ix.board("mm")!.key);
  });

  it("unknown directories have no board", () => {
    expect(ix.board("mm/invented")).toBeNull();
    expect(ix.hasDir("fs")).toBe(true);
  });

  it("every fixture board's text comes from tree.json", () => {
    for (const d of tree.dirs) {
      for (const detail of [false, true]) assertFromTree(tree, boardLines(ix.board(d.path)!, detail));
    }
  });
});

describe("summary boards where no single section covers a directory", () => {
  it("a directory without a covering section lists the top sections by file count", () => {
    const t = clone(tree);
    delete t.dirs.find((d) => d.path === "fs")!.maintainers;
    const ix = new OwnersIndex(t, 3);
    const b = ix.board("fs")!;
    expect(b.kind).toBe("summary");
    expect(b.title).toBeNull();
    expect(b.top.length).toBe(3);
    // counts match a direct count over files, most specific section only
    const counts = new Map<number, number>();
    let unowned = 0;
    for (const f of t.files.filter((f) => f.path.startsWith("fs/"))) {
      const k = f.maintainers?.[0];
      if (k === undefined) unowned++;
      else counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const best = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    expect(b.top.map((x) => [x.section, x.files])).toEqual(best.slice(0, 3));
    expect(b.sectionsInside).toBe(counts.size);
    expect(b.unowned).toBe(unowned);
    expect(b.key).toBe("d:fs");
    assertFromTree(t, boardLines(b, true));
  });

  it("THE REST: the board says so and THE REST is not counted as an owner", () => {
    // Test-only tree: append a section titled THE REST (as T1 writes it) and make it mm's owner.
    const t = clone(tree);
    const rest = t.maintainers!.length;
    t.maintainers!.push({ title: THE_REST, status: "Buried alive in reporters", files: ["*", "*/"] });
    t.dirs.find((d) => d.path === "mm")!.maintainers = [rest];
    const only = t.files.find((f) => f.path.startsWith("mm/"))!;
    only.maintainers = [rest];
    const ix = new OwnersIndex(t);
    const b = ix.board("mm")!;
    expect(b.kind).toBe("summary");
    expect(b.title).toBe(THE_REST);
    expect(b.unowned).toBe(1);
    expect(b.top.every((x) => x.title !== THE_REST)).toBe(true);
    const text = boardText(b);
    expect(text.head).toEqual(["mm", "THE REST: no single section"]);
    expect(text.detail.at(-1)).toBe("1 files only THE REST");
  });
});

describe("placement (level of detail)", () => {
  // Orthographic-like projector: 1 world unit = 1 px at depth `dist`.
  const proj = (dist: number) => (x: number, _y: number, z: number) => ({ sx: 500 + x, sy: 500 + z, depth: dist });
  const cand = (k: number, path: string, x: number, z: number, size: number, key: string, parent = -1): Candidate =>
    ({ k, path, parent, key, x, y: 0, z, size });
  const params = (over: Partial<PlaceParams> = {}): PlaceParams => ({
    viewportW: 1000, viewportH: 1000, focalPx: 1000, minPx: 100, detailPx: 400, maxBoards: 50, pad: 4,
    measure: (_c, detail) => (detail ? { w: 200, h: 80 } : { w: 120, h: 30 }),
    ...over,
  });

  it("only districts large enough on screen get a board; big ones get detail", () => {
    const cs = [cand(0, "a", -300, 0, 500, "s:1"), cand(1, "b", 300, 0, 50, "s:2"), cand(2, "c", 0, 300, 150, "s:3")];
    const placed = placeBoards(cs, proj(1000), params());
    expect(placed.map((p) => [cs[p.c]!.path, p.detail])).toEqual([["a", true], ["c", false]]);
    // zoom in (smaller depth): b becomes big enough too
    expect(placeBoards(cs, proj(100), params()).map((p) => cs[p.c]!.path).sort()).toEqual(["a", "b", "c"]);
  });

  it("overlapping boards: the larger district wins, the smaller falls back to compact or is dropped", () => {
    const cs = [cand(0, "big", 0, 0, 900, "s:1"), cand(1, "near", 10, 10, 500, "s:2"), cand(2, "below", 0, 120, 500, "s:3")];
    const placed = placeBoards(cs, proj(1000), params());
    const names = placed.map((p) => cs[p.c]!.path);
    expect(names[0]).toBe("big");
    expect(names).not.toContain("near");
    expect(names).toContain("below");
  });

  it("a child with the same owner as a shown ancestor gets no board; a different owner does", () => {
    const cs = [cand(0, "mm", 0, 0, 900, "s:1"), cand(1, "mm/tests", 300, 300, 400, "s:1", 0), cand(2, "mm/kasan", -300, 300, 400, "s:2", 0)];
    const names = placeBoards(cs, proj(1000), params()).map((p) => cs[p.c]!.path);
    expect(names).toEqual(["mm", "mm/kasan"]);
  });

  it("the forced (selected) district is placed first, detailed, even when small", () => {
    const cs = [cand(0, "big", 0, 0, 900, "s:1"), cand(1, "tiny", 0, 0, 5, "s:2")];
    const placed = placeBoards(cs, proj(1000), params({ forced: 1 }));
    expect(placed[0]).toMatchObject({ c: 1, detail: true });
  });

  it("off-screen and behind-camera districts are skipped; maxBoards caps the count", () => {
    const cs = Array.from({ length: 20 }, (_, i) => cand(i, `d${i}`, -450 + i * 300, 0, 500, `s:${i}`));
    const placed = placeBoards(cs, proj(1000), params({ maxBoards: 2 }));
    expect(placed.length).toBe(2);
    expect(placeBoards(cs, () => null, params()).length).toBe(0);
  });
});

/** WebGL-free view over the real CityModel. */
function fakeView(l: LayoutDoc, w = 1200, h = 800): BoardView & { hooks: ((dt: number) => boolean | void)[]; frame(): boolean } {
  const model = new CityModel(l);
  const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 1e6);
  const hooks: ((dt: number) => boolean | void)[] = [];
  return {
    camera, model, hooks,
    renderer: { getSize: (t: THREE.Vector2) => t.set(w, h) },
    invalidate: () => {},
    onBeforeFrame: (fn) => { hooks.push(fn); return () => { hooks.splice(hooks.indexOf(fn), 1); }; },
    frame() { return hooks.some((f) => f(0.016) === true); },
  };
}

function lookAt(v: BoardView, target: THREE.Vector3, dist: number): void {
  v.camera.position.set(target.x, target.y + dist * 0.8, target.z + dist * 0.6);
  v.camera.lookAt(target);
  v.camera.updateMatrixWorld();
}

describe("SignboardController on the fixture city", () => {
  const b = layout.bounds;
  const centre = new THREE.Vector3((b.min_x + b.max_x) / 2, 0, (b.min_z + b.max_z) / 2);
  const span = Math.max(b.max_x - b.min_x, b.max_z - b.min_z);

  it("candidates: one per district in tree.json, anchored above the tallest roof inside (capped)", () => {
    const v = fakeView(layout);
    const cs = buildCandidates(layout, v.model.index, new OwnersIndex(tree));
    expect(cs.length).toBe(layout.districts.length);
    for (const c of cs) {
      const tallest = layout.buildings
        .filter((x) => x.path.startsWith(c.path + "/"))
        .reduce((m, x) => Math.max(m, x.height), 0);
      expect(c.y).toBeGreaterThan(Math.min(tallest, c.size * MAX_LIFT));
      expect(c.y).toBeLessThanOrEqual(c.size * (MAX_LIFT + 0.03) + 1e-6);
    }
    const mm = cs.find((c) => c.path === "mm")!;
    expect(cs[cs.find((c) => c.path === "mm/kasan")!.parent]).toBe(mm);
  });

  it("overview shows the top-level districts; zooming into mm/kasan shows its board", () => {
    const v = fakeView(layout);
    const ctl = new SignboardController(new OwnersIndex(tree), stubPainter, 7.2);
    ctl.attach(v);
    lookAt(v, centre, span * 1.3);
    expect(v.frame()).toBe(true);
    const over = ctl.layer.shown().map((s) => s.path);
    expect(over).toEqual(expect.arrayContaining(["mm", "fs", "block"]));
    expect(over).not.toContain("mm/tests"); // same owner as mm
    expect(v.frame()).toBe(false); // camera unchanged: no work, no extra frame

    const k = layout.districts.find((d) => d.path === "mm/kasan")!;
    lookAt(v, new THREE.Vector3(k.x + k.w / 2, 0, k.z + k.d / 2), Math.max(k.w, k.d) * 1.5);
    expect(v.frame()).toBe(true);
    expect(ctl.layer.shown().find((s) => s.path === "mm/kasan")?.detail).toBe(true);
  });

  it("selection forces a detailed board; density changes the count", () => {
    const v = fakeView(layout);
    const ctl = new SignboardController(new OwnersIndex(tree), stubPainter, 7.2);
    ctl.attach(v);
    lookAt(v, centre, span * 1.3);
    ctl.setForced("mm/tests");
    v.frame();
    expect(ctl.layer.shown()[0]).toEqual({ path: "mm/tests", detail: true });
    ctl.setForced(null);
    const counts = DENSITIES.map((_, d) => { ctl.setDensity(d); v.frame(); return ctl.placed.length; });
    expect(counts[0]!).toBeLessThanOrEqual(counts[1]!);
    expect(counts[1]!).toBeLessThanOrEqual(counts[2]!);
  });

  it("boards are sprites in the overlay group and never recolour buildings", () => {
    const v = fakeView(layout);
    const model = v.model as unknown as CityModel;
    const before = Array.from({ length: model.index.count }, (_, i) => model.getColor(i).getHex());
    const ctl = new SignboardController(new OwnersIndex(tree), stubPainter, 7.2);
    ctl.attach(v);
    lookAt(v, centre, span * 1.3);
    v.frame();
    expect(ctl.layer.group.children.some((o) => o instanceof THREE.Sprite && o.visible)).toBe(true);
    expect(Array.from({ length: model.index.count }, (_, i) => model.getColor(i).getHex())).toEqual(before);
    ctl.detach();
    expect(ctl.layer.shown()).toEqual([]);
    expect(v.hooks.length).toBe(0);
  });

  it("board size grows with lines and is clipped to MAX_CHARS", () => {
    const ix = new OwnersIndex(tree);
    const lines = boardLines(ix.board("mm")!, true);
    expect(lines.every((l) => l.length <= MAX_CHARS)).toBe(true);
    expect(measureLines(lines, 7).h).toBeGreaterThan(measureLines(boardLines(ix.board("mm")!, false), 7).h);
  });
});

describe("OwnersOverlay in the T5 shell", () => {
  const data = new DataIndex({ tree, layout, source: "fixtures" });

  function fakeCity() {
    const factory = (_el: HTMLElement, l: LayoutDoc, opts: CityViewOptions): CityView => {
      const scene = new THREE.Scene();
      if (opts.overlays) scene.add(opts.overlays);
      const fv = fakeView(l);
      return Object.assign(fv, {
        scene, on: () => () => {}, resize: () => {}, setLayout: () => {}, flyTo: () => {}, flyToDistrict: () => {},
        resetView: () => {}, dispose: () => { opts.overlays?.removeFromParent(); },
        stats: () => ({ fps: 0, frameMs: 0, drawCalls: 0, triangles: 0, instances: 0, buildings: 0 }),
      }) as unknown as CityView;
    };
    const city = new CityScene({}, factory);
    city.mount({} as HTMLElement);
    city.setLayout(layout);
    return city;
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

  it("createOverlay: id owners, key O (no clash with B, R, [, ], Y, ',', '.')", () => {
    const o = createOverlay();
    expect(o.id).toBe("owners");
    expect(o.key).toBe("O");
  });

  it("attaches to the city, follows the selection, registers Shift+O, and detaches cleanly", () => {
    const city = fakeCity();
    const ref = { s: city as SceneSlot | null };
    const { ctx, store, cmds } = fakeCtx(ref);
    const o = new OwnersOverlay(stubPainter);
    o.setEnabled(true, ctx);
    expect(city.overlays.children).toContain(o.ctl!.layer.group);
    expect([...cmds.values()].map((c) => c.key)).toEqual(["Shift+O"]);
    store.set({ selection: { kind: "file", path: "mm/kasan/common.c" } });
    const v = city.view() as unknown as ReturnType<typeof fakeView>;
    const b = layout.bounds;
    lookAt(v, new THREE.Vector3((b.min_x + b.max_x) / 2, 0, (b.min_z + b.max_z) / 2), Math.max(b.max_x - b.min_x, b.max_z - b.min_z) * 1.3);
    v.frame();
    expect(o.ctl!.layer.shown()[0]).toEqual({ path: "mm/kasan", detail: true });
    cmds.get("owners-density")!.run();
    expect(o.ctl!.density).toBe(2);
    o.setEnabled(false, ctx);
    expect(city.overlays.children).not.toContain(o.ctl!.layer.group);
    expect(cmds.size).toBe(0);
    // another view active: no crash, nothing attached
    ref.s = { id: "map" } as SceneSlot;
    o.setEnabled(true, ctx);
    expect(city.overlays.children).not.toContain(o.ctl!.layer.group);
  });

  it("forcedDir maps a selection to its directory", () => {
    expect(forcedDir({ kind: "dir", path: "fs" }, { data })).toBe("fs");
    expect(forcedDir({ kind: "file", path: "fs/ext4/inode.c" }, { data })).toBe("fs/ext4");
    expect(forcedDir(null, { data })).toBeNull();
  });
});

// Real data (gitignored): runs only when data/tree.json and data/layout.json are present.
const realTree = join(root, "data/tree.json");
const realLayout = join(root, "data/layout.json");
const haveReal = existsSync(realTree) && existsSync(realLayout);

describe.skipIf(!haveReal)("real tree (data/)", () => {
  it("whole tree: boards for every district, THE REST dirs are summaries, overview stays readable", () => {
    const t = JSON.parse(readFileSync(realTree, "utf8")) as TreeDoc;
    const l = JSON.parse(readFileSync(realLayout, "utf8")) as LayoutDoc;
    const ix = new OwnersIndex(t);
    for (const p of ["drivers", "arch", "include", "kernel"]) {
      const b = ix.board(p)!;
      expect(b.kind).toBe("summary");
      expect(b.title).toBe(THE_REST);
      expect(b.top.length).toBe(3);
      assertFromTree(t, boardLines(b, true));
    }
    for (const d of t.dirs) assertFromTree(t, boardLines(ix.board(d.path)!, true));

    const v = fakeView(l, 1600, 900);
    const ctl = new SignboardController(ix, stubPainter, 7.2);
    const t0 = performance.now();
    ctl.attach(v);
    const tAttach = performance.now() - t0;
    expect(ctl.cands.length).toBe(l.districts.filter((d) => ix.hasDir(d.path)).length);
    const b = l.bounds;
    const span = Math.max(b.max_x - b.min_x, b.max_z - b.min_z);
    lookAt(v, new THREE.Vector3((b.min_x + b.max_x) / 2, 0, (b.min_z + b.max_z) / 2), span * 1.2);
    const t1 = performance.now();
    v.frame();
    const tPlace = performance.now() - t1;
    expect(ctl.placed.length).toBeGreaterThan(5);
    expect(ctl.placed.length).toBeLessThanOrEqual(DENSITIES[1]!.maxBoards);
    // no two boards overlap on screen
    for (let i = 0; i < ctl.placed.length; i++) for (let j = i + 1; j < ctl.placed.length; j++) {
      const a = ctl.placed[i]!, c = ctl.placed[j]!;
      expect(a.x0 < c.x1 && a.x1 > c.x0 && a.y0 < c.y1 && a.y1 > c.y0).toBe(false);
    }
    console.log(`T16 real: ${ctl.cands.length} candidates, attach ${tAttach.toFixed(0)} ms, place ${tPlace.toFixed(1)} ms, ${ctl.placed.length} boards: ${ctl.layer.shown().map((s) => s.path).join(", ")}`);
  }, 60_000);
});
