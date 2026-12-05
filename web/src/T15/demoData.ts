// Demo-only loaders for make demo-T15 (moved out of data.ts by T18, so the app
// build doesn't copy data/layout.json or the SYNTHETIC layouts).
import type { LayoutDoc } from "../shared/contracts";
import { getJson } from "./data";

const dataPin = import.meta.glob<string>("../../../data/layout.json", { query: "?url", import: "default" });
const synthetic = import.meta.glob<string>("./generated/*.json", { query: "?url", import: "default" });

async function first(glob: Record<string, () => Promise<string>>): Promise<string | null> {
  const k = Object.keys(glob)[0];
  return k ? glob[k]!() : null;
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
