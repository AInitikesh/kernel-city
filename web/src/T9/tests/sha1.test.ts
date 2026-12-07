import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sha1 } from "../sha1";
import { gitBlobId } from "../source";

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const enc = (s: string) => new TextEncoder().encode(s);

describe("pure-JS sha1", () => {
  it("matches the FIPS 180 test vectors", () => {
    expect(hex(sha1(enc("")))).toBe("da39a3ee5e6b4b0d3255bfef95601890afd80709");
    expect(hex(sha1(enc("abc")))).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
    expect(hex(sha1(enc("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"))))
      .toBe("84983e441c3bd26ebaae4aa1f95129e5e54670f1");
  });

  it("matches node's sha1 at every padding boundary and on large input", () => {
    for (const n of [0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 128, 1000, 300_000]) {
      const buf = new Uint8Array(n).map((_, i) => (i * 131 + 7) & 0xff);
      expect(hex(sha1(buf)), `length ${n}`).toBe(createHash("sha1").update(buf).digest("hex"));
    }
  });
});

describe("gitBlobId without WebCrypto (plain http on a LAN host)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("still gives git's blob id", async () => {
    vi.stubGlobal("crypto", {}); // secure-context-only: no subtle
    // `printf 'hello\n' | git hash-object --stdin`
    expect(await gitBlobId(enc("hello\n"))).toBe("ce013625030ba8dba906f756967f9e9ca394464a");
  });
});
