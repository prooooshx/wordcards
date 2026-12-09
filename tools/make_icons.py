"""Generate PWA / Apple touch icons for 字卡 · 梦角.

Run: python tools/make_icons.py
Outputs PNGs into assets/icons/.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

S = 4  # supersampling factor
BASE = 1024
W = BASE * S

BG_TOP = (24, 24, 28)
BG_BOTTOM = (9, 9, 10)
CARD_FILL = (243, 243, 246, 255)
CARD_OUTLINE = (255, 255, 255, 88)
PINK = (255, 143, 163, 255)
LINE = (206, 206, 214, 255)


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def make_background(size):
    """Vertical gradient background."""
    small = Image.new("RGB", (1, 256))
    px = small.load()
    for y in range(256):
        px[0, y] = lerp(BG_TOP, BG_BOTTOM, y / 255)
    return small.resize((size, size), Image.Resampling.BICUBIC).convert("RGBA")


def rounded(draw, box, radius, fill=None, outline=None, width=0):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def heart(draw, cx, cy, w, h, fill):
    """Draw a simple heart using two circles and a triangle."""
    r = w * 0.27
    left = (cx - w * 0.25, cy - h * 0.16)
    right = (cx + w * 0.25, cy - h * 0.16)
    draw.ellipse(
        [left[0] - r, left[1] - r, left[0] + r, left[1] + r],
        fill=fill,
    )
    draw.ellipse(
        [right[0] - r, right[1] - r, right[0] + r, right[1] + r],
        fill=fill,
    )
    draw.polygon(
        [
            (cx - w * 0.52, cy - h * 0.02),
            (cx, cy + h * 0.52),
            (cx + w * 0.52, cy - h * 0.02),
        ],
        fill=fill,
    )


def draw_glyph(img, scale=1.0, center=(BASE / 2, BASE / 2)):
    """Draw the card + heart glyph onto an RGBA image at BASE resolution."""
    layer = Image.new("RGBA", (BASE, BASE), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    # Card geometry around a 1024 canvas.
    back = (250, 220, 790, 720)
    front = (210, 300, 750, 800)
    radius_back = 86
    radius_front = 100

    # Soft shadow behind the front card.
    shadow = Image.new("RGBA", (BASE, BASE), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    rounded(sd, (front[0] + 10, front[1] + 26, front[2] + 10, front[3] + 26), radius_front, fill=(0, 0, 0, 150))
    shadow = shadow.filter(ImageFilter.GaussianBlur(34))
    layer = Image.alpha_composite(layer, shadow)
    d = ImageDraw.Draw(layer)

    # Back card outline.
    rounded(d, back, radius_back, outline=CARD_OUTLINE, width=16)

    # Front card.
    rounded(d, front, radius_front, fill=CARD_FILL)

    # Heart on the front card.
    heart(d, 480, 548, 190, 170, PINK)

    # Two subtle text lines.
    rounded(d, (292, 676, 548, 696), 10, fill=(214, 214, 221, 255))
    rounded(d, (292, 726, 470, 746), 10, fill=(226, 226, 232, 255))

    if scale != 1.0:
        new_size = max(1, round(BASE * scale))
        layer = layer.resize((new_size, new_size), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (BASE, BASE), (0, 0, 0, 0))
        x = round(center[0] - new_size / 2)
        y = round(center[1] - new_size / 2)
        canvas.alpha_composite(layer, (x, y))
        layer = canvas
    return layer


def make_icon(maskable=False):
    bg = make_background(W)
    glyph = draw_glyph(Image.new("RGBA", (BASE * S, BASE * S), (0, 0, 0, 0)), scale=0.72 if maskable else 1.0)
    glyph = glyph.resize((W, W), Image.Resampling.LANCZOS)
    return Image.alpha_composite(bg, glyph)


def save_png(img, name, size):
    img.resize((size, size), Image.Resampling.LANCZOS).save(OUT / name, "PNG", optimize=True)


if __name__ == "__main__":
    master = make_icon(maskable=False)
    maskable = make_icon(maskable=True)

    save_png(master, "icon-512.png", 512)
    save_png(master, "icon-192.png", 192)
    save_png(master, "apple-touch-icon.png", 180)
    save_png(maskable, "icon-maskable-512.png", 512)

    # 1024 master for future stores / splash screens.
    master.resize((1024, 1024), Image.Resampling.LANCZOS).save(OUT / "icon-1024.png", "PNG", optimize=True)

    svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#18181c"/>
      <stop offset="1" stop-color="#09090a"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <rect x="125" y="110" width="270" height="250" rx="43" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="8"/>
  <rect x="105" y="150" width="270" height="250" rx="50" fill="#f3f3f6"/>
  <path d="M240 286c-28-22-43-37-43-54 0-15 12-25 25-25 9 0 15 5 18 11 3-6 9-11 18-11 13 0 25 10 25 25 0 17-15 32-43 54z" fill="#ff8fa3"/>
  <rect x="146" y="338" width="128" height="10" rx="5" fill="#d6d6dd"/>
  <rect x="146" y="363" width="89" height="10" rx="5" fill="#e2e2e8"/>
</svg>
"""
    (OUT / "icon.svg").write_text(svg, encoding="utf-8")
    print("done:", OUT)
