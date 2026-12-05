// A GraphSource over bare symbols + calls documents, for the standalone demo and
// the node benchmark. Inside the app the graph uses T5's DataIndex instead.
import type { CallEdge, CallsDoc, KSymbol, SymbolId, SymbolsDoc } from "../shared/contracts";
import type { GraphSource } from "./graph";

export class DocsSource implements GraphSource {
  private syms = new Map<SymbolId, KSymbol>();
  private byFile = new Map<string, KSymbol[]>();
  private out = new Map<SymbolId, CallEdge[]>();
  private in = new Map<SymbolId, CallEdge[]>();
  private all: KSymbol[];

  constructor(symbols: Pick<SymbolsDoc, "symbols">, calls: Pick<CallsDoc, "edges">) {
    this.all = symbols.symbols;
    for (const s of symbols.symbols) {
      this.syms.set(s.id, s);
      push(this.byFile, s.file, s);
    }
    for (const e of calls.edges) {
      push(this.out, e.caller, e);
      if (e.callee) push(this.in, e.callee, e);
    }
  }

  symbol(id: SymbolId): KSymbol | undefined { return this.syms.get(id); }
  callers(id: SymbolId): readonly CallEdge[] { return this.in.get(id) ?? []; }
  callees(id: SymbolId): readonly CallEdge[] { return this.out.get(id) ?? []; }
  symbolsInFile(path: string): readonly KSymbol[] { return this.byFile.get(path) ?? []; }
  allSymbols(): readonly KSymbol[] { return this.all; }
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
  const a = m.get(k);
  if (a) a.push(v); else m.set(k, [v]);
}
