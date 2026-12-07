#!/usr/bin/env python3
"""Release checks of the LAN server (T19), run against its LAN address.

    python3 pipeline/T19/lan_check.py --url http://192.168.1.155:8090/

1. HTTP: index and hashed assets have the right types; T17's .gz parts arrive as
   raw gzip bytes with no Content-Encoding; the server is read-only (no listing,
   no traversal, no POST/PUT/DELETE).
2. Browser (headless Chromium, as T18's e2e): the first view loads over the LAN
   address and a source-pane load (a T17 source pack) shows the file. On plain
   http to a non-localhost address the page is not a secure context, so the
   blob check is reported, not required.
Exit 1 if any required check failed.
"""
from __future__ import annotations

import argparse
import gzip
import re
import sys
import time
import urllib.error
import urllib.request

results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""), flush=True)


def req(url: str, method: str = "GET", data: bytes | None = None) -> tuple[int, dict[str, str], bytes]:
    r = urllib.request.Request(url, method=method, data=data, headers={"Accept-Encoding": "gzip"})
    try:
        with urllib.request.urlopen(r, timeout=30) as resp:
            h = {k.lower(): v for k, v in resp.headers.items()}
            body = resp.read()
            if h.get("content-encoding") == "gzip":  # HTTP-level gzip of text; T17 parts never have it
                body = gzip.decompress(body)
            return resp.status, h, body
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in e.headers.items()}, b""


def http_checks(base: str) -> None:
    st, h, body = req(base)
    check("index.html is text/html", st == 200 and h.get("content-type", "").startswith("text/html"), f"{st} {h.get('content-type')}")
    # The build uses relative asset URLs (vite base "./"); older builds used "/assets/".
    m = re.search(rb'src="\.?(/assets/[^"]+\.js)"', body)
    if m:
        st, h, js = req(base.rstrip("/") + m.group(1).decode())
        check("entry script is text/javascript (module scripts need it)",
              st == 200 and h.get("content-type", "").startswith("text/javascript"), f"{m.group(1).decode()} {h.get('content-type')}")
        gz = re.findall(rb'(?:assets/|")(core\.json-[0-9A-Za-z_-]+\.gz)', js)
        if gz:
            name = gz[0].decode()
            st, h, part = req(base.rstrip("/") + "/assets/" + name)
            check("T17 part is raw gzip bytes with no Content-Encoding",
                  st == 200 and part[:2] == b"\x1f\x8b" and "content-encoding" not in h,
                  f"{name}: {st} {h.get('content-type')} encoding={h.get('content-encoding')} {len(part)} bytes")
        else:
            check("entry script names T17 parts", False, "no .gz names found in the entry chunk")
    else:
        check("index.html names an entry script", False)
    st, _, body = req(base.rstrip("/") + "/assets/")
    check("no directory listing", st == 404 and b"Directory listing" not in body, f"/assets/ -> {st}")
    st, _, _ = req(base.rstrip("/") + "/../../../etc/passwd")
    check("no path outside web/dist (../)", st in (400, 404), f"-> {st}")
    st, _, _ = req(base.rstrip("/") + "/%2e%2e/%2e%2e/package.json")
    check("no path outside web/dist (%2e%2e)", st in (400, 404), f"-> {st}")
    for method in ("POST", "PUT", "DELETE"):
        st, _, _ = req(base.rstrip("/") + "/upload.txt", method=method, data=b"x")
        check(f"{method} refused", st == 405, f"-> {st}")


def wait(page, expr: str, timeout: float = 60.0):
    end = time.time() + timeout
    while time.time() < end:
        v = page.evaluate(expr)
        if v:
            return v
        time.sleep(0.2)
    return None


def browser_checks(base: str) -> None:
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        page = browser.new_context(viewport={"width": 1400, "height": 900}).new_page()
        gz: list[tuple[str, int, str | None]] = []
        page.on("response", lambda r: gz.append((r.url, r.status, r.headers.get("content-encoding")))
                if r.url.endswith(".gz") else None)
        page.goto(base)
        fv = wait(page, "window.kernelCityApp && window.kernelCityApp.firstView")
        files = page.evaluate("window.kernelCityApp && window.kernelCityApp.data.allFiles().length")
        check("first view loads over the LAN address", bool(fv) and fv["transferBytes"] < 2_000_000 and files > 90000,
              f"{fv and fv['transferBytes']} bytes, {files} files")
        secure = page.evaluate("window.isSecureContext")
        page.goto(base + "#view=city&sym=kernel/sched/core.c:schedule")
        wait(page, "(() => { const s = window.kernelCity.store.get().selection; return s && s.id === 'kernel/sched/core.c:schedule' })()", 30)
        page.keyboard.press("s")
        badge = wait(page, "(() => { const b = document.querySelector('.kc9-badge'); return b ? b.textContent : null })()", 60)
        text = wait(page, "(() => { const r = document.querySelector('.kc9-rows'); return r && r.textContent.includes('schedule') ? r.textContent : null })()", 30) or ""
        src_parts = [u for u, _, _ in gz if ".pack-" in u]
        check("source pane loads kernel/sched/core.c (not in fixtures/) from a T17 source pack over the LAN address",
              bool(badge) and "28a23309c8e4" in badge and bool(src_parts) and "schedule" in text,
              f"badge '{badge}', {len(src_parts)} source pack(s)")
        check("every .gz part arrived 200 with no Content-Encoding",
              bool(gz) and all(s == 200 and e is None for _, s, e in gz), f"{len(gz)} parts")
        print(f"INFO isSecureContext={secure}: blob check " +
              ("runs" if secure else "skipped by T9 (crypto.subtle needs https or localhost)") + f"; badge '{badge}'")
        browser.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--no-browser", action="store_true")
    a = ap.parse_args()
    base = a.url.split("#")[0].rstrip("/") + "/"
    http_checks(base)
    if not a.no_browser:
        browser_checks(base)
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} LAN checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
