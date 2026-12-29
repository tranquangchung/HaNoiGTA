// perf.js — graphics quality presets, the Auto tuner and an FPS overlay.
//   F3  toggle the performance overlay (fps, frame time, GPU time, draw calls, triangles)
//   F4  cycle quality: Auto -> Low -> Medium -> High (saved in localStorage)
// Auto is the "cool" setting. Holding 60 fps is not enough: a card that needs its
// full 16 ms for that runs at 100 % and spins the fan up. Auto therefore starts
// light and keeps the GPU busy for less than half of each frame. It measures that
// with a GPU timer query where the browser has one (Chrome, Edge); elsewhere it
// only reacts to missed frames. Steps down: resolution, then shadows, bloom and
// post-processing. It climbs back with exponentially longer clean streaks, so a
// machine sitting on a boundary never pulses up and down forever.
const SAVE_KEY = 'hanoi36_gfx', FPS_KEY = 'hanoi36_fps';
const ORDER = ['auto', 'low', 'med', 'high'];
const NAMES = {
  auto: ['TỰ ĐỘNG (MÁT MÁY)', 'Auto (cool)'], low: ['THẤP', 'Low'], med: ['TRUNG BÌNH', 'Medium'], high: ['CAO (NÓNG MÁY)', 'High (runs hot)'],
};
// share of a frame the GPU may be busy in Auto: above HOT step down, below COOL step up
const HOT = 0.5, COOL = 0.28;
const AUTO_MIN = 0.6, AUTO_PIXELS = 2.4e6;   // Auto never draws more than ~1080p plus a bit

export function create(ctx) {
  const { renderer } = ctx;
  const dpr = window.devicePixelRatio || 1;
  const PRESETS = {
    low:  { pr: () => Math.min(0.75, dpr), post: null,   shadow: 0,    every: 1 },
    med:  { pr: () => Math.min(1.0, dpr),  post: 'lean', shadow: 2048, every: 2, half: 55, ahead: 32 },
    auto: { pr: () => autoTop(),           post: 'lean', shadow: 2048, every: 2, half: 55, ahead: 32 },
    // the old look: ambient occlusion, god rays, SMAA, big shadow map, sharper than 1:1 on dense screens
    high: { pr: () => Math.min(1.5, dpr),  post: 'full', shadow: 4096, every: 2, half: 80, ahead: 0 },
  };
  const autoTop = () => Math.min(1, dpr, Math.sqrt(AUTO_PIXELS / Math.max(1, window.innerWidth * window.innerHeight)));
  // A weak machine (software GL, old integrated GPU, little RAM) must not watch the
  // auto tuner climb in front of the player: it starts at Low instead. An explicit
  // saved choice (F4 or Settings) always wins over the boot guess.
  function weakGPU() {
    try {
      const gl = renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const n = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(n)) return true;
      if (/GMA|i915/i.test(n) || /intel.*\(r\)? ?(hd|uhd) graphics/i.test(n)) return true;
    } catch { /* info blocked: fall through to the RAM check */ }
    return (navigator.deviceMemory || 8) <= 4;   // office laptops with 4 GB or less
  }
  let quality = 'auto', fps = 60;
  let saved = null;
  try { saved = localStorage.getItem(SAVE_KEY); if (ORDER.includes(saved)) quality = saved; } catch { /* private mode */ }
  try { const f = localStorage.getItem(FPS_KEY); if (f === '30' || f === '0') fps = +f; } catch { /* private mode */ }
  if (quality === 'auto' && (ctx.lowfx || (!saved && weakGPU()))) quality = 'low';
  if (ctx.pace) ctx.pace.fps = fps;

  // ---- applied state ----
  let pr = renderer.getPixelRatio();
  let shadowEvery = 1, shadowTick = 0;
  let lastX = NaN, lastZ = NaN;                 // shadow focus and sun direction at the last refresh
  const lastD = new ctx.THREE.Vector3();
  const sun = () => (ctx.weather && ctx.weather.sun) || null;

  function setPR(p) {
    p = Math.round(p * 100) / 100;
    pr = p;
    if (Math.abs(p - renderer.getPixelRatio()) < 0.005) return;
    renderer.setPixelRatio(p);
    if (ctx.resize) ctx.resize();
  }
  function setShadow(size) {
    const s = sun(); if (!s) return;
    if (!size) { s.castShadow = false; return; }
    s.castShadow = true;
    if (size !== s.shadow.mapSize.x) {
      s.shadow.mapSize.set(size, size);
      if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; }
      renderer.shadowMap.needsUpdate = true;
    }
  }
  function apply() {
    const p = PRESETS[quality];
    autoLevel = 0;
    setPR(p.pr()); setShadow(p.shadow);
    if (p.half && ctx.weather && ctx.weather.setShadowBox) ctx.weather.setShadowBox(p.half, p.ahead);
    if (ctx.post) {
      ctx.post.enabled = !!p.post;
      if (p.post && ctx.post.setMode) ctx.post.setMode(p.post);
      if (ctx.post.gtao) ctx.post.gtao.enabled = p.post === 'full';
      if (ctx.post.lean) ctx.post.lean.bloomOn = true;
    }
    shadowEvery = p.every;
    shadowTick = 0; // a preset switch must not inherit a stale tick
    renderer.shadowMap.needsUpdate = true;
    if (ctx.pace) ctx.pace.force = true;
    slowT = 0; fastT = 0; avg = 0; gpu.ms = 0;   // a preset switch restarts tuning fresh
    prFail.clear(); lvlFail.clear();             // ... and forgets past failure streaks
  }

  // ---- far small things (Auto, Medium and Low — everything but High) ----
  // Stools, awning posts, balcony rails, rice clumps and rooftop clutter are smaller
  // than a pixel from a few hundred metres, yet every triangle still went through the
  // card. A 512 m block of them is skipped when even its nearest edge is past the limit.
  // Layers are used, not .visible, so nobody else's visibility logic is disturbed.
  const FAR = { crop: 600, capSlp: 350, plant: 350, stool: 250, goods: 300, awPost: 300, cartBody: 350, cartCan: 350,
    motor: 350, rpost: 450, paraBal: 550, tank: 600, roof: 500 };
  // VIEC code152: on Low, small clutter past ~40 m goes first — houses and roads
  // are plain city geometry and are never touched here.
  const FARL = { crop: 40, capSlp: 40, plant: 40, stool: 40, goods: 40, awPost: 40, cartBody: 45, cartCan: 45,
    motor: 60, rpost: 40, paraBal: 60, tank: 120, roof: 60 };
  let farList = null, farT = 0, farOn = false;
  function cullFar(dt) {
    const on = quality !== 'high';
    farT -= dt;
    if (on === farOn && (!on || farT > 0)) return;
    farT = 0.5; farOn = on;
    if (!farList) {
      if (!ctx.city || !ctx.city.group) return;
      farList = [];
      ctx.scene.traverse((o) => {
        const k = o.isInstancedMesh && o.frustumCulled ? o.name.replace('LI.', '').split('#')[0] : '';
        if (FAR[k] && o.layers.mask === 1) farList.push({ o, k, c: null, r: 0 });
      });
    }
    const p = ctx.camera.position, lo = quality === 'low';
    for (const f of farList) {
      if (!f.c) {
        if (!f.o.boundingSphere) f.o.computeBoundingSphere();
        const b = f.o.boundingSphere.clone().applyMatrix4(f.o.matrixWorld);
        f.c = b.center; f.r = b.radius;
      }
      const lim = lo ? FARL[f.k] : FAR[f.k];
      f.o.layers.mask = on && f.c.distanceTo(p) - f.r > lim ? 0 : 1;
    }
  }

  // ---- lake mirror (Auto and Medium): at most 15 pictures a second ----
  // The city reflected in the lake stands still. Between two pictures the old one is
  // kept TOGETHER with its projection, so it stays in the right place while the
  // camera turns (20_city.js re-aims the old picture, which only works at a high rate).
  let mirrorDone = false;
  function slowMirror() {
    if (mirrorDone || !ctx.city || !ctx.city.group) return;
    mirrorDone = true;
    ctx.city.group.traverse((o) => {
      const u = o.isMesh && o.material && o.material.uniforms;
      if (!u || !u.mirrorSampler || !u.eye) return;
      const draw = o.onBeforeRender;
      let t = -1e9;
      o.onBeforeRender = function (r, scene, camera) {
        const now = performance.now();
        if (quality === 'high' || !(now - t < 62) || now < t) { t = now; draw.apply(this, arguments); }
        else u.eye.value.setFromMatrixPosition(camera.matrixWorld);
      };
    });
  }

  // ---- GPU timer: how long the card really works on one frame ----
  // Every 7th drawn frame is timed; 7 is odd so frames with and without a shadow
  // refresh are both sampled. Results arrive a few frames later.
  const gpu = { ms: 0, ok: false };
  {
    const gl = renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (ext && gl.createQuery) {
      let q = null, open = false, waiting = false, n = 0;
      ctx.gpuTimer = {
        begin() {
          if (waiting) {
            if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return;
            waiting = false;
            const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
            if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && ms > 0 && ms < 500) { gpu.ok = true; gpu.ms = gpu.ms ? gpu.ms + (ms - gpu.ms) * 0.2 : ms; }
          }
          if (++n % 7) return;
          if (!q) q = gl.createQuery();
          if (!q) return;
          gl.beginQuery(ext.TIME_ELAPSED_EXT, q); open = true;
        },
        end() { if (open) { gl.endQuery(ext.TIME_ELAPSED_EXT); open = false; waiting = true; } },
      };
    }
  }

  // ---- auto ladder: 0 = the auto preset, 1 = smaller shadow map refreshed every 3rd
  //      frame, 2 = 1024 map every 4th frame (+ less vehicle detail), 3 = no bloom,
  //      4 = post-processing off, 5 = the real Low preset as well: no shadow map at
  //      all. A machine still hot after step 4 lands on exactly the Low picture.
  // Consumers only test autoLevel >= 2 (vehdetail.js) and post.enabled (gfx.js tier 0).
  let autoLevel = 0, slowT = 0, fastT = 0, avg = 0;
  // Anti-flicker memory: every hot/slow episode records the resolution or ladder
  // step it failed at; going back to that exact step then needs an exponentially
  // longer clean streak (6 s x 2^fails, capped at 120 s).
  const prFail = new Map(), lvlFail = new Map();
  const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  const streakNeeded = (m, k) => Math.min(120, 6 * 2 ** (m.get(k) || 0));
  function applyAutoLevel() {
    if (ctx.post) {
      ctx.post.enabled = autoLevel < 4;
      if (ctx.post.lean) ctx.post.lean.bloomOn = autoLevel < 3;
    }
    shadowEvery = [2, 3, 4, 4, 4, 1][autoLevel];
    setShadow([2048, 1536, 1024, 1024, 1024, 0][autoLevel]);
  }
  function autoTune(dt) {
    // the frame time the pacing in main.js aims at (16.7 ms at 60 fps)
    const pace = ctx.pace, aim = pace ? pace.n * pace.period / 1000 : 1 / 60;
    if (dt > 0.2) return;                      // tab switch, loading hitch: says nothing about the card
    avg = avg ? avg + (dt - avg) * 0.05 : dt;
    const load = gpu.ok && gpu.ms ? gpu.ms / 1000 / aim : 0;
    // a paced loop reads as `aim`; a screen slower than 50 Hz ticks is a card (or CPU) that cannot keep up
    const late = avg > Math.max(aim * 1.25, 1 / 48);
    if (late || load > HOT) { slowT += dt; fastT = 0; }
    else if (!load || load < COOL) { fastT += dt; slowT = 0; }
    else { slowT = 0; fastT = 0; }
    if (slowT > 1.5) {
      slowT = 0; gpu.ms = 0;
      if (pr > AUTO_MIN + 0.02) {              // resolution first: cheapest thing to lose
        bump(prFail, pr.toFixed(2));
        setPR(Math.max(AUTO_MIN, pr - 0.1));
      } else if (autoLevel < 5) {              // then one ladder step per 1.5 s hot episode
        bump(lvlFail, autoLevel);
        autoLevel++;
        applyAutoLevel();
      }
    } else if (fastT > 0) {
      // restore the ladder first, resolution last
      const top = Math.round(autoTop() * 100) / 100;
      if (autoLevel > 0) {
        if (fastT > streakNeeded(lvlFail, autoLevel - 1)) { fastT = 0; gpu.ms = 0; autoLevel--; applyAutoLevel(); }
      } else if (pr < top - 0.005) {
        const y = Math.min(top, Math.round((pr + 0.1) * 100) / 100);
        if (fastT > streakNeeded(prFail, y.toFixed(2))) { fastT = 0; gpu.ms = 0; setPR(y); }
      }
    }
  }
  // the pixel cap follows the window size
  window.addEventListener('resize', () => {
    if (quality !== 'auto') return;
    const top = autoTop();
    if (pr > top + 0.005 || (autoLevel === 0 && !prFail.size)) setPR(top);
  });

  // ---- overlay ----
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:8px;top:8px;z-index:50;padding:6px 9px;border-radius:6px;' +
    'background:rgba(0,0,0,.55);color:#bfffbf;font:12px/1.35 ui-monospace,monospace;' +
    'pointer-events:none;white-space:pre;display:none';
  document.body.appendChild(box);
  let showStats = false, statT = 0, frames = 0, drawn0 = 0, last = performance.now();
  const winT = [], winMs = [];                 // drawn-frame times of the last 5 s (worst-frame row)

  // renderer.info resets on every render() by default; the composer renders
  // several passes, so count a whole frame instead.
  renderer.info.autoReset = false;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  function toast(vi, en) { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, '#9ad0ff'); }

  apply();

  return {
    id: 'perf',
    helpTitle: ['Đồ họa', 'Graphics'],
    help: [
      { key: 'F3', vi: 'Bật / tắt bảng hiệu năng (FPS)', en: 'Toggle performance overlay (FPS)' },
      { key: 'F4', vi: 'Đổi chất lượng đồ họa', en: 'Cycle graphics quality' },
    ],
    get quality() { return quality; },
    get pixelRatio() { return pr; },
    get autoLevel() { return autoLevel; },
    get shadowEvery() { return shadowEvery; },
    get gpuMs() { return gpu.ok ? gpu.ms : 0; },
    gpu,                       // {ms, ok}: tests feed fake timings here
    get fps() { return fps; },
    setFps(f) {                // 60 | 30 | 0 = every screen refresh
      fps = f === 30 || f === 0 ? f : 60;
      if (ctx.pace) ctx.pace.fps = fps;
      avg = 0; slowT = 0; fastT = 0;
      try { localStorage.setItem(FPS_KEY, String(fps)); } catch { /* private mode */ }
    },
    setQuality(q) { if (ORDER.includes(q)) { quality = q; apply(); } },
    get statsOn() { return showStats; },
    toggleStats(v) {              // F3 and the Settings button share this switch
      showStats = v === undefined ? !showStats : !!v;
      box.style.display = showStats ? 'block' : 'none';
      if (!showStats) { winT.length = 0; winMs.length = 0; }
      return showStats;
    },
    key(e) {
      if (e.code === 'F3') { this.toggleStats(); return true; }
      if (e.code === 'F4' && !e.repeat) {
        quality = ORDER[(ORDER.indexOf(quality) + 1) % ORDER.length];
        try { localStorage.setItem(SAVE_KEY, quality); } catch { /* private mode */ }
        apply();
        toast('ĐỒ HỌA: ' + NAMES[quality][0], 'Graphics: ' + NAMES[quality][1]);
        return true;
      }
      return false;
    },
    frame(dt) {
      const now = performance.now();
      const real = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (quality === 'auto' && !ctx.state.paused && ctx.state.started) autoTune(real);
      cullFar(dt); slowMirror();
      // Shadow refresh budget: every 2nd frame or less. The renderer keeps the old
      // map together with its old light matrix, so a skipped refresh shows shadows
      // that are a frame or two late, never misplaced. What cannot wait is a camera
      // jump out of the covered area or the light switching (sun to moon, time skip).
      const s = sun(), sh = renderer.shadowMap;
      if (s) {
        const t = s.target.position, d = ctx.weather.sunDir || s.position;
        const moved = (t.x - lastX) ** 2 + (t.z - lastZ) ** 2;
        const turned = lastD.distanceToSquared(d);
        shadowTick++;
        if (sh.needsUpdate || shadowTick >= shadowEvery || !(moved < 64) || !(turned < 1e-4)) {
          sh.needsUpdate = true; shadowTick = 0;     // stays set until a frame is really drawn
          lastX = t.x; lastZ = t.z; lastD.copy(d);
        }
      }
      if (showStats) {
        frames = ctx.pace ? frames + (ctx.pace.drawn - drawn0) : frames + 1; drawn0 = ctx.pace ? ctx.pace.drawn : 0; statT += real;
        winT.push(now); winMs.push(1000 * real);
        while (winT.length && now - winT[0] > 5000) { winT.shift(); winMs.shift(); }
        if (statT >= 0.5) {
          const i = renderer.info;
          const worst = winMs.length ? Math.max.apply(null, winMs) : 0;
          box.textContent =
            `FPS ${(frames / statT).toFixed(0)}  ${(1000 * statT / Math.max(1, frames)).toFixed(1)} ms\n` +
            `chậm nhất 5s: ${worst.toFixed(1)} ms\n` +
            `GPU ${gpu.ok ? gpu.ms.toFixed(1) + ' ms' : 'n/a'}\n` +
            `draw ${i.render.calls}  tri ${(i.render.triangles / 1000).toFixed(0)}k\n` +
            `geo ${i.memory.geometries}  tex ${i.memory.textures}\n` +
            `mức: ${NAMES[quality][0]}${quality === 'auto' ? ' (tự động L' + autoLevel + ')' : ''}\n` +
            `res ×${pr.toFixed(2)}  ${NAMES[quality][1]}`;
          frames = 0; statT = 0;
        }
      }
      renderer.info.reset();
    },
  };
}
