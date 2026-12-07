"""Record the Kernel City demo video (and a 2x city still for the social images).

    python3 docs/promo/record_demo.py --url http://127.0.0.1:8090/ --out /tmp/kc-promo

Writes <out>/raw.webm (Playwright's recording, 1280x720) and <out>/city@2x.png.
docs/promo/make_media.sh turns them into the MP4, GIF and preview images.
The script prints the second at which each scene starts, for trimming.
"""
import argparse
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--url", default="http://127.0.0.1:8090/")
ap.add_argument("--out", required=True)
a = ap.parse_args()
out = Path(a.out)
out.mkdir(parents=True, exist_ok=True)
base = a.url.rstrip("/") + "/"
W, H = 1280, 720
t0 = time.time()


def mark(label: str) -> None:
    print(f"{time.time() - t0:6.1f}s  {label}", flush=True)


def ready(page, timeout=60_000):
    page.wait_for_function("() => !!document.querySelector('.kc-shell') && !document.querySelector('#kc-boot:not([hidden])')", timeout=timeout)


with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])

    # 2x still of the city overview for the social images (no video).
    still = browser.new_context(viewport={"width": W, "height": H}, device_scale_factor=2, color_scheme="dark")
    sp = still.new_page()
    sp.goto(base + "#view=city")
    ready(sp)
    sp.wait_for_timeout(6000)
    sp.screenshot(path=str(out / "city@2x.png"))
    still.close()
    mark("still done")

    ctx = browser.new_context(viewport={"width": W, "height": H}, color_scheme="dark",
                              record_video_dir=str(out), record_video_size={"width": W, "height": H})
    page = ctx.new_page()
    t0 = time.time()
    page.goto(base + "#view=city")
    ready(page)
    page.wait_for_timeout(3000)
    mark("city overview")

    # Orbit the city a little: drag across the canvas.
    box = page.locator(".kc-scene canvas").first.bounding_box()
    cx, cy = box["x"] + box["width"] * 0.45, box["y"] + box["height"] * 0.55
    page.mouse.move(cx, cy)
    page.mouse.down()
    for i in range(40):
        page.mouse.move(cx + i * 6, cy - i * 1.2)
        page.wait_for_timeout(40)
    page.mouse.up()
    page.wait_for_timeout(1200)
    mark("orbit done")

    # Pick a building: the virtio-mmio driver, inspector opens.
    page.evaluate("() => { location.hash = '#view=city&file=drivers/virtio/virtio_mmio.c'; }")
    page.wait_for_timeout(3500)
    mark("virtio_mmio.c selected")

    # The boot tour: first instruction to start_kernel and beyond.
    page.evaluate("() => { location.hash = '#tour=boot-arm64&step=1'; }")
    page.wait_for_timeout(4500)
    mark("boot tour step 1")
    for step in range(2, 7):
        page.keyboard.press("Shift+N")
        page.wait_for_timeout(3200)
        mark(f"boot tour step {step}")

    # Driver tour, last step: probe confirmed by the real QEMU boot trace.
    page.evaluate("() => { location.hash = '#tour=driver-virtio-mmio&step=9'; }")
    page.wait_for_timeout(7000)
    mark("driver tour step 9 (trace)")
    play = page.get_by_role("button", name="Play")
    if play.count():
        play.first.click()
        page.wait_for_timeout(5000)
        mark("trace playing")

    # Back to the city, light theme, to show both themes.
    page.keyboard.press("Shift+G")
    page.wait_for_timeout(800)
    page.evaluate("() => { location.hash = '#view=city'; }")
    page.keyboard.press("Shift+L")
    page.wait_for_timeout(3500)
    mark("light theme city")

    video = page.video.path() if page.video else None
    ctx.close()
    browser.close()
    if video:
        Path(video).rename(out / "raw.webm")
        mark(f"video: {out / 'raw.webm'}")
