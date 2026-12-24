# The last 26 m to each delivery stop from six sides, on foot, following only the gold arrows (K=0..2 picks the stop)
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from follow_test import BOT
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(BOT)
    await g.js("(()=>{const st=n=>{for(let i=0;i<n;i++)__step(1/60)};st(60);PILOT.hold('KeyE',1);st(4);PILOT.hold('KeyE',0);st(40);window.NEW=()=>{GH.story.debug.start('ch1m1');for(let i=0;i<14;i++){PILOT.frames(.3);PILOT.tap('Enter');st(3)}}})()")
    k=int(os.environ['K'])
    for a in range(6):
        await g.js('NEW();void 0')
        for i in range(k): await g.js("(()=>{const p=GH.story.debug.state().stops[%d],s=GH.player.state;s.x=p.x;s.z=p.z;for(let i=0;i<60;i++){__step(1/60);if(i%%15===0)PILOT.frames(.25)}})()"%i)
        print('CUOI',k+1, await g.js("""(()=>{const p=GH.story.debug.state().stops[%d],s=GH.player.state,C=GH.city.colliders;let X,Z,ok=false;
          for(let d=0;d<12&&!ok;d++){const an=%f+d*.5,r=26+d;X=p.x+Math.sin(an)*r;Z=p.z+Math.cos(an)*r;ok=!C.query(X,Z,1).some(o=>X>o.minx-.5&&X<o.maxx+.5&&Z>o.minz-.5&&Z<o.maxz+.5&&o.maxy>.5)}
          window.__chu=window.__chu||(new MutationObserver(L=>{for(const m of L)for(const e of m.addedNodes)if(e.classList&&e.classList.contains('sh-toast'))setTimeout(()=>__chu.push(e.innerText.split('\\n')[0]),0)}).observe(document.body,{childList:true,subtree:true}),[]);__chu.length=0;s.x=X;s.z=Z;for(let i=0;i<20;i++)__step(1/60);PILOT.frames(.3);return JSON.stringify({tu:[X|0,Z|0],...BOT(p.x,p.z,true,60),ms:GH.story.debug.info().routeMs})})()"""%(k,a*1.05)))
        await asyncio.sleep(.1); print('  CHU', await g.js("__chu.filter(t=>/Giao ổ|HOÀN THÀNH|xong/i.test(t)).join(' | ')"))
