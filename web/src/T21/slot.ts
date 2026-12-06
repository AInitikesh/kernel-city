// T5 plug-in: main.ts loads ./T*/slot.ts and registers createOverlay() as a
// top-bar toggle ("Boot: initcalls", key N, `overlays=initcalls` in view links).
import type { OverlaySlot } from "../T5/types";
import { InitcallsOverlay } from "./overlay";

export function createOverlay(): OverlaySlot {
  return new InitcallsOverlay();
}
