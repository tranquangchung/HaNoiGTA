// help.js — controls / help overlay (F1 or the "?" button next to pause).
// Data-driven: the core controls from main.js are listed here; every addon
// may add rows through an optional `help` array on its hook object (see the
// contract in addons/index.js). Rows are collected each time the overlay opens,
// so new addons show up without touching this file.
import { noEmoji } from '../core/noemoji.js';
// First-run onboarding tips moved to tips.js (Q1B mục 2): one hint at a time,
// dismiss-on-do, 60s window — the old timer toasts here broke "one at a time".

// VIEC code12: one short board — three keys (E/B/Q) do everything near you,
// nearby.js shows the live hint for whatever you stand next to. ~15 lines,
// four sections; addon help arrays still exist (collect()) but are not shown.
const CORE = [
  { title: ['Đi lại', 'Getting around'], rows: [
    { key: '↑ ↓ ← →', vi: 'Đi bộ / lái xe', en: 'Walk / drive' },
    { key: 'Shift', vi: 'Chạy nhanh · nitro khi đi xe', en: 'Sprint · nitro while riding' },
    { key: 'Space', vi: 'Phanh khi đi xe · nhấn theo nhịp khi dzô bia, rít thuốc lào', en: 'Brake while riding · on the beat to clink beers / hit the pipe' },
    { key: 'J / K', vi: 'Nhảy', en: 'Jump' },
    { key: 'E', vi: 'Lên / xuống mọi thứ: xe, thuyền vịt, ca nô, tàu điện — gợi ý hiện sẵn khi đứng gần', en: 'Board / exit everything: vehicles, boats, speedboats, metro — a hint appears when you are close' },
    { key: 'H / V', vi: 'Còi · góc nhìn thứ nhất / thứ ba · chuột xoay, cuộn thu phóng', en: 'Horn · first / third person · mouse orbits, wheel zooms' },
  ] },
  { title: ['Làm việc với xung quanh (E, B, Q)', 'Working with the area (E, B, Q)'], rows: [
    { key: 'B', vi: 'Mua đồ ăn ở quán, hàng rong · đổ xăng · ngồi / đứng dậy quán bia hơi · mua đồ ở phố nghề · vào tiệm độ xe', en: 'Buy food at shops and vendors · refuel · sit / stand at the bia hoi stall · buy guild-street goods, tune the bike' },
    { key: 'Q', vi: 'Nói chuyện, nhận nhiệm vụ (đứng gần người có cờ vàng / biển tên) · bán bánh mì ở quầy', en: 'Talk, take missions (near the person with the gold flag / name tag) · sell bánh mì at the stall' },
    { key: '—', vi: 'Đứng gần chỗ nào thì phía dưới màn hình hiện sẵn phím cần bấm ở chỗ đó', en: 'The hint under the screen always matches whatever is near you and the key to press' },
  ] },
  { title: ['Đánh, đá', 'Fighting'], rows: [
    { key: 'F / G', vi: 'Đấm / đá', en: 'Punch / kick' },
  ] },
  { title: ['Đua tự do (R)', 'Free race (R)'], rows: [
    { key: 'R', vi: 'Đua 2 vòng hồ Gươm lúc đang cầm lái xe 2 bánh; từ xa thì R chỉ đường tới vạch xuất phát. Mở sau nhiệm vụ 31.', en: 'Race 2 laps around Hoan Kiem lake while riding a two-wheeler; far away, R routes you to the start line. Unlocked after mission 31.' },
  ] },
  { title: ['Bảng và cài đặt', 'Boards and settings'], rows: [
    { key: 'L / I / M', vi: 'Bảng nhiệm vụ / điện thoại / bản đồ lớn', en: 'Mission board / phone (jobs without a street spot) / big map' },
    { key: 'T', vi: 'Cửa hàng', en: 'Shop' },
    { key: 'P / N', vi: 'Chế độ chụp ảnh (ẩn hết chữ trên màn hình) / tắt, bật tiếng', en: 'Photo mode (hide HUD) / mute' },
    { key: 'Esc / F1', vi: 'Tạm dừng, đóng bảng / bảng hướng dẫn này', en: 'Pause, close panels / this board' },
  ] },
];

// how to play, above the key list; also opens by itself the first time
const HOW = [
  // VIEC lỗi 29: giải thích rõ ba thanh — trước giờ chủ game không hiểu chúng liên quan thế nào
  ['MÁU (thanh đỏ): chỉ mất khi tông xe, ngã, bị đánh hoặc rơi xuống nước. Hết máu thì vào viện, mất tiền.', 'HEALTH (red bar): only drops from crashes, falls, hits or water. At zero you wake at the hospital, out of pocket.'],
  ['NO BỤNG (thanh cam): tụt dần theo giờ. Ăn ở quán hoặc hàng rong (phím B) là đầy lại. Dưới 20 là đói, thể lực không tự hồi nữa.', 'BELLY (orange bar): drains over time. Eat (B at shops / vendors) to fill it; below 20 your stamina stops refilling on its own.'],
  ['THỂ LỰC (thanh xanh): giữ Shift chạy nhanh thì tụt. Bụng còn no thì đứng nghỉ là tự hồi, muốn nhanh thì uống trà đá, cà phê.', 'STAMINA: spent by holding Shift to sprint, refills when you rest with a full belly. Out of breath? Drink coffee or iced tea, or eat.'],
  ['Bấm vào bảng nhiệm vụ (hoặc bấm L rồi chọn nhiệm vụ) để cắm một lá cờ vàng trên bản đồ, theo đó tới người giao.', 'Click the mission panel (or press L and pick the mission) to put a gold flag on the map, then go there.'],
  ['Tới nơi thì bấm Q để nói chuyện. Việc cần làm luôn ghi ở góc trên bên trái.', 'Press Q there to talk. What to do next is always written at the top left.'],
  ['Bấm E để lên hoặc xuống xe. Quên việc đang làm thì bấm L.', 'Press E to get on or off a vehicle. Lost track of your task? Press L.'],
  ['Đừng vượt đèn đỏ hay đâm người: công an sẽ đuổi. Màn hình hiện ngôi sao là đang bị truy nã: chạy thật xa rồi trốn tới khi sao tắt hết.', 'Do not run red lights or hit people: the police will chase you. If you have stars, get away and hide until they are gone.'],
  ['TEM 0/30 ở góc phải: 30 con tem Hà Nội xưa giấu khắp phố, chạm vào là được tiền.', 'STAMPS 0/30 at the right: 30 old Hanoi stamps hidden around town, touch one for cash.'],
  ['Xong một nhiệm vụ là mở nhiệm vụ kế tiếp. Có 50 nhiệm vụ, tự lưu.', 'Each mission unlocks the next. There are 50, saved automatically.'],
];
const SEEN = 'hanoi36_guide';

export function create(ctx) {
  let ov = null, panel = null, wasPaused = false;
  const lang = () => (ctx.hud && ctx.hud.lang === 'en' ? 'en' : 'vi');

  // the HUD's Resume button calls ctx.setPaused if present; main.js never
  // defined it, so Resume hid the menu but left the sim paused
  if (!ctx.setPaused) ctx.setPaused = (p) => { ctx.state.paused = !!p; };

  const css = `#hp-ov{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.45);font-family:system-ui,sans-serif}
#hp-p{width:min(760px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;background:rgba(10,16,32,.95);color:#eee;border:1px solid rgba(255,209,102,.45);border-radius:12px;padding:16px 18px}
#hp-p h2{margin:0 0 4px;color:#ffd166;font-size:20px}#hp-p h3{margin:14px 0 4px;color:#ffd166;font-size:14px;text-transform:uppercase;letter-spacing:.05em}
#hp-p ol{margin:6px 0 0;padding-left:22px;font-size:14px;line-height:1.55}
#hp-p table{width:100%;border-collapse:collapse;font-size:13px}#hp-p td{padding:4px 6px;border-bottom:1px solid rgba(255,255,255,.07);vertical-align:top}
#hp-p td.k{white-space:nowrap;width:1%}#hp-p kbd{display:inline-block;background:#222a3d;border:1px solid #556;border-bottom-width:2px;border-radius:5px;padding:1px 6px;font:600 12px system-ui;color:#fff}
#hp-p td.en{opacity:.65}#hp-p .bar{position:sticky;bottom:-16px;padding:10px 0;background:rgba(10,16,32,.96);display:flex;gap:8px;justify-content:flex-end;margin-top:14px}
#hp-p button{font:600 13px system-ui;color:#eee;background:#2a3147;border:1px solid #556;border-radius:7px;padding:7px 12px;cursor:pointer}
#hp-p button:hover{border-color:#ffd166}@media (max-width:560px){#hp-p td.en{display:none}}`;

  function el(tag, cls, parent, text) {
    const e = document.createElement(tag); if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text; if (parent) parent.appendChild(e); return e;
  }
  // fixed four-section board (VIEC code12); addon help arrays are kept for
  // compatibility but no longer listed — the board must stay ~15 lines
  function collect() { return CORE; }
  function render() {
    panel.textContent = '';
    const en = lang() === 'en';
    el('h2', null, panel, en ? 'Controls · Điều khiển' : 'Điều khiển · Controls');
    el('h3', null, panel, en ? 'How to play' : 'Cách chơi');
    const ol = el('ol', null, panel);
    for (const r of HOW) el('li', null, ol, en ? r[1] : r[0]);
    for (const g of collect()) {
      // LOI #25: emoji in titles/rows render as tofu in headless QA fonts —
      // strip at display time, kbd keys (arrows) untouched.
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
  let btn = null, btnLang = '', first = false;
  function label() { const l = lang(); if (btn && l !== btnLang) { btnLang = l; btn.textContent = l === 'en' ? '? Help' : '? Hướng dẫn'; } }
  // first visit: the guide opens once, as soon as the opening scenes are over
  const startBtn = document.querySelector('#sh-title .primary');
  if (startBtn) startBtn.addEventListener('click', () => { try { first = !localStorage.getItem(SEEN); } catch { /* private */ } });
  (function addButton() {
    const tr = document.querySelector('.sh-tr');
    if (!tr) return;
    const b = document.createElement('button');
    b.className = 'sh-icbtn'; b.id = 'hp-btn'; b.title = 'F1'; b.style.whiteSpace = 'nowrap'; btn = b; label();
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
    frame() {
      label();
      if (!first || !ctx.state.started || ctx.state.paused) return;
      const s = ctx.story, ph = s && s.debug && s.debug.info ? s.debug.info().phase : null;
      if (ph === 'intro' || ph === 'card' || ph === 'talk' || ph === 'dialog') return;
      first = false;
      try { localStorage.setItem(SEEN, '1'); } catch { /* private */ }
      open();
    },
    key(e) {
      if (isOpen()) {
        if (e.code === 'Escape' || e.code === 'F1') { close(); return true; }
        // VIEC code57 #3: arrows / PgUp / PgDn / Home / End scroll the panel
        if (panel && panel.scrollHeight > panel.clientHeight) {
          const step = Math.max(60, panel.clientHeight * 0.85);
          if (e.code === 'ArrowDown') { panel.scrollTop = Math.min(panel.scrollTop + step, panel.scrollHeight); return true; }
          if (e.code === 'ArrowUp') { panel.scrollTop = Math.max(panel.scrollTop - step, 0); return true; }
          if (e.code === 'PageDown') { panel.scrollTop += step; return true; }
          if (e.code === 'PageUp') { panel.scrollTop = Math.max(panel.scrollTop - step, 0); return true; }
          if (e.code === 'Home') { panel.scrollTop = 0; return true; }
          if (e.code === 'End') { panel.scrollTop = panel.scrollHeight; return true; }
        }
        return true;                       // overlay owns the keyboard
      }
      if (e.code !== 'F1') return false;
      if (!ctx.state.started) return false;
      const ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return false;
      open();
      return true;
    },
  };
}
