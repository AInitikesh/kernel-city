// T25: Wave 5 wiring, on the fixtures (and on data/pkg when it was built).
//  - DataIndex.confirmEdges (T5) and ShardedDataIndex (T17): trace-confirmed edges
//    replace unconfirmed ones, also in shards loaded later; generation bumps.
//  - T13: incremental roadsAt() equals the scan at every step; pack trace entries
//    and their labels; a captured trace confirms edges for the whole app.
//  - T11: an open graph rebuilds when call data changes (generation in the key).
//  - T21: installEdges bumps the generation.
import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CallEdge, CallsDoc, LayoutDoc, SymbolsDoc, TraceOverlay, TreeDoc } from "../shared/contracts";
import { DataIndex } from "../T5/data";
import { Replay, upperBound } from "../T13/replay";
import { bundledLabel, packTraceLabel, packTraces, type PackTrace } from "../T13/traces";
import { asTrace } from "../T13/traces";
import { GraphScene, type GraphContext, type GraphSelection } from "../T11/graphScene";
import { ShardedDataIndex } from "../T17/index";
import { Pack, type PartFetcher } from "../T17/loader";
import { installEdges } from "../T21/model";

const root = join(__dirname, "../../..");
const fx = (name: string) => JSON.parse(readFileSync(join(root, "fixtures/samples", name), "utf8"));
const docs = () => ({
  tree: fx("tree.sample.json") as TreeDoc, layout: fx("layout.sample.json") as LayoutDoc,
  symbols: fx("symbols.sample.json") as SymbolsDoc, calls: fx("calls.sample.json") as CallsDoc, source: "fixtures",
});
const synthetic = asTrace(JSON.parse(readFileSync(join(root, "data/overlay/trace-synthetic-ext4-read.json"), "utf8")));
/** Test-only: the synthetic events marked as captured, to exercise confirmation. NOT a real capture. */
const pretend: TraceOverlay = { ...synthetic, trace: { ...synthetic.trace, name: "test-pretend-captured", synthetic: false } };

const firstUnconfirmed = (d: DataIndex): CallEdge =>
  d.callsDoc!.edges.find((e) => e.kind === "indirect" && e.confidence === "unconfirmed" && e.callee)!;

describe("DataIndex.confirmEdges (T5)", () => {
  it("replaces the matching edge in callees and callers, once, and bumps generation", () => {
    const d = new DataIndex(docs());
    const e = firstUnconfirmed(d);
    const g0 = d.generation;
    const n = d.confirmEdges([{ ...e, confidence: "confirmed", confirmed_by: "trace:test" }]);
    expect(n).toBeGreaterThanOrEqual(2); // out list of the caller + in list of the callee
    const out = d.callees(e.caller).find((x) => x.callee === e.callee && x.kind === "indirect")!;
    const inn = d.callers(e.callee!).find((x) => x.caller === e.caller && x.kind === "indirect")!;
    expect([out.confidence, out.confirmed_by]).toEqual(["confirmed", "trace:test"]);
    expect([inn.confidence, inn.confirmed_by]).toEqual(["confirmed", "trace:test"]);
    expect(d.generation).toBeGreaterThan(g0);
    expect(d.confirmEdges([{ ...e, confidence: "confirmed", confirmed_by: "trace:test" }])).toBe(0);
    // The document itself is untouched (it mirrors calls.json).
    expect(e.confidence).toBe("unconfirmed");
  });

  it("ignores unconfirmed input and edges without a callee", () => {
    const d = new DataIndex(docs());
    const e = firstUnconfirmed(d);
    expect(d.confirmEdges([e, { ...e, callee: null, confidence: "confirmed" }])).toBe(0);
    expect(d.confirmedEdges()).toEqual([]);
  });
});

describe("ShardedDataIndex keeps confirmations for shards loaded later (T17)", () => {
  const fsFetcher = (dir: string): PartFetcher => async (name) => new Uint8Array(await readFile(join(dir, name)));
  it("applies on load", async () => {
    const pack = new Pack(fsFetcher(join(__dirname, "../T17/fixture-pkg")), "fixtures (packed)");
    const d = new ShardedDataIndex(await pack.docs(), pack);
    const e = firstUnconfirmed(new DataIndex(docs()));
    expect(d.callees(e.caller)).toEqual([]); // not loaded yet
    expect(d.confirmEdges([{ ...e, confidence: "confirmed", confirmed_by: "trace:test" }])).toBe(0);
    const g0 = d.generation;
    await d.ensureSymbols([e.caller, e.callee!]);
    expect(d.generation).toBeGreaterThan(g0);
    const out = d.callees(e.caller).find((x) => x.callee === e.callee && x.kind === "indirect")!;
    expect(out.confidence).toBe("confirmed");
    const inn = d.callers(e.callee!).find((x) => x.caller === e.caller && x.kind === "indirect")!;
    expect(inn.confirmed_by).toBe("trace:test");
  });
});

describe("T13 with T25", () => {
  it("incremental roadsAt equals the scan at every step, with and without future roads", () => {
    const d = new DataIndex(docs());
    for (const doc of [synthetic, pretend]) {
      const r = new Replay(doc, d);
      for (let s = 0; s < r.length; s++) {
        for (const future of [true, false]) {
          const a = r.roadsAt(s, { future });
          const b = r.roadsAtScan(s, { future });
          expect(a).toEqual(b);
        }
      }
    }
  });

  it("upperBound", () => {
    expect(upperBound([], 3)).toBe(0);
    expect(upperBound([1, 3, 3, 5], 3)).toBe(3);
    expect(upperBound([1, 3, 3, 5], 0)).toBe(0);
    expect(upperBound([1, 3, 3, 5], 9)).toBe(4);
  });

  it("a captured trace's confirmed edges apply to the whole app; a synthetic one's never", () => {
    const d = new DataIndex(docs());
    expect(new Replay(synthetic, d).confirmedEdges()).toEqual([]);
    const conf = new Replay(pretend, d).confirmedEdges();
    expect(conf.length).toBeGreaterThan(0);
    expect(d.confirmEdges(conf)).toBeGreaterThan(0);
    for (const e of conf) {
      const got = d.callees(e.caller).find((x) => x.callee === e.callee && x.kind === "indirect")!;
      expect(got.confidence).toBe("confirmed");
      expect(got.confirmed_by).toBe("trace:test-pretend-captured");
    }
    // Replayed again, those calls now classify as already confirmed (solid roads).
    const again = new Replay(pretend, d);
    expect(again.summary().byClass["indirect-unconfirmed"]).toBe(0);
    expect(again.summary().byClass["indirect-confirmed"]).toBeGreaterThan(0);
  });

  it("lists the pack's trace overlays, overview first, labelled real or SYNTHETIC", async () => {
    const list: PackTrace[] = [
      { name: "trace-boot-qemu-virt-pl011_init", bytes: 1, info: { name: "boot-qemu-virt-pl011_init", synthetic: false, events: 794, machine: "-M virt -cpu cortex-a57 -smp 2 -m 6144 (TCG)", selection: "focus", root: "pl011_init" } },
      { name: "trace-boot-qemu-virt", bytes: 1, info: { name: "boot-qemu-virt", synthetic: false, events: 115275, machine: "-M virt -cpu cortex-a57 -smp 2 -m 6144 (TCG)", selection: "overview" } },
    ];
    const loaded: string[] = [];
    const entries = await packTraces({ traceOverlays: async () => list, overlay: async (n) => { loaded.push(n); return synthetic; } });
    expect(entries.map((e) => e.label)).toEqual([
      "QEMU virt boot (real), 115,275 events",
      "QEMU virt boot (real): pl011_init subtree, 794 events",
    ]);
    expect(entries.map((e) => e.file)).toEqual(["pack:trace-boot-qemu-virt", "pack:trace-boot-qemu-virt-pl011_init"]);
    expect(loaded).toEqual([]); // nothing fetched until picked
    await entries[1]!.load();
    expect(loaded).toEqual(["trace-boot-qemu-virt-pl011_init"]);
    expect(packTraceLabel({ name: "x", bytes: 0, info: { name: "x", synthetic: true, events: 3 } })).toBe("x (SYNTHETIC), 3 events");
    expect(bundledLabel("trace-synthetic-ext4-read.json")).toBe("synthetic-ext4-read (SYNTHETIC sample)");
  });

  const realPkg = join(root, "data/pkg/core.json.gz");
  it.skipIf(!existsSync(realPkg))("real data/pkg lists T20's five boot traces", async () => {
    const pack = new Pack(async (name) => new Uint8Array(await readFile(join(root, "data/pkg", name))), "data");
    const entries = await packTraces(pack);
    const labels = entries.map((e) => e.label!);
    expect(labels[0]).toMatch(/^QEMU virt boot \(real\), [0-9,]+ events$/);
    expect(labels.filter((l) => l.includes("subtree")).length).toBe(4);
    const pl011 = entries.find((e) => e.file === "pack:trace-boot-qemu-virt-pl011_init")!;
    const doc = await pl011.load();
    expect(doc.trace.synthetic).toBe(false);
    expect(doc.events.length).toBeGreaterThan(0);
  });
});

describe("T11 graph rebuilds when call data changes", () => {
  it("generation is part of the refresh key; T21's installEdges bumps it", () => {
    const d = new DataIndex(docs());
    const sel: GraphSelection = { kind: "symbol", id: "fs/read_write.c:vfs_read" };
    const ctx: GraphContext = { data: d, store: { get: () => ({ selection: sel }), subscribe: () => () => {} }, select: () => {} };
    const scene = new GraphScene({ context: ctx });
    scene.highlight({ kind: "file", path: "fs/read_write.c" });
    const before = scene.getGraph()!;
    const n0 = before.nodes.length;
    scene.highlight({ kind: "file", path: "fs/read_write.c" });
    expect(scene.getGraph()).toBe(before); // same key: no rebuild
    // A new callee of vfs_read arrives (a T21-style extra edge to a fixture symbol).
    const target = d.allSymbols().find((s) => s.id !== sel.id && !d.callees(sel.id).some((e) => e.callee === s.id))!;
    const g0 = d.generation;
    installEdges(d, [{ caller: sel.id, callee: target.id, callee_name: target.name, kind: "indirect", confidence: "confirmed",
      file: "fs/read_write.c", line: 1, source: "linker-section" }], "t25-test");
    expect(d.generation).toBeGreaterThan(g0);
    scene.refresh();
    const after = scene.getGraph()!;
    expect(after).not.toBe(before);
    expect(after.nodes.length).toBe(n0 + 1);
  });
});
