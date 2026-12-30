// tools/story_ch3_smoke.mjs — smoke test cho src/addons/story_ch3.js (Chương 3).
//
// Chạy:  node tools/story_ch3_smoke.mjs      (từ ROOT, node v16)
// Exit:  0 nếu mọi assert PASS; khác 0 nếu có FAIL.
//
// Cách làm: chép story_ch3.js ra thư mục tạm thành .mjs rồi import (node v16
// không import .js ESM trực tiếp — xem tools/syntax.sh). K/THREE/ctx là đồ giả:
//   - K giả đúng chữ ký theo CHUNG.md (px/pz/dist/speed/talk/toast/setBeacon/
//     addProp/addMoney/persist/save/succeed/fail/isActive...).
//   - talk giả phản chiếu khung thật: có người chơi + choices -> onPick(c,i);
//     headless (không choices hoặc không người chơi) -> after() only.
//   - khung giả chạy đúng thứ tự thật: st.t += h TRƯỚC khi gọi tick (điều phối
//     lưu ý (a)), ctx.state.impact có giá trị cũ từ trước (lưu ý (b)).
//   - đường bộ khớp hình học thật (src/world/20_city.js): vòng hồ Tây 24 nút
//     ellipse 440x370 quanh (-560,-620); vòng hồ Gươm 28 nút ellipse 272x232;
//     lưới phố cổ OQ 62m; lưới khu hiện đại; vuông Ba Đình.
//
// Mỗi nhiệm vụ: ít nhất 1 nhánh THẮNG và 1 nhánh THUA với assert chặt —
// logic sai thì test phải FAIL. Toạ độ chỉ xuất hiện trong fake city của test.

import fs from 'fs';
import path from 'path';
import os from 'os';
import { pathToFileURL } from 'url';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'src', 'addons', 'story_ch3.js');

// ---------------- import module chương 3 (đã chép ra .mjs) ----------------
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ch3_smoke_'));
const modPath = path.join(tmpDir, 'story_ch3.mjs');
fs.copyFileSync(SRC, modPath);
// story_ch3 imports two neighbours
for (const f of ['tro_batga.js', 'dong_xe.js']) fs.copyFileSync(path.join(ROOT, 'src/addons', f), path.join(tmpDir, f));
fs.writeFileSync(path.join(path.dirname(modPath), 'package.json'), '{"type":"module"}');
const { CHAPTER, SPOTS, TYPES } = await import(pathToFileURL(modPath).href);

// ---------------- theo dõi kết quả ----------------
let nPass = 0, nFail = 0;
function ok(cond, msg) {
  if (cond) { nPass++; } else { nFail++; console.log('  FAIL: ' + msg); }
}
function section(name) { console.log('== ' + name); }

// ---------------- three.js giả ----------------
class V3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  setScalar(v) { return this.set(v, v, v); }
}
class Obj3D {
  constructor() {
    this.position = new V3(); this.rotation = new V3();
    this.scale = new V3(1, 1, 1); this.children = [];
  }
  add(o) { this.children.push(o); return this; }
}
class Group extends Obj3D {}
class Mesh extends Obj3D {
  constructor(g, m) { super(); this.geometry = g; this.material = m; }
}
class Geo { dispose() {} }
class Mat { constructor(p) { Object.assign(this, p || {}); } dispose() {} }
const FakeTHREE = {
  Group, Mesh,
  BoxGeometry: Geo, CylinderGeometry: Geo, ConeGeometry: Geo, SphereGeometry: Geo,
  MeshLambertMaterial: Mat,
  Color: class { constructor(c) { this.c = c; } },
};

// ---------------- LAYOUT + city giả (khớp 00_const.js / 20_city.js) ----------------
const LAYOUT = {
  lake: { x: 0, z: 0, rx: 250, rz: 210 },
  oq: { x0: 320, z0: -618, x1: 878, z1: -60 },
  oqStreet: 62,
  baDinh: { x: -620, z: 120, sq: 260 },
  tayLake: { x: -560, z: -620, rx: 400, rz: 330 },
  modern: { x0: 380, z0: 420, x1: 980, z1: 980 },
  ring: { z: 760, x0: -200, x1: 1100 },
};
const POIS = {
  modern: { x: 690, z: 700 },
  tranQuoc: { x: -250, z: -430 },
  tayHo: { x: -560, z: -620 },
};

function fakeCity() {
  const nodes = [];
  for (let k = 0; k < 24; k++) {           // vòng hồ Tây
    const a = (k / 24) * Math.PI * 2;
    nodes.push({ x: -560 + Math.cos(a) * 440, z: -620 + Math.sin(a) * 370 });
  }
  for (let k = 0; k < 28; k++) {           // vòng hồ Gươm
    const a = (k / 28) * Math.PI * 2;
    nodes.push({ x: Math.cos(a) * 272, z: Math.sin(a) * 232 });
  }
  for (let i = 0; i <= 9; i++)             // lưới phố cổ OQ
    for (let j = 0; j <= 9; j++) nodes.push({ x: 320 + 62 * i, z: -60 - 62 * j });
  for (const mx of [420, 540, 660, 780, 900])   // lưới khu hiện đại
    for (const mz of [460, 580, 700, 820, 940]) nodes.push({ x: mx, z: mz });
  for (const x of [-810, -620, -430])      // chu vi Ba Đình
    for (const z of [-70, 120, 310]) nodes.push({ x, z });
  const lightsPoles = [];
  for (let i = 0; i <= 9; i++)             // cột đèn phố cổ: (320+62i, -60-62j+5.8)
    for (let j = 0; j <= 9; j++) lightsPoles.push({ x: 320 + 62 * i, z: -60 - 62 * j + 5.8 });
  lightsPoles.push({ x: 690, z: 465.8 }, { x: 752, z: 465.8 }); // mồi nhử ngoài hàng OQ
  // the ring's edges, plus the one side street that leaves it (first leg of m14, away from the lake)
  const edges = [];
  for (let k = 0; k < 24; k++) edges.push({ a: k, b: (k + 1) % 24 });
  edges.push({ a: 5, b: nodes.length });
  nodes.push({ x: nodes[5].x - 60, z: nodes[5].z + 250 });
  return { pois: POIS, roads: { nodes, edges }, lightsPoles };
}

// ---------------- môi trường giả: weather / traffic / ctx ----------------
function makeEnv() {
  const env = {
    city: fakeCity(),
    clock: 0,                // đồng hồ đèn giao thông (giây)
    raining: false,
    rainCalls: [],           // mọi lệnh weather.forceRain(sec)
    lightFn: () => 'green',  // kết quả traffic.lightsAt(x,z)
    trafficExists: true,
    playerPresent: true,     // true: có choices -> onPick; false: headless -> after()
    pickIdx: 0,              // chỉ số lựa chọn "người chơi"
    onFoot: false,           // SUA mục 5: true = người chơi đang xuống xe
  };
  env.ctx = {
    // cú va cũ từ trước khi nhiệm vụ bắt đầu (điều phối lưu ý (b))
    state: { impact: { t: 5, speed: 30, x: 0, z: 0 } },
    // SUA mục 6: ví người chơi — money thật nằm ở ctx.player.state.money
    // (main.js:405/414, collect.js:334); test ghi đè được qua env.ctx.player
    player: { state: { money: 100000 } },
    scene: { fog: { density: 0.0018 } },
    weather: {
      isRaining: () => env.raining,
      forceRain: (sec) => { env.rainCalls.push(sec); env.raining = sec > 0; },
    },
    traffic: env.trafficExists ? { lightsAt: (x, z) => env.lightFn(x, z) } : undefined,
    city: env.city,
  };
  return env;
}

// ---------------- K giả ----------------
function makeK(env) {
  const bot = { x: 0, z: 0, spd: 0 };
  const K = {
    ctx: env.ctx,
    THREE: FakeTHREE,
    KIT: { uiGold: 0xffd166, uiRed: 0xff4d6d, uiGreen: 0x8aff6a, shirt: [0xc0392b, 0x2980b9, 0x27ae60, 0xf39c12, 0x8e44ad, 0x16a085] },
    LAYOUT,
    clamp: (v, lo, hi) => Math.min(hi, Math.max(lo, v)),
    px: () => bot.x,
    pz: () => bot.z,
    dist: (x, z) => Math.hypot(bot.x - x, bot.z - z),
    speed: () => bot.spd,
    onScooter: () => !env.onFoot,   // SUA mục 5
    dead: () => false,
    toasts: [],
    toast: (vi, en, color) => { K.toasts.push({ vi: String(vi), en: String(en), color: String(color) }); },
    // K.cue (code133 ch3m13): ghi lại để test được — thật vẽ chữ to giữa màn
    cues: [],
    cue: (vi, en, color, secs, scale) => { K.cues.push({ vi: String(vi), en: String(en), secs, scale }); },
    resolveSpot: (name) => {
      if (!SPOTS[name]) throw new Error('unknown spot: ' + name);
      const s = SPOTS[name](env.city, LAYOUT);
      return K.snapPoint(s.x, s.z);
    },
    snapPoint: (x, z) => {
      let best = null, bd = Infinity;
      for (const n of env.city.roads.nodes) {
        const d = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z);
        if (d < bd) { bd = d; best = n; }
      }
      return best ? { x: best.x, z: best.z } : { x, z };
    },
    dryPoint: (x, z) => ({ x, z }),
    roadDist: () => 0,
    beacons: [],
    setBeacon: (list) => { K.beacons = list; },
    props: [],
    kerb: (p) => ({ ...p }),   // no streets in this stub: the spot is already off the road
    addProp: (obj, x, z) => { K.props.push({ obj, x, z }); return obj; },
    dropProp: (obj) => {
      const i = K.props.findIndex((p) => p.obj === obj);
      if (i >= 0) K.props.splice(i, 1);
    },
    makeNpc: (color, bag) => ({ npc: true, color, bag }),
    makeParkedScooter: (color) => ({ scooter: true, color }),
    // LOI #64: K.pax trả null — đúng contract headless của hệ pax (#56): không
    // có scene/lib thật thì chương chạy tuyến cũ như trước, mọi call site đều
    // có guard null ("bảo hiểm: handle biến mất → chạy như bản cũ"; xem ghi chú
    // rideFinish trong story_ch10.js). Rig pax thật được test qua smoke ch2/
    // frame (story.js thật) + QA nhiệm vụ trong trình duyệt, không qua smoke này.
    pax: () => null,
    makePoliceCar: () => ({ police: true }),
    money: 0,   // SUA mục 6: tổng delta addMoney trong nhiệm vụ
    addMoney: (n) => {
      K.money += n;
      // giống addMoneyGuard (story.js): ghi vào object có .money số đầu tiên
      const p = K.ctx.player && K.ctx.player.state;
      if (p && typeof p.money === 'number') p.money += n;
    },
    talkCalls: [],
    talk: (lines, opts) => {
      K.talkCalls.push({ lines, opts, hasChoices: !!(opts && opts.choices) });
      if (opts && opts.choices && env.playerPresent) {
        const idx = env.pickIdx;
        opts.onPick(opts.choices[idx], idx);
      } else if (opts && opts.after) {
        opts.after();
      }
    },
    hoso: () => {},
    save: env.save || {},   // SUA mục 6: test preset được K.save.ch3.love qua env.save
    persistCount: 0,
    persist: () => { K.persistCount++; },
    won: false, failed: false,
    succeedCount: 0, failCount: 0,
    preLines: null,
    succeed: (pre) => { K.succeedCount++; K.won = true; K.preLines = pre || []; },
    fail: () => { K.failCount++; K.failed = true; },
    isActive: () => !K.won && !K.failed,
  };
  return { K, bot };
}

// ---------------- bộ chạy nhiệm vụ ----------------
// Mô phỏng đúng thứ tự khung: st.t += h TRƯỚC tick (điều phối lưu ý (a)),
// rồi script điều khiển xe, rồi TYPES.tick, rồi kiểm tra thắng/thua.
function runMission(env, typeName, spotName, script, maxT) {
  const def = CHAPTER.missions.find((m) => m.type === typeName);
  if (!def) throw new Error('mission not found: ' + typeName);
  const { K, bot } = makeK(env);
  const spot = K.resolveSpot(spotName);
  bot.x = spot.x; bot.z = spot.z;
  const st = { t: 0 };
  TYPES[typeName].init(st, def, spot, K);
  let t = 0;
  const h = 1 / 30;
  while (!K.won && !K.failed && t < maxT) {
    st.t += h;
    env.clock += h;
    script(st, K, bot, t, h, env);
    TYPES[typeName].tick(h, st, def, K);
    t += h;
  }
  const timedOut = !K.won && !K.failed;
  if (TYPES[typeName].end) TYPES[typeName].end(st, def, K);
  const hudVi = TYPES[typeName].hud(st, def, false);
  const hudEn = TYPES[typeName].hud(st, def, true);
  return { K, bot, st, def, t, timedOut, hudVi, hudEn };
}

function checkHud(r, label) {
  ok(r.hudVi && typeof r.hudVi.prog === 'string' && r.hudVi.prog.length > 0,
    label + ': hud VI prog không rỗng');
  ok(r.hudVi && Number.isFinite(r.hudVi.bar) && r.hudVi.bar >= 0 && r.hudVi.bar <= 1,
    label + ': hud VI bar trong [0,1]');
  ok(r.hudEn && typeof r.hudEn.prog === 'string' && r.hudEn.prog.length > 0,
    label + ': hud EN prog không rỗng');
}

function countToasts(K, needle) {
  return K.toasts.filter((tt) => tt.vi.indexOf(needle) >= 0).length;
}

// chạy xe về waypoint hiện tại với tốc độ không đổi
// m15: chạy theo mốc, tới xe kem thì dừng hẳn (stop=false: cứ chạy ngang qua)
function followDate(spd, stop = true) {
  const go = followWps((s) => s.goal, spd);      // the flag on the map: an unsold cart nearby, else the next bit of lakeside
  return (st, K, bot, t, h) => {
    const w = st.goal;
    if (stop && w && w.ice && !w.sold && Math.hypot(w.x - bot.x, w.z - bot.z) < 4) { bot.spd = 0; return; }
    go(st, K, bot, t, h);
  };
}
function followWps(getTarget, spd) {
  return (st, K, bot, t, h) => {
    const w = getTarget(st);
    if (!w) { bot.spd = 0; return; }
    const dx = w.x - bot.x, dz = w.z - bot.z;
    const d = Math.hypot(dx, dz);
    bot.spd = spd;
    if (d > 1e-6) {
      const step = Math.min(spd * h, d);
      bot.x += (dx / d) * step;
      bot.z += (dz / d) * step;
    }
  };
}

// ---------------- T0: cấu trúc CHAPTER/SPOTS/TYPES ----------------
section('T0 — cấu trúc chương');
{
  ok(CHAPTER.id === 3, 'CHAPTER.id === 3');
  ok(CHAPTER.missions.length === 5, 'đủ 5 nhiệm vụ');
  const nums = CHAPTER.missions.map((m) => m.num);
  ok(nums.join(',') === '11,12,13,14,15', 'num 11..15');
  const ids = CHAPTER.missions.map((m) => m.id);
  ok(ids.join(',') === 'ch3m11,ch3m12,ch3m13,ch3m14,ch3m15', 'id ch3m11..ch3m15');
  ok(CHAPTER.missions.every((m) => m.type.indexOf('ch3_') === 0), 'type đều prefix ch3_');
  ok(CHAPTER.missions.every((m) => TYPES[m.type] &&
    typeof TYPES[m.type].init === 'function' &&
    typeof TYPES[m.type].tick === 'function' &&
    typeof TYPES[m.type].hud === 'function'), 'mỗi type có init/tick/hud');
  ok(Object.keys(SPOTS).sort().join(',') === 'dcv,giangvo,kimma,thannien,vongho', 'đủ 5 SPOTS');
  for (const name of Object.keys(SPOTS)) {
    const s = SPOTS[name](fakeCity(), LAYOUT);
    ok(Number.isFinite(s.x) && Number.isFinite(s.z), 'SPOTS.' + name + ' toạ độ hữu hạn');
  }
  for (const m of CHAPTER.missions) {
    ok(!!m.giver && !!m.giver.spot && SPOTS[m.giver.spot], m.id + ': giver.spot ∈ SPOTS');
    ok(Array.isArray(m.intro) && m.intro.length > 0 &&
      m.intro.every((l) => l && typeof l.vi === 'string'), m.id + ': intro[{sp,vi}]');
    ok(!!m.objective && typeof m.objective.vi === 'string' && typeof m.objective.en === 'string',
      m.id + ': objective vi+en');
    ok(Array.isArray(m.success) && m.success.length > 0, m.id + ': success[]');
    ok(Array.isArray(m.fail) && m.fail.length > 0, m.id + ': fail[]');
    ok(typeof m.joke === 'string' && m.joke.length > 0, m.id + ': joke');
    ok(Array.isArray(m.captions) && m.captions.length === 3 &&
      m.captions.every((c) => typeof c.text === 'string' && Array.isArray(c.comments) &&
        c.comments.every((cc) => typeof cc.user === 'string' && typeof cc.text === 'string')),
      m.id + ': captions[3] có .text + .comments[]');
  }
  const m13 = CHAPTER.missions.find((m) => m.num === 13);
  // SUA_Q2_V1 mục 2: kịch bản không có 📒, sổ anh Phong chỉ ghi vi phạm =>
  // không nhiệm vụ nào được bật hoso (m13 trước đây bật true — phải bị bắt lại)
  ok(CHAPTER.missions.every((m) => m.hoso === false), 'không nhiệm vụ nào hoso: true (SUA mục 2)');
  ok(m13.hosoVi === undefined && m13.hosoEn === undefined, 'm13: không còn hosoVi/hosoEn');
  ok(CHAPTER.missions[0].reward === 80000, 'm11 reward 80000');
  ok(CHAPTER.missions[1].reward === 50000, 'm12 reward 50000');
  ok(m13.reward === 150000, 'm13 reward 150000');
  ok(CHAPTER.missions[3].reward === undefined && CHAPTER.missions[4].reward === undefined,
    'm14/m15 không có reward (khung phải guard)');
  const src = fs.readFileSync(SRC, 'utf8');
  ok((src.match(/^\s*import\s.*$/gm) || []).every((l) => /from '\.\/[a-z_]+\.js'/.test(l)) && src.indexOf('require(') < 0, 'addon chỉ import hàng xóm cùng thư mục');
}

// ---------------- m11 ch3_rush: T1 thắng mượt, T2 thắng va chạm, T3 hết giờ ----------------
section('T1 — m11 chạy mượt tới đích: bo 60k, không toast va chạm');
{
  const env = makeEnv();
  const dest = { x: -430, z: -70 };
  const r = runMission(env, 'ch3_rush', 'kimma', (st, K, bot, t, h) => {
    const dx = dest.x - bot.x, dz = dest.z - bot.z;
    const d = Math.hypot(dx, dz);
    bot.spd = d > 12 ? 12 : 1;   // SUA code13: giảm tốc gần đích — thắng phải dừng <9m, <2 m/s
    if (d > 1e-6) { const step = Math.min(bot.spd * h, d); bot.x += (dx / d) * step; bot.z += (dz / d) * step; }
  }, 160);
  ok(r.K.won, 'thắng (won)');
  ok(r.K.failCount === 0 && r.K.succeedCount === 1, 'succeed đúng 1 lần');
  ok(!r.timedOut, 'không hết giờ');
  ok(r.K.money === 60000, 'bo = 60000 (panic thấp) — nhận ' + r.K.money);
  ok(countToasts(r.K, 'Rầm!') === 0, 'không toast va chạm');
  ok(countToasts(r.K, 'đang trên đường') === 0, 'không toast cảnh báo hoảng loạn');
  ok(r.st.lastImp === 5, 'lastImp lấy mốc từ cú va cũ (điều phối lưu ý (b)) — nhận ' + r.st.lastImp);
  ok(r.t < 150, 'thắng trước hạn 150s — nhận ' + r.t.toFixed(1) + 's');
  checkHud(r, 'T1');
}

section('T2 — m11 vừa chạy vừa quẹt: quá 3 lần thì khách bắt chạy lại từ đầu');
{
  const env = makeEnv();
  const dest = { x: -430, z: -70 };
  let impT = 5;
  const r = runMission(env, 'ch3_rush', 'kimma', (st, K, bot, t, h) => {
    if (impT < 9 && t > 0 && Math.floor(t / 2) !== Math.floor((t - h) / 2)) {
      impT += 1;
      env.ctx.state.impact = { t: impT, speed: 25, x: bot.x, z: bot.z };
    }
    const dx = dest.x - bot.x, dz = dest.z - bot.z;
    const d = Math.hypot(dx, dz);
    bot.spd = d > 12 ? 12 : 1;   // SUA code13: giảm tốc gần đích — thắng phải dừng <9m, <2 m/s
    if (d > 1e-6) { const step = Math.min(bot.spd * h, d); bot.x += (dx / d) * step; bot.z += (dz / d) * step; }
  }, 160);
  ok(r.K.won, 'vẫn thắng dù hoảng loạn');
  ok(countToasts(r.K, 'Quẹt xe') === 3, '3 lần quẹt đầu có nhắc — nhận ' + countToasts(r.K, 'Quẹt xe'));
  ok(r.K.talkCalls.some((tc) => tc.lines[0].vi.indexOf('Quẹt bốn cái') >= 0), 'lần thứ 4: khách bắt quay lại');
  ok(r.st.quet === 0, 'chạy lại thì số lần quẹt về 0 — nhận ' + r.st.quet);
  checkHud(r, 'T2');
}

section('T3 — m11 đứng yên cho hết giờ: thua, không bo');
{
  const env = makeEnv();
  const r = runMission(env, 'ch3_rush', 'kimma', (st, K, bot) => { bot.spd = 0; }, 210);
  ok(r.K.failed, 'thua (fail)');
  ok(r.K.failCount === 1 && r.K.succeedCount === 0, 'fail đúng 1 lần');
  ok(r.K.money === 0, 'không có tiền bo');
  ok(r.st.lastImp === 5, 'lastImp không đổi khi không va');
  ok(countToasts(r.K, 'đang trên đường') >= 1 && countToasts(r.K, 'đơn xin nghỉ việc') >= 1,
    'cả hai toast cảnh báo panic đều bắn');
  ok(Math.abs(r.t - 200) < 0.5, 'thua đúng hạn 200s — nhận ' + r.t.toFixed(1) + 's');
  checkHud(r, 'T3');
}

// SUA mục 5: m11 chỉ tính tiến độ khi ĐANG TRÊN XE — xuống xe thì panic và
// đồng hồ (st.mt) đóng băng, không thắng dù nằm trong bán kính đích, có nhắc.
section('T1c — m11 xuống xe giữa đường: panic/đồng hồ đóng băng, không thắng khi ở gần đích, lên xe lại mới thắng');
{
  const env = makeEnv();
  const dest = { x: -430, z: -70 };
  let phase = 0;            // 0: trên xe (đứng yên 3s + chạy 5s); 1: xuống xe 12s; 2: lên xe lại
  let panicAtOff = 0, mtAtOff = 0;
  let cap = null;           // đo ngay khi xong pha xuống xe (trước tick lên xe lại)
  const r = runMission(env, 'ch3_rush', 'kimma', (st, K, bot, t, h) => {
    if (phase === 0) {
      if (t < 3) { bot.spd = 0; return; }               // đứng yên: panic 25 -> 52
      bot.spd = 8;                                       // chạy trơn: panic 52 -> 22
      const dx = dest.x - bot.x, dz = dest.z - bot.z;
      const d = Math.hypot(dx, dz);
      if (d > 1e-6) { const s = Math.min(8 * h, d); bot.x += (dx / d) * s; bot.z += (dz / d) * s; }
      if (t >= 8) {
        panicAtOff = st.panic; mtAtOff = st.mt;
        bot.x = -435; bot.z = -70; bot.spd = 0;          // dịch chuyển vào sát đích (d=5m)
        env.onFoot = true; phase = 1;
      }
      return;
    }
    if (phase === 1) {
      if (t >= 20) {
        cap = { won: K.won, panic: st.panic, mt: st.mt, remind: countToasts(K, 'quay lại xe') };
        env.onFoot = false; bot.spd = 0; phase = 2;
      }
      return;
    }
    bot.spd = 0;   // lên xe lại, dừng ngay sát đích (<9m, <2 m/s) -> tiếp tục tính và thắng
  }, 40);
  ok(cap && cap.won === false, 'T1c: 12s xuống xe ngay trong bán kính đích (d=5m < destR 9) nhưng KHÔNG thắng');
  ok(cap && cap.panic === panicAtOff, 'T1c: panic đóng băng khi xuống xe — ' + panicAtOff.toFixed(3) + ' -> ' + (cap && cap.panic.toFixed(3)));
  ok(cap && cap.mt === mtAtOff && mtAtOff < 9, 'T1c: đồng hồ nhiệm vụ (st.mt) đóng băng khi xuống xe — ' + mtAtOff.toFixed(2) + 's');
  ok(cap && cap.remind >= 1, 'T1c: có toast nhắc quay lại xe — nhận ' + (cap && cap.remind));
  ok(r.K.won && r.K.succeedCount === 1 && r.K.failCount === 0, 'T1c: lên xe lại thì thắng');
  const wantTip = Math.round((60000 * (1 - 0.75 * panicAtOff / 100)) / 1000) * 1000;
  ok(r.K.money === wantTip && wantTip > 15000, 'T1c: bo tính theo panic đóng băng (' + wantTip + ') — nhận ' + r.K.money);
  ok(r.t > 19 && r.t < 22, 'T1c: thắng sau ~20s thực (8s trên xe + 12s xuống + 1 tick) — nhận ' + r.t.toFixed(1) + 's');
  checkHud(r, 'T1c');
}

// ---------------- m12 ch3_flood: T4 dải tốc độ thắng, T5/T6 luật lỗi, T7 hết giờ ----------------
section('T4 — m12 giữ dải 6–34 km/h qua đoạn ngập: thắng, mưa được trả về');
{
  const env = makeEnv();
  const r = runMission(env, 'ch3_flood', 'giangvo', (st, K, bot, t, h) => {
    bot.spd = 5;
    bot.x += 5 * h; // đi thẳng đông theo z=700
  }, 200);
  ok(r.K.won, 'thắng (won)');
  ok(r.K.failCount === 0 && r.K.succeedCount === 1, 'succeed đúng 1 lần');
  ok(r.st.stalls === 0 && r.st.waves === 0, 'không lỗi chết máy/sóng');
  ok(r.K.money === 0, 'nhiệm vụ này không trả tiền (reward do khung cộng)');
  ok(JSON.stringify(env.rainCalls) === '[900,0]', 'forceRain(900) lúc đầu, forceRain(0) khi hết — nhận ' + JSON.stringify(env.rainCalls));
  ok(env.raining === false, 'trời tạnh lại sau khi nhiệm vụ kết');
  ok(r.K.props.length === 6, '6 đạo cụ (4 vũng + 2 hàng phở) — nhận ' + r.K.props.length);
  ok(countToasts(r.K, '6–34 km/h') === 1, 'đúng 1 toast dải tốc độ');
  ok(countToasts(r.K, 'Chết máy') === 0 && countToasts(r.K, 'sóng tạt') === 0, 'không toast lỗi');
  ok(r.st.cpIdx === 3, 'lội qua đủ 3 mốc trong làn — nhận ' + r.st.cpIdx);
  ok(countToasts(r.K, 'Mốc lội nước') === 3, '3 toast mốc — nhận ' + countToasts(r.K, 'Mốc lội nước'));
  ok(r.K.beacons.length === 4, '4 beacon (đích + 3 mốc) — nhận ' + r.K.beacons.length);
  ok(r.t > 80 && r.t < 110, 'thắng sau ~91s — nhận ' + r.t.toFixed(1) + 's');
  checkHud(r, 'T4');
}

// SUA mục 3: chạy phố song song tới end là thắng mà không lội nước => SỬA:
// phải băng qua cả 3 mốc TRONG làn (|pz-rowZ| < laneTol) mới được thắng.
section('T4b — m12 lách qua bằng phố song song: đích mà thiếu mốc thì không thắng, phải lội lại');
{
  const env = makeEnv();
  let phase = 0;        // 0: song song ngoài làn -> đích; 1: quay lại đầu đoạn ngập; 2: lội qua đích
  let endCheck = null;  // đo ngay sau tick chạm đích lần đầu (khi chưa có mốc nào)
  const r = runMission(env, 'ch3_flood', 'giangvo', (st, K, bot, t, h) => {
    if (phase === 0) {
      bot.z = 740;      // phố song song: ngoài làn (|740-700| = 40 > laneTol 22)
      bot.spd = 6;
      bot.x += 6 * h;
      if (bot.x >= 894) { bot.x = 900; bot.z = 700; phase = 1; } // chạm đích từ bên hông
    } else if (phase === 1) {
      if (endCheck === null) {
        // tick vừa rồi đã chấm điểm đích khi bot ở (900,700): ghi lại kết quả
        endCheck = { won: K.won, hint: countToasts(K, 'Chưa lội xong'), cps: st.cpIdx };
      }
      bot.z = 700;
      bot.spd = 5;
      bot.x -= 5 * h;   // quay lại đầu đoạn ngập
      if (bot.x <= 425) phase = 2;
    } else {
      bot.z = 700;
      bot.spd = 5;
      bot.x += 5 * h;   // lội qua làn, qua đủ 3 mốc rồi mới tới đích
    }
  }, 400);
  ok(endCheck !== null, 'đã chạm đích bằng đường song song');
  ok(endCheck && endCheck.won === false, 'chạm đích mà thiếu mốc: KHÔNG thắng');
  ok(endCheck && endCheck.cps === 0, 'lái song song không tính mốc nào — nhận ' + (endCheck && endCheck.cps));
  ok(endCheck && endCheck.hint === 1, 'đúng 1 toast nhắc quay lại — nhận ' + (endCheck && endCheck.hint));
  ok(countToasts(r.K, 'Chưa lội xong') === 1, 'chỉ nhắc 1 lần dù tới đích nhiều lần');
  ok(r.K.won, 'cuối cùng thắng sau khi lội qua đủ mốc');
  ok(r.K.succeedCount === 1, 'succeed đúng 1 lần');
  ok(r.K.failCount === 0, 'không thua trên đường quay lại lội');
  ok(r.st.cpIdx === 3, 'đủ 3 mốc trước khi thắng — nhận ' + r.st.cpIdx);
  ok(JSON.stringify(env.rainCalls) === '[900,0]', 'mưa được trả về khi thắng');
  ok(r.t > 240 && r.t < 300, 'toàn bộ hành trình ~270s — nhận ' + r.t.toFixed(1) + 's');
  checkHud(r, 'T4b');
}

section('T5 — m12 ga quá mạnh 3 lần: thua vì sóng, mưa vẫn được trả về');
{
  const env = makeEnv();
  const r = runMission(env, 'ch3_flood', 'giangvo', (st, K, bot, t, h) => {
    bot.spd = 12;
    bot.x += 12 * h;
  }, 60);
  ok(r.K.failed, 'thua (fail)');
  ok(r.K.failCount === 1 && r.K.succeedCount === 0, 'fail đúng 1 lần');
  ok(r.st.waves === 3, 'đúng 3 lần tạo sóng — nhận ' + r.st.waves);
  ok(r.st.stalls === 0, 'không chết máy');
  ok(countToasts(r.K, 'sóng tạt') === 3, '3 toast sóng — nhận ' + countToasts(r.K, 'sóng tạt'));
  ok(JSON.stringify(env.rainCalls) === '[900,0]', 'mưa được trả về khi thua');
  ok(r.bot.x < 890, 'thua ngay trong đoạn ngập (chưa tới cuối) — x=' + r.bot.x.toFixed(0));
  ok(r.t < 10, 'thua rất nhanh khi ga mạnh — nhận ' + r.t.toFixed(1) + 's');
  checkHud(r, 'T5');
}

section('T6 — m12 chết máy 3 lần trong nước: thua, mưa vẫn được trả về');
{
  const env = makeEnv();
  const r = runMission(env, 'ch3_flood', 'giangvo', (st, K, bot, t, h) => {
    bot.spd = 0.5;
    bot.x += 0.5 * h;
  }, 60);
  ok(r.K.failed, 'thua (fail)');
  ok(r.K.failCount === 1, 'fail đúng 1 lần');
  ok(r.st.stalls === 3, 'đúng 3 lần chết máy — nhận ' + r.st.stalls);
  ok(countToasts(r.K, 'Chết máy') === 3, '3 toast chết máy');
  ok(JSON.stringify(env.rainCalls) === '[900,0]', 'mưa được trả về khi thua');
  ok(r.t > 20 && r.t < 30, 'thua sau khi vào ngập ~6s — nhận ' + r.t.toFixed(1) + 's');
  checkHud(r, 'T6');
}

// SUA mục 4: luật cũ thua khi MỖI loại đủ 3 nhưng HUD cộng hai loại nên hiện "4/3".
// Sửa: TỔNG 3 lỗi (chết máy + sóng) là thua. Bài này xen kẽ 2 loại: luật cũ
// (2 chết máy + 1 sóng, không loại nào đủ 3) sẽ không thua -> test bắt được lỗi cũ.
section('T6b — m12 lỗi xen kẽ (2 chết máy + 1 sóng = tổng 3): thua, toast hiện tổng n/3');
{
  const env = makeEnv();
  const r = runMission(env, 'ch3_flood', 'giangvo', (st, K, bot, t, h) => {
    const total = st.stalls + st.waves;
    const wantStall = total % 2 === 0;   // xen kẽ: chết máy, sóng, chết máy...
    bot.spd = wantStall ? 0.5 : 12;
    bot.x += bot.spd * h;
  }, 60);
  ok(r.K.failed, 'thua khi TỔNG đủ 3 lỗi');
  ok(r.K.failCount === 1, 'fail đúng 1 lần');
  ok(r.st.stalls === 2 && r.st.waves === 1, '2 chết máy + 1 sóng — nhận ' + r.st.stalls + '+' + r.st.waves);
  ok(countToasts(r.K, 'Chết máy') === 2 && countToasts(r.K, 'sóng tạt') === 1,
    '2 toast chết máy + 1 toast sóng');
  ok(r.K.toasts.some((x) => x.vi.indexOf('(3/3)') >= 0), 'toast lỗi cuối hiện (3/3) — tổng, không phải 1/3 hay 2/3');
  ok(!r.K.toasts.some((x) => x.vi.indexOf('(4/3)') >= 0), 'không bao giờ hiện quá 3/3');
  ok(JSON.stringify(env.rainCalls) === '[900,0]', 'mưa được trả về khi thua');
  checkHud(r, 'T6b');
}

section('T7 — m12 đứng ngoài đoạn ngập cho hết giờ: thua, mưa được trả về');
{
  const env = makeEnv();
  const r = runMission(env, 'ch3_flood', 'giangvo', (st, K, bot) => { bot.spd = 0; }, 430);
  ok(r.K.failed, 'thua (fail)');
  ok(Math.abs(r.t - 420) < 0.5, 'thua đúng hạn 420s — nhận ' + r.t.toFixed(1) + 's');
  ok(JSON.stringify(env.rainCalls) === '[900,0]', 'mưa được trả về khi hết giờ');
  checkHud(r, 'T7');
}

// SUA mục 5 + resync: xuống xe GIỮA làn nước (đứng yên trong zone) thì không
// bị chết máy; lên xe lại ở vị trí ĐÃ QUA VẠCH mốc thì prevPx phải đồng bộ —
// không bị hiểu là "vừa vượt mốc". Thiếu resync: cpIdx nhảy 1->2 ngay tick đầu.
section('T4c — m12 xuống xe trong làn nước: không chết máy, lên xe lại không bị tính mốc giả (resync)');
{
  const env = makeEnv();
  let phase = 0;        // 0: chạy trong làn tới 655; 1: xuống xe 8s (dời tới 665, qua vạch 660); 2: lui về 650; 3: chạy đông -> thắng
  let tOff = 0, mtAtOff = 0;
  let cap = null, cap2 = null;
  const r = runMission(env, 'ch3_flood', 'giangvo', (st, K, bot, t, h) => {
    if (phase === 0) {
      bot.z = 700; bot.spd = 6; bot.x += 6 * h;
      if (bot.x >= 655) {
        mtAtOff = st.mt; tOff = t;
        bot.x = 665; bot.spd = 0; env.onFoot = true; phase = 1;
      }
      return;
    }
    if (phase === 1) {
      if (t >= tOff + 8) {
        cap = {
          won: K.won, failed: K.failed, stalls: st.stalls, waves: st.waves,
          lowT: st.lowT, mt: st.mt, cp: st.cpIdx, remind: countToasts(K, 'quay lại xe'),
        };
        env.onFoot = false; phase = 2;
      }
      return;
    }
    if (phase === 2) {
      if (cap2 === null) cap2 = { cp: st.cpIdx, stalls: st.stalls, waves: st.waves };
      bot.z = 700; bot.spd = 6; bot.x -= 6 * h;   // lùi qua vạch 660
      if (bot.x <= 650) phase = 3;
      return;
    }
    bot.z = 700; bot.spd = 6; bot.x += 6 * h;     // đông: vượt 660 (moc 2), 775 (moc 3) rồi tới đích
  }, 150);
  ok(cap && cap.won === false && cap.failed === false, 'T4c: 8s xuống xe đứng yên trong làn -> không thắng cũng không thua');
  ok(cap && cap.stalls === 0 && cap.waves === 0 && cap.lowT === 0, 'T4c: không tích lỗi chết máy/sóng khi xuống xe — nhận stalls ' + (cap && cap.stalls) + ', lowT ' + (cap && cap.lowT));
  ok(cap && cap.mt === mtAtOff, 'T4c: đồng hồ nhiệm vụ đóng băng khi xuống xe');
  ok(cap && cap.cp === 1 && cap.remind >= 1, 'T4c: mốc vẫn là 1/3 (chưa vượt 660 khi xuống xe) + có toast nhắc — nhận cp ' + (cap && cap.cp) + ', remind ' + (cap && cap.remind));
  ok(cap2 && cap2.cp === 1, 'T4c: lên xe lại tại vạch 665 (đã qua mốc 660) -> resync, KHÔNG bị tính mốc giả: cpIdx vẫn 1 — nhận ' + (cap2 && cap2.cp));
  ok(r.K.won && r.K.succeedCount === 1 && r.K.failCount === 0, 'T4c: lội đủ 3 mốc rồi mới thắng');
  ok(r.st.cpIdx === 3 && cap2 && cap2.stalls === 0 && cap2.waves === 0, 'T4c: cpIdx 3, không lỗi nào trong cả mission');
  ok(countToasts(r.K, 'Mốc lội nước') === 3, 'T4c: đúng 3 toast mốc (660 chỉ tính 1 lần sau khi lội lại) — nhận ' + countToasts(r.K, 'Mốc lội nước'));
  ok(countToasts(r.K, 'Chưa lội xong') === 0, 'T4c: không chạm đích khi thiếu mốc nên không có toast nhắc đích');
  ok(JSON.stringify(env.rainCalls) === '[900,0]', 'T4c: mưa được trả về khi thắng');
  ok(r.t > 80 && r.t < 100, 'T4c: toàn bộ hành trình ~87s — nhận ' + r.t.toFixed(1) + 's');
  ok(r.st.mt < r.t - 5, 'T4c: st.mt (' + r.st.mt.toFixed(1) + ') < st.t (' + r.t.toFixed(1) + ') — 8s xuống xe không tính vào đồng hồ nhiệm vụ');
  checkHud(r, 'T4c');
}

// ---------------- m13 ch3_wave: T8 toàn xanh, T9 vượt đèn, T10 dừng sai luật ----------------
section('T8 — m13 toàn đèn xanh: vượt 5 cổng (tuyến còn 60% của 9), thắng');
{
  const env = makeEnv(); // lightFn mặc định: 'green'
  const r = runMission(env, 'ch3_wave', 'dcv', (st, K, bot, t, h) => {
    bot.spd = 6;
    bot.x += 6 * h;
  }, 150);
  ok(r.K.won, 'thắng (won)');
  ok(r.K.failCount === 0 && r.K.succeedCount === 1, 'succeed đúng 1 lần');
  ok(r.st.gates.length === 5, '5 cổng = 60% của 9 cổng lightsPoles (mồi nhử ngoài hàng bị lọc) — nhận ' + r.st.gates.length);
  ok(r.st.gate === 5, 'đếm đủ 5/5 — nhận ' + r.st.gate);
  ok(countToasts(r.K, 'Đèn ') === 5 && countToasts(r.K, '— XANH') === 5, '5 toast vượt đèn xanh');
  ok(r.t > 45 && r.t < 60, 'thắng sau ~52s chạy thuần (tuyến 60%) — nhận ' + r.t.toFixed(1) + 's');
  checkHud(r, 'T8');
}

// SUA mục 17: trước đây beacon/cổng đặt đúng chân cột đèn (lề phía bắc của hàng
// phố cổ j=1) — mép lề này có hàng xe đẩy chắn, dẫn beacon lên lề là xe khựng
// vào hàng xe ngay đầu tuyến (đo bằng mission.py: kẹt ở (394.2,-117.3), thua
// luật dừng sau 0.7s). Cổng giờ đặt giữa lòng đường rowZ; cột đèn thật giữ ở
// g.pz để soi đèn theo pz (checkR=8 vẫn dư cho độ lệch 5.8m).
section('T8b — m13 SUA mục 17: cổng/beacon giữa lòng đường (rowZ), soi đèn vẫn theo cột (pz)');
{
  const env = makeEnv();
  // chỉ cột đèn (z=-116.2) mới đỏ; nếu code soi đèn theo tọa độ cổng (z=-122)
  // thì sẽ thấy xanh và cho qua -> test bắt được regression
  env.lightFn = (x, z) => (Math.abs(z + 116.2) < 0.5 ? 'red' : 'green');
  const r = runMission(env, 'ch3_wave', 'dcv', (st, K, bot, t, h) => {
    bot.spd = 6;
    bot.x += 6 * h;
  }, 30);
  const rowZ = -122;
  ok(r.st.gates.length === 5, '5 cổng (60%) — nhận ' + r.st.gates.length);
  ok(r.st.gates.every((g) => g.z === rowZ), 'mọi cổng đặt giữa lòng đường rowZ=-122 (không phải chân cột bên lề)');
  ok(r.st.gates.every((g) => Math.abs(g.pz + 116.2) < 1e-9), 'tọa độ cột đèn pz=-116.2 vẫn được nhớ để soi đèn');
  ok(r.K.beacons.length === 1 && Math.abs(r.K.beacons[0].z - rowZ) < 1e-9,
    'beacon cũng giữa lòng đường — nhận z=' + (r.K.beacons[0] && r.K.beacons[0].z));
  ok(r.K.failed && r.st.gate === 0, 'đèn đỏ tại CỘT vẫn cho vượt cổng là thua (soi đèn theo pz chứ không theo z của cổng)');
  ok(countToasts(r.K, 'Vượt đèn đỏ') === 1, 'có toast vượt đèn đỏ');
  checkHud(r, 'T8b');
}

section('T9 — m13 vượt đèn đỏ: thua ngay cổng đầu tiên');
{
  const env = makeEnv();
  env.lightFn = (x) => (Math.abs(x - 382) < 1 ? 'red' : 'green');
  const r = runMission(env, 'ch3_wave', 'dcv', (st, K, bot, t, h) => {
    bot.spd = 6;
    bot.x += 6 * h;
  }, 60);
  ok(r.K.failed, 'thua (fail)');
  ok(r.K.failCount === 1 && r.K.succeedCount === 0, 'fail đúng 1 lần');
  ok(r.st.gate === 0, 'chưa cổng nào được tính');
  ok(countToasts(r.K, 'Vượt đèn đỏ') === 1, 'có toast vượt đèn đỏ');
  ok(Math.abs(r.t - 62 / 6) < 1, 'thua ngay khi vượt cổng 382 — nhận ' + r.t.toFixed(1) + 's');
  checkHud(r, 'T9');
}

// SUA mục 17: luật dừng hẳn vẫn đánh giá sau cửa thứ tha P.grace=8s kể từ lúc
// lăn bánh (mới lăn bánh mà va nhẹ rồi dừng chưa tính thua) — nên thời điểm
// thua dịch từ ~16s sang ~21s trong kịch bản này (moved t=12, grace tới t=20).
section('T10 — m13 luật sóng xanh: đã lăn bánh mà dừng hẳn ~1s là thua (kể cả khi đèn đỏ; 8s đầu sau lăn bánh được tha)');
{
  // T10a: dừng khi đèn xanh
  const env = makeEnv(); // toàn xanh
  let midOk = null, cap19 = null;
  const r = runMission(env, 'ch3_wave', 'dcv', (st, K, bot, t, h) => {
    if (t < 12) { bot.spd = 0; return; }                   // đứng yên lúc đầu: chưa "moved" thì chưa có luật
    if (t < 15) { bot.spd = 6; bot.x += 6 * h; return; }   // nhích 18m (cổng đầu ở 382, chưa tới)
    bot.spd = 0;                                            // dừng giữa dòng, đèn xanh -> mất (sau grace)
    if (midOk === null && t > 13) midOk = !K.failed;
    if (cap19 === null && t >= 19) cap19 = { failed: K.failed, graceT: st.graceT, stopT: st.stopT };
  }, 40);
  ok(midOk === true, 'đứng yên 12s đầu vẫn chưa thua (chưa moved)');
  ok(cap19 && cap19.failed === false, 'SUA mục 17: dừng từ t=15, tới t=19 vẫn chưa thua (trong grace 8s từ t=12)');
  ok(cap19 && cap19.graceT > 0.9 && cap19.stopT === 0,
    'SUA mục 17: lúc t=19 grace còn ~1s và stopT chưa tích — nhận graceT=' + (cap19 && cap19.graceT.toFixed(3)));
  ok(r.K.failed, 'T10a: dừng khi đèn xanh -> thua (fail)');
  ok(r.K.failCount === 1, 'fail đúng 1 lần');
  ok(countToasts(r.K, 'Dừng lại làm gì') === 1, 'có toast dừng sai luật sóng xanh');
  ok(r.t > 20.8 && r.t < 21.5, 'T10a: thua sau khi grace hết + ~1s dừng (stopHold 1.0) — nhận ' + r.t.toFixed(1) + 's');
  ok(r.st.moved === true, 'cờ moved đã bật');
  checkHud(r, 'T10a');

  // T10b: dừng chờ đèn đỏ — luật cũ cho phép, luật mới vẫn thua (bỏ ngoại lệ),
  // nhưng cũng phải qua cửa grace như mọi trường hợp dừng khác
  const env2 = makeEnv();
  env2.lightFn = () => 'red';
  const r2 = runMission(env2, 'ch3_wave', 'dcv', (st, K, bot, t, h) => {
    if (t < 12) { bot.spd = 0; return; }
    if (t < 15) { bot.spd = 6; bot.x += 6 * h; return; }
    bot.spd = 0;                                            // dừng chờ đèn đỏ -> vẫn mất (sau grace)
  }, 40);
  ok(r2.K.failed, 'T10b: dừng chờ đèn đỏ vẫn thua (không còn ngoại lệ đèn đỏ)');
  ok(r2.K.failCount === 1, 'T10b: fail đúng 1 lần');
  ok(countToasts(r2.K, 'Dừng lại làm gì') === 1, 'T10b: có toast dừng sai luật');
  ok(r2.t > 20.8 && r2.t < 21.5, 'T10b: thua sau grace hết + ~1s dừng — nhận ' + r2.t.toFixed(1) + 's');
  checkHud(r2, 'T10b');
}

section('T11 — m13 người lái canh tốc độ theo chu kỳ đèn THẬT (25_traffic.js): thắng mà không dừng lần nào');
{
  const env = makeEnv();
  // chu kỳ thật của 25_traffic.js: ph = mod(clock + off, 26); green <11, amber <14, red >=14.
  // Mỗi nút một lệch pha riêng (thật thì rng() — ở đây chọn mảng cố định cho tái lập được).
  const OFF = [0, 9.1, 18.2, 4.4, 13.5, 22.6, 7.7, 16.8, 25.9];
  const stateAt = (x, dt) => {
    const i = Math.max(0, Math.min(8, Math.round((x - 382) / 62)));
    const ph = (env.clock + dt + OFF[i]) % 26;
    return ph < 11 ? 'green' : ph < 14 ? 'amber' : 'red';
  };
  env.lightFn = (x) => stateAt(x, 0);
  // Người lái canh giờ: không bao giờ dừng hẳn.
  //  - thử các tốc độ 6 / 3 / 1.2 m/s; chọn tốc độ nhanh nhất mà ĐÚNG TICK vượt
  //    vạch đèn không đỏ. Dự tính rời rạc theo từng tick (n = ceil(d/(c*h))) vì
  //    code nhiệm vụ soi đèn ngay tick vượt vạch — dự tính liên tục sẽ lệch ở
  //    biên mod 26 (vd: 47.6+4.4 % 26 = 25.999... là ĐỎ, dù trông như vừa xanh).
  //  - mọi tốc độ đều đỏ => gần vạch thì lùi lại giữ ~30m, xa thì cứ nhích 0.8 m/s
  //    chờ — lúc nào cũng còn lăn bánh, không dừng quá 1s.
  let minSpd = 99, waitTicks = 0, redSeen = false;
  const r = runMission(env, 'ch3_wave', 'dcv', (st, K, bot, t, h) => {
    const g = st.gates[st.gate];
    if (!g) { bot.spd = 0; return; }
    const d = g.x - bot.x;
    if (env.lightFn(g.x) === 'red') redSeen = true;
    const idx = Math.max(0, Math.min(8, Math.round((g.x - 382) / 62)));
    let v = 0;
    for (const c of [6, 3, 1.2]) {
      const n = Math.max(1, Math.ceil(d / (c * h) - 1e-9)); // tick thứ vượt vạch
      const ph = (env.clock + (n - 1) * h + OFF[idx]) % 26;
      if (ph >= 0.05 && ph < 12.5) { v = c; break; }        // ≥0.05 né nhiễu biên mod
    }
    if (v === 0) {
      waitTicks++;
      if (d < 30) { bot.spd = 1.5; bot.x -= 1.5 * h; } // lùi lại giữ khoảng cách
      else { bot.spd = 0.8; bot.x += 0.8 * h; }        // nhích chậm chờ đèn
    } else {
      bot.spd = v;
      bot.x += v * h;
    }
    if (st.moved) minSpd = Math.min(minSpd, bot.spd);
  }, 310);
  ok(r.K.won, 'thắng (won)');
  ok(r.K.failCount === 0 && r.K.succeedCount === 1, 'không lần fail nào, succeed đúng 1 lần');
  ok(r.st.gate === 5, 'đếm đủ 5/5 — nhận ' + r.st.gate);
  ok(countToasts(r.K, 'Đèn ') === 5, '5 toast vượt cổng');
  ok(countToasts(r.K, 'Vượt đèn đỏ') === 0, 'không lần nào vượt đèn đỏ');
  ok(redSeen, 'tuyến thực sự có đèn đỏ (thắng là do canh giờ, không phải toàn xanh)');
  ok(minSpd >= 0.8, 'chưa bao giờ dừng hẳn (spd tối thiểu sau khi chạy ' + minSpd + ' m/s > stopSpd 0.5)');
  ok(r.t > 50 && r.t < 295, 'thắng trong hạn 300s — nhận ' + r.t.toFixed(1) + 's (waitTicks=' + waitTicks + ')');
  checkHud(r, 'T11');
}

section('T12 — m13 không có hệ thống đèn (traffic thiếu): cho qua, vẫn thắng');
{
  const env = makeEnv();
  env.ctx.traffic = undefined; // gỡ hệ thống đèn (ctx.traffic bind lúc makeEnv, phải set lại)
  const r = runMission(env, 'ch3_wave', 'dcv', (st, K, bot, t, h) => {
    bot.spd = 6;
    bot.x += 6 * h;
  }, 120);
  ok(r.K.won, 'thắng (won)');
  ok(r.st.gate === 5, 'vượt đủ 5 cổng');
  ok(countToasts(r.K, '— không đèn') === 5, '5 toast "không đèn"');
  // SUA mục 17: không có đèn thì không có gì để đếm — HUD không được đoán giây
  ok(r.st.hudSec === -1, 'T12: hudSec = -1 (không đèn -> không đoán giây)');
  ok(r.hudVi.prog.indexOf('xanh sau') < 0 && r.hudVi.prog.indexOf('(còn') < 0,
    'T12: HUD VI không hiện số giây — nhận ' + r.hudVi.prog);
  ok(r.hudEn.prog.indexOf('green in') < 0 && r.hudEn.prog.indexOf('s left') < 0,
    'T12: HUD EN không hiện số giây — nhận ' + r.hudEn.prog);
  checkHud(r, 'T12');
}

// SUA V2 mục 2: đã lăn bánh mà xuống xe = THUA NGAY cùng khung hình (check
// trước bikeGate) — hết cách lách bằng cách xuống xe chờ đèn xanh rồi lên lại.
section('T10c — m13 xuống xe sau khi đã lăn bánh: thua ngay, không phải toast luật dừng');
{
  const env = makeEnv();
  let tOff = 0, pre = null;
  const r = runMission(env, 'ch3_wave', 'dcv', (st, K, bot, t, h) => {
    if (pre) return;
    bot.spd = 6; bot.x += 6 * h;                       // vượt cổng 382 lúc t≈10.33s (đèn xanh)
    if (bot.x >= 383) { pre = { t, mt: st.mt, gate: st.gate, moved: st.moved }; env.onFoot = true; }
  }, 30);
  ok(pre && pre.moved === true, 'T10c: tiền đề — đã lăn bánh qua cổng 1 trước khi xuống xe');
  ok(r.K.failed && r.K.failCount === 1 && r.K.succeedCount === 0, 'T10c: xuống xe khi đang lăn bánh -> thua, fail đúng 1 lần');
  ok(pre && Math.abs(r.t - (pre.t + 1 / 30)) < 1e-9,
    'T10c: thua ngay khung hình xuống xe (không có cửa sổ tha) — t=' + r.t.toFixed(3));
  ok(countToasts(r.K, 'mà xuống xe à') === 1, 'T10c: đúng 1 toast vi phạm "xuống xe giữa tuyến"');
  ok(countToasts(r.K, 'Dừng lại làm gì') === 0, 'T10c: không toast luật dừng hẳn (thua vì xuống xe, không phải vì dừng)');
  ok(countToasts(r.K, 'quay lại xe') === 0, 'T10c: không toast nhắc quay lại xe (bikeGate không kịp xử lý)');
  ok(pre && r.st.gate === pre.gate && pre.gate === 1, 'T10c: vẫn ở cổng 1/9 lúc xuống xe — nhận ' + r.st.gate);
  checkHud(r, 'T10c');
}

// SUA V2 mục 2 (tương thích ngược): xuống xe khi CHƯA lăn bánh vẫn là đóng
// băng như cũ (bikeGate) — không thua; lên xe lại rồi chạy thì vẫn thắng.
section('T10d — m13 xuống xe trước khi lăn bánh: đóng băng như cũ, lên xe lại vẫn thắng');
{
  const env = makeEnv();
  let phase = 0, tOff = 0, mtAtOff = 0;
  let cap = null;
  const r = runMission(env, 'ch3_wave', 'dcv', (st, K, bot, t, h) => {
    if (phase === 0) {
      bot.spd = 0;                                       // chưa lăn bánh: st.moved vẫn false
      if (t >= 3) { mtAtOff = st.mt; tOff = t; env.onFoot = true; phase = 1; }
      return;
    }
    if (phase === 1) {
      if (t >= tOff + 8) {
        cap = { failed: K.failed, mt: st.mt, remind: countToasts(K, 'quay lại xe') };
        env.onFoot = false; phase = 2;
      }
      return;
    }
    bot.spd = 6; bot.x += 6 * h;
  }, 120);
  ok(cap && cap.failed === false, 'T10d: xuống xe khi chưa lăn bánh -> KHÔNG thua (đóng băng như cũ)');
  ok(cap && cap.mt === mtAtOff && mtAtOff >= 3, 'T10d: đồng hồ nhiệm vụ đóng băng khi xuống xe — ' + mtAtOff.toFixed(2) + 's');
  ok(cap && cap.remind >= 1, 'T10d: có toast nhắc quay lại xe — nhận ' + (cap && cap.remind));
  ok(r.K.won && r.K.failCount === 0, 'T10d: lên xe lại rồi chạy hết tuyến -> thắng, không fail');
  ok(r.st.gate === 5, 'T10d: vượt đủ 5 cổng — nhận ' + r.st.gate);
  checkHud(r, 'T10d');
}

// SUA mục 17: "mới lăn bánh mà va nhẹ thì chưa tính thua" — dừng hẳn trong
// cửa grace 8s đầu sau khi lăn bánh không kích hoạt luật dừng; hết grace mà
// vẫn dừng thì thua như T10a.
section('T10e — m13 SUA mục 17: dừng vì va nhẹ ngay khi mới lăn bánh (trong grace) không thua, chạy tiếp vẫn thắng');
{
  const env = makeEnv();
  let cap = null;
  const r = runMission(env, 'ch3_wave', 'dcv', (st, K, bot, t, h) => {
    if (t < 1) { bot.spd = 0; return; }
    if (t < 2) { bot.spd = 6; bot.x += 6 * h; return; }    // lăn bánh t≈1 -> grace tới t≈9
    if (t < 6) { bot.spd = 0; return; }                     // "va nhẹ" rồi dừng 4s — vẫn trong grace
    if (cap === null && t >= 8) cap = { failed: K.failed, stopT: st.stopT, graceT: st.graceT };
    bot.spd = 6; bot.x += 6 * h;
  }, 150);
  ok(cap && cap.failed === false, 'T10e: dừng 4s ngay sau lăn bánh (trong grace 8s) -> KHÔNG thua');
  ok(cap && cap.stopT === 0, 'T10e: stopT không tích trong grace — nhận ' + (cap && cap.stopT));
  ok(cap && cap.graceT > 0.9, 'T10e: tới t=8 grace vẫn còn — nhận ' + (cap && cap.graceT.toFixed(3)) + 's');
  ok(r.K.won && r.K.failCount === 0, 'T10e: chạy tiếp vẫn thắng, không fail');
  ok(r.st.gate === 5, 'T10e: vượt đủ 5 cổng');
  checkHud(r, 'T10e');
}

// SUA mục 17: "chỉ báo đèn sắp tới phải nói rõ còn mấy giây" — HUD phải gắn
// số giây vào màu đèn. Ưu tiên addon redlight (đã học pha thật); không có thì
// tự canh theo chu kỳ chuẩn; không có đèn gì thì không đoán (hudSec=-1).
section('T10f — m13 SUA mục 17: HUD báo số giây đèn (redlight ưu tiên, tự canh dự phòng, không đoán khi mù đèn)');
{
  // (i) có addon redlight: lấy thẳng số giây nó đã học (7.4 -> ceil 8)
  const env = makeEnv();
  env.lightFn = (x) => (Math.abs(x - 506) < 1 ? 'red' : 'green');
  env.ctx.addons = [{ id: 'redlight', nearList: () => [0], light: () => [506, -116.2, 2, 7.4, 0] }];
  const r = runMission(env, 'ch3_wave', 'dcv', (st, K, bot, t, h) => {
    bot.spd = 6;
    bot.x += 6 * h;
  }, 30);
  ok(Math.abs(r.st.hudSec - 7.4) < 1e-9, 'T10f-i: hudSec = 7.4 đọc thẳng từ redlight — nhận ' + r.st.hudSec);
  ok(r.hudVi.prog.indexOf('xanh sau 8s') >= 0, 'T10f-i: HUD VI có "xanh sau 8s" (ceil 7.4) — nhận ' + r.hudVi.prog);
  ok(r.hudEn.prog.indexOf('green in 8s') >= 0, 'T10f-i: HUD EN có "green in 8s" — nhận ' + r.hudEn.prog);
  checkHud(r, 'T10f-i');

  // (ii) không có redlight: tự canh — đèn đổi màu thì recalibrate theo pha mới
  const env2 = makeEnv();
  env2.lightFn = (x) => (env2.clock < 5 ? 'green' : 'red'); // toàn tuyến đổi xanh->đỏ lúc clock=5
  let s1 = null, s2 = null;
  const r2 = runMission(env2, 'ch3_wave', 'dcv', (st, K, bot, t, h) => {
    bot.spd = 6;
    bot.x += 6 * h;
    if (s1 === null && t > 3) s1 = st.hudSec;  // tự canh từ tick đầu: 11s xanh trừ đi
    if (s2 === null && t > 6) s2 = st.hudSec;  // đã đổi đỏ: canh lại từ 12s
  }, 9);
  ok(s1 !== null && s1 > 7 && s1 <= 10, 'T10f-ii: tự canh pha xanh còn ' + (s1 && s1.toFixed(2)) + 's (≤10)');
  ok(s2 !== null && s2 > 10 && s2 <= 13, 'T10f-ii: đổi sang đỏ thì tự canh lại còn ' + (s2 && s2.toFixed(2)) + 's (>10)');
  ok(r2.hudVi.prog.indexOf('xanh sau') >= 0, 'T10f-ii: lúc đỏ HUD VI nói "xanh sau Ns" — nhận ' + r2.hudVi.prog);
  checkHud(r2, 'T10f-ii');
}

// ---------------- m14 ch3_fog: T13 thắng + chọn người thương, T13b giọng lạ, T14 lạc đường ----------------
section('T13 — m14 nửa vòng hồ Tây trong sương: 2 chặng, ngã rẽ + xe ngược chiều, chọn Nhi');
{
  const env = makeEnv();
  const drive = followWps((s) => (!s.forkDone && s.fork) || (s.wp <= 2 ? s.wps[s.wp] : null), 10);
  let fogSeen = null;
  let impT = 5;
  const r = runMission(env, 'ch3_fog', 'thannien', (st, K, bot, t, h) => {
    if (t > 2 && fogSeen === null) fogSeen = env.ctx.scene.fog.density;
    // SUA V3: hai cú va chạm giả (t=5, t=60) — nhiệm vụ phải nhắc đi chậm lại
    if (t >= 5 && impT === 5) { impT += 1; env.ctx.state.impact = { t: impT, speed: 25, x: bot.x, z: bot.z }; }
    if (t >= 60 && impT === 6) { impT += 1; env.ctx.state.impact = { t: impT, speed: 25, x: bot.x, z: bot.z }; }
    drive(st, K, bot, t, h);
  }, 300);
  ok(r.K.won, 'thắng (won)');
  ok(r.K.failCount === 0 && r.K.succeedCount === 1, 'succeed đúng 1 lần');
  // SUA V3 (code139): tuyến rút ngắn còn nửa vành hồ — 3 mốc, 2 chặng
  ok(r.st.wps.length === 3, '3 mốc (xuất phát + giữa + cuối) — nhận ' + r.st.wps.length);
  ok(r.st.line && r.st.line.length === 5,
    'T13: polyline lạc = 5 điểm (3 mốc + 2 giữa) — nhận ' + (r.st.line ? r.st.line.length : 'undefined'));
  ok(r.st.line && r.st.line[0] === r.st.wps[0] && r.st.line[2] === r.st.wps[1] &&
    r.st.line[4] === r.st.wps[2],
    'T13: mốc chặng ở chỉ số chẵn, mốc giữa xen kẽ');
  ok(r.st.done === true, 'cờ done đã bật');
  ok(r.st.forkDone === true && r.st.forkPicked === true, 'T13: ngã rẽ giọng lạ đã hỏi và được chọn');
  ok(!!r.st.fork && env.ctx.city.roads.edges.filter((e) => [e.a, e.b].some((i) => env.ctx.city.roads.nodes[i].x === r.st.fork.x && env.ctx.city.roads.nodes[i].z === r.st.fork.z)).length >= 3, 'T13: ngã rẽ nằm đúng chỗ có đường nhánh thật');
  ok(r.st.carDone === true && r.st.car === null, 'T13: xe ngược chiều đã xuất hiện và dọn sạch');
  ok(r.K.talkCalls.length === 3, '3 lần thoại (giữa chặng + ngã rẽ + final) — nhận ' + r.K.talkCalls.length);
  ok(countToasts(r.K, 'Đi chậm lại, sương dày lắm!') === 3,
    'T13: 2 cú va chạm + 1 lần vượt xe nhanh đều nhắc "Đi chậm lại, sương dày lắm!" — nhận ' +
    countToasts(r.K, 'Đi chậm lại, sương dày lắm!'));
  ok(countToasts(r.K, 'Kéttt! Suýt nữa thì đâm') === 1, 'T13: vượt xe ngược chiều nhanh có rít ga');
  // SUA mục 7: lời các chặng trong sương — Minh xưng "anh", gọi giọng nói "em", không "chị"
  ok(r.K.talkCalls.every((tc) => tc.lines.every((l) => l.sp !== 'Minh' || l.vi.indexOf('chị') < 0)),
    'T13: Minh không gọi giọng trong sương là "chị" (SUA mục 7)');
  ok(r.K.talkCalls.some((tc) => tc.lines.some((l) => l.sp === 'Minh' &&
    (l.vi.indexOf(' em ') >= 0 || l.vi.indexOf('Em ') >= 0))),
    'T13: Minh gọi giọng trong sương là "em" (ít nhất 1 câu)');
  ok(fogSeen === 0.02, 'sương dày 0.02 trong lúc chạy — nhận ' + fogSeen);
  ok(env.ctx.scene.fog.density === 0.0018, 'mật độ sương trả về như cũ sau end');
  ok(r.K.save.ch3 && r.K.save.ch3.love && r.K.save.ch3.love.who === 0 &&
    r.K.save.ch3.love.name === 'Nhi', 'save.ch3.love = {who:0, name:Nhi}');
  ok(r.K.persistCount === 1, 'persist đúng 1 lần khi chọn');
  ok(r.K.props.length === 3, '3 NPC cô gái đứng chờ — nhận ' + r.K.props.length);
  ok(r.K.preLines && r.K.preLines[0] && r.K.preLines[0].vi.indexOf('Người được chọn') >= 0,
    'lời dẫn thắng nói về người được chọn');
  // SUA V2 mục 3: chữ nghĩa — "nhé" không phải "nha"; hết "đó" cuối câu
  ok(countToasts(r.K, 'Vòng hồ nhé anh') === 1 && countToasts(r.K, 'Vòng hồ nha anh') === 0,
    'T13: toast mở đầu dùng "nhé" không dùng "nha" (SUA V2 mục 3)');
  ok(r.K.talkCalls.every((tc) => tc.lines.every((l) => String(l.vi).indexOf('cho anh đó') < 0)),
    'T13: lời thoại (gồm FINALE) không còn "đó" cuối câu (SUA V2 mục 3)');
  ok(r.t > 90 && r.t < 200, 'nửa vòng hồ ~1.15km ở 10 m/s (SUA V3 rút ngắn) — nhận ' + r.t.toFixed(1) + 's');
  checkHud(r, 'T13');
}

section('T13b — m14 theo GIỌNG LẠ: vòng lại "vũng chuồng gà" rồi về tuyến, vẫn thắng');
{
  const env = makeEnv();
  env.pickIdx = 1;   // chọn "đường tắt bên trái"
  const drive = followWps((s) => s.decoy || (!s.forkDone && s.fork) || (s.wp <= 2 ? s.wps[s.wp] : null), 10);
  let sawDecoy = false, backOnRoute = false;
  const r = runMission(env, 'ch3_fog', 'thannien', (st, K, bot, t, h) => {
    if (st.decoy) sawDecoy = true;
    else if (sawDecoy && !st.done) backOnRoute = true;
    drive(st, K, bot, t, h);
  }, 300);
  ok(r.K.won, 'T13b: theo giọng lạ vẫn thắng (không fail)');
  ok(sawDecoy && backOnRoute, 'T13b: beacon sang điểm vòng rồi quay lại tuyến chính');
  ok(r.K.talkCalls.length === 4, 'T13b: 4 lần thoại (giữa + ngã rẽ + chuồng gà + final) — nhận ' + r.K.talkCalls.length);
  ok(r.K.talkCalls[1] && r.K.talkCalls[1].lines[0] &&
    r.K.talkCalls[1].lines[0].vi.indexOf('chuồng gà') >= 0,
    'T13b: thoại vòng lại nói về vũng chuồng gà');
  ok(r.K.failCount === 0, 'T13b: không fail');
  ok(r.t > 90 && r.t < 240, 'T13b: quãng vòng ngắn — nhận ' + r.t.toFixed(1) + 's');
  checkHud(r, 'T13b');
}

section('T14 — m14 rời tuyến quá 15s trong sương: thua, sương vẫn trả về');
{
  const env = makeEnv();
  const r = runMission(env, 'ch3_fog', 'thannien', (st, K, bot, t) => {
    if (t === 0) { bot.x = 300; bot.z = 300; }  // ra ngoài tuyến hồ Tây hàng trăm mét
    bot.spd = 0;
  }, 30);
  ok(r.K.failed, 'thua (fail)');
  ok(r.K.failCount === 1 && r.K.succeedCount === 0, 'fail đúng 1 lần');
  ok(r.st.done === true, 'cờ done đã bật trước khi fail');
  ok(countToasts(r.K, 'Sương dày quá') === 1, 'có toast cảnh báo lạc');
  ok(r.K.talkCalls.length === 0, 'chưa chặng nào hoàn thành');
  ok(countToasts(r.K, 'Đi chậm lại, sương dày lắm!') === 0, 'T14: không va chạm thì không nhắc đi chậm');
  ok(env.ctx.scene.fog.density === 0.0018, 'mật độ sương trả về như cũ khi thua');
  ok(Math.abs(r.t - 15) < 0.5, 'thua đúng 15s lạc — nhận ' + r.t.toFixed(1) + 's');
  checkHud(r, 'T14');
}

// ---------------- m15 ch3_date: T15 nói chuyện giỏi, T16 chia tay, T17 headless ----------------
section('T15 — m15 vòng hồ Gươm, trả lời hay: thắng, tình cảm cao, 2 kem');
{
  const env = makeEnv();
  env.pickIdx = 0; // luôn chọn đáp án +12
  const drive = followDate(12);
  const r = runMission(env, 'ch3_date', 'vongho', drive, 200);
  ok(r.K.won, 'thắng (won)');
  ok(r.K.failCount === 0 && r.K.succeedCount === 1, 'succeed đúng 1 lần');
  ok(r.st.wps.length === 16, '16 mốc không trùng sau dedupe — nhận ' + r.st.wps.length);
  ok(r.st.kem === 2, 'mua đủ 2 cây kem — nhận ' + r.st.kem);
  ok(countToasts(r.K, 'Kem cốm đấy anh') === 1 && countToasts(r.K, 'kem sữa dừa') === 1, 'mỗi cây kem một câu khác nhau');
  const qs = r.K.talkCalls.map((tc) => tc.lines[0].vi);
  ok(new Set(qs).size === qs.length, 'không câu hỏi nào lặp — nhận ' + qs.length);
  ok(countToasts(r.K, 'Cô ấy: "Em đứng đây này') === 1,
    'T15: save.ch3.love trống (chưa qua 14) -> lời dẫn dùng fallback "Cô ấy" (SUA mục 6)');
  ok(r.K.props.length === 2, '2 xe kem — nhận ' + r.K.props.length);
  ok(!r.K.save.ch3.breakup, 'không chia tay');
  ok(typeof r.K.save.ch3.affection === 'number' && r.K.save.ch3.affection >= 55,
    'tình cảm cuối >= 55 — nhận ' + r.K.save.ch3.affection);
  ok(r.K.persistCount === 1, 'persist đúng 1 lần khi thắng');
  ok(r.K.talkCalls.length >= 2, 'ít nhất 2 lần nói chuyện — nhận ' + r.K.talkCalls.length);
  // SUA mục 7: các lựa chọn của Minh không tự xưng "Em ..." nữa
  ok(r.K.talkCalls.every((tc) => !tc.opts || !tc.opts.choices ||
    tc.opts.choices.every((c) => c.vi.indexOf('"Em ') < 0)),
    'T15: lựa chọn trả lời không có câu Minh tự xưng "Em ..." (SUA mục 7)');
  ok(r.K.preLines && r.K.preLines[0] && r.K.preLines[0].vi.indexOf('vòng hồ') >= 0,
    'lời dẫn thắng nói về vòng hồ');
  checkHud(r, 'T15');
}

section('T16 — m15 trả lời tệ: tình cảm về 0 -> cô ấy xuống xe: thua, không tiền');
{
  const env = makeEnv();
  env.pickIdx = 2; // luôn chọn đáp án -15
  // chạy 7.5 m/s: tới mốc kem đầu (wps[5], ~74s) trước khi câu trả lời tệ thứ 3
  // (t=90s) kéo tình cảm về 0 — kem#2 (wps[11], ~107s) thì không kịp => đúng 1 kem
  const drive = followDate(7.5);
  const r = runMission(env, 'ch3_date', 'vongho', drive, 200);
  ok(r.K.failed && r.K.failCount === 1 && r.K.succeedCount === 0, 'bị bỏ giữa đường = thua, không báo thành công');
  ok(!(r.K.save.ch3 && r.K.save.ch3.breakup), 'thua thì chơi lại, không ghi chia tay thật');
  ok(r.K.money <= 0, 'không nhận tiền — ' + r.K.money);
  checkHud(r, 'T16');
}

section('T16b — m15 chạy ngang xe kem không dừng: KHÔNG có kem, KHÔNG thắng');
{
  const env = makeEnv();
  env.pickIdx = 0;
  const r = runMission(env, 'ch3_date', 'vongho', followDate(12, false), 200);
  ok(!r.K.won && r.st.kem === 0, 'không dừng thì không thắng — kem ' + r.st.kem);
  ok(r.st.carts.every((c) => !c.sold), 'cả hai xe kem vẫn chưa bán');
}

section('T17 — m15 không có người chơi (headless): after() mặc định, vẫn thắng');
{
  const env = makeEnv();
  env.playerPresent = false; // talk -> after() -> pick(null) -> đáp án giữa +7
  const drive = followDate(12);
  const r = runMission(env, 'ch3_date', 'vongho', drive, 200);
  ok(r.K.won, 'thắng (won)');
  ok(!r.K.save.ch3.breakup, 'không chia tay');
  ok(typeof r.K.save.ch3.affection === 'number' && r.K.save.ch3.affection > 0,
    'tình cảm còn trên 0 — nhận ' + r.K.save.ch3.affection);
  ok(r.st.kem === 2, 'đủ 2 kem');
  ok(r.K.talkCalls.length >= 2, 'vẫn có ít nhất 2 lần thoại headless — nhận ' + r.K.talkCalls.length);
  checkHud(r, 'T17');
}

// SUA mục 5: m15 xuống xe thì tình cảm/evT/đồng hồ đóng băng, không tính tới
// mốc dù "đứng" ngay tại mốc cuối. Sau đó nhét st.i=15 (mô phỏng đã chạy hết
// vòng) — không gate thì win ngay khi xuống xe + aff tụt tiếp 8s.
section('T15b — m15 xuống xe: aff/đồng hồ đóng băng, không win; lên xe lại tại mốc cuối thì xong');
{
  const env = makeEnv();
  let phase = 0;
  let affAtOff = 0, mtAtOff = 0, evTAtOff = 0;
  let cap = null, cap2 = null;
  const r = runMission(env, 'ch3_date', 'vongho', (st, K, bot, t, h) => {
    if (phase === 0) {
      const w = st.wps[0];                                // chạy về mốc đầu (cách ~113m) 3s ở 7.5 m/s
      const dx = w.x - bot.x, dz = w.z - bot.z;
      const d = Math.hypot(dx, dz);
      bot.spd = 7.5;
      if (d > 1e-6) { const s = Math.min(7.5 * h, d); bot.x += (dx / d) * s; bot.z += (dz / d) * s; }
      if (t >= 3) {
        affAtOff = st.aff; mtAtOff = st.mt; evTAtOff = st.evT;
        env.onFoot = true; phase = 1;
      }
      return;
    }
    if (phase === 1) {
      if (cap === null) cap = { won: K.won, aff: st.aff, i: st.i };
      // phẫu thuật: đặt xe vào mốc cuối, bỏ qua các mốc trước (st.i = 15)
      bot.x = st.wps[15].x; bot.z = st.wps[15].z; bot.spd = 7.5; st.i = 15;
      for (const w of st.wps.slice(0, 15)) w.been = true;
      st.wps[15].been = false;
      for (const c of st.carts) c.sold = true;
      if (t >= 11) {
        cap2 = {
          won: K.won, aff: st.aff, mt: st.mt, evT: st.evT, i: st.i,
          remind: countToasts(K, 'quay lại xe'),
        };
        env.onFoot = false; phase = 2;
      }
      return;
    }
    bot.spd = 2;   // lên xe lại, dừng ngay tại mốc cuối -> tick đầu: đủ 16 mốc, xong
  }, 30);
  ok(cap && cap.won === false, 'T15b: xuống xe ngay tại mốc cuối (st.i=15) -> KHÔNG win, không thành chia tay');
  ok(cap && cap.i <= 1, 'T15b: lúc xuống xe mới qua nhiều nhất 1 mốc — nhận ' + (cap && cap.i));
  ok(cap2 && cap2.won === false, 'T15b: 8s xuống xe -> vẫn chưa win');
  ok(cap2 && cap2.aff === affAtOff && affAtOff > 55 && affAtOff < 60,
    'T15b: tình cảm đóng băng khi xuống xe (không tụt tiếp) — ' + affAtOff.toFixed(3) + ' -> ' + (cap2 && cap2.aff.toFixed(3)));
  ok(cap2 && cap2.mt === mtAtOff && cap2.evT === evTAtOff, 'T15b: đồng hồ nhiệm vụ + evT đóng băng — mt ' + mtAtOff.toFixed(2) + ', evT ' + evTAtOff.toFixed(2));
  ok(cap2 && cap2.remind >= 1, 'T15b: có toast nhắc quay lại xe — nhận ' + (cap2 && cap2.remind));
  ok(r.K.won && r.K.succeedCount === 1 && r.K.failCount === 0, 'T15b: lên xe lại tại mốc cuối -> đủ vòng hồ, thắng');
  ok(r.K.save.ch3 && r.K.save.ch3.affection === Math.round(affAtOff),
    'T15b: affection lưu theo aff đóng băng — kỳ vọng ' + Math.round(affAtOff) + ', nhận ' + (r.K.save.ch3 && r.K.save.ch3.affection));
  ok(r.K.save.ch3 && !r.K.save.ch3.breakup, 'T15b: không chia tay');
  ok(r.K.persistCount === 1, 'T15b: persist đúng 1 lần khi thắng');
  ok(r.st.kem === 0, 'T15b: không mua kem (bỏ qua mốc 5/11) — nhận ' + r.st.kem);
  ok(r.K.preLines && r.K.preLines[0] && r.K.preLines[0].vi.indexOf('vòng hồ') >= 0,
    'T15b: lời dẫn thắng vẫn nói về vòng hồ');
  ok(r.K.talkCalls.length === 0, 'T15b: không có lần thoại nào (evT chỉ 3s < 30s, lên xe lại chạy chậm)');
  ok(r.t > 11 && r.t < 14, 'T15b: win ngay khi lên xe lại — nhận ' + r.t.toFixed(1) + 's');
  ok(r.st.mt < 5, 'T15b: st.mt (' + r.st.mt.toFixed(2) + 's) chỉ tính phần đang trên xe (~3s), st.t ~' + r.t.toFixed(1) + 's');
  checkHud(r, 'T15b');
}

// SUA mục 6: kem CÓ GIÁ — đủ tiền thì mua và trừ ví (K.addMoney số âm),
// không đủ thì bỏ mua (ví không bao giờ âm); gọi tên người thương đã chọn ở
// 14 từ K.save.ch3.love.name thay vì "Cô ấy".
section('T15c — m15: kem trừ tiền, gọi tên "Vy" đã chọn ở 14; không đủ tiền thì bỏ mua, ví không âm');
{
  const env = makeEnv();
  env.pickIdx = 0;
  env.save = { ch3: { love: { who: 1, name: 'Vy' } } };   // đã chọn Vy ở nhiệm vụ 14
  env.ctx.player = { state: { money: 15000 } };           // đủ 1 kem (10k) nhưng không đủ 2
  const drive = followDate(12);
  const r = runMission(env, 'ch3_date', 'vongho', drive, 200);
  ok(r.K.won && r.K.succeedCount === 1 && r.K.failCount === 0, 'T15c: vẫn thắng bình thường');
  ok(env.ctx.player.state.money === 5000, 'T15c: ví 15000 - 10000 (mua kem 1 lần) = 5000 — nhận ' + env.ctx.player.state.money);
  ok(env.ctx.player.state.money >= 0, 'T15c: ví không bao giờ âm');
  ok(r.K.money === -10000, 'T15c: đúng 1 lần addMoney -10000 — nhận ' + r.K.money);
  ok(r.st.kem === 2 && countToasts(r.K, 'Vy rút ví: "Để em trả') === 1, 'T15c: cây thứ hai Vy trả — nhận ' + r.st.kem);
  ok(countToasts(r.K, 'Vy: "Kem cốm') === 1, 'T15c: toast kem gọi tên Vy');
  ok(countToasts(r.K, 'không đủ tiền mua kem') === 1, 'T15c: có toast báo không đủ tiền khi tới xe kem thứ 2');
  const kemToast = r.K.toasts.find((tt) => tt.vi.indexOf('không đủ tiền mua kem') >= 0);
  ok(!!kemToast && /kem\. \p{Lu}/u.test(kemToast.vi),
    'T15c: sau "không đủ tiền mua kem." là chữ viết hoa (SUA V2 mục 3) — "' + (kemToast && kemToast.vi) + '"');
  ok(countToasts(r.K, 'Vy: "Em đứng đây này') === 1, 'T15c: toast mở đầu gọi tên Vy thay "Cô ấy"');
  ok(r.K.talkCalls.length > 0 && r.K.talkCalls.every((tc) => tc.lines[0].sp === 'Vy'),
    'T15c: mọi lần nói chuyện đều sp = "Vy" — nhận ' + r.K.talkCalls.length + ' lần');
  ok(countToasts(r.K, 'Vy: "') >= 2, 'T15c: toast chủ đề nói chuyện cũng gọi tên — nhận ' + countToasts(r.K, 'Vy: "'));
  // LOI #64: #56 đổi lời dẫn thắng — cô ấy alight xuống lề rồi thoại kết mới mở,
  // nên văn bản là "bước xuống xe" thay "ngồi sau xe" (gọi tên vẫn như cũ).
  ok(r.K.preLines && r.K.preLines[0] && r.K.preLines[0].vi.indexOf('hết hai cây kem') >= 0,
    'T15c: lời dẫn thắng nói đủ hai cây kem');
  ok(!r.K.save.ch3.breakup && typeof r.K.save.ch3.affection === 'number', 'T15c: không chia tay, affection được lưu');
  checkHud(r, 'T15c');
}

// SUA V2 mục 3: ví dụ gốc — chưa chọn người thương ở 14 và không đủ tiền:
// "không đủ tiền mua kem. cô ấy cười" phải thành "không đủ tiền mua kem. Cô ấy rút ví".
section('T15d — m15 không đủ tiền + chưa chọn 14: "không đủ tiền mua kem. Cô ấy rút ví"');
{
  const env = makeEnv();
  env.pickIdx = 0;
  env.ctx.player = { state: { money: 5000 } };   // không đủ mua kem nào (10k)
  const drive = followDate(12);
  const r = runMission(env, 'ch3_date', 'vongho', drive, 200);
  ok(r.K.won && r.K.succeedCount === 1 && r.K.failCount === 0, 'T15d: vẫn thắng bình thường');
  const kemToast = r.K.toasts.find((tt) => tt.vi.indexOf('không đủ tiền mua kem') >= 0);
  ok(!!kemToast && kemToast.vi.indexOf('không đủ tiền mua kem. Cô ấy rút ví') >= 0,
    'T15d: đầu câu sau dấu chấm viết hoa — "' + (kemToast && kemToast.vi) + '"');
  ok(r.K.money === 0 && env.ctx.player.state.money === 5000,
    'T15d: không mua kem nào, ví đứng yên — nhận ' + r.K.money + ' / ' + env.ctx.player.state.money);
  checkHud(r, 'T15d');
}

// SUA mục 7: regression chữ nghĩa — xưng hô (cô gái/giọng sương: Minh="anh";
// Béo = bạn: tao/mày), 3 câu vô nghĩa đã viết lại, "Trấn Quốc" có dấu.
// Quét tĩnh toàn bộ chữ VIET trong CHAPTER (field .en giữ kiểu không dấu như cũ).
section('T18 — chữ nghĩa: xưng hô, câu viết lại, Trấn Quốc (SUA mục 7)');
{
  const viStrings = [];
  const push = (s) => { if (typeof s === 'string') viStrings.push(s); };
  push(CHAPTER.title); push(CHAPTER.quote);
  for (const m of CHAPTER.missions) {
    push(m.title); push(m.joke);
    push(m.giver && m.giver.name); push(m.giver && m.giver.short);
    push(m.giver && m.giver.where && m.giver.where.vi);
    push(m.giver && m.giver.objVi);
    push(m.objective && m.objective.vi);
    (m.intro || []).forEach((l) => { push(l && l.sp); push(l && l.vi); });
    (m.success || []).forEach((l) => push(l && l.vi));
    (m.fail || []).forEach((l) => push(l && l.vi));
    (m.captions || []).forEach((c) => {
      push(c && c.text);
      (c.comments || []).forEach((cc) => push(cc && cc.text));
    });
  }
  // 1) không còn "chị" đứng một mình ở bất cứ câu thoại nào ("chịu" không tính)
  const chiRe = /chị(?![\p{L}])/u;
  const chiHits = viStrings.filter((s) => chiRe.test(s));
  ok(chiHits.length === 0, 'T18: không còn "chị" trong chữ Việt của chương — nhận ' + JSON.stringify(chiHits));
  // 2) 3 câu vô nghĩa cũ đã biến mất
  for (const old of ['người nghỉ là anh', 'chạy bộ trần được', 'giữ được cái thanh này']) {
    ok(!viStrings.some((s) => s.indexOf(old) >= 0), 'T18: đã bỏ câu vô nghĩa cũ "' + old + '"');
  }
  // 3) Trấn Quốc có dấu trong vị trí m14
  const m14 = CHAPTER.missions.find((m) => m.num === 14);
  ok(m14.giver.where.vi.indexOf('Trấn Quốc') >= 0, 'T18: m14 giver.where.vi viết "Trấn Quốc"');
  ok(!viStrings.some((s) => s.indexOf('Tran Quoc') >= 0), 'T18: chữ Việt không còn "Tran Quoc" không dấu');
  // 4) Béo = bạn Minh: xưng "tao", gọi "mày"
  const beoLines = (m14.intro || []).filter((l) => l && l.sp === 'Béo');
  ok(beoLines.length === 2, 'T18: m14 có 2 câu của Béo — nhận ' + beoLines.length);
  ok(beoLines.every((l) => /\btao\b|\bmày\b/i.test(l.vi)), 'T18: câu của Béo dùng tao/mày');
  ok(beoLines.every((l) => !/^(Anh|anh) /.test(l.vi)), 'T18: Béo không gọi Minh là "anh"');
  // 5) Minh xưng "anh", gọi "em" với cô gái (m15) và giọng trong sương (m14)
  const m15 = CHAPTER.missions.find((m) => m.num === 15);
  const minh15 = (m15.intro || []).filter((l) => l && l.sp === 'Minh');
  ok(minh15.length === 1 && minh15[0].vi.indexOf('để anh nghĩ') >= 0, 'T18: Minh intro m15 xưng "anh"');
  const minh14 = (m14.intro || []).filter((l) => l && l.sp === 'Minh');
  ok(minh14.length === 1 && minh14[0].vi.indexOf('Anh chạy theo giọng em') >= 0,
    'T18: Minh đáp giọng trong sương: "Anh chạy theo giọng em"');
  // 6) m12: câu shipper viết lại có nghĩa; Minh nhận giao hộ, xưng anh
  const m12 = CHAPTER.missions.find((m) => m.num === 12);
  const lShip = (m12.intro || []).find((l) => l && l.sp === 'Anh shipper' && l.vi.indexOf('nhớ đi nhẹ ga') >= 0);
  ok(!!lShip && lShip.vi.indexOf('bà chủ ra đuổi') >= 0, 'T18: câu shipper viết lại có nghĩa (dặn đi nhẹ ga)');
  const lMinh12 = (m12.intro || []).find((l) => l && l.sp === 'Minh');
  ok(!!lMinh12 && lMinh12.vi.indexOf('anh giao') >= 0, 'T18: Minh m12 nói nhận giao hộ, xưng anh');
  // 7) m11: khách xưng "anh" nhất quán, câu vô nghĩa cũ đã thay
  const m11 = CHAPTER.missions.find((m) => m.num === 11);
  const khach = (m11.intro || []).filter((l) => l && l.sp === 'Anh khách');
  ok(khach.length === 2 && khach.every((l) => l.vi.indexOf('anh ') >= 0 || l.vi.indexOf('anh —') >= 0 || l.vi.indexOf('anh.') >= 0),
    'T18: khách m11 xưng/gọi nhất quán "anh"');
  // 8) SUA V2 mục 3: hết từ miền Nam ("giùm", "nha"); sau dấu chấm phải viết hoa.
  // capRe chỉ bắt dấu chấm ĐƠN + space + chữ thường; ellipsis ("Alo... tới")
  // không bị bắt vì dấu chấm cuối có dấu chấm đứng trước nên [^.!?] không khớp.
  ok(!viStrings.some((s) => /giùm|\bnha\b/.test(s)),
    'T18: không còn "giùm"/"nha" miền Nam trong chữ Việt của chương');
  const capRe = /[^.!?]\. \p{Ll}/u;
  const capHits = viStrings.filter((s) => capRe.test(s));
  ok(capHits.length === 0, 'T18: sau dấu chấm + space là chữ in hoa — vi phạm: ' + JSON.stringify(capHits));
}

// ---------------- tổng kết ----------------
const total = nPass + nFail;
console.log('');
console.log('KẾT QUẢ: ' + nPass + '/' + total + ' assert PASS, ' + nFail + ' FAIL');
fs.rmSync(tmpDir, { recursive: true, force: true });
process.exitCode = nFail ? 1 : 0;
