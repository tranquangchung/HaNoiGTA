// story_ch6.js
// Chương 6 — "Lan lên sóng" — nhiệm vụ 26–30.
// Hợp đồng module: CHUNG.md (export đúng 3 tên: CHAPTER, SPOTS, TYPES).
// KHÔNG import gì cả — mọi thứ lấy từ K (toolkit do khung cấp): THREE, KIT, LAYOUT...
// Đạo cụ dùng geometry/material DÙNG CHUNG (cache SH) — prop của chương này
// track trong st.mine và gỡ sạch trong end() (KHÔNG qua K.addProp vì dropProp
// sẽ dispose geometry chung). NPC/xe đỗ tạo bằng K.makeNpc/K.makeParkedScooter
// (geometry mới mỗi lần) thì vẫn dùng K.addProp cho khung quản lý.
//
// Phím của chương: DIGIT1–3 (chọn câu trả lời bình luận — pattern ch2/ch3/ch5).
// SPACE không còn bị nuốt ở nhiệm vụ nào: minigame nhịp SPACE của nhiệm vụ 30
// cũ đã gỡ, thay bằng "Về trước mẹ" (ch6_trontme) chạy xe thuần.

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

// ------------------------------------------------------------------ quán net Hàng Bồ
// Mặt tiền mở hướng đông (về phía đường Hàng Bồ), dựng trên vỉa hè/mặt nhà
// phố — KHÔNG chạm lòng đường, đi bộ vào tận nơi được. st.net = cửa quán;
// mọi toạ độ tương đối cửa quán. opt: {gap, desks, gamers, bro}.
// Dãy 5 bàn chạy bắc–nam sát tường sau, mỗi bàn một "làn": tới thẳng theo
// trục bàn nào thì không thể chạm vòng kiểm tra của bàn bên (2×deskR < gap).
function buildNetCafe(K, st, net, opt) {
  const gap = opt.gap, n = opt.desks;
  const FX = net.x - 0.7;                 // mép mặt tiền mở (sát vỉa hè)
  const BX = net.x - 5.9;                 // tường sau, dựa mặt nhà phố
  const CX = net.x - 3.3;                 // trung tâm ngang quán
  const CZ = net.z - 1.35;                // tâm dãy bàn (cửa giữa bàn 2 và 3)
  const HL = 6.4;                         // nửa chiều dài quán (bắc–nam)
  const mine = st.mine;
  mine.push(blk(K, 0x6b6156, 5.2, 0.08, HL * 2, CX, 0.04, CZ));             // nền xi măng
  mine.push(blk(K, 0x8a7a63, 0.24, 3.1, HL * 2, BX + 0.12, 1.55, CZ));      // tường sau
  mine.push(blk(K, 0x8a7a63, 5.2, 3.1, 0.24, CX, 1.55, CZ - HL + 0.12));    // tường bắc
  mine.push(blk(K, 0x8a7a63, 5.2, 3.1, 0.24, CX, 1.55, CZ + HL - 0.12));    // tường nam
  mine.push(blk(K, 0x3d4a5c, 6.0, 0.22, HL * 2 + 0.6, CX - 0.2, 3.2, CZ));  // mái tôn
  mine.push(blk(K, 0x4a2f1d, 1.0, 1.1, 2.6, net.x - 1.25, 0.55, CZ - 4.3)); // quầy thu ngân (sát tường nam)
  // biển "NET HÀNG BỒ" trên cao, mặt hướng ra đường (đông)
  mine.push(blk(K, 0x1c2733, 0.1, 0.75, 5.0, FX + 0.05, 3.5, CZ));
  try {
    if (typeof document !== 'undefined' && K.THREE.CanvasTexture) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 72;
      const g2 = cv.getContext('2d');
      g2.fillStyle = '#1c2733'; g2.fillRect(0, 0, 512, 72);
      g2.fillStyle = '#7fd4ff'; g2.font = 'bold 52px sans-serif';
      g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.fillText('NET HÀNG BỒ', 256, 40);
      const tex = new K.THREE.CanvasTexture(cv);
      const pl = new K.THREE.Mesh(new K.THREE.PlaneGeometry(4.8, 0.68),
        new K.THREE.MeshBasicMaterial({ map: tex, side: K.THREE.DoubleSide }));
      pl.position.set(FX + 0.12, 3.5, CZ);
      pl.rotation.y = Math.PI / 2;        // mặt chữ quay về phía đông
      mine.push(pl);
    }
  } catch (e) { /* headless: biển trơn */ }
  const DX = net.x - 5.15;                // dãy bàn sat tường sau, màn hình hướng đông
  for (let i = 0; i < n; i++) {
    const z = CZ + (i - (n - 1) / 2) * gap;
    const isBro = opt.bro === i;
    mine.push(blk(K, 0x5a3d2b, 0.75, 0.78, 1.5, DX, 0.39, z));                        // bàn
    mine.push(blk(K, isBro ? 0xd8f4ff : 0x223048, 0.12, 0.66, 1.0, DX - 0.25, 1.12, z)); // màn hình
    if (isBro) mine.push(sphM(K, 0x9fd8ff, 0.5, DX - 0.25, 1.72, z));                  // glow nhỏ trên màn sáng nhất
    mine.push(cylM(K, 0x3a6ea5, 0.42, 0.5, DX + 1.05, 0.25, z));                       // ghế nhựa
    if (opt.gamers) {
      // khung không có pose 'sit' (cast tick ghi đè stand) — game thủ đứng
      // tại ghế, xoay mặt về màn hình; tickTimEm xoay li ti mỗi frame để cast
      // giữ rotation.y của mission (p.own) thay vì tự quay về phía player
      const g = person(K, K.KIT.shirt[(i + 2) % K.KIT.shirt.length], 1, isBro ? 'Em trai Lan' : null); // code165: bro = Em trai Lan, đúng diện mạo cast
      g.position.set(DX + 1.45, groundAt(K, DX + 1.45, z), z);
      g.rotation.y = -Math.PI / 2;
      mine.push(g);
      (st.gamers = st.gamers || []).push(g);
    }
    (st.desks = st.desks || []).push({ x: DX, z, bro: isBro });
  }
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
  // Quán net Hàng Bồ — phía tây bắc Phố Cổ, ngược hướng shop Hàng Đào. toạ độ
  // = CỬA QUÁN trên vỉa hè tây Hàng Bồ (mặt tiền mở, không chạm lòng đường);
  // noSnap để resolveSpot trả đúng cửa, không neo về tim đường.
  hangbai: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    if (oqc && typeof oqc.x === 'number') {
      return { x: oqc.x - 95.5, z: oqc.z - 105.2, name: 'quán net Hàng Bồ', noSnap: true };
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
  // đơn đầu tiên khi khung chat đã im — "Ship không anh?" (KICH_BAN #26)
  if (!st.orderDone && st.liveT >= P.firstOrder) {
    st.orderDone = true;
    K.talk([
      { sp: '', vi: 'Khuya rồi, khung chat im từ lâu, bỗng hiện lên một tin nhắn.' }, // code165: bỏ "11 giờ đêm" — nhận việc 18:00-21:30, đồng hồ không bao giờ tới 23h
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
// 27. TỰ SHIP ĐƠN — giao 5 đơn cho Lan, mỗi đơn MỘT kiểu khách tại 5 điểm
// giao quanh Phố Cổ: thường / dễ vỡ (vào điểm chậm) / có chó đuổi (giữ ga) /
// đổi địa chỉ giữa đường / khách kiểm hàng + mặc cả (thẻ lựa chọn). Hết
// giờ là fail; đi bộ không chết ai nhưng chậm quá thành thua.
// ==================================================================
const SHIP_LINES = [
  ['Khách: "Anh để ở cổng giúp em." Ngõ này có 40 cái cổng.', 'Customer: "Leave it at the gate." — Which gate? This block has 40 of them.'],
  ['Khách: "5 phút nữa em xuống." 30 phút sau vẫn là "5 phút nữa em xuống".', 'Customer: "5 more minutes." — 30 minutes later, still "5 more minutes".'],
  ['Địa chỉ: "Nhà có cây bàng, cửa xanh, hỏi bà bán xôi." Phố này có 7 cây bàng và 3 bà bán xôi.', 'Address: "Tropical almond tree, green door, ask the sticky-rice lady." — This street has 7 tropical almond trees and 3 xôi sellers.'], // code165: bản EN đủ ý như bản VI
  ['Khách: "Cảm ơn anh shipper nhiều nhé!" Rồi đóng cửa. Minh vẫn đứng đợi tiền bo.', 'Customer: "Thanks so much!" — That polite, right? Tip incoming?'],
];

// the customer waits on the pavement next to the drop point and waves you over
function shipStand(K, x, z) { const q = K.kerb ? K.kerb({ x, z }) : null; return q ? { x: q.x, z: q.z } : { x, z }; }
function shipPut(K, pt) {
  const q = shipStand(K, pt.x, pt.z);
  pt.sx = q.x; pt.sz = q.z; pt.run = 0;
  pt.person.position.set(q.x, groundAt(K, q.x, q.z), q.z);
  pt.person.rotation.y = Math.atan2(pt.x - q.x, pt.z - q.z);
}
// Lan's parcels, tied in a tower behind the seat: one less after every delivery
const PARCELS = [[0.62, 0.26, 0.5, 0xc8a165, 0], [0.54, 0.24, 0.44, 0xb98d52, 0.1], [0.56, 0.2, 0.4, 0xd9b67c, -0.08], [0.44, 0.24, 0.36, 0xc8a165, 0.16], [0.4, 0.18, 0.32, 0xe8d3a6, -0.14]];
function parcel(K, i) {
  const [w, h, d, c, ry] = PARCELS[i], g = new K.THREE.Group();
  g.add(blk(K, c, w, h, d, 0, 0, 0), blk(K, 0xe0567a, w + 0.008, h + 0.008, 0.06, 0, 0, 0), blk(K, 0xffffff, 0.16, h * 0.5, 0.012, w * 0.26, 0, -d / 2 - 0.004));
  g.rotation.y = ry;
  return g;
}
function shipLoad(K, st) {
  const g = new K.THREE.Group(); let y = 0;
  st.boxes = PARCELS.map((q, i) => { const b = parcel(K, i); b.position.set((i % 2 ? 1 : -1) * 0.02, y + q[1] / 2, 0); y += q[1] + 0.005; g.add(b); return b; });
  st.load = g; st.loadV = null;
}
function shipCarry(K, st) {
  if (!st.load) return;
  const ps = (K.ctx.player && K.ctx.player.state) || {}, v = ps.vehicle, on = K.onScooter() && v && v.group;
  if (on) {
    if (st.loadV !== v) { v.group.add(st.load); st.load.position.set(0, 0.86, -0.78); st.load.rotation.set(0, 0, 0); st.loadV = v; }
  }                                                         // on foot the parcels simply stay on the parked bike
}
function shipHand(K, st, pt) {
  const b = st.boxes && st.boxes.pop();
  if (!b) return;
  unprop(b); b.rotation.y = 0;
  if (pt.person) { b.position.set(0, 0.95, 0.3); pt.person.add(b); }
}
function initShip(st, def, spot, K) {
  const P = def.params;
  const city = K.ctx.city;
  const c = city && city.pois && city.pois.oqCenter && typeof city.pois.oqCenter.x === 'number'
    ? city.pois.oqCenter : spot;
  st.mine = []; st.timer = P.timer; st.delivered = 0; st.shipIdx = 0; st.hintT = 0; st.cx = c.x; st.cz = c.z; st.dog = null;
  st.waitT = 0; // thời gian kể từ lần giao gần nhất — quá dài là khách hủy đơn
  // mỗi điểm giao = đúng MỘT đơn, một kiểu khách (P.kinds) — không lặp lại trò
  st.pts = P.kinds.map((kind, i) => {
    const a = P.ringAngles[i % P.ringAngles.length];
    const r = P.ringRadii[i % P.ringRadii.length];
    const d = K.dryPoint(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r);
    const p = K.snapPoint(d.x, d.z);
    const g = person(K, K.KIT.shirt[(i + 2) % K.KIT.shirt.length], 1);
    K.ctx.scene.add(g);
    st.mine.push(g);
    const pt = { x: p.x, z: p.z, a, r, orders: 1, kind, done: false, rerouted: false, zoned: false, broke: false, hag: false, dogDone: false, person: g };
    shipPut(K, pt);
    if (K.ctx.storyCast && K.ctx.storyCast.waver) K.ctx.storyCast.waver(g);
    return pt;
  });
  shipLoad(K, st); shipCarry(K, st);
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
// con chó đuổi theo đơn "cho": sinh MỘT lần, mỗi tick chỉ di chuyển (không tạo object mới)
function spawnDog(K, st) {
  const g = new K.THREE.Group(), F = 0xb9803f, D = 0x5a3a20;
  const ball = (c, w, h, d, x, y, z) => { const m = sphM(K, c, 1, x, y, z); m.scale.set(w, h, d); g.add(m); return m; };
  ball(F, 0.32, 0.34, 0.8, 0, 0.5, 0); ball(F, 0.36, 0.4, 0.4, 0, 0.53, 0.22); ball(0xf0e0c4, 0.24, 0.26, 0.3, 0, 0.45, 0.3);
  ball(F, 0.28, 0.27, 0.3, 0, 0.82, 0.46); ball(D, 0.15, 0.13, 0.24, 0, 0.77, 0.62); ball(0x15100c, 0.06, 0.05, 0.05, 0, 0.8, 0.74);
  for (const x of [-1, 1]) { ball(0x15100c, 0.04, 0.05, 0.03, x * 0.075, 0.87, 0.59); const e = ball(D, 0.08, 0.2, 0.05, x * 0.1, 0.99, 0.42); e.rotation.z = -x * 0.25; }
  const tail = ball(F, 0.08, 0.36, 0.08, 0, 0.75, -0.42); tail.rotation.x = -0.5;
  g.userData = { legs: [[-0.1, 0.24], [0.1, 0.24], [-0.1, -0.26], [0.1, -0.26]].map(([x, z]) => {
    const l = new K.THREE.Group(); l.position.set(x, 0.42, z);
    l.add(cylM(K, F, 0.09, 0.4, 0, -0.2, 0), cylM(K, D, 0.1, 0.06, 0, -0.39, 0.02)); g.add(l); return l;
  }) };
  const s = (K.ctx.player && K.ctx.player.state) || {};
  const hd = typeof s.heading === 'number' ? s.heading : 0;
  g.position.set(K.px() - Math.sin(hd) * 8, 0, K.pz() - Math.cos(hd) * 8);
  g.position.y = groundAt(K, g.position.x, g.position.z);
  K.ctx.scene.add(g);
  st.mine.push(g);
  st.dog = g;
}
function loseDog(K, st) {
  if (!st.dog) return;
  K.ctx.scene.remove(st.dog);
  st.dog = null;
}
// khách kiểm hàng + mặc cả: thẻ lựa chọn, lựa chọn nào cũng giao được đơn
function shipHaggle(st, def, K, pt) {
  K.talk([
    { sp: 'Khách', vi: 'Khoan, để cô kiểm tra hàng đã... Ừ, hàng đẹp. Bớt cho cô một ít đi cháu?' },
  ], {
    choices: def.params.hagChoices,
    onPick: (c) => shipHagPick(st, def, K, pt, c),
    after: () => shipHagPick(st, def, K, pt, null), // headless: mặc định trả lời lịch sự
  });
}
function shipHagPick(st, def, K, pt, c) {
  if (c && c.tag === 'bot') {
    K.addMoney(-5000);
    K.toast('Cô khách mừng ra mặt. Còn Minh thì mất 5 nghìn tiền túi.', 'She actually knocked 5k off. Order done, wallet lighter.', '#ffd166');
  } else if (c && c.tag === 'hanh') {
    K.toast('Cô khách cười: "Được, nể tình túi hành muối đấy nhé!"', 'A bag of pickled onions won the haggle.', '#8aff6a');
  } else {
    K.toast('Cô khách gật gù: "Ừ, nghe cũng phải. Đưa hàng đây."', 'Inspected and approved — order delivered.', '#8aff6a');
  }
  shipDeliver(st, def, K, pt);
}
function shipDeliver(st, def, K, pt) {
  pt.done = true;
  shipHand(K, st, pt);
  loseDog(K, st); // đơn kế tiếp không còn con chó của đơn vừa rồi
  st.waitT = 0;   // khách kế tiếp lại kiên nhẫn từ đầu
  st.delivered += pt.orders;
  const ln = SHIP_LINES[st.shipIdx % SHIP_LINES.length];
  st.shipIdx++;
  K.toast('Đơn ' + st.delivered + '/' + def.params.total + ' xong. ' + ln[0], ln[1], '#8aff6a');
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
  // khách đợi không nổi: giao quá lâu không đơn nào => khách hủy, thua có lý do
  st.waitT += h;
  if (st.waitT >= P.waitT) {
    K.toast('Khách nhắn: "Đợi lâu quá, em hủy đơn đây!"', 'The customer gave up waiting and cancelled — too slow, the order is gone.', '#ff6a6a');
    K.fail(); return;
  }
  shipCarry(K, st);
  for (const q of st.pts) if (q.run > 0) {
    q.run -= h; const o = q.person.position;
    o.x += q.rx * 5 * h; o.z += q.rz * 5 * h; o.y = groundAt(K, o.x, o.z);
    if (q.run <= 0 || K.dist(q.x, q.z) < 45) shipPut(K, q);
  }
  st.hintT -= h;
  const i = st.pts.findIndex((q) => !q.done);
  if (i < 0) return;
  const pt = st.pts[i];
  const d = K.dist(pt.x, pt.z);
  // đơn "doia" — khách đổi địa chỉ, đúng MỘT lần khi lần đầu tới gần
  if (pt.kind === 'doia' && !pt.rerouted && d <= P.rerouteR) {
    pt.rerouted = true;
    const a2 = pt.a + P.rerouteShift;
    const d2 = K.dryPoint(st.cx + Math.cos(a2) * pt.r, st.cz + Math.sin(a2) * pt.r);
    const p2 = K.snapPoint(d2.x, d2.z);
    pt.x = p2.x; pt.z = p2.z; pt.a = a2;
    const od = Math.max(1, d); pt.run = 5; pt.rx = (pt.sx - K.px()) / od; pt.rz = (pt.sz - K.pz()) / od;   // off they jog, then wait at the new place
    K.setBeacon([{ x: pt.x, z: pt.z, color: K.KIT.uiRed, h: 16 }]);
    K.toast('Khách nhắn: "Em đổi chỗ rồi anh ơi!" Lá cờ đỏ chuyển sang chỗ khác.', 'Customer changed the address — the red flag moved.', '#ffd166');
    return;
  }
  // đơn "cho" — tới gần thì có chó đuổi: giữ ga trên dogSpd để bỏ nó lại,
  // ga chậm quá là nó cắn trúng túi hàng (trừ công dogPen giây, có lý do rõ)
  if (pt.kind === 'cho' && !pt.dogDone && K.onScooter()) {
    if (!st.dog && d <= P.dogR) {
      spawnDog(K, st); st.dogT = 0;
      K.toast('Chó nhà khách xổ ra đuổi! Phóng nhanh lên cho nó hết theo.', 'A dog gives chase — keep the throttle above ' + P.dogSpd + ' to lose it.', '#ffd166');
    }
    if (st.dog) {
      const s = (K.ctx.player && K.ctx.player.state) || {};
      const hd = typeof s.heading === 'number' ? s.heading : 0;
      const g = st.dog;
      // bám sau xe 6m — chỉ di chuyển, không tạo object mới mỗi frame
      const k2 = Math.min(1, h * 1.2);
      g.position.x += (K.px() - Math.sin(hd) * 6 - g.position.x) * k2;
      g.position.z += (K.pz() - Math.cos(hd) * 6 - g.position.z) * k2;
      const run = (st.dogRun = (st.dogRun || 0) + h * 15);
      g.position.y = groundAt(K, g.position.x, g.position.z) + Math.abs(Math.sin(run)) * 0.1;
      g.rotation.y = Math.atan2(K.px() - g.position.x, K.pz() - g.position.z);
      (g.userData.legs || []).forEach((l, q) => { l.rotation.x = Math.sin(run + (q < 2 ? 0 : 2.2) + (q % 2) * 0.5) * 0.9; });
      if (Math.abs(K.speed()) >= P.dogSpd) st.dogT -= h * 2; else st.dogT += h;
      if (st.dogT >= P.dogBiteT) {
        st.timer = Math.max(1, st.timer - P.dogPen);
        pt.dogDone = true; loseDog(K, st);
        K.toast('Chó cắn trúng túi hàng, mất ' + P.dogPen + ' giây gỡ ra! Lần sau phóng nhanh lên.', 'The dog bit the parcel — ' + P.dogPen + ' seconds docked. The order can still go through; keep the throttle up next time.', '#ff6a6a');
      } else if (st.dogT <= -2) {
        pt.dogDone = true; loseDog(K, st);
        K.toast('Chó hết đuổi rồi! Giao hàng thôi.', 'Dog lost — deliver in peace.', '#8aff6a');
      }
    }
  }
  // đơn "mong" — vào vùng giao với tốc độ trên fragSpd là kiện hàng móp:
  // khách không nhận cho tới khi dừng hẳn (giải thích rõ lý do)
  if (pt.kind === 'mong' && !pt.zoned && d <= P.fragR) {
    pt.zoned = true;
    if (Math.abs(K.speed()) > P.fragSpd) {
      pt.broke = true;
      K.toast('Đi xóc quá, khách sợ vỡ hàng! Dừng hẳn lại rồi đưa.', 'You rolled in too fast — the parcel is dented. The customer refuses until you come to a full stop.', '#ff6a6a');
    }
  }
  // đơn "kien" — khách gọi lại kiểm hàng + mặc cả ngay khi tới gần
  if (pt.kind === 'kien' && !pt.hag && K.onScooter() && d <= P.hagR) {
    pt.hag = true;
    shipHaggle(st, def, K, pt);
    return;
  }
  // phải dừng xe ở điểm giao, chạy ngang qua không tính
  if (d <= 9 && K.speed() < (pt.broke ? 0.5 : 2)) {
    if (K.onScooter()) { shipDeliver(st, def, K, pt); return; }
    if (st.hintT <= 0) {
      st.hintT = 4;
      K.toast('Lên xe rồi mới giao được đơn này.', 'Get on the bike to deliver — on foot you\'ll be waiting all day.', '#ffd166');
    }
  }
}
// gợi ý ngắn cho kiểu khách của điểm giao tiếp theo — đọc một lần là hiểu
const SHIP_KIND_HINT = {
  thuong: ['đơn thường', 'normal order'],
  mong: ['hàng dễ vỡ, tới nơi đi thật chậm', 'fragile — roll in gently'],
  cho: ['nhà có chó, phóng nhanh lên', 'a dog is chasing — keep the throttle'],
  doia: ['khách hay đổi địa chỉ, nhìn lá cờ đỏ', 'customer reroutes — watch the red flag'],
  kien: ['khách hay mặc cả', 'customer inspects and haggles — pick a reply'],
};
function hudShip(st, def, en) {
  const P = def.params;
  const t = Math.max(0, Math.ceil(st.timer));
  const i = st.pts ? st.pts.findIndex((q) => !q.done) : -1;
  const kh = i >= 0 && st.pts[i].kind ? SHIP_KIND_HINT[st.pts[i].kind] : null;
  return {
    prog: en
      ? 'Orders: ' + st.delivered + '/' + P.total + ' — ' + t + 's left' + (kh ? ' — ' + kh[1] : '')
      : 'Đơn: ' + st.delivered + '/' + P.total + ' — còn ' + t + 's' + (kh ? ' — ' + kh[0] : ''),
    bar: Math.max(0, Math.min(1, st.timer / P.timer)),
  };
}
function keyShip(e, st, def, K) {
  return false;
}
function endShip(st, def, K) {
  loseDog(K, st); // gỡ con chó (nếu còn) khỏi scene trước khi clearMine
  unprop(st.load); st.load = null; st.boxes = null; st.loadV = null;
  clearMine(st);
  if (st.pts) for (const pt of st.pts) pt.person = null;
  st.pts = [];
}

// ==================================================================
// 28. BOM HÀNG — khách COD tắt máy. VIEC: hỏi ĐÚNG MỘT bà bán xôi (bà biết
// cả phố), có đầu mối là đuổi luôn — khách hiện ra sớm. Cô khách nhanh và
// gian: tới giờ là quắt vào hẻm, thỉnh thoảng ném đồ chặn đường. Tới gần
// trong 7m khi đang cưỡi xe là bắt được. Hết 5 phút (hoặc đuổi quá 120s)
// là để khách mất.
// ==================================================================
const NBR_TALKS = [
  [
    { sp: 'Bà bán xôi', vi: '"Áo shop Lan hả? Vừa có cô mặc cái áo y như thế đi qua, mua xôi còn trả giá của bà năm nghìn."' },
    { sp: 'Bà bán xôi', vi: '"Nó vừa đi về phía hồ ấy. Con bé nhanh lắm, rẽ vào ngõ là mất hút. Đuổi nhanh lên cháu!"' },
  ],
];
const CLUE_TOASTS = [
  ['Khách đi về phía hồ, đi xe máy, mặc đúng cái áo của shop!', 'The lead: she headed toward the lake — beige shirt, on a scooter!', '#8aff6a'],
];
const THROW_LINES = [
  ['Đâm phải thùng hàng cô khách ném lại!', 'You clipped a crate she just threw — the bike jolts!', '#ff6a6a'],
];

function initBom(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.timer = P.timer; st.asked = [false]; st.found = [false];
  st.phase = 'hoi'; st.caught = false; st.chaseT = 0; st.hintT = 0; st.beacT = 0; st.cust = null; st.wps = [];
  st.nbrs = []; st.clues = []; st.thrown = []; st.throwT = P.throwT; st.hoiT = 0; st.nCrate = 0;
  // MỘT bà bán xôi quanh shop (bà biết cả phố — hỏi 1 lần có đầu mối luôn)
  P.nbrAngles.forEach((a, i) => {
    const d = K.dryPoint(spot.x + Math.cos(a) * P.nbrR, spot.z + Math.sin(a) * P.nbrR);
    const q = shipStand(K, d.x, d.z);          // on the pavement, behind her basket of sticky rice
    const g = person(K, 0xb5523b, 1, 'Bà bán quà');
    g.position.set(q.x, groundAt(K, q.x, q.z), q.z);
    g.add(cylM(K, 0xb98d52, 0.62, 0.34, 0, 0.17, 0.62), cylM(K, 0xf3e3a6, 0.54, 0.08, 0, 0.36, 0.62), cylM(K, 0x4f8a45, 0.22, 0.05, 0.12, 0.42, 0.66));
    const tag = K.tag && K.tag('Bà bán xôi');
    if (tag) { tag.position.set(0, 2.2, 0); g.add(tag); }
    if (K.ctx.storyCast && K.ctx.storyCast.waver) K.ctx.storyCast.waver(g);
    K.ctx.scene.add(g);
    st.mine.push(g);
    st.nbrs.push({ x: q.x, z: q.z, who: 'Bà bán xôi' });
  });
  // đầu mối (offset quanh shop — không hard-code tọa độ tuyệt đối)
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
  K.talk(NBR_TALKS[0], {
    after: () => K.toast('Tới lá cờ xanh là thấy cô khách. Đuổi thôi!', 'The sticky-rice lady pointed the way (green flag) — reach it and the chase starts at once.', '#8aff6a'),
  });
}
function startChase(st, def, K) {
  st.phase = 'duoi';
  st.chaseT = 0;
  const c = st.clues[0];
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
// -- shared road-network walker (m28 khách + m30 mẹ Lan dùng chung) -----------
// buildNet: adjacency Map of road nodes within rad m of (cx,cz); attachNet snaps
// a walker {x,z} to the nearest node; moveWalker walks node to node, keep-right,
// random turns, no U-turn unless dead end. Returns false when no network.
function buildNet(K, cx, cz, rad) {
  const R = K.ctx.city && K.ctx.city.roads;
  if (!R || !R.nodes || !R.edges || !R.nodes.length) return null;
  const near = (n) => Math.hypot(n.x - cx, n.z - cz) < rad;
  const adj = new Map(), add = (a, b) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); };
  for (const e of R.edges) { const a = R.nodes[e.a], b = R.nodes[e.b]; if (a && b && near(a) && near(b)) { add(e.a, e.b); add(e.b, e.a); } }
  return { nodes: R.nodes, adj };
}
function attachNet(w, net) {
  if (!net) return;
  let best = -1, bd = Infinity;
  for (const i of net.adj.keys()) { const d = Math.hypot(net.nodes[i].x - w.x, net.nodes[i].z - w.z); if (d < bd) { bd = d; best = i; } }
  if (best >= 0) { w.net = { nodes: net.nodes, adj: net.adj, at: best, from: -1 }; w.x = net.nodes[best].x; w.z = net.nodes[best].z; }
}
function poseWalker(w, K, h) {
  if (!w || !w.g) return;
  w.g.position.set(w.x, groundAt(K, w.x, w.z), w.z);
  if (w.want !== undefined) w.h += Math.atan2(Math.sin(w.want - w.h), Math.cos(w.want - w.h)) * Math.min(1, h * 6);
  w.g.rotation.y = w.h;
}
function moveWalker(w, speed, h) {
  const n = w.net;
  if (!n) return false;
  if (n.to === undefined || Math.hypot(w.tx - w.x, w.tz - w.z) < 0.6) {
    if (n.to !== undefined) { n.from = n.at; n.at = n.to; }
    const out = n.adj.get(n.at), go = out.filter((i) => i !== n.from);
    n.to = (go.length ? go : out)[Math.floor(Math.random() * (go.length || out.length))];
    const a = n.nodes[n.at], b = n.nodes[n.to], L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    w.tx = b.x - (b.z - a.z) / L * 1.4; w.tz = b.z + (b.x - a.x) / L * 1.4;   // keep right
  }
  const dx = w.tx - w.x, dz = w.tz - w.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, speed * h);
  w.x += dx / d * s; w.z += dz / d * s; w.want = Math.atan2(dx, dz);
  return true;
}
// the customer herself: a rider in Lan's beige shirt who keeps to the streets round the café
function spawnCustomer(st, K) {
  const g = (K.biker && K.biker({ color: 0xc2185b, shirt: 0xe3cfa4, tpl: 1 })) || person(K, 0xe3cfa4, 1);
  const tag = K.tag && K.tag('Khách');
  if (tag) { tag.position.set(0, 2.5, 0); g.add(tag); }
  K.ctx.scene.add(g); st.mine.push(g); st.cust.g = g; st.cust.h = 0;
  attachNet(st.cust, buildNet(K, st.clues[0].x, st.clues[0].z, 90));
  poseCustomer(st, K, 0);
}
function poseCustomer(st, K, h) { poseWalker(st.cust, K, h); }
function moveCustomer(st, P, h) {
  const w = st.cust;
  // đang lao vào hẻm: chạy THẲNG một đoạn, không theo đường — hết hẻm mới ra lại đường
  if (w.noNet) {
    const dx = w.tx - w.x, dz = w.tz - w.z, d = Math.hypot(dx, dz);
    const step = P.custSpeed * 1.35 * h;
    if (d <= step + 0.01) { w.noNet = false; w.tx = undefined; w.tz = undefined; }
    else { w.x += (dx / d) * step; w.z += (dz / d) * step; w.want = Math.atan2(dx, dz); }
    return;
  }
  if (moveWalker(w, P.rideSpeed, h)) return;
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
// cô khách ném một thùng hàng chặn đường, cách cô ấy P.throwD m về phía người chơi
function throwCrate(st, def, K) {
  const P = def.params;
  let dx = K.px() - st.cust.x, dz = K.pz() - st.cust.z;
  const d = Math.hypot(dx, dz);
  if (d < 10) return;                    // người chơi còn xa — ném uổng, bỏ qua
  dx /= d; dz /= d;
  const x = st.cust.x + dx * P.throwD, z = st.cust.z + dz * P.throwD;
  const g = new K.THREE.Group();
  g.add(blk(K, 0xc8a165, 0.5, 0.35, 0.4, 0, 0.18, 0));
  g.add(blk(K, 0xa8854f, 0.54, 0.07, 0.44, 0, 0.38, 0));
  K.addProp(g, x, z);
  st.thrown.push({ g, x, z });
  while (st.thrown.length > 6) {         // dọn thùng cũ để cảnh không rối
    const old = st.thrown.shift();
    K.dropProp(old.g);
  }
  if (st.thrown.length === 1) K.toast('Cô khách ném thùng hàng ra chặn đường! Tránh đi!', 'The customer threw a crate to block the road behind you!', '#ffd166');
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
    // một lần giữa cuộc đuổi: khách quắt vào hẻm — lao THẲNG một đoạn (noNet)
    if (!st.cust.alley && st.chaseT >= P.alleyT) {
      st.cust.alley = true;
      st.cust.noNet = true;
      const side = Math.random() < 0.5 ? 1 : -1;
      const a = (st.cust.want || 0) + side * 1.2;
      const t = K.dryPoint(st.cust.x + Math.sin(a) * P.alleyR, st.cust.z + Math.cos(a) * P.alleyR);
      st.cust.tx = t.x; st.cust.tz = t.z;
      K.toast('Cô khách rẽ vào ngõ rồi! Bám theo lá cờ đỏ.', 'The customer ducked into an alley — she knows every corner. Stay on the red flag.', '#ffd166');
    }
    // ném thùng hàng chặn đường, đều đều mỗi P.throwT một lần
    st.throwT -= h;
    if (st.throwT <= 0) { st.throwT = P.throwT; throwCrate(st, def, K); }
    // đụng thùng: xe chững lại (speed x0.25), thùng biến mất
    for (let i = st.thrown.length - 1; i >= 0; i--) {
      const t = st.thrown[i];
      if (Math.hypot(K.px() - t.x, K.pz() - t.z) <= P.hitR) {
        K.dropProp(t.g);
        st.thrown.splice(i, 1);
        const ps = K.ctx.player && K.ctx.player.state;
        if (ps) ps.speed *= 0.25;
        if (ps && ps.vehicle && ps.vehicle.state) ps.vehicle.state.speed *= 0.25;
        K.toast(THROW_LINES[0][0], THROW_LINES[0][1], THROW_LINES[0][2]);
      }
    }
    st.nCrate = st.thrown.length; // primitive mirror for debug.state() (drops objects) — tools/studio beat shots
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
    // chờ quá lâu mà chưa biết đuổi đâu: khách sắp thoát khỏi phố — thua có lý do
    st.hoiT += h;
    if (st.hoiT >= P.hoiT) {
      K.toast('Lan gọi: "Anh Minh ơi, nó sắp thoát rồi, nhanh lên!"', 'Lan calls: "The customer is about to leave the street — hurry!"', '#ff6a6a');
      K.fail(); return;
    }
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
        ? 'Ask the sticky-rice lady ' + asked + '/1 — lead ' + found + '/1 — ' + t + 's left'
        : (asked ? 'Tới lá cờ xanh' : 'Hỏi bà bán xôi') + ' · còn ' + t + 's'),
    bar: Math.max(0, Math.min(1, st.timer / P.timer)),
  };
}
function keyBom(e, st, def, K) {
  return false;
}
function endBom(st, def, K) {
  while (st.thrown && st.thrown.length) K.dropProp(st.thrown.pop().g); // thùng ném hết
  clearMine(st);
  st.nbrs = []; st.clues = []; st.wps = []; st.cust = null; st.thrown = [];
}

// ==================================================================
// 29. TRỐN HỌC — tìm em trai Lan trốn học ở quán net Hàng Bồ trước
// khi mẹ Lan tới. Trong quán có 5 bàn, màn hình của nhóc sáng nhất (nhóm
// phát sáng trên đầu). Tới gần từng bàn để xác nhận: sai bàn thì mẹ Lan
// "cắt đường" 20 giây; đồng hồ 90 giây về 0 là mẹ tới trước.
// ==================================================================
// Game thủ bàn bên không chỉ điểm — nó dặn trước rồi, chỉ có màn hình
// sáng nhất là không biết nói dối.
const WRONG_TALKS = [
  [
    { sp: 'Game thủ bàn bên', vi: '"Em trai chị Lan á? Nó dặn em ai hỏi thì bảo không biết."' },
    { sp: 'Game thủ bàn bên', vi: '"Em cũng không nói là nó ngồi bàn có màn hình sáng nhất đâu nhé."' },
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
  { sp: '', vi: 'Bàn sáng nhất quán: một thằng bé dán mắt vào màn hình, gọi ba lần không thưa.' },
  { sp: 'Em trai Lan', vi: '"Chờ em tí, em đang học bài."' },
  { sp: 'Minh', vi: 'Học bài gì mà bắn nhau ầm ầm thế?' },
  { sp: 'Em trai Lan', vi: '"Dạ... môn Lịch sử ạ."' },
  { sp: 'Minh', vi: 'Mẹ em đang cầm chổi tới kìa.' },
  { sp: 'Em trai Lan', vi: '"Mẹ em á? Thôi, anh chở em về ngay đi, đi đường vòng nhé. Mẹ mà thấy em ở đây là xong đời."' },
];

function initTimEm(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.gamers = []; st.momT = P.momT; st.wrong = 0; st.hinted = false; st.foundBro = false;
  st.checked = []; st.desks = [];
  for (let i = 0; i < P.desks; i++) st.checked.push(false);
  // Cảnh ở quán net Hàng Bồ, còn init nhận spot CỦA NGƯỜI GIAO (Hàng Đào)
  // => tự resolve 'hangbai' (KHÔNG dùng tọa độ tuyệt đối).
  let net = null;
  try { net = K.resolveSpot('hangbai'); } catch (e) { net = null; }
  if (!net || !Number.isFinite(net.x) || !Number.isFinite(net.z)) net = spot;
  st.net = { x: net.x, z: net.z };
  st.bro = Math.floor(Math.random() * P.desks);
  // quán net mở mặt tiền trên vỉa hè + dãy 5 bàn trong quán (VIEC: bàn cách
  // nhau 2,5–3 m, đi bộ vào tận nơi, không đồ án giữa lòng đường nữa)
  buildNetCafe(K, st, st.net, { gap: P.deskGap, desks: P.desks, gamers: true, bro: st.bro });
  for (const o of st.mine) K.ctx.scene.add(o);
  // beacon vàng trước cửa quán (trên vỉa hè, không chỉ vào bàn nào)
  K.setBeacon([{ x: st.net.x + 0.8, z: st.net.z, color: K.KIT.uiGold, h: 14 }]);
}
function tickTimEm(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (K.dead()) return;
  if (st.foundBro) return;
  st.momT -= h;
  if (st.momT <= 0) { st.momT = 0; K.fail(); return; }
  if (!st.hinted && st.momT <= P.hintAt) {
    st.hinted = true;
    K.toast('Mẹ Lan sắp tới — tìm cái bàn có màn hình sáng nhất. Nhầm bàn thì mẹ Lan tới sớm hơn ' + P.wrongPenalty + ' giây.',
      'Mom is almost here — the brightest screen is his. Wrong desk: Mom gets ' + P.wrongPenalty + 's closer.', '#ffd166');
  }
  // giữ hướng nhìn của game thủ về màn hình: xoay li ti mỗi frame để cast
  // đánh dấu p.own (rotation.y !== p.ry) và không tự quay về phía player
  for (const g of st.gamers || []) g.rotation.y += 1e-4;
  // bàn nằm trong quán vỉa hè — chỉ kiểm tra khi ĐANG BỘ; ngồi xe thì nhắc
  // xuống xe (close-range thôi, đồng hồ mẹ Lan vẫn chạy — không có lợi)
  if (K.onScooter && K.onScooter()) {
    if (K.dist(st.net.x, st.net.z) < 30) {
      st.remindT = (st.remindT || 0) - h;
      if (st.remindT <= 0) {
        st.remindT = 4;
        K.toast('Xuống xe đã — quán net vỉa hè chật, dắt bộ vào tìm bàn có màn hình sáng nhất.',
          'Dismount first — the café is narrow; walk in and find the brightest screen.', '#ffd166');
      }
    }
    return;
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
function hudTimEm(st, def, en) {
  const P = def.params;
  const t = Math.max(0, Math.ceil(st.momT));
  return {
    prog: en
      ? 'Find Lan\'s brother — brightest screen — Mom in ' + t + 's (wrong desk −' + P.wrongPenalty + 's)'
      : 'Tìm em trai Lan — màn hình sáng nhất — mẹ Lan còn ' + t + 's (sai bàn −' + P.wrongPenalty + 's)',
    bar: Math.max(0, Math.min(1, st.momT / P.momT)),
  };
}
function keyTimEm(e, st, def, K) {
  return false;
}
function endTimEm(st, def, K) {
  clearMine(st);
  st.desks = [];
}

// ==================================================================
// 30. VỀ TRƯỚC MẸ — đón em trai Lan ở quán net Hàng Bồ, dừng 1,5 giây ở
// sạp rau (bó rau muống hiện lên trên xe), rồi chở em về shop áo Hàng Đào
// trước khi mẹ về tới. Mẹ Lan đi xe máy XANH, đầu xe dựng cái CHỔI, tuần
// tra đường phố giữa quán net và shop (dùng lại walker đường phố của m28:
// buildNet/attachNet/moveWalker). Thấy Minh (<24m, không tòa nhà chắn
// giữa) thì đuổi 8.5 m/s tối đa 12s; cắt đuôi được (>45m hoặc kín tòa nhà
// 4s) thì quay lại tuần tra; bám dưới 5m đủ 2.5s là bắt được — thua.
// Mỗi nhiệm vụ nhóc bấm còi 2 lần (còi thật), mẹ lao tới chỗ vừa có tiếng.
// ==================================================================
const HONK_TALKS = [
  { vi: '"Anh ơi cái còi này kêu to không? Để em thử."', en: '"Bro, is this horn loud? Let me try."' },
  { vi: '"Em thử lại lần nữa nhé, nãy chưa kêu hết."', en: '"One more go — that honk didn\'t finish."' },
];
const MOM_SEEN = { sp: 'Mẹ Lan', vi: '"Đứng lại! Về nhà ngay cho mẹ!"' };
const MOM_TIMEOUT = [
  { sp: '', vi: 'Mẹ về tới nhà trước mất rồi, đang đứng ở cửa, tay cầm chổi.' },
];
function vehOf(K) { const ps = K.ctx.player && K.ctx.player.state; return ps && ps.vehicle ? ps.vehicle : null; }
// Có tòa nhà chắn giữa hai điểm không? Lấy mẫu dọc đoạn thẳng, gặp hộp
// cao hơn đầu người (miny < 1.4 < 1.6 < maxy) là chắn.
function momLosBlocked(K, x1, z1, x2, z2) {
  const col = K.ctx.city && K.ctx.city.colliders;
  if (!col || !col.query) return false;
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    let bs = null;
    try { bs = col.query(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, 0.6); } catch (e) { return false; }
    if (!bs || !bs.length) continue;
    for (const b of bs) if (b.miny < 1.4 && b.maxy > 1.6) return true;
  }
  return false;
}
// Đứng trong hộp chắn cao hơn đầu người? (đi thẳng có thể cắt góc tòa nhà —
// see momGo: bước nào lọt vào hộp thì lùi lại, ép rẽ theo mạng đường.)
function momInBox(K, x, z) {
  const col = K.ctx.city && K.ctx.city.colliders;
  if (!col || !col.query) return false;
  try {
    for (const b of col.query(x, z, 0.3))
      if (b.miny < 1.4 && b.maxy > 1.6 && x > b.minx && x < b.maxx && z > b.minz && z < b.maxz) return true;
  } catch (e) { return false; }
  return false;
}
// Minimap mẹ Lan: addMapLayer không có API gỡ — chỉ đăng ký MỘT lần cấp
// module, và chỉ vẽ khi đang có nhiệm vụ ch6_trontme chạy và mẹ <120m.
let TRONME_LAYER = false, TRONME_CUR = null;
function ensureMomLayer(K) {
  if (TRONME_LAYER || !K.ctx.hud || typeof K.ctx.hud.addMapLayer !== 'function') return;
  TRONME_LAYER = true;
  const momLayer = (g, W2M, S, big) => {
    const st = TRONME_CUR;
    if (!st || !st.mom || st.time <= 0) return;
    if (K.dist(st.mom.x, st.mom.z) > st.mapR) return;
    let [mx, my] = W2M(st.mom.x, st.mom.z);
    const pad = big ? 16 : 12;
    const cl = mx < pad || mx > S - pad || my < pad || my > S - pad;
    mx = K.clamp(mx, pad, S - pad); my = K.clamp(my, pad, S - pad);
    const r = big ? S / 70 : (cl ? 5 : 7);
    g.strokeStyle = 'rgba(0,0,0,0.85)';
    g.lineWidth = big ? 2 : 1.6;
    g.save();
    g.translate(mx, my); g.rotate(-0.6);
    g.fillStyle = '#8a5a2b'; g.fillRect(-1, -r, 2, r * 1.4);                        // cán chổi
    g.fillStyle = '#41d673'; g.fillRect(-r * 0.55, r * 0.35, r * 1.1, r * 0.65);    // nét chổi
    g.restore();
    if (big) {
      g.font = '700 ' + Math.round(S / 55) + 'px system-ui';
      g.textAlign = 'left'; g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeText('Mẹ Lan', mx + r + 4, my);
      g.fillStyle = '#41d673';
      g.goalName = g.imp = true;   // giữ tên marker như marker giver (code53)
      g.fillText('Mẹ Lan', mx + r + 4, my);
      g.goalName = g.imp = false;
    }
  };
  momLayer.over = true;
  K.ctx.hud.addMapLayer(momLayer);
}
function initTrontme(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.time = P.timer; st.hasVeg = false; st.vegT = 0;
  st.honkLeft = P.honks; st.honkT = 18; st.warned = false; st.reliefT = 0; st.nagT = 0;
  st.finished = false; st.mapR = P.mapR;
  TRONME_CUR = st;
  // shop áo Hàng Đào (đích) + quán net Hàng Bồ (spot của giver)
  let shop = null;
  try { shop = K.resolveSpot('hangdao'); } catch (e) { shop = null; }
  if (!shop || !Number.isFinite(shop.x) || !Number.isFinite(shop.z)) shop = SPOTS.hangdao;
  st.shop = { x: shop.x, z: shop.z };
  st.net = { x: spot.x, z: spot.z };
  // Dựng quán net Hàng Bồ (mặt tiền mở trên vỉa hè, spot = cửa quán) — giver
  // đứng ngay trước cửa, nhiệm vụ 30 nhìn thấy quán như nhiệm vụ 29.
  buildNetCafe(K, st, st.net, { gap: 2.7, desks: 5, gamers: false });
  // Sạp rau: vuông góc với đoạn net–shop, đẩy xa dần sao cho cả hành trình
  // ≥500m (VIEC: gần quá thì dời sạp ra xa).
  const dx = st.shop.x - st.net.x, dz = st.shop.z - st.net.z;
  const L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
  const mx = (st.net.x + st.shop.x) / 2, mz = (st.net.z + st.shop.z) / 2;
  let vp = null;
  for (let off = 160; off <= 520; off += 60) {
    const d = K.dryPoint(mx + nx * off, mz + nz * off);
    vp = K.kerb(K.snapPoint(d.x, d.z));   // kerb: đẩy lên vỉa hè, không giữa đường
    if (Math.hypot(vp.x - st.net.x, vp.z - st.net.z) + Math.hypot(st.shop.x - vp.x, st.shop.z - vp.z) >= 500) break;
  }
  st.veg = vp;
  // Hàng rau ra dáng: mẹt tre + vài bó rau + người bán + biển "RAU", gom một
  // group cho end() dọn gọn; xoay mặt sạp về phía đường (về phía net–shop).
  const stand = new K.THREE.Group();
  stand.add(cylM(K, 0xc8a45a, 1.9, 0.09, 0, 0.78, 0));   // mẹt (mặt tre)
  for (let i = 0; i < 3; i++) {                          // chân mẹt
    const a = i * Math.PI * 2 / 3 + 0.5;
    stand.add(cylM(K, 0x6b4a2b, 0.09, 0.74, Math.cos(a) * 0.7, 0.37, Math.sin(a) * 0.7));
  }
  for (let i = 0; i < 4; i++) {                          // vài bó rau trên mẹt
    const a = i * 1.7 + 0.4;
    stand.add(sphM(K, i % 2 ? 0x3f7d3a : 0x4f8a3b, 0.42, Math.cos(a) * 0.5, 0.98, Math.sin(a) * 0.5));
    stand.add(cylM(K, 0x7a9a3a, 0.09, 0.5, Math.cos(a) * 0.66, 0.92, Math.sin(a) * 0.66));
  }
  stand.add(sphM(K, 0x4f8a3b, 0.55, 1.3, 0.28, 0.4));    // bó rau để bậc xuống
  stand.add(sphM(K, 0x3f7d3a, 0.48, -1.25, 0.24, -0.25));
  const vend = person(K, 0xd97b86, 1);                   // người bán
  vend.position.set(-0.25, 0, -1.2);
  stand.add(vend);
  stand.add(cylM(K, 0x6b4a2b, 0.08, 1.9, 1.55, 0.95, -0.75));  // biển "RAU": 2 cọc
  stand.add(cylM(K, 0x6b4a2b, 0.08, 1.9, -0.05, 0.95, -1.0));
  stand.add(blk(K, 0x2f7d32, 1.75, 0.58, 0.06, 0.75, 1.62, -0.87));
  try {
    if (typeof document !== 'undefined' && K.THREE.CanvasTexture) {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 84;
      const g2 = cv.getContext('2d');
      g2.fillStyle = '#2f7d32'; g2.fillRect(0, 0, 256, 84);
      g2.fillStyle = '#fff'; g2.font = 'bold 58px sans-serif';
      g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.fillText('RAU', 128, 46);
      const tex = new K.THREE.CanvasTexture(cv);
      const pl = new K.THREE.Mesh(new K.THREE.PlaneGeometry(1.7, 0.54),
        new K.THREE.MeshBasicMaterial({ map: tex, side: K.THREE.DoubleSide }));
      pl.position.set(0.75, 1.62, -0.83);
      stand.add(pl);
    }
  } catch (e) { /* headless: biển gỗ trơn */ }
  stand.position.set(st.veg.x, groundAt(K, st.veg.x, st.veg.z), st.veg.z);
  stand.rotation.y = Math.atan2(-nx, -nz);   // mặt sạp hướng về phía đường net–shop
  st.mine.push(stand);
  // Mẹ Lan: xe máy xanh + chổi dựng đầu xe, tag "Mẹ Lan" trên đầu. Đặt ở
  // trung điểm net–shop, tuần tra trên mạng đường phố quanh đó (mạng rỗng
  // thì đi vòng quanh điểm spawn).
  const md = K.dryPoint(mx, mz);
  // Điểm bắt đầu của mẹ: tránh giữa lòng đường (trung điểm có thể rơi vào
  // nút giao); tìm chỗ trống gần vỉa hè nhất, không có thì giữ nguyên.
  let mds = { x: md.x, z: md.z };
  if (K.clearSpot) {
    try { const cs = K.clearSpot(md.x, md.z, 0.7, 12); if (cs) mds = { x: cs.x, z: cs.z }; } catch (e) { /* giữ md */ }
  }
  st.mom = { x: mds.x, z: mds.z, h: 0, want: 0, state: 'patrol', chaseT: 0, noLosT: 0, nearT: 0, lure: null, wi: 0 };
  const g = (K.biker && K.biker({ color: 0x1f7a3d, shirt: 0xd97b86, tpl: 2 })) || person(K, 0xd97b86, 1);
  const tag = K.tag && K.tag('Mẹ Lan');
  if (tag) { tag.position.set(0, 2.5, 0); g.add(tag); }
  const broom = new K.THREE.Group();
  broom.add(cylM(K, 0x8a5a2b, 0.035, 1.5, 0, 0.75, 0));
  broom.add(blk(K, 0x3f7d3a, 0.22, 0.3, 0.1, 0, 0.05, 0));
  broom.position.set(0, 0.55, 1.15);
  broom.rotation.x = 0.5;
  g.add(broom);
  K.ctx.scene.add(g); st.mine.push(g); st.mom.g = g;
  attachNet(st.mom, buildNet(K, (md.x + st.veg.x) / 2, (md.z + st.veg.z) / 2, 260));
  // attachNet kéo mẹ vào đúng giữa nút đường; nếu vừa bị snap thì kéo chỗ đứng
  // ra vỉa hè sâu (ưu tiên cách lòng đường ≥~5m để mẹ không nằm giữa đường
  // khi nhiệm vụ vừa bắt đầu) — tuần tra vẫn theo mạng đường như cũ.
  if (st.mom.net && K.clearSpot) {
    try {
      const cs = K.clearSpot(st.mom.x, st.mom.z, 4.5, 15) || K.clearSpot(st.mom.x, st.mom.z, 0.7, 12);
      if (cs && (Math.abs(cs.x - st.mom.x) > 0.01 || Math.abs(cs.z - st.mom.z) > 0.01)) { st.mom.x = cs.x; st.mom.z = cs.z; }
    } catch (e) { /* giữ node */ }
  }
  if (!st.mom.net) {
    st.mom.wps = [0, 1, 2, 3].map((i) => {
      const a = (i * Math.PI) / 2;
      const d2 = K.dryPoint(md.x + Math.cos(a) * 40, md.z + Math.sin(a) * 40);
      return K.snapPoint(d2.x, d2.z);
    });
  }
  poseWalker(st.mom, K, 0);
  // Em trai Lan: pax thật (tpl 4, ghế trước) chờ ở quán net; headless =>
  // K.pax null => coi như đã đón (mission vẫn chạy được trong smoke test).
  const p0 = K.dryPoint(spot.x + 3, spot.z + 2);
  st.pick = K.snapPoint(p0.x, p0.z);
  // code165: theo hợp đồng CAST — 'Em trai Lan' là áo tím 0x6a4fb3, quần 0x2b2f38, tóc đen, tpl 0
  // (trước đây pax xanh lá 0x8aff6a => cùng một thằng bé hai diện mạo trong ch6m30)
  st.kidP = K.pax ? K.pax({ x: st.pick.x, z: st.pick.z, tpl: 0, scale: 0.76, palette: { shirt: 0x6a4fb3, pants: 0x2b2f38, hair: 0x1a1614 }, slot: 2, front: true, name: 'Em trai Lan' }) : null;
  st.aboard = !st.kidP;
  // bó rau muống: ẩn đến khi mua ở sạp
  const vg = new K.THREE.Group();
  vg.add(cylM(K, 0x4f8a3b, 0.05, 0.7, -0.08, 0.35, 0));
  vg.add(cylM(K, 0x5da34a, 0.05, 0.62, 0.08, 0.31, 0.04));
  vg.add(sphM(K, 0x3f7d3a, 0.3, 0, 0.62, 0));
  if (vg.scale && vg.scale.setScalar) vg.scale.setScalar(0.6);
  vg.visible = false;
  vg.position.set(st.veg.x, groundAt(K, st.veg.x, st.veg.z), st.veg.z);
  K.ctx.scene.add(vg); st.mine.push(vg); st.greens = vg;
  ensureMomLayer(K);
  for (const o of st.mine) if (!o.parent) K.ctx.scene.add(o);
  K.setBeacon(st.kidP ? [{ x: st.pick.x, z: st.pick.z, color: K.KIT.uiGold, h: 16 }]
    : [{ x: st.veg.x, z: st.veg.z, color: K.KIT.uiGold, h: 18 }]);
  K.toast('Dừng xe cạnh em trai Lan cho nó lên, rồi ghé hàng rau.',
    'Stop close so the kid climbs on up front, then swing by the veg stand for the greens.', '#ffd166');
}
// Cổng đón/rước nhóc (pattern famGate ch4 + paxAboard gig.js): xuống xe, hết
// xăng, chết, bị bắt — nhóc tự alight rồi chờ; dừng gần trên xe là lên lại.
function kidGate(st, def, K) {
  const p = st.kidP;
  if (!p) { st.aboard = true; return; }
  if (p.gone) { try { p.respawn(st.pick.x, st.pick.z); } catch (e) { /* headless */ } }
  if (p.st === 'seat') {
    if (!st.aboard) {
      st.aboard = true;
      K.setBeacon(st.hasVeg ? [{ x: st.shop.x, z: st.shop.z, color: K.KIT.uiGold, h: 20 }]
        : [{ x: st.veg.x, z: st.veg.z, color: K.KIT.uiGold, h: 18 }]);
    }
    return;
  }
  if (p.st === 'off' || p.st === 'home') return;   // đang bộ về — để em ấy về
  if (p.st === 'wait' || p.st === 'idle') {
    if (K.onScooter() && K.speed() < 10 && K.dist(st.pick.x, st.pick.z) < 13) {
      if (p.board({})) st.phase = 'ride';
    }
  }
}
// back onto the grid at the nearest corner in plain sight
function momGrid(m, K) {
  const n = m.net;
  let best = -1, bd = Infinity;
  for (const i of n.adj.keys()) {
    const a = n.nodes[i], d = Math.hypot(a.x - m.x, a.z - m.z) + (momLosBlocked(K, m.x, m.z, a.x, a.z) ? 200 : 0);
    if (d < bd) { bd = d; best = i; }
  }
  n.lost = false;
  if (best < 0) return;
  n.at = n.to = best; n.from = -1; m.tx = n.nodes[best].x; m.tz = n.nodes[best].z;
}
// She rides to (tx,tz) along the streets: straight only when nothing stands
// between, otherwise corner to corner — never through a house.
function momGo(m, K, tx, tz, s) {
  const n = m.net;
  const step = (x, z) => {
    const dx = x - m.x, dz = z - m.z, L = Math.hypot(dx, dz) || 1, q = Math.min(L, s);
    const ox = m.x, oz = m.z;
    m.x += dx / L * q; m.z += dz / L * q; m.want = Math.atan2(dx, dz);
    // corner clip: step would enter a tall box — revert, caller re-routes
    if (momInBox(K, m.x, m.z) && !momInBox(K, ox, oz)) { m.x = ox; m.z = oz; return -1; }
    return L;
  };
  // m.fg: bước thẳng vừa cắt góc → lát này ép đi theo mạng đường
  if (!n || (!m.fg && !momLosBlocked(K, m.x, m.z, tx, tz))) {
    if (step(tx, tz) < 0) m.fg = true;
    if (n) n.lost = true; // direct move: grid route is stale
    return;
  }
  m.fg = false;
  if (n.lost || n.to === undefined) momGrid(m, K);
  const r = step(m.tx, m.tz);
  if (r < 0) {
    // not reachable from here: treat the node as skipped, pick another
    n.from = n.at; n.at = n.to;
    let best = -1, bd = Infinity;
    for (const i of n.adj.get(n.at) || []) {
      const d = Math.hypot(n.nodes[i].x - tx, n.nodes[i].z - tz) + (i === n.from ? 500 : 0);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) { n.to = best; m.tx = n.nodes[best].x; m.tz = n.nodes[best].z; }
    else n.lost = true;
    return;
  }
  if (r < 1) {
    n.from = n.at; n.at = n.to;
    let best = -1, bd = Infinity;
    for (const i of n.adj.get(n.at) || []) {
      const d = Math.hypot(n.nodes[i].x - tx, n.nodes[i].z - tz) + (i === n.from ? 60 : 0);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) { n.to = best; m.tx = n.nodes[best].x; m.tz = n.nodes[best].z; }
  }
}
// Mẹ Lan: lure (tiếng còi) → tuần tra/đuổi → phát hiện → cắt đuôi → bắt.
function tickMom(st, def, K, h) {
  const P = def.params, m = st.mom;
  const px = K.px(), pz = K.pz();
  const d = Math.hypot(px - m.x, pz - m.z);
  const los = !momLosBlocked(K, m.x, m.z, px, pz);
  if (m.lure) {   // nhóc vừa bấm còi — mẹ lao tới chỗ có tiếng
    const dx = m.lure.x - m.x, dz = m.lure.z - m.z, L = Math.hypot(dx, dz);
    if (L < 3) m.lure = null;
    else {
      const s = Math.min(L, P.chase * h);
      momGo(m, K, m.lure.x, m.lure.z, s);
      poseWalker(m, K, h);
      m.lureT = (m.lureT || 0) + h;
      if (m.lureT > 14 || d < P.seeR && los) { m.lure = null; m.lureT = 0; }
      return;
    }
  }
  if (m.state === 'chase') {
    m.chaseT += h;
    m.noLosT = los ? 0 : m.noLosT + h;
    momGo(m, K, px, pz, Math.min(d, P.chase * h));
    if (m.chaseT >= P.chaseMax || d > P.loseR || m.noLosT >= P.hideT) {
      m.state = 'patrol'; m.chaseT = 0; m.noLosT = 0; m.nearT = 0;
      st.reliefT = 8;
      K.toast('Thoát rồi. Mẹ Lan đang hỏi đường ông bán phở.',
        'Shaken her off. Lan\'s mom is asking the pho vendor for directions.', '#8aff6a');
    }
  } else {
    if (m.net && m.net.lost) momGrid(m, K);
    const ox = m.x, oz = m.z;
    if (!moveWalker(m, P.patrol, h)) {   // không có mạng đường: đi vòng quanh spawn
      const wps = m.wps;
      if (wps && wps.length) {
        const wp = wps[m.wi];
        const dx = wp.x - m.x, dz = wp.z - m.z, L = Math.hypot(dx, dz), step = P.patrol * h;
        if (L <= step + 0.01) { m.x = wp.x; m.z = wp.z; m.wi = (m.wi + 1) % wps.length; }
        else { m.x += dx / L * step; m.z += dz / L * step; m.want = Math.atan2(dx, dz); }
      }
    } else if (momInBox(K, m.x, m.z) && !momInBox(K, ox, oz)) {
      // corner clip when patrolling: back up, force moveWalker to re-pick a node
      m.x = ox; m.z = oz; m.net.to = undefined;
    }
    if (d < P.seeR && los) {
      m.state = 'chase'; m.chaseT = 0; m.noLosT = 0;
      K.toast('Mẹ Lan: ' + MOM_SEEN.vi, 'Lan\'s mom: "Stop! Home, right now!"', '#ff8a7a');
    }
  }
  // bắt được: bám dưới catchR đủ catchT giây
  if (m.state === 'chase' && d < P.catchR) {
    m.nearT += h;
    if (m.nearT >= P.catchT) {
      st.finished = true;
      K.fail();
      return;
    }
  } else m.nearT = 0;
  poseWalker(m, K, h);
}
function tickTrontme(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (st.finished) return;
  if (K.dead()) return;
  st.time -= h;
  if (st.time <= 0) {
    st.time = 0; st.finished = true;
    K.fail(MOM_TIMEOUT);
    return;
  }
  if (st.reliefT > 0) st.reliefT -= h;
  kidGate(st, def, K);
  st.nagT -= h;
  // còi ×2: báo trước honkWarn giây bằng câu của nhóc, rồi còi thật — mẹ
  // lao tới chỗ vừa có tiếng (lure), người chơi tranh thủ rẽ phố.
  if (st.aboard && st.honkLeft > 0) {
    st.honkT -= h;
    if (!st.warned && st.honkT <= P.honkWarn) {
      st.warned = true;
      const t = HONK_TALKS[P.honks - st.honkLeft];   // honkLeft chưa trừ: 2=>câu 1, 1=>câu 2
      K.toast(t.vi, t.en, '#ffd166');
    }
    if (st.honkT <= 0) {
      st.honkLeft--; st.warned = false; st.honkT = 30;
      const v = vehOf(K);
      if (v && v.honk) { try { v.honk(); } catch (e) { /* headless */ } }
      st.mom.lure = { x: K.px(), z: K.pz() };
    }
  }
  tickMom(st, def, K, h);
  if (st.finished) return;
  // sạp rau: dừng trong vegR đủ vegT giây — bó rau muống hiện lên trên xe
  if (!st.hasVeg && st.aboard) {
    if (K.dist(st.veg.x, st.veg.z) < P.vegR && K.speed() < 3) {
      st.vegT += h;
      if (st.vegT >= P.vegT) {
        st.hasVeg = true;
        st.greens.visible = true;
        K.toast('Mua xong bó rau muống. Giờ thì trông như con ngoan rồi.',
          'Water spinach secured. Now I look like a good boy.', '#8aff6a');
        K.setBeacon([{ x: st.shop.x, z: st.shop.z, color: K.KIT.uiGold, h: 20 }]);
      }
    } else st.vegT = 0;
  }
  // bó rau buộc trên ghi đông: 0,8m trước xe, ~1m cao, nghiêng và xoay theo xe
  if (st.hasVeg) {
    const ps = K.ctx.player && K.ctx.player.state;
    if (ps && ps.vehicle && !ps.onFoot) {
      const hd = ps.vehicle.state ? ps.vehicle.state.heading : 0;
      st.greens.position.set(K.px() + Math.sin(hd) * 0.55 - Math.cos(hd) * 0.42, groundAt(K, K.px(), K.pz()) + 0.98, K.pz() + Math.cos(hd) * 0.55 + Math.sin(hd) * 0.42);
      st.greens.rotation.set(Math.PI, hd, 0.12);
    }
  }
  // shop áo: đủ nhóc + rau mới được về
  if (K.dist(st.shop.x, st.shop.z) < P.shopR) {
    if (st.aboard && st.hasVeg) {
      st.finished = true;
      K.succeed();
    } else if (st.nagT <= 0) {
      st.nagT = P.nagT;
      K.toast(st.hasVeg ? 'Có rau rồi mà quên người. Em trai Lan chưa lên xe.' : 'Chưa mua rau, mẹ hỏi một câu là lộ. Quay lại hàng rau đã.',
        st.hasVeg ? 'The veg is on but the kid isn\'t — go pick him up.' : 'No veg yet — one question from Mom and you\'re exposed. Go back for the greens.', '#ffd166');
    }
  }
}
function hudTrontme(st, def, en) {
  const P = def.params;
  const t = Math.max(0, Math.ceil(st.time));
  const mom = st.reliefT > 0
    ? (en ? 'Shaken her off!' : 'Cắt đuôi được rồi')
    : st.mom && st.mom.state === 'chase'
      ? (en ? 'Mom spotted you — RUN!' : 'Mẹ thấy rồi, chạy!')
      : (en ? 'Mom hasn\'t seen you' : 'Mẹ chưa thấy');
  const veg = st.hasVeg ? (en ? 'veg on board' : 'có rau trên xe') : (en ? 'veg: not yet' : 'rau: chưa mua');
  return {
    prog: en ? mom + ' | ' + veg + ' | ' + t + 's left' : mom + ' — ' + veg + ' — còn ' + t + 's',
    bar: Math.max(0, Math.min(1, st.time / P.timer)),
  };
}
function keyTrontme(e, st, def, K) {
  return false;
}
function endTrontme(st, def, K) {
  clearMine(st);
  if (TRONME_CUR === st) TRONME_CUR = null;
  st.mom = null; st.greens = null; st.kidP = null; st.veg = null; st.shop = null; st.pick = null;
}

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch6_live: { init: initLive, tick: tickLive, hud: hudLive, key: keyLive, end: endLive },
  ch6_ship: { init: initShip, tick: tickShip, hud: hudShip, key: keyShip, end: endShip },
  ch6_bom: { init: initBom, tick: tickBom, hud: hudBom, key: keyBom, end: endBom },
  ch6_timem: { init: initTimEm, tick: tickTimEm, hud: hudTimEm, key: keyTimEm, end: endTimEm },
  ch6_trontme: { init: initTrontme, tick: tickTrontme, hud: hudTrontme, key: keyTrontme, end: endTrontme },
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
      joke: 'Live cả tối, bán được đúng một đơn. Tỉ lệ này đại gia cũng phải nể.',
      captions: [
        CAP('Live 3 tiếng, bán được 1 đơn. Trong đám người xem có 3 máy là của mẹ Lan.', '@lan_shop', 'mẹ em mua 2 áo rồi đấy 😂'),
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
        { sp: 'Lan', vi: 'Anh Minh ơi, hôm nay có 5 đơn thôi, nhưng 5 khách là 5 kiểu khó tính.' },
        { sp: 'Minh', vi: 'Để anh ship cho. Khó tính bằng mẹ anh là cùng.' },
        { sp: 'Lan', vi: 'Có nhà nuôi chó dữ, có người đổi địa chỉ như thay áo, có cô mặc cả từng nghìn. Anh cố lên nhé!' },
      ],
      objective: {
        vi: 'Ship 5 đơn của Lan tới 5 điểm giao quanh Phố Cổ trong 5 phút. Tới lá cờ đỏ là giao được. Mỗi khách một kiểu, nhìn dòng chữ dưới tên đơn mà làm theo.',
        en: 'Deliver Lan\'s 5 orders to 5 drop points around the Old Quarter in 5 minutes. Each customer is a different kind: gentle for fragile parcels, full throttle against the dog, watch for rerouted addresses, and chat your way through the haggle. Ride up to a red flag to deliver.',
      },
      params: {
        total: 5, timer: 300, waitT: 90, dropR: 12, rerouteR: 30, rerouteShift: 1.2,
        fragR: 14, fragSpd: 5, dogR: 35, dogSpd: 7, dogBiteT: 3, dogPen: 20, hagR: 12,
        hagChoices: [
          { vi: '"Shop lãi có tí thôi cô ơi, cô thương shop với."', tag: 'kiem' },
          { vi: '"Thôi, cháu bớt cho cô 5 nghìn."', tag: 'bot' },
          { vi: '"Không bớt được, nhưng cháu tặng cô túi hành muối."', tag: 'hanh' },
        ],
        kinds: ['thuong', 'mong', 'cho', 'doia', 'kien'],
        // angles keep each drop >= 60m from the giver (hangdao, polar ~0.785 rad)
        ringAngles: [1.6, 2.6, 3.9, 4.6, 5.3], ringRadii: [130, 120, 135, 125, 115],
      },
      success: [
        { sp: '', vi: 'Giao xong cả 5 đơn! Vị khách cuối còn dặn: "Lần sau đến sớm nhé, chị đợi tận năm phút rồi đấy."' }, // code165: khách cuối là kind 'kien' (mặc cả); "5 phút nữa em xuống" là đơn số 2
        { sp: 'Lan', vi: 'Trời ơi, giao hết thật à! Anh là shipper giỏi nhất của shop em! Shop em có mỗi anh thôi, nhưng vẫn là giỏi nhất!' },
        { sp: 'Minh', vi: 'Nhất trong một người vẫn là nhất. Mai có đơn lại gọi anh nhé.' },
      ],
      fail: [
        { sp: '', vi: 'Muộn mất rồi. Đơn vẫn còn, mà có khách vẫn đang "5 phút nữa em xuống".' },
        { sp: 'Lan', vi: 'Thôi không sao đâu anh. Em nhắn khách là shipper đang tắc đường, câu này ai cũng tin.' },
      ],
      joke: 'Shipper không sợ mưa, không sợ nắng. Chỉ sợ "5 phút nữa em xuống".',
      captions: [
        CAP('Shipper không sợ mưa, không sợ nắng. Chỉ sợ "5 phút nữa em xuống".', '@khach_hangdao', 'anh chờ 30 phút không cáu, chắc tại không có tiền đi đâu 😆'),
        CAP('Phố này có 7 cây bàng. Tôi biết cả 7.', '@ba_banxoi', 'xôi không cháu'),
        CAP('Giao 5 đơn, 5 kiểu khách, 0 tiền bo.', '@lan_shop', 'em tặng anh 1 cái like 👍'),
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
        vi: 'Hỏi bà bán xôi xem cô khách bom hàng chạy đi đâu, rồi đuổi theo bắt trước khi hết giờ. Cẩn thận, cô ấy ném đồ ra chặn đường.',
        en: 'The order-bomber case: only the sticky-rice lady knows everything — ask her ONCE for the lead (green flag), then chase at once. The customer (beige shirt, on a scooter) is tricky: she ducks into alleys and throws crates to block you. Catch her before time runs out.',
      },
      params: {
        timer: 300, chaseT: 120, hoiT: 130, askR: 9, clueR: 10, catchR: 7, custSpeed: 2.4, rideSpeed: 3.8, loopR: 35, beacT: 1,
        nbrAngles: [2.4], nbrR: 14, clueDxs: [[-50, 30]],
        alleyT: 15, alleyR: 45, throwT: 8, throwD: 9, hitR: 2.5,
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
      id: 'ch6m29', num: 29, title: 'Trốn học', type: 'ch6_timem', reward: 65000,
      giver: {
        name: 'Lan (shop áo Hàng Đào)', short: 'Lan',
        where: { vi: 'Shop áo của Lan — phố Hàng Đào', en: "Lan's shirt shop — Hang Dao street" },
        spot: 'hangdao',
        objVi: 'Tìm Lan — shop áo Hàng Đào (Q để nói chuyện)',
        objEn: 'Find Lan — Hang Dao shirt shop (Q to talk)',
      },
      intro: [
        { sp: 'Lan', vi: 'Anh Minh ơi, em trai em lại trốn học rồi. Nó đang ngồi ở quán net Hàng Bồ.' },
        { sp: 'Minh', vi: 'À, cái thằng giật tay lái của anh suốt cầu Long Biên hôm nọ! Sao em không ra gọi nó về?' },
        { sp: 'Lan', vi: 'Em mà đi thì ai bán hàng? Anh nhanh lên, mẹ em cầm chổi đi ra đấy rồi!' },
      ],
      objective: {
        vi: 'Tìm em trai Lan ở quán net Hàng Bồ: có 5 bàn, tới gần từng bàn để xem. Nhầm bàn thì mẹ Lan tới sớm hơn 20 giây. Bạn có 90 giây.',
        en: 'Find Lan\'s brother at the Hang Bo internet café: five desks, walk up to each to check. A wrong desk brings Mom in 20 seconds sooner — find him within 90s.',
      },
      params: { momT: 90, wrongPenalty: 20, deskR: 1.3, desks: 5, deskGap: 2.7, hintAt: 40 },
      success: [
        { sp: '', vi: 'Tìm thấy em trai Lan rồi. Nó tắt máy còn nhanh hơn lúc bật.' },
        { sp: 'Minh', vi: 'Lên xe, về nhà trước khi mẹ em tới.' },
      ],
      fail: [
        { sp: '', vi: 'Cửa quán net bật ra: mẹ Lan đứng đó, tay cầm chổi. Thằng bé lặng lẽ đi theo mẹ về.' },
        { sp: 'Minh', vi: 'Chậm mất một bước rồi. Em ơi, bảo trọng.' },
      ],
      joke: 'Cô giáo hỏi: "Hôm qua sao em nghỉ học?" Thằng bé đáp: "Dạ, nhà em có việc." Việc đó là trốn mẹ.',
      captions: [
        CAP('Đi tìm một cậu bé trốn học. Cậu bảo đang học Lịch sử, màn hình thì đang bắn nhau.', '@em_trai_lan', 'lịch sử có đánh nhau mà anh'),
        CAP('Quán net Hàng Bồ: nghe tiếng dép của mẹ là cả quán im phăng phắc.', '@me_lan', 'Bác còn chưa vào tới cửa đấy.'),
        CAP('Nó chơi game cả buổi sáng, thua cả buổi sáng.', '@chu_quannet', 'thua mà chưa trả tiền giờ chơi'),
      ],
    },
    {
      id: 'ch6m30', num: 30, title: 'Về trước mẹ', type: 'ch6_trontme', reward: 70000,
      giver: {
        name: 'Em trai Lan', short: 'Em trai Lan',
        where: { vi: 'Quán net Hàng Bồ', en: 'Net café, Hang Bo street' },
        spot: 'hangbai',
        objVi: 'Tìm em trai Lan — quán net Hàng Bồ (Q để nói chuyện)',
        objEn: 'Find Lan\'s brother — Hang Bo net café (Q to talk)',
      },
      intro: [
        { sp: 'Minh', vi: 'Lên xe, anh chở về. Mẹ em đâu rồi?' },
        { sp: 'Em trai Lan', vi: '"Mẹ đang đi xe máy lùng em khắp phố. Xe màu xanh, đầu xe dựng cái chổi."' },
        { sp: 'Minh', vi: 'Đi tìm con mà mang chổi làm gì?' },
        { sp: 'Em trai Lan', vi: '"Để quét em về ạ."' },
        { sp: 'Em trai Lan', vi: '"Anh ghé mua hộ em bó rau. Mẹ hỏi thì em bảo em đi chợ."' },
      ],
      objective: {
        vi: 'Chở em trai Lan ghé mua bó rau rồi về shop áo Hàng Đào, trước khi mẹ về tới nhà. Mẹ đi xe máy xanh, đầu xe có cái chổi. Thấy mẹ thì rẽ phố khác, để mẹ bám sát là thua.',
        en: 'Take Lan\'s brother past the veg stand, then to the Hang Dao shirt shop before Mom gets home. Mom rides a green scooter with a broom up front — turn down another street when she spots you; let her latch on and you lose.',
      },
      params: {
        timer: 200, patrol: 5, chase: 8.5, seeR: 24, chaseMax: 12, loseR: 45, hideT: 4,
        catchR: 5, catchT: 2.5, mapR: 120, honks: 2, honkWarn: 2, vegT: 1.5, vegR: 9, shopR: 12, nagT: 12,
      },
      success: [
        { sp: '', vi: 'Về tới nơi. Hai phút sau mẹ Lan về, thấy con trai đang ngồi nhặt rau.' },
        { sp: 'Mẹ Lan', vi: '"Ơ, hôm nay ngoan thế con?"' },
        { sp: 'Em trai Lan', vi: '"Con đi chợ giúp mẹ mà."' },
        { sp: 'Minh', vi: 'Thằng này diễn còn giỏi hơn chơi game.' },
      ],
      fail: [
        { sp: '', vi: 'Mẹ Lan bắt được rồi. Thằng bé bị xách tai về, còn Minh bị chỉ chổi vào mặt.' },
        { sp: 'Minh', vi: 'Cháu chỉ là xe ôm thôi bác ơi!' },
      ],
      joke: 'Mẹ Lan nhìn bó rau rồi hỏi: "Rau này bao nhiêu tiền?" Thằng bé bảo: "Con không biết, anh xe ôm trả." Thế là lộ.',
      captions: [
        CAP('Chở một cậu bé đi trốn mẹ. Đường 500 mét mà đi như phim hành động.', '@me_lan', 'Cháu đi xe màu gì để bác nhớ mặt?'),
        CAP('Bó rau muống cứu một mạng người 🥬', '@lan_shop', 'em trai em cả đời chưa đi chợ bao giờ 😂'),
        CAP('Từ nay ai nhờ chở về nhà, mình hỏi trước: mẹ em có mang chổi không?', '@em_trai_lan', 'có ạ'),
      ],
    },
  ],
};