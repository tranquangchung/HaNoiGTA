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
  ok(C.quote === 'Đọc xong đề, em mới biết khả năng con người là có giới hạn.', 'quote dung');
  // WANT phong truong: moi lan them nhiem vu 47-50 thi them 1 phan tu vao 3 mang nay
  const wantIds = ['ch10m46'];
  const wantTitles = ['Gom đội'];
  const wantTypes = ['ch10_team'];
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
  ok(j46 === 'Béo đòi ăn trước. Còi đòi ngồi sau Béo. Lan đòi hợp đồng. Tùng đòi đặt tên phi vụ: "Tuyệt đối điện ảnh".', 'joke 46 verbatim');
  const c46 = C.missions.find((m) => m.num === 46).captions;
  ok(c46[0].text === 'Anh em tụ họp, chuẩn bị làm việc lớn 💼 (không được nói)' &&
    c46[0].comments[0].user === '@daica_hangbac' && c46[0].comments[0].text === 'đã bảo xóa bài đi', 'caption 46-1 verbatim');
  ok(c46[1].text === 'Đội hình trong mơ: 1 tay đua, 1 bà chủ shop, 2 đứa ăn hại.' &&
    c46[1].comments[0].user === '@beo_tahien' && c46[1].comments[0].text === 'ai ăn hại', 'caption 46-2 verbatim');
  ok(c46[2].text === "Phi vụ 'Tuyệt đối điện ảnh' chính thức bắt đầu 🎬" &&
    c46[2].comments[0].user === '@tung_bocdau' && c46[2].comments[0].text === 'tên do tao đặt nhé', 'caption 46-3 verbatim');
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
  ok(st.asking && W.talks.length === 1 && hasToast(W, 'suy nghĩ đã'), 'chon sai => Beo tu choi, mo lai loi moi');
  const okIdx = st.optsNow.findIndex((o) => o.ok);
  closeTalk(W, okIdx);
  ok(!st.asking && W.talks.length === 0 && st.joined.beo === true && W.result === null, 'chon dung => Beo vao hoi (1/4)');
  ok(hasToast(W, '(1/4) Béo chấm hết chén trà') && hasToast(W, 'nói là hiểu nhau mà'), 'toast reply + toast vao hoi 1/4');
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
  ok(hasToast(W, 'cứu được tình bạn') && hasToast(W, 'Lan chưa ký'), 'toast gay giua + huong dan ra xa quay lai');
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
  ok(hasToast(W, '(4/4) Lan gập hợp đồng'), 'toast vao hoi thu 4 cua Lan');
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
  ok(W.toasts.every((t) => !t.vi.includes('Lan chưa ký')), 'khong co toast Lan gay giua (da cuu Lan o chuong 9)');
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

// ==================================================================
section('6. tai nguyen chung: shared geometry khong bi dispose');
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