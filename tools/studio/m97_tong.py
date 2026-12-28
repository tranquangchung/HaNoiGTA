# Compose anh/tong.jpg: before/after rows x 4 columns of l3 screenshots.
# Pure PIL, no browser. Run from game/: python3 tools/studio/m97_tong.py
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # game/
ANH = os.path.join(os.path.dirname(ROOT), 'anh')  # ../anh

# VIEC code97 l4: before = the L3-after state (what the user saw), after = l4 fixes
COLS = [
    ('m97_l3after_1440x790_z1.jpg', 'm97_l4after_1440x790_z1.jpg', '1440x790 zoom 1'),
    ('m97_l3after_1440x790_z2.jpg', 'm97_l4after_1440x790_z2.jpg', '1440x790 zoom 2'),
    ('m97_l3after_1440x790_z3.jpg', 'm97_l4after_1440x790_z3.jpg', '1440x790 zoom 3'),
    ('m97_l3after_mini.jpg', 'm97_l4after_mini.jpg', 'Bản đồ nhỏ'),
]
W = 460          # scaled column width
PAD = 8
CAP_H = 22       # column caption strip
LAB_W = 54       # left row-label strip


def font(sz):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
              '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        if os.path.exists(p):
            return ImageFont.truetype(p, sz)
    return ImageFont.load_default()


F_CAP, F_LAB = font(15), font(17)


def load(name, w):
    im = Image.open(os.path.join(ANH, name)).convert('RGB')
    h = round(im.height * w / im.width)
    return im.resize((w, h), Image.LANCZOS)


cells = [[load(c[r], W) for c in COLS] for r in (0, 1)]
row_h = [max(max(cells[r][k].height for k in range(len(COLS))) for _ in (0,)) for r in (0, 1)]
sheet_w = LAB_W + len(COLS) * (W + PAD) + PAD
sheet_h = CAP_H + sum(row_h) + 2 * PAD + PAD
sheet = Image.new('RGB', (sheet_w, sheet_h), (12, 16, 20))
d = ImageDraw.Draw(sheet)

x = LAB_W + PAD
for c in COLS:
    tw = d.textlength(c[2], font=F_CAP)
    d.text((x + (W - tw) / 2, 4), c[2], font=F_CAP, fill=(232, 197, 116))
    x += W + PAD

y = CAP_H
for r, lab in enumerate(('TRƯỚC', 'SAU')):
    d.text((6, y + row_h[r] // 2 - 8), lab, font=F_LAB, fill=(255, 120, 90) if r == 0 else (150, 220, 140))
    x = LAB_W + PAD
    for k in range(len(COLS)):
        im = cells[r][k]
        sheet.paste(im, (x, y + (row_h[r] - im.height) // 2))
        x += W + PAD
    y += row_h[r] + PAD

out = os.path.join(ANH, 'tong.jpg')
sheet.save(out, quality=88)
print('wrote', out, sheet.size)