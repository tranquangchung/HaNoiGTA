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

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch6_live: { init: initLive, tick: tickLive, hud: hudLive, key: keyLive, end: endLive },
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
  ],
};