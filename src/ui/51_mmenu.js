// 51_mmenu.js — mission menu overlay (story batch 2026-12-09): chapters + 15
// missions, story blurbs, keyboard/click selection, self-pausing.
// Toggled by main.js KeyL -> ctx.mmenu.toggle(). Codes against the ctx.missions
// contract (list/chapters/getPrologue/getStory/select/money) — never imports it.
// No top-level side effects: style is injected in createMissionMenu, DOM lazily
// on first open(). All colors hardcoded per spec (gold #ffd54a etc.).

export function createMissionMenu(ctx) {
  // ---- state ----
  let root = null;        // #mm-root (backdrop, full area inside #sh-root)
  let panel = null;       // .mm-panel (scrollable card)
  let opened = false;
  let wasPaused = false;  // ctx.state.paused captured on open(), restored on close
  let selIdx = 0;         // index into the flat id-ordered mission list
  let selOnce = false;    // first open picks active/available mission
  let refreshTimer = null;
  let keyBound = false;

  // ---- tiny helpers ----
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmtVND(n) {
    return Math.round(Number(n) || 0).toLocaleString('vi-VN') + '₫';
  }

  // ---- style (once, scoped to #mm-root so the HUD can never be affected) ----
  function injectStyle() {
    if (document.getElementById('mm-style')) return;
    const st = document.createElement('style');
    st.id = 'mm-style';
    st.textContent = [
      '#mm-root{position:absolute;inset:0;z-index:60;display:none;align-items:center;',
      '  justify-content:center;background:rgba(5,8,12,.72);pointer-events:auto;',
      '  user-select:none;font-family:system-ui,"Segoe UI",sans-serif;color:#f4efe4}',
      '#mm-root *{box-sizing:border-box}',
      '.mm-panel{width:min(640px,92vw);max-height:86vh;overflow-y:auto;overscroll-behavior:contain;',
      '  background:rgba(12,15,20,.96);border:1px solid rgba(255,213,74,.25);border-radius:10px;',
      '  padding:16px 18px 0;box-shadow:0 12px 48px rgba(0,0,0,.65)}',
      '.mm-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px}',
      '.mm-title{color:#ffd54a;font-weight:900;font-size:16px;letter-spacing:1.6px}',
      '.mm-money{color:#66bb6a;font-weight:800;font-size:14px;white-space:nowrap}',
      '.mm-pro{font-style:italic;font-size:12px;line-height:1.5;opacity:.78;margin:7px 0 12px}',
      '.mm-pro .en{font-size:10.5px;opacity:.65}',
      '.mm-ch{margin-bottom:12px}',
      '.mm-chh{display:flex;justify-content:space-between;align-items:baseline;gap:8px;',
      '  border-bottom:1px solid rgba(255,213,74,.18);padding-bottom:3px;margin-bottom:2px}',
      '.mm-cht{color:#ffd54a;font-weight:800;font-size:13px;letter-spacing:.7px}',
      '.mm-chl{font-size:11.5px;font-weight:600;opacity:.6;white-space:nowrap}',
      '.mm-chb{font-style:italic;font-size:11.5px;line-height:1.45;opacity:.68;margin:3px 0 6px}',
      '.mm-chb .en{font-style:normal;font-size:10px;opacity:.6}',
      '.mm-row{display:flex;gap:8px;align-items:baseline;padding:5px 8px;margin:1px 0;cursor:pointer;',
      '  font-size:13px;line-height:1.4;border-left:3px solid transparent;border-radius:0 6px 6px 0}',
      '.mm-row:hover{background:rgba(255,255,255,.05)}',
      '.mm-row.sel{border-left-color:#ffd54a;background:rgba(255,213,74,.10)}',
      '.mm-row.dim{opacity:.45}',
      '.mm-ic{flex:0 0 16px;width:16px;text-align:center}',
      '.mm-desc{margin:2px 6px 8px 27px;font-size:12px;line-height:1.5;color:#b0bec5}',
      '.mm-desc .story{display:block;font-style:italic;margin-top:3px;opacity:.92}',
      '.mm-foot{position:sticky;bottom:0;margin:10px -18px 0;padding:9px 18px 12px;text-align:center;',
      '  background:rgba(12,15,20,.98);border-top:1px solid rgba(255,213,74,.16);',
      '  font-size:12px;letter-spacing:.3px}',
      '.mm-foot .hint{margin-top:3px;font-size:10.5px;opacity:.55}',
    ].join('\n');
    document.head.appendChild(st);
  }
  injectStyle();

  // ---- DOM scaffolding (lazy: #sh-root may not exist until the HUD mounts) ----
  function ensureDom() {
    if (root) {
      if (!root.isConnected) {
        const host0 = document.getElementById('sh-root') || document.body;
        host0.appendChild(root);
      }
      return;
    }
    root = document.createElement('div');
    root.id = 'mm-root';
    panel = document.createElement('div');
    panel.className = 'mm-panel';
    root.appendChild(panel);
    // delegated listeners: survive the 2Hz innerHTML rebuilds of refresh()
    root.addEventListener('click', onClick);
    root.addEventListener('dblclick', onDblClick);
    const host = document.getElementById('sh-root') || document.body;
    host.appendChild(root);
  }

  // ---- data access (everything null-guarded; missions may be mid-rewrite) ----
  function cmpId(a, b) {
    const na = Number(a && a.id);
    const nb = Number(b && b.id);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return String(a && a.id).localeCompare(String(b && b.id));
  }
  function msList() {
    const m = ctx.missions;
    if (!m || typeof m.list !== 'function') return [];
    let arr = [];
    try { arr = m.list() || []; } catch (e) { arr = []; }
    return arr.slice().sort(cmpId);
  }
  function prologueOf() {
    const m = ctx.missions;
    if (!m || typeof m.getPrologue !== 'function') return null;
    try { return m.getPrologue() || null; } catch (e) { return null; }
  }
  function storyOf(id) {
    const m = ctx.missions;
    if (!m || typeof m.getStory !== 'function' || id == null) return null;
    try { return m.getStory(id) || null; } catch (e) { return null; }
  }

  // ---- story gate access (story-split 2026-12-11; all guarded — story may be absent) ----
  function storyStatus() {
    const s = ctx.story;
    if (!s || typeof s.status !== 'function') return null;
    try { return s.status() || null; } catch (e) { return null; }
  }
  function storyBusy() {
    const s = ctx.story;
    if (!s || typeof s.busy !== 'function') return false;
    try { return !!s.busy(); } catch (e) { return false; }
  }
  function storyPending() {
    const s = ctx.story;
    if (!s || typeof s.pending !== 'function') return false;
    try { return !!s.pending(); } catch (e) { return false; }
  }

  // ---- render (cheap innerHTML rebuild at 2Hz is fine for 15 rows) ----
  // story-split: board = [cốt truyện status] + [VIỆC VẶT — 15 nhiệm vụ cũ, flat].
  // Old chapter sections are gone: while the story runs the side jobs are dimmed
  // and locked; the player starts them only by choosing a row here.
  function render() {
    if (!panel) return;
    const list = msList();
    if (selIdx < 0 || selIdx >= list.length) selIdx = 0;
    const sid = list[selIdx] != null ? String(list[selIdx].id) : null;
    const stBefore = panel.scrollTop;   // keep scroll position across refreshes
    const money = Number(ctx.missions && ctx.missions.money) || 0;
    let h = headerHtml(money, prologueOf());
    const st = storyStatus();
    if (st) h += storyHtml(st);
    h += sideSectionHtml(list, sid, storyBusy());
    h += footerHtml();
    panel.innerHTML = h;
    panel.scrollTop = stBefore;
  }

  // story status block (chapter title + running / next / done state)
  function storyHtml(st) {
    const busy = !!st.busy;
    const state = busy ? '▶ đang chạy' : (st.allDone ? '✔ hoàn thành' : '▶ tiếp: ' + (st.nextTitle || st.next || ''));
    let h = '<div class="mm-ch"><div class="mm-chh"><span class="mm-cht">CỐT TRUYỆN — '
      + esc(st.chapter || '') + '</span><span class="mm-chl">' + esc(state) + '</span></div>';
    h += busy
      ? '<div class="mm-chb">Nhiệm vụ cốt truyện đang chạy — việc vặt tạm khóa, không chạy song song.'
        + '<span class="en">Story mission running — side jobs are locked.</span></div>'
      : '<div class="mm-chb">Vào game là cốt truyện tự tiếp — tìm người phát nhiệm vụ (phím Q).'
        + '<span class="en">Follow the story — talk to the mission giver (Q).</span></div>';
    return h + '</div>';
  }

  // flat "VIỆC VẶT" section: the 15 legacy missions, one list, no chapters
  function sideSectionHtml(list, sid, busy) {
    let h = '<div class="mm-ch"><div class="mm-chh"><span class="mm-cht">VIỆC VẶT — NHIỆM VỤ PHỤ</span>'
      + (busy ? '<span class="mm-chl">🔒 khóa khi cốt truyện đang chạy</span>'
              : '<span class="mm-chl">tự chọn · không chạy song song cốt truyện</span>')
      + '</div>';
    h += '<div class="mm-chb">15 nhiệm vụ cũ — chỉ bắt đầu khi bạn tự chọn ở đây.'
      + '<span class="en">Legacy missions — start only by choosing a row here.</span></div>';
    for (const m of list) {
      const sel = sid != null && String(m && m.id) === sid;
      h += rowHtml(m, busy, sel);
      if (sel) h += selDetailHtml(m);
    }
    return h + '</div>';
  }

  function headerHtml(money, pro) {
    let h = '<div class="mm-head"><div class="mm-title">NHIỆM VỤ — CHUYẾN XE ÔM HÀ NỘI</div>'
      + '<div class="mm-money">Túi: ' + fmtVND(money) + '</div></div>';
    if (pro && (pro.vi || pro.en)) {
      h += '<div class="mm-pro">' + esc(pro.vi || '')
        + (pro.en ? ' <span class="en">' + esc(pro.en) + '</span>' : '') + '</div>';
    }
    return h;
  }

  // ---- mission rows ----
  const ICON = {
    done: ['✔', '#66bb6a'], active: ['▶', '#ffd54a'],
    available: ['○', '#cfd8dc'], locked: ['🔒', '#78909c'],
  };

  function rowHtml(m, chLocked, sel) {
    const st = (m && m.status) || 'available';
    // a locked chapter dims every row and shows the padlock regardless of the
    // per-mission status (Enter still routes through the real status below)
    let ic = chLocked ? ICON.locked : (ICON[st] || ICON.available);
    const dim = chLocked || st === 'locked';
    let title = '';
    if (chLocked) title = (m && m.lockedWhy) || 'Chương chưa mở khóa';
    else if (st === 'locked') title = (m && m.lockedWhy) || '';
    const cls = 'mm-row' + (sel ? ' sel' : '') + (dim ? ' dim' : '');
    return '<div class="' + cls + '" data-id="' + esc(m && m.id) + '"'
      + (title ? ' title="' + esc(title) + '"' : '') + '>'
      + '<span class="mm-ic" style="color:' + ic[1] + '">' + ic[0] + '</span>'
      + '<span class="mm-tt">' + esc(m && m.id != null ? m.id : '?') + '. '
      + esc(m && m.vi) + ' — ' + fmtVND(m && m.reward) + '</span></div>';
  }

  // story presentation under the SELECTED row: desc + intro line
  function selDetailHtml(m) {
    const desc = (m && m.desc) || '';
    const st = storyOf(m && m.id);
    const intro = (st && st.introVi) || '';
    if (!desc && !intro) return '';
    return '<div class="mm-desc">' + esc(desc)
      + (intro ? '<span class="story">' + esc(intro) + '</span>' : '') + '</div>';
  }

  function footerHtml() {
    // menu-only (user rule 2026-12-09): beacons are location hints, the ONLY
    // way to start is selecting a row here — no more "walk into the beacon".
    // Plus (user 2026-12-09): free race is a story reward — show its unlock
    // state right on the board so R never feels like a surprise/toy.
    let race = '';
    try {
      const m = ctx.missions;
      const done = (m && m.doneIds) || [];
      const open = typeof done.indexOf === 'function' && done.indexOf(5) >= 0;
      race = open
        ? '<div class="hint" style="color:#8bc34a">✅ Đua tự do (phím R): ĐÃ MỞ — 2 vòng hồ Gươm</div>'
        : '<div class="hint">🔒 Đua tự do (phím R): khóa — hoàn thành NV5 "Đua xe hồ Tây" để mở</div>';
    } catch (e) { race = ''; }
    // story-split: gold beacons stay hidden while story missions are pending —
    // don't promise markers the player can't see; while busy, Enter is refused.
    const busy = storyBusy();
    const pend = storyPending();
    const main = busy
      ? '↑↓ xem · L/Esc đóng — cốt truyện đang chạy, việc vặt tạm khóa'
      : '↑↓ chọn · Enter nhận nhiệm vụ · L/Esc đóng';
    const hint = pend
      ? ''
      : '<div class="hint">Cột mốc vàng trong thế giới chỉ báo vị trí — phải chọn ở đây thì nhiệm vụ mới bắt đầu</div>';
    return '<div class="mm-foot">' + main + hint + race + '</div>';
  }

  // ---- selection ----
  function selId() {
    const list = msList();
    if (!list.length) return null;
    return list[selIdx] != null ? list[selIdx].id : list[0].id;
  }
  function initSel(list) {
    // first open: jump to the active mission, else the first available one
    let i = list.findIndex((m) => m && m.status === 'active');
    if (i < 0) i = list.findIndex((m) => m && m.status === 'available');
    selIdx = i >= 0 ? i : 0;
  }
  function moveSel(d) {
    const n = msList().length;
    if (!n) return;
    selIdx = (((selIdx + d) % n) + n) % n;   // wraparound
    refresh();
  }
  function toastIt(vi, en, color) {
    if (ctx.hud && typeof ctx.hud.toast === 'function') {
      try { ctx.hud.toast(vi, en, color); } catch (e) { /* hud not ready */ }
    }
  }
  function trySelect(id) {
    const m = ctx.missions;
    if (!m || typeof m.select !== 'function' || id == null) return;
    const mm = msList().find((x) => String(x && x.id) === String(id));
    if (!mm) return;
    const st = mm.status;
    if (st === 'locked') { toastIt('Nhiệm vụ chưa mở khóa', 'Locked', 0xef5350); return; }
    if (st === 'done') { toastIt('Đã hoàn thành', 'Done', 0x66bb6a); return; }
    // story-split: while a story mission runs, side jobs can't be picked up
    if (storyBusy()) {
      toastIt('Đang có nhiệm vụ cốt truyện — hoàn thành trước khi nhận việc vặt',
        'Story mission running — finish it before taking side work', 0xef5350);
      return;
    }
    // available | active -> hand over to the missions module (it toasts why on false)
    let ok = false;
    try { ok = !!m.select(id); } catch (e) { ok = false; }
    if (ok) close();
  }

  // ---- pointer (delegated on #mm-root; survives innerHTML rebuilds) ----
  function onClick(e) {
    if (!opened) return;
    if (e.target === root) { close(); return; }        // backdrop click
    if (e.detail >= 2) return;                          // second click of a dblclick
    const row = e.target && e.target.closest ? e.target.closest('.mm-row') : null;
    if (!row) return;
    const list = msList();
    const i = list.findIndex((m) => String(m && m.id) === String(row.dataset ? row.dataset.id : ''));
    if (i < 0) return;
    if (i === selIdx) { trySelect(selId()); return; }   // click-again = accept
    selIdx = i;
    refresh();
  }
  function onDblClick(e) {
    if (!opened) return;
    const row = e.target && e.target.closest ? e.target.closest('.mm-row') : null;
    if (!row) return;
    trySelect(row.dataset ? row.dataset.id : null);
  }

  // ---- keyboard: CAPTURE phase so main.js bubble handlers (Esc pause-toggle,
  // KeyE enter-vehicle) never see these five keys while the menu is open ----
  function onKey(e) {
    const c = e && e.code;
    if (c !== 'ArrowUp' && c !== 'ArrowDown' && c !== 'Enter' && c !== 'KeyL' && c !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    if (c === 'ArrowUp') moveSel(-1);
    else if (c === 'ArrowDown') moveSel(1);
    else if (c === 'Enter') { if (!e.repeat) trySelect(selId()); }
    else close();                                       // KeyL / Escape
  }

  // ---- open / close / toggle / refresh ----
  function open() {
    const m = ctx.missions;
    if (!m || typeof m.list !== 'function') return;     // missions not ready: safe no-op
    if (opened) return;
    ensureDom();
    if (!root) return;
    wasPaused = !!(ctx.state && ctx.state.paused);
    if (ctx.state) ctx.state.paused = true;             // self-pause; loop skips while paused
    const list = msList();
    if (!selOnce && list.length) { initSel(list); selOnce = true; }
    if (selIdx >= list.length) selIdx = 0;
    opened = true;                 // before refresh(): refresh() guards on opened
    root.style.display = 'flex';
    refresh();
    window.addEventListener('keydown', onKey, true);
    keyBound = true;
    if (refreshTimer == null) refreshTimer = setInterval(refresh, 500);
  }
  function close() {
    if (!opened) return;
    opened = false;
    if (root) root.style.display = 'none';
    if (keyBound) { window.removeEventListener('keydown', onKey, true); keyBound = false; }
    if (refreshTimer != null) { clearInterval(refreshTimer); refreshTimer = null; }
    if (ctx.state) ctx.state.paused = wasPaused;
  }
  function toggle() { if (opened) close(); else open(); }
  function refresh() { if (opened) render(); }

  return {
    open, close, toggle, refresh,
    get isOpen() { return opened; },
    get selId() { return selId(); },
  };
}