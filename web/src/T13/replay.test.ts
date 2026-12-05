// Pure tests: the replay model and timeline geometry, against T0's fixture data
// and the committed SYNTHETIC trace overlay (data/overlay/trace-synthetic-ext4-read.json).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CallsDoc, LayoutDoc, SymbolsDoc, TraceOverlay, TreeDoc } from "../shared/contracts";
import { DataIndex } from "../T5/data";
import { statusText, summaryText } from "./overlay";
import { formatUs, Replay } from "./replay";
import { chartHeight, laneBoxes, ROW_H, spanX, stepAt, stepX } from "./timeline";
import { asTrace } from "./traces";

const root = join(__dirname, "../../..");
const fx = (name: string) => JSON.parse(readFileSync(join(root, "fixtures/samples", name), "utf8"));
const data = new DataIndex({
  tree: fx("tree.sample.json") as TreeDoc, layout: fx("layout.sample.json") as LayoutDoc,
  symbols: fx("symbols.sample.json") as SymbolsDoc, calls: fx("calls.sample.json") as CallsDoc, source: "fixtures",
});
const synthetic = asTrace(JSON.parse(readFileSync(join(root, "data/overlay/trace-synthetic-ext4-read.json"), "utf8")));
/** Test-only: the same events marked as captured, to exercise edge confirmation. NOT a real capture. */
const pretendCaptured: TraceOverlay = { ...synthetic, trace: { ...synthetic.trace, name: "test-pretend-captured", synthetic: false } };

describe("T13 replay model", () => {
  const r = new Replay(synthetic, data);

  it("every event resolves to a symbol in the loaded data (DoD 3)", () => {
    expect(r.symbols.every((s) => s !== null && data.symbol(s) !== undefined)).toBe(true);
    for (const e of synthetic.events) expect(data.symbol(e.symbol!)!.name).toBe(e.name);
  });

  it("builds lanes per task, balanced spans and stacks", () => {
    expect(r.lanes.map((l) => l.pid)).toEqual([2381, 1907]);
    expect(r.lanes[0]!.cpus).toEqual([2]);
    expect(r.spans.every((s) => !s.open && s.end >= s.start)).toBe(true);
    const wait = synthetic.events.findIndex((e) => e.name === "folio_put_wait_locked");
    expect(r.stackAt(wait).map((s) => r.events[s]!.name)).toEqual([
      "ksys_read", "vfs_read", "new_sync_read", "ext4_file_read_iter", "generic_file_read_iter",
      "filemap_read", "filemap_get_pages", "filemap_update_page", "folio_put_wait_locked",
    ]);
    // An exit's stack ends with the returning function.
    const exitStep = synthetic.events.findIndex((e, i) => i > wait && e.kind === "exit");
    expect(r.events[r.stackAt(exitStep).at(-1)!]!.name).toBe("filemap_update_page");
    expect(r.duration).toBeCloseTo(434, 0);
  });

  it("classifies the observed calls against calls.json", () => {
    const cls = (caller: string, callee: string) => r.transitions.find((t) => t.caller.endsWith(":" + caller) && t.callee.endsWith(":" + callee))?.cls;
    expect(cls("vfs_read", "rw_verify_area")).toBe("direct");
    expect(cls("new_sync_read", "ext4_file_read_iter")).toBe("indirect-unconfirmed"); // f_op->read_iter
    expect(cls("read_pages", "ext4_readahead")).toBe("trace-only"); // aops->readahead: no edge in the fixtures
    const s = r.summary();
    expect(s.calls).toBe(synthetic.events.filter((e) => e.kind !== "exit").length - 2); // two root frames
    expect(s.byClass.unresolved).toBe(0);
    expect(s.confirmable).toBe(1);
  });

  it("explains calls through inlined frames (function_graph cannot see them)", () => {
    // page_cache_ra_order -> ra_alloc_folio (static inline) -> filemap_add_folio
    const t = r.transitions.find((x) => x.caller === "mm/readahead.c:page_cache_ra_order" && x.callee === "mm/filemap.c:filemap_add_folio");
    expect(t).toMatchObject({ cls: "via-inline", via: ["mm/readahead.c:ra_alloc_folio"], count: 2 });
    expect(data.symbol("mm/readahead.c:ra_alloc_folio")!.inline).toBe(true);
  });

  it("a synthetic trace confirms nothing and draws unproven calls dashed", () => {
    expect(r.confirmedEdges()).toEqual([]);
    const last = r.roadsAt(r.length - 1);
    const nsr = last.find((x) => x.from === "fs/read_write.c" && x.to === "fs/ext4/file.c")!;
    expect(nsr).toMatchObject({ kind: "indirect", confidence: "unconfirmed" });
    expect(summaryText(r)).toContain("not confirmed (synthetic)");
  });

  it("a captured trace confirms the observed indirect edge and draws it solid", () => {
    const c = new Replay(pretendCaptured, data);
    const conf = c.confirmedEdges();
    expect(conf).toHaveLength(1);
    expect(conf[0]).toMatchObject({ caller: "fs/read_write.c:new_sync_read", callee: "fs/ext4/file.c:ext4_file_read_iter", kind: "indirect", confidence: "confirmed", confirmed_by: "trace:test-pretend-captured" });
    // The data itself is not modified.
    expect(data.callees("fs/read_write.c:new_sync_read").every((e) => e.kind === "direct" || e.confidence === "unconfirmed")).toBe(true);
    expect(c.roadsAt(c.length - 1).every((x) => x.confidence === "confirmed")).toBe(true);
  });

  it("roads: taken calls hop 1, later ones hop 3, the current call dir 'in' and last", () => {
    const step = synthetic.events.findIndex((e) => e.name === "ext4_file_read_iter");
    const roads = r.roadsAt(step);
    const cur = roads.filter((x) => x.dir === "in");
    expect(cur).toHaveLength(1);
    expect(cur[0]).toMatchObject({ from: "fs/read_write.c", to: "fs/ext4/file.c" });
    expect(roads.at(-1)).toBe(cur[0]);
    expect(roads.some((x) => x.hop === 3)).toBe(true);
    expect(r.roadsAt(step, { future: false }).every((x) => x.hop === 1)).toBe(true);
    // Exit steps have no current call.
    const ex = synthetic.events.findIndex((e) => e.kind === "exit");
    expect(r.roadsAt(ex).some((x) => x.dir === "in")).toBe(false);
  });

  it("navigation helpers", () => {
    expect(r.stepAtTime(0)).toBe(0);
    expect(r.stepAtTime(1e9)).toBe(r.length - 1);
    const n = r.nextFileChange(0);
    expect(r.fileAt(n)).not.toBe(r.fileAt(0));
    expect(r.nextFileChange(n, -1)).toBeLessThan(n);
    expect(formatUs(412.3)).toBe("412.3 µs");
    expect(formatUs(1500)).toBe("1.50 ms");
  });

  it("status text names only symbols from the data", () => {
    const ids = new Set(data.allSymbols().map((s) => s.id));
    for (let i = 0; i < r.length; i++) {
      const t = statusText(r, i, data);
      for (const m of t.matchAll(/[\w./-]+\.[ch]:[A-Za-z_]\w*/g)) expect(ids.has(m[0])).toBe(true);
    }
    const i = synthetic.events.findIndex((e) => e.name === "ext4_file_read_iter");
    expect(statusText(r, i, data)).toContain("a captured trace would confirm it");
  });

  it("rejects documents that are not trace overlays", () => {
    expect(() => asTrace({ contract: "overlay", schema_version: "1.0.0", overlay: "churn", files: [] })).toThrow();
    expect(() => asTrace({ ...synthetic, schema_version: "2.0.0" })).toThrow();
    expect(() => new Replay({ ...synthetic, overlay: "config" } as unknown as TraceOverlay, data)).toThrow();
  });

  it("handles exits without entries and calls still open at the end", () => {
    const ev = synthetic.events;
    const cut = ev.slice(3, 20); // starts inside frames, ends with frames open
    const c = new Replay({ ...synthetic, events: cut }, data);
    expect(c.spans.length).toBeGreaterThan(0);
    expect(c.spans.some((s) => s.open)).toBe(true);
    expect(c.spans.every((s) => s.end >= s.start)).toBe(true);
  });
});

describe("T13 timeline geometry", () => {
  const r = new Replay(synthetic, data);
  const W = 1000;

  it("lanes stack without overlap", () => {
    const b = laneBoxes(r);
    expect(b).toHaveLength(2);
    expect(b[1]!.y).toBeGreaterThanOrEqual(b[0]!.y + b[0]!.h);
    expect(chartHeight(r)).toBe(b[1]!.y + b[1]!.h);
  });

  it("clicking a span picks its step, on both axes", () => {
    for (const axis of ["steps", "time"] as const) {
      const lanes = laneBoxes(r);
      for (const s of r.spans) {
        const [a, b] = spanX(r, s, axis, W);
        if (b - a < 2) continue;
        const y = lanes.find((l) => l.pid === s.pid)!.y + s.depth * ROW_H + ROW_H / 2;
        expect(stepAt(r, (a + b) / 2, y, axis, W)).toBe(s.step);
      }
    }
  });

  it("the cursor moves forward with the steps", () => {
    for (const axis of ["steps", "time"] as const) {
      let prev = -1;
      for (let i = 0; i < r.length; i++) {
        const x = stepX(r, i, axis, W);
        expect(x).toBeGreaterThanOrEqual(prev);
        prev = x;
      }
    }
  });
});
