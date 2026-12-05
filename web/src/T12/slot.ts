// T5 plug-in: main.ts loads ./T*/slot.ts and registers createOverlay() as a
// top-bar toggle ("Config", key B, `overlays=config` in view links).
import configUrl from "../../../data/overlay/config-arm64-defconfig.json?url";
import type { OverlaySlot } from "../T5/types";
import { loadConfigOverlay } from "./load";
import { ConfigOverlaySlot } from "./overlay";

export function createOverlay(): OverlaySlot {
  return new ConfigOverlaySlot(() => loadConfigOverlay(configUrl));
}
