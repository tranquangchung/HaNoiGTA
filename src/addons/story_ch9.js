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
// Fisher–Yates: đáp án đúng không nằm cố định ở phương án 1 (DOT2 bài học 2).
function shuffled(list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return out;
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
  ],
};

export const SPOTS = {
  // Góc hồ Gươm nơi Béo chờ — bán kính 1.22 cùng hệ với 'holuom', góc 1.35 rad
  // (tránh các góc spot đã dùng của chương 2 và 'nhadahang').
  dangphay: lakeRing(1.35, 'góc hồ Gươm'),
};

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
};