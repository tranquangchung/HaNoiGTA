// src/addons/hinh_m06.js — lớp hình cho ch2m6 "Hai bát phở" (dep06, VIEC 2026-12-31).
// Không import tĩnh (muon_xe nạp động, fail là cảnh chạy không bàn đá): mọi
// thứ lấy từ K (THREE, addProp, realPerson, kerb...). THREE mock trong smoke không có
// isBufferGeometry thật → mọi builder trả null, story_ch2 chạy nguyên như cũ.
// Texture vẽ bằng canvas ≤ 512, cache chung cả nhiệm vụ (material/geometry thì
// tạo mới từng cái — end() của story_ch2 dispose traverse, không đụng texture).
//
// Những gì dựng ở đây (chỉ phần hình, không đổi gameplay/thoại/keys):
//   shop()       — quán phở cô Hạnh tại chỗ giver đứng: quầy gỗ, pots nước dùng
//                 to bốc khói, mành sọc, biển "PHỞ CÔ HẠNH — HÀNG BỒ", bóng dây,
//                 ghế nhựa, bóng đổ blob. Cô Hạnh đã có sẵn (giverNpc của khung).
//   chessScene() — điểm giao: bàn đá + ván cờ tướng + tre + sen lấy từ kho GLB
//                 (muon_xe, nạp động), quân cờ tự dựng, cụ Sửu & cụ Dần NGỒI
//                 ghế đá đánh cờ (realPerson + pose sit), ngẩng đầu vẫy tay khi
//                 Minh tới gần, húp phở / giành nhau khi giao.
//   hazard()     — ổ gà / gờ giảm tốc đặt dọc tuyến (xe chạy qua là bát nhún).
//   trayHud()    — khay nhìn từ trên ở đáy màn hình: 2 bát + vành đỏ khi sắp
//                 rơi + vòng đồng hồ phở nguội.
//   makeTray/makeBowl — thay bản trong tro_khaypho.js khi có mặt: vân gỗ, nước
//                 dùng vẽ canvas + emissive ấm, bún/bò/hành, đũa, 3 khói. Giữ
//                 nguyên tag userData.pho + userData.puffs (KYx.steam, test dọn).
//   splash/tick/dispose — nước dùng bắn khi bát rơi + sợi phở vắt lủng lẳng trên
//                 xe, khói pot chạy theo tick.

const TEX = {};

// THREE thật? (mock headless không đặt cờ; THREE thật đặt cờ trên INSTANCE,
// không phải prototype — phải new mới kiểm được)
function real3(T) {
  try {
    return !!(T && T.BufferGeometry && new T.BufferGeometry().isBufferGeometry === true);
  } catch (e) { return false; }
}

const rgb = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

// Texture cache: vẽ một lần, dùng chung (wrap repeat). Headless không có canvas
// → null, material rơi về màu trơn như cũ.
function tex(T, key, w, h, paint, rx, ry) {
  if (key in TEX) return TEX[key];
  let t = null;
  if (typeof document !== 'undefined' && document.createElement) {
    try {
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      paint(cv.getContext('2d'), w, h);
      t = new T.CanvasTexture(cv);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      if (rx) t.repeat.set(rx, ry || rx);
    } catch (e) { t = null; }
  }
  TEX[key] = t;
  return t;
}

// Gộp nhiều part (geometry + transform + màu vertex) thành MESH DUY NHẤT —
// một draw call cho cả cụm đồ cùng material. Part nhận q (Quaternion) thay euler.
function mergeMesh(T, parts, mat) {
  const pos = [], nor = [], uv = [], col = [];
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(),
    p0 = new T.Vector3(), sc = new T.Vector3();
  for (const pt of parts) {
    let g = pt.g.index ? pt.g.toNonIndexed() : pt.g.clone();
    if (pt.q) q.copy(pt.q);
    else {
      e.set(pt.rx || 0, pt.ry || 0, pt.rz || 0);
      q.setFromEuler(e);
    }
    p0.set(pt.x || 0, pt.y || 0, pt.z || 0);
    const s = pt.s === undefined ? 1 : pt.s;
    sc.set(pt.sx === undefined ? s : pt.sx, pt.sy === undefined ? s : pt.sy,
      pt.sz === undefined ? s : pt.sz);
    m4.compose(p0, q, sc);
    g.applyMatrix4(m4);
    const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
    const n = pa.count, c = pt.c || [1, 1, 1];
    for (let i = 0; i < n; i++) {
      pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
      if (na) nor.push(na.getX(i), na.getY(i), na.getZ(i)); else nor.push(0, 1, 0);
      if (ua) uv.push(ua.getX(i), ua.getY(i)); else uv.push(0, 0);
      col.push(c[0], c[1], c[2]);
    }
    g.dispose();
    pt.g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return new T.Mesh(out, mat);
}

// Trụ/nseg thẳng từ a tới b (dây đèn, chân chống...) — cylinder định hướng q.
function segPart(T, a, b, r, c) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz) || 0.001;
  const q = new T.Quaternion().setFromUnitVectors(
    new T.Vector3(0, 1, 0), new T.Vector3(dx / len, dy / len, dz / len));
  return { g: new T.CylinderGeometry(r, r, len, 5), q, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, c };
}

// Bóng đổ blob: ellipse đen mờ dưới chân đồ (DEP: người/vật phải có bóng).
function shadowMesh(T, list) {
  const parts = list.map((s) => ({
    g: new T.CircleGeometry(s.r, 14), rx: -Math.PI / 2, y: 0.02,
    x: s.x || 0, z: s.z || 0, sx: s.sx || 1, sz: s.sz || 1,
  }));
  return mergeMesh(T, parts, new T.MeshBasicMaterial({
    color: 0x000000, transparent: true, opacity: 0.24, depthWrite: false,
  }));
}

// Khói: puff cầu trắng mờ, mỗi cái một material (opacity chạy theo phase).
function puff(T, r, op) {
  return new T.Mesh(new T.SphereGeometry(r, 8, 6),
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: op, depthWrite: false }));
}
// Chu kỳ khói: cùng công thức KYx.steam (u = (t*cyc+ph)%1, mờ + to theo chiều cao).
function steamUpd(puffs, t, baseY, rise, cyc, sway) {
  for (const p of puffs) {
    const u = (t * cyc + p.userData.ph) % 1;
    p.position.y = baseY + u * rise;
    p.position.x = (p.userData.bx || 0) + Math.sin(t * 2 + p.userData.ph * 9) * (sway || 0.04);
    p.material.opacity = 0.34 * (1 - u);
    const s = 0.7 + u * 1.1;
    p.scale.set(s, s, s);
  }
}

// ---- painters (canvas, không chữ ngoài từ đề bài: tên quán/món/tên phố) ----

// Vân gỗ: nền nâu + vệt grain sin + mắt gỗ.
function woodPaint(c, w, h) {
  c.fillStyle = '#8a5a33'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const y = Math.random() * h;
    c.strokeStyle = Math.random() < 0.5 ? 'rgba(90,52,24,0.5)' : 'rgba(168,116,66,0.4)';
    c.lineWidth = 1 + Math.random() * 2;
    c.beginPath(); c.moveTo(0, y);
    for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * 0.05 + i) * 3 + (Math.random() - 0.5) * 2);
    c.stroke();
  }
  for (let i = 0; i < 3; i++) {           // mắt gỗ
    const x = Math.random() * w, y = Math.random() * h;
    for (let r = 8; r > 1; r -= 2.4) {
      c.strokeStyle = 'rgba(70,40,18,0.55)'; c.lineWidth = 1.4;
      c.beginPath(); c.ellipse(x, y, r, r * 0.6, 0.3, 0, 6.3); c.stroke();
    }
  }
}

// Mành sọc đỏ/trắng hiên quán phở.
function awningPaint(c, w, h) {
  const sw = 32;
  for (let x = 0; x < w; x += sw) {
    c.fillStyle = (x / sw) % 2 ? '#f2ead8' : '#c0392b';
    c.fillRect(x, 0, sw, h);
    c.fillStyle = 'rgba(0,0,0,0.14)';
    c.fillRect(x, 0, 2, h);               // đường may giữa sọc
  }
  c.fillStyle = 'rgba(60,30,10,0.25)';    // viền dưới hơi xỉn
  c.fillRect(0, h - 10, w, 10);
}

// Nước dùng: nền nâu + vệt mỡ + giọt dầu + hành tiêu rải.
function brothPaint(c, w, h) {
  c.fillStyle = '#9a6230'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) {           // vệt dầu xoáy sáng
    c.strokeStyle = 'rgba(190,130,66,0.55)'; c.lineWidth = 4 + Math.random() * 4;
    c.beginPath();
    c.arc(Math.random() * w, Math.random() * h, 12 + Math.random() * 22, Math.random() * 6, Math.random() * 3 + 1);
    c.stroke();
  }
  for (let i = 0; i < 14; i++) {          // giọt mỡ động vật
    c.fillStyle = 'rgba(217,142,43,0.8)';
    c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 0, 6.3); c.fill();
  }
  for (let i = 0; i < 10; i++) {          // hành lá + tiêu
    c.fillStyle = i % 3 ? '#63a844' : '#3a2a18';
    c.fillRect(Math.random() * w, Math.random() * h, 4, 3);
  }
}

// Biển hiệu: nền + viền + 1–2 dòng chữ (chữ chỉ lấy từ đề bài/thực đơn/tên phố).
function signPaint(bg, fg, lines) {
  return (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = fg; c.lineWidth = 6;
    c.strokeRect(9, 9, w - 18, h - 18);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach((s, i) => {
      const fs = n > 1 ? (i === 0 ? Math.floor(h * 0.4) : Math.floor(h * 0.22)) : Math.floor(h * 0.5);
      c.font = 'bold ' + fs + 'px sans-serif';
      c.fillText(s, w / 2, h * (n > 1 ? (i === 0 ? 0.38 : 0.75) : 0.53));
    });
  };
}

// ---- khay + bát phở (thay bản tro_khaypho.js; giữ tag pho/puffs) ----

// Khay gỗ tròn:disc + vành, mặt disc vẽ vân gỗ (1 draw cho cả khay).
export function makeTray06(K) {
  const T = K.THREE;
  if (!real3(T)) return null;
  const g = new T.Group();
  const wood = tex(T, 'wood', 256, 256, woodPaint, 2, 2);
  const disc = new T.Mesh(new T.CylinderGeometry(0.42, 0.40, 0.03, 22),
    new T.MeshLambertMaterial({ color: wood ? 0xffffff : 0x8a5a33, map: wood }));
  disc.position.y = 0.015;
  const rim = new T.Mesh(new T.TorusGeometry(0.42, 0.024, 8, 26),
    new T.MeshLambertMaterial({ color: 0x6e4526 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.03;
  g.add(disc, rim);
  g.userData.pho = 'tray';   // tag dọn dẹp giữ nguyên theo khế ước của tro_khaypho
  return g;
}

// Một bát phở ~0.3 m: thân sứ viền xanh + đũa gác mép + bún/bò/hành (gộp 1
// draw vertex-color), mặt nước dùng texture canvas emissive ấm, 3 khói.
export function makeBowl06(K) {
  const T = K.THREE;
  if (!real3(T)) return null;
  const g = new T.Group();
  const rnd = (a, b) => a + Math.random() * (b - a);
  const C = {
    body: rgb(0xf7f2e7), rim: rgb(0x3a6ea8), bun: rgb(0xf2e8cf),
    bo: rgb(0x7a4526), hanh: rgb(0x63a844), chop: rgb(0xb98d5f),
  };
  const parts = [
    { g: new T.CylinderGeometry(0.15, 0.10, 0.10, 18), y: 0.05, c: C.body },
    { g: new T.TorusGeometry(0.147, 0.013, 8, 22), rx: Math.PI / 2, y: 0.10, c: C.rim },
    { g: new T.BoxGeometry(0.012, 0.012, 0.34), x: -0.02, y: 0.124, ry: 0.5, rz: 0.05, c: C.chop },
    { g: new T.BoxGeometry(0.012, 0.012, 0.34), x: 0.005, y: 0.133, ry: 0.42, rz: -0.04, c: C.chop },
  ];
  for (let i = 0; i < 4; i++) {   // bún
    const a = rnd(0, 6.3), r = rnd(0, 0.075);
    parts.push({ g: new T.BoxGeometry(0.16, 0.012, 0.026), x: Math.cos(a) * r, y: 0.103, z: Math.sin(a) * r, ry: rnd(0, 3), c: C.bun });
  }
  for (let i = 0; i < 4; i++) {   // bò
    const a = rnd(0, 6.3), r = rnd(0.02, 0.09);
    parts.push({ g: new T.BoxGeometry(0.05, 0.014, 0.04), x: Math.cos(a) * r, y: 0.107, z: Math.sin(a) * r, ry: rnd(0, 3), c: C.bo });
  }
  for (let i = 0; i < 5; i++) {   // hành lá
    const a = rnd(0, 6.3), r = rnd(0, 0.1);
    parts.push({ g: new T.BoxGeometry(0.022, 0.01, 0.022), x: Math.cos(a) * r, y: 0.109, z: Math.sin(a) * r, ry: rnd(0, 3), c: C.hanh });
  }
  g.add(mergeMesh(T, parts, new T.MeshLambertMaterial({ vertexColors: true })));
  const bt = tex(T, 'broth', 128, 128, brothPaint);
  const broth = new T.Mesh(new T.CylinderGeometry(0.133, 0.133, 0.014, 18),
    new T.MeshLambertMaterial({ color: bt ? 0xffffff : 0x9a6230, map: bt, emissive: 0x241206 }));
  broth.position.y = 0.094;
  g.add(broth);
  const puffs = [];
  for (let i = 0; i < 3; i++) {
    const p = puff(T, 0.032, 0.3);
    p.position.set((i - 1) * 0.05, 0.17, i === 1 ? 0.03 : -0.02);
    p.userData.ph = i * 0.34;
    g.add(p); puffs.push(p);
  }
  g.userData.puffs = puffs;       // KYx.steam đọc đúng trường này
  g.userData.pho = 'bowl';
  return g;
}

// ---- quán phở cô Hạnh (gốc tại chỗ giver đứng, mặt hướng ra đường) ----
// Cô Hạnh là giverNpc của khung — không tạo người thứ hai; quán dựng phía sau
// lưng cô 1 m để cô đứng ngay trước quầy trong khung hình khi người chơi tới.
export function shop06(K, home, spot, dest) {
  const T = K.THREE;
  if (!real3(T)) return null;
  try {
    const kp = (K.kerb && K.kerb(spot)) || spot;   // ≈ vị trí giver (cùng phép kerb)
    let ux = spot.x - kp.x, uz = spot.z - kp.z;    // vỉa hè → tim đường
    let L = Math.hypot(ux, uz);
    if (L < 0.5) {                                  // spot đã ở mép đường: lấy hướng ngược lại từ dest
      ux = kp.x - dest.x; uz = kp.z - dest.z;
      L = Math.hypot(ux, uz) || 1;
    }
    ux /= L; uz /= L;
    const g = new T.Group();
    const C = {
      wood: rgb(0x7a4a28), top: rgb(0xa5713d), post: rgb(0x4a3020),
      stove: rgb(0x2f2f33), pot: rgb(0x8f979e), lid: rgb(0xb9c0c6),
      cream: rgb(0xf7f2e7), red: rgb(0xb03a2e), seat: rgb(0x3a6ea8), crate: rgb(0x6e4526),
    };
    const parts = [
      { g: new T.BoxGeometry(2.4, 0.9, 0.7), y: 0.45, z: 0.35, c: C.wood },        // thân quầy
      { g: new T.BoxGeometry(2.6, 0.07, 0.86), y: 0.93, z: 0.35, c: C.top },       // mặt đá
      { g: new T.BoxGeometry(0.75, 0.55, 0.6), x: -0.6, y: 0.275, z: -0.2, c: C.stove }, // bếp
      { g: new T.CylinderGeometry(0.40, 0.36, 0.55, 16), x: -0.6, y: 0.83, z: -0.2, c: C.pot },  // pot to
      { g: new T.CylinderGeometry(0.43, 0.43, 0.05, 16), x: -0.6, y: 1.13, z: -0.2, c: C.lid },  // vung
      { g: new T.SphereGeometry(0.045, 8, 6), x: -0.6, y: 1.19, z: -0.2, c: C.stove },
      { g: new T.BoxGeometry(0.1, 0.03, 0.05), x: -1.02, y: 0.95, z: -0.2, c: C.stove },  // quai pot
      { g: new T.BoxGeometry(0.1, 0.03, 0.05), x: -0.18, y: 0.95, z: -0.2, c: C.stove },
      { g: new T.CylinderGeometry(0.13, 0.13, 0.55, 10), x: -1.05, y: 0.275, z: -0.55, c: C.red }, // bình gas
      { g: new T.BoxGeometry(0.5, 0.35, 0.4), x: 0.95, y: 0.175, z: -0.15, c: C.crate },
    ];
    for (let i = 0; i < 3; i++)   // chồng bát lên mặt quầy
      parts.push({ g: new T.CylinderGeometry(0.17, 0.13, 0.055, 14), x: 0.5, y: 1.0 + i * 0.062, z: 0.3, c: C.cream });
    parts.push({ g: new T.CylinderGeometry(0.07, 0.07, 0.34, 10), x: 0.95, y: 1.14, z: 0.25, c: C.red }); // bình thủy
    for (const sx of [-1.2, 1.2]) for (const sz of [-0.5, 0.85])  // 4 cột
      parts.push({ g: new T.CylinderGeometry(0.05, 0.05, 2.7, 8), x: sx, y: 1.35, z: sz, c: C.post });
    for (const sx of [-0.55, 0.55]) {   // 2 ghế nhựa trước quầy
      parts.push({ g: new T.CylinderGeometry(0.17, 0.17, 0.06, 12), x: sx, y: 0.46, z: 1.2, c: C.seat });
      parts.push({ g: new T.CylinderGeometry(0.05, 0.06, 0.44, 8), x: sx, y: 0.22, z: 1.2, c: C.seat });
    }
    g.add(mergeMesh(T, parts, new T.MeshLambertMaterial({ vertexColors: true })));
    // mành sọc chéo trước mặt + dải mép
    const aw = tex(T, 'awning', 256, 128, awningPaint, 3, 1);
    const awn = mergeMesh(T, [
      { g: new T.BoxGeometry(2.9, 0.06, 1.9), y: 2.66, z: 0.15, rx: 0.16 },
      { g: new T.BoxGeometry(2.9, 0.24, 0.04), y: 2.44, z: 1.06 },
    ], new T.MeshLambertMaterial({ color: aw ? 0xffffff : 0xc0392b, map: aw }));
    g.add(awn);
    // biển hiệu + 2 thanh treo
    const sg = tex(T, 'signHanh', 512, 160, signPaint('#a3282d', '#ffd76a', ['PHỞ CÔ HẠNH', 'HÀNG BỒ']));
    const sign = new T.Mesh(new T.PlaneGeometry(2.0, 0.6),
      new T.MeshLambertMaterial({ color: sg ? 0xffffff : 0xa3282d, map: sg, emissive: 0x2a1208, side: T.DoubleSide }));
    sign.position.set(0, 2.12, 0.92);
    g.add(sign);
    // bóng dây dọc mép mành (emissive — không dùng đèn thật)
    const bulbParts = [];
    for (let i = 0; i < 5; i++)
      bulbParts.push({ g: new T.SphereGeometry(0.05, 8, 6), x: -1.0 + i * 0.5, y: 2.34, z: 1.0 });
    g.add(mergeMesh(T, bulbParts, new T.MeshLambertMaterial({ color: 0x110c04, emissive: 0xffb347 })));
    // khói pot nước dùng
    const steam = [];
    for (let i = 0; i < 3; i++) {
      const p = puff(T, 0.10, 0.34);
      p.position.set(-0.6 + (i - 1) * 0.1, 1.25, -0.2);
      p.userData.ph = i * 0.34; p.userData.bx = -0.6 + (i - 1) * 0.1;
      g.add(p); steam.push(p);
    }
    g.add(shadowMesh(T, [
      { r: 1.5, x: 0, z: 0.2, sx: 1.15, sz: 0.85 },   // bóng quầy
      { r: 0.24, x: -0.55, z: 1.2 }, { r: 0.24, x: 0.55, z: 1.2 },
      { r: 0.3, x: -1.05, z: -0.55 },
    ]));
    g.userData.steam = steam;
    K.addProp(g, kp.x - ux * 1.0, kp.z - uz * 1.0);
    g.rotation.y = Math.atan2(ux, uz);   // mặt trước (+z cục bộ) hướng ra đường
    return g;
  } catch (e) { return null; }
}

// ---- điểm giao: bàn đá cờ tướng ven hồ — ông Sửu & ông Dần đang đánh cờ.
// Gốc tại dest, +z cục bộ hướng về home (hướng người chơi tới). Bàn đá + ván
// cờ + tre + sen lấy từ kho GLB (muon_xe nạp động; fail → cảnh chỉ còn bóng +
// quân cờ); quân cờ tự dựng vì kho chưa có (ghi THIẾU trong BAO_CAO).
const MF06 = import('./muon_xe.js').catch(() => null);

export function chessScene06(K, dest, home) {
  const T = K.THREE;
  if (!real3(T)) return null;
  try {
    let hx = home.x - dest.x, hz = home.z - dest.z;
    const L = Math.hypot(hx, hz) || 1;
    hx /= L; hz /= L;
    const ry = Math.atan2(hx, hz);           // xoay group: +z local = hướng home
    const cosr = Math.cos(ry), sinr = Math.sin(ry);
    const w2l = (lx, lz) => ({ x: dest.x + lx * cosr + lz * sinr, z: dest.z - lx * sinr + lz * cosr });
    const city = K.ctx.city;
    const gy = (city && city.groundY && city.groundY(dest.x, dest.z)) || 0;
    const g = new T.Group();
    // bóng blob dưới bàn, 2 ghế đá, 2 khóm tre (vật thật mount sau)
    g.add(shadowMesh(T, [
      { r: 1.15, y: 0.02, sx: 1.1 },
      { r: 0.3, x: 0, z: -1.5 }, { r: 0.3, x: 0, z: 1.5 },
      { r: 0.55, x: 3.4, z: -3.2 }, { r: 0.55, x: 3.4, z: 3.4 },
      { r: 0.3, x: 1.5, z: -0.55 }, { r: 0.3, x: 1.5, z: 0.6 },
    ]));
    // quân cờ tướng tự dựng (kho chưa có): đĩa dẹt 2 màu đỏ/đen rải trên ván
    const C = { red: rgb(0xb03a2e), blk: rgb(0x33291f) };
    const pparts = [];
    let seed = 20261231;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 14; i++)
      pparts.push({
        g: new T.CylinderGeometry(0.021, 0.021, 0.012, 10),
        x: (rnd() - 0.5) * 0.4, y: 0.782, z: (rnd() - 0.5) * 0.44,
        c: i % 2 ? C.red : C.blk,
      });
    g.add(mergeMesh(T, pparts, new T.MeshLambertMaterial({ vertexColors: true })));
    // 2 cụ: Sửu ngồi ghế (0,-1.5) hướng +z về bàn, Dần ngồi (0,1.5) hướng lại
    const anims = [];                          // bát đang bay lên bàn
    const api = { mode: 'idle', serveT: 0, g };
    const mkOld = (shirt, who, side, slim) => {
      const p = K.realPerson && K.realPerson(shirt, who);
      if (!p) return;
      const w = w2l(0, side * 1.5);
      K.addProp(p, w.x, w.z);
      p.position.y -= 0.32;                    // mặt ghế 0.51, pose sit hạ gốc 0.83
      p.rotation.y = ry + (side > 0 ? Math.PI : 0);
      p.scale.x *= slim; p.scale.z *= slim;    // thân hình khác nhau (đề bài)
      const cs = K.ctx.storyCast;
      const e = cs && cs.list.find((q) => q.g === p);
      if (!e || !e.char) return;
      e.own = true;                            // không để cast tự xoay / cho đứng dậy
      const chr = e.char;
      const os = chr.setPose.bind(chr);
      chr.setPose = (nm, f) => os('sit', f === undefined ? 0.5 : f);
      os('sit', 0.5);
      const head = chr.group.getObjectByName('Head') || null;
      const arm = e.arm;
      const a = { g: p, t: Math.random() * 6, mv: 1 + Math.random() * 3, ph: 0, waved: false, side };
      const ou = chr.update.bind(chr);
      chr.update = (dt) => { ou(dt); oldAct(a, api, K, dt, head, arm); };
    };
    mkOld(0x46586e, 'Ông Sửu', -1, 0.94);
    mkOld(0x9a7a4a, 'Ông Dần', 1, 1.06);
    // two neighbours stand on the far side and watch the game: the crowd shows where the table is
    for (const [who, shirt, lz] of [['Ông Ba', 0x3f6b8f, -0.55], ['Con ông Ba', 0x2c3e50, 0.6]]) {
      const p = K.realPerson && K.realPerson(shirt, who);
      if (!p) continue;
      const w = w2l(1.5, lz);
      K.addProp(p, w.x, w.z);
      p.rotation.y = ry - Math.PI / 2;
      const e = K.ctx.storyCast && K.ctx.storyCast.list.find((q) => q.g === p);
      if (e) e.own = true;
    }
    const pk = w2l(0.3, 3.1), cp = w2l(-3.1, 0.7), cl = w2l(0.5, 0.15);
    api.park = { x: pk.x, z: pk.z, h: ry + Math.PI };
    api.cam = { p: [cp.x, gy + 1.75, cp.z], l: [cl.x, gy + 0.85, cl.z], pho: true };
    // kho: bàn đá (ban_da) + ván cờ (co_tuong) + tre (bui_tre) ×2 + sen (sen) ×3
    const mount = (key, x, y, z, rry) => {
      if (!MF06) return;
      MF06.then((m) => {
        if (!m || !g.parent) return;
        m.createMuon(K.ctx).get('kho/' + key, (root) => {
          if (!root || !g.parent) return;      // cảnh đã rời scene → không mount
          root.position.set(x, y, z);
          if (rry) root.rotation.y = rry;
          g.add(root);
        });
      });
    };
    mount('ban_da', 0, 0, 0, 0);
    mount('co_tuong', 0, 0.75, 0, 0);          // ván cờ đặt trên mặt bàn đá
    mount('bui_tre', 3.4, 0, -3.2, 0.7);
    mount('bui_tre', 3.4, 0, 3.4, 2.2);
    mount('sen', -1.6, 0, -2.4, 0.4);
    mount('sen', 0.4, 0, -2.8, 1.9);
    mount('sen', 1.9, 0, -2.3, 3.3);
    K.addProp(g, dest.x, dest.z);
    g.rotation.y = ry;
    // bát còn nguyên bay từ khay lên bàn: 2 bát mỗi cụ một bát, 1 bát giữa để
    // hai cụ giành (quỹ đạo ~1.4 s, đáp xong khói vẫn bốc như thường).
    api.serve = (n, bowls) => {
      api.mode = n >= 2 ? 'eat' : 'fight';
      api.serveT = 0;
      for (let i = 0; i < n && i < bowls.length; i++) {
        const m = bowls[i];
        if (!m) continue;
        m.updateWorldMatrix(true, false);
        const e = m.matrixWorld.elements;
        K.ctx.scene.add(m);                    // rời khay, giữ toạ độ thế giới
        m.position.set(e[12], e[13], e[14]);
        m.rotation.set(0, 0, 0);
        const lz = n >= 2 ? (i === 0 ? -0.55 : 0.55) : 0.42;
        const w = w2l(0, lz);
        anims.push({ m, t: 0, x0: e[12], y0: e[13], z0: e[14], x1: w.x, y1: gy + 0.76, z1: w.z });
      }
    };
    // chạy mỗi frame từ story_ch2: bát bay lên bàn + bộ đếm cảnh giao.
    api.tick = (h) => {
      api.serveT += h;
      for (let i = anims.length - 1; i >= 0; i--) {
        const an = anims[i];
        an.t += h;
        const u = Math.min(1, an.t / 1.4);
        const s = u * u * (3 - 2 * u);
        an.m.position.set(
          an.x0 + (an.x1 - an.x0) * s,
          an.y0 + (an.y1 - an.y0) * s + Math.sin(Math.PI * u) * 0.55,
          an.z0 + (an.z1 - an.z0) * s);
        an.m.rotation.y += h * 2 * (1 - u);
        if (u >= 1) anims.splice(i, 1);
      }
    };
    return api;
  } catch (e) { return null; }
}

// Anim cụ già (chạy sau cast update): idle — thi thoảng với tay đi quân cờ +
// gật đầu xem xét; Minh vào <40 m thì ngẩng đầu, <26 m vẫy tay (cast lo cánh
// tay); eat — húp từng miếng phở; fight — cùng chồm về giữa giành một bát.
function oldAct(a, api, K, dt, head, arm) {
  if (!arm) return;
  a.t += dt;
  const dx = (K.px() || 0) - a.g.position.x, dz = (K.pz() || 0) - a.g.position.z;
  const d = Math.hypot(dx, dz);
  if (api.mode === 'eat') {
    const s = Math.max(0, Math.sin((a.t * 0.55 + (a.side > 0 ? 0.5 : 0)) * Math.PI * 2));
    arm.rotation.x = -0.3 - 0.8 * s;           // tay về miệng
    arm.rotation.z = -0.25 * s;
    if (head) head.rotation.x = 0.28 * s - 0.04;   // gật đầu, thổi nguội húp tiếp
  } else if (api.mode === 'fight') {
    const tug = Math.sin(a.t * 3.1 + (a.side > 0 ? 0 : Math.PI));
    arm.rotation.x = -1.15;
    arm.rotation.z = -0.5 + 0.22 * tug;
    if (head) head.rotation.x = 0.4;           // mắt dán vào bát
  } else {
    a.mv -= dt;
    if (a.mv <= 0) { a.mv = 2.5 + Math.random() * 3.5; a.ph = 0.0001; }
    if (a.ph > 0) {
      a.ph += dt / 1.3;
      if (a.ph >= 1) a.ph = 0;
      else {
        const s = Math.sin(a.ph * Math.PI);
        arm.rotation.x = -1.05 * s;            // với tay đi quân cờ
        arm.rotation.z = -0.3 * s;
        if (head) head.rotation.x = 0.3 * s;   // cúi xem cờ
      }
    } else if (head && d < 40) {
      head.rotation.x = -0.45 * Math.min(1, (40 - d) / 12);   // ngẩng đầu nhìn Minh
    }
    if (d < 26 && !a.waved) {
      a.waved = true;
      const cs = K.ctx.storyCast;
      if (cs && cs.waver) cs.waver(a.g);       // vẫy tay (cast tự vung cánh)
    }
  }
}

// ---- ổ gà / gờ giảm tốc giữa lòng đường (nhìn thấy trước khi tới — chạy qua
// với tốc độ là bát nhún lên). ang: local +x vuông góc hướng chạy.
export function hazard06(K, st, x, z, ang, kind) {
  const T = K.THREE;
  if (!real3(T)) return;
  try {
    const g = new T.Group();
    if (kind === 'bump') {
      // gờ giảm tốc: thanh 3 m sơn sọc vàng/đen ngang đường
      const parts = [];
      for (let i = 0; i < 6; i++)
        parts.push({ g: new T.BoxGeometry(0.5, 0.07, 0.32), x: -1.25 + i * 0.5, y: 0.035, c: i % 2 ? rgb(0xd9b028) : rgb(0x2e2a24) });
      g.add(mergeMesh(T, parts, new T.MeshLambertMaterial({ vertexColors: true })));
    } else {
      // ổ gà: vũng tối + mép đất vụn + vài cục đất vỡ (1 draw)
      const parts = [
        { g: new T.CircleGeometry(0.62, 12), rx: -Math.PI / 2, y: 0.012, sx: 1.3, c: rgb(0x4a3a26) },
        { g: new T.CircleGeometry(0.5, 12), rx: -Math.PI / 2, y: 0.018, sx: 1.3, sz: 0.85, c: rgb(0x14100b) },
      ];
      for (let i = 0; i < 5; i++) {
        const an = i * 1.26 + 0.4;
        parts.push({ g: new T.SphereGeometry(0.05 + (i % 3) * 0.02, 6, 5), x: Math.cos(an) * 0.62, y: 0.02, z: Math.sin(an) * 0.45, sy: 0.5, c: rgb(0x5a4630) });
      }
      g.add(mergeMesh(T, parts, new T.MeshLambertMaterial({ vertexColors: true })));
    }
    K.addProp(g, x, z);
    g.rotation.y = ang;
  } catch (e) { /* hình vẽ không bao giờ làm sập nhiệm vụ */ }
}

// ---- HUD khay: nhìn từ trên ở đáy giữa màn hình — vị trí 2 bát trên khay,
// vành đỏ dần khi sắp tuột, vòng đồng hồ phở nguội. pointer-events:none nên
// không bao giờ chắn điều khiển; headless không có document → null.
export function trayHud06(K, st) {
  if (typeof document === 'undefined' || !document.body || !document.createElement) return null;
  try {
    const cv = document.createElement('canvas');
    cv.width = 240; cv.height = 150;
    cv.style.cssText = 'position:fixed;left:50%;bottom:8px;transform:translateX(-50%);pointer-events:none;z-index:30;opacity:0.92;';
    document.body.appendChild(cv);
    return { cv };
  } catch (e) { return null; }
}

// Vẽ lại HUD mỗi tick (tick06 gọi). bowlOff: [[ox,oz]|null ×2] do story_ch2
// cập nhật — lệch trượt thật của bát trên khay, phóng to cho nhìn rõ.
function trayHudDraw06(st) {
  const hud = st.hud06;
  if (!hud || !hud.cv || !hud.cv.getContext) return;
  const c = hud.cv.getContext('2d');
  const w = hud.cv.width, h = hud.cv.height;
  c.clearRect(0, 0, w, h);
  if (st.stage !== 'deliver') return;          // đang giao/ăn thì giấu cho gọn
  const cx = w / 2, cy = h / 2 + 4, R = 50;
  // vòng đồng hồ nguội (còn nguyên vòng = phở còn nóng)
  const left = Math.max(0, 1 - (st.cool || 0) / (st.clock || 100));
  c.lineWidth = 6;
  c.strokeStyle = 'rgba(20,16,10,0.55)';
  c.beginPath(); c.arc(cx, cy, R + 10, 0, 6.3); c.stroke();
  c.strokeStyle = left > 0.35 ? '#8aff6a' : left > 0.15 ? '#ffd166' : '#ff4d6d';
  c.beginPath(); c.arc(cx, cy, R + 10, -Math.PI / 2, -Math.PI / 2 + Math.max(0.02, left) * 6.283); c.stroke();
  // mặt khay nhìn từ trên: disc gỗ + vành đỏ dần theo độ trượt
  const slip = Math.min(1, st.slipMax || 0);
  c.fillStyle = '#8a5a33';
  c.beginPath(); c.arc(cx, cy, R, 0, 6.3); c.fill();
  c.strokeStyle = 'rgb(' + Math.round(138 + slip * 110) + ',' + Math.round(90 - slip * 62) + ',40)';
  c.lineWidth = 5 + slip * 3;
  c.beginPath(); c.arc(cx, cy, R, 0, 6.3); c.stroke();
  // 2 bát theo lệch trượt thật (ox/oz mét → pixel, thu 0.8 cho vừa vành)
  const S = (R / 0.42) * 0.8;
  for (let i = 0; i < 2; i++) {
    const o = st.bowlOff && st.bowlOff[i];
    if (!o) continue;
    const bx = cx + o[0] * S, by = cy + o[1] * S;
    c.fillStyle = '#f7f2e7';
    c.beginPath(); c.arc(bx, by, 14, 0, 6.3); c.fill();
    c.strokeStyle = '#3a6ea8'; c.lineWidth = 2.5;
    c.beginPath(); c.arc(bx, by, 14, 0, 6.3); c.stroke();
    c.fillStyle = '#9a6230';
    c.beginPath(); c.arc(bx, by, 10, 0, 6.3); c.fill();
  }
}

// ---- bát rơi: nước dùng bắn + sợi phở vắt lủng lẳng trên xe (hit feedback) ----
// wx/wy/wz: vị trí bát văng khỏi khay; dx/dz: hướng văng; vs: xe đang chạy.
export function splash06(K, st, wx, wy, wz, dx, dz, vs) {
  const T = K.THREE;
  if (!real3(T)) return;
  try {
    if (!st.fx) st.fx = { drops: [], draped: [] };
    // vệt nước dùng bay tung (1 mesh gộp 9 giọt, parabol + mờ dần trong tick)
    const parts = [];
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * 6.3, r = Math.random() * 0.06;
      parts.push({ g: new T.SphereGeometry(0.016 + Math.random() * 0.016, 6, 5), x: Math.cos(a) * r, y: Math.random() * 0.05, z: Math.sin(a) * r });
    }
    const drop = mergeMesh(T, parts, new T.MeshBasicMaterial({ color: 0xb5793f, transparent: true, opacity: 0.9, depthWrite: false }));
    drop.position.set(wx, wy, wz);
    K.ctx.scene.add(drop);
    const sp = K.speed ? K.speed() : 0;
    st.fx.drops.push({
      g: drop, t: 0,
      vx: dx * (1.4 + sp * 0.06) + (Math.random() - 0.5),
      vy: 1.6 + Math.random() * 0.8,
      vz: dz * (1.4 + sp * 0.06) + (Math.random() - 0.5),
    });
    // sợi phở vắt qua mép khay, lủng lẳng sau lưng người lái (toạ độ xe: khay
    // ở (0, 0.82, -0.78) — story_ch2 gắn khay đúng chỗ đó)
    if (vs && vs.group && st.fx.draped.length < 6) {
      const strands = [];
      for (let i = 0; i < 4; i++) {
        const len = 0.18 + Math.random() * 0.14;
        strands.push({
          g: new T.BoxGeometry(0.013, len, 0.013),
          x: 0.16 + i * 0.055, y: 0.82 - len / 2 + 0.02, z: -0.78 - 0.30 - Math.random() * 0.06,
          rx: (Math.random() - 0.5) * 0.3, rz: (Math.random() - 0.5) * 0.3,
          c: i % 2 ? rgb(0xf2e8cf) : rgb(0xd9b98a),
        });
      }
      const dr = mergeMesh(T, strands, new T.MeshLambertMaterial({ vertexColors: true }));
      vs.group.add(dr);
      st.fx.draped.push({ g: dr, ph: Math.random() * 6 });
    }
  } catch (e) { /* không bao giờ làm sập nhiệm vụ vì hình vẽ */ }
}

// Chạy mỗi tick từ story_ch2: khói pot quán + vệt nước + phở lủng lẳng.
export function tick06(K, st, h) {
  try {
    if (st.h06shop && st.h06shop.userData.steam)
      steamUpd(st.h06shop.userData.steam, st.t, 1.25, 1.0, 0.22, 0.06);
    trayHudDraw06(st);
    const fx = st.fx;
    if (!fx) return;
    for (let i = fx.drops.length - 1; i >= 0; i--) {
      const d = fx.drops[i];
      d.t += h;
      d.vy -= 9.8 * h;
      d.g.position.x += d.vx * h;
      d.g.position.y += d.vy * h;
      d.g.position.z += d.vz * h;
      d.g.material.opacity = Math.max(0, 0.9 * (1 - d.t / 0.8));
      if (d.t > 0.8) {
        if (d.g.parent) d.g.parent.remove(d.g);
        d.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        fx.drops.splice(i, 1);
      }
    }
    for (const dr of fx.draped) dr.g.rotation.z = Math.sin(st.t * 2.2 + dr.ph) * 0.07;
  } catch (e) { /* idem */ }
}

// Dọn phần tự tạo ngoài addProp (khói/vệt nước/phở vắt); quán + bàn + khách đi
// qua K.addProp nên khung clearProps lo. called từ end() của ch2_phobo.
export function dispose06(K, st) {
  if (st.hud06 && st.hud06.cv && st.hud06.cv.parentNode)
    st.hud06.cv.parentNode.removeChild(st.hud06.cv);
  st.hud06 = null;
  const fx = st.fx;
  if (!fx) return;
  const kill = (g) => {
    if (g.parent) g.parent.remove(g);
    g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  };
  for (const d of fx.drops) kill(d.g);
  for (const dr of fx.draped) kill(dr.g);
  st.fx = null;
}

// bundle cho story_ch2.js import tĩnh một phát
export const HINH06 = {
  shop: shop06, chessScene: chessScene06, hazard: hazard06, trayHud: trayHud06,
  makeTray: makeTray06, makeBowl: makeBowl06,
  splash: splash06, tick: tick06, dispose: dispose06,
};