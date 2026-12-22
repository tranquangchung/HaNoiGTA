// src/addons/story_ch9.js
// Chương 9 — "Đỉnh nóc kịch trần" — nhiệm vụ 41–45.
// Nguồn: KICH_BAN_50.md — MỌI DÒNG KỊCH BẢN CHỐT NGUYÊN VĂN (joke, caption, tiêu đề, quote).
// Phần còn lại (lời thoại mở đầu, lựa chọn, params) theo CHUNG.md: ngắn, cùng
// giọng Hà Nội, không đưa người thật vào.
//
// Giao ước module (CHUNG.md): export đúng 3 tên CHAPTER, SPOTS, TYPES; zero-import.
// Đạo cụ dùng geometry/material DÙNG CHUNG (cache SH) => KHÔNG đăng ký qua
// K.addProp (clearProps của khung sẽ dispose geometry chung); track trong st.mine
// và gỡ sạch trong end(). NPC tạo bằng K.makeNpc/makeParkedScooter/makePoliceCar
// (geometry mới mỗi lần) thì dùng K.addProp cho khung quản lý.
// Save xuyên chương (DOT2): chương 9 GHI ch9.sulk (0..3) và ch9.saved
// ('quan'|'xe'|'lan'); chương 10 chỉ ĐỌC. Mỗi lần ghi kèm K.persist().

// ------------------------------------------------------------------ caption helpers
// Cùng shape với CAP bên story_data.js (khung đọc def.captions khi lên Phây).
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });
const CAP2 = (text, c1, c2) => ({ text, comments: [c1, c2] });
const CAP0 = (text) => ({ text, comments: [] });

// ------------------------------------------------------------------ shared props (theo story_ch4.js)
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
// Gỡ obj khỏi parent mà KHÔNG dispose (geometry chung của module).
function unprop(obj) {
  if (obj && obj.parent) obj.parent.remove(obj);
}
function clearMine(st) {
  if (!st || !st.mine) return;
  while (st.mine.length) unprop(st.mine.pop());
}
// Prop dùng chung geometry: add thẳng vào scene, track trong st.mine.
function placeMine(st, K, g) {
  st.mine.push(g);
  K.ctx.scene.add(g);
  return g;
}

// ------------------------------------------------------------------ toán & địa hình nhỏ
function groundAt(K, x, z) {
  let y = 0;
  try { if (K.ctx.city && K.ctx.city.groundY) y = K.ctx.city.groundY(x, z) || 0; } catch (e) { y = 0; }
  return y;
}
function dpt(a, b) { return Math.hypot(b.x - a.x, b.z - a.z); }
// Hồ Gươm: city.pois.lake (có rx) → LAYOUT.lake → mặc định. Cùng hệ số 1.22 với 'holuom'.
function lakeOf(K) {
  const city = K.ctx && K.ctx.city;
  if (city && city.pois && city.pois.lake && city.pois.lake.rx) return city.pois.lake;
  const L = K.LAYOUT;
  return (L && L.lake) || { x: 0, z: 0, rx: 250, rz: 210 };
}
// SPOTS kiểu vòng hồ: góc a (rad), bán kính elipse × mul (mặc định 1.22 — ngoài bờ).
function lakeRing(a, label, mul) {
  const m = mul == null ? 1.22 : mul;
  return (city, L) => {
    const lake = (city && city.pois && city.pois.lake && city.pois.lake.rx)
      ? city.pois.lake
      : (L && L.lake) || { x: 0, z: 0, rx: 250, rz: 210 };
    return {
      x: lake.x + Math.cos(a) * lake.rx * m,
      z: lake.z + Math.sin(a) * lake.rz * m,
      name: label,
    };
  };
}
// snapPoint đẩy điểm về NÚT đường gần nhất — đồ thị thưa thì nhiều điểm ý định
// cùng rơi vào một node. spreadPoint (chép từ story_ch2.js): nếu node của điểm
// ý định cách đủ xa mọi điểm trong taken thì giữ nguyên; không thì quét xoắn
// ốc vàng quanh điểm ý định và chốt node đầu tiên cách taken tối thiểu minSep.
function spreadPoint(x, z, minSep, taken, K) {
  const sepOf = (c) => {
    let sep = Infinity;
    for (let j = 0; j < taken.length; j++) {
      const d = Math.hypot(c.x - taken[j].x, c.z - taken[j].z);
      if (d < sep) sep = d;
    }
    return sep;
  };
  const first = K.snapPoint(x, z);
  const firstSep = sepOf(first);
  if (firstSep >= minSep) return first;
  const GA = 2.3999632297286; // golden angle (rad)
  let best = first;
  let bestSep = firstSep;
  for (let ring = 1; ring <= 8; ring++) {
    const r = minSep * ring * 1.5;
    const n = 8 + ring * 4;
    for (let i = 0; i < n; i++) {
      const a = GA * (ring * n + i);
      const c = K.snapPoint(x + Math.cos(a) * r, z + Math.sin(a) * r);
      const sep = sepOf(c);
      if (sep >= minSep) return c;
      if (sep > bestSep) { bestSep = sep; best = c; }
    }
  }
  return best;
}
// Đoạn thẳng A→B có cắt hình tròn (C,r) không — dùng cho tầm nhìn nhiệm vụ 44:
// quán hẻm chắn giữa tên canh đường và người nghe lén là an toàn.
function segHitsCircle(ax, az, bx, bz, cx, cz, r) {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz;
  let t = len2 > 0 ? ((cx - ax) * dx + (cz - az) * dz) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const px = ax + dx * t, pz = az + dz * t;
  return Math.hypot(px - cx, pz - cz) < r;
}
// Fisher–Yates: đáp án đúng không nằm cố định ở phương án 1 (DOT2 bài học 2).
function shuffled(list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return out;
}
// SPOTS kiểu khu vực thành phố: pois[key] → LAYOUT[key] → mặc định (chỉ fallback).
function areaSpot(key, dx, dz, label, def) {
  return (city, L) => {
    const a = (city && city.pois && city.pois[key]) || (L && L[key]) || def;
    return { x: a.x + dx, z: a.z + dz, name: label };
  };
}
// Bàn cà phê + ly cà phê trứng (đạo cụ nhiệm vụ 41) — geometry chung, đặt tại (x,y,z).
function cafeTable(K, x, y, z) {
  const g = new K.THREE.Group();
  g.add(cylM(K, 0x8a5a2b, 0.9, 0.06, 0, 0.74, 0));
  g.add(cylM(K, 0x5a3a1b, 0.14, 0.72, 0, 0.37, 0));
  g.add(cylM(K, 0xfff3d6, 0.18, 0.14, 0.2, 0.84, 0.08));
  g.position.set(x, y, z);
  return g;
}

// ------------------------------------------------------------------ chuỗi thoại 42
// Soi sổ đỏ: 3 TRANG × 3 phương án xáo trộn, mỗi trang giấu một lỗi thật (trang 1
// là lỗi gốc: quy hoạch là ĐẤT AO nhưng sổ ghi "đất ở" — gậy cho lô đất mất trắng
// ở nhiệm vụ 45). Soi ra lỗi thật ở ít nhất sodoNeed trang → Tùng Xích chốt vốn:
// CẢ ba phương án góp đều dẫn tới góp 5 triệu — kết truyện không đổi (KICH_BAN_50
// nhiệm vụ 42). Chọn sai trừ sodoPenalty giây; thiếu lỗi thì Tùng Xích quay sang
// khách khác — THUA.
function landAsk(st, def, K) {
  st.asking = true;
  const page = def.params.sodoPages[st.page];
  st.optsNow = shuffled(page.opts);
  K.talk([{ sp: 'Chị Hằng', vi: 'Trang ' + (st.page + 1) + ' — ' + page.title + '. Sổ thì phải nhìn kỹ mới rõ anh ạ.' }], {
    choices: st.optsNow,
    onPick: (c) => landReply(st, def, c, K),
  });
}
function landReply(st, def, c, K) {
  if (!st.asking) return;
  st.asking = false;
  const P = def.params;
  if (c && c.ok) {
    st.found++;
    K.toast('Soi ra một lỗi thật! (' + st.found + '/' + P.sodoPages.length + ')',
      'Found a real error! (' + st.found + '/' + P.sodoPages.length + ')', '#8aff6a');
  } else {
    st.time -= P.sodoPenalty;
    K.toast('Trang này chưa ra lỗi — mất ' + P.sodoPenalty + ' giây. Chị Hằng: "Anh lật trang kế tiếp nhé?"',
      'Nothing on this page — lost ' + P.sodoPenalty + ' seconds. Ms. Hang: "Turn to the next page?"', '#ffd166');
  }
  st.page++;
  if (st.page < P.sodoPages.length) { landAsk(st, def, K); return; }
  if (st.found >= P.sodoNeed) {
    st.foundSodo = true;
    K.toast('Tổng kết: quy hoạch là ĐẤT AO nhưng sổ ghi "đất ở" — lỗi thật đây rồi!',
      'Verdict: the zoning says FISH POND but the title says "residential land" — that\'s the real error!', '#8aff6a');
    landPitch(st, def, K);
  } else {
    K.fail();
  }
}
function landPitch(st, def, K) {
  st.phase = 'invest';
  st.asking = true;
  st.optsNow = shuffled(def.params.pitchOpts);
  K.talk([{
    sp: 'Tùng Xích',
    vi: st.foundSodo
      ? 'Biết anh giỏi soi. Nhưng lỗi là lỗi cái sổ, đất vẫn đẹp — sắp có metro, sắp lên quận. Góp 5 triệu đi anh!'
      : 'Anh soi một hồi cũng chẳng ra gì đâu. Đất này sắp có metro, sắp lên quận — góp 5 triệu đi anh!',
  }], {
    choices: st.optsNow,
    onPick: (c) => landInvest(st, def, c, K),
  });
}
function landInvest(st, def, c, K) {
  if (!st.asking) return;
  st.asking = false;
  const r = (c && c.reply) || { vi: '...', en: '...' };
  K.toast(r.vi, r.en, '#ffd166');
  K.succeed();
}

// ------------------------------------------------------------------ chuỗi thoại 43
// Mỗi lượt chơi chỉ MUA MỘT quà. Tới sạp (cạnh mép, st.at đánh chặn) → lời mời
// mua với 2 lựa chọn xáo trộn. Auth thì vừa lòng; fake/rẻ thì dỗi — dỗi tích luỹ
// vào ch9.sulk (persist giữa các lượt), đủ 3 là CHIA TAY THẬT (ch3.breakup) nhưng
// nhiệm vụ vẫn THÀNH CÔNG: "truyện đi tiếp" (Q3.md nhiệm vụ 43).
function giftAsk(st, def, s, K) {
  st.asking = true;
  st.buy = s;
  st.optsNow = shuffled(def.params.giftOpts);
  K.talk([{ sp: 'Chủ sạp', vi: s.pitch }], {
    choices: st.optsNow,
    onPick: (c) => giftPick(st, def, c, K),
  });
}
function giftPick(st, def, c, K) {
  if (!st.asking) return;
  st.asking = false;
  if (c && c.ok) { giftBuy(st, def, K); return; }
  K.toast('Chưa mua — sạp vẫn đó, beacon vàng vẫn sáng. Nghĩ kỹ rồi quay lại.',
    'Not buying yet — the stall is still there, golden beacon still lit. Think it over, then come back.', '#ffd166');
}
function giftBuy(st, def, K) {
  const s = st.buy;
  const P = def.params;
  const tgt = st.target;
  if (s.kind === 'auth') {
    K.toast('Đúng sở thích! ' + tgt + ' vui rõ mặt — không dỗi, không cằn nhằn.',
      'Right on! ' + tgt + ' is visibly happy — no sulking, no nagging.', '#8aff6a');
    K.succeed([{
      sp: tgt,
      vi: st.forLan
        ? 'Quà đẹp lắm, cảm ơn anh nhé. Sinh nhật này vui hơn hẳn.'
        : 'Auth thật! Đúng món em thích nhất — cảm ơn anh nhé.',
    }]);
    return;
  }
  // fake hoặc rẻ: dỗi tích luỹ
  if (!K.save.ch9) K.save.ch9 = {};
  K.save.ch9.sulk = Math.min(P.sulkMax, (K.save.ch9.sulk || 0) + 1);
  st.sulk = K.save.ch9.sulk;
  K.persist();
  const line = s.kind === 'fake'
    ? tgt + ' lật đáy túi: "Lui Vuiton à anh?" — DỖI (' + st.sulk + '/' + P.sulkMax + ')'
    : tgt + ' nhìn cái túi 80 nghìn, thở dài — DỖI (' + st.sulk + '/' + P.sulkMax + ')';
  const lineEn = s.kind === 'fake'
    ? tgt + ' flips the bag: "Is this a Lui Vuiton?" — SULKS (' + st.sulk + '/' + P.sulkMax + ')'
    : tgt + ' stares at the 80k bag and sighs — SULKS (' + st.sulk + '/' + P.sulkMax + ')';
  K.toast(line, lineEn, '#ff4d6d');
  if (!K.save.ch3) K.save.ch3 = {};
  if (st.sulk >= P.sulkMax && !K.save.ch3.breakup) {
    K.save.ch3.breakup = true;
    K.save.ch3.affection = 0;
    K.persist();
    K.toast('Dỗi đủ ' + P.sulkMax + ' — CHIA TAY THẬT rồi. Nhưng truyện vẫn đi tiếp: quà đã biếu, mai vẫn phải chạy xe.',
      'Three sulks — a real BREAKUP. But the story still moves on: gift given, tomorrow still needs riding.', '#ff4d6d');
  }
  K.succeed([{
    sp: tgt,
    vi: s.kind === 'fake'
      ? (st.forLan ? 'Mình là bạn mà anh nạt bạn thế à? Nhận quà, nhưng mà giận đấy.' : 'Em nhận quà... mà cái mác "Lui Vuiton" này, anh giải thích đi.')
      : (st.forLan ? '80 nghìn cũng là tình cảm... mà tình cảm rẻ quá anh ơi.' : '80 nghìn... anh tiết kiệm quá mức rồi.'),
  }]);
}

export const CHAPTER = {
  id: 9,
  title: 'Chương 9 — Đỉnh nóc kịch trần',
  quote: 'Bên ngoài đổ nát hoang sơ, bên trong nội thất tiện nghi bất ngờ.',
  missions: [
    // ---- 41. Flex ----
    {
      id: 'ch9m41', num: 41, title: 'Flex', type: 'ch9_flex', hoso: false,
      giver: {
        name: 'Béo',
        short: 'Béo',
        where: { vi: 'Quán cà phê góc hồ Gươm', en: 'Coffee corner, Hoan Kiem Lake' },
        objVi: 'Tìm Béo — quán cà phê góc hồ Gươm (Q để nói chuyện)',
        objEn: 'Find Beo — the coffee corner on Hoan Kiem Lake (press Q to talk)',
        spot: 'dangphay',
      },
      intro: [
        { sp: 'Béo', vi: 'Anh Minh! Muốn thành người có số trên Phây thì phải đăng đúng lúc, đúng chỗ đấy.' },
        { sp: 'Béo', vi: 'Quanh hồ Gươm này có ba góc "giờ vàng". Vòng sáng nào xanh là bấm đăng ngay kẻo mất.' },
        { sp: 'Béo', vi: 'Mà vào vòng lúc chưa xanh là flex quá tay — hội bóc phốt nó soi từng cú chụp ảnh luôn.' },
        { sp: 'Minh', vi: 'Ba góc, ba bài, đúng giờ. Thế thì nhỉnh đúng không?' },
        { sp: 'Béo', vi: 'Chuẩn! Ba bài tốt là xong. Bị bóc ba lần thì anh khỏi cần đăng nữa.' },
      ],
      objective: {
        vi: 'Đăng 3 bài quanh hồ Gươm: tới vòng sáng đang chỉ, VÀO VÒNG đúng lúc beacon XANH để đăng. Vào vòng lúc chưa xanh là bị bóc. Tốt 3/3 thì thắng; bị bóc 3 lần là thua. Beacon xanh = giờ vàng đang mở.',
        en: 'Post 3 photos around Hoan Kiem Lake: reach the marked ring and step in exactly while the beacon is GREEN. Entering before green gets you exposed. 3 good posts win; 3 exposures lose. A green beacon means the golden window is open.',
      },
      params: { good: 3, bust: 3, spotR: 6, greenLo: 0.7, wave: 1.0, sep: 45, angles: [0.35, 2.444, 4.538] },
      success: [
        { sp: 'Béo', vi: 'Ba bài, ba lượt lên xu hướng! Cả hồ Gươm này không ai không biết mặt Minh.' },
        { sp: 'Minh', vi: 'Đỉnh nóc kịch trần anh ạ!' },
      ],
      fail: [
        { sp: '', vi: 'Bị bóc hội đồng ba lần liên tiếp — Minh vừa xoá app Phây giữa lúc đang hot.' },
      ],
      joke: 'Flex ly cà phê trứng 80k. "Hôm qua anh còn nợ tôi 20k."',
      captions: [
        CAP('Cuộc sống đơn giản: một ly cà phê, một chiếc Wave LED, một trái tim ☕', '@anh_xeom2', 'trả 20k đi rồi đơn giản'),
        CAP('Đỉnh nóc kịch trần bay phấp phới 🚀', '@baTu_nuocche', 'trần nhà mày dột'),
        CAP('Không cần nhiều tiền. Chỉ cần nhiều... like.', '@lan_shop', 'like nhưng không tin'),
      ],
    },
    // ---- 42. Đất nền ven đô ----
    {
      id: 'ch9m42', num: 42, title: 'Đất nền ven đô', type: 'ch9_land', hoso: false,
      giver: {
        name: 'Tùng Xích',
        short: 'Tùng Xích',
        where: { vi: 'Lễ mở bán đất nền ven đô', en: 'Suburban land-plot sales opening' },
        objVi: 'Tìm Tùng Xích — lễ mở bán đất nền ven đô (Q để nói chuyện)',
        objEn: 'Find Tung Xich — the suburban land-plot sales opening (press Q to talk)',
        spot: 'bandatsodo',
      },
      intro: [
        { sp: 'Tùng Xích', vi: 'Anh Minh! Chiều nay có lễ mở bán đất nền ven đô — lô góc sắp có metro, giá gốc chủ đầu tư, nhanh tay mới còn.' },
        { sp: 'Tùng Xích', vi: 'Trong đó đông lắm anh. Chen xuống tới bàn chị Hằng Sổ Đỏ, sổ đỏ từng lô có hết, soi tha hồ.' },
        { sp: 'Minh', vi: 'Đông mà ví em mới góp được một suất...' },
        { sp: 'Tùng Xích', vi: 'Một suất cũng góp được! Tấp xe ven lề rồi chen BỘ vô — đám đông đông lắm, bàn chị Hằng nằm sâu trong lễ mở bán.' },
      ],
      objective: {
        vi: 'Tấp xe ven lề, chen BỘ qua đám đông tới bàn chị Hằng Sổ Đỏ (ngồi trên xe là không chen nổi), rồi soi 3 trang sổ đỏ — tìm được lỗi thật ở ít nhất 2/3 trang. Chọn sai mỗi câu mất 10 giây; thiếu lỗi thì Tùng Xích quay sang khách khác — thua. Soi đủ thì Tùng Xích chốt vốn 5 triệu: chọn câu trả lời nào cũng kết bằng một cú góp. Hết 150 giây mà chưa tới bàn được cũng là hết suất — thua.',
        en: 'Park up and push through the crowd on FOOT to Ms. Hang\'s title table (on a scooter you cannot shove through), then inspect the 3 title pages — spot real errors on at least 2 of the 3. Every wrong pick costs 10 seconds; find too few errors and Tung Xich walks to the next customer — you lose. Find enough and he closes Minh\'s 5-million investment: every reply ends in a stake. Missing the 150-second window before reaching the table also loses the slot.',
      },
      params: {
        time: 150, tableR: 3.5, crowd: 12, sep: 5, scripters: 3,
        sodoNeed: 2, sodoPenalty: 10,
        sodoPages: [
          { title: 'trang quy hoạch', opts: [
            { vi: 'Chỉ vào dòng quy hoạch: "Quy hoạch là đất ao, sao sổ ghi đất ở?"', ok: true },
            { vi: 'Soi trang bìa, khen con dấu đỏ đẹp', ok: false },
            { vi: 'Lật sổ thật nhanh cho kịp giờ', ok: false },
          ] },
          { title: 'trang số thửa', opts: [
            { vi: 'Số thửa trên sổ không khớp số trong biên bản mở bán', ok: true },
            { vi: 'Ngửi trang giấy để biết sổ mới tinh', ok: false },
            { vi: 'Soi con dấu thấy mực hơi mờ', ok: false },
          ] },
          { title: 'trang bản đồ', opts: [
            { vi: 'Ranh lô đất đè lên mép ao cá trên bản đồ quy hoạch', ok: true },
            { vi: 'Khen bản đồ vẽ nên đẹp quá', ok: false },
            { vi: 'Gấp nhanh bản đồ khỏi phải xem', ok: false },
          ] },
        ],
        pitchOpts: [
          { vi: 'Góp! Em ký ngay cho nhanh.', reply: { vi: 'Minh ký cái rẹt. 5 triệu ra đi, Tùng Xích bắt tay cái rầm.', en: 'Minh signs. 5 million changes hands, Tung Xich shakes his hand hard.' } },
          { vi: 'Em cần suy nghĩ thêm đã anh.', reply: { vi: 'Tùng Xích: "Suy nghĩ gì nữa, lô này người ta giữ chưa được một tiếng!" — nghĩ xong thì suất đã thuộc tên Minh.', en: 'Tung Xich: "What\'s there to think about, this plot has been held for barely an hour!" — by the time he thinks, the slot is under Minh\'s name.' } },
          { vi: 'Em không góp đâu, tiền em còn việc khác.', reply: { vi: 'Tùng Xích: "5 triệu anh em góp chung, coi như đi chơi!" — tay Minh đã cầm bút tự bao giờ.', en: 'Tung Xich: "5 million, we chip in together — consider it a night out!" — somehow Minh\'s hand is already holding the pen.' } },
        ],
      },
      success: [
        { sp: 'Tùng Xích', vi: 'Ký xong suất đất rồi anh Minh! Sắp có metro, sắp lên quận — từ mai anh gọi khách tới mua đất nhé.' },
        { sp: 'Minh', vi: 'Hy vọng sổ đỏ không "hồng" — 5 triệu này là em nhịn ba tháng ăn sáng đấy.' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ, hết suất — hoặc soi sổ không ra lỗi, Tùng Xích quay sang khách kế bên. Chị Hằng đóng sổ cái "kít" một tiếng; Tùng Xích: "Hôm sau có lô khác nhé anh." Không có lô nào cả.' },
      ],
      joke: '"Toàn khách thật em ạ." Một khách thật đang đọc nhầm kịch bản: "Ôi đất đẹp quá... (lật trang) ...cười to."',
      captions: [
        CAP2('Chính thức thành chủ đất 🏡 sắp có metro, sắp lên quận',
          { user: '@hang_sodo', text: 'sổ đỏ trao tay 🙏' },
          { user: '@baTu_nuocche', text: 'sắp có là chưa có cháu ạ' }),
        CAP('Đầu tư thông minh: mua đất trước khi có... đất.', '@tungxich_official', 'anh em mình phát tài 🤝'),
        CAP('Sổ đỏ hơi hồng nhưng tâm hồn đỏ.', '@lan_shop', 'anh đừng mua 😭'),
      ],
    },
    // ---- 43. Sinh nhật người thương ----
    {
      id: 'ch9m43', num: 43, title: 'Sinh nhật người thương', type: 'ch9_gift', hoso: false,
      giver: {
        name: 'Béo',
        short: 'Béo',
        where: { vi: 'Khu quà sinh nhật, phố cổ', en: 'Birthday gift stalls, Old Quarter' },
        objVi: 'Tìm Béo — khu quà sinh nhật, phố cổ (Q để nói chuyện)',
        objEn: 'Find Beo — the birthday gift stalls, Old Quarter (press Q to talk)',
        spot: 'chuabinh',
      },
      intro: [
        { sp: 'Béo', vi: 'Anh Minh! Sinh nhật người thương rồi — tôi làm đầu mối, sở thích nắm rõ như lòng bàn tay: mê túi hiệu.' },
        { sp: 'Béo', vi: 'Quanh đây có ba sạp: hàng auth chuẩn 8 triệu, "fake 1" 300 nghìn, với túi rẻ 80 nghìn. Beacon vàng chỉ cả ba.' },
        { sp: 'Minh', vi: '"Fake 1" nghĩa là giả 100% đúng không?' },
        { sp: 'Béo', vi: 'Nghĩa là mác "Lui Vuiton" đấy. Auth thì chuẩn không cần chỉnh; fake hay rẻ là người ta dỗi đó.' },
        { sp: 'Béo', vi: 'Dỗi ba lần là chia tay như chơi — với cả chuyện cũ nữa, dỗi tích luỹ hết đó. Nhanh lên, 180 giây thôi.' },
      ],
      objective: {
        vi: 'Mua quà sinh nhật ở một trong ba sạp: auth 8 triệu, "fake 1" 300 nghìn, rẻ 80 nghìn. Tới sạp nào sạp đó mở lời; mua auth là vừa lòng, fake hoặc rẻ là dỗi — dỗi tích luỹ vào save (ch9.sulk), đủ 3 là chia tay thật nhưng truyện vẫn đi tiếp. Hết 180 giây là sinh nhật trôi qua — coi như thua.',
        en: 'Buy a birthday gift at one of three stalls: authentic 8 million, "fake 1" 300k, or cheap 80k. Reaching a stall opens its deal; authentic pleases, fake or cheap sulks — sulks accumulate in the save (ch9.sulk), three of them break up for real but the story still moves on. Letting the 180 seconds run out means the birthday passes — you lose.',
      },
      params: {
        time: 180, stallR: 3.5, sulkMax: 3, sep: 26,
        stalls: [
          { kind: 'auth', price: '8.000.000đ', col: 0xffd166, pitch: 'Túi hàng auth chính hãng — từng đường kim mũi chỉ, phiếu bảo hành đầy đủ!' },
          { kind: 'fake', price: '300.000đ', col: 0xc0c0c0, pitch: 'Túi "fake 1" bản cao nhất thị trường — mác đầy đủ, soi không bể đâu!' },
          { kind: 're', price: '80.000đ', col: 0x9aa0a6, pitch: 'Túi rẻ nhất hôm nay! 80 nghìn, giá nào cũng bán, mua hai tính một!' },
        ],
        giftOpts: [
          { vi: 'Mua ngay!', ok: true },
          { vi: 'Để tôi suy nghĩ đã', ok: false },
        ],
      },
      success: [
        { sp: '', vi: 'Quà đã tới tay người nhận — dư âm vui hay dỗi là tại cú chọn của anh.' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ — sinh nhật trôi qua, quà không mua, tin nhắn không trả lời. Béo: "Chơi kiểu gì vậy anh?"' },
      ],
      joke: 'mua túi "fake 1". Người thương lật đáy túi: "Lui Vuiton à anh?"',
      captions: [
        CAP('Tặng em chiếc túi hiệu nhân ngày sinh nhật 👜❤️', '@nguoithuong', 'Lui Vuiton 🙂 (dỗi lần 1/3)'),
        CAP('Món quà không quan trọng, quan trọng là tấm lòng.', '@nguoithuong', 'tấm lòng cũng fake à anh'),
        CAP('Hàng hiệu, chuẩn auth, bao check.', '@nguoithuong', 'check rồi 🙂'),
      ],
    },
    // ---- 44. Người phản bội ----
    {
      id: 'ch9m44', num: 44, title: 'Người phản bội', type: 'ch9_listen', hoso: false,
      giver: {
        name: 'Lan',
        short: 'Lan',
        where: { vi: 'Quán nước gần quán hẻm, phố cổ', en: 'Tea stand near the alley eatery, Old Quarter' },
        objVi: 'Tìm Lan — quán nước gần quán hẻm, phố cổ (Q để nói chuyện)',
        objEn: 'Find Lan — the tea stand near the alley eatery, Old Quarter (press Q to talk)',
        spot: 'nghelo',
      },
      intro: [
        { sp: 'Lan', vi: 'Anh Minh, em nghi Tùng Xích có gì đó với cái lô đất ven đô. Chị Hằng bên sổ đỏ sắp chuyển tiền cho ổng rồi.' },
        { sp: 'Lan', vi: 'Ổng hay ra quán hẻm gọi điện lắm. Anh đi bộ tới gần, nấp sau quán nghe hộ em một cuộc.' },
        { sp: 'Minh', vi: 'Nghe lén là phạm luật đó.' },
        { sp: 'Lan', vi: 'Anh đi bộ đấy — lên xe là máy nổ to tiếng là toang. Quanh quán có hai đứa canh đường, bị nhìn thấy ba lần là anh khỏi cần nghe nữa.' },
      ],
      objective: {
        vi: 'Đi BỘ tới quán hẻm, nấp sau quán để nghe lén cuộc gọi của Tùng Xích: đứng trong bán kính 2.5 m đủ 4 giây, quán chắn giữa tên canh đường và mình là an toàn. lên xe máy là máy to tiếng — không nghe được. Bị tên canh đường nhìn thấy 3 lần là thua; hết 150 giây là thua.',
        en: 'Walk to the alley eatery and hide behind it to eavesdrop on Tung Xich\'s call: stand within 2.5 m for 4 solid seconds — the stall blocks the lookouts\' sight when you stay behind it. On a scooter the engine is too loud — no eavesdropping. Three sightings by the lookouts and you lose; 150 seconds running out and you lose.',
      },
      params: {
        time: 150, eaveR: 2.5, holdNeed: 4, seeMax: 3, visionR: 14, halfFov: 0.6, spotCool: 6, stallR: 5, patrolSpd: 2.2,
      },
      success: [
        { sp: 'Lan', vi: 'Giờ em mới hiểu câu "em bảo rồi mà" ấy anh. Thôi, mai mốt cách xa mấy cái bàn mở bán đó ra.' },
      ],
      fail: [
        { sp: 'Lan', vi: 'Thôi bỏ đi anh — để khi khác. Mà biết đâu khi khác lại càng xa.' },
      ],
      joke: '"Anh em mình cứ phải sống tử tế"... rồi bấm chuyển khoản.',
      captions: [
        CAP('Tin người là đẹp. Tin người trên mạng là ngu. Tôi vừa đẹp vừa ngu.', '@tungxich_official', '(đã chặn bạn)'),
        CAP('Anh em tốt là anh em không có số tài khoản của nhau.', '@beo_tahien', 'tao không có tiền nên tao tốt'),
        CAP("Hôm nay mới hiểu chữ 'tử tế' có hai nghĩa.", '@lan_shop', 'em bảo rồi mà 😢'),
      ],
    },
    // ---- 45. Mất trắng ----
    {
      id: 'ch9m45', num: 45, title: 'Mất trắng', type: 'ch9_ruin', hoso: false,
      giver: {
        name: 'Béo',
        short: 'Béo',
        where: { vi: 'Lô đất ven đô — chỗ Tùng Xích mở bán', en: 'The suburban plot — where Tung Xich held the sales opening' },
        objVi: 'Tìm Béo — lô đất ven đô (Q để nói chuyện)',
        objEn: 'Find Beo — the suburban plot (press Q to talk)',
        spot: 'lodat',
      },
      intro: [
        { sp: 'Béo', vi: 'Anh Minh! Lô đất của Tùng Xích kìa... mà sao lại là một cái AO CÁ?!' },
        { sp: 'Minh', vi: 'Giữa ao còn cắm biển "SẮP CÓ METRO" nữa. Suất đất, sổ đỏ, cả 5 triệu của em — nằm hết dưới ao rồi.' },
        { sp: 'Béo', vi: 'Không chỉ 5 triệu của anh! Tiền quán, tiền em, cả cái xe em mới thế chấp — tụi em gói hết vào đây.' },
        { sp: 'Béo', vi: 'Điện thoại reo liên tục. Nhưng anh chỉ kịp chạy cứu MỘT thứ trước khi mọi thứ sập: quán nước, cái xe, hay tình bạn với Lan.' },
        { sp: 'Béo', vi: 'Cứu được cái nào thì cái đó còn — mà không cứu kịp gì hết thì mất trắng, anh ơi.' },
      ],
      objective: {
        vi: 'Lô đất là ao cá. Ba thứ cần cứu nằm ở BA NƠI trong phố cổ — quán nước, cái xe (đang bị thế chấp), tình bạn với Lan — chỉ đủ giờ cho MỘT. Chạm beacon nào là cứu được điểm đó, hai điểm còn lại mất trắng; lựa chọn ghi vào save (ch9.saved) và ảnh hưởng chương 10. Hết 120 giây mà chưa cứu được gì là MẤT TRẮNG — thua.',
        en: 'The plot is a fish pond. The three things to save lie in THREE spots across the Old Quarter — the drinks stand, the scooter (being repossessed), your friendship with Lan — there is time for only ONE. Reaching a beacon saves it, the other two are lost for good; the choice is written to the save (ch9.saved) and affects chapter 10. Saving nothing before the 120 seconds run out means losing everything — you lose.',
      },
      params: { time: 120, reachR: 6, pondR: 24 },
      success: [
        { sp: 'Béo', vi: 'Còn người còn của — nhưng cái nịt của em thì hết thật rồi anh.' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ — lô đất là ao cá, suất đất là chuyện cười. Quán, xe, tình bạn: MẤT TRẮNG cả ba.' },
      ],
      joke: 'cứ làm đi, rồi còn... cái nịt. Mà cái nịt cũng đang thế chấp.',
      captions: [
        CAP('Chủ đất có view hồ. Hồ có cá. Cá có metro.', '@hang_sodo', '(tài khoản không còn tồn tại)'),
        CAP('Còn đúng cái nịt. Cái nịt cũng đang thế chấp.', '@daica_hangbac', 'nợ anh 500 triệu nhé em'),
        CAP('Sắp có metro. Sắp có tiền. Sắp có... gì nữa nhỉ.', '@baTu_nuocche', 'sắp có trà, ra đây bà rót'),
      ],
    },
  ],
};

export const SPOTS = {
  // Góc hồ Gươm nơi Béo chờ — bán kính 1.22 cùng hệ với 'holuom', góc 1.35 rad
  // (tránh các góc spot đã dùng của chương 2 và 'nhadahang').
  dangphay: lakeRing(1.35, 'góc hồ Gươm'),
  // Lễ mở bán ven đô — rìa khu đô thị mới (pois.modern {x:690,z:700}), lệch về
  // phía tây nam để tránh lõi khu; bàn bán nằm sâu hơn ~30 m so với điểm gặp.
  bandatsodo: areaSpot('modern', -40, -20, 'lễ mở bán đất nền ven đô', { x: 690, z: 700 }),
  // Khu quà sinh nhật — rìa đông nam phố cổ (pois.oqCenter {x:599,z:-339}),
  // ba sạp quà rải quanh điểm gặp của Béo.
  chuabinh: areaSpot('oqCenter', 100, -30, 'khu quà sinh nhật', { x: 599, z: -339 }),
  // Quán hẻm nơi Tùng Xích gọi điện — tây nam phố cổ (pois.oqCenter {x:599,z:-339}),
  // quán nằm sâu hơn ~34 m so với điểm gặp của Lan.
  nghelo: areaSpot('oqCenter', -80, 60, 'quán hẻm', { x: 599, z: -339 }),
  // Lô đất "view hồ" hóa ra là ao cá — rìa đông khu đô thị mới
  // (pois.modern {x:690,z:700}), trong dải đất san lấp, cách lõi ~90 m.
  // Offset (90,0) rơi ĐÚNG nút đường trống (780,700); offset cũ (30,80) snap về
  // nút (780,760) nằm TRONG collider tòa nhà (probe bản đồ thật) — điểm meet
  // phải đứng trên đường trống.
  lodat: areaSpot('modern', 90, 0, 'lô đất ven đô', { x: 690, z: 700 }),
};

// Lời thoại thành công của nhiệm vụ 45, theo thứ đã cứu được
function rescuePre(kind) {
  if (kind === 'quan') {
    return [{ sp: 'Béo', vi: 'Quán còn nguyên! Bộ bàn ghế, ấm trà, với cả chỗ ngồi quen của tụi mình — còn hai thứ kia thì... thôi, không dám nghĩ.' }];
  }
  if (kind === 'xe') {
    return [{ sp: 'Béo', vi: 'Cái xe còn nguyên — chưa kịp bị siết! Anh nhanh hơn cả mấy cuộc gọi nhỡ đó.' }];
  }
  return [{ sp: 'Lan', vi: 'Anh tới trước cả tin nhắn cuối của em. Được rồi — tình bạn này tụi mình giữ nhé.' }];
}

export const TYPES = {
  // ---- 41. Flex — đăng bài quanh hồ đúng "giờ vàng", sai nhịp là bị bóc ----
  ch9_flex: {
    init(st, def, spot, K) {
      const P = def.params;
      st.mine = [];
      st.good = 0; st.bust = 0; st.i = 0; st.inside = false;
      st.phase = -Math.PI / 2; // bắt đầu từ đáy sóng: giờ vàng sẽ mở dần
      st.wasGreen = null; st.lastI = -1; st.hintT = -99;
      const lake = lakeOf(K);
      const taken = [{ x: spot.x, z: spot.z }];
      st.spots = P.angles.map((a) => {
        const d = K.dryPoint(lake.x + Math.cos(a) * lake.rx * 1.22, lake.z + Math.sin(a) * lake.rz * 1.22);
        const p = spreadPoint(d.x, d.z, P.sep, taken, K);
        taken.push(p);
        return p;
      });
      for (const p of st.spots) {
        placeMine(st, K, cafeTable(K, p.x, groundAt(K, p.x, p.z), p.z));
      }
      K.setBeacon([{ x: st.spots[0].x, z: st.spots[0].z, color: 0x9aa0a6, h: 2.2 }]);
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      const P = def.params;
      st.phase += h * P.wave;
      const timing = (Math.sin(st.phase) + 1) / 2;
      const green = timing >= P.greenLo;
      if (green && st.wasGreen === false && st.t - st.hintT > 4) {
        st.hintT = st.t;
        K.toast('Giờ vàng mở — vòng sáng xanh rồi!', 'Golden window is open — the ring turned green!', '#8aff6a');
      }
      if (green !== st.wasGreen || st.i !== st.lastI) {
        st.wasGreen = green; st.lastI = st.i;
        K.setBeacon([{ x: st.spots[st.i].x, z: st.spots[st.i].z, color: green ? K.KIT.uiGreen : 0x9aa0a6, h: 2.2 }]);
      }
      const p = st.spots[st.i];
      const inside = K.dist(p.x, p.z) <= P.spotR;
      if (inside && !st.inside) {
        st.inside = true;
        if (green) {
          st.good++;
          K.toast('Đăng đúng lúc, đúng chỗ! (' + st.good + '/' + P.good + ')',
            'Posted at the golden moment! (' + st.good + '/' + P.good + ')', '#8aff6a');
          if (st.good >= P.good) { K.succeed(); return; }
        } else {
          st.bust++;
          K.toast('Vào vòng lúc chưa xanh — flex quá tay, bị bóc! (' + st.bust + '/' + P.bust + ')',
            'Stepped in before green — over-flexed, exposed! (' + st.bust + '/' + P.bust + ')', '#ff4d6d');
          if (st.bust >= P.bust) { K.fail(); return; }
        }
        st.i = (st.i + 1) % st.spots.length;
      } else if (!inside) {
        st.inside = false;
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const timing = (Math.sin(st.phase) + 1) / 2;
      const green = timing >= P.greenLo;
      const head = en
        ? (green ? 'POST NOW!' : 'wait for the golden window...')
        : (green ? 'ĐÚNG LÚC — VÀO VÒNG!' : 'chờ giờ vàng…');
      const tail = en
        ? ' · good ' + st.good + '/' + P.good + ' · exposed ' + st.bust + '/' + P.bust
        : ' · tốt ' + st.good + '/' + P.good + ' · bị bóc ' + st.bust + '/' + P.bust;
      return { prog: head + tail, bar: timing };
    },
    end(st, def, K) {
      clearMine(st);
    },
  },
  // ---- 42. Đất nền ven đô — chen đám đông tới bàn, soi sổ đỏ, vẫn góp vốn ----
  ch9_land: {
    init(st, def, spot, K) {
      const P = def.params;
      st.mine = [];
      st.phase = 'crowd';
      st.time = P.time;
      st.foundSodo = false;
      st.found = 0; st.page = 0;
      st.npcCool = -99;
      st.parkT = -99; // throttle toast "phải xuống xe"
      st.asking = false;
      // Tùng Xích đứng chờ ở điểm gặp (NPC geometry mới → K.addProp cho khung dọn)
      st.tung = { x: spot.x + 1.5, z: spot.z + 1.0 };
      K.addProp(K.makeNpc(0x3fa34d, null), st.tung.x, st.tung.z);
      // Bàn bán + băng rôn + sổ đỏ: sâu hơn spot ~30 m, ép lên đất khô rồi SNAP
      // về nút đường — đích phải tới được bằng đường thật (city test).
      const dp = K.dryPoint(spot.x + 30, spot.z + 22);
      const t = K.snapPoint(dp.x, dp.z);
      st.table = t;
      const tg = new K.THREE.Group();
      tg.add(blk(K, 0x8a5a2b, 3.2, 0.12, 1.1, 0, 0.78, 0));        // mặt bàn
      tg.add(blk(K, 0x5a3a1b, 0.14, 0.78, 0.9, -1.4, 0.39, 0));    // chân trái
      tg.add(blk(K, 0x5a3a1b, 0.14, 0.78, 0.9, 1.4, 0.39, 0));     // chân phải
      tg.add(blk(K, 0xc22b3f, 0.4, 0.05, 0.3, -0.6, 0.87, 0.2));   // sổ đỏ
      tg.add(blk(K, 0x5a3a1b, 0.1, 2.2, 0.1, -2.4, 1.1, -1.3));    // cột băng rôn
      tg.add(blk(K, 0x5a3a1b, 0.1, 2.2, 0.1, 2.4, 1.1, -1.3));
      tg.add(blk(K, 0xc22b3f, 5.0, 1.6, 0.06, 0, 2.4, -1.3));      // băng rôn
      tg.position.set(t.x, groundAt(K, t.x, t.z), t.z);
      placeMine(st, K, tg);
      // Chị Hằng Sổ Đỏ ngồi sau bàn
      st.hang = { x: t.x, z: t.z - 1.5 };
      K.addProp(K.makeNpc(0xe75480, null), st.hang.x, st.hang.z);
      K.setBeacon([{ x: t.x, z: t.z, color: K.KIT.uiGold, h: 2.4 }]);
      // Đám đông: NPC rải quanh bàn (minSep P.sep, tránh điểm đã chiếm), 3 người cầm
      // "kịch bản" — tờ giấy trắng đặt cạnh, chạm phải thì ra toast gag.
      const taken = [
        { x: spot.x, z: spot.z }, st.tung, { x: t.x, z: t.z }, st.hang,
      ];
      const cols = [0x4d96ff, 0xffb84d, 0x9b5de5, 0x00c2a8, 0xff7b9c, 0x6bd5ff];
      const GA = 2.3999632297286;
      st.crowd = [];
      for (let i = 0; i < P.crowd; i++) {
        const a = GA * i + 0.7;
        const r = 7 + (i % 3) * 6;
        const c = spreadPoint(t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, P.sep, taken, K);
        taken.push(c);
        K.addProp(K.makeNpc(cols[i % cols.length], null), c.x, c.z);
        const script = i < P.scripters;
        st.crowd.push({ x: c.x, z: c.z, script });
        if (script) {
          placeMine(st, K, blk(K, 0xf5f0e6, 0.34, 0.02, 0.44,
            c.x + 0.4, groundAt(K, c.x, c.z) + 1.02, c.z + 0.1));
        }
      }
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      if (st.asking) return; // thoại đang mở: đồng hồ đứng
      const P = def.params;
      st.time -= h;
      if (st.time <= 0) { st.time = 0; K.fail(); return; }
      if (st.phase !== 'crowd') return;
      // Chen đám đông: sát nhau là có toast gag TRỪ GIỜ — đám đông là cản trở thật
      let near = null, nd = 2.2;
      for (const c of st.crowd) {
        const d = Math.hypot(c.x - K.px(), c.z - K.pz());
        if (d < nd) { nd = d; near = c; }
      }
      if (near && st.t - st.npcCool > 2.5) {
        st.npcCool = st.t;
        const pen = near.script ? 3 : 2;
        st.time -= pen;
        if (near.script) {
          K.toast('Có khách thật đang đọc nhầm kịch bản: "Ôi đất đẹp quá... (lật trang) ...cười to." — chen qua mất ' + pen + ' giây.',
            'A real customer is reading the wrong script: "What a beautiful plot... (flips page) ...laughs out loud." — pushing past costs ' + pen + 's.', '#ffd166');
        } else {
          K.toast('Đám đông chen chật kín — đẩy lối ra được, nhưng mất ' + pen + ' giây.',
            'The crowd is packed tight — you squeeze through, but it costs ' + pen + 's.', '#ffd166');
        }
      }
      if (K.dist(st.table.x, st.table.z) <= P.tableR) {
        if (!K.onScooter()) {
          st.phase = 'sodo';
          K.toast('Tới bàn chị Hằng Sổ Đỏ rồi — bắt đầu soi sổ.',
            'Reached Ms. Hang\'s title table — start inspecting.', '#8aff6a');
          landAsk(st, def, K);
        } else if (st.t - st.parkT > 4) {
          st.parkT = st.t;
          K.toast('Ngồi trên xe thì chen không nổi — tấp lề, xuống xe rồi chen bộ tiếp.',
            'On a scooter you can\'t push through — park up, get off, and push on foot.', '#ffd166');
        }
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const t = Math.max(0, Math.ceil(st.time));
      const where = en
        ? (st.phase === 'crowd' ? 'Push through the crowd to Ms. Hang\'s table'
          : st.phase === 'sodo' ? 'Inspect the land title — find the real error'
            : 'Tung Xich is closing the investment')
        : (st.phase === 'crowd' ? 'Chen đám đông tới bàn chị Hằng'
          : st.phase === 'sodo' ? 'Soi sổ đỏ — tìm lỗi thật'
            : 'Tùng Xích đang chốt vốn');
      const tail = en
        ? ' · ' + t + 's left · errors found ' + st.found + '/' + P.sodoPages.length
        : ' · ' + t + ' giây · lỗi đã soi ra ' + st.found + '/' + P.sodoPages.length;
      return { prog: where + tail, bar: Math.max(0, st.time / P.time) };
    },
    key(e, st, def, K) {
      if (!st.asking) return false;
      const n = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1;
      if (n < 0 || !st.optsNow || !st.optsNow[n]) return false;
      if (st.phase === 'sodo') landReply(st, def, st.optsNow[n], K);
      else landInvest(st, def, st.optsNow[n], K);
      return true;
    },
    end(st, def, K) {
      clearMine(st);
    },
  },
  // ---- 43. Sinh nhật người thương — một quà mỗi lượt, dỗi tích luỹ ----
  ch9_gift: {
    init(st, def, spot, K) {
      const P = def.params;
      st.mine = [];
      st.time = P.time;
      st.asking = false;
      st.at = -1; // sạp người chơi đang đứng (−1 = không sạp nào)
      st.sulk = (K.save && K.save.ch9 && K.save.ch9.sulk) || 0;
      // Người nhận: còn yêu (ch3.love) thì là người thương; đã chia tay (nhiệm
      // vụ 15) hoặc chưa rõ thì quà biếu Lan. Intro của khung là TĨNH (chạy trước
      // init) nên tên người nhận phải tiết lộ qua toast/hud ở đây.
      const sv = (K.save && K.save.ch3) || {};
      st.target = (!sv.breakup && sv.love && sv.love.name) ? sv.love.name : 'Lan';
      st.forLan = st.target === 'Lan';
      K.toast(st.forLan
        ? 'Chuyện tình cảm đã chấm — hôm nay sinh nhật LAN: quà biếu Lan.'
        : 'Hôm nay sinh nhật ' + st.target + ' — mua quà ở các sạp vàng.',
      st.forLan
        ? 'That romance is over — today is LAN\'s birthday: a gift for her.'
        : 'Today is ' + st.target + '\'s birthday — buy a gift at the golden stalls.', '#ffd166');
      // Béo đầu mối đứng chờ ở điểm gặp (NPC geometry mới → K.addProp cho khung dọn)
      st.beo = { x: spot.x + 1.5, z: spot.z - 1.0 };
      K.addProp(K.makeNpc(0xffb84d, null), st.beo.x, st.beo.z);
      // Ba sạp quà rải quanh điểm gặp (minSep P.sep, tránh điểm đã chiếm):
      // mặt bàn + biển bảng màu + chiếc túi đặt trên bàn + chủ sạp đứng sau.
      const taken = [{ x: spot.x, z: spot.z }, st.beo];
      const GA = 2.3999632297286;
      const sellCols = [0xe07b39, 0xc084fc, 0x7a8a99];
      st.stalls = P.stalls.map((s, i) => {
        const a = GA * i + 0.4;
        const r = 16 + i * 9;
        const p = spreadPoint(spot.x + Math.cos(a) * r, spot.z + Math.sin(a) * r, P.sep, taken, K);
        taken.push(p);
        const g = new K.THREE.Group();
        g.add(blk(K, 0x8a5a2b, 1.7, 0.1, 0.9, 0, 0.76, 0));        // mặt bàn
        g.add(blk(K, 0x5a3a1b, 0.12, 0.76, 0.8, -0.65, 0.38, 0));  // chân trái
        g.add(blk(K, 0x5a3a1b, 0.12, 0.76, 0.8, 0.65, 0.38, 0));   // chân phải
        g.add(blk(K, 0x5a3a1b, 0.08, 1.9, 0.08, 0, 0.95, -0.55));  // cột biển
        g.add(blk(K, s.col, 1.5, 0.7, 0.05, 0, 1.75, -0.55));      // biển bảng
        g.add(sphM(K, s.kind === 'auth' ? 0xe75480 : s.kind === 'fake' ? 0xc084fc : 0x9aa0a6, 0.5, 0.3, 0.95, 0.1)); // túi
        g.position.set(p.x, groundAt(K, p.x, p.z), p.z);
        placeMine(st, K, g);
        const sl = { x: p.x - 0.2, z: p.z - 1.3 };
        K.addProp(K.makeNpc(sellCols[i % sellCols.length], null), sl.x, sl.z);
        return { x: p.x, z: p.z, kind: s.kind, price: s.price, pitch: s.pitch, told: false };
      });
      K.setBeacon(st.stalls.map((s) => ({ x: s.x, z: s.z, color: K.KIT.uiGold, h: 2.2 })));
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      if (st.asking) return; // thoại đang mở: đồng hồ đứng
      const P = def.params;
      st.time -= h;
      if (st.time <= 0) { st.time = 0; K.fail(); return; }
      // Cạnh mép: vào sạp thì mở lời mời; ra khỏi bán kính thì cho vào lại được
      let at = -1;
      for (let i = 0; i < st.stalls.length; i++) {
        if (K.dist(st.stalls[i].x, st.stalls[i].z) <= P.stallR) { at = i; break; }
      }
      if (at >= 0 && at !== st.at) {
        st.at = at;
        const s = st.stalls[at];
        if (!s.told) {
          s.told = true;
          K.toast('Sạp ' + (at + 1) + ' — ' + s.price + ': ' + s.pitch,
            'Stall ' + (at + 1) + ' — ' + s.price + ': ' + s.pitch, '#ffd166');
        }
        giftAsk(st, def, s, K);
      } else if (at < 0) {
        st.at = -1;
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const t = Math.max(0, Math.ceil(st.time));
      const head = en
        ? 'Gift for ' + st.target + ' · sulk ' + (st.sulk || 0) + '/' + P.sulkMax
        : 'Quà cho ' + st.target + ' · dỗi ' + (st.sulk || 0) + '/' + P.sulkMax;
      return { prog: head + ' · ' + t + 's', bar: Math.max(0, st.time / P.time) };
    },
    key(e, st, def, K) {
      if (!st.asking) return false;
      const n = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1;
      if (n < 0 || !st.optsNow || !st.optsNow[n]) return false;
      giftPick(st, def, st.optsNow[n], K);
      return true;
    },
    end(st, def, K) {
      clearMine(st);
    },
  },

  // ---- 44. Người phản bội — nấp sau quán hẻm nghe lén Tùng Xích ----
  ch9_listen: {
    init(st, def, spot, K) {
      const P = def.params;
      st.mine = [];
      st.time = P.time;
      st.hold = 0;
      st.seen = 0;
      st.cool = -99;  // global cooldown sau khi bị nhìn thấy (P.spotCool giây)
      st.gagT = -99;  // thoại điện thoại của Tùng Xích (mỗi 11 giây một câu)
      st.rideT = -99; // throttle toast "máy nổ to quá"
      // Quán hẻm: bàn + mái che đỏ đặt bằng dryPoint rồi SNAP về nút đường — đích
      // phải tới được bằng đường thật (city test). Mọi geometry quanh quán (điểm
      // nghe, Tùng Xích, vòng tuần tra) đều tương đối q nên snap không phá công
      // thức chắn tầm nhìn. Geometry riêng → st.mine, end() dọn bằng clearMine.
      const dp = K.dryPoint(spot.x + 34, spot.z + 18);
      const q = K.snapPoint(dp.x, dp.z);
      st.q = q;
      const g = new K.THREE.Group();
      g.add(blk(K, 0x8a5a2b, 2.2, 0.1, 1.1, 0, 0.76, 0));        // mặt bàn
      g.add(blk(K, 0x5a3a1b, 0.14, 0.76, 0.9, -0.9, 0.38, 0));   // chân trái
      g.add(blk(K, 0x5a3a1b, 0.14, 0.76, 0.9, 0.9, 0.38, 0));    // chân phải
      g.add(blk(K, 0x5a3a1b, 0.09, 2.2, 0.09, -1.3, 1.1, -0.9)); // cột 1
      g.add(blk(K, 0x5a3a1b, 0.09, 2.2, 0.09, 1.3, 1.1, -0.9));  // cột 2
      g.add(blk(K, 0xb0413e, 3.0, 0.08, 2.0, 0, 2.25, 0));       // mái che đỏ
      g.position.set(q.x, groundAt(K, q.x, q.z), q.z);
      placeMine(st, K, g);
      // Tùng Xích gọi điện ở phía BẮC quán (khứa tuần tra phía đó)
      st.tung = { x: q.x, z: q.z - 3.5 };
      K.addProp(K.makeNpc(0x3fa34d, null), st.tung.x, st.tung.z);
      // Lan chờ ở điểm gặp
      st.lan = { x: spot.x + 1.5, z: spot.z - 1.0 };
      K.addProp(K.makeNpc(0xe75480, null), st.lan.x, st.lan.z);
      // Điểm nghe lén: NAM quán — quán chắn giữa người nghe và hai tên canh
      st.eave = { x: q.x, z: q.z + 2.8 };
      K.setBeacon([{ x: st.eave.x, z: st.eave.z, color: K.KIT.uiGold, h: 2.2 }]);
      // Hai tên canh đường tuần tra hai hướng, mặt quay theo hướng đi
      const wcols = [0x7a4a3a, 0x4a6a7a];
      const wps = [
        [{ x: q.x - 10, z: q.z - 8 }, { x: q.x + 10, z: q.z - 8 }],
        [{ x: q.x + 9, z: q.z + 1 }, { x: q.x + 9, z: q.z + 9 }],
      ];
      st.watches = wps.map((w, i) => {
        const obj = K.makeNpc(wcols[i], null);
        K.addProp(obj, w[0].x, w[0].z);
        return {
          x: w[0].x, z: w[0].z, obj,
          fx: (w[1].x - w[0].x) > 0 ? 1 : 0,
          fz: (w[1].z - w[0].z) > 0 ? 1 : 0,
          wps: w, wi: 0,
        };
      });
      K.toast('Beacon vàng là điểm nghe lén. Cẩn thận hai đứa tuần tra quanh quán — bị thấy thì ra khỏi tầm mắt nó.',
        'The golden beacon marks the eavesdrop spot. Mind the two patrolling the stall — once seen, break their line of sight.', '#ffd166');
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      const P = def.params;
      st.time -= h;
      if (st.time <= 0) { st.time = 0; K.fail(); return; }
      // Tuần tra: đi tới waypoint rồi đổi chiều, mặt quay theo hướng đi
      for (const w of st.watches) {
        const tgt = w.wps[w.wi];
        const dx = tgt.x - w.x, dz = tgt.z - w.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.4) {
          w.wi = (w.wi + 1) % w.wps.length;
        } else {
          const step = Math.min(d, P.patrolSpd * h);
          w.x += dx / d * step; w.z += dz / d * step;
          w.fx = dx / d; w.fz = dz / d;
          w.obj.position.set(w.x, groundAt(K, w.x, w.z), w.z);
        }
      }
      // Bị thấy: trong bán kính + trong nửa góc nhìn + quán KHÔNG chắn giữa →
      // st.seen++, cooldown toàn cục P.spotCool giây; đủ P.seeMax là thua.
      if (st.t - st.cool > P.spotCool) {
        for (const w of st.watches) {
          const dx = K.px() - w.x, dz = K.pz() - w.z;
          const d = Math.hypot(dx, dz);
          if (d > P.visionR || d < 0.001) continue;
          if ((dx * w.fx + dz * w.fz) / d < Math.cos(P.halfFov)) continue;
          if (segHitsCircle(w.x, w.z, K.px(), K.pz(), st.q.x, st.q.z, P.stallR)) continue;
          st.seen++; st.cool = st.t;
          K.toast('Bị tên canh đường nhìn thấy! (' + st.seen + '/' + P.seeMax + ') — ra khỏi tầm mắt ổng đã.',
            'A lookout has seen you! (' + st.seen + '/' + P.seeMax + ') — get out of their sight.', '#ff4d6d');
          if (st.seen >= P.seeMax) { K.fail(); return; }
          break;
        }
      }
      // Thoại điện thoại lộ ra khi tới gần Tùng Xích (26 m), mỗi 11 giây một câu
      if (K.dist(st.tung.x, st.tung.z) < 26 && st.t - st.gagT > 11) {
        st.gagT = st.t;
        K.toast('Tùng Xích nói vào điện thoại: "Alo, chị Hằng đúng không? Suất đất bên ấy chắc chắn được, có cả metro nữa chị..."',
          'Tung Xich on the phone: "Hello, Ms. Hang, right? That plot is a sure thing — the metro is coming..."', '#ffd166');
      }
      // Nghe lén: chỉ khi ĐANG BỘ trong bán kính eaveR; trên xe là máy to tiếng
      const de = K.dist(st.eave.x, st.eave.z);
      if (K.onScooter()) {
        st.hold = 0;
        if (de <= P.eaveR + 8 && st.t - st.rideT > 6) {
          st.rideT = st.t;
          K.toast('Tiếng máy xe nổ to quá — không nghe được gì hết. Tắt máy, đi bộ lại gần.',
            'The engine is too loud — nothing can be heard. Kill it and walk back closer.', '#ffd166');
        }
        return;
      }
      if (de <= P.eaveR) {
        st.hold += h;
        if (st.hold >= P.holdNeed) {
          st.hold = P.holdNeed;
          K.toast('"Anh em mình cứ phải sống tử tế"... rồi bấm chuyển khoản.',
            '"Brothers just gotta live decently"... then he taps transfer.', '#ffd166');
          K.toast('📱 50.000.000đ — tiền của chị Hằng. Tùng Xích nhận tiền; Lan nghe xong chỉ biết lắc đầu.',
            '📱 50,000,000 dong — Ms. Hang\'s money. Tung Xich takes it; Lan can only shake her head.', '#ff4d6d');
          K.succeed();
          return;
        }
      } else {
        st.hold = 0; // rời điểm nghe → tích luỹ về 0
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const t = Math.max(0, Math.ceil(st.time));
      const head = en
        ? 'Eavesdrop · on foot behind the stall · hold ' + st.hold.toFixed(1) + '/' + P.holdNeed + 's'
        : 'Nghe lén · đi bộ sau quán · giữ ' + st.hold.toFixed(1) + '/' + P.holdNeed + 's';
      const tail = en ? ' · seen ' + st.seen + '/' + P.seeMax : ' · bị thấy ' + st.seen + '/' + P.seeMax;
      return { prog: head + tail + ' · ' + t + 's', bar: Math.min(1, st.hold / P.holdNeed) };
    },
    end(st, def, K) {
      clearMine(st);
    },
  },

  // ---- 45. Mất trắng — lô đất hóa ao cá; chạy cứu MỘT trong ba thứ ----
  ch9_ruin: {
    init(st, def, spot, K) {
      const P = def.params;
      st.mine = [];
      st.time = P.time;
      st.signTold = false;
      st.gagT = -99;
      // Ao cá + biển "SẮP CÓ METRO" giữa ao — geometry chung => st.mine
      const lot = K.dryPoint(spot.x, spot.z);
      st.lot = lot;
      const pond = new K.THREE.Group();
      pond.add(cylM(K, 0x2a6fb0, P.pondR * 2, 0.3, 0, 0.15, 0));    // mặt nước
      pond.add(cylM(K, 0x8a5a2b, P.pondR * 0.4, 0.7, 0, 0.35, 0));  // gò đất giữa ao
      pond.add(blk(K, 0x5a3a1b, 0.12, 2.4, 0.12, 0, 1.55, 0));      // cột biển
      pond.add(blk(K, K.KIT.uiGold, 2.0, 0.9, 0.08, 0, 2.75, 0));   // tấm biển
      pond.position.set(lot.x, groundAt(K, lot.x, lot.z), lot.z);
      placeMine(st, K, pond);
      // Béo đứng ở điểm gặp (geometry mới => K.addProp)
      st.beo = { x: spot.x + 1.5, z: spot.z - 1.0 };
      K.addProp(K.makeNpc(0xffb84d, null), st.beo.x, st.beo.z);
      // Ba điểm cứu nằm ở BA GÓC PHỐ CỔ (tọa độ tuyệt đối, snap về nút đường) —
      // cách lô đất mỗi nơi gần km, 120 giây chỉ đủ cho MỘT điểm.
      const plan = [
        { kind: 'quan', label: 'quán nước', en: 'the drinks stand', x: 460, z: -300 },
        { kind: 'xe', label: 'cái xe', en: 'the scooter', x: 640, z: -460 },
        { kind: 'lan', label: 'tình bạn với Lan', en: 'your friendship with Lan', x: 760, z: -140 },
      ];
      st.targets = plan.map((m) => {
        const p = K.snapPoint(m.x, m.z);
        if (m.kind === 'quan') {
          const g = new K.THREE.Group();
          g.add(blk(K, 0x8a5a2b, 1.6, 0.1, 0.9, 0, 0.75, 0));       // mặt bàn
          g.add(blk(K, 0x5a3a1b, 0.12, 0.75, 0.8, -0.6, 0.38, 0));  // chân trái
          g.add(blk(K, 0x5a3a1b, 0.12, 0.75, 0.8, 0.6, 0.38, 0));   // chân phải
          g.add(blk(K, 0x5a3a1b, 0.09, 2.2, 0.09, 0, 1.1, 0));      // cột dù
          g.add(blk(K, 0xd53a3a, 2.6, 0.08, 2.6, 0, 2.2, 0));       // ô dù đỏ
          g.position.set(p.x, groundAt(K, p.x, p.z), p.z);
          placeMine(st, K, g);
          K.addProp(K.makeNpc(0xe07b39, null), p.x + 1.3, p.z + 1.3); // chủ quán
        } else if (m.kind === 'xe') {
          K.addProp(K.makeParkedScooter(0x3a7bd5), p.x, p.z);        // chiếc xe thế chấp
        } else {
          K.addProp(K.makeNpc(0xe75480, null), p.x, p.z);            // Lan chờ
        }
        return { x: p.x, z: p.z, kind: m.kind, label: m.label, en: m.en };
      });
      K.setBeacon(st.targets.map((t) => ({ x: t.x, z: t.z, color: K.KIT.uiGold, h: 2.2 })));
      K.toast('Lô đất là MỘT CÁI AO CÁ — giữa ao cắm biển "SẮP CÓ METRO". Ba beacon vàng nằm rải ở BA GÓC PHỐ CỔ: quán nước, cái xe, tình bạn với Lan — chỉ đủ giờ cho MỘT. Chạm cái nào là cứu được cái đó.',
        'The plot is A FISH POND — with a "METRO COMING SOON" sign in the middle. Three golden beacons spread across THREE corners of the Old Quarter: the drinks stand, the scooter, your friendship with Lan — there is time for only ONE. Reach one to save it.', '#ffd166');
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      const P = def.params;
      st.time -= h;
      if (st.time <= 0) {
        st.time = 0;
        K.fail();
        return;
      }
      // Tới gần ao thì lộ diện tấm biển — một lần duy nhất
      if (!st.signTold && K.dist(st.lot.x, st.lot.z) <= P.pondR + 6) {
        st.signTold = true;
        K.toast('Biển giữa ao: "SẮP CÓ METRO". Ao cá nhìn anh; anh nhìn lại ao cá.',
          'The sign in the pond: "METRO COMING SOON". The fish pond stares at him; he stares back at the fish pond.', '#ffd166');
      }
      // Điện thoại reo liên tục — thuần minh họa, không ảnh hưởng luật
      if (st.t - st.gagT > 14) {
        st.gagT = st.t;
        K.toast('📞 Điện thoại reo liên tục — Béo, Đại ca, Lan... nhưng tới lượt nghe thì cứu được ai đâu.',
          '📞 The phone keeps ringing — Beo, Dai ca, Lan... but by the time he answers, who can he still save?', '#ffd166');
      }
      // Chạm điểm cứu nào => cứu điểm đó; hai điểm còn lại mất trắng
      for (const t of st.targets) {
        if (K.dist(t.x, t.z) > P.reachR) continue;
        K.save.ch9 = K.save.ch9 || {};
        K.save.ch9.saved = t.kind;
        K.persist();
        const lost = st.targets.filter((o) => o !== t);
        K.toast('CỨU được ' + t.label + '! Còn mất: ' + lost.map((o) => o.label).join(', ') + ' — mất trắng.',
          'SAVED ' + t.en + '! Lost for good: ' + lost.map((o) => o.en).join(', ') + '.', '#8aff6a');
        K.succeed(rescuePre(t.kind));
        return;
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const t = Math.max(0, Math.ceil(st.time));
      return {
        prog: en
          ? 'The plot: fish pond · reach ONE beacon to save · ' + t + 's'
          : 'Lô đất: ao cá · chạm MỘT beacon để cứu · ' + t + 's',
        bar: Math.max(0, st.time / P.time),
      };
    },
    end(st, def, K) {
      clearMine(st);
    },
  },
};