// lib.cjs — PZ10 harness chung cho WAVE P0-CHƠI THỬ (chairman: "không ai test game
// từ đầu, chơi toàn lỗi"). Base chuẩn: T/ct2.cjs (pw16.openGame '?dev=1&nolock=1&map=osm',
// readyMs 2100000, pw16.step, GH.*). Chạy qua perf_bench/ptest.sh ... DRAW=1.
//
// CONTRACT for scenarios (T/choi_thu/<ten>.cjs) — CJS, KHÔNG có top-level await:
//   const L = require(process.env.W + '/T/choi_thu/lib.cjs');
//   (async () => {
//     await L.run('pz13_drive', async (H) => {
//       H.key('f', true);            // giữ W (playwright key name qua KEYNAME map)
//       await H.tick(30);            // advance 30s game-time + 1 mẫu đo + heuristic
//       H.key('f', false);
//     });
//   })();
//   run() in tiến độ, 1 dòng CHOI_THU_JSON {...} rồi "CHOI_THU <ten> PASS|FAIL <tóm tắt>",
//   đóng browser, pw16.exit(pass?0:1). Scenario KHÔNG cần tự close/exit.
//
// MẪU 30s (đúng bảng đo của wave header): pageerror/console.error (g.errors), fps
// (rAF count 400ms wall), vị trí player, readPixels nửa trên/dưới (mean, sd, số màu
// lượng tử 5bit/channel — sd<4 hoặc ≤3 màu = LỖI MÀN MỘT MÀU), raycast 6 hướng
// ±X/±Z/±Y far 0.3m từ camera (hit = LỖI XUYÊN NHÀ), rơi (y<-5), kẹt (giữ phím
// di chuyển mà Δpos<0.5m trong cửa sổ mẫu), nhấp nháy (2 lần render liên tiếp cùng
// trạng thái sim, |Δsd| nửa nào >25 = FLICKER).
//
// QUYẾT ĐỊNH THIẾT KẾ (đọc trước khi sửa):
// - Đồng bộ xác định: sau khi boot, GH.state.paused=true → rAF vẫn render + cập nhật
//   camera/env mỗi frame, nhưng sim CHỈ tiến qua __demoStep trong tick() (ct2 mode).
//   Input vẫn thật: page.keyboard → listener KEY[] của game đặt GH.input (keydown KHÔNG
//   bị chặn khi paused ✓). Escape trong game toggle paused — scenario cần unpause thì
//   tự đặt GH.state.paused=false.
// - CHUỘT: pointermove bị game chặn khi paused (main.js:191 camHalt — đúng UX). Kịch bản
//   xoay camera bằng page.mouse phải tạm GH.state.paused=false trong lúc kéo rồi pause
//   lại; hoặc đặt GH.input.mouseDx/mouseDy trực tiếp (cùng path camera.update tiêu thụ).
// - Camera: sau mỗi advance, gọi player.camera.update(cam, 0.34) ×3 để chase-cam hội
//   tụ về vị trí mới (frame() thật cũng làm việc này theo wall-clock).
// - STUCK là heuristic cửa sổ 30s: đèn đỏ đang giữ W có thể False-Positive — xem xét
//   trước khi ghi BUGS.md.
// - XUYÊN NHÀ: mọi hướng có hit <0.3m đều ghi vào sample.ray (kèm tên object) để
//   phân loại; chỉ hit thật sự của mesh nhà mới là lỗi — reviewer loại theo tên.
// - fps chỉ là số liệu tham khảo (SwiftShader farm noise), KHÔNG phải gate.
'use strict';
const path = require('path');
const W = process.env.W;
if (!W) { console.log('PZ10-LIB FAIL (no W)'); process.exit(1); }
const pw16 = require(path.join(W, 'tools', 'pw16.cjs'));

// game KEY map (main.js:102) → playwright key names. NOTE: game punch = KeyF, but
// playwright 'f' = forward — dùng H.raw('KeyF', true) cho punch, đừng thêm vào map.
const KEYNAME = { f: 'w', b: 's', left: 'a', right: 'd', run: 'Shift', brake: ' ',
  enter: 'e', jump: 'j', horn: 'h', fpv: 'v', map: 'm', pause: 'Escape' };
const MOVE_CODES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

async function open(opts) {
  opts = opts || {};
  const g = await pw16.openGame({
    root: W,
    query: opts.query || '?dev=1&nolock=1&map=osm',
    readyMs: opts.readyMs || 2100000, // DRAW=1 boot chuẩn (hanoi-ptest-draw-boot); 900000 = OPEN_FAIL khi farm đông
  });
  await g.page.evaluate((moveCodes) => {
    window.__pz10 = { held: {}, moveCodes };
    window.addEventListener('keydown', (e) => { window.__pz10.held[e.code] = 1; }, true);
    window.addEventListener('keyup', (e) => { delete window.__pz10.held[e.code]; }, true);
    GH.state.paused = true; // deterministic clock: sim only via __demoStep (see header)
  }, MOVE_CODES);
  return g;
}

// one 30s-style sample: camera converge + fps probe + double render + raycast + state.
// Returns the raw sample object (heuristics run node-side in tick()).
async function sample(page) {
  return page.evaluate(async () => {
    const GH = window.GH, THREE = GH.THREE;
    const out = { t: +GH.state.t.toFixed(1), dayT: +GH.state.dayT.toFixed(3) };
    // camera converge toward stepped player position (frame() does this per rAF)
    const cam = GH.player && GH.player.camera;
    if (cam && typeof cam.update === 'function') { cam.update(GH.camera, 0.34); cam.update(GH.camera, 0.34); cam.update(GH.camera, 0.34); }
    // fps probe: real rAF rate over ~400 ms wall (metric only, not a gate)
    let frames = 0; const t0 = performance.now();
    await new Promise((res) => {
      const f = () => { frames++; if (performance.now() - t0 < 400) requestAnimationFrame(f); else res(); };
      requestAnimationFrame(f);
    });
    out.fps = +(frames / ((performance.now() - t0) / 1000)).toFixed(1);
    // render twice (sim frozen between) → pixel stats + flicker compare (ct2 half())
    const R = GH.renderer, S = GH.scene, C = GH.camera;
    const draw = () => { if (GH.post && GH.post.enabled) GH.post.render(); else R.render(S, C); };
    const gl = R.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const px = new Uint8Array(w * h * 4);
    const half = (top) => {
      let n = 0, s1 = 0, s2 = 0; const cols = new Set();
      for (let y = top ? (h >> 1) : 0; y < (top ? h : h >> 1); y += 4)
        for (let x = 0; x < w; x += 4) {
          const i = (y * w + x) * 4, L = 0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2];
          n++; s1 += L; s2 += L * L;
          cols.add((px[i] >> 3) << 10 | (px[i + 1] >> 3) << 5 | px[i + 2] >> 3);
        }
      const m = s1 / n;
      return { mean: +m.toFixed(1), sd: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(1), cols: cols.size };
    };
    draw(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const a = { top: half(true), bot: half(false) };
    draw(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const b = { top: half(true), bot: half(false) };
    out.px = a;
    out.flick = { top: +(a.top.sd - b.top.sd).toFixed(1), bot: +(a.bot.sd - b.bot.sd).toFixed(1) };
    // raycast 6 directions from camera, far 0.3 m (xuyên nhà per wave header)
    const cp = C.getWorldPosition(new THREE.Vector3());
    const rc = new THREE.Raycaster(); rc.near = 0; rc.far = 0.3;
    rc.camera = C; // THREE.Sprite.raycast dereferences raycaster.camera (three.module Sprite.raycast) —
                   // thiếu dòng này: console error "Raycaster.camera needs to be set" + TypeError null matrixWorld
    const dirs = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]];
    const hits = [];
    for (const d of dirs) {
      rc.set(cp, new THREE.Vector3(d[0], d[1], d[2]));
      const is = rc.intersectObjects(S.children, true);
      if (is.length) {
        const o = is[0].object;
        hits.push({ d: d.join(''), dist: +is[0].distance.toFixed(3),
          obj: o.name || (o.parent && o.parent.name) || (o.material && o.material.type) || '?' });
      }
    }
    out.ray = hits;
    // player + env state
    const ps = GH.player && GH.player.state;
    if (ps) {
      const vs = ps.vehicle && ps.vehicle.state;
      out.pos = [+ (vs ? vs.x : ps.x).toFixed(1), +ps.y.toFixed(1), +(vs ? vs.z : ps.z).toFixed(1)];
      out.onFoot = ps.onFoot !== false;
      out.vehSpeed = vs && vs.speed !== undefined ? +vs.speed.toFixed(1) : null;
      out.hp = ps.health; out.dead = !!ps.dead;
    }
    out.night = +GH.night.toFixed(2);
    out.rain = GH.weather && GH.weather.rainDbg ? +GH.weather.rainDbg.inten.toFixed(2) : null;
    out.calls = R.info.render.calls;
    out.tris = R.info.render.triangles;
    return out;
  });
}

// ---- heuristics (node-side) — wave-header error codes ----
function judge(S, m, held, prev) {
  const add = (code, detail) => S.errors.push({ code, t: m.t, detail });
  if (m.px) {
    if (m.px.top.sd < 4 || m.px.top.cols <= 3) add('ONECOLOR_TOP', m.px.top);
    if (m.px.bot.sd < 4 || m.px.bot.cols <= 3) add('ONECOLOR_BOT', m.px.bot);
    if (m.flick && (Math.abs(m.flick.top) > 25 || Math.abs(m.flick.bot) > 25)) add('FLICKER', m.flick);
  }
  if (m.ray && m.ray.length) add('CLIP_IN_MESH', m.ray);
  if (m.pos && m.pos[1] < -5) add('PLAYER_FALL', { y: m.pos[1] });
  // PLAYER_DEAD không phải gate: chết là gameplay hợp lệ (PZ15 phá game); data vẫn
  // nằm trong sample (hp/dead) cho reviewer.
  if (held && held.length && prev && prev.pos && m.pos) {
    const d = Math.hypot(m.pos[0] - prev.pos[0], m.pos[2] - prev.pos[2]);
    if (d < 0.5) add('STUCK', { held, moved: +d.toFixed(2) }); // 30 s window; đèn đỏ = false-positive có thể
  }
}

// ---- runner ----
async function run(name, script, opts) {
  let g;
  try {
    g = await open(opts);
  } catch (e) {
    // boot fail (readyMs timeout, port, server) — vẫn phải có dòng CHOI_THU cho runner
    console.log('CHOI_THU_JSON ' + JSON.stringify({ name,
      query: (opts && opts.query) || '?dev=1&nolock=1&map=osm', samples: [],
      errors: [{ code: 'OPEN_FAIL', t: -1, msg: String((e && e.message) || e).slice(0, 300) }] }));
    console.log('CHOI_THU ' + name + ' FAIL 1xOPEN_FAIL');
    pw16.exit(1);
    return;
  }
  const S = { name, query: (opts && opts.query) || '?dev=1&nolock=1&map=osm', samples: [], errors: [] };
  const H = { g, page: g.page, S, name };
  H.key = async (k, down) => { await g.page.keyboard[down ? 'down' : 'up'](KEYNAME[k] || k); };
  H.raw = async (code, down) => { await g.page.keyboard[down ? 'down' : 'up'](code); };
  H.advance = (sec) => pw16.step(g.page, Math.round((sec || 30) * 60));
  H.sample = () => sample(g.page);
  H.tick = async (sec) => {
    await H.advance(sec || 30);
    const heldAll = await g.page.evaluate(() => Object.keys(window.__pz10.held));
    const held = heldAll.filter((c) => MOVE_CODES.includes(c));
    const m = await sample(g.page);
    m.held = held;
    judge(S, m, held, S.samples[S.samples.length - 1]);
    S.samples.push(m);
    console.log(`PZ10 ${name} T+${Math.round(m.t)}s fps=${m.fps} pos=${m.pos ? m.pos.join(',') : '?'} ` +
      `day=${m.dayT} night=${m.night} rain=${m.rain} calls=${m.calls} top=${m.px ? m.px.top.sd + '/' + m.px.top.cols : '?'}`);
    return m;
  };
  try {
    await script(H);
  } catch (e) {
    S.errors.push({ code: 'SCRIPT_FAIL', t: -1, msg: String((e && e.stack) || e).slice(0, 300) });
  }
  if (g.errors.length) S.errors.push({ code: 'JS_ERRORS', t: -1, n: g.errors.length, first: g.errors.slice(0, 5) });
  // ---- summary + output (JSON 1 dòng, rồi dòng CHOI_THU — ptest tail -60 giữ 2 dòng cuối) ----
  const byCode = {};
  for (const e of S.errors) { (byCode[e.code] = byCode[e.code] || []).push(e); }
  const parts = Object.keys(byCode).map((c) => {
    const es = byCode[c];
    const ts = es.filter((e) => e.t >= 0).map((e) => 'T+' + Math.round(e.t)).join(',');
    return es.length + 'x' + c + (ts ? '@' + ts : '') + (es[0].n ? '(' + es[0].n + ')' : '');
  });
  const pass = S.errors.length === 0;
  console.log('CHOI_THU_JSON ' + JSON.stringify(S));
  console.log('CHOI_THU ' + name + ' ' + (pass ? 'PASS' : 'FAIL') + ' ' + (pass ? '' : parts.join('; ')).slice(0, 400));
  try { await g.browser.close(); g.srv.close(); } catch (_) { /* already down */ }
  pw16.exit(pass ? 0 : 1);
}

module.exports = { open, sample, run, KEYNAME, MOVE_CODES };