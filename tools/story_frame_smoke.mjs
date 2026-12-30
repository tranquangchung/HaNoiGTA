// tools/story_frame_smoke.mjs — smoke test KHUNG story (Part A: multi-chapter + K/TYPES/SPOTS).
// Chạy: node tools/story_frame_smoke.mjs   (node v16, không cần DOM)
//
// Cách chạy:
//   1. Copy 4 file nguồn ra thư mục temp dưới dạng .mjs, rewrite import specifier
//      thành file phẳng theo basename (cùng cách tools/syntax.sh).
//   2. ctx giả: THREE mock (Proxy trả class instance có position/add/traverse/dispose),
//      scene/player/city.pois/hud/hoso/phay là recorder. city KHÔNG có roads/waterAt
//      → resolveSpot/snapPoint/dryPoint là identity → toạ độ tất định.
//   3. Không DOM → đường headless: openTalk chạy thẳng after(), showCard no-op
//      (nhưng cardSeen vẫn được ghi), intro nhà tù no-op.
//   4. Mọi assert đều BIẾT FAIL khi logic sai — ví dụ: nếu khung không tra SPOTS
//      registry thì spot về fallback built-in (599,-339) thay vì (123,456) → fail.
// Chưa phủ (cần DOM — ghi "chưa chạy" trong BAO_CAO_Q1.md): panelTick vẽ hud,
// intro nhà tù, hộp thoại/choice thật, load save cũ từ localStorage.
import assert from 'assert';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILES = [
  ['src/addons/story.js', 'story.mjs'],
  ['src/addons/waymark.js', 'waymark.mjs'],
  ['src/addons/story_data.js', 'story_data.mjs'],
  ['src/addons/story_pay.js', 'story_pay.mjs'],
  ['src/addons/story_cast.js', 'story_cast.mjs'],
  ['src/addons/guide.js', 'guide.mjs'],
  ['src/addons/mapicons.js', 'mapicons.mjs'],
  // every chapter module, so registering a new chapter needs no edit here
  ...readdirSync(path.join(ROOT, 'src/addons')).filter((f) => /^story_ch\d+\.js$/.test(f))
    .map((f) => ['src/addons/' + f, f.replace(/\.js$/, '.mjs')]),
  ['src/core/00_const.js', '00_const.mjs'],
  ['src/addons/tro_matphanh.js', 'tro_matphanh.mjs'],
];

const tmp = mkdtempSync(path.join(tmpdir(), 'story-frame-smoke-'));
let failed = 0;
let passed = 0;

try {
  // ---- copy + rewrite imports ----
  for (const [rel, out] of FILES) {
    const src = readFileSync(path.join(ROOT, rel), 'utf8');
    const fixed = src.replace(/from\s+'([^']+)'/g, (m, spec) => {
      const base = path.basename(spec).replace(/\.js$/, '.mjs');
      return "from './" + base + "'";
    });
    writeFileSync(path.join(tmp, out), fixed);
  }

  // LOI #64: story.js giờ import ../world/35_chars.js (rig pax). Không chép trực
  // tiếp file đó vào tmp được — import 'three' và three/addons/* của nó sẽ thành
  // './three' (không đuôi) / './GLTFLoader.mjs'... không resolve được sau khi
  // rewrite theo basename. Thay vào đó viết stub headless: getLib() = null đúng
  // bằng hành vi thật khi chưa chạy loadCharLib; paxSpawn trong story.js có
  // fallback makeNpc khi lib null (mission smoke không cần rig).
  writeFileSync(path.join(tmp, '37_scootfleet.mjs'), 'export const buildBiker = () => null;\n');
  writeFileSync(path.join(tmp, '36_scooter.mjs'), 'export const upgradeScooter = () => null;\n');
  writeFileSync(path.join(tmp, '35_chars.mjs'),
    'export function getLib() { return null; }\n');

  // m40 dùng tro_anhphong.js (kéo theo three thật) — ở đây chỉ cần đăng ký chương nên thay bằng stub.
  writeFileSync(path.join(tmp, 'tro_anhphong.mjs'),
    'export const troAnhPhong = { init() {}, tick() {}, hud() { return { prog: "", bar: 0 }; }, key() { return false; }, end() {} };\n');

  // ---- THREE mock: class bất kỳ → mock node (position/rotation/add/traverse/dispose) ----
  const threeCache = new Map();
  function mockNode(name) {
    const n = {
      isMock: name,
      position: {
        x: 0, y: 0, z: 0,
        set(x, y, z) { n.position.x = x; n.position.y = y; n.position.z = z; },
      },
      rotation: {
        x: 0, y: 0, z: 0,
        // LOI #64: story.js paxSpawn/alight gọi grp.rotation.set(...) — mock
        // cần set() giống rotation thật của THREE (Euler).
        set(x, y, z) { n.rotation.x = x; n.rotation.y = y; n.rotation.z = z; },
      },
      scale: { x: 1, y: 1, z: 1 },
      children: [],
      userData: {},
      add(...cs) { for (const c of cs) n.children.push(c); return n; },
      remove(c) { const i = n.children.indexOf(c); if (i >= 0) n.children.splice(i, 1); return n; },
      traverse(cb) { cb(n); for (const c of n.children) { if (c && c.traverse) c.traverse(cb); } },
      geometry: { dispose() {} },
      material: { dispose() {} },
    };
    return n;
  }
  const THREE = new Proxy({ AdditiveBlending: 2, NormalBlending: 1, sRGBEncoding: 3001 }, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k === 'string' && /^[A-Z]/.test(k)) {
        if (!threeCache.has(k)) threeCache.set(k, function MockCls() { return mockNode(k); });
        return threeCache.get(k);
      }
      return undefined;
    },
  });

  // ---- ctx giả (headless). money CHỈ đặt ở player.state — addMoneyGuard quét
  // [ctx.player, ctx.state, ctx.player.state] theo thứ tự, field đầu tiên là number. ----
  function makeCtx() {
    const ctx = {
      THREE,
      scene: {
        adds: [], removes: [],
        add(o) { ctx.scene.adds.push(o); },
        remove(o) { ctx.scene.removes.push(o); },
      },
      city: {
        // cột đèn quanh Hàng Da cho redline5 (pickLights): tâm hangda = (699,-279),
        // areaR 320, minSep 70 → trải dọc trục x khoảng cách 100 là đủ 5 mục tiêu.
        lightsPoles: [-200, -100, 0, 100, 200].map((dx) => ({ x: 699 + dx, z: -279 })),
        pois: {
          oqCenter: { x: 599, z: -339 },
          lake: { x: 0, z: 0, rx: 250, rz: 210 },
          marketSpots: [
            { x: 10, z: 10 }, { x: 20, z: 20 }, { x: 30, z: 30 },
            { x: 40, z: 40 }, { x: 50, z: 50 }, { x: 60, z: 60 },
          ],
          start: { x: 506, z: -60 },
        },
      },
      player: {
        state: { x: 506, z: -60, y: 0, heading: 0, onFoot: true, speed: 0, dead: false, vehicle: null, money: 0 },
        camera: { yaw: 0 },
      },
      state: { paused: false, lang: 'vi', started: true },
      hud: { toasts: [], toast(vi, en, col) { ctx.hud.toasts.push({ vi, en, col }); } },
      hoso: { recs: [], add(sec, vi, en) { ctx.hoso.recs.push({ sec, vi, en }); } },
      phay: { posts: [], post(req) { ctx.phay.posts.push(req); return true; } },
      // lightsAt truthy — pickLights chỉ giữ mục tiêu CÓ đèn đỏ (đúng thực tế game)
      traffic: { lightsAt() { return { red: true }; } },
    };
    return ctx;
  }

  const { create } = await import(pathToFileURL(path.join(tmp, 'story.mjs')).href);
  const DATA = await import(pathToFileURL(path.join(tmp, 'story_data.mjs')).href);
  const { CHAPTERS, TYPES, SPOTS } = DATA;

  const ctx = makeCtx();
  const api = create(ctx);
  assert.ok(api, 'create(ctx) phải trả về api (ctx.THREE mock hợp lệ)');
  api.start(); // ready=true; intro headless no-op

  // ---- helpers ----
  const info = () => api.debug.info();
  const lastPost = () => ctx.phay.posts[ctx.phay.posts.length - 1];
  const finishPost = () => {
    const p = lastPost();
    assert.ok(p && typeof p.onDone === 'function', 'post phải có onDone để về idle');
    p.onDone();
  };
  const toastCount = (vi) => ctx.hud.toasts.filter((t) => t.vi === vi).length;

  function test(name, fn) {
    try { fn(); passed++; console.log('PASS  ' + name); }
    catch (e) { failed++; console.log('FAIL  ' + name + '\n      ' + (((e && e.stack) || e) + '').split('\n').slice(0, 5).join('\n      ')); }
  }

  // fake chapter dựng từ mission giả (id duy nhất, không đụng chương thật)
  const fakeMission = (id, type, spot, extra) => Object.assign({
    id, num: 90 + id.length, title: 'Fake ' + id, type, hoso: false,
    giver: { name: 'Z', short: 'Z', where: { vi: 'x', en: 'x' }, objVi: 'x', objEn: 'x', spot },
    intro: [], objective: { vi: 'x', en: 'x' }, params: {},
    success: [{ sp: '', vi: 'ok' }], fail: [{ sp: '', vi: 'no' }],
    joke: 'j', captions: [{ text: 'cap', comments: [] }],
  }, extra || {});

  // ================= T1: vòng đời ch1m1 qua debug =================
  test('T1 ch1m1: debug.start → active → complete → Facebook post → onDone → idle + done + card 1', () => {
    api.debug.reset();
    assert.strictEqual(api.debug.start('ch1m1'), true);
    assert.strictEqual(info().phase, 'active');
    assert.strictEqual(info().cur, 'ch1m1');
    assert.strictEqual(api.debug.state().heat, 100, 'initBread: st.heat = params.heat0');
    assert.strictEqual(api.debug.complete('ch1m1'), true);
    assert.strictEqual(info().phase, 'post');
    assert.strictEqual(ctx.phay.posts.length, 1);
    assert.strictEqual(lastPost().id, 'ch1m1');
    assert.strictEqual(lastPost().captions.length, 3, '3 caption nguyên văn kịch bản');
    finishPost();
    assert.strictEqual(info().phase, 'idle');
    assert.deepStrictEqual(info().done, ['ch1m1']);
    assert.deepStrictEqual(info().cardSeen, [1], 'headless: thẻ chương 1 ghi nhận khi thắng đầu tiên');
  });

  // ================= T2: type lạ → graceful, game không kẹt =================
  test('T2 type lạ (zzz_unknown): start=false, toast rõ ràng, game vẫn chạy', () => {
    const ch = { id: 99, title: 'Fake', quote: 'q', missions: [fakeMission('zzz_unknown', 'zzz_unknown', 'hangbo')] };
    CHAPTERS.push(ch);
    const before = toastCount('Loại nhiệm vụ chưa hỗ trợ');
    assert.strictEqual(api.debug.start('zzz_unknown'), false, 'debug.start phải trả false');
    assert.strictEqual(info().phase, 'idle');
    assert.strictEqual(info().cur, null);
    assert.strictEqual(toastCount('Loại nhiệm vụ chưa hỗ trợ'), before + 1, 'phải toast "Loại nhiệm vụ chưa hỗ trợ"');
    // game không kẹt: nhiệm vụ thật vẫn start được ngay sau đó
    assert.strictEqual(api.debug.start('ch1m1'), true);
    api.debug.reset();
    CHAPTERS.pop();
  });

  // ================= T3: K toolkit + SPOTS/TYPES registry =================
  test('T3 K/registry: SPOTS được tra, TYPES init/tick/key/end nối đúng, addMoney+reward, hud DOM-only', () => {
    api.debug.reset();
    const rec = { init: 0, tick: 0, keyZ: 0, keyQ: 0, end: 0, hud: 0, spot: null };
    TYPES.zzz_fake = {
      init(st, def, spot, K) { rec.init++; rec.spot = spot; st.n = 0; K.toast('init-zzz', 'init-zzz'); },
      tick(h, st, def, K) { rec.tick++; st.n++; if (st.n === 5) { K.addMoney(123); K.succeed(); } },
      hud() { rec.hud++; return { prog: 'zzz', bar: 0.5 }; },
      key(e, st, def, K) {
        if (e.code === 'KeyZ') { rec.keyZ++; return true; }
        if (e.code === 'KeyQ') rec.keyQ++;
        return false;
      },
      end(st, def, K) { rec.end++; },
    };
    SPOTS.zzz_spot = () => ({ x: 123, z: 456, name: 'zzz-spot' });
    const ch = { id: 98, title: 'Fake2', quote: 'q', missions: [fakeMission('zzz_fm', 'zzz_fake', 'zzz_spot', { reward: 777 })] };
    CHAPTERS.push(ch);

    const money0 = ctx.player.state.money;
    assert.strictEqual(api.debug.start('zzz_fm'), true);
    assert.strictEqual(rec.init, 1, 'T.init phải được gọi từ startMission');
    assert.strictEqual(rec.spot && rec.spot.x, 123, 'SPOTS registry được tra (x=123, không phải fallback 599)');
    assert.strictEqual(rec.spot.z, 456);
    // key routing: active + TYPES.key trả true = tiêu thụ phím
    assert.strictEqual(api.key({ code: 'KeyZ', repeat: false }), true, 'KeyZ phải được TYPES.key tiêu thụ');
    assert.strictEqual(rec.keyZ, 1);
    assert.strictEqual(api.key({ code: 'KeyQ', repeat: false }), false, 'KeyQ không tiêu thụ khi đang active');
    assert.strictEqual(rec.keyQ, 1, 'TYPES.key vẫn NHẬN KeyQ (routing đúng thứ tự)');
    // tick đủ 5 lần → K.addMoney(123) + K.succeed() trong T.tick
    const posts0 = ctx.phay.posts.length;
    for (let i = 0; i < 5; i++) api.update(0.05);
    assert.strictEqual(rec.tick, 5, 'T.tick chạy đúng 5 lần qua curUpd');
    assert.strictEqual(rec.end, 1, 'T.end chạy trong cleanupMission khi succeed');
    assert.strictEqual(ctx.player.state.money, money0 + 123, 'K.addMoney(123) đúng 1 lần; zzz_fm ngoài whitelist code45 → tiền công 0');
    assert.strictEqual(info().phase, 'post');
    assert.strictEqual(ctx.phay.posts.length, posts0 + 1);
    assert.strictEqual(lastPost().id, 'zzz_fm');
    assert.strictEqual(rec.hud, 0, 'hud chỉ chạy qua panelTick (DOM) — headless không gọi');
    finishPost();
    assert.strictEqual(info().phase, 'idle');
    // dọn registry giả
    CHAPTERS.pop();
    delete TYPES.zzz_fake;
    delete SPOTS.zzz_spot;
    api.debug.reset();
  });

  // ================= T5: chạy trọn Chương 1 → sang Chương 2 =================
  test('T5 trọn ch1 (m1..m5): redline5 hoso đúng 1 lần; next = ch2m6; cardSeen [1,2]', () => {
    api.debug.reset();
    ctx.hoso.recs.length = 0;
    // m1..m3: complete → post → onDone
    for (const id of ['ch1m1', 'ch1m2', 'ch1m3']) {
      assert.strictEqual(api.debug.complete(id), true, id + ': complete');
      assert.strictEqual(info().phase, 'post', id + ': phải vào post');
      assert.strictEqual(lastPost().id, id, id + ': post đúng nhiệm vụ');
      finishPost();
      assert.strictEqual(info().phase, 'idle', id + ': onDone → idle');
    }
    // m4 redline5: complete → chuỗi anh Phong (xe CSGT chạm) → tick tới khi post
    assert.strictEqual(api.debug.complete('ch1m4'), true);
    assert.strictEqual(info().cur, 'ch1m4');
    assert.strictEqual(info().phase, 'active');
    // code56 VIEC#1: ch1m4 needBike — đồng hồ chờ lần lên xe ĐẦU TIÊN (story.js
    // curUpd), tick chương không chạy khi đi bộ. Lên xe một nhịp rồi xuống.
    ctx.player.state.onFoot = false;
    ctx.player.state.vehicle = { state: { speed: 0 } };
    api.update(0.1);
    ctx.player.state.onFoot = true;
    ctx.player.state.vehicle = null;
    for (let i = 0; i < 100 && info().phase !== 'post'; i++) api.update(0.1);
    assert.strictEqual(info().phase, 'post', 'redline5: bump → thoại → succeed phải tự chạy qua tick');
    assert.strictEqual(ctx.hoso.recs.length, 1, 'hoso.add đúng 1 lần (không ghi trùng)');
    assert.strictEqual(ctx.hoso.recs[0].sec, 'story');
    assert.strictEqual(lastPost().id, 'ch1m4');
    finishPost();
    // m5: complete → thẻ chương 2
    assert.strictEqual(api.debug.complete('ch1m5'), true);
    finishPost();
    assert.deepStrictEqual(info().done, ['ch1m1', 'ch1m2', 'ch1m3', 'ch1m4', 'ch1m5']);
    assert.strictEqual(info().next, 'ch2m6', 'nhiệm vụ kế tiếp phải là ch2m6 (Chương 2)');
    assert.ok(info().cardSeen.indexOf(1) >= 0, 'cardSeen phải có chương 1');
    assert.ok(info().cardSeen.indexOf(2) >= 0, 'cardSeen phải có chương 2');
    assert.strictEqual(info().phase, 'idle');
  });

  // ================= T6: ch2m6 với TYPES còn rỗng → graceful =================
  test('T6 ch2m6 chưa có type: graceful (không crash, không kẹt); implement xong thì start được', () => {
    const before = toastCount('Loại nhiệm vụ chưa hỗ trợ');
    const r = api.debug.start('ch2m6');
    if (!TYPES.ch2_phobo) {
      // thời điểm này Chương 2 chưa implement → phải từ chối mềm
      assert.strictEqual(r, false, 'type chưa implement → debug.start false');
      assert.strictEqual(info().phase, 'idle');
      assert.strictEqual(info().cur, null);
      assert.ok(toastCount('Loại nhiệm vụ chưa hỗ trợ') > before, 'phải toast loại nhiệm vụ chưa hỗ trợ');
    } else {
      // sau khi implement (bước Part B) → phải start được, rồi dọn về idle
      assert.strictEqual(r, true, 'ch2_phobo đã implement → start phải thành công');
      assert.strictEqual(api.debug.fail(), true);
      assert.strictEqual(info().phase, 'idle');
    }
    api.debug.reset();
    assert.strictEqual(api.debug.start('ch1m1'), true, 'hệ thống vẫn chạy sau T6');
    api.debug.complete('ch1m1');
    finishPost();
    assert.strictEqual(info().phase, 'idle');
  });

  // ================= T8: SUA_KHUNG 1 — init ném lỗi phải dọn dẹp =================
  test('T8 (SUA 1) init ném lỗi: cleanupMission chạy — prop/beacon bị gỡ, T.end được gọi, game không kẹt', () => {
    api.debug.reset();
    const rec = { end: 0, prop: null };
    TYPES.zzz_boom = {
      init(st, def, spot, K) {
        rec.prop = K.makeNpc(0x123456, false);
        K.addProp(rec.prop, 1, 2);
        K.setBeacon([{ x: 3, z: 4, color: 0xff0000, h: 10 }]);
        throw new Error('zzz boom');
      },
      end() { rec.end++; },
    };
    const ch = { id: 97, title: 'F', quote: 'q', missions: [fakeMission('zzz_boom', 'zzz_boom', 'hangbo')] };
    CHAPTERS.push(ch);
    const beforeToast = toastCount('Nhiệm vụ lỗi: zzz_boom');
    const adds0 = ctx.scene.adds.length, removes0 = ctx.scene.removes.length;
    assert.strictEqual(api.debug.start('zzz_boom'), false, 'init lỗi → start false');
    assert.strictEqual(info().phase, 'idle');
    assert.strictEqual(info().cur, null);
    assert.ok(toastCount('Nhiệm vụ lỗi: zzz_boom') > beforeToast, 'phải toast "Nhiệm vụ lỗi: ..."');
    assert.strictEqual(rec.end, 1, 'T.end phải được gọi trong cleanupMission khi init ném lỗi');
    assert.strictEqual(ctx.scene.adds.length - adds0, 2, 'init đã thêm 1 prop + 1 beacon vào scene');
    assert.strictEqual(ctx.scene.removes.length - removes0, 2, 'cả prop lẫn beacon phải bị gỡ khỏi scene');
    assert.ok(ctx.scene.removes.indexOf(rec.prop) >= 0, 'prop tạo nửa chừng phải nằm trong danh sách gỡ');
    delete TYPES.zzz_boom;
    CHAPTERS.pop();
    // game không kẹt: nhiệm vụ thật vẫn chạy được ngay sau đó
    assert.strictEqual(api.debug.start('ch1m1'), true);
    api.debug.reset();
  });

  // ================= T9: SUA_KHUNG 2 — reset xóa tiến độ riêng của chương =================
  test('T9 (SUA 2) debug.reset xóa khóa chương (save.ch2...) — giữ nguyên object save', () => {
    api.debug.reset();
    api.debug.load({ introSeen: true, done: ['ch1m1'], ch2: { breakup: true } });
    assert.deepStrictEqual(info().chKeys, ['ch2'], 'load xong phải thấy khóa tiến độ chương');
    api.debug.reset();
    assert.deepStrictEqual(info().chKeys, [], 'reset phải xóa mọi khóa ngoài introSeen/done/cardSeen');
    assert.deepStrictEqual(info().done, []);
    assert.strictEqual(info().introSeen, false);
    assert.deepStrictEqual(info().cardSeen, [], 'reset cũng xóa cardSeen');
  });

  // ================= T10: SUA_KHUNG 3 — save cũ khi mở lại game =================
  test('T10 (SUA 3) save cũ xong ch1 → mở lại hiện thẻ ch2; save đang dở ch1 → không hiện lại thẻ ch1', () => {
    // (a) save cũ HOÀN TOÀN không có cardSeen, đã xong cả ch1:
    //     reconcile lúc load đánh dấu chương 1 đã đọc → start() (mở lại) hiện thẻ chương 2.
    api.debug.load({ introSeen: true, done: ['ch1m1', 'ch1m2', 'ch1m3', 'ch1m4', 'ch1m5'] });
    assert.deepStrictEqual(info().cardSeen, [1], 'reconcile: chương có nhiệm vụ đã xong phải được đánh dấu đã đọc');
    api.start(); // mở lại game
    assert.ok(info().cardSeen.indexOf(2) >= 0, 'mở lại với save xong ch1 phải hiện thẻ Chương 2');
    assert.strictEqual(info().next, 'ch2m6');
    assert.strictEqual(info().phase, 'idle', 'headless: showCard không giữ phase');
    // (b) save cũ đang DỞ ch1: không được hiện lại thẻ Chương 1
    api.debug.load({ introSeen: true, done: ['ch1m1', 'ch1m2'] });
    assert.deepStrictEqual(info().cardSeen, [1]);
    api.start();
    assert.deepStrictEqual(info().cardSeen, [1], 'đang dở ch1: không được thêm thẻ mới (ch1 đã đọc)');
    assert.strictEqual(info().next, 'ch1m3');
    assert.strictEqual(info().phase, 'idle');
    api.debug.reset();
  });

  // ================= T11: K.hoso(vi, en, kind) — kind mặc định 'story' =================
  test('T11 K.hoso: thiếu kind → "story"; kind hợp lệ → đúng kind; kind rỗng → "story"', () => {
    api.debug.reset();
    ctx.hoso.recs.length = 0;
    TYPES.zzz_hoso = { init(st, def, spot, K) { K.hoso('vi A', 'en A'); K.hoso('vi B', 'en B', 'drunk'); K.hoso('vi C', 'en C', ''); }, end() {} };
    const ch = { id: 96, title: 'F', quote: 'q', missions: [fakeMission('zzz_hoso', 'zzz_hoso', 'hangbo')] };
    CHAPTERS.push(ch);
    assert.strictEqual(api.debug.start('zzz_hoso'), true);
    assert.deepStrictEqual(ctx.hoso.recs.map((r) => r.sec), ['story', 'drunk', 'story'], 'kind rỗng/thiếu → mặc định "story"');
    assert.strictEqual(ctx.hoso.recs[1].vi, 'vi B');
    assert.strictEqual(api.debug.fail(), true);
    assert.strictEqual(info().phase, 'idle');
    delete TYPES.zzz_hoso;
    CHAPTERS.pop();
    api.debug.reset();
  });

  // ================= T12: K.succeed(pre, opts) — ghi đè captions/who/success/joke =================
  test('T12 K.succeed opts: captions/who/success/joke ghi đè req Facebook + thoại; opts sai → fallback def', () => {
    api.debug.reset();
    const caps3 = [{ text: 'D1', comments: [] }, { text: 'D2', comments: [] }, { text: 'D3', comments: [] }];
    TYPES.zzz_ovr = {
      init() {},
      tick(h, st, def, K) {
        st.n = (st.n || 0) + 1;
        if (st.n === 1) K.succeed(null, {
          success: [{ sp: '', vi: 'OPT_SUC' }], joke: 'OPT_JOKE',
          captions: [{ text: 'OPT_CAP', comments: [] }],
          who: { name: 'Béo', av: '🍔', col: '#ff99aa' },
        });
      },
      end() {},
    };
    TYPES.zzz_ovr2 = {
      init() {},
      tick(h, st, def, K) {
        st.n = (st.n || 0) + 1;
        if (st.n === 1) K.succeed(null, { captions: [], who: null, success: null, joke: 42 });
      },
      end() {},
    };
    const ch = {
      id: 95, title: 'F', quote: 'q', missions: [
        fakeMission('zzz_ovr', 'zzz_ovr', 'hangbo', { success: [{ sp: '', vi: 'DEF_SUC' }], joke: 'DEF_JOKE', captions: caps3 }),
        fakeMission('zzz_ovr2', 'zzz_ovr2', 'hangbo', { success: [{ sp: '', vi: 'DEF_SUC2' }], joke: 'DEF_JOKE2', captions: caps3 }),
      ],
    };
    CHAPTERS.push(ch);
    // (a) opts đầy đủ →everything ghi đè
    assert.strictEqual(api.debug.start('zzz_ovr'), true);
    api.update(0.05);
    assert.strictEqual(info().phase, 'post');
    assert.strictEqual(lastPost().captions.length, 1, 'captions ghi đè phải đi vào req Facebook');
    assert.strictEqual(lastPost().captions[0].text, 'OPT_CAP');
    assert.ok(lastPost().who && lastPost().who.name === 'Béo', 'who phải đi theo req Facebook');
    finishPost();   // onDone → finish() → openTalk (headless chạy thẳng after) → idle
    assert.strictEqual(info().phase, 'idle');
    const t = info().lastTalk || '';
    assert.ok(t.indexOf('OPT_SUC') >= 0 && t.indexOf('OPT_JOKE') >= 0, 'thoại thắng dùng success/joke ghi đè');
    assert.ok(t.indexOf('DEF_SUC') < 0 && t.indexOf('DEF_JOKE') < 0, 'không được dùng thoại mặc định của def');
    // (b) opts rỗng/sai kiểu → fallback về def
    assert.strictEqual(api.debug.start('zzz_ovr2'), true);
    api.update(0.05);
    assert.strictEqual(lastPost().captions.length, 3, 'captions rỗng → dùng captions của def');
    assert.strictEqual(lastPost().who, undefined, 'who null → không đặt khóa who vào req');
    finishPost();
    assert.strictEqual(info().phase, 'idle');
    const t2 = info().lastTalk || '';
    assert.ok(t2.indexOf('DEF_SUC2') >= 0 && t2.indexOf('DEF_JOKE2') >= 0, 'thoại mặc định của def phải chạy');
    delete TYPES.zzz_ovr; delete TYPES.zzz_ovr2;
    CHAPTERS.pop();
    api.debug.reset();
  });

  // ================= T13: wiring kết — đủ 10 chương + hết nhiệm vụ → storyEnding.run 1 lần =================
  test('T13 kết: 10 chương + nextMission()=null → run đúng 1 lần (save.ending); 5 chương → không bao giờ', () => {
    api.debug.reset();
    const runs = { n: 0, last: null };
    ctx.storyEnding = { run(a) { runs.n++; runs.last = a; } };
    const realIds = [];
    for (const c of CHAPTERS) for (const m of c.missions) realIds.push(m.id);
    assert.ok(realIds.length >= 5, 'cần nhiệm vụ thật để mô phỏng save');
    // mô phỏng "chưa đủ 10 chương": nếu đã đăng ký >=9 chương thật (sau khi merge base
    // đủ 10 chương/50 nhiệm vụ) thì tạm cắt về 8 — phía dưới sẽ đẩy lên chương 9 rỗng +
    // chương 10 có nhiệm vụ cuối giả. Các chương thật bị cắt được trả lại khi dọn, và done
    // chứa id nhiệm vụ của chương bị cắt là vô hại (reconcileDone giữ id lạ).
    const trimmed = CHAPTERS.length > 8 ? CHAPTERS.splice(8) : [];
    const baseLen = CHAPTERS.length;   // số chương thật giữ lại cho mô phỏng
    assert.ok(baseLen <= 8, 'mô phỏng T13 cần tối đa 8 chương thật (đã cắt phần thừa)');
    // nhiệm vụ cuối "giả" để thắng — không phụ thuộc init của nhiệm vụ thật
    TYPES.zzz_end = { init() {}, end() {} };
    const fakes = [];
    for (let i = baseLen + 1; i <= 9; i++) fakes.push({ id: i, title: 'Fake ' + i, quote: 'q', missions: [] });
    const ch10 = { id: 10, title: 'Fake 10', quote: 'q', missions: [fakeMission('zzz_end', 'zzz_end', 'hangbo')] };
    // (a) chưa đủ 10 chương: save xong hết nhiệm vụ thật → không chạy kết kể cả khi update
    api.debug.load({ introSeen: true, done: realIds.slice() });
    api.update(0.05);
    assert.strictEqual(runs.n, 0, baseLen + ' chương (<10) thì không bao giờ kích hoạt kết');
    assert.strictEqual(info().ending, false);
    // (b) đủ 10 chương (chương thật + chương rỗng + 1 có nhiệm vụ cuối), xong nhiệm vụ cuối → run 1 lần
    CHAPTERS.push(...fakes, ch10);
    assert.strictEqual(CHAPTERS.length, 10);
    assert.strictEqual(info().next, 'zzz_end', 'nhiệm vụ kế tiếp phải là nhiệm vụ cuối cùng');
    assert.strictEqual(api.debug.complete('zzz_end'), true);
    assert.strictEqual(info().phase, 'post');
    finishPost();   // headless: after() chạy ngay → maybeEnding
    assert.strictEqual(info().phase, 'idle');
    assert.strictEqual(runs.n, 1, 'đủ 10 chương + hết nhiệm vụ → storyEnding.run đúng 1 lần');
    assert.ok(runs.last && runs.last.ctx === ctx && typeof runs.last.persist === 'function', 'run nhận {ctx, save, persist}');
    assert.strictEqual(info().ending, true, 'save.ending phải được ghi (nhớ để không chạy lại)');
    // (c) không chạy lần 2 dù update tiếp (lưới an toàn sees save.ending)
    api.update(0.05);
    assert.strictEqual(runs.n, 1, 'save.ending đã ghi → không chạy lại');
    // (d) baseLen+1 chương (< 10): thắng nốt nhiệm vụ cuối → vẫn không chạy, không ghi cờ
    CHAPTERS.splice(baseLen);   // bỏ hết chương giả đã push → chỉ còn các chương thật
    CHAPTERS.push({ id: baseLen + 1, title: 'Fake ' + (baseLen + 1), quote: 'q', missions: [fakeMission('zzz_end2', 'zzz_end', 'hangbo')] });
    api.debug.load({ introSeen: true, done: realIds.slice() });
    assert.strictEqual(CHAPTERS.length, baseLen + 1);
    assert.strictEqual(info().next, 'zzz_end2');
    assert.strictEqual(api.debug.complete('zzz_end2'), true);
    finishPost();
    assert.strictEqual(runs.n, 1, (baseLen + 1) + ' chương < 10 → thắng hết cũng không được chạy kết');
    assert.strictEqual(info().ending, false, 'kết không chạy thì save.ending không được ghi');
    // dọn: bỏ chương giả rồi trả lại các chương thật đã cắt tạm
    CHAPTERS.splice(CHAPTERS.length - 1, 1);
    CHAPTERS.push(...trimmed);
    delete TYPES.zzz_end;
    delete ctx.storyEnding;
    api.debug.reset();
  });

  // ================= T7: save cũ — phần localStorage không test được headless =================
  console.log('SKIP  T7 đường đọc localStorage lúc create() (save cũ thật): cần DOM — chưa chạy (logic đã phủ qua debug.load)');
  console.log('SKIP  T4 panelTick/hud vẽ + intro nhà tù + hộp thoại/choice DOM: chưa chạy (cần trình duyệt)');
  console.log('SKIP  T13b ending THẬT (story_ending.js + đủ 10 chương): chưa chạy headless — cần trình duyệt; khung đã test với chương giả');

  // ---- tổng kết ----
  console.log('---');
  console.log('KẾT QUẢ: ' + passed + ' pass, ' + failed + ' fail');
  if (failed > 0) process.exitCode = 1;
} finally {
  rmSync(tmp, { recursive: true, force: true });
}