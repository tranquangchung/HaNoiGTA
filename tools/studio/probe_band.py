# probe_band.py — con_lai #1: band chiều cao 601–650 (corner top:270) vs chồng toast 2 dòng dài.
import sys, os, json, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

RECT = ("(()=>{const list=s=>[...document.querySelectorAll(s)].map(e=>{const b=e.getBoundingClientRect();"
        "return{l:Math.round(b.left),t:Math.round(b.top),r:Math.round(b.right),b:Math.round(b.bottom)}});"
        "return JSON.stringify({vh:innerHeight,mid:list('#sh-toasts .sh-toast'),corner:list('#sh-toasts-corner .sh-toast')})})()")
def ov(a, b):
    w = min(a['r'], b['r']) - max(a['l'], b['l']); h = min(a['b'], b['b']) - max(a['t'], b['t'])
    return (w, h) if w > 0 and h > 0 else None

async def run(g):
    await patched(g, os.environ['GAME'])
    async def ticks(n=3): await g.js("for(let i=0;i<%d;i++){__step(1/60);__one()}1" % n)
    H = int(os.environ.get('BH', '620'))
    await g.send('Emulation.setDeviceMetricsOverride', width=900, height=H, deviceScaleFactor=1, mobile=False)
    await ticks(2)
    await g.js("window.__run=false; ghStart()")
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    for _ in range(10): await ticks(2)
    # bảng mục tiêu mở → fitToasts thu hẹp stack giữa → toast cao hơn, chạm vùng corner
    await g.js("GH.story.debug.start('ch1m1')")
    for _ in range(25): await ticks(2)
    # 2 toast giữa DÀI (kéo stack xuống) + 1 toast góc — đúng cặp con_lai báo chồng
    await g.js("GH.hud.toast('Đã lấy hàng — giao đến ĐIỂM GIAO (lá cờ): Cầu Long Biên rồi sang Hồ Gươm · cách 1240 m','Goods loaded — follow the DROP flag','#00d26a')")
    await g.js("GH.hud.toast('Nóng tăng vọt — ông bạn già gọi tên thật ngoài đường, chạy chậm lại lấy hơi','Heat rising — ease off the throttle','#ff5a5a')")
    await g.js("GH.hud.toast('🏅 Huy hiệu mới: 🛵 Tay lái vàng — chạy 100 km không ngã','New badge','#ffd24a',{corner:true})")
    v = json.loads(await g.js(RECT))
    o = None
    for m in v['mid']:
        for c in v['corner']:
            o = o or ov(m, c)
    print('BAND', H, 'mid', v['mid'], 'corner', v['corner'], 'ov', o, flush=True)
    await snap(g, 'band%d_toasts' % H)
    print('RESULT', 'OVERLAP' if o else 'clear', flush=True)