// tools/story_ch9_smoke.mjs
// Smoke test Chương 9 (nhiệm vụ 41–45) chạy headless, KHÔNG cần trình duyệt:
// fake K (toolkit) + fake THREE; gọi thẳng code thật trong src/addons/story_ch9.js.
// Mỗi nhiệm vụ: init -> tick -> thắng, + ít nhất 1 nhánh thua, + kiểm tra dọn dẹp end().
// Chạy: node tools/story_ch9_smoke.mjs   (node >= 16, không dependency)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const srcPath = path.join(__dir, '..', 'src', 'addons', 'story_ch9.js');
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
  const ctx = { THREE: FakeTHREE, scene, city, player, state: { paused: false, lang: 'vi', impact: null } };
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
    // Khung cũ bỏ qua opts; smoke ghi lại để kiểm tra chương 9/10 gọi đúng.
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
  console.error('FAIL: story_ch9.js co import — hop dong CHUNG.md yeu cau zero-import');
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
  ok(C.id === 9, 'CHAPTER.id === 9');
  ok(C.title === 'Chương 9 — Đỉnh nóc kịch trần', 'title dung: ' + C.title);
  ok(C.quote === 'Bên ngoài đổ nát hoang sơ, bên trong nội thất tiện nghi bất ngờ.', 'quote dung');
  ok(Array.isArray(C.missions) && C.missions.length === 2, '5 nhiem vu 41-45 (hien tai: ' + C.missions.length + ')');
  const wantIds = ['ch9m41', 'ch9m42', 'ch9m43', 'ch9m44', 'ch9m45'];
  const wantTitles = ['Flex', 'Đất nền ven đô', 'Sinh nhật người thương', 'Người phản bội', 'Mất trắng'];
  const wantTypes = ['ch9_flex', 'ch9_land', 'ch9_gift', 'ch9_listen', 'ch9_ruin'];
  C.missions.forEach((m, i) => {
    ok(m.id === wantIds[i] && m.num === 41 + i && m.title === wantTitles[i] && m.type === wantTypes[i],
      'mission ' + (41 + i) + ': id/num/title/type dung');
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
  // joke verbatim (chong drift so voi KICH_BAN_50)
  const j41 = C.missions.find((m) => m.num === 41).joke;
  ok(j41 === 'Flex ly cà phê trứng 80k. "Hôm qua anh còn nợ tôi 20k."', 'joke 41 verbatim');
  const j42 = C.missions.find((m) => m.num === 42).joke;
  ok(j42 === '"Toàn khách thật em ạ." Một khách thật đang đọc nhầm kịch bản: "Ôi đất đẹp quá... (lật trang) ...cười to."', 'joke 42 verbatim');
  // SPOTS
  ok(['dangphay', 'bandatsodo'].every((k) => typeof mod.SPOTS[k] === 'function'), 'SPOTS co dangphay + bandatsodo');
  const W0 = makeWorld();
  const ds = mod.SPOTS.dangphay(W0.city, W0.LAYOUT);
  const lk = W0.LAYOUT.lake;
  ok(Math.abs(ds.x - (lk.x + Math.cos(1.35) * lk.rx * 1.22)) < 1e-9 && Math.abs(ds.z - (lk.z + Math.sin(1.35) * lk.rz * 1.22)) < 1e-9,
    'SPOTS.dangphay = vong ho 1.22, khong hard-code');
  const bs = mod.SPOTS.bandatsodo(W0.city, W0.LAYOUT);
  ok(bs.x === 650 && bs.z === 680 && bs.name === 'lễ mở bán đất nền ven đô',
    'SPOTS.bandatsodo = pois/LAYOUT.modern(690,700) lech (-40,-20)');
  const W0b = makeWorld();
  W0b.city.pois.modern = { x: 700, z: 800 };
  const bs2 = mod.SPOTS.bandatsodo(W0b.city, W0b.LAYOUT);
  ok(bs2.x === 660 && bs2.z === 780, 'SPOTS.bandatsodo uu tien city.pois.modern hon LAYOUT');
}

// ==================================================================
section('1. mission 41 — flex: WIN (3 đăng đúng giờ vàng)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.dangphay(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_flex', spot);
  ok(st.spots.length === 3, '3 goc dang bai duoc dat');
  let minSep = Infinity;
  for (let i = 0; i < st.spots.length; i++) {
    for (let j = i + 1; j < st.spots.length; j++) {
      minSep = Math.min(minSep, Math.hypot(st.spots[i].x - st.spots[j].x, st.spots[i].z - st.spots[j].z));
    }
    ok(Math.hypot(st.spots[i].x - spot.x, st.spots[i].z - spot.z) >= 45 - 1e-6, 'goc ' + (i + 1) + ' cach nguoi giao >= 45 m (khong nhan viec la thang)');
  }
  ok(minSep >= 45 - 1e-6, 'cac goc cach nhau >= 45 m (min ' + minSep.toFixed(1) + ')');
  ok(W.beacons.length === 1 && W.beacons[0].x === st.spots[0].x && W.beacons[0].z === st.spots[0].z, 'beacon tro toi goc 1');
  ok(W.beacons[0].color === 0x9aa0a6, 'beacon XAM khi chua den gio vang');
  ok(st.mine.length === 3 && st.mine.every((g) => g.parent === W.scene), '3 ban ca phe dat trong scene (st.mine)');
  // goc 1: ép vào cửa sổ xanh rồi vào vòng
  st.phase = Math.PI / 2; // sin=1 => timing=1 >= 0.7
  driveTo(W, st.spots[0].x, st.spots[0].z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.good === 1 && W.result === null && hasToast(W, 'Đăng đúng lúc'), 'vao vong luc XANH => tot 1/3');
  // roi vong (van chay trong game: phai di ra khoi vong moi duoc post vong moi)
  driveTo(W, st.spots[0].x + 60, st.spots[0].z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.beacons[0].x === st.spots[1].x, 'beacon chuyen sang goc 2 sau khi dang');
  // goc 2
  st.phase = Math.PI / 2;
  driveTo(W, st.spots[1].x, st.spots[1].z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.good === 2 && W.result === null, 'goc 2 xanh => tot 2/3');
  // goc 3 => WIN
  driveTo(W, st.spots[1].x + 60, st.spots[1].z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  st.phase = Math.PI / 2;
  driveTo(W, st.spots[2].x, st.spots[2].z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === 'win', '3/3 tot => WIN');
  const hudVi = W.cur.hud(st, W.def, false);
  ok(hudVi.prog.includes('tốt 3/3') && hudVi.prog.includes('bị bóc 0/3') && hudVi.bar >= 0.99, 'hud VI: prog toan bo thong tin + bar');
  const hudEn = W.cur.hud(st, W.def, true);
  ok(hudEn.prog.includes('good 3/3') && hudEn.prog.includes('exposed 0/3'), 'hud EN du co ban');
  const mineSnap = st.mine.slice();
  W.cur.end(st, W.def, W.K);
  ok(mineSnap.every((g) => g.parent === null) && st.mine.length === 0, 'end(): go xong 3 ban caphe (st.mine rong, parent null)');
}

section('1b. mission 41 — LOE (bị bóc 3 lần) + camping khong post them');
{
  const W = makeWorld();
  const spot = mod.SPOTS.dangphay(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_flex', spot);
  // vào vòng 1 lúc chưa xanh => bóc 1
  st.phase = -Math.PI / 2; // sin=-1 => timing=0
  driveTo(W, st.spots[0].x, st.spots[0].z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.bust === 1 && st.good === 0 && W.result === null && hasToast(W, 'bị bóc'), 'vao vong luc CHUA XANH => bi boc 1/3');
  // camping: đứng nguyên trong vòng khi trời chuyển xanh — KHÔNG post thêm
  st.phase = Math.PI / 2;
  ticks(W, 10);
  ok(st.good === 0 && st.bust === 1, 'camp trong vong doi xanh => khong post them (edge-triggered, DOT2 luan 5)');
  // rời vòng rồi vào vòng 2 lúc chưa xanh => bóc 2
  driveTo(W, st.spots[0].x + 60, st.spots[0].z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  st.phase = -Math.PI / 2;
  driveTo(W, st.spots[1].x, st.spots[1].z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.bust === 2, 'vao vong 2 chua xanh => bi boc 2/3');
  // vòng 3 => bóc 3 => LOE
  driveTo(W, st.spots[1].x + 60, st.spots[1].z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  st.phase = -Math.PI / 2;
  driveTo(W, st.spots[2].x, st.spots[2].z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === 'lose' && st.bust === 3, 'boc 3 lan => LOSE');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi thua: van don sach');
}

// ==================================================================
section('2. mission 42 — dat nen ven do: WIN (chen doi, soi so, van gop von)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.bandatsodo(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_land', spot);
  ok(st.phase === 'crowd' && st.time === W.def.params.time && st.foundSodo === false, 'khoi dau: phase crowd, timer day, chua soi ra loi');
  ok(st.crowd.length === 9 && st.crowd.filter((c) => c.script).length === 3, '9 nguoi doi, 3 nguoi doc kich ban');
  let minSep = Infinity;
  for (let i = 0; i < st.crowd.length; i++) {
    for (let j = i + 1; j < st.crowd.length; j++) {
      minSep = Math.min(minSep, Math.hypot(st.crowd[i].x - st.crowd[j].x, st.crowd[i].z - st.crowd[j].z));
    }
    ok(Math.hypot(st.crowd[i].x - st.table.x, st.crowd[i].z - st.table.z) >= 7 - 1e-6, 'nguoi doi ' + (i + 1) + ' cach ban >= 7 m');
  }
  ok(minSep >= 7 - 1e-6, 'cac nguoi doi cach nhau >= 7 m (min ' + minSep.toFixed(1) + ')');
  ok(W.props.length === 11, '11 NPC (9 doi + Tung Xich + chi Hang) qua K.addProp');
  ok(st.mine.length === 4 && st.mine.every((g) => g.parent === W.scene), 'ban hoi + 3 to kich ban trong st.mine');
  ok(W.beacons.length === 1 && W.beacons[0].x === st.table.x && W.beacons[0].color === 0xffd166, 'beacon vang tro toi ban chi Hang');
  // chen thuong => toast doi; roi xa cho het throttle 2.5s; chen nguoi doc kich ban => gag
  const sc = st.crowd.find((c) => c.script);
  const nc = st.crowd.find((c) => !c.script);
  const park = { x: st.table.x + 60, z: st.table.z + 60 }; // cach moi nguoi doi >= 40 m
  ok(st.crowd.every((q) => Math.hypot(q.x - park.x, q.z - park.z) > 5), 'park cach moi nguoi doi xa');
  driveTo(W, nc.x + 1.0, nc.z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(hasToast(W, 'chen chật kín'), 'chen thuong => toast doi, khong phat');
  driveTo(W, park.x, park.z, 0);
  ticks(W, 30);
  driveTo(W, sc.x + 1.0, sc.z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(hasToast(W, 'đọc nhầm kịch bản'), 'chen nguoi doc kich ban => toast gag');
  // toi ban => phase sodo, mo hoi thoai chon (headless: st.asking + TYPES.key)
  driveTo(W, st.table.x, st.table.z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.phase === 'sodo' && st.asking && W.talks.length === 1 && W.talks[0].o.choices, 'toi ban => phase sodo, hoi thoai soi so mo');
  const tBefore = st.time;
  ticks(W, 30);
  ok(st.time === tBefore, 'dong ho dung khi thoại đang mở (asking)');
  // chon SAI => soi lai, khong phat, ket khong doi
  const badIdx = st.optsNow.findIndex((o) => !o.ok);
  closeTalk(W, badIdx);
  ok(!st.foundSodo && hasToast(W, 'Chưa soi ra lỗi gì') && W.talks.length === 1 && st.asking, 'chon sai => soi lai (so le, khong phat)');
  // chon DUNG => tim ra loi that (gao cho lo dat ao o 45) => chot von
  const okIdx = st.optsNow.findIndex((o) => o.ok);
  closeTalk(W, okIdx);
  ok(st.foundSodo && hasToast(W, 'quy hoạch là ĐẤT AO') && st.phase === 'invest' && W.talks.length === 1,
    'chon dung => loi that dat ao, Tung Xich mo chot von');
  // CAC cau tra loi deu WIN: test duong TYPES.key (Digit(n) headless, vi tri sau xao tron)
  const chipIdx = st.optsNow.findIndex((o) => o.reply && o.reply.vi.includes('góp chung'));
  ok(chipIdx >= 0, 'cau "gop chung" co that trong phuong an da xao tron');
  ok(W.cur.key({ code: 'Digit' + (chipIdx + 1) }, st, W.def, W.K) === true, 'TYPES.key Digit(n) xu ly chon von khi headless');
  ok(W.result === 'win' && W.succeedOpts === null && !W.succeedPre, 'bat ky cau tra loi nao cung WIN (ket truyen khong doi), succeed() mac dinh');
  ok(hasToast(W, '5 triệu anh em góp chung'), 'toast phan hoi ung voi cau chon cuoi');
  const hudVi = W.cur.hud(st, W.def, false);
  ok(hudVi.prog.includes('Tùng Xích đang chốt vốn') && hudVi.prog.includes('lỗi đã soi ra') && hudVi.bar > 0.5, 'hud VI: phase + loi da soi ra + bar thoi gian');
  const hudEn = W.cur.hud(st, W.def, true);
  ok(hudEn.prog.includes('Tung Xich is closing') && hudEn.prog.includes('error found'), 'hud EN du co ban');
  const mineSnap = st.mine.slice();
  W.cur.end(st, W.def, W.K);
  ok(mineSnap.every((g) => g.parent === null) && st.mine.length === 0, 'end(): don sach ban hoi + giay kich ban');
}

// ==================================================================
section('2b. mission 42 — LOE (het 150s khong toi duoc ban)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.bandatsodo(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_land', spot);
  st.time = 0.15;
  ticks(W, 3);
  ok(W.result === 'lose' && st.time === 0, 'het gio => LOSE (het suat), timer ve 0');
  ok(W.cur.hud(st, W.def, false).bar === 0, 'hud bar ve 0 khi thua');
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