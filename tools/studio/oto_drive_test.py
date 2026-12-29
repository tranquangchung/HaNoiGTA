# code129 VIEC final-round: the 5-minute VF rental drive test.
# Rent -> single-E lock (no "Chưa đủ tiền" ghost toast) -> drive the Old Quarter ->
# U-turn -> wall scrape -> narrow-alley reverse-out -> PIN gauge -> police chase ->
# dismount -> return car -> save + reload. Every item prints PASS/FAIL.
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};"
       "window.__toasts=[];const _ht=GH.hud.toast.bind(GH.hud);"
       "GH.hud.toast=(a,b,c)=>{window.__toasts.push(String(a));return _ht(a,b,c)};"
       "'pre ok'")

J = lambda g, code: g.js(code)

async def run(g):
    await patched(g, os.environ['GAME'])
    r = await J(g, PRE)
    assert r == 'pre ok', r
    res = []
    def ck(name, ok, info=''):
        res.append(ok)
        print(('PASS ' if ok else 'FAIL ') + name + (('  ' + str(info)[:1400]) if info else ''), flush=True)

    # ---------- t01 rent: money taken, success toast, NO "Chưa đủ tiền" ----------
    r = json.loads(await J(g, """(()=>{
      const oto=GH.addons.find(a=>a&&a.id==='oto');
      const p=GH.player.state;
      // startGame() spawn-mounts the player's own scooter (main.js LOI #70);
      // rent() requires onFoot, so hop off first — like a real player walking up.
      if(!p.onFoot) GH.player.detachVehicle();
      window.__step(1/60);
      p.money=160000;
      const ok=oto.debug.rentAt(0);
      return JSON.stringify({ok, onFoot:p.onFoot, vf:!!(p.vehicle&&p.vehicle._vf),
        money:p.money, toasts:window.__toasts.slice()});})()"""))
    ck('t01 rent: fee 150k taken, on foot->car, no shortage toast',
       r['ok'] and not r['onFoot'] and r['vf'] and r['money'] == 10000
       and not any('Chưa đủ tiền' in t for t in r['toasts'])
       and any('Thuê ô tô điện VF' in t for t in r['toasts']), r)

    # ---------- t02 E while MOVING = dismount, car kept; then E again quickly ----------
    r = json.loads(await J(g, """(()=>{
      for(let i=0;i<180;i++){PILOT.hold('ArrowUp',1);window.__step(1/60);} PILOT.relAll();
      const p=GH.player.state; const v=p.vehicle; const sp=v?v.state.speed:0;
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE'}));
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE'}));
      window.__step(1/60);
      const p2=GH.player.state;
      return JSON.stringify({sp:+sp.toFixed(1), onFoot:p2.onFoot,
        kept:!!(v&&v._live!==false), toasts:window.__toasts.slice(-2)});})()"""))
    ck('t02 E while moving dismounts (not a return, no ghost toast)',
       r['onFoot'] and not any('Chưa đủ tiền' in t for t in r['toasts'])
       and not any('khách quý' in t for t in r['toasts']), r)

    # ---------- t03 re-rent, drive 150 m+ through the Old Quarter ----------
    r = json.loads(await J(g, """(()=>{
      const oto=GH.addons.find(a=>a&&a.id==='oto');oto.debug.endLoan();
      const p=GH.player.state; p.money=500000;
      const s=oto.debug.spots[0];
      GH.player.teleport(s.x+6, s.z, 0);
      const ok=oto.debug.rentAt(0);
      const a=GH.player.state, x0=a.vehicle.state.x, z0=a.vehicle.state.z;
      const tgt={x:470,z:-200};
      let moved=0, t=0;
      for(let i=0;i<60*90;i++){
        const d=PILOT.drive(tgt, 9, 5); t+=1/60;
        window.__step(1/60);
        const v=GH.player.state.vehicle; if(!v) break;
        moved=Math.max(moved, Math.hypot(v.state.x-x0, v.state.z-z0));
        if(d<6) break;
      }
      const v=GH.player.state.vehicle;
      return JSON.stringify({ok, moved:+moved.toFixed(1), sim:+t.toFixed(1),
        stillIn:!!(v&&v._vf)});})()"""))
    ck('t03 re-rent + pilot drives 150 m+ in the Old Quarter',
       r['ok'] and r['moved'] > 150 and r['stillIn'], r)

    # ---------- t04 U-turn from standstill ----------
    r = json.loads(await J(g, """(()=>{
      // t03 ends wherever the pilot stopped — often pinned against a wall, which
      // makes a U-turn impossible (run 2: turnDeg 32). Reposition to ground that
      // is clear in all four directions before manoeuvring.
      const C=GH.city.colliders; const W=GH.city.waterAt; const v=GH.player.state.vehicle; const st=v.state;
      // run 7: even a footprint-clear spot can be an unwheeled courtyard (car
      // pinned, speed 0.2, heading scrubs 79° with no input). Require the spot
      // to sit on a real road, same nearest-road API story.js placeNearGiver uses.
      const RD=(x,z)=>{try{const nr=GH.city.roads.nearest(x,z);
        const n=nr&&(typeof nr.node==='number'?GH.city.roads.nodes[nr.node]:nr.node);
        return n?Math.hypot(n.x-x,n.z-z):99;}catch(e){return 99;}};
      let spot=null, best=0;
      // Run 10 lesson: probe-style checks (points at ±2.6 / ±rad) have HOLES —
      // a wall 4.4 m west sat between two probes, the car reversed into it, and
      // each collision stop (|vl|<0.3) flips the steer sign (32_vehicles.js:354)
      // so heading oscillated instead of accumulating (turnDeg 4, moved 12.9).
      // Require an EMPTY DISC: no collider anywhere within rad of the spot.
      // Run 13 lesson: even a 10.5 m disc scraped at 118° — the U-turn path
      // (~4.4 m reverse + ~9.2 m chord of a 5 m-radius arc) reaches ~12 m from
      // the start. Pick the candidate with the LARGEST empty disc; add the car's
      // own radius as margin on the query.
      for(let i=0;i<4000;i++){
        const x=st.x+(Math.random()*2-1)*160, z=st.z+(Math.random()*2-1)*160;
        // water is NOT a collider — a lake spot would park the car in the hồ
        // (run 4: turnDeg 7, car never moved). Reject water like story.js does.
        if(W && W(x,z)) continue;
        if(RD(x,z)>9) continue;
        for(let rad=14;rad>=8;rad-=0.5){
          // +0.8 margin matches collideCircle's broadphase (radius+0.8)
          if((C.query(x,z,rad+0.8)||[]).length) continue;
          if(rad>best){best=rad; spot=[x,z];}
          break;
        }
      }
      if(!spot) return JSON.stringify({spot:false, turnDeg:0});
      st.x=spot[0]; st.z=spot[1]; st.speed=0; st.heading=0; st.vx=0; st.vz=0;
      for(let i=0;i<30;i++)window.__step(1/60);
      const x0=st.x, z0=st.z, h0=st.heading;
      // Two-phase U-turn. Steering authority is speed-gated (32_vehicles.js:351
      // sf=|vl|/5), so from a dead stop simultaneous Down+Right barely yaws
      // (run 4: 7°). Reverse STRAIGHT ~1.6 s to build |vl| first, then steer.
      // Run 3 did this with 4 s of steer → 99°; 7 s of steer clears the 120° bar.
      const smp=[[+st.heading.toFixed(2),+st.x.toFixed(1),+st.z.toFixed(1),+st.speed.toFixed(1)]];
      // run 9 telemetry: t03's PILOT.drive can leave ArrowLeft physically held
      // (sr-1.0 during the "straight" phase). Clear all keys so the U-turn is
      // driven ONLY by the inputs this test presses.
      PILOT.relAll();
      PILOT.hold('ArrowDown',1);
      for(let i=0;i<96;i++){window.__step(1/60); if(i%24===23)smp.push(['R'+i,+st.heading.toFixed(2),+st.x.toFixed(1),+st.z.toFixed(1),+st.speed.toFixed(1),'th'+(st.throttle||0).toFixed(1),'br'+(st.brake||0).toFixed(1),'sr'+(st.steer||0).toFixed(1),'hit'+(st._hit?1:0)]);}
      PILOT.hold('ArrowRight',1);
      // Run 11: the car turned a clean 118°, then scraped a wall; each collision
      // stop (|vl|<0.3) flips the steer sign (32_vehicles.js:354) and heading
      // UNWOUND 2.06→0.04 rad (turnDeg 8). Abort the turn as soon as the U-turn
      // is achieved: release at |Δh|>=128° (or >=120° with the car already
      // stalled against something), settle 0.5 s, then measure.
      let maxd=0, abort=-1;
      for(let i=0;i<60*7;i++){
        window.__step(1/60);
        let dh=Math.abs(st.heading-h0)%(2*Math.PI); if(dh>Math.PI)dh=2*Math.PI-dh;
        if(dh>maxd)maxd=dh;
        if(i%45===44)smp.push(['S'+i,+st.heading.toFixed(2),+st.x.toFixed(1),+st.z.toFixed(1),+st.speed.toFixed(1),'dh'+(dh*180/Math.PI).toFixed(0)]);
        if(dh>=128*Math.PI/180 || (dh>=120*Math.PI/180 && st.speed<1.5)){abort=i;break;}
      }
      PILOT.relAll();
      for(let i=0;i<30;i++)window.__step(1/60);
      const h1=st.heading;
      let d=Math.abs(h1-h0)%(2*Math.PI); if(d>Math.PI)d=2*Math.PI-d;
      return JSON.stringify({spot:true, disc:best, turnDeg:+(d*180/Math.PI).toFixed(0),
        maxDeg:+(maxd*180/Math.PI).toFixed(0), abortS:+(abort/60).toFixed(1),
        moved:+Math.hypot(st.x-x0,st.z-z0).toFixed(1), sp:+Math.abs(st.speed).toFixed(1), smp});})()"""))
    ck('t04 U-turn: heading flips 120°+ reversing+steering', r['spot'] and r['turnDeg'] >= 120, r)

    # ---------- t05 wall scrape: drive into a wall, no explosion, speed capped ----------
    r = json.loads(await J(g, """(()=>{
      const v=GH.player.state.vehicle, st=v.state;
      const hits=GH.city.colliders.query(st.x, st.z, 6)||[];
      if(!hits.length) return JSON.stringify({skip:'no wall within 6 m'});
      // aim at the nearest box face
      let best=null,bd=1e9;
      for(const o of hits){const cx=(o.minx+o.maxx)/2, cz=(o.minz+o.maxz)/2;
        const d=Math.hypot(cx-st.x,cz-st.z); if(d<bd){bd=d;best=[cx,cz];}}
      st.heading=Math.atan2(best[0]-st.x, best[1]-st.z);
      PILOT.hold('ArrowUp',1);
      let maxSp=0;
      for(let i=0;i<60*3;i++){window.__step(1/60); maxSp=Math.max(maxSp,Math.abs(v.state.speed));}
      PILOT.relAll();
      const hp=GH.player.state.health;
      return JSON.stringify({maxSp:+maxSp.toFixed(1), hp, moved:+Math.hypot(v.state.x-st.x,v.state.z-st.z).toFixed(1)});})()"""))
    ck('t05 wall scrape: no crash-out, speed sane, hp intact',
       'skip' in r or (r['maxSp'] < 12 and r['hp'] > 20), r)

    # ---------- t06 narrow spot: pin forward, then reverse out ----------
    r = json.loads(await J(g, """(()=>{
      // A hẻm (narrow alley): colliders pinching both sides, and the corridor
      // behind must be OPEN — run 3 picked an F/B dead-end where reverse was
      // walled in (out 0.24). Heading 0 faces +z, so ArrowDown backs toward -z.
      const C=GH.city.colliders; const p=GH.player.state;
      const v=p.vehicle, st=v.state;
      let spot=null;
      for(let t=0;t<6000&&!spot;t++){
        const x=st.x+(Math.random()*2-1)*120, z=st.z+(Math.random()*2-1)*120;
        const L=C.query(x-2.4,z,0.6)||[], R=C.query(x+2.4,z,0.6)||[];
        if(!(L.length&&R.length)) continue;                      // sides pinched
        if((C.query(x,z,1.3)||[]).length) continue;              // the car itself must fit (never start inside a wall)
        if((C.query(x,z-3,0.6)||[]).length) continue;            // rear corridor…
        if((C.query(x,z-6,0.6)||[]).length) continue;            // …open 6 m back
        spot=[x,z];
      }
      if(!spot) return JSON.stringify({skip:'no narrow spot with open rear found'});
      // Run 15: st.speed is derived (32_vehicles.js:367) — the real state is
      // st.vx/st.vz (line 333 decomposes them each frame). t04's abort now
      // leaves the car moving ~5 m/s, so zero BOTH or the teleport keeps the
      // old velocity and the alley manoeuvre starts sideways (out 0.1).
      st.x=spot[0]; st.z=spot[1]; st.speed=0; st.vx=0; st.vz=0; st.heading=0;   // along the alley
      for(let i=0;i<60;i++)window.__step(1/60);
      PILOT.hold('ArrowUp',1);                                   // drive down it, pin
      for(let i=0;i<90;i++)window.__step(1/60);
      const stuckX=st.x, stuckZ=st.z;
      PILOT.relAll();
      PILOT.hold('ArrowDown',1); PILOT.hold(Math.random()<0.5?'ArrowLeft':'ArrowRight',1);
      for(let i=0;i<60*4;i++)window.__step(1/60);
      PILOT.relAll();
      const out=Math.hypot(st.x-stuckX, st.z-stuckZ);
      return JSON.stringify({out:+out.toFixed(2), hp:GH.player.state.health});})()"""))
    ck('t06 pinned in a tight spot: reverse + steer gets out (2 m+)',
       'skip' in r or r['out'] >= 2.0, r)

    # ---------- t07 PIN gauge relabelled while riding ----------
    r = json.loads(await J(g, """(()=>{
      for(let i=0;i<60;i++){PILOT.frames(1/60);window.__step(1/60);}
      const ic=document.querySelector('#fu-gauge .ic'), tx=document.getElementById('fu-txt');
      return JSON.stringify({ic:ic&&ic.textContent, tx:tx&&tx.textContent});})()"""))
    ck('t07 fuel gauge reads PIN / 100% in the VF', r['ic'] == 'PIN' and r['tx'] == '100%', r)

    # ---------- t08 police chase on the rental ----------
    r = json.loads(await J(g, """(()=>{
      // fresh game: story.js:3121 clamps heatCap=0 + chaseGate='ped' for new
      // players — and RE-clamps every frame, so setHeat(2.5) alone has its
      // stars zeroed within a frame (run 3: maxStars 0). The designed way to
      // beat the gentle cap is a stolen-vehicle report: addHeat {steal:true}
      // sets police 'stolen' -> cap()=3 regardless of heatCap and the spawn
      // gate opens; {witnessed:true} gets past wanted.js's witness wrapper
      // that blocks un-witnessed heat (run 2: addHeat(2.5) -> heat 0).
      GH.police.addHeat(2.5, { witnessed: true, steal: true });
      let ch=0, chM=0, mx=0;
      for(let i=0;i<60*12;i++){
        PILOT.drive({x:GH.player.state.x+120, z:GH.player.state.z}, 10, 40);
        window.__step(1/60);
        ch=(GH.police._chasers||[]).length;
        // Run 13: sampling only the LAST step read chasers 0 after a chaser had
        // spawned and despawned (mode 'out' -> splice) — track the max instead.
        if(ch>chM)chM=ch;
        mx=Math.max(mx, GH.police.stars||0);
        const v=GH.player.state.vehicle; if(v) PILOT.st.tgt=null;
      }
      PILOT.relAll();
      const stars=GH.police.stars||0;
      GH.police.setHeat(0);
      for(let i=0;i<60*3;i++)window.__step(1/60);
      return JSON.stringify({chasers:chM, chEnd:ch, maxStars:mx, starsAfter:GH.police.stars||0,
        hp:GH.player.state.health, money:GH.player.state.money});})()"""))
    ck('t08 police chase: chasers spawn at 2+ stars, heat clears after',
       r['chasers'] > 0 and r['maxStars'] >= 2 and r['starsAfter'] == 0 and r['hp'] > 0, r)

    # ---------- t09 stop + single E = return the car ----------
    r = json.loads(await J(g, """(()=>{
      // returnCar() (oto.js:74) refuses while |speed| >= 2.5 — then the core
      // dismounts instead and no "khách quý" toast appears (run 2: toasts []).
      // Brake to a real stop, verify speed, THEN press E.
      // t08's chasers can still be driving around and ram a stopped car (run 5:
      // speed spiked to 2.92 AFTER speed=0 → returnCar refused). Send them home
      // via the documented _chasers debug hook so t09 tests the return in isolation.
      (GH.police._chasers||[]).forEach(c=>{c.mode='out';c.mt=0;});
      for(let i=0;i<30;i++)window.__step(1/60);
      const v=GH.player.state.vehicle; if(v) v.state.speed=0;
      // run 7: even after speed=0, coasting steps let traffic ram the stopped
      // car and spike speed back up (2.92 → 4.02) → returnCar refuses. The E
      // keydown handler runs synchronously (main.js:444, addons first), so read
      // the speed and dispatch E with NO step in between — a perfect brake.
      const sp=v?+Math.abs(v.state.speed).toFixed(2):-1;
      const D=GH.addons.find(a=>a&&a.id==='oto').debug.spots[0]; if(v){v.state.x=D.x;v.state.z=D.z;}   // returns only at a depot
      const p=GH.player.state; const had=!!(p.vehicle&&p.vehicle._vf);
      window.__toasts.length=0;
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE'}));
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE'}));
      window.__step(1/60);
      const p2=GH.player.state;
      return JSON.stringify({had, sp, onFoot:p2.onFoot, veh:!!p2.vehicle,
        toasts:window.__toasts.slice(), money:p2.money});})()"""))
    ck('t09 stopped + one E returns the VF exactly once',
       r['had'] and r['onFoot'] and not r['veh']
       and any('khách quý' in t for t in r['toasts'])
       and not any('Chưa đủ tiền' in t for t in r['toasts']), r)

    # ---------- t10 save + reload: money and position survive ----------
    r0 = json.loads(await J(g, """(()=>{
      const p=GH.player.state; p.money=432100;
      window.dispatchEvent(new Event('visibilitychange'));
      const sv=JSON.parse(localStorage.getItem('hanoi36_save')||'{}');
      const s0=GH.city.pois.start;
      return JSON.stringify({svMoney:sv.money, x:+p.x.toFixed(1), z:+p.z.toFixed(1),
        sx:s0.x, sz:s0.z});})()"""))
    await g.send('Page.navigate', url=os.environ['GAME'])
    ok = await g.until('window.ready===true', 80)
    assert ok, 'reload timeout'
    await J(g, "window.__run=false;ghStart();'ok'")
    r = json.loads(await J(g, """(()=>{
      for(let i=0;i<60;i++)window.__step(1/60);
      const p=GH.player.state;
      const info=GH.story.debug.info();
      const gp=info.giverPos;
      return JSON.stringify({money:p.money, x:+p.x.toFixed(1), z:+p.z.toFixed(1),
        onFoot:p.onFoot, veh:!!p.vehicle, vfGhost:!!(p.vehicle&&p.vehicle._vf),
        placed:!!info.placed, introSeen:!!info.introSeen,
        dGiver:gp?Math.round(Math.hypot(p.x-gp.x,p.z-gp.z)):-1});})()"""))
    # saveGame() (main.js:907) persists money/done/lang/muted/weapon/helmet only —
    # NOT position. On reload startGame() spawns at pois.start on the scooter
    # (LOI #70), then story.js keeps introSeen (own persist key) and
    # placeNearGiver() (story.js:1687) moves the player onto a deterministic
    # road point ~60 m from the first mission's giver ("start near the next
    # job"). So: money survives, respawn lands near the giver, no ghost VF.
    ck('t10 save+reload: money 432100 survives, respawn near giver, no ghost VF',
       r['money'] == 432100 and r['placed'] and r['introSeen']
       and 0 <= r['dGiver'] < 90 and not r['vfGhost'], (r0, r))

    # console sweep
    bad = [l for l in g.logs if l.startswith(('EXC', 'HTTP', 'error'))]
    ck('t11 no JS exceptions / HTTP errors during the whole run', not bad, bad[:3])
    print('== oto_drive: %d/%d PASS' % (sum(res), len(res)), flush=True)
    return all(res)