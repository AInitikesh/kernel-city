// The source pane (T9): source at the pinned commit, syntax highlighting,
// kernel-doc for the selected function, and a call-count gutter. Implements
// T5's PaneSlot; T5's main.ts picks it up through ./slot.ts.
//
// Rendering is windowed: only the rows on screen (plus overscan) exist in the
// DOM, so a 30k-line file costs the same as a 300-line one. All text goes in
// through textContent, never innerHTML.

import type { CallEdge, KSymbol } from "../shared/contracts";
import type { PaneSlot, Selection, ShellContext } from "../T5/types";
import { CallIndex, DataCallIndex, calleeSpans, defLabel, defTitle, siteTitle, type FileGutter } from "./gutter";
import { highlight, langFor, type Token } from "./highlight";
import { docRuns, findKernelDoc, type KernelDoc } from "./kerneldoc";
import { displayWidth, planShow, scrollTopFor, visibleRows, type ShowPlan } from "./plan";
import { defaultProvider, verified, type SourceFile, type SourceProvider } from "./source";
import "./pane.css";

export const LINE_HEIGHT = 18;
const LIST_CAP = 30;

export interface SourcePaneOptions {
  provider?: SourceProvider;
  /** Short commit shown in the header; defaults to the tree document's pin. */
  commit?: string;
}

interface Loaded {
  file: SourceFile;
  tokens: Token[][];
  gutter: FileGutter;
  /** CallIndex.gen the gutter was built at. */
  gen: number;
  maxCols: number;
}

export function createSourcePane(opts: SourcePaneOptions = {}): PaneSlot {
  return new SourcePane(opts);
}

export class SourcePane implements PaneSlot {
  readonly id = "source";
  readonly title = "Source";
  readonly key = "S";

  private provider: SourceProvider;
  private ctx: ShellContext | null = null;
  private index: CallIndex | null = null;
  private root: HTMLElement | null = null;
  private els!: {
    head: HTMLElement;
    doc: HTMLElement;
    fnbar: HTMLElement;
    scroll: HTMLElement;
    spacer: HTMLElement;
    rows: HTMLElement;
    sites: HTMLElement;
    msg: HTMLElement;
  };
  private loaded: Loaded | null = null;
  private plan: ShowPlan | null = null;
  private seq = 0;
  private rendered: [number, number] = [0, -1];
  private raf = 0;
  private jump: { path: string; line: number } | null = null;
  private flashLine = 0;
  private docOpen = true;
  private disposers: (() => void)[] = [];
  private loadedCache = new Map<string, Loaded>();

  constructor(private opts: SourcePaneOptions) {
    this.provider = opts.provider ?? defaultProvider();
  }

  /* ---------- PaneSlot ---------- */

  mount(el: HTMLElement, ctx: ShellContext): void {
    this.ctx = ctx;
    // T18: with T17's sharded DataIndex the documents are empty and symbols and
    // edges arrive per shard, so read through the DataIndex and rebuild on change.
    const live = ctx.data as unknown as { onChange?: (cb: () => void) => () => void };
    if (typeof live.onChange === "function") {
      const idx = this.index instanceof DataCallIndex ? this.index : new DataCallIndex(ctx.data);
      this.index = idx;
      this.disposers.push(live.onChange(() => idx.invalidate()));
    } else this.index ??= new CallIndex(ctx.data.symbolsDoc, ctx.data.callsDoc);
    const root = div("kc9");
    const head = div("kc9-head");
    const doc = div("kc9-doc");
    const fnbar = div("kc9-fnbar");
    const scroll = div("kc9-scroll");
    scroll.tabIndex = 0;
    scroll.setAttribute("aria-label", "Source code");
    const spacer = div("kc9-spacer");
    const rows = div("kc9-rows");
    spacer.append(rows);
    scroll.append(spacer);
    const sites = div("kc9-sites");
    sites.hidden = true;
    const msg = div("kc9-msg");
    root.append(head, doc, fnbar, msg, scroll, sites);
    el.append(root);
    this.root = root;
    this.els = { head, doc, fnbar, scroll, spacer, rows, sites, msg };

    const onScroll = () => this.schedule();
    scroll.addEventListener("scroll", onScroll, { passive: true });
    rows.addEventListener("click", (e) => this.onRowsClick(e));
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => this.schedule()) : null;
    ro?.observe(scroll);
    this.disposers.push(
      () => scroll.removeEventListener("scroll", onScroll),
      () => ro?.disconnect(),
      ctx.registerCommand({ id: "src-next-fn", title: "Source: next function", key: "]", group: "Source", run: () => this.stepFunction(1) }),
      ctx.registerCommand({ id: "src-prev-fn", title: "Source: previous function", key: "[", group: "Source", run: () => this.stepFunction(-1) }),
      ctx.registerCommand({
        id: "src-doc", title: "Source: show/hide kernel-doc", key: "D", group: "Source",
        run: () => { this.docOpen = !this.docOpen; this.renderDoc(); },
      }),
    );
  }

  unmount(): void {
    cancelAnimationFrame(this.raf);
    for (const d of this.disposers) d();
    this.disposers = [];
    this.root?.remove();
    this.root = null;
    this.loaded = null;
    this.plan = null;
    this.seq++;
  }

  show(sel: Selection): void {
    if (!this.ctx || !this.root) return;
    const data = this.ctx.data;
    const plan = planShow(sel, { file: (p) => data.file(p), symbol: (id) => data.symbol(id), dirExists: (p) => !!data.dir(p) }, this.jump);
    this.jump = null;
    this.plan = plan;
    this.els.sites.hidden = true;
    if (plan.kind !== "source") {
      this.loaded = null;
      this.renderHead();
      this.renderDoc();
      this.message(plan.message);
      this.renderRows(true);
      return;
    }
    const seq = ++this.seq;
    const cached = this.loadedCache.get(plan.path);
    if (cached) {
      if (cached.gen !== this.index!.gen) {
        cached.gutter = this.index!.gutter(cached.file.path);
        cached.gen = this.index!.gen;
        if (this.loaded === cached) this.rendered = [0, -1]; // same file, new gutter: redraw rows
      }
      this.apply(plan, cached);
      return;
    }
    this.message(`Loading ${plan.path} ...`);
    this.provider
      .load(plan.path)
      .then((file) => {
        if (seq !== this.seq || !this.root) return;
        if (!file) {
          this.loaded = null;
          this.renderHead();
          this.renderDoc();
          this.message(
            `Source for ${plan.path} isn't served by this build (${this.provider.label}). ` +
              `It is in the tree at the pin (${plan.file.lines} lines); the fixture slice vendors only a few files.`,
          );
          this.renderRows(true);
          return;
        }
        const l = this.prepare(file);
        this.loadedCache.set(plan.path, l);
        while (this.loadedCache.size > 8) this.loadedCache.delete(this.loadedCache.keys().next().value as string);
        this.apply(plan, l);
      })
      .catch((err: unknown) => {
        if (seq !== this.seq) return;
        this.message(`Could not load ${plan.path}: ${String(err)}`);
      });
  }

  /* ---------- loading ---------- */

  private prepare(file: SourceFile): Loaded {
    const tf = this.ctx!.data.file(file.path);
    const tokens = highlight(file.lines, langFor(file.path, tf?.language));
    let maxCols = 0;
    for (const l of file.lines) maxCols = Math.max(maxCols, displayWidth(l));
    return { file, tokens, gutter: this.index!.gutter(file.path), gen: this.index!.gen, maxCols };
  }

  private apply(plan: Extract<ShowPlan, { kind: "source" }>, l: Loaded): void {
    const changed = this.loaded?.file.path !== l.file.path;
    this.loaded = l;
    this.renderHead();
    this.renderDoc();
    const mismatch = plan.file.lines !== l.file.lines.length;
    this.message(
      mismatch
        ? `Warning: ${l.file.lines.length} lines served but the tree says ${plan.file.lines}. The source may not be at the pin.`
        : "",
    );
    const { scroll, spacer } = this.els;
    spacer.style.height = `${l.file.lines.length * LINE_HEIGHT + 8}px`;
    spacer.style.width = `calc(${l.maxCols + 2}ch + var(--kc9-gutter))`;
    this.flashLine = plan.symbol || plan.line > 1 ? plan.line : 0;
    if (changed) this.rendered = [0, -1];
    scroll.scrollTop = scrollTopFor(plan.line, LINE_HEIGHT, scroll.clientHeight || 600);
    if (changed) scroll.scrollLeft = 0;
    this.renderRows(true);
  }

  /* ---------- rendering ---------- */

  private message(text: string): void {
    this.els.msg.textContent = text;
    this.els.msg.hidden = !text;
  }

  private renderHead(): void {
    const { head } = this.els;
    head.replaceChildren();
    const plan = this.plan;
    if (!plan || plan.kind !== "source") {
      head.append(span("kc9-path kc9-dim", plan?.kind === "dir" ? plan.path + "/" : "No file"));
      return;
    }
    const path = span("kc9-path", plan.path);
    path.title = "Show the file";
    path.classList.add("kc9-link");
    path.addEventListener("click", () => this.ctx?.select({ kind: "file", path: plan.path }, { focus: true }));
    const meta = span("kc9-meta", "");
    const pin = (this.opts.commit ?? this.ctx?.data.kernel.commit ?? "").slice(0, 12);
    const l = this.loaded;
    const parts: string[] = [`${plan.file.lines} lines`, plan.file.language];
    if (l) {
      const v = verified(l.file);
      const badge = span(
        "kc9-badge " + (v === true ? "kc9-ok" : v === false ? "kc9-bad" : "kc9-dim"),
        v === true ? `blob ${l.file.blob!.slice(0, 7)} @ ${pin}` : v === false ? "blob mismatch" : `unverified @ ${pin}`,
      );
      badge.title =
        v === true
          ? `Served bytes hash to git blob ${l.file.blob}, the blob at ${pin}. Source: ${l.file.origin}.`
          : v === false
            ? `Served bytes hash to ${l.file.blob}, expected ${l.file.expectedBlob}. Source: ${l.file.origin}.`
            : `No pinned blob id to compare against. Source: ${l.file.origin}.`;
      meta.append(document.createTextNode(parts.join(" · ") + " · "), badge);
    } else meta.textContent = parts.join(" · ");
    head.append(path, meta);
  }

  private renderDoc(): void {
    const { doc } = this.els;
    doc.replaceChildren();
    const plan = this.plan;
    const sym = plan?.kind === "source" ? plan.symbol : undefined;
    doc.hidden = !sym;
    if (!sym) return;
    const idx = this.index!;
    const top = div("kc9-doc-top");
    const name = span("kc9-doc-name", sym.name + (sym.language === "asm" ? "" : "()"));
    const where = span("kc9-dim", ` lines ${sym.start_line}-${sym.end_line}`);
    const tags: string[] = [];
    if (sym.static) tags.push("static");
    if (sym.inline) tags.push("inline");
    if (sym.exported) tags.push(sym.exported);
    const toggle = span("kc9-link kc9-doc-toggle", this.docOpen ? "hide doc (D)" : "show doc (D)");
    toggle.addEventListener("click", () => {
      this.docOpen = !this.docOpen;
      this.renderDoc();
    });
    top.append(name, where, ...tags.map((t) => span("kc9-tag", t)), toggle);
    doc.append(top);
    if (!this.docOpen) return;

    if (sym.signature) doc.append(div("kc9-sig", sym.signature));
    const kd = this.loaded && this.loaded.file.path === sym.file ? findKernelDoc(this.loaded.file.lines, sym.start_line) : null;
    if (kd) doc.append(this.renderKernelDoc(kd, sym));
    else if (this.loaded) doc.append(div("kc9-dim kc9-doc-none", "No kernel-doc comment above this function."));

    const callers = idx.callers(sym.id);
    const callees = idx.callees(sym.id);
    doc.append(this.edgeList("Called from", callers, "caller"), this.edgeList("Calls", callees, "callee"));
  }

  private renderKernelDoc(kd: KernelDoc, sym: KSymbol): HTMLElement {
    const box = div("kc9-kd");
    const head = div("kc9-kd-summary");
    head.append(...this.runs(kd.summary, sym));
    if (kd.name !== sym.name) head.append(span("kc9-warn", ` (doc names ${kd.name})`));
    box.append(head);
    if (kd.params.length) {
      const dl = document.createElement("dl");
      dl.className = "kc9-kd-params";
      for (const p of kd.params) {
        const dt = document.createElement("dt");
        dt.textContent = "@" + p.name;
        const dd = document.createElement("dd");
        dd.append(...this.runs(p.desc, sym));
        dl.append(dt, dd);
      }
      box.append(dl);
    }
    for (const para of kd.description ? kd.description.split("\n\n") : []) {
      const p = div("kc9-kd-p");
      p.append(...this.runs(para, sym));
      box.append(p);
    }
    for (const s of kd.sections) {
      const p = div("kc9-kd-sec");
      p.append(span("kc9-kd-sec-title", s.title + ": "), ...this.runs(s.body, sym));
      box.append(p);
    }
    const src = div("kc9-dim kc9-kd-src", `kernel-doc, lines ${kd.startLine}-${kd.endLine}`);
    box.append(src);
    return box;
  }

  /** Kernel-doc text with func() references linked when the function is in the data. */
  private runs(text: string, sym: KSymbol): Node[] {
    const idx = this.index!;
    const out: Node[] = [];
    for (const r of docRuns(text)) {
      if (r.t === "func" && r.name) {
        const target = resolveName(idx, r.name, sym.file);
        if (target) {
          const a = span("kc9-link kc9-mono", r.s);
          a.title = target.id;
          a.addEventListener("click", () => this.ctx?.select({ kind: "symbol", id: target.id }, { focus: true }));
          out.push(a);
          continue;
        }
      }
      if (r.t === "text") out.push(document.createTextNode(r.s));
      else out.push(span("kc9-mono kc9-kd-" + r.t, r.t === "param" ? "@" + r.s : r.t === "const" ? r.s : r.s));
    }
    return out;
  }

  private edgeList(title: string, edges: readonly CallEdge[], side: "caller" | "callee"): HTMLElement {
    const box = div("kc9-edges");
    box.append(span("kc9-edges-title", `${title} (${edges.length})`));
    if (!edges.length) {
      box.append(span("kc9-dim", " none in the data"));
      return box;
    }
    const sorted = [...edges].sort((a, b) =>
      a.kind !== b.kind ? (a.kind === "direct" ? -1 : 1) : a.file === b.file ? a.line - b.line : a.file.localeCompare(b.file),
    );
    const list = div("kc9-edge-list");
    for (const e of sorted.slice(0, LIST_CAP)) list.append(this.edgeItem(e, side));
    if (sorted.length > LIST_CAP) list.append(span("kc9-dim", `and ${sorted.length - LIST_CAP} more`));
    box.append(list);
    return box;
  }

  private edgeItem(e: CallEdge, side: "caller" | "callee"): HTMLElement {
    const idx = this.index!;
    const item = div("kc9-edge" + (e.confidence === "unconfirmed" ? " kc9-unconf" : ""));
    const targetId = side === "caller" ? e.caller : e.callee;
    const target = targetId ? idx.symbol(targetId) : undefined;
    const label = target ? target.name : e.callee_name;
    const a = span(target ? "kc9-link kc9-mono" : "kc9-mono kc9-dim", label);
    if (target) {
      a.title = side === "caller" ? `${target.id}, call at ${e.file}:${e.line}` : target.id;
      a.addEventListener("click", () => {
        // A caller opens at its call site; a callee at its definition.
        if (side === "caller") this.jump = { path: e.file, line: e.line };
        this.ctx?.select({ kind: "symbol", id: target.id }, { focus: true });
      });
    } else a.title = `${e.callee_name} is not in symbols.json`;
    item.append(a);
    const line = span("kc9-link kc9-dim", ` ${e.file === this.loaded?.file.path ? "" : e.file}:${e.line}`);
    line.title = "Go to the call site";
    line.addEventListener("click", () => this.goToLine(e.file, e.line));
    item.append(line);
    if (e.kind === "indirect") {
      const via = e.via ? `.${e.via.field}${e.via.table ? ` of ${e.via.table}` : ""}` : "";
      const conf = e.confidence === "unconfirmed" ? ", unconfirmed" : e.confirmed_by?.startsWith("trace:") ? `, confirmed by ${e.confirmed_by}` : "";
      item.append(span("kc9-tag kc9-tag-unconf", `indirect ${via}${conf}`));
    } else if ((e.count ?? 1) > 1) item.append(span("kc9-tag", `x${e.count}`));
    return item;
  }

  private schedule(): void {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.renderRows(false);
    });
  }

  private renderRows(force: boolean): void {
    const { rows, scroll, spacer } = this.els;
    const l = this.loaded;
    if (!l) {
      rows.replaceChildren();
      spacer.style.height = "0px";
      this.rendered = [0, -1];
      this.renderFnBar();
      return;
    }
    const [first, last] = visibleRows(scroll.scrollTop, scroll.clientHeight || 600, LINE_HEIGHT, l.file.lines.length);
    if (!force && first >= this.rendered[0] && last <= this.rendered[1] && this.rendered[1] >= 0) {
      this.renderFnBar();
      return;
    }
    // Render a wider window than needed so small scrolls don't re-render.
    const a = Math.max(0, first - 40);
    const b = Math.min(l.file.lines.length - 1, last + 40);
    this.rendered = [a, b];
    const plan = this.plan?.kind === "source" ? this.plan : null;
    const range = plan?.range;
    const frag = document.createDocumentFragment();
    for (let i = a; i <= b; i++) frag.append(this.row(l, i + 1, range));
    rows.style.top = `${a * LINE_HEIGHT}px`;
    rows.replaceChildren(frag);
    this.renderFnBar();
  }

  private row(l: Loaded, n: number, range?: [number, number]): HTMLElement {
    const r = div("kc9-row");
    if (range && n >= range[0] && n <= range[1]) r.classList.add("kc9-in-sym");
    if (n === this.flashLine) r.classList.add("kc9-target");
    const ln = span("kc9-ln", String(n));
    const g = span("kc9-g", "");
    g.dataset.line = String(n);
    const def = l.gutter.defs.get(n);
    const site = l.gutter.sites.get(n);
    if (def) {
      g.classList.add("kc9-g-def");
      g.textContent = defLabel(def) || "·";
      g.title = defTitle(def) + "\nClick to select " + def.symbol.name;
      g.style.setProperty("--kc9-heat", String(l.gutter.maxCallers ? def.callers / l.gutter.maxCallers : 0));
    } else if (site) {
      g.classList.add(site.unconfirmedOnly ? "kc9-g-unconf" : "kc9-g-site");
      g.textContent = site.unconfirmedOnly ? `${site.edges.length}?` : `→${site.calls > 1 ? site.calls : ""}`;
      g.title = siteTitle(site) + "\nClick for the list";
    }
    const code = span("kc9-code", "");
    const toks = l.tokens[n - 1] ?? [];
    const links = site ? calleeSpans(l.file.lines[n - 1] ?? "", site.edges) : [];
    appendTokens(code, toks, links, def?.symbol);
    r.append(ln, g, code);
    return r;
  }

  private renderFnBar(): void {
    const { fnbar, scroll } = this.els;
    const l = this.loaded;
    if (!l) {
      fnbar.hidden = true;
      return;
    }
    // The line about a fifth of the way down: where scrollTopFor() puts targets.
    // (+3 lines of slack: the doc card above can change the viewport after scrolling.)
    const probe = Math.floor((scroll.scrollTop + Math.round((scroll.clientHeight || 600) / 5)) / LINE_HEIGHT) + 4;
    const fn = this.index!.enclosing(l.file.path, probe);
    const total = l.gutter.functions.length;
    const key = `${fn?.id ?? ""}|${total}`;
    if (fnbar.dataset.key === key) return;
    fnbar.dataset.key = key;
    fnbar.hidden = false;
    fnbar.replaceChildren();
    const prev = button("[", "Previous function ([)", () => this.stepFunction(-1));
    const next = button("]", "Next function (])", () => this.stepFunction(1));
    const label = fn ? span("kc9-link kc9-mono", fn.name + (fn.language === "asm" ? "" : "()")) : span("kc9-dim", "file scope");
    if (fn) {
      label.title = `Select ${fn.id}`;
      label.addEventListener("click", () => this.ctx?.select({ kind: "symbol", id: fn.id }, { focus: false }));
    }
    fnbar.append(prev, next, span("kc9-dim", "in "), label, span("kc9-dim kc9-right", `${total} function${total === 1 ? "" : "s"} in the data`));
  }

  /* ---------- interaction ---------- */

  private onRowsClick(e: MouseEvent): void {
    const t = e.target as HTMLElement;
    const sym = t.closest<HTMLElement>("[data-sym]");
    if (sym?.dataset.sym) {
      this.ctx?.select({ kind: "symbol", id: sym.dataset.sym }, { focus: true });
      return;
    }
    const g = t.closest<HTMLElement>(".kc9-g");
    const n = Number(g?.dataset.line);
    if (!g || !n || !this.loaded) return;
    const def = this.loaded.gutter.defs.get(n);
    if (def) {
      this.ctx?.select({ kind: "symbol", id: def.symbol.id }, { focus: false });
      return;
    }
    const site = this.loaded.gutter.sites.get(n);
    if (site) this.showSites(n, site.edges);
  }

  private showSites(line: number, edges: readonly CallEdge[]): void {
    const { sites } = this.els;
    sites.replaceChildren();
    const head = div("kc9-sites-head");
    head.append(span("", `Line ${line}: ${edges.length} edge${edges.length === 1 ? "" : "s"}`), button("x", "Close", () => (sites.hidden = true)));
    sites.append(head);
    for (const e of edges) sites.append(this.edgeItem(e, "callee"));
    sites.hidden = false;
  }

  private goToLine(path: string, line: number): void {
    if (this.loaded?.file.path === path && this.plan?.kind === "source") {
      this.flashLine = line;
      this.els.scroll.scrollTop = scrollTopFor(line, LINE_HEIGHT, this.els.scroll.clientHeight || 600);
      this.renderRows(true);
      return;
    }
    // Another file: select the function containing the line, then scroll to it.
    const fn = this.index?.enclosing(path, line);
    this.jump = { path, line };
    if (fn) this.ctx?.select({ kind: "symbol", id: fn.id }, { focus: true });
    else this.ctx?.select({ kind: "file", path }, { focus: true });
  }

  private stepFunction(dir: 1 | -1): void {
    const l = this.loaded;
    if (!l || !this.ctx) return;
    const fns = l.gutter.functions;
    if (!fns.length) return;
    const plan = this.plan?.kind === "source" ? this.plan : null;
    const cur = plan?.symbol?.start_line ?? Math.floor(this.els.scroll.scrollTop / LINE_HEIGHT) + 1;
    const target =
      dir > 0 ? fns.find((s) => s.start_line > cur) : [...fns].reverse().find((s) => s.start_line < cur);
    if (target) this.ctx.select({ kind: "symbol", id: target.id }, { focus: false });
  }
}

/* ---------- helpers ---------- */

/** Resolve a bare function name from kernel-doc: same file first, then unique elsewhere. */
export function resolveName(idx: CallIndex, name: string, file: string): KSymbol | undefined {
  const local = idx.functionsIn(file).find((s) => s.name === name);
  if (local) return local;
  const all = idx.named(name);
  return all.length === 1 ? all[0] : undefined;
}

function appendTokens(code: HTMLElement, toks: readonly Token[], links: { start: number; end: number; edge: CallEdge }[], def?: KSymbol): void {
  let pos = 0;
  let li = 0;
  let defDone = false;
  for (const t of toks) {
    const tStart = pos;
    const tEnd = pos + t.s.length;
    pos = tEnd;
    while (li < links.length && links[li]!.end <= tStart) li++;
    const link = links[li];
    if (link && link.start === tStart && link.end === tEnd && t.c === "id") {
      const a = span("kc9-call", t.s);
      a.dataset.sym = link.edge.callee!;
      a.title = `${link.edge.callee} (click to open)`;
      code.append(a);
      continue;
    }
    if (def && !defDone && t.c === "id" && t.s === def.name) {
      defDone = true;
      const s = span("kc9-defname", t.s);
      code.append(s);
      continue;
    }
    if (t.c === "txt") code.append(document.createTextNode(t.s));
    else code.append(span("kc9-t-" + t.c, t.s));
  }
}

function div(cls: string, text?: string): HTMLElement {
  const e = document.createElement("div");
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function span(cls: string, text: string): HTMLElement {
  const e = document.createElement("span");
  if (cls) e.className = cls;
  e.textContent = text;
  return e;
}

function button(text: string, title: string, run: () => void): HTMLElement {
  const b = document.createElement("button");
  b.className = "kc9-btn";
  b.textContent = text;
  b.title = title;
  b.addEventListener("click", run);
  return b;
}
