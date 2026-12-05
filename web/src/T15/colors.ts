// T15 churn colours. Pure: returns 0xRRGGBB numbers, no three.js.
import { birthStep, originOf, type ChurnIndex } from "./history";

export type ColorMode = "commits" | "age" | "none";
export const COLOR_MODES: { id: ColorMode; label: string }[] = [
  { id: "commits", label: "Commits in window" },
  { id: "age", label: "Added in window" },
  { id: "none", label: "No tint" },
];

/** Commit-count bins: [min commits, colour, label]. Log-spaced; real data: median 2, p90 8, p99 32. */
export const COMMIT_BINS: [number, number, string][] = [
  [0, 0x2a3140, "0"],
  [1, 0x31446b, "1"],
  [2, 0x2f6390, "2-3"],
  [4, 0x20868f, "4-7"],
  [8, 0x3aa66a, "8-15"],
  [16, 0x9cc13c, "16-31"],
  [32, 0xf0c929, "32-63"],
  [64, 0xff6b3d, "64+"],
];

export function commitColor(commits: number): number {
  let c = COMMIT_BINS[0]![1];
  for (const [min, col] of COMMIT_BINS) if (commits >= min) c = col;
  return c;
}

export const AGE_BEFORE = 0x5b6573;
export const AGE_UNKNOWN = 0xc04fc0;
export const AGE_NEW_HERE = 0xffffff;
const AGE_OLD = [0x2e, 0x8b, 0xc0];
const AGE_RECENT = [0xff, 0x9f, 0x40];

/** Ramp for files added at tag k of n (oldest cyan-blue to newest orange). */
export function ageColor(k: number, n: number): number {
  const t = n <= 1 ? 1 : Math.min(1, Math.max(0, k / (n - 1)));
  const ch = (i: number) => Math.round(AGE_OLD[i]! + (AGE_RECENT[i]! - AGE_OLD[i]!) * t);
  return (ch(0) << 16) | (ch(1) << 8) | ch(2);
}

/**
 * Colour of one file. `stepTag` is the tag the slider is on (or null at the pin):
 * in age mode, files added exactly at that tag are drawn white.
 */
export function fileColor(mode: ColorMode, path: string, churn: ChurnIndex, stepTag: string | null): number | null {
  if (mode === "none") return null;
  const f = churn.byPath.get(path);
  if (mode === "commits") return commitColor(f?.commits ?? 0); // absent from churn.json = 0 commits (T3)
  const o = originOf(f, churn.tags);
  if (o === "before") return AGE_BEFORE;
  if (o === "unknown") return AGE_UNKNOWN;
  if (stepTag !== null && f!.first_tag === stepTag) return AGE_NEW_HERE;
  return ageColor(birthStep(f, churn.tags), churn.tags.length);
}

export function hex(c: number): string {
  return "#" + c.toString(16).padStart(6, "0");
}

/** Legend rows for a mode: [colour, label]. */
export function legendRows(mode: ColorMode, churn: ChurnIndex | null): [number, string][] {
  if (mode === "commits") return COMMIT_BINS.map(([, c, l]) => [c, l + (l === "1" ? " commit" : " commits")]);
  if (mode === "age" && churn) {
    const n = churn.tags.length;
    const rows: [number, string][] = [[AGE_BEFORE, `before ${churn.doc.window.from} (${churn.counts.before.toLocaleString()} with churn entry)`]];
    if (n) {
      rows.push([ageColor(0, n), `added at ${churn.tags[0]}`]);
      if (n > 1) rows.push([ageColor(n - 1, n), `added at ${churn.tags[n - 1]}`]);
    }
    rows.push([AGE_NEW_HERE, "added at the slider's tag"]);
    rows.push([AGE_UNKNOWN, `unknown: before ${churn.doc.window.from} or after ${churn.tags[n - 1] ?? "last tag"} (${churn.counts.unknown})`]);
    return rows;
  }
  return [];
}
