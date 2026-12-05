// T5 plug-in: main.ts loads ./T*/slot.ts and registers createOverlay() as a
// top-bar toggle ("Trace", key T, `overlays=trace` in view links).
import type { OverlaySlot } from "../T5/types";
import { TraceOverlaySlot } from "./overlay";

export function createOverlay(): OverlaySlot {
  return new TraceOverlaySlot();
}
