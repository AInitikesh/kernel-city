// The scene interface between the T5 shell and the scenes that fill its central
// slot (T4 city, T11 map and graph). Moved here from web/src/T5/types.ts by T18,
// replacing the local copies T4 and T11 kept.
import type { LayoutDoc } from "./contracts";

/** Something a scene can report under the pointer or on click. */
export interface ScenePick {
  /** File path (building) or directory path (district), exactly as in layout.json. */
  path: string;
  kind: "file" | "dir";
}

export interface SceneStats {
  fps?: number;
  drawCalls?: number;
  objects?: number;
  /** What `objects` counts, e.g. "buildings" (default) or "nodes". */
  objectsLabel?: string;
  note?: string;
}

/**
 * A scene fills the central slot. The shell owns the DOM element; the scene owns
 * everything inside it (canvas, render loop, input on the canvas).
 *
 * Lifecycle: mount -> attach? -> setLayout -> (highlight/focus/resize)* -> unmount.
 * The shell calls resize() after mount and whenever the slot changes size.
 */
export interface SceneSlot {
  readonly id: string;
  mount(el: HTMLElement): void;
  unmount(): void;
  /**
   * Optional: called after every mount with the shell context (T5's
   * ShellContext: data, store, select, registerCommand ...). Typed loosely here so
   * shared/ doesn't depend on T5; scenes narrow it to what they use.
   */
  attach?(ctx: unknown): void;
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
