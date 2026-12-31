// tro_daybeo.js — ch5m25 "Đẩy Béo về nhà": Minh wheels a passed-out Beo home on the
// bar's beer cart. The cart wanders (Minh is a bit drunk too): ← → steer it straight,
// and Beo slides towards the edge on every corner, jolt and puddle — too far and he
// rolls off with a THUD. Space (5 presses) hauls him back up. The "house" is the ward
// police post: light on, knock knock, and Anh Phong opens the door.
import * as H25 from './hinh_m25.js';
export const NEED_PULLS = 5;
const WIDE = 1.75, HIT = 0.8;          // metres the cart may leave the middle; how near counts as a hit
const FEET = 0.92;                     // where Beo's feet lie on the bed; his head points back at Minh
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- rules (no three.js, testable)
// L = route length (m). Lateral coords are "cart-right-positive": rC = cart offset from
// the route line, rB = Beo's offset on the bed. obs kinds: pothole | ganhhang | cho |
// chaucay | puddle (puddle has dir, slides rC while inside). corner dir: +1 = Beo thrown
// right (a left turn), -1 = thrown left (a right turn). lines fire once as s passes.
// ev items: ['cue',line] ['re'] ['nuoc'] ['buga'] [kind] ['rung'] ['keo',frac] ['len'] 'win'.
export function newGame(L, cfg) {
  const c = cfg || {};
  return {
    L, s: 0, v: 0, t: 0, phase: 'push', over: '',
    base: c.base || 3.2, boost: c.boost || 2, slow: c.slow || 1.4, slope: c.slope || 1.5,
    needPulls: c.needPulls || NEED_PULLS, slopeA: 0.62, slopeB: 0.85,
    up: false, dn: false, lf: false, rt: false, steer: 0,
    rC: 0, rCp: 0, rB: 0, falls: 0, pulls: 0,
    obs: c.obs || [], corners: c.corners || [], lines: c.lines || [],
    ev: [],
  };
}
function steerOf(G) { G.steer = (G.rt ? 1 : 0) - (G.lf ? 1 : 0); }
export function press(G, code) {
  if (G.over) return;
  if (code === 'ArrowLeft') G.lf = true; else if (code === 'ArrowRight') G.rt = true;
  else if (code === 'ArrowUp') G.up = true; else if (code === 'ArrowDown') G.dn = true;
  else if (code === 'Space' && G.phase === 'fall') {
    G.pulls++; G.ev.push(['keo', G.pulls / G.needPulls]);
    if (G.pulls >= G.needPulls) { G.pulls = 0; G.rB = 0; G.phase = 'push'; G.ev.push(['len']); }
  }
  steerOf(G);
}
export function release(G, code) {
  if (code === 'ArrowLeft') G.lf = false; else if (code === 'ArrowRight') G.rt = false;
  else if (code === 'ArrowUp') G.up = false; else if (code === 'ArrowDown') G.dn = false;
  steerOf(G);
}
export function step(G, h) {
  if (G.over || G.phase === 'done') return;
  G.t += h;
  for (const l of G.lines) if (!l.done && G.s >= l.s) { l.done = true; G.ev.push(['cue', l]); }
  if (G.phase === 'fall') return; // cart stopped; only pulls move anything now
  const inSlope = G.s >= G.slopeA * G.L && G.s <= G.slopeB * G.L;
  let vt = G.base + (G.up ? G.boost : 0) - (G.dn ? G.slow : 0);
  if (inSlope) vt += G.slope;
  G.v += (vt - G.v) * Math.min(1, 3 * h);
  G.s += G.v * h;
  // drunk cart: sways side to side, stronger with speed and the further along we get
  const vN = G.v / (G.base + G.boost);
  // the home straight: Beo sleeps deeper, kicks soften so he never rolls off at the door
  const home = G.s > G.L - 30;
  const sway = Math.sin(G.t * 1.9) * 0.9 + Math.sin(G.t * 0.83 + 1.7) * 0.6;
  G.rC += (sway * (0.3 + 0.5 * vN) * (1 + 0.15 * G.s / G.L) * (home ? 0.5 : 1) + G.steer * 2.3) * h;
  // corners throw Beo towards the outside of the turn
  for (const c of G.corners) if (!c.done && G.s >= c.s) {
    c.done = true; G.rB += c.dir * (0.28 + G.v * 0.085) * (home ? 0.45 : 1); G.ev.push(['re']);
  }
  // obstacles: hit when s crosses o.s while the cart is laterally near o.lat
  for (const o of G.obs) {
    if (o.kind === 'puddle') {
      if (Math.abs(G.s - o.s) < 2.5 && Math.abs(G.rC - o.lat) < HIT) {
        G.rC += o.dir * 1.6 * h;
        if (!o.hit) { o.hit = true; G.ev.push(['nuoc']); }
      }
      continue;
    }
    if (!o.hit && G.s >= o.s && Math.abs(G.rC - o.lat) < HIT) {
      o.hit = true;
      const side = G.rC >= o.lat ? 1 : -1;
      if (o.kind === 'pothole') { G.v *= 0.5; G.rB += side * 0.26; G.ev.push(['buga']); }
      else { G.v *= 0.55; G.rB += side * 0.36; G.ev.push([o.kind]); }
    }
  }
  // the bed slides under Beo: cart motion drags him the other way, ← → haul him back
  G.rB -= (G.rC - G.rCp) * 0.3;
  G.rB += G.steer * 1.5 * h;
  G.rCp = G.rC;
  G.rC = clamp(G.rC, -WIDE, WIDE);
  if (Math.abs(G.rB) >= 1) {
    // at the door he just clings to the edge — never fail on the home straight
    if (home) { G.rB = clamp(G.rB, -0.95, 0.95); G.v *= 0.6; }
    else { G.rB = clamp(G.rB, -1, 1); G.v = 0; G.phase = 'fall'; G.falls++; G.ev.push(['rung']); }
  }
  if (G.s >= G.L) { G.s = G.L; G.phase = 'done'; G.over = 'win'; G.ev.push('win'); }
}

// ---------------------------------------------------------------- route
// The run follows the real streets: from the bar to the booth by way of the corner that
// makes the trip about AIM metres, on the right-hand side of the road.
// hd: forward = (sin, cos).
const AIM = 260, SIDE = 1.0;
export function rightOf(hd) { return { x: -Math.cos(hd), z: Math.sin(hd) }; }
export function streetPath(roads, from, to) {
  const N = roads && roads.nodes, E = roads && roads.edges;
  if (!N || !E || !N.length) return [];
  const adj = N.map(() => []);
  E.forEach((e, i) => { if (e.rail) return; const d = Math.hypot(N[e.a].x - N[e.b].x, N[e.a].z - N[e.b].z); if (d < 1) return; adj[e.a].push([e.b, d, i]); adj[e.b].push([e.a, d, i]); });
  const near = (p) => { let b = -1, bd = 1e9; N.forEach((n, i) => { const d = Math.hypot(n.x - p.x, n.z - p.z); if (adj[i].length && d < bd) { bd = d; b = i; } }); return b; };
  const flood = (src, ban) => {
    const D = new Map([[src, 0]]), via = new Map(), open = new Set([src]);
    while (open.size) {
      let u = -1; for (const i of open) if (u < 0 || D.get(i) < D.get(u)) u = i;
      open.delete(u); if (D.get(u) > AIM * 1.3) continue;
      for (const [v, d, e] of adj[u]) { if (ban && ban.includes(e)) continue; const nd = D.get(u) + d; if (!D.has(v) || nd < D.get(v)) { D.set(v, nd); via.set(v, [u, e]); open.add(v); } }
    }
    return { D, via };
  };
  const a = near(from), b = near(to), A = flood(a), B = flood(b);
  const walk = (F, n, src) => { const ns = [n], es = []; while (n !== src) { const q = F.via.get(n); n = q[0]; es.push(q[1]); ns.push(n); } return { ns, es }; };
  let best = null, bs = 1e9;
  for (const [m, da] of A.D) {
    if (!B.D.has(m)) continue;
    const score = Math.abs(da + B.D.get(m) - AIM); if (score >= bs) continue;
    const p = walk(A, m, a), q = walk(B, m, b);
    if (p.es.some((e) => q.es.includes(e))) continue;     // no turning round in the middle of a street
    bs = score; best = p.ns.reverse().concat(q.ns.slice(1));
  }
  // the booth is next door to the bar: go round the block, out one way and back another
  if (!best || bs > 90) {
    const far = [...A.D].filter(([m, d]) => m !== a && d > AIM * 0.25 && d < AIM * 0.65).sort((p, q) => Math.abs(p[1] - AIM / 2) - Math.abs(q[1] - AIM / 2)).slice(0, 14);
    for (const [m, da] of far) {
      const p = walk(A, m, a), F = flood(b, p.es); if (!F.D.has(m)) continue;
      const score = Math.abs(da + F.D.get(m) - AIM); if (score >= bs) continue;
      bs = score; best = p.ns.slice().reverse().concat(walk(F, m, b).ns.slice(1));
    }
  }
  return (best || [a, b]).map((i) => ({ x: N[i].x, z: N[i].z }));
}
export function buildRoute(bs, booth, roads) {
  const C = [{ x: bs.x, z: bs.z }, ...streetPath(roads, bs, booth)], W = [C[0]];
  for (let i = 1; i < C.length; i++) {                    // keep right: each corner moves to where the two right-hand lanes meet
    const p = C[i - 1], q = C[i], n = C[i + 1];
    const h1 = Math.atan2(q.x - p.x, q.z - p.z), r1 = rightOf(h1);
    const r2 = n ? rightOf(Math.atan2(n.x - q.x, n.z - q.z)) : r1;
    const k = SIDE / Math.max(0.35, 1 + r1.x * r2.x + r1.z * r2.z);
    const w = { x: q.x + (r1.x + r2.x) * k, z: q.z + (r1.z + r2.z) * k }, l = W[W.length - 1];
    if (Math.hypot(w.x - l.x, w.z - l.z) > 1) W.push(w);
  }
  W.push({ x: booth.x, z: booth.z + 2.2 });
  const segs = [], ws = [0];
  let L = 0;
  for (let i = 0; i < W.length - 1; i++) {
    const dx = W[i + 1].x - W[i].x, dz = W[i + 1].z - W[i].z;
    const len = Math.hypot(dx, dz) || 0.001;
    segs.push({ x: W[i].x, z: W[i].z, dx: dx / len, dz: dz / len, hd: Math.atan2(dx, dz), len, s0: L });
    L += len; ws.push(L);
  }
  const rt = {
    L, ws, segs,
    at(s) {
      s = clamp(s, 0, this.L);
      let g = this.segs[this.segs.length - 1];
      for (const q of this.segs) if (s < q.s0 + q.len) { g = q; break; }
      const t = g.len > 0 ? (s - g.s0) / g.len : 0;
      return { x: g.x + g.dx * g.len * t, z: g.z + g.dz * g.len * t, hd: g.hd };
    },
  };
  return rt;
}

// ---------------------------------------------------------------- tiny synth (dzo pattern)
let AC = null;
function snd(K, f0, f1, t, v, type) {
  try {
    if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; AC = new C(); }
    if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), now = AC.currentTime;
    o.type = type || 'square';
    o.frequency.setValueAtTime(f0, now);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), now + t);
    g.gain.setValueAtTime(v || 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + t);
    o.connect(g); g.connect(AC.destination);
    o.start(now); o.stop(now + t + 0.02);
  } catch (e) { /* no audio, fine */ }
}
function bones(g) {
  const b = (n) => g.getObjectByName(n) || null;
  return { ua: b('UpperArmR'), la: b('LowerArmR'), h: b('HandR'), hd: b('Head') };
}

// ---------------------------------------------------------------- mission
export function init(st, def, spot, K) {
  st.mine = []; st.time = 0; st.won = false; st.winT = 0; st.over = false;
  st.yank = 0; st.beoFall = 0; st.rBv = 0; st.knocks = 0; st.lampI = 0; st.sayT = 0;
  st.beoDoor = null; st.phongShown = false; st.litSnd = false; st.beoBase = null;
  st.dogs = []; st.bub = null; st.keeper = null; st.kb = null; st.gong = null;
  const T = K.THREE; st.T = T;
  const pl = K.ctx.player, s8 = pl && pl.state;
  if (s8 && !s8.onFoot && s8.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* on foot */ } }
  const P = (def && def.params) || {};
  const bs = K.kerb(spot);
  st.startPt = { x: bs.x, z: bs.z };
  st.startHd = 0;
  // "Nhà Béo" = the nearest staffed police booth (csgt addon); fallback if missing
  let booth = null, boothD = 1e9;
  try {
    const csgt = (K.ctx.addons || []).find((a) => a && a.id === 'csgt');
    for (const p of (csgt && csgt.posts) || []) {
      if (!p.on) continue;
      const d = Math.hypot(p.bx - bs.x, p.bz - bs.z);
      if (d < boothD) { boothD = d; booth = { x: p.bx, z: p.bz }; }
    }
  } catch (e) { booth = null; }
  if (!booth) booth = { x: bs.x + 2, z: bs.z - 13 };
  st.booth = booth;
  const rt = st.rt = buildRoute(bs, booth, K.ctx.city && K.ctx.city.roads);
  st.startHd = rt.at(0).hd;
  st.y = 0;
  try { st.y = K.ctx.city.groundY(bs.x, bs.z) || 0; } catch (e) { /* flat */ }
  st.hdShow = st.startHd;
  const L = rt.L, ws = rt.ws;
  const corners = [];                                     // thrown right on a left turn, left on a right turn
  for (let i = 1; i < rt.segs.length; i++) {
    const a = rt.segs[i - 1], b = rt.segs[i], ra = rightOf(a.hd), t = b.dx * ra.x + b.dz * ra.z;
    if (Math.abs(t) > 0.35) corners.push({ s: ws[i], dir: t < 0 ? 1 : -1 });
  }
  const clear = (q) => { for (const c of corners) if (Math.abs(q - c.s) < 7) return c.s + 8; return q; };   // nothing hidden right on a corner
  st.G = newGame(L, {
    base: P.base, boost: P.boost, slow: P.slow, slope: P.slope, needPulls: P.needPulls,
    corners,
    lines: [
      { s: 20, vi: 'Cho thêm hai cốc...', en: 'Two more beers...' },
      { s: L * 0.45, vi: 'Thẳng... thẳng nữa...', en: 'Straight... straight on...' },
      { s: L - 26, vi: 'Rẽ phải... nhà tao đấy...', en: 'Right turn... this is my place...' },
      { s: L - 3, vi: 'Mẹ ơi, con về rồi...', en: "Mom, I'm home..." },
    ],
    obs: [
      { s: 26, lat: 0.3, kind: 'pothole' }, { s: 44, lat: -0.7, kind: 'puddle', dir: 1 }, { s: 58, lat: 0.6, kind: 'chaucay' },
      { s: 88, lat: 0.1, kind: 'cho' }, { s: 104, lat: -0.9, kind: 'pothole' }, { s: 118, lat: 0.8, kind: 'ganhhang' },
      { s: 146, lat: -0.2, kind: 'pothole' }, { s: 160, lat: 0.9, kind: 'puddle', dir: -1 }, { s: 172, lat: -0.8, kind: 'chaucay' },
      { s: 186, lat: 0.4, kind: 'pothole' }, { s: 212, lat: -0.3, kind: 'cho' }, { s: 226, lat: 0.9, kind: 'pothole' },
    ].map((o) => ({ ...o, s: clear(o.s * L / 262) })).filter((o) => o.s < L - 12),
  });
  const scene = K.ctx.scene, y = st.y;
  st.scene = scene;
  const lam = (c, e, ei) => new T.MeshLambertMaterial({ color: c, emissive: e || 0, emissiveIntensity: ei || 0 });
  const add = (m) => { scene.add(m); st.mine.push(m); return m; };
  // shared geoms for the repeated bits
  const gBed = new T.BoxGeometry(1.15, 0.1, 2.55);
  const gWheel = new T.CylinderGeometry(0.17, 0.17, 0.08, 10);
  const gCrate = new T.BoxGeometry(0.42, 0.3, 0.3);
  const gBar = new T.CylinderGeometry(0.025, 0.025, 0.95, 6);
  const gSph = new T.SphereGeometry(0.5, 10, 8);
  // the beer cart: flat bed, 4 wheels, push handles at the back, crates up front
  const cart = add(new T.Group());
  st.cart = cart;
  const bed = new T.Mesh(gBed, lam(0x7a4a21));
  bed.position.set(0, 0.52, 0.1); cart.add(bed);
  for (const wz of [1.05, -0.85]) for (const wx of [-0.45, 0.45]) {
    const w = new T.Mesh(gWheel, lam(0x23262b));
    w.rotation.z = Math.PI / 2; w.position.set(wx, 0.17, wz); cart.add(w);
  }
  for (const sx of [-0.4, 0.4]) {
    const b = new T.Mesh(gBar, lam(0x8f98a3));
    b.rotation.x = Math.PI / 2 - 0.5; b.position.set(sx, 0.78, -1.34); cart.add(b);
  }
  const cross = new T.Mesh(gBar, lam(0x8f98a3));
  cross.rotation.z = Math.PI / 2; cross.position.set(0, 0.98, -1.54); cart.add(cross);
  const crateAt = (x, yy, z, ry, col) => {
    const c = new T.Mesh(gCrate, lam(col));
    c.position.set(x, yy, z); c.rotation.y = ry; cart.add(c);
  };
  crateAt(-0.24, 0.72, 1.16, 0.1, 0x2e7d4f);
  crateAt(0.24, 0.72, 1.16, -0.08, 0x3b6fd8);
  crateAt(-0.24, 1.0, 1.14, 0.25, 0x2e7d4f);
  // bom bia: bottles standing on the top crate, and a warm pool under the cart so it
  // reads as "carrying its own light" on the wet street (replaces the old PointLight)
  const bottles = H25.beerBottles(T);
  bottles.position.set(0, 1.15, 1.15); cart.add(bottles);
  const cpool = new T.Mesh(new T.CircleGeometry(1.7, 16), new T.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.13, depthWrite: false }));
  cpool.rotation.x = -Math.PI / 2; cpool.position.set(0, 0.03, -0.2); cart.add(cpool);
  // Beo: on his back on the bed, head towards Minh, snoring
  const beo = (K.realPerson && K.realPerson(0xffb84d, 'Béo')) || null;
  st.beo = beo;
  if (beo) {
    beo.rotation.order = 'YXZ';
    beo.position.set(0, 0.68, FEET);
    beo.rotation.x = -1.52;
    cart.add(beo); st.mine.push(beo);
    st.bb = bones(beo);
    st.bb.ul = beo.getObjectByName('UpperArmL');
    st.bb.ll = beo.getObjectByName('LowerArmL');
    st.bb.ch = undefined;
    st.bb.ulg = beo.getObjectByName('UpperLegL');   // legs hang over the bed edge
    st.bb.ulr = beo.getObjectByName('UpperLegR');
    st.bb.llg = beo.getObjectByName('LowerLegL');
    st.bb.llr = beo.getObjectByName('LowerLegR');
    const hdB = beo.getObjectByName('Head');
    if (hdB) {
      const bub = H25.snoreBubble(T);               // snore bubble on the nose
      bub.position.set(0, 0.16, 0.12);
      hdB.add(bub); st.bub = bub;
    }
  }
  // obstacles along the route
  for (const o of st.G.obs) {
    const p = rt.at(o.s), r = rightOf(p.hd);
    const wx = p.x + r.x * o.lat, wz = p.z + r.z * o.lat;
    let g = null;
    if (o.kind === 'puddle') {
      g = new T.Mesh(new T.CircleGeometry(0.85, 14), new T.MeshBasicMaterial({ color: 0x4a7fb5, transparent: true, opacity: 0.5 }));
      g.rotation.x = -Math.PI / 2; g.position.set(wx, y + 0.02, wz);
    } else if (o.kind === 'pothole') {
      g = new T.Group();
      const patch = new T.Mesh(new T.CircleGeometry(0.62, 12), lam(0x26262c));
      patch.rotation.x = -Math.PI / 2; patch.position.y = 0.015; g.add(patch);
      const hole = new T.Mesh(new T.CircleGeometry(0.42, 12), lam(0x0c0c10));
      hole.rotation.x = -Math.PI / 2; hole.position.y = 0.03; g.add(hole);
      g.position.set(wx, y, wz);
    } else if (o.kind === 'ganhhang') {
      g = new T.Group();
      const pole = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1.9, 6), lam(0x8a5a2b));
      pole.rotation.z = Math.PI / 2; pole.position.y = 0.62; g.add(pole);
      for (const sx of [-0.8, 0.8]) {
        const bask = new T.Mesh(new T.CylinderGeometry(0.26, 0.2, 0.3, 10), lam(0xc9a24b));
        bask.position.set(sx, 0.45, 0); g.add(bask);
      }
      const umbP = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 1.5, 5), lam(0x6b6b6b));
      umbP.position.set(0, 0.75, 0.3); g.add(umbP);
      const umb = new T.Mesh(new T.CylinderGeometry(0.06, 0.52, 0.26, 8), lam(0xd8453b));
      umb.position.set(0, 1.5, 0.3); g.add(umb);
      g.position.set(wx, y, wz); g.rotation.y = p.hd;
    } else if (o.kind === 'cho') {
      const d = H25.dog(T, 0x9a6a3b);               // stray that barks at the cart
      g = d.g;
      g.position.set(wx, y, wz); g.rotation.y = p.hd + 0.6;
      st.dogs.push({ head: d.head, ph: o.s * 0.7 });
    } else if (o.kind === 'chaucay') {
      g = new T.Group();
      const pot = new T.Mesh(new T.CylinderGeometry(0.2, 0.26, 0.32, 10), lam(0xb5651d));
      pot.position.y = 0.16; g.add(pot);
      const bush = new T.Mesh(gSph, lam(0x3f7d3f));
      bush.scale.set(0.62, 0.55, 0.62); bush.position.y = 0.52; g.add(bush);
      g.position.set(wx, y, wz);
    }
    if (g) add(g);
  }
  // wet street: a sheen ribbon laid along the whole route (no real lights — see hinh_m25)
  add(H25.wetRibbon(T, rt, y));
  // street lamps every ~52 m, alternating sides: emissive head + glow + light pool
  for (let i = 0; i < 5; i++) {
    const s2 = 14 + i * 52;
    if (s2 > L - 8) break;
    const p = rt.at(s2), r = rightOf(p.hd), side = i % 2 ? 2.3 : -2.3, sn = side > 0 ? 1 : -1;
    const g = H25.lampPost(T, -r.x * sn, -r.z * sn);
    g.position.set(p.x + r.x * side, y, p.z + r.z * side);
    add(g);
  }
  // late-night street life near the start: a parked garbage truck, a man beating the
  // street gong, and a second dog sitting by the kerb barking at the passing cart
  const p6 = rt.at(7), r6 = rightOf(p6.hd);
  const truck = H25.garbageTruck(T);
  truck.position.set(p6.x - r6.x * 4.5, y, p6.z - r6.z * 4.5);
  truck.rotation.y = p6.hd + 0.16;
  add(truck);
  const pk = rt.at(14), rk6 = rightOf(pk.hd);
  const keeper = (K.realPerson && K.realPerson(0x7a5230, 'Ông kẻng')) || null;
  if (keeper) {
    keeper.position.set(pk.x + rk6.x * 2.7, y, pk.z + rk6.z * 2.7);
    keeper.rotation.y = Math.atan2(-rk6.x, -rk6.z);   // face the road
    add(keeper); st.keeper = keeper; st.kb = bones(keeper);
    const gs = H25.gong(T);
    gs.g.position.set(pk.x + rk6.x * 1.8, y, pk.z + rk6.z * 1.8);
    gs.g.rotation.y = Math.atan2(-rk6.x, -rk6.z);
    add(gs.g); st.gong = gs;
  }
  const pd = rt.at(17), rd = rightOf(pd.hd);
  const d2 = H25.dog(T, 0x6b4a2f);
  d2.g.position.set(pd.x - rd.x * 2.3, y, pd.z - rd.z * 2.3);
  d2.g.rotation.y = pd.hd + 2.4;                    // turned towards the cart
  add(d2.g); st.dogs.push({ head: d2.head, ph: 2.1 });
  // the door: porch light (off until we arrive) + "NHÀ BÉO" sign + Anh Phong
  const doorP = { x: booth.x, z: booth.z + 1.6 };
  st.doorP = doorP;
  st.beoFrom = new T.Vector3();
  const sign = new T.Group();
  const post = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 2.0, 6), lam(0x6b6b6b));
  post.position.y = 1.0; sign.add(post);
  const board = new T.Mesh(new T.BoxGeometry(1.05, 0.36, 0.06), lam(0xf4f1e6));
  board.position.y = 2.1; sign.add(board);
  if (typeof document !== 'undefined' && document.createElement) {
    try {
      const cv = document.createElement('canvas');
      cv.width = 160; cv.height = 56;
      const c2 = cv.getContext('2d');
      c2.fillStyle = '#f4f1e6'; c2.fillRect(0, 0, 160, 56);
      c2.fillStyle = '#b02a30'; c2.font = '900 30px system-ui, sans-serif';
      c2.textAlign = 'center'; c2.textBaseline = 'middle';
      c2.fillText('NHÀ BÉO', 80, 30);
      board.material = new T.MeshLambertMaterial({ map: new T.CanvasTexture(cv) });
    } catch (e) { /* plain board */ }
  }
  sign.position.set(doorP.x, y, doorP.z);   // final spot chosen once the door frame is known
  add(sign);
  // a real door on the kerb behind the porch light, facing the arriving camera, so the
  // reveal reads as "cửa sáng đèn, gõ cửa (lit door, knock on it)" and not as booth glass
  const hdEnd = st.rt.at(rt.L).hd;
  const fxe = Math.sin(hdEnd), fze = Math.cos(hdEnd);
  const dPanel = new T.Mesh(new T.BoxGeometry(1.0, 2.05, 0.1), lam(0x6b4a2f));
  dPanel.position.set(doorP.x + fxe * 0.75, y + 1.02, doorP.z + fze * 0.75);
  dPanel.rotation.y = hdEnd;
  add(dPanel);
  const dFrame = new T.Mesh(new T.BoxGeometry(1.25, 2.3, 0.08), lam(0x3a2a1a));
  dFrame.position.set(doorP.x + fxe * 0.83, y + 1.15, doorP.z + fze * 0.83);
  dFrame.rotation.y = hdEnd;
  add(dFrame);
  const dKnob = new T.Mesh(new T.SphereGeometry(0.05, 6, 5), lam(0xd8b64a));
  const rk = rightOf(hdEnd);
  dKnob.position.set(doorP.x + fxe * 0.68 + rk.x * 0.34, y + 1.0, doorP.z + fze * 0.68 + rk.z * 0.34);
  add(dKnob);
  // neighbouring tube-house walls flank the door so it reads as a house front, the porch
  // lamp hangs over it (dark until the win), and the sign moves clear of the city pole
  const lamp = H25.porchLamp(T);
  lamp.g.position.set(doorP.x + fxe * 0.75, y + 2.45, doorP.z + fze * 0.75);
  add(lamp.g); st.lamp = lamp;
  for (const sgn of [-1, 1]) {
    const w = H25.houseWall(T);
    w.position.set(doorP.x + rk.x * sgn * 2.5 + fxe * 0.75, y, doorP.z + rk.z * sgn * 2.5 + fze * 0.75);
    w.rotation.y = hdEnd + sgn * 0.24;   // angled inward so the two walls read as one facade
    add(w);
  }
  sign.position.set(doorP.x - fxe * 0.55 - rk.x * 1.7, y, doorP.z - fze * 0.55 - rk.z * 1.7);
  sign.rotation.y = hdEnd;               // board faces the arriving camera, not edge-on
  const phong = (K.realPerson && K.realPerson((K.KIT && K.KIT.copCloth) || 0xcfa23a, 'Anh Phong')) || null;
  st.phong = phong;
  if (phong) {
    phong.position.set(doorP.x + fxe * 0.2, y, doorP.z + fze * 0.2);
    phong.rotation.y = hdEnd + Math.PI;   // face the arriver, station behind him
    phong.visible = false;
    add(phong);
  }
  // map flag "Nhà Béo" — the twist is not revealed before arrival. guide:false keeps
  // story's road-grid guidance (needle + "going further away" toast) off this run: the
  // cart deliberately leaves the road network, so road metres climb mid-loop and the
  // framework misreads it. The flag itself we paint on the hud map layer below.
  try { K.setBeacon([{ x: booth.x, z: booth.z, color: (K.KIT && K.KIT.uiGold) || 0xffd24a, h: 14, label: 'Nhà Béo', guide: false }]); } catch (e) { /* no beacon */ }
  try {
    const hud = K.ctx && K.ctx.hud, bx = booth.x, bz = booth.z;
    if (hud && typeof hud.addMapLayer === 'function') {
      const fl = (g, W2M, S, big) => {
        const q = W2M(bx, bz);
        const H = big ? Math.max(38, S / 12) : S / 11, W = H * 0.72;   // same size as story's flags
        const mx = Math.min(Math.max(q[0], 6), S - W - 4), my = Math.min(Math.max(q[1], H + 4), S - 5);
        g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
        g.strokeStyle = '#1a1206'; g.lineWidth = H * 0.16;
        g.beginPath(); g.moveTo(mx, my); g.lineTo(mx, my - H); g.stroke();
        g.beginPath(); g.moveTo(mx, my - H); g.lineTo(mx + W, my - H * 0.9); g.lineTo(mx + W * 0.82, my - H * 0.68); g.lineTo(mx + W, my - H * 0.44); g.lineTo(mx, my - H * 0.4); g.closePath();
        g.lineWidth = H * 0.1; g.stroke(); g.fillStyle = '#ffd24a'; g.fill();
        g.strokeStyle = '#ffffff'; g.lineWidth = H * 0.07;
        g.beginPath(); g.moveTo(mx, my); g.lineTo(mx, my - H); g.stroke();
        if (big) {
          g.font = '800 ' + Math.round(S / 48) + 'px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
          g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.fillStyle = '#ffd24a';
          g.strokeText('Nhà Béo', mx + W, my - H * 0.6); g.fillText('Nhà Béo', mx + W, my - H * 0.6);
        }
        g.restore();
      };
      fl.storyDest = true;   // HUD keeps this layer bright while a story mission is active (like story.js destLayer)
      hud.addMapLayer(fl);
    }
  } catch (e) { /* no hud: no map flag, the mission itself is unaffected */ }
  st.cam = { p: [bs.x - 4, y + 2.6, bs.z + 1.2], l: [bs.x, y + 1, bs.z], daybeo: true };
  K.ctx.freeCam = st.cam;
  st.off = ui(st, K);
}

// ---------------------------------------------------------------- overlay UI
function ui(st, K) {
  if (typeof document === 'undefined') return () => {};
  const el = document.createElement('div');
  el.id = 'daybeoUI';
  el.style.cssText = 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:60;pointer-events:none;font-family:system-ui,sans-serif;text-align:center;user-select:none;';
  el.innerHTML =
    '<div id="dbSay" style="display:none;color:#ffe9a8;font:800 16px system-ui,sans-serif;text-shadow:0 2px 4px #000;margin-bottom:6px;max-width:440px;"></div>' +
    '<div id="dbHint" style="color:#ffd24a;font:900 17px system-ui,sans-serif;text-shadow:0 2px 4px #000;margin-bottom:6px;"></div>' +
    '<div style="position:relative;width:230px;height:12px;background:#1c2026cc;border:2px solid #5a6472;border-radius:6px;margin:8px auto 0;">' +
    '<i style="position:absolute;left:0;top:0;bottom:0;width:14px;background:#b02a30aa;border-radius:3px 0 0 3px;"></i>' +
    '<i style="position:absolute;right:0;top:0;bottom:0;width:14px;background:#b02a30aa;border-radius:0 3px 3px 0;"></i>' +
    '<b id="dbDot" style="position:absolute;top:-2px;width:10px;height:16px;border-radius:5px;background:#ffd24a;left:108px;"></b>' +
    '</div>';
  document.body.appendChild(el);
  st.el = el;
  st.keys = {
    hint: el.querySelector('#dbHint'),
    dot: el.querySelector('#dbDot'), say: el.querySelector('#dbSay'),
  };
  const live = () => !st.over && st.G && !(K.ctx.state && K.ctx.state.paused);
  const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];
  const kd = (e) => {
    if (!live() || KEYS.indexOf(e.code) < 0) return;
    e.preventDefault(); e.stopPropagation();
    press(st.G, e.code);
  };
  const ku = (e) => {
    if (!st.G || KEYS.indexOf(e.code) < 0) return;
    release(st.G, e.code);
  };
  const blur = () => { if (st.G) for (const c of KEYS) release(st.G, c); };
  window.addEventListener('keydown', kd, true);
  window.addEventListener('keyup', ku, true);
  window.addEventListener('blur', blur);
  return () => {
    window.removeEventListener('keydown', kd, true);
    window.removeEventListener('keyup', ku, true);
    window.removeEventListener('blur', blur);
    if (el.parentNode) el.parentNode.removeChild(el);
  };
}
function drawUi(st) {
  const k = st.keys, G = st.G;
  if (!k || !G || st.won) return;
  const rb = G.rB;
  let hint, col;
  if (G.phase === 'fall') {
    hint = 'RỤNG BÉO! Bấm SPACE kéo lên (' + G.pulls + '/' + G.needPulls + ')';
    col = '#ff4d6d';
  } else if (Math.abs(rb) > 0.72) {
    hint = 'Béo sắp rụng!! Bấm ' + (rb > 0 ? '←' : '→') + ' kéo về';
    col = '#ff4d6d';
  } else if (Math.abs(rb) > 0.4) {
    hint = 'Béo trượt ra mép — bấm ' + (rb > 0 ? '←' : '→') + ' kéo về';
    col = '#ffd24a';
  } else { hint = ''; col = '#e8edf4'; }
  k.hint.textContent = hint;
  k.hint.style.color = col;
  k.dot.style.left = (clamp((rb + 1) / 2, 0, 1) * 216) + 'px';
  k.dot.style.background = Math.abs(rb) > 0.72 ? '#ff4d6d' : '#ffd24a';
}

// ---------------------------------------------------------------- events → sound + big text
// the framework's big centre cue (K.cue) expires in 1 s in a live browser, but under the
// studio's gated frames it can linger over the street — once Beo is back on the cart or
// the run is won, clear it so nothing big covers the scene.
function hideCue() {
  try {
    const c = typeof document !== 'undefined' && document.getElementById('st-cue');
    if (c) c.style.display = 'none';
  } catch (e) { /* headless */ }
}
function onEv(e, st, K) {
  if (e === 'win') {
    st.won = true; st.winT = 0;
    if (st.lamp) st.lamp.setI(0);
    hideCue();
    if (st.off) st.off();
    st.off = () => {};
    st.el = null; st.keys = null;
    snd(K, 520, 780, 0.25, 0.1, 'triangle');
    return;
  }
  const t = e[0];
  // Beo's direction lines: bottom subtitle, not the big centre cue — a cue would cover
  // the street right when the player needs to watch the cart (owner hates big text).
  if (t === 'cue') {
    const l = e[1];
    st.sayT = 3.6;
    if (st.keys && st.keys.say) { st.keys.say.textContent = l.vi; st.keys.say.style.display = 'block'; }
    return;
  }
  if (t === 're') { snd(K, 220, 170, 0.12, 0.07, 'sine'); return; }
  if (t === 'nuoc') { snd(K, 800, 250, 0.2, 0.09, 'sine'); return; }
  if (t === 'buga') { snd(K, 120, 60, 0.15, 0.18, 'sawtooth'); return; }
  if (t === 'ganhhang') { snd(K, 340, 180, 0.15, 0.13, 'square'); return; }
  if (t === 'cho') { snd(K, 700, 350, 0.15, 0.16, 'sawtooth'); return; }
  if (t === 'chaucay') { snd(K, 400, 150, 0.18, 0.14, 'triangle'); return; }
  if (t === 'rung') {
    K.cue('RỤNG BÉO!', "Beo's off!", '#ff4d6d', 1.0, 0.9);
    snd(K, 300, 60, 0.4, 0.2, 'sawtooth');
    return;
  }
  if (t === 'keo') { const f = e[1]; snd(K, 300 + 250 * f, 520 + 300 * f, 0.07, 0.11, 'triangle'); st.yank = 1; return; }
  if (t === 'len') { hideCue(); snd(K, 500, 900, 0.15, 0.13, 'triangle'); }
}

// ---------------------------------------------------------------- per-frame visuals
function pose(st, K, h) {
  const G = st.G, rt = st.rt, y = st.y;
  const cp = rt.at(G.s);
  let d = cp.hd - st.hdShow;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  st.hdShow += d * Math.min(1, 8 * h);
  const rc = rightOf(st.hdShow);
  const cx = cp.x + rc.x * G.rC, cz = cp.z + rc.z * G.rC;
  const vN = G.v / (G.base + G.boost);
  const inSlope = G.s >= G.slopeA * G.L && G.s <= G.slopeB * G.L;
  st.cart.position.set(cx, y, cz);
  st.cart.rotation.set(inSlope ? -0.07 : 0, st.hdShow, clamp(-G.steer * 0.06 - Math.sin(G.t * 1.9) * 0.03 * (0.3 + vN), -0.14, 0.14), 'YXZ');
  // Beo slides with rB; on a fall he drops to the road and gets yanked back up
  st.rBv += (G.rB - st.rBv) * Math.min(1, 7 * h);
  const fallT = G.phase === 'fall' ? 1 - G.pulls / G.needPulls : 0;
  st.beoFall += (fallT - st.beoFall) * Math.min(1, 6 * h);
  st.yank *= Math.pow(0.015, h);
  const beo = st.beo;
  if (beo && !st.won && beo.parent === st.cart) {
    // on a fall he rolls off onto the road (VIEC: "Béo lăn xuống"), lying beside the
    // cart until Space hauls him back up
    beo.position.set(
      -st.rBv * (0.5 + 0.45 * st.beoFall),
      0.68 - st.beoFall * 0.55 + st.yank * Math.sin(st.time * 42) * 0.05,
      FEET + st.beoFall * 0.12
    );
    beo.rotation.set(-1.52 + st.beoFall * 0.12, 0,
      (G.rB >= 0 ? 1 : -1) * (0.55 * st.beoFall + st.yank * 0.18) + Math.sin(st.time * 1.9) * 0.045, 'YXZ');
  }
  // snoring belly, one arm dangling off the bed, head tipped back
  const bb = st.bb;
  if (beo && bb) {
    if (bb.ch === undefined) bb.ch = beo.getObjectByName('Chest');
    if (bb.ch) {
      if (st.beoBase == null) st.beoBase = bb.ch.scale.x || 1;
      bb.ch.scale.setScalar(st.beoBase * (1 + 0.06 * Math.sin(st.time * 2.0)));
    }
    if (bb.hd) bb.hd.rotation.set(0.12 + 0.05 * Math.sin(st.time * 2.0 + 0.6), 0, 0);
    if (bb.ua) bb.ua.rotation.set(0.25, 0, 1.25);
    if (bb.ul) bb.ul.rotation.set(-0.7, 0, -0.25);
    if (bb.la) bb.la.rotation.set(-0.9, 0, 0);
    // legs hang over the bed edge and swing with the cart's sway
    if (bb.ulg) {
      const sw = Math.sin(st.time * 1.9) * 0.16 * (0.4 + vN);
      bb.ulg.rotation.x = 0.42 + sw; bb.ulr.rotation.x = 0.5 - sw;
      bb.llg.rotation.x = -0.55 + sw * 0.6; bb.llr.rotation.x = -0.62 - sw * 0.6;
    }
  }
  // Minh: arms locked on the handles; yank when hauling Beo up; knock at the door
  const pg = K.ctx.player && K.ctx.player.group;
  if (pg) {
    if (!st.pb) {
      st.pb = bones(pg);
      st.pb.ul = pg.getObjectByName('UpperArmL');
      st.pb.ll = pg.getObjectByName('LowerArmL');
    }
    const pb = st.pb;
    if (st.won && st.knocks > 0 && st.winT < 1.35) {
      if (pb.ua) pb.ua.rotation.set(-0.75 + Math.sin(st.winT * 19) * 0.45, 0, 0.15);
      if (pb.la) pb.la.rotation.set(-0.5, 0, 0);
    } else if (G.phase === 'fall') {
      const ay = -1.25 - st.yank * 0.55;
      if (pb.ua) pb.ua.rotation.set(ay, 0, 0.18);
      if (pb.ul) pb.ul.rotation.set(ay, 0, -0.18);
      if (pb.la) pb.la.rotation.set(-0.35, 0, 0);
      if (pb.ll) pb.ll.rotation.set(-0.35, 0, 0);
    } else {
      const pump = inSlope ? Math.sin(st.time * 9) * 0.12 : 0;
      if (pb.ua) pb.ua.rotation.set(-1.12 + pump, 0, 0.14);
      if (pb.ul) pb.ul.rotation.set(-1.12 - pump, 0, -0.14);
      if (pb.la) pb.la.rotation.set(-0.4, 0, 0);
      if (pb.ll) pb.ll.rotation.set(-0.4, 0, 0);
      if (pb.hd) pb.hd.rotation.set(inSlope ? 0.28 + Math.sin(st.time * 9) * 0.05 : 0.05, 0, 0);
    }
  }
  // nose bubble swells with the snore; stray dogs bark; the kẻng man keeps swinging
  if (st.bub) st.bub.scale.setScalar(0.55 + 0.75 * Math.max(0, Math.sin(st.time * 2.0)));
  for (const d of st.dogs || []) {
    const bk = Math.pow(Math.max(0, Math.sin(st.time * 2.6 + d.ph)), 8);
    d.head.rotation.x = -0.1 + bk * 0.55;
    d.head.scale.setScalar(1 + bk * 0.12);
  }
  if (st.kb && st.kb.ua) {
    st.kb.ua.rotation.x = -0.5 + Math.sin(st.time * 3.4) * 0.55;
    if (st.kb.la) st.kb.la.rotation.x = -0.6 + Math.sin(st.time * 3.4 + 0.4) * 0.4;
  }
  if (st.gong) st.gong.mallet.rotation.x = Math.sin(st.time * 3.4) * 0.6;
}
function place(st, K) {
  const pl = K.ctx.player, s = pl && pl.state;
  if (!s || !st.rt) return;
  const G = st.G;
  const spd = G.phase === 'push' ? G.v : 0;
  const p = st.rt.at(Math.max(0, G.s - 1.95));
  const r = rightOf(p.hd);
  const mx = p.x + r.x * G.rC, mz = p.z + r.z * G.rC;
  s.x = mx; s.z = mz; s.y = st.y; s.onGround = true;
  s.heading = st.hdShow;
  s.vx = Math.sin(st.hdShow) * spd; s.vz = Math.cos(st.hdShow) * spd;
  const pg = pl.group;
  if (pg) pg.position.set(mx, st.y, mz);
}
function camUpd(st, K, h) {
  const cam = st.cam, G = st.G, y = st.y;
  const cp = st.rt.at(G.s), rc = rightOf(st.hdShow);
  const tx = cp.x + rc.x * G.rC, tz = cp.z + rc.z * G.rC;
  const fx = Math.sin(st.hdShow), fz = Math.cos(st.hdShow);
  let tpx, tpz, tlx, tlz, tly;
  if (st.won) {
    // high street-side view looking back at the door: doorway + Phong + sign land in
    // the clear band above the objective panel
    tpx = st.doorP.x - fx * 4.0 + rc.x * 2.6; tpz = st.doorP.z - fz * 4.0 + rc.z * 2.6;
    tlx = st.doorP.x; tlz = st.doorP.z; tly = y + 0.8;
  } else if (G.phase === 'fall') {
    // Beo rolls off to lateral +sign(rB)*0.95 (pose + cart rotation): stand on HIS side
    // and aim at his real body, so the cart + Minh frame behind him instead of hiding him
    const bw = st.beoW || (st.beoW = new st.T.Vector3());
    let bxo = tx, bzo = tz;
    if (st.beo && st.beo.parent) { try { st.beo.getWorldPosition(bw); bxo = bw.x; bzo = bw.z; } catch (e) { /* cart fallback */ } }
    let dx = bxo - tx, dz = bzo - tz, L = Math.hypot(dx, dz);
    if (L < 0.25) { const s = G.rB >= 0 ? 1 : -1; dx = rc.x * s; dz = rc.z * s; L = 1; }
    const ux = dx / L, uz = dz / L;
    tpx = bxo + ux * 2.5 - fx * 1.1; tpz = bzo + uz * 2.5 - fz * 1.1;
    tlx = bxo - ux * 0.5; tlz = bzo - uz * 0.5; tly = y + 0.3;
  } else {
    // behind Minh and a little to the side: the road ahead and everything lying on it is in view
    tpx = tx + rc.x * 1.7 - fx * 5.4; tpz = tz + rc.z * 1.7 - fz * 5.4;
    tlx = tx + fx * 2.6; tlz = tz + fz * 2.6; tly = y + 0.7;
  }
  const k = Math.min(1, (st.won ? 2.2 : 3.4) * h);
  cam.p[0] += (tpx - cam.p[0]) * k;
  cam.p[1] += (y + (st.won ? 2.4 : G.phase === 'fall' ? 2.6 : 3.5) - cam.p[1]) * k;
  cam.p[2] += (tpz - cam.p[2]) * k;
  cam.l[0] += (tlx - cam.l[0]) * k;
  cam.l[1] += (tly - cam.l[1]) * k;
  cam.l[2] += (tlz - cam.l[2]) * k;
}
function doorStage(st, K, h) {
  const wt = (st.winT += h);
  // porch light comes on
  if (wt > 0.35 && st.lamp) {
    st.lampI = Math.min(1, st.lampI + 2.5 * h);
    st.lamp.setI(st.lampI);
    if (!st.litSnd) { st.litSnd = true; snd(K, 700, 950, 0.08, 0.08, 'square'); }
  }
  // three knocks
  if (wt > 0.6) {
    const kn = Math.min(3, Math.floor((wt - 0.6) / 0.3) + 1);
    if (kn > st.knocks) {
      st.knocks = kn;
      snd(K, 170, 90, 0.08, 0.2, 'square');
      snd(K, 150, 80, 0.08, 0.16, 'square');
    }
  }
  // Beo shuffles off the cart towards the door, standing up as he goes (sleepwalking)
  if (wt > 0.95 && st.beoDoor == null) {
    st.beoDoor = true;
    const beo = st.beo;
    if (beo && st.cart) {
      try {
        beo.getWorldPosition(st.beoFrom);
        st.cart.remove(beo);
        st.scene.add(beo);
        beo.position.copy(st.beoFrom);
      } catch (e) { st.beoDoor = -1; }
    } else st.beoDoor = -1;
  }
  if (st.beoDoor === 1 || (st.beoDoor === true && st.beo)) {
    const t2 = clamp((wt - 0.95) / 0.75, 0, 1);   // arrives at the door before the 2.0 cut
    const beo = st.beo;
    // stand beside the door on the camera side (not a world-axis diagonal, which hid
    // him behind the cart): next to Phong, both facing the arriver
    const he = st.rt.at(st.rt.L).hd, rk = rightOf(he);
    const tx2 = st.doorP.x + rk.x * 0.95, tz2 = st.doorP.z + rk.z * 0.95;
    beo.position.x = st.beoFrom.x + (tx2 - st.beoFrom.x) * t2;
    beo.position.z = st.beoFrom.z + (tz2 - st.beoFrom.z) * t2;
    beo.position.y = st.y + 0.68 * (1 - t2);
    beo.rotation.set(-1.52 * (1 - t2), he + Math.PI, 0, 'YXZ');
  }
  // Anh Phong opens the door
  if (wt > 1.3 && st.phong && !st.phongShown) {
    st.phongShown = true;
    st.phong.visible = true;
    snd(K, 240, 180, 0.12, 0.1, 'sine');
  }
  if (wt > 2.0 && !st.over) {
    st.over = true;
    if (st.off) st.off();
    st.off = () => {};
    K.succeed();
  }
}

// ---------------------------------------------------------------- framework hooks
export function tick(h, st, def, K) {
  if (st.over || !st.G || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  st.time += h;
  if (st.sayT > 0) {   // Beo's subtitle fades out on its own
    st.sayT -= h;
    if (st.sayT <= 0 && st.keys && st.keys.say) st.keys.say.style.display = 'none';
  }
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  step(st.G, h);
  for (const e of st.G.ev.splice(0)) { onEv(e, st, K); if (st.over) return; }
  pose(st, K, h);
  place(st, K);
  camUpd(st, K, h);
  drawUi(st);
  if (st.won) doorStage(st, K, h);
}
export function hud(st, def, en) {
  const G = st && st.G;
  if (!G) return { prog: '', bar: 0 };
  const left = Math.max(0, Math.ceil(G.L - G.s));
  return {
    prog: en
      ? left + ' m to Beo\u2019s door · Beo fell ' + G.falls + ' time' + (G.falls === 1 ? '' : 's')
      : 'Còn ' + left + ' m · Béo rụng ' + G.falls + ' lần',
    bar: clamp(G.s / G.L, 0, 1),
  };
}
export function end(st, thiz, K) {
  st.over = true;
  if (st.off) st.off();
  st.off = () => {};
  if (K.ctx.freeCam && K.ctx.freeCam.daybeo) K.ctx.freeCam = null;
  // aborted midway: back to the bar kerb. Won: left at the door, where the story ends.
  if (!st.won && !K.dead() && st.startPt) {
    try { K.ctx.player.teleport(st.startPt.x, st.startPt.z, st.startHd || 0); } catch (e) { /* headless */ }
  }
  const pg = K.ctx.player && K.ctx.player.group;
  if (pg) { pg.rotation.x = 0; pg.rotation.z = 0; }
  for (const m of st.mine || []) if (m && m.parent) m.parent.remove(m);
  st.mine = [];
  st.cart = null; st.beo = null; st.phong = null; st.bb = null; st.pb = null;
  st.lamp = null; st.cam = null; st.G = null; st.el = null; st.keys = null; st.scene = null;
  st.dogs = null; st.bub = null; st.keeper = null; st.kb = null; st.gong = null;
}
export const troDaybeo = { init, tick, hud, key: () => false, end };