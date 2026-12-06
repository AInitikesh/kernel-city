// T22 "Drivers" pane for T5's shell (PaneSlot "drivers", key V).
//
//   nothing selected   totals, drivers per bus, device trees and their matches
//   a file             the drivers it defines
//   a directory        the drivers under it
//   a function         drivers whose probe/remove/shutdown or init function it is,
//                      else the bus it belongs to (platform_probe, really_probe's callers...)
//   a driver (click)   bus, name, compatible strings, ACPI/id tables, device tree nodes it
//                      matches, probe/remove/shutdown, registration, and the driver flow:
//                      initcall -> init -> *_driver_register -> core -> match / probe
//
// Clicking a function or file in the pane selects it in the shell (city, map, graph and
// source pane follow) while the pane keeps showing the driver, with that step marked.
// "Call graph" selects the probe function and switches to the Call graph view (T11),
// where the driver-model edge from the bus dispatcher shows as a dashed edge.

import type { Driver, DriversDoc, SymbolId } from "../shared/contracts";
import type { PaneSlot, Selection, ShellContext } from "../T5/types";
import { DriverIndex, driverLabel, symName, type Flow, type Step } from "./model";
import { PANE_CSS } from "./style";

export type DriversLoader = () => Promise<DriversDoc | null>;

type View = { kind: "auto" } | { kind: "driver"; id: string } | { kind: "bus"; id: string } | { kind: "search"; q: string } | { kind: "tree"; id: string };

const MAX_LIST = 300;

export class DriversPane implements PaneSlot {
  readonly id = "drivers";
  readonly title = "Drivers";
  readonly key = "V";
  index: DriverIndex | null = null;
  error: string | null = null;
  private el: HTMLElement | null = null;
  private body: HTMLElement | null = null;
  private input: HTMLInputElement | null = null;
  private ctx: ShellContext | null = null;
  private sel: Selection = null;
  private view: View = { kind: "auto" };
  /** A selection made from inside the pane: the pane keeps its view when it arrives. */
  private keepFor: Selection = null;
  private loading: Promise<void> | null = null;
  private offCmd: (() => void) | null = null;

  constructor(private load: DriversLoader) {}

  mount(el: HTMLElement, ctx: ShellContext): void {
    this.el = el;
    this.ctx = ctx;
    injectStyle();
    const root = h("div", "kc-t22");
    root.dataset.testid = "kc-t22-pane";
    const bar = h("div", "kc-t22-bar");
    const input = document.createElement("input");
    input.type = "search";
    input.placeholder = "Filter drivers: name, compatible, file";
    input.className = "kc-t22-search";
    input.addEventListener("input", () => {
      this.view = input.value.trim() ? { kind: "search", q: input.value } : { kind: "auto" };
      this.render();
    });
    const home = button("Overview", () => { input.value = ""; this.view = { kind: "auto" }; this.sel = null; this.render(true); });
    bar.append(input, home);
    this.body = h("div", "kc-t22-body");
    root.append(bar, this.body);
    el.append(root);
    this.input = input;
    this.offCmd = ctx.registerCommand({
      id: "drivers-graph", title: "Drivers: show the driver's probe in the call graph", key: "Shift+V", group: "Drivers",
      enabled: () => this.view.kind === "driver",
      run: () => { if (this.view.kind === "driver") this.openGraph(this.view.id); },
    });
    this.ensure();
    this.render();
  }

  unmount(): void {
    this.offCmd?.();
    this.offCmd = null;
    this.el?.replaceChildren();
    this.el = this.body = this.input = null;
    this.ctx = null;
  }

  show(sel: Selection): void {
    // Same selection again (refreshData, shard arrival): keep the current view.
    const same = sameSel(this.sel, sel);
    this.sel = sel;
    const keep = same || (this.keepFor !== null && sameSel(this.keepFor, sel));
    this.keepFor = null;
    if (!keep && this.view.kind !== "search") this.view = { kind: "auto" };
    this.render();
  }

  /** Open a driver's detail (tests, deep links). */
  openDriver(id: string): void {
    this.view = { kind: "driver", id };
    this.render();
  }

  private ensure(): Promise<void> {
    this.loading ??= this.load().then(
      (doc) => {
        if (doc) this.index = new DriverIndex(doc);
        else this.error = "No drivers document in this data (make drivers-T22, then make package-T17).";
        this.render();
      },
      (err) => { this.error = "Drivers failed to load: " + String(err); this.render(); },
    );
    return this.loading;
  }

  /** Loaded and rendered (tests). */
  ready(): Promise<void> { return this.ensure(); }

  private select(sel: Selection): void {
    this.keepFor = sel;
    this.ctx?.select(sel);
  }

  private openGraph(id: string): void {
    const d = this.index?.byId.get(id);
    if (!d?.probe || !this.ctx) return;
    this.select({ kind: "symbol", id: d.probe });
    (this.ctx as unknown as { setView?: (v: string) => void }).setView?.("graph");
  }

  private render(scrollTop = false): void {
    const body = this.body;
    if (!body) return;
    body.replaceChildren();
    delete body.dataset.driver;
    if (this.error) return void body.append(p(this.error, "kc-t22-empty"));
    const ix = this.index;
    if (!ix) return void body.append(p("Loading drivers...", "kc-t22-empty"));
    const v = this.view;
    if (v.kind === "driver") this.renderDriver(body, ix, v.id);
    else if (v.kind === "bus") this.renderBus(body, ix, v.id);
    else if (v.kind === "tree") this.renderTree(body, ix, v.id);
    else if (v.kind === "search") this.renderList(body, ix.search(v.q, MAX_LIST), `Drivers matching "${v.q.trim()}"`);
    else this.renderAuto(body, ix);
    if (scrollTop) body.scrollTop = 0;
  }

  private renderAuto(body: HTMLElement, ix: DriverIndex): void {
    const sel = this.sel;
    if (sel?.kind === "file") {
      const ds = ix.byFile.get(sel.path) ?? [];
      if (ds.length === 1) return this.autoDriver(body, ix, ds[0]!.id);
      return this.renderList(body, ds, `Drivers defined in ${sel.path}`, "This file defines no driver structure.");
    }
    if (sel?.kind === "dir") return this.renderList(body, ix.under(sel.path), `Drivers under ${sel.path}/`, "No driver structures under this directory.");
    if (sel?.kind === "symbol") {
      const ds = ix.bySymbol.get(sel.id) ?? [];
      if (ds.length === 1) return this.autoDriver(body, ix, ds[0]!.id);
      if (ds.length) return this.renderList(body, ds, `Drivers using ${symName(sel.id)}()`);
      const b = ix.busBySymbol.get(sel.id);
      if (b) return this.renderBus(body, ix, b.id);
      const file = sel.id.slice(0, sel.id.lastIndexOf(":"));
      const inFile = ix.byFile.get(file) ?? [];
      return this.renderList(body, inFile, `Drivers in ${file}`, `${symName(sel.id)}() is not a driver callback, and its file defines no driver.`);
    }
    this.renderSummary(body, ix);
  }

  /** A selection that names one driver: show it, and keep it while the user follows its links. */
  private autoDriver(body: HTMLElement, ix: DriverIndex, id: string): void {
    this.view = { kind: "driver", id };
    this.renderDriver(body, ix, id);
  }

  private renderSummary(body: HTMLElement, ix: DriverIndex): void {
    const doc = ix.doc;
    const st = (doc.generated_by.stats ?? {}) as Record<string, number>;
    body.append(h("h2", "kc-t22-title", "Driver model"),
      p(`${doc.drivers.length} driver structures, ${doc.buses.length} buses, ${doc.build.arch} ${doc.build.config}. ` +
        `${st.driver_model_edges_added ?? "?"} driver-model edges (bus dispatcher to each driver's callbacks, dashed, unconfirmed).`, "kc-t22-sub"));
    const sec = section(body, "Drivers per bus");
    const ul = h("ul", "kc-t22-items");
    for (const [bus, n] of ix.busCounts().slice(0, 40)) {
      const li = h("li");
      const b = ix.buses.get(bus);
      li.append(b ? link(bus, () => { this.view = { kind: "bus", id: bus }; this.render(true); }) : text(bus), detail(String(n)));
      ul.append(li);
    }
    sec.append(ul);
    const trees = doc.devicetrees ?? [];
    const ts = section(body, "Device trees");
    if (!trees.length) ts.append(p("No device tree matched yet (drivers.py dt).", "kc-t22-empty"));
    for (const t of trees) {
      const s = t.stats ?? {};
      const li = h("div", "kc-t22-tree");
      li.append(link(t.title, () => { this.view = { kind: "tree", id: t.id }; this.render(true); }),
        p(`${s.enabled ?? 0} enabled nodes with compatible: ${s.matched_driver ?? 0} matched by a driver, ` +
          `${s.matched_of_declare ?? 0} by early OF init, ${s.amba_runtime ?? 0} AMBA (peripheral id at run time), ` +
          `${s.unmatched ?? 0} unmatched. ${s.drivers_matched ?? 0} of ${s.drivers_with_of_match ?? 0} drivers with an of_match_table match a node.`, "kc-t22-sub"));
      ts.append(li);
    }
    body.append(p("Select a file, directory or function, or filter above. Shift+V on a driver opens its probe in the call graph.", "kc-t22-hint"));
  }

  private renderList(body: HTMLElement, ds: Driver[], title: string, empty = "No drivers."): void {
    body.append(h("h2", "kc-t22-title", title));
    if (!ds.length) return void body.append(p(empty, "kc-t22-empty"));
    body.append(p(`${ds.length} driver${ds.length === 1 ? "" : "s"}${ds.length > MAX_LIST ? `, first ${MAX_LIST} shown` : ""}`, "kc-t22-sub"));
    const ul = h("ul", "kc-t22-items");
    for (const d of ds.slice(0, MAX_LIST)) {
      const li = h("li");
      li.append(link(driverLabel(d), () => this.openDriver(d.id)), detail(`${d.struct} · ${d.build}${d.module ? " " + d.module : ""}`));
      ul.append(li);
    }
    body.append(ul);
  }

  private renderBus(body: HTMLElement, ix: DriverIndex, id: string): void {
    const b = ix.buses.get(id);
    if (!b) return void body.append(p(`Unknown bus ${id}`, "kc-t22-empty"));
    body.append(h("h2", "kc-t22-title", `${b.name} bus`), p(`${b.var} · ${b.file}:${b.line}`, "kc-t22-sub"));
    const rows = section(body, "bus_type callbacks");
    const dl = h("dl", "kc-t22-rows");
    for (const k of ["match", "probe", "remove", "shutdown"] as const) row(dl, k, b[k] ? this.symLink(b[k]!) : text("—"));
    rows.append(dl);
    const disp = b.dispatch ?? {};
    const ds = section(body, "Dispatch");
    const dl2 = h("dl", "kc-t22-rows");
    for (const [k, lst] of Object.entries(disp)) {
      const span = h("span");
      lst.forEach((s, i) => { if (i) span.append(text(", ")); span.append(this.symLink(s)); });
      row(dl2, k.replace("_", " "), span);
    }
    if ((b.register ?? []).length) {
      const span = h("span");
      b.register!.forEach((s, i) => { if (i) span.append(text(", ")); span.append(this.symLink(s)); });
      row(dl2, "register", span);
    }
    ds.append(dl2);
    this.renderList(body, ix.doc.drivers.filter((d) => d.bus === id), `Drivers on the ${b.name} bus`);
  }

  private renderTree(body: HTMLElement, ix: DriverIndex, id: string): void {
    const t = (ix.doc.devicetrees ?? []).find((x) => x.id === id);
    if (!t) return void body.append(p(`Unknown device tree ${id}`, "kc-t22-empty"));
    body.append(h("h2", "kc-t22-title", t.title), p(`${t.model ?? ""} · ${t.nodes.length} nodes with compatible · ${t.source}`, "kc-t22-sub"));
    const ul = h("ul", "kc-t22-items kc-t22-nodes");
    for (const n of t.nodes) {
      const li = h("li", n.status === "okay" ? "" : "kc-t22-off");
      li.append(h("span", "kc-t22-mono", n.path), detail(n.compatible.join(", ")));
      const m = n.match;
      const res = h("div", "kc-t22-match");
      if (!m) res.append(text(n.status === "okay" ? "no driver in this build" : `status ${n.status}`));
      else if (m.by === "driver") {
        res.append(text(`"${m.compatible}" → `));
        (m.drivers ?? []).forEach((did, i) => { const d = ix.byId.get(did); if (i) res.append(text(", ")); res.append(d ? link(driverLabel(d), () => this.openDriver(d.id)) : text(did)); });
      } else if (m.by === "of_declare") {
        res.append(text(`"${m.compatible}" → early OF init `));
        (m.of_declare ?? []).forEach((k, i) => { const o = ix.doc.of_declare?.[k]; if (!o) return; if (i) res.append(text(", ")); res.append(o.init ? this.symLink(o.init) : text(o.name), text(o.macro ? ` (${o.macro})` : "")); });
      } else res.append(text(`AMBA device: matched at run time by peripheral id (${(m.drivers ?? []).length} amba drivers in this build)`));
      li.append(res);
      ul.append(li);
    }
    body.append(ul);
  }

  private renderDriver(body: HTMLElement, ix: DriverIndex, id: string): void {
    const d = ix.byId.get(id);
    if (!d) return void body.append(p(`Unknown driver ${id}`, "kc-t22-empty"));
    const cur = this.sel?.kind === "symbol" ? this.sel.id : null;
    body.dataset.driver = d.id;
    const head = h("div", "kc-t22-head");
    head.append(h("h2", "kc-t22-title", driverLabel(d)));
    const sub = h("div", "kc-t22-sub");
    sub.append(text(`${d.struct} · `), link(`${d.file}:${d.line}`, () => this.select({ kind: "file", path: d.file })),
      text(` · ${d.build}${d.module ? " (" + d.module + ")" : ""}`));
    head.append(sub);
    if (d.probe) head.append(button("Call graph", () => this.openGraph(d.id), "Shift+V: select the probe function and open the Call graph view"));
    body.append(head);

    const facts = section(body, "Driver");
    const dl = h("dl", "kc-t22-rows");
    row(dl, "name", text(d.name ? `"${d.name}"` : "—"));
    const b = d.bus ? ix.buses.get(d.bus) : undefined;
    row(dl, "bus", b ? link(b.name, () => { this.view = { kind: "bus", id: b.id }; this.render(true); }) : text(d.bus ?? "unknown"));
    for (const k of ["probe", "remove", "shutdown"] as const) row(dl, k, d[k] ? this.symLink(d[k]!, cur) : text("—"));
    if (d.pm) row(dl, "pm", text(d.pm.var));
    facts.append(dl);

    const mt = section(body, "Match tables");
    const dl2 = h("dl", "kc-t22-rows");
    if (d.of_match) row(dl2, "of_match_table", tableCell(d.of_match.table, d.of_match.compatible ?? [], d.of_match.entries));
    if (d.acpi_match) row(dl2, "acpi_match_table", tableCell(d.acpi_match.table, d.acpi_match.ids ?? [], d.acpi_match.entries));
    if (d.id_table) row(dl2, "id_table", tableCell(`${d.id_table.table} (${d.id_table.struct ?? "?"})`, d.id_table.names ?? [], d.id_table.entries));
    if (!d.of_match && !d.acpi_match && !d.id_table) mt.append(p("No match table: matched by name, or bound explicitly.", "kc-t22-empty"));
    else mt.append(dl2);

    const dt = section(body, "Device tree nodes");
    const hits = ix.dtByDriver.get(d.id) ?? [];
    const trees = ix.doc.devicetrees ?? [];
    if (!trees.length) dt.append(p("No device tree in this data.", "kc-t22-empty"));
    else if (!hits.length) dt.append(p(d.of_match ? `No node in ${trees.map((t) => t.id).join(" or ")} matches its compatible strings.` : "No of_match_table, so no device tree match.", "kc-t22-empty"));
    else {
      const ul = h("ul", "kc-t22-items");
      const MAX_NODES = 6;
      for (const x of hits.slice(0, MAX_NODES)) {
        const li = h("li");
        li.append(h("span", "kc-t22-mono", x.node.path), detail(`${x.tree.id} · "${x.node.match?.compatible}"${x.node.status === "okay" ? "" : " · " + x.node.status}`));
        ul.append(li);
      }
      if (hits.length > MAX_NODES) ul.append(h("li", "kc-t22-detail", `... and ${hits.length - MAX_NODES} more nodes (${hits.length} in all)`));
      dt.append(ul);
    }

    const rs = section(body, "Registration");
    if (!d.registration.length) rs.append(p("No registration call found in the source.", "kc-t22-empty"));
    const ul = h("ul", "kc-t22-items");
    for (const r of d.registration) {
      const li = h("li");
      li.append(text(`${r.how} `), link(`${r.file}:${r.line}`, () => this.select({ kind: "file", path: r.file })),
        detail(`${r.from ? "from " + symName(r.from) + "()" : r.from_name + " (generated)"}${r.initcall ? " · " + r.initcall.macro : ""}`));
      ul.append(li);
    }
    rs.append(ul);

    this.renderFlow(body, ix.flow(d), cur);
  }

  private renderFlow(body: HTMLElement, f: Flow, cur: SymbolId | null): void {
    const sec = section(body, "Driver flow");
    sec.classList.add("kc-t22-flow");
    sec.dataset.testid = "kc-t22-flow";
    const part = (title: string, steps: Step[], cls: string) => {
      if (!steps.length) return;
      const box = h("div", "kc-t22-part " + cls);
      box.append(h("div", "kc-t22-part-title", title));
      const ol = h("ol", "kc-t22-steps");
      for (const s of steps) ol.append(this.stepEl(s, cur));
      box.append(ol);
      sec.append(box);
    };
    part("Registration", f.register, "reg");
    part("Driver core", f.core, "core");
    part("Bus match (does the driver fit the device?)", f.match, "match");
    part("Probe", f.probe, "probe");
    for (const g of f.gaps) sec.append(p("Gap: " + g, "kc-t22-gap"));
    sec.append(p("Solid: direct call. ~ callback passed as an argument. Dashed: through an ops table or driver-model dispatch, unconfirmed until a trace confirms it.", "kc-t22-hint"));
  }

  private stepEl(s: Step, cur: SymbolId | null): HTMLElement {
    const li = h("li", "kc-t22-step");
    const edge = s.edge ?? "";
    li.dataset.edge = edge;
    if (edge === "indirect" || edge === "driver-model") li.classList.add("kc-t22-dashed");
    if (edge === "callback") li.classList.add("kc-t22-callback");
    if (s.symbol && s.symbol === cur) li.classList.add("kc-t22-cur");
    if (s.symbol) li.append(this.symLink(s.symbol, cur));
    else if (s.file) li.append(link(s.label, () => this.select({ kind: "file", path: s.file! })), detail(`${s.file}:${s.line}`));
    else li.append(text(s.label));
    if (s.note) li.append(detail(s.note));
    return li;
  }

  private symLink(id: SymbolId, cur: SymbolId | null = null): HTMLElement {
    const a = link(symName(id) + "()", () => this.select({ kind: "symbol", id }));
    a.title = id;
    a.dataset.symbol = id;
    if (id === cur) a.classList.add("kc-t22-cur-link");
    return a;
  }
}

function sameSel(a: Selection, b: Selection): boolean {
  if (!a || !b) return a === b;
  if (a.kind !== b.kind) return false;
  return a.kind === "symbol" ? a.id === (b as { id: string }).id : a.path === (b as { path: string }).path;
}

/* ------------------------------------------------------------- DOM helpers */

function h(tag: string, cls = "", txt?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt !== undefined) e.textContent = txt;
  return e;
}
const text = (s: string) => document.createTextNode(s);
const p = (s: string, cls: string) => h("p", cls, s);
const detail = (s: string) => h("span", "kc-t22-detail", s);
function link(label: string, onClick: () => void): HTMLElement {
  const a = h("a", "kc-link kc-t22-link", label) as HTMLAnchorElement;
  a.href = "#";
  a.addEventListener("click", (ev) => { ev.preventDefault(); onClick(); });
  return a;
}
function button(label: string, onClick: () => void, title?: string): HTMLElement {
  const b = h("button", "kc-t22-btn", label) as HTMLButtonElement;
  b.type = "button";
  if (title) b.title = title;
  b.addEventListener("click", onClick);
  return b;
}
function section(parent: HTMLElement, title: string): HTMLElement {
  const s = h("section", "kc-t22-sec");
  s.append(h("h3", "", title));
  parent.append(s);
  return s;
}
function row(dl: HTMLElement, k: string, v: Node): void {
  const dd = h("dd");
  dd.append(v);
  dl.append(h("dt", "", k), dd);
}
function tableCell(name: string, strings: string[], entries?: number): HTMLElement {
  const span = h("span");
  span.append(h("span", "kc-t22-mono", name));
  if (strings.length) {
    const ul = h("ul", "kc-t22-strings");
    for (const s of strings.slice(0, 40)) ul.append(h("li", "kc-t22-mono", `"${s}"`));
    if (strings.length > 40) ul.append(h("li", "kc-t22-detail", `... ${strings.length - 40} more`));
    span.append(ul);
  } else if (entries !== undefined) span.append(detail(` ${entries} entries (numeric ids)`));
  return span;
}

let styled = false;
function injectStyle(): void {
  if (styled || typeof document === "undefined") return;
  styled = true;
  const st = document.createElement("style");
  st.dataset.kc = "t22";
  st.textContent = PANE_CSS;
  document.head.append(st);
}
