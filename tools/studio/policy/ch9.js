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
  let j = o.bad ? opts.findIndex((op) => op && op.worst) : -1;   // a line marked worst = the deliberate bad pick
  if (j < 0) j = opts.findIndex(want);
  if (j < 0 && o.bad) j = opts.findIndex((op) => op && !op.ok);
  return j < 0 ? 0 : j;
};
const _uiTick = P.uiTick;
P.uiTick = (pick) => _uiTick.call(P, window.PICK || pick);

// m41 car (Đại gia một ngày) — the rented white car: dismount the scooter,
// walk to the car beside Béo, E onto it (vehiclesNear sorts by distance, the
// car is the closest), then drive the lake ring: pick up and drop 3 pax at
// pts[i], return home at st.home. Gates need speed < 2 within pickR/dropR
// (backR home) — drive()'s D<25 bleed-off (v = 2 + D*0.3, 0 at stopR) gets
// under 2 m/s well inside 7 m. BAD variants share o.bad and are told apart
// by o.max (MAX env, mission.py passes it through): max >= 50 = sit still
// until the 420 s clock expires (timeout loss); max < 50 = floor it into the
// nearest tall wall until 4 dents (crash loss).
const tallBox = (p) => {
  const bs = GH.city.colliders.query(p.x, p.z, 40) || [];
  let best = null, bd = 1e9;
  for (const b of bs) {
    if (b.vis === 0) continue;
    let x0, x1, z0, z1, y0, y1;
    if (b.min && b.max) { x0 = b.min.x; x1 = b.max.x; z0 = b.min.z; z1 = b.max.z; y0 = b.min.y; y1 = b.max.y; }
    else if (b.minx !== undefined) { x0 = b.minx; x1 = b.maxx; z0 = b.minz; z1 = b.maxz; y0 = b.miny; y1 = b.maxy; }
    else continue;
    // low clutter (kerbs/steps) is climbed over with no impact — only tall
    // boxes can deliver impact > 6 to the onCrash counter
    if (y1 !== undefined && (y1 < 1.2 || (y1 - y0 < 0.25 && y1 <= 0.3))) continue;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, d = Math.hypot(cx - p.x, cz - p.z);
    if (d < bd) { bd = d; best = { x: cx, z: cz }; }
  }
  return best;
};
pol.ch9_car = (c, o) => {
  const st = c.st, s = GH.player.state, p = P.pos();
  if (st.over || st.done) { P.relAll(); return; }
  if (o.bad && (o.max || 0) >= 50) { P.relAll(); return; } // timeout loss: idle till the clock dies
  const onCar = !s.onFoot && !!s.vehicle && s.vehicle === st.veh;
  if (!onCar) {
    if (s.vehicle && !s.onFoot) {                        // own scooter: stand it down first
      if (p.s > 0.5) { brake(p); return; }
      brake(p); P.tapE(); return;
    }
    if (dist(p, st.home) > 2) { P.drive(st.home, 3, 1); return; } // on foot: walk to the rental
    P.tapE(); return;                                    // E beside it: the car is the nearest
  }
  if (o.bad) {                                           // crash loss: ram the nearest tall wall
    const t = tallBox(p);
    if (!t) { P.drive(st.home, 12, 2); return; }
    let a = Math.atan2(t.x - p.x, t.z - p.z) - p.h;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    P.hold('ArrowUp', true); P.hold('ArrowDown', false);
    P.hold('ArrowLeft', a > 0.1); P.hold('ArrowRight', a < -0.1);
    return;
  }
  const tgt = st.i >= 6 ? st.home : st.pts[st.i];        // pick and drop legs both aim at pts[i]
  if (!tgt) { P.relAll(); return; }
  P.drive(tgt, 10, 2);
};

// m42 nhaong — the stacker: GOOD presses near centre, BAD presses off-centre
// on purpose until the house topples (which rebuilds on the spot by design).
pol.ch9_nhaong = (c, o) => {
  const st = c.st, G = st && st.G;
  if (!G || G.over || G.phase !== 'swing') { P.relAll(); return; }
  const off = Math.abs(G.x - st.api.targetOf(G));
  if (o.bad ? off > 2.6 : off < 0.25) P.tap('Space');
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

// Pac-Man player: nearest paper by paths that stay clear of goons; if cornered, the way that ends farthest from them.
const mcWay = (G, near) => {
  const g = G.grid, R = g.length, C = g[0].length, DX = [0, 1, 0, -1], DR = [-1, 0, 1, 0], me = G.me, id = (c, r) => r * C + ((c % C) + C) % C;
  const open = (c, r) => r >= 0 && r < R && ((c >= 0 && c < C) || r === 7) && g[r][((c % C) + C) % C];
  const flood = (src) => { const D = new Map(src.map((k) => [k, 0])), q = [...src]; while (q.length) { const k = q.shift(), c = k % C, r = (k / C) | 0; for (let d = 0; d < 4; d++) if (open(c + DX[d], r + DR[d])) { const n = id(c + DX[d], r + DR[d]); if (!D.has(n)) { D.set(n, D.get(k) + 1); q.push(n); } } } return D; };
  const src = []; for (const o of G.goons) if (o.state === 'song' && !(G.power > 1)) { src.push(id(o.c, o.r)); if (o.dir >= 0) src.push(id(o.c + DX[o.dir], o.r + DR[o.dir])); }
  const F = src.length ? flood(src) : null, far = (k) => (F ? F.get(k) : 99);
  let c0 = me.c, r0 = me.r; if (me.dir >= 0 && me.t > 0) { c0 += DX[me.dir]; r0 += DR[me.dir]; }
  const s0 = id(c0, r0), seen = new Map([[s0, [-1, 0]]]), q = [s0]; let best = -1, bs = -1;
  while (q.length) {
    const k = q.shift(), [f, n] = seen.get(k), c = k % C, r = (k / C) | 0;
    if (k !== s0 && G.papers.has(k)) return f;
    if (n > 0 && n < 7 && far(k) - n > bs) { bs = far(k) - n; best = f; }
    for (let d = 0; d < 4; d++) if (open(c + DX[d], r + DR[d])) { const m = id(c + DX[d], r + DR[d]); if (!seen.has(m) && far(m) > near + (n + 1) * 0.8) { seen.set(m, [f < 0 ? d : f, n + 1]); q.push(m); } }
  }
  return best;
};
let mcT = 0;
pol.ch9_duoingo = (c, o) => {
  const st = c.st, G = st && st.G;
  if (!G || G.over || o.bad) { P.relAll(); return; }
  const L = st.api.laneAt(G);
  let tgt = 0, best = -1;
  for (const [a, b] of L.gaps) { const w = b - a; if (w > best) { best = w; tgt = (a + b) / 2; } }
  P.hold('ArrowLeft', G.x > tgt + 0.12);
  P.hold('ArrowRight', G.x < tgt - 0.12);
  const J = st.api.jumpAt(G);
  if (J && J.d > 0.9 && J.d < 2.3 && G.y <= 0.01) P.tap('Space');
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