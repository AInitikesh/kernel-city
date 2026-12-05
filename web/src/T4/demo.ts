// make demo-T4: standalone page for the renderer core (T5 owns the real shell).
//   /src/T4/demo.html                        fixture layout (T0 placeholder packing of 465 real files)
//   /src/T4/demo.html?synthetic=100000       SYNTHETIC layout, invented paths
//   ...&bench=1                              orbit for 10 s, report fps (window.__T4_BENCH)
//   ...&lod=0                                draw every building
import * as THREE from "three";
import fixtureUrl from "../../../fixtures/samples/layout.sample.json?url";
import type { LayoutDoc } from "../shared/contracts";
import { CityView, loadLayout, syntheticLayout, type FrameStats, type PickResult, type PointerPick } from "./index";

declare global {
  interface Window { __T4?: CityView; __T4_BENCH?: BenchResult }
}
interface BenchResult { seconds: number; frames: number; fps: number; p95FrameMs: number; worstFrameMs: number; buildings: number; instancesMean: number; drawCalls: number; width: number; height: number; gpu: string }

const q = new URLSearchParams(location.search);
const synthetic = Number(q.get("synthetic") || 0);
const bench = q.has("bench");
const lod = q.has("lod") ? Number(q.get("lod")) : undefined;
const hud = document.getElementById("hud")!;

async function main(): Promise<void> {
  let layout: LayoutDoc;
  let source: string;
  if (synthetic > 0) {
    layout = syntheticLayout({ files: synthetic, seed: Number(q.get("seed") || 1) });
    source = `SYNTHETIC ${synthetic.toLocaleString()} files (web/src/T4/synthetic.ts)`;
    document.getElementById("banner")!.style.display = "block";
  } else {
    layout = await loadLayout(fixtureUrl);
    source = `fixtures/samples/layout.sample.json (${layout.generated_by.task} placeholder packing, kernel ${layout.kernel.describe ?? layout.kernel.commit})`;
  }

  const view = new CityView(document.getElementById("city")!, layout, { continuous: bench, lodPixels: lod });
  window.__T4 = view;
  const gl = view.renderer.getContext();
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "unknown";

  let hover: PointerPick = { file: null, district: null };
  let selected: PickResult | null = null;
  let stats: FrameStats = view.stats();
  let benchLine = bench ? "benchmark running (10 s orbit)..." : "";
  const draw = () => {
    hud.innerHTML =
      `<b>Kernel City T4 renderer</b>  layout: ${esc(source)}\n` +
      `${stats.fps.toFixed(0)} fps  cpu ${stats.frameMs.toFixed(2)} ms  draw calls ${stats.drawCalls}  ` +
      `instances ${stats.instances.toLocaleString()} / ${stats.buildings.toLocaleString()}  tris ${stats.triangles.toLocaleString()}\n` +
      `gpu: ${esc(gpu)}\n` +
      `hover:    ${hover.file ? esc(hover.file.path) : hover.district ? esc(hover.district) + "/  (district)" : "-"}\n` +
      `selected: ${selected ? esc(selected.path) + `  (${selected.building.w}x${selected.building.d}, h ${selected.building.height})` : "-"}\n` +
      `drag: pan  right-drag: rotate  wheel: zoom  click: select  dbl-click: fly to` +
      (benchLine ? `\n${benchLine}` : "");
  };
  view.on("hover", (h) => { hover = h; draw(); });
  view.on("select", (s) => { selected = s; draw(); });
  let lastHud = 0;
  view.on("frame", (s) => { stats = s; const now = performance.now(); if (now - lastHud > 250) { lastHud = now; draw(); } });
  draw();

  if (bench) runBench(view, gpu, (r) => {
    window.__T4_BENCH = r;
    benchLine = `BENCH: ${r.fps.toFixed(1)} fps mean, p95 frame ${r.p95FrameMs.toFixed(1)} ms, worst ${r.worstFrameMs.toFixed(1)} ms, ` +
      `${r.instancesMean.toFixed(0)} instances avg, ${r.width}x${r.height}`;
    draw();
  });
}

/** Orbit around the city at a low angle (the worst case for LOD) for 10 s. */
function runBench(view: CityView, gpu: string, done: (r: BenchResult) => void): void {
  const b = view.model.index.bounds;
  const c = new THREE.Vector3((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
  const R = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.55;
  const times: number[] = [];
  let inst = 0;
  const t0 = performance.now();
  let last = t0;
  const off = view.onBeforeFrame(() => {
    const now = performance.now();
    const u = (now - t0) / 10000;
    // orbit, dipping from overview to street level and back
    const ang = u * Math.PI * 2;
    const elev = 0.25 + 0.5 * (0.5 + 0.5 * Math.cos(ang * 2));
    view.camera.position.set(c.x + Math.cos(ang) * R, R * elev, c.z + Math.sin(ang) * R);
    view.controls.target.copy(c);
    if (now > t0 + 500) { times.push(now - last); inst += view.stats().instances; }
    last = now;
    if (now - t0 >= 10500) {
      off();
      const sorted = times.slice().sort((x, y) => x - y);
      const total = times.reduce((a, x) => a + x, 0);
      const canvas = view.renderer.domElement;
      done({
        seconds: total / 1000, frames: times.length, fps: (times.length * 1000) / total,
        p95FrameMs: sorted[Math.floor(sorted.length * 0.95)] ?? 0, worstFrameMs: sorted[sorted.length - 1] ?? 0,
        buildings: view.model.index.count, instancesMean: inst / Math.max(times.length, 1),
        drawCalls: view.stats().drawCalls, width: canvas.width, height: canvas.height, gpu,
      });
      return false;
    }
    return true;
  });
}

function esc(s: string): string {
  return s.replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[ch]!);
}

main().catch((e: unknown) => { hud.textContent = `error: ${String(e)}`; console.error(e); });
