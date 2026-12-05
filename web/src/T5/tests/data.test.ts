import { beforeAll, describe, expect, it } from "vitest";
import { DataIndex, loadFixtureDocs, parentPath, basename } from "../data";
import { inspectorModel, modelLinks } from "../inspector";
import { buildItems } from "../search";
import { parentSelection, selectionToPick } from "../shell";
import type { Selection } from "../types";

let data: DataIndex;
beforeAll(async () => {
  data = new DataIndex(await loadFixtureDocs());
});

function exists(sel: Selection): boolean {
  if (!sel) return true;
  if (sel.kind === "symbol") return !!data.symbol(sel.id);
  if (sel.kind === "file") return !!data.file(sel.path);
  return !!data.dir(sel.path);
}

describe("DataIndex over fixtures", () => {
  it("indexes the whole slice", () => {
    expect(data.allFiles().length).toBe(465);
    expect(data.allDirs().length).toBe(11);
    expect(data.allSymbols().length).toBe(282);
    expect(data.source).toBe("fixtures");
    expect(data.kernel.commit).toBe("28a23309c8e40d651faf4cc3cc9b71458a11b987");
  });

  it("looks up files, dirs and maintainers from the tree", () => {
    const f = data.file("mm/filemap.c")!;
    expect(f.lines).toBe(4848);
    expect(data.dir("fs/ext4")).toBeDefined();
    const m = data.maintainers("mm/filemap.c");
    expect(m.length).toBe(2);
    // Section titles must be the verbatim MAINTAINERS titles in the slice.
    for (const s of m) expect(data.tree.maintainers).toContain(s);
  });

  it("indexes symbols per file and both call directions", () => {
    const fns = data.symbolsInFile("fs/read_write.c");
    expect(fns.length).toBeGreaterThan(0);
    for (let i = 1; i < fns.length; i++) expect(fns[i]!.start_line).toBeGreaterThanOrEqual(fns[i - 1]!.start_line);
    const indirect = data.callers("fs/ext4/file.c:ext4_file_read_iter").filter((e) => e.kind === "indirect");
    expect(indirect.length).toBeGreaterThan(0);
    expect(indirect.every((e) => e.confidence === "unconfirmed")).toBe(true);
    expect(data.callees("fs/read_write.c:__kernel_read").some((e) => e.callee === "fs/ext4/file.c:ext4_file_read_iter")).toBe(true);
  });

  it("rejects documents with the wrong contract", () => {
    expect(() => new DataIndex({ tree: { ...data.tree, contract: "layout" } as never, layout: data.layout, source: "x" })).toThrow();
    expect(() => new DataIndex({ tree: { ...data.tree, schema_version: "2.0.0" }, layout: data.layout, source: "x" })).toThrow();
  });

  it("path helpers", () => {
    expect(parentPath("mm/damon/core.c")).toBe("mm/damon");
    expect(parentPath("mm")).toBeNull();
    expect(basename("fs/ext4/file.c")).toBe("file.c");
  });
});

describe("DoD 3: the shell only shows names that exist in fixtures", () => {
  it("every palette entry points at a real file, dir or symbol", () => {
    const items = buildItems(data, []);
    expect(items.length).toBe(465 + 11 + 282);
    for (const it of items) {
      if (it.kind === "command") continue;
      expect(exists(it.sel), it.label).toBe(true);
    }
  });

  it("every inspector link, for every file, dir and symbol, exists", () => {
    const sels: Selection[] = [
      null,
      ...data.allFiles().map((f) => ({ kind: "file", path: f.path }) as Selection),
      ...data.allDirs().map((d) => ({ kind: "dir", path: d.path }) as Selection),
      ...data.allSymbols().map((s) => ({ kind: "symbol", id: s.id }) as Selection),
    ];
    let links = 0;
    for (const sel of sels) {
      const m = inspectorModel(sel, data);
      expect(m.kind).not.toBe("missing");
      for (const l of modelLinks(m)) {
        links++;
        expect(exists(l), JSON.stringify(l)).toBe(true);
      }
    }
    expect(links).toBeGreaterThan(1000);
  });

  it("every layout building is a tree file (what the scene can pick)", () => {
    for (const b of data.layout.buildings) expect(data.file(b.path), b.path).toBeDefined();
    for (const d of data.layout.districts) expect(data.dir(d.path), d.path).toBeDefined();
  });

  it("unknown selections render as 'missing', never as invented facts", () => {
    expect(inspectorModel({ kind: "file", path: "mm/not_a_file.c" }, data).kind).toBe("missing");
    expect(inspectorModel({ kind: "symbol", id: "mm/filemap.c:nope" }, data).sections).toEqual([]);
  });
});

describe("inspector model", () => {
  it("file: facts, kbuild, maintainers, functions", () => {
    const m = inspectorModel({ kind: "file", path: "mm/filemap.c" }, data);
    expect(m.title).toBe("filemap.c");
    const titles = m.sections.map((s) => s.title);
    expect(titles[0]).toBe("File");
    expect(titles).toContain("Kbuild");
    expect(titles.some((t) => t.startsWith("Maintainers"))).toBe(true);
    const fns = m.sections.find((s) => s.title.startsWith("Functions"))!;
    const all = data.symbolsInFile("mm/filemap.c");
    expect(fns.title).toBe(`Functions (${all.length})`);
    expect(fns.items![0]!.text).toBe(all[0]!.name + "()");
    expect(fns.items!.length + (fns.more ?? 0)).toBe(all.length);
  });

  it("symbol: callers and calls with indirect tags", () => {
    const m = inspectorModel({ kind: "symbol", id: "fs/ext4/file.c:ext4_file_read_iter" }, data);
    expect(m.title).toBe("ext4_file_read_iter()");
    const callers = m.sections.find((s) => s.title.startsWith("Callers"))!;
    expect(callers.items!.some((i) => i.tag === "indirect, unconfirmed")).toBe(true);
    const k = inspectorModel({ kind: "symbol", id: "fs/read_write.c:__kernel_read" }, data);
    const calls = k.sections.find((s) => s.title.startsWith("Calls"))!;
    expect(calls.items!.some((i) => i.detail === "via .read_iter of ext4_file_operations")).toBe(true);
  });

  it("dir: subdirectories and largest files", () => {
    const m = inspectorModel({ kind: "dir", path: "mm" }, data);
    const subs = m.sections.find((s) => s.title.startsWith("Subdirectories"))!;
    expect(subs.items!.map((i) => i.text)).toContain("damon/");
    const big = m.sections.find((s) => s.title.startsWith("Largest"))!;
    const lines = big.items!.map((i) => parseInt(i.detail!));
    expect([...lines].sort((a, b) => b - a)).toEqual(lines);
  });
});

describe("selection helpers", () => {
  it("symbols highlight their file", () => {
    expect(selectionToPick({ kind: "symbol", id: "fs/read_write.c:vfs_read" }, data)).toEqual({ kind: "file", path: "fs/read_write.c" });
    expect(selectionToPick(null, data)).toBeNull();
  });
  it("up goes symbol -> file -> dir -> parent -> null", () => {
    let s: Selection = { kind: "symbol", id: "mm/filemap.c:filemap_read" };
    const chain: Selection[] = [];
    while (s) {
      s = parentSelection(s, data);
      chain.push(s);
    }
    expect(chain).toEqual([{ kind: "file", path: "mm/filemap.c" }, { kind: "dir", path: "mm" }, null]);
    expect(parentSelection({ kind: "dir", path: "mm/damon/tests" }, data)).toEqual({ kind: "dir", path: "mm/damon" });
  });
});
