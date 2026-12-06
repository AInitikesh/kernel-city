import { describe, expect, it, vi } from "vitest";
import tree from "../../../../fixtures/samples/tree.sample.json";
import {
  cachedProvider,
  chainProvider,
  FIXTURE_BLOBS,
  fixturePaths,
  fixtureProvider,
  gitBlobId,
  httpProvider,
  isTreePath,
  loadBlobIndex,
  splitLines,
  verified,
  type SourceProvider,
} from "../source";

import manifest from "../../../../fixtures/manifest.json";

// T23 vendors the arm64 entry-path files (vendored_asm); they are outside the slice's tree sample.
const vendoredAsm = (manifest as { vendored_asm?: { path: string; lines: number }[] }).vendored_asm ?? [];
const treeLines = new Map([
  ...(tree as { files: { path: string; lines: number }[] }).files.map((f): [string, number] => [f.path, f.lines]),
  ...vendoredAsm.map((f): [string, number] => [f.path, f.lines]),
]);

describe("splitLines", () => {
  it("counts like wc -l", () => {
    expect(splitLines("")).toEqual([]);
    expect(splitLines("a\nb\n")).toEqual(["a", "b"]);
    expect(splitLines("a\nb")).toEqual(["a", "b"]);
    expect(splitLines("\n")).toEqual([""]);
  });
});

describe("gitBlobId", () => {
  it("matches git hash-object", async () => {
    // `printf 'hello\n' | git hash-object --stdin`
    expect(await gitBlobId(new TextEncoder().encode("hello\n"))).toBe("ce013625030ba8dba906f756967f9e9ca394464a");
    // the empty blob
    expect(await gitBlobId(new Uint8Array())).toBe("e69de29bb2d1d6434b8b29ae775ad8c2e48c5391");
  });
});

describe("fixtureProvider", () => {
  const p = fixtureProvider();

  it("serves exactly the vendored files", () => {
    expect(fixturePaths().length).toBe(12 + vendoredAsm.length);
    for (const path of fixturePaths()) expect(p.has(path)).toBe(true);
    expect(p.has("mm/slub.c")).toBe(false); // in the tree, not vendored
  });

  it("every vendored file is byte-identical to its blob at the pin and has the tree's line count", async () => {
    for (const path of fixturePaths()) {
      const f = (await p.load(path))!;
      expect(f, path).not.toBeNull();
      expect(f.blob, path).toBe(FIXTURE_BLOBS.get(path));
      expect(verified(f), path).toBe(true);
      expect(f.lines.length, path).toBe(treeLines.get(path));
      expect(f.origin).toBe("fixtures");
    }
  });

  it("returns null for files it doesn't have", async () => {
    expect(await p.load("mm/slub.c")).toBeNull();
    expect(await p.load("../etc/passwd")).toBeNull();
  });
});

function fakeFetch(files: Record<string, string>, status: Record<string, number> = {}) {
  return vi.fn(async (url: string | URL | Request) => {
    const u = String(url);
    if (status[u]) return new Response("err", { status: status[u] });
    const body = files[u];
    if (body === undefined) return new Response("nope", { status: 404 });
    return new Response(body, { status: 200 });
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

describe("httpProvider", () => {
  it("fetches <base>/<path>, verifies against a blob index, and maps 404 to null", async () => {
    const f = fakeFetch({ "/data/src/mm/x.c": "hello\n" });
    const blobs = new Map([["mm/x.c", "ce013625030ba8dba906f756967f9e9ca394464a"], ["mm/y.c", "0".repeat(40)]]);
    const p = httpProvider({ base: "/data/src/", blobs, fetch: f });
    const x = (await p.load("mm/x.c"))!;
    expect(x.lines).toEqual(["hello"]);
    expect(verified(x)).toBe(true);
    expect(p.has("mm/x.c")).toBe(true);
    expect(p.has("mm/z.c")).toBe(false);
    expect(await p.load("mm/z.c")).toBeNull(); // not in the index: no request
    expect(f).toHaveBeenCalledTimes(1);
    expect(await p.load("mm/y.c")).toBeNull(); // in the index, but 404
  });

  it("flags a blob mismatch", async () => {
    const p = httpProvider({ base: "/s", blobs: new Map([["a.c", "1".repeat(40)]]), fetch: fakeFetch({ "/s/a.c": "x\n" }) });
    expect(verified((await p.load("a.c"))!)).toBe(false);
  });

  it("without an index has() is unknown and the file is unverified", async () => {
    const p = httpProvider({ base: "/s", fetch: fakeFetch({ "/s/a.c": "x\n" }) });
    expect(p.has("a.c")).toBeUndefined();
    expect(verified((await p.load("a.c"))!)).toBeNull();
  });

  it("rejects on server errors and refuses non-tree paths", async () => {
    const p = httpProvider({ base: "/s", fetch: fakeFetch({}, { "/s/a.c": 500 }) });
    await expect(p.load("a.c")).rejects.toThrow(/500/);
    expect(await p.load("/etc/passwd")).toBeNull();
    expect(await p.load("mm/../x")).toBeNull();
  });

  it("loadBlobIndex accepts both index shapes and drops bad ids", async () => {
    const f = fakeFetch({
      "/a.json": JSON.stringify({ files: { "mm/x.c": "a".repeat(40), bad: "zz" } }),
      "/b.json": JSON.stringify({ "mm/x.c": "b".repeat(40) }),
    });
    expect([...(await loadBlobIndex("/a.json", f))]).toEqual([["mm/x.c", "a".repeat(40)]]);
    expect([...(await loadBlobIndex("/b.json", f))]).toEqual([["mm/x.c", "b".repeat(40)]]);
  });
});

describe("isTreePath", () => {
  it("accepts tree paths only", () => {
    expect(isTreePath("mm/filemap.c")).toBe(true);
    expect(isTreePath("Makefile")).toBe(true);
    for (const bad of ["", "/mm/a.c", "mm//a.c", "mm/../a.c", "./a.c", "a\\b"]) expect(isTreePath(bad), bad).toBe(false);
  });
});

describe("chainProvider and cachedProvider", () => {
  function counting(label: string, files: Record<string, string>): SourceProvider & { calls: number } {
    const p = {
      label,
      calls: 0,
      has: (path: string) => (path in files ? true : undefined),
      async load(path: string) {
        p.calls++;
        const t = files[path];
        return t === undefined ? null : { path, text: t, lines: splitLines(t), origin: label };
      },
    };
    return p;
  }

  it("chain falls through to the next provider", async () => {
    const a = counting("a", { "x.c": "a\n" });
    const b = counting("b", { "y.c": "b\n" });
    const c = chainProvider([fixtureProvider(), a, b]);
    expect((await c.load("x.c"))!.origin).toBe("a");
    expect((await c.load("y.c"))!.origin).toBe("b");
    expect((await c.load("mm/filemap.c"))!.origin).toBe("fixtures");
    expect(await c.load("none.c")).toBeNull();
  });

  it("cache reuses loads and evicts least recently used", async () => {
    const a = counting("a", { "1": "1\n", "2": "2\n", "3": "3\n" });
    const c = cachedProvider(a, 2);
    await c.load("1");
    await c.load("2");
    await c.load("1"); // hit, 1 becomes most recent
    expect(a.calls).toBe(2);
    await c.load("3"); // evicts 2
    await c.load("1");
    expect(a.calls).toBe(3);
    await c.load("2");
    expect(a.calls).toBe(4);
  });
});
