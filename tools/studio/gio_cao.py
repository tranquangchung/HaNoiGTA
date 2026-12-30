"""gio_cao.py: mission 11: how many vehicles are really around, what the player sees, and can it still be won."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import patched
async def run(g):
    await patched(g, os.environ['GAME'])
    N="(r=>{const s=GH.player.state,t=GH.traffic;return [...t.scooters,...t.cars,...t.buses].filter(v=>Math.hypot(v.x-s.x,v.z-s.z)<r).length})"
    print('KQ', await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1','ch1m2','ch1m3','ch1m4','ch1m5','ch2m6','ch2m7','ch2m8','ch2m9','ch2m10'],cardSeen:[1,2,3]});ghStart();GH.state.dayT=.09;
window.IM=0;GH.story.debug.start('ch3m11');for(let i=0;i<30&&GH.player.state.onFoot;i++)PILOT.tapE();for(let i=0;i<300&&!__cur();i++){PILOT.uiTick();__step(1/60)}
for(let i=0;i<400&&__cur().st.phase==='pickup';i++){PILOT.uiTick();if(i%60===0){const q=__cur().st.pick;GH.player.teleport(q.x+2.5,q.z+1.5,0)}__step(1/60)}
const c=__cur().st;JSON.stringify([c.phase,c.start,c.dest,!!c.dong,c.dong&&c.dong.count()])"""))
    if os.environ.get('ANH') == '1':
        for k, f in enumerate((0.15, 0.4, 0.65, 0.9)):
            print('KQ', k, await g.js("""(()=>{const c=__cur().st,a=c.start,b=c.dest,R=GH.city.roads,x=a.x+(b.x-a.x)*%f,z=a.z+(b.z-a.z)*%f,r=R.nearest(x,z),A=R.nodes[r.edge.a],B=R.nodes[r.edge.b],h0=Math.atan2(B.x-A.x,B.z-A.z),h=Math.cos(h0-Math.atan2(b.x-a.x,b.z-a.z))<0?h0+Math.PI:h0;
const px=A.x+(B.x-A.x)*r.t-Math.cos(h)*2.2,pz=A.z+(B.z-A.z)*r.t+Math.sin(h)*2.2;GH.player.teleport(px,pz,h);GH.player.camera.yaw=h;GH.player.camera.snap=true;for(let i=0;i<150;i++)__step(1/60);__render();return JSON.stringify([%s(40),%s(100),GH.player.state.x|0,GH.player.state.z|0])})()""" % (f, f, N, N)))
            await g.shot('r%d' % k)
        return
    if os.environ.get('LAI'):
        print('KQ lai', await g.js('''(()=>{const c=__cur().st;GH.player.teleport(c.dest.x-120,c.dest.z+2,Math.PI/2);for(let i=0;i<20;i++)__step(1/60);const L=[];for(let k=0;k<4;k++){GH.state.impact={t:1e6+k,speed:3,x:0,z:0,kind:'vehicle',fault:'player'};__step(1/60);L.push([c.quet,GH.story.debug.info().phase]);c.mt+=3;for(let i=0;i<3;i++)__step(1/60)}
for(let i=0;i<300&&GH.story.debug.info().phase==='talk';i++){PILOT.uiTick();__step(1/60)}for(let i=0;i<30;i++)__step(1/60);const s=GH.player.state;return JSON.stringify([L,GH.story.debug.info().phase,c.quet,+c.mt.toFixed(1),[s.x|0,s.z|0],s.onFoot,c.h&&c.h.st])})()'''))
        return
    for k in range(9):
        r = await g.js("""(()=>{const t0=performance.now();let n=0;for(;n<1500&&__cur()&&performance.now()-t0<9000;n++){(PILOT.policy.ch3_rush||PILOT.policy._)(__cur(),{bad:%s});if(GH.story.debug.info().phase==='talk'){PILOT.uiTick();window.TK=(window.TK||0)+1}__step(1/60)}const c=__cur();return JSON.stringify([n,+((performance.now()-t0)/n).toFixed(1)+'ms',c?[c.st.mt|0,c.st.hudD|0,c.st.quet||0,(window.TK||0),%s(60),GH.player.state.health|0]:GH.story.debug.info().phase])})()""" % ('true' if os.environ.get('PHA') else 'false', N))
        print('KQ', r, flush=True)
        if 'post' in r or 'idle' in r: break
    print('KQ xong', await g.js("GH.player.state.money"), await g.js("GH.story.debug.info().done.includes('ch3m11')"))
