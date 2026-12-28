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
// (red && sp >= 4). The pilot's ArrowDown hysteresis brakes only above v+1.5,
// leaving a 0-1.5 m/s coast band with no brake authority - iteration 11 died
// there at vn 1.04, R7's v1.1 the same family - so every slow command
// (max <= 1.05) also gets a hard brake after drive(): ArrowUp off, Space on
// above 0.5 (hold() is exposed on PILOT; m50's manual brake proves it).
// Flank caps split by side: right keeps the pull-out ladder, left (the
// oncoming lane) only caps under 3 m - the symmetric ladder crawled the
// policy for oncoming traffic 4-8 m away in its own lane. TEL logs ndSL/ndSR
// separately now.
// Iteration 13 (clock, take 2): iteration 12 ran 246.5 s with ZERO contacts
// (lastImp -1 all run, hp 100) - the impact-law doctrine works - but timed
// out at 4/6, 245 m short at ~3.6 m/s average. TEL source tags (cap + rule
// name) attribute the dead time: 44% of samples sat at cap0.9, half of them
// inside 25 m of the spawn taxi stand (cars queued around it; the escape took
// ~40 s because the cp+2.3 m shift is a ~1 deg heading change at close range
// and cannot clear a stopped car), and half in route queues where the 2.5/5
// band caps held the player at cyclo speed. Changes: base 8.5 -> 10 (the hard
// brake now covers the stopping distance the old base-10 rejection feared);
// band2 2.5 -> 4 and band3 5 -> 6.5 so a slow queue can no longer hold the
// player under 17 m of gap; corner approach 6 -> 7.5 (the <16 m yield is the
// real protection); and a squeeze pass - band A held >2.5 s means a
// stopped/slow car (a 15 m/s car clears it in <1 s), so creep 0.9 toward a
// lateral waypoint 12 m ahead on the side with more flank clearance, giving
// up after 9 s if boxed in. Every touch during the squeeze is free contact
// (<=1.0 in any geometry), so the squeeze cannot bust. Hard brake gains ArrowDown
// (m50's brake) so a band1 catch from base 10 stops inside the 17 m band.
// Iteration 9 ramp limiter: the cap falls instantly but rises at only
// 2.5 m/s per second - iteration 8 went 5 -> 10.1 in 3 s right after a
// stop-release and met a car 5 m ahead; a ramp keeps a released gap from
// turning into a closing speed. TEL trace lines log the active cap + flank
// distance (1.5 s throttle) so the next trace reads what the policy saw. A
// fatal impact ends the run inside its own step, before the next policy tick —
// so GH.state.impact is also read from a chained hud.toast hook: the mission's
// fail toast fires in the same tick that wrote the impact. BAD guns it at 26.
// Iteration 14 (pace, not safety - the doctrine is 2 clean runs / 492 s):
// iter 13 reached 5/6 at 246 s with zero contacts; TEL attributed the dead
// time to (a) sqz = 0 of 192 samples - the squeeze timer keyed on the
// instantaneous bandK === 0 and reset on every latch gap, (b) 31 'base'
// samples = the 2.5 m/s/s ramp climbing 0.9 -> 10 (~3.6 s hidden per episode),
// (c) band1's 0.9 creep for cars 12-17 m ahead that need no full creep.
// Changes: squeeze timer on the latched band0 hold, threshold 2.0 s; base
// 10 -> 12 (law maxSpd 18 far away); band ladder 3/4.5/7/8 + far band 85 m;
// ramp 2.5 -> 4; corner-yield window 3.5 -> 2.5 s. Mission parameters
// (hitR/time/maxSpd) are untouched - this is policy pacing only.
// Iteration 15 (safety): both iter-14 playtests are bit-identical (the tree
// is deterministic - traffic/city seeded) and die the same way at 12 s:
// flL/flR cap 1.2 sat in the deadband between the hard brake (<=1.05) and the
// pilot's brake (v+1.5), so a car 2 m off the flank met the player coasting at
// 2.4 (IMP v1.2, spawn family). Flank caps 1.2 -> 0.9 (the proven creep floor,
// hard-brake covered, free contact in every geometry).
// Iteration 16 (nails): iter-15 ran the full 246 s clean (zero contacts, 5/6)
// but ate a dropped patch at 150 s - flat (FLAT_V 6.0 + wobble) cost ~15-20 s
// of the ~30 s clock shortfall (4.35 vs 4.75 m/s needed). Patches are drawn on
// the road, so the policy dodges them like a real player would: patchList scan
// (16 m forward cone), 3.5 m lane-change waypoint to the flank with more
// clearance, cap 5.5/4 by range, creep-turn under 3.5 m when still aligned;
// skipped once flat (nails.js:485 - patches only bite when !flat; the
// scatterer itself is a visual mesh, no physics). Also extends m47band to 5
// slots (the band4 latch read undefined -> NaN-compare-false before its first
// hit). Mission parameters (hitR/time/maxSpd) untouched - policy pacing only.
// Iteration 17 (right-flank pull-out): iter-16 ran clean of nails (nl never
// fired) but died at 152 s on the x=-810 leg: a car 16 m off the RIGHT flank
// (kerb / side-street mouth side) pulled out while the player crossed at 12;
// cap 6 (flR6) braked it to 6.7 and the lateral graze still registered vn 1.3.
// A lateral graze scales with speed (vn ~ 0.19 x s here), so cap 3 at contact
// gives vn ~ 0.6 - free. Right ladder collapses to <5 -> 0.9, <16 -> 3
// (flR9/flR6 gone). Base 12 -> 14 pays the pace back on open road (band
// ladder + flank cap dominate near anything; maxSpd 18 keeps a 4 m margin).
// Iteration 18 (spawn-zone guard): QA tree R12 killed m47 at 12 s three times
// (deterministic, same seed): city Q5-11 unblocked the grid edges, so traffic
// now crosses the spawn corridor the Q3 tree's blocked edges kept clear. TEL
// cap3.0 flR3 ndSL6 ndSR10 s3.0 -> IMP vehicle v1.5 @-430,122: the left ladder
// only caps <3 m, the right ladder gave cap 3 at ndR10, and a lateral car met
// the crawler at vn 1.5 > 1.0 = lawFail. While still in the spawn-out (st.i 0,
// first cp >100 m out) any car within 8 m of a flank probe drops the player to
// the creep floor - at <=0.9 total speed vn <= 0.9 in every geometry (iter 12
// doctrine), so the car passes free. Open road keeps the loose left ladder
// (iter 12: symmetric caps crawled the policy for oncoming traffic 4-8 m away
// in its own lane). Inert where the spawn flanks are clear; costs nothing
// where the policy already sits at 0.9 (queue / sqz / rblk).
// Iteration 19 (surge-window guard): the spawn gate fixed the QA spawn kill
// (QA-mix run: spwn crawl held the d196->187 corridor through the exact R13
// kill zone, cp1 at 54 s, zero IMP) but both trees then died the same new
// way - marginal v1.0 contacts (rel 1.0-1.05, s_end 1.459 QA-mix @-446,-70
// 70 s / 1.356 baseline @-809,-62 128 s), each one TEL sample after an rblk
// cap. Mechanism: the cap ladder flickers 0.9 (band0/rblk/spwn) <-> 3-7.5
// (flR3/crnr) frame to frame as rearD/ndS oscillate their thresholds; the
// ramp lifts max past the 1.05 hard-brake floor in ~40 ms of any low-cap
// release, the player surges 0.3 -> 1.4, and a flank or rear car still within
// contact reach registers vn = |v| > 1.0 - a rear-end needs the player's own
// speed alone, car speed never enters vn (25_traffic.js:544). TEL's 1 s
// sampling cannot see the window. Fix = creep-floor holds: spawn (1.2 s past
// the last occupied sample), corner zone (dCpMin < 26 with any flank < 14 m -
// corY is a one-shot 2.5 s window (iter 14) and expired with cars still at
// 5-13 m in both kills), and a rate-gated rear hold (a car closing >= 2 m/s
// over the 0.25 s snapshot pins 0.9 for 1.5 s; a stopped queue car does not,
// so the iter-11 4 s timeout still frees the player). Pace payback for the
// added dead time (TEL: band0 + rblk + spwn = 62% of QA-mix samples): band1
// 3 -> 4, band2 4.5 -> 6 (stopping distance from 4/6 m/s is ~1.2/2.7 m,
// inside the next band's reach), base 14 -> 15 (the maxSpd 18 law keeps a
// 3 m margin).
// Iteration 22 (pace - rear-hold retirement, LOI #53 follow-up): the #53
// tally (21/24 WON on base 34417b79) put its three clock-expiry losses at
// 5/6 cps, 63-80 m short, with ZERO contacts (lastImp -1 in all 24 logs -
// the npc-fault excuse never had to fire). TEL attribution over the tails:
// rhold was the largest slow-sample tag - 33-50% of the last-30 sub-9.9
// samples in the failed runs, every one with band0 clear (cap() keeps the
// FIRST 0.9 tag, so an rhold-tagged sample has no car within 7 m ahead):
// dead time bought from a closing car BEHIND, road ahead open. The iter-11/19
// rear doctrine predates #53. Its bust - a rear-end registering vn = the
// player's own speed > 1.0 - is now excused: 25_traffic.js points n
// NPC->player, so vn = player speed (>= 0, separating) and vnpc = NPC speed
// (12-25 m/s) always satisfies vnpc >= 1.0 > -vn + 0.5 => fault 'npc' =>
// m47 excuses it; vn <= 1.0 never writes state.impact at all (applyImpact
// speed guard); the bounce/slow branch needs vn < 0 (player closing on the
// NPC), a geometry a rear car cannot produce; health only drains above vn 5
// (helmet x0.6) and the traffic repel held zero contacts in 24 runs. Worse,
// the hold cannot free itself: crawling at 0.9 keeps its own trigger
// (p.s < 5) true while a 12+ m/s NPC re-enters the 8 m sphere in ~0.5 s -
// inside the 1.5 s latch - so it re-arms every 0.25 s snapshot (b3r3 sat at
// s0.2-0.5 to the clock, d80). rhold + rblk removed outright (rblk never
// won a TEL sample in the 24 logs); the crawl('rear') tracer stays. Front
// ladder, sqz, flanks, corners, spawn and zone holds are player-fault
// geometries (closing on the NPC = vn < 0, fault 'player', still a bust) and
// stay exactly as they were.
let m47imp = null, m47car = 0, m47last = -99, m47hook = 0, m47band = [-99, -99, -99, -99, -99], m47a0 = -1, m47c0 = -1, m47cap = -1, m47tel = -99, m47sq = 0, m47sh = 0, m47zh = 0;
const m47log = () => {
  const im = GH.state && GH.state.impact;
  if (im && im !== m47imp) {
    m47imp = im;
    // fault= on the trace line makes the LOI #53 excuse self-evident in logs
    // (32_vehicles.js records it on state.impact; non-traffic writers default
    // it to 'player').
    P.trace.push('  m47 IMP ' + im.kind + ' v' + im.speed.toFixed(1) + ' fault=' + (im.fault || 'player') + ' @' + im.x.toFixed(0) + ',' + im.z.toFixed(0) + ' ' + (P.simT || 0).toFixed(0) + 's');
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
  // The law clock is frozen until Beo & Coy are seated: wait at their beacon.
  // Iteration 23 (rect contact): 25_traffic.js now contacts on the drawn rects —
  // longitudinal reach is car half-length 1.8 + 0.85 = 2.65 m from centre (the old
  // circle stopped at ~1.65 m). A scooter circling the pickup point on drive()'s
  // v-curve (1-3 m/s near target) met a queued car's nose at vn 1.1 > 1.0 = instant
  // lawFail (R123 kill, 3/3 @ 10 s). A stopped rider takes free nudges (vn 0), so
  // park hard inside 6 m of the beacon while the crew climbs on, then roll out.
  if (!st.crewIn && st.beo) {
    const b = P.beacons();
    if (b.length) {
      if (dist(p, b[0]) < 6) { P.hold('ArrowUp', 0); P.hold('ArrowDown', 1); P.hold('Space', p.s > 2); return; }
      P.drive(b[0], 9, 2); return;
    }
  }
  // R123 (m48's fix, same doctrine): a mid-race crash + respawn can drop the
  // crew (giveUp / respawn-wait) -- crewGate re-closes and the clock freezes
  // while this policy would keep racing to the next beacon. If any rider is
  // not seated, ride to them and park inside 6 m so they climb back on.
  if (st.crewIn && st.beo) {
    const pax = (window.__pax && window.__pax()) || [];
    let tgt = null, td = 1e9;
    for (const q of pax) {
      if (!q || q.gone || q.st === 'seat') continue;
      const d = dist(p, q.grp.position);
      if (d < td) { td = d; tgt = q.grp.position; }
    }
    if (tgt) {
      if (td < 6) { P.hold('ArrowUp', 0); P.hold('ArrowDown', 1); P.hold('Space', p.s > 2); return; }
      P.drive(tgt, 12, 2); return;
    }
  }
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
  let max = red ? 0 : 15; // base 14 -> 15 (iter 19): pace payback for the creep-floor holds; maxSpd 18 is the law limit, band ladder + flank cap dominate near anything, hard brake covers the stop
  let msrc = red ? 'red' : 'base';
  const cap = (v, tag) => { if (v < max) { max = v; msrc = tag; } };
  if (red) crawl('red');
  // Presence-band ladder (header): nearest occupied band wins; the 0.6 s latch
  // bridges the inter-band gaps (11-13, 22-25, 39-42 m) where no sphere is held.
  const rx = Math.cos(p.h), rz = -Math.sin(p.h); // right vector (keep-right traffic)
  let shift = 0, bandHot = false;
  if (tr && tr.probe) {
    const BANDS = [[7, 4, 0.9], [17, 5, 4], [32, 7, 6], [55, 13, 7], [85, 13, 8]]; // 0.9 creep floor (free contact); band1 3->4, band2 4.5->6 (iter 19): pace payback for the creep-floor holds, stopping distance from 4/6 m/s (~1.2/2.7 m) stays inside the next band's reach; far band 85 m pre-empts base
    let bandK = -1, b0held = false;
    for (let k = 0; k < BANDS.length; k++) {
      const on = tr.probe(p.x + fx * BANDS[k][0], p.z + fz * BANDS[k][0], BANDS[k][1]).n > 0;
      if (on) { m47band[k] = P.simT || 0; if (bandK < 0) bandK = k; }
      const held = on || (P.simT || 0) - m47band[k] < 0.6;
      if (held) { cap(BANDS[k][2], 'band' + k); if (k < 2) bandHot = true; }
      if (k === 0) b0held = held;
    }
    if (bandK >= 0) {
      crawl('band' + bandK);
      if (dist(p, st.cps[st.i]) > 30) shift = 2.3; // evasion shift; off at corners
    }
    // Squeeze pass (iteration 14): the timer now runs on the LATCHED band0 hold
    // (on || latch < 0.6 s), not on the instantaneous bandK === 0 — iter 13's
    // timer reset on every inter-frame gap of an intermittently occupied band,
    // so sqz never fired (TEL: 0 samples in 192). Band A held >2.0 s means a
    // stopped or crawl-speed car (a 15 m/s car clears the 7 m sphere in <1 s).
    // Creep 0.9 toward the lateral waypoint chosen below; give up after 9 s if
    // boxed in and just wait for the car to move (free contact either way).
    if (b0held && !red) {
      if (m47a0 < 0) m47a0 = P.simT || 0;
      else {
        const held = (P.simT || 0) - m47a0;
        if (held > 2.0 && m47sq !== -1) { cap(0.9, 'sqz'); m47sq = 1; }
        if (held > 9) m47sq = -1;
      }
    } else { m47a0 = -1; m47sq = 0; }
    if (tr.probe(p.x - fx * 15, p.z - fz * 15, 1).nearest < 7) crawl('rear');
    // Iteration 22: the rhold/rblk rear-hold family is retired (header) -
    // post-#53 every rear contact by a moving NPC carries fault 'npc' and
    // m47 excuses it, and the rate-gated hold could not free itself while
    // the crawl it caused kept its own trigger (p.s < 5) true. The crawl
    // tracer above still logs rear presence for the next trace read.
  }
  const ndL = Math.min(nd(p.x - rx * 8, p.z - rz * 8, 5), nd(p.x - rx * 16, p.z - rz * 16, 6));
  const ndR = Math.min(nd(p.x + rx * 8, p.z + rz * 8, 5), nd(p.x + rx * 16, p.z + rz * 16, 6));
  const ndS = Math.min(ndL, ndR);
  // Squeeze pass (iteration 13): steer toward a lateral waypoint 12 m ahead on
  // the side with more flank clearance (the cp+2.3 m shift is a ~1 deg heading
  // at this range and cannot clear a stopped car). Off near corners (kerb).
  let sqSide = 0;
  if (m47sq === 1) {
    if (dist(p, st.cps[st.i]) > 30) sqSide = ndL >= ndR ? -1 : 1;
    else m47sq = 0;
  }
  // Right = kerb / side-street mouths: pull-out risk keeps the full ladder.
  // Left = the oncoming lane: normal flow, 4 m+ off-centre, only a near-touch
  // matters (iteration 12 - the symmetric ladder crawled the policy for it).
  if (ndR < 5) cap(0.9, 'flR'); // alongside / side-street mouth: creep floor (iter 15: 1.2 sat in the deadband - hard brake covers <=1.05, pilot brakes at v+1.5, so a 1.2 cap let the player coast to 2.7 past a car 2 m away; both iter-14 runs died v1.2 @spawn that way)
  else if (ndR < 16) cap(3, 'flR3'); // iter 17: was <9->3 + <16->6; a pull-out at 16 m met the player at 6.7 and grazed vn 1.3 (iter-16 kill @-810,91). Lateral graze vn scales with speed: cap 3 -> vn ~0.6, free.
  if (ndL < 3) cap(0.9, 'flL'); // oncoming lane within 3 m: same creep floor (iter 15)
  // Corner protocol: a crossed car owns the corner (iteration 7's cp0 kill was
  // a cross car at rel 2.0 mid-turn at 2-4 m/s). Yield when cars are near;
  // iteration 10 cut the window 8 s -> 3.5 s, iteration 12 creeps 0.9 through
  // it instead of a full stop - a crossing car at rel <= 0.9 is a free nudge,
  // and the 3.5 s still times the right-of-way. Approach cap 6 -> 7.5 (iter 13).
  let dCpMin = 1e9;
  for (let k = Math.max(0, st.i - 1); k <= st.i; k++) dCpMin = Math.min(dCpMin, dist(p, st.cps[k]));
  // Spawn-zone guard (iteration 18, header): crawl-out past the taxi stand is
  // crossfire - cars pull out / cross the corridor the player escapes through.
  // Creep floor while any flank is occupied; the car passes at free contact.
  // Iteration 19: condition-held - the floor survives 1.2 s past the last
  // occupied sample so the ramp cannot lift max through the 1.05 hard-brake
  // floor (surge window) while a car is still within contact reach.
  if (st.i === 0 && dCpMin > 100 && ndS < 8) m47sh = 1.2;
  else if (m47sh > 0) m47sh -= 1 / 60;
  if (m47sh > 0) cap(0.9, 'spwn');
  // Iteration 19 corner-zone creep (header): the cp-adjacent pockets are where
  // both iter-19a kills were born (QA-mix @-446,-70 70 s, d9; baseline
  // @-809,-62 128 s, d7). corY is a one-shot 2.5 s window (iter 14) and
  // expired with cars still at 5-13 m on the flanks; flR3/crnr then ramp the
  // player back to 3-7.5 and a crosser meets the surge at vn > 1.0. Hold the
  // creep floor while any flank is < 14 m inside the 26 m corner window, plus
  // 1.2 s after it clears. Clear corner approaches (ndS >= 16) cost nothing.
  if (dCpMin < 26 && ndS < 14) m47zh = 1.2;
  else if (m47zh > 0) m47zh -= 1 / 60;
  if (m47zh > 0) cap(0.9, 'zone');
  if (dCpMin < 26) cap(7.5, 'crnr');
  if (dCpMin < 16) {
    if (bandHot || ndS < 24) { if (m47c0 < 0) m47c0 = P.simT || 0; } else m47c0 = -1;
    if (m47c0 >= 0 && (P.simT || 0) - m47c0 < 2.5) cap(0.9, 'corY'); // 3.5 -> 2.5 s (iter 14)
    else if (m47c0 >= 0) crawl('cornerY');
  } else m47c0 = -1;
  // Nail-patch avoidance (iteration 16, header): the scooter turns on a
  // 2.2-3.7 m radius at pace (tr 2.4, sf peaks at vl >= 5), so a 3.5 m
  // lane-change detour seen 16 m out completes with margin - stop-and-creep
  // cannot (0.9 m/s rotates the heading only ~25 deg/s and the creep walks
  // into the 1.7 m ring). Tiered by range; side = away from the patch,
  // flipped when a car owns that flank within 5 m.
  let nailD = -1, nailSide = 0, nailOff = 0;
  const nl = GH.nails;
  if (nl && nl.patchList && !nl.flat) {
    const pl = nl.patchList;
    for (let i = 0; i < pl.length; i++) {
      const dx = pl[i].x - p.x, dz = pl[i].z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 16 || (nailD >= 0 && d >= nailD)) continue;
      if ((dx * fx + dz * fz) / (d || 1) < 0.1) continue; // ahead of the nose only
      nailD = d; nailSide = dx * rx + dz * rz;
    }
  }
  if (nailD >= 0 && !red) {
    let away = nailSide >= 0 ? -1 : 1;
    if (away < 0 && nd(p.x - rx * 8, p.z - rz * 8, 5) < 5) away = 1;
    else if (away > 0 && nd(p.x + rx * 8, p.z + rz * 8, 5) < 5) away = -1;
    if (nailD < 3.5 && Math.abs(nailSide) < 2.2) { cap(0.9, 'nailS'); crawl('nail-stop'); nailOff = away * 9; }
    else {
      nailOff = away * 3.5;
      if (nailD < 9) cap(4, 'nailC');
      else cap(5.5, 'nail');
    }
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
    if (pd < 8) cap(1.0, 'ped');
    else if (pd < 13) cap(3, 'ped');
  }
  // Ramp limiter: instant fall, 4 m/s-per-second rise (iter 14, was 2.5 — the
  // TEL showed 31 'base' samples climbing 0.9 -> 10 at 2.5, ~3.6 s of hidden
  // time per episode; 4 still keeps a released gap from becoming a closing
  // speed against anything inside the 17 m band). Policy ticks at 1/60.
  if (m47cap < 0 || max < m47cap) m47cap = max;
  else if (max > m47cap) { max = m47cap + 4 / 60; m47cap = max; }
  if (max < 9.9 && (P.simT || 0) - m47tel > 1.0) {
    m47tel = P.simT || 0;
    P.trace.push('  m47 TEL cap' + max.toFixed(1) + ' ' + msrc + ' ndSL' + ndL.toFixed(0) + ' ndSR' + ndR.toFixed(0) + ' d' + dCpMin.toFixed(0) + ' s' + p.s.toFixed(1) + (nailD >= 0 ? ' nl' + nailD.toFixed(1) + 'o' + nailOff.toFixed(1) : '') + (red ? ' RED' : ''));
  }
  const tgt = st.cps[st.i];
  if (nailOff) P.drive({ x: p.x + fx * 12 + rx * nailOff, z: p.z + fz * 12 + rz * nailOff }, max, 2);
  else if (sqSide) P.drive({ x: p.x + fx * 12 + rx * sqSide * 3.5, z: p.z + fz * 12 + rz * sqSide * 3.5 }, max, 2);
  else if (shift) P.drive({ x: tgt.x + rx * shift, z: tgt.z + rz * shift }, max, 2);
  else P.drive(tgt, max, 2);
  // Hard brake under every slow command (iteration 12): the pilot only brakes
  // above v+1.5, so cap0/creep stops coasted through 1.5 -> 1.0 unbraked
  // (iteration 11's vn 1.04 kill; R10's v1.4 mid-route is the same family).
  // ArrowUp off avoids a throttle/brake fight; steering set by drive() survives
  // (m50's manual brake proves the hold-after-drive pattern). Iteration 13
  // adds ArrowDown (m50's brake key) so a band1 catch from base 10 stops inside
  // the 17 m band; Space only above 2 m/s (m50's threshold).
  if (max <= 1.05 && p.s > 0.5) { P.hold('ArrowUp', 0); P.hold('ArrowDown', 1); P.hold('Space', p.s > 2); }
};

// m48 drop — ride the two absolute checkpoints on the scooter. BAD = careless:
// full throttle + swerving zig-zag so the bag stack sways and spills (VIEC:
// carelessness must be able to LOSE on its own, not only on the clock).
pol.ch10_drop = (c, o) => {
  if (!mounted()) return;
  const st = c.st;
  if (st.won || st.i >= st.cps.length) return;
  if (o.bad) {
    const p = P.pos();
    const t = st.cps[Math.min(st.i, st.cps.length - 1)];
    const dx = t.x - p.x, dz = t.z - p.z;
    const L = Math.hypot(dx, dz) || 1;
    const side = (Math.floor((P.simT || 0) / 1.1) % 2) ? 1 : -1;
    const nx = (-dz / L) * side, nz = (dx / L) * side;
    P.drive({ x: p.x + dx * 0.4 + nx * 55, z: p.z + dz * 0.4 + nz * 55 }, 20, 3);
    return;
  }
  // LOI #67: crewGate freezes the 300 s clock until Beo & Coy are both seated
  // (board needs onScooter + speed<10 + dist<13) and the gold beacon sits at
  // the assembly spot until crewIn -- then it switches to cps[0]. Follow the
  // beacon while the gate is closed so the crew can climb on. Headless:
  // crewIn never flips but the beacon already tracks the cps, so this stays
  // correct.
  if (!st.crewIn) { const b = P.beacons(); if (b.length) { P.drive(b[0], 12, 2); return; } }
  // R123 fix (CAT_WALL @ cp2, 3/3): the crew can be LOST mid-run -- a crash
  // knocks the rider off, "HỒI SINH" respawns the bike far away, the walking
  // pax giveUp and trek home to the assembly spot ('wait' there). crewIn stays
  // true but crewGate re-closes and the clock freezes; the beacon still points
  // at the current cp, so nothing guided anyone back (run_m48b.log: parked at
  // cp2 for 160 s while the crew waited 700 m back). window.__pax() is the
  // registry hook for exactly this: whenever a rider is not seated, ride to the
  // nearest one and park inside 6 m (board needs speed<10 && dist<13), the same
  // doctrine as the m47 pickup wait.
  const pax = (window.__pax && window.__pax()) || [];
  if (pax.length) {
    const p = P.pos();
    let tgt = null, td = 1e9;
    for (const q of pax) {
      if (!q || q.gone || q.st === 'seat') continue;
      const d = dist(p, q.grp.position);
      if (d < td) { td = d; tgt = q.grp.position; }
    }
    if (tgt) {
      if (td < 6) { P.hold('ArrowUp', 0); P.hold('ArrowDown', 1); P.hold('Space', p.s > 2); return; }
      P.drive(tgt, 12, 2); return;
    }
  }
  P.drive(st.cps[st.i], 12, 2);
};

// m49 cheer — dismount, then walk the lap: head for the nearest undone friend
// (st.friends[i].prop.position) and tap E inside clinkR; BAD never dismounts
// and stays far, so the 120 s clock runs out with 0/4 clinks.
pol.ch10_cheer = (c, o) => {
  const s0 = GH.player.state;
  if (s0.vehicle && !s0.onFoot) { P.tapE(); return; } // dismount, the clink needs feet
  const st = c.st;
  const fr = st.friends;
  if (!fr) return;
  if (o.bad) { P.drive(farNode([{ x: st.tx, z: st.tz }]), 9, 3); return; }
  let bi = -1, bd = 1e9;
  for (let i = 0; i < fr.length; i++) {
    if (st.done[i]) continue;
    const d = dist(P.pos(), fr[i].prop.position);
    if (d < bd) { bd = d; bi = i; }
  }
  if (bi < 0) { P.relAll(); return; }
  if (bd < 2.5) { P.relAll(); P.tapE(); return; }
  P.drive({ x: fr[bi].prop.position.x, z: fr[bi].prop.position.z }, 3.2, 2);
};

// m50 chase — ride the checkpoint run staying on route. On the last cp the
// phase turns 'raise': creep fully inside the deck zone (x >= 995, contact can
// land at x ~ 990) then HARD stop — the win needs speed < 0.6 held 2.5 s, but
// drive()'s v-curve keeps a scooter circling at 1-3 m/s near its target, so
// raise needs manual braking (ArrowDown/Space) and a full release once stopped.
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
    if (p.s > 0.3) { P.hold('ArrowUp', 0); P.hold('ArrowDown', 1); P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0); P.hold('Space', p.s > 2); return; }
    P.relAll();
    return;
  }
  if (st.i >= st.cps.length) return;
  P.drive(st.cps[st.i], st.i === st.cps.length - 1 ? 7 : 13, 2);
};
})();