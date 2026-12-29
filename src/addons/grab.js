// grab.js — "Grap" phone app: book a xe ôm, the driver rides to you along the
// road graph, you ride pillion to a landmark / the mission target and pay by
// distance (rain and night surcharge). One self-driven rider mesh (scooter +
// driver + passenger), built once and reused; it is a ghost (no physics), so
// it never touches 32_vehicles / 25_traffic.
//   Phone (I) → Grap: pick a destination; ⏩ fast-forward / 🛑 cancel buttons.
//   During the ride: E or F = get off early (pay the distance so far).
// API: ctx.grab = { state, book(destId), cancel(), stats(), dests() }.
import { buildScooter } from '../world/36_scooter.js';
import { getLib } from '../world/35_chars.js';

const OPEN_FEE = 24000, PER_KM = 120000;        // ₫ — same rate the player earns carrying a passenger (gig.js fare 'ong')
const SPD = 12.5, SPD_TURN = 5.5, ACC = 4, BRAKE = 7;   // m/s, m/s²
const FAST = 3;                                // fast-forward multiplier
const LANE = 1.6;                              // keep right of the centre line
const WAIT_MAX = 60;                           // driver waits this long at pickup (s)
const SAVE_KEY = 'hanoi36_grab';
const RIDE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ShiftRight', 'Space', 'KeyJ', 'KeyK', 'KeyG']);

const DESTS = [
  { id: 'mission', icon: '🎯', vi: 'Mục tiêu nhiệm vụ', en: 'Mission target' },
  // the lake ring road (r ≈ 262) on the Ngọc Sơn side — the temple itself is on an island
  { id: 'hoguom', icon: '🐢', vi: 'Hồ Gươm', en: 'Hoan Kiem Lake', at: () => ({ x: 209, z: -157 }) },
  { id: 'phoco', icon: '🏮', vi: 'Phố cổ', en: 'Old Quarter', at: (P) => P.oqCenter },
  { id: 'badinh', icon: '🏛️', vi: 'Lăng Bác · Ba Đình', en: 'Ba Dinh Square', at: (P) => P.baDinh },
  { id: 'tranquoc', icon: '🛕', vi: 'Chùa Trấn Quốc', en: 'Tran Quoc Pagoda', at: (P) => P.tranQuoc },
  { id: 'longbien', icon: '🌉', vi: 'Chân cầu Long Biên', en: 'Long Bien Bridge', at: () => ({ x: 900, z: -160 }) },
  { id: 'duongtau', icon: '🚂', vi: 'Phố đường tàu', en: 'Train Street', at: (P) => (P.trainSt ? { x: P.trainSt.x, z: P.trainSt.z0 - 60 } : null) },
  { id: 'dothi', icon: '🏙️', vi: 'Khu đô thị mới', en: 'New urban area', at: (P) => P.modern },
  { id: 'nha', icon: '🏠', vi: 'Về nhà (điểm xuất phát)', en: 'Home (start point)', at: (P) => P.start },
];
const DRIVER_LINES = [
  ['Anh ơi bám chắc nhé, em đi đường tắt!', 'Hold on tight, I know a shortcut!'],
  ['Hà Nội giờ này tắc lắm, em lách tí nhé.', 'Traffic is bad now, I will weave a bit.'],
  ['Cho em xin 5 sao nha anh!', 'Five stars please!'],
  ['Mũ bảo hiểm đây anh, đội vào kẻo phạt.', 'Here is a helmet, or the police will fine us.'],
];
const fmt = (n) => Math.round(n || 0).toLocaleString('vi-VN') + '₫';

export function create(ctx) {
  const gs = ctx.state;
  const S = {
    phase: 'idle',          // idle | coming | waiting | riding | leaving
    dest: null, path: null, cum: null, len: 0, s: 0, v: 0,
    x: 0, z: 0, y: 0, heading: 0, waitT: 0, fast: false,
    rideFrom: 0, fare: 0, surge: 1, leaveT: 0, eta: 0, line: 0,
  };
  const stats = { rides: 0, done: 0, spent: 0, km: 0, cancels: 0 };
  try { Object.assign(stats, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { /* fresh */ }
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(stats)); } catch { /* private */ } };
  const dbg = { booked: 0, boarded: 0, arrived: 0, cancels: 0, lastMsg: '' };

  const ps = () => (ctx.player ? ctx.player.state : null);
  const toast = (vi, en, c) => { dbg.lastMsg = vi; if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, c || '#00d26a'); };
  const feed = (vi, en) => { try { if (ctx.feed && ctx.feed.post) ctx.feed.post(vi, en, 'grab'); } catch { /* optional */ } };
  const gy = (x, z) => (ctx.city && ctx.city.groundY ? ctx.city.groundY(x, z) : 0);
  const hours = () => (6 + gs.dayT * 24) % 24;

  // ---- road graph (built once, read-only) ----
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
  // nearest point on the road network: { x, z, ends: [[node, dist], ...] }
  function snap(x, z) {
    const g = graph(); if (!g) return null;
    const n = g.R.nearest(x, z);
    if (!n) return null;
    if (!n.edge) return { x: n.node.x, z: n.node.z, ends: [[g.nodes.indexOf(n.node), 0]] };
    const a = g.nodes[n.edge.a], b = g.nodes[n.edge.b];
    const px = a.x + (b.x - a.x) * n.t, pz = a.z + (b.z - a.z) * n.t;
    return { x: px, z: pz, edge: n.edge, ends: [[n.edge.a, Math.hypot(px - a.x, pz - a.z)], [n.edge.b, Math.hypot(px - b.x, pz - b.z)]] };
  }
  // Dijkstra from a set of [node, dist0] sources (graph is a few hundred nodes)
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
  function chain(prev, i) { const out = []; for (; i >= 0; i = prev[i]) out.push(i); return out; }   // i → source
  // road route between two snapped points → [{x,z}...], length
  function route(A, B) {
    const g = graph();
    if (A.edge && A.edge === B.edge) return { pts: [{ x: A.x, z: A.z }, { x: B.x, z: B.z }], len: Math.hypot(B.x - A.x, B.z - A.z) };
    const D = dijkstra(A.ends);
    let bi = -1, bd = Infinity;
    for (const [i, d] of B.ends) if (D.dist[i] + d < bd) { bd = D.dist[i] + d; bi = i; }
    if (bi < 0 || !isFinite(bd)) return null;
    const ids = chain(D.prev, bi).reverse();
    const pts = [{ x: A.x, z: A.z }, ...ids.map((i) => ({ x: g.nodes[i].x, z: g.nodes[i].z })), { x: B.x, z: B.z }];
    return { pts: dedupe(pts), len: bd };
  }
  function dedupe(pts) {
    const out = [];
    for (const p of pts) { const q = out[out.length - 1]; if (!q || Math.hypot(p.x - q.x, p.z - q.z) > 0.5) out.push(p); }
    return out.length > 1 ? out : [pts[0], pts[pts.length - 1]];
  }
  // shift the polyline to the right-hand lane (miter at the joints)
  function laneOffset(pts) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b.x - a.x, dz = b.z - a.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      const k = (i === 0 || i === pts.length - 1) ? 0.6 : 1;    // ends stay close to the kerb point
      out.push({ x: pts[i].x - dz * LANE * k, z: pts[i].z + dx * LANE * k });
    }
    return out;
  }
  // round the corners: a bike leans through a bend, it does not pivot on a point
  function rounded(pts) {
    if (pts.length < 3) return pts;
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      const l1 = Math.hypot(a.x - b.x, a.z - b.z), l2 = Math.hypot(c.x - b.x, c.z - b.z), r = Math.min(6, l1 * 0.45, l2 * 0.45);
      if (r < 0.4) { out.push(b); continue; }
      const p = { x: b.x + (a.x - b.x) / l1 * r, z: b.z + (a.z - b.z) / l1 * r }, q = { x: b.x + (c.x - b.x) / l2 * r, z: b.z + (c.z - b.z) / l2 * r };
      for (let k = 0; k <= 8; k++) {
        const t = k / 8, u = 1 - t;
        out.push({ x: u * u * p.x + 2 * u * t * b.x + t * t * q.x, z: u * u * p.z + 2 * u * t * b.z + t * t * q.z });
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  function setPath(raw) {
    const pts = rounded(raw);
    S.path = pts; S.cum = [0];
    for (let i = 1; i < pts.length; i++) S.cum.push(S.cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    S.len = S.cum[S.cum.length - 1]; S.s = 0;
    const p = pts[0]; S.x = p.x; S.z = p.z;
    if (pts.length > 1) S.heading = Math.atan2(pts[1].x - p.x, pts[1].z - p.z);
  }
  function at(s, out) {
    const c = S.cum, P = S.path;
    s = Math.max(0, Math.min(S.len, s));
    let i = 1; while (i < c.length - 1 && c[i] < s) i++;
    const t = (s - c[i - 1]) / ((c[i] - c[i - 1]) || 1);
    out.x = P[i - 1].x + (P[i].x - P[i - 1].x) * t; out.z = P[i - 1].z + (P[i].z - P[i - 1].z) * t; out.i = i;
    return out;
  }

  function destPoint(d) {
    if (d.id === 'mission') {
      const m = ctx.missions && ctx.missions.markers ? ctx.missions.markers() : [];
      const t = m.find((k) => k.kind === 'target') || m[0];
      return t ? { x: t.x, z: t.z } : null;
    }
    const P = (ctx.city && ctx.city.pois) || {};
    const p = d.at ? d.at(P) : null;
    return p && isFinite(p.x) && isFinite(p.z) ? { x: p.x, z: p.z } : null;
  }
  const raining = () => !!(ctx.weather && ctx.weather.isRaining && ctx.weather.isRaining());
  function surge() {
    let k = 1;
    if (raining()) k *= 1.3;
    const h = hours(); if (h >= 22 || h < 5) k *= 1.2;
    return k;
  }
  const fareFor = (m, k) => Math.round((OPEN_FEE + PER_KM * m / 1000) * k / 1000) * 1000;

  // quotes for every destination from where the player stands
  let quoteCache = null;
  function quotes() {
    const p = ps(); if (!p || !graph()) return [];
    const key = Math.round(p.x / 10) + ':' + Math.round(p.z / 10) + ':' + (ctx.missions && ctx.missions.markers ? ctx.missions.markers().length : 0);
    if (quoteCache && quoteCache.key === key) return quoteCache.list;
    const A = snap(p.x, p.z), k = surge(), list = [];
    if (A) {
      const D = dijkstra(A.ends);
      for (const d of DESTS) {
        const q = destPoint(d);
        if (!q) continue;
        const B = snap(q.x, q.z); if (!B) continue;
        let bd = Infinity;
        if (A.edge && A.edge === B.edge) bd = Math.hypot(B.x - A.x, B.z - A.z);
        else for (const [i, dd] of B.ends) bd = Math.min(bd, D.dist[i] + dd);
        if (!isFinite(bd)) continue;
        list.push({ d, m: bd, fare: fareFor(bd, k), near: bd < 60 });
      }
    }
    quoteCache = { key, list };
    return list;
  }

  // ---- the rider mesh (built lazily once, hidden when idle) ----
  const M = { g: null, body: null, chars: [], pax: null };
  function buildRider() {
    if (M.g || !ctx.scene) return M.g;
    const T = ctx.THREE;
    if (!T) return null;
    const lib = getLib();
    const g = new T.Group(); const body = new T.Group(); g.add(body);
    body.add(buildScooter(T, { color: 0x00b14f, rider: !lib }));
    if (lib) {
      try {
        const drv = lib.spawn(2, { pose: 'drive', hat: 'helmet', hatColor: 0x00b14f,
          palette: lib.randomColors(Math.random, { shirt: 0x00b14f, pants: 0x263238 }) });
        drv.group.position.set(0, -0.03, -0.3); body.add(drv.group); M.chars.push(drv);
        const pax = lib.spawn(6, { pose: 'drive', hat: 'helmet', hatColor: 0x00b14f });
        pax.group.position.set(0, 0.02, -0.72); body.add(pax.group); M.chars.push(pax); M.pax = pax.group;
        pax.group.visible = false;
      } catch (e) { /* riders optional */ }
    }
    g.visible = false;
    ctx.scene.add(g);
    M.g = g; M.body = body;
    return g;
  }
  function place() {
    if (!M.g) return;
    S.y = gy(S.x, S.z);
    M.g.position.set(S.x, S.y, S.z);
    M.g.rotation.y = S.heading;
    const p = ps(); if (p) p.ride = S.phase === 'riding' ? M.g : null;
    ctx.rideGroup = S.phase === 'riding' ? M.g : null;   // smoothed between steps with the camera (main.js)
  }

  // ---- booking flow ----
  function book(destId) {
    const p = ps();
    const d = DESTS.find((k) => k.id === destId);
    if (!d || !p) return fail('Không đặt được xe', 'Booking failed');
    if (S.phase !== 'idle' && S.phase !== 'leaving') return fail('Bạn đang có một chuyến rồi', 'You already have a ride');
    if (p.dead) return fail('Không thể đặt xe lúc này', 'Cannot book right now');
    if (!p.onFoot || p.vehicle) return fail('Xuống xe trước đã rồi mới gọi xe ôm được!', 'Get off your vehicle first!');
    if (ctx.police && (ctx.police.stars || 0) >= 2) return fail('Tài xế từ chối: bạn đang bị công an truy đuổi!', 'Drivers refuse: the police are after you!');
    if (!graph() || !buildRider()) return fail('Grap mất sóng ở khu này', 'No Grap service here');
    const q = quotes().find((k) => k.d === d);
    if (!q) return fail('Không tìm được đường tới đó', 'No route there');
    if (q.near) return fail('Gần thế thì đi bộ cho khoẻ!', 'It is right here — walk!');
    if ((p.money || 0) < q.fare) return fail('Không đủ tiền! Cần ' + fmt(q.fare), 'Not enough money! Need ' + fmt(q.fare));
    // driver starts ~250 m away along the roads and comes to the kerb nearest the player
    const A = snap(p.x, p.z);
    const D = dijkstra(A.ends);
    let si = -1, sd = Infinity;
    for (let i = 0; i < D.dist.length; i++) {
      const dd = D.dist[i]; if (!isFinite(dd)) continue;
      const score = Math.abs(dd - 250);
      if (score < sd) { sd = score; si = i; }
    }
    const g = graph();
    const ids = si >= 0 ? chain(D.prev, si) : [];      // start → … → source (towards the player)
    const pts = dedupe([...ids.map((i) => ({ x: g.nodes[i].x, z: g.nodes[i].z })), { x: A.x, z: A.z }]);
    setPath(laneOffset(pts));
    S.phase = 'coming'; S.dest = d; S.destPt = destPoint(d); S.fare = q.fare; S.surge = surge(); S.quote = q.m;
    S.v = 0; S.fast = false; S.waitT = 0; S.line = (Math.random() * DRIVER_LINES.length) | 0;
    S.pickDist = Math.hypot(A.x - p.x, A.z - p.z);
    M.g.visible = true; if (M.pax) M.pax.visible = false;
    place();
    dbg.booked++;
    toast(`🛵 Đã đặt Grap tới ${d.vi} · ${fmt(q.fare)}`, `Grap booked to ${d.en} · ${fmt(q.fare)}`);
    if (S.pickDist > 25) toast('Tài xế sẽ đón ở đường gần nhất, đi bộ ra nhé', 'The driver will wait on the nearest road');
    return true;
  }
  function fail(vi, en) { toast(vi, en, '#ff5544'); dbg.lastFail = vi; return false; }

  function board() {
    const p = ps();
    const B = snap(S.destPt.x, S.destPt.z), A = snap(S.x, S.z);
    const r = A && B ? route(A, B) : null;
    if (!r) { cancel('Không tìm được đường', 'No route'); return; }
    setPath(laneOffset(r.pts));
    S.phase = 'riding'; S.v = 0; S.rideFrom = 0;
    if (ctx.player && ctx.player.group) ctx.player.group.visible = false;
    if (M.pax) M.pax.visible = true;
    pin(p);
    dbg.boarded++;
    const L = DRIVER_LINES[S.line];
    toast('🛵 ' + L[0], L[1]);
  }
  function pin(p) {
    // passenger seat: 0.72 m behind the scooter origin
    p.x = S.x - Math.sin(S.heading) * 0.72; p.z = S.z - Math.cos(S.heading) * 0.72;
    p.y = S.y; p.heading = S.heading; p.vx = p.vz = p.vy = 0; p.speed = 0;
    // player.update re-shows its model every step; keep it hidden on the pillion
    if (ctx.player && ctx.player.group) {
      const g = ctx.player.group;
      g.visible = false;
      g.position.set(p.x, p.y, p.z);   // the camera follows this group: same step, same spot as the bike
    }
  }
  function alight(paid, early) {
    const p = ps();
    if (p) {
      // step off on the kerb side (right of the scooter)
      const rx = -Math.cos(S.heading), rz = Math.sin(S.heading);
      const x = S.x + rx * 1.3, z = S.z + rz * 1.3;
      if (ctx.player && ctx.player.teleport) ctx.player.teleport(x, z, S.heading); else { p.x = x; p.z = z; }
      const pay = Math.min(paid, Math.max(0, p.money || 0));
      p.money = (p.money || 0) - pay;
      stats.spent += pay; stats.rides++; stats.km += S.s / 1000; save();
      // LOI: wallet may be short of the fare — say so instead of charging silently
      const short = pay < paid - 1 ? ` · hết tiền, chỉ thu ${fmt(pay)}` : '';
      if (early) toast(`Xuống giữa đường · thu ${fmt(pay)} tiền xe${short}`, `Got off early · fare ${fmt(pay)}${short ? ' (short on cash)' : ''}`); // VIEC code48 #7
      else {
        stats.done++; save();
        toast(`📍 Đã tới ${S.dest.vi}! Thu ${fmt(pay)} tiền xe${short} · ⭐⭐⭐⭐⭐`, `Arrived at ${S.dest.en}! Fare ${fmt(pay)}${short ? ' (short on cash)' : ''}`); // VIEC code48 #7
        feed(`Vừa chở một vị khách tới ${S.dest.vi}, khách cho 5 sao, ngày hôm nay thật đẹp 🛵`,
          `Just dropped a passenger at ${S.dest.en}, five stars!`);
      }
    }
    if (ctx.player && ctx.player.group) ctx.player.group.visible = true;
    if (M.pax) M.pax.visible = false;
    dbg.arrived += early ? 0 : 1;
    S.phase = 'leaving'; S.leaveT = 6; S.v = Math.max(S.v, 4);
  }
  function cancel(vi, en) {
    if (S.phase === 'idle') return false;
    if (S.phase === 'riding') { alight(fareFor(S.s, S.surge), true); return true; }
    stats.cancels++; save(); dbg.cancels++;
    toast(vi || '🛵 Đã huỷ chuyến', en || 'Ride cancelled', '#ffb347');
    S.phase = 'leaving'; S.leaveT = 4;
    return true;
  }
  function reset() {
    S.phase = 'idle'; S.path = null; S.dest = null;
    if (M.g) M.g.visible = false;
    ctx.rideGroup = null; const p = ps(); if (p) p.ride = null;
  }

  // ---- movement (fixed step) ----
  const _p = { x: 0, z: 0, i: 1 }, _q = { x: 0, z: 0, i: 1 };
  function drive(h, mult) {
    // speed: corners ahead and the stop at the end of the path
    let target = SPD;
    const rem = S.len - S.s;
    at(S.s, _p);
    const P = S.path, c = S.cum;
    let turn = 0;
    for (let i = _p.i; i < P.length - 1 && c[i] - S.s < 14; i++) {
      const a = Math.atan2(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z), b = Math.atan2(P[i + 1].x - P[i].x, P[i + 1].z - P[i].z);
      let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d));
      turn += d;                          // the bend is spread over many short pieces
      if (Math.abs(turn) > 0.6) { target = Math.min(target, SPD_TURN + (c[i] - S.s) * 0.5); break; }
    }
    target = Math.min(target, Math.sqrt(2 * BRAKE * 0.6 * Math.max(0, rem)) + 0.3);
    S.v += Math.max(-BRAKE * h, Math.min(ACC * h, target - S.v));
    S.s = Math.min(S.len, S.s + S.v * h * mult);
    at(S.s, _p); S.x = _p.x; S.z = _p.z;
    at(S.s + 2.5, _q);
    if (Math.hypot(_q.x - _p.x, _q.z - _p.z) > 0.2) {
      const want = Math.atan2(_q.x - _p.x, _q.z - _p.z);
      let d = want - S.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
      S.heading += d * Math.min(1, h * 8 * Math.max(1, mult));
    }
    S.eta = S.v > 0.5 ? rem / (SPD * 0.8 * mult) : rem / (SPD * 0.6 * mult);
    return S.len - S.s < 0.25;
  }

  function update(h) {
    if (!gs.started || S.phase === 'idle') return;
    const p = ps(); if (!p) return;
    if (S.phase === 'coming' || S.phase === 'waiting') {
      if (p.dead || !p.onFoot || p.vehicle) { cancel('Chuyến Grap đã huỷ', 'Grap ride cancelled'); return; }
    }
    if (S.phase === 'coming') {
      if (drive(h, 1)) { S.phase = 'waiting'; S.waitT = 0; S.v = 0; toast('🛵 Tài xế Grap đã tới, lại gần để lên xe', 'Your Grap is here — walk up to hop on'); }
    } else if (S.phase === 'waiting') {
      S.waitT += h;
      const bx = S.x - Math.sin(S.heading) * 0.7, bz = S.z - Math.cos(S.heading) * 0.7;
      if (Math.hypot(p.x - bx, p.z - bz) < 3.5) board();
      else if (S.waitT > WAIT_MAX) cancel('Tài xế chờ lâu quá nên đã huỷ chuyến', 'The driver gave up waiting');
    } else if (S.phase === 'riding') {
      if (p.dead || p.vehicle) { cancel(); return; }
      const done = drive(h, S.fast ? FAST : 1);
      pin(p);
      if (done) alight(S.fare, false);
    } else if (S.phase === 'leaving') {
      S.leaveT -= h;
      S.v = Math.min(SPD, S.v + ACC * h);
      S.x += Math.sin(S.heading) * S.v * h; S.z += Math.cos(S.heading) * S.v * h;
      if (S.leaveT <= 0) reset();
    }
    place();
  }

  // ---- keys: during the ride the passenger does not steer ----
  function key(e) {
    if (S.phase !== 'riding' || !gs.started || gs.paused) return false;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return false;
    if (e.code === 'KeyE' || e.code === 'KeyF') { if (!e.repeat) cancel(); return true; }
    return RIDE_KEYS.has(e.code);
  }

  // ---- phone page ----
  const PHASE_VI = { coming: 'Tài xế đang tới', waiting: 'Tài xế đang chờ bạn', riding: 'Đang trên đường', leaving: 'Chuyến đã xong' };
  const page = {
    html(api) {
      const p = ps();
      if (S.phase !== 'idle' && S.phase !== 'leaving') {
        return `<div class="ph-card"><div style="font-weight:800" data-k="g-ph">${PHASE_VI[S.phase]}</div>` +
          `<div class="ph-row"><span>Điểm đến · To</span><b>${api.esc(S.dest.icon + ' ' + S.dest.vi)}</b></div>` +
          `<div class="ph-row"><span>Còn · Left</span><b data-k="g-left">${status().left}</b></div>` +
          `<div class="ph-row"><span>Cước · Fare</span><b>${fmt(S.fare)}${S.surge > 1.01 ? ' ⚡x' + S.surge.toFixed(1) : ''}</b></div></div>` +
          (S.phase === 'riding' ? `<button class="ph-btn${S.fast ? ' on' : ''}" data-act="x:fast"><span class="em">⏩</span><span>Đi nhanh<small>Fast-forward ×${FAST}</small></span></button>` : '') +
          `<button class="ph-btn" data-act="x:cancel"><span class="em">🛑</span><span>${S.phase === 'riding' ? 'Xuống xe tại đây' : 'Huỷ chuyến'}` +
          `<small>${S.phase === 'riding' ? 'Get off here (pay distance so far)' : 'Cancel the ride'}</small></span></button>` + api.msgHtml();
      }
      const k = surge();
      const list = quotes();
      return `<div class="ph-card" style="font-size:11.5px">Chọn điểm đến · Pick a destination` +
        (k > 1.01 ? `<br><span style="color:#ffd166">⚡ Giá cao điểm x${k.toFixed(1)} (${raining() ? 'trời mưa' : 'đêm khuya'})</span>` : '') + '</div>' +
        (list.length ? list.map((q) => `<button class="ph-btn" data-act="x:book:${q.d.id}"><span class="em">${q.d.icon}</span>` +
          `<span>${api.esc(q.d.vi)}<small>${api.esc(q.d.en)} · ${(q.m / 1000).toFixed(1)} km</small></span><span class="r">${q.near ? '—' : fmt(q.fare)}</span></button>`).join('')
          : '<div class="ph-card">Grap mất sóng ở khu này.</div>') +
        `<div class="ph-card"><div class="ph-row"><span>Số dư · Balance</span><b data-k="g-money">${fmt(p ? p.money : 0)}</b></div>` +
        `<div class="ph-row"><span>Số chuyến · Rides</span><b>${stats.rides}</b></div></div>` + api.msgHtml();
    },
    live() { const st = status(); const p = ps(); return { 'g-left': st.left, 'g-ph': PHASE_VI[S.phase] || '', 'g-money': fmt(p ? p.money : 0) }; },
    sig() { return S.phase + ':' + S.fast + ':' + (S.phase === 'idle' ? quotes().length : ''); },
    act(name, api) {
      const [a, arg] = name.split(':');
      if (a === 'book') { const ok = book(arg); api.msg(ok ? 'Đã đặt xe!' : dbg.lastFail, ok); return ok ? 'close' : undefined; }
      if (a === 'fast') { S.fast = !S.fast; return undefined; }
      if (a === 'cancel') { cancel(); return 'close'; }
      return undefined;
    },
  };
  function status() {
    const rem = Math.max(0, S.len - S.s);
    if (S.phase === 'waiting') return { left: `chờ ${Math.ceil(WAIT_MAX - S.waitT)} s · ${Math.round(Math.hypot(ps().x - S.x, ps().z - S.z))} m` };
    return { left: `${rem >= 1000 ? (rem / 1000).toFixed(1) + ' km' : Math.round(rem) + ' m'} · ~${Math.ceil(S.eta || 0)} s` };
  }
  function tryRegister() {
    const ph = (ctx.addons || []).find((a) => a.id === 'phone');
    if (!ph || typeof ph.registerApp !== 'function' || api.phoneApp) return;
    api.phoneApp = !!ph.registerApp({ id: 'grab', icon: '🛵', vi: 'Đi xe ôm', en: 'Taxi bike', bg: 'linear-gradient(135deg,#00c853,#00873a)', open: () => page });
  }

  // minimap: driver dot + destination flag
  if (ctx.hud && ctx.hud.addMapLayer) {
    ctx.hud.addMapLayer((g, W2M) => {
      if (S.phase === 'idle') return;
      const [x, y] = W2M(S.x, S.z);
      g.fillStyle = '#00d26a'; g.strokeStyle = '#000'; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); g.stroke();
      if (S.destPt && S.phase !== 'leaving') {
        const [dx, dy] = W2M(S.destPt.x, S.destPt.z);
        g.fillStyle = '#00d26a'; g.fillRect(dx - 1, dy - 12, 2, 12);
        g.beginPath(); g.moveTo(dx + 1, dy - 12); g.lineTo(dx + 9, dy - 9); g.lineTo(dx + 1, dy - 6); g.fill();
      }
    });
  }

  const api = {
    id: 'grab',
    phoneApp: false,
    helpTitle: ['Grap (điện thoại)', 'Grap (phone)'],
    help: [
      { key: 'I → Đi xe ôm', vi: 'Gọi xe ôm, chọn điểm đến; cước theo km (mưa/đêm đắt hơn)', en: 'Book a motorbike taxi; fare per km (rain/night surcharge)' },
      { key: 'E / F', vi: 'Đang ngồi sau: xuống xe giữa đường', en: 'As a passenger: get off early' },
    ],
    get state() { return { phase: S.phase, dest: S.dest && S.dest.id, destPt: S.destPt, s: S.s, len: S.len, x: S.x, z: S.z, fare: S.fare, fast: S.fast, waitT: S.waitT }; },
    stats() { return { ...stats, ...dbg }; },
    dests: () => quotes().map((q) => ({ id: q.d.id, m: q.m, fare: q.fare, near: q.near })),
    book, cancel: () => cancel(),
    setFast(on) { S.fast = !!on; },
    get mesh() { return M.g; },
    key, update,
    start() { tryRegister(); },
    frame(dt) {
      if (!api.phoneApp && gs.started) tryRegister();
      if (S.phase === 'idle' || !M.g) return;
      for (const c of M.chars) if (c.group.visible) c.update(dt);
    },
  };
  ctx.grab = api;
  return api;
}
