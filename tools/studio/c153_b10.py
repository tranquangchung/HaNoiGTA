# code153 bug10 evidence (38_race.js): a story mission starting mid free race
# must stop the race. Flow: unlock (ch7m31) -> mount -> R at the line -> race ->
# shot b10_race -> story.debug.start('ch1m1') -> race.update edge (38_race.js:534-541)
# cancels + toast -> shot b10_stop.
import sys,os,asyncio,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
TAG=os.environ.get('TAG','b10_after')

async def run(g):
    await patched(g, os.environ['GAME']); await g.js("1")
    r = await g.js("""(()=>{window.__run=false;ghStart();
      while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}
      for(let k=0;k<8;k++){PILOT.tap('Enter');PILOT.frames(.5)}
      window.__tt=[];const h=GH.hud,t0=h.toast;
      h.toast=function(vi,en,c){window.__tt.push({vi:String(vi),en:String(en||'')});return t0.apply(this,arguments)};
      const ok=GH.story.debug.complete('ch7m31');
      for(let i=0;i<60;i++)__step(1/60);
      // clear any full-screen card (phay post / story card) so R reaches main.js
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
      return JSON.stringify({ok,un:GH.race.state.unlocked,near:GH.race.state.nearLine,
        on:!!(GH.player.state.vehicle&&!GH.player.state.onFoot),line:{x:Math.round(ln.x),z:Math.round(ln.z)}})})()""")
    print('B10boot',r)
    r = await g.js("""(()=>{window.__tt.length=0;PILOT.tap('KeyR');
      for(let i=0;i<30;i++)__step(1/60);
      const ph1=GH.race.state.phase;
      for(let i=0;i<240;i++)__step(1/60);          // count 3-2-1 -> race
      window.__one();window.__one();
      return JSON.stringify({ph1,ph:GH.race.state.phase,tt:window.__tt.slice()})})()""")
    print('B10race',r)
    await g.shot(TAG+'_race')
    r = await g.js("""(()=>{const ok=GH.story.debug.start('ch1m1');
      window.__tt.length=0;
      for(let i=0;i<90;i++)__step(1/60);
      window.__one();window.__one();
      const s=GH.story.debug.info();
      return JSON.stringify({ok,storyPhase:s.phase,race:GH.race.state.phase,tt:window.__tt.slice()})})()""")
    print('B10stop',r)
    await asyncio.sleep(0.3)
    await g.shot(TAG+'_stop')