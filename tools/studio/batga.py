"""batga.py - ch1m3 "Ga song chong": default plays it to win; LAI=pha whiffs once then wins;
LAI=bo gives up mid-chase then walks; ANH=1 takes the four pictures."""
import os, sys, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import patched
async def run(g):
    ANH = os.environ.get('ANH') == '1'; LAI = os.environ.get('LAI', '')
    BAD = 'true' if LAI == 'pha' else 'false'
    await patched(g, os.environ['GAME'])
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1','ch1m2']});ghStart();
GH.story.debug.start('ch1m3');void 0""")
    await g.js("""(()=>{for(let i=0;i<400&&GH.story.debug.info().phase==='talk';i++){PILOT.uiTick();__step(1/60)}
const s=__cur().st;GH.player.teleport(s.sx+3,s.sz+3,0);void 0})()""")
    print('KQ start', await g.js("JSON.stringify([GH.story.debug.info().phase,__cur().st.phase,__cur().st.chickens.length,__cur().st.net?1:0])"))
    R = """(()=>{let k=0,mf=0,last=null;for(;k<%d;k++){const f=GH.story.debug.info(),c=__cur();if(!c)break;const s=c.st;last=s;if(%s)break;
if(s.fallT>mf)mf=s.fallT;
if(f.phase==='talk'||f.phase==='post'){PILOT.relAll();PILOT.uiTick();__step(1/60);continue}
if(f.phase==='active'&&s.phase==='duoi')PILOT.policy.ch1_batga(c,{bad:%s});
__step(1/60)}
const D=GH.story.debug.info();return JSON.stringify(last?[last.phase,last.caught,last.falls,mf.toFixed(2),(k/60).toFixed(1)+'s',D.phase,D.done.indexOf('ch1m3')>=0]:['gone',D.phase])})()"""
    async def snap(n):
        await g.js("__render();__step(1/60);__render()"); await g.shot(n)
    if LAI == 'bo':                                          # give up mid-chase, then walk
        print('KQ chase', await g.js(R % (360, 'false', 'false')))
        print('KQ giveUp', await g.js("GH.story.giveUp();'ok'"))
        print('KQ talk', await g.js("""(()=>{for(let i=0;i<600&&GH.story.debug.info().phase==='talk';i++){PILOT.uiTick();__step(1/60)}
const f=GH.story.debug.info();return JSON.stringify([f.phase,f.done.indexOf('ch1m3')>=0])})()"""))
        p0 = await g.js("JSON.stringify([Math.round(GH.player.state.x),Math.round(GH.player.state.z)])")
        print('KQ walk', await g.js("""(()=>{const a=GH.player.state;const x0=a.x,z0=a.z;PILOT.hold('ArrowUp',true);
for(let i=0;i<300;i++)__step(1/60);PILOT.relAll();
return JSON.stringify([Math.round(Math.hypot(a.x-x0,a.z-z0)),GH.story.debug.info().phase,document.querySelectorAll('canvas').length])})()"""), 'tu', p0)
        print('KQ space', await g.js("PILOT.tap('Space');__step(5/60);'ok'"))
        return
    if ANH:
        SIDE = """(()=>{const s=__cur().st,ps=GH.player.state;let c=null,bd=1e9;
for(const k of s.chickens){if(k.caught)continue;const d=Math.hypot(k.x-ps.x,k.z-ps.z);if(d<bd){bd=d;c=k}}
const mx=(c.x+ps.x)/2,mz=(c.z+ps.z)/2;GH.freeCam={p:[mx+4,3,mz+4],l:[mx,0.8,mz]};return JSON.stringify([+bd.toFixed(1),+c.v.toFixed(1)])})()"""
        CHIC = """(()=>{const s=__cur().st,ps=GH.player.state;let c=null,bd=1e9;
for(const k of s.chickens){if(k.caught)continue;const d=Math.hypot(k.x-ps.x,k.z-ps.z);if(k.v>1.0&&d<bd){bd=d;c=k}}
if(!c)for(const k of s.chickens){if(k.caught)continue;const d=Math.hypot(k.x-ps.x,k.z-ps.z);if(d<bd){bd=d;c=k}}
const dx=ps.x-c.x,dz=ps.z-c.z,dl=Math.hypot(dx,dz)||1;
GH.freeCam={p:[c.x+dx/dl*1.9,1.15,c.z+dz/dl*1.9],l:[c.x,0.4,c.z]};return JSON.stringify([+bd.toFixed(1),+c.v.toFixed(1),c.stt])})()"""
        FRONT = """(()=>{const s=__cur().st,ps=GH.player.state;const h=ps.heading!=null?ps.heading:0;
const fx=Math.sin(h),fz=Math.cos(h),rx=Math.cos(h),rz=-Math.sin(h);
const g=s.grid;const free=(x,z)=>{if(!g)return true;const ix=Math.round(x-s.cx)+30,iz=Math.round(z-s.cz)+30;
return ix>=0&&iz>=0&&ix<g.n&&iz<g.n&&!g.blocked[iz*g.n+ix]};
const cand=[[2.4,1.5],[2.4,-1.5],[1.6,2.2],[-1.6,2.2],[3.0,0],[0,3.0],[2.0,0]];
let bx=ps.x+fx*2.4+rx*1.5,bz=ps.z+fz*2.4+rz*1.5;
for(const ab of cand){const x=ps.x+fx*ab[0]+rx*ab[1],z=ps.z+fz*ab[0]+rz*ab[1];if(free(x,z)){bx=x;bz=z;break}}
GH.freeCam={p:[bx,1.6,bz],l:[ps.x+fx*0.5,1.0,ps.z+fz*0.5]};return 'ok '+h.toFixed(2)+' '+bx.toFixed(1)+','+bz.toFixed(1)})()"""
        WHIFF = """(()=>{const s=__cur().st,ps=GH.player.state;let c=null,bd=1e9;
for(const k of s.chickens){if(k.caught||k.stt==='peck')continue;const d=Math.hypot(k.x-ps.x,k.z-ps.z);if(d<bd){bd=d;c=k}}
GH.player.teleport(c.x+2.2,c.z+2.2,Math.atan2(-2.2,-2.2));__step(2/60);
PILOT.tap('Space');__step(1/60);__step(1/60);
return JSON.stringify([s.falls,+s.fallT.toFixed(2),+Math.hypot(c.x-ps.x,c.z-ps.z).toFixed(1)])})()"""
        HIDE = "document.getElementById('st-panel').style.setProperty('display','none','important');'ok'"
        SHOW = "document.getElementById('st-panel').style.removeProperty('display');'ok'"
        for n, e, bad, cam in (
                ('1_ga_chay', "s.phase==='duoi'&&s.chickens.some(c=>!c.caught&&c.v>1.2)&&Math.min(...s.chickens.filter(c=>!c.caught).map(c=>Math.hypot(c.x-GH.player.state.x,c.z-GH.player.state.z)))<7", 'false', CHIC),
                ('2_nhao', None, 'false', SIDE),
                ('3_om_ga', "s.caught>=1&&s.caught<3", 'false', FRONT),
                ('4_ket', "s.phase==='dem'&&s.t2&&s.talking", 'false', None)):
            print('KQ', n, await g.js(WHIFF if e is None else R % (5400, e, bad)))
            if cam: print('cam', n, await g.js(cam))
            if n == '3_om_ga': print('held', await g.js("""(()=>{const s=__cur().st,ps=GH.player.state;
const c=s.chickens.find(k=>k.caught);const fx=Math.sin(ps.heading),fz=Math.cos(ps.heading);
return JSON.stringify([+c.g.position.x.toFixed(2),+c.g.position.y.toFixed(2),+c.g.position.z.toFixed(2),
+ps.x.toFixed(2),+ps.z.toFixed(2),+ps.heading.toFixed(2),+(c.g.position.x-ps.x-fx*0.55).toFixed(2),+(c.g.position.z-ps.z-fz*0.55).toFixed(2)])})()"""))
            if n == '3_om_ga': await g.js("for(let i=0;i<120;i++)__step(1/60)"); await g.js(cam)
            if n in ('1_ga_chay', '3_om_ga'): await g.js(HIDE)   # panel hides ground-level subjects
            # headless __step never runs story.frame(), so cues never expire here; hide for clean shots
            if n in ('3_om_ga', '4_ket'): await g.js("document.getElementById('st-cue').style.display='none';'ok'")
            await snap(n)
            if n in ('1_ga_chay', '3_om_ga'): await g.js(SHOW)
            if cam: await g.js("GH.freeCam=null;'ok'")
        print('KQ cuoi', await g.js("JSON.stringify([GH.story.debug.info().phase,GH.story.debug.info().done.slice(-1),!!GH.freeCam])"))
        return
    for i in range(3):
        r = await g.js(R % (3000, 'false', BAD)); print('KQ', r)
        if str(r).endswith('true]'): break
    print('KQ cuoi', await g.js("JSON.stringify([GH.story.debug.info().phase,GH.story.debug.info().done.indexOf('ch1m3')>=0,!!GH.freeCam])"))