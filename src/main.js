// main.js — bootstrap, input, fixed-step loop, save, capture hooks.
// Missing modules degrade gracefully (console.warn) so integration is incremental.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { KIT, LAYOUT, TUN, mulberry32, clamp } from './core/00_const.js';
// Q1C mục 4 (LOI #39): fetch wrapper — retry 522/treo cho mọi lời gọi fetch
// của loader (HDR, GLB, texture). Cài trước boot() nên mọi fetch của game
// đi qua lớp tự tải lại này.
import './core/01_net.js';
import { tick as camDoTick, reg as camDoReg } from './addons/cam_do.js';

// Q1C mục 4: retry song song khi treo có thể dẫn tới hai thế hệ module cùng
// chạy (attempt thứ nhất chậm nhưng vẫn sống — attempt ?r=N song song cũng
// chạy). Thế hệ thứ hai không được tạo renderer thứ hai, đăng ký listener
// lần nữa, hay gọi boot() lần nữa.
const DUP = !!window.__hnMain;
if (!DUP) window.__hnMain = 1;
const addL = (t, ev, fn, opt) => { if (!DUP) t.addEventListener(ev, fn, opt); };

const canvas = document.getElementById('game');
const uiRoot = document.getElementById('ui');
const qs = new URLSearchParams(location.search);
// ?map=osm — real-Hanoi city streamed from OpenStreetMap tiles (see world/osm_city.js).
// Coordinate-bound addons/missions are skipped in this mode (listed in QWEN_DONE_osm.txt).
const osmMode = qs.get('map') === 'osm';

// low-FX mode: explicit ?lowfx=1, or coarse pointer / small screen / weak device
const lowfx = qs.has('lowfx')
  || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
  || Math.min(window.innerWidth, window.innerHeight) < 500
  || (navigator.deviceMemory !== undefined && navigator.deviceMemory < 4);

const state = { started: false, paused: false, lang: 'vi', t: 0, dayT: 0.32, muted: false };
let mapPaused = false;   // VIEC code50 #2: true while the big map itself froze the sim
const input = { f: 0, b: 0, left: 0, right: 0, run: 0, brake: 0, jump: 0, enter: 0,
  mouseDx: 0, mouseDy: 0 };
// Q4 item 7: scratch copy of `input` for the touch-overlay path below — same
// fixed shape, so the hidden class stays stable and nothing is allocated per
// step (the old {...input} literal ran every substep: tState exists on desktop
// too, so the touch branch was the common path, not the rare one).
const _icopy = { f: 0, b: 0, left: 0, right: 0, run: 0, brake: 0, jump: 0, enter: 0,
  mouseDx: 0, mouseDy: 0 };

// The saved graphics choice decides two things that cannot change after the
// context exists. MSAA on the canvas only pays off when the scene is drawn
// straight to it (Low / lowfx); with post-processing the canvas receives one
// full-screen quad and the post chain does the edge smoothing. And only High
// asks a two-GPU laptop for its big, hot card.
let gfxSaved = null;
try { gfxSaved = localStorage.getItem('hanoi36_gfx'); } catch { /* private mode */ }
// Shadow lookup, same 4x4 filter as three's PCFSoft but with two early outs:
// surfaces that face away from the sun get no light anyway, and where the four
// corners and the centre of the filter agree the other 11 reads change nothing.
// Only pixels on a shadow edge still pay for all 16 reads.
{
  const C = THREE.ShaderChunk;
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(
    /(uv -= f \* texelSize;)\s*shadow = \(([\s\S]*?)\) \* \( 1\.0 \/ 9\.0 \);/,
    `$1
      float probe = texture2DCompare( shadowMap, uv, shadowCoord.z )
        + texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z )
        + texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z )
        + texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z )
        + texture2DCompare( shadowMap, uv + 2.0 * texelSize, shadowCoord.z );
      if ( probe < 0.5 ) shadow = 0.0;
      else if ( probe > 4.5 ) shadow = 1.0;
      else shadow = ($2) * ( 1.0 / 9.0 );`);
  C.lights_fragment_begin = C.lights_fragment_begin.replace(
    '( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]',
    '( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap[ i ]');
}

// code111: no MSAA anywhere. Low used to ask for it, but at pixel ratio 0.75 the
// browser upscale already softens edges, and 4x MSAA more than doubled the fill
// cost on weak cards (Old Quarter: 1631 ms -> 635 ms of software render). Med and
// High draw through post-processing, where canvas MSAA never applied anyway.
const renderer = DUP ? null : new THREE.WebGLRenderer({ canvas, antialias: false,
  powerPreference: gfxSaved === 'high' ? 'high-performance' : 'default' });
if (renderer) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, gfxSaved === 'high' ? 1.5 : 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // code101: no shader info-log queries in the shipped build. On software GL
  // (SwiftShader) getProgramInfoLog/getShaderInfoLog forces a synchronous
  // link and alone burned 4.9 s of main thread in the first 12 s (CDP
  // profile, bootprof prof8). Purely diagnostic flag: programs and pixels
  // are byte-identical with it on.
  renderer.debug.checkShaderErrors = false;
}

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(KIT.fogDay, 0.0013);
const camera = new THREE.PerspectiveCamera(62, 1, 0.2, 2600);
camera.position.set(0, 3, 10);

// ---------------- frame pacing ----------------
// A 144 Hz screen must not make the graphics card draw 144 pictures a second.
// The loop picks a whole divisor of the screen's own rate (144 -> 72, 120 -> 60,
// 60 and 75 stay), so every picture stays on screen equally long: a fixed 60 fps
// timer on a 144 Hz screen would judder. The physics accumulator in frame() sees
// the real elapsed time either way.
//   fps      what the player asked for: 60, 30 (battery) or 0 = every screen refresh
//   away     window not focused: 20 fps
//   force    draw the next frame no matter what (resize, tab shown again)
//   wake     until this time a paused scene is redrawn at 30 fps (menu clicks, garage preview)
const pace = { fps: 60, away: false, force: true, wake: 0, n: 1, period: 1000 / 60, drawn: 0,
  tick: -1, run: -1e9, draw: -1e9, d: new Float64Array(31), s: new Float64Array(31), i: 0, c: 0, key: '' };
function paceDue(now) {
  // screen period = median gap between browser ticks (they keep coming when we skip)
  const gap = now - pace.tick; pace.tick = now;
  if (gap > 1 && gap < 60) {
    pace.d[pace.i] = gap; pace.i = (pace.i + 1) % 31;
    if (++pace.c >= 31 && pace.c % 15 === 0) { pace.s.set(pace.d); pace.s.sort(); pace.period = pace.s[15]; }
  }
  // code101: title screen runs NO frames at all. The opaque title card covers
  // the canvas (body bg #0a1226 matches it), and simming at 30 fps + 2 fps
  // draws there saturated the main thread for ~7 s after ready (prof7 beats).
  // The first frame after BẮT ĐẦU is force-drawn anyway (pace.key change).
  if (!state.started) return false;
  const idle = state.paused;
  let want = pace.fps;
  if (idle) want = want ? Math.min(want, 30) : 30;      // menus: enough for typed text and fades
  if (pace.away) want = want ? Math.min(want, 20) : 20;
  pace.n = want ? Math.max(1, Math.floor(1000 / pace.period / (want * 0.9))) : 1;
  // half a period of tolerance: ticks jitter, and a late one must not cost a whole extra tick
  // (a clock that jumps back, since < 0, must not freeze the game)
  const since = now - pace.run;
  if (!pace.force && since >= 0 && since < (pace.n - 0.5) * pace.period) return false;
  pace.run = now;
  return true;
}
const _pq = new THREE.Quaternion(), _pp = new THREE.Vector3();
let _pfov = 0;
// Does the GPU have to draw this frame? A paused scene is a still picture, and
// the title card hides the city completely; the canvas keeps the last image.
function paceDraw(now) {
  if (window.__run === false) return true;               // test harness steps frames by hand
  if (document.hidden) return false;
  const key = (state.started ? 1 : 0) + (state.paused ? 2 : 0);
  if (key !== pace.key) { pace.key = key; pace.wake = now + 400; }
  let every = 0;
  if (!state.started) every = 500;
  else if (state.paused) {
    const moved = _pp.distanceToSquared(camera.position) > 1e-6 || Math.abs(_pq.dot(camera.quaternion)) < 0.999999 || _pfov !== camera.fov;
    every = moved || now < pace.wake ? 0 : 500;
  }
  const since = now - pace.draw;
  if (!pace.force && since >= 0 && since < every - 4) return false;
  pace.force = false; pace.draw = now;
  _pp.copy(camera.position); _pq.copy(camera.quaternion); _pfov = camera.fov;
  return true;
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (ctx.post) ctx.post.setSize(w, h);
  pace.force = true;   // resizing clears the canvas: redraw at once, even while paused
}

// ---- Environment: HDRI (Poly Haven CC0) through PMREM. The sky dome stays the VISIBLE
// background (day/night cycle, sun disc, stars); dome-PMREM kept only as offline fallback. ----
const pmrem = renderer ? new THREE.PMREMGenerator(renderer) : null;
let envRT = null;
function applyEnvIntensity() {
  const nk = ctx.night || 0;   // getter over weather.night() (defined below)
  scene.environmentIntensity = 0.55 - 0.5 * nk;   // BUG#1: day HDRI leaked light at night (was 0.19 floor)
  // wet-road hook: rain-soaked (and night-lit) asphalt gets glossy -> neon/sodium reflections
  if (ctx.city && ctx.city.roadMat && ctx.weather)
    ctx.city.roadMat.roughness = 1.0 - 0.6 * Math.min(1, ctx.weather.wetness() + 0.3 * nk);
  // open shopfronts: the emissiveMap carries shelf/goods structure, so keep the
  // intensity moderate — a hot emissive would wash the texture back to a slab
  if (ctx.city && ctx.city.shopMat)
    ctx.city.shopMat.emissiveIntensity = 0.06 + 0.75 * nk;
}
function domeEnvFallback() {
  if (!ctx.weather || !ctx.weather.sky) return;
  const envScene = new THREE.Scene();
  const dome = ctx.weather.sky.clone();   // shares geometry+material: bakes the current sky
  dome.position.set(0, 0, 0);
  envScene.add(dome);
  const rt = pmrem.fromScene(envScene, 0, 1, 3000);   // far must exceed the 1500 m dome radius
  if (envRT) envRT.dispose();
  envRT = rt;
  scene.environment = rt.texture;
}
function loadEnv() {
  // LOI #39(a): HDRI có retry (2 lần thử lại, giãn 500/1000 ms) rồi mới rơi
  // xuống dome fallback — 522 một file HDR không được sập luôn env map.
  let envTry = 0;
  const onErr = () => {
    if (envTry < 2) {
      envTry++;
      setTimeout(() => {
        new RGBELoader().load('assets/hdri/kloofendal_48d_partly_cloudy_1k.hdr', onOk, undefined, onErr);
      }, 500 * envTry);
    } else domeEnvFallback();
  };
  const onOk = (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const rt = pmrem.fromEquirectangular(hdr);
    if (envRT) envRT.dispose();
    envRT = rt;
    hdr.dispose();
    scene.environment = rt.texture;
    applyEnvIntensity();
  };
  new RGBELoader().load('assets/hdri/kloofendal_48d_partly_cloudy_1k.hdr', onOk, undefined, onErr);
}

// LOI #51: from boot until the day HDRI lands (or the dome fallback bakes) the
// scene has no IBL, so midday reads dim on top of the unloaded PBR maps. A
// hemisphere stand-in carries roughly HDR irradiance for the gap and fades out
// the moment scene.environment appears, so the HDR is never double-lit. It is
// its own light object because weather.update() rewrites hemi/sun intensity
// every frame — a one-off hemi boost would be clobbered on the next tick.
// Calibrated by the #51 slow-net luminance sweep (road strips x.32-.44/.56-.68,
// y.70-.84): ratio lumA/lumB vs fully-loaded frame is 0.565 @ 0.85, 0.704 @ 1.8,
// 0.781 @ 2.4 — 2.4 is the smallest step clearing the 0.60 gate with margin.
const ENV_STAND_IN = 2.4;
const envStandIn = new THREE.HemisphereLight(0xcfd9e2, 0x8a7a66, 0);
scene.add(envStandIn);
let standInFade = 1;
function envStandInTick(dt) {
  // LOI 8d: the stand-in is a DAYLIGHT fill only. Without this sun gate, a failed
  // HDRI load leaves it at full strength all night and floods plain-lambert
  // buildings (life.js inns/hospital) like daylight while the city shader stays dark.
  const hr = (6 + state.dayT * 24) % 24;
  const sun = Math.min(1, Math.max(0, Math.min(hr - 5.5, 18.5 - hr) / 2));
  const want = (scene.environment ? 0 : 1) * sun;
  const rate = want > standInFade ? 4 : 0.9;   // in fast, out with gfx's env fade
  standInFade += (want - standInFade) * Math.min(1, dt * rate);
  envStandIn.intensity = ENV_STAND_IN * standInFade;
}

// shadow flags: everything casts/receives except things tagged userData.noCast (water, props, FX)
function shadowize(root) {
  if (!root) return;
  root.traverse((o) => {
    if (o.isMesh || o.isPoints || o.isInstancedMesh) {
      o.castShadow = !(o.userData && o.userData.noCast);
      o.receiveShadow = true;
    }
  });
}

// upgradeChars — Q1C mục 3: nâng cấp trễ khi thư viện nhân vật đến muộn
// (gọi từ boot() qua libP.then trong khối charLib phía dưới).
// Crowd: bỏ đồ cũ + build lại với {lib} (33_crowd.js đọc opts.lib trước
// getLib()). Player: setLook đọc lại getLib() tại thời điểm gọi
// (30_player.js) — palette/trang phục giống hệt lúc tạo mới.
// Police/fleet/addons giữ màu tự động đến khi tải lại trang — chấp nhận theo
// Q1C ("có sẵn màu thay thế"); thư viện vẫn nằm trong bộ nhớ, lần tải lại
// sau sẽ dùng hàng thật.
function upgradeChars(lib, mCrowd) {
  // VIEC code101 lượt 2 mục 4: KHÔNG được cho người chơi thấy người hình hộp
  // rồi mới đổi thành người thật. Upgrade = dựng crowd mới xong rồi hoán đổi trong MỘT
  // khung hình (đổi một phát, không có khung nào hiện cả hai) — buildCrowd
  // vẫn là một block dài, nhưng nó xảy ra TRƯỚC khi người chơi bấm bắt đầu
  // (lib đến ~7.5 s, ready ~8.5 s) chứ không giật giữa lúc chơi.
  const run = () => {
    try {
      if (ctx.crowd && mCrowd && ctx.city) {
        // build the new crowd FIRST, swap only on success: if buildCrowd
        // throws, the old crowd (visuals + its colliders) stays intact — no
        // collider-without-geometry state. Old clutter boxes are removed so a
        // rebuild never doubles them in city.colliders.
        const next = mCrowd.buildCrowd(THREE, ctx.city, { lib: lib, lowfx });
        const old = ctx.crowd;
        scene.remove(old.group);
        old.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
        if (ctx.city.colliders && ctx.city.colliders.remove)
          for (const it of old.clutterCols || []) ctx.city.colliders.remove(it);
        ctx.crowd = next;
        scene.add(ctx.crowd.group);
        shadowize(ctx.crowd.group);
      }
      if (ctx.player && ctx.player.setLook) {
        ctx.player.setLook({ tpl: 5,
          palette: { skin: KIT.skin, shirt: KIT.shirt[1], pants: KIT.denim,
            shoes: KIT.steelDark },
          hatColor: KIT.line });
      }
      prewarmShaders();
    } catch (e) { console.warn('[main] charlib upgrade failed:', (e && e.message) || e); }
  };
  // chạy ở CUỐI khung hiện tại (setTimeout 0), KHÔNG dùng requestIdleCallback:
  // rIC chỉ chạy lúc main thread rảnh — nếu người chơi bấm BẮT ĐẦU trước thì
  // nó dồn vào giữa khung hình sau cú click thành giật >200 ms (đo được bằng
  // longtask recorder: 284 ms ngay sau click).
  setTimeout(run, 0);
}

// compileAsync cho MỌI vật liệu trong scene tại thời điểm gọi — VIEC code101
// lượt 2 mục 1: sau khi nút BẮT ĐẦU hiện, không việc gì được chiếm main
// thread >200 ms; compile đồng loạt lúc vào game (shader thành phố, xe máy,
// crowd, post) là khoản phải trả ngay sau click. Gọi trước khi ready (world
// đã dựng xong) để driver compile nền trong lúc người chơi đọc tiêu đề.
function prewarmShaders() {
  try {
    if (!renderer || typeof renderer.compileAsync !== 'function') return;
    renderer.compileAsync(scene, camera).catch(() => { /* WebGL2 always there in practice */ });
  } catch (e) { /* prewarm là tối ưu, không được làm sập boot */ }
}

// VIEC code101 lượt 2 mục 1 — flush shader THẬT trước khi nút hiện. Đo được
// (pd4/pd6, máy load 80): compile()/compileAsync chỉ QUEUE link (67 program =
// 358 ms), SwiftShader compile thật lúc getProgramParameter(LINK_STATUS) đầu
// tiên — sau click 112 lời gọi = 6,9 s chặn luồng chính. Thêm nữa scene.
// environment (PMREM) có thể về SAU prewarm: material PBR đổi cacheKey và link
// lại (compile lần 2 tìm ra +27 program mới) — sóng compile sau click.
// Trình tự ở đây chạy trước ready nên không phạm luật 200 ms (chưa có nút):
// chờ env (có deadline) → compile lại với cacheKey cuối → flush từng program
// theo lát ~120 ms, nhường giữa các lát → một render warm theo đúng đường
// render của frame (post + shadow depth link lười lúc render) → flush nốt.
async function warmShaders() {
  const t0 = performance.now();
  const CAP = 4500; // overall cap: boot không được kẹt vì driver bệnh lý
  try {
    // 1) chờ scene.environment (bounded): PMREM lands mid-loader usually, but
    //    a slow fetch must not stall ready forever.
    while (!scene.environment && performance.now() - t0 < CAP / 2)
      await new Promise((r) => setTimeout(r, 40));
    // 2) queue links with the FINAL cacheKeys (synchronous traverse, ~60 ms).
    try { renderer.compile(scene, camera); } catch { /* keep booting */ }
    // 3) force the driver's deferred compiles in ~120 ms slices.
    const gl = renderer.getContext();
    const flushSlice = () => {
      const ts = performance.now();
      const ps = renderer.info.programs;
      let n = 0;
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        if (!p.program || p.__c101w) continue;
        gl.getProgramParameter(p.program, gl.LINK_STATUS);
        p.__c101w = 1; n++;
        if (performance.now() - ts > 120) break;
      }
      return n;
    };
    let guard = 0;
    while (flushSlice() && performance.now() - t0 < CAP && guard++ < 200)
      await new Promise((r) => setTimeout(r, 0));
    // 4) one warm render through the game's own path so shadow-depth and post
    //    programs link too, then flush whatever appeared.
    try {
      if (ctx.post && ctx.post.enabled) ctx.post.render();
      else renderer.render(scene, camera);
    } catch {
      try { renderer.render(scene, camera); } catch { /* ignore */ }
    }
    guard = 0;
    while (flushSlice() && performance.now() - t0 < CAP && guard++ < 200)
      await new Promise((r) => setTimeout(r, 0));
  } catch (e) { console.warn('[main] shader warm-up failed:', (e && e.message) || e); }
}

// LOI #39(a): retry gắn bust ?r=N — Chromium nhớ lỗi fetch của một URL trong
// suốt tuổi tài liệu: retry cùng URL KHÔNG re-fetch (đo thực tế — 0 request
// mạng mới); dependency tương đối không mang query nên module đã thành công
// vẫn dùng chung module map, không nhân bản thể hiện.
// Q1C mục 4 (F2): retry SONG SONG khi treo — mỗi lần thử có cửa sổ 6 giây,
// quá cửa mà chưa xong thì khởi động song song lần kế tiếp (retry nối tiếp
// cứ đốt trọn cửa sổ vào một request đã chết). Cái nào resolve trước thì
// thắng; reject nhanh (522) -> thử lại ngay sau 150 ms. Tối đa 3 lần thử
// lại; tất cả thất bại -> warn 'module missing' + null (giữ hợp đồng cũ cho
// missCore).
function mod(path, tag, hangMs) {
  // hangMs: optional override — the addon prefetch imports while the main
  // thread can be blocked for many seconds (GLB parse + crowd build), which
  // used to trip the 6 s timer and cause a pointless parallel retry.
  const HANG_MS = hangMs || 6000, MAXR = 3;
  const bust = (i) => (i === 0 ? path : path + (path.indexOf('?') < 0 ? '?' : '&') + 'r' + i);
  return new Promise((resolve) => {
    let settled = false, started = 0, pending = 0;
    let hangTimer = null, nextTimer = null;
    function win(v) {
      if (settled) return;
      settled = true;
      clearTimeout(hangTimer);
      clearTimeout(nextTimer);
      resolve(v);
    }
    function attempt() {
      const i = started++;
      pending++;
      let p;
      try { p = Promise.resolve(import(bust(i))); } catch (e) { p = Promise.reject(e); }
      if (i < MAXR) {
        hangTimer = setTimeout(() => {
          console.warn('[main] module load >' + (HANG_MS / 1000) + 's, parallel retry', i + 1, '-:', tag);
          attempt();
        }, HANG_MS);
      }
      p.then((ns) => { win(ns); }, (err) => {
        pending--;
        if (settled) return;
        if (pending > 0) return;                 // còn attempt khác đang chạy, chờ nó
        if (started <= MAXR) {                   // còn lượt: thử lại ngay sau 150 ms
          nextTimer = setTimeout(attempt, 150);
          return;
        }
        console.warn('[main] module missing:', tag, '-', (err && err.message) || err);
        win(null);
      });
    }
    attempt();
  });
}

// ---------------- input ----------------
const KEY = { ArrowUp: 'f', ArrowDown: 'b', ArrowLeft: 'left', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run', Space: 'brake',
  KeyE: 'enter', KeyJ: 'jump', KeyF: 'punch', KeyG: 'kick' };
// Arrows / Shift / Space that are really down. The keyboard only repeats the LAST
// key pressed, so an arrow held while Enter closed a panel was lost until pressed
// again; frame() feeds it back through the same handlers (e.auto).
const held = new Map();
const HOLD = /^(Arrow|Shift|Space)/;
const isField = (t) => !!t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '');
// Cmd/Ctrl + key belongs to the browser (Cmd+Shift+R = reload, not "race")
addL(window, 'keydown', (e) => { if ((e.metaKey || e.ctrlKey) && !HOLD.test(e.code)) e.stopImmediatePropagation(); }, true);
// macOS sends no keyup for keys let go while Cmd is down: release everything with it
addL(window, 'keyup', (e) => { if (/^Meta/.test(e.code)) { for (const k of Object.values(KEY)) input[k] = 0; held.clear(); } }, true);
addL(window, 'keydown', (e) => { if (HOLD.test(e.code) && !isField(e.target)) held.set(e.code, performance.now()); }, true);
addL(window, 'keyup', (e) => { held.delete(e.code); }, true);
addL(window, 'blur', () => { for (const c of held.keys()) input[KEY[c]] = 0; held.clear(); });
function feedHeld() {
  if (!held.size || !state.started || state.paused) return;
  const now = performance.now();
  for (const [code, t] of held) {
    if (input[KEY[code]] || now - t < 120) continue;
    held.set(code, now);
    const e = { code, key: code, repeat: true, auto: true, target: document.body, preventDefault() {}, stopPropagation() {} };
    if (!addons.some((a) => a.key && a.key(e) === true)) input[KEY[code]] = 1;
  }
}
addL(window, 'keydown', (e) => {
  // the big map lies over every other panel, so Escape closes it first
  if (e.code === 'Escape' && ctx.hud && ctx.hud.bigMapOpen) {
    ctx.hud.toggleBigMap(false);
    if (mapPaused) { state.paused = false; mapPaused = false; }   // VIEC code50 #2
    e.preventDefault(); return;
  }
  // addons get first look; returning true consumes the key. B7: a mission
  // mini-game (minigame: true) hears no keys while the game is paused.
  for (const a of addons) if (a.key && !(state.paused && a.minigame) && a.key(e) === true) { e.preventDefault(); return; }
  if (KEY[e.code]) {
    input[KEY[e.code]] = 1;
    // LOI code52 #4: E is a tap action — count presses so two quick presses
    // (even down+up inside one frame) are never swallowed by the level flag.
    if (!e.repeat && !state.paused && KEY[e.code] === 'enter') input.enterTap = (input.enterTap || 0) + 1;
    e.preventDefault();
  }
  if (e.code === 'KeyK') input.jump = 1;
  if (e.code === 'KeyT') { toggleShop(); e.preventDefault(); }
  if (e.code === 'KeyB' && !e.repeat && state.started && !state.paused && ctx.hud && ctx.hud.toast && ctx.nearestShop && !ctx.nearby) {   // nobody took it: no shop here (nearby.js answers B itself — VIEC code31)
    const n = ctx.nearestShop();
    if (n) ctx.hud.toast('Chưa tới tiệm. Gần nhất: ' + n.vi + ', cách ' + Math.round(n.d) + ' m', 'No shop here. Nearest: ' + (n.en || n.vi) + ', ' + Math.round(n.d) + ' m away', '#ffd54a');
  }
  if (e.code === 'Escape') {
    // VIEC code47: on the results card, Esc = "thôi" (dismiss, back to idle)
    if (ctx.race && ctx.race.state && ctx.race.state.phase === 'done') { ctx.race.cancel(); return; }
    if (ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) { ctx.hud.shopClose(); return; }
    camHalt(); if (ctx.hud) ctx.hud.pause(!state.paused), state.paused = !state.paused;
  }
  if (e.code === 'KeyM' && !e.repeat && ctx.hud && ctx.hud.toggleBigMap) ctx.hud.toggleBigMap();
  if (e.code === 'KeyN' && ctx.audio) { state.muted = !state.muted; ctx.audio.setMuted(state.muted); }
  // batch 2026-12-09: H = horn (riding), V = first-person, P = photo mode
  if (e.code === 'KeyH' && !e.repeat && ctx.player && ctx.player.state.vehicle &&
      !ctx.player.state.dead) {
    const vs = ctx.player.state.vehicle.state;
    if (ctx.traffic && ctx.traffic.honkAt) ctx.traffic.honkAt(vs.x, vs.z, 14);
    if (ctx.crowd && ctx.crowd.honkAt) ctx.crowd.honkAt(vs.x, vs.z, 14);   // walkers flinch / shout
    if (ctx.audio && ctx.audio.honk) ctx.audio.honk();
    e.preventDefault();
  }
  if (e.code === 'KeyV' && !e.repeat && ctx.player) {
    const c = ctx.player.camera; c.fpv = !c.fpv; c.snap = true;
    if (ctx.hud && ctx.hud.toast) ctx.hud.toast(c.fpv ? 'GÓC NHÌN THỨ NHẤT' : 'GÓC NHÌN THỨ BA',
      c.fpv ? 'First-person view' : 'Third-person view', '#9ad0ff');
    e.preventDefault();
  }
  if (e.code === 'KeyP' && !e.repeat && ctx.hud && ctx.hud.photoToggle) {
    ctx.hud.photoToggle();   // hides the whole HUD for screenshots; P again restores
    e.preventDefault();
  }
  // batch 2026-12-09 (race) / VIEC code47: R = free race at the real start line
  // at Hoan Kiem lake. ALL logic (unlock gate after ch7m31, guide route when
  // far, correct busy reasons, start-at-line ≤8 m, quit-with-confirm, re-race)
  // lives in 38_race.js pressR() — this handler stays thin for easy merging.
  if (e.code === 'KeyR' && !e.repeat && ctx.race && ctx.race.pressR) {
    ctx.race.pressR();
    e.preventDefault();
  }
  // story batch 2026-12-09: L = mission menu (4 chapters, 15 missions, player picks)
  if (e.code === 'KeyL' && !e.repeat && ctx.mmenu) { ctx.mmenu.toggle(); e.preventDefault(); }
});
addL(window, 'keyup', (e) => { if (KEY[e.code]) input[KEY[e.code]] = 0; if (e.code === 'KeyK') input.jump = 0; });
// ---- mouse/camera input: pointer lock (FPS-style) + drag-orbit fallback ----
const noLock = qs.has('nolock');   // test/dev hook: force drag-orbit only
let drag = null;
const camLocked = () => document.pointerLockElement === canvas;
function camHalt() {               // camera stops dead: no drag, no queued deltas
  drag = null; input.mouseDx = 0; input.mouseDy = 0;
}
addL(canvas, 'pointerdown', (e) => {
  if (state.paused) return;
  drag = { x: e.clientX, y: e.clientY };
  // gate 1: clicking the canvas during play grabs the pointer, so orbiting
  // needs NO held button. Drag-orbit stays as the fallback when lock is denied.
  if (state.started && !noLock && !camLocked() && canvas.requestPointerLock) {
    try {
      const r = canvas.requestPointerLock();
      if (r && typeof r.catch === 'function') r.catch(() => { /* denied: fallback */ });
    } catch (e2) { /* denied: fallback */ }
  }
});
addL(window, 'pointermove', (e) => {
  if (state.paused) { camHalt(); return; }
  if (camLocked()) {
    // locked: raw movement deltas orbit WITHOUT a held button (pointer lock)
    // browsers sometimes report one absurd jump while locked: skip it, or the view spins round
    if (Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return;
    input.mouseDx += e.movementX || 0;
    input.mouseDy += e.movementY || 0;
    drag = { x: e.clientX, y: e.clientY };  // keep in sync; clientX is frozen while locked
    return;
  }
  if (!drag) return;                       // no button held -> camera stays put
  input.mouseDx += e.clientX - drag.x; input.mouseDy += e.clientY - drag.y;
  drag = { x: e.clientX, y: e.clientY };
});
addL(window, 'pointerup', () => { drag = null; });
addL(window, 'pointercancel', () => { drag = null; });
// unlock (Escape / programmatic / lost) -> camera stops: clear drag AND deltas
let wantLock = false, hadMenu = false;      // the player looks around with a grabbed mouse; a menu was up last frame
addL(document, 'pointerlockchange', () => { if (camLocked()) wantLock = true; else camHalt(); });
// refused (Chrome says no for a second after Esc): the held button keeps turning the view, so drag stays
// a menu needs the cursor back, and closing it hands the mouse to the view again without another click
function cursorTick() {
  const hud = ctx.hud || {};
  const menu = state.paused || !!hud.bigMapOpen || !!(hud.shopIsOpen && hud.shopIsOpen()) || !!(ctx.phay && ctx.phay.busy && ctx.phay.busy()) ||
    document.body.classList.contains('st-ask') || addons.some((a) => a && a.isOpen === true);
  if (menu && camLocked()) { try { document.exitPointerLock(); } catch (e) { /* already free */ } }
  if (!menu && hadMenu && wantLock && !noLock && !camLocked() && canvas.requestPointerLock) {
    try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { /* the next click grabs it */ }); } catch (e) { /* same */ }
  }
  hadMenu = menu;
}
addL(window, 'blur', camHalt);   // window lost focus -> camera stops
addL(canvas, 'wheel', (e) => { ctx.zoom = clamp((ctx.zoom || 1) * (e.deltaY > 0 ? 1.1 : 0.9), 0.6, 2.2); }, { passive: true });

// ---------------- world modules ----------------
const ctx = { THREE, scene, camera, renderer, state, input, zoom: 1,
  city: null, traffic: null, weather: null, player: null, police: null,
  missions: null, hud: null, audio: null, demo: null, props: null, post: null,
  race: null, mmenu: null, addons: null, pace, gpuTimer: null };
// addons (src/addons/): self-contained features with a small hook API —
//   create(ctx) -> { key(e)?, start()?, update(h)?, frame(dt)? }
const addons = [];
ctx.addons = addons;
// night factor 0..1 for missions/HUD (lantern beacons etc.); fallback 1 = night-ish
Object.defineProperty(ctx, 'night', {
  get() { return ctx.weather && ctx.weather.night ? ctx.weather.night() : 1; },
});
ctx.lowfx = lowfx;
ctx.resize = () => resize();
addL(window, 'resize', resize);
addL(window, 'blur', () => { pace.away = true; });
addL(window, 'focus', () => { pace.away = false; pace.force = true; });
addL(document, 'visibilitychange', () => { pace.force = true; });
for (const ev of ['pointerdown', 'keydown', 'wheel', 'input'])   // anything a menu may answer with a new picture
  addL(window, ev, () => { pace.away = false; pace.wake = performance.now() + 400; }, { passive: true, capture: true });
if (!DUP) resize();

// loading-screen bridge (index.html defines window.__loader; Q1B mục 3).
// Every call is optional — tests/smokes may load main.js without index.html.
const lp = (p, vi, en) => { try { if (window.__loader && window.__loader.set) window.__loader.set(p, vi, en); } catch { /* loader absent */ } };
const lfail = (vi, en) => { try { if (window.__loader && window.__loader.fail) window.__loader.fail(vi, en); } catch { /* loader absent */ } };

async function boot() {
  lp(6, 'Đang khởi động…', 'Starting…');
  const [mCity, mWeather, mTraffic, mPlayer, mVeh, mPolice, mMis, mHud, mAudio,
    mDemo, mProps, mCrowd] =
    await Promise.all([
      mod('./world/20_city.js', 'city'), mod('./world/26_weather.js', 'weather'),
      mod('./world/25_traffic.js', 'traffic'), mod('./core/30_player.js', 'player'),
      mod('./core/32_vehicles.js', 'vehicles'), mod('./core/34_police.js', 'police'),
      mod('./core/40_missions.js', 'missions'), mod('./ui/50_hud.js', 'hud'),
      mod('./audio/60_audio.js', 'audio'),
      qs.has('demo') ? mod('./core/70_demo.js', 'demo') : Promise.resolve(null),
      mod('./world/27_props.js', 'props'), mod('./world/33_crowd.js', 'crowd'),
    ]);
  // core files missing (network/file error — mod() swallowed them): a white
  // screen is not an option, so fail the loader with a readable message + retry
  const missCore = [!mCity && 'city', !mPlayer && 'player', !mHud && 'hud',
    !mMis && 'missions'].filter(Boolean);
  if (missCore.length) {
    // LOI #39(a): nếu thiếu là do dependency chung bị Chromium đánh dấu lỗi
    // (bust URL không cứu nổi — chỉ reload tài liệu mới fetch lại), thử
    // auto-reload có giới hạn trước khi hiện màn fail.
    const vi = 'Thiếu file game chính: ' + missCore.join(', ') + ' — kiểm tra kết nối rồi thử lại.';
    const en = 'Missing core game files: ' + missCore.join(', ') + ' — check your connection and retry.';
    try {
      if (window.__loader && window.__loader.revive) { window.__loader.revive(vi, en); return; }
    } catch { /* loader absent — rơi xuống lfail */ }
    lfail(vi, en);
    return;
  }
  // VIEC code101: start every download boot() awaits later right here, so the
  // bytes land while the main thread is busy with buildCity instead of
  // serialising after it. Module eval is definitions-only (RNG-safe); every
  // create()/build call stays at its original position and order below.
  // charlib: 35_chars.js is already evaluated (static dep of 33_crowd.js in the
  // core Promise.all above), so this await resolves in a microtask — calling
  // loadCharLib HERE kicks the ~3.3 MB GLB fetches before buildCity blocks the
  // main thread (a .then() continuation would be queued behind it). Parse and
  // retarget still run after buildCity (see the await below).
  const mChars = await mod('./world/35_chars.js', 'chars');
  let libP = mChars
    ? mChars.loadCharLib(THREE).catch((e) => { console.warn('charlib load failed', e); return null; })
    : Promise.resolve(null);
  // mục 4: libP không bao giờ reject/treo vô hạn — quá 12 s coi như hỏng
  // (mạng chậm) để boot không mắc kẹt ở await này.
  libP = Promise.race([libP, new Promise((r) => setTimeout(() => r(null), 12000))]);
  const preFleet = osmMode ? Promise.resolve(null) : mod('./world/37_scootfleet.js', 'scootfleet');
  const prePost = lowfx ? Promise.resolve(null) : mod('./fx/28_post.js', 'post');
  const preRace = osmMode ? Promise.resolve(null) : mod('./core/38_race.js', 'race');
  const preMmenu = mod('./ui/51_mmenu.js', 'mmenu');
  const preAddonsP = (async () => {
    try {
      const mA = await import('./addons/index.js');
      // coordinate-bound addons (hand-placed coords / hand-city layout) — off under ?map=osm
      const osmOff = new Set(['boats', 'pursuit', 'metro', 'dressing', 'festival', 'life', 'streetnames']);
      const mods = await Promise.all(mA.ADDONS.map((name) =>
        (osmMode && osmOff.has(name)) ? Promise.resolve(null)
          : mod(`./addons/${name}.js`, 'addon:' + name, 20000)));
      return { mA, mods };
    } catch (e) { console.warn('[main] addon prefetch off:', e.message); return null; }
  })();
  // HDRI + PMREM now instead of at the old post-addons spot: a warming fetch()
  // did NOT share RGBELoader's cache entry (smoke test: HDRI downloaded twice),
  // so call loadEnv itself. Env lands mid-loader instead of mid-intro and PBR
  // materials compile once with IBL — no recompile wave after the click.
  // applyEnvIntensity is null-guarded and runs every frame anyway.
  loadEnv();
  lp(30, 'Đang dựng phố Hà Nội…', 'Building Hanoi…');
  if (osmMode) {
    try {
      const mOsm = await import('./world/osm_city.js');
      ctx.city = await mOsm.buildOsmCity(THREE, { rng: mulberry32(7) });
      scene.add(ctx.city.group);
    } catch (e) { console.warn('[main] OSM city off:', e.message); }
  }
  if (!ctx.city && mCity) { ctx.city = mCity.buildCity(THREE, { rng: mulberry32(7), lowfx }); scene.add(ctx.city.group); }
  if (!ctx.city) {
    lfail('Không dựng được thành phố — thử lại giúp mình nhé.',
      'The city failed to build — please retry.');
    return;
  }
  lp(45, 'Đang dựng nhân vật và xe cộ…', 'Placing citizens and vehicles…');
  if (mWeather) ctx.weather = mWeather.buildWeather(THREE, scene, { camera, city: ctx.city });
  if (mProps && ctx.city && !osmMode) {
    ctx.props = mProps.buildProps(THREE, ctx.city, {});
    scene.add(ctx.props.group);
  }
  // round 4: CC0 character library (Quaternius GLB + UAL retargeted anims).
  // VIEC code101 lượt 2 mục 4: cửa sổ 300 ms trước đây luôn thua (GLB parse
  // chạy trên main thread, không bao giờ xong trước buildCity) nên đám đông
  // hộp màu LUÔN hiện rồi mới đổi — cấm. Giờ chờ libP thật: thư viện về
  // trước khi người chơi bấm được nút nào (ready chỉ bật sau) nên crowd
  // người thật là crowd duy nhất từng được vẽ. mạng hỏng/chậm -> libP trả
  // null: loadCharLib bắt lỗi và trả null ngay khi fetch/parse hỏng —
  // không bao giờ treo mãi màn loader.
  const lib = await libP;
  if (mChars && !lib && libP) {
    // LOI #46: thử lại nguyên thư viện đúng một lần, muộn 12 s, khi main
    // thread đã thoát các khung parse GLB đầu.
    setTimeout(() => {
      mChars.loadCharLib(THREE).then((l3) => { if (l3) upgradeChars(l3, mCrowd); }, () => {});
    }, 12000);
  }
  lp(60, 'Đang thả xe máy ra đường…', 'Building traffic…');
  // pedestrians + motorbike swarm + sidewalk clutter (round-3 BỔ SUNG)
  if (mCrowd && ctx.city && !osmMode) {
    ctx.crowd = mCrowd.buildCrowd(THREE, ctx.city, { lowfx });
    scene.add(ctx.crowd.group);
  }
  // round 4 §2: near-detail scooters with real CC0 riders around the lake
  if (!osmMode) try {
    const mFleet = await preFleet;
    if (mFleet) {
      ctx.fleet = mFleet.buildScootFleet(THREE, {});
      scene.add(ctx.fleet.group);
    }
  } catch (e) { console.warn('[main] scooter fleet off:', e.message); }
  // post-processing (skipped on lowfx); failure degrades to direct rendering
  if (!lowfx) {
    try {
      const mPost = await prePost;
      if (mPost) ctx.post = mPost.buildPost(THREE, renderer, scene, camera);
    } catch (e) { console.warn('[main] post-processing off:', e.message); }
  }
  // traffic + player groups are world-space: without scene.add they never render
  if (mTraffic && ctx.city) {
    // lowfx: ~55% fewer ambient vehicles/peds (traffic is ~178k tris at the
    // perf.py probe point) — the roads stay alive, the count drops
    ctx.traffic = mTraffic.buildTraffic(THREE, ctx.city, lowfx
      ? { scooters: 130, cars: 30, buses: 6, cyclos: 8, peds: 75, vendors: 14 }
      : {});
    scene.add(ctx.traffic.group);
  }
  if (mPlayer && ctx.city) {
    ctx.player = mPlayer.createPlayer(THREE, ctx.city, {});
    scene.add(ctx.player.group);
  }
  if (mVeh) {
    ctx.vehicleTypes = mVeh.buildVehicleTypes(THREE);
    if (ctx.city && mVeh.setVehicleWorld) mVeh.setVehicleWorld(ctx.city);
  }
  if (mPolice && ctx.city) ctx.police = mPolice.createPolice(THREE, ctx.city, {});
  lp(75, 'Đang bật đèn đường…', 'Waking the HUD…');
  if (mHud) { ctx.hud = mHud.createHUD(ctx); ctx.hud.mount(uiRoot);
    ctx.hud.showTitle(() => startGame()); }
  // missions run under ?map=osm too: they read city.pois (oq/turtle/tayLake/
  // longBien/baDinh/trainSt/lanterns/marketSpots + roads.rings), all derived
  // from real OSM places in build.mjs — see QWEN_DONE_osm.txt for the rest
  if (mMis) ctx.missions = mMis.createMissions(ctx);
  if (mAudio) ctx.audio = mAudio.createAudio();
  if (mDemo) ctx.demo = mDemo.createDemo(ctx);
  if (ctx.missions && ctx.missions.load) ctx.missions.load();
  // race mode (batch 2026-12-09): created last so player/hud/audio ctx are live
  if (!osmMode) try {
    const mRace = await preRace;
    if (mRace && mRace.createRace) ctx.race = mRace.createRace(ctx);
  } catch (e) { console.warn('[main] race mode off:', e.message); }
  // mission menu (story batch 2026-12-09): DOM overlay, self-pausing; needs ctx.missions + hud
  // (pure DOM, no coordinates — also runs under ?map=osm)
  try {
    const mMM = await preMmenu;
    if (mMM && mMM.createMissionMenu) ctx.mmenu = mMM.createMissionMenu(ctx);
  } catch (e) { console.warn('[main] mission menu off:', e.message); }
  lp(85, 'Đang bày hàng quán ra vỉa hè…', 'Loading modules…');
  try {
    // Q4 item 8: parallel fetch, create() in the original order. VIEC code101:
    // the fetch moved to preAddonsP at boot start (whole addon batch + story
    // chain now overlaps buildCity); only the pure-CPU create() loop stays here.
    const pre = await preAddonsP;
    if (pre) {
      pre.mA.ADDONS.forEach((name, i) => {
        const m = pre.mods[i];
        if (!m) return;
        try {
          const a = m.create(ctx);
          if (a) { a.id = a.id || name; addons.push(a); }
        } catch (e) { console.warn('[main] addon off:', name, '-', e.message); }
      });
      // LOI #39: nhịp cho stall watchdog — vòng create() addon là CPU thuần,
      // không có resource nào hoàn tất để reset watchdog 20s.
      lp(90, 'Đang chuẩn bị…', 'Preparing…');
    }
    // code120: street dressing with the original CC-BY models — loads nothing
    // at boot; 41_muon.js downloads a kind only near the player, in game
    try {
      const mMuon = await mod('./world/41_muon.js', 'muon');
      if (mMuon && mMuon.createMuon) {
        const a = mMuon.createMuon(ctx);
        // id 'muon' is already taken by addons/muon_dia_danh.js (map labels),
        // so the street dressing registers as 'muon_do' — nothing may find the
        // wrong one by id.
        if (a) { a.id = 'muon_do'; addons.push(a); }
      }
    } catch (e) { console.warn('[main] muon off:', e.message); }
  } catch (e) { console.warn('[main] addons off:', e.message); }
  // shadows + sky-based environment map
  shadowize(ctx.city && ctx.city.group);
  shadowize(ctx.traffic && ctx.traffic.group);
  shadowize(ctx.player && ctx.player.group);
  shadowize(ctx.police && ctx.police.group);
  shadowize(ctx.props && ctx.props.group);
  // crowd đã có người thật từ buildCrowd(opts.lib) ở trên (mục 4) — không còn
  // hộp màu để nâng cấp; nếu lib hỏng thì buildCrowd trả crowd hộp màu và
  // retry 12 s phía trên sẽ upgradeChars khi có hàng.
  // loadEnv() moved to the prefetch block at boot start (VIEC code101)
  loadSave();
  // VIEC code101 lượt 2 mục 1: flush shader thật trước khi nút hiện (xem
  // warmShaders) — cú click BẮT ĐẦU không còn trả giá compile đồng loạt.
  await warmShaders();
  window.GH = ctx;
  window.ghStart = startGame;
  lp(98, 'Sắp xong…', 'Almost there…');
  // hide the loader BEFORE ready flips: harnesses (tools/studio/lib.py) poll
  // window.ready and click immediately — a still-visible overlay would eat taps
  try { if (window.__loader && window.__loader.done) window.__loader.done(); } catch { /* loader absent */ }
  window.ready = true;
}

function startGame() {
  if (state.started) return;
  state.started = true;
  if (ctx.audio) ctx.audio.start();
  if (ctx.hud) ctx.hud.visible(true);
  // ghStart()/programmatic start must also dismiss the title overlay
  // (the BẮT ĐẦU button hides it in hud.js, but headless tests call ghStart).
  if (ctx.hud && ctx.hud.hideTitle) ctx.hud.hideTitle();
  const p = ctx.city && ctx.city.pois ? ctx.city.pois.start : { x: 340, z: -120, heading: 0 };
  if (ctx.player) {
    ctx.player.teleport(p.x, p.z, p.heading);
    if (ctx.vehicleTypes) {
      const v = ctx.vehicleTypes.scooter({ x: p.x + 1.2, z: p.z, heading: p.heading });
      ctx.player.attachVehicle(v, { keepCam: true });   // LOI #70: spawn mount keeps the init orbit view (perf gate calibrated against it)
      ctx.startVehicle = v;   // the player's own scooter (addons may dismount before start())
    }
  }
  if (duoPose && ctx.player) {   // LOI #31: migrated duo save -> Minh's spot/health (teleport moves the attached bike along)
    ctx.player.teleport(duoPose.x, duoPose.z, duoPose.heading);
    ctx.player.state.health = duoPose.health;
    ctx.player.state._prevHp = duoPose.health;
    duoPose = null;
  }
  if (qs.has('demo') && ctx.demo) ctx.demo.reset();
  for (const a of addons) if (a.start) a.start();
  // menu-only missions (user 2026-12-09): tell the player once that the L
  // board is the ONLY way to start a mission (beacons are hints now).
  if (ctx.hud && ctx.hud.toast) ctx.hud.toast(
    'Nhấn L — BẢNG NHIỆM VỤ: chọn nhiệm vụ để bắt đầu',
    'Press L — mission board: pick a mission to start it', '#ffd54a');
}

// ---------------- street shop (user 2026-12-09: "có tiền thì mua được gì") ----
const SHOP_ITEMS = [
  { id: 'rice', vi: 'Cơm tấm', en: 'Rice plate (+40 HP)', cost: 25000 },
  { id: 'nuoc', vi: 'Nước dừa', en: 'Coconut water (+12 HP)', cost: 10000 },
  { id: 'gay', vi: 'Gậy tre', en: 'Bamboo stick — melee reach ×2, loot ×2', cost: 120000, once: 'weapon' },
  { id: 'mu', vi: 'Mũ bảo hiểm', en: 'Helmet — crash damage −40%', cost: 80000, once: 'helmet' },
];
function toggleShop() {
  if (!ctx.hud) return;
  if (ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) { ctx.hud.shopClose(); return; }
  const ps = ctx.player ? ctx.player.state : null;
  const vend = (ctx.traffic && ctx.traffic.vendors) || [];
  let near = false;
  if (ps) for (const v of vend) {
    const dx = v.x - ps.x, dz = v.z - ps.z;
    if (dx * dx + dz * dz < 16) { near = true; break; }        // within 4 m
  }
  if (!near) {
    if (ctx.hud.toast) ctx.hud.toast('Không có hàng ăn gần đây (chợ và tiệm thì bấm B)', 'No food stall nearby (markets and shops: press B)');
    return;
  }
  ctx.hud.shopOpen(SHOP_ITEMS, buyItem);
}
function buyItem(item) {
  const ps = ctx.player ? ctx.player.state : null;
  if (!ps || !ctx.hud) return;
  if (item.once === 'weapon' && ps.weapon) { ctx.hud.toast('Đã có gậy rồi', 'You already carry the stick'); return; }
  if (item.once === 'helmet' && ps.helmet) { ctx.hud.toast('Đã đội mũ rồi', 'You already wear a helmet'); return; }
  if ((ps.money || 0) < item.cost) { ctx.hud.toast('Không đủ tiền!', 'Not enough money!', '#ff5544'); return; }
  // VIEC code73 #4: street-shop food follows the menu rule — hp + belly +
  // stamina all full means no sale and no charge (gear is never "full")
  if (item.id === 'rice' || item.id === 'nuoc') {
    // VIEC 2026-12-28: no stMax ceiling any more — "full" means 100 on all bars
    if ((ps.health || 0) >= 99.5 && (ps.fed || 0) >= 99.5 && (ps.stamina || 0) >= 99.5) {
      ctx.hud.toast('No căng rồi, ăn nữa là lăn về nhà đấy.', 'Too full — one more bite and you will have to roll home.', '#ffb35c');
      return;
    }
  }
  ps.money -= item.cost;
  if (item.id === 'rice' || item.id === 'nuoc') {
    // VIEC code73 #5c: rice/water lift the belly too (was HP only, so a
    // hunger-starved wallet could buy food and stay starving)
    const hp = item.id === 'rice' ? 40 : 12, h0 = ps.health || 0;
    ps.health = Math.min(100, h0 + hp);
    ps.fed = Math.min(100, (typeof ps.fed === 'number' ? ps.fed : h0) + hp);
  }
  else if (item.id === 'gay') ps.weapon = 'stick';
  else if (item.id === 'mu') ps.helmet = true;
  ctx.hud.toast('Đã mua: ' + item.vi, 'Bought: ' + item.en, '#8f8');
}

// ---------------- save ----------------
const SAVE_KEY = 'hanoi36_save';
const DUO_KEY = 'hanoi36_duo';       // legacy two-character save of duo.js (removed, LOI #31)
let duoPose = null;                  // Minh's saved spot/health from a migrated duo save
// One-time migration of removed duo.js saves: both wallets merge into Minh's
// hanoi36_save EXACTLY ONCE (the key is deleted before anything else can
// fail), then the game is Minh-only again. hanoi36_save never held positions,
// so the duo record is the only copy of Minh's spot/health — startGame()
// replays it. Corrupt duo data is dropped without touching money.
function migrateDuoSave() {
  let raw;
  try { raw = localStorage.getItem(DUO_KEY); } catch { return null; }
  if (raw == null) return null;
  try { localStorage.removeItem(DUO_KEY); } catch { /* key stays; merge may repeat */ }
  let sv = null;
  try { sv = JSON.parse(raw) || null; } catch { return null; }
  if (!sv || typeof sv !== 'object' || !sv.chars) return null;
  const wallet = (c) => (c && Number.isFinite(c.money) && c.money > 0) ? Math.round(c.money) : 0;
  const act = sv.active === 'lan' ? 'lan' : 'minh';
  const oth = act === 'lan' ? 'minh' : 'lan';
  // the ACTIVE wallet lives in hanoi36_save (duo.js rewrote both keys in step
  // at every switch); the inactive wallet only exists in the duo record.
  let main = {};
  try { main = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') || {}; } catch { main = {}; }
  if (!main || typeof main !== 'object' || Array.isArray(main)) main = {};
  const actMoney = Number.isFinite(main.money) ? Math.max(0, Math.round(main.money)) : wallet(sv.chars[act]);
  const total = actMoney + wallet(sv.chars[oth]);
  main.money = total;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(main)); } catch { /* private mode: loadSave still applies total */ }
  const m = sv.chars.minh;
  if (m && Number.isFinite(m.x) && Number.isFinite(m.z)) {
    duoPose = { x: m.x, z: m.z, heading: Number.isFinite(m.heading) ? m.heading : 0,
      health: (Number.isFinite(m.health) && m.health > 0) ? Math.min(100, Math.round(m.health)) : 100 };
  }
  return { money: total };
}
function loadSave() {
  const mig = migrateDuoSave();      // LOI #31: Lan is no longer playable
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && ctx.player) {
      ctx.player.state.money = mig ? mig.money : (Number.isFinite(s.money) ? s.money : 0); state.lang = s.lang || 'vi';
      ctx.player.state.weapon = s.weapon || null;      // shop items persist
      ctx.player.state.helmet = !!s.helmet;
    } else if (mig && ctx.player) {
      ctx.player.state.money = mig.money;              // no main save: merged wallets still land
    }
    if (s && state.lang !== 'vi' && ctx.hud) ctx.hud.setLang(state.lang);
  } catch { /* fresh start */ }
}
function saveGame() {
  try {
    const money = ctx.player ? ctx.player.state.money : 0;
    const psv = ctx.player ? ctx.player.state : null;
    const m = ctx.missions;
    let done = [];
    if (m) done = typeof m.doneIds === 'function' ? m.doneIds() : (m.doneIds || m.completed || []);
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      money, done, lang: state.lang, muted: state.muted,
      weapon: psv ? (psv.weapon || null) : null, helmet: !!(psv && psv.helmet),
    }));
  } catch { /* private mode */ }
}
if (!DUP) setInterval(() => { if (state.started) saveGame(); }, 10000);
addL(window, 'visibilitychange', () => { if (state.started) saveGame(); });

// ---------------- loop ----------------
const H = 1 / 60;
let acc = 0, last = performance.now();
function step(h) {
  state.t += h;
  state.dayT += h / TUN.dayLen * (state.clockRate || 1);      // story jobs with a set hour slow the clock
  // count whole days so the weather gets a running clock (its rain schedule
  // is rolled per day; a clock that wraps daily replays the same day forever)
  if (state.dayT >= 1) { state.dayT -= 1; state.dayN = (state.dayN || 0) + 1; }
  const tTouch = ctx.hud && ctx.hud.touchState;
  // touch buttons override ONLY the keys actually held: tState is always an
  // all-zero object, so a plain {...input, ...tState} spread killed keyboard
  // input on desktop (found by playtest 2026-12-09)
  let i = input;
  if (tTouch) {
    for (const k in input) _icopy[k] = input[k];
    for (const k in tTouch) if (tTouch[k]) _icopy[k] = tTouch[k];
    i = _icopy;
  }
  // weather phase is driven by dayT (0 sunrise .25 noon .5 sunset .75 midnight)
  if (ctx.weather) ctx.weather.update(h, ((state.dayN || 0) + state.dayT) * TUN.dayLen, state.dayT);
  applyEnvIntensity();   // BUG#1: was load-time only — day HDRI stayed lit through the night
  if (ctx.traffic) ctx.traffic.update(h, ctx, ctx.player ? ctx.player.state : null);
  if (ctx.player) ctx.player.update(h, i, ctx);
  input.enterTap = 0;   // a press lives one step: the player may have read the copy, not the real input
  // player.update CONSUMES (zeroes) mouseDx/mouseDy on the object it receives.
  // When the touch UI forces a copy (tState exists on desktop too!), the real
  // input kept its deltas forever and every substep re-applied the whole
  // history -> camera spun round and round ("di chuột bị quay vòng vòng",
  // user report 2026-12-09). Write the consumption back to the real input.
  if (i !== input) { input.mouseDx = i.mouseDx; input.mouseDy = i.mouseDy; }
  if (ctx.police) ctx.police.update(h, ctx, ctx.player ? ctx.player.state : null);
  if (ctx.missions) ctx.missions.update(h);
  if (ctx.city) ctx.city.update(h, state.t, camera.position);
  if (ctx.crowd) ctx.crowd.update(h, ctx);
  if (ctx.fleet) ctx.fleet.update(h, camera.position);   // camPos: fleet distance cull
  if (ctx.race) ctx.race.update(h);
  if (ctx.props) ctx.props.update(h, ctx);
  if (ctx.demo) ctx.demo.update(h, ctx.player, ctx);
  for (const a of addons) if (a.update) a.update(h);
  if (ctx.player && ctx.player.state.onFoot === false) {
    const v = ctx.player.state.vehicle;
    if (v && ctx.audio) ctx.audio.engine(v.type, v.state ? v.state.speed : 0, i.f || 0);
  } else if (ctx.audio) ctx.audio.stopEngine();
}
// ---------------- render interpolation (Q4 item 6) ----------------
// Physics stays fixed 60 Hz; rendering interpolates between the last two
// steps so 120/144 Hz displays and hitches stop strobing the player, the
// ridden vehicle, police chasers and instanced traffic. Gaffer "Fix Your
// Timestep": render at p0+(p1-p0)*alpha, alpha = leftover accumulator / H.
// Headless harnesses (__step/__demoStep only, never frame()) never touch
// this: traffic keeps renderAlpha=1 and the camera reads state.x/z because
// rx/rz stay undefined there.
const irp = [];
const irpWant = [];
const IRP_EMPTY = [];
// swap-in for quaternion._onChangeCallback: silences three.js's automatic
// rotation.x/y/z re-derivation around render-only quaternion writes
const IRP_NOOP = () => {};
let irpVeh = null;
function irpAdd(o) {
  const e = {
    o,
    p0: new THREE.Vector3(), p1: new THREE.Vector3(),
    q0: new THREE.Quaternion(), q1: new THREE.Quaternion(),
    r1: new THREE.Euler(),
  };
  e.p0.copy(o.position); e.p1.copy(o.position);
  e.q0.copy(o.quaternion); e.q1.copy(o.quaternion); e.r1.copy(o.rotation);
  irp.push(e);
}
function irpSync() {
  const pl = ctx.player;
  if (!pl) return;
  irpWant.length = 0;
  if (pl.group) irpWant.push(pl.group);
  const vs = (pl.state && !pl.state.onFoot && pl.state.vehicle) ? pl.state.vehicle : null;
  if (vs && vs.group && vs.group.isObject3D) irpWant.push(vs.group);
  // hired bike carrying the player: unsmoothed it shook against the smooth camera
  if (ctx.rideGroup && ctx.rideGroup.isObject3D && ctx.rideGroup !== (vs && vs.group)) irpWant.push(ctx.rideGroup);
  const ch = (ctx.police && ctx.police._chasers) || IRP_EMPTY;
  for (let i = 0; i < ch.length; i++) {
    const g = ch[i] && ch[i].group;
    if (g && g.isObject3D) irpWant.push(g);
  }
  irpVeh = null;
  for (let i = irp.length - 1; i >= 0; i--) { // drop entries no longer wanted
    const e = irp[i];
    let keep = false;
    for (let j = 0; j < irpWant.length; j++) {
      if (irpWant[j] === e.o) {
        keep = true;
        if (vs && e.o === vs.group) irpVeh = e;
        break;
      }
    }
    if (!keep) irp.splice(i, 1);
  }
  for (let j = 0; j < irpWant.length; j++) { // add missing; p0=p1=current so
    let found = false;                       // a fresh entry never smears
    for (let i = 0; i < irp.length; i++) if (irp[i].o === irpWant[j]) { found = true; break; }
    if (!found) irpAdd(irpWant[j]);
  }
}
// Put the physics pose back right after rendering, so nothing outside the
// renderer ever sees the interpolated one. Restore through Euler, never the
// quaternion: writing a quaternion makes three.js re-derive rotation.x/y/z,
// and past 90 degrees of yaw that yields x = z = PI. Vehicles then write only
// rotation.y on top of it and tumble end over end. The Euler copy re-derives
// the quaternion through onRotationChange, but that only approximates the
// pose while rotation.x/y/z lag it (the rider group is quaternion-driven
// while mounted, its Euler left stale), so q1 is written straight after with
// the callback suppressed: the restored pose is then exactly what step() left,
// and irpSnapPrev can never capture a re-derived one as the next q0.
function irpRestore() {
  for (let i = 0; i < irp.length; i++) {
    const e = irp[i];
    e.o.position.copy(e.p1); e.o.rotation.copy(e.r1);
    const q = e.o.quaternion, cb = q._onChangeCallback;
    q._onChangeCallback = IRP_NOOP;
    q.copy(e.q1);
    q._onChangeCallback = cb;
  }
}
function irpAdopt() { // a pose written between frames (respawn, mount) snaps
  for (let i = 0; i < irp.length; i++) {
    const e = irp[i], o = e.o;
    if (o.position.equals(e.p1) && o.rotation.equals(e.r1)) continue;
    e.p0.copy(o.position); e.p1.copy(o.position);
    e.q0.copy(o.quaternion); e.q1.copy(o.quaternion); e.r1.copy(o.rotation);
  }
}
function irpSnapPrev() {
  for (let i = 0; i < irp.length; i++) {
    const e = irp[i];
    e.p0.copy(e.o.position); e.q0.copy(e.o.quaternion);
  }
}
function irpSnapCur() {
  for (let i = 0; i < irp.length; i++) {
    const e = irp[i];
    e.p1.copy(e.o.position); e.q1.copy(e.o.quaternion); e.r1.copy(e.o.rotation);
  }
}
function irpApply(a) {
  for (let i = 0; i < irp.length; i++) {
    const e = irp[i];
    // teleport guard: max legit per-step motion is ~0.42 m (25 m/s vehicle);
    // a >5 m jump is a teleport/respawn -> snap, never smear across the map
    if (e.p0.distanceToSquared(e.p1) > 25) e.o.position.copy(e.p1);
    else e.o.position.lerpVectors(e.p0, e.p1, a);
    // same for heading: > ~57 degrees in one 1/60 s step is a respawn, not a turn
    // The interpolation is render-only (irpRestore rewrites the exact pose at
    // frame end), and the quaternion write fires onQuaternionChange, which
    // re-derives rotation.x/y/z -- x = z = PI past 90 degrees of yaw. Suppress
    // the callback so nothing in the render window (addons, camera, QA probes)
    // ever sees a poisoned Euler: one that survived to the next frame would be
    // laundered into r1 by irpAdopt and mirror every rotation.y write on top.
    const q = e.o.quaternion, qcb = q._onChangeCallback;
    q._onChangeCallback = IRP_NOOP;
    if (Math.abs(e.q0.dot(e.q1)) < 0.88) q.copy(e.q1);
    else q.slerpQuaternions(e.q0, e.q1, a);
    q._onChangeCallback = qcb;
  }
  const pl = ctx.player;
  if (pl && pl.state) {
    // camera reads rx/rz (30_player.js) so it rides the SAME smoothed anchor
    // as the mesh: vehicle group while riding, body group on foot (both are
    // written absolutely per step, so x/z equals physics state exactly)
    const g = (irpVeh && !pl.state.onFoot) ? irpVeh.o : pl.group;
    pl.state.rx = g.position.x;
    pl.state.rz = g.position.z;
  }
}
function loop(now) {
  requestAnimationFrame(loop);
  cursorTick();
  // window.__run === false: the test harness hands out ticks one by one, each must count
  if (window.__run === false || paceDue(now)) frame(now);
}
function frame(now) {
  // dt >= 0 always: `now` may come from a different timebase than the previous
  // call (test harnesses drive frame() with a fake clock that drifts against
  // the real rAF clock). A backward jump made dt negative and `acc` negative,
  // freezing substeps while irpApply(alpha<0) extrapolated meshes BACKWARDS --
  // LOI #34: vehicle mesh 8-18 m from state for ~1 s after a bust/crash, with
  // the camera anchor (rx/rz) smeared along and streaming storms behind it.
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  // VIEC code50 #2: the big map covers the whole screen — freeze the sim while
  // it is open so a driven vehicle cannot keep racing into things; restore the
  // pause state when it closes (any path: M, Escape, click, title screen).
  const mapOpen = !!(ctx.hud && ctx.hud.bigMapOpen);
  if (mapOpen && state.started && !state.paused && !mapPaused) { state.paused = true; mapPaused = true; }
  else if (mapPaused && !mapOpen) { state.paused = false; mapPaused = false; }
  // `ran` snapshots the pause state: a story beat can flip state.paused to
  // true mid-step (dialog), and irpRestore used to re-check it at frame end --
  // the interpolated pose then stranded on the mesh and irpAdopt laundered it
  // into r1 next frame. Apply and restore must pair on the same frame.
  feedHeld();
  const ran = !state.paused;
  if (ran) {
    irpSync();
    irpAdopt();
    acc += dt;
    let n = 0;
    while (acc >= H && n < 4) {
      irpSnapPrev();             // p0 = physics pose before this substep
      step(H);
      acc -= H; n++;
    }
    // was `if (n === 4) acc = 0` -- overload frames threw the whole leftover
    // away (probe 2026-12-22: 250 ms hitches simulated 2.32 s of 3.50 s wall,
    // ratio 0.662). Now the debt is capped at one step and repaid next frame.
    if (acc > H) acc = H;
    if (n > 0) irpSnapCur();
    const alpha = Math.min(1, acc / H);
    irpApply(alpha);
    if (ctx.traffic && ctx.traffic.write) {
      ctx.traffic.write(ctx.player ? ctx.player.state : null, alpha);
    }
  }
  if (ctx.freeCam && ctx.freeCam.p && ctx.freeCam.l) { // cinematic override for shots/capture
    camera.position.set(ctx.freeCam.p[0], ctx.freeCam.p[1], ctx.freeCam.p[2]);
    camera.lookAt(ctx.freeCam.l[0], ctx.freeCam.l[1], ctx.freeCam.l[2]);
  } else if (ctx.player) {
    const c = ctx.player.camera;
    if (c && typeof c.update === 'function') c.update(camera, dt);
    else if (typeof c === 'function') c(camera, dt);
  }
  // dt=0 refresh: re-aim sun/sky at the CURRENT camera even while paused
  // (shots freeze the sim; without this the shadow box lags one camera behind)
  if (ctx.weather) ctx.weather.update(0, ((state.dayN || 0) + state.dayT) * TUN.dayLen, state.dayT);
  applyEnvIntensity();
  envStandInTick(dt);
  // paused: nobody feeds the engine sound any more, it would howl on at its last revs
  if (!ran && ctx.audio && ctx.audio.stopEngine) ctx.audio.stopEngine();
  // B7: mission mini-games stand still while the game is paused. Everything else keeps
  // its frame: phone, radio, engine hum and sirens hide or mute themselves in there.
  for (const a of addons) if (a.frame && (ran || !a.minigame)) a.frame(dt);
  // cam_do: single LAST arm/grip pass right before draw — after every addon
  // frame/tick and after the mixer, so mission code cannot override it.
  camDoTick();
  if (paceDraw(now)) {
    pace.drawn++;
    if (ctx.gpuTimer) ctx.gpuTimer.begin();
    if (ctx.post && ctx.post.enabled) ctx.post.render();
    else renderer.render(scene, camera);
    if (ctx.gpuTimer) ctx.gpuTimer.end();
  }
  if (ran) irpRestore();
}
if (!DUP) requestAnimationFrame(loop);

// ---------------- capture hook (gameplay.mp4) ----------------
// Q1C: thế hệ DUP không được ghi đè hook của thế hệ đang chạy.
if (!DUP) {
window.__captureRaw = () => {
  if (ctx.post && ctx.post.enabled) ctx.post.render();
  else renderer.render(scene, camera);
  const gl = renderer.getContext();
  const w = renderer.domElement.width, h = renderer.domElement.height;
  const buf = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  // readPixels fills rows bottom-to-top; flip Y here or the video comes out
  // upside down (page.screenshot() in shots.py does not have this problem).
  const rgb = new Uint8Array(w * h * 3);
  const rowBytes = w * 4;
  for (let y = 0; y < h; y++) {
    let s = (h - 1 - y) * rowBytes, d = y * w * 3;
    for (let x = 0; x < w; x++) {
      rgb[d] = buf[s]; rgb[d + 1] = buf[s + 1]; rgb[d + 2] = buf[s + 2];
      s += 4; d += 3;
    }
  }
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < rgb.length; i += CH) s += String.fromCharCode.apply(null, rgb.subarray(i, i + CH));
  return { w, h, b64: btoa(s) };
};
window.__demoStep = (dt) => { // advance demo sim without rAF (capture mode)
  let n = Math.max(1, Math.round(dt / H));
  while (n-- > 0) step(H);
};

// Hook test native (Q1C mục 5): bản đóng gói không còn file riêng để lib.py
// Fetch interception nối vào — mission.py/spin.py dùng thẳng ba hook dưới đây.
// Khi chạy repo, bản lib.py chèn thêm sẽ trùng giá trị, vô hại.
window.__step = step;
window.__frame = frame;
window.__loop = loop;   // the paced browser loop (tools/studio/gpucost.py)
window.__render = () => { ctx.zoom = ctx.zoom; frame(performance.now()); };
window.__camDoReg = camDoReg;   // studio: bản ghi cam_do đang sống
}

// a boot() rejection (missing/corrupt core file, WebGL context failure) must
// never leave a blank page: the loader shows the reason + a retry button
if (!DUP) boot().catch((e) => {
  console.error('[main] boot failed:', e);
  lfail('Không vào được game — ' + ((e && e.message) || 'lỗi không xác định') + '. Thử lại giúp mình nhé.',
    'The game failed to start — ' + ((e && e.message) || 'unknown error') + '. Please retry.');
});