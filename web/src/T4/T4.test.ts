import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { LayoutDoc } from "../shared/contracts";
import { buildIndex, prominence } from "./cityIndex";
import { CityModel, MIN_HEIGHT } from "./cityModel";
import { assertLayout } from "./load";
import { DEFAULT_LOD, distanceToBox, visibleCount } from "./lod";
import { PickGrid, type Ray3 } from "./picking";
import { rng, SYNTHETIC_PREFIX, syntheticLayout } from "./synthetic";

const fixture = (): LayoutDoc =>
  JSON.parse(readFileSync(join(__dirname, "../../../fixtures/samples/layout.sample.json"), "utf8")) as LayoutDoc;

describe("cityIndex", () => {
  it("indexes every fixture building exactly once", () => {
    const layout = fixture();
    const ix = buildIndex(layout);
    expect(ix.count).toBe(layout.buildings.length);
    expect(ix.byPath.get("mm/filemap.c")).toBe(layout.buildings.findIndex((b) => b.path === "mm/filemap.c"));
    const seen = new Uint8Array(ix.count);
    ix.chunks.forEach((c, ci) =>
      c.order.forEach((b, s) => {
        seen[b]!++;
        expect(ix.chunkOf[b]).toBe(ci);
        expect(ix.slotOf[b]).toBe(s);
      }),
    );
    expect([...seen].every((v) => v === 1)).toBe(true);
  });

  it("orders each chunk by descending prominence", () => {
    const ix = buildIndex(fixture());
    for (const c of ix.chunks) {
      const p = [...c.order].map((b) => prominence(ix.w[b]!, ix.d[b]!, ix.h[b]!));
      for (let k = 1; k < p.length; k++) expect(p[k]!).toBeLessThanOrEqual(p[k - 1]!);
    }
  });

  it("groups by district depth and splits big chunks into tiles", () => {
    const ix = buildIndex(fixture(), { chunkDepth: 1 });
    expect(new Set(ix.chunks.map((c) => c.district))).toEqual(new Set(["block", "fs", "mm"]));
    const split = buildIndex(fixture(), { chunkDepth: 1, maxChunk: 50 });
    expect(split.chunks.length).toBeGreaterThan(3);
    expect(split.chunks.reduce((a, c) => a + c.order.length, 0)).toBe(ix.count);
  });
});

describe("lod", () => {
  const prom = Float32Array.from([10, 5, 3, 2, 1, 0.5, 0.25, 0.1]);
  it("draws everything up close or when disabled", () => {
    expect(visibleCount(prom, 0, DEFAULT_LOD)).toBe(8);
    expect(visibleCount(prom, 1e9, { ...DEFAULT_LOD, minPixels: 0 })).toBe(8);
  });
  it("drops small buildings with distance, keeping minKeep landmarks", () => {
    const p = { ...DEFAULT_LOD, minKeep: 2 };
    let last = Infinity;
    for (const d of [10, 100, 1000, 10000, 1e6]) {
      const k = visibleCount(prom, d, p);
      expect(k).toBeLessThanOrEqual(last);
      expect(k).toBeGreaterThanOrEqual(2);
      last = k;
    }
    expect(visibleCount(prom, 1e6, p)).toBe(2);
  });
  it("distanceToBox is zero inside and euclidean outside", () => {
    expect(distanceToBox(1, 1, 1, 0, 2, 2, 0, 2)).toBe(0);
    expect(distanceToBox(5, 0, 0, 0, 2, 2, 0, 0)).toBe(3);
  });
});

describe("picking", () => {
  const layout = syntheticLayout({ files: 4000, seed: 7 });
  const ix = buildIndex(layout);
  const grid = new PickGrid(ix);

  it("matches brute force on random rays", () => {
    const r = rng(42);
    const { minX, maxX, minZ, maxZ } = ix.bounds;
    let hits = 0;
    for (let k = 0; k < 400; k++) {
      const o = new THREE.Vector3(minX + r() * (maxX - minX), 20 + r() * 300, minZ + r() * (maxZ - minZ));
      const t = new THREE.Vector3(minX + r() * (maxX - minX), 0, minZ + r() * (maxZ - minZ));
      const d = t.sub(o).normalize();
      const ray: Ray3 = { ox: o.x, oy: o.y, oz: o.z, dx: d.x, dy: d.y, dz: d.z };
      const a = grid.pick(ray), b = grid.pickBrute(ray);
      expect(a?.index ?? -1).toBe(b?.index ?? -1);
      if (a) hits++;
    }
    expect(hits).toBeGreaterThan(100);
  });

  it("a straight-down ray at a building's centre hits it", () => {
    for (const i of [0, 17, 999, 3999]) {
      const hit = grid.pick({ ox: ix.x[i]!, oy: 1e4, oz: ix.z[i]!, dx: 0, dy: -1, dz: 0 });
      expect(hit?.index).toBe(i);
      expect(hit!.point[1]).toBeCloseTo(ix.h[i]!, 3);
    }
  });

  it("misses rays that point away from the city and respects accept()", () => {
    expect(grid.pick({ ox: 0, oy: 50, oz: 0, dx: 0, dy: 1, dz: 0 })).toBeNull();
    expect(grid.pick({ ox: ix.x[5]!, oy: 1e4, oz: ix.z[5]!, dx: 0, dy: -1, dz: 0 }, (i) => i !== 5)).toBeNull();
  });
});

describe("synthetic layout (labelled SYNTHETIC, not kernel data)", () => {
  it("has the requested size, is deterministic and clearly labelled", () => {
    const a = syntheticLayout({ files: 2500, seed: 3 });
    const b = syntheticLayout({ files: 2500, seed: 3 });
    expect(a.buildings.length).toBe(2500);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.generated_by.synthetic).toBe(true);
    expect(a.generated_by.provenance).toMatch(/SYNTHETIC/);
    expect(a.buildings.every((x) => x.path.startsWith(`${SYNTHETIC_PREFIX}/`))).toBe(true);
    expect(a.districts.every((x) => x.path.startsWith(`${SYNTHETIC_PREFIX}/`))).toBe(true);
    expect(() => assertLayout(a)).not.toThrow();
  });

  it("buildings lie inside bounds and their districts, without overlapping", () => {
    const L = syntheticLayout({ files: 3000, seed: 9 });
    const dist = new Map(L.districts.map((d) => [d.path, d]));
    for (const b of L.buildings) {
      expect(b.x - b.w / 2).toBeGreaterThanOrEqual(L.bounds.min_x - 1e-6);
      expect(b.x + b.w / 2).toBeLessThanOrEqual(L.bounds.max_x + 0.01);
      const d = dist.get(b.district!)!;
      expect(b.x - b.w / 2).toBeGreaterThanOrEqual(d.x - 0.02);
      expect(b.z + b.d / 2).toBeLessThanOrEqual(d.z + d.d + 0.02);
    }
    const grid = new PickGrid(buildIndex(L));
    // overlap check via the grid: centre ray of each building hits that building first
    const ix = buildIndex(L);
    for (let i = 0; i < ix.count; i += 7) {
      const hit = grid.pick({ ox: ix.x[i]!, oy: 1e4, oz: ix.z[i]!, dx: 0, dy: -1, dz: 0 });
      expect(hit?.index).toBe(i);
    }
  });
});

describe("CityModel (no WebGL needed)", () => {
  it("builds one instanced mesh per chunk with correct matrices", () => {
    const layout = fixture();
    const m = new CityModel(layout);
    expect(m.chunkMeshes.length).toBe(m.index.chunks.length);
    expect(m.chunkMeshes.reduce((a, x) => a + x.count, 0)).toBe(layout.buildings.length);
    const i = m.indexOf("mm/readahead.c");
    expect(i).toBeGreaterThanOrEqual(0);
    const mesh = m.chunkMeshes[m.index.chunkOf[i]!]!;
    const mat = new THREE.Matrix4();
    mesh.getMatrixAt(m.index.slotOf[i]!, mat);
    const pos = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    mat.decompose(pos, q, s);
    const b = layout.buildings[i]!;
    expect(pos.x).toBeCloseTo(b.x, 4);
    expect(pos.z).toBeCloseTo(b.z, 4);
    expect(s.x).toBeCloseTo(b.w, 4);
    expect(s.y).toBeCloseTo(Math.max(b.height, MIN_HEIGHT), 4);
    expect(m.indexOf("not/a/file.c")).toBe(-1);
  });

  it("colours: setColor, setColors with fallback, resetColors", () => {
    const m = new CityModel(fixture());
    const i = m.indexOf("mm/filemap.c");
    const base = m.getColor(i).clone();
    m.setColor(i, 0xff0000);
    expect(m.getColor(i).getHex()).toBe(0xff0000);
    m.setColors((_k, p) => (p.startsWith("block/") ? "#00ff00" : null));
    expect(m.getColor(m.indexOf("block/blk-core.c")).getHex()).toBe(0x00ff00);
    expect(m.getColor(i).equals(base)).toBe(true);
    m.resetColors();
    expect(m.getColor(m.indexOf("block/blk-core.c")).getHex()).toBe(m.defaultColor(m.indexOf("block/blk-core.c")).getHex());
  });

  it("setHeights updates matrices and picking", () => {
    const m = new CityModel(fixture());
    const i = m.indexOf("fs/read_write.c");
    m.setHeights((k) => (k === i ? 500 : null));
    expect(m.index.maxHeight).toBe(500);
    expect(m.roofOf(i).y).toBe(500);
    const hit = m.pickRay({ ox: m.index.x[i]!, oy: 1e4, oz: m.index.z[i]!, dx: 0, dy: -1, dz: 0 });
    expect(hit?.index).toBe(i);
    expect(hit!.point[1]).toBeCloseTo(500, 3);
  });

  it("LOD thins far chunks, and picking skips buildings LOD hid", () => {
    const m = new CityModel(syntheticLayout({ files: 5000, seed: 2 }));
    const near = m.updateLod({ x: 0, y: 1, z: 0 }, { ...DEFAULT_LOD, minPixels: 0 });
    expect(near).toBe(5000);
    const far = m.updateLod({ x: 0, y: 1e5, z: 0 }, DEFAULT_LOD);
    expect(far).toBeLessThan(5000);
    expect(far).toBeGreaterThanOrEqual(m.index.chunks.length * Math.min(DEFAULT_LOD.minKeep, 1));
    const hidden = [...Array(m.index.count).keys()].find((k) => !m.isDrawn(k))!;
    const hit = m.pickRay({ ox: m.index.x[hidden]!, oy: 1e4, oz: m.index.z[hidden]!, dx: 0, dy: -1, dz: 0 });
    expect(hit?.index ?? -1).not.toBe(hidden);
  });

  it("hover and selection markers follow the building", () => {
    const m = new CityModel(fixture());
    const i = m.indexOf("mm/filemap.c");
    m.setSelected(i);
    expect(m.selectMarker.visible).toBe(true);
    expect(m.selectMarker.position.x).toBeCloseTo(m.index.x[i]!, 4);
    m.setSelected(-1);
    expect(m.selectMarker.visible).toBe(false);
    m.setHovered(i);
    expect(m.hoverMarker.visible).toBe(true);
  });

  it("builds a 100k-building SYNTHETIC city in reasonable time", () => {
    const t0 = performance.now();
    const layout = syntheticLayout({ files: 100_000, seed: 1 });
    const t1 = performance.now();
    const m = new CityModel(layout);
    const t2 = performance.now();
    expect(m.index.count).toBe(100_000);
    // Each chunk is at most 4096 instances, so draw calls stay in the tens.
    expect(m.chunkMeshes.every((c) => c.count <= 4096)).toBe(true);
    expect(m.chunkMeshes.length).toBeLessThan(200);
    const r = rng(5);
    const t3 = performance.now();
    for (let k = 0; k < 1000; k++) {
      const o = new THREE.Vector3(r() * layout.bounds.max_x, 400, r() * layout.bounds.max_z);
      const d = new THREE.Vector3(r() - 0.5, -1, r() - 0.5).normalize();
      m.pickRay({ ox: o.x, oy: o.y, oz: o.z, dx: d.x, dy: d.y, dz: d.z });
    }
    const t4 = performance.now();
    console.log(`synthetic 100k: generate ${(t1 - t0).toFixed(0)} ms, model ${(t2 - t1).toFixed(0)} ms, ` +
      `${m.chunkMeshes.length} chunks, pick ${((t4 - t3) / 1000).toFixed(3)} ms/ray`);
    expect(t2 - t1).toBeLessThan(5000);
    expect((t4 - t3) / 1000).toBeLessThan(2);
  });
});
