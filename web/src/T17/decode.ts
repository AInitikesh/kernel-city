// Decoders for the T17 pack format. Pure functions, no I/O. They mirror
// pipeline/T17/kcpack.py (decode_core, attach_detail, decode_shard,
// decode_names); the tests check both give the documents the pack came from.
//
// The pack is columnar JSON, gzip-compressed. Records the encoder couldn't
// express compactly are carried verbatim in "raw" maps (index -> record), so
// decoding is always exact.

import type {
  Building,
  CallEdge,
  District,
  KSymbol,
  LayoutDoc,
  MaintainerSection,
  TreeDir,
  TreeDoc,
  TreeFile,
} from "../shared/contracts";

export const FORMAT = "kernel-city-pack";
export const FORMAT_VERSION = 1;

type RawMap<T> = Record<string, T>;
type Json = Record<string, unknown>;

/* ---------------------------------------------------------------- part table */

export interface PartInfo {
  file: string;
  bytes: number;
  raw_bytes: number;
}

export interface ShardInfo extends PartInfo {
  files: number;
  symbols: number;
  out: number;
  in: number;
  first: string;
  last: string;
}

export interface SrcIndexInfo extends PartInfo {
  packs: number;
  packs_bytes: number;
}

/** A trace overlay in the pack, described in the core so the picker needs no fetch (T25). */
export interface PackTraceInfo {
  name: string;
  synthetic: boolean;
  events: number;
  /** QEMU machine options of a captured boot trace (T20). */
  machine?: string;
  /** "overview" or "focus" (T20's selections of the full capture). */
  selection?: string;
  /** Root function of a focus selection. */
  root?: string;
}

export interface CorePack {
  format: string;
  format_version: number;
  kernel: TreeDoc["kernel"];
  generated_by: Json;
  /** Shard of each tree file, run-length encoded: [shard, count]. -1: no symbols. */
  file_shard: [number, number][];
  parts: {
    detail: PartInfo;
    kconfig: PartInfo | null;
    shards: ShardInfo[];
    /** `trace` (T25): what the Trace overlay's picker shows before fetching a trace overlay. */
    overlays: Record<string, PartInfo & { overlay?: string; trace?: PackTraceInfo }>;
    /** Other whole documents by name (T21 "initcalls", T22 "drivers"). Absent in older packs. */
    docs?: Record<string, PartInfo & { contract?: string }>;
    src: SrcIndexInfo | null;
    symbols: {
      symbols_header: Json;
      calls_header: Json;
      symbols: number;
      edges: number;
      names: PartInfo;
    } | null;
  };
  tree: CoreTree;
  layout: CoreLayout;
}

interface CoreTree {
  header: Json;
  has_kconfig: boolean;
  languages: string[];
  dirs: { path: string[]; files: number[]; lines: number[]; raw: RawMap<TreeDir> };
  files: { dir: number[]; name: string[]; lines: number[]; bytes: number[]; lang: number[]; raw: RawMap<TreeFile> };
}

interface CoreLayout {
  header: Json;
  buildings: {
    x8: number[]; z8: number[]; wd: number[]; h: number[]; district: number[];
    sizes: [number, number][]; aligned: boolean; path?: string[]; raw: RawMap<Building>;
  };
  districts: {
    x: number[]; z: number[]; w: number[]; d: number[]; depth: number[];
    aligned: boolean; path?: string[]; raw: RawMap<District>;
  };
}

export interface DetailPack {
  has_maintainers: boolean;
  maintainers: MaintainerSection[];
  mlists: number[][];
  file_maint: number[];
  dir_maint: number[];
  kbuild: {
    file: number[]; makefile: number[]; condition: number[]; object: (string | null)[];
    makefiles: string[]; conditions: string[];
  };
}

/* ------------------------------------------------------------------- helpers */

export function checkFormat(part: { format?: unknown; format_version?: unknown }, what: string): void {
  if (part.format !== FORMAT || part.format_version !== FORMAT_VERSION) {
    throw new Error(`${what}: not a ${FORMAT} v${FORMAT_VERSION} part`);
  }
}

export function undelta(xs: readonly number[]): number[] {
  const out = new Array<number>(xs.length);
  let acc = 0;
  for (let i = 0; i < xs.length; i++) out[i] = acc += xs[i]!;
  return out;
}

export function unrle(runs: readonly [number, number][]): Int32Array {
  let n = 0;
  for (const [, c] of runs) n += c;
  const out = new Int32Array(n);
  let i = 0;
  for (const [v, c] of runs) {
    out.fill(v, i, i + c);
    i += c;
  }
  return out;
}

function rawMap<T>(m: RawMap<T>): Map<number, T> {
  const out = new Map<number, T>();
  for (const k of Object.keys(m)) out.set(Number(k), m[k]!);
  return out;
}

export function filePath(dir: string, name: string): string {
  return dir ? `${dir}/${name}` : name;
}

/** "<path>:<name>[@<line>]" -> "<path>". Names never contain ":". */
export function fileOfSymbolId(id: string): string {
  return id.slice(0, id.lastIndexOf(":"));
}

/** "<path>:<name>[@<line>]" -> "<name>". */
export function nameOfSymbolId(id: string): string {
  const rest = id.slice(id.lastIndexOf(":") + 1);
  const at = rest.indexOf("@");
  return at < 0 ? rest : rest.slice(0, at);
}

function derivedId(file: string, name: string, start: number, dup: boolean): string {
  return dup ? `${file}:${name}@${start}` : `${file}:${name}`;
}

const MAKEFILES = ["Makefile", "Kbuild"];

function defaultObject(name: string): string {
  const i = name.lastIndexOf(".");
  return (i > 0 ? name.slice(0, i) : name) + ".o";
}

/** Same IEEE operations as kcpack.predict_h4. */
export function predictH4(lines: number): number {
  return Math.floor((0.25 + Math.sqrt(lines) * 0.5) * 1e4 + 0.5);
}

/* ---------------------------------------------------------------------- core */

/**
 * Tree and layout documents from the core part. Without `detail` the tree has
 * no maintainers or kbuild records (both optional in tree.schema.json); call
 * attachDetail later. Without `kconfig` there is no tree.kconfig.
 */
export function decodeCore(core: CorePack, detail?: DetailPack, kconfig?: unknown[]): { tree: TreeDoc; layout: LayoutDoc } {
  checkFormat(core, "core");
  const t = core.tree;
  const dRaw = rawMap(t.dirs.raw);
  const dirs: TreeDir[] = t.dirs.path.map((path, i) =>
    dRaw.get(i) ?? { path, files: t.dirs.files[i]!, lines: t.dirs.lines[i]! },
  );
  const fc = t.files;
  const fRaw = rawMap(fc.raw);
  const files: TreeFile[] = new Array(fc.name.length);
  for (let i = 0; i < fc.name.length; i++) {
    const raw = fRaw.get(i);
    if (raw) {
      files[i] = raw;
      continue;
    }
    const di = fc.dir[i]!;
    const dir = di >= 0 ? t.dirs.path[di]! : "";
    files[i] = {
      path: filePath(dir, fc.name[i]!), dir, lines: fc.lines[i]!, bytes: fc.bytes[i]!,
      language: t.languages[fc.lang[i]!] as TreeFile["language"],
    };
  }
  const tree = { ...t.header, files, dirs } as unknown as TreeDoc;
  if (detail) attachDetail(core, tree, detail);
  if (t.has_kconfig && kconfig) (tree as unknown as Json).kconfig = kconfig;
  return { tree, layout: decodeLayout(core, files) };
}

/** Add maintainers and kbuild records to a tree decoded without them (in place). */
export function attachDetail(core: CorePack, tree: TreeDoc, detail: DetailPack): void {
  const t = core.tree;
  const dRaw = rawMap(t.dirs.raw);
  const fRaw = rawMap(t.files.raw);
  const ml = detail.mlists;
  tree.dirs.forEach((d, i) => {
    const m = detail.dir_maint[i]!;
    if (!dRaw.has(i) && m >= 0) d.maintainers = ml[m];
  });
  const kb = detail.kbuild;
  const kbuild = new Map<number, NonNullable<TreeFile["kbuild"]>>();
  undelta(kb.file).forEach((i, j) => {
    const m = kb.makefile[j]!;
    const di = t.files.dir[i]!;
    const dir = di >= 0 ? t.dirs.path[di]! : "";
    const obj = kb.object[j];
    kbuild.set(i, {
      makefile: m < 2 ? `${dir}/${MAKEFILES[m]}` : kb.makefiles[m - 2]!,
      condition: kb.conditions[kb.condition[j]!]!,
      object: obj ?? defaultObject(t.files.name[i]!),
    } as NonNullable<TreeFile["kbuild"]>);
  });
  tree.files.forEach((f, i) => {
    if (fRaw.has(i)) return;
    const m = detail.file_maint[i]!;
    if (m >= 0) f.maintainers = ml[m];
    const k = kbuild.get(i);
    if (k) f.kbuild = k;
  });
  if (detail.has_maintainers) tree.maintainers = detail.maintainers;
}

function decodeLayout(core: CorePack, files: TreeFile[]): LayoutDoc {
  const dirPaths = core.tree.dirs.path;
  const { buildings: B, districts: D, header } = core.layout;
  const bRaw = rawMap(B.raw);
  const buildings: Building[] = new Array(B.x8.length);
  for (let i = 0; i < B.x8.length; i++) {
    const raw = bRaw.get(i);
    if (raw) {
      buildings[i] = raw;
      continue;
    }
    const di = B.district[i]!;
    const ox8 = di >= 0 ? Math.round(D.x[di]! * 8) : 0;
    const oz8 = di >= 0 ? Math.round(D.z[di]! * 8) : 0;
    const [w, d] = B.sizes[B.wd[i]!]!;
    const lines = B.aligned ? files[i]!.lines : 0;
    const b: Building = {
      path: B.aligned ? files[i]!.path : B.path![i]!,
      x: (ox8 + B.x8[i]!) / 8, z: (oz8 + B.z8[i]!) / 8, w, d,
      height: (predictH4(lines) + B.h[i]!) / 1e4,
    };
    if (di >= 0) b.district = dirPaths[di]!;
    buildings[i] = b;
  }
  const dlRaw = rawMap(D.raw);
  const districts: District[] = D.x.map((x, i) =>
    dlRaw.get(i) ?? {
      path: D.aligned ? dirPaths[i]! : D.path![i]!, x, z: D.z[i]!, w: D.w[i]!, d: D.d[i]!, depth: D.depth[i]!,
    },
  );
  return { ...header, districts, buildings } as unknown as LayoutDoc;
}

/* -------------------------------------------------------------------- shards */

interface EdgeCols {
  ord: number[]; caller: (number | null)[]; callee: (number | null)[]; name: (string | null)[];
  line: number[]; count: (number | null)[]; cls: number[]; via: [number, unknown][]; raw: RawMap<CallEdge>;
}

export interface ShardPack {
  format: string;
  format_version: number;
  shard: number;
  files: string[];
  kinds: string[];
  exports: (string | null)[];
  classes: [string, string, string][];
  refs: string[];
  symbols: {
    file: number[]; name: string[]; kind: number[]; start: number[]; end: number[]; flags: number[];
    exported: number[]; signature: (string | null)[]; raw: RawMap<KSymbol>;
  };
  out: EdgeCols;
  in: EdgeCols;
}

export interface DecodedShard {
  shard: number;
  files: string[];
  symbols: KSymbol[];
  /** Edges whose caller is in this shard, with their ordinal in calls.json. */
  out: { ord: number; edge: CallEdge }[];
  /** Edges whose callee is in this shard and caller is not. */
  in: { ord: number; edge: CallEdge }[];
}

export function decodeShard(sh: ShardPack): DecodedShard {
  checkFormat(sh, `shard ${sh.shard}`);
  const S = sh.symbols;
  const sRaw = rawMap(S.raw);
  const cnt = new Map<string, number>();
  for (let i = 0; i < S.name.length; i++) {
    const k = `${S.file[i]}\u0000${S.name[i]}`;
    cnt.set(k, (cnt.get(k) ?? 0) + 1);
  }
  const symbols: KSymbol[] = new Array(S.name.length);
  for (let i = 0; i < S.name.length; i++) {
    const raw = sRaw.get(i);
    if (raw) {
      symbols[i] = raw;
      continue;
    }
    const file = sh.files[S.file[i]!]!;
    const name = S.name[i]!;
    const fl = S.flags[i]!;
    const start = S.start[i]!;
    const s = {
      id: derivedId(file, name, start, cnt.get(`${S.file[i]}\u0000${name}`)! > 1),
      name, kind: sh.kinds[S.kind[i]!], file, start_line: start, end_line: start + S.end[i]!,
      static: (fl & 1) !== 0,
    } as Record<string, unknown>;
    if (fl & 8) s.inline = (fl & 2) !== 0;
    s.exported = sh.exports[S.exported[i]!];
    if (fl & 16) s.kernel_doc = (fl & 4) !== 0;
    if (fl & 32) s.signature = S.signature[i];
    symbols[i] = s as unknown as KSymbol;
  }
  const sid = (r: number | null): string | null => (r === null ? null : r >= 0 ? symbols[r]!.id : sh.refs[-1 - r]!);
  const edges = (E: EdgeCols): { ord: number; edge: CallEdge }[] => {
    const eRaw = rawMap(E.raw);
    const via = new Map<number, unknown>(E.via);
    const out: { ord: number; edge: CallEdge }[] = new Array(E.ord.length);
    let o = 0;
    for (let j = 0; j < E.ord.length; j++) {
      o += E.ord[j]!;
      const raw = eRaw.get(j);
      if (raw) {
        out[j] = { ord: o, edge: raw };
        continue;
      }
      const caller = sid(E.caller[j]!)!;
      const callee = sid(E.callee[j]!);
      const [kind, confidence, source] = sh.classes[E.cls[j]!]!;
      const e = {
        caller, callee, callee_name: E.name[j] ?? nameOfSymbolId(callee!), kind, confidence,
        file: fileOfSymbolId(caller), line: E.line[j]!, count: E.count[j]!,
      } as Record<string, unknown>;
      if (via.has(j)) e.via = via.get(j);
      e.source = source;
      out[j] = { ord: o, edge: e as unknown as CallEdge };
    }
    return out;
  };
  return { shard: sh.shard, files: sh.files, symbols, out: edges(sh.out), in: edges(sh.in) };
}

/* --------------------------------------------------------------------- names */

export interface NamesPack {
  format: string;
  format_version: number;
  name: string[];
  /** Tree file index, delta-coded. */
  file: number[];
  start: number[];
  ids: RawMap<string>;
}

export interface SymbolName {
  id: string;
  name: string;
  file: string;
  start_line: number;
}

/** Every symbol's id, name, file and start line, in tree file order. */
export function decodeNames(names: NamesPack, treeFiles: readonly { path: string }[]): SymbolName[] {
  checkFormat(names, "names");
  const files = undelta(names.file);
  const cnt = new Map<string, number>();
  names.name.forEach((n, j) => {
    const k = `${files[j]}\u0000${n}`;
    cnt.set(k, (cnt.get(k) ?? 0) + 1);
  });
  const ids = rawMap(names.ids);
  return names.name.map((n, j) => {
    const file = treeFiles[files[j]!]!.path;
    const start = names.start[j]!;
    return { id: ids.get(j) ?? derivedId(file, n, start, cnt.get(`${files[j]}\u0000${n}`)! > 1), name: n, file, start_line: start };
  });
}
