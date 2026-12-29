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
  rotateX() { return this; } rotateY() { return this; } rotateZ() { return this; } translate() { return this; } scale() { return this; }
  dispose() { this.disposed++; }
}
class Mat {
  constructor(p) { Object.assign(this, p || {}); this.disposed = 0; ALL_MAT.push(this); }
  dispose() { this.disposed++; }
}
// a canvas that swallows every drawing call (signs are painted with it)
const ctx2d = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ width: 10, addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.document = globalThis.document || { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
const FakeTHREE = {
  Group, Mesh,
  BoxGeometry: Geo, CylinderGeometry: Geo, SphereGeometry: Geo, CircleGeometry: Geo,
  MeshLambertMaterial: Mat, MeshBasicMaterial: Mat,
  DoubleSide: 2, FrontSide: 0, SRGBColorSpace: 'srgb',
  MeshStandardMaterial: Mat, PlaneGeometry: Geo, ConeGeometry: Geo, ExtrudeGeometry: Geo, ShapeGeometry: Geo,
  CanvasTexture: Mat, Object3D: class extends Obj { updateMatrix() {} },
  Shape: class { moveTo() {} lineTo() {} closePath() {} quadraticCurveTo() {} },
  InstancedMesh: class extends Mesh { constructor(g, m, n) { super(g, m); this.count = n; this.instanceMatrix = {}; } setMatrixAt() {} dispose() {} },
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
    // Khung that: fail(lines) => openTalk(lines || def.fail) — fake noi lai dung semantics do
    fail: (lines) => { W.result = 'lose'; W.failLines = lines || (W.def && W.def.fail) || null; W.active = false; },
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
  for (const o of st.own || []) o.own = true;      // the mission's own shapes: end() must free them, shared ones never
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
  ok(C.quote === 'Nhìn ngoài là cái ao, nhìn kỹ thì... đúng là cái ao thật.', 'quote dung');
  ok(Array.isArray(C.missions) && C.missions.length === 5, '5 nhiem vu 41-45 (hien tai: ' + C.missions.length + ')');
  const wantIds = ['ch9m41', 'ch9m42', 'ch9m43', 'ch9m44', 'ch9m45'];
  const wantTitles = ['Đại gia một ngày', 'Đất nền ven đô', 'Sinh nhật người thương', 'Người phản bội', 'Mất trắng'];
  const wantTypes = ['ch9_car', 'ch9_land', 'ch9_gift', 'ch9_listen', 'ch9_ruin'];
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
  ok(j41 === 'Khoe ô tô mới. Bình luận đầu tiên: "Hôm qua còn nợ tao 20k."', 'joke 41 verbatim');
  const j42 = C.missions.find((m) => m.num === 42).joke;
  ok(j42 === '"Toàn khách thật em ạ." Một khách thật cầm tờ giấy đọc to: "Ôi đất đẹp quá, mở ngoặc, cười to, đóng ngoặc."', 'joke 42 verbatim');
  const j43 = C.missions.find((m) => m.num === 43).joke;
  ok(j43 === 'Mua túi "fake 1". Cô ấy lật đáy túi lên đọc: "Lui Vuiton à anh?"', 'joke 43 verbatim');
  const c43 = C.missions.find((m) => m.num === 43).captions;
  // code165: bỏ "(dỗi lần 1/3)" hardcode — số dỗi thật tích luỹ, hiện ở toast riêng (S9:586)
  ok(c43[0].comments[0].text === 'Lui Vuiton 🙂', 'caption 43 comment khong con so "doi lan 1/3" hardcode');
  const j44 = C.missions.find((m) => m.num === 44).joke;
  ok(j44 === 'Đất thì ảo. Nút chặn thì bấm thật.', 'joke 44 verbatim');
  const c44 = C.missions.find((m) => m.num === 44).captions;
  ok(c44[0].comments[0].user === '@quangxich_official' && c44[0].comments[0].text === '(đã chặn bạn)',
    'caption 44 giu nguyen "(da chan ban)" cua quangxich');
  const j45 = C.missions.find((m) => m.num === 45).joke;
  ok(j45 === 'Cứu được một, mất hai, còn lại cái nịt. Mà cái nịt cũng đang nằm ngoài tiệm cầm đồ.', 'joke 45 verbatim');
  const c45 = C.missions.find((m) => m.num === 45).captions;
  ok(c45[0].comments[0].user === '@hang_sodo' && c45[0].comments[0].text === '(tài khoản không còn tồn tại)',
    'caption 45 giu nguyen "(tai khoan khong con ton tai)" cua hang_sodo');
  // SPOTS
  ok(['dangphay', 'bandatsodo', 'chuabinh', 'nghelo', 'lodat'].every((k) => typeof mod.SPOTS[k] === 'function'), 'SPOTS co dangphay + bandatsodo + chuabinh + nghelo + lodat');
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
  const cs = mod.SPOTS.chuabinh(W0.city, W0.LAYOUT);
  ok(cs.x === 699 && cs.z === -369 && cs.name === 'khu quà sinh nhật',
    'SPOTS.chuabinh = pois.oqCenter(599,-339) lech (100,-30)');
  const W0c = makeWorld();
  W0c.city.pois.oqCenter = { x: 600, z: -340 };
  const cs2 = mod.SPOTS.chuabinh(W0c.city, W0c.LAYOUT);
  ok(cs2.x === 700 && cs2.z === -370, 'SPOTS.chuabinh uu tien city.pois.oqCenter');
  const ns = mod.SPOTS.nghelo(W0.city, W0.LAYOUT);
  ok(ns.x === 519 && ns.z === -279 && ns.name === 'quán hẻm',
    'SPOTS.nghelo = pois.oqCenter(599,-339) lech (-80,+60)');
  const W0d = makeWorld();
  W0d.city.pois.oqCenter = { x: 590, z: -330 };
  const ns2 = mod.SPOTS.nghelo(W0d.city, W0d.LAYOUT);
  ok(ns2.x === 510 && ns2.z === -270, 'SPOTS.nghelo uu tien city.pois.oqCenter');
  const ls = mod.SPOTS.lodat(W0.city, W0.LAYOUT);
  ok(ls.x === 780 && ls.z === 460 && ls.name === 'lô đất ven đô',
    'SPOTS.lodat = pois/LAYOUT.modern(690,700) lech (90,-240)');
  const W0e = makeWorld();
  W0e.city.pois.modern = { x: 700, z: 800 };
  const ls2 = mod.SPOTS.lodat(W0e.city, W0e.LAYOUT);
  ok(ls2.x === 790 && ls2.z === 560, 'SPOTS.lodat uu tien city.pois.modern hon LAYOUT');
}

// ==================================================================
section('1. mission 41 — đại gia một ngày: WIN (đón 3 + trả 3 + trả xe)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.dangphay(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_car', spot);
  const P = W.def.params;
  ok(st.pts.length === 6 && st.paxL.length === 3, '6 diem tren vong ho, 3 hanh khach (stub khi khong co K.pax)');
  ok(st.veh === null && st.decal === null && st.glb === null, 'headless: khong tao xe GLB/decal (K.pax, vehicleTypes khong co => sach)');
  let minSep = Infinity;
  for (let i = 0; i < st.pts.length; i++) {
    for (let j = i + 1; j < st.pts.length; j++) {
      minSep = Math.min(minSep, Math.hypot(st.pts[i].x - st.pts[j].x, st.pts[i].z - st.pts[j].z));
    }
    ok(Math.hypot(st.pts[i].x - spot.x, st.pts[i].z - spot.z) >= 45 - 1e-6, 'diem ' + (i + 1) + ' cach nguoi giao >= 45 m');
  }
  ok(minSep >= 45 - 1e-6, 'cac diem cach nhau >= 45 m (min ' + minSep.toFixed(1) + ')');
  ok(W.beacons.length === 1 && W.beacons[0].x === st.pts[0].x && W.beacons[0].z === st.pts[0].z && W.beacons[0].color === 0x9aa0a6,
    'beacon XAM tro toi diem don 1');
  ok(W.props.length === 1 && W.props[0].parent === W.scene, 'Beo dung canh xe (K.addProp)');
  ok(hasToast(W, 'bấm E để lên'), 'toast huong dan len xe');
  ok(W.def.objective.vi === 'Lái ô tô đón rồi trả 3 người trong 9 phút. Va mạnh 4 lần là móp xe, thua.', 'objective vi verbatim');
  ok(W.def.intro.length === 5 && W.def.intro[0].vi === 'Minh! Tao thuê cho mày con ô tô một ngày. Cả phố sẽ tưởng mày giàu.', 'intro 5 dong, dong 1 verbatim');
  ok(P.pax[0].pick === 'Ô tô mới à? Sao thơm mùi xe khách thế con?' &&
     P.pax[0].drop === 'Bà thấy tờ giấy thuê xe dưới ghế rồi. Bà không nói đâu.', 'Ba Tu vi verbatim');
  ok(P.pax[1].pick === 'Xe đẹp đấy. Cho anh đi nhờ về phường, tiện thể xem giấy tờ xe luôn.' &&
     P.pax[1].drop === 'Giấy tờ ghi tên cửa hàng cho thuê. Anh em mình biết thế thôi nhé.', 'anh Phong vi verbatim');
  ok(P.pax[2].pick === 'Anh Minh mua xe thật à? Sao sau xe dán chữ XE CHO THUÊ?' &&
     P.pax[2].drop === 'Đi xe máy với anh vẫn vui hơn. Đỡ phải giả vờ.', 'Lan vi verbatim');
  ok(P.time === 540 && P.crashMax === 4, 'params: 540s, 4 lan va cham');
  // 3 vòng đón -> trả
  for (let k = 0; k < 3; k++) {
    driveTo(W, st.pts[k * 2].x, st.pts[k * 2].z, 0);
    W.cur.tick(0.1, st, W.def, W.K);
    ok(st.i === k * 2 + 1 && st.paxL[k].st === 'seat', 'don nguoi ' + (k + 1) + ': board => seat');
    const t1 = W.talks[W.talks.length - 1];
    ok(t1 && t1.lines[0].sp === P.pax[k].name && t1.lines[0].vi === P.pax[k].pick, 'thoai ' + (k + 1) + ': pick verbatim');
    closeTalk(W);
    driveTo(W, st.pts[k * 2 + 1].x, st.pts[k * 2 + 1].z, 0);
    W.cur.tick(0.1, st, W.def, W.K);
    ok(st.i === k * 2 + 2 && st.paxL[k].st === 'idle', 'tra nguoi ' + (k + 1) + ': alight => idle');
    const t2 = W.talks[W.talks.length - 1];
    ok(t2 && t2.lines[0].vi === P.pax[k].drop, 'thoai ' + (k + 1) + ': drop verbatim');
    closeTalk(W);
  }
  ok(W.result === null && st.i === 6, 'da tra 3 nguoi nhung chua tra xe => chua WIN');
  W.cur.tick(0.1, st, W.def, W.K); // beacon cap nhat theo chang moi o dau tick
  ok(W.beacons[0].x === st.home.x && W.beacons[0].z === st.home.z && W.beacons[0].color === 0xffd166, 'beacon VND tro ve cho Beo');
  driveTo(W, st.home.x, st.home.z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === 'win', 'tra xe => WIN');
  const hudVi = W.cur.hud(st, W.def, false);
  ok(hudVi.prog.includes('trả xe lại chỗ Béo') && hudVi.prog.includes('va chạm 0/4') && hudVi.bar >= 0.99, 'hud VI: phase + va cham + dong ho + bar');
  const hudEn = W.cur.hud(st, W.def, true);
  ok(hudEn.prog.includes('return the car to Beo') && hudEn.prog.includes('hits 0/4'), 'hud EN du co ban');
  W.cur.end(st, W.def, W.K);
  ok(st.done === true && st.mine.length === 0 && st.veh === null, 'end(): done, don sach');
}

section('1b. mission 41 — LOE: 4 lan va cham + het gio + khach roi khoi xe (khong ket)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.dangphay(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_car', spot);
  st.t = 1; st.onHit(10);
  st.t = 2.5; st.onHit(10);
  st.t = 4; st.onHit(10);
  ok(st.crash === 3 && W.result === null, '3 lan xước van chua thua');
  st.t = 5.5; st.onHit(10);
  ok(st.crash === 4 && W.result === 'lose' && W.failLines === W.def.fail, 'lan xước 4 => LOSE (dong fail trong def)');
  // cooldown: onHit within 1.2s is not counted
  const W2 = makeWorld();
  const st2 = begin(W2, 'ch9_car', spot);
  st2.t = 1; st2.onHit(10);
  st2.t = 1.5; st2.onHit(10);
  ok(st2.crash === 1, 'cooldown 1.2s: onHit lien ke khong tinh');
  // het gio => LOE voi dong timeoutFail
  const W3 = makeWorld();
  const st3 = begin(W3, 'ch9_car', spot);
  st3.time = 0.05;
  ticks(W3, 2);
  ok(W3.result === 'lose' && W3.failLines === W3.def.timeoutFail && st3.time === 0, 'het 7 phut => LOSE (timeoutFail)');
  // khach roi khoi xe trong chuan tra => tai bi don (khong ket)
  const W4 = makeWorld();
  const st4 = begin(W4, 'ch9_car', spot);
  driveTo(W4, st4.pts[0].x, st4.pts[0].z, 0);
  W4.cur.tick(0.1, st4, W4.def, W4.K);
  closeTalk(W4);
  st4.paxL[0].st = 'idle'; // gia lap: khach bi tu dong cho xuong (bi bat/chet)
  driveTo(W4, st4.pts[1].x, st4.pts[1].z, 0);
  W4.cur.tick(0.1, st4, W4.def, W4.K);
  ok(st4.i === 0 && W4.result === null, 'khach roi xe => st.i-- tai bi don lai');
  W4.cur.end(st4, W4.def, W4.K);
  ok(st4.done === true, 'end() sau khi thua: van don sach');
}

// ==================================================================
section('2. mission 42 — dat nen ven do: soi so that, khong dong ho, tren xe khong chen duoc');
{
  const W = makeWorld();
  const spot = mod.SPOTS.bandatsodo(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_land', spot);
  ok(st.phase === 'crowd' && st.found === 0 && st.page === 0 && !st.foundSodo && st.time === undefined,
    'khoi dau: phase crowd, 0/2 loi, trang 1, khong dong ho');
  ok(st.crowd.length === 12 && st.crowd.filter((c) => c.script).length === 3, '12 nguoi doi, 3 nguoi doc kich ban');
  const P = W.def.params;
  ok(P.sep === 5 && P.sodoNeed === 2 && P.sodoPages.length === 3 && P.time === undefined && P.sodoPenalty === undefined,
    'params: sep 5, sodoNeed 2, 3 trang so, bo het timer/penalty');
  ok(st.pageData.length === 3 && st.pageData.every((p) => p.lines.length >= 3 && p.ask &&
    p.opts.length === 3 && p.opts.filter((o) => o.ok).length === 1),
    'moi trang: cac dong so + 3 phuong an chi ra dong vo ly, dung 1');
  let minSep = Infinity;
  for (let i = 0; i < st.crowd.length; i++) {
    for (let j = i + 1; j < st.crowd.length; j++) {
      minSep = Math.min(minSep, Math.hypot(st.crowd[i].x - st.crowd[j].x, st.crowd[i].z - st.crowd[j].z));
    }
    ok(Math.hypot(st.crowd[i].x - st.table.x, st.crowd[i].z - st.table.z) >= P.sep - 1e-6, 'nguoi doi ' + (i + 1) + ' cach ban >= sep (5 m)');
  }
  ok(minSep >= P.sep - 1e-6, 'cac nguoi doi cach nhau >= sep 5 m (min ' + minSep.toFixed(1) + ')');
  ok(W.props.length === 14, '14 NPC (12 doi + Quang Xich + chi Hang) qua K.addProp');
  ok(st.mine.length === 4 && st.mine.every((g) => g.parent === W.scene), 'ban hoi + 3 to kich ban trong st.mine');
  ok(W.beacons.length === 1 && W.beacons[0].x === st.table.x && W.beacons[0].color === 0xffd166, 'beacon vang tro toi ban chi Hang');
  // chen thuong => chi toast gag, KHONG tru gi; roi xa cho het throttle 2.5s; chen nguoi doc kich ban => gag
  const sc = st.crowd.find((c) => c.script);
  const nc = st.crowd.find((c) => !c.script);
  const park = { x: st.table.x + 60, z: st.table.z + 60 }; // cach moi nguoi doi xa
  ok(st.crowd.every((q) => Math.hypot(q.x - park.x, q.z - park.z) > 5), 'park cach moi nguoi doi xa');
  driveTo(W, nc.x + 1.0, nc.z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(hasToast(W, 'chen mãi mới qua') && st.time === undefined, 'chen thuong => chi toast gag, khong co phat gi');
  driveTo(W, park.x, park.z, 0);
  ticks(W, 30);
  driveTo(W, sc.x + 1.0, sc.z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(hasToast(W, 'cầm giấy đọc') && st.time === undefined, 'chen nguoi doc kich ban => toast gag, van khong tru gi');
  // NGoi tren xe toi ban => KHONG chen duoc: phase van crowd, co toast goi xuong xe
  driveTo(W, st.table.x, st.table.z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.phase === 'crowd' && !st.asking && hasToast(W, 'rồi đi bộ vào'), 'tren xe toi ban => khong vao duoc ban, toast bao xuong xe');
  ticks(W, 50); // 5s > throttle 4s
  driveTo(W, st.table.x, st.table.z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.phase === 'crowd' && hasToast(W, 'rồi đi bộ vào'), 'throttle 4s: van canh bao lai khi van tren xe');
  // xuong xe => toi ban => phase sodo, mo hoi thoai chon trang 1 (headless: st.asking)
  setRide(W, false);
  driveTo(W, st.table.x, st.table.z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.phase === 'sodo' && st.asking && W.talks.length === 1 && W.talks[0].o.choices, 'di bo toi ban => phase sodo, hoi thoai soi so mo');
  ok(W.talks[0].lines[0].vi.includes('Trang 1'), 'hoi thoai mo dau bang trang 1');
  ok(W.talks[0].o.choices.some((c) => c.vi.includes('Diện tích')), 'trang 1 hien cac dong so that (dien tich...) — dong so nay Chinh la 3 lua chon');
  ok(W.talks[0].lines.some((l) => l.vi.includes('sai ở chỗ nào')), 'trang 1 co cau hoi tim cho sai');
  // chon SAI trang 1 => flip trang 2, khong tru gi, khong thua ngay
  const badIdx = st.optsNow.findIndex((o) => !o.ok);
  closeTalk(W, badIdx);
  ok(st.page === 1 && st.found === 0 && st.asking && W.talks.length === 1 && hasToast(W, 'Chị lật trang sau'),
    'chon sai trang 1 => chuyen trang 2, hoi thoai moi mo, khong phat');
  ok(W.talks[0].lines[0].vi.includes('Trang 2'), 'hoi thoai trang 2 mo dung tieu de');
  ok(W.talks[0].o.choices.length === 3 && W.talks[0].o.choices.every((c) => c.vi.includes(':')),
    'trang 2 cung hien cac dong so (nay la 3 lua chon)');
  // trang 2 DUNG => 1/2
  closeTalk(W, st.optsNow.findIndex((o) => o.ok));
  ok(st.found === 1 && st.page === 2 && hasToast(W, 'Đúng rồi! (1/2)'), 'trang 2 dung => 1/2 (kem quip Minh)');
  // trang 3 SAI => 1/2 < sodoNeed 2 => THUA (khong duoi di choi nua)
  closeTalk(W, st.optsNow.findIndex((o) => !o.ok));
  ok(W.result === 'lose' && st.found === 1, 'het 3 trang ma 1/2 loi => KHONG du 2/2 => LOSE');
  const hudLose = W.cur.hud(st, W.def, false);
  ok(hudLose.prog.includes('bắt đúng 1/2'), 'hud VI hien so trang bat dung X/2');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi thua soi so: van don sach');
}

// ==================================================================
section('2a. mission 42 — WIN duong day du (sai, dung, dung => 2/3 => chot von)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.bandatsodo(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_land', spot);
  setRide(W, false);
  driveTo(W, st.table.x, st.table.z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.phase === 'sodo' && st.asking, 'di bo toi ban => phase sodo');
  closeTalk(W, st.optsNow.findIndex((o) => !o.ok)); // trang 1 sai
  closeTalk(W, st.optsNow.findIndex((o) => o.ok));  // trang 2 dung => 1/3
  closeTalk(W, st.optsNow.findIndex((o) => o.ok));  // trang 3 dung => 2/3 => tong ket => invest
  ok(st.found === 2 && st.foundSodo && st.phase === 'invest' && W.talks.length === 1 && st.asking,
    '2/3 loi => tong ket loi that, Quang Xich mo chot von');
  ok(hasToast(W, 'mảnh này là CÁI AO'), 'toast tong ket giu cum "quy hoạch là CÁI AO" (gao 45)');
  // CAC cau tra loi deu WIN: test duong TYPES.key (Digit(n) headless, vi tri sau xao tron)
  const chipIdx = st.optsNow.findIndex((o) => o.reply && o.reply.vi.includes('Tội cái metro'));
  ok(chipIdx >= 0, 'cau "gop chung" co that trong phuong an da xao tron');
  ok(W.cur.key({ code: 'Digit' + (chipIdx + 1) }, st, W.def, W.K) === true, 'TYPES.key Digit(n) xu ly chon von khi headless');
  ok(W.result === 'win' && W.succeedOpts === null && !W.succeedPre, 'bat ky cau tra loi nao cung WIN (ket truyen khong doi), succeed() mac dinh');
  ok(hasToast(W, 'Tội cái metro'), 'toast phan hoi ung voi cau chon cuoi');
  const hudVi = W.cur.hud(st, W.def, false);
  ok(hudVi.prog.includes('Quang Xích đang mời góp tiền') && hudVi.prog.includes('bắt đúng 2/2') && hudVi.bar === 1,
    'hud VI: phase + bat dung 2/2 + bar day');
  const hudEn = W.cur.hud(st, W.def, true);
  ok(hudEn.prog.includes('Quang Xich is closing') && hudEn.prog.includes('caught 2/2'), 'hud EN du co ban');
  const mineSnap = st.mine.slice();
  W.cur.end(st, W.def, W.K);
  ok(mineSnap.every((g) => g.parent === null) && st.mine.length === 0, 'end(): don sach ban hoi + giay kich ban');
}

// ==================================================================
section('2b. mission 42 — KHONG dong ho + trang 2-3 random bien the moi luot');
{
  const W = makeWorld();
  const spot = mod.SPOTS.bandatsodo(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_land', spot);
  ok(st.time === undefined, 'khong con dong ho: st.time undefined');
  ticks(W, 200);
  ok(W.result !== 'lose', '200s chen doi quanh ban khong bao gio thua het gio');
  ok(st.pageData[0].opts.some((o) => o.vi.includes('bốn phía là ao')), 'trang 1 CO DINH loi ao (gao nhiem vu 45)');
  let sawAlt2 = false;
  for (let i = 0; i < 12; i++) {
    const st2 = begin(W, 'ch9_land', spot);
    ok(st2.pageData.every((p) => p.lines.length >= 3 && p.ask && p.opts.filter((o) => o.ok).length === 1),
      'lan ' + (i + 1) + ': ca 3 trang deu du lines/ask/1-dung');
    if (st2.pageData[1].opts.some((o) => o.vi.includes('cá trôi'))) sawAlt2 = true;
  }
  ok(sawAlt2, 'trang 2 doi bien the giua cac luot choi (random)');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi test: van don sach');
}

// ==================================================================
section('3. mission 43 — sinh nhật người thương (Nhi): WIN đường auth + vào lại saep được');
{
  const W = makeWorld({ save: { ch3: { love: { who: 0, name: 'Nhi' }, affection: 5 } } });
  const spot = mod.SPOTS.chuabinh(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_gift', spot);
  ok(st.target === 'Nhi' && st.forLan === false && st.sulk === 0 && st.time === 180,
    'con yeu => nguoi nhan Nhi, sulk 0, timer 180');
  ok(hasToast(W, 'sinh nhật Nhi'), 'init toast bao sinh nhật người nhận');
  ok(st.stalls.length === 3 && st.stalls.map((s) => s.kind).join(',') === 'auth,fake,re', '3 sạp: auth, fake, rẻ');
  let minSep = Infinity;
  for (let i = 0; i < 3; i++) {
    for (let j = i + 1; j < 3; j++) {
      minSep = Math.min(minSep, Math.hypot(st.stalls[i].x - st.stalls[j].x, st.stalls[i].z - st.stalls[j].z));
    }
  }
  ok(minSep >= 26 - 1e-6, 'các sạp cách nhau >= 26 m (min ' + minSep.toFixed(1) + ')');
  ok(W.beacons.length === 3 && W.beacons.every((b) => b.color === 0xffd166), '3 beacon vàng chỉ 3 sạp');
  ok(W.props.length === 4, '4 NPC (Béo + 3 chủ sạp) qua K.addProp');
  ok(st.mine.length === 3 && st.mine.every((g) => g.parent === W.scene), '3 bàn sạp trong st.mine');
  // tới sạp auth => mở lời mời mua; đồng hồ đứng khi thoại đang mở
  driveTo(W, st.stalls[0].x, st.stalls[0].z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.asking && W.talks.length === 1 && W.talks[0].o.choices.length === 2, 'tới sạp => mở lời mời 2 lựa chọn (xáo trộn)');
  ok(hasToast(W, '3.000.000đ'), 'toast giá sạp auth');
  const tBefore = st.time;
  ticks(W, 30);
  ok(st.time === tBefore, 'đồng hồ đứng khi thoại đang mở (asking)');
  // "để suy nghĩ" => đóng thoại; đứng nguyên không mở lại; rời ra rồi vào lại => mở lại
  const noIdx = st.optsNow.findIndex((o) => !o.ok);
  closeTalk(W, noIdx);
  ok(!st.asking && hasToast(W, 'Chưa mua') && W.result === null, 'chọn "suy nghĩ" => chưa mua, không phạt');
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.talks.length === 0, 'đứng nguyên trong sạp => không mở lại (edge-triggered, DOT2 luận 5)');
  driveTo(W, spot.x + 60, spot.z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  driveTo(W, st.stalls[0].x, st.stalls[0].z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.talks.length === 1 && st.asking, 'rời ra vào lại => mở lại lời mời mua');
  // chọn "Mua ngay!" qua TYPES.key (vị trí sau xáo trộn) => WIN auth, không dỗi
  const okIdx = st.optsNow.findIndex((o) => o.ok);
  ok(W.cur.key({ code: 'Digit' + (okIdx + 1) }, st, W.def, W.K) === true, 'TYPES.key Digit(n) xử lý mua khi headless');
  ok(W.result === 'win' && W.succeedOpts && W.succeedOpts.captions.length === 3 && !JSON.stringify(W.succeedOpts).includes('Lui Vuiton'), 'mua auth => WIN, cau chot va bai dang rieng cho tui that');
  ok(Array.isArray(W.succeedPre) && W.succeedPre[0].sp === 'Nhi' && W.succeedPre[0].vi.includes('Hàng thật à'),
    'pre lines: Nhi phản hồi đúng đường auth');
  ok(hasToast(W, 'Đúng sở thích'), 'toast vui rõ mặt');
  ok(!W.K.save.ch9 && W.persistCount === undefined, 'đường auth không chạm save, không persist');
  ok(W.K.save.ch3.affection === 5, 'không chia tay: affection nguyên vẹn');
  const hudVi = W.cur.hud(st, W.def, false);
  ok(hudVi.prog.includes('Quà cho Nhi') && hudVi.prog.includes('dỗi 0/3'), 'hud VI: người nhận + dỗi 0/3');
  const hudEn = W.cur.hud(st, W.def, true);
  ok(hudEn.prog.includes('Gift for Nhi') && hudEn.prog.includes('sulk 0/3'), 'hud EN đủ cơ bản');
  const mineSnap = st.mine.slice();
  W.cur.end(st, W.def, W.K);
  ok(mineSnap.every((g) => g.parent === null) && st.mine.length === 0, 'end(): dọn sạch 3 bàn sạp');
}

section('3b. mission 43 — đã chia tay ở 15 => quà biếu LAN (2 lượt fake, không chia tay lại)');
{
  const W = makeWorld({ save: { ch3: { breakup: true, affection: 0 } } });
  const spot = mod.SPOTS.chuabinh(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_gift', spot);
  ok(st.target === 'Lan' && st.forLan === true, 'ch3.breakup => đối tượng là LAN');
  ok(hasToast(W, 'sinh nhật Lan'), 'init toast báo sinh nhật LAN');
  const fake = st.stalls.find((s) => s.kind === 'fake');
  driveTo(W, fake.x, fake.z, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  closeTalk(W, st.optsNow.findIndex((o) => o.ok));
  ok(W.result === 'win' && st.sulk === 1 && W.K.save.ch9.sulk === 1 && W.persistCount >= 1,
    'fake => dỗi 1/3 ghi vào save + persist');
  ok(hasToast(W, 'Lan lật đáy túi') && hasToast(W, 'DỖI (1/3)'), 'toast dỗi gọi rõ tên Lan');
  ok(Array.isArray(W.succeedPre) && W.succeedPre[0].sp === 'Lan' && W.succeedPre[0].vi.includes('Bạn bè với nhau'),
    'pre lines: Lan giận nhưng vẫn nhận quà');
  ok(W.toasts.filter((t) => t.vi.includes('CHIA TAY THẬT rồi')).length === 0,
    'đã chia tay từ trước => không báo chia tay lại');
  // lượt 2: cùng một world = sulk tích luỹ qua các lượt chơi
  W.result = null; W.active = true; W.talks.length = 0;
  const st2 = begin(W, 'ch9_gift', spot);
  ok(st2.sulk === 1, 'lượt 2 đọc sulk tích luỹ từ save');
  const fake2 = st2.stalls.find((s) => s.kind === 'fake');
  driveTo(W, fake2.x, fake2.z, 0);
  W.cur.tick(0.1, st2, W.def, W.K);
  ok(W.cur.key({ code: 'Digit' + (st2.optsNow.findIndex((o) => o.ok) + 1) }, st2, W.def, W.K) === true,
    'lượt 2 mua qua TYPES.key');
  ok(W.result === 'win' && st2.sulk === 2 && W.K.save.ch9.sulk === 2, 'fake Lan nữa => dỗi 2/3, vẫn WIN');
  ok(W.toasts.filter((t) => t.vi.includes('CHIA TAY THẬT rồi')).length === 0, 'chưa đủ 3 => không chia tay');
  const mineSnap = st2.mine.slice();
  W.cur.end(st2, W.def, W.K);
  ok(mineSnap.every((g) => g.parent === null), 'end() lượt 2 dọn sạch');
}

section('3c. mission 43 — người thương: dỗi đủ 3 => CHIA TAY thật (ch3.breakup) nhưng vẫn WIN');
{
  const W = makeWorld({ save: { ch3: { love: { who: 1, name: 'Vy' }, affection: 5 } } });
  const spot = mod.SPOTS.chuabinh(W.city, W.LAYOUT);
  const atFake = (st) => {
    const f = st.stalls.find((s) => s.kind === 'fake');
    driveTo(W, f.x, f.z, 0);
    W.cur.tick(0.1, st, W.def, W.K);
  };
  // lượt 1: fake => 1/3
  const st = begin(W, 'ch9_gift', spot);
  ok(st.target === 'Vy' && st.sulk === 0, 'người thương Vy, sulk bắt đầu 0');
  atFake(st);
  closeTalk(W, st.optsNow.findIndex((o) => o.ok));
  ok(W.result === 'win' && st.sulk === 1 && W.K.save.ch9.sulk === 1, 'fake Vy => dỗi 1/3, vẫn WIN');
  W.cur.end(st, W.def, W.K);
  // lượt 2 => 2/3
  W.result = null; W.active = true; W.talks.length = 0;
  const st2 = begin(W, 'ch9_gift', spot);
  atFake(st2);
  closeTalk(W, st2.optsNow.findIndex((o) => o.ok));
  ok(st2.sulk === 2 && W.K.save.ch9.sulk === 2, 'fake Vy nữa => dỗi 2/3');
  W.cur.end(st2, W.def, W.K);
  // lượt 3 => đủ 3 => CHIA TAY thật + affection về 0 + vẫn WIN ("truyện đi tiếp")
  W.result = null; W.active = true; W.talks.length = 0;
  const st3 = begin(W, 'ch9_gift', spot);
  atFake(st3);
  ok(W.cur.key({ code: 'Digit' + (st3.optsNow.findIndex((o) => o.ok) + 1) }, st3, W.def, W.K) === true,
    'lượt 3 mua qua TYPES.key');
  ok(W.result === 'win', 'dỗi đủ 3 => vẫn WIN: truyện đi tiếp');
  ok(st3.sulk === 3 && W.K.save.ch9.sulk === 3, 'sulk chạm 3/3 trong save');
  ok(W.K.save.ch3.breakup === true && W.K.save.ch3.affection === 0,
    'ch3.breakup=true, affection=0 (đúng key nhiệm vụ 15 của chương 3)');
  ok(hasToast(W, 'CHIA TAY THẬT rồi') && hasToast(W, 'mai Minh vẫn phải chạy xe'),
    'toast chia tay thật + truyện vẫn đi tiếp');
  // lượt 4 (sau chia tay): mặc định đổi sang quà biếu Lan
  W.result = null; W.active = true; W.talks.length = 0;
  const st4 = begin(W, 'ch9_gift', spot);
  ok(st4.target === 'Lan' && st4.forLan === true && st4.sulk === 3,
    'sau chia tay: lượt sau mặc định là LAN, sulk giữ 3');
  W.cur.end(st4, W.def, W.K);
}

section('3d. mission 43 — LOSE (hết 180s không mua được quà)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.chuabinh(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_gift', spot);
  st.time = 0.15;
  ticks(W, 3);
  ok(W.result === 'lose' && st.time === 0, 'hết giờ => LOSE (sinh nhật trôi qua), timer về 0');
  ok(W.cur.hud(st, W.def, false).bar === 0, 'hud bar về 0 khi thua');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi thua: vẫn dọn sạch');
}

// ==================================================================
section('4. mission 44 — Người phản bội: WIN (đi bộ nấp sau quán, nghe đủ 4s)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.nghelo(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_listen', spot);
  const P = W.def.params;
  ok(P.time === 150 && st.time === 150, 'time = 150s');
  ok(st.hold === 0 && st.seen === 0, 'hold/seen ban đầu = 0');
  // q = snapPoint(dryPoint(spot+(34,18))): fake K mac dinh snapPoint là danh
  // tính => q = (553,-261); thegioi co duong that thi q dat DUNG nút đường.
  ok(st.q.x === 553 && st.q.z === -261, 'quán hẻm = snapPoint(dryPoint(spot+(34,18)))');
  {
    const Wn = makeWorld({ nodeSnap: true });
    const sn = mod.SPOTS.nghelo(Wn.city, Wn.LAYOUT);
    const stn = begin(Wn, 'ch9_listen', sn);
    const near = Wn.city.roads.nodes.some((n) => n.x === stn.q.x && n.z === stn.q.z);
    ok(near, 'ban do co duong: quán hẻm dat đúng một nút đường (city test reachable)');
    Wn.cur.end(stn, Wn.def, Wn.K);
  }
  ok(st.eave.z - st.q.z > 0 && st.tung.z - st.q.z < 0, 'điểm nghe ở NAM quán, Quang Xích ở BẮC quán');
  ok(st.watches.length === 2, '2 tên canh đường tuần tra');
  ok(W.props.length === 4, 'NPC Lan + Quang Xích + 2 tên canh (geometry mới => K.addProp)');
  ok(st.mine.length === 1, 'quán (shared geometry) nằm trong st.mine');
  ok(W.beacons.length === 1 && W.beacons[0].color === W.KIT.uiGold, 'beacon vàng tại điểm nghe lén');
  ok(hasToast(W, 'hai người canh') || hasToast(W, 'người canh'), 'init toast nhắc tuần tra');
  // trên xe tới điểm nghe => "máy to quá", hold không tăng
  driveTo(W, st.eave.x, st.eave.z);
  ticks(W, 5);
  ok(hasToast(W, 'Xe nổ to quá'), 'trên xe tới điểm nghe => toast máy to, không nghe được');
  ok(st.hold === 0, 'trên xe hold không tăng');
  ok(hasToast(W, 'Chị Hằng'), 'gag điện thoại Quang Xích khi tới gần (26m)');
  // xuống xe, đứng im sau quán => hold tăng, không bị thấy
  setRide(W, false);
  ticks(W, 30); // 3.0s
  ok(st.hold > 2.9 && st.hold < 3.1, 'đi bộ giữ 3s => hold ~3.0 (thuc te ' + st.hold.toFixed(2) + ')');
  ok(st.seen === 0, 'nấp sau quán 3s khong bi thấy (quán chắn tầm nhìn + ngoài góc nhìn)');
  ticks(W, 15); // => hold >= 4
  ok(W.result === 'win', 'giữ đủ 4s => WIN');
  ok(W.succeedPre == null && W.succeedOpts == null, 'succeed không cần pre/opts');
  ok(hasToast(W, '"Anh em mình cứ phải sống tử tế." Nói xong anh ấy chặn số Minh.'), 'toast verbatim câu "sống tử tế"');
  ok(hasToast(W, '50.000.000đ — tin nhắn báo tiền về'), 'toast chuyển khoản 50tr của chị Hằng');
  const h = W.cur.hud(st, W.def, false);
  ok(h.bar === 1, 'hud bar = hold/holdNeed = 1');
  ok(h.prog.includes('giữ 4.0/4s') && h.prog.includes('bị thấy 0/3'), 'hud VI: giữ + bị thấy');
  const hen = W.cur.hud(st, W.def, true);
  ok(hen.prog.includes('hold 4.0/4s') && hen.prog.includes('seen 0/3'), 'hud EN: hold + seen');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi WIN: dọn sạch st.mine');
}

section('4b. mission 44 — LOSE (bị tên canh đường nhìn thấy 3 lần)');
{
  const W = makeWorld({ onFoot: true });
  const spot = mod.SPOTS.nghelo(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_listen', spot);
  // đứng đúng tuyến tuần tra phía bắc, ngay tầm mắt tên đang đi tới
  driveTo(W, st.q.x + 2, st.q.z - 8);
  ticks(W, 1);
  ok(st.seen === 1, 'lần đầu bị thấy => seen = 1');
  ok(hasToast(W, 'Bị người canh nhìn thấy rồi! (1/3)'), 'toast đỏ seen 1/3');
  ok(W.result == null, 'seen 1 chưa thua');
  ticks(W, 120); // cooldown 6s + chu kỳ tuần tra (~9.1s/lượt) => seen 2
  ok(st.seen >= 2, 'sau cooldown + tuần tra => seen >= 2 (thuc te ' + st.seen + ')');
  ticks(W, 120); // lượt tuần tra kế tiếp => seen 3 => LOSE (~18.1s)
  ok(W.result === 'lose' && st.seen === 3, 'bị thấy đủ 3 lần => LOSE');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi thua: vẫn dọn sạch');
}

section('4c. mission 44 — LOSE (hết 150s không nghe được)');
{
  const W = makeWorld({ onFoot: true });
  const spot = mod.SPOTS.nghelo(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_listen', spot);
  st.time = 0.15;
  ticks(W, 3);
  ok(W.result === 'lose' && st.time === 0, 'hết giờ => LOSE, timer về 0');
  ok(W.cur.hud(st, W.def, false).bar === 0, 'hud bar = 0 khi thua');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() dọn sạch');
}

section('5. mission 45 — Mất trắng: WIN cứu QUAN (save ch9.saved=quan)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.lodat(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_ruin', spot);
  const P = W.def.params;
  ok(P.time === 150 && P.reachR === 6 && P.sep === undefined && P.pondR === 11, 'params time/reachR/pondR (khong con sep)');
  ok(spot.x === 780 && spot.z === 460, 'spot lodat = (780,460)');
  ok(st.time === 150 && st.signTold === false && st.mine.length === 2, 'init: timer 150 + ao ca & quan trong st.mine');
  ok(st.targets.length === 3 && st.targets.map((t) => t.kind).join(',') === 'quan,xe,lan', '3 diem cuu: quan, xe, lan');
  ok(st.lot.x === 786 && st.lot.z === 436, 'ao ca nam ngoai long duong, canh spot gap Béo');
  // Ba diem cuu nam o BA GOC PHO CO (fake K: snapPoint danh tinh => tọa độ tuyệt đối)
  const OQ = W.LAYOUT.oq;
  const inOQ = (p) => p.x >= OQ.x0 && p.x <= OQ.x1 && p.z >= OQ.z0 && p.z <= OQ.z1;
  for (const t of st.targets) {
    ok(inOQ(t) && Math.hypot(t.x - spot.x, t.z - spot.z) > 200,
      'diem cuu ' + t.kind + ' nam trong Pho Co, cach lo dat > 200m (thuc te ' + Math.hypot(t.x - spot.x, t.z - spot.z).toFixed(0) + 'm)');
  }
  for (let i = 0; i < st.targets.length; i++) for (let j = i + 1; j < st.targets.length; j++) {
    const a = st.targets[i], b = st.targets[j];
    ok(Math.hypot(a.x - b.x, a.z - b.z) > 200, 'hai diem cuu ' + a.kind + '/' + b.kind + ' cach nhau > 200m');
  }
  ok(W.props.length === 4, 'NPC Beo + chu quan + Lan + xe (geometry moi => K.addProp)');
  ok(W.beacons.length === 3 && W.beacons.every((b) => b.color === W.KIT.uiGold), '3 beacon vang tai 3 diem cuu');
  ok(hasToast(W, 'MỘT CÁI AO CÁ'), 'init toast: lo dat la ao ca + 3 beacon vang');
  // tới gần ao => lộ biển "SẮP CÓ METRO" một lần
  driveTo(W, st.lot.x, st.lot.z);
  ticks(W, 2);
  ok(st.signTold === true && hasToast(W, 'SẮP CÓ METRO'), 'toi gan ao => toast bien giua ao');
  ok(hasToast(W, 'Điện thoại reo liên tục'), 'gag dien thoai reo lien tuc');
  ok(W.result == null, 'chua cham diem cuu nao => chua WIN');
  // chạm điểm quán => cứu quán, hai điểm còn lại mất trắng
  const tq = st.targets.find((t) => t.kind === 'quan');
  driveTo(W, tq.x, tq.z);
  ticks(W, 1);
  ok(W.result === 'win', 'cham diem quan nuoc => WIN');
  ok(W.K.save.ch9 && W.K.save.ch9.saved === 'quan', 'ghi save ch9.saved = "quan"');
  ok((W.persistCount || 0) >= 1, 'K.persist() sau khi ghi save');
  ok(hasToast(W, 'CỨU được quán nước Bà Tư!'), 'toast xanh CỨU được quán nước');
  // code165: bỏ "mất trắng" — code158#45 không có phạt cơ chế nào, nói quá thực tế (S9:1299)
  ok(hasToast(W, 'Còn mất: cái xe, tình bạn với Lan.'), 'toast: liệt kê phần mất, không chữ "mất trắng"');
  ok(W.succeedPre && W.succeedPre[0].sp === 'Béo' && W.succeedPre[0].vi.includes('Quán Bà Tư còn nguyên'), 'pre success cua quan (loi Beo)');
  ok(W.succeedOpts == null, 'mission 45 succeed khong can opts');
  const h = W.cur.hud(st, W.def, false);
  ok(h.prog.includes('cứu') && h.prog.includes('MỘT lá cờ'), 'hud VI: ao ca + MỘT la co');
  const hen = W.cur.hud(st, W.def, true);
  ok(hen.prog.includes('fish pond') && hen.prog.includes('ONE flag'), 'hud EN: fish pond + ONE flag');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi WIN: dọn sạch st.mine');
}

section('5b. mission 45 — WIN cứu TÌNH BẠN với LAN (ch9.saved=lan, ảnh hưởng ch10)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.lodat(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_ruin', spot);
  const tl = st.targets.find((t) => t.kind === 'lan');
  ok(tl.x === 754 && tl.z === -122, 'diem cuu lan dung nut duong trong (754,-122)');
  driveTo(W, tl.x, tl.z);
  ticks(W, 1);
  ok(W.result === 'win' && W.K.save.ch9.saved === 'lan', 'cham Lan => save ch9.saved = "lan"');
  ok(W.succeedPre[0].sp === 'Lan' && W.succeedPre[0].vi.includes('Ngốc thế'), 'pre success cua lan (loi Lan)');
  ok(hasToast(W, 'CỨU được tình bạn với Lan!'), 'toast CỨU được tình bạn với Lan');
  W.cur.end(st, W.def, W.K);
}

section('5c. mission 45 — WIN cứu CÁI XE (ch9.saved=xe)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.lodat(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_ruin', spot);
  const tx = st.targets.find((t) => t.kind === 'xe');
  driveTo(W, tx.x, tx.z);
  ticks(W, 1);
  ok(W.result === 'win' && W.K.save.ch9.saved === 'xe', 'cham cai xe => save ch9.saved = "xe"');
  ok(W.succeedPre[0].sp === 'Béo' && W.succeedPre[0].vi.includes('Cái xe còn nguyên'), 'pre success cua xe (loi Beo)');
  W.cur.end(st, W.def, W.K);
}

section('5d. mission 45 — LOSE (hết 150s không cứu được gì: MẤT TRẮNG)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.lodat(W.city, W.LAYOUT);
  const st = begin(W, 'ch9_ruin', spot);
  st.time = 0.15;
  ticks(W, 3);
  ok(W.result === 'lose' && st.time === 0, 'hết giờ => LOSE (mất trắng)');
  ok(W.cur.hud(st, W.def, false).bar === 0, 'hud bar = 0 khi thua');
  ok(!W.K.save.ch9 || W.K.save.ch9.saved == null, 'thua => khong ghi ch9.saved');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi thua: dọn sạch');
}

// ==================================================================
section('6. tai nguyen chung: shared geometry khong bi dispose');
{
  const badG = ALL_GEO.filter((g) => (g.own ? g.disposed !== 1 : g.disposed > 0));
  const badM = ALL_MAT.filter((m) => (m.own ? m.disposed !== 1 : m.disposed > 0));
  ok(badG.length === 0, 'geometry chung khong bi dispose, do rieng dispose dung 1 lan (' + ALL_GEO.length + ')');
  ok(badM.length === 0, 'material chung khong bi dispose, do rieng dispose dung 1 lan (' + ALL_MAT.length + ')');
}

// ------------------------------------------------------------------ summary
console.log('\n========================================');
console.log('PASS: ' + pass + '   FAIL: ' + fail);
if (fail > 0) { console.log('KET QUA: FAIL'); process.exit(1); }
console.log('KET QUA: ALL PASS');
process.exit(0);