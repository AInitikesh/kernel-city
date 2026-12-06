// Where overlay legends and panels go (T18). The T5 shell gives overlays one
// host element over the scene (ShellContext.overlayHost), which stacks its
// children from the bottom so T10's legend, T12/T14/T16's legends, T13's trace
// panel and T15's history panel no longer sit on top of each other.
// Without a shell (task demos, tests) the element goes where it used to:
// absolutely positioned in the fallback element (the scene's canvas parent).

export interface HostContext {
  overlayHost?(): HTMLElement;
}

/**
 * Append an overlay's legend or panel `el`. With a shell host, the absolute
 * placement in el's inline style is cleared so the host's flow positions it.
 * wide: take a whole row (panels such as T13's trace timeline).
 * Returns the parent used, or null if there is none.
 */
export function mountOverlayEl(
  el: HTMLElement,
  ctx: HostContext | null | undefined,
  fallback: HTMLElement | null | undefined,
  opts: { wide?: boolean } = {},
): HTMLElement | null {
  const host = ctx?.overlayHost?.();
  if (host) {
    // T26: in the shell, the design system styles every legend and panel (ds-legend /
    // ds-card from web/src/design/components.css); the inline look of task demos is dropped.
    el.style.cssText = "position: relative";
    el.classList.add("kc-ovh-item", opts.wide ? "ds-card" : "ds-legend");
    if (opts.wide) el.classList.add("kc-ovh-wide");
    host.append(el);
    return host;
  }
  if (!fallback) return null;
  if (typeof getComputedStyle === "function" && getComputedStyle(fallback).position === "static") fallback.style.position = "relative";
  fallback.append(el);
  return fallback;
}
