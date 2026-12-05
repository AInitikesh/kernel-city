// Loading T2's config overlay. The default is the committed
// data/overlay/config-arm64-defconfig.json (fixture-sized in git; `make overlay-T2`
// rebuilds the full one locally at the same path). T17 can swap the URL or loader.
import type { ConfigOverlay } from "../shared/contracts";
import { isConfigOverlay } from "./configIndex";

export async function loadConfigOverlay(url: string): Promise<ConfigOverlay> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const doc: unknown = await res.json();
  if (!isConfigOverlay(doc)) throw new Error(`${url}: not a config overlay (contract 'overlay' 1.x)`);
  return doc;
}
