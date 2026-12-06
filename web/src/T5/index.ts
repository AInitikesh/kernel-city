// Public entry of the T5 app shell. Import from "./T5" (or "../T5" from a sibling task).
export type {
  Command,
  OverlaySlot,
  PaneSlot,
  ScenePick,
  SceneSlot,
  SceneStats,
  Selection,
  ShellContext,
  SidePanel,
  ViewId,
} from "./types";
export { VIEW_LABELS } from "./types";
export { DataIndex, loadFixtureDocs, type Docs } from "./data";
export { Store, type AppState } from "./store";
export { createShell, Shell, type ShellOptions, selectionToPick, parentSelection } from "./shell";
export { StubScene } from "./stubScene";
export { formatLink, parseLink, type ViewLink } from "./viewlink";
