"""Real frame loop check: vehicles must stay upright and face their heading at 30/60/144 Hz.

mission.py advances the sim through step() and never runs frame(), so render
interpolation is only exercised here. MODES of failure caught: writing a mesh
quaternion re-derives its Euler angles, flipping x/z by pi past 90 degrees of
yaw (LOI #34); and meshes extrapolated backwards from a negative interpolation
alpha -- the vehicle mesh drifts >10 m from its physics state for ~1 s.

PAX=1 adds the LOI #56 / GOPY C check: ch4m19's three passengers must stay
parented to the bike at their seat anchors through the same frame loop. Each
run is preceded by SPINARM() -- the mission spawns the player already mounted,
and a run can end legitimately mid-flight (the W+A circle can reach the family
destination, the timer or the police can act during the run), so ARM restarts,
re-mounts and re-seats before every run. A passenger leaving the seat during a
run only happens through the designed alight() paths (arrival, death, bust,
offMax, vehicle lost) -- tools/studio/pax.py tests each exit deterministically;
spin.py fails only on ejection signatures (seated but unparented or drifted
off the anchor) and logs the reason of every legitimate exit (arrival flag,
deaths/bust deltas) in plog.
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
        let worst=1, off=0, n=0, chasers=0, badN=0, run=0, badRun=0, maxD=0, paxN=0, paxBad=0, paxMaxD=0, paxRide=0, paxExit=0; const log=[], plog=[];
        const d0=(GH.state&&GH.state.deaths)||0;
        look=()=>{ n++;
          const v=!s.onFoot&&s.vehicle, gs=[GH.player.group];
          if(v&&v.group){ gs.push(v.group); up.set(0,0,1).applyQuaternion(v.group.quaternion);
            const h=v.state.heading; const e=1-Math.abs(up.x*Math.sin(h)+up.z*Math.cos(h)); off=Math.max(off,e); if(e>.2){ badN++; run++; badRun=Math.max(badRun,run); if(log.length<4) log.push([n,h.toFixed(2),v.group.rotation.y.toFixed(2),v.state.x.toFixed(1)+','+v.state.z.toFixed(1),v.group.position.x.toFixed(1)+','+v.group.position.z.toFixed(1)].join(' ')); } else run=0;
            const dd=Math.hypot(v.group.position.x-v.state.x,v.group.position.z-v.state.z); if(dd>maxD)maxD=dd; }
          if(window.__PAXON){const ride=!s.onFoot&&!!s.vehicle;const act=!!window.__cur();
            if(ride&&act)paxRide++;
            const bc=(GH.police&&GH.police.bustedCount)||0, dd=(GH.state&&GH.state.deaths)||0;
            for(const p of window.__pax()){paxN++;
              if(p.st==='seat')p._seenExit=0;
              if(ride&&act){
                if(p.st==='seat'){ if(!p.body||p.grp.parent!==p.body||!p._sl){paxBad++;
                    if(plog.length<8)plog.push([n,p.name||('s'+p.slot),p.st,p.body?1:0,p.grp.parent===p.body?1:0]);
                    continue;}
                  const pd=Math.hypot(p.grp.position.x-p._sl.x,p.grp.position.y-p._sl.y,p.grp.position.z-p._sl.z); if(pd>paxMaxD)paxMaxD=pd; }
                else if(!p._seenExit){p._seenExit=1;paxExit++;   // left the seat only via the designed alight() paths
                  const cu=window.__cur();
                  if(plog.length<8)plog.push([n,p.name||('s'+p.slot),p.st,(cu&&cu.st&&cu.st.fin)?1:0,dd-d0,bc-(p.bust0||0),+(p.offT||0).toFixed(1)]);} }
              else if(!ride&&act&&p.st==='seat'&&!p._seenExit){p._seenExit=1;paxExit++;
                if(plog.length<8)plog.push([n,p.name||('s'+p.slot),p.st,-1,dd-d0,bc-(p.bust0||0),+(p.offT||0).toFixed(1)]);}}}
          for(const c of (GH.police&&GH.police._chasers)||[]) if(c.group){ gs.push(c.group); chasers++; }
          for(const o of gs){ up.set(0,1,0).applyQuaternion(o.quaternion); worst=Math.min(worst,up.y); } };
        GH.police.setHeat(3);
        const key=(t,c)=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c.slice(-1).toLowerCase(),bubbles:true}));
        key('keydown','ArrowUp'); key('keydown','ArrowLeft');
        for(let i=0;i<hz*secs;i++){ now+=1000/hz; __frame(now); }
        key('keyup','ArrowUp'); key('keyup','ArrowLeft');
        out.push({hz,frames:n,riding:!s.onFoot,chasers,minUp:+worst.toFixed(3),headingErr:+off.toFixed(3),badN,badRun,maxD:+maxD.toFixed(2),paxN,paxBad,paxMaxD:+paxMaxD.toFixed(3),paxRide,paxExit,log,plog,phase:GH.story.debug.info().phase,paxSt:window.__pax().map(p=>p.st)});
      } window.SPIN_T=now; GH.renderer.render=real; return JSON.stringify(out[0])}""")
    paxon = bool(os.environ.get('PAX'))
    if paxon:
        # LOI #56 / GOPY C: passengers must stay clamped to the bike through the
        # real frame loop (render-interpolation path), not just __step. ch4m19
        # carries 3 (slots 0/1/2). While riding: every pax parented to the body
        # at its seat anchor (<0.15 m). After a crash dismount: nobody left seated.
        await g.js("GH.story.debug.start('ch4m19')")
        await g.js("""window.SPINPAX=()=>{const P=window.__pax();if(!P.length)return JSON.stringify({err:'nopax'});
          const s=GH.player.state,v=s.vehicle,x=P[0].grp.position.x,z=P[0].grp.position.z,y=P[0].grp.position.y;
          if(v){v.state.x=x;v.state.z=z;v.state.speed=0;v.state.vx=0;v.state.vz=0;if(v.group)v.group.position.set(x,y,z);}
          s.x=x;s.z=z;if(s.onFoot)s.y=y;
          let now=window.SPIN_T||performance.now()+1000;
          const realR=GH.renderer.render.bind(GH.renderer); GH.renderer.render=()=>{};
          const realP=GH.post&&GH.post.render?GH.post.render.bind(GH.post):null; if(GH.post)GH.post.render=()=>{};
          const key=(t,c)=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c.slice(-1).toLowerCase(),bubbles:true}));
          const seats=()=>window.__pax().every(p=>p.st==='seat');
          const riding=()=>!s.onFoot&&!!s.vehicle;
          // The taxi mission spawns the player ALREADY on the scooter -- a blind
          // KeyE would hit the dismount edge (30_player.js) instead of mounting.
          // Only press when on foot, after clearing any stale enter edge
          // (prevEnter swallows the first press otherwise).
          if(!riding()){ key('keyup','KeyE'); for(let i=0;i<5;i++){now+=1000/60;__frame(now);}
            for(let t=0;t<8&&!riding();t++){ key('keydown','KeyE'); for(let i=0;i<12;i++){now+=1000/60;__frame(now);} key('keyup','KeyE'); for(let i=0;i<12;i++){now+=1000/60;__frame(now);} } }
          let boarded=false; for(let i=0;i<900;i++){now+=1000/60;__frame(now);if(seats()){boarded=true;break;}}
          GH.renderer.render=realR; if(GH.post&&realP)GH.post.render=realP;
          window.SPIN_T=now; return JSON.stringify({mounted:riding(),boarded,count:P.length});}""")
        sp = json.loads(await g.js("SPINPAX()"))
        print('PAX setup', sp, flush=True)
        if not (sp.get('mounted') and sp.get('boarded')):
            print('FAIL spin pax setup'); return
        await g.js("window.__PAXON=true")
        # A bust/timer/crash during a run can end the mission, which legitimately
        # walks the pax off (GOPY C exit paths). Re-arm before every run: restart
        # the mission if dead, re-mount, re-seat, so each run re-tests the contract.
        await g.js("""window.SPINARM=()=>{const realR=GH.renderer.render.bind(GH.renderer);GH.renderer.render=()=>{};
          const realP=GH.post&&GH.post.render?GH.post.render.bind(GH.post):null; if(GH.post)GH.post.render=()=>{};
          let now=window.SPIN_T||performance.now()+1000;
          const key=(t,c)=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c.slice(-1).toLowerCase(),bubbles:true}));
          const seats=()=>window.__pax().every(p=>p.st==='seat');
          const riding=()=>!GH.player.state.onFoot&&!!GH.player.state.vehicle;
          let s=GH.player.state;
          const st0={cur:!!window.__cur(),riding:riding(),seats:seats(),count:window.__pax().length};
          let ok=st0.cur&&st0.riding&&st0.seats&&st0.count>0;
          for(let a=0;a<2&&!ok;a++){
            if(!window.__cur()||a===1) GH.story.debug.start('ch4m19');
            s=GH.player.state;
            const P=window.__pax(); if(!P.length) break;
            const x=P[0].grp.position.x,z=P[0].grp.position.z,y=P[0].grp.position.y;
            const v=s.vehicle; if(v){v.state.x=x;v.state.z=z;v.state.speed=0;v.state.vx=0;v.state.vz=0;if(v.group)v.group.position.set(x,y,z);}
            s.x=x;s.z=z;if(s.onFoot)s.y=y;
            if(!riding()){ key('keyup','KeyE'); for(let i=0;i<5;i++){now+=1000/60;__frame(now);}
              for(let t=0;t<8&&!riding();t++){ key('keydown','KeyE'); for(let i=0;i<12;i++){now+=1000/60;__frame(now);} key('keyup','KeyE'); for(let i=0;i<12;i++){now+=1000/60;__frame(now);} } }
            for(let i=0;i<900;i++){now+=1000/60;__frame(now);if(seats())break;}
            ok=!!window.__cur()&&riding()&&seats();
          }
          window.SPIN_T=now;
          GH.renderer.render=realR; if(GH.post&&realP)GH.post.render=realP;
          return JSON.stringify({ok,st0,phase:GH.story.debug.info().phase});}""")
    r = []
    for hz in [int(x) for x in os.environ.get("HZ", "30,60,144").split(",")]:
        for k in range(5):
            if paxon:
                ar = json.loads(await g.js("SPINARM()"))
                if not ar.get('ok'):
                    print('FAIL spin arm', hz, k, ar, flush=True); return
            r.append(json.loads(await g.js("SPIN(%d,2)" % hz)))
            print(r[-1], flush=True)
    bad = [x for x in r if x['minUp'] < .6 or x['headingErr'] > .2 or x['maxD'] > 10 or not x['frames']
           or (paxon and (x['paxBad'] or x['paxMaxD'] > 0.15 or x['paxN'] < 3 or x['paxRide'] < 1))]
    if paxon and sum(x['paxRide'] for x in r) < sum(x['frames'] for x in r) * 0.5:
        bad.append({'coverage': sum(x['paxRide'] for x in r), 'frames': sum(x['frames'] for x in r)})
    print('FAIL spin' if bad else 'PASS spin')
