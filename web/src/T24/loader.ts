// Tour loading (T24). Each tour is web/src/T24/tours/<id>.json; Vite splits each
// into its own chunk, fetched only when the Tours panel opens or a #tour= link
// is followed. Nothing here is in the first view.
import type { Tour, TourInfo } from "./types";

type Loader = () => Promise<unknown>;

const modules = import.meta.glob<{ default: unknown }>("./tours/*.json");

/** Tour id -> loader, from the bundled files (tests can pass their own). */
export function bundledLoaders(): Map<string, Loader> {
  const m = new Map<string, Loader>();
  for (const [path, imp] of Object.entries(modules)) {
    const id = path.slice(path.lastIndexOf("/") + 1).replace(/\.json$/, "");
    m.set(id, async () => (await imp()).default);
  }
  return m;
}

const LEVELS = ["intro", "intermediate", "advanced"];
const VIEWS = ["city", "map", "graph"];

/**
 * Light runtime check of a tour's shape (the full schema check and every id
 * check run in make check-T24). Returns problems; empty means usable.
 */
export function tourProblems(x: unknown): string[] {
  const p: string[] = [];
  const t = x as Partial<Tour>;
  if (!t || typeof t !== "object") return ["not an object"];
  if (t.tour !== 1) p.push("tour: format version must be 1");
  for (const k of ["id", "title", "summary"] as const) if (typeof t[k] !== "string" || !t[k]) p.push(`${k} missing`);
  if (!LEVELS.includes(t.level as string)) p.push("level must be intro, intermediate or advanced");
  if (t.requires !== "fixtures" && t.requires !== "data") p.push("requires must be fixtures or data");
  if (!Array.isArray(t.steps) || !t.steps.length) p.push("steps missing");
  else t.steps.forEach((s, i) => {
    if (!s || typeof s.title !== "string") p.push(`step ${i + 1}: title missing`);
    if (!Array.isArray(s?.text) || !s.text.length || s.text.length > 4) p.push(`step ${i + 1}: text must have 1-4 paragraphs`);
    if (!s?.anchors || typeof s.anchors !== "object") p.push(`step ${i + 1}: anchors missing`);
    else if (s.anchors.view && !VIEWS.includes(s.anchors.view)) p.push(`step ${i + 1}: unknown view ${s.anchors.view}`);
  });
  return p;
}

export function infoOf(t: Tour): TourInfo {
  return { id: t.id, title: t.title, summary: t.summary, level: t.level, requires: t.requires, minutes: t.minutes, steps: t.steps.length };
}

/** Loads and caches tours; rejects documents that fail tourProblems(). */
export class TourLibrary {
  private cache = new Map<string, Promise<Tour>>();
  constructor(private loaders: Map<string, Loader> = bundledLoaders()) {}

  ids(): string[] {
    return [...this.loaders.keys()].sort();
  }

  load(id: string): Promise<Tour> {
    let p = this.cache.get(id);
    if (!p) {
      const l = this.loaders.get(id);
      p = l
        ? l().then((doc) => {
            const bad = tourProblems(doc);
            if (bad.length) throw new Error(`tour ${id}: ${bad.join("; ")}`);
            if ((doc as Tour).id !== id) throw new Error(`tour ${id}: file id says ${(doc as Tour).id}`);
            return doc as Tour;
          })
        : Promise.reject(new Error(`no tour named ${id}`));
      this.cache.set(id, p);
    }
    return p;
  }

  /** Every tour's list entry, ordered: boot first, then by level and title. */
  async list(): Promise<TourInfo[]> {
    const all = await Promise.all(this.ids().map((id) => this.load(id).then(infoOf, () => null)));
    const order = ["boot-arm64", "driver-virtio-mmio", "initcall-levels", "rootfs", "read-path"];
    const rank = (i: TourInfo) => (order.includes(i.id) ? order.indexOf(i.id) : order.length);
    return all.filter((x): x is TourInfo => !!x).sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title));
  }
}
