# build anh/tong.jpg: 6 errand rows, before|after pairs + captions
from PIL import Image, ImageDraw, ImageFont
import os, sys

SRC = sys.argv[1] if len(sys.argv) > 1 else '../anh/size1280'
OUT = sys.argv[2] if len(sys.argv) > 2 else '../anh/tong.jpg'
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
FONTB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

ROWS = [
    ('ba_02_tau_dien_umb.jpg', 'ba_04_tau_dien_done.jpg',
     'Nhặt ô đỏ: đi tàu điện thật từ ga Cát Linh tới Thái Hà trả ông cụ'),
    ('ba_05_dep_boat.jpg', 'ba_06_dep_sandal.jpg',
     'Thuê thuyền hồ Tây, vớt dép tổ ong đang trôi giữa hồ'),
    ('ba_07a_thung_canoe.jpg', 'ba_07_thung_box.jpg',
     'Thuê ca nô sông Hồng, vớt 3 thùng xốp rồi trả thuyền đúng bến'),
    ('ba_08_oto_grandma.jpg', 'ba_09_oto_done.jpg',
     'Thuê ô tô chở bà cụ một vòng Hồ Gươm, chạy êm vì bà bế gà'),
    ('ba_10_heli_pad.jpg', 'ba_11_heli_turtle.jpg',
     'Thuê trực thăng 200.000đ, bay thật qua Cụ Rùa Hồ Gươm'),
    ('ba_11a_gap_station.jpg', 'ba_12_gap_done.jpg',
     'Gặp ông cụ ở ga Thái Hà: "Số lạ" hoá ra là ông cụ quên ô'),
]

W_IMG = 460
GAP = 16
MARGIN = 20
HEAD = 74
CAP_H = 40

f_head = ImageFont.truetype(FONTB, 26)
f_sub = ImageFont.truetype(FONT, 16)
f_lab = ImageFont.truetype(FONTB, 15)
f_cap = ImageFont.truetype(FONT, 17)

with Image.open(os.path.join(SRC, ROWS[0][0])) as _im:
    H_IMG = int(_im.height * W_IMG / _im.width)
TOTAL = HEAD + len(ROWS) * (22 + H_IMG + 4 + CAP_H)
canvas = Image.new('RGB', (W_IMG * 2 + GAP + MARGIN * 2, TOTAL), 'white')
d = ImageDraw.Draw(canvas)
d.text((MARGIN, 14), 'Việc bí ẩn - Số lạ: 6 việc chơi thật từ đầu tới cuối', font=f_head, fill=(40, 20, 90))
d.text((MARGIN, 46), 'test bi_an_test.py, SIZE=1280,800 - cột trái: trước khi làm, cột phải: sau khi xong', font=f_sub, fill=(90, 90, 90))
HEAD = 74

y = HEAD
for before, after, cap in ROWS:
    ib = Image.open(os.path.join(SRC, before)).convert('RGB')
    ia = Image.open(os.path.join(SRC, after)).convert('RGB')
    h = int(ib.height * W_IMG / ib.width)
    ib = ib.resize((W_IMG, h))
    ia = ia.resize((W_IMG, h))
    d.text((MARGIN, y + 2), 'trước', font=f_lab, fill=(160, 60, 20))
    d.text((MARGIN + W_IMG + GAP, y + 2), 'sau', font=f_lab, fill=(20, 110, 40))
    y += 22
    canvas.paste(ib, (MARGIN, y))
    canvas.paste(ia, (MARGIN + W_IMG + GAP, y))
    d.rectangle([MARGIN - 1, y - 1, MARGIN + W_IMG, y + h], outline=(120, 120, 120))
    d.rectangle([MARGIN + W_IMG + GAP - 1, y - 1, MARGIN + 2 * W_IMG + GAP, y + h], outline=(120, 120, 120))
    y += h + 4
    d.text((MARGIN, y), cap, font=f_cap, fill=(30, 30, 30))
    y += CAP_H

canvas = canvas.crop((0, 0, canvas.width, y))
canvas.save(OUT, quality=82)
print('saved', OUT, canvas.size)