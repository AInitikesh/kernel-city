import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { CallsDoc, LayoutDoc, SymbolsDoc, TreeDoc } from "../shared/contracts";
import { CityModel } from "../T4/cityModel";
import { syntheticLayout } from "../T4/synthetic";
import { DataIndex } from "../T5/data";
import { buildGraph, graphSummary, layoutGraph, MAX_NODES, nameOf } from "./graph";
import { GraphScene, fitText, fitTextEnd, focusOf, isGraphContext, nodeLabel, type GraphContext, type GraphSelection } from "./graphScene";
import { buildingAt, buildMapIndex, districtAt, queryBuildings, rectOfPath, type MapIndex } from "./mapIndex";
import { drawMap, drawOverview, overviewSize, Scratch, type Ctx2D } from "./mapRenderer";
import { createScenes } from "./slot";
import { DocsSource } from "./source";
import { fitRect, lerpView, panBy, toScreen, toWorld, visibleRect, zoomAt, type View } from "./viewport";

const fx = (name: string) => JSON.parse(readFileSync(join(__dirname, "../../../fixtures/samples", name), "utf8"));
const tree = fx("tree.sample.json") as TreeDoc;
const layout = fx("layout.sample.json") as LayoutDoc;
const symbols = fx("symbols.sample.json") as SymbolsDoc;
const calls = fx("calls.sample.json") as CallsDoc;
const data = new DataIndex({ tree, layout, symbols, calls, source: "fixtures" });
const treePaths = new Set(tree.files.map((f) => f.path));
const symIds = new Set(symbols.symbols.map((s) => s.id));

/** Counting stand-in for CanvasRenderingContext2D. */
class MockCtx implements Ctx2D {
  fillStyle: string = "";
  strokeStyle: string = "";
  lineWidth = 1;
  font = "";
  textBaseline: CanvasTextBaseline = "top";
  globalAlpha = 1;
  imageSmoothingEnabled = true;
  rects = 0; fills = 0; images = 0; texts: string[] = []; strokes = 0; fillRects = 0;
  fillRect(): void { this.fillRects++; }
  strokeRect(): void { this.strokes++; }
  beginPath(): void {}
  rect(): void { this.rects++; }
  fill(): void { this.fills++; }
  fillText(t: string): void { this.texts.push(t); }
  measureText(t: string): { width: number } { return { width: t.length * 7 }; }
  drawImage(): void { this.images++; }
  save(): void {}
  restore(): void {}
  setLineDash(): void {}
}

function brute(ix: MapIndex, r: { minX: number; minZ: number; maxX: number; maxZ: number }, minSize: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < ix.count; i++) {
    if (ix.size[i]! < minSize) continue;
    if (ix.x1[i]! < r.minX || ix.x0[i]! > r.maxX || ix.z1[i]! < r.minZ || ix.z0[i]! > r.maxZ) continue;
    out.push(i);
  }
  return out.sort((a, b) => a - b);
}

describe("map index (fixture layout)", () => {
  const ix = buildMapIndex(layout);

  it("indexes every building and district", () => {
    expect(ix.count).toBe(layout.buildings.length);
    expect(ix.districts.length).toBe(layout.districts.length);
    for (let k = 1; k < ix.districts.length; k++) expect(ix.districts[k]!.depth).toBeGreaterThanOrEqual(ix.districts[k - 1]!.depth);
  });

  it("grid query equals a brute-force scan, with and without LOD", () => {
    const s = new Scratch(ix.count);
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
    const b = ix.bounds;
    for (let t = 0; t < 60; t++) {
      const x = b.minX + rnd() * (b.maxX - b.minX), z = b.minZ + rnd() * (b.maxZ - b.minZ);
      const r = { minX: x, minZ: z, maxX: x + rnd() * 80, maxZ: z + rnd() * 80 };
      const minSize = [0, 1.5, 3, 6][t % 4]!;
      const m = queryBuildings(ix, r, minSize, s.out, s.stamp, t + 1);
      expect(Array.from(s.out.subarray(0, m)).sort((a, b) => a - b)).toEqual(brute(ix, r, minSize));
    }
  });

  it("picks each building at its centre, and the deepest district on empty ground", () => {
    layout.buildings.forEach((bd, i) => expect(buildingAt(ix, bd.x, bd.z)).toBe(i));
    const deepest = layout.districts.slice().sort((a, b) => b.depth - a.depth)[0]!;
    // A corner of the deepest plot: inside it, and in no building (plots have borders).
    const k = districtAt(ix, deepest.x + 0.01, deepest.z + 0.01);
    expect(ix.districts[k]!.path).toBe(deepest.path);
    expect(districtAt(ix, ix.bounds.maxX + 100, 0)).toBe(-1);
  });

  it("rectOfPath finds files and dirs, and nothing for an unknown path", () => {
    expect(rectOfPath(ix, "file", "mm/filemap.c")).not.toBeNull();
    expect(rectOfPath(ix, "dir", "fs/ext4")).not.toBeNull();
    expect(rectOfPath(ix, "file", "mm/not-a-file.c")).toBeNull();
  });

  it("uses the same colours as T4's 3D city", () => {
    const model = new CityModel(layout);
    const a = new THREE.Color(), b = new THREE.Color();
    for (let i = 0; i < layout.buildings.length; i += 7) {
      model.defaultColor(i, a);
      b.setStyle(ix.palette[ix.color[i]!]!);
      expect(Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b)).toBeLessThan(0.02);
    }
  });
});

describe("viewport", () => {
  const v: View = { cx: 10, cz: 20, scale: 3, w: 800, h: 600 };
  it("screen and world round-trip; zoom keeps the point under the cursor", () => {
    const [sx, sy] = toScreen(v, 17, 5);
    const [x, z] = toWorld(v, sx, sy);
    expect(x).toBeCloseTo(17); expect(z).toBeCloseTo(5);
    const before = toWorld(v, 123, 456);
    const after = toWorld(zoomAt(v, 123, 456, 2.5), 123, 456);
    expect(after[0]).toBeCloseTo(before[0]); expect(after[1]).toBeCloseTo(before[1]);
    expect(panBy(v, 30, 0).cx).toBeCloseTo(0);
  });
  it("fitRect shows the whole rect; lerpView ends at the target", () => {
    const f = fitRect({ minX: 0, minZ: 0, maxX: 1945, maxZ: 1595 }, 1600, 900);
    const r = visibleRect(f);
    expect(r.minX).toBeLessThanOrEqual(0); expect(r.maxX).toBeGreaterThanOrEqual(1945);
    expect(r.minZ).toBeLessThanOrEqual(0); expect(r.maxZ).toBeGreaterThanOrEqual(1595);
    expect(lerpView(v, f, 1)).toMatchObject({ cx: f.cx, cz: f.cz });
    expect(lerpView(v, f, 1).scale).toBeCloseTo(f.scale);
  });
});

describe("map renderer", () => {
  const ix = buildMapIndex(layout);
  const s = new Scratch(ix.count);

  it("vector mode: one fill per colour, one rect per drawn building, labels from layout paths", () => {
    const ctx = new MockCtx();
    const v = fitRect(ix.bounds, 1600, 900);
    const info = drawMap(ctx, ix, v, s, { lodPixels: 0 });
    expect(info.mode).toBe("vector");
    expect(info.buildings).toBe(ix.count);
    expect(ctx.rects).toBe(info.buildings + info.plots);
    expect(info.fills).toBeLessThanOrEqual(ix.palette.length);
    const dirs = new Set(layout.districts.map((d) => d.path));
    const names = new Set(layout.districts.map((d) => d.path.slice(d.path.lastIndexOf("/") + 1)));
    expect(ctx.texts.length).toBeGreaterThan(0);
    for (const t of ctx.texts) expect(dirs.has(t) || names.has(t)).toBe(true);
  });

  it("LOD drops buildings narrower than lodPixels; zooming in culls to the viewport", () => {
    const v = fitRect(ix.bounds, 400, 300);
    const all = drawMap(new MockCtx(), ix, v, s, { lodPixels: 0 }).buildings;
    const lod = drawMap(new MockCtx(), ix, v, s, { lodPixels: 4 }).buildings;
    expect(lod).toBeLessThan(all);
    const r = rectOfPath(ix, "dir", "fs/ext4")!;
    const zv = fitRect(r, 400, 300);
    const zoomed = drawMap(new MockCtx(), ix, zv, s, { lodPixels: 0 }).buildings;
    expect(zoomed).toBeLessThan(all);
    expect(zoomed).toBeGreaterThanOrEqual(layout.buildings.filter((b) => b.path.startsWith("fs/ext4/")).length);
  });

  it("overview mode: one drawImage when zoomed out past the bitmap's scale", () => {
    const os = overviewSize(ix, 1024);
    const bmp = new MockCtx();
    drawOverview(bmp, ix, os.scale, os.width, os.height);
    expect(bmp.rects).toBeGreaterThanOrEqual(ix.count);
    const ctx = new MockCtx();
    const v = { ...fitRect(ix.bounds, 800, 600), scale: os.scale * 0.5 };
    const info = drawMap(ctx, ix, v, s, { overview: { image: {} as CanvasImageSource, ...os, rect: ix.bounds } });
    expect(info.mode).toBe("overview");
    expect(ctx.images).toBe(1);
    expect(ctx.rects).toBe(0);
  });

  it("outlines the selection, and nothing for an unknown path", () => {
    const v = fitRect(ix.bounds, 800, 600);
    const a = new MockCtx();
    drawMap(a, ix, v, s, { selected: { kind: "file", path: "mm/filemap.c" }, hovered: { kind: "dir", path: "fs" } });
    expect(a.strokes).toBe(2);
    const b = new MockCtx();
    drawMap(b, ix, v, s, { selected: { kind: "file", path: "mm/invented.c" } });
    expect(b.strokes).toBe(0);
  });

  it("SYNTHETIC 100k: per-frame cull + draw work stays bounded (node timing)", () => {
    const syn = syntheticLayout({ files: 100_000 });
    const t0 = performance.now();
    const big = buildMapIndex(syn);
    const buildMs = performance.now() - t0;
    const sc = new Scratch(big.count);
    const full = fitRect(big.bounds, 1600, 900);
    const views = [full, { ...full, scale: full.scale * 4 }, { ...full, scale: full.scale * 16 }, { ...full, scale: full.scale * 64 }];
    const times: number[] = [];
    for (const v of views) {
      const t = performance.now();
      const info = drawMap(new MockCtx(), big, v, sc, { lodPixels: 1 });
      times.push(performance.now() - t);
      expect(info.fills).toBeLessThanOrEqual(big.palette.length);
    }
    // Zoomed in 64x, only a small fraction is drawn.
    const deep = drawMap(new MockCtx(), big, views[3]!, sc, { lodPixels: 1 });
    expect(deep.buildings).toBeLessThan(big.count / 50);
    console.log(`[T11] SYNTHETIC 100k: index ${buildMs.toFixed(0)} ms; frame CPU (mock ctx) ${times.map((t) => t.toFixed(1)).join(" / ")} ms at 1x/4x/16x/64x`);
    expect(buildMs).toBeLessThan(5000);
  });
});

describe("call graph (fixture calls)", () => {
  it("function focus: vfs_read's callers left, callees right, as in the fixture edges", () => {
    const id = "fs/read_write.c:vfs_read";
    const g = buildGraph(data, { kind: "symbol", id }, 1);
    expect(g.level).toBe("function");
    const callees = new Set(calls.edges.filter((e) => e.caller === id && e.callee).map((e) => e.callee));
    const callers = new Set(calls.edges.filter((e) => e.callee === id).map((e) => e.caller));
    const focus = g.nodes.filter((n) => n.focus);
    expect(focus.map((n) => n.id)).toEqual([id]);
    for (const n of g.nodes) {
      if (n.col > 0) expect(callees.has(n.id)).toBe(true);
      if (n.col < 0) expect(callers.has(n.id)).toBe(true);
    }
    expect(g.nodes.length).toBe(1 + new Set([...callees, ...callers].filter((x) => x !== id)).size);
    expect(g.nodes.find((n) => n.focus)!.label).toBe("vfs_read");
  });

  it("hop 2 reaches the dashed f_op->read_iter edges (indirect, unconfirmed)", () => {
    const g = buildGraph(data, { kind: "symbol", id: "fs/read_write.c:vfs_read" }, 2);
    const dashed = g.edges.filter((e) => e.kind === "indirect" && e.confidence === "unconfirmed");
    expect(dashed.length).toBeGreaterThan(0);
    expect(Math.max(...g.nodes.map((n) => n.col))).toBe(2);
  });

  it("file and dir focus give file-level graphs with the focus in column 0", () => {
    const g = buildGraph(data, { kind: "file", path: "fs/ext4/file.c" }, 1);
    expect(g.level).toBe("file");
    expect(g.nodes.filter((n) => n.col === 0).map((n) => n.id)).toEqual(["fs/ext4/file.c"]);
    const d = buildGraph(data, { kind: "dir", path: "fs/ext4" }, 1);
    for (const n of d.nodes) expect(n.col === 0).toBe(n.id.startsWith("fs/ext4/"));
  });

  it("caps nodes and reports what it left out", () => {
    const f = { kind: "symbol", id: "fs/read_write.c:vfs_read" } as const;
    const full = buildGraph(data, f, 3, { maxNodes: 10_000, maxPerColumn: 10_000 });
    const capped = buildGraph(data, f, 3, { maxNodes: 8, maxPerColumn: 3 });
    expect(full.nodes.length).toBeGreaterThan(8);
    expect(full.omittedNodes).toBe(0);
    expect(capped.nodes.length).toBeLessThanOrEqual(8);
    expect(capped.nodes[0]!.focus).toBe(true);
    expect(capped.omittedNodes).toBe(full.nodes.length - capped.nodes.length);
    expect(capped.omittedEdges).toBe(full.edges.length - capped.edges.length);
    expect(capped.totalNodes).toBe(full.nodes.length);
    const keep = new Set(capped.nodes.map((n) => n.id));
    for (const e of capped.edges) expect(keep.has(e.from) && keep.has(e.to)).toBe(true);
    expect(graphSummary(capped)).toContain(`${capped.omittedNodes} functions and ${capped.omittedEdges} edges left out`);
    expect(MAX_NODES).toBeGreaterThan(0);
  });

  it("layout: one position per node, distinct rows within a column", () => {
    const g = buildGraph(data, { kind: "symbol", id: "fs/read_write.c:vfs_read" }, 2);
    const lay = layoutGraph(g);
    expect(lay.pos.size).toBe(g.nodes.length);
    const seen = new Set<string>();
    for (const n of g.nodes) {
      const p = lay.pos.get(n.id)!;
      const k = `${p.x},${p.y}`;
      expect(seen.has(k)).toBe(false);
      seen.add(k);
    }
  });

  it("DoD 3: every node of every fixture function's 2-hop graph is a real symbol or tree path", () => {
    for (const s of symbols.symbols) {
      const g = buildGraph(data, { kind: "symbol", id: s.id }, 2);
      for (const n of g.nodes) {
        expect(symIds.has(n.id)).toBe(true);
        expect(treePaths.has(n.file)).toBe(true);
        expect(n.label).toBe(data.symbol(n.id)!.name);
      }
    }
    for (const f of new Set(symbols.symbols.map((s) => s.file))) {
      for (const n of buildGraph(data, { kind: "file", path: f }, 2).nodes) expect(treePaths.has(n.id)).toBe(true);
    }
  });

  it("DocsSource and DataIndex give the same graph", () => {
    const src = new DocsSource(symbols, calls);
    const a = buildGraph(src, { kind: "symbol", id: "mm/filemap.c:filemap_read" }, 2);
    const b = buildGraph(data, { kind: "symbol", id: "mm/filemap.c:filemap_read" }, 2);
    expect(a.nodes.map((n) => [n.id, n.col])).toEqual(b.nodes.map((n) => [n.id, n.col]));
    expect(nameOf(src, "x/y.c:foo@12")).toBe("foo");
  });
});

describe("graph scene (no DOM)", () => {
  function fakeCtx(sel: GraphSelection) {
    let state = { selection: sel };
    const ls = new Set<(s: { selection: GraphSelection }, p: { selection: GraphSelection }) => void>();
    const selected: GraphSelection[] = [];
    const ctx: GraphContext = {
      data,
      store: { get: () => state, subscribe: (l) => (ls.add(l), () => ls.delete(l)) },
      select: (s) => { selected.push(s); const prev = state; state = { selection: s }; for (const l of ls) l(state, prev); },
    };
    return { ctx, selected };
  }

  it("graphs the shell's symbol selection, follows hops, and selects functions on click", () => {
    const { ctx, selected } = fakeCtx({ kind: "symbol", id: "fs/read_write.c:vfs_read" });
    expect(isGraphContext(ctx)).toBe(true);
    const scene = new GraphScene({ context: ctx });
    scene.highlight({ kind: "file", path: "fs/read_write.c" });
    expect(scene.getGraph()!.level).toBe("function");
    const n1 = scene.getGraph()!.nodes.length;
    scene.setHops(2);
    expect(scene.getGraph()!.nodes.length).toBeGreaterThan(n1);
    scene.setHops(9);
    expect(scene.getHops()).toBe(3);
    const callee = scene.getGraph()!.nodes.find((n) => n.col === 1)!;
    scene.choose(callee);
    expect(selected).toEqual([{ kind: "symbol", id: callee.id }]);
  });

  it("without a context, graphs the highlighted file from `source`; with nothing, no graph", () => {
    const scene = new GraphScene({ source: new DocsSource(symbols, calls) });
    const picks: unknown[] = [];
    scene.onPick((p) => picks.push(p));
    scene.highlight({ kind: "file", path: "fs/ext4/file.c" });
    const g = scene.getGraph()!;
    expect(g.level).toBe("file");
    scene.choose(g.nodes[0]!);
    expect(picks).toEqual([{ kind: "file", path: g.nodes[0]!.file }]);
    scene.highlight(null);
    expect(scene.getGraph()).toBeNull();
    expect(isGraphContext({})).toBe(false);
    expect(focusOf(null)).toBeNull();
  });

  it("fitText truncates from the left", () => {
    const c = { measureText: (t: string) => ({ width: t.length * 10 }) };
    expect(fitText(c, "short", 100)).toBe("short");
    const t = fitText(c, "drivers/gpu/drm/amd/display.c", 100);
    expect(t.startsWith("…")).toBe(true);
    expect(t.length).toBeLessThanOrEqual(10);
    expect("drivers/gpu/drm/amd/display.c".endsWith(t.slice(1))).toBe(true);
  });
});

describe("slot", () => {
  it("createScenes gives a map and a graph SceneSlot", () => {
    const s = createScenes();
    for (const sc of [s.map!, s.graph!]) {
      for (const m of ["mount", "unmount", "resize", "setLayout", "highlight", "focus", "home", "onPick", "onHover", "stats"] as const) {
        expect(typeof sc[m]).toBe("function");
      }
    }
    expect(s.map!.id).not.toBe(s.graph!.id);
  });
});

// Real data from T6 (gitignored): runs only when data/layout.json is present.
const realLayoutPath = join(__dirname, "../../../data/layout.json");
const hasReal = (() => { try { readFileSync(realLayoutPath, { flag: "r" }).subarray(0, 1); return true; } catch { return false; } })();

describe.skipIf(!hasReal)("real layout (data/layout.json)", () => {
  it("indexes all buildings, picks them back, and bounds a home frame's work", () => {
    const real = JSON.parse(readFileSync(realLayoutPath, "utf8")) as LayoutDoc;
    const ix = buildMapIndex(real);
    expect(ix.count).toBe(real.buildings.length);
    for (let i = 0; i < real.buildings.length; i += 97) {
      const b = real.buildings[i]!;
      expect(buildingAt(ix, b.x, b.z)).toBe(i);
    }
    const s = new Scratch(ix.count);
    const home = fitRect(ix.bounds, 1920, 1080);
    const os = overviewSize(ix);
    const ctx = new MockCtx();
    const info = drawMap(ctx, ix, home, s, { overview: { image: {} as CanvasImageSource, ...os, rect: ix.bounds } });
    expect(info.mode).toBe("overview");
    const dirs = new Set(real.districts.map((d) => d.path));
    const names = new Set(real.districts.map((d) => d.path.slice(d.path.lastIndexOf("/") + 1)));
    for (const t of ctx.texts) expect(dirs.has(t) || names.has(t)).toBe(true);
    const zoomed = drawMap(new MockCtx(), ix, { ...home, scale: os.scale * 2 }, s, {});
    expect(zoomed.mode).toBe("vector");
    expect(zoomed.buildings).toBeLessThan(ix.count / 2);
  });
});

describe("node labels in narrow nodes", () => {
  const c = { measureText: (t: string) => ({ width: t.length * 10 }) }; // 10 px per char
  it("cuts function names on the right, dropping the decoration first", () => {
    expect(nodeLabel(c, { kind: "function", label: "start_kernel" }, 200)).toBe("start_kernel()");
    expect(nodeLabel(c, { kind: "function", label: "start_kernel" }, 120)).toBe("start_kernel");
    expect(nodeLabel(c, { kind: "function", label: "start_kernel" }, 80)).toBe("start_k…");
    expect(nodeLabel(c, { kind: "function", label: "__primary_switch [asm]" }, 220)).toBe("__primary_switch [asm]");
    expect(nodeLabel(c, { kind: "function", label: "__primary_switch [asm]" }, 160)).toBe("__primary_switch");
    expect(nodeLabel(c, { kind: "function", label: "__primary_switch [asm]" }, 100)).toBe("__primary…");
  });
  it("keeps the file name of a path", () => {
    expect(nodeLabel(c, { kind: "file", label: "fs/ext4/file.c" }, 80)).toBe("…/file.c");
  });
  it("fitTextEnd never exceeds the width", () => {
    for (let w = 10; w < 200; w += 10) expect(fitTextEnd(c, "abcdefghijklmnop", w).length * 10).toBeLessThanOrEqual(Math.max(w, 10));
  });
});
