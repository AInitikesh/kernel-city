// T15 churn colours. Pure: returns 0xRRGGBB numbers, no three.js.
import { birthStep, originOf, type ChurnIndex } from "./history";
import { mixInt, refInt } from "../design/scene";
import { theme } from "../design/theme";

export type ColorMode = "commits" | "age" | "none";
export const COLOR_MODES: { id: ColorMode; label: string }[] = [
  { id: "commits", label: "Commits in window" },
  { id: "age", label: "Added in window" },
  { id: "none", label: "No tint" },
];

/** Commit-count bin thresholds and labels. Log-spaced; real data: median 2, p90 8, p99 32. */
const BINS: [number, string][] = [[0, "0"], [1, "1"], [2, "2-3"], [4, "4-7"], [8, "8-15"], [16, "16-31"], [32, "32-63"], [64, "64+"]];

/** Commit-count bins: [min commits, colour, label]. Colours: ramps.churn of the T26 theme in effect. */
export function commitBins(): [number, number, string][] {
  const ramp = theme().ramps.churn;
  return BINS.map(([min, label], i) => [min, refInt(ramp[i]!), label]);
}

export function commitColor(commits: number): number {
  const ramp = theme().ramps.churn;
  let k = 0;
  for (let i = 0; i < BINS.length; i++) if (commits >= BINS[i]![0]) k = i;
  return refInt(ramp[k]!);
}

const age = () => theme().ramps.age;
export const AGE = {
  get before(): number { return refInt(age().before); },
  get unknown(): number { return refInt(age().unknown); },
  /** Files added exactly at the slider's tag (white on dark, ink on light). */
  get newHere(): number { return refInt(age().newHere); },
};

/** Ramp for files added at tag k of n (oldest to newest, T26 ramps.age). */
export function ageColor(k: number, n: number): number {
  const t = n <= 1 ? 1 : Math.min(1, Math.max(0, k / (n - 1)));
  return mixInt(refInt(age().rampFrom), refInt(age().rampTo), t);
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
  if (o === "before") return AGE.before;
  if (o === "unknown") return AGE.unknown;
  if (stepTag !== null && f!.first_tag === stepTag) return AGE.newHere;
  return ageColor(birthStep(f, churn.tags), churn.tags.length);
}

export function hex(c: number): string {
  return "#" + c.toString(16).padStart(6, "0");
}

/** Legend rows for a mode: [colour, label]. */
export function legendRows(mode: ColorMode, churn: ChurnIndex | null): [number, string][] {
  if (mode === "commits") return commitBins().map(([, c, l]) => [c, l + (l === "1" ? " commit" : " commits")]);
  if (mode === "age" && churn) {
    const n = churn.tags.length;
    const rows: [number, string][] = [[AGE.before, `before ${churn.doc.window.from} (${churn.counts.before.toLocaleString()} with churn entry)`]];
    if (n) {
      rows.push([ageColor(0, n), `added at ${churn.tags[0]}`]);
      if (n > 1) rows.push([ageColor(n - 1, n), `added at ${churn.tags[n - 1]}`]);
    }
    rows.push([AGE.newHere, "added at the slider's tag"]);
    rows.push([AGE.unknown, `unknown: before ${churn.doc.window.from} or after ${churn.tags[n - 1] ?? "last tag"} (${churn.counts.unknown})`]);
    return rows;
  }
  return [];
}
