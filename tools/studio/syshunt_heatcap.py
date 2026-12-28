# sys hunt: fresh-save heatCap=0 silences ALL red-light feedback.
# A: fresh save -> step the sim so story.js:2978 clamps police.heatCap to 0.
#    addHeat clamped to 0. Start the red-light challenge, physically run one
#    red (wait for red at a pole, drive through >4 m/s inside 9 m).
#    Expect: rl.stats.runs stays 0 and challenge.n stays 0 (silent channel).
# B: control -> fake a done mission (so story doesn't re-clamp), heatCap=3,
#    run another red. Expect runs +1 and challenge.n +1.
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = ("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")
HELP = """(()=>{
  // grap_tut fires a talk (state.paused) when done gains 'ch1m1' without this
  // flag — a paused game silences redlight.update, so case B would never count
  localStorage.setItem('hn_c46_gaptut','1');
  window.__S=(n)=>{for(let i=0;i<n;i++)__step(1/60)};
  window.__rl=GH.addons.find(a=>a&&a.id==='redlight');
  // let the sim run so story.update applies its heatCap clamp; dismiss cards
  for(let k=0;k<10;k++){
    window.__S(30);
    const ph=GH.story.debug.info().phase;
    if(ph==='card'||ph==='intro')PILOT.tap('Enter');
  }
  // mount the start vehicle
  const v=GH.startVehicle,s=GH.player.state;
  if(v&&!s.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);window.__S(10);}
  for(let k=0;k<6&&GH.player.state.onFoot;k++){PILOT.mount();window.__S(30);}
  return {mounted:!GH.player.state.onFoot, poles:window.__rl?window.__rl.stats.poles:-1,
          phase:GH.story.debug.info().phase, done:GH.story.debug.info().done.length};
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

# pick a light pole that sits at a road node with a 18-70 m road edge; stand
# 22 m back along that edge, facing the pole (drivable approach, no walls)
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
      cands.push({q, nd, ax:nd.x+ux*22, az:nd.z+uz*22, hd:Math.atan2(-ux,-uz),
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
  return {pole:[c.q.x,c.q.z], pi:bi, tracked:bdd<25, cands:cands.length};
})()"""

STATE = """(()=>{
  const rl=window.__rl, p=GH.player.state;
  const L=window.__pi>=0?rl.light(window.__pi):null;
  // LOI 30 #25: redRunScan now measures from the junction centre (cx/cz)
  const pcx=window.__pole.cx===undefined?window.__pole.x:window.__pole.cx;
  const pcz=window.__pole.cz===undefined?window.__pole.z:window.__pole.cz;
  return {cur:L?L[2]:-1, left:L?L[3]:-1, sp:p.speed||0, onFoot:!!p.onFoot, dead:!!p.dead,
    d:Math.hypot(p.x-pcx,p.z-pcz),
    runs:rl.stats.runs, cn:rl.challenge.n, chOn:rl.challenge.on, heat:GH.police.heat};
})()"""

async def run_red(g):
    """wait for red at the tracked pole, then drive through it. Returns sample."""
    base = None
    for attempt in range(4):
        await g.js("(()=>{const p=GH.player.state;GH.player.teleport(window.__apo.x,window.__apo.z,window.__apo.hd);"
                   "const v=p.vehicle;if(v){v.state.vx=0;v.state.vz=0;v.state.speed=0}window.__S(12);PILOT.relAll();return 1})()")
        base = (await T(g, "window.__rl.stats.runs")) or 0
        got = False
        for _ in range(90):
            s = await T(g, STATE)
            if s.get('cur') == 2 and s.get('left', -1) > 8:
                got = True; break
            await g.js("(()=>{PILOT.relAll();window.__S(30);return 1})()")
        if not got:
            continue
        await g.js("(()=>{PILOT.hold('ArrowUp',1);return 1})()")   # KeyW is not mapped by any control
        proved = False
        prevD = 1e9
        stuck = 0
        for _ in range(30):
            await g.js("window.__S(12)")
            s = await T(g, STATE)
            if s.get('cur') == 2 and s.get('d', 99) < 8.5 and s.get('sp', 0) > 4.2:
                proved = True
            if s['runs'] > base:
                await g.js("PILOT.relAll()")
                return {'ok': True, 'proved': True, **s}
            if s.get('d', 0) > 60 or s.get('dead'):
                break
            if s.get('d', 0) > prevD - 0.25 and s.get('d', 0) > 10:
                stuck += 1
                if stuck >= 6: break          # wedged on something: retry
            else:
                stuck = 0
            prevD = s.get('d', 0)
        await g.js("PILOT.relAll()")
        s2 = await T(g, STATE)
        if proved:
            return {'ok': False, 'proved': True, 'attempts': attempt + 1, **s2}
    s2 = await T(g, STATE)
    return {'ok': False, 'proved': False, **s2}

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    m = await T(g, "(()=>({mounted:!GH.player.state.onFoot&&!!GH.player.state.vehicle,"
                   "phase:GH.story.debug.info().phase,done:GH.story.debug.info().done.length}))()")
    ck('mounted + story idle', m and m.get('mounted') and m.get('phase') == 'idle', m)
    hc0 = await T(g, "GH.police.heatCap")
    ck('fresh save: police.heatCap === 0 (story.js:2978 clamp active)', hc0 == 0, hc0)
    cl = await T(g, "(()=>{GH.police.addHeat(3,{witnessed:true});return [GH.police.heat,GH.police.stars]})()")
    ck('addHeat(3) clamped: heat 0, stars 0', cl == [0, 0], cl)
    poles = await T(g, "window.__rl.stats.poles")
    ck('redlight poles tracked', poles and poles > 0, poles)
    ch = await T(g, "(()=>{const r=window.__rl.startChallenge();return [r,window.__rl.challenge.on]})()")
    ck('challenge startable at heatCap 0', ch == [True, True], ch)
    su = await T(g, SETUP)
    ck('approach pole tracked', su and su.get('tracked'), su)

    # ---- A: run a red with heatCap 0 ----
    a = await run_red(g)
    ck('A: red physically run (inside<8.5m, red, >4.2 m/s observed)', a.get('proved'), a)
    ck('A BUG: runs counter stayed 0 (silent channel)', a.get('runs', -1) == 0, a)
    ck('A BUG: challenge progress stayed 0 (unwinnable challenge)', a.get('cn', -1) == 0, a)
    ck('A: heat stayed 0', a.get('heat', -1) == 0, a)

    # ---- B: control, heatCap 3 (fake a done mission so story.js:2978
    #      doesn't re-clamp heatCap back to 0 on the next update; also burn
    #      >10 s of sim time so the per-pole 10 s re-run cooldown expires) ----
    lc = await T(g, "(()=>{try{GH.story.debug.load({introSeen:true,done:['ch1m1'],cardSeen:['ch1m1'],paid:[]})}"
                    "catch(e){return 'LOAD_ERR '+e.message}"
                    "GH.police.heatCap=3;window.__S(800);return [GH.police.heatCap,GH.story.debug.info().done.length]})()")
    ck('B setup: heatCap 3 after fake done mission', lc == [3, 1], lc)
    b = await run_red(g)
    ck('B: control red run counted (runs +1)', b.get('runs', 0) > a.get('runs', 0), (a, b))
    ck('B: challenge progress +1', b.get('cn', 0) > a.get('cn', 0), (a, b))

    print('--- summary: A=%s B=%s' % (json.dumps(a), json.dumps(b)), flush=True)
    npass = sum(1 for _, ok in R if ok)
    print('RESULT %d/%d passed' % (npass, len(R)), flush=True)