// View links: the URL hash holds the view, the selection and open pane/overlays,
// so any state can be shared or bookmarked. Pure, no DOM.
//
//   #view=city&file=mm/filemap.c
//   #view=graph&sym=fs/read_write.c:vfs_read&pane=source
//   #view=map&dir=fs/ext4&overlays=churn,owners

import type { Selection, ViewId } from "./types";

export interface ViewLink {
  view?: ViewId;
  selection: Selection;
  pane?: string | null;
  overlays?: string[];
}

const VIEWS: readonly ViewId[] = ["city", "map", "graph"];

export function formatLink(v: ViewLink): string {
  const p = new URLSearchParams();
  if (v.view) p.set("view", v.view);
  const s = v.selection;
  if (s?.kind === "file") p.set("file", s.path);
  else if (s?.kind === "dir") p.set("dir", s.path);
  else if (s?.kind === "symbol") p.set("sym", s.id);
  if (v.pane) p.set("pane", v.pane);
  if (v.overlays?.length) p.set("overlays", [...v.overlays].sort().join(","));
  // Keep "/" and ":" readable in links; URLSearchParams escapes them.
  return "#" + p.toString().replace(/%2F/gi, "/").replace(/%3A/gi, ":").replace(/%2C/gi, ",");
}

/**
 * Parse a hash. `exists` filters out paths/symbols that are not in the data,
 * so a stale or hand-edited link cannot make the shell display an invented name.
 */
export function parseLink(hash: string, exists: (kind: "file" | "dir" | "symbol", key: string) => boolean): ViewLink {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const out: ViewLink = { selection: null };
  const view = p.get("view");
  if (view && (VIEWS as readonly string[]).includes(view)) out.view = view as ViewId;
  const file = p.get("file");
  const dir = p.get("dir");
  const sym = p.get("sym");
  if (sym && exists("symbol", sym)) out.selection = { kind: "symbol", id: sym };
  else if (file && exists("file", file)) out.selection = { kind: "file", path: file };
  else if (dir && exists("dir", dir)) out.selection = { kind: "dir", path: dir };
  const pane = p.get("pane");
  if (pane) out.pane = pane;
  const ov = p.get("overlays");
  if (ov) out.overlays = ov.split(",").filter(Boolean);
  return out;
}
