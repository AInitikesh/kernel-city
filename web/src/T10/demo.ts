// make demo-T10, standalone page: T4's CityView plus the T10 road layer.
//   /src/T10/demo.html?focus=<file|symbol id|dir>&hops=N   fixture calls (T0 regex-grade sample)
//   /src/T10/demo.html?synthetic=1[&bundle=0]              SYNTHETIC busy-file stress case (invented)
// Click a building to focus it. The full app (with T5's shell) is at / with #overlays=roads.
import layoutUrl from "../../../fixtures/samples/layout.sample.json?url";
import callsUrl from "../../../fixtures/samples/calls.sample.json?url";
import type { CallsDoc, LayoutDoc } from "../shared/contracts";
import { CityView, loadLayout } from "../T4/index";
import { EdgeIndex } from "./edgeIndex";
import { computeRoads, legendText, modelAnchors } from "./overlay";
import { RoadLayer } from "./roadLayer";
import type { Focus } from "./roads";
import { syntheticBusyCase } from "./synthetic";

const q = new URLSearchParams(location.search);
const hud = document.getElementById("hud")!;

async function main(): Promise<void> {
  let layout: LayoutDoc;
  let calls: CallsDoc;
  let source: string;
  let focusArg = q.get("focus");
  if (q.has("synthetic")) {
    const c = syntheticBusyCase();
    layout = c.layout;
    calls = c.calls;
    focusArg ??= c.hub;
    source = "SYNTHETIC busy-file stress case (web/src/T10/synthetic.ts)";
    document.getElementById("banner")!.style.display = "block";
  } else {
    layout = await loadLayout(layoutUrl);
    calls = (await (await fetch(callsUrl)).json()) as CallsDoc;
    focusArg ??= "fs/read_write.c";
    source = `fixtures/samples (calls: ${calls.generated_by.task} ${calls.build.extractor}, ${calls.edges.length} edges)`;
  }
  const data = new EdgeIndex(calls);
  let hops = Math.max(1, Number(q.get("hops") || 1));
  const route = q.get("bundle") === "0" ? { bundleThreshold: 0 } : {};

  const view = new CityView(document.getElementById("city")!, layout);
  const layer = new RoadLayer();
  view.overlays.add(layer.group);
  const b = layout.bounds;
  layer.setDashSize(Math.hypot(b.max_x - b.min_x, b.max_z - b.min_z) * 0.004);

  const toFocus = (s: string): Focus =>
    s.includes(":") ? { kind: "symbol", id: s } : layout.buildings.some((x) => x.path === s) ? { kind: "file", path: s } : { kind: "dir", path: s };
  let focus = toFocus(focusArg);
  const draw = () => {
    const { result, summary } = computeRoads(data, view.model.layout, modelAnchors(view.model), focus, hops, route);
    layer.set(result.routed);
    if (focus.kind === "file") view.select(focus.path);
    else if (focus.kind === "symbol") view.select(focus.id.slice(0, focus.id.lastIndexOf(":")));
    view.invalidate();
    hud.innerHTML = `<b>Kernel City T10 roads</b>  ${esc(source)}\n` + esc(legendText(summary)) + "\nclick a building to focus it";
  };
  view.on("select", (p) => { if (p && (focus.kind !== "file" || focus.path !== p.path)) { focus = { kind: "file", path: p.path }; draw(); } });
  window.addEventListener("keydown", (e) => {
    if (e.key === "]") { hops = Math.min(3, hops + 1); draw(); }
    if (e.key === "[") { hops = 1; draw(); }
  });
  draw();
  (window as unknown as { __T10?: unknown }).__T10 = { view, layer };
}

function esc(s: string): string {
  return s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
}

main().catch((e) => { hud.textContent = "T10 demo failed: " + String(e); console.error(e); });
