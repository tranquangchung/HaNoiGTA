// ch11_53 "Cat duoi" bot: flee the nearest pursuer, prefer alley mouths
// (cars can't follow alleys, heli loses the fix). o.bad = sloppy: crawl
// straight and stop at random so the pin timer catches it.
(() => {
  const P = window.PILOT, pol = P.policy, GH = window.GH;
  const mounted = () => { const s = GH.player.state; if (s.vehicle && !s.onFoot) return true; P.mount(); return false; };
  // Project onto the nearest road EDGE (not its end node — snapping to the
  // junction can flip the target behind us and steer straight into the
  // chaser). route() projects off-graph targets itself, so alleys pass fine.
  const proj = (x, z) => {
    const R = GH.city.roads, r = R.nearest(x, z);
    if (!r || !r.edge) return { x, z };
    const A = R.nodes[r.edge.a], B = R.nodes[r.edge.b];
    const dx = B.x - A.x, dz = B.z - A.z, L2 = dx * dx + dz * dz || 1;
    let t = ((x - A.x) * dx + (z - A.z) * dz) / L2; t = Math.max(0, Math.min(1, t));
    return { x: A.x + dx * t, z: A.z + dz * t };
  };
  // distance from a point to the nearest road EDGE — big = target is inside a
  // building block, so route() has to wrap around and drive() crawls through
  // the turn (|a|>0.9 -> v=3) while the chaser (24.5 m/s) closes. diag12:
  // after every respawn the bot spent 3-4s crawling at v=5-6 and got re-seen.
  const offRoad = (x, z) => {
    const R = GH.city.roads, r = R.nearest(x, z);
    if (!r || !r.edge) return 0;
    const A = R.nodes[r.edge.a], B = R.nodes[r.edge.b];
    const dx = B.x - A.x, dz = B.z - A.z, L2 = dx * dx + dz * dz || 1;
    let tt = ((x - A.x) * dx + (z - A.z) * dz) / L2; tt = Math.max(0, Math.min(1, tt));
    return Math.hypot(x - (A.x + dx * tt), z - (A.z + dz * tt));
  };
  // nearest of core chasers + own cars + heli (live state lives in c.st)
  const threat = (st) => {
    const p = P.pos(); let bx = 0, bz = 0, bd = 1e9;
    for (const c of (st.P && st.P._chasers) || []) {
      if (c.mode === 'out') continue;
      const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; bx = c.x; bz = c.z; }
    }
    for (const u of st.cars || []) { const d = Math.hypot(u.x - p.x, u.z - p.z); if (d < bd) { bd = d; bx = u.x; bz = u.z; } }
    const h = st.heli; if (h && h.on) { const d = Math.hypot(h.x - p.x, h.z - p.z); if (d < bd) { bd = d; bx = h.x; bz = h.z; } }
    return { x: bx, z: bz, d: bd };
  };
  // Traffic avoidance: ramming a car at 20 m/s costs -15..-25 hp and DEATH
  // fails the mission (diag 2027-01-01: dead:true -> play FAILED). Cars/buses
  // never enter alleys, so alleys are free — out on the main roads the bot has
  // to steer around them. NEAR = vehicles within 32m, refreshed every frame
  // (a few hundred distance checks, cheap).
  let NEAR = [];
  const collectV = (p) => {
    NEAR.length = 0;
    const T = GH.traffic; if (!T) return;
    for (const list of [T.cars, T.buses, T.scooters, T.cyclos]) {
      if (!list) continue;
      for (const v of list) {
        const d = Math.hypot(v.x - p.x, v.z - p.z);
        if (d < 32) NEAR.push(v);
      }
    }
  };
  const vNear = (x, z) => {
    let b = 1e9;
    for (const v of NEAR) { const d = Math.hypot(v.x - x, v.z - z); if (d < b) b = d; }
    return b;
  };
  const S = { t: null, n: 0, thd: -1, losses: 0 };   // retarget hysteresis
  pol.ch11_catuidui = (c, o) => {
    if (!mounted()) return;
    const st = c.st || {}, p = P.pos(), th = threat(st);
    collectV(p);
    if (o.bad) { // sloppy: slow crawl straight ahead, random stands -> pinned
      if (Math.random() < 0.02) { P.relAll(); return; }
      P.drive(proj(p.x + Math.sin(p.h) * 25, p.z + Math.cos(p.h) * 25), 7, 4);
      return;
    }
    let max = o.max || 20;                // xe máy đỉnh 22.2 m/s (34_police.js:294)
    // Brake for a head-on ONLY on the street, and only for cars/buses (the
    // -15/-25 hp rammers). diag9: braking for scooters in an alley dropped the
    // bot to v=1.9 while the chaser closed 55m->16m in 4s — cars can't enter
    // alleys at all, so in an alley full throttle is always correct.
    // bot10-12: 5/9 deaths were crashes (32_vehicles.js:657 — >5.5 m/s hit at
    // top speed costs ~29 hp, 4 hits = dead). At 22 m/s a 10m lookahead is
    // ~0.5s of reaction — scan 12/24/36m ahead instead; the cap scales with
    // how close the threat is. Getting PINNED is now cheap (resume keeps the
    // cumulative timer), dying is not — so trade speed for hp freely.
    const hp = (GH.player.state && GH.player.state.health) || 100;
    const alNow = !!(st.W && st.W.inAlley && st.W.inAlley(p.x, p.z));
    if (!alNow) {
      const sh = Math.sin(p.h), ch = Math.cos(p.h);
      const RR = hp < 45 ? 9 : 6.5;       // low hp: wider berth
      for (const [dist, cap] of [[12, 10], [24, 14], [36, 17]]) {
        const fx = p.x + sh * dist, fz = p.z + ch * dist;
        for (const v of NEAR) {
          if (v.kind !== 'car' && v.kind !== 'bus') continue;
          if (Math.hypot(v.x - fx, v.z - fz) < RR) { max = Math.min(max, cap); break; }
        }
      }
    }
    S.n++;
    // just respawned after a loss: the old target may point back at the
    // chasers — drop it and re-pick from the current heading
    if (S.losses !== (st.losses || 0)) { S.losses = st.losses || 0; S.t = null; }
    const reached = S.t && Math.hypot(S.t.x - p.x, S.t.z - p.z) < 9;
    // retarget every ~20 frames or when the target is reached — retargeting on
    // threat-distance changes oscillates (the chaser closes ~15 m/s, so the
    // trigger fires every frame and the lookahead never settles)
    if (!S.t || reached || S.n % 20 === 0) {
      S.n = 0; S.thd = th.d;
      let t;
      const W = st.W;
      {
        const inA = (x, z) => !!(W && W.inAlley && W.inAlley(x, z));
        const cov = (x, z) => !!(W && W.losClear && !W.losClear(th.x, th.z, x, z));
        // diag9: the bot kept fleeing to the OQ box rim (x~878 / z~-60) and got
        // cornered there at v=0.3..5 while the chaser closed in. Prefer interior
        // points: alleys and cover only exist inside the quarter anyway.
        const OQB = { x0: 320, x1: 878, z0: -618, z1: -60 }, M = 20;
        const edgePen = (x, z) => {
          let pen = 0;
          if (x < OQB.x0 + M) pen += OQB.x0 + M - x;
          if (x > OQB.x1 - M) pen += x - (OQB.x1 - M);
          if (z < OQB.z0 + M) pen += OQB.z0 + M - z;
          if (z > OQB.z1 - M) pen += z - (OQB.z1 - M);
          return pen * 20;
        };
        // Finisher: ram a hàng quán stall when the chaser is on our tail.
        // tro_catuidui.topple(): hitting it >4 m/s stuns everyone within 5.5m
        // for 2.2s — ~45m of gap at full throttle, enough to reach an alley.
        // Aim 12m PAST the stall: drive() caps v under 25m from the target and
        // we must still be >4 m/s at the impact point.
        let ob = null, obd = 1e9;
        for (const o of st.obs || []) {
          if (o.topped) continue;
          const d = Math.hypot(o.x - p.x, o.z - p.z);
          if (d < obd) { obd = d; ob = o; }
        }
        if (ob && obd < 60 && th.d < 12) {
          const ux = (ob.x - p.x) / obd, uz = (ob.z - p.z) / obd;
          t = proj(ob.x + ux * 12, ob.z + uz * 12);
        } else {
          // diag10: a fan centered on "away from the chaser" picked U-turns at
          // v~20 -> drive() drops to v=3 whenever the heading error >0.9 rad and
          // the chaser (24.5 m/s, +6 closeIn) pinned us within seconds. Center
          // the fan on the CURRENT HEADING instead: speed is life, and the
          // alley/LOS bonuses plus a toward-chaser penalty still push us away.
          // Stickiness vs the previous target kills the 20-frame oscillation.
          const wrap0 = (x) => Math.atan2(Math.sin(x), Math.cos(x));
          const chDir = Math.atan2(th.x - p.x, th.z - p.z);
          const curDir = S.t ? Math.atan2(S.t.x - p.x, S.t.z - p.z) : p.h;
          // diag11: with the chaser 60-87m behind the bot coasted STRAIGHT and
          // re-acquired before t=30 — hidden never reached 10. Seek alleys/cover
          // at all times (weaker bonus when far); away-from-chaser penalties
          // only when actually threatened.
          const close = th.d < 55;
          // bot13-15: wins all landed at t=30-44; the runs that survived past
          // t=50 (cars join, spot radius 40m) never reached hidden=10. Once
          // t>=25 the win is one 10s hide away — crank alley/cover bonuses so
          // the bot camps alleys instead of dancing on main streets.
          const winRace = (st.t || 0) >= 25;
          const AB = winRace ? 700 : (close ? 500 : 220);
          const CB = winRace ? 400 : 250, SB = winRace ? 600 : 300;
          let bs = -1e9; t = null;
          for (let i = 0; i < 9; i++) {
            const a = p.h + (i - 4) * 0.25;
            const sa = Math.sin(a), ca = Math.cos(a);
            const q1x = p.x + sa * 25, q1z = p.z + ca * 25;
            const q2x = p.x + sa * 50, q2z = p.z + ca * 50;
            // diag11 D24-D31: a 50m lookahead could not see the alley dead-end
            // at the OQ rim (z~-618) — the bot ran the full length and got
            // pinned. q3 (80m) spots the wall before we commit; an alley that
            // ends between q2 and q3 is a T-junction guess, penalise lightly.
            const q3x = p.x + sa * 80, q3z = p.z + ca * 80;
            const toCh = Math.abs(wrap0(a - chDir));
            const s = (inA(q1x, q1z) ? AB : 0) + (inA(q2x, q2z) ? AB : 0)
              + (cov(q1x, q1z) ? CB : 0) + (cov(q2x, q2z) ? CB : 0)
              + Math.min(vNear(q1x, q1z), 14) * 20 + Math.min(vNear(q2x, q2z), 14) * 40
              - Math.min(offRoad(q1x, q1z), 25) * 10 - Math.min(offRoad(q2x, q2z), 30) * 14
              + (alNow ? (inA(q1x, q1z) ? SB : 0) + (inA(q2x, q2z) ? SB : 0) : 0)
              - edgePen(q2x, q2z)
              - (inA(q2x, q2z) && !inA(q3x, q3z) ? 250 : 0)
              - (q3x < OQB.x0 - 10 || q3x > OQB.x1 + 10 || q3z < OQB.z0 - 10 || q3z > OQB.z1 + 10 ? 500 : 0)
              - Math.abs(i - 4) * 50
              + (close ? (toCh < 0.9 ? -500 : 0) - (toCh < 1.8 ? 150 : 0)
                : (th.d < 85 && toCh < 0.7 ? -300 : 0))
              - Math.abs(wrap0(a - curDir)) * 200
              + (i === 4 ? 80 : 0);
            if (s > bs) { bs = s; t = proj(q2x, q2z); }
          }
        }
        S.t = t;
      }
    }
    if (S.t) P.drive(S.t, max, 4);
    // diag hook: where are we, in an alley?, where are we headed
    GH.__dbg = { x: p.x | 0, z: p.z | 0, h: +p.h.toFixed(2), v: +p.s.toFixed(1), max: max,
      al: !!(st.W && st.W.inAlley && st.W.inAlley(p.x, p.z)),
      tgt: S.t ? { x: S.t.x | 0, z: S.t.z | 0 } : null,
      th: { x: th.x | 0, z: th.z | 0, d: th.d | 0 } };
  };
})();