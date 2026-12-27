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
function person(K, shirt, s, who) {
  const real = K.realPerson && K.realPerson(shirt, who);
  if (real) { real.scale.setScalar(s); return real; }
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
// Toạ độ theo offset từ city.pois + LAYOUT (không hard-code tọa độ tuyệt đối);
// điểm đặt trên phố thật theo streetAt.
export const SPOTS = {
  // Shop áo của Lan — hàng Hàng Đào (streetAt), phía đông bắc hồ Gươm.
  hangdao: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    if (oqc && typeof oqc.x === 'number') {
      return { x: oqc.x + 93, z: oqc.z + 93, name: 'shop áo Lan — Hàng Đào' };   // row Hàng Đào (core/streets.js)
    }
    return { x: 120, z: -60, name: 'shop áo Lan — Hàng Đào' };
  },
  // Quán net Hàng Bồ — phía tây bắc Phố Cổ, ngược hướng shop Hàng Đào.
  // (V1 chưa có phố Hàng Bài thật; điểm này nằm trên cột Hàng Bồ theo streetAt.)
  hangbai: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    if (oqc && typeof oqc.x === 'number') {
      return { x: oqc.x - 90, z: oqc.z - 100, name: 'quán net Hàng Bồ' };
    }
    return { x: 20, z: -120, name: 'quán net Hàng Bồ' };
  },
};

// ==================================================================
// 26. LIVE ĐẦU TIÊN — livestream bán áo cho Lan ở Hàng Đào. Bình luận
// của người xem hiện ra liên tục: bấm 1/2/3 chọn câu trả lời thuyết phục
// nhất. Trả lời hay tăng người xem, trả lời cụt lủn mất người xem — viewer
// về 0 là live fail. Sống sót tới hết buổi live là thắng; đơn 11 giờ đêm
// ("Ship không anh?" — "Có! Shop có đúng một shipper, là anh đây.") tự đến.
// ==================================================================
// Pool bình luận: mỗi phần tử = 1 câu hỏi; ch[0] là trả lời HAY, ch[1] an
// toàn (giữ nguyên), ch[2] cụt lủn (mất viewer). Runtime xáo thứ tự mỗi
// lượt (shuffleArr) — đáp án tốt không đứng yên một nút.
const COMMENTS26 = [
  {
    c: 'Áo này mặc đi mưa được không shop?',
    ch: [
      { vi: 'Được chứ em, mưa thì mặc thêm cái áo mưa bên ngoài là được.' },
      { vi: 'Mặc thì được.' },
      { vi: 'Mưa thì ở nhà, hỏi áo làm gì.' },
    ],
  },
  {
    c: 'Shop live khuya thế này có ai mua đâu.',
    ch: [
      { vi: 'Có em đang xem là shop vui rồi. Mua thì càng vui.' },
      { vi: 'Cũng ít người thật.' },
      { vi: 'Không mua thì ngủ đi.' },
    ],
  },
  {
    c: 'Size L còn không anh?',
    ch: [
      { vi: 'Còn em ơi! Cái cuối cùng, từ sáng tới giờ vẫn là cái cuối cùng.' },
      { vi: 'Để shop kiểm tra đã.' },
      { vi: 'Hết rồi. Ai bảo giờ này mới hỏi.' },
    ],
  },
  {
    c: 'Live xong có mã giảm giá không shop?',
    ch: [
      { vi: 'Có chứ, ai xem tới cuối là có mã giảm giá nhé.' },
      { vi: 'Để tính thử đã.' },
      { vi: 'Không có.' },
    ],
  },
  {
    c: 'Mấy tiếng rồi mà chưa thấy ai mua nhỉ shop?',
    ch: [
      { vi: 'Người đầu tiên bao giờ cũng được nhớ mãi. Em làm người đầu tiên nhé?' },
      { vi: 'Chắc sắp có người mua rồi.' },
      { vi: 'Chưa chốt thì mai shop nghỉ live.' },
    ],
  },
  {
    c: 'Anh shipper này đẹp trai không?',
    ch: [
      { vi: 'Đẹp trai thì anh không dám nhận, nhưng nhận ship thì có.' },
      { vi: 'Cũng bình thường.' },
      { vi: 'Không mua áo thì hỏi làm gì?' },
    ],
  },
  {
    c: 'Áo này giặt máy có phai màu không shop?',
    ch: [
      { vi: 'Có phai thì cũng phai đều em ạ, coi như có thêm áo mới.' },
      { vi: 'Chắc là không đâu.' },
      { vi: 'Đừng giặt là không phai.' },
    ],
  },
  {
    c: 'Vải gì đấy anh?',
    ch: [
      { vi: 'Vải mát, mặc đi giữa trưa hè vẫn dám ra đường.' },
      { vi: 'Vải may áo.' },
      { vi: 'Vải thì là vải, hỏi khó thế.' },
    ],
  },
  {
    c: 'Có ship về Hải Phòng không shop?',
    ch: [
      { vi: 'Có em nhé! Hải Phòng thì shop gói kỹ hơn, đường xa mà.' },
      { vi: 'Để shop hỏi bên vận chuyển.' },
      { vi: 'Xa lắm, ra Hà Nội mà lấy.' },
    ],
  },
  {
    c: 'Mặc áo này đi ăn cưới người yêu cũ được không?',
    ch: [
      { vi: 'Được em! Mặc vào là cô dâu chú rể phải nhìn em trước.' },
      { vi: 'Tùy đám cưới em ạ.' },
      { vi: 'Người ta có mời em đâu.' },
    ],
  },
  {
    c: 'Người mẫu đâu mà toàn thấy anh đứng thế?',
    ch: [
      { vi: 'Người mẫu bận, shop còn mỗi anh. Được cái áo đẹp sẵn, ai mặc cũng đẹp.' },
      { vi: 'Hôm nay không có người mẫu.' },
      { vi: 'Anh đứng thì sao?' },
    ],
  },
  {
    c: 'Bớt chút đi shop, em sinh viên.',
    ch: [
      { vi: 'Bớt cho em mười nghìn, coi như shop mời em cốc trà đá.' },
      { vi: 'Giá này là giá tốt rồi em.' },
      { vi: 'Sinh viên thì mặc áo trường ấy.' },
    ],
  },
  {
    c: 'Mẹ em bảo mua áo trên mạng toàn bị lừa.',
    ch: [
      { vi: 'Mẹ em nói đúng, nên cứ nhận áo, xem kỹ rồi hẵng trả tiền nhé.' },
      { vi: 'Shop không lừa đâu.' },
      { vi: 'Thế nghe lời mẹ đi.' },
    ],
  },
  {
    c: 'Em 48 cân thì mặc size gì ạ?',
    ch: [
      { vi: 'Size S vừa đẹp em. Hôm nào ăn bún chả nhiều thì lấy size M.' },
      { vi: 'Chắc size S.' },
      { vi: 'Tự lên cân rồi tự chọn đi.' },
    ],
  },
  {
    c: 'Bạn em mua hôm qua bảo áo rộng quá.',
    ch: [
      { vi: 'Rộng thì shop đổi cho, anh chạy qua đổi tận nhà.' },
      { vi: 'Bạn em chọn nhầm size rồi.' },
      { vi: 'Thế bảo bạn em ăn nhiều vào.' },
    ],
  },
  {
    c: 'Áo đen nhìn có già không anh?',
    ch: [
      { vi: 'Áo đen mặc vào gầy đi hai cân, khỏi cần tập thể dục.' },
      { vi: 'Cũng không già lắm.' },
      { vi: 'Già là tại người chứ, đổ tại áo làm gì.' },
    ],
  },
  {
    c: 'Nhạc gì đang bật đấy shop, hay thế?',
    ch: [
      { vi: 'Loa của quán bia bên cạnh đấy em. Mua áo tặng kèm nhạc luôn.' },
      { vi: 'Anh cũng không biết bài gì.' },
      { vi: 'Vào mua áo hay vào nghe nhạc?' },
    ],
  },
  {
    c: 'Shop có bán quần không?',
    ch: [
      { vi: 'Hôm nay có áo thôi, nhưng mặc áo đẹp thì không ai nhìn quần đâu.' },
      { vi: 'Shop chỉ có áo em ạ.' },
      { vi: 'Đọc tên shop đi rồi hỏi.' },
    ],
  },
];

function initLive(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.views = P.vStart; st.liveT = 0; st.asking = false;
  st.cT = 3; st.orderDone = false; st.commentIdx = 0; st.hintT = 0;
  st.optsNow = null; st.poolNow = null;
  const bs = K.kerb(spot);   // góc live + beacon: vỉa hè, không giữa lòng đường
  const p0 = K.kerb(K.dryPoint(bs.x + 4, bs.z + 3));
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
  K.setBeacon([{ x: bs.x, z: bs.z, color: K.KIT.uiGold, h: 18 }]);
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
    K.toast('Trả lời cũng được, chưa ai bỏ đi.', 'Safe reply — viewers steady.', '#ffd166');
  } else {
    st.views -= P.vBad;
    K.toast('Trả lời cụt lủn, người xem bỏ đi rồi!', 'Flat reply — viewers leaving!', '#ff4d6d');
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
      K.toast('Đang ngồi trên xe thì không live được. Xuống xe đã.', 'No livestreaming from the bike — park it first.', '#ffd166');
    }
    return;
  }
  st.liveT += h;
  if (st.liveT >= P.dur) { st.liveT = P.dur; K.succeed(); return; }
  // đơn đầu tiên lúc 11 giờ đêm — "Ship không anh?" (KICH_BAN #26)
  if (!st.orderDone && st.liveT >= P.firstOrder) {
    st.orderDone = true;
    K.talk([
      { sp: '', vi: '11 giờ đêm. Khung chat im từ lâu, bỗng hiện lên một tin nhắn.' },
      { sp: '@khach_dem', vi: 'Ship không anh?' },
      { sp: 'Minh', vi: 'Có! Shop có đúng một shipper, là anh đây.' },
      { sp: 'Lan', vi: 'Anh ơi, đơn THẬT kìa! Không phải mẹ em đặt đâu!' },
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
    // one line only: the question stays on screen right above the three replies
    K.talk([{ sp: 'Bình luận', vi: pool.c }], { choices: st.optsNow, onPick: (c) => livePicked(st, def, K, c) });
  }
}
function hudLive(st, def, en) {
  const P = def.params;
  const left = Math.max(0, Math.ceil(P.dur - st.liveT));
  return {
    prog: en
      ? 'Live: ' + left + 's left — viewers: ' + st.views + ' (reply 1/2/3, viewers 0 = flop)'
      : 'Live: còn ' + left + 's — người xem: ' + st.views + ' (phím 1/2/3 chọn trả lời; hết người xem là thua)',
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
  ['Khách: "Anh để ở cổng giúp em." Ngõ này có 40 cái cổng.', 'Customer: "Leave it at the gate." — Which gate? This block has 40 of them.'],
  ['Khách: "5 phút nữa em xuống." 30 phút sau vẫn là "5 phút nữa em xuống".', 'Customer: "5 more minutes." — 30 minutes later, still "5 more minutes".'],
  ['Địa chỉ: "Nhà có cây bàng, cửa xanh, hỏi bà bán xôi." Phố này có 7 cây bàng và 3 bà bán xôi.', 'Address: "Starfruit tree, green door, ask the sticky-rice lady." — This street has 7 starfruit trees.'],
  ['Khách: "Cảm ơn anh shipper nhiều nhé!" Rồi đóng cửa. Minh vẫn đứng đợi tiền bo.', 'Customer: "Thanks so much!" — That polite, right? Tip incoming?'],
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
    K.toast('Khách nhắn: "Em đổi chỗ rồi anh ơi!" Lá cờ đỏ chuyển sang chỗ khác.', 'Customer changed the address — the red flag moved.', '#ffd166');
    return;
  }
  // phải dừng xe ở điểm giao, chạy ngang qua không tính
  if (d <= 9 && K.speed() < 2) {
    if (K.onScooter()) { shipDeliver(st, def, K, pt); return; }
    if (st.hintT <= 0) {
      st.hintT = 4;
      K.toast('Lên xe rồi mới giao được đơn này.', 'Get on the bike to deliver — on foot you\'ll be waiting all day.', '#ffd166');
    }
  }
}
function hudShip(st, def, en) {
  const P = def.params;
  const t = Math.max(0, Math.ceil(st.timer));
  const i = st.pts ? st.pts.findIndex((q) => !q.done) : -1;
  return {
    prog: en
      ? 'Orders: ' + st.delivered + '/' + P.total + ' — ' + t + 's left' + (i >= 0 ? ' — next stop: red flag' : '')
      : 'Đơn: ' + st.delivered + '/' + P.total + ' — còn ' + t + 's' + (i >= 0 ? ' — điểm giao tiếp theo: lá cờ đỏ' : ''),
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
    { sp: 'Bà bán xôi', vi: '"Áo shop Lan hả? Vừa có cô mặc cái áo y như thế đi qua, mua xôi còn trả giá của bà năm nghìn."' },
    { sp: 'Bà bán xôi', vi: '"Nó đi về phía hồ ấy. Cháu ra đấy mà hỏi tiếp."' },
  ],
  [
    { sp: 'Cô hàng cơm', vi: '"Cô này hả? Nãy đứng đây nghe điện thoại, nói to lắm: ‘Bên kia rẻ hơn mà!’ Rồi đi thẳng."' },
    { sp: 'Cô hàng cơm', vi: '"Tôi chỉ nghe được có thế thôi. À, nó khen cơm nhà tôi ngon, mà nó có ăn đâu."' },
  ],
  [
    { sp: 'Ông bán hoa', vi: '"Cô bom hàng à? Đang đi vòng vòng quanh quán cà phê kia kìa, chắc đợi ai."' },
    { sp: 'Ông bán hoa', vi: '"Đuổi theo sát vào nhé, cô ấy đi nhanh lắm!"' },
  ],
];
const CLUE_TOASTS = [
  ['Đầu mối 1/3: khách đi về phía hồ, mặc cái áo giống hệt áo của shop.', 'Clue 1/3: she headed toward the lake — left a shop bag behind.', '#8aff6a'],
  ['Đầu mối 2/3: khách nói qua điện thoại: "Bên kia rẻ hơn mà!"', 'Clue 2/3: where she took the call — "I\'m not buying anymore".', '#8aff6a'],
  ['Đầu mối 3/3: khách đang đi vòng quanh quán cà phê. Tìm cô mặc áo màu be, đi xe máy!', 'Clue 3/3: the café. She\'s looping around on a scooter — look for the beige shirt!', '#8aff6a'],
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
    K.setBeacon([{ x: st.cust.x, z: st.cust.z, color: K.KIT.uiRed, h: 16, bare: true, label: 'Khách bom hàng' }]);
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
    after: () => K.toast('Hỏi ' + st.nbrs[i].who + ' xong — đầu mối ' + (i + 1) + '/3 hiện ra (lá cờ xanh).', 'Asked the ' + st.nbrs[i].who + ' — clue ' + (i + 1) + '/3 marked.', '#8aff6a'),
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
  spawnCustomer(st, K);
  K.toast('Thấy khách rồi, đang ở gần quán cà phê. Đuổi theo!', 'The customer is out — looping the café. Chase her!', '#ff4d6d');
  updateBeacon(st, K);
}
// the customer herself: a rider in Lan's beige shirt who keeps to the streets round the café
function spawnCustomer(st, K) {
  const g = (K.biker && K.biker({ color: 0xc2185b, shirt: 0xe3cfa4, tpl: 1 })) || person(K, 0xe3cfa4, 1);
  const tag = K.tag && K.tag('Khách');
  if (tag) { tag.position.set(0, 2.5, 0); g.add(tag); }
  K.ctx.scene.add(g); st.mine.push(g); st.cust.g = g; st.cust.h = 0;
  const R = K.ctx.city && K.ctx.city.roads;
  if (R && R.nodes && R.edges && R.nodes.length) {
    const c = st.clues[2], near = (n) => Math.hypot(n.x - c.x, n.z - c.z) < 90;
    const adj = new Map(), add = (a, b) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); };
    for (const e of R.edges) { const a = R.nodes[e.a], b = R.nodes[e.b]; if (a && b && near(a) && near(b)) { add(e.a, e.b); add(e.b, e.a); } }
    let best = -1, bd = Infinity;
    for (const i of adj.keys()) { const d = Math.hypot(R.nodes[i].x - st.cust.x, R.nodes[i].z - st.cust.z); if (d < bd) { bd = d; best = i; } }
    if (best >= 0) { st.cust.net = { nodes: R.nodes, adj, at: best, from: -1 }; st.cust.x = R.nodes[best].x; st.cust.z = R.nodes[best].z; }
  }
  poseCustomer(st, K, 0);
}
function poseCustomer(st, K, h) {
  const c = st.cust;
  if (!c || !c.g) return;
  c.g.position.set(c.x, groundAt(K, c.x, c.z), c.z);
  if (c.want !== undefined) c.h += Math.atan2(Math.sin(c.want - c.h), Math.cos(c.want - c.h)) * Math.min(1, h * 6);
  c.g.rotation.y = c.h;
}
function moveCustomer(st, P, h) {
  const n = st.cust.net;
  if (n) {   // node to node, no U-turn unless it is a dead end
    const c = st.cust;
    if (n.to === undefined || Math.hypot(c.tx - c.x, c.tz - c.z) < 0.6) {
      if (n.to !== undefined) { n.from = n.at; n.at = n.to; }
      const out = n.adj.get(n.at), go = out.filter((i) => i !== n.from);
      n.to = (go.length ? go : out)[Math.floor(Math.random() * (go.length || out.length))];
      const a = n.nodes[n.at], b = n.nodes[n.to], L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      c.tx = b.x - (b.z - a.z) / L * 1.4; c.tz = b.z + (b.x - a.x) / L * 1.4;   // keep right
    }
    const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, P.rideSpeed * h);
    c.x += dx / d * s; c.z += dz / d * s; c.want = Math.atan2(dx, dz);
    return;
  }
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
    { sp: '', vi: 'Đuổi kịp rồi. Cô khách đang mặc cái áo y hệt áo Lan bán, nhưng mua của shop khác.' },
    { sp: 'Khách bom hàng', vi: '"Tại... bên đó rẻ hơn 5 nghìn. Em xin lỗi anh."' },
    { sp: 'Minh', vi: 'Anh chạy khắp phố tìm em, tiền xăng hết 20 nghìn rồi đấy. Thôi em nhận ba cái áo đi cho anh nhờ.' },
    { sp: 'Khách bom hàng', vi: '"Vâng em nhận. Lần sau em không bom nữa đâu... chắc thế."' },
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
    poseCustomer(st, K, h);
    const d = K.dist(st.cust.x, st.cust.z);
    if (d <= P.catchR) {
      if (K.onScooter()) { catchCustomer(st, def, K); return; }
      if (st.hintT <= 0) {
        st.hintT = 4;
        K.toast('Khách đi nhanh lắm, phải lên xe mới đuổi kịp.', 'You need the bike to catch her — on foot she\'s too quick for you.', '#ffd166');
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
        : 'ĐUỔI KHÁCH: đi xe áp sát khách dưới ' + P.catchR + 'm — còn ' + Math.max(0, Math.ceil(P.chaseT - st.chaseT)) + 's để đuổi kịp | cả nhiệm vụ còn ' + t + 's')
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
// 29. FAKER VIỆT NAM — tìm em trai Lan trốn học ở quán net Hàng Bồ trước
// khi mẹ Lan tới. Trong quán có 5 bàn, màn hình của nhóc sáng nhất (nhóm
// phát sáng trên đầu). Tới gần từng bàn để xác nhận: sai bàn thì mẹ Lan
// "cắt đường" 20 giây; đồng hồ 90 giây về 0 là mẹ tới trước.
// ==================================================================
// Game thủ bàn bên không chỉ điểm — đế vương hay đổi chỗ, chỉ có màn hình
// sáng nhất là không biết nói dối.
const WRONG_TALKS = [
  [
    { sp: 'Game thủ bàn bên', vi: '"Đế vương á? Nó thua xong là nó đổi chỗ, bảo tại cái ghế."' },
    { sp: 'Game thủ bàn bên', vi: '"Cứ tìm cái màn hình sáng nhất quán ấy. Nó bảo để sáng mới nhìn rõ mình chết chỗ nào."' },
  ],
  [
    { sp: 'Game thủ bàn bên', vi: '"Không phải em. Anh ơi tránh ra, em đang đánh trùm!"' },
    { sp: 'Game thủ bàn bên', vi: '"Anh đứng chắn hết màn hình rồi! Chết, em chết rồi! Tại anh đấy!"' },
  ],
  [
    { sp: 'Game thủ bàn bên', vi: '"Em trai chị Lan á? Vừa nãy nó gào to nhất quán, giờ im rồi. Chắc lại chết."' },
    { sp: 'Minh', vi: '"Chết ở đâu?" — "Trong game, anh ơi!"' },
  ],
  [
    { sp: 'Game thủ bàn bên', vi: '"Anh là bố em à? Không thì đừng nói với bố là em ở đây nhé."' },
    { sp: 'Minh', vi: '"Anh không thấy gì hết. Mà em học lớp mấy đấy?"' },
  ],
];
const BRO_TALKS = [
  { sp: '', vi: 'Bàn sáng nhất quán: một thằng nhóc ngả người trên ghế nhựa như ngồi ngai vàng. Màn hình ghi: hạ 0 mạng, chết 12 lần.' },
  { sp: 'Faker Việt Nam (em trai Lan)', vi: '"Đế vương không đứng dậy chào ai cả. Mấy con gà biết gì."' },
  { sp: 'Minh', vi: 'Đế vương ơi, mẹ em sắp tới rồi kìa. Về thôi!' },
  { sp: 'Faker Việt Nam (em trai Lan)', vi: '"Mẹ... mẹ em á? Thôi được, nhưng anh gánh em thắng một trận đã. Chưa thắng trận nào mà về thì nhục lắm."' },
];

function initFaker(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.momT = P.momT; st.wrong = 0; st.hinted = false; st.foundBro = false;
  st.checked = []; st.desks = [];
  for (let i = 0; i < P.desks; i++) st.checked.push(false);
  // Cảnh ở quán net Hàng Bồ, còn init nhận spot CỦA NGƯỜI GIAO (Hàng Đào)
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
    K.toast('Mẹ Lan sắp tới — tìm cái bàn có màn hình sáng nhất. Nhầm bàn thì mẹ Lan tới sớm hơn ' + P.wrongPenalty + ' giây.',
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
        after: () => K.toast('Nhầm bàn rồi! Mẹ Lan còn ' + Math.ceil(st.momT) + ' giây nữa là tới.',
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
  { sp: '', vi: 'Hiệp cuối, Minh bấm đúng lúc. Màn hình hiện CHIẾN THẮNG! Cả quán net đứng dậy vỗ tay như xem chung kết.' },
  { sp: 'Faker Việt Nam (em trai Lan)', vi: '"Thấy chưa! Em nằm yên một chỗ cho anh dễ đánh đấy. Chiến thuật cả."' },
  { sp: 'Mẹ Lan', vi: 'VỀ NHÀ. CẢ HAI.' },
  { sp: 'Minh', vi: 'Cháu... cháu có phải con cô đâu ạ?' },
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
    st.mom = person(K, 0x7a3a5a, 1, 'Cô bán hàng');
    st.mom.position.set(mx, groundAt(K, mx, mz), mz);
    K.ctx.scene.add(st.mom);
    st.mine.push(st.mom);
    K.toast('(Có ai đó đứng ở cửa từ giữa trận. Chưa ai dám quay lại nhìn.)',
      '(Someone has been standing at the door since the second half... nobody dares look back.)', '#ffd166');
  }
}
function initTeam(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.round = 1; st.kills = 0; st.finished = false;
  st.phase = 'lead'; st.roundT = 0; st.lead = nextLead(P); st.hintT = 0; st.mom = null;
  const bs = K.kerb(spot);   // quán net + beacon: vỉa hè, không giữa lòng đường
  const p0 = K.kerb(K.dryPoint(bs.x, bs.z));
  st.base = { x: p0.x, z: p0.z };
  const gy = groundAt(K, p0.x, p0.z);
  // bàn chiến của đế vương + Minh: màn của nhóc sáng nhất (như mọi đế vương)
  st.mine.push(blk(K, 0x5a3d2b, 3.4, 0.8, 1.3, p0.x, 0.4, p0.z));
  st.mine.push(blk(K, 0xd8f4ff, 1.0, 0.66, 0.12, p0.x - 0.9, 1.15, p0.z - 0.4));
  st.mine.push(blk(K, 0x223048, 1.0, 0.66, 0.12, p0.x + 0.9, 1.15, p0.z - 0.4));
  st.mine.push(sphM(K, 0x9fd8ff, 1.4, p0.x - 0.9, 1.75, p0.z - 0.4));
  st.op = person(K, K.KIT.shirt[4], 1, 'Đế vương'); // đế vương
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
  K.setBeacon([{ x: bs.x, z: bs.z, color: K.KIT.uiGold, h: 18 }]);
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
      K.toast('Xuống xe đã rồi hẵng chơi. Ai lại phi xe vào quán net!', 'No gaming on the bike — park it, the Emperor is watching.', '#ffd166');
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
    K.toast('Chậm mất rồi, hụt một mạng. Cả đội quay sang nhìn.', 'Missed the window — a kill slips away. The team says nothing.', '#ff4d6d');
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
    K.toast('Hạ thêm một thằng! ' + st.kills + '/' + P.rounds + ' mạng, chuẩn!', 'Kill! ' + st.kills + '/' + P.rounds + ' — on the beat.', '#8aff6a');
    advanceRound(st, def, K);
    return true;
  }
  // bấm sớm khi chưa mở — lao vào chết trước
  K.toast('Bấm sớm quá! Một mình lao vào năm thằng, chết luôn.', 'Too eager — pressed before the window, died on the engage. A kill lost.', '#ff4d6d');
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
  quote: 'Shop em mới thành công mỗi cái biển hiệu thôi anh ạ.',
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
        { sp: 'Lan', vi: 'Anh Minh ơi... shop em khai trương ba hôm rồi mà mới có mẹ em vào. Tối nay em live bán áo, anh giúp em trả lời bình luận nhé?' },
        { sp: 'Minh', vi: 'Live á? Anh chỉ biết mỗi câu "anh ơi đi xe không" thôi.' },
        { sp: 'Lan', vi: 'Cũng thế mà anh! Cứ trả lời dễ thương vào, đừng để người ta bỏ đi là được.' },
      ],
      objective: {
        vi: 'Đứng trước shop của Lan ở Hàng Đào, giữ người xem tới hết buổi live. Khách bình luận thì bấm 1/2/3 chọn câu trả lời. Không còn ai xem là thua.',
        en: 'Stand at Lan\'s shirt shop on Hang Dao and survive the whole live to win. Comments pop up — press 1/2/3 to pick convincing replies; at zero viewers the live flops.',
      },
      params: { dur: 150, cMin: 8.4, cMax: 11.5, vStart: 10, vGood: 5, vMid: 0, vBad: 8, firstOrder: 45, orderBoost: 10 },
      success: [
        { sp: '', vi: 'Hết buổi live. Người xem là thật, đơn cũng là thật. Lan đếm đi đếm lại ba lần.' },
        { sp: 'Lan', vi: 'Anh Minh ơi... có người mua thật rồi! Mai mình live tiếp nhé? À, em nói "mình" là em với anh đấy.' },
      ],
      fail: [
        { sp: '', vi: 'Khung chat im re. Khách bỏ đi hết, chỉ còn mẹ Lan xem bằng 3 cái điện thoại.' },
        { sp: 'Minh', vi: 'Thôi mai mình làm lại. Ít ra mẹ em xem từ đầu tới cuối.' },
      ],
      joke: '4 người xem, 1 người mua. Tỉ lệ này đại gia cũng phải nể.',
      captions: [
        CAP('Live 3 tiếng, 4 người xem, 3 người là mẹ Lan đăng nhập 3 máy.', '@lan_shop', 'mẹ em mua 2 áo rồi đấy 😂'),
        CAP('Chốt đơn cho em với cả nhà ơi 🔥 (cả nhà có mỗi mẹ)', '@khach_dem', 'ship không anh'),
        CAP('Bán hàng online dễ lắm. Khó là có người mua.', '@lan_shop', 'mai live tiếp'),
      ],
    },
    {
      id: 'ch6m27', num: 27, title: 'Tự ship đơn', type: 'ch6_ship', reward: 55000, needBike: true,
      giver: {
        name: 'Lan (shop áo Hàng Đào)', short: 'Lan',
        where: { vi: 'Shop áo của Lan — phố Hàng Đào', en: "Lan's shirt shop — Hang Dao street" },
        spot: 'hangdao',
        objVi: 'Tìm Lan — shop áo Hàng Đào (Q để nói chuyện)',
        objEn: 'Find Lan — Hang Dao shirt shop (Q to talk)',
      },
      intro: [
        { sp: 'Lan', vi: 'Anh Minh ơi, có tận mười đơn! Em mừng quá quên mất là phải đi giao.' },
        { sp: 'Minh', vi: 'Thì để anh ship. Có gì khó?' },
        { sp: 'Lan', vi: 'Khó ở chỗ khách hay đổi địa chỉ lắm. Có chị đặt ở nhà, nhận ở cơ quan, mà người thì đang ở quán lẩu.' },
      ],
      objective: {
        vi: 'Ship 10 đơn của Lan tới 4 điểm giao quanh Phố Cổ trong 8 phút. Ngồi trên xe, dừng lại ở lá cờ đỏ là giao được. Nhưng có khách đợi mình chạy tới gần rồi mới báo đổi địa chỉ.',
        en: 'Deliver Lan\'s 10 orders to 4 drop points around the Old Quarter within 8 minutes. Ride up to a red flag to deliver — get too close and the customer reroutes.',
      },
      params: {
        total: 10, counts: [3, 3, 2, 2], timer: 480, dropR: 12, rerouteR: 30, rerouteShift: 1.2,
        // angles keep each drop >= 60m from the giver (hangdao, polar ~0.785 rad)
        ringAngles: [1.6, 2.6, 3.9, 5.3], ringRadii: [130, 120, 135, 115],
      },
      success: [
        { sp: '', vi: 'Giao xong cả 10 đơn! Vị khách cuối rồi cũng chịu xuống, sau 30 phút "5 phút nữa em xuống".' },
        { sp: 'Lan', vi: 'Trời ơi, giao hết thật à! Anh là shipper giỏi nhất của shop em! Shop em có mỗi anh thôi, nhưng vẫn là giỏi nhất!' },
        { sp: 'Minh', vi: 'Nhất trong một người vẫn là nhất. Mai có đơn lại gọi anh nhé.' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ. Đơn vẫn còn một chồng, và có khách vẫn đang "5 phút nữa em xuống".' },
        { sp: 'Lan', vi: 'Thôi không sao đâu anh. Em nhắn khách là shipper đang tắc đường, câu này ai cũng tin.' },
      ],
      joke: 'Shipper không sợ mưa, không sợ nắng. Chỉ sợ "5 phút nữa em xuống".',
      captions: [
        CAP('Shipper không sợ mưa, không sợ nắng. Chỉ sợ "5 phút nữa em xuống".', '@khach_hangdao', 'anh chờ 30 phút không cáu, chắc tại không có tiền đi đâu 😆'),
        CAP('Phố này có 7 cây bàng. Tôi biết cả 7.', '@ba_banxoi', 'xôi không cháu'),
        CAP('Giao 10 đơn, nhận 10 lời cảm ơn, 0 tiền bo.', '@lan_shop', 'em tặng anh 1 cái like 👍'),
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
        { sp: 'Lan', vi: 'Anh Minh ơi... shop mình bị bom hàng rồi. Khách đặt 3 cái áo, bảo nhận hàng mới trả tiền, rồi tắt máy luôn. Em buồn quá, nãy live toàn nói nhầm giá.' },
        { sp: 'Minh', vi: 'Để anh đi tìm. Phố này có gì giấu được bà bán xôi đâu, cứ hỏi là ra.' },
        { sp: 'Lan', vi: 'Anh nhớ tìm xong trước 10 giờ nhé, em đóng cửa lúc đó. Mà đừng mắng người ta đấy, biết đâu mai họ lại mua.' },
      ],
      objective: {
        vi: 'Vụ bom hàng: hỏi 3 người hàng xóm, mỗi người biết một ít. Hỏi xong ai thì tới lá cờ xanh xem dấu vết. Đủ 3 rồi thì đi xe đuổi theo khách (áo màu be, đi xe máy) trước khi hết giờ.',
        en: 'The order-bomber case: ask the 3 neighbours, each points to a lead — reach the green flag for the next clue. After all 3, chase the customer (beige shirt, on a scooter) before time runs out.',
      },
      params: {
        timer: 300, chaseT: 120, askR: 6, clueR: 10, catchR: 7, custSpeed: 2.4, rideSpeed: 3.8, loopR: 35, beacT: 1,
        nbrAngles: [0.4, 2.5, 4.4], nbrR: 10, clueDxs: [[-50, 30], [-20, -60], [35, -20]],
      },
      success: [
        { sp: 'Lan', vi: 'Anh Minh ơi... ba cái áo bán được rồi! Em tặng khách thêm đôi tất nữa. Hết 10 nghìn, nhưng mà vui!' },
        { sp: 'Minh', vi: 'Đuổi khắp phố vì 5 nghìn, xong lại mất thêm 10 nghìn tiền tất. Shop này lớn nhanh thôi em ạ.' },
      ],
      fail: [
        { sp: '', vi: 'Khách đi mất rồi, gọi thì tắt máy.' },
        { sp: 'Minh', vi: 'Thôi, mai live lại hỏi: "Còn ba cái áo size M màu be, ai mua không ạ?"' },
      ],
      joke: 'Đuổi kịp khách bom hàng, nhưng không đuổi kịp cái giá rẻ hơn 5 nghìn.',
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
        { sp: 'Lan', vi: 'Anh Minh ơi... em trai em lại trốn học rồi. Nó đang ở quán net Hàng Bồ, tự xưng là đế vương ở đấy.' },
        { sp: 'Minh', vi: 'À, cái thằng bấm còi suốt cầu Long Biên hôm nọ! Đế vương thì phải có lính chứ, sao lại trốn mẹ?' },
        { sp: 'Lan', vi: 'Anh nhanh lên giúp em, mẹ em đang cầm chổi đi ra đấy rồi!' },
      ],
      objective: {
        vi: 'Tìm em trai Lan ở quán net Hàng Bồ: có 5 bàn, tới gần từng bàn để xem. Nhầm bàn thì mẹ Lan tới sớm hơn 20 giây. Bạn có 90 giây.',
        en: 'Find Lan\'s brother at the Hang Bo internet café: five desks, walk up to each to check. A wrong desk brings Mom in 20 seconds sooner — find him within 90s.',
      },
      params: { momT: 90, wrongPenalty: 20, deskR: 4.5, desks: 5, deskGap: 10, hintAt: 40 },
      success: [
        { sp: '', vi: 'Tìm thấy đế vương rồi: ngai vàng là ghế nhựa, hạ 0 mạng, chết 12 lần, tự tin 100%.' },
        { sp: 'Minh', vi: 'Chết 12 lần mà ngồi như có 6 cúp vô địch. Thôi được, thắng một trận thì có gì khó.' },
      ],
      fail: [
        { sp: '', vi: 'Cửa quán net bật ra: mẹ Lan đứng đó, tay cầm chổi. Đế vương lặng lẽ đi theo mẹ về.' },
        { sp: 'Minh', vi: 'Chậm mất một bước rồi. Đế vương ơi, bảo trọng.' },
      ],
      joke: 'Đế vương không sợ ai cả. Trừ mẹ.',
      captions: [
        CAP('Hôm nay gặp Faker Việt Nam. Faker thật có 6 cúp, em ấy có 6 lần bị chủ quán nhắc trả tiền.', '@fakerVN', 'đế vương không chấp gà 👑'),
        CAP('Quán net Hàng Bồ có một đế vương. Ngai vàng của em ấy là cái ghế nhựa.', '@fakerVN', 'ghế gaming nhé'),
        CAP('0/12 nhưng tự tin 100%. Thanh xuân là thế.', '@chu_quannet', 'đế vương trả tiền giờ chơi đi đã'),
      ],
    },
    {
      id: 'ch6m30', num: 30, title: 'Gánh team', type: 'ch6_team', reward: 70000,
      // code46 VIEC#6: 10.000₫ tiền giờ quán net — ví phải có trước, trừ trước khi vào chơi
      need: 10000, fee: 10000,
      needLine: { sp: 'Chủ quán net', vi: 'Quán net không cho ghi nợ. Kiếm chục nghìn rồi quay lại.' },
      giver: {
        name: 'Faker Việt Nam (em trai Lan)', short: 'Đế vương',
        where: { vi: 'Quán net Hàng Bồ', en: 'Net café, Hang Bo street' },
        spot: 'hangbai',
        objVi: 'Tìm đế vương — quán net Hàng Bồ (Q để nói chuyện)',
        objEn: 'Find the Emperor — Hang Bo net café (Q to talk)',
      },
      intro: [
        { sp: 'Minh', vi: 'Thắng một trận thì dễ — nhưng game gì đây?' },
        { sp: 'Faker Việt Nam (em trai Lan)', vi: '"Liên Minh Huyễn Hoặc! Thấy chữ GANK! thì bấm SPACE là hạ được một thằng. Anh cứ đánh, em lo phần... động viên."' },
        { sp: 'Faker Việt Nam (em trai Lan)', vi: '"Có 12 hiệp, hạ được 7 mạng là thắng. Thắng thì em về nhà, em hứa bằng danh dự đế vương."' },
      ],
      objective: {
        vi: 'Gánh team "Liên Minh Huyễn Hoặc": có 12 hiệp, thấy chữ "GANK!" thì bấm SPACE. Hạ được 7 mạng là thắng. Bấm sớm quá hay chậm quá đều hụt.',
        en: 'Carry the "Liên Minh Huyễn Hoặc" team: 12 rounds — press SPACE on every "GANK!" to score a kill, and you need 7 of 12. Tapping early or missing the beat costs a kill.',
      },
      params: { rounds: 12, need: 7, win: 0.32, leadMin: 0.9, leadVar: 0.6, momRound: 6 },
      success: [
        { sp: '', vi: 'Trên đường về: đế vương đi trước, Minh đi giữa, mẹ Lan cầm chổi đi sau cùng.' },
        { sp: 'Faker Việt Nam (em trai Lan)', vi: '"Trận đầu tiên em thắng trong năm nay đấy anh ạ... Đáng để bị ăn chổi."' },
      ],
      fail: [
        { sp: '', vi: 'Hết 12 hiệp mà chưa đủ 7 mạng. Đế vương gục xuống bàn phím: "Anh còn gà hơn cả em."' },
        { sp: 'Minh', vi: 'Câu này đau hơn cả thua. Làm lại!' },
      ],
      joke: 'Minh đánh 12 hiệp mới hạ được 7 mạng. Mẹ Lan chỉ đứng ở cửa mà cả quán bỏ máy.',
      captions: [
        CAP('Cháu... cháu có phải con cô đâu ạ?', '@me_Lan', 'cả mày nữa à Minh 😤'),
        CAP('Hôm nay tôi gánh cả đội. Xong mẹ Lan xách tai tôi về.', '@fakerVN', 'gà'),
        CAP('Victory 🏆 (ảnh chụp màn hình, góc dưới có tay mẹ Lan)', '@lan_shop', 'anh về nhà em ăn mắng chung nhé'),
      ],
    },
  ],
};