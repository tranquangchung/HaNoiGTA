// gx13_morning.js — GX13 (WAVE 76): "góc bờ bắc hồ Gươm (phía Đền Ngọc Sơn)
// buổi sáng". Audit 12/12: kè đá + vỉa hè gạch + ghế đá + hàng rào sắt
// (lakeside.js), liễu rủ + lộc vừng (hf07_shores.js), cầu Thê Húc + Tháp Rùa
// + Đền Ngọc Sơn đúng toạ độ OSM (landmarks.js, theHuc[0] = 52.3,-215.5) đều
// ĐÃ có. GAP duy nhất của đề bài: NHÓM NGƯỜI TẬP THỂ DỤC BUỔI SÁNG trên dải
// bờ bắc gần cầu Thê Húc — lakeside.js chỉ có cặp người ngồi ghế + 4
// người chạy phân bố đều cả hồ, không có nhóm thái cực quyền / giãn cơ buổi
// sáng. Đề bài cho phép "hình khối đơn giản" -> figure khối hộp giống
// lakeside.js figGeo, gộp MỘT mesh vertex-colour = +1 draw call. No colliders
// (chính sách như ghế đá / biển báo lakeside.js). Dedicated rng
// mulberry32(7613): stream buildScenery giữ nguyên từng byte như base.
import { mulberry32 } from '../../core/00_const.js';

let T = null; // THREE, assigned in buildGX13Morning

// ---------- palette: trang phục thể thao trung tính (không có ảnh close-up
// người tập TD -> theo tiền lệ SHIRTS lakeside.js + áo trắng/ghi/xanh, phiếu
// đối chiếu ghi rõ gap ảnh trong done.txt) ----------
const SKIN = 0xd9b08c;

// ---------- vertex-coloured bucket -> one geometry (lakeside/hf07 pattern) ----------
const _rgb = {};
function rgb(hex) {
  return _rgb[hex] || (_rgb[hex] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2)));
}
class Bkt {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.idx = []; this.v = 0; }
  add(geo, hex) {
    const p = geo.attributes.position, n = geo.attributes.normal, ix = geo.index, c = rgb(hex);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c[0], c[1], c[2]);
    }
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(ix.getX(i) + this.v);
    else for (let i = 0; i < p.count; i++) this.idx.push(i + this.v);
    this.v += p.count;
    return this;
  }
}
function bMeshGeo(b) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(b.nrm, 3));
  if (b.col.length) g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  g.computeBoundingSphere();
  return g;
}

// ---------- ring walker + point-in-polygon (bản sao gọn hf07_shores.js) ----------
function inPoly(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function ringWalker(ring) {
  const segs = [];
  let P = 0, cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 0.01) continue;
    let nx = -dz / L, nz = dx / L;
    const mx = a[0] + dx * 0.5, mz = a[1] + dz * 0.5, D = 2.5;
    const wp = inPoly(ring, mx + nx * D, mz + nz * D);
    const wm = inPoly(ring, mx - nx * D, mz - nz * D);
    if (wp !== wm) { if (wp) { nx = -nx; nz = -nz; } }
    else if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; }
    segs.push({ ax: a[0], az: a[1], ux: dx / L, uz: dz / L, L, s0: P, nx, nz });
    P += L;
  }
  return {
    P, segs, ring,
    at(s) {
      s = ((s % P) + P) % P;
      let sg = segs[0];
      for (const t of segs) if (s >= t.s0 && s < t.s0 + t.L) { sg = t; break; }
      const d = s - sg.s0;
      return { x: sg.ax + sg.ux * d, z: sg.az + sg.uz * d, nx: sg.nx, nz: sg.nz };
    },
  };
}
// rotate so local +z faces (dx, dz) — lakeside.js:105
const angZ = (dx, dz) => Math.atan2(dx, dz);

// ---------- figure builder: một pose vào Bkt, transform theo vị trí + yaw ----------
// toạ độ cục bộ: +z = hướng mặt người đứng quay về (hướng ra hồ), y = đáy hộp.
function fig(b, pose, x, z, yaw, shirt, pants) {
  const m4 = new T.Matrix4().makeRotationY(yaw).setPosition(x, 0, z);
  const push = (g, hex) => { g.applyMatrix4(m4); b.add(g, hex); g.dispose(); };
  const bx = (w, h, d, px, py, pz, hex) => {
    const g = new T.BoxGeometry(w, h, d);
    g.translate(px, py + h / 2, pz);
    push(g, hex);
  };
  const ball = (r, px, py, pz, hex) => {
    const g = new T.SphereGeometry(r, 6, 5);
    g.translate(px, py, pz);
    push(g, hex);
  };
  // thân + đầu chung (tỷ lệ figure lakeside.js figGeo: đỉnh đầu ~1.35 m)
  const trunk = (ty) => { bx(0.32, 0.5, 0.2, 0, ty, 0, shirt); ball(0.11, 0, ty + 0.61, 0.02, SKIN); };
  if (pose === 'tai') {
    // thái cực quyền: chân trước-chân sau, hai tay đưa song song trước ngực
    bx(0.12, 0.45, 0.13, -0.1, 0.0, 0.14, pants);
    bx(0.12, 0.45, 0.13, 0.1, 0.0, -0.12, pants);
    trunk(0.45);
    bx(0.09, 0.09, 0.36, -0.21, 0.72, 0.22, shirt);
    bx(0.09, 0.09, 0.36, 0.21, 0.72, 0.22, shirt);
  } else if (pose === 'str') {
    // giãn cơ: hai tay bắt chữ V trên đầu, chân thẳng
    bx(0.12, 0.62, 0.13, -0.08, 0.0, 0.0, pants);
    bx(0.12, 0.62, 0.13, 0.08, 0.0, 0.0, pants);
    trunk(0.62);
    for (const s of [-1, 1]) {
      const g = new T.BoxGeometry(0.09, 0.46, 0.09);
      g.rotateZ(s * 0.45);
      g.translate(s * 0.26, 1.32, 0);
      push(g, shirt);
    }
  } else if (pose === 'bend') {
    // cúi mình xuống (giãn lưng): thân nghiêng trước, tay thõng xuống
    bx(0.12, 0.6, 0.13, -0.09, 0.0, 0.0, pants);
    bx(0.12, 0.6, 0.13, 0.09, 0.0, 0.0, pants);
    const tor = new T.BoxGeometry(0.32, 0.5, 0.2);
    tor.rotateX(-0.95);
    tor.translate(0, 0.78, 0.16);
    push(tor, shirt);
    ball(0.11, 0, 0.86, 0.42, SKIN);
    bx(0.09, 0.34, 0.09, -0.2, 0.5, 0.3, shirt);
    bx(0.09, 0.34, 0.09, 0.2, 0.5, 0.3, shirt);
  } else {
    // 'arms': xoay cánh tay ngang (khởi động)
    bx(0.12, 0.62, 0.13, -0.08, 0.0, 0.0, pants);
    bx(0.12, 0.62, 0.13, 0.08, 0.0, 0.0, pants);
    trunk(0.62);
    bx(0.36, 0.09, 0.09, -0.36, 1.0, 0.0, shirt);
    bx(0.36, 0.09, 0.09, 0.36, 1.0, 0.0, shirt);
  }
}

// ---------- placement: dải bờ bắc, cách cổng cầu Thê Húc 8..34 m ----------
// Anchor = theHuc[0] (landmarks.js LM.theHuc[0] = 52.3,-215.5, đúng OSM
// nav.json "Ticket Ngoc Son Temple" 88.6,-218 ở phía đông). ds >= 8 giữ hình
// khối ra khỏi mặt cầu + wing wall; kiểm inPoly chống đặt xuống nước.
const SPOTS = [
  { ds: 10, off: 4.6, pose: 'tai', shirt: 0xe8e6e0, pants: 0x4a4e54 },
  { ds: 13, off: 4.1, pose: 'tai', shirt: 0x7fa8c9, pants: 0x33415c },
  { ds: 19, off: 5.2, pose: 'str', shirt: 0xb9bcc0, pants: 0x2a2a2e },
  { ds: 24, off: 4.4, pose: 'tai', shirt: 0xe8e6e0, pants: 0x33415c },
  { ds: 27, off: 4.9, pose: 'tai', shirt: 0x3a5a8c, pants: 0x4a4e54 },
  { ds: 31, off: 5.4, pose: 'str', shirt: 0xe8e6e0, pants: 0x4a4e54 },
  { ds: 34, off: 4.2, pose: 'bend', shirt: 0x8fa3b8, pants: 0x2a2a2e },
  { ds: 16, off: 5.8, pose: 'arms', shirt: 0xc9d4de, pants: 0x33415c },
];

// API: buildGX13Morning({ THREE, hkRing }) -> Group | null (hkRing = `lake`
// ring của scenery.js, mảng [x,z]; +1 draw call khi khác null).
export function buildGX13Morning({ THREE, hkRing }) {
  if (!hkRing || hkRing.length < 8) return null;
  T = THREE;
  const rng = mulberry32(7613); // own stream: buildScenery rng stays base-identical
  const w = ringWalker(hkRing);
  // điểm ring gần anchor theHuc nhất (buildSigns lakeside.js làm y hệt)
  let sHuc = 0, bd = Infinity;
  for (let s = 0; s < w.P; s += 1) {
    const p = w.at(s);
    const d = (p.x - 52.3) ** 2 + (p.z + 215.5) ** 2;
    if (d < bd) { bd = d; sHuc = s; }
  }
  const b = new Bkt();
  let n = 0;
  for (const f of SPOTS) {
    const ds = f.ds + (rng() - 0.5) * 2;
    let off = f.off + (rng() - 0.5) * 0.6;
    const p = w.at(sHuc + ds);
    let x = p.x + p.nx * off, z = p.z + p.nz * off;
    if (inPoly(hkRing, x, z)) {
      off -= 1.6;
      x = p.x + p.nx * off; z = p.z + p.nz * off;
      if (inPoly(hkRing, x, z)) continue; // Neck hẹp: không đặt được -> bỏ
    }
    if ((x - 52.3) ** 2 + (z + 215.5) ** 2 < 100) continue; // cách cầu >= 10 m
    fig(b, f.pose, x, z, angZ(-p.nx, -p.nz), f.shirt, f.pants);
    n++;
  }
  if (!n) return null;
  const geo = bMeshGeo(b);
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'gx13-morning';
  mesh.userData.noCast = true;
  const group = new T.Group();
  group.name = 'gx13-morning-group';
  group.add(mesh);
  return group;
}