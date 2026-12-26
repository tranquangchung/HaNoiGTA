// shipper.js — SHIPPER GIỜ CAO ĐIỂM: a rush-hour bubble-tea delivery shift.
// Press ; on a scooter/motor/car to clock in: 10 orders ("15 phút giờ cao
// điểm" — one shift minute = 10 real seconds, the world clock at dayLen 480 s
// would make 15 in-game minutes ~5 real seconds, unplayable) from a fictional
// trà sữa stand to customers around the block. Mid-route the customer may
// " đổi địa chỉ" (marker jumps) or ask "để ở cổng giúp em" (deliver from a
// wider gate radius). Hard braking or a crash spills the drink -> 1 star, no
// tip. Fast, clean runs earn 5 stars and bigger tips (x1.25 in real rush
// hour 11-13h/17-19h). Finishing all 10 pays a bonus; timing out is a
// (funny) Phây failure. Stats persist in localStorage 'hanoi36_shipper'.
// No core edits; markers are two shared-geometry cups, disposed with the page.
const SAVE_KEY = 'hanoi36_shipper';
const SHIFT_SEC = 150;                  // real seconds per shift = 15 shift minutes
const ORDERS_N = 10;
const PAY = 2000;                      // base pay per order (₫)
const WIN_BONUS = 20000;
const PICK_R = 6, DROP_R = 5, GATE_R = 14;
const SPILL_DROP = 8.5;                 // m/s lost from the rolling peak = spill

const NAMES = ['chị Lan', 'anh Tuấn', 'bé Linh', 'bà Sáu', 'chú Ba', 'anh Minh',
  'chị Hoa', 'em Trang', 'bác sĩ Nam', 'anh shipper đối thủ'];
const ADDR = ['ngõ 12 phố cổ', 'cuối ngõ Hàng Bồ', 'góc phố Lý Quốc Sư',
  'đối diện hồ Gươm', 'chung cư mini phố Huế', 'sạp hoa chợ Đồng Xuân',
  'bờ hồ Tây', 'đối diện khách sạn Nhà Hát', 'bên kia sông Hồng', 'ngõ Hàng Than'];

const CALL_REROUTE = [
  ['Alo? Em đổi địa chỉ rồi, giờ em ở {addr} nhé — anh đừng chạy qua chỗ cũ nữa!',
    'Hello? Yeah I moved — I am at {addr} now, skip the old place, driver!'],
  ['Em chuyển ra {addr} rồi ạ! Người yêu cũ vừa vào đúng quán em ngồi, em phải chạy 🙏',
    'I relocated to {addr}! My mom switched the tea shop so the address moved 🙏'],
];
const CALL_GATE = [
  ['Anh để ở cổng giúp em, em đang họp. Họp để bàn xem bao giờ họp tiếp, lát em xuống lấy!',
    'Just leave it at the gate for me, I am in a meeting — I will grab it after!'],
  ['Em bận lắm, anh để ở cổng giúp em — cổng màu xanh ấy, cả phố có mỗi hai chục cái thôi!',
    'I am busy — leave it at the gate, please! The green gate, easy!'],
];
const CALL_SPILL = [
  ['Trà sữa của em ơi... cốc đổ một nửa, lòng em đổ nốt nửa còn lại 😭',
    'My bubble tea... I can hear it spill from here to the title deed 😭'],
  ['Anh ơi, cốc trà của em đang trôi lềnh bềnh giữa đường kìa — em cho 1 sao, sao chổi ⭐',
    'Driver, my tea is drifting down the street — 1 star, gently ⭐'],
];
const CALL_FIVE = [
  ['Nhanh như gió mà cốc vẫn đầy! Em cho 5 sao, mai đặt tiếp 🧋',
    'Fast as wind, smooth as air! 5 stars, ordering again tomorrow 🧋'],
  ['Đỉnh quá! Đá còn chưa kịp tan, mai em đặt nữa ⭐⭐⭐⭐⭐',
    'Legend! Ice intact, heart beating, ordering again ⭐⭐⭐⭐⭐'],
];

const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';

export function create(ctx) {
  const { THREE } = ctx;
  const player = ctx.player;
  if (!player || !ctx.city) return null;
  const ps = player.state;
  const city = ctx.city;
  const R = city.roads;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  function feedPost(vi, en, tag) {
    if (ctx.feed && ctx.feed.post) { try { ctx.feed.post(vi, en, tag); } catch { /* rate limit */ } }
  }
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));

  // ---------------- persistence ----------------
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { saved = null; }
  const st = {
    orders: (saved && saved.orders) | 0, tips: (saved && saved.tips) | 0,
    shifts: (saved && saved.shifts) | 0, wins: (saved && saved.wins) | 0,
    spills: (saved && saved.spills) | 0, best: (saved && saved.best) | 0,
  };
  let dirty = false;
  function save() {
    dirty = false;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch { /* private */ }
  }
  window.addEventListener('visibilitychange', () => { if (ctx.state.started && dirty) save(); });
  window.addEventListener('pagehide', () => { if (dirty) save(); disposeAll(); });

  // ---------------- road helpers (kerbside spots, like events.js) ----------------
  const freeAt = (x, z, r) => !(city.waterAt && city.waterAt(x, z)) &&
    !(city.colliders && city.colliders.query(x, z, r).length);
  function kerbSpot(cx, cz, minD, maxD) {
    if (!R || !R.edges || !R.nodes) return { x: cx + 40, z: cz };
    for (let k = 0; k < 90; k++) {
      const e = R.edges[(Math.random() * R.edges.length) | 0];
      const a = R.nodes[e.a], b = R.nodes[e.b];
      if (!a || !b) continue;
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 14) continue;
      const t = 0.25 + Math.random() * 0.5;
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const d = Math.hypot(x - cx, z - cz);
      if (d < minD || d > maxD) continue;
      const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
      const off = (e.w || 5) / 2 + 1.4;
      const sx = x - uz * off, sz = z + ux * off;
      if (!freeAt(x, z, 2) || !freeAt(sx, sz, 1.5)) continue;
      if (city.groundY && Math.abs(city.groundY(x, z) || 0) > 0.6) continue;
      return { x: sx, z: sz };
    }
    return { x: cx + minD, z: cz + minD * 0.3 };
  }

  // ---------------- markers: two floating cups (shared geometry) ----------------
  const root = new THREE.Group();
  ctx.scene.add(root);
  const cupGeo = new THREE.CylinderGeometry(0.17, 0.12, 0.44, 10);
  const strawGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.34, 6);
  const ringGeo = new THREE.RingGeometry(0.8, 1.15, 20); ringGeo.rotateX(-Math.PI / 2);
  const matPink = new THREE.MeshBasicMaterial({ color: 0xff9ecf });
  const matGreen = new THREE.MeshBasicMaterial({ color: 0x7dffa8 });
  const matRing = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  function makeCup(mat) {
    const g = new THREE.Group();
    const c = new THREE.Mesh(cupGeo, mat); c.position.y = 1.15; g.add(c);
    const s = new THREE.Mesh(strawGeo, matPink); s.position.set(0.05, 1.5, 0); s.rotation.z = 0.25; g.add(s);
    const r = new THREE.Mesh(ringGeo, matRing); r.position.y = 0.06; g.add(r);
    root.add(g);
    return g;
  }
  const cupShop = makeCup(matPink); cupShop.visible = false;
  const cupDrop = makeCup(matGreen); cupDrop.visible = false;
  let cupT = 0;

  // ---------------- shift state ----------------
  let active = false, phase = 'idle';       // idle | toShop | toDest
  let shiftT = 0, done = 0, tipsEarned = 0, starsSum = 0, rush = false;
  let shop = { x: 0, z: 0 }, dest = { x: 0, z: 0 };
  let order = null;                          // {name, addr, gate, rerouted, spill, tPick, dist}
  let pendReroute = -1, pendHp = 100, peakSpd = 0;

  function hourNow() { return (6 + (ctx.state.dayT || 0) * 24) % 24; }
  const isRush = () => { const h = hourNow(); return (h >= 11 && h < 13) || (h >= 17 && h < 19); };
  const rideType = () => {
    const v = !ps.onFoot && ps.vehicle ? ps.vehicle : null;
    return v && (v.type === 'scooter' || v.type === 'motor' || v.type === 'car') ? v : null;
  };

  function newOrder() {
    order = { name: pick(NAMES), addr: pick(ADDR), addr2: pick(ADDR),
      gate: Math.random() < 0.3, rerouted: false, spill: false, tPick: 0, dist: 0 };
    pendReroute = Math.random() < 0.42 ? 4 + Math.random() * 5 : -1;
    phase = 'toShop';
    cupShop.position.set(shop.x, 0, shop.z); cupShop.visible = true;
    cupDrop.visible = false;
    toast(`ĐƠN ${done + 1}/${ORDERS_N}: lấy trà sữa ở quán, khách là ${order.name} (${order.addr})`,
      `Order ${done + 1}/${ORDERS_N}: pick up tea for ${order.name} (${order.addr})`, '#ffd166');
  }

  function startShift() {
    const v = rideType();
    if (!v) { toast('Ca shipper cần xe máy/ô tô — leo lên xe đã (phím E)', 'Shift needs a ride — hop on first (E)', '#ff9d5c'); return; }
    if (ps.dead || ctx.state.paused) return;
    active = true; phase = 'toShop'; shiftT = SHIFT_SEC; done = 0; tipsEarned = 0; starsSum = 0;
    rush = isRush();
    st.shifts++; dirty = true;
    shop = kerbSpot(ps.x, ps.z, 45, 150);
    toast(rush ? '🧋 GIỜ CAO ĐIỂM! Giao ' + ORDERS_N + ' cốc trà sữa trong 15 phút — khách bo thêm 25%!'
      : '🧋 VÀO CA! Giao ' + ORDERS_N + ' cốc trà sữa trong 15 phút!',
      rush ? 'RUSH HOUR! ' + ORDERS_N + ' teas in 15 minutes — tips x1.25!'
        : 'SHIPPER SHIFT! ' + ORDERS_N + ' teas in 15 minutes!', '#ff9ecf');
    newOrder();
    panel(true);
  }

  function endShift(win, quiet) {
    if (!active) return;
    active = false; phase = 'idle';
    cupShop.visible = false; cupDrop.visible = false;
    panel(false);
    if (dirty) save();
    if (win) {
      ps.money = (ps.money || 0) + WIN_BONUS;
      st.wins++;
      toast(`🏁 ĐỦ ${ORDERS_N} ĐƠN! Thưởng ${fmtVND(WIN_BONUS)} — giao xong ${done} đơn, khách bo thêm ${fmtVND(tipsEarned)}`,
        `All ${ORDERS_N} orders done! ${fmtVND(WIN_BONUS)} bonus — best shift ever`, '#8f8');
      feedPost(`Giao đủ ${ORDERS_N} cốc trà sữa giờ cao điểm, khách bo ${fmtVND(tipsEarned)} — bác xe ôm này chuyển nghề shipper được rồi 🧋🏆`,
        `A shipper just delivered all ${ORDERS_N} rush-hour teas, ${fmtVND(tipsEarned)} in tips — xe-om riders, take notes 🧋🏆`, 'shipper');
    } else if (!quiet) {
      toast(`⏰ HẾT GIỜ! Mới giao ${done}/${ORDERS_N} đơn — khách bấm 1 sao mỏi cả tay`,
        `TIME! Only ${done}/${ORDERS_N} orders — customers are typing 1-star reviews`, '#ff5f5f');
      feedPost(`Hết ca mới giao được ${done}/${ORDERS_N} cốc trà sữa. Bình luận: "15 phút mà không xong thì đi bộ giao cho nhanh" 🚶`,
        `Shipper shift ran out of time at ${done}/${ORDERS_N} orders. Comments: "if 15 min is not enough, just walk it" 🚶`, 'shipper');
    }
    if (done > st.best) st.best = done;
    dirty = true;
  }

  function cancelShift() {
    if (!active) return;
    toast('Hết ca shipper — nghỉ uống trà đá đã', 'Shift over — go drink iced tea', '#9ad0ff');
    endShift(false, true);
  }

  function deliver() {
    const el = SHIFT_SEC - shiftT - order.tPick;
    const par = order.dist / 13 + 9;
    let s;
    if (order.spill) s = 1;
    else if (el <= par) s = 5;
    else if (el <= par * 1.6) s = 4;
    else if (el <= par * 2.4) s = 3;
    else s = 2;
    let tip = s >= 5 ? 2000 + Math.random() * 1500 : s === 4 ? 1000 + Math.random() * 1000
      : s === 3 ? 500 : s === 2 ? 200 : 0;
    if (rush) tip *= 1.25;
    tip = Math.round(tip);
    ps.money = (ps.money || 0) + PAY + tip;
    done++; starsSum += s; tipsEarned += tip; st.orders++; st.tips += tip;
    if (order.spill) st.spills++;
    dirty = true;
    bumpAch();
    if (s >= 5) {
      const c = pick(CALL_FIVE);
      toast(`⭐⭐⭐⭐⭐ ${order.name}: "${fill(c[0], { addr: order.addr })}" — trả ${fmtVND(PAY + tip)} tiền công.`,
        `5 stars from ${order.name}, paid ${fmtVND(PAY + tip)}`, '#8f8'); // VIEC code48 #7: sentence, no +
    } else if (order.spill) {
      const c = pick(CALL_SPILL);
      toast(`⭐ ${order.name}: "${fill(c[0], {})}" — cốc này 1 sao, không được bo đồng nào`,
        `1 star — spilled, no tip`, '#ff9d5c');
    } else {
      toast(`⭐ x${s} ${order.name} nhận hàng — thu ${fmtVND(PAY + tip)}${order.gate ? ' (đã để ở cổng)' : ''}.`,
        `${s} stars — earned ${fmtVND(PAY + tip)}${order.gate ? ' (gate drop)' : ''}`, '#ffd166'); // VIEC code48 #7
    }
    if (ctx.audio && ctx.audio.bell) ctx.audio.bell();
    if (done >= ORDERS_N) { endShift(true); return; }
    newOrder();
  }

  function spillDrink(why) {
    if (!order || order.spill || phase !== 'toDest') return;
    order.spill = true;
    toast(`💥 ${why} — trà sữa đổ hết cả cốc! Đơn này trắng tay rồi 😭`,
      `${why} — the drink spilled! This order is toast 😭`, '#ff5f5f');
    const c = pick(CALL_SPILL);
    feedPost(fill(c[0], {}), c[1], 'shipper');
  }

  function pickup() {
    order.tPick = SHIFT_SEC - shiftT;
    peakSpd = Math.abs(ps.speed || 0); pendHp = ps.health;
    let p = kerbSpot(shop.x, shop.z, 70, 200);
    for (let k = 0; k < 8 && Math.hypot(p.x - shop.x, p.z - shop.z) < 60; k++) p = kerbSpot(shop.x, shop.z, 70, 200);
    dest = p; order.dist = Math.hypot(dest.x - shop.x, dest.z - shop.z);
    phase = 'toDest';
    cupShop.visible = false;
    cupDrop.position.set(dest.x, 0, dest.z); cupDrop.visible = true;
    if (ctx.audio && ctx.audio.bell) ctx.audio.bell();
    if (order.gate) {
      const c = pick(CALL_GATE);
      toast(`📞 ${order.name}: "${fill(c[0], {})}" — tới cách cổng ${GATE_R}m là giao được!`,
        `${order.name}: "${fill(c[1], {})}" — drop from ${GATE_R}m away!`, '#9ad0ff');
    } else {
      toast(`🧋 Đã lấy trà sữa — giao tới ${order.addr} (còn ${Math.round(order.dist)}m)`,
        `Tea picked up — deliver to ${order.addr} (${Math.round(order.dist)}m away)`, '#8f8');
    }
  }

  function doReroute() {
    if (!order || order.rerouted) return;
    order.rerouted = true; pendReroute = -1;
    const oldAddr = order.addr;
    order.addr = order.addr2 !== oldAddr ? order.addr2 : pick(ADDR);
    let p = kerbSpot(shop.x, shop.z, 70, 210);
    for (let k = 0; k < 6 && Math.hypot(p.x - dest.x, p.z - dest.z) < 45; k++) p = kerbSpot(shop.x, shop.z, 70, 210);
    dest = p; order.dist = Math.hypot(dest.x - shop.x, dest.z - shop.z);
    cupDrop.position.set(dest.x, 0, dest.z);
    const c = pick(CALL_REROUTE);
    toast(`📞 ${order.name} đổi địa chỉ: "${fill(c[0], { addr: order.addr })}" — chỗ giao vừa nhảy đi ${Math.round(order.dist)}m!`,
      `${order.name} changed address: "${fill(c[1], { addr: order.addr })}" — marker jumped!`, '#ffd166');
    if (ctx.audio && ctx.audio.bell) ctx.audio.bell();
  }

  // ---------------- shift tick ----------------
  function update(h) {
    if (!active || ctx.state.paused || ps.dead) return;
    shiftT -= h;
    if (shiftT <= 0) { shiftT = 0; endShift(false); return; }
    if (phase === 'toShop') {
      if (Math.hypot(ps.x - shop.x, ps.z - shop.z) < PICK_R) pickup();
      return;
    }
    if (phase !== 'toDest' || !order) return;
    if (pendReroute > 0) { pendReroute -= h; if (pendReroute <= 0) doReroute(); }
    const spd = Math.abs(ps.speed || 0);
    peakSpd = Math.max(peakSpd - h * 6, spd);
    if (peakSpd - spd > SPILL_DROP) spillDrink('phanh gấp');
    if (ps.health < pendHp - 0.5) spillDrink('cú va quệt');
    pendHp = ps.health;
    const rr = order.gate ? GATE_R : DROP_R;
    if (Math.hypot(ps.x - dest.x, ps.z - dest.z) < rr) deliver();
  }

  // ---------------- frame: bobbing cups + panel refresh ----------------
  let panelT = 0;
  function frame(dt) {
    cupT += dt;
    // bob only the cup+straw children so the ground ring stays flat
    if (cupShop.visible) {
      const b = Math.sin(cupT * 2.6) * 0.18;
      cupShop.children[0].position.y = 1.15 + b; cupShop.children[1].position.y = 1.5 + b;
      cupShop.rotation.y += dt * 1.4;
    }
    if (cupDrop.visible) {
      const b = Math.sin(cupT * 2.6 + 2) * 0.18;
      cupDrop.children[0].position.y = 1.15 + b; cupDrop.children[1].position.y = 1.5 + b;
      cupDrop.rotation.y -= dt * 1.4;
    }
    panelT += dt;
    if (panelT > 0.25) { panelT = 0; refreshPanel(); }
  }

  // ---------------- DOM panel (built once, text updated 4Hz) ----------------
  let panelEl = null, pTxt = null;
  function buildPanel() {
    const host = document.getElementById('ui') || document.body;
    panelEl = document.createElement('div');
    panelEl.style.cssText = 'position:fixed;left:12px;bottom:96px;z-index:41;pointer-events:none;' +
      'background:rgba(10,14,24,.82);border:1px solid #ff9ecf66;border-radius:10px;padding:8px 12px;' +
      'color:#ffe9f4;font:12px/1.5 system-ui,sans-serif;white-space:pre-line;max-width:340px;';
    pTxt = document.createElement('div');
    panelEl.appendChild(pTxt);
    host.appendChild(panelEl);
  }
  function refreshPanel() {
    if (!pTxt || !active || !order) return;
    const min = Math.max(1, Math.ceil(shiftT / 10));
    const avg = done ? (starsSum / done).toFixed(1) : '–';
    const line = phase === 'toShop' ? `🧋 Lấy trà: ${order.name} — ${order.addr}`
      : `📦 Giao: ${order.addr}${order.gate ? ' (ĐỂ Ở CỔNG)' : ''}${order.spill ? ' 💥 spill!' : ''}`;
    pTxt.textContent = `GIAO TRÀ SỮA · đơn ${done}/${ORDERS_N} · ⏱ ${min} phút${rush ? ' · 🔥 CAO ĐIỂM' : ''}/⭐ ${avg} · bo ${fmtVND(tipsEarned)}/${line}`;
  }
  function panel(show) {
    if (show) { if (!panelEl) buildPanel(); panelEl.style.display = 'block'; refreshPanel(); }
    else if (panelEl) panelEl.style.display = 'none';
  }

  // ---------------- minimap dot ----------------
  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    ctx.hud.addMapLayer((g, W2M, S, big) => {
      if (!active) return;
      const p = phase === 'toShop' ? shop : dest;
      const xy = W2M(p.x, p.z);
      const x = xy[0], y = xy[1];
      if (x < -10 || y < -10 || x > S + 10 || y > S + 10) return;
      const r = (big ? 5 : 4.5) * (S / 360);
      g.fillStyle = phase === 'toShop' ? '#ff9ecf' : '#7dffa8';
      g.strokeStyle = '#20242e'; g.lineWidth = 1.5 * (S / 360);
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    });
  }

  // ---------------- key + lifecycle ----------------
  let ach = null;
  function bumpAch() {
    if (ach && ach.bump) ach.bump('shipper10', 1);
  }
  function key(e) {
    if (!e || e.code !== 'Semicolon' || e.repeat) return false;
    if (!ctx.state.started || ctx.state.paused) return false;
    if ((ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) || (ctx.mmenu && ctx.mmenu.isOpen)) return false;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return false;
    if (active) cancelShift(); else startShift();
    return true;
  }
  function start() {
    ach = (ctx.addons || []).find((a) => a.id === 'achieve') || null;
    // phone app — the shift is no longer tied to a street spot (VIEC code12)
    const ph = (ctx.addons || []).find((a) => a.id === 'phone');
    if (ph && typeof ph.registerApp === 'function') {
      try { ph.registerApp({ id: 'shipper', icon: '🧋', vi: 'Ca shipper', en: 'Tea shift', bg: 'linear-gradient(135deg,#8d6e63,#4e342e)', open: () => { if (active) cancelShift(); else startShift(); } }); } catch { /* optional */ }
    }
    if (ach && ach.register) ach.register({
      id: 'shipper10', icon: '🧋', vi: 'Shipper mát tay', en: 'Tea-destiny shipper',
      hvi: 'Giao tổng cộng 10 cốc trà sữa cho khách Hà Nội', hen: 'Deliver 10 bubble teas to Hanoi customers in total',
      c: 'shipperOrders', goal: ORDERS_N,
    });
  }
  function disposeAll() {
    cupGeo.dispose(); strawGeo.dispose(); ringGeo.dispose();
    matPink.dispose(); matGreen.dispose(); matRing.dispose();
    if (root.parent) root.parent.remove(root);
  }

  // debug/test API (also handy from the console)
  ctx.shipper = {
    get active() { return active; },
    get phase() { return phase; },
    get done() { return done; },
    get shiftT() { return shiftT; },
    get rush() { return rush; },
    get order() { return order ? { name: order.name, addr: order.addr, gate: order.gate, spill: order.spill, rerouted: order.rerouted, dist: order.dist } : null; },
    get shop() { return shop; },
    get dest() { return dest; },
    get stats() { return { orders: st.orders, tips: st.tips, shifts: st.shifts, wins: st.wins, spills: st.spills, best: st.best }; },
    start() { startShift(); },
    cancel() { cancelShift(); },
    debugReroute() { if (active && phase === 'toDest') doReroute(); },
    debugSpill() { spillDrink('test'); },
    debugDeliver() { if (active && phase === 'toDest' && order) deliver(); },
    debugSetShiftT(v) { shiftT = Math.max(0.05, v); },
  };

  return {
    id: 'shipper',
    key, start, update, frame,
    helpTitle: '🧋 SHIPPER GIỜ CAO ĐIỂM',
    help: [
      { key: ';', vi: 'Bắt / nghỉ ca shipper trà sữa (cần xe máy, mô tô hoặc ô tô)', en: 'Start / stop a bubble-tea delivery shift (scooter, motor or car)' },
      { key: ';', vi: 'Ca cao điểm: 10 đơn, khách bo thêm 25% nếu giao trong khoảng 11–13h hoặc 17–19h', en: 'Rush shift: 10 orders, x1.25 tips during rush hour 11–13h / 17–19h' },
    ],
  };
}