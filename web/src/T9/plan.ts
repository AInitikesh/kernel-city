// What the source pane should show for a selection. Pure, so it is tested
// without a DOM; pane.ts only renders the plan.

import type { KSymbol, TreeFile } from "../shared/contracts";

export interface PlanData {
  file(path: string): TreeFile | undefined;
  symbol(id: string): KSymbol | undefined;
  dirExists(path: string): boolean;
}

export type ShowPlan =
  | { kind: "empty"; message: string }
  | { kind: "dir"; path: string; message: string }
  | { kind: "unknown"; message: string }
  | {
      kind: "source";
      path: string;
      file: TreeFile;
      symbol?: KSymbol;
      /** Line to bring into view (1-based). */
      line: number;
      /** Lines to tint, inclusive. */
      range?: [number, number];
    };

/**
 * `jump` is a pending in-pane navigation (e.g. the user clicked a caller and
 * wants its call site, not the top of the caller).
 */
export function planShow(sel: { kind: string; path?: string; id?: string } | null, data: PlanData, jump?: { path: string; line: number } | null): ShowPlan {
  if (!sel) return { kind: "empty", message: "Select a file or function to read its source." };
  if (sel.kind === "dir") {
    if (!sel.path || !data.dirExists(sel.path)) return { kind: "unknown", message: "Not in the data." };
    return { kind: "dir", path: sel.path, message: `${sel.path}/ is a directory. Pick a file or function in it.` };
  }
  if (sel.kind === "file") {
    const f = sel.path ? data.file(sel.path) : undefined;
    if (!f) return { kind: "unknown", message: "Not in the data." };
    const line = jump && jump.path === f.path ? clamp(jump.line, 1, Math.max(1, f.lines)) : 1;
    return { kind: "source", path: f.path, file: f, line };
  }
  if (sel.kind === "symbol") {
    const s = sel.id ? data.symbol(sel.id) : undefined;
    const f = s ? data.file(s.file) : undefined;
    if (!s || !f) return { kind: "unknown", message: "Not in the data." };
    let line = s.start_line;
    if (jump && jump.path === s.file && jump.line >= s.start_line && jump.line <= s.end_line) line = jump.line;
    return { kind: "source", path: f.path, file: f, symbol: s, line, range: [s.start_line, s.end_line] };
  }
  return { kind: "unknown", message: "Not in the data." };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/** First row to render so `line` sits about a fifth of the way down the viewport. */
export function scrollTopFor(line: number, lineHeight: number, viewport: number): number {
  return Math.max(0, (line - 1) * lineHeight - Math.round(viewport / 5));
}

/** Rows [first, last] (0-based, inclusive) to render for a scroll position, with overscan. */
export function visibleRows(scrollTop: number, viewport: number, lineHeight: number, total: number, overscan = 40): [number, number] {
  if (total <= 0) return [0, -1];
  const first = Math.max(0, Math.floor(scrollTop / lineHeight) - overscan);
  const last = Math.min(total - 1, Math.ceil((scrollTop + viewport) / lineHeight) + overscan);
  return [first, last];
}

/** Display width of a line in columns with 8-wide tabs (kernel style). */
export function displayWidth(line: string, tab = 8): number {
  let col = 0;
  for (const ch of line) col = ch === "\t" ? col + tab - (col % tab) : col + 1;
  return col;
}
