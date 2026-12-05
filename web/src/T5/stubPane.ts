// Placeholder source pane so the demo shows where T9 plugs in. It displays only
// what the symbol data says (file and line range); T9 replaces it with real source.

import { h } from "./inspector";
import type { PaneSlot, Selection, ShellContext } from "./types";

export function stubSourcePane(): PaneSlot {
  let el: HTMLElement | null = null;
  let ctx: ShellContext | null = null;
  return {
    id: "source",
    title: "Source (placeholder until T9)",
    key: "S",
    mount(target, c) {
      el = target;
      ctx = c;
    },
    unmount() {
      el?.replaceChildren();
      el = null;
    },
    show(sel: Selection) {
      if (!el || !ctx) return;
      const box = h("div", "kc-stub-pane");
      box.style.padding = "12px";
      let what = "Select a file or function.";
      if (sel?.kind === "file") what = `${sel.path}: ${ctx.data.file(sel.path)?.lines ?? "?"} lines at the pinned commit.`;
      else if (sel?.kind === "symbol") {
        const s = ctx.data.symbol(sel.id);
        if (s) what = `${s.file} lines ${s.start_line}-${s.end_line}`;
      } else if (sel?.kind === "dir") what = `${sel.path}/ is a directory.`;
      box.append(h("p", "", what), h("p", "kc-insp-empty", "T9 mounts the source view here through the PaneSlot interface."));
      el.replaceChildren(box);
    },
  };
}
