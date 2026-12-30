# go to each folk game on foot, press B, play a little, take the player's own view
import sys,os,base64,asyncio; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
async def run(g):
    w=os.environ['W']; await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    print('KQ', w, await g.js("""(()=>{window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};window.__st=n=>{for(let i=0;i<n;i++)__step(1/60)};const P=GH.player,A=GH.addons.find(a=>a&&a.id==='%s'),D=A&&A.debug||{};P.state.money=1e6;GH.state.dayT=%s;let s=(typeof A.spot==='function'?A.spot():A.spot)||(typeof D.spot==='function'?D.spot():D.spot)||A.stall;if(%s)s={x:%s,z:%s};if(!P.state.onFoot){PILOT.tap('KeyE');__st(60)}window.__sp=s;if(s)P.teleport(s.x,s.z+3);__st(120);return JSON.stringify([s&&[Math.round(s.x),Math.round(s.z)],P.state.onFoot,Object.keys(A).join()])})()"""%(w,os.environ.get('DAY','.4'),'1' if os.environ.get('X') else '0',os.environ.get('X','0'),os.environ.get('Z','0'))))
    for _ in range(6):
        await asyncio.sleep(.6); await g.js("__st(12);__render();1")
    t0=await g.js("document.body.innerText.slice(0,1500)")
    async def shot(n):
        d=await g.js("(()=>{__render();return GH.renderer.domElement.toDataURL('image/jpeg',.9)})()")
        open(f"{os.environ['P']}/tdg_{w}_{n}.jpg",'wb').write(base64.b64decode(str(d).split('base64,')[1].strip('"')))
    await shot(0); await g.js("PILOT.tap('KeyB');__st(90);__render();1"); await asyncio.sleep(1)
    act=await g.js("(()=>{const A=GH.addons.find(a=>a&&a.id==='%s');return JSON.stringify([A.active,A.phase,A.debug&&A.debug.active&&(typeof A.debug.active==='function'?A.debug.active():A.debug.active),(document.body.innerText.match(/[^\\n]*(cầu|diều|Lò cò|lò cò|dzô|Dzô|điểm)[^\\n]*/g)||[]).slice(0,5)])})()"%w)
    for i in range(5): await g.js("PILOT.tap('Space');__st(24);__render();1"); await asyncio.sleep(.2)
    await shot(1); print('KQ2', w, act); await g.js("PILOT.tap('Escape');__st(30);1"); print('KQ3', w, await g.js("JSON.stringify([GH.player.state.dead,GH.player.state.onFoot,GH.player.state.money])"))
