# code62 VIEC #2 helper: why does the chapter card stay on screen after debug.load?
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
S = "(()=>{const c=document.getElementById('st-card');const s=getComputedStyle(c);return JSON.stringify({ph:GH.story.debug.info().phase,disp:s.display,op:s.opacity})})()"
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    print('after intro-skip', await g.js(S))
    await g.js("GH.story.debug.load({introSeen:true,done:['ch1m1']}); void 0")
    print('after load', await g.js(S))
    print('trace', await g.js("""(()=>{const out=[];let last='';
for(let i=0;i<400&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60);
const c=document.getElementById('st-card'),s=getComputedStyle(c),p=GH.story.debug.info().phase;
if(p!==last){const inf=GH.story.debug.info();let lt=null;try{lt=String(inf.lastTalk||'').slice(0,60)}catch(e){lt='?'}
out.push(i+':'+p+':'+s.display+':'+s.opacity+'|lt='+lt);last=p}}
return JSON.stringify(out)})()"""))
    print('after idle-wait', await g.js(S))
    await asyncio.sleep(1.0)
    print('after 1s real', await g.js(S))