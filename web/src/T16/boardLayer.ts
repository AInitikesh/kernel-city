// three.js side of the signboards: one Sprite per placed board (canvas texture,
// constant screen size, drawn over the city) plus thin posts down to the plot.
// Lives in T4's overlay group; it never touches building colours.

import * as THREE from "three";
import type { Candidate, Placed } from "./placement";
import { boardText, clip, type OwnerBoard } from "./owners";
import { theme } from "../design/theme";
import { font, hexInt, paletteHex } from "../design/tokens";

export const FONT_PX = 12;
export const LINE_PX = 15;
export const PAD_PX = 6;
export const MAX_CHARS = 46;

export interface BoardStyle {
  bg: string; border: string; head: string; title: string; text: string;
}

/** Board colours from the T26 tokens of the theme in effect: blue section boards, amber summary boards. */
function boardStyle(kind: OwnerBoard["kind"]): BoardStyle {
  const t = theme();
  const accent = paletteHex(kind === "summary" ? t.ramps.owners.summary : t.ramps.owners.section);
  return { bg: t.color["surface-glass"], border: accent, head: accent, title: t.color["text-primary"], text: t.color["text-secondary"] };
}

/** Lines a board shows at a detail level, clipped to MAX_CHARS. */
export function boardLines(b: OwnerBoard, detail: boolean): string[] {
  const t = boardText(b);
  return (detail ? [...t.head, ...t.detail] : t.head).map((s) => clip(s, MAX_CHARS));
}

/** Board size in CSS px for monospace text with character width `charW`. */
export function measureLines(lines: readonly string[], charW: number): { w: number; h: number } {
  const chars = lines.reduce((m, s) => Math.max(m, s.length), 0);
  return { w: Math.ceil(chars * charW) + PAD_PX * 2, h: lines.length * LINE_PX + PAD_PX * 2 - 2 };
}

/** Paints a board into a texture. Injected so the layer can run without a DOM (tests). */
export type Painter = (lines: readonly string[], kind: OwnerBoard["kind"], size: { w: number; h: number }) => THREE.Texture;

export function canvasPainter(dpr = typeof devicePixelRatio === "number" ? devicePixelRatio : 1): Painter {
  return (lines, kind, size) => {
    const st = boardStyle(kind);
    const cv = document.createElement("canvas");
    cv.width = Math.ceil(size.w * dpr);
    cv.height = Math.ceil(size.h * dpr);
    const g = cv.getContext("2d")!;
    g.scale(dpr, dpr);
    g.fillStyle = st.bg;
    roundRect(g, 0.5, 0.5, size.w - 1, size.h - 1, 6);
    g.fill();
    g.strokeStyle = st.border;
    g.lineWidth = 1;
    g.stroke();
    g.textBaseline = "top";
    lines.forEach((s, i) => {
      g.font = `${i <= 1 ? "bold " : ""}${FONT_PX}px ${font.mono}`;
      g.fillStyle = i === 0 ? st.head : i === 1 ? st.title : st.text;
      g.fillText(s, PAD_PX, PAD_PX + i * LINE_PX);
    });
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  };
}

/** Width of one monospace character at FONT_PX (bold, the widest case). */
export function measureCharWidth(): number {
  if (typeof document === "undefined") return FONT_PX * 0.62;
  const g = document.createElement("canvas").getContext("2d");
  if (!g) return FONT_PX * 0.62;
  g.font = `bold ${FONT_PX}px ${font.mono}`;
  return g.measureText("MMMMMMMMMM").width / 10;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

interface Entry { tex: THREE.Texture; size: { w: number; h: number }; used: number }

export class SignboardLayer {
  readonly group = new THREE.Group();
  private sprites: THREE.Sprite[] = [];
  private poles: THREE.LineSegments;
  private cache = new Map<string, Entry>();
  private tick = 0;

  constructor(private painter: Painter, private maxCached = 256) {
    this.group.name = "T16.signboards";
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(0), 3));
    this.poles = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: hexInt(theme().color["text-muted"]), transparent: true, opacity: 0.55 }),
    );
    this.poles.name = "T16.posts";
    this.poles.frustumCulled = false;
    this.group.add(this.poles);
  }

  /** Board lines and size, painting and caching the texture on first use. */
  entry(b: OwnerBoard, detail: boolean, charW: number): Entry {
    const id = `${theme().name}:${detail ? "D" : "C"}:${b.path}`; // T26: a theme switch paints new textures
    let e = this.cache.get(id);
    if (!e) {
      const lines = boardLines(b, detail);
      const size = measureLines(lines, charW);
      e = { tex: this.painter(lines, b.kind, size), size, used: 0 };
      this.cache.set(id, e);
    }
    e.used = this.tick;
    return e;
  }

  /**
   * Show the placed boards. `scale` = world size of one CSS px at depth 1
   * (2 tan(fov/2) / viewportH), for sizeAttenuation-free sprites.
   */
  show(placed: readonly Placed[], cands: readonly Candidate[], boards: (c: Candidate) => OwnerBoard, charW: number, scale: number): void {
    this.tick++;
    while (this.sprites.length < placed.length) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false }));
      s.center.set(0.5, 0);
      s.renderOrder = 20;
      s.frustumCulled = false;
      s.name = "T16.board";
      this.sprites.push(s);
      this.group.add(s);
    }
    const pos = new Float32Array(placed.length * 6);
    placed.forEach((p, i) => {
      const c = cands[p.c]!;
      const e = this.entry(boards(c), p.detail, charW);
      const s = this.sprites[i]!;
      const m = s.material as THREE.SpriteMaterial;
      if (m.map !== e.tex) { m.map = e.tex; m.needsUpdate = true; }
      s.position.set(c.x, c.y, c.z);
      s.scale.set(e.size.w * scale, e.size.h * scale, 1);
      s.visible = true;
      s.userData = { path: c.path, detail: p.detail };
      pos.set([c.x, 0, c.z, c.x, c.y, c.z], i * 6);
    });
    for (let i = placed.length; i < this.sprites.length; i++) this.sprites[i]!.visible = false;
    this.poles.geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.poles.geometry.computeBoundingSphere();
    this.evict();
  }

  /** Paths of the boards currently shown (for tests and the HUD). */
  shown(): { path: string; detail: boolean }[] {
    return this.sprites.filter((s) => s.visible).map((s) => s.userData as { path: string; detail: boolean });
  }

  clear(): void {
    this.show([], [], () => { throw new Error("unused"); }, 1, 1);
  }

  dispose(): void {
    for (const e of this.cache.values()) e.tex.dispose();
    this.cache.clear();
    for (const s of this.sprites) s.material.dispose();
    this.poles.geometry.dispose();
    (this.poles.material as THREE.Material).dispose();
  }

  private evict(): void {
    if (this.cache.size <= this.maxCached) return;
    const old = [...this.cache.entries()].sort((a, b) => a[1].used - b[1].used);
    for (const [id, e] of old.slice(0, this.cache.size - this.maxCached)) {
      if (e.used === this.tick) break;
      e.tex.dispose();
      this.cache.delete(id);
    }
  }
}
