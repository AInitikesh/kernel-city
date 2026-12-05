import { describe, expect, it } from "vitest";
import { highlight, joinTokens, langFor, tokenizeC, tokenizeHashLang, type Token } from "../highlight";
import { fixturePaths, fixtureProvider } from "../source";

const cls = (toks: Token[], c: string) => toks.filter((t) => t.c === c).map((t) => t.s);

describe("langFor", () => {
  it("uses the tree language, then the file name", () => {
    expect(langFor("mm/filemap.c", "c")).toBe("c");
    expect(langFor("include/linux/fs.h")).toBe("c");
    expect(langFor("fs/ext4/Kconfig", "kconfig")).toBe("kconfig");
    expect(langFor("fs/ext4/Makefile")).toBe("make");
    expect(langFor("arch/arm64/kernel/head.S")).toBe("asm");
    expect(langFor("README")).toBe("plain");
  });
});

describe("C tokenizer", () => {
  it("classifies keywords, types, macros, strings, numbers, comments and directives", () => {
    const [l1, l2, l3] = tokenizeC(
      [
        '#include <linux/fs.h>',
        'static inline int f(u64 x) { return x ? -EINVAL : 0x1fUL; } // tail',
        'char *s = "a \\" b"; char c = \'\\n\';',
      ],
      false,
    );
    expect(cls(l1!, "pp")).toEqual(["#include"]);
    expect(cls(l1!, "str")).toEqual(["<linux/fs.h>"]);
    expect(cls(l2!, "kw")).toEqual(["static", "inline", "return"]);
    expect(cls(l2!, "ty")).toEqual(["int", "u64"]);
    expect(cls(l2!, "mac")).toEqual(["EINVAL"]);
    expect(cls(l2!, "num")).toEqual(["0x1fUL"]);
    expect(cls(l2!, "com")).toEqual(["// tail"]);
    expect(cls(l3!, "str")).toEqual(['"a \\" b"']);
    expect(cls(l3!, "chr")).toEqual(["'\\n'"]);
  });

  it("carries block comments across lines", () => {
    const out = tokenizeC(["int a; /* start", " * middle \"not a string\"", " end */ int b;"], false);
    expect(cls(out[0]!, "com")).toEqual(["/* start"]);
    expect(out[1]!.map((t) => t.c)).toEqual(["com"]);
    expect(cls(out[2]!, "com")).toEqual([" end */"]);
    expect(cls(out[2]!, "ty")).toEqual(["int"]);
  });

  it("is lossless on every vendored fixture file", async () => {
    const p = fixtureProvider();
    for (const path of fixturePaths()) {
      const f = (await p.load(path))!;
      const toks = highlight(f.lines, langFor(path));
      expect(toks.length, path).toBe(f.lines.length);
      toks.forEach((t, i) => {
        if (joinTokens(t) !== f.lines[i]) throw new Error(`${path}:${i + 1} not lossless`);
      });
    }
  });

  it("highlights a real kernel-doc block in fs/read_write.c as comment", async () => {
    const f = (await fixtureProvider().load("fs/read_write.c"))!;
    const toks = highlight(f.lines, "c");
    // lines 44-56 are the kernel-doc of vfs_setpos_cookie (see symbols sample: start_line 57)
    for (let i = 44; i <= 56; i++) expect(toks[i - 1]!.every((t) => t.c === "com"), `line ${i}`).toBe(true);
    expect(cls(toks[56]!, "id")).toContain("vfs_setpos_cookie");
  });
});

describe("Kconfig and Makefile tokenizer", () => {
  it("Kconfig: keywords at line start, strings, comments, symbols", () => {
    const k = (l: string) => tokenizeHashLang(l, new Set(["config", "bool", "depends", "on", "select", "help"]), false);
    expect(cls(k("config EXT4_FS"), "kw")).toEqual(["config"]);
    expect(cls(k("config EXT4_FS"), "mac")).toEqual(["EXT4_FS"]);
    expect(cls(k('\tbool "The Extended 4 (ext4) filesystem"'), "str")).toEqual(['"The Extended 4 (ext4) filesystem"']);
    expect(cls(k("\tdepends on BLOCK # x"), "kw")).toEqual(["depends", "on"]);
    expect(cls(k("\tdepends on BLOCK # x"), "com")).toEqual(["# x"]);
  });

  it("Makefile: obj-$(CONFIG_X) and comments", () => {
    const toks = tokenizeHashLang("obj-$(CONFIG_EXT4_FS) += ext4.o # fs", new Set(["ifeq"]), true);
    expect(cls(toks, "var")).toEqual(["obj-", "$(CONFIG_EXT4_FS)"]);
    expect(cls(toks, "com")).toEqual(["# fs"]);
    expect(joinTokens(toks)).toBe("obj-$(CONFIG_EXT4_FS) += ext4.o # fs");
  });
});
