// LOCAL MIRROR of the T5 shell's scene interface (web/src/T5/types.ts on
// task/T5, commit 1c8c041). T11 must not import from web/src/T5, so the shape is
// copied here. It should move to web/src/shared/ (see docs/handoff/T4.md, T11.md); then
// delete this file and import from there. Keep it structurally identical.
import type { LayoutDoc } from "../shared/contracts";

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
  note?: string;
}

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
  onHover?(cb: (pick: ScenePick | null) => void): () => void;
  stats?(): SceneStats;
}
