// make demo-T16: the T5 app shell with T4's city and the Owners overlay on,
// fed either by the fixtures or by the real data/tree.json + data/layout.json.
//   /src/T16/demo.html              fixtures (465 files, 11 districts)
//   /src/T16/demo.html?data=1       data/tree.json + data/layout.json (whole tree; gitignored, build or copy them first)
import { createShell, DataIndex, loadFixtureDocs, type Docs } from "../T5";
import { stubSourcePane } from "../T5/stubPane";
import type { LayoutDoc, TreeDoc } from "../shared/contracts";
import { createScene } from "../T4/slot";
import { OwnersOverlay } from "./overlay";

const q = new URLSearchParams(location.search);

async function loadDataDocs(): Promise<Docs> {
  // A glob, so the page still builds when data/ is empty; vite serves the URLs
  // from outside web/ (server.fs.allow "..").
  const urls = import.meta.glob<string>("../../../data/{tree,layout}.json", { query: "?url", import: "default" });
  const get = async <T>(name: string): Promise<T> => {
    const load = urls[`../../../data/${name}`];
    if (!load) throw new Error(`data/${name} is missing: build it (make data-T1 / data-T6) or copy it into data/`);
    const r = await fetch(await load());
    if (!r.ok) throw new Error(`data/${name}: HTTP ${r.status}`);
    return (await r.json()) as T;
  };
  const [tree, layout] = await Promise.all([get<TreeDoc>("tree.json"), get<LayoutDoc>("layout.json")]);
  return { tree, layout, source: "data" };
}

async function main(): Promise<void> {
  const root = document.getElementById("app")!;
  const docs = q.has("data") ? await loadDataDocs() : await loadFixtureDocs();
  const data = new DataIndex(docs);
  if (!location.hash.includes("overlays=")) {
    const h = location.hash.replace(/^#/, "");
    history.replaceState(null, "", `#${h ? h + "&" : ""}view=city&overlays=owners`);
  }
  const owners = new OwnersOverlay();
  const scene = createScene();
  const shell = createShell({ root, data, scenes: { city: scene }, panes: [stubSourcePane()], overlays: [owners] });
  const w = window as unknown as Record<string, unknown>;
  w.kernelCity = shell;
  w.__T16 = { owners, scene, data };
}

main().catch((e) => {
  const root = document.getElementById("app");
  if (root) root.textContent = "T16 demo failed: " + String(e);
  console.error(e);
});
