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

// tro_anhphong.js dang ky listener keydown/keyup/blur tren window — node khong co
// window, dung ban ghi gia (AP_LISTEN) de kiem tra end() tha listener het.
const AP_LISTEN = [];
globalThis.window = {
  addEventListener: (t, fn) => { AP_LISTEN.push([t, fn]); },
  removeEventListener: (t, fn) => {
    const i = AP_LISTEN.findIndex((e) => e[0] === t && e[1] === fn);
    if (i >= 0) AP_LISTEN.splice(i, 1);
  },
};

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
  BoxGeometry: Geo, CylinderGeometry: Geo, SphereGeometry: Geo, CircleGeometry: Geo, ConeGeometry: Geo,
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
    copCloth: 0xf9d854, policeStripe: 0xb3e5fc, copPants: 0x1a237e, // tro_anhphong (ao vang)
  };
  const veh = {
    type: 'scooter', group: new Group(), honkCount: 0,
    honk() { this.honkCount++; },
    state: { x: opts.vx ?? 506, z: opts.vz ?? -184, y: 0, heading: opts.vh ?? 0, speed: opts.vspeed ?? 0, vx: 0, vz: 0, steer: 0, throttle: 0, brake: 0, lean: 0 },
  };
  const player = {
    group: new Group(),
    state: { x: opts.px ?? 506, z: opts.pz ?? -184, heading: 0, speed: opts.vspeed ?? 0, onFoot: !!opts.onFoot, vehicle: opts.noVeh ? null : veh, dead: false, money: opts.money ?? 0 },
    // tro_anhphong: bay toi ngat tu + roi/gan lai xe (init detaches, end() restores)
    teleport(x, z, hd) { player.state.x = x; player.state.z = z; player.state.heading = hd; },
    detachVehicle() { W.detached = (W.detached || 0) + 1; player.state.vehicle = null; },
    attachVehicle(v) { W.attached = (W.attached || 0) + 1; player.state.vehicle = v; },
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
    kerb: (p) => ({ ...p }),   // no streets in this stub: the spot is already off the road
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
    // LOI #64: K.pax trả null — đúng contract headless của hệ pax (#56): không
    // có scene/lib thật thì chương chạy tuyến cũ như trước, mọi call site đều
    // có guard null ("bảo hiểm: handle biến mất → chạy như bản cũ"; `if (st.h)
    // st.h.board({})`). Rig pax thật được test qua smoke ch2/frame (story.js
    // thật) + QA nhiệm vụ trong trình duyệt, không qua smoke này.
    pax: () => null,
    makePoliceCar: () => new Group(),
    // tro_anhphong: doi ao CSGT (tra ve ham "undress") + chu de dang (cue)
    dressPlayer: () => { W.dressed = (W.dressed || 0) + 1; return () => { W.undressed = (W.undressed || 0) + 1; }; },
    cue: (vi, en, color, dur, y) => { W.cues = W.cues || []; W.cues.push({ vi, en: en || '', dur }); },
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
function pickVal(c) { return c.delta != null ? c.delta : (c.dt != null ? c.dt : 0); }
function bestPick(W) {
  const t = W.talks[W.talks.length - 1];
  return t.o.choices.reduce((bi, c, i) => (pickVal(c) > pickVal(t.o.choices[bi]) ? i : bi), 0);
}
function worstPick(W) {
  const t = W.talks[W.talks.length - 1];
  return t.o.choices.reduce((bi, c, i) => (pickVal(c) < pickVal(t.o.choices[bi]) ? i : bi), 0);
}
// su kien theo THANH CANG (m37): tot = dt am nhat, te = dt duong lon nhat
function bestT(W) {
  const t = W.talks[W.talks.length - 1];
  return t.o.choices.reduce((bi, c, i) => (pickVal(c) < pickVal(t.o.choices[bi]) ? i : bi), 0);
}
function worstT(W) {
  const t = W.talks[W.talks.length - 1];
  return t.o.choices.reduce((bi, c, i) => (pickVal(c) > pickVal(t.o.choices[bi]) ? i : bi), 0);
}
function hasToast(W, frag) { return W.toasts.some((t) => t.vi.includes(frag)); }

// ------------------------------------------------------------------ runner
let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ok - ' + msg); }
  else { fail++; console.log('  FAIL - ' + msg); }
}
function section(name) { console.log('\n[' + name + ']'); }

// ------------------------------------------------------------------ load module
// CHUNG.md: file chuong zero-import. CHUNG_TRO.md #3 ngoai le: story_chN.js duoc
// import va goi tro_<ten>.js — cac import khac van caem.
const importSpecs = [...src.matchAll(/^\s*import\s[^;]*?from\s*'([^']+)'/gm)].map((m) => m[1]);
const badSpecs = importSpecs.filter((s) => !/^\.\.?\/tro_[a-z0-9_]+\.js$/.test(s));
if (badSpecs.length) {
  console.error('FAIL: story_ch8.js import ' + badSpecs.join(', ') + ' — CHUNG.md yeu cau zero-import (chi duoc import ./tro_*.js)');
  process.exit(1);
}
// tro_anhphong.js noi vung cung data:URL: bo 4 import cua no (bare 'three' node khong
// giai quoc duoc) + ha export thanh const thuong; stub headless dung truoc no.
const troPath = path.join(__dir, '..', 'src', 'addons', 'tro_anhphong.js');
const troSrc = readFileSync(troPath, 'utf8')
  .replace(/^\s*import\s[^;]*;/gm, '')
  .replace('export const troAnhPhong', 'const troAnhPhong');
const apStub = `
// ---- stub headless cho 4 import chi-dung-o-trinh-duyet cua tro_anhphong.js ----
const getLib = () => ({
  count: 4,
  randomColors: () => ({}),
  spawn: () => ({ group: {
    children: [], parent: null, visible: true, userData: {},
    position: { x: 0, y: 0, z: 0, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; } },
    rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 },
    add(o) { if (o.parent) o.parent.remove(o); o.parent = this; this.children.push(o); },
    remove(o) { const i = this.children.indexOf(o); if (i >= 0) { this.children.splice(i, 1); o.parent = null; } },
    traverse(cb) { cb(this); for (const c of this.children.slice()) c.traverse(cb); },
  } }),
});
const buildScooter = (THREE) => { const g = new THREE.Group(); g.userData.seat = { y: 0.78, z: -0.38 }; return g; };
const upgradeScooter = (THREE, g, kind, opts) => { g.userData.bikeKind = kind; if (opts && opts.onSwap) opts.onSwap(g); };
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const seatRider = (THREE, g, c) => { g.userData.rider = c; };
const spokeBikeWheels = () => {};
`;
const ch8Body = src.replace(/^\s*import\s[^;]*;/gm, '');
const combined = apStub + '\n' + troSrc + '\n' + ch8Body;
const mod = await import('data:text/javascript;base64,' + Buffer.from(combined, 'utf8').toString('base64'));
// tro_nemdep.js (minigame NÉM DÉP của m39): nạp thẳng lõi thuần bằng data URL để
// test logic + lái bot headless qua nhánh stepGame của tickDog (không mount DOM).
const ndSrc = readFileSync(path.join(__dir, '..', 'src', 'addons', 'tro_nemdep.js'), 'utf8');
const ndm = await import('data:text/javascript;base64,' + Buffer.from(ndSrc, 'utf8').toString('base64'));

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
    giverName: 'Quang Xích (giang hồ mạng)', spot: 'oq',
    joke: 'Camera quay đúng cái đầu hói của Quang Xích. "Đó là thí nghiệm đối chứng!"',
    captions: [
      ['Hợp tác với giang hồ mạng 200k người theo dõi. Tóc chưa mọc nhưng người theo dõi thì mọc 📈', '@quangxich_official', 'nhớ bấm theo dõi 🙏'],
      ['Khoa học chứng minh: nước mọc tóc làm mọc... đơn hàng.', '@khach_hoi', 'em mua 3 chai'],
      ['Đầu anh Quang sáng hơn xe LED của tôi.', '@quangxich_official', 'xóa đi em'],
    ],
  },
  {
    id: 'ch8m37', num: 37, title: 'Đi giải quyết', type: 'ch8_stern', reward: 90000,
    giverName: 'Quang Xích (giang hồ mạng)', spot: 'oq',
    joke: 'Hai bên suýt đánh nhau thật, vì ai cũng đòi trả tiền lẩu.',
    captions: [
      ['Đi giải quyết về. Đã giải quyết: 2 nồi lẩu.', '@quangxich_official', 'GIẢI QUYẾT XONG ✅ anh em một nhà 🙏'],
      ['Giang hồ bây giờ đánh nhau bằng... hóa đơn.', '@hoi_hangbuom', 'lần sau bọn tao trả'],
      ['Căng thẳng tột độ. Nước lẩu sôi.', '@beo_tahien', 'sao không rủ tao'],
    ],
  },
  {
    id: 'ch8m38', num: 38, title: 'Nhận việc Đại ca', type: 'ch8_deal', reward: 100000,
    giverName: 'Đại ca Hàng Bạc', spot: 'hangbac',
    joke: 'Nội quy có ba câu. Minh phạm câu đầu tiên ngay lúc vừa đọc xong.',
    captions: [
      ['Hôm nay được lên chức. Chức gì thì không được nói 🤫', '@daica_hangbac', 'xóa bài đi'],
      ['Gặp lại người bo 500k. Lần này anh ấy không bo nữa.', '@daica_hangbac', 'lần này trả lương'],
      ['Công việc mới: tài xế riêng. Sếp đeo kính cả ban đêm.', '@daica_hangbac', 'XÓA'],
    ],
  },
  {
    id: 'ch8m39', num: 39, title: 'Mang chó đi chơi 📒', type: 'ch8_dog', reward: 110000,
    giverName: 'Đại ca Hàng Bạc', spot: 'hangbac',
    joke: 'Con chó mê đi xe máy quá. Trả về rồi, nó ngồi ở cổng đợi Minh tới đón tiếp.',
    captions: [
      ['Hôm nay dắt chó đi dạo. Có 30 người cầm dép chạy theo.', '@lang_vietHung', 'con chó còn vẫy chào bọn tôi 🐕'],
      ['Bạn mới của tôi thích đi xe máy hơn cả Béo.', '@beo_tahien', '😡'],
      ['Đã trả chó về. Chó không muốn về.', '@chu_cho', 'mai lại đón nó nhé, cả xóm ngủ ngon lắm'],
    ],
  },
  {
    id: 'ch8m40', num: 40, title: 'Một ngày làm anh Phong', type: 'tro_anhphong', reward: 95000,
    giverName: 'Đại ca Hàng Bạc', spot: 'hangbac',
    joke: 'Đêm ấy Minh nhắn Đại ca: "Vụ đinh em xin thôi." Đại ca trả lời: "Anh cũng vừa bị xịt lốp."',
    captions: [
      ['Một ngày làm anh Phong: bắt 10 vụ vi phạm, 0 cái mũ bảo hiểm cho người khác', '@tiemva_ongBa', 'vá cho cháu giá đặc biệt: gấp đôi 😏'],
      ['Nghệ danh giao thông: "anh Phong". Người quen nhận ra: 0. Uy tín: hết.', '@anhPhong_CSKV', '📒'],
      ['Gieo gió gặt bão. Gieo đinh gặt... xịt lốp.', '@baTu_nuocche', 'đúng rồi'],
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
  ok(mod.CHAPTER.quote === 'Anh em mình cứ phải sống tử tế, nhớ bấm theo dõi kênh anh. — Quang Xích', 'CHAPTER.quote verbatim');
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
    ok(!m.hoso, w.id + ': khong dat def.hoso (chương 8 tu goi K.hoso cho dog/anhphong)');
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
  const hbd = mod.SPOTS.hangbac(city, L);
  ok(hbd.x === L.oq.x0 + 3 * L.oqStreet && hbd.z === L.oq.z1 - 2 * L.oqStreet, 'hangbac: suy ra tu LAYOUT.oq + oqStreet (khong hard-code)');
  ok(hbd.name === 'số 5 Hàng Bạc', 'hangbac: name');
  const lg = mod.SPOTS.lang(city, L);
  ok(lg.x === (L.modern.x0 + L.modern.x1) / 2 && lg.z === L.modern.z0 + 60, 'lang: rìa bắc LAYOUT.modern');
  ok(lg.name === 'Làng Ven Đô', 'lang: name');
  const lg2 = mod.SPOTS.lang({ pois: { modern: { x: 690, z: 700 } } }, {});
  ok(lg2.x === 690 && lg2.z === 700, 'lang: fallback pois.modern');
  const lg3 = mod.SPOTS.lang({}, {});
  ok(lg3.x === 680 && lg3.z === 480, 'lang: fallback literal');
  const va = mod.SPOTS.va(city, L);
  ok(va.x === L.oq.x0 + 5 * L.oqStreet && va.z === L.oq.z1 - 5 * L.oqStreet, 'va: suy ra tu LAYOUT.oq + oqStreet (khong hard-code)');
  ok(va.name === 'Tiệm vá ông Ba', 'va: name');
  const va2 = mod.SPOTS.va({}, {});
  ok(va2.x === 630 && va2.z === -370, 'va: fallback literal 320+5*62, -60-5*62');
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
  ok(W.props.length === 2, 'm36: 2 đạo cụ (camera rig + Quang Xích)');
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
  ok(hasToast(W, 'Người xem bỏ đi hết'), 'm36: toast bao thua');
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

// ------------------------------------------------------------------ m37: giữ mặt nghiêm
const OQ = { x: 599, z: -339 };
const HB = { x: 754, z: -184 }; // hangbuom = oq.x0+7*62 (cot Hang Buom), oq.z1-2*62
function sternAt(W, f) {
  driveTo(W, OQ.x + (HB.x - OQ.x) * f, OQ.z + (HB.z - OQ.z) * f, 0);
}
section('5. m37 ch8_stern — init + hud + beacon');
{
  const W = makeWorld();
  const spot = mod.SPOTS.oq(W.city, W.LAYOUT);
  setRide(W, true);
  const st = begin(W, 'ch8_stern', spot);
  ok(W.result === null, 'm37: init khong ket thuc');
  ok(st.tension === 0 && st.evIdx === 0, 'm37: tension=0, evIdx=0');
  ok(W.beacons.length === 1 && W.beacons[0].x === HB.x && W.beacons[0].z === HB.z, 'm37: beacon toi hangbuom');
  ok(Math.abs(st.d0 - Math.hypot(HB.x - OQ.x, HB.z - OQ.z)) < 0.01, 'm37: d0 ~ 219.2 m');
  const h = W.cur.hud(st, W.def, false);
  ok(h && h.prog.includes('219 m') && h.bar === 0, 'm37: hud co khoang cach + bar 0');
  ok(W.hoso === undefined, 'm37: khong ghi ho so');
}
section('6. m37 ch8_stern — 3 su kien theo cong, den goal -> WIN');
{
  const W = makeWorld();
  const spot = mod.SPOTS.oq(W.city, W.LAYOUT);
  setRide(W, true);
  const st = begin(W, 'ch8_stern', spot);
  sternAt(W, 0.26); ticks(W, 1);
  ok(W.talks.length === 1 && st.evIdx === 1, 'm37: su kien 1 o cong 0.25');
  closeTalk(W, bestT(W));
  ok(st.talking === false && st.tension === 0, 'm37: chon cau tot -> tension 0');
  sternAt(W, 0.56); ticks(W, 1);
  ok(W.talks.length === 1 && st.evIdx === 2, 'm37: su kien 2 o cong 0.55');
  closeTalk(W, bestT(W));
  sternAt(W, 0.86); ticks(W, 1);
  ok(W.talks.length === 1 && st.evIdx === 3, 'm37: su kien 3 o cong 0.85');
  closeTalk(W, bestT(W));
  ok(W.result === null, 'm37: chua xong sau 3 su kien');
  driveTo(W, HB.x, HB.z, 0); ticks(W, 1);
  ok(W.result === 'win', 'm37: den goal -> WIN');
  mod.TYPES.ch8_stern.end(st, W.def, W.K);
  ok(st.over === true && st.talking === false, 'm37: end() dat over/talking');
}
section('7. m37 ch8_stern — qua toc do + lai vo -> mat mat (LOSE)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.oq(W.city, W.LAYOUT);
  setRide(W, true);
  const st = begin(W, 'ch8_stern', spot);
  driveTo(W, OQ.x, OQ.z, 45);
  W.veh.state.steer = 1;
  ticks(W, 5);
  ok(st.tension > 0, 'm37: chay qua toc do + be lai -> tension tang');
  ticks(W, 35); // ~40 tick * 0.0254/tick -> vuot 0.7 roi day len 1
  ok(hasToast(W, 'Sắp phì cười rồi'), 'm37: toast canh bao khi tension > 0.7');
  ticks(W, 10);
  ok(W.result === 'lose' && st.tension === 1, 'm37: tension day -> LOSE');
  // đi êm thì tension tụt về 0
  const W2 = makeWorld();
  setRide(W2, true);
  const st2 = begin(W2, 'ch8_stern', mod.SPOTS.oq(W2.city, W2.LAYOUT));
  st2.tension = 0.2;
  driveTo(W2, OQ.x, OQ.z, 0);
  ticks(W2, 60); // relax 0.045/s * 6s = 0.27 > 0.2
  ok(st2.tension === 0, 'm37: di em -> tension ve 0 (relax)');
}
section('8. m37 ch8_stern — nag khi đi bộ + chon cau te lam fail tu onPick');
{
  const W = makeWorld();
  const spot = mod.SPOTS.oq(W.city, W.LAYOUT);
  setRide(W, false);
  const st = begin(W, 'ch8_stern', spot);
  ticks(W, 3);
  ok(hasToast(W, 'phải ngồi trên xe'), 'm37: nag khi xuong xe');
  setRide(W, true);
  sternAt(W, 0.26); ticks(W, 1);
  ok(W.talks.length === 1, 'm37: su kien fire');
  st.tension = 0.8;
  closeTalk(W, worstT(W));
  ok(W.result === 'lose', 'm37: cau te + tension ca -> fail tu onPick');
  ok(st.tension === 1, 'm37: tension kep 1');
}

// ------------------------------------------------------------------ m38: nhận việc Đại ca
function pickAct(W, act) {
  const t = W.talks[W.talks.length - 1];
  const i = t.o.choices.findIndex((c) => c.act === act);
  if (i < 0) throw new Error('pickAct: khong tim thay lua chon ' + act);
  return i;
}
section('9. m38 ch8_deal — init + hud + hoi nhan viec sau delay');
{
  const W = makeWorld();
  const spot = mod.SPOTS.hangbac(W.city, W.LAYOUT);
  setRide(W, false);
  const st = begin(W, 'ch8_deal', spot);
  ok(W.result === null, 'm38: init khong ket thuc');
  ok(st.declined === 0 && st.asked === false, 'm38: declined=0, asked=false');
  ok(W.talks.length === 0, 'm38: chua hoi ngay (intro con mo)');
  ticks(W, 13); // 1.3s > talkDelay 1.2
  ok(W.talks.length === 1 && st.asked === true && st.talking === true, 'm38: hoi nhan viec sau talkDelay');
  ok(W.talks[0].o.choices.length === 2, 'm38: 2 phuong an (nhan / tu choi)');
  ok(W.talks[0].lines[0].sp === 'Đại ca', 'm38: loi hoi cua Dai ca');
  const h = W.cur.hud(st, W.def, false);
  ok(h && h.bar === -1 && h.prog.includes('0/3'), 'm38: hud bar -1 (an), prog 0/3');
  const hEn = W.cur.hud(st, W.def, true);
  ok(hEn.prog.includes('declined 0/3'), 'm38: hud en');
}
section('10. m38 ch8_deal — nhan viec -> WIN (pre-talk verbatim)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.hangbac(W.city, W.LAYOUT);
  setRide(W, false);
  const st = begin(W, 'ch8_deal', spot);
  ticks(W, 13);
  closeTalk(W, pickAct(W, 'accept'));
  ok(W.result === 'win', 'm38: nhan viec -> win');
  ok(W.succeedPre && W.succeedPre.length === 3, 'm38: pre-talk 3 dong');
  ok(W.succeedPre[0].vi === 'Tốt. Không hỏi, không mở, không chậm.', 'm38: pre dong 1 verbatim');
  ok(W.succeedPre[2].vi === 'Lái.', 'm38: pre dong 3 = "Lái."');
  ok(st.over === true, 'm38: over=true sau khi nhan');
  mod.TYPES.ch8_deal.end(st, W.def, W.K);
  ok(st.talking === false && st.over === true, 'm38: end() dat over/talking');
}
section('11. m38 ch8_deal — tu choi 3 lan -> LOSE (Dai ca hoi lai tang dan)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.hangbac(W.city, W.LAYOUT);
  setRide(W, false);
  const st = begin(W, 'ch8_deal', spot);
  ticks(W, 13);
  closeTalk(W, pickAct(W, 'decline'));
  ok(st.declined === 1 && W.result === null, 'm38: tu choi lan 1 chua thua');
  ok(W.talks.length === 1 && st.talking === true, 'm38: Dai ca hoi lai ngay');
  ok(W.talks[0].lines[0].vi.includes('hỏi lại nhé'), 'm38: loi hoi lai cap 2');
  ok(hasToast(W, 'hỏi lại (1/3)'), 'm38: toast bao hoi lai 1/3');
  closeTalk(W, pickAct(W, 'decline'));
  ok(st.declined === 2, 'm38: tu choi lan 2');
  ok(W.talks[0].lines[0].vi.includes('lần cuối'), 'm38: loi hoi lan cuoi');
  closeTalk(W, pickAct(W, 'decline'));
  ok(W.result === 'lose' && st.declined === 3, 'm38: tu choi du maxDecline -> LOSE');
  ok(st.over === true, 'm38: over=true khi fail');
}

// ------------------------------------------------------------------ m39: mượn chó ở làng
const LG = { x: 680, z: 480 };    // lang = tâm bắc LAYOUT.modern (fixture)
const HBAC = { x: 506, z: -184 }; // hangbac = oq.x0+3*62, oq.z1-2*62 — góc Hàng Bạc × Hàng Bồ (vị trí player mặc định của fixture)
function dogStart(W) {
  setRide(W, true);
  return begin(W, 'ch8_dog', mod.SPOTS.hangbac(W.city, W.LAYOUT));
}
function dogToMeet(W, st) {
  driveTo(W, LG.x, LG.z, 0);
  ticks(W, 1);
  return st.phase; // 'meet'
}
function dogAfterMeet(W, st) {
  if (W.talks.length) closeTalk(W, null); // talk meet không có choices -> after()
}
function gateOf() {
  const dx = HBAC.x - LG.x, dz = HBAC.z - LG.z;
  const d = Math.hypot(dx, dz);
  return { x: LG.x + (dx / d) * 170, z: LG.z + (dz / d) * 170 };
}
section('12. m39 ch8_dog — init + hud + props');
{
  const W = makeWorld();
  const st = dogStart(W);
  ok(W.result === null, 'm39: init khong ket thuc');
  ok(st.phase === 'go' && st.miss === 0 && st.over === false, 'm39: phase go, miss=0');
  ok(W.beacons.length === 1 && W.beacons[0].x === LG.x && W.beacons[0].z === LG.z, 'm39: beacon toi lang');
  ok(W.props.length === 6, 'm39: 6 props (cho + chu cho + 4 dan lang)');
  const d0 = Math.hypot(LG.x - HBAC.x, LG.z - HBAC.z);
  ok(Math.abs(st.dGoal - d0) < 0.01, 'm39: dGoal ~ ' + d0.toFixed(1) + ' m tu diem bat dau');
  const h = W.cur.hud(st, W.def, false);
  ok(h && h.bar === -1 && h.prog.includes(Math.round(d0) + ' m'), 'm39: hud go bar -1, prog con ' + Math.round(d0) + ' m');
  ok(W.hoso === undefined, 'm39: khong ghi ho so luc init');
  mod.TYPES.ch8_dog.end(st, W.def, W.K);
  ok(st.over === true && st.talking === false, 'm39: end() dat over/talking');
}
section('13. m39 ch8_dog — mượn chó -> fleeing -> gần cổng: nemtalk verbatim -> fallback headless -> gate -> WIN + hoso dog');
{
  const W = makeWorld();
  const st = dogStart(W);
  ok(W.def.objective.vi === 'Tới làng ven đô mượn con chó rồi chở nó về. Dân làng tưởng trộm chó, ném dép chặn cổng: ném trả cho họ tin là được.', 'm39: objective verbatim');
  ok(dogToMeet(W, st) === 'meet' && W.talks.length === 1, 'm39: den lang -> meet talk');
  ok(W.talks[0].lines.length === 3 && !W.talks[0].o.choices, 'm39: meet talk 3 dong, khong choices');
  dogAfterMeet(W, st);
  ok(st.phase === 'flee' && st.talking === false, 'm39: after() -> phase flee');
  ok(W.props.length === 7, 'm39: them prop cong lang');
  const g = gateOf();
  ok(Math.abs(st.gx - g.x) < 0.5 && Math.abs(st.gz - g.z) < 0.5, 'm39: gate = lang + huong_ve_nha * gateD');
  ok(W.beacons.length === 1 && Math.abs(W.beacons[0].x - st.gx) < 0.01, 'm39: beacon toi gate');
  ok(Math.abs(st.dg0 - 170) < 1, 'm39: dg0 ~ gateD=170 m');
  const h = W.cur.hud(st, W.def, false);
  ok(h && h.bar >= 0 && h.prog.includes('còn'), 'm39: hud flee co bar + con');
  // gần cổng (dGoal < nemTrig=26) -> dân làng chặn đường: nemtalk verbatim
  driveTo(W, g.x, g.z, 0);
  ticks(W, 1);
  ok(st.phase === 'nemtalk' && st.talking === true, 'm39: toi gan cong -> nemtalk');
  ok(W.talks.length === 1 && W.talks[0].lines.length === 3 && !W.talks[0].o.choices, 'm39: nemtalk 3 dong, khong choices');
  ok(W.talks[0].lines[0].vi === 'Thằng kia! Bỏ con chó xuống!', 'm39: nemtalk dong 1 verbatim');
  ok(W.talks[0].lines[1].vi === 'Cháu mượn thật mà! Cháu có hỏi rồi!', 'm39: nemtalk dong 2 verbatim');
  ok(W.talks[0].lines[2].vi === 'Trộm nào chẳng bảo thế! Bà con đâu, tháo dép ra!', 'm39: nemtalk dong 3 verbatim');
  closeTalk(W, null);
  // headless: FakeTHREE khong co Points -> mount nemdep bo qua, ra cổng ngay
  ok(st.phase === 'gate' && st.ndDone === true && st.nd === null, 'm39: headless -> bo qua minigame, phase gate');
  ok(W.beacons.length === 1 && Math.abs(W.beacons[0].x - st.gx) < 0.01, 'm39: beacon lai toi gate');
  ticks(W, 1);
  ok(W.result === 'win', 'm39: den gate khi dang lai -> WIN');
  ok(W.succeedPre && W.succeedPre.length === 0, 'm39: succeed([])');
  ok(W.hoso && W.hoso.length === 1 && W.hoso[0].kind === 'dog', 'm39: K.hoso kind dog');
}
// ------------------------------------------------------------------ NÉM DÉP headless
// Bot lái lõi thuần qua nhánh stepGame cua tickDog (st.nd = {mod, G, handle:null}).
function ndBotStep(W, duck, bad) {
  const G = W.st.nd && W.st.nd.G;
  if (!G) return;
  if (G.phase === 'minhAim' && !G.solved) {
    G.solved = true;
    let ang = 55 * Math.PI / 180, pow = 1;
    if (bad) { ang = 0.15; pow = 0.2; } // ném đại, trúng gì thì trúng
    else {
      const alive = G.vill.filter((v) => !v.down);
      const tgt = alive.length ? Math.min.apply(null, alive.map((v) => v.s)) : 6.4;
      const sol = ndm.solveThrow(G, tgt);
      if (sol) { ang = sol.angle; pow = sol.power; }
    }
    // press() reset power=0 → phải set góc/lực SAU press, trước release
    ndm.press(G, 'Space');
    G.angle = ang; G.power = pow;
    ndm.release(G, 'Space');
  } else if (G.phase !== 'minhFly') G.solved = false;
  if (duck && G.phase === 'villFly' && G.duckWin && G.duckT <= 0) ndm.press(G, 'ArrowDown');
}
function nemdepSetup(W) {
  const st = dogStart(W);
  dogToMeet(W, st); dogAfterMeet(W, st);
  st.nd = { mod: ndm, G: ndm.newGame(20261229), handle: null };
  st.phase = 'nemdep'; st.talking = false;
  return st;
}
section('13b. m39 NÉM DÉP — bot giỏi THẮNG -> nemwin verbatim -> gate -> WIN');
{
  const W = makeWorld();
  const st = nemdepSetup(W);
  const h = W.cur.hud(st, W.def, false);
  ok(h && h.prog.includes('hạ 0/4') && h.prog.includes('dính 0/3') && h.prog.includes('tổ ong'), 'm39: hud nemdep vi 0/4, 0/3, to ong');
  const hEn = W.cur.hud(st, W.def, true);
  ok(hEn && hEn.prog.includes('down 0/4') && hEn.prog.includes('hits 0/3'), 'm39: hud nemdep en');
  let t = 0;
  while (t < 200 && !W.result && st.phase === 'nemdep') {
    W.cur.tick(0.05, st, W.def, W.K); t += 0.05;
    ndBotStep(W, true, false);
  }
  ok(st.phase === 'nemwin' && st.talking === true, 'm39: bot gioi thang -> nemwin (' + t.toFixed(1) + 's)');
  ok(t < 120, 'm39: ca trong duoi 120s');
  ok(W.talks.length === 1 && W.talks[0].lines.length === 3, 'm39: nemwin talk 3 dong');
  ok(W.talks[0].lines[0].vi === 'Khoan! Nó ném trả dép à? Trộm chó ai lại trả dép bao giờ!', 'm39: truong lang verbatim 1');
  ok(W.talks[0].lines[1].vi === 'Ừ nhỉ. Mà trả đúng đôi nữa.', 'm39: dan lang verbatim');
  ok(W.talks[0].lines[2].vi === 'Thế thì đi đi cháu. Chiều nhớ đưa nó về, với cả đưa hộ bác chiếc bên trái.', 'm39: truong lang verbatim 3');
  closeTalk(W, null);
  ok(st.phase === 'gate' && st.winT > 0, 'm39: sau nemwin -> gate, cho mo sap (winT)');
  ticks(W, 20); // winT 1.4s het -> finishNem
  ok(st.nd === null && st.ndDone === true, 'm39: finishNem don mount, ndDone');
  driveTo(W, st.gx, st.gz, 0);
  ticks(W, 1);
  ok(W.result === 'win' && W.hoso && W.hoso[0].kind === 'dog', 'm39: choi cho ra cong -> WIN + hoso dog');
}
section('13c. m39 NÉM DÉP — bot khong ne -> DINH 3 -> toast verbatim + replay, khong fail nhiem vu');
{
  const W = makeWorld();
  const st = nemdepSetup(W);
  const G0 = st.nd.G;
  let t = 0;
  while (t < 120 && st.nd && st.nd.G === G0 && !W.result) {
    W.cur.tick(0.05, st, W.def, W.K); t += 0.05;
    ndBotStep(W, false, true); // khong nu, nem dai
  }
  ok(W.result === null, 'm39: thua minigame khong fail nhiem vu');
  ok(st.phase === 'nemdep' && st.nd && st.nd.G !== G0, 'm39: lose -> replay game moi (' + t.toFixed(1) + 's)');
  ok(st.nd.G.hits === 0 && st.nd.G.down === 0 && st.nd.G.round === 0, 'm39: game moi reset hits/down/round');
  ok(hasToast(W, 'Tổ ong trúng trán! Có cả vân.'), 'm39: toast to ong trung tran verbatim');
  ok(hasToast(W, 'Dính ba phát dép, cún nhảy xuống đứng về phe dân làng. Ném lại nhé!'), 'm39: toast thua verbatim');
}
section('13d. tro_nemdep loi thuan — twist con 2 + fetch + dep lua phien + guoc do sap');
{
  const G = ndm.newGame(31337);
  ok(G.vill.length === 4 && G.vill.filter((v) => v.hat).length === 2, 'ndp: 4 dan lang, 2 cai non');
  ok(ndm.sandalOf(G).id === 'ong', 'ndp: round 0 -> to ong');
  G.down = 1; G.vill[0].down = true; G.twist = false;
  // bat twist qua stepGame: hitVill khi down dat 2 -> emit twist + trayUp
  const before = G.evq.length;
  G.phase = 'minhFly';
  // dep bay tu Minh (s=-20) ve dan lang: cat qua vill cuoi (s=6.4) voi yc ~1.0
  G.proj = { from: 'minh', s: 6.2, y: 1.0, vs: 14, vy: 0, g: 16, type: 'lao' };
  ndm.stepGame(G, 1 / 60);
  ok(G.down === 2, 'ndp: hitVill tang down');
  ok(G.twist === true && G.trayUp === true, 'ndp: con 2 -> twist + tray up');
  ok(G.evq.slice(before).some((e) => e.t === 'twist'), 'ndp: emit twist');
  // fetch: villDone transition voi rnd thap -> throwsLeft 2 + event fetch (deterministic)
  const G3 = ndm.newGame(5);
  G3.twist = true; G3.rnd = () => 0.1; // chac chan < 0.35
  G3.phase = 'villFly';
  G3.proj = { from: 'vill', s: -19.5, y: 0.5, vs: -1, vy: 0, g: 9.8, type: 'lao' };
  let sawFetch = false;
  for (let k = 0; k < 120 && !sawFetch; k++) {
    ndm.stepGame(G3, 1 / 30);
    for (const e of ndm.drainEvents(G3)) if (e.t === 'fetch') sawFetch = true;
  }
  ok(sawFetch && G3.throwsLeft === 2, 'ndp: twist + rnd thap -> fetch, 2 luot nem');
  ok(G3.hits === 1, 'ndp: khong nei -> tinh 1 pham');
  ok(G3.round === 1 && ndm.sandalOf(G3).id === 'lao', 'ndp: round++ -> dep lua phien (lao)');
  // guoc: nam tren sap -> do sap
  const G2 = ndm.newGame(99);
  G2.phase = 'minhFly';
  G2.proj = { from: 'minh', s: -0.2, y: 1.0, vs: 13, vy: -2, g: 26, type: 'guoc' };
  ndm.stepGame(G2, 1 / 60);
  ok(G2.stallDown === true, 'ndp: guoc trung sap -> stallDown');
  // replayGame: seed khac, over false
  const Gr = ndm.replayGame(G2);
  ok(Gr !== G2 && Gr.over === false && Gr.hits === 0 && Gr.seed !== G2.seed, 'ndp: replayGame tao game moi');
}
section('14. m39 ch8_dog — bi chan bat -> chon thoat -> dan lang bi day lui');
{
  const W = makeWorld();
  const st = dogStart(W);
  dogToMeet(W, st); dogAfterMeet(W, st);
  const v = st.vills[0];
  driveTo(W, v.x + 2, v.z, 0);
  ticks(W, 1);
  ok(W.talks.length === 1 && st.talking === true, 'm39: bi dan lang chan -> hoi thoai 3 lua chon');
  ok(W.talks[0].o.choices.length === 3, 'm39: 3 phuong an thoat');
  closeTalk(W, pickAct(W, 'escape'));
  ok(W.result === null && st.cool === 6, 'm39: chon thoat -> cool 6s, khong thua');
  const dAfter = Math.hypot(v.x - W.player.state.x, v.z - W.player.state.z);
  ok(dAfter > 20, 'm39: dan lang bi day lui >= 22m (dist ' + dAfter.toFixed(1) + ')');
  ok(st.miss === 0, 'm39: miss khong tang khi thoat');
  const h = W.cur.hud(st, W.def, false);
  ok(h && h.prog.includes('0/3'), 'm39: hud flee hien miss 0/3');
}
section('15. m39 ch8_dog — 3 lan dép trúng -> LOSE');
{
  const W = makeWorld();
  const st = dogStart(W);
  dogToMeet(W, st); dogAfterMeet(W, st);
  for (let i = 0; i < 3 && !W.result; i++) {
    const v = st.vills[0];
    driveTo(W, v.x + 2, v.z, 0);
    ticks(W, 1);
    ok(W.talks.length === 1, 'm39: lan ' + (i + 1) + ' bi chan');
    closeTalk(W, pickAct(W, 'hit'));
    ok(st.miss === i + 1, 'm39: miss ' + (i + 1) + '/3');
    ok(hasToast(W, 'dép đã bay tới'), 'm39: toast dep trung xe (lan ' + (i + 1) + ')');
    driveTo(W, 900, 900, 0); // lui ra xa cho cool het ma khong bi chan lai
    ticks(W, 25);
  }
  ok(W.result === 'lose' && st.over === true, 'm39: du 3 lan -> LOSE tu onPick');
  ok(st.talking === false, 'm39: talking reset khi fail');
}
section('16. m39 ch8_dog — xuong xe giua flight -> nag, cún di theo xe');
{
  const W = makeWorld();
  const st = dogStart(W);
  dogToMeet(W, st); dogAfterMeet(W, st);
  setRide(W, false);
  ticks(W, 3);
  ok(hasToast(W, 'Cún đang ngồi sau xe'), 'm39: nag khi bo xe trong flee');
  ok(st.nagCd > 0, 'm39: cooldown nag du dat');
  setRide(W, true);
  driveTo(W, LG.x + 5, LG.z + 5, 0);
  ticks(W, 1);
  ok(W.result === null, 'm39: len lai xe -> choi tiep');
  ok(st.dog && Math.abs(st.dog.position.x - W.player.state.x) < 1e-6 && Math.abs(st.dog.position.z - W.player.state.z) < 1e-6, 'm39: cún di theo xe');
}

// ------------------------------------------------------------------ m40: một ngày làm anh Phong
// Tro chay trong giaoc mo: fixture khong co duong nen ngat tu = {0,0} (fallback
// pickJunction). Xe bi ep vao st.bikes truc tiep (apBike) de kiem dinh huong.
function apStart(W, onFoot = false) {
  AP_LISTEN.length = 0;                  // section truoc khong goi end() -> listener cu con sot
  setRide(W, !onFoot);
  return begin(W, 'tro_anhphong', mod.SPOTS.hangbac(W.city, W.LAYOUT));
}
function apPlay(W, st) {           // dong hoi thoai mo -> the Man 1 (card) -> stage play
  closeTalk(W, null);
  if (st.stage === 'card') { st.cardT = 0; W.cur.tick(0.1, st, W.def, W.K); }
  st.spawnT = 1e9;                 // khong cho xe tu xuat hien lam loan lan test
  return st;
}
function apBike(W, st, kind, d = 20) {
  const j = st.j;
  const g = new Group();
  const b = { g, driver: null, kind, viol: kind !== 'clean' && kind !== 'cargo', fx: 0, fz: 1, lane: 0, d, spd: 10, state: 'run' };
  g.position.set(j.x, 0.02, j.z - d);   // dung phia sau, di den ngat tu (giong spawnBike)
  W.scene.add(g);
  st.bikes.push(b);
  st.spawnT = 1e9;
  return b;
}
function apAim(st, b) {            // xoay nguoi choi nhìn thẳng vào xe
  st.yaw = Math.atan2(b.g.position.x - st.j.x, b.g.position.z - st.j.z);
}
function apWhistle(W, st) {
  return mod.TYPES.tro_anhphong.key({ code: 'Space', preventDefault() {} }, st, W.def, W.K);
}
function apTick(W, st, n, h = 0.1) {
  for (let i = 0; i < n && !W.result; i++) W.cur.tick(h, st, W.def, W.K);
}
section('17. m40 tro_anhphong — init: mo uoc giac mo (dong bang, ao vang, teleport)');
{
  const W = makeWorld();
  const st = apStart(W);
  ok(W.result === null, 'm40: init khong ket thuc');
  ok(st.stage === 'dream' && st.over === false, 'm40: stage dream, chua over');
  ok(W.ctx.state.clockRate === 0, 'm40: dong ho mo bang 0 (clockRate=0)');
  ok(W.dressed === 1 && typeof st.undress === 'function', 'm40: doi ao CSGT (dressPlayer)');
  ok(W.player.state.x === st.j.x && W.player.state.z === st.j.z, 'm40: bay toi ngat tu (teleport)');
  ok(W.detached === 1, 'm40: roi khoi xe — Minh de xe lai, di bo trong gio');
  ok(W.props.length === 1 && W.props[0].children && W.props[0].children.length === 2, 'm40: marker mui ten vang (Group chop + vành, addProp)');
  ok(W.talks.length === 1 && W.talks[0].lines[0].vi === 'Minh ngủ thật. Và mơ thấy mình mặc áo vàng.', 'm40: loi dan mo verbatim');
  ok(!W.cues || W.cues.length === 0, 'm40: bo chu vang lon giua man (khong cue — muc 1)');
  ok(AP_LISTEN.length === 3, 'm40: 3 listener (keydown/keyup/blur)');
  ok(W.ctx.freeCam == null, 'm40: chua co freeCam truoc tick dau');
  const h = W.cur.hud(st, W.def, false);
  ok(h && h.bar === 0 && h.prog.includes('Bắt đúng 0/10') && h.prog.includes('Uy tín 5'), 'm40: hud 0/10, uy tin 5');
  const hEn = W.cur.hud(st, W.def, true);
  ok(hEn.prog.includes('Caught 0/10') && hEn.prog.includes('trust 5'), 'm40: hud en');
  apTick(W, st, 1);
  ok(W.ctx.freeCam && W.ctx.freeCam.p[1] === 1.78, 'm40: tick dau -> camera qua vai (freeCam)');
  ok(W.player.state.x === st.j.x && Math.abs(W.st.yaw) < 1e-9, 'm40: dinh Minh tai tam ngat tu');
  closeTalk(W, null);
  ok(st.stage === 'card' && st.cardT > 0, 'm40: dong hoi thoai mo -> the Man 1 (card, world frozen)');
  ok(hasToast(W, 'Màn 1: thổi còi ai vượt đèn đỏ'), 'm40: toast the nguyen van + nho (muc 1+2)');
  apTick(W, st, 29);                 // 2.9s > cardT 2.8
  ok(st.stage === 'play', 'm40: het the -> stage play');
  ok(W.hoso === undefined, 'm40: khong ghi ho so luc init');
}
section('18. m40 tro_anhphong — toi coi: bat dung +1, toi sai -1, het uy tin -> LOSE');
{
  const W = makeWorld();
  const st = apStart(W);
  apPlay(W, st);
  const b1 = apBike(W, st, 'red', 20);
  apAim(st, b1);
  apTick(W, st, 1);
  ok(st.aimed === b1 && st.marker.visible === true, 'm40: nhin thang xe sai -> aimed + marker');
  ok(apWhistle(W, st) === true, 'm40: Space bi nuot khi dang choi (true)');
  ok(st.caught === 1 && b1.caught === true && b1.state === 'blared', 'm40: bat dung vu vuot den -> +1, xe con lao tiep 2-3 buoc (blared, muc 5)');
  ok(W.talks.length === 1 && W.talks[0].lines[0].vi.includes('đèn nó đỏ sớm'), 'm40: cau dai cua nguoi bi bat (red) verbatim, bang hop thoai');
  apTick(W, st, 4);                  // blareT 0.32s
  ok(b1.state === 'stopping', 'm40: het blareT -> tap lem ven (stopping)');
  const hb = W.cur.hud(st, W.def, false);
  ok(hb && hb.bar === 0.1 && hb.prog.includes('Bắt đúng 1/10'), 'm40: hud 1/10 sau khi bat');
  // toi sai: mot nguoi di dung
  const b2 = apBike(W, st, 'clean', 15);
  apAim(st, b2);
  apTick(W, st, 1);
  ok(st.aimed === b2, 'm40: quay huong -> aimed sang xe khac (xe da bat khong con danh dau)');
  apWhistle(W, st);
  ok(st.caught === 1 && st.trust === 4 && st.wrongs === 1, 'm40: toi sai -> uy tin -1, caught nguyen');
  ok(W.talks.length === 2 && W.talks[1].lines[0].vi.includes('Em đi đúng mà anh'), 'm40: cau xin loi nguoi bi toi oan (hop thoai)');
  // het uy tin -> LOSE
  st.trust = 1;
  const b3 = apBike(W, st, 'clean', 12);
  apAim(st, b3);
  apTick(W, st, 1);
  apWhistle(W, st);
  ok(W.result === 'lose' && st.over === true && st.trust === 0, 'm40: uy tin ve 0 -> LOSE');
  // end() (khung goi moi loi ra: thang/thua/bo giua) tra het
  mod.TYPES.tro_anhphong.end(st, W.def, W.K);
  ok(W.ctx.freeCam === null, 'm40: end() tra freeCam');
  ok(AP_LISTEN.length === 0, 'm40: end() tha 3 listener');
  ok(W.undressed === 1 && st.undress === null, 'm40: end() doi lai quan ao cu');
  ok(W.player.state.x === 506 && W.player.state.z === -184, 'm40: end() tele ve vi tri cu (506,-184)');
  ok(W.attached === 1 && W.player.state.vehicle === W.veh, 'm40: end() gan lai xe cu');
  ok(st.bikes.length === 0 && st.marker === null, 'm40: end() xa het xe + marker');
  // de luot nguoi vi pham -> cung mat 1 uy tin
  const WS = makeWorld();
  const stS = apStart(WS);
  apPlay(WS, stS);
  const bs = apBike(WS, stS, 'nohelmet', 5);
  bs.spd = 600;                     // vut qua ngat tu trong 1 tick
  apTick(WS, stS, 1);
  ok(stS.trust === 4 && stS.slips === 1 && stS.bikes.length === 0, 'm40: de luot nguoi sai -> uy tin -1, xe bien');
  ok(hasToast(WS, 'Để lọt một vụ sai phạm'), 'm40: toast bao luot mat');
}
section('19. m40 tro_anhphong — the vong 2 + phong bi (chon 2) + finale xeTai -> WIN + hoso');
{
  const W = makeWorld();
  const st = apStart(W);
  apPlay(W, st);
  st.caught = 3;                          // bat lan thu 4 -> the vong 2
  const b1 = apBike(W, st, 'threeup', 20);
  apAim(st, b1);
  apTick(W, st, 1);
  apWhistle(W, st);
  ok(st.caught === 4 && st.round === 1 && st.stage === 'card' && st.cardT > 0, 'm40: bat du 4 -> the vong 2 (card, world frozen)');
  const hc = W.cur.hud(st, W.def, false);
  ok(hc && hc.bar === -1 && hc.prog.includes('Màn 2: bắt thêm người không đội mũ'), 'm40: hud hien the vong 2 (nguyen van muc 2)');
  closeTalk(W, null);                     // dong cau bat duoc cua lan 4 (khong co after)
  apTick(W, st, 41);                      // 4.1s > cardT 2.8
  ok(st.stage === 'play', 'm40: the het -> choi tiep');
  const b2 = apBike(W, st, 'red', 18);
  apAim(st, b2);
  apTick(W, st, 1);
  apWhistle(W, st);                       // bat thu 5 -> hop thoai cau bat (after -> phong bi)
  ok(st.caught === 5 && W.talks.length === 1 && W.talks[0].lines.length === 1, 'm40: bat thu 5 -> cau bat duoc (hop thoai)');
  closeTalk(W, null);                     // dong cau bat -> after -> offerEnvelope
  ok(st.stage === 'env' && W.talks.length === 1, 'm40: bat thu 5 -> nguoi bi bat lua phong bi');
  ok(W.talks[0].lines[0].vi === 'Anh thông cảm, em có chút quà cho anh uống nước.', 'm40: loi moi biu nguyen van (muc 8)');
  ok(W.talks[0].o.choices.length === 2 && W.talks[0].o.choices[1].vi.includes('để anh xem đã'), 'm40: 2 lua chon, chon 2 = "Ờ... để anh xem đã."');
  closeTalk(W, 1);
  ok(st.envelope === true && st.trust === 7 && st.stage === 'play' && st.envDone === true, 'm40: chon 2 -> +2 uy tin (5->7), envelope=true');
  ok(hasToast(W, 'Nhận phong bì'), 'm40: toast nhan phong bi');
  st.caught = 9;
  const b3 = apBike(W, st, 'nohelmet', 18);
  apAim(st, b3);
  apTick(W, st, 1);
  apWhistle(W, st);
  ok(st.caught === 10 && st.stage === 'finale' && st.finT > 0, 'm40: du 10 -> finale');
  closeTalk(W, null);                     // dong cau bat thu 10
  apTick(W, st, 11);                      // finT 1.0s -> xe cho hang xuat hien
  ok(st.stage === 'chase' && st.bikes.length === 1 && st.bikes[0].kind === 'cargo', 'm40: finale -> chi con mot xe Tai (Minh) di den');
  ok(st.bikes[0].g.children.some((c) => c.userData.bikeRider && c.children && c.children.length >= 8), 'm40: xe cho tan xi da + 2 he + cay quat');
  for (let i = 0; i < 60 && st.bikes[0].d > 9.01; i++) apTick(W, st, 1);
  ok(Math.abs(st.bikes[0].d - 9) < 0.01 && st.bikes[0].spd === 0, 'm40: xe Tai diep den canh Minh (d=9)');
  apAim(st, st.bikes[0]);                 // xe Tai tu phi +z di den -> quay lai
  apTick(W, st, 1);
  ok(st.aimed === st.bikes[0], 'm40: aimBike trong chase -> nhin thay xe Tai');
  ok(apWhistle(W, st) === true, 'm40: thai coi xe Tai');
  ok(W.talks.length === 1 && W.talks[0].lines.length === 2 && W.talks[0].lines[0].vi.includes('chở cả cái chợ'), 'm40: doi thoai xe Tai verbatim (Minh + nguoi quen quen, hop thoai thuong)');
  closeTalk(W, null);                     // after -> closeup
  ok(st.stage === 'closeup' && st.closeT > 0, 'm40: -> closeup (mat Minh + toan bo hang, muc 6)');
  apTick(W, st, 1);                       // closeup camera chi dat o tick ke tieu
  ok(W.ctx.freeCam && W.ctx.freeCam.l[1] === 1.40 && W.ctx.freeCam.p[1] >= 1.5 && W.ctx.freeCam.p[2] < st.bikes[0].g.position.z, 'm40: camera cheo 3/4 PHIA TRUOC xe, ngang mat — thay mat + ca hang (muc 6)');
  apTick(W, st, 27);                      // closeT 2.6s -> Anh Phong dung truoc mat
  ok(st.stage === 'wakescene' && st.wakeNpc && st.wakeT > 0, 'm40: -> wakescene: thay Anh Phong DUNG TRUOC MAT truoc khi noi (muc 7)');
  ok(W.ctx.freeCam && W.ctx.freeCam.l[1] === 1.42, 'm40: camera nhan vao mat Anh Phong');
  apTick(W, st, 33);                      // wakeT 3.2s -> tinh day
  ok(W.result === 'win' && st.over === true && st.wakeNpc === null, 'm40: TINH DAY -> WIN (NPC da goi khoi scene)');
  ok(W.succeedPre && W.succeedPre.length === 5 && W.succeedPre[0].vi === 'Có người lay vai. Minh mở mắt ra.' && W.succeedPre[1].sp === 'Anh Phong' && W.succeedPre[1].vi.includes('toét, toét'), 'm40: pre-talk 5 dong, cau ke + Anh Phong verbatim (muc 7)');
  ok(W.hoso && W.hoso.length === 1 && W.hoso[0].kind === 'story' && W.hoso[0].vi === 'Nằm mơ làm công an mà vẫn nhận phong bì', 'm40: K.hoso kind story (nhan phong bi)');
  ok(W.ctx.freeCam && W.ctx.freeCam.l[1] === 1.42, 'm40: win xong freeCam CON NGUYEN (khong bi tao lai sau end)');
  mod.TYPES.tro_anhphong.end(st, W.def, W.K);
  ok(W.ctx.freeCam === null && AP_LISTEN.length === 0 && st.marker === null && st.bikes.length === 0, 'm40: end() don dep sau khi WIN');
}
section('19b. m40 tro_anhphong — phong bi chon 1 (khong nhan) + key routing');
{
  const W = makeWorld();
  const st = apStart(W);
  apPlay(W, st);
  st.caught = 4;
  const b = apBike(W, st, 'red', 20);
  apAim(st, b);
  apTick(W, st, 1);
  apWhistle(W, st);                       // bat thu 5 -> hop thoai cau bat (after -> phong bi)
  ok(st.caught === 5 && st.stage === 'play' && W.talks.length === 1, 'm40: bat thu 5 -> cau bat duoc (hop thoai)');
  closeTalk(W, null);                     // dong cau bat -> after -> offerEnvelope
  ok(st.stage === 'env' && W.talks.length === 1, 'm40: -> dialog phong bi (stage env)');
  ok(mod.TYPES.tro_anhphong.key({ code: 'Space', preventDefault() {} }, st, W.def, W.K) === false,
    'm40: stage env -> Space khong con thai coi duoc');
  closeTalk(W, 0);                        // chon 1: 'Cất đi. Ký vào đây.'
  ok(st.envelope === false && st.trust === 5 && st.envDone === true && st.stage === 'play',
    'm40: chon 1 -> tu choi phong bi, uy tin giu nguyen (5)');
  ok(hasToast(W, 'Ký phạt cho sub'), 'm40: toast chon 1 verbatim');
  // key routing: chi arrow + Space moi consume, stage khong dung -> false
  ok(mod.TYPES.tro_anhphong.key({ code: 'KeyW', preventDefault() {} }, st, W.def, W.K) === false, 'm40: KeyW -> false (khong consume)');
  ok(mod.TYPES.tro_anhphong.key({ code: 'ArrowLeft', preventDefault() {} }, st, W.def, W.K) === true, 'm40: ArrowLeft -> true');
  ok(mod.TYPES.tro_anhphong.key({ code: 'Space', preventDefault() {} }, st, W.def, W.K) === true, 'm40: Space stage play -> true (whistle)');
  st.stage = 'dream';
  ok(mod.TYPES.tro_anhphong.key({ code: 'Space', preventDefault() {} }, st, W.def, W.K) === false, 'm40: stage dream -> Space false');
  st.stage = 'play'; st.over = true;
  ok(mod.TYPES.tro_anhphong.key({ code: 'Space', preventDefault() {} }, st, W.def, W.K) === false, 'm40: over=true -> Space false');
}

console.log('\n========================================');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
if (fail > 0) process.exit(1);