// Tiny observable app state. No framework: subscribers get the new and previous state.

import type { Selection, ScenePick, ViewId } from "./types";

export interface AppState {
  view: ViewId;
  selection: Selection;
  hover: ScenePick | null;
  /** Id of the open PaneSlot, or null. */
  pane: string | null;
  inspector: boolean;
  overlays: Record<string, boolean>;
  palette: boolean;
  help: boolean;
}

export const initialState: AppState = {
  view: "city",
  selection: null,
  hover: null,
  pane: null,
  inspector: true,
  overlays: {},
  palette: false,
  help: false,
};

export type Listener = (s: AppState, prev: AppState) => void;

export class Store {
  private s: AppState;
  private listeners = new Set<Listener>();

  constructor(init: Partial<AppState> = {}) {
    this.s = { ...initialState, ...init };
  }

  get(): AppState {
    return this.s;
  }

  set(patch: Partial<AppState>): void {
    const prev = this.s;
    const next = { ...prev, ...patch };
    let changed = false;
    for (const k of Object.keys(patch) as (keyof AppState)[]) {
      if (!sameValue(prev[k], next[k])) changed = true;
    }
    if (!changed) return;
    this.s = next;
    for (const l of [...this.listeners]) l(next, prev);
  }

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

export function sameSelection(a: Selection, b: Selection): boolean {
  if (a === b) return true;
  if (!a || !b || a.kind !== b.kind) return false;
  return a.kind === "symbol" ? a.id === (b as { id: string }).id : a.path === (b as { path: string }).path;
}

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a && b && typeof a === "object" && typeof b === "object") {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  return false;
}
