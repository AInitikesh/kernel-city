// Trace overlays bundled with the app: data/overlay/trace-*.json, made by
// pipeline/T13/parse_trace.py (`make trace-T13`). Vite code-splits each one,
// so nothing loads until the Trace overlay is switched on.
import type { TraceOverlay } from "../shared/contracts";
import { isCompatible } from "../shared/contracts";

const bundled = import.meta.glob<{ default: unknown }>("../../../data/overlay/trace-*.json");

export interface TraceEntry {
  /** File name without directory, e.g. trace-synthetic-ext4-read.json. */
  file: string;
  load(): Promise<TraceOverlay>;
}

export function bundledTraces(): TraceEntry[] {
  return Object.entries(bundled)
    .map(([path, imp]) => ({ file: path.slice(path.lastIndexOf("/") + 1), load: async () => asTrace((await imp()).default) }))
    .sort((a, b) => a.file.localeCompare(b.file));
}

/** Check a parsed JSON value is a trace overlay this build understands. */
export function asTrace(doc: unknown): TraceOverlay {
  const d = doc as TraceOverlay;
  if (!d || typeof d !== "object" || !isCompatible(d, "overlay") || d.overlay !== "trace" || !Array.isArray(d.events)) {
    throw new Error("not a trace overlay (overlay.schema.json, overlay: \"trace\")");
  }
  if (typeof d.trace?.synthetic !== "boolean") throw new Error("trace.synthetic missing");
  return d;
}
