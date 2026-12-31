"""Link-preview cards for /sales/ and /welcome/, 1200x630.

Run from the repo root:  python3 tools/make_og_pages.py
Needs: pillow, and the system faces Noto Serif and Source Sans 3 (or Liberation).
Writes: assets/og-sales.jpg, assets/og-welcome.jpg
"""
from PIL import Image, ImageDraw, ImageFont
import os

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

W, H = 1200, 630

def font(paths, size):
    for path in paths:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()

SERIF = lambda s: font([
    "/usr/share/fonts/truetype/noto/NotoSerif-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
], s)
SERIF_I = lambda s: font([
    "/usr/share/fonts/truetype/noto/NotoSerif-BoldItalic.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSerif-BoldItalic.ttf",
], s)
SANS = lambda s: font([
    "/usr/share/fonts/truetype/macos/SourceSans3-Regular.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
], s)
SANS_B = lambda s: font([
    "/usr/share/fonts/truetype/macos/SourceSans3-Semibold.ttf",
    "/usr/share/fonts/truetype/macos/SourceSans3-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
], s)
MONO = lambda s: font([
    "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",
], s)

IVORY = (243, 238, 230)
INK = (28, 25, 22)
BRICK = (140, 47, 42)
MUTED = (92, 86, 78)
NAVY = (10, 17, 36)
CREAM = (239, 232, 216)
BRASS = (226, 178, 90)


def sales_card():
    img = Image.new("RGB", (W, H), IVORY)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 16, H), fill=BRICK)
    d.text((72, 64), "TECH SALES  ·  TORONTO", font=SANS_B(22), fill=BRICK)
    d.text((72, 130), "Ali", font=SERIF(118), fill=INK)
    ali_w = d.textlength("Ali ", font=SERIF(118))
    d.text((72 + ali_w, 130), "Nategh", font=SERIF_I(118), fill=BRICK)
    d.text((72, 290), "BDR / SDR, with a builder’s read of the product.", font=SERIF(36), fill=INK)
    d.text((72, 360), "121% avg. quota  ·  #1 every month  ·  team of 7  ·  MOCA CRM", font=SANS(28), fill=MUTED)
    d.text((72, 540), "alinategh.com/sales", font=SANS_B(26), fill=INK)
    img.save("assets/og-sales.jpg", quality=90, optimize=True)
    print("assets/og-sales.jpg", os.path.getsize("assets/og-sales.jpg"))


def welcome_card():
    img = Image.new("RGB", (W, H), NAVY)
    d = ImageDraw.Draw(img)
    d.rectangle((W // 2, 0, W, H), fill=IVORY)
    d.text((48, 48), "ALI NATEGH", font=SANS_B(22), fill=CREAM)
    d.text((48, 220), "Developer", font=SERIF(64), fill=CREAM)
    d.text((48, 310), "ali@dev:~$ whoami", font=MONO(24), fill=BRASS)
    d.text((48, 540), "alinategh.com", font=SANS(24), fill=CREAM)
    d.text((W // 2 + 48, 48), "CHOOSE A SIDE", font=SANS_B(22), fill=BRICK)
    d.text((W // 2 + 48, 220), "Sales", font=SERIF(64), fill=INK)
    d.text((W // 2 + 48, 310), "Results, clients, product.", font=SANS(26), fill=MUTED)
    d.text((W // 2 + 48, 540), "alinategh.com/welcome", font=SANS(24), fill=INK)
    img.save("assets/og-welcome.jpg", quality=90, optimize=True)
    print("assets/og-welcome.jpg", os.path.getsize("assets/og-welcome.jpg"))


if __name__ == "__main__":
    sales_card()
    welcome_card()
