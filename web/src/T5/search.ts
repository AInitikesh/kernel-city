// Fuzzy search for the Ctrl+K palette. Pure functions, no DOM.

import type { DataIndex } from "./data";
import { basename } from "./data";
import type { Command, Selection } from "./types";

export type PaletteItem =
  | { kind: "file"; label: string; detail: string; sel: Selection }
  | { kind: "dir"; label: string; detail: string; sel: Selection }
  | { kind: "symbol"; label: string; detail: string; sel: Selection }
  | { kind: "command"; label: string; detail: string; command: Command };

/**
 * Score `query` against `text` as a subsequence match. Returns -1 for no match.
 * Higher is better. Bonuses: match at start, after a separator, contiguous runs,
 * and matches inside the last path segment (the basename).
 */
export function fuzzyScore(query: string, text: string): number {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (!q) return 0;
  const exact = t.indexOf(q);
  const baseStart = t.lastIndexOf("/") + 1;
  if (exact >= 0) {
    // Substring hits beat any scattered match.
    let s = 1000 - exact - (t.length - q.length) * 0.5;
    if (exact === baseStart) s += 300;
    else if (exact >= baseStart) s += 150;
    if (exact === 0 || isSep(t[exact - 1])) s += 100;
    if (t.length === q.length || t.slice(baseStart) === q) s += 400;
    return s;
  }
  let score = 0;
  let ti = 0;
  let run = 0;
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi];
    let found = -1;
    for (let j = ti; j < t.length; j++) {
      if (t[j] === c) {
        found = j;
        break;
      }
    }
    if (found < 0) return -1;
    run = found === ti && qi > 0 ? run + 1 : 0;
    score += 1 + run * 3;
    if (found === 0 || isSep(t[found - 1])) score += 5;
    if (found >= baseStart) score += 2;
    score -= Math.min(found - ti, 10) * 0.2;
    ti = found + 1;
  }
  return score - t.length * 0.05;
}

function isSep(c: string | undefined): boolean {
  return c === "/" || c === "_" || c === "-" || c === "." || c === " " || c === ":";
}

/** A symbol as the palette lists it (T17's names index has exactly these fields). */
export interface SymbolName {
  id: string;
  name: string;
  file: string;
  start_line: number;
}

/**
 * Build the searchable item list once per data load. `names` (T18: T17's index of
 * every symbol) replaces data.allSymbols(), which holds only loaded shards.
 */
export function buildItems(data: DataIndex, commands: readonly Command[], names?: readonly SymbolName[]): PaletteItem[] {
  const items: PaletteItem[] = [];
  for (const c of commands) {
    items.push({ kind: "command", label: c.title, detail: c.key ?? "", command: c });
  }
  for (const d of data.allDirs()) {
    items.push({ kind: "dir", label: d.path + "/", detail: `${d.files} files, ${d.lines} lines`, sel: { kind: "dir", path: d.path } });
  }
  for (const f of data.allFiles()) {
    items.push({ kind: "file", label: f.path, detail: `${f.lines} lines`, sel: { kind: "file", path: f.path } });
  }
  for (const s of names ?? data.allSymbols()) {
    items.push({
      kind: "symbol",
      label: s.name + "()",
      detail: `${s.file}:${s.start_line}`,
      sel: { kind: "symbol", id: s.id },
    });
  }
  return items;
}

/**
 * Query syntax:
 *   "filemap"     everything
 *   ">reset"      commands only
 *   "@vfs_read"   symbols only
 *   "/ext4"       files and dirs only (the slash is also matched literally)
 */
export function search(items: readonly PaletteItem[], query: string, limit = 50): PaletteItem[] {
  let q = query.trim();
  let only: PaletteItem["kind"][] | null = null;
  if (q.startsWith(">")) {
    only = ["command"];
    q = q.slice(1).trim();
  } else if (q.startsWith("@")) {
    only = ["symbol"];
    q = q.slice(1).trim();
  } else if (q.startsWith("/")) {
    only = ["file", "dir"];
    q = q.slice(1).trim();
  }
  if (!q) {
    // Empty query: commands first (or the filtered kind), in registration order.
    const pool = only ? items.filter((i) => only!.includes(i.kind)) : items.filter((i) => i.kind === "command");
    return pool.slice(0, limit);
  }
  const tokens = q.split(/\s+/);
  const scored: { item: PaletteItem; score: number }[] = [];
  for (const item of items) {
    if (only && !only.includes(item.kind)) continue;
    if (item.kind === "command" && item.command.enabled && !item.command.enabled()) continue;
    const key = item.kind === "symbol" ? item.label.slice(0, -2) : item.kind === "dir" ? item.label.slice(0, -1) : item.label;
    // Every whitespace-separated token must match. Symbols also match on their
    // file ("ext4 read" finds ext4_file_read_iter and fs/ext4/readpage.c).
    let score = 0;
    for (const tok of tokens) {
      let best = fuzzyScore(tok, key);
      if (item.kind === "symbol") best = Math.max(best, fuzzyScore(tok, item.detail) * 0.5);
      if (best < 0) {
        score = -1;
        break;
      }
      score += best;
    }
    if (score < 0) continue;
    if (item.kind === "symbol" || item.kind === "file") {
      // Prefer whole-name hits on symbols and file basenames.
      const name = item.kind === "symbol" ? key : basename(key);
      if (name.toLowerCase() === q.toLowerCase()) score += 500;
    }
    scored.push({ item, score });
  }
  scored.sort((a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label));
  return scored.slice(0, limit).map((s) => s.item);
}
