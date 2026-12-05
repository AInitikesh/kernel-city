import { beforeAll, describe, expect, it } from "vitest";
import symbolsDoc from "../../../../fixtures/samples/symbols.sample.json";
import type { KSymbol } from "../../shared/contracts";
import { docRuns, findKernelDoc, parseKernelDoc } from "../kerneldoc";
import { fixtureProvider } from "../source";

const symbols = (symbolsDoc as unknown as { symbols: KSymbol[] }).symbols;
const sources = new Map<string, string[]>();

beforeAll(async () => {
  const p = fixtureProvider();
  for (const s of symbols) if (!sources.has(s.file)) sources.set(s.file, (await p.load(s.file))!.lines);
});

describe("kernel-doc from the vendored source", () => {
  it("parses vfs_setpos_cookie (fs/read_write.c)", () => {
    const s = symbols.find((x) => x.id === "fs/read_write.c:vfs_setpos_cookie")!;
    const kd = findKernelDoc(sources.get(s.file)!, s.start_line)!;
    expect(kd.name).toBe("vfs_setpos_cookie");
    expect(kd.summary).toBe("update the file offset for lseek and reset cookie");
    expect(kd.params.map((p) => p.name)).toEqual(["file", "offset", "maxsize", "cookie"]);
    expect(kd.params[0]!.desc).toBe("file structure in question");
    expect(kd.description.split("\n\n").length).toBe(2);
    expect(kd.description).toMatch(/^Update the file offset/);
    expect(kd.startLine).toBe(44);
    expect(kd.endLine).toBe(56);
  });

  it("finds a doc for every symbol the data marks kernel_doc, named after it", () => {
    const missing: string[] = [];
    for (const s of symbols.filter((x) => x.kernel_doc)) {
      const kd = findKernelDoc(sources.get(s.file)!, s.start_line);
      if (!kd) missing.push(s.id);
      else expect(kd.name, s.id).toBe(s.name);
    }
    expect(missing).toEqual([]);
  });

  it("finds no doc above functions the data says have none (plain comments are not kernel-doc)", () => {
    const extra = symbols.filter((x) => !x.kernel_doc && findKernelDoc(sources.get(x.file)!, x.start_line));
    // One known disagreement with the regex-grade fixture: in mm/filemap.c the
    // kernel-doc of filemap_get_folios_contig (lines 2286-2299) is followed by a
    // blank line before the definition at 2301. The pane tolerates one blank line;
    // T0's scan required the comment to touch the definition.
    expect(extra.map((x) => x.id)).toEqual(["mm/filemap.c:filemap_get_folios_contig"]);
    const kd = findKernelDoc(sources.get("mm/filemap.c")!, 2301)!;
    expect([kd.name, kd.startLine, kd.endLine]).toEqual(["filemap_get_folios_contig", 2286, 2299]);
  });

  it("picks up Return: and Context: sections", () => {
    let withReturn = 0;
    for (const s of symbols.filter((x) => x.kernel_doc)) {
      const kd = findKernelDoc(sources.get(s.file)!, s.start_line)!;
      if (kd.sections.some((x) => x.title === "Return" && x.body.length > 0)) withReturn++;
    }
    expect(withReturn).toBeGreaterThan(10);
  });
});

describe("parseKernelDoc edge cases", () => {
  it("handles name() form, continuation lines and sections", () => {
    const kd = parseKernelDoc(
      [
        "/**",
        " * foo() - do a thing",
        " *         across two lines",
        " * @a: first",
        " *     continued",
        " * @...: varargs",
        " *",
        " * Body text.",
        " *",
        " * Context: Any context.",
        " * Return: 0 or",
        " * -EINVAL.",
        " */",
      ],
      10,
    )!;
    expect(kd.name).toBe("foo");
    expect(kd.summary).toBe("do a thing across two lines");
    expect(kd.params).toEqual([{ name: "a", desc: "first continued" }, { name: "...", desc: "varargs" }]);
    expect(kd.description).toBe("Body text.");
    expect(kd.sections).toEqual([{ title: "Context", body: "Any context." }, { title: "Return", body: "0 or -EINVAL." }]);
    expect([kd.startLine, kd.endLine]).toEqual([10, 22]);
  });

  it("rejects a plain comment and a gap of code", () => {
    expect(findKernelDoc(["/* not kernel-doc */", "int f(void)"], 2)).toBeNull();
    expect(findKernelDoc(["/**", " * f - x", " */", "int y;", "int f(void)"], 5)).toBeNull();
  });

  it("splits references", () => {
    expect(docRuns("Call foo() with @bar and %NULL on &struct file").map((r) => r.t)).toEqual([
      "text", "func", "text", "param", "text", "const", "text", "type",
    ]);
  });
});
