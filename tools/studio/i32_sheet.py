# code32: combined evidence sheet anh/tong.jpg from the i32_* screenshots
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'anh')
NAMES = ['i32_scrape', 'i32_redlight', 'i32_toasts_1000x700', 'i32_toasts_1100x620',
         'i32_toasts_1280x660', 'i32_toasts_1920x1080', 'i32_tips', 'i32_events',
         'i32_food_sign', 'i32_food_map', 'i32_escape', 'i32_bust']
CW, CH, CAP = 480, 270, 26
COLS = 4
rows = (len(NAMES) + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * CW, rows * (CH + CAP)), (12, 14, 20))
d = ImageDraw.Draw(sheet)
for i, n in enumerate(NAMES):
    p = os.path.join(OUT, n + '.jpg')
    if not os.path.exists(p):
        print('MISSING', p)
        continue
    im = Image.open(p).convert('RGB')
    im.thumbnail((CW - 8, CH - 8))
    x = (i % COLS) * CW + (CW - im.width) // 2
    y = (i // COLS) * (CH + CAP) + (CH - im.height) // 2
    sheet.paste(im, (x, y))
    d.text(((i % COLS) * CW + 6, (i // COLS) * (CH + CAP) + CH + 6), n, fill=(255, 220, 120))
sheet.save(os.path.join(OUT, 'tong.jpg'), quality=88)
print('SHEET', os.path.join(OUT, 'tong.jpg'), sheet.size)