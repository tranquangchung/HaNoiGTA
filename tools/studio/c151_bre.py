# code151 loi 2: chot thoi nong do con — bat tren xe va bo hanh (st.vehicle/ps.vehicle)
# Thu tu: Xe TRUOC (player spawn da len xe san), bo hanh SAU — sau khi bi bat,
# S.catchCd=45 s + cp.cool=90 s (chi o chot bi bat) -> chay 2800 buoc de cool,
# roi detach (caught() da detach san), tele den chot KHAC -> vẫy cho qua.
import asyncio, os, sys, json as _j
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

# toa do 3 chot = vi tri cac group con cua biahoi.root (stall, lady, cp1..3, off1..3)
CPS = """(()=>{const r=GH.biahoi.root;if(!r)return '[]';
  return JSON.stringify(r.children.slice(2).map(c=>[+c.position.x.toFixed(1),+c.position.z.toFixed(1)]));})()"""

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false; ghStart()')
    await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:[]})")
    await g.js("for(let i=0;i<200&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    await g.js("window.__toasts=[];const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)}")
    await g.js("GH.state.dayT=.85")
    # ctx.night la getter tren weather.night(); force night de vong catch (night()>0.55) chay
    await g.js("GH.weather.setNight(1)")
    await g.js("for(let i=0;i<120;i++)__step(1/60)")
    cps = _j.loads(await g.js(CPS))
    print('BRE_NIGHT', await g.js("GH.night"), 'cpCount', await g.js("GH.biahoi.cpCount"))
    print('BRE_CP', cps)
    # 1) TREN XE, say >= .5 -> bi bat (stats.caught)
    await g.js("GH.story.debug.start('ch1m1')")
    await g.js("for(let i=0;i<120;i++)__step(1/60)")
    print('BRE_VEH', await g.js("!!GH.player.state.vehicle"))
    await g.js("GH.biahoi.debug.setDrunk(1)")
    for i, (x, z) in enumerate(cps):
        await g.js(f"(()=>{{const v=GH.player.state.vehicle;if(v){{v.state.x={x};v.state.z={z};v.state.speed=0;v.state.vx=v.state.vz=0;}}GH.player.state.x={x};GH.player.state.z={z};for(let i=0;i<6;i++)__step(1/60);}})()")
        c = await g.js("GH.biahoi.stats().caught")
        if c:
            print('BRE_VEH_CATCH', i, c)
            break
    print('BRE_TOASTS_VEH', await g.js("JSON.stringify(window.__toasts.slice(-2))"))
    await g.js("(()=>{for(let i=0;i<3;i++)window.__render();return 1})()")
    await g.shot('c151_b_after_veh')
    # 2) BO HANH: doi 46 s sim cho catchCd het, chot bi bat da cool; chot khac cool=0
    await g.js("for(let i=0;i<2800;i++)__step(1/60)")
    await g.js("GH.biahoi.debug.setDrunk(1)")
    x, z = cps[4]  # chot thu 3 (khac chot bi bat o chot 1)
    await g.js(f"(()=>{{GH.player.state.x={x};GH.player.state.z={z};for(let i=0;i<6;i++)__step(1/60);}})()")
    w = await g.js("GH.biahoi.stats().waved")
    if w:
        print('BRE_FOOT_WAVE', w)
    print('BRE_FOOT_POS', await g.js("JSON.stringify([+GH.player.state.x.toFixed(1),+GH.player.state.z.toFixed(1),!!GH.player.state.vehicle,+GH.biahoi.drunk.toFixed(2)])"))
    print('BRE_TOASTS_FOOT', await g.js("JSON.stringify(window.__toasts.slice(-2))"))
    await g.js("(()=>{for(let i=0;i<3;i++)window.__render();return 1})()")
    await g.shot('c151_b_after_foot')
    print('BRE_DONE')