// TypeScript mirror of contracts/*.schema.json (schema_version 1.x). Owned by T0.
// The JSON schemas are the source of truth; change this file in the same
// contract PR as the schema. contracts.test.ts checks the fixtures against it.

export const SCHEMA_MAJOR = 1;
export const PINNED_COMMIT = "28a23309c8e40d651faf4cc3cc9b71458a11b987";

export interface Kernel {
  version: string; // e.g. "7.4-rc5"
  commit: string; // 40 hex chars
  describe?: string;
}

export interface GeneratedBy {
  task: string; // "T0", "T7", "T23", ...
  tool: string;
  provenance?: string;
  [extra: string]: unknown;
}

interface Doc<C extends string> {
  contract: C;
  schema_version: string;
  kernel: Kernel;
  generated_by: GeneratedBy;
}

export interface Build {
  arch: string; // default "arm64"
  config: string; // default "defconfig"
  compiler?: string;
  extractor?: "libclang" | "clang-plugin" | "regex";
}

/* ---------- tree ---------- */

export type Language =
  | "c" | "c-header" | "asm" | "rust" | "kconfig" | "makefile" | "script" | "doc" | "dts" | "other";

export interface TreeFile {
  path: string;
  dir: string;
  lines: number;
  bytes: number;
  language: Language;
  maintainers?: number[]; // indexes into TreeDoc.maintainers, most specific first
  kbuild?: { makefile?: string; condition?: string; object?: string };
}

export interface TreeDir {
  path: string;
  files: number;
  lines: number;
  maintainers?: number[];
}

export interface Person { name: string; email?: string }

export interface MaintainerSection {
  title: string;
  status?: string;
  maintainers?: Person[];
  reviewers?: Person[];
  lists?: string[];
  trees?: string[];
  files: string[];
  excludes?: string[];
}

export interface KconfigSymbol {
  name: string;
  type: "bool" | "tristate" | "string" | "int" | "hex" | "unknown";
  prompt?: string;
  defined_in: string;
  line?: number;
  depends_on?: string;
}

export interface TreeDoc extends Doc<"tree"> {
  scope?: string[];
  files: TreeFile[];
  dirs: TreeDir[];
  maintainers?: MaintainerSection[];
  kconfig?: KconfigSymbol[];
}

/* ---------- symbols ---------- */

/** "<path>:<name>" or "<path>:<name>@<start_line>" */
export type SymbolId = string;

export type ExportMacro =
  | "EXPORT_SYMBOL" | "EXPORT_SYMBOL_GPL" | "EXPORT_SYMBOL_NS" | "EXPORT_SYMBOL_NS_GPL" | "EXPORT_SYMBOL_FOR_MODULES";

export interface KSymbol {
  id: SymbolId;
  name: string;
  kind: "function";
  file: string;
  start_line: number;
  end_line: number;
  static: boolean;
  inline?: boolean;
  exported: ExportMacro | null;
  kernel_doc?: boolean;
  signature?: string;
  /** Absent means "c". "asm": defined in a .S file (T23). */
  language?: "c" | "asm";
}

export interface SymbolsDoc extends Doc<"symbols"> {
  build: Build;
  symbols: KSymbol[];
}

/* ---------- calls ---------- */

export interface CallEdge {
  caller: SymbolId;
  callee: SymbolId | null;
  callee_name: string;
  kind: "direct" | "indirect";
  confidence: "confirmed" | "unconfirmed";
  file: string;
  line: number;
  count?: number;
  via?: { struct?: string; field: string; table?: string; table_file?: string; table_line?: number };
  /** "linker-section": T21 initcall edges; "driver-model": T22's per-driver probe dispatch (unconfirmed until a trace confirms it); "objdump": T23 branches read from vmlinux. */
  source: "libclang" | "clang-plugin" | "initializer-scan" | "trace" | "regex" | "linker-section" | "driver-model" | "objdump";
  confirmed_by?: string;
}

export interface CallsDoc extends Doc<"calls"> {
  build: Build;
  edges: CallEdge[];
}

/* ---------- layout ---------- */

/** x/z = min corner; w along x, d along z. */
export interface District { path: string; x: number; z: number; w: number; d: number; depth: number }

/** x/z = footprint centre; height along y. */
export interface Building {
  path: string; x: number; z: number; w: number; d: number; height: number; district?: string;
}

export interface LayoutDoc extends Doc<"layout"> {
  tag?: string;
  bounds: { min_x: number; min_z: number; max_x: number; max_z: number };
  districts: District[];
  buildings: Building[];
}

/* ---------- overlays ---------- */

export interface ConfigOverlay extends Doc<"overlay"> {
  overlay: "config";
  build: Build;
  files: { path: string; status: "builtin" | "module" | "not_built" | "unknown"; module?: string; reason?: string }[];
  modules?: { name: string; files: string[] }[];
}

export interface ChurnOverlay extends Doc<"overlay"> {
  overlay: "churn";
  window: { from: string; to: string; tags?: string[] };
  files: {
    path: string;
    commits: number;
    lines_added?: number;
    lines_removed?: number;
    authors?: number;
    first_tag?: string | null;
    last_tag?: string | null;
    last_commit?: string;
  }[];
}

export interface ContextOverlay extends Doc<"overlay"> {
  overlay: "context";
  build?: Build;
  symbols: {
    id: SymbolId;
    context: "may_sleep" | "atomic" | "mixed" | "unknown";
    evidence: { marker: string; line: number; via?: string }[];
    locks?: { primitive: string; line: number; lock?: string }[];
  }[];
}

export interface TraceEvent {
  t_us: number;
  cpu: number;
  pid?: number;
  depth: number;
  kind: "entry" | "exit" | "leaf";
  name: string;
  symbol?: SymbolId | null;
  duration_us?: number;
}

export interface TraceOverlay extends Doc<"overlay"> {
  overlay: "trace";
  trace: { name: string; source?: string; tracer?: string; synthetic: boolean };
  events: TraceEvent[];
}

export type OverlayDoc = ConfigOverlay | ChurnOverlay | ContextOverlay | TraceOverlay;

/* ---------- initcalls (T21, additive) ---------- */

/** Runtime level: early, initcall levels 0-7 (each with its _sync and, for 5, rootfs entries), console. */
export type InitcallLevel = "early" | "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "console";

export interface InitcallRunner {
  id: SymbolId | null; // null when not in symbols.json (fixture slice)
  name: string; // "do_one_initcall" | "console_init"
  file: string;
  line?: number | null; // the call through the pointer
  levels: InitcallLevel[];
}

export interface InitcallLevelInfo {
  level: InitcallLevel;
  name: string; // "pure", "core", ... or "early" / "console"
  start_symbol: string;
  end_symbol: string;
  runner: string;
  count: number;
  sections: string[];
}

export interface Initcall {
  order: number; // run order over the build
  level: InitcallLevel;
  position: number; // index in the level's array (link order)
  function: string;
  symbol?: SymbolId; // absent when unresolved
  file?: string; // file holding the registering macro
  line?: number;
  macro?: string; // e.g. "module_init", "subsys_initcall_sync", "module_platform_driver"
  macro_arg?: string;
  section: string; // e.g. ".initcall6s.init"
  sync?: boolean;
  object?: string;
  entry?: string;
  entry_address?: string;
  function_address?: string;
  unresolved?: string; // why symbol is absent
}

export interface InitcallEdge {
  caller: SymbolId;
  callee: SymbolId | null;
  callee_name: string;
  kind: "initcall";
  confidence: "confirmed";
  source: "linker-section";
  file: string;
  line: number;
  order: number;
}

export interface InitcallsDoc extends Doc<"initcalls"> {
  build: Omit<Build, "extractor">;
  runners: InitcallRunner[];
  levels: InitcallLevelInfo[];
  initcalls: Initcall[];
  edges: InitcallEdge[];
}


/* ---------- drivers (T22) ---------- */

export type BuildStatus = "builtin" | "module" | "not_built" | "unknown";

export interface Bus {
  id: string; // bus_type .name, e.g. "platform"
  name: string;
  var: string;
  file: string;
  line: number;
  match: SymbolId | null;
  probe: SymbolId | null;
  remove: SymbolId | null;
  shutdown?: SymbolId | null;
  driver_structs?: string[];
  register?: SymbolId[];
  /** probe/match/remove: bus_type callers; driver_probe/driver_remove/driver_shutdown: driver-structure callers. */
  dispatch?: Record<string, SymbolId[]>;
}

export interface MatchTable {
  table: string;
  file: string;
  line: number;
  struct?: string;
  entries?: number;
  compatible?: string[];
  ids?: string[];
  names?: string[];
}

export interface Registration {
  how: string; // module_platform_driver, platform_driver_register, i2c_add_driver ...
  callee: SymbolId | null;
  callee_name: string | null;
  file: string;
  line: number;
  from: SymbolId | null; // null when a macro generated the init function
  from_name: string;
  generated: boolean;
  group?: string;
  initcall?: { macro: string; line: number } | null;
}

export interface Driver {
  id: string; // <file>:<var>[#index]
  var: string;
  file: string;
  line: number;
  index?: number;
  struct: string; // platform_driver, i2c_driver ...
  name: string | null;
  bus: string | null;
  probe: SymbolId | null;
  remove: SymbolId | null;
  shutdown: SymbolId | null;
  callbacks?: Record<string, { field: string; name: string }>;
  of_match?: MatchTable;
  acpi_match?: MatchTable;
  id_table?: MatchTable;
  pm?: { var: string; file?: string | null; line?: number };
  build: BuildStatus;
  module?: string;
  registration: Registration[];
}

export interface OfDeclare {
  name: string;
  macro?: string | null;
  file: string;
  line: number;
  compatible: string;
  init: SymbolId | null;
  build?: BuildStatus;
}

export interface FlowStep { symbol: SymbolId; edge: "direct" | "indirect" | "driver-model" | "callback" | null }

export interface DriverFlow {
  bus: string;
  register: SymbolId;
  match_path: FlowStep[] | null;
  probe_path: FlowStep[] | null;
}

export interface DtNode {
  path: string;
  compatible: string[];
  status: string;
  match?: { by: "driver" | "of_declare" | "amba"; compatible: string; drivers?: string[]; of_declare?: number[] } | null;
}

export interface DeviceTree {
  id: string;
  title: string;
  source: string;
  kind: "dtb" | "dts";
  model?: string | null;
  compatible?: string[];
  nodes_total?: number;
  nodes: DtNode[];
  stats?: Record<string, number>;
}

export interface DriversDoc extends Doc<"drivers"> {
  build: Build;
  buses: Bus[];
  drivers: Driver[];
  of_declare?: OfDeclare[];
  flows?: DriverFlow[];
  devicetrees?: DeviceTree[];
}


export type AnyDoc = TreeDoc | SymbolsDoc | CallsDoc | LayoutDoc | OverlayDoc | InitcallsDoc | DriversDoc;

/** Cheap runtime guard: right contract and a compatible major version. */
export function isCompatible(doc: { contract?: unknown; schema_version?: unknown }, contract: AnyDoc["contract"]): boolean {
  if (doc.contract !== contract || typeof doc.schema_version !== "string") return false;
  return Number(doc.schema_version.split(".")[0]) === SCHEMA_MAJOR;
}
