// Q2 real-play policies — ch7: m31 tay đua (race), m32 ván cược (bet race), m33 bốc đầu
// (wheelie), m34 độ xe (tune ride), m35 trốn anh Phong (patrol escape).
// All policies drive via PILOT (real keys, real routing); no state edits, no teleports.
// Wheelie control law validated offline (/tmp/wheelie_sim.mjs): predictive bang-bang
// S when a+0.25*av > 0.85 && av > 0, W when a < 0.35 && av < 0.6 → 0 crashes / 0 lands
// over 2400 simulated s with input dropout + angle noise. Custom stuck recovery because
// the law never steers (drive()'s built-in recovery is inside drive() only).
(() => {
  const P = window.PILOT, pol = P.policy;
  const mounted = () => { const s = GH.player.state; if (s.vehicle && !s.onFoot) return true; P.mount(); return false; };
  const pickIdx = (dlg, re) => { const ch = (dlg && dlg.ch) || []; let i = ch.findIndex((t) => re.test(t)); return Math.max(0, Math.min(i < 0 ? 0 : i, ch.length - 1)); };
  const firstPick = (dlg) => Math.min(0, ((dlg && dlg.ch) || []).length - 1);

  // Race driving: P.drive's corner rule (v = max(5, 15 - a1*12)) settles near
  // 6 m/s on the winding lakeside ring — too slow to ever catch the rivals
  // (issue #31). Rivals themselves aim straight at the next cp, so race here
  // aims straight too with real keys, easing off when the heading error is big
  // so we do not plough into roadside props. P.drive stays for everything else.
  // LOI#1: the harness default o.max=13 still loses 3/3 at rank 4/4, so the
  // race speed is set HERE (22 m/s), not delegated to o.max.
  const raceDrive = (c, o) => {
    if (!mounted()) return;
    const b = P.beacons();
    if (!b.length) return;
    const p = P.pos(), t = b[0];
    let e = Math.atan2(t.x - p.x, t.z - p.z) - p.h;
    while (e > Math.PI) e -= Math.PI * 2;
    while (e < -Math.PI) e += Math.PI * 2;
    // Crawl recovery: after a bend leaves the beacon behind, the heading-error
    // brake below can hold the bike at ~6 m/s with the error stuck open for
    // whole seconds (trace 2026-12-22: rank 1 at 91 s, crawling rank 4 at the
    // end). No stuck-rev here meant losing the lap. Reverse out + swing the
    // nose, same idiom as the wheelie policy below; BAD play keeps no recovery
    // so careless speed still loses.
    if (pol._rev > 0) {
      pol._rev -= 1 / 60;
      P.hold('ArrowUp', 0); P.hold('ArrowDown', 1); P.hold('Space', 0);
      P.hold('ArrowLeft', e < 0); P.hold('ArrowRight', e > 0);
      return;
    }
    // Consecutive-block escalation (LOI #60: R31 9122cad1 + cf758ace newtip,
    // ch7m31 FAILED sim 204-206 rank 4/4, pinned ~45 s at cp17/cp18
    // (-588..-608, -990..-992), blocked-rev x7-10 while the kinematic rivals
    // rode on to cp24): reverse + straight re-aim alone loops forever when a
    // collider sits on the beacon chord. On the 2nd consecutive block, hand
    // the leg to road routing (P.drive: Dijkstra over city.roads + pure
    // pursuit — the same graph lakeCircuit builds the ring from) for ~4.5 s
    // so we arc around the blocker, then resume straight race-aim. The
    // countdown only ticks after the 1.5 s reverse above finishes.
    if (pol._rt > 0) {
      pol._rt -= 1 / 60;
      P.drive(t, 13, 2);
      if (pol._rt <= 0) { pol._blkN = 0; P.trace.push('  RACE route-done'); }
      return;
    }
    pol._slow = pol._slow || 0;
    if (!o.bad && Math.abs(p.s) < 9 && Math.abs(e) > 1.0) pol._slow += 1 / 60; else pol._slow = 0;
    if (pol._slow > 4) { pol._slow = 0; pol._rev = 1.5; P.trace.push('  RACE stuck-rev'); return; }
    // Blocked recovery: a roadside prop (tree, pole, curb) or an NPC can hold
    // the bike at ~0 while the nose still points at the beacon, so the heading
    // error stays small and neither recovery above trips (trace q2r2_31:
    // pinned 45 s at rank 4 while the rivals rode past). Measure displacement
    // over a 2.5 s window instead — same idiom as P.drive's stuck check.
    // BAD play keeps no recovery so careless speed still loses.
    if (!o.bad && (c.st.cd || 0) <= 0) {
      pol._sw = pol._sw || 0;
      if (pol._sx === undefined) { pol._sx = p.x; pol._sz = p.z; }
      pol._sw += 1 / 60;
      if (pol._sw > 2.5) {
        pol._sw = 0;
        if (Math.hypot(p.x - pol._sx, p.z - pol._sz) < 2) {
          pol._blkN = (pol._blkN || 0) + 1;
          pol._rev = 1.5;
          P.trace.push('  RACE blocked-rev' + (pol._blkN > 1 ? '#' + pol._blkN : ''));
          if (pol._blkN >= 2) {
            pol._rt = 4.5;
            const col = (GH.city.colliders.query(p.x, p.z, 2.5) || []).slice(0, 2).map((q) => JSON.stringify(q).slice(0, 90)).join(' ');
            P.trace.push('  RACE route-esc blkN' + pol._blkN + ' at ' + p.x.toFixed(0) + ',' + p.z.toFixed(0) + ' | ' + col);
          }
          return;
        }
        pol._sx = p.x; pol._sz = p.z; pol._blkN = 0;
      }
    }
    const max = o.bad ? 6 : 22;
    // LOI#21: flat 22 m/s until |e|>1.15 arrived at bends already at ~81 km/h —
    // R2 ended with HP 27, R3 with HP 0 (crash mid-race, won only because the
    // respawn made it). Taper the target speed with heading error instead:
    // full speed while near-straight (|e|<=0.2), down to the 7 m/s corner
    // floor by |e|>=1.13, so bends are taken at 7–17 m/s. BAD play keeps the
    // flat 6 m/s (no taper, no recovery) so careless speed still loses.
    const v = o.bad ? max : Math.max(7, max - Math.max(0, Math.abs(e) - 0.2) * 16);
    P.hold('ArrowLeft', e > 0.1); P.hold('ArrowRight', e < -0.1);
    P.hold('ArrowUp', p.s < v); P.hold('ArrowDown', p.s > v + 1.5); P.hold('Space', p.s > v + 4);
  };

  pol.ch7_tayrace = (c, o) => {
    raceDrive(c, o);
    const s = c.st;
    pol._rN = (pol._rN || 0) + 1;
    if (pol._rN % 60 === 0 && s.me) {
      const rs = (s.rivals || []).map((r) => (r.name || '?').split(' ')[0] + ' cp' + r.cp + ' L' + r.lap + ' ' + (r.speed || 0).toFixed(1)).join('; ');
      P.trace.push('  RACE ' + s.phase + ' cd' + (s.cd || 0).toFixed(1) + ' me cp' + s.me.cp + ' L' + s.me.lap + ' rank' + (s.rank || '-') + ' | ' + rs);
    }
  };

  pol.ch7_bet = (c, o) => { o.pick = firstPick; raceDrive(c, o); };

  pol.ch7_wheelie = (c, o) => {
    if (!mounted()) return;
    const w = GH.wheelie, s = c.st, p = P.pos();
    pol._wN = (pol._wN || 0) + 1;
    if (pol._wN % 60 === 0) P.trace.push('  WHL seg' + (s ? s.seg : '?') + ' d' + Math.round((s && s.d) || 0) + ' a' + (w ? w.angle.toFixed(2) : '-') + ' v' + p.s.toFixed(1) + (w ? (w.active ? (w.lifted ? ' UP' : ' dn') : ' off') : ' NO-ADDON'));
    if (!w) { const b = P.beacons(); if (b.length) P.drive(b[0], 8, 2); return; }
    pol._low = pol._low || 0; pol._rev = pol._rev || 0;
    if (pol._rev > 0) { // stuck recovery: reverse + steer only once the run has ended
      pol._rev -= 1 / 60;
      P.hold('ArrowUp', 0); P.hold('ArrowDown', 1);
      if (!w.active) { P.hold('ArrowLeft', pol._revS); P.hold('ArrowRight', !pol._revS); } else { P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0); }
      return;
    }
    if (!w.active) { P.relAll(); P.tap('Slash'); pol._low = 0; return; }
    if (p.s < 1.5) pol._low += 1 / 60; else pol._low = 0;
    if (pol._low > 2.5) { pol._low = 0; pol._rev = 1.3; pol._revS = Math.random() < 0.5; P.trace.push('  WHL stuck-rev'); return; }
    const a = w.angle, av = w.angVel, proj = a + av * 0.25;
    P.hold('ArrowDown', proj > 0.85 && av > 0);
    // wide lift band: narrow L3 window starved the throttle and the scooter sawed in place
    P.hold('ArrowUp', a < 0.5 && av < 0.9);
    P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0);
  };

  pol.ch7_tune = (c, o) => {
    o.pick = firstPick;
    if (!mounted()) return;
    const b = P.beacons();
    if (!b.length) return;
    // Traffic avoidance (2026-12-28 ch7m34 crash-loop bug): the old policy pinned
    // the throttle at 14 m/s along the road centreline; the lake-ring buses run
    // 3–7 m/s and got rear-ended in a bounce→re-accelerate→hit-again cycle every
    // ~2 s, −11..−15 HP each, until death (instrumented: every fatal hit was a
    // fault='player' rear-end, same bus hit repeatedly). Now the policy matches
    // the speed of the slowest vehicle in its path corridor. BAD play keeps the
    // old blind flat-out so careless speed still loses.
    let v = 16;
    if (!o.bad) {
      const p = P.pos(), fx = Math.sin(p.h), fz = Math.cos(p.h), T = GH.traffic;
      if (T) for (const arr of [T.cars, T.buses, T.scooters, T.cyclos]) for (const q of arr) {
        const dx = q.x - p.x, dz = q.z - p.z, d = dx * fx + dz * fz;   // along heading
        if (d < 0 || d > 26) continue;
        if (Math.abs(dx * fz - dz * fx) > 2.6) continue;               // off to the side
        const cand = (q.cur || 0) + Math.max(0, d - 5) * 0.45;         // slowest-ahead ramp
        if (cand < v) v = Math.max(5, cand);
      }
    }
    P.drive(b[0], v, -1);
  };

  pol.ch7_escape = (c, o) => {
    const s = c.st;
    o.pick = (dlg) => {
      if (o.bad) return pickIdx(dlg, /Cười tươi/); // always the bad excuse → miss++
      if (s && s.lightsCd <= 0) return pickIdx(dlg, /Tắt đèn/); // good: headlights off
      return pickIdx(dlg, /Đạp hết ga/); // cooldown: gamble on the alley (good near a block)
    };
    if (!mounted()) return;
    const b = P.beacons();
    if (b.length) P.drive(b[0], o.bad ? 26 : 13, -1);
  };
})();