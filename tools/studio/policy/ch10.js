// How a competent (and a careless) player rides the chapter 10 missions.
// GOOD runs follow the mission rules; BAD runs (o.bad) break them on purpose.
(() => {
const P = window.PILOT, pol = P.policy;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const mounted = () => { const s = GH.player.state; if (s.vehicle && !s.onFoot) return true; P.mount(); return false; };
let lanBack = false; // m46: Lan blocks the first yes — step past 10 m (tick re-arms st.at), then commit to the re-ask

// farNode(pts): road node maximizing the min distance to pts — the BAD "run away" spot.
const farNode = (pts) => {
  const ns = GH.city.roads.nodes; let best = null, bd = -1;
  for (const n of ns) { let m = 1e9; for (const p of pts) { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < m) m = d; } if (m > bd) { bd = m; best = n; } }
  return best;
};

// m46 team — visit every member, answer each pitch correctly (PICK); Lan
// sulks on the first yes: back off >10 m so the game re-arms, then re-ask.
// BAD never approaches anybody and lets the clock run out.
pol.ch10_team = (c, o) => {
  const st = c.st;
  if (st.asking) return;
  if (!mounted()) return;
  const p = P.pos(), pts = st.members;
  if (o.bad) { P.drive(farNode(pts), 9, 3); return; }
  const un = pts.filter((m) => !st.joined[m.key]);
  if (!un.length) return;
  un.sort((a, b) => dist(p, a) - dist(p, b));
  const m0 = un[0], d = dist(p, m0);
  // Lan re-arm is ONE-WAY: once past 15 m (tick resets st.at.lan at >10 m) the
  // policy commits to walking back — the old flee/approach oscillation (14↔25 m)
  // never re-entered talkR=4, so asking stayed false and the clock ran out.
  const lanM = pts.find((m) => m.key === 'lan'), dL = lanM ? dist(p, lanM) : d;
  if (st.lanMad && lanM && !st.joined.lan) lanBack = lanBack || dL >= 15; else lanBack = false;
  if (st.lanMad && m0.key === 'lan' && !st.joined.lan && !lanBack) {
    const ux = dL > 0.5 ? (p.x - lanM.x) / dL : 1, uz = dL > 0.5 ? (p.z - lanM.z) / dL : 0;
    P.drive({ x: lanM.x + ux * 40, z: lanM.z + uz * 40 }, 9, 3); // radially away: re-arm the ask
    return;
  }
  P.drive(m0, 8, 2);
};

// m47 lawful — any impact closing faster than 1 m/s is an instant lawFail
// ("Va chạm rồi — bị dừng kiểm tra!"), and applyImpact IGNORES contacts at
// <= 1.0 m/s. So the GOOD rider never brakes to a standstill (stopping in the
// lane then restarting is how you get clipped): cars ahead get a 0.9 m/s
// nudge-crawl — free contact — under a TRUE-GAP car-following curve. The old
// boolean forward probe (9 m ahead, r5.5) was blind to cars closer than ~3.5 m;
// the value probes at 8/18 m (299c7be7) were still ambiguous: |8-d| read a car
// 2-3 m ahead as 5-6 m — a FASTER tier than a car at 4 m — so speed inverted at
// close range (attempt 6: spawn car, closing 1.5, dead at 9 s with no crawl
// trace ever firing). traffic.probe's nearest is the global min distance from
// the probe point (r is not a cutoff), so probing from 20 m ahead yields the
// true gap = 20 - nearest for any car 0-20 m ahead; v = 0.8 + (gap-3)*0.6 keeps
// the stopping distance below the gap at every point (a≈3.5 m/s² + lag), so
// even a sudden cut-in cannot produce a >1.0 closing contact. A rear probe
// traces cars 8-15 m behind. Flanks (±8/±16 m) cap speed for cross traffic at
// intersections instead of stopping (stopping in the lane is how you get
// clipped from behind). Plus an intersection cap near
// reached cps, a ped cone crawl under the 1.4 m/s run-over threshold (walker
// positions recomputed from w.th/w.off or w.axis/w.s/w.fixed like 33_crowd.js)
// and the red-light crawl < 4. Base 11 (< maxSpd 18). A fatal impact ends the
// run inside its own step, before the next policy tick — so GH.state.impact is
// also read from a chained hud.toast hook: the mission's fail toast fires in
// the same tick that wrote the impact, and the hook always logs what was hit.
// BAD guns it at 26 and speeds.
let m47imp = null, m47car = 0, m47last = -99, m47hook = 0;
const m47log = () => {
  const im = GH.state && GH.state.impact;
  if (im && im !== m47imp) {
    m47imp = im;
    P.trace.push('  m47 IMP ' + im.kind + ' v' + im.speed.toFixed(1) + ' @' + im.x.toFixed(0) + ',' + im.z.toFixed(0) + ' ' + (P.simT || 0).toFixed(0) + 's');
  }
};
pol.ch10_lawful = (c, o) => {
  if (!mounted()) return;
  const st = c.st;
  if (!m47hook && GH.hud && GH.hud.toast) {
    m47hook = 1;
    const h = GH.hud, t0 = h.toast;
    h.toast = function () { m47log(); return t0.apply(h, arguments); };
  }
  m47log();
  if (st.won || st.i >= st.cps.length) return;
  const p = P.pos();
  if (o.bad) { P.drive(st.cps[st.i], 26, 2); return; }
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  const tr = GH.traffic;
  let red = false;
  if (tr && tr.lightsAt) {
    for (const pr of [[0, 3], [10, 5], [22, 6], [36, 6]]) {
      if (tr.lightsAt(p.x + fx * pr[0], p.z + fz * pr[0], pr[1]) === 'red') { red = true; break; }
    }
  }
  const nd = (x, z, r) => (tr && tr.probe ? tr.probe(x, z, r).nearest : 99);
  const crawl = (why) => {
    if (m47car < 10 && (P.simT || 0) - m47last > 3) { m47car++; m47last = P.simT || 0; P.trace.push('  m47 CRAWL ' + why + ' ' + p.x.toFixed(0) + ',' + p.z.toFixed(0) + ' s' + p.s.toFixed(1)); }
  };
  // Red light = FULL stop, not the old 2 m/s crawl: R5's m47 kill was a cross
  // car ramming the crawling player at an intersection (v2.0, 1 m moved in 3 s).
  // A stopped rider takes at most free <=1.0 nudges; a creeping one gets hit.
  let max = red ? 0 : 11;
  if (red) crawl('red');
  // True-gap car-following forward + flank caps (see header for the geometry).
  const rx = Math.cos(p.h), rz = -Math.sin(p.h); // flank vector
  let gapF = 99;
  if (tr && tr.probe) {
    const pf = tr.probe(p.x + fx * 20, p.z + fz * 20, 1).nearest;
    if (pf < 20) gapF = Math.max(0, 20 - pf);
    if (tr.probe(p.x - fx * 15, p.z - fz * 15, 1).nearest < 7) crawl('rear');
  }
  if (gapF < 99) max = Math.min(max, Math.max(0.8, 0.8 + (gapF - 3) * 0.6));
  if (gapF < 8) crawl('gap' + gapF.toFixed(0));
  const ndS = Math.min(nd(p.x + rx * 8, p.z + rz * 8, 5), nd(p.x - rx * 8, p.z - rz * 8, 5),
    nd(p.x + rx * 16, p.z + rz * 16, 6), nd(p.x - rx * 16, p.z - rz * 16, 6));
  if (ndS < 5) max = Math.min(max, 3); // cross traffic alongside: slow and let it pass
  else if (ndS < 12) max = Math.min(max, 6);
  for (let k = Math.max(0, st.i - 1); k <= st.i; k++) { // intersections: current/just-passed cp
    if (dist(p, st.cps[k]) < 22) { max = Math.min(max, 8); break; }
  }
  const cr = GH.crowd;
  if (cr && cr.walkers) {
    let pd = 1e9;
    for (const w of cr.walkers) {
      if (w.downT > 0) continue;
      const wx = w.ring ? Math.cos(w.th) * (260 + w.off) : (w.axis === 'z' ? w.s : w.fixed);
      const wz = w.ring ? Math.sin(w.th) * (220 + w.off) : (w.axis === 'z' ? w.fixed : w.s);
      const dx = wx - p.x, dz = wz - p.z, d = Math.hypot(dx, dz);
      if (d < pd && d < 13 && (dx * fx + dz * fz) / (d || 1) > 0.5) pd = d;
    }
    if (pd < 8) max = Math.min(max, 1.0);
    else if (pd < 13) max = Math.min(max, 3);
  }
  P.drive(st.cps[st.i], max, 2);
};

// m48 drop — ride the four absolute checkpoints on the scooter; BAD loiters
// far away until the clock dies.
pol.ch10_drop = (c, o) => {
  if (!mounted()) return;
  const st = c.st;
  if (st.won || st.i >= st.cps.length) return;
  if (o.bad) { P.drive(farNode(st.cps), 9, 3); return; }
  P.drive(st.cps[st.i], 12, 2);
};

// m49 cheer — loiter at the beer table (stopR 2 < talkR 4) and let the beat
// hold stack up; BAD sits far away and misses every beat.
pol.ch10_cheer = (c, o) => {
  if (!mounted()) return;
  const st = c.st;
  if (o.bad) { P.drive(farNode([{ x: st.tx, z: st.tz }]), 9, 3); return; }
  P.drive({ x: st.tx, z: st.tz }, 6, 2);
};

// m50 chase — ride the checkpoint run staying on route. On the last cp the
// phase turns 'raise': creep fully inside the deck zone (x >= 995, contact can
// land at x ~ 990) then HARD stop — the win needs speed < 0.6 held 2.5 s, but
// drive()'s v-curve keeps a scooter circling at 1-3 m/s near its target, so
// raise needs manual braking (KeyS/Space) and a full release once stopped.
// Coast past x 1325 is an instant lawFail, hence the slow final approach.
// BAD is checked first (flees even in raise: hold never fills, clock drains,
// 3x off-route — BAD can never win).
pol.ch10_chase = (c, o) => {
  if (!mounted()) return;
  const st = c.st;
  if (o.bad) { P.drive(farNode(st.cps), 10, 3); return; }
  if (st.phase === 'raise') {
    const p = P.pos();
    if (p.x < 1002) { P.drive({ x: 1008, z: -160 }, 5, 1); return; } // creep into the deck
    if (p.s > 0.3) { P.hold('KeyW', 0); P.hold('KeyS', 1); P.hold('KeyA', 0); P.hold('KeyD', 0); P.hold('Space', p.s > 2); return; }
    P.relAll();
    return;
  }
  if (st.i >= st.cps.length) return;
  P.drive(st.cps[st.i], st.i === st.cps.length - 1 ? 7 : 13, 2);
};
})();