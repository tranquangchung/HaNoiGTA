"""banh_mi.py: mission 1 seen from the player's camera: bread on the bike, the customer waiting, the hand-over."""
import os, sys, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import patched
async def run(g):
    await patched(g, os.environ['GAME'])
    print('KQ', await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});ghStart();GH.state.dayT=.15;GH.story.debug.start('ch1m1');
window.TO=[];const t0=GH.hud.toast;GH.hud.toast=function(a){TO.push(a);return t0.apply(this,arguments)};
for(let i=0;i<30&&GH.player.state.onFoot;i++)PILOT.tapE();for(let i=0;i<400&&GH.story.debug.info().phase==='talk';i++){PILOT.uiTick();__step(1/60)}
window.TOI=(n,d)=>{const s=__cur().st,q=s.stops[n],w=s.who[n]&&s.who[n].grp.position,r=GH.city.roads,e=r.nearest(q.x,q.z).edge,a=r.nodes[e.a],b=r.nodes[e.b],l=Math.hypot(b.x-a.x,b.z-a.z),ux=(b.x-a.x)/l,uz=(b.z-a.z)/l;const x=q.x-ux*d,z=q.z-uz*d;GH.player.teleport(x,z,Math.atan2(ux,uz));if(GH.player.camera){GH.player.camera.yaw=Math.atan2(ux,uz);GH.player.camera.snap=true}for(let i=0;i<40;i++)__step(1/60);__render();return JSON.stringify([s.i,[q.x|0,q.z|0],w&&[w.x|0,w.z|0],w&&+Math.hypot(w.x-q.x,w.z-q.z).toFixed(1)])};
JSON.stringify([GH.story.debug.info().phase,GH.player.state.onFoot])"""))
    for n in [int(x) for x in os.environ.get('KH','0,1,2').split(',')]:
        await g.js("while(__cur()&&__cur().st.i<%d){const c=__cur().st,q=c.stops[c.i];GH.player.teleport(q.x,q.z,0);for(let i=0;i<150;i++)__step(1/60)}1" % n)
        for d in (24, 12, 2):
            r = await g.js("__cur()?TOI(%d,%d):'het'" % (n, d)); print('KQ', n, d, r)
            if r != 'het': await g.shot('%d_%02d' % (n, 30 - d))
        for k in range(4):
            await g.js("for(let i=0;i<30;i++)__step(1/60);__render();1"); await g.shot('%d_z%d' % (n, k))
    print('KQ', await g.js("JSON.stringify([GH.story.debug.info().phase,TO.slice(-8)])"))
