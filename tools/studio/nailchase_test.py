# Nail-chase fairness + flat-tyre edge cases (VIEC item 6/8).
#   N1  hit radius hugs the drawn strip: 1.6 m away = miss (old 1.7 m hit),
#       0.9 m away = flat  →  a side gap exists to dodge through.
#   N2  summoned scatterer: ramming from the SIDE busts him and never flats.
#   N3  flat taken while a story mission runs (storyOn true) is still
#       repairable at a stall (was: crawl forever, unrepaired).
#   N4  no-money deadlock (debt ledger law): with 0₫ the stall still patches,
#       the shortfall goes on the fuel.js debt ledger (+30.000₫); money never
#       goes negative, player not stuck.
# Run: OUT=/tmp/qa/nc SIZE=1280,660 timeout 90 python3 -u tools/studio/play.py tools/studio/nailchase_test.py
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # patched, snap

R = []
T0 = time.time()

def ck(name, ok, extra=''):
    ok = bool(ok)
    R.append((name, ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:220] if extra else '')
          + ' [t+%ds]' % (time.time() - T0), flush=True)

async def J(g, js, tag):
    raw = await g.js(js)
    if raw is None or (isinstance(raw, str) and raw.startswith('JSERR')):
        print(tag, 'JSERR', str(raw)[:300], flush=True); return None
    if isinstance(raw, str) and raw and raw[0] in '{[':
        try: return json.loads(raw)
        except Exception: pass
    return raw

PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

# kerb point 2.4 m from a stall towards the nearest road centreline
KERB = """(function(sx,sz){
  const R=GH.city.roads;let bd=1e9,bp=null;
  for(const e of R.edges){const A=R.nodes[e.a],B=R.nodes[e.b];if(!A||!B)continue;
    const dx=B.x-A.x,dz=B.z-A.z,L2=dx*dx+dz*dz||1;
    let t=((sx-A.x)*dx+(sz-A.z)*dz)/L2;t=Math.max(0,Math.min(1,t));
    const px=A.x+dx*t,pz=A.z+dz*t,d=Math.hypot(px-sx,pz-sz);
    if(d<bd){bd=d;bp=[px,pz];}}
  if(!bp)return null;
  let ux=bp[0]-sx,uz=bp[1]-sz;const L=Math.hypot(ux,uz)||1;
  return [sx+ux/L*2.4, sz+uz/L*2.4];})(%f,%f)"""

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.send('Emulation.setDeviceMetricsOverride', width=1280, height=660,
                 deviceScaleFactor=1, mobile=False)
    await g.js(PRE)
    st0 = await J(g, 'JSON.stringify(GH.nails.stalls[0])', 'S0')
    ck('N0 stalls + debug hook', bool(st0) and await J(g, '!!(GH.nails.debug&&GH.nails.debug.flat)', 'H') is True)
    if not st0: sys.exit(1)

    # mount the player's scooter (hud57 G-pattern: teleport beside it, PILOT.mount())
    kb = await J(g, KERB % (st0['x'], st0['z']), 'KB')
    await g.js("""(()=>{const v=GH.startVehicle;if(v&&!GH.player.state.vehicle&&!GH.player.state.dead){
      GH.player.teleport(v.state.x+1.2,v.state.z,0);for(let i=0;i<10;i++)__step(1/60);}})()""")
    mounted = False
    for _ in range(8):
        mounted = await J(g, '!!(GH.player.state.vehicle&&!GH.player.state.onFoot)', 'GM')
        if mounted: break
        await g.js('PILOT.mount();1')
        await g.js('for(let i=0;i<60;i++)__step(1/60);1')
    m = {'ok': 1} if mounted else {'err': 'no vehicle'}
    if mounted:
        await g.js('GH.player.state.money=Math.max(GH.player.state.money,200000);1')
    ck('N0b scooter mounted', mounted, m)
    if not mounted: sys.exit(1)

    # story.js placeNearGiver() (story.js:2693) teleports the bike ~120 m to the
    # mission giver whenever placePending fires on an idle tick — it landed
    # MID-measurement in earlier runs. Settle it first; re-mount if it dropped us.
    await g.js('for(let i=0;i<20;i++)__step(1/60);1')
    mounted = await J(g, '!!(GH.player.state.vehicle&&!GH.player.state.onFoot)', 'GM2')
    if not mounted:
        await g.js("""(()=>{const v=GH.startVehicle;if(v){
          GH.player.teleport(v.state.x+1.2,v.state.z,0);}})()""")
        for _ in range(4):
            mounted = await J(g, '!!(GH.player.state.vehicle&&!GH.player.state.onFoot)', 'GM3')
            if mounted: break
            await g.js('PILOT.mount();1')
            await g.js('for(let i=0;i<60;i++)__step(1/60);1')

    # ---- N1: hit radius vs drawn strip ----
    r = await J(g, """(()=>{const ps=GH.player.state;const d=GH.nails.debug;
      d.clear();d.flat(false);
      const pre=GH.nails.flat;
      const vs=ps.vehicle.state;vs.vx=0;vs.vz=0;if('speed' in vs)vs.speed=0;
      // pick a drop direction with 2.6 m clear space (unseeded world: a pole
      // or stall there could shove the bike into the strip and fake a hit)
      let ux=1,uz=0;const C=GH.city.colliders;
      for(let a=0;a<8;a++){const th=a*Math.PI/4;
        const tx=ps.x+Math.cos(th)*2.6,tz=ps.z+Math.sin(th)*2.6;
        let cl=true;for(const o of C.query(tx,tz,0.3))if(!o.soft)cl=false;
        if(cl){ux=Math.cos(th);uz=Math.sin(th);break;}}
      const x0=ps.x,z0=ps.z;
      const x=x0+ux*1.6,z=z0+uz*1.6;
      // TEMP DIAG: catch whatever teleports the bike 120 m mid-test
      const tp=GH.player.teleport;let why=null;
      GH.player.teleport=function(a,b,c){why=(new Error('tp')).stack;return tp.call(this,a,b,c);};
      d.drop(x,z,0);for(let i=0;i<3;i++)__step(1/60);
      GH.player.teleport=tp;
      const far=GH.nails.flat;const x1=ps.x,z1=ps.z;
      const mv=+Math.hypot(x1-x0,z1-z0).toFixed(2);
      d.drop(ps.x+ux*0.9,ps.z+uz*0.9,0);for(let i=0;i<3;i++)__step(1/60);
      const near=GH.nails.flat;
      d.clear();d.flat(false);
      return {far,near,mv,pre,x0:+x0.toFixed(1),z0:+z0.toFixed(1),
        x1:+x1.toFixed(1),z1:+z1.toFixed(1),onFoot:ps.onFoot,veh:!!ps.vehicle,
        job:!!GH.nails.job,phase:GH.story.debug.info().phase,
        why:why?why.split('\\n').filter(s=>s.indexOf('.js')>=0).slice(0,3).join(' ; '):null};})()""", 'N1')
    ck('N1a 1.6 m away = no flat (dodge gap)', r and r.get('far') is False, r)
    ck('N1b 0.9 m away = flat (radius on the strip)', r and r.get('near') is True, r)

    # ---- N2: side ram busts, no flat ----
    b0 = await J(g, 'GH.nails.busts', 'B0')
    s = await J(g, 'GH.nails.debug.summon()||GH.nails.job?1:0', 'SUM')
    j = await J(g, 'JSON.stringify(GH.nails.job)', 'J')
    ck('N2a scatterer summoned', bool(j), j)
    if j:
        r = await J(g, """(()=>{const ps=GH.player.state;const d=GH.nails.debug;
          d.clear();d.flat(false);
          const j0=GH.nails.job;
          // stand 2.0 m to the SIDE of him, then home in at speed
          GH.player.teleport(j0.x+2.0,j0.z,0);
          for(let i=0;i<90;i++){
            const j=GH.nails.job;if(!j)break;
            const vs=ps.vehicle.state;
            let dx=j.x-ps.x,dz=j.z-ps.z;const L=Math.hypot(dx,dz)||1;
            vs.vx=dx/L*7;vs.vz=dz/L*7;
            __step(1/60);
          }
          return {job:GH.nails.job,flat:GH.nails.flat,busts:GH.nails.busts};})()""", 'N2')
        ck('N2b side ram busts the scatterer', r and r.get('job') is None and r.get('busts') == (b0 or 0) + 1, r)
        ck('N2c side pass never flats', r and r.get('flat') is False, r)

    # ---- N3: flat during a story mission stays repairable ----
    r = await J(g, """(()=>{const ps=GH.player.state;const d=GH.nails.debug;
      const st=GH.nails.stalls[0];
      // storyOn() reads ctx.story.isActive() — force it true (deterministic
      // stand-in for a running mission; update() must not skip repairStep)
      const real=GH.story.isActive;GH.story.isActive=()=>true;
      d.clear();ps.money=100000;
      d.flat(true);
      const rp=(function(sx,sz){const R=GH.city.roads;let bd=1e9,bp=null;
        for(const e of R.edges){const A=R.nodes[e.a],B=R.nodes[e.b];if(!A||!B)continue;
          const dx=B.x-A.x,dz=B.z-A.z,L2=dx*dx+dz*dz||1;
          let t=((sx-A.x)*dx+(sz-A.z)*dz)/L2;t=Math.max(0,Math.min(1,t));
          const px=A.x+dx*t,pz=A.z+dz*t,dd=Math.hypot(px-sx,pz-sz);
          if(dd<bd){bd=dd;bp=[px,pz];}}
        if(!bp)return null;
        let ux=bp[0]-sx,uz=bp[1]-sz;const L=Math.hypot(ux,uz)||1;
        return [sx+ux/L*2.4,sz+uz/L*2.4];})(st.x,st.z);
      if(!rp){GH.story.isActive=real;return {err:'no road'};}
      GH.player.teleport(rp[0],rp[1],0);
      const vs=ps.vehicle.state;vs.vx=0;vs.vz=0;vs.speed=0;
      const m0=ps.money;
      for(let i=0;i<200;i++)__step(1/60);
      const out={flat:GH.nails.flat,dMoney:ps.money-m0,active:GH.story.isActive()};
      GH.story.isActive=real;
      return out;})()""", 'N3')
    ck('N3a story active during repair', r and r.get('active') is True, r)
    ck('N3b flat repaired mid-story', r and r.get('flat') is False, r)
    ck('N3c -30.000₫ charged', r and r.get('dMoney') == -30000, r and r.get('dMoney'))

    # ---- N4: no-money deadlock unstuck (debt ledger law: shortfall -> debt) ----
    r = await J(g, """(()=>{const ps=GH.player.state;const d=GH.nails.debug;
      const st=GH.nails.stalls[0];
      const rp=(function(sx,sz){const R=GH.city.roads;let bd=1e9,bp=null;
        for(const e of R.edges){const A=R.nodes[e.a],B=R.nodes[e.b];if(!A||!B)continue;
          const dx=B.x-A.x,dz=B.z-A.z,L2=dx*dx+dz*dz||1;
          let t=((sx-A.x)*dx+(sz-A.z)*dz)/L2;t=Math.max(0,Math.min(1,t));
          const px=A.x+dx*t,pz=A.z+dz*t,dd=Math.hypot(px-sx,pz-sz);
          if(dd<bd){bd=dd;bp=[px,pz];}}
        if(!bp)return null;
        let ux=bp[0]-sx,uz=bp[1]-sz;const L=Math.hypot(ux,uz)||1;
        return [sx+ux/L*2.4,sz+uz/L*2.4];})(st.x,st.z);
      if(!rp)return {err:'no road'};
      d.clear();ps.money=0;
      const F=(GH.addons||[]).find(a=>a&&a.id==='fuel');
      if(F)F.addDebt(-F.debt);           // start from a clean ledger
      const debt0=F?F.debt:0;
      d.flat(true);
      GH.player.teleport(rp[0],rp[1],0);
      const vs=ps.vehicle.state;vs.vx=0;vs.vz=0;vs.speed=0;
      let minMoney=0;
      for(let i=0;i<800;i++){__step(1/60);if(ps.money<minMoney)minMoney=ps.money;}
      return {flat:GH.nails.flat,money:ps.money,minMoney,
              dDebt:F?(F.debt-debt0):-1};})()""", 'N4')
    ck('N4a broke player unstuck (patch completes)', r and r.get('flat') is False, r)
    ck('N4b money never negative', r and r.get('minMoney', 0) >= 0 and r.get('money') == 0, r)
    ck('N4c shortfall charged to debt ledger (+30.000₫)', r and r.get('dDebt') == 30000, r)

    nfail = sum(1 for _, ok in R if not ok)
    print('== nailchase: %d/%d PASS (%.1fs)' % (len(R) - nfail, len(R), time.time() - T0), flush=True)
    if nfail: sys.exit(1)