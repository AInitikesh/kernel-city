import { beforeAll, describe, expect, it } from "vitest";
import { DataIndex, loadFixtureDocs } from "../data";
import { formatCombo, isTypingTarget, matches, parseCombo } from "../keymap";
import { buildItems, fuzzyScore, search, type PaletteItem } from "../search";
import { sameSelection, Store } from "../store";
import { pickAt, rectOf } from "../stubScene";
import type { Command } from "../types";
import { formatLink, parseLink } from "../viewlink";

let data: DataIndex;
let items: PaletteItem[];
const cmd = (id: string, title: string, key?: string): Command => ({ id, title, key, run: () => {} });

beforeAll(async () => {
  data = new DataIndex(await loadFixtureDocs());
  items = buildItems(data, [cmd("home", "Show whole city", "H"), cmd("inspector", "Toggle inspector", "I")]);
});

describe("fuzzyScore", () => {
  it("rejects non-subsequences and ranks substrings and basenames higher", () => {
    expect(fuzzyScore("xyz", "mm/filemap.c")).toBe(-1);
    expect(fuzzyScore("fmap", "mm/filemap.c")).toBeGreaterThan(0);
    expect(fuzzyScore("filemap", "mm/filemap.c")).toBeGreaterThan(fuzzyScore("fmap", "mm/filemap.c"));
    expect(fuzzyScore("file", "fs/ext4/file.c")).toBeGreaterThan(fuzzyScore("file", "fs/ext4/profile_stub.c"));
  });
});

describe("palette search", () => {
  it("finds a file by basename first", () => {
    expect(search(items, "filemap.c")[0]!.label).toBe("mm/filemap.c");
  });
  it("finds an exact symbol first", () => {
    const r = search(items, "vfs_read");
    expect(r[0]).toMatchObject({ kind: "symbol", label: "vfs_read()" });
  });
  it("@ restricts to symbols, / to paths, > to commands", () => {
    expect(search(items, "@read").every((i) => i.kind === "symbol")).toBe(true);
    expect(search(items, "/ext4").every((i) => i.kind === "file" || i.kind === "dir")).toBe(true);
    expect(search(items, "/ext4")[0]!.label).toBe("fs/ext4/");
    expect(search(items, ">insp").map((i) => i.label)).toEqual(["Toggle inspector"]);
  });
  it("multi-token queries need every token; symbols match on their file too", () => {
    const r = search(items, "ext4 read");
    expect(r.length).toBeGreaterThan(0);
    expect(r.map((i) => i.label)).toContain("ext4_file_read_iter()");
    expect(r.map((i) => i.label)).toContain("fs/ext4/readpage.c");
    expect(search(items, "ext4 zzzz")).toEqual([]);
  });
  it("empty query lists commands", () => {
    expect(search(items, "").every((i) => i.kind === "command")).toBe(true);
  });
  it("respects the limit and skips disabled commands", () => {
    expect(search(items, "e", 7).length).toBe(7);
    const off = buildItems(data, [{ ...cmd("x", "Fly to selection"), enabled: () => false }]);
    expect(search(off, ">fly")).toEqual([]);
  });
});

describe("keymap", () => {
  it("parses and matches Ctrl/Cmd+K", () => {
    const c = parseCombo("Ctrl+K");
    expect(c).toEqual({ key: "k", mod: true, alt: false, shift: false });
    expect(matches(c, { key: "k", ctrlKey: true })).toBe(true);
    expect(matches(c, { key: "K", metaKey: true })).toBe(true);
    expect(matches(c, { key: "k" })).toBe(false);
    expect(matches(c, { key: "k", ctrlKey: true, shiftKey: true })).toBe(false);
  });
  it("plain letters do not fire with modifiers", () => {
    expect(matches(parseCombo("F"), { key: "f" })).toBe(true);
    expect(matches(parseCombo("F"), { key: "f", ctrlKey: true })).toBe(false);
    expect(matches(parseCombo("F"), { key: "F", shiftKey: true })).toBe(false);
    expect(matches(parseCombo("Shift+F"), { key: "F", shiftKey: true })).toBe(true);
  });
  it("symbols ignore shift; Esc alias; Ctrl++", () => {
    expect(matches(parseCombo("?"), { key: "?", shiftKey: true })).toBe(true);
    expect(matches(parseCombo("Esc"), { key: "Escape" })).toBe(true);
    expect(parseCombo("Ctrl++")).toMatchObject({ key: "+", mod: true });
    expect(matches(parseCombo("Alt+ArrowLeft"), { key: "ArrowLeft", altKey: true })).toBe(true);
  });
  it("formats per platform", () => {
    expect(formatCombo("Ctrl+K", false)).toBe("Ctrl+K");
    expect(formatCombo("Ctrl+K", true)).toBe("Cmd+K");
    expect(formatCombo("Escape", false)).toBe("Esc");
    expect(formatCombo("Alt+ArrowLeft", false)).toBe("Alt+Left");
  });
  it("detects typing targets", () => {
    expect(isTypingTarget({ tagName: "INPUT" } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: "CANVAS" } as unknown as EventTarget)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("view links", () => {
  const ok = (kind: "file" | "dir" | "symbol", key: string) =>
    kind === "symbol" ? !!data.symbol(key) : kind === "file" ? !!data.file(key) : !!data.dir(key);

  it("round-trips view, selection, pane and overlays", () => {
    const link = formatLink({
      view: "graph",
      selection: { kind: "symbol", id: "mm/filemap.c:filemap_page_mkwrite@4113" },
      pane: "source",
      overlays: ["owners", "churn"],
    });
    expect(link).toBe("#view=graph&sym=mm/filemap.c:filemap_page_mkwrite%404113&pane=source&overlays=churn,owners");
    expect(parseLink(link, ok)).toEqual({
      view: "graph",
      selection: { kind: "symbol", id: "mm/filemap.c:filemap_page_mkwrite@4113" },
      pane: "source",
      overlays: ["churn", "owners"],
    });
  });
  it("keeps paths readable", () => {
    expect(formatLink({ view: "city", selection: { kind: "file", path: "fs/ext4/file.c" } })).toBe("#view=city&file=fs/ext4/file.c");
    expect(parseLink("#dir=fs/ext4", ok).selection).toEqual({ kind: "dir", path: "fs/ext4" });
  });
  it("drops names that are not in the data, and unknown views", () => {
    expect(parseLink("#view=moon&file=mm/invented.c", ok)).toEqual({ selection: null });
    expect(parseLink("#sym=fs/read_write.c:no_such_fn", ok).selection).toBeNull();
  });
});

describe("store", () => {
  it("notifies only on change", () => {
    const s = new Store();
    let n = 0;
    s.subscribe(() => n++);
    s.set({ view: "city" });
    expect(n).toBe(0);
    s.set({ selection: { kind: "file", path: "mm/filemap.c" } });
    s.set({ selection: { kind: "file", path: "mm/filemap.c" } });
    expect(n).toBe(1);
    s.set({ overlays: { churn: true } });
    expect(n).toBe(2);
  });
  it("sameSelection", () => {
    expect(sameSelection(null, null)).toBe(true);
    expect(sameSelection({ kind: "dir", path: "mm" }, { kind: "file", path: "mm" })).toBe(false);
    expect(sameSelection({ kind: "symbol", id: "a" }, { kind: "symbol", id: "a" })).toBe(true);
  });
});

describe("stub scene picking", () => {
  it("picks the building under a point, else the deepest district", () => {
    const b = data.layout.buildings.find((b) => b.path === "mm/filemap.c")!;
    expect(pickAt(data.layout, b.x, b.z)).toEqual({ kind: "file", path: "mm/filemap.c" });
    const d = data.layout.districts.find((d) => d.path === "mm/damon")!;
    const hit = pickAt(data.layout, d.x + 0.01, d.z + 0.01);
    expect(hit?.kind).toBe("dir");
    expect(pickAt(data.layout, -1000, -1000)).toBeNull();
    expect(rectOf(data.layout, { kind: "file", path: "mm/filemap.c" })).toMatchObject({ w: b.w, d: b.d });
  });
});
