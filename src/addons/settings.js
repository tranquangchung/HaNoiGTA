// settings.js — settings panel: mouse sensitivity, invert Y, camera FOV,
// master / music (radio) / SFX volume, graphics quality, language, and a
// "delete saved data" reset with confirmation. Reachable from the pause menu
// (button injected into the HUD's pause card) and from the help overlay.
// Saved in hanoi36_settings and applied at boot. Graphics quality is owned by
// the perf addon (its own key hanoi36_gfx); language by the HUD.
import { coverArt } from './radio.js';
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
#st-p .bar{display:flex;justify-content:flex-end;margin-top:14px}#st-p .cf{margin-top:8px;padding:10px;border:1px solid #a44;border-radius:8px;background:rgba(90,26,26,.4);font-size:13px}
#st-p .st-radhead{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:14px 0 6px}#st-p .st-radhead h3{margin:0}
#st-p .st-sw{position:relative;flex:0 0 auto;width:40px;height:22px;padding:0;border-radius:12px;background:#2a3147;border:1px solid #556;cursor:pointer;transition:background .2s,border-color .2s}
#st-p .st-sw i{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#9aa3b8;transition:left .2s,background .2s}
#st-p .st-sw.on{background:#4a3b10;border-color:#ffd166}#st-p .st-sw.on i{left:20px;background:#ffd166}
#st-p .st-sw:focus-visible{outline:2px solid #ffd166;outline-offset:2px}
#st-radio{margin:2px 0 10px}
#st-radio .st-face{position:relative;border-radius:10px;padding:8px 10px 9px;background:linear-gradient(#232a3d,#171c2b);border:1px solid #3a4158;box-shadow:inset 0 1px 0 rgba(255,255,255,.06)}
#st-radio .st-face-top{display:flex;justify-content:space-between;margin:0 2px 5px;font:600 9px system-ui;letter-spacing:.14em;color:#8b93a8}
#st-radio .st-lamp{color:#5a6175}#st-radio .st-lamp.on{color:#ffd166}
#st-radio .st-dial{position:relative;height:34px;border-radius:6px;background:#0c0f18;border:1px solid #343b52;overflow:hidden}
#st-radio .st-tick{position:absolute;top:6px;width:1px;height:8px;background:#6b7389}
#st-radio .st-tick.M{top:4px;width:2px;height:12px;background:#aeb6c9}
#st-radio .st-num{position:absolute;bottom:2px;transform:translateX(-50%);font:600 9px system-ui;color:#aeb6c9}
#st-radio .st-needle{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:#ff4747;box-shadow:0 0 6px rgba(255,71,71,.8);transition:left .5s cubic-bezier(.3,.8,.3,1)}
#st-radio .st-needle.off{opacity:.3;box-shadow:none}
#st-radio .st-cards{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
#st-radio .st-card{position:relative;display:flex;gap:8px;align-items:flex-start;text-align:left;padding:8px 24px 8px 8px;border-radius:10px;background:#151a2a;border:1px solid #333a52;cursor:pointer;transition:transform .15s,border-color .15s,box-shadow .15s}
#st-radio .st-card:hover{transform:translateY(-2px);border-color:var(--ac)}
#st-radio .st-card.on{border-color:var(--ac);box-shadow:0 0 0 1px var(--ac),0 4px 14px rgba(0,0,0,.45)}
#st-radio .st-card:focus-visible{outline:2px solid var(--ac);outline-offset:2px}
#st-radio .st-cov{flex:0 0 44px;width:44px;height:44px}#st-radio .st-cov svg{display:block}
#st-radio .st-info{min-width:0;display:flex;flex-direction:column;gap:1px}
#st-radio .st-name{font:700 11.5px system-ui;color:#eee;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#st-radio .st-fm{font:600 9.5px system-ui;color:var(--ac);letter-spacing:.06em}
#st-radio .st-song{font:500 10px/1.25 system-ui;color:#c6cbdb;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:25px}
#st-radio .st-eq{position:absolute;top:7px;right:7px;display:flex;gap:2px;align-items:flex-end;height:13px}
#st-radio .st-eq i{width:3px;height:3px;border-radius:1px;background:var(--ac)}
#st-radio .st-card.on .st-eq i{animation:st-eq .7s ease-in-out infinite alternate}
#st-radio .st-card.on .st-eq i:nth-child(2){animation-delay:.15s}
#st-radio .st-card.on .st-eq i:nth-child(3){animation-delay:.3s}
#st-radio .st-card.on .st-eq i:nth-child(4){animation-delay:.45s}
#st-radio .st-disc{transform-box:fill-box;transform-origin:center}
#st-radio .st-card.on .st-disc{animation:st-spin 3.5s linear infinite}
@keyframes st-eq{from{height:3px}to{height:13px}}
@keyframes st-spin{to{transform:rotate(1turn)}}`;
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

  // ---- "Nhạc trên xe" radio picker -----------------------------------------
  // Old bike-radio face: FM 88-108 dial with a red needle that slides (CSS
  // transition) to the chosen station, then one card per station. Station
  // changes go through syncRadio() so the needle animates instead of the whole
  // panel re-rendering. Last-on station is remembered for the "Tắt nhạc" switch.
  let lastOn = -1, radUI = null;
  function syncRadio() {
    if (!radUI) return;
    const { rad, offIdx, needle, lamp, sw, cards } = radUI;
    const st = rad.stations[rad.index], off = rad.index === offIdx;
    const f = parseFloat(st.freq);
    needle.classList.toggle('off', off);
    if (!off && Number.isFinite(f)) needle.style.left = ((f - 88) / 20 * 100).toFixed(2) + '%';
    lamp.classList.toggle('on', !off);
    lamp.textContent = off ? 'OFF' : 'ON AIR';
    sw.classList.toggle('on', !off);   // lit = music is on
    sw.setAttribute('aria-checked', String(!off));
    const np = rad.nowPlaying || { title: '' };   // getter on the radio addon, not a function
    for (const c of cards) {
      const on = !off && c.i === rad.index;
      c.el.classList.toggle('on', on);
      c.el.setAttribute('aria-pressed', String(on));
      c.song.textContent = on ? np.title : rad.stations[c.i].songs[0][0];
    }
  }
  function buildRadio(rad) {
    const offIdx = rad.stations.findIndex((s) => s.id === 'off');
    if (rad.index !== offIdx) lastOn = rad.index;
    const head = el('div', 'st-radhead', panel);
    el('h3', null, head, T('Nhạc trên xe', 'Car radio'));
    const sw = el('button', null, head);            // music on/off, corner
    sw.className = 'st-sw'; sw.type = 'button'; sw.dataset.st = 'off';
    sw.setAttribute('role', 'switch');
    el('i', null, sw);
    const box = el('div', null, panel); box.id = 'st-radio';
    const face = el('div', 'st-face', box);
    const ft = el('div', 'st-face-top', face);
    el('span', null, ft, 'FM 88 - 108 MHz');
    const lamp = el('span', 'st-lamp', ft, 'ON AIR');
    const dial = el('div', 'st-dial', face);
    for (let f = 88; f <= 108; f++) {               // ticks every 1 MHz, labels every 4
      const p = ((f - 88) / 20 * 100).toFixed(2) + '%';
      el('div', f % 4 === 0 ? 'st-tick M' : 'st-tick', dial).style.left = p;
      if (f % 4 === 0) {
        const n = el('div', 'st-num', dial, String(f));
        n.style.left = p;
        // edge labels would hang off the dial half-centered
        if (f === 88) n.style.transform = 'none';
        else if (f === 108) n.style.transform = 'translateX(-100%)';
      }
    }
    const needle = el('div', 'st-needle', dial);
    const grid = el('div', 'st-cards', box);
    radUI = { rad, offIdx, needle, lamp, sw, cards: [] };
    rad.stations.forEach((s, i) => {
      if (s.id === 'off') return;                   // the switch above owns "off"
      const c = el('button', 'st-card', grid);
      c.type = 'button'; c.dataset.st = s.id; c.style.setProperty('--ac', s.color);
      const cov = el('span', 'st-cov', c);
      cov.innerHTML = coverArt(s.id, s.color, 44);
      const info = el('span', 'st-info', c);
      el('span', 'st-name', info, T(s.vi, s.en));
      el('span', 'st-fm', info, 'FM ' + s.freq);
      const song = el('span', 'st-song', info);
      const eq = el('span', 'st-eq', c);
      eq.innerHTML = '<i></i><i></i><i></i><i></i>';
      c.onclick = () => { rad.setStation(i); syncRadio(); };
      radUI.cards.push({ i, el: c, song });
    });
    sw.onclick = () => {                             // off <-> last station heard
      if (rad.index === offIdx) rad.setStation(lastOn >= 0 ? lastOn : 0);
      else { lastOn = rad.index; rad.setStation(offIdx); }
      syncRadio();
    };
    grid.addEventListener('keydown', (e) => {        // arrows walk the 4 cards
      if (!/Arrow(Right|Left|Up|Down)/.test(e.key)) return;
      const list = radUI.cards.map((c) => c.el);
      const at = list.indexOf(document.activeElement);
      if (at < 0) return;
      e.preventDefault();
      const d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
      list[(at + d + list.length) % list.length].focus();
    });
    syncRadio();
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
    slider(panel, T('Hiệu ứng', 'Sound effects'), 0, 1, 0.05, S.vol.sfx, pct, (x) => { S.vol.sfx = x; applyVolume(); }).id = 'st-sfx';
    slider(panel, T('Tiếng nói nhân vật', 'Character voices'), 0, 1, 0.05, S.vol.voice, pct, (x) => { S.vol.voice = x; applyVolume(); }).id = 'st-voice';
    // pick the radio station here (Q while riding still works): bike-radio face
    // with the FM needle + one card per station, built by buildRadio below
    const rad = find('radio');
    if (rad && rad.stations && rad.setStation) buildRadio(rad);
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
      if (e.code === 'Tab') return false;   // let the browser move focus itself
      if (e.code === 'Enter' || e.code === 'Space') {
        // main.js preventDefaults consumed keys, so fire focused buttons ourselves
        const a = document.activeElement;
        if (a && panel.contains(a) && a.tagName === 'BUTTON') { a.click(); return true; }
      }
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
