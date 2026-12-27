// How a competent (and a careless) player rides the chapter 9 missions.
// Also installs the shared dialog picker: GOOD picks ok:true options,
// BAD (o.bad) picks ok:false ones — caption dialogs without .ok take choice 1.
(() => {
const P = window.PILOT, pol = P.policy;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const mounted = () => { const s = GH.player.state; if (s.vehicle && !s.onFoot) return true; P.mount(); return false; };
const brake = (p) => { P.hold('ArrowUp', false); P.hold('ArrowLeft', false); P.hold('ArrowRight', false); P.hold('Space', false); P.hold('ArrowDown', p.s > 0.5); };

// farNode(pts): road node maximizing the min distance to pts — the BAD "run away" spot.
const farNode = (pts) => {
  const ns = GH.city.roads.nodes; let best = null, bd = -1;
  for (const n of ns) { let m = 1e9; for (const p of pts) { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < m) m = d; } if (m > bd) { bd = m; best = n; } }
  return best;
};

// point-to-segment distance test, mirroring story.js segHitsCircle
const segHit = (ax, az, bx, bz, cx, cz, r) => {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((cx - ax) * dx + (cz - az) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(cx - (ax + t * dx), cz - (az + t * dz)) < r;
};

// ---- dialog picking (used by play() through the wrapped uiTick) ----
window.PICK = () => {
  const c = window.__cur && window.__cur();
  if (!c || !c.def) return 0;
  const st = c.st || {}, o = window.O || {};
  const opts = st.optsNow;
  if (!opts || !opts.length) return 0;
  if (c.def.type === 'ch9_gift') {
    // only take "buy" while standing at the authorised stall, never a fake/re one
    const Pm = c.def.params;
    let ai = 0;
    for (let i = 0; i < Pm.stalls.length; i++) if (Pm.stalls[i].kind === 'auth') { ai = i; break; }
    const a = st.stalls && st.stalls[ai], pl = GH.player.state;
    if (a && Math.hypot(pl.x - a.x, pl.z - a.z) > Pm.stallR + 2) {
      const j = opts.findIndex((op) => op.ok === false);
      return j < 0 ? 0 : j;
    }
  }
  const want = o.bad ? (op) => op.ok === false : (op) => op.ok === true;
  const j = opts.findIndex(want);
  return j < 0 ? 0 : j;
};
const _uiTick = P.uiTick;
P.uiTick = (pick) => _uiTick.call(P, window.PICK || pick);

// m41 flex — enter the ring only inside the golden window (sin(phase) >= 0.4,
// ph in [0.4115, 2.7301] = 2.32 s per 6.28 s cycle). The window is SHORT: an
// entry ordered from far away accelerates too slowly and crosses after grey
// (the 569 s R4 win and the 610 s bust both died this way). So GOOD pre-
// positions: waits ~10 m out, creeps to the lip (7.6 m) once green is within
// 2.6 s, then dashes the <=1.6 m crossing at green start — but ONLY while
// >1.0 s of green remains (a dash ordered at rem<1 lands after grey = bust;
// the 463 s win burned 2 of 3 busts that way). Backs out below 7 m (a car
// nudging the scooter inward on grey busts it) and skips any window it cannot
// reach in time. The dash gate is ETA-aware: fe4fc69d's fixed rem>1.0 still
// bust 1/3 at R7 (a slow dash from the 8-11 m creep lands after grey).
// BAD charges on grey and eats three busts.
pol.ch9_flex = (c, o) => {
  if (!mounted()) return;
  const st = c.st;
  const TAU = Math.PI * 2, LO = 0.4115, HI = Math.PI - 0.4115;
  const ph = ((st.phase % TAU) + TAU) % TAU;
  const inWin = ph >= LO && ph <= HI;
  const rem = inWin ? HI - ph : (TAU - ph) + LO;
  const spot = st.spots[st.i], p = P.pos();
  const D = dist(p, spot), D0 = D || 1;
  const ring = (d) => ({ x: spot.x + ((p.x - spot.x) / D0) * d, z: spot.z + ((p.z - spot.z) / D0) * d });
  if (o.bad) { P.drive(inWin ? ring(9) : spot, 6, 2); return; }
  if (inWin) {
    // Bust = entering spotR 6 while not green, judged once per entry (the
    // crossing event in story_ch9.js). Dash only when the crossing completes
    // inside the remaining window: eta uses the real speed, +0.35 s reaction
    // lag, +0.25 s margin. A fixed rem gate lets slow/blocked dashes bust.
    const eta = (D - 6) / Math.max(p.s, 5.5) + 0.35;
    if (D <= 12 && p.s >= 2.5 && rem > eta + 0.25) { P.drive(spot, 6, 2); return; }
    P.drive(ring(12), 8, 2); return;               // unreachable OR window closing: bail/hold out
  }
  if (D < 7.5) { P.drive(ring(10), 6, 1); return; } // pushed inside the lip: retreat
  if (rem < 3.2 && D <= 15) { P.drive(ring(8), 3.2, 1); return; } // green imminent: roll to the ring
  P.drive(ring(11), D > 18 ? 12 : 3, 1);            // wait ring ~11 m out; travel fast
};

// m42 land — ride to the table, hop off, walk in; dialogs answered by PICK.
pol.ch9_land = (c, o) => {
  const st = c.st, s = GH.player.state, t = st.table, p = P.pos();
  if (st.asking) return;
  if (s.vehicle && !s.onFoot) {
    const d = dist(p, t);
    if (d > 10) { P.drive(t, 8, 2); return; }
    if (p.s > 0.8) { brake(p); return; }
    brake(p); P.tapE(); // dismount beside the table
    return;
  }
  P.drive(t, 3, 1); // on foot: walk into the table circle (sodo asks there)
};

// m43 gift — GOOD rides to the authorised stall and buys; BAD loiters at any
// stall refusing to buy until the clock runs out.
pol.ch9_gift = (c, o) => {
  if (!mounted()) return;
  const st = c.st, Pm = c.def.params;
  if (st.asking) return;
  let ai = 0;
  for (let i = 0; i < Pm.stalls.length; i++) if (Pm.stalls[i].kind === 'auth') { ai = i; break; }
  const target = o.bad ? st.stalls[0] : st.stalls[ai];
  P.drive(target, 7, 2);
};

// m44 listen — GOOD sneaks to the eave point (inside the stall circle, out of
// every guard's line of sight) and holds; BAD parks in the north guard's lane.
pol.ch9_listen = (c, o) => {
  const st = c.st, Pm = c.def.params, s = GH.player.state, p = P.pos();
  const de = dist(p, st.eave);
  if (s.vehicle && !s.onFoot) {
    if (o.bad) {
      const badPt = { x: st.q.x, z: st.q.z - 9.5 }, d = dist(p, badPt);
      if (d > 2.5) { P.drive(badPt, 8, 2); return; }
      brake(p);
      return;
    }
    const dp = { x: st.eave.x, z: st.eave.z + 9 }, d = dist(p, dp);
    if (d > 3) { P.drive(dp, 8, 3); return; }
    if (p.s > 0.8) { brake(p); return; }
    brake(p); P.tapE();
    return;
  }
  if (o.bad) return; // already parked in the guard lane on the scooter
  const seen = st.watches.some((w) => {
    const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz);
    if (d > Pm.visionR || d < 0.01) return false;
    if ((dx * w.fx + dz * w.fz) / d < Math.cos(Pm.halfFov)) return false;
    return !segHit(w.x, w.z, p.x, p.z, st.q.x, st.q.z, Pm.stallR);
  });
  if (seen && de > Pm.eaveR) { // back off along the safe southern line
    const ux = (p.x - st.eave.x) / (de || 1), uz = (p.z - st.eave.z) / (de || 1);
    P.drive({ x: st.eave.x + ux * 9, z: st.eave.z + uz * 9 }, 5, 2);
    return;
  }
  P.drive(st.eave, 3, 1.5); // stand at the eave; eavesdrop hold accumulates
};

// m45 ruin — GOOD rides to the nearest ruin target; BAD rides to the farthest
// road node and never arrives.
pol.ch9_ruin = (c, o) => {
  if (!mounted()) return;
  const st = c.st, p = P.pos();
  if (o.bad) { P.drive(farNode(st.targets), 9, 3); return; }
  let b = null, bd = 1e9;
  for (const t of st.targets) { const d = dist(p, t); if (d < bd) { bd = d; b = t; } }
  P.drive(b, 14, 4);
};
})();