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

// m47 lawful — any impact with OUR normal velocity > 1.0 m/s is an instant
// lawFail ("Va chạm rồi — bị dừng kiểm tra!"): applyImpact (32_vehicles.js:346)
// ignores contacts at speed <= 1.0, and that speed is the player's own velocity
// along the car->player axis — a stopped rider takes free nudges from any car
// speed, a rider moving >= 2 gets "checked" even when a car rams them. Traffic
// base speeds are TUN.veh.v x 0.45-0.9 = 12.6-25.2 m/s (00_const.js:53), so an
// oncoming closing speed reaches ~36 and braking alone cannot stop in time from
// cruise. Iteration 7 = forward presence-band ladder: probe().n counts vehicles
// within r of a forward point — presence is unambiguous (a car behind never
// enters a small forward sphere; nearest-distance mirrored cars across the
// probe point and inverted speed at close range, killing attempts 4-6). Bands
// 7/17/32/55 m ahead -> caps 0/0/2.5/5, 0.6 s latch covers the inter-band
// gaps. While any band is held the drive target shifts 2.3 m RIGHT: oncoming
// traffic keeps right (latE = lat*dir, 25_traffic.js:390) and the repel at
// :404-417 pushes cars further out within 6 m, so they pass on our left with
// 4 m+ separation (contact radius 1.65 m) — the shift only works at speed, so
// it is disabled within 30 m of a cp (corner = sidewalk). Stuck >7 s behind a
// stopped vehicle in band A: creep 0.7 (free-contact speed + margin) and shift right to
// slip past. Flanks (±8/±16 m) cap side-street/cross traffic: <5 m -> 1.2 (a
// pull-out from near-standstill is free), <9 -> 3, <16 -> 6. Red = full stop
// (cross cars ram creeping riders); corner approach (cp < 26 m) -> 6 with a
// full-stop yield under 16 m when cars are near (bands hot or flank < 24 m,
// 3.5 s cap); ped cone
// crawl under the 1.4 m/s run-over threshold; base 8.5 (< maxSpd 18 law).
// Iteration 10 (clock): iteration 9 ran the FULL 240 s with zero contacts and
// zero busts - hp 100 - but timed out at 4/6, 138 m short of cp4. The safety
// system is proven; the failure is dead time, so the waits shrink: corner
// yield 8 s -> 3.5 s, stuck-vehicle hatch 7 s -> 4 s, cp approach cap 5 -> 6,
// TEL throttle 1.5 -> 1.0 s + distance-to-cp on the line. Base stays 8.5:
// the next run uses a 400-line trace buffer to measure where the clock goes.
// Iteration 11 (rear-block): iteration 10's run died at the SPAWN, 9 s in,
// IMP v2.2 - the rear probe had logged a car there at s0.0; the player then
// accelerated toward cp0 and a car caught up from behind-left (oblique ~51 deg,
// vn = the PLAYER's own normal velocity, so any rear touch at s > 1 busts -
// R6 died the same way, v3.2 @-429,120 9 s). A stopped rider takes free <=1.0
// nudges: hold at 0 while slow (< 5 m/s) with a car within ~8 m behind, until
// it passes (repel + lateral steer slip past) or 4 s burn - a queued car must
// not eat the clock. Cruise 8.5 is untouched: iteration 9's clean 240 s had no
// rear busts, the passing geometry works there.
// Iteration 12 (creep doctrine + hard brake): the impact law is fully
// decoded - 25_traffic.js:544 projects the PLAYER velocity on the contact
// normal and applyImpact (32_vehicles.js:346) ignores speed <= 1.0, and
// |vn| <= |v| always, so a rider under 1.0 m/s total speed cannot bust in
// ANY geometry. The full-stop caps were a proxy for that, paid for in dead
// time: iteration 11 logged 93/177 TEL samples at cap0 and had 3/6 cps with
// 47 s left. Now band0/1, rear-block, corner-yield and the stuck-car hatch
// creep 0.9 instead of 0 (the 0.72 bounce damping keeps post-contact speed
// under ~0.9 too); red stays a FULL stop - that one is the tick's own law
// (red && sp >= 4). The pilot's KeyS hysteresis brakes only above v+1.5,
// leaving a 0-1.5 m/s coast band with no brake authority - iteration 11 died
// there at vn 1.04, R7's v1.1 the same family - so every slow command
// (max <= 1.05) also gets a hard brake after drive(): KeyW off, Space on
// above 0.5 (hold() is exposed on PILOT; m50's manual brake proves it).
// Flank caps split by side: right keeps the pull-out ladder, left (the
// oncoming lane) only caps under 3 m - the symmetric ladder crawled the
// policy for oncoming traffic 4-8 m away in its own lane. TEL logs ndSL/ndSR
// separately now.
// Iteration 9 ramp limiter: the cap falls instantly but rises at only
// 2.5 m/s per second - iteration 8 went 5 -> 10.1 in 3 s right after a
// stop-release and met a car 5 m ahead; a ramp keeps a released gap from
// turning into a closing speed. TEL trace lines log the active cap + flank
// distance (1.5 s throttle) so the next trace reads what the policy saw. A
// fatal impact ends the run inside its own step, before the next policy tick —
// so GH.state.impact is also read from a chained hud.toast hook: the mission's
// fail toast fires in the same tick that wrote the impact. BAD guns it at 26.
let m47imp = null, m47car = 0, m47last = -99, m47hook = 0, m47band = [-99, -99, -99, -99], m47a0 = -1, m47c0 = -1, m47cap = -1, m47tel = -99, m47r0 = -1;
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
    if (m47car < 30 && (P.simT || 0) - m47last > 3) { m47car++; m47last = P.simT || 0; P.trace.push('  m47 CRAWL ' + why + ' ' + p.x.toFixed(0) + ',' + p.z.toFixed(0) + ' s' + p.s.toFixed(1)); }
  };
  // Red light = FULL stop, not the old 2 m/s crawl: R5's m47 kill was a cross
  // car ramming the crawling player at an intersection (v2.0, 1 m moved in 3 s),
  // and the tick's own law fails on red && sp >= 4. (Under 1 m/s total speed a
  // rider takes free nudges in any geometry - but creeping through a red is
  // not playing the mission.)
  let max = red ? 0 : 8.5;
  if (red) crawl('red');
  // Presence-band ladder (header): nearest occupied band wins; the 0.6 s latch
  // bridges the inter-band gaps (11-13, 22-25, 39-42 m) where no sphere is held.
  const rx = Math.cos(p.h), rz = -Math.sin(p.h); // right vector (keep-right traffic)
  let shift = 0, bandHot = false;
  if (tr && tr.probe) {
    const BANDS = [[7, 4, 0.9], [17, 5, 0.9], [32, 7, 2.5], [55, 13, 5]]; // 0.9 = creep floor: free contact (iteration 12)
    let bandK = -1;
    for (let k = 0; k < BANDS.length; k++) {
      const on = tr.probe(p.x + fx * BANDS[k][0], p.z + fz * BANDS[k][0], BANDS[k][1]).n > 0;
      if (on) { m47band[k] = P.simT || 0; if (bandK < 0) bandK = k; }
      const held = on || (P.simT || 0) - m47band[k] < 0.6;
      if (held) { max = Math.min(max, BANDS[k][2]); if (k < 2) bandHot = true; }
    }
    if (bandK >= 0) {
      crawl('band' + bandK);
      if (dist(p, st.cps[st.i]) > 30) shift = 2.3; // evasion shift; off at corners
      if (bandK === 0 && !red) {
        // Stuck behind a stopped vehicle: after 4 s creep 0.9 (under the 1.0
        // free-contact line) and slip past on the right.
        if (m47a0 < 0) m47a0 = P.simT || 0;
        else if ((P.simT || 0) - m47a0 > 4) { max = Math.min(max, 0.9); shift = 2.3; }
      } else m47a0 = -1;
    } else m47a0 = -1;
    if (tr.probe(p.x - fx * 15, p.z - fz * 15, 1).nearest < 7) crawl('rear');
    // Rear-block: a car closing from behind rams a bust above |vn| 1.0; a
    // rider creeping <= 0.9 takes it free (push-out only - vn > 0, no bounce).
    // Hold the creep while slow with a car ~8 m behind, at most 4 s (timeout).
    const rearD = tr.probe(p.x - fx * 10, p.z - fz * 10, 4).nearest;
    if (rearD < 8 && p.s < 5) {
      if (m47r0 < 0) m47r0 = P.simT || 0;
      if ((P.simT || 0) - m47r0 < 4) { max = Math.min(max, 0.9); crawl('rear-block'); }
    } else m47r0 = -1;
  }
  const ndL = Math.min(nd(p.x - rx * 8, p.z - rz * 8, 5), nd(p.x - rx * 16, p.z - rz * 16, 6));
  const ndR = Math.min(nd(p.x + rx * 8, p.z + rz * 8, 5), nd(p.x + rx * 16, p.z + rz * 16, 6));
  const ndS = Math.min(ndL, ndR);
  // Right = kerb / side-street mouths: pull-out risk keeps the full ladder.
  // Left = the oncoming lane: normal flow, 4 m+ off-centre, only a near-touch
  // matters (iteration 12 - the symmetric ladder crawled the policy for it).
  if (ndR < 5) max = Math.min(max, 1.2); // alongside / side-street mouth: near-free crawl
  else if (ndR < 9) max = Math.min(max, 3);
  else if (ndR < 16) max = Math.min(max, 6);
  if (ndL < 3) max = Math.min(max, 1.2);
  // Corner protocol: a crossed car owns the corner (iteration 7's cp0 kill was
  // a cross car at rel 2.0 mid-turn at 2-4 m/s). Yield when cars are near;
  // iteration 10 cut the window 8 s -> 3.5 s, iteration 12 creeps 0.9 through
  // it instead of a full stop - a crossing car at rel <= 0.9 is a free nudge,
  // and the 3.5 s still times the right-of-way. Approach cap 5 -> 6 (iter 10).
  let dCpMin = 1e9;
  for (let k = Math.max(0, st.i - 1); k <= st.i; k++) dCpMin = Math.min(dCpMin, dist(p, st.cps[k]));
  if (dCpMin < 26) max = Math.min(max, 6);
  if (dCpMin < 16) {
    if (bandHot || ndS < 24) { if (m47c0 < 0) m47c0 = P.simT || 0; } else m47c0 = -1;
    if (m47c0 >= 0 && (P.simT || 0) - m47c0 < 3.5) max = Math.min(max, 0.9);
    else if (m47c0 >= 0) crawl('cornerY');
  } else m47c0 = -1;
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
  // Ramp limiter: instant fall, 2.5 m/s-per-second rise (policy ticks at 1/60).
  if (m47cap < 0 || max < m47cap) m47cap = max;
  else if (max > m47cap) { max = m47cap + 2.5 / 60; m47cap = max; }
  if (max < 8.4 && (P.simT || 0) - m47tel > 1.0) {
    m47tel = P.simT || 0;
    P.trace.push('  m47 TEL cap' + max.toFixed(1) + ' ndSL' + ndL.toFixed(0) + ' ndSR' + ndR.toFixed(0) + ' d' + dCpMin.toFixed(0) + ' s' + p.s.toFixed(1) + (red ? ' RED' : ''));
  }
  const tgt = st.cps[st.i];
  if (shift) P.drive({ x: tgt.x + rx * shift, z: tgt.z + rz * shift }, max, 2);
  else P.drive(tgt, max, 2);
  // Hard brake under every slow command (iteration 12): the pilot only brakes
  // above v+1.5, so cap0/creep stops coasted through 1.5 -> 1.0 unbraked
  // (iteration 11's vn 1.04 kill; R10's v1.4 mid-route is the same family).
  // KeyW off avoids a throttle/brake fight; steering set by drive() survives
  // (m50's manual brake proves the hold-after-drive pattern).
  if (max <= 1.05 && p.s > 0.5) { P.hold('KeyW', 0); P.hold('Space', 1); }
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