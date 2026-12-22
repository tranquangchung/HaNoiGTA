// tools/story_ch5_smoke.mjs
// Smoke test Chương 5 (nhiệm vụ 21–25) chạy headless, KHÔNG cần trình duyệt:
// fake K (toolkit) + fake THREE; gọi thẳng code thật trong src/addons/story_ch5.js.
// Mỗi nhiệm vụ: init -> tick -> thắng, + ít nhất 1 nhánh thua, + kiểm tra dọn dẹp end().
// Chạy: node tools/story_ch5_smoke.mjs   (node >= 16, không dependency)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const srcPath = path.join(__dir, '..', 'src', 'addons', 'story_ch5.js');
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
    state: { x: opts.px ?? 400, z: opts.pz ?? -300, heading: 0, speed: opts.vspeed ?? 0, onFoot: !!opts.onFoot, vehicle: opts.noVeh ? null : veh, dead: false, money: opts.money ?? 500000 },
    money: opts.money ?? 500000,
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
    addMoney: (n) => { W.money = (W.money || 0) + n; player.state.money = (player.state.money || 0) + n; },
    hoso: (vi, en, kind) => { W.hoso = W.hoso || []; W.hoso.push({ vi, en, kind: kind || 'story' }); },
    succeed: (pre, opts) => { W.result = 'win'; W.succeedPre = pre; W.succeedOpts = opts; W.active = false; },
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
// ghim Math.random de test dinh (kèo 95% thua / 5% thắng, shuffle kèo)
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
  console.error('FAIL: story_ch5.js co import — hop dong CHUNG.md yeu cau zero-import');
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
  ok(C.id === 5, 'CHAPTER.id === 5');
  ok(C.title === 'Chương 5 — Bia hơi & tệ nạn', 'title dung: ' + C.title);
  ok(C.quote === 'Mãi keo anh em ơi, dzô!', 'quote dung (KICH_BAN_50)');
  const wantIds = ['ch5m21', 'ch5m22', 'ch5m23', 'ch5m24', 'ch5m25'];
  const wantTitles = ['Dzô đúng nhịp', 'Cược trận cầu', 'Giấc mơ số đề', 'Thuốc lào đầu ngõ', 'Về nhà an toàn'];
  ok(C.missions.length >= 1 && C.missions.length <= 5, 'so nhiem vu hien tai: ' + C.missions.length);
  C.missions.forEach((m, i) => {
    const n = 21 + i;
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
  });
  // joke/caption verbatim (chong drift so voi KICH_BAN_50) — kiem theo so nhiem vu da co
  const byNum = (n) => C.missions.find((m) => m.num === n);
  const j21 = byNum(21);
  if (j21) {
    ok(j21.joke === 'Dzô đúng nhịp. Chỉ có ví là sai nhịp.', 'joke 21');
    ok(j21.captions[0].text === 'Hôm nay khao anh em. Mai ăn mì tôm.' && j21.captions[0].comments[0].user === '@beo_tahien' && j21.captions[0].comments[0].text === 'hôm nay Minh khao, mai Minh khóc 🍺', 'caption 21.1 verbatim');
    ok(j21.captions[1].text === 'Mãi keo 🍻 (keo dính ví)' && j21.captions[1].comments[0].user === '@coi_hangbo', 'caption 21.2 verbatim');
    ok(j21.captions[2].text === 'Tôi không say. Tôi chỉ đang nhìn thế giới hơi nghiêng.' && j21.captions[2].comments[0].user === '@me_Minh', 'caption 21.3 verbatim');
  }
  const j22 = byNum(22);
  if (j22) {
    ok(j22.joke === 'Kèo 9 chọi 1: cửa thắng 5%, cửa mặc áo 95%.', 'joke 22');
    ok(j22.captions[0].text === 'Cá độ là xấu. Tôi biết vì tôi vừa thua 💸' && j22.captions[0].comments[0].user === '@cauberungdong' && j22.captions[0].comments[0].text === 'mặc đẹp đấy, mặc luôn đi', 'caption 22.1 verbatim');
    ok(j22.captions[1].text === 'Hôm nay mặc áo mới. Không phải tôi chọn.' && j22.captions[1].comments[0].user === '@bin_metxi' && j22.captions[1].comments[0].text === 'chào mừng về đội 🐐', 'caption 22.2 verbatim');
    ok(j22.captions[2].text === '5% thắng. Tôi tin vào 5%. 5% không tin tôi.' && j22.captions[2].comments[0].user === '@baTu_nuocche' && j22.captions[2].comments[0].text === 'bà bảo rồi', 'caption 22.3 verbatim');
  }
  const j23 = byNum(23);
  if (j23) {
    ok(j23.captions[0].text === 'Đánh đề là sai. Nhất là đánh ngược.' && j23.captions[0].comments[0].user === '@baTu_nuocche' && j23.captions[0].comments[0].text === 'đánh đề thì về đề, không về thì về nhà', 'caption 23.1 verbatim');
    ok(j23.captions[1].text === 'Mơ thấy mèo. Sáng ra mất tiền. Mèo có lỗi.' && j23.captions[1].comments[0].user === '@co_doxuan' && j23.captions[1].comments[0].text === 'mèo nhà cô à?', 'caption 23.2 verbatim');
    ok(j23.captions[2].text === 'Con số may mắn của tôi là con số tôi không đánh.' && j23.captions[2].comments[0].user === '@beo_tahien' && j23.captions[2].comments[0].text === 'mai cho tao số', 'caption 23.3 verbatim');
  }
  const j24 = byNum(24);
  if (j24) {
    ok(j24.joke === 'Thuốc lào: đúng nhịp là sức, quá tay là ghế đá.', 'joke 24');
    // KICH_BAN_50: "(ảnh mờ, nghiêng 45 độ)" là chỉ dẫn ảnh — text caption chỉ là "Chill 😵‍💫"
    ok(j24.captions[0].text === 'Chill 😵‍💫' && j24.captions[0].comments[0].user === '@ongCuu_ngo5' && j24.captions[0].comments[0].text === 'thanh niên yếu thế, ông rít 10 điếu', 'caption 24.1 verbatim');
    ok(j24.captions[1].text === 'Một hơi thuốc lào, thấy cả Hà Nội quay.' && j24.captions[1].comments[0].user === '@tung_bocdau' && j24.captions[1].comments[0].text === 'quay thế mới gọi là drift', 'caption 24.2 verbatim');
    ok(j24.captions[2].text === 'Tôi nằm mệt mỏi sau một ngày... nằm.' && j24.captions[2].comments[0].user === '@baTu_nuocche' && j24.captions[2].comments[0].text === 'dậy trả tiền điếu cày', 'caption 24.3 verbatim');
    ok(j24.giver.spot === 'hangbo', 'mission 24 dung spot built-in hangbo (quian nuoc Hang Bo)');
  }
  // SPOTS
  ok(typeof mod.SPOTS.tahien === 'function', 'SPOTS.tahien la ham');
  const W0 = makeWorld();
  const ts = mod.SPOTS.tahien(W0.city, W0.LAYOUT);
  ok(Number.isFinite(ts.x) && Number.isFinite(ts.z) && ts.name === 'bia hơi Tạ Hiện', 'SPOTS.tahien so lieu hop le + ten dung');
  // offset tu lake, khong hard-code: doi lake => doi toa do
  const W0b = makeWorld({ lake: { x: 1000, z: 500 } });
  const ts2 = mod.SPOTS.tahien(W0b.city, W0b.LAYOUT);
  ok(Math.abs(ts2.x - 1000) > 1 && Math.abs(ts2.z - 500) > 1, 'tahien di chuyen theo lake (khong hard-code)');
  // dinh: goi 2 lan => giong het
  const ts3 = mod.SPOTS.tahien(W0.city, W0.LAYOUT);
  ok(ts3.x === ts.x && ts3.z === ts.z && ts3.name === ts.name, 'tahien deterministic (2 lan goi giong nhau)');
  // phoco: offset tu oqCenter, di chuyen theo no
  ok(typeof mod.SPOTS.phoco === 'function', 'SPOTS.phoco la ham');
  const ps = mod.SPOTS.phoco(W0.city, W0.LAYOUT);
  ok(Number.isFinite(ps.x) && Number.isFinite(ps.z) && ps.name === 'góc Phố Cổ', 'phoco so lieu hop le + ten dung');
  const W0c = makeWorld();
  W0c.city.pois.oqCenter = { x: 100, z: 200 };
  const ps2 = mod.SPOTS.phoco(W0c.city, W0c.LAYOUT);
  ok(ps2.x === ps.x - (W0.city.pois.oqCenter.x - 100) && ps2.z === ps.z - (W0.city.pois.oqCenter.z - 200), 'phoco offset tu oqCenter (doi oqCenter => doi spot)');
  // sode: cung offset tu oqCenter
  ok(typeof mod.SPOTS.sode === 'function', 'SPOTS.sode la ham');
  const ds = mod.SPOTS.sode(W0.city, W0.LAYOUT);
  ok(Number.isFinite(ds.x) && Number.isFinite(ds.z) && ds.name === 'sạp sổ mơ', 'sode so lieu hop le + ten dung');
  const W0d = makeWorld();
  W0d.city.pois.oqCenter = { x: 100, z: 200 };
  const ds2 = mod.SPOTS.sode(W0d.city, W0d.LAYOUT);
  ok(ds2.x === ds.x - (W0.city.pois.oqCenter.x - 100) && ds2.z === ds.z - (W0.city.pois.oqCenter.z - 200), 'sode offset tu oqCenter (doi oqCenter => doi spot)');
}

// ==================================================================
section('1. mission 21 — dzô đúng nhịp: WIN 5 ly');
{
  const W = makeWorld({ onFoot: true });
  const spot = mod.SPOTS.tahien(W.city, W.LAYOUT);
  const st = begin(W, 'ch5_dzo', spot);
  ok(st.cups === 0 && st.drunk === 0 && st.round === 'lead', 'trang thai dau: 0 ly, 0 men, round lead');
  ok(st.mine.length === 4 && st.table.parent === W.scene, 'ban + 3 ban nhậu add vao scene (st.mine = 4)');
  ok(st.table.children.length === 2 + 5, 'ban co 2 khoi (mat + chan) + 5 ly');
  ok(W.beacons.length === 1 && W.beacons[0].x === spot.x, 'beacon tai spot nguoi giao');
  // round lead -> open (hien "DZÔ!") sau P.lead giay
  ticks(W, 11); // 1.0s lead (0.1*10 >= 1.0)
  ok(st.round === 'open' && hasToast(W, 'DZÔ!'), 'het lead => round open + toast DZÔ!');
  // 5 lan dzô dung nhịp => WIN
  for (let i = 0; i < 5 && !W.result; i++) {
    if (st.round !== 'open') { st.round = 'open'; st.roundT = 0; }
    const used = W.cur.key(KEY('Space'), st, W.def, W.K);
    ok(used === true, 'key Space trong open => true (nuot phim)');
    if (st.round !== 'open') { ticks(W, 11); } // cho round moi mo cua
  }
  ok(W.result === 'win', 'dzô du 5 ly => WIN');
  ok(Math.abs(st.drunk - 0.8) < 1e-9, '5 ly sach => men 0.80 (duoi 1.0 — truc tuyen win)');
  ok(st.table.children[6].scale.y === 0.02, 'ly thu 5 da het (children[6].scale.y = 0.02)');
  ok(st.table.children[1].scale.y === 0.72 && st.table.children[2].scale.y === 0.02, 'chan bàn (children[1], scale.y=0.72) nguyen ven, ly dau (children[2]) da het');
  ok(hasToast(W, 'Ly 5/5'), 'toast ly 5/5');
  const hud = W.cur.hud(st, W.def, false);
  ok(typeof hud.prog === 'string' && hud.prog.includes('Ly bia: 5/5') && Math.abs(hud.bar - (1 - st.drunk)) < 1e-9, 'hud VI: prog + bar = 1 - men');
  const hudEn = W.cur.hud(st, W.def, true);
  ok(hudEn.prog.includes('Beers: 5/5'), 'hud EN co tieng Anh');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0 && st.mine.every(() => true) && st.buds.every((b) => b.parent === null) && st.table.parent === null, 'end(): ban + ban nhậu goi khoi scene');
}

section('1b. mission 21 — LOE: bam som (chua hô) lien tuc => men day => gục');
{
  const W = makeWorld({ onFoot: true });
  const st = begin(W, 'ch5_dzo', mod.SPOTS.tahien(W.city, W.LAYOUT));
  let presses = 0;
  while (!W.result && presses < 20) { W.cur.key(KEY('Space'), st, W.def, W.K); presses++; }
  ok(W.result === 'lose', 'bam som 8 lan (0.14/lan) => men >= 1 => LOSE (sau ' + presses + ' lan)');
  ok(presses === 8, 'dung 8 lan bam (7*0.14=0.98 chua gục, lan 8 => 1.12)');
  ok(hasToast(W, 'Chưa hô'), 'toast bam som');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi thua: don sach');
}

section('1c. mission 21 — LOE: bo ly (khong bam) lien tuc => men day');
{
  const W = makeWorld({ onFoot: true });
  const st = begin(W, 'ch5_dzo', mod.SPOTS.tahien(W.city, W.LAYOUT));
  ticks(W, 200); // ~20s: moi round lead(1.0)+win(0.55) => ~12 round bo ly
  ok(W.result === 'lose' && st.cups === 0, 'bo ly lien tuc => men day => LOSE, khong ly nao duoc tinh');
  ok(st.drunk >= 1, 'men >= 1 (' + st.drunk.toFixed(2) + ')');
  W.cur.end(st, W.def, W.K);
}

section('1d. mission 21 — rang buoc: đang cưỡi xe / paused / dead / phim khac');
{
  // đang cưỡi: tick => toast nhac xuong xe (cooldown), round KHONG chay; key Space => false
  const W = makeWorld({});
  const st = begin(W, 'ch5_dzo', mod.SPOTS.tahien(W.city, W.LAYOUT));
  ticks(W, 30);
  ok(st.roundT === 0 && st.round === 'lead', 'dang cưỡi xe: round dung tich (khong chay)');
  ok(W.toasts.filter((t) => t.vi.includes('bỏ xe đã')).length === 1, 'toast nhac xuong xe co cooldown (1 lan/3s)');
  ok(W.cur.key(KEY('Space'), st, W.def, W.K) === false, 'dang cưỡi xe: Space tra false (main.js con cho phanh)');
  W.cur.end(st, W.def, W.K);
  // paused (dang hoi thoại): tick khong chay round
  const W2 = makeWorld({ onFoot: true });
  const st2 = begin(W2, 'ch5_dzo', mod.SPOTS.tahien(W2.city, W2.LAYOUT));
  W2.ctx.state.paused = true;
  ticks(W2, 20);
  ok(st2.roundT === 0, 'paused: tick return som, roundT = 0');
  W2.ctx.state.paused = false;
  W2.cur.end(st2, W2.def, W2.K);
  // dead: tick khong chay
  const W3 = makeWorld({ onFoot: true });
  const st3 = begin(W3, 'ch5_dzo', mod.SPOTS.tahien(W3.city, W3.LAYOUT));
  W3.player.state.dead = true;
  ticks(W3, 20);
  ok(st3.roundT === 0 && st3.drunk === 0, 'dead: tick return som');
  W3.cur.end(st3, W3.def, W3.K);
  // phim khac Space / repeat => false (khong nuot)
  const W4 = makeWorld({ onFoot: true });
  const st4 = begin(W4, 'ch5_dzo', mod.SPOTS.tahien(W4.city, W4.LAYOUT));
  ok(W4.cur.key(KEY('KeyE'), st4, W4.def, W4.K) === false, 'KeyE => false');
  ok(W4.cur.key({ code: 'Space', repeat: true }, st4, W4.def, W4.K) === false, 'Space repeat => false');
  ok(W4.cur.key(null, st4, W4.def, W4.K) === false, 'key(null) => false (khong nem)');
  W4.cur.end(st4, W4.def, W4.K);
}

// ==================================================================
section('2. mission 22 — LOE 95%: thua kèo => ao M10 + vong Pho Co 4 cot moc');
{
  const W = makeWorld({ onFoot: true });
  const spot = mod.SPOTS.phoco(W.city, W.LAYOUT);
  const st = begin(W, 'ch5_bet', spot);
  ok(st.phase === 'ask' && st.asking === false && st.mine.length === 3, 'trang thai dau: phase ask, 3 fan add scene');
  ok(W.beacons.length === 1 && W.beacons[0].x === spot.x, 'beacon tai spot hoi fan');
  withRandom(0.5, () => {
    ticks(W, 9); // 0.9s >= askDelay 0.8 => mo hop thoai chon keo
    ok(st.asking === true && st.phase === 'ask', 'het askDelay => asking, mo chon keo');
    ok(W.talks.length === 1 && Array.isArray(W.talks[0].o.choices) && W.talks[0].o.choices.length === 3, 'K.talk voi 3 lua chon keo');
    const viSet = st.optsNow.map((c) => c.vi).sort().join('|');
    const defSet = W.def.params.bets.map((c) => c.vi).sort().join('|');
    ok(viSet === defSet, 'optsNow la hoán vi day du 3 kèo (shuffle)');
    const bet0 = st.optsNow[1];
    closeTalk(W, 1); // chon keo so 2
    ok(st.asking === false && st.phase === 'match' && st.pick === bet0, 'pick => phase match, dung kèo da chon');
    ticks(W, 40); // 4.0s >= matchT 3.5 => ro ket qua (0.5 < 0.95 => THUA)
  });
  ok(W.result === null && st.phase === 'lap' && st.result === 'lose', 'random 0.5 < loseP 0.95 => THUA, phase lap');
  ok(W.money === -50000, 'thua => mat stake 50k (W.money = -50000)');
  ok(st.shirt && st.shirt.parent === W.player.group, 'ao M10 duoc gan vao nguoi Minh (player.group)');
  ok(st.cps && st.cps.length === 4, '4 cot moc duoc sinh');
  const oqc = W.city.pois.oqCenter;
  ok(st.cps.every((c) => Math.abs(Math.hypot(c.x - oqc.x, c.z - oqc.z) - 90) < 0.01), 'cot moc nam tren vong ban kinh ringR=90 quanh tam Pho Co (offset, khong hard-code)');
  ok(W.beacons.length === 1 && W.beacons[0].x === st.cps[0].x && W.beacons[0].z === st.cps[0].z, 'beacon do dan den cot moc 1');
  ok(hasToast(W, 'Thua kèo') && hasToast(W, 'mặc áo phe kia'), 'toast thua keo + mặc áo');
  // di het 4 cot moc
  withRandom(0.5, () => {
    for (let i = 0; i < 4 && !W.result; i++) {
      driveTo(W, st.cps[i].x, st.cps[i].z);
      ticks(W, 1);
      if (i < 3) ok(st.cp === i + 1 && W.beacons[0].x === st.cps[i + 1].x, 'qua cot moc ' + (i + 1) + '/4 => beacon chuyen cot tiep');
    }
  });
  ok(st.cp === 4 && st.phase === 'done', 'het 4 cot moc => phase done');
  ok(W.props.length === 1 && W.props[0] === st.kid, 'Cậu bé Rung Động xuat hien qua K.addProp');
  ok(W.talks.length === 1 && W.talks[0].lines.some((l) => l.sp === 'Cậu bé Rung Động' && l.vi === 'Siuuu...'), 'gag "Siuuu..." (giong buon) trong thoại');
  ok(W.talks[0].lines.some((l) => l.vi === '(giọng buồn)'), 'nhan "(giọng buồn)"');
  closeTalk(W, null); // after() => K.succeed()
  ok(W.result === 'win' && W.succeedOpts === undefined, 'close talk => WIN, dung success/captions mac dinh cua def (phia thua)');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0 && st.shirt === null && st.shirt === null, 'end(): don sach (ao M10 + kid + fan)');
  ok(st.kid === null, 'st.kid reset');
}

section('2b. mission 22 — THANG 5%: win ngay, khong mặc áo, success riêng');
{
  const W = makeWorld({ onFoot: true });
  const st = begin(W, 'ch5_bet', mod.SPOTS.phoco(W.city, W.LAYOUT));
  withRandom(0.99, () => {
    ticks(W, 9);
    closeTalk(W, 0);
    ticks(W, 40); // 0.99 >= 0.95 => THANG
  });
  ok(W.result === 'win', 'random 0.99 => THẮNG 5% => succeed ngay');
  ok(W.money === 50000, 'thắng => +50k');
  ok(st.phase === 'done' && st.result === 'win' && st.shirt === null, 'thắng: phase done, khong co ao');
  ok(W.succeedOpts && Array.isArray(W.succeedOpts.success) && W.succeedOpts.success.length === 2, 'thắng: success rieng qua K.succeed(null, opts)');
  ok(W.succeedOpts && W.succeedOpts.captions === undefined, 'thắng: captions mac dinh (def)');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi thắng: don sach');
}

section('2c. mission 22 — LOE vong: het lapT 150s khong du cot moc => fail');
{
  const W = makeWorld({ onFoot: true });
  const st = begin(W, 'ch5_bet', mod.SPOTS.phoco(W.city, W.LAYOUT));
  withRandom(0.5, () => {
    ticks(W, 9);
    closeTalk(W, 0);
    ticks(W, 40); // => lap
    ok(st.phase === 'lap', 'vao phase lap');
    driveTo(W, 5000, 5000); // lac xa Pho Co
    ticks(W, 1600); // 160s > 150s
  });
  ok(W.result === 'lose', 'het gio => LOSE (failMission)');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0 && st.shirt === null, 'end() sau khi thua vong: ao + fan sach');
}

section('2d. mission 22 — rang buoc: paused / key fallback / hud');
{
  // paused giua luc coi keo: matchT dung tich
  const W = makeWorld({ onFoot: true });
  const st = begin(W, 'ch5_bet', mod.SPOTS.phoco(W.city, W.LAYOUT));
  withRandom(0.5, () => {
    ticks(W, 9);
    closeTalk(W, 0);
    ticks(W, 10); // matchT = 1.0
    ok(Math.abs(st.matchT - 1.0) < 1e-9, 'matchT chay deu khi khong paused');
    W.ctx.state.paused = true;
    ticks(W, 20);
    ok(Math.abs(st.matchT - 1.0) < 1e-9, 'paused: tick return som, matchT = 1.0');
    W.ctx.state.paused = false;
  });
  // key fallback so: asking ma hộp thoại bien mat => Digit chon duoc
  st.phase = 'ask'; st.asking = true; st.optsNow = W.def.params.bets.slice(); st.pick = null;
  ok(W.cur.key(KEY('Digit2'), st, W.def, W.K) === true, 'fallback Digit2 khi asking => true');
  ok(st.phase === 'match' && st.pick === st.optsNow[1], 'fallback chon dung keo so 2');
  st.phase = 'ask'; st.asking = false;
  ok(W.cur.key(KEY('Digit1'), st, W.def, W.K) === false, 'khong asking => Digit tra false');
  // hud theo phase
  st.phase = 'lap'; st.lapT = 30; st.cp = 1; st.cps = [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 2, z: 0 }, { x: 3, z: 0 }];
  const hudLap = W.cur.hud(st, W.def, false);
  ok(hudLap.prog.includes('1/4') && hudLap.prog.includes('cột mốc') && Math.abs(hudLap.bar - (1 - 30 / 150)) < 1e-9, 'hud lap: prog 1/4 + bar con gio');
  const hudLapEn = W.cur.hud(st, W.def, true);
  ok(hudLapEn.prog.includes('1/4') && hudLapEn.prog.includes('markers'), 'hud lap EN');
  st.phase = 'match'; st.matchT = 1;
  ok(W.cur.hud(st, W.def, false).prog.includes('thắng 5% / thua 95%'), 'hud match: ty le 5/95');
  W.cur.end(st, W.def, W.K);
}

// ==================================================================
section('3. mission 23 — so mo: giac mo meo vang => chon 73 => ve 37 => tra no => WIN');
{
  const W = makeWorld({ onFoot: true });
  const spot = mod.SPOTS.sode(W.city, W.LAYOUT);
  const st = begin(W, 'ch5_de', spot);
  ok(st.phase === 'dream' && st.asking === false, 'trang thai dau: phase dream, chua hoi');
  ok(st.mine.length === 2 && st.stall.parent === W.scene && st.cat.parent === W.scene, 'sap so mo + meo vang add vao scene (st.mine = 2)');
  ok(st.stall.children.length === 3 && st.cat.children.length === 5, 'sap co 3 khoi (than + bia + trang), meo co 5 khoi (than + dau + 2 tai + duoi)');
  ok(W.beacons.length === 1 && W.beacons[0].x === spot.x, 'beacon tai spot ong ban so mo');
  withRandom(0.5, () => {
    ticks(W, 9); // 0.9s >= dreamT 0.8 => mo thoại giac mo + chon so
    ok(st.asking === true && st.phase === 'dream', 'het dreamT => mo thoại giac mo');
    ok(W.talks.length === 1 && Array.isArray(W.talks[0].o.choices) && W.talks[0].o.choices.length === 3, 'K.talk voi 3 lua chon con so');
    ok(W.talks[0].lines.some((l) => l.sp === 'Mèo vàng (trong mơ)'), 'giong meo vang trong giac mo');
    ok(W.talks[0].lines.some((l) => l.vi.includes('số 73')), 'so 73 hien trong thoại tra so');
    const pick73 = st.optsNow.find((c) => c.num === '73');
    closeTalk(W, st.optsNow.indexOf(pick73)); // chon 73 — theo so mo
    ok(st.phase === 'draw' && st.pick === pick73, 'pick 73 => phase draw');
    ok(hasToast(W, 'chờ về số'), 'toast dat cuoc');
    ticks(W, 35); // 3.5s >= drawT 3.0 => ve so
  });
  ok(st.phase === 'debt', 'het drawT => phase debt (danh so nao cung thua)');
  ok(hasToast(W, 'Về 37') && hasToast(W, 'đảo ngược chiều'), 'toast ve 37 + gag dao nguoc 73/37');
  ok(W.player.state.money === 500000, 'chua mat tien cho den khi tra no');
  ticks(W, 15); // >= debtT 1.2 => Ba Tu xuat hien + thoại
  ok(W.props.length === 1 && W.props[0] === st.ba, 'Ba Tu xuat hien qua K.addProp');
  ok(W.talks.length === 1 && W.talks[0].lines.some((l) => l.sp === 'Bà Tư' && l.vi === 'Đã bảo rồi mà.'), 'Ba Tu: "Đã bảo rồi mà."');
  closeTalk(W, null); // after => tra no + succeed
  ok(W.result === 'win', 'tra no xong => WIN (luon thua cung complete)');
  ok(W.player.state.money === 480000, 'tra no 20k => con 480k');
  ok(W.succeedOpts === undefined, 'dung success/captions mac dinh cua def');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0 && st.ba === null && st.cat === null && st.stall === null, 'end(): don sach sap + meo + Ba Tu');
}

section('3b. mission 23 — so khong phai 73 cung thua + rang buoc (paused/dead/fallback/hud)');
{
  const W = makeWorld({ onFoot: true });
  const st = begin(W, 'ch5_de', mod.SPOTS.sode(W.city, W.LAYOUT));
  withRandom(0.9, () => {
    ticks(W, 9);
    const pick21 = st.optsNow.find((c) => c.num === '21');
    closeTalk(W, st.optsNow.indexOf(pick21));
    ok(st.pick === pick21 && st.phase === 'draw', 'chon 21 => phase draw');
    ticks(W, 35);
  });
  ok(hasToast(W, 'Trúng gì đâu') && !hasToast(W, 'đảo ngược chiều'), 'so 21 => van thua, khong co gag 73/37');
  ok(st.phase === 'debt', 'van vao phase debt');
  W.cur.end(st, W.def, W.K);
  // paused giua luc cho ve so: waitT dung tich
  const W2 = makeWorld({ onFoot: true });
  const st2 = begin(W2, 'ch5_de', mod.SPOTS.sode(W2.city, W2.LAYOUT));
  withRandom(0.5, () => {
    ticks(W2, 9);
    closeTalk(W2, 0);
    ticks(W2, 10); // drawT = 1.0
    ok(Math.abs(st2.waitT - 1.0) < 1e-9, 'waitT chay deu khi khong paused (1.0)');
    W2.ctx.state.paused = true;
    ticks(W2, 20);
    ok(Math.abs(st2.waitT - 1.0) < 1e-9, 'paused: tick return som, waitT dung 1.0');
    W2.ctx.state.paused = false;
  });
  // dead: tick khong chay
  const W3 = makeWorld({ onFoot: true });
  const st3 = begin(W3, 'ch5_de', mod.SPOTS.sode(W3.city, W3.LAYOUT));
  W3.player.state.dead = true;
  ticks(W3, 20);
  ok(st3.waitT === 0 && st3.phase === 'dream', 'dead: tick return som');
  W3.cur.end(st3, W3.def, W3.K);
  // key fallback so: asking ma hop thoai bien mat => Digit chon duoc
  st2.phase = 'dream'; st2.asking = true; st2.optsNow = W2.def.params.choices.slice(); st2.pick = null;
  ok(W2.cur.key({ code: 'Digit2', repeat: true }, st2, W2.def, W2.K) === false, 'Digit repeat => false');
  ok(W2.cur.key(KEY('Digit3'), st2, W2.def, W2.K) === true, 'fallback Digit3 khi asking => true');
  ok(st2.phase === 'draw' && st2.pick === st2.optsNow[2], 'fallback chon dung so thu 3');
  st2.asking = false;
  ok(W2.cur.key(KEY('Digit1'), st2, W2.def, W2.K) === false, 'khong asking => Digit tra false');
  ok(W2.cur.key(KEY('KeyQ'), st2, W2.def, W2.K) === false, 'KeyQ => false');
  // hud theo phase
  st2.pick = { num: '73' }; st2.waitT = 1.0;
  const hudD = W2.cur.hud(st2, W2.def, false);
  ok(hudD.prog.includes('73') && hudD.prog.includes('Chờ về số') && Math.abs(hudD.bar - (1 - 1.0 / 3.0)) < 1e-9, 'hud draw: prog + bar');
  ok(W2.cur.hud(st2, W2.def, true).prog.includes('Waiting for the draw'), 'hud draw EN');
  st2.phase = 'debt';
  ok(W2.cur.hud(st2, W2.def, false).prog.includes('Bà Tư'), 'hud debt: Ba Tu');
  st2.phase = 'dream'; st2.asking = false; st2.waitT = 0;
  ok(W2.cur.hud(st2, W2.def, false).prog.includes('sạp sổ mơ'), 'hud dream mac dinh');
  W2.cur.end(st2, W2.def, W2.K);
}

// ==================================================================
section('4. mission 24 — thuan lao: rit dung nhip 4 diau => WIN');
{
  const W = makeWorld({ onFoot: true });
  const spot = W.K.resolveSpot('hangbo');
  const st = begin(W, 'ch5_lao', spot);
  ok(st.pipes === 0 && st.sick === 0 && st.round === 'lead', 'trang thai dau: 0 diau, 0 say, round lead');
  ok(st.mine.length === 2 && st.table.parent === W.scene && st.op.parent === W.scene, 'ban nuoc + ong cu add vao scene (st.mine = 2)');
  ok(st.table.children.length === 5, 'bo ban co 5 khoi (mat + chan + ong + bat + binh nuoc)');
  ok(Math.abs(st.table.children[2].rotation.z - Math.PI / 2) < 1e-9, 'ong dieu cay nam ngang (rotation.z = PI/2)');
  ok(W.beacons.length === 1 && W.beacons[0].x === spot.x, 'beacon tai spot ong cu');
  // round lead -> open (hien "RÍT!") sau P.lead giay
  ticks(W, 12); // 1.2s >= lead 1.1
  ok(st.round === 'open' && hasToast(W, 'RÍT!'), 'het lead => round open + toast RÍT!');
  // 4 lan rit dung nhip => WIN
  for (let i = 0; i < 4 && !W.result; i++) {
    if (st.round !== 'open') { st.round = 'open'; st.roundT = 0; }
    const used = W.cur.key(KEY('Space'), st, W.def, W.K);
    ok(used === true, 'key Space trong open => true (nuot phim)');
    if (st.round !== 'open') ticks(W, 12); // cho cua so moi mo
  }
  ok(W.result === 'win', 'rit du 4 diau => WIN');
  ok(Math.abs(st.sick - 0.48) < 1e-9, '4 diau sach => say 0.48 (duoi 1.0 — truc tuyen win)');
  ok(hasToast(W, 'Điếu 4/4'), 'toast diau 4/4');
  const hud = W.cur.hud(st, W.def, false);
  ok(hud.prog.includes('Điếu: 4/4') && hud.prog.includes('say: 48%') && Math.abs(hud.bar - 0.52) < 1e-9, 'hud VI: prog + bar = 1 - say');
  ok(W.cur.hud(st, W.def, true).prog.includes('Pipes: 4/4'), 'hud EN co tieng Anh');
  const tb = st.table, op = st.op;
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0 && tb.parent === null && op.parent === null, 'end(): ban + ong cu goi khoi scene');
  ok(st.op === null && st.table === null, 'end(): st.op/st.table reset');
}

section('4b. mission 24 — LOE: bam som (qua tay) lien tuc => say day => lan ra');
{
  const W = makeWorld({ onFoot: true });
  const st = begin(W, 'ch5_lao', W.K.resolveSpot('hangbo'));
  let presses = 0;
  while (!W.result && presses < 20) { W.cur.key(KEY('Space'), st, W.def, W.K); presses++; }
  ok(W.result === 'lose', 'bam som 5 lan (0.22/lan) => say >= 1 => LOSE (sau ' + presses + ' lan)');
  ok(presses === 5, 'dung 5 lan bam (4*0.22=0.88 chua lan ra, lan 5 => 1.10)');
  ok(hasToast(W, 'Quá tay'), 'toast qua tay');
  W.cur.end(st, W.def, W.K);
  ok(st.mine.length === 0, 'end() sau khi thua: don sach');
}

section('4c. mission 24 — LOE: troi nhip (khong bam) lien tuc => say day');
{
  const W = makeWorld({ onFoot: true });
  const st = begin(W, 'ch5_lao', W.K.resolveSpot('hangbo'));
  ticks(W, 220); // ~22s: moi round lead(1.1)+open(0.23) => ~15 lan troi nhip > 10
  ok(W.result === 'lose' && st.pipes === 0, 'troi nhip lien tuc => say day => LOSE, khong diau nao duoc tinh');
  ok(st.sick >= 1, 'say >= 1 (' + st.sick.toFixed(2) + ')');
  W.cur.end(st, W.def, W.K);
}

section('4d. mission 24 — rang buoc: dang cuoi xe / paused / dead / phim khac / hud mac dinh');
{
  // đang cưỡi: tick => toast nhắc xuống xe (cooldown), round KHÔNG chạy; key Space => false
  const W = makeWorld({});
  const st = begin(W, 'ch5_lao', W.K.resolveSpot('hangbo'));
  ticks(W, 30);
  ok(st.roundT === 0 && st.round === 'lead', 'dang cuoi xe: round dung tich (khong chay)');
  ok(W.toasts.filter((t) => t.vi.includes('bỏ xe xuống đã')).length === 1, 'toast nhac xuong xe co cooldown (1 lan/4s)');
  ok(W.cur.key(KEY('Space'), st, W.def, W.K) === false, 'dang cuoi xe: Space tra false (main.js con cho phanh)');
  W.cur.end(st, W.def, W.K);
  // paused: tick khong chay round
  const W2 = makeWorld({ onFoot: true });
  const st2 = begin(W2, 'ch5_lao', W2.K.resolveSpot('hangbo'));
  W2.ctx.state.paused = true;
  ticks(W2, 20);
  ok(st2.roundT === 0, 'paused: tick return som, roundT = 0');
  W2.ctx.state.paused = false;
  // dead: tick khong chay
  const W3 = makeWorld({ onFoot: true });
  const st3 = begin(W3, 'ch5_lao', W3.K.resolveSpot('hangbo'));
  W3.player.state.dead = true;
  ticks(W3, 20);
  ok(st3.roundT === 0 && st3.sick === 0, 'dead: tick return som');
  W3.cur.end(st3, W3.def, W3.K);
  // phim khac Space / repeat => false (khong nuot)
  const W4 = makeWorld({ onFoot: true });
  const st4 = begin(W4, 'ch5_lao', W4.K.resolveSpot('hangbo'));
  ok(W4.cur.key(KEY('KeyE'), st4, W4.def, W4.K) === false, 'KeyE => false');
  ok(W4.cur.key({ code: 'Space', repeat: true }, st4, W4.def, W4.K) === false, 'Space repeat => false');
  ok(W4.cur.key(null, st4, W4.def, W4.K) === false, 'key(null) => false (khong nem)');
  const hud0 = W4.cur.hud(st4, W4.def, false);
  ok(hud0.prog.includes('Điếu: 0/4') && hud0.prog.includes('say: 0%') && hud0.bar === 1, 'hud mac dinh: 0/4 + say 0% + bar 1');
  W4.cur.end(st4, W4.def, W4.K);
}

// ==================================================================
section('9. tai nguyen chung: shared geometry khong bi dispose');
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