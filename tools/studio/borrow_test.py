import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};window.__chu=[];new MutationObserver(L=>{for(const m of L)for(const e of m.addedNodes)if(e.classList&&e.classList.contains('sh-toast'))setTimeout(()=>__chu.push(e.innerText.split('\\n')[0]),0)}).observe(document.body,{childList:true,subtree:true})"
KE="PILOT.hold('KeyE',1);for(let i=0;i<4;i++)__step(1/60);PILOT.hold('KeyE',0);for(let i=0;i<40;i++)__step(1/60);"
# E beside a parked scooter must hand over a bike that can drive off (on foot before, riding after)
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await g.js('GH.player.teleport(505,-200,0);for(let i=0;i<30;i++)__step(1/60)')
    for x,z in ((566,-300),(450,-345),(510,-181),(480,-260),(540,-420)):
        r=await g.js("""(()=>{const s=GH.player.state,V=()=>!!s.vehicle;if(V()){%s}const a=V();const dr=GH.addons.find(a=>a.id==='dressing');let hit=null;
        for(let r=0;r<40&&!hit;r+=1.5)for(let k=0;k<16&&!hit;k++){const X=%d+Math.cos(k*.3927)*r,Z=%d+Math.sin(k*.3927)*r;if(Math.hypot(X-s.x,Z-s.z)>32&&(dr.nearScooter(X,Z,1.6)||GH.crowd.nearScooter(X,Z,1.6)))hit=[X,Z]}
        if(!hit)return 'khong co xe do';s.x=hit[0];s.z=hit[1];for(let i=0;i<20;i++)__step(1/60);const b=V();%s;const c=V();const p=[s.x,s.z];PILOT.hold('ArrowUp',1);for(let i=0;i<90;i++)__step(1/60);PILOT.hold('ArrowUp',0);
        return JSON.stringify({truoc:a,dung:b,sauE:c,chay:Math.round(Math.hypot(s.x-p[0],s.z-p[1]))})})()"""%(KE,x,z,KE)); await asyncio.sleep(.1); print('E',x,z,r, await g.js("__chu.splice(0).join(' | ')"))
    print('tau', await g.js("(()=>{const s=GH.player.state;if(s.vehicle){%s}s.x=1150;s.z=-158.9;s.y=GH.city.groundY(1150,-158.9);s.health=100;let t=0;for(;t<60*50&&!s.dead;t++)__step(1/60);return JSON.stringify({chet:s.dead,giay:t/60|0})})()"%KE)); await asyncio.sleep(.2); print(await g.js("__chu.splice(0).join(' | ')"))
    print('tuong', await g.js("(()=>{const s=GH.player.state;for(let i=0;i<200;i++)__step(1/60);GH.player.teleport(505,-258,0);s.health=100;PILOT.hold('ArrowUp',1);PILOT.hold('ArrowLeft',1);for(let i=0;i<400;i++)__step(1/60);PILOT.hold('ArrowUp',0);PILOT.hold('ArrowLeft',0);return s.health})()")); await asyncio.sleep(.2); print(await g.js("__chu.splice(0).join(' | ')"))
