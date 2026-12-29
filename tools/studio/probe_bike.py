# probe_bike.py — mục (3): xe đậu ven đường quanh 510,-181 nhìn gần còn là khối hộp?
# Đếm instance của dressing_nearbike_* sau khi đứng yên đủ dwell (0.4 s) + ảnh.
import sys, os, json, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

DUMP = ("(()=>{const out=[];const walk=(o)=>{if(o.name&&o.name.indexOf('dressing_nearbike')===0)"
        "out.push([o.name,o.count,o.visible]);for(const c of o.children)walk(c)};"
        "const sc=GH.scene||GH.city.group;walk(sc);return JSON.stringify(out)})()")

async def run(g):
    await patched(g, os.environ['GAME'])
    async def ticks(n=3): await g.js("for(let i=0;i<%d;i++){__step(1/60);__one()}1" % n)
    await g.send('Emulation.setDeviceMetricsOverride', width=900, height=560, deviceScaleFactor=1, mobile=False)
    await ticks(2)
    await g.js("window.__run=false; ghStart()")
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.player.teleport(510,-181,Math.PI)")
    for _ in range(6):
        await ticks(30)
        print('T+%ds' % _, await g.js(DUMP), flush=True)
    await snap(g, 'bike510')
    # xoay nhìn dọc hàng xe: heading các hướng, chụp 3 tấm
    for h, nm in ((0.0, 'a'), (1.5708, 'b'), (3.1416, 'c')):
        await g.js("GH.player.state.heading=%f; GH.player.teleport(510,-181,%f)" % (h, h))
        await ticks(40)
        await snap(g, 'bike510_' + nm)
    print('console-warn', flush=True)
    print('RESULT done', flush=True)