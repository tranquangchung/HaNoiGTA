// tools/story_ch6_smoke.mjs
// Smoke test Chương 6 (nhiệm vụ 26–30) chạy headless, KHÔNG cần trình duyệt:
// fake K (toolkit) + fake THREE; gọi thẳng code thật trong src/addons/story_ch6.js.
// Mỗi nhiệm vụ: init -> tick -> thắng, + ít nhất 1 nhánh thua, + kiểm tra dọn dẹp end().
// Chạy: node tools/story_ch6_smoke.mjs   (node >= 16, không dependency)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const srcPath = path.join(__dir, '..', 'src', 'addons', 'story_ch6.js');
const src = readFileSync(srcPath, 'utf8');

// ------------------------------------------------------------------ fake THREE
const ALL_GEO = [];
const ALL_MAT = [];
function v3(x = 0, y = 0, z = 0) {
  // setScalar: có trong Vector3 thật — story_ch6 dùng cho bó rau trên ghi đông
  return { x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; },
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; } };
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
  const W = { toasts: [], result: null, succeedPre: undefined, succeedOpts: undefined, beacons: [], props: [], talks: [], active: true };
  const scene = new Group();
  const city = {
    pois: {
      oqCenter: { x: 599, z: -339 },
      marketSpots: [[352, -330], [610, -58], [878, -330], [610, -622], [450, -462], [760, -202]],
      longBien: { x0: 900, x1: 1420, z: -160 },
      start: { x: 600, z: -300 },
    },
    groundY: () => 0,
    waterAt: () => false,
    roads: (() => {
      const A = { x: 600, z: -300 }, B = { x: 670, z: -250 }, M = { x: 626.3, z: -262.8 };
      const nodes = [{ ...A, type: 'p' }];
      for (const t of [0.2, 0.4, 0.6, 0.8]) nodes.push({ x: A.x + (M.x - A.x) * t, z: A.z + (M.z - A.z) * t, type: 'p' });
      nodes.push({ ...M, type: 'p' });
      for (const t of [0.2, 0.4, 0.6, 0.8]) nodes.push({ x: M.x + (B.x - M.x) * t, z: M.z + (B.x - M.z) * t, type: 'p' });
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
    state: { x: opts.px ?? 400, z: opts.pz ?? -300, heading: 0, speed: opts.vspeed ?? 0, onFoot: !!opts.onFoot, vehicle: opts.noVeh ? null : veh, dead: false, money: opts.money ?? 500000 },
    money: opts.money ?? 500000,
    teleport: (x, z, hd) => {
      W.teleports = (W.teleports || 0) + 1;
      player.state.x = x; player.state.z = z; player.state.heading = hd || 0;
      if (player.state.vehicle) { veh.state.x = x; veh.state.z = z; veh.state.heading = hd || 0; }
    },
  };
  const ctx = { THREE: FakeTHREE, scene, city, player, state: { paused: false, lang: 'vi', impact: null } };
  Object.assign(W, { ctx, scene, city, LAYOUT, KIT, veh, player });
  const SPOT_MAP = {
    hangbo: { x: 529, z: -249, name: 'Hang Bo' },
    hangda: { x: 699, z: -279, name: 'Hang Da' },
    longbien: { x: 1160, z: -160, name: 'Long Bien' },
    hangdao: { x: 719, z: -399, name: 'shop áo Lan — Hàng Đào' },
    hangbai: { x: 503.5, z: -444.2, name: 'quán net Hàng Bồ' },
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
    makePoliceCar: () => new Group(),
    setBeacon: (list) => { W.beacons = list || []; },
    talk: (lines, o) => { W.talks.push({ lines: lines || [], o: o || {} }); ctx.state.paused = true; },
    addMoney: (n) => { W.money = (W.money || 0) + n; player.state.money = (player.state.money || 0) + n; },
    hoso: (vi, en, kind) => { W.hoso = W.hoso || []; W.hoso.push({ vi, en, kind: kind || 'story' }); },
    succeed: (pre, opts) => { W.result = 'win'; W.succeedPre = pre; W.succeedOpts = opts; W.active = false; },
    fail: (lines) => { W.result = 'lose'; W.failLines = lines || null; W.active = false; },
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
const KEY = (code) => ({ code, repeat: false });
// ghim Math.random de test dinh (shuffle dieu kien dinh)
function withRandom(v, fn) {
  const orig = Math.random;
  Math.random = () => v;
  try { fn(); } finally { Math.random = orig; }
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
  console.error('FAIL: story_ch6.js co import — hop dong CHUNG.md yeu cau zero-import');
  process.exit(1);
}
const mod = await import('data:text/javascript;base64,' + Buffer.from(src, 'utf8').toString('base64'));

const defOf = (type) => mod.CHAPTER.missions.find((m) => m.type === type);
function begin(W, type, spot) {
  const def = defOf(type);
  const st = { t: 0 };
  W.def = def; W.st = st;
  // Khung that (story.js curUpd) tu cong st.t += h TRUOC khi goi tick —
  // module khong tu cong st.t nua; test phai gia lap dung dieu do.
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
  ok(C.id === 6, 'CHAPTER.id === 6');
  ok(C.title === 'Chương 6 — Lan lên sóng', 'title dung: ' + C.title);
  ok(C.quote === 'Shop em mới thành công mỗi cái biển hiệu thôi anh ạ.', 'quote dung (KICH_BAN_50)');
  const wantIds = ['ch6m26', 'ch6m27', 'ch6m28', 'ch6m29', 'ch6m30'];
  const wantTitles = ['Live đầu tiên', 'Tự ship đơn', 'Bom hàng', 'Trốn học', 'Về trước mẹ'];
  ok(C.missions.length === wantIds.length, 'so nhiem vu hien tai: ' + C.missions.length + ' (mong ' + wantIds.length + ')');
  C.missions.forEach((m, i) => {
    const n = 26 + i;
    ok(m.id === wantIds[i] && m.num === n && m.title === wantTitles[i], 'mission ' + n + ': id/num/title dung');
    ok(typeof m.reward === 'number' && m.reward > 0, 'mission ' + m.num + ' co reward > 0');
    ok(m.params && typeof m.params === 'object', 'mission ' + m.num + ' co params');
    ok(m.giver && typeof m.giver.spot === 'string' && m.giver.name && m.giver.short && m.giver.where && m.giver.where.vi && m.giver.where.en && m.giver.objVi && m.giver.objEn,
      'mission ' + m.num + ' giver day du (name/short/where vi+en/spot/objVi/objEn)');
    ok(Array.isArray(m.intro) && m.intro.length > 0 && m.objective && m.objective.vi && m.objective.en, 'mission ' + m.num + ' co intro/objective vi+en');
    ok(Array.isArray(m.success) && Array.isArray(m.fail) && typeof m.joke === 'string' && m.joke.length > 0, 'mission ' + m.num + ' co success/fail/joke');
    ok(Array.isArray(m.captions) && m.captions.length === 3 &&
      m.captions.every((c) => c.text && Array.isArray(c.comments) && c.comments.length === 1 && c.comments[0].user && c.comments[0].text),
      'mission ' + m.num + ': 3 caption dung struct CAP');
    ok(!!mod.TYPES[m.type] && ['init', 'tick', 'hud', 'key', 'end'].every((k) => typeof mod.TYPES[m.type][k] === 'function'),
      'mission ' + m.num + ': type ' + m.type + ' du 5 ham');
    // tieng Viet chuan (DOT2 #8): khong dung "nha/nghen/gium/hong" cuoi cau trong thoai
    const allLines = [].concat(m.intro, m.success, m.fail, [m.joke]).map((x) => (typeof x === 'string' ? x : x.vi || ''));
    if (m.objective) allLines.push(m.objective.vi);
    const bad = allLines.filter((s) => /(^|[\s—])(nha|nghen|gium|hong)[.?!\s]*$/.test(s.trim()));
    ok(bad.length === 0, 'mission ' + m.num + ': khong "nha/nghen/gium/hong" cuoi cau' + (bad.length ? ' — ' + bad[0] : ''));
  });
  // joke/caption verbatim (chong drift so voi KICH_BAN_50) — kiem theo so nhiem vu da co
  const byNum = (n) => C.missions.find((m) => m.num === n);
  const j26 = byNum(26);
  if (j26) {
    ok(j26.joke === 'Live cả tối, bán được đúng một đơn. Tỉ lệ này đại gia cũng phải nể.', 'joke 26');
    ok(j26.captions[0].text === 'Live 3 tiếng, bán được 1 đơn. Trong đám người xem có 3 máy là của mẹ Lan.' &&
      j26.captions[0].comments[0].user === '@lan_shop' && j26.captions[0].comments[0].text === 'mẹ em mua 2 áo rồi đấy 😂', 'caption 26.1 verbatim');
    ok(j26.captions[1].text === 'Chốt đơn cho em với cả nhà ơi 🔥 (cả nhà có mỗi mẹ)' &&
      j26.captions[1].comments[0].user === '@khach_dem' && j26.captions[1].comments[0].text === 'ship không anh', 'caption 26.2 verbatim');
    ok(j26.captions[2].text === 'Bán hàng online dễ lắm. Khó là có người mua.' &&
      j26.captions[2].comments[0].user === '@lan_shop' && j26.captions[2].comments[0].text === 'mai live tiếp', 'caption 26.3 verbatim');
    ok(j26.giver.spot === 'hangdao', 'mission 26 giver ở shop áo Lan — Hàng Đào');
  }
  const j27 = byNum(27);
  if (j27) {
    ok(j27.joke === 'Shipper không sợ mưa, không sợ nắng. Chỉ sợ "5 phút nữa em xuống".', 'joke 27');
    ok(j27.captions[0].text === 'Shipper không sợ mưa, không sợ nắng. Chỉ sợ "5 phút nữa em xuống".' &&
      j27.captions[0].comments[0].user === '@khach_hangdao' && j27.captions[0].comments[0].text === 'anh chờ 30 phút không cáu, chắc tại không có tiền đi đâu 😆', 'caption 27.1 verbatim');
    ok(j27.captions[1].text === 'Phố này có 7 cây bàng. Tôi biết cả 7.' &&
      j27.captions[1].comments[0].user === '@ba_banxoi' && j27.captions[1].comments[0].text === 'xôi không cháu', 'caption 27.2 verbatim');
    ok(j27.captions[2].text === 'Giao 5 đơn, 5 kiểu khách, 0 tiền bo.' &&
      j27.captions[2].comments[0].user === '@lan_shop' && j27.captions[2].comments[0].text === 'em tặng anh 1 cái like 👍', 'caption 27.3 verbatim');
    ok(j27.giver.spot === 'hangdao', 'mission 27 giver cũng ở shop Lan (ship thay sau live)');
    const P = j27.params;
    // VIEC 2026-12-28: bo 10 don, con 5 don — moi don mot kieu khach khac nhau
    ok(P.total === 5 && P.timer === 300 && P.dropR > 0, 'params: 5 đơn, 5 phút, bán kính giao ' + P.dropR + 'm');
    ok(Array.isArray(P.kinds) && P.kinds.length === 5 && new Set(P.kinds).size === 5,
      'params: 5 kiểu khách khác nhau [' + P.kinds.join(',') + ']');
    ok(P.ringAngles.length === 5 && P.ringRadii.length === 5, 'params: 5 góc + 5 bán kính vòng giao hàng');
    ok(P.fragR > 0 && P.fragSpd > 0 && P.dogR > 0 && P.dogSpd > 0 && P.dogBiteT > 0 && P.dogPen > 0 && P.hagR > 0,
      'params: đủ số cho hàng dễ vỡ / chó đuổi / mặc cả');
    ok(Array.isArray(P.hagChoices) && P.hagChoices.length === 3 &&
      P.hagChoices.every((c) => c.vi && c.tag) && new Set(P.hagChoices.map((c) => c.tag)).size === 3,
      'params: 3 lựa chọn mặc cả, tag khác nhau');
    ok(/5 đơn/.test(j27.objective.vi) && /5 orders/.test(j27.objective.en), 'objective nói rõ 5 đơn (vi+en)');
    // DOT2 #4: cac diem giao phai khac nhau va xa nguoi giao (khong trung lap khi snap)
    const Wj = makeWorld();
    const spotj = mod.SPOTS.hangdao(Wj.city, Wj.LAYOUT);
    const oc = Wj.city.pois.oqCenter;
    const ptsj = P.ringAngles.map((a, i) => {
      const r = P.ringRadii[i];
      const d = Wj.K.dryPoint(oc.x + Math.cos(a) * r, oc.z + Math.sin(a) * r);
      return Wj.K.snapPoint(d.x, d.z);
    });
    let minPair = Infinity, minGiver = Infinity;
    for (let i = 0; i < ptsj.length; i++) {
      minGiver = Math.min(minGiver, Math.hypot(ptsj[i].x - spotj.x, ptsj[i].z - spotj.z));
      for (let j = i + 1; j < ptsj.length; j++) minPair = Math.min(minPair, Math.hypot(ptsj[i].x - ptsj[j].x, ptsj[i].z - ptsj[j].z));
    }
    ok(minPair >= 60, '5 diem giao song song toi thieu 60m (thuc te ' + minPair.toFixed(0) + 'm)');
    ok(minGiver >= 60, 'moi diem giao cach giver toi thieu 60m (thuc te ' + minGiver.toFixed(0) + 'm)');
  }
  const j28 = byNum(28);
  if (j28) {
    ok(j28.joke === 'Đuổi kịp khách bom hàng, nhưng không đuổi kịp cái giá rẻ hơn 5 nghìn.', 'joke 28');
    ok(j28.captions[0].text === 'Đi tìm khách bom hàng như phim trinh thám. Kết phim: khách mặc áo shop khác 🕵️' &&
      j28.captions[0].comments[0].user === '@lan_shop' && j28.captions[0].comments[0].text === 'ai mua áo size M màu be không ạ 🥲', 'caption 28.1 verbatim');
    ok(j28.captions[1].text === 'Bom hàng là tội ác. Rẻ hơn 5 nghìn cũng vậy.' &&
      j28.captions[1].comments[0].user === '@shop_doithu' && j28.captions[1].comments[0].text === '😏', 'caption 28.2 verbatim');
    ok(j28.captions[2].text === 'Hôm nay hai người mặc áo giống nhau. Một người trả tiền.' &&
      j28.captions[2].comments[0].user === '@khach_bom' && j28.captions[2].comments[0].text === 'em xin lỗi anh 🙏', 'caption 28.3 verbatim');
    ok(j28.giver.spot === 'hangdao', 'mission 28 giver ở shop Lan');
    const P8 = j28.params;
    ok(P8.nbrAngles.length === 1 && P8.clueDxs.length === 1 && P8.nbrR > 0, 'params: chi 1 hang xom (ba ban xoi) + 1 dau moi');
    ok(P8.timer === 300 && P8.chaseT === 120 && P8.catchR === 7 && P8.custSpeed > 0, 'params: 5 phut tong / 2 phut duoi / bat trong 7m');
    ok(P8.hoiT > 0 && P8.hoiT <= 150, 'params: cho hoi qua ' + P8.hoiT + 's khong duoi => khach thoat (thua co ly do)');
    ok(P8.alleyT > 5 && P8.alleyR >= 30 && P8.throwT > 0 && P8.throwD >= 5 && P8.hitR > 0 && P8.hitR < P8.throwD,
      'params: hẻm (' + P8.alleyT + 's, ' + P8.alleyR + 'm) + nem thung (' + P8.throwT + 's, ' + P8.throwD + 'm, hit ' + P8.hitR + 'm)');
    ok(/bà bán xôi/.test(j28.objective.vi) && /ONCE/.test(j28.objective.en) && !/3 người hàng xóm|3 neighbours/.test(j28.objective.vi + j28.objective.en),
      'objective 28: hoi 1 lan, nhac hẻm + nem do');
    // dau moi xa giver; ba ban xoi nam deu quanh giver, khong trung dau moi
    const W8 = makeWorld();
    const sp8 = mod.SPOTS.hangdao(W8.city, W8.LAYOUT);
    const cl8 = P8.clueDxs.map((dx) => {
      const d = W8.K.dryPoint(sp8.x + dx[0], sp8.z + dx[1]);
      return W8.K.snapPoint(d.x, d.z);
    });
    const nb8 = P8.nbrAngles.map((a) => W8.K.dryPoint(sp8.x + Math.cos(a) * P8.nbrR, sp8.z + Math.sin(a) * P8.nbrR));
    const minGiv8 = Math.min(...cl8.map((c) => Math.hypot(c.x - sp8.x, c.z - sp8.z)));
    ok(minGiv8 >= 30, 'dau moi cach giver toi thieu 30m (thuc te ' + minGiv8.toFixed(0) + 'm)');
    ok(Math.abs(Math.hypot(nb8[0].x - sp8.x, nb8[0].z - sp8.z) - P8.nbrR) < 1, 'ba ban xoi cach giver ~' + P8.nbrR + 'm');
    ok(Math.hypot(nb8[0].x - cl8[0].x, nb8[0].z - cl8[0].z) > 20, 'ba ban xoi khong dung san dau moi (khac ' + Math.hypot(nb8[0].x - cl8[0].x, nb8[0].z - cl8[0].z).toFixed(0) + 'm)');
  }
  const j29 = byNum(29);
  if (j29) {
    ok(j29.joke === 'Cô giáo hỏi: "Hôm qua sao em nghỉ học?" Thằng bé đáp: "Dạ, nhà em có việc." Việc đó là trốn mẹ.', 'joke 29');
    ok(j29.captions[0].text === 'Đi tìm một cậu bé trốn học. Cậu bảo đang học Lịch sử, màn hình thì đang bắn nhau.' &&
      j29.captions[0].comments[0].user === '@em_trai_lan' && j29.captions[0].comments[0].text === 'lịch sử có đánh nhau mà anh', 'caption 29.1 verbatim');
    ok(j29.captions[1].text === 'Quán net Hàng Bồ: nghe tiếng dép của mẹ là cả quán im phăng phắc.' &&
      j29.captions[1].comments[0].user === '@me_lan' && j29.captions[1].comments[0].text === 'Bác còn chưa vào tới cửa đấy.', 'caption 29.2 verbatim');
    ok(j29.captions[2].text === 'Nó chơi game cả buổi sáng, thua cả buổi sáng.' &&
      j29.captions[2].comments[0].user === '@chu_quannet' && j29.captions[2].comments[0].text === 'thua mà chưa trả tiền giờ chơi', 'caption 29.3 verbatim');
    ok(j29.giver.spot === 'hangdao', 'mission 29 giver ở shop Lan (canh dat o quan net Hang Bai)');
    const P9 = j29.params;
    ok(P9.momT === 90 && P9.wrongPenalty === 20 && P9.desks === 5 && P9.deskGap === 2.7 && P9.deskR === 1.3,
      'params: 90s / sai ban -20s / 5 ban cach nhau 2.7m / ban kiem 1.3m (VIEC: ban trong quán net vỉa hè)');
    ok(P9.deskR * 2 < P9.deskGap, 'ban kinh 1.3m < nua khoang cach ban => khong the dung giua 2 ban de check ca 2');
    ok(P9.wrongPenalty * (P9.desks - 1) >= P9.momT - 15 && P9.wrongPenalty * P9.desks < P9.momT * 2,
      'brute force 4 ban sai (-80s) an het 90s, nhung van co lo vong 9.5s cho duong di thuan');
    // DOT2 #4: dai ban cach deu deskGap, xa giver Hang Dao
    // VIEC 2026-12-27: ban noi quen net (hang bo theo chiec cua quán, noSnap) —
    // doi chieu theo buildNetCafe: DX = net.x - 5.15, z_i = net.z - 1.35 + (i-2)*gap
    const W9 = makeWorld();
    const sp9 = mod.SPOTS.hangbai(W9.city, W9.LAYOUT);
    const giv9 = mod.SPOTS.hangdao(W9.city, W9.LAYOUT);
    const d9 = [];
    for (let i = 0; i < P9.desks; i++) d9.push({ x: sp9.x - 5.15, z: sp9.z - 1.35 + (i - (P9.desks - 1) / 2) * P9.deskGap });
    let minPair9 = Infinity, minGiv9 = Infinity;
    for (let i = 0; i < d9.length; i++) {
      minGiv9 = Math.min(minGiv9, Math.hypot(d9[i].x - giv9.x, d9[i].z - giv9.z));
      for (let j = i + 1; j < d9.length; j++) minPair9 = Math.min(minPair9, Math.hypot(d9[i].x - d9[j].x, d9[i].z - d9[j].z));
    }
    ok(Math.abs(minPair9 - P9.deskGap) < 1e-9, '5 ban cach deu dung ' + P9.deskGap + 'm (thuc te ' + minPair9 + 'm — lech float ~1e-14)');
    ok(minGiv9 > 150, 'dai ban xa giver Hang Dao (>150m, thuc te ' + minGiv9.toFixed(0) + 'm)');
  }
  const j30 = byNum(30);
  if (j30) {
    ok(j30.joke === 'Mẹ Lan nhìn bó rau rồi hỏi: "Rau này bao nhiêu tiền?" Thằng bé bảo: "Con không biết, anh xe ôm trả." Thế là lộ.', 'joke 30 verbatim');
    ok(j30.captions[0].text === 'Chở một cậu bé đi trốn mẹ. Đường 500 mét mà đi như phim hành động.' &&
      j30.captions[0].comments[0].user === '@me_lan' && j30.captions[0].comments[0].text === 'Cháu đi xe màu gì để bác nhớ mặt?', 'caption 30.1 verbatim');
    ok(j30.captions[1].text === 'Bó rau muống cứu một mạng người 🥬' &&
      j30.captions[1].comments[0].user === '@lan_shop' && j30.captions[1].comments[0].text === 'em trai em cả đời chưa đi chợ bao giờ 😂', 'caption 30.2 verbatim');
    ok(j30.captions[2].text === 'Từ nay ai nhờ chở về nhà, mình hỏi trước: mẹ em có mang chổi không?' &&
      j30.captions[2].comments[0].user === '@em_trai_lan' && j30.captions[2].comments[0].text === 'có ạ', 'caption 30.3 verbatim');
    ok(j30.giver.spot === 'hangbai' && j30.giver.name === 'Em trai Lan' &&
      j30.giver.objVi === 'Tìm em trai Lan — quán net Hàng Bồ (Q để nói chuyện)',
      'mission 30 giver khong doi: de vuong tai quan net Hang Bai');
    ok(j30.type === 'ch6_trontme' && !j30.need && !j30.fee && !j30.needLine, 'mission 30: type ch6_trontme, bo need/fee/needLine');
    ok(j30.reward === 70000, 'mission 30 reward 70000');
    // thoai verbatim (KICH_BAN_50)
    ok(j30.intro.length === 5 &&
      j30.intro[0].vi === 'Lên xe, anh chở về. Mẹ em đâu rồi?' &&
      j30.intro[4].vi === '"Anh ghé mua hộ em bó rau. Mẹ hỏi thì em bảo em đi chợ."', 'intro 30 verbatim (lan dau + cuoi)');
    ok(j30.objective.vi === 'Chở em trai Lan ghé mua bó rau rồi về shop áo Hàng Đào, trước khi mẹ về tới nhà. Mẹ đi xe máy xanh, đầu xe có cái chổi. Thấy mẹ thì rẽ phố khác, để mẹ bám sát là thua.', 'objective 30 verbatim');
    ok(j30.success.length === 4 && j30.success[0].vi === 'Về tới nơi. Hai phút sau mẹ Lan về, thấy con trai đang ngồi nhặt rau.' &&
      j30.success[3].vi === 'Thằng này diễn còn giỏi hơn chơi game.', 'success 30 verbatim (lan dau + cuoi)');
    ok(j30.fail.length === 2 && j30.fail[0].vi === 'Mẹ Lan bắt được rồi. Thằng bé bị xách tai về, còn Minh bị chỉ chổi vào mặt.' &&
      j30.fail[1].vi === 'Cháu chỉ là xe ôm thôi bác ơi!', 'fail 30 verbatim');
    const P = j30.params;
    ok(P.timer === 200 && P.patrol === 5 && P.chase === 8.5 && P.seeR === 24 && P.chaseMax === 12 && P.loseR === 45 && P.hideT === 4 &&
      P.catchR === 5 && P.catchT === 2.5 && P.mapR === 120 && P.honks === 2 && P.vegT === 1.5,
      'params 30: 200s / me 5->8.5 m/s / thay tu 24m / duoi 12s / mat 45m hoac 4s sau che / bat trong 5m qua 2.5s / map 120m / 2 lan ci ga / dung 1.5s mua rau');
    ok(P.chase > P.patrol && P.loseR > P.seeR && P.catchR < P.seeR, 'params 30: me duoi nhanh hon tuan tra, vung thay > vung cut duoi');
  }
  // SPOTS
  ok(typeof mod.SPOTS.hangdao === 'function', 'SPOTS.hangdao la ham');
  const W0 = makeWorld();
  const hs = mod.SPOTS.hangdao(W0.city, W0.LAYOUT);
  ok(Number.isFinite(hs.x) && Number.isFinite(hs.z) && hs.name === 'shop áo Lan — Hàng Đào', 'hangdao so lieu hop le + ten dung');
  // offset tu oqCenter, khong hard-code: doi oqCenter => doi spot
  const W0b = makeWorld();
  W0b.city.pois.oqCenter = { x: 100, z: 200 };
  const hs2 = mod.SPOTS.hangdao(W0b.city, W0b.LAYOUT);
  ok(hs2.x === hs.x - (W0.city.pois.oqCenter.x - 100) && hs2.z === hs.z - (W0.city.pois.oqCenter.z - 200), 'hangdao offset tu oqCenter (doi oqCenter => doi spot)');
  // dinh: goi 2 lan => giong het
  const hs3 = mod.SPOTS.hangdao(W0.city, W0.LAYOUT);
  ok(hs3.x === hs.x && hs3.z === hs.z && hs3.name === hs.name, 'hangdao deterministic (2 lan goi giong nhau)');
  // fallback khi khong co oqCenter
  const W0c = makeWorld();
  W0c.city.pois.oqCenter = null;
  const hs4 = mod.SPOTS.hangdao(W0c.city, W0c.LAYOUT);
  ok(Number.isFinite(hs4.x) && Number.isFinite(hs4.z), 'hangdao co fallback khi thieu oqCenter');
  // hangbai (quan net — canh nhiem vu 29)
  ok(typeof mod.SPOTS.hangbai === 'function', 'SPOTS.hangbai la ham');
  const hb = mod.SPOTS.hangbai(W0.city, W0.LAYOUT);
  ok(Number.isFinite(hb.x) && Number.isFinite(hb.z) && hb.name === 'quán net Hàng Bồ', 'hangbai so lieu hop le + ten dung');
  ok(hb.x === W0.city.pois.oqCenter.x - 95.5 && hb.z === W0.city.pois.oqCenter.z - 105.2, 'hangbai offset -95.5/-105.2 tu oqCenter (cua quán net tren vi ha, khong hard-code)');
  ok(hb.noSnap === true, 'hangbai noSnap — resolveSpot tra dung cua quen net, khong neo ve tim duong');
  const W0d = makeWorld();
  W0d.city.pois.oqCenter = { x: 100, z: 200 };
  const hb2 = mod.SPOTS.hangbai(W0d.city, W0d.LAYOUT);
  ok(Math.abs(hb2.x - (hb.x - (W0.city.pois.oqCenter.x - 100))) < 1e-9 &&
    Math.abs(hb2.z - (hb.z - (W0.city.pois.oqCenter.z - 200))) < 1e-9, 'hangbai offset tu oqCenter (doi oqCenter => doi spot, sai so float <1e-9)');
  const hb3 = mod.SPOTS.hangbai(W0.city, W0.LAYOUT);
  ok(hb3.x === hb.x && hb3.z === hb.z && hb3.name === hb.name, 'hangbai deterministic');
  const W0e = makeWorld();
  W0e.city.pois.oqCenter = null;
  const hb4 = mod.SPOTS.hangbai(W0e.city, W0e.LAYOUT);
  ok(Number.isFinite(hb4.x) && Number.isFinite(hb4.z), 'hangbai co fallback khi thieu oqCenter');
  const hd0 = mod.SPOTS.hangdao(W0.city, W0.LAYOUT);
  ok(Math.hypot(hb.x - hd0.x, hb.z - hd0.z) > 100, 'hangbai xa hangdao >100m (thuc te ' + Math.hypot(hb.x - hd0.x, hb.z - hd0.z).toFixed(0) + 'm)');
  // hangdao khong trung vet voi cac spot khac (khong can thiet o day — chi kiem ten khac rong)
  ok(hs.name !== 'góc Phố Cổ' && hs.name !== 'sạp sổ giải mơ', 'hangdao ten khac ten spot ch5 (khong trung lap)');
}

// ==================================================================
section('1. mission 26 — live dau tien: tra loi tot => WIN, don 11 gio dem tu den');
{
  const W = makeWorld({ onFoot: true });
  const spot = mod.SPOTS.hangdao(W.city, W.LAYOUT);
  const st = begin(W, 'ch6_live', spot);
  const P = W.def.params;
  ok(st.views === P.vStart && st.liveT === 0 && st.cT === 3 && !st.asking, 'trang thai dau: views=' + P.vStart + ', liveT=0, cT=3');
  ok(st.mine.length === 3 && st.mine[0].parent === W.scene && st.mine[1].parent === W.scene, 'san khau (gia ao + ban + dien thoai) + 2 nguoi xem add vao scene (st.mine = 3)');
  ok(W.beacons.length === 1 && W.beacons[0].x === spot.x && W.beacons[0].z === spot.z, 'beacon tai spot nguoi giao (vang, h18)');
  let goodPicks = 0, beats = 0;
  withRandom(0.999999, () => {
    ticks(W, 31); // cT=3.0 => binh luan 1 mo sau ~3.1s (margin chong sai so float)
    ok(W.talks.length === 1 && W.talks[0].o.choices && W.talks[0].o.choices.length === 3, 'binh luan 1 mo ra voi 3 lua chon');
    const t0 = W.talks[0];
    ok(t0.o.choices[0].vi === 'Được chứ em, mưa thì mặc thêm cái áo mưa bên ngoài là được.', 'random dinh: lua chon [0] la cau tra loi HAY (shuffle identity)');
    const perm = t0.o.choices.map((c) => c.vi).sort().join('|');
    ok(perm.length > 0 && t0.o.choices.every((c) => c.vi), 'choices la perm cua pool.ch (3 cau)');
    closeTalk(W, 0); // chon hay
    goodPicks++;
    ok(st.views === P.vStart + P.vGood, 'tra loi hay => views +' + P.vGood + ' = ' + st.views);
    ok(hasToast(W, 'Trả lời đúng ý người xem'), 'toast "tra loi dung y"');
    for (let i = 0; i < 22 && !W.result; i++) {
      ticks(W, 116); // cMax 11.5 s => 11.6 s du
      if (W.result) break;
      if (W.talks.length) {
        const t = W.talks[W.talks.length - 1];
        if (t.o.choices) { closeTalk(W, 0); goodPicks++; }
        else { closeTalk(W, null); beats++; }
      }
    }
  });
  ok(W.result === 'win', 'song sot toi dur => WIN (result=' + W.result + ')');
  ok(W.active === false, 'khung tat nhiem vu sau succeed');
  ok(beats === 1, 'don 11 gio dem xuat hien dung 1 lan (beats=' + beats + ')');
  ok(hasToast(W, 'ĐƠN ĐẦU TIÊN'), 'toast DON DAU TIEN');
  ok(goodPicks >= 10, 'da tra loi hay >= 10 lan (' + goodPicks + ')');
  ok(st.liveT >= P.dur, 'liveT dat dur');
  ok(W.succeedOpts === undefined, 'succeed() khong opts — dung captions/joke cua def');
}

// ==================================================================
section('1b. mission 26 — LOE: tra loi cut lun => viewer 0 => fail');
{
  const W = makeWorld({ onFoot: true });
  const spot = mod.SPOTS.hangdao(W.city, W.LAYOUT);
  const st = begin(W, 'ch6_live', spot);
  withRandom(0.999999, () => {
    ticks(W, 31);
    closeTalk(W, 2); // cut lun -8
    ok(st.views === 2 && W.result === null, 'binh luan cut lun 1: views 10-8=2, chua fail');
    ok(hasToast(W, 'Trả lời cụt lủn'), 'toast "tra loi cut lun"');
    ticks(W, 116); // cMax 11.5 s => 11.6 s du
    closeTalk(W, 2); // cut lun -8 => -6 => clamp 0 => fail
    ok(W.result === 'lose', 'viewer ve 0 => LOSE');
    ok(st.views === 0, 'views clamp ve 0');
  });
}

// ==================================================================
section('1c. mission 26 — an toan (giu nguyen) + rang buoc: cuoi xe / paused / dead / key / hud');
{
  // pick giua => views nguyen
  const W = makeWorld({ onFoot: true });
  const spot = mod.SPOTS.hangdao(W.city, W.LAYOUT);
  const st = begin(W, 'ch6_live', spot);
  withRandom(0.999999, () => {
    ticks(W, 31);
    closeTalk(W, 1); // an toan, vMid=0
    ok(st.views === W.def.params.vStart, 'tra loi an toan => views nguyen');
    ok(hasToast(W, 'cũng được'), 'toast "an toan"');
  });
  // dang cuoi xe => live dong bang, chi toast nhac xuong xe (1 lan/4s)
  const W2 = makeWorld();
  const st2 = begin(W2, 'ch6_live', mod.SPOTS.hangdao(W2.city, W2.LAYOUT));
  ticks(W2, 40); // hint lan 1 o tick 1, hintT=4 => tick thu 41 moi den 0; 40 tick chi 1 hint
  ok(st2.liveT === 0 && st2.cT === 3 && W2.result === null, 'cuoi xe => liveT/cT dung yen, khong mo binh luan');
  ok(W2.toasts.filter((t) => t.vi.includes('Xuống xe đã')).length === 1, 'nhac xuong xe dung 1 lan trong 4s');
  setRide(W2, false); // xuong xe
  withRandom(0.999999, () => ticks(W2, 31));
  ok(st2.liveT > 0, 'xuong xe => live chay lai');
  // paused => dung
  const W3 = makeWorld({ onFoot: true });
  const st3 = begin(W3, 'ch6_live', mod.SPOTS.hangdao(W3.city, W3.LAYOUT));
  W3.ctx.state.paused = true;
  ticks(W3, 41);
  ok(st3.liveT === 0, 'paused => liveT dung');
  // dead => dung
  const W4 = makeWorld({ onFoot: true });
  const st4 = begin(W4, 'ch6_live', mod.SPOTS.hangdao(W4.city, W4.LAYOUT));
  W4.player.state.dead = true;
  ticks(W4, 41);
  ok(st4.liveT === 0, 'dead => liveT dung');
  // key: type khong nuot phim (DIGIT xu ly trong hop thoại cua khung)
  ok(W4.cur.key(KEY('Space'), st4, W4.def, W4.K) === false, 'key(Space) => false (khong nuot phim khi live)');
  ok(W4.cur.key(KEY('Digit1'), st4, W4.def, W4.K) === false, 'key(Digit1) => false');
  // hud
  const W5 = makeWorld({ onFoot: true });
  const st5 = begin(W5, 'ch6_live', mod.SPOTS.hangdao(W5.city, W5.LAYOUT));
  const hv = W5.cur.hud(st5, W5.def, false);
  ok(hv.prog.includes('người xem') && hv.prog.includes('phím 1/2/3') && hv.prog.includes('thua'), 'hud vi: co nguoi xem + phim 1/2/3 + luat fail');
  const he = W5.cur.hud(st5, W5.def, true);
  ok(he.prog.includes('viewers') && he.prog.includes('1/2/3'), 'hud en: co viewers + phim 1/2/3');
  ok(hv.bar === 0.5, 'hud bar = views/20 = 0.5');
  st5.views = 0;
  ok(W5.cur.hud(st5, W5.def, false).bar === 0, 'bar clamp 0 khi views=0');
  st5.views = 40;
  ok(W5.cur.hud(st5, W5.def, false).bar === 1, 'bar clamp 1 khi views>20');
  // cleanup end()
  const before = W5.scene.children.length;
  W5.cur.end(st5, W5.def, W5.K);
  ok(st5.mine.length === 0, 'end(): st.mine rong');
  ok(W5.scene.children.length === before - 3, 'end(): go 3 prop khoi scene (san + 2 nguoi xem)');
  ok(st5.optsNow === null && st5.poolNow === null, 'end(): xoa optsNow/poolNow');
}

// ==================================================================
section('2. mission 27 — tu ship don: 5 diem, moi diem MOT kieu khach => WIN 5 don');
{
  const W = makeWorld();
  const spot = mod.SPOTS.hangdao(W.city, W.LAYOUT);
  const st = begin(W, 'ch6_ship', spot);
  const P = W.def.params;
  ok(st.timer === P.timer && st.delivered === 0 && st.pts.length === 5, 'trang thai dau: timer=' + P.timer + ', 5 diem giao');
  ok(st.pts.map((q) => q.kind).join(',') === P.kinds.join(','), 'moi diem mot kieu: ' + st.pts.map((q) => q.kind).join(','));
  ok(st.mine.length === 6 && st.mine.every((o) => o.parent === W.scene), '5 khach hang + 1 chong hang add vao scene (st.mine = 6)');
  ok(W.beacons.length === 1 && W.beacons[0].color === W.KIT.uiRed, 'beacon đỏ dau tai diem giao 1');
  ok(W.beacons[0].x === st.pts[0].x && W.beacons[0].z === st.pts[0].z, 'beacon tro dung diem 1');
  setRide(W, true); // đang cưỡi xe
  // don 1 — thuong: den la giao
  const p0 = st.pts[0];
  driveTo(W, p0.x, p0.z);
  ticks(W, 1);
  ok(p0.done && st.delivered === 1, 'don thuong: toi diem la giao xong');
  // don 2 — mong: vào nhanh quá => móp, phải dừng hẳn mới giao được
  const p1 = st.pts[1];
  driveTo(W, p1.x, p1.z, 10);
  ticks(W, 1);
  ok(p1.broke && !p1.done && W.result === null, 'don mong: vào >' + P.fragSpd + ' m/s => hang mo, chua giao');
  ok(hasToast(W, 'sợ vỡ hàng'), 'toast giai thich ly do "hang mo"');
  driveTo(W, p1.x, p1.z, 0);
  ticks(W, 1);
  ok(p1.done && st.delivered === 2, 'don mong: dung hanh => van giao duoc');
  // don 3 — cho: toi gan => co chó đuổi; giữ ga > dogSpd => bỏ nó lại
  const p2 = st.pts[2];
  driveTo(W, p2.x, p2.z, 13);
  ticks(W, 1);
  ok(st.dog && st.dog.parent === W.scene, 'don cho: toi gan ' + P.dogR + 'm => chó xuất hiện');
  ok(hasToast(W, 'Phóng nhanh lên'), 'toast huong dan "giu ga"');
  ticks(W, 12); // giu ga 13 >= dogSpd 7 => dogT -= h*2 => bot no lai sau ~10 tick
  ok(st.dog === null && p2.dogDone, 'don cho: giu ga du => thoat, go cho khoi scene');
  ok(hasToast(W, 'Chó hết đuổi'), 'toast "bo con cho lai phia sau"');
  driveTo(W, p2.x, p2.z, 0);
  ticks(W, 1);
  ok(p2.done && st.delivered === 3, 'don cho: xong cho => giao don');
  // don 4 — doia: toi gan => doi dia chi LAN DAU (chi don nay), roi giao
  const p3 = st.pts[3];
  const p3old = { x: p3.x, z: p3.z };
  driveTo(W, p3.x, p3.z);
  ticks(W, 1);
  ok(p3.rerouted && !p3.done && (p3.x !== p3old.x || p3.z !== p3old.z), 'don doia: toi gan => doi dia chi lan dau');
  ok(W.beacons[0].x === p3.x && W.beacons[0].z === p3.z, 'beacon chuyen sang dia chi moi');
  ok(hasToast(W, 'Em đổi chỗ rồi'), 'toast khach doi dia chi');
  ticks(W, 5); // cac don khac khong con doi dia chi nua
  ok(p3.rerouted && st.pts.filter((q) => q.rerouted).length === 1, 'chi don doia doi dia chi — cac don khong doi');
  driveTo(W, p3.x, p3.z);
  ticks(W, 1);
  ok(p3.done && st.delivered === 4, 'don doia: den dia chi moi => giao');
  // don 5 — kien: toi gan => hoi thoai mac ca 3 lua chon; chon "bot" => -5000
  const p4 = st.pts[4];
  driveTo(W, p4.x, p4.z, 0);
  ticks(W, 1);
  ok(W.ctx.state.paused === true && W.talks.length === 1 && W.talks[0].o.choices.length === 3, 'don kien: toi gan => the luc lua chon mac ca');
  const m0 = W.money || 0;
  closeTalk(W, 1); // tag 'bot'
  ok(W.result === 'win', 'du 5 don => WIN (result=' + W.result + ')');
  ok(st.delivered === 5 && p4.done, 'delivered = 5');
  ok((W.money || 0) === m0 - 5000, 'chon "bot" => bi bot 5000 dong');
  ok(hasToast(W, 'Đơn 5/5 xong'), 'toast don cuoi "5/5 xong"');
  ok(st.timer > 290, 'con thoi gian (' + st.timer.toFixed(0) + 's) — test chay hanh dinh huong');
  ok(W.beacons.length === 1, 'beacon con 1 (diem cuoi)');
}

// ==================================================================
section('2a2. mission 27 — cho: giu ga cham => bi can, tru ' + 'dogPen' + 's (co ly do)');
{
  const W = makeWorld();
  const st = begin(W, 'ch6_ship', mod.SPOTS.hangdao(W.city, W.LAYOUT));
  const P = W.def.params;
  setRide(W, true);
  // bo qua 4 don dau (giao nhanh), den don cho
  for (let k = 0; k < 2; k++) { const q = st.pts[k]; driveTo(W, q.x, q.z, 0); ticks(W, 1); }
  const p2 = st.pts[2];
  const tBefore = st.timer;
  driveTo(W, p2.x, p2.z, 2); // cham hon dogSpd
  ticks(W, 1);
  ok(st.dog, 'co cho xuat hien');
  ticks(W, 35); // dogT += h => can sau dogBiteT=3s
  ok(p2.dogDone && st.dog === null, 'giu ga cham => can (dogDone)');
  ok(hasToast(W, 'cắn trúng túi hàng'), 'toast giai thich ly do bi can');
  ok(st.timer <= tBefore - P.dogPen + 0.001 && st.timer >= 1, 'tru dung ' + P.dogPen + 's (timer >= 1, khong the thua do cho)');
}

// ==================================================================
section('2b. mission 27 — LOE: cham qua 90s => khach huy don / kien nhai => het 300s');
{
  const W = makeWorld();
  const st = begin(W, 'ch6_ship', mod.SPOTS.hangdao(W.city, W.LAYOUT));
  setRide(W, true);
  ticks(W, 901); // 90.1s > waitT 90 — dung yen khong giao don nao
  ok(W.result === 'lose', 'cham khong giao => khach huy don => LOSE');
  ok(hasToast(W, 'hủy đơn'), 'toast giai thich ly do: khach doi khong noi, huy don');
  ok(st.timer > 200, 'thua som co ly do, khong cho den het 300s (timer=' + st.timer.toFixed(0) + 's)');
  ok(st.delivered === 0, 'khong don nao duoc giao');
  // con thua khi het 300s that neu khach kiên nhẫn (giao deu dan nen waitT)
  const W2 = makeWorld();
  const st2 = begin(W2, 'ch6_ship', mod.SPOTS.hangdao(W2.city, W2.LAYOUT));
  setRide(W2, true);
  for (let t = 0; W2.result === null && t < 3100; t++) {
    for (let k = 0; k < 10; k++) W2.cur.tick(0.1, st2, W2.def, W2.K);
    st2.waitT = 0; // gia lap shipper chiu di chiu lai deu dan hon 90s/don
  }
  ok(W2.result === 'lose' && st2.timer === 0, 'khach kien nhai thi het 300s => LOSE, timer clamp 0');
}

// ==================================================================
section('2c. mission 27 — rang buoc: xuong xe khong giao duoc / paused / dead / hud / end');
{
  // den dung diem ma xuong xe => khong giao, chi toast nhac
  const W = makeWorld({ onFoot: true });
  const st = begin(W, 'ch6_ship', mod.SPOTS.hangdao(W.city, W.LAYOUT));
  const pt0 = st.pts[0];
  driveTo(W, pt0.x, pt0.z);
  ticks(W, 5);
  ok(st.delivered === 0 && W.result === null, 'xuong xe => dung diem khong giao duoc');
  ok(hasToast(W, 'Lên xe rồi mới giao'), 'toast nhac "len xe moi giao duoc"');
  // timer vẫn chạy khi đứng yên (không có "freeze" như nhiem vu live)
  ok(st.timer < W.def.params.timer, 'timer vẫn chạy khi dừng yên — không có lợi thế đứng yên');
  // paused => timer đứng
  W.ctx.state.paused = true;
  const tBefore = st.timer;
  ticks(W, 41);
  ok(st.timer === tBefore, 'paused => timer dung');
  W.ctx.state.paused = false;
  // dead => timer đứng
  W.player.state.dead = true;
  ticks(W, 41);
  ok(st.timer === tBefore, 'dead => timer dung');
  // key khong nuot phim
  ok(W.cur.key(KEY('Space'), st, W.def, W.K) === false, 'key(Space) => false');
  // hud
  const W5 = makeWorld();
  const st5 = begin(W5, 'ch6_ship', mod.SPOTS.hangdao(W5.city, W5.LAYOUT));
  const hv = W5.cur.hud(st5, W5.def, false);
  ok(hv.prog.includes('Đơn:') && hv.prog.includes('/5') && hv.prog.includes('đơn thường'), 'hud vi: don + so don + goi y kieu khach dau');
  ok(W5.cur.hud(st5, W5.def, true).prog.includes('Orders:') && W5.cur.hud(st5, W5.def, true).prog.includes('normal order'), 'hud en: Orders + hint');
  ok(hv.bar === 1, 'bar = timer/timer = 1 luc dau');
  st5.timer = 75;
  ok(W5.cur.hud(st5, W5.def, false).bar === 0.25, 'bar giam theo thoi gian (0.25)');
  // cleanup end() — kể cả khi đang có chó đuổi
  spawnDogCheck(W5, st5);
  const before = W5.scene.children.length;
  W5.cur.end(st5, W5.def, W5.K);
  ok(st5.mine.length === 0 && W5.scene.children.length === before - 7, 'end(): go 7 prop (5 khach + chong hang + cho)');
  ok(st5.pts.length === 0, 'end(): pts rong');
}
function spawnDogCheck(W5, st5) {
  // dua cho vao scene de kiem tra end() go no di: giao 2 don dau, den don cho
  setRide(W5, true);
  for (let k = 0; k < 2; k++) { const q = st5.pts[k]; driveTo(W5, q.x, q.z, 0); W5.cur.tick(0.1, st5, W5.def, W5.K); }
  const p2 = st5.pts[2];
  driveTo(W5, p2.x, p2.z, 13);
  W5.cur.tick(0.1, st5, W5.def, W5.K);
  if (!st5.dog) throw new Error('spawnDogCheck: khong tao duoc cho');
}

// ==================================================================
section('3. mission 28 — bom hang: hoi bà bán xôi => duoi ngay => hẻm + thùng hàng => BAT => WIN');
{
  const W = makeWorld();
  const spot = mod.SPOTS.hangdao(W.city, W.LAYOUT);
  const st = begin(W, 'ch6_bom', spot);
  const P = W.def.params;
  ok(st.timer === P.timer && st.phase === 'hoi' && st.nbrs.length === 1 && st.clues.length === 1, 'trang thai dau: 1 hang xom (ba ban xoi) + 1 dau moi, phase hoi');
  ok(st.mine.length === 1 && st.mine[0].parent === W.scene, 'ba ban xoi add vao scene (st.mine = 1)');
  ok(W.beacons.length === 1 && W.beacons[0].color === W.KIT.uiGold, 'beacon vàng đầu chỉ bà bán xôi');
  ok(W.beacons[0].x === st.nbrs[0].x && W.beacons[0].z === st.nbrs[0].z, 'beacon tro dung ba ban xoi');
  driveTo(W, st.nbrs[0].x, st.nbrs[0].z);
  ticks(W, 1);
  ok(W.ctx.state.paused === true && W.talks.length > 0, 'tiep can ba ban xoi => mo hoi thoai');
  closeTalk(W);
  ok(st.asked[0] === true, 'asked = 1/1');
  ok(hasToast(W, 'Tới lá cờ xanh'), 'toast: ba ban xoi chi dau moi (lan hoi duy nhat)');
  ok(W.beacons.length === 1, 'beacon luôn đúng 1 con');
  driveTo(W, st.clues[0].x, st.clues[0].z);
  ticks(W, 1);
  ok(st.found[0] === true, 'den dau moi => found');
  ok(hasToast(W, 'đi về phía hồ'), 'toast dau moi');
  ok(st.phase === 'duoi' && st.cust && st.wps.length === 4, 'du 1 dau moi => phase duoi NGAY, khach hien, 4 waypoint');
  ok(hasToast(W, 'Thấy khách rồi'), 'toast khách xuất hiện');
  ticks(W, 1); // beacon update => đỏ theo khách
  ok(W.beacons.length === 1 && W.beacons[0].color === W.KIT.uiRed, 'beacon đỏ theo khách');
  // --- hẻm: chaseT >= alleyT => khách quắt vào hẻm (noNet) + toast
  ticks(W, Math.ceil(P.alleyT * 10) + 5);
  ok(st.cust.alley === true && st.cust.noNet === true, 'chaseT >= ' + P.alleyT + 's => khach quắt vào hẻm (noNet lao thang)');
  ok(hasToast(W, 'rẽ vào ngõ'), 'toast canh bao khach vao hem');
  // --- thùng hàng: mỗi P.throwT s một thùng mới (throwT=8s nen trong vong hẻm da co thung cu)
  ok(st.thrown.length >= 1, 'trong duoi co nem thung (st.thrown >= 1)');
  let lastTh = st.thrown[st.thrown.length - 1];
  for (let t = 0; st.thrown[st.thrown.length - 1] === lastTh && t < 120; t++) W.cur.tick(0.1, st, W.def, W.K);
  const th = st.thrown[st.thrown.length - 1];
  ok(th !== lastTh, 'cuoi duoi co them thung moi (throwT = ' + P.throwT + 's)');
  ok(th.g.parent !== null && Math.abs(Math.hypot(th.x - st.cust.x, th.z - st.cust.z) - P.throwD) < 1, 'thung nam cach khach ~' + P.throwD + 'm, trong scene');
  ok(hasToast(W, 'ném thùng hàng'), 'toast lan dau nem thung');
  // --- đụng thùng: speed x0.25, thùng biến mất, toast
  setRide(W, true);
  driveTo(W, th.x, th.z, 0);
  W.player.state.speed = 10; W.player.state.vehicle.state.speed = 10;
  ticks(W, 1);
  ok(st.thrown.indexOf(th) === -1, 'dung len thung => thung do bien (dropProp)');
  ok(hasToast(W, 'thùng hàng'), 'toast va phai thung hang');
  ok(W.player.state.speed === 2.5 && W.player.state.vehicle.state.speed === 2.5, 'xe chung lai: speed 10 => 2.5 (x0.25)');
  // --- bắt khách
  driveTo(W, st.cust.x, st.cust.z);
  ticks(W, 1);
  ok(W.ctx.state.paused === true, 'gan <= 7m + dang cuoi xe => mo hoi thoai bắt khách');
  closeTalk(W);
  ok(W.result === 'win', 'bat khach => WIN');
  ok(st.timer > P.timer - 60, 'thang trong vong ' + (P.timer - st.timer).toFixed(0) + 's duoi');
}

// ==================================================================
section('3b. mission 28 — LOE: duoi qua 120s bat hụt => fail (khach thoat)');
{
  const W = makeWorld();
  const st = begin(W, 'ch6_bom', mod.SPOTS.hangdao(W.city, W.LAYOUT));
  driveTo(W, st.nbrs[0].x, st.nbrs[0].z); ticks(W, 1); closeTalk(W);
  driveTo(W, st.clues[0].x, st.clues[0].z); ticks(W, 1);
  ok(st.phase === 'duoi', 'phase duoi');
  // dung yen tai tam vong: khach di vong ban kinh 35m (canh chay ~24.7m) => khong bao gio vao 7m
  ticks(W, 1250); // 125s > chaseT 120 (giua duoi co hẻm + nem thung, khong anh huong)
  ok(W.result === 'lose', 'duoi qua 120s => LOSE');
  ok(st.timer > 0, 'tong dong ho con > 0 (fail do chaseT chu khong do het 5 phut) — timer=' + st.timer.toFixed(0) + 's');
  ok(st.chaseT >= W.def.params.chaseT, 'chaseT vuot muc ' + W.def.params.chaseT);
  ok(st.thrown.length <= 6, 'thung nem duoc cap 6, cu the go di (con ' + st.thrown.length + ')');
}

// ==================================================================
section('3c. mission 28 — rang buoc: het 5 phut / bo xe gan khach / paused / dead / key / hud / end');
{
  // khong lam gi quá lâu: khach sap thoat khoi pho => fail co ly do (hoiT 130)
  const W = makeWorld();
  const st = begin(W, 'ch6_bom', mod.SPOTS.hangdao(W.city, W.LAYOUT));
  ticks(W, 1301);
  ok(W.result === 'lose', 'cho hoi qua ' + W.def.params.hoiT + 's => khach thoat => LOSE');
  ok(hasToast(W, 'sắp thoát'), 'toast giai thich: Lan bao khach sap thoat');
  ok(st.timer > 150 && st.hoiT >= W.def.params.hoiT, 'thua som co ly do (timer=' + st.timer.toFixed(0) + 's, hoiT=' + st.hoiT.toFixed(0) + 's)');
  ok(st.asked.every((a) => !a) && st.found.every((f) => !f), 'dung yen khong tu tien trien (asked/found deu 0)');
  // con thua khi het 300s that neu tim hieu som (reset hoiT deu dan)
  const Wb = makeWorld();
  const stb = begin(Wb, 'ch6_bom', mod.SPOTS.hangdao(Wb.city, Wb.LAYOUT));
  for (let t = 0; Wb.result === null && t < 3100; t++) {
    for (let k = 0; k < 10; k++) Wb.cur.tick(0.1, stb, Wb.def, Wb.K);
    stb.hoiT = 0;
  }
  ok(Wb.result === 'lose' && stb.timer === 0, 'tim hieu lien tuc thi het 300s => LOSE, timer clamp 0');

  // duoi: xuong xe gan khach => khong bat duoc, chi toast nhac
  const W2 = makeWorld({ onFoot: true });
  const st2 = begin(W2, 'ch6_bom', mod.SPOTS.hangdao(W2.city, W2.LAYOUT));
  driveTo(W2, st2.nbrs[0].x, st2.nbrs[0].z); ticks(W2, 1); closeTalk(W2);
  driveTo(W2, st2.clues[0].x, st2.clues[0].z); ticks(W2, 1);
  setRide(W2, false); // bo xe
  ticks(W2, 1); // beacon update + khach moi dich 0.24m
  driveTo(W2, st2.cust.x, st2.cust.z);
  ticks(W2, 5);
  ok(W2.result === null && st2.caught === false, 'bo xe, nam gan khach => khong bat duoc');
  ok(hasToast(W2, 'phải lên xe mới đuổi'), 'toast nhac "duoi khach phai len xe"');
  // paused => timer + chaseT dung
  const tB = st2.timer, cB = st2.chaseT;
  W2.ctx.state.paused = true;
  ticks(W2, 41);
  ok(st2.timer === tB && st2.chaseT === cB, 'paused => timer + chaseT dung');
  W2.ctx.state.paused = false;
  W2.player.state.dead = true;
  ticks(W2, 41);
  ok(st2.timer === tB && st2.chaseT === cB, 'dead => timer + chaseT dung');
  W2.player.state.dead = false;
  // len xe => bat duoc => WIN
  setRide(W2, true);
  driveTo(W2, st2.cust.x, st2.cust.z);
  ticks(W2, 1);
  ok(W2.ctx.state.paused === true, 'cuoi xe, tiep can => mo hoi thoai bat');
  closeTalk(W2);
  ok(W2.result === 'win', 'len xe bat => WIN');
  // key khong nuot phim
  const W3 = makeWorld();
  const st3 = begin(W3, 'ch6_bom', mod.SPOTS.hangdao(W3.city, W3.LAYOUT));
  ok(W3.cur.key(KEY('Space'), st3, W3.def, W3.K) === false, 'key(Space) => false');
  // hud luc hoi
  const hv = W3.cur.hud(st3, W3.def, false);
  ok(hv.prog.includes('Hỏi bà bán xôi') && hv.prog.includes('còn 300s'), 'hud vi luc hoi');
  ok(W3.cur.hud(st3, W3.def, true).prog.includes('Ask the sticky-rice lady 0/1'), 'hud en luc hoi');
  ok(hv.bar === 1, 'bar = 1 luc dau');
  // hud luc duoi
  st3.phase = 'duoi'; st3.chaseT = 60; st3.cust = { x: 0, z: 0 }; st3.timer = 150;
  const hv2 = W3.cur.hud(st3, W3.def, false);
  ok(hv2.prog.includes('ĐUỔI KHÁCH') && hv2.prog.includes('còn 60s để đuổi kịp'), 'hud vi luc duoi');
  ok(W3.cur.hud(st3, W3.def, true).prog.includes('CHASE:'), 'hud en luc duoi');
  ok(hv2.bar === 0.5, 'bar theo tong dong ho (0.5)');
  // cleanup end() — kể cả thùng hàng đang ném giữa đường
  const crate = new W3.K.THREE.Group();
  W3.K.addProp(crate, 5, 5);
  st3.thrown.push({ g: crate, x: 5, z: 5 });
  const before = W3.scene.children.length;
  W3.cur.end(st3, W3.def, W3.K);
  ok(st3.mine.length === 0 && W3.scene.children.length === before - 2, 'end(): go ba ban xoi + thung hang (2 prop)');
  ok(st3.nbrs.length === 0 && st3.clues.length === 0 && st3.cust === null && st3.thrown.length === 0, 'end(): xoa trang thai duoi + thrown');
}

// ==================================================================
section('4. mission 29 — brute force 4 ban sai => WIN suot (momT ~9.5s con lai)');
{
  const W = makeWorld();
  setRide(W, false); // check ban chi chay khi di bo (gate "xuong xe" moi)
  let st = null;
  withRandom(0.999999, () => { st = begin(W, 'ch6_timem', mod.SPOTS.hangdao(W.city, W.LAYOUT)); });
  const P = W.def.params;
  ok(st.momT === P.momT && st.desks.length === 5 && st.bro === 4, 'trang thai dau: momT=90, 5 ban, random dinh => de vuong o ban 4');
  ok(st.net.x === 503.5 && st.net.z === -444.2, 'init bo qua spot giver (Hang Dao) tu resolve quan net Hang Bai — cua tren vi he (503.5,-444.2)');
  ok(st.mine.length === 28 && st.mine.every((o) => o.parent === W.scene), 'buildNetCafe: 7 ket cau (nen/tuong/mai/quay/bien) + 5 ban x4 + glow = 28 prop (headless, khong co mat bien canvas)');
  ok(st.desks.filter((d) => d.bro).length === 1 && st.desks[4].bro === true, 'dung 1 ban de vuong (ban 4)');
  ok(Math.abs(st.desks[4].z - st.desks[3].z - P.deskGap) < 0.001, 'ban ke canh cach dung ' + P.deskGap + 'm (dai ban noi-Bac)');
  ok(W.beacons.length === 1 && W.beacons[0].color === W.KIT.uiGold &&
    W.beacons[0].x === st.net.x + 0.8 && W.beacons[0].z === st.net.z, 'beacon vang dat tren vi he truoc cua quan net');
  ok(st.gamers.length === 5, '5 game thu dung truoc man hinh (nhin chot ve phia tay -x)');
  for (const i of [0, 1, 2, 3]) {
    driveTo(W, st.desks[i].x, st.desks[i].z);
    ticks(W, 1);
    ok(W.ctx.state.paused === true && W.talks.length > 0, 'ban sai ' + i + ' => mo hoi thoai game thu');
    closeTalk(W);
  }
  ok(st.wrong === 4 && st.checked.slice(0, 4).every(Boolean), 'wrong = 4, checked 4 ban dau');
  ok(st.momT > 0 && st.momT < 10, 'sau 4 lan -20s chi con ' + st.momT.toFixed(1) + 's — brute force la doi song');
  ok(hasToast(W, 'Nhầm bàn rồi'), 'toast "sai ban"');
  ok(hasToast(W, 'Mẹ Lan sắp tới'), 'hint toast khi momT <= 40 xuat hien trong qua trinh dem');
  driveTo(W, st.desks[4].x, st.desks[4].z);
  ticks(W, 1);
  ok(W.ctx.state.paused === true, 'den man hinh sang nhat => mo hoi thoai voi de vuong');
  ok(W.talks[W.talks.length - 1].lines.some((l) => l.vi.includes('môn Lịch sử')), 'thoai co cau "De vuong phai co long ngai"');
  closeTalk(W);
  ok(W.result === 'win' && st.foundBro === true, 'gap duoc de vuong => WIN');
  ok(st.momT > 0, 'thang truoc khi me Lan toi (momT=' + st.momT.toFixed(1) + 's)');
  ok(W.succeedOpts === undefined, 'succeed() khong opts — dung captions/joke cua def');
}

// ==================================================================
section('4a. mission 29 — van dang di xe gan quan => khong check ban, toast nhac xuong xe');
{
  const W = makeWorld(); // mac dinh: dang di xe (onScooter true)
  let st = null;
  withRandom(0.999999, () => { st = begin(W, 'ch6_timem', mod.SPOTS.hangdao(W.city, W.LAYOUT)); });
  driveTo(W, st.desks[4].x, st.desks[4].z);
  ticks(W, 2);
  ok(!st.checked[4] && W.result === null, 'di xe o du ban => gate chan check (khong mo hoi thoai)');
  ok(hasToast(W, 'Xuống xe đã'), 'toast nhac "Xuống xe đã..." khi di xe trong 30m quanh quán');
  ok(st.momT > 0 && st.momT < W.def.params.momT, 'dong ho 90s van chay khi di xe — gate khong bao gio');
}

// ==================================================================
section('4b. mission 29 — di thang tim man hinh sang nhat => WIN lan dau + hint 1 lan');
{
  const W = makeWorld();
  setRide(W, false); // di bo — gate "xuong xe" se chan neu van di xe
  let st = null;
  withRandom(0.999999, () => { st = begin(W, 'ch6_timem', mod.SPOTS.hangdao(W.city, W.LAYOUT)); });
  // hint: nguoi choi nam cach xa ban => chi toast, khong mo hoi thoai
  st.momT = W.def.params.hintAt + 0.05;
  ticks(W, 1);
  ok(hasToast(W, 'Mẹ Lan sắp tới') && st.hinted === true, 'momT<=40 => toast hint "me Lan sap toi"');
  const nHint = W.toasts.filter((t) => t.vi.includes('Mẹ Lan sắp tới')).length;
  ticks(W, 10);
  ok(W.toasts.filter((t) => t.vi.includes('Mẹ Lan sắp tới')).length === nHint, 'hint chi mot lan');
  ok(W.result === null && st.checked.every((c) => !c), 'chua tiep can ban nao => chua viec gi');
  // di thang den ban de vuong
  driveTo(W, st.desks[4].x, st.desks[4].z);
  ticks(W, 1);
  ok(W.ctx.state.paused === true, 'tiep can ban sang nhat => mo hoi thoai');
  closeTalk(W);
  ok(W.result === 'win', 'tim dung lan dau => WIN');
  ok(st.wrong === 0 && st.momT > 35, 'khong sai ban, con nhieu gio (' + st.momT.toFixed(1) + 's)');
}

// ==================================================================
section('4c. mission 29 — rang buoc: 90s dung yen => LOSE / paused / dead / key / hud / end');
{
  // dung yen => me Lan toi truoc
  const W = makeWorld();
  const st = begin(W, 'ch6_timem', mod.SPOTS.hangdao(W.city, W.LAYOUT));
  ticks(W, 901);
  ok(W.result === 'lose' && st.momT === 0, 'dung yen 90s => LOSE, momT clamp 0');
  ok(st.checked.every((c) => !c) && st.foundBro === false, 'dung yen khong tu tien trien');
  ok(hasToast(W, 'Mẹ Lan sắp tới'), 'hint toast xuat hien trong qua trinh dem');

  // 1 ban sai roi dung yen => van LOSE khi het gio
  // (ghim random: bro phai khac ban 0, neu khong "1 lan sai" that ra la ban thang)
  const W2 = makeWorld();
  setRide(W2, false); // check ban sai chi chay khi di bo
  let st2 = null;
  withRandom(0.999999, () => { st2 = begin(W2, 'ch6_timem', mod.SPOTS.hangdao(W2.city, W2.LAYOUT)); });
  driveTo(W2, st2.desks[0].x, st2.desks[0].z);
  ticks(W2, 1);
  closeTalk(W2);
  const tB = st2.momT;
  ok(tB < W2.def.params.momT - 19, 'sai ban 1 lan => momT -20s (con ' + tB.toFixed(1) + 's)');
  W2.ctx.state.paused = true;
  ticks(W2, 41);
  ok(st2.momT === tB, 'paused => momT dung');
  W2.ctx.state.paused = false;
  W2.player.state.dead = true;
  ticks(W2, 41);
  ok(st2.momT === tB, 'dead => momT dung');
  W2.player.state.dead = false;
  ticks(W2, 1000);
  ok(W2.result === 'lose' && st2.momT === 0, 'sai ban xong dung yen => LOSE khi het gio');

  // key khong nuot phim
  const W3 = makeWorld();
  const st3 = begin(W3, 'ch6_timem', mod.SPOTS.hangdao(W3.city, W3.LAYOUT));
  ok(W3.cur.key(KEY('Space'), st3, W3.def, W3.K) === false, 'key(Space) => false');
  // hud
  const hv = W3.cur.hud(st3, W3.def, false);
  ok(hv.prog.includes('Tìm em trai Lan') && hv.prog.includes('màn hình sáng nhất') && hv.prog.includes('mẹ Lan còn 90s') && hv.prog.includes('sai bàn −20s'), 'hud vi luc dau');
  ok(W3.cur.hud(st3, W3.def, true).prog.includes('Find Lan\'s brother') && W3.cur.hud(st3, W3.def, true).prog.includes('brightest screen'), 'hud en luc dau');
  ok(hv.bar === 1, 'bar = 1 luc dau');
  st3.momT = 45;
  ok(W3.cur.hud(st3, W3.def, false).bar === 0.5, 'bar theo momT (0.5)');
  // cleanup end()
  const before = W3.scene.children.length;
  W3.cur.end(st3, W3.def, W3.K);
  ok(st3.mine.length === 0 && W3.scene.children.length === before - 28, 'end(): go 28 prop (quán net: 7 ket cau + 5 ban x4 + glow)');
  ok(st3.desks.length === 0, 'end(): desks rong');
}

// ==================================================================
section('5. mission 30 — về trước mẹ: ghé sạp rau mua bó rau rồi về shop => WIN');
{
  const W = makeWorld();
  setRide(W, true);
  const st = begin(W, 'ch6_trontme', mod.SPOTS.hangbai(W.city, W.LAYOUT));
  const P = W.def.params;
  ok(st.time === P.timer && st.honkLeft === P.honks && st.hasVeg === false && st.finished === false,
    'trang thai dau: 200s, 2 lan còi, chưa mua rau');
  ok(st.aboard === true && st.kidP === null, 'headless (khong K.pax): nhóc coi như đã lên xe trước');
  ok(st.mine.length === 25 && st.mine.every((o) => o.parent === W.scene),
    'init 25 prop: quán net buildNetCafe 22 (7 kết cấu + 5 bàn×3, không game thủ) + sạp rau group + mẹ Lan + bó rau');
  ok(st.desks.length === 5 && st.gamers === undefined, 'm30: quán net có 5 bàn trống đứng trước cửa — không dựng game thủ');
  ok(W.beacons.length === 1 && W.beacons[0].x === st.veg.x && W.beacons[0].z === st.veg.z, 'beacon tro den sap rau');
  const route = Math.hypot(st.veg.x - st.net.x, st.veg.z - st.net.z) + Math.hypot(st.shop.x - st.veg.x, st.shop.z - st.veg.z);
  ok(route >= 500, 'duong di net→sạp→shop >= 500m (thuc te ' + route.toFixed(0) + 'm)');
  ok(st.shop.x === 719 && st.shop.z === -399, 'dich den shop ao Lan — Hàng Đào');
  ok(st.mom.state === 'patrol' && st.mom.lure === null, 'me Lan bat dau tuan tra');
  // dừng ở sạp đủ 1.5s => mua rau; trước đó (1.0s) chưa mua
  driveTo(W, st.veg.x, st.veg.z, 0);
  ticks(W, 10);
  ok(!st.hasVeg && st.vegT > 0.9, 'dung tai sap: vegT tang dan, chua mua sau 1.0s');
  ticks(W, 10);
  ok(st.hasVeg === true && st.greens.visible === true, 'dung du 1.5s => mua rau, bó rau hien len tren xe');
  ok(hasToast(W, 'Mua xong bó rau muống'), 'toast "Mua xong bó rau muống"');
  ok(W.beacons.length === 1 && W.beacons[0].x === st.shop.x, ' mua rau xong => beacon tro den shop');
  // tuyến sạp→shop đi cách vệt tuần tra của mẹ ~100m: không đụng, đủ điều kiện WIN
  driveTo(W, st.shop.x, st.shop.z, 0);
  ticks(W, 5);
  // hanh vi moi (code79+): thang den shop => goi THANG K.succeed(), khong con
  // hoi thoai MOM_WIN trong minigame — story.js mo hoi thoai success tu def.
  ok(st.finished === true && W.result === 'win' && W.active === false,
    'den shop voi nhóc + rau => K.succeed() thang => WIN (khong cho hoi thoai trong minigame)');
  ok(W.talks.length === 0, 'succeed() khong mo hoi thoai trong tick');
  ok(Math.abs(st.greens.position.x - st.shop.x) < 5, 'bó rau bám theo xe den shop');
}

// ==================================================================
section('5b. mission 30 — để mẹ bám sát <5m đủ 2.5s => bị bắt => LOSE');
{
  const W = makeWorld();
  setRide(W, true);
  const st = begin(W, 'ch6_trontme', mod.SPOTS.hangbai(W.city, W.LAYOUT));
  st.honkLeft = 0; // cách ly: không còi => mẹ không bị lure tới bắt nhanh
  // dựng mẹ ngay trước mặt, người chơi đứng yên => mẹ thấy trong 24m rồi đuổi
  driveTo(W, st.mom.x, st.mom.z + 10, 0);
  let guard = 0;
  while (!W.result && guard < 120) {
    W.cur.tick(0.1, st, W.def, W.K);
    if (W.talks.length) closeTalk(W);
    guard++;
  }
  // hanh vi moi: câu "mẹ thấy" là TOAST, bị bắt => goi THANG K.fail() khong
  // tham so — story.js mo hoi thoai fail tu def (khong con MOM_CAUGHT o day).
  ok(hasToast(W, '"Đứng lại! Về nhà ngay cho mẹ!"'), 'mẹ thấy trong 24m => toast "Đứng lại! Về nhà ngay cho mẹ!"');
  ok(W.result === 'lose' && st.finished === true, 'bám <5m đủ 2.5s => K.fail() => LOSE');
  ok(W.failLines === null, 'K.fail() khong tham so => story.js dung loi fail trong def');
  ok(W.cur.key(KEY('Space'), st, W.def, W.K) === false, 'sau khi tran ket => key bo qua');
  ticks(W, 50);
  ok(W.result === 'lose', 'tick sau khi ket khong doi ket qua');
}

// ==================================================================
section('5c. mission 30 — het 200s => timeout LOSE / paused / dead dung dong ho / còi ×2 lure mẹ');
{
  // timeout: chạy xa vệt tuần tra của mẹ, tắt còi để cô không bị lure tới bắt
  const W = makeWorld();
  setRide(W, true);
  const st = begin(W, 'ch6_trontme', mod.SPOTS.hangbai(W.city, W.LAYOUT));
  st.honkLeft = 0; // cách ly bài timeout với bài còi
  driveTo(W, 1160, -160, 0);
  W.ctx.state.paused = true;
  const t0 = st.time;
  ticks(W, 10);
  ok(st.time === t0, 'paused => đồng hồ đứng');
  W.ctx.state.paused = false;
  W.player.state.dead = true;
  ticks(W, 10);
  ok(st.time === t0, 'dead => đồng hồ đứng');
  W.player.state.dead = false;
  ticks(W, 2001); // 200.1s
  ok(st.finished === true && st.time === 0, 'hết 200s => trận kết thúc, đồng hồ 0');
  // hanh vi moi: het gio => K.fail(MOM_TIMEOUT) — loi thua RIENG, khong qua
  // hoi thoai trong minigame; story.js mo thoại với lines này.
  ok(W.result === 'lose' && W.failLines && W.failLines.length === 1 &&
    W.failLines[0].vi === 'Mẹ về tới nhà trước mất rồi, đang đứng ở cửa, tay cầm chổi.',
    'het gio => K.fail(MOM_TIMEOUT) voi loi thua rieng (verbatim)');
  ok(W.talks.length === 0, 'K.fail(MOM_TIMEOUT) khong mo hoi thoai trong tick');

  // còi ×2: báo trước 2s bằng câu của nhóc, rồi còi thật + lure mẹ tới chỗ có tiếng.
  // Người chơi biết né: mỗi tiếng còi xong thì phi thẳng hướng xa mẹ ra (12 > 9 m/s)
  // — đứng yên tại chỗ thì bị lure tới bắt trước tiếng còi thứ 2, đúng luật.
  const W2 = makeWorld();
  setRide(W2, true);
  const st2 = begin(W2, 'ch6_trontme', mod.SPOTS.hangbai(W2.city, W2.LAYOUT));
  driveTo(W2, st2.veg.x, st2.veg.z, 0);
  let sawLure = false, g2 = 0, flee = null;
  while (W2.veh.honkCount < 2 && g2 < 700 && !W2.result) {
    const h0 = W2.veh.honkCount;
    if (flee) {   // chạy xa: 1.2 m mỗi tick 0.1s = 12 m/s
      const dx = flee.x - W2.player.state.x, dz = flee.z - W2.player.state.z, L = Math.hypot(dx, dz);
      if (L > 1) driveTo(W2, W2.player.state.x + dx / L * 1.2, W2.player.state.z + dz / L * 1.2, 12);
    }
    W2.cur.tick(0.1, st2, W2.def, W2.K);
    if (W2.veh.honkCount > h0) {
      const l = st2.mom.lure;   // lure phải đúng tọa độ người chơi lúc còi kêu
      if (l && Math.abs(l.x - W2.player.state.x) < 0.01 && Math.abs(l.z - W2.player.state.z) < 0.01) sawLure = true;
      const m = st2.mom, px = W2.player.state.x, pz = W2.player.state.z;
      const dx = px - m.x, dz = pz - m.z, L = Math.hypot(dx, dz) || 1;
      flee = { x: px + dx / L * 600, z: pz + dz / L * 600 };
    }
    if (W2.talks.length) closeTalk(W2);
    g2++;
  }
  ok(W2.veh.honkCount === 2, 'đúng 2 tiếng còi thật trên xe (honkCount ' + W2.veh.honkCount + ')');
  ok(hasToast(W2, '"Anh ơi cái còi này kêu to không? Để em thử."') && hasToast(W2, '"Em thử lại lần nữa nhé, nãy chưa kêu hết."'),
    '2 câu báo trước của nhóc (verbatim)');
  ok(W2.toasts.filter((t) => t.vi.includes('cái còi này kêu to')).length === 1 &&
    W2.toasts.filter((t) => t.vi.includes('chưa kêu hết')).length === 1, 'mỗi câu báo trước đúng 1 lần');
  ok(sawLure, 'mẹ có lure tới đúng tọa độ người chơi khi còi kêu');
  ok(st2.honkLeft === 0 && st2.warned === false, 'het 2 lan còi => khong bao gio con ci ga nua');
}

// ==================================================================
section('5d. mission 30 — cắt đuôi (chaseMax 12s / hideT 4s) + hud vi/en exact + key không nuốt phím + end() dọn dẹp');
{
  // chaseMax: giữ khoảng cách 44m (< loseR 45) cho tới khi mẹ đủ 12s => tự nản
  const W = makeWorld();
  setRide(W, true);
  const st = begin(W, 'ch6_trontme', mod.SPOTS.hangbai(W.city, W.LAYOUT));
  st.honkLeft = 0;
  driveTo(W, st.mom.x, st.mom.z + 20, 0);
  W.cur.tick(0.1, st, W.def, W.K);
  if (W.talks.length) closeTalk(W);
  ok(st.mom.state === 'chase', 'thấy trong 24m => chuyển sang đuổi');
  let guard = 0;
  while (st.reliefT <= 0 && guard < 300) {
    driveTo(W, st.mom.x + 44, st.mom.z, 12); // "chạy" giữ 44m: không kích hoạt loseR
    W.cur.tick(0.1, st, W.def, W.K);
    guard++;
  }
  ok(st.reliefT > 0 && st.mom.state === 'patrol', 'mẹ đuổi đủ 12s (chaseMax) => quay lại tuần tra');
  ok(hasToast(W, 'Thoát rồi. Mẹ Lan đang hỏi đường ông bán phở.'), 'toast "Thoát rồi..." verbatim');

  // hideT: lẫn sau tòa nhà (LOS chắn) 4s => cũng thoát, dù mẹ còn bám
  const W2 = makeWorld();
  setRide(W2, true);
  const st2 = begin(W2, 'ch6_trontme', mod.SPOTS.hangbai(W2.city, W2.LAYOUT));
  st2.honkLeft = 0;
  driveTo(W2, st2.mom.x, st2.mom.z + 20, 0);
  W2.cur.tick(0.1, st2, W2.def, W2.K);
  if (W2.talks.length) closeTalk(W2);
  ok(st2.mom.state === 'chase', 'bài hideT: thấy => đuổi');
  W2.city.colliders = { query: () => [{ minx: -9999, minz: -9999, miny: 0, maxx: 9999, maxz: 9999, maxy: 50 }] };
  let g2 = 0;
  while (st2.reliefT <= 0 && g2 < 300) {
    driveTo(W2, st2.mom.x + 30, st2.mom.z, 12);
    W2.cur.tick(0.1, st2, W2.def, W2.K);
    g2++;
  }
  ok(st2.reliefT > 0 && st2.mom.state === 'patrol', 'ẩn sau tòa nhà 4s (hideT) => mẹ bỏ cuộc');

  // hud vi/en exact theo trạng thái
  const hRelief = W.cur.hud(st, W.def, false);
  ok(hRelief.prog.startsWith('Cắt đuôi được rồi'), 'hud: reliefT => "Cắt đuôi được rồi"');
  ok(W.cur.hud(st, W.def, true).prog.startsWith('Shaken her off!'), 'hud en: "Shaken her off!"');
  st.reliefT = 0;
  st.mom.state = 'chase';
  ok(W.cur.hud(st, W.def, false).prog.startsWith('Mẹ thấy rồi, chạy!'), 'hud: đang bị đuổi => "Mẹ thấy rồi, chạy!"');
  ok(W.cur.hud(st, W.def, true).prog.startsWith('Mom spotted you — RUN!'), 'hud en: "Mom spotted you — RUN!"');
  st.mom.state = 'patrol';
  st.hasVeg = true;
  st.time = 42.3;
  const hv = W.cur.hud(st, W.def, false);
  ok(hv.prog === 'Mẹ chưa thấy — có rau trên xe — còn 43s', 'hud vi exact: ' + hv.prog);
  ok(W.cur.hud(st, W.def, true).prog === 'Mom hasn\'t seen you | veg on board | 43s left', 'hud en exact');
  ok(Math.abs(hv.bar - 42.3 / 200) < 1e-9, 'hud bar = time/200');

  // key không nuốt phím nào (minigame SPACE cũ đã gỡ)
  ok(W.cur.key(KEY('Space'), st, W.def, W.K) === false, 'key(Space) => false');
  ok(W.cur.key(KEY('KeyE'), st, W.def, W.K) === false, 'key(phim khac) => false');
  ok(W.cur.key({ code: 'Space', repeat: true }, st, W.def, W.K) === false, 'key(repeat) => false');
  ok(W.cur.key(null, st, W.def, W.K) === false, 'key(null) => false');

  // cleanup end()
  const before = W.scene.children.length;
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0 && W.scene.children.length === before - 25, 'end(): go 25 prop (quán net 22 + sạp rau group + mẹ Lan + bó rau)');
  ok(st.mom === null && st.greens === null && st.kidP === null && st.veg === null && st.shop === null && st.pick === null,
    'end(): xoa sach tham chieu');
}

// ==================================================================
section('9. tai nguyen chung: shared geometry khong bi dispose');
{
  const badG = ALL_GEO.filter((g) => g.disposed > 0);
  ok(badG.length === 0, 'khong geometry nao bi dispose (' + ALL_GEO.length + ' geometry, 0 dispose)');
  const badM = ALL_MAT.filter((m) => m.disposed > 0);
  ok(badM.length === 0, 'khong material nao bi dispose (' + ALL_MAT.length + ' material, 0 dispose)');
}

console.log('\nKET QUA: ' + pass + ' PASS / ' + fail + ' FAIL');
if (fail > 0) { console.log('KET QUOA: FAIL'); process.exit(1); }
console.log('KET QUOA: OK');
process.exit(0);