// T4 warned that setHeights rewrites every matrix. This measures what a rise/sink
// costs per frame at full scale: on data/layout.json (97k real buildings) when it
// is present, else on T4's SYNTHETIC 100k layout. Numbers are printed; the
// assertions are loose so a slow CI machine still passes.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { ChurnOverlay, LayoutDoc } from "../shared/contracts";
import { CityModel } from "../T4/cityModel";
import { syntheticLayout } from "../T4/synthetic";
import { apiWriter, fastWriter, lerpHeights } from "./animator";
import { HistoryController } from "./controller";
import { historyFromChurn, indexChurn } from "./history";
import { FakeView, ROOT } from "./testkit";

const realLayout = join(ROOT, "data/layout.json");
const realChurn = join(ROOT, "data/churn.json");

function bigLayout(): { layout: LayoutDoc; source: string } {
  if (existsSync(realLayout)) return { layout: JSON.parse(readFileSync(realLayout, "utf8")) as LayoutDoc, source: "data/layout.json" };
  return { layout: syntheticLayout({ files: 100_000, seed: 1 }), source: "SYNTHETIC 100k (T4)" };
}

function median(xs: number[]): number {
  const s = xs.slice().sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

function time(fn: () => void): number {
  const t0 = performance.now();
  fn();
  return performance.now() - t0;
}

describe("height rewrite cost at full scale", () => {
  const { layout, source } = bigLayout();

  it("api vs fast writer per frame", () => {
    const model = new CityModel(layout);
    const n = model.index.count;
    const from = Float32Array.from(model.index.h);
    const to = from.map((h, i) => (i % 7 === 0 ? 0 : h * 1.3));
    const mid = new Float32Array(n);
    const api = apiWriter(model), fast = fastWriter(model);
    const apiMs: number[] = [], fastMs: number[] = [];
    for (let k = 0; k < 12; k++) {
      lerpHeights(from, to, k / 12, mid);
      apiMs.push(time(() => api.frame(mid)));
    }
    const beginMs = time(() => fast.begin(from, to));
    for (let k = 0; k < 60; k++) {
      lerpHeights(from, to, k / 60, mid);
      fastMs.push(time(() => fast.frame(mid)));
    }
    const endMs = time(() => fast.end(to));
    const lerpMs = median(Array.from({ length: 12 }, () => time(() => lerpHeights(from, to, 0.5, mid))));
    console.log(
      `[T15 perf] ${source}: ${n} buildings, ${model.index.chunks.length} chunks\n` +
      `  model.setHeights (api writer): median ${median(apiMs).toFixed(2)} ms, max ${Math.max(...apiMs).toFixed(2)} ms\n` +
      `  fast writer frame:             median ${median(fastMs).toFixed(2)} ms, max ${Math.max(...fastMs).toFixed(2)} ms\n` +
      `  fast writer begin/end:         ${beginMs.toFixed(2)} / ${endMs.toFixed(2)} ms (one setHeights each)\n` +
      `  lerp of all heights:           median ${lerpMs.toFixed(2)} ms`,
    );
    expect(median(fastMs)).toBeLessThan(median(apiMs));
    expect(median(fastMs)).toBeLessThan(8);
  }, 60_000);

  it("a full churn rise/sink through the controller at 60 fps", () => {
    if (!existsSync(realChurn) || !existsSync(realLayout)) return; // needs real data
    const churn = indexChurn(JSON.parse(readFileSync(realChurn, "utf8")) as ChurnOverlay);
    const v = new FakeView(layout);
    const c = new HistoryController(historyFromChurn(churn), churn, { durationMs: 900, writer: "fast" });
    const attachMs = time(() => c.attach(v.asView()));
    const stepMs = time(() => c.setStep(0));
    const frames = v.run(1 / 60);
    const s = c.state();
    console.log(
      `[T15 perf] churn history on ${layout.buildings.length} buildings: attach ${attachMs.toFixed(0)} ms (incl. colours), ` +
      `setStep ${stepMs.toFixed(0)} ms, ${frames} frames, ${s.lastAnimation?.writes} writes, mean ${s.lastAnimation?.meanMs.toFixed(2)} ms, ` +
      `max ${s.lastAnimation?.maxMs.toFixed(2)} ms; ${s.absent} buildings absent at ${c.stepId}`,
    );
    expect(s.absent).toBeGreaterThan(1000); // ~6k files were added in v7.0..pin
    expect(frames).toBeGreaterThan(50);
  }, 60_000);
});
