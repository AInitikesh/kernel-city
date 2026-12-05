// Public entry of the T9 source pane.
export { createSourcePane, SourcePane, LINE_HEIGHT, type SourcePaneOptions } from "./pane";
export {
  cachedProvider,
  chainProvider,
  defaultProvider,
  fixtureProvider,
  fixturePaths,
  gitBlobId,
  httpProvider,
  isTreePath,
  loadBlobIndex,
  splitLines,
  verified,
  type HttpProviderOptions,
  type SourceFile,
  type SourceProvider,
} from "./source";
export { highlight, langFor, type Lang, type Token, type TokClass } from "./highlight";
export { findKernelDoc, parseKernelDoc, docRuns, type KernelDoc } from "./kerneldoc";
export { CallIndex, calleeSpans, type FileGutter, type DefMark, type SiteMark } from "./gutter";
export { planShow, type ShowPlan } from "./plan";
