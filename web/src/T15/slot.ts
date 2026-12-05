// T5 plug-in: main.ts loads ./T*/slot.ts and registers createOverlay() as a
// top-bar toggle ("History", key Y, `overlays=history` in view links).
import type { OverlaySlot } from "../T5/types";
import { HistoryOverlay } from "./overlay";

export function createOverlay(): OverlaySlot {
  return new HistoryOverlay();
}
