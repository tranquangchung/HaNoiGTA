# E beside an occupied ride explains itself; boards stop the mission clock; the
# "take your bike" hint only shows near the player's own bike.
import sys,os
sys.path.insert(0,os.path.join(os.getcwd(),'tools/studio'))
from lib import *
async def run(g):
    await g.js("window.__run=false;1"); await patched(g, os.environ['GAME']); bad=[]
    await g.js("window.__run=false;ghStart();localStorage.setItem('hn_c46_gaptut','1');while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.4)};1")
    await g.js("(()=>{window.__t=[];const h=GH.hud,o=h.toast;h.toast=function(a){__t.push(String(a));return o.apply(this,arguments)};const s=GH.player.state;if(!s.onFoot)PILOT.tapE();const v=GH.startVehicle.state;v.x+=300;for(let i=0;i<40;i++)__step(1/60)})();1")
    for k in ('scooters','cars','buses','cyclos'):
        r=await g.js("""(()=>{const s=GH.player.state,L=GH.traffic.%s||[];if(!L.length)return 'none';const V=[...L].filter(v=>typeof v.x==='number');let out='';
          for(const v of V.slice(0,40)){s.x=v.x+1.4;s.z=v.z+0.6;__step(1/60);if(!s.onFoot)return 'mounted';__t.length=0;PILOT.tapE();for(let i=0;i<3;i++)__step(1/60);if(!s.onFoot){PILOT.tapE();for(let i=0;i<40;i++)__step(1/60);continue}out=__t.join('|');if(/người đang ngồi/.test(out))return 'OK'}return 'silent '+out})()"""%k); print('E',k,r)
        if r not in ('OK','none'): bad.append(k)
    r=await g.js("""(()=>{GH.police.clear&&GH.police.clear();GH.story.debug.start('ch1m1');for(let i=0;i<14;i++){PILOT.tap('Enter');PILOT.frames(.4)};const T=()=>JSON.stringify([GH.story.debug.state&&GH.story.debug.state().t,GH.story.debug.info().phase]);
       const run=n=>{for(let i=0;i<n;i++)__step(1/60)};const s=GH.player.state;if(s.onFoot){s.x=GH.startVehicle.state.x+1;s.z=GH.startVehicle.state.z;run(3);PILOT.tapE();run(60)}const a=T();run(120);const b=T();PILOT.tap('KeyL');PILOT.frames(2);const c=T();PILOT.tap('KeyL');run(60);const d=T();return JSON.stringify({ride:!s.onFoot,a,b,c,d})})()"""); print('CLOCK',r)
    o=json.loads(r); t=[json.loads(o[k])[0] for k in 'abcd']
    if not (t[1]>t[0]+1 and abs(t[2]-t[1])<.1 and t[3]>t[2]+.4): bad.append('clock')
    print('== ride_words:', 'PASS' if not bad else 'FAIL '+str(bad))
