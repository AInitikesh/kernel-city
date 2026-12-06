// @vitest-environment happy-dom
// T26: theme switching (device default, toggle, persistence) and the bottom sheet snaps.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BottomSheet, settle, snapHeights, step } from "./sheet";
import {
  _resetThemeForTests, currentTheme, initTheme, onThemeChange, setTheme, storedTheme, theme, THEME_STORAGE_KEY, toggleTheme,
} from "./theme";

function mockScheme(light: boolean): void {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: q.includes("light") ? light : false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

describe("theme", () => {
  beforeEach(() => {
    _resetThemeForTests();
    // Node's own (flagged) localStorage global can shadow happy-dom's: use a plain in-memory Storage.
    const m = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, String(v)),
      removeItem: (k: string) => void m.delete(k),
      clear: () => m.clear(),
      key: (i: number) => [...m.keys()][i] ?? null,
      get length() { return m.size; },
    });
    document.documentElement.removeAttribute("data-theme");
  });
  afterEach(() => vi.unstubAllGlobals());

  it("follows the device when nothing is stored", () => {
    mockScheme(true);
    expect(initTheme()).toBe("light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    _resetThemeForTests();
    document.documentElement.removeAttribute("data-theme");
    mockScheme(false);
    expect(initTheme()).toBe("dark");
  });

  it("the toggle flips, persists in localStorage, and notifies listeners", () => {
    mockScheme(false);
    initTheme();
    const seen: string[] = [];
    const off = onThemeChange((t) => seen.push(t.name));
    expect(toggleTheme()).toBe("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(theme().name).toBe("light");
    expect(seen).toEqual(["light"]);
    off();
    toggleTheme();
    expect(seen).toEqual(["light"]);
    expect(storedTheme()).toBe("dark");
  });

  it("a stored choice wins over the device on the next load", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    mockScheme(false);
    expect(initTheme()).toBe("light");
    expect(currentTheme()).toBe("light");
  });

  it("clearing the choice follows the device again", () => {
    mockScheme(true);
    setTheme("dark");
    expect(currentTheme()).toBe("dark");
    setTheme(null);
    expect(storedTheme()).toBeNull();
    expect(currentTheme()).toBe("light");
  });
});

describe("bottom sheet", () => {
  const H = snapHeights(700);

  it("snap heights: closed < peek < half < full", () => {
    expect(H.closed).toBe(0);
    expect(H.peek).toBeLessThan(H.half);
    expect(H.half).toBeLessThan(H.full);
    expect(H.full).toBe(700);
    // A short viewport never puts peek above full.
    const s = snapHeights(100);
    expect(s.peek).toBeLessThanOrEqual(s.full);
  });

  it("a slow release settles on the nearest snap", () => {
    expect(settle(H.peek + 10, 0, H)).toBe("peek");
    expect(settle(H.half - 20, 0.1, H)).toBe("half");
    expect(settle(H.full - 30, -0.1, H)).toBe("full");
    expect(settle(20, 0, H)).toBe("closed");
    expect(settle(20, 0, H, false)).toBe("peek");
  });

  it("a flick moves one snap in its direction", () => {
    expect(settle(H.peek + 5, 1.2, H)).toBe("half");
    expect(settle(H.half - 5, -1.2, H)).toBe("peek");
    expect(settle(H.full, 2, H)).toBe("full");
    expect(settle(H.peek - 5, -1, H)).toBe("closed");
  });

  it("step() walks the snap order", () => {
    expect(step("peek", 1)).toBe("half");
    expect(step("full", 1)).toBe("full");
    expect(step("peek", -1)).toBe("closed");
    expect(step("peek", -1, false)).toBe("peek");
  });

  it("drives the element: height, data-snap, inert when closed, keyboard and drag", () => {
    const el = document.createElement("div");
    const handle = document.createElement("button");
    el.append(handle);
    document.body.append(el);
    const snaps: string[] = [];
    const sheet = new BottomSheet({ el, handle, avail: () => 700, onSnap: (s) => snaps.push(s) });
    expect(el.dataset.snap).toBe("closed");
    expect(el.hasAttribute("inert")).toBe(true);
    sheet.set("peek");
    expect(el.style.height).toBe(H.peek + "px");
    expect(el.hasAttribute("inert")).toBe(false);
    handle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp" }));
    expect(sheet.snap).toBe("half");
    handle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    expect(sheet.snap).toBe("peek");
    // Drag up 400 px in 200 ms: a flick upwards from peek.
    expect(sheet.dragBy(-400, 200)).toBe("full");
    // Slow drag down to around half.
    expect(sheet.dragBy(H.full - H.half - 10, 2000)).toBe("half");
    expect(snaps).toEqual(["peek", "half", "peek", "full", "half"]);
    sheet.enable(false);
    expect(el.dataset.snap).toBeUndefined();
    expect(el.style.height).toBe("");
    expect(el.hasAttribute("inert")).toBe(false);
    sheet.dispose();
  });
});
