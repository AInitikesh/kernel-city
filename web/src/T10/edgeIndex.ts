// A minimal CallSource over a bare calls document (no symbols.json needed):
// symbol files come from the id (`<path>:<name>[@line]`). Used by the demo and
// the SYNTHETIC stress test; the shell uses T5's DataIndex instead.
import type { CallEdge, CallsDoc, SymbolId } from "../shared/contracts";
import type { CallSource } from "./roads";

type Sym = { id: SymbolId; file: string };

export class EdgeIndex implements CallSource {
  private out = new Map<SymbolId, CallEdge[]>();
  private in = new Map<SymbolId, CallEdge[]>();
  private syms = new Map<SymbolId, Sym>();
  private byFile = new Map<string, Sym[]>();

  constructor(doc: Pick<CallsDoc, "edges">) {
    for (const e of doc.edges) {
      push(this.out, e.caller, e);
      this.add(e.caller);
      if (e.callee) { push(this.in, e.callee, e); this.add(e.callee); }
    }
  }

  private add(id: SymbolId): void {
    if (this.syms.has(id)) return;
    const s = { id, file: id.slice(0, id.lastIndexOf(":")) };
    this.syms.set(id, s);
    push(this.byFile, s.file, s);
  }

  symbol(id: SymbolId): Sym | undefined { return this.syms.get(id); }
  callers(id: SymbolId): readonly CallEdge[] { return this.in.get(id) ?? []; }
  callees(id: SymbolId): readonly CallEdge[] { return this.out.get(id) ?? []; }
  symbolsInFile(path: string): readonly Sym[] { return this.byFile.get(path) ?? []; }
  allSymbols(): readonly Sym[] { return [...this.syms.values()]; }
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
  const a = m.get(k);
  if (a) a.push(v); else m.set(k, [v]);
}
