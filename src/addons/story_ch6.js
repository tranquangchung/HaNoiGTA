// story_ch6.js
// Chương 6 — "Lan lên sóng" — nhiệm vụ 26–30.
// Hợp đồng module: CHUNG.md (export đúng 3 tên: CHAPTER, SPOTS, TYPES).
// KHÔNG import gì cả — mọi thứ lấy từ K (toolkit do khung cấp): THREE, KIT, LAYOUT...
// Đạo cụ dùng geometry/material DÙNG CHUNG (cache SH) — prop của chương này
// track trong st.mine và gỡ sạch trong end() (KHÔNG qua K.addProp vì dropProp
// sẽ dispose geometry chung). NPC/xe đỗ tạo bằng K.makeNpc/K.makeParkedScooter
// (geometry mới mỗi lần) thì vẫn dùng K.addProp cho khung quản lý.
//
// Phím của chương: SPACE (canh nhịp — nhiệm vụ 30, yêu cầu xuống xe) và
// DIGIT1–3 (chọn câu trả lời bình luận — pattern ch2/ch3/ch5). Space chỉ bị
// nuốt khi đang ĐỨNG YÊN trong minigame nhịp; đang cưỡi xe trả false để
// main.js còn cho phanh.

// ------------------------------------------------------------------ shared props
let SH = null;
function sh(K) {
  if (!SH) {
    const T = K.THREE;
    SH = {
      box: new T.BoxGeometry(1, 1, 1),
      cyl: new T.CylinderGeometry(0.5, 0.5, 1, 12),
      sph: new T.SphereGeometry(0.5, 10, 8),
      mats: {},
    };
  }
  return SH;
}
function mat(K, color) {
  const S = sh(K);
  if (!S.mats[color]) S.mats[color] = new K.THREE.MeshLambertMaterial({ color });
  return S.mats[color];
}
// blk/cylM/sphM: khối đơn giản dùng geometry chung; tham số là kích thước đầy đủ.
function blk(K, color, w, h, d, x, y, z) {
  const m = new K.THREE.Mesh(sh(K).box, mat(K, color));
  m.scale.set(w, h, d);
  m.position.set(x || 0, y || 0, z || 0);
  return m;
}
function cylM(K, color, dia, h, x, y, z) {
  const m = new K.THREE.Mesh(sh(K).cyl, mat(K, color));
  m.scale.set(dia, h, dia);
  m.position.set(x || 0, y || 0, z || 0);
  return m;
}
function sphM(K, color, dia, x, y, z) {
  const m = new K.THREE.Mesh(sh(K).sph, mat(K, color));
  m.scale.set(dia, dia, dia);
  m.position.set(x || 0, y || 0, z || 0);
  return m;
}
function person(K, shirt, s) {
  const g = new K.THREE.Group();
  g.add(blk(K, shirt, 0.46 * s, 0.62 * s, 0.28 * s, 0, 0.98 * s, 0));
  g.add(sphM(K, K.KIT.skin, 0.34 * s, 0, 1.46 * s, 0));
  g.add(sphM(K, K.KIT.hair, 0.37 * s, 0, 1.54 * s, -0.03 * s));
  g.add(blk(K, K.KIT.denim, 0.36 * s, 0.62 * s, 0.24 * s, 0, 0.36 * s, 0));
  return g;
}
// Gỡ obj khỏi parent mà KHÔNG dispose (geometry chung của module).
function unprop(obj) {
  if (obj && obj.parent) obj.parent.remove(obj);
}
function clearMine(st) {
  if (!st || !st.mine) return;
  while (st.mine.length) unprop(st.mine.pop());
}

// ------------------------------------------------------------------ toán học nhỏ
function dpt(a, b) { return Math.hypot(b.x - a.x, b.z - a.z); }
function groundAt(K, x, z) {
  let y = 0;
  try { if (K.ctx.city && K.ctx.city.groundY) y = K.ctx.city.groundY(x, z) || 0; } catch (e) { y = 0; }
  return y;
}
function shuffleArr(arr, rnd) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
const dong = (n) => Math.round(n / 1000) + 'k';
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });

// ------------------------------------------------------------------ SPOTS
// V1 map không có phố Hàng Đào / Hàng Bài thật — chọn điểm hợp lý trong
// city.pois + LAYOUT (offset, không hard-code tọa độ tuyệt đối).
export const SPOTS = {
  // Shop áo của Lan — phố Hàng Đào, phía đông-nam hồ Gươm, sát khu Phố Cổ.
  hangdao: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    if (oqc && typeof oqc.x === 'number') {
      return { x: oqc.x + 120, z: oqc.z - 60, name: 'shop áo Lan — Hàng Đào' };
    }
    return { x: 120, z: -60, name: 'shop áo Lan — Hàng Đào' };
  },
  // Quán net Hàng Bài — phía tây bắc Phố Cổ, ngược hướng shop Hàng Đào.
  hangbai: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    if (oqc && typeof oqc.x === 'number') {
      return { x: oqc.x - 90, z: oqc.z - 100, name: 'quán net Hàng Bài' };
    }
    return { x: 20, z: -120, name: 'quán net Hàng Bài' };
  },
};

// ==================================================================
// 26. LIVE ĐẦU TIÊN — livestream bán áo cho Lan ở Hàng Đào. Bình luận
// của người xem hiện ra liên tục: bấm 1/2/3 chọn câu trả lời thuyết phục
// nhất. Trả lời hay tăng người xem, trả lời cụt lủn mất người xem — viewer
// về 0 là live fail. Sống sót tới hết buổi live là thắng; đơn 11 giờ đêm
// ("Ship không anh?" — "Có, ship bằng chính anh đây.") tự đến.
// ==================================================================
// Pool bình luận: mỗi phần tử = 1 câu hỏi; ch[0] là trả lời HAY, ch[1] an
// toàn (giữ nguyên), ch[2] cụt lủn (mất viewer). Runtime xáo thứ tự mỗi
// lượt (shuffleArr) — đáp án tốt không đứng yên một nút.
const COMMENTS26 = [
  {
    c: 'Áo này mặc đi mưa được không shop?',
    ch: [
      { vi: 'Dược em ơi — mưa bao nhiêu đây shop cũng bán cả.' },
      { vi: 'Mặc thì được.' },
      { vi: 'Mưa gió gì không liên quan tới áo.' },
    ],
  },
  {
    c: 'Shop live khuya thế này có ai mua đâu.',
    ch: [
      { vi: '11 giờ đêm vẫn có người mua — với có anh shiper đây.' },
      { vi: 'Cũng may là có anh.' },
      { vi: 'Không mua thì ngủ đi.' },
    ],
  },
  {
    c: 'Size L còn không anh?',
    ch: [
      { vi: 'Còn em ơi — chuẩn form, mặc là đẹp luôn.' },
      { vi: 'Để shop kiểm tra đã.' },
      { vi: 'Hết rồi. Ai bảo để giờ mới hỏi.' },
    ],
  },
  {
    c: 'Live xong có mã giảm giá không shop?',
    ch: [
      { vi: 'Có chứ — ai xem live tới cuối là có mã nhé.' },
      { vi: 'Để tính thử đã.' },
      { vi: 'Không có.' },
    ],
  },
  {
    c: 'Mấy tiếng rồi mà chưa ai chốt đơn đâu shop ơi.',
    ch: [
      { vi: 'Chốt đơn đầu tiên là em nhé — cảm ơn em đã xem tới giờ.' },
      { vi: 'Sắp có người chốt thôi.' },
      { vi: 'Chưa chốt thì mai shop nghỉ live.' },
    ],
  },
  {
    c: 'Anh shiper này đẹp trai không?',
    ch: [
      { vi: 'Đẹp trai thì không dám nhận, chứ ship thì có em ơi.' },
      { vi: 'Cũng bình thường.' },
      { vi: 'Mua áo hay là ngắm anh?' },
    ],
  },
];

function initLive(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.views = P.vStart; st.liveT = 0; st.asking = false;
  st.cT = 3; st.orderDone = false; st.commentIdx = 0; st.hintT = 0;
  st.optsNow = null; st.poolNow = null;
  const p0 = K.dryPoint(spot.x + 4, spot.z + 3);
  const gy = groundAt(K, p0.x, p0.z);
  // giá treo áo + bàn display + điện thoại kê giá đỡ + đèn ring
  const set = new K.THREE.Group();
  set.add(cylM(K, 0x8a7a5c, 0.1, 1.9, -1.2, 0.95, 0));
  set.add(cylM(K, 0x8a7a5c, 0.1, 1.9, 1.2, 0.95, 0));
  const bar = cylM(K, 0x8a7a5c, 0.08, 2.4, 0, 1.85, 0);
  bar.rotation.z = Math.PI / 2;
  set.add(bar);
  const shirtCols = [0xff8fb1, 0x7fd8ff, 0xffe08a];
  for (let i = 0; i < 3; i++) {
    set.add(blk(K, shirtCols[i], 0.5, 0.7, 0.08, -0.7 + i * 0.7, 1.45, 0));
  }
  set.add(blk(K, 0xc8b89a, 1.4, 0.08, 0.7, 0, 0.72, 1.2));
  set.add(blk(K, 0x8a7a5c, 0.1, 0.72, 0.1, -0.6, 0.36, 1.2));
  set.add(blk(K, 0x8a7a5c, 0.1, 0.72, 0.1, 0.6, 0.36, 1.2));
  set.add(cylM(K, 0x3a3f45, 0.06, 1.5, 0.9, 0.75, 1.9));
  set.add(blk(K, 0x14161a, 0.16, 0.3, 0.04, 0.9, 1.6, 1.9));
  set.add(sphM(K, 0xfff2c8, 0.34, 0.9, 1.85, 1.9));
  set.position.set(p0.x, gy, p0.z);
  K.ctx.scene.add(set);
  st.mine.push(set);
  // vài người xem đêm đứng vỉa hè (không phải NPC nhiệm vụ — chỉ cho phố đông)
  for (let i = 0; i < 2; i++) {
    const g = person(K, K.KIT.shirt[(i * 2 + 3) % K.KIT.shirt.length], 1);
    const sx = p0.x - 2.5 - i * 1.6, sz = p0.z + 1 + i * 0.8;
    g.position.set(sx, groundAt(K, sx, sz), sz);
    K.ctx.scene.add(g);
    st.mine.push(g);
  }
  K.setBeacon([{ x: spot.x, z: spot.z, color: K.KIT.uiGold, h: 18 }]);
}
function livePicked(st, def, K, c) {
  if (!st.asking) return;
  st.asking = false;
  const P = def.params;
  const good = st.poolNow[0];
  if (c === good) {
    st.views += P.vGood;
    K.toast('Trả lời đúng ý người xem — +' + P.vGood + ' người xem.', 'Good reply — viewers up.', '#8aff6a');
  } else if (c === st.poolNow[1]) {
    st.views += P.vMid;
    K.toast('Trả lời an toàn — người xem đứng yên.', 'Safe reply — viewers steady.', '#ffd166');
  } else {
    st.views -= P.vBad;
    K.toast('Trả lời cụt lủn — người xem bỏ hết!', 'Flat reply — viewers leaving!', '#ff4d6d');
  }
  st.optsNow = null; st.poolNow = null;
  if (st.views <= 0) { st.views = 0; K.fail(); return; }
}
function tickLive(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (K.dead()) return;
  if (K.onScooter()) {
    st.hintT -= h;
    if (st.hintT <= 0) {
      st.hintT = 4;
      K.toast('Live mà cưỡi xe thì quay mặt vào đâu? Dừng xe lại đã.', 'No livestreaming from the bike — park it first.', '#ffd166');
    }
    return;
  }
  st.liveT += h;
  if (st.liveT >= P.dur) { st.liveT = P.dur; K.succeed(); return; }
  // đơn đầu tiên lúc 11 giờ đêm — "Ship không anh?" (KICH_BAN #26)
  if (!st.orderDone && st.liveT >= P.firstOrder) {
    st.orderDone = true;
    K.talk([
      { sp: '', vi: '11 giờ đêm. Khung chat đang lim dim thì một tin nhắn chạy vào.' },
      { sp: '@khach_dem', vi: 'Ship không anh?' },
      { sp: 'Minh', vi: 'Có, ship bằng chính anh đây.' },
      { sp: 'Lan', vi: 'Anh ơi... đơn THẬT kìa! Đơn này tính người xem cho anh đấy.' },
    ], {
      after: () => {
        st.views += P.orderBoost;
        K.toast('ĐƠN ĐẦU TIÊN! +' + P.orderBoost + ' người xem.', 'FIRST ORDER! +' + P.orderBoost + ' viewers.', '#8aff6a');
      },
    });
    return;
  }
  st.cT -= h;
  if (st.cT <= 0 && !st.asking) {
    st.cT = P.cMin + Math.random() * (P.cMax - P.cMin);
    const pool = COMMENTS26[st.commentIdx % COMMENTS26.length];
    st.commentIdx++;
    st.asking = true;
    st.poolNow = pool.ch;
    st.optsNow = shuffleArr(pool.ch, Math.random);
    K.talk([
      { sp: 'Bình luận', vi: pool.c },
      { sp: 'Minh', vi: 'Chọn một câu trả lời đi — người xem đang chờ:' },
    ], { choices: st.optsNow, onPick: (c) => livePicked(st, def, K, c) });
  }
}
function hudLive(st, def, en) {
  const P = def.params;
  const left = Math.max(0, Math.ceil(P.dur - st.liveT));
  return {
    prog: en
      ? 'Live: ' + left + 's left — viewers: ' + st.views + ' (reply 1/2/3, viewers 0 = flop)'
      : 'Live: còn ' + left + 's — người xem: ' + st.views + ' (chọn câu trả lời, phím 1/2/3 — viewer 0 là fail)',
    bar: Math.max(0, Math.min(1, st.views / 20)),
  };
}
function keyLive(e, st, def, K) {
  return false; // không có phím riêng của type — DIGIT do khung xử lý trong hộp thoại
}
function endLive(st, def, K) {
  clearMine(st);
  st.optsNow = null; st.poolNow = null;
}

// ==================================================================
// 27. TỰ SHIP ĐƠN — giao 10 đơn cho Lan, gộp theo 4 điểm giao trên vòng
// quanh Phố Cổ (không dài quá 8 phút). Cưỡi xe tới beacon đỏ; cứ tới gần
// là khách hay "đổi địa chỉ" một lần/điểm. Hết giờ là fail; đi bộ không
// chết ai nhưng chậm quá thành thua.
// ==================================================================
const SHIP_LINES = [
  ['Giao đơn. Khách: "Để ở cổng giúp em." — Em ơi, cổng nào? Cả dãy có 40 cái cổng.', 'Delivered. Customer: "Leave it at the gate." — Which gate? This block has 40 of them.'],
  ['Giao đơn. Khách: "5 phút nữa em xuống." — 30 phút sau, khách vẫn đang "5 phút nữa".', 'Delivered. Customer: "5 more minutes." — 30 minutes later, still "5 more minutes".'],
  ['Chỉ định: "Nhà có cây bàng, cửa xanh, hỏi bà bán xôi." — Cả phố này có 7 cây bàng.', 'Directions: "Starfruit tree, green door, ask the sticky-rice lady." — This street has 7 starfruit trees.'],
  ['Giao xong. Khách: "Cảm ơn shipper nhiều!" — Lịch sự thế này chắc được tip chứ?', 'Delivered. Customer: "Thanks so much!" — That polite, right? Tip incoming?'],
];

function initShip(st, def, spot, K) {
  const P = def.params;
  const city = K.ctx.city;
  const c = city && city.pois && city.pois.oqCenter && typeof city.pois.oqCenter.x === 'number'
    ? city.pois.oqCenter : spot;
  st.mine = []; st.timer = P.timer; st.delivered = 0; st.shipIdx = 0; st.hintT = 0; st.cx = c.x; st.cz = c.z;
  st.pts = P.counts.map((n, i) => {
    const a = P.ringAngles[i % P.ringAngles.length];
    const r = P.ringRadii[i % P.ringRadii.length];
    const d = K.dryPoint(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r);
    const p = K.snapPoint(d.x, d.z);
    const g = person(K, K.KIT.shirt[(i + 2) % K.KIT.shirt.length], 1);
    g.position.set(p.x, groundAt(K, p.x, p.z), p.z);
    K.ctx.scene.add(g);
    st.mine.push(g);
    return { x: p.x, z: p.z, a, r, orders: n, done: false, rerouted: false, person: g };
  });
  // chồng hàng đợi ở đầu shop
  const p0 = K.dryPoint(spot.x + 3, spot.z + 3);
  const pile = new K.THREE.Group();
  for (let i = 0; i < 4; i++) {
    pile.add(blk(K, 0xc8a165, 0.5, 0.35, 0.4, (i % 2) * 0.55 - 0.27, 0.18 + Math.floor(i / 2) * 0.36, 0));
  }
  pile.position.set(p0.x, groundAt(K, p0.x, p0.z), p0.z);
  K.ctx.scene.add(pile);
  st.mine.push(pile);
  setBeaconTo(st, K, 0);
}
function setBeaconTo(st, K, i) {
  const pt = st.pts[i];
  K.setBeacon([{ x: pt.x, z: pt.z, color: K.KIT.uiRed, h: 16 }]);
}
function shipDeliver(st, def, K, pt) {
  pt.done = true;
  st.delivered += pt.orders;
  const ln = SHIP_LINES[st.shipIdx % SHIP_LINES.length];
  st.shipIdx++;
  K.toast('Giao ' + pt.orders + ' đơn. ' + ln[0], ln[1], '#8aff6a');
  if (st.delivered >= def.params.total) { K.succeed(); return; }
  const ni = st.pts.findIndex((q) => !q.done);
  if (ni >= 0) setBeaconTo(st, K, ni);
}
function tickShip(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (K.dead()) return;
  st.timer -= h;
  if (st.timer <= 0) { st.timer = 0; K.fail(); return; }
  st.hintT -= h;
  const i = st.pts.findIndex((q) => !q.done);
  if (i < 0) return;
  const pt = st.pts[i];
  const d = K.dist(pt.x, pt.z);
  // khách đổi địa chỉ — đúng MỘT lần khi lần đầu tới gần
  if (!pt.rerouted && d <= P.rerouteR) {
    pt.rerouted = true;
    const a2 = pt.a + P.rerouteShift;
    const d2 = K.dryPoint(st.cx + Math.cos(a2) * pt.r, st.cz + Math.sin(a2) * pt.r);
    const p2 = K.snapPoint(d2.x, d2.z);
    pt.x = p2.x; pt.z = p2.z; pt.a = a2;
    pt.person.position.set(pt.x, groundAt(K, pt.x, pt.z), pt.z);
    K.setBeacon([{ x: pt.x, z: pt.z, color: K.KIT.uiRed, h: 16 }]);
    K.toast('Khách vừa đổi địa chỉ — beacon đỏ nhảy đi chỗ khác.', 'Customer changed the address — the beacon moved.', '#ffd166');
    return;
  }
  if (d <= P.dropR) {
    if (K.onScooter()) { shipDeliver(st, def, K, pt); return; }
    if (st.hintT <= 0) {
      st.hintT = 4;
      K.toast('Giao đơn phải đang cưỡi xe — đứng đây thì ôm đơn mà đi bộ.', 'Deliveries need the bike — on foot you\'ll be waiting all day.', '#ffd166');
    }
  }
}
function hudShip(st, def, en) {
  const P = def.params;
  const t = Math.max(0, Math.ceil(st.timer));
  const i = st.pts ? st.pts.findIndex((q) => !q.done) : -1;
  return {
    prog: en
      ? 'Orders: ' + st.delivered + '/' + P.total + ' — ' + t + 's left' + (i >= 0 ? ' — next stop: red beacon' : '')
      : 'Đơn: ' + st.delivered + '/' + P.total + ' — còn ' + t + 's' + (i >= 0 ? ' — điểm giao tiếp theo: beacon đỏ' : ''),
    bar: Math.max(0, Math.min(1, st.timer / P.timer)),
  };
}
function keyShip(e, st, def, K) {
  return false;
}
function endShip(st, def, K) {
  clearMine(st);
  if (st.pts) for (const pt of st.pts) pt.person = null;
  st.pts = [];
}

// ==================================================================
// 28. BOM HÀNG — khách COD tắt máy. Hỏi 3 người hàng xóm quanh shop (tới
// gần để hỏi), mỗi người chỉ một đầu mối; tới đủ đầu mối thì khách hiện
// ra — đuổi theo bằng xe ôm, tới gần trong 7m khi đang cưỡi xe là bắt được.
// Hết 5 phút (hoặc đuổi quá 120s) là để khách mất.
// ==================================================================
const NBR_TALKS = [
  [
    { sp: 'Bà bán xôi', vi: '"À, túi áo shop Lan hả? Hồi nãy có cô này đi qua, tay cầm cái túi, mặt thì... biết rồi đấy."' },
    { sp: 'Bà bán xôi', vi: '"Nó đi về hướng bên hồ. Cháu cứ tới chỗ bà chỉ là biết tin tiếp."' },
  ],
  [
    { sp: 'Cô hàng cơm', vi: '"Cô này hả? Tôi gặp nó lúc nãy — nghe điện thoại, giọng to: "Em không mua nữa đâu, tại..." Rồi nó đi thẳng hướng bên kia."' },
    { sp: 'Cô hàng cơm', vi: '"Giờ gọi lại thì tắt máy. Tôi chỉ có thế thôi, cháu cứ theo beacon mà tìm."' },
  ],
  [
    { sp: 'Ông bán hoa', vi: '"Khách bom hàng à? Nó hay ra quán cà phê chỗ này lắm — đi một vòng quanh đó như đang đợi ai."' },
    { sp: 'Ông bán hoa', vi: '"Cháu đuổi thì bám đúng nó vào, đừng có đứng chờ ở đường khác nhé."' },
  ],
];
const CLUE_TOASTS = [
  ['Đầu mối 1/3: khách đi về hướng hồ — để lại chiếc túi áo shop, còn nguyên.', 'Clue 1/3: she headed toward the lake — left a shop bag behind.', '#8aff6a'],
  ['Đầu mối 2/3: chỗ cô ấy nghe điện thoại — câu "em không mua nữa" nghe quen không?', 'Clue 2/3: where she took the call — "I\'m not buying anymore".', '#8aff6a'],
  ['Đầu mối 3/3: quán cà phê. Khách đang đi một vòng quanh đây — bám beacon đỏ!', 'Clue 3/3: the café. She\'s looping around — follow the red beacon!', '#8aff6a'],
];

function initBom(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.timer = P.timer; st.asked = [false, false, false]; st.found = [false, false, false];
  st.phase = 'hoi'; st.caught = false; st.chaseT = 0; st.hintT = 0; st.beacT = 0; st.cust = null; st.wps = [];
  st.nbrs = []; st.clues = [];
  // 3 người hàng xóm quanh shop (bà bán xôi callback, cô hàng cơm, ông bán hoa)
  P.nbrAngles.forEach((a, i) => {
    const d = K.dryPoint(spot.x + Math.cos(a) * P.nbrR, spot.z + Math.sin(a) * P.nbrR);
    const g = person(K, K.KIT.shirt[(i * 2 + 1) % K.KIT.shirt.length], 1);
    g.position.set(d.x, groundAt(K, d.x, d.z), d.z);
    K.ctx.scene.add(g);
    st.mine.push(g);
    st.nbrs.push({ x: d.x, z: d.z, who: ['Bà bán xôi', 'Cô hàng cơm', 'Ông bán hoa'][i] });
  });
  // 3 đầu mối (offset quanh shop — không hard-code tọa độ tuyệt đối)
  P.clueDxs.forEach((dx, i) => {
    const d = K.dryPoint(spot.x + dx[0], spot.z + dx[1]);
    const p = K.snapPoint(d.x, d.z);
    st.clues.push({ x: p.x, z: p.z });
  });
  updateBeacon(st, K);
}
function updateBeacon(st, K) {
  if (st.phase === 'duoi' && st.cust) {
    K.setBeacon([{ x: st.cust.x, z: st.cust.z, color: K.KIT.uiRed, h: 16 }]);
    return;
  }
  let best = -1, bd = Infinity;
  for (let i = 0; i < st.nbrs.length; i++) {
    if (st.asked[i]) continue;
    const d = K.dist(st.nbrs[i].x, st.nbrs[i].z);
    if (d < bd) { bd = d; best = i; }
  }
  if (best >= 0) { K.setBeacon([{ x: st.nbrs[best].x, z: st.nbrs[best].z, color: K.KIT.uiGold, h: 14 }]); return; }
  for (let i = 0; i < st.clues.length; i++) {
    if (st.asked[i] && !st.found[i]) { K.setBeacon([{ x: st.clues[i].x, z: st.clues[i].z, color: K.KIT.uiGreen, h: 14 }]); return; }
  }
}
function askNbr(st, def, K, i) {
  st.asked[i] = true;
  K.talk(NBR_TALKS[i], {
    after: () => K.toast('Hỏi ' + st.nbrs[i].who + ' xong — đầu mối ' + (i + 1) + '/3 hiện ra (beacon xanh).', 'Asked the ' + st.nbrs[i].who + ' — clue ' + (i + 1) + '/3 marked.', '#8aff6a'),
  });
}
function startChase(st, def, K) {
  st.phase = 'duoi';
  st.chaseT = 0;
  const c = st.clues[2];
  st.wps = [0, 1, 2, 3].map((i) => {
    const a = (i * Math.PI) / 2;
    const d = K.dryPoint(c.x + Math.cos(a) * def.params.loopR, c.z + Math.sin(a) * def.params.loopR);
    return K.snapPoint(d.x, d.z);
  });
  // khách xuất hiện ở waypoint đầu (cách đầu mối 35m) — không đứng sẵn trước mặt người chơi
  st.cust = { x: st.wps[0].x, z: st.wps[0].z };
  st.custWi = 1;
  K.toast('Khách xuất hiện — đang đi một vòng quanh quán cà phê. Đuổi theo!', 'The customer is out — looping the café. Chase her!', '#ff4d6d');
  updateBeacon(st, K);
}
function moveCustomer(st, P, h) {
  const wp = st.wps[st.custWi];
  const dx = wp.x - st.cust.x, dz = wp.z - st.cust.z;
  const d = Math.hypot(dx, dz);
  const step = P.custSpeed * h;
  if (d <= step + 0.01) {
    st.cust.x = wp.x; st.cust.z = wp.z;
    st.custWi = (st.custWi + 1) % st.wps.length;
  } else {
    st.cust.x += (dx / d) * step;
    st.cust.z += (dz / d) * step;
  }
}
function catchCustomer(st, def, K) {
  st.caught = true;
  K.talk([
    { sp: '', vi: 'Catch được. Cô khách đứng lại — trên người là chiếc áo y hệt áo shop Lan, nhưng là áo của shop đối thủ.' },
    { sp: 'Khách bom hàng', vi: '"Em... em mua bên đó rẻ hơn 5 nghìn. Em xin lỗi anh."' },
    { sp: 'Minh', vi: '5 nghìn với một lời xin lỗi — anh xin lời xin lỗi. Còn đơn hàng: em vẫn nhận nhé, áo shop mình mà em mặc áo khác thì phí.' },
    { sp: 'Khách bom hàng', vi: '"Em nhận. Lần sau em không bom nữa đâu... chắc vậy."' },
  ], { after: () => K.succeed() });
}
function tickBom(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (K.dead()) return;
  if (st.caught) return;
  st.timer -= h;
  if (st.timer <= 0) { st.timer = 0; K.fail(); return; }
  if (st.phase === 'duoi') {
    st.chaseT += h;
    if (st.chaseT >= P.chaseT) { K.fail(); return; }
    moveCustomer(st, P, h);
    const d = K.dist(st.cust.x, st.cust.z);
    if (d <= P.catchR) {
      if (K.onScooter()) { catchCustomer(st, def, K); return; }
      if (st.hintT <= 0) {
        st.hintT = 4;
        K.toast('Đuổi khách phải đang cưỡi xe — tới gần trong ' + P.catchR + 'm mà đi bộ thì bám được mới lạ.', 'You need the bike to catch her — on foot she\'s too quick for you.', '#ffd166');
      }
    }
  } else {
    for (let i = 0; i < st.nbrs.length; i++) {
      if (!st.asked[i] && K.dist(st.nbrs[i].x, st.nbrs[i].z) <= P.askR) { askNbr(st, def, K, i); return; }
    }
    for (let i = 0; i < st.clues.length; i++) {
      if (st.asked[i] && !st.found[i] && K.dist(st.clues[i].x, st.clues[i].z) <= P.clueR) {
        st.found[i] = true;
        K.toast(CLUE_TOASTS[i][0], CLUE_TOASTS[i][1], CLUE_TOASTS[i][2]);
        if (st.found.every(Boolean)) startChase(st, def, K);
        return;
      }
    }
  }
  st.beacT -= h;
  if (st.beacT <= 0) { st.beacT = P.beacT; updateBeacon(st, K); }
}
function hudBom(st, def, en) {
  const P = def.params;
  const t = Math.max(0, Math.ceil(st.timer));
  const asked = st.asked.filter(Boolean).length;
  const found = st.found.filter(Boolean).length;
  return {
    prog: st.phase === 'duoi'
      ? (en
        ? 'CHASE: catch her on the bike within ' + P.catchR + 'm — chase ' + Math.max(0, Math.ceil(P.chaseT - st.chaseT)) + 's | total ' + t + 's'
        : 'ĐUỔI KHÁCH: bắt cô ấy khi đang cưỡi xe, trong ' + P.catchR + 'm — đuổi còn ' + Math.max(0, Math.ceil(P.chaseT - st.chaseT)) + 's | tổng còn ' + t + 's')
      : (en
        ? 'Ask neighbors ' + asked + '/3 — clues ' + found + '/3 — ' + t + 's left'
        : 'Hỏi hàng xóm ' + asked + '/3 — đầu mối ' + found + '/3 — còn ' + t + 's'),
    bar: Math.max(0, Math.min(1, st.timer / P.timer)),
  };
}
function keyBom(e, st, def, K) {
  return false;
}
function endBom(st, def, K) {
  clearMine(st);
  st.nbrs = []; st.clues = []; st.wps = []; st.cust = null;
}

// ==================================================================
// 29. FAKER VIỆT NAM — tìm em trai Lan trốn học ở quán net Hàng Bài trước
// khi mẹ Lan tới. Trong quán có 5 bàn, màn hình của nhóc sáng nhất (nhóm
// phát sáng trên đầu). Tới gần từng bàn để xác nhận: sai bàn thì mẹ Lan
// "cắt đường" 20 giây; đồng hồ 90 giây về 0 là mẹ tới trước.
// ==================================================================
// Game thủ bàn bên không chỉ điểm — đế vương hay đổi chỗ, chỉ có màn hình
// sáng nhất là không biết nói dối.
const WRONG_TALKS = [
  [
    { sp: 'Game thủ bàn bên', vi: '"Đế vương á? Không biết — nó hay đổi chỗ lắm."' },
    { sp: 'Game thủ bàn bên', vi: '"Nhưng màn hình của nó thì sáng nhất quán. Nhìn cái đó là tìm ra."' },
  ],
  [
    { sp: 'Game thủ bàn bên', vi: '"Không phải. Em đang boss, anh tìm đâu ra thì tìm."' },
    { sp: 'Game thủ bàn bên', vi: '"Đừng đứng chắn màn hình em — em report cho shop chủ đấy."' },
  ],
];
const BRO_TALKS = [
  { sp: '', vi: 'Bàn sáng nhất quán net Hàng Bài: một thiếu niên ngả người trên ghế nhựa, màn hình hiện 0/12. Bên cạnh là chồng mì tôm đã ăn xong.' },
  { sp: 'Faker Việt Nam (em trai Lan)', vi: '"Đế vương phải có long ngai, mấy con gà biết gì." — em ấy không thèm đứng lên, chỉ gõ phím cái "cạch".' },
  { sp: 'Minh', vi: 'Em trai Lan... chị em sắp theo dõi em kìa. Về thôi em?' },
  { sp: 'Faker Việt Nam (em trai Lan)', vi: '"Về thì được. Nhưng thắng với anh một trận cái đã. Thua thì ở lại luôn — cả đời luôn."' },
];

function initFaker(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.momT = P.momT; st.wrong = 0; st.hinted = false; st.foundBro = false;
  st.checked = []; st.desks = [];
  for (let i = 0; i < P.desks; i++) st.checked.push(false);
  // Cảnh ở quán net Hàng Bài, còn init nhận spot CỦA NGƯỜI GIAO (Hàng Đào)
  // => tự resolve 'hangbai' (KHÔNG dùng tọa độ tuyệt đối).
  let net = null;
  try { net = K.resolveSpot('hangbai'); } catch (e) { net = null; }
  if (!net || !Number.isFinite(net.x) || !Number.isFinite(net.z)) net = spot;
  st.net = { x: net.x, z: net.z };
  st.bro = Math.floor(Math.random() * P.desks);
  for (let i = 0; i < P.desks; i++) {
    const dx = (i - (P.desks - 1) / 2) * P.deskGap;
    const d = K.dryPoint(st.net.x + dx, st.net.z);
    const isBro = i === st.bro;
    // bàn + màn hình (màn đế vương sáng nhất) + ghế nhựa + game thủ
    st.mine.push(blk(K, 0x5a3d2b, 2.4, 0.8, 1.2, d.x, 0.4, d.z));
    st.mine.push(blk(K, isBro ? 0xd8f4ff : 0x223048, 1.0, 0.66, 0.12, d.x, 1.15, d.z - 0.35));
    if (isBro) st.mine.push(sphM(K, 0x9fd8ff, 1.4, d.x, 1.75, d.z - 0.35));
    const g = person(K, K.KIT.shirt[(i + 2) % K.KIT.shirt.length], 1);
    g.position.set(d.x, groundAt(K, d.x, d.z), d.z + 1.6);
    st.mine.push(g);
    st.desks.push({ x: d.x, z: d.z, bro: isBro });
  }
  // quầy net phía sau dãy bàn
  st.mine.push(blk(K, 0x4a2f1d, 6, 1.1, 1.2, st.net.x, 0.55, st.net.z - 10));
  for (const o of st.mine) K.ctx.scene.add(o);
  // beacon vàng dẫn tới quán net (phía trước dãy bàn, không chỉ vào bàn nào)
  K.setBeacon([{ x: st.net.x, z: st.net.z + 12, color: K.KIT.uiGold, h: 14 }]);
}
function tickFaker(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (K.dead()) return;
  if (st.foundBro) return;
  st.momT -= h;
  if (st.momT <= 0) { st.momT = 0; K.fail(); return; }
  if (!st.hinted && st.momT <= P.hintAt) {
    st.hinted = true;
    K.toast('Mẹ Lan sắp tới — màn hình nào sáng nhất thì là đế vương. Sai bàn: mẹ Lan bớt được ' + P.wrongPenalty + ' giây đường.',
      'Mom is almost here — the brightest screen is the Emperor. Wrong desk: Mom gets ' + P.wrongPenalty + 's closer.', '#ffd166');
  }
  for (let i = 0; i < st.desks.length; i++) {
    if (st.checked[i] || K.dist(st.desks[i].x, st.desks[i].z) > P.deskR) continue;
    st.checked[i] = true;
    if (st.desks[i].bro) {
      st.foundBro = true;
      K.talk(BRO_TALKS, { after: () => K.succeed() });
    } else {
      const wt = WRONG_TALKS[st.wrong % WRONG_TALKS.length];
      st.wrong++;
      st.momT = Math.max(0, st.momT - P.wrongPenalty);
      K.talk(wt, {
        after: () => K.toast('Sai bàn! Mẹ Lan còn ' + Math.ceil(st.momT) + 's đường.',
          'Wrong desk! Mom is ' + Math.ceil(st.momT) + 's away.', '#ffd166'),
      });
    }
    return;
  }
}
function hudFaker(st, def, en) {
  const P = def.params;
  const t = Math.max(0, Math.ceil(st.momT));
  return {
    prog: en
      ? 'Find Lan\'s brother — brightest screen — Mom in ' + t + 's (wrong desk −' + P.wrongPenalty + 's)'
      : 'Tìm em trai Lan — màn hình sáng nhất — mẹ Lan còn ' + t + 's (sai bàn −' + P.wrongPenalty + 's)',
    bar: Math.max(0, Math.min(1, st.momT / P.momT)),
  };
}
function keyFaker(e, st, def, K) {
  return false;
}
function endFaker(st, def, K) {
  clearMine(st);
  st.desks = [];
}

// ==================================================================
// 30. GÁNH TEAM — đế vương không chịu về nếu trận "Liên Minh Huyễn Hoặc"
// chưa thắng. 12 hiệp, mỗi hiệp thanh nhịp vàng chạy 0,9–1,5 giây (ngẫu
// nhiên) rồi mở đúng 0,32 giây: hiện "GANK!" là bấm SPACE. Cần 7/12 mạng.
// Bấm sớm khi chưa mở hoặc trễ nhịp đều mất một mạng — bấm loạn là thua.
// Từ hiệp 6: có bóng người đứng ở cửa (chưa ai dám nhìn lại).
// ==================================================================
const WIN_TALKS = [
  { sp: '', vi: 'Hiệp cuối — thanh nhịp mở đúng 0,3 giây, Minh bấm cái "cạch". Màn hình hiện VICTORY. Cả quán net Hàng Bài đứng dậy vỗ tay như xem chung kết.' },
  { sp: 'Faker Việt Nam (em trai Lan)', vi: '"Đế vương không cần long ngai — cần team biết canh nhịp." — nhóc đứng dậy, thu đồ nhanh hơn cả 0/12.' },
  { sp: 'Mẹ Lan', vi: 'VỀ NHÀ. CẢ HAI.' },
  { sp: 'Minh', vi: 'Gánh team thành công. Bị mẹ người khác gánh về.' },
];

function nextLead(P) { return P.leadMin + Math.random() * P.leadVar; }
// Kết thúc một hiệp: sang hiệp kế, hoặc chốt trận (win/lose) sau hiệp cuối.
function advanceRound(st, def, K) {
  const P = def.params;
  if (st.round >= P.rounds) {
    st.finished = true;
    if (st.kills >= P.need) K.talk(WIN_TALKS, { after: () => K.succeed() });
    else K.fail();
    return;
  }
  st.round++;
  st.phase = 'lead'; st.roundT = 0;
  st.lead = nextLead(P);
  if (st.barFill) { st.barFill.scale.x = 0.03; st.barFill.material = mat(K, K.KIT.uiGold); }
  if (st.round === P.momRound && !st.mom) {
    const mx = st.base.x + 8, mz = st.base.z + 8;
    st.mom = person(K, 0x7a3a5a, 1);
    st.mom.position.set(mx, groundAt(K, mx, mz), mz);
    K.ctx.scene.add(st.mom);
    st.mine.push(st.mom);
    K.toast('(Có ai đó đứng ở cửa từ hiệp hai... chưa ai dám nhìn lại.)',
      '(Someone has been standing at the door since the second half... nobody dares look back.)', '#ffd166');
  }
}
function initTeam(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.round = 1; st.kills = 0; st.finished = false;
  st.phase = 'lead'; st.roundT = 0; st.lead = nextLead(P); st.hintT = 0; st.mom = null;
  const p0 = K.dryPoint(spot.x, spot.z);
  st.base = { x: p0.x, z: p0.z };
  const gy = groundAt(K, p0.x, p0.z);
  // bàn chiến của đế vương + Minh: màn của nhóc sáng nhất (như mọi đế vương)
  st.mine.push(blk(K, 0x5a3d2b, 3.4, 0.8, 1.3, p0.x, 0.4, p0.z));
  st.mine.push(blk(K, 0xd8f4ff, 1.0, 0.66, 0.12, p0.x - 0.9, 1.15, p0.z - 0.4));
  st.mine.push(blk(K, 0x223048, 1.0, 0.66, 0.12, p0.x + 0.9, 1.15, p0.z - 0.4));
  st.mine.push(sphM(K, 0x9fd8ff, 1.4, p0.x - 0.9, 1.75, p0.z - 0.4));
  st.op = person(K, K.KIT.shirt[4], 1); // đế vương
  st.op.position.set(p0.x - 0.9, gy, p0.z + 1.1);
  K.ctx.scene.add(st.op);
  st.mine.push(st.op);
  // thanh nhịp phía trên bàn chiến: nền tối + thanh vàng đầy dần, mở = xanh
  st.barBg = blk(K, 0x223048, 3.2, 0.14, 0.14, p0.x, 2.2, p0.z - 0.4);
  st.barFill = blk(K, K.KIT.uiGold, 3.1, 0.1, 0.1, p0.x, 2.2, p0.z - 0.4);
  st.barFill.scale.x = 0.03;
  st.mine.push(st.barBg); st.mine.push(st.barFill);
  // 3 bàn khách phía sau — khán giả của trận chung kết
  for (let i = 0; i < 3; i++) {
    const dx = (i - 1) * 10;
    const d = K.dryPoint(p0.x + dx, p0.z - 9);
    st.mine.push(blk(K, 0x5a3d2b, 2.4, 0.8, 1.2, d.x, 0.4, d.z));
    st.mine.push(blk(K, 0x223048, 1.0, 0.66, 0.12, d.x, 1.15, d.z - 0.35));
    const g = person(K, K.KIT.shirt[(i + 1) % K.KIT.shirt.length], 1);
    g.position.set(d.x, groundAt(K, d.x, d.z), d.z + 1.6);
    st.mine.push(g);
  }
  // quầy net + cửa
  st.mine.push(blk(K, 0x4a2f1d, 6, 1.1, 1.2, p0.x, 0.55, p0.z + 9));
  for (const o of st.mine) K.ctx.scene.add(o);
  K.setBeacon([{ x: spot.x, z: spot.z, color: K.KIT.uiGold, h: 18 }]);
}
function tickTeam(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (K.dead()) return;
  if (st.finished) return;
  if (K.onScooter()) {
    st.hintT -= h;
    if (st.hintT <= 0) {
      st.hintT = 4;
      K.toast('Đang cưỡi xe thì chưa đánh được — tấp xe vào đã, đế vương nhìn đấy.', 'No gaming on the bike — park it, the Emperor is watching.', '#ffd166');
    }
    return;
  }
  st.roundT += h;
  if (st.phase === 'lead') {
    if (st.barFill) st.barFill.scale.x = K.clamp(st.roundT / st.lead, 0.03, 1);
    if (st.roundT >= st.lead) {
      st.phase = 'open'; st.roundT = 0;
      if (st.barFill) { st.barFill.scale.x = 1; st.barFill.material = mat(K, K.KIT.uiGreen); }
      K.toast('GANK!', 'GANK!', '#8aff6a');
    }
  } else if (st.roundT > P.win) {
    // trễ nhịp: để tuột một mạng
    K.toast('Trễ nhịp — để tuột một mạng. Đồng đội im lặng nhìn.', 'Missed the window — a kill slips away. The team says nothing.', '#ff4d6d');
    advanceRound(st, def, K);
  }
}
function keyTeam(e, st, def, K) {
  if (!e || e.code !== 'Space' || e.repeat) return false;
  if (K.dead()) return false;
  if (st.finished) return false;
  if (K.onScooter()) return false; // đang cưỡi: Space là phanh, nhả cho main.js
  const P = def.params;
  if (st.phase === 'open') {
    st.kills++;
    K.toast('Giết! ' + st.kills + '/' + P.rounds + ' mạng — đúng nhịp.', 'Kill! ' + st.kills + '/' + P.rounds + ' — on the beat.', '#8aff6a');
    advanceRound(st, def, K);
    return true;
  }
  // bấm sớm khi chưa mở — lao vào chết trước
  K.toast('Quá tay — bấm trước nhịp, lao vào chết trước. Mất một mạng.', 'Too eager — pressed before the window, died on the engage. A kill lost.', '#ff4d6d');
  advanceRound(st, def, K);
  return true;
}
function hudTeam(st, def, en) {
  const P = def.params;
  const r = Math.min(st.round, P.rounds);
  return {
    prog: en
      ? 'Round ' + r + '/' + P.rounds + ' — kills ' + st.kills + '/' + P.need + ' — SPACE when "GANK!" shows'
      : 'Hiệp ' + r + '/' + P.rounds + ' — hạ mạng ' + st.kills + '/' + P.need + ' — SPACE khi hiện "GANK!"',
    bar: st.phase === 'open' ? 1 : Math.min(1, Math.max(0, st.roundT / st.lead)),
  };
}
function endTeam(st, def, K) {
  clearMine(st);
  st.op = null; st.barBg = null; st.barFill = null; st.mom = null; st.base = null;
}

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch6_live: { init: initLive, tick: tickLive, hud: hudLive, key: keyLive, end: endLive },
  ch6_ship: { init: initShip, tick: tickShip, hud: hudShip, key: keyShip, end: endShip },
  ch6_bom: { init: initBom, tick: tickBom, hud: hudBom, key: keyBom, end: endBom },
  ch6_faker: { init: initFaker, tick: tickFaker, hud: hudFaker, key: keyFaker, end: endFaker },
  ch6_team: { init: initTeam, tick: tickTeam, hud: hudTeam, key: keyTeam, end: endTeam },
};

// ------------------------------------------------------------------ CHAPTER
export const CHAPTER = {
  id: 6,
  title: 'Chương 6 — Lan lên sóng',
  quote: 'Thành công mới chỉ dừng ở biển hiệu thôi anh ạ.',
  missions: [
    {
      id: 'ch6m26', num: 26, title: 'Live đầu tiên', type: 'ch6_live', reward: 45000,
      giver: {
        name: 'Lan (shop áo Hàng Đào)', short: 'Lan',
        where: { vi: 'Shop áo của Lan — phố Hàng Đào', en: "Lan's shirt shop — Hang Dao street" },
        spot: 'hangdao',
        objVi: 'Tìm Lan — shop áo Hàng Đào (Q để nói chuyện)',
        objEn: 'Find Lan — Hang Dao shirt shop (Q to talk)',
      },
      intro: [
        { sp: 'Lan', vi: 'Anh Minh ơi... shop có biển hiệu rồi mà chưa ai biết tới. Em live bán áo nhé — anh phụ em giữ người xem được không?' },
        { sp: 'Minh', vi: 'Live? Anh chỉ biết mỗi... ship bằng chính anh đây.' },
        { sp: 'Lan', vi: 'Thôi anh — chọn câu trả lời bình luận sao cho người xem không bỏ đi là được.' },
      ],
      objective: {
        vi: 'Đứng trước shop áo của Lan ở Hàng Đào (đang cưỡi xe thì xuống xe đã). Suốt buổi live, bình luận của người xem hiện ra — bấm phím 1/2/3 chọn câu trả lời thuyết phục nhất. Trả lời hay được tăng người xem, trả lời cụt lủn mất người xem — viewer về 0 là live thất bại, cứ thế mà thua. Sống sót tới hết thời lượng live là thắng. Đơn 11 giờ đêm tự nhiên đến.',
        en: 'Stand at Lan\'s shirt shop on Hang Dao (dismount if riding). During the live, viewer comments pop up — press 1/2/3 to pick the most convincing reply. Good replies grow the viewer count, flat ones shrink it — at zero viewers the live flops. Survive the whole live to win. The 11 pm order arrives on its own.',
      },
      params: { dur: 150, cMin: 6.5, cMax: 10.5, vStart: 10, vGood: 5, vMid: 0, vBad: 8, firstOrder: 45, orderBoost: 10 },
      success: [
        { sp: '', vi: 'Live kết thúc. Số liệu chạy lên: người xem thật, đơn thật — trong đó có đơn 11 giờ đêm.' },
        { sp: 'Lan', vi: 'Anh Minh ơi... em live tiếp nhé? Mai lại nữa đấy. Cảm ơn anh đã giữ người xem giúp em.' },
      ],
      fail: [
        { sp: '', vi: 'Khung chat im re. Người xem về hết — chỉ còn mẹ Lan với 3 cái điện thoại.' },
        { sp: 'Minh', vi: 'Anh live được 5 phút là hết vốn... thôi mai live lại, anh đứng kế bên cổ vũ.' },
      ],
      joke: 'Live đầu tiên của shop áo: kết thúc đúng lúc có người mua thật.',
      captions: [
        CAP('Live 3 tiếng, 4 người xem, 3 người là mẹ tôi đăng nhập 3 máy.', '@lan_shop', 'mẹ anh mua 2 áo rồi 😂'),
        CAP('Chốt đơn cho em ơi 🔥 (chưa ai chốt)', '@khach_dem', 'ship không anh'),
        CAP('Bán hàng online dễ lắm. Khó là có người mua.', '@lan_shop', 'mai live tiếp'),
      ],
    },
    {
      id: 'ch6m27', num: 27, title: 'Tự ship đơn', type: 'ch6_ship', reward: 55000,
      giver: {
        name: 'Lan (shop áo Hàng Đào)', short: 'Lan',
        where: { vi: 'Shop áo của Lan — phố Hàng Đào', en: "Lan's shirt shop — Hang Dao street" },
        spot: 'hangdao',
        objVi: 'Tìm Lan — shop áo Hàng Đào (Q để nói chuyện)',
        objEn: 'Find Lan — Hang Dao shirt shop (Q to talk)',
      },
      intro: [
        { sp: 'Lan', vi: 'Anh Minh ơi, live xong mà đơn em chốt được mấy cái là... mười đơn. Em chưa kịp ship nổi hết đâu.' },
        { sp: 'Minh', vi: 'Thì để anh ship. Có gì khó?' },
        { sp: 'Lan', vi: 'Khó ở chỗ khách hay đổi địa chỉ lắm anh. Với cả... em ghi hết vào đây rồi, anh đọc kỹ nhé.' },
      ],
      objective: {
        vi: 'Nhận 10 đơn của Lan, gộp theo 4 điểm giao trên vòng quanh Phố Cổ. Cưỡi xe ôm tới điểm có beacon đỏ — tới gần quá là khách đổi địa chỉ một lần, beacon sẽ nhảy đi chỗ khác; tới đúng điểm (trong 12m, đang cưỡi xe) là giao được. Hết 8 phút là hết đơn, coi như thua. Đi bộ không ai cấm, nhưng chậm quá thì hết giờ mà thôi.',
        en: 'Deliver Lan\'s 10 orders to 4 drop points around the Old Quarter. Ride to the red beacon — get too close and the customer reroutes once, the beacon jumps elsewhere; reach the point (within 12m, on the bike) to deliver. Out of time (8 minutes) = out of orders = lose. Walking is allowed, just slow.',
      },
      params: {
        total: 10, counts: [3, 3, 2, 2], timer: 480, dropR: 12, rerouteR: 30, rerouteShift: 1.2,
        ringAngles: [0.9, 2.2, 3.6, 5.0], ringRadii: [130, 120, 135, 115],
      },
      success: [
        { sp: '', vi: 'Đơn thứ 10 được giao đúng lúc khách kịp xuống — sau 30 phút "5 phút nữa".' },
        { sp: 'Lan', vi: 'Trời ơi, đủ cả! Anh shiper nhanh nhất Hàng Đào đấy. Thôi để em tính công... tính thì em không biết, em like anh một cái vậy.' },
        { sp: 'Minh', vi: 'Like với bo tip gì cũng được — miễn là mai còn đơn.' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ. Đơn còn nguyên nằm trong chồng hàng, đơn thứ mười thì ai đó vẫn đang "5 phút nữa" từ sớm.' },
        { sp: 'Lan', vi: 'Thôi anh, tại em gộp đơn làm gì cho lắm. Mai em tự ship, anh... đứng phụ em cầm hàng nhé.' },
      ],
      joke: 'Shipper không sợ mưa, không sợ nắng. Chỉ sợ "5 phút nữa em xuống".',
      captions: [
        CAP('Shipper không sợ mưa, không sợ nắng. Chỉ sợ "5 phút nữa em xuống".', '@khach_hangdao', 'anh chờ 30 phút không cáu, chắc tại không có tiền đi đâu 😆'),
        CAP('Phố này có 7 cây bàng. Tôi biết cả 7.', '@ba_banxoi', 'xôi không cháu'),
        CAP('Giao 10 đơn, nhận 10 lời cảm ơn, 0 tiền bo.', '@lan_shop', 'em bo anh 1 cái like 👍'),
      ],
    },
    {
      id: 'ch6m28', num: 28, title: 'Bom hàng', type: 'ch6_bom', reward: 60000,
      giver: {
        name: 'Lan (shop áo Hàng Đào)', short: 'Lan',
        where: { vi: 'Shop áo của Lan — phố Hàng Đào', en: "Lan's shirt shop — Hang Dao street" },
        spot: 'hangdao',
        objVi: 'Tìm Lan — shop áo Hàng Đào (Q để nói chuyện)',
        objEn: 'Find Lan — Hang Dao shirt shop (Q to talk)',
      },
      intro: [
        { sp: 'Lan', vi: 'Anh Minh ơi... có đơn bom hàng. Khách đặt 3 cái áo, bảo chờ COD, rồi tắt máy. Em live bán mà không live nổi với cái đơn đó đâu.' },
        { sp: 'Minh', vi: 'Bom hàng thì phải tìm. Cả cái phố này biết hết — hỏi hàng xóm trước đi.' },
        { sp: 'Lan', vi: 'Chỉ có anh làm được thôi anh. Em đóng cửa lúc 10 giờ — anh đến đúng giờ thì em mới đóng cửa cho yên tâm.' },
      ],
      objective: {
        vi: 'Khách bom hàng: hỏi 3 người hàng xóm quanh shop (tới gần rồi dừng lại để hỏi — beacon vàng chỉ người chưa hỏi), mỗi người chỉ một đầu mối. Tới đầu mối có beacon xanh (trong 10m) để lấy tin tiếp. Hỏi đủ 3 người và tới đủ 3 đầu mối thì khách hiện ra: đuổi theo bằng xe ôm (beacon đỏ), tới gần trong 7m khi đang cưỡi xe là bắt được. Hết 5 phút, hoặc riêng vụ đuổi quá 2 phút mà hụt, là để khách mất.',
        en: 'The COD customer went dark. Ask the 3 neighbors around the shop (walk up to each — the gold beacon marks who you haven\'t asked); each points to a clue. Reach the green-beacon clue points (within 10m). Ask all 3 and find all 3 clues and the customer appears: chase on the bike (red beacon), get within 7m while riding to catch her. Out of time (5 minutes), or out of chase time (2 minutes), and she\'s gone.',
      },
      params: {
        timer: 300, chaseT: 120, askR: 6, clueR: 10, catchR: 7, custSpeed: 2.4, loopR: 35, beacT: 1,
        nbrAngles: [0.4, 2.5, 4.4], nbrR: 10, clueDxs: [[-50, 30], [-20, -60], [35, -20]],
      },
      success: [
        { sp: '', vi: 'Catch được. Cô khách đứng lại — trên người là chiếc áo y hệt áo shop Lan, nhưng là áo của shop đối thủ.' },
        { sp: 'Lan', vi: 'Anh Minh ơi... em vừa live tin này nhé: "Shop mình vẫn sống vì khách quay lại." À mà đơn 3 áo kia vẫn chốt đấy nhé.' },
        { sp: 'Minh', vi: 'Và vì 5 nghìn cũng đáng để đi một vòng.' },
      ],
      fail: [
        { sp: '', vi: 'Khách đi mất. Số điện thoại tắt máy từ bao giờ. Bom hàng đúng nghĩa.' },
        { sp: 'Minh', vi: 'Thôi, đơn bom thì cho bom. Mai live hỏi lại: "Ai mua áo size M màu be không ạ?"' },
      ],
      joke: 'Đuổi được khách bom hàng. Không đuổi được cái giá 5 nghìn.',
      captions: [
        CAP('Đi tìm khách bom hàng như phim trinh thám. Kết phim: khách mặc áo shop khác 🕵️', '@lan_shop', 'ai mua áo size M màu be không ạ 🥲'),
        CAP('Bom hàng là tội ác. Rẻ hơn 5 nghìn cũng vậy.', '@shop_doithu', '😏'),
        CAP('Hôm nay hai người mặc áo giống nhau. Một người trả tiền.', '@khach_bom', 'em xin lỗi anh 🙏'),
      ],
    },
    {
      id: 'ch6m29', num: 29, title: 'Faker Việt Nam', type: 'ch6_faker', reward: 65000,
      giver: {
        name: 'Lan (shop áo Hàng Đào)', short: 'Lan',
        where: { vi: 'Shop áo của Lan — phố Hàng Đào', en: "Lan's shirt shop — Hang Dao street" },
        spot: 'hangdao',
        objVi: 'Tìm Lan — shop áo Hàng Đào (Q để nói chuyện)',
        objEn: 'Find Lan — Hang Dao shirt shop (Q to talk)',
      },
      intro: [
        { sp: 'Lan', vi: 'Anh Minh ơi... em trai em trốn học nữa. Nó bảo là ở quán net Hàng Bài — đúng cái quán có bảng hiệu bị rơi một chữ ấy.' },
        { sp: 'Minh', vi: 'Quán net thì anh vào tìm — nhưng mà mẹ em mà biết thì anh khó xử lắm.' },
        { sp: 'Lan', vi: 'Nhanh giúp anh nhé — mẹ em sắp tới quán rồi. Tìm bằng cách nào cũng được, miễn là trước khi mẹ tới.' },
      ],
      objective: {
        vi: 'Tới quán net Hàng Bài (beacon vàng — cách shop Hàng Đào vài trăm mét). Trong quán có 5 bàn: màn hình của em trai Lan sáng nhất, có nhóm phát sáng trên đầu. Tới gần từng bàn (trong 4.5m) để xác nhận: sai bàn thì mẹ Lan cắt ngắn 20 giây đường; tìm đúng bàn là gặp được đế vương. 90 giây mà chưa tìm được thì mẹ Lan tới trước.',
        en: 'Reach the net café on Hang Bai (gold beacon — a few hundred metres from the Hang Dao shop). Five desks inside: Lan\'s brother\'s monitor is the brightest, with a glow above it. Walk up to each desk (within 4.5m) to check: a wrong desk shortens Mom\'s travel by 20s; the right desk is the Emperor himself. 90 seconds up and Mom walks in first.',
      },
      params: { momT: 90, wrongPenalty: 20, deskR: 4.5, desks: 5, deskGap: 10, hintAt: 40 },
      success: [
        { sp: '', vi: 'Đế vương đã nằm trong tay — long ngai là ghế nhựa, 0/12, tự tin 100%.' },
        { sp: 'Minh', vi: 'Em trai Lan... 0/12 mà气场 như 6 cúp. Thôi, thắng một trận thì có gì khó.' },
      ],
      fail: [
        { sp: '', vi: 'Cửa quán net bật ra: mẹ Lan đứng ở đó, tay cầm cái túi shop áo. Đế vương biến mất sau lưng bà ấy nhanh hơn cả 0/12.' },
        { sp: 'Minh', vi: 'Anh tới chậm một bước... thôi, để lần sau. May mà chưa ai nhận ra anh.' },
      ],
      joke: 'Đế vương đúng là phải có long ngai — mà long ngai của cậu ta là ghế nhựa quán net.',
      captions: [
        CAP('Hôm nay gặp Faker Việt Nam. Faker có 6 cúp, em ấy có 6 lần bị report.', '@fakerVN', 'đế vương không chấp gà 👑'),
        CAP('Quán net Hàng Bài có một đế vương. Long ngai của em ấy là ghế nhựa.', '@fakerVN', 'ghế gaming nhé'),
        CAP('0/12 nhưng tự tin 100%. Thanh xuân là thế.', '@chu_quannet', 'trả tiền giờ đi đế vương'),
      ],
    },
    {
      id: 'ch6m30', num: 30, title: 'Gánh team', type: 'ch6_team', reward: 70000,
      giver: {
        name: 'Faker Việt Nam (em trai Lan)', short: 'Đế vương',
        where: { vi: 'Quán net Hàng Bài', en: 'Net café, Hang Bai street' },
        spot: 'hangbai',
        objVi: 'Tìm đế vương — quán net Hàng Bài (Q để nói chuyện)',
        objEn: 'Find the Emperor — Hang Bai net café (Q to talk)',
      },
      intro: [
        { sp: 'Minh', vi: 'Thắng một trận thì easy — nhưng game gì đây?' },
        { sp: 'Faker Việt Nam (em trai Lan)', vi: '"Liên Minh Huyễn Hoặc. Hiệp nào hiện GANK! thì bấm SPACE. Anh gánh team — em feed 0/12 quen rồi."' },
        { sp: 'Faker Việt Nam (em trai Lan)', vi: '"Hạ 7 trên 12 mạng là thắng. Thắng thì đế vương về nhà — còn thua thì... thôi, anh biết rồi đấy."' },
      ],
      objective: {
        vi: 'Gánh team "Liên Minh Huyễn Hoặc" giúp đế vương: 12 hiệp, mỗi hiệp thanh nhịp vàng chạy 0,9–1,5 giây rồi mở đúng 0,32 giây — hiện "GANK!" là bấm SPACE hạ mạng. Cần 7/12 mạng để thắng; bấm sớm khi chưa mở hoặc trễ nhịp đều mất một mạng. Đang cưỡi xe phải xuống xe đã.',
        en: 'Carry the Emperor\'s "Liên Minh Huyễn Hoặc" team: 12 rounds, each with a gold rhythm bar filling for 0.9–1.5s then opening for exactly 0.32s — press SPACE when "GANK!" shows to score a kill. Need 7/12 kills to win; pressing early or missing the window both cost a kill. Dismount before you play.',
      },
      params: { rounds: 12, need: 7, win: 0.32, leadMin: 0.9, leadVar: 0.6, momRound: 6 },
      success: [
        { sp: '', vi: 'VICTORY sau hiệp thứ 12. Cả quán net Hàng Bài đứng dậy vỗ tay. Đế vương thu đồ về nhà — và bóng người ở cửa cũng bước lại.' },
        { sp: 'Faker Việt Nam (em trai Lan)', vi: '"Hôm nay cho anh thắng một trận. Mai tiếp — mà mai anh còn gánh nổi team này không thì chưa biết."' },
      ],
      fail: [
        { sp: '', vi: 'Hết 12 hiệp mà chưa đủ 7 mạng. Đế vương gục mặt xuống bàn phím: "Thua rồi... ở lại quán net này luôn đấy."' },
        { sp: 'Minh', vi: 'Gánh không nổi thật... Thôi, để lần sau vậy.' },
      ],
      joke: 'Canh nhịp 12 hiệp mới thắng được 7 mạng. Mẹ Lan chỉ cần đứng ở cửa là cả team im lặng.',
      captions: [
        CAP('Gánh team thành công. Bị mẹ người khác gánh về.', '@me_Lan', 'cả mày nữa à Minh 😤'),
        CAP('Hôm nay tôi carry. Mẹ Lan carry tôi.', '@fakerVN', 'gà'),
        CAP('Victory 🏆 (ảnh chụp màn hình, góc dưới có tay mẹ Lan)', '@lan_shop', 'anh về nhà em ăn mắng chung nhé'),
      ],
    },
  ],
};