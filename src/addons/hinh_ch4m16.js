// hinh_ch4m16.js — lớp hình cho nhiệm vụ ch4m16 "Tủ lạnh cũ" (VIEC kho_ch4m16).
// Chủ nhân game bảo "đồ hoạ như thời nguyên thủ, làm lại hết": nhiệm vụ này từng
// chỉ có một khối xám phẳng làm tủ lạnh, nền chợ Đồng Xuân là cỏ trơn + nước,
// không cửa hàng, không thang, không thùng. Ở đây dựng lại đúng ba thứ đó bằng
// model kho (assets/muon/kho) + canvas texture tiếng Việt có dấu:
//   cargo(K)  — tủ lạnh cũ chằng dây trên xe máy: dolly gỗ 4 bánh, thân tủ có
//               đường cửa/tay nắm/rỉ sét, hai dây chằng; model kho/ tu_lanh
//               thay dần khi nạp xong, còn lại là stand-in vẽ tay.
//   shop(K,..)— cửa hàng đồ cũ: nhà ống, biển "ĐỒ CŨ", mái hiên sọc, thang dựa
//               tường, thùng gỗ xếp, đèn dây, ti vi + radio cũ.
//   pile(K,..)— đống đồ cũ ở điểm trả Hàng Bồ để cảnh kết không trống trơn.
// Không đụng luật chơi, tốc độ, lời thoại hay phím: chỉ thêm/thay hình.
// Model kho dùng clone riêng (own()) rồi release() dispose khi nhiệm vụ kết —
// chu kỳ vào/ra 10 lần không vượt memory (KHO.md / DEP.md).
import { createMuon } from './muon_xe.js';

let MUON = null;
function muon(ctx) {
  try { if (!MUON && ctx) MUON = createMuon(ctx); return MUON; }
  catch (e) { return null; }
}
// muon.get trả clone(true) dùng chung geometry/material; dropProp/unprop sẽ dispose
// từng instance nên phải own() trước, và đánh dấu để release() biết mà dispose.
function own(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry = o.geometry.clone();
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
    o.userData.own = 1;
  });
  return root;
}
function kho(ctx, name, cb) {
  try {
    const m = muon(ctx);
    if (!m) return;
    m.get('kho/' + name, (root) => { if (root) cb(own(root)); });
  } catch (e) { /* không có loader: giữ stand-in vẽ tay */ }
}
const LIM = 60;   // GLB có node lạc xa làm Box3 sai (xem hinh_m01.js)
function meshBox(T, root) {
  const b = new T.Box3(), t = new T.Box3(), sz = new T.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    t.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    if (Math.max(sz.x, sz.y, sz.z) > LIM) return;
    b.union(t);
  });
  return b;
}
// đặt model lên đất tại (x,z), giữa tâm, cao s lần
function place(root, T, s, x, y, z) {
  const b = meshBox(T, root), k = s || 1;
  root.scale.setScalar(k);
  root.position.set((x || 0) - ((b.min.x + b.max.x) / 2) * k, (y || 0) - b.min.y * k, (z || 0) - ((b.min.z + b.max.z) / 2) * k);
  return root;
}

// ---- canvas texture dùng chung (cache module; texture sống lâu hơn prop) ----
const TEX = {};
function tex(T, key, w, h, paint) {
  if (TEX[key]) return TEX[key];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
  t.userData.shared = true;
  return (TEX[key] = t);
}
const rnd = (a, b) => a + Math.random() * (b - a);
function speck(g, w, h, n, col, r0, r1) {
  g.fillStyle = col;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = rnd(0.05, 0.18);
    g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(r0, r1), 0, 6.283); g.fill();
  }
  g.globalAlpha = 1;
}
// thân tủ lạnh cũ: enamel xám xanh, đường chia cửa, tay nắm, rỉ sét chân tủ
function paintFridge(g, w, h) {
  g.fillStyle = '#c9cec6'; g.fillRect(0, 0, w, h);
  speck(g, w, h, 60, '#aab2a8', 2, 9);
  g.fillStyle = 'rgba(70,78,72,.75)'; g.fillRect(0, h * 0.34, w, 4);            // khe cửa đá/freezer
  g.strokeStyle = 'rgba(90,98,92,.5)'; g.lineWidth = 3;
  g.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.26);                          // khung cửa trên
  g.strokeRect(w * 0.06, h * 0.40, w * 0.88, h * 0.54);                          // khung cửa dưới
  g.fillStyle = '#8d948c'; g.fillRect(w * 0.80, h * 0.44, w * 0.05, h * 0.20);   // tay nắm
  g.fillStyle = 'rgba(60,66,60,.5)'; g.fillRect(w * 0.12, h * 0.44, w * 0.3, h * 0.03); // nhãn mờ
  speck(g, w, h, 26, '#8a5a33', 2, 7);                                           // rỉ sét
  g.fillStyle = 'rgba(120,80,40,.28)';
  for (let i = 0; i < 8; i++) g.fillRect(rnd(0, w), h * 0.86, rnd(2, 5), rnd(6, h * 0.14)); // vệt chảy
  g.fillStyle = 'rgba(50,54,50,.35)'; g.fillRect(0, h * 0.94, w, h * 0.06);      // chân bám bụi
}
// tường hồ dán cũ: vệt ẩm, vảy hồ, đường nứt — không khối màu trơn (DEP.md)
function paintWall(g, w, h) {
  g.fillStyle = '#c8b48a'; g.fillRect(0, 0, w, h);
  speck(g, w, h, 70, '#b09a70', 3, 12);
  g.fillStyle = 'rgba(110,90,60,.20)';
  for (let i = 0; i < 6; i++) {
    const x = rnd(0, w), y = rnd(0, h * 0.7);
    g.beginPath(); g.ellipse(x, y, rnd(14, 40), rnd(10, 30), rnd(0, 3), 0, 6.283); g.fill();
  }
  g.strokeStyle = 'rgba(90,70,45,.5)'; g.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    g.beginPath(); g.moveTo(rnd(0, w), rnd(0, h));
    g.lineTo(rnd(0, w), rnd(0, h)); g.stroke();
  }
  g.fillStyle = 'rgba(120,100,70,.35)'; g.fillRect(0, h * 0.88, w, h * 0.12);   // cặn chân tường
}
// gỗ cũ cho dolly / thùng / tường
function paintWood(g, w, h) {
  g.fillStyle = '#a87840'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(70,45,20,.55)'; g.lineWidth = 3;
  for (let y = 0; y < h; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = 'rgba(225,190,140,.22)'; g.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const y = rnd(0, h); g.beginPath(); g.moveTo(rnd(0, w * 0.5), y); g.lineTo(rnd(w * 0.5, w), y + rnd(-4, 4)); g.stroke();
  }
  speck(g, w, h, 40, '#6b4a22', 2, 8);
}
// mái hiên sọc xanh trắng (hàng phố cũ)
function paintStripe(g, w, h) {
  g.fillStyle = '#eef0e6'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2e6b5a';
  for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 32, h);
  g.fillStyle = 'rgba(40,60,50,.25)'; g.fillRect(0, h - 8, w, 8);
  speck(g, w, h, 30, '#8a9288', 2, 8);
}
// biển hàng: nền đỏ đậm, chữ kem — chỉ tiếng Việt có dấu
function paintSign(g, w, h) {
  g.fillStyle = '#8f2f26'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e8d8a8'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = '#f4e7c0';
  g.font = '700 ' + Math.floor(h * 0.52) + 'px "Segoe UI", system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('ĐỒ CŨ', w / 2, h * 0.40);
  g.font = '600 ' + Math.floor(h * 0.17) + 'px "Segoe UI", system-ui, sans-serif';
  g.fillText('MUA BÁN ĐỒ CŨ · NHẬN SỬA', w / 2, h * 0.78);
  speck(g, w, h, 26, '#5e1d16', 2, 6);
}
// bóng_contact: vệt tròn mờ dưới đạo cụ (không dùng đèn thật — DEP.md)
function paintBlob(g, w, h) {
  const r = w / 2;
  const gr = g.createRadialGradient(r, r, r * 0.15, r, r, r);
  gr.addColorStop(0, 'rgba(20,22,18,.42)');
  gr.addColorStop(1, 'rgba(20,22,18,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}

// ---- material dùng chung (không dispose khi release) ----
const MOD = {};
function mod(T, key, make) {
  if (!MOD[key]) { const m = make(); m.userData.shared = true; MOD[key] = m; }
  return MOD[key];
}
function blobMat(T) {
  return mod(T, 'blob', () => new T.MeshBasicMaterial({
    map: tex(T, 'blob', 128, 128, paintBlob), transparent: true, depthWrite: false,
  }));
}
function blob(T, x, z, s) {
  const m = new T.Mesh(new T.PlaneGeometry(1, 1), blobMat(T));
  m.rotation.x = -Math.PI / 2;
  m.scale.set(s, s, 1);
  m.position.set(x, 0.02, z);
  m.renderOrder = 2;
  return m;
}
function box(T, matl, w, h, d, x, y, z) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), matl);
  m.position.set(x, y, z);
  m.userData.own = 1;
  return m;
}
function lam(T, color, extra) {
  return new T.MeshLambertMaterial(Object.assign({ color }, extra || {}));
}

// ------------------------------------------------------------------ tủ lạnh trên xe
// Nhóm có gốc ở mặt đất (tickFridge xoay rotation.z quanh gốc này y như khối cũ).
export function cargo(K) {
  const T = K.THREE, g = new T.Group();
  const wood = mod(T, 'wood', () => new T.MeshLambertMaterial({ map: tex(T, 'wood', 256, 256, paintWood) }));
  const rope = mod(T, 'rope', () => lam(T, 0xc9a86a));
  // dolly gỗ 4 bánh — đỡ tủ, không để tủ trôi lơ lửng như bản cũ
  g.add(box(T, wood, 0.98, 0.10, 0.78, 0, 0.16, 0));
  const wheel = mod(T, 'wheel', () => lam(T, 0x2e2c28));
  for (const sx of [-0.40, 0.40]) for (const sz of [-0.30, 0.30]) {
    const w = new T.Mesh(new T.CylinderGeometry(0.085, 0.085, 0.06, 10), wheel);
    w.rotation.z = Math.PI / 2;
    w.position.set(sx, 0.085, sz);
    w.userData.own = 1;
    g.add(w);
  }
  // stand-in tủ: khối enamel có texture cửa + tay nắm + rỉ sét
  const stand = new T.Group();
  const body = new T.Mesh(new T.BoxGeometry(0.74, 1.06, 0.62),
    mod(T, 'fridge', () => new T.MeshLambertMaterial({ map: tex(T, 'fridge', 256, 256, paintFridge) })));
  body.position.y = 0.75;
  body.userData.own = 1;
  stand.add(body);
  stand.add(box(T, lam(T, 0x9aa0aa), 0.76, 0.05, 0.64, 0, 1.30, 0));   // nắp trên
  g.add(stand);
  g.userData.stand = stand;
  // hai dây chằng ngang + nút dây — thấy rõ "chằng dây" ngay từ ảnh đầu
  for (const y of [0.52, 1.02]) {
    g.add(box(T, rope, 0.78, 0.055, 0.66, 0, y, 0));
    g.add(box(T, rope, 0.05, 0.05, 0.70, 0.30, y, 0));
    g.add(box(T, rope, 0.05, 0.05, 0.70, -0.30, y, 0));
  }
  g.add(box(T, rope, 0.10, 0.10, 0.10, 0.34, 0.78, 0.30));             // nút dây
  // model kho thay stand-in khi nạp xong (tu_lanh 0.7x1.5x1.3, kèm thùng gỗ)
  kho(K.ctx, 'tu_lanh', (root) => {
    const b = meshBox(T, root), k = 1.16 / Math.max(0.01, b.max.y - b.min.y);
    root.scale.setScalar(k);
    root.position.set(-((b.min.x + b.max.x) / 2) * k, 0.21 - b.min.y * k, -((b.min.z + b.max.z) / 2) * k);
    root.rotation.y = 0.06;
    g.userData.stand.visible = false;
    g.add(root);
  });
  return g;
}

// ------------------------------------------------------------------ cửa hàng đồ cũ
// front = +Z của nhóm; gọi placeShop(K,x,z,yawLookingAt) để tự quay ra hướng nguồn sáng.
export function shop(K, x, z, faceX, faceZ) {
  const T = K.THREE, g = new T.Group();
  g.position.set(x, (K.ctx.city && K.ctx.city.groundY ? K.ctx.city.groundY(x, z) || 0 : 0), z);
  g.rotation.y = Math.atan2(faceX - x, faceZ - z);
  const wood = mod(T, 'wood', () => new T.MeshLambertMaterial({ map: tex(T, 'wood', 256, 256, paintWood) }));
  // thân mặt hàng: tường hồ dán vảy + cửa gỗ + hai cửa sổ ấm sáng.
  // (Không dùng kho/nha_ong1: GLB sâu 13.4 m, hướng mặt tiền không xác định,
  //  đặt vào sẽ nuốt mất biển hiệu/mái hiên — ghi vào BAO_CAO mục THIẾU.)
  const house = new T.Group();
  g.add(house);
  house.add(box(T, mod(T, 'wall', () => new T.MeshLambertMaterial({ map: tex(T, 'wall', 256, 256, paintWall) })), 6.0, 3.6, 0.30, 0, 1.8, -2.6));
  house.add(box(T, lam(T, 0x6a4a2a), 6.4, 0.22, 1.0, 0, 3.7, -2.4));              // mái
  house.add(box(T, lam(T, 0x3a2c1c), 1.1, 2.1, 0.10, -1.6, 1.05, -2.42));         // cửa
  for (const wx of [0.6, 1.9]) {
    house.add(box(T, mod(T, 'win', () => new T.MeshLambertMaterial({ color: 0x2a2620, emissive: 0xffd9a0, emissiveIntensity: 0.55 })), 0.9, 1.1, 0.08, wx, 1.9, -2.42));
  }
  // biển hàng + mái hiên sọc
  const sign = new T.Mesh(new T.BoxGeometry(3.4, 0.95, 0.10),
    mod(T, 'sign', () => new T.MeshLambertMaterial({ map: tex(T, 'sign', 512, 144, paintSign), emissive: 0x55221a, emissiveIntensity: 0.5 })));
  sign.position.set(0.2, 3.0, -2.30);
  sign.userData.own = 1;
  g.add(sign);
  const awn = new T.Mesh(new T.BoxGeometry(5.6, 0.06, 1.30),
    mod(T, 'stripe', () => new T.MeshLambertMaterial({ map: tex(T, 'stripe', 256, 64, paintStripe) })));
  awn.position.set(0, 2.52, -1.85);
  awn.rotation.x = 0.20;
  awn.userData.own = 1;
  g.add(awn);
  // thang dựa tường: model kho thang, fallback hai thanh + bậc
  const ladder = new T.Group();
  ladder.position.set(2.30, 0, -2.10);
  ladder.rotation.x = -0.20;
  const lad = new T.Group(), lfb = new T.Group();
  ladder.add(lad);
  lad.add(lfb);
  kho(K.ctx, 'thang', (root) => {
    const b = meshBox(T, root), k = 2.5 / Math.max(0.01, b.max.y - b.min.y);
    root.scale.setScalar(k);
    root.position.set(-((b.min.x + b.max.x) / 2) * k, -b.min.y * k, 0);
    lfb.visible = false;
    lad.add(root);
  });
  const rail = lam(T, 0x8a6a3a);
  lfb.add(box(T, rail, 0.07, 2.5, 0.07, -0.22, 1.25, 0));
  lfb.add(box(T, rail, 0.07, 2.5, 0.07, 0.22, 1.25, 0));
  for (let i = 0; i < 5; i++) lfb.add(box(T, rail, 0.44, 0.05, 0.05, 0, 0.35 + i * 0.48, 0));
  g.add(ladder);
  // thùng gỗ xếp cạnh hiên + ti vi/radio cũ trên nắp + bóng đổ
  const crates = new T.Group(), cfb = new T.Group();
  crates.add(cfb);
  g.add(crates);
  const spots = [[-1.9, -1.5, 0.2], [-1.2, -1.7, -0.4], [-1.55, -1.05, 0.9]];
  const mats = spots.map((s) => {
    const m = new T.Matrix4();
    m.makeRotationY(s[2]);
    m.setPosition(s[0], 0, s[1]);
    return m;
  });
  try {
    const m = muon(K.ctx);
    if (m) m.inst('kho/thung_go', 3, {}).then((set) => {
      if (!set) return;                       // lỗi: giữ thùng gỗ vẽ tay
      set.group.userData.skipFree = true;     // geometry instanced của muon dùng chung
      if (set.set) mats.forEach((mm, i) => set.set(i, mm));
      cfb.visible = false;
      crates.add(set.group);
    });
  } catch (e) { /* giữ thùng gỗ vẽ tay */ }
  spots.forEach((s) => {
    const c = box(T, wood, 0.62, 0.55, 0.46, s[0], 0.28, s[1]);
    c.rotation.y = s[2];
    cfb.add(c);
  });
  g.add(blob(T, -1.55, -1.35, 2.4));
  g.add(blob(T, 2.30, -1.9, 1.4));
  // đèn dây trước hiên: model kho den_day, fallback chuỗi bóng ấm tự phát sáng
  const lights = new T.Group();
  g.add(lights);
  const lbulb = new T.Group();
  lights.add(lbulb);
  kho(K.ctx, 'den_day', (root) => {
    const b = meshBox(T, root), k = 5.4 / Math.max(0.01, b.max.x - b.min.x);
    root.scale.setScalar(k);
    root.position.set(-((b.min.x + b.max.x) / 2) * k, 2.62 - b.min.y * k, -1.75);
    lbulb.visible = false;
    lights.add(root);
  });
  const bulb = mod(T, 'bulb', () => new T.MeshBasicMaterial({ color: 0xffd27a }));
  for (let i = 0; i < 9; i++) {
    const t = i / 8, bx = -2.6 + t * 5.2, by = 2.62 - Math.sin(t * Math.PI) * 0.34;
    const b = new T.Mesh(new T.SphereGeometry(0.045, 6, 5), bulb);
    b.position.set(bx, by, -1.75);
    b.userData.own = 1;
    lbulb.add(b);
  }
  return g;
}

// ------------------------------------------------------------------ đống đồ cũ nơi trả
export function pile(K, x, z) {
  const T = K.THREE, g = new T.Group();
  g.position.set(x, (K.ctx.city && K.ctx.city.groundY ? K.ctx.city.groundY(x, z) || 0 : 0), z);
  const wood = mod(T, 'wood', () => new T.MeshLambertMaterial({ map: tex(T, 'wood', 256, 256, paintWood) }));
  g.add(box(T, wood, 0.62, 0.55, 0.46, 0, 0.28, 0));
  const c2 = box(T, wood, 0.58, 0.50, 0.44, 0.10, 0.80, 0.05);
  c2.rotation.y = 0.5;
  g.add(c2);
  const tv = box(T, lam(T, 0x6b5a44), 0.52, 0.42, 0.40, -0.55, 0.21, 0.25);
  tv.rotation.y = -0.4;
  g.add(tv);
  g.add(box(T, lam(T, 0x1d1a16), 0.40, 0.30, 0.06, -0.42, 0.24, 0.42));   // màn ti vi
  g.add(blob(T, 0, 0.1, 1.8));
  return g;
}

// hướng trên cạn quanh p0 (8 tia) — chợ Đồng Xuân nằm sát mặt nước
export function landDir(K, p) {
  const w = K.ctx.city && K.ctx.city.waterAt;
  if (!w) return { x: 1, z: 0 };
  for (let a = 0; a < 6.3; a += 0.39) {
    const x = p.x + Math.cos(a) * 6, z = p.z + Math.sin(a) * 6;
    if (!w(x, z) && (!K.ctx.city.groundY || Math.abs(K.ctx.city.groundY(x, z) || 0) < 0.6)) return { x: Math.cos(a), z: Math.sin(a) };
  }
  return { x: 1, z: 0 };
}

// dispose phần own() của nhiệm vụ (khuôn instanced của muon giữ nguyên — dùng chung)
export function release(K, st) {
  const roots = st.mine || [];
  for (const r of roots) {
    (function deep(o) {
      if (o.userData && o.userData.skipFree) return;
      if (o.isMesh && o.userData.own) {
        if (o.geometry) o.geometry.dispose();
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) if (m && !m.userData.shared) m.dispose();
      }
      (o.children || []).forEach(deep);
    })(r);
  }
  st.mine = [];
}

export const HINH16 = { cargo, shop, pile, landDir, release };