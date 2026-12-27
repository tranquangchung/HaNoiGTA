# Before the first job is done nobody gets stars, fines or an arrest; after it the police are back
import sys,os,asyncio,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
RUN="""(()=>{const s=GH.player.state;let h=0;const m=s.money;for(let i=0;i<60*70;i++){if(i%600===0){GH.player.teleport(506,-120,3.14)}PILOT.hold('ArrowUp',1);if(i%30===0)GH.police.addHeat(.4,{ped:1});__step(1/60);s.health=100;h=Math.max(h,GH.police.heat)}PILOT.hold('ArrowUp',0);return JSON.stringify({sao:+h.toFixed(2),bat:GH.police.bustedCount,tien:s.money-m,cap:GH.police.heatCap})})()"""
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js("for(let i=0;i<60;i++)__step(1/60)")
    a=json.loads(await g.js(RUN)); print('MOI', a)
    await g.js("GH.story.debug.start('ch1m1');for(let i=0;i<20;i++){PILOT.frames(.3);PILOT.tap('Enter');__step(1/60)}")
    b=json.loads(await g.js(RUN)); print('NV1', b)
    await g.js("GH.story.debug.load({introSeen:true,done:['ch1m1']});for(let i=0;i<60;i++)__step(1/60)")
    await g.js("GH.police.heatCap=Math.max(3,GH.police.heatCap)")
    c=json.loads(await g.js(RUN)); print('SAU', c)
    ok=a['sao']==0 and a['bat']==0 and b['sao']==0 and b['bat']==0 and c['sao']>=1
    print('== newcomer:', 'PASS' if ok else 'FAIL')
