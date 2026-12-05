import { beforeAll, describe, expect, it } from "vitest";
import callsJson from "../../../../fixtures/samples/calls.sample.json";
import symbolsJson from "../../../../fixtures/samples/symbols.sample.json";
import treeJson from "../../../../fixtures/samples/tree.sample.json";
import type { CallsDoc, SymbolsDoc, TreeDoc } from "../../shared/contracts";
import { CallIndex, calleeSpans, defLabel, siteTitle } from "../gutter";
import { planShow, scrollTopFor, visibleRows, displayWidth } from "../plan";
import { fixturePaths, fixtureProvider } from "../source";

const symbols = symbolsJson as unknown as SymbolsDoc;
const calls = callsJson as unknown as CallsDoc;
const tree = treeJson as unknown as TreeDoc;
const idx = new CallIndex(symbols, calls);
const symIds = new Set(symbols.symbols.map((s) => s.id));
const lines = new Map<string, string[]>();

beforeAll(async () => {
  const p = fixtureProvider();
  for (const path of fixturePaths()) lines.set(path, (await p.load(path))!.lines);
});

describe("call-count gutter", () => {
  it("marks every function definition at its start line", () => {
    for (const path of fixturePaths()) {
      const g = idx.gutter(path);
      for (const s of g.functions) expect(g.defs.has(s.start_line), s.id).toBe(true);
    }
    expect(idx.gutter("fs/read_write.c").functions.length).toBeGreaterThan(20);
  });

  it("counts caller sites the way calls.json lists them", () => {
    for (const s of symbols.symbols) {
      const g = idx.gutter(s.file);
      const d = g.defs.get(s.start_line)!;
      if (d.symbol.id !== s.id) continue; // #ifdef twin on the same line (none expected)
      const sites = new Set(calls.edges.filter((e) => e.callee === s.id).map((e) => `${e.file}:${e.line}:${e.caller}`));
      expect(d.callers, s.id).toBe(sites.size);
    }
  });

  it("vfs_read: callers and callees from the data; ext4_file_read_iter has only unconfirmed callers", () => {
    const vr = symbols.symbols.find((s) => s.id === "fs/read_write.c:vfs_read")!;
    const d = idx.gutter(vr.file).defs.get(vr.start_line)!;
    expect(d.callers).toBeGreaterThan(0);
    expect(d.callees).toBeGreaterThan(0);
    const ex = symbols.symbols.find((s) => s.id === "fs/ext4/file.c:ext4_file_read_iter")!;
    const de = idx.gutter(ex.file).defs.get(ex.start_line)!;
    expect(de.callers).toBeGreaterThan(0);
    expect(de.callersUnconfirmed).toBe(de.callers);
    expect(defLabel(de).endsWith("?")).toBe(true);
  });

  it("puts every edge on its call-site line, inside the caller", () => {
    let n = 0;
    for (const path of fixturePaths()) {
      for (const [line, m] of idx.gutter(path).sites) {
        for (const e of m.edges) {
          expect(e.file).toBe(path);
          expect(e.line).toBe(line);
          const caller = idx.symbol(e.caller)!;
          expect(line >= caller.start_line && line <= caller.end_line, `${e.caller} @${line}`).toBe(true);
          n++;
        }
      }
    }
    expect(n).toBe(calls.edges.length);
  });

  it("indirect candidates on one line count as one call, and say how they were found", () => {
    const m = idx.gutter("fs/read_write.c").sites.get(512)!;
    expect(m.unconfirmedOnly).toBe(true);
    expect(m.edges.length).toBeGreaterThanOrEqual(2);
    expect(m.calls).toBe(1);
    expect(siteTitle(m)).toMatch(/may call ext4_file_read_iter via \.read_iter of ext4_file_operations \(unconfirmed\)/);
  });

  it("finds the callee name on the source line for direct edges", () => {
    let found = 0;
    let total = 0;
    for (const path of fixturePaths()) {
      for (const [line, m] of idx.gutter(path).sites) {
        const direct = m.edges.filter((e) => e.kind === "direct");
        if (!direct.length) continue;
        const spans = calleeSpans(lines.get(path)![line - 1]!, direct);
        for (const e of direct) {
          total++;
          if (spans.some((s) => s.edge.callee_name === e.callee_name)) found++;
        }
      }
    }
    // Regex-grade fixture edges sit on the line of the call, so every name is there.
    expect(found).toBe(total);
  });

  it("calleeSpans needs a whole identifier followed by '('", () => {
    const e = calls.edges.find((x) => x.kind === "direct")!;
    const name = e.callee_name;
    expect(calleeSpans(`x_${name}(a); ${name} (b); ${name}_y(c); ${name};`, [e]).map((s) => s.start)).toEqual([
      `x_${name}(a); `.length,
    ]);
  });

  it("enclosing() finds the function around a line", () => {
    const vr = symbols.symbols.find((s) => s.id === "fs/read_write.c:vfs_read")!;
    expect(idx.enclosing(vr.file, vr.start_line)!.id).toBe(vr.id);
    expect(idx.enclosing(vr.file, vr.end_line)!.id).toBe(vr.id);
    expect(idx.enclosing(vr.file, 1)).toBeUndefined();
  });

  it("DoD 3: every symbol the gutter can link to exists in the fixture data", () => {
    for (const path of fixturePaths()) {
      const g = idx.gutter(path);
      for (const d of g.defs.values()) expect(symIds.has(d.symbol.id)).toBe(true);
      for (const m of g.sites.values())
        for (const e of m.edges) {
          expect(symIds.has(e.caller)).toBe(true);
          if (e.callee) expect(symIds.has(e.callee), e.callee).toBe(true);
        }
    }
  });
});

describe("planShow", () => {
  const files = new Map(tree.files.map((f) => [f.path, f]));
  const dirs = new Set(tree.dirs.map((d) => d.path));
  const syms = new Map(symbols.symbols.map((s) => [s.id, s]));
  const data = { file: (p: string) => files.get(p), symbol: (id: string) => syms.get(id), dirExists: (p: string) => dirs.has(p) };

  it("files open at the top, symbols at their start with their range tinted", () => {
    expect(planShow({ kind: "file", path: "mm/filemap.c" }, data)).toMatchObject({ kind: "source", path: "mm/filemap.c", line: 1 });
    const vr = syms.get("fs/read_write.c:vfs_read")!;
    expect(planShow({ kind: "symbol", id: vr.id }, data)).toMatchObject({
      kind: "source", path: "fs/read_write.c", line: vr.start_line, range: [vr.start_line, vr.end_line],
    });
  });

  it("a pending jump to a call site inside the function wins over its start", () => {
    const vr = syms.get("fs/read_write.c:vfs_read")!;
    const mid = vr.start_line + 3;
    expect(planShow({ kind: "symbol", id: vr.id }, data, { path: vr.file, line: mid })).toMatchObject({ line: mid });
    expect(planShow({ kind: "symbol", id: vr.id }, data, { path: "mm/filemap.c", line: mid })).toMatchObject({ line: vr.start_line });
  });

  it("unknown paths and ids show nothing from the data", () => {
    expect(planShow({ kind: "file", path: "mm/invented.c" }, data).kind).toBe("unknown");
    expect(planShow({ kind: "symbol", id: "mm/filemap.c:invented" }, data).kind).toBe("unknown");
    expect(planShow({ kind: "dir", path: "nope" }, data).kind).toBe("unknown");
    expect(planShow({ kind: "dir", path: "mm" }, data).kind).toBe("dir");
    expect(planShow(null, data).kind).toBe("empty");
  });

  it("windowing helpers", () => {
    expect(visibleRows(0, 180, 18, 1000, 0)).toEqual([0, 10]);
    expect(visibleRows(1800, 180, 18, 1000, 5)).toEqual([95, 115]);
    expect(visibleRows(0, 180, 18, 0)).toEqual([0, -1]);
    expect(scrollTopFor(1, 18, 500)).toBe(0);
    expect(scrollTopFor(101, 18, 500)).toBe(1800 - 100);
    expect(displayWidth("\tab\tc")).toBe(17);
  });
});
