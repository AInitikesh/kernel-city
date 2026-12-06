#!/usr/bin/env python3
"""Run every guided tour end to end in headless Chromium (T24 verification).

    make walk-T24                 # serves the app (vite on T24_PORT, default 5324), then runs this
    python3 pipeline/T24/walk_tours.py --url http://127.0.0.1:5324/ [--shots docs/design/screenshots]

For each size (phone 390x844, desktop 1440x900) and theme (dark, light) it opens
#tour=<id>&step=1 for every tour and presses Next (the step card's button) to the
end. Per step it checks: the step card shows that step, the selection is the
step's anchor, the view is the step's view, the link carries tour=&step=, the
runner reported no anchor it could not show, and the Tours panel is visible
(the side column on desktop, the sheet tab on phones). After Finish, the
overlays and pane are back to what they were. Then Back (history) must return to
the previous step. No page errors allowed. Exit 1 if any check failed.
With --shots, a few steps are saved as WebP (ImageMagick `convert`).
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SIZES = {"phone": (390, 844), "desktop": (1440, 900)}
# (size, theme, tour, 1-based step) -> screenshot name
SHOTS = {
    ("desktop", "dark", "boot-arm64", 4): "tour-dark-desktop-boot-graph",
    ("desktop", "light", "boot-arm64", 13): "tour-light-desktop-boot-trace",
    ("desktop", "dark", "driver-virtio-mmio", 8): "tour-dark-desktop-driver-confirmed",
    ("desktop", "light", "driver-virtio-mmio", 6): "tour-light-desktop-driver-dt",
    ("phone", "dark", "boot-arm64", 5): "tour-dark-phone-boot",
    ("phone", "light", "initcall-levels", 10): "tour-light-phone-initcalls",
}
results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> bool:
    results.append((name, bool(ok), detail))
    if not ok or os.environ.get("T24_VERBOSE"):
        print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""), flush=True)
    return bool(ok)


def wait(page, expr: str, timeout: float = 60.0):
    end = time.time() + timeout
    while time.time() < end:
        v = page.evaluate(expr)
        if v:
            return v
        time.sleep(0.15)
    return None


def save(page, out: str, name: str) -> None:
    png = os.path.join(out, name + ".png")
    page.screenshot(path=png)
    if shutil.which("convert"):
        subprocess.run(["convert", png, "-resize", "1200x1200>", "-quality", "72", os.path.join(out, name + ".webp")], check=True)
        os.remove(png)


STATE = """(() => {
  const t = window.kernelCityTours, s = window.kernelCity.store.get();
  const card = document.querySelector('[data-testid=kc-t24-step]');
  const panel = document.querySelector('.kc-side[data-panel=tours]');
  const r = panel ? panel.getBoundingClientRect() : null;
  return { idx: t ? t.runner.index : -1, running: !!(t && t.runner.running), notes: t ? t.runner.notes : [],
    step: card ? card.dataset.step : null, sel: s.selection, view: s.view, pane: s.pane, overlays: s.overlays,
    hash: location.hash, panelVisible: !!(r && r.width > 100 && r.height > 60 && !panel.hidden) };
})()"""


def sel_of(step: dict):
    s = step["anchors"].get("select")
    if not s:
        return None
    return ("symbol", s["sym"]) if "sym" in s else ("file", s["file"]) if "file" in s else ("dir", s["dir"])


def walk(browser, base: str, size: str, theme: str, tours: list[dict], shots: str | None) -> None:
    w, h = SIZES[size]
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1,
                              is_mobile=size == "phone", has_touch=size == "phone", color_scheme=theme)
    ctx.add_init_script(f"try {{ localStorage.setItem('kc-theme', '{theme}') }} catch (e) {{}}")
    page = ctx.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    for tour in tours:
        tag = f"{size}/{theme}/{tour['id']}"
        page.goto(base + "#overlays=owners")  # a user overlay, to check it is restored on exit
        wait(page, "!!window.kernelCity")
        page.goto(base + f"#overlays=owners&tour={tour['id']}&step=1")
        if not check(f"{tag}: deep link starts the tour", wait(page, "(() => { const t = window.kernelCityTours; return t && t.runner.running && t.runner.index === 0 })()", 30)):
            continue
        n = len(tour["steps"])
        for i, step in enumerate(tour["steps"], 1):
            page.evaluate("window.kernelCityTours.runner.settled")
            want = sel_of(step)
            ok = wait(page, f"""(() => {{ const s = window.kernelCity.store.get().selection; const w = {json.dumps(want)};
                return !w || (s && s.kind === w[0] && (s.id || s.path) === w[1]); }})()""", 30)
            page.wait_for_timeout(350 if shots else 120)
            st = page.evaluate(STATE)
            where = f"{tag} step {i}/{n}"
            check(f"{where}: card", st["step"] == str(i), str(st["step"]))
            check(f"{where}: selection", bool(ok), json.dumps(st["sel"]))
            if step["anchors"].get("view"):
                check(f"{where}: view", st["view"] == step["anchors"]["view"], st["view"])
            check(f"{where}: link", f"tour={tour['id']}" in st["hash"] and f"step={i}" in st["hash"], st["hash"])
            for ov in step["anchors"].get("overlays", []):
                check(f"{where}: overlay {ov}", st["overlays"].get(ov) is True)
            if step["anchors"].get("pane"):
                check(f"{where}: pane", st["pane"] == step["anchors"]["pane"], str(st["pane"]))
            check(f"{where}: panel visible", st["panelVisible"])
            if step["anchors"].get("trace") or step["anchors"].get("initcall") or step["anchors"].get("driver"):
                page.wait_for_function("() => window.kernelCityApp ? window.kernelCityApp.pending === 0 : true", timeout=60000)
                time.sleep(0.3)
                st = page.evaluate(STATE)
            check(f"{where}: anchors shown", not st["notes"], "; ".join(st["notes"]))
            key = (size, theme, tour["id"], i)
            if shots and key in SHOTS:
                if step["anchors"].get("trace"):
                    wait(page, "(() => { const o = window.kernelCity.overlay('trace'); return o && o.replay && !o.shardsPending })()", 30)
                page.wait_for_timeout(900)
                save(page, shots, SHOTS[key])
            if i < n:
                page.click("[data-testid=kc-t24-next]")
                page.mouse.move(w - 4, h - 4)
                wait(page, f"window.kernelCityTours.runner.index === {i}", 10)
        # Back through history returns to the previous step.
        if n > 1:
            page.go_back()
            back = wait(page, f"window.kernelCityTours.runner.index === {n - 2} && location.hash.includes('step={n - 1}')", 15)
            check(f"{tag}: Back returns to step {n - 1}", bool(back), page.evaluate("location.hash"))
            page.go_forward()
            wait(page, f"window.kernelCityTours.runner.index === {n - 1}", 15)
        page.evaluate("window.kernelCityTours.runner.settled")
        finish = page.query_selector("[data-testid=kc-t24-finish]")
        if check(f"{tag}: Finish button", finish is not None):
            finish.click()
            done = wait(page, "!window.kernelCityTours.runner.running", 10)
            st = page.evaluate(STATE)
            check(f"{tag}: exit restores overlays", bool(done) and st["overlays"] == {"owners": True} and "tour=" not in st["hash"], json.dumps(st["overlays"]) + " " + st["hash"])
    real = [e for e in errors if "favicon" not in e]
    check(f"{size}/{theme}: no page errors", not real, " | ".join(real[:3]))
    ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:5324/")
    ap.add_argument("--shots", default=None)
    ap.add_argument("--tours", default=str(ROOT / "web/src/T24/tours"))
    ap.add_argument("--only", default=None, help="comma-separated tour ids")
    a = ap.parse_args()
    tours = [json.loads(p.read_text()) for p in sorted(Path(a.tours).glob("*.json"))]
    if a.only:
        tours = [t for t in tours if t["id"] in a.only.split(",")]
    if a.shots:
        os.makedirs(a.shots, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        for size in SIZES:
            for theme in ("dark", "light"):
                walk(b, a.url, size, theme, tours, a.shots)
        b.close()
    bad = [r for r in results if not r[1]]
    print(f"walk-T24: {len(results) - len(bad)}/{len(results)} checks passed")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
