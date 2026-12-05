// Node benchmark of the 2D map and the call graph on the real data (or fixtures).
//   npx vite-node src/T11/bench.ts [layout.json] [symbols.json calls.json]
// Map: index build time, then per-frame CPU time of cull + draw into a counting
// mock context over a zoom sweep. That is the JS side of a frame; the browser's
// raster time comes on top (see demo.html?bench=1).
// Graph: build time and size for a few foci, with the cap.
import { readFileSync } from "node:fs";
import type { CallsDoc, LayoutDoc, SymbolsDoc } from "../shared/contracts";
import { buildGraph, graphSummary, layoutGraph } from "./graph";
import { buildMapIndex, rectOfPath } from "./mapIndex";
import { drawMap, overviewSize, Scratch, type Ctx2D } from "./mapRenderer";
import { DocsSource } from "./source";
import { fitRect, type View } from "./viewport";

class CountCtx implements Ctx2D {
  fillStyle: string = ""; strokeStyle: string = ""; lineWidth = 1; font = "";
  textBaseline: CanvasTextBaseline = "top"; globalAlpha = 1; imageSmoothingEnabled = true;
  ops = 0;
  fillRect(): void { this.ops++; } strokeRect(): void { this.ops++; } beginPath(): void {}
  rect(): void { this.ops++; } fill(): void { this.ops++; } fillText(): void { this.ops++; }
  measureText(t: string) { return { width: t.length * 7 }; } drawImage(): void { this.ops++; }
  save(): void {} restore(): void {} setLineDash(): void {}
}

const args = process.argv.slice(2);
const layoutPath = args[0] ?? "../data/layout.json";
const t0 = performance.now();
const layout = JSON.parse(readFileSync(layoutPath, "utf8")) as LayoutDoc;
const tParse = performance.now() - t0;
const t1 = performance.now();
const ix = buildMapIndex(layout);
const tIndex = performance.now() - t1;
console.log(`layout ${layoutPath}: ${ix.count} buildings, ${ix.districts.length} districts; parse ${tParse.toFixed(0)} ms, index ${tIndex.toFixed(0)} ms, grid ${ix.grid.nx}x${ix.grid.nz} cells of ${ix.grid.cell.toFixed(1)} units`);

const W = 1920, H = 1080;
const s = new Scratch(ix.count);
const home = fitRect(ix.bounds, W, H, 0.03);
const ov = overviewSize(ix);
const overview = { image: {} as CanvasImageSource, ...ov, rect: ix.bounds };
console.log(`viewport ${W}x${H} device px; home scale ${home.scale.toFixed(3)} px/unit; overview bitmap ${ov.width}x${ov.height} at ${ov.scale.toFixed(3)} px/unit`);

function frame(v: View, withOverview: boolean): { ms: number; info: ReturnType<typeof drawMap>; ops: number } {
  const c = new CountCtx();
  const reps = 5;
  let info = drawMap(c, ix, v, s, { overview: withOverview ? overview : null });
  const t = performance.now();
  for (let r = 0; r < reps; r++) info = drawMap(c, ix, v, s, { overview: withOverview ? overview : null });
  return { ms: (performance.now() - t) / reps, info, ops: c.ops / (reps + 1) };
}

const focusDir = layout.districts.find((d) => d.path === "mm") ? "mm" : layout.districts[0]!.path;
const fr = rectOfPath(ix, "dir", focusDir)!;
const cx = (fr.minX + fr.maxX) / 2, cz = (fr.minZ + fr.maxZ) / 2;
console.log(`zoom sweep centred on ${focusDir}/ (mode, buildings drawn, canvas ops, CPU ms per frame):`);
let worst = 0;
for (const z of [1, 1.5, 2, 3, 4, 8, 16, 32, 64, 128]) {
  const v: View = { cx: z === 1 ? home.cx : cx, cz: z === 1 ? home.cz : cz, scale: home.scale * z, w: W, h: H };
  for (const ovOn of [true, false]) {
    const r = frame(v, ovOn);
    if (ovOn) worst = Math.max(worst, r.ms);
    console.log(`  ${String(z).padStart(4)}x ${ovOn ? "overview on " : "overview off"}: ${r.info.mode.padEnd(8)} ${String(r.info.buildings).padStart(6)} buildings ${String(Math.round(r.ops)).padStart(6)} ops ${r.ms.toFixed(2).padStart(6)} ms`);
  }
}
console.log(`worst CPU frame with the overview on: ${worst.toFixed(2)} ms`);

if (args[1] && args[2]) {
  const t2 = performance.now();
  const symbols = JSON.parse(readFileSync(args[1], "utf8")) as SymbolsDoc;
  const calls = JSON.parse(readFileSync(args[2], "utf8")) as CallsDoc;
  const src = new DocsSource(symbols, calls);
  console.log(`graph data: ${symbols.symbols.length} functions, ${calls.edges.length} edges; load + index ${(performance.now() - t2).toFixed(0)} ms`);
  const foci = [
    { kind: "symbol", id: "mm/filemap.c:filemap_read" },
    { kind: "symbol", id: "kernel/sched/core.c:schedule" },
    { kind: "symbol", id: "mm/slub.c:kfree" },
    { kind: "file", path: "fs/ext4/inode.c" },
    { kind: "dir", path: "fs/ext4" },
    { kind: "dir", path: "drivers" },
  ] as const;
  for (const f of foci) {
    if (f.kind === "symbol" && !src.symbol(f.id)) { console.log(`  ${f.id}: not in symbols.json, skipped`); continue; }
    for (const hops of [1, 2, 3]) {
      if (f.kind === "dir" && f.path === "drivers" && hops > 1) continue;
      const t = performance.now();
      const g = buildGraph(src, f, hops);
      layoutGraph(g);
      const label = f.kind === "symbol" ? f.id : `${f.kind} ${f.path}`;
      console.log(`  ${label} hops ${hops}: ${(performance.now() - t).toFixed(0)} ms; ${graphSummary(g)}`);
    }
  }
}
