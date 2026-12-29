# c152_tong.py — stitch before|after screenshot pairs into one anh/tong.jpg (VIEC code152)
# usage: python3 tools/studio/c152_tong.py  (reads ../anh_before ../anh_after, writes ../anh/tong.jpg)
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
B = os.path.join(ROOT, '..', 'anh_before')
A = os.path.join(ROOT, '..', 'anh_after')
OUT = os.path.join(ROOT, '..', 'anh', 'tong.jpg')

ROWS = [('oldq_auto_dpr1.jpg', 'Old Quarter - Normal (truoc | sau)'),
        ('oldq_low_dpr1.jpg', 'Old Quarter - Low (truoc | sau)'),
        ('night_auto_dpr1.jpg', 'Night - Normal (truoc | sau)'),
        ('night_low_dpr1.jpg', 'Night - Low (truoc | sau)')]
W = 620  # each pane scaled to this width

panes = []
for name, label in ROWS:
    b = Image.open(os.path.join(B, name))
    a = Image.open(os.path.join(A, name))
    h = int(b.height * W / b.width)
    b = b.resize((W, h)); a = a.resize((W, h))
    panes.append((b, a, label, h))

LH = 22
tw = W * 2
th = sum(h + LH for _, _, _, h in panes)
out = Image.new('RGB', (tw, th), (20, 20, 20))
d = ImageDraw.Draw(out)
y = 0
for b, a, label, h in panes:
    d.text((6, y + 4), label, fill=(255, 255, 120))
    y += LH
    out.paste(b, (0, y)); out.paste(a, (W, y))
    y += h
os.makedirs(os.path.dirname(OUT), exist_ok=True)
out.save(OUT, quality=88)
print('wrote', OUT, out.size)