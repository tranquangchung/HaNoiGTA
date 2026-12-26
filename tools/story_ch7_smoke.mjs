// tools/story_ch7_smoke.mjs
// Smoke test Chương 7 (nhiệm vụ 31–35) chạy headless, KHÔNG cần trình duyệt:
// fake K (toolkit) + fake THREE; gọi thẳng code thật trong src/addons/story_ch7.js.
// Mỗi nhiệm vụ: init -> tick -> thắng, + ít nhất 1 nhánh thua, + kiểm tra dọn dẹp end().
// Chạy: node tools/story_ch7_smoke.mjs   (node >= 16, không dependency)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const srcPath = path.join(__dir, '..', 'src', 'addons', 'story_ch7.js');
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
// Fixture đường: vòng 24 node tròn bán kính 405 quanh (-560,-620) — cùng topology với
// Hồ Tây thật (ring r=405 trong city.roads.rings, pois.tayLake rx400/rz330).
function lakeRoads(n = 24, R = 405, cx = -560, cz = -620) {
  const nodes = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    nodes.push({ x: cx + Math.cos(a) * R, z: cz + Math.sin(a) * R, type: 'p' });
  }
  const edges = [];
  for (let k = 0; k < n; k++) edges.push({ a: k, b: (k + 1) % n, kind: 'street', w: 7 });
  return { nodes, edges, rings: [{ x: cx, z: cz, r: R }] };
}
function makeWorld(opts = {}) {
  const W = { toasts: [], result: null, succeedPre: undefined, beacons: [], props: [], talks: [], active: true };
  const scene = new Group();
  const tay = opts.tay || { x: -560, z: -620, rx: 400, rz: 330 };
  const city = {
    pois: {
      tayLake: tay,
      oqCenter: { x: 599, z: -339 },
      start: { x: 506, z: -60 },
    },
    groundY: () => 0,
    waterAt: () => false,
    roads: opts.roads || lakeRoads(),
  };
  const LAYOUT = {
    tayLake: tay,
    lake: { x: 0, z: 0, rx: 250, rz: 210 },
    oq: { x0: 320, z0: -618, x1: 878, z1: -60 },
  };
  const KIT = {
    uiGold: 0xffd166, uiRed: 0xff4d6d, uiGreen: 0x8aff6a,
    scooter: [0x3a7bd5, 0xd53a3a, 0x3ad57b, 0xd5b03a, 0x9a3ad5, 0x3ad5d0, 0xd53a9a],
    shirt: [0xff6b6b, 0x6bff89, 0x6b89ff, 0xffd93b, 0xff3bd0, 0x3bffe0],
    skin: 0xf0c8a0, hair: 0x2a2118, denim: 0x3a4a6a, police: 0x2a3a6a,
  };
  const veh = {
    type: 'scooter', group: new Group(), honkCount: 0,
    honk() { this.honkCount++; },
    state: { x: opts.vx ?? 400, z: opts.vz ?? -300, y: 0, heading: opts.vh ?? 0, speed: opts.vspeed ?? 0, vx: 0, vz: 0, steer: 0, throttle: 0, brake: 0, lean: 0 },
  };
  const player = {
    group: new Group(),
    state: { x: opts.px ?? -168.7, z: opts.pz ?? -515.1, heading: 0, speed: opts.vspeed ?? 0, onFoot: !!opts.onFoot, vehicle: opts.noVeh ? null : veh, dead: false, money: opts.money ?? 0 },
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
    // like khung that (story.js resolveSpot): chay SPOTS[name] neu co, khong thi diem mac dinh
    resolveSpot: (name) => {
      const f = mod.SPOTS && mod.SPOTS[name];
      if (f) { const p = f(city, LAYOUT); return { x: p.x, z: p.z, name: p.name }; }
      return { x: -168.7, z: -515.1, name: String(name) };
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
// bỏ qua giai đoạn đếm ngược (cd mặc định 3.2s => 33 tick 0.1s)
function raceStart(W, h = 0.1) {
  const cd = W.def.params ? W.def.params.cd : 3.2;
  ticks(W, Math.ceil(cd / h) + 2, h);
  return W.st.phase === 'race';
}
function closeTalk(W, pick) {
  const t = W.talks[W.talks.length - 1];
  if (!t) throw new Error('closeTalk: khong co hoi thoai nao mo');
  W.talks.pop();
  W.ctx.state.paused = false;
  if (t.o && t.o.choices) {
    if (pick == null) throw new Error('closeTalk: hoi thoai co choices, phai chon');
    t.o.onPick(t.o.choices[pick], pick);
  } else if (t.o && t.o.after) {
    t.o.after();
  }
}
function hasToast(W, frag) { return W.toasts.some((t) => t.vi.includes(frag)); }
// Bo qua viec dispose LED cua nhi vu m34 trong section 11 (end() co diet da dung dan):
// goi TRUOC khi end() de lay danh sach part, roi danh dau __ledExempt sau khi end().
function exemptLed(W) {
  const parts = [];
  if (W.st.led) W.st.led.traverse((p) => {
    if (p.geometry) parts.push(p.geometry);
    if (p.material) parts.push(p.material);
  });
  return parts;
}
// Fake ctx.wheelie — đúng hình API addon wheelie.js dùng trong nhiệm vụ 33:
// active/lifted + stats.crashes (số cộng dồn, tăng mỗi cú úp) + debugCrash().
function fakeWheelie(W) {
  const w = {
    active: false, angle: 0, angVel: 0, runT: 0, dist: 0, lifted: false,
    stats: { crashes: 0 },
    start() { this.active = true; },
    cancel() { this.active = false; this.lifted = false; },
    debugCrash() { this.stats.crashes++; this.active = false; this.lifted = false; },
    debugSetAngle(a) { this.angle = a; },
  };
  W.ctx.wheelie = w;
  return w;
}
function recorder() {
  const g = { arcs: [], texts: [], strokes: [] };
  g.beginPath = () => {};
  g.arc = (x, y, r) => { g.arcs.push({ x, y, r }); };
  g.fill = () => {}; g.stroke = () => {};
  g.fillText = (t) => { g.texts.push(t); };
  g.strokeText = (t) => { g.strokes.push(t); };
  return g;
}

// ------------------------------------------------------------------ runner
let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ok - ' + msg); }
  else { fail++; console.log('  FAIL - ' + msg); }
}
function section(name) { console.log('\n[' + name + ']'); }

// ------------------------------------------------------------------ load module (zero-import)
if (/^\s*import\s/m.test(src)) {
  console.error('FAIL: story_ch7.js co import — hop dong CHUNG.md yeu cau zero-import');
  process.exit(1);
}
const mod = await import('data:text/javascript;base64,' + Buffer.from(src, 'utf8').toString('base64'));

const defOf = (type) => mod.CHAPTER.missions.find((m) => m.type === type);
function begin(W, type, spot) {
  const def = defOf(type);
  const st = { t: 0 };
  W.def = def; W.st = st;
  // Khung that (story.js) tu cong st.t += h TRUOC khi goi tick.
  const raw = mod.TYPES[type];
  W.cur = { ...raw, tick: (h, s, d, k) => { s.t += h; return raw.tick(h, s, d, k); } };
  W.cur.init(st, def, spot, W.K);
  return st;
}

// Du lieu nhiem vu doi chieu verbatim (chong drift so voi KICH_BAN_50.md)
const WANT = [
  {
    id: 'ch7m31', num: 31, title: 'Gặp Tùng ở Hồ Tây 📒', type: 'ch7_tayrace', reward: 80000,
    giverName: 'Tùng Bốc Đầu', spot: 'hoytay',
    joke: 'Minh thắng. Tùng đòi đua lại. Lại thắng. "Mày ăn gì sáng nay?" — "Nửa cái bánh mì."',
  },
  {
    id: 'ch7m32', num: 32, title: 'Ván cược mũ bảo hiểm', type: 'ch7_bet', reward: 100000,
    giverName: 'Tùng Bốc Đầu', spot: 'hoytay',
    joke: 'Tùng thua mà vẫn đòi đua lại: "Mai nhé? Mai chắc không có gió đâu."',
  },
  {
    id: 'ch7m33', num: 33, title: 'Học bốc đầu 📒', type: 'ch7_wheelie', reward: 90000,
    giverName: 'Tùng Bốc Đầu', spot: 'bodin',
    joke: 'Bốc đầu đẹp nhất đời đúng lúc anh Phong đi qua. Anh vỗ tay. Rồi lấy sổ ra.',
  },
  {
    id: 'ch7m34', num: 34, title: 'Độ xe trước giải', type: 'ch7_tune', reward: 85000,
    giverName: 'Thợ Cường (tiệm độ xe Hồ Tây)', spot: 'garage',
    joke: 'Dồn hết vào LED 7 màu. Xe không nhanh hơn, nhưng anh Phong thấy từ cách 2 cây số.',
  },
  {
    id: 'ch7m35', num: 35, title: 'Trốn anh Phong 📒', type: 'ch7_escape', reward: 95000,
    giverName: 'Tùng Bốc Đầu', spot: 'hoytay',
    joke: '"Không được chạy!" Minh dừng hẳn, dắt bộ: "Em có chạy đâu, em đi bộ."',
  },
];

// ==================================================================
section('0. hop dong module (CHAPTER/SPOTS/TYPES)');
{
  const keys = Object.keys(mod).sort();
  ok(JSON.stringify(keys) === JSON.stringify(['CHAPTER', 'SPOTS', 'TYPES']), 'export dung 3 ten: CHAPTER, SPOTS, TYPES (thuc te: ' + keys.join(',') + ')');
  const C = mod.CHAPTER;
  ok(C.id === 7, 'CHAPTER.id === 7');
  ok(C.title === 'Chương 7 — Tốc độ Hồ Tây', 'title dung: ' + C.title);
  ok(C.quote === 'Tuyệt đối điện ảnh! — Tùng Bốc Đầu', 'quote dung');
  ok(Array.isArray(C.missions) && C.missions.length === WANT.length, 'so nhiem vu = ' + WANT.length + ' (thuc te ' + (C.missions || []).length + ')');
  C.missions.forEach((m, i) => {
    const w = WANT[i];
    ok(!!w, 'mission thu ' + (i + 1) + ' co trong bang WANT');
    if (!w) return;
    ok(m.id === w.id && m.num === w.num && m.title === w.title && m.type === w.type, 'mission ' + w.num + ': id/num/title/type dung');
    ok(m.reward === w.reward, 'mission ' + w.num + ': reward === ' + w.reward);
    ok(m.giver && m.giver.name === w.giverName && m.giver.spot === w.spot, 'mission ' + w.num + ': giver ' + w.giverName + ' @ ' + w.spot);
    ok(Array.isArray(m.intro) && m.intro.length > 0 && m.intro.every((l) => l.vi), 'mission ' + w.num + ': intro co loi noi');
    ok(m.objective && m.objective.vi && m.objective.en, 'mission ' + w.num + ': objective vi+en');
    ok(Array.isArray(m.success) && Array.isArray(m.fail) && typeof m.joke === 'string', 'mission ' + w.num + ': success/fail/joke');
    ok(m.joke === w.joke, 'mission ' + w.num + ': joke verbatim');
    ok(Array.isArray(m.captions) && m.captions.length === 3 &&
      m.captions.every((c) => c.text && Array.isArray(c.comments) && c.comments.length === 1 && c.comments[0].user && c.comments[0].text),
      'mission ' + w.num + ': 3 caption dung struct CAP');
    ok(!!mod.TYPES[m.type] && ['init', 'tick', 'hud', 'key', 'end'].every((k) => typeof mod.TYPES[m.type][k] === 'function'),
      'mission ' + w.num + ': type ' + m.type + ' du 5 ham');
    ok(m.params && typeof m.params === 'object', 'mission ' + w.num + ': co params');
  });
  const m31 = C.missions.find((m) => m.num === 31);
  ok(!m31.hoso && !m31.hosoVi && !m31.hosoEn, 'm31: khong dat def.hoso — tu ghi so loai "streetrace" trong code');
  const m32 = C.missions.find((m) => m.num === 32);
  ok(!!m32 && !m32.hoso && !m32.hosoVi && !m32.hosoEn, 'm32: khong dat def.hoso — tu ghi so loai "streetrace" trong code');
  ok(!!m32 && m32.params.betMoney === 60000 && m32.params.bikeFee === 150000, 'm32 params: betMoney 60k + bikeFee 150k');
  const m33 = C.missions.find((m) => m.num === 33);
  ok(!!m33 && !m33.hoso && !m33.hosoVi && !m33.hosoEn, 'm33: khong dat def.hoso — tu ghi so loai "wheelie" trong code');
  ok(!!m33 && Array.isArray(m33.params.need) && m33.params.need.join() === '120,180,260', 'm33 params.need = [120,180,260] — 3 doan dan dai');
  ok(!!m33 && m33.captions.some((c) => c.text === 'Bánh trước lên trời, tiền xuống đất.' && c.comments[0].text === 'tuyệt đối điện ảnh 🎬'),
    'm33 caption verbatim theo KICH_BAN_50');
  const m34 = C.missions.find((m) => m.num === 34);
  ok(!!m34 && !m34.hoso && !m34.hosoVi && !m34.hosoEn, 'm34: khong dat def.hoso — khong co loai hoso phu hop (streetrace/wheelie/dog/nails)');
  ok(!!m34 && m34.params.cpsTarget === 12 && m34.params.cpR === 15, 'm34 params: cpsTarget 12 + cpR 15');
  ok(!!m34 && m34.captions.some((c) => c.text === 'Đèn 7 màu. Đi tới đâu người ta tưởng đám cưới tới đó.' && c.comments[0].text === 'cảm ơn anh'),
    'm34 caption verbatim theo KICH_BAN_50');
  const m35 = C.missions.find((m) => m.num === 35);
  ok(!!m35 && m35.hoso === true && !!m35.hosoVi && !!m35.hosoEn,
    'm35: dat def.hoso=true + hosoVi/hosoEn (khung tu ghi so loai "story" khi succeed)');
  ok(!!m35 && m35.goalSpot === 'phoco', 'm35 goalSpot === "phoco"');
  ok(!!m35 && m35.params && m35.params.maxMiss === 3 && m35.params.visionR > 0 && m35.params.nPatrols >= 2,
    'm35 params: maxMiss 3 + visionR > 0 + nPatrols >= 2');
  ok(!!m35 && m35.captions.some((c) => c.text === "Cảnh sát nói 'không được chạy'. Tôi nghe lời." && c.comments[0].text === 'ngoan đấy 📒'),
    'm35 caption verbatim theo KICH_BAN_50');
  // SPOTS.hoytay
  ok(typeof mod.SPOTS.hoytay === 'function', 'SPOTS.hoytay la ham');
  const W0 = makeWorld();
  const s1 = mod.SPOTS.hoytay(W0.city, W0.LAYOUT);
  ok(Number.isFinite(s1.x) && Number.isFinite(s1.z) && s1.name === 'Hồ Tây', 'hoytay so lieu hop le + ten "Hồ Tây"');
  ok(s1.x > -560, 'hoytay nam ben DONG ho (x > tam ho)');
  const W0b = makeWorld({ tay: { x: 0, z: 0, rx: 400, rz: 330 } });
  const s2 = mod.SPOTS.hoytay(W0b.city, W0b.LAYOUT);
  ok(Math.abs((s2.x - 0) - (s1.x - -560)) < 1e-9 && Math.abs((s2.z - 0) - (s1.z - -620)) < 1e-9,
    'hoytay suy ra tu pois.tayLake (khong hard-code — doi ho thi diem doi theo)');
  // SPOTS.bodin
  ok(typeof mod.SPOTS.bodin === 'function', 'SPOTS.bodin la ham');
  const s3 = mod.SPOTS.bodin(W0.city, W0.LAYOUT);
  ok(Number.isFinite(s3.x) && Number.isFinite(s3.z) && s3.name === 'Ba Đình', 'bodin so lieu hop le + ten "Ba Đình"');
  const W0c = makeWorld();
  W0c.city.pois.baDinh = { x: 100, z: 200 };
  const s4 = mod.SPOTS.bodin(W0c.city, W0c.LAYOUT);
  ok(s4.x !== s3.x || s4.z !== s3.z, 'bodin uu tien pois.baDinh (doi pois thi diem doi theo)');
  // SPOTS.garage
  ok(typeof mod.SPOTS.garage === 'function', 'SPOTS.garage la ham');
  const s5 = mod.SPOTS.garage(W0.city, W0.LAYOUT);
  ok(Number.isFinite(s5.x) && Number.isFinite(s5.z) && s5.name === 'Tiệm độ xe Hồ Tây', 'garage so lieu hop le + ten "Tiệm độ xe Hồ Tây"');
  ok(s5.x > -560, 'garage nam ben DONG ho (x > tam ho)');
  ok(Math.hypot(s5.x - s1.x, s5.z - s1.z) > 20, 'garage khong trung diem hoytay (a 0.15 vs 0.38)');
  const W0d = makeWorld({ tay: { x: 0, z: 0, rx: 400, rz: 330 } });
  const s6 = mod.SPOTS.garage(W0d.city, W0d.LAYOUT);
  ok(Math.abs((s6.x - 0) - (s5.x - -560)) < 1e-9 && Math.abs((s6.z - 0) - (s5.z - -620)) < 1e-9,
    'garage suy ra tu pois.tayLake (khong hard-code — doi ho thi diem doi theo)');
  // SPOTS.phoco
  ok(typeof mod.SPOTS.phoco === 'function', 'SPOTS.phoco la ham');
  const s7 = mod.SPOTS.phoco(W0.city, W0.LAYOUT);
  ok(Number.isFinite(s7.x) && Number.isFinite(s7.z) && s7.name === 'Phố Cổ', 'phoco so lieu hop le + ten "Phố Cổ"');
  ok(s7.x === W0.city.pois.oqCenter.x && s7.z === W0.city.pois.oqCenter.z, 'phoco uu tien pois.oqCenter');
  const W0e = makeWorld();
  delete W0e.city.pois.oqCenter;
  const s8 = mod.SPOTS.phoco(W0e.city, W0e.LAYOUT);
  ok(s8.x === (W0e.LAYOUT.oq.x0 + W0e.LAYOUT.oq.x1) / 2 && s8.z === (W0e.LAYOUT.oq.z0 + W0e.LAYOUT.oq.z1) / 2,
    'phoco fallback ve tam LAYOUT.oq (khong hard-code)');
  const W0f = makeWorld();
  delete W0f.city.pois.oqCenter;
  delete W0f.LAYOUT.oq;
  const s9 = mod.SPOTS.phoco(W0f.city, W0f.LAYOUT);
  ok(Number.isFinite(s9.x) && Number.isFinite(s9.z), 'phoco khong no khi thieu ca pois lan LAYOUT.oq');
}

// ==================================================================
section('1. duong dan: lakeCircuit theo ring that + fallback ellipse');
{
  // a) roads co ring 24 node => cps = 24 diem, cp[0] = node gan giver nhat
  const W = makeWorld();
  const spot = mod.SPOTS.hoytay(W.city, W.LAYOUT);
  const st = begin(W, 'ch7_tayrace', spot);
  ok(Array.isArray(st.cps) && st.cps.length === 24, 'cps = 24 node cua ring (thuc te ' + (st.cps || []).length + ')');
  let bi = 0, bd = Infinity;
  for (const n of W.city.roads.nodes) {
    const d = Math.hypot(n.x - spot.x, n.z - spot.z);
    if (d < bd) { bd = d; bi = n; }
  }
  ok(st.cps[0].x === bi.x && st.cps[0].z === bi.z, 'cp[0] = node gan diem hen nhat (vach xuat phat cung cho Tung)');
  let minGap = Infinity, maxR = 0;
  for (let i = 0; i < st.cps.length; i++) {
    const p = st.cps[i], q = st.cps[(i + 1) % st.cps.length];
    minGap = Math.min(minGap, Math.hypot(q.x - p.x, q.z - p.z));
    maxR = Math.max(maxR, Math.hypot(p.x + 560, p.z + 620));
  }
  ok(minGap >= 45, 'cac diem lien ket cach nhau >= 45m (khong trung lang — DOT2 bai 4)');
  ok(maxR <= 445 + 1e-9, 'moi diem nam trong ring ±40m (maxR = ' + maxR.toFixed(1) + ')');
  W.cur.end(st, W.def, W.K);

  // b) it node hon => fallback ellipse 10 diem quanh ho (rx+60, rz+60)
  const W2 = makeWorld({ roads: lakeRoads(3) });
  const st2 = begin(W2, 'ch7_tayrace', mod.SPOTS.hoytay(W2.city, W2.LAYOUT));
  ok(st2.cps.length === 10, 'fallback: 10 diem ellipse (thuc te ' + st2.cps.length + ')');
  const onEllipse = st2.cps.every((p) => {
    const u = (p.x + 560) / 460, v = (p.z + 620) / 390;
    return Math.abs(Math.hypot(u, v) - 1) < 1e-9;
  });
  ok(onEllipse, 'fallback: moi diem nam tren ellipse (460, 390) quanh tam ho');
  W2.cur.end(st2, W2.def, W2.K);
}

// ==================================================================
section('2. mission 31 — WIN: qua lan luot cac moc + hang + ban do + hoso streetrace');
{
  const W = makeWorld({ hud: true });
  const spot = mod.SPOTS.hoytay(W.city, W.LAYOUT);
  const st = begin(W, 'ch7_tayrace', spot);
  driveTo(W, st.cps[0].x, st.cps[0].z);
  setRide(W, true);
  // ban do: layer dang ky 1 lan duy nhat
  ok(W.ctx.hud.layers.length === 1, 'hud.addMapLayer goi 1 lan khi init');
  // dem nguoc: doi thu dung yen
  const rivalSnap = st.rivals.map((r) => ({ x: r.x, z: r.z, s: r.speed }));
  ticks(W, 10);
  ok(st.rivals.every((r, i) => r.x === rivalSnap[i].x && r.z === rivalSnap[i].z && r.speed === 0), 'giai doan dem nguoc: doi thu dung yen');
  ok(W.result === null, 'dem nguoc chua the thang/thua');
  const hud0 = W.cur.hud(st, W.def, false);
  ok(hud0.prog.includes('Sẵn sàng') && hud0.bar === 0, 'hud luc dem nguoc: "Sẵn sàng..." bar 0');
  ok(raceStart(W), 'het cd => phase race + toast Xuat phat');
  ok(hasToast(W, 'Xuất phát!'), 'toast "Xuất phát!"');
  ok(W.beacons.length === 1 && W.beacons[0].x === st.cps[1].x && W.beacons[0].z === st.cps[1].z, 'beacon dau = moc ke tiep (cps[1])');
  ok(W.props.length === 3 && W.props.every((g) => g.userData.raceRival), '3 xe doi thu duoc addProp (frame se dispose)');
  // doi thu chay: toc do trong bien rubber-band
  let maxSpd = 0;
  ticks(W, 50);
  for (const r of st.rivals) maxSpd = Math.max(maxSpd, Math.abs(r.speed));
  ok(maxSpd <= st.baseSpd * 1.2 + 1e-6, 'toc do doi thu <= baseSpd*1.2 (rubber-band) = ' + maxSpd.toFixed(1));
  ok(maxSpd > 0, 'doi thu dang chay (maxSpd > 0)');
  // nguoi choi lap qua lan luot cac moc => thang
  const N = st.cps.length;
  for (let i = 1; i <= N; i++) {
    const c = st.cps[i % N];
    driveTo(W, c.x, c.z, 20);
    W.cur.tick(0.1, st, W.def, W.K);
    if (W.result) break;
    if (i < N) ok(W.beacons.length === 1 && W.beacons[0].x === st.cps[(i + 1) % N].x, 'qua moc ' + i + ': beacon nhay toi moc ke');
  }
  ok(W.result === 'win', 'vuot moc cuoi + ve => WIN');
  ok(Array.isArray(W.succeedPre), 'succeed goi voi pre = []');
  ok(W.hoso && W.hoso.length === 1 && W.hoso[0].kind === 'streetrace', 'hoso: 1 ban ghi loai "streetrace" (thuc te ' + JSON.stringify(W.hoso) + ')');
  // rank truoc khi thang: kiem tra qua hud o luc giua chuong trinh
  // ban do: layer ve dot doi thu tai vi tri hien tai
  const g = recorder();
  W.ctx.hud.layers[0](g, (x, z) => [x, z], 512, true);
  ok(g.arcs.length === 3, 'layer ban do ve 3 dot doi thu (thuc te ' + g.arcs.length + ')');
  ok(g.texts.length === 3 && g.texts.includes('Tùng Bốc Đầu'), 'ban do lon co ten doi thu');
  // sau end(): RACE_MAP null => layer khong ve gi nua
  W.cur.end(st, W.def, W.K);
  const g2 = recorder();
  W.ctx.hud.layers[0](g2, (x, z) => [x, z], 512, true);
  ok(g2.arcs.length === 0, 'end(): RACE_MAP null => layer khong con ve gi');
  ok(st.rivals.length === 0, 'end(): st.rivals rong');
  ok(W.key === undefined || mod.TYPES.ch7_tayrace.key({ code: 'KeyQ' }, st, W.def, W.K) === false, 'key(): luon false (khong bat phim rieng)');
}

// ==================================================================
section('3. mission 31 — LOE: dung yen => doi thu ve duoc => thua, khong hoso');
{
  const W = makeWorld();
  const spot = mod.SPOTS.hoytay(W.city, W.LAYOUT);
  const st = begin(W, 'ch7_tayrace', spot);
  driveTo(W, st.cps[0].x, st.cps[0].z);
  setRide(W, true);
  ok(raceStart(W), 'vao phase race');
  ticks(W, 2400); // ~240s: du de doi thu (15.3–18 m/s, vong ~2545m) chay xong
  ok(W.result === 'lose', 'dung yen => co doi thu ve truoc => LOSE (thuc te: ' + W.result + ')');
  ok(!W.hoso, 'thua: khong ghi hoso');
  W.cur.end(st, W.def, W.K);
  ok(st.rivals.length === 0, 'end() sau khi thua: don sach');
}

// ==================================================================
section('4. mission 31 — roi xe giua duong: van bi nhac, cuoc dua van chay, duoi chan = thua');
{
  const W = makeWorld({ onFoot: true });
  const spot = mod.SPOTS.hoytay(W.city, W.LAYOUT);
  const st = begin(W, 'ch7_tayrace', spot);
  ok(raceStart(W), 'vao phase race (dang di bo)');
  const snap = st.rivals.map((r) => ({ x: r.x, z: r.z }));
  ticks(W, 30); // 3s < cooldown 4s => dung 1 lan nag
  ok(hasToast(W, 'phải ngồi trên xe'), 'di bo => toast nhac len xe');
  ok(W.toasts.filter((t) => t.vi.includes('phải ngồi trên xe')).length === 1, 'nag cooldown 4s => khong spam');
  ok(st.rivals.some((r, i) => r.x !== snap[i].x || r.z !== snap[i].z), 'cuoc dua van chay khi nguoi choi o duoi chan (khong dong bang)');
  ok(W.result === null, 'chua thua ngay lap tuc');
  ticks(W, 2400);
  ok(W.result === 'lose', 'di bo tinh => doi thu ve => LOSE ("dung yen thi thua")');
  W.cur.end(st, W.def, W.K);
}

// ==================================================================
section('5. mission 32 — chon cuoc: phase bet, 3 lua chon, pick => đua 1 vs Tung');
{
  const W = makeWorld({ money: 200000 });
  const spot = mod.SPOTS.hoytay(W.city, W.LAYOUT);
  const st = begin(W, 'ch7_bet', spot);
  ok(st.phase === 'bet' && !st.cps, 'init => phase bet, chua co duong đua');
  const hudB = W.cur.hud(st, W.def, false);
  ok(hudB.prog.includes('Chọn mức cược') && hudB.bar === -1, 'hud luc cho cuoc: "Chọn mức cược..." bar -1');
  ticks(W, 5);
  ok(W.result === null && st.phase === 'bet', 'chua chon cuoc => tick dung, khong the thang/thua');
  ok(W.talks.length === 1 && W.talks[0].o.choices && W.talks[0].o.choices.length === 3, 'init mo hoi thoai 3 lua chon cuoc');
  const cv = W.talks[0].o.choices.map((c) => c.vi);
  ok(cv[0].includes('mũ bảo hiểm') && cv[1].includes('150k') && cv[2].includes('60k'),
    '3 muc cuoc: mũ / xe (chuộc 150k) / 60k tien (thuc te: ' + cv.join(' | ') + ')');
  closeTalk(W, 0);
  ok(st.bet === 0 && st.phase === 'count', 'pick mũ => bet=0, phase count');
  ok(st.rivals.length === 1 && st.rivals[0].name === 'Tùng Bốc Đầu', 'chi 1 doi thu: Tung Boc Dau');
  ok(st.cps && st.cps.length === 24, 'cuoc xong => circuit 24 moc tu duong ring');
  ok(W.props.length === 1 && W.props[0].userData.raceRival, '1 xe doi thu duoc addProp');
  ok(raceStart(W), 'het cd => phase race');
  ok(W.result === null, 'chua ai ve truoc khi nguoi choi dong yen');
  W.cur.end(st, W.def, W.K);
}

// ==================================================================
section('6. mission 32 — WIN: succeed, def nguyen ban, hoso streetrace, khong mat tien');
{
  const W = makeWorld({ money: 200000 });
  const spot = mod.SPOTS.hoytay(W.city, W.LAYOUT);
  const st = begin(W, 'ch7_bet', spot);
  closeTalk(W, 2); // cược 60k
  ok(raceStart(W), 'vao phase race');
  const N = st.cps.length;
  for (let i = 1; i <= N; i++) {
    const c = st.cps[i % N];
    driveTo(W, c.x, c.z, 20);
    W.cur.tick(0.1, st, W.def, W.K);
    if (W.result) break;
  }
  ok(W.result === 'win', 've nhat => WIN (thang cuoc)');
  ok(Array.isArray(W.succeedPre), 'succeed pre = []');
  ok(W.hoso && W.hoso.length === 1 && W.hoso[0].kind === 'streetrace' && W.hoso[0].vi.includes('thắng'),
    'hoso 1 lan loai streetrace, noi dung THANG');
  ok(W.money === undefined, 'thang cuoc: khong mat tien (addMoney khong duoc goi)');
  ok(!W.K.save.ch7, 'thang cuoc: khong ghi co save ch7');
  ok(W.def.joke === WANT[1].joke, 'thang cuoc: def.joke nguyen ban (khong bi doi)');
  W.cur.end(st, W.def, W.K);
  ok(st.rivals.length === 0, 'end() sach');
}

// ==================================================================
section('7. mission 32 — LOSE ca 3 muc cuoc: VẪN win, mat dung thu cuoc, clamp tien, def doi theo');
{
  const Ws = makeWorld();
  const spot = mod.SPOTS.hoytay(Ws.city, Ws.LAYOUT);
  function loseRun(money, pick) {
    const W = makeWorld({ money });
    const st = begin(W, 'ch7_bet', spot);
    closeTalk(W, pick);
    raceStart(W);
    ticks(W, 2600); // ~260s: du de Tung (<= 21.6 m/s, vong ~2545m) ve nhat
    return { W, st };
  }
  // (a) thua cuoc mũ — thoại verbatim theo KICH_BAN_50
  {
    const { W, st } = loseRun(200000, 0);
    ok(W.result === 'win', 'thua cuoc MU => van WIN (nhiem vu luon hoan thanh)');
    ok(W.K.save.ch7 && W.K.save.ch7.lostHelmet === true, 'save: lostHelmet');
    ok(W.money === undefined, 'thua mu: khong tru tien');
    ok(W.def.joke === 'Minh thua cái mũ. Cái mũ là của Lan.', 'joke verbatim KICH_BAN: "Minh thua cái mũ. Cái mũ là của Lan."');
    ok(W.def.captions[0].text === 'Mất mũ bảo hiểm. Không sao, mai mua mũ mới. (mũ của Lan)', 'caption verbatim KICH_BAN (mũ của Lan)');
    ok(W.hoso && W.hoso.length === 1 && W.hoso[0].kind === 'streetrace' && W.hoso[0].vi.includes('thua'),
      'hoso 1 lan streetrace, noi dung THUA');
    ok(st.lost === true, 'st.lost = true');
    W.cur.end(st, W.def, W.K);
  }
  // (b) thua cuoc xe — Tùng giữ hộ, chuộc 150k
  {
    const { W, st } = loseRun(200000, 1);
    ok(W.result === 'win', 'thua cuoc XE => van WIN');
    ok(W.K.save.ch7.lostBike === true, 'save: lostBike');
    ok(W.money === -150000, 'thua xe: mat dung 150k (thuc te ' + W.money + ')');
    ok(hasToast(W, 'giữ hộ'), 'pick xe => toast "Tùng giữ hộ cái xe..."');
    ok(W.def.joke.includes('150k') && W.def.joke.includes('chuộc'), 'joke ban thua xe noi toi chuộc 150k');
    W.cur.end(st, W.def, W.K);
  }
  // (c) thua cuoc tien — du tien
  {
    const { W, st } = loseRun(200000, 2);
    ok(W.result === 'win', 'thua cuoc TIEN => van WIN');
    ok(W.K.save.ch7.lostMoney === true, 'save: lostMoney');
    ok(W.money === -60000, 'thua tien: mat dung 60k (thuc te ' + W.money + ')');
    ok(W.def.joke.includes('60k'), 'joke ban thua tien');
    W.cur.end(st, W.def, W.K);
  }
  // (d) thua cuoc tien — khong du tien => clamp theo so du
  {
    const { W } = loseRun(30000, 2);
    ok(W.money === -30000, 'chi co 30k => chi mat 30k (clamp, khong duoc am tai chinh): ' + W.money);
    ok(W.K.save.ch7.lostMoney === true, 'save van danh dau da cuoc');
    W.cur.end(W.st, W.def, W.K);
  }
  // (e) thua cuoc tien — 0 dong => khong goi addMoney
  {
    const { W } = loseRun(0, 2);
    ok(W.money === undefined, '0 dong => khong goi addMoney (khong co gi de mat)');
    W.cur.end(W.st, W.def, W.K);
  }
  // (f) init ke sau khi thua => def duoc tra ve nguyen ban (M32_ORIG)
  {
    const W = makeWorld();
    begin(W, 'ch7_bet', spot);
    ok(W.def.joke === WANT[1].joke, 'init sau khi thua: def.joke duoc tra ve nguyen ban');
    ok(W.def.captions[0].text.includes('Thắng'), 'init sau khi thua: captions ve ban nguyen ban');
    ok(W.def.success[0].vi.includes('Thắng'), 'init sau khi thua: success ve ban nguyen ban');
    W.cur.end(W.st, W.def, W.K);
  }
}

// ==================================================================
section('8. mission 33 — CO addon wheelie: 3 doan dan dai, up xe => lam lai doan, het banh => giu thanh tich');
{
  const W = makeWorld();
  const w = fakeWheelie(W);
  const st = begin(W, 'ch7_wheelie', 'bodin');
  ok(st.hasW === true && st.seg === 0 && st.lastCr === 0, 'init: hasW=true, lastCr=0 (moc crashes hien tai)');
  ok(hasToast(W, 'Bấm phím /'), 'init toast huong dan phim / + 60 do');
  let hud = W.cur.hud(W.st, W.def, false);
  ok(hud.prog.includes('Đoạn 1/3') && hud.prog.includes('120') && hud.bar === 0, 'hud dau: "Đoạn 1/3 — 0/120 m"');
  driveTo(W, -542, 198, 12); // 1.2 m/tick
  ticks(W, 5);
  ok(hasToast(W, 'phím /'), 'chua bay => nhac "phím /"');
  ok(W.st.d === 0, 'chua goc banh truoc => khong tinh tien do');
  w.active = true; w.lifted = true;
  ticks(W, 1); // hud doc st.liftNow do tick set => tick 1 roi moi doc
  hud = W.cur.hud(W.st, W.def, false);
  ok(hud.prog.includes('đang bốc đầu'), 'hud khi dang bay: "đang bốc đầu"');
  ticks(W, 105); // 1.2 m/tick => qua doan 1 (120m) o tick 100
  ok(W.st.seg === 1, 'vuot doan 1 (120m) => seg=1');
  ok(hasToast(W, 'Xong đoạn 1!'), 'toast xong doan 1 bao truong doan sau 180m');
  const dKeep = W.st.d;
  ok(dKeep > 0 && dKeep < 20, 'doan 2 tinh dan tiep: d=' + dKeep.toFixed(1));
  // Het banh an toan => GIU nguyen thanh tich
  w.active = false; w.lifted = false;
  ticks(W, 3);
  ok(W.st.seg === 1 && W.st.d === dKeep, 'het banh an toan => giu nguyen thanh tich doan 2');
  // Up xe => LAM LAI doan hien tai
  w.active = true; w.lifted = true;
  ticks(W, 3);
  w.debugCrash();
  ticks(W, 1);
  ok(W.st.seg === 1 && W.st.d === 0, 'up xe => d ve 0, van o doan 2 (khong thua nhiem vu)');
  ok(hasToast(W, 'Lật xe rồi'), 'toast "Lật xe rồi! Làm lại từ đầu đoạn 2"');
  // Chot 2 doan con lai => WIN (can 180+260=440m => 367 tick 1.2 m/tick)
  w.active = true; w.lifted = true;
  ticks(W, 400);
  ok(W.result === 'win', 'het ca 3 doan => WIN');
  ok(Array.isArray(W.succeedPre) && W.succeedPre.length === 0, 'succeed pre rong');
  ok(W.hoso && W.hoso.length === 1 && W.hoso[0].kind === 'wheelie' && W.hoso[0].vi.includes('bốc đầu'), 'hoso dung 1 lan, loai wheelie');
  W.cur.end(W.st, W.def, W.K);
  ok(W.st.seg === 0 && W.st.d === 0 && W.props.length === 0, 'end() don dep');
  // Roi xe giua duong => nhac, tien do dong bang
  const W1b = makeWorld({ onFoot: true });
  const w1b = fakeWheelie(W1b);
  const st1b = begin(W1b, 'ch7_wheelie', 'bodin');
  w1b.active = true; w1b.lifted = true;
  ticks(W1b, 3);
  ok(hasToast(W1b, 'phải ngồi trên xe'), 'roi xe => nhac len xe');
  ok(st1b.d === 0, 'roi xe => tien do dong bang');
  setRide(W1b, true);
  driveTo(W1b, -542, 198, 12);
  ticks(W1b, 10);
  ok(st1b.d > 0, 'len xe lai => tinh dan tro lai');
}

// ==================================================================
section('9. mission 33 — KHONG co addon: thanh thang bang tu lam (steer 0 => vuot moi doan, giu steer sai => roi)');
{
  const W = makeWorld(); // khong dat ctx.wheelie
  const st = begin(W, 'ch7_wheelie', 'bodin');
  ok(st.hasW === false, 'init: hasW=false (khong co ctx.wheelie)');
  ok(hasToast(W, 'Tập bốc đầu'), 'init toast huong dan che do thang bang');
  const hud = W.cur.hud(W.st, W.def, false);
  ok(hud.prog.includes('thăng bằng'), 'hud hien thanh thang bang');
  driveTo(W, -542, 198, 20); // 2 m/tick
  ticks(W, 65); // 130m => qua doan 1 (120m)
  ok(W.st.seg === 1, 'steer=0 => vuot doan 1 ma khong tu roi (|bal| <= 0.752 < 1)');
  ok(hasToast(W, 'Xong đoạn 1!'), 'toast xong doan 1 (che do fallback)');
  // Giu steer sai huong => roi banh truoc => lam lai doan 2
  W.veh.state.steer = 1;
  ticks(W, 30);
  ok(hasToast(W, 'Bánh trước chạm đất'), 'giu steer sai => roi banh truoc');
  ok(W.st.seg === 1 && W.st.d < 20, 'roi => lam lai doan 2 (d ve nho, seg khong doi)');
  W.veh.state.steer = 0;
  ticks(W, 300); // can >= 180+260 = 440m => win
  ok(W.result === 'win', 'thả steer => vuot het doan con lai => WIN');
  ok(W.hoso && W.hoso.length === 1 && W.hoso[0].kind === 'wheelie', 'hoso loai wheelie (che do fallback)');
  W.cur.end(W.st, W.def, W.K);
  ok(W.st.seg === 0 && W.st.d === 0, 'end() don dep');
}

// ==================================================================
section('10. mission 34 — do xe: chon build => LED gan vao xe => chay thu het moc => WIN; end() gui LED + dispose');
{
  const W = makeWorld();
  const spot = mod.SPOTS.garage(W.city, W.LAYOUT);
  const st = begin(W, 'ch7_tune', spot);
  ok(st.phase === 'choose' && st.build === -1, 'init: phase choose, build -1');
  ok(W.props.length === 3, 'init: 3 dao cu tiem (ban may + 2 xe cho) qua K.addProp');
  ok(W.talks.length === 1 && W.talks[0].o.choices && W.talks[0].o.choices.length === 3,
    'init: hoi thoai 3 lua chon chia tien do xe');
  const hud0 = W.cur.hud(W.st, W.def, false);
  ok(hud0.prog.includes('Chọn cách chia tiền') && hud0.bar === -1, 'hud luc choose: bao chon build, bar -1');
  ticks(W, 5);
  ok(W.result === null && W.beacons.length === 0, 'chua chon build => tick khong chay, chua co beacon');
  // chon LED qua closeTalk (dong hoi thoai => tra paused); onPick cu goi lan 2 => bo qua
  const o = W.talks[0].o;
  closeTalk(W, 2);
  o.onPick(o.choices[0], 0);
  ok(st.phase === 'ride' && st.build === 2, 'pick LED (2) => phase ride, build 2; onPick cu bi bo qua');
  ok(Array.isArray(st.cps) && st.cps.length === 12, 'cps = 12 moc (24 node ring / stride 2), thuc te ' + (st.cps || []).length);
  ok(W.beacons.length === 1, 'beacon moc tiep theo sau khi chot build');
  ok(W.st.led && W.st.led.parent === W.veh.group, 'LED duoc gan vao xe (veh.group) ngay luc chon');
  ok(W.st.led.children.length === 7, 'build LED = 7 bong');
  ok(hasToast(W, 'Bảy bóng LED'), 'toast bao da gan LED 7 mau');
  ok(W.def.joke === 'Dồn hết vào LED 7 màu. Xe không nhanh hơn, nhưng anh Phong thấy từ cách 2 cây số.',
    'build LED giu nguyen joke verbatim theo KICH_BAN_50');
  // doi xe => LED gan lai vao xe moi (khong con treo o xe cu)
  const veh2 = { type: 'scooter', group: new FakeTHREE.Group(), honk() {}, honkCount: 0, state: W.veh.state };
  W.player.state.vehicle = veh2; W.veh = veh2;
  ticks(W, 1);
  ok(st.led.parent === veh2.group, 'doi xe giua duong => LED duoc gan lai vao xe moi');
  // chay het 12 moc => win
  for (let i = 1; i <= 12 && !W.result; i++) {
    const c = st.cps[i % st.cps.length];
    driveTo(W, c.x, c.z, 12);
    ticks(W, 1);
    if (i === 3 && !W.result) ok(W.beacons.length === 1 && Math.abs(W.beacons[0].x - st.cps[4 % st.cps.length].x) < 1e-9,
      'beacon nhay toi moc ke tiep sau khi qua moc');
  }
  ok(W.result === 'win', 'qua het 12 moc chay thu => WIN');
  ok(Array.isArray(W.succeedPre) && W.succeedPre.length === 1 && W.succeedPre[0].sp === 'Thợ Cường',
    'succeed pre = loi nhan xet theo build cua tho Cuong');
  ok(!W.hoso, 'm34 khong ghi hoso (khong co loai phu hop trong hoso.js)');
  const hud1 = W.cur.hud(W.st, W.def, false);
  ok(hud1.prog.includes('LED 7 màu') && hud1.bar > 0, 'hud hien build + tien do');
  // end() => LED go khoi xe + dispose (dao cu geometry MOC thuoc ve chuong, khong addProp)
  const ledParts = [];
  W.st.led.traverse((p) => { if (p.geometry) ledParts.push(p.geometry); if (p.material) ledParts.push(p.material); });
  ok(ledParts.length === 14, 'LED 7 bong => 14 geometry/material de dispose, thuc te ' + ledParts.length);
  W.cur.end(W.st, W.def, W.K);
  ok(W.st.led === null && W.st.ledV === null, 'end(): LED duoc go khoi xe');
  ok(ledParts.every((p) => p.disposed > 0), 'end(): toan bo geometry/material LED bi dispose');
  ledParts.forEach((p) => { p.__ledExempt = true; }); // m34 co kiem soat viec dispose => exempt khoi section 11
  ok(W.st.build === -1 && W.st.phase === 'idle', 'end(): tra build/phase');
  ok(W.props.length === 3, 'end() khong cham dao cu addProp (khung tu don qua clearProps)');
}

// ==================================================================
section('10b. mission 34 — build toc do + bam duong: def doi theo build, roi xe => nhac, init ke => tra def');
{
  // build 0 (toc do): joke/captions doi, end() KHONG tra def, init ke tra ban Nguyen
  const W = makeWorld();
  const spot = mod.SPOTS.garage(W.city, W.LAYOUT);
  const st = begin(W, 'ch7_tune', spot);
  const origJ = W.def.joke;
  closeTalk(W, 0);
  ok(st.build === 0 && W.def.joke !== origJ && W.def.joke.includes('tốc độ'), 'pick build 0 => def.joke ban toc do');
  ok(W.st.led.children.length === 3, 'build 0 => 3 bong LED don sac');
  // roi xe giua duong => nhac, tien do dong bang
  setRide(W, false);
  const c1 = st.cps[1];
  driveTo(W, c1.x, c1.z, 12);
  ticks(W, 3);
  ok(hasToast(W, 'phải ngồi trên xe'), 'roi xe => nhac len xe');
  ok(st.me.cp === 0, 'roi xe => khong tinh tien do');
  setRide(W, true);
  for (let i = 1; i <= 12 && !W.result; i++) {
    const c = st.cps[i % st.cps.length];
    driveTo(W, c.x, c.z, 12);
    ticks(W, 1);
  }
  ok(W.result === 'win', 'build 0 cung win');
  ok(W.def.joke !== origJ, 'end() KHONG tra def — khung doc joke/captions sau cleanupMission');
  const exA = exemptLed(W);
  W.cur.end(W.st, W.def, W.K);
  exA.forEach((p) => { p.__ledExempt = true; });
  const st2 = begin(W, 'ch7_tune', spot);
  ok(W.def.joke === origJ, 'init luot choi ke => tra def.joke ban Nguyen (M34_ORIG)');
  W.cur.end(W.st, W.def, W.K);
  // build 1 (bam duong)
  const W1 = makeWorld();
  const st1 = begin(W1, 'ch7_tune', mod.SPOTS.garage(W1.city, W1.LAYOUT));
  closeTalk(W1, 1);
  ok(st1.build === 1 && W1.def.joke.includes('bám đường'), 'pick build 1 => ban bam duong');
  ok(W1.st.led.children.length === 3 && W1.st.led.children.every((m) => m.material.color === 0x38e1ff),
    'build 1 => 3 bong LED xanh');
  ok(hasToast(W1, 'Chọn an toàn'), 'toast chot build 1');
  const exB = exemptLed(W1);
  W1.cur.end(W1.st, W1.def, W1.K);
  exB.forEach((p) => { p.__ledExempt = true; });
}

// ==================================================================
section('11. mission 35 — tron anh Phong: hanh lang + xean tuan + tuong ngo + den + so ghi');
{
  const W = makeWorld();
  const spot = mod.SPOTS.hoytay(W.city, W.LAYOUT);
  const st = begin(W, 'ch7_escape', spot);
  const P = W.def.params;
  // init: dich den SPOTS.phoco, beacon xanh, 3 xe tuan + 6 tuong ngo qua addProp
  ok(st.goal.x === W.city.pois.oqCenter.x && st.goal.z === W.city.pois.oqCenter.z,
    'goal = SPOTS.phoco (pois.oqCenter) — khung resolveSpot that cung lay tu SPOTS');
  ok(st.d0 > 400 && st.dGoal === st.d0, 'hanh lang Ho Tay -> Pho Co xa (>400m): ' + Math.round(st.d0) + ' m');
  ok(W.beacons.length === 1 && W.beacons[0].x === st.goal.x && W.beacons[0].color === W.KIT.uiGreen,
    'beacon xanh tai goal');
  ok(st.pats.length === P.nPatrols && st.blocks.length === P.nBlocks, '3 xe tuan + 6 tuong ngo');
  ok(W.props.length === P.nPatrols + P.nBlocks, '9 prop addProp (tuong + xe tuan) — khung tu don qua clearProps');
  ok(st.miss === 0 && st.spotCool === P.spotCool && st.lightsT === 0 && st.lightsCd === 0 && !st.talking,
    'init: 0 lan ghi so, spotCool khoi dau, den chua bat');
  // xe tuan di qua lai theo hanh lang (khong hard-code huong)
  const p0 = st.pats[0];
  ticks(W, 10);
  ok(p0.s !== 0 && Math.abs(p0.x - (p0.bx + st.ux * p0.s)) < 1e-9,
    'xe tuan chay theo huong hanh lang (s khac 0, vi tri = base + u*s)');
  ok(W.talks.length === 0 && W.result === null, 'nguoi choi o xa tuan => khong bi phat hien');
  // WIN: cham goal
  setRide(W, true);
  driveTo(W, st.goal.x, st.goal.z, 12);
  ticks(W, 1);
  ok(W.result === 'win', 've toi Pho Co => WIN');
  W.cur.end(W.st, W.def, W.K);
  ok(st.pats.length === 0 && st.blocks.length === 0 && st.talking === false, 'end(): reset tuan/tuong');
}
{
  // phat hien + chon cau: gan trunc tuan => hoi thoai 3 lua chon
  const W = makeWorld();
  const st = begin(W, 'ch7_escape', mod.SPOTS.hoytay(W.city, W.LAYOUT));
  const P = W.def.params;
  setRide(W, true);
  const q = st.pats[0];
  // Dat nguoi choi ngay truoc mat tuan (theo huong hanh lang) roi tick 1 lan.
  // Tick dich tuan 0.75m vephia nguoi choi => van nam trong cone (10 - 0.75 < 22).
  const caught = (ahead = 10) => {
    const cx = q.bx + st.ux * q.s, cz = q.bz + st.uz * q.s;
    driveTo(W, cx + st.ux * q.dir * ahead, cz + st.uz * q.dir * ahead, 0);
    st.spotCool = 0; st.lightsT = 0;
    ticks(W, 1);
  };
  caught();
  ok(W.talks.length === 1 && W.talks[0].o.choices && W.talks[0].o.choices.length === 3
    && W.talks[0].o.choices[0].vi.includes('Tắt đèn pha'),
    'nam trong cone nhin => gap anh Phong, 3 lua chon (den san sang)');
  closeTalk(W, 1); // cuoi tuoi => ghi so
  ok(st.miss === 1, 'chon 1 (cuoi tuoi) => ghi so 1/3');
  ok(W.talks.length === 1 && W.talks[0].lines[0].vi.includes('ghi sổ'), 'anh Phong rut so tay (hoi thoai ke)');
  closeTalk(W); // after()
  ok(W.result === null && st.spotCool === P.spotCool && hasToast(W, 'Bị anh Phong bắt quả tang! (1/3)'),
    'after(): toast 1/3 + spotCool, choi tiep');
  // chon 0 (tat den) khi den san sang => thoat, khong ghi so
  caught();
  ok(W.talks.length === 1, 'bi bat lan 2 => gap lai');
  closeTalk(W, 0);
  ok(st.miss === 1 && st.lightsT === P.lightsT && st.lightsCd === P.lightsCd && W.talks.length === 0,
    'chon 0 (tat den) => thoat sach se, lightsT/lightsCd bat');
  ok(hasToast(W, 'Minh tắt đèn'), 'toast tat den');
  // dang tat den => nam trong cone cung khong bi phat hien
  st.spotCool = 0;
  {
    const cx = q.bx + st.ux * q.s, cz = q.bz + st.uz * q.s;
    driveTo(W, cx + st.ux * q.dir * 10, cz + st.uz * q.dir * 10, 0);
  }
  ticks(W, 3);
  ok(W.talks.length === 0 && W.result === null, 'dang tat den => tuan luot qua (khong hoi thoai moi)');
  // chon 0 khi den chua het hoi => van bi ghi so (phuong an xau)
  st.lightsT = 0; st.lightsCd = 5;
  caught();
  ok(W.talks.length === 1 && W.talks[0].o.choices[0].vi.includes('chờ một lát'),
    'den chua het hoi => gap lai, lua chon 0 bao hoi dan');
  closeTalk(W, 0);
  ok(st.miss === 2, 'den chua het hoi ma chon 0 => ghi so 2/3');
  closeTalk(W);
  ok(W.result === null && hasToast(W, 'Bị anh Phong bắt quả tang! (2/3)'), 'toast 2/3');
  // tuong che tam nhìn: dat tuan + nguoi choi thang hang QUA TUONG => hidden
  const b2 = st.blocks[2];
  q.dir = 1; q.s = 0;
  q.bx = b2.x - st.ux * 10; q.bz = b2.z - st.uz * 10;
  st.spotCool = 0; st.lightsT = 0;
  driveTo(W, b2.x + st.ux * 10, b2.z + st.uz * 10, 0);
  ticks(W, 1);
  ok(W.talks.length === 0, 'tuong nam giua tuan va nguoi choi => khong nhin thay (segBlocked)');
  // chon 2 (lem vao ngo) khi gan tuong => thoat, khong ghi so
  q.bx = b2.x - st.ux * 14; q.bz = b2.z - st.uz * 14; q.s = 0;
  st.spotCool = 0; st.lightsT = 0;
  driveTo(W, b2.x + st.nx * 6, b2.z + st.nz * 6, 0);
  ticks(W, 1);
  ok(W.talks.length === 1, 'nam canh tuong (cach 6m < 8m) => bi phat hien');
  closeTalk(W, 2);
  ok(st.miss === 2 && W.talks.length === 0 && hasToast(W, 'rẽ vào ngõ'),
    'gan tuong ma chon 2 => luon ngo thoat, khong ghi so');
  // chon 2 khi XA tuong => ghi so
  q.bx = st.ax + st.ux * 60; q.bz = st.az + st.uz * 60; q.s = 0; q.dir = 1;
  caught();
  ok(W.talks.length === 1, 'o xa muon tuong => gap lan nua');
  closeTalk(W, 2);
  ok(st.miss === 3, 'xa tuong ma chon 2 => ghi so 3/3');
  closeTalk(W);
  ok(W.result === 'lose' && !W.active, '3 lan ghi so => LOE (K.fail)');
  W.cur.end(W.st, W.def, W.K);
  ok(st.pats.length === 0 && st.blocks.length === 0, 'end() sau khi thua van reset');
}
{
  // nhac len xe khi di bo + HUD
  const W = makeWorld();
  const st = begin(W, 'ch7_escape', mod.SPOTS.hoytay(W.city, W.LAYOUT));
  setRide(W, false);
  ticks(W, 3);
  ok(hasToast(W, 'đi bộ về Phố Cổ thì tới sáng mất'), 'di bo giua duong => nhac phi xe (rideNag)');
  const h1 = W.cur.hud(st, W.def, false);
  ok(h1.prog.includes('Lẩn về Phố Cổ') && h1.prog.includes('bị bắt 0/3') && h1.bar > 0 && h1.bar < 1,
    'hud vi: con duong + so lan ghi so + bar tien do (thuc te bar=' + h1.bar.toFixed(2) + ')');
  st.lightsT = 3;
  const h2 = W.cur.hud(st, W.def, false);
  ok(h2.prog.includes('ĐANG TẮT đèn'), 'hud hien trang thai tat den');
  const h3 = W.cur.hud(st, W.def, true);
  ok(h3.prog.includes('Sneak home') && h3.prog.includes('LIGHTS OFF'), 'hud anh: LIGHTS OFF');
  const nA = W.toasts.filter((t) => t.vi.includes('đi bộ về Phố Cổ')).length;
  ticks(W, 4);
  const nB = W.toasts.filter((t) => t.vi.includes('đi bộ về Phố Cổ')).length;
  ok(nA === 1 && nB === nA, 'nag co cooldown 4s — khong spam (dung lai 1 lan)');
  W.cur.end(W.st, W.def, W.K);
}

// ==================================================================
section('12. tai nguyen chung: geometry chi dispose noi kiem soat (LED m34), con lai nguyen vin');
{
  const badG = ALL_GEO.filter((g) => g.disposed > 0 && !g.__ledExempt);
  const badM = ALL_MAT.filter((m) => m.disposed > 0 && !m.__ledExempt);
  ok(badG.length === 0, 'khong geometry nao bi dispose ngoai LED m34 (' + ALL_GEO.length + ' geometry)');
  ok(badM.length === 0, 'khong material nao bi dispose ngoai LED m34 (' + ALL_MAT.length + ' material)');
}

// ------------------------------------------------------------------ summary
console.log('\n========================================');
console.log('PASS: ' + pass + '   FAIL: ' + fail);
if (fail > 0) { console.log('KET QUOA: FAIL'); process.exit(1); }
console.log('KET QUAA: ALL PASS');
process.exit(0);