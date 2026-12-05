// Keyboard combos: parsing, matching and display. Pure, testable without a DOM.

export interface KeyLike {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
}

export interface Combo {
  key: string; // lower-case key value, e.g. "k", "escape", "?", "1"
  mod: boolean; // Ctrl on Linux/Windows, Cmd on macOS ("Ctrl" and "Mod" both mean this)
  alt: boolean;
  shift: boolean;
}

/** "Ctrl+K", "Mod+K", "Shift+F", "?", "Escape" -> Combo. */
export function parseCombo(s: string): Combo {
  const parts = s.split("+").map((p) => p.trim());
  // "Ctrl++" style: a trailing empty part means the key is "+".
  let key = parts.pop() ?? "";
  if (key === "" && parts.length) {
    parts.pop();
    key = "+";
  }
  const mods = parts.map((p) => p.toLowerCase());
  return {
    key: normKey(key),
    mod: mods.includes("ctrl") || mods.includes("mod") || mods.includes("cmd") || mods.includes("meta"),
    alt: mods.includes("alt") || mods.includes("option"),
    shift: mods.includes("shift"),
  };
}

function normKey(k: string): string {
  const l = k.toLowerCase();
  if (l === "esc") return "escape";
  if (l === "space") return " ";
  return l;
}

/** Shift is ignored for printable symbols like "?" whose key value already implies it. */
export function matches(combo: Combo, e: KeyLike): boolean {
  const key = normKey(e.key);
  if (key !== combo.key) return false;
  const mod = !!(e.ctrlKey || e.metaKey);
  if (mod !== combo.mod) return false;
  if (!!e.altKey !== combo.alt) return false;
  const symbol = combo.key.length === 1 && !/[a-z0-9]/.test(combo.key);
  if (!symbol && !!e.shiftKey !== combo.shift) return false;
  return true;
}

export function isMac(platform: string = typeof navigator !== "undefined" ? navigator.platform : ""): boolean {
  return /mac|iphone|ipad/i.test(platform);
}

const NAMES: Record<string, string> = {
  escape: "Esc", " ": "Space", arrowleft: "Left", arrowright: "Right", arrowup: "Up", arrowdown: "Down", enter: "Enter",
};

/** Display form: "Ctrl+K" on Linux, "Cmd+K" on macOS. */
export function formatCombo(s: string, mac = isMac()): string {
  const c = parseCombo(s);
  const out: string[] = [];
  if (c.mod) out.push(mac ? "Cmd" : "Ctrl");
  if (c.alt) out.push(mac ? "Option" : "Alt");
  if (c.shift) out.push("Shift");
  const k = c.key;
  out.push(NAMES[k] ?? (k.length === 1 ? k.toUpperCase() : k[0]!.toUpperCase() + k.slice(1)));
  return out.join("+");
}

/** True when focus is in a field where plain keys should type, not trigger commands. */
export function isTypingTarget(t: EventTarget | null): boolean {
  if (!t || typeof (t as HTMLElement).tagName !== "string") return false;
  const el = t as HTMLElement;
  const tag = el.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable === true;
}
