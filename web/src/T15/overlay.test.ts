import { describe, expect, it, vi } from "vitest";
import type { LayoutDoc } from "../shared/contracts";
import { CityScene } from "../T4/slot";
import type { CityView } from "../T4/cityView";
import { Store } from "../T5/store";
import type { Command, ShellContext } from "../T5/types";
import { indexChurn } from "./history";
import { findOverlay, HistoryOverlay, rebuildRoads } from "./overlay";
import { createOverlay } from "./slot";
import { FakeView, fixtureChurn, fixtureLayout, syntheticFixtureHistory } from "./testkit";

function shell(scene: unknown, roadsOn: boolean) {
  const store = new Store();
  store.set({ overlays: { roads: roadsOn, history: true } });
  const roads = { id: "roads", rebuild: vi.fn() };
  const commands: Command[] = [];
  // Same shape as T5's Shell: overlays are found with the public ctx.overlay(id) (T18).
  const overlays = new Map<string, unknown>([["roads", roads]]);
  const ctx = {
    data: null, store, select: () => {}, scene: () => scene,
    registerCommand: (c: Command) => { commands.push(c); return () => commands.splice(commands.indexOf(c), 1); },
    overlay: (id: string) => overlays.get(id),
  } as unknown as ShellContext;
  return { ctx, roads, commands, store };
}

function cityWith(layout: LayoutDoc): { city: CityScene; views: FakeView[] } {
  const views: FakeView[] = [];
  const city = new CityScene({}, (_el, l) => { const v = new FakeView(l); views.push(v); return v.asView() as CityView; });
  city.mount({} as HTMLElement);
  city.setLayout(layout);
  return { city, views };
}

describe("T15 overlay in the T5 shell", () => {
  it("slot exports the History overlay", () => {
    const o = createOverlay();
    expect([o.id, o.label, o.key]).toEqual(["history", "History", "Y"]);
  });

  it("finds T10's roads through the shell and rebuilds only when roads are on", () => {
    const on = shell(null, true);
    expect(findOverlay(on.ctx, "roads")).toBe(on.roads);
    expect(rebuildRoads(on.ctx)).toBe(true);
    expect(on.roads.rebuild).toHaveBeenCalledTimes(1);
    const off = shell(null, false);
    expect(rebuildRoads(off.ctx)).toBe(false);
    expect(off.roads.rebuild).not.toHaveBeenCalled();
    // without the accessor (a bare context), nothing is found
    const bare = { ...on.ctx, overlay: undefined } as unknown as ShellContext;
    expect(findOverlay(bare, "roads")).toBe(null);
  });

  it("churn-only on the fixture layout: attaches, steps, rebuilds roads after each settle, restores on disable", async () => {
    const layout = fixtureLayout();
    const { city, views } = cityWith(layout);
    const { ctx, roads, commands } = shell(city, true);
    const o = new HistoryOverlay(async () => ({ churn: { churn: indexChurn(fixtureChurn()), source: "fixture" }, tags: [] }));
    o.setEnabled(true, ctx);
    await o.ready();
    const v = views[0]!;
    expect(o.ctl?.history?.source).toBe("churn");
    expect(o.ctl?.history?.steps.map((s) => s.id)).toEqual(["v7.4-rc5", "pin"]);
    expect(commands.map((c) => c.key)).toEqual(["Shift+ArrowLeft", "Shift+ArrowRight", "Shift+Y", undefined]);
    const calls0 = roads.rebuild.mock.calls.length;
    expect(calls0).toBeGreaterThan(0); // re-anchored after attach

    commands.find((c) => c.id === "history-prev")!.run();
    v.run();
    expect(o.ctl!.step).toBe(0);
    expect(roads.rebuild.mock.calls.length).toBe(calls0 + 1);

    o.setEnabled(false, ctx);
    layout.buildings.forEach((b, i) => expect(v.model.index.h[i]).toBeCloseTo(b.height, 4));
    expect(commands.length).toBe(0);
    expect(roads.rebuild.mock.calls.length).toBe(calls0 + 2);
  });

  it("uses tag layouts packed with the scene's layout (SYNTHETIC here) and re-applies after a remount", async () => {
    const syn = syntheticFixtureHistory(2);
    const { city, views } = cityWith(syn.pin);
    const { ctx } = shell(city, false);
    const o = new HistoryOverlay(async () => ({ churn: null, tags: syn.tags }));
    o.setEnabled(true, ctx);
    await o.ready();
    expect(o.ctl?.history?.source).toBe("layouts");
    o.ctl!.setStep(0, false);
    const at0 = Array.from(views[0]!.model.index.h);
    // view switch: unmount + mount makes a new view from the layout; T15 re-applies step 0
    city.unmount();
    city.mount({} as HTMLElement);
    o.setEnabled(true, ctx);
    expect(views.length).toBe(2);
    expect(Array.from(views[1]!.model.index.h)).toEqual(at0);
    o.setEnabled(false, ctx);
    syn.pin.buildings.forEach((b, i) => expect(views[1]!.model.index.h[i]).toBeCloseTo(b.height, 4));
  });

  it("does nothing on a non-city scene", async () => {
    const { ctx } = shell({ id: "map" }, false);
    const o = new HistoryOverlay(async () => ({ churn: null, tags: [] }));
    o.setEnabled(true, ctx);
    await o.ready();
    expect(o.ctl).toBeNull();
    o.setEnabled(false, ctx);
  });
});
