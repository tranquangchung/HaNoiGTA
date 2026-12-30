// How a competent (and a careless) player rides the chapter 4 missions.
// GOOD runs drive gently; BAD runs (o.bad) break the mission rules on purpose.
(() => {
const P = window.PILOT, pol = P.policy;
const mounted = () => { const s = GH.player.state; if (s.vehicle && !s.onFoot) return true; P.mount(); return false; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// farNode(pts): road node maximizing the min distance to pts — the BAD "run away" spot.
const farNode = (pts) => {
  const ns = GH.city.roads.nodes; let best = null, bd = -1;
  for (const n of ns) { let m = 1e9; for (const p of pts) { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < m) m = d; } if (m > bd) { bd = m; best = n; } }
  return best;
};

// m17 — pig wave: freeze while st.wave, otherwise cruise under 8.5 m/s.
pol.ch4_pigs = (c, o) => {
  if (!mounted()) return;
  const st = c.st;
  if (o.bad) { P.drive(st.dest, 24, 2); return; } // speed through every wave -> pigs jump
  if (st.wave) { const p = P.pos(); P.hold('ArrowUp', false); P.hold('ArrowLeft', false); P.hold('ArrowRight', false); P.hold('Space', false); P.hold('ArrowDown', p.s > 0.3); return; }
  P.drive(st.dest, 7, 2);
};

// m18 — cake holes only bite above fastSpd(7): GOOD stays ≤6.5; BAD sprints
// at dest and rams the live corridor traffic (see the branch note below).
// The corridor carries live traffic — GOOD probes 16 m and yields: a car within
// 9 m gets a TRUE stop-and-yield (command -1, real speed ~0.5, contacts free at
// any geometry), 9-16 m caps at 2.5. See the #38 note inside for the R18 root cause.
pol.ch4_cake = (c, o) => {
  if (!mounted()) return;
  const st = c.st, p = P.pos();
  if (o.bad) {
    // Careless sprint: straight at dest, 20 m/s. Holes are crossed EN ROUTE at
    // sprint speed (the only regime where they bite - fastSpd 7); never target
    // one directly: drive()'s approach decay (v = 2 + D*0.3, v = 0 inside
    // stopR) makes a hole-targeted run crawl under 7 before contact, and at
    // D<1 it parks with all keys released (the STUCK guard needs v>1) - that
    // is the R18 gate artifact: a BAD run sitting at one spot for 800 sim s
    // until TIMEOUT. The careless player's real drain is the live corridor
    // traffic: every ram >= minImp(1.5) costs 0.15 stability and resets the
    // regen clock, so the cake collapses long before dest.
    P.drive(st.dest, 20, 1);
    return;
  }
  // #38 (LOI, R18): the corridor traffic rams from behind; every ram at
  // 1.5-2.4 m/s cost 0.15 stability with no regen and the run died at ~50 s.
  // Root cause of the old "creep 1.0": drive()'s brake hysteresis (+1.5 m/s)
  // holds ArrowDown only while p.s > v+1.5, so a commanded 1.0 never dropped below
  // ~1.8 - above the 1.0 free-contact floor, so rams counted. Now: any car
  // within 9 m gets a TRUE stop-and-yield (command -1: ArrowDown holds until
  // p.s <= 0.5, ArrowUp never fires - real speed ~0.5, contacts are free at any
  // geometry); 9-16 m caps at 2.5 (the game-side minImp 1.5 + slow regen cover
  // the rest); the probe window widens 12 -> 16 m so the stop arms before contact.
  let v = 6.5;
  const pr = (GH.traffic && GH.traffic.probe) ? GH.traffic.probe(p.x, p.z, 16) : { n: 0, nearest: 99 };
  // Cars now queue at red lights, so somebody can stay within 9 m for minutes:
  // after 5 s of yielding creep past at 1.4 (below minImp 1.5) for 6 s, as a rider would.
  if (pr.n > 0 && pr.nearest < 9) {
    if (!(st.t >= pol._cakeT0) || st.t - pol._cakeT0 > 11) pol._cakeT0 = st.t;
    if (st.t - pol._cakeT0 < 5) P.drive(st.dest, -1, 2); else P.drive(st.dest, 1.4, 2);
    return;
  }
  if (pr.n > 0 && pr.nearest < 16) v = Math.min(v, 2.5);
  P.drive(st.dest, v, 2);
};

// m19 — family ride: gentle 4.8 cruise keeps the four tricks 25-35s apart,
// counter-steer through the handlebar-wrestle stage, floor it during the
// kumquat stage (needs speed >= caySpd 9); BAD rides away to timeout.
pol.ch4_family = (c, o) => {
  if (!mounted()) return;
  const st = c.st;
  if (o.bad) { P.drive(farNode([st.dest]), 9, 3); return; }
  // LOI #67: famGate freezes the clock until all three family members are
  // seated (board needs onScooter + speed<10 + dist<13) and the gold beacon
  // sits at the pickup spot until famIn -- then it switches to dest. Follow
  // the beacon while the gate is closed so the family can climb on; after
  // famIn the drive to dest continues as before. Headless: famIn never flips
  // but the beacon already tracks dest, so this stays correct.
  if (!st.famIn) { const b = P.beacons(); if (b.length) { P.drive(b[0], 6.5, 2); return; } }
  P.drive(st.dest, st.stage === 'cay' ? 10.5 : 4.8, 2);
  // em stage: hold the arrow AGAINST the lean. drive() writes the steer keys
  // every tick (last-write-wins), so these holds go AFTER it -- and must only
  // run during 'em', or the false-holds would cancel drive()'s steering.
  if (st.stage === 'em') {
    P.hold('ArrowLeft', st.emDir < 0); P.hold('ArrowRight', st.emDir > 0); st.emK = true;
  } else if (st.emK) { st.emK = false; P.hold('ArrowLeft', false); P.hold('ArrowRight', false); }
};

// m20 — minesweeper in the market: arrow keys hop cells, st.hint() is the first
// deducible step toward the back gate. GOOD paces ~1 hop/1.5s; BAD steps on cops
// on purpose until hit twice (send-back replays in place, nothing is lost), then
// finishes via hint. No fail branch exists — careless play just costs hops.
let mpCd = 0;
const mpDir = (dr, dc) => (dr < 0 ? 'ArrowUp' : dr > 0 ? 'ArrowDown' : dc < 0 ? 'ArrowLeft' : 'ArrowRight');
pol.ch4_matphuc = (c, o) => {
  const st = c.st, G = st && st.G;
  if (!G || st.over || st.won || st.anim || (GH.state && GH.state.paused)) return;
  if ((mpCd -= 1 / 60) > 0) return;
  mpCd = 0.9;
  if (o.bad && G.hits < 2) {   // deliberate: hop onto an adjacent cop cell
    const r = Math.floor(G.pos / 8), cc = G.pos % 8;
    for (const d of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = r + d[0], nc = cc + d[1], t = nr * 8 + nc;
      if (nr >= 0 && nr < 9 && nc >= 0 && nc < 8 && G.mines[t] && !G.seen[t]) { P.tap(mpDir(d[0], d[1])); return; }
    }
  }
  const h = st.hint && st.hint();
  if (h) P.tap(mpDir(h.dr, h.dc));
};
})();