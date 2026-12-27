# VIEC code68: verify nb-pick live-distance fix.
# Before: anh/ux68/s1280_16_fuel_ride.jpg (stale 247 m while standing at the pump).
# After:  _31_pick_open (spawn) / _32_pick_moved (teleport, no re-press) / _33 on foot.
# Chay: OUT=../anh SIZE=1280,720 TAG=s1280 timeout 90 python3 -u tools/studio/play.py tools/studio/ux68_c.py
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
P = os.environ.get('TAG', 'x')
SKIP = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
PICK = "(()=>{const e=document.getElementById('nb-pick');if(!e||getComputedStyle(e).display==='none')return 'closed';return e.innerText.replace(/\\n/g,' | ')})()"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(SKIP)
    await g.js("GH.story.debug.load({introSeen:true,done:['ch1m1','ch1m2','ch1m3']});for(let i=0;i<150;i++)__step(1/60)")
    for k in range(8):   # dismiss any dialog the story pop pops
        s = await g.js("(()=>{const w=GH.nearby.debug.why();if(!w.paused&&!w.busy.length)return 'x';PILOT.tap('Enter');for(let i=0;i<30;i++)__step(1/60);return 'b:'+w.busy.join(',')})()")
        if s == 'x': break
    await g.js("for(let i=0;i<120;i++)__step(1/60)")   # let onboarding tips expire
    print('riding?', await g.js("JSON.stringify({onFoot:GH.player.state.onFoot,veh:!!GH.player.state.vehicle})"))
    # B on the bike: panel opens and STAYS open (no flash)
    await g.key('KeyB'); await g.js("for(let i=0;i<30;i++)__step(1/60)")
    print('pick open:', await g.js(PICK))
    await asyncio.sleep(.4); await snap(g, P + '_31_pick_open')
    # teleport 500 m: the OPEN panel must refresh its metres (the fix)
    await g.js("GH.player.teleport(900,-200,0);for(let i=0;i<60;i++)__step(1/60)")
    print('pick moved:', await g.js(PICK))
    await asyncio.sleep(.4); await snap(g, P + '_32_pick_moved')
    # dismount: panel still open, still live on foot
    await g.js("PILOT.tapE();for(let i=0;i<60;i++)__step(1/60)")
    print('onFoot?', await g.js("GH.player.state.onFoot"), 'pick:', await g.js(PICK))
    await asyncio.sleep(.4); await snap(g, P + '_33_pick_foot')
    # reopen on foot, then fake a tips chip up: the open panel must SURVIVE it
    await g.key('KeyB'); await g.js("for(let i=0;i<30;i++)__step(1/60)")
    print('reopen foot:', await g.js(PICK))
    await g.js("(()=>{const d=document.createElement('div');d.id='tp-tip';d.style.cssText='display:block;position:fixed;left:8px;top:8px';d.textContent='fake tip';document.body.appendChild(d);window.__faketip=d;for(let i=0;i<60;i++)__step(1/60)})()")
    print('with fake tp-tip:', await g.js(PICK))
    await asyncio.sleep(.4); await snap(g, P + '_34_tip_alive')
    await g.js("window.__faketip.remove()")
    print('--- console'); [print(l) for l in g.logs[:8]]