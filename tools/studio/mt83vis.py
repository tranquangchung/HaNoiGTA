"""mt83vis.py - coordinator check of merged code83 UI on WT: phone dock, big map, gig route, phone big."""
import os, sys, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['PERF_FREEZE'] = '1'
from lib import *

PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

async def T(g, e):
    return await g.js("(()=>{try{const r=(()=>%s)();return JSON.stringify(r===undefined?null:r)}"
                      "catch(e){return 'ERR '+(e&&e.message||e)}})()" % e)

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    await asyncio.sleep(0.6)
    # 1) free roam: phone dock should be visible, no facebook board
    await g.js('__one()'); await g.shot('m83_1tu_do')
    # 2) big map with legend open
    await g.js("(()=>{GH.hud.toggleBigMap(false);GH.hud.toggleBigMap(true);"
               "const ov=document.getElementById('sh-bigmap');"
               "if(ov)ov.dispatchEvent(new WheelEvent('wheel',{deltaY:-300,cancelable:true,bubbles:true}));"
               "const b=document.getElementById('sh-legend');"
               "if(b&&b.classList.contains('closed'))b.querySelector('.lg-h').click();return 1})()")
    await asyncio.sleep(1.2); await g.js('__one()'); await g.shot('m83_5bandolo')
    # 3) gig order accepted: minimap route + arrow
    print('MAKE', await T(g, "(()=>{const p=GH.gig.debug.make('hang');return p})()"), flush=True)
    await g.js("(()=>{GH.hud.toggleBigMap(false);PILOT.tap('KeyY');return 1})()")
    await asyncio.sleep(0.8)
    print('PHASE', await T(g, "GH.gig.state.phase"), flush=True)
    await g.js('__one()'); await g.shot('m83_2don')
    # 4) phone big at place (KeyI)
    await g.js("(()=>{PILOT.tap('KeyI');PILOT.frames(0.3);return 1})()")
    await asyncio.sleep(0.5); await g.js('__one()'); await g.shot('m83_6dienthoai')
    print('== mt83vis: done', flush=True)