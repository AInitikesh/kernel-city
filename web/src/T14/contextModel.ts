// Pure: context overlay document -> per-file summary and building colour.
// Nothing here touches three.js or the DOM.
import { refInt } from "../design/scene";
import { theme } from "../design/theme";
import type { ContextOverlay, SymbolId } from "../shared/contracts";

export type Ctx = "may_sleep" | "atomic" | "mixed" | "unknown";
export type ContextEntry = ContextOverlay["symbols"][number];

export interface FileContext {
  path: string;
  may_sleep: number;
  atomic: number;
  mixed: number;
  /** Functions with locks but no context evidence. */
  unknown: number;
  /** Functions that take at least one lock (any context). */
  locking: number;
  /** Lock acquisitions in the file. */
  locks: number;
}

/** Colours (hex) from the T26 tokens (ramps.context) of the theme in effect. */
export const COLORS = {
  get may_sleep(): number { return refInt(theme().ramps.context.may_sleep); }, // blue: can block
  get atomic(): number { return refInt(theme().ramps.context.atomic); },       // red-orange: must not block
  get mixed(): number { return refInt(theme().ramps.context.mixed); },         // magenta: both
  get locks(): number { return refInt(theme().ramps.context.locks); },         // amber: takes locks, no context evidence
  get none(): number { return refInt(theme().ramps.context.none); },           // dim: no entries in the overlay
};

export const LABELS: Record<Ctx, string> = {
  may_sleep: "may sleep",
  atomic: "atomic (called under a spinlock, RCU, irq/preempt off)",
  mixed: "mixed (sleeps, and called under a spinlock)",
  unknown: "takes locks, no context evidence",
};

/** File path of a symbol id (`<path>:<name>[@line]`). */
export function fileOf(id: SymbolId): string {
  const i = id.lastIndexOf(":");
  return i < 0 ? id : id.slice(0, i);
}

export class ContextIndex {
  readonly byId = new Map<SymbolId, ContextEntry>();
  readonly byFile = new Map<string, FileContext>();
  readonly totals: Record<Ctx, number> = { may_sleep: 0, atomic: 0, mixed: 0, unknown: 0 };
  /** Entries dropped because their id is not in the loaded symbols. */
  dropped = 0;

  /**
   * known: optional filter (e.g. id => data.symbol(id) !== undefined), so the
   * overlay never shows a function the loaded data doesn't have (DoD 3).
   */
  constructor(readonly doc: ContextOverlay, known?: (id: SymbolId) => boolean) {
    for (const e of doc.symbols) {
      if (known && !known(e.id)) { this.dropped++; continue; }
      const evidence = known ? e.evidence.filter((ev) => !ev.via || known(ev.via)) : e.evidence;
      const entry = evidence === e.evidence ? e : { ...e, evidence };
      this.byId.set(e.id, entry);
      this.totals[e.context]++;
      const path = fileOf(e.id);
      let f = this.byFile.get(path);
      if (!f) this.byFile.set(path, (f = { path, may_sleep: 0, atomic: 0, mixed: 0, unknown: 0, locking: 0, locks: 0 }));
      f[e.context]++;
      if (e.locks?.length) { f.locking++; f.locks += e.locks.length; }
    }
  }

  file(path: string): FileContext | undefined {
    return this.byFile.get(path);
  }

  symbol(id: SymbolId): ContextEntry | undefined {
    return this.byId.get(id);
  }
}

function lerp(a: number, b: number, t: number): number {
  const ch = (c: number, s: number) => (c >> s) & 0xff;
  const mix = (s: number) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t);
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
}

/** Dominant class of a file: mixed wins; else the larger of may_sleep/atomic; else locks. */
export function fileClass(f: FileContext): "may_sleep" | "atomic" | "mixed" | "locks" {
  if (f.mixed > 0) return "mixed";
  if (f.may_sleep === 0 && f.atomic === 0) return "locks";
  return f.may_sleep >= f.atomic ? "may_sleep" : "atomic";
}

/**
 * Building colour for a file. Hue = dominant class (may_sleep and atomic both
 * present blend toward each other by share); strength = share of the file's
 * functions with any entry (functions = total functions in the file, if known).
 */
export function fileColor(f: FileContext | undefined, functions?: number): number {
  if (!f) return COLORS.none;
  const classified = f.may_sleep + f.atomic + f.mixed + f.unknown;
  let hue: number;
  const cls = fileClass(f);
  if (cls === "mixed") hue = COLORS.mixed;
  else if (cls === "locks") hue = COLORS.locks;
  else {
    const s = f.may_sleep + f.atomic;
    hue = lerp(COLORS.may_sleep, COLORS.atomic, f.atomic / s);
  }
  const share = functions && functions > 0 ? Math.min(1, classified / functions) : 1;
  return lerp(COLORS.none, hue, 0.45 + 0.55 * share);
}
