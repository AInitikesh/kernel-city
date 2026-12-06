// T22 driver model, pure: indexes over a drivers document (contracts/drivers.schema.json)
// and the "driver flow" chain: initcall -> init function -> *_driver_register ->
// driver core -> bus match / bus probe dispatch -> the driver's probe.
// No DOM, no three.js; tested in T22.test.ts.

import type { Bus, DeviceTree, Driver, DriverFlow, DriversDoc, DtNode, FlowStep, SymbolId } from "../shared/contracts";

/** Name part of a symbol id ("drivers/base/dd.c:really_probe@12" -> "really_probe"). */
export function symName(id: string): string {
  const i = id.lastIndexOf(":");
  const n = i >= 0 ? id.slice(i + 1) : id;
  const at = n.indexOf("@");
  return at >= 0 ? n.slice(0, at) : n;
}

/** File part of a symbol id. */
export function symFile(id: string): string {
  const i = id.lastIndexOf(":");
  return i >= 0 ? id.slice(0, i) : id;
}

export interface DtHit { tree: DeviceTree; node: DtNode }

/** One step of a driver flow, as the pane draws it. */
export interface Step {
  /** initcall: the macro line; generated: a macro-made init function; symbol: a function. */
  kind: "initcall" | "generated" | "symbol";
  label: string;
  symbol?: SymbolId;
  file?: string;
  line?: number;
  /** How the previous step reaches this one. */
  edge?: FlowStep["edge"] | "registers";
  /** Short explanation shown beside the step. */
  note?: string;
}

export interface Flow {
  driver: Driver;
  bus: Bus | null;
  /** initcall -> init function -> registration call. */
  register: Step[];
  /** From the registration function down to where match and probe part (shared prefix). */
  core: Step[];
  /** Rest of the path to the bus match function (compatible strings are checked here). */
  match: Step[];
  /** Rest of the path to the bus probe dispatcher, then the driver's probe. */
  probe: Step[];
  /** Why parts are missing, if they are. */
  gaps: string[];
}

const EDGE_NOTE: Record<string, string> = {
  direct: "",
  callback: "callback argument",
  indirect: "via ops table",
  "driver-model": "driver model dispatch",
};

export class DriverIndex {
  readonly byId = new Map<string, Driver>();
  readonly byFile = new Map<string, Driver[]>();
  readonly bySymbol = new Map<SymbolId, Driver[]>();
  readonly buses = new Map<string, Bus>();
  /** Bus function (match/probe/dispatcher/register) -> bus. */
  readonly busBySymbol = new Map<SymbolId, Bus>();
  readonly dtByDriver = new Map<string, DtHit[]>();
  private flows = new Map<string, DriverFlow>();

  constructor(readonly doc: DriversDoc) {
    for (const b of doc.buses) {
      this.buses.set(b.id, b);
      for (const s of [b.match, b.probe, b.remove, ...(b.register ?? []), ...(b.dispatch?.driver_probe ?? [])])
        if (s && !this.busBySymbol.has(s)) this.busBySymbol.set(s, b);
    }
    for (const d of doc.drivers) {
      this.byId.set(d.id, d);
      push(this.byFile, d.file, d);
      const syms = new Set<SymbolId>();
      for (const s of [d.probe, d.remove, d.shutdown]) if (s) syms.add(s);
      for (const r of d.registration) if (r.from) syms.add(r.from);
      for (const s of syms) push(this.bySymbol, s, d);
    }
    for (const f of doc.flows ?? []) this.flows.set(f.bus + "\n" + f.register, f);
    for (const t of doc.devicetrees ?? [])
      for (const n of t.nodes) for (const id of n.match?.by === "driver" ? n.match.drivers ?? [] : []) push(this.dtByDriver, id, { tree: t, node: n });
  }

  /** Drivers defined in files under a directory (sorted by file, line). */
  under(dir: string): Driver[] {
    const p = dir.endsWith("/") ? dir : dir + "/";
    return this.doc.drivers.filter((d) => d.file.startsWith(p));
  }

  /** Substring search over driver name, variable, compatible strings and file. */
  search(q: string, limit = 200): Driver[] {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const out: Driver[] = [];
    for (const d of this.doc.drivers) {
      if (
        (d.name ?? "").toLowerCase().includes(s) ||
        d.var.toLowerCase().includes(s) ||
        d.file.toLowerCase().includes(s) ||
        (d.of_match?.compatible ?? []).some((c) => c.toLowerCase().includes(s))
      ) {
        out.push(d);
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  /** Drivers per bus id, most first. */
  busCounts(): [string, number][] {
    const m = new Map<string, number>();
    for (const d of this.doc.drivers) m.set(d.bus ?? "(unknown)", (m.get(d.bus ?? "(unknown)") ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }

  flowRecord(bus: string, register: SymbolId): DriverFlow | undefined {
    return this.flows.get(bus + "\n" + register);
  }

  /** The registration -> match -> probe chain of a driver. */
  flow(d: Driver): Flow {
    const bus = d.bus ? this.buses.get(d.bus) ?? null : null;
    const gaps: string[] = [];
    const register: Step[] = [];
    const reg = d.registration.find((r) => r.callee && d.bus && this.flowRecord(d.bus, r.callee)) ?? d.registration[0];
    if (!reg) gaps.push("no registration call found (registered at run time or by a macro T22 does not follow)");
    else {
      if (reg.initcall) register.push({ kind: "initcall", label: `${reg.initcall.macro}(${reg.generated ? d.var : reg.from_name})`, file: reg.file, line: reg.initcall.line, note: reg.generated ? "expands to module_init or an initcall" : "initcall" });
      if (reg.from) register.push({ kind: "symbol", label: symName(reg.from), symbol: reg.from, edge: reg.initcall ? "registers" : undefined, note: "init function" });
      else register.push({ kind: "generated", label: reg.from_name, file: reg.file, line: reg.line, edge: reg.initcall ? "registers" : undefined, note: `generated by ${reg.how}` });
      if (reg.callee) register.push({ kind: "symbol", label: symName(reg.callee), symbol: reg.callee, edge: "direct", note: reg.how !== reg.callee_name ? `${reg.how}(&${reg.group ?? d.var})` : `(&${reg.group ?? d.var})` });
      else gaps.push(`registration callee ${reg.callee_name ?? "?"} is not a known function`);
    }
    let core: Step[] = [], match: Step[] = [], probe: Step[] = [];
    const rec = reg?.callee && d.bus ? this.flowRecord(d.bus, reg.callee) : undefined;
    if (!bus) gaps.push("bus unknown");
    else if (!rec) gaps.push(`no call path from the registration function to the ${bus.name} bus`);
    else {
      const mp = (rec.match_path ?? []).slice(1);
      const pp = (rec.probe_path ?? []).slice(1);
      let k = 0;
      while (k < mp.length && k < pp.length && mp[k]!.symbol === pp[k]!.symbol) k++;
      core = pp.slice(0, k).map(stepOf);
      match = mp.slice(k).map(stepOf);
      probe = pp.slice(k).map(stepOf);
      if (match.length) {
        const last = match[match.length - 1]!;
        const compat = d.of_match?.compatible ?? [];
        last.note = `${bus.name} bus match` + (compat.length ? `: compatible ${compat.slice(0, 3).map((c) => `"${c}"`).join(", ")}${compat.length > 3 ? " ..." : ""}` : "");
      } else if (!rec.match_path) gaps.push("no path to the bus match function");
      if (!rec.probe_path) gaps.push("no path to the probe dispatcher");
    }
    if (d.probe) {
      const via = d.callbacks?.probe?.field ?? "probe";
      probe.push({ kind: "symbol", label: symName(d.probe), symbol: d.probe, edge: "driver-model", note: `${d.struct}.${via.startsWith("probe (") ? "probe" : via} of ${d.var} (unconfirmed)` });
    } else gaps.push("the driver sets no probe function");
    return { driver: d, bus, register, core, match, probe, gaps };
  }
}

function stepOf(s: FlowStep): Step {
  return { kind: "symbol", label: symName(s.symbol), symbol: s.symbol, edge: s.edge, note: s.edge ? EDGE_NOTE[s.edge] || undefined : undefined };
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
  const a = m.get(k);
  if (a) a.push(v);
  else m.set(k, [v]);
}

/** Short display label of a driver: name string, else variable. */
export function driverLabel(d: Driver): string {
  const v = d.index !== undefined ? `${d.var}[${d.index}]` : d.var;
  return d.name && d.name !== d.var ? `${d.name} (${v})` : v;
}

export function isDriversDoc(x: unknown): x is DriversDoc {
  const d = x as DriversDoc | null;
  return !!d && d.contract === "drivers" && typeof d.schema_version === "string" && d.schema_version.startsWith("1.") && Array.isArray(d.drivers);
}
