# lang_thang_sky.py: kiem tra sao con hien khi bang troi con sang
# Chay: OUT=... python3 -u tools/studio/play.py tools/studio/lang_thang_sky.py
import asyncio, os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

FIND = """(()=>{const r=[];GH.scene.traverse(o=>{if(o.isPoints||/star/i.test(o.name||''))
 r.push({n:o.name||'pts',vis:o.visible,op:o.material?+o.material.opacity.toFixed(2):-1,
 cnt:o.geometry&&o.geometry.attributes.position?o.geometry.attributes.position.count:0});});
 return JSON.stringify(r.slice(0,10));})()"""

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter')};PILOT.frames(.5)")
    await g.js("GH.player.teleport(565,-645,0);GH.player.camera.snap=true")
    for t in [0.5, 0.55, 0.6, 0.65, 0.9, 0.95]:
        await g.js("GH.state.dayT=%f;(()=>{for(let i=0;i<40;i++)__step(1/60)})()" % t)
        await g.js("GH.player.camera.pitch=-1.3")
        await g.js("(()=>{for(let i=0;i<20;i++)__step(1/60);__render()})()")
        st = await g.js(FIND)
        pitch = await g.js("GH.player.camera.pitch")
        print('T', t, 'PITCH', pitch, 'STARS', st, flush=True)
        await g.shot('sky%03d' % int(t * 100))
    open(os.environ['OUT'] + '/ready', 'w').write('1')