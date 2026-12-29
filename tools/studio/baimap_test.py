# baimap_test.py: both helipads are drawn on the big map and on the minimap, and named in the legend
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{const S=GH.player.state;if(S.vehicle)GH.player.detachVehicle();const H=GH.addons.find(a=>a&&a.id==='truc_thang');const p=H.debug().pads[0];GH.player.teleport(p.x+25,p.z+20,0);for(let k=0;k<20;k++){__T.steps(3);PILOT.frames(.05)}return 1})()")
    await g.js("(()=>{for(let k=0;k<3;k++)__render();return 1})()"); await g.shot('nho')
    await T(g, "(()=>{PILOT.tap('KeyM');for(let k=0;k<20;k++)PILOT.frames(.05);return 1})()"); await asyncio.sleep(.6); await g.shot('to')
    t = await g.js("document.body.innerText"); ck('chu giai co Bai truc thang', 'Bãi trực thăng' in t)
