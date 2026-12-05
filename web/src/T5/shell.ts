// The app shell: top bar, scene slot, inspector, optional side pane, status bar,
// Ctrl+K palette, keyboard map and view links. Framework-free DOM.

import "./shell.css";
import type { DataIndex } from "./data";
import { parentPath } from "./data";
import { h, inspectorModel, renderInspector } from "./inspector";
import { formatCombo, isTypingTarget, matches, parseCombo } from "./keymap";
import { buildItems, search, type PaletteItem, type SymbolName } from "./search";
import { sameSelection, Store } from "./store";
import type { Command, OverlaySlot, PaneSlot, ScenePick, SceneSlot, Selection, ShellContext, ViewId } from "./types";
import { VIEW_LABELS } from "./types";
import { formatLink, parseLink } from "./viewlink";

export interface ShellOptions {
  root: HTMLElement;
  data: DataIndex;
  /** Scenes per view. The "city" view should always have one (T4, or StubScene). */
  scenes: Partial<Record<ViewId, SceneSlot>>;
  panes?: PaneSlot[];
  overlays?: OverlaySlot[];
  /** Sync state with location.hash (default true). */
  hash?: boolean;
  /**
   * Load what a selection needs before it is shown (T18: T17's sharded index
   * loads a symbol's shard). Called for symbols the data doesn't have yet, and
   * for view links before they are checked against the data.
   */
  prepare?: (sel: Selection) => Promise<unknown>;
  /**
   * Every symbol's name for the palette (T18: T17's names index), loaded when the
   * palette first opens. Without it the palette lists data.allSymbols().
   */
  symbolNames?: () => Promise<readonly SymbolName[]>;
}

/** Convert a selection to what the scene highlights: symbols highlight their file. */
export function selectionToPick(sel: Selection, data: DataIndex): ScenePick | null {
  if (!sel) return null;
  if (sel.kind === "dir") return { kind: "dir", path: sel.path };
  if (sel.kind === "file") return { kind: "file", path: sel.path };
  const s = data.symbol(sel.id);
  return s ? { kind: "file", path: s.file } : null;
}

/** "Up" from a selection: symbol -> file -> dir -> parent dir. */
export function parentSelection(sel: Selection, data: DataIndex): Selection {
  if (!sel) return null;
  if (sel.kind === "symbol") {
    const s = data.symbol(sel.id);
    return s ? { kind: "file", path: s.file } : null;
  }
  const p = sel.kind === "file" ? data.file(sel.path)?.dir ?? parentPath(sel.path) : parentPath(sel.path);
  return p !== null && p !== undefined && data.dir(p) ? { kind: "dir", path: p } : null;
}

export class Shell implements ShellContext {
  readonly data: DataIndex;
  readonly store: Store;
  private opts: ShellOptions;
  private scenes = new Map<ViewId, SceneSlot>();
  private panes = new Map<string, PaneSlot>();
  private overlays = new Map<string, OverlaySlot>();
  private commands: Command[] = [];
  private active: SceneSlot | null = null;
  private activePane: PaneSlot | null = null;
  private sceneUnsubs: (() => void)[] = [];
  private items: PaletteItem[] | null = null;
  private paletteResults: PaletteItem[] = [];
  private paletteIdx = 0;
  private disposers: (() => void)[] = [];
  private applyingHash = false;
  private selectSeq = 0;
  private names: readonly SymbolName[] | null = null;
  private namesLoading: Promise<void> | null = null;

  // DOM
  private el!: {
    root: HTMLElement;
    crumbs: HTMLElement;
    views: HTMLElement;
    overlays: HTMLElement;
    slot: HTMLElement;
    host: HTMLElement;
    pane: HTMLElement;
    paneBody: HTMLElement;
    paneTitle: HTMLElement;
    insp: HTMLElement;
    status: Record<"kernel" | "data" | "sel" | "hover" | "scene", HTMLElement>;
    palette: HTMLElement;
    paletteInput: HTMLInputElement;
    paletteList: HTMLElement;
    help: HTMLElement;
    helpBody: HTMLElement;
    toast: HTMLElement;
  };

  constructor(opts: ShellOptions) {
    this.opts = opts;
    this.data = opts.data;
    this.store = new Store();
    for (const [v, s] of Object.entries(opts.scenes) as [ViewId, SceneSlot][]) this.scenes.set(v, s);
    for (const p of opts.panes ?? []) this.panes.set(p.id, p);
    for (const o of opts.overlays ?? []) this.overlays.set(o.id, o);
    this.build();
    this.registerBuiltinCommands();
    this.disposers.push(this.store.subscribe((s, prev) => this.onState(s, prev)));
    this.bindKeys();
    this.bindResize();
    if (opts.hash !== false) this.bindHash();
    this.renderViews();
    this.renderOverlays();
    this.mountScene(this.store.get().view);
    this.renderAll();
    this.startStatsPoll();
  }

  /* ---------- ShellContext ---------- */

  select(sel: Selection, opts: { focus?: boolean } = {}): void {
    const seq = ++this.selectSeq;
    if (sel?.kind === "symbol" && !this.data.symbol(sel.id) && this.opts.prepare) {
      // Not loaded yet (sharded data): load it, then select, unless another selection came first.
      void this.opts.prepare(sel).then(() => {
        if (seq === this.selectSeq) this.selectNow(sel, opts);
      }, (err: unknown) => this.toast("Could not load " + sel.id + ": " + String(err)));
      return;
    }
    this.selectNow(sel, opts);
  }

  private selectNow(sel: Selection, opts: { focus?: boolean }): void {
    this.store.set({ selection: sel });
    if (opts.focus) this.focusSelection();
  }

  scene(): SceneSlot | null {
    return this.active;
  }

  overlay(id: string): OverlaySlot | undefined {
    return this.overlays.get(id);
  }

  overlayHost(): HTMLElement {
    return this.el.host;
  }

  /**
   * The data under the shell changed (T17 shards or MAINTAINERS arrived):
   * re-render everything that reads it, without a new history step.
   */
  refreshData(): void {
    this.items = null;
    const sel = this.store.get().selection;
    this.active?.highlight(selectionToPick(sel, this.data));
    this.renderAll();
    this.activePane?.show(sel);
    if (this.store.get().palette) this.runSearch();
  }

  registerCommand(cmd: Command): () => void {
    this.commands.push(cmd);
    this.items = null;
    return () => {
      this.commands = this.commands.filter((c) => c !== cmd);
      this.items = null;
    };
  }

  /* ---------- registration after construction ---------- */

  registerScene(view: ViewId, scene: SceneSlot): void {
    const wasActive = this.store.get().view === view;
    if (wasActive) this.unmountScene();
    this.scenes.set(view, scene);
    this.renderViews();
    if (wasActive) this.mountScene(view);
  }

  registerPane(p: PaneSlot): void {
    this.panes.set(p.id, p);
    if (p.key) this.registerCommand(paneCommand(this, p));
    this.items = null;
  }

  registerOverlay(o: OverlaySlot): void {
    this.overlays.set(o.id, o);
    if (o.key) this.registerCommand(overlayCommand(this, o));
    this.renderOverlays();
  }

  destroy(): void {
    this.unmountScene();
    this.activePane?.unmount();
    for (const d of this.disposers) d();
    this.el.root.remove();
  }

  /* ---------- building the DOM ---------- */

  private build(): void {
    const root = h("div", "kc-shell");
    root.setAttribute("data-testid", "kc-shell");

    const top = h("header", "kc-top");
    const brand = h("div", "kc-brand");
    brand.append(h("span", "kc-brand-name", "Kernel City"), h("span", "kc-brand-sub", "developer mode"));
    const crumbs = h("nav", "kc-crumbs");
    crumbs.setAttribute("aria-label", "Selection path");
    const views = h("div", "kc-views");
    views.setAttribute("role", "tablist");
    const overlays = h("div", "kc-overlays");
    const searchBtn = h("button", "kc-search-btn");
    searchBtn.append(h("span", "", "Search files, symbols, commands"), h("kbd", "", formatCombo("Ctrl+K")));
    searchBtn.addEventListener("click", () => this.openPalette(""));
    const helpBtn = h("button", "kc-icon-btn", "?");
    helpBtn.title = "Keyboard map (?)";
    helpBtn.addEventListener("click", () => this.store.set({ help: true }));
    top.append(brand, crumbs, views, overlays, searchBtn, helpBtn);

    const main = h("main", "kc-main");
    const slot = h("div", "kc-scene");
    slot.setAttribute("data-testid", "kc-scene");
    // Overlay legends and panels (T18): over the scene, kept across view switches.
    const host = h("div", "kc-overlay-host");
    host.setAttribute("data-testid", "kc-overlay-host");
    const pane = h("aside", "kc-pane");
    pane.hidden = true;
    const paneHead = h("header", "kc-pane-head");
    const paneTitle = h("span", "", "");
    const paneClose = h("button", "kc-icon-btn", "x");
    paneClose.title = "Close pane";
    paneClose.addEventListener("click", () => this.store.set({ pane: null }));
    paneHead.append(paneTitle, paneClose);
    const paneBody = h("div", "kc-pane-body");
    pane.append(paneHead, paneBody);
    const insp = h("aside", "kc-inspector");
    insp.setAttribute("data-testid", "kc-inspector");
    main.append(slot, pane, insp);

    const statusBar = h("footer", "kc-status");
    const status = {
      kernel: h("span", "kc-st"),
      data: h("span", "kc-st"),
      sel: h("span", "kc-st kc-st-grow"),
      hover: h("span", "kc-st kc-st-dim"),
      scene: h("span", "kc-st kc-st-dim"),
    };
    statusBar.append(status.kernel, status.data, status.sel, status.hover, status.scene);

    const palette = h("div", "kc-modal kc-palette");
    palette.hidden = true;
    palette.setAttribute("role", "dialog");
    palette.setAttribute("aria-label", "Command palette");
    const pbox = h("div", "kc-modal-box");
    const paletteInput = h("input", "kc-palette-input") as HTMLInputElement;
    paletteInput.placeholder = "Type a file, a symbol (@name), a directory (/path) or a command (>)";
    paletteInput.setAttribute("aria-label", "Search");
    const paletteList = h("ul", "kc-palette-list");
    paletteList.setAttribute("role", "listbox");
    pbox.append(paletteInput, paletteList);
    palette.append(pbox);
    palette.addEventListener("mousedown", (e) => {
      if (e.target === palette) this.store.set({ palette: false });
    });
    paletteInput.addEventListener("input", () => this.runSearch());
    paletteInput.addEventListener("keydown", (e) => this.paletteKey(e));

    const help = h("div", "kc-modal kc-help");
    help.hidden = true;
    help.setAttribute("role", "dialog");
    help.setAttribute("aria-label", "Keyboard map");
    const hbox = h("div", "kc-modal-box");
    const helpBody = h("div", "kc-help-body");
    hbox.append(h("h2", "", "Keyboard map"), helpBody);
    help.append(hbox);
    help.addEventListener("mousedown", (e) => {
      if (e.target === help) this.store.set({ help: false });
    });

    const toast = h("div", "kc-toast");
    toast.hidden = true;

    root.append(top, main, statusBar, palette, help, toast);
    this.opts.root.replaceChildren(root);
    this.el = {
      root, crumbs, views, overlays, slot, host, pane, paneBody, paneTitle, insp, status,
      palette, paletteInput, paletteList, help, helpBody, toast,
    };
  }

  /* ---------- commands and keys ---------- */

  private registerBuiltinCommands(): void {
    const st = () => this.store.get();
    const add = (c: Command) => this.registerCommand(c);
    add({ id: "palette", title: "Open command palette", key: "Ctrl+K", group: "General", global: true, run: () => this.openPalette("") });
    add({ id: "palette-slash", title: "Search files", key: "/", group: "General", run: () => this.openPalette("") });
    add({ id: "help", title: "Show keyboard map", key: "?", group: "General", run: () => this.store.set({ help: !st().help }) });
    add({
      id: "escape", title: "Close dialog, or clear selection", key: "Escape", group: "General", global: true,
      run: () => {
        if (st().palette) this.store.set({ palette: false });
        else if (st().help) this.store.set({ help: false });
        else if (st().pane) this.store.set({ pane: null });
        else this.store.set({ selection: null });
      },
    });
    (["city", "map", "graph"] as ViewId[]).forEach((v, i) =>
      add({
        id: "view-" + v, title: "View: " + VIEW_LABELS[v], key: String(i + 1), group: "Views",
        enabled: () => this.scenes.has(v), run: () => this.setView(v),
      }),
    );
    add({ id: "focus", title: "Fly to selection", key: "F", group: "Navigate", enabled: () => !!st().selection, run: () => this.focusSelection() });
    add({ id: "home", title: "Show whole city", key: "H", group: "Navigate", run: () => this.active?.home() });
    add({
      id: "up", title: "Go up (function, file, directory)", key: "U", group: "Navigate",
      enabled: () => !!st().selection, run: () => this.select(parentSelection(st().selection, this.data), { focus: true }),
    });
    add({ id: "back", title: "Back", key: "Alt+ArrowLeft", group: "Navigate", run: () => history.back() });
    add({ id: "forward", title: "Forward", key: "Alt+ArrowRight", group: "Navigate", run: () => history.forward() });
    add({ id: "inspector", title: "Toggle inspector", key: "I", group: "Panels", run: () => this.store.set({ inspector: !st().inspector }) });
    add({ id: "copy-link", title: "Copy link to this view", key: "C", group: "Panels", run: () => this.copyLink() });
    for (const p of this.panes.values()) add(paneCommand(this, p));
    for (const o of this.overlays.values()) add(overlayCommand(this, o));
  }

  private bindKeys(): void {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      const typing = isTypingTarget(e.target);
      for (const c of this.commands) {
        if (!c.key) continue;
        if (typing && !c.global) continue;
        if (!matches(parseCombo(c.key), e)) continue;
        // Inside the palette, Escape is handled by the input's own handler.
        if (c.id === "escape" && st().palette && typing) return;
        // A disabled command doesn't swallow the key (T18).
        if (c.enabled && !c.enabled()) continue;
        e.preventDefault();
        c.run();
        return;
      }
    };
    const st = () => this.store.get();
    window.addEventListener("keydown", onKey);
    this.disposers.push(() => window.removeEventListener("keydown", onKey));
  }

  /* ---------- state -> DOM ---------- */

  private onState(s: ReturnType<Store["get"]>, prev: ReturnType<Store["get"]>): void {
    if (s.view !== prev.view) {
      this.unmountScene();
      this.mountScene(s.view);
      this.renderViews();
    }
    if (!sameSelection(s.selection, prev.selection)) {
      this.active?.highlight(selectionToPick(s.selection, this.data));
      this.renderCrumbs();
      this.renderInspector();
      this.activePane?.show(s.selection);
    }
    if (s.inspector !== prev.inspector) {
      this.el.insp.hidden = !s.inspector;
      this.resizeScene();
    }
    if (s.pane !== prev.pane) this.applyPane(s.pane);
    if (s.overlays !== prev.overlays) {
      for (const [id, o] of this.overlays) {
        const on = !!s.overlays[id];
        if (on !== !!prev.overlays[id]) o.setEnabled(on, this);
      }
      this.renderOverlays();
    }
    if (s.palette !== prev.palette) {
      this.el.palette.hidden = !s.palette;
      if (s.palette) {
        this.el.paletteInput.focus();
        this.el.paletteInput.select();
        this.runSearch();
      }
    }
    if (s.help !== prev.help) {
      this.el.help.hidden = !s.help;
      if (s.help) this.renderHelp();
    }
    if (s.hover !== prev.hover || !sameSelection(s.selection, prev.selection)) this.renderStatus();
    this.writeHash(s, prev);
  }

  private renderAll(): void {
    this.renderCrumbs();
    this.renderInspector();
    this.renderStatus();
  }

  private renderCrumbs(): void {
    const sel = this.store.get().selection;
    const c = this.el.crumbs;
    c.replaceChildren();
    const home = h("a", "kc-crumb", "linux");
    home.setAttribute("href", "#");
    home.addEventListener("click", (e) => {
      e.preventDefault();
      this.select(null);
      this.active?.home();
    });
    c.append(home);
    if (!sel) return;
    let path: string;
    let tail: string | null = null;
    if (sel.kind === "symbol") {
      const s = this.data.symbol(sel.id);
      if (!s) return;
      path = s.file;
      tail = s.name + "()";
    } else path = sel.path;
    const parts = path.split("/");
    for (let i = 0; i < parts.length; i++) {
      const p = parts.slice(0, i + 1).join("/");
      const target: Selection = this.data.dir(p) ? { kind: "dir", path: p } : this.data.file(p) ? { kind: "file", path: p } : null;
      c.append(h("span", "kc-crumb-sep", "/"));
      const a = h("a", "kc-crumb", parts[i]);
      if (target) {
        a.setAttribute("href", "#");
        a.addEventListener("click", (e) => {
          e.preventDefault();
          this.select(target, { focus: true });
        });
      }
      c.append(a);
    }
    if (tail) {
      c.append(h("span", "kc-crumb-sep", ":"));
      c.append(h("span", "kc-crumb kc-crumb-sym", tail));
    }
  }

  private renderInspector(): void {
    renderInspector(this.el.insp, inspectorModel(this.store.get().selection, this.data), (sel) => this.select(sel, { focus: true }));
  }

  private renderViews(): void {
    const cur = this.store.get().view;
    this.el.views.replaceChildren();
    (Object.keys(VIEW_LABELS) as ViewId[]).forEach((v, i) => {
      const b = h("button", "kc-view-tab" + (v === cur ? " kc-on" : ""), VIEW_LABELS[v]) as HTMLButtonElement;
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(v === cur));
      const has = this.scenes.has(v);
      b.disabled = !has;
      b.title = has ? `${VIEW_LABELS[v]} (${i + 1})` : `${VIEW_LABELS[v]}: not available yet`;
      b.addEventListener("click", () => this.setView(v));
      this.el.views.append(b);
    });
  }

  private renderOverlays(): void {
    const on = this.store.get().overlays;
    this.el.overlays.replaceChildren();
    for (const o of this.overlays.values()) {
      const b = h("button", "kc-ov" + (on[o.id] ? " kc-on" : ""), o.label);
      b.setAttribute("aria-pressed", String(!!on[o.id]));
      if (o.key) b.title = `${o.label} (${formatCombo(o.key)})`;
      b.addEventListener("click", () => this.toggleOverlay(o.id));
      this.el.overlays.append(b);
    }
    this.el.overlays.hidden = this.overlays.size === 0;
  }

  private renderStatus(): void {
    const k = this.data.kernel;
    const st = this.el.status;
    st.kernel.textContent = `Linux ${k.version} @ ${k.commit.slice(0, 12)}`;
    st.kernel.title = k.describe ?? k.commit;
    const b = this.data.build;
    const ex = this.data.symbolsDoc?.build.extractor;
    st.data.textContent = `${this.data.source}${ex ? " (" + ex + ")" : ""} | ${this.data.allFiles().length} files` + (b ? ` | ${b.arch} ${b.config}` : "");
    const sel = this.store.get().selection;
    st.sel.textContent = sel ? "Selected: " + describe(sel, this.data) : "Nothing selected";
    const hv = this.store.get().hover;
    st.hover.textContent = hv ? (hv.kind === "dir" ? hv.path + "/" : hv.path) + hoverDetail(hv, this.data) : "";
  }

  private startStatsPoll(): void {
    const tick = () => {
      const s = this.active?.stats?.();
      this.el.status.scene.textContent = s
        ? [s.fps !== undefined ? `${s.fps} fps` : "", s.objects !== undefined ? `${s.objects} ${s.objectsLabel ?? "buildings"}` : "", s.note ?? ""].filter(Boolean).join(" | ")
        : "";
    };
    tick();
    const id = window.setInterval(tick, 1000);
    this.disposers.push(() => window.clearInterval(id));
  }

  private renderHelp(): void {
    const groups = new Map<string, Command[]>();
    for (const c of this.commands) {
      if (!c.key) continue;
      const g = c.group ?? "Other";
      groups.set(g, [...(groups.get(g) ?? []), c]);
    }
    const body = this.el.helpBody;
    body.replaceChildren();
    for (const [g, cmds] of groups) {
      const sec = h("section", "kc-help-sec");
      sec.append(h("h3", "", g));
      const dl = h("dl", "");
      for (const c of cmds) {
        const dt = h("dt", "");
        dt.append(h("kbd", "", formatCombo(c.key!)));
        dl.append(dt, h("dd", c.enabled && !c.enabled() ? "kc-dim" : "", c.title));
      }
      sec.append(dl);
      body.append(sec);
    }
    const tip = h("p", "kc-help-tip", "In the palette: @name searches functions, /path searches files and directories, > lists commands.");
    body.append(tip);
  }

  /* ---------- scene ---------- */

  private mountScene(view: ViewId): void {
    const s = this.scenes.get(view) ?? this.scenes.get("city") ?? null;
    if (!s) return;
    this.active = s;
    s.mount(this.el.slot);
    this.el.slot.append(this.el.host); // after the scene's canvas, so it stays on top
    s.attach?.(this);
    this.resizeScene();
    s.setLayout(this.data.layout);
    s.highlight(selectionToPick(this.store.get().selection, this.data));
    this.sceneUnsubs.push(
      s.onPick((p) => this.select(p ? { kind: p.kind, path: p.path } : null)),
    );
    if (s.onHover) this.sceneUnsubs.push(s.onHover((p) => this.store.set({ hover: p })));
    // Overlays that are on get a chance to attach to the new scene.
    const on = this.store.get().overlays;
    for (const [id, o] of this.overlays) if (on[id]) o.setEnabled(true, this);
  }

  private unmountScene(): void {
    for (const u of this.sceneUnsubs) u();
    this.sceneUnsubs = [];
    this.active?.unmount();
    this.active = null;
    this.el.slot.replaceChildren();
  }

  private resizeScene(): void {
    const r = this.el.slot.getBoundingClientRect();
    this.active?.resize(Math.round(r.width), Math.round(r.height));
  }

  private bindResize(): void {
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => this.resizeScene());
      ro.observe(this.el.slot);
      this.disposers.push(() => ro.disconnect());
    } else {
      const f = () => this.resizeScene();
      window.addEventListener("resize", f);
      this.disposers.push(() => window.removeEventListener("resize", f));
    }
  }

  private focusSelection(): void {
    const p = selectionToPick(this.store.get().selection, this.data);
    if (p) this.active?.focus(p);
  }

  setView(v: ViewId): void {
    if (this.scenes.has(v)) this.store.set({ view: v });
  }

  toggleOverlay(id: string): void {
    const cur = this.store.get().overlays;
    this.store.set({ overlays: { ...cur, [id]: !cur[id] } });
  }

  togglePane(id: string): void {
    this.store.set({ pane: this.store.get().pane === id ? null : id });
  }

  private applyPane(id: string | null): void {
    this.activePane?.unmount();
    this.activePane = null;
    this.el.paneBody.replaceChildren();
    const p = id ? this.panes.get(id) : undefined;
    this.el.pane.hidden = !p;
    if (p) {
      this.activePane = p;
      this.el.paneTitle.textContent = p.title;
      p.mount(this.el.paneBody, this);
      p.show(this.store.get().selection);
    }
    this.resizeScene();
  }

  /* ---------- palette ---------- */

  openPalette(q: string): void {
    this.el.paletteInput.value = q;
    this.store.set({ palette: true, help: false });
  }

  private runSearch(): void {
    if (this.opts.symbolNames && !this.namesLoading) {
      this.namesLoading = this.opts.symbolNames().then(
        (n) => {
          this.names = n;
          this.items = null;
          if (this.store.get().palette) this.runSearch();
        },
        (err: unknown) => console.error("palette: symbol names failed to load", err),
      );
    }
    this.items ??= buildItems(this.data, this.commands.filter((c) => c.id !== "palette" && c.id !== "palette-slash"), this.names ?? undefined);
    this.paletteResults = search(this.items, this.el.paletteInput.value);
    this.paletteIdx = 0;
    this.renderPaletteList();
  }

  private renderPaletteList(): void {
    const ul = this.el.paletteList;
    ul.replaceChildren();
    if (!this.paletteResults.length) {
      ul.append(h("li", "kc-pal-empty", this.opts.symbolNames && !this.names ? "Loading symbol names..." : "No match in the loaded data."));
      return;
    }
    this.paletteResults.forEach((it, i) => {
      const li = h("li", "kc-pal-item" + (i === this.paletteIdx ? " kc-on" : ""));
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(i === this.paletteIdx));
      li.append(h("span", "kc-pal-kind kc-k-" + it.kind, KIND_LABEL[it.kind]));
      li.append(h("span", "kc-pal-label", it.label));
      li.append(h("span", "kc-pal-detail", it.kind === "command" && it.detail ? formatCombo(it.detail) : it.detail));
      li.addEventListener("mousemove", () => {
        if (this.paletteIdx !== i) {
          this.paletteIdx = i;
          this.renderPaletteList();
        }
      });
      li.addEventListener("mousedown", (e) => {
        e.preventDefault();
        this.choose(it);
      });
      ul.append(li);
    });
    (ul.children[this.paletteIdx] as HTMLElement | undefined)?.scrollIntoView?.({ block: "nearest" });
  }

  private paletteKey(e: KeyboardEvent): void {
    const n = this.paletteResults.length;
    if (e.key === "ArrowDown" || (e.key === "n" && e.ctrlKey)) {
      e.preventDefault();
      this.paletteIdx = n ? (this.paletteIdx + 1) % n : 0;
      this.renderPaletteList();
    } else if (e.key === "ArrowUp" || (e.key === "p" && e.ctrlKey)) {
      e.preventDefault();
      this.paletteIdx = n ? (this.paletteIdx - 1 + n) % n : 0;
      this.renderPaletteList();
    } else if (e.key === "Enter") {
      e.preventDefault();
      const it = this.paletteResults[this.paletteIdx];
      if (it) this.choose(it);
    } else if (e.key === "Escape") {
      e.preventDefault();
      this.store.set({ palette: false });
    }
  }

  private choose(it: PaletteItem): void {
    this.store.set({ palette: false });
    if (it.kind === "command") {
      if (!it.command.enabled || it.command.enabled()) it.command.run();
    } else this.select(it.sel, { focus: true });
  }

  /* ---------- view links ---------- */

  private link(): string {
    const s = this.store.get();
    return formatLink({
      view: s.view,
      selection: s.selection,
      pane: s.pane,
      overlays: Object.keys(s.overlays).filter((k) => s.overlays[k]),
    });
  }

  private copyLink(): void {
    const url = location.href.split("#")[0] + this.link();
    const done = () => this.toast("Link copied: " + this.link());
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done, () => this.toast(url));
    else this.toast(url);
  }

  private toast(msg: string): void {
    const t = this.el.toast;
    t.textContent = msg;
    t.hidden = false;
    window.clearTimeout((t as unknown as { _t?: number })._t);
    (t as unknown as { _t?: number })._t = window.setTimeout(() => (t.hidden = true), 2500);
  }

  private bindHash(): void {
    const apply = () => {
      // Sharded data: load the linked selection's shard first, then check it (T18).
      const raw = parseLink(location.hash, () => true).selection;
      if (raw && this.opts.prepare && !(raw.kind === "symbol" ? this.data.symbol(raw.id) : true)) {
        const hash = location.hash;
        void this.opts.prepare(raw).then(() => {
          if (location.hash === hash) applyNow();
        }, () => applyNow());
        return;
      }
      applyNow();
    };
    const applyNow = () => {
      const v = parseLink(location.hash, (kind, key) =>
        kind === "symbol" ? !!this.data.symbol(key) : kind === "file" ? !!this.data.file(key) : !!this.data.dir(key),
      );
      this.applyingHash = true;
      const patch: Partial<ReturnType<Store["get"]>> = { selection: v.selection };
      if (v.view && this.scenes.has(v.view)) patch.view = v.view;
      patch.pane = v.pane && this.panes.has(v.pane) ? v.pane : null;
      const ov: Record<string, boolean> = {};
      for (const id of v.overlays ?? []) if (this.overlays.has(id)) ov[id] = true;
      patch.overlays = ov;
      this.store.set(patch);
      this.applyingHash = false;
      if (v.selection) queueMicrotask(() => this.focusSelection());
    };
    window.addEventListener("hashchange", apply);
    this.disposers.push(() => window.removeEventListener("hashchange", apply));
    if (location.hash.length > 1) apply();
  }

  private writeHash(s: ReturnType<Store["get"]>, prev: ReturnType<Store["get"]>): void {
    if (this.opts.hash === false || this.applyingHash) return;
    const next = this.link();
    if (location.hash === next || (next === "#view=city" && !location.hash)) return;
    // A new selection or view is a history step; overlay/pane toggles replace.
    const step = !sameSelection(s.selection, prev.selection) || s.view !== prev.view;
    if (step) history.pushState(null, "", next);
    else history.replaceState(null, "", next);
  }
}

const KIND_LABEL: Record<PaletteItem["kind"], string> = { file: "file", dir: "dir", symbol: "fn", command: "cmd" };

function describe(sel: Selection, data: DataIndex): string {
  if (!sel) return "";
  if (sel.kind === "dir") return sel.path + "/";
  if (sel.kind === "file") {
    const f = data.file(sel.path);
    return f ? `${f.path} (${f.lines} lines)` : sel.path;
  }
  const s = data.symbol(sel.id);
  return s ? `${s.name}() in ${s.file}:${s.start_line}` : sel.id;
}

function hoverDetail(p: ScenePick, data: DataIndex): string {
  if (p.kind === "file") {
    const f = data.file(p.path);
    return f ? `  ${f.lines} lines` : "";
  }
  const d = data.dir(p.path);
  return d ? `  ${d.files} files` : "";
}

function paneCommand(shell: Shell, p: PaneSlot): Command {
  return { id: "pane-" + p.id, title: "Toggle " + p.title, key: p.key, group: "Panels", run: () => shell.togglePane(p.id) };
}

function overlayCommand(shell: Shell, o: OverlaySlot): Command {
  return { id: "overlay-" + o.id, title: "Overlay: " + o.label, key: o.key, group: "Overlays", run: () => shell.toggleOverlay(o.id) };
}

export function createShell(opts: ShellOptions): Shell {
  return new Shell(opts);
}

