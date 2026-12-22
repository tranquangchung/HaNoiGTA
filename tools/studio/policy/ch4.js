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
  if (st.wave) { const p = P.pos(); P.hold('KeyW', false); P.hold('KeyA', false); P.hold('KeyD', false); P.hold('Space', false); P.hold('KeyS', p.s > 0.3); return; }
  P.drive(st.dest, 7, 2);
};

// m18 — cake holes only bite above fastSpd(7): GOOD stays ≤6.5, BAD hole-hops at 20.
// The corridor carries live traffic and every ram costs impactLoss 0.15 (stability
// never regens) — so GOOD also probes traffic within 12 m and caps speed to keep
// contact under the 1.0 m/s impact threshold (a careful rider follows the car ahead).
pol.ch4_cake = (c, o) => {
  if (!mounted()) return;
  const st = c.st, p = P.pos();
  if (o.bad) {
    let h = null, bd = 1e9;
    for (const ho of st.holes) { if (ho.cool > 0) continue; const d = dist(p, ho); if (d < bd) { bd = d; h = ho; } }
    P.drive(h || st.dest, 20, 1);
    return;
  }
  let v = 6.5;
  const pr = (GH.traffic && GH.traffic.probe) ? GH.traffic.probe(p.x, p.z, 12) : { n: 0, nearest: 99 };
  if (pr.n > 0) { if (pr.nearest < 6) v = 1.0; else if (pr.nearest < 9) v = Math.min(v, 3.0); }
  P.drive(st.dest, v, 2);
};

// m19 — family ride: GOOD never exceeds 7 (calms the dog); BAD rides away to timeout.
pol.ch4_family = (c, o) => {
  if (!mounted()) return;
  const st = c.st;
  if (o.bad) { P.drive(farNode([st.dest]), 9, 3); return; }
  P.drive(st.dest, 6.5, 2);
};
})();