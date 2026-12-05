import { describe, expect, it, vi } from "vitest";
import type { ChurnOverlay, LayoutDoc } from "../shared/contracts";
import { MIN_HEIGHT } from "../T4/cityModel";
import { apiWriter, easeInOutCubic, fastWriter, HeightAnimation, lerpHeights } from "./animator";
import { AGE_BEFORE, AGE_NEW_HERE, AGE_UNKNOWN, COMMIT_BINS, commitColor, fileColor, legendRows } from "./colors";
import { HistoryController } from "./controller";
import { ghostMoves } from "./ghosts";
import {
  birthStep, checkUnion, HistoryError, historyFromChurn, historyFromLayouts, indexChurn, orderTags, originOf, PIN_STEP,
} from "./history";
import { resolveHistory } from "./data";
import { FakeView, fixtureChurn, fixtureLayout, syntheticFixtureHistory } from "./testkit";

const SYN = syntheticFixtureHistory(3);

function churnDoc(files: ChurnOverlay["files"], tags = ["v1", "v2", "v3"]): ChurnOverlay {
  const f = fixtureChurn();
  return { ...f, window: { from: "v0", to: f.window.to, tags }, files };
}

describe("origin and first_tag (T3: null means 'before window' or 'not yet tagged')", () => {
  const tags = ["v1", "v2", "v3"];
  it("classifies every case", () => {
    expect(originOf(undefined, tags)).toBe("before"); // no entry = 0 commits = existed before the window
    expect(originOf({ path: "a", commits: 3, first_tag: "v2", last_tag: "v3" }, tags)).toBe("added");
    expect(originOf({ path: "a", commits: 3, first_tag: "v2", last_tag: null }, tags)).toBe("added");
    expect(originOf({ path: "a", commits: 3, first_tag: null, last_tag: "v1" }, tags)).toBe("before");
    expect(originOf({ path: "a", commits: 3, first_tag: null, last_tag: null }, tags)).toBe("unknown");
    expect(originOf({ path: "a", commits: 3 }, tags)).toBe("unknown");
    expect(originOf({ path: "a", commits: 3, first_tag: "v9", last_tag: "v9" }, tags)).toBe("unknown");
  });

  it("birth step: index of first_tag, -1 when present throughout", () => {
    expect(birthStep({ path: "a", commits: 1, first_tag: "v2" }, tags)).toBe(1);
    expect(birthStep({ path: "a", commits: 1, first_tag: null, last_tag: null }, tags)).toBe(-1);
    expect(birthStep(undefined, tags)).toBe(-1);
  });

  it("indexes the fixture churn sample", () => {
    const c = indexChurn(fixtureChurn());
    expect(c.tags).toEqual(["v7.4-rc5"]);
    expect(c.byPath.size).toBe(fixtureChurn().files.length);
    expect(c.counts.added + c.counts.before + c.counts.unknown).toBe(c.byPath.size);
    expect(() => indexChurn({ ...fixtureChurn(), schema_version: "2.0.0" })).toThrow(HistoryError);
  });
});

describe("churn-only history", () => {
  it("files added in the window are absent before their first tag", () => {
    const layout = fixtureLayout();
    const [a, b] = [layout.buildings[0]!.path, layout.buildings[1]!.path];
    const churn = indexChurn(churnDoc([
      { path: a, commits: 5, first_tag: "v2", last_tag: "v3" },
      { path: b, commits: 1, first_tag: null, last_tag: null },
    ]));
    const h = historyFromChurn(churn);
    expect(h.steps.map((s) => s.id)).toEqual(["v1", "v2", "v3", PIN_STEP]);
    const paths = layout.buildings.map((x) => x.path);
    const base = layout.buildings.map((x) => x.height);
    const at0 = h.heightsFor(paths, base, 0);
    expect(at0[0]).toBe(0);
    expect(at0[1]).toBeCloseTo(base[1]!, 5); // unknown origin: kept
    expect(h.heightsFor(paths, base, 1)[0]).toBeCloseTo(base[0]!, 5);
    expect(h.heightsFor(paths, base, 3)).toEqual(Float32Array.from(base));
    expect(h.ghostsAt(new Set(paths), 0)).toEqual([]);
  });
});

describe("tag layouts (SYNTHETIC, from T6's engine via pipeline/T15/synth_tags.py)", () => {
  it("are labelled synthetic and ordered oldest first", () => {
    const h = historyFromLayouts(SYN.pin, [SYN.tags[2]!, SYN.tags[0]!, SYN.tags[1]!]);
    expect(h.synthetic).toBe(true);
    expect(h.steps.map((s) => s.id)).toEqual(["SYNTHETIC-1", "SYNTHETIC-2", "SYNTHETIC-3", PIN_STEP]);
    expect(h.steps.slice(0, 3).every((s) => s.synthetic && s.label.includes("synthetic"))).toBe(true);
  });

  it("refuses layouts packed with a different union (T6)", () => {
    expect(checkUnion(SYN.pin, SYN.tags)).toEqual([]);
    expect(checkUnion(fixtureLayout(), SYN.tags)[0]).toMatch(/union_of/);
    const other = syntheticFixtureHistory(2, 99);
    expect(checkUnion(SYN.pin, [other.tags[0]!]).join()).toMatch(/differs/);
    expect(() => historyFromLayouts(SYN.pin, [other.tags[0]!])).toThrow(HistoryError);
    // resolveHistory falls back to churn rather than mixing
    const r = resolveHistory(fixtureLayout(), SYN.tags, indexChurn(fixtureChurn()));
    expect(r.history?.source).toBe("churn");
    expect(r.note).toMatch(/ignored/);
  });

  it("heights per step come from that step's layout; absent files are 0; deleted files are ghosts", () => {
    const h = historyFromLayouts(SYN.pin, SYN.tags);
    const paths = SYN.pin.buildings.map((b) => b.path);
    const base = SYN.pin.buildings.map((b) => b.height);
    const old = new Map(SYN.tags[0]!.buildings.map((b) => [b.path, b.height]));
    const h0 = h.heightsFor(paths, base, 0);
    paths.forEach((p, i) => expect(h0[i]).toBeCloseTo(old.get(p) ?? 0, 4));
    expect(Array.from(h0).some((x) => x === 0)).toBe(true);
    const ghosts = h.ghostsAt(new Set(paths), 0);
    expect(ghosts.length).toBeGreaterThan(0);
    expect(ghosts.every((g) => g.path.includes("SYNTHETIC_removed_"))).toBe(true);
    expect(h.ghostsAt(new Set(paths), 3)).toEqual([]);
  });

  it("orderTags uses the churn tag order, then union order", () => {
    expect(orderTags(["v7.2", "x", "v7.1"], ["v7.1", "v7.2"], ["x"])).toEqual(["v7.1", "v7.2", "x"]);
  });
});

describe("colours", () => {
  it("commit bins are monotone and cover 0", () => {
    expect(commitColor(0)).toBe(COMMIT_BINS[0]![1]);
    expect(commitColor(5)).toBe(0x20868f);
    expect(commitColor(10_000)).toBe(COMMIT_BINS[COMMIT_BINS.length - 1]![1]);
  });

  it("age mode distinguishes before / added / added-here / unknown", () => {
    const c = indexChurn(churnDoc([
      { path: "a", commits: 2, first_tag: "v2", last_tag: "v2" },
      { path: "b", commits: 2, first_tag: null, last_tag: "v1" },
      { path: "c", commits: 2, first_tag: null, last_tag: null },
    ]));
    expect(fileColor("age", "b", c, null)).toBe(AGE_BEFORE);
    expect(fileColor("age", "zzz", c, null)).toBe(AGE_BEFORE);
    expect(fileColor("age", "c", c, null)).toBe(AGE_UNKNOWN);
    expect(fileColor("age", "a", c, "v2")).toBe(AGE_NEW_HERE);
    expect(fileColor("age", "a", c, "v3")).not.toBe(AGE_NEW_HERE);
    expect(fileColor("commits", "zzz", c, null)).toBe(COMMIT_BINS[0]![1]);
    expect(fileColor("none", "a", c, null)).toBeNull();
    expect(legendRows("age", c).some(([, l]) => /unknown/.test(l))).toBe(true);
  });
});

describe("animation", () => {
  it("eases and interpolates, NaN keeps the start", () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    const out = lerpHeights(Float32Array.of(0, 10, 4), Float32Array.of(10, 0, NaN), 0.5, new Float32Array(3));
    expect(Array.from(out)).toEqual([5, 5, 4]);
  });

  it("fast writer leaves the model exactly as the API writer does", () => {
    const layout = fixtureLayout();
    const a = new FakeView(layout), b = new FakeView(layout);
    const to = Float32Array.from(layout.buildings.map((x, i) => (i % 3 ? x.height * 2 : 0)));
    const from = Float32Array.from(layout.buildings.map((x) => x.height));
    const wa = apiWriter(a.model), wb = fastWriter(b.model);
    expect(wb.kind).toBe("fast");
    wa.begin(from, to); wb.begin(from, to);
    const mid = lerpHeights(from, to, 0.4, new Float32Array(from.length));
    wa.frame(mid); wb.frame(mid);
    // mid-animation the instance matrices already agree
    a.model.chunkMeshes.forEach((m, k) => expect(Array.from(b.model.chunkMeshes[k]!.instanceMatrix.array)).toEqual(Array.from(m.instanceMatrix.array)));
    wa.end(to); wb.end(to);
    expect(Array.from(b.model.index.h)).toEqual(Array.from(a.model.index.h));
    expect(b.model.index.maxHeight).toBe(a.model.index.maxHeight);
    const i = to.findIndex((x) => x > 0);
    expect(b.model.roofOf(i).y).toBeCloseTo(to[i]!, 4);
    expect(b.model.roofOf(0).y).toBeCloseTo(MIN_HEIGHT, 6); // sunk to the ground
  });

  it("throttles writes to the budget", () => {
    let clock = 0;
    const writes: number[] = [];
    const writer = { kind: "api" as const, begin: () => { clock += 30; }, frame: () => { writes.push(clock); clock += 30; }, end: () => { clock += 30; } };
    const anim = new HeightAnimation(new Float32Array(4), Float32Array.of(1, 2, 3, 4), writer, 1000, 0.5, () => clock);
    let frames = 0;
    while (anim.tick(16)) frames++;
    expect(frames).toBeGreaterThan(55);
    // each write costs 30 ms of budget 0.5 -> at most one write per 60 ms of animation
    expect(writes.length).toBeLessThan(1000 / 60 + 2);
    expect(anim.done).toBe(true);
  });
});

describe("controller on the real CityModel", () => {
  it("slides to an old SYNTHETIC tag and back: rise, sink, ghosts, restore", () => {
    const h = historyFromLayouts(SYN.pin, SYN.tags);
    const v = new FakeView(SYN.pin);
    const c = new HistoryController(h, indexChurn(fixtureChurn()), { durationMs: 300 });
    const settled = vi.fn();
    c.onSettled(settled);
    c.attach(v.asView());
    expect(c.step).toBe(3);
    const pinH = Array.from(v.model.index.h);
    SYN.pin.buildings.forEach((b, i) => expect(pinH[i]).toBeCloseTo(b.height, 4));

    c.setStep(0);
    expect(c.state().animating).toBe(true);
    const frames = v.run();
    expect(frames).toBeGreaterThan(10);
    c.finishNow();
    expect(settled).toHaveBeenCalled();
    const old = new Map(SYN.tags[0]!.buildings.map((b) => [b.path, b.height]));
    SYN.pin.buildings.forEach((b, i) => expect(v.model.index.h[i]).toBeCloseTo(old.get(b.path) ?? 0, 4));
    const st = c.state();
    expect(st.absent).toBeGreaterThan(0);
    expect(st.ghosts).toBe(h.ghostsAt(new Set(SYN.pin.buildings.map((b) => b.path)), 0).length);
    expect(v.overlays.children).toContain(c.ghosts.group);
    expect(st.lastAnimation?.writes).toBeGreaterThan(2);

    c.setStep(3, false);
    SYN.pin.buildings.forEach((b, i) => expect(v.model.index.h[i]).toBeCloseTo(b.height, 4));
    expect(c.state().ghosts).toBe(0);

    c.setStep(1);
    c.detach(true); // mid-animation: finishes, then restores the layout's heights and colours
    SYN.pin.buildings.forEach((b, i) => expect(v.model.index.h[i]).toBeCloseTo(b.height, 4));
    expect(v.overlays.children).not.toContain(c.ghosts.group);
    for (let i = 0; i < v.model.index.count; i++) expect(v.model.getColor(i).getHex()).toBe(new FakeView(SYN.pin).model.getColor(i).getHex());
  });

  it("colours buildings from churn and restores them; age mode follows the slider", () => {
    const layout = fixtureLayout();
    const churn = indexChurn(fixtureChurn());
    const v = new FakeView(layout);
    const before = Array.from({ length: v.model.index.count }, (_, i) => v.model.getColor(i).getHex());
    const c = new HistoryController(historyFromChurn(churn), churn, { durationMs: 0 });
    c.attach(v.asView());
    const k = layout.buildings.findIndex((b) => churn.byPath.has(b.path));
    expect(v.model.getColor(k).getHex()).toBe(commitColor(churn.byPath.get(layout.buildings[k]!.path)!.commits));
    c.setMode("age");
    const added = layout.buildings.findIndex((b) => churn.byPath.get(b.path)?.first_tag === "v7.4-rc5");
    if (added >= 0) {
      c.setStep(0, false); // at v7.4-rc5 the file is new: white, and present
      expect(v.model.getColor(added).getHex()).toBe(AGE_NEW_HERE);
    }
    c.detach(true);
    before.forEach((hex, i) => expect(v.model.getColor(i).getHex()).toBe(hex));
  });

  it("ghostMoves: from-ghosts sink, to-ghosts rise", () => {
    const g = (p: string, h: number) => ({ path: p, x: 0, z: 0, w: 1, d: 1, height: h });
    const m = ghostMoves([g("a", 2), g("b", 3)], [g("b", 5), g("c", 1)]);
    expect(m.map((x) => [x.box.path, x.h0, x.h1])).toEqual([["a", 2, 0], ["b", 3, 5], ["c", 0, 1]]);
  });
});

describe("DoD 3: what the slider displays comes from the data", () => {
  it("step labels are churn window tags, layout tags or the pin commit", () => {
    const churn = indexChurn(fixtureChurn());
    for (const s of historyFromChurn(churn).steps) {
      expect(churn.tags.includes(s.id) || (s.id === PIN_STEP && s.label.includes(churn.doc.kernel.commit.slice(0, 12)))).toBe(true);
    }
    const h = historyFromLayouts(SYN.pin, SYN.tags);
    const known = new Set(SYN.tags.map((t: LayoutDoc) => t.tag));
    for (const s of h.steps) expect(known.has(s.id) || s.id === PIN_STEP).toBe(true);
  });
});
