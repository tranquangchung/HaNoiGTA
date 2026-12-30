// Q2 real-play policies — ch3: m13 "Sóng xanh" (ch3_wave) + m15 "Buổi hẹn đầu" (ch3_date).
// m13 rules (same in the original and the evolved mission): crossing a gate line on
// red = fail; a full stop (spd < 0.5 for 1 s) anywhere after first roll = fail;
// dismount while rolling = fail.
// Good play must obey EVERY light on the row, not just the mission gates: a world
// red-light run adds +0.9 police heat unconditionally (34_police.js) -> chaser ->
// chase disruption (LOI #10, R4 attempt 1: "Vượt đèn đỏ!" at 9 s then FAILED).
// Design — keeps the R2/R3 green-wave pacing, adds full light compliance:
//   * Lights are enumerated through the redlight addon's public debug API
//     (nearList()/light(i) -> [x, z, state 0/1/2, secs or -1, cam]); it tracks poles
//     within 220 m and the mission gates ARE city.lightsPoles, so gates + the world
//     lights between them all appear. Countdowns are learned per pole after its first
//     observed switch (redlight's own rule) — mirrored here with an optimistic
//     first-sight init + a 2.5 s commit margin, so a wrong guess makes us arrive
//     late, never fast AND close.
//   * Green / committable amber: go, capped at 7 m/s inside 40 m of the line so a
//     phase flip can never find us fast and close (braking distance from 7 ≈ 3 m).
//   * Not committable: pace to arrive ~1.5 s into the next green (speed floor 1.0 —
//     the W/S band keeps spd above stopSpd 0.5); inside 16 m, see-saw hover around
//     an anchor 10 m before the line (the pattern proven in base pilot.js: bleed ->
//     creep -> brake/reverse; |v| dips under 0.5 only ~0.15 s per transition and the
//     anchor sits 11+ m from the pole — outside the 9 m red-run sphere — at speeds
//     under the 4 m/s run threshold anyway).
//   * nearRed guard: any enumerated RED or AMBER pole within 13 m caps us at 3.5
//     m/s (go/pacing/cruise alike). redlight flags a run at speed > 4 inside its
//     9 m sphere with no sustain — the pole beside the spawn sits amber at launch
//     and flips red while we are already inside the sphere at >4 m/s (accel from
//     standstill, a=8), so the cap must cover amber too (LOI #10 R4/R6/R7 toast).
//   * Without the redlight addon: probe traffic.lightsAt along the row (15 m grid) —
//     state only, no countdown; conservative commits, same go/hover logic.
// Bad play: charge every gate at 26 -> run reds -> fail (required by CHOI_THAT).
// m15: 16-waypoint ring around the lake; affection decays only while riding; a topic
// dialog every 30 s — always pick choice 0 (best, +12 affection). Two of the points are
// ice-cream carts: stop beside them and press B.
(() => {
  const P = window.PILOT, pol = P.policy;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const DUR = [11, 3, 12];                       // green / amber / red — matches 25_traffic.js
  const st3 = (s) => (s === 'green' ? 0 : s === 'amber' ? 1 : s === 'red' ? 2 : -1);
  const mounted = () => { const s = GH.player.state; if (s.vehicle && !s.onFoot) return true; P.mount(); return false; };

  // m11: keep to the right, follow what is ahead, squeeze by when the kerb side is free; bad = full throttle down the middle
pol.ch3_rush = (c, o) => {
  const st = c.st, P = window.PILOT, G = window.GH, s = G.player.state, T = G.traffic;
  if (st.phase !== 'ride' || (st.h && st.h.st !== 'seat')) { P.policy._(c, o); return; }
  const ux = Math.sign(st.dest.x - st.start.x), v = s.vehicle.state, d = Math.abs(st.dest.x - s.x), near = [...T.scooters, ...T.cars, ...T.buses, ...T.cyclos];
  let want = 3.1, cap = o.bad ? 25 : 7;
  const right = (q) => (q.z - st.start.z) * ux;      // metres right of the centre line, heading to dest
  if (!o.bad) for (const q of near) {
    const a = (q.x - s.x) * ux, l = right(q) - right(s), w = q.kind === 'car' ? 1.9 : q.kind === 'bus' ? 2.3 : 1.25;
    if (a > -1 && a < 13 && Math.abs(l) < w) cap = Math.min(cap, Math.max(0, (a - 3.2) * 0.8));
  } else want = 0.6;
  if (d < 24) cap = Math.min(cap, Math.max(0, (d - 4) * 0.45)); if (d < 7) cap = 0;
  const h0 = Math.atan2(ux, 0), e = want - right(s), h = h0 - ux * 0 + Math.atan2(-e * 0.9, 7) * 1, a = Math.atan2(Math.sin(h - v.heading), Math.cos(h - v.heading));
  P.hold('ArrowLeft', a > 0.05 ? 1 : 0); P.hold('ArrowRight', a < -0.05 ? 1 : 0); P.hold('ArrowUp', v.speed < cap ? 1 : 0); P.hold('ArrowDown', v.speed > cap + 0.6 ? 1 : 0);
};
pol.ch3_wave = (c, o) => {
    if (!mounted()) return;
    const S = c.st || {}, gates = S.gates || [], g = gates[S.gate || 0];
    if (!g) { P.relAll(); return; }
    const p = P.pos(), v = Math.abs(p.s || 0);
    if (o.bad) { P.drive(g, 26, -1); return; }
    const rowZ = S.rowZ != null ? S.rowZ : (g.z != null ? g.z : p.z);
    const endX = gates[gates.length - 1].x + 30;
    // --- lights on the route row (gates come from city.lightsPoles — same source) ---
    const lights = [];
    let rl = null;
    try { rl = (GH.addons || []).find((a) => a && a.id === 'redlight'); } catch (e) { rl = null; }
    const now = (GH.traffic && GH.traffic.time) || 0;
    if (rl && typeof rl.nearList === 'function' && typeof rl.light === 'function') {
      let list = [];
      try { list = rl.nearList() || []; } catch (e) { list = []; }
      if (pol._lwG !== gates) { pol._lwG = gates; pol._lw = {}; }  // fresh mission: forget learned phases
      for (let k = 0; k < list.length; k++) {
        const L = rl.light(list[k]);
        if (!L || Math.abs(L[1] - rowZ) > 16 || L[0] < p.x - 14 || L[0] > endX) continue;
        const key = L[0].toFixed(1) + ':' + L[1].toFixed(1);
        let e = pol._lw[key];
        if (!e) e = pol._lw[key] = { s: L[2], t0: now };           // first sight: assume the phase just started
        else if (e.s !== L[2]) { e.s = L[2]; e.t0 = now; }         // saw the switch: countdown is real from here
        let secs = L[3];
        if (!(secs >= 0)) secs = (e.s >= 0 && e.s <= 2) ? Math.max(0, DUR[e.s] - (now - e.t0)) : -1;
        lights.push({ x: L[0], z: L[1], s: e.s, secs: secs });
      }
    } else if (GH.traffic && typeof GH.traffic.lightsAt === 'function') {
      try {                                                         // no addon: probe the row, state only
        for (let x = p.x + 12; x <= endX; x += 15) {
          const s = GH.traffic.lightsAt(x, rowZ, 9);
          if (s) lights.push({ x: x, z: rowZ, s: st3(s), secs: -1 });
        }
      } catch (e) { /* no traffic system: gate fallback below */ }
    }
    // never exceed 4 m/s within 13 m of a red OR amber pole (redlight detection
    // needs >4; amber is red 3 s later and spawn-adjacent poles sit inside the
    // 9 m sphere at launch — LOI #10 R4/R6 spawn toast)
    let nearRed = false;
    for (let k = 0; k < lights.length && !nearRed; k++) {
      const Lk = lights[k];
      if (Lk.s === 2 || Lk.s === 1) {
        const dz = (Lk.z != null ? Lk.z : rowZ) - p.z;
        if ((Lk.x - p.x) * (Lk.x - p.x) + dz * dz < 169) nearRed = true;
      }
    }
    // nearest light ahead on the row
    let t = null;
    for (let k = 0; k < lights.length; k++) if (lights[k].x > p.x - 2 && (!t || lights[k].x < t.x)) t = lights[k];
    if (!t && g.x > p.x + 2) {                                      // fallback: the gate's own light
      let s = null;
      try { s = GH.traffic && GH.traffic.lightsAt(g.x, g.pz != null ? g.pz : g.z, 8); } catch (e) {}
      if (s) t = { x: g.x, s: st3(s), secs: -1 };                   // null => gate has no light: cruise on
    }
    if (!t) {                                                       // nothing ahead: cruise the row east
      const a0 = wrap(Math.atan2(20, rowZ - p.z) - p.h);
      P.hold('ArrowLeft', a0 > 0.06); P.hold('ArrowRight', a0 < -0.06);
      P.hold('ArrowUp', v < (nearRed ? 3.5 : 13)); P.hold('ArrowDown', 0);
      return;
    }
    const d = t.x - p.x;
    // a real rider brakes for the vehicle in front instead of ramming it
    let ahead = 99;
    if (GH.traffic && GH.traffic.probe) for (let k = 3; k < 22 && ahead === 99; k += 1.5) if (GH.traffic.probe(p.x + k, p.z, 1.3).n) ahead = k;
    if (ahead < 4 + v * 0.9) {
      const a1 = wrap(Math.atan2(8, rowZ - p.z) - p.h);
      P.hold('ArrowLeft', a1 > 0.06); P.hold('ArrowRight', a1 < -0.06);
      const vt = Math.max(1.2, (ahead - 3) * 0.8);
      P.hold('ArrowUp', v < vt); P.hold('ArrowDown', v > vt + 0.8);
      return;
    }
    // --- commit? arrive with >= 2.5 s of green left; amber only if it can be beaten ---
    let go = false, toGreen = 0;
    if (t.s === 0) {
      go = (t.secs >= 0) ? (t.secs >= d / 13 + 2.5) : (d < 8);
      toGreen = go ? 0 : (t.secs >= 0 ? t.secs + 12 : 12);
    } else if (t.s === 1) {
      go = (d < 8) || (t.secs >= 0 && d <= Math.max(v, 4) * Math.max(t.secs, 0.3) * 0.9);
      toGreen = (t.secs >= 0 ? t.secs : 3) + 12;
    } else if (t.s === 2) {
      toGreen = (t.secs >= 0) ? t.secs : 12;
    } else {
      toGreen = 8;                                                  // unknown state: mid-cycle guess
    }
    // --- steer along the row (look-ahead point toward the next gate, never behind us) ---
    const la = Math.max(p.x + 4, Math.min(g.x, p.x + 5 + v * 0.55));
    const a = wrap(Math.atan2(la - p.x, rowZ - p.z) - p.h);
    P.hold('ArrowLeft', a > 0.06); P.hold('ArrowRight', a < -0.06);
    if (go) {
      const cap = nearRed ? 3.5 : (d < 40 ? 7 : 13);
      P.hold('ArrowUp', v < cap); P.hold('ArrowDown', 0);
      return;
    }
    if (d >= 16) {
      // pace to arrive ~1.5 s into the next green; floor 1.0 keeps spd above stopSpd 0.5
      const vt = Math.min(nearRed ? 3.5 : (d < 40 ? 7 : 13), Math.max(1, (d - 10) / Math.max(1.5, toGreen + 1.5)));
      P.hold('ArrowUp', v < vt); P.hold('ArrowDown', v > vt + 1.5);
      return;
    }
    // crawl up to the line like a rider waiting for green: rocking back and
    // forth passes through zero speed and counts as a stop
    P.hold('ArrowUp', v < 0.8); P.hold('ArrowDown', v > 1.6);
  };

  // m15 target is phase-aware (LOI #65): #56 added a physical pickup phase — the
  // beacon sits at the date spot and the ring/affection stay frozen until she
  // boards (story_ch3.js tick). Driving s.wps[s.i] first (always set at init)
  // orbited the first lake waypoint ~110 m from the pickup beacon forever (R36
  // ch3m15 attempt 1: CAT_WALL sim=440.8, phase frozen at 'pickup'). Same shape
  // as ch1.js taxi_map (pickPhase ? s.pick : ...): pickup -> beacon b[0], ride ->
  // the ring waypoint as before. P.drive's D<25 bleed (v <= 2 + 0.3*D) is already
  // under the boarding gate's speed<10 well inside the 13 m radius; a schema
  // without st.phase (pre-#56 tree) keeps the old behaviour unchanged.
  pol.ch3_date = (c, o) => {
    o.pick = (dlg) => Math.min(0, ((dlg && dlg.ch) || []).length - 1);
    if (!mounted()) return;
    const s = c.st, b = P.beacons();
    const t = s.phase === 'pickup' ? (b[0] || s.pick || P.pos())
      : (s.goal || b[0] || P.pos());
    if (s.phase === 'ride' && s.goal && s.goal.ice) {
      const p = P.pos();
      if (Math.hypot(t.x - p.x, t.z - p.z) < 11) {
        P.relAll();
        if (Math.abs(p.s || 0) > 1) P.hold('Space', 1); else P.tap('KeyB');
        return;
      }
    }
    P.drive(t, 10, -1);
  };
  // m14 "Giọng nói trong sương" (ch3_fog): 2-leg half-lake ride in fog (code139
  // shortened it from 4 legs). Beacon-driven as before; two new reads on the
  // mission state: (a) the strange-voice fork dialog has 2 choices and pilot's
  // default picker is random over 3 keys — a missing Digit3 key would loop the
  // dialog forever, so pin o.pick to 0 (trust the familiar voice, no detour);
  // (b) the scripted oncoming car (st.car {x,z}) is a prop with no physics, but
  // a polite rider slows for it: cap 7 m/s within 45 m, 4 m/s within 18 m.
  // This type had NO policy, so the generic `_` ran o.max=13 flat out — against
  // the voice's own "đi chậm thôi nhé". The lake ring's traffic mixes cyclos and
  // buses (2.9–9.9 m/s) and cars that queue at red lights; a flat-out rider
  // closes them at 11–14 m/s and keeps fault='player' (32_vehicles.js applyImpact:
  // closing > 5.5 m/s costs (v−5)×1.7 HP → 10–14 per hit). code132 probe log:
  // 8 hits between 62–174 s ≈ 100 HP → hp 0 on leg 4 (code127's two deaths
  // around (-290,-908)). Fog density is NOT the cause (every hit was kind=vehicle
  // on the road graph) and hunger is NOT the cause (fed 83–99; life.js already
  // blocks the HP drain inside missions). Fix = ride the way the voice asks:
  // cruise 11, but yield to what is actually on the road — red/amber ahead:
  // creep/stop; slow or stopped same-direction vehicle ahead: match its speed
  // with a braking margin. Route, waypoints and fog are untouched. Bad play
  // keeps the old flat-out behaviour (it must still be able to fail).
  pol.ch3_fog = (c, o) => {
    if (!mounted()) return;
    o.pick = o.pick || (() => window.NHANH | 0);   // (NHANH=1: test the wrong voice) fork 2 choices: always the familiar voice
    const b = P.beacons();
    if (!b.length) { P.relAll(); return; }
    const p = P.pos();
    b.sort((m, n) => Math.hypot(m.x - p.x, m.z - p.z) - Math.hypot(n.x - p.x, n.z - p.z));
    let want = o.bad ? 13 : 11;
    if (!o.bad) {
      const sc = c.st;                      // oncoming car prop: slow and let it pass
      if (sc && sc.car) {
        const dc = Math.hypot(sc.car.x - p.x, sc.car.z - p.z);
        if (dc < 45) want = Math.min(want, dc < 18 ? 4 : 7);
      }
      const fx = Math.sin(p.h || 0), fz = Math.cos(p.h || 0);
      const T = GH.traffic;
      // lights on our axis ahead: sample two points down the heading
      try {
        for (const L of [16, 34]) {
          const s = T.lightsAt(p.x + fx * L, p.z + fz * L, 9, fx, fz);
          if (s === 'red') want = Math.min(want, L < 20 ? 0 : 4);
          else if (s === 'amber') want = Math.min(want, 5);
        }
      } catch (e) { /* no traffic addon */ }
      // vehicles ahead (dbgE is the test-hook road graph). Same direction:
      // follow at max(their speed, gap-based brake budget — steep slope so the
      // brake deadband in P.drive still bites). Crossing traffic (dot ~ 0)
      // at junctions caused the two leg-1 hits in the first probe (rel 11.0
      // and 8.6 at (-709,-274)/(-753,-290)): creep within 20 m. Head-on
      // traffic is skipped — it passes on the left. |lat|>4 skips parallel
      // paths beside the ring road.
      try {
        const E = T.dbgE, rx = Math.cos(p.h || 0), rz = -Math.sin(p.h || 0);
        for (const arr of [T.cars, T.buses, T.cyclos, T.scooters]) {
          for (const v of arr) {
            const dx = v.x - p.x, dz = v.z - p.z, d = Math.hypot(dx, dz);
            if (d > 34 || d < 0.01) continue;
            if (Math.abs(dx * rx + dz * rz) > 4) continue;
            const e = E && E[v.edge]; if (!e) continue;
            const dot = (e.ux * v.dir) * fx + (e.uz * v.dir) * fz;
            if (dot > 0.25) want = Math.min(want, Math.max(v.cur || 0, Math.max(0, d - 6) * 1.6));
            else if (dot > -0.25 && d < 20) want = Math.min(want, 5);
          }
        }
      } catch (e) { /* keep cruising */ }
    }
    P.drive(b[0], Math.max(0, want), 2);
  };
})();