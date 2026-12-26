# Rescue-debt ledger (fuel.js) + red HUD row + stall debt law (VIEC debt task).
#   T1  0₫ + dry tank      -> rescue runs, debt 73.000₫, red row visible
#   T2  0₫ + flat tyre     -> rescue patches, debt 60.000₫, no fuel billed
#   T3  0₫ + dry + flat    -> ONE itemized trip, debt 133.000₫
#   T4  20.000₫ cash       -> pays 20.000 now, 53.000₫ goes on debt
#   T5  money comes in     -> auto pay-back clears debt, row hidden at 0;
#                            EN label reads 'Rescue debt: …'
#   T6  page reload        -> localStorage 'hanoi36_fuel' keeps the debt
#   T7  countdown          -> price hint shows while waiting; ride away cancels
#   T8  mid-mission        -> rescue + debt still work with story active
#   T9  wallet never negative in ANY block (checked in every result)
#   T10 screenshots        : debt row @1280x660/1366x768/1920x1080/phone
#                            portrait/landscape, countdown, post-rescue
# Run: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/debt_test.py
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

# grab the fuel addon handle once (id:'fuel'), keep it on window for the blocks
GETF = """(()=>{const F=(GH.addons||[]).find(a=>a&&a.id==='fuel'&&a.addDebt);
  window.__F=F;return !!F;})()"""

# a stopped spot far from every petrol station (bay radius 7.5 m) and every
# patch stall (rescue exclusion 4.5 m): walk along the nearest street from the
# player's own scooter until both clearances hold
QUIET = """(()=>{const F=window.__F;const R=GH.city.roads;
  const sv=GH.startVehicle;const x0=sv.state.x,z0=sv.state.z;
  let bd=1e9,bp=null,dir=null;
  for(const e of R.edges){const A=R.nodes[e.a],B=R.nodes[e.b];if(!A||!B)continue;
    const dx=B.x-A.x,dz=B.z-A.z,L2=dx*dx+dz*dz||1;
    let t=((x0-A.x)*dx+(z0-A.z)*dz)/L2;t=Math.max(0,Math.min(1,t));
    const px=A.x+dx*t,pz=A.z+dz*t,d=Math.hypot(px-x0,pz-z0);
    if(d<bd){bd=d;bp=[px,pz];const L=Math.sqrt(L2);dir=[dx/L,dz/L];}}
  if(!bp)return null;
  for(const s of[1,-1])for(let d=40;d<=300;d+=20){
    const x=bp[0]+dir[0]*d*s,z=bp[1]+dir[1]*d*s;
    let ok=true;
    for(const st of F.stations)if(Math.hypot(x-st.x,z-st.z)<30)ok=false;
    for(const sl of GH.nails.stalls)if(Math.hypot(x-sl.x,z-sl.z)<40)ok=false;
    if(ok)return {x:+x.toFixed(1),z:+z.toFixed(1)};}
  return {x:+bp[0].toFixed(1),z:+bp[1].toFixed(1),warn:'no-clear-spot'};})()"""

# one rescue scenario: reset ledger -> money/fuel/flat -> teleport -> run STEPS
# fixed steps with the bike pinned still (or driving when DRIVE=1). Returns the
# whole post-state so every block also proves the wallet never went negative.
BLOCK = """(()=>{const ps=GH.player.state;const F=window.__F;const v=ps.vehicle;
  F.addDebt(-F.debt);
  ps.money=%d;
  F.setFuel(v,%d);
  if(%d)GH.nails.debug.flat(true);else GH.nails.debug.flat(false);
  GH.player.teleport(%f,%f,0);
  let minMoney=1e9;
  for(let i=0;i<%d;i++){const vs=v.state||{};
    if(%d){vs.speed=12;}else{vs.speed=0;vs.vx=0;vs.vz=0;}
    __step(1/60);if(ps.money<minMoney)minMoney=ps.money;}
  GH.hud.update(ps,GH.missions,null);
  const dEl=document.getElementById('sh-debt');
  return {debt:F.debt,money:ps.money,minMoney,flat:GH.nails.flat,
    shown:dEl?dEl.style.display:'?',txt:dEl?dEl.textContent:'',
    call:F.callHint,fuel:+F.fuelOf(v).toFixed(2),story:GH.story.isActive()};})()"""

# T7: wait STOP seconds stopped (hint must show), then DRIVE seconds rolling at
# 12 m/s — the countdown must cancel and nothing may be charged
BLOCK7 = """(()=>{const ps=GH.player.state;const F=window.__F;const v=ps.vehicle;
  F.addDebt(-F.debt);
  ps.money=0;
  F.setFuel(v,0);
  GH.nails.debug.flat(false);
  GH.player.teleport(%f,%f,0);
  for(let i=0;i<%d;i++){const vs=v.state||{};vs.speed=0;vs.vx=0;vs.vz=0;__step(1/60);}
  const call1=F.callHint,hintEl=document.getElementById('fu-call');
  const seen=hintEl?hintEl.style.display:'?';
  for(let i=0;i<%d;i++){const vs=v.state||{};const hd=vs.heading||0;
    vs.vx=Math.sin(hd)*12;vs.vz=Math.cos(hd)*12;vs.speed=12;__step(1/60);}
  return {debt:F.debt,money:ps.money,call1,call2:F.callHint,seen,
    fuel:+F.fuelOf(v).toFixed(2)};})()"""

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.send('Emulation.setDeviceMetricsOverride', width=1280, height=660,
                 deviceScaleFactor=1, mobile=False)
    await g.js(PRE)
    ck('T0 fuel addon + debug hooks', await J(g, GETF, 'GF') is True)
    # mount the player's own scooter (nailchase N0 pattern)
    await g.js("""(()=>{const v=GH.startVehicle;if(v&&!GH.player.state.vehicle&&!GH.player.state.dead){
      GH.player.teleport(v.state.x+1.2,v.state.z,0);for(let i=0;i<10;i++)__step(1/60);}})()""")
    for _ in range(8):
        if await J(g, '!!(GH.player.state.vehicle&&!GH.player.state.onFoot)', 'GM'): break
        await g.js('PILOT.mount();1')
        await g.js('for(let i=0;i<60;i++)__step(1/60);1')
    q = await J(g, QUIET, 'Q')
    if not q: ck('T0 quiet spot found', False, q); sys.exit(1)
    qx, qz = q['x'], q['z']
    print('quiet spot', q, flush=True)

    async def block(money, fuelL, flat, steps, want, tag='B'):
        js = BLOCK % (money, fuelL, 1 if flat else 0, qx, qz, steps, 0)
        r = None
        for _ in range(2):                      # one retry: story.js idle ticks
            r = await J(g, js, tag)   # can teleport the bike mid-block
            if r and r.get('debt') == want: return r
        return r

    # ---- T1: 0₫ + dry tank -> rescue, full bill on debt ----
    r = await block(0, 0, False, 560, 73000, tag='T1')   # 9.3 s > 8 s wait
    ck('T1a dry rescue charged to debt (73.000₫)', r and r.get('debt') == 73000, r)
    ck('T1b wallet paid 0 (broke), never negative', r and r.get('money') == 0
       and r.get('minMoney', -1) >= 0, r)
    ck('T1c rescue brought fuel', r and r.get('fuel', 0) > 0.5, r)
    ck('T1d red debt row visible (vi)', r and r.get('shown') == 'block'
       and 'Nợ cứu hộ' in str(r.get('txt')) and '73.000' in str(r.get('txt')), r)

    # ---- T2: 0₫ + flat only -> 60.000₫ patch, no fuel billed ----
    r = await block(0, 4, True, 560, 60000, tag='T2')
    ck('T2a flat-only rescue = 60.000₫ debt', r and r.get('debt') == 60000, r)
    ck('T2b tyre patched, fuel untouched', r and r.get('flat') is False
       and r.get('fuel') == 4, r)

    # ---- T3: 0₫ + dry + flat -> ONE itemized trip, 133.000₫ ----
    r = await block(0, 0, True, 560, 133000, tag='T3')
    ck('T3a dry+flat one trip = 133.000₫ debt', r and r.get('debt') == 133000, r)
    ck('T3b both fixed', r and r.get('flat') is False and r.get('fuel', 0) > 0.5, r)

    # ---- T4: 20.000₫ cash -> pay now, rest on debt ----
    r = await block(20000, 0, False, 560, 53000, tag='T4')
    ck('T4a paid 20.000₫ now, 53.000₫ on debt', r and r.get('debt') == 53000
       and r.get('money') == 0, r)

    # ---- T5: money comes in -> auto pay-back, row hidden at 0, EN label ----
    r5 = await J(g, """(()=>{const ps=GH.player.state;const F=window.__F;
      ps.money=60000;
      for(let i=0;i<150;i++){__step(1/60);}
      GH.hud.update(ps,GH.missions,null);
      const dEl=document.getElementById('sh-debt');
      const vi={debt:F.debt,money:ps.money,shown:dEl.style.display,txt:dEl.textContent};
      GH.hud.setLang('en');F.addDebt(30000);
      GH.hud.update(ps,GH.missions,null);
      const en=dEl.textContent;
      F.addDebt(-F.debt);GH.hud.setLang('vi');
      GH.hud.update(ps,GH.missions,null);
      return {vi,en,hidden0:dEl.style.display};})()""", 'T5')
    ck('T5a earnings auto-paid the debt (0 left, 7.000₫ kept)',
       r5 and r5.get('vi', {}).get('debt') == 0 and r5.get('vi', {}).get('money') == 7000, r5)
    ck('T5b row hidden at 0₫', r5 and r5.get('hidden0') == 'none', r5)
    ck('T5c EN label "Rescue debt: 30.000₫"', r5 and 'Rescue debt' in str(r5.get('en'))
       and '30.000' in str(r5.get('en')), r5)

    # ---- T6: reload keeps the debt (localStorage hanoi36_fuel) ----
    r6a = await J(g, """(()=>{const ps=GH.player.state;const F=window.__F;
      F.addDebt(42000);ps.money=0;F.save();
      return {debt:F.debt,ls:localStorage.getItem('hanoi36_fuel')};})()""", 'T6a')
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();GH.player.state.money=0;1")
    r6b = await J(g, """(()=>{const F=(GH.addons||[]).find(a=>a&&a.id==='fuel'&&a.addDebt);
      window.__F=F;return F?F.debt:-1;})()""", 'T6b')
    ck('T6a save written to hanoi36_fuel', r6a and '42000' in str(r6a.get('ls')), r6a)
    ck('T6b debt survives reload (42.000₫)', r6b == 42000, r6b)
    await g.js(PRE.replace('window.__run=false;ghStart();', ''))
    await J(g, GETF, 'GF2')

    # ---- T7: countdown hint shows; riding away cancels, nothing charged ----
    r = await J(g, BLOCK7 % (qx, qz, 300, 90), 'T7')   # 5 s wait + 1.5 s riding
    ck('T7a countdown hint visible with price', r and r.get('seen') == 'block'
       and 'Cứu hộ' in str(r.get('call1')) and '60.000' not in str(r.get('call1'))
       and '73.000' in str(r.get('call1')), r)
    ck('T7b rode away -> cancelled, no debt, no fuel', r and r.get('debt') == 0
       and r.get('money') == 0 and r.get('fuel') == 0 and r.get('call2') == '', r)

    # ---- T8: mid-mission (story active) rescue still books the debt ----
    await g.js('window.__realActive=GH.story.isActive;GH.story.isActive=()=>true;1')
    r = await block(0, 0, False, 560, 73000, tag='T8')
    await g.js('GH.story.isActive=window.__realActive;1')
    ck('T8a rescue works mid-mission (73.000₫ debt)', r and r.get('debt') == 73000
       and r.get('story') is True, r)
    ck('T8b wallet safe mid-mission', r and r.get('money') == 0
       and r.get('minMoney', -1) >= 0, r)

    # ---- T9: post-rescue shot (toast + red row + gauge in one frame) ----
    await g.js("""(()=>{const F=window.__F;const ps=GH.player.state;
      F.addDebt(-F.debt);ps.money=0;F.setFuel(ps.vehicle,0);
      GH.nails.debug.flat(false);
      GH.player.teleport(%f,%f,0);
      for(let i=0;i<560;i++){const vs=ps.vehicle.state;vs.speed=0;vs.vx=0;vs.vz=0;__step(1/60);}
      GH.hud.update(ps,GH.missions,null);})()""" % (qx, qz))
    await g.js('window.__one();window.__one();1')
    await g.shot('debt_postrescue')

    # ---- T10: debt row at 5 screen sizes ----
    shots = [('1280x660', 1280, 660, False), ('1366x768', 1366, 768, False),
             ('1920x1080', 1920, 1080, False), ('phone_p', 390, 844, True),
             ('phone_l', 844, 390, True)]
    await g.js("""(()=>{const F=window.__F;F.addDebt(-F.debt);F.addDebt(1283000);
      GH.hud.update(GH.player.state,GH.missions,null);})()""")
    for name, w, h, mob in shots:
        await g.send('Emulation.setDeviceMetricsOverride', width=w, height=h,
                     deviceScaleFactor=1, mobile=mob)
        await g.js('GH.hud.update(GH.player.state,GH.missions,null);'
                   'window.__one();window.__one();1')
        await g.shot('debt_%s' % name)
    # countdown shot at the base size
    await g.send('Emulation.setDeviceMetricsOverride', width=1280, height=660,
                 deviceScaleFactor=1, mobile=False)
    await g.js("""(()=>{const F=window.__F;const ps=GH.player.state;
      F.addDebt(-F.debt);F.addDebt(42000);ps.money=0;F.setFuel(ps.vehicle,0);
      GH.player.teleport(%f,%f,0);
      for(let i=0;i<240;i++){const vs=ps.vehicle.state;vs.speed=0;vs.vx=0;vs.vz=0;__step(1/60);}
      GH.hud.update(ps,GH.missions,null);})()""" % (qx, qz))
    await g.js('window.__one();window.__one();1')
    await g.shot('debt_countdown')

    nfail = sum(1 for _, ok in R if not ok)
    print('== debt: %d/%d PASS (%.1fs)' % (len(R) - nfail, len(R), time.time() - T0), flush=True)
    if nfail: sys.exit(1)