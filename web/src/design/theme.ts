// Runtime theme (T26). Dark "Neon night" or light "Bright daylight".
// Default: follow the device (prefers-color-scheme). An explicit choice from the
// top-bar switch is stored in localStorage and wins until it is cleared.
// The current theme is <html data-theme="dark|light">; tokens.css keys off it.
// Canvas and WebGL code subscribes with onThemeChange() and repaints.
import { resolveTheme, type ResolvedTheme, type ThemeName } from "./tokens";

export const THEME_STORAGE_KEY = "kc-theme";
const QUERY = "(prefers-color-scheme: light)";

type Listener = (t: ResolvedTheme) => void;
const listeners = new Set<Listener>();
let current: ThemeName | null = null;
let cache: ResolvedTheme | null = null;
let mediaBound = false;

function storage(): Storage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null; // privacy mode, sandboxed iframe
  }
}

/** The device preference (dark when it cannot be read, e.g. in node). */
export function systemTheme(): ThemeName {
  return typeof matchMedia === "function" && matchMedia(QUERY).matches ? "light" : "dark";
}

/** The stored explicit choice, or null when following the device. */
export function storedTheme(): ThemeName | null {
  const v = storage()?.getItem(THEME_STORAGE_KEY);
  return v === "dark" || v === "light" ? v : null;
}

/** The theme in effect. */
export function currentTheme(): ThemeName {
  if (current) return current;
  if (typeof document !== "undefined") {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark" || attr === "light") return attr;
  }
  return storedTheme() ?? systemTheme();
}

/** The theme in effect, resolved to colours (cached). */
export function theme(): ResolvedTheme {
  const name = currentTheme();
  if (!cache || cache.name !== name) cache = resolveTheme(name);
  return cache;
}

function apply(name: ThemeName): void {
  const changed = name !== currentTheme() || current === null;
  current = name;
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", name);
    const meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (meta) meta.setAttribute("content", theme().color["surface-raised"]);
  }
  if (changed) {
    const t = theme();
    for (const l of [...listeners]) l(t);
  }
}

/**
 * Set the theme. `persist` (default) stores it as the user's choice; null clears
 * the choice and follows the device again.
 */
export function setTheme(name: ThemeName | null, persist = true): void {
  const s = storage();
  if (persist) {
    if (name) s?.setItem(THEME_STORAGE_KEY, name);
    else s?.removeItem(THEME_STORAGE_KEY);
  }
  apply(name ?? systemTheme());
}

/** Flip between dark and light and remember the choice. Returns the new theme. */
export function toggleTheme(): ThemeName {
  const next: ThemeName = currentTheme() === "dark" ? "light" : "dark";
  setTheme(next);
  return next;
}

/** Apply the stored or device theme and follow device changes while no choice is stored. */
export function initTheme(): ThemeName {
  current = null;
  apply(storedTheme() ?? systemTheme());
  if (!mediaBound && typeof matchMedia === "function") {
    mediaBound = true;
    const mq = matchMedia(QUERY);
    const onChange = () => {
      if (!storedTheme()) apply(systemTheme());
    };
    if (typeof mq.addEventListener === "function") mq.addEventListener("change", onChange);
  }
  return currentTheme();
}

/** Called with the resolved theme on every change. Returns an unsubscribe function. */
export function onThemeChange(cb: Listener): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Tests only: forget the in-memory state. */
export function _resetThemeForTests(): void {
  current = null;
  cache = null;
  listeners.clear();
  mediaBound = false;
}
