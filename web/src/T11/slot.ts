// T5 plug-in: web/src/main.ts loads ./T*/slot.ts and registers createScenes()
// for the "Map (2D)" and "Call graph" tabs (keys 2 and 3 in the shell).
import { GraphScene } from "./graphScene";
import { MapScene } from "./mapScene";
import type { SceneSlot } from "../shared/scene";

export function createScenes(): { map?: SceneSlot; graph?: SceneSlot } {
  return { map: new MapScene(), graph: new GraphScene() };
}
