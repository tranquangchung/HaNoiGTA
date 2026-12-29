# code151 loi 1: wheelie — dist theo displacement that, boc dau song sot khi chay ga day
import asyncio, os, sys, json as _j
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false; ghStart()')
    await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:[]})")
    await g.js("for(let i=0;i<200&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    await g.js("GH.story.debug.start('ch1m1')")
    await g.js("for(let i=0;i<120;i++)__step(1/60)")
    st = await g.js("""(()=>{const v=GH.player.state.vehicle;if(!v)return 'no-veh';
      window.__w0={x:v.state.x,z:v.state.z};GH.wheelie.start();return 'start ang='+GH.wheelie.angle.toFixed(2)})()""")
    print('WHL_START', st)
    await g.js("PILOT.hold('ArrowUp',1)")
    for k in range(32):
        await g.js("for(let i=0;i<15;i++)__step(1/60)")
        d = _j.loads(await g.js("""(()=>{const v=GH.player.state.vehicle,s=v.state,w=window.__w0;
          return JSON.stringify({act:GH.wheelie.active,t:+GH.wheelie.runT.toFixed(1),
          ang:+(GH.wheelie.angle*57.2958).toFixed(0),dist:+GH.wheelie.dist.toFixed(1),
          real:+Math.hypot(s.x-w.x,s.z-w.z).toFixed(1),spd:+s.speed.toFixed(1)})})()"""))
        if k % 8 == 7 or not d['act']:
            print('WHL_T', d)
        if k == 5 and d['act']:
            await g.js("(()=>{for(let i=0;i<3;i++)window.__render();return 1})()")
            await g.shot('c151_w_after')   # giữa cuộc: đầu xe lên, ga đầy
        if not d['act']:
            break
    await g.js("PILOT.relAll()")
    fin = _j.loads(await g.js("""(()=>{const v=GH.player.state.vehicle,s=v.state,w=window.__w0;
      return JSON.stringify({dist:+GH.wheelie.dist.toFixed(1),real:+Math.hypot(s.x-w.x,s.z-w.z).toFixed(1),
      act:GH.wheelie.active,t:+GH.wheelie.runT.toFixed(1)})})()"""))
    print('WHL_FIN', fin, 'err=', abs(fin['dist'] - fin['real']))
    await g.shot('c151_w_end')
    print('WHL_DONE')