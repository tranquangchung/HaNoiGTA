// tro_hungdo.js — ch4m19 "Hứng đồ chuyển nhà": grandma is moving house and THROWS
// everything down from the floors above. Minh runs left/right below holding a big
// blanket: catch 30 things, 5 smashed = redo. One rule, arrows only. Rules are pure
// (node-testable); the scene contract follows tro_dzo.js / tro_dapchuot.js.
export const TOTAL = 30, BREAKS = 5, RUN = 7.5, CATCH_R = 1.05, SPAN = 5.3, CATCH_Y = 1.05;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, k) => a + (b - a) * k;
// pillow and cat fall slow and wobbly, the chunky TV falls fast
const TYPES = [
  { id: 'goi', t: 2.5, w: 2.0 },
  { id: 'chan', t: 2.3, w: 1.8 },
  { id: 'noi', t: 1.95, w: 1.8 },
  { id: 'quat', t: 1.85, w: 1.5 },
  { id: 'tivi', t: 1.5, w: 1.3 },
  { id: 'cay', t: 1.8, w: 1.5 },
  { id: 'vit', t: 2.1, w: 1.1 },
  { id: 'ghe', t: 1.75, w: 1.3 },
  { id: 'meo', t: 2.9, w: 0.9 },
];
const KIND_COL = { goi: 0xf2efe4, chan: 0x4f7fd0, noi: 0xd8d8dc, quat: 0x3a6fb0, tivi: 0x4a3b2c, cay: 0xb5623b, vit: 0xf2c53d, ghe: 0x2fa866, meo: 0xd9843b };

// ---------------------------------------------------------------- rules (no three.js, testable)
export function newGame(rnd) {
  const G = { rnd: rnd || Math.random, ev: [], over: '', nid: 1 }; restart(G); return G;
}
function restart(G) { Object.assign(G, { phase: 'play', wait: 0, t: 0, n: 0, caught: 0, broken: 0, items: [] }); G.sched = schedule(G); }
// Spawn schedule. Landing gaps never drop below 0.62s and every landing stays within
// running reach of the previous one, so the end-game "two at once" is busy but fair.
function schedule(G) {
  const r = G.rnd, list = [];
  let wsum = 0; for (const k of TYPES) wsum += k.w;
  const meoAt = 8 + ((r() * 10) | 0);            // one guaranteed cat, somewhere mid-game
  let t = 0, prevLand = 0, prevU = 0;
  for (let i = 0; i < TOTAL; i++) {
    t += i === 0 ? 0.55 : lerp(2.0, 0.78, i / (TOTAL - 1)) * (0.85 + r() * 0.3);   // first thing drops fast: something to do right away
    let kp = TYPES[0];
    if (i === meoAt) kp = TYPES[TYPES.length - 1];
    else { let q = r() * wsum; for (const k of TYPES) { q -= k.w; if (q <= 0) { kp = k; break; } } }
    const fallT = kp.t * (0.92 + r() * 0.16);
    let landT = t + fallT;
    if (landT < prevLand + 0.62) { t += prevLand + 0.62 - landT; landT = prevLand + 0.62; }
    const reach = RUN * (landT - prevLand) * 0.72;
    let uL = (r() * 2 - 1) * SPAN;
    if (Math.abs(uL - prevU) > reach) uL = clamp(prevU + Math.sign(uL - prevU) * reach, -SPAN, SPAN);
    list.push({ at: t, kind: kp.id, fallT, landT, uL, who: i % 3 });
    prevLand = landT; prevU = uL;
  }
  return list;
}
export function step(G, h, u) {
  if (G.over) return;
  if (G.phase === 'thua') { G.wait -= h; if (G.wait <= 0) { restart(G); G.ev.push('lai'); } return; }   // up the stairs with it and again
  G.t += h;
  while (G.n < TOTAL && G.t >= G.sched[G.n].at) {
    const it = G.sched[G.n++]; it.st = 'air'; it.k = 0; it.id = G.nid++;
    G.items.push(it); G.ev.push(['nem', it]);
  }
  let air = 0;
  for (const it of G.items) {
    if (it.st === 'air') {
      air++;
      it.k = Math.min(1, it.k + h / it.fallT);
      if (it.k >= 1) {
        if (Math.abs(it.uL - u) <= CATCH_R) { it.st = 'fly'; it.rt = 0; G.caught++; G.ev.push(['trung', it]); }
        else { it.st = 'smash'; it.gone = true; G.broken++; G.ev.push(['vo', it]); if (G.broken >= BREAKS) { G.phase = 'thua'; G.wait = 2; G.items = []; G.ev.push('thua'); return; } }
      }
    } else if (it.st === 'fly') { it.rt += h; if (it.rt > 0.95) it.gone = true; }
  }
  if (G.items.some((it) => it.gone)) G.items = G.items.filter((it) => !it.gone);
  if (!G.over && G.n >= TOTAL && !air) { G.over = 'win'; G.ev.push('win'); }
}

// ---------------------------------------------------------------- sound
let AC = null;
function snd(K, f0, f1, t, v, type) {
  if (typeof AudioContext === 'undefined' || (K.ctx.audio && K.ctx.audio.muted)) return;
  try {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t);
    o.connect(g); g.connect(AC.destination); o.start(n); o.stop(n + t);
  } catch (e) { /* no audio */ }
}

// ---------------------------------------------------------------- shared geometry (module cache, survives replays)
let SG = null;
function sg(K) {
  if (!SG) {
    const T = K.THREE;
    SG = { sph: new T.SphereGeometry(0.5, 10, 8), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 12), box: new T.BoxGeometry(1, 1, 1), mats: {} };
  }
  return SG;
}
function sm(K, color) {
  const S = sg(K);
  if (!S.mats[color]) S.mats[color] = new K.THREE.MeshLambertMaterial({ color });
  return S.mats[color];
}
const bones = (g) => ({
  ua: g && g.getObjectByName('UpperArmR'), la: g && g.getObjectByName('LowerArmR'),
  ula: g && g.getObjectByName('UpperArmL'), hla: g && g.getObjectByName('LowerArmL'),
  hd: g && g.getObjectByName('Head'),
});

// The falling stuff: pillow, folded blanket, rice cooker, fan, chunky TV, flower pot,
// rubber duck, plastic chair, and the cat (legs in userData for the mid-air spread).
function makeItem(K, kind) {
  const T = K.THREE, g = new T.Group();
  const m = (c) => new T.Mesh(sg(K).sph, sm(K, c));
  const bx = (c) => new T.Mesh(sg(K).box, sm(K, c));
  const cy = (c) => new T.Mesh(sg(K).cyl, sm(K, c));
  const put = (q, x, y, z, sx, sy, sz) => { q.position.set(x, y, z); q.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz); g.add(q); return q; };
  if (kind === 'goi') { put(m(0xf2efe4), 0, 0, 0, 0.66, 0.2, 0.46); put(m(0xdcd6c4), 0, 0.03, 0, 0.48, 0.1, 0.3); }
  else if (kind === 'chan') { put(bx(0x4f7fd0), 0, 0, 0, 0.56, 0.2, 0.42); put(bx(0xe8e2d2), 0, 0.13, 0, 0.56, 0.05, 0.42); }
  else if (kind === 'noi') { put(cy(0xd8d8dc), 0, 0, 0, 0.42, 0.36, 0.42); put(bx(0x33333a), 0, 0.21, 0, 0.3, 0.06, 0.12); }
  else if (kind === 'quat') { put(cy(0x3a6fb0), 0, -0.16, 0, 0.16, 0.3, 0.16); put(m(0xc9ccd1), 0, 0.08, 0, 0.44, 0.44, 0.14); put(m(0x3a6fb0), 0, 0.08, 0.09, 0.13); }
  else if (kind === 'tivi') { put(bx(0x4a3b2c), 0, 0, 0, 0.56, 0.46, 0.5); put(bx(0x9fd8e8), 0, 0.02, 0.25, 0.4, 0.3, 0.04); }
  else if (kind === 'cay') { put(cy(0xb5623b), 0, -0.08, 0, 0.36, 0.3, 0.36); put(m(0x3f7d3a), 0, 0.2, 0, 0.46, 0.42, 0.46); }
  else if (kind === 'vit') {
    put(m(0xf2c53d), 0, 0, 0, 0.4, 0.32, 0.5); put(m(0xf2c53d), 0, 0.2, 0.2, 0.24);
    put(bx(0xe8752a), 0, 0.17, 0.36, 0.12, 0.06, 0.12);
    put(m(0x111111), 0.08, 0.25, 0.28, 0.04); put(m(0x111111), -0.08, 0.25, 0.28, 0.04);
  }
  else if (kind === 'ghe') {
    put(bx(0x2fa866), 0, 0.05, 0, 0.46, 0.07, 0.46); put(bx(0x2fa866), 0, 0.3, -0.2, 0.46, 0.44, 0.06);
    for (const lx of [-0.18, 0.18]) for (const lz of [-0.18, 0.18]) put(bx(0x27915a), lx, -0.16, lz, 0.05, 0.34, 0.05);
  } else {
    put(m(0xd9843b), 0, 0, 0, 0.34, 0.26, 0.52); put(m(0xd9843b), 0, 0.12, 0.3, 0.26);
    for (const s of [-1, 1]) put(m(0xc07030), s * 0.09, 0.27, 0.28, 0.07, 0.09, 0.04);
    put(m(0x111111), 0.06, 0.16, 0.42, 0.035); put(m(0x111111), -0.06, 0.16, 0.42, 0.035);
    put(m(0xc07030), 0, 0.12, -0.32, 0.05, 0.05, 0.24);
    g.userData.legs = [];
    for (const lx of [-0.11, 0.11]) for (const lz of [-0.15, 0.15]) g.userData.legs.push(put(m(0xc07030), lx, -0.15, lz, 0.05, 0.18, 0.05));
  }
  return g;
}

// ---------------------------------------------------------------- scene
// Brick plaza on open ground by the lake, a 5-floor old apartment facade straight
// into a fixed camera. u = screen right, c = towards the camera. Bà paces the 4th
// floor balcony, Mẹ and Em bé lean out of other windows; all three throw.
export function init(st, def, spot, K) {
  st.mine = []; st.drops = []; st.vis = {}; st.pile = []; st.pileN = 0;
  st.G = newGame(); st.time = 0; st.u = 0; st.dir = 0; st.keys = { l: false, r: false };
  st.throwT = [0, 0, 0]; st.baU = 0; st.won = 0;
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  const lake = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 };
  const p0 = { x: lake.x + Math.cos(0.25) * 318, z: lake.z + Math.sin(0.25) * 318 };
  let y = 0; try { y = K.ctx.city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  const cx = Math.cos(0.25), cz = Math.sin(0.25);
  st.f = { x: p0.x, y, z: p0.z, cx, cz, ux: cz, uz: -cx };
  const at = (u, c) => ({ x: p0.x + st.f.ux * u + cx * c, z: p0.z + st.f.uz * u + cz * c });
  const add = (g, u, c, ry, h) => { const p = at(u, c); g.position.set(p.x, y + (h || 0), p.z); g.rotation.order = 'YXZ'; g.rotation.y = ry || 0; K.ctx.scene.add(g); st.mine.push(g); return g; };
  const face = Math.atan2(cx, cz);
  const bx = (col, w, h, d, u, c, yy) => { const m = new T.Mesh(sg(K).box, sm(K, col)); m.scale.set(w, h, d); return add(m, u, c, face, yy); };
  const cy = (col, w, h, u, c, yy) => { const m = new T.Mesh(sg(K).cyl, sm(K, col)); m.scale.set(w, h, w); return add(m, u, c, face, yy); };
  // brick plaza with a darker border + low walls on three sides
  bx(0xa9705a, 19.5, 0.1, 14, 0, -0.5, 0.0);
  bx(0x8a5a46, 19.5, 0.12, 0.5, 0, 6.1, 0.03); bx(0x8a5a46, 0.5, 0.12, 13.4, -9.3, -0.5, 0.03); bx(0x8a5a46, 0.5, 0.12, 13.4, 9.3, -0.5, 0.03);
  bx(0xb9b2a4, 0.3, 0.55, 14, -9.6, -0.5, 0.27); bx(0xb9b2a4, 0.3, 0.55, 14, 9.6, -0.5, 0.27); bx(0xb9b2a4, 19.5, 0.55, 0.3, 0, 6.45, 0.27);
  // the facade: 5 floors, floor bands, windows (some lit), old green gate, blank sign
  bx(0xc2a878, 17, 14, 3, 0, -5.6, 7);
  bx(0x8a4a3a, 17.8, 0.4, 3.8, 0, -5.6, 14.2);
  for (let f = 1; f < 5; f++) bx(0xa8905f, 17, 0.14, 3.1, 0, -5.6, f * 2.8);
  const COLS = [-6.3, -2.1, 2.1, 6.3];
  for (let f = 0; f < 5; f++) for (let ci = 0; ci < 4; ci++) {
    const lit = (f * 7 + ci * 3) % 4 === 0;
    bx(lit ? 0xffd98a : 0x2a3a4a, 1.1, 1.3, 0.12, COLS[ci], -4.04, f * 2.8 + 1.7);
  }
  bx(0x3f6b52, 2.2, 2.3, 0.16, 0, -4.0, 1.15);
  bx(0xd8453b, 3.4, 0.55, 0.12, 0, -3.96, 2.85);
  // chuồng cọp: steel bars on a few windows
  for (const fc of [[1, 2], [2, 0], [3, 3], [4, 2]]) for (const du of [-0.38, 0, 0.38]) cy(0x3a3d42, 0.07, 1.7, COLS[fc[1]] + du, -3.92, fc[0] * 2.8 + 1.6);
  // sills the throwers stand on + a few flower pots
  const sill = (u, f) => bx(0x9a9a92, 1.35, 0.12, 0.44, u, -3.88, f * 2.8 + 1.02);
  sill(-2.1, 2); sill(2.1, 1);
  for (const fc of [[1, 3], [2, 2], [4, 1]]) {
    const u = COLS[fc[1]]; sill(u, fc[0]);
    cy(0xb5623b, 0.34, 0.3, u + 0.38, -3.88, fc[0] * 2.8 + 1.23);
    const leaf = new T.Mesh(sg(K).sph, sm(K, 0x3f7d3a)); leaf.scale.setScalar(0.42); add(leaf, u + 0.38, -3.88, 0, fc[0] * 2.8 + 1.52);
  }
  // Bà's balcony on the 4th floor: slab + railing
  bx(0x9a9a92, 3.2, 0.18, 1.5, 0, -3.5, 8.31);
  bx(0x6a6f78, 3.2, 0.08, 0.08, 0, -2.85, 9.35);
  for (const su of [-1.56, 1.56]) bx(0x6a6f78, 0.08, 0.08, 1.4, su, -3.5, 9.35);
  for (let i = 0; i < 6; i++) cy(0x6a6f78, 0.06, 0.9, -1.25 + i * 0.5, -2.85, 8.88);
  // clotheslines with laundry, both sides of the facade
  bx(0x555a60, 5.4, 0.05, 0.05, -5.6, -3.9, 10.7);
  for (let i = 0; i < 3; i++) bx([0xe86a6a, 0x6ab7e8, 0xf2e05f][i], 0.55, 0.75, 0.06, -7.2 + i * 1.6, -3.86, 10.25);
  bx(0x555a60, 5.4, 0.05, 0.05, 5.6, -3.9, 8.6);
  for (let i = 0; i < 3; i++) bx([0x7fd08a, 0xd08ad0, 0xf0f0e0][i], 0.55, 0.75, 0.06, 4.0 + i * 1.6, -3.86, 8.15);
  // the xe ba gác waiting at the right: bed, sides, wheels, shafts
  const cart = new T.Group();
  const cb = (col, w, h, d, x, yy, z) => { const m = new T.Mesh(sg(K).box, sm(K, col)); m.scale.set(w, h, d); m.position.set(x, yy, z); cart.add(m); return m; };
  cb(0x7a5230, 1.15, 0.1, 2.0, 0, 0.72, 0);
  cb(0x8a6238, 1.15, 0.3, 0.08, 0, 0.9, -0.96);
  for (const sx of [-0.55, 0.55]) cb(0x8a6238, 0.08, 0.3, 2.0, sx, 0.9, 0);
  for (const sx of [-0.62, 0.62]) { const w = new T.Mesh(sg(K).cyl, sm(K, 0x26262c)); w.scale.set(0.72, 0.09, 0.72); w.rotation.z = Math.PI / 2; w.position.set(sx, 0.36, -0.3); cart.add(w); }
  const fw = new T.Mesh(sg(K).cyl, sm(K, 0x26262c)); fw.scale.set(0.6, 0.08, 0.6); fw.rotation.z = Math.PI / 2; fw.position.set(0, 0.3, 0.95); cart.add(fw);
  for (const sx of [-0.22, 0.22]) { const hp = cb(0x5d4326, 0.06, 0.06, 1.5, sx, 0.62, 1.5); hp.rotation.x = 0.25; }
  add(cart, 6.9, 1.6, face + 0.4);
  // round ground shadows marking where things will land (pool of 3)
  st.shadowMat = new T.MeshBasicMaterial({ color: 0x1a1410, transparent: true, opacity: 0.3 });
  st.shadows = [];
  for (let i = 0; i < 3; i++) { const m = new T.Mesh(sg(K).cyl, st.shadowMat); m.scale.set(1, 0.02, 1); m.visible = false; K.ctx.scene.add(m); st.mine.push(m); st.shadows.push(m); }
  // Minh's big blanket, held out in front of him
  const bl = new T.Group(); bl.rotation.order = 'YXZ';
  const b1 = new T.Mesh(sg(K).box, sm(K, 0x3f7fd0)); b1.scale.set(1.75, 0.09, 1.1); bl.add(b1);
  const b2 = new T.Mesh(sg(K).box, sm(K, 0x2f5f9f)); b2.scale.set(1.85, 0.06, 1.2); b2.position.y = -0.06; bl.add(b2);
  K.ctx.scene.add(bl); st.mine.push(bl); st.blanket = bl;
  // the three throwers
  const who = (col, name) => (K.realPerson && K.realPerson(col, name)) || new T.Group();
  st.ba = add(who(0x5b7f5a, 'Bà'), 0, -3.6, face, 8.4);
  st.me = add(who(0x7fd8ff, 'Mẹ'), -2.1, -3.85, face, 6.68);
  st.be = add(who(0xf2b632, 'Em bé'), 2.1, -3.85, face, 3.88);
  st.bb = [bones(st.ba), bones(st.me), bones(st.be)];
  st.src = [{ u: () => st.baU, y: 9.5 }, { u: () => -2.1, y: 7.8 }, { u: () => 2.1, y: 4.5 }];
  // fixed camera: 4th floor down to the ground, nothing to walk to
  st.ry = face;
  st.stand = { x: p0.x, z: p0.z };
  const cam = at(0, 9.0), look = at(0.8, -4.2);
  st.cam = { p: [cam.x, y + 3.0, cam.z], l: [look.x, y + 4.6, look.z], hungdo: true };
  K.ctx.freeCam = st.cam;
  K.setBeacon([]);
  st.off = keys(st, K);
  place(st, K);
}
function place(st, K) {
  const s = K.ctx.player && K.ctx.player.state; if (!s || !st.stand) return;
  const p = { x: st.f.x + st.f.ux * st.u + st.f.cx * 0.35, z: st.f.z + st.f.uz * st.u + st.f.cz * 0.35 };
  if (Math.hypot(s.x - p.x, s.z - p.z) > 0.005 || s.heading !== st.ry) { try { K.ctx.player.teleport(p.x, p.z, st.ry); } catch (e) { /* headless */ } }
}
// Only the two arrows are swallowed, and only while play is live. No key panel:
// the score lives on the mission board (hud).
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const arrow = (e) => e.code === 'ArrowLeft' || e.code === 'ArrowRight';
  const live = () => !st.over && !(K.ctx.state && K.ctx.state.paused);
  const kd = (e) => { if (!arrow(e) || !live()) return; e.preventDefault(); e.stopPropagation(); if (e.code === 'ArrowLeft') st.keys.l = true; else st.keys.r = true; };
  const ku = (e) => { if (!arrow(e)) return; if (e.code === 'ArrowLeft') st.keys.l = false; else st.keys.r = false; };
  const bl = () => { st.keys.l = st.keys.r = false; };
  window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true); window.addEventListener('blur', bl);
  return () => { window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); window.removeEventListener('blur', bl); };
}

// ---------------------------------------------------------------- events & fx
const wAt = (st, u, c) => ({ x: st.f.x + st.f.ux * u + st.f.cx * c, z: st.f.z + st.f.uz * u + st.f.cz * c });
// a word that pops up over the spot and floats away (K.tag appends " !")
function word(st, K, text, p, h) {
  const m = K.tag && K.tag(text); if (!m) return;
  m.position.set(p.x, st.f.y + h, p.z); m.scale.multiplyScalar(1.4);
  m.userData.v = [0, 3.0, 0]; m.userData.t = 0.6;
  K.ctx.scene.add(m); st.drops.push(m);
}
function shards(st, K, it) {
  const T = K.THREE, p = wAt(st, it.uL, 0.25), col = KIND_COL[it.kind] || 0xcccccc;
  for (let i = 0; i < 9; i++) {
    const m = new T.Mesh(sg(K).box, sm(K, col)); m.scale.setScalar(0.07 + Math.random() * 0.06);
    m.position.set(p.x, st.f.y + 0.3, p.z);
    const a = Math.random() * 6.28, v = 1 + Math.random() * 2.2;
    m.userData.v = [Math.cos(a) * v, 1.6 + Math.random() * 2.2, Math.sin(a) * v]; m.userData.t = 0.8;
    K.ctx.scene.add(m); st.drops.push(m);
  }
}
function addPile(st, K, it) {
  if (st.pileN >= 15) return;               // the visible stack tops out; the hud keeps counting
  const T = K.THREE, i = st.pileN++;
  const m = new T.Mesh(sg(K).box, sm(K, KIND_COL[it.kind] || 0xcccccc));
  m.scale.set(0.42 + Math.random() * 0.1, 0.3 + Math.random() * 0.08, 0.36);
  const p = wAt(st, 6.9 + ((i % 3) - 1) * 0.42, 1.6 + (i % 2 ? 0.18 : -0.18));
  m.position.set(p.x, st.f.y + 0.82 + ((i / 3) | 0) * 0.33, p.z);
  m.rotation.y = Math.random() * 1.2;
  K.ctx.scene.add(m); st.mine.push(m); st.pile.push(m);
}
function onEv(e, st, K) {
  if (Array.isArray(e)) {
    if (e[0] === 'nem') {
      const it = e[1], src = st.src[it.who] || st.src[0];
      st.throwT[it.who] = 0.5;
      it.vu0 = src.u(); it.vy0 = src.y;
      snd(K, 780, 320, 0.12, 0.045, 'sine');
    } else if (e[0] === 'trung') {
      const it = e[1];
      word(st, K, it.kind === 'meo' ? 'Méo' : 'TRÚNG', wAt(st, it.uL, 0.2), 1.9);
      snd(K, 520, 960, 0.09, 0.13, 'triangle'); snd(K, 180, 90, 0.1, 0.12, 'sine');
    } else if (e[0] === 'vo') {
      shards(st, K, e[1]);
      K.cue('Ối giời!', '', '#ff6a6a', 0.8, 0.8);
      snd(K, 170, 42, 0.3, 0.3, 'sawtooth');
    }
    return;
  }
  if (e === 'win') { st.won = 0.01; snd(K, 520, 1040, 0.28, 0.15, 'triangle'); K.cue('HẾT ĐỒ RỒI!', 'ALL DOWN!', '#7dff9a', 1.3, 0.8); }
  else if (e === 'thua') {
    snd(K, 300, 110, 0.4, 0.18, 'sawtooth'); K.cue('VỠ 5 MÓN!', '5 BROKEN!', '#ff7a5c', 1.3, 0.8);
    K.toast('Bà: Vỡ hết cả bát đĩa rồi! Thôi, chạy lên lấy hộ bà, ném lại từ đầu!', 'Granny: All my dishes! Run up and fetch it, we start over!', '#ff9d5c');
    for (const m of st.pile) if (m.parent) m.parent.remove(m); st.pile = []; st.pileN = 0;
  } else if (e === 'lai') K.cue('LÀM LẠI NÀO!', 'AGAIN!', '#7dff9a', 0.7, 0.6);
}

// ---------------------------------------------------------------- animation
function pose(st, K, h) {
  const T = K.THREE, G = st.G, f = st.f;
  // Bà paces the balcony; each thrower winds an arm up when their thing flies
  st.baU = Math.sin(st.time * 0.55) * 1.25;
  if (st.ba) { const p = wAt(st, st.baU, -3.6); st.ba.position.set(p.x, f.y + 8.4 + Math.abs(Math.sin(st.time * 4.4)) * 0.03, p.z); }
  for (let w = 0; w < 3; w++) {
    const B = st.bb[w]; if (!B || !B.ua) continue;
    if (st.throwT[w] > 0) { st.throwT[w] -= h; const k = 1 - clamp01(st.throwT[w] / 0.5); B.ua.rotation.x = -0.25 - 2.3 * Math.sin(Math.PI * Math.min(1, k * 1.35)); }
    else B.ua.rotation.x += (0 - B.ua.rotation.x) * Math.min(1, 6 * h);
  }
  // falling + caught items: one visual group per rule id, created lazily
  const seen = {}; const air = [];
  for (const it of G.items) {
    seen[it.id] = 1;
    let g = st.vis[it.id];
    if (!g) { g = makeItem(K, it.kind); g.scale.setScalar(it.kind === 'meo' ? 2.1 : 1.7); g.rotation.order = 'YXZ'; K.ctx.scene.add(g); st.vis[it.id] = g; }
    if (it.st === 'air') {
      air.push(it);
      const k = it.k, u0 = it.vu0 || 0;
      let u = u0 + (it.uL - u0) * k;
      if (it.kind === 'goi') u += Math.sin(G.t * 6.5 + it.id * 2.1) * 0.55 * (1 - k * 0.5);   // the pillow wobbles down
      const p = wAt(st, u, lerp(-3.9, 0.2, k));
      g.position.set(p.x, f.y + lerp(it.vy0 || 8, CATCH_Y, k * k), p.z);
      g.rotation.set(it.kind === 'goi' ? Math.sin(G.t * 5 + it.id) * 0.35 : G.t * 1.4 + it.id, G.t * 0.9 + it.id, it.kind === 'goi' ? Math.sin(G.t * 4 + it.id) * 0.3 : 0.25 * Math.sin(it.id));
      if (it.kind === 'meo' && g.userData.legs) {                                            // the cat spreads 4 legs
        const sp = 0.15 + k * 1.1;
        for (let li = 0; li < 4; li++) { const lg = g.userData.legs[li]; lg.scale.y = 0.18 + sp * 0.3; lg.rotation.z = (li % 2 ? 1 : -1) * sp * 0.7; lg.rotation.x = (li < 2 ? 1 : -1) * sp * 0.4; }
      }
    } else if (it.st === 'fly') {                                                             // bounce, then arc to the cart
      const rt = it.rt;
      if (rt < 0.24) {
        const b = rt / 0.24, p = wAt(st, it.uL, 0.2);
        g.position.set(p.x, f.y + CATCH_Y + Math.sin(Math.PI * b) * 0.55, p.z);
        g.rotation.y += h * 5;
      } else {
        const q = clamp01((rt - 0.24) / 0.66);
        const from = wAt(st, it.uL, 0.2), to = wAt(st, 6.9, 1.6);
        g.position.set(from.x + (to.x - from.x) * q, f.y + CATCH_Y + (0.95 - CATCH_Y) * q + Math.sin(Math.PI * q) * 1.5, from.z + (to.z - from.z) * q);
        g.rotation.set(q * 2.2, it.id, 0);
        if (q >= 1 && !it.piled) { it.piled = true; addPile(st, K, it); snd(K, 240, 120, 0.08, 0.1, 'sine'); }
      }
    }
  }
  for (const id in st.vis) if (!seen[id]) { const g = st.vis[id]; if (g.parent) g.parent.remove(g); delete st.vis[id]; }
  // round shadows on the ground under whatever is still falling
  for (let i = 0; i < st.shadows.length; i++) {
    const m = st.shadows[i], it = air[i];
    m.visible = !!it;
    if (it) { const p = wAt(st, it.uL, 0.25), s = 0.55 + it.k * 0.85; m.position.set(p.x, f.y + 0.07, p.z); m.scale.set(s, 0.02, s); }
  }
  // Minh: blanket out in front, arms up, leans into the run
  const pg = K.ctx.player && K.ctx.player.group;
  const bp = wAt(st, st.u, 1.0);
  st.blanket.position.set(bp.x, f.y + 0.92, bp.z);
  st.blanket.rotation.set(0.35, st.ry, -st.dir * 0.16);
  if (pg) {
    if (!st.pb) st.pb = bones(pg);
    const B = st.pb;
    if (B.ua) B.ua.rotation.set(-1.25, 0, 0.4);
    if (B.ula) B.ula.rotation.set(-1.25, 0, -0.4);
    pg.rotation.z = -st.dir * 0.12;
  }
  for (let i = st.drops.length - 1; i >= 0; i--) {
    const m = st.drops[i], v = m.userData.v; v[1] -= 7 * h; m.userData.t -= h;
    m.position.x += v[0] * h; m.position.y += v[1] * h; m.position.z += v[2] * h;
    if (m.userData.t <= 0) { K.ctx.scene.remove(m); st.drops.splice(i, 1); }
  }
}
export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G; st.time += h;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  const dir = (st.keys.r ? 1 : 0) - (st.keys.l ? 1 : 0);
  st.dir = dir;
  st.u = clamp(st.u + dir * RUN * h, -SPAN - 0.35, SPAN + 0.35);
  step(G, h, st.u);
  for (const e of G.ev.splice(0)) { onEv(e, st, K); if (st.over) return; }
  if (st.won) { st.won += h; if (st.won > 1.6) { st.over = true; if (st.off) st.off(); st.off = () => {}; K.succeed(); return; } }
  place(st, K); pose(st, K, h);
}
export function hud(st, def, en) {
  const G = st.G || { caught: 0, broken: 0 };
  return {
    prog: en ? 'Caught ' + G.caught + '/' + TOTAL + ' · Broken ' + G.broken + '/' + BREAKS
      : 'Hứng được ' + G.caught + '/' + TOTAL + ' · Vỡ ' + G.broken + '/' + BREAKS,
    bar: G.caught / TOTAL,
  };
}
export function end(st, def, K) {
  st.over = true; if (st.off) st.off(); st.off = () => {};
  if (K.ctx.freeCam && K.ctx.freeCam.hungdo) K.ctx.freeCam = null;
  const pg = K.ctx.player && K.ctx.player.group;
  if (pg) {
    pg.rotation.x = 0; pg.rotation.z = 0;
    if (st.pb) for (const b of [st.pb.ua, st.pb.ula]) if (b) b.rotation.set(0, 0, 0);
  }
  for (const id in st.vis || {}) { const g = st.vis[id]; if (g.parent) g.parent.remove(g); }
  st.vis = {};
  for (const m of [...(st.mine || []), ...(st.drops || [])]) if (m.parent) m.parent.remove(m);
  const ps = K.ctx.player && K.ctx.player.state;      // home to the old spot; the scene is walled, so anyone not dead is inside it
  if (st.back && ps && !ps.dead) { try { K.ctx.player.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  st.mine = []; st.drops = []; st.pile = []; st.shadows = []; st.keys = { l: false, r: false };
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troHungdo = { init, tick, hud, key: () => false, end };