// How a competent (and a careless) player runs mission 52, Bún chả giờ trưa.
// GOOD plays the pipeline: toss burnt -> pick golden -> place/take meat ->
// bun -> serve the neediest table. One task at a time (one pair of hands):
// walk to the chosen station (straight-line, on foot), tap Space inside reach.
// BAD just mashes Space in place — customers walk out, 4 lost = mission lost.
(() => {
const P = window.PILOT, pol = P.policy;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
pol.ch11_buncha = (c, o) => {
  const st = c.st;
  if (!st || !st.G || !st.pts) return;               // before init / after end
  const G = st.G, p = P.pos();
  if (st.over || st.wonT > 0 || st.wait > 0) { P.relAll(); return; }
  if (o.bad) {                                        // careless: stand and mash
    if ((P.simT || 0) % 0.5 < 1 / 60) P.tap('Space');
    P.relAll();
    return;
  }
  const hand = G.hand;
  const burntI = G.grills.findIndex((g) => g && g.burnt);
  const goldI = G.grills.findIndex((g) => g && !g.burnt && g.age >= 6);
  const freeI = G.grills.findIndex((g) => !g);
  let tbl = -1, pat = 1e9;
  G.tables.forEach((cu, i) => { if (cu && cu.pat < pat) { pat = cu.pat; tbl = i; } });
  const complete = hand && hand.cha && hand.bun;      // ready bowl
  const needBun = hand && hand.cha && !hand.bun;      // bowl, noodles missing
  let tgt = null;
  // serve first, pick only with an empty hand (actAt refuses pick otherwise):
  // a bowl in hand + golden on the grill used to deadlock the pipeline.
  if (burntI >= 0) tgt = st.pts.grills[burntI];       // burnt blocks the grill
  else if (complete && tbl >= 0) tgt = st.pts.tables[tbl];
  else if (goldI >= 0 && hand === null) tgt = st.pts.grills[goldI];
  else if (needBun) tgt = st.pts.bun;
  else if (hand === 'thit' && freeI >= 0) tgt = st.pts.grills[freeI];
  else if (hand === 'thit' && (goldI >= 0 || burntI >= 0)) tgt = st.pts.basket; // drop, then pick/toss
  else if (hand === null && (freeI >= 0 || goldI >= 0)) tgt = st.pts.basket;
  if (!tgt) { P.relAll(); return; }                    // grills full, nothing to do: wait
  const d = dist(p, tgt);
  // stand inside 0.45 m: the grills are 0.95 m apart and Space acts on the
  // NEAREST station, so a looser reach snaps to the neighbour grill
  if (d < 0.45) { P.relAll(); P.tap('Space'); P.relAll(); return; }
  // WALK STRAIGHT, do not use P.drive: it routes along the city road graph and
  // the stall yard sits ~53 m from the nearest road — the detour drags the
  // player out of the yard into a corner he never recovers from (probe dbg52b:
  // frozen at 303.2,76 while the basket was 8 m north). Verified walking
  // (probe dbg52c): camera aimed at the bearing + hold W reaches every station
  // to <0.45 m; no colliders inside the yard, straight lines are safe.
  window.GH.player.camera.yaw = Math.atan2(tgt.x - p.x, tgt.z - p.z) + (P.st.yawFix || 0);
  P.hold('ArrowUp', true); P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0);
  // sprint (5.0 m/s) on the long hops, walk inside 1.2 m for tap accuracy.
  // Stamina: 10/s drain while running, +14/s refill when not (fed ~99 here),
  // lockout at 0 until 30 — bursts never touch it; the >8 guard keeps margin.
  P.hold('ShiftLeft', d > 1.2 && window.GH.player.state.stamina > 8);
};
})();