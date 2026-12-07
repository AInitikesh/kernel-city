// The app shell: top bar, scene slot, inspector, optional side pane, status bar,
// Ctrl+K palette, keyboard map and view links. Framework-free DOM.

import "../design/tokens.css";
import "../design/components.css";
import "./shell.css";
import "../design/panes.css";
import logoSvg from "../design/brand/logo.svg?raw";
import { icon, type IconName } from "../design/icons";
import { BottomSheet } from "../design/sheet";
import { currentTheme, onThemeChange, toggleTheme } from "../design/theme";
import { layoutFor, subsystemOf, type LayoutName } from "../design/tokens";
import type { DataIndex } from "./data";
import { parentPath } from "./data";
import { h, inspectorModel, renderInspector } from "./inspector";
import { formatCombo, isTypingTarget, matches, parseCombo } from "./keymap";
import { buildItems, search, type PaletteItem, type SymbolName } from "./search";
import { sameSelection, Store } from "./store";
import type { Command, OverlaySlot, PaneSlot, ScenePick, SceneSlot, Selection, ShellContext, SidePanel, ViewId } from "./types";
import { VIEW_LABELS } from "./types";
import { formatLink, parseLink } from "./viewlink";
import { browserEnv, fetchVisitors, formatVisitors } from "./visitors";

/** The author's Buy Me a Coffee page. */
export const SUPPORT_URL = "https://buymeacoffee.com/ernitikeshv";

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
  private visitorCount: number | null = null;
  private applyingHash = false;
  private selectSeq = 0;
  private names: readonly SymbolName[] | null = null;
  private namesLoading: Promise<void> | null = null;
  // T24: side panels (Tours), extra view-link keys, and how the next hash write lands.
  private sides = new Map<string, { p: SidePanel; btn: HTMLButtonElement }>();
  private openSide: string | null = null;
  private linkKeys = new Set<string>();
  private extras: Record<string, string> = {};
  private historyMode: "push" | "replace" | null = null;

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
    main: HTMLElement;
    actions: HTMLElement;
    dock: HTMLElement;
    dockTabs: HTMLElement;
    layers: HTMLElement;
    bottomViews: HTMLElement;
    themeBtn: HTMLElement;
    helpTitle: HTMLElement;
    layersBtn: HTMLElement;
    infoBtn: HTMLElement;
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
    this.applyLayout();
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

  /** True if a scene is registered for the view (T24's "Open in" links). */
  hasView(v: ViewId): boolean {
    return this.scenes.has(v);
  }

  /** A registered pane by id (T24 opens a driver in T22's pane). */
  pane(id: string): PaneSlot | undefined {
    return this.panes.get(id);
  }

  /**
   * Extra keys the view link carries (T24: tour, step). They are read back from
   * the hash on every hash change and written after the shell's own keys.
   */
  registerLinkKeys(keys: string[]): void {
    for (const k of keys) this.linkKeys.add(k);
    if (typeof location !== "undefined") this.extras = this.readExtras(location.hash);
  }

  /** The extra link keys in the current state (from the last hash or navigate). */
  linkExtras(): Record<string, string> {
    return { ...this.extras };
  }

  /**
   * Change state in one step (T24's tour runner): load a symbol's shard first if
   * needed, apply the patch, set the extra link keys, and write one history entry
   * ("push") or replace the current one ("replace"), whatever changed.
   */
  async navigate(patch: Partial<ReturnType<Store["get"]>>, opts: { extras?: Record<string, string> | null; history?: "push" | "replace" } = {}): Promise<void> {
    const sel = patch.selection;
    if (sel?.kind === "symbol" && !this.data.symbol(sel.id) && this.opts.prepare) {
      try { await this.opts.prepare(sel); } catch { /* dropped below if still unknown */ }
    }
    if (sel?.kind === "symbol" && !this.data.symbol(sel.id)) patch = { ...patch, selection: null };
    if (patch.view && !this.scenes.has(patch.view)) patch = { ...patch, view: this.store.get().view };
    if (patch.pane && !this.panes.has(patch.pane)) patch = { ...patch, pane: this.store.get().pane };
    if (patch.overlays) patch = { ...patch, overlays: Object.fromEntries(Object.entries(patch.overlays).filter(([id]) => this.overlays.has(id))) };
    ++this.selectSeq;
    if (opts.extras !== undefined) this.extras = opts.extras ? { ...opts.extras } : {};
    this.historyMode = opts.history ?? null;
    try {
      this.store.set(patch);
      if (this.opts.hash !== false && !this.applyingHash && typeof location !== "undefined") {
        const next = this.link();
        if (location.hash !== next) {
          if (this.historyMode === "push") history.pushState(null, "", next);
          else history.replaceState(null, "", next);
        }
      }
    } finally {
      this.historyMode = null;
    }
  }

  private readExtras(hash: string): Record<string, string> {
    const p = new URLSearchParams(hash.replace(/^#/, ""));
    const out: Record<string, string> = {};
    for (const k of this.linkKeys) {
      const v = p.get(k);
      if (v !== null) out[k] = v;
    }
    return out;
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

    // Top bar (T26): logo, crumbs, view tabs, search, theme, keyboard map; on phones
    // it collapses to logo, search and menu (CSS), and the tabs move to the bottom bar.
    const top = h("header", "kc-top ds-topbar");
    const brand = h("a", "kc-brand");
    brand.setAttribute("href", "#");
    brand.setAttribute("aria-label", "Kernel City: show the whole city");
    const mark = h("span", "kc-brand-mark");
    mark.innerHTML = logoSvg; // static asset from web/src/design/brand
    const words = h("span", "kc-brand-words");
    words.append(h("span", "kc-brand-name", "Kernel City"), h("span", "kc-brand-sub", "developer mode"));
    brand.append(mark, words);
    brand.addEventListener("click", (e) => {
      e.preventDefault();
      this.select(null);
      this.active?.home();
    });
    const crumbs = h("nav", "kc-crumbs");
    crumbs.setAttribute("aria-label", "Selection path");
    const views = h("div", "kc-views ds-seg");
    views.setAttribute("role", "tablist");
    views.setAttribute("aria-label", "View");
    const actions = h("div", "kc-top-actions");
    const searchBtn = h("button", "kc-search-btn ds-btn ds-btn--outline");
    searchBtn.setAttribute("aria-label", "Search files, symbols, commands");
    searchBtn.append(icon("search", 18), h("span", "kc-search-label", "Search files, symbols, commands"), h("kbd", "", formatCombo("Ctrl+K")));
    searchBtn.addEventListener("click", () => this.openPalette(""));
    const themeBtn = h("button", "kc-theme-btn ds-icon-btn");
    themeBtn.addEventListener("click", () => this.flipTheme());
    const helpBtn = h("button", "kc-icon-btn kc-help-btn ds-icon-btn");
    helpBtn.setAttribute("aria-label", "Keyboard map");
    helpBtn.dataset.tip = "Keyboard map (?)";
    helpBtn.dataset.tipPos = "end";
    helpBtn.append(icon("keyboard"));
    helpBtn.addEventListener("click", () => this.store.set({ help: true }));
    const menuBtn = h("button", "kc-menu-btn ds-icon-btn");
    menuBtn.setAttribute("aria-label", "Menu: every action");
    menuBtn.append(icon("menu"));
    menuBtn.addEventListener("click", () => this.store.set({ help: true }));
    // Support link (opens buymeacoffee.com in a new tab; a plain link, no third-party script).
    const coffee = h("a", "kc-coffee-btn ds-icon-btn") as HTMLAnchorElement;
    coffee.href = SUPPORT_URL;
    coffee.target = "_blank";
    coffee.rel = "noopener noreferrer";
    coffee.setAttribute("aria-label", "Buy me a coffee (opens buymeacoffee.com)");
    coffee.dataset.tip = "Buy me a coffee";
    coffee.dataset.tipPos = "end";
    coffee.append(icon("coffee"));
    // Visitor counter (T5/visitors.ts): hidden until the count arrives, and on failure.
    const visitors = h("span", "kc-visitors");
    visitors.hidden = true;
    visitors.setAttribute("role", "status");
    visitors.dataset.tip = "Unique visitors to the public site";
    visitors.dataset.tipPos = "end";
    actions.append(visitors, searchBtn, coffee, themeBtn, helpBtn, menuBtn);
    void fetchVisitors(browserEnv()).then((n) => {
      if (n === null) return;
      this.visitorCount = n;
      visitors.replaceChildren(icon("users", 16), h("span", "", formatVisitors(n)));
      visitors.setAttribute("aria-label", `${formatVisitors(n)} so far`);
      visitors.hidden = false;
      if (this.store.get().help) this.renderHelp();
    });
    top.append(brand, crumbs, views, actions);

    const main = h("main", "kc-main");
    const slot = h("div", "kc-scene");
    slot.setAttribute("data-testid", "kc-scene");
    // Overlay toggles: a floating chip bar over the scene (desktop, tablet), or the
    // Layers tab of the bottom sheet (phone).
    const overlays = h("div", "kc-overlays");
    overlays.setAttribute("role", "group");
    overlays.setAttribute("aria-label", "Overlays");
    // Overlay legends and panels (T18): over the scene, kept across view switches.
    const host = h("div", "kc-overlay-host");
    host.setAttribute("data-testid", "kc-overlay-host");

    // The dock: side panels on desktop/tablet (display: contents), a bottom sheet on phones.
    const dock = h("div", "kc-dock");
    dock.dataset.tab = "info";
    const dockHead = h("div", "kc-dock-head");
    const handle = h("button", "ds-sheet__handle kc-dock-handle");
    const dockTabs = h("div", "kc-dock-tabs ds-seg");
    dockTabs.setAttribute("role", "tablist");
    dockTabs.setAttribute("aria-label", "Panel");
    const dockClose = h("button", "ds-icon-btn ds-icon-btn--sm kc-dock-close");
    dockClose.setAttribute("aria-label", "Close panel");
    dockClose.append(icon("chevronDown", 18));
    dockClose.addEventListener("click", () => this.sheet.set("closed"));
    const dockRow = h("div", "kc-dock-row");
    dockRow.append(dockTabs, dockClose);
    dockHead.append(handle, dockRow);
    const pane = h("aside", "kc-pane ds-panel");
    pane.hidden = true;
    const paneHead = h("header", "kc-pane-head");
    const paneTitle = h("span", "kc-pane-title", "");
    const paneClose = h("button", "kc-icon-btn ds-icon-btn ds-icon-btn--sm");
    paneClose.setAttribute("aria-label", "Close pane");
    paneClose.dataset.tip = "Close pane (Esc)";
    paneClose.dataset.tipPos = "end";
    paneClose.append(icon("close", 16));
    paneClose.addEventListener("click", () => this.store.set({ pane: null }));
    paneHead.append(paneTitle, paneClose);
    const paneBody = h("div", "kc-pane-body");
    pane.append(paneHead, paneBody);
    const insp = h("aside", "kc-inspector ds-panel");
    insp.setAttribute("data-testid", "kc-inspector");
    const layers = h("section", "kc-dock-layers");
    layers.setAttribute("aria-label", "Overlays and legends");
    dock.append(dockHead, pane, insp, layers);
    main.append(slot, dock);

    // Phone bottom bar: view tabs plus the panel buttons.
    const bottom = h("nav", "kc-bottombar ds-bottombar");
    bottom.setAttribute("aria-label", "Views and panels");
    const bottomViews = h("div", "kc-bottom-views ds-seg");
    bottomViews.setAttribute("role", "tablist");
    bottomViews.setAttribute("aria-label", "View");
    const layersBtn = h("button", "kc-bottom-btn ds-btn");
    layersBtn.append(icon("layers"), h("span", "", "Layers"));
    layersBtn.addEventListener("click", () => this.toggleDockTab("layers"));
    const infoBtn = h("button", "kc-bottom-btn ds-btn");
    infoBtn.append(icon("info"), h("span", "", "Details"));
    infoBtn.addEventListener("click", () => this.toggleDockTab("info"));
    bottom.append(bottomViews, layersBtn, infoBtn);

    const statusBar = h("footer", "kc-status");
    const status = {
      kernel: h("span", "kc-st"),
      data: h("span", "kc-st"),
      sel: h("span", "kc-st kc-st-grow"),
      hover: h("span", "kc-st kc-st-dim"),
      scene: h("span", "kc-st kc-st-dim"),
    };
    statusBar.append(status.kernel, status.data, status.sel, status.hover, status.scene);

    const palette = h("div", "kc-modal kc-palette ds-scrim");
    palette.hidden = true;
    palette.setAttribute("role", "dialog");
    palette.setAttribute("aria-modal", "true");
    palette.setAttribute("aria-label", "Command palette");
    const pbox = h("div", "kc-modal-box ds-dialog");
    const pfield = h("div", "kc-palette-field");
    const paletteInput = h("input", "kc-palette-input ds-palette__input") as HTMLInputElement;
    paletteInput.placeholder = "Type a file, a symbol (@name), a directory (/path) or a command (>)";
    paletteInput.setAttribute("aria-label", "Search");
    paletteInput.setAttribute("enterkeyhint", "go");
    paletteInput.autocomplete = "off";
    paletteInput.spellcheck = false;
    pfield.append(icon("search", 20), paletteInput);
    const paletteList = h("ul", "kc-palette-list ds-palette__list");
    paletteList.setAttribute("role", "listbox");
    paletteList.setAttribute("aria-label", "Results");
    pbox.append(pfield, paletteList);
    palette.append(pbox);
    palette.addEventListener("mousedown", (e) => {
      if (e.target === palette) this.store.set({ palette: false });
    });
    paletteInput.addEventListener("input", () => this.runSearch());
    paletteInput.addEventListener("keydown", (e) => this.paletteKey(e));

    const help = h("div", "kc-modal kc-help ds-scrim");
    help.hidden = true;
    help.setAttribute("role", "dialog");
    help.setAttribute("aria-modal", "true");
    help.setAttribute("aria-label", "Keyboard map");
    const hbox = h("div", "kc-modal-box ds-dialog");
    const hhead = h("header", "ds-dialog__head");
    const helpTitle = h("h2", "ds-dialog__title", "Keyboard map");
    const helpClose = h("button", "ds-icon-btn ds-icon-btn--sm");
    helpClose.setAttribute("aria-label", "Close");
    helpClose.append(icon("close", 16));
    helpClose.addEventListener("click", () => this.store.set({ help: false }));
    hhead.append(helpTitle, helpClose);
    const helpBody = h("div", "kc-help-body ds-dialog__body");
    hbox.append(hhead, helpBody);
    help.append(hbox);
    help.addEventListener("mousedown", (e) => {
      if (e.target === help) this.store.set({ help: false });
    });

    const toast = h("div", "kc-toast ds-toast");
    toast.setAttribute("role", "status");
    toast.hidden = true;

    root.append(top, main, bottom, statusBar, palette, help, toast);
    this.opts.root.replaceChildren(root);
    this.el = {
      root, crumbs, views, overlays, slot, host, pane, paneBody, paneTitle, insp, status,
      palette, paletteInput, paletteList, help, helpBody, toast, main, actions,
      dock, dockTabs, layers, bottomViews, themeBtn, helpTitle, layersBtn, infoBtn,
    };
    this.sheet = new BottomSheet({
      el: dock, handle, dragArea: dockHead,
      avail: () => this.sheetAvail(),
      onSnap: () => { this.renderDockTabs(); this.resizeScene(); },
    });
    this.renderThemeButton();
    this.disposers.push(onThemeChange(() => this.renderThemeButton()), () => this.sheet.dispose());
  }

  /* ---------- layout (T26): phone / tablet / desktop ---------- */

  private layout: LayoutName = "desktop";
  private dockTab: DockTab = "info";
  private sheet!: BottomSheet;

  /** Height the phone sheet may use: below the top bar, above the bottom bar. */
  private sheetAvail(): number {
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    const top = this.el.root.querySelector(".kc-top")?.getBoundingClientRect().height ?? 52;
    const bottom = this.el.root.querySelector(".kc-bottombar")?.getBoundingClientRect().height ?? 60;
    return Math.max(160, vh - top - bottom - 8);
  }

  /** Re-evaluate the layout from the viewport width; move chips and legends to match. */
  private applyLayout(): void {
    const w = typeof window !== "undefined" ? window.innerWidth : 1280;
    const next = layoutFor(w || 1280);
    const changed = next !== this.layout || !this.el.root.dataset.layout;
    this.layout = next;
    this.el.root.dataset.layout = next;
    const phone = next === "phone";
    if (changed) {
      this.placeSides(phone);
      if (phone) {
        this.el.layers.append(this.el.overlays, this.el.host);
        this.sheet.enable(true);
        this.sheet.set(this.store.get().selection || this.store.get().pane ? "peek" : "closed");
      } else {
        this.sheet.enable(false);
        this.el.slot.append(this.el.overlays, this.el.host);
      }
      this.renderDockTabs();
      this.renderHelpTitle();
      this.resizeScene();
    } else if (phone) this.sheet.render();
  }

  /** Phone: show a dock tab; tapping the open tab again closes the sheet. */
  private toggleDockTab(tab: DockTab): void {
    if (this.dockTab === tab && this.sheet.snap !== "closed") {
      this.sheet.set("closed");
      return;
    }
    if (tab === "info" && !this.store.get().inspector) this.store.set({ inspector: true });
    this.setDockTab(tab);
    this.sheet.openAtLeast(tab === "info" && this.store.get().selection ? "peek" : "half");
  }

  private setDockTab(tab: DockTab): void {
    if (tab === "pane" && !this.activePane) tab = "info";
    if (tab.startsWith("side:") && this.openSide !== tab.slice(5)) tab = "info";
    this.dockTab = tab;
    this.el.dock.dataset.tab = tab;
    for (const [id, s] of this.sides) s.p.el.classList.toggle("kc-side--tab", tab === "side:" + id);
    this.renderDockTabs();
  }

  private renderDockTabs(): void {
    const tabs: [DockTab, string][] = [];
    const side = this.openSide ? this.sides.get(this.openSide) : undefined;
    if (side) tabs.push([`side:${side.p.id}`, side.p.title]);
    tabs.push(["info", "Details"]);
    if (this.activePane) tabs.push(["pane", this.activePane.title]);
    tabs.push(["layers", "Layers"]);
    this.el.dockTabs.replaceChildren(
      ...tabs.map(([id, label]) => {
        const b = h("button", "ds-seg__item kc-dock-tab");
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", String(id === this.dockTab));
        b.textContent = label;
        b.addEventListener("click", () => {
          this.setDockTab(id);
          this.sheet.openAtLeast("half");
        });
        return b;
      }),
    );
    const open = this.sheet?.snap !== "closed";
    this.el.layersBtn.setAttribute("aria-pressed", String(open && this.dockTab === "layers"));
    this.el.infoBtn.setAttribute("aria-pressed", String(open && (this.dockTab === "info" || this.dockTab === "pane")));
    for (const [id, s] of this.sides) s.btn.setAttribute("aria-pressed", String(this.openSide === id && (this.layout !== "phone" || (open && this.dockTab === "side:" + id))));
  }

  /* ---------- side panels (T24) ---------- */

  /** Add a side panel and its top-bar toggle. Hidden until showPanel(id). */
  registerPanel(p: SidePanel): void {
    const btn = h("button", "kc-side-btn ds-btn ds-btn--outline") as HTMLButtonElement;
    btn.setAttribute("aria-label", p.title);
    btn.dataset.tip = p.key ? `${p.title} (${formatCombo(p.key)})` : p.title;
    btn.dataset.tipPos = "end";
    btn.dataset.panel = p.id;
    if (p.key) btn.setAttribute("aria-keyshortcuts", p.key);
    if (p.icon) btn.append(p.icon());
    btn.append(h("span", "kc-side-label", p.title));
    btn.addEventListener("click", () => this.togglePanel(p.id));
    this.el.actions.insertBefore(btn, this.el.actions.firstChild);
    p.el.classList.add("kc-side");
    p.el.dataset.panel = p.id;
    p.el.hidden = true;
    this.sides.set(p.id, { p, btn });
    this.placeSides(this.layout === "phone");
    this.renderDockTabs();
  }

  /** The open side panel's id, or null. */
  openPanel(): string | null {
    return this.openSide;
  }

  /** Open a side panel (or close it with null). On phones it becomes the sheet's tab. */
  showPanel(id: string | null, opts: { atLeast?: "peek" | "half" } = {}): void {
    if (id !== null && !this.sides.has(id)) return;
    const prev = this.openSide;
    this.openSide = id;
    for (const [sid, s] of this.sides) s.p.el.hidden = sid !== id;
    if (this.layout === "phone") {
      if (id) {
        this.setDockTab(`side:${id}`);
        this.sheet.openAtLeast(opts.atLeast ?? "peek");
      } else if (this.dockTab.startsWith("side:")) {
        this.setDockTab("info");
        if (!this.store.get().selection) this.sheet.set("closed");
      }
    }
    this.renderDockTabs();
    this.resizeScene();
    if (prev !== id) {
      if (prev) this.sides.get(prev)?.p.onShow?.(false);
      if (id) this.sides.get(id)?.p.onShow?.(true);
    }
  }

  /** The top-bar toggle: open, or close if open and visible. */
  togglePanel(id: string): void {
    const hiddenOnPhone = this.layout === "phone" && (this.sheet.snap === "closed" || this.dockTab !== "side:" + id);
    this.showPanel(this.openSide === id && !hiddenOnPhone ? null : id);
  }

  /** Desktop/tablet: side panels sit at the start of the main area; phone: in the sheet. */
  private placeSides(phone: boolean): void {
    for (const { p } of this.sides.values()) {
      if (phone) this.el.dock.insertBefore(p.el, this.el.pane);
      else this.el.main.insertBefore(p.el, this.el.main.firstChild);
    }
  }

  private flipTheme(): void {
    const t = toggleTheme();
    this.toast(t === "dark" ? "Neon night (dark theme)" : "Bright daylight (light theme)");
  }

  private renderThemeButton(): void {
    const dark = currentTheme() === "dark";
    const b = this.el.themeBtn;
    const label = dark ? "Switch to the light theme" : "Switch to the dark theme";
    b.setAttribute("aria-label", label);
    b.dataset.tip = label + " (Shift+L)";
    b.dataset.tipPos = "end";
    b.replaceChildren(icon(dark ? "sun" : "moon"));
  }

  private renderHelpTitle(): void {
    const touch = this.layout === "phone" || (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches);
    this.el.helpTitle.textContent = touch ? "Actions" : "Keyboard map";
    this.el.help.setAttribute("aria-label", touch ? "Actions" : "Keyboard map");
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
    add({ id: "theme", title: "Switch dark / light theme", key: "Shift+L", group: "Panels", run: () => this.flipTheme() });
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
      // Phone: a new selection peeks the details sheet (T26).
      if (this.layout === "phone" && s.selection && this.sheet.snap === "closed" && !s.palette) {
        this.setDockTab(s.pane ? "pane" : "info");
        this.sheet.set("peek");
      }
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
      if (s.help) {
        this.renderHelpTitle();
        this.renderHelp();
        (this.el.help.querySelector(".kc-help-body button") as HTMLElement | null)?.focus?.({ preventScroll: true });
      }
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
    const sel = this.store.get().selection;
    renderInspector(this.el.insp, inspectorModel(sel, this.data), (s) => this.select(s, { focus: true }));
    // T26: the inspector header carries the subsystem colour of the selection.
    const path = !sel ? "" : sel.kind === "symbol" ? this.data.symbol(sel.id)?.file ?? "" : sel.path;
    if (path) {
      const sub = subsystemOf(path);
      this.el.insp.dataset.subsystem = sub;
      this.el.insp.style.setProperty("--kc-insp-accent", `var(--kc-sub-${sub})`);
    } else {
      delete this.el.insp.dataset.subsystem;
      this.el.insp.style.removeProperty("--kc-insp-accent");
    }
  }

  private renderViews(): void {
    const cur = this.store.get().view;
    for (const box of [this.el.views, this.el.bottomViews]) {
      box.replaceChildren();
      (Object.keys(VIEW_LABELS) as ViewId[]).forEach((v, i) => {
        const b = h("button", "kc-view-tab ds-seg__item" + (v === cur ? " kc-on" : "")) as HTMLButtonElement;
        b.append(icon(VIEW_ICONS[v], 16), h("span", "kc-view-label", VIEW_LABELS[v]));
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", String(v === cur));
        const has = this.scenes.has(v);
        b.disabled = !has;
        b.setAttribute("aria-label", VIEW_LABELS[v]);
        b.dataset.tip = has ? `${VIEW_LABELS[v]} (${i + 1})` : `${VIEW_LABELS[v]}: not available yet`;
        b.addEventListener("click", () => this.setView(v));
        box.append(b);
      });
    }
  }

  private renderOverlays(): void {
    const on = this.store.get().overlays;
    this.el.overlays.replaceChildren();
    for (const o of this.overlays.values()) {
      const b = h("button", "kc-ov ds-chip" + (on[o.id] ? " kc-on" : ""));
      b.style.setProperty("--_c", OVERLAY_COLORS[o.id] ?? "var(--kc-accent)");
      b.append(h("span", "ds-chip__dot"), h("span", "", o.label));
      if (o.key) b.append(h("kbd", "ds-chip__key", formatCombo(o.key)));
      b.setAttribute("aria-pressed", String(!!on[o.id]));
      if (o.key) b.setAttribute("aria-keyshortcuts", o.key);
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
    // Every shortcut is also a button (T26), so touch users can reach each action.
    for (const [g, cmds] of groups) {
      const sec = h("section", "kc-help-sec");
      sec.append(h("h3", "ds-section-title", g));
      const list = h("div", "kc-help-list");
      for (const c of cmds) {
        const b = h("button", "kc-help-row ds-row") as HTMLButtonElement;
        b.append(h("span", "ds-row__main", c.title), h("kbd", "", formatCombo(c.key!)));
        b.disabled = !!(c.enabled && !c.enabled());
        b.addEventListener("click", () => {
          this.store.set({ help: false });
          c.run();
        });
        list.append(b);
      }
      sec.append(list);
      body.append(sec);
    }
    // The support link, also here because the top-bar button is hidden on phones.
    const sup = h("section", "kc-help-sec");
    sup.append(h("h3", "ds-section-title", "Support"));
    const a = h("a", "kc-help-row ds-row kc-coffee-row") as HTMLAnchorElement;
    a.href = SUPPORT_URL;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.append(icon("coffee", 18), h("span", "ds-row__main", "Buy me a coffee"), h("span", "kc-help-ext", "buymeacoffee.com ↗"));
    sup.append(a);
    if (this.visitorCount !== null) {
      const v = h("div", "kc-help-row ds-row kc-visitors-row");
      v.append(icon("users", 18), h("span", "ds-row__main", formatVisitors(this.visitorCount)), h("span", "kc-help-ext", "so far"));
      sup.append(v);
    }
    body.append(sup);
    const tip = h("p", "kc-help-tip", "In the palette: @name searches functions, /path searches files and directories, > lists commands.");
    body.append(tip);
  }

  /* ---------- scene ---------- */

  private mountScene(view: ViewId): void {
    const s = this.scenes.get(view) ?? this.scenes.get("city") ?? null;
    if (!s) return;
    this.active = s;
    s.mount(this.el.slot);
    // After the scene's canvas, so they stay on top. On phones both live in the sheet (T26).
    if (this.layout !== "phone") this.el.slot.append(this.el.overlays, this.el.host);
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
    this.updateSafeTop();
    const r = this.el.slot.getBoundingClientRect();
    this.active?.resize(Math.round(r.width), Math.round(r.height));
  }

  /**
   * Publish how much of the scene's top edge the floating overlay chips cover, as
   * the CSS variable --kc-safe-top on the scene slot, so 2D scenes (the call graph)
   * can keep their legend and headings below the chips. 0 on phones, where the
   * chips live in the bottom sheet.
   */
  private updateSafeTop(): void {
    const ov = this.el.overlays;
    const px = ov.parentElement === this.el.slot && ov.childElementCount ? ov.offsetTop + ov.offsetHeight : 0;
    const v = `${Math.ceil(px)}px`;
    if (this.el.slot.style.getPropertyValue("--kc-safe-top") !== v) this.el.slot.style.setProperty("--kc-safe-top", v);
    // Phone: how much of the scene's bottom the sheet covers at its current snap (the
    // target height, as CSS is still animating). Capped so a full sheet does not
    // squeeze the scene to nothing behind it.
    let bottom = 0;
    if (this.layout === "phone" && this.sheet) {
      const h = this.sheet.heights()[this.sheet.snap] ?? 0;
      bottom = Math.min(h, this.el.slot.clientHeight * 0.6);
    }
    const b = `${Math.ceil(bottom)}px`;
    if (this.el.slot.style.getPropertyValue("--kc-safe-bottom") !== b) this.el.slot.style.setProperty("--kc-safe-bottom", b);
  }

  private bindResize(): void {
    if (typeof window !== "undefined") {
      const f = () => this.applyLayout();
      window.addEventListener("resize", f);
      this.disposers.push(() => window.removeEventListener("resize", f));
    }
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => this.resizeScene());
      ro.observe(this.el.slot);
      ro.observe(this.el.overlays); // chips wrap onto more rows as the scene narrows
      this.disposers.push(() => ro.disconnect());
    } else {
      const f = () => this.resizeScene();
      window.addEventListener("resize", f);
      this.disposers.push(() => window.removeEventListener("resize", f));
    }
  }

  /** Fly the active scene to the selection (F). */
  focusSelection(): void {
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
    if (this.layout === "phone") {
      this.setDockTab(p ? "pane" : "info");
      if (p) this.sheet.openAtLeast("half");
      else if (!this.store.get().selection) this.sheet.set("closed");
    } else this.renderDockTabs();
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
      ul.append(h("li", "kc-pal-empty ds-empty", this.opts.symbolNames && !this.names ? "Loading symbol names..." : "No match in the loaded data."));
      return;
    }
    this.paletteResults.forEach((it, i) => {
      const li = h("li", "kc-pal-item ds-palette__item" + (i === this.paletteIdx ? " kc-on" : ""));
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
    const base = formatLink({
      view: s.view,
      selection: s.selection,
      pane: s.pane,
      overlays: Object.keys(s.overlays).filter((k) => s.overlays[k]),
    });
    const extra = Object.entries(this.extras).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
    return extra ? base + (base.length > 1 ? "&" : "") + extra : base;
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
      this.extras = this.readExtras(location.hash);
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
    // T24's navigate() decides for itself (one entry per tour step).
    const step = this.historyMode ? this.historyMode === "push" : !sameSelection(s.selection, prev.selection) || s.view !== prev.view;
    if (step) history.pushState(null, "", next);
    else history.replaceState(null, "", next);
  }
}

const KIND_LABEL: Record<PaletteItem["kind"], string> = { file: "file", dir: "dir", symbol: "fn", command: "cmd" };

/** Phone dock tabs (T26); "side:<id>" is a side panel (T24). */
type DockTab = "info" | "pane" | "layers" | `side:${string}`;

const VIEW_ICONS: Record<ViewId, IconName> = { city: "city", map: "map", graph: "graph" };

/** Chip colour per overlay: the token its legend uses, so the chip matches the scene. */
const OVERLAY_COLORS: Record<string, string> = {
  roads: "var(--kc-road-out)",
  config: "var(--kc-warn)",
  trace: "var(--kc-trace-current)",
  context: "var(--kc-ctx-may-sleep)",
  history: "var(--kc-churn-6)",
  owners: "var(--kc-owner-section)",
  initcalls: "var(--kc-accent-2)",
};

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

