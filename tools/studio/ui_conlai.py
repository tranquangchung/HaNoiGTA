# ui_conlai.py — con_lai.txt #1/#2/#3 ở cửa sổ 900x560 (SIZE=900,560).
# #1: toast giữa ("Đã lấy hàng" kiểu gig) + toast góc ("Huy hiệu mới" kiểu thành tựu) chồng nhau.
# #2: điện thoại dock che bảng mục tiêu #st-panel.
# #3: bảng chọn caption Facebook sau khi thắng nhiệm vụ — thế giới phải ĐỨNG
#     (paused=true, dayT đóng băng, máu không giảm), like/bình luận vẫn nhích,
#     đóng bảng thì pause được trả đúng, busy()=true suốt bước 'post'.
import sys, os, json, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
bad = []
def ck(n, ok, info=''):
    print('PASS' if ok else 'FAIL', n, str(info)[:300], flush=True)
    if not ok: bad.append(n)

RECT = ("(()=>{const r=s=>{const e=document.querySelector(s);if(!e||getComputedStyle(e).display==='none')return null;"
        "const b=e.getBoundingClientRect();return{l:Math.round(b.left),t:Math.round(b.top),r:Math.round(b.right),b:Math.round(b.bottom)}};"
        "const list=s=>[...document.querySelectorAll(s)].map(e=>{const b=e.getBoundingClientRect();"
        "return{l:Math.round(b.left),t:Math.round(b.top),r:Math.round(b.right),b:Math.round(b.bottom)}});"
        "return JSON.stringify({vh:innerHeight,vw:innerWidth,panel:r('#st-panel'),phone:r('#ph-root'),"
        "mid:list('#sh-toasts .sh-toast'),corner:list('#sh-toasts-corner .sh-toast'),"
        "paused:GH.state.paused,dayT:+GH.state.dayT.toFixed(5),hp:GH.player.state.health|0})})()")
def ov(a, b):
    if not a or not b: return None
    w = min(a['r'], b['r']) - max(a['l'], b['l']); h = min(a['b'], b['b']) - max(a['t'], b['t'])
    return (w, h) if w > 0 and h > 0 else None
def anyov(lst, other):
    for a in lst or []:
        o = ov(a, other)
        if o: return o
    return None

async def run(g):
    await patched(g, os.environ['GAME'])
    async def ticks(n=3): await g.js("for(let i=0;i<%d;i++){__step(1/60);__one()}1" % n)
    async def geo(): return json.loads(await g.js(RECT))
    # --window-size tính cả thanh trình duyệt → ép viewport thật 900x560 như báo cáo
    await g.send('Emulation.setDeviceMetricsOverride', width=900, height=560, deviceScaleFactor=1, mobile=False)
    await ticks(2)
    await g.js("window.__run=false; ghStart()")
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    for _ in range(8): await ticks(2)
    v = await geo(); ck('boot 900x560', v['vw'] == 900 and v['vh'] == 560, (v['vw'], v['vh']))

    # ---- #2: bảng mục tiêu nhiệm vụ + điện thoại dock ----
    ck('mission started', await g.js("GH.story.debug.start('ch1m1')"))
    for _ in range(12): await ticks(2)          # để dockStoryPanel neo panel + fitToasts
    v = await geo()
    o = ov(v['panel'], v['phone'])
    ck('#2 panel không bị điện thoại che', not o, {'panel': v['panel'], 'phone': v['phone']})
    await snap(g, 'conlai2_board')
    # trạng thái phóng to điện thoại (phím I) — bảng phải vẫn đọc được hoặc phone tự nhường
    await g.key('KeyI'); await ticks(4)
    for _ in range(12): await ticks(2)          # dockStoryPanel re-measure ~20 ticks
    v2 = await geo()
    ck('#2 phone phóng to không che bảng', not ov(v2['panel'], v2['phone']),
       {'panel': v2['panel'], 'phone': v2['phone']})
    await snap(g, 'conlai2_phone_open')
    await g.key('KeyI'); await ticks(4)

    # ---- #1: hai toast cùng lúc ----
    await g.js("GH.hud.toast('Đã lấy hàng — giao đến ĐIỂM GIAO (lá cờ): Cầu Long Biên rồi sang Hồ Gươm · cách 1240 m',"
               "'Goods loaded — follow the DROP flag to the drop-off', '#00d26a')")
    await g.js("GH.hud.toast('🏅 THÀNH TỰU: 🛵 Tay lái vàng — chạy 100 km không ngã', 'Achievement unlocked', '#ffd24a', {corner:true})")
    await ticks(3)
    v = await geo()
    o = None
    for m in v['mid'] or []:
        for c in v['corner'] or []:
            o = o or ov(m, c)
    ck('#1 toast giữa/góc không chồng', not o, {'mid': v['mid'], 'corner': v['corner'], 'ov': o})
    await snap(g, 'conlai1_toasts')

    # ---- #3: thắng nhiệm vụ -> bảng chọn caption FB ----
    await g.js("window.__done=null;GH.story.debug.complete('ch1m1');1")
    await ticks(2)
    v = await geo()
    ph = await g.js("JSON.stringify({open:GH.phay.debug.info().open,busy:GH.story.busy(),paused:GH.state.paused,"
                    "dayT:+GH.state.dayT.toFixed(6),hp:GH.player.state.health|0,"
                    "dom:!!document.querySelector('#ps-root, .ph-ms, [id^=ps]')})")
    ph = json.loads(ph)
    ck('#3 modal FB mở', ph['open'], ph)
    ck('#3 busy()=true ở bước post', ph['busy'] is True, ph)
    ck('#3 thế giới pause khi modal mở', ph['paused'] is True, ph)
    d0, h0 = ph['dayT'], ph['hp']
    for _ in range(30): await g.js("__one()")   # 30 frame thật khi pause: dayT phải đóng băng
    ph2 = json.loads(await g.js("JSON.stringify({dayT:+GH.state.dayT.toFixed(6),hp:GH.player.state.health|0})"))
    ck('#3 dayT đóng băng khi pause', ph2['dayT'] == d0, (d0, ph2['dayT']))
    ck('#3 máu không giảm (không bị tông)', ph2['hp'] == h0, (h0, ph2['hp']))
    await snap(g, 'conlai3_modal')
    # đăng: phím 1 rồi Enter; bình luận phải nhích dù pause (frame-driven)
    await g.key('Digit1'); await g.key('Enter')
    for _ in range(10):        # tick like/bình dùng timer thật → cần sleep giữa các frame
        await asyncio.sleep(0.3); await g.js("__one();__one()")
    likes = await g.js("(document.getElementById('ps-likes')||{}).textContent||''")
    cmts = await g.js("(document.getElementById('ps-cmts')||{}).childElementCount|0")
    posted = await g.js("GH.phay.debug.info().wall>0")
    ck('#3 đăng xong, like/bình nhích khi pause', posted and cmts >= 1, {'wall': posted, 'likes': likes[:60], 'cmts': cmts})
    await snap(g, 'conlai3_posted')
    await g.key('Escape')                      # đóng -> onDone -> thoại thắng (openTalk tự pause lại)
    await ticks(3)
    v = await geo()
    st = json.loads(await g.js("JSON.stringify({phase:GH.story.debug.info().phase,paused:GH.state.paused})"))
    ck('#3 đóng modal: pause trả về đúng, sang thoại thắng', st['phase'] in ('talk', 'idle'), st)
    for k in range(30):                        # bấm Enter hết thoại thắng
        p = json.loads(await g.js("JSON.stringify(GH.story.debug.info().phase)"))
        if p != 'talk': break
        await g.js("PILOT.tap('Enter')"); await ticks(2)
    v = await geo()
    ck('#3 hết thoại: pause=false, về idle', v['paused'] is False, {'phase': await g.js("GH.story.debug.info().phase"), 'paused': v['paused']})
    await snap(g, 'conlai3_after')
    print('RESULT', 'FAIL ' + ','.join(bad) if bad else 'ALL PASS', flush=True)