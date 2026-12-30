"""dinh_tac.py - mission 40: LAI=gioi chases and bumps him, LAI=pha stands still (he gets away); ANH=1 takes pictures."""
import os, sys, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import patched
async def run(g):
    ANH = os.environ.get('ANH') == '1'; BAD = 'true' if os.environ.get('LAI') == 'pha' else 'false'
    await patched(g, os.environ['GAME'])
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch8m39'],cardSeen:[1,2,3,4,5,6,7,8,9,10]});ghStart();
window.TO=[];for(const k of ['toast']){const t0=GH.hud[k];GH.hud[k]=function(a){TO.push(a);return t0.apply(this,arguments)}};GH.story.debug.start('ch8m40');void 0""")
    await g.js("""(()=>{const s=GH.player.state;for(let i=0;i<30&&s.onFoot;i++)PILOT.tapE();for(let i=0;i<200&&GH.story.debug.info().phase==='talk';i++){PILOT.uiTick();__step(1/60)}
const c=__cur().st;GH.player.teleport(c.sx,c.sz+30,Math.PI);void 0})()""")
    print('KQ start', await g.js("JSON.stringify([GH.player.state.onFoot,__cur().st.phase,__cur().st.net?1:0,Math.round(__cur().st.sx),Math.round(__cur().st.sz)])"))
    R = """(()=>{let k=0,mg=0;for(;k<%d;k++){const f=GH.story.debug.info(),c=__cur();if(!c)return 'het '+f.phase+' '+k;const s=c.st;if(%s)break;
if(f.phase==='talk'||f.phase==='post'){PILOT.relAll();PILOT.uiTick();__step(1/60);continue}
if(%s&&s.phase!=='duoi'&&s.phase!=='go'){}PILOT.policy.ch8_dinhtac(c,{bad:%s});__step(1/60);if(s.gap>mg)mg=s.gap}
const s=__cur().st;return JSON.stringify([s.phase,'hits',s.hits,'nails',s.nailHits,'runs',s.runs,'gap',Math.round(s.gap),'max',Math.round(mg),(k/60).toFixed(0)+'s',TO.slice(-2)])})()"""
    async def snap(n):
        await g.js("__render();__step(1/60);__render()"); await g.shot(n)
    if ANH:
        for n, e in (('1_tiem', "s.dGoal<17"), ('2_duoi', "s.phase==='duoi'&&s.nails.filter(n=>n.live).length>1&&s.gap<22"), ('3_gan', "s.phase==='duoi'&&s.gap<6"), ('4_nga', "s.phase==='nga'&&s.t>1"), ('5_bat', "s.phase==='nga'&&s.t>3.6"), ('6_lot', "s.mask&&!s.mask.visible")):
            print('KQ', n, await g.js(R % (5000, e, 'false', 'false'))); await snap(n)
        return
    for i in range(6 if BAD == 'false' else 2):
        r = await g.js(R % (2400, "s.phase==='go'&&s.runs>0" if BAD == 'true' else 'false', BAD, BAD)); print('KQ', r)
        if str(r).startswith('het'): break
    print('KQ cuoi', await g.js("JSON.stringify([GH.story.debug.info().phase,GH.story.debug.info().done.slice(-1),!!GH.freeCam])"))
