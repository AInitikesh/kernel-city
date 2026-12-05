// T5 plug-in point: web/src/main.ts loads ./T*/slot.ts and registers createPane()
// as a side pane. id "source" replaces T5's placeholder; key "S" toggles it.
import type { PaneSlot } from "../T5/types";
import { createSourcePane } from "./pane";

export function createPane(): PaneSlot {
  return createSourcePane();
}
