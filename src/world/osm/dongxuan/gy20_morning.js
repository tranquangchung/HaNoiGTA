// gy20_morning.js — GY20 (WAVE 73): Chợ Đồng Xuân — MORNING market-street life.
// Photo basis (phiếu GY20, ảnh đã XEM: GC/02, GC/03, GC/08, GC/019, GC/026 +
// GC/07, GC/020 + MO_TA GC/RA): ki-ốt gỗ mặt tiền mở + mái bạt nghiêng sọc
// xanh-nhạt/trắng hoặc xanh lá (MO_TA 026 'mái hiên lều xanh dương/xanh lá',
// GC/019 ki-ốt nhỏ góc phố); cụm sạp sáng = bàn gỗ thấp + nia tre + cân đồng
// hồ xanh + thớt gỗ + ghế nhựa đỏ/xanh + chồng thùng nhựa (GC/03, GC/08);
// xe máy giao hàng đèo 2 thùng xanh + xô trắng (GC/02); thùng rác xanh lá ở
// hai cổng đông/nam. GAP khai trong phiếu: không có ảnh ki-ốt chợ thật ->
// dạng lều/ki-ốt phố chợ chuẩn, không bịa hình khối riêng; không thêm cây.
// Anchors = qr03 in-tree OSM (lane dịch vụ bắc + Phố Hàng Khoai), ring mean
// RING_C của qr03 RING. Placement cố tất định, phía NGOÀI ring, trong tile
// "-1,-3"; fail-safe [] khi key lệch (qr03 precedent).
// Budget: 2 merged vertex-coloured meshes (gy20-kiosk / gy20-morning) =
// +2 draws <= +15; 0 colliders (qr03 additive precedent).
const TILE_KEY = '-1,-3';
const AN = {
  lane: { a: [-390, -1042], b: [-242, -1104] },   // qr03 AN.lane (service w4)
  street: { a: [-255, -1121], b: [-400, -1048] }, // qr03 AN.street (w6.6)
};
const RING_C = [-320.0, -1026.9]; // mean of qr03 RING (guards only)
const STEP = { e: [-264, -1024], s: [-284, -1072] }; // mid of qr03 stepE/stepS

// ---------- geometry writers (house style: acc + q/tri, hex -> linear) ------
function lin(hex) {
  return [Math.pow(((hex >> 16) & 255) / 255, 2.2),
    Math.pow(((hex >> 8) & 255) / 255, 2.2),
    Math.pow((hex & 255) / 255, 2.2)];
}
function acc() { return { p: [], n: [], c: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
  const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; }
  const t = [p0, p1, p2, p0, p2, p3];
  for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); }
}
function tri(A, p0, p1, p2, nx, ny, nz, c) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
  const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p2; p2 = t; }
  for (const p of [p0, p1, p2]) { A.p.push(p[0], p[1], p[2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); }
}
// yawed solid box: centre (cx,cz), yaw ry (local +Z = front), from y0 up h
function boxR(A, cx, y0, cz, w, h, d, ry, hex) {
  const c = lin(hex), s = Math.sin(ry), co = Math.cos(ry);
  const R = (x, z) => [cx + x * co + z * s, cz - x * s + z * co];
  const P = (x, z) => { const r = R(x, z); return [r[0], y0, r[1]]; };
  const hw = w / 2, hd = d / 2, y1 = y0 + h;
  const b00 = P(-hw, -hd), b10 = P(hw, -hd), b11 = P(hw, hd), b01 = P(-hw, hd);
  const t00 = [b00[0], y1, b00[2]], t10 = [b10[0], y1, b10[2]];
  const t11 = [b11[0], y1, b11[2]], t01 = [b01[0], y1, b01[2]];
  q(A, b00, b10, t10, t00, s, 0, co, c);          // front (+Z local)
  q(A, b10, b11, t11, t10, co, 0, -s, c);         // right
  q(A, b11, b01, t01, t11, -s, 0, -co, c);        // back
  q(A, b01, b00, t00, t01, -co, 0, s, c);         // left
  q(A, t00, t10, t11, t01, 0, 1, 0, c);           // top
}
// tilted tarp slab: front edge low at (fx,fz), back edge high (rise over d)
function tarp(A, cx, cz, w, d, yFront, rise, ry, hex) {
  const c = lin(hex), s = Math.sin(ry), co = Math.cos(ry);
  const R = (x, z) => [cx + x * co + z * s, cz - x * s + z * co];
  const hw = w / 2;
  const f0 = R(-hw, d / 2), f1 = R(hw, d / 2), b0 = R(-hw, -d / 2), b1 = R(hw, -d / 2);
  const yb = yFront + rise;
  q(A, [f0[0], yFront, f0[1]], [f1[0], yFront, f1[1]], [b1[0], yb, b1[1]], [b0[0], yb, b0[1]],
    -rise * co / d, -w / d, -rise * s / d, c);
}
// 8-seg vertical cylinder (nia / thớt / xô / thùng)
function cyl8(A, cx, y0, cz, r, h, hex) {
  const c = lin(hex);
  for (let i = 0; i < 8; i++) {
    const a0 = (Math.PI * 2 * i) / 8, a1 = (Math.PI * 2 * (i + 1)) / 8;
    const x0 = cx + r * Math.cos(a0), z0 = cz + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1), z1 = cz + r * Math.sin(a1);
    const nx = Math.cos((a0 + a1) / 2), nz = Math.sin((a0 + a1) / 2);
    q(A, [x0, y0, z0], [x1, y0, z1], [x1, y0 + h, z1], [x0, y0 + h, z0], nx, 0, nz, c);
    tri(A, [cx, y0 + h, cz], [x1, y0 + h, z1], [x0, y0 + h, z0], 0, 1, 0, c);
  }
}
// place along an anchor, offset outward (away from ring centre)
function place(an, t, off) {
  const x = an.a[0] + (an.b[0] - an.a[0]) * t, z = an.a[1] + (an.b[1] - an.a[1]) * t;
  let dx = x - RING_C[0], dz = z - RING_C[1];
  const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
  return { x: x + dx * off, z: z + dz * off, ry: Math.atan2(-dx, -dz), lx: an.b[0] - an.a[0], lz: an.b[1] - an.a[1] };
}
const C = {
  wood: 0x8b6a44, woodDk: 0x6b4e2e, stripe: 0x87ceeb, white: 0xe8e6e0, green: 0x228b22,
  moss: 0x2f4f4f, crateB: 0x1e5b99, crateR: 0xc0392b, stoolB: 0x2244aa, stoolR: 0xcc2222,
  bamboo: 0xb8965a, scaleG: 0x2e8b57, board: 0x8b5a2b, bin: 0x3a6b4a, dark: 0x2a2c30,
  cloth: 0xf0ede4, red: 0xcc2211,
};

function kiosk(A, x, z, ry, roofHex) {
  boxR(A, x, 0, z, 2.2, 2.0, 2.4, ry, C.wood);                       // thân ki-ốt
  const fw = [x + Math.sin(ry) * 1.2, z + Math.cos(ry) * 1.2];        // điểm mặt tiền
  boxR(A, fw[0], 0.95, fw[1], 2.2, 0.08, 0.5, ry, C.woodDk);          // quầy mở
  tarp(A, x, z, 2.6, 2.9, 2.0, 0.55, ry, roofHex);                    // mái bạt nghiêng
  for (let i = 0; i < 3; i++) {                                       // sọc mái
    const o = -0.7 + i * 0.7;
    const sx = x + Math.cos(ry) * o, sz = z - Math.sin(ry) * o;
    boxR(A, sx, 2.02, sz, 0.35, 0.04, 2.9, ry, i % 2 ? C.white : roofHex);
  }
  boxR(A, x, 0, z, 2.3, 0.12, 2.5, ry, C.woodDk);                     // bệ
}
function stallCluster(A, x, z, ry) {
  boxR(A, x, 0, z, 1.8, 0.75, 0.8, ry, C.wood);                       // bàn sạp thấp
  cyl8(A, x, 0.75, z, 0.45, 0.12, C.bamboo);                          // nia tre
  boxR(A, x - 0.15, 0.87, z, 0.3, 0.14, 0.3, ry, C.red);              // hàng trong nia
  boxR(A, x + 0.18, 0.87, z + 0.1, 0.24, 0.12, 0.24, ry, C.green);
  cyl8(A, x + 0.7, 0.75, z, 0.16, 0.3, C.scaleG);                     // cân đồng hồ
  cyl8(A, x - 0.75, 0.75, z, 0.25, 0.06, C.board);                    // thớt gỗ
  boxR(A, x - 1.2, 0, z + 0.5, 0.35, 0.4, 0.35, ry, C.stoolR);        // ghế nhựa đỏ
  boxR(A, x + 1.2, 0, z + 0.5, 0.35, 0.4, 0.35, ry, C.stoolB);        // ghế nhựa xanh
  boxR(A, x + 0.4, 0, z - 0.9, 0.5, 0.3, 0.35, ry, C.crateB);         // chồng thùng
  boxR(A, x + 0.4, 0.3, z - 0.9, 0.5, 0.3, 0.35, ry, C.crateR);
  boxR(A, x - 0.3, 0.76, z + 0.25, 1.2, 0.03, 0.5, ry, C.cloth);      // khăn trắng
}
function deliveryScooter(A, x, z, ry) {
  boxR(A, x, 0.25, z, 0.6, 0.5, 1.3, ry, C.dark);                     // thân xe
  boxR(A, x, 0.0, z, 0.5, 0.25, 1.1, ry, C.dark);
  boxR(A, x + Math.sin(ry) * -0.5, 0.75, z + Math.cos(ry) * -0.5, 0.5, 0.3, 0.35, ry, C.crateB);
  boxR(A, x + Math.sin(ry) * -0.5, 1.05, z + Math.cos(ry) * -0.5, 0.5, 0.3, 0.35, ry, C.crateB);
  cyl8(A, x + Math.sin(ry) * 0.55, 0.0, z + Math.cos(ry) * 0.55, 0.18, 0.35, C.white); // xô trắng
}
function bin(A, x, z) {
  boxR(A, x, 0, z, 0.6, 0.9, 0.5, 0.3, C.bin);
  boxR(A, x, 0.9, z, 0.66, 0.08, 0.56, 0.3, C.moss);
}

export function gy20Morning(THREE, data, key) {
  if (key !== TILE_KEY) return [];
  const T = THREE;
  try {
    const kA = acc(), mA = acc();
    const ks = [0.18, 0.38, 0.58, 0.78];
    ks.forEach((t, i) => {
      const p = place(AN.lane, t, 3.4);
      kiosk(kA, p.x, p.z, p.ry, i % 2 ? C.green : C.stripe);
    });
    [0.22, 0.5, 0.78].forEach((t) => {
      const p = place(AN.street, t, 3.0);
      stallCluster(mA, p.x, p.z, p.ry + Math.PI / 2);
    });
    [0.3, 0.62].forEach((t) => {
      const p = place(AN.lane, t, 2.0);
      deliveryScooter(mA, p.x, p.z, p.ry);
    });
    bin(mA, STEP.e[0], STEP.e[1]);
    bin(mA, STEP.s[0], STEP.s[1]);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: T.DoubleSide });
    const mk = (A, name) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(A.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(A.n, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(A.c, 3));
      const m = new T.Mesh(g, mat);
      m.name = name; m.frustumCulled = false;
      return m;
    };
    const out = [mk(kA, 'gy20-kiosk'), mk(mA, 'gy20-morning')];
    out[0].userData.gy20 = { kiosk: ks.length };
    out[1].userData.gy20 = { clusters: 3, scooters: 2, bins: 2 };
    return out;
  } catch (e) { console.warn('gy20Morning: ' + (e && e.message)); return []; }
}