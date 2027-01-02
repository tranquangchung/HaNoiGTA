// 51_mmenu.js — mission menu overlay.
// GOPY #55 (2026-12-22): nhật ký nhiệm vụ (VIEC 37 bài: 6 nhóm × 37 nhiệm vụ,
// KHÔNG khoá — bài nào cũng chọn được ngay, bỏ số bài, dấu tích ✔ + đếm "đã xong
// x/37", tên + người giao + địa điểm + thưởng, mở ra
// nhảy tới nhiệm vụ hiện tại, khối đầu: đang làm gì/tìm ai/ở đâu/còn bao xa +
// nút "Chỉ đường" đặt dấu đích). Nhiệm vụ đã xong chơi lại được qua đường
// ctx.story.debug.start (khung chống nhân thưởng: succeed() chỉ cộng reward khi
// firstWin; startMission() tự cleanupMission nên không hỏng tiến độ).
// 15 nhiệm vụ ĐỜI ĐẦU (ctx.missions) vẫn còn dùng (beacon thế giới, cua tự do)
// nên giữ bên dưới mục "VIỆC PHỤ" nguyên hành vi cũ.
// Toggled by main.js KeyL -> ctx.mmenu.toggle(). Dữ liệu truyện đọc từ
// window.__HN_STORY__ (story_data.js tự gắn lúc boot — chạy được cả bản đóng gói)
// + ctx.story.debug.info() (tiến độ/đích do khung giữ). Không sửa story.js.
// No top-level side effects: style is injected in createMissionMenu, DOM lazily
// on first open(). All colors hardcoded per spec (gold #ffd166 etc.).
// code46 VIEC: mục TÀI CHÍNH đứng đầu bảng (trên Chương 1) — ví/xăng/bụng +
// Chạy Grap / Buôn bán / (Đổ xăng, Ăn uống khi cần). data tĩnh lấy từ life_data.
import { PLACES as LIFE_PLACES } from '../addons/life_data.js';
import { drawIcon } from '../addons/mapicons.js';

export function createMissionMenu(ctx) {
  // ---- state ----
  let root = null;        // #mm-root (backdrop, full area inside #sh-root)
  let panel = null;       // .mm-panel (scrollable card)
  let opened = false;
  let wasPaused = false;  // ctx.state.paused captured on open(), restored on close
  let selIdx = 0;         // index into the flat nav list (story rows then side rows)
  let refreshTimer = null;
  let keyBound = false;
  let logMark = null;     // GOPY #55 "Chỉ đường" fallback: {x, z, label} — tự xoá khi tới gần

  // ---- tiny helpers ----
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmtVND(n) {
    return Math.round(Number(n) || 0).toLocaleString('vi-VN') + '₫';
  }
  function fmtD(d) {
    d = Math.round(Number(d) || 0);
    return d < 1000 ? d + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km';
  }
  function gShort(g) {
    const n = (g && (g.short || g.name)) || '?';
    return String(n).split(' (')[0];
  }
  function gWhere(g) {
    return (g && g.where && (g.where.vi || g.where.en)) || '';
  }
  function objVi(m) {
    return (m && m.objective && (m.objective.vi || m.objective.en)) || (m && m.desc) || '';
  }
  // code37: ví thật để báo "còn thiếu" (cùng nguồn với headerTúi: player.state.money)
  function walletMoney() {
    const ps = ctx.player && ctx.player.state ? ctx.player.state.money : null;
    return (typeof ps === 'number') ? ps : null;
  }
  function shortTxt(need) {
    const w = walletMoney();
    return (need > 0 && w != null && w < need)
      ? ' <span class="mm-short">(còn thiếu ' + fmtVND(need - w) + ')</span>' : '';
  }
  // ---- code46 VIEC #1: helpers cho mục TÀI CHÍNH ----
  function lifeAddon() {
    for (const a of (ctx.addons || [])) if (a && a.id === 'life') return a;
    return null;
  }
  function fedNow() {
    const L = lifeAddon();
    try {
      const s = L && L.debug && L.debug.stats;
      return (s && typeof s.fed === 'number') ? s.fed : null;
    } catch (e) { return null; }
  }
  function bellyWord(f) {
    if (f == null) return '?';
    return f > 70 ? 'no' : (f > 20 ? 'hơi đói' : 'đói lả');
  }
  // lít xăng còn lại: xe đang ngồi, không thì xe mình (cùng nguồn fuel.js)
  function fuelNow() {
    // code46: fuel.js không gắn ctx.fuel — tìm trong ctx.addons như nearby.js
    let F = ctx.fuel;
    if (!F) { for (const a of (ctx.addons || [])) if (a && a.id === 'fuel') { F = a; break; } }
    if (!F || typeof F.fuelOf !== 'function') return null;
    try {
      const ps = (ctx.player && ctx.player.state) || {};
      const v = (!ps.onFoot && ps.vehicle) ? ps.vehicle : (ctx.startVehicle || ps.vehicle);
      return v ? F.fuelOf(v) : null;
    } catch (e) { return null; }
  }
  function nearestOf(arr, getX, getZ) {
    const ps = (ctx.player && ctx.player.state) || {};
    let best = null, bd = 1e12;
    for (const s of (arr || [])) {
      const d = Math.hypot((ps.x || 0) - getX(s), (ps.z || 0) - getZ(s));
      if (d < bd) { bd = d; best = s; }
    }
    return best ? { s: best, d: bd } : null;
  }
  function nearestShop() {
    // code66: trade addon không gắn ctx.trade — tìm trong ctx.addons như fuelNow()
    let T = ctx.trade;
    if (!T) { for (const a of (ctx.addons || [])) if (a && a.id === 'trade') { T = a; break; } }
    if (!T || !Array.isArray(T.shops) || !T.shops.length) return null;
    const n = nearestOf(T.shops, (s) => s.x, (s) => s.z);
    return n ? { vi: n.s.vi, x: n.s.x, z: n.s.z, d: n.d } : null;
  }
  function nearestFuel() {
    // code66: fuel addon không gắn ctx.fuel — tìm trong ctx.addons như fuelNow()
    let F = ctx.fuel;
    if (!F) { for (const a of (ctx.addons || [])) if (a && a.id === 'fuel') { F = a; break; } }
    if (!F || !Array.isArray(F.stations) || !F.stations.length) return null;
    const n = nearestOf(F.stations, (s) => s.x, (s) => s.z);
    return n ? { x: n.s.x, z: n.s.z, d: n.d, price: F.PRICE } : null;
  }
  // bản sao inHours của life.js (close < open => qua meia đêm) — life không export
  function inHoursLocal(hs, h) {
    for (const r of (hs || [])) {
      const o = r[0], c = r[1];
      if (c > o ? (h >= o && h < c) : (h >= o || h < c)) return true;
    }
    return false;
  }
  // chỗ ăn uống ĐANG MỞ gần nhất + giá rẻ nhất (VIEC #1 dòng "Ăn uống")
  function nearestFood() {
    const L = lifeAddon();
    const lp = (L && L.debug && Array.isArray(L.debug.places)) ? L.debug.places : [];
    const byId = {};
    for (const p of lp) byId[p.id] = p;
    let clock = 12;
    // code66: life.js gắn debug.clock là HÀM (clockH), không phải số — gọi nó
    try {
      const c = L && L.debug ? L.debug.clock : null;
      if (typeof c === 'number') clock = c;
      else if (typeof c === 'function') clock = c();
    } catch (e) { /* ignore */ }
    const ps = (ctx.player && ctx.player.state) || {};
    let best = null;
    for (const pl of (LIFE_PLACES || [])) {
      const items = (pl.items || []).filter((it) => Number(it.cost) > 0);
      if (!items.length) continue;
      const live = byId[pl.id];
      const open = live ? live.open !== false : inHoursLocal(pl.hours, clock);
      if (!open) continue;
      const cheap = items.reduce((a, b) => (Number(b.cost) < Number(a.cost) ? b : a), items[0]);
      const d = Math.hypot((ps.x || 0) - pl.at[0], (ps.z || 0) - pl.at[1]);
      if (!best || d < best.d) {
        best = { vi: pl.vi, x: pl.at[0], z: pl.at[1], d, price: Number(cheap.cost) };
      }
    }
    return best;
  }
  // gig.js stats() là số cộng dồn -> lưu mốc đầu ngày vào localStorage, hiện hiệu "Hôm nay"
  const FIN_KEY = 'hn_c46_fin';
  function finToday(g) {
    let base = null;
    try { base = JSON.parse(localStorage.getItem(FIN_KEY) || 'null'); } catch (e) { base = null; }
    const day = (ctx.state && ctx.state.dayN) || 0;
    const n = typeof g.stats === 'function' ? g.stats() : g.stats || {};   // gig.stats is a function
    const done = n.done || 0, money = n.money || 0;
    if (!base || base.day !== day || done < (base.done || 0)) {
      base = { day, done, money };
      try { localStorage.setItem(FIN_KEY, JSON.stringify(base)); } catch (e) { /* private mode */ }
    }
    return { done: Math.max(0, done - (base.done || 0)), money: Math.max(0, money - (base.money || 0)) };
  }
  function lowerFirst(s) {
    s = String(s == null ? '' : s);
    if (!s) return s;
    const w1 = s.split(/[\s—–-]/)[0] || '';
    // tên riêng viết hoa bên trong (Hà Nội, Đà Lạt…) thì giữ nguyên chữ đầu
    if (/[A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝĂĐƠƯĂÂÊÔƠƯ]/.test(w1.slice(1))) return s;
    return s.charAt(0).toLowerCase() + s.slice(1);
  }
  // code45: bảng L ghi ĐIỀU KIỆN nhận việc (có tiền / khung giờ), không ghi +/− tiền.
  // Khung giờ đọc từ window.__HN_STORY__.HOURS/GATES (story_data.js gắn lúc boot).
  function hhmm(h) {
    const H = Math.floor(h) % 24, M = Math.round((h - Math.floor(h)) * 60);
    return H + ':' + String(M).padStart(2, '0');
  }
  function condOf(m) {
    const need = Number(m.need || m.cost) || 0;   // story.js talkToGiver: need = def.need || def.cost
    const parts = [];
    if (need > 0) parts.push('có ' + fmtVND(need));
    let SD = null;
    try { SD = (typeof window !== 'undefined' && window.__HN_STORY__) || null; } catch (e) { SD = null; }
    const hrs = SD && SD.HOURS && SD.HOURS[m.id];
    const gt = SD && SD.GATES && SD.GATES[m.id];
    if (hrs) {
      // code46 VIEC #7: ghi GIỜ HẸN (w[2] — lúc nhiệm vụ bắt đầu) thay vì cả khung
      let s = 'Giờ hẹn: ' + hhmm(hrs[2] != null ? hrs[2] : hrs[0]);
      if (gt) s += ', nhận tới trước ' + hhmm(gt.after);
      parts.push(s);
    } else if (gt) parts.push('trước ' + hhmm(gt.after));
    if (m.needBike) parts.push('có xe máy');            // code46 VIEC #7
    if (m.needHelmet) parts.push('đội mũ bảo hiểm');    // code46 VIEC #7
    return { need, parts };
  }
  function rewardHtml(m, st) {
    if (!m) return '';
    if (st === 'done') return '';   // code46: đã ✔ thì không hiện Điều kiện ở tên (chỉ hiện khi chọn chơi lại)
    const { need, parts } = condOf(m);
    if (!parts.length) return '';
    const w = walletMoney();
    const short = need > 0 && w != null && w < need;
    return '<span class="' + (short ? 'mm-rw-cost' : 'mm-rw-need') + '">Điều kiện: ' + esc(parts.join(', ')) + '</span>'
      + shortTxt(need);
  }
  function moneyNote(m, P) {
    // code45: bỏ ghi tỉ lệ thua / "không bao giờ trúng" (lộ kết quả)
    if (m.type === 'ch5_home') {
      const r = [];
      if (P.omFee) r.push('đi xe ôm mất ' + fmtVND(P.omFee));
      if (P.fine) r.push('bị phạt lái xe ' + fmtVND(P.fine));
      r.push('đi bộ không mất gì');
      return 'Tuỳ đường về: ' + r.join(', ') + '.';
    }
    if (m.type === 'ch9_gift' && Array.isArray(P.stalls)) {
      return 'Giá quà trừ thẳng vào ví khi mua: ' + P.stalls.map((s) => fmtVND(s.cost)).join(', ') + '.';
    }
    return '';
  }
  // code45: chỉ ghi ĐIỀU KIỆN nhận việc (không +/-, không lộ tỉ lệ thua);
  // thiếu tiền thì chữ đỏ + lý do, kèm gợi ý chạy Grap.
  function moneyRows(m) {
    if (!m) return '';
    const P = m.params || {};
    const rows = [];
    const { need, parts } = condOf(m);
    if (parts.length) {
      const w = walletMoney();
      const short = need > 0 && w != null && w < need;
      const txt = 'Điều kiện: ' + parts.join(', ') + shortTxt(need);
      rows.push(short ? '<span style="color:#e57373">' + txt + '</span>' : txt);
      if (short) rows.push('Hết tiền? Bấm I, mở Grap chạy vài đơn.');
    }
    const note = moneyNote(m, P);
    if (note) rows.push(note);
    return rows.map((r) => '<span class="money">' + r + '</span>').join('');
  }

  // ---- story data (window.__HN_STORY__ do story_data.js gắn lúc boot) ----
  function storyInfo() {
    const s = ctx.story;
    if (!s || !s.debug || typeof s.debug.info !== 'function') return null;
    try { return s.debug.info() || null; } catch (e) { return null; }
  }
  // Mô hình truyện (VIEC 37 bài): 6 nhóm + trạng thái từng nhiệm vụ theo save.
  // xong = có trong save.done (dấu tích ✔); đang làm/kế tiếp = cur hoặc next;
  // còn lại = mở sẵn (không khoá — bài nào cũng chọn được ngay).
  // Gợi ý = bài chưa xong đầu tiên theo thứ tự (chính là info.next).
  function storyModel() {
    let SD = null;
    try { SD = (typeof window !== 'undefined' && window.__HN_STORY__) || null; } catch (e) { SD = null; }
    if (!SD || !Array.isArray(SD.CHAPTERS) || !SD.CHAPTERS.length) return null;
    const info = storyInfo();
    if (!info) return null;
    const done = {};
    for (const id of (info.done || [])) done[String(id)] = true;
    const spotId = info.cur || info.next || null;
    const chapters = SD.CHAPTERS.map((ch, ci) => ({ ci, ch, ms: (ch && ch.missions) || [] }));
    const statusOf = (m) => {
      if (done[String(m.id)]) return 'done';
      if (spotId != null && String(m.id) === String(spotId)) return 'spot';
      return 'open';
    };
    const findDef = (id) => {
      if (id == null) return null;
      for (const c of chapters) for (const m of c.ms) if (String(m.id) === String(id)) return m;
      return null;
    };
    // đếm "đã xong x/37" (chỉ tính id thuộc 37 bài hiện hành)
    let total = 0, doneN = 0;
    for (const c of chapters) for (const m of c.ms) { total++; if (done[String(m.id)]) doneN++; }
    if (doneN > total) doneN = total;
    return { SD, info, done, spotId, chapters, statusOf, findDef, total, doneN };
  }

  // ---- side-job data (ctx.missions contract — unchanged from the old board) ----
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
  function chapterListOf() {
    const m = ctx.missions;
    if (!m || typeof m.chapters !== 'function') return null;
    try { return m.chapters() || null; } catch (e) { return null; }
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

  // ---- unified nav list: TÀI CHÍNH (code46) trước, rồi story rows, rồi side rows ----
  function navList() {
    const out = [];
    out.push({ kind: 'fin', act: 'grap', vi: 'Chạy Grap: giao hàng, chở khách' });
    out.push({ kind: 'fin', act: 'trade', vi: 'Buôn bán: mua rẻ, bán đắt' });
    const fl = fuelNow();
    if (fl != null && fl < 1) out.push({ kind: 'fin', act: 'fuel', vi: 'Đổ xăng' });
    const fed = fedNow();
    if (fed != null && fed <= 70) out.push({ kind: 'fin', act: 'food', vi: 'Ăn uống' });
    const sm = storyModel();
    if (sm) {
      for (const c of sm.chapters) {
        for (const m of c.ms) out.push({ kind: 'story', ci: c.ci, m, st: sm.statusOf(m) });
      }
    }
    for (const m of msList()) out.push({ kind: 'mis', m });
    return out;
  }

  // ---- code46 VIEC #1: khối TÀI CHÍNH (đầu bảng, trên Chương 1) ----
  function finNavIdx(act) {
    if (!_navCache) return -1;
    const i = _navCache.findIndex((e) => e.kind === 'fin' && e.act === act);
    return i;
  }
  function finRow(act, ic, col, title, sub) {
    const ni = finNavIdx(act);
    return '<div class="mm-row' + (ni === selIdx && ni >= 0 ? ' sel' : '') + '" data-nav="' + ni + '">'
      + '<span class="mm-ic" style="color:' + col + '">' + ic + '</span>'
      + '<span class="mm-tt">' + esc(title) + '</span></div>'
      + (sub ? '<div class="mm-sub">' + esc(sub) + '</div>' : '');
  }
  function finSection() {
    const w = walletMoney();
    const fl = fuelNow();
    const fed = fedNow();
    const lo = (s, isLow) => (isLow ? '<span style="color:#ffb35c">' + s + '</span>' : esc(s));
    let h = '<div class="mm-div" style="margin-top:8px">TÀI CHÍNH</div>';
    h += '<div class="mm-sub" style="margin:0 0 7px;font-size:12.5px;opacity:.92">'
      + 'Ví: ' + lo(w != null ? fmtVND(w) : '?', w != null && w < 20000)
      + ' · Xăng: ' + lo(fl != null ? fl.toFixed(1).replace('.', ',') + ' lít' : '?', fl != null && fl < 1)
      + ' · Bụng: ' + lo(bellyWord(fed), fed != null && fed <= 70)
      + '</div>';
    // Chạy Grap — Enter mở thẳng app (gig.js của code43, chỉ gọi, không sửa)
    let gsub = '';
    const g = ctx.gig;
    if (g && g.stats) {
      try {
        const on = !!(g.state && (g.state.wang || g.state.wkh));
        const t = finToday(g);
        gsub = (on ? 'đang nhận đơn · ' : '') + 'Hôm nay: ' + t.done + ' đơn, ' + fmtVND(t.money);
      } catch (e) { gsub = ''; }
    }
    h += finRow('grap', IC.diamond, '#8bc34a', 'Chạy Grap: giao hàng, chở khách', gsub);
    // Buôn bán — chỉ đường tới tiệm gần nhất
    const sh = nearestShop();
    h += finRow('trade', IC.dot, '#ffd166', 'Buôn bán: mua rẻ, bán đắt',
      sh ? 'Gần nhất: ' + sh.vi + ' — còn ' + fmtD(sh.d) : '');
    // Đổ xăng — chỉ hiện khi dưới 1 lít
    if (fl != null && fl < 1) {
      const fs = nearestFuel();
      h += finRow('fuel', IC.dot, '#4fc3f7', 'Đổ xăng',
        fs ? 'Gần nhất: cây xăng — còn ' + fmtD(fs.d) + ' — ' + fmtVND(fs.price) + '/lít' : '');
    }
    // Ăn uống — chỉ hiện khi đói
    if (fed != null && fed <= 70) {
      const fd = nearestFood();
      h += finRow('food', IC.dot, '#ffb35c', 'Ăn uống',
        fd ? 'Gần nhất đang mở: ' + fd.vi + ' — còn ' + fmtD(fd.d) + ' — rẻ nhất ' + fmtVND(fd.price) : '');
    }
    return h;
  }

  // ---- style (once, scoped to #mm-root so the HUD can never be affected) ----
  function injectStyle() {
    if (document.getElementById('mm-style')) return;
    const st = document.createElement('style');
    st.id = 'mm-style';
    st.textContent = [
      // fixed+body: #ui (fixed) creates a stacking context, so the radio card
      // (z=45 on body) used to paint OVER this root; body-level z=70 beats it
      '#mm-root{position:fixed;inset:0;z-index:70;display:none;align-items:center;',
      '  justify-content:center;background:rgba(5,8,12,.72);pointer-events:auto;',
      '  user-select:none;font-family:system-ui,"Segoe UI",sans-serif;color:#f4efe4}',
      '#mm-root *{box-sizing:border-box}',
      '.mm-panel{width:min(680px,94vw);max-height:88vh;overflow-y:auto;overscroll-behavior:contain;',
      '  background:rgba(12,15,20,.96);border:1px solid rgba(255,209,102,.25);border-radius:10px;',
      // GOPY (Q5) mục 4: thanh cuộn mặc định trắng toát trên panel tối — vẽ lại tối theo giao diện
      '  padding:16px 18px 0;box-shadow:0 12px 48px rgba(0,0,0,.65);',
      '  scrollbar-width:thin;scrollbar-color:#4a5060 rgba(0,0,0,.28)}',
      '.mm-panel::-webkit-scrollbar{width:10px}',
      // big screens: the whole board grows, height cap shrinks to match
      '@media (min-height:820px) and (min-width:1300px){.mm-panel{zoom:1.35;max-height:65vh}}',
      '.mm-panel::-webkit-scrollbar-track{background:rgba(0,0,0,.28);border-radius:5px}',
      '.mm-panel::-webkit-scrollbar-thumb{background:#4a5060;border-radius:5px;border:2px solid rgba(0,0,0,.28)}',
      '.mm-panel::-webkit-scrollbar-thumb:hover{background:#5d6478}',
      '.mm-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px}',
      '.mm-title{color:#ffd166;font-weight:900;font-size:16px;letter-spacing:1.6px}',
      '.mm-money{color:#66bb6a;font-weight:800;font-size:14px;white-space:nowrap}',
      // GOPY #55 header block: đang làm gì / tìm ai / ở đâu / còn bao xa + Chỉ đường
      '.mm-hd{margin:10px 0 14px;padding:10px 12px;border:1px solid rgba(255,209,102,.30);',
      '  border-radius:10px;background:rgba(255,209,102,.06)}',
      '.mm-hdt{color:#ffd166;font-weight:800;font-size:13.5px;letter-spacing:.4px}',
      '.mm-obj{font-size:12px;line-height:1.5;opacity:.85;margin:4px 0 6px}',
      '.mm-hdm{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font-size:12px;opacity:.9}',
      '.mm-hdm b{color:#ffd166;font-weight:700}',
      '.mm-btn{margin-left:auto;cursor:pointer;border:1px solid rgba(255,209,102,.55);color:#ffd166;',
      '  background:rgba(255,209,102,.10);border-radius:10px;padding:4px 12px;font-weight:800;',
      '  font-size:12px;letter-spacing:.4px;font-family:inherit}',
      '.mm-btn:hover{background:rgba(255,209,102,.22)}',
      '.mm-pro{font-style:italic;font-size:12px;line-height:1.5;opacity:.78;margin:7px 0 12px}',
      '.mm-pro .en{font-size:10.5px;opacity:.65}',
      '.mm-ch{margin-bottom:12px}',
      '.mm-chh{display:flex;justify-content:space-between;align-items:baseline;gap:8px;',
      '  border-bottom:1px solid rgba(255,209,102,.18);padding-bottom:3px;margin-bottom:2px}',
      '.mm-cht{color:#ffd166;font-weight:800;font-size:13px;letter-spacing:.7px}',
      '.mm-chl{font-size:11.5px;font-weight:600;opacity:.6;white-space:nowrap}',
      '.mm-chb{font-style:italic;font-size:11.5px;line-height:1.45;opacity:.68;margin:3px 0 6px}',
      '.mm-chb .en{font-style:normal;font-size:10px;opacity:.6}',
      '.mm-row{display:flex;gap:8px;align-items:baseline;padding:5px 8px;margin:1px 0;cursor:pointer;',
      '  font-size:13px;line-height:1.4;border-left:3px solid transparent;border-radius:0 6px 6px 0}',
      '.mm-row:hover{background:rgba(255,255,255,.05)}',
      '.mm-row.sel{border-left-color:#ffd166;background:rgba(255,209,102,.10)}',
      '.mm-row.dim{opacity:.45}',
      '.mm-ic{flex:0 0 16px;width:16px;text-align:center}',
      '.mm-ic svg{display:block;margin:0 auto}',
      '.mm-rw{color:#66bb6a;font-weight:700;font-size:11.5px;white-space:nowrap}',
      // code37: "Cần X" (cam) / "−X" chỉ tốn (đỏ nhạt) / "còn thiếu" (đỏ) + dòng tiền chi tiết
      '.mm-rw-need{color:#ffb35c;font-weight:700;font-size:11.5px;white-space:nowrap}',
      '.mm-rw-cost{color:#e57373;font-weight:700;font-size:11.5px;white-space:nowrap}',
      '.mm-short{color:#e57373;font-weight:600;font-size:10.5px;white-space:nowrap}',
      '.mm-desc .money{display:block;margin-top:2px;font-size:11px;color:#cfd8dc}',
      '.mm-sub{margin:0 6px 5px 27px;font-size:11px;line-height:1.4;opacity:.55}',
      '.mm-desc{margin:2px 6px 8px 27px;font-size:12px;line-height:1.5;color:#b0bec5}',
      '.mm-desc .story{display:block;font-style:italic;margin-top:3px;opacity:.92}',
      '.mm-desc .tip{display:block;margin-top:3px;font-size:11px;color:#ffd166;opacity:.8}',
      '.mm-div{margin:16px 0 10px;padding-top:10px;border-top:1px solid rgba(255,209,102,.22);',
      '  color:#ffd166;font-weight:900;font-size:13px;letter-spacing:1.4px}',
      '.mm-foot{position:sticky;bottom:0;margin:10px -18px 0;padding:9px 18px 12px;text-align:center;',
      '  background:rgba(12,15,20,.98);border-top:1px solid rgba(255,209,102,.16);',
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
        document.body.appendChild(root);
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
    // body, not #sh-root: see #mm-root style note (stacking context vs radio card)
    document.body.appendChild(root);
  }

  // ---- GOPY #55 "Chỉ đường" fallback marker: drawn via the HUD map-layer API
  // (cùng cơ chế addMapLayer mà story.js/collect.js/... dùng) — cyan diamond on
  // both minimap (xoay theo hướng nhìn từ #54) and big map (Bắc cố định).
  function registerMarkLayer() {
    if (markLayerOn || !ctx.hud || typeof ctx.hud.addMapLayer !== 'function') return;
    markLayerOn = true;
    ctx.hud.addMapLayer((g, W2M, S, big) => {
      if (!logMark) return;
      const p = W2M(logMark.x, logMark.z);
      if (!p) return;
      const r = big ? 8 : 6.5;
      // VIEC code72: flag icon (user waypoint) in cyan instead of a diamond
      drawIcon(g, 'dest', p[0], p[1], r, '#4dd0e1', true);   // raw: single dynamic marker
      if (big && logMark.label) {
        g.font = '600 11px system-ui, sans-serif';
        g.fillStyle = '#b2ebf2';
        g.fillText(String(logMark.label), p[0] + r + 4, p[1] + 4);
      }
    });
  }
  let markLayerOn = false;

  // ---- render ----
  function render() {
    if (!panel) return;
    const nav = navList();
    _navCache = nav;
    if (selIdx < 0 || selIdx >= nav.length) selIdx = 0;
    const stBefore = panel.scrollTop;   // keep scroll position across refreshes
    // Đọc ví bằng ĐÚNG SỐ THẬT của người chơi (50_hud.js cùng nguồn: player.state.money).
    const psMoney = ctx.player && ctx.player.state ? ctx.player.state.money : null;
    const money = (typeof psMoney === 'number') ? psMoney
      : (Number(ctx.missions && ctx.missions.money) || 0);
    // code46 VIEC #1: TÀI CHÍNH là mục ĐẦU TIÊN, trên cả khối đang-làm và Chương 1
    let h = headerHtml(money);
    h += finSection();
    const sm = storyModel();
    if (sm) h += storyHeaderHtml(sm);
    if (sm) {
      for (const c of sm.chapters) h += storyChapterHtml(sm, c);
    }
    h += footerHtml();
    panel.innerHTML = h;
    panel.scrollTop = stBefore;
  }

  function headerHtml(money) {
    return '<div class="mm-head"><div class="mm-title">NHẬT KÝ NHIỆM VỤ</div>'
      + '<div class="mm-money">Túi: ' + fmtVND(money) + '</div></div>';
  }

  // GOPY #55: khối đầu — đang làm gì, tìm ai, ở đâu, còn bao xa + nút Chỉ đường
  function storyHeaderHtml(sm) {
    const info = sm.info;
    if (sm.spotId == null) {
      // VIEC 37 bài: thắng đủ 37 — chỉ một dòng này, chơi lại được bình thường
      return '<div class="mm-hd"><div class="mm-hdt">Xong hết nhiệm vụ rồi! Cả phố ai cũng biết mặt Minh.</div>'
        + '<div class="mm-hdm"><span>Nhiệm vụ đã xong có thể chọn để <b>chơi lại</b>.</span></div></div>';
    }
    const def = sm.findDef(sm.spotId) || {};
    const active = info.phase === 'active' && info.cur != null;
    const giver = def.giver || {};
    let where, howFar;
    if (active && info.dest) {
      where = info.dest.label || gWhere(giver);
      howFar = fmtD(info.dest.way || info.dest.d);
    } else if (info.giverPos) {
      const ps = (ctx.player && ctx.player.state) || {};
      const d = (info.dest && info.dest.way) || Math.hypot((ps.x || 0) - info.giverPos.x, (ps.z || 0) - info.giverPos.z);
      where = gWhere(giver);
      howFar = fmtD(d);
    } else {
      where = gWhere(giver);
      howFar = '?';
    }
    const cd = condOf(def);   // code46 VIEC #7/#8: đủ mọi loại điều kiện, không chỉ tiền
    return '<div class="mm-hd">'
      + '<div class="mm-hdt">' + (active ? 'ĐANG LÀM' : 'NHIỆM VỤ KẾ TIẾP')
      + ' — ' + esc((def.no ? 'Nhiệm vụ ' + def.no + ': ' : '') + plainTitle(def.title)) + '</div>'
      + '<div class="mm-obj">' + esc(objVi(def)) + '</div>'
      + '<div class="mm-hdm">'
      + '<span>Gặp: <b>' + esc(gShort(giver)) + '</b></span>'
      + '<span>' + (active ? 'Đích' : 'Ở') + ': <b>' + esc(where || '?') + '</b></span>'
      + '<span>Còn: <b>' + esc(howFar) + '</b></span>'
      + (def.pay ? '<span>Tiền công: <b>' + fmtVND(def.pay) + '</b></span>' : '')
      + (cd.parts.length ? '<span>Điều kiện: <b>' + esc(cd.parts.join(', ')) + '</b>' + shortTxt(cd.need) + '</span>' : '')
      + '<span>Đã xong: <b>' + sm.doneN + '/' + sm.total + '</b></span>'   // VIEC 37 bài: đếm tiến độ
      + '<button class="mm-btn" data-act="guide" type="button">Chỉ đường</button>'
      + '</div></div>';
  }

  function plainTitle(t) {
    // bỏ emoji khỏi tiêu đề in trong khối nhật ký (font QA không có glyph emoji)
    return String(t == null ? '' : t).replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim();
  }

  const IC = {
    check: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
    ring: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="12" cy="12" r="6.5"/></svg>',
    cross: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    dot: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><circle cx="12" cy="12" r="6"/></svg>',
    diamond: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M12 3l9 9-9 9-9-9z"/></svg>',
  };
  const SICON = {
    done: [IC.check, '#66bb6a'], spot: [IC.play, '#ffd166'],
    open: [IC.ring, '#cfd8dc'], locked: [IC.cross, '#78909c'],
  };

  function storyChapterHtml(sm, c) {
    let h = '<div class="mm-ch">';
    for (const m of c.ms) {
      const st = sm.statusOf(m);
      const ni = navIdxOf(m);
      h += storyRowHtml(sm, m, ni, st);
      if (ni >= 0 && ni === selIdx) h += storyDetailHtml(sm, m, st);
    }
    return h + '</div>';
  }

  function storyRowHtml(sm, m, ni, st) {
    const ic = SICON[st] || SICON.open;
    const giver = m.giver || {};
    // VIEC 37 bài: không khoá, không số bài — chỉ tên + "Gặp X ở Y" (đọc xuôi)
    const sub = 'Gặp ' + gShort(giver) + ' ở ' + lowerFirst(gWhere(giver) || '?');
    return '<div class="mm-row' + (ni === selIdx ? ' sel' : '') + '" data-nav="' + ni + '"'
      + ' data-mid="' + esc(String(m.id)) + '"'   // code46: test chọn dòng theo id nhiệm vụ
      + '>'
      + '<span class="mm-ic" style="color:' + ic[1] + '">' + ic[0] + '</span>'
      + '<span class="mm-tt">' + esc('Nhiệm vụ ' + m.no + ': ' + (plainTitle(m.title) || m.id)) + ' ' + rewardHtml(m, st) + '</span></div>'
      + '<div class="mm-sub">' + esc(sub) + '</div>';
  }
  // helper: index của mission story trong nav list (render() đã nạp _navCache)
  let _navCache = null;
  function navIdxOf(m) {
    if (!_navCache) return -1;
    return _navCache.findIndex((e) => e.kind === 'story' && String(e.m.id) === String(m.id));
  }

  function storyDetailHtml(sm, m, st) {
    let h = '<div class="mm-desc">' + esc(objVi(m));
    // VIEC 37 bài: intro có thể là hàm (save) — chỉ trích khi là mảng
    const intro = Array.isArray(m.intro) && m.intro.length ? m.intro[m.intro.length - 1] : null;
    if (intro && intro.vi) h += '<span class="story">' + esc(gShort({ name: intro.sp }) + ': ' + intro.vi) + '</span>';
    h += moneyRows(m);   // code37: dòng tiền thật (mang theo / trả trước / được trả)
    if (st === 'done') h += '<span class="tip">Enter — chơi lại nhiệm vụ (không nhân thưởng)</span>';
    else if (st === 'spot') h += ctx.story && ctx.story.isActive && ctx.story.isActive()
      ? '<span class="tip">Đang làm — Enter: chỉ đường tới đích</span>'
      : '<span class="tip">Enter — đóng bảng, gặp người giao để bắt đầu (Q khi ở gần)</span>';
    return h + '</div>';
  }

  // ---- side-job rows (old board, unchanged behaviour) ----
  const ICON = {
    done: [IC.check, '#66bb6a'], active: [IC.play, '#ffd166'],
    available: [IC.ring, '#cfd8dc'], locked: [IC.cross, '#78909c'],
  };

  function chapterHtml(ch, list, sid, nav) {
    const n = ch && ch.n != null ? Number(ch.n) : null;
    const unlocked = !!(ch && ch.unlocked);
    const need = Number(ch && ch.need) || 0;
    const lockTxt = unlocked
      ? (need > 0 ? '<span class="mm-chl">(' + need + ' việc)</span>' : '')
      : '<span class="mm-chl">Làm xong ' + need + ' việc để mở</span>';
    let h = '<div class="mm-ch"><div class="mm-chh"><span class="mm-cht">'
      + esc((ch && ch.vi) || 'NHIỆM VỤ')
      + '</span>' + lockTxt + '</div>';
    const blurbTxt = (b) => (b && typeof b === 'object') ? (b.vi || b.en || '') : (b || '');
    if (ch && ch.blurb) {
      h += '<div class="mm-chb">' + esc(blurbTxt(ch.blurb))
        + (ch.en ? ' <span class="en">' + esc(ch.en) + '</span>' : '') + '</div>';
    }
    const rows = list.filter((m) => n == null || Number(m && m.ch) === n);
    for (const m of rows) {
      const sel = sid != null && String(m && m.id) === sid;
      const ni = nav ? nav.findIndex((e) => e.kind === 'mis' && String(e.m.id) === String(m && m.id)) : -1;
      h += rowHtml(m, !unlocked, sel, ni);
      if (sel) h += selDetailHtml(m);
    }
    return h + '</div>';
  }

  function rowHtml(m, chLocked, sel, ni) {
    const st = (m && m.status) || 'available';
    let ic = chLocked ? ICON.locked : (ICON[st] || ICON.available);
    const dim = chLocked || st === 'locked';
    let title = '';
    if (chLocked) title = (m && m.lockedWhy) || 'Chưa mở';
    else if (st === 'locked') title = (m && m.lockedWhy) || '';
    const cls = 'mm-row' + (sel ? ' sel' : '') + (dim ? ' dim' : '');
    return '<div class="' + cls + '" data-nav="' + ni + '"'
      + (title ? ' title="' + esc(title) + '"' : '') + '>'
      + '<span class="mm-ic" style="color:' + ic[1] + '">' + ic[0] + '</span>'
      + '<span class="mm-tt">' + esc(m && m.vi) + ' — ' + fmtVND(m && m.reward) + '</span></div>';
  }

  function selDetailHtml(m) {
    const desc = (m && m.desc) || '';
    const st = storyOf(m && m.id);
    const intro = (st && st.introVi) || '';
    const again = m && m.status === 'done';
    if (!desc && !intro && !again) return '';
    return '<div class="mm-desc">' + esc(desc)
      + (intro ? '<span class="story">' + esc(intro) + '</span>' : '')
      + (again ? '<span class="tip">Enter: chỉ đường tới người giao — bấm Q khi gặp, vẫn được trả đủ ' + fmtVND(m.reward) + '</span>' : '') + '</div>';
  }

  function footerHtml() {
    let race = '';
    try {
      // VIEC code47: unlock moved to story mission ch7m31 (38_race.js keeps
      // state.unlocked fresh every tick); old gate read missions.doneIds.
      const rs = ctx.race && ctx.race.state;
      const open = !!(rs && rs.unlocked);
      race = open
        ? '<div class="hint" style="color:#8bc34a">Đua tự do (phím R): ĐÃ MỞ — 2 vòng hồ Gươm, thưởng tới 60.000₫</div>'
        : '<div class="hint">Đua tự do (phím R): 2 vòng hồ Gươm</div>';
    } catch (e) { race = ''; }
    // code46: bỏ dòng "Cột mốc vàng…" cũ (sai so với bản hiện tại)
    return '<div class="mm-foot">↑↓ chọn · Enter: nhận / chơi lại · L hoặc Esc: đóng'
      + race + '</div>';
  }

  // ---- actions ----
  // VIEC code43 B: menu line opens the Grap app straight away (same path as
  // pressing I then picking the app — phone.act('app:grap')).
  function openGrap() {
    const list = ctx.addons || [];
    let ph = null;
    for (const a of list) if (a && a.id === 'phone') { ph = a; break; }
    if (!ph || typeof ph.act !== 'function') {
      toastIt('Chưa mở được điện thoại — bấm I trước', 'Phone unavailable — press I', 0xef5350);
      return;
    }
    close();
    try { ph.setOpen(true); ph.act('app:grap'); } catch (e) { /* app not registered yet */ }
  }

  // code46 VIEC #1: đánh dấu đích (dùng cùng cơ chế marker với "Chỉ đường")
  function placeMark(x, z, label, msg) {
    registerMarkLayer();
    logMark = { x, z, label };
    toastIt(msg, 'Marker placed', 0x4dd0e1);
    close();
  }
  // Enter trên các dòng TÀI CHÍNH: grap mở app, còn lại chỉ đường tới chỗ gần nhất
  function enterFin(act) {
    if (act === 'grap') { openGrap(); return; }
    if (act === 'trade') {
      const sh = nearestShop();
      if (!sh) { toastIt('Chưa tìm thấy tiệm nào', 'No shop found', 0xef5350); return; }
      placeMark(sh.x, sh.z, sh.vi, 'Tiệm gần nhất: ' + sh.vi + ' — còn ' + fmtD(sh.d));
      return;
    }
    if (act === 'fuel') {
      const fs = nearestFuel();
      if (!fs) { toastIt('Chưa tìm thấy cây xăng nào', 'No fuel station found', 0xef5350); return; }
      placeMark(fs.x, fs.z, 'Cây xăng', 'Cây xăng gần nhất — còn ' + fmtD(fs.d) + ', xăng ' + fmtVND(fs.price) + '/lít');
      return;
    }
    if (act === 'food') {
      const fd = nearestFood();
      if (!fd) { toastIt('Đang không chỗ nào mở — chờ chút nhé', 'Nothing open nearby', 0xef5350); return; }
      placeMark(fd.x, fd.z, fd.vi, 'Chỗ ăn mở gần nhất: ' + fd.vi + ' — còn ' + fmtD(fd.d) + ', rẻ nhất ' + fmtVND(fd.price));
      return;
    }
  }

  function toastIt(vi, en, color) {
    if (ctx.hud && typeof ctx.hud.toast === 'function') {
      try { ctx.hud.toast(vi, en, color); } catch (e) { /* hud not ready */ }
    }
  }

  // GOPY #55: chơi lại nhiệm vụ đã xong — khung hỗ trợ sẵn: debug.start(id) chạy
  // startMission() (tự cleanupMission nhiệm vụ cũ) và succeed() chỉ cộng thưởng
  // khi firstWin nên progress không hỏng.
  function replayStory(m) {
    const s = ctx.story;
    if (!s || !s.debug || typeof s.debug.start !== 'function') {
      toastIt('Chưa chơi lại được', 'Replay unavailable', 0xef5350);
      return;
    }
    let ok = false;
    try { ok = !!s.debug.start(m.id); } catch (e) { ok = false; }
    if (ok) {
      toastIt('Chơi lại: ' + plainTitle(m.title), 'Replay: ' + plainTitle(m.title), 0xffd166);
      close();
    } else {
      toastIt('Không bắt đầu được nhiệm vụ này', 'Could not start mission', 0xef5350);
    }
  }

  function enterNav(entry) {
    if (!entry) return;
    if (entry.kind === 'fin') { enterFin(entry.act); return; }
    if (entry.kind === 'story') {
      const m = entry.m, st = entry.st;
      const busy = !!(ctx.story && ctx.story.isActive && ctx.story.isActive());
      // item 5: while a talk box is open (phase 'talk'/'post') toggleFlag() always
      // returns false — the board wrongly toasted "Đã cất cờ". Block with the right
      // message instead (same wording the pick branch below uses).
      if (!busy && ctx.story && ctx.story.busy && ctx.story.busy()) {
        toastIt('Nói chuyện xong đã rồi chọn nhé', 'Finish the talk first', 0xef5350);
        return;
      }
      if (busy && st === 'done') {       // a replay would throw the running mission away
        toastIt('Đang làm nhiệm vụ khác — làm xong hoặc bấm "Bỏ nhiệm vụ đang làm" trước', 'Finish or drop the current mission first', 0xef5350);
        return;
      }
      if (st === 'done') { replayStory(m); return; }
      if (busy && st === 'spot') { guideNow(); return; }   // already on it: show the way instead of "go and start it"
      if (st === 'spot') {
        const g = m.giver || {}, S = ctx.story;
        if (S && S.toggleFlag && !S.toggleFlag()) { toastIt('Đã cất cờ trên bản đồ', 'Flag removed', 0xffd166); close(); return; }
        toastIt('Đã cắm cờ vàng trên bản đồ. Gặp ' + gShort(g) + ' để bắt đầu — ' + (gWhere(g) || '?') + ' (Q khi ở gần)',
          'Talk to the giver to start', 0xffd166);
        close();
        return;
      }
      if (busy) { toastIt('Đang làm nhiệm vụ khác — làm xong hoặc bấm "Bỏ nhiệm vụ đang làm" trước', 'Finish or drop the current mission first', 0xef5350); return; }
      if (ctx.story && ctx.story.pick && ctx.story.pick(m.id)) {
        toastIt('Đã chọn: ' + plainTitle(m.title) + '. Gặp ' + gShort(m.giver || {}) + ' — đi theo lá cờ trên bản đồ', 'Picked: ' + plainTitle(m.title), 0xffd166);
        close();
      } else toastIt('Nói chuyện xong đã rồi chọn nhé', 'Finish the talk first', 0xef5350);
      return;
    }
    trySelect(entry.m && entry.m.id);   // side job: old board behaviour
  }

  // GOPY #55 "Chỉ đường": đặt dấu đích cho nhiệm vụ hiện hành.
  // Khung truyện tự dẫn đường khi marker đang sống (dest = đích nhiệm vụ hoặc
  // beacon người giao) -> nút chỉ cần đóng menu để người chơi bám marker.
  // Khi dẫn đường tắt (sương mù / stage guideOff) -> đặt marker cyan riêng qua
  // addMapLayer tại toạ độ do khung cung cấp (không hard-code toạ độ).
  function guideNow(force) {
    const sm = storyModel();
    if (!sm) { toastIt('Chưa có nhiệm vụ để chỉ đường', 'No mission to guide to', 0xef5350); return; }
    const info = sm.info;
    if (info.dest && !force) {
      // VIEC code86: mission route line is OFF by default (it used to always
      // show and overlap the yellow Grap drop route) — the button now toggles it
      const st = ctx.story;
      if (st && st.toggleFlag && !st.flagOn) st.toggleFlag(true);
      const on = st && typeof st.toggleGuideRoute === 'function' ? !!st.toggleGuideRoute() : false;
      toastIt(on ? 'Đã BẬT chỉ đường — tuyến vàng tới đích hiện trên bản đồ'
        : 'Đã TẮT chỉ đường',
        on ? 'Route line ON — follow the yellow line' : 'Route line OFF', 0x4dd0e1);
      close();
      return;
    }
    let p = null, label = '';
    if (info.giverPos) { p = info.giverPos; label = 'Người giao'; }
    else if (info.dest) { p = { x: info.dest.x, z: info.dest.z }; label = info.dest.label || 'Đích'; }
    if (!p) {
      toastIt('Chưa xác định được vị trí — đi theo chỉ dẫn nhiệm vụ trên màn hình',
        'Position unknown', 0xef5350);
      return;
    }
    registerMarkLayer();
    logMark = { x: p.x, z: p.z, label };
    toastIt('Đã đánh dấu: ' + label + ' — còn ' + fmtD(Math.hypot(
      ((ctx.player && ctx.player.state && ctx.player.state.x) || 0) - p.x,
      ((ctx.player && ctx.player.state && ctx.player.state.z) || 0) - p.z)),
      'Marker placed', 0x4dd0e1);
    close();
  }

  // tự xoá mark khi tới gần (< 15 m) — kiểm ở refresh 2Hz + interval thường trực
  // (mark phải tự biến mất khi người chơi tới nơi kể cả khi menus đang đóng)
  function markTickClear() {
    if (!logMark) return;
    const ps = (ctx.player && ctx.player.state) || {};
    if (Math.hypot((ps.x || 0) - logMark.x, (ps.z || 0) - logMark.z) < 15) logMark = null;
  }
  setInterval(markTickClear, 500);
  // "Hôm nay" counts from the start of the day, not from the first time the board is opened
  setInterval(() => { try { const g = ctx.gig; if (ctx.state.started && g) finToday(g); } catch (e) { /* no gig */ } }, 3000);

  // VIEC code43 B: the odd jobs are gone — trySelect is kept only as a hook
  // (msList() is empty now, so it always returns early; missions.start/select
  // stay for tests).
  function trySelect(id) {
    const m = ctx.missions;
    if (!m || id == null) return;
    const mm = msList().find((x) => String(x && x.id) === String(id));
    if (!mm) return;
    const st = mm.status;
    if (st === 'locked') { toastIt('Nhiệm vụ chưa mở khóa', 'Locked', 0xef5350); return; }
    if (st === 'active') { toastIt('Đang làm việc này rồi — theo lá cờ mà giao', 'Already active', 0xffd166); close(); return; }
    let p = null, who = '';
    if (!p) {
      try {
        const mk = (m.markers() || []).find((k) => String(k.id) === String(id) && k.kind === 'start');
        if (mk) p = { x: mk.x, z: mk.z };
      } catch (e) { /* markers chưa có */ }
    }
    if (!p) { toastIt('Chưa xác định được chỗ người giao', 'Giver unknown', 0xef5350); return; }
    registerMarkLayer();
    logMark = { x: p.x, z: p.z, label: who ? 'Người giao: ' + who : 'Người giao' };
    toastIt(who ? 'Tới gặp ' + who + ', bấm Q để nhận việc.' : 'Tới gặp người giao, bấm Q để nhận việc.',
      'Meet the giver and press Q to take the job', 0xffd166);
    close();
  }

  // ---- pointer (delegated on #mm-root; survives innerHTML rebuilds) ----
  function onClick(e) {
    if (!opened) return;
    if (e.target === root) { close(); return; }        // backdrop click
    const btn = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (btn) {
      if (btn.dataset.act === 'guide' && e.detail < 2) guideNow(false);
      if (btn.dataset.act === 'grap' && e.detail < 2) openGrap();
      return;
    }
    if (e.detail >= 2) return;                          // second click of a dblclick
    const row = e.target && e.target.closest ? e.target.closest('.mm-row') : null;
    if (!row) return;
    const i = Number(row.dataset ? row.dataset.nav : -1);
    if (!(i >= 0)) return;
    if (i === selIdx) { enterNav(navList()[selIdx]); return; }   // click-again = accept
    selIdx = i;
    refresh();
  }
  function onDblClick(e) {
    if (!opened) return;
    const row = e.target && e.target.closest ? e.target.closest('.mm-row') : null;
    if (!row) return;
    const i = Number(row.dataset ? row.dataset.nav : -1);
    if (i >= 0) enterNav(navList()[i]);
  }

  // ---- selection ----
  function moveSel(d) {
    const n = navList().length;
    if (!n) return;
    selIdx = (((selIdx + d) % n) + n) % n;   // wraparound
    refresh();
    scrollSelIntoView();   // LOI 440: arrow keys must scroll the list to the selected row
  }
  function scrollSelIntoView() {
    const row = panel && panel.querySelector('.mm-row.sel');
    if (row && row.scrollIntoView) { try { row.scrollIntoView({ block: 'center' }); } catch (e) { /* old engine */ } }
  }
  // GOPY #55: mở ra là nhảy tới nhiệm vụ hiện tại (mọi lần mở, không chỉ lần đầu)
  function jumpToSpot() {
    const nav = navList();
    const sm = storyModel();
    let i = -1;
    if (sm && sm.spotId != null) {
      i = nav.findIndex((e) => e.kind === 'story' && String(e.m.id) === String(sm.spotId));
    }
    if (i < 0) i = nav.findIndex((e) => e.kind === 'story' && e.st === 'open');
    if (i < 0) i = nav.findIndex((e) => e.kind === 'mis' && e.m && e.m.status === 'active');
    if (i < 0) i = 0;
    selIdx = i;
  }

  // ---- keyboard: CAPTURE phase so main.js bubble handlers (Esc pause-toggle,
  // KeyE enter-vehicle) never see these keys while the menu is open ----
  function onKey(e) {
    const c = e && e.code;
    if (/^F\d+$/.test(c) || e.ctrlKey || e.metaKey || e.altKey) return;   // browser shortcuts stay
    e.stopPropagation();                               // nothing reaches the game behind the journal
    if (c !== 'ArrowUp' && c !== 'ArrowDown' && c !== 'Enter' && c !== 'KeyL' && c !== 'Escape') return;
    e.preventDefault();
    if (c === 'ArrowUp') moveSel(-1);
    else if (c === 'ArrowDown') moveSel(1);
    else if (c === 'Enter') { if (!e.repeat) enterNav(navList()[selIdx]); }
    else close();                                       // KeyL / Escape
  }

  // ---- open / close / toggle / refresh ----
  function open() {
    const m = ctx.missions;
    const sm = storyModel();
    if ((!m || typeof m.list !== 'function') && !sm) return;   // nothing to show: safe no-op
    if (opened) return;
    ensureDom();
    if (!root) return;
    wasPaused = !!(ctx.state && ctx.state.paused);
    if (ctx.state) ctx.state.paused = true;             // self-pause; loop skips while paused
    _navCache = navList();
    jumpToSpot();
    if (selIdx >= _navCache.length) selIdx = 0;
    opened = true;                 // before refresh(): refresh() guards on opened
    root.style.display = 'flex';
    document.body.classList.add('mm-open');
    refresh();
    // code46 VIEC #1: mở ra là thấy ngay TÀI CHÍNH ở đầu; con trỏ vẫn ở nhiệm vụ
    // đang làm (selIdx) nhưng không cuộn tới — khối đang-làm + chương 1 liền sau.
    panel.scrollTop = 0;
    window.addEventListener('keydown', onKey, true);
    keyBound = true;
    if (refreshTimer == null) refreshTimer = setInterval(refresh, 500);
  }
  function close() {
    if (!opened) return;
    opened = false;
    if (root) root.style.display = 'none';
    document.body.classList.remove('mm-open');
    if (keyBound) { window.removeEventListener('keydown', onKey, true); keyBound = false; }
    if (refreshTimer != null) { clearInterval(refreshTimer); refreshTimer = null; }
    if (ctx.state) ctx.state.paused = wasPaused;
  }
  function toggle() { if (opened) close(); else open(); }
  function refresh() {
    if (!opened) return;
    markTickClear();
    render();
  }

  return {
    open, close, toggle, refresh, guideNow,
    get isOpen() { return opened; },
    get selId() {
      const nav = navList();
      const e = nav[selIdx];
      return e && e.m ? e.m.id : null;
    },
    // GOPY #55: hook test tự động — mark "Chỉ đường" hiện hành (null = không có)
    get logMark() { return logMark ? { x: logMark.x, z: logMark.z, label: logMark.label } : null; },
    clearLogMark() { logMark = null; },
  };
}