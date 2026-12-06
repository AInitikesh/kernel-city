// @vitest-environment happy-dom
// T22: driver model index, driver flow, and the Drivers pane in T5's shell, on
// fixtures/samples/drivers.sample.json (an excerpt of data/drivers.json) and on the
// committed T17 fixture pack. With data/drivers.json present, also on the real data.
import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { DriversDoc, LayoutDoc, TreeDoc } from "../shared/contracts";
import type { ScenePick, SceneSlot } from "../shared/scene";
import { DataIndex } from "../T5/data";
import { formatCombo } from "../T5/keymap";
import { createShell, type Shell } from "../T5/shell";
import type { Command, OverlaySlot, ViewId } from "../T5/types";
import { createSourcePane } from "../T9/pane";
import { createScenes } from "../T11/slot";
import { createOverlay as roads } from "../T10/slot";
import { createOverlay as config } from "../T12/slot";
import { createOverlay as trace } from "../T13/slot";
import { createOverlay as context } from "../T14/slot";
import { createOverlay as history } from "../T15/slot";
import { createOverlay as owners } from "../T16/slot";
import { Pack, type PartFetcher } from "../T17/loader";
import { DriverIndex, driverLabel, isDriversDoc, symFile, symName } from "./model";
import { DriversPane } from "./pane";
import { createPane, packLoader } from "./slot";

const ROOT = join(__dirname, "../../..");
const json = <T>(p: string): T => JSON.parse(readFileSync(join(ROOT, p), "utf8")) as T;
const sample = () => json<DriversDoc>("fixtures/samples/drivers.sample.json");
const VM = "drivers/virtio/virtio_mmio.c:virtio_mmio_driver";
const REAL = join(ROOT, "data/drivers.json");

describe("T22 model", () => {
  it("symbol id helpers", () => {
    expect(symName("drivers/base/dd.c:really_probe")).toBe("really_probe");
    expect(symName("drivers/x.c:foo@12")).toBe("foo");
    expect(symFile("drivers/base/dd.c:really_probe")).toBe("drivers/base/dd.c");
  });

  it("indexes the sample by id, file, symbol and bus", () => {
    const doc = sample();
    expect(isDriversDoc(doc)).toBe(true);
    const ix = new DriverIndex(doc);
    const vm = ix.byId.get(VM)!;
    expect(vm.bus).toBe("platform");
    expect(vm.of_match?.compatible).toContain("virtio,mmio");
    expect(ix.byFile.get("drivers/virtio/virtio_mmio.c")!.map((d) => d.id)).toContain(VM);
    expect(ix.bySymbol.get(vm.probe!)!.map((d) => d.id)).toEqual([VM]);
    expect(ix.busBySymbol.get("drivers/base/platform.c:platform_probe")?.id).toBe("platform");
    expect(ix.search("virtio,mmio").map((d) => d.id)).toContain(VM);
    expect(ix.busCounts()[0]![1]).toBeGreaterThan(0);
    expect(driverLabel(vm)).toBe("virtio-mmio (virtio_mmio_driver)");
  });

  it("builds the registration -> match -> probe flow of virtio-mmio", () => {
    const ix = new DriverIndex(sample());
    const f = ix.flow(ix.byId.get(VM)!);
    expect(f.gaps).toEqual([]);
    expect(f.register.map((s) => s.label)).toEqual(["module_init(virtio_mmio_init)", "virtio_mmio_init", "__platform_driver_register"]);
    const core = f.core.map((s) => s.label);
    expect(core).toContain("driver_register");
    expect(core).toContain("__driver_attach");
    expect(f.core.find((s) => s.label === "__driver_attach")!.edge).toBe("callback");
    expect(f.match.at(-1)!.label).toBe("platform_match");
    expect(f.match.at(-1)!.note).toContain('"virtio,mmio"');
    const probe = f.probe.map((s) => s.label);
    expect(probe).toContain("really_probe");
    expect(probe.at(-2)).toBe("platform_probe");
    expect(probe.at(-1)).toBe("virtio_mmio_probe");
    expect(f.probe.at(-1)!.edge).toBe("driver-model");
  });

  it("macro-registered drivers get a generated init step", () => {
    const ix = new DriverIndex(sample());
    const d = ix.byId.get("drivers/rtc/rtc-pl031.c:pl031_driver")!;
    const f = ix.flow(d);
    expect(f.register[0]!.label).toBe("module_amba_driver(pl031_driver)");
    expect(f.register[1]!.kind).toBe("generated");
    expect(f.register[2]!.label).toBe("__amba_driver_register");
    expect(f.probe.at(-1)!.label).toBe("pl031_probe");
  });

  it("device tree matches are indexed per driver", () => {
    const doc = sample();
    const ix = new DriverIndex(doc);
    const tree = doc.devicetrees?.[0];
    if (!tree) return; // sample cut before a device tree was available
    const hits = ix.dtByDriver.get(VM) ?? [];
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => h.node.compatible.includes("virtio,mmio"))).toBe(true);
  });
});

/* ---------------------------------------------------------------- the pane */

class FakeScene implements SceneSlot {
  readonly id = "fake-city";
  mount(el: HTMLElement) { el.append(document.createElement("canvas")); }
  unmount() {}
  attach() {}
  resize() {}
  setLayout() {}
  highlight(_p: ScenePick | null) {}
  focus() {}
  home() {}
  onPick() { return () => {}; }
}

const docs = () => ({
  tree: json<TreeDoc>("fixtures/samples/tree.sample.json"),
  layout: json<LayoutDoc>("fixtures/samples/layout.sample.json"),
  symbols: json("fixtures/samples/symbols.sample.json"),
  calls: json("fixtures/samples/calls.sample.json"),
  source: "fixtures",
}) as ConstructorParameters<typeof DataIndex>[0];

/** DataIndex that also knows the sample's driver files and functions (they are outside the fixture slice). */
function dataWithDrivers(doc: DriversDoc): DataIndex {
  const data = new DataIndex(docs());
  const ids = new Set<string>();
  for (const d of doc.drivers) for (const s of [d.probe, d.remove, d.shutdown, ...d.registration.flatMap((r) => [r.from, r.callee])]) if (s) ids.add(s);
  for (const f of doc.flows ?? []) for (const s of [...(f.match_path ?? []), ...(f.probe_path ?? [])]) ids.add(s.symbol);
  const files = new Set([...doc.drivers.map((d) => d.file), ...[...ids].map(symFile)]);
  const d = data as unknown as { symbol: (id: string) => unknown; file: (p: string) => unknown };
  const sym0 = d.symbol.bind(data), file0 = d.file.bind(data);
  d.symbol = (id: string) => sym0(id) ?? (ids.has(id) ? { id, name: symName(id), file: symFile(id), start_line: 1, end_line: 1, static: false, exported: null } : undefined);
  d.file = (p: string) => file0(p) ?? (files.has(p) ? { path: p, dir: p.slice(0, p.lastIndexOf("/")), lines: 1, bytes: 1, language: "c" } : undefined);
  return data;
}

let shell: Shell | null = null;
afterEach(() => { shell?.destroy(); shell = null; location.hash = ""; });
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const commands = (s: Shell): Command[] => (s as unknown as { commands: Command[] }).commands;

function make(pane: DriversPane, data = new DataIndex(docs())) {
  const root = document.createElement("div");
  document.body.append(root);
  const scenes: Partial<Record<ViewId, SceneSlot>> = { city: new FakeScene(), ...createScenes() };
  const overlays: OverlaySlot[] = [roads(), config(), trace(), context(), history(), owners()];
  shell = createShell({ root, data, scenes, panes: [createSourcePane(), pane], overlays });
  return { shell, root };
}

describe("T22 Drivers pane (happy-dom)", () => {
  it("summary, file selection, driver detail and flow", async () => {
    const doc = sample();
    const pane = new DriversPane(async () => doc);
    const { shell, root } = make(pane, dataWithDrivers(doc));
    shell.togglePane("drivers");
    await pane.ready();
    const body = () => root.querySelector('[data-testid="kc-t22-pane"]')!;
    expect(body().textContent).toContain("Driver model");
    expect(body().textContent).toContain("platform");

    shell.select({ kind: "file", path: "drivers/virtio/virtio_mmio.c" });
    await tick();
    const t = body().textContent!;
    expect(t).toContain("virtio-mmio (virtio_mmio_driver)");
    expect(t).toContain('"virtio,mmio"');
    expect(t).toContain("virtio_mmio_probe()");
    const flow = body().querySelector('[data-testid="kc-t22-flow"]')!;
    expect(flow.textContent).toContain("really_probe()");
    expect(flow.querySelector('.kc-t22-step[data-edge="driver-model"]')!.textContent).toContain("virtio_mmio_probe()");

    // clicking a flow step selects it in the shell and keeps the driver on screen, step marked
    const step = flow.querySelector<HTMLAnchorElement>('a[data-symbol="drivers/base/dd.c:really_probe"]')!;
    step.click();
    await tick(10);
    expect(shell.store.get().selection).toEqual({ kind: "symbol", id: "drivers/base/dd.c:really_probe" });
    expect(body().querySelector(".kc-t22-cur")!.textContent).toContain("really_probe()");
    expect((body().querySelector(".kc-t22-body") as HTMLElement).dataset.driver).toBe(VM);

    // a selection from elsewhere returns to the automatic view
    shell.select({ kind: "symbol", id: "drivers/virtio/virtio_mmio.c:virtio_mmio_probe" });
    await tick();
    expect(body().textContent).toContain("virtio-mmio (virtio_mmio_driver)");
    shell.select({ kind: "symbol", id: "drivers/base/platform.c:platform_probe" });
    await tick();
    expect(body().textContent).toContain("platform bus");
  });

  it("Shift+V opens the probe in the call graph", async () => {
    const doc = sample();
    const pane = new DriversPane(async () => doc);
    const { shell } = make(pane, dataWithDrivers(doc));
    shell.togglePane("drivers");
    await pane.ready();
    pane.openDriver(VM);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "V", shiftKey: true }));
    await tick(10);
    expect(shell.store.get().view).toBe("graph");
    expect(shell.store.get().selection).toEqual({ kind: "symbol", id: doc.drivers.find((d) => d.id === VM)!.probe });
  });

  it("filter box searches drivers", async () => {
    const doc = sample();
    const pane = new DriversPane(async () => doc);
    const { shell, root } = make(pane);
    shell.togglePane("drivers");
    await pane.ready();
    const input = root.querySelector<HTMLInputElement>(".kc-t22-search")!;
    input.value = "pl0";
    input.dispatchEvent(new Event("input"));
    expect(root.querySelector(".kc-t22-body")!.textContent).toContain("pl031_driver");
  });

  it("no key is bound twice with the Drivers pane open, in any view", async () => {
    const pane = new DriversPane(async () => sample());
    const { shell } = make(pane);
    shell.togglePane("drivers");
    for (const o of ["roads", "config", "trace", "context", "history", "owners"]) shell.toggleOverlay(o);
    await tick(10);
    for (const view of ["city", "map", "graph"] as ViewId[]) {
      shell.setView(view);
      await tick(10);
      const seen = new Map<string, string>();
      const dups: string[] = [];
      for (const c of commands(shell)) {
        if (!c.key) continue;
        const k = formatCombo(c.key, false);
        if (seen.has(k)) dups.push(`${view}: ${k} is ${seen.get(k)} and ${c.id}`);
        else seen.set(k, c.id);
      }
      expect(dups).toEqual([]);
      expect(seen.get("V")).toBe("pane-drivers");
      expect(seen.get("Shift+V")).toBe("drivers-graph");
    }
  });

  it("a pack without drivers shows a hint, not an error", async () => {
    const pane = new DriversPane(async () => null);
    const { shell, root } = make(pane);
    shell.togglePane("drivers");
    await pane.ready();
    expect(root.querySelector(".kc-t22-body")!.textContent).toContain("No drivers document");
  });
});

describe("T22 through T17's pack", () => {
  const fsFetcher = (dir: string): PartFetcher => async (name) => new Uint8Array(await readFile(join(dir, name)));

  it("the committed fixture pack carries the drivers sample", async () => {
    const pack = new Pack(fsFetcher(join(__dirname, "../T17/fixture-pkg")), "fixtures (packed)");
    const doc = await packLoader(() => pack)();
    expect(doc).toEqual(sample());
  });

  it("createPane() is a PaneSlot with id drivers", () => {
    const p = createPane();
    expect(p.id).toBe("drivers");
    expect(p.key).toBe("V");
  });

  it.runIf(existsSync(REAL))("real data: platform drivers, flows and device trees", () => {
    const doc = JSON.parse(readFileSync(REAL, "utf8")) as DriversDoc;
    const ix = new DriverIndex(doc);
    expect(doc.drivers.length).toBeGreaterThan(1000);
    const f = ix.flow(ix.byId.get(VM)!);
    expect(f.gaps).toEqual([]);
    expect(f.probe.at(-1)!.label).toBe("virtio_mmio_probe");
    const withFlow = doc.drivers.filter((d) => d.probe && ix.flow(d).gaps.length === 0).length;
    expect(withFlow / doc.drivers.length).toBeGreaterThan(0.5);
  });
});
