// tro_hungdo.js — ch4m19 "Hứng đồ chuyển nhà": grandma is moving house and THROWS
// everything down from the floors above. Minh runs left/right below holding a big
// blanket: catch 30 things, 5 smashed = redo. One rule, arrows only. Rules are pure
// (node-testable); the scene contract follows tro_dzo.js / tro_dapchuot.js.
// All the LOOK (plaza, facade, laundry, cart, blanket, the nine items) lives in
// hinh_hungdo.js; this file keeps the rules, the wiring and the animation.
import { plaza, facade, sideHouses, laundry, laundryUpdate, cart as makeCart, blanket as makeBlanket, shadow as makeShadow, makeItem, hdKeepGeo } from './hinh_hungdo.js';
import { createMuon } from './muon_xe.js';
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
const KIND_COL = { goi: 0xf2efe4, chan: 0x4f7fd0, noi: 0xd8d8dc, quat: 0x3a6fb0, tivi: 0x4a3b2c, cay: 0xb5623b, vit: 0xf2c53d, ghe: 0xd8433b, meo: 0xe8955a };
// K.realPerson casts a fresh 256² canvas texture every call, so cache the figures by
// colour+name: the same seven neighbours/throwers are reused across replays.
const CAST = {};
function cast(K, col, name) {
  const key = col + ':' + name;
  let g = CAST[key];
  if (!g) { g = (K.realPerson && K.realPerson(col, name)) || new K.THREE.Group(); g.userData.hdCast = 1; CAST[key] = g; }
  return g;
}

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
  hr: g && g.getObjectByName('HandR'), hl: g && g.getObjectByName('HandL'),
});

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
  // the whole look comes from hinh_hungdo.js, all built in site space and placed here
  add(plaza(K), 0, 0, face);
  add(facade(K), 0, 0, face);
  add(sideHouses(K), 0, 0, face);
  st.laundryG = add(laundry(K), 0, 0, face);
  // the xe ba gác waiting at the right, wheels on the tiles
  st.cart = add(makeCart(K), 5.7, 2.4, face + 0.55);
  // soft round ground shadows marking where things will land (pool of 3, reused)
  st.shadows = [];
  for (let i = 0; i < 3; i++) { const m = makeShadow(K); m.visible = false; K.ctx.scene.add(m); st.mine.push(m); st.shadows.push(m); }
  // Minh's big floral blanket, held out in front of him (per-run mesh, disposed in end)
  st.blanketApi = makeBlanket(K); st.blanket = st.blanketApi.mesh;
  st.dip = 0; st.dipV = 0;
  K.ctx.scene.add(st.blanket); st.mine.push(st.blanket);
  // neighbours watching the clearing-sale: clap on a catch, hands on heads on a break
  st.react = { t: 0, mode: '' }; st.spec = [];
  const spec = (u, c, col, name, ry) => st.spec.push(add(cast(K, col, name), u, c, face + ry, 0));
  spec(-4.9, 1.5, 0xd0885a, 'Bác hàng xóm', 0.35); spec(-6.3, 0.8, 0x7aa8d0, 'Cô bán nem', 0.2);
  spec(3.9, 1.6, 0x9ac06a, 'Chú bảo vệ', -0.4); spec(4.8, 2.9, 0xc084c8, 'Bà Tet', -0.25);
  for (const gg of st.spec) gg.userData.b = bones(gg);
  st.wind = { t: 0, who: -1 }; st.shake = 0;
  // the three throwers
  const who = (col, name) => cast(K, col, name);
  st.ba = add(who(0x5b7f5a, 'Bà'), 0, -3.6, face, 8.4);
  st.me = add(who(0x7fd8ff, 'Mẹ'), -2.1, -3.85, face, 6.68);
  st.be = add(who(0xf2b632, 'Em bé'), 2.1, -3.85, face, 3.88);
  st.bb = [bones(st.ba), bones(st.me), bones(st.be)];
  st.src = [{ u: () => st.baU, y: 9.5 }, { u: () => -2.1, y: 7.8 }, { u: () => 2.1, y: 4.5 }];
  // each thrower really holds their next thing for the last second before the throw
  st.hold = [null, null, null]; st.holdKind = ['', '', '']; st.holdOn = [false, false, false];
  st.holdU = [0, 0, 0]; st.holdY = [0, 0, 0];
  st.v1 = new T.Vector3(); st.v2 = new T.Vector3();
  // fixed camera: 4th floor down to the ground, nothing to walk to
  st.ry = face;
  st.stand = { x: p0.x, z: p0.z };
  const cam = at(0, 9.0), look = at(0.8, -4.2);
  st.cam = { p: [cam.x, y + 3.0, cam.z], l: [look.x, y + 4.6, look.z], hungdo: true };
  st.camP = [cam.x, y + 3.0, cam.z];              // base camera pos, restored after shake
  K.ctx.freeCam = st.cam;
  if (typeof window !== 'undefined') window.__HD = {
    item: (kind) => makeItem(K, kind),
    st: () => st,
    holdOn: (w) => !!(st.holdOn && st.holdOn[w]),
    cam: (u, c, h, lu, lc, lh) => {
      const p = wAt(st, u, c), q = wAt(st, lu, lc);
      st.cam.p = [p.x, st.f.y + h, p.z]; st.cam.l = [q.x, st.f.y + lh, q.z];
      st.camP = [p.x, st.f.y + h, p.z];
    },
  };
  K.setBeacon([]);
  st.off = keys(st, K);
  khoProps(st, K, at);
  place(st, K);
}
// ---------------------------------------------------------------- kho props
// Real moving-day furniture out of the model library (assets/muon/kho/*.glb), loaded
// async. Each clone gets its own material copies (flagged hdKho) so end() can free
// them without touching the geometry the shared muon cache keeps.
function khoProps(st, K, at) {
  const T = K.THREE, muon = createMuon(K.ctx);
  st.khoDead = { v: false };
  const put = (name, u, c, ry, s) => muon.get('kho/' + name, (src) => {
    if (!src || st.khoDead.v) return;
    const g = src.clone(true);
    g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.userData.hdKho = 1; } });
    const bb = new T.Box3().setFromObject(g);
    g.position.y = -bb.min.y;                                  // sit on the ground
    const wrap = new T.Group(); wrap.add(g);
    const p = at(u, c);
    wrap.position.set(p.x, st.f.y, p.z);
    wrap.rotation.y = st.ry + (ry || 0);
    if (s && s !== 1) wrap.scale.setScalar(s);
    K.ctx.scene.add(wrap); st.mine.push(wrap);
  });
  // boxed-up goods + sale items, all inside the fixed camera's view (|u|<8.5,
  // c > -4.0 = in front of the facade wall) and clear of the catch zone (|u|<5.7)
  put('thung_giay', -7.4, -2.0, 0.2); put('thung_giay2', -6.5, -2.9, -0.35, 0.7);
  put('thung_go', 7.3, -2.2, 0.5); put('thung_xop', 8.0, -1.2, 0.6, 0.9);
  put('tu_lanh', 6.2, -3.9, -0.12); put('tivi', -6.0, -3.9, 0.25);
  put('ghe_do', 6.8, 0.4, 0.4); put('ghe_do', 7.4, -0.3, -0.7); put('ghe_do', -7.2, 0.2, 0.9);
  put('chum_cu', -8.4, -3.4, 0);
  put('cuon_day', 7.6, 1.4, 0);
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
// a word that pops up over the spot and floats away (K.tag appends " !").
// Kept high (h ~2.9) so it never covers the drop zone where Minh stands.
function word(st, K, text, p, h) {
  const m = K.tag && K.tag(text); if (!m) return;
  m.position.set(p.x, st.f.y + h, p.z); m.scale.multiplyScalar(1.3);
  m.userData.v = [0, 3.0, 0]; m.userData.t = 0.6; m.userData.tag = 1;
  K.ctx.scene.add(m); st.drops.push(m);
}
function puff(st, K, u, c, h, col, n, up) {   // small floating bits: fabric dust, fluff, dirt
  const T = K.THREE, p = wAt(st, u, c);
  for (let i = 0; i < n; i++) {
    const m = new T.Mesh(sg(K).sph, sm(K, col)); m.scale.setScalar(0.05 + Math.random() * 0.05);
    m.position.set(p.x + (Math.random() - 0.5) * 0.7, st.f.y + h + Math.random() * 0.3, p.z + (Math.random() - 0.5) * 0.5);
    const a = Math.random() * 6.28, v = 0.4 + Math.random() * 1.1;
    m.userData.v = [Math.cos(a) * v, up + Math.random() * 1.2, Math.sin(a) * v]; m.userData.t = 0.55 + Math.random() * 0.3;
    m.userData.puff = 1;
    K.ctx.scene.add(m); st.drops.push(m);
  }
}
function shards(st, K, it) {
  const T = K.THREE, p = wAt(st, it.uL, 0.25), col = KIND_COL[it.kind] || 0xcccccc;
  for (let i = 0; i < 9; i++) {
    const m = new T.Mesh(sg(K).box, sm(K, i % 3 === 2 ? 0x8a7a5a : col)); m.scale.setScalar(0.07 + Math.random() * 0.06);
    m.position.set(p.x, st.f.y + 0.3, p.z);
    const a = Math.random() * 6.28, v = 1 + Math.random() * 2.2;
    m.userData.v = [Math.cos(a) * v, 1.6 + Math.random() * 2.2, Math.sin(a) * v]; m.userData.t = 0.8;
    K.ctx.scene.add(m); st.drops.push(m);
  }
  puff(st, K, it.uL, 0.25, 0.15, 0x9a8a6a, 5, 0.6);   // dirt dust where it smashed
}
// caught things really stack up in the ba gác: the same item meshes, in the cart
function addPile(st, K, it) {
  if (st.pileN >= 12) return;               // the visible stack tops out; the hud keeps counting
  const i = st.pileN++, m = makeItem(K, it.kind);
  m.scale.setScalar(0.62);
  m.position.set(((i % 3) - 1) * 0.32, 0.8 + ((i / 3) | 0) * 0.27, -0.6 + (i % 3) * 0.42 + ((i % 2) ? 0.1 : -0.1));
  m.rotation.y = Math.random() * 1.4;
  (st.cart || K.ctx.scene).add(m); st.pile.push(m);
}
function onEv(e, st, K) {
  if (Array.isArray(e)) {
    if (e[0] === 'nem') {
      const it = e[1], src = st.src[it.who] || st.src[0];
      st.throwT[it.who] = 0.5;
      // it leaves from the hand it was really held in (last frame's pose), not thin air
      if (st.holdOn && st.holdOn[it.who]) { it.vu0 = st.holdU[it.who]; it.vy0 = st.holdY[it.who]; }
      else { it.vu0 = src.u(); it.vy0 = src.y; }
      snd(K, 780, 320, 0.12, 0.045, 'sine');
    } else if (e[0] === 'trung') {
      const it = e[1];
      word(st, K, it.kind === 'meo' ? 'Méo' : 'TRÚNG', wAt(st, it.uL, 0.2), 2.9);   // high, never over the drop zone
      st.dipV = 7; st.react = { t: 1.3, mode: 'clap' };                            // blanket sags then springs back
      puff(st, K, it.uL, 0.25, CATCH_Y, 0xf2ead8, 6, 1.4);                         // fabric dust + fluff
      snd(K, 520, 960, 0.09, 0.13, 'triangle'); snd(K, 180, 90, 0.1, 0.12, 'sine');
    } else if (e[0] === 'vo') {
      shards(st, K, e[1]);
      st.shake = 0.3; st.react = { t: 1.5, mode: 'oh' };                           // slight shake, neighbours gasp
      K.cue('Ối giời!', '', '#ff6a6a', 0.7, 0.55);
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
  // throwers visibly hold their next thing for the last second, wind an arm up (st.wind
  // look-ahead) with the thing riding in the hand, then swing fast on the throw
  const figs = [st.ba, st.me, st.be];
  for (let w = 0; w < 3; w++) {
    const B = st.bb[w]; if (!B || !B.ua) continue;
    st.holdOn[w] = false;
    if (st.throwT[w] > 0) {
      st.throwT[w] -= h; const k = 1 - clamp01(st.throwT[w] / 0.5);
      B.ua.rotation.x = 1.15 - 3.5 * Math.min(1, k * 1.25);
      if (B.la) B.la.rotation.x *= 1 - Math.min(1, 8 * h);
      if (st.hold[w]) st.hold[w].visible = false;
      continue;
    }
    // the next scheduled thing this thrower throws: in the hand for the last 1s
    let nxt = null;
    for (let i = G.n; i < TOTAL; i++) if (G.sched[i].who === w) { nxt = G.sched[i]; break; }
    const dtn = nxt ? nxt.at - G.t : 99;
    let held = false;
    if (nxt && dtn >= 0 && dtn <= 1.0 && B.hr && figs[w]) {
      if (st.holdKind[w] !== nxt.kind) {
        if (st.hold[w] && st.hold[w].parent) st.hold[w].parent.remove(st.hold[w]);
        st.hold[w] = makeItem(K, nxt.kind); st.hold[w].scale.setScalar(0.5);
        st.holdKind[w] = nxt.kind; K.ctx.scene.add(st.hold[w]);
      }
      B.hr.getWorldPosition(st.v1);
      const m = st.hold[w];
      m.visible = true;
      m.position.set(st.v1.x, st.v1.y + 0.06, st.v1.z);
      m.rotation.set(0.3, G.t * 0.8 + w, 0.15);
      st.holdOn[w] = true; held = true;
      st.holdU[w] = (st.v1.x - f.x) * f.ux + (st.v1.z - f.z) * f.uz;   // world → site
      st.holdY[w] = st.v1.y - f.y;
    } else if (st.hold[w]) st.hold[w].visible = false;
    if (held) {
      B.ua.rotation.x = st.wind.who === w ? 1.15 * Math.min(1, (1 - st.wind.t / 0.42) * 1.5) : -0.55;
      if (B.la) B.la.rotation.x = st.wind.who === w ? 0 : -1.15;
    } else if (st.wind.who === w) B.ua.rotation.x = 1.15 * Math.min(1, (1 - st.wind.t / 0.42) * 1.5);
    else B.ua.rotation.x += (0 - B.ua.rotation.x) * Math.min(1, 6 * h);
  }
  laundryUpdate(st.laundryG, st.time);
  // falling + caught items: one visual group per rule id, created lazily
  const seen = {}; const air = [];
  for (const it of G.items) {
    seen[it.id] = 1;
    let g = st.vis[it.id];
    if (!g) { g = makeItem(K, it.kind); g.scale.setScalar(it.kind === 'meo' ? 2.1 : 1.7); g.rotation.order = 'YXZ'; if (g.userData.halo) g.userData.halo.visible = true; K.ctx.scene.add(g); st.vis[it.id] = g; }
    if (it.st === 'air') {
      air.push(it);
      const k = it.k, u0 = it.vu0 || 0;
      let u = u0 + (it.uL - u0) * k;
      if (it.kind === 'goi') u += Math.sin(G.t * 6.5 + it.id * 2.1) * 0.55 * (1 - k * 0.5);   // the pillow wobbles down
      const p = wAt(st, u, lerp(-3.9, 0.2, k));
      g.position.set(p.x, f.y + lerp(it.vy0 || 8, CATCH_Y, k * k), p.z);
      g.rotation.set(it.kind === 'goi' ? Math.sin(G.t * 5 + it.id) * 0.35 : G.t * 1.4 + it.id, G.t * 0.9 + it.id, it.kind === 'goi' ? Math.sin(G.t * 4 + it.id) * 0.3 : 0.25 * Math.sin(it.id));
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
  // soft round shadows on the ground, growing and darkening as the thing nears
  for (let i = 0; i < st.shadows.length; i++) {
    const m = st.shadows[i], it = air[i];
    m.visible = !!it;
    if (it) {
      const p = wAt(st, it.uL, 0.25), s = 0.45 + it.k * 0.95;
      m.position.set(p.x, f.y + 0.07, p.z); m.scale.set(s, s, 1);
      m.material.opacity = 0.25 + it.k * 0.55;
    }
  }
  // Minh: arms posed first, then the blanket is placed ON his hands so both hands
  // really grip its near edge; catches dip it, then it springs back
  const pg = K.ctx.player && K.ctx.player.group;
  st.dipV += (-140 * st.dip - 10 * st.dipV) * h; st.dip += st.dipV * h;
  if (pg) {
    if (!st.pb) st.pb = bones(pg);
    const B = st.pb;
    if (B.ua) B.ua.rotation.set(-1.05, 0, 0.42);
    if (B.ula) B.ula.rotation.set(-1.05, 0, -0.42);
    if (B.la) B.la.rotation.set(-0.4, 0, 0);
    if (B.hla) B.hla.rotation.set(-0.4, 0, 0);
    pg.rotation.z = -st.dir * 0.12;
    pg.updateMatrixWorld(true);
  }
  const bp = wAt(st, st.u, 1.0);
  if (st.pb && st.pb.hr && st.pb.hl) {
    st.pb.hr.getWorldPosition(st.v1); st.pb.hl.getWorldPosition(st.v2);
    // blanket centre a step in front of and just below the hands: they hold the edge
    st.blanket.position.set(
      (st.v1.x + st.v2.x) / 2 + f.cx * 0.5,
      (st.v1.y + st.v2.y) / 2 - 0.07,
      (st.v1.z + st.v2.z) / 2 + f.cz * 0.5);
  } else {
    st.blanket.position.set(bp.x, f.y + 1.02, bp.z);
  }
  st.blanket.rotation.set(-0.14 + st.dip * 0.22, st.ry, -st.dir * 0.1);
  st.blanketApi.setDip(clamp(st.dip, -0.45, 0.45), st.time);
  // neighbours: clap when something lands, hands on heads when it smashes
  if (st.react.t > 0) st.react.t -= h;
  const mode = st.react.t > 0 ? st.react.mode : '';
  for (let i = 0; i < st.spec.length; i++) {
    const B = st.spec[i].userData.b; if (!B || !B.ua) continue;
    if (mode === 'clap') {
      B.ua.rotation.x += (-1.15 - B.ua.rotation.x) * Math.min(1, 8 * h);
      B.ula.rotation.x += (-1.15 - B.ula.rotation.x) * Math.min(1, 8 * h);
      B.ua.rotation.z = Math.sin(st.time * 22 + i) * 0.35; B.ula.rotation.z = -Math.sin(st.time * 22 + i) * 0.35;
      if (B.hd) B.hd.rotation.x *= 1 - Math.min(1, 6 * h);
    } else if (mode === 'oh') {
      B.ua.rotation.x += (-2.9 - B.ua.rotation.x) * Math.min(1, 6 * h);
      B.ula.rotation.x += (-2.9 - B.ula.rotation.x) * Math.min(1, 6 * h);
      B.ua.rotation.z = 0; B.ula.rotation.z = 0;
      if (B.hd) B.hd.rotation.x += (0.45 - B.hd.rotation.x) * Math.min(1, 6 * h);
    } else {
      for (const b of [B.ua, B.ula]) if (b) { b.rotation.x += (0 - b.rotation.x) * Math.min(1, 5 * h); b.rotation.z += (0 - b.rotation.z) * Math.min(1, 5 * h); }
      if (B.hd) B.hd.rotation.x += (0 - B.hd.rotation.x) * Math.min(1, 5 * h);
    }
  }
  for (let i = st.drops.length - 1; i >= 0; i--) {
    const m = st.drops[i], v = m.userData.v; v[1] -= 7 * h; m.userData.t -= h;
    m.position.x += v[0] * h; m.position.y += v[1] * h; m.position.z += v[2] * h;
    if (m.userData.puff) m.scale.multiplyScalar(1 + 1.6 * h);          // dust puffs swell as they float
    if (m.userData.t <= 0) {
      if (m.userData.tag && m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); }
      K.ctx.scene.remove(m); st.drops.splice(i, 1);
    }
  }
}
export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G; st.time += h;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  const dir = (st.keys.r ? 1 : 0) - (st.keys.l ? 1 : 0);
  st.dir = dir;
  st.u = clamp(st.u + dir * RUN * h, -SPAN - 0.35, SPAN + 0.35);
  // wind-up look-ahead: whoever throws within 0.42s raises an arm before the thing flies
  st.wind.t -= h; st.wind.who = -1;
  if (G.n < TOTAL && G.sched[G.n] && G.t >= G.sched[G.n].at - 0.42) { st.wind.who = G.sched[G.n].who; st.wind.t = G.sched[G.n].at - G.t; }
  step(G, h, st.u);
  for (const e of G.ev.splice(0)) { onEv(e, st, K); if (st.over) return; }
  if (st.won) { st.won += h; if (st.won > 1.6) { st.over = true; if (st.off) st.off(); st.off = () => {}; K.succeed(); return; } }
  place(st, K); pose(st, K, h);
  // slight camera shake when something smashes; exact base pos restored after
  if (st.shake > 0) {
    st.shake = Math.max(0, st.shake - h * 1.2);
    st.cam.p[0] = st.camP[0] + st.shake * 0.35 * (Math.random() - 0.5);
    st.cam.p[2] = st.camP[2] + st.shake * 0.35 * (Math.random() - 0.5);
  } else if (st.cam.p[0] !== st.camP[0] || st.cam.p[2] !== st.camP[2]) {
    st.cam.p[0] = st.camP[0]; st.cam.p[2] = st.camP[2];
  }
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
  // held items use the module-cached item geometry — just detach them; and stop any
  // kho props still loading from appearing after the scene is gone
  for (const m of st.hold || []) if (m && m.parent) m.parent.remove(m);
  st.hold = [null, null, null]; st.holdKind = ['', '', '']; st.holdOn = [false, false, false];
  if (st.khoDead) st.khoDead.v = true;
  // per-run geometry/materials only — everything in hinh_hungdo.js is cached module-level
  if (st.blanketApi) st.blanketApi.dispose();
  for (const m of st.shadows || []) { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }
  for (const m of st.drops || []) if (m.userData.tag && m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); }
  if (typeof window !== 'undefined') window.__HD = null;
  // free the per-run scenery geometry (B/CY/SP/TO are fresh every init); skip the
  // module-cached item geometries and the cached cast figures, and free the three
  // per-run plane materials whose maps live in the shared TEX cache
  for (const root of st.mine || []) {
    const stack = [root];
    while (stack.length) {
      const o = stack.pop();
      if (o.userData.hdCast) continue;
      if (o.userData.hdKho) { if (o.isMesh && o.material) o.material.dispose(); continue; }   // kho GLB geometry is shared with the muon cache
      if (o.isMesh) {
        if (o.geometry && !hdKeepGeo(o.geometry)) o.geometry.dispose();
        if (o.userData.hdPerRun && o.material) o.material.dispose();
      }
      for (const ch of o.children) stack.push(ch);
    }
  }
  for (const m of [...(st.mine || []), ...(st.drops || [])]) if (m.parent) m.parent.remove(m);
  const ps = K.ctx.player && K.ctx.player.state;      // home to the old spot; the scene is walled, so anyone not dead is inside it
  if (st.back && ps && !ps.dead) { try { K.ctx.player.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  st.mine = []; st.drops = []; st.pile = []; st.shadows = []; st.keys = { l: false, r: false };
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troHungdo = { init, tick, hud, key: () => false, end };