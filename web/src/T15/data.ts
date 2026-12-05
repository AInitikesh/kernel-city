// T15 data loading for the app. Churn comes from T17's pack (data/pkg if built,
// else the committed fixture pack), so no raw data/*.json is copied into a
// production build (T18; it used to glob data/churn.json and data/layout.json,
// 21 MB). Tag layouts (data/layout/<tag>.json, none yet) are still globbed.
// The demo-only loaders (data/layout.json, SYNTHETIC layouts) are in demoData.ts.
import type { ChurnOverlay, LayoutDoc } from "../shared/contracts";
import { defaultPack, type Pack } from "../T17/loader";
import {
  checkUnion, historyFromChurn, historyFromLayouts, indexChurn, type ChurnIndex, type History,
} from "./history";

const dataTags = import.meta.glob<string>("../../../data/layout/*.json", { query: "?url", import: "default" });

export async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return (await r.json()) as T;
}

export interface LoadedChurn { churn: ChurnIndex; source: string }

/** The churn overlay from a T17 pack: data/pkg (T3's real churn) if built, else the fixture pack. */
export async function loadChurn(pack: Pack = defaultPack()): Promise<LoadedChurn> {
  const doc: ChurnOverlay = await pack.churnOverlay();
  return { churn: indexChurn(doc), source: `${pack.source} churn (${doc.files.length} files)` };
}

/** Real tag layouts in data/layout/*.json (T6 --tag). Empty until tag trees can be built. */
export async function loadTagLayouts(): Promise<LayoutDoc[]> {
  const out: LayoutDoc[] = [];
  for (const k of Object.keys(dataTags).sort()) out.push(await getJson<LayoutDoc>(await dataTags[k]!()));
  return out;
}

export interface ResolvedHistory { history: History | null; note: string }

/**
 * Pick the best history for a scene layout: real tag layouts if they were packed
 * with that layout (same union_of), else the churn-only history.
 */
export function resolveHistory(scene: LayoutDoc, tags: LayoutDoc[], churn: ChurnIndex | null): ResolvedHistory {
  if (tags.length) {
    const problems = checkUnion(scene, tags);
    if (!problems.length) {
      const h = historyFromLayouts(scene, tags, churn?.tags ?? []);
      return { history: h, note: h.describe() };
    }
    if (churn) return { history: historyFromChurn(churn), note: `tag layouts ignored (${problems[0]}); ` + historyFromChurn(churn).describe() };
    return { history: null, note: "tag layouts ignored: " + problems[0] };
  }
  if (churn) return { history: historyFromChurn(churn), note: historyFromChurn(churn).describe() };
  return { history: null, note: "no history data" };
}
