"""xepdo_shot.py - ch8m40 ba gác đồng nát: stacking vật lý thật.
6 cảnh theo VIEC (món đầu, giữa, nghiêng, rơi, đủ 16, kết thúc) + DBG=1 vẽ khung va chạm
(st.dbg) để chứng minh hình == vật lý. In draw calls/triangles/khung hình trước-sau."""
import os, sys, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import patched

R = """(()=>{let k=0,f=null;for(;k<%d;k++){f=GH.story.debug.info();const c=__cur();if(!c)return 'het '+f.phase+' '+k;const s=c.st;
if(f.phase==='talk'||f.phase==='post'){PILOT.relAll();PILOT.uiTick();__step(1/60);continue}
if(%s)break;
PILOT.policy.ch8_dongnat(c,{bad:%s});__step(1/60)}
const c2=__cur(),s2=c2?c2.st:null,G=s2&&s2.G;
return JSON.stringify([(k/60).toFixed(0)+'s',f&&f.phase,G&&G.phase,G&&G.bodies.length,G&&G.bad,G&&+G.tilt.toFixed(3),s2&&s2.endT&&+s2.endT.toFixed(2),(window.TO||[]).slice(-2)])})()"""

PERF = """(()=>{const i=GH.renderer.info,t0=performance.now();for(let j=0;j<30;j++){__step(1/60);__render()}
const dt=(performance.now()-t0)/30;return JSON.stringify({calls:i.render.calls,tris:i.render.triangles,ms:+dt.toFixed(2)})})()"""

async def run(g):
    DBG = os.environ.get('DBG') == '1'
    await patched(g, os.environ['GAME'])
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch8m36','ch8m37','ch8m38','ch8m39'],cardSeen:[1,2,3,4,5,6,7,8,9,10]});ghStart();void 0""")
    await g.js("for(let i=0;i<30;i++)__step(1/60);__render();void 0")
    print('KQ baseline (city, chưa vào nhiệm vụ)', await g.js("JSON.stringify({calls:GH.renderer.info.render.calls,tris:GH.renderer.info.render.triangles})"))
    await g.js("""window.TO=[];const t0=GH.hud.toast;GH.hud.toast=function(a){window.TO.push(a);return t0.apply(this,arguments)};
GH.story.debug.start('ch8m40');void 0""")
    await g.js("""for(let i=0;i<900&&GH.story.debug.info().phase==='talk';i++){PILOT.relAll();PILOT.uiTick();__step(1/60)}
if(%s){const c=__cur();if(c)c.st.dbg=true}void 0""" % ('true' if DBG else 'false'))
    print('KQ start', await g.js("JSON.stringify([GH.story.debug.info().phase,!!__cur(),!!(__cur()&&__cur().st&&__cur().st.G),!!GH.freeCam&&GH.freeCam.xepdo||false])"))

    async def snap(n):
        await g.js("__render();__step(1/60);__render()")
        await g.shot(n)

    steps = [
        ('1_mon_dau', 3000, "s.G.bodies.length>=1&&s.G.spawnN>=2&&s.G.phase==='aim'"),
        ('2_giua',   9000, "s.G.bodies.length>=8"),
        ('5_du_16',  9000, "s.G.bodies.length>=16"),
    ]
    for nm, bud, cond in steps:
        r = await g.js(R % (bud, cond, 'true' if os.environ.get('BAD') == '1' else 'false'))
        print('KQ', nm, r)
        await snap(nm + ('_dbg' if DBG else ''))
    print('KQ perf trong nhiệm vụ (chồng 16 thùng)', await g.js(PERF))
    r = await g.js("""(()=>{let k=0;for(;k<1500;k++){const c=__cur();if(!c)break;const s=c.st;
if(s.endT>2.6)break;__step(1/60)}
const c2=__cur();return JSON.stringify([GH.story.debug.info().phase,c2&&c2.st&&+c2.st.endT.toFixed(2)])})()""")
    print('KQ 6_ket_thuc', r)
    await snap('6_ket_thuc' + ('_dbg' if DBG else ''))
    await g.js("""for(let i=0;i<600;i++){const f=GH.story.debug.info();if(f.phase!=='post'&&f.phase!=='talk')break;PILOT.relAll();PILOT.uiTick();__step(1/60)}void 0""")
    print('KQ cuoi', await g.js("JSON.stringify([GH.story.debug.info().phase,(GH.story.debug.info().done||[]).slice(-1),!!GH.freeCam])"))