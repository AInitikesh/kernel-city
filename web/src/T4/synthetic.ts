// SYNTHETIC layout generator, for performance tests and the 100k demo only.
// Nothing here is a kernel fact: every path starts with "synthetic/" and
// generated_by.provenance says so. It produces a schema-valid LayoutDoc so the
// renderer is exercised exactly as with T6's real output.
import { PINNED_COMMIT, type Building, type District, type LayoutDoc } from "../shared/contracts";

export const SYNTHETIC_PREFIX = "synthetic";

export interface SyntheticOptions {
  files: number;
  seed?: number;
  /** Top-level districts (default 24). */
  topDistricts?: number;
}

/** Small deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Node {
  path: string;
  depth: number;
  files: { path: string; w: number; h: number }[];
  dirs: Node[];
  // filled by measure()
  W: number; D: number;
  place: { kind: "file" | "dir"; i: number; ox: number; oz: number }[];
}

const MARGIN = 1;
const GAP = 0.4;

export function syntheticLayout(opts: SyntheticOptions): LayoutDoc {
  const r = rng(opts.seed ?? 1);
  const tops = opts.topDistricts ?? 24;
  // Zipf-ish share per top-level district (like drivers/ dwarfing the rest).
  const shares = Array.from({ length: tops }, (_, i) => 1 / Math.pow(i + 1, 1.1));
  const total = shares.reduce((a, b) => a + b, 0);
  const root: Node = mkNode("", 0);
  let made = 0;
  for (let i = 0; i < tops; i++) {
    const want = i === tops - 1 ? opts.files - made : Math.round((opts.files * shares[i]!) / total);
    const n = mkNode(`${SYNTHETIC_PREFIX}/d${pad(i, 2)}`, 1);
    fill(n, Math.max(0, want), r);
    made += countFiles(n);
    root.dirs.push(n);
  }
  measure(root);

  const districts: District[] = [];
  const buildings: Building[] = [];
  emit(root, 0, 0, districts, buildings);
  return {
    contract: "layout",
    schema_version: "1.0.0",
    kernel: { version: "7.4-rc5", commit: PINNED_COMMIT },
    generated_by: {
      task: "T4",
      tool: "web/src/T4/synthetic.ts",
      provenance: `SYNTHETIC layout of ${buildings.length} invented files (seed ${opts.seed ?? 1}) for renderer performance tests. Not kernel data.`,
      synthetic: true,
    },
    bounds: { min_x: 0, min_z: 0, max_x: root.W, max_z: root.D },
    districts,
    buildings,
  };
}

function pad(n: number, w: number): string { return String(n).padStart(w, "0"); }
function mkNode(path: string, depth: number): Node { return { path, depth, files: [], dirs: [], W: 0, D: 0, place: [] }; }
function countFiles(n: Node): number { return n.files.length + n.dirs.reduce((a, d) => a + countFiles(d), 0); }

function fill(n: Node, want: number, r: () => number): void {
  // Keep up to ~60 files here; push the rest into 2..12 subdirectories.
  const here = want <= 60 ? want : Math.max(4, Math.round(want * (0.03 + 0.07 * r())));
  for (let i = 0; i < here; i++) {
    // log-normal-ish line counts: median ~300, long tail to ~20k
    const lines = Math.exp(5.7 + 1.3 * gauss(r));
    const w = Math.max(1, Math.sqrt(lines) / 6);
    n.files.push({ path: `${n.path}/f${pad(i, 4)}.c`, w, h: Math.max(0.3, lines / 100) });
  }
  let rest = want - here;
  if (rest <= 0) return;
  const k = Math.min(12, Math.max(2, Math.round(Math.sqrt(rest) / 4)));
  const ws = Array.from({ length: k }, () => 0.2 + r());
  const sum = ws.reduce((a, b) => a + b, 0);
  for (let j = 0; j < k && rest > 0; j++) {
    const m = j === k - 1 ? rest : Math.min(rest, Math.round((want - here) * (ws[j]! / sum)));
    const c = mkNode(`${n.path}/s${pad(j, 2)}`, n.depth + 1);
    fill(c, m, r);
    rest -= m;
    n.dirs.push(c);
  }
}

function gauss(r: () => number): number {
  const u = Math.max(r(), 1e-9), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Bottom-up shelf packing of each node's children. */
function measure(n: Node): void {
  n.dirs.forEach(measure);
  const items = [
    ...n.files.map((f, i) => ({ kind: "file" as const, i, w: f.w + GAP, d: f.w + GAP })),
    ...n.dirs.map((d, i) => ({ kind: "dir" as const, i, w: d.W + GAP, d: d.D + GAP })),
  ].sort((a, b) => b.d - a.d || b.w - a.w);
  const area = items.reduce((a, it) => a + it.w * it.d, 0);
  const maxW = items.reduce((a, it) => Math.max(a, it.w), 0);
  const rowW = Math.max(maxW, Math.sqrt(area) * 1.15);
  let cx = 0, cz = 0, rowD = 0, W = 0;
  for (const it of items) {
    if (cx > 0 && cx + it.w > rowW) { cz += rowD; cx = 0; rowD = 0; }
    n.place.push({ kind: it.kind, i: it.i, ox: cx, oz: cz });
    cx += it.w; rowD = Math.max(rowD, it.d); W = Math.max(W, cx);
  }
  const m = n.depth === 0 ? 0 : MARGIN;
  n.W = W + 2 * m;
  n.D = cz + rowD + 2 * m;
  n.place.forEach((p) => { p.ox += m; p.oz += m; });
}

function emit(n: Node, x: number, z: number, ds: District[], bs: Building[]): void {
  if (n.depth > 0) ds.push({ path: n.path, x: round(x), z: round(z), w: round(n.W), d: round(n.D), depth: n.depth });
  for (const p of n.place) {
    if (p.kind === "file") {
      const f = n.files[p.i]!;
      const s = f.w;
      bs.push({ path: f.path, x: round(x + p.ox + s / 2), z: round(z + p.oz + s / 2), w: round(s), d: round(s), height: round(f.h), district: n.path });
    } else {
      emit(n.dirs[p.i]!, x + p.ox, z + p.oz, ds, bs);
    }
  }
}

function round(v: number): number { return Math.round(v * 100) / 100; }
