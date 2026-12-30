// trade.js — buy-low-sell-high trading economy on the Old Quarter guild streets.
//   B  open the shop when standing near a trade shop (Hàng Bạc, Hàng Đào, ...)
//   U  bag: inventory, price board, shop directory
// Inside a panel: ←/→ or Tab switch tab, ↑/↓ select, Enter = 1 unit,
// Shift+Enter = 5 (buy) / all (sell), 1..9 = select that row only, Esc / B / U close.
// Item personalities: pottery breaks on crashes, silk loses value in rain
// (a car keeps it dry), gold carried at night can attract a scooter thief.
// Gold / silver / diamond prices drift every in-game hour (random walk + a
// daily trend). Selling many diamonds at once makes the police ask questions.
import { GOODS, MARKETS, SHOPS, PAWN, CAPACITY, BUY_Q, DAYS_PER_MONTH, START_DAY, seasonInfo, festival } from './trade_data.js';
import { drawIcon, addSpots } from './mapicons.js';
import { people } from './nguoi_that.js';
import { buildScooter } from '../world/36_scooter.js';

const SAVE_KEY = 'hanoi36_trade';
const MAIN_SAVE = 'hanoi36_save';
const YEAR = DAYS_PER_MONTH * 12;
const NEAR_R = 6.5;          // open-shop radius (m)
const AWAY_R = 11;           // shop panel auto-closes beyond this
// floating label tiers: name-only inside LAB_IN, "[B]" line inside NEAR_R,
// 2 m hysteresis on each border so nothing flickers at the threshold
const LAB_IN = 30, LAB_OUT = 32, LAB_FADE = 6;
const HIST_N = 48;           // hourly price history points kept
const VEH_VI = { foot: 'đi bộ', scooter: 'xe tay ga', motor: 'xe máy', cyclo: 'xích lô', car: 'ô tô', bus: 'xe buýt' };
const VEH_EN = { foot: 'on foot', scooter: 'scooter', motor: 'motorbike', cyclo: 'cyclo', car: 'car', bus: 'bus' };

const fmt = (n) => Math.round(n || 0).toLocaleString('vi-VN') + '₫';
const fmtKg = (n) => (Math.round(n * 10) / 10).toLocaleString('vi-VN') + ' kg';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function gauss() { // Box-Muller, one sample
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function hash01(s) { // deterministic 0..1 from a string (daily demand noise)
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export function create(ctx) {
  const THREE = ctx.THREE;
  const SHOP = {};
  for (const s of SHOPS) SHOP[s.id] = s;

  // ------------------------------------------------------------------ state
  const S = {
    v: 1, day: START_DAY, inv: {}, mk: {}, press: {}, dsales: [],
    buyq: {},   // 'shopId' -> units bought back today, any goods (daily quota)
    robbedDay: -1, warnDay: -1, hinted: false, lastAbsHour: null,
    tickets: [], pawnStock: [], pawnDay: -1, ticketSeq: 1,
  };
  for (const k in MARKETS) S.mk[k] = { p: MARKETS[k].base, open: MARKETS[k].base, trend: 0, hist: [MARKETS[k].base] };
  load();

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (!d || typeof d !== 'object') return;
      if (Number.isFinite(d.day)) S.day = Math.max(0, Math.floor(d.day));
      if (d.inv && typeof d.inv === 'object') {
        for (const g in d.inv) {
          const l = d.inv[g];
          if (!GOODS[g] || !l || !(l.q > 0)) continue;
          S.inv[g] = { q: Math.floor(l.q), cond: clamp(+l.cond || 1, 0.2, 1), paid: +l.paid || 0 };
        }
      }
      if (d.mk) for (const k in MARKETS) {
        const m = d.mk[k];
        if (!m || !Number.isFinite(m.p)) continue;
        const M = MARKETS[k];
        S.mk[k].p = clamp(m.p, M.base * M.lo, M.base * M.hi);
        S.mk[k].open = Number.isFinite(m.open) ? m.open : S.mk[k].p;
        S.mk[k].trend = Number.isFinite(m.trend) ? m.trend : 0;
        S.mk[k].hist = Array.isArray(m.hist) ? m.hist.filter(Number.isFinite).slice(-HIST_N) : [S.mk[k].p];
        if (!S.mk[k].hist.length) S.mk[k].hist = [S.mk[k].p];
      }
      if (d.press && typeof d.press === 'object') for (const k in d.press) if (Number.isFinite(d.press[k])) S.press[k] = d.press[k];
      if (d.buyq && typeof d.buyq === 'object') for (const k in d.buyq) if (Number.isFinite(d.buyq[k])) S.buyq[k] = d.buyq[k];
      if (Array.isArray(d.dsales)) S.dsales = d.dsales.filter(Number.isFinite).slice(-20);
      const lotOk = (t) => t && GOODS[t.g] && t.q > 0 && Number.isFinite(t.price || t.loan);
      if (Array.isArray(d.tickets)) S.tickets = d.tickets.filter((t) => lotOk(t) && Number.isFinite(t.due)).slice(0, 40);
      if (Array.isArray(d.pawnStock)) S.pawnStock = d.pawnStock.filter(lotOk).slice(0, 20);
      if (Number.isFinite(d.pawnDay)) S.pawnDay = d.pawnDay;
      if (Number.isFinite(d.ticketSeq)) S.ticketSeq = d.ticketSeq;
      if (Number.isFinite(d.robbedDay)) S.robbedDay = d.robbedDay;
      if (Number.isFinite(d.warnDay)) S.warnDay = d.warnDay;
      S.hinted = !!d.hinted;
      if (Number.isFinite(d.lastAbsHour)) S.lastAbsHour = d.lastAbsHour;
    } catch (e) { /* fresh trader */ }
  }
  let dirty = false, saveT = 0;
  function save() {
    dirty = false; saveT = 0;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* private mode */ }
  }
  // main.js saves money every 10 s; write it through now so a reload right
  // after a trade can never duplicate goods or money
  function syncMoney() {
    const ps = pstate();
    if (!ps) return;
    try {
      const s = JSON.parse(localStorage.getItem(MAIN_SAVE) || 'null') || {};
      s.money = ps.money || 0;
      localStorage.setItem(MAIN_SAVE, JSON.stringify(s));
    } catch (e) { /* private mode */ }
  }
  window.addEventListener('visibilitychange', () => { if (dirty) save(); });
  window.addEventListener('beforeunload', () => save());

  // --------------------------------------------------------------- helpers
  const pstate = () => (ctx.player ? ctx.player.state : null);
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  // Phây social feed (radio-phone addon): optional, guarded
  function feedPost(lines, vars, tag) {
    if (!(ctx.feed && ctx.feed.post)) return;
    const l = lines[Math.floor(Math.random() * lines.length)];
    const f = (s) => s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    ctx.feed.post(f(l[0]), f(l[1]), tag);
  }
  const FEED_ROBBED = [
    ['Vừa thấy một vụ giật vàng ngay phố Hàng Bạc, mất {n} chỉ! Đi đêm nhớ cất vàng cho kỹ nhé cả nhà 😱', 'Gold snatching on Hang Bac street — {n} chi gone! Hide your gold at night, folks 😱'],
    ['Mang vàng đi xe máy lúc nửa đêm, và cái kết mất {n} chỉ… 🥲', 'Carrying gold on a scooter at midnight, and the ending: {n} chi gone… 🥲'],
  ];
  const FEED_ROB_ESCAPE = [
    ['Tên cướp bám theo cả đoạn mà bị cắt đuôi ngọt xớt! Vàng vẫn còn nguyên trong túi 💪🪙', 'Shook off the gold thief like a pro! Every chi still in the bag 💪🪙'],
    ['Cướp đuổi theo mà hụt hơi, chắc phải về tập thể dục thêm 🏃‍♂️💨', 'The thief ran out of breath chasing — needs more cardio 🏃‍♂️💨'],
    ['Pha chạy trốn cướp đỉnh nhất phố cổ đêm nay. Ai quay được clip không? 🎥', 'Best getaway from a thief in the Old Quarter tonight. Anyone got it on video? 🎥'],
  ];
  const FEED_PROFIT = [
    ['Có người vừa lãi {money} từ một chuyến buôn ở phố nghề. Shark Tank gọi tên bạn 🦈💰', 'Someone just made {money} profit on one deal. Shark Tank is calling 🦈💰'],
    ['Mua rẻ bán đắt, lãi {money} — đúng chất con buôn Hà thành 😎', 'Buy low, sell high — {money} profit. True Hanoi merchant 😎'],
    ['Lãi {money} trong một nốt nhạc. Mai tôi nghỉ việc đi buôn luôn 🚚', '{money} profit in a heartbeat. I am quitting my job to go trading tomorrow 🚚'],
  ];
  const FEED_PAWN = [
    ['Biên nhận cầm đồ quá hạn, {n} × {item} về tay chủ tiệm. Tiếc hùi hụi 😭', 'Pawn ticket expired — {n} × {item} now belongs to the shop. So painful 😭'],
    ['Quên chuộc đồ cầm, {item} lên kệ thanh lý rồi. Ai nhanh tay thì mua nhé 🏷️', 'Forgot to redeem — the {item} is on the clearance shelf now. First come, first served 🏷️'],
  ];
  const month = () => Math.floor((((S.day % YEAR) + YEAR) % YEAR) / DAYS_PER_MONTH) + 1;
  const clockH = () => ((6 + (ctx.state.dayT || 0) * 24) % 24);
  const absHour = () => S.day * 24 + Math.floor((ctx.state.dayT || 0) * 24);
  const seas = (g) => seasonInfo(GOODS[g].season, month());
  const noise = (shopId, g) => (hash01(shopId + '|' + g + '|' + S.day) - 0.5) * 0.14;   // ±7 % per day
  const r1k = (n) => Math.max(1000, Math.round(n / 1000) * 1000);
  const r10k = (n) => Math.max(10000, Math.round(n / 10000) * 10000);
  const mktUnit = (g) => S.mk[GOODS[g].market].p * GOODS[g].mk;

  function vehKind() {
    const ps = pstate();
    if (!ps || ps.onFoot || !ps.vehicle) return 'foot';
    return CAPACITY[ps.vehicle.type] ? ps.vehicle.type : 'scooter';
  }
  const capKg = () => CAPACITY[vehKind()];
  function weight() {
    let w = 0;
    for (const g in S.inv) w += S.inv[g].q * GOODS[g].kg;
    return w;
  }
  const covered = () => { const k = vehKind(); return k === 'car' || k === 'bus'; };

  // price the shop CHARGES the player (null = not sold here / out of season)
  function sellPrice(shop, g, k = 0) {
    const G = GOODS[g];
    if (shop.pawn) return null;
    if (G.market) return shop.sellMkt ? r10k(mktUnit(g) * shop.sellMkt) : null;
    if (G.origin !== shop.id) return null;
    const s = seas(g);
    if (!s.avail) return null;
    const pb = Math.min(0.3, (S.press['b|' + shop.id + '|' + g] || 0) + k * 0.008);
    return r1k(G.base * 0.85 * (1 + (s.mult - 1) * 0.35) * (1 + pb));
  }
  // price the shop PAYS the player for one unit (k = units already sold in this batch)
  function buyPrice(shop, g, cond = 1, k = 0) {
    const G = GOODS[g];
    if (shop.pawn) return null;
    if (G.market) {
      const m = shop.mkt && shop.mkt[G.market];
      if (!m) return null;
      const n = shop.sellMkt ? 0 : noise(shop.id, g) * 0.5;     // Hàng Bạc posts a fixed spread
      return r10k(mktUnit(g) * (m + n));
    }
    const pr = Math.min(0.45, (S.press[shop.id + '|' + g] || 0) + k * 0.015);
    let p;
    if (G.origin === shop.id) {
      const s = seas(g);
      p = r1k(G.base * 0.6 * (1 + (s.mult - 1) * 0.35) * cond * (1 - pr));
    } else {
      const d = (shop.buy && shop.buy[g] != null) ? shop.buy[g] : shop.def;
      p = r1k(G.base * d * seas(g).mult * (1 + noise(shop.id, g)) * (1 - pr) * cond);
    }
    // starter goods: cap buy-back so one flip pays 10–25 %, not a money loop
    if (G.low) p = Math.min(p, r1k(G.base * 1.0625));
    return p;
  }
  // code66: hạn mức 24 món/phố/ngày tính CHUNG mọi mặt hàng (text + trade_data
  // đã ghi vậy) — trước đây khoá theo 'shop|good' nên mỗi loại hàng còn 24 riêng
  const buyRoom = (shopId, g) => Math.max(0, BUY_Q - (S.buyq[shopId] || 0));

  // ------------------------------------------------------------ markets
  function rollDay() {
    for (const k in MARKETS) {
      const m = S.mk[k];
      m.open = m.p;
      m.trend = (Math.random() * 2 - 1) * MARKETS[k].trend;
    }
    S.dsales = S.dsales.filter((h) => absHour() - h < 6);
    S.buyq = {};                       // daily buy-back quota refills
    pawnDayTick();
  }

  // ------------------------------------------------------------ pawn shop
  // item 3 (2026-12-22): spontaneous trade toasts stay silent during story
  // missions — no new gold-thief chase starts, an active chase freezes quietly
  // (same pattern as events.js item 18), the night-gold warning and the morning
  // pawn tick are deferred until the story ends. Shop-UI feedback the player
  // triggers (buy/sell/pawn inside the panel) still toasts as usual.
  const storyOn = () => { try { return !!(ctx.story && ctx.story.isActive && ctx.story.isActive()); } catch { return false; } };
  // fair value of one unit (what the pawnbroker appraises): market price or base x condition
  const fairUnit = (g, cond = 1) => (GOODS[g].market ? mktUnit(g) : GOODS[g].base * cond);
  const loanUnit = (g, cond) => r1k(fairUnit(g, cond) * PAWN.loan);
  function pawnDayTick() {
    // item 3: defer the whole morning tick during a story mission — the expired-
    // ticket toast must not interrupt, and forfeiting goods silently would be
    // worse; the next tick (after the story) processes it.
    if (storyOn()) return;
    // expired tickets -> forfeited into the shop's sale stock
    const keep = [];
    for (const t of S.tickets) {
      if (S.day > t.due) {
        S.pawnStock.push({ g: t.g, q: t.q, cond: t.cond, price: r1k(fairUnit(t.g, t.cond) * PAWN.fmax), own: true });
        toast('Biên nhận #' + t.id + ' quá hạn — mất ' + t.q + ' × ' + GOODS[t.g].vi,
          'Pawn ticket #' + t.id + ' expired — ' + t.q + ' × ' + GOODS[t.g].en + ' forfeited', '#ff9d5c');
        feedPost(FEED_PAWN, { n: t.q, item: GOODS[t.g].vi }, 'pawn');
      } else keep.push(t);
    }
    S.tickets = keep;
    if (S.pawnDay !== S.day) {
      // a fresh handful of random forfeits every morning (old random lots are sold off)
      S.pawnDay = S.day;
      S.pawnStock = S.pawnStock.filter((l) => l.own).slice(-8);
      const pool = Object.keys(GOODS).filter((g) => !GOODS[g].market && seas(g).avail);
      for (let i = 0; i < PAWN.lots; i++) {
        const g = Math.random() < 0.15 ? 'vang_nhan' : pool[(Math.random() * pool.length) | 0];
        const q = GOODS[g].market ? 1 : 1 + ((Math.random() * 3) | 0);
        const cond = GOODS[g].wet && Math.random() < 0.4 ? 0.7 : 1;
        const f = PAWN.fmin + Math.random() * (PAWN.fmax - PAWN.fmin);
        S.pawnStock.push({ g, q, cond, price: r1k(fairUnit(g, cond) * f) });
      }
    }
    dirty = true;
  }
  function doPawn(g, want) {
    const l = S.inv[g];
    const ps = pstate();
    if (!openShop || !openShop.shop.pawn || !l || !ps) return 0;
    const n = Math.min(want, l.q);
    const loan = loanUnit(g, l.cond) * n;
    const t = { id: S.ticketSeq++, g, q: n, cond: l.cond, paid: l.paid, loan, due: S.day + PAWN.days };
    S.tickets.push(t);
    removeInv(g, n);
    { const ach = (ctx.addons || []).find((x) => x && x.id === 'achieve'); if (ach) ach.bump('pawn', 1); }
    ps.money = (ps.money || 0) + loan;
    toast('Cầm ' + n + ' × ' + GOODS[g].vi + ' — nhận ' + fmt(loan) + ' · biên nhận #' + t.id + ', hạn ngày ' + (t.due + 1),
      'Pawned for ' + fmt(loan) + ' — ticket #' + t.id + ', redeem by day ' + (t.due + 1) + ' (+' + Math.round(PAWN.interest * 100) + '%)', '#ffd24a');
    save(); syncMoney(); render(true);
    return n;
  }
  const redeemCost = (t) => r1k(t.loan * (1 + PAWN.interest));
  function doRedeem(idx) {
    const t = S.tickets[idx];
    const ps = pstate();
    if (!openShop || !openShop.shop.pawn || !t || !ps) return false;
    const cost = redeemCost(t);
    if ((ps.money || 0) < cost) { toast('Không đủ tiền chuộc (' + fmt(cost) + ')', 'Not enough money to redeem', '#ff5544'); return false; }
    if (weight() + GOODS[t.g].kg * t.q > capKg() + 1e-6) { toast('Hết chỗ chứa để chuộc', 'No room to carry it back', '#ff9d5c'); return false; }
    ps.money -= cost;
    S.tickets.splice(idx, 1);
    addInv(t.g, t.q, t.cond, t.paid || 0);
    toast('Đã chuộc #' + t.id + ' — trả ' + fmt(cost), 'Redeemed ticket #' + t.id + ' for ' + fmt(cost), '#8f8');
    save(); syncMoney(); render(true);
    return true;
  }
  function doBuyForfeit(idx) {
    const l = S.pawnStock[idx];
    const ps = pstate();
    if (!openShop || !openShop.shop.pawn || !l || !ps) return false;
    if ((ps.money || 0) < l.price) { toast('Không đủ tiền!', 'Not enough money!', '#ff5544'); return false; }
    if (weight() + GOODS[l.g].kg > capKg() + 1e-6) { toast('Hết chỗ chứa!', 'No room to carry it', '#ff9d5c'); return false; }
    ps.money -= l.price;
    addInv(l.g, 1, l.cond, l.price);
    l.q--;
    if (l.q <= 0) S.pawnStock.splice(idx, 1);
    toast('Mua hàng thanh lý: ' + GOODS[l.g].vi + ' — ' + fmt(l.price), 'Bought forfeited ' + GOODS[l.g].en, '#8f8');
    save(); syncMoney(); render(true);
    return true;
  }
  function hourTick() {
    for (const k in MARKETS) {
      const M = MARKETS[k], m = S.mk[k];
      m.p = clamp(m.p * Math.exp(m.trend / 24 + M.vol * gauss()), M.base * M.lo, M.base * M.hi);
      m.hist.push(Math.round(m.p));
      if (m.hist.length > HIST_N) m.hist.shift();
    }
    for (const key in S.press) { S.press[key] *= 0.8; if (S.press[key] < 0.003) delete S.press[key]; }
    dirty = true;
    maybeRob();
  }
  let lastDayT = ctx.state.dayT || 0, lastDayN = ctx.state.dayN || 0;
  function clockTick() {
    const dt = ctx.state.dayT || 0;
    // dayN is the game's own day counter: it also ticks when you go to bed in the afternoon
    const dn = ctx.state.dayN || 0;
    if (dn !== lastDayN) { lastDayN = dn; S.day++; rollDay(); dirty = true; }
    lastDayT = dt;
    const ah = absHour();
    if (S.lastAbsHour == null || ah < S.lastAbsHour) S.lastAbsHour = ah;
    let n = 0;
    while (S.lastAbsHour < ah && n < 48) { S.lastAbsHour++; hourTick(); n++; }
    if (S.lastAbsHour < ah) S.lastAbsHour = ah;
  }

  // ------------------------------------------------------------ world markers
  const group = new THREE.Group();
  group.name = 'trade-shops';
  ctx.scene.add(group);
  const postGeo = new THREE.CylinderGeometry(0.07, 0.09, 3.3, 8);
  const armGeo = new THREE.BoxGeometry(0.08, 0.08, 2.3);
  const lanGeo = new THREE.SphereGeometry(0.3, 14, 10);
  const capGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10);
  const boardGeo = new THREE.BoxGeometry(1.6, 0.4, 0.02);
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2b2420, roughness: 0.7, metalness: 0.3 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.4, metalness: 0.6 });
  const lanMat = new THREE.MeshStandardMaterial({ color: 0xd8321e, emissive: 0xff4a1c, emissiveIntensity: 0.4, roughness: 0.6 });

  // withKey: physical board + near label carry the "[B]" line; the far
  // floating label is name-only (the key line shows inside press range only)
  function labelTexture(shop, withKey) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(120,20,14,0.92)';
    roundRect(g, 4, 4, 504, 120, 18); g.fill();
    g.lineWidth = 6; g.strokeStyle = shop.col; g.stroke();
    g.fillStyle = '#ffe9a8';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 52px system-ui, sans-serif';
    if (withKey) {
      g.fillText(shop.vi.toUpperCase(), 256, 50, 480);
      g.font = '600 25px system-ui, sans-serif';
      g.fillStyle = '#fff';
      g.fillText(shop.tag[0] + '  ·  [B]', 256, 99, 480);
    } else {
      g.fillText(shop.vi.toUpperCase(), 256, 64, 480);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  // free spot near (x,z): no collider body within r and not water
  function blocked(x, z, r) {
    const city = ctx.city;
    if (!city) return false;
    if (city.waterAt && city.waterAt(x, z)) return true;
    if (!city.colliders) return false;
    for (const c of city.colliders.query(x, z, r)) if (c.maxy > 0.25 && c.miny < 2.6) return true;
    return false;
  }
  function freeSpot(x, z, r) {
    if (!blocked(x, z, r)) return [x, z];
    for (let rad = 0.75; rad <= 9; rad += 0.75)
      for (let a = 0; a < 16; a++) {
        const px = x + Math.cos(a / 16 * Math.PI * 2) * rad, pz = z + Math.sin(a / 16 * Math.PI * 2) * rad;
        if (!blocked(px, pz, r)) return [px, pz];
      }
    return [x, z];
  }
  function roadPoint(x, z) {
    const R = ctx.city && ctx.city.roads;
    if (!R || !R.nearest) return null;
    const nr = R.nearest(x, z);
    if (!nr || !nr.edge) return null;
    const a = R.nodes[nr.edge.a], b = R.nodes[nr.edge.b];
    return [a.x + (b.x - a.x) * nr.t, a.z + (b.z - a.z) * nr.t];
  }

  const shopsLive = [];   // { shop, x, z (post), cx, cz (interaction centre), ring, label, lantern }
  for (const shop of SHOPS) {
    let x, z;
    if (shop.street) { x = shop.street[0]; z = shop.street[1] + shop.street[2] * 5.6; }
    else { x = shop.at[0]; z = shop.at[1]; }
    [x, z] = freeSpot(x, z, 0.55);
    // arm points at the nearest road; street shops point straight across the kerb
    let dx, dz;
    if (shop.street) { dx = 0; dz = -shop.street[2]; }
    else {
      const rp = roadPoint(x, z);
      dx = rp ? rp[0] - x : 1; dz = rp ? rp[1] - z : 0;
      const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    }
    const gy = ctx.city && ctx.city.groundY ? ctx.city.groundY(x, z) : 0;
    const root = new THREE.Group();
    root.position.set(x, gy, z);
    root.rotation.y = Math.atan2(dx, dz);           // local +z = toward the road
    const post = new THREE.Mesh(postGeo, darkMat); post.scale.y = 1.4; post.position.y = 1.65 * 1.4;   // the arm hangs above the chase camera (2.7 m)
    if (!shop.street) root.add(post);   // old-quarter signs already hang on the power poles
    const arm = new THREE.Mesh(armGeo, darkMat); arm.position.set(0, 4.4, 1.15); root.add(arm);
    const tex = labelTexture(shop, true);        // physical board keeps name + [B]
    const texName = labelTexture(shop, false);   // far floating label: name only
    const boardMat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff,
      emissiveIntensity: 0.35, side: THREE.DoubleSide, roughness: 0.8 });
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.position.set(0, 4.08, 0.95); board.rotation.y = Math.PI / 2;  // perpendicular to the street
    // VIEC code89: window.__VB_OFF__ restores the old storefront for before/after shots
    if (shop.id !== 'hangbac' || window.__VB_OFF__) root.add(board);   // gold shop gets a big blade instead
    if (shop.id === 'hangbac' && !window.__VB_OFF__) {
      // VIEC code89: the gold shop must read from BOTH street ends — big
      // double-sided "TIỆM VÀNG HÀNG BẠC" blade hanging under the arm
      // (perpendicular to the street) + glass display case, gold-red.
      // Sidewalk footprint only; nothing above covers the facade.
      const c = document.createElement('canvas'); c.width = 1024; c.height = 288;
      const g2 = c.getContext('2d');
      g2.fillStyle = '#8f1616'; roundRect(g2, 6, 6, 1012, 276, 26); g2.fill();
      g2.lineWidth = 12; g2.strokeStyle = '#ffd24a'; g2.stroke();
      g2.fillStyle = '#ffd24a'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.font = '900 104px system-ui, sans-serif';
      g2.fillText('TIỆM VÀNG HÀNG BẠC', 512, 148, 950);
      const st = new THREE.CanvasTexture(c); st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = 4;
      const smat = new THREE.MeshStandardMaterial({ map: st, emissiveMap: st, emissive: 0xffffff,
        emissiveIntensity: 0.5, roughness: 0.7, side: THREE.FrontSide });
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 3.2),
        new THREE.MeshStandardMaterial({ color: 0x8f1616, roughness: 0.7 }));
      blade.position.set(0, 4.15, 1.15); root.add(blade);
      const faceF = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.87), smat);
      faceF.position.set(0.056, 4.15, 1.15); faceF.rotation.y = Math.PI / 2; root.add(faceF);
      const faceB = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.87), smat);
      faceB.position.set(-0.056, 4.15, 1.15); faceB.rotation.y = -Math.PI / 2; root.add(faceB);
      // BUG_035001 #7: horizontal gold-on-red sign over the door, facing the
      // street (the blade above only reads from the two street ends)
      // code100: the block-center power pole (599,-178.2) stood exactly behind
      // the door centre — slide the board one bay west so the pole clears the
      // text instead of cutting it in half (VIEC photo: pole through the name).
      const hsign = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.95, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x8f1616, roughness: 0.7 }));
      hsign.position.set(2.2, 4.35, -1.0); root.add(hsign);
      const faceH = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.9), smat);
      faceH.position.set(2.2, 4.35, -0.94); root.add(faceH);   // local +z = toward the road
      // glass display case on the sidewalk, to one side of the post —
      // longer + brighter so the gold reads from across the street
      const caseX = 1.9;
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.7),
        new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.6 }));
      base.position.set(caseX, 0.275, 0.9); root.add(base);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.5, 0.6),
        new THREE.MeshStandardMaterial({ color: 0xbfe0f5, transparent: true, opacity: 0.5,
          emissive: 0x9fd8ff, emissiveIntensity: 0.22, roughness: 0.08, metalness: 0.1 }));
      glass.position.set(caseX, 0.8, 0.9); root.add(glass);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.7), goldMat);
      rim.position.set(caseX, 1.08, 0.9); root.add(rim);
      for (let i = 0; i < 4; i++) {           // gold ingots inside the case
        const ing = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.2), goldMat);
        ing.position.set(caseX - 0.9 + i * 0.6, 0.61, 0.9); root.add(ing);
      }
      // red valance over the entrance, gold trim —ties the gold-red scheme
      const val = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.4, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xc01818, roughness: 0.7 }));
      val.position.set(0, 3.35, -0.15); root.add(val);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.07, 0.1), goldMat);
      trim.position.set(0, 3.12, -0.15); root.add(trim);
    }
    const lan = new THREE.Mesh(lanGeo, lanMat); lan.scale.set(1, 1.25, 1); lan.position.set(0, 3.95, 2.1); root.add(lan);
    const cap1 = new THREE.Mesh(capGeo, goldMat); cap1.position.set(0, 4.35, 2.1); root.add(cap1);
    const cap2 = new THREE.Mesh(capGeo, goldMat); cap2.position.set(0, 3.55, 2.1); root.add(cap2);
    if (shop.id === 'hangbac' && !window.__VB_OFF__) { lan.visible = false; cap1.visible = false; cap2.visible = false; }  // lanterns would sit on the blade sign
    // VIEC round 2: bỏ vòng vàng dưới chân tiệm — biển hiệu + tủ kính đủ nhận diện
    // depthTest off so the shop name stays readable when awnings clip the sprite
    const spMat = new THREE.SpriteMaterial({ map: texName, transparent: true, depthWrite: false, depthTest: false, fog: false });
    const label = new THREE.Sprite(spMat);
    label.position.set(0, 6.0, 1.0); label.scale.set(5.2, 1.05, 1);
    label.renderOrder = 5;
    label.visible = false;                       // life.js label budget owns visibility
    root.add(label);
    root.traverse((o) => { o.userData.noCast = true; o.castShadow = false; });
    group.add(root);
    shopsLive.push({ shop, x, z, cx: x + dx * 2.0, cz: z + dz * 2.0, label, root,
      texKey: tex, texName, labOn: false, labKey: false, labHasKey: false });
  }

  // thief on a scooter (robbery event) — tiny shared-material model
  const thug = new THREE.Group();
  let thugMan = null;
  {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 1.6), new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.6 }));
    body.position.y = 0.5; thug.add(body);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.3), new THREE.MeshStandardMaterial({ color: 0x3b3b40 }));
    torso.position.set(0, 1.2, -0.15); thug.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc81e1e, emissive: 0x500000 }));
    head.position.set(0, 1.68, -0.12); thug.add(head);
    try {                                   // a proper bike with a real rider; the boxes stay as the stand-in
      const bike = buildScooter(THREE, { color: 0x1b1b1f, rider: false });
      thug.add(bike); thug.remove(body);
      thugMan = people(ctx).add({ pose: 'drive', tpl: 3, shirt: 0x3b3b40, pants: 0x1b1b1f, hat: 2, hatColor: 0xc81e1e }, (on) => { torso.visible = head.visible = !on; });
    } catch (e) { /* keep the boxes */ }
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(160,0,0,.9)'; roundRect(g, 2, 2, 252, 60, 12); g.fill();
    g.fillStyle = '#fff'; g.font = '900 34px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('⚠ CƯỚP!', 128, 33);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, depthTest: false, fog: false }));
    sp.position.y = 2.7; sp.scale.set(2.4, 0.6, 1); thug.add(sp);
    thug.traverse((o) => { o.userData.noCast = true; });
    thug.visible = false;
    ctx.scene.add(thug);
  }

  function nearShop() {
    const ps = pstate();
    if (!ps || (ps.vehicle && !ps.onFoot && ps.vehicle.type === 'heli')) return null;   // no trading from the air
    let best = null, bd = NEAR_R * NEAR_R;
    for (const s of shopsLive) {
      const d = (s.cx - ps.x) ** 2 + (s.cz - ps.z) ** 2;
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  ctx.nearestShop = () => {
    let b = null, bd = 1e18;
    for (const s of shopsLive) { const d = distTo(s); if (d < bd) { bd = d; b = s; } }
    return b && { vi: b.shop.vi || b.shop.name, en: b.shop.en, d: bd };
  };
  const distTo = (s) => { const ps = pstate(); return ps ? Math.hypot(s.cx - ps.x, s.cz - ps.z) : 1e9; };

  // ------------------------------------------------------------ map layer
  if (ctx.hud && ctx.hud.addMapLayer) {
    // VIEC code72: shop spots for the minimap's nearest-6 cull
    addSpots('bag', shopsLive.map((s) => ({ x: s.cx, z: s.cz, name: s.shop.vi })));
    ctx.hud.addMapLayer((g, W2M, S2, big) => {
      const r = big ? S2 / 90 : 8;
      g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = '800 ' + (big ? Math.round(S2 / 56) : 15) + 'px system-ui';
      for (const s of shopsLive) {
        const [x, y] = W2M(s.cx, s.cz);
        if (x < -20 || x > S2 + 20 || y < -20 || y > S2 + 20) continue;
        // VIEC code97 l4 muc 3: bags use the legend colour (registry col), not the
        // shop's own colour — 6 different bag colours confused the legend.
        // (SHOPS have no hours/closed state, so there is nothing to hide.)
        if (!big && g.miniOK && !g.miniOK('bag', s.cx, s.cz)) continue;
        drawIcon(g, 'bag', x, y, r);
        if (g.note) g.note(x, y, r, s.shop.vi);
        if (big) {
          g.textAlign = 'left'; g.fillStyle = 'rgba(255,240,210,.95)';
          g.fillText(s.shop.vi, x + r * 1.5, y);
        }
      }
      if (rob) {
        const [x, y] = W2M(rob.x, rob.z);
        g.fillStyle = '#ff2b2b'; g.strokeStyle = '#000'; g.lineWidth = 2;
        g.beginPath(); g.arc(x, y, big ? r : 6, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    });
  }

  // ------------------------------------------------------------ trading
  function addInv(g, q, cond, unitPaid) {
    const l = S.inv[g] || (S.inv[g] = { q: 0, cond: 1, paid: 0 });
    const tot = l.q + q;
    l.cond = (l.cond * l.q + cond * q) / tot;
    l.paid = (l.paid * l.q + unitPaid * q) / tot;
    l.q = tot;
  }
  function removeInv(g, q) {
    const l = S.inv[g];
    if (!l) return;
    l.q -= q;
    if (l.q <= 0) delete S.inv[g];
  }

  function doBuy(g, want) {
    const live = openShop;
    const ps = pstate();
    if (!live || !ps || !GOODS[g]) return 0;
    const shop = live.shop, G = GOODS[g];
    if (sellPrice(shop, g) == null) {
      toast('Hàng này không bán ở đây', 'Not sold here', '#ff9d5c'); return 0;
    }
    let n = 0, cost = 0;
    const cap = capKg();
    let w = weight();
    while (n < want) {
      const p = sellPrice(shop, g, n);
      if ((ps.money || 0) < cost + p) { if (n === 0) toast('Không đủ tiền!', 'Not enough money!', '#ff5544'); break; }
      if (w + G.kg > cap + 1e-6) {
        if (n === 0) toast('Hết chỗ chứa! (' + fmtKg(w) + ' / ' + fmtKg(cap) + ')',
          'No room — ' + VEH_EN[vehKind()] + ' carries ' + cap + ' kg. A bigger vehicle carries more.', '#ff9d5c');
        break;
      }
      cost += p; w += G.kg; n++;
    }
    if (!n) return 0;
    ps.money -= cost;
    addInv(g, n, 1, cost / n);
    if (!G.market) S.press['b|' + shop.id + '|' + g] = Math.min(0.3, (S.press['b|' + shop.id + '|' + g] || 0) + n * 0.008);
    // VIEC lỗi 15: sau khi mua (nhất là vàng) phải biết xem lại ở đâu
    toast('Đã mua ' + n + ' × ' + G.vi + ' — ' + fmt(cost) + (G.gold ? '. Xem lại: phím U hoặc điện thoại, mục Túi đồ.' : ''),
      'Bought ' + n + ' × ' + G.en + (G.gold ? '. Review: press U or the phone, Bag.' : ''), '#8f8');
    if (ctx.audio && ctx.audio.coin) ctx.audio.coin();
    save(); syncMoney(); render(true);
    return n;
  }

  function doSell(g, want) {
    const live = openShop;
    const ps = pstate();
    const l = S.inv[g];
    if (!live || !ps || !l) return 0;
    if (distTo(live) > NEAR_R + 3) { close(); return 0; }
    const shop = live.shop, G = GOODS[g];
    if (buyPrice(shop, g, l.cond) == null) {
      toast(shop.vi + ' không thu mua món này', shop.en.split(' —')[0] + ' does not buy this', '#ff9d5c'); return 0;
    }
    // daily quota: no endless money loop off one street (resets each game day)
    const room = buyRoom(shop.id, g);
    if (room <= 0) {
      toast(shop.vi + ' hôm nay mua đủ hàng rồi. Mai quay lại nhé',
        shop.en.split(' —')[0] + ' stopped buying for today — come back tomorrow', '#ff9d5c');
      return 0;
    }
    const n = Math.min(want, l.q, room);
    let got = 0;
    for (let k = 0; k < n; k++) got += buyPrice(shop, g, l.cond, k);
    const paid = l.paid * n;
    removeInv(g, n);
    ps.money = (ps.money || 0) + got;
    S.buyq[shop.id] = (S.buyq[shop.id] || 0) + n;   // code66: quota per street, any goods
    if (!G.market) S.press[shop.id + '|' + g] = Math.min(0.45, (S.press[shop.id + '|' + g] || 0) + n * 0.015);
    const pr = got - paid;
    toast('Đã bán ' + n + ' × ' + G.vi + ' — ' + fmt(got) + (paid > 0 ? (pr >= 0 ? '  (lãi ' : '  (lỗ ') + fmt(Math.abs(pr)) + ')' : ''),
      'Sold ' + n + ' × ' + G.en + (paid > 0 ? (pr >= 0 ? ' — profit ' : ' — loss ') + fmt(Math.abs(pr)) : ''),
      pr >= 0 ? '#8f8' : '#ffb35c');
    if (paid > 0 && pr > 0) { const ach = (ctx.addons || []).find((x) => x && x.id === 'achieve'); if (ach) ach.bump('trade10m', pr); }
    if (paid > 0 && pr > 1000000) feedPost(FEED_PROFIT, { money: fmt(pr) }, 'tradeprofit');
    if (G.market === 'diamond') diamondHeat(n);
    if (rob) endRob('shop');
    save(); syncMoney(); render(true);
    return n;
  }

  // police "where did these come from?" — more than 2 diamonds within 3 in-game hours
  function diamondHeat(n) {
    const ah = absHour();
    S.dsales = S.dsales.filter((h) => ah - h < 3);
    const before = S.dsales.length;
    for (let i = 0; i < n; i++) S.dsales.push(ah);
    const excess = Math.max(0, S.dsales.length - 2) - Math.max(0, before - 2);
    if (excess > 0) {
      if (ctx.police && ctx.police.addHeat) ctx.police.addHeat(Math.min(2.2, 0.45 * excess + (n >= 5 ? 0.6 : 0)), { witnessed: true });   // the shop reports you
      toast('Công an hỏi nguồn gốc kim cương! (+truy nã)',
        'Police ask where all these diamonds came from (heat up) — sell max 2 at a time', '#ff4d6d');
    }
  }

  function discard(g, n) {
    const l = S.inv[g];
    if (!l) return 0;
    n = Math.min(n, l.q);
    removeInv(g, n);
    toast('Đã bỏ ' + n + ' × ' + GOODS[g].vi, 'Dropped ' + n + ' × ' + GOODS[g].en, '#ccc');
    save(); render(true);
    return n;
  }

  // ------------------------------------------------------------ personalities
  let lastImpT = ctx.state.impact ? ctx.state.impact.t : null, breakCd = 0, prevSpeed = 0, prevHp = 100, wetWarned = false;
  function crash(speed) {
    if (breakCd > 0) return;
    breakCd = 0.6;
    const l = S.inv.gom;
    if (!l || l.q <= 0) return;
    let f = clamp((speed - 6) / 12, 0.12, 0.85);
    if (covered()) f *= 0.5;                       // padded car boot
    let n = Math.round(l.q * f);
    if (n < 1 && Math.random() < f * 2) n = 1;
    n = Math.min(n, l.q);
    if (n <= 0) return;
    removeInv('gom', n);
    toast('Choang! Vỡ ' + n + ' bình gốm Bát Tràng', 'Crash! ' + n + ' Bat Trang vase(s) broke — drive gently with pottery', '#ff7a45');
    dirty = true;
    render(true);
  }
  function personalities(h) {
    const ps = pstate();
    if (!ps) return;
    breakCd = Math.max(0, breakCd - h);
    // pottery: impact events from the collision code + sudden speed loss / damage as fallback
    const imp = ctx.state.impact;
    if (imp && imp.t !== lastImpT) {
      if ((imp.speed || 0) > 6) crash(imp.speed);
      lastImpT = imp.t;
    }
    const sp = ps.vehicle && ps.vehicle.state ? Math.abs(ps.vehicle.state.speed || 0) : Math.abs(ps.speed || 0);
    if (!ps.onFoot && prevSpeed - sp > 9) crash(prevSpeed);
    if ((prevHp - (ps.health || 0)) >= 12 && !ps.dead) crash(10);
    prevSpeed = sp; prevHp = ps.health || 0;
    // silk: rain soaks it unless you are in a car / bus
    const w = ctx.weather;
    if (w && w.isRaining && w.isRaining() && !covered()) {
      let any = false;
      for (const g in S.inv) {
        if (!GOODS[g].wet) continue;
        const l = S.inv[g];
        if (l.cond > 0.35) { l.cond = Math.max(0.35, l.cond - h / 90); any = true; dirty = true; }
      }
      if (any && !wetWarned) {
        wetWarned = true;
        toast('Mưa! Lụa đang bị ướt — mất giá', 'Rain is soaking your silk — it loses value (a car keeps it dry)', '#7fd0ff');
      }
    } else wetWarned = false;
    // overload on foot: half walking speed (pulls back half of this step's move)
    if (ps.onFoot && !ps.dead && weight() > CAPACITY.foot + 1e-6 && lastPos) {
      const dx = ps.x - lastPos[0], dz = ps.z - lastPos[1];
      if (dx * dx + dz * dz < 4) { ps.x -= dx * 0.5; ps.z -= dz * 0.5; }
      if (!overWarned) {
        overWarned = true;
        toast('Quá nặng! Đi bộ chậm — lấy xe để chở', 'Overloaded on foot — you walk slowly. Get a vehicle', '#ff9d5c');
      }
    } else overWarned = false;
    lastPos = [ps.x, ps.z];
  }
  let lastPos = null, overWarned = false;

  // ------------------------------------------------------------ robbery
  let rob = null;
  const goldQty = () => (S.inv.vang_sjc ? S.inv.vang_sjc.q : 0) + (S.inv.vang_nhan ? S.inv.vang_nhan.q : 0);
  function maybeRob() {
    // item 3: no NEW thief while a story mission runs — the night stays unspoiled
    // (S.robbedDay is not consumed, so the night can still produce a chase later)
    if (storyOn()) return;
    const ps = pstate();
    if (!ps || ps.dead || rob || goldQty() <= 0) return;
    if ((ctx.night || 0) < 0.55) return;
    if (S.robbedDay === S.day) return;               // at most one attempt per night
    if (openShop) return;
    const p = covered() ? 0.05 : ps.onFoot ? 0.22 : 0.16;
    if (Math.random() < p) startRob();
  }
  function startRob() {
    const ps = pstate();
    if (!ps) return false;
    S.robbedDay = S.day; dirty = true;
    const h = ps.vehicle && ps.vehicle.state ? ps.vehicle.state.heading : (ps.heading || 0);
    rob = { x: ps.x - Math.sin(h) * 30, z: ps.z - Math.cos(h) * 30, t: 0, sp: 8.5 };
    thug.visible = true;
    toast('⚠ Có kẻ cướp xe máy bám theo! Chạy thoát (>70 m) hoặc vào cửa hàng',
      'A scooter thief is after your gold! Outrun him (>70 m) or duck into a shop', '#ff4d6d');
    return true;
  }
  function endRob(why) {
    if (!rob) return;
    rob = null; thug.visible = false;
    if (why === 'escape') { toast('Đã cắt đuôi tên cướp!', 'You lost the thief!', '#8f8'); feedPost(FEED_ROB_ESCAPE, {}, 'robbery'); }
    if (why === 'shop') toast('Tên cướp bỏ đi — chủ tiệm đã gọi bảo vệ', 'The thief gives up — the shopkeeper called security', '#8f8');
  }
  function updateRob(h) {
    const ps = pstate();
    if (!rob) return;
    // item 3: quiet hold — a chase that was already running when the story
    // mission started freezes (thug parked, timer stopped) instead of stealing
    // gold or firing escape toasts mid-mission; it resumes when the story ends.
    if (storyOn()) return;
    if (!ps || ps.dead || goldQty() <= 0) { endRob('none'); return; }
    rob.t += h;
    rob.sp = Math.min(15.5, rob.sp + 1.6 * h);       // scooter at full throttle can outrun him
    const dx = ps.x - rob.x, dz = ps.z - rob.z;
    const d = Math.hypot(dx, dz) || 1;
    const step = Math.min(d, rob.sp * h);
    rob.x += dx / d * step; rob.z += dz / d * step;
    rob.h = Math.atan2(dx, dz);
    if (d < 2.6) {
      let lost = 0;
      for (const g of ['vang_sjc', 'vang_nhan']) {
        const l = S.inv[g];
        if (!l) continue;
        const n = Math.max(1, Math.ceil(l.q * 0.4));
        lost += Math.min(n, l.q);
        removeInv(g, n);
      }
      rob = null; thug.visible = false;
      toast('Bị giật mất ' + lost + ' chỉ vàng!', 'The thief snatched ' + lost + ' chi of gold!', '#ff4d6d');
      feedPost(FEED_ROBBED, { n: lost }, 'robbery');
      save(); render(true);
    } else if (d > 70) endRob('escape');
    else if (rob.t > 40) endRob('escape');
  }

  // ------------------------------------------------------------ UI
  const css = document.createElement('style');
  css.textContent = `
#tr-panel{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;display:none;
 width:min(640px,94vw);max-height:86vh;flex-direction:column;background:rgba(14,12,10,.95);color:#eee;
 border:1px solid #d4a537;border-radius:14px;box-shadow:0 10px 50px #000;font:500 13px system-ui,sans-serif;
 user-select:none;pointer-events:auto}
#tr-panel.on{display:flex}
#tr-panel .hd{padding:12px 16px 8px;border-bottom:1px solid #3a3226}
#tr-panel .tt{font:900 19px system-ui;color:#ffd24a;letter-spacing:.5px;display:flex;align-items:center;gap:8px}
#tr-panel .tt .x{margin-left:auto;background:none;border:1px solid #665;color:#ccc;border-radius:7px;cursor:pointer;font-size:13px;padding:2px 9px}
#tr-panel .sub{opacity:.75;font-size:12px;margin-top:2px}
#tr-panel .st{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:6px;font-size:12px}
#tr-panel .st b{color:#ffd24a}
#tr-panel .cap{display:inline-block;width:80px;height:7px;background:#333;border-radius:4px;vertical-align:middle;overflow:hidden}
#tr-panel .cap i{display:block;height:100%;background:#8fd16a}
#tr-panel .fest{margin-top:6px;font-size:12px;color:#ffb35c}
#tr-panel .tabs{display:flex;gap:6px;padding:8px 16px 0}
#tr-panel .tabs button{flex:1;background:#2a241c;border:1px solid #4a3f2e;color:#ddd;border-radius:8px 8px 0 0;padding:7px 4px;cursor:pointer;font:700 12px system-ui}
#tr-panel .tabs button.on{background:#d4a537;color:#16120a;border-color:#d4a537}
#tr-panel .ls{overflow-y:auto;padding:4px 10px 6px;flex:1;min-height:120px;border-top:2px solid #d4a537}
#tr-panel .row{display:flex;align-items:center;gap:8px;padding:6px;border-bottom:1px solid #2e2820;border-radius:6px}
#tr-panel .row.sel{background:rgba(212,165,55,.18);outline:1px solid rgba(212,165,55,.6)}
#tr-panel .row.off{opacity:.45}
#tr-panel .row .n{width:16px;color:#aa9;font-weight:800}
#tr-panel .row .nm{flex:1;min-width:0}
#tr-panel .row .nm .vi{font-weight:800;color:#fff}
#tr-panel .row .nm .en{font-size:11px;opacity:.65}
#tr-panel .row .pr{text-align:right;white-space:nowrap;font-weight:800;color:#ffd24a}
#tr-panel .row .pr small{display:block;font-weight:500;color:#aaa;font-size:11px}
#tr-panel .row button{background:#d4a537;border:0;border-radius:7px;padding:5px 9px;font:800 12px system-ui;color:#16120a;cursor:pointer;white-space:nowrap}
#tr-panel .row button.b2{background:#6b5a2e;color:#fff}
#tr-panel .row button:disabled{background:#444;color:#888;cursor:default}
#tr-panel .up{color:#8fd16a}#tr-panel .dn{color:#ff6b5a}
#tr-panel .tag{font-size:10px;padding:1px 5px;border-radius:4px;background:#433;color:#fcc;margin-left:4px}
#tr-panel .ft{padding:7px 16px 10px;font-size:11px;opacity:.6;text-align:center;border-top:1px solid #3a3226}
#tr-panel .empty{padding:20px;text-align:center;opacity:.6}
@media (max-width:520px){#tr-panel .row{flex-wrap:wrap}#tr-panel .row .pr{min-width:40%}}
`;
  document.head.appendChild(css);
  const panel = document.createElement('div'); panel.id = 'tr-panel';
  document.body.appendChild(panel);
  panel.innerHTML = '<div class="hd"></div><div class="tabs"></div><div class="ls"></div><div class="ft"></div>';
  const elHd = panel.children[0], elTabs = panel.children[1], elLs = panel.children[2], elFt = panel.children[3];

  let mode = null;          // null | 'shop' | 'bag'
  let openShop = null;      // shopsLive entry while the shop panel is open
  let tab = 'buy', sel = 0, rowsCache = [], lastHTML = '', refreshT = 0;
  const TABS = {
    shop: [['buy', 'Mua · Buy'], ['sell', 'Bán · Sell'], ['prices', 'Bảng giá · Prices']],
    bag: [['inv', 'Túi hàng · Bag'], ['prices', 'Bảng giá · Prices'], ['shops', 'Cửa hàng · Shops']],
    pawn: [['pawn', 'Cầm đồ · Pawn'], ['tickets', 'Biên nhận · Tickets'], ['forfeit', 'Thanh lý · Forfeits']],
  };
  const tabsFor = () => (mode === 'shop' && openShop && openShop.shop.pawn ? TABS.pawn : TABS[mode]);

  let firstTipOn = false;   // one-time "how to buy" line (VIEC code12 #8)
  function open(m, live) {
    if (ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) ctx.hud.shopClose();
    if (ctx.hud && ctx.hud.bigMapOpen && ctx.hud.toggleBigMap) ctx.hud.toggleBigMap(false);
    mode = m; openShop = m === 'shop' ? live : null;
    firstTipOn = m === 'shop' && !!ctx.nearby && !!ctx.nearby.firstTip('trade');
    tab = tabsFor()[0][0]; sel = 0; lastHTML = '';
    panel.classList.add('on');
    if (document.pointerLockElement && document.exitPointerLock) { try { document.exitPointerLock(); } catch (e) { /* ok */ } }
    if (m === 'shop' && rob) endRob('shop');
    render(true);
  }
  function close() {
    mode = null; openShop = null;
    panel.classList.remove('on');
    if (dirty) save();
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function condTag(g, l) {
    const G = GOODS[g];
    let t = '';
    if (G.wet && l.cond < 0.999) t += `<span class="tag">ướt · wet ${Math.round(l.cond * 100)}%</span>`;
    if (G.fragile) t += '<span class="tag">dễ vỡ · fragile</span>';
    if (G.gold) t += '<span class="tag">vàng · night risk</span>';
    return t;
  }
  function spark(hist) {
    if (!hist || hist.length < 2) return '';
    const lo = Math.min(...hist), hi = Math.max(...hist), W = 90, H = 24;
    const pts = hist.map((v, i) => (i / (hist.length - 1) * W).toFixed(1) + ',' + (H - 2 - (hi > lo ? (v - lo) / (hi - lo) : 0.5) * (H - 4)).toFixed(1)).join(' ');
    const col = hist[hist.length - 1] >= hist[0] ? '#8fd16a' : '#ff6b5a';
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><polyline fill="none" stroke="${col}" stroke-width="1.6" points="${pts}"/></svg>`;
  }

  function buildRows() {
    const rows = [];
    const shop = openShop ? openShop.shop : null;
    if (mode === 'shop' && tab === 'buy') {
      for (const g in GOODS) {
        const G = GOODS[g];
        const own = G.market ? !!shop.sellMkt : G.origin === shop.id;
        if (!own) continue;
        const p = sellPrice(shop, g);
        const have = S.inv[g] ? S.inv[g].q : 0;
        rows.push({ g, act: p == null ? null : 'buy', p, have,
          extra: p == null ? '<span class="tag">hết mùa · out of season</span>' : '' });
      }
    } else if ((mode === 'shop' && tab === 'sell') || (mode === 'bag' && tab === 'inv')) {
      for (const g in S.inv) {
        const l = S.inv[g];
        const p = shop ? buyPrice(shop, g, l.cond) : null;
        const room = shop ? buyRoom(shop.id, g) : 0;
        const act = mode === 'bag' ? 'drop' : (p == null || room <= 0 ? null : 'sell');
        rows.push({ g, act, p, have: l.q, l, room,
          extra: shop && p != null && room <= 0 ? '<span class="tag">hôm nay mua đủ rồi · full for today</span>' : '' });
      }
    } else if (tab === 'shops') {
      for (const s of shopsLive) rows.push({ shopRow: s });
    } else if (tab === 'pawn') {
      for (const g in S.inv) { const l = S.inv[g]; rows.push({ g, act: 'pawn', p: loanUnit(g, l.cond), have: l.q, l }); }
    } else if (tab === 'tickets') {
      S.tickets.forEach((t, k) => rows.push({ g: t.g, act: 'redeem', k, t }));
    } else if (tab === 'forfeit') {
      S.pawnStock.forEach((l, k) => rows.push({ g: l.g, act: 'buyf', k, f: l }));
    }
    return rows;
  }

  // VIEC lỗi 15: tóm tắt vàng trong túi — mấy chỉ, vốn bao nhiêu, nay đáng giá
  function goldLine() {
    let q = 0, cost = 0, val = 0;
    for (const g of ['vang_sjc', 'vang_nhan']) {
      const l = S.inv[g]; if (!l) continue;
      q += l.q; cost += l.paid * l.q;
      val += sellPrice(SHOP.hangbac, g) * l.q;
    }
    if (!q) return '';
    const d = cost > 0 ? val / cost - 1 : 0;
    return `<div class="fest">🥇 Vàng đang giữ: <b>${q} chỉ</b> · vốn ${fmt(cost)} · giá hôm nay ${fmt(val)} · ` +
      `<span class="${d >= 0 ? 'up' : 'dn'}">${d >= 0 ? 'lãi' : 'lỗ'} ${fmt(Math.abs(val - cost))} (${(d * 100).toFixed(1)}%)</span></div>`;
  }

  function headHTML() {
    const ps = pstate();
    const w = weight(), cap = capKg(), vk = vehKind();
    const mo = month(), fest = festival(mo);
    const hh = Math.floor(clockH());
    let title, sub;
    if (mode === 'shop') {
      title = esc(openShop.shop.vi.toUpperCase());
      sub = (firstTipOn ? 'Lần đầu mua hàng: bấm vào món để mua, Esc để đóng · ' : '') +
        esc(openShop.shop.en) + ' · ' + esc(openShop.shop.tag[0]);
    } else { title = 'TÚI HÀNG · BAG'; sub = 'Mua rẻ, bán đắt giữa các phố nghề · Buy low on one guild street, sell high on another'; }
    const pct = clamp(w / cap, 0, 1) * 100;
    return `<div class="tt">${title}<button class="x" data-act="close">✕ Esc</button></div><div class="sub">${sub}</div>
<div class="st"><span>Tiền · Money: <b>${fmt(ps ? ps.money : 0)}</b></span>
<span>Hàng · Load: <b>${fmtKg(w)} / ${cap} kg</b> <span class="cap"><i style="width:${pct.toFixed(0)}%;${w > cap ? 'background:#ff6b5a' : ''}"></i></span> (${VEH_VI[vk]} · ${VEH_EN[vk]})</span>
<span>Ngày ${S.day + 1} · tháng ${mo} âm lịch · ${hh}:00</span></div>
${fest ? `<div class="fest">🏮 ${esc(fest[0])} · ${esc(fest[1])}</div>` : ''}${mode === 'bag' ? goldLine() : ''}`;
  }

  function listHTML(rows) {
    const shop = openShop ? openShop.shop : null;
    if (tab === 'prices') return pricesHTML();
    if (!rows.length) {
      if (tab === 'buy' || tab === 'forfeit') return '<div class="empty">Không có hàng · Nothing for sale</div>';
      if (tab === 'tickets') return '<div class="empty">Chưa cầm món nào · No pawn tickets</div>';
      return '<div class="empty">Túi trống — mua hàng ở các phố nghề (B) · Bag is empty — buy goods at a guild-street shop (B)</div>';
    }
    let h = '';
    rows.forEach((r, i) => {
      const cls = 'row' + (i === sel ? ' sel' : '') + (r.act ? '' : ' off');
      const num = i < 9 ? i + 1 : '';
      if (r.shopRow) {
        const s = r.shopRow, d = distTo(s);
        const ps = pstate();
        const ang = ps ? Math.atan2(s.cx - ps.x, -(s.cz - ps.z)) * 180 / Math.PI : 0;
        const dir = ['B', 'ĐB', 'Đ', 'ĐN', 'N', 'TN', 'T', 'TB'][Math.round(((ang + 360) % 360) / 45) % 8];
        h += `<div class="${cls}" data-i="${i}"><span class="n">${num}</span><div class="nm"><div class="vi" style="color:${s.shop.col}">${esc(s.shop.vi)}</div><div class="en">${esc(s.shop.tag[0])} · ${esc(s.shop.tag[1])}</div></div><div class="pr">${d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'}<small>hướng ${dir}</small></div></div>`;
        return;
      }
      const G = GOODS[r.g];
      let right = '', btns = '';
      if (r.act === 'pawn') {
        right = `${fmt(r.p)}<small>tiền vay/món · có ${r.have}</small>`;
        btns = `<button data-act="pawn" data-i="${i}" data-n="1">Cầm 1</button><button class="b2" data-act="pawn" data-i="${i}" data-n="all">Hết</button>`;
      } else if (r.act === 'redeem') {
        const t = r.t, left = t.due - S.day;
        right = `${fmt(redeemCost(t))}<small>#${t.id} · ×${t.q} · ${left > 0 ? 'còn ' + left + ' ngày' : 'hạn hôm nay'}</small>`;
        btns = `<button data-act="redeem" data-i="${i}" data-n="1">Chuộc</button>`;
      } else if (r.act === 'buyf') {
        const f = r.f;
        right = `${fmt(f.price)}<small>còn ${f.q} · ${fmtKg(GOODS[f.g].kg)}${f.cond < 0.999 ? ' · ' + Math.round(f.cond * 100) + '%' : ''}</small>`;
        btns = `<button data-act="buyf" data-i="${i}" data-n="1">Mua 1</button>`;
      } else if (r.act === 'buy' || (tab === 'buy')) {
        right = r.p != null ? `${fmt(r.p)}<small>${fmtKg(G.kg)}/món · có ${r.have}</small>` : '—';
        btns = `<button data-act="buy" data-i="${i}" data-n="1" ${r.act ? '' : 'disabled'}>Mua 1</button><button class="b2" data-act="buy" data-i="${i}" data-n="5" ${r.act ? '' : 'disabled'}>×5</button>`;
      } else if (mode === 'shop') {
        const l = r.l;
        let pl = '';
        if (r.p != null && l.paid > 0) {
          const d = r.p / l.paid - 1;
          pl = `<span class="${d >= 0 ? 'up' : 'dn'}">${d >= 0 ? '+' : ''}${(d * 100).toFixed(0)}%</span>`;
        }
        const qm = (shop && r.p != null) ? `<small>vốn ${fmt(l.paid)} · có ${l.q} · phố còn mua ${r.room}</small>` : `<small>vốn ${fmt(l.paid)} · có ${l.q}</small>`;
        right = r.p != null ? `${fmt(r.p)} ${pl}${qm}` : `<span style="color:#888">Không mua</span><small>${G.market ? 'mang ra Hàng Bạc · ' : ''}có ${l.q}</small>`;
        btns = `<button data-act="sell" data-i="${i}" data-n="1" ${r.act ? '' : 'disabled'}>Bán 1</button><button class="b2" data-act="sell" data-i="${i}" data-n="all" ${r.act ? '' : 'disabled'}>Hết</button>`;
      } else {
        const l = r.l;
        // VIEC lỗi 15: in túi phải thấy giá hôm nay + lãi lỗ, không chỉ giá vốn
        const mkt = G.market ? sellPrice(SHOP.hangbac, r.g) : null;
        const pl = (mkt != null && l.paid > 0) ? mkt / l.paid - 1 : null;
        right = `×${l.q}<small>${fmtKg(G.kg * l.q)} · vốn ${fmt(l.paid)}` +
          (mkt != null ? ` · nay ${fmt(mkt)}` : '') +
          (pl != null ? ` · <span class="${pl >= 0 ? 'up' : 'dn'}">${pl >= 0 ? 'lãi' : 'lỗ'} ${(Math.abs(pl) * 100).toFixed(0)}%</span>` : '') +
          '</small>';
        btns = `<button class="b2" data-act="drop" data-i="${i}" data-n="1">Vứt 1</button>`;
      }
      h += `<div class="${cls}" data-i="${i}"><span class="n">${num}</span><div class="nm"><div class="vi">${esc(G.vi)}${r.extra || ''}${r.l ? condTag(r.g, r.l) : ''}</div><div class="en">${esc(G.en)}</div></div><div class="pr">${right}</div>${btns}</div>`;
    });
    return h;
  }

  function pricesHTML() {
    const hb = SHOP.hangbac;
    let h = '<div class="row" style="font-size:11px;opacity:.7"><div class="nm">Thị trường (giá 1 món) · Market</div><div class="pr" style="color:#aaa">Hàng Bạc bán / mua</div><div style="width:90px;text-align:center">48 giờ</div></div>';
    for (const g of ['vang_sjc', 'vang_nhan', 'bac', 'kimcuong']) {
      const G = GOODS[g], m = S.mk[G.market];
      const ch = m.p / m.open - 1;
      const tr = m.trend > 0.002 ? '▲' : m.trend < -0.002 ? '▼' : '▬';
      h += `<div class="row"><div class="nm"><div class="vi">${esc(G.vi)}</div><div class="en">${esc(G.en)} · <span class="${ch >= 0 ? 'up' : 'dn'}">${ch >= 0 ? '+' : ''}${(ch * 100).toFixed(2)}% hôm nay</span> · xu hướng ${tr}</div></div>
<div class="pr">${fmt(sellPrice(hb, g))}<small>thu ${fmt(buyPrice(hb, g))}</small></div>${spark(m.hist)}</div>`;
    }
    // tips: where your goods (or this shop's goods) fetch the most today
    const goods = Object.keys(S.inv).filter((g) => !GOODS[g].market);
    if (openShop) for (const g in GOODS) if (GOODS[g].origin === openShop.shop.id && !GOODS[g].market && !goods.includes(g)) goods.push(g);
    for (const g in GOODS) if (GOODS[g].low && !goods.includes(g)) goods.push(g);   // starter goods always listed
    if (goods.length) {
      h += '<div class="row" style="font-size:11px;opacity:.7;margin-top:6px"><div class="nm">Nơi trả giá cao nhất hôm nay · Best buyer today</div></div>';
      for (const g of goods.slice(0, 8)) {
        let best = null, bp = 0;
        for (const s of SHOPS) { const p = buyPrice(s, g); if (p != null && p > bp) { bp = p; best = s; } }
        if (best) h += `<div class="row"><div class="nm"><div class="vi">${esc(GOODS[g].vi)}</div><div class="en">${esc(GOODS[g].en)}</div></div><div class="pr">${fmt(bp)}<small style="color:${best.col}">${esc(best.vi)}</small></div></div>`;
      }
    }
    // starter goods: every guild street has one that a 0đ wallet can start with
    const lows = Object.keys(GOODS).filter((g) => GOODS[g].low);
    if (lows.length) {
      h += '<div class="row" style="font-size:11px;opacity:.7;margin-top:6px"><div class="nm">Ít tiền thì buôn mấy món này trước, lãi 10–25% · Starter goods, one per street</div></div>';
      for (const g of lows) {
        const os = SHOP[GOODS[g].origin];
        const p0 = sellPrice(os, g);
        let best = null, bp = 0;
        for (const s of SHOPS) { const p = buyPrice(s, g); if (p != null && p > bp) { bp = p; best = s; } }
        const tail = best && bp > (p0 || 0)
          ? `<small>mua lại ${fmt(bp)} tại ${esc(best.vi)}</small>`
          : '<small>bán lại ngay ở phố này</small>';
        h += `<div class="row"><div class="nm"><div class="vi">${esc(GOODS[g].vi)}</div><div class="en">${esc(GOODS[g].en)} · mua ở ${esc(os.vi)}</div></div><div class="pr">${p0 != null ? fmt(p0) : '—'}${tail}</div></div>`;
      }
    }
    h += `<div class="row" style="font-size:11px;opacity:.75;display:block">Mỗi phố mỗi ngày chỉ thu mua tối đa ${BUY_Q} món.<br>Each street buys at most ${BUY_Q} units a day. Mẹo: gốm dễ vỡ khi đâm xe · lụa mất giá khi dính mưa (ô tô che được) · mang vàng ban đêm dễ bị cướp · bán >2 viên kim cương liền bị công an hỏi.<br>Tips: pottery breaks in crashes · silk loses value in rain (cars keep it dry) · gold at night attracts thieves · selling >2 diamonds at once draws police.</div>`;
    return h;
  }

  function render(force) {
    if (!mode) return;
    rowsCache = buildRows();
    if (sel >= rowsCache.length) sel = Math.max(0, rowsCache.length - 1);
    const tabsH = tabsFor().map(([id, lab]) => `<button data-tab="${id}" class="${id === tab ? 'on' : ''}">${lab}</button>`).join('');
    const ft = mode === 'shop' && openShop.shop.pawn
      ? '←/→ tab · ↑/↓ chọn · Enter cầm / chuộc / mua · Shift+Enter cầm hết · vay ' + Math.round(PAWN.loan * 100) + '% giá trị, chuộc +' + Math.round(PAWN.interest * 100) + '% trong ' + PAWN.days + ' ngày · Esc/B đóng'
      : mode === 'shop'
      ? '←/→ tab · ↑/↓ chọn · Enter mua/bán 1 · Shift+Enter ×5 / hết · 1–9 chọn nhanh · Esc/B đóng · U túi hàng'
      : '←/→ tab · ↑/↓ chọn · Delete vứt 1 · Esc/U đóng · B mở cửa hàng gần đó';
    const html = headHTML() + '\u0001' + tabsH + '\u0001' + listHTML(rowsCache) + '\u0001' + ft;
    if (!force && html === lastHTML) return;
    lastHTML = html;
    const parts = html.split('\u0001');
    elHd.innerHTML = parts[0]; elTabs.innerHTML = parts[1]; elLs.innerHTML = parts[2]; elFt.textContent = parts[3];
  }

  function act(i, many) {
    const r = rowsCache[i];
    if (!r || !r.act) return;
    if (r.act === 'buy') doBuy(r.g, many ? 5 : 1);
    else if (r.act === 'sell') doSell(r.g, many ? r.have : 1);
    else if (r.act === 'drop') discard(r.g, 1);
    else if (r.act === 'pawn') doPawn(r.g, many ? r.have : 1);
    else if (r.act === 'redeem') doRedeem(r.k);
    else if (r.act === 'buyf') doBuyForfeit(r.k);
  }
  function setTab(d) {
    const list = tabsFor();
    let k = list.findIndex((t) => t[0] === tab);
    k = (k + d + list.length) % list.length;
    tab = list[k][0]; sel = 0; render(true);
  }

  panel.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act],[data-tab],.row');
    if (!t) return;
    e.stopPropagation();
    if (t.dataset.tab) { tab = t.dataset.tab; sel = 0; render(true); return; }
    const a = t.dataset.act;
    if (a === 'close') { close(); return; }
    const i = +t.dataset.i;
    if (a) { sel = i; act(i, t.dataset.n !== '1'); return; }
    if (Number.isFinite(i)) { sel = i; render(true); }
  });
  // never let clicks/wheel on the panel reach the canvas (pointer lock / zoom)
  for (const ev of ['pointerdown', 'wheel', 'contextmenu']) panel.addEventListener(ev, (e) => e.stopPropagation());

  function otherOverlay() {
    return !!((ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) || (ctx.mmenu && ctx.mmenu.isOpen));
  }
  function canAct() {
    const ps = pstate();
    return ctx.state.started && !ctx.state.paused && ps && !ps.dead && !otherOverlay();
  }

  function key(e) {
    const tgt = e.target;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable)) return false;
    if (mode) {
      if (/^F\d+$/.test(e.code) || e.code === 'KeyN') return false;   // perf overlay / mute still work
      const c = e.code;
      if (c === 'Escape') { close(); return true; }
      if (c === 'KeyB') {
        if (mode === 'shop') close();
        else { const n = nearShop(); if (n) open('shop', n); else close(); }
        return true;
      }
      if (c === 'KeyU') { if (mode === 'bag') close(); else open('bag'); return true; }
      if (e.repeat && (c === 'Enter' || c === 'NumpadEnter' || /^Digit/.test(c))) return true;
      if (e.auto) return true;
      if (c === 'ArrowLeft' || (c === 'Tab' && e.shiftKey)) setTab(-1);
      else if (c === 'ArrowRight' || c === 'Tab') setTab(1);
      else if (c === 'ArrowUp') { sel = Math.max(0, sel - 1); render(true); scrollSel(); }
      else if (c === 'ArrowDown') { sel = Math.min(Math.max(0, rowsCache.length - 1), sel + 1); render(true); scrollSel(); }
      else if (mode === 'bag') {
        // dropping goods is destructive: only Delete/Backspace (or the mouse button), never Enter spam
        if ((c === 'Delete' || c === 'Backspace') && !e.repeat) act(sel, false);
      }
      else if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') act(sel, e.shiftKey);
      // BUG_035001-6: digits only select a row — Enter (as labelled) buys/sells
      else if (/^(Digit|Numpad)[1-9]$/.test(c)) { const i = +c.slice(-1) - 1; if (i < rowsCache.length) { sel = i; render(true); scrollSel(); } }
      return true;   // panel swallows the rest (no driving / other overlays behind it)
    }
    if (e.repeat) return false;
    if (e.code === 'KeyB') {
      if (!canAct()) return false;
      const n = nearShop();
      if (!n) return false;          // not near one of our shops: leave B alone
      open('shop', n);
      return true;
    }
    if (e.code === 'KeyU') {
      if (!canAct()) return false;
      open('bag');
      return true;
    }
    return false;
  }
  function scrollSel() {
    const r = elLs.querySelector('.row.sel');
    if (r && r.scrollIntoView) r.scrollIntoView({ block: 'nearest' });
  }

  // ------------------------------------------------------------ hooks
  let wasDead = false;
  // LOI #6: the one-shot trading onboarding toast must not fire mid story-mission
  // (it competes with the objective panel and the story banner). Same rule as the
  // gold-at-night warning below: the hint is DEFERRED while a story is active and
  // S.hinted is only consumed when the toast actually goes out.
  let hintT = -1;   // <0 idle; >0 seconds left; 0 = ready, waiting for the story to end
  function update(h) {
    if (!ctx.state.started) return;
    const ps = pstate();
    clockTick();
    personalities(h);
    updateRob(h);
    if (ps && ps.dead && !wasDead) {
      // a crash bad enough to kill you shatters all the pottery
      if (S.inv.gom) { const n = S.inv.gom.q; removeInv('gom', n); toast('Vỡ hết ' + n + ' bình gốm', 'All ' + n + ' vases shattered', '#ff7a45'); dirty = true; }
      if (mode) close();
      endRob('none');
    }
    wasDead = !!(ps && ps.dead);
    // rời quầy mà bảng còn mở (trôi xe, bị đưa đi chỗ khác) thì đóng: không thì bán được
    // vàng theo giá Hàng Bạc ở tận kho gốm
    if (mode === 'shop' && openShop && distTo(openShop) > NEAR_R + 3) {
      const nm = openShop.shop; close();
      toast('Đi xa ' + nm.vi + ' rồi, quầy đóng lại', 'Too far from ' + nm.en.split(' —')[0] + ' — shop closed', '#ff9d5c');
    }
    // gold-at-night warning once per evening (item 3: deferred during a story
    // mission — warnDay is not consumed, so the warning still comes after it)
    if (goldQty() > 0 && (ctx.night || 0) > 0.45 && S.warnDay !== S.day && !storyOn()) {
      S.warnDay = S.day; dirty = true;
      toast('Trời tối — mang vàng đi đêm dễ bị cướp, đi ô tô an toàn hơn',
        'Night falls — carrying gold invites thieves; a car is safer', '#ffd24a');
    }
    if (hintT > 0) hintT = Math.max(0, hintT - h);   // clamp: the tick that empties the countdown must land ON 0, not past it into negative (a negative hintT would fall through both branches and the hint would never go out)
    else if (hintT >= 0 && !storyOn()) {
      hintT = -1; S.hinted = true; dirty = true;
      toast('Buôn bán phố nghề: tìm biển ₫ trên bản đồ, bấm B để mua bán, bấm U xem túi hàng',
        'Trading: find ₫ shops on the map, B to trade, U for your bag', '#ffd24a');
    }
    saveT += h;
    if (dirty && saveT > 5) save();
  }

  // label provider for the life.js label budget (at most 2 labels on screen).
  // Called every frame by life.js; handles tier + hysteresis + texture swap.
  let labBus = false;
  function tradeLabels() {
    const cam = ctx.camera.position;
    const out = [];
    for (const s of shopsLive) {
      const d = Math.hypot(s.cx - cam.x, s.cz - cam.z);
      if (!s.labOn) { if (d <= LAB_IN) s.labOn = true; } else if (d > LAB_OUT) s.labOn = false;
      if (!s.labKey) { if (d <= NEAR_R) s.labKey = true; } else if (d > NEAR_R + 2) s.labKey = false;
      const want = s.labOn;
      const key = want && s.labKey;
      if (key !== s.labHasKey) {                 // swap texture only on tier change
        s.labHasKey = key;
        s.label.material.map = key ? s.texKey : s.texName;
        s.label.material.needsUpdate = true;
        s.label.scale.set(key ? 6.4 : 5.2, key ? 1.6 : 1.05, 1);
      }
      s.label.material.opacity = !want || key ? 1 : Math.min(1, Math.max(0, (LAB_OUT - d) / LAB_FADE));
      out.push({ spr: s.label, x: s.x, y: 6.0, z: s.z, want });
    }
    return out;
  }

  function frame(dt) {
    const nk = ctx.night || 0;
    lanMat.emissiveIntensity = 0.35 + 2.2 * nk;
    const cam = ctx.camera.position;
    // hand the labels to life.js once; fall back to the old distance rule
    // only when the life addon is not running
    if (!labBus) {
      const life = (ctx.addons || []).find((a) => a && a.id === 'life' && a.registerLabels);
      if (life) { life.registerLabels(tradeLabels); labBus = true; }
    }
    if (!labBus) {
      for (const s of shopsLive) {
        const d2 = (s.x - cam.x) ** 2 + (s.z - cam.z) ** 2;
        s.label.visible = d2 < 300 * 300;
      }
    }
    if (rob) {
      const gy = ctx.city && ctx.city.groundY ? ctx.city.groundY(rob.x, rob.z) : 0;
      thug.position.set(rob.x, gy, rob.z);
      thug.rotation.y = rob.h || 0;
      if (thugMan) thugMan.set(rob.x - Math.sin(thug.rotation.y) * 0.15, gy + 0.02, rob.z - Math.cos(thug.rotation.y) * 0.15, thug.rotation.y, rob.sp);
    } else if (thugMan) thugMan.hide();
    // panel lifecycle: close when walking away, dying, pausing or another overlay opens
    if (mode) {
      const ps = pstate();
      if (!ps || ps.dead || ctx.state.paused || otherOverlay() ||
          (mode === 'shop' && openShop && distTo(openShop) > AWAY_R)) close();
      else { refreshT += dt; if (refreshT > 0.5) { refreshT = 0; render(false); } }
    }
    // no proximity hint here: nearby.js #nb-hint already shows "[B] mua bán"
  }

  function start() {
    lastDayT = ctx.state.dayT || 0;
    if (S.pawnDay !== S.day) pawnDayTick();
    if (!S.hinted && hintT < 0) hintT = 4.5;
  }

  // ------------------------------------------------------------ API (tests / other addons)
  return {
    id: 'trade',
    helpTitle: ['Buôn bán', 'Trading'],
    help: [
      { key: 'B', vi: 'Mở cửa hàng (khi đứng gần tiệm ₫ ở phố nghề)', en: 'Open the shop (near a ₫ guild-street shop)' },
      { key: 'U', vi: 'Túi đồ: hàng mang theo, bảng giá, danh sách cửa hàng', en: 'Bag: inventory, price board, shop directory' },
      { key: '← → / Tab', vi: 'Đổi tab trong bảng', en: 'Switch panel tab' },
      { key: '↑ ↓', vi: 'Chọn dòng', en: 'Select row' },
      { key: 'Enter', vi: 'Mua / bán 1 món', en: 'Buy / sell 1 unit' },
      { key: 'Shift+Enter', vi: 'Mua 5 / bán hết', en: 'Buy 5 / sell all' },
      { key: '1 – 9', vi: 'Chọn dòng số đó (Enter để mua/bán)', en: 'Select that row (Enter to buy/sell)' },
      { key: 'Esc / B / U', vi: 'Đóng bảng', en: 'Close the panel' },
    ],
    key, start, update, frame,
    get isOpen() { return !!mode; },
    get mode() { return mode; },
    get tab() { return tab; },
    get state() { return S; },
    get robbery() { return rob ? { x: rob.x, z: rob.z, t: rob.t } : null; },
    shops: shopsLive.map((s) => ({ id: s.shop.id, vi: s.shop.vi, x: s.cx, z: s.cz, px: s.x, pz: s.z })),
    get labelStates() { return shopsLive.map((s) => ({ id: s.shop.id, vis: s.label.visible, key: s.labHasKey, on: s.labOn })); },
    nearShop: () => { const n = nearShop(); return n ? n.shop.id : null; },
    month, weight, capKg, vehKind,
    price(shopId, g) { const s = SHOP[shopId]; return s ? { sell: sellPrice(s, g), buy: buyPrice(s, g, S.inv[g] ? S.inv[g].cond : 1), room: buyRoom(s.id, g) } : null; },
    buy: (g, n) => doBuy(g, n || 1),
    sell: (g, n) => doSell(g, n || 1),
    open: (m) => { if (m === 'bag') open('bag'); else { const n = nearShop(); if (n) open('shop', n); } return !!mode; },
    close,
    advanceHours(n) { for (let i = 0; i < n; i++) hourTick(); },
    setDay(d) { S.day = d; rollDay(); dirty = true; render(true); },
    get tickets() { return S.tickets; },
    get pawnStock() { return S.pawnStock; },
    pawn: (g, n) => doPawn(g, n || 1),
    redeem: (i) => doRedeem(i),
    buyForfeit: (i) => doBuyForfeit(i),
    forceRobbery: () => startRob(),
    crash,
    save,
  };
}
