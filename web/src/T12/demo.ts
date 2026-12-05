// make demo-T12, standalone page: T4's CityView with the T12 fog and annexes.
//   /src/T12/demo.html                     fixture layout + committed data/overlay/config-arm64-defconfig.json
//   /src/T12/demo.html?data=1              data/layout.json + data/tree.json + the overlay at the same path
//                                          (local only: data/ is gitignored; run make overlay-T2 for the full overlay)
//   ...&focus=<path>                       select a file;  ...&fog=0  annexes only
// Click a building to see its status, reason and Kbuild condition. The full app is at / with #overlays=config.
import layoutUrl from "../../../fixtures/samples/layout.sample.json?url";
import treeUrl from "../../../fixtures/samples/tree.sample.json?url";
import configUrl from "../../../data/overlay/config-arm64-defconfig.json?url";
import type { LayoutDoc, TreeDoc, TreeFile } from "../shared/contracts";
import { CityView, loadLayout } from "../T4/index";
import { AnnexLayer } from "./annexes";
import { ConfigIndex, formatCounts } from "./configIndex";
import { loadConfigOverlay } from "./load";
import { describeFile } from "./overlay";
import { ColorLedger } from "./paint";

// Optional local data: import.meta.glob yields {} when the files are absent, so the build never breaks.
const local = import.meta.glob<string>(["../../../data/layout.json", "../../../data/tree.json"], { query: "?url", import: "default" });

const q = new URLSearchParams(location.search);
const hud = document.getElementById("hud")!;

async function main(): Promise<void> {
  let lUrl = layoutUrl, tUrl = treeUrl, source = "fixtures/samples (T0 placeholder layout of the 465-file slice)";
  if (q.has("data")) {
    const l = local["../../../data/layout.json"], t = local["../../../data/tree.json"];
    if (!l || !t) { hud.textContent = "data/layout.json or data/tree.json is missing: copy them into data/ (see docs/handoff/T12.md)"; return; }
    lUrl = await l(); tUrl = await t();
    source = "data/layout.json (T6) + data/tree.json (T1)";
  }
  hud.textContent = "loading " + source + " ...";
  const [layout, tree, doc] = await Promise.all([
    loadLayout(lUrl) as Promise<LayoutDoc>,
    fetch(tUrl).then((r) => r.json() as Promise<TreeDoc>),
    loadConfigOverlay(configUrl),
  ]);
  const files = new Map<string, TreeFile>(tree.files.map((f) => [f.path, f]));
  const cfg = new ConfigIndex(doc);

  const view = new CityView(document.getElementById("city")!, layout);
  const ledger = new ColorLedger(view.model);
  const fogged = q.get("fog") === "0" ? 0 : ledger.apply((p) => cfg.status(p));
  const annexes = new AnnexLayer();
  annexes.build(view.model, cfg);
  view.overlays.add(annexes.group);
  const counts = cfg.count(view.model.index.paths);

  let focus: string | null = null;
  const draw = () => {
    const mod = focus ? cfg.moduleOf(focus) ?? null : null;
    if (mod !== annexes.focusModule) annexes.setFocusModule(mod);
    view.invalidate();
    hud.innerHTML =
      `<b>Kernel City T12 build-config overlay</b>  ${esc(source)}\n` +
      `config ${esc(cfg.label)}${doc.build.compiler ? `  (${esc(doc.build.compiler)})` : ""}, ${doc.files.length.toLocaleString("en-US")} files listed\n` +
      `buildings: ${esc(formatCounts(counts))}\n` +
      `${fogged.toLocaleString("en-US")} in fog (not built)   ${annexes.annexes.length.toLocaleString("en-US")} module annexes ` +
      `(${new Set(annexes.annexes.map((a) => a.module)).size} of ${cfg.moduleCount} modules)\n\n` +
      (focus ? esc(describeFile(focus, cfg, files.get(focus)).join("\n")) : "click a building") +
      "\n\ndrag: pan  right-drag: rotate  wheel: zoom";
  };
  view.on("select", (p) => { focus = p?.path ?? null; draw(); });
  const f = q.get("focus");
  if (f && view.model.indexOf(f) >= 0) { focus = f; view.select(f); view.flyTo(f); }
  draw();
  (window as unknown as { __T12?: unknown }).__T12 = { view, cfg, ledger, annexes };
}

function esc(s: string): string {
  return s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
}

main().catch((err) => { hud.textContent = "T12 demo failed: " + String(err); console.error(err); });
