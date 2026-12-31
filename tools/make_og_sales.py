"""Link-preview card for /sales/ (1200x630): ivory paper, ink type, one green.

Run from anywhere:  python3 tools/make_og_sales.py
Needs:  pip install pillow fonttools brotli   (reads the site's own woff2 files in assets/fonts)
Writes: assets/og-sales.jpg
"""
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
import os, tempfile

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
W, H, SS = 1200, 630, 2
TMP = tempfile.mkdtemp()

def ttf(name):
    out = os.path.join(TMP, name + '.ttf')
    f = TTFont(f'assets/fonts/{name}.woff2'); f.flavor = None; f.save(out)
    return out

INTER, SERIF, MONO = ttf('inter-tight'), ttf('instrument-serif-italic'), ttf('ibm-plex-mono-500')
def inter(size, wght):
    f = ImageFont.truetype(INTER, size * SS)
    try: f.set_variation_by_axes([wght])
    except Exception: pass
    return f
serif = lambda size: ImageFont.truetype(SERIF, size * SS)
mono = lambda size: ImageFont.truetype(MONO, size * SS)

PAPER, PAPER2, INK, INK2, MUTED, GREEN = (243, 241, 236), (235, 232, 225), (17, 17, 16), (58, 57, 53), (116, 114, 107), (21, 115, 71)
img = Image.new('RGB', (W * SS, H * SS), PAPER)
d = ImageDraw.Draw(img)
X = 72 * SS

# faint report rules
for y in range(0, H * SS, 64 * SS):
    d.line((0, y, W * SS, y), fill=PAPER2, width=SS)

# header line
d.text((X, 58 * SS), 'SALES REPORT   2024 — 2026   TORONTO, ON', font=mono(15), fill=MUTED)
d.ellipse((W * SS - X - 250 * SS, 63 * SS, W * SS - X - 240 * SS, 73 * SS), fill=GREEN)
d.text((W * SS - X - 228 * SS, 58 * SS), 'OPEN TO BDR / SDR', font=mono(15), fill=GREEN)
d.line((X, 96 * SS, W * SS - X, 96 * SS), fill=(205, 202, 194), width=SS)

# headline
f1, f2 = inter(78, 620), serif(84)
d.text((X, 140 * SS), 'A top seller who', font=f1, fill=INK)
d.text((X, 228 * SS), 'already', font=f1, fill=INK)
w = d.textlength('already ', font=f1)
d.text((X + w, 222 * SS), 'speaks software.', font=f2, fill=INK)

# figure card
cx, cy, cw, ch = X, 368 * SS, 470 * SS, 190 * SS
d.rounded_rectangle((cx, cy, cx + cw, cy + ch), 26 * SS, fill=(251, 250, 247), outline=(222, 219, 211), width=SS)
d.text((cx + 28 * SS, cy + 24 * SS), 'AVG. MONTHLY SALES TARGET', font=mono(12), fill=MUTED)
big = inter(96, 640)
d.text((cx + 24 * SS, cy + 46 * SS), '121', font=big, fill=INK)
bw = d.textlength('121', font=big)
d.text((cx + 30 * SS + bw, cy + 56 * SS), '%', font=inter(44, 600), fill=GREEN)
# meter
mx0, mx1, my = cx + 28 * SS, cx + cw - 28 * SS, cy + ch - 34 * SS
d.rounded_rectangle((mx0, my, mx1, my + 8 * SS), 4 * SS, fill=PAPER2)
full = mx1 - mx0
d.rounded_rectangle((mx0, my, mx0 + full * 121 / 140, my + 8 * SS), 4 * SS, fill=GREEN)
d.rounded_rectangle((mx0, my, mx0 + full * 100 / 140, my + 8 * SS), 4 * SS, fill=INK)
tx = mx0 + full * 100 / 140
d.line((tx, my - 8 * SS, tx, my + 14 * SS), fill=INK, width=SS)

# right column facts
rx = cx + cw + 48 * SS
facts = [('#1', 'seller in the store, every month'), ('115%', 'average over 27 months'), ('4.6/5', 'SaaS app I helped build'), ('BCS', 'computer science, York University')]
for i, (k, v) in enumerate(facts):
    y = cy + 6 * SS + i * 46 * SS
    d.text((rx, y), k, font=mono(20), fill=INK)
    d.text((rx + 86 * SS, y + 2 * SS), v, font=inter(20, 450), fill=INK2)
    if i < len(facts) - 1:
        d.line((rx, y + 36 * SS, W * SS - X, y + 36 * SS), fill=(222, 219, 211), width=SS)

# footer
d.text((X, 588 * SS), 'Ali Nategh', font=inter(20, 640), fill=INK)
d.text((X + 132 * SS, 590 * SS), 'alinategh.com/sales', font=mono(16), fill=MUTED)

img = img.resize((W, H), Image.LANCZOS)
img.save('assets/og-sales.jpg', quality=90, optimize=True)
print('assets/og-sales.jpg', os.path.getsize('assets/og-sales.jpg'))
