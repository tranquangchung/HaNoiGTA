# code53 VIEC #2: bản đồ lớn phải thấy dòng sông màu nước + chữ "Sông Hồng".
# Đứng ngay giữa sông, mở bản đồ, chụp ở 3 mức zoom.
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    rx = await g.js("(()=>{return Math.round(GH.city.riverX(0));})()")
    print('RIVERMAP riverX0=', rx)
    for zi, wz in [(1, 0), (2, 1), (4, 2)]:
        await g.js(
            "(()=>{GH.player.teleport(%s,0,0);"
            "GH.hud.toggleBigMap(false);GH.hud.toggleBigMap(true);"
            "const ov=document.getElementById('sh-bigmap');"
            "for(let i=0;i<%d;i++)ov.dispatchEvent(new WheelEvent('wheel',{deltaY:-277,bubbles:true,cancelable:true}));"
            "for(let i=0;i<6;i++)__step(1/60);})()" % (rx, wz))
        await g.shot('rivermap_z%d.jpg' % zi)
    print('RIVERMAP_OK')