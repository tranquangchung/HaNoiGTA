# code153 probe: freerace f25 replica — after arming quit (R once), watch 4 s
# of race.update with no further input; log phase + story.isActive + toasts so
# we can see WHICH path drops phase to idle (bug153 edge 38_race.js:534-541 or other).
import sys,os,asyncio,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
TAG=os.environ.get('TAG','pa')

async def run(g):
    await patched(g, os.environ['GAME']); await g.js("1")
    r = await g.js("""(()=>{window.__run=false;ghStart();
      while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}
      for(let k=0;k<8;k++){PILOT.tap('Enter');PILOT.frames(.5)}
      window.__tt=[];const h=GH.hud,t0=h.toast;
      h.toast=function(vi,en,c){window.__tt.push(String(vi));return t0.apply(this,arguments)};
      GH.story.debug.complete('ch7m31');
      for(let i=0;i<60;i++)__step(1/60);
      for(let i=0;i<12;i++){
        const s=GH.story.debug.info();
        const busy=(s.phase==='card'||s.phase==='talk'||s.phase==='post')||(GH.phay&&GH.phay.busy&&GH.phay.busy());
        if(!busy)break;PILOT.tap('Enter');for(let k=0;k<10;k++)__step(1/60);PILOT.frames(.25)}
      const v=GH.startVehicle;
      if(v&&!GH.player.state.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);
        for(let i=0;i<10;i++)__step(1/60)}
      for(let k=0;k<8&&!(GH.player.state.vehicle&&!GH.player.state.onFoot);k++){
        PILOT.mount();for(let i=0;i<60;i++)__step(1/60)}
      const ln=GH.race.state.line;
      GH.player.teleport(ln.x,ln.z-5,0);
      for(let i=0;i<20;i++)__step(1/60);
      return JSON.stringify({on:!!(GH.player.state.vehicle&&!GH.player.state.onFoot),
        near:GH.race.state.nearLine})})()""")
    print('PAboot',r)
    r = await g.js("""(()=>{window.__tt.length=0;PILOT.tap('KeyR');
      for(let i=0;i<30;i++)__step(1/60);
      const start=GH.race.state.phase;
      PILOT.tap('KeyR');
      for(let i=0;i<5;i++)__step(1/60);
      const arm=GH.race.state.phase,armTt=window.__tt.slice();
      const log=[];
      for(let k=0;k<8;k++){
        for(let i=0;i<30;i++)__step(1/60);
        let sa='err';try{sa=!!GH.story.isActive()}catch(e){}
        log.push({t:+((k+1)*0.5).toFixed(1),ph:GH.race.state.phase,story:sa,
          hp:Math.round(GH.player.state.hp||0),tt:window.__tt.slice(-1)});
        window.__tt.length=0;}
      return JSON.stringify({start,arm,armTt,log})})()""")
    print('PAwatch',r)