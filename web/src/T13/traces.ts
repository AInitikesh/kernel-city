// Trace overlays for the picker.
//  - Bundled with the app: data/overlay/trace-*.json, made by pipeline/T13/parse_trace.py
//    (`make trace-T13`) or T20's cut. Vite code-splits each one.
//  - In T17's pack (T25): T20's captured boot traces, data/trace-*.json, packed as
//    overlay parts. Listed from the pack's core, fetched only when picked.
// Nothing loads until the Trace overlay is switched on.
import type { TraceOverlay } from "../shared/contracts";
import { isCompatible } from "../shared/contracts";

const bundled = import.meta.glob<{ default: unknown }>("../../../data/overlay/trace-*.json");

export interface TraceEntry {
  /** Unique key: file name without directory (trace-synthetic-ext4-read.json), or pack:<overlay name>. */
  file: string;
  /** What the picker shows; the file name if absent. */
  label?: string;
  /** True if known to be synthetic before loading. */
  synthetic?: boolean;
  load(): Promise<TraceOverlay>;
}

export function bundledTraces(): TraceEntry[] {
  return Object.entries(bundled)
    .map(([path, imp]) => {
      const file = path.slice(path.lastIndexOf("/") + 1);
      return { file, label: bundledLabel(file), synthetic: file.includes("synthetic") || undefined,
        load: async () => asTrace((await imp()).default) };
    })
    .sort((a, b) => a.file.localeCompare(b.file));
}

/** "synthetic-ext4-read (SYNTHETIC sample)", "boot-qemu-virt-cut (real, fixture-clean cut)". */
export function bundledLabel(file: string): string {
  const base = file.replace(/^trace-/, "").replace(/\.json$/, "");
  if (file.includes("synthetic")) return `${base} (SYNTHETIC sample)`;
  if (base.endsWith("-cut")) return `${base} (real, fixture-clean cut)`;
  return base;
}

/** What T17's pack says about one of its trace overlays (Pack.traceOverlays()). */
export interface PackTrace {
  name: string;
  bytes: number;
  info: { name: string; synthetic: boolean; events: number; machine?: string; selection?: string; root?: string };
}

/** The part of T17's Pack the trace picker uses. */
export interface TracePack {
  traceOverlays(): Promise<PackTrace[]>;
  overlay(name: string): Promise<unknown>;
}

/**
 * Picker label for a packed trace, from the core's description only:
 *   "QEMU virt boot (real), 115,275 events"
 *   "QEMU virt boot (real): pl011_init subtree, 794 events"
 */
export function packTraceLabel(t: PackTrace): string {
  const i = t.info;
  const m = /-M\s+(\S+)/.exec(i.machine ?? "");
  const what = m ? `QEMU ${m[1]} boot` : i.name;
  const real = i.synthetic ? "SYNTHETIC" : "real";
  const sub = i.selection === "focus" && i.root ? `: ${i.root} subtree` : "";
  return `${what} (${real})${sub}, ${i.events.toLocaleString("en-US")} events`;
}

/** Entries for the pack's trace overlays: overviews first, then focus subtrees by name. */
export async function packTraces(pack: TracePack): Promise<TraceEntry[]> {
  const list = await pack.traceOverlays();
  const rank = (t: PackTrace) => (t.info.selection === "focus" ? 1 : 0);
  return [...list]
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
    .map((t) => ({
      file: `pack:${t.name}`,
      label: packTraceLabel(t),
      synthetic: t.info.synthetic,
      load: async () => asTrace(await pack.overlay(t.name)),
    }));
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
