# VIEC code43 — Grap suite 2: save/load persistence, 30 random orders reachable
# (250–1800 m drop, 60–600 m pickup, no spot repeat in last 5), mission start
# cancels a live order. Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/gig_test2.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck, R, mount

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")   # first-Grap lesson would hold the story busy
    await g.js("(()=>{__T.steps(60);return 1})()")
    ck('H0 lên được xe máy', await mount(g))

    # ---- H1: hoàn 1 đơn -> localStorage có stats; reload trang -> stats giữ nguyên ----
    m0 = await T(g, "__T.money()")
    ck('H1a tạo + nhận đơn hang', await T(g, "__T.mk('hang')"))
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.tp(__T.st().order.ptA)")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    s1 = await T(g, "GH.gig.stats()")
    ls1 = await T(g, "localStorage.getItem('hanoi36_gig')")
    ck('H1b đơn xong, stats + localStorage ghi', s1['done'] == 1 and ls1 and json.loads(ls1).get('ratings'), (s1['done'], (ls1 or '')[:80]))
    # reload chính trang: patched() tự navigate lại, rồi PRE lại, đọc stats
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("(()=>{__T.steps(60);return 1})()")
    s2 = await T(g, "GH.gig.stats()")
    ck('H1c reload -> done/ratings giữ nguyên', s2 and s2['done'] == s1['done'] and len(s2['ratings']) == len(s1['ratings']), (s1['done'], s2 and s2['done'], s1['ratings'], s2 and s2['ratings']))

    # ---- H2: 30 đơn ngẫu nhiên: khoảng cách + không lặp điểm 5 đơn gần nhất ----
    ck('H2a lên xe lại sau reload', await mount(g))
    seen, bad_d, bad_p, bad_rep, bad_pay = [], 0, 0, 0, 0
    for i in range(30):
        kind = 'hang' if i % 2 == 0 else 'ong'
        ok = await T(g, "__T.mk('%s')" % kind)
        st = await T(g, "__T.st()")
        if not ok or not st or st['phase'] != 'offer' or not st['order']:
            bad_d += 1
            await T(g, "GH.gig.reject()")
            continue
        o = st['order']
        if not (245 <= o['lenD'] <= 1850): bad_d += 1
        if not (55 <= o['lenP'] <= 650): bad_p += 1
        if not o['pay'] or (kind == 'hang' and not o['goods']): bad_pay += 1
        pts = {o['spotA'], o['spotB']}
        if pts & set(seen[-10:]): bad_rep += 1
        seen += [o['spotA'], o['spotB']]
        await T(g, "GH.gig.reject()")
    ck('H2b 30 đơn: drop 250–1800 m', bad_d == 0, bad_d)
    ck('H2c 30 đơn: đón 60–600 m', bad_p == 0, bad_p)
    ck('H2d 30 đơn: tiền + hàng hóa đủ', bad_pay == 0, bad_pay)
    ck('H2e 30 đơn: không lặp điểm trong 5 đơn gần', bad_rep == 0, bad_rep)

    # ---- H3: nhiệm vụ bắt đầu giữa đơn -> tự hủy, không tiền ----
    m0 = await T(g, "__T.money()")
    ck('H3a tạo đơn đang chờ', await T(g, "__T.mk('hang')"))
    await g.js("PILOT.tap('KeyY')")
    st = await T(g, "__T.st()")
    ck('H3b đơn đang chờ tới điểm đón', st['phase'] == 'toPickup', st['phase'])
    await T(g, "(()=>{const r=GH.story.debug.start();__T.toasts();__T.steps(30);return r})()")
    st = await T(g, "__T.st()")
    tt = await T(g, "__T.toasts()")
    m1 = await T(g, "__T.money()")
    ck('H3c mission bắt đầu -> đơn hủy, không tiền', st['phase'] == 'idle' and m1 == m0 and any('Nhiệm vụ' in t for t in tt), (st['phase'], m1 - m0, tt[-3:]))

    nfail = sum(1 for _, o in R if not o)
    print('== gig2: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== gig2: FAIL', flush=True)