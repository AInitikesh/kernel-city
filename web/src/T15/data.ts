// T15 data loading. data/ is gitignored, so files there are found with
// import.meta.glob (an empty result when a file is missing, so the build works
// either way) and fall back to the fixtures.
import fixtureChurnUrl from "../../../fixtures/samples/overlay.churn.sample.json?url";
import type { ChurnOverlay, LayoutDoc } from "../shared/contracts";
import {
  checkUnion, historyFromChurn, historyFromLayouts, indexChurn, type ChurnIndex, type History,
} from "./history";

const dataChurn = import.meta.glob<string>("../../../data/churn.json", { query: "?url", import: "default" });
const dataPin = import.meta.glob<string>("../../../data/layout.json", { query: "?url", import: "default" });
const dataTags = import.meta.glob<string>("../../../data/layout/*.json", { query: "?url", import: "default" });
const synthetic = import.meta.glob<string>("./generated/*.json", { query: "?url", import: "default" });

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return (await r.json()) as T;
}

async function first(glob: Record<string, () => Promise<string>>): Promise<string | null> {
  const k = Object.keys(glob)[0];
  return k ? glob[k]!() : null;
}

export interface LoadedChurn { churn: ChurnIndex; source: string }

/** data/churn.json (T3, real) if present, else the fixture sample. */
export async function loadChurn(): Promise<LoadedChurn> {
  const url = await first(dataChurn);
  if (url) return { churn: indexChurn(await getJson<ChurnOverlay>(url)), source: "data/churn.json" };
  return { churn: indexChurn(await getJson<ChurnOverlay>(fixtureChurnUrl)), source: "fixtures/samples/overlay.churn.sample.json" };
}

/** Real tag layouts in data/layout/*.json (T6 --tag). Empty until tag trees can be built. */
export async function loadTagLayouts(): Promise<LayoutDoc[]> {
  const out: LayoutDoc[] = [];
  for (const k of Object.keys(dataTags).sort()) out.push(await getJson<LayoutDoc>(await dataTags[k]!()));
  return out;
}

export async function loadDataPin(): Promise<LayoutDoc | null> {
  const url = await first(dataPin);
  return url ? getJson<LayoutDoc>(url) : null;
}

export function hasSynthetic(): boolean {
  return Object.keys(synthetic).some((k) => k.endsWith("/pin.json"));
}

/** SYNTHETIC history from pipeline/T15/synth_tags.py (make synth-T15). */
export async function loadSynthetic(): Promise<{ pin: LayoutDoc; tags: LayoutDoc[] } | null> {
  const keys = Object.keys(synthetic).sort();
  const pinKey = keys.find((k) => k.endsWith("/pin.json"));
  if (!pinKey) return null;
  const pin = await getJson<LayoutDoc>(await synthetic[pinKey]!());
  const tags: LayoutDoc[] = [];
  for (const k of keys) if (/\/SYNTHETIC-\d+\.json$/.test(k)) tags.push(await getJson<LayoutDoc>(await synthetic[k]!()));
  return { pin, tags };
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
