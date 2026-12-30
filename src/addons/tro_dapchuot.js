// tro_dapchuot.js — ch5m24 "Đập chuột": whack-a-mole in the bun cha kitchen yard.
// Rats pop out of four manhole lids in a cross around Minh; press the arrow key toward
// a lid to swing the dép tổ ong down on it. 30 whacks = win; 10 chả stolen = lose.
// One rule only, no extra keys. Rules are pure (node-testable); the scene contract
// follows tro_dzo.js (own camera, DOM board, end() restores everything).
export const WIN = 30, CHA0 = 10;
export const LANE_KEY = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---------------------------------------------------------------- rules (no three.js, testable)
export function newGame(rnd) {
  return { rnd: rnd || Math.random, hits: 0, cha: CHA0, t: 0, spawnT: 0.9, rats: [], nid: 1, ev: [], over: '', freeze: 0 };
}
// Difficulty ramps with elapsed time: 1 rat staying 1.3s at the start, 2-3 rats at 0.65s late.
export function ramp(G) {
  const k = clamp01(G.t / 28);
  return { stay: lerp(1.35, 0.75, k), maxUp: k < 0.2 ? 1 : k < 0.6 ? 2 : 3, gap: lerp(1.05, 0.45, k) };
}
export function press(G, lane) {
  if (G.over || G.freeze > 0) return;
  let best = null;
  for (const r of G.rats) if (r.state === 'up' && r.lane === lane && (!best || r.t > best.t)) best = r;
  if (best) {
    best.state = 'hit'; best.t = 0; G.hits++; G.ev.push(['bop', lane]);
    if (G.hits >= WIN) { G.over = 'win'; G.ev.push('win'); }
  } else { G.freeze = 0.25; G.ev.push('hut'); }   // miss: 0.25s freeze, no other penalty
}
export function step(G, h) {
  if (G.over) return;
  if (G.freeze > 0) { G.freeze = Math.max(0, G.freeze - h); return; }
  G.t += h;
  const R = ramp(G), up = G.rats.filter((r) => r.state === 'up');
  G.spawnT -= h;
  if (G.spawnT <= 0 && up.length < R.maxUp) {
    const used = up.map((r) => r.lane), free = [0, 1, 2, 3].filter((l) => !used.includes(l));
    if (free.length) {
      const lane = free[(G.rnd() * free.length) | 0];
      G.rats.push({ id: G.nid++, lane, state: 'up', t: 0, life: R.stay * (0.9 + G.rnd() * 0.25) });
      G.ev.push(['len', lane]);
    }
    G.spawnT = R.gap + G.rnd() * 0.3;
  }
  for (const r of G.rats) {
    r.t += h;
    if (r.state === 'up') { if (r.t >= r.life) { r.state = 'steal'; r.t = 0; G.ev.push(['soan', r.lane]); } }
    else if (r.state === 'steal') {
      if (!r.took && r.t >= 0.55) { r.took = true; G.cha--; G.ev.push('gam'); if (G.cha <= 0) { G.over = 'lose'; G.ev.push('lose'); } }
      if (r.t >= 1.2) r.dead = true;
    } else if (r.state === 'hit' && r.t >= 0.8) r.dead = true;
  }
  G.rats = G.rats.filter((r) => !r.dead);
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
    SG = {
      sph: new T.SphereGeometry(0.5, 10, 8),
      cyl: new T.CylinderGeometry(0.5, 0.5, 1, 14),
      lid: new T.CylinderGeometry(0.58, 0.58, 0.07, 16),
      mats: {},
    };
  }
  return SG;
}
function sm(K, color) {
  const S = sg(K);
  if (!S.mats[color]) S.mats[color] = new K.THREE.MeshLambertMaterial({ color });
  return S.mats[color];
}
const bones = (g) => ({ ua: g && g.getObjectByName('UpperArmR'), la: g && g.getObjectByName('LowerArmR'), h: g && g.getObjectByName('HandR'), hd: g && g.getObjectByName('Head') });

// Big fat funny sewer rat — rounded spheres/ellipsoids ONLY (no boxes): body, snout,
// ears, tail, buck teeth. ~16 tiny meshes on shared geometry, cheap on a weak machine.
function makeRat(K) {
  const T = K.THREE, g = new T.Group();
  const m = (c) => new T.Mesh(sg(K).sph, sm(K, c));
  const body = m(0x5b4a3b); body.scale.set(0.52, 0.44, 0.6); body.position.y = 0.28; g.add(body);
  const head = m(0x6b5847); head.scale.set(0.32, 0.3, 0.34); head.position.set(0, 0.38, 0.34); g.add(head);
  const snout = m(0x8a7560); snout.scale.set(0.14, 0.12, 0.18); snout.position.set(0, 0.32, 0.5); g.add(snout);
  const nose = m(0xd8688a); nose.scale.setScalar(0.05); nose.position.set(0, 0.32, 0.6); g.add(nose);
  for (const s of [-1, 1]) {
    const ear = m(0xc98f86); ear.scale.set(0.17, 0.17, 0.06); ear.position.set(s * 0.15, 0.56, 0.26); g.add(ear);
    const eye = m(0x111111); eye.scale.setScalar(0.05); eye.position.set(s * 0.1, 0.44, 0.46); g.add(eye);
    const tooth = m(0xf5f2e6); tooth.scale.set(0.05, 0.07, 0.05); tooth.position.set(s * 0.035, 0.24, 0.55); g.add(tooth);
    const foot = m(0xc9a0a0); foot.scale.set(0.1, 0.06, 0.13); foot.position.set(s * 0.17, 0.05, 0.12); g.add(foot);
  }
  for (let i = 0; i < 3; i++) { const tl = m(0xc9a0a0); tl.scale.setScalar(0.08 - i * 0.02); tl.position.set(0, 0.2 - i * 0.05, -0.34 - i * 0.15); g.add(tl); }
  g.userData = { body };
  return g;
}

// ---------------------------------------------------------------- scene
// Lanes in (u, c) units around Minh: camera looks from +c, screen right is +u,
// so up = -c, down = +c, left = -u, right = +u. laneOpen slides a lid aside.
const R = 2.35, BIG = 2.3;                 // cross size; how fat the rats are
const LPOS = [[0, -R], [0, R], [-R, 0], [R, 0]];
const LANE_OPEN = [[1.3, -0.2], [-1.3, 0.2], [-1.35, 0], [1.35, 0]];

export function init(st, def, spot, K) {
  st.mine = []; st.drops = []; st.G = newGame(); st.time = 0; st.bounce = 0; st.swing = 0; st.swingLane = 0; st.missT = 0;
  st.vis = {}; st.shake = [0, 0, 0, 0];
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  // the yard stands on open ground by the lake: no house wall, no parked bikes in the way
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  const lake = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 };
  const p0 = { x: lake.x + Math.cos(0.25) * 318, z: lake.z + Math.sin(0.25) * 318 };
  let y = 0; try { y = K.ctx.city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  const cx = Math.cos(0.25), cz = Math.sin(0.25);
  st.f = { x: p0.x, y, z: p0.z, cx, cz, ux: cz, uz: -cx };
  const at = (u, c) => ({ x: p0.x + st.f.ux * u + cx * c, z: p0.z + st.f.uz * u + cz * c });
  const add = (g, u, c, ry, h) => { const p = at(u, c); g.position.set(p.x, y + (h || 0), p.z); g.rotation.order = 'YXZ'; g.rotation.y = ry || 0; K.ctx.scene.add(g); st.mine.push(g); return g; };
  const faceC = (u, c) => { const p = at(u, c); return Math.atan2(p0.x - p.x, p0.z - p.z); };
  // a pale cement yard, so black holes and brown rats stand out at night
  const face = Math.atan2(cx, cz), box = (w, h, d, col, u, c, yy) => add(new T.Mesh(new T.BoxGeometry(w, h, d), sm(K, col)), u, c, face, yy);
  box(15, 0.08, 14, 0xa39a88, 0, 0.5, 0);
  for (let i = -3; i <= 3; i++) { box(0.05, 0.012, 14, 0x857d6e, i * 2.1, 0.5, 0.045); box(15, 0.012, 0.05, 0x857d6e, 0, i * 2 + 0.5, 0.045); }
  box(15, 2.6, 0.25, 0xe0b24a, 0, -6.4, 1.3); box(15.3, 0.16, 0.5, 0x9c3b2a, 0, -6.4, 2.65);        // back wall of the shop
  box(1.5, 2.1, 0.1, 0x2f6b4f, 3.2, -6.24, 1.05); box(1.7, 0.95, 0.1, 0x2f6b4f, -2.4, -6.24, 1.6);  // door and window
  for (const u of [-7.4, 7.4]) box(0.25, 1.1, 13, 0xd2a544, u, 0, 0.55);
  // four manhole lids in a cross: dark hole + metal disk that flips aside when a rat pops
  st.lids = []; st.lanePos = [];
  for (let i = 0; i < 4; i++) {
    const hole = new T.Mesh(sg(K).cyl, sm(K, 0x0d0f13)); hole.scale.set(1.75, 0.04, 1.75); add(hole, LPOS[i][0], LPOS[i][1], 0, 0.06);
    const rim = new T.Mesh(new T.TorusGeometry(0.9, 0.07, 6, 24), sm(K, 0x8d929c)); rim.rotation.x = -Math.PI / 2; add(rim, LPOS[i][0], LPOS[i][1], 0, 0.08); rim.rotation.x = -Math.PI / 2;
    const lid = new T.Group();
    const disk = new T.Mesh(sg(K).lid, sm(K, 0x596070)); disk.position.y = 0.04; disk.scale.set(1.5, 1, 1.5); lid.add(disk);
    const grip = new T.Mesh(sg(K).sph, sm(K, 0x3c414d)); grip.scale.set(0.14, 0.07, 0.14); grip.position.y = 0.1; lid.add(grip);
    add(lid, LPOS[i][0], LPOS[i][1], 0, 0);
    st.lids.push(lid); st.lanePos.push(at(LPOS[i][0], LPOS[i][1]));
  }
  st.laneHome = st.lanePos.map((p) => ({ x: p.x, z: p.z }));
  // centre-ish table with the plate of 10 chả, Cô Hạnh watching over it
  const table = new T.Group();
  const top = new T.Mesh(sg(K).cyl, sm(K, 0x2f7fd0)); top.scale.set(1.15, 0.06, 1.15); top.position.y = 0.72; table.add(top);
  const leg = new T.Mesh(sg(K).cyl, sm(K, 0x2566a8)); leg.scale.set(0.14, 0.7, 0.14); leg.position.y = 0.35; table.add(leg);
  const plate = new T.Mesh(sg(K).cyl, sm(K, 0xf2efe4)); plate.scale.set(0.78, 0.05, 0.78); plate.position.y = 0.78; table.add(plate);
  st.cha = [];
  for (let i = 0; i < CHA0; i++) {
    const c = new T.Mesh(sg(K).sph, sm(K, 0x8a4a26)); c.scale.set(0.21, 0.1, 0.21);
    c.position.set(-0.24 + (i % 5) * 0.12, 0.85, i < 5 ? -0.1 : 0.1); table.add(c); st.cha.push(c);
  }
  table.scale.setScalar(1.35);
  st.tablePos = at(-R - 2.2, -1.5);
  add(table, -R - 2.2, -1.5, st.ry);
  st.hanh = add((K.realPerson && K.realPerson(0xd8483c, 'Cô Hạnh')) || new T.Group(), -R - 1.0, -2.6, faceC(-R - 1.0, -2.6));
  // the yellow cat: asleep nearby, belly heaving, never wakes up all game
  const cat = new T.Group();
  const cbody = new T.Mesh(sg(K).sph, sm(K, 0xd8a53c)); cbody.scale.set(0.42, 0.3, 0.62); cbody.position.y = 0.17; cat.add(cbody);
  const chead = new T.Mesh(sg(K).sph, sm(K, 0xd8a53c)); chead.scale.setScalar(0.24); chead.position.set(0, 0.22, 0.34); cat.add(chead);
  for (const sgn of [-1, 1]) { const ear = new T.Mesh(sg(K).sph, sm(K, 0xb8862c)); ear.scale.set(0.09, 0.1, 0.05); ear.position.set(sgn * 0.09, 0.36, 0.3); cat.add(ear); }
  for (let i = 0; i < 3; i++) { const tl = new T.Mesh(sg(K).sph, sm(K, 0xc29234)); tl.scale.setScalar(0.09 - i * 0.02); tl.position.set(0.12 + i * 0.1, 0.08, -0.32 - i * 0.13); cat.add(tl); }
  st.catBody = cbody;
  cat.scale.setScalar(1.7); add(cat, R + 0.9, -R - 0.2, faceC(R + 0.9, -R - 0.2) + 0.7);
  // charcoal stove with glowing coals + a rising smoke puff loop
  const stove = new T.Group();
  const bowl = new T.Mesh(sg(K).cyl, sm(K, 0x3a3d42)); bowl.scale.set(0.95, 0.55, 0.95); bowl.position.y = 0.28; stove.add(bowl);
  for (let i = 0; i < 4; i++) { const co = new T.Mesh(sg(K).sph, sm(K, i % 2 ? 0xff6a2a : 0xd8481c)); co.scale.setScalar(0.17); co.position.set(Math.cos(i * 1.9) * 0.22, 0.55, Math.sin(i * 1.9) * 0.22); stove.add(co); }
  const pot = new T.Mesh(sg(K).cyl, sm(K, 0x9aa2ad)); pot.scale.set(0.62, 0.24, 0.62); pot.position.y = 0.68; stove.add(pot);
  const stoveG = add(stove, R + 2.7, -R + 0.4, 0);
  st.smoke = [];
  const smokeMat = new T.MeshLambertMaterial({ color: 0x9aa0a8, transparent: true, opacity: 0.38 });
  for (let i = 0; i < 5; i++) {
    const m = new T.Mesh(sg(K).sph, smokeMat); m.userData.o = i / 5;
    m.position.set(stoveG.position.x, y + 0.9, stoveG.position.z);
    K.ctx.scene.add(m); st.mine.push(m); st.smoke.push(m);
  }
  // plastic tables + stools; three real customers sit eating, feet pulled up on the stools
  st.guests = [];
  const stool = (g, x, rz) => {
    const ch = new T.Group();
    const seat = new T.Mesh(sg(K).cyl, sm(K, 0x7a4fb8)); seat.scale.set(0.42, 0.07, 0.42); seat.position.y = 0.44; ch.add(seat);
    for (const lx of [-0.14, 0.14]) for (const lz of [-0.14, 0.14]) { const lg = new T.Mesh(sg(K).cyl, sm(K, 0x5d3d92)); lg.scale.set(0.05, 0.44, 0.05); lg.position.set(lx, 0.22, lz); ch.add(lg); }
    const bk = new T.Mesh(sg(K).cyl, sm(K, 0x7a4fb8)); bk.scale.set(0.42, 0.55, 0.07); bk.position.set(0, 0.75, -0.2); ch.add(bk);
    ch.position.set(x, 0, 0); ch.rotation.y = rz; g.add(ch);
    return ch;
  };
  const guest = (u, c, ry, col, who, side) => {
    const g = new T.Group();
    const tp = new T.Mesh(sg(K).cyl, sm(K, 0x3f86c8)); tp.scale.set(0.95, 0.06, 0.95); tp.position.y = 0.68; g.add(tp);
    const lg = new T.Mesh(sg(K).cyl, sm(K, 0x2c628f)); lg.scale.set(0.1, 0.66, 0.1); lg.position.y = 0.34; g.add(lg);
    const bowl = new T.Mesh(sg(K).cyl, sm(K, 0xf2efe4)); bowl.scale.set(0.22, 0.09, 0.22); bowl.position.set(0, 0.75, 0.18); g.add(bowl);
    stool(g, side * 0.95, side > 0 ? -Math.PI / 2 : Math.PI / 2);
    const p = (K.realPerson && K.realPerson(col, who)) || new T.Group();
    add(g, u, c, ry);
    add(p, u * 0.86, c - 0.9, faceC(u * 0.86, c - 0.9)); st.guests.push(p);
  };
  guest(-R - 2.9, R + 0.2, 0.4, 0x4fa36b, '', 1);
  guest(R + 2.9, R + 0.2, -0.5, 0x8a6fd1, '', -1);
  guest(-0.6, -R - 2.6, 0.1, 0xd8843c, '', 1);
  const lamp = new T.PointLight(0xffe6bd, 26, 22, 1.3); add(lamp, 0, 1.0, 0, 5.2);
  // the dép tổ ong: a flat green ellipsoid, follows Minh's right hand
  const dep = new T.Mesh(sg(K).sph, sm(K, 0x2e8b57)); dep.scale.set(0.36, 0.1, 0.62);
  K.ctx.scene.add(dep); st.mine.push(dep); st.dep = dep;
  // fixed camera: the cross of lids fills the middle of the screen
  st.ry = Math.atan2(cx, cz);                 // Minh faces the camera
  st.stand = { x: p0.x, z: p0.z };
  const cam = at(0, 6.1), look = at(0, 0.45);
  st.camY = y + 6.4;
  st.cam = { p: [cam.x, st.camY, cam.z], l: [look.x, y + 0.4, look.z], dapchuot: true };
  K.ctx.freeCam = st.cam;
  K.setBeacon([]);
  st.off = keys(st, K);
  place(st, K);
}
function place(st, K) {
  const s = K.ctx.player && K.ctx.player.state; if (!s || !st.stand) return;
  if (Math.hypot(s.x - st.stand.x, s.z - st.stand.z) > 0.02 || Math.abs(s.vx || 0) + Math.abs(s.vz || 0) > 0.05 || s.heading !== st.ry) { try { K.ctx.player.teleport(st.stand.x, st.stand.z, st.ry); } catch (e) { /* headless */ } }
}

// ---------------------------------------------------------------- keys
// Only the four arrows are swallowed. The score is on the mission board.
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const kd = (e) => {
    const i = LANE_KEY.indexOf(e.code);
    if (st.over || (K.ctx.state && K.ctx.state.paused) || i < 0) return;
    e.preventDefault(); e.stopPropagation();
    if (!e.repeat) press(st.G, i);
  };
  window.addEventListener('keydown', kd, true);
  return () => window.removeEventListener('keydown', kd, true);
}

// ---------------------------------------------------------------- events & fx
function stars(st, K, lane) {   // "nổ đom đóm": little yellow sparks burst off the squashed rat
  const T = K.THREE, p = st.lanePos[lane], f = st.f;
  for (let i = 0; i < 6; i++) {
    const m = new T.Mesh(sg(K).sph, sm(K, 0xffe14a)); m.scale.setScalar(0.06);
    m.position.set(p.x, f.y + 0.5, p.z);
    const a = Math.random() * 6.28, v = 1.5 + Math.random() * 2;
    m.userData.v = [Math.cos(a) * v, 2 + Math.random() * 2, Math.sin(a) * v]; m.userData.t = 0.7;
    K.ctx.scene.add(m); st.drops.push(m);
  }
}
// a word that pops up over the spot and floats away
function word(st, K, text, p, h) {
  const m = K.tag && K.tag(text); if (!m) return;
  m.position.set(p.x, st.f.y + h, p.z); m.scale.multiplyScalar(1.5);
  m.userData.v = [0, 3.2, 0]; m.userData.t = 0.6;
  K.ctx.scene.add(m); st.drops.push(m);
}
function onEv(e, st, K) {
  if (Array.isArray(e)) {
    if (e[0] === 'bop') {
      word(st, K, 'BỐP', st.lanePos[e[1]], 1.3);
      stars(st, K, e[1]); st.shake[e[1]] = 0.35; st.bounce = 0.22;
      st.swing = 0.26; st.swingLane = e[1];
      snd(K, 220, 60, 0.14, 0.3, 'square'); snd(K, 900, 1400, 0.1, 0.08, 'triangle');
    } else if (e[0] === 'soan') snd(K, 1200, 700, 0.12, 0.05, 'sawtooth');
    return;
  }
  if (e === 'hut') { word(st, K, 'Hụt', st.stand, 2.1); st.missT = 0.25; snd(K, 500, 180, 0.15, 0.1, 'sine'); }
  else if (e === 'gam') { word(st, K, 'Mất chả', st.tablePos, 1.9); snd(K, 300, 120, 0.25, 0.15, 'sawtooth'); }
  else if (e === 'win' || e === 'lose') { st.over = true; if (st.off) st.off(); st.off = () => {}; if (e === 'win') K.succeed(); else K.fail(); }
}

// ---------------------------------------------------------------- animation
const V = {};
function pose(st, K, h) {
  const T = K.THREE, G = st.G, f = st.f;
  if (!V.a) V.a = new T.Vector3();
  // rats: one visual group per rule id, created lazily, removed when the rule drops it
  const seen = {};
  for (const r of G.rats) {
    seen[r.id] = 1;
    let g = st.vis[r.id];
    if (!g) { g = makeRat(K); K.ctx.scene.add(g); st.vis[r.id] = g; }
    const lp = st.lanePos[r.lane];
    if (r.state === 'up') {
      const k = clamp01(r.t / 0.16);
      g.position.set(lp.x, f.y - 1.7 + 1.55 * k + Math.sin(st.time * 7 + r.id) * 0.02, lp.z);
      g.rotation.set(-0.5, st.ry, 0, 'YXZ');   // looks up at the player
      g.scale.setScalar(BIG);   // fat on purpose
    } else if (r.state === 'hit') {
      const k = clamp01(r.t / 0.12), sink = r.t > 0.45 ? clamp01((r.t - 0.45) / 0.3) : 0;
      g.position.set(lp.x, f.y + 0.1 - 1.0 * sink, lp.z);
      g.rotation.set(0, Math.atan2(f.x - lp.x, f.z - lp.z), 0);
      g.scale.set(BIG * (1 + 0.35 * k), BIG * Math.max(0.12, 1 - 0.88 * k), BIG * (1 + 0.35 * k));   // flattened
    } else {   // steal: arc to the plate, grab a chả, arc back and dive
      const t = r.t, tp = st.tablePos, out = t < 0.55;
      const k = out ? t / 0.55 : clamp01((t - 0.55) / 0.6);
      const from = out ? lp : tp, to = out ? tp : lp;
      g.position.set(from.x + (to.x - from.x) * k, f.y + 0.35 + 1.15 * Math.sin(Math.PI * k) - 0.9 * clamp01((t - 1.0) / 0.2), from.z + (to.z - from.z) * k);
      g.rotation.set(0, Math.atan2(to.x - from.x, to.z - from.z), out ? -0.3 : 0.3);
    }
  }
  for (const id in st.vis) if (!seen[id]) { const g = st.vis[id]; if (g.parent) g.parent.remove(g); delete st.vis[id]; }
  // lids: slide aside + tilt while a rat is out; shake right after a BỐP
  const out = [false, false, false, false];
  for (const r of G.rats) out[r.lane] = true;
  for (let i = 0; i < 4; i++) {
    const lid = st.lids[i]; if (!lid) continue;
    const home = st.laneHome[i], op = LANE_OPEN[i];
    const tx = home.x + (st.f.ux * op[0] + st.f.cx * op[1]) * 0.9, tz = home.z + (st.f.uz * op[0] + st.f.cz * op[1]) * 0.9;
    if (st.shake[i] > 0) { st.shake[i] -= h; lid.position.x += (Math.random() - 0.5) * 0.07; lid.position.z += (Math.random() - 0.5) * 0.07; }
    else { lid.position.x += (tx - lid.position.x) * Math.min(1, 10 * h); lid.position.z += (tz - lid.position.z) * Math.min(1, 10 * h); }
    lid.rotation.x += ((out[i] ? 0.55 : 0) - lid.rotation.x) * Math.min(1, 8 * h);
    lid.position.y = f.y + (out[i] ? 0.1 : 0) + (st.shake[i] > 0 ? Math.random() * 0.05 : 0);
  }
  // the cat keeps sleeping: belly heaves, never wakes
  if (st.catBody) st.catBody.scale.y = 0.3 * (1 + 0.09 * Math.sin(st.time * 2.1));
  for (const m of st.smoke) {
    const k = (st.time * 0.22 + m.userData.o) % 1;
    m.position.y = f.y + 0.9 + k * 2.4;
    m.scale.setScalar(0.2 + k * 0.55);
  }
  // plate loses one chả per steal
  for (let i = 0; i < st.cha.length; i++) st.cha[i].visible = i < G.cha;
  // the dép tổ ong swings down on the lid; a miss just bounces it
  const pg = K.ctx.player && K.ctx.player.group;
  const B = pg ? (st.pb || (st.pb = bones(pg))) : null;
  if (B && B.h) {
    B.h.updateWorldMatrix(true, false); B.h.getWorldPosition(V.a);
    if (st.swing > 0) {
      st.swing -= h;
      const k = 1 - clamp01(st.swing / 0.26), lp = st.lanePos[st.swingLane];
      st.dep.position.set(V.a.x + (lp.x - V.a.x) * Math.min(1, k * 1.5), V.a.y + (f.y + 0.45 - V.a.y) * Math.sin(Math.PI * Math.min(1, k * 1.2)), V.a.z + (lp.z - V.a.z) * Math.min(1, k * 1.5));
      st.dep.rotation.x = -1.1 * Math.sin(Math.PI * k);
      if (B.ua) B.ua.rotation.x = -1.9 + 1.4 * k;
    } else if (st.missT > 0) {
      st.missT -= h;
      st.dep.position.set(V.a.x, V.a.y + 0.05 + Math.sin((0.25 - st.missT) / 0.25 * Math.PI) * 0.18, V.a.z);
      st.dep.rotation.x = 0;
    } else {
      st.dep.position.set(V.a.x, V.a.y - 0.02, V.a.z);
      st.dep.rotation.set(0, 0, 0);
      if (B.ua) B.ua.rotation.x += (0 - B.ua.rotation.x) * Math.min(1, 6 * h);
    }
  }
  // the guests jump with every BỐP
  for (let i = 0; i < st.guests.length; i++) st.guests[i].position.y = f.y + 0.04 + (st.bounce > 0 ? Math.abs(Math.sin(st.time * 16 + i)) * 0.18 : 0);
  // camera bounce on every BỐP, then still again
  st.cam.p[1] = st.camY + st.bounce;
  st.bounce = Math.max(0, st.bounce - h * 0.9);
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
  step(G, h);
  for (const e of G.ev.splice(0)) { onEv(e, st, K); if (st.over) return; }
  place(st, K); pose(st, K, h);
}
export function hud(st, def, en) {
  const G = st.G || { hits: 0, cha: CHA0 };
  return {
    prog: en ? 'Rats whacked ' + G.hits + '/' + WIN + ' · rolls left ' + G.cha : 'Chuột ' + G.hits + '/' + WIN + ' · Chả còn ' + G.cha,
    bar: G.hits / WIN,
  };
}
export function end(st, def, K) {
  st.over = true; if (st.off) st.off(); st.off = () => {};
  if (K.ctx.freeCam && K.ctx.freeCam.dapchuot) K.ctx.freeCam = null;
  for (const id in st.vis || {}) { const g = st.vis[id]; if (g.parent) g.parent.remove(g); }
  st.vis = {};
  for (const m of [...(st.mine || []), ...(st.drops || [])]) if (m.parent) m.parent.remove(m);
  const ps = K.ctx.player && K.ctx.player.state;      // home to the shop, unless he has fainted or gone already
  if (st.back && ps && !ps.dead && st.stand && Math.hypot(ps.x - st.stand.x, ps.z - st.stand.z) < 3) { try { K.ctx.player.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  st.mine = []; st.drops = []; st.smoke = []; st.cha = []; st.guests = []; st.lids = [];
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troDapchuot = { init, tick, hud, key: () => false, end };