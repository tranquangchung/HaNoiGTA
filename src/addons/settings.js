// settings.js — settings panel: mouse sensitivity, invert Y, camera FOV,
// master / music (radio) / SFX volume, graphics quality, language, and a
// "delete saved data" reset with confirmation. Reachable from the pause menu
// (button injected into the HUD's pause card) and from the help overlay.
// Saved in hanoi36_settings and applied at boot. Graphics quality is owned by
// the perf addon (its own key hanoi36_gfx); language by the HUD.
const SAVE_KEY = 'hanoi36_settings';
const DEF = { sens: 1, invertX: false, invertY: false, fov: 62, vol: { master: 1, music: 1, sfx: 1, voice: 1 } };
const QUAL = [['auto', 'Tự động (mát máy)', 'Auto (cool)'], ['low', 'Thấp', 'Low'], ['med', 'Trung bình', 'Medium'], ['high', 'Cao (nóng máy)', 'High (runs hot)']];
const FPS = [[60, '60 hình/giây', '60 fps'], [30, '30 hình/giây (tiết kiệm pin)', '30 fps (saves battery)'], [0, 'Theo màn hình', 'Match screen']];

function load() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { s = null; }
  const o = JSON.parse(JSON.stringify(DEF));
  if (s && typeof s === 'object') {
    if (Number.isFinite(s.sens)) o.sens = Math.min(3, Math.max(0.2, s.sens));
    o.invertX = !!s.invertX;
    o.invertY = !!s.invertY;
    if (Number.isFinite(s.fov)) o.fov = Math.min(90, Math.max(50, s.fov));
    for (const k of ['master', 'music', 'sfx', 'voice'])
      if (s.vol && Number.isFinite(s.vol[k])) o.vol[k] = Math.min(1, Math.max(0, s.vol[k]));
  }
  return o;
}

export function create(ctx) {
  const S = load();
  let ov = null, panel = null, wasPaused = false, confirmOn = false;
  const lang = () => (ctx.hud && ctx.hud.lang === 'en' ? 'en' : 'vi');
  const T = (vi, en) => (lang() === 'en' ? en : vi);
  const find = (id) => (ctx.addons || []).find(a => a && a.id === id);
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* private mode */ } };

  // ---- apply ----------------------------------------------------------------
  function applyCamera() {
    const pc = ctx.player && ctx.player.camera;
    if (pc) { pc.sens = S.sens; pc.invertX = S.invertX; pc.invertY = S.invertY; if ('baseFov' in pc) { pc.baseFov = S.fov; pc.fovCur = S.fov; } }
    if (ctx.camera) { ctx.camera.fov = S.fov; ctx.camera.updateProjectionMatrix(); }
  }
  function applyVolume() {
    const au = ctx.audio;
    if (au && typeof au.setVolume === 'function') {
      au.setVolume('master', S.vol.master); au.setVolume('music', S.vol.music); au.setVolume('sfx', S.vol.sfx);
    }
    if (ctx.voice) ctx.voice.setVolume(S.vol.master * S.vol.voice);
    const radio = find('radio');                      // radio addon (other branch), if present
    if (radio && typeof radio.setVolume === 'function') radio.setVolume(S.vol.music);
    const amb = find('ambience');                     // city soundscape follows the effects slider
    if (amb && typeof amb.setVolume === 'function') amb.setVolume(S.vol.sfx);
  }
  function applyAll() { applyCamera(); applyVolume(); }

  // ---- reset ----------------------------------------------------------------
  function resetAll() {
    // stop every periodic / unload save first, or main would write the
    // old save straight back (they all check state.started)
    ctx.state.started = false;
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('hanoi36_')) keys.push(k);
    }
    for (const k of keys) localStorage.removeItem(k);
    api.lastReset = keys;
    if (!api.noReload) location.reload();
    return keys;
  }

  // ---- UI -------------------------------------------------------------------
  const css = `#st-ov{position:fixed;inset:0;z-index:72;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.45);font-family:system-ui,sans-serif}
#st-p{width:min(460px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;background:rgba(10,16,32,.96);color:#eee;border:1px solid rgba(255,209,102,.45);border-radius:12px;padding:16px 18px}
#st-p h2{margin:0 0 8px;color:#ffd166;font-size:20px}#st-p h3{margin:14px 0 4px;color:#ffd166;font-size:13px;text-transform:uppercase;letter-spacing:.05em}
#st-p label{display:flex;align-items:center;gap:10px;font-size:13px;margin:6px 0}#st-p label span.n{flex:0 0 150px}#st-p label span.v{flex:0 0 44px;text-align:right;opacity:.8}
#st-p input[type=range]{flex:1;min-width:0}#st-p .row{display:flex;flex-wrap:wrap;gap:6px}
#st-p button{font:600 13px system-ui;color:#eee;background:#2a3147;border:1px solid #556;border-radius:7px;padding:7px 12px;cursor:pointer}
#st-p button.on{border-color:#ffd166;background:#4a3b10}#st-p button.danger{background:#5a1a1a;border-color:#a44}
#st-p .bar{display:flex;justify-content:flex-end;margin-top:14px}#st-p .cf{margin-top:8px;padding:10px;border:1px solid #a44;border-radius:8px;background:rgba(90,26,26,.4);font-size:13px}`;
  function el(tag, cls, parent, text) {
    const e = document.createElement(tag); if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text; if (parent) parent.appendChild(e); return e;
  }
  function slider(parent, name, min, max, step, val, fmt, on) {
    const l = el('label', null, parent);
    el('span', 'n', l, name);
    const r = el('input', null, l); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = val;
    const v = el('span', 'v', l, fmt(val));
    r.addEventListener('input', () => { const x = +r.value; v.textContent = fmt(x); on(x); save(); });
    return r;
  }
  function render() {
    panel.textContent = '';
    el('h2', null, panel, T('Cài đặt', 'Settings'));
    el('h3', null, panel, T('Điều khiển', 'Controls'));
    slider(panel, T('Độ nhạy chuột', 'Mouse sensitivity'), 0.2, 3, 0.05, S.sens, (x) => x.toFixed(2) + '×',
      (x) => { S.sens = x; applyCamera(); }).id = 'st-sens';
    const lx = el('label', null, panel);
    el('span', 'n', lx, T('Đảo trục ngang (X)', 'Invert X axis'));
    const cx = el('input', null, lx); cx.type = 'checkbox'; cx.checked = S.invertX; cx.id = 'st-invx';
    cx.addEventListener('change', () => { S.invertX = cx.checked; applyCamera(); save(); });
    const li = el('label', null, panel);
    el('span', 'n', li, T('Đảo trục dọc (Y)', 'Invert Y axis'));
    const cb = el('input', null, li); cb.type = 'checkbox'; cb.checked = S.invertY; cb.id = 'st-inv';
    cb.addEventListener('change', () => { S.invertY = cb.checked; applyCamera(); save(); });
    slider(panel, T('Góc nhìn (FOV)', 'Field of view'), 50, 90, 1, S.fov, (x) => x + '°',
      (x) => { S.fov = x; applyCamera(); }).id = 'st-fov';
    el('h3', null, panel, T('Âm thanh', 'Audio'));
    const pct = (x) => Math.round(x * 100) + '%';
    slider(panel, T('Âm lượng chung', 'Master volume'), 0, 1, 0.05, S.vol.master, pct, (x) => { S.vol.master = x; applyVolume(); }).id = 'st-master';
    slider(panel, T('Nhạc / radio', 'Music / radio'), 0, 1, 0.05, S.vol.music, pct, (x) => { S.vol.music = x; applyVolume(); }).id = 'st-music';
    // pick the radio station here (Q while riding still works)
    const rad = find('radio');
    if (rad && rad.stations && rad.setStation) {
      const rr = el('div', 'row', panel); rr.id = 'st-radio'; rr.style.margin = '2px 0 8px';
      rad.stations.forEach((s, i) => {
        const b = el('button', rad.index === i ? 'on' : null, rr, s.id === 'off' ? T('Tắt nhạc', 'No music') : T(s.vi, s.en));
        b.dataset.st = s.id;
        b.onclick = () => { rad.setStation(i); render(); };
      });
    }
    slider(panel, T('Hiệu ứng', 'Sound effects'), 0, 1, 0.05, S.vol.sfx, pct, (x) => { S.vol.sfx = x; applyVolume(); }).id = 'st-sfx';
    slider(panel, T('Tiếng nói nhân vật', 'Character voices'), 0, 1, 0.05, S.vol.voice, pct, (x) => { S.vol.voice = x; applyVolume(); }).id = 'st-voice';
    const perf = find('perf');
    if (perf && typeof perf.setQuality === 'function') {
      el('h3', null, panel, T('Đồ họa', 'Graphics'));
      const row = el('div', 'row', panel);
      for (const [q, vi, en] of QUAL) {
        const b = el('button', perf.quality === q ? 'on' : null, row, T(vi, en));
        b.dataset.q = q;
        b.onclick = () => {
          perf.setQuality(q);
          try { localStorage.setItem('hanoi36_gfx', q); } catch { /* private mode */ }   // same key F4 uses
          render();
        };
      }
      if (typeof perf.setFps === 'function') {
        const fr = el('div', 'row', panel); fr.id = 'st-fps'; fr.style.marginTop = '6px';
        for (const [n, vi, en] of FPS) {
          const b = el('button', perf.fps === n ? 'on' : null, fr, T(vi, en));
          b.dataset.fps = n;
          b.onclick = () => { perf.setFps(n); render(); };
        }
      }
      // code111: MacBook keyboards swallow F3 — a button for the FPS overlay too
      if (typeof perf.toggleStats === 'function') {
        const sr = el('div', 'row', panel); sr.id = 'st-stats'; sr.style.marginTop = '6px';
        const b = el('button', perf.statsOn ? 'on' : null, sr, T('Hiện FPS (F3)', 'Show FPS (F3)'));
        b.id = 'st-fpsbtn';
        b.onclick = () => { perf.toggleStats(); render(); };
      }
    }
    el('h3', null, panel, T('Ngôn ngữ', 'Language'));
    const lr = el('div', 'row', panel);
    for (const [l, name] of [['vi', 'Tiếng Việt'], ['en', 'English']]) {
      const b = el('button', lang() === l ? 'on' : null, lr, name);
      b.onclick = () => { if (ctx.hud && ctx.hud.setLang) ctx.hud.setLang(l); render(); };
    }
    el('h3', null, panel, T('Ghi nhận', 'Credits'));
    el('div', 'cf', panel, T(
      'Mô hình 3D từ Sketchfab, giấy phép CC BY 4.0, đã chỉnh sửa: xe máy của untitled.vvti, Han66st, Azimut Cheng, ashminggu; Tháp Rùa của minhduc26119931; ô tô, thuyền, trực thăng, nhà chờ, chó Shiba của Hoàng Huy, asian3dmodel, RimiChama, Coozy, donnichols, Polygonal_64, LeftysArt, zixisun02; xe bánh mì, xe hàng, chậu cảnh, trống đồng của tác giả Sketchfab (code120); Cầu Long Biên của SEAP VR (code121); thuyền thiên nga Big Swan của Kiklox, jet cruiser của amogusstrikesback2, du thuyền của GameAssetsFin (code113). Chi tiết: assets/CREDITS.md',
      '3D models from Sketchfab, CC BY 4.0, modified: motorbikes by untitled.vvti, Han66st, Azimut Cheng, ashminggu; Turtle Tower by minhduc26119931; cars, boats, helicopter, bus stop, Shiba by Hoàng Huy, asian3dmodel, RimiChama, Coozy, donnichols, Polygonal_64, LeftysArt, zixisun02; banh mi cart, street cart, bonsai, bronze drum by Sketchfab authors (code120); Long Bien bridge by SEAP VR (code121); Big Swan boat by Kiklox, jet cruiser by amogusstrikesback2, yacht by GameAssetsFin (code113). Details: assets/CREDITS.md'));
    el('h3', null, panel, T('Dữ liệu', 'Data'));
    const rb = el('button', 'danger', panel, T('Xóa dữ liệu lưu', 'Delete saved data'));
    rb.id = 'st-reset';
    rb.onclick = () => { confirmOn = true; render(); };
    if (confirmOn) {
      const cf = el('div', 'cf', panel);
      el('div', null, cf, T('Xóa toàn bộ tiền, nhiệm vụ, xe độ và cài đặt? Không thể hoàn tác. Trò chơi sẽ tải lại.',
        'Delete all money, missions, custom rides and settings? This cannot be undone. The game will reload.'));
      const r = el('div', 'row', cf); r.style.marginTop = '8px';
      const yes = el('button', 'danger', r, T('Xóa hết', 'Delete everything')); yes.id = 'st-reset-yes';
      yes.onclick = () => resetAll();
      el('button', null, r, T('Không', 'Cancel')).onclick = () => { confirmOn = false; render(); };
    }
    const bar = el('div', 'bar', panel);
    el('button', null, bar, T('Xong (Esc)', 'Done (Esc)')).onclick = () => close();
  }
  function open() {
    if (!ov) {
      el('style', null, document.head).textContent = css;
      ov = el('div', null, document.body); ov.id = 'st-ov';
      panel = el('div', null, ov); panel.id = 'st-p';
      ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
    }
    if (ov.style.display === 'flex') return;
    wasPaused = !!ctx.state.paused;
    ctx.state.paused = true;
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    confirmOn = false;
    render();
    ov.style.display = 'flex';
  }
  function close() {
    if (!ov || ov.style.display !== 'flex') return;
    ov.style.display = 'none';
    confirmOn = false;
    ctx.state.paused = wasPaused;       // back to the pause menu if it was open
  }
  const isOpen = () => !!(ov && ov.style.display === 'flex');

  // "Cài đặt" button in the HUD pause card (DOM injection, above the note line)
  (function addPauseButton() {
    const card = document.querySelector('#sh-pausemenu .sh-card');
    if (!card) return;
    const b = document.createElement('button');
    b.className = 'sh-btn'; b.id = 'st-pausebtn';
    const label = () => { const t = T('Cài đặt', 'Settings'); if (b.textContent !== t) b.textContent = t; };
    label();
    b.addEventListener('click', () => { label(); open(); });
    const note = card.querySelector('.sh-note');
    card.insertBefore(b, note || null);
    api_label = label;
  })();
  var api_label;   // refreshed on open so the pause button follows the language

  applyAll();     // boot: camera now; audio volumes are stored and used when audio starts

  const api = {
    id: 'settings',
    helpTitle: ['Cài đặt', 'Settings'],
    help: [{ key: 'Esc → Cài đặt', vi: 'Chọn nhạc, âm lượng, độ nhạy chuột, đảo trục Y, FOV, đồ họa, ngôn ngữ',
      en: 'Music, volume, mouse sensitivity, invert Y, FOV, graphics, language' }],
    settings: S, open, close, applyAll, resetAll, noReload: false, lastReset: null,
    get isOpen() { return isOpen(); },
    key(e) {
      if (!isOpen()) return false;
      if (e.code === 'Escape') { if (confirmOn) { confirmOn = false; render(); } else close(); }
      return true;                       // panel owns the keyboard while open
    },
    start() { applyAll(); },
    frame() {
      if (api_label) api_label();
      // main.js saveGame writes its own state.lang, which the HUD language
      // buttons never update -> a chosen language was lost on the next save.
      if (ctx.hud && ctx.hud.lang && ctx.state.lang !== ctx.hud.lang) ctx.state.lang = ctx.hud.lang;
    },
  };
  return api;
}
