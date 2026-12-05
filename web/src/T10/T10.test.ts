import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CallsDoc, LayoutDoc, SymbolsDoc, TreeDoc } from "../shared/contracts";
import { CityModel } from "../T4/cityModel";
import { DataIndex } from "../T5/data";
import { EdgeIndex } from "./edgeIndex";
import { computeRoads, legendText, modelAnchors } from "./overlay";
import { isDashed, RoadLayer, roadIntensity } from "./roadLayer";
import { collectRoads, focusSymbols, MAX_HOPS, roadDegree } from "./roads";
import { bspline, Router, straighten, type Anchor } from "./routing";
import { syntheticBusyCase } from "./synthetic";

const fx = (name: string) => JSON.parse(readFileSync(join(__dirname, "../../../fixtures/samples", name), "utf8"));
const tree = fx("tree.sample.json") as TreeDoc;
const layout = fx("layout.sample.json") as LayoutDoc;
const symbols = fx("symbols.sample.json") as SymbolsDoc;
const calls = fx("calls.sample.json") as CallsDoc;
const data = new DataIndex({ tree, layout, symbols, calls, source: "fixtures" });
const model = new CityModel(layout);
const anchors = modelAnchors(model);

const pts = (f: Float32Array) => Array.from({ length: f.length / 3 }, (_, i) => [f[i * 3]!, f[i * 3 + 1]!, f[i * 3 + 2]!]);

describe("roads: which edges become roads (fixture calls)", () => {
  it("function focus, hop 1: vfs_read's callees and callers, collapsed per file pair", () => {
    const set = collectRoads(data, { kind: "symbol", id: "fs/read_write.c:vfs_read" }, 1);
    // Ground truth straight from the fixture edges.
    const raw = calls.edges.filter((e) => e.caller === "fs/read_write.c:vfs_read" || e.callee === "fs/read_write.c:vfs_read");
    expect(set.edgeCount).toBe(raw.length);
    expect(set.roads.reduce((a, r) => a + r.edges, 0)).toBe(raw.length);
    // All of vfs_read's hop-1 edges are inside fs/read_write.c: one loop out, one loop in.
    expect(set.roads.map((r) => `${r.dir} ${r.from} -> ${r.to}`).sort()).toEqual([
      "in fs/read_write.c -> fs/read_write.c",
      "out fs/read_write.c -> fs/read_write.c",
    ]);
  });

  it("hop 2 reaches the unconfirmed indirect edges behind new_sync_read", () => {
    const set = collectRoads(data, { kind: "symbol", id: "fs/read_write.c:vfs_read" }, 2);
    const ind = set.roads.filter((r) => r.kind === "indirect");
    expect(ind.length).toBeGreaterThan(0);
    expect(ind.every((r) => r.confidence === "unconfirmed" && r.hop === 2 && r.dir === "out")).toBe(true);
    expect(ind.map((r) => r.to).sort()).toEqual(["fs/ext4/file.c", "mm/filemap.c"]);
  });

  it("hops are monotone and capped at MAX_HOPS", () => {
    const f = { kind: "file", path: "fs/read_write.c" } as const;
    const n = [1, 2, 3, 4].map((h) => collectRoads(data, f, h));
    expect(n[0]!.edgeCount).toBeLessThanOrEqual(n[1]!.edgeCount);
    expect(n[1]!.edgeCount).toBeLessThanOrEqual(n[2]!.edgeCount);
    expect(n[3]!.hops).toBe(MAX_HOPS);
    expect(n[3]!.edgeCount).toBe(n[2]!.edgeCount);
  });

  it("file focus aggregates exactly the edges touching the file's functions", () => {
    const path = "fs/read_write.c";
    const set = collectRoads(data, { kind: "file", path }, 1);
    const inFile = new Set(symbols.symbols.filter((s) => s.file === path).map((s) => s.id));
    const raw = calls.edges.filter((e) => inFile.has(e.caller) || (e.callee !== null && inFile.has(e.callee)));
    expect(set.edgeCount).toBe(raw.length);
    const keys = new Set(raw.map((e) => [data.symbol(e.caller)!.file, data.symbol(e.callee!)!.file, e.kind, e.confidence].join("|")));
    // dir is determined by the walk, so (from,to,kind,conf) keys must match one-to-one here.
    expect(new Set(set.roads.map((r) => [r.from, r.to, r.kind, r.confidence].join("|")))).toEqual(keys);
  });

  it("dir focus covers every function under it", () => {
    const ids = focusSymbols(data, { kind: "dir", path: "fs/ext4" });
    expect(ids.length).toBe(symbols.symbols.filter((s) => s.file.startsWith("fs/ext4/")).length);
    expect(focusSymbols(data, { kind: "symbol", id: "fs/read_write.c:not_a_function" })).toEqual([]);
  });

  it("every road end is a real tree path (DoD 3)", () => {
    const files = new Set(tree.files.map((f) => f.path));
    for (const s of symbols.symbols) {
      for (const r of collectRoads(data, { kind: "symbol", id: s.id }, 2).roads) {
        expect(files.has(r.from), r.from).toBe(true);
        expect(files.has(r.to), r.to).toBe(true);
      }
    }
  });
});

describe("routing", () => {
  const router = new Router(layout, anchors);

  it("arcs start and end on the roofs and rise above both", () => {
    const set = collectRoads(data, { kind: "file", path: "fs/read_write.c" }, 1);
    const { routed, missing } = router.route(set.roads);
    expect(missing).toBe(0);
    for (const rr of routed.filter((r) => r.shape === "arc")) {
      const p = pts(rr.points);
      const a = anchors(rr.road.from)!;
      const b = anchors(rr.road.to)!;
      expect(p[0]![0]).toBeCloseTo(a.x, 4); expect(p[0]![1]).toBeCloseTo(a.y, 4); expect(p[0]![2]).toBeCloseTo(a.z, 4);
      expect(p.at(-1)![0]).toBeCloseTo(b.x, 4); expect(p.at(-1)![2]).toBeCloseTo(b.z, 4);
      expect(Math.max(...p.map((q) => q[1]!))).toBeGreaterThan(Math.max(a.y, b.y));
    }
    expect(routed.some((r) => r.shape === "loop")).toBe(true);
  });

  it("roads to files without a building are counted, not drawn", () => {
    const { routed, missing } = new Router(layout, (p) => (p === "mm/filemap.c" ? null : anchors(p))).route(
      collectRoads(data, { kind: "file", path: "mm/readahead.c" }, 1).roads,
    );
    expect(missing).toBeGreaterThan(0);
    expect(routed.every((r) => r.road.from !== "mm/filemap.c" && r.road.to !== "mm/filemap.c")).toBe(true);
  });

  it("control polygon walks up to just below the LCA and down again", () => {
    const a = anchors("fs/ext4/file.c")!;
    const b = anchors("mm/filemap.c")!;
    const poly = router.controlPolygon("fs/ext4/file.c", a, "mm/filemap.c", b);
    // fs/ext4 and fs on the way up, mm on the way down (the layout has no root district).
    const expectDistricts = router.chain("fs/ext4/file.c").length + router.chain("mm/filemap.c").length;
    expect(poly.length).toBe(2 + expectDistricts);
    const same = router.controlPolygon("fs/ext4/file.c", a, "fs/ext4/readpage.c", anchors("fs/ext4/readpage.c")!);
    expect(same.length).toBe(2); // same deepest district: plain arc
  });

  it("B-spline is clamped to its end points; straighten keeps the ends", () => {
    const ctrl: [number, number, number][] = [[0, 0, 0], [5, 10, 0], [10, 10, 5], [20, 0, 5]];
    const s = pts(bspline(ctrl, 24));
    expect(s[0]).toEqual([0, 0, 0]);
    expect(s.at(-1)![0]).toBeCloseTo(20); expect(s.at(-1)![2]).toBeCloseTo(5);
    const st = straighten(ctrl, 0);
    expect(st[1]![1]).toBeCloseTo(0); // beta 0 = straight line
    expect(st[0]).toEqual(ctrl[0]); expect(st[3]).toEqual(ctrl[3]);
  });
});

describe("edge bundling for busy files (SYNTHETIC stress case, not kernel data)", () => {
  const syn = syntheticBusyCase({ files: 3000, fanOut: 200, fanIn: 60 });
  const synModel = new CityModel(syn.layout);
  const synAnchors = modelAnchors(synModel);
  const synData = new EdgeIndex(syn.calls);

  it("is labelled synthetic and uses only synthetic paths", () => {
    expect((syn.calls.generated_by as { synthetic?: boolean }).synthetic).toBe(true);
    expect(syn.calls.generated_by.provenance).toMatch(/SYNTHETIC/);
    for (const e of syn.calls.edges) expect(e.caller.startsWith("synthetic/")).toBe(true);
  });

  it("bundles the hub's roads and still lands on every roof", () => {
    const { result, summary } = computeRoads(synData, syn.layout, synAnchors, { kind: "file", path: syn.hub }, 1);
    expect(result.busyFiles).toEqual([syn.hub]);
    expect(summary.bundled).toBeGreaterThan(150);
    expect(summary.dashed).toBeGreaterThan(0);
    expect(summary.loops).toBe(1);
    for (const rr of result.routed.filter((r) => r.shape !== "loop")) {
      const p = pts(rr.points);
      const a: Anchor = synAnchors(rr.road.from)!;
      const b: Anchor = synAnchors(rr.road.to)!;
      expect(p[0]![0]).toBeCloseTo(a.x, 3); expect(p[0]![2]).toBeCloseTo(a.z, 3);
      expect(p.at(-1)![0]).toBeCloseTo(b.x, 3); expect(p.at(-1)![2]).toBeCloseTo(b.z, 3);
    }
  });

  it("bundled roads leaving the hub stay closer together than plain arcs", () => {
    const spread = (threshold: number) => {
      const { result } = computeRoads(synData, syn.layout, synAnchors, { kind: "file", path: syn.hub }, 1, { bundleThreshold: threshold });
      // Point a quarter of the way along each outgoing road; mean distance to their centroid.
      const q = result.routed
        .filter((r) => r.road.from === syn.hub && r.road.to !== syn.hub)
        .map((r) => { const p = pts(r.points); return p[Math.floor((p.length - 1) / 4)]!; });
      const c = [0, 1, 2].map((k) => q.reduce((s, v) => s + v[k]!, 0) / q.length);
      return q.reduce((s, v) => s + Math.hypot(v[0]! - c[0]!, v[2]! - c[2]!), 0) / q.length;
    };
    const plain = spread(0);
    const bundled = spread(12);
    expect(bundled).toBeLessThan(plain * 0.7);
  });

  it("thresholds: a file below the threshold is not bundled", () => {
    const set = collectRoads(synData, { kind: "file", path: syn.hub }, 1);
    const deg = roadDegree(set.roads).get(syn.hub)!;
    const { result } = computeRoads(synData, syn.layout, synAnchors, { kind: "file", path: syn.hub }, 1, { bundleThreshold: deg + 1 });
    expect(result.routed.some((r) => r.shape === "bundled")).toBe(false);
  });

  it("caps the number of roads drawn", () => {
    const { summary } = computeRoads(synData, syn.layout, synAnchors, { kind: "file", path: syn.hub }, 1, {}, 50);
    expect(summary.drawn).toBe(50);
    expect(summary.truncated).toBe(summary.roads - 50);
  });
});

describe("road layer (three.js geometry)", () => {
  it("dashed only for indirect unconfirmed; one draw call each; dash distance restarts per road", () => {
    const { result } = computeRoads(data, layout, anchors, { kind: "file", path: "fs/read_write.c" }, 1);
    const layer = new RoadLayer();
    layer.set(result.routed);
    const dashed = result.routed.filter(isDashed);
    expect(dashed.length).toBeGreaterThan(0);
    expect(dashed.every((r) => r.road.kind === "indirect" && r.road.confidence === "unconfirmed")).toBe(true);
    expect(layer.stats.dashed).toBe(dashed.length);
    expect(layer.stats.solid).toBe(result.routed.length - dashed.length);
    expect(layer.group.children.length).toBe(2);
    const ld = layer.dashed.geometry.getAttribute("lineDistance");
    expect(ld).toBeTruthy();
    expect(ld.getX(0)).toBe(0);
    const firstLen = dashed[0]!.points.length / 3 - 1;
    expect(ld.getX(firstLen * 2)).toBe(0); // first vertex of the second road
    expect(layer.solid.geometry.getAttribute("lineDistance")).toBeUndefined();
    layer.clear();
    expect(layer.stats.segments).toBe(0);
  });

  it("intensity: hop 1 brighter than hop 3, busier brighter", () => {
    expect(roadIntensity(1, 1)).toBeGreaterThan(roadIntensity(3, 1));
    expect(roadIntensity(1, 16)).toBeGreaterThan(roadIntensity(1, 1));
    expect(roadIntensity(1, 1e6)).toBeLessThanOrEqual(1);
  });

  it("legend names only the focus and counts", () => {
    const { summary } = computeRoads(data, layout, anchors, { kind: "symbol", id: "fs/read_write.c:new_sync_read" }, 1);
    const t = legendText(summary);
    expect(t).toContain("fs/read_write.c:new_sync_read");
    expect(t).toContain("dashed");
    expect(legendText(null)).toMatch(/select or hover/);
  });
});
