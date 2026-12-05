// SYNTHETIC stress case for edge bundling. NOT KERNEL DATA.
// Builds on T4's synthetic layout (paths `synthetic/dNN/...`) and invents one
// "busy" hub file whose functions call into many files across districts, plus
// some indirect unconfirmed edges. Every path and name here is invented, every
// path starts with `synthetic/`, and generated_by says so.
import type { CallEdge, CallsDoc, LayoutDoc } from "../shared/contracts";
import { rng, syntheticLayout, SYNTHETIC_PREFIX } from "../T4/synthetic";

export interface SyntheticCallsOptions {
  files?: number;
  /** Distinct callee files of the hub. */
  fanOut?: number;
  /** Distinct caller files of the hub. */
  fanIn?: number;
  /** Fraction of the hub's outgoing edges that are indirect, unconfirmed. */
  indirect?: number;
  seed?: number;
}

export interface SyntheticCase {
  layout: LayoutDoc;
  calls: CallsDoc;
  hub: string;
}

export function syntheticBusyCase(opts: SyntheticCallsOptions = {}): SyntheticCase {
  const files = opts.files ?? 3000;
  const fanOut = opts.fanOut ?? 200;
  const fanIn = opts.fanIn ?? 60;
  const indirect = opts.indirect ?? 0.1;
  const seed = opts.seed ?? 7;
  const r = rng(seed);
  const layout = syntheticLayout({ files, seed });
  const paths = layout.buildings.map((b) => b.path);
  const hub = paths[0]!;
  const others = paths.slice(1);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [others[i], others[j]] = [others[j]!, others[i]!];
  }
  const fn = (path: string, k: number) => `${path}:syn_fn_${k}`;
  const edges: CallEdge[] = [];
  const edge = (caller: string, callee: string, ind: boolean, line: number): CallEdge => ({
    caller,
    callee,
    callee_name: callee.slice(callee.lastIndexOf(":") + 1),
    kind: ind ? "indirect" : "direct",
    confidence: ind ? "unconfirmed" : "confirmed",
    file: caller.slice(0, caller.lastIndexOf(":")),
    line,
    count: 1 + Math.floor(r() * 3),
    source: ind ? "initializer-scan" : "regex",
    ...(ind ? { via: { struct: "synthetic_ops", field: "op" } } : {}),
  });
  for (let k = 0; k < fanOut; k++) edges.push(edge(fn(hub, k % 16), fn(others[k % others.length]!, 0), r() < indirect, 10 + k));
  for (let k = 0; k < fanIn; k++) edges.push(edge(fn(others[(fanOut + k) % others.length]!, 0), fn(hub, k % 16), false, 10 + k));
  for (let k = 1; k < 4; k++) edges.push(edge(fn(hub, 0), fn(hub, k), false, 1000 + k)); // same-file loop
  return {
    layout,
    hub,
    calls: {
      contract: "calls",
      schema_version: "1.0.0",
      kernel: layout.kernel,
      build: { arch: "synthetic", config: "synthetic", extractor: "regex" },
      generated_by: {
        task: "T10",
        tool: "web/src/T10/synthetic.ts",
        synthetic: true,
        provenance: `SYNTHETIC stress case for edge bundling (seed ${seed}). Invented paths under ${SYNTHETIC_PREFIX}/ and invented function names. Not kernel data.`,
      },
      edges,
    } as CallsDoc,
  };
}
