# code151: ghép anh/tong.jpg — trước | sau từng lỗi, có nhãn
import os, glob
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
BEF = os.path.abspath(os.path.join(HERE, '..', '..', '..', 'anh', 'before'))
SAU = os.path.abspath(os.path.join(HERE, '..', '..', '..', 'anh', 'sau'))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', '..', 'anh', 'tong.jpg'))

# (nhãn, ảnh trước, ảnh sau) — thiếu ảnh nào thì bỏ dòng đó
PAIRS = [
    ('1. Boc dau: dist = displacement that', None, 'c151_w_after.jpg'),
    ('2. Chot thoi: bat tren xe', None, 'c151_b_after_veh.jpg'),
    ('2b. Chot thoi: vẫy cho qua khi đi bộ', None, 'c151_b_after_foot.jpg'),
    ('3. Non la tren ghe', 'c151_stool_a.jpg', 'c151_stool_a.jpg'),
    ('4. Du day ho + tam xanh', 'c151_lake.jpg', 'c151_lake.jpg'),
    ('5. NV49: ngoai khong khi', 'c151_table.jpg', 'c151_table.jpg'),
    ('6. NV12: chan xuyen xe', 'ch3m12_1.jpg', 'ch3m12_1.jpg'),
    ('7. Chu den de ten cua hang', 'c151_hud_idle.jpg', 'c151_hud_idle.jpg'),
    ('8. 900x560: dien thoai che bang', 'c151_hud_phone.jpg', 'c151_hud_phone.jpg'),
    ('9. Hai thong bao de nhau', 'c151_hud_toast.jpg', 'c151_hud_toast.jpg'),
]

def font(sz):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
              '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(p):
            return ImageFont.truetype(p, sz)
    return ImageFont.load_default()

def cell(path, w, h):
    if not os.path.exists(path):
        return None
    im = Image.open(path).convert('RGB')
    im.thumbnail((w, h))
    c = Image.new('RGB', (w, h), (18, 18, 22))
    c.paste(im, ((w - im.width) // 2, (h - im.height) // 2))
    return c

CW, CH, LB = 430, 270, 26
def note_cell(txt):
    c = Image.new('RGB', (CW, CH), (26, 26, 32))
    d = ImageDraw.Draw(c)
    d.text((12, CH // 2 - 10), txt, fill=(255, 120, 120), font=font(13))
    return c

rows = []
for lab, b, a in PAIRS:
    cb = cell(os.path.join(BEF, b), CW, CH) if b else None
    ca = cell(os.path.join(SAU, a), CW, CH)
    if cb is None and ca is None:
        continue
    if cb is None:
        cb = note_cell('KHONG CO ANH TRUOC')
    rows.append((lab, cb, ca))
if not rows:
    raise SystemExit('khong co anh nao')
W = CW * 2 + 18
H = (CH + LB + 8) * len(rows) + 8
out = Image.new('RGB', (W, H), (10, 10, 14))
d = ImageDraw.Draw(out)
f = font(15)
y = 6
for i, (lab, cb, ca) in enumerate(rows):
    d.text((8, y + 4), lab, fill=(255, 209, 102), font=f)
    y += LB
    if cb:
        out.paste(cb, (4, y))
    if ca:
        out.paste(ca, (CW + 14, y))
    if cb and ca:
        d.text((CW / 2 + 2, y + CH / 2 - 8), '|', fill=(255, 255, 255), font=font(20))
    y += CH + 8
out.save(OUT, quality=88)
print('MONTAGE', OUT, out.size, len(rows), 'dong')