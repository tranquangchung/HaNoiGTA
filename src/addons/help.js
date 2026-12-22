// help.js — controls / help overlay (F1 or the "?" button next to pause) and
// first-run onboarding tips.
// Data-driven: the core controls from main.js are listed here; every addon
// may add rows through an optional `help` array on its hook object (see the
// contract in addons/index.js). Rows are collected each time the overlay opens,
// so new addons show up without touching this file.
import { noEmoji } from '../core/noemoji.js';
const SEEN_KEY = 'hanoi36_help';

const CORE = [
  { key: 'W A S D / ↑ ↓ ← →', vi: 'Đi bộ / lái xe', en: 'Walk / drive' },
  { key: 'Shift', vi: 'Chạy nhanh · Nitro khi đi xe', en: 'Sprint · Nitro while riding' },
  { key: 'Space', vi: 'Phanh (khi đi xe)', en: 'Brake (riding)' },
  { key: 'J / K', vi: 'Nhảy', en: 'Jump' },
  { key: 'E', vi: 'Lên / xuống xe', en: 'Enter / exit vehicle' },
  { key: 'F', vi: 'Đấm', en: 'Punch' },
  { key: 'G', vi: 'Đá', en: 'Kick' },
  { key: 'H', vi: 'Bấm còi (khi đi xe)', en: 'Horn (riding)' },
  { key: 'T', vi: 'Cửa hàng', en: 'Shop' },
  { key: 'L', vi: 'Bảng nhiệm vụ', en: 'Mission board' },
  { key: 'R', vi: 'Đua xe hồ Hoàn Kiếm / đóng kết quả', en: 'Hoan Kiem race / close results' },
  { key: 'M', vi: 'Bản đồ lớn', en: 'Big map' },
  { key: 'V', vi: 'Góc nhìn thứ nhất / thứ ba', en: 'First / third person view' },
  { key: 'P', vi: 'Chế độ chụp ảnh (ẩn HUD)', en: 'Photo mode (hide HUD)' },
  { key: 'N', vi: 'Tắt / bật tiếng', en: 'Mute / unmute' },
  { key: 'Esc', vi: 'Tạm dừng · đóng bảng', en: 'Pause · close panels' },
  { key: 'Chuột / Mouse', vi: 'Xoay camera (bấm vào màn hình để khóa chuột)', en: 'Orbit camera (click the screen to lock the mouse)' },
  { key: 'Cuộn / Wheel', vi: 'Thu phóng camera', en: 'Camera zoom' },
  { key: 'F1', vi: 'Bảng điều khiển này', en: 'This help screen' },
];

const TIPS = [
  { id: 'move', at: 6, vi: 'Mẹo: W/A/S/D để lái, Shift để tăng tốc. Nhấn F1 xem toàn bộ phím.',
    en: 'Tip: W/A/S/D to ride, Shift to boost. Press F1 for all controls.' },
  { id: 'missions', at: 45, vi: 'Mẹo: Nhấn L để mở bảng nhiệm vụ và kiếm tiền.',
    en: 'Tip: Press L to open the mission board and earn money.' },
  { id: 'onfoot', at: 100, vi: 'Mẹo: E để xuống xe hoặc lên một chiếc xe gần đó.',
    en: 'Tip: E to get off, or to hop onto a nearby vehicle.' },
  { id: 'map', at: 170, vi: 'Mẹo: M mở bản đồ lớn · Esc → Cài đặt để chỉnh chuột, âm lượng.',
    en: 'Tip: M opens the big map · Esc → Settings for mouse and volume.' },
];

export function create(ctx) {
  let ov = null, panel = null, wasPaused = false;
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch { seen = {}; }
  const saveSeen = () => { try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch { /* private mode */ } };
  let playT = 0;
  const lang = () => (ctx.hud && ctx.hud.lang === 'en' ? 'en' : 'vi');

  // the HUD's Resume button calls ctx.setPaused if present; main.js never
  // defined it, so Resume hid the menu but left the sim paused
  if (!ctx.setPaused) ctx.setPaused = (p) => { ctx.state.paused = !!p; };

  const css = `#hp-ov{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.45);font-family:system-ui,sans-serif}
#hp-p{width:min(760px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;background:rgba(10,16,32,.95);color:#eee;border:1px solid rgba(255,209,102,.45);border-radius:12px;padding:16px 18px}
#hp-p h2{margin:0 0 4px;color:#ffd166;font-size:20px}#hp-p h3{margin:14px 0 4px;color:#ffd166;font-size:14px;text-transform:uppercase;letter-spacing:.05em}
#hp-p table{width:100%;border-collapse:collapse;font-size:13px}#hp-p td{padding:4px 6px;border-bottom:1px solid rgba(255,255,255,.07);vertical-align:top}
#hp-p td.k{white-space:nowrap;width:1%}#hp-p kbd{display:inline-block;background:#222a3d;border:1px solid #556;border-bottom-width:2px;border-radius:5px;padding:1px 6px;font:600 12px system-ui;color:#fff}
#hp-p td.en{opacity:.65}#hp-p .bar{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}
#hp-p button{font:600 13px system-ui;color:#eee;background:#2a3147;border:1px solid #556;border-radius:7px;padding:7px 12px;cursor:pointer}
#hp-p button:hover{border-color:#ffd166}@media (max-width:560px){#hp-p td.en{display:none}}`;

  function el(tag, cls, parent, text) {
    const e = document.createElement(tag); if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text; if (parent) parent.appendChild(e); return e;
  }
  function collect() {
    const groups = [{ title: ['Điều khiển chính', 'Core controls'], rows: CORE }];
    for (const a of ctx.addons || []) {
      if (!a || !Array.isArray(a.help) || !a.help.length) continue;
      const t = a.helpTitle;
      groups.push({ title: Array.isArray(t) ? t : [t || a.id, t || a.id], rows: a.help.filter(r => r && r.key) });
    }
    return groups;
  }
  function render() {
    panel.textContent = '';
    const en = lang() === 'en';
    el('h2', null, panel, en ? 'Controls · Điều khiển' : 'Điều khiển · Controls');
    for (const g of collect()) {
      // LOI #25: addon help titles/rows carry emoji (🆘🍺📸…) that render as tofu
      // in headless QA fonts — strip at display time, kbd keys (arrows) untouched.
      el('h3', null, panel, noEmoji(en ? g.title[1] : g.title[0]));
      const tb = el('table', null, panel);
      for (const r of g.rows) {
        const tr = el('tr', null, tb);
        const k = el('td', 'k', tr);
        el('kbd', null, k, r.key);
        el('td', 'vi', tr, noEmoji(en ? (r.en || r.vi || '') : (r.vi || r.en || '')));
        el('td', 'en', tr, noEmoji(en ? (r.vi || '') : (r.en || '')));
      }
    }
    const bar = el('div', 'bar', panel);
    const st = (ctx.addons || []).find(a => a && a.id === 'settings');
    if (st && st.open) el('button', null, bar, en ? 'Settings' : 'Cài đặt').onclick = () => { close(); st.open(); };
    el('button', null, bar, en ? 'Close (F1 / Esc)' : 'Đóng (F1 / Esc)').onclick = () => close();
  }
  function open() {
    if (!ov) {
      el('style', null, document.head).textContent = css;
      ov = el('div', null, document.body); ov.id = 'hp-ov';
      panel = el('div', null, ov); panel.id = 'hp-p';
      ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
    }
    if (ov.style.display === 'flex') return;
    wasPaused = !!ctx.state.paused;
    ctx.state.paused = true;
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    render();
    ov.style.display = 'flex';
  }
  function close() {
    if (!ov || ov.style.display !== 'flex') return;
    ov.style.display = 'none';
    ctx.state.paused = wasPaused;
  }
  const isOpen = () => !!(ov && ov.style.display === 'flex');

  // "?" button beside the HUD pause button (DOM injection, no 50_hud.js edit)
  (function addButton() {
    const tr = document.querySelector('.sh-tr');
    if (!tr) return;
    const b = document.createElement('button');
    b.className = 'sh-icbtn'; b.id = 'hp-btn'; b.textContent = '?'; b.title = 'F1';
    b.addEventListener('click', () => { if (ctx.state.started) open(); });
    tr.insertBefore(b, tr.lastChild);   // before the pause button
    // the HUD pause button only shows the menu; make it pause the sim as well
    const pb = tr.lastChild;
    if (pb && pb !== b) pb.addEventListener('click', () => { if (ctx.state.started) ctx.state.paused = true; });
  })();

  return {
    id: 'help',
    open, close,
    get isOpen() { return isOpen(); },
    collect,
    key(e) {
      if (isOpen()) {
        if (e.code === 'Escape' || e.code === 'F1') { close(); return true; }
        return true;                       // overlay owns the keyboard
      }
      if (e.code !== 'F1') return false;
      if (!ctx.state.started) return false;
      const ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return false;
      open();
      return true;
    },
    update(h) {
      if (!ctx.state.started) return;
      // item 3 (2026-12-22): feature-ad toasts stay silent during story missions
      // and are NOT consumed — playT pauses too, so the tips spread over
      // non-story playtime and show up after the story instead of interrupting.
      let storyOn = false;
      try { storyOn = !!(ctx.story && ctx.story.isActive && ctx.story.isActive()); } catch { storyOn = false; }
      if (storyOn) return;
      playT += h;
      for (const t of TIPS) {
        if (seen[t.id] || playT < t.at) continue;
        seen[t.id] = 1; saveSeen();
        if (ctx.hud && ctx.hud.toast) ctx.hud.toast(t.vi, t.en, '#9ad0ff');
        break;                             // at most one tip per step
      }
    },
  };
}
