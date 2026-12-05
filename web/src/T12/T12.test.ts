// Pure parts of T12: condition expressions, the config index, the colour
// ledger and annex geometry. Real inputs: the committed config overlay
// (fixture-sized in git, full-size if `make overlay-T2` was run locally) and
// T0's fixture layout and tree.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { ConfigOverlay, LayoutDoc, TreeDoc } from "../shared/contracts";
import { CityModel } from "../T4/cityModel";
import { AnnexLayer, ANNEX_OUT, annexBox, computeAnnexes, moduleColor } from "./annexes";
import { conditionSymbols, describeCondition, formatCondition, parseCondition } from "./condition";
import { ConfigIndex, isConfigOverlay } from "./configIndex";
import { ColorLedger, fogged } from "./paint";

const root = join(__dirname, "../../..");
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"));
const layout = json("fixtures/samples/layout.sample.json") as LayoutDoc;
const tree = json("fixtures/samples/tree.sample.json") as TreeDoc;
const committed = json("data/overlay/config-arm64-defconfig.json") as ConfigOverlay;

/**
 * TEST INPUT, NOT KERNEL DATA: real fixture paths with invented module
 * membership, because no slice file is a module under arm64 defconfig.
 * Never displayed; only used to exercise annexes.
 */
function testModuleDoc(): ConfigOverlay {
  const files = layout.buildings.map((b) => b.path).filter((p) => p.startsWith("fs/ext4/") && p.endsWith(".c")).slice(0, 5);
  return {
    ...committed,
    files: [
      ...files.map((path, k) => ({ path, status: "module" as const, module: k < 3 ? "testmod_a" : "testmod_b" })),
      { path: "mm/nommu.c", status: "not_built" as const },
    ],
    modules: [{ name: "testmod_a", files: files.slice(0, 3) }],
  };
}

describe("Kbuild condition expressions", () => {
  it("parses T1's composite conditions as expressions", () => {
    const e = parseCondition("EXT4_FS && EXT4_FS_POSIX_ACL");
    expect(e).toEqual({ kind: "and", args: [{ kind: "sym", name: "EXT4_FS" }, { kind: "sym", name: "EXT4_FS_POSIX_ACL" }] });
    expect(conditionSymbols(e)).toEqual(["EXT4_FS", "EXT4_FS_POSIX_ACL"]);
    expect(describeCondition("EXT4_FS && EXT4_FS_POSIX_ACL")).toBe("CONFIG_EXT4_FS && CONFIG_EXT4_FS_POSIX_ACL");
  });

  it("keeps precedence and needed parentheses only", () => {
    const e = parseCondition("(A || B) && !C && (D)");
    expect(formatCondition(e)).toBe("(A || B) && !C && D");
    expect(conditionSymbols(e)).toEqual(["A", "B", "C", "D"]);
    expect(formatCondition(parseCondition("A || B && C"))).toBe("A || B && C");
    expect(parseCondition("A || B && C").kind).toBe("or");
    expect(formatCondition(parseCondition("!(A && B)"))).toBe("!(A && B)");
    expect(conditionSymbols(parseCondition("CONFIG_X"))).toEqual(["X"]);
  });

  it("y is obj-y, junk is shown verbatim, empty is nothing", () => {
    expect(describeCondition("y")).toMatch(/^y \(obj-y/);
    expect(parseCondition("A &&").kind).toBe("raw");
    expect(parseCondition("A == B").kind).toBe("raw");
    expect(describeCondition("$(foo)")).toBe("$(foo)");
    expect(describeCondition(undefined)).toBeNull();
    expect(describeCondition("  ")).toBeNull();
  });

  it("every Kbuild condition in the fixture tree parses", () => {
    const conds = tree.files.map((f) => f.kbuild?.condition).filter((c): c is string => !!c);
    expect(conds.length).toBeGreaterThan(0);
    for (const c of conds) expect(parseCondition(c).kind).not.toBe("raw");
  });
});

describe("ConfigIndex over T2's committed overlay", () => {
  const cfg = new ConfigIndex(committed);

  it("reads statuses, treats unlisted files as unknown", () => {
    expect(isConfigOverlay(committed)).toBe(true);
    expect(cfg.label).toBe("arm64 defconfig");
    expect(cfg.status("mm/filemap.c")).toBe("builtin");
    expect(cfg.status("fs/ext4/acl.c")).toBe("builtin");
    expect(cfg.status("mm/nommu.c")).toBe("not_built");
    expect(cfg.status("fs/ext4/ext4.h")).toBe("unknown"); // headers are not listed
    expect(cfg.entry("mm/nommu.c").reason).toBeTruthy();
  });

  it("counts every layout building once", () => {
    const c = cfg.count(layout.buildings.map((b) => b.path));
    expect(c.builtin + c.module + c.not_built + c.unknown).toBe(layout.buildings.length);
    expect(c.not_built).toBeGreaterThan(0);
    const mm = cfg.countUnder("mm", layout.buildings.map((b) => b.path));
    expect(mm.builtin).toBeGreaterThan(0);
  });

  it("rejects other overlays and other major versions", () => {
    expect(() => new ConfigIndex({ ...committed, overlay: "churn" } as unknown as ConfigOverlay)).toThrow();
    expect(() => new ConfigIndex({ ...committed, schema_version: "2.0.0" })).toThrow();
  });

  it("collects modules from files[] even when modules[] misses one", () => {
    const m = new ConfigIndex(testModuleDoc());
    expect(m.moduleCount).toBe(2);
    expect(m.module("testmod_a")!.files).toHaveLength(3);
    expect(m.module("testmod_b")!.files).toHaveLength(2);
  });
});

describe("ColorLedger (fog without clobbering other overlays)", () => {
  const cfg = new ConfigIndex(committed);
  const hexes = (m: CityModel) => Array.from({ length: m.index.count }, (_, i) => m.getColor(i).getHex());

  it("fogs exactly the not_built buildings and restores them", () => {
    const m = new CityModel(layout);
    const before = hexes(m);
    const L = new ColorLedger(m);
    const n = L.apply((p) => cfg.status(p));
    expect(n).toBe(cfg.count(m.index.paths).not_built);
    const after = hexes(m);
    m.index.paths.forEach((p, i) => {
      if (cfg.status(p) === "not_built") expect(after[i]).not.toBe(before[i]);
      else expect(after[i]).toBe(before[i]);
    });
    expect(L.restore()).toBe(n);
    expect(hexes(m)).toEqual(before);
  });

  it("fogs on top of an earlier tint, and leaves a later repaint alone on restore", () => {
    const m = new CityModel(layout);
    const tint = new THREE.Color(0xff0000);
    m.setColors(() => tint); // another overlay (say T14) ran first
    const L = new ColorLedger(m);
    L.apply((p) => cfg.status(p));
    const i = m.index.paths.findIndex((p) => cfg.status(p) === "not_built");
    const j = m.index.paths.findIndex((p, k) => k > i && cfg.status(p) === "not_built");
    expect(m.getColor(i).getHex()).toBe(fogged(tint).getHex());
    expect(m.getColor(m.index.paths.indexOf("mm/filemap.c")).getHex()).toBe(0xff0000);
    m.setColor(j, new THREE.Color(0x00ff00)); // another overlay repaints one fogged building
    L.restore();
    expect(m.getColor(i).getHex()).toBe(0xff0000);
    expect(m.getColor(j).getHex()).toBe(0x00ff00);
  });

  it("apply twice does not fog twice", () => {
    const m = new CityModel(layout);
    const L = new ColorLedger(m);
    L.apply((p) => cfg.status(p));
    const once = hexes(m);
    L.apply((p) => cfg.status(p));
    expect(hexes(m)).toEqual(once);
  });
});

describe("module annexes", () => {
  it("sit on the +x/+z corner, reach ANNEX_OUT past the walls, stay below the roof", () => {
    const b = new THREE.Box3(new THREE.Vector3(10, 0, 20), new THREE.Vector3(14, 8, 26));
    const a = annexBox(b);
    expect(a.x + a.w / 2).toBeCloseTo(14 + ANNEX_OUT);
    expect(a.z + a.d / 2).toBeCloseTo(26 + ANNEX_OUT);
    expect(a.x - a.w / 2).toBeGreaterThan(10);
    expect(a.h).toBeLessThan(8);
    expect(annexBox(new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0.25, 1))).h).toBeLessThan(0.25);
  });

  it("never reach into a neighbouring building of the fixture layout", () => {
    const m = new CityModel(layout);
    const box = new THREE.Box3();
    const boxes = Array.from({ length: m.index.count }, (_, i) => m.boxOf(i, new THREE.Box3()));
    let clashes = 0;
    for (let i = 0; i < m.index.count; i++) {
      const a = annexBox(m.boxOf(i, box));
      const ab = new THREE.Box3(new THREE.Vector3(a.x - a.w / 2, 0, a.z - a.d / 2), new THREE.Vector3(a.x + a.w / 2, a.h, a.z + a.d / 2));
      boxes.forEach((o, k) => {
        if (k === i) return;
        const ox = Math.min(ab.max.x, o.max.x) - Math.max(ab.min.x, o.min.x);
        const oz = Math.min(ab.max.z, o.max.z) - Math.max(ab.min.z, o.min.z);
        if (ox > 1e-6 && oz > 1e-6) clashes++;
      });
    }
    expect(clashes).toBe(0);
  });

  it("one per module file; focus lights a module and links its files", () => {
    const m = new CityModel(layout);
    const cfg = new ConfigIndex(testModuleDoc());
    const ann = computeAnnexes(m, cfg);
    expect(ann).toHaveLength(5);
    const L = new AnnexLayer();
    L.build(m, cfg);
    expect(L.group.children).toHaveLength(1);
    L.setFocusModule("testmod_a");
    expect(L.linkCount).toBe(2); // star over 3 files
    L.setFocusModule(null);
    expect(L.linkCount).toBe(0);
    expect(moduleColor("testmod_a").getHex()).toBe(moduleColor("testmod_a").getHex());
    L.dispose();
    expect(L.group.children).toHaveLength(0);
  });
});

const fullLayout = join(root, "data/layout.json");
const isFull = committed.files.length > 1000;
describe.skipIf(!existsSync(fullLayout) || !isFull)("full data (local only: data/layout.json and the full overlay)", () => {
  it("fogs and annexes the whole kernel in reasonable time", () => {
    const big = JSON.parse(readFileSync(fullLayout, "utf8")) as LayoutDoc;
    const m = new CityModel(big);
    const cfg = new ConfigIndex(committed);
    const t0 = performance.now();
    const n = new ColorLedger(m).apply((p) => cfg.status(p));
    const L = new AnnexLayer();
    L.build(m, cfg);
    const ms = performance.now() - t0;
    const c = cfg.count(m.index.paths);
    expect(n).toBe(c.not_built);
    expect(L.annexes.length).toBe(c.module);
    console.log(`T12 full data: ${m.index.count} buildings, ${n} fogged, ${L.annexes.length} annexes, ${ms.toFixed(0)} ms`);
    expect(ms).toBeLessThan(2000);
  }, 60000);
});
