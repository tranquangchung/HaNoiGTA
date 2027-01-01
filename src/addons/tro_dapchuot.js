// tro_dapchuot.js — ch5m24 "Đập chuột": whack-a-mole in the bun cha kitchen yard.
// Rats pop out of four manhole lids in a cross around Minh; press the arrow key toward
// a lid to swing the dép tổ ong down on it. 30 whacks = win; 10 chả stolen = lose.
// One rule only, no extra keys. Rules are pure (node-testable); the scene contract
// follows tro_dzo.js (own camera, DOM board, end() restores everything).
// set pieces for the yard live in hinh_dapchuot.js so the rules below stay untouched
import * as HD from './hinh_dapchuot.js';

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
// placed people: evaluate the idle pose once here — cast.tick never runs inside this mission
const stand0 = (g) => { const c0 = g && g.children && g.children[0]; const ch = c0 && c0.userData && c0.userData.char; if (ch && ch.update) { ch.setPose('stand', 0); for (let i = 0; i < 3; i++) ch.update(1 / 60); } };

// ---------------------------------------------------------------- scene
// Lanes in (u, c) units around Minh: camera looks from +c straight down the axis
// (no yaw), screen up = -c, so the ↑ key always points at the screen-up lid.
const R = 2.35, BIG = 2.0;                 // cross size; how fat the rats are
const LPOS = [[0, -R - 0.7], [0, R], [-R, 0], [R, 0]];   // the up lid sits a bit farther so Minh's head never hides its action

export function init(st, def, spot, K) {
  st.mine = []; st.drops = []; st.G = newGame(); st.time = 0; st.bounce = 0; st.swing = 0; st.swingLane = 0; st.missT = 0;
  st.vis = {}; st.shake = [0, 0, 0, 0]; st.chaShown = -1;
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
  // warm night bun cha yard: worn concrete, old lime walls, the sign, kho props.
  // Every prop the catalog has comes from assets/muon/kho via HD.khoLoad (async):
  // st.kneed counts the requests, st.kdone the landings, so tests can verify both.
  const face = Math.atan2(cx, cz);
  st.kneed = 0; st.kdone = 0;
  const khoAt = (name, u, c, s, ry, h, cb2) => {
    st.kneed++;
    const p = at(u, c);
    HD.khoLoad(K.ctx, name, (root) => {
      st.kdone++;
      let obj = HD.khoBake(root, 0);            // one draw when the atlas allows it
      if (obj) obj.userData.atlasMat = 1; else obj = root;
      obj.userData.kho = 1;
      HD.khoPlace(obj, T, s || 1, p.x, y + (h || 0), p.z);
      obj.rotation.y = ry || 0;
      K.ctx.scene.add(obj); st.mine.push(obj);
      if (cb2) cb2(obj);
    });
  };
  const box = (w, h2, d, col, u, c, yy) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h2, d), sm(K, col)), p = at(u, c);
    m.position.set(p.x, y + yy, p.z); m.rotation.y = face; K.ctx.scene.add(m); st.mine.push(m); return m;
  };
  add(HD.ground(K, 18, 16), 0, 0.5, face, 0.02);
  add(HD.wallRun(K, 18, 2.9, 0.3), 0, -6.6, face);                       // back wall of the shop
  add(HD.wallRun(K, 16, 2.2, 0.3), -8.8, 0.8, face + Math.PI / 2);       // side walls fill the frame
  add(HD.wallRun(K, 16, 2.2, 0.3), 8.8, 0.8, face + Math.PI / 2);
  add(HD.signBoard(K, 4.9), 0.2, -6.4, face, 1.45);
  box(1.6, 2.1, 0.12, 0x2f6b4f, -3.6, -6.4, 1.05);                       // door and window
  box(1.7, 0.95, 0.12, 0x2f6b4f, 4.4, -6.4, 1.6);
  // real street behind the wall so the frame never shows empty sky
  khoAt('day_pho', 0, -10.6, 1, face + Math.PI, 0);
  // four patterned cast-iron lids in a cross; they rattle and crack open before a rat pops.
  // A kho prop stands between each lid and the camera so rats pop from BEHIND objects.
  st.holes = []; st.lanePos = [];
  for (let i = 0; i < 4; i++) {
    const mh = HD.manhole(K);
    add(mh, LPOS[i][0], LPOS[i][1], face, 0);
    st.holes.push(mh); st.lanePos.push(at(LPOS[i][0], LPOS[i][1]));
  }
  khoAt('thung_go', 0.2, -2.2, 1, face + 0.25, 0);                       // lane ↑: crate + bowls
  add(HD.bowls(K, 6), 0.2, -2.2, 0, 1.12);
  khoAt('thung_xop_ho', 1.2, -2.55, 1, face - 0.4, 0);                   // lane ↑: styrofoam box
  khoAt('chum_cu', 0.35, 3.05, 1, face + 0.15, 0);                       // lane ↓: old clay jars
  khoAt('binh_ga', -2.7, 0.8, 1, face, 0);                               // lane ←: gas bottles
  // lane →: stack of plastic chairs; the fat cat sleeps on the ground beside it
  khoAt('ghe_chong', 2.7, 0.8, 1, face + 0.6, 0);
  const cat = HD.catOnChairs(K);
  cat.scale.setScalar(1.15);
  const catP = at(2.0, 1.7);
  cat.position.set(catP.x, y, catP.z); cat.rotation.y = face + 2.4;
  K.ctx.scene.add(cat); st.mine.push(cat);
  st.cat = cat.userData;
  st.catPos = at(2.0, 1.7);
  // bun cha corner: glowing charcoal stove + sizzling grill, fan, basket
  const stv = HD.stove(K); st.stoveG = stv.userData;
  const stvP = add(stv, 5.6, -1.2, face + 0.35);
  st.smoke = [];
  const smokeMat = new T.MeshLambertMaterial({ color: 0x8d939b, transparent: true, opacity: 0.38 });
  for (let i = 0; i < 5; i++) {
    const m = new T.Mesh(sg(K).sph, smokeMat); m.userData.o = i / 5;
    m.position.set(stvP.position.x, y + 1.0, stvP.position.z);
    K.ctx.scene.add(m); st.mine.push(m); st.smoke.push(m);
  }
  add(HD.fan(K), -5.4, -5.6, face + 0.3);
  add(HD.basket(K), 6.6, -0.3, 0);
  // plastic table (kho) with the plate of 10 chả on top (instanced, one hides per
  // steal) + the thớt; Cô Hạnh stands by it
  khoAt('ban_ghe_nhua', 4.7, 2.2, 1, face - 0.15, 0);
  const cp = HD.chaInst(K);
  const tb = new T.Group(), tp = at(4.7, 2.2);
  tb.position.set(tp.x, y + 0.78, tp.z); tb.rotation.y = face - 0.15;
  tb.add(cp.inst);
  const bd = HD.board(K); bd.position.set(0.38, 0.03, 0.32); bd.rotation.y = 0.4; tb.add(bd);
  K.ctx.scene.add(tb); st.mine.push(tb);
  st.tableG = { chaInst: cp.inst, chaPos: cp.pos };
  st.tablePos = tp;
  st.hanh = add((K.realPerson && K.realPerson(0xd8483c, 'Cô Hạnh')) || new T.Group(), 3.2, 1.1, faceC(3.2, 1.1));
  st.hanhB = bones(st.hanh); stand0(st.hanh);
  // three customers standing around the yard, cheering every BỐP
  st.guests = [];
  const guest = (u, c, col) => { const p = (K.realPerson && K.realPerson(col, '')) || new T.Group(); add(p, u, c, faceC(u, c)); stand0(p); st.guests.push(p); };
  guest(-4.2, -4.4, 0x4fa36b);
  guest(4.6, -2.6, 0x8a6fd1);
  guest(3.4, -3.6, 0xd8843c);
  // the dép tổ ong: green honeycomb sole, follows Minh's right hand
  st.dep = HD.depOng(K);
  K.ctx.scene.add(st.dep); st.mine.push(st.dep);
  // camera close and square to the cross: screen up is exactly the ↑ lane
  st.ry = face;                                // Minh faces the camera
  st.stand = { x: p0.x, z: p0.z };
  const cam = at(0, 5.2), look = at(0, 0.2);
  st.camY = y + 5.2;
  st.cam = { p: [cam.x, st.camY, cam.z], l: [look.x, y + 0.25, look.z], dapchuot: true };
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
function burst(st, K, lane, col, n, up) {   // sparks or dust puffs bursting off the lid
  const T = K.THREE, p = st.lanePos[lane], f = st.f;
  for (let i = 0; i < n; i++) {
    const m = new T.Mesh(sg(K).sph, sm(K, col)); m.scale.setScalar(0.06);
    m.position.set(p.x, f.y + 0.4, p.z);
    const a = Math.random() * 6.28, v = (up || 1.5) + Math.random() * 2;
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
      const T = K.THREE, lp = st.lanePos[e[1]];
      word(st, K, 'BỐP', lp, 1.5);
      burst(st, K, e[1], 0xffe14a, 6);          // fireflies
      burst(st, K, e[1], 0xcfc6b2, 4, 0.8);     // dust puff off the lid
      const ch = new T.Mesh(sg(K).sph, sm(K, 0x9a5a2a));   // the stolen-back chả flies off
      ch.scale.set(0.16, 0.08, 0.2); ch.position.set(lp.x, st.f.y + 0.6, lp.z);
      ch.userData = { v: [(Math.random() - 0.5) * 2, 2.4, (Math.random() - 0.5) * 2], t: 0.9 };
      K.ctx.scene.add(ch); st.drops.push(ch);
      st.shake[e[1]] = 0.35; st.bounce = 0.22;
      st.swing = 0.26; st.swingLane = e[1];
      snd(K, 220, 60, 0.14, 0.3, 'square'); snd(K, 900, 1400, 0.1, 0.08, 'triangle');
    } else if (e[0] === 'soan') {
      word(st, K, 'hí hí', st.lanePos[e[1]], 1.7);   // the thief giggles as it runs off
      snd(K, 1200, 700, 0.12, 0.05, 'sawtooth');
    }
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
  // telegraph: 0.3s before a rat shows, its lid rattles, cracks open and two red eyes peek
  const peek = [0, 0, 0, 0], up = [0, 0, 0, 0];
  for (const r of G.rats) if (r.state === 'up') { if (r.t < 0.3) peek[r.lane] = 1; else up[r.lane] = 1; }
  // rats: one visual group per rule id, created lazily, removed when the rule drops it
  const seen = {};
  for (const r of G.rats) {
    seen[r.id] = 1;
    let g = st.vis[r.id];
    if (!g) { g = HD.makeRat(K, r.id % 3); K.ctx.scene.add(g); st.vis[r.id] = g; }
    const lp = st.lanePos[r.lane], u = g.userData;
    if (r.state === 'up') {
      const k = clamp01((r.t - 0.3) / 0.16);
      g.visible = k > 0;   // still hiding while the lid cracks
      g.position.set(lp.x, f.y - 1.75 + 1.6 * k + Math.sin(st.time * 7 + r.id) * 0.02, lp.z);
      g.rotation.set(-0.5, st.ry, 0, 'YXZ');   // looks up at the player
      g.scale.setScalar(BIG);   // fat on purpose
      u.tail.rotation.y = Math.sin(st.time * 9 + r.id) * 0.5;   // long tail wags
      u.eyes[0].rotation.z = 0; u.eyes[1].rotation.z = 0;
    } else if (r.state === 'hit') {
      const k = clamp01(r.t / 0.12), sink = r.t > 0.45 ? clamp01((r.t - 0.45) / 0.3) : 0;
      g.visible = true;
      g.position.set(lp.x, f.y + 0.08 - 1.0 * sink, lp.z);
      g.rotation.set(0, Math.atan2(f.x - lp.x, f.z - lp.z), 0);
      g.scale.set(BIG * (1 + 0.4 * k), BIG * Math.max(0.1, 1 - 0.9 * k), BIG * (1 + 0.4 * k));   // flattened like a pancake
      u.eyes[0].rotation.z += 16 * h; u.eyes[1].rotation.z -= 16 * h;   // eyes spin
      u.cha.visible = false;   // dropped its piece of cha (a drop mesh flies off in onEv)
    } else {   // steal: sprint to the plate, grab a chả, sprint back and dive
      const t = r.t, tp = st.tablePos, out = t < 0.55;
      const k = out ? t / 0.55 : clamp01((t - 0.55) / 0.6);
      const from = out ? lp : tp, to = out ? tp : lp;
      g.visible = true;
      g.position.set(from.x + (to.x - from.x) * k, f.y + 0.35 + 1.15 * Math.sin(Math.PI * k) - 0.9 * clamp01((t - 1.0) / 0.2), from.z + (to.z - from.z) * k);
      g.rotation.set(0, Math.atan2(to.x - from.x, to.z - from.z), out ? -0.3 : 0.3);
      g.scale.setScalar(BIG);
      u.tail.rotation.y = Math.sin(st.time * 15) * 0.7;   // tail wags hard while fleeing
      u.cha.visible = !out || !!r.took;
    }
  }
  for (const id in st.vis) if (!seen[id]) { const g = st.vis[id]; if (g.parent) g.parent.remove(g); delete st.vis[id]; }
  // lids: crack open + rattle while a rat hides or shows; rattle harder right after a BỐP
  for (let i = 0; i < 4; i++) {
    const mh = st.holes[i]; if (!mh) continue;
    const u = mh.userData, open = !!(up[i] || peek[i]);
    if (st.shake[i] > 0) st.shake[i] -= h;
    const jitter = !!(peek[i] || st.shake[i] > 0);
    u.lid.rotation.x += ((open ? 0.55 : 0) - u.lid.rotation.x) * Math.min(1, 8 * h);
    u.lid.position.x = jitter ? (Math.random() - 0.5) * 0.07 : u.lid.position.x * 0.8;
    u.lid.position.z = jitter ? (Math.random() - 0.5) * 0.07 : u.lid.position.z * 0.8;
    u.lid.position.y = (open ? 0.05 : 0) + (jitter ? Math.random() * 0.04 : 0);
    for (const e of u.eyes) e.visible = !!peek[i];
  }
  // the cat keeps sleeping: belly heaves, nose bubble pumps, never wakes
  if (st.cat) {
    st.cat.body.scale.y = 0.32 * (1 + 0.1 * Math.sin(st.time * 2.1));
    st.cat.bubble.scale.setScalar(0.04 + 0.045 * (1 + Math.sin(st.time * 2.1)));
    st.cat.tails[0].rotation.y = Math.sin(st.time * 1.3) * 0.2;
  }
  for (const m of st.smoke) {
    const k = (st.time * 0.22 + m.userData.o) % 1;
    m.position.y = f.y + 1.0 + k * 2.4;
    m.scale.setScalar(0.2 + k * 0.5);
  }
  // the charcoal stove glows and spits: coals pulse, sparks hop off the grill
  if (st.stoveG) {
    const S = st.stoveG;
    for (let i = 0; i < S.coals.length; i++) S.coals[i].scale.setScalar(0.2 * (1 + 0.18 * Math.sin(st.time * 6 + i * 2)));
    for (let i = 0; i < S.sparks.length; i++) {
      const k = (st.time * 0.9 + i * 0.37) % 1;
      S.sparks[i].position.set(Math.sin(i * 7) * 0.3, 0.78 + k * 0.5, Math.cos(i * 5) * 0.2);
      S.sparks[i].scale.setScalar(0.04 * (1 - k));
    }
  }
  // plate visibly loses one chả per steal (instanced matrices)
  if (st.tableG && st.chaShown !== G.cha) {
    st.chaShown = G.cha;
    const M = V.m || (V.m = new T.Matrix4());
    for (let i = 0; i < 10; i++) {
      const p = st.tableG.chaPos[i];
      if (i < G.cha) M.makeScale(0.17, 0.08, 0.17); else M.makeScale(0.0001, 0.0001, 0.0001);
      M.setPosition(p[0], p[1], p[2]);
      st.tableG.chaInst.setMatrixAt(i, M);
    }
    st.tableG.chaInst.instanceMatrix.needsUpdate = true;
  }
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
      if (B.ua) B.ua.rotation.x = -2.3 + 1.9 * k;   // arm winds up high, then swings down
      if (Math.random() < 0.6) {   // green swing trail ghost
        const gm = new T.Mesh(sg(K).sph, sm(K, 0x2e8b57));
        gm.scale.set(0.34, 0.09, 0.6); gm.position.copy(st.dep.position);
        gm.userData = { v: [0, 0.4, 0], t: 0.15 };
        K.ctx.scene.add(gm); st.drops.push(gm);
      }
    } else if (st.missT > 0) {
      st.missT -= h;
      st.dep.position.set(V.a.x, V.a.y + 0.05 + Math.sin((0.25 - st.missT) / 0.25 * Math.PI) * 0.18, V.a.z);
      st.dep.rotation.x = 0;
    } else {
      st.dep.position.set(V.a.x, V.a.y - 0.02, V.a.z);
      st.dep.rotation.set(0, 0, 0);
      if (B.ua) B.ua.rotation.x += (-0.55 - B.ua.rotation.x) * Math.min(1, 6 * h);   // dép held high, ready
    }
  }
  // the guests jump with every BỐP
  for (let i = 0; i < st.guests.length; i++) st.guests[i].position.y = f.y + 0.04 + (st.bounce > 0 ? Math.abs(Math.sin(st.time * 16 + i)) * 0.18 : 0);
  // Cô Hạnh cheers by the thớt with every BỐP
  if (st.hanhB && st.hanhB.ua) {
    const wu = st.bounce > 0 ? -2.5 + Math.sin(st.time * 18) * 0.4 : 0;
    st.hanhB.ua.rotation.x += (wu - st.hanhB.ua.rotation.x) * Math.min(1, 10 * h);
    if (st.hanhB.la) { const wl = st.bounce > 0 ? -1.8 + Math.cos(st.time * 17) * 0.4 : 0; st.hanhB.la.rotation.x += (wl - st.hanhB.la.rotation.x) * Math.min(1, 10 * h); }
  }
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
  // dispose the kho clones we own (story.js only frees its own propRoot); the shared
  // atlas material and module-cached geometries survive, they live in the muon cache
  for (const m of st.mine || []) if (m.userData && m.userData.kho) m.traverse((o) => {
    if (!o.isMesh || o.userData.keep) return;
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.userData.atlasMat) return;                    // one shared atlas material, never dispose
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const mm of ms) if (mm) mm.dispose();
  });
  for (const m of [...(st.mine || []), ...(st.drops || [])]) if (m.parent) m.parent.remove(m);
  const ps = K.ctx.player && K.ctx.player.state;      // home to the shop, unless he has fainted or gone already
  if (st.back && ps && !ps.dead && st.stand && Math.hypot(ps.x - st.stand.x, ps.z - st.stand.z) < 3) { try { K.ctx.player.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  st.mine = []; st.drops = []; st.smoke = []; st.guests = []; st.holes = [];
  st.stoveG = null; st.tableG = null; st.cat = null; st.hanhB = null; st.chaShown = -1;
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troDapchuot = { init, tick, hud, key: () => false, end };