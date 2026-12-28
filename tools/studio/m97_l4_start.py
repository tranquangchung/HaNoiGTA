# VIEC code97 l4 muc 4: chụp map lớn NGAY LÚC BẮT ĐẦU GAME — mũi tên "Bạn",
# vòng nhiệm vụ và tên mục tiêu không còn đè lên nhau một khối.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/m97_l4_start.py
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

SETZ = """((n)=>{const ov=document.getElementById('sh-bigmap');
  for(let i=0;i<Math.abs(n);i++)window.dispatchEvent(new KeyboardEvent('keydown',{code:n>0?'Equal':'Minus'}));
  GH.hud.redraw();return 1;})("""

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    pos = await g.js("(()=>{const s=GH.player.state;return JSON.stringify({x:+s.pos[0].toFixed(1),z:+s.pos[2].toFixed(1)});})()")
    print('spawn', pos, flush=True)
    for (w, h, zname, target) in [(1440, 790, 'z1', 0), (1440, 790, 'z2', 3)]:
        await g.send('Emulation.setDeviceMetricsOverride', width=w, height=h,
                     deviceScaleFactor=1, mobile=False)
        await asyncio.sleep(0.2)
        await g.js("(()=>{GH.hud.toggleBigMap(false);GH.hud.toggleBigMap(true);"
                   "const hd=document.querySelector('#sh-legend .lg-h');"
                   "if(hd&&document.querySelector('#sh-legend .lg-r')===null)hd.click();"
                   "return 1;})()")
        if target:
            await g.js(SETZ + str(target) + ')')
        await g.js("GH.hud.redraw();1")
        await asyncio.sleep(0.3)
        await g.shot('m97_l4start_%dx%d_%s' % (w, h, zname))
        print('shot m97_l4start_%dx%d_%s' % (w, h, zname), flush=True)
    print('done l4start', flush=True)