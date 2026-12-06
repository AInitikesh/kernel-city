import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CallsDoc, InitcallsDoc, LayoutDoc, SymbolsDoc, TreeDoc } from "../shared/contracts";
import { DataIndex } from "../T5/data";
import { buildGraph } from "../T11/graph";
import { InitcallModel, installEdges, levelLabel, toCallEdges } from "./model";

const ROOT = join(__dirname, "../../..");
const json = <T>(p: string): T => JSON.parse(readFileSync(join(ROOT, p), "utf8")) as T;
const sample = () => json<InitcallsDoc>("fixtures/samples/initcalls.sample.json");
const fixtureData = () =>
  new DataIndex({
    tree: json<TreeDoc>("fixtures/samples/tree.sample.json"),
    layout: json<LayoutDoc>("fixtures/samples/layout.sample.json"),
    symbols: json<SymbolsDoc>("fixtures/samples/symbols.sample.json"),
    calls: json<CallsDoc>("fixtures/samples/calls.sample.json"),
    source: "fixtures",
  });

/**
 * TEST-ONLY document: the sample's shape with a runner and edges between fixture
 * symbols (the fixture slice has no init/main.c), to exercise the edge plumbing.
 */
function withEdges(): InitcallsDoc {
  const d = sample();
  const runner = "mm/filemap.c:pagecache_init";
  const callees = ["block/blk-core.c:blk_dev_init", "mm/readahead.c:file_ra_state_init"];
  d.runners = [{ id: runner, name: "pagecache_init", file: "mm/filemap.c", line: 1, levels: ["6"] }];
  d.initcalls = callees.map((id, i) => ({
    order: i, level: "6", position: i, function: id.split(":")[1]!, symbol: id, file: id.split(":")[0]!, section: ".initcall6.init",
  }));
  d.initcalls.push({ order: 2, level: "6", position: 2, function: "foo_driver_init", file: "mm/filemap.c", section: ".initcall6.init", unresolved: "macro-generated" });
  d.edges = d.initcalls.map((ic) => ({
    caller: runner, callee: ic.symbol ?? null, callee_name: ic.function, kind: "initcall", confidence: "confirmed",
    source: "linker-section", file: "mm/filemap.c", line: 1, order: ic.order,
  }));
  return d;
}

describe("T21 initcall model", () => {
  it("groups the sample by level in run order", () => {
    const m = new InitcallModel(sample());
    expect(m.levels.map((g) => g.info.level)).toEqual(["early", "0", "1", "2", "3", "4", "5", "6", "7", "console"]);
    const orders = m.levels.flatMap((g) => g.rows.map((i) => m.at(i)!.order));
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    expect(levelLabel(m.levels[7]!.info)).toBe("6 device");
    expect(levelLabel(m.levels[0]!.info)).toBe("early");
    const ext4 = m.indexesOfFunction("ext4_init_fs");
    expect(ext4.length).toBe(1);
    expect(m.at(ext4[0]!)!.macro).toBe("module_init");
  });

  it("steps by initcall and by level", () => {
    const m = new InitcallModel(sample());
    expect(m.step(-1, 1)).toBe(0);
    expect(m.step(-1, -1)).toBe(m.length - 1);
    expect(m.step(0, -1)).toBe(0);
    const first6 = m.stepLevel(0, 1);
    expect(m.at(first6)!.level).not.toBe(m.at(0)!.level);
    // levels without rows in the sample (0, 3, console) are skipped
    expect(m.levels.find((g) => g.info.level === "0")!.rows.length).toBe(0);
    expect(m.filter("ext4")!.size).toBeGreaterThan(0);
    expect(m.filter("  ")).toBeNull();
  });

  it("turns linker edges into confirmed indirect call edges", () => {
    const edges = toCallEdges(withEdges());
    expect(edges.every((e) => e.kind === "indirect" && e.confidence === "confirmed" && e.source === "linker-section")).toBe(true);
    expect(edges[0]!.via).toEqual({ struct: "initcall_entry_t", field: "device", table: "__initcall6_start" });
  });

  it("installs the edges so the call graph expands the runner, idempotently", () => {
    const data = fixtureData();
    const runner = "mm/filemap.c:pagecache_init";
    const before = data.callees(runner).length;
    const edges = toCallEdges(withEdges());
    expect(installEdges(data, edges)).toBe(3);
    expect(installEdges(data, edges)).toBe(0);
    expect(data.callees(runner).length).toBe(before + 3);
    expect(data.callers("block/blk-core.c:blk_dev_init").some((e) => e.caller === runner)).toBe(true);
    const g = buildGraph(data, { kind: "symbol", id: runner }, 1);
    const labels = g.nodes.filter((n) => n.col === 1).map((n) => n.label);
    expect(labels).toContain("blk_dev_init");
    expect(labels).toContain("file_ra_state_init");
  });
});

const REAL = join(ROOT, "data/initcalls.json");
describe.skipIf(!existsSync(REAL))("T21 on the real data/initcalls.json", () => {
  it("has every level, ext4_init_fs in level 6, and one edge per initcall", () => {
    const doc = JSON.parse(readFileSync(REAL, "utf8")) as InitcallsDoc;
    const m = new InitcallModel(doc);
    expect(m.levels.map((g) => g.info.level)).toEqual(["early", "0", "1", "2", "3", "4", "5", "6", "7", "console"]);
    const i = m.indexOfSymbol("fs/ext4/super.c:ext4_init_fs")!;
    expect(m.at(i)!.level).toBe("6");
    const edges = toCallEdges(doc);
    expect(edges.length).toBe(doc.initcalls.length);
    expect(new Set(edges.map((e) => e.caller))).toEqual(new Set(["init/main.c:do_one_initcall", "kernel/printk/printk.c:console_init"]));
  });
});
