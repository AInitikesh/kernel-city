// Pure: a lookup over T2's config overlay (overlay contract, overlay: "config").
// Files absent from the document are "unknown" (the contract says so); T2 leaves
// headers out, so every header is unknown.

import type { ConfigOverlay } from "../shared/contracts";

export type ConfigStatus = "builtin" | "module" | "not_built" | "unknown";
export const STATUSES: readonly ConfigStatus[] = ["builtin", "module", "not_built", "unknown"];

export interface ConfigEntry {
  status: ConfigStatus;
  module?: string;
  reason?: string;
}

export interface ModuleInfo {
  name: string;
  files: string[];
}

export type StatusCounts = Record<ConfigStatus, number>;

export function emptyCounts(): StatusCounts {
  return { builtin: 0, module: 0, not_built: 0, unknown: 0 };
}

/** True if the document is a config overlay this code can read (contract and major version). */
export function isConfigOverlay(doc: unknown): doc is ConfigOverlay {
  const d = doc as Partial<ConfigOverlay> | null;
  return !!d && d.contract === "overlay" && d.overlay === "config" &&
    typeof d.schema_version === "string" && d.schema_version.split(".")[0] === "1" &&
    Array.isArray(d.files) && !!d.build;
}

export class ConfigIndex {
  readonly doc: ConfigOverlay;
  private byPath = new Map<string, ConfigEntry>();
  private mods = new Map<string, ModuleInfo>();

  constructor(doc: ConfigOverlay) {
    if (!isConfigOverlay(doc)) throw new Error("not a config overlay (contract 'overlay' 1.x, overlay 'config')");
    this.doc = doc;
    for (const f of doc.files) {
      const e: ConfigEntry = { status: f.status };
      if (f.module !== undefined) e.module = f.module;
      if (f.reason !== undefined) e.reason = f.reason;
      this.byPath.set(f.path, e);
    }
    for (const m of doc.modules ?? []) this.mods.set(m.name, { name: m.name, files: [...m.files] });
    // A module named on files but missing from modules[] still gets an entry.
    for (const f of doc.files) {
      if (f.status !== "module" || !f.module) continue;
      let m = this.mods.get(f.module);
      if (!m) { m = { name: f.module, files: [] }; this.mods.set(f.module, m); }
      if (!m.files.includes(f.path)) m.files.push(f.path);
    }
  }

  /** "arm64 defconfig" */
  get label(): string {
    return `${this.doc.build.arch} ${this.doc.build.config}`;
  }

  entry(path: string): ConfigEntry {
    return this.byPath.get(path) ?? { status: "unknown" };
  }

  status(path: string): ConfigStatus {
    return this.byPath.get(path)?.status ?? "unknown";
  }

  /** Module name for a module file, else undefined. */
  moduleOf(path: string): string | undefined {
    const e = this.byPath.get(path);
    return e?.status === "module" ? e.module : undefined;
  }

  module(name: string): ModuleInfo | undefined {
    return this.mods.get(name);
  }

  modules(): IterableIterator<ModuleInfo> {
    return this.mods.values();
  }

  get moduleCount(): number {
    return this.mods.size;
  }

  /** Status counts over a list of paths (e.g. the buildings in the layout). */
  count(paths: Iterable<string>): StatusCounts {
    const c = emptyCounts();
    for (const p of paths) c[this.status(p)]++;
    return c;
  }

  /** Status counts over the files under a directory ("" = whole list). */
  countUnder(dir: string, paths: Iterable<string>): StatusCounts {
    const prefix = dir ? dir.replace(/\/$/, "") + "/" : "";
    const c = emptyCounts();
    for (const p of paths) if (p.startsWith(prefix)) c[this.status(p)]++;
    return c;
  }
}

/** One line per status, e.g. "builtin 247, module 0, not built 128, unknown 90". */
export function formatCounts(c: StatusCounts): string {
  return `builtin ${c.builtin.toLocaleString("en-US")}, module ${c.module.toLocaleString("en-US")}, ` +
    `not built ${c.not_built.toLocaleString("en-US")}, unknown ${c.unknown.toLocaleString("en-US")}`;
}
