#!/usr/bin/env python3
"""End-to-end tests of the built app in headless Chromium (T18; wave 5 checks by T25).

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

        # 9. Wave 5 data (T25): asm entry, initcalls, drivers, the real boot trace, confirmed edges.
        wave5(page, base)

        # 10. T24: a guided tour drives the views.
        tours(page, base)

        # 7. Invented names are not displayed.
        page.goto(base + "#file=mm/invented_by_nobody.c")
        wait(page, "!!window.kernelCityApp")  # boolean: serialising the whole app state is slow once many shards are loaded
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


def sel_is(page, sym: str, timeout: float = 30):
    return wait(page, f"(() => {{ const s = window.kernelCity.store.get().selection; return s && s.id === {json.dumps(sym)} }})()", timeout)


def wave5(page, base: str) -> None:
    """T25: the wave 5 data is usable in the app (T20 trace, T21 initcalls, T22 drivers, T23 asm)."""
    # T23: start_kernel's caller is the assembly __primary_switched (head.S).
    page.goto(base + "#view=graph&sym=init/main.c:start_kernel")
    sel_is(page, "init/main.c:start_kernel")
    wait(page, IDLE)
    callers = page.evaluate("window.kernelCityApp.data.callers('init/main.c:start_kernel').map(e => e.caller)")
    nodes = wait(page, "(() => { const g = window.kernelCity.scene().getGraph && window.kernelCity.scene().getGraph(); "
                       "return g && g.nodes.some(n => n.id === 'arch/arm64/kernel/head.S:__primary_switched') && g.nodes.length })()", 20)
    insp = page.text_content('[data-testid="kc-inspector"]') or ""
    check("start_kernel has the asm caller __primary_switched (graph and inspector)",
          "arch/arm64/kernel/head.S:__primary_switched" in callers and bool(nodes) and "__primary_switched" in insp,
          f"callers {callers}, {nodes} graph nodes")

    # T21: initcall edges are installed at startup (no overlay), and the overlay lists 1,947 entries.
    page.goto(base + "#view=graph&sym=init/main.c:do_one_initcall")
    sel_is(page, "init/main.c:do_one_initcall")
    wait(page, IDLE)
    # 1,940 run from do_one_initcall (early, levels 0-7) and 7 from console_init (T21).
    n = wait(page, "(() => { const d = window.kernelCityApp.data; const k = id => d.callees(id)"
                   ".filter(e => e.source === 'linker-section').length; "
                   "const n = k('init/main.c:do_one_initcall') + k('kernel/printk/printk.c:console_init'); "
                   "return n >= 1947 ? n : 0 })()", 30)
    on = page.evaluate("[...document.querySelectorAll('[data-testid=kc-initcalls]')].length")
    g = wait(page, "(() => { const g = window.kernelCity.scene().getGraph(); return g && g.nodes.length > 20 ? g.nodes.length : 0 })()", 20)
    check("initcall edges are in the call data at startup; the open graph expands do_one_initcall",
          n == 1947 and on == 0 and bool(g), f"{n} linker-section edges (do_one_initcall + console_init), overlay panels {on}, {g} graph nodes")
    page.keyboard.press("n")
    rows = wait(page, "(() => { const p = document.querySelector('[data-testid=kc-initcalls]'); "
                      "const n = p ? p.querySelectorAll('.kc-t21-row').length : 0; return n >= 1947 ? n : 0 })()", 30)
    check("the initcalls overlay lists 1,947 entries", rows == 1947, f"{rows} rows")
    page.keyboard.press("n")

    # T22: the Drivers pane shows virtio_mmio and its QEMU virt device tree nodes.
    page.goto(base + "#view=city&file=drivers/virtio/virtio_mmio.c&pane=drivers")
    txt = wait(page, "(() => { const p = document.querySelector('[data-testid=kc-t22-pane]'); const t = p && p.textContent; "
                     "return t && t.includes('virtio_mmio@') ? t : null })()", 30) or ""
    check("the Drivers pane shows virtio-mmio with its QEMU virt nodes",
          "virtio-mmio" in txt and "/virtio_mmio@" in txt and "qemu-virt" in txt and "32 in all" in txt, txt[:160])

    # T20 + T13: the real boot trace is listed, loads from the pack, and steps.
    page.goto(base + "#view=city")
    wait(page, IDLE)
    page.keyboard.press("t")
    r = wait(page, "(() => { const o = window.kernelCity.overlay('trace'); return o && o.replay && !o.shardsPending && "
                   "{ file: o.current, n: o.replay.length, synthetic: o.replay.synthetic, step: o.step, "
                   "labels: o.traces.map(t => t.label || t.file) } })()", 180)
    labels = (r or {}).get("labels", [])
    check("the trace picker lists the real QEMU virt boot traces and keeps the synthetic sample",
          any(l.startswith("QEMU virt boot (real)") for l in labels) and sum("subtree" in l for l in labels) == 4
          and any("SYNTHETIC" in l for l in labels), "; ".join(labels))
    page.keyboard.press(".")
    page.keyboard.press(".")
    st = wait(page, "(() => { const o = window.kernelCity.overlay('trace'); return o.step === 2 && "
                    "document.querySelector('.kc-t13-panel').textContent })()", 20) or ""
    banner = page.evaluate("getComputedStyle(document.querySelector('.kc-t13-banner')).display")
    check("the real boot trace (115,275 events) loads and steps",
          bool(r) and r["file"] == "pack:trace-boot-qemu-virt" and r["n"] == 115275 and r["synthetic"] is False
          and "step 3/115275" in st and banner == "none", f"{r and r['file']} {r and r['n']} events; banner {banner}")
    page.keyboard.press("t")

    # T25: an edge the boot trace confirmed (T22 driver-model platform_probe -> virtio_mmio_probe) is solid.
    probe = "drivers/virtio/virtio_mmio.c:virtio_mmio_probe"
    page.goto(base + "#view=graph&sym=" + probe)
    sel_is(page, probe)
    wait(page, IDLE)
    e = page.evaluate(f"(() => {{ const e = window.kernelCityApp.data.callers({json.dumps(probe)})"
                      ".find(x => x.caller === 'drivers/base/platform.c:platform_probe'); return e && [e.kind, e.confidence, e.confirmed_by, e.source] })()")
    ge = wait(page, f"(() => {{ const g = window.kernelCity.scene().getGraph(); const e = g && g.edges.find(x => "
                    f"x.from === 'drivers/base/platform.c:platform_probe' && x.to === {json.dumps(probe)}); return e && e.confidence }})()", 20)
    insp = page.text_content('[data-testid="kc-inspector"]') or ""
    page.keyboard.press("1")
    page.keyboard.press("r")
    roads = wait(page, "(() => { const o = window.kernelCity.overlay('roads'); return o && o.summary && o.layer.stats.solid > 0 && "
                       "{ roads: o.summary.drawn, dashed: o.summary.dashed, solid: o.layer.stats.solid } })()", 30)
    exp_dashed = page.evaluate(f"""(() => {{ const d = window.kernelCityApp.data, id = {json.dumps(probe)}, f = s => s.split(':')[0];
        const k = new Set();
        for (const e of d.callers(id)) if (e.kind === 'indirect' && e.confidence === 'unconfirmed') k.add('in|' + f(e.caller));
        for (const e of d.callees(id)) if (e.callee && e.kind === 'indirect' && e.confidence === 'unconfirmed') k.add('out|' + f(e.callee));
        return k.size; }})()""")
    page.keyboard.press("r")
    check("a trace-confirmed edge renders solid (calls data, graph, inspector, roads)",
          e == ["indirect", "confirmed", "trace:boot-qemu-virt", "driver-model"] and ge == "confirmed"
          and "confirmed by trace:boot-qemu-virt" in insp and bool(roads) and roads["dashed"] == exp_dashed,
          f"edge {e}, graph {ge}, roads {roads}, expected dashed {exp_dashed}")


def tours(page, base: str) -> None:
    """T24: start the boot tour from the Tours panel, step to start_kernel, check selection and view; Back steps back."""
    page.goto(base + "#view=city")
    wait(page, "!!window.kernelCity")
    page.click('.kc-side-btn[data-panel="tours"]')
    start = wait(page, "!!document.querySelector('.kc-t24-tour[data-tour=\"boot-arm64\"] [data-testid=kc-t24-start]')", 20)
    check("T24: the Tours panel lists the boot tour", bool(start))
    if not start:
        return
    page.click('.kc-t24-tour[data-tour="boot-arm64"] [data-testid=kc-t24-start]')
    wait(page, "window.kernelCityTours && window.kernelCityTours.runner.index === 0", 20)
    for _ in range(4):  # steps 2..5: primary_entry, __primary_switch, __primary_switched, start_kernel
        page.click("[data-testid=kc-t24-next]")
        page.evaluate("window.kernelCityTours.runner.settled")
    ok = sel_is(page, "init/main.c:start_kernel")
    st = page.evaluate("(() => { const s = window.kernelCity.store.get(); const c = document.querySelector('[data-testid=kc-t24-step]'); "
                       "return { view: s.view, step: c && c.dataset.step, hash: location.hash, title: c && c.querySelector('h3').textContent } })()")
    check("T24: boot tour step 5 selects start_kernel in the call graph",
          bool(ok) and st["view"] == "graph" and st["step"] == "5" and "tour=boot-arm64&step=5" in st["hash"], json.dumps(st))
    graph = wait(page, "(() => { const g = window.kernelCity.scene().getGraph && window.kernelCity.scene().getGraph(); "
                       "return g && g.nodes.some(n => n.id === 'arch/arm64/kernel/head.S:__primary_switched') })()", 20)
    check("T24: the graph shows start_kernel's asm caller", bool(graph))
    page.go_back()
    back = wait(page, "window.kernelCityTours.runner.index === 3 && window.kernelCity.store.get().selection.id === 'arch/arm64/kernel/head.S:__primary_switched'", 20)
    check("T24: Back steps back through the tour", bool(back), page.evaluate("location.hash"))
    page.click("[data-testid=kc-t24-exit]")
    done = wait(page, "!window.kernelCityTours.runner.running && !location.hash.includes('tour=')", 10)
    check("T24: exit leaves the tour and drops tour= from the link", bool(done), page.evaluate("location.hash"))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:5219/")
    ap.add_argument("--headed", action="store_true")
    a = ap.parse_args()
    sys.exit(run(a.url, a.headed))
