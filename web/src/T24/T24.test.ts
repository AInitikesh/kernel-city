// @vitest-environment happy-dom
// T24: tour loader, Markdown subset and step runner (fake host).
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { AppState } from "../T5/store";
import { initialState } from "../T5/store";
import { parseInline, plainText, renderInline } from "./markdown";
import { TourLibrary, tourProblems } from "./loader";
import { parseTourHash, stepSelection, traceKeys, TourRunner, type TourHost } from "./runner";
import type { Tour } from "./types";

const DIR = join(__dirname, "tours");
const read = (f: string) => JSON.parse(readFileSync(join(DIR, f), "utf8")) as Tour;
const files = readdirSync(DIR).filter((f) => f.endsWith(".json"));

describe("markdown subset", () => {
  it("splits code, bold and emphasis, nothing else", () => {
    expect(parseInline("calls `vfs_read()` **not** *maybe* <b>x</b>")).toEqual([
      { t: "text", v: "calls " }, { t: "code", v: "vfs_read()" }, { t: "text", v: " " }, { t: "b", v: "not" },
      { t: "text", v: " " }, { t: "i", v: "maybe" }, { t: "text", v: " <b>x</b>" },
    ]);
    expect(plainText("a `b` **c**")).toBe("a b c");
  });
  it("renders text as text (no HTML) and links code spans on request", () => {
    const el = document.createElement("p");
    let clicked = "";
    renderInline(el, "x <img src=y> `f()` `g`", (c) => (c === "f()" ? () => { clicked = c; } : null));
    expect(el.querySelector("img")).toBeNull();
    expect(el.textContent).toBe("x <img src=y> f() g");
    (el.querySelector("button") as HTMLButtonElement).click();
    expect(clicked).toBe("f()");
    expect(el.querySelectorAll("code").length).toBe(1);
  });
});

describe("tour loader", () => {
  it("every bundled tour passes the runtime shape check and names its own id", () => {
    expect(files.length).toBeGreaterThanOrEqual(5);
    for (const f of files) {
      const t = read(f);
      expect(tourProblems(t), f).toEqual([]);
      expect(t.id + ".json").toBe(f);
    }
  });
  it("rejects malformed documents", () => {
    expect(tourProblems(null)).toEqual(["not an object"]);
    expect(tourProblems({ tour: 2, id: "x", title: "t", summary: "s", level: "x", requires: "fixtures", steps: [] }).length).toBe(3);
    expect(tourProblems({ ...read("read-path.json"), steps: [{ title: "a", text: [], anchors: {} }] })).toEqual(["step 1: text must have 1-4 paragraphs"]);
  });
  it("loads, caches and lists in a fixed order", async () => {
    let loads = 0;
    const lib = new TourLibrary(new Map(files.map((f) => [f.replace(/\.json$/, ""), async () => { loads++; return read(f); }])));
    const list = await lib.list();
    expect(list[0]!.id).toBe("boot-arm64");
    expect(list.map((i) => i.id)).toContain("read-path");
    await lib.load("boot-arm64");
    expect(loads).toBe(files.length);
    await expect(lib.load("nope")).rejects.toThrow(/no tour/);
  });
  it("the boot tour covers the brief's path in order", () => {
    const t = read("boot-arm64.json");
    const sel = t.steps.map((s) => s.anchors.select?.sym ?? "");
    const order = ["vmlinux.lds.S:_text", "head.S:primary_entry", "head.S:__primary_switch", "head.S:__primary_switched", "init/main.c:start_kernel",
      "setup.c:setup_arch", "init/main.c:rest_init", "init/main.c:kernel_init", "init/main.c:kernel_init_freeable", "init/main.c:do_one_initcall", "init/main.c:run_init_process"];
    let last = -1;
    for (const o of order) {
      const i = sel.findIndex((s) => s.endsWith(o));
      expect(i, o).toBeGreaterThan(last);
      last = i;
    }
    expect(t.steps.some((s) => s.evidence === "observed")).toBe(true);
  });
});

/** A host that records what the runner asks of the shell. */
function fakeHost() {
  let state: AppState = { ...initialState, overlays: { owners: true } };
  const calls: string[] = [];
  const traceOpen: string[] = [];
  const host: TourHost & { calls: string[]; traceOpen: string[]; hops: number[] } = {
    calls, traceOpen, hops: [],
    store: { get: () => state, subscribe: () => () => {} },
    async navigate(patch, opts) {
      state = { ...state, ...patch };
      calls.push(`nav ${opts?.history} ${JSON.stringify(opts?.extras ?? null)}`);
    },
    scene: () => ({ setHops: (n: number) => host.hops.push(n) }) as never,
    focusSelection: () => calls.push("focus"),
    overlay: (id) => (["trace", "initcalls", "roads", "owners"].includes(id)
      ? ({ id, label: id, setEnabled() {}, open: async (f: string) => { traceOpen.push(f); return f.endsWith(".json"); }, showOrder: async () => true }) as never
      : undefined),
    pane: () => undefined,
    showPanel: (id) => calls.push(`panel ${id}`),
  };
  return { host, get: () => state };
}

describe("step runner", () => {
  it("applies a step in one navigate with tour/step link keys, then hops, focus and the panel", async () => {
    const { host, get } = fakeHost();
    const r = new TourRunner(host);
    const t = read("read-path.json");
    await r.start(t, 0);
    expect(get().selection).toEqual({ kind: "symbol", id: "fs/read_write.c:ksys_read" });
    expect(get().view).toBe("graph");
    expect(host.calls[0]).toBe('nav push {"tour":"read-path","step":"1"}');
    expect(host.calls).toContain("panel tours");
    expect(host.calls).toContain("focus");
    expect(host.hops).toEqual([1]);
    await r.next();
    expect(r.index).toBe(1);
    expect(get().pane).toBe("source");
    await r.prev();
    expect(r.index).toBe(0);
    await r.prev();
    expect(r.index).toBe(0);
  });
  it("turns step overlays on over the user's, seeks the trace (pack first, then bundled) and restores on exit", async () => {
    const { host, get } = fakeHost();
    const r = new TourRunner(host);
    const t = read("read-path.json");
    await r.start(t, t.steps.length - 1);
    expect(get().overlays).toEqual({ owners: true, roads: true, trace: true });
    expect(host.traceOpen).toEqual(traceKeys("trace-synthetic-ext4-read"));
    expect(r.notes).toEqual([]);
    await r.exit();
    expect(r.running).toBe(false);
    expect(get().overlays).toEqual({ owners: true });
    expect(get().pane).toBe(null);
    expect(host.calls.at(-1)).toBe("nav push null");
  });
  it("reports anchors this build can't show", async () => {
    const { host } = fakeHost();
    const r = new TourRunner(host);
    const t: Tour = { ...read("read-path.json"), steps: [{ title: "x", text: ["y"], anchors: { overlays: ["history"] } }] };
    await r.start(t);
    expect(r.notes).toEqual(["overlay history is not available in this build"]);
  });
  it("follows the hash: start, step without history, exit without restoring", async () => {
    const { host } = fakeHost();
    const r = new TourRunner(host);
    const load = async (id: string) => read(id + ".json");
    await r.followHash("#view=city&tour=read-path&step=3", load);
    expect(r.tour?.id).toBe("read-path");
    expect(r.index).toBe(2);
    expect(host.calls[0]).toContain("nav replace");
    await r.followHash("#tour=read-path&step=2", load);
    expect(r.index).toBe(1);
    await r.followHash("#view=city", load);
    expect(r.running).toBe(false);
    expect(host.calls.at(-1)).toBe("nav replace null");
  });
  it("parses tour links and step selections", () => {
    expect(parseTourHash("#view=graph&tour=boot-arm64&step=4")).toEqual({ id: "boot-arm64", step: 3 });
    expect(parseTourHash("#tour=x&step=0")).toEqual({ id: "x", step: 0 });
    expect(parseTourHash("#view=city")).toBeNull();
    expect(stepSelection({ title: "", text: [""], anchors: { select: { file: "mm/filemap.c" } } })).toEqual({ kind: "file", path: "mm/filemap.c" });
  });
});
