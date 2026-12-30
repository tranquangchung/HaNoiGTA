// tools/story_ch2_smoke.mjs — smoke test gameplay Chương 2 (mỗi nhiệm vụ một khối test).
// Chạy: node tools/story_ch2_smoke.mjs   (node v16, không cần DOM)
//
// Cùng cách với story_frame_smoke.mjs: copy nguồn ra temp dạng .mjs, THREE mock,
// ctx giả tất định (không roads/waterAt → toạ độ identity). Mỗi assert đều biết
// FAIL khi logic sai (ví dụ: tick tự cộng st.t lại → assert t chỉ chạy một lần fail).
// Chưa phủ: hud vẽ thật, thoại/choice DOM — cần trình duyệt.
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
  ['src/addons/tro_luanluu.js', 'tro_luanluu.mjs'],
  // every chapter module, so registering a new chapter needs no edit here
  ...readdirSync(path.join(ROOT, 'src/addons')).filter((f) => /^story_ch\d+\.js$/.test(f))
    .map((f) => ['src/addons/' + f, f.replace(/\.js$/, '.mjs')]),
  ['src/core/00_const.js', '00_const.mjs'],
  ['src/addons/tro_matphanh.js', 'tro_matphanh.mjs'],
];

const tmp = mkdtempSync(path.join(tmpdir(), 'story-ch2-smoke-'));
let failed = 0;
let passed = 0;

try {
  for (const [rel, out] of FILES) {
    const src = readFileSync(path.join(ROOT, rel), 'utf8');
    const fixed = src
      .replace(/from\s+'([^']+)'/g, (m, spec) => {
        const base = path.basename(spec).replace(/\.js$/, '.mjs');
        return "from './" + base + "'";
      })
      // import động ('./tro_luanluu.js', './goat_scene.js'...) cũng phải trỏ .mjs
      .replace(/import\(\s*'([^']+)'\s*\)/g, (m, spec) => {
        const base = path.basename(spec).replace(/\.js$/, '.mjs');
        return "import('./" + base + "')";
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

  // ---- THREE mock (giống story_frame_smoke.mjs) ----
  const threeCache = new Map();
  function mockNode(name) {
    const n = {
      isMock: name,
      position: {
        x: 0, y: 0, z: 0,
        set(x, y, z) { n.position.x = x; n.position.y = y; n.position.z = z; },
      },
      rotation: { x: 0, y: 0, z: 0 },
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

  function makeCtx() {
    const ctx = {
      THREE,
      scene: {
        adds: [], removes: [],
        add(o) { ctx.scene.adds.push(o); },
        remove(o) { ctx.scene.removes.push(o); },
      },
      city: {
        pois: {
          oqCenter: { x: 599, z: -339 },
          lake: { x: 0, z: 0, rx: 250, rz: 210 },
          start: { x: 506, z: -60 },
        },
        // solid boxes a mission adds while it runs (tables in ch2m8)
        colliders: { live: new Set(), added: 0, add(min, max) { const c = { min, max }; this.live.add(c); this.added++; return c; }, remove(c) { this.live.delete(c); } },
      },
      player: {
        state: { x: 506, z: -60, y: 0, heading: 0, onFoot: true, speed: 0, dead: false, vehicle: null, money: 0 },
        camera: { yaw: 0 },
      },
      state: { paused: false, lang: 'vi', started: true },
      hud: { toasts: [], toast(vi, en, col) { ctx.hud.toasts.push({ vi, en, col }); } },
      hoso: { recs: [], add(sec, vi, en) { ctx.hoso.recs.push({ sec, vi, en }); } },
      phay: { posts: [], post(req) { ctx.phay.posts.push(req); return true; } },
      traffic: { lightsAt() { return null; } },
    };
    return ctx;
  }

  const { create } = await import(pathToFileURL(path.join(tmp, 'story.mjs')).href);
  const ctx = makeCtx();
  const { CHAPTERS, SPOTS: DATA_SPOTS } = await import(pathToFileURL(path.join(tmp, 'story_data.mjs')).href);
  const { TYPES: T2 } = await import(pathToFileURL(path.join(tmp, 'story_ch2.mjs')).href);
  const mdef = (id) => CHAPTERS.reduce((acc, ch) => acc.concat(ch.missions), [])
    .find((m) => m.id === id);
  const def_askers = (id) => mdef(id).askers.length;
  const api = create(ctx);
  assert.ok(api, 'create(ctx) phải trả về api');
  api.start();

  const info = () => api.debug.info();
  const lastPost = () => ctx.phay.posts[ctx.phay.posts.length - 1];
  const finishPost = () => {
    const p = lastPost();
    assert.ok(p && typeof p.onDone === 'function', 'post phải có onDone');
    p.onDone();
  };
  const toastCount = (vi) => ctx.hud.toasts.filter((t) => t.vi === vi).length;
  // async để các test lái mini-game (luân lưu) được: promise của dynamic import
  // (LUx) chỉ chạy khi vòng lặp nhường microtask/macrotask — xem goatRun.
  async function test(name, fn) {
    try { await fn(); passed++; console.log('PASS  ' + name); }
    catch (e) { failed++; console.log('FAIL  ' + name + '\n      ' + (((e && e.stack) || e) + '').split('\n').slice(0, 5).join('\n      ')); }
  }
  // lên xe ở toạ độ cho trước (trước khi start để init đọc đúng tốc độ ban đầu)
  function rideTo(x, z) {
    ctx.player.state.x = x; ctx.player.state.z = z;
    ctx.player.state.onFoot = false;
    ctx.player.state.vehicle = { state: { speed: 0 } };
  }
  function onFootAt(x, z) {
    ctx.player.state.x = x; ctx.player.state.z = z;
    ctx.player.state.onFoot = true;
    ctx.player.state.vehicle = null;
    ctx.player.state.speed = 0;
  }

  // hàng Bồ trong ctx giả: oqCenter(599,-339) + (-70,+90) = (529,-249)
  const HANG_BO = { x: 529, z: -249 };
  // ch2m6 dest = hangbo + (dx,dz)=(150,-110) → (679,-359), không roads → identity
  const M6_DEST = { x: 679, z: -359 };

  // ================= m6 Hai tô phở (ch2_phobo) =================

  await test('m6 init: dest từ spot + params.dx/dz (không hard-code), beacon + 2 tô phở vào scene', () => {
    api.debug.reset();
    ctx.scene.adds.length = 0;
    rideTo(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m6'), true);
    assert.strictEqual(info().phase, 'active');
    assert.strictEqual(info().cur, 'ch2m6');
    assert.strictEqual(api.debug.state().broth, 100, 'st.broth = params.broth0');
    assert.strictEqual(ctx.scene.adds.length, 3, 'đúng 3 obj: beacon + 2 tô phở');
    const near = (x, z) => ctx.scene.adds.filter((o) =>
      o.position && Math.abs(o.position.x - x) < 0.01 && Math.abs(o.position.z - z) < 0.01).length;
    assert.strictEqual(near(M6_DEST.x, M6_DEST.z), 2, 'beacon + tô 1 tại dest');
    assert.strictEqual(near(M6_DEST.x + 2.2, M6_DEST.z + 1.1), 1, 'tô 2 lệch (2.2, 1.1) như thiết kế');
  });

  await test('m6 chạy mượt: nước dùng không tụt, st.t chỉ khung cộng, đến nơi trên xe → thắng + tip 100000', () => {
    api.debug.reset();
    ctx.player.state.money = 0;
    rideTo(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m6'), true);
    const dx = M6_DEST.x - HANG_BO.x, dz = M6_DEST.z - HANG_BO.z;
    const len = Math.hypot(dx, dz);
    let v = 0, ticks = 0;
    while (info().phase === 'active' && ticks < 4000) {
      v = Math.min(8, v + 0.1); // ga mượt: inst = 0.1/0.05 = 2 < accThresh 4.5
      ctx.player.state.vehicle.state.speed = v;
      const gap = Math.hypot(M6_DEST.x - ctx.player.state.x, M6_DEST.z - ctx.player.state.z);
      const step = Math.min(v * 0.05, gap);
      ctx.player.state.x += (dx / len) * step;
      ctx.player.state.z += (dz / len) * step;
      api.update(0.05);
      ticks++;
    }
    assert.ok(ticks < 4000, 'phải tới nơi trong 4000 tick');
    assert.strictEqual(info().phase, 'post', 'đến nơi trên xe → succeed');
    assert.strictEqual(ctx.player.state.money, 150000, 'nước dùng còn 100% → tip = params.pay + tiền công 50000');
    assert.strictEqual(lastPost().id, 'ch2m6');
    finishPost();
    assert.ok(info().done.indexOf('ch2m6') >= 0, 'thắng → vào done');
    assert.strictEqual(info().phase, 'idle');
  });

  await test('m6 xóc mạnh: nước dùng cạn → 0 → fail, không vào done, game không kẹt', () => {
    api.debug.reset();
    rideTo(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m6'), true);
    let hi = false, ticks = 0;
    while (info().phase === 'active' && ticks < 3000) {
      hi = !hi; // giật 0 ↔ 12 m/s mỗi tick → inst ±240 (clamp 25) → vượt ngưỡng liên tục
      ctx.player.state.vehicle.state.speed = hi ? 12 : 0;
      api.update(0.05);
      ticks++;
    }
    assert.ok(ticks < 3000, 'xóc mạnh phải làm cạn nước dùng trong 3000 tick');
    assert.strictEqual(info().cur, null);
    assert.ok(info().done.indexOf('ch2m6') < 0, 'fail → KHÔNG vào done');
    assert.strictEqual(info().phase, 'idle', 'headless: openTalk(fail, after) → idle ngay');
    assert.ok(toastCount('Xóc quá, hai bát phở cạn sạch nước dùng.') > 0, 'phải có toast báo cạn nước dùng');
    // game không kẹt
    assert.strictEqual(api.debug.start('ch1m1'), true);
    api.debug.reset();
  });

  await test('m6 đến nơi khi ĐANG ĐI BỘ: không thắng, có toast nhắc; lên xe rồi → thắng', () => {
    api.debug.reset();
    ctx.player.state.money = 0;
    onFootAt(M6_DEST.x, M6_DEST.z);
    assert.strictEqual(api.debug.start('ch2m6'), true);
    ctx.hud.toasts.length = 0;
    // code56 VIEC#1: luật mới (story.js curUpd) — đồng hồ chờ tới lần lên xe ĐẦU
    // TIÊN. Cho nhân vật lên xe một nhịp ở chỗ xa dest rồi xuống đi bộ tại dest,
    // tick chương mới chạy mà không thắng luôn lúc đang trên xe.
    for (let i = 0; i < 20; i++) api.update(0.05); // đi bộ: đồng hồ dừng chờ
    assert.strictEqual(api.debug.state().t, 0, 'chưa lên xe → đồng hồ chờ, st.t = 0');
    rideTo(M6_DEST.x + 30, M6_DEST.z); // lên xe một nhịp, xa dest
    api.update(0.05);
    onFootAt(M6_DEST.x, M6_DEST.z);    // xuống xe, đi bộ tại dest
    for (let i = 0; i < 200 && info().phase === 'active'; i++) api.update(0.05);
    assert.strictEqual(info().phase, 'active', 'đi bộ gần dest → KHÔNG được thắng');
    const stt = api.debug.state();
    assert.ok(Math.abs(stt.t - 10.05) < 0.02, 'st.t = (1 nhịp trên xe + 200 nhịp đi bộ)×0.05 = 10.05 — khung cộng đúng MỘT lần (chương không cộng lại), thực tế ' + stt.t);
    assert.ok(toastCount('Đến nơi rồi — nhưng đang đi bộ. Lên xe đã, kẻo phở nguội.') > 0,
      'phải có toast nhắc khi đến nơi lúc đi bộ');
    assert.strictEqual(stt.broth, 100, 'đi bộ → nước dùng không tụt');
    // lên xe → thắng ngay tại chỗ
    ctx.player.state.onFoot = false;
    ctx.player.state.vehicle = { state: { speed: 0 } };
    for (let i = 0; i < 10 && info().phase === 'active'; i++) api.update(0.05);
    assert.strictEqual(info().phase, 'post', 'lên xe tại dest → succeed');
    assert.strictEqual(ctx.player.state.money, 150000);
    finishPost();
    assert.strictEqual(info().phase, 'idle');
  });

  // ================= m7 Giữ chỗ ghế nhựa (ch2_ghenhe) =================

  await test('m7 init: 4 ghế nhựa + beacon vào scene, st.chairs=4; phím số khi chưa hỏi → không dùng', () => {
    api.debug.reset();
    ctx.scene.adds.length = 0;
    onFootAt(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m7'), true);
    const st7 = api.debug.state();
    assert.strictEqual(st7.chairs, 4, 'st.chairs = params.chairs0');
    assert.strictEqual(st7.turn, 0);
    assert.strictEqual(st7.asking, false, 'chưa update lần nào → chưa hỏi');
    assert.strictEqual(api.key({ code: 'Digit1', repeat: false }), false, 'không hỏi → phím không bị nuốt');
    assert.ok(ctx.scene.adds.length >= 5, '4 ghế + 1 beacon (thực tế ' + ctx.scene.adds.length + ' obj)');
  });

  await test('m7 5 lượt trả lời khéo (bấm theo okIdx) → thắng, không trả (ch2m7 ngoài whitelist code45), done có ch2m7', () => {
    api.debug.reset();
    ctx.player.state.money = 0;
    onFootAt(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m7'), true);
    let lastChairs = 4, guard = 0;
    while (info().phase === 'active' && guard < 300) {
      api.update(0.05);
      const s = api.debug.state();
      if (s && s.asking) {
        assert.ok(s.turn < def_askers('ch2m7'), 'nhiều nhất ' + def_askers('ch2m7') + ' lượt');
        lastChairs = s.chairs;
        assert.ok(s.okIdx >= 0, 'mỗi lượt phải có đúng 1 phương án khéo');
        api.key({ code: 'Digit' + (s.okIdx + 1), repeat: false });
      }
      guard++;
    }
    assert.strictEqual(info().phase, 'post', '5 lượt vẹn toàn → succeed');
    assert.strictEqual(lastChairs, 4, 'khéo → ghế không mất');
    assert.strictEqual(ctx.player.state.money, 0, 'ch2m7 không nằm trong 16 nhiệm vụ được trả (code45) → tiền công 0');
    finishPost();
    assert.ok(info().done.indexOf('ch2m7') >= 0, 'thắng → vào done');
    assert.strictEqual(info().phase, 'idle');
  });

  await test('m7 trả lời tệ liên tục (bấm theo badIdx) → mất ghế (rời scene); hết ghế → fail, không vào done', () => {
    api.debug.reset();
    onFootAt(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m7'), true);
    ctx.scene.removes.length = 0;
    let lastChairs = 4, guard = 0;
    while (info().phase === 'active' && guard < 300) {
      api.update(0.05);
      const s = api.debug.state();
      if (s && s.asking) {
        lastChairs = s.chairs;
        assert.ok(s.badIdx >= 0, 'mỗi lượt phải có phương án không-khéo');
        api.key({ code: 'Digit' + (s.badIdx + 1), repeat: false });
      }
      guard++;
    }
    assert.ok(guard < 300, 'phải dừng trong 300 tick');
    assert.strictEqual(info().cur, null);
    assert.ok(info().done.indexOf('ch2m7') < 0, 'fail → KHÔNG vào done');
    assert.strictEqual(info().phase, 'idle', 'headless: fail → idle ngay');
    assert.ok(lastChairs <= 1, 'ghế phải tụt dần (lượt cuối còn ' + lastChairs + ')');
    assert.ok(ctx.scene.removes.length >= 4, 'các ghế bị dropProp khỏi scene (' + ctx.scene.removes.length + ')');
    assert.ok(toastCount('Trả lời chưa khéo, mất 1 ghế! Còn 3 ghế.') > 0, 'phải toast báo mất ghế');
    api.debug.reset();
  });

  await test('m7 để cụ ngồi lượt đầu (seatsIdx) → lượt sau sai mất 2 ghế, hết ghế ở lượt 3', () => {
    api.debug.reset();
    onFootAt(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m7'), true);
    ctx.scene.removes.length = 0;
    let guard = 0;
    while (info().phase === 'active' && guard < 300) {
      api.update(0.05);
      const s = api.debug.state();
      if (s && s.asking) {
        assert.ok(s.seatsIdx >= 0 || s.turn > 0, 'lượt đầu phải có phương án "cụ cứ ngồi"');
        // lượt 0: cho cụ ngồi; lượt sau: trả lời tệ → mỗi lượt mất 2 ghế
        api.key({ code: 'Digit' + ((s.turn === 0 ? s.seatsIdx : s.badIdx) + 1), repeat: false });
      }
      guard++;
    }
    assert.ok(guard < 300, 'phải dừng trong 300 tick');
    assert.strictEqual(info().phase, 'idle', 'headless: fail → idle ngay');
    assert.ok(info().done.indexOf('ch2m7') < 0, 'fail → KHÔNG vào done');
    // 4 ghế: lượt 0 −1 (cụ ngồi), lượt 1 −2, lượt 2 −2 → hết ghế ngay lượt hỏi 3
    assert.ok(ctx.scene.removes.length >= 4, 'mất đủ 4 ghế (1+2+1, thực tế ' + ctx.scene.removes.length + ')');
    assert.ok(toastCount('Cụ vừa ngồi xuống đã rút điện thoại gọi cả hội dưỡng sinh. Mấy ghế còn lại nguy rồi!') > 0,
      'phải toast cảnh báo cụ gọi bạn già');
    assert.ok(toastCount('Trả lời chưa khéo, mất 2 ghế! Còn 1 ghế.') > 0, 'lượt sau sai phải mất 2 ghế');
    api.debug.reset();
  });

  await test('m7 từ chối thẳng lượt đầu (không cho cụ ngồi) → không bị phạt 2 ghế về sau', () => {
    api.debug.reset();
    ctx.hud.toasts.length = 0; // toast của test trước còn sót — xoá để đếm đúng
    onFootAt(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m7'), true);
    let guard = 0;
    while (info().phase === 'active' && guard < 300) {
      api.update(0.05);
      const s = api.debug.state();
      if (s && s.asking) {
        if (s.turn === 0) {
          assert.ok(s.seatsIdx >= 0, 'lượt đầu phải có phương án "cụ cứ ngồi"');
          const rude = [0, 1, 2].find((i) => i !== s.okIdx && i !== s.seatsIdx);
          assert.ok(rude >= 0, 'phải còn 1 phương án tệ nhưng không cho cụ ngồi');
          api.key({ code: 'Digit' + (rude + 1), repeat: false });
        } else if (s.turn === 1) {
          api.key({ code: 'Digit' + (s.badIdx + 1), repeat: false });
          // 2 lượt đầu: mất 1+1 ghế; không được xuất hiện toast "mất 2 ghế"
          assert.ok(toastCount('Trả lời chưa khéo, mất 1 ghế! Còn 3 ghế.') > 0);
          assert.ok(toastCount('Trả lời chưa khéo, mất 1 ghế! Còn 2 ghế.') > 0);
          assert.strictEqual(toastCount('Trả lời chưa khéo, mất 2 ghế! Còn 1 ghế.'), 0,
            'không cho cụ ngồi → không được phạt 2 ghế');
          api.debug.reset();
          return;
        }
      }
      guard++;
    }
    assert.fail('không tới được lượt hỏi thứ 2');
  });

  // stub Math.random bằng LCG có seed → hoán vị tất định, test không flaky
  function withSeed(seed, fn) {
    const orig = Math.random;
    let s = (seed >>> 0) || 1;
    Math.random = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    try { return fn(); } finally { Math.random = orig; }
  }

  await test('m7/m9 đảo thứ tự lựa chọn: câu đúng xuất hiện ở cả 3 vị trí; luôn bấm 1 không chắc thắng', () => {
    // chạy m9 nhiều lượt với seed cố định, thu okIdx → phải thấy đủ 0,1,2
    const seen = new Set();
    withSeed(20261222, () => {
      for (let run = 0; run < 4; run++) {
        api.debug.reset();
        onFootAt(HANG_BO.x, HANG_BO.z);
        assert.strictEqual(api.debug.start('ch2m9'), true);
        let guard = 0;
        while (info().phase === 'active' && guard < 300) {
          api.update(0.05);
          const s = api.debug.state();
          if (s && s.asking) {
            assert.ok(s.okIdx >= 0 && s.okIdx <= 2);
            seen.add(s.okIdx);
            api.key({ code: 'Digit1', repeat: false });
          }
          guard++;
        }
      }
    });
    assert.deepStrictEqual([...seen].sort(), [0, 1, 2],
      'câu đúng phải nằm ở cả 3 vị trí (' + [...seen].sort().join(',') + ')');
    // luôn bấm Digit1 ở m7: phải tồn tại seed mà có lượt okIdx ≠ 0, và lượt đó
    // không thắng vẹn toàn (mất ghế) — tức "cứ bấm 1" không còn là công thức thắng
    let caught = false;
    for (let seed = 1; seed <= 40 && !caught; seed++) {
      const r = withSeed(seed, () => {
        api.debug.reset();
        onFootAt(HANG_BO.x, HANG_BO.z);
        assert.strictEqual(api.debug.start('ch2m7'), true);
        let okMiss = false, minChairs = 4, guard = 0;
        while (info().phase === 'active' && guard < 300) {
          api.update(0.05);
          const s = api.debug.state();
          if (s && s.asking) {
            if (s.okIdx !== 0) okMiss = true;
            minChairs = Math.min(minChairs, s.chairs);
            api.key({ code: 'Digit1', repeat: false });
          }
          guard++;
        }
        return { okMiss, minChairs };
      });
      if (r.okMiss) {
        caught = true;
        assert.ok(r.minChairs < 4,
          'seed ' + seed + ': có lượt okIdx≠0 mà bấm Digit1 → phải mất ghế (min ' + r.minChairs + ')');
      }
    }
    assert.ok(caught, '40 seed phải có ít nhất 1 seed mà Digit1 sai ở 1 lượt');
    api.debug.reset();
  });

  // ================= m8 Trật tự đô thị! (ch2_tratttu) =================

  const M8_ROWS = mdef('ch2m8').params.offs.map((o) => ({ x: HANG_BO.x + o[0], z: HANG_BO.z + o[1] }));

  await test('m8 init: 3 hàng bàn ghế (15 prop) + khách ngồi + beacon, timeLeft=90, hold=0', () => {
    api.debug.reset();
    ctx.scene.adds.length = 0;
    onFootAt(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m8'), true);
    const st8 = api.debug.state();
    assert.strictEqual(st8.timeLeft, 90);
    assert.strictEqual(st8.row, 0);
    assert.strictEqual(st8.hold, 0);
    // mỗi hàng: 1 Group bàn + 4 ghế = 5 prop; 3 hàng + khách seated + 1 beacon = 17
    assert.strictEqual(ctx.scene.adds.length, 17, 'đúng 17 obj (' + ctx.scene.adds.length + ')');
  });

  await test('m8 dừng yên ở mỗi hàng đủ holdNeed → dọn cả 3 hàng → thắng, không trả (ch2m8 ngoài whitelist code45), done có ch2m8', () => {
    api.debug.reset();
    ctx.player.state.money = 0;
    ctx.scene.removes.length = 0;
    assert.strictEqual(api.debug.start('ch2m8'), true);
    let guard = 0;
    while (info().phase === 'active' && guard < 400) {
      const s = api.debug.state();
      if (!s) break;
      onFootAt(M8_ROWS[s.row].x, M8_ROWS[s.row].z); // dừng yên tại hàng hiện tại
      api.update(0.05);
      guard++;
    }
    assert.ok(guard < 400, 'phải dọn xong 3 hàng trong 400 tick');
    assert.strictEqual(info().phase, 'post', 'cả 3 hàng → succeed');
    assert.strictEqual(ctx.player.state.money, 0, 'ch2m8 không nằm trong 16 nhiệm vụ được trả (code45) → tiền công 0');
    assert.ok(ctx.scene.removes.length >= 15, '15 prop bàn ghế bị dropProp (' + ctx.scene.removes.length + ')');
    finishPost();
    assert.ok(info().done.indexOf('ch2m8') >= 0);
    assert.strictEqual(info().phase, 'idle');
  });

  await test('m8 chạy nhanh qua hàng (speed > speedCap) → hold tụt về 0, không hàng nào xong', () => {
    api.debug.reset();
    assert.strictEqual(api.debug.start('ch2m8'), true);
    onFootAt(M8_ROWS[0].x, M8_ROWS[0].z);
    for (let i = 0; i < 30; i++) api.update(0.05); // đứng yên → hold = 1.5
    assert.ok(Math.abs(api.debug.state().hold - 1.5) < 0.02, 'hold đã tích lũy 1.5s');
    // bật xe, lao qua với tốc độ 6 m/s > speedCap 2.5 → hold phải tụt về 0
    rideTo(M8_ROWS[0].x, M8_ROWS[0].z);
    ctx.player.state.vehicle.state.speed = 6;
    for (let i = 0; i < 40; i++) api.update(0.05);
    const s = api.debug.state();
    assert.strictEqual(s.hold, 0, 'hold tụt về 0 khi thông tốc độ');
    assert.strictEqual(s.row, 0, 'không hàng nào được dọn');
    assert.ok(s.timeLeft < 87, 'đồng hồ vẫn chạy (' + s.timeLeft + ')');
    api.debug.reset();
  });

  await test('m8 hết giờ (không dọn) → fail, không vào done, game không kẹt', () => {
    api.debug.reset();
    onFootAt(506, -60); // đứng xa mọi hàng
    assert.strictEqual(api.debug.start('ch2m8'), true);
    let guard = 0;
    while (info().phase === 'active' && guard < 1900) { api.update(0.05); guard++; }
    assert.ok(guard < 1900, '90s = 1800 tick, phải hết giờ trong 1900');
    assert.strictEqual(info().cur, null);
    assert.strictEqual(info().phase, 'idle');
    assert.ok(info().done.indexOf('ch2m8') < 0, 'fail → KHÔNG vào done');
    assert.ok(toastCount('Hết giờ! Bàn ghế vẫn còn nằm giữa đường.') > 0, 'phải có toast hết giờ');
    assert.strictEqual(api.debug.start('ch1m1'), true);
    api.debug.reset();
  });

  // ================= m9 GOAT là ai? (ch2_goat) =================

  // trả lời theo pick(s) rồi dừng khi nhiệm vụ kết thúc; trả về lượt cuối và
  // tension đọc được ở lần hỏi cuối (tension tại thời điểm hỏi, chưa += rise).
  // pick nhận state hiện tại (có okIdx/badIdx/worstIdx của hoán vị đã đảo).
  // Qua hết 5 lượt thì mini-game luân lưu (tro_luanluu.js) mở ra và cũng chạy
  // ở đây — driver bấm phím THẬT qua api.key:
  //  · chờ bà Tư nghiêng người (L.time ≥ L.leanAt), đọc hướng nghiêng qua L.lean;
  //  · giữ ←/→ (mỗi lần bấm = 1 nudges 0.12) đá NGƯỢC hướng nghiêng tới |aim| ≥ 0.8;
  //  · quả mèo (quả 4–5) chưa qua hết thì KHÔNG đá (chờ L.cat.done);
  //  · đá thường: bấm Space 1 lần — headless không có keyup nên cơ chế tự thả
  //    KEEP_T nhả ở powT 0.3 → lực 0.6 = khoảng giữa → vào bóng;
  //  · opts.loseFirst: set đầu đá YẾU (giữ Space tới powT 0.72 rồi thả →
  //    lực ≈ 0.04 → bà Tư chặn hết) để test đường thua-đá-lại.
  async function goatRun(pick, opts) {
    opts = opts || {};
    let guard = 0, lastT = null, lastTurn = -1, llSets = 0, llGoals = 0;
    while (info().phase === 'active' && guard < 4000) {
      api.update(0.05);
      // nhường event loop để promise nạp tro_luanluu.js (LUx) và các .then
      // trong story_ch2 chạy được — vòng lặp sync thuần sẽ bỏ đói microtask.
      await new Promise((r) => setImmediate(r));
      const s = api.debug.state();
      if (s && s.asking) {
        lastT = s.tension;
        lastTurn = s.turn;
        api.key({ code: pick(s), repeat: false });
      } else if (s && s.llOn && s.ll) {
        const L = s.ll;
        llSets = Math.max(llSets, L.set);
        llGoals = Math.max(llGoals, L.goals);
        const weak = opts.loseFirst && L.set === 1;
        if (L.phase === 'aim' && !L.done && !(L.cat && !L.cat.done) && L.time >= L.leanAt + 0.05) {
          const tgt = -Math.sign(L.lean || 1);            // đá ngược hướng bà nghiêng
          if (Math.abs(L.aim) < 0.8 || Math.sign(L.aim) !== tgt) {
            api.key({ code: tgt < 0 ? 'ArrowLeft' : 'ArrowRight', repeat: false });
          } else {
            api.key({ code: 'Space', repeat: false });    // nạp lực
          }
        } else if (L.phase === 'power' && L.powT < (weak ? 0.72 : 0.4)) {
          // story.js lọc e.repeat trước TYPES.key nên không "giữ" được phím —
          // tap Space mới liên tục: mỗi tap đẩy lastSpaceT = time nên auto-release
          // (KEEP_T 0.3s) chưa kịp firing; charge() chỉ hoạt động khi phase 'aim'
          // nên tap trong lúc power chỉ prolong, không làm powT reset. Ngừng tap
          // khi powT đủ → thả sau ~0.35s sim (7 tick × 0.05):
          //  · thường (ngừng ở 0.40): powT ≈ 0.75 → u = 1.5 → power 0.5 = giữa;
          //  · yếu (ngừng ở 0.72): powT ≈ 1.07 → u ≈ 0.14 → power < 1/3 →
          //    bà Tư cản bằng chân (test đường thua → đá lại).
          // Browser dt ≈ 0.016 + keyup thật nên không cần tap; đây là chuyện
          // riêng của vòng sim dt = 0.05 trong smoke.
          api.key({ code: 'Space', repeat: false });
        }
      }
      guard++;
    }
    return { lastT, lastTurn, llSets, llGoals, guard };
  }
  const pickOk = (s) => {
    assert.ok(s.okIdx >= 0, 'mỗi lượt phải có phương án hòa giải');
    return 'Digit' + (s.okIdx + 1);
  };
  const pickWorst = (s) => {
    assert.ok(s.worstIdx >= 0, 'mỗi lượt phải có phương án tệ nhất');
    return 'Digit' + (s.worstIdx + 1);
  };

  await test('m9 init: tension=35, turn=0; chỉ beacon vào scene (2 fan do goat_scene.js dựng); phím số khi chưa hỏi → không dùng', () => {
    api.debug.reset();
    ctx.scene.adds.length = 0;
    onFootAt(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m9'), true);
    const st9 = api.debug.state();
    assert.strictEqual(st9.tension, 35, 'tension = params.tension0');
    assert.strictEqual(st9.turn, 0);
    assert.strictEqual(st9.asking, false);
    assert.strictEqual(api.key({ code: 'Digit1', repeat: false }), false);
    // vòng 3: bàn + 2 fan + bà Tư + thằng bé thuộc goat_scene.js (dynamic
    // import — headless không có file nên không mount); init chỉ thêm beacon
    assert.strictEqual(ctx.scene.adds.length, 1, '1 beacon (fan thuộc goat_scene.js)');
  });

  await test('m9 5 lượt hòa giải (bấm theo okIdx) → thắng, không reward, done có ch2m9', async () => {
    api.debug.reset();
    ctx.player.state.money = 0;
    onFootAt(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m9'), true);
    const r = await goatRun(pickOk);
    assert.strictEqual(info().phase, 'post', '5 lượt → succeed');
    assert.strictEqual(r.lastTurn, 4, 'lượt hỏi cuối là turn index 4');
    assert.strictEqual(r.lastT, 7, 'tension tại lượt 5 = 7 (28→21→14→7)');
    assert.ok(r.guard < 3000, 'luân lưu phải xong trong ~150s sim, không kẹt');
    assert.strictEqual(r.llSets, 1, 'thắng ngay set 1 → không phải đá lại');
    assert.strictEqual(r.llGoals, 3, 'three in ends the shoot-out');
    assert.strictEqual(ctx.player.state.money, 0, 'ch2m9 không nằm trong 16 nhiệm vụ được trả (code45) → tiền công 0');
    finishPost();
    assert.ok(info().done.indexOf('ch2m9') >= 0);
    assert.strictEqual(info().phase, 'idle');
  });

  await test('m9 luân lưu: set 1 đá yếu → thua, TỰ ĐỘNG đá lại (không cãi lại); set 2 đá khéo → thắng', async () => {
    api.debug.reset();
    ctx.player.state.money = 0;
    onFootAt(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m9'), true);
    const r = await goatRun(pickOk, { loseFirst: true });
    assert.strictEqual(info().phase, 'post', 'thắng set 2 → succeed');
    assert.ok(r.llSets >= 2, 'phải qua ≥2 set (thua set 1 rồi đá lại ngay)');
    assert.ok(r.llGoals >= 3, 'set 2 phải vào ≥3 quả');
    // câu mắng của bà Tư giờ là hội thoại (K.talk), ll_lose.py kiểm trên game thật
    finishPost();
    assert.ok(info().done.indexOf('ch2m9') >= 0);
    assert.strictEqual(info().phase, 'idle');
  });

  await test('m9 trả lời tệ liên tục → tension vượt max ở lượt 3 → fail, không vào done', async () => {
    api.debug.reset();
    onFootAt(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m9'), true);
    const r = await goatRun(pickWorst);
    assert.strictEqual(r.lastTurn, 2, 'phải fail ngay ở lượt hỏi thứ 3 (index 2)');
    assert.strictEqual(r.lastT, 91, 'tension lượt 3 = 91 (63→91), rồi +rise 8 +add 20 = 119 ≥ 100');
    assert.strictEqual(info().cur, null);
    assert.strictEqual(info().phase, 'idle');
    assert.ok(info().done.indexOf('ch2m9') < 0, 'fail → KHÔNG vào done');
    assert.ok(toastCount('Trả lời thế làm hai bên căng thêm 20%!') >= 1, 'phải toast báo căng thẳng tăng');
    api.debug.reset();
  });

  await test('m9 xen kẽ tệ-khéo vẫn sống sót (2 tệ + 3 khéo) → thắng', async () => {
    api.debug.reset();
    onFootAt(HANG_BO.x, HANG_BO.z);
    assert.strictEqual(api.debug.start('ch2m9'), true);
    // tệ, khéo, tệ, khéo, khéo: 63 → 56 → 84 → 77 → 70 < 100
    const r = await goatRun((s) => (s.turn < 3 ? (s.turn % 2 === 0 ? pickWorst(s) : pickOk(s)) : pickOk(s)));
    assert.strictEqual(info().phase, 'post', '70% < max → còn sống sau lượt 5');
    assert.strictEqual(r.lastTurn, 4);
    finishPost();
    assert.ok(info().done.indexOf('ch2m9') >= 0);
    assert.strictEqual(info().phase, 'idle');
  });

  // ================= m10 Họp lớp! (ch2_hoplop) =================

  // toạ độ quán lấy từ đúng registry SPOTS (lakeShop) trên hồ của fake ctx —
  // không hard-code; điểm họp HOME = resolveSpot('holuom') built-in (góc 2.35 × 1.16)
  const LAKE = ctx.city.pois.lake;
  const SHOP_PTS = mdef('ch2m10').params.shops.map((s) => DATA_SPOTS[s.spot](ctx.city, null));
  const HOME = {
    x: LAKE.x + Math.cos(2.35) * LAKE.rx * 1.16,
    z: LAKE.z + Math.sin(2.35) * LAKE.rz * 1.16,
  };

  await test('m10 init: 10 bạn + 2 túi đồ + beacon vào scene; timeLeft=300, stage=shops', () => {
    api.debug.reset();
    ctx.scene.adds.length = 0;
    onFootAt(HOME.x, HOME.z);
    assert.strictEqual(api.debug.start('ch2m10'), true);
    const st10 = api.debug.state();
    assert.strictEqual(st10.timeLeft, 300, 'params.time = 300');
    assert.strictEqual(st10.stage, 'shops');
    assert.strictEqual(st10.shop, 0);
    assert.strictEqual(st10.picked, 0);
    assert.strictEqual(st10.hold, 0);
    assert.strictEqual(ctx.scene.adds.length, 13, '10 NPC + 2 túi đồ ăn + 1 beacon');
  });

  await test('m10 đón đủ 10 bạn ở 4 quán rồi về điểm họp → thắng, không reward', () => {
    api.debug.reset();
    ctx.player.state.money = 0;
    onFootAt(HOME.x, HOME.z);
    assert.strictEqual(api.debug.start('ch2m10'), true);
    let lastMeet = null, guard = 0;
    while (info().phase === 'active' && guard < 600) {
      const s = api.debug.state();
      // code133: sau quán đầu có màn cãi nhau — chọn câu dàn hoà (ok) bằng Digit
      if (s && s.asking) api.key({ code: 'Digit' + (s.okIdx + 1), repeat: false });
      // phải ở trên xe mới đón được bạn / họp mặt (SUA mục 4)
      else if (s && s.stage === 'shops') rideTo(SHOP_PTS[s.shop].x, SHOP_PTS[s.shop].z);
      else if (s && s.stage === 'meet') {
        if (!lastMeet) lastMeet = s;
        rideTo(HOME.x, HOME.z);
      }
      api.update(0.05);
      guard++;
    }
    assert.ok(guard < 600, '2 quán × 1.2s + cãi nhau + về điểm họp ≪ 300s');
    assert.ok(lastMeet, 'phải đi qua stage meet với picked = 10');
    assert.strictEqual(lastMeet.picked, 10, '5+5 = 10 bạn');
    assert.strictEqual(info().phase, 'post', 'đến điểm họp → succeed');
    assert.strictEqual(ctx.player.state.money, 0, 'ch2m10 không nằm trong 16 nhiệm vụ được trả (code45) → tiền công 0');
    finishPost();
    assert.ok(info().done.indexOf('ch2m10') >= 0, 'thắng → vào done');
    assert.strictEqual(info().phase, 'idle');
  });

  await test('m10 dừng quán chưa đủ hold rồi phóng đi → hold tụt, không đón ai', () => {
    api.debug.reset();
    rideTo(SHOP_PTS[0].x, SHOP_PTS[0].z);
    assert.strictEqual(api.debug.start('ch2m10'), true);
    for (let i = 0; i < 20; i++) api.update(0.05); // hold = 1.0 < pickupHold 1.2
    rideTo(SHOP_PTS[0].x, SHOP_PTS[0].z);
    ctx.player.state.vehicle.state.speed = 6; // > pickupSpeed 2.5 → hold tụt 1.5×
    for (let i = 0; i < 40; i++) api.update(0.05);
    const s = api.debug.state();
    assert.strictEqual(s.hold, 0, 'hold phải về 0 khi thông tốc');
    assert.strictEqual(s.shop, 0, 'chưa đón quán nào');
    assert.strictEqual(s.picked, 0);
    api.debug.reset();
  });

  await test('m10 đến quán mà đi bộ → nhắc lên xe, không tích hold, không đón; lên xe là đón được', () => {
    api.debug.reset();
    ctx.hud.toasts.length = 0;
    onFootAt(SHOP_PTS[0].x, SHOP_PTS[0].z);
    assert.strictEqual(api.debug.start('ch2m10'), true);
    // code56 VIEC#1: đồng hồ chờ lần lên xe ĐẦU TIÊN — lên xe một nhịp tại điểm
    // họp (xa quán, hold không tích) rồi xuống, tick chương mới chạy khi đi bộ.
    api.update(0.05);
    rideTo(HOME.x, HOME.z);
    api.update(0.05);
    onFootAt(SHOP_PTS[0].x, SHOP_PTS[0].z);
    for (let i = 0; i < 60; i++) api.update(0.05); // 3s đứng im tại quán, đi bộ
    let s = api.debug.state();
    assert.strictEqual(s.hold, 0, 'đi bộ không tích hold');
    assert.strictEqual(s.picked, 0, 'đi bộ không đón được bạn nào');
    assert.ok(toastCount('Đến quán rồi — nhưng đang đi bộ. Lên xe đã, bạn học đang chờ kìa!') >= 1,
      'phải toast nhắc lên xe');
    rideTo(SHOP_PTS[0].x, SHOP_PTS[0].z);
    for (let i = 0; i < 40; i++) api.update(0.05); // 2s ≥ pickupHold 1.2
    s = api.debug.state();
    assert.strictEqual(s.picked, 5, 'lên xe rồi → đón quán đầu (5 bạn)');
    assert.strictEqual(s.shop, 1);
    api.debug.reset();
  });

  await test('m10 về điểm họp mà đi bộ → không thắng, có toast nhắc; lên xe là thắng', () => {
    api.debug.reset();
    ctx.hud.toasts.length = 0;
    rideTo(HOME.x, HOME.z);
    assert.strictEqual(api.debug.start('ch2m10'), true);
    let guard = 0;
    while (info().phase === 'active' && guard < 600) {
      const s = api.debug.state();
      if (s && s.asking) api.key({ code: 'Digit' + (s.okIdx + 1), repeat: false });
      else if (s && s.stage === 'meet') break;
      else rideTo(SHOP_PTS[s.shop].x, SHOP_PTS[s.shop].z);
      api.update(0.05);
      guard++;
    }
    assert.strictEqual(api.debug.state().stage, 'meet', 'xong 2 quán trên xe → stage meet');
    onFootAt(HOME.x, HOME.z); // xuống xe đi bộ tới điểm họp
    for (let i = 0; i < 60 && info().phase === 'active'; i++) api.update(0.05);
    assert.strictEqual(info().phase, 'active', 'đi bộ tới điểm họp KHÔNG thắng');
    assert.ok(toastCount('Tới điểm họp rồi — nhưng đang đi bộ. Lên xe đã, lớp đang chờ!') >= 1,
      'phải toast nhắc lên xe');
    rideTo(HOME.x, HOME.z); // lên xe lại
    guard = 0;
    while (info().phase === 'active' && guard < 100) { api.update(0.05); guard++; }
    assert.strictEqual(info().phase, 'post', 'còn ngồi xe tới điểm họp → thắng');
    finishPost();
    api.debug.reset();
  });

  await test('m10 hết giờ (đứng im ở điểm họp khi chưa đón ai) → fail, không vào done', () => {
    api.debug.reset();
    rideTo(HOME.x, HOME.z);                 // the clock waits for the first ride, then runs for good
    assert.strictEqual(api.debug.start('ch2m10'), true);
    api.update(0.5); onFootAt(HOME.x, HOME.z);
    let guard = 0;
    while (info().phase === 'active' && guard < 700) { api.update(0.5); guard++; } // 0.5×600 = 300s
    assert.ok(guard < 700, 'phải hết giờ trong ~640 tick');
    assert.strictEqual(info().cur, null);
    assert.strictEqual(info().phase, 'idle', 'headless: fail → idle ngay');
    assert.ok(info().done.indexOf('ch2m10') < 0, 'fail → KHÔNG vào done');
    assert.ok(toastCount('Hết giờ! Cả lớp ăn trước rồi, để phần Minh mỗi cái hóa đơn.') > 0,
      'phải toast báo hết giờ');
    api.debug.reset();
  });

  // ================= SUA mục 5: đồ thị đường thưa — điểm không dồn vào một node =================

  await test('m8 & m10 trên đồ thị đường thưa (lưới 140m): điểm tách biệt, cách chỗ người giao, vẫn snap về node', () => {
    // đồ thị giả thưa: lưới 140m — map thật dày nên snapPoint tìm node sát điểm
    // ý định, còn đồ thị thưa thì nhiều điểm ý định cùng rơi vào một node
    // (hàng bàn / quán chồng lên nhau, kể cả nằm ngay chỗ người giao).
    const nodes = [];
    for (const x of [-280, -140, 0, 140, 280, 420, 560]) {
      for (const z of [-280, -140, 0, 140]) nodes.push({ x, z });
    }
    const nearest = (x, z) => {
      let bi = 0, bd = Infinity;
      for (let i = 0; i < nodes.length; i++) {
        const d = Math.hypot(nodes[i].x - x, nodes[i].z - z);
        if (d < bd) { bd = d; bi = i; }
      }
      return { node: bi };
    };
    const snapOf = (x, z) => nodes[nearest(x, z).node];
    const onGrid = (p) => nodes.some((n) => Math.abs(n.x - p.x) < 1e-9 && Math.abs(n.z - p.z) < 1e-9);
    ctx.city.roads = { nodes, nearest };
    try {
      // ---- m8: 3 hàng bàn ghế (addRowProps: 1 bàn + 4 ghế/hàng → anchor 0, 5, 10) ----
      const P8 = mdef('ch2m8').params;
      api.debug.reset();
      ctx.scene.adds.length = 0;
      rideTo(HANG_BO.x, HANG_BO.z);
      assert.strictEqual(api.debug.start('ch2m8'), true);
      const giver8 = snapOf(HANG_BO.x, HANG_BO.z);
      const rows = [0, 5, 10].map((i) => ({ x: ctx.scene.adds[i].position.x, z: ctx.scene.adds[i].position.z }));
      assert.ok(onGrid(giver8) && rows.every(onGrid), 'mọi điểm phải snap về node đường (không phải toạ độ ý định)');
      for (const r of rows) {
        assert.ok(Math.hypot(r.x - giver8.x, r.z - giver8.z) >= P8.rowR * 2,
          'hàng phải cách chỗ bà Tư ≥ 2×rowR');
      }
      for (let i = 0; i < 3; i++) {
        for (let j = i + 1; j < 3; j++) {
          assert.ok(Math.hypot(rows[i].x - rows[j].x, rows[i].z - rows[j].z) >= P8.rowR * 2,
            'hàng ' + i + ' và hàng ' + j + ' không được trùng nhau');
        }
      }
      api.debug.reset();

      // ---- m10: 2 quán × 5 bạn (NPC đầu mỗi quán ở adds 0, 5 — lệch (+1,+1) so với điểm quán) ----
      const P10 = mdef('ch2m10').params;
      ctx.scene.adds.length = 0;
      rideTo(HOME.x, HOME.z);
      assert.strictEqual(api.debug.start('ch2m10'), true);
      const giver10 = snapOf(HOME.x, HOME.z);
      const minSep = P10.meetR + P10.shopR;
      const shops = [0, 5].map((i) => ({ x: ctx.scene.adds[i].position.x - 1, z: ctx.scene.adds[i].position.z - 1 }));
      assert.ok(onGrid(giver10) && shops.every(onGrid), 'điểm quán phải snap về node đường');
      for (const s of shops) {
        assert.ok(Math.hypot(s.x - giver10.x, s.z - giver10.z) >= minSep,
          'quán phải cách chỗ lớp trưởng (điểm họp) ≥ meetR+shopR');
      }
      for (let i = 0; i < 2; i++) {
        for (let j = i + 1; j < 2; j++) {
          assert.ok(Math.hypot(shops[i].x - shops[j].x, shops[i].z - shops[j].z) >= minSep,
            'quán ' + i + ' và quán ' + j + ' không được trùng nhau');
        }
      }
      api.debug.reset();
    } finally {
      delete ctx.city.roads; // đồ thị giả chỉ cho test này
    }
  });

  // ================= SUA mục 6: HUD tiếng Anh cho cả 5 type =================

  await test('hud(m6..m10): en=true → prog tiếng Anh, en=false → tiếng Việt; bar như cũ', () => {
    const hudOf = (id, st) => {
      const def = mdef(id);
      const T = T2[def.type];
      assert.ok(T && typeof T.hud === 'function', id + ' phải có hud');
      return { vi: T.hud(st, def, false), en: T.hud(st, def, true) };
    };
    const m6 = hudOf('ch2m6', { broth: 80 });
    assert.strictEqual(m6.en.prog, 'Broth 80%');
    assert.strictEqual(m6.vi.prog, 'Nước dùng 80%');
    assert.strictEqual(m6.en.bar, m6.vi.bar);
    const n7 = mdef('ch2m7').params.chairs0;
    const m7 = hudOf('ch2m7', { chairs: 3 });
    assert.strictEqual(m7.en.prog, 'Chairs 3/' + n7);
    assert.strictEqual(m7.vi.prog, 'Ghế 3/' + n7);
    assert.strictEqual(m7.en.bar, m7.vi.bar);
    const m8 = hudOf('ch2m8', { row: 1, rows: [{}, {}, {}], timeLeft: 42.3 });
    assert.strictEqual(m8.en.prog, 'Row 2/3 · 43s left');
    assert.strictEqual(m8.vi.prog, 'Hàng 2/3 · còn 43s');
    assert.ok(Math.abs(m8.en.bar - 42.3 / mdef('ch2m8').params.time) < 1e-9, 'bar = timeLeft/time');
    const n9 = mdef('ch2m9').params.turns;
    const m9 = hudOf('ch2m9', { tension: 47.6, turn: 2 });
    assert.strictEqual(m9.en.prog, 'Tension 48% · Glasses down · round 3/' + n9);
    assert.strictEqual(m9.vi.prog, 'Căng thẳng 48% · Đã đặt cốc xuống · lượt 3/' + n9);
    const m10 = hudOf('ch2m10',
      { stage: 'shops', picked: 6, shop: 1, shopPts: [{}, {}], timeLeft: 99.2 });
    assert.strictEqual(m10.en.prog, 'Friends 6/10 · cafe 2/2 · 100s left');
    assert.strictEqual(m10.vi.prog, 'Bạn 6/10 · quán 2/2 · còn 100s');
    const meet = hudOf('ch2m10',
      { stage: 'meet', picked: 10, shop: 2, shopPts: [{}, {}], timeLeft: 55 });
    assert.strictEqual(meet.en.prog, 'Friends 10/10 · to the meeting point · 55s left');
    assert.strictEqual(meet.vi.prog, 'Bạn 10/10 · về điểm họp · còn 55s');
  });

  await test('ch2m8 thắng, thua hay bỏ dở đều gỡ hết khối chặn (không để lại vật cản vô hình)', () => {
    const c = ctx.city.colliders;
    assert.ok(c.added >= 9, 'mỗi lượt m8 phải dựng 3 khối, thấy ' + c.added);
    assert.strictEqual(c.live.size, 0, 'còn sót ' + c.live.size + ' khối chặn');
  });

  console.log('---');
  console.log('KẾT QUẢ: ' + passed + ' pass, ' + failed + ' fail');
  if (failed > 0) process.exitCode = 1;
} finally {
  rmSync(tmp, { recursive: true, force: true });
}