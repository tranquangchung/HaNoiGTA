import os,sys
sys.path.insert(0,'tools/studio')
from lib import patched
async def run(g):
    await patched(g, os.environ['GAME'])
    print('KQ', await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id)).slice(0,14),cardSeen:[1,2,3]});ghStart();GH.player.state.money=100000;GH.state.dayT=.4;GH.story.debug.start('ch3m15');
for(let i=0;i<30&&GH.player.state.onFoot;i++)PILOT.tapE();for(let i=0;i<300&&!__cur();i++){PILOT.uiTick();__step(1/60)}
for(let i=0;i<500&&__cur().st.phase==='pickup';i++){PILOT.uiTick();if(i%90===0){const q=__cur().st.pick;GH.player.teleport(q.x+2.5,q.z+1.5,0)}__step(1/60)}
const c=__cur().st;JSON.stringify([c.phase,c.wps.map(w=>[w.x|0,w.z|0]),c.kemAt,(c.carts||[]).map(q=>[q.x|0,q.z|0])])"""))
    for n in (0,1):
        for d in (22,9,3):
            print('KQ', n, d, await g.js("""(()=>{const c=__cur().st,w=c.wps[c.kemAt[%d]],lk=GH.city.layout?0:0,q=(c.carts||[])[%d]||w,p=c.wps[Math.max(0,c.kemAt[%d]-1)];let ux=w.x-p.x,uz=w.z-p.z,l=Math.hypot(ux,uz)||1;ux/=l;uz/=l;const h=Math.atan2(ux,uz);const b=q.stand||w;GH.player.teleport(b.x-ux*%d,b.z-uz*%d,h);GH.player.camera.yaw=h;GH.player.camera.snap=true;
for(let i=0;i<45;i++)__step(1/60);__render();const a=[c.i,c.kem,GH.player.state.money,document.body.innerText.includes('mua kem')];if(%d<5){dispatchEvent(new KeyboardEvent('keydown',{code:'KeyB',key:'b',bubbles:true}));dispatchEvent(new KeyboardEvent('keyup',{code:'KeyB',key:'b',bubbles:true}));for(let i=0;i<20;i++)__step(1/60);__render();a.push('sau B',c.kem,GH.player.state.money)}return JSON.stringify(a)})()""" % (n,n,n,d,d,d)))
            await g.shot('k%d_%02d' % (n, 30-d))
