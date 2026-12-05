// Test helpers for T15 (node, no WebGL). Not imported by app code.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as THREE from "three";
import type { ChurnOverlay, LayoutDoc } from "../shared/contracts";
import { CityModel } from "../T4/cityModel";
import type { CityView } from "../T4/cityView";

export const ROOT = join(__dirname, "../../..");

export function readJson<T>(rel: string): T {
  return JSON.parse(readFileSync(join(ROOT, rel), "utf8")) as T;
}

export const fixtureLayout = () => readJson<LayoutDoc>("fixtures/samples/layout.sample.json");
export const fixtureChurn = () => readJson<ChurnOverlay>("fixtures/samples/overlay.churn.sample.json");

/**
 * SYNTHETIC tag layouts made by pipeline/T15/synth_tags.py (T6's engine) from the
 * fixture tree, in a temp dir. Not kernel data.
 */
export function syntheticFixtureHistory(tags = 3, seed = 15): { pin: LayoutDoc; tags: LayoutDoc[] } {
  const dir = mkdtempSync(join(tmpdir(), "t15-synth-"));
  execFileSync("python3", [join(ROOT, "pipeline/T15/synth_tags.py"), "--tree", join(ROOT, "fixtures/samples/tree.sample.json"),
    "--out-dir", dir, "--tags", String(tags), "--seed", String(seed)], { stdio: "pipe" });
  const load = (n: string) => JSON.parse(readFileSync(join(dir, n), "utf8")) as LayoutDoc;
  return { pin: load("pin.json"), tags: Array.from({ length: tags }, (_, k) => load(`SYNTHETIC-${k + 1}.json`)) };
}

/** A CityView stand-in with the real CityModel; frames are driven by hand. */
export class FakeView {
  model: CityModel;
  overlays = new THREE.Group();
  renderer = { domElement: { parentElement: null } };
  hooks = new Set<(dt: number) => boolean | void>();
  invalidations = 0;
  handlers = new Map<string, ((e: unknown) => void)[]>();

  constructor(layout: LayoutDoc) {
    this.model = new CityModel(layout);
  }

  onBeforeFrame(fn: (dt: number) => boolean | void): () => void {
    this.hooks.add(fn);
    return () => { this.hooks.delete(fn); };
  }

  invalidate(): void { this.invalidations++; }
  on(t: string, h: (e: unknown) => void): () => void { this.handlers.set(t, [...(this.handlers.get(t) ?? []), h]); return () => {}; }
  resize(): void {}
  dispose(): void {}
  setLayout(l: LayoutDoc): void { this.model = new CityModel(l); }

  /** Run frames of dtSeconds until no hook wants more (or maxFrames). Returns frames run. */
  run(dtSeconds = 1 / 60, maxFrames = 1000): number {
    let n = 0;
    while (this.hooks.size && n < maxFrames) {
      for (const h of [...this.hooks]) if (!h(dtSeconds)) this.hooks.delete(h);
      n++;
    }
    return n;
  }

  asView(): CityView {
    return this as unknown as CityView;
  }
}
