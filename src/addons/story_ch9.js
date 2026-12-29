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

// ---- 41. Đại gia một ngày — ô tô thuê: GLB car_vf thay thân hộp, decal "XE CHO THUÊ" ----
// Geometry/material GLB thuộc cache dùng chung của muon_xe (xe giao thông cũng dùng) →
// KHÔNG dispose ở đây. Chỉ dispose geometry xe hộp bị thay (precedent keepMats của
// upgradeScooter — material trong _mats là cache chung) và material clone khi tint trắng.
const CAR_WHITE = 0xd8d4ca;
function swapCarGlb(st, K) {
  const v = st.veh;
  if (!v || !v.group || !K.ctx.scene) return;
  const body = v.group.children[0];
  if (!body || body.userData.carVf) return;
  import('./muon_xe.js').then((m) => {
    m.createMuon(K.ctx).get('car_vf', (root) => {
      // xe hộp vẫn còn trong scene + nhiệm vụ chưa kết thúc mới thay
      if (!root || st.done || !st.veh || !st.veh.group || !st.veh.group.parent) return;
      const bb = new K.THREE.Box3().setFromObject(root);
      const dx = bb.max.x - bb.min.x, dz = bb.max.z - bb.min.z;
      if (!(dz > 1.0) || dz < dx * 0.6) { console.warn('[m41] swap: bad orient', dx, dz); return; } // model sai hướng/dẹt — giữ xe hộp
      const k = 3.8 / dz;
      root.scale.setScalar(k);
      root.position.set(-((bb.max.x + bb.min.x) / 2) * k, -bb.min.y * k, -((bb.max.z + bb.min.z) / 2) * k);
      const mcache = new Map();
      root.traverse((o) => {
        if (!o.isMesh || !o.material || o.material.name !== 'Material.001') return;
        let nm = mcache.get(o.material);
        if (!nm) { nm = o.material.clone(); nm.color.setHex(CAR_WHITE); mcache.set(o.material, nm); }
        o.material = nm;
      });
      for (let i = body.children.length - 1; i >= 0; i--) {
        const c = body.children[i];
        c.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); // chỉ geometry
        body.remove(c);
      }
      body.add(root);
      body.userData.carVf = root;
      st.glb = root;
      st.glbMats = Array.from(mcache.values());
      if (st.decal) st.decal.mesh.position.z = -(dz * k) / 2 - 0.02;
    });
  }).catch((e) => console.warn('[m41] swap: import fail', e && e.message)); // chưa có GLB — giữ nguyên xe hộp
}
function addDecal(st, K) {
  const v = st.veh;
  if (!v || !v.group || !K.ctx.scene || typeof document === 'undefined') return;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const g2 = cv.getContext('2d');
  g2.fillStyle = '#141a24'; g2.fillRect(0, 0, 512, 128);
  g2.strokeStyle = '#ffd166'; g2.lineWidth = 6; g2.strokeRect(6, 6, 500, 116);
  g2.fillStyle = '#ffd166';
  g2.font = 'bold 64px sans-serif';
  g2.textAlign = 'center'; g2.textBaseline = 'middle';
  g2.fillText('XE CHO THUÊ', 256, 68);
  const tex = new K.THREE.CanvasTexture(cv);
  if ('colorSpace' in tex && K.THREE.SRGBColorSpace) tex.colorSpace = K.THREE.SRGBColorSpace;
  const geo = new K.THREE.PlaneGeometry(0.84, 0.21);
  const mat = new K.THREE.MeshBasicMaterial({ map: tex, side: K.THREE.FrontSide });
  const mesh = new K.THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.60, -1.89);
  mesh.rotation.y = Math.PI; // hướng ra sau xe: nhìn từ sau đọc đúng chiều, không ngược
  v.group.add(mesh);
  st.decal = { mesh, geo, mat, tex };
}

// ------------------------------------------------------------------ chuỗi thoại 42
// Soi sổ đỏ THẬT: mỗi TRANG là một sổ đỏ hiện lên từng dòng (diện tích, chủ sử
// dụng, ngày cấp…) — người chơi chỉ ra dòng VÔ LÝ bằng 1–3 hoặc chuột. Trang 1 cố
// định giấu lỗi gốc (quy hoạch là ĐẤT AO nhưng sổ ghi "đất ở" — gậy cho nhiệm vụ
// 45); trang 2-3 có 2 biến thể ngẫu nhiên mỗi lượt. Bắt đúng >= sodoNeed trang →
// Quang Xích chốt vốn: CẢ ba phương án góp đều dẫn tới góp 3 triệu — kết truyện
// không đổi (KICH_BAN_50 nhiệm vụ 42). Không còn đồng hồ; thiếu lỗi → THUA.
function landAsk(st, def, K) {
  st.asking = true;
  const pg = st.pageData[st.page];
  st.optsNow = shuffled(pg.opts);
  const lines = [{ sp: 'Chị Hằng', vi: 'Trang ' + (st.page + 1) + ' đây: ' + pg.title + '. Em cứ xem thoải mái, sổ thật trăm phần trăm!' }];
  lines.push({ sp: 'Minh', vi: pg.ask });
  K.talk(lines, { choices: st.optsNow, onPick: (c) => landReply(st, def, c, K) });
}
function landReply(st, def, c, K) {
  if (!st.asking) return;
  st.asking = false;
  const P = def.params;
  const q = st.pageData[st.page].quip;
  if (c && c.ok) {
    st.found++;
    K.toast((q ? q.vi + ' ' : '') + 'Đúng rồi! (' + st.found + '/' + P.sodoNeed + ')',
      (q ? q.en + ' ' : '') + 'Got it! (' + st.found + '/' + P.sodoNeed + ')', '#8aff6a');
  } else {
    K.toast('Dòng này bình thường mà. Chị Hằng cười: "Chị lật trang sau nhé."',
      'That line checks out — wrong page. Ms. Hang: "No worries, next page."', '#ffd166');
  }
  st.page++;
  if (st.page < P.sodoPages.length) { landAsk(st, def, K); return; }
  if (st.found >= P.sodoNeed) {
    st.foundSodo = true;
    K.toast('Trên quy hoạch, mảnh này là CÁI AO! Có vấn đề rồi!',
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
    sp: 'Quang Xích',
    vi: st.foundSodo
      ? 'Em tinh mắt đấy! Nhưng mà sổ sai chứ đất có sai đâu. Đất đẹp, sắp có metro, sắp lên quận. Góp 3 triệu đi em!'
      : 'Thấy chưa, sổ sạch bong! Đất này sắp có metro, sắp lên quận. Góp 3 triệu đi em!',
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
  K.toast('Chưa mua thì thôi, nghĩ kỹ rồi quay lại nhé.',
    'Not buying yet — the stall is still there, golden flag still planted. Think it over, then come back.', '#ffd166');
}
// câu chốt và bài đăng theo đúng cái túi đã mua ("fake 1" dùng bản trong CHAPTER)
const GIFT_END = {
  auth: {
    joke: 'Túi thật 3 triệu, cô ấy cất kỹ trong tủ. Đi chợ vẫn xách túi ni lông.',
    captions: [
      CAP('Tặng em chiếc túi hiệu nhân ngày sinh nhật 👜❤️', '@nguoithuong', 'đẹp lắm anh ạ, từ mai mình ăn mì tôm nhé'),
      CAP('Món quà không quan trọng, quan trọng là tấm lòng.', '@beo_tahien', 'tấm lòng 3 triệu à mày'),
      CAP('Hàng hiệu, chuẩn thật, bao kiểm tra.', '@nguoithuong', 'kiểm tra rồi, thật ❤️'),
    ],
  },
  cheap: {
    joke: 'Túi 80 nghìn, mua hai tính một. Cô ấy hỏi: "Thế cái thứ hai anh tặng ai?"',
    captions: [
      CAP('Tặng em chiếc túi nhân ngày sinh nhật 👜❤️', '@nguoithuong', 'quai rơi rồi anh ạ 🙂'),
      CAP('Món quà không quan trọng, quan trọng là tấm lòng.', '@nguoithuong', 'tấm lòng 80 nghìn 🙂'),
      CAP('Yêu nhau không tính toán. Người ta tính hộ rồi.', '@nguoithuong', 'anh quên bóc giá đấy'),
    ],
  },
};
function giftBuy(st, def, K) {
  const s = st.buy;
  const P = def.params;
  const tgt = st.target;
  const ps = K.ctx.player && K.ctx.player.state;
  if (ps && typeof ps.money === 'number' && s.cost) {
    if (ps.money < s.cost) {
      K.toast('Chủ sạp liếc cái ví: "Túi ' + s.price + ', ví em có ' + Math.max(0, Math.round(ps.money)).toLocaleString('vi-VN') + 'đ. Em sờ thêm tí nữa rồi sang sạp khác nhé."',
        'Not enough money for this one — try a cheaper stall.', '#ffb35c');
      return;
    }
    K.addMoney(-s.cost);
    K.toast('Đã trả ' + s.price, 'Paid ' + s.price, '#ffb35c');   // code45: no − sign
  }
  if (s.kind === 'auth') {
    K.toast('Đúng sở thích! ' + tgt + ' cười tít mắt, không dỗi câu nào.',
      'Right on! ' + tgt + ' is visibly happy — no sulking, no nagging.', '#8aff6a');
    K.succeed([{
      sp: tgt,
      vi: st.forLan
        ? 'Quà đẹp lắm, cảm ơn anh nhé. Sinh nhật này vui hơn hẳn.'
        : 'Hàng thật à? Anh lấy đâu ra 3 triệu thế? ...Thôi em không hỏi nữa, em thích lắm!',
    }], GIFT_END.auth);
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
    K.toast('Dỗi đủ ' + P.sulkMax + ' — CHIA TAY THẬT rồi. Quà thì cô ấy cầm về, mai Minh vẫn phải chạy xe.',
      'Three sulks — a real BREAKUP. But the story still moves on: gift given, tomorrow still needs riding.', '#ff4d6d');
  }
  K.succeed([{
    sp: tgt,
    vi: s.kind === 'fake'
      ? (st.forLan ? 'Bạn bè với nhau mà anh cũng lừa em à? Quà thì em nhận, nhưng em giận đấy.' : 'Lui Vuiton... Người ta lùi lại, còn tình cảm mình thì sao tiến được hả anh?')
      : (st.forLan ? 'Anh quên bóc giá rồi này. 80 nghìn...' : '80 nghìn... hôm trước anh đổ xăng còn 100 nghìn cơ mà.'),
  }], s.kind === 'fake' ? undefined : GIFT_END.cheap);
}

export const CHAPTER = {
  id: 9,
  title: 'Chương 9 — Đỉnh nóc kịch trần',
  quote: 'Nhìn ngoài là cái ao, nhìn kỹ thì... đúng là cái ao thật.',
  missions: [
    // ---- 41. Đại gia một ngày (trước là "Flex" chụp ảnh — đã thay bằng nhiệm vụ lái ô tô) ----
    {
      id: 'ch9m41', num: 41, title: 'Đại gia một ngày', type: 'ch9_car', hoso: false,
      giver: {
        name: 'Béo',
        short: 'Béo',
        where: { vi: 'Quán cà phê góc hồ Gươm', en: 'Coffee corner, Hoan Kiem Lake' },
        objVi: 'Tìm Béo — quán cà phê góc hồ Gươm (Q để nói chuyện)',
        objEn: 'Find Beo — the coffee corner on Hoan Kiem Lake (press Q to talk)',
        spot: 'dangphay',
      },
      intro: [
        { sp: 'Béo', vi: 'Minh! Tao thuê cho mày con ô tô một ngày. Cả phố sẽ tưởng mày giàu.' },
        { sp: 'Minh', vi: 'Đi thuê thì giàu kiểu gì?' },
        { sp: 'Béo', vi: 'Thì đừng nói là thuê! Tao lỡ đăng Facebook: "Minh mới mua ô tô, ai đi nhờ cứ gọi."' },
        { sp: 'Minh', vi: 'Thế có ai gọi không?' },
        { sp: 'Béo', vi: 'Ba người. Chở cho khéo, xước xe là lộ ngay.' },
      ],
      objective: {
        vi: 'Lái ô tô đón rồi trả 3 người trong 9 phút. Va mạnh 4 lần là móp xe, thua.',
        en: 'Drive the car to pick up and drop off 3 people within 9 minutes. Four hard hits dent the car — you lose.',
      },
      params: {
        time: 540, crashMax: 4, pickR: 7, dropR: 7, backR: 8, sep: 45,
        // 6 điểm trên vòng hồ (home 1.35 rad, bước 2π/7 — mỗi chặng ~250-300 m đường đủ rộng)
        angles: [2.248, 3.145, 4.043, 4.94, 5.838, 0.453],
        pax: [
          {
            name: 'Bà Tư', who: 'Bà Tư', shirt: 0x8d5a97,
            pick: 'Ô tô mới à? Sao thơm mùi xe khách thế con?',
            pickEn: 'Is this car new? Why does it smell like a tourist bus, dear?',
            drop: 'Bà thấy tờ giấy thuê xe dưới ghế rồi. Bà không nói đâu.',
            dropEn: 'I saw the rental papers under the seat. I won\'t say a word.',
          },
          {
            name: 'anh Phong', who: 'anh Phong', shirt: 0x2f4a6a,
            pick: 'Xe đẹp đấy. Cho anh đi nhờ về phường, tiện thể xem giấy tờ xe luôn.',
            pickEn: 'Nice car. Give me a lift back to my ward — and let me see the papers too.',
            drop: 'Giấy tờ ghi tên cửa hàng cho thuê. Anh em mình biết thế thôi nhé.',
            dropEn: 'The papers are in the rental shop\'s name. Just between us, yeah.',
          },
          {
            name: 'Lan', who: 'Lan', shirt: 0xe75480,
            pick: 'Anh Minh mua xe thật à? Sao sau xe dán chữ XE CHO THUÊ?',
            pickEn: 'Did Minh really buy a car? Why does the back say FOR HIRE?',
            drop: 'Đi xe máy với anh vẫn vui hơn. Đỡ phải giả vờ.',
            dropEn: 'Rolling pillion with you is still more fun. Less pretending.',
          },
        ],
      },
      success: [
        { sp: 'Béo', vi: 'Cả phố tin mày giàu rồi! Bác tao vừa nhắn hỏi vay tiền mày kìa.' },
        { sp: 'Minh', vi: 'Đỉnh nóc kịch trần! ...Khoan, vay bao nhiêu cơ?' },
      ],
      fail: [
        { sp: '', vi: 'Xe móp đầu, cửa hàng gọi ba cuộc. Cả phố biết là xe đi thuê.' },
      ],
      timeoutFail: [
        { sp: '', vi: 'Hết 9 phút. Béo gọi ba cuộc: "Muộn giờ trả xe rồi! Cả phố biết là mày đi thuê đấy."' },
      ],
      joke: 'Khoe ô tô mới. Bình luận đầu tiên: "Hôm qua còn nợ tao 20k."',
      captions: [
        CAP('Xe mới đây cả phố ơi! Ai đi nhờ cứ gọi Minh 👑', '@anh_xeom2', 'giấy đăng ký xe đâu rồi anh?'),
        CAP('Đỉnh nóc kịch trần 🚗💨', '@baTu_nuocche', 'bà vừa thấy tờ thuê xe dưới ghế'),
        CAP('Có ô tô rồi, từ nay mưa nắng không lo.', '@lan_shop', 'sau xe dán chữ XE CHO THUÊ kìa anh'),
      ],
    },
    // ---- 42. Đất nền ven đô ----
    {
      id: 'ch9m42', num: 42, title: 'Đất nền ven đô', type: 'ch9_land', hoso: false, cost: 3000000,   // the share is really paid when the paper is signed
      needLine: { sp: 'Quang Xích', vi: 'Ví em có {M} thôi à? Một suất góp là {N} em ơi! Đất thì anh giữ hộ được, chứ giá thì anh chịu. Đi kiếm thêm đi!' },
      giver: {
        name: 'Quang Xích',
        short: 'Quang Xích',
        where: { vi: 'Lễ mở bán đất nền ven đô', en: 'Suburban land-plot sales opening' },
        objVi: 'Tìm Quang Xích — lễ mở bán đất nền ven đô (Q để nói chuyện)',
        objEn: 'Find Quang Xich — the suburban land-plot sales opening (press Q to talk)',
        spot: 'bandatsodo',
      },
      intro: [
        { sp: 'Quang Xích', vi: 'Minh ơi! Dạo này thấy em trên Facebook giàu lắm! Chiều nay anh mở bán đất ven đô, lô góc, sắp có metro!' },
        { sp: 'Quang Xích', vi: 'Đất có sổ đỏ hẳn hoi, chị Hằng giữ hết. Em cứ vào mà xem, xem thoải mái!' },
        { sp: 'Minh', vi: 'Em chỉ có 3 triệu để dành thôi, mua được mấy viên gạch hả anh?' },
        { sp: 'Quang Xích', vi: '3 triệu là góp được một suất rồi! Em để xe ngoài đường, đi bộ chen vào nhé, khách đông lắm.' },
        { sp: 'Quang Xích', vi: 'Khách thật hết đấy em ạ. Anh thuê... à nhầm, anh mời từ sáng.' },
      ],
      objective: {
        vi: 'Để xe bên đường, đi bộ tới bàn chị Hằng. Xem 3 trang sổ đỏ, mỗi trang có một chỗ sai. Chỉ đúng 2 trang là được.',
        en: 'Park up, push through the crowd on FOOT to Ms. Hang\'s table. Inspect 3 title-deed pages and point out the absurd line — 2 pages correct is a pass.',
      },
      params: {
        tableR: 3.5, crowd: 12, sep: 5, scripters: 3,
        sodoNeed: 2,
        // trang 1 CỐ ĐỊNH (gậy nhiệm vụ 45); trang 2-3 random 1 trong 2 biến thể
        sodoPages: [
          Object.assign({ title: 'thông tin đất' }, { lines: ['Diện tích: 32 m²', 'Loại đất: đất ở, khu dân cư mới', 'Ghi chú: bốn phía là ao, ở giữa cũng là ao'], ask: 'Sổ đỏ này sai ở chỗ nào?',
              quip: { vi: 'Minh: "Thế em mua đất hay mua cái ao hả chị?"', en: 'Minh: "So am I buying land or a pond?"' },
              opts: [
                { vi: 'Diện tích: 32 m²', ok: false },
                { vi: 'Loại đất: đất ở, khu dân cư mới', ok: false },
                { vi: 'Ghi chú: bốn phía là ao, ở giữa cũng là ao', ok: true } ] }),
          { title: 'số thửa', variants: [
            { lines: ['Số thửa: 128', 'Diện tích: 32 m²', 'Ngày cấp: 32/13/2021'], ask: 'Sổ đỏ này sai ở chỗ nào?',
              quip: { vi: 'Minh: "Ngày 32 tháng 13 là ngày nào hả chị?"', en: 'Minh: "Which day is 32/13?"' },
              opts: [
                { vi: 'Số thửa: 128', ok: false },
                { vi: 'Diện tích: 32 m²', ok: false },
                { vi: 'Ngày cấp: 32/13/2021', ok: true } ] },
            { lines: ['Ngày cấp: 10/10/2020', 'Số thửa: 128', 'Nguồn gốc: đất do cá trôi bồi lên'], ask: 'Sổ đỏ này sai ở chỗ nào?',
              quip: { vi: 'Minh: "Cá trôi nào bồi được cả mảnh đất hả chị?"', en: 'Minh: "What fish builds a whole plot?"' },
              opts: [
                { vi: 'Ngày cấp: 10/10/2020', ok: false },
                { vi: 'Số thửa: 128', ok: false },
                { vi: 'Nguồn gốc: đất do cá trôi bồi lên', ok: true } ] } ] },
          { title: 'bản đồ', variants: [
            { lines: ['Hình vẽ: một con cá chép', 'Tỉ lệ: 1/200', 'Hướng nhà: Đông Nam'], ask: 'Sổ đỏ này sai ở chỗ nào?',
              quip: { vi: 'Minh: "Bản đồ đất mà lại vẽ con cá chép ạ?"', en: 'Minh: "Why is the land map a drawing of a carp?"' },
              opts: [
                { vi: 'Hình vẽ: một con cá chép', ok: true },
                { vi: 'Tỉ lệ: 1/200', ok: false },
                { vi: 'Hướng nhà: Đông Nam', ok: false } ] },
            { lines: ['Tỉ lệ: 1/200', 'Hướng nhà: Đông Nam', 'Đường vào: chèo thuyền 5 phút'], ask: 'Sổ đỏ này sai ở chỗ nào?',
              quip: { vi: 'Minh: "Sáng em đi làm bằng thuyền à chị?"', en: 'Minh: "So I row to work every morning?"' },
              opts: [
                { vi: 'Tỉ lệ: 1/200', ok: false },
                { vi: 'Hướng nhà: Đông Nam', ok: false },
                { vi: 'Đường vào: chèo thuyền 5 phút', ok: true } ] } ] },
        ],
        pitchOpts: [
          { vi: 'Góp luôn! Em ký ngay đây!', reply: { vi: 'Minh ký cái rẹt. Quang Xích bắt tay thật chặt, tay kia cầm 3 triệu.', en: 'Minh signs. 3 million changes hands, Quang Xich shakes his hand hard.' } },
          { vi: 'Để em về nghĩ thêm đã anh.', reply: { vi: 'Quang Xích: "Nghĩ gì nữa, có người đang rút ví kìa!" Minh sợ mất phần, ký luôn.', en: 'Quang Xich: "What\'s there to think about, this plot has been held for barely an hour!" — by the time he thinks, the slot is under Minh\'s name.' } },
          { vi: 'Em không góp đâu, tiền em còn việc khác.', reply: { vi: 'Quang Xích: "Ừ, anh có ép đâu. Tội cái metro, nó cứ chờ em mãi." Minh thấy có lỗi với cái metro, ký luôn.', en: 'Quang Xich: "3 million, we chip in together — consider it a night out!" — somehow Minh\'s hand is already holding the pen.' } },
        ],
      },
      success: [
        { sp: 'Quang Xích', vi: 'Chúc mừng chủ đất! Từ giờ ra đường nhớ đi đứng cho ra dáng chủ đất nhé!' },
        { sp: 'Quang Xích', vi: 'À em ký nốt mặt sau cho anh. Thủ tục ấy mà, không phải đọc đâu!' },
        { sp: 'Minh', vi: '3 triệu này là ba tháng em nhịn ăn sáng đấy anh ạ. Mà sao quyển sổ đỏ này phai màu ra tay em thế?' },
      ],
      fail: [
        { sp: '', vi: 'Chưa tìm ra chỗ sai thì chị Hằng đã gập sổ lại cái "bộp". Thử lại nhé, đọc kỹ từng dòng.' },
      ],
      joke: '"Toàn khách thật em ạ." Một khách thật cầm tờ giấy đọc to: "Ôi đất đẹp quá, mở ngoặc, cười to, đóng ngoặc."',
      captions: [
        CAP2('Chính thức thành chủ đất 🏡 sắp có metro, sắp lên quận',
          { user: '@hang_sodo', text: 'sổ đỏ trao tay 🙏' },
          { user: '@baTu_nuocche', text: 'sắp có là chưa có cháu ạ' }),
        CAP('Đầu tư thông minh: mua đất trước khi có... đất.', '@quangxich_official', 'anh em mình phát tài 🤝'),
        CAP('Sổ đỏ hơi hồng nhưng tâm hồn đỏ.', '@lan_shop', 'anh đừng mua 😭'),
      ],
    },
    // ---- 43. Sinh nhật người thương ----
    {
      id: 'ch9m43', num: 43, title: 'Sinh nhật người thương', type: 'ch9_gift', hoso: false, need: 80000,
      needLine: { sp: 'Béo', vi: 'Có {M} mà đòi mua quà? Cái túi rẻ nhất cũng {N}. Đi kiếm tiền đi, tao giữ mồm hộ cho!' },
      giver: {
        name: 'Béo',
        short: 'Béo',
        where: { vi: 'Khu quà sinh nhật, phố cổ', en: 'Birthday gift stalls, Old Quarter' },
        objVi: 'Tìm Béo — khu quà sinh nhật, phố cổ (Q để nói chuyện)',
        objEn: 'Find Beo — the birthday gift stalls, Old Quarter (press Q to talk)',
        spot: 'chuabinh',
      },
      intro: [
        { sp: 'Béo', vi: 'Minh! Hôm nay sinh nhật người ta mà mày còn ngồi đây à? Đi mua quà đi! Con gái ai chẳng thích túi xách!' },
        { sp: 'Béo', vi: 'Gần đây có ba chỗ bán: hàng thật 3 triệu, hàng "fake 1" 300 nghìn, hàng chợ 80 nghìn.' },
        { sp: 'Minh', vi: '"Fake 1" là giả một phần thôi hả?' },
        { sp: 'Béo', vi: 'Là giả một trăm phần trăm, nhưng giả rất có tâm. Mác nó ghi "Lui Vuiton", nhìn lướt qua thì cũng... thôi đừng để người ta nhìn kỹ.' },
        { sp: 'Béo', vi: 'Mua đồ giả hay đồ rẻ là người ta dỗi, dỗi đủ ba lần là chia tay đấy. Tính cả mấy lần trước nhé. Nhanh lên, sắp hết ngày rồi!' },
      ],
      objective: {
        vi: 'Mua quà sinh nhật ở một trong ba sạp: hàng thật, hàng "fake 1" hay hàng chợ. Hàng thật thì cô ấy vui, còn lại là cô ấy dỗi. Dỗi đủ 3 lần là chia tay.',
        en: 'Buy a birthday gift at one of the three stalls. The authentic bag pleases her; fake or cheap makes her sulk — and sulks pile up across chapters.',
      },
      params: {
        time: 180, stallR: 3.5, sulkMax: 3, sep: 26,
        stalls: [
          { kind: 'auth', cost: 3000000, price: '3.000.000đ', col: 0xffd166, pitch: 'Túi chính hãng 100%, có cả phiếu bảo hành! Em sờ thử đi, sờ thôi cũng thấy đắt!' },
          { kind: 'fake', cost: 300000, price: '300.000đ', col: 0xc0c0c0, pitch: 'Hàng "fake 1" đây! Giống thật tới mức hàng thật nhìn vào còn phải ngượng!' },
          { kind: 're', cost: 80000, price: '80.000đ', col: 0x9aa0a6, pitch: '80 nghìn một cái, mua hai tính một! Cái quai rơi ra thì buộc lại, vẫn đẹp!' },
        ],
        giftOpts: [
          { vi: 'Mua ngay!', ok: true },
          { vi: 'Để tôi suy nghĩ đã', ok: false },
        ],
      },
      success: [
        { sp: '', vi: 'Tặng quà xong rồi. Vui hay dỗi thì cũng đã qua một cái sinh nhật.' },
      ],
      fail: [
        { sp: '', vi: 'Hết ngày rồi mà chưa mua được quà. Béo: "Mày cứ bảo với người ta là lịch nhà mày chậm một hôm."' },
      ],
      joke: 'Mua túi "fake 1". Cô ấy lật đáy túi lên đọc: "Lui Vuiton à anh?"',
      captions: [
        CAP('Tặng em chiếc túi hiệu nhân ngày sinh nhật 👜❤️', '@nguoithuong', 'Lui Vuiton 🙂'), // code165: bỏ "(dỗi lần 1/3)" hardcode — số dỗi thật tích luỹ xuyên chương, hiện ở toast riêng
        CAP('Món quà không quan trọng, quan trọng là tấm lòng.', '@nguoithuong', 'tấm lòng cũng fake à anh'),
        CAP('Hàng hiệu, chuẩn thật, bao kiểm tra.', '@nguoithuong', 'kiểm tra rồi 🙂'),
      ],
    },
    // ---- 44. Nghe lén ông bán đất ----
    {
      id: 'ch9m44', num: 44, title: 'Nghe lén ông bán đất', type: 'ch9_listen', hoso: false,
      giver: {
        name: 'Lan',
        short: 'Lan',
        where: { vi: 'Quán nước gần quán hẻm, phố cổ', en: 'Tea stand near the alley eatery, Old Quarter' },
        objVi: 'Tìm Lan — quán nước gần quán hẻm, phố cổ (Q để nói chuyện)',
        objEn: 'Find Lan — the tea stand near the alley eatery, Old Quarter (press Q to talk)',
        spot: 'nghelo',
      },
      intro: [
        { sp: 'Lan', vi: 'Anh góp cho ông Quang Xích 3 triệu mua đất rồi mà chưa được xem đất lần nào. Em sợ ông ấy lừa anh.' },
        { sp: 'Lan', vi: 'Ông ấy đang gọi điện ở cái quán trong ngõ. Anh ra nấp sau quán, nghe thử xem ông ấy có lừa anh không.' },
        { sp: 'Minh', vi: 'Nghe lén thì kỳ cục lắm em ơi. Mà... quán ấy có trà đá không?' },
        { sp: 'Lan', vi: 'Anh đi bộ nhé, xe anh nổ to cả phố nghe thấy. Với lại quanh quán có hai người canh đấy, đừng để họ nhìn thấy.' },
      ],
      objective: {
        vi: 'Đi bộ tới quán trong ngõ, nấp sau quán, nghe xem Quang Xích có lừa tiền đất của Minh không. Bị người canh nhìn thấy 3 lần hoặc hết 150 giây là thua.',
        en: 'Walk to the alley eatery and hide behind it to eavesdrop on Quang Xich\'s call. Three sightings by the lookouts, or 150 seconds gone, and it\'s over.',
      },
      params: {
        time: 150, eaveR: 2.5, holdNeed: 4, seeMax: 3, visionR: 14, halfFov: 0.6, spotCool: 6, stallR: 5, patrolSpd: 2.2,
      },
      success: [
        { sp: 'Quang Xích', vi: 'Nó góp 3 triệu rồi chị ạ. Đất đâu mà đất, cái ao cá ấy mà! Để em chặn số nó luôn.' },
        { sp: 'Minh', vi: 'Ơ... số vừa bị chặn là số tao đấy.' },
        { sp: 'Lan', vi: 'Em bảo rồi mà... Thôi, anh đừng buồn. Để em pha cho cốc trà, không lấy tiền.' },
      ],
      fail: [
        { sp: 'Lan', vi: 'Thôi bỏ đi anh. Mà lần sau nấp thì đừng có hắt hơi.' },
      ],
      joke: 'Đất thì ảo. Nút chặn thì bấm thật.',
      captions: [
        CAP('Tin người là đẹp. Tin người trên mạng là ngu. Tôi vừa đẹp vừa ngu.', '@quangxich_official', '(đã chặn bạn)'),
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
        where: { vi: 'Lô đất ven đô — chỗ Quang Xích mở bán', en: 'The suburban plot — where Quang Xich held the sales opening' },
        objVi: 'Tìm Béo — lô đất ven đô (Q để nói chuyện)',
        objEn: 'Find Beo — the suburban plot (press Q to talk)',
        spot: 'lodat',
      },
      intro: [
        { sp: 'Béo', vi: 'Minh ơi! Tao vừa ra xem lô đất của mày. Nó là một cái AO CÁ!' },
        { sp: 'Minh', vi: 'Thế còn cái biển "SẮP CÓ METRO"?' },
        { sp: 'Béo', vi: 'Cắm ở giữa ao! Có con cá rô đang đậu... à con cò đang đậu. Mà tao cũng góp tiền vào đấy, tao cầm cả cái xe rồi!' },
        { sp: 'Béo', vi: 'Còn tờ giấy mày ký hôm ấy: mặt trước là góp 3 triệu, mặt sau là vay Đại ca 500 triệu! Mày có đọc mặt sau không đấy?' },
        { sp: 'Minh', vi: 'Tao tưởng mặt sau là quảng cáo...' },
        { sp: 'Béo', vi: 'Người ta đang tới xiết xe mày, xiết luôn quán nước Bà Tư vì bà trót đứng ra bảo lãnh cho mày. Lan vừa nghe tin mày ký vay 500 triệu mà không đọc, giận đùng đùng. Mày chỉ kịp chạy tới MỘT chỗ thôi!' },
        { sp: 'Béo', vi: 'Chọn nhanh lên! Không kịp cái nào là mất trắng, còn đúng cái nịt đấy!' },
      ],
      objective: {
        vi: 'Chỉ kịp cứu MỘT trong ba thứ: quán nước Bà Tư, cái xe, hay tình bạn với Lan. Tới lá cờ nào là cứu được thứ đó. Hết 150 giây mà chưa tới đâu là mất trắng.',
        en: 'Save only ONE of three things in the Old Quarter before the 150 seconds run out — reach its flag to save it. Save nothing and you lose everything.',
      },
      params: { time: 150, reachR: 6, pondR: 11 },
      success: [
        { sp: 'Béo', vi: 'Còn người là còn của mày ạ. Tao thì còn đúng cái nịt.' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ! Quán, xe, tình bạn: MẤT TRẮNG cả ba. Còn lại một cái ao, mà cũng chẳng phải của mình.' },
      ],
      joke: 'Cứu được một, mất hai, còn lại cái nịt. Mà cái nịt cũng đang nằm ngoài tiệm cầm đồ.',
      captions: [
        CAP('Chủ đất có hướng hồ. Hồ có cá. Cá có metro.', '@hang_sodo', '(tài khoản không còn tồn tại)'),
        CAP('Còn đúng cái nịt. Cái nịt cũng đang nằm ngoài tiệm cầm đồ.', '@daica_hangbac', 'nợ anh 500 triệu nhé em'),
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
  // Quán hẻm nơi Quang Xích gọi điện — tây nam phố cổ (pois.oqCenter {x:599,z:-339}),
  // quán nằm sâu hơn ~34 m so với điểm gặp của Lan.
  nghelo: areaSpot('oqCenter', -80, 60, 'quán hẻm', { x: 599, z: -339 }),
  // Lô đất "view hồ" hóa ra là ao cá — rìa đông khu đô thị mới
  // (pois.modern {x:690,z:700}), trong dải đất san lấp. Offset (90,-240) rơi
  // ĐÚNG nút đường trống (780,460) trên trục ngang phía nam Phố Cổ. Vị trí cũ
  // (780,700) nằm trong túi đất phía nam: cạnh duy nhất thoát khỏi túi,
  // (780,580)→(780,460), xuyên qua collider tòa nhà 2636 (probe bản đồ thật)
  // nên xe không bao giờ ra khỏi túi — điểm meet phải đứng trên đường trống.
  lodat: areaSpot('modern', 90, -240, 'lô đất ven đô', { x: 690, z: 700 }),
};

// Lời thoại thành công của nhiệm vụ 45, theo thứ đã cứu được
function rescuePre(kind) {
  if (kind === 'quan') {
    return [{ sp: 'Béo', vi: 'Quán Bà Tư còn nguyên! Bàn ghế, ấm trà còn đủ cả! Còn hai thứ kia thì... thôi, uống trà đi đã.' }];
  }
  if (kind === 'xe') {
    return [{ sp: 'Béo', vi: 'Cái xe còn nguyên! Mày chạy bộ tới cứu xe mà nhanh hơn cả đi xe.' }];
  }
  return [{ sp: 'Lan', vi: 'Mất hết mà anh lại chạy tới đây à? ...Ngốc thế. Thôi vào đây uống cốc trà.' }];
}

export const TYPES = {
  // ---- 41. Đại gia một ngày — lái ô tô thuê đón/trả 3 người quanh hồ, xước 4 lần là lộ ----
  ch9_car: {
    init(st, def, spot, K) {
      const P = def.params;
      st.mine = [];
      st.i = 0; st.time = P.time; st.crash = 0;
      st.lastCrash = -99; st.nagT = -99; st.lastLeg = -1; st.lastBx = 0; st.lastBz = 0;
      st.over = false; st.done = false;
      st.veh = null; st.glb = null; st.glbMats = null; st.decal = null;
      const lake = lakeOf(K);
      const taken = [{ x: spot.x, z: spot.z }];
      st.pts = P.angles.map((a) => {
        const d = K.dryPoint(lake.x + Math.cos(a) * lake.rx * 1.22, lake.z + Math.sin(a) * lake.rz * 1.22);
        const p = spreadPoint(d.x, d.z, P.sep, taken, K);
        taken.push(p);
        return p;
      });
      // onCrash bắn MỖI khung hình khi impact > 6 → nguội 1.2 s theo đồng hồ nhiệm vụ
      st.onHit = (imp) => {
        if (st.over || st.done) return;
        if (st.t - st.lastCrash < 1.2) return;
        st.lastCrash = st.t;
        st.crash++;
        K.toast('Xước xe rồi! (' + st.crash + '/' + P.crashMax + ')',
          'The car got dented! (' + st.crash + '/' + P.crashMax + ')', '#ff4d6d');
        if (st.crash >= P.crashMax) { st.over = true; K.fail(); }
      };
      // Xe thuê trắng cạnh điểm gặp, theo hướng người chơi đang nhìn
      const pl = (K.ctx && K.ctx.player) || {};
      const ps = pl.state || pl;
      const h = ps.heading || 0;
      const fx = Math.sin(h), fz = Math.cos(h);
      st.home = { x: spot.x + fx * 2.4, z: spot.z + fz * 2.4 };
      if (K.ctx && K.ctx.vehicleTypes && K.ctx.vehicleTypes.car) {
        try {
          st.veh = K.ctx.vehicleTypes.car({
            x: st.home.x, z: st.home.z, heading: h, colorIdx: 6,
            onCrash: (imp) => { try { st.onHit(imp); } catch (_) {} },
          });
        } catch (_) { st.veh = null; }
      }
      if (st.veh) { swapCarGlb(st, K); addDecal(st, K); }
      // Béo đứng cạnh xe (xe máy của Minh vẫn để chỗ cũ — không đụng gì)
      st.beo = { x: spot.x + fz * 1.6, z: spot.z - fx * 1.6 };
      K.addProp(K.makeNpc(0xffb84d, null, 'Béo'), st.beo.x, st.beo.z);
      // 3 hành khách chờ tại 6 điểm trên vòng hồ (đón ở điểm chẵn, trả ở điểm lẻ)
      st.paxL = P.pax.map((q, i2) => {
        const pt = st.pts[i2 * 2];
        // stub nguyên thủy: chế độ không scene (smoke) — board/alight đồng bộ
        const stub = {
          gone: false, st: 'wait', name: q.name,
          grp: { position: { x: pt.x, y: 0, z: pt.z } },
          board(o) {
            if (this.st === 'wait' || this.st === 'idle') { this.st = 'seat'; if (o && o.onSeated) o.onSeated(this); }
          },
          alight(o) {
            if (this.st === 'seat') { this.st = 'idle'; if (o && o.after) o.after(this); }
          },
          respawn() {}, dispose() { this.gone = true; },
        };
        if (!K.pax) return stub;
        const custom = K.realPerson ? K.realPerson(q.shirt, q.who) : undefined;
        const p = K.pax({ x: pt.x, z: pt.z, custom: custom || undefined, name: q.name });
        return p || stub;
      });
      K.setBeacon([{ x: st.pts[0].x, z: st.pts[0].z, color: 0x9aa0a6, h: 2.2 }]);
      K.toast('Xe thuê màu trắng ngay cạnh Béo, bấm E để lên',
        'The white rental car is next to Beo — press E to get in', '#ffd166');
    },
    tick(h, st, def, K) {
      if (K.dead() || st.over) return;
      const P = def.params;
      st.time -= h;
      if (st.time <= 0) { st.time = 0; st.over = true; K.fail(def.timeoutFail); return; }
      const v = st.veh;
      const pl = (K.ctx && K.ctx.player) || {};
      const ps = pl.state || pl;
      const onCar = !ps.onFoot && !!ps.vehicle && (!v || ps.vehicle === v);
      const wrongVeh = !ps.onFoot && !!ps.vehicle && v && ps.vehicle !== v;
      if (wrongVeh && st.t - st.nagT > 6) {
        st.nagT = st.t;
        K.toast('Nhầm xe rồi, quay lại cái xe trắng!',
          "That's not the rental car — get back to the white one!", '#ffd166');
      }
      // Chặng: st.i chẵn = đón người st.i/2; lẻ = trả người (st.i−1)/2; 6 = trả xe
      const i = st.i;
      let tx, tz, tcol;
      if (i >= 6) { tx = st.home.x; tz = st.home.z; tcol = 0xffd166; }
      else if (i % 2 === 0) {
        const p = st.paxL[i / 2];
        const gp = (p && p.grp && p.grp.position) || st.pts[i];
        tx = gp.x; tz = gp.z; tcol = 0x9aa0a6;
      } else { tx = st.pts[i].x; tz = st.pts[i].z; tcol = 0xffd166; }
      if (i !== st.lastLeg || Math.abs(tx - st.lastBx) > 1.5 || Math.abs(tz - st.lastBz) > 1.5) {
        st.lastLeg = i; st.lastBx = tx; st.lastBz = tz;
        K.setBeacon([{ x: tx, z: tz, color: tcol, h: 2.2 }]);
      }
      if (!onCar || K.speed() >= 2) return;
      const d = K.dist(tx, tz);
      if (i >= 6) {
        if (d <= P.backR) { st.over = true; K.succeed(); }
        return;
      }
      if (i % 2 === 0) {
        const q = P.pax[i / 2];
        const p = st.paxL[i / 2];
        if ((p.st === 'wait' || p.st === 'idle') && d <= P.pickR) {
          st.i++;
          K.toast('Đón ' + q.name + ' lên xe…', 'Picking up ' + q.name + '…', '#8aff6a');
          if (p.board) p.board({ onSeated: () => K.talk([{ sp: q.name, vi: q.pick }]) });
        }
      } else {
        const q = P.pax[(i - 1) / 2];
        const p = st.paxL[(i - 1) / 2];
        if (p.st === 'seat') {
          if (d <= P.dropR) {
            st.i++;
            if (p.alight) p.alight({ after: () => K.talk([{ sp: q.name, vi: q.drop }]) });
            const done = st.i / 2;
            if (done < 3) {
              K.toast('Đã trả ' + q.name + '. Còn ' + (3 - done) + ' người nữa.',
                'Dropped off ' + q.name + '. ' + (3 - done) + ' to go.', '#8aff6a');
            } else {
              K.toast('Đủ 3 người rồi — trả xe lại chỗ Béo!',
                'All 3 dropped off — return the car to Beo!', '#ffd166');
            }
          }
        } else if (p.st === 'wait' || p.st === 'idle' || p.st === 'home') {
          st.i--; // khách bị rơi khỏi xe (bị bắt/chết/quá lâu) → đón lại
        }
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const tsec = Math.max(0, Math.ceil(st.time));
      const mm = Math.floor(tsec / 60), ss = String(tsec % 60).padStart(2, '0');
      let phase;
      if (st.i >= 6) phase = en ? 'return the car to Beo' : 'trả xe lại chỗ Béo';
      else if (st.i % 2 === 0) phase = (en ? 'pick up ' : 'đón ') + P.pax[st.i / 2].name;
      else phase = (en ? 'drop off ' : 'trả ') + P.pax[(st.i - 1) / 2].name;
      const prog = phase + ' · ' + (en ? 'hits ' : 'va chạm ') + st.crash + '/' + P.crashMax +
        ' · ' + mm + ':' + ss;
      return { prog, bar: Math.max(0, Math.min(1, st.time / P.time)) };
    },
    end(st, def, K) {
      st.done = true;
      clearMine(st);
      // nếu còn ngồi trong xe thuê thì cho xuống trước khi xóa xe
      try {
        const pl = K.ctx && K.ctx.player;
        const ps = (pl && (pl.state || pl)) || {};
        if (!ps.onFoot && ps.vehicle && st.veh && ps.vehicle === st.veh && pl.detachVehicle) pl.detachVehicle();
      } catch (_) {}
      if (st.decal) {
        try {
          if (st.decal.mesh.parent) st.decal.mesh.parent.remove(st.decal.mesh);
          st.decal.geo.dispose(); st.decal.mat.dispose(); st.decal.tex.dispose();
        } catch (_) {}
        st.decal = null;
      }
      if (st.glbMats) { for (const m of st.glbMats) { try { m.dispose(); } catch (_) {} } st.glbMats = null; }
      st.glb = null; // geometry/material GLB là cache chung — không dispose
      if (st.veh) { try { st.veh.dispose(); } catch (_) {} st.veh = null; }
    },
  },
  // ---- 42. Đất nền ven đô — chen đám đông tới bàn, soi sổ đỏ, vẫn góp vốn ----
  ch9_land: {
    init(st, def, spot, K) {
      const P = def.params;
      st.mine = [];
      st.phase = 'crowd';
      st.foundSodo = false;
      st.found = 0; st.page = 0;
      // random biến thể trang 2-3 mỗi lượt chơi (trang 1 cố định — gậy nhiệm vụ 45)
      st.pageData = P.sodoPages.map((pg) => {
        const v = pg.variants ? pg.variants[Math.floor(Math.random() * pg.variants.length)] : pg;
        return { title: pg.title, lines: v.lines, quip: v.quip, ask: v.ask, opts: v.opts };
      });
      st.npcCool = -99;
      st.parkT = -99; // throttle toast "phải xuống xe"
      st.asking = false;
      // Quang Xích đứng chờ ở điểm gặp (NPC geometry mới → K.addProp cho khung dọn)
      st.tung = { x: spot.x + 1.5, z: spot.z + 1.0 };
      K.addProp(K.makeNpc(0x3fa34d, null, 'Quang Xích'), st.tung.x, st.tung.z);
      // Bàn bán + băng rôn + sổ đỏ: sâu hơn spot ~30 m, ép lên đất khô rồi SNAP
      // về nút đường — đích phải tới được bằng đường thật (city test).
      const dp = K.dryPoint(spot.x + 30, spot.z + 22);
      const t0 = K.snapPoint(dp.x, dp.z);
      // VIEC 2026-12-29 (đồ đạc giữa lòng đường): bàn bán đất không nằm giữa tim
      // đường — đẩy ra khoảnh trống gần nhất, mặt bàn (mặt trước +z local) hướng ra
      // đường; null thì giữ nguyên như cũ.
      const cs = K.clearSpot(t0.x, t0.z, 3.4, 30);
      const t = cs ? { x: cs.x, z: cs.z, fx: cs.fx, fz: cs.fz } : { x: t0.x, z: t0.z, fx: 0, fz: 1 };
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
      tg.rotation.y = Math.atan2(t.fx, t.fz);   // mặt bàn hướng ra đường
      placeMine(st, K, tg);
      // Chị Hằng Sổ Đỏ ngồi sau bàn (phía ngược đường so với mặt bàn)
      st.hang = { x: t.x - t.fx * 1.5, z: t.z - t.fz * 1.5 };
      K.addProp(K.makeNpc(0xd4506a, null, 'Hằng'), st.hang.x, st.hang.z);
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
      if (st.asking) return; // thoại đang mở: đứng đây chờ chọn
      const P = def.params;
      if (st.phase !== 'crowd') return;
      // Chen đám đông: sát nhau là có toast gag cho vui — KHÔNG trừ gì hết
      let near = null, nd = 2.2;
      for (const c of st.crowd) {
        const d = Math.hypot(c.x - K.px(), c.z - K.pz());
        if (d < nd) { nd = d; near = c; }
      }
      if (near && st.t - st.npcCool > 2.5) {
        st.npcCool = st.t;
        if (near.script) {
          K.toast('Một khách thật cầm giấy đọc to: "Ôi đất đẹp quá, mở ngoặc, cười to, đóng ngoặc." Chen qua mất cả buổi.',
            'A real customer is reading the wrong script out loud: "What a beautiful plot... (flips page) ...laughs out loud." — squeezing past takes ages.', '#ffd166');
        } else {
          K.toast('Đông quá, chen mãi mới qua được một chút.',
            'The crowd is packed tight — you squeeze through, barely.', '#ffd166');
        }
      }
      if (K.dist(st.table.x, st.table.z) <= P.tableR) {
        if (!K.onScooter()) {
          st.phase = 'sodo';
          K.toast('Tới bàn chị Hằng rồi, bắt đầu soi sổ thôi.',
            'Reached Ms. Hang\'s title table — start inspecting.', '#8aff6a');
          landAsk(st, def, K);
        } else if (st.t - st.parkT > 4) {
          st.parkT = st.t;
          K.toast('Đi xe thì không chen vào được. Để xe bên đường rồi đi bộ vào.',
            'On a scooter you can\'t push through — park up, get off, and push on foot.', '#ffd166');
        }
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const pgN = Math.min(st.page + 1, P.sodoPages.length);
      const where = en
        ? (st.phase === 'crowd' ? 'Push through the crowd to Ms. Hang\'s table'
          : st.phase === 'sodo' ? 'Inspect the title deed — point out the absurd line'
            : 'Quang Xich is closing the investment')
        : (st.phase === 'crowd' ? 'Chen đám đông tới bàn chị Hằng'
          : st.phase === 'sodo' ? 'Xem sổ đỏ, tìm chỗ sai'
            : 'Quang Xích đang mời góp tiền');
      const tail = en
        ? ' · page ' + pgN + '/' + P.sodoPages.length + ' · caught ' + st.found + '/' + P.sodoNeed
        : ' · trang ' + pgN + '/' + P.sodoPages.length + ' · bắt đúng ' + st.found + '/' + P.sodoNeed;
      const bar = st.phase === 'invest' ? 1 : st.found / P.sodoNeed;
      return { prog: where + tail, bar: Math.min(1, Math.max(0, bar)) };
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
        ? 'Chưa có người yêu thì thôi, hôm nay sinh nhật Lan, mua quà tặng Lan nhé.'
        : 'Hôm nay sinh nhật ' + st.target + ' — mua quà ở các sạp vàng.',
      st.forLan
        ? 'That romance is over — today is LAN\'s birthday: a gift for her.'
        : 'Today is ' + st.target + '\'s birthday — buy a gift at the golden stalls.', '#ffd166');
      // Béo đầu mối đứng chờ ở điểm gặp (NPC geometry mới → K.addProp cho khung dọn)
      st.beo = { x: spot.x + 1.5, z: spot.z - 1.0 };
      K.addProp(K.makeNpc(0xffb84d, null, 'Béo'), st.beo.x, st.beo.z);
      // Ba sạp quà rải quanh điểm gặp (minSep P.sep, tránh điểm đã chiếm):
      // mặt bàn + biển bảng màu + chiếc túi đặt trên bàn + chủ sạp đứng sau.
      const taken = [{ x: spot.x, z: spot.z }, st.beo];
      const GA = 2.3999632297286;
      const sellCols = [0xe07b39, 0xc084fc, 0x7a8a99];
      st.stalls = P.stalls.map((s, i) => {
        const a = GA * i + 0.4;
        const r = 16 + i * 9;
        const p0 = spreadPoint(spot.x + Math.cos(a) * r, spot.z + Math.sin(a) * r, P.sep, taken, K);
        // VIEC 2026-12-29 (đồ đạc giữa lòng đường): sạp quà không nằm giữa tim
        // đường — đẩy ra khoảnh trống gần nhất, mặt bàn (+z local) hướng ra đường.
        const cs = K.clearSpot(p0.x, p0.z, 1.9, 25);
        const p = cs ? { x: cs.x, z: cs.z, fx: cs.fx, fz: cs.fz } : { x: p0.x, z: p0.z, fx: 0, fz: 1 };
        taken.push(p);
        const g = new K.THREE.Group();
        g.add(blk(K, 0x8a5a2b, 1.7, 0.1, 0.9, 0, 0.76, 0));        // mặt bàn
        g.add(blk(K, 0x5a3a1b, 0.12, 0.76, 0.8, -0.65, 0.38, 0));  // chân trái
        g.add(blk(K, 0x5a3a1b, 0.12, 0.76, 0.8, 0.65, 0.38, 0));   // chân phải
        g.add(blk(K, 0x5a3a1b, 0.08, 1.9, 0.08, 0, 0.95, -0.55));  // cột biển
        g.add(blk(K, s.col, 1.5, 0.7, 0.05, 0, 1.75, -0.55));      // biển bảng
        g.add(sphM(K, s.kind === 'auth' ? 0xe75480 : s.kind === 'fake' ? 0xc084fc : 0x9aa0a6, 0.5, 0.3, 0.95, 0.1)); // túi
        g.position.set(p.x, groundAt(K, p.x, p.z), p.z);
        g.rotation.y = Math.atan2(p.fx, p.fz);   // mặt bàn hướng ra đường
        placeMine(st, K, g);
        // chủ sạp đứng sau bàn (phía ngược đường) — cùng phép quay với group
        const sl = { x: p.x - 0.2 * p.fz - 1.3 * p.fx, z: p.z + 0.2 * p.fx - 1.3 * p.fz };
        K.addProp(K.makeNpc(sellCols[i % sellCols.length], null), sl.x, sl.z);
        return { x: p.x, z: p.z, kind: s.kind, cost: s.cost, price: s.price, pitch: s.pitch, told: false };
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

  // ---- 44. Nghe lén ông bán đất — nấp sau quán hẻm nghe lén Quang Xích ----
  ch9_listen: {
    init(st, def, spot, K) {
      const P = def.params;
      st.mine = [];
      st.time = P.time;
      st.hold = 0;
      st.seen = 0;
      st.cool = -99;  // global cooldown sau khi bị nhìn thấy (P.spotCool giây)
      st.gagT = -99;  // thoại điện thoại của Quang Xích (mỗi 11 giây một câu)
      st.rideT = -99; // throttle toast "máy nổ to quá"
      // Quán hẻm: bàn + mái che đỏ đặt bằng dryPoint rồi SNAP về nút đường — đích
      // phải tới được bằng đường thật (city test). Mọi geometry quanh quán (điểm
      // nghe, Quang Xích, vòng tuần tra) đều tương đối q nên snap không phá công
      // thức chắn tầm nhìn. Geometry riêng → st.mine, end() dọn bằng clearMine.
      const dp = K.dryPoint(spot.x + 34, spot.z + 18);
      const q0 = K.snapPoint(dp.x, dp.z);
      // VIEC 2026-12-29 (đồ đạc giữa lòng đường): quán hẻm không nằm giữa tim
      // đường — tìm khoảnh trống trong bán kính 120 m (quanh điểm cũ, theo yêu
      // cầu khu phố cổ), mặt quán hướng ra đường; null thì giữ nguyên như cũ.
      const cs = K.clearSpot(q0.x, q0.z, 4.0, 120);
      const q = cs ? { x: cs.x, z: cs.z, fx: cs.fx, fz: cs.fz } : { x: q0.x, z: q0.z, fx: 0, fz: 1 };
      st.q = q;
      const g = new K.THREE.Group();
      g.add(blk(K, 0x8a5a2b, 2.2, 0.1, 1.1, 0, 0.76, 0));        // mặt bàn
      g.add(blk(K, 0x5a3a1b, 0.14, 0.76, 0.9, -0.9, 0.38, 0));   // chân trái
      g.add(blk(K, 0x5a3a1b, 0.14, 0.76, 0.9, 0.9, 0.38, 0));    // chân phải
      g.add(blk(K, 0x5a3a1b, 0.09, 2.2, 0.09, -1.3, 1.1, -0.9)); // cột 1
      g.add(blk(K, 0x5a3a1b, 0.09, 2.2, 0.09, 1.3, 1.1, -0.9));  // cột 2
      g.add(blk(K, 0xb0413e, 3.0, 0.08, 2.0, 0, 2.25, 0));       // mái che đỏ
      g.position.set(q.x, groundAt(K, q.x, q.z), q.z);
      g.rotation.y = Math.atan2(q.fx, q.fz);   // mặt quán hướng ra đường
      placeMine(st, K, g);
      // Quang Xích gọi điện ở phía BẮC quán (khứa tuần tra phía đó)
      st.tung = { x: q.x, z: q.z - 3.5 };
      K.addProp(K.makeNpc(0x3fa34d, null, 'Quang Xích'), st.tung.x, st.tung.z);
      // Lan chờ ở điểm gặp
      st.lan = { x: spot.x + 1.5, z: spot.z - 1.0 };
      K.addProp(K.makeNpc(0xe75480, null, 'Lan'), st.lan.x, st.lan.z);
      // Điểm nghe lén: NAM quán — quán chắn giữa người nghe và hai tên canh
      st.eave = { x: q.x, z: q.z + 2.8 };
      K.setBeacon([{ x: st.eave.x, z: st.eave.z, color: K.KIT.uiGold, h: 2.2 }]);
      // Hai tên canh đường tuần tra hai hướng, mặt quay theo hướng đi.
      // VIEC 2026-12-29: quán đã dời khỏi tim đường — vòng 8 góc quanh quán tìm
      // hướng tuần tra không cắt nhà/nước (quét collider mỗi 0.5 m); không chọn
      // được thì dùng bố cục gốc tịnh tiến theo q.
      const wcols = [0x7a4a3a, 0x4a6a7a];
      const city = K.ctx.city || {};
      const segFree = (ax, az, bx, bz) => {
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
        for (let i = 0; i <= n; i++) {
          const px = ax + (bx - ax) * i / n, pz = az + (bz - az) * i / n;
          try {
            if (city.waterAt && city.waterAt(px, pz)) return false;
            const near = city.colliders && city.colliders.query ? city.colliders.query(px, pz, 0.5) : null;
            if (near && near.length) return false;
          } catch (e) { return false; }
        }
        return true;
      };
      const baseWps = [[{ x: -10, z: -8 }, { x: 10, z: -8 }], [{ x: 9, z: 1 }, { x: 9, z: 9 }]];
      let wps = null;
      for (let k = 0; k < 8 && !wps; k++) {
        const a = k * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
        const cand = baseWps.map((w) => w.map((pt) => ({
          x: q.x + pt.x * ca + pt.z * sa,
          z: q.z - pt.x * sa + pt.z * ca,
        })));
        if (cand.every((w) => segFree(w[0].x, w[0].z, w[1].x, w[1].z))) wps = cand;
      }
      if (!wps) wps = baseWps.map((w) => w.map((pt) => ({ x: q.x + pt.x, z: q.z + pt.z })));
      st.watches = wps.map((w, i) => {
        const obj = K.makeNpc(wcols[i], null);
        K.addProp(obj, w[0].x, w[0].z);
        const dx = w[1].x - w[0].x, dz = w[1].z - w[0].z, dl = Math.hypot(dx, dz) || 1;
        return {
          x: w[0].x, z: w[0].z, obj,
          fx: dx / dl, fz: dz / dl,
          wps: w, wi: 0,
        };
      });
      K.toast('Lá cờ vàng là điểm nghe lén. Có hai người canh đi quanh quán, bị nhìn thấy thì tránh ra ngay.',
        'The golden flag marks the eavesdrop spot. Mind the two patrolling the stall — once seen, break their line of sight.', '#ffd166');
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
          K.toast('Bị người canh nhìn thấy rồi! (' + st.seen + '/' + P.seeMax + '). Tránh ra chỗ khác đã.',
            'A lookout has seen you! (' + st.seen + '/' + P.seeMax + ') — get out of their sight.', '#ff4d6d');
          if (st.seen >= P.seeMax) { K.fail(); return; }
          break;
        }
      }
      // Thoại điện thoại lộ ra khi tới gần Quang Xích (26 m), mỗi 11 giây một câu
      if (K.dist(st.tung.x, st.tung.z) < 26 && st.t - st.gagT > 11) {
        st.gagT = st.t;
        K.toast('Quang Xích nói vào điện thoại: "Chị Hằng à? Em bảo chỗ ấy sắp có metro, thế là nó góp luôn..."',
          'Quang Xich on the phone: "Hello, Ms. Hang, right? That plot is a sure thing — the metro is coming..."', '#ffd166');
      }
      // Nghe lén: chỉ khi ĐANG BỘ trong bán kính eaveR; trên xe là máy to tiếng
      const de = K.dist(st.eave.x, st.eave.z);
      if (K.onScooter()) {
        st.hold = 0;
        if (de <= P.eaveR + 8 && st.t - st.rideT > 6) {
          st.rideT = st.t;
          K.toast('Xe nổ to quá, chẳng nghe thấy gì. Xuống xe, đi bộ lại gần đi.',
            'The engine is too loud — nothing can be heard. Kill it and walk back closer.', '#ffd166');
        }
        return;
      }
      if (de <= P.eaveR) {
        st.hold += h;
        if (st.hold >= P.holdNeed) {
          st.hold = P.holdNeed;
          K.toast('Nghe rõ rồi! Quang Xích lừa Minh thật.', 'Got it! Quang Xich really is cheating Minh.', '#ff4d6d');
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
      // Ao cá nằm trên bãi cỏ trống phía bắc đường (786,436): cách mép đường ~7 m,
      // không vật cản nào trong 18 m. Trước đây ao 48 m đặt đè lên lòng đường.
      const lot = { x: spot.x + 6, z: spot.z - 24 };
      st.lot = lot;
      const pond = new K.THREE.Group(), D = P.pondR * 2;
      const own = [];                                               // geometry riêng, end() dispose
      const blob = (R, h, seed) => {                                // đĩa bờ cong không đều
        const sh2 = new K.THREE.Shape();
        for (let i = 0; i <= 56; i++) {
          const a = i / 56 * Math.PI * 2, q = R + Math.sin(a * 3 + seed) * 0.7 + Math.sin(a * 5 + 1) * 0.35;
          if (i) sh2.lineTo(Math.cos(a) * q, Math.sin(a) * q); else sh2.moveTo(Math.cos(a) * q, Math.sin(a) * q);
        }
        const g = new K.THREE.ExtrudeGeometry(sh2, { depth: h, bevelEnabled: false });
        g.rotateX(-Math.PI / 2); own.push(g); return g;
      };
      const flat = (color, rough) => { const m = new K.THREE.MeshStandardMaterial({ color, roughness: rough }); own.push(m); return m; };
      const bank = new K.THREE.Mesh(blob(D / 2 + 1.1, 0.2, 0), flat(0x6d5636, 1));
      const water = new K.THREE.Mesh(blob(D / 2 - 0.2, 0.23, 0), flat(0x3d6b5c, 0.25));
      bank.receiveShadow = water.receiveShadow = true;
      pond.add(bank, water);
      pond.add(cylM(K, 0x6d5636, 3.2, 0.5, 0, 0.25, 0));            // gò đất giữa ao
      for (let i = 0; i < 9; i++) {                                 // lá sen
        const a = i * 2.4, r = 4 + (i % 4) * 1.7;
        pond.add(cylM(K, 0x4f9a45, 0.9 + (i % 3) * 0.25, 0.04, Math.cos(a) * r, 0.33, Math.sin(a) * r));
      }
      const blade = new K.THREE.ConeGeometry(0.06, 1, 4); blade.translate(0, 0.5, 0); own.push(blade);
      const reeds = new K.THREE.InstancedMesh(blade, flat(0x6f9440, 1), 11 * 14); own.push(reeds);
      const o3 = new K.THREE.Object3D();
      for (let c = 0; c < 11; c++) {                                // 11 bụi cỏ lau, mỗi bụi 14 lá
        const a = c * 0.571 + Math.sin(c * 7) * 0.2;
        for (let i = 0; i < 14; i++) {
          const w = i * 2.4, q = 0.08 + (i % 5) * 0.13;
          o3.position.set(Math.cos(a) * (P.pondR + 0.3) + Math.cos(w) * q, 0.1, Math.sin(a) * (P.pondR + 0.3) + Math.sin(w) * q);
          o3.rotation.set(Math.sin(w) * 0.28, w, Math.cos(w) * 0.28);
          o3.scale.set(1, 0.9 + ((i * 5 + c) % 7) * 0.13, 1);
          o3.updateMatrix(); reeds.setMatrixAt(c * 14 + i, o3.matrix);
        }
      }
      pond.add(reeds);
      pond.add(blk(K, 0x5a3a1b, 0.07, 3, 0.07, -1.3, 1.7, 0));      // hai cột biển
      pond.add(blk(K, 0x5a3a1b, 0.07, 3, 0.07, 1.3, 1.7, 0));
      pond.add(blk(K, 0x8c6a1a, 3.7, 1.5, 0.08, 0, 2.7, 0));        // khung biển
      pond.add(sphM(K, 0xf4f4f0, 0.36, 1.2, 3.95, 0));              // con cò đậu trên biển
      pond.add(blk(K, 0xf4f4f0, 0.07, 0.42, 0.07, 1.34, 4.2, 0));
      pond.add(sphM(K, 0xf4f4f0, 0.16, 1.36, 4.42, 0));
      pond.add(blk(K, 0xe08a1e, 0.22, 0.04, 0.04, 1.52, 4.41, 0));
      pond.add(blk(K, 0x3a3a3a, 0.03, 0.36, 0.03, 1.2, 3.62, 0));
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 208;
      const c2 = cv.getContext('2d');
      c2.fillStyle = '#ffd23f'; c2.fillRect(0, 0, 512, 208);
      c2.strokeStyle = '#b3261e'; c2.lineWidth = 10; c2.strokeRect(9, 9, 494, 190);
      c2.fillStyle = '#b3261e'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
      c2.font = 'bold 66px system-ui,sans-serif'; c2.fillText('SẮP CÓ METRO', 256, 80, 470);
      c2.font = 'bold 34px system-ui,sans-serif'; c2.fillText('Lô góc, view hồ', 256, 152, 470);
      const tex = new K.THREE.CanvasTexture(cv);
      if ('colorSpace' in tex && K.THREE.SRGBColorSpace) tex.colorSpace = K.THREE.SRGBColorSpace;
      const sg = new K.THREE.PlaneGeometry(3.5, 1.36), sm = new K.THREE.MeshBasicMaterial({ map: tex });
      own.push(tex, sg, sm); st.own = own;
      for (const k of [0, 1]) {
        const m = new K.THREE.Mesh(sg, sm);
        m.position.set(0, 2.7, k ? -0.06 : 0.06); m.rotation.y = k ? Math.PI : 0;
        pond.add(m);
      }
      pond.position.set(lot.x, groundAt(K, lot.x, lot.z), lot.z);
      placeMine(st, K, pond);
      // Béo đứng trên lề phía ao, không đứng dưới lòng đường
      st.beo = { x: spot.x + 2, z: spot.z - 6 };
      K.addProp(K.makeNpc(0xffb84d, null, 'Béo'), st.beo.x, st.beo.z);
      // Ba điểm cứu nằm ở BA GÓC PHỐ CỔ (tọa độ tuyệt đối, snap về nút đường) —
      // cách lô đất từ vài trăm mét tới hơn km, 150 giây chỉ đủ cho MỘT điểm.
      const plan = [
        { kind: 'quan', label: 'quán nước Bà Tư', en: 'the drinks stand', x: 460, z: -300 },
        { kind: 'xe', label: 'cái xe', en: 'the scooter', x: 640, z: -460 },
        { kind: 'lan', label: 'tình bạn với Lan', en: 'your friendship with Lan', x: 754, z: -122 },
      ];
      st.targets = plan.map((m) => {
        const p0 = K.snapPoint(m.x, m.z);
        // VIEC 2026-12-29 (đồ đạc giữa lòng đường): quán nước và chiếc xe không
        // nằm giữa tim đường — đẩy ra khoảnh trống gần nhất, hướng ra đường.
        // Điểm Lan là người đứng (không phải đồ đạc) — giữ nguyên như cũ.
        const cs = m.kind === 'lan' ? null : K.clearSpot(p0.x, p0.z, m.kind === 'quan' ? 2.4 : 1.4, 30);
        const p = cs ? { x: cs.x, z: cs.z, fx: cs.fx, fz: cs.fz } : { x: p0.x, z: p0.z, fx: 0, fz: 1 };
        if (m.kind === 'quan') {
          const g = new K.THREE.Group();
          g.add(blk(K, 0x8a5a2b, 1.6, 0.1, 0.9, 0, 0.75, 0));       // mặt bàn
          g.add(blk(K, 0x5a3a1b, 0.12, 0.75, 0.8, -0.6, 0.38, 0));  // chân trái
          g.add(blk(K, 0x5a3a1b, 0.12, 0.75, 0.8, 0.6, 0.38, 0));   // chân phải
          g.add(blk(K, 0x5a3a1b, 0.09, 2.2, 0.09, 0, 1.1, 0));      // cột dù
          g.add(blk(K, 0xd53a3a, 2.6, 0.08, 2.6, 0, 2.2, 0));       // ô dù đỏ
          g.position.set(p.x, groundAt(K, p.x, p.z), p.z);
          g.rotation.y = Math.atan2(p.fx, p.fz);   // mặt quán hướng ra đường
          placeMine(st, K, g);
          // chủ quán đứng chéo sau bàn (phía ngược đường) — cùng phép quay
          K.addProp(K.makeNpc(0xe07b39, null), p.x + 1.3 * (p.fx + p.fz), p.z + 1.3 * (p.fz - p.fx)); // chủ quán
        } else if (m.kind === 'xe') {
          const sc = K.makeParkedScooter(0x3a7bd5);
          K.addProp(sc, p.x, p.z);                            // chiếc xe thế chấp
          sc.rotation.y = Math.atan2(p.fx, p.fz);             // đầu xe hướng ra đường
        } else {
          K.addProp(K.makeNpc(0xe75480, null, 'Lan'), p.x, p.z);            // Lan chờ
        }
        return { x: p.x, z: p.z, kind: m.kind, label: m.label, en: m.en };
      });
      K.setBeacon(st.targets.map((t) => ({ x: t.x, z: t.z, color: K.KIT.uiGold, h: 2.2, tag: { quan: 'Quán Bà Tư', xe: 'Cái xe', lan: 'Lan' }[t.kind], label: t.label })));
      K.toast('Lô đất là MỘT CÁI AO CÁ! Có ba lá cờ vàng ở phố cổ: quán nước, cái xe, tình bạn với Lan. Chỉ kịp cứu MỘT, tới cờ nào là cứu được cái đó.',
        'The plot is A FISH POND — with a "METRO COMING SOON" sign in the middle. Three golden flags spread across THREE corners of the Old Quarter: the drinks stand, the scooter, your friendship with Lan — there is time for only ONE. Reach one to save it.', '#ffd166');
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
        K.toast('Biển giữa ao: "SẮP CÓ METRO". Con cá nhìn Minh, Minh nhìn con cá.',
          'The sign in the pond: "METRO COMING SOON". The fish pond stares at him; he stares back at the fish pond.', '#ffd166');
      }
      // Điện thoại reo liên tục — thuần minh họa, không ảnh hưởng luật
      if (st.t - st.gagT > 14) {
        st.gagT = st.t;
        K.toast('📞 Điện thoại reo liên tục: Béo, Đại ca, Lan, chủ nợ... và một cuộc mời mua đất nền.',
          '📞 The phone keeps ringing — Beo, Dai ca, Lan... but by the time he answers, who can he still save?', '#ffd166');
      }
      // Chạm điểm cứu nào => cứu điểm đó; hai điểm còn lại không cứu được
      // (code158#45: không có phạt cơ chế nào — chỉ Lan giận ở ch10m46 — nên bỏ chữ "mất trắng")
      for (const t of st.targets) {
        if (K.dist(t.x, t.z) > P.reachR) continue;
        K.save.ch9 = K.save.ch9 || {};
        K.save.ch9.saved = t.kind;
        K.persist();
        const lost = st.targets.filter((o) => o !== t);
        K.toast('CỨU được ' + t.label + '! Còn mất: ' + lost.map((o) => o.label).join(', ') + '.',
          'SAVED ' + t.en + '! Lost: ' + lost.map((o) => o.en).join(', ') + '.', '#8aff6a');
        K.succeed(rescuePre(t.kind));
        return;
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const t = Math.max(0, Math.ceil(st.time));
      return {
        prog: en
          ? 'The plot: fish pond · reach ONE flag to save · ' + t + 's'
          : 'Tới MỘT lá cờ để cứu · ' + t + 's',
        bar: Math.max(0, st.time / P.time),
      };
    },
    end(st, def, K) {
      clearMine(st);
      for (const o of st.own || []) o.dispose();
      st.own = null;
    },
  },
};