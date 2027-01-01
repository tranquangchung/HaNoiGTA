import { createMuon } from './muon_xe.js';
// tro_buncha.js — bài 52 "Bún chả giờ trưa": trông quán bún chả, nướng chả,
// lấy bún, bưng tới bàn. Luật thuần ở phần 1 (test được bằng node), hình ở phần 2-4.
// Rules part: pure logic, no THREE, no DOM. Exported for node tests.
export const GRILL_COOK = 6;     // seconds raw -> cooked (golden, sizzling)
export const GRILL_BURN = 12;    // seconds raw -> burnt (black smoke, must toss)
export const PATIENCE = 25;      // seconds a customer waits before leaving (VIEC: 25 giây)
export const NEED = 12;          // tables served to win (VIEC: đủ 12 bàn)
export const LOSE = 4;           // walkouts to lose (VIEC: mất 4 bàn là chơi lại)
export const TIME = 120;         // seconds on the clock (VIEC: trong 2 phút)

// station layout in shop-local (u right, c toward the road) coords.
// The shop is a Hàng Bông sidewalk stall: grill row at c=0 against the
// shopfront, two tight rows of low tables + stools in front (c toward road).
export const ST = {
  grill: [{ u: 0, c: 0.75 }, { u: 0.45, c: 0.75 }, { u: 0.9, c: 0.75 }],
  basket: { u: -2.75, c: 0.1 },  // meat basket (pick up raw meat)
  bun: { u: 2.75, c: 0.1 },      // noodle bucket (add noodles to bowl)
  tables: [
    { u: -1.8, c: 1.2 }, { u: 0, c: 1.2 }, { u: 1.8, c: 1.2 },
    { u: -1.8, c: 2.2 }, { u: 0, c: 2.2 }, { u: 1.8, c: 2.2 }
  ]
};

// customer mix: 3 kinds, weighted by time so later waves skew office/western
export const KINDS = ['Dân văn phòng', 'Bác xe ôm', 'Khách Tây'];

export function newGame(rng) {
  rng = rng || Math.random;
  return {
    t: 0, wait: 0, over: false, won: 0, lost: 0,
    grills: [null, null, null],       // {age, burnt}
    hand: null,                       // null | 'thit' | {cha, bun}
    tables: ST.tables.map(() => null), // null | {pat, red}
    spawnGap: 6.5, spawnT: 3.0,       // first customer arrives fast
    kinds: KINDS, rng
  };
}

// spawn cadence: customers come faster and faster (VIEC: càng về sau càng nhanh)
export function gapAt(t) { return Math.max(3.0, 6.5 - t * 0.03); }

// which customer kind, weighted by elapsed time (west grows late, xe ôm early)
export function kindAt(t, rng) {
  const w = t < 40 ? [0.45, 0.4, 0.15] : t < 80 ? [0.45, 0.25, 0.3] : [0.4, 0.15, 0.45];
  let r = rng();
  return r < w[0] ? KINDS[0] : r < w[0] + w[1] ? KINDS[1] : KINDS[2];
}

// tick rules only; returns events for the visual layer:
// [{ev:'spawn'|'bell'|'burnt'|'lost'|'won'|'timeout'|'red', ...}]
export function stepRules(h, st) {
  const ev = [];
  if (st.over) return ev;
  st.t += h;
  if (st.t >= TIME) { ev.push({ ev: 'timeout' }); st.over = true; return ev; }
  // grill timers
  st.grills.forEach((g, i) => {
    if (!g) return;
    g.age += h;
    if (!g.burnt && g.age >= GRILL_COOK && g.age < GRILL_BURN) {
      if (!g.rung) { g.rung = true; ev.push({ ev: 'bell', i }); }
    }
    if (!g.burnt && g.age >= GRILL_BURN) { g.burnt = true; ev.push({ ev: 'burnt', i }); }
  });
  // customer patience
  st.tables.forEach((c, i) => {
    if (!c) return;
    c.pat -= h;
    if (!c.red && c.pat <= 8) { c.red = true; ev.push({ ev: 'red', i }); }
    if (c.pat <= 0) {
      st.tables[i] = null; st.lost++;
      ev.push({ ev: 'lost', i });
      if (st.lost >= LOSE) { ev.push({ ev: 'timeout' }); st.over = true; }
    }
  });
  // spawn
  st.spawnT -= h;
  if (st.spawnT <= 0) {
    st.spawnT = gapAt(st.t);
    const free = st.tables.findIndex(x => !x);
    if (free >= 0) {
      st.tables[free] = { pat: PATIENCE, red: false, kind: kindAt(st.t, st.rng) };
      ev.push({ ev: 'spawn', i: free, kind: st.tables[free].kind });
    }
  }
  return ev;
}

// what would Space do at station s? returns action id or null. Pure.
export function actAt(st, s) {
  const hand = st.hand;
  if (s.type === 'basket') {
    if (hand === null) return 'take';
    if (hand === 'thit') return 'drop';   // put raw meat back — never stuck
  }
  if (s.type === 'bun') {
    if (!hand || hand === 'thit' || hand.cha !== true) return null;
    return hand.bun ? null : 'bun';
  }
  if (s.type === 'grill') {
    const g = st.grills[s.i];
    if (hand === 'thit') return g ? null : 'place';
    if (g && g.burnt) return 'toss';                             // burnt -> trash
    if (hand === null && g && g.age >= GRILL_COOK && !g.burnt) return 'pick'; // cooked -> bowl
    return null;
  }
  if (s.type === 'table') {
    if (hand && hand !== 'thit' && hand.cha && hand.bun) return 'serve';
    return null;
  }
  return null;
}

// apply an action from actAt; returns event or null
export function applyAct(st, a, s) {
  const hand = st.hand;
  if (a === 'take') { st.hand = 'thit'; return { ev: 'hold', what: 'thit' }; }
  if (a === 'drop') { st.hand = null; return { ev: 'drop' }; }
  if (a === 'place') { st.hand = null; st.grills[s.i] = { age: 0 }; return { ev: 'placed', i: s.i }; }
  if (a === 'toss') { st.grills[s.i] = null; return { ev: 'tossed', i: s.i }; }
  if (a === 'pick') {
    st.grills[s.i] = null;
    st.hand = { cha: true, bun: false };   // bowl comes from the shop stack
    return { ev: 'picked', i: s.i };
  }
  if (a === 'bun') { st.hand = { cha: hand.cha, bun: true }; return { ev: 'noodle' }; }
  if (a === 'serve') {
    st.tables[s.i] = null; st.won++;
    st.hand = null;
    if (st.won >= NEED) { st.over = true; return { ev: 'won' }; }
    return { ev: 'served', i: s.i };
  }
  return null;
}

// the next thing to do, in plain words: [vi, en]. Pure.
export function nextStep(st) {
  const h = st.hand, gr = st.grills, free = gr.some((g) => !g);
  if (h === 'thit') return free ? ['Ra bếp nướng ở giữa, bấm Space để đặt thịt lên', 'Go to the grill in the middle, press Space to put the meat on']
    : ['Bếp đầy rồi, trả thịt về rổ bên trái (Space)', 'The grill is full: put the meat back in the left basket (Space)'];
  if (h && h.bun) return ['Bưng ra bàn có khách đang chờ, bấm Space', 'Carry it to a table with a waiting customer, press Space'];
  if (h) return ['Ra chỗ bún bên phải, bấm Space để lấy bún', 'Go to the noodles on the right, press Space'];
  if (gr.some((g) => g && !g.burnt && g.age >= GRILL_COOK)) return ['Chả chín rồi! Ra bếp giữa, bấm Space để gắp vào bát', 'The meat is done! Go to the grill, press Space'];
  if (gr.some((g) => g && g.burnt)) return ['Chả cháy rồi! Ra bếp giữa, bấm Space để bỏ đi', 'Burnt! Go to the grill, press Space to throw it away'];
  return free ? ['Ra rổ thịt bên trái, bấm Space để lấy thịt', 'Go to the meat basket on the left, press Space']
    : ['Đợi chả chín rồi gắp, để lâu là cháy', 'Wait for the meat to cook, but do not let it burn'];
}

// ---------------------------------------------------------------- part 2: sound + shared art caches
let AC = null;
function snd(K, f0, f1, t, v, type, at) {
  if (typeof AudioContext === 'undefined' || (K.ctx.audio && K.ctx.audio.muted)) return;
  try {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime + (at || 0);
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t);
    o.connect(g); g.connect(AC.destination); o.start(n); o.stop(n + t);
  } catch (e) { /* no audio */ }
}
const bell = (K) => { snd(K, 1568, 1560, 0.35, 0.07, 'sine'); snd(K, 2093, 2080, 0.4, 0.05, 'sine', 0.13); };
const thud = (K) => snd(K, 120, 70, 0.12, 0.09, 'sine');            // meat lands on the grill
const clack = (K) => snd(K, 900, 500, 0.06, 0.05, 'triangle');      // bowl clatter
const chord = (K) => [523, 659, 784, 1047].forEach((f, i) => snd(K, f, f * 0.99, 0.5, 0.06, 'triangle', i * 0.09));
const laugh = (K) => [784, 659, 880, 784, 659, 523].forEach((f, i) => snd(K, f, f * 0.92, 0.11, 0.07, 'square', i * 0.13));
const sad = (K) => [392, 330, 262].forEach((f, i) => snd(K, f, f * 0.9, 0.4, 0.07, 'triangle', i * 0.18));

// geometry/material/texture caches are module-level: shared across replays, never leak
const SG = {}, SM = {}, BM = {}, TX = {};
function geo(K, k, make) { if (!SG[k]) SG[k] = make(K.THREE); return SG[k]; }
const BOX = (K) => geo(K, 'box', (T) => new T.BoxGeometry(1, 1, 1));
const CYL = (K) => geo(K, 'cyl', (T) => new T.CylinderGeometry(0.5, 0.5, 1, 18));
const SPH = (K) => geo(K, 'sph', (T) => new T.SphereGeometry(0.5, 14, 10));
const PLN = (K) => geo(K, 'pln', (T) => new T.PlaneGeometry(1, 1));
function lam(K, color, opt) {
  const key = color + '|' + (opt ? JSON.stringify(opt) : '');
  if (!SM[key]) SM[key] = new K.THREE.MeshLambertMaterial(Object.assign({ color }, opt || {}));
  return SM[key];
}
function bas(K, color, opt) {
  const key = color + '|' + (opt ? JSON.stringify(opt) : '');
  if (!BM[key]) BM[key] = new K.THREE.MeshBasicMaterial(Object.assign({ color }, opt || {}));
  return BM[key];
}
function cvt(K, key, w, h, fn, rep) {
  if (TX[key]) return TX[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new K.THREE.CanvasTexture(c); t.colorSpace = K.THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = K.THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  TX[key] = t; return t;
}

// ---------------------------------------------------------------- canvas textures (all <= 1024, built once)
// sidewalk tiles, warm grey with grout and a few oil stains
const texFloor = (K) => cvt(K, 'floor', 256, 256, (g, w, h) => {
  g.fillStyle = '#8f8272'; g.fillRect(0, 0, w, h);
  const s = w / 4;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const v = 150 + ((i * 7 + j * 13) % 5) * 7;
    g.fillStyle = 'rgb(' + (v + 16) + ',' + v + ',' + (v - 24) + ')';
    g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
  }
  for (let k = 0; k < 8; k++) {
    g.fillStyle = 'rgba(60,45,30,' + (0.10 + (k % 3) * 0.05) + ')';
    g.beginPath(); g.ellipse((k * 67) % w, (k * 97) % h, 16 + k * 3, 11 + k * 2, k, 0, 7); g.fill();
  }
}, [11, 8]);
// electric fan face: white disc, three grey blades, dark hub (spins as a texture holder)
const texFan = (K) => cvt(K, 'fan', 128, 128, (g, w) => {
  g.fillStyle = '#e8e4da'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.fillStyle = '#9aa0a8';
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094;
    g.beginPath(); g.moveTo(64, 64);
    g.quadraticCurveTo(64 + Math.cos(a - 0.5) * 52, 64 + Math.sin(a - 0.5) * 52,
      64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58);
    g.quadraticCurveTo(64 + Math.cos(a + 0.5) * 52, 64 + Math.sin(a + 0.5) * 52, 64, 64);
    g.fill();
  }
  g.fillStyle = '#3a3e46'; g.beginPath(); g.arc(64, 64, 12, 0, 7); g.fill();
  g.strokeStyle = '#6a6e76'; g.lineWidth = 4; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.stroke();
});

// ---- kho model helpers (KHO.md): borrow a model from assets/muon/kho,
// bottom on the ground, centred on (u,c); baked instancing = one draw call.
const BAKED = {};   // name -> merged mesh, shared across replays so geo count stays flat
function khoGet(st, muon, K, name, u, c, ry, s, cb) {
  muon.get(name, (root) => {
    if (!st.alive || !root) return;
    const T = K.THREE;
    if (cb) cb(root);                       // nudge parts before the merge
    const bb = new T.Box3().setFromObject(root);
    root.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
    const g = new T.Group();
    let m = BAKED[name];
    if (!m) { m = muon.bake(root, 0); if (m) BAKED[name] = m; }
    g.add(m || root);                       // merged -> one draw call; root if atlas not ready
    g.rotation.y = ry || 0; if (s) g.scale.setScalar(s);
    const p = st.at(u, c); g.position.set(p.x, st.groundY, p.z);
    K.ctx.scene.add(g); st.mine.push(g);
  });
}
function khoInst(st, muon, K, name, n, mats) {
  muon.inst(name, n).then((set) => {
    if (!st.alive || !set) return;
    for (let i = 0; i < mats.length; i++) set.set(i, mats[i]);
    K.ctx.scene.add(set.group); st.mine.push(set.group);
  });
}

// ---------------------------------------------------------------- part 3: init + scene
export function init(st, def, spot, K) {
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  st.mine = []; st.smoke = []; st.bub = []; st.meat = []; st.cust = []; st.tags = {};
  st.G = newGame(); st.time = 0; st.wonT = 0; st.wait = 0; st.over = false; st.han = null;
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  // the shop is an old-quarter sidewalk stall on Hàng Bông (zs=-60), north
  // side, east of the Hàng Bồ lane gap — back against the shophouse facade,
  // road with traffic right in front. Facade z is read from the city colliders.
  const px = 516.5;
  let zf = -52.6;   // fallback: Hàng Bông north-row facade band (-53.25..-52.0)
  try {
    const col = K.ctx.city && K.ctx.city.colliders;
    if (col && col.query) {
      let bz = -1e9;
      for (const it of col.query(px, -54, 7)) {
        if (it.maxy > 2.5 && it.minz > -53.6 && it.minz < -51.6 && it.minz > bz) bz = it.minz;
      }
      if (bz > -1e8) zf = bz;
    }
  } catch (e) { /* headless */ }
  st.zf = zf;
  const p0 = { x: px, z: zf - 1.05 };   // grill row 1 m off the facade
  let y = 0; try { y = K.ctx.city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  // +c points from the facade toward the road (world -z); +u is screen-right
  const cx = 0, cz = -1;
  st.f = { x: p0.x, y, z: p0.z, cx, cz, ux: cz, uz: -cx };   // ux=-1, uz=0 (world -x = screen right)
  st.at = (u, c) => ({ x: p0.x + st.f.ux * u + cx * c, z: p0.z + st.f.uz * u + cz * c });
  const RY = Math.atan2(cx, cz);   // yaw putting local +X on u (screen right), +Z on c (toward the road)
  st.RY = RY;
  const add = (g, u, c, ry, h) => {
    const p = st.at(u, c); g.position.set(p.x, y + (h || 0), p.z);
    g.rotation.order = 'YXZ'; if (ry !== undefined) g.rotation.y = ry;
    K.ctx.scene.add(g); st.mine.push(g); return g;
  };
  st.add = add; st.groundY = y;
  st.alive = true;
  const muon = createMuon(K.ctx);
  st.dbgKho = (name, u, c, ry, s) => khoGet(st, muon, K, name, u, c, ry, s);   // probe hook
  st.spawnAt = (i, kind) => spawnCust(st, K, i, kind);   // QA hook: seat a customer without a spawn event
  st.dbgRaw = (name) => new Promise((res) => muon.get(name, (root) => {          // probe hook: per-node BBs
    const T = K.THREE, out = [];
    root.updateWorldMatrix(true, true);
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const gb = o.geometry; if (!gb.boundingBox) gb.computeBoundingBox();
      const b = gb.boundingBox.clone().applyMatrix4(o.matrixWorld);
      out.push([o.name || o.type, b.min.x.toFixed(2), b.max.x.toFixed(2), b.min.y.toFixed(2), b.max.y.toFixed(2), b.min.z.toFixed(2), b.max.z.toFixed(2)].join(' '));
    });
    res(out);
  }));

  // tiled patch under the stall only — the city's own sidewalk is the floor
  const floor = new T.Mesh(BOX(K), new T.MeshLambertMaterial({ map: texFloor(K) }));
  floor.scale.set(11, 0.08, 4.4); add(floor, 0, 0.85, RY, 0);
  // ---- backdrop: the game's own old-quarter shophouse row (city geometry),
  // back against the facade — no imported backdrop models, no foreign signs
  // the shop sign, hung on the facade over the awning: Vietnamese only
  const sign = new T.Mesh(PLN(K), new T.MeshLambertMaterial({ map: texSign(K), side: T.DoubleSide }));
  sign.scale.set(3.4, 0.45, 1); add(sign, 0, 1.05, RY, 2.52);
  // banner strip on the grill cart's canopy edge — dish names only
  const ban = new T.Mesh(PLN(K), new T.MeshLambertMaterial({
    map: cvt(K, 'ban', 512, 48, (g2, w2, h2) => {
      g2.fillStyle = '#e8b83a'; g2.fillRect(0, 0, w2, h2);
      g2.fillStyle = '#7a2a1a'; g2.font = 'bold 30px sans-serif';
      g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.fillText('CHẢ NƯỚNG · BÚN · RAU TƯƠI', w2 / 2, h2 / 2 + 2);
    }), side: T.DoubleSide
  }));
  ban.scale.set(3.4, 0.38, 1); add(ban, 0, 1.02, RY, 2.06);
  // ---- awning: cloth canopy on two slender poles, banner on its front edge
  {
    const cloth = new T.Mesh(BOX(K), lam(K, 0xa8574a));
    cloth.scale.set(4.9, 0.06, 2.0); add(cloth, 0, 0.0, RY, 2.34);
    const val = new T.Mesh(BOX(K), lam(K, 0x8a4038));
    val.scale.set(4.9, 0.24, 0.05); add(val, 0, 0.98, RY, 2.2);
    for (const u of [-3.35, 3.35]) {
      const pp = new T.Mesh(CYL(K), lam(K, 0x6a6e76));
      pp.scale.set(0.07, 2.3, 0.07); add(pp, u, 0.92, RY, 1.15);
    }
  }

  // ---- the charcoal grill: the kho stone charcoal furnace (lo_nung) — arched
  // mouth faces the road, red coals glow inside, a wire grate in front carries
  // the cha in three round baskets (smoke rises off the coals in tick())
  khoGet(st, muon, K, 'kho/lo_nung', -0.35, 0.03, 0, 0.42);
  {
    const coals = new T.Mesh(BOX(K), bas(K, 0xd84a1e));
    coals.scale.set(0.92, 0.12, 0.55); add(coals, 0.45, 0.66, RY, 0.5);
    const coals2 = new T.Mesh(BOX(K), bas(K, 0xff7a3c));
    coals2.scale.set(0.7, 0.07, 0.36); add(coals2, 0.45, 0.66, RY, 0.57);
    const barG = geo(K, 'gbar', (TT) => new TT.BoxGeometry(0.035, 0.035, 0.6));
    for (let i = 0; i < 7; i++) {
      const bar = new T.Mesh(barG, lam(K, 0x26282c));
      const p = st.at(0 + i * 0.167, ST.grill[0].c); bar.position.set(p.x, y + 0.74, p.z);
      bar.rotation.y = RY; K.ctx.scene.add(bar); st.mine.push(bar);
    }
    const ringG = geo(K, 'gring', (TT) => new TT.TorusGeometry(0.16, 0.02, 6, 20));
    for (let i = 0; i < 3; i++) {
      const rg = new T.Mesh(ringG, lam(K, 0x777c82));
      rg.rotation.x = -Math.PI / 2;
      const p = st.at(ST.grill[i].u, ST.grill[i].c); rg.position.set(p.x, y + 0.78, p.z);
      K.ctx.scene.add(rg); st.mine.push(rg);
    }
    // three little cha pieces per grate, one shared material per station so
    // syncVis can recolour raw pink -> golden -> black
    for (let i = 0; i < 3; i++) {
      const mg = new T.Group();
      const mm = new T.MeshLambertMaterial({ color: 0xe8968c });
      for (let k = 0; k < 3; k++) {
        const pc = new T.Mesh(BOX(K), mm);
        pc.scale.set(0.14, 0.05, 0.1);
        pc.position.set(-0.07 + k * 0.07, 0, (k - 1) * 0.045);
        pc.rotation.y = k * 0.55 + i;
        mg.add(pc);
      }
      mg.visible = false;
      add(mg, ST.grill[i].u, ST.grill[i].c, RY, 0.81);
      st.meat.push({ g: mg, mat: mm });
    }
  }
  // standing fan on a pole at the frame edge, blades spin in tick()
  const pole = new T.Mesh(CYL(K), lam(K, 0x7a7a82));
  pole.scale.set(0.07, 1.8, 0.07); add(pole, -3.35, -0.5, RY, 0.9);
  const fanHead = new T.Group();
  {
    const p = st.at(-3.35, -0.5);
    fanHead.position.set(p.x, y + 1.92, p.z); fanHead.rotation.order = 'YXZ';
    fanHead.rotation.y = RY - 0.4; fanHead.rotation.x = Math.PI / 2 - 0.18;
    K.ctx.scene.add(fanHead); st.mine.push(fanHead);
  }
  const fanDisc = new T.Mesh(CYL(K), new T.MeshLambertMaterial({ map: texFan(K) }));
  fanDisc.scale.set(0.62, 0.04, 0.62); fanHead.add(fanDisc);
  st.fanDisc = fanDisc;

  // ---- smoke + steam sprite pool (visible only when needed, so idle draws stay low)
  const smokeTex = texSmoke(K);
  for (let i = 0; i < 7; i++) {
    const sp = new T.Sprite(new T.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }));
    sp.scale.set(0.8, 0.8, 1); sp.visible = false; sp.renderOrder = 4;
    K.ctx.scene.add(sp); st.smoke.push({ sp, life: 0, u: 0, c: 0, h: 0 });
  }
  // ---- raw-meat crate and noodle bucket flanking the grill (both from the kho)
  khoGet(st, muon, K, 'kho/thung_trai_cay', ST.basket.u, ST.basket.c, RY, 0.62);
  for (let i = 0; i < 3; i++) {   // raw meat on the crate
    const m = new T.Mesh(CYL(K), lam(K, i === 1 ? 0xe8b0a0 : 0xe8968c));
    m.scale.set(0.3, 0.1, 0.24);
    add(m, ST.basket.u - 0.34 + i * 0.34, ST.basket.c, RY + i, 0.26);
  }
  khoGet(st, muon, K, 'kho/thung_xop', ST.bun.u, ST.bun.c, RY, 1);
  for (let i = 0; i < 2; i++) {   // noodle tops peeking out of the styrofoam box
    const n = new T.Mesh(CYL(K), lam(K, 0xe8d890));
    n.scale.set(0.5, 0.1, 0.5); add(n, ST.bun.u + (i ? 0.08 : -0.07), ST.bun.c + (i ? -0.06 : 0.06), RY, 0.46 + i * 0.05);
  }
  for (let i = 0; i < 3; i++) {   // stack of clean bowls beside the bucket
    const bwl = new T.Mesh(CYL(K), lam(K, 0xe8e2d0));
    bwl.scale.set(0.34, 0.09, 0.34); add(bwl, 3.45, 0.55, RY, 0.05 + i * 0.09);
  }
  khoGet(st, muon, K, 'kho/binh_ga', -1.95, -0.62, 0.4, 1);   // gas bottle feeding the grill

  // ---- six low plastic tables (handbuilt) in two tight rows, plus red
  // plastic stools (ghe_do) from the kho: one instanced draw
  ST.tables.forEach((t, i) => {
    const tp = new T.Mesh(BOX(K), lam(K, i % 2 ? 0xc8c2b2 : 0x5a7f9b));
    tp.scale.set(0.68, 0.05, 0.68);
    const lp = new T.Mesh(CYL(K), lam(K, 0x8a8578));
    lp.scale.set(0.09, 0.5, 0.09);
    const fp = new T.Mesh(BOX(K), lam(K, 0x6f6a5e));
    fp.scale.set(0.42, 0.04, 0.42);
    const p = st.at(t.u, t.c);
    tp.position.set(p.x, st.groundY + 0.52, p.z);
    lp.position.set(p.x, st.groundY + 0.25, p.z);
    fp.position.set(p.x, st.groundY + 0.02, p.z);
    [tp, lp, fp].forEach((m) => { K.ctx.scene.add(m); st.mine.push(m); });
  });
  const qa = new T.Quaternion(), pa = new T.Vector3(), sa = new T.Vector3(1, 1, 1);
  const mats = ST.tables.map((t) => {
    const p = st.at(t.u, t.c + 0.5);
    pa.set(p.x, st.groundY, p.z);
    qa.setFromAxisAngle(new T.Vector3(0, 1, 0), RY);
    return new T.Matrix4().compose(pa, qa.clone(), sa);
  });
  khoInst(st, muon, K, 'kho/ghe_do', 6, mats);
  // ---- table dressing: solid 3-D mini set — plate of rau, cup of nước chấm,
  // đũa resting on the table (food props are not in the kho, see BAO_CAO)
  const TOP = 0.55;   // low plastic table top height
  ST.tables.forEach((t, i) => {
    const p = st.at(t.u, t.c);
    const plate = new T.Mesh(CYL(K), lam(K, 0xf2ede2));
    plate.scale.set(0.26, 0.03, 0.26);
    plate.position.set(p.x - 0.11, st.groundY + TOP + 0.015, p.z + 0.02);
    const herb = new T.Mesh(CYL(K), lam(K, 0x4a8a3a));
    herb.scale.set(0.15, 0.06, 0.15);
    herb.position.set(p.x - 0.11, st.groundY + TOP + 0.05, p.z + 0.02);
    const cup = new T.Mesh(CYL(K), lam(K, 0xc8a038));
    cup.scale.set(0.1, 0.08, 0.1);
    cup.position.set(p.x + 0.15, st.groundY + TOP + 0.04, p.z + 0.12);
    const chop = new T.Mesh(BOX(K), lam(K, 0x8a6a3a));
    chop.scale.set(0.02, 0.02, 0.26);
    chop.position.set(p.x + 0.16, st.groundY + TOP + 0.012, p.z - 0.12);
    chop.rotation.y = 0.4 + i * 0.3;
    [plate, herb, cup, chop].forEach((m) => { K.ctx.scene.add(m); st.mine.push(m); });
  });
  // ---- served bowls: hidden pool, shown for a moment when a table gets its bún chả
  st.bowl = [];
  for (let i = 0; i < 6; i++) {
    const g = new T.Group();
    const side = new T.Mesh(CYL(K), lam(K, 0xf2ede2)); side.scale.set(0.3, 0.13, 0.3);
    const top = new T.Mesh(PLN(K), new T.MeshLambertMaterial({ map: texBowl(K) }));
    top.rotation.x = -Math.PI / 2; top.scale.set(0.3, 0.3, 1); top.position.y = 0.066;
    const rim = new T.Mesh(geo(K, 'brim', (TT) => new TT.TorusGeometry(0.15, 0.022, 6, 20)), lam(K, 0xf2ede2));
    rim.rotation.x = -Math.PI / 2; rim.position.y = 0.066;
    g.add(side); g.add(top); g.add(rim); g.visible = false;
    const p = st.at(ST.tables[i].u + 0.16, ST.tables[i].c + 0.16);
    g.position.set(p.x, st.groundY + TOP + 0.065, p.z);
    K.ctx.scene.add(g); st.mine.push(g); st.bowl.push({ g, t: 0 });
  }

  // ---- order bubbles above each table: calm bowl, or angry red face when impatient
  for (let i = 0; i < 6; i++) {
    const sp = new T.Sprite(new T.SpriteMaterial({ map: texBubble(K, false), transparent: true, depthWrite: false }));
    sp.scale.set(0.85, 0.85, 1); sp.visible = false;
    const p = st.at(ST.tables[i].u + 0.15, ST.tables[i].c + 0.3);
    sp.position.set(p.x, y + 1.5, p.z);
    K.ctx.scene.add(sp); st.bub.push(sp);
  }
  // ---- golden ring showing the spot Space works at
  const ringGeo = geo(K, 'ring', (TT) => new TT.RingGeometry(0.42, 0.56, 26));
  st.ring = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85, side: T.DoubleSide }));
  st.ring.rotation.x = -Math.PI / 2; st.ring.visible = false;
  K.ctx.scene.add(st.ring); st.mine.push(st.ring);

  // world coords of every station — the studio policy bot walks these
  // standing spots: in front of the cart / at the front edge of each table set
  st.pts = {
    basket: st.at(ST.basket.u, ST.basket.c + 0.85), bun: st.at(ST.bun.u, ST.bun.c + 0.85),
    grills: ST.grill.map((g2) => st.at(g2.u, g2.c + 0.55)),
    tables: ST.tables.map((t) => st.at(t.u + 0.55, t.c + 0.55))
  };
  // fixed camera: on the road, 5.6 m from the grill, 2.2 m up, tilted 15° down —
  // Minh, the charcoal grill and all six tables fit the frame
  const cam = st.at(0, 5.6), look = st.at(0, 0.9);
  st.camY = y + 2.2;
  const dy = Math.tan(15 * Math.PI / 180) * (5.6 - 0.9);
  st.cam = { p: [cam.x, st.camY, cam.z], l: [look.x, st.camY - dy, look.z], buncha: true };
  K.ctx.freeCam = st.cam;
  K.setBeacon([]);
  // Minh starts beside the grill, facing the coals
  const g0 = st.at(0, 0), sp2 = st.at(0.7, 0.72);
  st.stand = { x: sp2.x, z: sp2.z };
  st.ry = Math.atan2(g0.x - sp2.x, g0.z - sp2.z);
  if (s) { try { pl.teleport(sp2.x, sp2.z, st.ry); } catch (e) { /* headless */ } }
  st.off = keysB(st, K);
}

// ---------------------------------------------------------------- keys
// Only Space is swallowed — arrows/WASD stay with the player so Minh walks the yard.
function keysB(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const kd = (e) => {
    if (e.code !== 'Space') return;
    e.preventDefault(); e.stopPropagation();
    if (e.repeat || st.over || st.wait > 0 || (K.ctx.state && K.ctx.state.paused)) return;
    const s = K.ctx.player && K.ctx.player.state;
    if (!s || s.dead) return;
    doAct(st, K, nearest(st, s));
  };
  window.addEventListener('keydown', kd, true);
  return () => { window.removeEventListener('keydown', kd, true); };
}
// nearest actionable station within reach, or null
function nearest(st, s) {
  const P = st.pts; let best = null, bd = 1.75;
  const test = (kind, i, p) => {
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d < bd) { bd = d; best = { kind, i }; }
  };
  test('basket', 0, P.basket); test('bun', 0, P.bun);
  P.grills.forEach((p, i) => test('grill', i, p));
  P.tables.forEach((p, i) => test('table', i, P.tables[i]));
  return best;
}
// one Space press: rule action + sound; visuals sync in tick()
function doAct(st, K, s2) {
  if (!s2 || !st.G || st.G.over) return;
  const station = { type: s2.kind, i: s2.i };
  const a = actAt(st.G, station);
  if (!a) { snd(K, 220, 180, 0.08, 0.03, 'sine'); return; }
  const ev = applyAct(st.G, a, station);
  if (a === 'place') thud(K);
  else if (a === 'pick' || a === 'serve') clack(K);
  else if (a === 'bun') snd(K, 660, 880, 0.1, 0.04, 'sine');
  if (ev && ev.ev === 'won') winFlow(st, K);
}
// the shop sign: yellow board, red border, red letters
const texSign = (K) => cvt(K, 'sign', 1024, 144, (g, w, h) => {
  g.fillStyle = '#e8b83a'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#b5352a'; g.lineWidth = 12; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = '#b5352a'; g.font = '600 84px Arial, sans-serif';   // lighter strokes: the hook on Ả stays readable
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('BÚN CHẢ', w / 2, h / 2 + 12);
});
// soft round smoke puff
const texSmoke = (K) => cvt(K, 'smoke', 64, 64, (g, w) => {
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  gr.addColorStop(0, 'rgba(230,228,222,0.85)'); gr.addColorStop(1, 'rgba(230,228,222,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
});
// order bubble: white speech bubble with a bowl of noodles + chopsticks
const texBubble = (K, angry) => cvt(K, angry ? 'bubAngry' : 'bubCalm', 128, 128, (g, w) => {
  g.clearRect(0, 0, w, w);
  g.fillStyle = angry ? '#f5e9e2' : '#f7f4ec';
  g.strokeStyle = angry ? '#c0392b' : '#5a5148'; g.lineWidth = 5;
  g.beginPath(); g.arc(64, 54, 42, 0, 7); g.fill(); g.stroke();   // bubble
  g.beginPath(); g.moveTo(52, 90); g.lineTo(64, 118); g.lineTo(74, 88); g.closePath(); g.fill(); g.stroke(); // tail
  if (angry) {   // red face + steam puffs + crossed chopsticks
    g.fillStyle = '#d84a3a'; g.beginPath(); g.arc(64, 54, 24, 0, 7); g.fill();
    g.strokeStyle = '#7a1a10'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(52, 46); g.lineTo(62, 52); g.moveTo(76, 46); g.lineTo(66, 52); g.stroke();
    g.beginPath(); g.arc(64, 66, 9, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    g.fillStyle = '#d84a3a';
    g.beginPath(); g.arc(30, 22, 6, 0, 7); g.arc(98, 22, 6, 0, 7); g.fill();
  } else {       // bowl + noodles + chopsticks
    g.fillStyle = '#3a6ea8'; g.beginPath(); g.arc(60, 56, 22, 0, Math.PI); g.fill();  // bowl
    g.fillStyle = '#f0d890'; g.beginPath(); g.ellipse(60, 54, 22, 7, 0, 0, 7); g.fill(); // noodles
    g.strokeStyle = '#c8a03a'; g.lineWidth = 3;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(50 + i * 8, 52); g.quadraticCurveTo(52 + i * 8, 42, 48 + i * 9, 34); g.stroke(); }
    g.strokeStyle = '#8a6a3a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(78, 30); g.lineTo(92, 74); g.moveTo(86, 28); g.lineTo(98, 72); g.stroke();
  }
});
// table dressing seen from above: woven mat, herb plate (mẹt), nước chấm, đũa
const texSet = (K) => cvt(K, 'set', 128, 128, (g, w) => {
  g.clearRect(0, 0, w, w);
  g.fillStyle = '#c49a58'; g.beginPath(); g.arc(64, 64, 40, 0, 7); g.fill();
  g.strokeStyle = '#a37a3e'; g.lineWidth = 2;
  for (let i = -3; i <= 3; i++) {
    const hh = Math.sqrt(Math.max(0, 1600 - i * i * 81));
    g.beginPath(); g.moveTo(64 + i * 9, 64 - hh); g.lineTo(64 + i * 9, 64 + hh); g.stroke();
  }
  g.fillStyle = '#7ab55a';
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9; g.beginPath();
    g.ellipse(52 + Math.cos(a) * 12, 50 + Math.sin(a) * 12, 8, 5, a, 0, 7); g.fill();
  }
  g.fillStyle = '#4a8a3a';
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; g.beginPath(); g.arc(52 + Math.cos(a) * 7, 50 + Math.sin(a) * 7, 4, 0, 7); g.fill(); }
  g.fillStyle = '#e8e2d0'; g.beginPath(); g.arc(92, 88, 12, 0, 7); g.fill();
  g.fillStyle = '#8a5a2a'; g.beginPath(); g.arc(92, 88, 8, 0, 7); g.fill();
  g.fillStyle = '#d84a3a'; g.beginPath(); g.arc(95, 85, 3, 0, 7); g.fill();   // chili
  g.strokeStyle = '#8a6a3a'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(28, 94); g.lineTo(56, 102); g.moveTo(28, 100); g.lineTo(56, 108); g.stroke();
});
// a bowl of bún chả seen from above: noodles, golden char, rau, nước chấm
const texBowl = (K) => cvt(K, 'bowlTop', 128, 128, (g, w) => {
  g.fillStyle = '#f2ede2'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.fillStyle = '#f0d890'; g.beginPath(); g.arc(64, 64, 48, 0, 7); g.fill();
  g.strokeStyle = '#d8bc70'; g.lineWidth = 3;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(64, 66, 12 + i * 8, 0.3, 2.7); g.stroke(); }
  g.fillStyle = '#9a5a28';
  for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(48 + i * 15, 48, 11, 6, 0.4, 0, 7); g.fill(); }
  g.fillStyle = '#7a4a2a';
  for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(50 + i * 13, 50, 9, 5, 0.4, 0, 7); g.fill(); }
  g.fillStyle = '#4a8a3a';
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.5; g.beginPath(); g.arc(64 + Math.cos(a) * 30, 80 + Math.sin(a) * 10, 5, 0, 7); g.fill(); }
});

// ---------------------------------------------------------------- part 4: customers, fx, flow
const SHIRT = { 'Dân văn phòng': 0x5a7fb5, 'Bác xe ôm': 0x8a9a5b, 'Khách Tây': 0xf0e8d8 };
const GATE = 6.4;   // customers walk in from behind the camera, up the road
const SEAT = 0.42;  // ghe_do stool seat height
const SIT_Y = SEAT - 0.83;   // body drop when seated (33_crowd pho_tau pattern)

function spawnCust(st, K, i, kind) {
  const T = K.THREE, t = ST.tables[i];
  let g = null;
  try { g = (K.realPerson && K.realPerson(SHIRT[kind] || 0x8a8a8a, kind)) || null; } catch (e) { g = null; }
  if (!g) g = new T.Group();
  const from = st.at(t.u * 0.45, GATE), to = st.at(t.u, t.c + 0.5);   // the red stool
  g.position.set(from.x, st.groundY, from.z);
  g.rotation.order = 'YXZ';
  K.ctx.scene.add(g);
  st.cust.push({ g, i, kind, from, to, state: 'walk', t: 0, cheer: 0, jit: 0 });
}
// sit down on the stool: drop the body, face the table, tell the cast rig
function sitDown(st, K, cu) {
  const g2 = cu.g, t = ST.tables[cu.i];
  cu.state = 'sit';
  g2.position.set(cu.to.x, st.groundY + SIT_Y, cu.to.z);
  const f = st.at(t.u, t.c - 0.2);
  g2.rotation.y = Math.atan2(f.x - cu.to.x, f.z - cu.to.z);
  cu.face = g2.rotation.y;
  try { K.castSit(g2, true); } catch (e) { /* headless */ }
}
function leaveCust(st, K, i, cheer) {
  for (const cu of st.cust) if (cu.i === i && cu.state !== 'leave') {
    try { K.castSit(cu.g, false); K.castWave && K.castWave(cu.g, false); } catch (e) { /* headless */ }
    cu.g.position.y = st.groundY;
    cu.from = { x: cu.g.position.x, z: cu.g.position.z };
    cu.to = st.at(ST.tables[i].u * 0.45, GATE);
    cu.t = 1; cu.state = 'leave'; cu.cheer = cheer ? 0.7 : 0;
  }
}
function stepCust(st, K, h) {
  for (let n = st.cust.length - 1; n >= 0; n--) {
    const cu = st.cust[n], g2 = cu.g;
    if (cu.state === 'walk') {
      cu.t += h * 0.45;
      if (cu.t >= 1) { cu.t = 1; sitDown(st, K, cu); continue; }
      g2.position.set(cu.from.x + (cu.to.x - cu.from.x) * cu.t, st.groundY, cu.from.z + (cu.to.z - cu.from.z) * cu.t);
      g2.rotation.y = Math.atan2(cu.to.x - cu.from.x, cu.to.z - cu.from.z);
    } else if (cu.state === 'sit') {
      const cell = st.G && st.G.tables[cu.i];
      if (!cell) { leaveCust(st, K, cu.i, false); continue; }
      g2.rotation.y = cu.face;   // stay seated, facing the table
      if (cell.red) {   // impatient: trembling on the stool, waving a hand (bubble turns angry)
        if (!cu.waved) { cu.waved = true; try { K.castWave && K.castWave(g2, true); } catch (e) { /* headless */ } }
        cu.jit += h * 26;
        g2.position.set(cu.to.x + Math.sin(cu.jit) * 0.03, st.groundY + SIT_Y, cu.to.z + Math.cos(cu.jit * 1.3) * 0.02);
      } else {
        if (cu.waved) { cu.waved = false; try { K.castWave && K.castWave(g2, false); } catch (e) { /* headless */ } }
        g2.position.set(cu.to.x, st.groundY + SIT_Y, cu.to.z);
      }
    } else {   // leave
      if (cu.cheer > 0) { cu.cheer -= h; g2.position.y = st.groundY + Math.abs(Math.sin(cu.cheer * 14)) * 0.1; }
      cu.t -= h * 0.55;
      if (cu.t <= 0) { K.ctx.scene.remove(g2); st.cust.splice(n, 1); continue; }   // cast disposes the gone body
      g2.position.x = cu.to.x + (cu.from.x - cu.to.x) * cu.t;
      g2.position.z = cu.to.z + (cu.from.z - cu.to.z) * cu.t;
      g2.rotation.y = Math.atan2(cu.to.x - cu.from.x, cu.to.z - cu.from.z);
    }
  }
}
// one smoke/steam puff from the pool
function puff(st, u, c, h0, dark, big) {
  const s = st.smoke.find((x) => x.life <= 0); if (!s) return;
  s.life = 1.5; s.u = u; s.c = c; s.h = h0; s.big = big || 1;
  const p = st.at(u, c);
  s.sp.position.set(p.x, st.groundY + h0, p.z);
  s.sp.material.color.setHex(dark ? 0x4a4744 : 0xe9e6de);
  s.sp.visible = true;
}
// served bowls fade out after a moment
function stepBowls(st, h) {
  for (const b of (st.bowl || [])) {
    if (b.t <= 0) continue;
    b.t -= h;
    if (b.t <= 0) b.g.visible = false;
  }
}
function stepSmoke(st, h) {
  for (const s of st.smoke) {
    if (s.life <= 0) continue;
    s.life -= h;
    if (s.life <= 0) { s.sp.visible = false; continue; }
    s.h += h * 0.55;
    const k = (1.5 - s.life) / 1.5, sz = (0.62 + k * 1.15) * s.big;
    s.sp.position.y = st.groundY + s.h;
    s.sp.scale.set(sz, sz, 1);
    s.sp.material.opacity = 0.78 * (1 - k) * Math.min(1, k * 6);
  }
}

// rule events -> sound, people, smoke
function onEv(e, st, K) {
  if (e.ev === 'spawn') spawnCust(st, K, e.i, e.kind);
  else if (e.ev === 'bell') bell(K);                                   // golden: ready to pick
  else if (e.ev === 'burnt') {
    const g = ST.grill[e.i];
    puff(st, g.u, g.c, 0.95, true, 1.25);   // right off the coals
    snd(K, 300, 110, 0.35, 0.05, 'sawtooth');
  } else if (e.ev === 'red') snd(K, 520, 420, 0.18, 0.05, 'triangle'); // impatient customer
  else if (e.ev === 'lost') { leaveCust(st, K, e.i, false); snd(K, 330, 220, 0.25, 0.05, 'triangle'); }
  else if (e.ev === 'served') {
    leaveCust(st, K, e.i, true);
    const b = st.bowl && st.bowl[e.i]; if (b) { b.t = 1.4; b.g.visible = true; }
  }
  else if (e.ev === 'timeout') loseFlow(st, K);
  else if (e.ev === 'won') winFlow(st, K);
}
function winFlow(st, K) {
  st.wonT = 0.001;
  chord(K); laugh(K);
  K.cue('Đủ 12 bàn!', 'All 12 tables!', '#ffd166', 1.6, 2);
  // Cô Hạnh comes back and stands by the grill, hands on hips
  const T = K.THREE;
  let g = null;
  try { g = (K.realPerson && K.realPerson(undefined, 'Cô Hạnh')) || null; } catch (e) { g = null; }
  if (g) {
    const p = st.at(3.5, 0.75);
    g.position.set(p.x, st.groundY, p.z);
    g.rotation.order = 'YXZ';
    const ps = K.ctx.player && K.ctx.player.state;
    const pp = ps && !ps.dead ? ps : st.at(0, 0.8);
    g.rotation.y = Math.atan2(pp.x - p.x, pp.z - p.z);
    K.ctx.scene.add(g); st.mine.push(g); st.han = g;
  }
}
function loseFlow(st, K) {
  sad(K);
  K.toast('Khách bỏ đi hết rồi! Làm lại nào!', 'All the customers left! One more round!', '#d84a3a');
  st.cust.slice().forEach((cu) => leaveCust(st, K, cu.i, false));
  st.wait = 2.0;   // play again on the spot, no quest reload
}

// every frame: grill meat, bubbles, fan, ring, hand tag — all read straight from st.G
function syncVis(st, K, h) {
  const G = st.G;
  G.grills.forEach((g2, i) => {
    const m = st.meat[i];
    if (!g2) { m.g.visible = false; return; }
    m.g.visible = true;
    m.mat.color.setHex(g2.burnt ? 0x1c1a18 : (g2.age >= GRILL_COOK ? 0x9a5a28 : 0xe8968c));
  });
  G.tables.forEach((c, i) => {
    const sp = st.bub[i];
    if (!c) { sp.visible = false; return; }
    sp.visible = true;
    const want = texBubble(K, !!c.red);
    if (sp.material.map !== want) { sp.material.map = want; sp.material.needsUpdate = true; }
  });
  st.fanDisc.rotation.y += h * 13;
  // golden ring on the station Space works at
  const ps = K.ctx.player && K.ctx.player.state;
  const n = ps && !ps.dead && !st.over ? nearest(st, ps) : null;
  if (n) {
    const p = n.kind === 'basket' ? st.pts.basket : n.kind === 'bun' ? st.pts.bun
      : n.kind === 'grill' ? st.pts.grills[n.i] : st.pts.tables[n.i];
    st.ring.visible = true;
    st.ring.position.set(p.x, st.groundY + 0.07, p.z);
    const k = 1 + Math.sin(st.time * 6) * 0.1;
    st.ring.scale.set(k, k, 1);
    st.ring.material.opacity = 0.6 + 0.25 * Math.sin(st.time * 6);
  } else st.ring.visible = false;
  // what's in hand, floating over Minh's head
  const hand = G.hand;
  const want2 = !hand ? null : hand === 'thit' ? 'Thịt sống' : hand.bun ? 'Chả + bún' : 'Chả';
  let tg = null;
  if (want2) {
    tg = st.tags[want2];
    if (!tg) { try { tg = (K.tag && K.tag(want2)) || null; } catch (e) { tg = null; } if (tg) st.tags[want2] = tg; }
  }
  for (const k2 in st.tags) st.tags[k2].visible = st.tags[k2] === tg;
  if (tg && ps && !ps.dead) tg.position.set(ps.x, st.groundY + 2.12, ps.z);
}
// keep Minh inside the yard
function clampYard(st, K) {
  const ps = K.ctx.player && K.ctx.player.state;
  if (!ps || ps.dead) return;
  const f = st.f;
  const dx = ps.x - f.x, dz = ps.z - f.z;
  const u = dx * f.ux + dz * f.uz, c = dx * f.cx + dz * f.cz;
  const cu = Math.max(-4.3, Math.min(4.3, u)), cc = Math.max(-0.85, Math.min(3.8, c));
  if (cu !== u || cc !== c) {
    try { K.ctx.player.teleport(f.x + f.ux * cu + f.cx * cc, f.z + f.uz * cu + f.cz * cc, ps.heading); } catch (e) { /* headless */ }
  }
}

// studio autopilot (mission.py): policy bot keyed on def.type ch11_buncha.
// Walks st.pts and taps Space with the same reach rule as nearest(); a small
// state machine over st.hand + st.grills pipelines all three grills.
function bunchaBot(c, o) {
  const P = window.PILOT;
  const st = window.__cur && window.__cur().st;          // c.st is a view object here, not the buncha state
  const G = st && st.G;                                   // live game state lives on st.G
  if (!P || !G || st.over || G.over) { P && P.relAll(); return; }
  const p = P.pos(), pts = st.pts, hand = G.hand;
  const d = (q) => Math.hypot(p.x - q.x, p.z - q.z);
  const ripe = G.grills.findIndex((g) => g && g.age >= GRILL_COOK && !g.burnt);
  const burnt = G.grills.findIndex((g) => g && g.burnt);
  const free = G.grills.findIndex((g) => !g);
  let tgt = null;
  if (hand && hand.cha && hand.bun) {          // bowl in hand -> lowest-pat calling table
    let bi = -1, bp = 1e9;
    G.tables.forEach((t2, i) => { if (t2 && t2.pat > 1 && t2.pat < bp) { bp = t2.pat; bi = i; } });
    if (bi >= 0) tgt = pts.tables[bi];
  }
  if (!tgt && ripe >= 0) tgt = pts.grills[ripe];                       // pick cooked
  if (!tgt && burnt >= 0 && (!hand || hand === 'thit')) tgt = pts.grills[burnt];   // clear burnt
  if (!tgt && hand === null) tgt = pts.basket;                         // grab raw meat
  if (!tgt && hand === 'thit') tgt = free >= 0 ? pts.grills[free] : pts.basket;
  if (!tgt && hand && hand.cha && !hand.bun) tgt = pts.bun;            // noodles
  if (!tgt) { P.relAll(); return; }
  // standing spots are tiny (yard clamp + colliders make pure-pursuit walking
  // unreliable here), so the bot hops straight onto each spot — the same
  // teleport primitive the studio shot-stager uses — and taps Space there.
  if (d(tgt) > 0.15) {   // stand ON the spot: spots are ~0.45 m apart, nearest() must resolve to tgt
    const ang = Math.atan2(tgt.x - p.x, tgt.z - p.z);
    const pl = (window.GH && window.GH.player) || (c && c.ctx && c.ctx.player);
    let ok = false;
    try { pl.teleport(tgt.x, tgt.z, ang); ok = true; } catch (e) { ok = false; }
    if (!ok) { P.hold('ArrowUp', 0); P.hold('ArrowDown', 0); P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0); P.drive(tgt, 6.5, 0.9); return; }
  } else { P.hold('ArrowUp', 0); P.hold('ArrowDown', 0); P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0); }
  st.polF = (st.polF || 0) + 1;
  if (st.polF % 12 === 1) P.tap('Space');                              // ~5 taps/s until act lands
}

export function tick(h, st, def, K) {
  if (st && !st.pol && typeof window !== 'undefined' && window.PILOT && window.PILOT.policy) {
    st.pol = 1; window.PILOT.policy.ch11_buncha = bunchaBot;
  }
  if (!st || !st.G || st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G; st.time += h;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  if (st.wonT > 0) {   // win pose: Cô Hạnh arrives, everyone cheers, then the story wins
    st.wonT += h;
    stepCust(st, K, h); stepSmoke(st, h); stepBowls(st, h); syncVis(st, K, h);
    if (st.wonT > 1.6) { st.over = true; if (st.off) st.off(); st.off = () => {}; K.succeed(); return; }
    return;
  }
  if (st.wait > 0) {   // lost: customers leave, then a fresh round on the spot
    st.wait -= h;
    stepCust(st, K, h); stepSmoke(st, h); stepBowls(st, h);
    if (st.wait <= 0) st.G = newGame();
    return;
  }
  const evs = stepRules(h, G);
  for (const e of evs) onEv(e, st, K);
  if (st.over) return;
  stepCust(st, K, h); stepSmoke(st, h); stepBowls(st, h); syncVis(st, K, h); clampYard(st, K);
  // ambient smoke: sizzling meat, dark puffs from burnt cha, steam off the noodles
  st.smkT = (st.smkT || 0) - h;
  if (st.smkT <= 0) {
    st.smkT = 0.35;
    const bi = G.grills.findIndex((g2) => g2 && g2.burnt);
    const mi = G.grills.findIndex((g2) => g2);
    if (bi >= 0) puff(st, ST.grill[bi].u, ST.grill[bi].c, 0.95, true, 1.15);
    else if (mi >= 0) puff(st, ST.grill[mi].u, ST.grill[mi].c, 0.92, false, 0.85);
    else { puff(st, 0, ST.grill[1].c, 0.88, false, 0.6); puff(st, -0.15, ST.grill[1].c - 0.12, 0.8, true, 0.5); }   // coals always smoking
  }
  st.stmT = (st.stmT || 0) - h;
  if (st.stmT <= 0) { st.stmT = 0.8; puff(st, ST.bun.u, ST.bun.c + 0.25, 0.62, false, 0.55); }
}
// one line at the bottom of the screen, changed only when the step changes
function stepLine(st, en) {
  if (typeof document === 'undefined' || !document.body || !st || st.over || !st.G || !st.G.grills) return;
  if (!st.elStep) {
    st.elStep = document.createElement('div');
    st.elStep.id = 'bc-step';
    st.elStep.style.cssText = 'position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:30;pointer-events:none;background:rgba(10,12,20,.84);color:#fff;border:1px solid #ffd166;border-radius:10px;padding:10px 18px;font:700 19px system-ui;white-space:nowrap;';
    document.body.appendChild(st.elStep);
  }
  const s = nextStep(st.G)[en ? 1 : 0];
  if (st.elStep.textContent !== s) st.elStep.textContent = s;
}
export function hud(st, def, en) {
  stepLine(st, en);
  const G = (st && st.G) || { won: 0, lost: 0, t: 0 };
  const left = Math.max(0, TIME - G.t);
  return {
    prog: en ? 'Served ' + G.won + '/' + NEED + ' · lost ' + G.lost + '/' + LOSE + ' · ' + left.toFixed(0) + 's'
      : 'Phục vụ ' + G.won + '/' + NEED + ' · Mất ' + G.lost + '/' + LOSE + ' · còn ' + left.toFixed(0) + 's',
    bar: G.won / NEED
  };
}
export function end(st, def, K) {
  st.over = true; st.alive = false; if (st.off) st.off(); st.off = () => {};
  if (st.elStep) { st.elStep.remove(); st.elStep = null; }
  if (K.ctx.freeCam && K.ctx.freeCam.buncha) K.ctx.freeCam = null;
  for (const m of (st.mine || [])) if (m.parent) m.parent.remove(m);
  for (const s of (st.smoke || [])) if (s.sp.parent) s.sp.parent.remove(s.sp);
  for (const b of (st.bub || [])) if (b.parent) b.parent.remove(b);
  for (const cu of (st.cust || [])) if (cu.g.parent) cu.g.parent.remove(cu.g);   // cast disposes them
  const ps = K.ctx.player && K.ctx.player.state;   // home, unless he fainted or walked off already
  if (st.back && ps && !ps.dead && st.stand && Math.hypot(ps.x - st.stand.x, ps.z - st.stand.z) < 4) {
    try { K.ctx.player.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ }
  }
  st.mine = []; st.smoke = []; st.bub = []; st.meat = []; st.cust = []; st.tags = {}; st.han = null; st.G = null; st.bowl = [];
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troBuncha = { init, tick, hud, key: () => false, end };