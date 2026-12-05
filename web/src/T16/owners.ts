// What each district signboard says. Pure: reads only T1's tree.json, so every
// section title and person name shown comes from MAINTAINERS at the pinned commit.
//
// A directory's owner is its most specific MAINTAINERS section (tree.dirs[].maintainers[0],
// matched as `dir/`, so the section covers the whole directory). Where no single
// section covers the directory (T1 reports THE REST for drivers, arch, include,
// kernel and ~390 others) the board is a summary instead: the sections that own
// the most files inside it, counting each file once under its most specific section.

import type { MaintainerSection, TreeDoc } from "../shared/contracts";

/** The catch-all MAINTAINERS section. Matched by title as T1 writes it. */
export const THE_REST = "THE REST";

export interface SectionCount {
  /** Index into tree.maintainers. */
  section: number;
  title: string;
  files: number;
}

export interface OwnerBoard {
  /** Directory path, as in tree.dirs and layout.districts. */
  path: string;
  /**
   * "section": one section covers the whole directory.
   * "summary": only THE REST (or nothing) covers it; see `top`.
   */
  kind: "section" | "summary";
  /** Index into tree.maintainers of the covering section (also THE REST's index for summaries, when present). */
  section: number | null;
  /** Section title, or for a summary the covering title (THE REST) or null. */
  title: string | null;
  status: string | null;
  /** Names of the section's M: people, in MAINTAINERS order. */
  people: string[];
  /** For summaries: sections owning the most files inside, most first. */
  top: SectionCount[];
  /** For summaries: how many distinct sections own files inside. */
  sectionsInside: number;
  /** For summaries: files inside whose only section is THE REST (or none). */
  unowned: number;
  /** Files inside (recursive), from tree.dirs. */
  files: number;
  /**
   * Same key = same owner. A child district with the key of an ancestor that
   * already has a board is not given its own board.
   */
  key: string;
}

export interface BoardText {
  /** Always shown: path and owner. */
  head: string[];
  /** Shown when the district is large on screen. */
  detail: string[];
}

export class OwnersIndex {
  readonly sections: readonly MaintainerSection[];
  private dirs = new Map<string, { files: number; maintainers?: number[] }>();
  private paths: string[];
  private fileOwner: Int32Array;
  private restIndex: number;
  private cache = new Map<string, OwnerBoard>();

  constructor(private tree: TreeDoc, private topN = 3) {
    this.sections = tree.maintainers ?? [];
    this.restIndex = this.sections.findIndex((s) => s.title === THE_REST);
    for (const d of tree.dirs) this.dirs.set(d.path, d);
    // Files sorted by path so a directory's files are one contiguous range.
    const files = tree.files.slice().sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    this.paths = files.map((f) => f.path);
    this.fileOwner = new Int32Array(files.length);
    files.forEach((f, i) => {
      const m = f.maintainers ?? [];
      // Most specific section that is not THE REST; -1 when THE REST is all there is.
      const own = m.find((k) => k !== this.restIndex);
      this.fileOwner[i] = own ?? -1;
    });
  }

  hasDir(path: string): boolean {
    return this.dirs.has(path);
  }

  /** The board for a directory, or null if the directory is not in tree.json. */
  board(path: string): OwnerBoard | null {
    const hit = this.cache.get(path);
    if (hit) return hit;
    const dir = this.dirs.get(path);
    if (!dir) return null;
    const first = dir.maintainers?.[0];
    const sec = first !== undefined ? this.sections[first] : undefined;
    let b: OwnerBoard;
    if (sec && first !== this.restIndex) {
      b = {
        path, kind: "section", section: first!, title: sec.title, status: sec.status ?? null,
        people: (sec.maintainers ?? []).map((p) => p.name),
        top: [], sectionsInside: 0, unowned: 0, files: dir.files, key: `s:${first}`,
      };
    } else {
      const { top, distinct, unowned } = this.topSections(path, this.topN);
      b = {
        path, kind: "summary", section: sec ? first! : null, title: sec ? sec.title : null,
        status: sec?.status ?? null, people: [],
        top, sectionsInside: distinct, unowned, files: dir.files, key: `d:${path}`,
      };
    }
    this.cache.set(path, b);
    return b;
  }

  /** Sections owning the most files under `path` (recursive), each file counted once. */
  topSections(path: string, n: number): { top: SectionCount[]; distinct: number; unowned: number } {
    const prefix = path + "/";
    let lo = lowerBound(this.paths, prefix);
    const counts = new Map<number, number>();
    let unowned = 0;
    for (; lo < this.paths.length && this.paths[lo]!.startsWith(prefix); lo++) {
      const k = this.fileOwner[lo]!;
      if (k < 0) unowned++;
      else counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const top = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, n)
      .map(([section, files]) => ({ section, title: this.sections[section]!.title, files }));
    return { top, distinct: counts.size, unowned };
  }
}

/** Lines of text for a board. Every name is copied from the board, which copied it from tree.json. */
export function boardText(b: OwnerBoard, maxPeople = 3): BoardText {
  if (b.kind === "section") {
    const head = [b.path, b.title!];
    const detail: string[] = [];
    if (b.people.length) {
      // "; " because some MAINTAINERS names contain ", "
      const shown = b.people.slice(0, maxPeople).join("; ");
      detail.push(`M: ${shown}${b.people.length > maxPeople ? ` +${b.people.length - maxPeople}` : ""}`);
    }
    if (b.status) detail.push(b.status);
    return { head, detail };
  }
  const why = b.title ? `${b.title}: no single section` : "no MAINTAINERS section";
  const head = [b.path, why];
  const detail = b.top.map((t) => `${fmt(t.files)}  ${t.title}`);
  const more = b.sectionsInside - b.top.length;
  if (more > 0) detail.push(`+${fmt(more)} more sections`);
  if (b.unowned > 0) detail.push(b.title ? `${fmt(b.unowned)} files only ${b.title}` : `${fmt(b.unowned)} files with no section`);
  if (!b.top.length && !b.unowned) detail.push("no files");
  return { head, detail };
}

export function fmt(n: number): string {
  return n.toLocaleString("en-US");
}

/** Cut a line to at most `max` characters with an ellipsis. */
export function clip(s: string, max: number): string {
  return s.length <= max ? s : s.slice(0, Math.max(1, max - 1)).replace(/[\s;,:+]+$/, "") + "\u2026";
}

function lowerBound(a: readonly string[], x: string): number {
  let lo = 0, hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid]! < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
