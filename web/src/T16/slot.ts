// T5 plug-in: main.ts loads ./T*/slot.ts and registers createOverlay() as a
// top-bar toggle ("Owners", key O, `overlays=owners` in view links).
import type { OverlaySlot } from "../T5/types";
import { OwnersOverlay } from "./overlay";

export function createOverlay(): OverlaySlot {
  return new OwnersOverlay();
}
