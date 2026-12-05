// Pure: Kbuild conditions from tree.json (T1) as expressions, not single symbols.
// T1 joins nested conditions with " && " and parenthesises any part with "||",
// e.g. "EXT4_FS && EXT4_FS_POSIX_ACL" or "y". The grammar here is Kconfig's
// expression subset that can appear: symbols, y/m/n, !, &&, ||, parentheses.
// Anything else parses to { kind: "raw" } and is shown verbatim.

export type CondExpr =
  | { kind: "const"; value: "y" | "m" | "n" }
  | { kind: "sym"; name: string }
  | { kind: "not"; arg: CondExpr }
  | { kind: "and" | "or"; args: CondExpr[] }
  | { kind: "raw"; text: string };

const TOKEN = /\s*(\|\||&&|!|\(|\)|[A-Za-z0-9_]+)/y;

function tokenize(s: string): string[] | null {
  const out: string[] = [];
  TOKEN.lastIndex = 0;
  let pos = 0;
  while (pos < s.length) {
    if (/^\s*$/.test(s.slice(pos))) break;
    TOKEN.lastIndex = pos;
    const m = TOKEN.exec(s);
    if (!m) return null;
    out.push(m[1]!);
    pos = TOKEN.lastIndex;
  }
  return out;
}

export function parseCondition(text: string): CondExpr {
  const raw: CondExpr = { kind: "raw", text };
  const toks = tokenize(text);
  if (!toks || toks.length === 0) return raw;
  let i = 0;
  const peek = () => toks[i];
  const parseOr = (): CondExpr | null => {
    const args: CondExpr[] = [];
    for (;;) {
      const a = parseAnd();
      if (!a) return null;
      args.push(a);
      if (peek() !== "||") break;
      i++;
    }
    return args.length === 1 ? args[0]! : { kind: "or", args };
  };
  const parseAnd = (): CondExpr | null => {
    const args: CondExpr[] = [];
    for (;;) {
      const a = parseUnary();
      if (!a) return null;
      args.push(a);
      if (peek() !== "&&") break;
      i++;
    }
    return args.length === 1 ? args[0]! : { kind: "and", args };
  };
  const parseUnary = (): CondExpr | null => {
    const t = toks[i++];
    if (t === undefined) return null;
    if (t === "!") {
      const a = parseUnary();
      return a ? { kind: "not", arg: a } : null;
    }
    if (t === "(") {
      const e = parseOr();
      if (!e || toks[i++] !== ")") return null;
      return e;
    }
    if (t === "y" || t === "m" || t === "n") return { kind: "const", value: t };
    if (/^[A-Za-z0-9_]+$/.test(t)) return { kind: "sym", name: t.replace(/^CONFIG_/, "") };
    return null;
  };
  const e = parseOr();
  return e && i === toks.length ? e : raw;
}

/** Kconfig symbols named in the expression, in order of first appearance. */
export function conditionSymbols(e: CondExpr): string[] {
  const out: string[] = [];
  const walk = (x: CondExpr) => {
    if (x.kind === "sym") { if (!out.includes(x.name)) out.push(x.name); }
    else if (x.kind === "not") walk(x.arg);
    else if (x.kind === "and" || x.kind === "or") x.args.forEach(walk);
  };
  walk(e);
  return out;
}

/** Canonical text with only the parentheses that are needed. */
export function formatCondition(e: CondExpr): string {
  switch (e.kind) {
    case "const": return e.value;
    case "sym": return e.name;
    case "raw": return e.text;
    case "not": return "!" + (e.arg.kind === "and" || e.arg.kind === "or" ? `(${formatCondition(e.arg)})` : formatCondition(e.arg));
    case "and": return e.args.map((a) => (a.kind === "or" ? `(${formatCondition(a)})` : formatCondition(a))).join(" && ");
    case "or": return e.args.map(formatCondition).join(" || ");
  }
}

/**
 * Human text for a file's kbuild record: "always (obj-y)" for "y", otherwise
 * "CONFIG_A && CONFIG_B" with every symbol prefixed so it reads as Kconfig.
 */
export function describeCondition(text: string | undefined): string | null {
  if (text === undefined || text.trim() === "") return null;
  const e = parseCondition(text);
  if (e.kind === "const" && e.value === "y") return "y (obj-y; static Makefile parse, .config not evaluated)";
  if (e.kind === "raw") return text;
  const prefix = (x: CondExpr): CondExpr => {
    switch (x.kind) {
      case "sym": return { kind: "sym", name: "CONFIG_" + x.name };
      case "not": return { kind: "not", arg: prefix(x.arg) };
      case "and": case "or": return { kind: x.kind, args: x.args.map(prefix) };
      default: return x;
    }
  };
  return formatCondition(prefix(e));
}
