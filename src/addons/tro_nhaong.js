// tro_nhaong.js — ch9m42 "Nhà ống bốn mét vuông": the tower stacker, seen straight from the front.
// A crane carries one floor left and right; Space lets it fall onto the house. Dead on = "KHÍT!",
// a bit off = it stays where it landed and the house sways more, more than half off = it slides
// off. The 4th slip brings the house down and building starts again at once. 12 floors win.
// Quang Xích rides the crane hook all the way up, which is why nobody thought of the stairs.
export const FLOORS = 12, MISS_MAX = 3;
const W = 4, D = 3, FH = 2.2, GAP = 3.4, FIT = 0.34, HALF = W / 2;   // floor size, drop height, how close is "KHÍT"
const PAL = [0xe6d8b8, 0xd98f5a, 0x9fc4b0, 0xc9a3b5, 0x93b4d6, 0xdfc069];

// ---------------------------------------------------------------- rules (no three.js, testable)
export function newGame(rnd, P) {
  P = P || {}; const G = { rnd: rnd || Math.random, fl: P.floors || FLOORS, mm: P.missMax || MISS_MAX, ev: [], over: '' }; restart(G); return G;
}
function restart(G) { Object.assign(G, { n: 0, miss: 0, xs: [], loose: 0, row: 0, phase: 'swing', t: 0, clock: 0, ph: -Math.PI / 2, x: -4, y: GAP, v: 0 }); }
export const ampOf = (G) => 4.0 + 0.05 * G.n;
export const perOf = (G) => 2.9 - 0.13 * G.n;                                  // seconds for there and back
// how far the top of the house is pushed sideways right now
export const swayOf = (G) => Math.min(1.5, G.loose * 0.24) * (G.n / G.fl) * Math.sin(G.clock * 2.1);
export const targetOf = (G) => (G.n ? G.xs[G.n - 1] : 0) + swayOf(G);
export function press(G) { if (!G.over && G.phase === 'swing') { G.phase = 'roi'; G.t = 0; G.v = 2; G.ev.push('tha'); } }
export function step(G, h) {
  if (G.over) return;
  G.t += h; G.clock += h;
  if (G.phase === 'swing') { G.ph += 2 * Math.PI / perOf(G) * h; G.x = ampOf(G) * Math.sin(G.ph); return; }
  if (G.phase === 'roi') {
    G.v += 42 * h; G.y -= G.v * h; if (G.y > 0) return;
    G.y = 0; const d = G.x - targetOf(G), a = Math.abs(d), base = G.n ? G.xs[G.n - 1] : 0;
    if (a > HALF) {
      G.miss++; G.row = 0; G.ev.push(['truot', d]);
      if (G.miss > G.mm) { G.phase = 'do'; G.t = 0; G.ev.push('do'); return; }
    } else {
      const fit = a <= FIT; G.row = fit ? G.row + 1 : 0; G.loose = fit ? Math.max(0, G.loose - 0.35) : G.loose + a;
      G.xs.push(fit ? base : base + d); G.n++; G.ev.push([fit ? 'khit' : 'lech', d]);
      if (G.n >= G.fl) { G.over = 'win'; G.ev.push('win'); return; }
    }
    G.phase = 'keo'; G.t = 0; return;
  }
  if (G.phase === 'keo') { if (G.t >= 0.55) { G.phase = 'swing'; G.t = 0; G.y = GAP; } else if (G.t > 0.2) { G.ph += 2 * Math.PI / perOf(G) * h; G.x = ampOf(G) * Math.sin(G.ph); } return; }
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
function cylM(K, c, dia, h, x, y, z) {
  const m = new K.THREE.Mesh(gc(K).cyl, mat(K, c));
  m.scale.set(dia, h, dia); m.position.set(x || 0, y || 0, z || 0);
  return m;
}

// ---------------------------------------------------------------- one Hanoi-style floor
// Origin at the floor's bottom centre; the street side is +z. Style cycles with
// the storey: shutter door, cage balcony, clothes line, plant pots, ad board, AC.
function flr(K, i) {
  const g = new K.THREE.Group();
  g.add(blk(K, PAL[i % PAL.length], W - 0.06, FH - 0.08, D, 0, FH / 2, 0));
  const s = i % 6, fz = D / 2;
  if (s === 0) g.add(blk(K, 0x6a7076, 2.1, 1.5, 0.1, -0.6, 0.85, fz + 0.03));                       // cửa cuốn
  if (s === 1) {                                                                                      // ban công chuồng cọp
    g.add(blk(K, 0x9aa7ad, 2.8, 1.5, 0.75, 0.3, 1.15, fz + 0.4));
    g.add(blk(K, 0x3c4247, 2.8, 0.08, 0.8, 0.3, 1.92, fz + 0.4));
  }
  if (s === 2) {                                                                                      // giàn phơi đồ
    g.add(blk(K, 0x4a4f55, 3.4, 0.05, 0.05, 0, FH - 0.35, fz + 0.35));
    g.add(blk(K, 0xe86a8a, 0.42, 0.5, 0.05, -0.8, FH - 0.62, fz + 0.35));
    g.add(blk(K, 0x6ab8e8, 0.42, 0.5, 0.05, 0.4, FH - 0.62, fz + 0.35));
  }
  if (s === 3) {                                                                                      // chậu cây
    g.add(blk(K, 0xa8552f, 0.3, 0.32, 0.3, -1.2, 0.2, fz + 0.25));
    g.add(blk(K, 0x3f7d3a, 0.34, 0.4, 0.34, -1.2, 0.5, fz + 0.25));
    g.add(blk(K, 0x3f7d3a, 0.3, 0.36, 0.3, 1.3, 0.45, fz + 0.25));
  }
  if (s === 4) {                                                                                      // bảng hiệu
    g.add(blk(K, 0xf2efe4, 3.3, 1.0, 0.08, 0, 1.15, fz + 0.05));
    g.add(blk(K, 0xd8384a, 3.0, 0.72, 0.1, 0, 1.15, fz + 0.1));
  }
  if (s === 5) {                                                                                      // cục điều hoà
    g.add(blk(K, 0xdfe3e6, 0.75, 0.55, 0.4, 1.15, 1.0, fz + 0.22));
    g.add(blk(K, 0x8a9096, 0.06, 0.9, 0.06, 0.72, 0.72, fz + 0.2));
  }
  return g;
}
function house(K, col, hgt) {
  const g = new K.THREE.Group();
  g.add(blk(K, col, 3.6, hgt, 4.6, 0, hgt / 2, 0));
  g.add(blk(K, 0x555b60, 3.9, 0.25, 4.9, 0, hgt + 0.12, 0));
  g.add(blk(K, 0x2e3a44, 0.8, 0.9, 0.07, -0.9, hgt - 2.2, 2.33));
  g.add(blk(K, 0x2e3a44, 0.8, 0.9, 0.07, 0.9, hgt - 2.2, 2.33));
  g.add(blk(K, 0x6a4a2a, 1.1, 2.0, 0.08, 0, 1.0, 2.34));
  g.add(blk(K, 0x9aa7ad, 2.4, 0.09, 0.7, 0, 2.6, 2.62));
  return g;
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
  root.add(blk(K, 0x9a948a, 34, 0.1, 20, 0, 0.02, 0)); root.add(blk(K, 0xd8b23a, 4.6, 0.1, 3.6, 0, 0.06, 0)); root.add(blk(K, 0x8f8c84, 4.2, 0.12, 3.2, 0, 0.08, 0));
  [[-5.9, 0xc9b48f, 8.5], [5.9, 0xb5735a, 7.4], [-10.2, 0x9fb7c4, 6.3], [10.2, 0xe0c27a, 9.4]].forEach(([x, c, hh]) => { const o = house(K, c, hh); o.position.set(x, 0, -4.8); root.add(o); });
  root.add(blk(K, 0xd8b23a, 0.6, 44, 0.6, 8.6, 22, -1.2)); for (let i = 0; i < 22; i++) root.add(blk(K, 0x9c7d1e, 0.7, 0.08, 0.7, 8.6, 1 + i * 2, -1.2));
  const jib = st.jib = new T.Group(); root.add(jib);
  jib.add(blk(K, 0xd8b23a, 19, 0.4, 0.4, 1.2, 0, -1.2)); jib.add(blk(K, 0x555b60, 1.6, 1.2, 0.9, 10.4, -0.6, -1.2)); jib.add(blk(K, 0x555b60, 1.4, 1.5, 1.3, 8.6, -0.9, -0.6)); jib.add(blk(K, 0x9fd4ea, 1.1, 0.7, 0.1, 8.6, -0.7, 0.1));
  // the hook: trolley, rope and Quang Xích holding on for dear life
  const hook = st.hook = new T.Group(); root.add(hook);
  hook.add(blk(K, 0x3c4247, 0.7, 0.35, 1.8, 0, ROPE, -0.6)); hook.add(blk(K, 0x2b2f33, 0.07, ROPE, 0.07, 0, ROPE / 2, 0)); hook.add(blk(K, 0xd8384a, 0.4, 0.22, 0.4, 0, 0.08, 0));
  const qx = st.qx = (K.realPerson && K.realPerson(0x3ad5a0, 'Quang Xích')) || new T.Group(); qx.position.set(0.22, 0.05, 0.25); hook.add(qx);
  st.qa = ['UpperArmL', 'UpperArmR'].map((n) => qx.getObjectByName && qx.getObjectByName(n));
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
function dust(st, K, x, y, n) {
  for (let i = 0; i < n; i++) {
    const m = new K.THREE.Mesh(gc(K).sph, mat(K, 0xe4dccd)); m.scale.setScalar(0.14 + Math.random() * 0.2); m.position.set(x + (Math.random() - 0.5) * W, y, 1.5);
    st.root.add(m); st.drops.push({ m, v: [(Math.random() - 0.5) * 5, 1 + Math.random() * 2.4], t: 0.6 });
  }
}
function onEv(st, K, e) {
  const G = st.G, k = Array.isArray(e) ? e[0] : e;
  if (k === 'tha') snd(K, 420, 160, 0.25, 0.08, 'triangle');
  else if (k === 'khit' || k === 'lech') {
    st.house.add(st.load); st.fl.push(st.load); st.load = null; dust(st, K, G.xs[G.n - 1], (G.n - 1) * FH + 0.1, k === 'khit' ? 12 : 6);
    snd(K, 130, 60, 0.18, 0.25, 'square');
    if (k === 'khit') { K.cue(G.row > 1 ? 'KHÍT! x' + G.row : 'KHÍT!', G.row > 1 ? 'PERFECT! x' + G.row : 'PERFECT!', '#8aff6a', 0.6, 0.6); snd(K, 520 + G.row * 90, 1040 + G.row * 180, 0.25, 0.14, 'triangle'); }
    else { st.shake = 0.35; if (Math.abs(e[1]) > 1.1) K.cue('LỆCH RỒI!', 'CROOKED!', '#ffd166', 0.6, 0.55); }
  } else if (k === 'truot') {
    const m = st.load; st.load = null; st.scrap.push({ m, vx: Math.sign(e[1]) * 4, vy: 1, vr: -Math.sign(e[1]) * 2.6, t: 2.5 });
    st.shake = 0.5; snd(K, 300, 70, 0.5, 0.2, 'sawtooth'); if (G.miss <= G.mm) K.cue('TRƯỢT ' + G.miss + '/' + G.mm, 'SLIP ' + G.miss + '/' + G.mm, '#ff7a5c', 0.8, 0.6);
  } else if (k === 'do') {
    for (const [i, m] of st.fl.entries()) { st.root.add(m); st.scrap.push({ m, vx: (i % 2 ? 1 : -1) * (1 + Math.random() * 4), vy: 2 + Math.random() * 4, vr: (Math.random() - 0.5) * 5, t: 2.1 }); }
    st.fl = []; st.shake = 1.2; for (let i = 0; i < 3; i++) dust(st, K, 0, 1 + i * 2, 12);
    snd(K, 160, 35, 1.1, 0.3, 'sawtooth'); K.toast('Quang Xích: Đổ rồi! May là anh chưa dọn vào. Xây lại đi em!', 'Quang Xich: It fell! Good thing I had not moved in. Again!', '#ff9d5c');
  } else if (k === 'win') {
    st.won = 0.01; const tk = cylM(K, 0xd8dde0, 1.4, 1.2, G.xs[G.n - 1] - 1, G.n * FH + 0.75, 0); st.house.add(tk);
    K.cue('XONG 12 TẦNG!', 'ALL 12 FLOORS!', '#ffe14a', 1.6, 0.8); snd(K, 520, 1040, 0.3, 0.15, 'triangle'); snd(K, 780, 1560, 0.5, 0.12, 'triangle');
  }
}
function pose(st, K, h) {
  const G = st.G, sw = swayOf(G), ease = (a, b, k) => a + (b - a) * Math.min(1, k * h);
  st.top = h ? ease(st.top, G.n * FH, 7) : G.n * FH;
  for (const [i, m] of st.fl.entries()) { const k = G.n ? (i + 1) / G.n : 0; m.position.set(G.xs[i] + sw * k * k, i * FH, 0); m.rotation.z = -sw * k * 0.05; }
  // while a floor falls the hook stays up there with its passenger
  if (st.load) st.load.position.set(G.x, G.phase === 'roi' ? G.n * FH + G.y : st.top + GAP, 0);
  const hy = st.won ? G.n * FH : st.top + GAP + FH;
  st.hook.position.set(st.won ? G.xs[G.n - 1] + swayOf(G) + 0.6 : G.x, st.won ? hy : hy, 0); st.jib.position.y = st.hook.position.y + ROPE + 0.3;
  const wild = G.phase === 'do' || st.won || G.phase === 'roi';
  st.qa.forEach((a, i) => { if (a) a.rotation.x = wild ? -2.7 + Math.sin(st.time * 16 + i * 2) * 0.35 : -2.5; });
  st.qx.position.y = 0.05 + (st.won ? Math.abs(Math.sin(st.time * 7)) * 0.3 : 0);
  st.cy = st.won ? ease(st.cy, 15.5, 2.2) : ease(st.cy, Math.max(4.6, G.n * FH + 2.9), 4); st.cd = ease(st.cd, st.won ? 27 : DIST, 2.2);
  st.shake = Math.max(0, st.shake - h * 1.6); const q = (Math.random() - 0.5) * st.shake * 0.35;
  st.cam.p[0] = st.p0.x + st.cx * st.cd; st.cam.p[1] = st.y + st.cy + q; st.cam.p[2] = st.p0.z + st.cz * st.cd;
  st.cam.l[0] = st.p0.x; st.cam.l[1] = st.y + st.cy + q - (st.won ? 1 : 0.2); st.cam.l[2] = st.p0.z;
}
export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G; st.time += h; if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  step(G, h); for (const e of G.ev.splice(0)) onEv(st, K, e);
  if (!st.load && !st.won && (G.phase === 'keo' ? G.t > 0.2 : G.phase === 'swing')) newFloor(st, K);
  if (st.won) { G.clock += h; st.won += h; if (st.won > 3.2) { st.over = true; if (st.off) st.off(); st.off = null; K.succeed(); return; } }
  for (const o of st.scrap) { o.t -= h; o.vy -= 20 * h; o.m.position.x += o.vx * h; o.m.position.y += o.vy * h; o.m.position.z += 2.2 * h; o.m.rotation.z += o.vr * h; if (o.m.position.y < 0.1) { o.m.position.y = 0.1; if (o.vy < -6) { dust(st, K, o.m.position.x, 0.3, 5); st.shake = Math.max(st.shake, 0.3); } o.vy = 0; o.vx *= 0.8; o.vr *= 0.7; } if (o.t <= 0) st.root.remove(o.m); }
  st.scrap = st.scrap.filter((o) => o.t > 0);
  for (const d of st.drops) { d.t -= h; d.v[1] -= 5 * h; d.m.position.x += d.v[0] * h; d.m.position.y += d.v[1] * h; if (d.t <= 0) st.root.remove(d.m); }
  st.drops = st.drops.filter((d) => d.t > 0);
  pose(st, K, h); stand(st, K);
}
export function hud(st, def, en) {
  const G = st.G || { n: 0, miss: 0, fl: FLOORS, mm: MISS_MAX };
  return { prog: en ? G.n + '/' + G.fl + ' floors · slips ' + G.miss + '/' + G.mm : 'Xong ' + G.n + '/' + G.fl + ' tầng · Trượt ' + Math.min(G.miss, G.mm) + '/' + G.mm, bar: G.n / G.fl };
}
export function end(st, def, K) {
  st.over = true; if (st.off) st.off(); st.off = null;
  if (K.ctx.freeCam && K.ctx.freeCam.nhaong) K.ctx.freeCam = null;
  if (st.root && st.root.parent) st.root.parent.remove(st.root);
  const pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.dead && st.p0 && Math.hypot(s.x - st.p0.x, s.z - st.p0.z) < 9) { try { pl.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  if (pl && pl.camera) pl.camera.snap = true;
}
export const troNhaong = { init, tick, hud, key: () => false, end };
