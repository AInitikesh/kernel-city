// The Tours panel (T24): the tour list, and while a tour runs, the step card
// (progress, previous / next / exit, the text, "look for" hints, the edges the
// step talks about, and links to open the anchor in another view). Built from
// T26's ds-* components and tokens only (tours.css).
import "./tours.css";
import { icon } from "../design/icons";
import type { Selection, ViewId } from "../T5/types";
import { renderInline } from "./markdown";
import type { TourRunner } from "./runner";
import { stepSelection } from "./runner";
import type { EdgeClaim, Step, Tour, TourInfo } from "./types";

/** What the panel needs besides the runner. */
export interface PanelHost {
  /** Data mode: "fixtures" lists only tours that work on the fixture slice. */
  mode: "pack" | "fixtures";
  list(): Promise<TourInfo[]>;
  startTour(id: string): void;
  /** Select something (code span links). */
  select(sel: Selection): void;
  /** "Open in": switch view / open a pane while keeping the selection. */
  openView(v: ViewId): void;
  openPane(id: string): void;
  close(): void;
  /** Name -> symbol id lookup for code spans like `vfs_read()`. */
  symbolExists(id: string): boolean;
  hasView(v: ViewId): boolean;
  hasPane(id: string): boolean;
}

const LEVEL_LABEL: Record<Tour["level"], string> = { intro: "Intro", intermediate: "Intermediate", advanced: "Advanced" };
const EVIDENCE: Record<NonNullable<Step["evidence"]>, { label: string; cls: string; tip: string }> = {
  static: { label: "Static analysis", cls: "ds-badge--accent", tip: "From the call graph, the linked binary or the source at the pinned commit" },
  observed: { label: "Observed in QEMU boot", cls: "ds-badge--ok", tip: "Seen in T20's function_graph trace of the kernel booting under QEMU virt" },
  both: { label: "Static + observed", cls: "ds-badge--warn", tip: "Static analysis, checked against the QEMU boot trace" },
};

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function btn(label: string, cls: string, onClick: () => void, opts: { icon?: Parameters<typeof icon>[0]; aria?: string; key?: string; testid?: string } = {}): HTMLButtonElement {
  const b = h("button", cls);
  b.type = "button";
  if (opts.icon) b.append(icon(opts.icon, 16));
  if (label) b.append(h("span", "", label));
  if (opts.aria) b.setAttribute("aria-label", opts.aria);
  if (opts.key) {
    b.setAttribute("aria-keyshortcuts", opts.key);
    b.dataset.tip = `${opts.aria ?? label} (${opts.key})`;
  }
  if (opts.testid) b.dataset.testid = opts.testid;
  b.addEventListener("click", onClick);
  return b;
}

function symName(id: string): string {
  return id.slice(id.lastIndexOf(":") + 1).replace(/@\d+$/, "");
}

export class ToursPanel {
  readonly root: HTMLElement;
  private body: HTMLElement;
  private headTitle: HTMLElement;
  private list: TourInfo[] | null = null;
  private error: string | null = null;
  private lastKey = "";

  constructor(private runner: TourRunner, private host: PanelHost) {
    const root = h("div", "kc-t24");
    root.dataset.testid = "kc-tours";
    const head = h("header", "kc-t24-head");
    this.headTitle = h("h2", "kc-t24-head-title", "Tours");
    head.append(this.headTitle, btn("", "ds-icon-btn ds-icon-btn--sm kc-t24-close", () => host.close(), { icon: "close", aria: "Close the Tours panel" }));
    this.body = h("div", "kc-t24-body");
    root.append(head, this.body);
    this.root = root;
    runner.onChange(() => this.render());
    void host.list().then((l) => { this.list = l; this.render(); }, (e) => { this.error = String(e); this.render(); });
    this.render();
  }

  render(): void {
    const t = this.runner.tour;
    const key = t ? `${t.id}#${this.runner.index}#${this.runner.notes.join("|")}` : `list#${this.list?.length ?? -1}#${this.error ?? ""}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.body.replaceChildren();
    this.root.dataset.state = t ? "step" : "list";
    if (t && this.runner.step) this.renderStep(t, this.runner.step);
    else this.renderList();
    this.body.scrollTop = 0;
  }

  private renderList(): void {
    this.headTitle.textContent = "Tours";
    const intro = h("p", "kc-t24-intro", "Step-by-step walks through the boot and driver flow. Each step moves the views for you and says whether what it shows is static analysis or was observed in a real QEMU boot.");
    this.body.append(intro);
    if (this.error) return void this.body.append(h("p", "ds-empty", "Tours failed to load: " + this.error));
    if (!this.list) return void this.body.append(h("p", "ds-empty", "Loading tours..."));
    const ul = h("ul", "kc-t24-list");
    for (const info of this.list) {
      const ok = this.host.mode === "pack" || info.requires === "fixtures";
      const li = h("li", "ds-card kc-t24-tour");
      li.dataset.tour = info.id;
      const title = h("h3", "ds-card__title kc-t24-tour-title", info.title);
      const meta = h("div", "kc-t24-meta");
      meta.append(h("span", "ds-badge", LEVEL_LABEL[info.level]), h("span", "ds-muted", `${info.steps} steps${info.minutes ? ` · about ${info.minutes} min` : ""}`));
      const sum = h("p", "kc-t24-summary", info.summary);
      const start = btn(ok ? "Start" : "Needs data/", "ds-btn ds-btn--primary ds-btn--sm kc-t24-start", () => this.host.startTour(info.id), { icon: "play", aria: `Start the tour: ${info.title}`, testid: "kc-t24-start" });
      start.disabled = !ok;
      li.append(title, meta, sum, start);
      ul.append(li);
    }
    this.body.append(ul);
  }

  private renderStep(t: Tour, step: Step): void {
    const i = this.runner.index;
    const n = t.steps.length;
    this.headTitle.textContent = t.title;
    // Controls first, so the phone sheet shows them at peek height.
    const nav = h("div", "kc-t24-nav");
    const prev = btn("Back", "ds-btn ds-btn--outline ds-btn--sm", () => void this.runner.prev(), { icon: "back", aria: "Previous step", key: "Shift+P", testid: "kc-t24-prev" });
    prev.disabled = i === 0;
    const count = h("span", "kc-t24-count", `Step ${i + 1} of ${n}`);
    count.setAttribute("aria-live", "polite");
    const next = i < n - 1
      ? btn("Next", "ds-btn ds-btn--primary ds-btn--sm", () => void this.runner.next(), { icon: "forward", aria: "Next step", key: "Shift+N", testid: "kc-t24-next" })
      : btn("Finish", "ds-btn ds-btn--primary ds-btn--sm", () => void this.runner.exit(), { icon: "check", aria: "Finish the tour", testid: "kc-t24-finish" });
    const exit = btn("", "ds-icon-btn ds-icon-btn--sm", () => void this.runner.exit(), { icon: "close", aria: "Exit the tour", key: "Shift+G", testid: "kc-t24-exit" });
    nav.append(prev, count, next, exit);
    const bar = h("div", "kc-t24-progress");
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-valuemin", "1");
    bar.setAttribute("aria-valuemax", String(n));
    bar.setAttribute("aria-valuenow", String(i + 1));
    bar.setAttribute("aria-label", "Tour progress");
    const fill = h("span", "kc-t24-progress-fill");
    fill.style.width = `${((i + 1) / n) * 100}%`;
    bar.append(fill);

    const card = h("article", "kc-t24-step");
    card.dataset.testid = "kc-t24-step";
    card.dataset.step = String(i + 1);
    const title = h("h3", "kc-t24-step-title");
    renderInline(title, step.title);
    card.append(title);
    if (step.evidence) {
      const ev = EVIDENCE[step.evidence];
      const b = h("span", `ds-badge ${ev.cls} kc-t24-evidence`, ev.label);
      b.title = ev.tip;
      b.dataset.evidence = step.evidence;
      card.append(b);
    }
    const link = (code: string) => this.codeLink(t, code);
    for (const para of step.text) card.append(renderInline(h("p", "kc-t24-text"), para, link));
    if (step.look?.length) {
      const sec = h("section", "kc-t24-look");
      sec.append(h("h4", "ds-section-title", "Look for"));
      const ul = h("ul", "");
      for (const l of step.look) ul.append(renderInline(h("li", ""), l, link));
      sec.append(ul);
      card.append(sec);
    }
    const facts = this.anchorFacts(step);
    if (facts) card.append(facts);
    if (step.anchors.edges?.length) card.append(this.edges(step.anchors.edges));
    const open = this.openIn(step);
    if (open) card.append(open);
    if (this.runner.notes.length) {
      const warn = h("p", "kc-t24-note");
      warn.append(icon("info", 14), document.createTextNode(" " + this.runner.notes.join("; ") + "."));
      card.append(warn);
    }
    this.body.append(nav, bar, card);
  }

  /** `name()` and `path/x.c:name` code spans become links when the tour names that symbol. */
  private codeLink(t: Tour, code: string): (() => void) | null {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)\(\)$/.exec(code);
    if (!m) return null;
    const id = tourSymbols(t).find((s) => symName(s) === m[1]);
    if (!id || !this.host.symbolExists(id)) return null;
    return () => this.host.select({ kind: "symbol", id });
  }

  private anchorFacts(step: Step): HTMLElement | null {
    const a = step.anchors;
    const items: [string, string][] = [];
    if (a.initcall) items.push(["Initcall", `#${a.initcall.order} in link order: ${a.initcall.function}, level ${a.initcall.level}`]);
    if (a.trace) items.push(["Trace", `${a.trace.trace}, event ${a.trace.event.toLocaleString("en-US")}: ${a.trace.fn}`]);
    if (a.driver) items.push(["Driver", a.driver]);
    if (a.dt_node) items.push(["Device tree", `${a.dt_node.tree}: ${a.dt_node.path} (compatible "${a.dt_node.compatible}")`]);
    if (!items.length) return null;
    const dl = h("dl", "kc-t24-facts");
    for (const [k, v] of items) dl.append(h("dt", "", k), h("dd", "ds-mono", v));
    return dl;
  }

  private edges(edges: EdgeClaim[]): HTMLElement {
    const sec = h("section", "kc-t24-edges");
    sec.append(h("h4", "ds-section-title", "Edges in this step"));
    const ul = h("ul", "");
    for (const e of edges) {
      const li = h("li", "kc-t24-edge");
      const dashed = e.absent || e.confidence === "unconfirmed";
      li.dataset.style = e.absent ? "absent" : dashed ? "dashed" : "solid";
      const line = h("span", "kc-t24-edge-line" + (dashed ? " kc-t24-edge-line--dashed" : ""));
      line.setAttribute("aria-hidden", "true");
      const label = e.absent
        ? "no static edge"
        : e.kind === "initcall"
          ? "initcall table (linker section)"
          : [e.kind, e.observed ? "confirmed by the boot trace" : e.confidence === "unconfirmed" ? "unconfirmed (dashed)" : undefined, e.source && e.source !== "libclang" ? `from ${e.source}` : undefined].filter(Boolean).join(", ");
      const names = h("span", "kc-t24-edge-names ds-mono");
      names.append(this.symButton(e.caller), document.createTextNode(e.absent ? " -/-> " : " -> "), this.symButton(e.callee));
      li.append(line, names, h("span", "kc-t24-edge-kind", label + (e.note ? ` · ${e.note}` : "")));
      ul.append(li);
    }
    sec.append(ul);
    return sec;
  }

  private symButton(id: string): HTMLElement {
    if (!this.host.symbolExists(id)) return h("span", "", symName(id));
    const b = h("button", "kc-t24-codelink", symName(id));
    b.type = "button";
    b.title = id;
    b.addEventListener("click", () => this.host.select({ kind: "symbol", id }));
    return b;
  }

  private openIn(step: Step): HTMLElement | null {
    const sel = stepSelection(step);
    if (!sel) return null;
    const row = h("div", "kc-t24-open");
    row.append(h("span", "ds-section-title", "Open in"));
    const views: [ViewId, string, Parameters<typeof icon>[0]][] = [["city", "City", "city"], ["map", "Map", "map"], ["graph", "Call graph", "graph"]];
    for (const [v, label, ic] of views) {
      if (!this.host.hasView(v) || step.anchors.view === v) continue;
      row.append(btn(label, "ds-btn ds-btn--outline ds-btn--sm", () => this.host.openView(v), { icon: ic, aria: `Open in the ${label} view` }));
    }
    if (this.host.hasPane("source") && step.anchors.pane !== "source")
      row.append(btn("Source", "ds-btn ds-btn--outline ds-btn--sm", () => this.host.openPane("source"), { icon: "code", aria: "Open the source pane" }));
    if (step.anchors.driver && this.host.hasPane("drivers") && step.anchors.pane !== "drivers")
      row.append(btn("Drivers", "ds-btn ds-btn--outline ds-btn--sm", () => this.host.openPane("drivers"), { icon: "chip", aria: "Open the Drivers pane" }));
    return row.childElementCount > 1 ? row : null;
  }
}

/** Every symbol id a tour names (anchors and edges), for code-span links. */
export function tourSymbols(t: Tour): string[] {
  const ids = new Set<string>();
  for (const s of t.steps) {
    if (s.anchors.select?.sym) ids.add(s.anchors.select.sym);
    for (const e of s.anchors.edges ?? []) ids.add(e.caller).add(e.callee);
  }
  return [...ids];
}
