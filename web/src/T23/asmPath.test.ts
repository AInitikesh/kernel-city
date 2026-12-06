// T23: the arm64 assembly entry path shows up in the inspector (T5), the call
// graph (T11), roads (T10) and the source pane's call links (T9).
// Data: T23's committed sample (pipeline/T23/fixtures), a slice of the real
// merge of data/symbols.json + data/calls.json whose files are vendored in
// fixtures/src. With data/ present, the same path is checked on the real merge.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CallsDoc, LayoutDoc, SymbolsDoc, TreeDoc } from "../shared/contracts";
import { DataIndex } from "../T5/data";
import { inspectorModel } from "../T5/inspector";
import { calleeSpans } from "../T9/gutter";
import { collectRoads } from "../T10/roads";
import { buildGraph } from "../T11/graph";

const repo = join(__dirname, "../../..");
const json = <T>(p: string): T => JSON.parse(readFileSync(join(repo, p), "utf8")) as T;
const tree = json<TreeDoc>("fixtures/samples/tree.sample.json");
const layout = json<LayoutDoc>("fixtures/samples/layout.sample.json");
const symbols = json<SymbolsDoc>("pipeline/T23/fixtures/asm.symbols.sample.json");
const calls = json<CallsDoc>("pipeline/T23/fixtures/asm.calls.sample.json");
const data = new DataIndex({ tree, layout, symbols, calls, source: "fixtures" });

const ENTRY = "arch/arm64/kernel/vmlinux.lds.S:_text";
const START = "init/main.c:start_kernel";
const SWITCHED = "arch/arm64/kernel/head.S:__primary_switched";

/** Shortest chain of resolved edges from one symbol to another (BFS over callees). */
function path(d: { callees(id: string): readonly { callee: string | null }[] }, from: string, to: string): string[] | null {
  const prev = new Map<string, string | null>([[from, null]]);
  const q = [from];
  while (q.length) {
    const u = q.shift()!;
    if (u === to) {
      const out: string[] = [];
      for (let v: string | null = u; v !== null; v = prev.get(v)!) out.unshift(v);
      return out;
    }
    for (const e of d.callees(u)) if (e.callee && !prev.has(e.callee)) { prev.set(e.callee, u); q.push(e.callee); }
  }
  return null;
}

describe("T23 assembly entry path (sample)", () => {
  it("the first instruction (_text, the ELF entry) reaches start_kernel", () => {
    expect(path(data, ENTRY, START)).toEqual([
      ENTRY,
      "arch/arm64/kernel/head.S:primary_entry",
      "arch/arm64/kernel/head.S:__primary_switch",
      SWITCHED,
      START,
    ]);
    expect(path(data, "arch/arm64/kernel/head.S:secondary_entry", "arch/arm64/kernel/smp.c:secondary_start_kernel")).not.toBeNull();
  });

  it("the call graph of start_kernel shows its assembly caller", () => {
    const g = buildGraph(data, { kind: "symbol", id: START }, 1);
    const caller = g.nodes.find((n) => n.id === SWITCHED);
    expect(caller?.col).toBe(-1);
    expect(caller?.label).toBe("__primary_switched [asm]");
    expect(g.edges.some((e) => e.from === SWITCHED && e.to === START && e.kind === "direct")).toBe(true);
  });

  it("the inspector labels assembly and the objdump edges", () => {
    const m = inspectorModel({ kind: "symbol", id: SWITCHED }, data);
    expect(m.title).toBe("__primary_switched");
    expect(m.subtitle).toBe("SYM_FUNC_START_LOCAL(__primary_switched)");
    expect(m.sections[0]!.title).toBe("Assembly");
    expect(m.sections[0]!.rows).toContainEqual({ label: "Language", value: "assembly" });
    const callsOut = m.sections.find((s) => s.title.startsWith("Calls"))!;
    expect(callsOut.items!.find((i) => i.text === "start_kernel()")?.tag).toBe("from vmlinux");
    const sk = inspectorModel({ kind: "symbol", id: START }, data);
    expect(sk.sections.find((s) => s.title.startsWith("Callers"))!.items!.map((i) => i.text)).toContain("__primary_switched");
  });

  it("roads run from head.S to init/main.c", () => {
    const r = collectRoads(data, { kind: "file", path: "arch/arm64/kernel/head.S" }, 1);
    expect(r.roads.some((x) => x.from === "arch/arm64/kernel/head.S" && x.to === "init/main.c")).toBe(true);
  });

  it("the source pane links the branch target on the call-site line", () => {
    const head = readFileSync(join(repo, "fixtures/src/arch/arm64/kernel/head.S"), "utf8").split("\n");
    const toStart = calls.edges.filter((e) => e.caller === SWITCHED && e.callee === START);
    const line = head[toStart[0]!.line - 1]!;
    const spans = calleeSpans(line, toStart);
    expect(spans.map((s) => line.slice(s.start, s.end))).toEqual(["start_kernel"]);
    // __pi_ prefixed spelling: primary_entry -> create_init_idmap is "bl __pi_create_init_idmap"
    const pi = calls.edges.filter((e) => e.callee_name === "early_map_kernel");
    const piLine = head[pi[0]!.line - 1]!;
    expect(calleeSpans(piLine, pi).map((s) => piLine.slice(s.start, s.end))).toEqual(["__pi_early_map_kernel"]);
  });
});

const realS = join(repo, "data/symbols.json");
const realC = join(repo, "data/calls.json");
const hasReal = existsSync(realS) && existsSync(realC) && readFileSync(realS, "utf8").includes('"language":"asm"');

describe.skipIf(!hasReal)("T23 assembly entry path (real merged data)", () => {
  it("start_kernel's caller is __primary_switched and _text reaches it", () => {
    const s = JSON.parse(readFileSync(realS, "utf8")) as SymbolsDoc;
    const c = JSON.parse(readFileSync(realC, "utf8")) as CallsDoc;
    const asmIds = new Set(s.symbols.filter((x) => x.language === "asm").map((x) => x.id));
    const objdump = c.edges.filter((e) => e.source === "objdump");
    const real = new DataIndex({ tree, layout, symbols: { ...s, symbols: s.symbols.filter((x) => asmIds.has(x.id) || x.id === START || x.language === "c") }, calls: { ...c, edges: objdump }, source: "data" });
    expect(path(real, ENTRY, START)?.at(-2)).toBe(SWITCHED);
    const g = buildGraph(real, { kind: "symbol", id: START }, 1);
    expect(g.nodes.find((n) => n.col === -1 && n.id === SWITCHED)?.label).toBe("__primary_switched [asm]");
  }, 120_000);
});
