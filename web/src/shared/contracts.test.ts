import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PINNED_COMMIT,
  isCompatible,
  type AnyDoc,
  type CallsDoc,
  type InitcallsDoc,
  type LayoutDoc,
  type SymbolsDoc,
  type TreeDoc,
} from "./contracts";

const samples = join(__dirname, "../../../fixtures/samples");
const load = <T>(name: string): T => JSON.parse(readFileSync(join(samples, name), "utf8")) as T;

describe("fixture samples match the TypeScript contracts", () => {
  it("every sample is pinned and compatible", () => {
    for (const f of readdirSync(samples).filter((n) => n.endsWith(".json"))) {
      const doc = load<AnyDoc>(f);
      expect(isCompatible(doc, doc.contract), f).toBe(true);
      expect(doc.kernel.commit, f).toBe(PINNED_COMMIT);
    }
  });

  it("layout buildings refer to tree files", () => {
    const tree = load<TreeDoc>("tree.sample.json");
    const layout = load<LayoutDoc>("layout.sample.json");
    const paths = new Set(tree.files.map((f) => f.path));
    expect(layout.buildings.length).toBe(tree.files.length);
    for (const b of layout.buildings) expect(paths.has(b.path), b.path).toBe(true);
  });

  it("initcalls refer to tree files and are in run order", () => {
    const paths = new Set(load<TreeDoc>("tree.sample.json").files.map((f) => f.path));
    const doc = load<InitcallsDoc>("initcalls.sample.json");
    let last = -1;
    for (const ic of doc.initcalls) {
      if (ic.file) expect(paths.has(ic.file), ic.file).toBe(true);
      expect(ic.order).toBeGreaterThan(last);
      expect(Boolean(ic.symbol) !== Boolean(ic.unresolved)).toBe(true);
      last = ic.order;
    }
  });

  it("call edges refer to known symbols", () => {
    const syms = new Set(load<SymbolsDoc>("symbols.sample.json").symbols.map((s) => s.id));
    for (const e of load<CallsDoc>("calls.sample.json").edges) {
      expect(syms.has(e.caller)).toBe(true);
      if (e.callee) expect(syms.has(e.callee)).toBe(true);
    }
  });
});
