# LOI_CHU_GAME_30 #21/#25: a red run counts ONLY when the player's own vehicle
# crosses the stop line into the junction while its light is red, above 8 km/h,
# not reversing, going straight through (12 scenarios, one synchronous block so
# the light phases stay frozen; NPC vehicles are never counted).
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

JS = """(()=>{
  const rl=GH.addons.find(a=>a.id==='redlight');
  if(!rl) return JSON.stringify({err:'no redlight addon'});
  const st=GH.player.state, tr=GH.traffic;
  const saveOld=localStorage.getItem('hanoi36_redlight');
  const hcOld=GH.police.heatCap; GH.police.heatCap=99;   // count runs, not warnings
  const x0=st.x,z0=st.z,of0=st.onFoot,veh0=st.vehicle;
  const res=[];
  const ck=(name,exp,got)=>res.push({name,exp,got,ok:Number(exp)===Number(got)});
  const H=Math.PI/2;                                     // heading for +x travel

  // poles grouped by the light facing direction (1,0)
  function scan(){
    const out={red:[],green:[],amber:[]},n=rl.stats.poles||0;
    for(let i=0;i<n;i++){const q=rl.light(i);if(!q)break;
      const s=tr.lightsAt(q[0],q[1],0.6,1,0);
      if(s==='red')out.red.push(i);else if(s==='green')out.green.push(i);else if(s==='amber')out.amber.push(i);}
    return out;
  }
  let sc=scan();
  for(let k=0;k<80&&(!sc.red.length||!sc.green.length||!sc.amber.length);k++){
    tr.setTime(tr.time+0.5);tr.update(0.001);sc=scan();
  }
  if(!sc.red.length||!sc.green.length)
    return JSON.stringify({err:'no poles in state',r:sc.red.length,g:sc.green.length,a:sc.amber.length});

  // park far away and burn 12 s of addon time so the 10 s per-pole cooldown lapses
  function cool(){const q=rl.light(0);st.x=q[0]+600;st.z=q[1]+600;rl.update(4);rl.update(4);rl.update(4);}

  // drive the player along +x toward the JUNCTION CENTRE of pole i (dist m away)
  // and report the runs delta. LOI 30 #25: the count is measured from the centre
  // (light()[5],[6]), not the corner pole, so the simulated path must aim there.
  function drive(i,speed,o){
    o=o||{};const q=rl.light(i),start=o.start||40,qx=q[5],qz=q[6];
    st.x=qx-start;st.z=qz;st.dead=false;st.onFoot=false;st.speed=speed;
    const rev=!!o.reverse;
    let vx=(rev?-1:1)*speed,vz=0;
    let hd=rev?-H:H;
    st.vehicle={state:{vx,vz,heading:hd}};
    const prev=rl.stats.runs,hs=0.05;
    let turned=false,backed=false;
    for(let s=0;s<900;s++){
      st.x+=vx*hs;st.z+=vz*hs;
      rl.update(hs);
      const d=Math.hypot(qx-st.x,qz-st.z);
      if(o.turn&&!turned&&d<o.turn){turned=true;vx=0;vz=speed;
        st.vehicle.state.vx=vx;st.vehicle.state.vz=vz;st.vehicle.state.heading=Math.atan2(vx,vz);}
      if(o.back&&!backed&&d<10){backed=true;vx=-speed;st.vehicle.state.vx=vx;}
      if(d<2.2)break;
      if(backed&&d>20)break;
    }
    return rl.stats.runs-prev;
  }
  // stand still at the line (dist m from the junction centre) for sec, report the runs delta
  function wait(i,dist,sec,npc){
    const q=rl.light(i);
    st.x=q[5]-dist;st.z=q[6];st.dead=false;st.onFoot=false;st.speed=0;
    st.vehicle={state:{vx:0,vz:0,heading:H}};
    const prev=rl.stats.runs;
    for(let k=0;k<sec/0.05;k++){if(npc)tr.update(0.05);rl.update(0.05);}
    return rl.stats.runs-prev;
  }

  const R=sc.red[0],G=sc.green[0],A=sc.amber[0];
  // S1 straight through on red at 15 m/s -> counts
  ck('S1 cross red 15m/s = 1',1,drive(R,15));cool();
  // S2 red but only 2 m/s (7.2 km/h) -> no
  ck('S2 cross red 7km/h = 0',0,drive(R,2,{start:22}));cool();
  // S3 red at 3 m/s (10.8 km/h) -> counts
  ck('S3 cross red 10.8km/h = 1',1,drive(R,3));cool();
  // S4 waiting AT the line on red -> no
  ck('S4 wait at red line = 0',0,wait(R,13.5,2));cool();
  // S5 already inside the junction while red -> no (never crosses the stop
  // line). Use a red pole no earlier scenario came near (fresh prevD).
  {const qR=rl.light(R);let F=-1;
   const used=[R,G].concat(A!=null?[A]:[]);
   for(const i of sc.red){if(used.indexOf(i)>=0)continue;const q=rl.light(i);
     if(Math.hypot(q[0]-qR[0],q[1]-qR[1])>250){F=i;break}}
   if(F<0)F=sc.red[sc.red.length-1];
   ck('S5 inside junction at red = 0',0,drive(F,15,{start:5}));}
  cool();
  // S6 rolling backwards through the junction -> no
  ck('S6 reverse through red = 0',0,drive(R,12,{reverse:true}));cool();
  // S7 crosses the line straight, turns mid-junction -> no
  ck('S7 turn mid-junction = 0',0,drive(R,15,{turn:8}));cool();
  // S8 green -> no
  ck('S8 cross green = 0',0,drive(G,15));cool();
  // S9 amber -> no
  ck('S9 cross amber = 0',0,A!=null?drive(A,15):0);cool();
  // S10 on foot through the junction -> no
  {const q=rl.light(R);st.x=q[0]-14;st.z=q[1];st.dead=false;st.onFoot=true;st.vehicle=null;st.speed=0;
   const prev=rl.stats.runs;
   for(let k=0;k<400;k++){st.x+=1.2*0.05;rl.update(0.05);if(q[0]-st.x>2.5)break;}
   ck('S10 walk through red = 0',0,rl.stats.runs-prev);}
  cool();
  // S11 NPC traffic runs reds beside a waiting player -> player not counted
  ck('S11 NPC red run beside = 0',0,wait(G,13.5,3,true));cool();
  // S12 crosses the line then backs out (no count) and crosses again later (counts)
  {const a=drive(R,15,{back:true});const b=drive(R,15,{start:26});
   res.push({name:'S12 back out = 0, re-cross = 1',exp:'0+1',got:a+'+'+b,ok:a===0&&b===1});}

  // restore the world
  st.x=x0;st.z=z0;st.onFoot=of0;st.vehicle=veh0;GH.police.heatCap=hcOld;
  if(saveOld==null)localStorage.removeItem('hanoi36_redlight');
  else localStorage.setItem('hanoi36_redlight',saveOld);
  return JSON.stringify(res);
})()"""

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r = await g.js(JS)
    print('I30 REDRUN', str(r)[:400])
    import json as J
    try:
        d = J.loads(r)
    except Exception as e:
        print('PARSE FAIL', e, r); sys.exit(1)
    if isinstance(d, dict) and d.get('err'):
        print('FAIL setup:', d); sys.exit(1)
    nf = 0
    for s in d:
        print(('OK   ' if s['ok'] else 'FAIL ') + s['name'] + '  exp=%s got=%s' % (s['exp'], s['got']))
        if not s['ok']: nf += 1
    print('== i30_redrun: %d/%d PASS' % (len(d) - nf, len(d)))
    await g.shot('i30_redrun')
    if nf: sys.exit(1)