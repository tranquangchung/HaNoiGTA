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
// Nhiệm vụ 47 đăng Phây bằng tài khoản Béo, 50 bằng tài khoản anh Phong
// (opts.who của K.succeed theo hợp đồng mở rộng DOT2).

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
  ],
};

export const SPOTS = {
  // Điểm tụ họp: gốc phố Cổ, lệch tây-bắc từ tâm phố cổ (pois.oqCenter).
  hopmat: areaSpot('oqCenter', -60, -40, 'điểm tụ họp', { x: 599, z: -339 }),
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
};