// T26 design system: tokens, contrast, the generated CSS.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { auditAll, contrast, deltaE, formatChecks, luminance } from "./contrast";
import { renderTokensCss } from "./css";
import {
  layoutFor, palette, paletteHex, ramps, resolveTheme, scene, SUBSYSTEMS, subsystemOf, subsystems, THEMES, themes,
  type PaletteRef,
} from "./tokens";

describe("tokens", () => {
  it("both themes define the same semantic names", () => {
    expect(Object.keys(themes.light).sort()).toEqual(Object.keys(themes.dark).sort());
    expect(Object.keys(subsystems.light).sort()).toEqual(Object.keys(subsystems.dark).sort());
  });

  it("every reference points into the base palette", () => {
    const refs: PaletteRef[] = [];
    for (const t of THEMES) {
      for (const v of Object.values(themes[t])) refs.push(typeof v === "string" ? v : v.ref);
      refs.push(...Object.values(subsystems[t]));
      const r = ramps[t];
      refs.push(...r.churn, ...Object.values(r.age), ...Object.values(r.context), r.config.fog, ...Object.values(r.trace), ...Object.values(r.roads), ...Object.values(r.owners));
      const s = scene[t];
      refs.push(s.background, s.plotFrom, s.plotTo, s.hover, s.selection, s.district, s.label, s.labelStrong, s.sky, s.ground);
    }
    for (const r of refs) expect(paletteHex(r)).toMatch(/^#[0-9a-f]{6}$/);
    expect(Object.keys(palette).length).toBeGreaterThan(10);
  });

  it("maps paths to subsystems, everything unknown to other", () => {
    expect(subsystemOf("mm/filemap.c")).toBe("mm");
    expect(subsystemOf("fs/ext4/inode.c")).toBe("fs");
    expect(subsystemOf("Documentation")).toBe("Documentation");
    expect(subsystemOf("lib/string.c")).toBe("other");
    expect(subsystemOf("MAINTAINERS")).toBe("other");
    expect(SUBSYSTEMS).toHaveLength(13);
  });

  it("breakpoints: phone < 640 <= tablet < 1024 <= desktop", () => {
    expect(layoutFor(390)).toBe("phone");
    expect(layoutFor(639)).toBe("phone");
    expect(layoutFor(640)).toBe("tablet");
    expect(layoutFor(820)).toBe("tablet");
    expect(layoutFor(1024)).toBe("desktop");
    expect(layoutFor(1440)).toBe("desktop");
  });

  it("tokens.css is generated from tokens.ts (run `make tokens-T26` after editing tokens)", () => {
    const file = readFileSync(resolve(__dirname, "tokens.css"), "utf8");
    expect(file).toBe(renderTokensCss());
  });

  it("tokens.css respects reduced motion and follows the device theme", () => {
    const css = renderTokensCss();
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("--kc-dur-base: 0ms");
    expect(css).toContain("@media (prefers-color-scheme: light)");
    expect(css).toContain(':root[data-theme="light"]');
  });
});

describe("contrast", () => {
  it("WCAG maths", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#777777")).toBe(1);
    expect(luminance("#ffffff")).toBeCloseTo(1, 6);
    expect(deltaE("#ff0000", "#ff0000")).toBe(0);
  });

  it("every text/background pair is AA, UI glyphs 3:1, subsystems readable and distinct, in both themes", () => {
    const checks = auditAll();
    const failed = checks.filter((c) => !c.ok);
    expect(failed, formatChecks(checks)).toEqual([]);
    expect(checks.filter((c) => c.kind === "text").length).toBeGreaterThan(100);
    expect(checks.filter((c) => c.kind === "distinct").length).toBe(2 * ((13 * 12) / 2));
  });

  it("resolves a theme to concrete colours", () => {
    const d = resolveTheme("dark"), l = resolveTheme("light");
    expect(contrast(d.color["text-primary"], d.color["surface-base"])).toBeGreaterThan(12);
    expect(contrast(l.color["text-primary"], l.color["surface-base"])).toBeGreaterThan(12);
    expect(d.subsystem.mm).not.toBe(l.subsystem.mm);
  });
});
