// perf.js — graphics quality presets, dynamic resolution and an FPS overlay.
//   F3  toggle the performance overlay (fps, frame time, draw calls, triangles)
//   F4  cycle quality: Auto -> Low -> Medium -> High (saved in localStorage)
// Auto keeps the frame time near 60 fps by scaling the render resolution first,
// then switching off the most expensive effects (ambient occlusion, shadow
// refresh rate) before it ever touches the look of the city.
const SAVE_KEY = 'hanoi36_gfx';
const ORDER = ['auto', 'low', 'med', 'high'];
const NAMES = {
  auto: ['TỰ ĐỘNG', 'Auto'], low: ['THẤP', 'Low'], med: ['TRUNG BÌNH', 'Medium'], high: ['CAO', 'High'],
};

export function create(ctx) {
  const { renderer } = ctx;
  const maxPR = Math.min(window.devicePixelRatio || 1, 1.5);
  const PRESETS = {
    low:  { pr: Math.min(0.75, maxPR), post: false, gtao: false, shadow: 0,    shadowEvery: 0 },
    med:  { pr: Math.min(1.0, maxPR),  post: true,  gtao: false, shadow: 2048, shadowEvery: 2 },
    // perf/shadow: the sun drifts only as the camera moves, so refreshing the
    // shadow map on every 2nd frame is visually identical (16 ms lag on a moving
    // caster) and halves the shadow-pass cost on the default high/auto quality.
    // Teleports and day-cycle skips are covered by the jump guard in frame().
    high: { pr: maxPR,                 post: true,  gtao: true,  shadow: 4096, shadowEvery: 2 },
  };
  let quality = 'auto';
  try { const s = localStorage.getItem(SAVE_KEY); if (ORDER.includes(s)) quality = s; } catch { /* private mode */ }
  if (ctx.lowfx && quality === 'auto') quality = 'low';

  // ---- applied state ----
  let pr = renderer.getPixelRatio();
  let shadowEvery = 1, shadowTick = 0, shadowSize = 4096;
  // last-frame sun/camera positions, for the shadow jump guard below
  let lastSx = NaN, lastSy = NaN, lastSz = NaN, lastCx = NaN, lastCy = NaN, lastCz = NaN;
  const sun = () => (ctx.weather && ctx.weather.sun) || null;

  function setPR(p) {
    p = Math.round(p * 100) / 100;
    if (Math.abs(p - renderer.getPixelRatio()) < 0.01) return;
    pr = p;
    renderer.setPixelRatio(p);
    if (ctx.resize) ctx.resize();
  }
  function setShadow(size) {
    const s = sun(); if (!s) return;
    if (!size) { s.castShadow = false; return; }
    s.castShadow = true;
    if (size !== shadowSize) {
      shadowSize = size;
      s.shadow.mapSize.set(size, size);
      if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; }
    }
  }
  function setPost(on, gtao) {
    if (!ctx.post) return;
    ctx.post.enabled = on;
    if (ctx.post.gtao) ctx.post.gtao.enabled = !!gtao;
  }
  function apply() {
    const p = quality === 'auto' ? PRESETS.high : PRESETS[quality];
    setPR(p.pr); setShadow(p.shadow); setPost(p.post, p.gtao);
    shadowEvery = p.shadowEvery > 0 ? p.shadowEvery : 1; // low has shadows off; never % 0
    shadowTick = 0; // a preset switch must not inherit a stale tick
    autoLevel = 0;
  }

  // ---- auto mode: 0 = full, 1 = AO off, 2 = AO off + shadows every 2nd frame ----
  let autoLevel = 0, slowT = 0, fastT = 0, avg = 1 / 60;
  function autoTune(dt) {
    avg += (dt - avg) * 0.05;
    if (avg > 1 / 48) { slowT += dt; fastT = 0; }
    else if (avg < 1 / 57) { fastT += dt; slowT = 0; }
    else { slowT = 0; fastT = 0; }
    if (slowT > 1.5) {
      slowT = 0;
      if (pr > 0.62) setPR(Math.max(0.6, pr - 0.1));
      else if (autoLevel < 2) {
        autoLevel++;
        if (autoLevel >= 1 && ctx.post && ctx.post.gtao) ctx.post.gtao.enabled = false;
        if (autoLevel >= 2) shadowEvery = 2;
      }
    } else if (fastT > 4) {
      fastT = 0;
      if (autoLevel > 0) {
        autoLevel--;
        if (autoLevel < 2) shadowEvery = 1;
        if (autoLevel < 1 && ctx.post && ctx.post.gtao) ctx.post.gtao.enabled = true;
      } else if (pr < maxPR - 0.01) setPR(Math.min(maxPR, pr + 0.1));
    }
  }

  // ---- overlay ----
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:8px;top:8px;z-index:50;padding:6px 9px;border-radius:6px;' +
    'background:rgba(0,0,0,.55);color:#bfffbf;font:12px/1.35 ui-monospace,monospace;' +
    'pointer-events:none;white-space:pre;display:none';
  document.body.appendChild(box);
  let showStats = false, statT = 0, frames = 0, last = performance.now();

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
    setQuality(q) { if (ORDER.includes(q)) { quality = q; apply(); } },
    key(e) {
      if (e.code === 'F3') { showStats = !showStats; box.style.display = showStats ? 'block' : 'none'; return true; }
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
      // Shadow refresh budget: every frame, or every 2nd frame when degraded.
      // Teleports and day-cycle skips move the light or the camera focus in a
      // single step; a depth map built against the old light matrix would draw
      // one frame of wrong shadows, so any jump forces an update.
      const s = sun(), c = ctx.camera;
      let jump = false;
      if (s && c) {
        const p = s.position, q = c.position;
        const dS = (p.x - lastSx) ** 2 + (p.y - lastSy) ** 2 + (p.z - lastSz) ** 2;
        const dC = (q.x - lastCx) ** 2 + (q.y - lastCy) ** 2 + (q.z - lastCz) ** 2;
        lastSx = p.x; lastSy = p.y; lastSz = p.z;
        lastCx = q.x; lastCy = q.y; lastCz = q.z;
        jump = !(dS <= 1 && dC <= 4); // NaN on the first frame counts as a jump
      }
      shadowTick = (shadowTick + 1) % shadowEvery;
      renderer.shadowMap.needsUpdate = jump || shadowTick === 0;
      if (showStats) {
        frames++; statT += real;
        if (statT >= 0.5) {
          const i = renderer.info;
          box.textContent =
            `FPS ${(frames / statT).toFixed(0)}  ${(1000 * statT / frames).toFixed(1)} ms\n` +
            `draw ${i.render.calls}  tri ${(i.render.triangles / 1000).toFixed(0)}k\n` +
            `geo ${i.memory.geometries}  tex ${i.memory.textures}\n` +
            `res ×${pr.toFixed(2)}  ${NAMES[quality][1]}${quality === 'auto' ? ' L' + autoLevel : ''}`;
          frames = 0; statT = 0;
        }
      }
      renderer.info.reset();
    },
  };
}
