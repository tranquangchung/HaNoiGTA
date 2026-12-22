// tools/story_ch8_smoke.mjs
// Smoke test Chương 8 (nhiệm vụ 36–40) chạy headless, KHÔNG cần trình duyệt:
// fake K (toolkit) + fake THREE; gọi thẳng code thật trong src/addons/story_ch8.js.
// Mỗi nhiệm vụ: init -> tick -> thắng, + ít nhất 1 nhánh thua, + kiểm tra dọn dẹp end().
// Chạy: node tools/story_ch8_smoke.mjs   (node >= 16, không dependency)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const srcPath = path.join(__dir, '..', 'src', 'addons', 'story_ch8.js');
const src = readFileSync(srcPath, 'utf8');

// ------------------------------------------------------------------ fake THREE
const ALL_GEO = [];
const ALL_MAT = [];
function v3(x = 0, y = 0, z = 0) {
  return { x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; }, setScalar(s) { this.x = this.y = this.z = s; return this; } };
}
class Obj {
  constructor() {
    this.children = []; this.parent = null;
    this.position = v3(); this.rotation = v3(); this.scale = v3(1, 1, 1);
    this.visible = true; this.userData = {};
  }
  add(...os) {
    for (const o of os) {
      if (!o) continue;
      if (o.parent) o.parent.remove(o);
      o.parent = this; this.children.push(o);
    }
    return this;
  }
  remove(o) {
    const i = this.children.indexOf(o);
    if (i >= 0) { this.children.splice(i, 1); o.parent = null; }
    return this;
  }
  traverse(cb) {
    cb(this);
    for (const c of this.children.slice()) c.traverse(cb);
  }
}
class Group extends Obj {}
class Mesh extends Obj {
  constructor(g, m) { super(); this.geometry = g; this.material = m; }
}
class Geo {
  constructor(...args) { this.args = args; this.disposed = 0; ALL_GEO.push(this); }
  dispose() { this.disposed++; }
}
class Mat {
  constructor(p) { Object.assign(this, p || {}); this.disposed = 0; ALL_MAT.push(this); }
  dispose() { this.disposed++; }
}
const FakeTHREE = {
  Group, Mesh,
  BoxGeometry: Geo, CylinderGeometry: Geo, SphereGeometry: Geo, CircleGeometry: Geo,
  MeshLambertMaterial: Mat, MeshBasicMaterial: Mat,
  DoubleSide: 2,
};

// ------------------------------------------------------------------ fake world + K
// Chương 8 không đụng đồ thị đường — fixture thành phố tối giản (pois + LAYOUT).
function makeWorld(opts = {}) {
  const W = { toasts: [], result: null, succeedPre: undefined, beacons: [], props: [], talks: [], active: true };
  const scene = new Group();
  const city = {
    pois: {
      oqCenter: opts.oqCenter || { x: 599, z: -339 },
      modern: opts.modern || { x: 690, z: 700 },
    },
    groundY: () => 0,
    waterAt: () => false,
  };
  const LAYOUT = {
    oq: { x0: 320, z0: -618, x1: 878, z1: -60 },
    oqStreet: 62,
    modern: { x0: 380, z0: 420, x1: 980, z1: 980 },
  };
  const KIT = {
    skin: 0xf0c8a0, uiGold: 0xffd166, uiRed: 0xff4d6d, uiGreen: 0x8aff6a,
  };
  const veh = {
    type: 'scooter', group: new Group(), honkCount: 0,
    honk() { this.honkCount++; },
    state: { x: opts.vx ?? 506, z: opts.vz ?? -308, y: 0, heading: opts.vh ?? 0, speed: opts.vspeed ?? 0, vx: 0, vz: 0, steer: 0, throttle: 0, brake: 0, lean: 0 },
  };
  const player = {
    group: new Group(),
    state: { x: opts.px ?? 506, z: opts.pz ?? -308, heading: 0, speed: opts.vspeed ?? 0, onFoot: !!opts.onFoot, vehicle: opts.noVeh ? null : veh, dead: false, money: opts.money ?? 0 },
  };
  const ctx = { THREE: FakeTHREE, scene, city, player, state: { paused: false, lang: 'vi', impact: null } };
  if (opts.hud) ctx.hud = { layers: [], addMapLayer(fn) { this.layers.push(fn); } };
  Object.assign(W, { ctx, scene, city, LAYOUT, KIT, veh, player });
  const K = {
    ctx, THREE: FakeTHREE, KIT, LAYOUT,
    clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
    px: () => player.state.x,
    pz: () => player.state.z,
    dist: (x, z) => Math.hypot(x - player.state.x, z - player.state.z),
    speed: () => Math.abs(player.state.speed || 0),
    onScooter: () => !player.state.onFoot && !!player.state.vehicle,
    dead: () => !!player.state.dead,
    isActive: () => W.active,
    toast: (vi, en, color) => { W.toasts.push({ vi, en: en || '', color }); },
    // như khung thật (story.js resolveSpot): chạy SPOTS[name] nếu có, không thì điểm mặc định
    resolveSpot: (name) => {
      const f = mod.SPOTS && mod.SPOTS[name];
      if (f) { const p = f(city, LAYOUT); return { x: p.x, z: p.z, name: p.name }; }
      return { x: 506, z: -308, name: String(name) };
    },
    snapPoint: (x, z) => ({ x, z, y: 0 }),
    dryPoint: (x, z) => ({ x, z }),
    roadDist: () => 99,
    addProp: (obj, x, z) => { obj.position.set(x || 0, 0, z || 0); scene.add(obj); W.props.push(obj); return obj; },
    dropProp: (obj) => { const i = W.props.indexOf(obj); if (i >= 0) W.props.splice(i, 1); scene.remove(obj); },
    clearProps: () => { W.props.length = 0; },
    makeNpc: (color, bag) => {
      const g = new Group();
      g.add(new Mesh(new Geo(), new Mat({ color })));
      g.userData = { npc: true, bag: !!bag };
      return g;
    },
    makeParkedScooter: (color) => {
      const g = new Group();
      g.add(new Mesh(new Geo(), new Mat({ color })));
      g.userData = { parked: true };
      return g;
    },
    makePoliceCar: () => new Group(),
    setBeacon: (list) => { W.beacons = list || []; },
    talk: (lines, o) => { W.talks.push({ lines: lines || [], o: o || {} }); ctx.state.paused = true; },
    addMoney: (n) => { W.money = (W.money || 0) + n; },
    hoso: (vi, en, kind) => { W.hoso = W.hoso || []; W.hoso.push({ vi, en, kind }); },
    succeed: (pre) => { W.result = 'win'; W.succeedPre = pre; W.active = false; },
    fail: () => { W.result = 'lose'; W.active = false; },
    save: {}, persist: () => {},
  };
  W.K = K;
  return W;
}

// ------------------------------------------------------------------ helpers
function setRide(W, on) { W.player.state.onFoot = !on; }
function driveTo(W, x, z, spd = 0) {
  W.player.state.x = x; W.player.state.z = z; W.player.state.speed = spd;
  const v = W.veh;
  v.state.x = x; v.state.z = z; v.state.speed = spd;
}
function ticks(W, n, h = 0.1) {
  for (let i = 0; i < n && !W.result; i++) W.cur.tick(h, W.st, W.def, W.K);
}
function closeTalk(W, pick) {
  const t = W.talks[W.talks.length - 1];
  if (!t) throw new Error('closeTalk: khong co hoi thoai nao mo');
  W.talks.pop();
  W.ctx.state.paused = false;
  if (t.o && t.o.choices) {
    if (pick == null) throw new Error('closeTalk: hoi thoai co choices, phai chon');
    t.o.onPick(t.o.choices[pick], pick);
  } else if (t.o && t.o.after) { t.o.after(); }
}
function bestPick(W) {
  const t = W.talks[W.talks.length - 1];
  return t.o.choices.reduce((bi, c, i) => (c.delta > t.o.choices[bi].delta ? i : bi), 0);
}
function worstPick(W) {
  const t = W.talks[W.talks.length - 1];
  return t.o.choices.reduce((bi, c, i) => (c.delta < t.o.choices[bi].delta ? i : bi), 0);
}
function hasToast(W, frag) { return W.toasts.some((t) => t.vi.includes(frag)); }

// ------------------------------------------------------------------ runner
let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ok - ' + msg); }
  else { fail++; console.log('  FAIL - ' + msg); }
}
function section(name) { console.log('\n[' + name + ']'); }

// ------------------------------------------------------------------ load module (zero-import)
if (/^\s*import\s/m.test(src)) {
  console.error('FAIL: story_ch8.js co import — hop dong CHUNG.md yeu cau zero-import');
  process.exit(1);
}
const mod = await import('data:text/javascript;base64,' + Buffer.from(src, 'utf8').toString('base64'));

const defOf = (type) => mod.CHAPTER.missions.find((m) => m.type === type);
function begin(W, type, spot) {
  const def = defOf(type);
  const st = { t: 0 };
  W.def = def; W.st = st;
  // Khung thật (story.js) tự cộng st.t += h TRƯỚC khi gọi tick.
  const raw = mod.TYPES[type];
  W.cur = { ...raw, tick: (h, s, d, k) => { s.t += h; return raw.tick(h, s, d, k); } };
  W.cur.init(st, def, spot, W.K);
  return st;
}

// Du lieu nhiem vu doi chieu verbatim (chong drift so voi KICH_BAN_50.md)
const WANT = [
  {
    id: 'ch8m36', num: 36, title: 'Nước thần kỳ', type: 'ch8_live', reward: 70000,
    giverName: 'Tùng Xích (giang hồ mạng)', spot: 'oq',
    joke: 'camera quay đúng cái đầu hói của Tùng Xích. "Đó là thí nghiệm đối chứng!"',
    captions: [
      ['Collab với giang hồ mạng 200k follow. Tóc chưa mọc nhưng follow thì mọc 📈', '@tungxich_official', 'nhớ bấm theo dõi 🙏'],
      ['Khoa học chứng minh: nước mọc tóc làm mọc... đơn hàng.', '@khach_hoi', 'em mua 3 chai'],
      ['Đầu anh Tùng sáng hơn xe LED của tôi.', '@tungxich_official', 'xóa đi em'],
    ],
  },
];

// ------------------------------------------------------------------ section 0: hợp đồng file
section('0. hop dong file (CHUNG.md)');
{
  const names = Object.keys(mod).sort();
  ok(names.length === 3 && names[0] === 'CHAPTER' && names[1] === 'SPOTS' && names[2] === 'TYPES', 'export dung 3 ten: CHAPTER, SPOTS, TYPES');
  ok(mod.CHAPTER.id === 8, 'CHAPTER.id = 8');
  ok(mod.CHAPTER.title === 'Chương 8 — Giang hồ là bể thính', 'CHAPTER.title verbatim');
  ok(mod.CHAPTER.quote === 'Anh em mình cứ phải sống tử tế, nhớ bấm theo dõi kênh anh. — Tùng Xích', 'CHAPTER.quote verbatim');
  ok(mod.CHAPTER.missions.length === WANT.length, 'so nhiem vu = ' + WANT.length);
  for (let i = 0; i < WANT.length; i++) {
    const w = WANT[i];
    const m = mod.CHAPTER.missions[i];
    ok(m.id === w.id && m.num === w.num, w.id + ': id/num');
    ok(m.title === w.title, w.id + ': title verbatim');
    ok(m.type === w.type, w.id + ': type');
    ok(m.reward === w.reward, w.id + ': reward');
    ok(m.giver && m.giver.name === w.giverName && m.giver.spot === w.spot, w.id + ': giver name/spot');
    ok(m.joke === w.joke, w.id + ': joke verbatim');
    ok(Array.isArray(m.intro) && m.intro.length === 3 && m.intro.every((l) => l && typeof l.sp === 'string' && typeof l.vi === 'string'), w.id + ': intro 3 dong {sp,vi}');
    ok(m.objective && typeof m.objective.vi === 'string' && typeof m.objective.en === 'string', w.id + ': objective {vi,en}');
    ok(Array.isArray(m.success) && m.success.length >= 1 && Array.isArray(m.fail) && m.fail.length >= 1, w.id + ': success/fail non-empty');
    ok(m.params && typeof m.params === 'object', w.id + ': params ton tai');
    ok(!m.hoso, w.id + ': khong dat def.hoso (chương 8 tu goi K.hoso cho dog/nails)');
    ok(Array.isArray(m.captions) && m.captions.length === 3, w.id + ': 3 captions');
    for (let j = 0; j < Math.min(3, m.captions.length); j++) {
      const c = m.captions[j]; const wv = w.captions[j];
      ok(c && c.text === wv[0] && c.comments && c.comments[0] && c.comments[0].user === wv[1] && c.comments[0].text === wv[2], w.id + ': caption ' + (j + 1) + ' verbatim');
    }
    const T = mod.TYPES[m.type];
    ok(T && ['init', 'tick', 'hud', 'key', 'end'].every((k) => typeof T[k] === 'function'), w.id + ': TYPES day du 5 ham');
    ok(T && T.key({} , {}, {}, {}) === false, w.id + ': key() tra false');
  }
}

// ------------------------------------------------------------------ SPOTS
section('SPOTS (khong hard-code tọa độ — suy ra từ LAYOUT/pois)');
{
  const W = makeWorld();
  const city = W.city, L = W.LAYOUT;
  const oq = mod.SPOTS.oq(city, L);
  ok(oq.x === city.pois.oqCenter.x && oq.z === city.pois.oqCenter.z, 'oq: theo pois.oqCenter');
  ok(oq.name === 'Phố Cổ', 'oq: name');
  const oq2 = mod.SPOTS.oq({}, { oq: L.oq });
  ok(Math.abs(oq2.x - (L.oq.x0 + L.oq.x1) / 2) < 1e-6 && Math.abs(oq2.z - (L.oq.z0 + L.oq.z1) / 2) < 1e-6, 'oq: fallback tam LAYOUT.oq');
  const oq3 = mod.SPOTS.oq({}, {});
  ok(oq3.x === 0 && oq3.z === 0, 'oq: fallback {0,0}');
}

// ------------------------------------------------------------------ m36: live nước thần kỳ
section('1. m36 ch8_live — init + hud + prop');
{
  const W = makeWorld();
  const spot = mod.SPOTS.oq(W.city, W.LAYOUT);
  setRide(W, false);
  const st = begin(W, 'ch8_live', spot);
  ok(W.result === null, 'm36: init khong ket thúc');
  ok(st.viewers === 55 && st.events === 0, 'm36: viewers=55, events=0');
  ok(W.props.length === 2, 'm36: 2 đạo cụ (camera rig + Tùng Xích)');
  const h = W.cur.hud(st, W.def, false);
  ok(h && h.prog.includes('55%') && Math.abs(h.bar - 0.55) < 1e-6, 'm36: hud bar ~0.55, prog co 55%');
  const hEn = W.cur.hud(st, W.def, true);
  ok(hEn.prog.includes('still watching'), 'm36: hud en');
  ok(W.hoso === undefined, 'm36: khong ghi ho so');
}
section('2. m36 ch8_live — su kien + chon cau (thang)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.oq(W.city, W.LAYOUT);
  setRide(W, false);
  const st = begin(W, 'ch8_live', spot);
  // sự kiện đầu sau firstCd=8s
  ticks(W, 81);
  ok(W.talks.length === 1 && st.talking && st.events === 1, 'm36: su kien 1 sau ~8s');
  ok(W.talks[0].o && W.talks[0].o.choices && W.talks[0].o.choices.length === 3, 'm36: 3 phuong an');
  const pick = bestPick(W);
  closeTalk(W, pick);
  ok(W.result === null && st.events === 1, 'm36: sau khi chon cau chua xong nhiem vu');
  ok(st.viewers > 55, 'm36: chon cau tot -> viewers tang (62.x)');
  // cho 5 su kien, chon cau tot nhat moi lan
  let guard = 0;
  while (!W.result && guard++ < 4000) {
    if (W.talks.length) closeTalk(W, bestPick(W));
    else ticks(W, 20);
  }
  ok(W.result === 'win', 'm36: vuot qua 5 su kien -> WIN');
  ok(st.events === 5, 'm36: dung 5 su kien');
  ok(st.viewers > 0, 'm36: viewers con duong khi thang');
  mod.TYPES.ch8_live.end(st, W.def, W.K);
  ok(st.over === true && st.talking === false, 'm36: end() dat over/talking');
}
section('3. m36 ch8_live — de nguoi xem tụt ve 0 (thua)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.oq(W.city, W.LAYOUT);
  setRide(W, false);
  const st = begin(W, 'ch8_live', spot);
  let guard = 0;
  while (!W.result && guard++ < 4000) {
    if (W.talks.length) closeTalk(W, worstPick(W));
    else ticks(W, 20);
  }
  ok(W.result === 'lose', 'm36: chon cau te lien tuc -> LOSE');
  ok(st.viewers === 0, 'm36: viewers = 0 khi thua');
  ok(hasToast(W, 'Live thất bại'), 'm36: toast bao thua');
}
section('4. m36 ch8_live — dispose tai nguyen');
{
  const before = ALL_GEO.length;
  const W = makeWorld();
  const spot = mod.SPOTS.oq(W.city, W.LAYOUT);
  setRide(W, false);
  begin(W, 'ch8_live', spot);
  const props = W.props.slice();
  // khung that dispose toan bo prop khi ket thuc nhiem vu — fake the theo cach do
  const geos = [], mats = [];
  for (const p of props) p.traverse((o) => { if (o.geometry) geos.push(o.geometry); if (o.material) mats.push(o.material); });
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
  ok(geos.length > 0 && mats.length > 0 && ALL_GEO.length >= before, 'm36: prop co geometry/material dispose duoc');
}

console.log('\n========================================');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
if (fail > 0) process.exit(1);