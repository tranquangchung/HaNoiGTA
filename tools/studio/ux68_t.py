# TEMP trace: who closes nb-pick? (revert nearby.js console.log after)
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")
    await g.js("GH.story.debug.load({introSeen:true,done:['ch1m1','ch1m2','ch1m3']});for(let i=0;i<60;i++)__step(1/60)")
    for k in range(8):
        s = await g.js("(()=>{const w=GH.nearby.debug.why();if(!w.paused&&!w.busy.length)return 'x';PILOT.tap('Enter');for(let i=0;i<30;i++)__step(1/60);return 'b'})()")
        if s == 'x': break
    await g.js("for(let i=0;i<120;i++)__step(1/60)")   # let tips expire
    await g.key('KeyB'); await g.js("for(let i=0;i<90;i++)__step(1/60)")
    print('riding?', await g.js("JSON.stringify({onFoot:GH.player.state.onFoot,veh:!!GH.player.state.vehicle})"))
    print('pick after 90 steps (riding):', await g.js("(()=>{const e=document.getElementById('nb-pick');return e&&getComputedStyle(e).display!=='none'?e.innerText.replace(/\\n/g,' | '):'closed'})()"))
    await g.js("GH.player.teleport(900,-200,0);for(let i=0;i<60;i++)__step(1/60)")
    print('pick after teleport (riding, no re-press):', await g.js("(()=>{const e=document.getElementById('nb-pick');return e&&getComputedStyle(e).display!=='none'?e.innerText.replace(/\\n/g,' | '):'closed'})()"))