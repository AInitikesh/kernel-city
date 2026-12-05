#!/usr/bin/env python3
"""End-to-end tests of the built app in headless Chromium (T18).

    make e2e-T18                 # vite build + vite preview on T18_PORT + this script
    python3 pipeline/T18/e2e.py --url http://127.0.0.1:5219/

Needs Python Playwright with a Chromium (`python3 -m playwright install chromium`).
It drives the real app: the T17 pack (data/pkg when it was built, else the
committed fixture pack), the T4 city, T9 source pane, T11 views and the
overlays. Each check prints PASS/FAIL; exit 1 if any failed. Rendering speed is
not measured here (no GPU in headless Chromium); see docs/handoff/T18.md for the
benchmark links to open on a real GPU.
"""
from __future__ import annotations

import argparse
import json
import sys
import time

from playwright.sync_api import sync_playwright

PIN = "28a23309c8e4"
results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""), flush=True)


def wait(page, expr: str, timeout: float = 60.0):
    """Poll a JS expression until it is truthy; returns its value (or None on timeout)."""
    end = time.time() + timeout
    while time.time() < end:
        v = page.evaluate(expr)
        if v:
            return v
        time.sleep(0.2)
    return None


IDLE = "(() => { const a = window.kernelCityApp; return a && a.pending === 0 && a.detail ? true : false })()"


def run(url: str, headed: bool) -> int:
    base = url.split("#")[0].rstrip("/") + "/"
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=not headed, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = browser.new_context(viewport={"width": 1400, "height": 900})
        page = ctx.new_page()
        errors: list[str] = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))

        # 1. Cold first view: what was fetched before the first frame.
        page.goto(base)
        fv = wait(page, "window.kernelCityApp && window.kernelCityApp.firstView")
        app = page.evaluate("(() => { const a = window.kernelCityApp; return {mode: a.mode, files: a.data.allFiles().length, "
                            "buildings: a.data.layout.buildings.length, source: a.data.source} })()")
        check("app starts on the T17 pack", app["mode"] == "pack", json.dumps(app))
        check("first view under 2 MB transferred", bool(fv) and fv["transferBytes"] < 2_000_000,
              f"{fv and fv['transferBytes']} bytes, {fv and len(fv['resources'])} requests")
        status = page.text_content(".kc-status") or ""
        check("status bar names the pin and the file count", PIN in status and f"{app['files']} files" in status, status[:120])
        wait(page, IDLE)

        # 2. Deep link to a function in an unloaded shard.
        sym = page.evaluate("window.kernelCityApp.pack.names().then(n => (n.find(s => s.id === 'mm/filemap.c:filemap_read') || n.find(s => s.id.startsWith('fs/ext4/')) || n[0]).id)")
        page.goto(base + "#view=city&sym=" + sym)
        ok = wait(page, f"(() => {{ const s = window.kernelCity.store.get().selection; return s && s.id === {json.dumps(sym)} }})()", 30)
        crumbs = page.text_content(".kc-crumbs") or ""
        name = sym.split(":")[1].split("@")[0]
        check("view link to a symbol selects it after its shard loads", bool(ok) and name + "()" in crumbs, crumbs)
        wait(page, IDLE)
        insp = page.text_content('[data-testid="kc-inspector"]') or ""
        check("inspector shows the function with callers and calls", name + "()" in insp and "Calls" in insp, insp[:100])

        # 3. Source pane: verified blob, kernel-doc header, call-count gutter.
        page.keyboard.press("s")
        got = wait(page, "(() => { const b = document.querySelector('.kc9-badge'); return b ? b.textContent : null })()", 60)
        check("source pane serves the file at the pin, blob verified",
              bool(got) and PIN in got and "kc9-ok" in (page.get_attribute(".kc9-badge", "class") or ""), str(got))
        gut = wait(page, "[...document.querySelectorAll('.kc9-g')].filter(g => g.textContent.trim()).length", 30)
        check("call-count gutter is filled from the shards", bool(gut), f"{gut} gutter marks")
        page.keyboard.press("s")

        # 4. Palette over every symbol (T17 names index).
        page.keyboard.press("Control+k")
        page.fill(".kc-palette-input", "@ext4_writepages")
        wait(page, "document.querySelector('.kc-pal-item') && document.querySelector('.kc-pal-item').textContent.includes('ext4_writepages()')", 60)
        page.keyboard.press("Enter")
        ok = wait(page, "(() => { const s = window.kernelCity.store.get().selection; return s && s.id === 'fs/ext4/inode.c:ext4_writepages' })()", 30)
        check("palette finds a symbol outside the loaded shards and selects it", bool(ok))
        wait(page, IDLE)

        # 5. Overlays: one colour priority, one legend host.
        for k in ("b", "x", "y", "o", "r", "t"):  # Config, Context, History, Owners, Roads, Trace
            page.keyboard.press(k)
        time.sleep(1)
        order = wait(page, "(() => { const v = window.kernelCity.scene().view(); const o = v && v.model.tintOrder(); return o && o.length === 3 ? o : null })()", 60)
        check("tint layers compose base < history < context < config", order == ["history", "context", "config"], str(order))
        host = page.evaluate("[...document.querySelector('[data-testid=kc-overlay-host]').children].map(e => e.className.split(' ')[0])")
        check("overlay legends and panels share the shell's host", len(host) >= 5, ",".join(host))
        page.keyboard.press("t")
        page.keyboard.press("y")

        # 6. Other views.
        page.keyboard.press("3")
        g = wait(page, "document.querySelector('.kc-status').textContent.includes('nodes') && document.querySelector('.kc-status').textContent", 20)
        check("call graph view attaches to the shell (no window lookup)", bool(g), (g or "")[-80:])
        page.keyboard.press("2")
        m = wait(page, "window.kernelCity.scene() && window.kernelCity.scene().id !== 'graph-2d' && window.kernelCity.store.get().view === 'map'", 20)
        check("map view mounts", bool(m))
        page.keyboard.press("1")

        # 7. Invented names are not displayed.
        page.goto(base + "#file=mm/invented_by_nobody.c")
        wait(page, "window.kernelCityApp")
        time.sleep(1)
        sel = page.evaluate("window.kernelCity.store.get().selection")
        check("a link to an invented path selects nothing", sel is None, str(sel))

        # 8. Fixture mode (what CI tests) still starts.
        page.goto(base + "?fixtures=1")
        fx = wait(page, "window.kernelCityApp && window.kernelCityApp.mode")
        check("?fixtures=1 runs on the fixture documents", fx == "fixtures", str(fx))

        real_errors = [e for e in errors if "favicon" not in e]
        check("no console errors", not real_errors, "; ".join(real_errors[:3]))
        browser.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} e2e checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:5219/")
    ap.add_argument("--headed", action="store_true")
    a = ap.parse_args()
    sys.exit(run(a.url, a.headed))
