"""ra_tu.py: finish the story, watch the ending with real keys, land where mission 1 starts."""
import sys,os,base64,asyncio,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP); P=os.environ.get('P') or os.environ['OUT']
    await g.js("window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};window.__st=n=>{for(let i=0;i<n;i++)__step(1/60)};1")
    async def shot(n): 
        await g.js('__render();1'); await g.shot('rt_'+n)
    ids=await g.js("JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id)))")
    print('KQ dau', await g.js("(()=>{const s=GH.player.state;GH.player.teleport(1200,-160,0);GH.police.setHeat(2);window.__m0=s.money;GH.story.debug.load({introSeen:true,done:%s});for(let i=0;i<60*20&&!(GH.storyEnding&&GH.storyEnding.active);i++){__step(1/60);if(i%%30===0&&GH.story.debug.info().phase!=='idle')PILOT.tap('Enter')}return JSON.stringify([GH.storyEnding.active,GH.story.debug.info().phase])})()"%ids))
    seen=[]
    for i in range(60):
        d=json.loads(await g.js("JSON.stringify([GH.storyEnding.active,GH.storyEnding.debug.info().stage||''])"))
        if not d[0]: break
        if d[1] not in seen: seen.append(d[1]); await shot(d[1])
        await g.js("PILOT.tap('Enter');1"); await asyncio.sleep(.05)
    print('KQ canh', seen)
    print('KQ sau', await g.js("(()=>{const s=GH.player.state;__st(60);__render();const f=window.__HN_STORY__.CHAPTERS[0].missions[0].giver.spot,g=GH.story.debug.resolveSpot(f),v=GH.startVehicle.state;return JSON.stringify({cachNV1:Math.round(Math.hypot(s.x-g.x,s.z-g.z)),xe:Math.round(Math.hypot(s.x-v.x,s.z-v.z)),gio:+(GH.state.dayT*24+6).toFixed(1),sao:GH.police.stars,dung:!!GH.state.paused,tien:s.money-__m0,bo:s.onFoot,toado:[Math.round(s.x),Math.round(s.z)]})})()"))
    await asyncio.sleep(1); await g.js("__st(30);__render();1"); await shot('choi')
    print('KQ di duoc', await g.js("(()=>{const s=GH.player.state,x=s.x,z=s.z;PILOT.hold('ArrowUp',1);__st(120);PILOT.hold('ArrowUp',0);return Math.hypot(s.x-x,s.z-z).toFixed(1)})()"))
