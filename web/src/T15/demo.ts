// make demo-T15: standalone history slider on T4's CityView.
//   /src/T15/demo.html                    data/layout.json + churn from the T17 pack (fixtures if missing): churn-only history
//   /src/T15/demo.html?src=synthetic      SYNTHETIC tag layouts from pipeline/T15/synth_tags.py (make synth-T15)
//   ...&writer=api|fast                   height writer (default fast)
//   ...&bench=1                           play every step once, report frame times (window.__T15_BENCH)
import fixtureLayoutUrl from "../../../fixtures/samples/layout.sample.json?url";
import type { LayoutDoc } from "../shared/contracts";
import { CityView, loadLayout } from "../T4/index";
import type { WriterKind } from "./animator";
import { HistoryController } from "./controller";
import { loadChurn, loadTagLayouts, resolveHistory } from "./data";
import { hasSynthetic, loadDataPin, loadSynthetic } from "./demoData";
import { historyFromLayouts, type History } from "./history";
import { HistoryPanel } from "./panel";

declare global {
  interface Window { __T15?: HistoryController; __T15_BENCH?: BenchResult }
}
interface BenchResult { writer: WriterKind; buildings: number; steps: number; frames: number; fps: number; p95FrameMs: number; worstFrameMs: number; writeMeanMs: number; writeMaxMs: number }

const q = new URLSearchParams(location.search);
const synthetic = q.get("src") === "synthetic";
const writer: WriterKind = q.get("writer") === "api" ? "api" : "fast";
const bench = q.has("bench");
const hud = document.getElementById("hud")!;

async function main(): Promise<void> {
  let layout: LayoutDoc;
  let history: History | null;
  let layoutSource: string;
  let note: string;
  const loadedChurn = await loadChurn().catch(() => null);
  const churn = loadedChurn?.churn ?? null;
  if (synthetic) {
    const syn = await loadSynthetic();
    if (!syn) {
      hud.textContent = hasSynthetic() ? "SYNTHETIC layouts failed to load" :
        "No SYNTHETIC layouts yet. Run: make synth-T15   (writes web/src/T15/generated/, never data/)";
      return;
    }
    document.getElementById("banner")!.style.display = "block";
    layout = syn.pin;
    history = historyFromLayouts(syn.pin, syn.tags, churn?.tags ?? []);
    layoutSource = "web/src/T15/generated/pin.json (real pin files, packed with the SYNTHETIC union)";
    note = history.describe();
  } else {
    const pin = await loadDataPin();
    layout = pin ?? (await loadLayout(fixtureLayoutUrl));
    layoutSource = pin ? "data/layout.json" : "fixtures/samples/layout.sample.json";
    const r = resolveHistory(layout, await loadTagLayouts().catch(() => []), churn);
    history = r.history;
    note = r.note;
  }

  const view = new CityView(document.getElementById("city")!, layout, { continuous: bench });
  const ctl = new HistoryController(history, churn, { writer, durationMs: Number(q.get("ms") || 900) });
  window.__T15 = ctl;
  ctl.attach(view);
  const panel = new HistoryPanel(ctl, `${note}. colours: ${loadedChurn?.source ?? "none"}`);
  document.body.append(panel.root);

  let benchLine = bench ? "benchmark: playing every step once..." : "";
  let hover = "-";
  const draw = () => {
    const s = view.stats();
    hud.innerHTML =
      `<b>Kernel City T15 history slider</b>  layout: ${esc(layoutSource)}  writer: ${writer}\n` +
      `${s.fps.toFixed(0)} fps  cpu ${s.frameMs.toFixed(2)} ms  buildings ${s.buildings.toLocaleString()}  drawn ${s.instances.toLocaleString()}\n` +
      `hover: ${esc(hover)}\n` +
      `slider: drag, or , and . keys; Shift+Y play` + (benchLine ? `\n${esc(benchLine)}` : "");
  };
  view.on("hover", (p) => { hover = p.file ? p.file.path : p.district ? p.district + "/" : "-"; draw(); });
  let last = 0;
  view.on("frame", () => { const now = performance.now(); if (now - last > 250) { last = now; draw(); } });
  window.addEventListener("keydown", (e) => {
    if (e.key === ",") ctl.prev();
    else if (e.key === ".") ctl.next();
    else if (e.key === "Y" && e.shiftKey) ctl.togglePlay();
  });
  draw();

  if (bench && history) {
    const times: number[] = [];
    let lastT = 0;
    const writes: number[] = [];
    let writeMax = 0;
    ctl.onSettled(() => { const a = ctl.state().lastAnimation; if (a) { writes.push(a.meanMs); writeMax = Math.max(writeMax, a.maxMs); } });
    view.on("frame", () => { const now = performance.now(); if (lastT) times.push(now - lastT); lastT = now; });
    ctl.setStep(0, false);
    ctl.playStepMs = Math.max(1200, ctl.durationMs + 300);
    ctl.play();
    const off = ctl.onChange((s) => {
      if (s.playing || s.animating) return;
      off();
      const sorted = times.slice().sort((a, b) => a - b);
      const total = times.reduce((a, x) => a + x, 0);
      const r: BenchResult = {
        writer, buildings: layout.buildings.length, steps: s.steps, frames: times.length, fps: (times.length * 1000) / total,
        p95FrameMs: sorted[Math.floor(sorted.length * 0.95)] ?? 0, worstFrameMs: sorted[sorted.length - 1] ?? 0,
        writeMeanMs: writes.reduce((a, x) => a + x, 0) / Math.max(1, writes.length), writeMaxMs: writeMax,
      };
      window.__T15_BENCH = r;
      benchLine = `BENCH (${writer}): ${r.fps.toFixed(1)} fps mean over ${r.steps} steps, p95 frame ${r.p95FrameMs.toFixed(1)} ms, ` +
        `worst ${r.worstFrameMs.toFixed(1)} ms, height write mean ${r.writeMeanMs.toFixed(2)} ms / max ${r.writeMaxMs.toFixed(1)} ms`;
      draw();
    });
  }
}

function esc(s: string): string {
  return s.replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[ch]!);
}

main().catch((e: unknown) => { hud.textContent = `error: ${String(e)}`; console.error(e); });
