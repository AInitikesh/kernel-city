// T5 plug-in: main.ts loads ./T*/slot.ts and registers createOverlay() as a
// top-bar toggle ("Context", key X, `overlays=context` in view links).
import type { OverlaySlot } from "../T5/types";
import { ContextOverlaySlot } from "./overlay";

export function createOverlay(): OverlaySlot {
  return new ContextOverlaySlot();
}
