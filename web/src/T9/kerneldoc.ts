// Kernel-doc extraction: the "/** name - summary ... */" comment that sits right
// above a function definition (Documentation/doc-guide/kernel-doc.rst). The text
// comes only from the source file at the pin; nothing is filled in.

export interface KernelDocParam {
  name: string;
  desc: string;
}

export interface KernelDocSection {
  title: string; // "Return", "Context", "Note", ...
  body: string;
}

export interface KernelDoc {
  /** Name on the first line, without "()" (may differ from the function if the doc is stale). */
  name: string;
  summary: string;
  params: KernelDocParam[];
  /** Free text between the parameters and the first named section. */
  description: string;
  sections: KernelDocSection[];
  /** 1-based line numbers of the "/**" and the closing "*\/". */
  startLine: number;
  endLine: number;
}

const SECTION_RE = /^(Returns?|Return value|Context|Notes?|Locking|Example|Description|Warning|Caller|Callers?|Remarks?|Lock(?:ing)?)\s*:\s*(.*)$/i;

/**
 * Find and parse the kernel-doc comment for a function that starts on `startLine`
 * (1-based). Blank lines and attribute-only lines between the comment and the
 * definition are not allowed by kernel-doc, so the comment must end on the line
 * directly above (or above any leading `__attribute__`/macro lines that are part
 * of the definition, which callers handle by passing the first definition line).
 */
export function findKernelDoc(lines: readonly string[], startLine: number): KernelDoc | null {
  let end = startLine - 2; // 0-based index of the line above the definition
  while (end >= 0 && lines[end]!.trim() === "") end--;
  if (end < 0 || end < startLine - 3) return null; // at most one blank line tolerated
  if (!lines[end]!.trim().endsWith("*/")) return null;
  let start = end;
  while (start >= 0 && !/^\s*\/\*\*(\s|$)/.test(lines[start]!)) {
    if (start < end && lines[start]!.includes("*/")) return null; // ran into another comment
    if (end - start > 400) return null;
    start--;
  }
  if (start < 0) return null;
  return parseKernelDoc(lines.slice(start, end + 1), start + 1);
}

/** Parse the lines of one "/** ... *\/" block. `firstLine` is its 1-based line number. */
export function parseKernelDoc(block: readonly string[], firstLine: number): KernelDoc | null {
  // Strip the comment markers: "/**", " * ", " */".
  const body: string[] = block.map((l, i) => {
    let s = l;
    if (i === 0) s = s.replace(/^\s*\/\*\*/, "");
    if (i === block.length - 1) s = s.replace(/\*\/\s*$/, "");
    s = s.replace(/^\s*\*(?!\/) ?/, "");
    return s.replace(/\s+$/, "");
  });
  while (body.length && body[0]!.trim() === "") body.shift();
  while (body.length && body[body.length - 1]!.trim() === "") body.pop();
  if (!body.length) return null;

  const head = /^\s*(?:(?:struct|union|enum|typedef)\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(\s*\))?\s*(?:-+|:)\s*(.*)$/.exec(body[0]!);
  if (!head) return null;
  const doc: KernelDoc = {
    name: head[1]!,
    summary: head[2]!.trim(),
    params: [],
    description: "",
    sections: [],
    startLine: firstLine,
    endLine: firstLine + block.length - 1,
  };

  type Mode = { k: "summary" } | { k: "param"; p: KernelDocParam } | { k: "desc" } | { k: "sec"; s: KernelDocSection };
  let mode: Mode = { k: "summary" };
  const desc: string[] = [];
  for (const raw of body.slice(1)) {
    const line = raw.replace(/\t/g, " ");
    const param = /^\s*@([A-Za-z_][A-Za-z0-9_.]*|\.\.\.)\s*:\s*(.*)$/.exec(line);
    const sec = SECTION_RE.exec(line.trim());
    if (param && mode.k !== "sec" && mode.k !== "desc") {
      const p = { name: param[1]!, desc: param[2]!.trim() };
      doc.params.push(p);
      mode = { k: "param", p };
    } else if (sec) {
      const title = normaliseSection(sec[1]!);
      const s = { title, body: sec[2]!.trim() };
      if (title === "Description") {
        if (s.body) desc.push(s.body);
        mode = { k: "desc" };
      } else {
        doc.sections.push(s);
        mode = { k: "sec", s };
      }
    } else if (line.trim() === "") {
      if (mode.k === "summary" || mode.k === "param") mode = { k: "desc" };
      else if (mode.k === "desc") desc.push("");
      else mode.s.body += "\n";
    } else if (mode.k === "summary") {
      doc.summary = (doc.summary + " " + line.trim()).trim();
    } else if (mode.k === "param") {
      mode.p.desc = (mode.p.desc + " " + line.trim()).trim();
    } else if (mode.k === "desc") {
      desc.push(line.trim());
    } else {
      mode.s.body = mode.s.body.endsWith("\n") || !mode.s.body ? mode.s.body + line.trim() : mode.s.body + " " + line.trim();
    }
  }
  doc.description = paragraphs(desc);
  for (const s of doc.sections) s.body = s.body.replace(/\n{2,}/g, "\n").trim();
  return doc;
}

function normaliseSection(t: string): string {
  const l = t.toLowerCase();
  if (l.startsWith("return")) return "Return";
  if (l.startsWith("note")) return "Note";
  if (l.startsWith("lock")) return "Locking";
  if (l.startsWith("caller")) return "Callers";
  if (l.startsWith("remark")) return "Remarks";
  return t[0]!.toUpperCase() + t.slice(1).toLowerCase();
}

/** Join wrapped lines into paragraphs separated by one blank line. */
function paragraphs(lines: string[]): string {
  const out: string[] = [];
  let cur: string[] = [];
  for (const l of lines) {
    if (l === "") {
      if (cur.length) out.push(cur.join(" "));
      cur = [];
    } else cur.push(l);
  }
  if (cur.length) out.push(cur.join(" "));
  return out.join("\n\n");
}

/** Split kernel-doc text into plain runs and references: @param, func(), %CONST, &struct name. */
export type DocRun = { t: "text" | "param" | "func" | "const" | "type"; s: string; name?: string };

export function docRuns(text: string): DocRun[] {
  const out: DocRun[] = [];
  const re = /@([A-Za-z_][A-Za-z0-9_]*)|\b([A-Za-z_][A-Za-z0-9_]*)\(\)|%([A-Za-z_][A-Za-z0-9_]*)|&((?:struct|union|enum)\s+[A-Za-z_][A-Za-z0-9_]*|[A-Za-z_][A-Za-z0-9_]*)/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ t: "text", s: text.slice(last, m.index) });
    if (m[1]) out.push({ t: "param", s: m[1] });
    else if (m[2]) out.push({ t: "func", s: m[2] + "()", name: m[2] });
    else if (m[3]) out.push({ t: "const", s: m[3] });
    else out.push({ t: "type", s: m[4]! });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: "text", s: text.slice(last) });
  return out;
}
