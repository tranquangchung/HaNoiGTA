// gig.js — "Grap" phone app: earn money as a xe ôm driver / shipper.
//   Phone (I) → Grap: section "Gọi xe" (open the built-in ride screen) +
//   section "Chạy kiếm tiền" with two toggles (Nhận đơn giao hàng / Nhận khách).
//   With a toggle on and a two-wheeler under you, an order pops in a small
//   corner box after 5-20 s: type, pickup (m), drop (m), money.
//   Y = accept, N = reject (12 s timeout = the order drifts away).
//   Pickup/drop are real map places snapped to the road graph, 250-1800 m of
//   road apart, never repeated within the last 5 orders. No light pillars or
//   gold rings — a person stands and waves at the destination instead.
//   Money: xe ôm 24.000 + 120×d, hàng 20.000 + 104×d (d = road metres), ×0.9-1.2
//   random, surge rush ×1.3 / rain ×1.2 / night ×1.2 capped ×1.6, late −30 %,
//   spill/passenger-fall half pay, tips on 25 % of on-time smooth orders.
//   Rating: average of the last 20 orders; above 4.7 orders come faster.
// API: ctx.gig = { state, stats(), fare, accept, reject, cancel, setWant, key, update, debug }.
import { PLACES } from './life_data.js';
// VIEC code72: shared guide colours + one-route/one-needle arbitration
import { GUIDE_COL, setGuide, clearGuide, isGuide } from './guide.js';
// VIEC code63: order-kind data + per-kind rules live in gig_types.js
import {
  NORMAL_SHARE, SP_BY_ID, VO_INTACT, VO_GOODS, CHAIN_N, CHAIN_BONUS, GOODS_MENU,
  goodsAt, paxAt, isLiquid, hoAdvance, pickSpecial, specialPay, LINES, TO_REASONS, inHours,
} from './gig_types.js';

const SAVE_KEY = 'hanoi36_gig';
const OFFER_T = 12;              // s before an unaccepted order drifts away
const COOL_CANCEL = 20;          // s cooldown after cancelling a live order
const LANE_OK = 8;               // arrival radius for pickup/drop
const SPEED_OK = 5;              // ... and below this m/s

const GOODS = [
  ['🍜', 'phở'], ['🍜', 'bún chả'], ['🧋', 'trà sữa'], ['🥖', 'bánh mì'],
  ['🍲', 'lẩu'], ['💐', 'hoa'], ['🎂', 'bánh sinh nhật'], ['📄', 'tài liệu'],
  ['👕', 'áo quần'], ['🍺', 'thùng bia'], ['🍊', 'chậu quất'], ['🐓', 'con gà sống'],
  // VIEC code63: hour-gated menu additions (gig_types GOODS_MENU) + vo breakables
  ['🍚', 'xôi'], ['🍱', 'cơm hộp'], ['🍧', 'chè'], ['🥣', 'cháo đêm'],
  ['🥚', 'trứng'], ['🏺', 'đồ sứ'], ['🛒', 'mua hộ'],
];
const GOOD_IC = {}; for (const [i, n] of GOODS) GOOD_IC[n] = i;
// names that a GOODS_MENU window owns are only offered inside that window
// (VIEC: bỏ lẩu lúc 7 giờ sáng); the rest stay always available
const MENU_NAMES = new Set(); for (const w of GOODS_MENU) for (const n of w[2]) MENU_NAMES.add(n);
const ALWAYS_GOODS = GOODS.map(([, n]) => n).filter((n) => !MENU_NAMES.has(n) && n !== 'mua hộ');
// verbatim lines (VIEC F) — shown as a small bubble, never pauses the game, ≤4 s
const L_BOARD = [
  ['Đi thôi anh! Muộn rồi mà em vẫn phải đi chậm cho an toàn nhé.', 'Let us go! Late, but I must ride slow to stay safe.'],
  ['Anh cứ chạy, em nhắm mắt.', 'Just drive, I will close my eyes.'],
  ['Bác tài ơi, có mũ cho tôi không? Cái này đội vào hỏng tóc mất.', 'Driver, got a helmet? This would ruin my hair.'],
  ['Cho cháu ra đầu phố, mẹ cháu đang cầm chổi đợi.', 'To the corner please, my mum waits with a broom.'],
];
const L_ARR_OK = [
  ['Đi êm thế, ngủ được một giấc luôn!', 'So smooth, I nearly slept the whole way!'],
  ['Cảm ơn nhé, năm sao!', 'Thanks! Five stars!'],
];
const L_ROUGH = [
  ['Xuống xe mà chân tôi vẫn còn run đây này.', 'My legs are still shaking since I got off.'],
  ['Lần sau tôi đi bộ cho khoẻ.', 'Next time I walk — healthier that way.'],
];
const L_RECV = [
  ['Cầm cẩn thận hộ nhé, đồ dễ đổ lắm.', 'Hold it carefully, it spills easily.'],
  ['Khách giục năm lần rồi, em chạy giúp chị!', 'The customer nagged five times — run this for me!'],
  ['Con gà này hay mổ, anh để xa cái ví ra.', 'This chicken pecks — keep it away from your wallet.'],
];
const L_DELIV = [
  ['May quá, còn nóng!', 'Lucky — still hot!'],
  ['Em đợi từ lúc còn đói, giờ hết đói luôn rồi.', 'I waited hungry; now not hungry at all.'],
  ['Đủ cả! Hiếm lắm đấy.', 'Everything here! That is rare.'],
];
const L_LATE = ['Phở hay là bún thế này? Nở hết cả rồi.', 'Is this phở or bún? All swollen already.'];
const L_SPILL = ['Nước dùng đâu hết rồi em?', 'Where did all the broth go?'];
const fmt = (n) => Math.round(n || 0).toLocaleString('vi-VN') + '₫';
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const dm = (m) => (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m) + ' m');

// shared fare calculator (exported for tests / other addons)
// kind: 'ong' (xe ôm) | 'hang' (giao hàng); d: road metres; o: {hours, raining, rng, late, spilled}
export function fare(kind, d, o) {
  o = o || {};
  const base = kind === 'ong' ? 24000 + 120 * d : 20000 + 104 * d;   // ~40-70k per minute of real driving
  const rng = o.rng || Math.random;
  let m = o.mult != null ? o.mult : 0.9 + rng() * 0.3;   // reuse the roll made at order time
  const why = [];
  const h = o.hours;
  if (h != null && ((h >= 7 && h < 9) || (h >= 17 && h < 19))) { m *= 1.3; why.push('giờ cao điểm'); }
  if (o.raining) { m *= 1.2; why.push('mưa'); }
  if (h != null && (h >= 22 || h < 5)) { m *= 1.2; why.push('khuya'); }
  m = Math.min(m, 1.6);
  let pay = Math.round(base * m / 1000) * 1000;
  if (o.late) pay = Math.round(pay * 0.7 / 1000) * 1000;
  if (o.spilled) pay = Math.round(pay / 2 / 1000) * 1000;
  return { pay: Math.max(0, pay), mult: m, why };
}

export function create(ctx) {
  const gs = ctx.state;
  const S = {
    phase: 'off',                 // off | idle | offer | toPickup | toDrop
    wang: false, wkh: false,      // toggles: giao hàng / khách
    order: null, offerT: 0, nextT: 8, cool: 0,
    roughT: 0,
    chain: 0, lastSp: null,   // VIEC code63: 5-clean-order streak + no-repeat special
    lastImpT: -1, brakeT: 0, swayT: 0,   // impact/brake/lạng-lách counters (specialLive)
  };
  const stats = { done: 0, money: 0, tips: 0, cancels: 0, ratings: [] };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (raw) {
      stats.done = raw.done | 0; stats.money = raw.money | 0; stats.tips = raw.tips | 0;
      stats.cancels = raw.cancels | 0;
      if (Array.isArray(raw.ratings)) stats.ratings = raw.ratings.slice(-20);
      S.wang = !!raw.wang; S.wkh = !!raw.wkh;
    }
  } catch { /* fresh */ }
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ ...stats, wang: S.wang, wkh: S.wkh })); } catch { /* private */ } };
  let lostT = 0;                    // s left in which a late Y is answered by Grap
  const dbg = { lastMsg: '', offers: 0, expired: 0, rejected: 0 };
  const recent = [];              // last 5 spot ids, no repeat within

  const ps = () => (ctx.player ? ctx.player.state : null);
  const toast = (vi, en, c) => { dbg.lastMsg = vi; if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, c || '#00d26a'); };
  const hours = () => (6 + gs.dayT * 24) % 24;
  const raining = () => !!(ctx.weather && ctx.weather.isRaining && ctx.weather.isRaining());
  const rating = () => (stats.ratings.length ? stats.ratings.reduce((a, b) => a + b, 0) / stats.ratings.length : 0);
  const vOf = () => { const p = ps(); return p && p.vehicle ? p.vehicle : null; };
  const twoWheeler = () => { const v = vOf(); return !!(v && (v.type === 'scooter' || v.type === 'motor')); };
  const wanted = () => !!(ctx.police && (ctx.police.stars || 0) > 0);
  function storyBusy() {
    try { return !!(ctx.story && ctx.story.busy && ctx.story.busy()); } catch { return false; }
  }
  function missionOn() {
    try { return !!(ctx.missions && ctx.missions.active); } catch { return false; }
  }
  const storyActive = () => {
    try { return !!(ctx.story && ctx.story.isActive && ctx.story.isActive()); } catch { return false; }
  };
  // may a NEW order pop right now? (not in mission/dialogue/wanted, on a two-wheeler)
  function canOffer() {
    const p = ps();
    if (!gs.started || gs.paused || !p || p.dead) return false;
    if (wanted() || missionOn() || storyBusy()) return false;
    if (!twoWheeler()) return false;
    return true;
  }

  // ---- road graph (same helpers as grab.js, built once) ----
  let G = null;
  function graph() {
    if (G) return G;
    const R = ctx.city && ctx.city.roads;
    if (!R || !R.nodes || !R.edges || !R.nodes.length) return null;
    const adj = R.nodes.map(() => []);
    for (const e of R.edges) {
      const a = R.nodes[e.a], b = R.nodes[e.b];
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      adj[e.a].push(e.b, L); adj[e.b].push(e.a, L);
    }
    G = { R, nodes: R.nodes, adj };
    return G;
  }
  function snap(x, z) {
    const g = graph(); if (!g) return null;
    const n = g.R.nearest(x, z);
    if (!n) return null;
    if (!n.edge) return { x: n.node.x, z: n.node.z, ends: [[g.nodes.indexOf(n.node), 0]] };
    const a = g.nodes[n.edge.a], b = g.nodes[n.edge.b];
    const px = a.x + (b.x - a.x) * n.t, pz = a.z + (b.z - a.z) * n.t;
    return { x: px, z: pz, edge: n.edge, ends: [[n.edge.a, Math.hypot(px - a.x, pz - a.z)], [n.edge.b, Math.hypot(px - b.x, pz - b.z)]] };
  }
  function dijkstra(srcs) {
    const g = graph(), n = g.nodes.length;
    const dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    for (const [i, d] of srcs) if (d < dist[i]) dist[i] = d;
    for (;;) {
      let u = -1, best = Infinity;
      for (let i = 0; i < n; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
      if (u < 0) break;
      done[u] = 1;
      const A = g.adj[u];
      for (let k = 0; k < A.length; k += 2) {
        const v = A[k], nd = best + A[k + 1];
        if (nd < dist[v]) { dist[v] = nd; prev[v] = u; }
      }
    }
    return { dist, prev };
  }
  function chain(prev, i) { const out = []; for (; i >= 0; i = prev[i]) out.push(i); return out; }
  function dedupe(pts) {
    const out = [];
    for (const p of pts) { const q = out[out.length - 1]; if (!q || Math.hypot(p.x - q.x, p.z - q.z) > 0.5) out.push(p); }
    return out.length > 1 ? out : [pts[0], pts[pts.length - 1]];
  }
  function route(A, B) {
    const g = graph();
    if (!A || !B) return null;
    if (A.edge && A.edge === B.edge) return { pts: [{ x: A.x, z: A.z }, { x: B.x, z: B.z }], len: Math.hypot(B.x - A.x, B.z - A.z) };
    const D = dijkstra(A.ends);
    let bi = -1, bd = Infinity;
    for (const [i, d] of B.ends) if (D.dist[i] + d < bd) { bd = D.dist[i] + d; bi = i; }
    if (bi < 0 || !isFinite(bd)) return null;
    const ids = chain(D.prev, bi).reverse();
    const pts = [{ x: A.x, z: A.z }, ...ids.map((i) => ({ x: g.nodes[i].x, z: g.nodes[i].z })), { x: B.x, z: B.z }];
    return { pts: dedupe(pts), len: bd };
  }

  // ---- spots: real map places (food shops + landmarks), road-adjacent ----
  let SP = null;
  function spots() {
    if (SP) return SP;
    const out = [];
    for (const q of PLACES) if (q.at && isFinite(q.at[0]) && isFinite(q.at[1])) out.push({ id: q.id, vi: q.vi, x: q.at[0], z: q.at[1] });
    const P = (ctx.city && ctx.city.pois) || {};
    const add = (id, vi, x, z) => { if (isFinite(x) && isFinite(z)) out.push({ id, vi, x, z }); };
    add('poq', 'Hồ Hoàn Kiếm', P.oqCenter && P.oqCenter.x, P.oqCenter && P.oqCenter.z);
    add('pbadinh', 'Lăng Bác · Ba Đình', P.baDinh && P.baDinh.x, P.baDinh && P.baDinh.z);
    add('pturtle', 'Rùa Goldmark', P.turtle && P.turtle.x, P.turtle && P.turtle.z);
    add('ptaylake', 'Hồ Tây', P.tayLake && P.tayLake.x, P.tayLake && P.tayLake.z);
    add('pmodern', 'Khu đô thị mới', P.modern && P.modern.x, P.modern && P.modern.z);
    add('pngocson', 'Đền Ngọc Sơn', P.ngocSon && P.ngocSon.x, P.ngocSon && P.ngocSon.z);
    SP = out.filter((s) => snap(s.x, s.z));   // only road-adjacent spots
    return SP;
  }

  // ---- order generation ----
  // avoid: spot ids to skip (pilot test wants 12 DIFFERENT places across runs)
  function makeOrder(forceKind, avoid, forceSp) {
    const p = ps(); if (!p) return null;
    let kind = forceKind || null;
    let spId = forceSp || null;
    let toR = null;                                // ĐƠN TO reason (LOI #23)
    const adv0 = hoAdvance();                      // one roll: the sum checked is the sum asked
    if (!forceKind) {
      const kinds = [];
      if (S.wang) kinds.push('hang');
      if (S.wkh) kinds.push('ong');
      if (!kinds.length) return null;
      kind = pick(kinds);
      // VIEC code63: ~45 % stay normal; the rest are specials (hour-legal,
      // never the same special twice in a row). 'ho' needs wallet >= advance.
      if (!forceSp) {
        const hNow = hours();
        let cand = Math.random() < NORMAL_SHARE ? null : pickSpecial(kind, hNow, S.lastSp);
        if (cand === 'ho') {
          if ((p.money || 0) < adv0) cand = null;   // too poor to front the goods
        }
        // LOI_CHU_GAME_30 #23: ĐƠN TO ~1/12 of ALL offers, never two in a row
        if (kinds.indexOf('hang') >= 0 && S.lastSp !== 'to' && Math.random() < 1 / 12) {
          cand = 'to'; kind = 'hang'; toR = pick(TO_REASONS.filter((t) => inHours(t.win, hNow)));
        }
        spId = cand;
      }
    }
    // ho advance is fixed per order (30.000-80.000, wallet-gated above)
    const advAmt = (spId === 'ho' || forceSp === 'ho') ? adv0 : 0;
    const sp = spots();
    if (sp.length < 4) return null;
    const A0 = snap(p.x, p.z);
    // two passes: prefer spots not seen recently; if the recent-window + avoid
    // leave nothing reachable, relax the recent rule (avoid always stands) so
    // orders never dry up near the rider's home turf
    // pass 3: nobody within 600 m (new district, outskirts) → the nearest pickup
    let far = 600;
    for (let pass = 0; pass < 3; pass++) {
    if (pass === 2) {
      let best = Infinity;
      for (const q of sp) { const r = route(A0, snap(q.x, q.z)); if (r && r.len >= 60 && r.len < best) best = r.len; }
      if (best < Infinity) far = best + 1;
    }
    const useRecent = pass === 0;
    for (let tries = 0; tries < 50; tries++) {
      const a = pick(sp);
      // pickup close enough to reach (60-600 m of road), drop 250-1800 m beyond
      const ra = route(A0, snap(a.x, a.z));
      if (!ra || ra.len < 60 || ra.len > far) continue;
      const b = pick(sp);
      if (b.id === a.id) continue;
      if (useRecent && (recent.includes(a.id) || recent.includes(b.id))) continue;
      if (avoid && avoid.length && (avoid.indexOf(a.id) >= 0 || avoid.indexOf(b.id) >= 0)) continue;
      const rd = route(snap(a.x, a.z), snap(b.x, b.z));
      if (!rd || rd.len < 250 || rd.len > 1800) continue;
      // LOI #23: ĐƠN TO = long route (1200-1800 m); keep trying for a far pair
      if (spId === 'to' && rd.len < 1200) continue;
      // doi: a second drop 250-1800 m past the first ("Hai nhà")
      let b2 = null, rd2 = null;
      if (spId === 'doi') {
        for (let t2 = 0; t2 < 30; t2++) {
          const c = pick(sp);
          if (c.id === a.id || c.id === b.id) continue;
          if (useRecent && recent.includes(c.id)) continue;
          const r2 = route(snap(b.x, b.z), snap(c.x, c.z));
          if (!r2 || r2.len < 250 || r2.len > 1800) continue;
          b2 = c; rd2 = r2; break;
        }
        if (!b2) continue;
      }
      // goods: hour-gated menu for normal hang; vo carries breakables only;
      // ho carries "mua hộ"; doi carries whatever the menu offers (food-ish)
      let gName = '';
      if (kind === 'hang') {
        if (spId === 'vo') gName = pick(VO_GOODS);
        else if (spId === 'ho') gName = 'mua hộ';
        else if (spId === 'to' && toR) gName = toR.goods;   // LOI #23
        else gName = pick(goodsAt(hours(), ALWAYS_GOODS));
      }
      const gIcon = gName ? (GOOD_IC[gName] || '📦') : '';
      // pay: specials own their rule (gig_types.specialPay); the offer box
      // shows the plain fare for 'bom' so the rare kind is never announced
      let payLen = rd.len;
      if (spId === 'doi') payLen = rd.len + rd2.len;                 // both legs
      const f = fare(kind, Math.round(payLen), { hours: hours(), raining: raining() });
      // sua2 bug2: the offer must show what complete() actually pays. complete()
      // re-runs fare with mult:o.mult, so peak/rain/night apply twice there; the
      // quote mirrors that same call with a clean on-time outcome, so quoted =
      // paid (owner: keep the PAID amount, fix the QUOTED one). tip/late/spill
      // stay as separate toast lines in complete().
      let pay;
      if (spId === 'bom') pay = f.pay;                    // rare kind: still never announced
      else if (spId === 'to') pay = 1000000 + 100000 * Math.floor(Math.random() * 6);  // LOI #23: exact quote 1.0-1.5M
      else if (spId === 'doicho') {
        const q = Math.max(60, Math.round(payLen));       // quote over planned len (traveled ~= len)
        const evQ = Math.round(fare('ong', q, { hours: hours(), raining: raining(), mult: f.mult }).pay / 1000) * 1000 + 10000;
        pay = specialPay('doicho', 0, { pay: evQ });      // same rule as complete()'s never-switched pay
      } else {
        const baseQ = fare(kind, Math.round(payLen), { hours: hours(), raining: raining(), mult: f.mult }).pay;
        pay = specialPay(spId, baseQ, { late: false, spilled: false, fell: false, rough: false, intact: spId === 'vo' ? VO_INTACT : null, bail: false, vomit: false });
      }
      recent.push(a.id, b.id);
      if (b2) recent.push(b2.id);
      while (recent.length > 10) recent.shift();       // 5 orders × 2 spots
      dbg.offers++;
      const o = {
        kind, sp: spId, goods: gName, gIcon, spotA: a, spotB: b,
        ptA: { x: 0, z: 0 }, ptB: { x: 0, z: 0 },      // set by fixPickupPt below
        routeP: ra, routeD: rd, lenD: rd.len,
        pay, mult: f.mult, why: f.why, t0: 0, par: payLen / 9 + (kind === 'ong' ? 25 : 15),
        late: false, spilled: false, rough: false, done: false, pickedUp: false, boarded: false,
        pax: null, sender: null, receiver: null, crate: null,
        // per-special state (VIEC code63)
        paxVi: kind === 'ong' ? paxAt(hours()) : '',
        adv: advAmt, intact: spId === 'vo' ? VO_INTACT : null,
        overT: 0, traveled: 0, leg: 1, switched: false, bail: false, vomit: false,
        spotB2: b2, lenD2: rd2 ? rd2.len : 0, routeD2: rd2, ptB2: null, lenDall: payLen,
        toR: spId === 'to' ? toR : null,               // LOI #23: ĐƠN TO reason
      };
      if (rd2) o.ptB2 = { x: rd2.pts[rd2.pts.length - 1].x, z: rd2.pts[rd2.pts.length - 1].z };
      // voi/gap deadline: S = distance/9 + 20 (VIEC table), no +25 s grace
      if (spId === 'voi' || spId === 'gap') o.par = Math.round(payLen / 9 + 20);
      if (spId) S.lastSp = spId; else S.lastSp = null;
      fixPickupPt(o);
      return o;
    }
    }   // pass
    return null;   // no valid pair this round; retry after a short wait
  }
  function fixPickupPt(o) {
    // pickup point = the far end of the player→A route; drop = far end of A→B route
    const pts = o.routeP.pts;
    o.ptA = { x: pts[pts.length - 1].x, z: pts[pts.length - 1].z };
    const dpts = o.routeD.pts;
    o.ptB = { x: dpts[dpts.length - 1].x, z: dpts[dpts.length - 1].z };
  }

  // ---- small DOM: corner offer box + order tracker + speech bubble (never pauses) ----
  let offerEl = null, trackEl = null, bubbleEl = null, bubbleT = 0;
  function dom() {
    if (offerEl || !document.body) return;
    offerEl = document.createElement('div');
    offerEl.id = 'grapOffer';
    // bottom:164 clears the 142px-tall speedo panel (#sh-spdwrap, right:14/bottom:14):
    // at 130 the offer box overlapped its top edge by 26px (hud57 E sweep, 3 sizes).
    // VIEC code61: compact (6px pad, 11.5px/1.4) so at 900x560 the box clears
    // #coords above and #sh-spdwrap below (was 126px tall, hit both)
    offerEl.style.cssText = 'position:fixed;right:10px;bottom:164px;z-index:40;display:none;' +
      'background:rgba(10,14,20,.88);border:1px solid #00d26a;border-radius:10px;padding:6px 10px;' +
      'color:#e8f5e9;font:11.5px/1.4 system-ui,sans-serif;min-width:210px;pointer-events:none;';
    document.body.appendChild(offerEl);
    // live-order tracker: same slot as the offer box (they never show together),
    // so after pressing Y the rider keeps seeing WHERE to go + how far (bug:
    // accept() used to leave zero on-screen guidance — flag alone is 60-600 m off)
    trackEl = document.createElement('div');
    trackEl.id = 'grapTrack';
    // VIEC code61: same compaction as the offer box. VIEC code72 r2: max-width
    // 240->200 (min 210->170) so at 900x560 the tracker's left edge clears BOTH
    // #grapBubble (centre, 70vw) and #sh-rcard (centre card, ~276px wide)
    trackEl.style.cssText = 'position:fixed;right:10px;bottom:164px;z-index:40;display:none;' +
      'background:rgba(10,14,20,.88);border:1px solid #00d26a;border-radius:10px;padding:6px 10px;' +
      'color:#e8f5e9;font:11.5px/1.4 system-ui,sans-serif;min-width:170px;max-width:200px;pointer-events:none;';
    document.body.appendChild(trackEl);
    bubbleEl = document.createElement('div');
    bubbleEl.id = 'grapBubble';
    bubbleEl.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:170px;z-index:40;display:none;' +
      'background:rgba(255,255,255,.94);border-radius:12px;padding:6px 12px;color:#1a2733;' +
      'font:13px/1.4 system-ui,sans-serif;max-width:70vw;text-align:center;pointer-events:none;' +
      'box-shadow:0 2px 10px rgba(0,0,0,.4);';
    document.body.appendChild(bubbleEl);
  }
  function bubble(line, who) {
    dom();
    if (!bubbleEl) return;
    bubbleEl.innerHTML = (who ? `<b style="color:#0a7d43">${who}: </b>` : '') +
      (line ? line[0] : '') + (line && line[1] ? `<div style="font-size:10.5px;opacity:.7">${line[1]}</div>` : '');
    bubbleEl.style.display = 'block';
    bubbleT = 4;                                   // max 4 s per line (VIEC F)
  }
  function hideOffer() { dom(); if (offerEl) offerEl.style.display = 'none'; }
  function showOffer() {
    dom();
    const o = S.order;
    if (!offerEl || !o) return;
    // no icons/emoji in the order frame (VIEC code43 r2: headless fonts render
    // them as empty squares) — plain text only
    const kindVi = o.kind === 'ong' ? ('Xe ôm · ' + (o.paxVi || 'khách')) : ('Giao hàng · ' + o.goods);
    // VIEC code63: "Dòng luật" row — the rule of the special kind; 'bom' has
    // none and is never announced (empty line = row hidden)
    const rule = o.sp ? SP_BY_ID[o.sp].line(Math.max(1, Math.round(o.par)), { adv: fmt(o.adv) }) : '';
    // LOI #23: ĐƠN TO banner — big, red, on top; reason right under it
    const isTo = o.sp === 'to';
    offerEl.innerHTML =
      (isTo ? `<div style="font-weight:900;font-size:15px;color:#ff5d5d;letter-spacing:1px">★ ĐƠN TO ★</div>` : '') +
      `<div style="font-weight:800;color:#8ff5b2">Đơn Grap mới <span style="float:right;color:#ffd166">${Math.ceil(S.offerT)} s</span></div>` +
      (isTo && o.toR ? `<div style="color:#ffd166;font-weight:700">${o.toR.vi}</div>` : '') +
      `<div>${kindVi}</div>` +
      (rule ? `<div style="color:#7ec8ff">${rule}</div>` : '') +
      `<div>Đón: ${o.spotA.vi} · ${dm(o.routeP.len)}</div>` +
      `<div>Giao: ${o.spotB.vi} · ${dm(o.lenD)}</div>` +
      `<div style="font-weight:700">Tiền: ${fmt(o.pay)}${o.why.length ? ` <span style="color:#ffd166">${o.why.join(', ')}</span>` : ''}</div>` +
      `<div style="opacity:.75">Y đồng ý · N bỏ qua</div>`;
    offerEl.style.display = 'block';
  }
  // persistent "where to now" strip during a live order (toPickup / toDrop).
  // plain text only, same no-emoji rule as the offer box. innerHTML is only
  // touched when the string changes (distance updates ~1×/s while riding).
  let trackTxt = '';
  // sua2 bug4: MỘT chuẩn khoảng cách cho tracker + nhãn map = độ dài ĐƯỜNG ĐI
  // (cùng chuẩn với offer/toast), không phải khoảng thẳng. route() là Dijkstra
  // nên cache lại: chỉ tính mới ~1.6 lần/giây hoặc khi đích/người đi đổi nhiều.
  const liveC = { t: -9, px: 0, pz: 0, tx: NaN, tz: NaN, d: 0 };
  function liveD(p, tgt) {
    const straight = Math.hypot(p.x - tgt.x, p.z - tgt.z);
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    if (now - liveC.t > 0.6 || liveC.tx !== tgt.x || liveC.tz !== tgt.z ||
        Math.hypot(p.x - liveC.px, p.z - liveC.pz) > 12) {
      liveC.t = now; liveC.px = p.x; liveC.pz = p.z; liveC.tx = tgt.x; liveC.tz = tgt.z;
      const a = snap(p.x, p.z), b = snap(tgt.x, tgt.z);
      const r = (a && b) ? route(a, b) : null;
      liveC.d = r ? r.len : straight;
    }
    return liveC.d;
  }
  function syncTrack() {
    dom();
    if (!trackEl) return;
    const o = S.order, p = ps();
    if (!o || !p || (S.phase !== 'toPickup' && S.phase !== 'toDrop')) {
      if (trackTxt !== '') { trackEl.style.display = 'none'; trackTxt = ''; }
      return;
    }
    const goPickup = S.phase === 'toPickup';
    // bom leg 2: the target flips back to the sender (green flag)
    const backBom = o.sp === 'bom' && o.leg === 2 && !goPickup;
    const tgt = goPickup ? o.ptA : o.ptB;
    // sua2 bug4: route length (same standard as offer/toast), not straight-line
    const d = liveD(p, tgt);
    const head = backBom ? 'TRẢ HÀNG — NGƯỜI GỬI' : goPickup
      ? (o.kind === 'ong' ? 'ĐANG TỚI ĐÓN KHÁCH' : 'ĐANG TỚI LẤY HÀNG')
      : (o.kind === 'ong' ? 'ĐANG CHỞ KHÁCH' : 'ĐANG CHỞ HÀNG · ' + o.goods);
    const spot = goPickup || backBom ? o.spotA.vi : o.spotB.vi;
    // VIEC code63: 3rd line = the kind's rule + the number being counted
    let extra = '';
    if (o.sp && !goPickup) {
      const left = Math.max(0, Math.round((o.par || 0) - o.t0));
      if (o.sp === 'voi') extra = `Hoả tốc: còn ${left} s`;
      else if (o.sp === 'gap') extra = `Khách vội: còn ${left} s`;
      else if (o.sp === 'to') extra = `ĐƠN TO: giao đúng giờ mới được trọn tiền · còn ${left} s`;   // LOI #23
      else if (o.sp === 'vo') extra = `Dễ vỡ: còn ${o.intact}/${VO_INTACT} phần`;
      else if (o.sp === 'ho') extra = `Mua hộ: ứng ${fmt(o.adv)}`;
      else if (o.sp === 'doi') extra = `Hai nhà: điểm ${o.leg === 2 ? 2 : 1}`;
      else if (o.sp === 'cham') extra = o.overT > 0.3 ? `Quá 40 km/h: ${(o.overT || 0).toFixed(1)}/4 s` : 'Khách sợ xe: dưới 40 km/h';
      else if (o.sp === 'doicho') extra = 'Khách hay đổi ý';
      else if (o.sp === 'khuya') extra = o.vomit ? 'Khách nôn — còn nửa tiền' : 'Khách say: dưới 55 km/h';
      else if (o.sp === 'bom' && o.leg === 2) extra = 'Trả người gửi';
    }
    const html =
      // sua2 bug3: the caption uses the SAME word as the flag (Đón/Giao) — the
      // hard-coded "Cờ xanh:" lied on the drop leg and read like the race gate
      `<div style="font-weight:800;color:#8ff5b2">${head}</div>` +
      `<div>${goPickup || backBom ? 'Đón' : 'Giao'}: ${spot} · còn ${dm(d)}</div>` +
      (extra ? `<div style="color:#7ec8ff">${extra}</div>` : '');
    if (html !== trackTxt) { trackEl.innerHTML = html; trackTxt = html; }
    if (trackEl.style.display !== 'block') trackEl.style.display = 'block';
  }

  // ---- people at pickup/drop: real skeletons, varied clothes ----
  function spawnPerson(x, z, opts) {
    if (!ctx.story || typeof ctx.story.pax !== 'function') return null;
    try {
      return ctx.story.pax(Object.assign({ x, z, wave: true, waveT: Math.random() * 6 }, opts || {}));
    } catch { return null; }
  }
  function walkAway(p) {
    // pax idles at the kerb → nudge it off along the kerb, then dispose out of sight
    if (!p || p.gone || p._gigWalk) return;
    p._gigWalk = { t: 0 };
    walking.push(p);
  }
  function tickWalkAway(p, dt) {
    if (!p || p.gone || !p._gigWalk) return;
    const w = p._gigWalk;
    w.t += dt;
    if (p.st !== 'idle' && p.st !== 'wait') return;
    const g = p.grp, pos = ps();
    if (!w.dir && pos) {
      // direction: away from the player, roughly along the road
      let dx = g.position.x - pos.x, dz = g.position.z - pos.z;
      const L = Math.hypot(dx, dz) || 1;
      w.dir = { x: dx / L, z: dz / L };
    }
    if (w.dir) {
      g.position.x += w.dir.x * 1.35 * dt;
      g.position.z += w.dir.z * 1.35 * dt;
      if (ctx.city && ctx.city.groundY) g.position.y = ctx.city.groundY(g.position.x, g.position.z) || 0;
      if (p.char) { p.char.setPose('walk', 0.2); p.char.setSpeed(1.35); p.char.update(dt); }
    }
    const d = pos ? Math.hypot(g.position.x - pos.x, g.position.z - pos.z) : 0;
    if (d > 45 || w.t > 30) { try { p.dispose(); } catch { /* ok */ } }
  }

  // ---- goods box on the rear rack ----
  // Body-local mounts (origin on ground, +z = forward). The old single brown
  // box sat at (0, 0.18, -0.84): near the ground BEHIND the rear wheel, so it
  // read as dragging on the road (bug report: "đơn để trên xe xấu"). Now a
  // shipper's insulated box rides ON the rear cowl/tail, behind the rider:
  //   scooter cowl top y=0.65 (z -0.65..-0.23) → box centre y=0.82, z=-0.46
  //   motor   tail  top y=0.81 (z -0.73..-0.37) → box centre y=0.98, z=-0.55
  const RACK = {
    scooter: { y: 0.82, z: -0.46 },
    motor: { y: 0.98, z: -0.55 },
  };
  function addCrate(o) {
    const v = vOf(); if (!v || !v.group) return;
    const T = ctx.THREE; if (!T) return;
    const body = v.group.children[0] && v.group.children[0].isObject3D ? v.group.children[0] : v.group;
    const sl = v.seatLocal || { x: 0, y: 0.6, z: -0.12 };
    const rk = RACK[v.type] || { y: sl.y + 0.22, z: sl.z - 0.34 };
    // warm-white body + Grap-green lid + dark base band; the green patch on the
    // REAR face is what the chase camera sees while riding
    const g = new T.Group();
    const put = (w, h, d, col, y, z) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ color: col }));
      m.position.set(0, y, z); g.add(m);
    };
    put(0.46, 0.28, 0.44, 0xf3efe6, 0, 0);            // insulated body
    put(0.48, 0.07, 0.46, 0x00c853, 0.175, 0);        // lid
    put(0.47, 0.05, 0.45, 0x37474f, -0.155, 0);       // base band (hugs the cowl)
    put(0.22, 0.15, 0.02, 0x00c853, 0.01, -0.225);    // brand patch, rear face
    g.position.set(0, rk.y, rk.z);
    body.add(g);
    o.crate = g; o.crateBody = body;
  }
  function dropCrate(o) {
    if (!o.crate) return;
    try {
      o.crateBody.remove(o.crate);
      o.crate.traverse((n) => {
        if (n.geometry) n.geometry.dispose();
        if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach((x) => x.dispose());
      });
    } catch { /* ok */ }
    o.crate = null;
  }

  // ---- waymarks at pickup/drop (VIEC code43 r2, code44 style): a kerb flag +
  // a painted stop square. NO circles, NO light pillars. Arrows + metre counts
  // live on the minimap layer below. ----
  let marks = [];
  function clearMarks() {
    for (const m of marks) {
      try {
        if (m.parent) m.parent.remove(m);
        m.traverse((n) => {
          if (n.geometry) n.geometry.dispose();
          if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach((x) => {
            if (x.map) x.map.dispose();   // sprite label texture (VIEC code72)
            x.dispose();
          });
        });
      } catch { /* ok */ }
    }
    marks = [];
  }
  function makeFlagAt(x, z, y, color) {
    const T = ctx.THREE;
    const g = new T.Group();
    const pole = new T.Mesh(new T.CylinderGeometry(0.05, 0.07, 2, 6), new T.MeshLambertMaterial({ color: 0xd8d8d8 }));
    pole.position.y = 1;
    const cloth = new T.Mesh(new T.PlaneGeometry(1.1, 0.7),
      new T.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.5, side: T.DoubleSide }));
    cloth.position.set(0.58, 1.6, 0);
    g.add(pole, cloth);
    g.position.set(x, y, z);
    return g;
  }
  function makePaintAt(x, z, y, color) {
    const T = ctx.THREE;
    const g = new T.Group();
    const mat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false });
    const W = 2.5, L = 4, t = 0.18;
    const strip = (w, l, px, pz) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, l), mat);
      m.rotation.x = -Math.PI / 2; m.position.set(px, 0.03, pz); g.add(m);
    };
    strip(W, t, 0, -(L / 2 - t / 2)); strip(W, t, 0, L / 2 - t / 2);
    strip(t, L - 2 * t, -(W / 2 - t / 2), 0); strip(t, L - 2 * t, W / 2 - t / 2, 0);
    g.position.set(x, y + 0.02, z);
    return g;
  }
  // VIEC code72 item 3: canvas label sprite ("ĐÓN"/"GIAO") — shape+text, not colour
  function textSprite(text, css) {
    const T = ctx.THREE;
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 72;
    const g2 = cv.getContext('2d');
    g2.fillStyle = 'rgba(10,14,18,0.82)';
    if (g2.roundRect) { g2.beginPath(); g2.roundRect(4, 4, 248, 64, 14); g2.fill(); g2.lineWidth = 4; g2.strokeStyle = css; g2.stroke(); }
    else g2.fillRect(4, 4, 248, 64);
    g2.font = 'bold 40px sans-serif';
    g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.fillStyle = '#ffffff';
    g2.fillText(text, 128, 38);
    const tex = new T.CanvasTexture(cv);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sp.scale.set(3.4, 0.95, 1);
    return sp;
  }
  // word 'Đón' → painted square + ĐÓN label; else flag + GIAO label (VIEC item 3)
  function putMark(x, z, color, word) {
    const T = ctx.THREE, sc = ctx.scene, c = ctx.city;
    if (!T || !sc) return;
    const gy = (x, z) => (c && c.groundY ? (c.groundY(x, z) || 0) : 0);
    const y = gy(x, z);
    let a, b;
    if (word === 'Đón') {
      a = makePaintAt(x, z, y, color);
      b = textSprite('ĐÓN', GUIDE_COL.grap.css);
      b.position.set(x, y + 2.8, z);
    } else {
      a = makeFlagAt(x, z, y, color);
      b = textSprite(word || 'GIAO', GUIDE_COL.grap.css);
      b.position.set(x + 0.7, y + 2.8, z);
    }
    sc.add(a, b);
    marks.push(a, b);
  }
  function spawnMarks(o) {
    clearMarks();
    // VIEC code72 item 3: Grap = XANH LÁ; trước khi đón chỉ hiện ĐIỂM ĐÓN (ô
    // vuông), sau khi lấy/đón khách chỉ hiện ĐIỂM GIAO (lá cờ). Không vẽ cả hai.
    if (S.phase === 'toPickup') putMark(o.ptA.x, o.ptA.z, GUIDE_COL.grap.hex, 'Đón');
    else putMark(o.ptB.x, o.ptB.z, GUIDE_COL.grap.hex, 'Giao');
  }

  // ---- order lifecycle ----
  const walking = [];            // pax handles walking off after pickup/drop
  function newDelay() {
    const r = rating();
    return (r > 4.7 && stats.ratings.length >= 5) ? 3 + Math.random() * 5 : 5 + Math.random() * 15;
  }
  function startOffer(forceKind, avoid, forceSp) {
    const o = makeOrder(forceKind, avoid, forceSp);
    if (!o) { S.nextT = 4; return false; }
    S.order = o; S.phase = 'offer'; S.offerT = OFFER_T;
    showOffer();
    return true;
  }
  function toIdle(delay) {
    S.order = null; S.phase = 'idle'; S.nextT = delay != null ? delay : newDelay(); S.cool = 0;
    hideOffer(); clearMarks();
  }
  function reject() {
    if (S.phase !== 'offer') return false;
    dbg.rejected++;
    toIdle();
    return true;
  }
  function accept() {
    const o = S.order;
    if (!o || S.phase !== 'offer') return false;
    hideOffer();
    S.phase = 'toPickup';
    // people appear only at the pickup/drop of an ACTIVE order (VIEC B).
    // 'bom' never shows a receiver at the drop — nobody is there (VIEC code63)
    if (o.kind === 'ong') {
      o.pax = spawnPerson(o.ptA.x, o.ptA.z, { tpl: pick([2, 4, 6]), hat: 'helmet', hatColor: pick([0xcc2233, 0x2266cc, 0xeeeeee, 0x222222]), name: 'Khách' });
    } else {
      o.sender = spawnPerson(o.ptA.x, o.ptA.z, { tpl: pick([2, 4, 6]), name: 'Người gửi' });
      if (o.sp !== 'bom') o.receiver = spawnPerson(o.ptB.x, o.ptB.z, { tpl: pick([2, 4, 6]), name: 'Người nhận' });   // waves at the destination (VIEC H)
    }
    spawnMarks(o);
    // say WHAT to do next (bug report: pressing Y left the rider with no idea
    // how to deliver — the offer box vanishes and the flag is far away)
    // VIEC code72: shape+text wording, not colour names (item 3/5)
    toast(o.kind === 'ong'
      ? `Nhận đơn rồi. Theo cờ xanh trên bản đồ đón khách: ${o.spotA.vi} · cách ${dm(o.routeP.len)}`
      : `Nhận đơn ${o.goods} — theo cờ xanh trên bản đồ lấy hàng: ${o.spotA.vi} · cách ${dm(o.routeP.len)}`,
      'Order accepted — follow the green flag on the map', GUIDE_COL.grap.css);
    return true;
  }
  // The customer steps off whenever the rider leaves the bike (fuel, a patch, a
  // snack) and climbs back on once the bike stops beside them. true = on board.
  let paxSay = 0;
  function paxAboard(o, h, spd) {
    const q = o.pax;
    if (o.kind !== 'ong' || !q || q.gone || o.bail || q.st === 'seat') { paxSay = 0; return true; }
    paxSay -= h;
    const p = ps(), g = q.grp.position, d = Math.hypot(p.x - g.x, p.z - g.z);
    if (q.st === 'wait' || q.st === 'idle' || q.st === 'home') {
      if (twoWheeler() && spd < SPEED_OK && d < 14) {
        q.home = { x: g.x, z: g.z };          // a failed climb waits here, not back at the pickup
        if (q.st === 'home') q.st = 'idle';
        try { q.board({}); } catch { /* next frame */ }
      } else if (paxSay <= 0 && twoWheeler() && d >= 14) {
        paxSay = 12;
        toast(`Khách còn đứng chờ cách ${dm(d)} — quay lại đón đã.`, `Your customer is still waiting ${dm(d)} back — go and pick them up.`, '#ffb347');
      }
    }
    return false;
  }
  function beginDrop(o) {
    o.t0 = 0; S.roughT = 0;
    o.traveled = 0;                       // VIEC code63: cham/gap/doicho counters
    o.prevSpd = 0; o.prevBrake = 0;
    const p = ps();
    if (p) {
      const r = route(snap(p.x, p.z), snap(o.ptB.x, o.ptB.z));
      if (r) { o.routeD = r; o.lenD = r.len; }
    }
    // voi/gap deadline starts AT pickup: S = lenD/9 + 20 (VIEC table)
    if (o.sp === 'voi' || o.sp === 'gap') o.par = Math.round(o.lenD / 9 + 20);
    S.phase = 'toDrop';
    spawnMarks(o);   // VIEC code72 item 3: swap pickup square → drop flag on the street
  }
  // VIEC code63 'doi': house 1 handed over → swap target to house 2, re-route
  function doiLeg1(o) {
    if (o.leg !== 1) return;
    o.leg = 2;
    bubble(LINES.doi_1, 'Người nhận');
    if (o.receiver) { walkAway(o.receiver); o.receiver = null; }
    o.spotB = o.spotB2 || o.spotB;                 // tracker, map and toast all name house two now
    const from = { x: o.ptB.x, z: o.ptB.z };
    const r = o.routeD2 || route(snap(from.x, from.z), snap(o.ptB2.x, o.ptB2.z));
    if (r) { o.lenD = r.len; o.routeD = r; }
    o.ptB = { x: o.ptB2.x, z: o.ptB2.z };
    spawnMarks(o);
    // VIEC code72: shape+text wording (item 3/5) — the flag always means GIAO
    toast(`Đã giao nhà một — sang ĐIỂM GIAO (lá cờ) nhà hai: ${o.spotB.vi} · cách ${dm(o.lenD)}`,
      'House one done — follow the DROP flag to house two', GUIDE_COL.grap.css);
  }
  function pickupReached(o) {
    if (o.kind === 'hang') {
      if (o.pickedUp) return;
      // the wallet was fine when the order came in, but the rider has spent it since
      if (o.sp === 'ho' && o.adv > 0 && ((ps() || {}).money || 0) < o.adv) {
        cancelOrder(`Không đủ ${fmt(o.adv)} để ứng tiền hàng, đơn Grap bị huỷ.`, 'Not enough cash for the advance: order cancelled');
        return;
      }
      o.pickedUp = true;
      // VIEC code63: per-kind pickup line; ho deducts the advance A from the wallet
      if (o.sp === 'ho' && o.adv > 0) {
        const p = ps();
        if (p) p.money = (p.money || 0) - o.adv;
        bubble(LINES.ho_pick, 'Người gửi');
      } else if (o.sp === 'voi') bubble(LINES.voi_pick, 'Người gửi');
      else if (o.sp === 'vo') {
        bubble(o.goods === 'trứng' ? LINES.vo_trung : o.goods === 'bánh sinh nhật' ? LINES.vo_banh : LINES.vo_khac, 'Người gửi');
      } else bubble(pick(L_RECV), 'Người gửi');
      if (o.sender) walkAway(o.sender);
      addCrate(o);
      beginDrop(o);
      const dest = o.sp === 'doi' && o.leg === 1 ? `${o.spotB.vi} rồi sang ${o.spotB2 ? o.spotB2.vi : ''}`.trim() : o.spotB.vi;
      toast(`Đã lấy hàng — giao đến ĐIỂM GIAO (lá cờ): ${dest} · cách ${dm(o.lenD)}`,
        'Goods loaded — follow the DROP flag to the drop-off', GUIDE_COL.grap.css);
    } else {
      if (!o.pax) { beginDrop(o); return; }                 // headless: no pax system
      // story disposes a pax whose tick ever throws → respawn a fresh one at ptA
      if (o.pax.gone) {
        o.pax = spawnPerson(o.ptA.x, o.ptA.z, { tpl: pick([2, 4, 6]), hat: 'helmet', hatColor: pick([0xcc2233, 0x2266cc, 0xeeeeee, 0x222222]), name: 'Khách' });
        if (!o.pax) return;
      }
      // pax gave up (bike drove off mid-climb) → allow another board attempt.
      // BUGFIX: this reset used to sit AFTER `if (o.boarded) return`, so once
      // board() succeeded and the pax later gave up (bike drifted >7 m / speed
      // >4 during the 1.05 s climb) the order wedged in toPickup forever.
      if (o.pax.st === 'wait' || o.pax.st === 'home') o.boarded = false;
      if (o.boarded) return;                                // climbing / seated: wait
      if (!twoWheeler()) return;                            // wait until the player is on the bike
      const vv = vOf();                                     // board only once stopped: pax.board()
      if (vv && vv.state && (vv.state.speed || 0) > 3) return;   // freezes the seat point mid-drive
      // VIEC code63: special kinds get their own boarding line (verbatim)
      if (o.sp === 'cham') bubble(LINES.cham_pick, 'Khách');
      else if (o.sp === 'gap') bubble(LINES.gap_pick, 'Khách');
      else if (o.sp === 'khuya') bubble(LINES.khuya_pick, 'Khách');
      else bubble(pick(L_BOARD), 'Khách');
      const done = () => { if (S.order === o && S.phase === 'toPickup') beginDrop(o); };
      let ok = false;
      try { ok = o.pax.board({ onSeated: done }); } catch { ok = false; }    // never wedge: retry next frame
      o.boarded = !!ok;                                    // pax climbs on in ~1 s
      if (ok) toast(`Đã đón khách — chở đến ĐIỂM GIAO (lá cờ): ${o.spotB.vi} · cách ${dm(o.lenD)}`,
        'Passenger aboard — head to the DROP flag', GUIDE_COL.grap.css);
    }
  }
  // a seated customer gets down and walks away instead of vanishing off the seat
  function stepOff(o) {
    const q = o.pax;
    if (!q || q.gone || q.st !== 'seat') return;
    try { q.alight({ after: () => walkAway(q) }); o.pax = null; } catch { /* cleanOrder removes it */ }
  }
  function cleanOrder(o) {
    dropCrate(o);
    for (const key of ['pax', 'sender', 'receiver']) {
      const q = o[key];
      if (q && !q.gone) { try { q.dispose(); } catch { /* ok */ } }
      o[key] = null;
    }
  }
  function cancelOrder(vi, en) {
    const o = S.order;
    if (!o || (S.phase !== 'toPickup' && S.phase !== 'toDrop')) return false;
    stats.cancels++; save();
    S.chain = 0;                                   // VIEC code63: cancel breaks the streak
    stepOff(o);
    // 'ho' cancelled after pickup: the advance A is lost and the rider eats (+25 no)
    let hoLost = false;
    if (o.sp === 'ho' && o.pickedUp && o.adv > 0) {
      const p = ps();
      if (p) p.fed = Math.max(0, Math.min(100, (p.fed || 0) + 25));
      hoLost = true;
    }
    cleanOrder(o); clearMarks();
    S.phase = 'idle'; S.order = null; S.cool = COOL_CANCEL; S.nextT = COOL_CANCEL;
    if (hoLost) toast(`Hủy đơn — mất ${fmt(o.adv)} tiền ứng, Minh giữ đồ ăn`,
      `Order cancelled — lost the ${fmt(o.adv)} advance`, '#ffb347');
    // VIEC code70: caller may pass its own vi/en line (sleep/race lost the order)
    else toast(vi || '🛵 Đã hủy đơn Grap — không có tiền', en || 'Grap order cancelled — no pay', '#ffb347');
    return true;
  }
  function complete(o) {
    const p = ps();
    o.done = true;
    const fell = o.kind === 'ong' && o.rough;               // passenger falls off a rough ride
    const spilled = o.kind === 'hang' && o.spilled;
    const late = o.late;
    const r1k = (n) => Math.round((n || 0) / 1000) * 1000;
    let pay, tip = 0, extra = '';
    if (o.sp) {
      // VIEC code63: specials own their pay logic (gig_types.specialPay).
      // basePay = fare over the pay distance (doi: both legs) with the plain
      // generic penalties applied, so late/spill rules stay consistent.
      // 'gap' late = "tiền thường, không phạt" (VIEC): drop fare's -30 % late cut.
      const noLateCut = o.sp === 'gap';
      const basePay = fare(o.kind, Math.round(o.lenDall), { hours: hours(), raining: raining(), late: noLateCut ? false : late, spilled, fell, rough: o.rough, mult: o.mult }).pay;
      let evPay = o.pay;
      if (o.sp === 'doicho' && !o.switched) {
        // never switched: pay = actual distance + 10.000 (VIEC table)
        evPay = r1k(fare('ong', Math.max(60, Math.round(o.traveled)), { hours: hours(), raining: raining(), mult: o.mult }).pay) + 10000;
      }
      pay = specialPay(o.sp, basePay, { late, spilled, fell, rough: o.rough, intact: o.intact, bail: o.bail, bailPay: bailPayOf(o), vomit: o.vomit, pay: evPay });
      if (o.sp === 'ho') pay += o.pickedUp ? o.adv : 0;     // advance returned at delivery
    } else {
      const f = fare(o.kind, Math.round(o.lenD), { hours: hours(), raining: raining(), late, spilled, mult: o.mult });
      pay = f.pay;
      if (!late && !spilled && !fell && !o.rough && Math.random() < 0.25) tip = (5 + Math.floor(Math.random() * 16)) * 1000;
    }
    const total = pay + tip;
    if (p) p.money = (p.money || 0) + total;
    stats.done++; stats.money += total; stats.tips += tip;
    const star = (spilled || fell) ? 2 : late ? 3 : o.rough ? 4 : 5;
    stats.ratings.push(star);
    while (stats.ratings.length > 20) stats.ratings.shift();
    // chain bonus: 5 clean orders in a row (no late/spill/fall/cancel, pay > 0)
    const clean = !late && !spilled && !fell && !o.bail && pay > 0;
    let chainMsg = false;
    if (clean) {
      S.chain++;
      if (S.chain >= CHAIN_N) {
        S.chain = 0;
        if (p) p.money = (p.money || 0) + CHAIN_BONUS;
        stats.money += CHAIN_BONUS;
        chainMsg = true;
      }
    } else S.chain = 0;
    save();
    // ---- bubbles: specials use verbatim LINES (VIEC code63 F) ----
    if (o.kind === 'ong') {
      if (o.sp === 'cham') { if (o.bail) { /* bail bubble already shown */ } else bubble(LINES.cham_ok, 'Khách'); }
      else if (o.sp === 'gap') bubble(late ? LINES.gap_late : LINES.gap_ok, 'Khách');
      else if (o.sp === 'doicho') bubble(LINES.doicho_ok, 'Khách');
      else if (o.sp === 'khuya') bubble(o.vomit ? LINES.khuya_vom : LINES.khuya_ok, 'Khách');
      // VIEC bugfix: L_LATE (phở line) must NOT play for a passenger ride
      else if (late) { /* no line — the phở line belongs to deliveries only */ }
      else if (fell || o.rough) bubble(pick(L_ROUGH), 'Khách');
      else bubble(pick(L_ARR_OK), 'Khách');
      if (o.pax) { const q = o.pax; try { q.alight({ after: () => walkAway(q) }); } catch { /* ok */ } }
    } else {
      if (o.sp === 'voi') bubble(late ? LINES.voi_late : LINES.voi_ok, 'Người nhận');
      else if (o.sp === 'vo') bubble(o.intact > 0 ? LINES.vo_intact : LINES.vo_broken, 'Người nhận');
      else if (o.sp === 'ho') bubble(LINES.ho_deliv, 'Người nhận');
      else if (o.sp === 'doi') bubble(o.leg === 2 ? LINES.doi_2 : pick(L_DELIV), 'Người nhận');
      // VIEC code63: 'bom' pays the sender on the return leg — sender's line
      else if (o.sp === 'bom') bubble(LINES.bom_ret, 'Người gửi');
      else bubble(spilled ? L_SPILL : late ? L_LATE : pick(L_DELIV), 'Người nhận');
      if (o.receiver) walkAway(o.receiver);
    }
    if (o.sender) walkAway(o.sender);
    dropCrate(o);
    // plain-money wording (VIEC code43 r2): "Đơn xong: 36.000₫, khách bo 17.000₫"
    toast(`Đơn xong: ${fmt(total)}${tip ? `, khách bo ${fmt(tip)}` : ''}` +
      (o.sp === 'to' ? late ? ' (giao trễ, chỉ được nửa tiền)' : ' (đơn to, đủ tiền như đã báo)' :
        o.sp === 'voi' ? late ? ' (trễ, nửa công)' : '' :
        o.sp === 'vo' ? (o.intact > 0 ? '' : ' (mọi thứ vỡ — không tiền)') :
          o.sp === 'ho' ? ' (đã trả tiền ứng)' :
            o.sp === 'cham' && o.bail ? ' (khách xuống giữa đường)' :
              o.sp === 'gap' && late ? ' (trễ — không phạt)' :
                o.sp === 'khuya' && o.vomit ? ' (khách nôn — nửa tiền)' :
                  o.sp === 'bom' ? ' (trả người gửi — nửa công)' :
                    late ? ' (trễ -30%)' : spilled ? ' (rơi đổ -50%)' : fell ? ' (khách kêu chạy ẩu)' : ''),
      `Order done: ${fmt(total)} earned · ${star} star`, '#00d26a');
    if (chainMsg) toast('Thưởng chuỗi 5 đơn: 50.000₫', 'Chain bonus: 5 in a row', '#ffd166');
    S.order = null; S.phase = 'idle'; S.nextT = newDelay(); S.cool = 0;
    clearMarks();
  }

  function update(h) {
    if (lostT > 0) lostT -= h;
    // VIEC code72: a live order claims the one route + one needle while it wins
    if (S.phase === 'toPickup' || S.phase === 'toDrop') setGuide('grap');
    else clearGuide('grap');
    // VIEC code61: the race result card (#sh-rcard) owns the screen centre — the
    // bubble yields (hide + pause countdown) and returns when the card closes
    const rcEl = document.getElementById('sh-rcard');
    const rcUp = !!(rcEl && rcEl.style.display !== 'none');
    if (bubbleEl && bubbleT > 0) {
      if (rcUp) bubbleEl.style.display = 'none';
      else {
        bubbleT -= h;
        if (bubbleT <= 0) bubbleEl.style.display = 'none';
        else if (bubbleEl.style.display === 'none' && bubbleEl.innerHTML) bubbleEl.style.display = 'block';
      }
    } else if (bubbleEl && rcUp && bubbleEl.style.display !== 'none' && bubbleEl.innerHTML) {
      bubbleEl.style.display = 'none';   // re-shown while the card is up — yield again
    }
    for (let i = walking.length - 1; i >= 0; i--) {
      const q = walking[i];
      tickWalkAway(q, h);
      if (q.gone) walking.splice(i, 1);
    }
    if (S.phase === 'off') {
      if (S.wang || S.wkh) { S.phase = 'idle'; S.nextT = 3; }
      return;
    }
    if (!gs.started) return;
    if (S.phase === 'idle') {
      if (!(S.wang || S.wkh)) { S.phase = 'off'; return; }
      if (S.cool > 0) { S.cool -= h; S.nextT = Math.max(S.nextT, S.cool); return; }
      if (canOffer()) { S.nextT -= h; if (S.nextT <= 0) startOffer(); }
      return;
    }
    if (S.phase === 'offer') {
      // a mission / dialogue / wanted state swallows the pending offer
      // same limit as an accepted order: 1-2 stars is only a ticket, 3 is a chase
      const chased = ((ctx.police && ctx.police.stars) || 0) >= 3;
      if (chased || missionOn() || storyBusy() || gs.paused) {
        dbg.expired++; lostT = 6;
        // never let the box vanish without a word (owner lost a 1.5M order, 29/12)
        toast(chased ? 'Công an đang đuổi, đơn Grap chuyển cho tài xế khác rồi.' : 'Đang bận việc khác, đơn Grap chuyển cho tài xế khác rồi.',
          chased ? 'Police are on you — the Grap offer went to another driver' : 'You are busy — the Grap offer went to another driver', '#ffb347');
        toIdle(2); return;
      }
      S.offerT -= h;
      if (S.offerT <= 0) { dbg.expired++; lostT = 6; toast('Chậm tay, đơn sang tài xế khác rồi.', 'Too slow — another driver grabbed it', '#ffb347'); toIdle(); }
      return;
    }
    // live order: toPickup | toDrop
    const o = S.order, p = ps();
    if (!o) { S.phase = 'idle'; return; }
    if (!p) return;
    // died mid-order (VIEC code43 round 2): the order cancels, no pay — code48's
    // death path wakes the rider at the hospital gate
    if (p.dead) { cancelOrder('Anh gục giữa đường — đơn Grap đã hủy'); return; }
    // mission starting mid-order cancels it without pay (VIEC test); random street
    // dialogs must NOT cancel — the rider keeps working through them
    if (missionOn() || storyActive()) { cancelOrder('⚡ Nhiệm vụ bắt đầu — đơn Grap đã hủy'); return; }
    // 3 stars: the customer hears the siren behind us and cancels (1-2 stars: keep working)
    if (((ctx.police && ctx.police.stars) || 0) >= 3) { cancelOrder('Khách thấy còi hú sau lưng anh nên hủy rồi.'); return; }
    o.t0 = (o.t0 || 0) + h;
    const v = vOf();
    const spd = v && v.state ? (v.state.speed || 0) : 0;
    if (S.phase === 'toDrop' && o.kind === 'hang' && !o.crate && twoWheeler()) addCrate(o);
    // rough-riding counter: near top speed for a while → spill / passenger fall
    if (S.phase === 'toDrop' && spd > 18.5) { S.roughT += h; if (S.roughT > 2.5) o.rough = true; }
    else S.roughT = Math.max(0, S.roughT - h * 0.5);
    // VIEC bugfix: liquid goods also spill on a rough ride (o.rough)
    if (o.rough && o.kind === 'hang' && isLiquid(o.goods)) o.spilled = true;
    // late: specials voi/gap use the exact S deadline (grace 0), others +25 s
    const grace = (o.sp === 'voi' || o.sp === 'gap') ? 0 : 25;
    if (o.late === false && o.t0 > o.par + grace) o.late = true;
    // VIEC code63 per-special live rules while driving the drop leg
    if (S.phase === 'toDrop') specialLive(o, h, spd);
    if (S.phase === 'toDrop' && !paxAboard(o, h, spd)) return;   // the customer stands somewhere: no ride, no drop
    const tgt = S.phase === 'toPickup' ? o.ptA : (o.sp === 'bom' && o.leg === 2) ? o.ptA : o.ptB;
    const d = Math.hypot(p.x - tgt.x, p.z - tgt.z);
    if (S.phase === 'toPickup') {
      if (d < LANE_OK) pickupReached(o);
    } else if (d < LANE_OK && (spd < SPEED_OK || d < 4)) {
      // 'doi' house 1 arrives → the arrow/flag moves to house 2 (VIEC table)
      if (o.sp === 'doi' && o.leg === 1) doiLeg1(o);
      // 'bom' drop: nobody there — text says to return to the sender (green flag)
      else if (o.sp === 'bom' && o.leg === 1) bomArrive(o);
      else complete(o);
    }
  }
  // ---- VIEC code63: special-kind rules evaluated every frame on the drop leg ----
  function specialLive(o, h, spd) {
    const v = vOf();
    // hard crash = ctx.state.impact event newer than the one we already saw
    const imp = gs.impact;
    if (imp && imp.t !== S.lastImpT) {
      S.lastImpT = imp.t;
      if ((imp.speed || 0) > 5.5) {                       // same gate as HP loss
        if (o.sp === 'vo' && o.intact > 0) {
          o.intact--;
          bubble(o.intact > 0 ? LINES.vo_khac : LINES.vo_broken, 'Người gửi');
        }
        if (o.kind === 'hang' && isLiquid(o.goods) && !o.spilled) {
          o.spilled = true;                               // bugfix: spilled is set now
        }
        if (o.sp === 'khuya' && !o.vomit) { o.vomit = true; bubble(LINES.khuya_vom, 'Khách'); }
      }
    }
    // hard brake from >45 km/h cracks fragile cargo (12.5 m/s)
    const brk = v && v.state ? (v.state.brake || 0) : 0;
    if (o.sp === 'vo' && o.intact > 0 && brk > 0.5 && (o.prevSpd || 0) > 12.5 && (o.prevSpd || 0) - spd > 2.2) {
      if ((S.brakeT || 0) <= 0) {
        S.brakeT = 1.2;
        o.intact--;
        bubble(o.intact > 0 ? LINES.vo_khac : LINES.vo_broken, 'Người gửi');
      }
    }
    S.brakeT = Math.max(0, (S.brakeT || 0) - h);
    o.prevSpd = spd; o.prevBrake = brk;
    if (o.sp === 'cham' && !o.bail) {
      // >40 km/h (11.1 m/s) accumulating 4 s → the passenger gets off mid-route
      if (spd > 11.1) {
        o.overT += h;
        if (o.overT >= 4) chamBail(o);
      } else o.overT = Math.max(0, o.overT - h);
    }
    if (o.sp === 'khuya' && !o.vomit && spd > 15.3) {
      // 55 km/h + lạng lách: ~1.5 s of it makes the drunk passenger sick
      S.swayT = (S.swayT || 0) + h;
      if (S.swayT >= 1.5) { o.vomit = true; bubble(LINES.khuya_vom, 'Khách'); S.swayT = 0; }
    } else S.swayT = Math.max(0, (S.swayT || 0) - h);
    // odometer for cham bail-pay + doicho switch
    o.traveled += spd * h;
    if (o.sp === 'doicho' && !o.switched && o.traveled * 2 >= o.lenD) {
      o.switched = true;
      doichoSwitch(o, spd);
    }
  }
  // 'cham': passenger exits mid-route, pay only the distance already covered
  function chamBail(o) {
    o.bail = true;
    const p = ps();
    bubble(LINES.cham_bail, 'Khách');
    stepOff(o);
    const paid = specialPay('cham', 0, { bail: true, bailPay: bailPayOf(o) });
    if (p) p.money = (p.money || 0) + paid;
    stats.done++; stats.money += paid;
    S.chain = 0;                                          // bail breaks the streak
    save();
    toast(paid > 0 ? `Khách xuống giữa đường — trả theo quãng đã đi: ${fmt(paid)}` : 'Khách xuống giữa đường — chưa đi được quãng nào, không tiền',
      'Passenger got off mid-route — paid by distance covered', '#ffb347');
    cleanOrder(o); clearMarks();
    S.order = null; S.phase = 'idle'; S.nextT = newDelay(); S.cool = 0;
  }
  // fair pay for a cham bail: fare() over the distance actually ridden, ×1.5
  const bailPayOf = (o) => {
    if (o.traveled < 60) return 0;
    const p = ps();
    return specialPay('cham', 0, { bail: true, bailPay: fare('ong', Math.round(o.traveled), { hours: hours(), raining: raining(), mult: o.mult, rng: Math.random }).pay });
  };
  // 'doicho': at half the distance the passenger reroutes 250-700 m; the new
  // route+pay is always higher than the old one
  function doichoSwitch(o) {
    const sp = spots();
    const from = { x: pPos().x, z: pPos().z };
    let best = null;
    for (let t = 0; t < 24 && !best; t++) {
      const s = pick(sp);
      const r = route(snap(from.x, from.z), snap(s.x, s.z));
      if (!r || r.len < 250 || r.len > 700) continue;
      best = { s, r };
    }
    if (!best) return;                                    // nothing reachable: keep going
    const oldPay = o.pay;
    const newFare = fare('ong', Math.round(o.traveled + best.r.len), { hours: hours(), raining: raining(), mult: o.mult });
    o.pay = Math.max(oldPay + 10000, r1kLocal(newFare.pay) + 10000);   // always higher
    o.spotB = best.s;
    o.par += best.r.len / 9;                              // farther to go: more time before it counts as late
    o.lenD = best.r.len; o.routeD = best.r;
    o.ptB = { x: best.r.pts[best.r.pts.length - 1].x, z: best.r.pts[best.r.pts.length - 1].z };
    bubble(LINES.doicho_sw, 'Khách');
    // VIEC code70 bug 9: the passenger stays SEATED — only the drop spot,
    // flag, route and pay change. No alight + respawn at the new point.
    spawnMarks(o);
    toast(`Khách đổi ý — điểm mới: ${o.spotB.vi} · cách ${dm(o.lenD)} · tiền mới ${fmt(o.pay)}`,
      `Passenger rerouted — new pay ${fmt(o.pay)}`, '#ffd166');
  }
  const r1kLocal = (n) => Math.round((n || 0) / 1000) * 1000;
  const pPos = () => { const p = ps(); return p || { x: 0, z: 0 }; };
  // 'bom': nobody at the drop — text (no speaker) says return to the sender
  function bomArrive(o) {
    o.leg = 2;
    bubble(LINES.bom_arr, '');                            // no speaker: text only
    const r = route(snap(o.ptB.x, o.ptB.z), snap(o.ptA.x, o.ptA.z));
    if (r) { o.lenD = r.len; o.routeD = r; }
    o.ptB = { x: o.ptA.x, z: o.ptA.z };                   // target flips to ptA
    clearMarks();
    putMark(o.ptA.x, o.ptA.z, GUIDE_COL.grap.hex, 'Đón');  // square at the sender — returning goods (VIEC code72)
    toast('Không ai đợi — theo cờ xanh trên bản đồ quay lại trả hàng cho người gửi', 'Nobody waits — follow the green flag back to the sender', '#ffb347');
  }

  let askN = null;
  function key(e) {
    if (e.code !== 'KeyY' && e.code !== 'KeyN') return false;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return false;
    if (!gs.started || gs.paused) return false;
    // Y answers Grap only: a second press on a live order, or one just after the
    // offer ran out, must not fall through to another feature of the same key
    if (e.code === 'KeyY' && (S.phase === 'toPickup' || S.phase === 'toDrop' || (lostT > 0 && S.phase !== 'offer'))) {
      if (!e.repeat) toast(S.order ? 'Đơn này nhận rồi, cứ chạy tiếp đi.' : 'Đơn vừa hết giờ nhận, chờ đơn sau nhé.',
        S.order ? 'Already accepted — keep going' : 'That offer just ran out — wait for the next one', '#ffb347');
      return true;
    }
    if (S.phase === 'offer') {
      if (e.code === 'KeyY') { if (!e.repeat) accept(); return true; }
      if (!e.repeat) reject();
      return true;
    }
    if (e.code === 'KeyN' && !e.repeat && (S.phase === 'toPickup' || S.phase === 'toDrop')) {
      // one stray press must not throw away a 1.5M order: ask once, second press within 5 s cancels
      const now = performance.now();
      if (askN && askN.o === S.order && now - askN.t < 5000) { askN = null; cancelOrder(); return true; }
      askN = { o: S.order, t: now };
      toast(`Bấm N lần nữa để huỷ đơn ${fmt(S.order.pay)}.`, 'Press N again to cancel this order', '#ffb347');
      return true;
    }
    return false;
  }

  // ---- minimap: the route + the active point (no pillars, no gold rings — VIEC H).
  // VIEC code72: Grap = xanh lá cả đón lẫn giao; đón/giao phân biệt bằng HÌNH và
  // CHỮ (đón = ô vuông "Đón", giao = lá cờ "Giao"); chưa lấy hàng thì chưa hiện
  // điểm giao; chỉ vẽ đường kẻ + kim khi Grap là việc thắng trọng tài. ----
  if (ctx.hud && ctx.hud.addMapLayer) {
    const flagLayer = (g, W2M, MS, big) => {
      const o = S.order;
      if (!o || (S.phase !== 'toPickup' && S.phase !== 'toDrop')) return;
      const en = !!(ctx.state && ctx.state.lang === 'en');
      const goPickup = S.phase === 'toPickup';
      const backBom = !goPickup && o.sp === 'bom' && o.leg === 2;
      const tgt = goPickup ? o.ptA : (backBom ? o.ptA : o.ptB);
      const k = big ? (MS || 360) / 360 : 1;
      if (!isGuide('grap')) {
        // not the winner: faint small dot only — no line, no needle
        const [fx, fy] = W2M(tgt.x, tgt.z);
        g.globalAlpha = 0.4; g.fillStyle = GUIDE_COL.grap.css;
        g.beginPath(); g.arc(fx, fy, 2.5 * k, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1;
        return;
      }
      const line = (pts, col) => {
        g.strokeStyle = col; g.lineWidth = 3 * k; g.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const [x, y] = W2M(pts[i].x, pts[i].z);
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      };
      // one route line at a time — the active leg only, in the colour of the flag it leads to
      line(goPickup ? o.routeP.pts : o.routeD.pts, (goPickup || backBom) ? '#00d26a' : '#ffd166');
      const word = (vi, en2) => (en ? en2 : vi);
      // VIEC code86: from accept on, BOTH flags on both maps — green at the
      // pickup, yellow at the drop. Scale with map size (MS) like other layers.
      // Orders run 300-900 m: outside the ±250 m minimap the flag would be off
      // the frame, so pin it to the edge (same trick as the story star).
      const fh = big ? Math.max(32, MS / 14) : MS / 14;  // flag height in px
      const pad = fh + 6;
      // both maps are square: only a spot really outside the frame is moved,
      // along the line from the centre, so it still shows the right direction
      const pin = (wx, wz) => {
        const [x, y] = W2M(wx, wz);
        const dx = x - MS / 2, dy = y - MS / 2;
        const r = Math.max(Math.abs(dx), Math.abs(dy)), lim = MS / 2 - pad;
        return r > lim ? [MS / 2 + dx * lim / r, MS / 2 + dy * lim / r] : [x, y];
      };
      const flag = (x, y, col) => { if (big && g.topFlags) g.topFlags.push(() => paintFlag(x, y, col)); else paintFlag(x, y, col); };   // big map: above the player's arrow
      const paintFlag = (x, y, col) => {
        g.save();
        g.lineCap = 'round'; g.lineJoin = 'round';
        // pole: dark rim + light core, else it vanishes on the dark map
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - fh);
        g.strokeStyle = '#141414'; g.lineWidth = big ? 5 : 4; g.stroke();
        g.strokeStyle = '#f2f2f2'; g.lineWidth = big ? 2.4 : 1.8; g.stroke();
        // triangular pennant: chunky (≈0.7 fh tall), dark rim then colour fill
        const fw = fh * 0.9;
        g.beginPath();
        g.moveTo(x + 1, y - fh);
        g.lineTo(x + 1 + fw, y - fh * 0.68);
        g.lineTo(x + 1, y - fh * 0.3);
        g.closePath();
        g.strokeStyle = '#141414'; g.lineWidth = big ? 3.2 : 2.4; g.stroke();
        g.fillStyle = col; g.fill();
        g.restore();
      };
      const [ax, ay] = pin(o.ptA.x, o.ptA.z);
      const [bx, by] = pin(o.ptB.x, o.ptB.z);
      flag(ax, ay, '#00d26a');
      // sua2 bug3: bom leg 2 — ptB was flipped onto the sender, so a yellow
      // "Giao" flag there would double-mark the Đón square; draw it only on leg 1
      if (!backBom) flag(bx, by, '#ffd166');
      const cap = (x, y, t, col) => {
        g.goalName = g.imp = true;   // the big map keeps only important names
        g.font = '800 ' + Math.round((big ? 13 : 10) * k) + 'px system-ui,sans-serif';
        const rt = x > MS * 0.72;
        g.textAlign = rt ? 'right' : 'left'; g.textBaseline = 'middle';
        const cx = x + (rt ? -5 : fh + 5), cy = y - fh * 0.68;
        g.lineWidth = 3 * k; g.strokeStyle = 'rgba(0,0,0,0.9)'; g.strokeText(t, cx, cy);
        g.fillStyle = col; g.fillText(t, cx, cy); g.textAlign = 'left';
        g.goalName = g.imp = false;
      };
      cap(ax, ay, word('Đón', 'Pick'), '#5dffa8');
      if (!backBom) cap(bx, by, word('Giao', 'Drop'), '#ffd166');
      // arrow at the rider pointing at the target + metre count (VIEC code43 r2)
      const p = ps();
      if (p) {
        const [px, py] = W2M(p.x, p.z);
        const [tx, ty] = pin(tgt.x, tgt.z);
        g.save(); g.translate(px, py); g.rotate(Math.atan2(ty - py, tx - px));
        g.beginPath(); g.moveTo(9 * k, 0); g.lineTo(-4 * k, 5.5 * k); g.lineTo(-4 * k, -5.5 * k); g.closePath();
        g.fillStyle = ((goPickup || backBom) ? '#00d26a' : '#ffd166'); g.fill(); g.restore();
        // sua2 bug4: same route-length standard as the tracker (choiC-1 mục 4)
        const dm = Math.round(liveD(p, tgt));
        const spot = (goPickup || backBom ? o.spotA : o.spotB).vi || '';
        // sua2 bug3: bom leg 2 leads back to the sender — say Đón, not Giao
        const lab = 'Grap · ' + word((goPickup || backBom) ? 'Đón' : 'Giao', (goPickup || backBom) ? 'Pick' : 'Drop') +
          (spot ? ': ' + spot : '') + ' · ' + (dm >= 1000 ? (dm / 1000).toFixed(1) + 'km' : dm + ' m');
        g.font = 'bold ' + Math.round(11 * k) + 'px system-ui,sans-serif';
        g.textAlign = 'left'; g.textBaseline = 'middle';
        g.lineWidth = 3 * k; g.strokeStyle = 'rgba(0,0,0,0.9)';
        g.strokeText(lab, tx + 8 * k, ty + 8 * k);
        g.fillStyle = '#fff'; g.fillText(lab, tx + 8 * k, ty + 8 * k);
      }
    };
    flagLayer.over = true;
    ctx.hud.addMapLayer(flagLayer);
  }

  // ---- phone app: "Grap" — Chạy kiếm tiền ----
  const page = {
    html(api) {
      const st = stats;
      const r = rating();
      const ph = S.phase;
      const stVi = ph === 'offer' ? 'Có đơn mới — nhận bằng Y' :
        ph === 'toPickup' ? 'Đang tới điểm đón' : ph === 'toDrop' ? 'Đang chở hàng/khách' :
        (S.wang || S.wkh) ? (S.cool > 0 ? `Nghỉ ${Math.ceil(S.cool)} s…` : 'Đang online, chờ đơn…') : 'Đang tắt';
      const tog = (on, act, icon, vi, en) =>
        `<button class="ph-btn${on ? ' on' : ''}" data-act="x:${act}"><span class="em">${icon}</span>` +
        `<span>${vi}<small>${en}</small></span><span class="r">${on ? 'BẬT' : 'TẮT'}</span></button>`;
      return `<div class="ph-card" style="font-weight:800">🟢 GRAP — chạy kiếm tiền</div>` +
        `<div class="ph-card"><div style="font-weight:700;margin-bottom:4px">CHẠY KIẾM TIỀN <span style="float:right;color:#8ff5b2">${stVi}</span></div>` +
        tog(S.wang, 'want:hang', '📦', 'Nhận đơn giao hàng', 'Take delivery orders') +
        tog(S.wkh, 'want:khach', '🛵', 'Nhận khách', 'Take passengers') +
        (ph === 'toPickup' || ph === 'toDrop' ? `<button class="ph-btn" data-act="x:cancel"><span class="em">🛑</span><span>Hủy đơn<small>Không được tiền · nghỉ 20 s</small></span></button>` : '') +
        `<div class="ph-row"><span>Đơn đã chạy · Orders</span><b>${st.done}</b></div>` +
        `<div class="ph-row"><span>Đã kiếm · Earned</span><b>${fmt(st.money)}</b></div>` +
        `<div class="ph-row"><span>Chuỗi đơn sạch · Chain</span><b>${S.chain}/${CHAIN_N}</b></div>` +
        `<div class="ph-row"><span>Đánh giá · Rating</span><b>${st.ratings.length ? '⭐ ' + r.toFixed(2) + ` (${st.ratings.length}/20)` : 'chưa có'}</b></div>` +
        api.msgHtml();
    },
    live() { return {}; },
    sig() { return S.phase + ':' + S.wang + S.wkh + ':' + Math.ceil(S.cool) + ':' + (S.order ? S.order.pay : 0) + ':' + S.chain; },
    act(name, api) {
      const [a, arg] = name.split(':');
      if (a === 'want') {
        if (arg === 'hang') S.wang = !S.wang;
        else if (arg === 'khach') S.wkh = !S.wkh;
        save();
        if ((S.wang || S.wkh) && S.phase === 'off') { S.phase = 'idle'; S.nextT = newDelay(); }
        api.msg(S.wang || S.wkh ? 'Đã bật nhận đơn Grap' : 'Đã tắt nhận đơn', S.wang || S.wkh);
        return undefined;
      }
      if (a === 'cancel') { cancelOrder(); return 'close'; }
      return undefined;
    },
  };
  function tryRegister() {
    const ph = (ctx.addons || []).find((a) => a.id === 'phone');
    if (!ph || typeof ph.registerApp !== 'function' || api.phoneApp) return;
    api.phoneApp = !!ph.registerApp({
      id: 'grap', icon: '🟢', vi: 'Chạy Grap', en: 'Grap — earn money',
      bg: 'linear-gradient(135deg,#00c853,#00873a)', open: () => page,
    });
  }

  const api = {
    id: 'gig',
    phoneApp: false,
    helpTitle: ['Grap (điện thoại)', 'Grap (phone)'],
    help: [
      { key: 'I → Chạy Grap', vi: 'Bật nhận đơn giao hàng / nhận khách, đơn tự hiện sau 5-20 s', en: 'Toggle delivery/passenger orders; one pops every 5-20 s' },
      { key: 'Y / N', vi: 'Nhận / bỏ đơn mới (12 s); giữa đơn: bấm N hai lần = hủy', en: 'Accept / reject an offer; N twice mid-order = cancel' },
    ],
    get state() {
      const o = S.order;
      return {
        phase: S.phase, wang: S.wang, wkh: S.wkh, offerT: S.offerT, cool: S.cool,
        order: o ? {
          kind: o.kind, goods: o.goods, spotA: o.spotA.id, spotB: o.spotB.id,
          spotAvi: o.spotA.vi, spotBvi: o.spotB.vi, lenP: Math.round(o.routeP.len), lenD: Math.round(o.lenD),
          pay: o.pay, mult: o.mult, late: o.late, spilled: o.spilled, rough: o.rough, t0: Math.round(o.t0), par: Math.round(o.par),
          ptA: o.ptA, ptB: o.ptB, pax: o.pax ? o.pax.st : null, crate: !!o.crate,
          // VIEC code63: special-kind state for tests
          sp: o.sp, adv: o.adv, intact: o.intact, leg: o.leg, bail: o.bail, vomit: o.vomit,
          switched: o.switched, traveled: Math.round(o.traveled), lenDall: Math.round(o.lenDall),
          spotB2: o.spotB2 ? o.spotB2.id : null,
          toR: o.toR ? o.toR.vi : null,   // LOI #23: ĐƠN TO reason for tests
        } : null,
        chain: S.chain, lastSp: S.lastSp,   // VIEC code63
      };
    },
    stats() { return { ...stats, rating: rating(), offers: dbg.offers, expired: dbg.expired, rejected: dbg.rejected, lastMsg: dbg.lastMsg }; },
    fare,
    accept, reject,
    cancel: (vi, en) => cancelOrder(vi, en),   // VIEC code70: caller line (sleep/race)
    setWant(kind, on) {
      if (kind === 'hang') S.wang = !!on; else if (kind === 'khach') S.wkh = !!on;
      save();
      if ((S.wang || S.wkh) && S.phase === 'off') { S.phase = 'idle'; S.nextT = newDelay(); }
      if (!(S.wang || S.wkh) && S.phase === 'idle') { S.phase = 'off'; }
    },
    key, update,
    start() { tryRegister(); },
    frame(dt) {
      if (!api.phoneApp && gs.started) tryRegister();
      if (S.phase === 'offer' && offerEl) { domOfferTick -= dt; if (domOfferTick <= 0) { domOfferTick = 0.25; showOffer(); } }
      syncTrack();
    },
    debug: {
      // test hooks — bypass the delay, force a kind, force late/spill
      make(kind, avoid, forceSp) { S.wang = S.wkh = true; S.cool = 0; return startOffer(kind || undefined, avoid || null, forceSp || null); },
      offerNow() { S.nextT = 0; return canOffer(); },
      // VIEC code63: force a special kind / set the streak / count fake orders
      forceSp(id) {
        // VIEC code63: force a special kind — base kind comes from the table
        const sp = SP_BY_ID[id];
        S.wang = S.wkh = true; S.cool = 0; S.order = null; S.phase = 'idle';
        return startOffer(sp ? sp.base : undefined, null, id);
      },
      chain(n) { S.chain = n | 0; return S.chain; },
      batch(n) {
        // no driving: make + discard n orders, return kind counts + hour menu hits
        S.wang = S.wkh = true;   // makeOrder() needs at least one kind enabled
        const out = { n: 0, normal: 0, kinds: {}, hours: {}, goods: {}, noRepeat: true };
        let last = null;
        for (let i = 0; i < (n | 0); i++) {
          const o = makeOrder();
          if (!o) continue;
          out.n++;
          const key = o.sp || 'normal';
          out.kinds[key] = (out.kinds[key] || 0) + 1;
          const hKey = String(Math.floor(hours()));
          out.hours[hKey] = (out.hours[hKey] || 0) + 1;
          if (o.goods) out.goods[o.goods] = (out.goods[o.goods] || 0) + 1;
          if (o.sp && o.sp === last) out.noRepeat = false;
          last = o.sp || null;
        }
        out.hour = hours();
        return out;
      },
      // force the goods name of the live offer (liquid-spill test)
      goods(name) { if (S.order) S.order.goods = name; return S.order && S.order.goods; },
      // VIEC task 4: expose the spot table so a test can scan every
      // pickup/drop point for water / wall / rail placement
      spotList() { return spots().map((s) => ({ id: s.id, vi: s.vi, x: s.x, z: s.z })); },
      forceLate() { if (S.order) S.order.late = true; },
      forceSpill() { if (S.order) { S.order.spilled = true; S.order.rough = true; } },
      // VIEC code70: test hook — fast-forward the odometer so 'doicho' reroutes now
      halfNow() { if (S.order) S.order.traveled = Math.max(S.order.traveled, S.order.lenD); return !!S.order; },
      teleportTo(pt) {
        // player.teleport drags the ridden vehicle along (bkey_test pattern)
        const p = ps(), v = vOf();
        if (!p || !pt) return false;
        if (v) { v.state.vx = 0; v.state.vz = 0; v.state.speed = 0; }
        ctx.player.teleport(pt.x, pt.z, p.heading || 0);
        return true;
      },
      info() {
        const p = ps(), o = S.order, v = vOf();
        return { phase: S.phase, rating: rating(), n: stats.ratings.length, spots: spots().length, recent: recent.slice(), px: p && p.x, pz: p && p.z, dead: !!(p && p.dead),
          // pax gates in pickupReached (diag for the ong-board flake)
          gone: !!(o && o.pax && o.pax.gone), brd: !!(o && o.boarded), tw: twoWheeler(),
          vw: v ? (v.type || '?') : null, vs: v && v.state ? (v.state.speed || 0) : null,
          sp: o ? o.sp : null, chain: S.chain };
      },
    },
  };
  let domOfferTick = 0;
  ctx.gig = api;
  return api;
}