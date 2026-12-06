// The tours' Markdown subset (T24): `code`, **bold**, *emphasis*. Nothing else is
// interpreted, and text is never parsed as HTML: rendering builds DOM nodes.

export type Inline =
  | { t: "text"; v: string }
  | { t: "code"; v: string }
  | { t: "b"; v: string }
  | { t: "i"; v: string };

const TOKEN = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/g;

/** Split one paragraph into inline runs. */
export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of src.matchAll(TOKEN)) {
    if (m.index! > last) out.push({ t: "text", v: src.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: "code", v: m[1] });
    else if (m[2] !== undefined) out.push({ t: "b", v: m[2] });
    else out.push({ t: "i", v: m[3]! });
    last = m.index! + m[0].length;
  }
  if (last < src.length) out.push({ t: "text", v: src.slice(last) });
  return out;
}

/** Plain text of a paragraph (for aria labels and tests). */
export function plainText(src: string): string {
  return parseInline(src).map((r) => r.v).join("");
}

/**
 * Render a paragraph. `link(code)` may return a click handler for a code span
 * (e.g. `vfs_read()` selects the function); the span then becomes a button.
 */
export function renderInline(el: HTMLElement, src: string, link?: (code: string) => (() => void) | null): HTMLElement {
  for (const r of parseInline(src)) {
    if (r.t === "text") el.append(document.createTextNode(r.v));
    else if (r.t === "b") el.append(Object.assign(document.createElement("strong"), { textContent: r.v }));
    else if (r.t === "i") el.append(Object.assign(document.createElement("em"), { textContent: r.v }));
    else {
      const go = link?.(r.v) ?? null;
      if (go) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "kc-t24-code kc-t24-codelink";
        b.textContent = r.v;
        b.addEventListener("click", go);
        el.append(b);
      } else el.append(Object.assign(document.createElement("code"), { className: "kc-t24-code", textContent: r.v }));
    }
  }
  return el;
}
