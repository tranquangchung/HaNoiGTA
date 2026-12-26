# VIEC code43 r2 #7 — đo tiền thật/phút khi chạy đơn LIÊN TỤC ~10 phút sim.
# Dùng lại một() của gig_pilot (lái thật PILOT, không teleport giữa các điểm);
# mỗi đơn xong nhận đơn mới ngay (debug.mk) để không có thời gian nghỉ.
# Mốc: 20.000–35.000₫/phút TRƯỚC xăng.
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck, R, mount
from gig_pilot import one

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")   # first-Grap lesson would hold the story busy
    await g.js("(()=>{__T.steps(60);return 1})()")
    ck('M0 lên được xe máy', await mount(g))
    rows = []
    t_end = time.time() + 68          # giờ treo: để chạy + in số liệu trong 90 s
    kinds = ['hang', 'ong']
    i = 0
    fails = 0
    while True:
        mins = sum(r[5] for r in rows)
        if mins >= 10.0 or time.time() > t_end or fails >= 5:
            break
        # nếu hội thoại đường phố đang mở (story.busy) thì mọi đơn bị nuốt/hủy —
        # gõ vài phím tương tác + bước vài frame để đóng lại trước khi nhận đơn mới
        if await T(g, "!!(GH.story&&GH.story.busy&&GH.story.busy())"):
            print('  hoi thoai:', await g.js("JSON.stringify([GH.story.debug.info(),PILOT.ui()]).slice(0,600)"), flush=True)
            await g.js("(()=>{for(const c of ['KeyQ','Enter','Space','KeyQ','Enter','Space'])"
                       "{PILOT.tap(c);window.__step(1/60);window.__step(1/60);}return 1})()")
        ok = await one(g, kinds[i % 2], rows, [])
        fails = 0 if ok else fails + 1
        i += 1
    done = [r for r in rows if r[4] > 0]          # đơn hoàn thành (tiền vào)
    mins = sum(r[5] for r in done)
    money = sum(r[4] for r in done)
    minsAll = sum(r[5] for r in rows)
    for r in rows:
        print('  %-4s %-22s +%.0f₫ %.2f ph%s' % (r[0], r[1], r[4], r[5],
              '' if r[4] > 0 else '  (khet khung giu don / chua toi noi)'), flush=True)
    rate = money / max(mins, 1e-6)
    rateAll = money / max(minsAll, 1e-6)
    print('== M1: don xong %d/%d, %.2f ph xong -> %.0f₫/phút; tinh ca ph het %0.2f ph -> %.0f₫/ph'
          ' (moc 20.000–35.000 truoc xang)' % (len(done), len(rows), mins, rate, minsAll, rateAll), flush=True)
    ck('M1 chay lien tuc >=5 ph dong ho, do duoc tien/phut', mins >= 5.0 and rate > 0, [round(mins, 2), round(rate)])
    nfail = sum(1 for _, o in R if not o)
    print('== run10: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)