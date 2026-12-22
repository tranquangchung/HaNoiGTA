"""Real frame loop check: vehicles must stay upright and face their heading at 30/60/144 Hz.

mission.py advances the sim through step() and never runs frame(), so render
interpolation is only exercised here. MODES of failure caught: writing a mesh
quaternion re-derives its Euler angles, flipping x/z by pi past 90 degrees of
yaw (LOI #34); and meshes extrapolated backwards from a negative interpolation
alpha -- the vehicle mesh drifts >10 m from its physics state for ~1 s.
"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false; ghStart(); while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("""window.SPIN=(hz,secs)=>{
      const V=GH.camera.position.constructor, up=new V(), out=[]; let now=window.SPIN_T||performance.now()+1000;
      const real=GH.renderer.render.bind(GH.renderer); let look=null;
      GH.renderer.render=()=>{look&&look()}; if(GH.post){ GH.post.enabled=false; GH.post.render=()=>{look&&look()}; }
      const s=GH.player.state;
      {
        let worst=1, off=0, n=0, chasers=0, badN=0, run=0, badRun=0, maxD=0; const log=[];
        look=()=>{ n++;
          const v=!s.onFoot&&s.vehicle, gs=[GH.player.group];
          if(v&&v.group){ gs.push(v.group); up.set(0,0,1).applyQuaternion(v.group.quaternion);
            const h=v.state.heading; const e=1-Math.abs(up.x*Math.sin(h)+up.z*Math.cos(h)); off=Math.max(off,e); if(e>.2){ badN++; run++; badRun=Math.max(badRun,run); if(log.length<4) log.push([n,h.toFixed(2),v.group.rotation.y.toFixed(2),v.state.x.toFixed(1)+','+v.state.z.toFixed(1),v.group.position.x.toFixed(1)+','+v.group.position.z.toFixed(1)].join(' ')); } else run=0;
            const dd=Math.hypot(v.group.position.x-v.state.x,v.group.position.z-v.state.z); if(dd>maxD)maxD=dd; }
          for(const c of (GH.police&&GH.police._chasers)||[]) if(c.group){ gs.push(c.group); chasers++; }
          for(const o of gs){ up.set(0,1,0).applyQuaternion(o.quaternion); worst=Math.min(worst,up.y); } };
        GH.police.setHeat(3);
        const key=(t,c)=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c.slice(-1).toLowerCase(),bubbles:true}));
        key('keydown','KeyW'); key('keydown','KeyA');
        for(let i=0;i<hz*secs;i++){ now+=1000/hz; __frame(now); }
        key('keyup','KeyW'); key('keyup','KeyA');
        out.push({hz,frames:n,riding:!s.onFoot,chasers,minUp:+worst.toFixed(3),headingErr:+off.toFixed(3),badN,badRun,maxD:+maxD.toFixed(2),log});
      } window.SPIN_T=now; GH.renderer.render=real; return JSON.stringify(out[0])}""")
    r = []
    for hz in [int(x) for x in os.environ.get("HZ", "30,60,144").split(",")]:
        for k in range(5):
            r.append(json.loads(await g.js("SPIN(%d,2)" % hz)))
            print(r[-1], flush=True)
    bad = [x for x in r if x['minUp'] < .6 or x['headingErr'] > .2 or x['maxD'] > 10 or not x['frames']]
    print('FAIL spin' if bad else 'PASS spin')
