// Fetch and sanity-check a layout document.
import { isCompatible, type LayoutDoc } from "../shared/contracts";

/** Throws if doc is not a compatible layout document. */
export function assertLayout(doc: unknown): asserts doc is LayoutDoc {
  const d = doc as Partial<LayoutDoc> | null;
  if (!d || typeof d !== "object" || !isCompatible(d as { contract?: unknown; schema_version?: unknown }, "layout")) {
    throw new Error("not a layout document with schema_version 1.x");
  }
  if (!Array.isArray(d.buildings) || !Array.isArray(d.districts) || !d.bounds) {
    throw new Error("layout document is missing buildings, districts or bounds");
  }
}

/**
 * Fetch a layout. In Vite, get a URL for a repo file with
 * `import url from "../../../fixtures/samples/layout.sample.json?url"`.
 */
export async function loadLayout(url: string): Promise<LayoutDoc> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const doc: unknown = await res.json();
  assertLayout(doc);
  return doc;
}
