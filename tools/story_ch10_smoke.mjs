// tools/story_ch10_smoke.mjs
// Smoke test Chương 10 (nhiệm vụ 46–50) chạy headless, KHÔNG cần trình duyệt:
// fake K (toolkit) + fake THREE; gọi thẳng code thật trong src/addons/story_ch10.js.
// Mỗi nhiệm vụ: init -> tick -> thắng, + ít nhất 1 nhánh thua, + kiểm tra dọn dẹp end().
// Chạy: node tools/story_ch10_smoke.mjs   (node >= 16, không dependency)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const srcPath = path.join(__dir, '..', 'src', 'addons', 'story_ch10.js');
const src = readFileSync(srcPath, 'utf8');

// ------------------------------------------------------------------ fake THREE
const ALL_GEO = [];
const ALL_MAT = [];
function v3(x = 0, y = 0, z = 0) {
  return { x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; } };
}
class Obj {
  constructor() {
    this.children = []; this.parent = null;
    this.position = v3(); this.rotation = v3(); this.scale = v3(1, 1, 1);
    this.visible = true;
  }
  add(...os) {
    for (const o of os) {
      if (!o) continue;
      if (o.parent) o.parent.remove(o); // three.js tự gỡ khỏi parent cũ
      o.parent = this; this.children.push(o);
    }
    return this;
  }
  remove(o) {
    const i = this.children.indexOf(o);
    if (i >= 0) { this.children.splice(i, 1); o.parent = null; }
    return this;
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
function makeWorld(opts = {}) {
  const W = { toasts: [], result: null, succeedPre: undefined, succeedOpts: null, beacons: [], props: [], talks: [], active: true };
  const scene = new Group();
  const city = {
    pois: {
      lake: { x: 0, z: 0, rx: 250, rz: 210 },
      oqCenter: { x: 599, z: -339 },
      marketSpots: [[352, -330], [610, -58], [878, -330], [610, -622], [450, -462], [760, -202]],
      longBien: { x0: 900, x1: 1420, z: -160 },
      trainCafes: [[560, -300], [640, -340]],
      lanterns: [[599, -339]],
      start: { x: 506, z: -60, heading: 0 },
      baDinh: { x: -620, z: 120 },
    },
    groundY: () => 0,
    waterAt: () => false,
    roads: opts.roads || (() => {
      const nodes = [{ x: 600, z: -300, type: 'p' }, { x: 640, z: -300, type: 'p' }, { x: 680, z: -300, type: 'p' }];
      const edges = [{ a: 0, b: 1, kind: 'street', w: 7 }, { a: 1, b: 2, kind: 'street', w: 7 }];
      return { nodes, edges };
    })(),
  };
  const LAYOUT = {
    lake: { x: 0, z: 0, rx: 250, rz: 210, ...(opts.lake || {}) },
    oq: { x0: 320, z0: -618, x1: 878, z1: -60 },
    river: { x0: 980, x1: 1320 },
    longBien: { z: -160, x0: 900, x1: 1420 },
    baDinh: { x: -620, z: 120, sq: 260 },
    modern: { x: 690, z: 700 },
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
    state: { x: opts.px ?? 400, z: opts.pz ?? -300, heading: 0, speed: opts.vspeed ?? 0, onFoot: !!opts.onFoot, vehicle: opts.noVeh ? null : veh, dead: false, helmet: !!opts.helmet },
  };
  // impact: chuong 10 (47) doc ctx.state.impact.t de phat hien va cham —
  // mac dinh {t:0}; test doi t thanh gia tri khac de gia lap "lan va cham moi".
  const ctx = { THREE: FakeTHREE, scene, city, player, state: { paused: false, lang: 'vi', impact: opts.impact || { t: 0 } } };
  // Đèn giao thông thật đọc bằng ctx.traffic.lightsAt(x,z,r) — stub mặc định trả
  // null (không có cột đèn trong bán kính); opts.lights cho phép override theo test.
  ctx.traffic = { lightsAt: opts.lights || (() => null) };
  Object.assign(W, { ctx, scene, city, LAYOUT, KIT, veh, player });
  const SPOT_MAP = {
    holuom: { x: 305, z: 250, name: 'Ho Luom' },
    longbien: { x: 1160, z: -160, name: 'Long Bien' },
  };
  const save = opts.save || {};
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
    resolveSpot: (name) => SPOT_MAP[name] || { x: 599, z: -339, name: String(name) },
    snapPoint: opts.nodeSnap
      ? (x, z) => {
          let bx = x, bz = z, bd = Infinity;
          for (const n of city.roads.nodes) {
            const d = Math.hypot(n.x - x, n.z - z);
            if (d < bd) { bd = d; bx = n.x; bz = n.z; }
          }
          return { x: bx, z: bz, y: 0 };
        }
      : (x, z) => ({ x, z, y: 0 }),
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
    // có guard null ("bảo hiểm: handle biến mất → chạy như bản cũ"; rideFinish
    // filter((p) => p && ...) — "headless ... => fin() ngay như cũ"). Rig pax
    // thật được test qua smoke ch2/frame (story.js thật) + QA nhiệm vụ trong
    // trình duyệt, không qua smoke này.
    pax: () => null,
    makePoliceCar: () => {
      const g = new Group();
      g.add(new Mesh(new Geo(), new Mat({ color: 0x2a3a6a })));
      g.userData = { police: true };
      return g;
    },
    setBeacon: (list) => { W.beacons = list || []; },
    talk: (lines, o) => { W.talks.push({ lines: lines || [], o: o || {} }); ctx.state.paused = true; },
    addMoney: (n) => { W.money = (W.money || 0) + n; },
    hoso: (vi, en, kind) => { W.hoso = W.hoso || []; W.hoso.push({ vi, en, kind }); },
    // Hợp đồng mở rộng DOT2: succeed(pre, opts) — opts.captions / opts.who.
    // Khung cũ bỏ qua opts; smoke ghi lại để kiểm tra chương 10 gọi đúng
    // (47 đăng bằng tài khoản Béo, 50 bằng tài khoản anh Phong).
    succeed: (pre, opts) => { W.result = 'win'; W.succeedPre = pre; W.succeedOpts = opts || null; W.active = false; },
    fail: () => { W.result = 'lose'; W.active = false; },
    save, persist: () => { W.persistCount = (W.persistCount || 0) + 1; },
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
// đóng hội thoại đang mở, đúng semantics khung: có choices -> onPick(c,i), KHÔNG gọi after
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

// ------------------------------------------------------------------ runner
let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ok - ' + msg); }
  else { fail++; console.log('  FAIL - ' + msg); }
}
function section(name) { console.log('\n[' + name + ']'); }

// ------------------------------------------------------------------ load module (zero-import)
if (/^\s*import\s/m.test(src)) {
  console.error('FAIL: story_ch10.js co import — hop dong CHUNG.md yeu cau zero-import');
  process.exit(1);
}
const mod = await import('data:text/javascript;base64,' + Buffer.from(src, 'utf8').toString('base64'));

const defOf = (type) => mod.CHAPTER.missions.find((m) => m.type === type);
function begin(W, type, spot) {
  const def = defOf(type);
  const st = { t: 0 };
  W.def = def; W.st = st;
  // Khung thật (story.js curUpd) tự cộng st.t += h TRUOC khi gọi tick —
  // module không tự cộng st.t; test giả lập đúng điều đó.
  const raw = mod.TYPES[type];
  W.cur = { ...raw, tick: (h, s, d, k) => { s.t += h; return raw.tick(h, s, d, k); } };
  W.cur.init(st, def, spot, W.K);
  return st;
}

// ==================================================================
section('0. hop dong module (CHAPTER/SPOTS/TYPES)');
{
  const keys = Object.keys(mod).sort();
  ok(JSON.stringify(keys) === JSON.stringify(['CHAPTER', 'SPOTS', 'TYPES']), 'export dung 3 ten: CHAPTER, SPOTS, TYPES (thuc te: ' + keys.join(',') + ')');
  const C = mod.CHAPTER;
  ok(C.id === 10, 'CHAPTER.id === 10');
  ok(C.title === 'Chương 10 — Phi vụ cuối', 'title dung: ' + C.title);
  ok(C.quote === 'Nghe xong kế hoạch, em mới biết khả năng của con người là có giới hạn.', 'quote dung');
  // WANT phong truong: moi lan them nhiem vu 46-50 thi them 1 phan tu vao 3 mang nay
  const wantIds = ['ch10m46', 'ch10m47', 'ch10m48', 'ch10m49', 'ch10m50'];
  const wantTitles = ['Gom đội', 'Chặng Ba Đình', '300 cái túi hiệu', 'Ăn mừng Tạ Hiện', 'Không được chạy!'];
  const wantTypes = ['ch10_team', 'ch10_lawful', 'ch10_drop', 'ch10_cheer', 'ch10_chase'];
  ok(Array.isArray(C.missions) && C.missions.length === wantIds.length, 'so nhiem vu da lam: ' + C.missions.length + '/' + wantIds.length);
  C.missions.forEach((m, i) => {
    ok(m.id === wantIds[i] && m.num === 46 + i && m.title === wantTitles[i] && m.type === wantTypes[i],
      'mission ' + (46 + i) + ': id/num/title/type dung');
    ok(m.hoso === false, 'mission ' + m.num + ': hoso=false');
    ok(m.params && typeof m.params === 'object', 'mission ' + m.num + ' co params');
    ok(m.giver && typeof m.giver.spot === 'string' && m.giver.objVi && m.giver.objEn, 'mission ' + m.num + ' co giver.spot + objVi/objEn');
    ok(Array.isArray(m.intro) && m.intro.length > 0 && m.objective && m.objective.vi && m.objective.en, 'mission ' + m.num + ' co intro/objective vi+en');
    ok(Array.isArray(m.success) && Array.isArray(m.fail) && typeof m.joke === 'string' && m.joke.length > 0, 'mission ' + m.num + ' co success/fail/joke');
    ok(Array.isArray(m.captions) && m.captions.length === 3 &&
      m.captions.every((c) => c.text && Array.isArray(c.comments) && c.comments.length >= 1 && c.comments.every((cm) => cm.user && cm.text)),
      'mission ' + m.num + ': 3 caption dung struct CAP');
    const T = mod.TYPES[m.type];
    ok(!!T && ['init', 'tick', 'hud'].every((k) => typeof T[k] === 'function'), 'mission ' + m.num + ': type ' + m.type + ' co init/tick/hud');
    ok(!T || T.end === undefined || typeof T.end === 'function', 'mission ' + m.num + ': end() (neu co) la ham');
    ok(!T || T.key === undefined || typeof T.key === 'function', 'mission ' + m.num + ': key() (neu co) la ham');
    ok(typeof mod.SPOTS[m.giver.spot] === 'function', 'mission ' + m.num + ': SPOTS[' + m.giver.spot + '] la factory');
  });
  // joke + caption verbatim (chong drift so voi KICH_BAN_50) — nhiem vu 46
  const j46 = C.missions.find((m) => m.num === 46).joke;
  ok(j46 === 'Béo đòi ăn trước. Còi đòi ngồi sau Béo. Lan đòi hợp đồng. Tùng đòi đặt tên phim. Chưa ai hỏi vụ này là vụ gì.', 'joke 46 verbatim');
  const c46 = C.missions.find((m) => m.num === 46).captions;
  ok(c46[0].text === 'Anh em tụ họp, chuẩn bị làm việc lớn 💼 (không được nói)' &&
    c46[0].comments[0].user === '@daica_hangbac' && c46[0].comments[0].text === 'đã bảo xóa bài đi', 'caption 46-1 verbatim');
  ok(c46[1].text === 'Đội hình trong mơ: 1 tay đua, 1 bà chủ shop, 2 đứa ăn hại.' &&
    c46[1].comments[0].user === '@beo_tahien' && c46[1].comments[0].text === 'ai ăn hại', 'caption 46-2 verbatim');
  ok(c46[2].text === "Phi vụ 'Tuyệt đối điện ảnh' chính thức bắt đầu 🎬" &&
    c46[2].comments[0].user === '@tung_bocdau' && c46[2].comments[0].text === 'tên do tao đặt nhé', 'caption 46-3 verbatim');
  // joke + caption verbatim — nhiem vu 47
  const j47 = C.missions.find((m) => m.num === 47).joke;
  ok(j47 === 'Đi đúng luật tuyệt đối, để tập cho vụ phạm luật.', 'joke 47 verbatim');
  const c47 = C.missions.find((m) => m.num === 47).captions;
  ok(c47[0].text === 'Đang chở đồ hiệu cùng anh em 😎' &&
    c47[0].comments[0].user === '@daica_hangbac' && c47[0].comments[0].text === 'XÓA', 'caption 47-1 verbatim');
  ok(c47[1].text === 'Lui Vuiton chính hãng giá tốt, nhắn em 👜' &&
    c47[1].comments[0].user === '@daica_hangbac' && c47[1].comments[0].text === 'XÓA NGAY', 'caption 47-2 verbatim');
  ok(c47[2].text === 'Hôm nay thằng Minh đi đúng luật, lạ lắm các bác ạ' &&
    c47[2].comments[0].user === '@anhPhong_CSKV' && c47[2].comments[0].text === '👀', 'caption 47-3 verbatim');
  const j48 = C.missions.find((m) => m.num === 48).joke;
  ok(j48 === 'Anh Phong là người thả tim đầu tiên.', 'joke 48 verbatim');
  const c48 = C.missions.find((m) => m.num === 48).captions;
  ok(c48[0].text === '500 TRIỆU 💰 Đời là bể khổ, qua được bể khổ là... qua cầu Long Biên' &&
    c48[0].comments.length === 1 && c48[0].comments[0].user === '@anhPhong_CSKV' &&
    c48[0].comments[0].text === '❤️', 'caption 48-1 verbatim');
  ok(c48[1].text === 'Từ cuốc bánh mì 50k đến 500 triệu. Đừng bao giờ bỏ cuộc 🙏' &&
    c48[1].comments.length === 2 &&
    c48[1].comments[0].user === '@anhPhong_CSKV' && c48[1].comments[0].text === '❤️' &&
    c48[1].comments[1].user === '@baTu_nuocche' && c48[1].comments[1].text === 'cháu xóa đi, xóa nhanh lên', 'caption 48-2 verbatim');
  ok(c48[2].text === 'Tiền với tôi không còn là vấn đề 😎' &&
    c48[2].comments.length === 2 &&
    c48[2].comments[0].user === '@anhPhong_CSKV' && c48[2].comments[0].text === '❤️' &&
    c48[2].comments[1].user === '@daica_hangbac' && c48[2].comments[1].text === 'mày điên à', 'caption 48-3 verbatim');
  // joke + caption verbatim — nhiem vu 49 (nguyen van §49)
  const j49 = C.missions.find((m) => m.num === 49).joke;
  ok(j49 === 'Cụng xong cốc thứ tư thì anh Phong bước vào. Quay ra, Béo với Còi đã biến mất từ lúc nào.', 'joke 49 verbatim');
  const c49 = C.missions.find((m) => m.num === 49).captions;
  ok(c49[0].text === 'Ăn mừng cùng anh em 🍻 (ảnh có anh Phong đứng ở góc)' &&
    c49[0].comments.length === 1 && c49[0].comments[0].user === '@beo_tahien' &&
    c49[0].comments[0].text === 'tao với Còi không liên quan nhé các bác 🙏', 'caption 49-1 verbatim');
  ok(c49[1].text === 'Mãi keo 🍻' &&
    c49[1].comments[0].user === '@anhPhong_CSKV' && c49[1].comments[0].text === 'keo thật. Không chạy được đâu.',
    'caption 49-2 verbatim');
  ok(c49[2].text === 'Tối nay ai trả tiền? Không phải tôi.' &&
    c49[2].comments[0].user === '@chu_quan_tahien' && c49[2].comments[0].text === 'anh công an trả à?',
    'caption 49-3 verbatim');
  // joke + caption verbatim — nhiem vu 50 (nguyen van §50)
  const j50 = C.missions.find((m) => m.num === 50).joke;
  ok(j50 === '"Anh theo em từ hôm đua xe à?" "Từ cái bánh mì đầu tiên." Anh Phong giơ hồ sơ ra, dày như cuốn từ điển.', 'joke 50 verbatim');
  const c50 = C.missions.find((m) => m.num === 50).captions;
  ok(c50[0].text === 'Đã mời bạn Minh lên phường uống trà ☕' &&
    c50[0].comments.length === 1 && c50[0].comments[0].user === '@baTu_nuocche' &&
    c50[0].comments[0].text === 'bà biết ngay mà', 'caption 50-1 verbatim');
  ok(c50[1].text === 'Không được chạy. Bạn Minh đã không chạy được.' &&
    c50[1].comments[0].user === '@tung_bocdau' && c50[1].comments[0].text === 'tuyệt đối điện ảnh 😭',
    'caption 50-2 verbatim');
  ok(c50[2].text === 'Hồ sơ dày nhất năm 📒' &&
    c50[2].comments[0].user === '@lan_shop' && c50[2].comments[0].text === 'anh vi phạm Điều 7 rồi. Em sẽ vào thăm, mang theo hợp đồng',
    'caption 50-3 verbatim');
  // SPOTS
  ok(typeof mod.SPOTS.hopmat === 'function', 'SPOTS.hopmat la factory');
  const W0 = makeWorld();
  const hs = mod.SPOTS.hopmat(W0.city, W0.LAYOUT);
  ok(hs.x === 539 && hs.z === -379 && hs.name === 'điểm tụ họp',
    'SPOTS.hopmat = pois.oqCenter(599,-339) lech (-60,-40)');
  const W0b = makeWorld();
  W0b.city.pois.oqCenter = { x: 600, z: -340 };
  const hs2 = mod.SPOTS.hopmat(W0b.city, W0b.LAYOUT);
  ok(hs2.x === 540 && hs2.z === -380, 'SPOTS.hopmat uu tien city.pois.oqCenter hon mac dinh');
  ok(typeof mod.SPOTS.taptrung === 'function', 'SPOTS.taptrung la factory');
  const W0c = makeWorld();
  const ts = mod.SPOTS.taptrung(W0c.city, W0c.LAYOUT);
  ok(ts.x === -430 && ts.z === 120 && ts.name === 'điểm tập kết',
    'SPOTS.taptrung = pois.baDinh(-620,120) lech (190,0) = nut vong dong (-430,120)');
  const W0d = makeWorld();
  delete W0d.city.pois.baDinh;
  const ts2 = mod.SPOTS.taptrung(W0d.city, W0d.LAYOUT);
  ok(ts2.x === -430 && ts2.z === 120, 'taptrung fallback LAYOUT.baDinh');
  const W0e = makeWorld();
  delete W0e.city.pois.baDinh; delete W0e.LAYOUT.baDinh;
  const ts3 = mod.SPOTS.taptrung(W0e.city, W0e.LAYOUT);
  ok(ts3.x === -430 && ts3.z === 120, 'taptrung fallback mac dinh cho cung vi tri (ca 3 nguon hop nhat)');
  ok(typeof mod.SPOTS.layhang === 'function', 'SPOTS.layhang la factory');
  const W0f = makeWorld();
  const ls = mod.SPOTS.layhang(W0f.city, W0f.LAYOUT);
  ok(ls.x === 699 && ls.z === -299 && ls.name === 'điểm lấy hàng',
    'SPOTS.layhang = pois.oqCenter(599,-339) lech (100,40) = (699,-299), snap that (692,-308)');
  const W0g = makeWorld();
  W0g.city.pois.oqCenter = { x: 600, z: -340 };
  const ls2 = mod.SPOTS.layhang(W0g.city, W0g.LAYOUT);
  ok(ls2.x === 700 && ls2.z === -300, 'SPOTS.layhang uu tien city.pois.oqCenter hon mac dinh');
  const W0h = makeWorld();
  delete W0h.city.pois.oqCenter;
  const ls3 = mod.SPOTS.layhang(W0h.city, W0h.LAYOUT);
  ok(ls3.x === 699 && ls3.z === -299, 'layhang fallback def = toa do pois.oqCenter (ca 3 nguon hop nhat)');
  ok(typeof mod.SPOTS.quatien === 'function', 'SPOTS.quatien la factory');
  const W0i = makeWorld();
  const qs = mod.SPOTS.quatien(W0i.city, W0i.LAYOUT);
  ok(qs.x === 560 && qs.z === -300 && qs.name === 'quán bia Tạ Hiện',
    'SPOTS.quatien = pois.oqCenter(599,-339) lech (-39,39) = (560,-300), trung pois.trainCafes[0], snap that (568,-308)');
  const W0j = makeWorld();
  W0j.city.pois.oqCenter = { x: 600, z: -340 };
  const qs2 = mod.SPOTS.quatien(W0j.city, W0j.LAYOUT);
  ok(qs2.x === 561 && qs2.z === -301, 'SPOTS.quatien uu tien city.pois.oqCenter hon mac dinh');
  const W0k = makeWorld();
  delete W0k.city.pois.oqCenter;
  const qs3 = mod.SPOTS.quatien(W0k.city, W0k.LAYOUT);
  ok(qs3.x === 560 && qs3.z === -300, 'quatien fallback def = toa do pois.oqCenter (ca 3 nguon hop nhat)');
}

// ==================================================================
section('1. mission 46 — WIN gom du 4 (Lan gay giua khi ch9.saved khong phai "lan")');
{
  const W = makeWorld();
  const spot = mod.SPOTS.hopmat(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_team', spot);
  ok(st.time === 240 && Object.keys(st.joined).length === 0 && st.lanMad === false,
    'khoi dau: timer 240, chua ai vao hoi, Lan chua giua');
  ok(st.members.map((m) => m.key).join(',') === 'beo,coi,tung,lan', '4 thanh vien theo thu tu: beo, coi, tung, lan');
  const want = { beo: [571, -367], coi: [509, -361], tung: [555, -417], lan: [515, -413] };
  for (const m of st.members) {
    ok(m.x === want[m.key][0] && m.z === want[m.key][1], 'vi tri ' + m.key + ' = (' + want[m.key].join(',') + ')');
  }
  let minSep = Infinity;
  for (let i = 0; i < st.members.length; i++) for (let j = i + 1; j < st.members.length; j++) {
    minSep = Math.min(minSep, Math.hypot(st.members[i].x - st.members[j].x, st.members[i].z - st.members[j].z));
  }
  ok(minSep >= 40 - 1e-6, 'cac thanh vien cach nhau >= 40 m (min ' + minSep.toFixed(1) + ')');
  for (const m of st.members) ok(Math.hypot(m.x - spot.x, m.z - spot.z) > 10, m.key + ' cach diem tap trung > 10 m (khong tu kich hoat)');
  ok(W.props.length === 4 && st.mine.length === 0, '4 NPC qua K.addProp (geometry moi), khong shared geometry');
  ok(W.beacons.length === 4 && W.beacons.every((b) => b.color === W.KIT.uiGold && b.h === 14), '4 beacon vang h=14 tai 4 thanh vien');
  ok(hasToast(W, 'Gom đội cho phi vụ cuối'), 'init toast: gom đội + 4 beacon vang');
  // Beo: toi gan => hoi thoai mo; dong ho dung khi thoại đang mở
  const beo = st.members[0];
  driveTo(W, beo.x, beo.z);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.asking && W.talks.length === 1 && W.talks[0].lines[0].sp === 'Béo' && W.talks[0].o.choices.length === 3,
    'toi gan Beo => hoi thoai mo 3 phuong an (xao tron)');
  const tBefore = st.time;
  ticks(W, 30);
  ok(st.time === tBefore, 'dong ho dung khi thoại đang mở (asking)');
  // chon SAI => Beo tu choi + mo lai (so le, khong phat)
  const badIdx = st.optsNow.findIndex((o) => !o.ok);
  closeTalk(W, badIdx);
  ok(st.asking && W.talks.length === 1 && hasToast(W, 'không nghe thấy mày nói gì'), 'chon sai => Beo tu choi, mo lai loi moi');
  const okIdx = st.optsNow.findIndex((o) => o.ok);
  closeTalk(W, okIdx);
  ok(!st.asking && W.talks.length === 0 && st.joined.beo === true && W.result === null, 'chon dung => Beo vao hoi (1/4)');
  ok(hasToast(W, '(1/4) Béo quẹt mồm') && hasToast(W, 'Bạn tốt là phải thế'), 'toast reply + toast vao hoi 1/4');
  // dung nguyen tai cho => khong mo lai (edge-triggered)
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.talks.length === 0, 'dung nguyen trong tam noi Beo => khong mo lai');
  const hud1 = W.cur.hud(st, W.def, false);
  ok(hud1.prog.includes('Gom đội 1/4') && hud1.bar > 0.9 && hud1.bar < 1, 'hud VI: Gom đội 1/4 + bar thoi gian');
  const hud1e = W.cur.hud(st, W.def, true);
  ok(hud1e.prog.includes('Team 1/4') && hud1e.prog.includes('left'), 'hud EN: Team 1/4');
  // coi + tung: moi nguoi 1 lan dung la xong
  for (const key of ['coi', 'tung']) {
    const m = st.members.find((q) => q.key === key);
    driveTo(W, m.x, m.z);
    W.cur.tick(0.1, st, W.def, W.K);
    ok(W.talks.length === 1 && W.talks[0].lines[0].sp === (key === 'coi' ? 'Còi' : 'Tùng Bốc Đầu'),
      'toi gan ' + m.name + ' => hoi thoai mo');
    closeTalk(W, st.optsNow.findIndex((o) => o.ok));
    ok(st.joined[key] === true && W.result === null, m.name + ' vao hoi');
  }
  ok(st.members.filter((m) => st.joined[m.key]).length === 3 && W.result === null, '3/4 — chua du 4 => chua WIN');
  // Lan: chon DUNG van bi chan vi ch9.saved !== 'lan' => gay giua, phai ra xa quay lai
  const lan = st.members.find((m) => m.key === 'lan');
  driveTo(W, lan.x, lan.z);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.talks.length === 1 && W.talks[0].lines[0].sp === 'Lan', 'toi gan Lan => hoi thoai mo');
  closeTalk(W, st.optsNow.findIndex((o) => o.ok));
  ok(st.lanMad === true && st.joined.lan !== true && W.result === null, 'Lan gay giua lan dau — chon dung cung khong vao hoi');
  ok(hasToast(W, 'mới nhớ ra em') && hasToast(W, 'Lan vẫn còn giận'), 'toast gay giua + huong dan ra xa quay lai');
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.talks.length === 0, 'dung nguyen canh Lan sau khi gay giua => khong tu dong mo lai');
  // ra xa > 10m => reset; quay lai => mo lai; lan nay chon dung => vao hoi => WIN
  driveTo(W, spot.x, spot.z + 80);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.at.lan === false, 'ra xa 10m => reset trang thai cho Goi Lan');
  driveTo(W, lan.x, lan.z);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.talks.length === 1, 'quay lai => Lan mo lai loi moi');
  closeTalk(W, st.optsNow.findIndex((o) => o.ok));
  ok(W.result === 'win', '4/4 => WIN');
  ok(hasToast(W, '(4/4) Lan gập tờ hợp đồng'), 'toast vao hoi thu 4 cua Lan');
  ok(W.K.save.ch10 && W.K.save.ch10.team === true && (W.persistCount || 0) >= 1, 'ghi save ch10.team=true + K.persist()');
  ok(!W.succeedPre && W.succeedOpts === null, 'succeed() mac dinh (def.success), khong opts');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi WIN: don sach');
}

section('1b. mission 46 — WIN voi save ch9.saved="lan" (Lan khong gay giua, 1 lan dung moi nguoi)');
{
  const W = makeWorld({ save: { ch9: { saved: 'lan' } } });
  const spot = mod.SPOTS.hopmat(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_team', spot);
  for (const m of st.members) {
    driveTo(W, m.x, m.z);
    W.cur.tick(0.1, st, W.def, W.K);
    ok(W.talks.length === 1, 'toi gan ' + m.name + ' => hoi thoai mo');
    closeTalk(W, st.optsNow.findIndex((o) => o.ok));
  }
  ok(W.result === 'win', 'moi nguoi 1 lan dung => WIN');
  ok(W.toasts.every((t) => !t.vi.includes('Lan vẫn còn giận')), 'khong co toast Lan gay giua (da cuu Lan o chuong 9)');
  ok(W.K.save.ch10 && W.K.save.ch10.team === true, 'van ghi ch10.team=true');
  W.cur.end(st, W.def, W.K);
}

section('1c. mission 46 — LOSE (het 240s khong gom du nguoi)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.hopmat(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_team', spot);
  st.time = 0.15;
  ticks(W, 3);
  ok(W.result === 'lose' && st.time === 0, 'het gio => LOSE (hoi tan), timer ve 0');
  ok(W.cur.hud(st, W.def, false).bar === 0, 'hud bar ve 0 khi thua');
  ok(!W.K.save.ch10 || W.K.save.ch10.team !== true, 'thua => khong ghi ch10.team');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi thua: van don sach');
}

// 6 nut vong Ba Dinh tren ban do that (pois.baDinh -620,120; spot tap ket -430,120
// la nut giua canh dong). Offset trong def.params.cps tinh tu spot => 6 chot nay.
const M47_CPS = [[-430, -70], [-810, -70], [-810, 310], [-620, 310]];
// Hoi thoai du (temptation) co choices mang flag ok — closeOkTalk chon theo ok,
// khong theo vi tri (chong xao tron tuong lai)
function hasOkChoices(W) {
  const t = W.talks[W.talks.length - 1];
  return !!(t && t.o && t.o.choices && t.o.choices.some((c) => c.ok !== undefined));
}
function closeOkTalk(W, bad) {
  const t = W.talks[W.talks.length - 1];
  const j = t.o.choices.findIndex((c) => c.ok === (bad ? false : true));
  closeTalk(W, j < 0 ? 0 : j);
}

// ==================================================================
section('2. mission 47 — WIN dot du 4 chot chuan lut (chup caption cho Beo len Phay)');
{
  const W = makeWorld({ helmet: false });
  const spot = mod.SPOTS.taptrung(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_lawful', spot);
  ok(W.player.state.helmet === true && st.hadHelmet === false,
    'init: tu dong dong mu (luat tang) + ghi nho trang thai cu de end() tra lai');
  ok(st.time === 300 && st.i === 0 && st.won === false && st.posted === false && st.lastImp === 0 && st.strikes === 0,
    'khoi dau: timer 300, 0/4 chot, strikes 0, baseline impact 0 (DOT2 bai hoc 3)');
  ok(st.cps.length === 4 && st.cps.every((c, i) => c.x === M47_CPS[i][0] && c.z === M47_CPS[i][1]),
    '4 chot = dung 4 nut vong Ba Dinh (snapPoint identity trong smoke)');
  ok(W.beacons.length === 1 && W.beacons[0].x === M47_CPS[0][0] && W.beacons[0].z === M47_CPS[0][1] &&
    W.beacons[0].color === W.KIT.uiGreen && W.beacons[0].h === 16, 'beacon xanh dau tai chot 0');
  ok(hasToast(W, 'Chỉ được sai 1 lần'), 'init toast: nêu luật tuyệt đối + được sai 1 lần + 4 chot xanh');
  // Di bo 5s tai xua loc: khong vi pham ao, dong ho van chay
  setRide(W, false);
  ticks(W, 50);
  ok(W.result === null && Math.abs(st.time - 295) < 1e-6, 'di bo 5s: khong pha luat ao, dong ho chay');
  // Len xe, cham lan luot 4 chot voi toc do 12 m/s (< 18 = 65 km/h)
  setRide(W, true);
  for (let i = 0; i < 4; i++) {
    driveTo(W, M47_CPS[i][0], M47_CPS[i][1], 12);
    W.cur.tick(0.1, st, W.def, W.K);
    ok(st.i === i + 1 && W.result === null, 'cham chot ' + (i + 1) + '/4 => tien trinh ' + (i + 1) + '/4');
    if (i === 0) {
      ok(hasToast(W, '(1/4) ' + W.def.params.cps[0].vi), 'toast chot 1/4: ten duong + "chuan lut"');
      const h1 = W.cur.hud(st, W.def, false);
      const h1e = W.cur.hud(st, W.def, true);
      ok(h1.prog.includes('Đúng luật 1/4') && h1e.prog.includes('Lawful 1/4') && h1.prog.includes('lỗi 0/1') && h1.bar > 0.9,
        'hud VI/EN: "Đúng luật 1/4 · lỗi 0/1" + bar thoi gian');
    }
    if (i < 3) {
      ok(W.beacons.length === 1 && W.beacons[0].x === M47_CPS[i + 1][0] && W.beacons[0].z === M47_CPS[i + 1][1],
        'beacon xanh chuyen den chot ' + (i + 2));
    }
    if (i < 3) {
      // Sau chot 1..3: hoi thoai du (temptation) — chon DUNG => loi khen, khong phat
      const tp = W.def.params.tempt[i];
      ok(W.talks.length === 1 && st.optsNow && st.optsNow.length === 2 && st.strikes === 0,
        'chot ' + (i + 1) + ': mo hoi thoai du "' + tp.sp + '", 2 lua chon, chua co lan sai nao');
      closeOkTalk(W, false);
      ok(st.optsNow === null && hasToast(W, tp.good), 'chon dung => toast loi khen cua ' + tp.sp + ', optsNow=null');
      ok(W.result === null && st.strikes === 0, 'chon dung khong tinh la mot lan sai');
    }
    if (i === 2) {
      ticks(W, 160); // dung yen tai chot 3 cho Còi làm trò (t >= 20s) truoc khi ve dich
      ok(st.gagCoi === true && hasToast(W, 'Còi mở túi ra xem: mác "Lui Vuiton".'), 'gag Còi nguyen van sau 20s');
    }
  }
  ok(!W.toasts.some((t) => t.color === '#ff4d6d'), 'toan bo chuyen chay: khong co toast vi pham (do) nao');
  ok(st.won === true && W.result === null && W.talks.length === 1, 'chot thu 4 => st.won, mo thoại chon caption (chua succeed)');
  const t47 = W.talks[0];
  ok(t47.lines[0].sp === 'Béo' && t47.lines[1].sp === 'Còi', 'hoi thoai thang: Beo roi Còi');
  const capTexts = t47.o.choices.map((c) => c.vi).sort();
  const wantTexts = W.def.captions.map((c) => c.text).sort();
  ok(t47.o.choices.length === 3 && JSON.stringify(capTexts) === JSON.stringify(wantTexts),
    '3 caption DAY du, xao tron (DOT2 bai hoc 2)');
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.talks.length === 1 && W.result === null, 'st.won => tick khong pha luat nua, khong doi ket qua');
  const pick = 1;
  const chosen = t47.o.choices[pick];
  closeTalk(W, pick);
  ok(W.result === 'win' && W.succeedPre === null, 'chon caption => WIN, succeed(pre=null)');
  ok(W.succeedOpts && W.succeedOpts.captions.length === 1 &&
    W.succeedOpts.captions[0].text === chosen.cap.text &&
    W.succeedOpts.captions[0].comments[0].user === chosen.cap.comments[0].user,
    'opts.captions = [caption duoc chon] (hop dong DOT2)');
  ok(W.succeedOpts.who && W.succeedOpts.who.av === '@beo_tahien' && W.succeedOpts.who.name === 'Béo' && W.succeedOpts.who.col === 0xffb84d,
    'opts.who = tai khoan Beo (47 dang bang Béo, khong phai Minh)');
  W.cur.end(st, W.def, W.K);
  ok(W.player.state.helmet === false && st.mine.length === 0, 'end() sau WIN: tra lai helmet cu + don sach');
}

section('2b. mission 47 — duong headless: openTalk chi goi after => van WIN, chan succeed lap');
{
  const W = makeWorld({ helmet: true });
  const spot = mod.SPOTS.taptrung(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_lawful', spot);
  ok(st.hadHelmet === true, 'helmet:true => hadHelmet=true');
  let nSucceed = 0;
  const origSucceed = W.K.succeed;
  W.K.succeed = (p, o) => { nSucceed++; origSucceed(p, o); };
  for (const [x, z] of M47_CPS) {
    driveTo(W, x, z, 12);
    W.cur.tick(0.1, st, W.def, W.K);
    if (hasOkChoices(W)) closeOkTalk(W, false); // dong hoi thoai du bang cach chon dung
  }
  ok(st.won === true && W.result === null && W.talks.length === 1, 'du 4 chot => mo thoại chon caption');
  const t2 = W.talks[0];
  t2.o.after(); // headless (test ban do that): khung chi goi after, khong co onPick
  ok(W.result === 'win' && W.succeedPre === null && nSucceed === 1, 'after() => WIN (tuyen duoc chung minh thang duoc headless)');
  ok(W.succeedOpts && W.succeedOpts.captions.length === 1 &&
    W.succeedOpts.captions[0].text === t2.o.choices[0].cap.text,
    'after() mac dinh chon caption dau trong danh sach da xao tron');
  ok(W.succeedOpts.who && W.succeedOpts.who.name === 'Béo', 'duong after van dang bang tai khoan Beo');
  t2.o.after(); // goi lan nua (DOM: pickChoice dong thoại im lang, after khong bao gio chay)
  ok(nSucceed === 1, 'after() lan 2 => st.posted chan, khong succeed lan nua');
  W.cur.end(st, W.def, W.K);
  ok(W.player.state.helmet === true, 'end() tra lai helmet=true (trang thai cu)');
}

section('3. mission 47 — LOSE: sai 1 lan duoc tha, sai lan thu 2 moi thua (VIEC: luuat hai lan)');
function m47(opts) {
  const W = makeWorld(opts);
  const spot = mod.SPOTS.taptrung(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_lawful', spot);
  return { W, st };
}
{ // 3a. Vượt đèn đỏ khi đang chạy: nhịp đèn đỏ dau = LOI 1, nhịp đỏ tiep theo = thua
  const L = { v: 'red' };
  const { W, st } = m47({ lights: () => L.v });
  driveTo(W, -430, 120, 10); // tai diem tap ket, 10 m/s >= runSpd 4
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === null && st.strikes === 1 && hasToast(W, 'Vượt đèn đỏ') && hasToast(W, 'Còn 1 lần nữa thôi đấy!'),
    'do ma van chay (>=4 m/s) => LAN LOI 1 "Vượt đèn đỏ", duoc tha');
  L.v = null; // den tat => redOk reset
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === null && st.strikes === 1, 'den tat => redOk reset, khong co loi moi');
  L.v = 'red';
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === 'lose' && st.strikes === 2 && hasToast(W, 'Lần thứ hai rồi, thua!'),
    'do lan thu hai ma van chay => THUA "thổi còi thật"');
  W.cur.end(st, W.def, W.K);
}
{ // 3b. Dung dinh o do la hop le (khong pha luat)
  const { W, st } = m47({ lights: () => 'red' });
  driveTo(W, -430, 120, 0);
  ticks(W, 60);
  ok(W.result === null && st.i === 0 && Math.abs(st.time - 294) < 1e-6, 'do ma dung yen (<4 m/s) => hop le, dong ho chay');
  W.cur.end(st, W.def, W.K);
}
{ // 3c. Vượt tốc độ: du 1s lien tuc = LAN LOI; giu toc qua muc tiep tuc => lan 2 thua
  const { W, st } = m47();
  driveTo(W, -430, 120, 25); // 25 m/s > maxSpd 18
  ticks(W, 8);
  ok(W.result === null && st.strikes === 0, 'vượt tốc 0.8s (< overT 1.0s) => chua co loi nao');
  ticks(W, 4);
  ok(W.result === null && st.strikes === 1 && hasToast(W, 'Chạy quá tốc độ') && hasToast(W, 'Còn 1 lần nữa thôi đấy!'),
    'vượt tốc >= 1s lien tuc => LAN LOI 1 (duoc tha, dong ho reset)');
  ticks(W, 14);
  ok(W.result === 'lose' && st.strikes === 2 && hasToast(W, 'Lần thứ hai rồi, thua!'),
    'giu nguyen toc do qua muc >= 1s lien tuc lan nua => THUA lan thu hai');
  W.cur.end(st, W.def, W.K);
}
{
  const { W, st } = m47();
  driveTo(W, -430, 120, 25);
  ticks(W, 6);
  driveTo(W, -430, 120, 10); // ve duoi han muc => dong ho vuot reset
  ticks(W, 30);
  ok(W.result === null && st.strikes === 0, 'vuot toc xong chay dung toc truoc khi cham 1s => reset, khong loi');
  W.cur.end(st, W.def, W.K);
}
{ // 3d. Va cham: lan 1 la loi, va cham moi tiep theo (impact.t doi) lan 2 => thua
  const { W, st } = m47();
  driveTo(W, -430, 120, 8);
  W.ctx.state.impact.t = 7;
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === null && st.strikes === 1 && hasToast(W, 'Va chạm xe!') && hasToast(W, 'Còn 1 lần nữa thôi đấy!'),
    'impact.t doi => LAN LOI 1 "Va chạm xe!"');
  W.ctx.state.impact.t = 8;
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === 'lose' && st.strikes === 2 && hasToast(W, 'Lần thứ hai rồi, thua!'), 'va cham lan thu hai => THUA');
  W.cur.end(st, W.def, W.K);
}
{ // 3d-2. LOI #53: fault 'npc' = xe NPC dam vao minh => khong tinh loi, nhung van
  //       tieu thu moc lastImp (khong re-fire moi tick); fault 'player' (hoac
  //       khong co field = backward compat, xem 3d) ke sau van bi TINH LOI.
  const { W, st } = m47();
  driveTo(W, -430, 120, 8);
  W.ctx.state.impact = { t: 7, speed: 6, kind: 'vehicle', fault: 'npc' };
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === null && st.strikes === 0 && st.lastImp === 7, "impact fault 'npc' => KHONG loi, lastImp duoc tieu thu");
  W.cur.tick(0.1, st, W.def, W.K);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === null && st.strikes === 0, "impact 'npc' cu khong re-fire cac tick ke sau (lastImp da cap nhat o nhanh excuse)");
  W.ctx.state.impact = { t: 9, speed: 6, kind: 'vehicle', fault: 'player' };
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === null && st.strikes === 1 && hasToast(W, 'Va chạm xe!'), "impact fault 'player' sau do => TINH LAN LOI 1 (excuse chi da cho fault 'npc')");
  W.cur.end(st, W.def, W.K);
}
{ // 3e. Tuột mũ giữa chừng: lan 1 tu dong dong lai + tinh loi, lan 2 => thua
  const { W, st } = m47();
  W.player.state.helmet = false;
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === null && st.strikes === 1 && W.player.state.helmet === true && hasToast(W, 'Không đội mũ'),
    'mu tuot ra lan 1 => LAN LOI 1 + tu dong dong lai mu');
  W.player.state.helmet = false;
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === 'lose' && st.strikes === 2 && hasToast(W, 'Lần thứ hai rồi, thua!'), 'mu tuot lan thu hai => THUA');
  W.cur.end(st, W.def, W.K);
  ok(W.player.state.helmet === false, 'end() sau khi thua: tra lai helmet=false (trang thai cu)');
}
{ // 3f. Chết giữa chừng: tick dung ngay
  const { W, st } = m47();
  W.player.state.dead = true;
  ticks(W, 10);
  ok(W.result === null && st.time === 300, 'chết => tick dung ngay (khong pha luat, khong tru gio)');
  W.cur.end(st, W.def, W.K);
}
{ // 3g. Het gio
  const { W, st } = m47({ helmet: true });
  st.time = 0.15;
  ticks(W, 3);
  ok(W.result === 'lose' && st.time === 0, 'het 300s => LOSE, timer ve 0');
  W.cur.end(st, W.def, W.K);
  ok(W.player.state.helmet === true, 'end() sau khi thua: van tra lai helmet=true');
}
{ // 3h. Toi chot nhung dang di bo: khong tien trinh, chi goi y (throttle)
  const { W, st } = m47();
  setRide(W, false);
  driveTo(W, M47_CPS[0][0], M47_CPS[0][1], 0);
  W.cur.tick(0.1, st, W.def, W.K);
  // LOI #64: #56 doi van ban toast di bo cua chot 47 ("Len xe de chay tiep, Beo &
  // Coy Dang cho ban day") — smoke giu nguyen y dinh: khong tien trinh, chi goi y.
  ok(st.i === 0 && W.result === null && hasToast(W, 'Phải đi xe tới mới được tính'), 'toi chot khi di bo => khong tien trinh, chi toast goi y');
  const nHint = W.toasts.filter((t) => t.vi.includes('Phải đi xe tới mới được tính')).length;
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.toasts.filter((t) => t.vi.includes('Phải đi xe tới mới được tính')).length === nHint, 'toast goi y bi throttle, khong lap lai moi tick');
  setRide(W, true);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.i === 1 && W.result === null, 'len xe lai => cham chot 1/4 binh thuong');
  W.cur.end(st, W.def, W.K);
}
{ // 3i. Den vang: dung yen >= 1.2s => gag Beo nguyen van (mot lan), khong pha luat
  const { W, st } = m47({ lights: () => 'amber' });
  driveTo(W, -430, 120, 0);
  ticks(W, 14);
  ok(hasToast(W, 'Đèn vàng rồi, đi chậm lại'), 'den vang => toast "giu ga nhe"');
  ok(hasToast(W, 'Béo: "Mày ốm à? Bình thường mày có thế đâu."'), 'dung yen o den vang >= 1.2s => gag Beo nguyen van');
  const nGag = W.toasts.filter((t) => t.vi.includes('Bình thường mày có thế')).length;
  ticks(W, 40);
  ok(W.result === null && W.toasts.filter((t) => t.vi.includes('Bình thường mày có thế')).length === nGag,
    'gag chi mot lan; den vang khong pha luat (khong thua)');
  W.cur.end(st, W.def, W.K);
}
{ // 3j. Hoi thoai du sau cong: chon SAI = TINH LOI (luat hai lan), chon DUNG = loi khen
  const { W, st } = m47({ helmet: true });
  setRide(W, true);
  driveTo(W, M47_CPS[0][0], M47_CPS[0][1], 12);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.i === 1 && W.talks.length === 1 && st.optsNow && st.optsNow.length === 2,
    'chot 1 => mo hoi thoai du, 2 lua chon, optsNow de auto-pilot doc');
  closeOkTalk(W, true); // chon SAI
  ok(st.strikes === 1 && W.result === null && st.optsNow === null && hasToast(W, W.def.params.tempt[0].bad),
    'chon SAI => TINH LAN LOI 1 + toast ly do, van duoc tha (lan dau)');
  driveTo(W, M47_CPS[1][0], M47_CPS[1][1], 12);
  W.cur.tick(0.1, st, W.def, W.K);
  closeOkTalk(W, false); // chon DUNG
  ok(st.strikes === 1 && st.i === 2 && hasToast(W, W.def.params.tempt[1].good),
    'chon DUNG o chot 2 => loi khen, khong them lan sai nao');
  W.cur.end(st, W.def, W.K);
}

// 2 moc that cua nhiem vu 48 tren ban do (VIEC: 4 moc -> 2): chan cau
// (900,-160) -> cong kho (1420,-40). Params.cps la toa do tuyen dung => smoke
// (snapPoint identity) thay cung toa do do.
const M48_CPS = [[900, -160], [1420, -40]];

// ==================================================================
section('4. mission 48 — WIN: 2 moc theo thu tu, khong cui => du 300 túi, phong bì 500tr LA TIEN TRUYEN');
{
  const W = makeWorld();
  const spot = mod.SPOTS.layhang(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_drop', spot);
  ok(st.time === 300 && st.i === 0 && st.won === false && st.posted === false,
    'khoi dau: timer 300, 0/2 moc, chua won/posted');
  ok(st.cps.length === 2 && st.cps.every((c, i) => c.x === M48_CPS[i][0] && c.z === M48_CPS[i][1]),
    '2 moc = dung 2 nut that cua tuyen cau Long Bien (VIEC: 4 -> 2)');
  ok(st.left === 300 && st.sway === 0, 'khoi dau: 300 túi nguyen, sway 0');
  ok(W.beacons.length === 1 && W.beacons[0].x === M48_CPS[0][0] && W.beacons[0].z === M48_CPS[0][1] &&
    W.beacons[0].color === W.KIT.uiGreen && W.beacons[0].h === 16, 'beacon xanh dau tai chan cau (900,-160)');
  ok(hasToast(W, 'Chở 300 túi') && hasToast(W, 'cua chậm'), 'init toast: 2 moc theo thu tu + nhac cua cham');
  ok(!('reward' in W.def), 'def khong co reward => khung khong tu cong vao vi (500tr la tien truyen)');
  // Di bo toi moc 0: khong tien trinh, chi goi y (throttle)
  setRide(W, false);
  driveTo(W, M48_CPS[0][0], M48_CPS[0][1], 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.i === 0 && W.result === null && hasToast(W, 'vác sao nổi 300 túi'), 'toi moc khi di bo => khong tien trinh, chi toast goi y');
  // Len xe: lan luot cham 2 moc
  setRide(W, true);
  for (let i = 0; i < 2; i++) {
    driveTo(W, M48_CPS[i][0], M48_CPS[i][1], 12);
    W.cur.tick(0.1, st, W.def, W.K);
    ok(st.i === i + 1 && W.result === null, 'cham moc ' + (i + 1) + '/2 => tien trinh ' + (i + 1) + '/2');
    if (i === 0) {
      ok(hasToast(W, '(1/2) ' + W.def.params.cps[0].vi) && hasToast(W, 'còn 300/300 túi'),
        'toast moc 1/2: ten duong + so con lai');
      const h1 = W.cur.hud(st, W.def, false);
      const h1e = W.cur.hud(st, W.def, true);
      ok(h1.prog.includes('Giao hàng 1/2') && h1.prog.includes('còn 300 túi') &&
        h1e.prog.includes('Delivery 1/2') && h1e.prog.includes('300 bags') && h1.bar > 0.9,
        'hud VI/EN: "Giao hàng 1/2 · còn 300 túi" + bar thoi gian');
    }
    if (i < 1) ok(W.beacons.length === 1 && W.beacons[0].x === M48_CPS[i + 1][0] && W.beacons[0].z === M48_CPS[i + 1][1],
      'beacon xanh chuyen den moc ' + (i + 2));
  }
  // Moc thu 2 => toast phong bì + thoại chọn caption (chua succeed)
  // code165: toast mới nói rõ đây là việc lớn — đưa cho Đại ca (S10:289)
  ok(hasToast(W, 'phong bì 500 triệu') && hasToast(W, 'đưa Đại ca trả nợ'), 'toast phong bì: 500 trieu — viec lon la dua cho Dai ca');
  ok(W.money === undefined, 'KHONG goi addMoney luc gan hang (phong bì chi la tien truyen)');
  ok(st.won === true && W.result === null && W.talks.length === 1, 'du 2 moc => st.won, mo thoại chon caption (chua succeed)');
  const t48 = W.talks[0];
  ok(t48.lines[0].sp === 'Còi' && t48.lines[0].vi.includes('Đủ 300 túi') && t48.lines[1].sp === 'Béo',
    'khen mức cao nhat (du 300 túi): Còi noi "Đủ 300 túi" roi Beo goi chup anh');
  const capTexts = t48.o.choices.map((c) => c.vi).sort();
  const wantTexts = W.def.captions.map((c) => c.text).sort();
  ok(t48.o.choices.length === 3 && JSON.stringify(capTexts) === JSON.stringify(wantTexts),
    '3 caption DAY du, xao tron (DOT2 bai hoc 2)');
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.talks.length === 1 && W.result === null, 'st.won => tick dung, khong doi ket qua');
  const pick = 2;
  const chosen = t48.o.choices[pick];
  closeTalk(W, pick);
  ok(W.result === 'win' && W.succeedPre === null, 'chon caption => WIN, succeed(pre=null)');
  ok(W.succeedOpts && W.succeedOpts.captions.length === 1 && W.succeedOpts.captions[0].text === chosen.cap.text,
    'opts.captions = [caption duoc chon] (hop dong DOT2)');
  ok(W.succeedOpts.who === undefined, 'khong co opts.who — Minh tu dang Facebook (khac 47 Beo, 50 anh Phong)');
  ok(W.money === undefined, 'van khong cong vao vi sau khi thang');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau WIN: don sach');
}

section('4b. mission 48 — duong headless: openTalk chi goi after => van WIN, chan succeed lap');
{
  const W = makeWorld();
  const spot = mod.SPOTS.layhang(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_drop', spot);
  let nSucceed = 0;
  const origSucceed = W.K.succeed;
  W.K.succeed = (p, o) => { nSucceed++; origSucceed(p, o); };
  setRide(W, true);
  for (const [x, z] of M48_CPS) {
    driveTo(W, x, z, 12);
    W.cur.tick(0.1, st, W.def, W.K);
  }
  ok(st.won === true && W.result === null && W.talks.length === 1, 'du 2 moc => mo thoại chon caption');
  const t = W.talks[0];
  t.o.after(); // headless (test ban do that): khung chi goi after, khong co onPick
  ok(W.result === 'win' && W.succeedPre === null && nSucceed === 1, 'after() => WIN (tuyen duoc chung minh thang duoc headless)');
  ok(W.succeedOpts && W.succeedOpts.captions.length === 1 &&
    W.succeedOpts.captions[0].text === t.o.choices[0].cap.text,
    'after() mac dinh chon caption dau trong danh sach da xao tron');
  ok(W.succeedOpts.who === undefined, 'duong after van khong co who (Minh tu dang)');
  t.o.after(); // goi lan nua => st.posted chan
  ok(nSucceed === 1, 'after() lan 2 => st.posted chan, khong succeed lan nua');
  W.cur.end(st, W.def, W.K);
}

// ==================================================================
section('5. mission 48 — LOSE va nhanh bien');
{ // 5a. Het 300s => LOSE (tre hen)
  const W = makeWorld();
  const spot = mod.SPOTS.layhang(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_drop', spot);
  st.time = 0.15;
  ticks(W, 3);
  ok(W.result === 'lose' && st.time === 0, 'het 300s => LOSE (tre hen), timer ve 0');
  ok(W.money === undefined, 'thua => khong co phong bì, khong cong vao vi');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi thua: van don sach');
}
{ // 5b. Den truoc moc: toi moc 3 khi moc dang la 0 => khong tinh; sau do dung thu tu van thang
  const W = makeWorld();
  const spot = mod.SPOTS.layhang(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_drop', spot);
  setRide(W, true);
  driveTo(W, M48_CPS[1][0], M48_CPS[1][1], 12);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.i === 0 && W.result === null, 'nhay moc => khong tinh tien trinh (bat buoc theo thu tu)');
  for (let i = 0; i < 2; i++) {
    driveTo(W, M48_CPS[i][0], M48_CPS[i][1], 12);
    W.cur.tick(0.1, st, W.def, W.K);
  }
  ok(st.i === 2 && st.won === true && W.result === null, 'cham dung thu tu sau do => du 2/2, mo thoại');
  W.talks[0].o.after();
  ok(W.result === 'win', 'after() => WIN');
  W.cur.end(st, W.def, W.K);
}
{ // 5c. Chet giua chuyen => tick dung ngay
  const W = makeWorld();
  const spot = mod.SPOTS.layhang(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_drop', spot);
  W.player.state.dead = true;
  ticks(W, 10);
  ok(W.result === null && st.time === 300, 'chết => tick dung ngay (khong pha luat, khong tru gio)');
  W.cur.end(st, W.def, W.K);
}

{ // 5d. VIEC: cua gap luc dang chay => chao nghiêng => canh bao roi rot 20 túi;
  // het 300 túi => LOSE (mat hang)
  const W = makeWorld();
  const spot = mod.SPOTS.layhang(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_drop', spot);
  setRide(W, true);
  driveTo(W, 850, -160, 10); // xa 2 moc: chi test sway
  W.cur.tick(0.1, st, W.def, W.K); // prevH lan dau
  W.player.state.heading += 0.6;
  W.cur.tick(0.1, st, W.def, W.K); // 0.265
  ok(!hasToast(W, 'Chồng túi nghiêng rồi'), 'cua nhe (0.265) => chua canh bao');
  W.player.state.heading += 0.6;
  W.cur.tick(0.1, st, W.def, W.K); // 0.53
  ok(!hasToast(W, 'Chồng túi nghiêng rồi'), 'tiep tuc cua nhe (0.53) => van chua canh bao');
  W.player.state.heading += 0.6;
  W.cur.tick(0.1, st, W.def, W.K); // 0.795 >= swayWarn 0.6
  ok(hasToast(W, 'Chồng túi nghiêng rồi!'), 'sway >= 0.6 => toast canh bao mot lan');
  ok(W.cur.hud(st, W.def, false).prog.includes('hàng chao!'), 'hud bao "hang chao!" khi sway cao');
  W.player.state.heading += 0.6;
  W.cur.tick(0.1, st, W.def, W.K); // 1.06 >= swayMax 1.0 => rot 20
  ok(st.left === 280 && st.sway === 0, 'sway >= 1.0 => rot 20 túi, sway ve 0, con 280');
  ok(hasToast(W, 'Nghiêng quá! Rơi 20 túi') && hasToast(W, 'còn 280/300 túi'), 'toast rot: ten + so con lai');
  W.cur.tick(0.1, st, W.def, W.K); // chang cua => sway trôi
  ok(!W.cur.hud(st, W.def, false).prog.includes('hàng chao!'), 'ua cua lai => hud het "hang chao!"');
  st.left = 20; // dot con lai => mat hang => LOSE
  for (let k = 0; k < 4; k++) { W.player.state.heading += 0.6; W.cur.tick(0.1, st, W.def, W.K); }
  ok(st.left === 0 && W.result === 'lose', 'het 300 túi => LOSE (mat hang, khong con mat nao)');
  ok(hasToast(W, 'Rơi sạch 300 túi rồi'), 'toast mat hang truoc khi fail');
  W.cur.end(st, W.def, W.K);
}
{ // 5e. VIEC: con nhieu túi thi duoc khen nhieu — 3 muc loi khen theo st.left
  const mk = (left) => {
    const W = makeWorld();
    const spot = mod.SPOTS.layhang(W.city, W.LAYOUT);
    const st = begin(W, 'ch10_drop', spot);
    st.left = left;
    setRide(W, true);
    for (let i = 0; i < 2; i++) {
      driveTo(W, M48_CPS[i][0], M48_CPS[i][1], 12);
      W.cur.tick(0.1, st, W.def, W.K);
    }
    return { W, st };
  };
  let r = mk(250);
  ok(r.st.won && r.W.talks[0].lines[0].sp === 'Còi' && r.W.talks[0].lines[0].vi.includes('Còn 250/300 túi'),
    'con 250/300 => Còi khen "rơi vài túi cũng đủ mặt"');
  r.W.cur.end(r.st, r.W.def, r.W.K);
  r = mk(200);
  ok(r.st.won && r.W.talks[0].lines[0].sp === 'Béo' && r.W.talks[0].lines[0].vi.includes('Còn 200/300 túi'),
    'con 200/300 => Beo than "binh kho nhìn đống túi rơi sau lưng"');
  r.W.cur.end(r.st, r.W.def, r.W.K);
}

// ==================================================================
section('6. mission 49 — WIN: đi bộ vòng bàn, 4 lần bấm E cụng ly, anh Phong đứng ở góc');
{
  const W = makeWorld();
  const spot = mod.SPOTS.quatien(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_cheer', spot);
  const f0 = st.friends[0].prop.position, f1 = st.friends[1].prop.position;
  ok(st.time === 120 && st.n === 0 && st.done.length === 4 && st.done.every((d) => d === false),
    'khoi dau: timer 120, n=0, done=[false x4]');
  ok(st.tx === spot.x && st.tz === spot.z, 'ban bia dat dung spot quatien');
  ok(W.props.length === 4 && st.mine.length === 1,
    '4 NPC ban (Coi/Tung/Lan/Beo, K.addProp) + 1 ban bia shared geometry (st.mine)');
  ok(st.friends.length === 4 && st.friends.every((f) => f.prop && f.mem && f.sp),
    'moi ban co prop + loi ke chuyen cu (mem) + ten dang noi (sp)');
  ok(W.beacons.length === 1 && W.beacons[0].x === f0.x && W.beacons[0].z === f0.z &&
    W.beacons[0].color === W.KIT.uiGold && W.beacons[0].h === 14,
    'beacon vang tro sang ban Còi dau tien');
  ok(st.friends.every((f, i) => Math.hypot(f.prop.position.x - st.tx, f.prop.position.z - st.tz) <= 5.1
    && st.friends.every((g, j) => i === j || Math.hypot(f.prop.position.x - g.prop.position.x, f.prop.position.z - g.prop.position.z) >= 1)),
    '4 ban dung quanh ban (<= 5 m), khong ai chong len ai');
  ok(hasToast(W, 'Đi tới cạnh từng người bạn') && hasToast(W, 'bấm E để cụng ly'),
    'init toast: di bo + E cụng ly + du 4 ly anh chung');
  ok(!('reward' in W.def), 'def khong co reward (49 chi la an mung, khong tien)');
  // Ong xe: dong ho chay, chi nhac xuong xe; ben canh ban ma van om xe => E khong clink
  setRide(W, true);
  ticks(W, 30);
  ok(Math.abs(st.time - 117) < 1e-6 && st.n === 0 && hasToast(W, 'Xuống xe đã'),
    'om xe => toast nhac xuong xe, dong ho chay, 0 ly');
  driveTo(W, f0.x, f0.z);
  ok(W.cur.key({ code: 'KeyE' }, st, W.def, W.K) === false && st.n === 0,
    'om xe + dung canh ban => E van khong clink (can cham chan)');
  // Di bo lai: toi gan Còi (clinkR 3.5) => E mo hoi thoai chuyen cu Ba Dinh
  setRide(W, false);
  driveTo(W, f0.x + 1, f0.z);
  ok(W.cur.key({ code: 'KeyE' }, st, W.def, W.K) === true && st.n === 1 && st.done[0] === true,
    'di bo + dung canh Còi => E clink 1/4');
  ok(W.talks.length === 1 && W.talks[0].lines[0].sp === 'Còi' &&
    W.talks[0].lines[0].vi.includes('dừng đèn đỏ'),
    'Còi ke chuyen cu canon (anh cong an nod dau o Ba Dinh)');
  closeTalk(W); // sau hoi thoai => toast (1/4) + beacon chuyen sang ban ke
  ok(hasToast(W, '🍻 Cạch! (1/4)') && W.beacons[0].x === f1.x && W.beacons[0].z === f1.z,
    'toast cạch 1/4 + beacon tro sang ban Tùng');
  const hudV = W.cur.hud(st, W.def, false);
  const hudE = W.cur.hud(st, W.def, true);
  ok(hudV.prog.includes('Cụng ly 1/4') && hudV.prog.includes('còn') && hudV.bar > 0.9,
    'hud VI: Cụng ly 1/4 + con so giay + bar');
  ok(hudE.prog.includes('Clinks 1/4'), 'hud EN: Clinks 1/4');
  // Xa ban => E chi bao hint, khong clink (ticks cho qua throttle hint 4s)
  driveTo(W, spot.x + 40, spot.z + 30);
  ticks(W, 45);
  ok(W.cur.key({ code: 'KeyE' }, st, W.def, W.K) === false && st.n === 1 &&
    hasToast(W, 'Lại gần thêm'),
    'xa ban moi nguoi => E khong clink + toast huong dan');
  // Lan luot 3 ban con lai => du 4 ly => WIN + anh Phong vao goc khung hinh
  for (let i = 1; i < 4; i++) {
    const p = st.friends[i].prop.position;
    driveTo(W, p.x, p.z);
    ok(W.cur.key({ code: 'KeyE' }, st, W.def, W.K) === true && st.n === i + 1,
      'canh ban thu ' + (i + 1) + ' => E clink');
    closeTalk(W);
  }
  ok(W.result === 'win' && st.done.every((d) => d === true), 'du 4 ly => WIN (photoWin)');
  ok(W.props.length === 5 && W.props[4].userData.npc === true &&
    W.props[4].position.x === st.tx + 4.5 && W.props[4].position.z === st.tz - 3.5,
    'anh Phong xuat hien NPC o goc (tx+4.5, tz-3.5)');
  ok(hasToast(W, '📸 Cạch!') && hasToast(W, 'Góc ảnh có anh Phong'),
    'toast: ca hoi chen vao khung hinh, anh Phong o goc (nguyen van joke §49)');
  ok(!W.succeedPre && W.succeedOpts === null,
    'K.succeed() Thuong — man Phay cua khung tu chon caption (khong opts)');
  ok(W.money === undefined, 'khong addMoney (49 chi an mung)');
  ok(st.time > 100, 'thang xong con nhieu gio (nhiem vu di bo nho)');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau WIN: don sach ban bia');
}

// ==================================================================
section('6b. mission 49 — LOSE va nhanh bien');
{ // 6a. Het 120s => LOSE (het gio ban)
  const W = makeWorld();
  const spot = mod.SPOTS.quatien(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_cheer', spot);
  st.time = 0.15;
  ticks(W, 3);
  ok(W.result === 'lose' && st.time === 0, 'het 120s => LOSE (het gio ban), timer ve 0');
  ok(W.money === undefined, 'thua => khong cong vao vi');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi thua: van don sach');
}
{ // 6b. Cuon xa ban, khong clink lan nao (cach choi BAD=1) => 0 ly => het gio LOSE
  const W = makeWorld();
  const spot = mod.SPOTS.quatien(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_cheer', spot);
  st.time = 11; // rut ngan de duyet nhanh (110 tick => fail, con chenh float)
  for (let i = 0; i < 130 && !W.result; i++) {
    driveTo(W, spot.x + 40 + (i % 5) * 10, spot.z + 30);
    W.cur.tick(0.1, st, W.def, W.K);
    if (i % 10 === 0) W.cur.key({ code: 'KeyE' }, st, W.def, W.K);
  }
  ok(W.result === 'lose' && st.n === 0,
    'cuon xa, bam E lung tung => 0 ly, het gio LOSE (play BAD=1 thang thuong)');
  W.cur.end(st, W.def, W.K);
}
{ // 6c. Chet giua chuyen => tick dung ngay
  const W = makeWorld();
  const spot = mod.SPOTS.quatien(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_cheer', spot);
  W.player.state.dead = true;
  ticks(W, 10);
  ok(W.result === null && st.time === 120 && st.n === 0,
    'chết => tick dung ngay (khong tru gio, khong clink duoc)');
  W.cur.end(st, W.def, W.K);
}

// ==================================================================
// Nhiem vu 50: 10 chot beacon (vong 939m da probe ban do that) + pha gio tay.
const M50_CPS = [
  [506, -308], [506, -370], [568, -432], [630, -370], [630, -246],
  [754, -246], [816, -184], [878, -184], [900, -160], [1000, -160],
];
const M50_CAP_TEXTS = [
  'Đã mời bạn Minh lên phường uống trà ☕',
  'Không được chạy. Bạn Minh đã không chạy được.',
  'Hồ sơ dày nhất năm 📒',
];
section('7. mission 50 — WIN: 10 chot beacon + dung im giua cau, anh Phong dang ho (opts.who)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.quatien(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_chase', spot);
  ok(st.time === 300 && st.legT === 150 && st.i === 0 && st.leg === 0 && st.phase === 'chase' &&
    st.won === false && st.hold === 0,
    'khoi dau: dong ho 300, gio chang 150, i=0, leg=0, pha chase, hold=0');
  ok(W.beacons.length === 1 && W.beacons[0].x === M50_CPS[0][0] && W.beacons[0].z === M50_CPS[0][1] &&
    W.beacons[0].color === W.KIT.uiGreen && W.beacons[0].h === 16,
    'beacon dau tai chot 0 (506,-308), xanh, h=16');
  ok(W.props.length === 4 && W.props.every((p) => p.userData.police === true),
    '4 xe (3 chot chan + xe anh Phong) qua K.addProp — geometry moi, khung tu don');
  ok(W.props[3] && W.props[3].position.x === spot.x + 62 && W.props[3].position.z === spot.z,
    'xe anh Phong khoi dau cach diem tu hop 62 m ve dong (pdx=62)');
  ok(!('reward' in W.def), 'def khong co reward (50 chi la cuoi chuyen, khong tien)');
  ok(hasToast(W, 'Chạy theo 10 cổng cờ xanh') && hasToast(W, 'dừng xe, giơ tay'),
    'init toast: 10 chot + loi bi chan + pha gio tay');
  // Di bo toi chot 0 => khong tinh chi, chi goi y len xe (cuoc ruot duoi bang xe)
  setRide(W, false);
  driveTo(W, M50_CPS[0][0], M50_CPS[0][1], 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.i === 0 && W.result === null && hasToast(W, 'Chạy bộ thì sao thoát'),
    'toi chot 0 khi di bo => khong tinh tien trinh + toast len xe');
  // Lan luot 10 chot theo thu tu: moi chot driveTo + 1 tick, beacon dien ke
  setRide(W, true);
  for (let i = 0; i < 10; i++) {
    driveTo(W, M50_CPS[i][0], M50_CPS[i][1], 12);
    W.cur.tick(0.1, st, W.def, W.K);
    if (i < 9) {
      ok(st.i === i + 1 && W.beacons.length === 1 &&
        W.beacons[0].x === M50_CPS[i + 1][0] && W.beacons[0].z === M50_CPS[i + 1][1],
        'chot ' + (i + 1) + '/10 => beacon chot ke tiep');
    }
    if (i === 5) {
      ok(st.leg === 1 && st.legT === 150,
        'vot chot 5 (st.i=6 = chot dau chang 1) => sang chang 1, dong ho chang dat lai 150');
    }
  }
  ok(st.i === 10 && st.phase === 'raise' && W.beacons.length === 0,
    'cham chot cuoi (1000,-160) => pha gio tay: het beacon');
  ok(hasToast(W, 'Tới giữa cầu rồi'), 'toast: dung im giua cau, giơ tay');
  // Dung im giua deck => hold 2.5s => chaseWin (thoai chon caption)
  driveTo(W, 1150, -160, 0);
  const hudV = W.cur.hud(st, W.def, false);
  const hudE = W.cur.hud(st, W.def, true);
  ok(hudV.prog.includes('Giơ tay') && hudV.prog.includes('2.5') && hudV.bar > 0.9,
    'hud VI pha gio tay: giu im 0.0/2.5s + con so giay + bar');
  ok(hudE.prog.includes('Hands up'), 'hud EN pha gio tay');
  ticks(W, 24); // 2.4s chua du 2.5
  ok(W.result === null && st.hold > 2.3 && st.hold < 2.5,
    'giua cau 2.4s => chua win (hold ' + st.hold.toFixed(2) + ')');
  ticks(W, 2); // => >= 2.5s => chaseWin
  ok(st.won === true && W.result === null && W.talks.length === 1,
    'hold >= 2.5s => mo thoại chon caption (chua win cho den khi chon)');
  ok(W.talks[0].o.choices.length === 3, 'thoai co 3 lua chon caption (xao tron)');
  const capTexts = W.talks[0].o.choices.map((c) => c.vi);
  ok(M50_CAP_TEXTS.every((t) => capTexts.includes(t)), '3 caption dung noi dung §50');
  ok(W.talks[0].lines.every((l) => l.sp === 'Anh Phong'), 'thoai mo bai do anh Phong noi');
  const pick = capTexts.findIndex((t) => t === 'Không được chạy. Bạn Minh đã không chạy được.');
  closeTalk(W, pick);
  ok(W.result === 'win', 'chon caption => WIN (succeed)');
  ok(W.succeedOpts && W.succeedOpts.captions.length === 1 &&
    W.succeedOpts.captions[0].text === 'Không được chạy. Bạn Minh đã không chạy được.',
    'succeedOpts.captions = caption duoc chon (hop dong DOT2)');
  ok(W.succeedOpts.who && W.succeedOpts.who.av === '@anhPhong_CSKV' &&
    W.succeedOpts.who.name === 'Anh Phong' && W.succeedOpts.who.col === 0x2f5fd0,
    'succeedOpts.who = tai khoan anh Phong dang ho (47 la Béo)');
  ok(W.money === undefined, 'khong addMoney (50 khong phong bi)');
  ok(st.time > 250, 'con nhieu gio sau khi thang (duong dan chi ~4s sim)');
  const tAfter = st.time;
  for (let i = 0; i < 5; i++) W.cur.tick(0.1, st, W.def, W.K);
  ok(st.time === tAfter && W.result === 'win', 'tick khi da won => khong tru gio (guard st.won)');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau WIN: don sach (xe chot/xe Phong do khung clearProps)');
}

// ==================================================================
section('7b. mission 50 — LOSE va nhanh bien');
{ // 7a. Lac tuyen => drain x3 + toast; het dong ho chinh => LOSE (cach choi BAD=1)
  const W = makeWorld();
  const spot = mod.SPOTS.quatien(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_chase', spot);
  st.time = 11; // rut ngan de duyet nhanh
  setRide(W, true);
  driveTo(W, 320, -60, 12); // phi ve phi khu vuc pho co — cach tuyen ~310m > 120
  ticks(W, 30); // 3s sim => -9s (x3) => con ~2s
  ok(st.time > 1.5 && st.time < 3, 'lac tuyen => drain x3 (11s con ' + st.time.toFixed(1) + ' sau 3s)');
  ok(hasToast(W, 'Đường này bị chặn rồi'), 'toast lac tuyen: moi loi deu bi chan');
  ticks(W, 30);
  ok(W.result === 'lose' && st.time === 0, 'het dong ho chinh khi lac tuyen => LOSE, timer ve 0');
  ok(W.money === undefined, 'thua => khong cong vao vi');
  W.cur.end(st, W.def, W.K);
}
{ // 7b. Bi xe chot chan bat (roi tuyen + gan xe) => chay lai tu chot dau chang + cooldown
  const W = makeWorld();
  const spot = mod.SPOTS.quatien(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_chase', spot);
  setRide(W, true);
  for (let i = 0; i < 3; i++) {
    driveTo(W, M50_CPS[i][0], M50_CPS[i][1], 12);
    W.cur.tick(0.1, st, W.def, W.K);
  }
  ok(st.i === 3 && st.leg === 0, 'vot 3 chot dau (van o chang 0)');
  // Lai ngang den gan xe chot (444,-370): ~11m < catchR 20, offD ~54m > offR 25
  driveTo(W, 452, -362, 12);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.i === 0 && st.legT === 150 && W.result === null,
    'bi chot chan bat => chay lai tu chot 0 (dau chang), gio chang 150');
  ok(W.beacons.length === 1 && W.beacons[0].x === M50_CPS[0][0] && W.beacons[0].z === M50_CPS[0][1],
    'beacon tro ve chot 0');
  ok(hasToast(W, 'Đâm vào xe chặn đường') && hasToast(W, 'Chạy lại từ "Rẽ ra khỏi Tạ Hiện"'),
    'toast bi bat + goi y chay lai tu chot');
  const legT0 = st.legT;
  ticks(W, 10); // 1s trong coolT (5s) => khong bi bat lien tuc
  ok(W.result === null && st.i === 0 && Math.abs(st.legT - (legT0 - 1)) < 1e-9,
    'trong coolT => khong bi bat lien tuc (nguoi dung co duong quay lai)');
  W.cur.end(st, W.def, W.K);
}
{ // 7c. Het gio chang => chay lai tu chot dau chang
  const W = makeWorld();
  const spot = mod.SPOTS.quatien(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_chase', spot);
  setRide(W, true);
  driveTo(W, M50_CPS[0][0], M50_CPS[0][1], 12);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.i === 1, 'chot 0 xong => i=1');
  st.legT = 0.05; // ep het gio chang
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.i === 0 && st.legT === 150 && W.result === null && hasToast(W, 'bị chặn lại rồi'),
    'het gio chang => chay lai tu chot 0 + toast, KHONG thua luon');
  W.cur.end(st, W.def, W.K);
}
{ // 7d. Vot qua cau (pha gio tay) => LOSE — "ruot duoi khong the thoat"
  const W = makeWorld();
  const spot = mod.SPOTS.quatien(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_chase', spot);
  setRide(W, true);
  for (let i = 0; i < 10; i++) {
    driveTo(W, M50_CPS[i][0], M50_CPS[i][1], 12);
    W.cur.tick(0.1, st, W.def, W.K);
  }
  ok(st.phase === 'raise', 'den pha gio tay');
  driveTo(W, 1350, -160, 12); // VUOT CAU: 1350 > deckX1+20 = 1325
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === 'lose' && hasToast(W, 'Chạy quá cầu mất rồi'),
    'vot qua cau => LOSE + toast CSGT buong (khong the thoat)');
  W.cur.end(st, W.def, W.K);
}
{ // 7e. Headless after() => win voi caption dau + guard posted chong double-succeed
  const W = makeWorld();
  const spot = mod.SPOTS.quatien(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_chase', spot);
  setRide(W, true);
  for (let i = 0; i < 10; i++) {
    driveTo(W, M50_CPS[i][0], M50_CPS[i][1], 12);
    W.cur.tick(0.1, st, W.def, W.K);
  }
  driveTo(W, 1150, -160, 0);
  ticks(W, 26);
  ok(st.won === true && W.talks.length === 1 && W.talks[0].o.choices.length === 3,
    'gio tay du 2.5s => mo choi chon caption');
  W.talks[0].o.after(); // headless (test ban do that): after => caption dau trong thu tu xao tron
  ok(W.result === 'win' && W.succeedOpts.captions.length === 1 &&
    W.succeedOpts.captions[0].text === W.talks[0].o.choices[0].vi,
    'after() => WIN voi caption dau tien cua danh sach (khong doi thu tu)');
  const before = W.succeedOpts.captions[0].text;
  W.talks[0].o.onPick(W.talks[0].o.choices[1]); // goi lai sau khi da post
  ok(W.succeedOpts.captions[0].text === before, 'goi lai onPick sau khi da post => guard posted (khong doi caption)');
  W.cur.end(st, W.def, W.K);
}
{ // 7f. Nhay chot => khong tinh; chet giua chuyen => tick dung ngay
  const W = makeWorld();
  const spot = mod.SPOTS.quatien(W.city, W.LAYOUT);
  const st = begin(W, 'ch10_chase', spot);
  setRide(W, true);
  driveTo(W, M50_CPS[1][0], M50_CPS[1][1], 12); // nhay chot 0, toi thang chot 1
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.i === 0 && W.result === null, 'nhay chot => khong tinh tien trinh (bat buoc theo thu tu)');
  W.player.state.dead = true;
  const t0 = st.time;
  ticks(W, 10);
  ok(W.result === null && st.time === t0, 'chết => tick dung ngay (khong tru gio, khong pha luat)');
  W.cur.end(st, W.def, W.K);
}

// ==================================================================
section('8. tai nguyen chung: shared geometry khong bi dispose');
{
  const badG = ALL_GEO.filter((g) => g.disposed > 0);
  const badM = ALL_MAT.filter((m) => m.disposed > 0);
  ok(badG.length === 0, 'khong geometry nao bi dispose (' + ALL_GEO.length + ' geometry, 0 dispose)');
  ok(badM.length === 0, 'khong material nao bi dispose (' + ALL_MAT.length + ' material, 0 dispose)');
}

// ------------------------------------------------------------------ summary
console.log('\n========================================');
console.log('PASS: ' + pass + '   FAIL: ' + fail);
if (fail > 0) { console.log('KET QUA: FAIL'); process.exit(1); }
console.log('KET QUA: ALL PASS');
process.exit(0);