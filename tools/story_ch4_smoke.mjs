// tools/story_ch4_smoke.mjs
// Smoke test Chương 4 (nhiệm vụ 16–20) chạy headless, KHÔNG cần trình duyệt:
// fake K (toolkit) + fake THREE; gọi thẳng code thật trong src/addons/story_ch4.js.
// Mỗi nhiệm vụ: init -> tick -> thắng, + ít nhất 1 nhánh thua, + kiểm tra dọn dẹp end().
// Chạy: node tools/story_ch4_smoke.mjs   (node >= 16, không dependency)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const srcPath = path.join(__dir, '..', 'src', 'addons', 'story_ch4.js');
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
  const W = { toasts: [], result: null, succeedPre: undefined, beacons: [], props: [], talks: [], active: true };
  const scene = new Group();
  const city = {
    pois: {
      oqCenter: { x: 599, z: -339 },
      // objects {x,z} like src/world/20_city.js pushes (not arrays)
      marketSpots: [{ x: 352, z: -330 }, { x: 610, z: -58 }, { x: 878, z: -330 }, { x: 610, z: -622 }, { x: 450, z: -462 }, { x: 760, z: -202 }],
      longBien: { x0: 900, x1: 1420, z: -160 },
      start: { x: 600, z: -300 },
    },
    groundY: () => 0,
    waterAt: () => false,
    // Mạng đường tối giản cho test ổ gà (SUA_Q3_V1 muc 3): chuỗi 11 node
    // A(600,-300) -> M(626.3,-262.8) -> B(670,-250), dài ~91.09 m.
    // opts.roads cho phép thay (SUA_Q3_V2 muc 1: test lối ra phải dop node khac node cua spot).
    roads: opts.roads || (() => {
      const A = { x: 600, z: -300 }, B = { x: 670, z: -250 }, M = { x: 626.3, z: -262.8 };
      const nodes = [{ ...A, type: 'p' }];
      for (const t of [0.2, 0.4, 0.6, 0.8]) nodes.push({ x: A.x + (M.x - A.x) * t, z: A.z + (M.z - A.z) * t, type: 'p' });
      nodes.push({ ...M, type: 'p' });
      for (const t of [0.2, 0.4, 0.6, 0.8]) nodes.push({ x: M.x + (B.x - M.x) * t, z: M.z + (B.z - M.z) * t, type: 'p' });
      nodes.push({ ...B, type: 'p' });
      const edges = [];
      for (let i = 0; i < nodes.length - 1; i++) edges.push({ a: i, b: i + 1, kind: 'street', w: 7 });
      return { nodes, edges };
    })(),
  };
  const LAYOUT = {
    lake: { x: 0, z: 0, rx: 250, rz: 210, ...(opts.lake || {}) },
    oq: { x0: 320, z0: -618, x1: 878, z1: -60 },
    river: { x0: 980, x1: 1320 },
    longBien: { z: -160, x0: 900, x1: 1420 },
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
    state: { x: opts.px ?? 400, z: opts.pz ?? -300, heading: 0, speed: opts.vspeed ?? 0, onFoot: !!opts.onFoot, vehicle: opts.noVeh ? null : veh, dead: false },
  };
  const ctx = { THREE: FakeTHREE, scene, city, player, state: { paused: false, lang: 'vi', impact: null } };
  Object.assign(W, { ctx, scene, city, LAYOUT, KIT, veh, player });
  const SPOT_MAP = {
    hangbo: { x: 529, z: -249, name: 'Hang Bo' },
    hangda: { x: 699, z: -279, name: 'Hang Da' },
    longbien: { x: 1160, z: -160, name: 'Long Bien' },
  };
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
    // Mac dinh: danh tính. opts.nodeSnap: giong story.js:608 — dop ve node gan nhat
    // cua city.roads, dung cho test "loí ra khong trung node cua nguoi giao" (SUA_Q3_V2 muc 1).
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
    // có guard null ("bảo hiểm: handle biến mất → chạy như bản cũ"; riders
    // filter((p) => p && ...) trong chính mission này). Rig pax thật được test
    // qua smoke ch2/frame (story.js thật) + QA nhiệm vụ trong trình duyệt.
    pax: () => null,
    makePoliceCar: () => new Group(),
    setBeacon: (list) => { W.beacons = list || []; },
    talk: (lines, o) => { W.talks.push({ lines: lines || [], o: o || {} }); ctx.state.paused = true; },
    addMoney: (n) => { W.money = (W.money || 0) + n; },
    hoso: (vi, en) => { W.hoso = W.hoso || []; W.hoso.push({ vi, en }); },
    succeed: (pre, opts) => { W.result = 'win'; W.succeedPre = pre; W.succeedOpts = opts; W.active = false; },
    fail: () => { W.result = 'lose'; W.active = false; },
    save: () => {}, persist: () => {},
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
// m19 em stage: giu phim chong lai huong em xoay ghi dong => calm tang
function counterEm(W, st, n) {
  for (let i = 0; i < n && st.stage === 'em' && !W.result; i++) {
    W.ctx.input = W.ctx.input || {};
    W.ctx.input.right = st.emDir > 0; W.ctx.input.left = st.emDir < 0;
    W.cur.tick(0.1, st, W.def, W.K);
  }
  W.ctx.input.left = false; W.ctx.input.right = false;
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
  console.error('FAIL: story_ch4.js co import — hop dong CHUNG.md yeu cau zero-import');
  process.exit(1);
}
const mod = await import('data:text/javascript;base64,' + Buffer.from(src, 'utf8').toString('base64'));

const defOf = (type) => mod.CHAPTER.missions.find((m) => m.type === type);
function begin(W, type, spot) {
  const def = defOf(type);
  const st = { t: 0 };
  W.def = def; W.st = st;
  // Khung that (story.js curUpd) tu cong st.t += h TRUOC khi goi tick —
  // module khong tu cong st.t nua (SUA_Q3_V1 muc 1); test phai gia lap
  // dung dieu do de timing cua tick giong trong game that.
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
  ok(C.id === 4, 'CHAPTER.id === 4');
  ok(C.title === 'Chương 4 — Chở cả thế giới trên xe máy', 'title dung: ' + C.title);
  ok(C.quote === 'Hãy cho tôi một điểm tựa, tôi... mỏi lắm rồi.', 'quote dung');
  ok(Array.isArray(C.missions) && C.missions.length === 5, '5 nhiem vu 16-20');
  const wantIds = ['ch4m16', 'ch4m17', 'ch4m18', 'ch4m19', 'ch4m20'];
  const wantTitles = ['Tủ lạnh cũ', 'Hai con lợn', 'Bánh cưới ba tầng', 'Cả nhà 📒', 'Trốn trong chợ'];
  C.missions.forEach((m, i) => {
    ok(m.id === wantIds[i] && m.num === 16 + i && m.title === wantTitles[i], 'mission ' + (16 + i) + ': id/num/title dung');
    ok(typeof m.reward === 'number' && m.reward > 0, 'mission ' + m.num + ' co reward > 0');
    ok(m.params && typeof m.params === 'object', 'mission ' + m.num + ' co params');
    ok(m.giver && typeof m.giver.spot === 'string', 'mission ' + m.num + ' co giver.spot');
    ok(Array.isArray(m.intro) && m.intro.length > 0 && m.objective && m.objective.vi && m.objective.en, 'mission ' + m.num + ' co intro/objective vi+en');
    ok(Array.isArray(m.success) && Array.isArray(m.fail) && typeof m.joke === 'string' && m.joke.length > 0, 'mission ' + m.num + ' co success/fail/joke');
    ok(Array.isArray(m.captions) && m.captions.length === 3 &&
      m.captions.every((c) => c.text && Array.isArray(c.comments) && c.comments.length === 1 && c.comments[0].user && c.comments[0].text),
      'mission ' + m.num + ': 3 caption dung struct CAP');
    ok(!!mod.TYPES[m.type] && ['init', 'tick', 'hud', 'key', 'end'].every((k) => typeof mod.TYPES[m.type][k] === 'function'),
      'mission ' + m.num + ': type ' + m.type + ' du 5 ham');
  });
  const m19 = C.missions.find((m) => m.num === 19);
  ok(m19.hoso === true && typeof m19.hosoVi === 'string' && typeof m19.hosoEn === 'string', 'mission 19: hoso=true + hosoVi/hosoEn');
  ok(C.missions.filter((m) => m.hoso).length === 1, 'chi mission 19 co hoso');
  // joke verbatim (chong drift so voi KICH_BAN_50)
  const j16 = C.missions.find((m) => m.num === 16).joke;
  ok(j16 === 'Mở tủ ra: con mèo của cô bán hàng nằm trong đấy từ lúc ở chợ.', 'joke 16 verbatim');
  const j17 = C.missions.find((m) => m.num === 17).joke;
  ok(j17 === 'Giữa đường một con nhảy xuống, tự đi bộ về chợ. Nó thuộc đường hơn Minh.', 'joke 17 verbatim');
  const j20 = C.missions.find((m) => m.num === 20).joke;
  ok(j20 === 'Quà thì giao xong. Còn con cá ươn 80 nghìn, Minh phải tự ăn.', 'joke 20 verbatim');
  // SPOTS
  ok(['doxuan', 'hangbong', 'nhadahang', 'nhalan'].every((k) => typeof mod.SPOTS[k] === 'function'), 'SPOTS du 4 spot moi');
  const W0 = makeWorld();
  const ds = mod.SPOTS.doxuan(W0.city, W0.LAYOUT);
  ok(ds.x === 352 && ds.z === -330, 'SPOTS.doxuan = marketSpots[0] (352,-330), khong hard-code');
  const hb = mod.SPOTS.hangbong(W0.city, W0.LAYOUT);
  ok(hb.x === 629 && hb.z === -60, 'SPOTS.hangbong = oqCenter+(30,279)');
  const nl = mod.SPOTS.nhalan(W0.city, W0.LAYOUT);
  ok(nl.x === 874 && nl.z === -182, 'SPOTS.nhalan = longBien.x0-26, z-22 (sap lai node cao 878,-184)');
  const nd = mod.SPOTS.nhadahang(W0.city, W0.LAYOUT);
  ok(Number.isFinite(nd.x) && Number.isFinite(nd.z), 'SPOTS.nhadahang so lieu hop le');
}

// ==================================================================
section('1. mission 16 — tu lanh cu: WIN + tilt mechanics');
{
  const W = makeWorld();
  const spot = mod.SPOTS.doxuan(W.city, W.LAYOUT);
  const st = begin(W, 'ch4_fridge', spot);
  ok(W.beacons.length === 1 && W.beacons[0].x === 529 && W.beacons[0].z === -249, 'beacon tro toi hangbo (529,-249)');
  ok(st.cargo && st.cargo.parent === W.scene, 'tu lanh duoc add vao scene (st.mine)');
  setRide(W, true);
  driveTo(W, spot.x, spot.z, 6);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.cargo.parent === W.veh.group, 'len xe: tu lanh attach vao veh.group');
  ok(st.cargo.position.x === 0 && Math.abs(st.cargo.position.z + 1.05) < 1e-9, 'vi tri hang tren gia de (0, 0.5, -1.05)');
  // đi êm: tilt KHÔNG tăng (clamp 0)
  for (let i = 0; i < 10; i++) W.cur.tick(0.1, st, W.def, W.K);
  ok(st.tilt === 0, 'di em 1s: tilt khong tang (bang 0)');
  // rẽ gấp: tilt tăng + tủ nghiêng theo lái
  W.veh.state.steer = 0.9; W.veh.state.speed = 10; W.player.state.speed = 10;
  for (let i = 0; i < 5; i++) W.cur.tick(0.1, st, W.def, W.K);
  ok(st.tilt > 0 && st.tilt < 1, 're gap: tilt tang (' + st.tilt.toFixed(2) + ')');
  ok(st.cargo.rotation.z < 0, 'tu lanh nghiêng ve phi ben xe (rotation.z < 0)');
  const tiltBefore = st.tilt;
  // đi êm lại: tilt hồi
  W.veh.state.steer = 0; W.veh.state.brake = 0;
  for (let i = 0; i < 10; i++) W.cur.tick(0.1, st, W.def, W.K);
  ok(st.tilt < tiltBefore, 'di em lai: tilt hoi (' + tiltBefore.toFixed(2) + ' -> ' + st.tilt.toFixed(2) + ')');
  // thắng
  driveTo(W, 529 + 5, -249, 6);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === 'win', 'den hangbo < 12m + đang cưỡi => WIN');
  // hud
  const hud = W.cur.hud(st, W.def, false);
  ok(typeof hud.prog === 'string' && hud.prog.includes('nghiêng') && Math.abs(hud.bar - (1 - st.tilt)) < 1e-9, 'hud: prog + bar = 1 - tilt');
  // end(): dọn sạch
  const mineSnap = st.mine.slice();
  W.cur.end(st, W.def, W.K);
  ok(W.veh.group.children.length === 0, 'end(): cargo da goi khoi veh.group');
  ok(mineSnap.every((o) => o.parent === null) && st.mine.length === 0, 'end(): moi prop trong scene da goi (st.mine rong)');
}

section('1b. mission 16 — LOE (tilt day) + khong thang khi duoi chan + impact kick');
{
  // lose: rẽ gấp liên tục tới khi tilt >= 1
  const W = makeWorld();
  const spot = mod.SPOTS.doxuan(W.city, W.LAYOUT);
  const st = begin(W, 'ch4_fridge', spot);
  setRide(W, true);
  W.veh.state.steer = 0.9; W.veh.state.speed = 10;
  ticks(W, 60);
  ok(W.result === 'lose' && st.tilted === true, 're gap lien tuc => tilt day => LOSE');
  ok(Math.abs(st.cargo.rotation.z - 1.25) < 1e-9, 'tu lat (rotation.z = 1.25)');
  W.cur.end(st, W.def, W.K);
  ok(W.veh.group.children.length === 0 && st.mine.length === 0, 'end() sau khi thua: van don sach');
  // không thắng nếu đứng dưới chân (d < arriveR nhưng khong cưỡi)
  const W2 = makeWorld({ onFoot: true });
  const st2 = begin(W2, 'ch4_fridge', mod.SPOTS.doxuan(W2.city, W2.LAYOUT));
  driveTo(W2, 534, -249, 0); // gan diem den nhung di bo
  ticks(W2, 5);
  ok(W2.result === null, 'o gan diem den nhung DUOI CHAN => chua thang');
  // impact kick mot lan
  const W3 = makeWorld();
  const st3 = begin(W3, 'ch4_fridge', mod.SPOTS.doxuan(W3.city, W3.LAYOUT));
  setRide(W3, true);
  W3.ctx.state.impact = { t: 5 };
  W3.cur.tick(0.1, st3, W3.def, W3.K);
  ok(st3.tilt > 0.2 && hasToast(W3, 'Rầm!'), 'va cham: tilt +kick + toast');
  const n1 = W3.toasts.filter((t) => t.vi.includes('Rầm!')).length;
  W3.cur.tick(0.1, st3, W3.def, W3.K);
  const n2 = W3.toasts.filter((t) => t.vi.includes('Rầm!')).length;
  ok(n2 === n1, 'cung impact.t: kick chi MOT lan');
  W3.cur.end(st3, W3.def, W3.K);
  // SUA_Q3_V1 muc 2: impact CU (tu truoc khi begin) khong duoc tinh
  const W4 = makeWorld();
  W4.ctx.state.impact = { t: 7, speed: 9, x: 0, z: 0, kind: 'car' };
  const st4 = begin(W4, 'ch4_fridge', mod.SPOTS.doxuan(W4.city, W4.LAYOUT));
  setRide(W4, true);
  W4.cur.tick(0.1, st4, W4.def, W4.K);
  ok(st4.tilt === 0 && !hasToast(W4, 'Rầm!'), 'impact CU truoc khi begin: khong bi tinh (tilt 0, khong toast)');
  W4.ctx.state.impact = { t: 8, speed: 9, x: 0, z: 0, kind: 'car' };
  W4.cur.tick(0.1, st4, W4.def, W4.K);
  ok(st4.tilt > 0.2 && hasToast(W4, 'Rầm!'), 'impact MOI (t khac baseline): van bi tinh');
  W4.cur.end(st4, W4.def, W4.K);
}

// ==================================================================
section('2. mission 17 — hai con lợn: WIN (mat mot con van thang)');
{
  const W = makeWorld();
  const spot = W.K.resolveSpot('longbien');
  const st = begin(W, 'ch4_pigs', spot);
  ok(st.dest.x === 699 && st.dest.z === -279, 'diem den = hangda (699,-279)');
  ok(st.alive === 2 && st.onBoard[0] && st.onBoard[1], '2 con lợn len xe');
  ok(W.beacons.length === 1 && W.beacons[0].x === 699, 'beacon tro toi hangda');
  setRide(W, true);
  driveTo(W, 1160, -160, 5);
  st.waveT = 0;
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.wave === true && hasToast(W, 'quẫy'), 'dot quẫy bat dau (wave=true)');
  // đi đúng: chậm + thẳng => lợn KHÔNG quẫy thêm
  for (let i = 0; i < 5; i++) W.cur.tick(0.1, st, W.def, W.K);
  ok(st.s[0] === 0 && st.s[1] === 0 && st.alive === 2, 'dot quẫy ma cham/thang: strugger=0, khong con nao bay');
  st.waveLeft = 0.05;
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.wave === false, 'het dot quẫy');
  // chạy êm: không con nào tự nhảy
  for (let i = 0; i < 40; i++) W.cur.tick(0.1, st, W.def, W.K);
  ok(st.alive === 2, 'chay em => khong con nao tu nhay');
  st.wave = true; st.waveLeft = 9; st.s[1] = 0.999; driveTo(W, 1100, -160, 12);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.alive === 1 && st.onBoard[1] === false, 'phong nhanh luc quay => pig #2 nhay (alive=1)');
  st.wave = false; st.waveT = 9;
  ok(st.pigs[1].parent === W.scene, 'pig #2 duoc reparent vao scene (khong con trong rack)');
  ok(hasToast(W, 'lợn số 2'), 'toast cho pig #2');
  driveTo(W, 699 + 5, -279, 5);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === 'win' && W.succeedOpts === undefined, 'con lai 1 con + den hangda => VAN THANG, ket mac dinh');
  const mineSnap = st.mine.slice();
  W.cur.end(st, W.def, W.K);
  ok(W.veh.group.children.length === 0 && mineSnap.every((o) => o.parent === null), 'end(): rack goi khoi xe');
  ok(st.pigs.every((p) => p.parent === null), 'end(): ca 2 con lợn da goi khoi scene');
}

section('2a. mission 17 — giao du ca hai con');
{
  const W = makeWorld();
  const st = begin(W, 'ch4_pigs', W.K.resolveSpot('longbien'));
  setRide(W, true);
  driveTo(W, 699 + 5, -279, 5);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === 'win' && st.alive === 2 && W.succeedOpts && W.succeedOpts.success[0].vi.includes('đủ hai con') && W.succeedOpts.captions.length === 3, 'du 2 con => ket rieng');
  W.cur.end(st, W.def, W.K);
}

section('2b. mission 17 — LOE (mat ca hai con)');
{
  const W = makeWorld();
  const st = begin(W, 'ch4_pigs', W.K.resolveSpot('longbien'));
  setRide(W, true);
  driveTo(W, 1160, -160, 12); // nhanh => bad condition
  st.waveT = 0;
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.wave === true, 'dot quẫy bat dau');
  ticks(W, 60); // giu toc do 12 => ca hai con deu dat 1.0
  ok(W.result === 'lose' && st.alive === 0, 'khong giam toc khi quẫy => mat ca 2 con => LOSE');
  ok(hasToast(W, 'quẫy đứt dây'), 'toast con猪 quay dut day');
  W.cur.end(st, W.def, W.K);
  ok(st.pigs.every((p) => p.parent === null) && st.mine.length === 0, 'end() sau khi thua: don sach');
}

// ==================================================================
section('3. mission 18 — bánh cưới ba tầng: WIN + on ga chi anh huong khi nhanh');
{
  const W = makeWorld();
  // Spot dat dung node A(600,-300) cua roads fixture. start/dest cung node
  // => roadRoute null => fallback duong thang: section nay kiem co che on ga;
  // con duong that + khoang cach >= 12 m de section 3c.
  const spot = { x: 600, z: -300, name: 'diem test on ga' };
  const st = begin(W, 'ch4_cake', spot);
  ok(st.holes.length === 7, '7 on ga duoc dat lam prop');
  ok(st.holes.every((h) => Number.isFinite(h.x) && Number.isFinite(h.z)), 'toa do on ga hop le (dry, huong duong)');
  ok(W.beacons.length === 1, 'beacon den nha hàng');
  setRide(W, true);
  driveTo(W, spot.x, spot.z, 5);
  ticks(W, 5);
  ok(st.stab === 1 && st.tiers === 0, 'di cham dau tien: stab nguyen ven');
  // traverser on ga CHAM => khong mat gi
  driveTo(W, st.holes[0].x, st.holes[0].z, 5);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.stab === 1 && st.tiers === 0, 'qua on ga cham (spd 5): stab KHONG doi');
  // traverser on ga NHANH => mat stab
  driveTo(W, st.holes[1].x, st.holes[1].z, 10);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(Math.abs(st.stab - 0.66) < 1e-9 && st.tiers === 1, 'qua on ga nhanh (spd 10): stab -0.34, 1 tầng nghiêng');
  ok(hasToast(W, 'Xóc!'), 'toast bịch');
  // WIN
  driveTo(W, st.dest.x + 5, st.dest.z, 5);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === 'win', 'den nha hàng => WIN');
  W.cur.end(st, W.def, W.K);
  ok(W.veh.group.children.length === 0 && st.mine.length === 0, 'end(): bánh + on ga don sach');
}

section('3b. mission 18 — LOE (stab ve 0) + impact loss');
{
  const W = makeWorld();
  const st = begin(W, 'ch4_cake', { x: 600, z: -300, name: 'diem test on ga' });
  setRide(W, true);
  for (let k = 0; k < 3; k++) {
    st.holes[0].cool = 0;
    driveTo(W, st.holes[0].x, st.holes[0].z, 10);
    W.cur.tick(0.1, st, W.def, W.K);
    if (W.result) break;
  }
  ok(W.result === 'lose' && st.stab === 0 && st.tiers === 3, '3 lan qua on ga nhanh => stab 0 => LOE (ba tang thanh mot)');
  W.cur.end(st, W.def, W.K);
  // impact loss — SUA_Q3_V2 muc 44: event va chạm THẬT luôn kèm speed
  // (applyImpact return sớm khi speed <= 1.0, không bao giờ ghi impact vô
  // danh) nên W2 bơm impact đầy đủ trường như game ghi thật.
  const W2 = makeWorld();
  const st2 = begin(W2, 'ch4_cake', { x: 600, z: -300, name: 'diem test on ga' });
  setRide(W2, true);
  W2.ctx.state.impact = { t: 3, speed: 9, x: 0, z: 0, kind: 'car' };
  W2.cur.tick(0.1, st2, W2.def, W2.K);
  ok(Math.abs(st2.stab - 0.85) < 1e-9, 'va cham: stab -0.15');
  W2.cur.end(st2, W2.def, W2.K);
  // SUA_Q3_V2 muc 44: dead band — va chạm trong dải (1.0, minImp 1.5) là tiếp
  // xúc tự do: tiêu thụ imp.t nhưng stab/tiers nguyên vẹn (semantics 934d6728).
  const W2b = makeWorld();
  const st2b = begin(W2b, 'ch4_cake', { x: 600, z: -300, name: 'diem test on ga' });
  setRide(W2b, true);
  W2b.ctx.state.impact = { t: 4, speed: 1.2, x: 0, z: 0, kind: 'car' };
  W2b.cur.tick(0.1, st2b, W2b.def, W2b.K);
  ok(st2b.stab === 1 && st2b.tiers === 0, 'va nhe < minImp: free graze, stab nguyen ven');
  W2b.cur.end(st2b, W2b.def, W2b.K);
  // SUA_Q3_V1 muc 2: impact cu khong lam mat on dinh banh
  const W3 = makeWorld();
  W3.ctx.state.impact = { t: 9, speed: 9, x: 0, z: 0, kind: 'car' };
  const st3 = begin(W3, 'ch4_cake', mod.SPOTS.hangbong(W3.city, W3.LAYOUT));
  setRide(W3, true);
  W3.cur.tick(0.1, st3, W3.def, W3.K);
  ok(st3.stab === 1 && st3.tiers === 0, 'impact CU truoc khi begin: stab nguyen ven, khong mat tier');
  W3.ctx.state.impact = { t: 10, speed: 9, x: 0, z: 0, kind: 'car' };
  W3.cur.tick(0.1, st3, W3.def, W3.K);
  ok(Math.abs(st3.stab - 0.85) < 1e-9 && st3.tiers === 1, 'impact MOI: stab -0.15, tiers +1');
  W3.cur.end(st3, W3.def, W3.K);
}

// ==================================================================
section('3c. mission 18 — on ga theo duong that, cách nhau >= 12 m (SUA muc 3)');
{
  // World ri: ho be de nhadahang dung EXACT tai node B(670,-250); spot = A
  // => duong di BFS qua toan chuoi 11 node (~91.09 m, re uon tai M).
  const ang = -0.55, rx = 25, rz = 19;
  const W = makeWorld({ lake: { x: 670 - Math.cos(ang) * rx * 1.18, z: -250 - Math.sin(ang) * rz * 1.18, rx, rz } });
  const st = begin(W, 'ch4_cake', { x: 600, z: -300, name: 'A' });
  ok(st.holes.length === 7, 'duong 91 m du dai de du 7 on ga >= 12 m (khong bi bo on)');
  let minGap = Infinity;
  for (let i = 0; i < st.holes.length; i++) {
    for (let j = i + 1; j < st.holes.length; j++) {
      minGap = Math.min(minGap, Math.hypot(st.holes[i].x - st.holes[j].x, st.holes[i].z - st.holes[j].z));
    }
  }
  ok(minGap >= 12 - 1e-6, 'khong cap on ga nao gan hon 12 m (min gap = ' + minGap.toFixed(2) + ' m)');
  // moi on ga nam sat mot doan duong trong roads (lech ngang lat = 2.6 m)
  const dSeg = (p, a, b) => {
    const dx = b.x - a.x, dz = b.z - a.z;
    const L2 = dx * dx + dz * dz || 1e-9;
    let t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / L2;
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
  };
  const R = W.city.roads;
  const worst = Math.max(...st.holes.map((h) => Math.min(...R.edges.map((e) => dSeg(h, R.nodes[e.a], R.nodes[e.b])))));
  ok(worst <= 2.6 + 0.8, 'moi on ga nam tren duong that (on ga xa segment nhat = ' + worst.toFixed(2) + ' m)');
  // loi snap node cu: nhieu on trung nhau tren cung mot node => lose tuc thi
  const uniq = new Set(st.holes.map((h) => h.x.toFixed(3) + ',' + h.z.toFixed(3)));
  ok(uniq.size === st.holes.length, 'khong co hai on ga trung nhau');
  W.cur.end(st, W.def, W.K);
}

// ==================================================================
section('4. mission 19 — cả nhà: WIN duong dài (4 hanh vi noi tiep)');
{
  const W = makeWorld();
  const spot = mod.SPOTS.nhalan(W.city, W.LAYOUT);
  const st = begin(W, 'ch4_family', spot);
  ok(st.stage === 'ba' && Math.abs(st.time - 430) < 1e-9, 'stage bat dau = ba, 430s');
  ok(st.dest.x === 1410 && st.dest.z === -160, 'den = longBien.x1-10 (1410,-160), snap thuc te ve node 1420,-160');
  setRide(W, true);
  driveTo(W, spot.x, spot.z, 5);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.stage === 'ba', ' chua toi baFrac: khong co hanh vi nao fire');
  ok(W.cur.hud(st, W.def, true).prog.includes('grandma points the wrong way'), 'hud EN m19: ten giai doan ba tieng Anh');
  ok(W.cur.hud(st, W.def, false).prog.includes('bà chỉ sai đường'), 'hud VI m19: van giu tieng Viet');
  // 1) bà chỉ sai đường
  st.prog = st.total * 0.12;
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.stage === 'ba_wrong' && W.talks.length === 1, 'hanh vi 1: ba chi duong sai (talk + beacon sai)');
  ok(W.cur.hud(st, W.def, true).prog.includes("following grandma's (wrong) directions"), 'hud EN m19: ba_wrong name tieng Anh');
  ok(W.beacons[0].color === 0xffb347 && st.wrong, 'beacon chuyen den diem sai cua bà');
  closeTalk(W);
  ok(!W.ctx.state.paused, 'dong talk cua ba');
  // 2) em trai xoay ghi đông — phải chống lái ngược hướng để nó ngồi im
  st.prog = st.total * 0.35;
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.stage === 'em_wait' && W.talks.length === 1, 'ba_wrong resolve => em_wait (frac >= baSkipFrac 0.30)');
  closeTalk(W);
  ticks(W, 25); // cho qua emT
  ok(st.stage === 'em' && W.veh.honkCount >= 1, 'hanh vi 2: em trai xoay ghi dong (stage em, honk goi)');
  const honks0 = W.veh.honkCount;
  driveTo(W, W.player.state.x, W.player.state.z, 5);
  counterEm(W, st, 40); // chong lai ~4s => calm >= 3
  ok(st.stage === 'cho_wait' && st.calm >= 3, 'chong lai 3s => em trai ngu (cho_wait)');
  ok(W.veh.honkCount > honks0, 'còi lap lai trong khi no');
  st.prog = st.total * 0.6; // qua cong choFrac 0.55
  ticks(W, 25);
  ok(st.stage === 'cho' && st.cat && st.cat.parent === W.scene, 'hanh vi 3: chó thay mèo (cat prop xuat hien)');
  // gọi "Cún! Ngồi im!" — chạy chậm gần mèo => chó ngồi im, không mất
  driveTo(W, st.catPt.x, st.catPt.z, 5);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.cat === null && hasToast(W, 'Cún!'), 'goi Cun! gan mèo => chó im, mèo bien');
  ok(st.stage === 'cay_wait', '=> cay_wait');
  st.prog = st.total * 0.8; // qua cong cayFrac 0.75
  ticks(W, 25);
  ok(st.stage === 'cay' && st.leaf.visible === true, 'hanh vi 4: cay quat che duong — phai ga (leaf visible)');
  driveTo(W, W.player.state.x, W.player.state.z, 12); // ga >= caySpd 9
  ticks(W, 80); // leafT = 12 / (1.6 * 0.1) = 75 ticks
  ok(st.stage === 'done' && st.leaf.visible === false, 'giu ga 7.5s => done, leaf an');
  // WIN — đủ cả nhà, không mất chó
  ok(st.dogLost === false, 'chó van tren xe');
  driveTo(W, st.dest.x + 5, st.dest.z, 5);
  W.cur.tick(0.1, st, W.def, W.K);
  ok(W.result === 'win', 'den ben kia cau => WIN');
  // BUG_115325#1: dogLost=false (chó còn trên xe) => succeed trần + joke override, KHÔNG pre-line thiếu chó
  ok(!W.succeedPre && W.succeedOpts && typeof W.succeedOpts.joke === 'string' && W.succeedOpts.joke.includes('Con chó'), 'win khi chó còn nguyên: không pre-line, joke override');
  ok(st.time > 0, 'con thoi gian (' + Math.round(st.time) + 's)');
  W.cur.end(st, W.def, W.K);
  ok(W.veh.group.children.length === 0 && st.mine.length === 0, 'end(): fam don sach');
  ok(st.dog.parent === null, 'end(): chó da goi khoi scene');
}

section('4b. mission 19 — nhanh chó đuổi mèo (van thang) + LOE het gio');
{
  const W = makeWorld();
  const st = begin(W, 'ch4_family', mod.SPOTS.nhalan(W.city, W.LAYOUT));
  setRide(W, true);
  driveTo(W, W.player.state.x, W.player.state.z, 5);
  st.prog = st.total * 0.12; W.cur.tick(0.1, st, W.def, W.K); closeTalk(W);
  st.prog = st.total * 0.35; W.cur.tick(0.1, st, W.def, W.K); closeTalk(W);
  ticks(W, 25); // em
  counterEm(W, st, 40); // chong lai => cho_wait
  st.prog = st.total * 0.6; // qua cong choFrac
  ticks(W, 25); // cho
  ok(st.stage === 'cho', 'den stage cho');
  driveTo(W, st.catPt.x, st.catPt.z, 12); // nhanh => chó nhay xuong duoi mèo
  W.cur.tick(0.1, st, W.def, W.K);
  ok(st.dogLost === true && st.dog.parent === W.scene && st.dogRun, 'chó nhay xuong duoi mèo (dogLost, dogRun)');
  ok(st.cat && st.cat.parent === W.scene, 'meo van tai hienn (lan nay khong goi duoc)');
  driveTo(W, st.dest.x + 5, st.dest.z, 12);
  W.cur.tick(0.1, st, W.def, W.K);
  // BUG_115325#1: dogLost=true (chó bỏ đi) => succeed KÈM pre-line "con chó đâu"
  ok(W.result === 'win' && W.succeedPre && W.succeedPre[0] && W.succeedPre[0].vi.includes('con chó đâu'), 'van THANG du missing chó => pre-line "con chó đâu"');
  W.cur.end(st, W.def, W.K);
  ok(st.dog.parent === null, 'end(): chó da goi');
  // LOE: het gio
  const W2 = makeWorld();
  const st2 = begin(W2, 'ch4_family', mod.SPOTS.nhalan(W2.city, W2.LAYOUT));
  st2.time = 0.05;
  W2.cur.tick(0.1, st2, W2.def, W2.K);
  ok(W2.result === 'lose', 'het gio (time <= 0) => LOSE');
  W2.cur.end(st2, W2.def, W2.K);
}

// ==================================================================
section('5. mission 20 — tron trong chợ: WIN di bo ra loí + vơ cá');
{
  const W = makeWorld({ onFoot: true });
  const spot = mod.SPOTS.doxuan(W.city, W.LAYOUT);
  const st = begin(W, 'ch4_market', spot);
  ok(st.stalls.length === 14, '14sap (13 + sạp cá)');
  ok(st.crowd.length === 7, '7 nguoi trong do doc');
  ok(st.phong.x === 378 && st.phong.z === -330 && st.phong.dir === -1 && Math.abs(st.phong.h + Math.PI / 2) < 1e-9,
    'anh Phong dau chay o DONG (ax+26), huong tay vao giua chợ (item 16)');
  ok(st.exit.x === 398 && st.exit.z === -330, 'loí ra = ax+46');
  ok(W.beacons[0].color === 0x8aff6a, 'beacon xanh toi loí ra');
  ok(st.fishPt.x > spot.x + 4 && Math.abs(st.fishPt.z - spot.z) > 3,
    'sap ca nam ve PHIA dong duong di (ax+8, item 16)');
  // item 16: exit gate — tới lối ra mà anh Phong còn gần (< exitGuardR=30) thì chưa thoát
  driveTo(W, 398, -330, 0);
  W.cur.tick(0.05, st, W.def, W.K);
  ok(W.result === null, 'den loí ra ma anh Phong con gan => CHUA thang (exit gate, item 16)');
  ok(hasToast(W, 'Anh Phong đang đứng ngay lối ra'), 'toast bao cho cho lai o loi ra (item 16)');
  ok(W.cur.hud(st, W.def, false).prog.includes('chờ anh Phong ra xa lối ra'),
    'hud noi ro ly do chua thoat duoc (item 16)');
  st.phong.x = 300; // anh đi xa rồi
  W.cur.tick(0.05, st, W.def, W.K);
  ok(W.result === 'win', 'anh Phong ra xa hon 30m => den loí ra < 9m => WIN');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0 && st.fish.parent === null, 'end(): sạp + cá don sach');
  // vơ cá bang phim E
  const W2 = makeWorld({ onFoot: true });
  const st2 = begin(W2, 'ch4_market', mod.SPOTS.doxuan(W2.city, W2.LAYOUT));
  ok(W2.cur.key({ code: 'KeyX' }, st2, W2.def, W2.K) === false, 'key sai code => false');
  driveTo(W2, 400, -300, 0);
  ok(W2.cur.key({ code: 'KeyE' }, st2, W2.def, W2.K) === false, 'E xa sạp ca => false');
  driveTo(W2, st2.fishPt.x, st2.fishPt.z, 0);
  ok(W2.cur.key({ code: 'KeyE' }, st2, W2.def, W2.K) === true, 'E can sạp ca => grab (true)');
  ok(st2.hasFish && st2.fish.parent === W2.player.group, 'ca thuoc tay player (player.group)');
  ok(W2.cur.key({ code: 'KeyE' }, st2, W2.def, W2.K) === false, 'da co ca => E khong grab nua');
  W2.cur.end(st2, W2.def, W2.K);
  ok(st2.fish.parent === null, 'end(): ca goi khoi tay player');
  // tu dong vơ khi tick gan sạp
  const W3 = makeWorld({ onFoot: true });
  const st3 = begin(W3, 'ch4_market', mod.SPOTS.doxuan(W3.city, W3.LAYOUT));
  driveTo(W3, st3.fishPt.x, st3.fishPt.z, 2);
  W3.cur.tick(0.05, st3, W3.def, W3.K);
  ok(st3.hasFish === true, 'tick gan sạp ca => tu dong vơ');
  W3.cur.end(st3, W3.def, W3.K);
}

section('5b. mission 20 — anh Phong nhìn thấy: choices + che bang sạp/do doc');
{
  // a) bị nhìn (khong cá) => 3 choices; chon sai => miss 1
  const W = makeWorld({ onFoot: true });
  const st = begin(W, 'ch4_market', mod.SPOTS.doxuan(W.city, W.LAYOUT));
  driveTo(W, 336, -330, 0);
  st.spotCool = 0;
  st.phong.x = 326; st.phong.z = -330; st.phong.h = Math.PI / 2; st.phong.pauseT = 10;
  W.cur.tick(0.05, st, W.def, W.K);
  ok(W.talks.length === 1 && st.talking === true, 'trong tuc Giac anh Phong => encounter (talk, talking)');
  const t = W.talks[0];
  ok(t.lines[0].sp === 'Anh Phong' && t.o.choices && t.o.choices.length === 3, 'Phong + 3_lua chon');
  ok(t.lines[1].vi.includes('mồ hôi'), 'khong cá: parenthetical "mồ hôi"');
  ok(t.o.choices[0].vi.includes('tay không'), 'khong cá: choice 0 = giơ tay trống không');
  closeTalk(W, 0); // chon "em đi chợ" nhung tay trong => miss
  ok(W.talks.length === 1 && W.talks[0].lines[0].vi.includes('cũng không mang tiền'), 'choice 0 khong cá => loi chong che sai (ghi sổ)');
  closeTalk(W);
  ok(st.miss === 1 && W.result === null, 'miss = 1, chua thua');
  ok(hasToast(W, 'Bị bắt quả tang! (1/3)'), 'toast busted (1/3)');
  ok(st.spotCool === 8, 'sau khi bị bắt: spotCool = 8 (co thoi gian chay)');
  W.cur.end(st, W.def, W.K);

  // b) có cá + choice 0 => DUONG, khong miss
  const W2 = makeWorld({ onFoot: true });
  const st2 = begin(W2, 'ch4_market', mod.SPOTS.doxuan(W2.city, W2.LAYOUT));
  driveTo(W2, st2.fishPt.x, st2.fishPt.z, 2);
  W2.cur.tick(0.05, st2, W2.def, W2.K); // vơ cá
  ok(st2.hasFish, 'da vơ cá');
  driveTo(W2, 336, -330, 0);
  st2.spotCool = 0;
  st2.phong.x = 326; st2.phong.z = -330; st2.phong.h = Math.PI / 2; st2.phong.pauseT = 10;
  W2.cur.tick(0.05, st2, W2.def, W2.K);
  ok(W2.talks.length === 1 && W2.talks[0].lines[1].vi.includes('con cá'), 'co cá: parenthetical "con cá"');
  ok(W2.talks[0].o.choices[0].vi.includes('Giơ con cá lên'), 'co cá: choice 0 = giơ con cá');
  closeTalk(W2, 0);
  ok(W2.talks.length === 1 && W2.talks[0].lines[0].vi.includes('Cá này ươn'), 'duong: Phong "Cá này ươn." (verbatim)');
  ok(W2.talks[0].lines[2].vi.includes('Cầm rồi thì trả tiền nhé cháu!'), 'duong: bà bán cá "Cầm rồi thì trả tiền nhé cháu!"');
  closeTalk(W2);
  ok(st2.miss === 0 && st2.phongLeave === 6 && st2.spotCool === 8, 'duong => khong miss, Phong bo di 6s');
  W2.cur.end(st2, W2.def, W2.K);

  // c) sạp che Sight: cung vi tri, xa hon => bi bắt; gan sạp sau lut Phong => an toan
  const W3 = makeWorld({ onFoot: true });
  const st3 = begin(W3, 'ch4_market', mod.SPOTS.doxuan(W3.city, W3.LAYOUT));
  st3.spotCool = 0;
  st3.phong.x = 352; st3.phong.z = -330; st3.phong.h = 0; st3.phong.pauseT = 10; // nhìn +z, dung lut sạp
  driveTo(W3, 352, -322, 0); // sau lut sạp (352,-324.5)
  W3.cur.tick(0.05, st3, W3.def, W3.K);
  ok(W3.talks.length === 0, 'sap chan sight: dung sau lut sạp => KHONG bi bắt');
  driveTo(W3, 352, -327.5, 0); // truoc khi vuot qua sạp
  st3.spotCool = 0;
  W3.cur.tick(0.05, st3, W3.def, W3.K);
  ok(W3.talks.length === 1, 'cung huong nhìn, chua qua sạp => bi bắt (sạp la thu che THAT)');
  W3.cur.end(st3, W3.def, W3.K);

  // d) đám đông che: đứng gần crowd => an; keo crowd di => bi bắt
  const W4 = makeWorld({ onFoot: true });
  const st4 = begin(W4, 'ch4_market', mod.SPOTS.doxuan(W4.city, W4.LAYOUT));
  driveTo(W4, 336, -330, 0);
  st4.spotCool = 0;
  st4.phong.x = 326; st4.phong.z = -330; st4.phong.h = Math.PI / 2; st4.phong.pauseT = 10;
  st4.crowd[1].x = 337; st4.crowd[1].z = -330; // đứng len canh player
  W4.cur.tick(0.05, st4, W4.def, W4.K);
  ok(W4.talks.length === 0, 'lan vao do doc (< 3.6m) => KHONG bi nhìn thay');
  st4.crowd[1].x = 500; st4.crowd[1].z = -500; // keo crowd di
  st4.spotCool = 0;
  W4.cur.tick(0.05, st4, W4.def, W4.K);
  ok(W4.talks.length === 1, 'do doc di roi => bi nhìn thay (crowd la thu che THAT)');
  W4.cur.end(st4, W4.def, W4.K);
}

section('5c. mission 20 — LOE: 3 lan bi bắt');
{
  const W = makeWorld({ onFoot: true });
  const st = begin(W, 'ch4_market', mod.SPOTS.doxuan(W.city, W.LAYOUT));
  for (let k = 0; k < 3; k++) {
    driveTo(W, 336, -330, 0);
    st.spotCool = 0;
    st.phong.x = 326; st.phong.z = -330; st.phong.h = Math.PI / 2; st.phong.pauseT = 10;
    W.cur.tick(0.05, st, W.def, W.K);
    if (W.result) break;
    closeTalk(W, 2); // im lang buoc tiep => sai
    closeTalk(W);
    // lan 1-2: chua thua; lan 3: fail ngay trong after()
    ok(st.miss === k + 1 && (k < 2 ? W.result === null : W.result === 'lose'),
      'lan ' + (k + 1) + ': miss ' + st.miss + '/3' + (k < 2 ? ', chua thua' : ', LOSE ngay'));
  }
  ok(W.result === 'lose' && st.miss === 3, '3 lan bi bắt => LOSE');
  ok(hasToast(W, 'Bị bắt quả tang! (2/3)'), 'toast busted xuat hien');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi thua: don sach');
}

section('5e. mission 20 — item 16: vao giua chợ bi phát hien dau tien + miss => Phong quay dau + can tuần tra ax+38');
{
  // a) voi vi tri MAC DINH (Phong o phia dong, mat vao giua chợ): nguoi chơi
  //    buoc vao huong nhìn cua anh => gap lai trong vai va gi, KHONG the di thang
  const W = makeWorld({ onFoot: true });
  const st = begin(W, 'ch4_market', mod.SPOTS.doxuan(W.city, W.LAYOUT));
  for (const c of st.crowd) { c.x = 500; c.z = -500; } // keo do doc di xa => khong che giup
  driveTo(W, 366, -330, 0); // 12 m ve TAY Phong, dung tren truc nhìn cua anh
  st.spotCool = 0;
  W.cur.tick(0.05, st, W.def, W.K);
  ok(W.talks.length === 1 && st.talking === true, 'mac dinh: di vao truc nhìn Phong => bi bắt gap (item 16)');
  closeTalk(W, 2); // im lang => sai
  closeTalk(W);
  ok(st.miss === 1 && W.result === null, 'miss 1/3, chua thua');
  ok(st.phong.dir === 1, 'sau khi bi bắt, Phong quay dau ve PHIA DONG (huong loi ra) (item 16)');
  W.cur.end(st, W.def, W.K);

  // b) can tuần tra phia dong = ax+38 (truoc day ax+26): anh bao hut ca tiếp cận lối ra
  const W2 = makeWorld({ onFoot: true });
  const st2 = begin(W2, 'ch4_market', mod.SPOTS.doxuan(W2.city, W2.LAYOUT));
  st2.phong.x = 391; st2.phong.dir = 1; st2.phong.pauseT = 0; st2.spotCool = 99;
  W2.cur.tick(0.05, st2, W2.def, W2.K);
  ok(st2.phong.x === 390 && st2.phong.dir === -1 && st2.phong.pauseT > 0,
    'quay dau tai can dong ax+38=390 (item 16)');
  W2.cur.end(st2, W2.def, W2.K);
}

section('5d. mission 20 — SUA_Q3_V2: lối ra phải đi bộ (ngồi xe không tính) + exit khong trung node cua nguoi giao');
{
  // a) Ngồi xe tới đúng lối ra: KHÔNG thắng, có nhắc xuống xe (cooldown 3 s, không spam).
  const W = makeWorld({}); // mặc định: đang cưỡi xe (onFoot=false + vehicle)
  const st = begin(W, 'ch4_market', mod.SPOTS.doxuan(W.city, W.LAYOUT));
  ok(!W.player.state.onFoot && !!W.player.state.vehicle, 'the gioi test mac dinh: dang ngoi xe');
  driveTo(W, st.exit.x, st.exit.z, 0);
  W.cur.tick(0.05, st, W.def, W.K);
  ok(W.result === null, 'ngoi xe toi luoi ra => khong tinh (chua thang)');
  ok(hasToast(W, 'Xuống xe rồi mới được tính'), 'toast nhac xuong xe');
  for (let i = 0; i < 20; i++) W.cur.tick(0.05, st, W.def, W.K); // +1 s trong cooldown
  ok(W.toasts.filter((t) => t.vi.includes('Xuống xe rồi mới được tính')).length === 1, 'nag cooldown 3 s => khong spam');
  ok(W.result === null, 'van chua thang khi con ngoi xe');
  setRide(W, false); // xuong xe: onFoot = true
  st.phong.x = 300; // item 16: anh Phong di xa loi ra => cong mo (test nay khong lien quan gate)
  W.cur.tick(0.05, st, W.def, W.K);
  ok(W.result === 'win', 'xuong xe tai luoi ra => WIN');
  W.cur.end(st, W.def, W.K);

  // b) snapPoint thuc te dop ve node gan nhat: candidate 46 m ve dong trung dung node
  //    cua spot (khoang cách node > 46 m) => module phải đẩy tới khi khác node.
  //    roads: W(240) — spot(352) — E(470) cung truc z=-330; spacing 112-118 m.
  const WR = makeWorld({
    onFoot: true,
    nodeSnap: true,
    roads: {
      nodes: [
        { x: 240, z: -330, type: 'p' },
        { x: 352, z: -330, type: 'p' }, // dung vi tri spot — resolveSpot dat nguoi giao tren node
        { x: 470, z: -330, type: 'p' },
      ],
      edges: [
        { a: 0, b: 1, kind: 'street', w: 7 },
        { a: 1, b: 2, kind: 'street', w: 7 },
      ],
    },
  });
  const spot = mod.SPOTS.doxuan(WR.city, WR.LAYOUT);
  const stR = begin(WR, 'ch4_market', spot);
  // 398 dop ve node 352 (trung spot) => day: 408 van 352, 418 => 470
  ok(stR.exit.x === 470 && stR.exit.z === -330, 'exit bi day ve dong toi node khac (470,-330)');
  ok(stR.exit.x !== spot.x || stR.exit.z !== spot.z, 'exit != cho nguoi giao (khac node)');
  ok(WR.beacons.length === 1 && WR.beacons[0].x === 470 && WR.beacons[0].z === -330, 'beacon nam o exit moi');
  driveTo(WR, 470, -330, 0);
  WR.cur.tick(0.05, stR, WR.def, WR.K);
  ok(WR.result === 'win', 'di bo toi exit da day => WIN van hoat dong');
  WR.cur.end(stR, WR.def, WR.K);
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
if (fail > 0) { console.log('KET QUOA: FAIL'); process.exit(1); }
console.log('KET QUAA: ALL PASS');
process.exit(0);