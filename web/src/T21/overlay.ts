// "Boot: initcalls" for T5's shell (T21). A panel in the overlay host lists the
// build's initcalls in run order, level by level, exactly as the linker laid
// them out in vmlinux (data/initcalls.json). A click selects the function, so
// the inspector, T9's source pane and T11's call graph follow it.
//
// Turning it on also adds the linker-proven edges do_one_initcall -> initcall
// (and console_init -> console initcalls) to the call data, so the call graph
// expands do_one_initcall into its initcalls. The edges stay after it is turned off.
//
//   N        toggle the overlay (shell toggle key)
//   J / K    next / previous initcall (selects it)
//   Shift+J / Shift+K   first initcall of the next / previous level

import type { InitcallsDoc, Initcall } from "../shared/contracts";
import { mountOverlayEl } from "../shared/overlayHost";
import type { Command, OverlaySlot, Selection, ShellContext } from "../T5/types";
import { InitcallModel, installEdges, levelLabel, toCallEdges } from "./model";

export type InitcallsLoader = (ctx: ShellContext) => Promise<InitcallsDoc | null>;

// The committed fixture sample, for ?fixtures=1 and packs without the document.
// Lazy, so it stays out of the entry chunk.
const sample = import.meta.glob<InitcallsDoc>("../../../fixtures/samples/initcalls.sample.json", { import: "default" });

/** T17's pack when the data index has one (ShardedDataIndex.pack), else the fixture sample. */
export const defaultLoader: InitcallsLoader = async (ctx) => {
  const pack = (ctx.data as unknown as { pack?: { initcalls?: () => Promise<InitcallsDoc | null> } }).pack;
  const fromPack = pack?.initcalls ? await pack.initcalls() : null;
  if (fromPack) return fromPack;
  const load = Object.values(sample)[0];
  return load ? load() : null;
};

const CSS = `
.kc-t21 { pointer-events: auto; background: var(--kc-panel, #161b22); border: 1px solid var(--kc-line, #2a323d);
  border-radius: 6px; padding: 6px 8px; width: 520px; max-width: 100%; font: 12px/1.35 var(--kc-sans, sans-serif);
  color: var(--kc-text, #d7dde5); display: flex; flex-direction: column; max-height: 55vh; }
.kc-t21-head { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
.kc-t21-title { font-weight: 600; }
.kc-t21-dim { color: var(--kc-dim, #8794a5); }
.kc-t21-filter { flex: 1; min-width: 120px; background: var(--kc-bg, #0f1217); color: inherit;
  border: 1px solid var(--kc-line, #2a323d); border-radius: 3px; padding: 1px 4px; font: inherit; }
.kc-t21-levels { display: flex; gap: 3px; flex-wrap: wrap; margin: 4px 0; }
.kc-t21-chip { font: 11px var(--kc-mono, monospace); padding: 0 5px; border: 1px solid var(--kc-line, #2a323d);
  border-radius: 3px; background: transparent; color: var(--kc-dim, #8794a5); cursor: pointer; }
.kc-t21-chip:hover, .kc-t21-chip.kc-on { color: var(--kc-text, #d7dde5); background: var(--kc-panel-2, #1c222b); }
.kc-t21-list { overflow: auto; min-height: 60px; font-family: var(--kc-mono, monospace); font-size: 11.5px; }
.kc-t21-lv { position: sticky; top: 0; background: var(--kc-panel-2, #1c222b); color: var(--kc-accent, #ffcc4d);
  padding: 2px 4px; margin-top: 2px; font-weight: 600; }
.kc-t21-row { display: grid; grid-template-columns: 3.2em minmax(0, 1fr) auto; gap: 6px; padding: 1px 4px;
  cursor: pointer; white-space: nowrap; }
.kc-t21-row:hover { background: var(--kc-panel-2, #1c222b); }
.kc-t21-row.kc-on { background: #2b3a55; }
.kc-t21-pos { color: var(--kc-dim, #8794a5); text-align: right; }
.kc-t21-fn { overflow: hidden; text-overflow: ellipsis; }
.kc-t21-fn.kc-unres { color: #c9a26b; }
.kc-t21-macro { color: var(--kc-dim, #8794a5); overflow: hidden; text-overflow: ellipsis; max-width: 200px; }
.kc-t21-foot { color: var(--kc-dim, #8794a5); margin-top: 4px; white-space: pre-wrap; }
`;

export class InitcallsOverlay implements OverlaySlot {
  readonly id = "initcalls";
  readonly label = "Boot: initcalls";
  readonly key = "N";
  model: InitcallModel | null = null;
  current = -1;
  error: string | null = null;
  edgesAdded = 0;
  private ctx: ShellContext | null = null;
  private el: HTMLElement | null = null;
  private list: HTMLElement | null = null;
  private foot: HTMLElement | null = null;
  private chips: HTMLElement | null = null;
  private rowEls: HTMLElement[] = [];
  private filtered: Set<number> | null = null;
  private offCmds: (() => void)[] = [];
  private offStore: (() => void) | null = null;
  private loading: Promise<void> | null = null;
  private on = false;

  constructor(private loader: InitcallsLoader = defaultLoader) {}

  setEnabled(on: boolean, ctx: ShellContext): void {
    this.on = on;
    this.ctx = ctx;
    if (!on) {
      this.offCmds.forEach((f) => f());
      this.offCmds = [];
      this.offStore?.();
      this.offStore = null;
      this.el?.remove();
      this.el = null;
      return;
    }
    if (!this.offCmds.length) this.offCmds = this.commands().map((c) => ctx.registerCommand(c));
    this.offStore ??= ctx.store.subscribe((s, prev) => {
      if (s.selection !== prev.selection) this.follow(s.selection);
    });
    this.mount(ctx);
    void this.ensureLoaded(ctx);
  }

  /** Load the document once and add its edges to the data index. */
  ensureLoaded(ctx: ShellContext): Promise<void> {
    this.loading ??= this.loader(ctx).then((doc) => {
      if (!doc) {
        this.error = "no initcalls document (make initcalls-T21, then make package-T17)";
        return;
      }
      this.model = new InitcallModel(doc);
      this.edgesAdded = installEdges(ctx.data, toCallEdges(doc));
      // T18's "data changed" hook (Shell.refreshData): the graph and inspector re-read callees.
      if (this.edgesAdded) (ctx as { refreshData?: () => void }).refreshData?.();
    }).catch((err: unknown) => {
      this.error = String(err);
    }).finally(() => {
      if (this.on) {
        this.render();
        this.follow(ctx.store.get().selection);
      }
    });
    return this.loading;
  }

  commands(): Command[] {
    const has = () => !!this.model?.length;
    return [
      { id: "initcalls-next", title: "Initcalls: next initcall", key: "J", group: "Boot: initcalls", enabled: has, run: () => this.go(this.model!.step(this.current, 1)) },
      { id: "initcalls-prev", title: "Initcalls: previous initcall", key: "K", group: "Boot: initcalls", enabled: has, run: () => this.go(this.model!.step(this.current, -1)) },
      { id: "initcalls-next-level", title: "Initcalls: next level", key: "Shift+J", group: "Boot: initcalls", enabled: has, run: () => this.go(this.model!.stepLevel(this.current, 1)) },
      { id: "initcalls-prev-level", title: "Initcalls: previous level", key: "Shift+K", group: "Boot: initcalls", enabled: has, run: () => this.go(this.model!.stepLevel(this.current, -1)) },
    ];
  }

  /** Select initcall i: its function if it is a known symbol, else the file holding its macro. */
  go(i: number): void {
    const ic = this.model?.at(i);
    if (!ic || !this.ctx) return;
    this.current = i;
    this.markCurrent(true);
    const sel = selectionFor(ic, this.ctx);
    if (sel) this.ctx.select(sel, { focus: true });
  }

  /**
   * T24 (guided tours): mark and scroll to the initcall with this link order,
   * without selecting. Waits for the document. False if no initcall has it.
   */
  async showOrder(order: number): Promise<boolean> {
    if (this.ctx) await this.ensureLoaded(this.ctx);
    const i = this.model?.doc.initcalls.findIndex((ic) => ic.order === order) ?? -1;
    if (i < 0 || !this.model?.at(i)) return false;
    this.current = i;
    this.markCurrent(true);
    return true;
  }

  /** Keep the highlighted row in step with a selection made elsewhere. */
  follow(sel: Selection): void {
    if (!this.model || sel?.kind !== "symbol") return;
    const i = this.model.indexOfSymbol(sel.id);
    if (i === undefined || i === this.current) return;
    this.current = i;
    this.markCurrent(true);
  }

  private mount(ctx: ShellContext): void {
    if (this.el) return;
    if (typeof document !== "undefined" && !document.getElementById("kc-t21-css")) {
      const st = document.createElement("style");
      st.id = "kc-t21-css";
      st.textContent = CSS;
      document.head.append(st);
    }
    const el = h("div", "kc-t21");
    el.dataset.testid = "kc-initcalls";
    const head = h("div", "kc-t21-head");
    const title = h("span", "kc-t21-title", "Boot: initcalls");
    const filter = document.createElement("input");
    filter.className = "kc-t21-filter";
    filter.placeholder = "filter: function, file, macro";
    filter.addEventListener("input", () => {
      this.filtered = this.model?.filter(filter.value) ?? null;
      this.render();
    });
    filter.addEventListener("keydown", (e) => e.stopPropagation());
    head.append(title, h("span", "kc-t21-dim", "linker order, arm64 defconfig"), filter);
    this.chips = h("div", "kc-t21-levels");
    this.list = h("div", "kc-t21-list");
    this.foot = h("div", "kc-t21-foot");
    el.append(head, this.chips, this.list, this.foot);
    this.el = el;
    mountOverlayEl(el, ctx, document.body); // the shell's overlay host (T18)
    this.render();
  }

  render(): void {
    if (!this.el || !this.list || !this.foot || !this.chips) return;
    const m = this.model;
    this.rowEls = [];
    if (!m) {
      this.list.replaceChildren(h("div", "kc-t21-dim", this.error ?? "loading initcalls..."));
      this.chips.replaceChildren();
      this.foot.textContent = "";
      return;
    }
    const frag = document.createDocumentFragment();
    const chips: HTMLElement[] = [];
    for (const g of m.levels) {
      const rows = this.filtered ? g.rows.filter((i) => this.filtered!.has(i)) : g.rows;
      const lvEl = h("div", "kc-t21-lv", `${levelLabel(g.info)}  (${rows.length}${this.filtered ? ` of ${g.rows.length}` : ""})`);
      lvEl.title = `${g.info.start_symbol} .. ${g.info.end_symbol}, run by ${g.info.runner}(); sections ${g.info.sections.join(", ")}`;
      const chip = h("button", "kc-t21-chip", g.info.level);
      chip.title = `${levelLabel(g.info)}: ${g.info.count} initcalls`;
      chip.addEventListener("click", () => lvEl.scrollIntoView({ block: "start" }));
      chips.push(chip);
      if (!rows.length) continue;
      frag.append(lvEl);
      for (const i of rows) frag.append(this.row(m.at(i)!, i));
    }
    this.chips.replaceChildren(...chips);
    this.list.replaceChildren(frag);
    const d = m.doc;
    const unres = d.initcalls.filter((ic) => !ic.symbol).length;
    this.foot.textContent =
      `${d.initcalls.length} initcalls in ${d.levels.length} levels; ${unres} not in symbols.json (amber: macro-generated, kept by name). ` +
      `${this.edgesAdded} edges added to the call graph from ${d.runners.map((r) => r.name).join(", ")}. J/K step, Shift+J/K level.`;
    this.markCurrent(false);
  }

  private row(ic: Initcall, i: number): HTMLElement {
    const r = h("div", "kc-t21-row");
    r.dataset.order = String(ic.order);
    const fn = h("span", "kc-t21-fn" + (ic.symbol ? "" : " kc-unres"), ic.function);
    const where = ic.file ? `${ic.file}:${ic.line ?? ""}` : "";
    r.title = [
      `${ic.function}  (#${ic.position} in level ${ic.level}, order ${ic.order})`,
      ic.macro ? `${ic.macro}(${ic.macro_arg ?? ic.function}) at ${where}` : where,
      ic.section + (ic.object ? ` in ${ic.object}` : ""),
      ic.unresolved ? `not a symbol: ${ic.unresolved}` : ic.symbol,
    ].filter(Boolean).join("\n");
    r.append(h("span", "kc-t21-pos", String(ic.position)), fn, h("span", "kc-t21-macro", ic.macro ?? ""));
    r.addEventListener("click", () => this.go(i));
    this.rowEls[i] = r;
    return r;
  }

  private markCurrent(scroll: boolean): void {
    if (!this.list) return;
    this.list.querySelector(".kc-t21-row.kc-on")?.classList.remove("kc-on");
    const r = this.rowEls[this.current];
    if (!r) return;
    r.classList.add("kc-on");
    if (scroll && typeof r.scrollIntoView === "function") r.scrollIntoView({ block: "nearest" });
    const lv = this.model?.levelOf(this.current) ?? -1;
    this.chips?.querySelectorAll(".kc-t21-chip").forEach((c, j) => c.classList.toggle("kc-on", j === lv));
  }
}

/** The selection for an initcall: its symbol if the data knows it (or can load it), else its file. */
export function selectionFor(ic: Initcall, ctx: Pick<ShellContext, "data">): Selection {
  if (ic.symbol) return { kind: "symbol", id: ic.symbol };
  if (ic.file && ctx.data.hasPath(ic.file)) return { kind: "file", path: ic.file };
  return null;
}

function h(tag: string, cls: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
