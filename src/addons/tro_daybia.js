// tro_daybia.js — ch5m21 "Dzô!": the classic beer-stall sliding game.
// Minh minds Béo's draft-beer stall on Ta Hien: four long counters, taps at the
// right end (Minh's side), door at the left. Up/Down hops Minh between counters
// (wraps 4 -> 1); Space pours and slides a glass toward the customers. A customer
// grabs it, shouts DZÔ!, drinks and moonwalks back to the door; the empty glass
// slides back and Minh must stand on that counter to catch it. 40 glasses = win;
// 3 broken glasses, or a customer reaching the taps = lose. Rules are pure
// (node-testable); the scene contract follows tro_dzo.js / tro_dapchuot.js.
// Visuals: stall + glasses rebuilt in hinh_ch5m21.js (kho-model sidewalk beer
// stall); break/splash FX stay in hinh_daybia.js. Rules + dialogue untouched.
import { buildStall, makeGlassSet } from './hinh_ch5m21.js';
import { makeFx } from './hinh_daybia.js';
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
  const face = Math.atan2(cx, cz);
  // night sidewalk beer stall: all visuals come from hinh_ch5m21, built once in
  // stall-local coords under one rotated group (cached — replays never grow it);
  // K is passed so the stall can pull kho models and place real drinking buddies
  st.env = buildStall(T, st.f, K);
  K.ctx.scene.add(st.env.group); st.mine.push(st.env.group);
  // the beer glasses (1.5x the old size, instanced): 14 on the counters,
  // index 14 is Béo's own tasting glass
  st.gs = makeGlassSet(T, 16);
  K.ctx.scene.add(st.gs.group); st.mine.push(st.gs.group);
  // break / splash FX
  st.fx = makeFx(T);
  K.ctx.scene.add(st.fx.group); st.mine.push(st.fx.group);
  // Béo on the red plastic chair in his corner; the empty-glass pile grows on
  // the blue table in front of him with every serve
  st.beo = add((K.realPerson && K.realPerson(0xffb84d, 'Béo')) || new T.Group(), 5.6, -4.95, face);
  st.beoB = bones(st.beo);
  // take Béo out of the ambient cast so its auto-pose cannot fight the sit
  // pose, and drive his mixer from tick() instead
  const cl = K.ctx.storyCast && K.ctx.storyCast.list;
  if (cl) {
    const ei = cl.findIndex((q) => q && q.g === st.beo);
    if (ei >= 0) {
      const ent = cl.splice(ei, 1)[0];
      st.beoChar = ent.char;
      try { ent.char.setPose('sit', 0); } catch (e) { /* headless */ }
    }
  }
  // red blush glow that fades in over Béo's face as the night goes on
  // (small, on the face — the old 0.34 sphere swallowed his whole head)
  st.blush = new T.Mesh(sg(K).sph, new T.MeshBasicMaterial({ color: 0xd23b2f, transparent: true, opacity: 0, depthWrite: false }));
  st.blush.scale.setScalar(0.16);
  K.ctx.scene.add(st.blush); st.mine.push(st.blush);
  // per-customer blush: faces redden as the night goes on (one instanced mesh,
  // scaled per kid by how much they have drunk)
  st.kblush = new T.InstancedMesh(sg(K).sph, new T.MeshBasicMaterial({ color: 0xd23b2f, transparent: true, opacity: 0.4, depthWrite: false }), 12);
  st.kblush.frustumCulled = false;
  K.ctx.scene.add(st.kblush); st.mine.push(st.kblush);
  st.pile = [];
  const pileG = new T.Group(); add(pileG, 5.6, -4.15, 0);
  // clear wall + warm emissive: the flat lambert cyl read as grey rods at night
  const pileM = new T.MeshPhongMaterial({ color: 0xf4fbf2, transparent: true, opacity: 0.5, shininess: 95, specular: 0xffffff, emissive: 0x33291a });
  const PXY = [[-0.24, -0.1], [-0.08, 0.12], [0.08, -0.1], [0.24, 0.12]];
  for (let i = 0; i < 16; i++) {
    const m = new T.Mesh(sg(K).cyl, pileM); m.scale.set(0.14, 0.16, 0.14);
    m.position.set(PXY[i % 4][0], 0.725 + ((i / 4) | 0) * 0.11, PXY[i % 4][1]);
    m.visible = false; pileG.add(m); st.pile.push(m);
  }
  // the customer pool: twelve real people, one shirt style each, reused as the
  // rules spawn and retire them. 1.5x scale so they read from the waist up in
  // the walkway gap between the narrow counter tops.
  st.pool = SHIRTS.map((col) => {
    const g = (K.realPerson && K.realPerson(col, '')) || new T.Group();
    g.name = 'poolG'; g.visible = false; g.scale.setScalar(1.5); K.ctx.scene.add(g); st.mine.push(g);
    return { g, b: bones(g) };
  });
  // take the customers out of the ambient cast: its speed-driven clip picks
  // 'jog' above 2.2 m/s and the retreating customers (RETV 3.2) moonwalked in a
  // forward-leaning jog = "falling over". tick() drives their mixers ourselves
  // with an upright walk clip at a capped rate.
  const cl2 = K.ctx.storyCast && K.ctx.storyCast.list;
  if (cl2) for (const pg of st.pool) {
    const ei = cl2.findIndex((q) => q && q.g === pg.g);
    if (ei >= 0) pg.char = cl2.splice(ei, 1)[0].char;
  }
  // stray-pedestrian sweep state; the orphan red-shirt mesh under the Scene is
  // hidden for the whole mission and given back in end()
  st.sw = { rt: 0, hid: new Set(), list: [], red: K.ctx.scene.children.find((o) => o.isMesh && o.material && o.material.color && o.material.color.getHexString() === 'd23b2f') || null };
  if (st.sw.red) st.sw.red.visible = false;
  // Minh stands behind the taps, facing the customers (-u)
  st.ry = Math.atan2(-st.f.ux, -st.f.uz);
  st.standFor = (l) => at(12.1, LANE_C[l] + 0.35);
  st.stand = st.standFor(st.G.lane);
  // lower, pulled-back side view: the four counters, the taps and the whole
  // sidewalk fit the free band between the HUD panels at 1280x760 and 1440x900.
  // A touch lower and closer than round 1 so the 1.5x customers fill more frame
  const cam = at(5.5, 6.5), look = at(5.5, -0.8);
  st.camY = y + 7.9;
  st.cam = { p: [cam.x, st.camY, cam.z], l: [look.x, y + 1.0, look.z], daybia: true };
  K.ctx.freeCam = st.cam;
  // post-mixer bone hook: the ambient cast advances its mixer in the FRAME
  // pass (after the mission tick), so custom arm/head writes must land there
  // too or the clips would overwrite them every frame
  st.hook = { frame: () => framePose(st, K) };
  if (K.ctx.addons) K.ctx.addons.push(st.hook);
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
function onEv(e, st, K) {
  const G = st.G;
  if (Array.isArray(e)) {
    if (e[0] === 'day') {
      st.pushT = 0.35; snd(K, 300, 170, 0.12, 0.08); snd(K, 760, 260, 0.16, 0.05, 'triangle');
      // foam overflows at the spout the moment the pour starts
      const p2 = st.at(11.35, LANE_C[G.lane]); st.fx.burst(p2.x, st.f.y + 2.1, p2.z, 8);
    }
    else if (e[0] === 'nhy') snd(K, 430, 660, 0.06, 0.05, 'square');
    else if (e[0] === 'den') snd(K, 950, 1250, 0.06, 0.03);
    else if (e[0] === 'dzo') {
      const kd = G.kids.find((k) => k.id === e[2]); const p = kd ? st.at(kd.s, LANE_C[kd.lane] + KID_OFF) : st.at(CLEN * 0.5, 0);
      word(st, K, 'DZÔ', p, 2.95); st.fx.burst(p.x, st.f.y + 2.35, p.z, 18);
      snd(K, 900, 1400, 0.07, 0.09, 'triangle'); snd(K, 190, 95, 0.13, 0.12);
    } else if (e[0] === 'tra') snd(K, 380, 240, 0.09, 0.05);
    else if (e[0] === 'vat') {
      const p = st.at(e[2] ? SEND : 0.25, LANE_C[e[1]]);
      word(st, K, 'VỠ', p, 1.7); st.fx.smash(p.x, st.f.y + 1.2, p.z); st.shake = 0.32;
      snd(K, 1500, 320, 0.16, 0.16, 'square'); snd(K, 2400, 900, 0.1, 0.09, 'triangle'); snd(K, 180, 70, 0.22, 0.13);
    } else if (e[0] === 'bat') { st.fx.burst(st.stand.x, st.f.y + 1.7, st.stand.z, 14, [0xffe9a8, 0xf2c24e, 0xfffaf0]); snd(K, 1150, 1650, 0.08, 0.08, 'triangle'); }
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
function v3(T) { if (!V.a) { V.a = new T.Vector3(); V.b = new T.Vector3(); V.m = new T.Matrix4(); V.s = new T.Vector3(); } return V; }
// place a drinking customer's glass at the hand, lerped toward the mouth as
// the tilt ramps in, tipped ~50 deg toward the face (stays clearly upright-ish;
// the old -1.75 rad tipped past horizontal and the foam cap read sideways)
function drink(st, K, B, gi, tilt, level, ry) {
  const { a, b } = v3(K.THREE);
  if (B.h) { B.h.updateWorldMatrix(true, false); B.h.getWorldPosition(a); } else a.set(0, -999, 0);
  if (B.hd) { B.hd.getWorldPosition(b); b.x += Math.sin(ry) * 0.2; b.z += Math.cos(ry) * 0.2; b.y += 0.02; a.lerp(b, tilt * 0.5); }
  a.y += 0.06;
  // 0.78x glass in the hand: the full 1.5x column stood over the customer's head
  st.gs.place(gi, a.x, a.y, a.z, -0.85 * tilt, ry, 0, level, level > 0.05 ? 1.1 : 0.4, false, 0, 0.78);
}
function pose(st, K, h) {
  const G = st.G, f = st.f;
  const ryW = Math.atan2(f.ux, f.uz), ryC = Math.atan2(-f.cx, -f.cz);
  // customers: pool members follow the rule list in order. Their walk cycle is
  // the ambient cast's own speed-driven clip (upright, feet on the ground);
  // framePose() layers the wave/drink arms on top, after the mixer.
  const { m: MK, s: SK } = v3(K.THREE);
  for (let i = 0; i < st.pool.length; i++) {
    const pg = st.pool[i], kid = G.kids[i];
    if (!kid) { pg.g.visible = false; MK.makeScale(0.0001, 0.0001, 0.0001); st.kblush.setMatrixAt(i, MK); continue; }
    pg.g.visible = true;
    const c = LANE_C[kid.lane] + KID_OFF, p = st.at(kid.s, c);
    if (kid.st === 'drink') {
      pg.g.position.set(p.x, f.y, p.z);
      pg.g.rotation.set(0, ryC, 0);
      const gi = G.gl.findIndex((q) => q.kid === kid && q.st === 'held');
      if (gi >= 0) drink(st, K, pg.b, gi, clamp01(kid.t / 0.3), clamp01(1 - kid.t / DRINK), ryC);
    } else {
      // walk in / retreat out: a tiny hop; retreating customers wipe their mouth
      // right after the drink and then let a proud burp ("Ợ") float up
      const hop = kid.st === 'ret' && kid.s < 0.6 ? Math.abs(Math.sin(st.time * 12)) * 0.1 : 0;
      pg.g.position.set(p.x, f.y + hop, p.z);
      pg.g.rotation.set(0, ryW, 0);
      if (kid.st === 'ret') {
        if (kid.wipe === undefined) { kid.wipe = 0.9; kid.drunk = Math.min(1, (kid.drunk || 0) + 0.34); }
        kid.wipe -= h;
        if (kid.wipe <= 0 && !kid.burped) {
          kid.burped = true;
          word(st, K, 'Ợ', p, 2.6); snd(K, 150, 95, 0.22, 0.07, 'triangle');
        }
      }
    }
    // face reddens with every glass downed (blush scales up, never shrinks)
    if (kid.st === 'ret' || kid.st === 'drink') {
      const bs = 0.1 + 0.12 * Math.min(1, kid.drunk || 0);
      MK.makeTranslation(p.x + f.cx * 0.1, f.y + 2.42, p.z + f.cz * 0.1); MK.scale(SK.set(bs, bs, bs));
    } else MK.makeScale(0.0001, 0.0001, 0.0001);
    st.kblush.setMatrixAt(i, MK);
  }
  st.kblush.instanceMatrix.needsUpdate = true;
  // glasses riding their counters; a held one was placed by drink()
  for (let i = 0; i < 14; i++) {
    const gl = G.gl[i];
    if (!gl) { st.gs.hide(i); st.gs.trailAt(i, 0, 0, 0, 0, false); continue; }
    if (gl.st === 'held') continue;
    const p = st.at(gl.s, LANE_C[gl.lane]);
    const out = gl.st === 'out';
    const wob = Math.sin(st.time * 22 + gl.s * 3) * 0.05;
    const slosh = out ? Math.sin(st.time * 18 + gl.s * 2) * 0.06 : 0;
    st.gs.place(i, p.x, f.y + 1.02, p.z, 0, 0, wob, out ? 1 : 0.03, out ? 1.15 : 0.35, !out, slosh);
    // wet trail left behind a sliding glass
    st.gs.trailAt(i, p.x + f.ux, f.y + 1.026, p.z + f.uz, Math.atan2(-f.uz, f.ux), out);
  }
  st.gs.hide(15);
  // Béo sways gently over his corner; the empty-glass pile grows with every serve
  if (st.beo) st.beo.rotation.z = Math.sin(st.time * 1.4) * 0.04;
  const np = Math.min(G.served, st.pile.length);
  for (let i = 0; i < st.pile.length; i++) st.pile[i].visible = i < np;
  // camera shake on breaks
  st.shake = Math.max(0, st.shake - h);
  st.cam.p[1] = st.camY + (st.shake > 0 ? (Math.random() - 0.5) * 0.16 * (st.shake / 0.32) : 0);
  for (let i = st.drops.length - 1; i >= 0; i--) {
    const m = st.drops[i], v = m.userData.v; v[1] -= 7 * h; m.userData.t -= h;
    m.position.x += v[0] * h; m.position.y += v[1] * h; m.position.z += v[2] * h;
    if (m.userData.t <= 0 || m.position.y < f.y) { K.ctx.scene.remove(m); st.drops.splice(i, 1); }
  }
}
// post-mixer custom poses, run from the frame hook so the ambient cast's
// mixer cannot overwrite them: wave near the taps, glass-to-mouth, Minh's push
function framePose(st, K) {
  const G = st.G; if (!G) return;
  for (let i = 0; i < st.pool.length; i++) {
    const pg = st.pool[i], kid = G.kids[i];
    if (!kid || !pg.b.ua) continue;
    if (kid.st === 'walk') {
      if (kid.s > TAPU - 2.4) {   // wave impatiently once close to the taps
        pg.b.ua.rotation.set(-0.25, 0, -(2.05 + 0.4 * Math.sin(st.time * 6.5 + i)));
        if (pg.b.la) pg.b.la.rotation.set(-0.5, 0, 0);
      } else if (kid.slapT < 0.2) {   // table-slap swing while walking
        const sl = 1 - kid.slapT / 0.2;
        pg.b.ua.rotation.x = -0.2 - 1.25 * Math.sin(Math.PI * sl);
        if (pg.b.la) pg.b.la.rotation.x = 0;
      }
    } else if (kid.st === 'drink') {
      // raise the glass to the mouth (angles measured so the hand ends there)
      const gi = G.gl.findIndex((q) => q.kid === kid && q.st === 'held');
      const tilt = gi >= 0 ? clamp01(kid.t / 0.3) : 0;
      const k = 0.18 + 0.82 * tilt, mix = (a, b) => a + (b - a) * k;
      pg.b.ua.rotation.set(mix(-0.35, -2.9), mix(0, 0.8), mix(-0.1, 1.2));
      if (pg.b.la) pg.b.la.rotation.set(mix(-1.1, -1.65), 0, 0);
      if (pg.b.hd) pg.b.hd.rotation.x = -0.45 * tilt;
    } else if (kid.st === 'ret' && kid.wipe > 0) {
      // hand to the mouth: wiping after the drink (same reach as the sip)
      pg.b.ua.rotation.set(-2.5, 0.2, 0.55);
      if (pg.b.la) pg.b.la.rotation.set(-1.5, 0, 0);
    }
  }
  // Béo's tasting arm (he is driven manually, out of the ambient cast)
  if (st.beoChar && st.beoB && st.beoB.ua) {
    const tilt = st.beoTilt || 0;
    const k = 0.18 + 0.82 * tilt, mix = (a, b) => a + (b - a) * k;
    st.beoB.ua.rotation.set(mix(-0.35, -2.9), mix(0, 0.8), mix(-0.1, 1.2));
    if (st.beoB.la) st.beoB.la.rotation.set(mix(-1.1, -1.65), 0, 0);
    if (st.beoB.hd) st.beoB.hd.rotation.x = -0.45 * tilt;
  }
  // Minh's push swing
  const pgm = K.ctx.player && K.ctx.player.group;
  if (pgm) {
    const B = st.pb || (st.pb = bones(pgm));
    if (B.ua) {
      if (st.pushT > 0) {
        const k = 1 - clamp01(st.pushT / 0.35);
        B.ua.rotation.x = -0.3 - 1.3 * Math.sin(Math.PI * k);
        if (B.la) B.la.rotation.x = -0.2;
      } else {
        B.ua.rotation.x += (0 - B.ua.rotation.x) * 0.2;
        if (B.la) B.la.rotation.x += (0 - B.la.rotation.x) * 0.2;
      }
    }
  }
}
// stray city pedestrians walk (or freeze) through our stall: cast entries that
// never got parented hold their bind pose = face-down T-pose, fast walkers lean
// 45deg. sweep any outside *_Body_1 humanoid out of the play box while the
// mission runs; end() gives every one of them back.
function sweepKeep(st, K) {
  const pgm = K.ctx.player && K.ctx.player.group;
  return (o) => { let a = o; while (a) { if (a === pgm || a === st.beo || a.name === 'poolG' || st.mine.indexOf(a) >= 0) return true; a = a.parent; } return false; };
}
// rebuild the stranger candidate list (cheap enough once per second: crowd
// walkers spawn and despawn, a frozen list would miss whoever joins late)
function sweepCollect(st, K) {
  const T = K.THREE, V = st.sv2 || (st.sv2 = new T.Vector3());
  const keep = sweepKeep(st, K);
  // stray pedestrians ride inside player.group (crowd hands them to the player
  // transform), so the player root cannot be kept wholesale; only Minh's own
  // lib.spawn body (player.pchar.group) may survive inside it
  const pgm = K.ctx.player && K.ctx.player.group;
  const pG = K.ctx.player && K.ctx.player.pchar && K.ctx.player.pchar.group;
  const inP = (o) => { for (let a = o; a; a = a.parent) if (a === pG) return true; return false; };
  const list = [];
  for (const ch of K.ctx.scene.children) {
    const isP = ch === pgm;
    if (!isP && keep(ch)) continue;
    ch.traverse((q) => {
      if (!(q.isMesh || q.isSkinnedMesh)) return;
      if (isP) { if (inP(q) || !q.isSkinnedMesh) return; }
      else if (keep(q)) return;
      // human-shaped: skinned body (pose lives in the bones), flat-rotated mesh,
      // or a static mesh with body proportions (the passed-out strangers are
      // baked geometry). visibility is NOT a filter: crowd culling pops
      // visible=true between ticks and a skipped stranger stays in frame
      const gb = q.geometry && (q.geometry.boundingBox || (q.geometry.computeBoundingBox(), q.geometry.boundingBox));
      let hum = false;
      if (gb) {
        gb.getSize(V);
        const mx = Math.max(V.x, V.z);
        hum = !q.isSkinnedMesh && V.y < 1.2 && mx > 0.4 && mx < 2.6;
      }
      if (q.isSkinnedMesh || (q.isMesh && (hum || Math.abs(Math.abs(q.rotation.x) - 1.5708) < 0.2))) list.push(q);
    });
  }
  st.sw.list = list;
}
// per-frame hide test against the cached list: once a stranger is in the
// frame it never comes back during the mission (sticky), so a crowd pop-in
// between two collects cannot flash it; end() gives every one of them back
function sweepNow(st, K) {
  const cam = K.ctx.camera;
  if (!cam) return;
  cam.updateMatrixWorld(true);
  const V = st.sv3 || (st.sv3 = new K.THREE.Vector3());
  // margin 1.35: figures clipped at the frame edge (the prone one at the
  // bottom left) project just outside +-1 and must still be swept
  const onScr = (o) => { o.getWorldPosition(V); V.project(cam); return V.x > -1.35 && V.x < 1.35 && V.y > -1.35 && V.y < 1.35 && V.z < 1; };
  // scale, not visible: crowd/cast culling re-shows what it culls every
  // frame, a visible=false hide flickers back; a 0-scale body cannot
  for (const q of st.sw.list) {
    if (st.sw.hid.has(q)) continue;
    if (onScr(q)) { st.sw.hid.add(q); q.scale.setScalar(1e-4); }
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
  if ((st.sw.rt -= h) <= 0) { st.sw.rt = 1; sweepCollect(st, K); }
  sweepNow(st, K);
  // customers are out of the ambient cast: drive their mixers here with an
  // upright walk clip at a capped rate, so the fast retreat (RETV 3.2) never
  // leans forward like the cast's jog clip did
  for (let i = 0; i < st.pool.length; i++) {
    const pg = st.pool[i], kid = G.kids[i];
    if (!pg.char || !kid) continue;
    const spd = kid.st === 'ret' ? 1.4 : kid.st === 'drink' ? 0.35 : 1.0;
    try { pg.char.setPose(kid.st === 'drink' ? 'stand' : 'walk', 0.25); pg.char.setSpeed(spd); pg.char.update(h); } catch (e) { /* headless */ }
  }
  // Minh's own body: the mission controller never advances the pchar mixer, so
  // it froze in the face-down bind pose and lay horizontal across the taps.
  // Drive the idle clip exactly like the pool kids so he stands upright.
  const pc = K.ctx.player && K.ctx.player.pchar;
  if (pc && pc.setPose) {
    try { pc.setPose('stand', 0.25); pc.setSpeed(0); pc.update(h); } catch (e) { /* headless */ }
  }
  // ambient stall life: fan, string-light glow, beer texture scroll
  if (st.pushT > 0) st.pushT -= h;
  st.env.update(st.time, h);
  st.fx.step(h, st.f.y);
  // foam splashes off the rim of every glass sliding toward the customers
  if ((st.splT = (st.splT || 0) - h) <= 0) {
    st.splT = 0.3;
    for (const gl of G.gl) if (gl.st === 'out') {
      const p = st.at(gl.s, LANE_C[gl.lane]);
      st.fx.burst(p.x, st.f.y + 1.95, p.z, 3);
    }
  }
  // pour streams: the active lane's stream stretches while Minh pushes; the
  // foam cap at the spout swells and overflows during the pour
  const { m: M, s: sv } = v3(K.THREE);
  for (let l = 0; l < 4; l++) {
    const pouring = st.pushT > 0 && G.lane === l;
    M.makeTranslation(11.35, 2.13, LANE_C[l]);
    sv.set(1, pouring ? 0.42 : 0.001, 1);
    M.scale(sv);
    st.env.streams.setMatrixAt(l, M);
    const cs = pouring ? 0.9 + 0.25 * Math.sin(st.time * 30) : 0.001;
    M.makeTranslation(11.35, 2.17, LANE_C[l]);
    M.scale(sv.set(cs, cs, cs));
    st.env.caps.setMatrixAt(l, M);
  }
  st.env.streams.instanceMatrix.needsUpdate = true;
  st.env.caps.instanceMatrix.needsUpdate = true;
  // Béo: he is out of the ambient cast, so his mixer runs here; a 6-second
  // taste cycle raises his own glass (index 14) and the blush deepens per serve
  if (st.beoChar) {
    st.beoChar.update(h);
    const p = (st.time % 6) / 6;
    const tilt = 0.95 * clamp01((p - 0.04) / 0.18) * (1 - clamp01((p - 0.52) / 0.16));
    const level = 1 - 0.7 * clamp01((p - 0.2) / 0.3);
    st.beoTilt = tilt;
    if (tilt > 0.02 && st.beoB.h && st.beoB.hd) {
      const { a, b } = v3(K.THREE);
      st.beoB.h.updateWorldMatrix(true, false); st.beoB.h.getWorldPosition(a);
      // stop the sip at chest height: lerping all the way to the mouth put the
      // 1.5x glass over his whole head and out of the close-up frame
      st.beoB.hd.getWorldPosition(b); b.y -= 0.34; a.lerp(b, tilt * 0.45); a.y += 0.02;
      // ~35 deg sip tilt, sign flipped: Béo faces the other way; 0.5x so the
      // seated sip stays at chest height instead of covering his head
      st.gs.place(14, a.x, a.y, a.z, 0.6 * tilt, st.beo ? st.beo.rotation.y : 0, 0, level, level > 0.05 ? 0.7 : 0.3, false, 0, 0.5);
    } else {
      const tp = st.at(5.78, -4.3);
      st.gs.place(14, tp.x, st.f.y + 0.65, tp.z, 0, 0, 0, Math.max(0.15, level), 0.5, false, 0, 0.5);
    }
    st.gs.trailAt(14, 0, 0, 0, 0, false);
    if (st.blush && st.beoB.hd) {
      st.beoB.hd.getWorldPosition(V.a);
      st.blush.position.set(V.a.x, V.a.y + 0.06, V.a.z);
      st.blush.material.opacity = Math.min(0.7, (G.served / 24) * 0.7);
    }
  }
  st.gs.flush();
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
  if (st.hook && K.ctx.addons) { const hi = K.ctx.addons.indexOf(st.hook); if (hi >= 0) K.ctx.addons.splice(hi, 1); }
  st.hook = null;
  if (st.beoChar) { try { st.beoChar.dispose(); } catch (e) { /* headless */ } st.beoChar = null; }
  // the customer pool was spliced out of the ambient cast: dispose their mixers here
  for (const pg of st.pool || []) { if (pg.char) { try { pg.char.dispose(); } catch (e) { /* headless */ } pg.char = null; } }
  // the stall's own spliced buddies (hinh_ch5m21) dispose their mixers here too
  if (st.env && st.env.dispose) { try { st.env.dispose(); } catch (e) { /* headless */ } }
  // hand back every stray pedestrian the sweep hid, and the orphan red shirt
  for (const o of (st.sw && st.sw.hid) || []) o.scale.setScalar(1);
  if (st.sw && st.sw.red) st.sw.red.visible = true;
  st.sw = null;
  if (K.ctx.freeCam && K.ctx.freeCam.daybia) K.ctx.freeCam = null;
  const pg = K.ctx.player && K.ctx.player.group;
  if (pg) { pg.rotation.x = 0; pg.rotation.z = 0; if (st.pb && st.pb.ua) st.pb.ua.rotation.x = 0; if (st.pb && st.pb.la) st.pb.la.rotation.x = 0; if (st.pb && st.pb.hd) st.pb.hd.rotation.x = 0; }
  for (const m of [...(st.mine || []), ...(st.drops || [])]) if (m.parent) m.parent.remove(m);
  const ps = K.ctx.player && K.ctx.player.state;      // home to the old spot, unless he has fainted or gone already
  if (st.back && ps && !ps.dead && st.stand && Math.hypot(ps.x - st.stand.x, ps.z - st.stand.z) < 3) { try { K.ctx.player.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  st.mine = []; st.drops = []; st.pool = []; st.gls = null; st.gs = null; st.env = null; st.fx = null; st.pile = []; st.blush = null;
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troDaybia = { init, tick, hud, key: () => false, end };