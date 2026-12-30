// tro_dendo.js — ch5m23 "Đèn xanh đèn đỏ": lead a western tour group across the lakeside road.
// Anh Phong (traffic cop, yellow uniform) walks backwards ahead of the group with a flag
// in each hand: green up = walk, red up = freeze. While red is up, scooters, cyclos and a bus
// stream through the standing crowd. Still moving half a second after the red flag? TUÝT! Back
// to the line — the mission never loses, it just keeps bouncing you back until you cross.
// The rules below are pure (no three.js) and node-testable; scene/camera/board follow tro_dzo.

const T0 = 259, DIST = 18;        // start line (metres from the lake centre) and crossing length: both pavements and the road
const GRACE = 0.5;                // seconds from the red flag before a fault is detected
const MIN_T = 0.9, MAX_T = 2.6;   // green length range, seconds
const RED_T = 3.0, RED_J = 1.4;   // red length, seconds
const BIKES = 14;                 // scooters that charge through on every red
const FAULT_CD = 1.2;             // min seconds between faults (careless bots bounce, never stuck)
const A0 = 0.25;                  // crossing angle on the lake ring road (radians from +x)

// ---------------------------------------------------------------- rules (no three.js, testable)
export function newGame(rnd) {
  return {
    rnd: rnd || Math.random, light: 'green', t: 0, dur: 3.0, grace: GRACE,
    minT: MIN_T, maxT: MAX_T, redDur: 0, ev: [], faults: 0, faultCd: 0, over: false, prog: 0,
  };
}
export function step(G, h, moving) {
  if (G.over) return;
  G.t += h;
  if (G.faultCd > 0) G.faultCd -= h;
  if (G.light === 'green') {
    if (G.t >= G.dur) { G.light = 'red'; G.t = 0; G.redDur = RED_T + G.rnd() * RED_J; G.ev.push('red'); }
  } else {
    if (G.t > G.grace && moving && G.faultCd <= 0) { G.faultCd = FAULT_CD; G.faults++; G.ev.push('fault'); }
    if (G.t >= G.redDur) { G.light = 'green'; G.t = 0; G.dur = G.minT + G.rnd() * (G.maxT - G.minT); G.ev.push('green'); }
  }
  if (G.prog >= DIST) { G.over = true; G.ev.push('win'); }
}

// ---------------------------------------------------------------- sound
let AC = null;
const AHEAD = 8.5;                       // metres between Minh and anh Phong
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
const bones = (g) => ({
  ua: g && g.getObjectByName('UpperArmR'), la: g && g.getObjectByName('LowerArmR'), h: g && g.getObjectByName('HandR'),
  uaL: g && g.getObjectByName('UpperArmL'), laL: g && g.getObjectByName('LowerArmL'), hl: g && g.getObjectByName('HandL'),
});

// ring-road geometry helpers (the lake ring is an ellipse 272 x 232 around the lake centre)
const ringPt = (st, a) => ({ x: st.L.x + Math.cos(a) * 272, z: st.L.z + Math.sin(a) * 232 });
function ringNrm(st, a) {
  const tx = -272 * Math.sin(a), tz = 232 * Math.cos(a), L = Math.hypot(tx, tz) || 1;
  return { x: tz / L, z: -tx / L };                       // outward normal
}
function ringHd(q) {
  const tx = -272 * Math.sin(q.a) * q.dir, tz = 232 * Math.cos(q.a) * q.dir, L = Math.hypot(tx, tz) || 1;
  return Math.atan2(tx / L, tz / L);
}

// ---------------------------------------------------------------- scene
export function init(st, def, spot, K) {
  st.mine = []; st.live = []; st.queue = []; st.tour = [];
  st.saveV = new Map(); st.saveP = new Map();
  st.over = false; st.flash = 0; st.time = 0; st.upR = 1; st.upL = 0; st.sweepT = 0;
  st.G = newGame();
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  const L = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 };
  const D = { x: Math.cos(A0), z: Math.sin(A0) }, W = { x: -Math.sin(A0), z: Math.cos(A0) };
  st.L = L; st.D = D; st.W = W; st.A0 = A0;
  const at = (t, lat) => ({ x: L.x + D.x * t + W.x * lat, z: L.z + D.z * t + W.z * lat });
  st.at = at;
  st.S = at(T0, 0); st.M = at(T0 + DIST / 2, 0);
  st.ry = Math.atan2(D.x, D.z);
  const gy = (x, z) => { try { return K.ctx.city.groundY(x, z) || 0; } catch (e) { return 0; } };
  st.gy = gy;
  const y = gy(st.S.x, st.S.z); st.y = y;
  // two big painted lines: start (lake side) and finish
  for (const t of [T0, T0 + DIST]) {
    const p = at(t, 0), g = new T.Group();
    const m = new T.Mesh(new T.PlaneGeometry(16, 0.7), new T.MeshBasicMaterial({ color: 0xf2efe2 }));
    m.rotation.x = -Math.PI / 2; g.add(m);
    g.position.set(p.x, gy(p.x, p.z) + 0.14, p.z);
    g.rotation.y = Math.atan2(-W.z, W.x);
    K.ctx.scene.add(g); st.mine.push(g);
  }
  // anh Phong walks backwards a few steps ahead of the group, a flag in each hand,
  // so the two flags stay big on screen all the way across
  const phong = (K.realPerson && K.realPerson((K.KIT && K.KIT.copCloth) || 0xcfa23a, 'anh Phong')) || new T.Group();
  phong.rotation.order = 'YXZ';
  K.ctx.scene.add(phong); st.mine.push(phong);
  st.phong = phong; st.pb = bones(phong); st.pt = AHEAD;
  const flag = (col) => {
    const g = new T.Group();
    const pp = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 1.5, 6), new T.MeshLambertMaterial({ color: 0x8a5a33 }));
    pp.position.y = 0.6; g.add(pp);
    const cm = new T.Mesh(new T.PlaneGeometry(1.05, 0.72, 8, 1), new T.MeshBasicMaterial({ color: col, side: T.DoubleSide }));
    cm.position.set(0.54, 0.98, 0); g.add(cm); g.userData.cloth = cm;
    K.ctx.scene.add(g); st.mine.push(g);
    return g;
  };
  st.fGreen = flag(0x18c94a); st.fRed = flag(0xf01f30);
  st.pool = [];
  for (let i = 0; i < BIKES && K.biker; i++) {
    const c = [0xc0392b, 0x1565c0, 0x2e7d32, 0xf9a825, 0x6a1b9a, 0xe8e8e8, 0x37474f][i % 7];
    const g = K.biker({ color: c, shirt: [0xe8a33a, 0x4a90d9, 0xd95a7a, 0x5aa86a][i % 4], tpl: i % 3 });
    if (!g) continue;
    g.visible = false; K.ctx.scene.add(g); st.mine.push(g); st.pool.push(g);
  }
  // the tour group: 9 westerners in bright shirts + their guide, real people from story_cast
  const SHIRT = [0xe63946, 0xf4a127, 0x2a9d8f, 0x4361ee, 0xf072b6, 0x8ac926, 0xff7f51, 0x9b5de5, 0x00bbf9];
  for (let i = 0; i < 9; i++) {
    const g = (K.realPerson && K.realPerson(SHIRT[i], 'Khách Tây ' + (i + 1))) || new T.Group();
    K.ctx.scene.add(g); st.mine.push(g);
    st.tour.push({ g, row: (i / 3) | 0, col: i % 3 });
  }
  const guide = (K.realPerson && K.realPerson(0x37b3a5, 'Hướng dẫn viên')) || new T.Group();
  K.ctx.scene.add(guide); st.mine.push(guide); st.guide = guide;
  formation(st);
  // camera: behind Minh, a little high, over the group's backs toward anh Phong
  st.cam = { p: [st.S.x - D.x * 6.2 + W.x * 2.0, y + 3.6, st.S.z - D.z * 6.2 + W.z * 2.0], l: [st.S.x + D.x * 8, y + 1.15, st.S.z + D.z * 8], dendo: true };
  K.ctx.freeCam = st.cam;
  // keep the real city out of this stretch while we play
  const tr = K.ctx.traffic;
  st.farE = [];
  if (tr && tr.dbgE) tr.dbgE.forEach((e, i) => {
    if (e.rail || e.len < 14) return;
    const mx = e.ax + e.ux * e.len / 2, mz = e.az + e.uz * e.len / 2;
    if (Math.hypot(mx - st.M.x, mz - st.M.z) > 170) st.farE.push(i);
  });
  const pa = A0 + 0.55, prx = 260, pry = 220;             // park far pedestrians on the promenade
  const rr = prx * pry / (Math.hypot(pry * Math.cos(pa), prx * Math.sin(pa)) || 1);
  st.park = { x: L.x + Math.cos(pa) * rr, z: L.z + Math.sin(pa) * rr };
  sweep(st, K);
  K.setBeacon([]);
  st.off = ui(st, K);
  try { pl.teleport(st.S.x, st.S.z, st.ry); } catch (e) { /* headless */ }
  faceCam(st, K);
}
// walking is camera-relative (30_player.js): pin the chase-cam yaw to the travel
// direction so holding ↑ always walks across, whoever moved the mouse
function faceCam(st, K) { try { K.ctx.player.camera.yaw = st.ry; } catch (e) { /* headless */ } }
function formation(st) {
  st.tour.forEach((p) => {
    const t = T0 - (1.4 + p.row * 1.05), lat = (p.col - 1) * 1.05 + (p.row % 2 ? 0.52 : 0);
    const q = st.at(t, lat);
    p.g.position.set(q.x, st.y, q.z); p.g.rotation.y = st.ry;
  });
  const gp = st.at(T0, 2.35);
  st.guide.position.set(gp.x, st.y, gp.z); st.guide.rotation.y = st.ry;
}
// the whistle flash only; the distance is on the mission board
function ui(st, K) {
  if (typeof document === 'undefined' || !document.body || !document.body.append) return () => {};
  const fl = document.createElement('div'); fl.id = 'dendoFlash';
  fl.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:60;pointer-events:none;display:none;background:rgba(8,6,2,.82);color:#ffd23e;font:900 64px system-ui;text-align:center;padding-top:20vh;text-shadow:0 4px 10px #000';
  fl.textContent = 'TUÝT!';
  document.body.append(fl); st.flEl = fl;
  return () => { fl.remove(); };
}

// ---------------------------------------------------------------- keep-out sweep
// Real traffic and pedestrians are moved far away (and saved for the restore in end()).
function sweep(st, K) {
  const tr = K.ctx.traffic; if (!tr) return;
  const M = st.M;
  for (const list of [tr.cars, tr.buses, tr.scooters, tr.cyclos]) {
    if (!list) continue;
    for (const v of list) {
      if (st.saveV.has(v)) continue;
      if (Math.hypot(v.x - M.x, v.z - M.z) < 85 && st.farE.length) {
        st.saveV.set(v, { edge: v.edge, dir: v.dir, t: v.t, lat: v.lat, cur: v.cur, base: v.base });
        v.edge = st.farE[(Math.random() * st.farE.length) | 0];
        v.dir = Math.random() < 0.5 ? 1 : -1;
        v.t = 0.15 + Math.random() * 0.7; v.cur = 0; v.lat = (Math.random() - 0.5) * 2;
      }
    }
  }
  for (const p of tr.peds || []) {
    if (st.saveP.has(p)) continue;
    if (Math.hypot(p.x - M.x, p.z - M.z) < 55) {
      st.saveP.set(p, { x: p.x, z: p.z, tx: p.tx, tz: p.tz });
      p.x = st.park.x + (Math.random() - 0.5) * 12; p.z = st.park.z + (Math.random() - 0.5) * 12;
      p.tx = p.x; p.tz = p.z; p.lost = false;
    }
  }
}

// ---------------------------------------------------------------- the red-light vehicle stream
function stream(st) {
  const r = Math.random;
  st.pool.forEach((g, i) => {
    if (st.live.some((q) => q.g === g)) return;          // still on its way out
    const dir = i % 2 ? 1 : -1;
    st.queue.push({ g, dir, wait: 0.1 + (i >> 1) * 0.32 + r() * 0.25, spd: 13 + r() * 5, lat0: (r() - 0.5) * 11, a: st.A0 - dir * 0.1, s: 0, ph: r() * 6.28 });
  });
}
function standPts(st, K) {
  const s = K.ctx.player.state, out = [s];
  for (const p of st.tour) out.push(p.g.position);
  out.push(st.guide.position, st.phong.position);
  return out;
}
function vehStep(st, K, h) {
  for (let i = st.queue.length - 1; i >= 0; i--) {
    const q = st.queue[i]; q.wait -= h;
    if (q.wait > 0) continue;
    st.queue.splice(i, 1);
    if (st.G.light !== 'red') continue;                  // too late: the flag is green again
    q.g.visible = true; st.live.push(q);
    if (i % 3 === 0) snd(K, 620, 600, 0.16, 0.09, 'square');
  }
  const standers = standPts(st, K);
  for (let i = st.live.length - 1; i >= 0; i--) {
    const q = st.live[i];
    if (Math.abs(q.a - st.A0) > 0.115) { q.g.visible = false; st.live.splice(i, 1); continue; }
    q.s += q.spd * h; q.a += q.dir * (q.spd / 262) * h;
    const lat = q.lat0 + Math.sin(q.s * 0.11 + q.ph) * 0.65;
    const P = ringPt(st, q.a), N = ringNrm(st, q.a);
    let x = P.x + N.x * lat, z = P.z + N.z * lat;
    for (const p of standers) {                          // brushes past, never hits anybody
      if (!p) continue;
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (d < 1.5 && d > 0.01) { x += dx / d * (1.5 - d); z += dz / d * (1.5 - d); }
    }
    q.g.position.set(x, st.gy(x, z), z);
    q.g.rotation.set(0, ringHd(q), Math.cos(q.s * 0.11 + q.ph) * -0.12 * q.dir);
  }
}

// ---------------------------------------------------------------- anh Phong poses
function posePhong(st, K, h) {
  const B = st.pb, s = K.ctx.player.state, T = K.THREE, ph = st.phong;
  // keep the gap: he backs off when the group comes on, never past the far line
  const want = Math.min(DIST + 1.5, st.G.prog + AHEAD);
  const walk = want > st.pt + 0.02;
  if (st.G.prog < 0.5 && st.pt > AHEAD + 3) st.pt = AHEAD;      // back to the line with everybody
  else st.pt += Math.max(-4 * h, Math.min(6 * h, want - st.pt));
  const p = st.at(T0 + st.pt, 0.2);
  ph.position.set(p.x, st.gy(p.x, p.z), p.z);
  ph.rotation.y = Math.atan2(s.x - p.x, s.z - p.z);
  const up = st.G.light === 'green' ? 1 : 0;            // green flag up = walk, red flag up = freeze
  st.upR += (up - st.upR) * Math.min(1, 14 * h);
  st.upL += ((1 - up) - st.upL) * Math.min(1, 14 * h);
  const arm = (ua, la, k, side) => { if (ua) ua.rotation.set(-0.15 - 2.75 * k, 0, side * 0.12); if (la) la.rotation.set(-0.1, 0, 0); };
  arm(B.ua, B.la, st.upR, -1); arm(B.uaL, B.laL, st.upL, 1);
  ph.updateMatrixWorld(true);
  const v = st.v3 || (st.v3 = new T.Vector3()), c = Math.cos(ph.rotation.y), n = Math.sin(ph.rotation.y);
  const hold = (f, hand, k) => {
    if (hand) hand.getWorldPosition(v); else v.set(p.x, ph.position.y + 0.9 + k, p.z);
    f.position.copy(v);
    // which side of him the hand is on, so each flag opens outwards
    const out = ((v.x - p.x) * c - (v.z - p.z) * n) >= 0 ? 1 : -1;
    f.rotation.set(0, ph.rotation.y, -out * (2.75 - 2.6 * k) , 'YXZ');
    f.scale.set(out, 1, 1); if (out < 0) f.rotation.z = (2.75 - 2.6 * k);
    const cl = f.userData.cloth, P = cl.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(P.getX(i) * 6 - st.time * 9) * 0.07 * (P.getX(i) + 0.52));
    P.needsUpdate = true;
  };
  hold(st.fGreen, B.h, st.upR); hold(st.fRed, B.hl, st.upL);
  if (walk !== st.walk) st.walk = walk;
}

// ---------------------------------------------------------------- events
function onEv(e, st, K) {
  if (e === 'red') { snd(K, 2300, 2500, 0.35, 0.13, 'square'); stream(st); }
  else if (e === 'fault') {
    snd(K, 330, 290, 0.5, 0.3, 'sawtooth');
    st.flash = 0.3;
    try { K.ctx.player.teleport(st.S.x, st.S.z, st.ry); } catch (er) { /* headless */ }
    faceCam(st, K);
    formation(st);
  } else if (e === 'win') {
    st.over = true; st.off(); st.ui = null; st.el = null;
    K.succeed();
  }
}

export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G, s = K.ctx.player.state;
  st.time += h;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  faceCam(st, K);
  // died and respawned far away? back to the line, the mission goes on
  if (Math.hypot(s.x - st.S.x, s.z - st.S.z) > 40) {
    try { K.ctx.player.teleport(st.S.x, st.S.z, st.ry); } catch (e) { /* headless */ }
    faceCam(st, K);
    formation(st);
  }
  G.prog = (s.x - st.S.x) * st.D.x + (s.z - st.S.z) * st.D.z;
  step(G, h, s.speed > 0.6);
  for (const e of G.ev.splice(0)) { onEv(e, st, K); if (st.over) return; }
  // the tour group follows Minh on green, freezes on red, never faults
  const go = G.light === 'green' && !G.over;
  const spd = go ? Math.min(Math.max(2.6, s.speed * 1.05), 5.4) : 0;
  for (const p of st.tour) {
    const bx = s.x - st.D.x * (1.4 + p.row * 1.05) + st.W.x * ((p.col - 1) * 1.05 + (p.row % 2 ? 0.52 : 0));
    const bz = s.z - st.D.z * (1.4 + p.row * 1.05) + st.W.z * ((p.col - 1) * 1.05 + (p.row % 2 ? 0.52 : 0));
    const dx = bx - p.g.position.x, dz = bz - p.g.position.z, d = Math.hypot(dx, dz);
    if (spd > 0 && d > 0.18) { const m = Math.min(d, spd * h); p.g.position.x += dx / d * m; p.g.position.z += dz / d * m; }
  }
  {
    const bx = s.x - st.D.x * 1.2 + st.W.x * 2.4, bz = s.z - st.D.z * 1.2 + st.W.z * 2.4;
    const dx = bx - st.guide.position.x, dz = bz - st.guide.position.z, d = Math.hypot(dx, dz);
    if (spd > 0 && d > 0.18) { const m = Math.min(d, spd * h); st.guide.position.x += dx / d * m; st.guide.position.z += dz / d * m; }
  }
  vehStep(st, K, h);
  posePhong(st, K, h);
  if ((st.sweepT -= h) <= 0) { st.sweepT = 0.5; sweep(st, K); }
  // camera behind Minh, slightly high, toward anh Phong
  const c = st.cam;
  c.p[0] = s.x - st.D.x * 6.2 + st.W.x * 2.0; c.p[1] = st.y + 3.6; c.p[2] = s.z - st.D.z * 6.2 + st.W.z * 2.0;
  c.l[0] = s.x + st.D.x * 8 - st.W.x * 0.5; c.l[1] = st.y + 1.15; c.l[2] = s.z + st.D.z * 8 - st.W.z * 0.5;
  if (st.flash > 0) { st.flash = Math.max(0, st.flash - h); if (st.flEl) st.flEl.style.display = st.flash > 0 ? 'block' : 'none'; }
}
export function hud(st, def, en) {
  const G = st.G || { prog: 0 };
  const left = Math.max(0, Math.ceil(DIST - G.prog));
  return { prog: en ? 'Crossing: ' + left + ' m of ' + DIST + ' m left' : 'Còn ' + left + ' m là qua', bar: Math.min(1, Math.max(0, G.prog / DIST)) };
}
export function end(st, def, K) {
  st.over = true; if (st.off) st.off(); st.off = () => {};
  if (K.ctx.freeCam && K.ctx.freeCam.dendo) K.ctx.freeCam = null;
  st.live = []; st.queue = [];
  for (const [v, o] of st.saveV) { v.edge = o.edge; v.dir = o.dir; v.t = o.t; v.lat = o.lat; v.cur = o.cur; v.base = o.base; }
  st.saveV.clear();
  for (const [p, o] of st.saveP) { p.x = o.x; p.z = o.z; p.tx = o.tx; p.tz = o.tz; }
  st.saveP.clear();
  for (const m of st.mine || []) if (m.parent) m.parent.remove(m);
  st.mine = []; st.tour = []; st.el = null; st.ui = null;
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troDendo = { init, tick, hud, key: () => false, end };