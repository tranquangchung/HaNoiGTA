// talklog.js — "Xem lại thoại": every story line and every longer message the
// player was shown, kept so a joke that went by too fast can be read again.
// Opened from the phone (I) or the pause menu (Esc). ctx.talkLog.add(sp, vi).
const KEY = 'hanoigta_talklog', MAX = 300;
const noEmoji = (s) => String(s == null ? '' : s).trim();

export function create(ctx) {
  let list = [], open = false, wasPaused = false, dirty = false, saveT = 0, phoneApp = false;
  try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(a)) list = a.filter((x) => x && x.t).slice(-MAX); } catch { /* fresh */ }
  const curTitle = () => {
    try { const i = ctx.story.debug.info(); return ctx.story.titleOf ? ctx.story.titleOf(i.cur || i.giver) || '' : ''; } catch { return ''; }
  };
  function add(sp, text, title) {
    const t = noEmoji(text), s = noEmoji(sp);
    if (!t) return;
    for (let i = list.length - 1; i >= 0 && i >= list.length - 4; i--) if (list[i].t === t && list[i].s === s) return;
    list.push({ m: title || curTitle() || (list.length ? list[list.length - 1].m : ''), s, t });
    if (list.length > MAX) list.splice(0, list.length - MAX);
    dirty = true;
  }
  ctx.talkLog = { add, get list() { return list.slice(); }, open: () => setOpen(true) };

  const st = document.createElement('style');
  st.textContent = '#tlog{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(4,6,14,.72)}' +
    '#tlog .bx{width:min(680px,94vw);max-height:86vh;display:flex;flex-direction:column;background:rgba(14,17,30,.97);border:1px solid rgba(255,209,102,.4);border-radius:12px;color:#eef;font:15px/1.5 system-ui}' +
    '#tlog .hd{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;font-weight:800;color:#ffd166;border-bottom:1px solid rgba(255,255,255,.1)}' +
    '#tlog .hd button{background:none;border:1px solid rgba(255,255,255,.3);color:#eef;border-radius:7px;padding:4px 12px;font:inherit;font-size:13px;cursor:pointer}' +
    '#tlog .ls{overflow-y:auto;padding:6px 16px 16px;overscroll-behavior:contain}' +
    '#tlog .m{margin:14px 0 4px;font-weight:800;color:#ff9d5c;font-size:13px}' +
    '#tlog .r{margin:5px 0;overflow-wrap:break-word}#tlog .r b{color:#ffd166;margin-right:6px}#tlog .r.n{color:#b9c2d8;font-style:italic}';
  document.head.appendChild(st);
  const root = document.createElement('div'); root.id = 'tlog';
  const bx = document.createElement('div'); bx.className = 'bx'; root.appendChild(bx);
  const hd = document.createElement('div'); hd.className = 'hd';
  const ttl = document.createElement('span'); ttl.textContent = 'XEM LẠI THOẠI';
  const xb = document.createElement('button'); xb.textContent = 'Đóng (Esc)';
  hd.append(ttl, xb);
  const ls = document.createElement('div'); ls.className = 'ls';
  bx.append(hd, ls); document.body.appendChild(root);
  xb.addEventListener('click', () => setOpen(false));
  root.addEventListener('click', (e) => { if (e.target === root) setOpen(false); });
  for (const ev of ['mousedown', 'wheel', 'touchmove', 'pointerdown']) root.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });

  function render() {
    ls.textContent = '';
    if (!list.length) { const r = document.createElement('div'); r.className = 'r n'; r.textContent = 'Chưa có câu nào. Đi nói chuyện với người ta đã.'; ls.appendChild(r); return; }
    let m = null;
    for (const x of list) {
      if (x.m !== m) { m = x.m; if (m) { const h = document.createElement('div'); h.className = 'm'; h.textContent = m; ls.appendChild(h); } }
      const r = document.createElement('div'); r.className = 'r' + (x.s ? '' : ' n');
      if (x.s) { const b = document.createElement('b'); b.textContent = x.s + ':'; r.appendChild(b); }
      r.appendChild(document.createTextNode(x.t)); ls.appendChild(r);
    }
    ls.scrollTop = ls.scrollHeight;
  }
  function setOpen(o) {
    if (!!o === open) return;
    open = !!o;
    if (open) {
      wasPaused = !!(ctx.state && ctx.state.paused); if (ctx.state) ctx.state.paused = true;
      root.style.display = 'flex'; render();
      if (document.exitPointerLock) { try { document.exitPointerLock(); } catch { /* not locked */ } }
    } else { root.style.display = 'none'; if (ctx.state) ctx.state.paused = wasPaused; }
  }
  function save() { if (!dirty) return; dirty = false; try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* full */ } }
  function mountButtons() {
    const card = document.querySelector('#sh-pausemenu .sh-card');
    if (card && !document.getElementById('tlog-pausebtn')) {
      const b = document.createElement('button'); b.className = 'sh-btn'; b.id = 'tlog-pausebtn'; b.textContent = 'Xem lại thoại';
      b.addEventListener('click', () => setOpen(true));
      const ref = document.getElementById('st-pausebtn');
      if (ref) ref.after(b); else card.appendChild(b);
    }
    const ph = ctx.addons && ctx.addons.find ? ctx.addons.find((a) => a && a.id === 'phone') : null;
    if (!phoneApp && ph && typeof ph.registerApp === 'function') {
      try { phoneApp = !!ph.registerApp({ id: 'talklog', icon: '💬', vi: 'Xem lại thoại', en: 'Dialogue log', bg: '#3b4a7a', open: () => setOpen(true) }); } catch { /* optional */ }
    }
  }
  window.addEventListener('pagehide', save);
  return {
    id: 'talklog',
    helpTitle: ['Xem lại thoại', 'Dialogue log'],
    help: [{ key: 'I / Esc', vi: 'Đọc lại các câu đã qua: mở điện thoại hoặc bảng tạm dừng, chọn "Xem lại thoại"', en: 'Read past lines: phone or pause menu, "Xem lại thoại"' }],
    get isOpen() { return open; }, setOpen,
    key(e) {
      if (!open) return false;
      if (e.code === 'Escape') setOpen(false);
      else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') ls.scrollTop += e.code === 'ArrowUp' ? -80 : 80;
      return true;
    },
    start() { mountButtons(); },
    update(h) { saveT += h; if (saveT < 3) return; saveT = 0; mountButtons(); save(); },
  };
}
