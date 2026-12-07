import { describe, expect, it, vi } from "vitest";
import { counterAction, fetchVisitors, formatVisitors, VISITED_KEY, type CounterEnv } from "../visitors";

const conf = { service: "https://counter.example/", namespace: "ns", key: "visitors" };
const hosts = ["site.example"];

function mem(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

function env(over: Partial<CounterEnv> & { value?: number; ok?: boolean } = {}): CounterEnv & { calls: string[] } {
  const calls: string[] = [];
  const f = vi.fn(async (url: string) => {
    calls.push(url);
    return { ok: over.ok ?? true, json: async () => ({ value: over.value ?? 42 }) } as Response;
  });
  return { hostname: "site.example", webdriver: false, storage: mem(), fetch: f as unknown as typeof fetch, ...over, calls };
}

describe("visitor counter", () => {
  it("counts a new browser once on the public host, then only reads", async () => {
    const e = env();
    expect(await fetchVisitors(e, conf, hosts)).toBe(42);
    expect(e.calls[0]).toBe("https://counter.example/hit/ns/visitors");
    expect((e.storage as ReturnType<typeof mem>).m.get(VISITED_KEY)).toBe("1");
    await fetchVisitors(e, conf, hosts);
    expect(e.calls[1]).toBe("https://counter.example/get/ns/visitors");
  });

  it("only reads on other hosts and makes no request in automated browsers", async () => {
    expect(counterAction({ hostname: "192.168.1.5", webdriver: false, storage: null }, hosts)).toBe("get");
    const bot = env({ webdriver: true });
    expect(await fetchVisitors(bot, conf, hosts)).toBeNull();
    expect(bot.calls).toHaveLength(0);
  });

  it("hides on errors and without config", async () => {
    expect(await fetchVisitors(env({ ok: false }), conf, hosts)).toBeNull();
    const thrower = env({ fetch: (async () => { throw new Error("offline"); }) as unknown as typeof fetch });
    expect(await fetchVisitors(thrower, conf, hosts)).toBeNull();
    expect(await fetchVisitors(env(), null, hosts)).toBeNull();
  });

  it("formats the count", () => {
    expect(formatVisitors(1)).toBe("1 visitor");
    expect(formatVisitors(12345)).toBe("12,345 visitors");
  });
});
