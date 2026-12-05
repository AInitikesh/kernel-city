// make demo-T11, standalone page for the 2D map and the call graph without the shell.
//   /src/T11/demo.html                      map of the fixture layout
//   /src/T11/demo.html?data=real            map of data/layout.json (T6, not committed; copy or make data-T6)
//   /src/T11/demo.html?...&bench=1          zoom sweep; result in the HUD and window.__T11_BENCH
//   /src/T11/demo.html?synthetic=100000     SYNTHETIC layout (red banner)
//   /src/T11/demo.html?view=graph&focus=<symbol id|file|dir>&hops=N   call graph over the fixture calls
// The full app (T5 shell, Map and Call graph tabs) is at / (keys 2 and 3).
import layoutUrl from "../../../fixtures/samples/layout.sample.json?url";
import symbolsUrl from "../../../fixtures/samples/symbols.sample.json?url";
import callsUrl from "../../../fixtures/samples/calls.sample.json?url";
import type { CallsDoc, LayoutDoc, SymbolsDoc } from "../shared/contracts";
import { syntheticLayout } from "../T4/synthetic";
import { GraphScene, type GraphContext, type GraphSelection } from "./graphScene";
import { MapScene } from "./mapScene";
import type { ScenePick, SceneSlot } from "../shared/scene";
import { DocsSource } from "./source";

// data/layout.json is gitignored; the glob is empty when it is missing, so the build still works.
const realLayout = import.meta.glob("../../../data/layout.json", { query: "?url", import: "default" }) as Record<string, () => Promise<string>>;

const q = new URLSearchParams(location.search);
const hud = document.getElementById("hud")!;
const el = document.getElementById("scene")!;

async function loadLayout(): Promise<{ layout: LayoutDoc; source: string }> {
  if (q.has("synthetic")) {
    document.getElementById("banner")!.style.display = "block";
    return { layout: syntheticLayout({ files: Number(q.get("synthetic")) || 100_000 }), source: "SYNTHETIC (web/src/T4/synthetic.ts)" };
  }
  if (q.get("data") === "real") {
    const load = Object.values(realLayout)[0];
    if (!load) throw new Error("data/layout.json is missing: run make data-T6 or copy it into data/");
    return { layout: (await (await fetch(await load())).json()) as LayoutDoc, source: "data/layout.json (T6)" };
  }
  return { layout: (await (await fetch(layoutUrl)).json()) as LayoutDoc, source: "fixtures/samples/layout.sample.json" };
}

function size(s: SceneSlot): void {
  const r = el.getBoundingClientRect();
  s.resize(r.width, r.height);
}

async function main(): Promise<void> {
  const { layout, source } = await loadLayout();
  if (q.get("view") === "graph") return graph(layout);
  const map = new MapScene({ noOverview: q.get("overview") === "0", lodPixels: Number(q.get("lod") ?? 1) });
  map.mount(el);
  size(map);
  map.setLayout(layout);
  addEventListener("resize", () => size(map));
  let sel: ScenePick | null = null;
  let hov: ScenePick | null = null;
  const show = () => {
    const st = map.stats();
    hud.innerHTML = `<b>T11 2D map</b>  ${source}\n${layout.buildings.length.toLocaleString()} buildings, ${layout.districts.length.toLocaleString()} districts\n${st.note}\nselected: ${sel ? `${sel.kind} ${sel.path}` : "-"}\nhover: ${hov ? `${hov.kind} ${hov.path}` : "-"}\ndrag pan, wheel zoom, click select, double-click focus, h home`;
  };
  map.onPick((p) => { sel = p; map.highlight(p); show(); });
  map.onHover((p) => { hov = p; show(); });
  addEventListener("keydown", (e) => { if (e.key === "h") map.home(); });
  setInterval(show, 500);
  show();
  if (q.has("bench")) await bench(map, source);
}

/** Zoom sweep: synchronous draws (flushed with getImageData) at each zoom, plus a 3 s rAF pan/zoom loop. */
async function bench(map: MapScene, source: string): Promise<void> {
  await new Promise((r) => setTimeout(r, 300));
  const canvas = el.querySelector("canvas")!;
  const ctx = canvas.getContext("2d")!; // the map's own context (same canvas)
  const flush = () => ctx.getImageData(0, 0, 1, 1);
  map.home(false);
  const home = map.getView();
  const ix = map.index()!;
  const target = ix.districts.find((d) => d.path === "mm") ?? ix.districts[0]!;
  const cx = target.x + target.w / 2, cz = target.z + target.d / 2;
  const rows: { zoom: number; mode: string; buildings: number; ms: number }[] = [];
  // First draw at home builds the overview bitmap; time it separately.
  let t = performance.now();
  map.setView(home); map.drawNow(); flush();
  const firstMs = performance.now() - t;
  for (const z of [1, 1.5, 2, 3, 4, 6, 8, 16, 32, 64]) {
    map.setView({ cx: z === 1 ? home.cx : cx, cz: z === 1 ? home.cz : cz, scale: home.scale * z });
    map.drawNow(); flush();
    const reps = 5;
    t = performance.now();
    for (let i = 0; i < reps; i++) { map.drawNow(); flush(); }
    const ms = (performance.now() - t) / reps;
    const f = map.lastFrameInfo().info!;
    rows.push({ zoom: z, mode: f.mode, buildings: f.buildings, ms });
  }
  // Animated: 3 s of continuous zoom in and out with panning, real rAF frames.
  const frames: number[] = [];
  const t0 = performance.now();
  await new Promise<void>((done) => {
    const step = (now: number) => {
      const p = (now - t0) / 3000;
      if (p >= 1) return done();
      const z = Math.exp(Math.sin(p * Math.PI) * Math.log(12));
      map.setView({ cx: home.cx + (cx - home.cx) * Math.sin(p * Math.PI), cz: home.cz + (cz - home.cz) * Math.sin(p * Math.PI), scale: home.scale * z });
      map.drawNow();
      frames.push(now);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  const gaps = frames.slice(1).map((f, i) => f - frames[i]!).sort((a, b) => a - b);
  const fps = frames.length / 3;
  const p95 = gaps[Math.floor(gaps.length * 0.95)] ?? 0;
  const worst = Math.max(...rows.map((r) => r.ms));
  const result = { source, buildings: ix.count, overviewBuildMs: map.lastFrameInfo().overviewMs, viewport: [canvas.width, canvas.height], firstDrawWithOverviewMs: firstMs, rows, worstSweepMs: worst, animatedFps: fps, animatedP95FrameMs: p95 };
  (window as unknown as { __T11_BENCH?: unknown }).__T11_BENCH = result;
  console.log("T11 BENCH", JSON.stringify(result));
  hud.innerHTML += `\n<b>BENCH</b> ${canvas.width}x${canvas.height}: overview bitmap built in ${map.lastFrameInfo().overviewMs.toFixed(0)} ms; first home draw ${firstMs.toFixed(0)} ms; worst sweep frame ${worst.toFixed(1)} ms; animated ${fps.toFixed(0)} fps, p95 ${p95.toFixed(1)} ms\n` +
    rows.map((r) => `  ${String(r.zoom).padStart(3)}x ${r.mode.padEnd(8)} ${String(r.buildings).padStart(6)} bldg ${r.ms.toFixed(1).padStart(6)} ms`).join("\n");
}

async function graph(layout: LayoutDoc): Promise<void> {
  const [symbols, calls] = await Promise.all([
    fetch(symbolsUrl).then((r) => r.json() as Promise<SymbolsDoc>),
    fetch(callsUrl).then((r) => r.json() as Promise<CallsDoc>),
  ]);
  const data = new DocsSource(symbols, calls);
  const arg = q.get("focus") ?? "fs/read_write.c:vfs_read";
  let selection: GraphSelection = arg.includes(":") ? { kind: "symbol", id: arg }
    : layout.buildings.some((b) => b.path === arg) ? { kind: "file", path: arg } : { kind: "dir", path: arg };
  const listeners = new Set<(s: { selection: GraphSelection }, p: { selection: GraphSelection }) => void>();
  const ctx: GraphContext = {
    data,
    store: { get: () => ({ selection }), subscribe: (l) => (listeners.add(l), () => listeners.delete(l)) },
    select: (s) => { const prev = { selection }; selection = s; for (const l of listeners) l({ selection }, prev); show(); },
  };
  const g = new GraphScene({ context: ctx });
  g.mount(el);
  size(g);
  g.setHops(Number(q.get("hops") || 1));
  g.highlight(null);
  g.onPick((p) => ctx.select(p));
  addEventListener("resize", () => size(g));
  addEventListener("keydown", (e) => {
    if (e.key === "=") g.setHops(g.getHops() + 1);
    if (e.key === "-") g.setHops(g.getHops() - 1);
    if (e.key === "h") g.home();
  });
  const show = () => {
    hud.innerHTML = `<b>T11 call graph</b>  fixtures (calls: ${calls.generated_by.task} ${calls.build.extractor}, ${calls.edges.length} edges)\n${g.stats().note}\nclick a function to re-centre, = / - hops, h fit`;
  };
  show();
}

main().catch((err) => {
  console.error(err);
  hud.textContent = "T11 demo failed: " + String(err);
});
