// T15 history model. Pure: no three.js, no DOM.
//
// A History is an ordered list of steps (oldest first, the pin last) and, for
// each step, the height every building has at that step. Heights are looked up
// by path, so the same History can drive any scene layout (the shell's, the
// demo's) whose paths overlap with it.
//
// Two sources:
//   historyFromLayouts(pin, tags)  per-tag layout documents from T6 (one union packing).
//                                  Real ones don't exist yet; the demo and tests use
//                                  SYNTHETIC ones from pipeline/T15/synth_tags.py.
//   historyFromChurn(churn)        real data/churn.json only. Steps are the window's tags.
//                                  A file added in the window (first_tag set) is absent
//                                  before that tag; every other file keeps its pin height.
import type { ChurnOverlay, LayoutDoc } from "../shared/contracts";

export const PIN_STEP = "pin";

export interface Step {
  /** Tag name, or "pin" for the pinned commit. */
  id: string;
  /** Shown on the slider. */
  label: string;
  synthetic: boolean;
}

/** Footprint and height of a building that exists at some step but not in the scene. */
export interface GhostBox { path: string; x: number; z: number; w: number; d: number; height: number }

export interface History {
  readonly source: "layouts" | "churn";
  readonly synthetic: boolean;
  readonly steps: Step[];
  /** Heights of `paths` at step s; 0 where the file doesn't exist at s. NaN = no information (keep). */
  heightsFor(paths: readonly string[], baseHeights: ArrayLike<number>, s: number): Float32Array;
  /** Buildings present at step s whose path is not in `scenePaths` (deleted before the pin). */
  ghostsAt(scenePaths: ReadonlySet<string>, s: number): GhostBox[];
  /** One-line description for the legend. */
  describe(): string;
}

export class HistoryError extends Error {}

function unionOf(doc: LayoutDoc): string[] | null {
  const p = (doc.generated_by as { params?: { union_of?: unknown } }).params;
  return Array.isArray(p?.union_of) ? (p!.union_of as string[]) : null;
}

export function isSynthetic(doc: { generated_by: { provenance?: string; [k: string]: unknown } }): boolean {
  return doc.generated_by["synthetic"] === true || /^SYNTHETIC/i.test(doc.generated_by.provenance ?? "");
}

/**
 * Check that a pin layout and tag layouts were packed together (T6: "T15 should
 * refuse to mix layouts whose union_of differ"). Returns problems; [] = usable.
 */
export function checkUnion(pin: LayoutDoc, tags: LayoutDoc[]): string[] {
  const out: string[] = [];
  const u = unionOf(pin);
  if (!u) return ["pin layout has no generated_by.params.union_of (not a T6 union layout)"];
  if (pin.tag !== undefined) out.push(`pin layout has tag ${pin.tag}; expected none`);
  const key = JSON.stringify(u);
  for (const t of tags) {
    if (!t.tag) { out.push("a tag layout has no 'tag'"); continue; }
    const tu = unionOf(t);
    if (!tu || JSON.stringify(tu) !== key) out.push(`${t.tag}: union_of ${JSON.stringify(tu)} differs from the pin's ${key}`);
    if (!u.includes(t.tag)) out.push(`${t.tag}: not in the pin's union_of`);
    if (t.kernel.commit !== pin.kernel.commit) out.push(`${t.tag}: kernel.commit differs from the pin's`);
  }
  const names = tags.map((t) => t.tag);
  if (new Set(names).size !== names.length) out.push("duplicate tag layouts");
  return out;
}

/**
 * Order tag names oldest first. `known` is an ancestry-ordered tag list (churn
 * window.tags); names in it come first in that order, then the rest in their
 * union_of order (T6 keeps CLI order).
 */
export function orderTags(names: string[], known: readonly string[] = [], unionOrder: readonly string[] = []): string[] {
  const rank = (n: string): number => {
    const k = known.indexOf(n);
    if (k >= 0) return k;
    const u = unionOrder.indexOf(n);
    return known.length + (u >= 0 ? u : unionOrder.length);
  };
  return names.slice().sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0));
}

interface LayoutStep { step: Step; heights: Map<string, number>; boxes: Map<string, GhostBox> | null; doc: LayoutDoc | null }

export function historyFromLayouts(pin: LayoutDoc, tags: LayoutDoc[], knownOrder: readonly string[] = []): History {
  const problems = checkUnion(pin, tags);
  if (problems.length) throw new HistoryError("tag layouts can't be used: " + problems.join("; "));
  const byTag = new Map(tags.map((t) => [t.tag!, t]));
  const order = orderTags([...byTag.keys()], knownOrder, unionOf(pin) ?? []);
  const docs = [...order.map((n) => byTag.get(n)!), pin];
  const steps: LayoutStep[] = docs.map((doc) => {
    const heights = new Map<string, number>();
    for (const b of doc.buildings) heights.set(b.path, b.height);
    const synthetic = isSynthetic(doc);
    const id = doc.tag ?? PIN_STEP;
    const label = (id === PIN_STEP ? `pin ${doc.kernel.commit.slice(0, 12)}` : id) + (synthetic && id !== PIN_STEP ? " (synthetic)" : "");
    return { step: { id, label, synthetic }, heights, boxes: null, doc };
  });
  const synthetic = docs.some(isSynthetic);
  return {
    source: "layouts",
    synthetic,
    steps: steps.map((s) => s.step),
    heightsFor(paths, _base, s) {
      const h = steps[s]!.heights;
      const out = new Float32Array(paths.length);
      for (let i = 0; i < paths.length; i++) out[i] = h.get(paths[i]!) ?? 0;
      return out;
    },
    ghostsAt(scenePaths, s) {
      const st = steps[s]!;
      const out: GhostBox[] = [];
      for (const b of st.doc!.buildings) if (!scenePaths.has(b.path)) out.push({ path: b.path, x: b.x, z: b.z, w: b.w, d: b.d, height: b.height });
      return out;
    },
    describe: () => `${tags.length} tag layout${tags.length === 1 ? "" : "s"} + pin, one union packing${synthetic ? " (SYNTHETIC)" : ""}`,
  };
}

/* ---------------- churn ---------------- */

export type ChurnFile = ChurnOverlay["files"][number];

/**
 * When a file appeared, as far as churn.json can tell:
 * - "added":   first_tag is a window tag. Absent before it.
 * - "before":  existed before the window start. Certain when the file has no churn
 *              entry (every file added in the window has >= 1 commit), or when
 *              first_tag is null but last_tag is set (it was in some tagged tree).
 * - "unknown": first_tag and last_tag both null. T3 uses null for both "existed
 *              before the window" and "added after the last tag", and with no
 *              tagged change we can't tell which (T3 handoff, request to T0/contract).
 */
export type Origin = "added" | "before" | "unknown";

export function originOf(f: ChurnFile | undefined, tags: readonly string[]): Origin {
  if (!f) return "before";
  if (f.first_tag != null) return tags.includes(f.first_tag) ? "added" : "unknown";
  return f.last_tag != null ? "before" : "unknown";
}

export interface ChurnIndex {
  doc: ChurnOverlay;
  tags: string[];
  byPath: Map<string, ChurnFile>;
  maxCommits: number;
  counts: Record<Origin, number>;
}

export function indexChurn(doc: ChurnOverlay): ChurnIndex {
  if (doc.contract !== "overlay" || doc.overlay !== "churn") throw new HistoryError("not a churn overlay");
  if (Number(String(doc.schema_version).split(".")[0]) !== 1) throw new HistoryError(`churn schema_version ${doc.schema_version} not supported`);
  const tags = doc.window.tags ?? [];
  const byPath = new Map<string, ChurnFile>();
  let maxCommits = 0;
  const counts: Record<Origin, number> = { added: 0, before: 0, unknown: 0 };
  for (const f of doc.files) {
    byPath.set(f.path, f);
    maxCommits = Math.max(maxCommits, f.commits);
    counts[originOf(f, tags)]++;
  }
  return { doc, tags, byPath, maxCommits, counts };
}

/**
 * Step index at which a file first exists in a churn history whose steps are
 * [...tags, pin]. -1 = at every step. "unknown" files count as present at every
 * step (the more common reading: 32k files predate the window, a few hundred
 * at most were added after the last tag); the legend says so.
 */
export function birthStep(f: ChurnFile | undefined, tags: readonly string[]): number {
  if (!f || f.first_tag == null) return -1;
  const k = tags.indexOf(f.first_tag);
  return k; // -1 if the tag isn't in the window list (treated as present everywhere)
}

export function historyFromChurn(churn: ChurnIndex): History {
  const tags = churn.tags;
  const steps: Step[] = [...tags.map((t) => ({ id: t, label: t, synthetic: false })),
    { id: PIN_STEP, label: `pin ${churn.doc.kernel.commit.slice(0, 12)}`, synthetic: false }];
  return {
    source: "churn",
    synthetic: false,
    steps,
    heightsFor(paths, base, s) {
      const out = new Float32Array(paths.length);
      for (let i = 0; i < paths.length; i++) {
        const b = birthStep(churn.byPath.get(paths[i]!), tags);
        out[i] = b > s ? 0 : base[i]!;
      }
      return out;
    },
    ghostsAt: () => [],
    describe: () =>
      `churn ${churn.doc.window.from}..${churn.doc.window.to.slice(0, 12)}: files added in the window rise at their first tag; ` +
      `heights are the pin's (no per-tag layouts yet)`,
  };
}
