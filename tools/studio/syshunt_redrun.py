# sys hunt phase 2: why doesn't redlight.js step() count a red run that the
# CORE (34_police.js:442) clearly sees (heat rises)? Drive through one red at
# heatCap=3 and sample every few steps: distance to pole, learned cur state,
# directional lightsAt at the pole, speed, plus every toast. Find the condition
# that never passes (legal latch? t0 window? redAhead? lastRun cooldown?).
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = ("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")
HELP = """(()=>{
  // grap_tut fires a talk (state.paused) when done gains 'ch1m1' without this
  // flag — a paused game silences redlight.update, so the run would never count
  localStorage.setItem('hn_c46_gaptut','1');
  window.__S=(n)=>{for(let i=0;i<n;i++)__step(1/60)};
  window.__rl=GH.addons.find(a=>a&&a.id==='redlight');
  for(let k=0;k<10;k++){window.__S(30);const ph=GH.story.debug.info().phase;
    if(ph==='card'||ph==='intro')PILOT.tap('Enter');}
  // fake a done mission so story.js:2978 leaves heatCap alone; control mode
  GH.story.debug.load({introSeen:true,done:['ch1m1'],cardSeen:['ch1m1'],paid:[]});
  GH.police.heatCap=3;
  const v=GH.startVehicle,s=GH.player.state;
  if(v&&!s.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);window.__S(10);}
  for(let k=0;k<6&&GH.player.state.onFoot;k++){PILOT.mount();window.__S(30);}
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  return {mounted:!GH.player.state.onFoot, heatCap:GH.police.heatCap, poles:window.__rl.stats.poles};
})()"""

SETUP = """(()=>{
  const rl=window.__rl, R=GH.city.roads, p=GH.player.state;
  const poles=(GH.city.lightsPoles||[]).filter(q=>q&&!q.lampOnly&&isFinite(q.x)&&isFinite(q.z));
  const cands=[];
  for(const q of poles){
    const n=R.nearest(q.x,q.z);
    if(!n||!n.node)continue;
    const nd=n.node, ni=(nd.i!==undefined?nd.i:R.nodes.indexOf(nd));
    for(const e of R.edges){
      let o=-1; if(e.a===ni)o=e.b; else if(e.b===ni)o=e.a; else continue;
      const on=R.nodes[o]; if(!on)continue;
      const L=Math.hypot(on.x-nd.x,on.z-nd.z);
      if(L<18||L>70)continue;
      const ux=(on.x-nd.x)/L, uz=(on.z-nd.z)/L;
      cands.push({q, ax:nd.x+ux*22, az:nd.z+uz*22, hd:Math.atan2(-ux,-uz),
                  d2:(nd.x-p.x)**2+(nd.z-p.z)**2});
      break;
    }
  }
  if(!cands.length)return null;
  cands.sort((a,b)=>a.d2-b.d2);
  const c=cands[0];
  window.__pole=c.q; window.__apo={x:c.ax,z:c.az,hd:c.hd};
  GH.player.teleport(c.ax,c.az,c.hd);
  const v=GH.player.state.vehicle; if(v){v.state.vx=0;v.state.vz=0;v.state.speed=0}
  window.__S(12);
  let bi=-1,bdd=1e18;
  for(const i of rl.nearList()){const Ln=rl.light(i);const d=(Ln[0]-c.q.x)**2+(Ln[1]-c.q.z)**2;if(d<bdd){bdd=d;bi=i}}
  window.__pi=bi;
  return {pole:[c.q.x,c.q.z], pi:bi, tracked:bdd<25};
})()"""

# per-step sample: everything redlight step() reads
SAMPLE = """(()=>{
  const rl=window.__rl, p=GH.player.state, tr=GH.traffic;
  const i=window.__pi, L=rl.light(i);
  const v=p.vehicle?p.vehicle.state:null;
  const l=v?Math.hypot(v.vx,v.vz):0;
  const dirRed=l>0.01?tr.lightsAt(window.__pole.x,window.__pole.z,0.6,v.vx/l,v.vz/l):'nodir';
  const noDir=tr.lightsAt(window.__pole.x,window.__pole.z,0.6);
  // LOI 30 #25: scan measures from the junction centre now, so trace that too
  const pcx=window.__pole.cx===undefined?window.__pole.x:window.__pole.cx;
  const pcz=window.__pole.cz===undefined?window.__pole.z:window.__pole.cz;
  return {d:Math.hypot(p.x-pcx,p.z-pcz), sp:p.speed||0,
    cur:L?L[2]:-9, left:L?L[3]:-9, dirRed, noDir, heat:GH.police.heat,
    runs:rl.stats.runs, fines:rl.stats.fines, pend:rl.stats.pending, cn:rl.challenge.n,
    t:tr.time, tt:window.__rl.stats.poles};
})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def T(g, e):
    r = await g.js("(()=>{try{const r=(()=>%s)();return JSON.stringify(r===undefined?null:r)}"
                   "catch(err){return JSON.stringify({__err:String(err&&err.message||err)})}})()" % e)
    try:
        return json.loads(r) if r else None
    except Exception:
        return {'__raw': r}

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    h = await T(g, "(()=>({mounted:!GH.player.state.onFoot,hc:GH.police.heatCap}))()")
    ck('mounted, heatCap 3', h and h.get('mounted') and h.get('hc') == 3, h)
    ch = await T(g, "(()=>{const r=window.__rl.startChallenge();return [r,window.__rl.challenge.on]})()")
    su = await T(g, SETUP)
    ck('pole tracked', su and su.get('tracked'), su)

    # wait for red with >8 s left
    for _ in range(90):
        s = await T(g, SAMPLE)
        if s.get('cur') == 2 and s.get('left', -1) > 8:
            break
        await g.js("(()=>{PILOT.relAll();window.__S(30);return 1})()")
    print('at red start:', json.dumps(s), flush=True)
    await g.js("(()=>{PILOT.hold('ArrowUp',1);window.__toasts.length=0;return 1})()")
    trace = []
    for _ in range(40):
        await g.js("window.__S(6)")
        s = await T(g, SAMPLE)
        trace.append(s)
        if s.get('runs', 0) > 0:
            break
        if s.get('d', 0) > 60:
            break
    await g.js("PILOT.relAll()")
    toasts = await T(g, "window.__toasts.slice(0,10)")
    final = await T(g, "(()=>({runs:window.__rl.stats.runs,cn:window.__rl.challenge.n,heat:GH.police.heat,pend:window.__rl.stats.pending}))()")
    print('final:', json.dumps(final), 'toasts:', json.dumps(toasts), flush=True)
    # print the trace compactly
    for t in trace:
        print('  d=%6.2f sp=%5.1f cur=%d left=%5.1f dir=%s noDir=%s heat=%.2f runs=%d' %
              (t['d'], t['sp'], t['cur'], t['left'], t['dirRed'], t['noDir'], t['heat'], t['runs']), flush=True)
    ran = any(t['d'] < 8.5 and t['cur'] == 2 and t['sp'] > 4.2 for t in trace)
    ck('physically ran the red', ran)
    ck('runs counted at heatCap 3', final.get('runs', 0) > 0, final)
    npass = sum(1 for _, ok in R if ok)
    print('RESULT %d/%d passed' % (npass, len(R)), flush=True)