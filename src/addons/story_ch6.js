// story_ch6.js
// Chương 6 — "Lan lên sóng" — nhiệm vụ 26, 28 (27/29/30 đã bỏ theo VIEC 37 bài).
// Hợp đồng module: CHUNG.md (export đúng 3 tên: CHAPTER, SPOTS, TYPES).
// Hầu hết không import — mọi thứ lấy từ K (toolkit do khung cấp): THREE, KIT, LAYOUT...
// trừ minigame leo thang của nhiệm vụ 28 nằm riêng ở tro_chungcu.js (pattern tro_dzo.js).
// Đạo cụ dùng geometry/material DÙNG CHUNG (cache SH) — prop của chương này
// track trong st.mine và gỡ sạch trong end() (KHÔNG qua K.addProp vì dropProp
// sẽ dispose geometry chung). NPC/xe đỗ tạo bằng K.makeNpc/K.makeParkedScooter
// (geometry mới mỗi lần) thì vẫn dùng K.addProp cho khung quản lý.
//
// Phím của chương: DIGIT1–3 (chọn câu trả lời bình luận — pattern ch2/ch3/ch5).
// SPACE bị nuốt riêng khi chơi minigame leo thang của nhiệm vụ 28 (tro_chungcu.js),
// ngoài nhiệm vụ đó ra SPACE tự do như mọi nơi.

import { troChungcu } from './tro_chungcu.js';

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


// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch6_live: { init: initLive, tick: tickLive, hud: hudLive, key: keyLive, end: endLive },
  ch6_chungcu: troChungcu,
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
      id: 'ch6m28', num: 28, title: 'Bom hàng', type: 'ch6_chungcu', reward: 60000,
      giver: {
        name: 'Lan (shop áo Hàng Đào)', short: 'Lan',
        where: { vi: 'Shop áo của Lan — phố Hàng Đào', en: "Lan's shirt shop — Hang Dao street" },
        spot: 'hangdao',
        objVi: 'Tìm Lan — shop áo Hàng Đào (Q để nói chuyện)',
        objEn: 'Find Lan — Hang Dao shirt shop (Q to talk)',
      },
      intro: [
        { sp: 'Lan', vi: 'Anh Minh ơi, khách đặt ba cái áo xong tắt máy! Nhà ở tầng sáu kia kìa!' },
        { sp: 'Minh', vi: 'Để anh lên gặp. Thang máy đâu em?' },
        { sp: 'Lan', vi: 'Chung cư mini mà anh. Thang máy là hai cái chân.' },
      ],
      objective: {
        vi: 'Mũi tên để chạy và leo thang, Space để nhảy qua đồ khách ném xuống. Lên tới tầng sáu là thắng.',
        en: 'Arrows to run and climb the ladders, Space to jump over what the customer throws down. Reach the sixth floor to win.',
      },
      success: [
        { sp: 'Khách bom hàng', vi: 'Khoan! Anh là người giao áo à? Em tưởng anh đòi nợ!' },
        { sp: 'Minh', vi: 'Ba cái áo của chị đây ạ.' },
        { sp: 'Khách bom hàng', vi: 'Ơ, em mặc cỡ S. Anh xuống đổi hộ em nhé?' },
      ],
      joke: 'Leo sáu tầng giao ba cái áo. Sai cỡ.',
      captions: [
        {
          text: 'Leo sáu tầng giao ba cái áo. Sai cỡ.',
          comments: [
            { user: '@lan_shop', text: 'Em để cỡ S ở dưới nhà rồi đấy anh' },
            { user: '@khach_bom', text: 'Anh leo khoẻ thật' },
          ],
        },
      ],
    },
  ],
};