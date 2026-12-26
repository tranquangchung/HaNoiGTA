// 51_mmenu.js — mission menu overlay.
// GOPY #55 (2026-12-22): nhật ký nhiệm vụ CỐT TRUYỆN (10 chương × 50 nhiệm vụ,
// trạng thái xong/đang làm/mở/khoá, tên + người giao + địa điểm + thưởng, mở ra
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
// on first open(). All colors hardcoded per spec (gold #ffd54a etc.).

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
  // code37: dòng tiền trên danh sách — cần tiền thì ghi "Cần" (cam), chỉ tốn không
  // được trả (cost, pay=0) thì ghi "−cost" (đỏ nhạt); còn lại giữ "+pay" như cũ.
  function rewardHtml(m) {
    if (!m) return '';
    const need = Number(m.need || m.cost) || 0;   // story.js talkToGiver: need = def.need || def.cost
    if (m.cost > 0 && !(m.pay > 0)) return '<span class="mm-rw-cost">−' + fmtVND(m.cost) + '</span>' + shortTxt(need);
    if (need > 0) return '<span class="mm-rw-need">Cần ' + fmtVND(need) + '</span>' + shortTxt(need);
    return (typeof m.pay === 'number' && m.pay > 0)
      ? '<span class="mm-rw">+' + fmtVND(m.pay) + '</span>' : '';
  }
  // code37: gọi tên khoản tiền theo loại nhiệm vụ (chi tiết bên phải)
  const MONEY_LABEL = {
    ch5_dzo: 'tiền bia', ch5_bet: 'tiền cược', ch5_de: 'tiền số',
    ch5_lao: 'tiền thuốc lào', ch5_home: 'tiền xe ôm',
    ch7_bet: 'tiền cược', ch9_gift: 'tiền quà',
  };
  const BET_TYPES = { ch5_bet: 1, ch7_bet: 1 };
  function moneyNote(m, P) {
    if (m.type === 'ch5_bet' && P.stake) {
      return 'Thua (' + Math.round((Number(P.loseP) || 0) * 100) + '%) mất ' + fmtVND(P.stake)
        + '; thắng ăn ' + fmtVND((Number(P.stake) || 0) * (Number(P.odds) || 0)) + '.';
    }
    if (m.type === 'ch5_de' && P.bet) return 'Số đề không bao giờ trúng — mất ' + fmtVND(P.bet) + '.';
    if (m.type === 'ch5_home') {
      const r = [];
      if (P.omFee) r.push('đi xe ôm −' + fmtVND(P.omFee));
      if (P.fine) r.push('bị phạt lái xe −' + fmtVND(P.fine));
      r.push('đi bộ không mất gì');
      return 'Tuỳ đường về: ' + r.join(', ') + '.';
    }
    if (m.type === 'ch7_bet' && (P.bikeFee || P.betMoney)) {
      return 'Thua là mất cược: mũ bảo hiểm không mất tiền, xe −' + fmtVND(P.bikeFee)
        + ', tiền −' + fmtVND(P.betMoney) + '.';
    }
    if (m.type === 'ch9_gift' && Array.isArray(P.stalls)) {
      return 'Giá quà trừ thẳng vào ví khi mua: ' + P.stalls.map((s) => fmtVND(s.cost)).join(', ') + '.';
    }
    return '';
  }
  // code37: các dòng tiền THẬT của nhiệm vụ, dựng từ def (need/cost/fee/pay/params)
  function moneyRows(m) {
    if (!m) return '';
    const P = m.params || {};
    const lab = MONEY_LABEL[m.type] || 'tiền';
    const need = Number(m.need || m.cost) || 0;
    const rows = [];
    if (m.cost > 0 && !m.need) {
      rows.push('Trừ khi xong việc: −' + fmtVND(m.cost) + ' (' + lab + ', không có tiền công)' + shortTxt(need));
    } else if (need > 0) {
      rows.push('Mang theo: ' + fmtVND(need) + ' (' + lab
        + (BET_TYPES[m.type] ? ', thua là mất' : '') + ')' + shortTxt(need));
    }
    if (m.fee > 0) rows.push('Trả trước khi nhận việc: −' + fmtVND(m.fee) + ' (' + lab + ')');
    if (typeof m.pay === 'number' && m.pay > 0) rows.push('Được trả sau khi xong: +' + fmtVND(m.pay));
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
  // Mô hình truyện: 10 chương + trạng thái từng nhiệm vụ theo tiến độ save.
  // xong = có trong save.done; đang làm = nhiệm vụ hiện hành (cur) hoặc kế tiếp
  // (next khi rảnh); mở = các nhiệm vụ cùng chương với điểm hiện hành;
  // khoá = các chương sau.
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
    let spotCh = -1;
    for (const c of chapters) {
      for (const m of c.ms) if (spotId != null && String(m.id) === String(spotId)) spotCh = c.ci;
    }
    const statusOf = (m, ci) => {
      if (done[String(m.id)]) return 'done';
      if (spotId != null && String(m.id) === String(spotId)) return 'spot';
      if (spotCh >= 0 && ci <= spotCh) return 'open';
      return 'locked';
    };
    const findDef = (id) => {
      if (id == null) return null;
      for (const c of chapters) for (const m of c.ms) if (String(m.id) === String(id)) return m;
      return null;
    };
    return { SD, info, done, spotId, spotCh, chapters, statusOf, findDef };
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

  // ---- unified nav list: story rows (chapter order) then side rows ----
  function navList() {
    const out = [];
    const sm = storyModel();
    if (sm) {
      for (const c of sm.chapters) {
        for (const m of c.ms) out.push({ kind: 'story', ci: c.ci, m, st: sm.statusOf(m, c.ci) });
      }
    }
    for (const m of msList()) out.push({ kind: 'mis', m });
    return out;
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
      '.mm-panel{width:min(680px,94vw);max-height:88vh;overflow-y:auto;overscroll-behavior:contain;',
      '  background:rgba(12,15,20,.96);border:1px solid rgba(255,213,74,.25);border-radius:10px;',
      // GOPY (Q5) mục 4: thanh cuộn mặc định trắng toát trên panel tối — vẽ lại tối theo giao diện
      '  padding:16px 18px 0;box-shadow:0 12px 48px rgba(0,0,0,.65);',
      '  scrollbar-width:thin;scrollbar-color:#4a5060 rgba(0,0,0,.28)}',
      '.mm-panel::-webkit-scrollbar{width:10px}',
      '.mm-panel::-webkit-scrollbar-track{background:rgba(0,0,0,.28);border-radius:5px}',
      '.mm-panel::-webkit-scrollbar-thumb{background:#4a5060;border-radius:5px;border:2px solid rgba(0,0,0,.28)}',
      '.mm-panel::-webkit-scrollbar-thumb:hover{background:#5d6478}',
      '.mm-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px}',
      '.mm-title{color:#ffd54a;font-weight:900;font-size:16px;letter-spacing:1.6px}',
      '.mm-money{color:#66bb6a;font-weight:800;font-size:14px;white-space:nowrap}',
      // GOPY #55 header block: đang làm gì / tìm ai / ở đâu / còn bao xa + Chỉ đường
      '.mm-hd{margin:10px 0 14px;padding:10px 12px;border:1px solid rgba(255,213,74,.30);',
      '  border-radius:8px;background:rgba(255,213,74,.06)}',
      '.mm-hdt{color:#ffd54a;font-weight:800;font-size:13.5px;letter-spacing:.4px}',
      '.mm-obj{font-size:12px;line-height:1.5;opacity:.85;margin:4px 0 6px}',
      '.mm-hdm{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font-size:12px;opacity:.9}',
      '.mm-hdm b{color:#ffd54a;font-weight:700}',
      '.mm-btn{margin-left:auto;cursor:pointer;border:1px solid rgba(255,213,74,.55);color:#ffd54a;',
      '  background:rgba(255,213,74,.10);border-radius:6px;padding:4px 12px;font-weight:800;',
      '  font-size:12px;letter-spacing:.4px;font-family:inherit}',
      '.mm-btn:hover{background:rgba(255,213,74,.22)}',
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
      '.mm-rw{color:#66bb6a;font-weight:700;font-size:11.5px;white-space:nowrap}',
      // code37: "Cần X" (cam) / "−X" chỉ tốn (đỏ nhạt) / "còn thiếu" (đỏ) + dòng tiền chi tiết
      '.mm-rw-need{color:#ffb35c;font-weight:700;font-size:11.5px;white-space:nowrap}',
      '.mm-rw-cost{color:#e57373;font-weight:700;font-size:11.5px;white-space:nowrap}',
      '.mm-short{color:#e57373;font-weight:600;font-size:10.5px;white-space:nowrap}',
      '.mm-desc .money{display:block;margin-top:2px;font-size:11px;color:#cfd8dc}',
      '.mm-sub{margin:0 6px 5px 27px;font-size:11px;line-height:1.4;opacity:.55}',
      '.mm-desc{margin:2px 6px 8px 27px;font-size:12px;line-height:1.5;color:#b0bec5}',
      '.mm-desc .story{display:block;font-style:italic;margin-top:3px;opacity:.92}',
      '.mm-desc .tip{display:block;margin-top:3px;font-size:11px;color:#ffd54a;opacity:.8}',
      '.mm-div{margin:16px 0 10px;padding-top:10px;border-top:2px solid rgba(255,213,74,.22);',
      '  color:#ffd54a;font-weight:900;font-size:13px;letter-spacing:1.4px}',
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
      const r = big ? 8 : 5.5;
      g.beginPath();
      g.moveTo(p[0], p[1] - r); g.lineTo(p[0] + r, p[1]);
      g.lineTo(p[0], p[1] + r); g.lineTo(p[0] - r, p[1]);
      g.closePath();
      g.fillStyle = '#4dd0e1'; g.fill();
      g.strokeStyle = '#063a42'; g.lineWidth = big ? 2 : 1.5; g.stroke();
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
    let h = headerHtml(money);
    const sm = storyModel();
    if (sm) h += storyHeaderHtml(sm);
    if (sm) {
      for (const c of sm.chapters) h += storyChapterHtml(sm, c);
    }
    // ---- Việc phụ: 15 nhiệm vụ đời đầu (vẫn còn dùng — beacon, cua tự do) ----
    const list = msList();
    const chs = chapterListOf();
    if (list.length) {
      h += '<div class="mm-div">VIỆC VẶT KIẾM TIỀN — KHÔNG BẮT BUỘC</div>';
      const pro = prologueOf();
      if (pro && (pro.vi || pro.en)) {
        h += '<div class="mm-pro">' + esc(pro.vi || '')
          + (pro.en ? ' <span class="en">' + esc(pro.en) + '</span>' : '') + '</div>';
      }
      const sid = nav[selIdx] && nav[selIdx].kind === 'mis' ? String(nav[selIdx].m.id) : null;
      if (chs && chs.length) {
        for (const ch of chs) h += chapterHtml(ch, list, sid, nav);
      } else {
        h += chapterHtml({ n: null, vi: 'NHIỆM VỤ', en: 'Missions', blurb: '', need: 0, unlocked: true }, list, sid, nav);
      }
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
      return '<div class="mm-hd"><div class="mm-hdt">Cốt truyện đã hoàn thành — cảm ơn anh em đã chơi!</div>'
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
    return '<div class="mm-hd">'
      + '<div class="mm-hdt">' + (active ? 'ĐANG LÀM' : 'NHIỆM VỤ KẾ TIẾP')
      + ' — ' + esc(plainTitle(def.title)) + '</div>'
      + '<div class="mm-obj">' + esc(objVi(def)) + '</div>'
      + '<div class="mm-hdm">'
      + '<span>Người giao: <b>' + esc(gShort(giver)) + '</b></span>'
      + '<span>' + (active ? 'Đích' : 'Ở') + ': <b>' + esc(where || '?') + '</b></span>'
      + '<span>Còn: <b>' + esc(howFar) + '</b></span>'
      + (def.pay ? '<span>Tiền công: <b>' + fmtVND(def.pay) + '</b></span>' : '')
      + (def.need || def.cost ? '<span>Cần có: <b>' + fmtVND(def.need || def.cost) + '</b>' + shortTxt(def.need || def.cost) + '</span>' : '')
      + '<button class="mm-btn" data-act="guide" type="button">Chỉ đường</button>'
      + '</div></div>';
  }

  function plainTitle(t) {
    // bỏ emoji khỏi tiêu đề in trong khối nhật ký (font QA không có glyph emoji)
    return String(t == null ? '' : t).replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim();
  }

  const SICON = {
    done: ['✔', '#66bb6a'], spot: ['▶', '#ffd54a'],
    open: ['○', '#cfd8dc'], locked: ['✕', '#78909c'],
  };

  function chStateLabel(c, sm) {
    let allDone = c.ms.length > 0, hasSpot = false;
    for (const m of c.ms) {
      const s = sm.statusOf(m, c.ci);
      if (s !== 'done') allDone = false;
      if (s === 'spot') hasSpot = true;
    }
    if (allDone) return 'XONG';
    if (hasSpot) return 'ĐANG LÀM';
    if (sm.spotCh >= 0 && c.ci > sm.spotCh) return 'CHƯA MỞ';
    return '';
  }

  function storyChapterHtml(sm, c) {
    const ch = c.ch || {};
    const lab = chStateLabel(c, sm);
    const lockedCh = lab === 'CHƯA MỞ';
    // Tiêu đề chương trong story_data đã có sẵn "Chương N — ..." nên in nguyên.
    let h = '<div class="mm-ch"><div class="mm-chh"><span class="mm-cht">'
      + esc(ch.title || ('Chương ' + (ch.id != null ? ch.id : c.ci + 1)))
      + '</span>' + (lab ? '<span class="mm-chl">' + lab + '</span>' : '') + '</div>';
    if (ch.quote) h += '<div class="mm-chb">“' + esc(ch.quote) + '”</div>';
    for (const m of c.ms) {
      const st = sm.statusOf(m, c.ci);
      const ni = navIdxOf(m);
      h += storyRowHtml(m, ni, st, lockedCh);
      if (ni >= 0 && ni === selIdx) h += storyDetailHtml(sm, m, st);
    }
    return h + '</div>';
  }

  function storyRowHtml(m, ni, st, chLocked) {
    const ic = SICON[st] || SICON.open;
    const dim = chLocked || st === 'locked';
    const giver = m.giver || {};
    let tip = '';
    if (chLocked) tip = 'Hoàn thành cốt truyện phần trước để mở';
    else if (st === 'locked') tip = 'Nhiệm vụ thuộc chương sau';
    return '<div class="mm-row' + (ni === selIdx ? ' sel' : '') + (dim ? ' dim' : '') + '" data-nav="' + ni + '"'
      + (tip ? ' title="' + esc(tip) + '"' : '') + '>'
      + '<span class="mm-ic" style="color:' + ic[1] + '">' + ic[0] + '</span>'
      + '<span class="mm-tt">' + esc(plainTitle(m.title) || m.id) + ' ' + rewardHtml(m) + '</span></div>'
      + '<div class="mm-sub">Giao: ' + esc(gShort(giver)) + ' · Ở: ' + esc(gWhere(giver) || '?') + '</div>';
  }
  // helper: index của mission story trong nav list (render() đã nạp _navCache)
  let _navCache = null;
  function navIdxOf(m) {
    if (!_navCache) return -1;
    return _navCache.findIndex((e) => e.kind === 'story' && String(e.m.id) === String(m.id));
  }

  function storyDetailHtml(sm, m, st) {
    let h = '<div class="mm-desc">' + esc(objVi(m));
    const intro = Array.isArray(m.intro) && m.intro.length ? m.intro[m.intro.length - 1] : null;
    if (intro && intro.vi) h += '<span class="story">' + esc(gShort({ name: intro.sp }) + ': ' + intro.vi) + '</span>';
    h += moneyRows(m);   // code37: dòng tiền thật (mang theo / trả trước / được trả)
    if (st === 'done') h += '<span class="tip">Enter — chơi lại nhiệm vụ (không nhân thưởng)</span>';
    else if (st === 'spot') h += ctx.story && ctx.story.isActive && ctx.story.isActive()
      ? '<span class="tip">Đang làm — Enter: chỉ đường tới đích</span>'
      : '<span class="tip">Enter — đóng bảng, gặp người giao để bắt đầu (Q khi ở gần)</span>';
    else if (st === 'locked') h += '<span class="tip">Còn khoá — cứ tiến tới là mở</span>';
    return h + '</div>';
  }

  // ---- side-job rows (old board, unchanged behaviour) ----
  const ICON = {
    done: ['✔', '#66bb6a'], active: ['▶', '#ffd54a'],
    available: ['○', '#cfd8dc'], locked: ['✕', '#78909c'],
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
      const m = ctx.missions;
      const done = (m && m.doneIds) || [];
      const open = typeof done.indexOf === 'function' && done.indexOf(5) >= 0;
      race = open
        ? '<div class="hint" style="color:#8bc34a">Đua tự do (phím R): ĐÃ MỞ — 2 vòng hồ Gươm</div>'
        : '<div class="hint">Đua tự do (phím R): khóa — làm xong việc vặt "Đua xe hồ Tây" để mở</div>';
    } catch (e) { race = ''; }
    return '<div class="mm-foot">↑↓ chọn · Enter: nhận / chơi lại · L hoặc Esc: đóng'
      + '<div class="hint">Cột mốc vàng trong thế giới chỉ báo vị trí — nhiệm vụ truyện bắt đầu khi gặp người giao</div>'
      + race + '</div>';
  }

  // ---- actions ----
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
      toastIt('Chơi lại: ' + plainTitle(m.title), 'Replay: ' + plainTitle(m.title), 0xffd54a);
      close();
    } else {
      toastIt('Không bắt đầu được nhiệm vụ này', 'Could not start mission', 0xef5350);
    }
  }

  function enterNav(entry) {
    if (!entry) return;
    if (entry.kind === 'story') {
      const m = entry.m, st = entry.st;
      const busy = !!(ctx.story && ctx.story.isActive && ctx.story.isActive());
      if (busy && st === 'done') {       // a replay would throw the running mission away
        toastIt('Đang làm nhiệm vụ khác — làm xong hoặc bấm "Bỏ nhiệm vụ đang làm" trước', 'Finish or drop the current mission first', 0xef5350);
        return;
      }
      if (st === 'done') { replayStory(m); return; }
      if (busy && st === 'spot') { guideNow(); return; }   // already on it: show the way instead of "go and start it"
      if (st === 'spot') {
        const g = m.giver || {};
        toastIt('Gặp ' + gShort(g) + ' để bắt đầu — ' + (gWhere(g) || '?') + ' (Q khi ở gần)',
          'Talk to the giver to start', 0xffd54a);
        close();
        return;
      }
      toastIt(st === 'locked' ? 'Nhiệm vụ chưa mở — hoàn thành phần trước đã'
        : 'Chưa tới lượt — làm xong nhiệm vụ hiện tại đã',
        'Not yet available', 0xef5350);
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
      toastIt('Đích: ' + (info.dest.label || '?') + ' — còn ' + fmtD(info.dest.way || info.dest.d) + ', đi theo cột sáng và bản đồ nhỏ',
        'Follow the marker on the minimap', 0x4dd0e1);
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

  // VIEC A.3: chọn việc vặt trong menu KHÔNG bắt đầu luôn — đóng menu, dẫn
  // đường tới người giao; người chơi bấm Q khi ở gần để nhận (missions.start/select
  // vẫn còn nguyên cho test và cho Q).
  function trySelect(id) {
    const m = ctx.missions;
    if (!m || id == null) return;
    const mm = msList().find((x) => String(x && x.id) === String(id));
    if (!mm) return;
    const st = mm.status;
    if (st === 'locked') { toastIt('Nhiệm vụ chưa mở khóa', 'Locked', 0xef5350); return; }
    if (st === 'active') { toastIt('Đang làm việc này rồi — theo cột sáng mà giao', 'Already active', 0xffd54a); close(); return; }
    let p = null, who = '';
    try {
      const sj = ctx.sidejobs;
      if (sj && typeof sj.giverPos === 'function') { const g = sj.giverPos(id); if (g) { p = { x: g.x, z: g.z }; who = g.who || ''; } }
    } catch (e) { p = null; }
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
      'Meet the giver and press Q to take the job', 0xffd54a);
    close();
  }

  // ---- pointer (delegated on #mm-root; survives innerHTML rebuilds) ----
  function onClick(e) {
    if (!opened) return;
    if (e.target === root) { close(); return; }        // backdrop click
    const btn = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (btn) {
      if (btn.dataset.act === 'guide' && e.detail < 2) guideNow(false);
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
  function scrollSelIntoView() {
    if (!panel) return;
    const row = panel.querySelector('.mm-row.sel');
    if (row && row.scrollIntoView) {
      try { row.scrollIntoView({ block: 'center' }); } catch (e) { /* headless cũ */ }
    }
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
    scrollSelIntoView();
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