// @vitest-environment happy-dom
// T18: DOM tests of T9's source pane, on the fixture documents and on T17's
// sharded index, where the call-count gutter must fill in once shards load.
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CallsDoc, LayoutDoc, SymbolsDoc, TreeDoc } from "../shared/contracts";
import { DataIndex } from "../T5/data";
import { Store } from "../T5/store";
import type { Selection, ShellContext } from "../T5/types";
import { SourcePane } from "../T9/pane";
import { ShardedDataIndex } from "../T17/index";
import { Pack, type PartFetcher } from "../T17/loader";

const ROOT = join(__dirname, "../../..");
const json = <T>(p: string): T => JSON.parse(readFileSync(join(ROOT, p), "utf8")) as T;
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const ID = "fs/ext4/file.c:ext4_file_read_iter";

function ctxFor(data: DataIndex): ShellContext & { selected: Selection[] } {
  const selected: Selection[] = [];
  return {
    data, store: new Store(), selected,
    select: (sel) => { selected.push(sel); },
    scene: () => null,
    registerCommand: () => () => {},
  };
}

async function open(data: DataIndex) {
  const el = document.createElement("div");
  el.style.height = "600px";
  document.body.append(el);
  const ctx = ctxFor(data);
  const pane = new SourcePane({});
  pane.mount(el, ctx);
  pane.show({ kind: "symbol", id: ID });
  for (let i = 0; i < 50 && !el.querySelector(".kc9-row .kc9-code")?.textContent; i++) await tick(10);
  return { el, pane, ctx };
}

const gutterLabels = (el: HTMLElement) =>
  [...el.querySelectorAll(".kc9-g")].map((g) => g.textContent).filter((t) => t && t.trim());

describe("T9 source pane in the DOM (T18, happy-dom)", () => {
  it("fixtures: shows the verified source, kernel-doc header and a call-count gutter", async () => {
    const data = new DataIndex({
      tree: json<TreeDoc>("fixtures/samples/tree.sample.json"),
      layout: json<LayoutDoc>("fixtures/samples/layout.sample.json"),
      symbols: json<SymbolsDoc>("fixtures/samples/symbols.sample.json"),
      calls: json<CallsDoc>("fixtures/samples/calls.sample.json"),
      source: "fixtures",
    });
    const { el, pane } = await open(data);
    expect(el.querySelector(".kc9-head")!.textContent).toContain("fs/ext4/file.c");
    expect(el.querySelector(".kc9-doc")!.textContent).toContain("ext4_file_read_iter()");
    expect(el.querySelectorAll(".kc9-row").length).toBeGreaterThan(10);
    expect(gutterLabels(el).length).toBeGreaterThan(0);
    pane.unmount();
    expect(el.querySelector(".kc9")).toBeNull();
  });

  it("sharded index: the gutter is empty before the shard loads and fills after", async () => {
    const fetcher: PartFetcher = async (name) => new Uint8Array(await readFile(join(__dirname, "../T17/fixture-pkg", name)));
    const pack = new Pack(fetcher, "fixtures (packed)");
    const data = new ShardedDataIndex(await pack.docs(), pack);
    // The symbol must be known for the pane to plan a function view; load only the tree first.
    const { el, pane } = await open(data);
    expect(gutterLabels(el)).toEqual([]);
    await data.ensureAround({ kind: "symbol", id: ID }, 1);
    pane.show({ kind: "symbol", id: ID }); // what the shell's refreshData does
    for (let i = 0; i < 50 && !gutterLabels(el).length; i++) await tick(10);
    expect(gutterLabels(el).length).toBeGreaterThan(0);
    expect(el.querySelector(".kc9-doc")!.textContent).toContain("ext4_file_read_iter()");
    pane.unmount();
  });
});
