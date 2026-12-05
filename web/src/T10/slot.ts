// T5 plug-in: main.ts loads ./T*/slot.ts and registers createOverlay() as a
// top-bar toggle ("Roads", key R, `overlays=roads` in view links).
import type { OverlaySlot } from "../T5/types";
import { RoadsOverlay } from "./overlay";

export function createOverlay(): OverlaySlot {
  return new RoadsOverlay();
}
