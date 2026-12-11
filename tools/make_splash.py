"""Generate iOS startup images for 字卡 · 梦角.

Run: python tools/make_splash.py
Outputs PNGs into assets/splash/.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_icons import BASE, BG_BOTTOM, BG_TOP, draw_glyph, lerp

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "splash"
OUT.mkdir(parents=True, exist_ok=True)

SIZES = [
    ((1179, 2556), "splash-1179x2556.png"),
    ((1170, 2532), "splash-1170x2532.png"),
    ((1290, 2796), "splash-1290x2796.png"),
    ((1284, 2778), "splash-1284x2778.png"),
    ((1242, 2688), "splash-1242x2688.png"),
    ((1320, 2868), "splash-1320x2868.png"),
    ((1206, 2622), "splash-1206x2622.png"),
    ((1125, 2436), "splash-1125x2436.png"),
    ((828, 1792), "splash-828x1792.png"),
    ((750, 1334), "splash-750x1334.png"),
    ((1242, 2208), "splash-1242x2208.png"),
]


def vertical_gradient(width, height):
    strip = Image.new("RGB", (1, 256))
    px = strip.load()
    for y in range(256):
        px[0, y] = lerp(BG_TOP, BG_BOTTOM, y / 255)
    return strip.resize((width, height), Image.Resampling.BICUBIC).convert("RGBA")


def make_splash(width, height):
    canvas = vertical_gradient(width, height)
    size = round(min(width, height) * 0.34)
    cx = width // 2
    cy = round(height * 0.46)

    glow = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse(
        [cx - size * 0.9, cy - size * 0.9, cx + size * 0.9, cy + size * 0.9],
        fill=(255, 143, 163, 34),
    )
    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.35))
    canvas = Image.alpha_composite(canvas, glow)

    glyph = draw_glyph(Image.new("RGBA", (BASE, BASE), (0, 0, 0, 0)), scale=1.0)
    glyph = glyph.resize((size, size), Image.Resampling.LANCZOS)
    canvas.alpha_composite(glyph, (cx - size // 2, cy - size // 2))
    return canvas


if __name__ == "__main__":
    for (width, height), name in SIZES:
        make_splash(width, height).convert("RGB").save(
            OUT / name, "PNG", optimize=True
        )
        print("saved", OUT / name)
