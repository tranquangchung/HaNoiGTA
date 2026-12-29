# probe_toast.py — vì sao toast góc {corner:true} có rect nhưng không hiện trong ảnh?
import sys, os, json, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

async def run(g):
    await patched(g, os.environ['GAME'])
    async def ticks(n=3): await g.js("for(let i=0;i<%d;i++){__step(1/60);__one()}1" % n)
    await g.send('Emulation.setDeviceMetricsOverride', width=900, height=560, deviceScaleFactor=1, mobile=False)
    await ticks(2)
    await g.js("window.__run=false; ghStart()")
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    for _ in range(10): await ticks(2)
    await g.js("GH.hud.toast('Đã lấy hàng — giao đến ĐIỂM GIAO (lá cờ): Cầu Long Biên rồi sang Hồ Gươm · cách 1240 m','Goods loaded','#00d26a')")
    await g.js("GH.hud.toast('🏅 THÀNH TỰU: 🛵 Tay lái vàng — chạy 100 km không ngã','Achievement unlocked','#ffd24a',{corner:true})")
    for w in (0.3, 1.0, 2.5):
        await asyncio.sleep(w)
        await g.js("__one()")
        info = json.loads(await g.js(
            "JSON.stringify([...document.querySelectorAll('#sh-toasts .sh-toast, #sh-toasts-corner .sh-toast')].map(e=>{"
            "const c=getComputedStyle(e),b=e.getBoundingClientRect(),p=getComputedStyle(e.parentElement);"
            "return{par:e.parentElement.id,op:c.opacity,vis:c.visibility,disp:c.display,tr:c.transform,anim:c.animationName,"
            "r:[Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)],"
            "pop:p.opacity,pdisp:p.display,z:c.zIndex}}))"))
        print('T+%0.1f' % w, json.dumps(info), flush=True)
    await snap(g, 'probe_toasts')
    print('RESULT done', flush=True)