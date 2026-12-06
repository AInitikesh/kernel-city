// Inspector: a pure model (what to show for a selection) and a small DOM renderer.
// The model is built only from DataIndex lookups, so every path, symbol and
// maintainer it contains exists in the loaded tree/symbols/calls documents.

import type { DataIndex } from "./data";
import { basename, parentPath } from "./data";
import type { Selection } from "./types";

export interface InspectorRow {
  label: string;
  value: string;
  link?: Selection;
}

export interface InspectorItem {
  text: string;
  detail?: string;
  link?: Selection;
  /** Small badge, e.g. "exported", "unconfirmed". */
  tag?: string;
}

export interface InspectorSection {
  title: string;
  rows?: InspectorRow[];
  items?: InspectorItem[];
  /** Number of items left out because of the cap. */
  more?: number;
  empty?: string;
}

export interface InspectorModel {
  kind: "file" | "dir" | "symbol" | "none" | "missing";
  title: string;
  subtitle?: string;
  sections: InspectorSection[];
}

const CAP = 40;

export function inspectorModel(sel: Selection, data: DataIndex): InspectorModel {
  if (!sel) return noneModel(data);
  if (sel.kind === "file") return fileModel(sel.path, data);
  if (sel.kind === "dir") return dirModel(sel.path, data);
  return symbolModel(sel.id, data);
}

function noneModel(data: DataIndex): InspectorModel {
  const top = data.allDirs().filter((d) => parentPath(d.path) === null);
  return {
    kind: "none",
    title: "Nothing selected",
    subtitle: "Click a building, or press Ctrl+K to search.",
    sections: [
      {
        title: "Top-level districts",
        items: top.map((d) => ({ text: d.path + "/", detail: `${d.files} files`, link: { kind: "dir", path: d.path } })),
      },
    ],
  };
}

function missing(what: string): InspectorModel {
  return { kind: "missing", title: "Not in the data", subtitle: what, sections: [] };
}

function fileModel(path: string, data: DataIndex): InspectorModel {
  const f = data.file(path);
  if (!f) return missing(path);
  const facts: InspectorRow[] = [
    { label: "Directory", value: f.dir + "/", link: { kind: "dir", path: f.dir } },
    { label: "Lines", value: f.lines.toLocaleString("en-US") },
    { label: "Bytes", value: f.bytes.toLocaleString("en-US") },
    { label: "Language", value: f.language },
  ];
  const sections: InspectorSection[] = [{ title: "File", rows: facts }];

  if (f.kbuild) {
    const rows: InspectorRow[] = [];
    if (f.kbuild.object) rows.push({ label: "Object", value: f.kbuild.object });
    if (f.kbuild.condition) rows.push({ label: "Condition", value: f.kbuild.condition });
    if (f.kbuild.makefile) {
      const mk = f.kbuild.makefile;
      rows.push({ label: "Makefile", value: mk, link: data.file(mk) ? { kind: "file", path: mk } : undefined });
    }
    if (rows.length) sections.push({ title: "Kbuild", rows });
  }

  sections.push(maintainersSection(path, data));

  const fns = data.symbolsInFile(path);
  if (data.symbolsDoc) {
    const st = data.fileCallStats(path);
    sections.push({
      title: `Functions (${fns.length})`,
      rows: fns.length
        ? [
            { label: "Exported", value: String(st.exported) },
            { label: "Calls out", value: String(st.callsOut) },
            { label: "Called from other files", value: String(st.callsIn) },
          ]
        : undefined,
      items: fns.slice(0, CAP).map((s) => ({
        text: s.name + "()",
        detail: `${s.start_line}-${s.end_line}`,
        link: { kind: "symbol", id: s.id },
        tag: s.exported ? "exported" : undefined,
      })),
      more: Math.max(0, fns.length - CAP),
      empty: "No functions in the symbol data for this file.",
    });
  }
  return { kind: "file", title: basename(path), subtitle: path, sections };
}

function dirModel(path: string, data: DataIndex): InspectorModel {
  const d = data.dir(path);
  if (!d) return missing(path + "/");
  const parent = parentPath(path);
  const rows: InspectorRow[] = [
    { label: "Files", value: d.files.toLocaleString("en-US") },
    { label: "Lines", value: d.lines.toLocaleString("en-US") },
  ];
  if (parent !== null && data.dir(parent)) rows.unshift({ label: "Parent", value: parent + "/", link: { kind: "dir", path: parent } });
  const sections: InspectorSection[] = [{ title: "District", rows }];
  const subs = data.subdirs(path);
  if (subs.length) {
    sections.push({
      title: `Subdirectories (${subs.length})`,
      items: subs.map((s) => ({ text: basename(s) + "/", detail: `${data.dir(s)?.files ?? 0} files`, link: { kind: "dir", path: s } })),
    });
  }
  sections.push(maintainersSection(path, data));
  const files = data
    .filesIn(path)
    .map((p) => data.file(p)!)
    .sort((a, b) => b.lines - a.lines);
  sections.push({
    title: `Largest files (${files.length} here)`,
    items: files.slice(0, 15).map((f) => ({ text: basename(f.path), detail: `${f.lines} lines`, link: { kind: "file", path: f.path } })),
    more: Math.max(0, files.length - 15),
  });
  return { kind: "dir", title: path + "/", subtitle: "district", sections };
}

function symbolModel(id: string, data: DataIndex): InspectorModel {
  const s = data.symbol(id);
  if (!s) return missing(id);
  const rows: InspectorRow[] = [
    { label: "File", value: s.file, link: { kind: "file", path: s.file } },
    { label: "Lines", value: `${s.start_line}-${s.end_line} (${s.end_line - s.start_line + 1})` },
    { label: "Linkage", value: [s.static ? "static" : "global", s.inline ? "inline" : ""].filter(Boolean).join(", ") },
    { label: "Exported", value: s.exported ?? "no" },
  ];
  if (s.kernel_doc !== undefined) rows.push({ label: "kernel-doc", value: s.kernel_doc ? "yes" : "no" });
  const asm = s.language === "asm";
  if (s.language) rows.push({ label: "Language", value: asm ? "assembly" : "C" });
  const sections: InspectorSection[] = [{ title: asm ? "Assembly" : "Function", rows }];

  const callers = data.callers(id);
  sections.push({
    title: `Callers (${callers.length})`,
    items: callers.slice(0, CAP).map((e) => {
      const c = data.symbol(e.caller);
      return {
        text: (c?.name ?? e.caller) + (c?.language === "asm" ? "" : "()"),
        detail: `${e.file}:${e.line}`,
        link: c ? ({ kind: "symbol", id: c.id } as Selection) : undefined,
        tag: edgeTag(e.kind, e.confidence, e.source, e.confirmed_by),
      };
    }),
    more: Math.max(0, callers.length - CAP),
    empty: data.callsDoc ? "No callers in the call data." : "No call data loaded.",
  });
  const callees = data.callees(id);
  sections.push({
    title: `Calls (${callees.length})`,
    items: callees.slice(0, CAP).map((e) => {
      const c = e.callee ? data.symbol(e.callee) : undefined;
      return {
        text: e.callee_name + (c?.language === "asm" ? "" : "()"),
        detail: e.via ? `via .${e.via.field}${e.via.table ? " of " + e.via.table : ""}` : `line ${e.line}`,
        link: c ? ({ kind: "symbol", id: c.id } as Selection) : undefined,
        tag: edgeTag(e.kind, e.confidence, e.source, e.confirmed_by),
      };
    }),
    more: Math.max(0, callees.length - CAP),
    empty: data.callsDoc ? "No calls in the call data." : "No call data loaded.",
  });
  return { kind: "symbol", title: s.name + (asm ? "" : "()"), subtitle: s.signature ?? s.id, sections };
}

function edgeTag(kind: string, confidence: string, source?: string, confirmedBy?: string): string | undefined {
  if (kind === "indirect") {
    if (confidence === "unconfirmed") return "indirect, unconfirmed";
    // T25: confirmed by a captured trace (confirmed_by "trace:<name>")
    if (confirmedBy?.startsWith("trace:")) return `indirect, confirmed by ${confirmedBy}`;
    return "indirect";
  }
  // T23: a branch read from the disassembled vmlinux (assembly callers)
  if (source === "objdump") return "from vmlinux";
  return undefined;
}

function maintainersSection(path: string, data: DataIndex): InspectorSection {
  const secs = data.maintainers(path);
  return {
    title: `Maintainers (${secs.length} sections)`,
    items: secs.slice(0, 8).map((m) => ({
      text: m.title,
      detail: [m.status, (m.maintainers ?? []).map((p) => p.name).join(", ")].filter(Boolean).join(" | "),
    })),
    more: Math.max(0, secs.length - 8),
    empty: "No MAINTAINERS section matches.",
  };
}

/** All selections an inspector model links to (used by tests to check existence). */
export function modelLinks(m: InspectorModel): Selection[] {
  const out: Selection[] = [];
  for (const s of m.sections) {
    for (const r of s.rows ?? []) if (r.link) out.push(r.link);
    for (const i of s.items ?? []) if (i.link) out.push(i.link);
  }
  return out;
}

/* ---------- DOM ---------- */

export function renderInspector(el: HTMLElement, m: InspectorModel, onLink: (sel: Selection) => void): void {
  el.replaceChildren();
  const head = h("header", "kc-insp-head");
  head.append(h("h2", "kc-insp-title", m.title));
  if (m.subtitle) head.append(h("div", "kc-insp-sub", m.subtitle));
  el.append(head);
  for (const s of m.sections) {
    const sec = h("section", "kc-insp-sec");
    sec.append(h("h3", "", s.title));
    if (s.rows?.length) {
      const dl = h("dl", "kc-insp-rows");
      for (const r of s.rows) {
        dl.append(h("dt", "", r.label));
        const dd = h("dd", "");
        dd.append(r.link ? linkEl(r.value, r.link, onLink) : document.createTextNode(r.value));
        dl.append(dd);
      }
      sec.append(dl);
    }
    if (s.items?.length) {
      const ul = h("ul", "kc-insp-items");
      for (const it of s.items) {
        const li = h("li", "");
        li.append(it.link ? linkEl(it.text, it.link, onLink) : h("span", "kc-insp-text", it.text));
        if (it.tag) li.append(h("span", "kc-tag", it.tag));
        if (it.detail) li.append(h("span", "kc-insp-detail", it.detail));
        ul.append(li);
      }
      sec.append(ul);
    } else if (!s.rows?.length && s.empty) {
      sec.append(h("p", "kc-insp-empty", s.empty));
    }
    if (s.more) sec.append(h("p", "kc-insp-empty", `and ${s.more} more`));
    el.append(sec);
  }
}

function linkEl(text: string, sel: Selection, onLink: (sel: Selection) => void): HTMLElement {
  const a = h("a", "kc-link", text) as HTMLAnchorElement;
  a.href = "#";
  a.addEventListener("click", (e) => {
    e.preventDefault();
    onLink(sel);
  });
  return a;
}

export function h(tag: string, cls: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
