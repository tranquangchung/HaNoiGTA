// src/addons/story_ch9.js
// Chương 9 — "Đỉnh nóc kịch trần" — nhiệm vụ 41, 42, 44 (43/45 đã bỏ theo VIEC 37 bài).
// Nguồn: KICH_BAN_50.md — MỌI DÒNG KỊCH BẢN CHỐT NGUYÊN VĂN (joke, caption, tiêu đề, quote).
// Phần còn lại (lời thoại mở đầu, lựa chọn, params) theo CHUNG.md: ngắn, cùng
// giọng Hà Nội, không đưa người thật vào.
//
// Giao ước module (CHUNG.md): export đúng 3 tên CHAPTER, SPOTS, TYPES; zero-import.
// Đạo cụ dùng geometry/material DÙNG CHUNG (cache SH) => KHÔNG đăng ký qua
// K.addProp (clearProps của khung sẽ dispose geometry chung); track trong st.mine
// và gỡ sạch trong end(). NPC tạo bằng K.makeNpc/makeParkedScooter/makePoliceCar
// (geometry mới mỗi lần) thì dùng K.addProp cho khung quản lý.
// (Save xuyên chương cũ ch9.sulk/ch9.saved chỉ bài đã bỏ đọc/ghi — không còn dùng.)

import { troNhaong } from './tro_nhaong.js';
import { troMecung } from './tro_mecung.js';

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
    // ---- 42. Nhà ống bốn mét vuông ----
    {
      id: 'ch9m42', num: 42, title: 'Nhà ống bốn mét vuông', type: 'ch9_nhaong', hoso: false,
      giver: {
        name: 'Quang Xích',
        short: 'Quang Xích',
        where: { vi: 'Công trình nhà ống của Quang Xích', en: 'Quang Xich tube-house site' },
        objVi: 'Tìm Quang Xích — công trình nhà ống bốn mét vuông (Q để nói chuyện)',
        objEn: 'Find Quang Xich — the four-square-metre tube-house site (press Q to talk)',
        spot: 'bandatsodo',
      },
      intro: [
        { sp: 'Quang Xích', vi: 'Minh ơi, anh mua được lô đất rồi! Đúng bốn mét vuông!' },
        { sp: 'Minh', vi: 'Bốn mét thì ở kiểu gì hả anh?' },
        { sp: 'Quang Xích', vi: 'Ở lên trời! Em xây cho anh mười hai tầng!' },
      ],
      objective: {
        vi: 'Tầng nhà đu qua đu lại, bấm Space để thả cho khớp tầng dưới. Thả lệch thì nhà nghiêng, trượt quá 3 tầng là xây lại.',
        en: 'The floor swings back and forth — press Space to drop it onto the one below. A sloppy drop tilts the house; slip more than 3 times and you rebuild.',
      },
      params: { floors: 12, missMax: 3 },
      success: [
        { sp: 'Quang Xích', vi: 'Đẹp quá! Mười hai tầng! Cả phố không ai cao bằng!' },
        { sp: 'Minh', vi: 'Mà cầu thang đâu hả anh?' },
        { sp: 'Quang Xích', vi: '...Thôi chết.' },
      ],
      fail: [
        { sp: 'Quang Xích', vi: 'Đổ rồi! May là anh chưa dọn vào. Xây lại đi em!' },
      ],
      joke: 'Xây xong nhà mười hai tầng trên bốn mét vuông. Quên cầu thang.',
      captions: [
        CAP2('Xây xong nhà mười hai tầng trên bốn mét vuông. Quên cầu thang.',
          { user: '@quangxich_official', text: 'Ai có thang dây cho anh mượn' },
          { user: '@lan_shop', text: 'Anh ấy đang ở trên nóc hay dưới đất thế' }),
      ],
    },
    // ---- 44. Mê cung trong ngõ ----
    {
      id: 'ch9m44', num: 44, title: 'Mê cung trong ngõ', type: 'ch9_mecung', hoso: false,
      giver: {
        name: 'Lan',
        short: 'Lan',
        where: { vi: 'Quán nước gần quán hẻm, phố cổ', en: 'Tea stand near the alley eatery, Old Quarter' },
        objVi: 'Tìm Lan — quán nước gần quán hẻm, phố cổ (Q để nói chuyện)',
        objEn: 'Find Lan — the tea stand near the alley eatery, Old Quarter (press Q to talk)',
        spot: 'nghelo',
      },
      intro: [
        { sp: 'Lan', vi: 'Anh Minh! Ông bán đất bỏ chạy, giấy tờ rơi khắp ngõ kìa!' },
        { sp: 'Minh', vi: 'Thế thì nhặt lại làm bằng chứng!' },
        { sp: 'Lan', vi: 'Cẩn thận, ba thằng đàn em của ông ấy cũng đang nhặt đấy!' },
      ],
      objective: {
        vi: 'Dùng mũi tên chạy trong ngõ, nhặt hết giấy tờ. Đừng để đàn em tóm. Ăn bún đậu mắm tôm thì chúng nó phải chạy!',
        en: 'Use the arrow keys to run the alley and pick up every sheet. Don\'t let the goons grab you. Grab a bun dau mam tom and they\'ll run!',
      },
      params: {},
      success: [
        { sp: 'Minh', vi: 'Đủ rồi! Ơ, tờ nào cũng cùng một lô đất này!' },
        { sp: 'Lan', vi: 'Một lô mà bán cho bốn mươi người cơ à?' },
        { sp: 'Minh', vi: 'Bốn mươi mốt. Còn tờ này ghi tên Béo.' },
      ],
      fail: [],
      joke: '',
      captions: [
        CAP2('Nhặt được bốn mươi mốt cái sổ đỏ của cùng một mảnh đất.', { user: 'Béo', text: 'Tao mua trước mà' }, { user: 'Lan', text: 'Lần sau anh ăn mắm tôm xong đứng xa em ra nhé' }),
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
  // Quán hẻm nơi Quang Xích gọi điện — tây nam phố cổ (pois.oqCenter {x:599,z:-339}),
  // quán nằm sâu hơn ~34 m so với điểm gặp của Lan.
  nghelo: areaSpot('oqCenter', -80, 60, 'quán hẻm', { x: 599, z: -339 }),
};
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
      // VIEC lỗi 4c: chỉ nhắc "nhầm xe" sau khi Minh ĐÃ từng ngồi lên xe thuê
      if (onCar) st.sawVeh = true;
      if (st.sawVeh && wrongVeh && st.t - st.nagT > 6) {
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
      // VIEC lỗi 4b: khách vừa định lên xe (toBike/climb) mà tụt lại vì xe chạy xa
      // -> nhắc đứng yên cho lên xe, tối đa 1 lần/6 s
      if (onCar && st.brd != null && st.paxL[st.brd]) {
        const pb = st.paxL[st.brd], sb = pb.st;
        if ((st.brdPrev === 'toBike' || st.brdPrev === 'climb') && (sb === 'wait' || sb === 'idle' || sb === 'home')
            && st.t - (st.giveT || -99) > 6) {
          st.giveT = st.t;
          K.toast('Khoan đã! Đứng yên cho người ta lên xe chứ!', 'Hold on! Let the person board the car!', '#ffd166');
        }
        st.brdPrev = sb;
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
          K.toast('Đón ' + q.name + ' lên xe…', 'Picking up ' + q.name + '…', '#8aff6a');
          // VIEC lỗi 4a: st.i++ chỉ khi khách NGỒI YÊN (onSeated) — vừa gọi board thì chưa
          st.brd = i / 2; st.brdPrev = null;
          if (p.board) p.board({ onSeated: () => { st.i++; st.brd = null; K.talk([{ sp: q.name, vi: q.pick }]); } });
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
  // ---- 42. Nhà ống bốn mét vuông — cẩu thả tầng, rules ở tro_nhaong.js ----
  ch9_nhaong: troNhaong,

  // ---- 44. Mê cung trong ngõ — luật chơi nằm cả trong tro_mecung.js ----
  ch9_mecung: troMecung,
};