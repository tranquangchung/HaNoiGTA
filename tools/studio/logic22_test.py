# code22 logic round: world-vs-real-life fixes (VIEC "lỗi logic").
#   L1 night crowd thinning: 00:00 streets hold far fewer peds than noon.
#   L2 flat tyre belongs to the bike: punctured scooter A caps at FLAT_V,
#      but a freshly mounted scooter B is NOT capped and isFlat() is false.
#   L3 HUD day/night word follows real darkness (dusk 18:28 and pre-dawn
#      05:45 say ĐÊM, noon says NGÀY).
#   L4 coords "Vừa đâm ở" no longer fires on death (speed zeroes on death).
#   L5 spike strip trips a player on FOOT (was: strips only worked on cars).
# Run: OUT=/tmp/qa/l22 SIZE=1280,660 timeout 90 python3 -u tools/studio/play.py tools/studio/logic22_test.py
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

MOUNT = """(()=>{const v=GH.startVehicle;if(!v)return 'no startVehicle';
  GH.player.teleport(v.state.x+1.2,v.state.z,0);
  for(let i=0;i<30;i++)__step(1/60);
  if(!GH.player.state.vehicle)GH.player.attachVehicle(v);
  for(let i=0;i<5;i++)__step(1/60);
  return (GH.player.state.vehicle&&!GH.player.state.onFoot)?'ok':'fail';})()"""

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.send('Emulation.setDeviceMetricsOverride', width=1280, height=660,
                 deviceScaleFactor=1, mobile=False)
    await g.js(PRE)

    # ---- L1: crowd thins at midnight ----
    r = await J(g, """(()=>{const S=GH.state,W=GH.crowd.walkers;
      const cnt=()=>{let n=0;for(const w of W)if(w.cx!==undefined)n++;return n;};
      S.dayT=0.25;for(let i=0;i<6;i++)__step(1/60);const day=cnt();
      S.dayT=0.75;for(let i=0;i<6;i++)__step(1/60);const night=cnt();
      S.dayT=0.25;for(let i=0;i<3;i++)__step(1/60);
      return {day,night};})()""", 'L1')
    ck('L1a crowd exists at noon', r and r.get('day', 0) >= 20, r)
    ck('L1b midnight crowd < 60% of noon (thinned)', r and r.get('night', 99) < 0.6 * r.get('day', 1), r)

    # ---- L2: flat tyre follows the bike, not the rider ----
    m = await J(g, MOUNT, 'M')
    ck('L2a mounted start scooter', m == 'ok', m)
    if m != 'ok':
        nfail = sum(1 for _, ok in R if not ok)
        print('== logic22: %d/%d PASS (%.1fs)' % (len(R) - nfail, len(R), time.time() - T0), flush=True)
        sys.exit(1)
    r = await J(g, """(()=>{const ps=GH.player.state,d=GH.nails.debug,A=ps.vehicle;
      const NA=(GH.addons||[]).find(a=>a&&a.id==='nails');
      d.clear();d.flat(true);
      const bound=GH.nails.flat&&NA.isFlat();
      A.state.vx=15;A.state.vz=0;
      for(let i=0;i<4;i++)__step(1/60);
      const capped=+A.state.speed.toFixed(2);
      const B=GH.vehicleTypes.scooter({x:ps.x+1.2,z:ps.z,heading:A.state.heading});
      GH.player.detachVehicle();
      GH.player.attachVehicle(B);
      for(let i=0;i<4;i++)__step(1/60);
      B.state.vx=15;B.state.vz=0;
      for(let i=0;i<4;i++)__step(1/60);
      const free=+B.state.speed.toFixed(2);
      const isFlatB=NA.isFlat();
      d.flat(false);
      return {bound,capped,free,isFlatB};})()""", 'L2')
    ck('L2b flat binds + caps bike A (<=6.5 m/s)', r and r.get('bound') is True and r.get('capped', 99) <= 6.5, r)
    ck('L2c bike B not capped (>6.5 m/s), isFlat false', r and r.get('free', 0) > 6.5 and r.get('isFlatB') is False, r)

    # ---- L4: coords bump detector ignores death (run while still mounted) ----
    r = await J(g, """(()=>{const ps=GH.player.state;
      const C=(GH.addons||[]).find(a=>a&&a.id==='coords');
      if(!C)return {err:'no coords addon'};
      const vs=ps.vehicle.state;
      vs.vx=0;vs.vz=0;for(let i=0;i<1300;i++)C.update(1/60); // expire any old bump
      vs.vx=8;vs.vz=0;C.update(1/60);
      ps.dead=true;vs.vx=0;vs.vz=0;C.update(1/60);
      const bumpDead=C.bump;
      ps.dead=false;vs.vx=8;vs.vz=0;C.update(1/60);
      vs.vx=0;vs.vz=0;C.update(1/60);
      const bumpCrash=C.bump?1:0;
      return {bumpDead:!!bumpDead,bumpCrash};})()""", 'L4')
    ck('L4a death speed-drop is NOT a crash', r and r.get('bumpDead') is False, r)
    ck('L4b real speed-drop still paints bump', r and r.get('bumpCrash') == 1, r)

    # ---- L3: HUD day/night word ----
    # Under the QA rAF gate the HUD's self-tick stalls (harness quirk, real
    # browsers use the rAF path), so drive it deterministically: one __step
    # refreshes weather.nightK from the new dayT, then hud.update paints.
    async def clock_at(dayT):
        await g.js('GH.state.dayT=%f;__step(1/60);GH.hud.update(GH.player.state,GH.missions,null);1' % dayT)
        return await J(g, "(document.getElementById('sh-clock')||{}).textContent||''", 'L3')
    noon = await clock_at(0.25)
    dusk = await clock_at(0.52)
    predawn = await clock_at(0.99)
    mid = await clock_at(0.75)
    await g.js('GH.state.dayT=0.25;1')
    r = {'noon': noon, 'dusk': dusk, 'predawn': predawn, 'mid': mid}
    ck('L3a noon = NGÀY', r and str(r.get('noon', '')).startswith('NGÀY'), r)
    ck('L3b dusk 18:28 = ĐÊM (was NGÀY)', r and str(r.get('dusk', '')).startswith('ĐÊM'), r)
    ck('L3c pre-dawn 05:45 = ĐÊM (was NGÀY)', r and str(r.get('predawn', '')).startswith('ĐÊM'), r)
    ck('L3d midnight = ĐÊM', r and str(r.get('mid', '')).startswith('ĐÊM'), r)

    # ---- L5: spike strip trips a player on foot ----
    r = await J(g, """(()=>{const ps=GH.player.state;
      GH.player.detachVehicle();
      const rb=GH.pursuit.debugRoadblock();
      if(!rb)return {err:'no roadblock'};
      GH.player.teleport(rb.sx,rb.sz,0);
      ps.vx=5;ps.vz=0;ps.speed=5;
      const s0=GH.pursuit.stats.spiked||0;
      GH.pursuit.update(1/60);   // trips the strip
      GH.pursuit.update(1/60);   // next tick applies the stumble damp
      const out={dSpiked:(GH.pursuit.stats.spiked||0)-s0,speed:+ps.speed.toFixed(2)};
      GH.pursuit.clearRoadblock();
      return out;})()""", 'L5')
    ck('L5a foot trip counts (spiked +1)', r and r.get('dSpiked') == 1, r)
    ck('L5b foot trip slows the runner', r and r.get('speed', 99) < 5, r)

    nfail = sum(1 for _, ok in R if not ok)
    print('== logic22: %d/%d PASS (%.1fs)' % (len(R) - nfail, len(R), time.time() - T0), flush=True)
    if nfail: sys.exit(1)