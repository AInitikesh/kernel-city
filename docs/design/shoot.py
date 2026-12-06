#!/usr/bin/env python3
"""T26 screenshots and phone-layout checks, in headless Chromium.

    make shots-T26                       # serves the app, then runs this
    python3 docs/design/shoot.py --url http://127.0.0.1:5226/ [--out docs/design/screenshots] [--check-only]

For each theme (dark, light) and size (phone 390x844, tablet 820x1180, desktop
1440x900) it opens the app on a deep link to a function, waits for the data,
and saves <theme>-<size>.webp (and the gallery page as gallery-<theme>.webp).
Then on the phone layout it checks that every pane opens and closes (Details,
Layers, Source, Drivers, the palette and the actions dialog) and that the theme
toggle survives a reload. Each check prints PASS/FAIL; exit 1 if any failed.
Needs Python Playwright with Chromium, and ImageMagick `convert` for WebP
(without it the PNGs are kept).
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

SIZES = {"phone": (390, 844), "tablet": (820, 1180), "desktop": (1440, 900)}
SYM = "mm/filemap.c:filemap_read"
results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""), flush=True)


def wait(page, expr: str, timeout: float = 60.0):
    end = time.time() + timeout
    while time.time() < end:
        v = page.evaluate(expr)
        if v:
            return v
        time.sleep(0.2)
    return None


IDLE = "(() => { const a = window.kernelCityApp; return a && a.pending === 0 ? true : false })()"
SELECTED = f"(() => {{ const s = window.kernelCity && window.kernelCity.store.get().selection; return s && s.id === '{SYM}' }})()"


def save(page, out: str, name: str, full_page: bool = False) -> str:
    png = os.path.join(out, name + ".png")
    page.screenshot(path=png, full_page=full_page)
    if shutil.which("convert"):
        webp = os.path.join(out, name + ".webp")
        subprocess.run(["convert", png, "-quality", "80", webp], check=True)
        os.remove(png)
        return webp
    return png


def context(browser, theme: str, size: str):
    w, h = SIZES[size]
    touch = size != "desktop"
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1,
                              is_mobile=size == "phone", has_touch=touch,
                              color_scheme="dark" if theme == "dark" else "light")
    ctx.add_init_script(f"try {{ localStorage.setItem('kc-theme', '{theme}') }} catch (e) {{}}")
    return ctx


def open_app(page, base: str) -> None:
    page.goto(base + "#view=city&sym=" + SYM)
    wait(page, "document.querySelector('.kc-shell') ? true : false", 60)
    wait(page, SELECTED, 60)
    wait(page, IDLE, 60)
    time.sleep(1.5)  # let the camera settle and a few frames render


def shots(browser, base: str, out: str) -> None:
    for theme in ("dark", "light"):
        for size in SIZES:
            ctx = context(browser, theme, size)
            page = ctx.new_page()
            open_app(page, base)
            if size != "phone":
                page.evaluate("window.kernelCity.store.set({ pane: 'source' })")
                wait(page, "document.querySelector('.kc9-g') ? true : false", 30)
                time.sleep(0.8)
            got = page.evaluate("document.documentElement.dataset.theme")
            check(f"{theme} {size}: theme applied", got == theme, str(got))
            print("  saved", save(page, out, f"{theme}-{size}"))
            ctx.close()
        ctx = context(browser, theme, "desktop")
        page = ctx.new_page()
        page.goto(base + "design.html")
        wait(page, "document.querySelector('.g-wrap') ? true : false", 30)
        time.sleep(0.5)
        print("  saved", save(page, out, f"gallery-{theme}", full_page=True))
        ctx.close()


def sheet_snap(page) -> str:
    return page.evaluate("document.querySelector('.kc-dock').dataset.snap || ''")


def phone_checks(browser, base: str, out: str) -> None:
    ctx = context(browser, "dark", "phone")
    page = ctx.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    open_app(page, base)
    check("phone: layout is phone", page.evaluate("document.querySelector('.kc-shell').dataset.layout") == "phone")
    check("phone: a selection opens the sheet at peek", sheet_snap(page) == "peek", sheet_snap(page))
    check("phone: overlay chips live in the sheet", page.evaluate("!!document.querySelector('.kc-dock .kc-overlays')"))

    small = page.evaluate("""[...document.querySelectorAll('.kc-top button, .kc-bottombar button')]
        .filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return [b.getAttribute('aria-label') || b.textContent.trim(), Math.round(r.width), Math.round(r.height)] })
        .filter(([, w, h]) => w < 44 || h < 44)""")
    check("phone: top and bottom bar targets are at least 44 px", not small, str(small))

    # Details: tap the open tab to close, again to open.
    page.click(".kc-bottombar button:has-text('Details')")
    check("phone: Details closes the sheet", wait(page, "document.querySelector('.kc-dock').dataset.snap === 'closed'", 5), sheet_snap(page))
    page.click(".kc-bottombar button:has-text('Details')")
    ok = wait(page, "document.querySelector('.kc-dock').dataset.snap !== 'closed' && document.querySelector('.kc-dock').dataset.tab === 'info'", 5)
    check("phone: Details opens the inspector", ok and page.is_visible('[data-testid="kc-inspector"]'), sheet_snap(page))

    page.click(".kc-bottombar button:has-text('Layers')")
    ok = wait(page, "document.querySelector('.kc-dock').dataset.tab === 'layers' && ['half','full'].includes(document.querySelector('.kc-dock').dataset.snap)", 5)
    check("phone: Layers opens the overlays in the sheet", ok and page.is_visible(".kc-dock .kc-overlays"), sheet_snap(page))
    time.sleep(0.4)
    save(page, out, "dark-phone-layers")
    page.click(".kc-bottombar button:has-text('Layers')")
    check("phone: Layers closes again", wait(page, "document.querySelector('.kc-dock').dataset.snap === 'closed'", 5))

    for pane, probe in (("source", ".kc9-g"), ("drivers", ".kc-pane-body")):
        page.evaluate(f"window.kernelCity.store.set({{ pane: '{pane}' }})")
        ok = wait(page, f"document.querySelector('.kc-dock').dataset.tab === 'pane' && document.querySelector('.kc-dock').dataset.snap !== 'closed' && !document.querySelector('.kc-pane').hidden && !!document.querySelector('{probe}')", 30)
        check(f"phone: {pane} pane opens in the sheet", ok, sheet_snap(page))
        if pane == "source":
            time.sleep(0.6)
            save(page, out, "dark-phone-source")
        page.click(".kc-dock-close")
        check(f"phone: {pane} pane closes with the sheet's close button", wait(page, "document.querySelector('.kc-dock').dataset.snap === 'closed'", 5))
        page.evaluate("window.kernelCity.store.set({ pane: null })")

    page.click(".kc-search-btn")
    check("phone: search opens the palette", wait(page, "!document.querySelector('.kc-palette').hidden", 5))
    page.fill(".kc-palette-input", "filemap_read")
    check("phone: palette finds a symbol", wait(page, "[...document.querySelectorAll('.kc-pal-item')].some(e => e.textContent.includes('filemap_read'))", 30))
    save(page, out, "dark-phone-palette")
    page.keyboard.press("Escape")
    check("phone: Escape closes the palette", wait(page, "document.querySelector('.kc-palette').hidden", 5))

    page.click(".kc-menu-btn")
    ok = wait(page, "!document.querySelector('.kc-help').hidden", 5)
    title = page.text_content(".kc-help .ds-dialog__title") or ""
    check("phone: menu opens the actions dialog", ok and title == "Actions", title)
    page.click(".kc-help button[aria-label='Close']")
    check("phone: actions dialog closes", wait(page, "document.querySelector('.kc-help').hidden", 5))

    # Phones hide the top-bar toggle; the theme switch is a row in the actions menu.
    page.click(".kc-menu-btn")
    page.click(".kc-help button:has-text('Switch dark / light theme')")
    check("phone: theme toggle (actions menu) switches to light", wait(page, "document.documentElement.dataset.theme === 'light'", 5))
    stored = page.evaluate("localStorage.getItem('kc-theme')")
    check("phone: theme choice is stored in localStorage", stored == "light", str(stored))
    check("phone: no page errors", not errors, "; ".join(errors[:3]))
    ctx.close()

    # Persistence across a real reload, without the seeding init script.
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, color_scheme="dark")
    page = ctx.new_page()
    page.goto(base)
    wait(page, "document.querySelector('.kc-shell') ? true : false", 60)
    first = page.evaluate("document.documentElement.dataset.theme")
    page.click(".kc-menu-btn")
    page.click(".kc-help button:has-text('Switch dark / light theme')")
    page.reload()
    wait(page, "document.querySelector('.kc-shell') ? true : false", 60)
    after = page.evaluate("document.documentElement.dataset.theme")
    check("theme follows the device by default, and the toggle persists across a reload", first == "dark" and after == "light", f"{first} -> {after}")
    ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:5226/")
    ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "screenshots"))
    ap.add_argument("--check-only", action="store_true")
    a = ap.parse_args()
    base = a.url.split("#")[0].rstrip("/") + "/"
    os.makedirs(a.out, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        if not a.check_only:
            shots(browser, base, a.out)
        phone_checks(browser, base, a.out)
        browser.close()
    failed = [r for r in results if not r[1]]
    print(f"{len(results) - len(failed)}/{len(results)} checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
