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

const SAVE_KEY = 'hanoi36_gig';
const OFFER_T = 12;              // s before an unaccepted order drifts away
const COOL_CANCEL = 20;          // s cooldown after cancelling a live order
const LANE_OK = 8;               // arrival radius for pickup/drop
const SPEED_OK = 5;              // ... and below this m/s

const GOODS = [
  ['🍜', 'phở'], ['🍜', 'bún chả'], ['🧋', 'trà sữa'], ['🥖', 'bánh mì'],
  ['🍲', 'lẩu'], ['💐', 'hoa'], ['🎂', 'bánh sinh nhật'], ['📄', 'tài liệu'],
  ['👕', 'áo quần'], ['🍺', 'thùng bia'], ['🍊', 'chậu quất'], ['🐓', 'con gà sống'],
];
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
  function makeOrder(forceKind, avoid) {
    const p = ps(); if (!p) return null;
    const kinds = forceKind ? [forceKind] : [];
    if (!forceKind) {
      if (S.wang) kinds.push('hang');
      if (S.wkh) kinds.push('ong');
    }
    if (!kinds.length) return null;
    const kind = pick(kinds);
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
      const f = fare(kind, Math.round(rd.len), { hours: hours(), raining: raining() });
      const [gIcon, gName] = kind === 'hang' ? pick(GOODS) : ['', ''];
      recent.push(a.id, b.id);
      while (recent.length > 10) recent.shift();       // 5 orders × 2 spots
      dbg.offers++;
      const o = {
        kind, goods: gName, gIcon, spotA: a, spotB: b,
        ptA: { x: 0, z: 0 }, ptB: { x: 0, z: 0 },      // set by fixPickupPt below
        routeP: ra, routeD: rd, lenD: rd.len,
        pay: f.pay, mult: f.mult, why: f.why, t0: 0, par: rd.len / 9 + (kind === 'ong' ? 25 : 15),
        late: false, spilled: false, rough: false, done: false, pickedUp: false, boarded: false,
        pax: null, sender: null, receiver: null, crate: null,
      };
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
    // VIEC code61: same compaction as the offer box; max-width 270->240 keeps the
    // tracker's left edge clear of #grapBubble at 900x560
    trackEl.style.cssText = 'position:fixed;right:10px;bottom:164px;z-index:40;display:none;' +
      'background:rgba(10,14,20,.88);border:1px solid #00d26a;border-radius:10px;padding:6px 10px;' +
      'color:#e8f5e9;font:11.5px/1.4 system-ui,sans-serif;min-width:210px;max-width:240px;pointer-events:none;';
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
    const kindVi = o.kind === 'ong' ? 'Xe ôm · khách' : ('Giao hàng · ' + o.goods);
    offerEl.innerHTML =
      `<div style="font-weight:800;color:#8ff5b2">Đơn Grap mới <span style="float:right;color:#ffd166">${Math.ceil(S.offerT)} s</span></div>` +
      `<div>${kindVi}</div>` +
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
  function syncTrack() {
    dom();
    if (!trackEl) return;
    const o = S.order, p = ps();
    if (!o || !p || (S.phase !== 'toPickup' && S.phase !== 'toDrop')) {
      if (trackTxt !== '') { trackEl.style.display = 'none'; trackTxt = ''; }
      return;
    }
    const goPickup = S.phase === 'toPickup';
    const tgt = goPickup ? o.ptA : o.ptB;
    const d = Math.hypot(p.x - tgt.x, p.z - tgt.z);
    const head = goPickup
      ? (o.kind === 'ong' ? 'ĐANG TỚI ĐÓN KHÁCH' : 'ĐANG TỚI LẤY HÀNG')
      : (o.kind === 'ong' ? 'ĐANG CHỞ KHÁCH' : 'ĐANG CHỞ HÀNG · ' + o.goods);
    const spot = goPickup ? o.spotA.vi : o.spotB.vi;
    // VIEC code61: dropped the "Theo mũi tên..." line — at 900x560 the 3rd wrapped
    // line pushed the tracker onto #grapBubble/#tp-tip/corner toast
    const html =
      `<div style="font-weight:800;color:${goPickup ? '#8ff5b2' : '#ffd166'}">${head}</div>` +
      `<div>${goPickup ? 'Cờ xanh' : 'Cờ vàng'}: ${spot} · còn ${dm(d)}</div>`;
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
          if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach((x) => x.dispose());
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
  function spawnMarks(o) {
    clearMarks();
    const T = ctx.THREE, sc = ctx.scene, c = ctx.city;
    if (!T || !sc) return;
    const gy = (x, z) => (c && c.groundY ? (c.groundY(x, z) || 0) : 0);
    const put = (x, z, color) => {
      const y = gy(x, z);
      const paint = makePaintAt(x, z, y, color);
      const flag = makeFlagAt(x + 1.8, z, gy(x + 1.8, z), color);
      sc.add(paint, flag);
      marks.push(paint, flag);
    };
    put(o.ptA.x, o.ptA.z, 0x00d26a);   // pickup: green flag + stop square
    put(o.ptB.x, o.ptB.z, 0xffd166);   // drop: gold flag + stop square
  }

  // ---- order lifecycle ----
  const walking = [];            // pax handles walking off after pickup/drop
  function newDelay() {
    const r = rating();
    return (r > 4.7 && stats.ratings.length >= 5) ? 3 + Math.random() * 5 : 5 + Math.random() * 15;
  }
  function startOffer(forceKind, avoid) {
    const o = makeOrder(forceKind, avoid);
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
    // people appear only at the pickup/drop of an ACTIVE order (VIEC B)
    if (o.kind === 'ong') {
      o.pax = spawnPerson(o.ptA.x, o.ptA.z, { tpl: pick([2, 4, 6]), hat: 'helmet', hatColor: pick([0xcc2233, 0x2266cc, 0xeeeeee, 0x222222]), name: 'Khách' });
    } else {
      o.sender = spawnPerson(o.ptA.x, o.ptA.z, { tpl: pick([2, 4, 6]), name: 'Người gửi' });
      o.receiver = spawnPerson(o.ptB.x, o.ptB.z, { tpl: pick([2, 4, 6]), name: 'Người nhận' });   // waves at the destination (VIEC H)
    }
    spawnMarks(o);
    // say WHAT to do next (bug report: pressing Y left the rider with no idea
    // how to deliver — the offer box vanishes and the flag is far away)
    toast(o.kind === 'ong'
      ? `Nhận đơn — đến CỜ XANH đón khách: ${o.spotA.vi} · cách ${dm(o.routeP.len)}`
      : `Nhận đơn ${o.goods} — đến CỜ XANH lấy hàng: ${o.spotA.vi} · cách ${dm(o.routeP.len)}`,
      'Order accepted — follow the green flag and the minimap arrow', '#00d26a');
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
    const p = ps();
    if (p) {
      const r = route(snap(p.x, p.z), snap(o.ptB.x, o.ptB.z));
      if (r) { o.routeD = r; o.lenD = r.len; }
    }
    S.phase = 'toDrop';
  }
  function pickupReached(o) {
    if (o.kind === 'hang') {
      if (o.pickedUp) return;
      o.pickedUp = true;
      bubble(pick(L_RECV), 'Người gửi');
      if (o.sender) walkAway(o.sender);
      addCrate(o);
      beginDrop(o);
      toast(`Đã lấy hàng — giao đến CỜ VÀNG: ${o.spotB.vi} · cách ${dm(o.lenD)}`,
        'Goods loaded — follow the gold flag to the drop-off', '#ffd166');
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
      bubble(pick(L_BOARD), 'Khách');
      const done = () => { if (S.order === o && S.phase === 'toPickup') beginDrop(o); };
      let ok = false;
      try { ok = o.pax.board({ onSeated: done }); } catch { ok = false; }    // never wedge: retry next frame
      o.boarded = !!ok;                                    // pax climbs on in ~1 s
      if (ok) toast(`Đã đón khách — chở đến CỜ VÀNG: ${o.spotB.vi} · cách ${dm(o.lenD)}`,
        'Passenger aboard — head to the gold flag', '#ffd166');
    }
  }
  function cleanOrder(o) {
    dropCrate(o);
    for (const key of ['pax', 'sender', 'receiver']) {
      const q = o[key];
      if (q && !q.gone) { try { q.dispose(); } catch { /* ok */ } }
      o[key] = null;
    }
  }
  function cancelOrder(vi) {
    const o = S.order;
    if (!o || (S.phase !== 'toPickup' && S.phase !== 'toDrop')) return false;
    stats.cancels++; save();
    if (o.pax && o.pax.st === 'seat') { try { o.pax.alight({}); } catch { /* ok */ } }
    cleanOrder(o); clearMarks();
    S.phase = 'idle'; S.order = null; S.cool = COOL_CANCEL; S.nextT = COOL_CANCEL;
    toast(vi || '🛵 Đã hủy đơn Grap — không có tiền', 'Grap order cancelled — no pay', '#ffb347');
    return true;
  }
  function complete(o) {
    const p = ps();
    o.done = true;
    const fell = o.kind === 'ong' && o.rough;               // passenger falls off a rough ride
    const spilled = o.kind === 'hang' && o.spilled;
    const late = o.late;
    const f = fare(o.kind, Math.round(o.lenD), { hours: hours(), raining: raining(), late, spilled, mult: o.mult });
    let tip = 0;
    if (!late && !spilled && !fell && !o.rough && Math.random() < 0.25) tip = (5 + Math.floor(Math.random() * 16)) * 1000;
    const total = f.pay + tip;
    if (p) p.money = (p.money || 0) + total;
    stats.done++; stats.money += total; stats.tips += tip;
    const star = (spilled || fell) ? 2 : late ? 3 : o.rough ? 4 : 5;
    stats.ratings.push(star);
    while (stats.ratings.length > 20) stats.ratings.shift();
    save();
    if (o.kind === 'ong') {
      bubble(late ? L_LATE : (fell || o.rough) ? pick(L_ROUGH) : pick(L_ARR_OK), 'Khách');
      if (o.pax) { const q = o.pax; try { q.alight({ after: () => walkAway(q) }); } catch { /* ok */ } }
    } else {
      bubble(spilled ? L_SPILL : late ? L_LATE : pick(L_DELIV), 'Người nhận');
      if (o.receiver) walkAway(o.receiver);
    }
    if (o.sender) walkAway(o.sender);
    dropCrate(o);
    // plain-money wording (VIEC code43 r2): "Đơn xong: 36.000₫, khách bo 17.000₫"
    toast(`Đơn xong: ${fmt(f.pay)}${tip ? `, khách bo ${fmt(tip)}` : ''}${late ? ' (trễ -30%)' : spilled || fell ? ' (rơi đổ -50%)' : ''}`,
      `Order done: ${fmt(total)} earned · ${star} star`, '#00d26a');
    S.order = null; S.phase = 'idle'; S.nextT = newDelay(); S.cool = 0;
    clearMarks();
  }

  function update(h) {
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
      if (wanted() || missionOn() || storyBusy() || gs.paused) { dbg.expired++; toIdle(2); return; }
      S.offerT -= h;
      if (S.offerT <= 0) { dbg.expired++; toast('Chậm tay, đơn sang tài xế khác rồi.', 'Too slow — another driver grabbed it', '#ffb347'); toIdle(); }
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
    if (o.late === false && o.t0 > o.par + 25) o.late = true;
    if (S.phase === 'toDrop' && !paxAboard(o, h, spd)) return;   // the customer stands somewhere: no ride, no drop
    const tgt = S.phase === 'toPickup' ? o.ptA : o.ptB;
    const d = Math.hypot(p.x - tgt.x, p.z - tgt.z);
    if (S.phase === 'toPickup') {
      if (d < LANE_OK) pickupReached(o);
    } else if (d < LANE_OK && (spd < SPEED_OK || d < 4)) {
      complete(o);
    }
  }

  function key(e) {
    if (e.code !== 'KeyY' && e.code !== 'KeyN') return false;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return false;
    if (!gs.started || gs.paused) return false;
    if (S.phase === 'offer') {
      if (e.code === 'KeyY') { if (!e.repeat) accept(); return true; }
      if (!e.repeat) reject();
      return true;
    }
    if (e.code === 'KeyN' && !e.repeat && (S.phase === 'toPickup' || S.phase === 'toDrop')) {
      cancelOrder();
      return true;
    }
    return false;
  }

  // ---- minimap: the route + both points (no pillars, no gold rings — VIEC H) ----
  if (ctx.hud && ctx.hud.addMapLayer) {
    ctx.hud.addMapLayer((g, W2M) => {
      const o = S.order;
      if (!o || (S.phase !== 'toPickup' && S.phase !== 'toDrop')) return;
      const line = (pts, col) => {
        g.strokeStyle = col; g.lineWidth = 3; g.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const [x, y] = W2M(pts[i].x, pts[i].z);
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      };
      if (S.phase === 'toPickup') line(o.routeP.pts, 'rgba(0,210,106,.85)');
      else {
        line(o.routeD.pts, 'rgba(255,209,102,.9)');
        const [bx, by] = W2M(o.ptB.x, o.ptB.z);
        g.fillStyle = '#ff5544'; g.fillRect(bx - 1, by - 12, 2, 12);
        g.beginPath(); g.moveTo(bx + 1, by - 12); g.lineTo(bx + 9, by - 9); g.lineTo(bx + 1, by - 6); g.fill();
      }
      // pickup marker: small green square (no circles — VIEC code43 r2)
      const [ax, ay] = W2M(o.ptA.x, o.ptA.z);
      g.fillStyle = '#00d26a'; g.strokeStyle = '#000'; g.lineWidth = 1;
      g.fillRect(ax - 2.5, ay - 2.5, 5, 5); g.strokeRect(ax - 2.5, ay - 2.5, 5, 5);
      // arrow at the rider pointing at the target + metre count (VIEC code43 r2)
      const p = ps();
      if (p) {
        const tgt = S.phase === 'toPickup' ? o.ptA : o.ptB;
        const [px, py] = W2M(p.x, p.z);
        const [tx, ty] = W2M(tgt.x, tgt.z);
        g.save(); g.translate(px, py); g.rotate(Math.atan2(ty - py, tx - px));
        g.beginPath(); g.moveTo(9, 0); g.lineTo(-4, 5.5); g.lineTo(-4, -5.5); g.closePath();
        g.fillStyle = '#8ff5b2'; g.fill(); g.restore();
        g.fillStyle = '#fff'; g.font = 'bold 11px system-ui,sans-serif';
        g.fillText(Math.round(Math.hypot(p.x - tgt.x, p.z - tgt.z)) + ' m', tx + 6, ty + 4);
      }
    });
  }

  // ---- phone app: "Grap" — Gọi xe (như cũ) + Chạy kiếm tiền ----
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
        `<div class="ph-card"><div style="font-weight:700;margin-bottom:4px">GỌI XE</div>` +
        `<button class="ph-btn" data-act="x:goride"><span class="em">🛵</span><span>Gọi xe<small>Màn hình gọi xe như cũ</small></span></button></div>` +
        `<div class="ph-card"><div style="font-weight:700;margin-bottom:4px">CHẠY KIẾM TIỀN <span style="float:right;color:#8ff5b2">${stVi}</span></div>` +
        tog(S.wang, 'want:hang', '📦', 'Nhận đơn giao hàng', 'Take delivery orders') +
        tog(S.wkh, 'want:khach', '🛵', 'Nhận khách', 'Take passengers') +
        (ph === 'toPickup' || ph === 'toDrop' ? `<button class="ph-btn" data-act="x:cancel"><span class="em">🛑</span><span>Hủy đơn<small>Không được tiền · nghỉ 20 s</small></span></button>` : '') +
        `<div class="ph-row"><span>Đơn đã chạy · Orders</span><b>${st.done}</b></div>` +
        `<div class="ph-row"><span>Đã kiếm · Earned</span><b>${fmt(st.money)}</b></div>` +
        `<div class="ph-row"><span>Đánh giá · Rating</span><b>${st.ratings.length ? '⭐ ' + r.toFixed(2) + ` (${st.ratings.length}/20)` : 'chưa có'}</b></div>` +
        api.msgHtml();
    },
    live() { return {}; },
    sig() { return S.phase + ':' + S.wang + S.wkh + ':' + Math.ceil(S.cool) + ':' + (S.order ? S.order.pay : 0); },
    act(name, api) {
      const [a, arg] = name.split(':');
      if (a === 'goride') { if (api.go) api.go('ride'); return undefined; }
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
      id: 'grap', icon: '🟢', vi: 'Grap', en: 'Grap — earn money',
      bg: 'linear-gradient(135deg,#00c853,#00873a)', open: () => page,
    });
  }

  const api = {
    id: 'gig',
    phoneApp: false,
    helpTitle: ['Grap (điện thoại)', 'Grap (phone)'],
    help: [
      { key: 'I → Grap', vi: 'Bật nhận đơn giao hàng / nhận khách, đơn tự hiện sau 5-20 s', en: 'Toggle delivery/passenger orders; one pops every 5-20 s' },
      { key: 'Y / N', vi: 'Nhận / bỏ đơn mới (12 s); giữa đơn: N = hủy', en: 'Accept / reject an offer; N mid-order = cancel' },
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
        } : null,
      };
    },
    stats() { return { ...stats, rating: rating(), offers: dbg.offers, expired: dbg.expired, rejected: dbg.rejected, lastMsg: dbg.lastMsg }; },
    fare,
    accept, reject,
    cancel: () => cancelOrder(),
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
      make(kind, avoid) { S.wang = S.wkh = true; S.cool = 0; return startOffer(kind || undefined, avoid || null); },
      offerNow() { S.nextT = 0; return canOffer(); },
      // VIEC task 4: expose the spot table so a test can scan every
      // pickup/drop point for water / wall / rail placement
      spotList() { return spots().map((s) => ({ id: s.id, vi: s.vi, x: s.x, z: s.z })); },
      forceLate() { if (S.order) S.order.late = true; },
      forceSpill() { if (S.order) { S.order.spilled = true; S.order.rough = true; } },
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
          vw: v ? (v.type || '?') : null, vs: v && v.state ? (v.state.speed || 0) : null };
      },
    },
  };
  let domOfferTick = 0;
  ctx.gig = api;
  return api;
}