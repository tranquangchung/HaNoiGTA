// forecast.js — "Dự báo" phone app: hour-by-hour forecast for the next 6 game
// hours, read from the weather system's own rain schedule (ctx.weather.rainAt),
// plus an optional heads-up toast one game hour before a shower starts.
// No keys; persists the alert switch in localStorage hanoi36_forecast.
// API: ctx.forecast = { hours(n), nextRain(), alerts, setAlert(on) }.
import { TUN } from '../core/00_const.js';
const SAVE_KEY = 'hanoi36_forecast';
const STEP_MIN = 5;                 // sample every 5 game minutes
const ALERT_MIN = 60;               // warn this many game minutes ahead
const pad2 = (n) => (n < 10 ? '0' : '') + n;
const clock = (h) => { h = ((h % 24) + 24) % 24; return pad2(Math.floor(h)) + ':' + pad2(Math.floor((h % 1) * 60 + 1e-6)); };
function dur(min) {
  min = Math.max(0, Math.round(min));
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h} giờ${m ? ' ' + m + ' phút' : ''}` : `${m} phút`;
}
function durEn(min) {
  min = Math.max(0, Math.round(min));
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h} h${m ? ' ' + m + ' min' : ''}` : `${m} min`;
}

export function create(ctx) {
  const gs = ctx.state;
  const W = () => (ctx.weather && typeof ctx.weather.rainAt === 'function' ? ctx.weather.rainAt : null);
  const dayLen = () => (ctx.weather && ctx.weather.dayLen) || TUN.dayLen;
  const hourNow = () => (6 + gs.dayT * 24) % 24;
  let alertOn = true;
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s && typeof s.alert === 'boolean') alertOn = s.alert; } catch { /* fresh */ }
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ alert: alertOn })); } catch { /* private */ } };
  const dbg = { alerts: 0, lastAlert: null };

  // rain target 0..1, `min` game minutes from now (running clock: dayN + dayT, as in main.js)
  function rainIn(min) {
    const f = W(); if (!f) return 0;
    const L = dayLen();
    const t = ((gs.dayN || 0) + gs.dayT + min / 1440) * L;
    return f(t);
  }
  const temp = (h, wet) => 23 + 8 * Math.max(0, Math.sin(Math.PI * (h - 6) / 14)) - (wet ? 4 : 0);
  function icon(h, cover, soon) {
    if (cover >= 0.5) return '🌧️';
    if (cover > 0) return '🌦️';
    if (soon) return '☁️';
    const night = h >= 18.5 || h < 5.5;
    return night ? '🌙' : h < 8 ? '🌤️' : '☀️';
  }
  // n hourly slots starting now: { h, label, cover (0..1 share of the hour raining), temp, icon }
  function hours(n = 6) {
    const out = [], h0 = hourNow();
    for (let k = 0; k < n; k++) {
      let wetN = 0, cnt = 0;
      for (let m = 0; m < 60; m += STEP_MIN) { if (rainIn(k * 60 + m) > 0.05) wetN++; cnt++; }
      const cover = wetN / cnt;
      let soon = false;
      if (!cover) for (let m = 60; m < 120; m += 10) if (rainIn(k * 60 + m) > 0.05) { soon = true; break; }
      const h = (h0 + k) % 24;
      out.push({ h, label: k ? clock(Math.floor(h0 + k)) : 'Bây giờ', cover, temp: temp(h + 0.5, cover >= 0.5), icon: icon(h + 0.5, cover, soon) });
    }
    return out;
  }
  // first rain start / stop within `horizon` game minutes (1-minute resolution)
  function nextRain(horizon = 360) {
    const now = rainIn(0) > 0.05 || !!(ctx.weather && ctx.weather.isRaining && ctx.weather.isRaining());
    let start = null, stop = null;
    for (let m = 1; m <= horizon; m++) {
      const r = rainIn(m) > 0.05;
      if (now && !r && stop === null) { stop = m; break; }
      if (!now && r && start === null) start = m;
      if (!now && start !== null && !r) { stop = m; break; }
    }
    return { now, start, stop };
  }
  function headline() {
    if (!W()) return { vi: '📡 Trạm khí tượng mất sóng', en: 'Weather station offline' };
    const n = nextRain();
    const h0 = hourNow();
    if (n.now) return n.stop !== null
      ? { vi: `🌧️ Đang mưa · tạnh lúc ${clock(h0 + n.stop / 60)} (sau ${dur(n.stop)})`, en: `Raining · stops at ${clock(h0 + n.stop / 60)} (in ${durEn(n.stop)})` }
      : { vi: '🌧️ Đang mưa · còn mưa lâu', en: 'Raining for a while' };
    if (n.start !== null) {
      const len = n.stop !== null ? n.stop - n.start : null;
      return { vi: `☔ Mưa lúc ${clock(h0 + n.start / 60)} (sau ${dur(n.start)})${len ? ' · kéo dài ~' + dur(len) : ''}`,
        en: `Rain at ${clock(h0 + n.start / 60)} (in ${durEn(n.start)})${len ? ' · ~' + durEn(len) : ''}`, soon: n.start <= 120 };
    }
    return { vi: '☀️ Không mưa trong 6 giờ tới', en: 'No rain in the next 6 hours' };
  }

  // ---- heads-up alert, checked once per sim second ----
  let checkT = 0, alertedFor = -1;
  function checkAlert() {
    if (!alertOn || !W()) return;
    const n = nextRain(ALERT_MIN);
    if (n.now || n.start === null) return;
    const key = Math.round(((gs.dayT * 1440 + n.start) % 1440) / 10);     // the shower's start, 10-min buckets
    if (key === alertedFor) return;
    alertedFor = key;
    dbg.alerts++; dbg.lastAlert = n.start;
    if (ctx.hud && ctx.hud.toast) ctx.hud.toast(`☔ Dự báo: sắp mưa sau ${dur(n.start)} — mặc áo mưa đi!`,
      `Forecast: rain in ${durEn(n.start)} — grab a raincoat!`, '#7fc8ff');
  }

  // ---- phone page ----
  const page = {
    html(api) {
      const hl = headline();
      const rows = hours(6);
      return `<div class="ph-card"><div style="font-weight:800" data-k="fc-head">${api.esc(hl.vi)}</div>` +
        `<div style="font-size:10.5px;opacity:.65" data-k="fc-en">${api.esc(hl.en)}</div>` +
        (hl.soon ? '<div style="font-size:11px;color:#ffd166;margin-top:4px">🧥 Nhớ mang áo mưa cánh dơi! · Bring a raincoat!</div>' : '') + '</div>' +
        '<div class="ph-card">' + rows.map((r) =>
          `<div class="ph-row" style="align-items:center"><span style="width:58px">${r.label}</span><span style="font-size:18px">${r.icon}</span>` +
          `<span style="width:40px;text-align:right">${Math.round(r.temp)}°</span>` +
          `<span style="width:64px;display:flex;align-items:center;gap:4px"><i style="display:block;height:6px;border-radius:3px;background:#7fc8ff;width:${Math.round(r.cover * 34)}px"></i>` +
          `<b style="font-size:10.5px">${Math.round(r.cover * 100)}%</b></span></div>`).join('') + '</div>' +
        `<button class="ph-btn${alertOn ? ' on' : ''}" data-act="x:alert"><span class="em">${alertOn ? '🔔' : '🔕'}</span>` +
        `<span>Báo trước khi mưa: ${alertOn ? 'BẬT' : 'TẮT'}<small>Rain heads-up 1 game hour ahead: ${alertOn ? 'ON' : 'OFF'}</small></span></button>` +
        '<div class="ph-hint">☔ % = phần giờ có mưa · share of the hour with rain</div>';
    },
    live() { const hl = headline(); return { 'fc-head': hl.vi, 'fc-en': hl.en }; },
    sig() { return Math.floor(hourNow()) + ':' + alertOn + ':' + hours(6).map((r) => Math.round(r.cover * 12) + r.icon).join(','); },
    act(name) { if (name === 'alert') { alertOn = !alertOn; save(); } },
  };
  let reg = false;
  function tryRegister() {
    const ph = (ctx.addons || []).find((a) => a.id === 'phone');
    if (reg || !ph || typeof ph.registerApp !== 'function') return;
    reg = !!ph.registerApp({ id: 'forecast', icon: '🌦️', vi: 'Dự báo', en: 'Forecast', bg: 'linear-gradient(135deg,#4fc3f7,#1565c0)', open: () => page });
  }

  const api = {
    id: 'forecast',
    helpTitle: ['Dự báo thời tiết', 'Weather forecast'],
    help: [{ key: 'I → Dự báo', vi: 'Dự báo 6 giờ tới, báo trước khi mưa', en: '6-hour forecast with a rain heads-up' }],
    hours, nextRain, headline,
    get alerts() { return dbg.alerts; },
    get alertOn() { return alertOn; },
    get registered() { return reg; },
    setAlert(on) { alertOn = !!on; save(); },
    start() { tryRegister(); },
    update(h) {                       // sim time: no alerts while paused
      if (!gs.started) return;
      if (!reg) tryRegister();
      checkT -= h;
      if (checkT <= 0) { checkT = 1; checkAlert(); }
    },
  };
  ctx.forecast = api;
  return api;
}
