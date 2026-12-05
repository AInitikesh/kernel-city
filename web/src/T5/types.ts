// Public interfaces of the T5 app shell. Other front-end tasks plug in here:
//   T4  -> SceneSlot      (the 3D city)
//   T11 -> SceneSlot      (2D map / graph, registered as extra views)
//   T9  -> PaneSlot       (source pane)
//   T10, T12-T16 -> OverlaySlot (roads, config fog, history, context, owners...)
// See docs/handoff/T5.md for the contract in prose.

import type { LayoutDoc, SymbolId } from "../shared/contracts";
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

/** Something a scene can report under the pointer or on click. */
export interface ScenePick {
  /** File path (building) or directory path (district). */
  path: string;
  kind: "file" | "dir";
}

/**
 * A scene fills the central slot. The shell owns the DOM element; the scene owns
 * everything inside it (canvas, render loop, input on the canvas).
 *
 * Lifecycle: mount -> setLayout -> (select/focus/resize)* -> unmount.
 * The shell calls resize() after mount and whenever the slot changes size.
 */
export interface SceneSlot {
  readonly id: string;
  mount(el: HTMLElement): void;
  unmount(): void;
  resize(width: number, height: number): void;
  setLayout(layout: LayoutDoc): void;
  /** Highlight a building or district, or clear with null. Must not move the camera. */
  highlight(pick: ScenePick | null): void;
  /** Move the camera to show a building or district. */
  focus(pick: ScenePick): void;
  /** Reset the camera to show the whole city. */
  home(): void;
  /** Click on a building/district (or empty ground -> null). Returns an unsubscribe fn. */
  onPick(cb: (pick: ScenePick | null) => void): () => void;
  /** Pointer hover. Optional. */
  onHover?(cb: (pick: ScenePick | null) => void): () => void;
  /** Shown in the status bar, polled about once a second. Optional. */
  stats?(): SceneStats;
}

export interface SceneStats {
  fps?: number;
  drawCalls?: number;
  objects?: number;
  note?: string;
}

/** Handed to panes and overlays so they can read data and drive the shell. */
export interface ShellContext {
  readonly data: DataIndex;
  readonly store: Store;
  select(sel: Selection, opts?: { focus?: boolean }): void;
  /** The currently active scene (for overlays that draw into it). */
  scene(): SceneSlot | null;
  registerCommand(cmd: Command): () => void;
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
