// tro_dinhtac.js — nhiệm vụ 40 "Đinh tặc": đuổi thằng bịt mặt rải đinh.
// Pha: 'go' tới tiệm vá xe ông Ba -> 'hoi' (hội thoại) -> 'duoi' vừa lạng tránh đinh vừa áp
// sát, tông trúng HITS lần -> 'nga' nó ngã, ông Ba chạy tới -> 'bat' lột khăn (hội thoại) -> xong.
// Dính đinh: xịt lốp, xe chậm FLAT_T giây rồi chạy tiếp. Để nó chạy mất: về tiệm đuổi lại.
const HITS = 3;
const TOUCH_R = 2.7, HIT_CD = 2.6;        // m để tính là tông trúng, giây nghỉ giữa hai lần
const NAIL_R = 1.0, NAIL_LIFE = 45, NAIL_N = 16;
const FLAT_V = 6, FLAT_T = 3.5, SAFE_T = 2;
const LOST_D = 170, LOST_T = 6;
const SHOP_R = 13, HOME_R = 330;          // tới tiệm / vòng phố nó chạy quanh tiệm
const LANE = 1.3;

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const stateOf = (K) => K.ctx && K.ctx.player && K.ctx.player.state;

function mesh(T, geo, color, x, y, z, parent) {
  const m = new T.Mesh(geo, new T.MeshLambertMaterial({ color }));
  m.position.set(x, y, z); parent.add(m); return m;
}
function sign(T, text, w, h) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = '#c0392b'; c.fillRect(0, 0, 512, 128);
  c.strokeStyle = '#f1c40f'; c.lineWidth = 8; c.strokeRect(5, 5, 502, 118);
  c.fillStyle = '#ffe26a'; c.font = '800 60px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text, 256, 68, 480);
  const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }));
}
// tiệm vá xe: bạt, bàn đồ nghề, chồng lốp, biển hai mặt; +z quay ra đường
function shopProp(K) {
  const T = K.THREE, g = new T.Group();
  for (const x of [-1.5, 1.5]) for (const z of [-0.9, 0.9]) mesh(T, new T.CylinderGeometry(0.05, 0.05, 2.4, 6), 0x7a5230, x, 1.2, z, g);
  for (let i = 0; i < 8; i++) mesh(T, new T.BoxGeometry(0.42, 0.06, 2.3), i % 2 ? 0xf4efe2 : 0x2f6fb0, -1.47 + i * 0.42, 2.42, 0, g);
  mesh(T, new T.BoxGeometry(1.4, 0.75, 0.5), 0x9a7248, -0.6, 0.375, -0.5, g);
  mesh(T, new T.BoxGeometry(0.45, 0.22, 0.28), 0xb5453c, -0.8, 0.86, -0.5, g);
  for (let i = 0; i < 4; i++) { const t = mesh(T, new T.TorusGeometry(0.27, 0.085, 8, 18), 0x22242a, 1.1, 0.09 + i * 0.17, 0.3, g); t.rotation.x = Math.PI / 2; }
  for (const r of [0, Math.PI]) {
    const s = sign(T, 'VÁ XE ÔNG BA', 3, 0.75); s.rotation.y = r;
    s.position.set(0, 2.9, 0.9 + (r ? -0.02 : 0.02)); g.add(s);
  }
  return g;
}
function nailProp(K) {
  const T = K.THREE, g = new T.Group();
  mesh(T, new T.BoxGeometry(1.7, 0.03, 0.42), 0x6f7a86, 0, 0.02, 0, g);
  const cone = new T.ConeGeometry(0.05, 0.2, 5), mat = new T.MeshLambertMaterial({ color: 0xf2f6ff, emissive: 0xaab6c8, emissiveIntensity: 0.6 });
  const pins = new T.InstancedMesh(cone, mat, 16), m = new T.Matrix4();
  for (let i = 0; i < 16; i++) { m.makeTranslation(-0.78 + (i % 8) * 0.22, 0.12, i < 8 ? -0.1 : 0.1); pins.setMatrixAt(i, m); }
  pins.frustumCulled = false; g.add(pins);
  return g;
}
function maskOn(K, g) {
  const T = K.THREE, head = g && g.getObjectByName && g.getObjectByName('Head');
  if (!head) return null;
  const s = new T.Group(); s.scale.setScalar(0.01); head.add(s);          // xương phóng 100 lần
  mesh(T, new T.BoxGeometry(0.19, 0.1, 0.13), 0xd23b3b, 0, 0.005, 0.085, s);
  return s;
}

// ---------------------------------------------------------------- đường chạy
function graph(K, st) {
  const R = K.ctx.city && K.ctx.city.roads;
  if (!R || !R.nodes || !R.edges || !R.nearest) return null;
  const adj = R.nodes.map(() => []), wet = K.ctx.city.waterAt;
  for (const e of R.edges) {
    const a = R.nodes[e.a], b = R.nodes[e.b];
    if (!a || !b || (wet && wet((a.x + b.x) / 2, (a.z + b.z) / 2))) continue;
    if (Math.hypot(a.x - st.sx, a.z - st.sz) > HOME_R || Math.hypot(b.x - st.sx, b.z - st.sz) > HOME_R) continue;
    adj[e.a].push(e.b); adj[e.b].push(e.a);
  }
  return { R, adj };
}
function nextNode(st) {
  const { R, adj } = st.net, th = st.th, at = R.nodes[th.to], from = R.nodes[th.from];
  const h = Math.atan2(at.x - from.x, at.z - from.z);
  let best = th.from, bs = -1e9;
  for (const n of adj[th.to]) {
    if (n === th.from) continue;
    const q = R.nodes[n], turn = Math.abs(wrap(Math.atan2(q.x - at.x, q.z - at.z) - h));
    const s = Math.random() * 2.2 - turn * 0.5 + (adj[n].length > 1 ? 3 : 0) - (turn > 2.4 ? 4 : 0);
    if (s > bs) { bs = s; best = n; }
  }
  return best;
}
function spawnThief(st, K) {
  const s = stateOf(K), { R, adj } = st.net;
  const near = R.nearest(s.x, s.z), a = R.nodes[near.edge.a], b = R.nodes[near.edge.b];
  const h = !s.onFoot && s.vehicle ? s.vehicle.state.heading : s.heading || 0;
  // chạy về phía Minh đang nhìn, trừ khi đó là ngõ cụt
  const fwd = Math.sin(h) * (b.x - a.x) + Math.cos(h) * (b.z - a.z) >= 0;
  let from = fwd ? near.edge.a : near.edge.b, to = fwd ? near.edge.b : near.edge.a;
  if (adj[to].length < 2 && adj[from].length >= 2) { const t = from; from = to; to = t; }
  const A = R.nodes[from], B = R.nodes[to], L = Math.hypot(B.x - A.x, B.z - A.z) || 1;
  const t0 = Math.max(0, Math.min(1, ((s.x - A.x) * (B.x - A.x) + (s.z - A.z) * (B.z - A.z)) / (L * L)));
  st.th = { from, to, d: Math.min(L, t0 * L + 14), x: 0, z: 0, h: Math.atan2(B.x - A.x, B.z - A.z), v: 9, t: 0, drop: 1.4, side: 1, burst: 1.5, wob: 0 };
  const p = laneAt(st, 0); st.th.x = p.x; st.th.z = p.z;
  const g = (K.biker && K.biker({ color: 0x4a2c5e, shirt: 0x2c3e50, tpl: 1 })) || new K.THREE.Group();
  st.mask = maskOn(K, g);
  const bag = mesh(K.THREE, new K.THREE.BoxGeometry(0.4, 0.36, 0.32), 0x9a7b4f, 0, 0.98, -0.78, g); bag.rotation.x = 0.2;
  const tag = K.tag && K.tag('ĐINH TẶC'); if (tag) { tag.position.set(0, 2.5, 0); g.add(tag); st.tagO = tag; }
  st.g = K.addProp(g, p.x, p.z); g.rotation.y = st.th.h;
}
function laneAt(st, side) {
  const { R } = st.net, th = st.th, a = R.nodes[th.from], b = R.nodes[th.to];
  const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
  const o = LANE + side;
  return { x: a.x + ux * th.d - uz * o, z: a.z + uz * th.d + ux * o, L };
}
function rideThief(st, h) {
  const th = st.th, { R } = st.net;
  th.t += h; th.d += th.v * h;
  let p = laneAt(st, Math.sin(th.t * 1.1) * 1.1);
  if (th.d >= p.L) {
    const n = nextNode(st), over = th.d - p.L;
    th.from = th.to; th.to = n; th.d = over;
    p = laneAt(st, 0);
  }
  const k = Math.min(1, 5 * h), nx = th.x + (p.x - th.x) * k, nz = th.z + (p.z - th.z) * k;
  const mx = nx - th.x, mz = nz - th.z;
  if (Math.hypot(mx, mz) > 0.3 * h) th.h += wrap(Math.atan2(mx, mz) - th.h) * Math.min(1, 9 * h);
  th.x = nx; th.z = nz;
  th.wob = Math.max(0, th.wob - h);
  st.g.position.set(nx, 0, nz);
  st.g.rotation.set(0, th.h, th.wob > 0 ? Math.sin(th.t * 26) * 0.3 * Math.min(1, th.wob) : Math.sin(th.t * 1.1) * 0.05);
}

// ---------------------------------------------------------------- đinh
function dropNail(st, K) {
  const th = st.th;
  let n = st.nails.find((q) => !q.live);
  if (!n) {
    if (st.nails.length >= NAIL_N) return;
    n = { live: false, g: K.addProp(nailProp(K), th.x, th.z) }; st.nails.push(n);
  }
  th.side = -th.side;                      // lúc bên này, lúc bên kia: luôn còn chỗ lách
  const o = th.side * (0.5 + Math.random() * 0.7), b = 1.8;
  n.x = th.x - Math.sin(th.h) * b - Math.cos(th.h) * o; n.z = th.z - Math.cos(th.h) * b + Math.sin(th.h) * o;
  n.live = true; n.t = 0; n.g.visible = true; n.g.position.set(n.x, 0.01, n.z); n.g.rotation.y = th.h;
}
function clearNails(st) { for (const n of st.nails) { n.live = false; if (n.g) n.g.visible = false; } }
function nailStep(st, h, K, s) {
  for (const n of st.nails) {
    if (!n.live) continue;
    n.t += h;
    if (n.t > NAIL_LIFE) { n.live = false; n.g.visible = false; continue; }
    if (st.flat <= 0 && st.safe <= 0 && !s.onFoot && s.vehicle && Math.hypot(s.x - n.x, s.z - n.z) < NAIL_R) {
      st.flat = FLAT_T; st.nailHits++;
      n.live = false; n.g.visible = false;
      K.cue('XỊT LỐP!', 'FLAT TYRE!', '#ff4d6d', 1.1, 1.1);
      boom(K, 7);
    }
  }
  if (st.flat > 0) {
    st.flat -= h;
    const v = s.vehicle && !s.onFoot && s.vehicle.state;
    if (v && v.speed > FLAT_V) { const k = FLAT_V / v.speed; v.vx *= k; v.vz *= k; v.speed = FLAT_V; s.speed = FLAT_V; }
    if (st.flat <= 0) { st.safe = SAFE_T; K.toast('Bơm tạm xong, đuổi tiếp!', 'Pumped it up, keep going!', '#8aff6a'); }
  } else if (st.safe > 0) st.safe -= h;
}
function boom(K, p) { try { K.ctx.audio.impact('ped', p); } catch (e) { /* chưa bật tiếng */ } }

// ---------------------------------------------------------------- khung nhiệm vụ
// đang đuổi thì không ai phạt Minh vượt đèn đỏ
function police(K, cap) { const p = K.ctx && K.ctx.police; if (p) { p.heatCap = cap; if (!cap && p.clear) p.clear(); } }
function toShop(st, K) {
  if (st.runs) police(K, 3);
  st.phase = 'go'; st.dGoal = K.dist(st.sx, st.sz);
  K.setBeacon([{ x: st.sx, z: st.sz, color: K.KIT.uiGreen, h: 16 }]);
}
function init(st, def, spot, K) {
  st.over = false; st.talking = false; st.hits = 0; st.nailHits = 0; st.runs = 0;
  st.nails = []; st.flat = 0; st.safe = 0; st.cd = 0; st.lost = 0; st.gap = 0; st.bcT = 0;
  const va = K.resolveSpot('va');
  st.sx = va.x; st.sz = va.z;
  const p = K.clearSpot(va.x, va.z, 1.7, 26) || K.kerb({ x: va.x, z: va.z });
  const ry = p.fx !== undefined ? Math.atan2(p.fx, p.fz) : Math.atan2(va.x - p.x, va.z - p.z);
  st.shop = K.addProp(shopProp(K), p.x, p.z); if (st.shop) st.shop.rotation.y = ry;
  st.bx = p.x + Math.sin(ry) * 1.3 + Math.cos(ry) * 0.3; st.bz = p.z + Math.cos(ry) * 1.3 - Math.sin(ry) * 0.3;
  st.ba = K.addProp((K.realPerson && K.realPerson(0x3f6b8f, 'Ông Ba')) || new K.THREE.Group(), st.bx, st.bz);
  st.net = graph(K, st);
  toShop(st, K);
}
function ask(st, def, K) {
  st.phase = 'hoi'; st.talking = true; st.runs++;
  const lines = st.runs === 1 ? [
    { sp: 'Minh', vi: 'Chú Ba ơi, chú có biết thằng nào rải đinh không?' },
    { sp: 'Ông Ba', vi: 'Đinh tặc á? Chú không biết. Mà dạo này đông khách lắm!' },
  ] : [{ sp: 'Ông Ba', vi: 'Nó lại vừa phóng qua kìa cháu!' }];
  K.talk(lines, { after: () => {
    st.talking = false;
    if (!st.net) { win(st, K); return; }          // chạy thử không có bản đồ đường
    st.phase = 'duoi'; st.hits = 0; st.lost = 0; st.cd = 1; st.flat = 0;
    spawnThief(st, K); police(K, 0);
    K.cue('ĐINH TẶC KÌA!', 'THERE HE IS!', '#ffd166', 1.4, 1);
  } });
}
function dropThief(st, K) {
  if (st.g) { K.dropProp(st.g); st.g = null; }
  st.th = null; clearNails(st);
}
function chase(st, h, def, K) {
  const s = stateOf(K), th = st.th;
  st.gap = Math.hypot(s.x - th.x, s.z - th.z);
  th.burst = Math.max(0, th.burst - h);
  // Minh bị bỏ xa thì nó chủ quan chạy chậm lại, bị áp sát thì vít ga
  const want = th.burst > 0 ? 16.5 : st.gap > 50 ? 5.5 : st.gap > 28 ? 8 : 11.5;
  th.v += (want - th.v) * Math.min(1, 2.5 * h);
  rideThief(st, h);
  th.drop -= h;
  if (th.drop <= 0 && st.gap < 60) { th.drop = 1.5 + Math.random() * 1.1; dropNail(st, K); }
  nailStep(st, h, K, s);
  st.cd = Math.max(0, st.cd - h);
  if (st.cd <= 0 && !s.onFoot && s.vehicle && st.gap < TOUCH_R) {
    st.hits++; st.cd = HIT_CD; th.wob = 1; th.burst = 2.8; boom(K, 9);
    if (st.hits >= HITS) { fall(st, K); return; }
    K.cue('TRÚNG! ' + st.hits + '/' + HITS, 'HIT! ' + st.hits + '/' + HITS, '#8aff6a', 1, 1.1);
  }
  st.bcT -= h;
  if (st.bcT <= 0) { st.bcT = 0.4; K.setBeacon([{ x: th.x, z: th.z, color: K.KIT.uiGreen, h: 16, bare: true, label: 'Đinh tặc' }]); }
  if (st.gap > LOST_D) st.lost += h; else st.lost = 0;
  if (st.lost > LOST_T) {
    dropThief(st, K); toShop(st, K);
    K.toast('Nó chạy mất rồi! Về tiệm vá xe ông Ba chặn lại.', 'He got away! Go back to the tyre shop and wait for him.', '#ff4d6d');
  }
}
function fall(st, K) {
  const th = st.th, s = stateOf(K), T = K.THREE;
  st.phase = 'nga'; st.t = 0; clearNails(st); K.setBeacon([]);
  K.cue('NGÃ RỒI!', 'GOT HIM!', '#8aff6a', 1.4, 1.2);
  st.g.traverse((o) => { if (o.name === 'Hips') st.rider = o; });
  let r = st.rider; while (r && r.parent !== st.g) r = r.parent;
  if (r) r.visible = false;                      // người văng khỏi xe
  if (st.tagO) st.tagO.visible = false;
  st.fx = th.x + Math.cos(th.h) * 1.6; st.fz = th.z - Math.sin(th.h) * 1.6;   // phía lòng đường
  const son = (K.realPerson && K.realPerson(0x2c3e50, 'Con ông Ba')) || new T.Group();
  st.mask = maskOn(K, son);
  son.rotation.order = 'YXZ'; son.rotation.set(-1.45, th.h + Math.PI, 0);
  st.son = K.addProp(son, st.fx, st.fz);
  st.face = Math.atan2(s.x - st.fx, s.z - st.fz);
  // ông Ba chạy tới dọc theo đường
  st.b0 = { x: st.fx - Math.sin(th.h) * 13, z: st.fz - Math.cos(th.h) * 13 };
  st.b1 = { x: st.fx - Math.sin(th.h) * 1.7, z: st.fz - Math.cos(th.h) * 1.7 };
}
function fallStep(st, h, K) {
  st.t += h;
  const s = stateOf(K), th = st.th, v = !s.onFoot && s.vehicle && s.vehicle.state;
  if (v) { const k = Math.exp(-4 * h); v.vx *= k; v.vz *= k; v.speed *= k; }
  st.g.rotation.z += (1.42 - st.g.rotation.z) * Math.min(1, 7 * h); st.g.position.y = 0.16;
  if (st.t > 1.3) {
    const u = Math.min(1, (st.t - 1.3) / 0.8);
    st.son.rotation.set(-1.45 * (1 - u), th.h, 0);
  }
  if (st.t > 1.6 && !st.seen) {                  // Minh xuống xe, đứng cạnh; máy quay nhìn cả ba
    st.seen = true;
    const pl = K.ctx.player, mx = st.fx + Math.sin(th.h) * 1.7, mz = st.fz + Math.cos(th.h) * 1.7;
    const v = !s.onFoot && s.vehicle;
    if (v && pl.detachVehicle) {                 // dựng xe sau lưng thằng rải đinh, sát lề
      pl.detachVehicle();
      const x = th.x - Math.sin(th.h) * 4.5, z = th.z - Math.cos(th.h) * 4.5;
      if (v.state && v.group) { v.state.x = x; v.state.z = z; v.state.heading = th.h; v.group.position.x = x; v.group.position.z = z; v.group.rotation.y = th.h; }
    }
    pl.teleport(mx, mz, th.h + Math.PI);
    const bx = st.fx + Math.cos(th.h) * 5.2, bz = st.fz - Math.sin(th.h) * 5.2;
    K.ctx.freeCam = { p: [bx, 1.9, bz], l: [st.fx, 1.15, st.fz], dinhtac: true };
    if (st.ba) st.ba.position.set(st.b0.x, 0, st.b0.z);
  }
  if (st.seen && st.ba) {
    const u = Math.min(1, (st.t - 1.6) / 2.6);
    st.ba.position.set(st.b0.x + (st.b1.x - st.b0.x) * u, 0, st.b0.z + (st.b1.z - st.b0.z) * u);
    st.ba.rotation.y = th.h;
  }
  if (st.t > 4.4) caught(st, K);
}
function caught(st, K) {
  st.phase = 'bat'; st.talking = true;
  K.talk([
    { sp: 'Minh', vi: 'Rải đinh cho bố mày vá à?', on: () => { if (st.mask) st.mask.visible = false; } },
    { sp: 'Con ông Ba', vi: 'Bố em bảo ế quá, em chỉ giúp thôi!' },
    { sp: 'Ông Ba', vi: 'Trời ơi, xe tao cũng dính đinh rồi!' },
  ], { after: () => { st.talking = false; win(st, K); } });
}
function win(st, K) {
  st.over = true; freeCam(K);
  K.hoso('Tóm được đinh tặc, hóa ra là con ông thợ vá xe', 'Caught the nail scatterer: the tyre mender\'s own son', 'nails');
  K.succeed([]);
}
function freeCam(K) { if (K.ctx && K.ctx.freeCam && K.ctx.freeCam.dinhtac) K.ctx.freeCam = null; }
function tick(h, st, def, K) {
  if (st.over || st.talking) return;
  if (st.phase === 'go') {
    st.dGoal = K.dist(st.sx, st.sz);
    if (st.dGoal < SHOP_R && K.onScooter()) ask(st, def, K);
    else if (st.dGoal < SHOP_R) nag(st, h, K);
  } else if (st.phase === 'duoi') {
    if (!K.onScooter()) nag(st, h, K);
    chase(st, h, def, K);
  } else if (st.phase === 'nga') fallStep(st, h, K);
}
function nag(st, h, K) {
  st.nagT = (st.nagT || 0) - h;
  if (st.nagT <= 0) { st.nagT = 6; K.toast('Lên xe mới đuổi được!', 'Get on your bike to chase him!', '#ffd166'); }
}
function hud(st, def, en) {
  if (st.phase === 'duoi') {
    return {
      prog: (en ? 'Hits ' : 'Tông trúng ') + st.hits + '/' + HITS + (st.flat > 0 ? (en ? ' · flat tyre!' : ' · đang xịt lốp!') : ''),
      bar: st.hits / HITS,
    };
  }
  if (st.phase === 'go' || st.phase === 'hoi')  return { prog: en ? 'To the tyre shop' : 'Tới tiệm vá xe ông Ba', bar: -1 };
  return { prog: en ? 'Got him!' : 'Tóm được rồi!', bar: 1 };
}
function end(st, def, K) { st.over = true; st.talking = false; if (K) freeCam(K); }

export const troDinhTac = { init, tick, hud, key: () => false, end };
