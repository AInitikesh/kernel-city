// Public interfaces of the T5 app shell. Other front-end tasks plug in here:
//   T4  -> SceneSlot      (the 3D city)
//   T11 -> SceneSlot      (2D map / graph, registered as extra views)
//   T9  -> PaneSlot       (source pane)
//   T10, T12-T16 -> OverlaySlot (roads, config fog, history, context, owners...)
// See docs/handoff/T5.md for the contract in prose.

import type { SymbolId } from "../shared/contracts";
import type { SceneSlot } from "../shared/scene";
import type { DataIndex } from "./data";
import type { Store } from "./store";

/** What the user has selected. Paths and ids always come from tree/symbols data. */
export type Selection =
  | { kind: "file"; path: string }
  | { kind: "dir"; path: string }
  | { kind: "symbol"; id: SymbolId }
  | null;

/** Views the top bar can switch between. A view is enabled when a scene is registered for it. */
export type ViewId = "city" | "map" | "graph";

export const VIEW_LABELS: Record<ViewId, string> = {
  city: "City (3D)",
  map: "Map (2D)",
  graph: "Call graph",
};

// SceneSlot, ScenePick and SceneStats live in web/src/shared/scene.ts (T18).
export type { ScenePick, SceneSlot, SceneStats } from "../shared/scene";

/** Handed to panes and overlays so they can read data and drive the shell. */
export interface ShellContext {
  readonly data: DataIndex;
  readonly store: Store;
  select(sel: Selection, opts?: { focus?: boolean }): void;
  /** The currently active scene (for overlays that draw into it). */
  scene(): SceneSlot | null;
  registerCommand(cmd: Command): () => void;
  /** A registered overlay by id (T18), e.g. History asking Roads to re-anchor. */
  overlay?(id: string): OverlaySlot | undefined;
  /**
   * Element over the scene for overlay legends and panels (T18). Children stack
   * from the bottom; it survives view switches. Give each child a class and
   * remove it when the overlay turns off.
   */
  overlayHost?(): HTMLElement;
  /** The data changed (T25: e.g. a trace confirmed edges): re-render without a history step. */
  refreshData?(): void;
}

/**
 * A side pane, docked to the right of the scene, beside the inspector.
 * T9's source pane is the first one. Only one pane is open at a time.
 */
export interface PaneSlot {
  readonly id: string;
  readonly title: string;
  /** Key that toggles the pane, e.g. "s". Optional; listed in the keyboard map. */
  readonly key?: string;
  mount(el: HTMLElement, ctx: ShellContext): void;
  unmount(): void;
  /** Called on open and on every selection change while open. */
  show(sel: Selection): void;
}

/** A toggleable layer (roads, fog, churn, context, owners, trace...). */
export interface OverlaySlot {
  readonly id: string;
  readonly label: string;
  readonly key?: string;
  /** Called when the user toggles the overlay. ctx.scene() gives the active scene. */
  setEnabled(on: boolean, ctx: ShellContext): void;
}

/**
 * A side panel that is not a pane (T24's Tours): a column at the start of the main
 * area on desktop and tablet, a tab of the bottom sheet on phones. It stays open
 * beside the scene, the inspector and any pane. The shell adds a top-bar toggle.
 */
export interface SidePanel {
  readonly id: string;
  readonly title: string;
  /** The panel's content; the shell places it and shows or hides it. */
  readonly el: HTMLElement;
  /** Icon for the top-bar toggle (an SVG element, e.g. from design/icons). */
  icon?(): Element;
  /** Key combo listed beside the toggle's tooltip (the owner registers the command). */
  readonly key?: string;
  /** Called after the panel is shown or hidden. */
  onShow?(open: boolean): void;
}

/** A palette / keyboard command. */
export interface Command {
  id: string;
  title: string;
  /** Key combo, e.g. "Ctrl+K", "?", "Shift+F". Shown in the palette and keyboard map. */
  key?: string;
  /** Group heading in the keyboard map. */
  group?: string;
  /** Run even while focus is in a text input (e.g. Escape, Ctrl+K). */
  global?: boolean;
  enabled?(): boolean;
  run(): void;
}
