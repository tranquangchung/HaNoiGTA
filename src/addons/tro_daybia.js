// tro_daybia.js — ch5m21 "Dzô!": the classic beer-stall sliding game.
// Minh minds Béo's draft-beer stall on Ta Hien: four long counters, taps at the
// right end (Minh's side), door at the left. Up/Down hops Minh between counters
// (wraps 4 -> 1); Space pours and slides a glass toward the customers. A customer
// grabs it, shouts DZÔ!, drinks and moonwalks back to the door; the empty glass
// slides back and Minh must stand on that counter to catch it. 40 glasses = win;
// 3 broken glasses, or a customer reaching the taps = lose. Rules are pure
// (node-testable); the scene contract follows tro_dzo.js / tro_dapchuot.js.
export const WIN = 40, MAXVRO = 3, LANES = 4, CLEN = 11.5;
export const GLV = 7.6, GLB = 6.2, DRINK = 0.7, RETV = 3.2, GRABW = 0.5;
export const TAPU = CLEN - 0.55, S0 = CLEN - 0.3, SEND = CLEN - 0.25;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---------------------------------------------------------------- rules (no three.js, testable)
export function newGame(rnd) { const G = { rnd: rnd || Math.random, ev: [], over: '' }; restart(G); return G; }
function restart(G) {
  Object.assign(G, { phase: 'play', t: 0, wait: 0, served: 0, broken: 0, lane: 1, kids: [], gl: [], spawnT: 1.4, nid: 1, fin: 0, cd: 0 });
  // two customers already walking in: something to do at once
  G.kids.push({ id: G.nid++, lane: 1, s: 4.0, st: 'walk', t: 0, v: 1.0, slapT: 0.35 }, { id: G.nid++, lane: 2, s: 2.0, st: 'walk', t: 0, v: 1.0, slapT: 0.6 });
}
// busier with every glass served: 1 customer per counter early, 2 mid, 3 late
export function ramp(G) {
  const k = clamp01(G.served / WIN);
  return { cap: k < 0.2 ? 1 : k < 0.55 ? 2 : 3, gap: lerp(1.8, 0.75, k), wv: lerp(1.0, 1.55, k) };
}
export function swap(G, d) {           // up = far counter, down = near counter, wraps 4 -> 1
  if (G.over || G.phase !== 'play') return;
  G.lane = (G.lane + d + LANES) % LANES; G.ev.push(['nhy', G.lane]);
}
export function push(G) {              // Space: a full glass slides off, as many as you like
  if (G.over || G.phase !== 'play' || G.fin > 0 || G.cd > 0) return;
  G.gl.push({ lane: G.lane, s: S0, st: 'out', kid: null }); G.cd = 0.12; G.ev.push(['day', G.lane]);
}
function smash(G, gl, side) {
  gl.dead = true; if (G.fin > 0 || G.phase !== 'play') return;
  G.broken++; G.ev.push(['vat', gl.lane, side]); if (G.broken >= MAXVRO) lose(G, 'vo');
}
function lose(G, why) { if (G.phase === 'play') { G.phase = 'thua'; G.wait = 1.8; G.ev.push(['thua', why]); } }
export function step(G, h) {
  if (G.over) return;
  if (G.phase === 'thua') { G.wait -= h; if (G.wait <= 0) { restart(G); G.ev.push(['lai']); } return; }
  G.t += h; G.cd = Math.max(0, G.cd - h);
  const R = ramp(G);
  G.spawnT -= h;
  if (G.spawnT <= 0 && G.fin <= 0) {
    const cnt = [0, 0, 0, 0]; for (const kd of G.kids) if (kd.st === 'walk') cnt[kd.lane]++;
    const free = [0, 1, 2, 3].filter((l) => cnt[l] < R.cap && !G.kids.some((k) => k.lane === l && k.st === 'walk' && k.s < 1.1));
    if (free.length && G.kids.length < 12) {
      const lane = free[(G.rnd() * free.length) | 0];
      G.kids.push({ id: G.nid++, lane, s: 0.05, st: 'walk', t: 0, v: R.wv * (0.92 + G.rnd() * 0.16), slapT: 0.3 + G.rnd() * 0.4 }); G.ev.push(['den', lane]);
    }
    G.spawnT = R.gap * (0.8 + G.rnd() * 0.4);
  }
  for (const gl of G.gl) {
    if (gl.st === 'out') {
      gl.s -= GLV * h; let best = null;                                       // the first customer in its way takes it
      for (const kd of G.kids) if (kd.lane === gl.lane && kd.st === 'walk' && kd.s >= gl.s - 0.1 && kd.s <= gl.s + GRABW && (!best || kd.s > best.s)) best = kd;
      if (best) { best.st = 'drink'; best.t = 0; gl.st = 'held'; gl.kid = best; G.served++; G.ev.push(['dzo', gl.lane, best.id]); if (G.served >= WIN && !G.fin) G.fin = 1.2; }
      else if (gl.s <= 0.25) smash(G, gl, 0);
    } else if (gl.st === 'held') {
      gl.s = gl.kid.s; if (gl.kid.t >= DRINK) { gl.st = 'back'; gl.kid.st = 'ret'; G.ev.push(['tra', gl.lane]); }
    } else {
      gl.s += GLB * h;
      if (gl.s >= SEND) { if (G.lane === gl.lane) { gl.dead = true; G.ev.push(['bat', gl.lane]); } else smash(G, gl, 1); }
    }
  }
  G.gl = G.gl.filter((q) => !q.dead);
  for (const kd of G.kids) {
    if (kd.st === 'walk') {
      kd.s += kd.v * h; kd.slapT -= h; if (kd.slapT <= 0) kd.slapT = 0.5 + G.rnd() * 0.5;
      if (G.fin > 0) kd.s = Math.min(kd.s, TAPU - 0.01); else if (kd.s >= TAPU) lose(G, 'cham');
    } else if (kd.st === 'drink') { kd.t += h; kd.s -= 0.8 * h; }
    else { kd.s -= RETV * h; if (kd.s <= -0.7) kd.dead = true; }
  }
  G.kids = G.kids.filter((kd) => !kd.dead);
  if (G.fin > 0) { G.fin -= h; if (G.fin <= 0) { G.over = 'win'; G.ev.push('win'); } }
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
    SG = { sph: new T.SphereGeometry(0.5, 10, 8), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 14), mats: {} };
  }
  return SG;
}
function sm(K, color) {
  const S = sg(K);
  if (!S.mats[color]) S.mats[color] = new K.THREE.MeshLambertMaterial({ color });
  return S.mats[color];
}
const bones = (g) => ({ ua: g && g.getObjectByName('UpperArmR'), la: g && g.getObjectByName('LowerArmR'), h: g && g.getObjectByName('HandR'), hd: g && g.getObjectByName('Head') });
// one beer glass: open glass cylinder + beer + foam; set(v) drains it
function glass(K, sc) {
  const T = K.THREE, g = new T.Group();
  const m = (geo, c, o) => new T.Mesh(geo, new T.MeshLambertMaterial(Object.assign({ color: c }, o)));
  g.add(m(new T.CylinderGeometry(0.052, 0.042, 0.17, 12, 1, true), 0xbfe3d0, { transparent: true, opacity: 0.45, side: T.DoubleSide }));
  const beer = m(new T.CylinderGeometry(0.046, 0.038, 0.15, 12), 0xf0a91c); g.add(beer);
  const foam = m(new T.CylinderGeometry(0.048, 0.046, 0.025, 12), 0xfffaf0); g.add(foam);
  g.scale.setScalar(sc || 1.15);
  return { g, set(v) { beer.scale.y = Math.max(0.02, v); beer.position.y = -0.075 * (1 - v); foam.visible = v > 0.03; foam.position.y = -0.075 + 0.15 * v; } };
}

// ---------------------------------------------------------------- scene
const LANE_C = [-2.9, -0.97, 0.97, 2.9];   // lane 0 = far/top of the screen, lane 3 = near/bottom
const KID_OFF = 0.8;                        // customers walk on the camera side of the counter
const SHIRTS = [0xd8483c, 0x4fa36b, 0x8a6fd1, 0xd8843c, 0x3b8fd8, 0xc85d9e, 0x7a9c3c, 0xd8b93c, 0x5d7e9c, 0xb0552e, 0x2e8b8b, 0x9c2e5d];

export function init(st, def, spot, K) {
  st.mine = []; st.drops = []; st.G = newGame(); st.time = 0; st.shake = 0; st.pushT = 0; st.gulp = 0;
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  // the stall stands on open ground by the lake: four counters on brick, low walls all round
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  const lake = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 };
  const p0 = { x: lake.x + Math.cos(0.25) * 318, z: lake.z + Math.sin(0.25) * 318 };
  let y = 0; try { y = K.ctx.city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  const cx = Math.cos(0.25), cz = Math.sin(0.25);
  st.f = { x: p0.x, y, z: p0.z, cx, cz, ux: cz, uz: -cx };
  const at = (u, c) => ({ x: p0.x + st.f.ux * u + cx * c, z: p0.z + st.f.uz * u + cz * c });
  st.at = at;
  const add = (g, u, c, ry, h) => { const p = at(u, c); g.position.set(p.x, y + (h || 0), p.z); g.rotation.order = 'YXZ'; g.rotation.y = ry || 0; K.ctx.scene.add(g); st.mine.push(g); return g; };
  const faceC = (u, c) => { const p = at(u, c); return Math.atan2(p0.x - p.x, p0.z - p.z); };
  const face = Math.atan2(cx, cz);
  const box = (w, h, d, col, u, c, yy) => add(new T.Mesh(new T.BoxGeometry(w, h, d), sm(K, col)), u, c, face, yy);
  // brick floor with paving lines
  box(17.4, 0.08, 10.4, 0xa85f45, 4.8, -0.6, 0);
  for (const c of [-3.4, -1.7, 0, 1.7, 3.4]) box(17.4, 0.012, 0.05, 0x8a4d38, 4.8, c, 0.045);
  for (const u of [0.6, 4.8, 9.0, 12.0]) box(0.05, 0.012, 9.6, 0x8a4d38, u, -0.2, 0.045);
  // low walls: green shop wall behind, ochre sides, a low curb in front
  box(17.4, 1.5, 0.22, 0x2f6b4f, 4.8, -5.6, 0.75); box(17.7, 0.14, 0.42, 0x9c3b2a, 4.8, -5.6, 1.55);
  box(0.22, 1.0, 9.6, 0xd2a544, -3.85, -0.2, 0.5); box(0.22, 1.0, 9.6, 0xd2a544, 13.45, -0.2, 0.5);
  box(17.4, 0.3, 0.22, 0x9c8f7a, 4.8, 4.5, 0.15);
  // the door the customers come through and leave by
  box(0.28, 2.5, 0.28, 0x9c3b2a, -1.0, -4.0, 1.25); box(0.28, 2.5, 0.28, 0x9c3b2a, -1.0, 3.7, 1.25);
  box(0.32, 0.32, 8.0, 0x9c3b2a, -1.0, -0.15, 2.6);
  // four long wooden counters + a beer tap at the right end of each
  for (let l = 0; l < LANES; l++) {
    box(CLEN + 1.1, 0.09, 0.6, 0x8a5a33, 5.7, LANE_C[l], 0.975);
    for (const u of [1.5, 5.7, 9.9]) box(0.14, 0.93, 0.5, 0x6e4526, u, LANE_C[l], 0.465);
    const post = new T.Mesh(sg(K).cyl, sm(K, 0x9aa2ad)); post.scale.set(0.07, 0.55, 0.07); add(post, 11.35, LANE_C[l], 0, 1.3);
    box(0.18, 0.06, 0.06, 0x6f767f, 11.26, LANE_C[l], 1.44);
    const grip = new T.Mesh(sg(K).sph, sm(K, 0xd8483c)); grip.scale.setScalar(0.09); add(grip, 11.35, LANE_C[l], 0, 1.62);
  }
  // Béo in his corner: a blue plastic table, him behind it, empty glasses piling up on it
  const table = new T.Group();
  const top = new T.Mesh(sg(K).cyl, sm(K, 0x2f7fd0)); top.scale.set(1.0, 0.06, 1.0); top.position.y = 0.72; table.add(top);
  const leg = new T.Mesh(sg(K).cyl, sm(K, 0x2566a8)); leg.scale.set(0.14, 0.7, 0.14); leg.position.y = 0.35; table.add(leg);
  add(table, 5.6, -4.1, 0);
  st.beo = add((K.realPerson && K.realPerson(0xffb84d, 'Béo')) || new T.Group(), 5.6, -4.95, face);
  st.pile = [];
  for (let i = 0; i < 16; i++) {
    const m = new T.Mesh(sg(K).cyl, sm(K, 0xcfe8da)); m.scale.set(0.09, 0.13, 0.09);
    m.position.set(i % 2 ? 0.16 : -0.2, 0.79 + ((i / 2) | 0) * 0.125, i % 2 ? -0.14 : 0.1);
    m.visible = false; table.add(m); st.pile.push(m);
  }
  // two beer kegs by the taps
  for (const c of [-4.0, -3.25]) { const kg = new T.Mesh(sg(K).cyl, sm(K, 0x8d929c)); kg.scale.set(0.42, 0.62, 0.42); add(kg, 12.6, c, 0, 0.31); }
  // yellow string lights over the counters
  const bulbMat = new T.MeshBasicMaterial({ color: 0xffd98a });
  for (const c of [-1.94, 1.94]) {
    box(16.6, 0.03, 0.03, 0x3a3d42, 4.8, c, 3.0);
    for (let i = 0; i < 8; i++) { const b = new T.Mesh(sg(K).sph, bulbMat); b.scale.setScalar(0.085); add(b, -2.6 + i * 2.1, c, 0, 2.88); }
  }
  const lamp = new T.PointLight(0xffe2b0, 40, 26, 1.2); add(lamp, 4.8, -0.2, 0, 4.3);
  // the customer pool: twelve real people, reused as the rules spawn and retire them
  st.pool = SHIRTS.map((col) => {
    const g = (K.realPerson && K.realPerson(col, '')) || new T.Group();
    g.visible = false; K.ctx.scene.add(g); st.mine.push(g);
    return { g, b: bones(g) };
  });
  // glass pool: as many on the counters as Minh cares to push
  st.gls = [];
  for (let l = 0; l < 14; l++) { const gl = glass(K, 3.5); gl.g.visible = false; K.ctx.scene.add(gl.g); st.mine.push(gl.g); st.gls.push(gl); }
  // Minh stands behind the taps, facing the customers (-u)
  st.ry = Math.atan2(-st.f.ux, -st.f.uz);
  st.standFor = (l) => at(12.1, LANE_C[l] + 0.35);
  st.stand = st.standFor(st.G.lane);
  // side view across the counters: the stall fills the middle band of the
  // screen between the HUD columns (see BAO_CAO for the Minh-occlusion note)
  const cam = at(6.0, 7.6), look = at(6.0, -0.75);
  st.camY = y + 8.6;
  st.cam = { p: [cam.x, st.camY, cam.z], l: [look.x, y + 0.8, look.z], daybia: true };
  K.ctx.freeCam = st.cam;
  K.setBeacon([]);
  st.api = { SEND, TAPU, GLB }; st.off = keys(st, K);
  place(st, K);
}
function place(st, K) {
  const s = K.ctx.player && K.ctx.player.state; if (!s || !st.stand) return;
  if (Math.hypot(s.x - st.stand.x, s.z - st.stand.z) > 0.02 || Math.abs(s.vx || 0) + Math.abs(s.vz || 0) > 0.05 || s.heading !== st.ry) { try { K.ctx.player.teleport(st.stand.x, st.stand.z, st.ry); } catch (e) { /* headless */ } }
}
// only Up/Down/Space are swallowed; the score is on the mission board
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const kd = (e) => {
    if (e.code !== 'ArrowUp' && e.code !== 'ArrowDown' && e.code !== 'Space') return;
    if (st.over || (K.ctx.state && K.ctx.state.paused)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.repeat) return;
    if (e.code === 'Space') push(st.G); else swap(st.G, e.code === 'ArrowUp' ? -1 : 1);
  };
  window.addEventListener('keydown', kd, true);
  return () => window.removeEventListener('keydown', kd, true);
}

// ---------------------------------------------------------------- events & fx
// a word that pops up over the spot and floats away (K.tag adds the "!")
function word(st, K, text, p, h) {
  const m = K.tag && K.tag(text); if (!m) return;
  m.position.set(p.x, st.f.y + h, p.z); m.scale.multiplyScalar(1.15);
  m.userData.v = [0, 3.2, 0]; m.userData.t = 0.6;
  K.ctx.scene.add(m); st.drops.push(m);
}
function shards(st, K, p) {   // glass + foam burst where a glass breaks
  const T = K.THREE;
  for (let i = 0; i < 9; i++) {
    const m = new T.Mesh(sg(K).sph, sm(K, i < 6 ? 0xbfe3d0 : 0xfffaf0)); m.scale.setScalar(0.045 + Math.random() * 0.04);
    m.position.set(p.x, st.f.y + 1.15, p.z);
    const a = Math.random() * 6.28, v = 0.8 + Math.random() * 1.8;
    m.userData.v = [Math.cos(a) * v, 1.2 + Math.random() * 1.6, Math.sin(a) * v]; m.userData.t = 0.8;
    K.ctx.scene.add(m); st.drops.push(m);
  }
}
function foam(st, K, p) {     // a little foam puff
  const T = K.THREE;
  for (let i = 0; i < 3; i++) {
    const m = new T.Mesh(sg(K).sph, sm(K, 0xfffaf0)); m.scale.setScalar(0.05 + Math.random() * 0.03);
    m.position.set(p.x, st.f.y + 1.3, p.z);
    m.userData.v = [(Math.random() - 0.5) * 1.2, 1 + Math.random(), (Math.random() - 0.5) * 1.2]; m.userData.t = 0.5;
    K.ctx.scene.add(m); st.drops.push(m);
  }
}
function onEv(e, st, K) {
  const G = st.G;
  if (Array.isArray(e)) {
    if (e[0] === 'day') { st.pushT = 0.22; snd(K, 300, 170, 0.12, 0.08); snd(K, 760, 260, 0.16, 0.05, 'triangle'); }
    else if (e[0] === 'nhy') snd(K, 430, 660, 0.06, 0.05, 'square');
    else if (e[0] === 'den') snd(K, 950, 1250, 0.06, 0.03);
    else if (e[0] === 'dzo') {
      const kd = G.kids.find((k) => k.id === e[2]); const p = kd ? st.at(kd.s, LANE_C[kd.lane] + KID_OFF) : st.at(CLEN * 0.5, 0);
      word(st, K, 'DZÔ', p, 2.15); foam(st, K, p);
      snd(K, 900, 1400, 0.07, 0.09, 'triangle'); snd(K, 190, 95, 0.13, 0.12);
    } else if (e[0] === 'tra') snd(K, 380, 240, 0.09, 0.05);
    else if (e[0] === 'vat') {
      const p = st.at(e[2] ? SEND : 0.25, LANE_C[e[1]]);
      word(st, K, 'VỠ', p, 1.7); shards(st, K, p); st.shake = 0.32;
      snd(K, 1500, 320, 0.16, 0.16, 'square'); snd(K, 2400, 900, 0.1, 0.09, 'triangle'); snd(K, 180, 70, 0.22, 0.13);
    } else if (e[0] === 'bat') { foam(st, K, st.stand); snd(K, 1150, 1650, 0.08, 0.08, 'triangle'); }
    else if (e[0] === 'thua') {
      st.shake = 0.5; snd(K, 180, 70, 0.5, 0.2, 'sawtooth');
      K.cue(e[1] === 'vo' ? 'VỠ 3 CỐC!' : 'KHÁCH CHẠM VÒI BIA!', e[1] === 'vo' ? '3 BROKEN GLASSES!' : 'A CUSTOMER GOT TO THE TAPS!', '#ff7a5c', 1.4, 0.75);
      K.toast('Béo: Vỡ hết cốc rồi! Tao phải uống bằng bát à?', 'Beo: No glasses left! Am I supposed to drink from a bowl?', '#ff9d5c');
    } else if (e[0] === 'lai') K.cue('LÀM LẠI NÀO!', 'AGAIN!', '#7dff9a', 0.7, 0.6);
    return;
  }
  if (e === 'win') { st.over = true; if (st.off) st.off(); st.off = () => {}; K.succeed(); }
}

// ---------------------------------------------------------------- animation
const V = {};
function drink(st, K, B, gl, tilt, level, ry) {
  const T = K.THREE; if (!V.a) { V.a = new T.Vector3(); V.b = new T.Vector3(); }
  const k = 0.18 + 0.82 * tilt, mix = (a, b) => a + (b - a) * k;       // angles measured so that the hand ends at the mouth
  if (B.ua) { B.ua.rotation.set(mix(-0.35, -2.9), mix(0, 0.8), mix(-0.1, 1.2)); if (B.la) B.la.rotation.set(mix(-1.1, -1.65), 0, 0); }
  if (B.hd) B.hd.rotation.x = -0.45 * tilt;
  if (B.h) { B.h.updateWorldMatrix(true, false); B.h.getWorldPosition(V.a); gl.g.position.copy(V.a); }
  if (B.hd) { B.hd.getWorldPosition(V.b); V.b.x += Math.sin(ry) * 0.2; V.b.z += Math.cos(ry) * 0.2; V.b.y += 0.02; gl.g.position.lerp(V.b, tilt * 0.8); }
  gl.g.position.y += 0.06;
  gl.g.rotation.order = 'YXZ'; gl.g.rotation.set(-1.75 * tilt, ry, 0); gl.set(level);
}
function pose(st, K, h) {
  const G = st.G, f = st.f;
  const ryW = Math.atan2(f.ux, f.uz), ryC = Math.atan2(-f.cx, -f.cz);
  // customers: pool members follow the rule list in order
  for (let i = 0; i < st.pool.length; i++) {
    const pg = st.pool[i], kid = G.kids[i];
    if (!kid) { pg.g.visible = false; continue; }
    pg.g.visible = true;
    const c = LANE_C[kid.lane] + KID_OFF, p = st.at(kid.s, c);
    if (kid.st === 'walk') {
      pg.g.position.set(p.x, f.y + Math.abs(Math.sin(st.time * 9 + kid.id)) * 0.035, p.z);
      pg.g.rotation.set(0, ryW, 0);
      if (pg.b.ua) {   // table-slap swing while walking
        const sl = kid.slapT < 0.2 ? 1 - kid.slapT / 0.2 : -1;
        pg.b.ua.rotation.x = sl >= 0 ? -0.2 - 1.25 * Math.sin(Math.PI * sl) : 0;
        if (pg.b.la) pg.b.la.rotation.x = 0;
      }
    } else if (kid.st === 'drink') {
      pg.g.position.set(p.x, f.y, p.z);
      pg.g.rotation.set(0, ryC, 0);
      const gi = G.gl.findIndex((q) => q.kid === kid && q.st === 'held');
      if (gi >= 0 && st.gls[gi]) drink(st, K, pg.b, st.gls[gi], clamp01(kid.t / 0.3), clamp01(1 - kid.t / DRINK), ryC);
    } else {   // ret: moonwalk back to the door, still facing the taps
      const hop = kid.s < 0.6 ? Math.abs(Math.sin(st.time * 12)) * 0.1 : 0;
      pg.g.position.set(p.x, f.y + hop, p.z);
      pg.g.rotation.set(0, ryW, 0);
      if (pg.b.ua) { pg.b.ua.rotation.x = 0; if (pg.b.la) pg.b.la.rotation.x = 0; }
    }
  }
  // glasses riding their counters; a held one follows the drinker's hand
  for (let l = 0; l < st.gls.length; l++) {
    const gl = G.gl[l], gs = st.gls[l];
    if (!gl) { gs.g.visible = false; continue; }
    gs.g.visible = true;
    if (gl.st === 'held') continue;                       // drink() placed it
    const p = st.at(gl.s, LANE_C[gl.lane]);
    gs.g.position.set(p.x, f.y + 1.118, p.z);
    gs.g.rotation.set(0, 0, Math.sin(st.time * 22 + gl.s * 3) * 0.05);
    gs.set(gl.st === 'out' ? 1 : 0.03);
  }
  // Béo sways over his corner; the empty-glass pile grows with every serve
  if (st.beo) st.beo.rotation.z = Math.sin(st.time * 1.4) * 0.04;
  const np = Math.min(G.served, st.pile.length);
  for (let i = 0; i < st.pile.length; i++) st.pile[i].visible = i < np;
  // Minh's push swing
  const pgm = K.ctx.player && K.ctx.player.group;
  if (pgm) {
    const B = st.pb || (st.pb = bones(pgm));
    if (st.pushT > 0) {
      st.pushT -= h;
      const k = 1 - clamp01(st.pushT / 0.22);
      if (B.ua) B.ua.rotation.x = -0.3 - 1.3 * Math.sin(Math.PI * k);
      if (B.la) B.la.rotation.x = -0.2;
    } else if (B.ua) { B.ua.rotation.x += (0 - B.ua.rotation.x) * Math.min(1, 8 * h); if (B.la) B.la.rotation.x += (0 - B.la.rotation.x) * Math.min(1, 8 * h); }
  }
  // camera shake on breaks
  st.shake = Math.max(0, st.shake - h);
  st.cam.p[1] = st.camY + (st.shake > 0 ? (Math.random() - 0.5) * 0.16 * (st.shake / 0.32) : 0);
  for (let i = st.drops.length - 1; i >= 0; i--) {
    const m = st.drops[i], v = m.userData.v; v[1] -= 7 * h; m.userData.t -= h;
    m.position.x += v[0] * h; m.position.y += v[1] * h; m.position.z += v[2] * h;
    if (m.userData.t <= 0 || m.position.y < f.y) { K.ctx.scene.remove(m); st.drops.splice(i, 1); }
  }
}
export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G; st.time += h;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  st.stand = st.standFor(G.lane);
  step(G, h);
  for (const e of G.ev.splice(0)) { onEv(e, st, K); if (st.over) return; }
  // glug-glug while a customer drinks
  if (G.gl.some((q) => q.st === 'held') && (st.gulp -= h) <= 0) { st.gulp = 0.26; snd(K, 200, 90, 0.1, 0.07); }
  place(st, K); pose(st, K, h);
}
export function hud(st, def, en) {
  const G = st.G || { served: 0, broken: 0 };
  return {
    prog: en ? 'Served ' + G.served + '/' + WIN + ' · broken ' + G.broken + '/' + MAXVRO : 'Phục vụ ' + G.served + '/' + WIN + ' · Vỡ ' + G.broken + '/' + MAXVRO,
    bar: G.served / WIN,
  };
}
export function end(st, def, K) {
  st.over = true; if (st.off) st.off(); st.off = () => {};
  if (K.ctx.freeCam && K.ctx.freeCam.daybia) K.ctx.freeCam = null;
  const pg = K.ctx.player && K.ctx.player.group;
  if (pg) { pg.rotation.x = 0; pg.rotation.z = 0; if (st.pb && st.pb.ua) st.pb.ua.rotation.x = 0; if (st.pb && st.pb.la) st.pb.la.rotation.x = 0; if (st.pb && st.pb.hd) st.pb.hd.rotation.x = 0; }
  for (const m of [...(st.mine || []), ...(st.drops || [])]) if (m.parent) m.parent.remove(m);
  const ps = K.ctx.player && K.ctx.player.state;      // home to the old spot, unless he has fainted or gone already
  if (st.back && ps && !ps.dead && st.stand && Math.hypot(ps.x - st.stand.x, ps.z - st.stand.z) < 3) { try { K.ctx.player.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  st.mine = []; st.drops = []; st.pool = []; st.gls = []; st.pile = [];
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troDaybia = { init, tick, hud, key: () => false, end };