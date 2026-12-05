// Small, dependency-free syntax highlighter for the languages in the tree that
// people read most: C (and headers), Kconfig, Makefile/Kbuild, assembly, shell.
// It is a line tokenizer that carries block-comment state between lines, so a
// file of any length is one linear pass and each line can be rendered alone
// (the pane only renders the lines on screen).

import type { Language } from "../shared/contracts";

export type TokClass =
  | "com" // comment
  | "str" // string literal
  | "chr" // char literal
  | "num" // number
  | "kw" // keyword
  | "ty" // builtin / kernel type
  | "pp" // preprocessor directive
  | "mac" // ALL_CAPS identifier (macro by kernel convention)
  | "id" // identifier
  | "var" // make variable or $(...) reference
  | "txt"; // everything else

export interface Token {
  c: TokClass;
  s: string;
}

export type Lang = "c" | "kconfig" | "make" | "asm" | "sh" | "plain";

/** Pick the highlighter from the tree's language field, falling back to the file name. */
export function langFor(path: string, language?: Language): Lang {
  switch (language) {
    case "c":
    case "c-header":
    case "dts":
      return "c";
    case "kconfig":
      return "kconfig";
    case "makefile":
      return "make";
    case "asm":
      return "asm";
    case "script":
      return "sh";
  }
  const base = path.slice(path.lastIndexOf("/") + 1);
  if (/\.(c|h|dts|dtsi)$/.test(base)) return "c";
  if (/^Kconfig/.test(base)) return "kconfig";
  if (/^(Makefile|Kbuild)/.test(base) || /\.mk$/.test(base)) return "make";
  if (/\.S$/.test(base)) return "asm";
  if (/\.(sh|bash)$/.test(base)) return "sh";
  return "plain";
}

const C_KEYWORDS = new Set(
  (
    "auto break case const continue default do else enum extern for goto if inline register restrict return " +
    "sizeof static struct switch typedef typeof union volatile while asm __asm__ __attribute__ __always_inline " +
    "noinline __inline__ __volatile__ __typeof__ _Static_assert static_assert _Generic __must_check __init __exit " +
    "__user __iomem __rcu __percpu __force __bitwise __cold __hot __maybe_unused __read_mostly fallthrough true false NULL"
  ).split(" "),
);

const C_TYPES = new Set(
  (
    "void char short int long float double signed unsigned bool _Bool size_t ssize_t loff_t off_t pgoff_t " +
    "u8 u16 u32 u64 s8 s16 s32 s64 __u8 __u16 __u32 __u64 __s8 __s16 __s32 __s64 __le16 __le32 __le64 " +
    "__be16 __be32 __be64 uint8_t uint16_t uint32_t uint64_t int8_t int16_t int32_t int64_t uintptr_t " +
    "gfp_t fmode_t umode_t dev_t sector_t blk_opf_t blk_status_t vm_fault_t atomic_t atomic64_t spinlock_t " +
    "rwlock_t phys_addr_t dma_addr_t pid_t uid_t gid_t ktime_t time64_t"
  ).split(" "),
);

const KCONFIG_KEYWORDS = new Set(
  (
    "config menuconfig choice endchoice comment menu endmenu if endif source mainmenu bool tristate string hex int " +
    "prompt default def_bool def_tristate depends on select imply visible range help option modules transitional"
  ).split(" "),
);

const MAKE_KEYWORDS = new Set(
  "ifeq ifneq ifdef ifndef else endif include -include sinclude override export unexport define endef vpath".split(" "),
);

const SH_KEYWORDS = new Set(
  "if then else elif fi for while until do done case esac in function return local export set exit shift".split(" "),
);

const IDENT = /[A-Za-z_][A-Za-z0-9_]*/y;
const NUMBER = /(?:0[xX][0-9a-fA-F]+|0[bB][01]+|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+)[uUlLfF]*/y;

/** Tokenize a whole file. Returns one token list per line. */
export function highlight(lines: readonly string[], lang: Lang): Token[][] {
  switch (lang) {
    case "c":
      return tokenizeC(lines, false);
    case "asm":
      return tokenizeC(lines, true);
    case "kconfig":
      return lines.map((l) => tokenizeHashLang(l, KCONFIG_KEYWORDS, false));
    case "make":
      return lines.map((l) => tokenizeHashLang(l, MAKE_KEYWORDS, true));
    case "sh":
      return lines.map((l) => tokenizeHashLang(l, SH_KEYWORDS, true));
    default:
      return lines.map((l) => (l ? [{ c: "txt", s: l }] : []));
  }
}

function pushTok(out: Token[], c: TokClass, s: string): void {
  if (!s) return;
  const last = out[out.length - 1];
  if (last && last.c === c && (c === "txt" || c === "com")) last.s += s;
  else out.push({ c, s });
}

/** C, headers, device tree, and (asm=true) preprocessed assembly. */
// `asm` is accepted for symmetry: arm64 .S files use C comments and cpp, so the
// same rules apply.
export function tokenizeC(lines: readonly string[], _asm: boolean): Token[][] {
  const result: Token[][] = [];
  let inComment = false;
  let ppContinues = false; // preprocessor line ended with "\"
  for (const line of lines) {
    const out: Token[] = [];
    let i = 0;
    const n = line.length;
    const isPP: boolean = ppContinues || /^\s*#/.test(line);
    ppContinues = isPP && line.endsWith("\\");
    if (isPP && !inComment) {
      // Highlight the directive word itself, then tokenize the rest normally.
      const m = /^(\s*#\s*[a-z_]*)/.exec(line);
      if (m && !line.slice(0, m[1]!.length).trim().startsWith("\\") && /#/.test(m[1]!)) {
        pushTok(out, "pp", m[1]!);
        i = m[1]!.length;
        // #include <path>: the whole <...> is a string
        const inc = /^(\s*)(<[^>]*>)/.exec(line.slice(i));
        if (/include/.test(m[1]!) && inc) {
          pushTok(out, "txt", inc[1]!);
          pushTok(out, "str", inc[2]!);
          i += inc[0].length;
        }
      }
    }
    while (i < n) {
      if (inComment) {
        const end = line.indexOf("*/", i);
        if (end < 0) {
          pushTok(out, "com", line.slice(i));
          i = n;
        } else {
          pushTok(out, "com", line.slice(i, end + 2));
          i = end + 2;
          inComment = false;
        }
        continue;
      }
      const ch = line[i]!;
      const next = line[i + 1];
      if (ch === "/" && next === "*") {
        inComment = true;
        pushTok(out, "com", "/*");
        i += 2;
        continue;
      }
      if (ch === "/" && next === "/") {
        pushTok(out, "com", line.slice(i));
        break;
      }
      if (ch === '"' || ch === "'") {
        const j = scanQuoted(line, i, ch);
        pushTok(out, ch === '"' ? "str" : "chr", line.slice(i, j));
        i = j;
        continue;
      }
      if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(next ?? ""))) {
        NUMBER.lastIndex = i;
        const m = NUMBER.exec(line);
        if (m && m[0].length > 0) {
          pushTok(out, "num", m[0]);
          i += m[0].length;
          continue;
        }
      }
      if (/[A-Za-z_]/.test(ch)) {
        IDENT.lastIndex = i;
        const w = IDENT.exec(line)![0];
        let c: TokClass = "id";
        if (C_KEYWORDS.has(w)) c = "kw";
        else if (C_TYPES.has(w)) c = "ty";
        else if (w.length > 1 && /^[A-Z][A-Z0-9_]*$/.test(w)) c = "mac";
        pushTok(out, c, w);
        i += w.length;
        continue;
      }
      // run of other characters
      let j = i + 1;
      while (j < n && !/[A-Za-z0-9_"'/.]/.test(line[j]!)) j++;
      pushTok(out, "txt", line.slice(i, j));
      i = j;
    }
    result.push(out);
  }
  return result;
}

function scanQuoted(line: string, start: number, q: string): number {
  let j = start + 1;
  while (j < line.length) {
    const c = line[j]!;
    if (c === "\\") j += 2;
    else if (c === q) return j + 1;
    else j++;
  }
  return line.length;
}

/** Kconfig, Makefile and shell: '#' comments, quoted strings, keywords, $(VAR) refs. */
export function tokenizeHashLang(line: string, keywords: ReadonlySet<string>, vars: boolean): Token[] {
  const out: Token[] = [];
  let i = 0;
  const n = line.length;
  let first = true; // keywords only count as the first word (Kconfig) or anywhere (make/sh)
  while (i < n) {
    const ch = line[i]!;
    if (ch === "#") {
      pushTok(out, "com", line.slice(i));
      break;
    }
    if (ch === '"' || ch === "'") {
      const j = scanQuoted(line, i, ch);
      pushTok(out, "str", line.slice(i, j));
      i = j;
      continue;
    }
    if (vars && ch === "$" && (line[i + 1] === "(" || line[i + 1] === "{")) {
      const close = line[i + 1] === "(" ? ")" : "}";
      let depth = 0;
      let j = i + 1;
      for (; j < n; j++) {
        if (line[j] === line[i + 1]) depth++;
        else if (line[j] === close && --depth === 0) break;
      }
      pushTok(out, "var", line.slice(i, Math.min(j + 1, n)));
      i = Math.min(j + 1, n);
      first = false;
      continue;
    }
    if (/[A-Za-z_\-]/.test(ch)) {
      const m = /[A-Za-z0-9_\-]+/y;
      m.lastIndex = i;
      const w = m.exec(line)![0];
      let c: TokClass = "id";
      if (keywords.has(w) && (vars || first || w === "on")) c = "kw";
      else if (/^CONFIG_[A-Z0-9_]+$/.test(w) || (!vars && /^[A-Z][A-Z0-9_]+$/.test(w))) c = "mac";
      else if (vars && /^(obj|lib|ccflags|asflags|subdir|always|targets|extra|hostprogs|[a-z0-9_]+-(y|m|objs))/.test(w))
        c = "var";
      pushTok(out, c, w);
      i += w.length;
      first = false;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      NUMBER.lastIndex = i;
      const mm = NUMBER.exec(line);
      const s = mm && mm[0] ? mm[0] : ch;
      pushTok(out, "num", s);
      i += s.length;
      first = false;
      continue;
    }
    let j = i + 1;
    while (j < n && !/[A-Za-z0-9_\-"'#$]/.test(line[j]!)) j++;
    pushTok(out, "txt", line.slice(i, j));
    if (line.slice(i, j).trim()) first = false;
    i = j;
  }
  return out;
}

/** Concatenate a line's tokens back into text (the tokenizer must be lossless). */
export function joinTokens(toks: readonly Token[]): string {
  return toks.map((t) => t.s).join("");
}
