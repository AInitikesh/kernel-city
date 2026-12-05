// Public API of the T4 renderer core. Import from "../T4".
// See docs/handoff/T4.md for how T5, T10 and the overlays attach.
export { CityView, type CityViewOptions, type CityEvents, type PickResult, type PointerPick, type FrameStats } from "./cityView";
export { CityModel, MIN_HEIGHT, type CityModelOptions, type ColorLike } from "./cityModel";
export { buildIndex, type CityIndex, type Chunk } from "./cityIndex";
export { PickGrid, type Ray3, type PickHit } from "./picking";
export { DEFAULT_LOD, visibleCount, type LodParams } from "./lod";
export { syntheticLayout, SYNTHETIC_PREFIX, type SyntheticOptions } from "./synthetic";
export { loadLayout, assertLayout } from "./load";
