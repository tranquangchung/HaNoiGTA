// tro_nhaong.js — ch9m42 "Nhà ống bốn mét vuông": the tower stacker, seen straight from the front.
// A crane carries one floor left and right; Space lets it fall onto the house. Dead on = "KHÍT!",
// a bit off = it stays where it landed and the house sways more, more than half off = it slides
// off. The 4th slip brings the house down and building starts again at once. 12 floors win.
// Phế Lu rides the crane hook all the way up, which is why nobody thought of the stairs.
import { HINH42 } from './hinh_m42.js';
export const FLOORS = 12, MISS_MAX = 2;
const W = 4, D = 3, FH = 2.2, GAP = 2.9, FIT = 0.24, MISS_AT = W * 0.35;   // floor size, drop height, KHÍT range, slip range (35% of width)
const PAL = [0xe6d8b8, 0xd98f5a, 0x9fc4b0, 0xc9a3b5, 0x93b4d6, 0xdfc069];

// ---------------------------------------------------------------- rules (no three.js, testable)
export function newGame(rnd, P) {
  P = P || {}; const G = { rnd: rnd || Math.random, fl: P.floors || FLOORS, mm: P.missMax || MISS_MAX, ev: [], over: '' }; restart(G); return G;
}
function restart(G) { Object.assign(G, { n: 0, miss: 0, xs: [], loose: 0, row: 0, phase: 'swing', t: 0, clock: 0, ph: -Math.PI / 2, x: -4, y: GAP, v: 0, wt: 0, wd: 1, wx: 0, wst: 0 }); }
// from floor 8 a gust blows: the flag on the jib flaps one second ahead, then the
// hanging floor is pushed sideways along it (wst: 0 calm, 1 warning, 2 push)
function wind(G, h) {
  if (G.n < 7) { G.wx = 0; G.wst = 0; return; }
  G.wt += h; const c = G.wt % 6.5;
  G.wst = c < 4.2 ? 0 : c < 5.2 ? 1 : 2;
  G.wx = G.wst === 2 ? G.wd * 1.3 * Math.sin(((c - 5.2) / 1.3) * Math.PI) : 0;
}
// amplitude breathes per storey so no two swings share the same rhythm
const AMPM = [1.01, 0.87, 0.99, 0.97, 0.99, 1.24, 0.97, 1.12, 1.15, 1.09, 1.02, 0.95]; // per-floor variety so rhythm can't be memorized
export const ampOf = (G) => (4.5 + 0.04 * G.n) * AMPM[G.n];
export const perOf = (G) => 2.6 - 0.1136 * G.n;                                 // seconds for there and back: 2.6 at floor 1 down to 1.35 at floor 12
// how far the top of the house is pushed sideways right now
export const swayOf = (G) => Math.min(1.5, G.loose * 0.336) * (G.n / G.fl) * Math.sin(G.clock * 2.1);
export const targetOf = (G) => (G.n ? G.xs[G.n - 1] : 0) + swayOf(G);
export function press(G) { if (!G.over && G.phase === 'swing') { G.phase = 'roi'; G.t = 0; G.v = 2; G.ev.push('tha'); } }
export function step(G, h) {
  if (G.over) return;
  G.t += h; G.clock += h;
  if (G.phase === 'swing') { wind(G, h); G.ph += 2 * Math.PI / perOf(G) * h; G.x = ampOf(G) * Math.sin(G.ph) + G.wx; return; }
  if (G.phase === 'roi') {
    G.v += 42 * h; G.y -= G.v * h; if (G.y > 0) return;
    G.y = 0; const d = G.x - targetOf(G), a = Math.abs(d), base = G.n ? G.xs[G.n - 1] : 0;
    if (a > MISS_AT) {
      G.miss++; G.row = 0; G.ev.push(['truot', d]);
      if (G.miss > G.mm) { G.phase = 'do'; G.t = 0; G.ev.push('do'); return; }
    } else {
      const fit = a <= FIT; G.row = fit ? G.row + 1 : 0; G.loose = fit ? Math.max(0, G.loose - 0.35) : G.loose + a;
      G.xs.push(Math.max(-2.6, Math.min(2.6, fit ? base : base + d))); G.n++;   // stack stays within crane reach
      G.ev.push([fit ? 'khit' : 'lech', d]);
      G.wx = 0; G.wd = G.rnd() < 0.5 ? -1 : 1;                                 // next gust blows from a new side
      if (G.n >= G.fl) { G.over = 'win'; G.ev.push('win'); return; }
    }
    G.phase = 'keo'; G.t = 0; return;
  }
  if (G.phase === 'keo') { if (G.t >= 0.55) { G.phase = 'swing'; G.t = 0; G.y = GAP; } else if (G.t > 0.2) { wind(G, h); G.ph += 2 * Math.PI / perOf(G) * h; G.x = ampOf(G) * Math.sin(G.ph) + G.wx; } return; }
  if (G.phase === 'do' && G.t > 2.2) { restart(G); G.ev.push('xaylai'); }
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

// ---------------------------------------------------------------- shared geometry (weak machines)
let GC = null;
function gc(K) {
  if (!GC) {
    const T = K.THREE;
    GC = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 10), sph: new T.SphereGeometry(0.5, 7, 5), mats: {} };
  }
  return GC;
}
function mat(K, c) {
  const S = gc(K);
  if (!S.mats[c]) S.mats[c] = new K.THREE.MeshLambertMaterial({ color: c });
  return S.mats[c];
}
function blk(K, c, w, h, d, x, y, z) {
  const m = new K.THREE.Mesh(gc(K).box, mat(K, c));
  m.scale.set(w, h, d); m.position.set(x || 0, y || 0, z || 0);
  return m;
}

// ---------------------------------------------------------------- one Hanoi-style floor
// Origin at the floor's bottom centre; the street side is +z. The facade canvas comes
// from HINH42 (12 storey themes); on the dance floor and the plant-watering floor a
// real person stands on a plank ledge and grabs the window frame when the house sways.
function keep(p) { if (p) p.traverse((o) => { o.userData.h42keep = 1; }); return p; }   // cast meshes: never dispose
function pax(K, i, g) {
  if (i !== 4 && i !== 5) return;
  const T = K.THREE, fz = D / 2;
  const led = blk(K, 0x8d9299, 1.1, 0.09, 0.55, i === 4 ? 0.95 : -1.0, 0.42, fz + 0.24);
  g.add(led);
  const p = keep((K.realPerson && K.realPerson(i === 4 ? 0xf08fb0 : 0x8a7a5c, i === 4 ? 'Thắm' : 'Cụ già')) || null);
  if (!p) return;
  p.position.set(i === 4 ? 0.95 : -1.0, 0.47, fz + 0.22);
  g.add(p);
  const arms = ['UpperArmL', 'UpperArmR'].map((n) => p.getObjectByName && p.getObjectByName(n));
  if (!g.userData.pax) g.userData.pax = [];
  g.userData.pax.push({ p, arms });
}
function flr(K, i) {
  const u = HINH42.floorUnit(K.THREE, i, W, FH, D, PAL[i % PAL.length]);
  pax(K, i, u.g);
  return u.g;
}

// ---------------------------------------------------------------- scene
const ROPE = 4.2, DIST = 12.5;
export function init(st, def, spot, K) {
  const pr = def.params || {}, T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  st.G = newGame(Math.random, { floors: pr.floors, missMax: pr.missMax });
  st.over = false; st.time = 0; st.won = 0; st.shake = 0; st.drops = []; st.scrap = []; st.fl = [];
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  const lake = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 }, cx = Math.cos(0.25), cz = Math.sin(0.25);   // open ground, nothing in front of the house
  const p0 = st.p0 = { x: lake.x + cx * 318, z: lake.z + cz * 318 };
  let y = 0; try { y = K.ctx.city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  st.y = y; st.ry = Math.atan2(cx, cz); st.cx = cx; st.cz = cz;
  const root = st.root = new T.Group(); root.position.set(p0.x, y, p0.z); root.rotation.y = st.ry; K.ctx.scene.add(root);
  HINH42.site(T, root); HINH42.wires(T, root);
  st.sky = HINH42.skyline(T, root); st.fx = HINH42.fx(T, root);
  // the row of tube houses, varied heights, both sides of the site
  [[-7.3, -6.6, 4.6, 7.6], [7.5, -7.0, 5.0, 6.6], [-11.6, -6.4, 5.2, 6.4], [11.8, -6.8, 4.8, 10.4],
   [-16.4, -7.6, 5.4, 7.8], [16.6, -8.0, 5.0, 6.2], [-6.8, -11.5, 4.4, 8.4], [7.2, -12.0, 4.6, 9.8]]
    .forEach(([x, z, w, hh], i) => root.add(HINH42.neighbour(T, x, z, w, hh, 4.2, i, 0)));
  // crane mast: yellow box + one instanced rung mesh instead of 22 separate blocks
  root.add(blk(K, 0xd8b23a, 0.6, 44, 0.6, 8.6, 22, -1.2));
  const dummy = new T.Object3D();
  const rungs = new T.InstancedMesh(new T.BoxGeometry(0.7, 0.08, 0.7), mat(K, 0x9c7d1e), 22);
  for (let i = 0; i < 22; i++) { dummy.position.set(8.6, 1 + i * 2, -1.2); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); rungs.setMatrixAt(i, dummy.matrix); }
  rungs.instanceMatrix.needsUpdate = true; rungs.frustumCulled = false; root.add(rungs);
  const jib = st.jib = new T.Group(); root.add(jib);
  jib.add(blk(K, 0xd8b23a, 19, 0.4, 0.4, 1.2, 0, -1.2)); jib.add(blk(K, 0x555b60, 1.6, 1.2, 0.9, 10.4, -0.6, -1.2)); jib.add(blk(K, 0x555b60, 1.4, 1.5, 1.3, 8.6, -0.9, -0.6)); jib.add(blk(K, 0x9fd4ea, 1.1, 0.7, 0.1, 8.6, -0.7, 0.1));
  // the hook: trolley, rope and Phế Lu holding on for dear life
  const hook = st.hook = new T.Group(); root.add(hook);
  hook.add(blk(K, 0x3c4247, 0.7, 0.35, 1.8, 0, ROPE, -0.6)); hook.add(blk(K, 0x2b2f33, 0.07, ROPE, 0.07, 0, ROPE / 2, 0)); hook.add(blk(K, 0xd8384a, 0.4, 0.22, 0.4, 0, 0.08, 0));
  const qx = st.qx = keep((K.realPerson && K.realPerson(0x3ad5a0, 'Phế Lu')) || new T.Group()); qx.position.set(0.22, 0.05, 0.25); hook.add(qx);
  st.qa = ['UpperArmL', 'UpperArmR'].map((n) => qx.getObjectByName && qx.getObjectByName(n));
  // crane dressing: pulley on the trolley, pendant cable, wind flag on the hook
  st.kit = HINH42.craneKit(T, root, jib, hook);
  st.kit.pul.parent.remove(st.kit.pul); st.kit.pul.position.set(0, ROPE - 0.18, -0.6); hook.add(st.kit.pul);
  st.kit.pole.position.set(1.3, 0, -0.6); hook.add(st.kit.pole);   // flag rides the hook: always on screen
  st.kit.pend.scale.y = 6.9; st.kit.pend.position.set(5.2, 0.85, -1.2); st.kit.pend.rotation.z = -1.38;
  // two hard-hat builders: one at the mast base, one watching the brick pile
  const w1 = keep(K.realPerson && K.realPerson(0xf2a03a, 'Thợ cần cẩu'));
  if (w1) { w1.position.set(7.3, 0, 0.6); w1.rotation.y = -0.5; root.add(w1); }
  const w2 = keep(K.realPerson && K.realPerson(0xf2a03a, 'Thợ cần cẩu'));
  if (w2) { w2.position.set(-6.2, 0, 3.1); w2.rotation.y = 0.6; root.add(w2); }
  st.house = new T.Group(); root.add(st.house);
  st.top = 0; st.cam = { p: [0, 0, 0], l: [0, 0, 0], nhaong: true }; st.cy = 4.6; st.cd = DIST;
  K.ctx.freeCam = st.cam; K.setBeacon([]);
  st.api = { press, targetOf, ampOf }; newFloor(st, K); st.off = keys(st, K); pose(st, K, 0); stand(st, K);
}
function newFloor(st, K) { st.load = flr(K, st.G.n); st.root.add(st.load); }
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const kd = (e) => {
    if (st.over || (K.ctx.state && K.ctx.state.paused) || !/^(Space|Arrow(Up|Down|Left|Right))$/.test(e.code)) return;
    e.preventDefault(); e.stopPropagation(); if (e.code === 'Space' && !e.repeat) press(st.G);
  };
  window.addEventListener('keydown', kd, true); return () => window.removeEventListener('keydown', kd, true);
}
function stand(st, K) {                                                        // Minh works the crane from the ground
  const s = K.ctx.player && K.ctx.player.state; if (!s) return;
  const x = st.p0.x + Math.cos(st.ry) * -3.4 + st.cx * 2.6, z = st.p0.z - Math.sin(st.ry) * -3.4 + st.cz * 2.6, hd = st.ry + 2.2;
  if (Math.hypot(s.x - x, s.z - z) > 0.03 || s.heading !== hd) { try { K.ctx.player.teleport(x, z, hd); } catch (e) { /* headless */ } }
}
function onEv(st, K, e) {
  const G = st.G, F = st.fx, k = Array.isArray(e) ? e[0] : e;
  if (k === 'tha') snd(K, 420, 160, 0.25, 0.08, 'triangle');
  else if (k === 'khit' || k === 'lech') {
    st.house.add(st.load); st.fl.push(st.load); st.load = null;
    const x = G.xs[G.n - 1], y = (G.n - 1) * FH;
    snd(K, 130, 60, 0.18, 0.25, 'square');
    if (k === 'khit') {                                                                                     // mortar squeeze + rim flash + dust both sides
      F.dustBurst(x, y + 0.15, D / 2 - 0.2, 5, 0xd9d2c2, true); F.dustBurst(x, y + 0.15, -D / 2 + 0.2, 5, 0xd9d2c2, true);
      F.dustBurst(x, y + 0.1, 0, 4, 0x9a7d5a, false); F.flash(x, y + FH * 0.55, D / 2);
      K.cue(G.row > 1 ? 'KHÍT! x' + G.row : 'KHÍT!', G.row > 1 ? 'PERFECT! x' + G.row : 'PERFECT!', '#8aff6a', 0.45, 0.38);
      snd(K, 520 + G.row * 90, 1040 + G.row * 180, 0.25, 0.14, 'triangle');
    } else {                                                                                                // crooked: bricks tumble, wall cracks
      F.brickBurst(x + e[1] * 0.5, y + 0.4, D / 2 - 0.4, 8); F.crack(x, y + FH * 0.5, D / 2);
      F.dustBurst(x, y + 0.1, D / 2 - 0.3, 4, 0x9a7d5a, false);
      st.shake = 0.35; if (Math.abs(e[1]) > 1.1) K.cue('LỆCH RỒI!', 'CROOKED!', '#ffd166', 0.6, 0.42);
    }
  } else if (k === 'truot') {
    const m = st.load; st.load = null; st.scrap.push({ m, vx: Math.sign(e[1]) * 4, vy: 1, vr: -Math.sign(e[1]) * 2.6, t: 2.5, d: 0 });
    F.brickBurst(G.x, G.n * FH, 0.6, 10); F.dustBurst(G.x, 0.3, 1.2, 6, 0x9a7d5a, false);
    st.shake = 0.5; snd(K, 300, 70, 0.5, 0.2, 'sawtooth'); if (G.miss <= G.mm) K.cue('TRƯỢT ' + G.miss + '/' + G.mm, 'SLIP ' + G.miss + '/' + G.mm, '#ff7a5c', 0.8, 0.45);
  } else if (k === 'do') {
    // fold floor by floor, top first, each with its own dust cloud; Phế Lu dangles off the hook
    for (const [i, m] of st.fl.entries()) {
      st.root.add(m);
      st.scrap.push({ m, vx: (i % 2 ? 1 : -1) * (1 + Math.random() * 4), vy: 2 + Math.random() * 4, vr: (Math.random() - 0.5) * 5, t: 2.1, d: (st.fl.length - 1 - i) * 0.12 });
      m.visible = false;
    }
    st.fl = []; st.shake = 1.2; st.dangle = 1;
    snd(K, 160, 35, 1.1, 0.3, 'sawtooth'); K.toast('Phế Lu: Đổ rồi! May là anh chưa dọn vào. Xây lại đi em!', 'Phe Lu: It fell! Good thing I had not moved in. Again!', '#ff9d5c');
  } else if (k === 'xaylai') {
    st.dangle = 0; st.qx.position.set(0.22, 0.05, 0.25); st.qx.rotation.z = 0;
  } else if (k === 'win') {
    st.won = 0.01;                                                                                          // rooftop floor 11 already carries the inox tank
    F.confetti(G.xs[G.n - 1], G.n * FH + 1.5, 1.2); F.dustBurst(G.xs[G.n - 1], G.n * FH + 0.2, D / 2, 6, 0xd9d2c2, true);
    K.cue('XONG 12 TẦNG!', 'ALL 12 FLOORS!', '#ffe14a', 1.6, 0.8); snd(K, 520, 1040, 0.3, 0.15, 'triangle'); snd(K, 780, 1560, 0.5, 0.12, 'triangle');
  }
}
function pose(st, K, h) {
  const G = st.G, sw = swayOf(G), ease = (a, b, k) => a + (b - a) * Math.min(1, k * h);
  st.top = h ? ease(st.top, G.n * FH, 7) : G.n * FH;
  for (const [i, m] of st.fl.entries()) {
    const k = G.n ? (i + 1) / G.n : 0;
    m.position.set(G.xs[i] + sw * k * k, i * FH, 0); m.rotation.z = -sw * k * 0.05;
    // people lean out of their windows and grab the frame when the house sways
    if (m.userData.pax) for (const q of m.userData.pax) {
      const grab = Math.abs(sw) > 0.3 ? 1 : 0;
      q.p.rotation.z = -sw * 0.12 * (grab || 0.3);
      q.arms.forEach((a, j) => { if (a) a.rotation.x = grab ? -2.35 : -0.2 + Math.sin(st.time * 2 + j) * 0.1; });
    }
    // the ledge rooster hops and crows now and then
    const roo = m.userData.roo;
    if (roo) { const hop = Math.pow(Math.max(0, Math.sin(st.time * 0.8 + i * 2)), 14); roo.position.y = FH - 0.55 + hop * 0.3; roo.rotation.z = Math.sin(st.time * 7) * 0.12 * hop; }
  }
  // while a floor falls the hook stays up there with its passenger
  if (st.load) st.load.position.set(G.x, G.phase === 'roi' ? G.n * FH + G.y : st.top + GAP, 0);
  const hy = st.top + GAP + FH;
  st.hook.position.set(st.won ? G.xs[G.n - 1] + swayOf(G) + 0.6 : G.x, st.won ? G.n * FH : hy, 0); st.jib.position.y = st.hook.position.y + ROPE + 0.3;
  const wild = G.phase === 'do' || st.won || G.phase === 'roi';
  st.qa.forEach((a, i) => { if (a) a.rotation.x = wild ? -2.7 + Math.sin(st.time * 16 + i * 2) * 0.35 : -2.5; });
  if (st.dangle) { st.qx.position.set(0.1, -1.25, 0.2); st.qx.rotation.z = Math.sin(st.time * 4.5) * 0.28; }   // dangling off the hook after the collapse
  else {
    st.qx.position.y = 0.05 + (st.won ? Math.abs(Math.sin(st.time * 7)) * 0.3 : 0);
    st.qx.position.x = 0.22 + (G.wst && !st.won ? Math.sin(st.time * 27) * 0.035 : 0);                            // green-faced tremble in the wind
    st.qx.rotation.z = 0;
  }
  if (st.kit) st.kit.flap(st.time, G.wst === 1 || G.wst === 2);
  st.cy = st.won ? ease(st.cy, 15.5, 2.2) : ease(st.cy, Math.max(4.6, G.n * FH + 3.2), 4);
  st.cd = ease(st.cd, st.won ? 27 : DIST + Math.max(0, G.n - 6) * 0.55, 2.2);
  st.shake = Math.max(0, st.shake - h * 1.6); const q = (Math.random() - 0.5) * st.shake * 0.35;
  st.cam.p[0] = st.p0.x + st.cx * st.cd; st.cam.p[1] = st.y + st.cy + q; st.cam.p[2] = st.p0.z + st.cz * st.cd;
  st.cam.l[0] = st.p0.x; st.cam.l[1] = st.y + st.cy + q - (st.won ? 1 : 1.2); st.cam.l[2] = st.p0.z;   // tilt down: keep the whole stack in frame
}
export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G; st.time += h; if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  step(G, h); for (const e of G.ev.splice(0)) onEv(st, K, e);
  if (!st.load && !st.won && (G.phase === 'keo' ? G.t > 0.2 : G.phase === 'swing')) newFloor(st, K);
  if (st.won) { G.clock += h; st.won += h; if (st.won > 3.2) { st.over = true; if (st.off) st.off(); st.off = null; K.succeed(); return; } }
  for (const o of st.scrap) {
    if (o.d > 0) { o.d -= h; if (o.d <= 0) { o.m.visible = true; st.fx.dustBurst(o.m.position.x, o.m.position.y + 1, 0, 6, 0x9a7d5a, true); } continue; }
    o.t -= h; o.vy -= 20 * h; o.m.position.x += o.vx * h; o.m.position.y += o.vy * h; o.m.position.z += 2.2 * h; o.m.rotation.z += o.vr * h;
    if (o.m.position.y < 0.1) { o.m.position.y = 0.1; if (o.vy < -6) { st.fx.dustBurst(o.m.position.x, 0.3, 1.2, 5, 0x9a7d5a, false); st.shake = Math.max(st.shake, 0.3); } o.vy = 0; o.vx *= 0.8; o.vr *= 0.7; }
    if (o.t <= 0) st.root.remove(o.m);
  }
  st.scrap = st.scrap.filter((o) => o.t > 0);
  st.fx.update(h); HINH42.ambient(K.THREE, st.sky, h, G.n);
  pose(st, K, h); stand(st, K);
}
export function hud(st, def, en) {
  const G = st.G || { n: 0, miss: 0, fl: FLOORS, mm: MISS_MAX };
  return { prog: en ? G.n + '/' + G.fl + ' floors · slips ' + G.miss + '/' + G.mm : 'Xong ' + G.n + '/' + G.fl + ' tầng · Trượt ' + Math.min(G.miss, G.mm) + '/' + G.mm, bar: G.n / G.fl };
}
export function end(st, def, K) {
  st.over = true; if (st.off) st.off(); st.off = null;
  if (K.ctx.freeCam && K.ctx.freeCam.nhaong) K.ctx.freeCam = null;
  if (st.root) HINH42.dispose(K.THREE, st.root);                       // people are tagged h42keep and survive; shared canvas textures stay in HINH42's cache
  if (st.root && st.root.parent) st.root.parent.remove(st.root);
  const pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.dead && st.p0 && Math.hypot(s.x - st.p0.x, s.z - st.p0.z) < 9) { try { pl.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  if (pl && pl.camera) pl.camera.snap = true;
}
export const troNhaong = { init, tick, hud, key: () => false, end };
