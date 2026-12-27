// phone.js — in-game smartphone overlay (bottom-right), Vietnamese UI.
//   I        open / close the phone (Esc also closes it)
//   1..5     open an app from the home screen; inside an app, digits pick the n-th button
//   Arrows close the phone and keep walking/driving (a key hint sits
//            under the screen) — movement is never trapped behind it
//   mouse/số   click, Digit1-9 or Enter pick menu actions; Backspace / 0 = home
// Apps: Bản đồ (big map), Gọi xe (paid vehicle delivery), Thống kê (tracked
// stats, persisted), Thời tiết & Giờ (clock, weather, paid "sleep till morning"),
// Radio (station picker for the radio addon). The phone pauses nothing; when
// closed it is display:none so it never intercepts pointer events.
// Other addons add apps with phone.registerApp({id, icon, vi, en, bg, open}):
// they are appended after the built-in 6 (digits 1..9 / arrows reach them).
// open(api) runs on select; its return value decides what the phone does:
//   falsy  -> the phone closes (the app shows its own UI)
//   true   -> the phone stays on the home screen
//   screen -> {html(api), live?(api), sig?(api), act?(name, api)} is shown as an
//             in-phone page; buttons are `<button class="ph-btn" data-act="x:name">`
//             and act() returning 'close' closes the phone.
// api = {close(), home(), render(), msg(vi, ok), head(vi, en), fmtVND, esc, hours}.
const SAVE_KEY = 'hanoi36_radio_stats';
const RIDES = [
  { type: 'scooter', vi: 'Xe máy', en: 'Scooter', icon: '🛵', fee: 30000 },
  { type: 'motor', vi: 'Mô tô phân khối lớn', en: 'Motorbike', icon: '🏍️', fee: 60000 },
  { type: 'car', vi: 'Ô tô 4 chỗ', en: 'Car', icon: '🚗', fee: 150000 },
];
const SLEEP_FEE = 20000;
const MORNING_DAYT = 1 / 24;          // clock = (6 + dayT*24) % 24 -> 07:00
const BUILTIN_APPS = [
  { id: 'map', vi: 'Bản đồ', en: 'Map', icon: '🗺️', bg: 'linear-gradient(135deg,#2ecc71,#1a8f5a)' },
  { id: 'ride', vi: 'Gọi xe', en: 'Ride', icon: '🛵', bg: 'linear-gradient(135deg,#00b14f,#00733a)' },
  { id: 'stats', vi: 'Thống kê', en: 'Stats', icon: '📊', bg: 'linear-gradient(135deg,#5b8cff,#3a4fd6)' },
  { id: 'time', vi: 'Thời tiết', en: 'Weather', icon: '⛅', bg: 'linear-gradient(135deg,#ffb347,#ff7b39)' },
  { id: 'radio', vi: 'Radio', en: 'Radio', icon: '📻', bg: 'linear-gradient(135deg,#d16bff,#7b2fd6)' },
  { id: 'feed', vi: 'Facebook', en: 'Social feed', icon: '💬', bg: 'linear-gradient(135deg,#4f8cff,#1d4fd8)' },
];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function ago(ms) {
  const s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  return s < 60 ? 'vừa xong' : s < 3600 ? Math.floor(s / 60) + ' phút' : s < 86400 ? Math.floor(s / 3600) + ' giờ' : Math.floor(s / 86400) + ' ngày';
}
const fmtVND = (n) => Math.round(n || 0).toLocaleString('vi-VN') + '₫';
const pad2 = (n) => (n < 10 ? '0' : '') + n;

const CSS = `
#ph-root{position:fixed;right:18px;bottom:18px;z-index:60;display:none;font:500 13px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;color:#f2f2f2;user-select:none}
#ph-root .ph-frame{width:272px;height:max(380px,min(500px,calc(100vh - 230px)));border-radius:36px;padding:9px;background:#0d0d10;
 box-shadow:0 0 0 2px #3a3a42,0 18px 50px rgba(0,0,0,.6);animation:ph-in .22s ease-out;display:flex}
@keyframes ph-in{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
#ph-root .ph-scr{flex:1;border-radius:28px;overflow:hidden;display:flex;flex-direction:column;position:relative;
 background:linear-gradient(170deg,#1f2a5a 0%,#5b3a78 45%,#d9775a 100%)}
#ph-root .ph-bar{display:flex;justify-content:space-between;align-items:center;padding:10px 18px 4px;font-size:12px;font-weight:700}
#ph-root .ph-notch{position:absolute;top:7px;left:50%;transform:translateX(-50%);width:78px;height:20px;border-radius:12px;background:#0d0d10}
#ph-root .ph-body{flex:1;overflow-y:auto;padding:8px 14px 6px}
#ph-root .ph-home-btn{height:22px;display:flex;align-items:center;justify-content:center;cursor:pointer}
#ph-root .ph-home-btn i{display:block;width:96px;height:4px;border-radius:3px;background:rgba(255,255,255,.75)}
#ph-root .ph-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px 8px;margin-top:14px}
#ph-root .ph-app{display:flex;flex-direction:column;align-items:center;gap:5px;cursor:pointer;border-radius:14px;padding:4px 0;outline:none}
#ph-root .ph-ico{width:54px;height:54px;border-radius:15px;display:flex;align-items:center;justify-content:center;font-size:27px;box-shadow:0 4px 10px rgba(0,0,0,.35)}
#ph-root .ph-app span{font-size:11px;text-shadow:0 1px 2px #000}
#ph-root .ph-app.sel .ph-ico{box-shadow:0 0 0 3px #fff,0 4px 14px rgba(0,0,0,.5)}
#ph-root .ph-clockbig{font-size:46px;font-weight:200;text-align:center;margin-top:6px;letter-spacing:1px;text-shadow:0 2px 8px rgba(0,0,0,.4)}
#ph-root .ph-sub{text-align:center;font-size:11.5px;opacity:.8}
#ph-root .ph-title{display:flex;align-items:center;gap:8px;font-size:17px;font-weight:800;margin:2px 0 10px}
#ph-root .ph-back{cursor:pointer;font-size:18px;padding:0 6px;border-radius:8px}
#ph-root .ph-back.sel{background:rgba(255,255,255,.25)}
#ph-root .ph-card{background:rgba(10,10,20,.45);border-radius:14px;padding:10px 12px;margin-bottom:8px;backdrop-filter:blur(4px)}
#ph-root .ph-btn{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;background:rgba(255,255,255,.12);border:0;color:inherit;
 border-radius:13px;padding:9px 11px;margin-bottom:7px;cursor:pointer;font:inherit;text-align:left}
#ph-root .ph-btn:hover{background:rgba(255,255,255,.2)}
#ph-root .ph-btn.sel{background:rgba(255,255,255,.3);box-shadow:inset 0 0 0 2px #fff}
#ph-root .ph-btn.on{background:rgba(120,255,170,.25)}
#ph-root .ph-btn .em{font-size:22px}
#ph-root .ph-btn small{display:block;opacity:.7;font-size:10.5px}
#ph-root .ph-btn .r{margin-left:auto;font-weight:800;white-space:nowrap}
#ph-root .ph-row{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.1)}
#ph-root .ph-row:last-child{border-bottom:0}
#ph-root .ph-row b{font-weight:800}
#ph-root .ph-msg{min-height:18px;font-size:11.5px;text-align:center;margin-top:4px}
#ph-root .ph-ico{position:relative}
#ph-root .ph-badge{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:#ff3b30;color:#fff;font:800 11px/18px system-ui;text-align:center;box-shadow:0 0 0 2px #0d0d10}
#ph-root .ph-post{background:rgba(10,10,20,.5);border-radius:14px;padding:9px 11px 6px;margin-bottom:8px}
#ph-root .ph-post .who{display:flex;align-items:center;gap:7px;font-weight:800;font-size:12px}
#ph-root .ph-post .av{width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:15px;background:rgba(255,255,255,.12)}
#ph-root .ph-post .when{font-weight:500;font-size:10px;opacity:.6}
#ph-root .ph-post .txt{margin:6px 0 2px;font-size:12.5px}
#ph-root .ph-post .en{font-size:10.5px;opacity:.6;margin-bottom:4px}
#ph-root .ph-post .ph-btn{padding:4px 9px;margin:0;font-size:11.5px;width:auto;display:inline-flex}
#ph-root .ph-post .meta{display:flex;align-items:center;gap:10px;font-size:11px;opacity:.9}
#ph-root .ph-hint{font-size:10px;opacity:.55;text-align:center;margin-top:6px}
#ph-root .ph-keys{font-size:9.5px;opacity:.62;text-align:center;padding:1px 12px 3px;letter-spacing:.2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
`;

export function create(ctx) {
  const gs = ctx.state;
  const APPS = BUILTIN_APPS.slice();     // + registered apps (registerApp)
  let ext = null;                        // { app, scr } of the open registered app page

  // ---- tracked stats (persisted) ----
  const stats = { walk: 0, ride: 0, top: 0, earned: 0, play: 0, rides: 0, sleeps: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s) for (const k in stats) if (typeof s[k] === 'number' && isFinite(s[k])) stats[k] = s[k];
  } catch { /* fresh */ }
  const saveStats = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(stats)); } catch { /* private */ } };
  let lastX = null, lastZ = 0, lastMoney = null, saveT = 0;
  window.addEventListener('pagehide', () => { if (gs.started) saveStats(); });
  document.addEventListener('visibilitychange', () => { if (gs.started) saveStats(); });

  // ---- DOM ----
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.id = 'ph-root';
  root.style.display = 'none';
  root.innerHTML = '<div class="ph-frame"><div class="ph-scr"><div class="ph-notch"></div>' +
    '<div class="ph-bar"><span data-k="sb-time">--:--</span><span data-k="sb-right"></span></div>' +
    '<div class="ph-body"></div>' +
    '<div class="ph-keys">mũi tên đi · chuột/số chọn · Esc tắt</div>' +
    '<div class="ph-home-btn" data-act="home"><i></i></div></div></div>';
  document.body.appendChild(root);
  const body = root.querySelector('.ph-body');
  const sbTime = root.querySelector('[data-k="sb-time"]'), sbRight = root.querySelector('[data-k="sb-right"]');

  let open = false, screen = 'home', sel = 0, msg = '', msgColor = '#fff', refreshT = 0;
  let calledVeh = null;
  const dbg = { opens: 0, acts: [], lastResult: null };

  const ps = () => (ctx.player ? ctx.player.state : null);
  const radio = () => (ctx.addons || []).find((a) => a.id === 'radio') || null;
  const hours = () => (6 + gs.dayT * 24) % 24;
  const clockStr = () => { const h = hours(); const m = Math.floor((h % 1) * 60); return pad2(Math.floor(h)) + ':' + pad2(m); };
  const toast = (vi, en, c) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, c); };
  function weatherNow() {
    const W = ctx.weather, h = hours();
    const rain = !!(W && W.isRaining && W.isRaining()), wet = W && W.wetness ? W.wetness() : 0;
    const night = ctx.night > 0.5;
    let temp = 23 + 8 * Math.max(0, Math.sin(Math.PI * (h - 6) / 14));
    if (rain) temp -= 4;
    if (rain) return { icon: '🌧️', vi: 'Mưa', en: 'Rain', temp, wet };
    if (wet > 0.3) return { icon: '☁️', vi: 'Nhiều mây, đường ướt', en: 'Cloudy, wet roads', temp, wet };
    return night ? { icon: '🌙', vi: 'Trời quang', en: 'Clear night', temp, wet }
      : { icon: '☀️', vi: 'Nắng', en: 'Sunny', temp, wet };
  }

  // ---- screens: html() renders once, live() returns texts patched in place ----
  const SCREENS = {
    home: {
      html() {
        const w = weatherNow();
        return `<div class="ph-clockbig" data-k="clock">${clockStr()}</div>` +
          `<div class="ph-sub" data-k="wx">${w.icon} ${w.vi} · ${Math.round(w.temp)}°C · Hà Nội</div>` +
          '<div class="ph-grid">' + APPS.map((a, i) =>
            `<div class="ph-app" data-act="app:${esc(a.id)}"><div class="ph-ico" style="background:${esc(a.bg)}">${esc(a.icon)}` +
            (a.id === 'feed' && unreadN() ? `<b class="ph-badge">${unreadN()}</b>` : '') + '</div>' +
            `<span>${i < 9 ? (i + 1) + '. ' : ''}${esc(a.vi)}</span></div>`).join('') + '</div>' +
          `<div class="ph-hint">I / Esc: đóng · 1–${Math.min(9, APPS.length)}: mở ứng dụng · ←↑→↓ + Enter</div>`;
      },
      live() { const w = weatherNow(); return { clock: clockStr(), wx: `${w.icon} ${w.vi} · ${Math.round(w.temp)}°C · Hà Nội` }; },
      sig() { return unreadN() + ':' + APPS.length; },
    },
    ext: {
      html() { return ext ? head(esc(ext.app.icon + ' ' + ext.app.vi), esc(ext.app.en)) + ext.scr.html(appApi) : ''; },
      live() { return ext && ext.scr.live ? ext.scr.live(appApi) : null; },
      sig() { return ext && ext.scr.sig ? String(ext.scr.sig(appApi)) : ''; },
    },
    feed: {
      html() {
        const F = ctx.feed;
        if (!F) return head('💬 Facebook', 'Social feed') + '<div class="ph-card">Facebook đang bảo trì.</div>';
        F.markRead();
        const list = F.posts.slice(0, 25);
        return head('💬 Facebook', 'Hanoi social feed') + (list.length ? list.map((p) =>
          `<div class="ph-post"><div class="who"><span class="av" style="color:${esc(p.col || '#fff')}">${esc(p.av || '🙂')}</span>` +
          `<span>${esc(p.user || 'Ẩn danh')}<div class="when" data-k="ago${p.id}">${ago(p.at)}</div></span></div>` +
          `<div class="txt">${esc(p.vi)}</div>${p.en ? `<div class="en">${esc(p.en)}</div>` : ''}` +
          `<div class="meta"><button class="ph-btn${p.liked ? ' on' : ''}" data-act="like:${p.id}">${p.liked ? '❤️' : '🤍'} <span data-k="lk${p.id}">${F.likes(p)}</span></button>` +
          `<span>💬 ${p.cmt | 0}</span></div></div>`).join('')
          : '<div class="ph-card">Chưa có bài đăng nào.</div>');
      },
      live() {
        const F = ctx.feed, o = {};
        if (F) for (const p of F.posts.slice(0, 25)) { o['lk' + p.id] = String(F.likes(p)); o['ago' + p.id] = ago(p.at); }
        return o;
      },
      sig() { return ctx.feed ? String(ctx.feed.version) : ''; },
    },
    ride: {
      html() {
        const p = ps();
        return head('🛵 Gọi xe', 'Ride delivery') +
          '<div class="ph-card" style="font-size:11.5px">Xe được giao ngay cạnh bạn, bạn lên xe luôn.<br><span style="opacity:.7">The vehicle is delivered next to you — you hop straight on.</span></div>' +
          RIDES.map((r) => `<button class="ph-btn" data-act="ride:${r.type}"><span class="em">${r.icon}</span>` +
            `<span>${r.vi}<small>${r.en}</small></span><span class="r">${fmtVND(r.fee)}</span></button>`).join('') +
          `<div class="ph-card"><div class="ph-row"><span>Số dư · Balance</span><b data-k="money">${fmtVND(p ? p.money : 0)}</b></div></div>` +
          msgHtml();
      },
      live() { const p = ps(); return { money: fmtVND(p ? p.money : 0) }; },
    },
    stats: {
      html() {
        return head('📊 Thống kê', 'Stats') + '<div class="ph-card">' + statRows().map(([k, vi, en, v]) =>
          `<div class="ph-row"><span>${vi}<small style="display:block;opacity:.6;font-size:10px">${en}</small></span><b data-k="${k}">${v}</b></div>`).join('') + '</div>';
      },
      live() { const o = {}; for (const [k, , , v] of statRows()) o[k] = v; return o; },
    },
    time: {
      html() {
        const w = weatherNow();
        return head('⛅ Thời tiết & Giờ', 'Weather & clock') +
          `<div class="ph-clockbig" data-k="clock">${clockStr()}</div>` +
          `<div class="ph-sub" data-k="phase">${phaseText()}</div>` +
          `<div class="ph-card" style="margin-top:10px"><div class="ph-row"><span>Thời tiết</span><b data-k="wx">${w.icon} ${w.vi}</b></div>` +
          `<div class="ph-row"><span>Nhiệt độ</span><b data-k="temp">${Math.round(w.temp)}°C</b></div>` +
          `<div class="ph-row"><span>Độ ướt mặt đường</span><b data-k="wet">${Math.round(w.wet * 100)}%</b></div></div>` +
          bedBtn() +
          msgHtml();
      },
      live() {
        const w = weatherNow();
        return { clock: clockStr(), phase: phaseText(), wx: `${w.icon} ${w.vi}`, temp: Math.round(w.temp) + '°C', wet: Math.round(w.wet * 100) + '%' };
      },
      // VIEC code48 #5: near a bed -> sleep; far -> "tìm nhà nghỉ gần nhất"
      sig() { const b = nearestBed(); return b.d <= SLEEP_R ? 'bed' : 'far'; },
    },
    radio: {
      html() {
        const r = radio();
        if (!r) return head('📻 Radio', 'Radio') + '<div class="ph-card">Radio không khả dụng.</div>';
        // LOI: match radio.js riding() — a dead rider is not "waiting to ride"
        const p = ps(), riding = !!(p && !p.onFoot && p.vehicle && !p.dead);
        return head('📻 Radio', 'Radio') +
          `<div class="ph-card"><div style="font-size:10px;opacity:.65;letter-spacing:1px" data-k="rstate">${radioState()}</div>` +
          `<div style="font-weight:800" data-k="np">${npText()}</div></div>` +
          r.stations.map((s, i) => `<button class="ph-btn${i === r.index ? ' on' : ''}" data-act="radio:${i}">` +
            `<span class="em" style="color:${s.color}">${s.id === 'off' ? '⏻' : '♫'}</span>` +
            `<span>${s.vi}<small>${s.en}</small></span><span class="r">${s.freq}</span></button>`).join('') +
          (riding ? '' : '<div class="ph-hint">Đang đi bộ: đài sẽ phát khi bạn lên xe · On foot: plays when you ride</div>') +
          '<div class="ph-hint">Q khi đi xe: đổi đài · Q while riding: next station</div>';
      },
      live() { return { rstate: radioState(), np: npText() }; },
      sig() { const r = radio(), p = ps(); return r ? r.index + ':' + !!(p && !p.onFoot && p.vehicle && !p.dead) : ''; },
    },
  };
  const unreadN = () => (ctx.feed ? ctx.feed.unread | 0 : 0);
  function head(vi, en) {
    return `<div class="ph-title"><span class="ph-back" data-act="home" title="Về màn hình chính">‹</span>` +
      `<span>${vi}<small style="display:block;font-size:10px;font-weight:500;opacity:.6">${en}</small></span></div>`;
  }
  const msgHtml = () => `<div class="ph-msg" data-k="msg" style="color:${msgColor}">${msg}</div>`;
  function phaseText() {
    const h = hours();
    return h < 5 ? 'Đêm khuya · Late night' : h < 11 ? 'Buổi sáng · Morning' : h < 14 ? 'Buổi trưa · Noon'
      : h < 18 ? 'Buổi chiều · Afternoon' : h < 22 ? 'Buổi tối · Evening' : 'Đêm khuya · Late night';
  }
  function radioState() {
    const r = radio(); if (!r) return '';
    return r.station.id === 'off' ? 'RADIO TẮT · OFF' : `FM ${r.station.freq} · ${r.playing ? 'ĐANG PHÁT · ON AIR' : 'CHỜ LÊN XE · WAITING'}`;
  }
  function npText() {
    const r = radio(); if (!r) return '';
    if (r.station.id === 'off') return '—';
    const np = r.nowPlaying;
    return `${r.station.vi} — ♪ ${np.title}`;
  }
  function statRows() {
    const m = ctx.missions, done = m && m.doneIds ? (typeof m.doneIds === 'function' ? m.doneIds() : m.doneIds).length : 0;
    const t = Math.floor(stats.play);
    const km = (v) => (v >= 1000 ? (v / 1000).toFixed(2) + ' km' : Math.round(v) + ' m');
    return [
      ['walk', 'Quãng đường đi bộ', 'Distance walked', km(stats.walk)],
      ['ride', 'Quãng đường đi xe', 'Distance ridden', km(stats.ride)],
      ['top', 'Tốc độ cao nhất', 'Top speed', Math.round(stats.top * 3.6) + ' km/h'],
      ['earned', 'Tiền kiếm được', 'Money earned', fmtVND(stats.earned)],
      ['done', 'Nhiệm vụ hoàn thành', 'Missions done', String(done)],
      ['rides', 'Số lần gọi xe', 'Rides called', String(stats.rides)],
      ['play', 'Thời gian chơi', 'Play time', `${Math.floor(t / 3600)}g ${pad2(Math.floor(t / 60) % 60)}p ${pad2(t % 60)}s`],
    ];
  }

  // ---- rendering + selection ----
  let lastSig = '';
  function items() { return body.querySelectorAll('[data-act]'); }
  function render() {
    const S = SCREENS[screen];
    if (!S) { screen = 'home'; return render(); }
    const keep = body.dataset.scr === screen ? body.scrollTop : 0;   // re-render keeps scroll
    body.innerHTML = S.html();
    body.dataset.scr = screen;
    body.scrollTop = keep;
    lastSig = S.sig ? S.sig() : '';
    const n = items().length;
    if (sel >= n) sel = Math.max(0, n - 1);
    markSel();
    statusBar();
  }
  function markSel(focusScroll) {
    const it = items();
    for (let i = 0; i < it.length; i++) it[i].classList.toggle('sel', i === sel);
    if (focusScroll && it[sel] && it[sel].scrollIntoView) it[sel].scrollIntoView({ block: 'nearest' });
  }
  function patch() {
    const S = SCREENS[screen];
    if (!S) return;
    if (S.sig && S.sig() !== lastSig) { render(); return; }
    const v = S.live ? S.live() : null;
    if (v) for (const k in v) {
      const el = body.querySelector(`[data-k="${k}"]`);
      if (el && el.textContent !== v[k]) el.textContent = v[k];
    }
    statusBar();
  }
  function statusBar() {
    const p = ps();
    sbTime.textContent = clockStr();
    const w = weatherNow();
    const un = unreadN();
    sbRight.textContent = `${un ? '🔔' + un + ' ' : ''}${w.icon} ${fmtVND(p ? p.money : 0)} 🔋`;
  }
  function setMsg(text, color) {
    msg = text; msgColor = color || '#fff';
    const el = body.querySelector('[data-k="msg"]');
    if (el) { el.textContent = msg; el.style.color = msgColor; }
  }
  function go(scr) { screen = scr; sel = 0; msg = ''; render(); }

  function setOpen(on) {
    if (on === open) return;
    open = on;
    root.style.display = open ? 'block' : 'none';
    if (open) {
      dbg.opens++;
      // free the cursor so the phone is clickable (pointer lock hides it)
      if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
      screen = 'home'; sel = 0; msg = '';
      render();
    }
  }

  // ---- app actions ----
  function result(ok, vi, en) {
    dbg.lastResult = { ok, vi, en };
    setMsg(vi, ok ? '#8f8' : '#ff8a7a');
    toast(vi, en, ok ? '#8f8' : '#ff5544');
    return ok;
  }
  function act(a) {
    dbg.acts.push(a); if (dbg.acts.length > 30) dbg.acts.shift();
    if (a === 'home') { go('home'); return; }
    if (a === 'close') { setOpen(false); return; }
    const [kind, arg] = a.split(':');
    if (kind === 'x') {                  // button inside a registered app page
      if (!ext || !ext.scr.act) return;
      let r;
      try { r = ext.scr.act(a.slice(2), appApi); } catch (e) { console.warn('[phone] app', ext.app.id, e); }
      if (r === 'close') setOpen(false); else if (open && screen === 'ext') render();
      return;
    }
    if (kind === 'app') {
      const xa = APPS.find((p) => p.id === arg && p.ext);
      if (xa) { openExt(xa); return; }
      if (arg === 'map') {
        setOpen(false);
        if (ctx.hud && ctx.hud.toggleBigMap) ctx.hud.toggleBigMap(true);
        return;
      }
      go(arg);
    } else if (kind === 'ride') callRide(RIDES.find((r) => r.type === arg));
    else if (kind === 'sleep') sleep();
    else if (kind === 'findbed') findBed();   // VIEC code48 #5
    else if (kind === 'like') { if (ctx.feed) { ctx.feed.like(+arg); render(); } }
    else if (kind === 'radio') {
      const r = radio(), p = ps();
      if (!r) return;
      r.setStation(+arg, true);
      const s = r.station;
      if (p && p.onFoot && s.id !== 'off') toast('📻 ' + s.vi + ' — sẽ phát khi lên xe', s.en + ' — plays when you ride', s.color);
      render();
    }
  }

  // ---- registered apps ----
  const appApi = {
    close() { setOpen(false); },
    home() { go('home'); },
    go(scr) { go(scr); },          // registered apps can jump to a built-in screen (gig → ride)
    render() { if (open) render(); },
    msg(vi, ok) { setMsg(vi, ok === false ? '#ff8a7a' : ok ? '#8f8' : '#fff'); },
    head, fmtVND, esc, hours, clockStr, msgHtml: () => msgHtml(),
  };
  function openExt(app) {
    let r;
    try { r = app.open(appApi); } catch (e) { console.warn('[phone] app', app.id, e); r = false; }
    if (r && typeof r === 'object' && typeof r.html === 'function') {
      ext = { app, scr: r }; screen = 'ext'; sel = 0; msg = ''; render();
    } else if (r === true) render();
    else setOpen(false);
  }
  function registerApp(def) {
    if (!def || !def.id || typeof def.open !== 'function') return false;
    const id = String(def.id);
    const app = { id, ext: true, icon: String(def.icon || '📱'), vi: String(def.vi || id), en: String(def.en || def.vi || id),
      bg: String(def.bg || 'linear-gradient(135deg,#607d8b,#37474f)'), open: def.open };
    const i = APPS.findIndex((p) => p.id === id);
    if (i >= 0) { if (!APPS[i].ext) return false; APPS[i] = app; }    // built-ins cannot be replaced
    else APPS.push(app);
    if (open && screen === 'home') render();
    return true;
  }

  // is a footprint of radius r at (x,z) free of walls/water? (ground-relative height band)
  function spotClear(x, z, r) {
    const city = ctx.city;
    if (!city) return false;
    if (city.waterAt && city.waterAt(x, z)) return false;
    const gy = city.groundY ? city.groundY(x, z) : 0;
    const p = ps();
    if (p && Math.abs(gy - (p.y || 0)) > 1.5) return false;        // off the bridge deck / ledge
    if (city.colliders && city.colliders.query) {
      for (const c of city.colliders.query(x, z, r)) {
        if (c.maxy > gy + 0.25 && c.miny < gy + 2.2) return false;
      }
    }
    return true;
  }
  function findSpot(p, r) {
    const h = p.heading || 0;
    // right, left, front, back, then diagonals; near ring first
    const ANG = [-Math.PI / 2, Math.PI / 2, 0, Math.PI, -Math.PI / 4, Math.PI / 4, -3 * Math.PI / 4, 3 * Math.PI / 4];
    for (const d of [r + 0.9, r + 2.0]) for (const a of ANG) {
      const x = p.x + Math.sin(h + a) * d, z = p.z + Math.cos(h + a) * d;
      if (spotClear(x, z, r)) return { x, z };
    }
    return null;
  }
  function callRide(def) {
    const p = ps();
    if (!def || !p || !ctx.vehicleTypes || !ctx.player) return result(false, 'Không gọi được xe', 'Ride service unavailable');
    if (p.dead) return result(false, 'Không thể gọi xe lúc này', 'Cannot call a ride right now');
    if (!p.onFoot || p.vehicle) return result(false, 'Bạn đang ở trên xe rồi!', 'You are already on a vehicle!');
    if ((p.money || 0) < def.fee) return result(false, 'Không đủ tiền! Cần ' + fmtVND(def.fee), 'Not enough money! Need ' + fmtVND(def.fee));
    const hz = { scooter: 0.82, motor: 0.95, car: 1.9 }[def.type] || 1;
    const spot = findSpot(p, hz + 0.25);
    if (!spot) return result(false, 'Chỗ này chật quá, ra chỗ thoáng hơn nhé', 'No clear space here — move somewhere open');
    // one delivered vehicle at a time: recycle the previous one if nobody is on it
    if (calledVeh && !calledVeh.state.occupied && calledVeh.dispose) calledVeh.dispose();
    const v = ctx.vehicleTypes[def.type]({ x: spot.x, z: spot.z, heading: p.heading || 0 });
    if (!v) return result(false, 'Không gọi được xe', 'Ride service unavailable');
    calledVeh = v;
    p.money -= def.fee;
    stats.rides++;
    lastMoney = p.money;
    ctx.player.attachVehicle(v);
    saveStats();
    result(true, `${def.icon} ${def.vi} đã tới! Đã trả ${fmtVND(def.fee)} tiền xe.`, `${def.en} delivered! Paid ${fmtVND(def.fee)}.`); // VIEC code48 #7
    setOpen(false);
    return true;
  }
  // ---- VIEC code48 #5: sleep only within 25 m of an inn or Minh's house ----
  const SLEEP_R = 25, TAU = Math.PI * 2;
  function minhHouse() {
    const oqc = ctx.city && ctx.city.pois && ctx.city.pois.oqCenter;
    return oqc ? { x: oqc.x + 85, z: oqc.z + 55 } : { x: 684, z: -284 };   // story_ch5 fallback
  }
  function playerXZ() {
    const p = ps();
    if (!p) return { x: 0, z: 0 };
    if (!p.onFoot && p.vehicle) return { x: p.vehicle.state.x, z: p.vehicle.state.z };
    return { x: p.x, z: p.z };
  }
  function nearestBed() {
    const pp = playerXZ();
    let best = { d: Infinity, vi: '', x: 0, z: 0 };
    for (const n of ctx.inns || []) {
      const d = Math.hypot(n.x - pp.x, n.z - pp.z);
      if (d < best.d) best = { d, vi: n.vi, x: n.x, z: n.z };
    }
    const m = minhHouse();
    const dm = Math.hypot(m.x - pp.x, m.z - pp.z);
    if (dm < best.d) best = { d: dm, vi: 'nhà Minh', x: m.x, z: m.z };
    return best;
  }
  function dirTo(x, z) {   // compass word; +x = east, +z = south (life_data.js)
    const pp = playerXZ();
    const a = Math.atan2(x - pp.x, z - pp.z);
    const D = ['phía Nam', 'đông Nam', 'phía Đông', 'đông Bắc', 'phía Bắc', 'tây Bắc', 'phía Tây', 'tây Nam'];
    return D[Math.round((((a % TAU) + TAU) % TAU) / (Math.PI / 4)) % 8];
  }
  function sleepBusy() {   // reason a running job/mission blocks sleep ('' = clear)
    if (ctx.story && ctx.story.isActive && ctx.story.isActive()) return 'Đang làm nhiệm vụ — xong việc rồi ngủ nhé!';
    if (ctx.missions && ctx.missions.active) return 'Đang có nhiệm vụ đang chạy — hoàn thành rồi hẵng ngủ!';
    const life = (ctx.addons || []).find((a) => a && a.id === 'life');
    if (life && life.debug && life.debug.job && life.debug.job.on) return 'Đang bán bánh mì dở — ngủ gì mà bán!';
    return '';
  }
  function bedBtn() {
    const b = nearestBed();
    if (b.d <= SLEEP_R)
      return `<button class="ph-btn" data-act="sleep"><span class="em">🛏️</span><span>Ngủ đến sáng<small>Sleep until 07:00 · ${b.vi} · dậy không no</small></span><span class="r">${fmtVND(SLEEP_FEE)}</span></button>`;
    return `<button class="ph-btn" data-act="findbed"><span class="em">🛏️</span><span>Tìm nhà nghỉ gần nhất<small>Find the nearest guesthouse · chỉ ngủ được khi ở gần</small></span><span class="r">${b.vi ? Math.round(b.d) + ' m' : '—'}</span></button>`;
  }
  function findBed() {
    const b = nearestBed();
    if (!b.vi) return result(false, 'Không tìm thấy nhà nghỉ nào', 'No guesthouse found');
    return result(true, `Nhà nghỉ gần nhất: ${b.vi}, cách ${Math.round(b.d)} m, đi về ${dirTo(b.x, b.z)}. Chỉ ngủ được khi ở gần trong ${SLEEP_R} m!`,
      'Nearest guesthouse ' + Math.round(b.d) + ' m away — sleep works within ' + SLEEP_R + ' m');
  }
  function sleep() {
    const p = ps();
    if (!p || p.dead) return result(false, 'Không thể ngủ lúc này', 'You cannot sleep right now');
    // code21: you cannot check into a room while still riding — no mid-drive
    // teleport to 07:00 with the bike under you (callRide has the same gate)
    if (!p.onFoot || p.vehicle) return result(false, 'Đang ngồi trên xe thì không ngủ được!', 'Not while you are riding!');
    if (ctx.police && (ctx.police.stars || 0) > 0) return result(false, 'Đang bị truy đuổi, ngủ sao được!', 'Police are after you — no sleeping!');
    // VIEC code48 #5: nhà nghỉ/nhà Minh only, and not mid-job
    const busy = sleepBusy();
    if (busy) return result(false, busy, 'Finish the job first');
    const bed = nearestBed();
    if (!bed.vi || bed.d > SLEEP_R)
      return result(false, 'Chỗ này không ngủ được! ' + (bed.vi ? `${bed.vi} xa quá (${Math.round(bed.d)} m) — về ${dirTo(bed.x, bed.z)} nhé.` : 'Không tìm thấy nhà nghỉ nào.'),
        'Sleep works only near an inn or Minh\'s house');
    if ((p.money || 0) < SLEEP_FEE) return result(false, 'Không đủ tiền thuê phòng! Cần ' + fmtVND(SLEEP_FEE), 'Not enough money for a room! Need ' + fmtVND(SLEEP_FEE));
    p.money -= SLEEP_FEE;
    lastMoney = p.money;
    // VIEC code70 (owner): overslept with a live Grap order — the order is lost,
    // no pay. Same cancel path as pressing N; only here, when sleep really starts
    // (all refusals above already returned), a pending offer just drifts away.
    if (ctx.gig && ctx.gig.cancel) ctx.gig.cancel('Ngủ quên mất khách — mất đơn Grap, không có tiền.',
      'You overslept — Grap order lost, no pay.');
    gs.dayT = MORNING_DAYT;
    // VIEC code48: sleep always crosses the 06:00 day boundary, so bump the
    // day counter the world clock would have wrapped on its own (redlight.js
    // once-per-day gate reads state.dayN).
    gs.dayN = (gs.dayN || 0) + 1;
    // VIEC code51 #8: sleep HEALS — wake at full HP (60 if starving), stamina full
    // to the hunger ceiling, and the night burns 25 belly (never below 15)
    if (typeof p.stamina === 'number') p.stamina = Math.min(100, typeof p.stMax === 'number' ? p.stMax : 100);
    const starving = typeof p.fed === 'number' && p.fed <= 20;
    p.health = Math.min(100, Math.max(p.health || 0, starving ? 60 : 100));
    p._prevHp = p.health;
    if (typeof p.fed === 'number') p.fed = Math.max(15, p.fed - 25);
    stats.sleeps++;
    saveStats();
    if (starving) result(true, '🛏️ Ngủ mà bụng réo cả đêm. Dậy ăn sáng đi.', 'Restless sleep on an empty belly — eat breakfast');
    else result(true, '🛏️ Ngủ một giấc ngon — đã 07:00 sáng', 'Slept well — it is 07:00');
    render();
    return true;
  }

  // new Phây posts refresh an open phone right away (badge / live feed), no frame wait
  if (ctx.feed && ctx.feed.onPost) ctx.feed.onPost(() => { if (open) patch(); });

  // ---- keyboard ----
  const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
  const blocked = () => !gs.started || gs.paused || !!(ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) ||
    !!(ctx.mmenu && ctx.mmenu.isOpen);
  function key(e) {
    if (typing(e)) return false;
    if (e.code === 'KeyI') {
      if (e.repeat) return true;
      if (!open && blocked()) return false;
      setOpen(!open);
      return true;
    }
    if (!open) return false;
    const c = e.code;
    if (c === 'Escape') { setOpen(false); return true; }
    // Arrows = walk / drive: the phone gets out of the way on the
    // FIRST movement key (bug report: "dùng điện thoại là không di chuyển
    // được", follow-up: "WASD và mũi tên nữa" — the movement map in main.js
    // binds both key sets, so swallowing arrows froze arrow players). Return
    // false: the key still flows into the movement map, so the step starts on
    // the same press. Menu selection lives on mouse clicks, Digit1-9 and
    // Enter — those address every action directly, no highlight needed.
    if (e.auto) return true;            // still held from before the phone opened
    if (c === 'ArrowUp' || c === 'ArrowDown' || c === 'ArrowLeft' || c === 'ArrowRight') {
      setOpen(false); return false;
    }
    if (c === 'Enter' || c === 'NumpadEnter') {
      if (!e.repeat) { const it = items()[sel]; if (it) act(it.dataset.act); }
      return true;
    }
    if (c === 'Backspace' || c === 'Digit0' || c === 'Numpad0') { if (screen !== 'home') go('home'); return true; }
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(c);
    if (m) {
      if (e.repeat) return true;
      const k = +m[1];
      if (screen === 'home') { if (APPS[k - 1]) act('app:' + APPS[k - 1].id); }
      else {
        // in an app, digits address the action buttons (the back arrow is not counted)
        const btns = body.querySelectorAll('.ph-btn[data-act]');
        if (btns[k - 1]) act(btns[k - 1].dataset.act);
      }
      return true;
    }
    return false;
  }
  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || !root.contains(el)) return;
    const it = items();
    for (let i = 0; i < it.length; i++) if (it[i] === el) { sel = i; break; }
    act(el.dataset.act);
  });

  // ---- stat tracking (fixed step) ----
  function update(h) {
    if (!gs.started) return;
    const p = ps();
    if (!p) return;
    if (lastX === null) { lastX = p.x; lastZ = p.z; lastMoney = p.money || 0; return; }
    const dx = p.x - lastX, dz = p.z - lastZ, d = Math.sqrt(dx * dx + dz * dz);
    lastX = p.x; lastZ = p.z;
    if (!p.dead && d < 3) {                 // larger jumps are teleports/respawns
      if (p.onFoot) stats.walk += d; else stats.ride += d;
      const sp = Math.abs(p.onFoot ? (p.speed || 0) : ((p.vehicle && p.vehicle.state.speed) || 0));
      if (sp > stats.top && sp < 90) stats.top = sp;
    }
    const money = p.money || 0;
    if (money > lastMoney && money - lastMoney < 1e7) stats.earned += money - lastMoney;
    lastMoney = money;
    stats.play += h;
    saveT += h;
    if (saveT > 5) { saveT = 0; saveStats(); }
  }

  return {
    id: 'phone',
    helpTitle: ['Điện thoại', 'Phone'],
    help: [
      { key: 'I', vi: 'Mở / đóng điện thoại', en: 'Open / close the phone' },
      { key: '1 – 9', vi: 'Mở ứng dụng; trong ứng dụng chọn nút thứ n', en: 'Open an app; inside an app pick the n-th button' },
      { key: '← ↑ → ↓', vi: 'Chuyển giữa các mục', en: 'Move the selection' },
      { key: 'Enter', vi: 'Bấm', en: 'Press' },
      { key: 'Backspace / 0', vi: 'Về màn hình chính', en: 'Back to home screen' },
      { key: 'Esc', vi: 'Đóng điện thoại', en: 'Close the phone' },
      { key: '—', vi: 'Ứng dụng 6 (Facebook): mạng xã hội bàn tán về những gì bạn làm', en: 'App 6 (Facebook): a social feed reacting to what you do' },
    ],
    get isOpen() { return open; },
    get screen() { return screen; },
    get sel() { return sel; },
    get stats() { return { ...stats }; },
    get calledVehicle() { return calledVeh; },
    get apps() { return APPS.map((a) => a.id); },
    registerApp,
    debug() { return { open, screen, sel, msg, opens: dbg.opens, lastResult: dbg.lastResult, acts: dbg.acts.slice(), display: root.style.display }; },
    setOpen, act, saveStats,
    key, update,
    frame(dt) {
      if (!open) return;
      if (gs.paused) { setOpen(false); return; }   // pause menu takes over
      refreshT -= dt;
      if (refreshT <= 0) { refreshT = 0.25; patch(); }
    },
  };
}
