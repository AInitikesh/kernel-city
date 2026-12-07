// Visitor counter: unique browsers that opened the public site, from a free counter
// service with no account (Abacus), configured in web/analytics.json.
// - On the listed hosts (the GitHub Pages site), a browser's first visit increments the
//   count ("hit") and later visits only read it ("get"), so reloads don't inflate it.
// - Elsewhere (LAN server, dev) the count is read, never incremented.
// - Automated browsers (navigator.webdriver: the e2e runs) make no request at all.
// Any failure (service down, offline, slow) hides the counter; the app never waits on it.
import cfg from "../../analytics.json";

export interface CounterConfig {
  service: string;
  namespace: string;
  key: string;
}

export interface CounterEnv {
  hostname: string;
  webdriver: boolean;
  storage: Pick<Storage, "getItem" | "setItem"> | null;
  fetch: typeof fetch;
}

export const VISITED_KEY = "kc-visited";

/** Which call to make, or null for none. */
export function counterAction(env: Pick<CounterEnv, "hostname" | "webdriver" | "storage">, hosts: string[]): "hit" | "get" | null {
  if (env.webdriver) return null;
  if (!hosts.includes(env.hostname)) return "get";
  let seen = false;
  try {
    seen = env.storage?.getItem(VISITED_KEY) === "1";
  } catch {
    seen = true; // storage blocked: don't count this browser again on every load
  }
  return seen ? "get" : "hit";
}

export function formatVisitors(n: number): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? "visitor" : "visitors"}`;
}

export async function fetchVisitors(
  env: CounterEnv,
  conf: CounterConfig | null | undefined = (cfg as { visitor_counter?: CounterConfig }).visitor_counter,
  hosts: string[] = (cfg as { hosts?: string[] }).hosts ?? [],
  timeoutMs = 5000,
): Promise<number | null> {
  if (!conf?.service || !conf.namespace || !conf.key) return null;
  const action = counterAction(env, hosts);
  if (!action) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const url = `${conf.service.replace(/\/$/, "")}/${action}/${encodeURIComponent(conf.namespace)}/${encodeURIComponent(conf.key)}`;
    const res = await env.fetch(url, { signal: ctl.signal, cache: "no-store" });
    if (!res.ok) return null;
    const body = (await res.json()) as { value?: unknown };
    const n = typeof body.value === "number" && Number.isFinite(body.value) ? body.value : null;
    if (n !== null && action === "hit") {
      try {
        env.storage?.setItem(VISITED_KEY, "1");
      } catch {
        /* storage blocked */
      }
    }
    return n;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function browserEnv(): CounterEnv {
  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  return { hostname: location.hostname, webdriver: !!navigator.webdriver, storage, fetch: window.fetch.bind(window) };
}
