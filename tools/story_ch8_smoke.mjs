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
    state: { x: opts.vx ?? 506, z: opts.vz ?? -184, y: 0, heading: opts.vh ?? 0, speed: opts.vspeed ?? 0, vx: 0, vz: 0, steer: 0, throttle: 0, brake: 0, lean: 0 },
  };
  const player = {
    group: new Group(),
    state: { x: opts.px ?? 506, z: opts.pz ?? -184, heading: 0, speed: opts.vspeed ?? 0, onFoot: !!opts.onFoot, vehicle: opts.noVeh ? null : veh, dead: false, money: opts.money ?? 0 },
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

// ------------------------------------------------------------------ load module (zero-import)
if (/^\s*import\s/m.test(src)) {
  console.error('FAIL: story_ch8.js co import — hop dong CHUNG.md yeu cau zero-import');
  process.exit(1);
}
const mod = await import('data:text/javascript;base64,' + Buffer.from(src, 'utf8').toString('base64'));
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
    id: 'ch8m40', num: 40, title: 'Rải đinh 📒', type: 'ch8_nails', reward: 95000,
    giverName: 'Đại ca Hàng Bạc', spot: 'hangbac',
    joke: 'Minh tự cán phải đinh của mình. Tiệm vá gần nhất chính là tiệm vừa bị rải đinh.',
    captions: [
      ['Luật quả táo không chừa một ai 🍎', '@tiemva_ongBa', 'vá cho cháu giá đặc biệt: gấp đôi 😏'],
      ['Hôm nay đi bộ. Lý do: kỹ thuật.', '@anhPhong_CSKV', '📒'],
      ['Gieo gió gặt bão. Gieo đinh gặt... đinh.', '@baTu_nuocche', 'đúng rồi'],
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

// ------------------------------------------------------------------ m40: rải đinh
const VA = { x: 630, z: -370 }; // va = oq.x0+5*62, oq.z1-5*62 (fixture)
const STALL = (() => {
  const dx = HBAC.x - VA.x, dz = HBAC.z - VA.z;
  const d = Math.hypot(dx, dz);
  return { x: VA.x + (dx / d) * 6, z: VA.z + (dz / d) * 6 }; // trước tiệm, 6 m về phía điểm hẹn
})();
const STOPS_EXP = [0.45, 0.9].map((f) => ({
  x: HBAC.x + (STALL.x - HBAC.x) * f,
  z: HBAC.z + (STALL.z - HBAC.z) * f,
}));
function nailsStart(W) {
  setRide(W, true);
  return begin(W, 'ch8_nails', mod.SPOTS.hangbac(W.city, W.LAYOUT));
}
function nailsScatter2(W, st) {
  for (let i = 0; i < 2; i++) {
    // Duong bay ong bao ve ra xa phia cuoi tuyen -> khong the nhin thay (deterministic)
    st.patT = i === 0 ? 1 : 0;
    st.patDir = i === 0 ? -1 : 1;
    driveTo(W, st.stops[i].x, st.stops[i].z, 0);
    ticks(W, 1);
    if (i === 0 && W.talks.length) { closeTalk(W, 0); ticks(W, 1); } // chon "cho bao ve quay di"
  }
}
section('17. m40 ch8_nails — init + ong bao ve + hud + 2 stops + tiệm vá');
{
  const W = makeWorld();
  const st = nailsStart(W);
  ok(W.result === null, 'm40: init khong ket thuc');
  ok(st.phase === 'scatter' && st.i === 0, 'm40: phase scatter, i=0');
  ok(W.props.length === 2, 'm40: 2 props luc init (tiem vai + ong bao ve)');
  ok(st.pat && st.pat.userData.npc === true, 'm40: ong bao ve la npc');
  ok(st.time === 300 && st.seen === false, 'm40: dong ho 300s, chua bi nhin');
  ok(st.patT >= 0.15 && st.patT <= 0.85 && st.patSpd > 0, 'm40: vi tri + toc do tuan random');
  ok(Math.abs(Math.hypot(st.patOff.x, st.patOff.z) - 6) < 1e-6, 'm40: bao ve di lech 6m mot ben duong');
  ok(Math.abs(st.hx - STALL.x) < 0.5 && Math.abs(st.hz - STALL.z) < 0.5, 'm40: mat tien = va + 6m ve diem hen');
  for (let i = 0; i < 2; i++) {
    ok(Math.abs(st.stops[i].x - STOPS_EXP[i].x) < 0.5 && Math.abs(st.stops[i].z - STOPS_EXP[i].z) < 0.5,
      'm40: mố ' + (i + 1) + ' = fractions[' + i + '] tren tuyen hen->tiem');
  }
  ok(W.beacons.length === 1 && Math.abs(W.beacons[0].x - st.stops[0].x) < 0.01, 'm40: beacon toi mố 1');
  ok(W.beacons[0].label && W.beacons[0].label.includes('1/2'), 'm40: label beacon 1/2');
  ok(hasToast(W, 'bảo vệ'), 'm40: toast canh bao ong bao ve');
  const h = W.cur.hud(st, W.def, false);
  ok(h && h.bar === 0 && h.prog.includes('1/2') && h.prog.includes('còn 300s'), 'm40: hud mố 1/2 + dong ho');
  const hEn = W.cur.hud(st, W.def, true);
  ok(hEn.prog.includes('spot 1/2'), 'm40: hud en');
  ok(W.hoso === undefined, 'm40: khong ghi ho so luc init');
  mod.TYPES.ch8_nails.end(st, W.def, W.K);
  ok(st.over === true, 'm40: end() dat over');
}
section('18. m40 ch8_nails — rải 2 mố -> leave -> cán đinh -> dắt bộ WIN + hoso nails');
{
  const W = makeWorld();
  const st = nailsStart(W);
  nailsScatter2(W, st);
  ok(st.phase === 'leave', 'm40: het 2 mố -> phase leave');
  ok(W.props.length === 4, 'm40: 4 props (tiem + bao ve + 2 mố đinh)');
  ok(hasToast(W, 'Rải xong điểm 1/2'), 'm40: toast mố 1/2');
  ok(hasToast(W, 'Rải xong cả 2 điểm'), 'm40: toast xong 2/2');
  ok(Math.abs(W.beacons[0].x - HBAC.x) < 0.01 && Math.abs(W.beacons[0].z - HBAC.z) < 0.01, 'm40: beacon ve diem hen');
  ok(!W.toasts.some((t) => t.vi.includes('đừng xuống xe')), 'm40: đang lái -> khong nag');
  const hl = W.cur.hud(st, W.def, false);
  ok(hl && hl.bar >= 0.8 && hl.prog.includes('2/2'), 'm40: hud leave bar >= 0.8, prog 2/2');
  // leave: phi về điểm hẹn -> cán đinh của mình (kịch bản cố định)
  driveTo(W, HBAC.x, HBAC.z, 0);
  ticks(W, 1);
  ok(st.phase === 'walk', 'm40: toi dau ngo -> can đinh -> phase walk');
  ok(hasToast(W, 'XẸP'), 'm40: toast cán đúng sợi đinh của mình');
  ok(Math.abs(W.beacons[0].x - st.hx) < 0.01 && Math.abs(W.beacons[0].z - st.hz) < 0.01, 'm40: beacon ve tiem vá');
  // walk: còn lái xe -> nag
  ticks(W, 2);
  ok(hasToast(W, 'Xe xẹp lốp rồi, xuống dắt bộ thôi!'), 'm40: walk khi con lai xe -> nag');
  ok(W.result === null, 'm40: chua xong khi con lai xe');
  // xuống xe, dắt bộ tới tiệm -> WIN
  setRide(W, false);
  driveTo(W, st.hx, st.hz, 0);
  ticks(W, 1);
  ok(W.result === 'win', 'm40: dat toi tiem khi dang bot -> WIN');
  ok(W.hoso && W.hoso.length === 1 && W.hoso[0].kind === 'nails', 'm40: K.hoso kind nails');
  ok(W.succeedPre && W.succeedPre.length === 0, 'm40: succeed([])');
  const hw = W.cur.hud(st, W.def, false);
  ok(hw && hw.bar >= 0.9 && hw.prog.includes('XẸP LỐP'), 'm40: hud walk bar >= 0.9');
}
section('19. m40 ch8_nails — đi bộ: scatter không nag, leave có nag');
{
  const W = makeWorld();
  setRide(W, false);
  const st = begin(W, 'ch8_nails', mod.SPOTS.hangbac(W.city, W.LAYOUT));
  nailsScatter2(W, st);
  ok(st.phase === 'leave', 'm40: di bo van cai du 2 mố (scatter khong yeu cau lai xe)');
  ok(!W.toasts.some((t) => t.vi.includes('đừng xuống xe')), 'm40: scatter khong nag');
  driveTo(W, HBAC.x, HBAC.z, 0);
  ticks(W, 3);
  ok(st.phase === 'leave', 'm40: leave khi di bo -> chua can đinh');
  ok(hasToast(W, 'Rải xong rồi thì đi xe về'), 'm40: nag yeu cau len xe');
  ok(st.nagCd > 0, 'm40: cooldown nag du dat');
  setRide(W, true);
  ticks(W, 1);
  ok(st.phase === 'walk', 'm40: len lai xe -> toi dau ngo -> can đinh -> walk');
}
section('19b. m40 ch8_nails — ông bảo vệ nhìn thì không rải được + hết giờ thì THUA');
{
  const W = makeWorld();
  const st = nailsStart(W);
  // Dat ong bao ve 10m sau mố 1, quay VE PHIA mố -> player dung tren mố vung sight cone
  const ax = st.hx - st.home.x, az = st.hz - st.home.z;
  const rl = Math.max(1, Math.hypot(ax, az));
  st.patT = 0.45 - 10 / rl; st.patDir = 1;
  driveTo(W, st.stops[0].x, st.stops[0].z, 0);
  ticks(W, 1);
  // Den lu co dau -> dialog mot lan: cho vs hai (rải vội = bắt quả tang)
  ok(W.talks.length === 1 && st.asked === true, 'm40: toi co dau -> dialog choice mo mot lan');
  ok(W.talks[0].o.choices.length === 2 && W.talks[0].o.choices[0].ok === true && W.talks[0].o.choices[1].ok === false,
    'm40: 2 lua chon, chon 1 dung (cho), chon 2 sai (rải vội)');
  closeTalk(W, 0); // chon CHO
  ok(hasToast(W, 'buộc dây giày'), 'm40: chon cho -> toast lui lai cho quay di');
  ticks(W, 1); // game freeze tick khi dialog mo; o day tick lai sau khi chon
  ok(st.seen === true, 'm40: bao ve quay lại -> seen=true');
  ok(st.i === 0 && W.props.length === 2, 'm40: bi nhin -> khong cai duoc mố đinh nao');
  ok(hasToast(W, 'đang nhìn'), 'm40: toast yeu cau CHO den khi bao ve quay di');
  const h = W.cur.hud(st, W.def, false);
  ok(h && h.prog.includes('CHỜ đã'), 'm40: hud bao dang bi nhin');
  // Ong quay di -> scatter duoc
  st.patDir = -1;
  ticks(W, 1);
  ok(st.i === 1 && W.props.length === 3, 'm40: bao ve quay di -> cai duoc mố 1/2');
  ok(hasToast(W, 'Rải xong điểm 1/2'), 'm40: toast sau khi cai duoc');
  // Chon RẢI VỘI -> bi bao ve bat qua tang -> LO
  const WB = makeWorld();
  const stB = nailsStart(WB);
  stB.patT = 0.45 - 10 / rl; stB.patDir = 1;
  driveTo(WB, stB.stops[0].x, stB.stops[0].z, 0);
  ticks(WB, 1);
  ok(WB.talks.length === 1, 'm40: dialog mo truoc khi scatter');
  closeTalk(WB, 1); // chon "Rải đại cho nhanh"
  ok(WB.result === 'lose' && stB.over === true, 'm40: chon rải vội -> bị bắt quả tang -> LO');
  ok(hasToast(WB, 'thấy hết'), 'm40: toast bao ve thay het');
  ok(WB.props.length === 2, 'm40: khong co mố đinh nao duoc cai');
  // Dong ho: de tat ca tu do, cho het gio -> LO
  const W2 = makeWorld();
  const st2 = nailsStart(W2);
  for (let i = 0; i < 3200 && !W2.result; i++) W2.cur.tick(0.1, st2, W2.def, W2.K);
  ok(W2.result === 'lose', 'm40: het 300s ma chua xong -> LO');
  ok(st2.time === 0 && st2.over === true, 'm40: dong ho ve 0, over=true');
}

console.log('\n========================================');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
if (fail > 0) process.exit(1);