# VIEC 2026-12-26 task 3 — nhịp tiền chương 1-5, ví 0đ, ăn bữa mỗi 6 phút,
# đổ xăng dưới 1L, chạy Grap khi thiếu tiền nhận nhiệm vụ. Python thuần.
# Chạy: python3 tools/studio/pace3.py
# Số liệu lấy từ: story.js payOf/PAID (2217-2224), story_ch*.js reward/cost/need/fee,
# life_data.js giá ăn, fuel.js 23.000đ/L・4L・<1L thì refill +3L = 69k,
# gig.js fare() + đo thật 4 lượt gig_pilot (27.000-76.000đ/đơn, TB ~55k + tip).

MEAL_MIN = 6                      # ăn mỗi 6 phút chơi
RIDE_FRAC = 0.6                   # phần thời gian lái xe (needBike)
TANK_MIN = 16                     # 4L đủ ~16 phút lái
REFILL = 69000                    # <1L thì refill +3L
GIG = 55000                       # một đơn Grap TB (đo thật, cộng tip)

# (chương, [(nhiệm vụ, phút, tiền story trả, need gate, chi phí/đặt cược trừ)], ...)
# tiền story = payOf: PAID → cost?0 : reward?50000+reward : 100000
# + tiền chương vượt PAID (tip phở/chè, cược EV).
CH = [
    (1, [('ch1m1', 5, 100000, 0, 0), ('ch1m2', 5, 100000, 0, 0), ('ch1m3', 5, 0, 0, 0),
         ('ch1m4', 5, 0, 0, 0), ('ch1m5', 5, 100000, 0, 0)]),
    (2, [('ch2m6', 5, 150000, 0, 0),      # 100k payOf + tip phở ~50k
         ('ch2m7', 5, 0, 0, 0), ('ch2m8', 5, 0, 0, 0), ('ch2m9', 5, 0, 0, 0), ('ch2m10', 5, 0, 0, 0)]),
    (3, [('ch3m11', 6, 175000, 0, 0),     # 130k payOf + tip 45k
         ('ch3m12', 6, 100000, 0, 0), ('ch3m13', 6, 200000, 0, 0), ('ch3m14', 6, 0, 0, 0),
         ('ch3m15', 6, 0, 20000, 0)]),    # need 20k (kem -10k/bát, cô trả nếu hết tiền)
    (4, [('ch4m16', 6, 100000, 0, 0), ('ch4m17', 6, 120000, 0, 0), ('ch4m18', 6, 140000, 0, 0),
         ('ch4m19', 6, 0, 0, 0), ('ch4m20', 6, 95000, 0, 0)]),
    (5, [('ch5m21', 5, 0, 0, 90000),      # cost 90k trừ khi thành công
         ('ch5m22', 5, 0, 50000, 50000),  # need 50k; cược 50k, EV -27.5k
         ('ch5m23', 5, 0, 20000, 20000),  # need 20k; đề 20k EV ~ -19k
         ('ch5m24', 5, 0, 10000, 10000),  # need 10k; fee 10k
         ('ch5m25', 5, 0, 0, 0)]),
]
# DE XUAT PHUONG 1 (chi tiet luu, chua sua gia): thuong story -50%.
# - story.js payOf: flat 100000->50000; base co reward 50000->20000
# - story_ch3.js: ch3m11 reward 80k->50k; ch3m12 50k->30k; ch3m13 150k->80k
# - story_ch4.js: ch4m16 50k->30k; ch4m17 70k->40k; ch4m18 90k->50k; ch4m20 45k->25k
# - story_ch5.js: ch5m21 cost 90k->60k; ch5m22 need 50k->40k, cuoc 50k->40k
# Bang duoi day tinh ca payOf len (ch2m6 = 50k payOf + 50k tip pho).
TUNED = {
    'ch1m1':  {'pay': 50000},
    'ch1m2':  {'pay': 50000},
    'ch1m5':  {'pay': 50000},
    'ch2m6':  {'pay': 100000},
    'ch3m11': {'pay': 115000},   # 20k+50k reward + 45k tip
    'ch3m12': {'pay': 50000},
    'ch3m13': {'pay': 100000},
    'ch4m16': {'pay': 50000},
    'ch4m17': {'pay': 60000},
    'ch4m18': {'pay': 70000},
    'ch4m20': {'pay': 45000},
    'ch5m21': {'spend': 30000},   # cost 90k -> 30k
    'ch5m22': {'need': 40000, 'spend': 40000},
}

def burn_total(cum_min):
    """an + xăng TÍCH LŨY theo tổng phút chơi: ăn floor(min/6),
    xăng floor(lai/14) (binh min full, refill khi <1L chu ky ~14 phut lai)."""
    meals = cum_min // MEAL_MIN
    ride = cum_min * RIDE_FRAC
    refills = ride // 14
    return meals, refills

def run(profile, tuned=False):
    meal_cost = {'A': 12000, 'B': 62000, 'C': 12000, 'D': 30000}[profile]
    # A/C: quà đường phố TB; B: bữa nhà hàng TB; D: bữa TB 30k
    purse = 0
    cum = 0          # tong phut choi
    prev_meals = prev_refs = 0
    rows = []
    for ch, ms in CH:
        for (mid, mins, pay, need, spend) in ms:
            if tuned and mid in TUNED:
                ov = TUNED[mid]
                pay = ov.get('pay', pay)
                spend = ov.get('spend', spend)
                need = ov.get('need', need)
            before = purse
            cum += mins
            meals, refs = burn_total(cum)
            purse -= (meals - prev_meals) * meal_cost + (refs - prev_refs) * REFILL
            prev_meals, prev_refs = meals, refs
            # can tiền: nếu ví < need thì chạy Grap bù (đơn trước nhiệm vụ)
            gigs = 0
            if need and purse < need:
                gigs = -(-(need - purse) // GIG)     # làm tròn lên
                purse += gigs * GIG
            purse += pay - spend
            rows.append((mid, before, need, spend, pay, gigs, purse))
        rows.append(('— hết chương %d —' % ch, purse, 0, 0, 0, 0, purse))
    return rows

PLANS = (('A', 'A: ăn quà đường phố TB 12k/6ph', False),
         ('B', 'B: ăn bữa nhà hàng TB 62k/6ph', False),
         ('C', 'C: DE XUAT phuong 1 (thuong story -50%) + ăn quà 12k', True),
         ('D', 'D: DE XUAT phuong 1 + ăn bữa TB 30k', True))
for prof, name, tuned in PLANS:
    print('== profile %s' % name)
    print('%-16s %10s %8s %8s %8s %5s %10s' % ('nhiệm vụ', 'ví trước', 'need', 'trừ', 'được', 'grap', 'ví sau'))
    for (mid, b, need, spend, pay, gigs, a) in run(prof, tuned):
        print('%-16s %10d %8d %8d %8d %5d %10d' % (mid, b, need, spend, pay, gigs, a))
    print()