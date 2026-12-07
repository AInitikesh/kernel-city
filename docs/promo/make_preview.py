"""Compose the link-preview images from record_demo.py's 2x city still.

    python3 docs/promo/make_preview.py <city@2x.png>

Writes web/public/og-image.png (1200x630, Open Graph / Twitter card, served at the
site root) and docs/promo/github-social-preview.png (1280x640, upload it in the
GitHub repo's Settings -> Social preview).
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
FIRA = Path("/usr/share/fonts/opentype/fira")
BG, TEXT, MUTED, ACCENT = (8, 13, 37), (236, 240, 255), (166, 176, 210), (34, 211, 238)
SUB = [(45, 212, 191), (251, 191, 36), (167, 139, 250), (244, 114, 182), (96, 165, 250)]


def font(name, size):
    return ImageFont.truetype(str(FIRA / name), size)


def city_crop(src: Path) -> Image.Image:
    im = Image.open(src).convert("RGB")
    w, h = im.size
    # Only the scene area: below the overlay chips, left of the inspector, above the
    # status bar (fractions of the 1280x720 layout). Then trim to the city's own pixels,
    # which are brighter and more saturated than the dark ground.
    area = im.crop((0, int(h * 0.14), int(w * 0.70), int(h * 0.94)))
    hsv = area.convert("HSV")
    sat = hsv.getchannel("S").point(lambda v: 255 if v > 70 else 0)
    val = hsv.getchannel("V").point(lambda v: 255 if v > 90 else 0)
    from PIL import ImageChops
    x0, y0, x1, y1 = ImageChops.multiply(sat, val).getbbox()
    pad = 16
    return area.crop((max(0, x0 - pad), max(0, y0 - pad), min(area.width, x1 + pad), min(area.height, y1 + pad)))


def compose(city: Image.Image, W: int, H: int) -> Image.Image:
    img = Image.new("RGB", (W, H), BG)
    # Soft glow behind the city.
    glow = Image.new("RGB", (W, H), BG)
    gd = ImageDraw.Draw(glow)
    gd.ellipse((int(W * 0.45), int(H * 0.05), int(W * 1.05), int(H * 0.95)), fill=(40, 30, 110))
    img = Image.blend(img, glow.filter(ImageFilter.GaussianBlur(90)), 0.8)
    # City on the right.
    cw = int(W * 0.50)
    c = city.resize((cw, int(city.height * cw / city.width)), Image.LANCZOS)
    if c.height > H * 0.86:
        ch = int(H * 0.86); c = city.resize((int(city.width * ch / city.height), ch), Image.LANCZOS)
    mask = c.convert("L").point(lambda v: 255 if v > 30 else 0).filter(ImageFilter.GaussianBlur(2))
    img.paste(c, (W - c.width - int(W * 0.02), (H - c.height) // 2 + int(H * 0.03)), mask)
    d = ImageDraw.Draw(img)
    x = int(W * 0.055)
    # Logo bars (the brand mark) above the title.
    by = int(H * 0.17)
    for i, (hh, col) in enumerate(zip([30, 52, 40, 62, 34], SUB)):
        d.rounded_rectangle((x + i * 20, by + 62 - hh, x + i * 20 + 14, by + 62), 4, fill=col)
    d.text((x, int(H * 0.30)), "Kernel City", font=font("FiraSans-Bold.otf", int(H * 0.125)), fill=TEXT)
    f2 = font("FiraSans-Medium.otf", int(H * 0.05))
    y = int(H * 0.48)
    for line in ["How Linux boots and binds drivers,", "explored as a 3D city"]:
        d.text((x, y), line, font=f2, fill=TEXT); y += int(H * 0.068)
    f3 = font("FiraSans-Regular.otf", int(H * 0.034))
    y += int(H * 0.03)
    for line in ["Call graph · real QEMU arm64 boot trace", "initcalls · driver model · guided tours"]:
        d.text((x, y), line, font=f3, fill=MUTED); y += int(H * 0.05)
    d.text((x, int(H * 0.86)), "ainitikesh.github.io/kernel-city", font=font("FiraMono-Medium.otf", int(H * 0.036)), fill=ACCENT)
    return img


def main() -> None:
    city = city_crop(Path(sys.argv[1]))
    og = ROOT / "web/public/og-image.png"
    og.parent.mkdir(parents=True, exist_ok=True)
    compose(city, 1200, 630).save(og, optimize=True)
    gh = ROOT / "docs/promo/github-social-preview.png"
    compose(city, 1280, 640).save(gh, optimize=True)
    for p in (og, gh):
        print(p, p.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
