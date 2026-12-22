// src/addons/story_ch10.js
// Chương 10 — "Phi vụ cuối" — nhiệm vụ 46–50.
// Nguồn: KICH_BAN_50.md — MỌI DÒNG KỊCH BẢN CHỐT NGUYÊN VĂN (joke, caption, tiêu đề, quote).
// Phần còn lại (lời thoại mở đầu, lựa chọn, params) theo CHUNG.md: ngắn, cùng
// giọng Hà Nội, không đưa người thật vào.
//
// Giao ước module (CHUNG.md): export đúng 3 tên CHAPTER, SPOTS, TYPES; zero-import.
// Đạo cụ dùng geometry/material DÙNG CHUNG (cache SH) => KHÔNG đăng ký qua
// K.addProp (clearProps của khung sẽ dispose geometry chung); track trong st.mine
// và gỡ sạch trong end(). NPC tạo bằng K.makeNpc/makeParkedScooter/makePoliceCar
// (geometry mới mỗi lần) thì dùng K.addProp cho khung quản lý.
// Save xuyên chương (DOT2): chương 10 chỉ ĐỌC ch9.saved ('lan' => Lan dễ mời);
// GHI ch10.team khi gom đủ đội (46). Mỗi lần ghi kèm K.persist().
// Nhiệm vụ 47 đăng Phây bằng tài khoản Béo, 50 bằng tài khoản anh Phong, còn 48
// Minh tự đăng (không opts.who) — hợp đồng mở rộng opts của K.succeed theo DOT2.
// 49 thì K.succeed() thường: màn Phây của khung chính là giao diện chọn 1 trong 3 caption.

// ------------------------------------------------------------------ caption helpers
// Cùng shape với CAP bên story_data.js (khung đọc def.captions khi lên Phây).
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });
const CAP2 = (text, c1, c2) => ({ text, comments: [c1, c2] });
const CAP0 = (text) => ({ text, comments: [] });

// ------------------------------------------------------------------ shared props (theo story_ch9.js)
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
// Đoạn thẳng A→B có cắt hình tròn (C,r) không — dùng cho nhiệm vụ 50 (chốt chặn).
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

// ------------------------------------------------------------------ đèn giao thông (47)
// lightsAt có thể trả null (không có cột đèn gần đó) => coi là "không có đèn",
// không phán (quan điểm story_ch3.js + CHUNG.md: guard khi thiếu API).
// Bán kính nhỏ: chỉ phán khi thực sự chạy qua cột đèn.
function lightState(K, x, z, r) {
  const tr = K.ctx && K.ctx.traffic;
  if (!tr || typeof tr.lightsAt !== 'function') return null;
  try {
    const s = tr.lightsAt(x, z, r);
    return s == null ? null : s;
  } catch (e) { return null; }
}
// Mọi vi phạm đều có toast nêu rõ lý do rồi mới K.fail() (khung hiện def.fail).
function lawFail(K, vi, en) {
  K.toast(vi, en, '#ff4d6d');
  K.fail();
}
// Tròn vẹn: người chơi chọn caption để Béo "lén đăng" (Đại ca cấm đăng).
// Headless (test bản đồ thật): openTalk chỉ gọi after => mặc định chọn caption
// đầu, tuyến vẫn chứng minh được là thắng được. Trong DOM: thoại có choices
// mà closable:false là BẮT BUỘC trả lời (story.js nuốt Escape) => after không
// bao giờ chạy — after chỉ là đường dự phòng headless.
function lawWin(st, def, K) {
  st.won = true;
  const caps = shuffled(def.captions);
  K.talk([
    { sp: 'Béo', vi: 'Tròn vẹn — không một lỗi! Đại ca cấm đăng Phây, nhưng... anh chọn đi, em lén đăng một cái thôi.' },
    { sp: 'Còi', vi: 'Túi "Lui Vuiton" còn nguyên. Chọn nhanh còn kịp chở vụ lớn ra kho bờ sông Hồng nhé!' },
  ], {
    choices: caps.map((c) => ({ vi: c.text, cap: c })),
    onPick: (c) => lawPost(st, def, c && c.cap, K),
    after: () => lawPost(st, def, caps[0], K),
  });
}
function lawPost(st, def, cap, K) {
  if (!st.won || st.posted) return;
  st.posted = true;
  // Hợp đồng DOT2: opts.captions = caption được chọn; opts.who = tài khoản Béo.
  K.succeed(null, {
    captions: cap ? [cap] : def.captions.slice(0, 1),
    who: { av: '@beo_tahien', name: 'Béo', col: 0xffb84d },
  });
}

// ------------------------------------------------------------------ phong bì 48
// Giao xong: toast phong bì 500 triệu — TIỀN TRUYỆN, KHÔNG cộng vào ví thật
// (Q3.md: không def.reward, không addMoney; khung tự cộng def.reward khi thắng
// lần đầu nên def 48 buộc phải không có reward). Rồi "Minh luôn tự đăng Phây
// khoe (người chơi chỉ chọn caption)": thoại choices => K.succeed(pre,
// {captions:[chosen]}) — KHÔNG có opts.who (khác 47 Béo đăng, 50 anh Phong đăng).
// Headless (test bản đồ thật): openTalk chỉ gọi after => mặc định caption đầu.
function dropWin(st, def, K) {
  st.won = true;
  K.toast('📩 Nhận phong bì 500 triệu — tiền truyện, KHÔNG cộng vào ví thật.',
    '📩 The 500-million envelope — story money, NOT added to your wallet.', '#ffd166');
  const caps = shuffled(def.captions);
  K.talk([
    { sp: 'Còi', vi: 'Đủ 300 túi, nguyên vát! Bên kho ký nhận xong đưa phong bì đây — đúng vụ cuối.' },
    { sp: 'Béo', vi: 'Đăng Phây khoe đi anh — chọn caption đi, em chụp màn hình.' },
  ], {
    choices: caps.map((c) => ({ vi: c.text, cap: c })),
    onPick: (c) => dropPost(st, def, c && c.cap, K),
    after: () => dropPost(st, def, caps[0], K),
  });
}
function dropPost(st, def, cap, K) {
  if (!st.won || st.posted) return;
  st.posted = true;
  K.succeed(null, { captions: cap ? [cap] : def.captions.slice(0, 1) });
}

// ------------------------------------------------------------------ 49 ăn mừng theo nhịp
// Nhịp mượn cửa sổ pha của judgeDzo bên biahoi.js: ph = (clock % beat)/beat,
// ĐÚNG nhịp khi |ph-0.5| <= good. Màu beacon nhấp theo nhịp (xanh = dzô, đỏ =
// chờ) — bài học CHOI_THAT 22/12: nhịp phải thấy rõ trên màn hình, không chỉ
// trong chữ nhỏ ở góc. Đứng trong talkR quanh bàn và dzô khi xanh; sai nhịp
// hoặc rời bàn là ly đó tính lại. Đủ lyNeed ly thì anh Phong bước vào quán
// (nguyên văn kịch bản) => K.succeed() THƯỜNG: màn Phây của khung là giao diện
// chọn 1 trong 3 caption (def.captions), không cần thoại chọn trước, không who.
function beatOn(st, P) {
  const ph = (st.clock % P.beat) / P.beat;
  return Math.abs(ph - 0.5) <= P.good;
}
function cheerWin(st, def, K) {
  // Anh Phong bước vào quán ở ly thứ tư (nguyên văn kịch bản §49). Màu áo xanh
  // cảnh sát — chưa có màu chốt từ trước trong các chương, chọn ở đây.
  st.phong = K.addProp(K.makeNpc(0x2f5fd0, null), st.tx + 4.5, st.tz - 3.5);
  K.toast('🚶 Ly thứ tư — anh Phong bước vào quán, cả bàn im re.',
    '🚶 Glass four — Officer Phong walks in, and the whole table goes quiet.', '#ffd166');
  K.succeed();
}

// ------------------------------------------------------------------ chuỗi thoại 46 (gom đội)
// Mỗi thành viên một "điều kiện" (joke gốc: Béo ăn trước, Còi ngồi sau Béo, Lan
// hợp đồng, Tùng đặt tên phi vụ). Tới gần (dist <= talkR) => hỏi với 3 phương án
// xáo trộn; chọn sai thì từ chối + mời lại (không phạt, đồng hồ vẫn chạy khi đã
// rời thoại). LAN đặc biệt (Q3.md): không cứu tình bạn chương 9 (ch9.saved !==
// 'lan') thì lần chọn đúng đầu tiên vẫn bị chặn — phải ra xa 10m rồi quay lại
// mời lần nữa; "khó mời hơn, nhưng vẫn làm được".
function memAsk(st, def, m, K) {
  st.asking = true;
  st.optsNow = shuffled(m.opts);
  K.talk([{ sp: m.name, vi: m.pitch }], {
    choices: st.optsNow,
    onPick: (c) => memPick(st, def, m, c, K),
  });
}
function memPick(st, def, m, c, K) {
  if (!st.asking) return;
  st.asking = false;
  if (c && c.ok) {
    if (c.reply) K.toast(c.reply.vi, c.reply.en, '#ffd166');
    memJoin(st, def, m, K);
    return;
  }
  K.toast(m.refuse, m.refuseEn, '#ffd166');
  memAsk(st, def, m, K);
}
function memJoin(st, def, m, K) {
  const savedLan = !!(K.save && K.save.ch9 && K.save.ch9.saved === 'lan');
  if (m.key === 'lan' && !savedLan && !st.lanMad) {
    st.lanMad = true;
    K.toast('Lan khoanh tay nhìn anh: "Cứu được cái xe chứ cứu được tình bạn đúng không anh? Thôi — hợp đồng đâu đưa đây, em đọc kỹ. Hết giận thì mới ký."',
      'Lan watches you with folded arms: "You saved the scooter but not the friendship, didn\'t you? Fine — hand over the contract. Once I\'m over it, I\'ll sign."', '#ff4d6d');
    K.toast('Lan chưa ký — đi ra xa rồi quay lại mời lần nữa nhé.',
      'Lan has not signed yet — walk away, then come back and ask once more.', '#ffd166');
    return;
  }
  st.joined[m.key] = true;
  const n = Object.keys(st.joined).length;
  K.toast('(' + n + '/4) ' + m.join, m.joinEn, '#8aff6a');
  if (n >= def.params.members.length) {
    K.save.ch10 = K.save.ch10 || {};
    K.save.ch10.team = true;
    K.persist();
    K.succeed();
  }
}

export const CHAPTER = {
  id: 10,
  title: 'Chương 10 — Phi vụ cuối',
  quote: 'Đọc xong đề, em mới biết khả năng con người là có giới hạn.',
  missions: [
    // ---- 46. Gom đội ----
    {
      id: 'ch10m46', num: 46, title: 'Gom đội', type: 'ch10_team', hoso: false,
      giver: {
        name: 'Đại ca',
        short: 'Đại ca',
        where: { vi: 'Điểm tụ họp — phố Cổ', en: 'Rally point — the Old Quarter' },
        objVi: 'Tìm Đại ca — điểm tụ họp ở phố Cổ (Q để nói chuyện)',
        objEn: 'Find Dai ca — the rally point in the Old Quarter (press Q to talk)',
        spot: 'hopmat',
      },
      intro: [
        { sp: 'Đại ca', vi: 'Là anh đây — khách kính đen ở Hàng Bạc. Vụ này là vụ cuối: chở 300 túi "Lui Vuiton" ra kho bờ sông Hồng — xong là sạch nợ 500 triệu.' },
        { sp: 'Minh', vi: 'Một mình em không chạy nổi anh. Phải gom thêm người — Béo, Còi, Tùng Bốc Đầu với Lan. Mà tụi này, mỗi đứa một nết.' },
        { sp: 'Đại ca', vi: 'Ừ. Mỗi đứa một "điều kiện" riêng của nó. Xin được thì vào hội, không xin được thì... đứng nhìn.' },
        { sp: 'Minh', vi: 'Còn Lan... nếu chuyện cái lô đất ven đô hôm đó em xử không gọn thì chị ấy khó tính đấy.' },
        { sp: 'Đại ca', vi: 'Bốn phút, đủ bốn người. Đi bộ tới từng đứa, Q mà nói chuyện — chọn lời sao cho khớp cái "điều kiện" của tụi nó.' },
      ],
      objective: {
        vi: 'Gom đủ 4 người vào đội: đi bộ tới từng người có beacon vàng (Béo, Còi, Tùng Bốc Đầu, Lan), chọn đúng lời mời theo "điều kiện" riêng của từng đứa. Chọn sai thì mời lại; đúng lời mà Lan chưa hết giận chuyện lô đất ven đô (save ch9.saved không phải "lan") thì phải ra xa rồi mời lần nữa. Hết 240 giây là tan hội.',
        en: 'Recruit all 4 to the team: walk up to each golden-beacon person (Beo, Coy, Tung Boc Dau, Lan) and pick the invitation line matching their personal condition. A wrong pick means re-asking; and if Lan is still mad about the land plot (save ch9.saved is not "lan"), even the right line takes two rounds. 240 seconds and the team breaks up.',
      },
      params: {
        time: 240, sep: 40, talkR: 4,
        members: [
          {
            key: 'beo', name: 'Béo', color: 0xffb84d, dx: 32, dz: 12,
            pitch: 'Ê Minh! Việc gì mà gấp gáp vậy? Chậm đã — anh em mình phải ăn cái đã rồi tính tiếp nhé.',
            pitchEn: 'Hey Minh! What\'s the rush? Hold on — we eat first, then we talk.',
            refuse: 'Béo khoanh tay: "Không bao ăn gì thì để tôi suy nghĩ đã."',
            refuseEn: 'Beo folds his arms: "No free meal? Let me think about it some more."',
            join: 'Béo chấm hết chén trà: "No rồi — giờ thì làm việc lớn!"',
            joinEn: 'Beo finishes his tea: "Full now — time for the big job!"',
            opts: [
              { vi: 'Được, anh bao! Ăn trước cho đã, no rồi còn lo việc lớn.', ok: true, reply: { vi: 'Béo kéo anh ra quán ngay: "Đấy, nói là hiểu nhau mà."', en: 'Beo drags you out at once: "See? I knew we\'d get each other."' } },
              { vi: 'Không ăn gì đâu — vội lắm, đi mời người khác trước đã.', ok: false },
              { vi: 'Ăn uống rườm rà quá, hỏng việc bây giờ.', ok: false },
            ],
          },
          {
            key: 'coi', name: 'Còi', color: 0x4dd0e1, dx: -30, dz: 18,
            pitch: 'Em đi chứ — nhưng điều kiện là em ngồi sau Béo nhé. Hai đứa nó quen nhau từ vụ giữ ghế nhựa rồi, đi chung một xe cho tiện.',
            pitchEn: 'I\'m in — but my condition is riding behind Beo. The two of them go together on one bike, keeps it simple.',
            refuse: 'Còi: "Ý em là ngồi sau Béo cơ mà. Không thì thôi — em về đây."',
            refuseEn: 'Coy: "I said behind Beo. Otherwise no thanks — I\'m heading back."',
            join: 'Còi thử ngồi sau Béo ngay: "Ok rồi, đội hình ổn đấy."',
            joinEn: 'Coy tries the seat behind Beo right away: "OK, the lineup works."',
            opts: [
              { vi: 'Chuyện xe để anh lo: cậu ngồi sau Béo, anh tự thu xếp.', ok: true, reply: { vi: 'Còi vỗ vai Béo: "Nghe chưa — sau Béo nhé." Hai đứa cười khúc khích.', en: 'Coy pats Beo: "Hear that? Behind Beo." The two of them giggle.' } },
              { vi: 'Không được — cậu ngồi sau anh, còn Béo chạy bộ theo.', ok: false },
              { vi: 'Ngồi sau ai cũng được, miễn đúng giờ là được.', ok: false },
            ],
          },
          {
            key: 'tung', name: 'Tùng Bốc Đầu', color: 0x7a4adf, dx: 16, dz: -38,
            pitch: 'Khoan đã anh em. Phi vụ này phải có tên đàng hoàng: "Tuyệt đối điện ảnh". Tên do tao đặt nhé — ai đặt tên người đó có tiếng nói.',
            pitchEn: 'Hold up. This operation needs a proper name: "Absolutely cinematic". I\'m naming it — whoever names it has a say.',
            refuse: 'Tùng Bốc Đầu: "Không thì thôi — cái tên phi vụ mang về nhà nhé."',
            refuseEn: 'Tung Boc Dau: "Fine then — the operation name is coming home with me."',
            join: 'Tùng Bốc Đầu gạch tên phi vụ vào sổ tay: "Tuyệt đối điện ảnh — chốt, không sửa nữa."',
            joinEn: 'Tung Boc Dau writes the operation name in his notebook: "Absolutely cinematic — locked, no more edits."',
            opts: [
              { vi: 'Chốt! "Tuyệt đối điện ảnh" — tên Tùng đặt, anh duyệt ngay.', ok: true, reply: { vi: 'Tùng Bốc Đầu giơ ngón cái: "Đấy. Từ nay ai hỏi thì bảo tên của tao."', en: 'Tung Boc Dau gives a thumbs up: "There. Tell anyone who asks it\'s mine."' } },
              { vi: 'Tên gì cũng được, miễn là làm cho nhanh.', ok: false },
              { vi: 'Để Đại ca đặt tên cho — anh ấy là sếp mà.', ok: false },
            ],
          },
          {
            key: 'lan', name: 'Lan', color: 0xe75480, dx: -24, dz: -34,
            pitch: 'Em đi khi có hợp đồng: ai làm gì, chia sao, và không ai được bỏ về giữa chừng. Viết tay cũng được, ký tá đầy đủ.',
            pitchEn: 'I\'m in when there\'s a contract: who does what, how it\'s split, and nobody walks out midway. Handwritten is fine, fully signed.',
            refuse: 'Lan: "Không có hợp đồng thì em không đi đâu. Để khi nào anh chịu ký tá tử tế."',
            refuseEn: 'Lan: "No contract, no ride. Come back when you\'re ready to sign properly."',
            join: 'Lan gập hợp đồng lại đưa anh: "Ký rồi. Giữ chữ tín nhé anh."',
            joinEn: 'Lan folds the contract and hands it to you: "Signed. Keep your word."',
            opts: [
              { vi: 'Hợp đồng ngay và luôn — rõ từng dòng, em ký trước.', ok: true, reply: { vi: 'Lan đọc kỹ từng dòng rồi ký: "Em giữ một bản. Còn anh — giữ cả chữ tín nhé."', en: 'Lan reads every line, then signs: "I keep one copy. And you — keep your word."' } },
              { vi: 'Anh em với nhau mà cần hợp đồng gì cho xa cách.', ok: false },
              { vi: 'Hợp đồng để sau vậy — đi trước đã, ký tá tính tiếp.', ok: false },
            ],
          },
        ],
      },
      success: [
        { sp: 'Đại ca', vi: 'Đủ mặt rồi. Ngày mai chở 300 túi "Lui Vuiton" ra kho bờ sông Hồng — xong là sạch nợ.' },
        { sp: 'Tùng Bốc Đầu', vi: '"Tuyệt đối điện ảnh" — nhắc lại nhé, tên tao đặt đấy.' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ — hội tan. Đại ca: "Đội hình thế này thì lấy gì chở 300 túi. Mai tính tiếp."' },
      ],
      joke: 'Béo đòi ăn trước. Còi đòi ngồi sau Béo. Lan đòi hợp đồng. Tùng đòi đặt tên phi vụ: "Tuyệt đối điện ảnh".',
      captions: [
        CAP('Anh em tụ họp, chuẩn bị làm việc lớn 💼 (không được nói)', '@daica_hangbac', 'đã bảo xóa bài đi'),
        CAP('Đội hình trong mơ: 1 tay đua, 1 bà chủ shop, 2 đứa ăn hại.', '@beo_tahien', 'ai ăn hại'),
        CAP('Phi vụ \'Tuyệt đối điện ảnh\' chính thức bắt đầu 🎬', '@tung_bocdau', 'tên do tao đặt nhé'),
      ],
    },
    // ---- 47. Chặng Ba Đình — luật tuyệt đối: một lỗi là thua ----
    {
      id: 'ch10m47', num: 47, title: 'Chặng Ba Đình', type: 'ch10_lawful', hoso: false,
      giver: {
        name: 'Béo',
        short: 'Béo',
        where: { vi: 'Điểm tập kết — khu Ba Đình', en: 'Rally point — Ba Dinh area' },
        objVi: 'Tìm Béo — điểm tập kết ở khu Ba Đình (Q để nói chuyện)',
        objEn: 'Find Beo — the rally point in the Ba Dinh area (press Q to talk)',
        spot: 'taptrung',
      },
      intro: [
        { sp: 'Béo', vi: 'Ê anh — vụ cuối là chở 300 túi "Lui Vuiton" ra kho Long Biên, nhưng trước đã: chạy thử tuyến Ba Đình. Em với Còi ngồi sau làm trò.' },
        { sp: 'Còi', vi: 'Luật chặng này là luật tuyệt đối anh nhé: đúng đèn, đúng tốc độ, đội mũ, không va chạm. Một lỗi là bị dừng kiểm tra — thua luôn.' },
        { sp: 'Béo', vi: 'Đại ca nói tuyến này "không dành cho dân chơi xe" — mà chạy trọn vẹn không một lỗi thì mai mới dám chở hàng.' },
        { sp: 'Còi', vi: 'Còn Phây thì Đại ca cấm đăng... nhưng anh em mình lén đăng một cái cũng được — anh chọn đi, em chụp màn hình.' },
        { sp: 'Béo', vi: 'Sáu chốt beacon xanh theo thứ tự: Phan Đình Phùng rồi sang Hoàng Diệu. Hai trăm bốn mươi giây — lên xe đi anh!' },
      ],
      objective: {
        vi: 'Chạy đúng luật tuyệt đối một vòng khu Ba Đình: chạm đủ 6 chốt beacon xanh theo thứ tự (Phan Đình Phùng → Hoàng Diệu), lúc nào cũng phải trên xe máy. Đúng đèn, tốc độ không vượt 65 km/h, luôn đội mũ, không va chạm — MỘT lỗi là bị dừng kiểm tra và thua; hết 240 giây cũng thua. Tròn vẹn thì được chọn caption để Béo lén đăng Phây.',
        en: 'Ride one flawless legal lap of Ba Dinh: touch all 6 green beacons in order (Phan Dinh Phung → Hoang Dieu), staying on the scooter the whole way. Obey the lights, stay under 65 km/h, keep the helmet on, no collisions — ONE mistake means a police stop and a loss; running out the 240 seconds does too. Finish clean and you pick the caption Beo sneaks onto Phay.',
      },
      params: {
        time: 240, maxSpd: 18, overT: 1.0, runSpd: 4, hitR: 10, minSep: 20,
        stopSpd: 0.5, stopHold: 1.2, amberGap: 8, coiAt: 20, lightR: 3,
        // 6 chốt trên vòng đường khu Ba Đình — mỗi chốt rơi ĐÚNG một nút đường thật
        // (vòng -810..-430 x -70..310: 4 góc + 4 điểm giữa các cạnh, mỗi đoạn 190m).
        // Offset tính từ spot tập kết (-430,120): cp0 là góc đông-bắc, chạy tây dọc
        // Phan Đình Phùng rồi nam dọc Hoàng Diệu; cp5 là điểm giữa cạnh nam.
        cps: [
          { dx: 0, dz: -190, vi: 'Khúc đầu Phan Đình Phùng', en: 'First bend of Phan Dinh Phung' },
          { dx: -190, dz: -190, vi: 'Giữa Phan Đình Phùng', en: 'Mid Phan Dinh Phung' },
          { dx: -380, dz: -190, vi: 'Góc tây bắc — sang Hoàng Diệu', en: 'NW corner — onto Hoang Dieu' },
          { dx: -380, dz: 0, vi: 'Giữa Hoàng Diệu', en: 'Mid Hoang Dieu' },
          { dx: -380, dz: 190, vi: 'Góc tây nam', en: 'SW corner' },
          { dx: -190, dz: 190, vi: 'Cột đích — về tập kết', en: 'Finish post — back to the rally point' },
        ],
      },
      success: [
        { sp: 'Béo', vi: 'Tròn vẹn — không một lỗi! Anh Minh mà đi đúng luật thì ôi, kinh khủng thật đấy.' },
        { sp: 'Còi', vi: 'Túi "Lui Vuiton" nguyên vát. Giờ chỉ chờ ngày chở ra kho bờ sông Hồng thôi!' },
      ],
      fail: [
        { sp: 'Béo', vi: 'Dừng kiểm tra rồi anh — một lỗi là hết cửa. Về điểm tập kết, chạy lại từ đầu nhé.' },
      ],
      joke: 'lần đầu đời dừng đèn vàng. Béo: "Anh ơi bình thường anh có thế đâu." Còi mở túi ra xem: mác "Lui Vuiton".',
      captions: [
        CAP('Đang chở đồ hiệu cùng anh em 😎', '@daica_hangbac', 'XÓA'),
        CAP('Lui Vuiton chính hãng giá tốt, ib em 👜', '@daica_hangbac', 'XÓA NGAY'),
        CAP('Hôm nay anh Minh đi đúng luật, lạ lắm các bác ạ', '@anhPhong_CSKV', '👀'),
      ],
    },
    // ---- 48. Giao hàng & flex — 500 triệu là tiền truyện, KHÔNG cộng vào ví ----
    {
      id: 'ch10m48', num: 48, title: 'Giao hàng & flex', type: 'ch10_drop', hoso: false,
      giver: {
        name: 'Đại ca',
        short: 'Đại ca',
        where: { vi: 'Điểm lấy hàng — phía đông phố Cổ', en: 'Pickup point — east Old Quarter' },
        objVi: 'Tìm Đại ca — điểm lấy hàng ở phía đông phố Cổ (Q để nói chuyện)',
        objEn: 'Find Dai ca — the pickup point in the east Old Quarter (press Q to talk)',
        spot: 'layhang',
      },
      intro: [
        { sp: 'Đại ca', vi: 'Anh Minh — đúng giờ. 300 túi "Lui Vuiton" đây, ký nhận đi: chở qua cầu Long Biên, ra kho bờ đông sông Hồng.' },
        { sp: 'Minh', vi: 'Dạ, vụ cuối rồi anh. Cầu dài nhất thành phố — nhưng xe em tải được, anh yên tâm.' },
        { sp: 'Béo', vi: 'Em với Còi ngồi sau ôm hàng đây anh. Vụ này xong là sạch nợ 500 triệu — kể cả công em chạy xe nhé.' },
        { sp: 'Còi', vi: 'Bên kho nhận hàng xong là đưa phong bì ngay. Xong vụ này thì đăng Phây khoe anh Minh một cái nhé.' },
        { sp: 'Đại ca', vi: 'Ba trăm giây, bốn mốc beacon xanh theo thứ tự: chân cầu, đầu dàn thép, bờ đông, rồi cổng kho. Hàng nguyên vát, đúng giờ — xong.' },
      ],
      objective: {
        vi: 'Chở 300 túi "Lui Vuiton" qua cầu Long Biên tới kho bờ đông sông Hồng: chạm đủ 4 mốc beacon xanh theo thứ tự (chân cầu → đầu dàn thép → bờ đông → cổng kho), lúc nào cũng phải trên xe máy. Hết 300 giây là trễ hẹn — thua. Giao đúng hẹn thì nhận phong bì 500 triệu (tiền truyện, không cộng vào ví) và chọn caption để Minh tự đăng Phây.',
        en: 'Haul 300 "Lui Vuiton" bags across the Long Bien bridge to the east-bank depot: touch all 4 green markers in order (bridge foot → steel truss start → east bank → depot gate), staying on the scooter the whole way. 300 seconds — late means you lose. Deliver on time, get the 500-million envelope (story money, not added to your wallet), and pick the caption Minh posts to Phay himself.',
      },
      params: {
        time: 300, hitR: 10,
        // Tuyến thật, mỗi mốc là MỘT nút đường đã probe bản đồ thật: điểm lấy
        // hàng (692,-308) → chân cầu (900,-160) → đầu dàn thép (1000,-160, sàn
        // cầu 9m) → bờ đông (1420,-160) → cổng kho (1420,-40). Đồ thị không có
        // nút nào giữa hai đầu cầu nên KHÔNG thể đặt beacon giữa cầu (checkPoint
        // của test cũng coi giữa cầu là NGẬP khi đo ở y=0) — see smoke 4.
        cps: [
          { x: 900, z: -160, vi: 'Chân cầu Long Biên — lên dốc', en: 'Long Bien bridge foot — up the ramp' },
          { x: 1000, z: -160, vi: 'Đầu dàn thép — giữ ga đều', en: 'Steel truss start — keep the throttle steady' },
          { x: 1420, z: -160, vi: 'Bờ đông sông Hồng — xuống dốc', en: 'East bank — down the ramp' },
          { x: 1420, z: -40, vi: 'Cổng kho bờ sông Hồng — giao hàng', en: 'East-bank depot gate — deliver' },
        ],
      },
      success: [
        { sp: 'Còi', vi: 'Giao đúng hẹn, hàng nguyên vát. Phong bì 500 triệu sạch nợ — vụ cuối tròn vẹn.' },
        { sp: 'Béo', vi: 'Từ ổ bánh mì 20k đến phong bì 500 triệu — mai này làm giàu nhớ anh em nhé.' },
      ],
      fail: [
        { sp: 'Đại ca', vi: 'Trễ hẹn rồi anh Minh — hàng trễ là mất vụ. Còn nguyên thì quay lại điểm lấy hàng, chạy lại nhé.' },
      ],
      joke: 'anh Phong là người thả tim đầu tiên.',
      captions: [
        CAP('500 TRIỆU 💰 Đời là bể khổ, qua được bể khổ là... qua cầu Long Biên', '@anhPhong_CSKV', '❤️'),
        CAP2('Từ ổ bánh mì 20k đến 500 triệu. Đừng bao giờ bỏ cuộc 🙏',
          { user: '@anhPhong_CSKV', text: '❤️' }, { user: '@baTu_nuocche', text: 'cháu xóa đi' }),
        CAP2('Tiền với tôi không còn là vấn đề 😎',
          { user: '@anhPhong_CSKV', text: '❤️' }, { user: '@daica_hangbac', text: 'mày điên à' }),
      ],
    },
    // ---- 49. Ăn mừng Tạ Hiện — dzô theo nhịp, ly thứ tư anh Phong bước vào
    {
      id: 'ch10m49', num: 49, title: 'Ăn mừng Tạ Hiện', type: 'ch10_cheer', hoso: false,
      giver: {
        name: 'Béo', short: 'Béo',
        where: { vi: 'Quán bia — góc phố Tạ Hiện', en: 'Beer stall — Ta Hien street corner' },
        objVi: 'Tìm Béo — quán bia Tạ Hiện (Q để nói chuyện)',
        objEn: 'Find Beo — the Ta Hien beer stall (press Q to talk)',
        spot: 'quatien',
      },
      intro: [
        { sp: 'Béo', vi: 'Anh Minh! Vụ cuối xong rồi — cả hội qua quán bia Tạ Hiện ăn mừng. Em chốt bàn to nhất góc phố rồi, qua luôn nhé.' },
        { sp: 'Còi', vi: 'Quán này có luật: dzô theo nhịp. Đúng nhịp là cạch một cái; sai nhịp là tràn ly, tính lại. Beacon bật xanh khi tới nhịp — để ý nó.' },
        { sp: 'Minh', vi: 'Bốn ly đúng nhịp chứ gì? Em chạy xe qua cả nghìn vụ phố xá, tay không run.' },
        { sp: 'Tùng Bốc Đầu', vi: 'Chốt — ăn mừng phải điện ảnh như cả phi vụ, cả bàn dzô một nhịp.' },
        { sp: 'Béo', vi: 'Đủ rồi đủ rồi — bốn ly, mỗi ly đúng nhịp, xong là ăn mừng. Dzô đây, ly đã rót sẵn.' },
      ],
      objective: {
        vi: 'Ăn mừng cùng cả hội ở Tạ Hiện, dzô theo nhịp: đứng trong 4 mét quanh bàn và nhìn beacon — bật XANH là tới nhịp, đứng im để cạch một ly; sai nhịp hoặc rời bàn là ly đó tính lại. Dzô đủ 4 ly là xong, còn 120 giây. Ly thứ tư anh Phong bước vào quán.',
        en: 'Celebrate with the crew at Ta Hien, drink to the rhythm: stand within 4m of the table and watch the beacon — GREEN means on-beat, hold there to clink a glass; off-beat or stepping away restarts that glass. Four glasses finishes it, 120 seconds left. On the fourth glass, Officer Phong walks in.',
      },
      params: { time: 120, talkR: 4, beat: 1.6, good: 0.28, holdNeed: 0.6, lyNeed: 4 },
      success: [
        { sp: 'Tùng Bốc Đầu', vi: 'Bốn ly liên tiếp đúng nhịp — tuyệt đối điện ảnh.' },
        { sp: 'Béo', vi: 'Ly thứ tư xong rồi anh Minh mà — ơ kìa… cái người đứng ở cửa quán nhìn tụi mình kìa?' },
      ],
      fail: [
        { sp: 'Béo', vi: 'Hết giờ bàn rồi anh Minh — chủ quán tưởng ăn mừng cả đêm. Về bàn, dzô lại từ ly đầu nhé.' },
      ],
      joke: '"Cảnh sát nói với tên cướp: Không được chạy!" Béo & Còi đã chạy từ ly thứ ba.',
      captions: [
        CAP('Ăn mừng cùng anh em 🍻 (ảnh có anh Phong đứng ở góc)', '@beo_tahien', 'tao với Còi không liên quan nhé các bác 🙏'),
        CAP('Mãi keo 🍻', '@anhPhong_CSKV', 'keo thật. Không chạy được đâu.'),
        CAP('Tối nay ai trả tiền? Không phải tôi.', '@chu_quan_tahien', 'anh công an trả à?'),
      ],
    },
  ],
};

export const SPOTS = {
  // Điểm tụ họp: gốc phố Cổ, lệch tây-bắc từ tâm phố cổ (pois.oqCenter).
  hopmat: areaSpot('oqCenter', -60, -40, 'điểm tụ họp', { x: 599, z: -339 }),
  // Điểm tập kết (47): phía đông tâm quảng trường Ba Đình (pois.baDinh -620,120);
  // mặc định trùng đúng nút đường vòng đông (-430,120) — cp0 cách 190m. def là
  // toạ độ pois.baDinh để cả 3 nguồn (pois/LAYOUT/def) cho cùng một kết quả.
  taptrung: areaSpot('baDinh', 190, 0, 'điểm tập kết', { x: -620, z: 120 }),
  // Điểm lấy hàng (48): phía đông tâm phố cổ (pois.oqCenter 599,-339), offset
  // (100,40) => (699,-299); resolveSpot snap về nút đường thật (692,-308) — đã
  // probe bản đồ thật. def trùng toạ độ pois.oqCenter => cả 3 nguồn một kết quả.
  layhang: areaSpot('oqCenter', 100, 40, 'điểm lấy hàng', { x: 599, z: -339 }),
  // Quán bia Tạ Hiện (49): góc tây tâm phố cổ (pois.oqCenter 599,-339), offset
  // (-39,+39) => (560,-300) — đúng toạ độ quán bia Tạ Hiện đầu tiên trong
  // pois.trainCafes; resolveSpot snap về nút đường thật (568,-308) — đã probe
  // bản đồ thật. def trùng toạ độ pois.oqCenter => cả 3 nguồn một kết quả.
  quatien: areaSpot('oqCenter', -39, 39, 'quán bia Tạ Hiện', { x: 599, z: -339 }),
};

export const TYPES = {
  // ---- 46. Gom đội — mỗi người một điều kiện; Lan khó mời nếu ch9.saved !== 'lan'
  ch10_team: {
    init(t, def, spot, K) {
      const P = def.params;
      t.mine = [];
      t.time = P.time;
      t.asking = false;
      t.joined = {};
      t.at = {};
      t.lanMad = false;
      const taken = [];
      t.members = P.members.map((m) => {
        const p = spreadPoint(spot.x + m.dx, spot.z + m.dz, P.sep, taken, K);
        taken.push(p);
        K.addProp(K.makeNpc(m.color, null), p.x, p.z);
        return {
          key: m.key, name: m.name, x: p.x, z: p.z,
          pitch: m.pitch, refuse: m.refuse, refuseEn: m.refuseEn,
          join: m.join, joinEn: m.joinEn, opts: m.opts,
        };
      });
      K.setBeacon(t.members.map((m) => ({ x: m.x, z: m.z, color: K.KIT.uiGold, h: 14 })));
      K.toast('Gom đội cho phi vụ cuối: 4 beacon vàng — Béo, Còi, Tùng Bốc Đầu, Lan. Tới từng người, Q để nói chuyện; mỗi đứa một "điều kiện", chọn đúng lời mới nhập hội.',
        'Recruit the team for the last job: 4 golden beacons — Beo, Coy, Tung Boc Dau, Lan. Approach each and press Q to talk; each has one condition — pick the right line to recruit.', '#ffd166');
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      if (st.asking) return; // thoại đang mở: đồng hồ đứng
      const P = def.params;
      st.time -= h;
      if (st.time <= 0) { st.time = 0; K.fail(); return; }
      for (const m of st.members) {
        if (st.joined[m.key]) continue;
        const d = K.dist(m.x, m.z);
        if (d > 10) { st.at[m.key] = false; continue; }
        if (d <= P.talkR && !st.at[m.key]) {
          st.at[m.key] = true;
          memAsk(st, def, m, K);
          return;
        }
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const n = Object.keys(st.joined).length;
      const t = Math.max(0, Math.ceil(st.time));
      return en
        ? { prog: 'Team ' + n + '/4 · ' + t + 's left', bar: Math.max(0, st.time / P.time) }
        : { prog: 'Gom đội ' + n + '/4 · còn ' + t + ' giây', bar: Math.max(0, st.time / P.time) };
    },
    end(st, def, K) {
      clearMine(st);
    },
  },
  // ---- 47. Chặng Ba Đình — luật tuyệt đối: đèn, tốc độ, mũ, va chạm (một lỗi = thua)
  // Béo & Còi "ngồi sau làm trò" = toast gag (không dựng NPC — họ đang trên xe).
  ch10_lawful: {
    init(t, def, spot, K) {
      const P = def.params;
      t.mine = [];
      t.time = P.time;
      t.i = 0;
      t.won = false;
      t.posted = false;
      t.over = 0;      // thời gian vượt tốc độ liên tục
      t.stopT = 0;     // thời gian dừng đứng yên ở đèn vàng (gag của Béo)
      t.gagBeo = false;
      t.gagCoi = false;
      t.amberT = -99;  // throttle toast đèn vàng
      t.hintT = -99;   // throttle toast "đang đi bộ"
      const pl = K.ctx && K.ctx.player && K.ctx.player.state;
      t.hadHelmet = !!(pl && pl.helmet);
      if (pl) pl.helmet = true; // luật chặng: tự động lên mũ; tuột ra giữa chừng là thua
      const imp = K.ctx && K.ctx.state && K.ctx.state.impact;
      t.lastImp = imp ? imp.t : -1; // DOT2 bài học 3: ghi mốc ban đầu, không phạt va chạm từ trước
      const taken = [];
      // spreadPoint trả object {x,z} mới — giữ lại tên chốt (vi/en) cho toast tiến trình
      t.cps = P.cps.map((c) => Object.assign(
        spreadPoint(spot.x + c.dx, spot.z + c.dz, P.minSep, taken, K), { vi: c.vi, en: c.en }));
      K.setBeacon([{ x: t.cps[0].x, z: t.cps[0].z, color: K.KIT.uiGreen, h: 16 }]);
      K.toast('Chặng Ba Đình — luật tuyệt đối: đúng đèn, tốc độ dưới 65 km/h, luôn đội mũ, không va chạm. Một lỗi là bị dừng kiểm tra. Chạm đủ 6 chốt beacon xanh theo thứ tự nhé.',
        'Ba Dinh run — absolute rules: obey the lights, under 65 km/h, helmet on, no collisions. One mistake means a police stop. Touch all 6 green beacons in order.', '#ffd166');
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      if (st.won) return; // thoại đang mở: luật không phán nữa (khung cũng pause đồng hồ)
      const P = def.params;
      st.time -= h;
      if (st.time <= 0) { st.time = 0; K.fail(); return; }
      // Mũ: tuột ra là thua (30_player.js: state.helmet là boolean tự nguyện)
      const pl = K.ctx && K.ctx.player && K.ctx.player.state;
      if (pl && pl.helmet === false) { lawFail(K, 'Tuột mũ rồi — bị dừng kiểm tra!', 'Helmet off — pulled over!'); return; }
      // Va chạm: ctx.state.impact.t đổi giá trị = có va chạm mới (pattern baseline của ch4)
      const imp = K.ctx && K.ctx.state && K.ctx.state.impact;
      if (imp && imp.t !== st.lastImp) { lawFail(K, 'Va chạm rồi — bị dừng kiểm tra!', 'Crashed — pulled over!'); return; }
      const sp = K.speed();
      // Tốc độ: vượt 65 km/h (18 m/s) liên tục quá P.overT giây là thua; về dưới là khỏi phạt
      if (sp > P.maxSpd) {
        st.over += h;
        if (st.over >= P.overT) { lawFail(K, 'Vượt tốc độ cho phép — bị dừng kiểm tra!', 'Speeding — pulled over!'); return; }
      } else st.over = 0;
      // Đèn: ĐỎ mà vẫn chạy (>= P.runSpd) là thua; dừng đúng luật (< runSpd) thì hợp lệ
      const col = lightState(K, K.px(), K.pz(), P.lightR);
      if (col === 'red' && sp >= P.runSpd) { lawFail(K, 'Vượt đèn đỏ — bị dừng kiểm tra!', 'Ran a red light — pulled over!'); return; }
      if (col === 'amber') {
        // Dừng đứng yên ở đèn vàng đủ lâu => gag Béo nguyên văn (một lần duy nhất)
        if (sp <= P.stopSpd) {
          st.stopT += h;
          if (!st.gagBeo && st.stopT >= P.stopHold) {
            st.gagBeo = true;
            K.toast('Béo: "Anh ơi bình thường anh có thế đâu."', 'Beo: "Yo, this is not you, man."', '#ffd166');
          }
        } else st.stopT = 0;
        if (st.t - st.amberT > P.amberGap) {
          st.amberT = st.t;
          K.toast('Đèn vàng — giữ ga nhẹ thôi, chưa cần vượt đâu.', 'Amber light — ease off the throttle, no need to rush.', '#ffd166');
        }
      } else st.stopT = 0;
      // Gag Còi: mở túi ra xem mác (một lần, sau P.coiAt giây)
      if (!st.gagCoi && st.t >= P.coiAt) {
        st.gagCoi = true;
        K.toast('Còi mở túi ra xem: mác "Lui Vuiton".', 'Coy opens the bag to check: a "Lui Vuiton" tag.', '#ffd166');
      }
      // Tiến trình: chốt chỉ tính khi ĐANG trên xe máy (DOT2 bài học 5);
      // tụt xe giữa chừng = toast gợi ý (pattern ch2), không phạt, đồng hồ vẫn chạy.
      const cp = st.cps[st.i];
      if (!cp || K.dist(cp.x, cp.z) > P.hitR) return;
      if (!K.onScooter()) {
        if (st.t - st.hintT > 4) {
          st.hintT = st.t;
          K.toast('Tới chốt rồi — nhưng đang đi bộ. Lên xe đã, Béo đang chờ ngồi sau nhé.',
            'At the checkpoint — but on foot. Get on the bike, Beo is waiting in the seat behind.', '#ffd166');
        }
        return;
      }
      st.i++;
      if (st.i >= st.cps.length) { lawWin(st, def, K); return; }
      K.toast('(' + st.i + '/' + P.cps.length + ') ' + cp.vi + ' — chuẩn luật!',
        '(' + st.i + '/' + P.cps.length + ') ' + cp.en + ' — by the book!', '#8aff6a');
      const nx = st.cps[st.i];
      K.setBeacon([{ x: nx.x, z: nx.z, color: K.KIT.uiGreen, h: 16 }]);
    },
    hud(st, def, en) {
      const P = def.params;
      const n = Math.min(st.i, P.cps.length);
      const t = Math.max(0, Math.ceil(st.time));
      return en
        ? { prog: 'Lawful run ' + n + '/' + P.cps.length + ' · ' + t + 's left', bar: Math.max(0, st.time / P.time) }
        : { prog: 'Đúng luật ' + n + '/' + P.cps.length + ' · còn ' + t + ' giây', bar: Math.max(0, st.time / P.time) };
    },
    end(st, def, K) {
      clearMine(st);
      const pl = K.ctx && K.ctx.player && K.ctx.player.state;
      if (pl && st.hadHelmet !== undefined) pl.helmet = st.hadHelmet; // khôi phục khi thắng lẫn thua
    },
  },
  // ---- 48. Giao hàng & flex — chở hàng qua cầu Long Biên, phong bì 500 triệu là
  // tiền truyện (KHÔNG def.reward, KHÔNG addMoney). Mốc là toạ độ NÚT THẬT của bản
  // đồ (params.cps xé ra trực tiếp, không snap — chúng đã đúng nút); đi bộ tới
  // mốc chỉ bị gợi ý lên xe (pattern 47), hết 300s là trễ hẹn => thua.
  ch10_drop: {
    init(t, def, spot, K) {
      const P = def.params;
      t.mine = [];
      t.time = P.time;
      t.i = 0;
      t.won = false;
      t.posted = false;
      t.hintT = -99; // throttle toast "đang đi bộ"
      t.cps = P.cps.map((c) => ({ x: c.x, z: c.z, vi: c.vi, en: c.en }));
      K.setBeacon([{ x: t.cps[0].x, z: t.cps[0].z, color: K.KIT.uiGreen, h: 16 }]);
      K.toast('Giao hàng: 300 túi "Lui Vuiton" — chạm 4 mốc beacon xanh theo thứ tự: chân cầu Long Biên, đầu dàn thép, bờ đông, rồi cổng kho. Hàng nặng, phải chở bằng xe máy nhé.',
        'Delivery: 300 "Lui Vuiton" bags — touch the 4 green markers in order: Long Bien bridge foot, steel truss start, east bank, then the depot gate. Heavy cargo — ride the bike.', '#ffd166');
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      if (st.won) return; // thoại đang mở: không phán nữa (khung cũng pause đồng hồ)
      const P = def.params;
      st.time -= h;
      if (st.time <= 0) { st.time = 0; K.fail(); return; }
      const cp = st.cps[st.i];
      if (!cp || K.dist(cp.x, cp.z) > P.hitR) return;
      if (!K.onScooter()) {
        if (st.t - st.hintT > 4) {
          st.hintT = st.t;
          K.toast('Tới mốc rồi — nhưng đang đi bộ mà chở 300 túi? Lên xe đã nhé.',
            'At the marker — but on foot with 300 bags? Get on the bike first.', '#ffd166');
        }
        return;
      }
      st.i++;
      if (st.i >= st.cps.length) { dropWin(st, def, K); return; }
      K.toast('(' + st.i + '/' + P.cps.length + ') ' + cp.vi + ': hàng nguyên vát!',
        '(' + st.i + '/' + P.cps.length + ') ' + cp.en + ': cargo intact!', '#8aff6a');
      const nx = st.cps[st.i];
      K.setBeacon([{ x: nx.x, z: nx.z, color: K.KIT.uiGreen, h: 16 }]);
    },
    hud(st, def, en) {
      const P = def.params;
      const n = Math.min(st.i, P.cps.length);
      const t = Math.max(0, Math.ceil(st.time));
      return en
        ? { prog: 'Delivery ' + n + '/' + P.cps.length + ' · ' + t + 's left', bar: Math.max(0, st.time / P.time) }
        : { prog: 'Giao hàng ' + n + '/' + P.cps.length + ' · còn ' + t + ' giây', bar: Math.max(0, st.time / P.time) };
    },
    end(st, def, K) {
      clearMine(st);
    },
  },
  // ---- 49. Ăn mừng Tạ Hiện — dzô theo nhịp: beacon nhấp XANH/ĐỎ theo pha;
  // đứng trong talkR quanh bàn, tới nhịp thì giữ im để cạch ly; sai nhịp (hold
  // tụt 2×) hoặc rời bàn (hold về 0) là ly đó tính lại. Đủ 4 ly => anh Phong
  // bước vào + K.succeed() thường (màn Phây của khung chọn caption, như 46).
  ch10_cheer: {
    init(t, def, spot, K) {
      const P = def.params;
      t.mine = [];
      t.time = P.time;
      t.clock = 0;
      t.hold = 0;
      t.ly = 0;
      t.wasOn = null; // lần tick đầu ép đồng bộ màu beacon theo nhịp
      t.tx = spot.x;
      t.tz = spot.z;
      // Bàn bia: geometry chung (SH) => track st.mine, KHÔNG K.addProp. Hội
      // nhóm: NPC geometry mới mỗi lần => K.addProp cho khung dọn (cleanupMission).
      const gy = groundAt(K, spot.x, spot.z);
      placeMine(t, K, cylM(K, 0x8a5a2b, 1.5, 0.85, spot.x, gy + 0.43, spot.z));
      const crew = [
        { color: 0x4dd0e1, dx: 6, dz: 4 },   // Còi
        { color: 0x7a4adf, dx: -6, dz: 3 },  // Tùng Bốc Đầu
        { color: 0xe75480, dx: -2, dz: -6 }, // Lan
      ];
      for (const m of crew) K.addProp(K.makeNpc(m.color, null), spot.x + m.dx, spot.z + m.dz);
      K.setBeacon([{ x: spot.x, z: spot.z, color: K.KIT.uiGold, h: 14 }]);
      K.toast('Ăn mừng Tạ Hiện — đứng quanh bàn, nhìn beacon: bật XANH là tới nhịp, đứng im để dzô; sai nhịp là tràn ly, rời bàn là tính lại. Dzô đủ 4 ly nhé, cả hội đang chờ.',
        'Ta Hien celebration — stand around the table and watch the beacon: it glows GREEN when you should drink; off-beat spills the glass, stepping away restarts it. Four glasses to finish.', '#ffd166');
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      const P = def.params;
      st.time -= h;
      if (st.time <= 0) { st.time = 0; K.fail(); return; }
      st.clock += h;
      const on = beatOn(st, P);
      if (on !== st.wasOn) {
        // màu beacon nhấp theo nhịp — nhịp phải thấy rõ trên màn hình (CHOI_THAT)
        st.wasOn = on;
        K.setBeacon([{ x: st.tx, z: st.tz, color: on ? K.KIT.uiGreen : K.KIT.uiRed, h: 14 }]);
      }
      if (K.dist(st.tx, st.tz) > P.talkR) { st.hold = 0; return; } // rời bàn: ly đó tính lại
      if (!on) { st.hold = Math.max(0, st.hold - 2 * h); return; } // sai nhịp: tràn ly, tụt tiến độ
      st.hold += h;
      if (st.hold < P.holdNeed) return;
      st.hold = 0;
      st.ly++;
      if (st.ly >= P.lyNeed) { cheerWin(st, def, K); return; }
      K.toast('🍻 Cạch! Dzô! (ly ' + st.ly + '/' + P.lyNeed + ') — chờ nhịp xanh kế tiếp.',
        '🍻 Clink! Down it! (glass ' + st.ly + '/' + P.lyNeed + ') — wait for the next green beat.', '#8aff6a');
    },
    hud(st, def, en) {
      const P = def.params;
      const t = Math.max(0, Math.ceil(st.time));
      const beat = beatOn(st, P)
        ? (en ? 'GREEN BEAT — DZÔ!' : 'Nhịp XANH — DZÔ!')
        : (en ? 'wait for the beat...' : 'chờ nhịp…');
      return en
        ? { prog: 'Glasses ' + st.ly + '/' + P.lyNeed + ' · ' + beat + ' · ' + t + 's left', bar: Math.max(0, st.time / P.time) }
        : { prog: 'Dzô ' + st.ly + '/' + P.lyNeed + ' · ' + beat + ' · còn ' + t + ' giây', bar: Math.max(0, st.time / P.time) };
    },
    end(st, def, K) {
      clearMine(st);
    },
  },
};