// gx14_nht_life.js — GX14 (WAVE 76): Phố Nguyễn Huy Tự — chi tiết đời sống
// dân sinh buổi chiều, bám facade nhà ống OSM THẬT (không dựng nhà mới).
// Photo basis (phiếu GX14, ảnh đã XEM: RA/01, RA/03, RA/04, RA/15, GD/009 +
// MO_TA RA/GD): giàn phơi = GAP (chỉ GD/009 góc trên có áo quần phơi ban công)
// -> dạng chuẩn 2 thanh tre + áo quần xanh/cam/trắng/đỏ + lan can vàng #C8A84B
// (RA/01); xe đạp hàng rong 2 nia tre + lồng insto hồng/trắng/xanh + nón lá
// (RA/15); xe đạp chở hàng thùng vàng (RA/04); biển hiệu hư cấu chữ in hoa có
// dấu = khối vạch chữ (precedent gj02:196 'vạch chữ'), tên thật trong userData:
// 'QUÁN PHỞ GÀ' đỏ/trắng, 'TATTOO MÈO ĐEN' đen/chữ trắng + mái tôn xanh + đèn
// lồng đỏ (GD/009), 'TẠP HÓA HƯƠNG THU' trắng/chữ burgundy #8B1A1A (RA/01);
// ghế nhựa xanh/đẩu vàng (GD/009). KHÔNG đụng biển tên phố xanh (street_signs
// place sẵn), KHÔNG thêm cây (ruling GC04; tán bàng RA/03 để hệ decor).
// Toạ độ = facade OSM tile t_1_3.json (đường 9083 names[1690] tag 3, polyline
// (1069.5,1628.5)→(869,1668)→(809.5,1678.5)→(774.5,1682.5)); phía +z chỉ có
// 2 nhà ống cách phố 22-76 m -> prop chỉ đặt phía -z (mặt tiền F1..F5).
// Budget: 2 merged vertex-colour meshes (gx14-drying / gx14-life) = +2 draws
// <= +15; 0 colliders; fail-safe [] khi key lệch tile "1,3" (GY20 precedent).
const TILE_KEY = '1,3';
// facade anchors: [x, z, ry, levels, height] — ry: mặt tiền hướng về phố
const F = [
  [903.1, 1649.6, -0.20, 3, 9.6],  // F1 giữa-phía đông
  [839.0, 1661.3, 0.20, 3, 9.6],   // F2 giữa
  [787.6, 1658.9, -0.13, 5, 16.0], // F3 góc tây
  [784.9, 1669.7, 0.26, 4, 12.8],  // F4 góc tây (nam hơn)
  [910.2, 1648.7, -0.03, 3, 9.6],  // F5 đông
];
const SW = { // vỉa hè: facade + hướng-phố × ~6 m (phiếu GX14)
  vendor: [910.0, 1654.7, -0.03], cargo: [902.0, 1655.5, -0.20],
  plain: [840.1, 1667.2, 0.20], stoolA: [786.8, 1664.8, -0.13],
  stoolB: [786.4, 1675.5, 0.26],
};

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
// tilted tarp slab: front edge low, back edge high (rise over d)
function tarp(A, cx, cz, w, d, yFront, rise, ry, hex) {
  const c = lin(hex), s = Math.sin(ry), co = Math.cos(ry);
  const R = (x, z) => [cx + x * co + z * s, cz - x * s + z * co];
  const hw = w / 2;
  const f0 = R(-hw, d / 2), f1 = R(hw, d / 2), b0 = R(-hw, -d / 2), b1 = R(hw, -d / 2);
  const yb = yFront + rise;
  q(A, [f0[0], yFront, f0[1]], [f1[0], yFront, f1[1]], [b1[0], yb, b1[1]], [b0[0], yb, b0[1]],
    -rise * co / d, -w / d, -rise * s / d, c);
}
// 8-seg vertical cylinder (nia / đèn lồng / đẩu / nón)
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
// local->world helpers (front f = (sin ry, cos ry), tangent t = (cos ry, -sin ry))
const fx = (ry) => Math.sin(ry), fz = (ry) => Math.cos(ry);
const tx = (ry) => Math.cos(ry), tz = (ry) => -Math.sin(ry);
const at = (x, z, ry, along, out) => [x + tx(ry) * along + fx(ry) * out, z + tz(ry) * along + fz(ry) * out];

const C = {
  bamboo: 0xb8965a, gold: 0xc8a84b, white: 0xf0ede4, burg: 0x8b1a1a, red: 0xc0392b,
  blk: 0x1a1a1a, blue: 0x2255aa, orange: 0xe07020, steelB: 0x2f6ea8, moss: 0x2f4f4f,
  dark: 0x2a2c30, pink: 0xe8a0b4, instoB: 0x1e5b99, green: 0x2e8b57, leaf: 0x3a7d2c,
  yellow: 0xd4c020, duck: 0xd4b020, cream: 0xe6d5a8, tan: 0xc8a860, cloth: 0xf0ede4,
};

// giàn phơi (GAP: dạng chuẩn theo phiếu — 2 thanh tre + áo quần + lan can vàng)
function rack(A, x, z, ry, cloths) {
  const b = at(x, z, ry, 0, 0.05);
  boxR(A, b[0], 2.95, b[1], 2.5, 0.07, 0.07, ry, C.gold);              // lan can vàng RA/01
  boxR(A, b[0], 2.95, b[1], 0.06, 0.45, 0.06, ry, C.gold);             // trụ giữa
  for (const side of [-0.8, 0.8]) {                                    // 2 thanh tre chìa ra
    const p1 = at(x, z, ry, side, 0.72), p2 = at(x, z, ry, side, 0.05);
    boxR(A, (p1[0] + p2[0]) / 2, 3.30, (p1[1] + p2[1]) / 2, 0.07, 0.07, 1.35, ry, C.bamboo);
    boxR(A, (p1[0] + p2[0]) / 2, 3.85, (p1[1] + p2[1]) / 2, 0.07, 0.07, 1.35, ry, C.bamboo);
    const s = at(x, z, ry, side, 1.3);                                 // chống thanh
    boxR(A, s[0], 2.6, s[1], 0.06, 0.7, 0.06, ry, C.bamboo);
  }
  cloths.forEach((hex, i) => {                                         // áo quần treo
    const side = -0.9 + i * (1.8 / Math.max(1, cloths.length - 1));
    const y = i % 2 ? 3.85 : 3.30;
    const cpos = at(x, z, ry, side, 0.95);
    boxR(A, cpos[0], y - 0.68, cpos[1], 0.46, 0.66, 0.035, ry, hex);
    boxR(A, cpos[0], y - 0.04, cpos[1], 0.4, 0.05, 0.05, ry, C.bamboo);// thanh treo
  });
}

// biển hiệu hư cấu: nền + khối vạch chữ in hoa (có dấu = vạch nhỏ trên/chữ)
function sign(A, x, z, ry, boardHex, textHex, name) {
  const b = at(x, z, ry, 0, 0.09);
  const w = 2.2, h = 0.66, y0 = 2.78;
  boxR(A, b[0], y0, b[1], w, h, 0.09, ry, boardHex);
  const n = 7, sp = 0.27, x0 = -((n - 1) * sp) / 2;
  for (let i = 0; i < n; i++) {
    const p = at(x, z, ry, x0 + i * sp, 0.16);
    boxR(A, p[0], y0 + 0.2, p[1], 0.14, 0.26, 0.035, ry, textHex);     // vạch chữ
    if (i % 3 === 1) { const m = at(x, z, ry, x0 + i * sp + 0.03, 0.16); boxR(A, m[0], y0 + 0.5, m[1], 0.05, 0.08, 0.035, ry, textHex); } // dấu
    if (i % 4 === 2) { const m = at(x, z, ry, x0 + i * sp + 0.03, 0.16); boxR(A, m[0], y0 + 0.08, m[1], 0.05, 0.07, 0.035, ry, textHex); }
  }
  return name;
}

// xe đạp (RA/15 hàng rong / RA/04 chở hàng / dựng bình thường)
function bike(A, x, z, ry, kind) {
  const wf = at(x, z, ry, 0, 0.55), wr = at(x, z, ry, 0, -0.55);
  boxR(A, wf[0], 0.02, wf[1], 0.05, 0.66, 0.66, ry, C.dark);           // bánh trước
  boxR(A, wr[0], 0.02, wr[1], 0.05, 0.66, 0.66, ry, C.dark);           // bánh sau
  boxR(A, x, 0.5, z, 0.05, 0.07, 1.1, ry, C.dark);                     // giàn
  const hd = at(x, z, ry, 0, 0.55);
  boxR(A, hd[0], 0.86, hd[1], 0.5, 0.05, 0.05, ry, C.dark);            // ghi-đông
  boxR(A, x, 0.62, z, 0.16, 0.06, 0.3, ry, C.dark);                    // yên
  if (kind === 'vendor') {                                             // nia tre + insto (RA/15)
    for (const o of [0.62, -0.62]) {
      const p = at(x, z, ry, 0, o);
      cyl8(A, p[0], 0.7, p[1], 0.33, 0.09, C.bamboo);
      const g1 = at(x, z, ry, -0.1, o), g2 = at(x, z, ry, 0.12, o);
      boxR(A, g1[0], 0.79, g1[1], 0.2, 0.1, 0.2, ry, C.leaf);          // dưa chuột/quả xanh
      boxR(A, g2[0], 0.79, g2[1], 0.16, 0.09, 0.16, ry, C.red);
    }
    const s1 = at(x, z, ry, 0.38, -0.4), s2 = at(x, z, ry, -0.38, -0.4);
    boxR(A, s1[0], 0.42, s1[1], 0.3, 0.24, 0.3, ry, C.pink);           // lồng insto hồng
    boxR(A, s1[0], 0.66, s1[1], 0.3, 0.24, 0.3, ry, C.white);
    boxR(A, s2[0], 0.42, s2[1], 0.3, 0.24, 0.3, ry, C.instoB);         // insto xanh
    boxR(A, s2[0], 0.66, s2[1], 0.3, 0.24, 0.3, ry, C.white);
    const np = at(x, z, ry, 0.12, 0.6);
    cyl8(A, np[0], 0.92, np[1], 0.21, 0.06, C.tan);                    // nón lá
  } else if (kind === 'cargo') {                                       // thùng vàng (RA/04)
    const p = at(x, z, ry, 0, -0.62);
    boxR(A, p[0], 0.42, p[1], 0.42, 0.36, 0.46, ry, C.yellow);
    const np = at(x, z, ry, -0.15, 0.55);
    cyl8(A, np[0], 0.9, np[1], 0.2, 0.06, C.tan);
  }
}

// ghế nhựa + đẩu vàng (GD/009)
function stoolSet(A, x, z, ry, chairHex) {
  boxR(A, x, 0, z, 0.36, 0.42, 0.36, ry, chairHex);
  const bk = at(x, z, ry, 0, -0.16);
  boxR(A, bk[0], 0.42, bk[1], 0.36, 0.4, 0.05, ry, chairHex);
  const d = at(x, z, ry, 0.55, 0.1);
  cyl8(A, d[0], 0, d[1], 0.16, 0.32, C.duck);
}
// đèn lồng đỏ (GD/009)
function lantern(A, x, z, y) {
  cyl8(A, x, y - 0.24, z, 0.11, 0.22, C.red);
  boxR(A, x, y - 0.02, z, 0.1, 0.04, 0.1, 0.3, C.dark);
}

export function gx14NhtLife(THREE, data, key) {
  if (key !== TILE_KEY) return [];
  const T = THREE;
  try {
    const dA = acc(), lA = acc();
    // giàn phơi tầng 2 tại F1, F2 (phiếu: toạ độ facade OSM)
    rack(dA, F[0][0], F[0][1], F[0][2], [C.blue, C.orange, C.white, C.red]);
    rack(dA, F[1][0], F[1][1], F[1][2], [C.white, C.blue, C.orange]);
    // biển hiệu hư cấu chữ in hoa có dấu (3 cái, đúng 3 facade còn lại)
    sign(lA, F[2][0], F[2][1], F[2][2], C.red, C.white, 'QUÁN PHỞ GÀ');
    sign(lA, F[3][0], F[3][1], F[3][2], C.blk, C.white, 'TATTOO MÈO ĐEN');
    sign(lA, F[4][0], F[4][1], F[4][2], C.white, C.burg, 'TẠP HÓA HƯƠNG THU');
    // mái tôn xanh + đèn lồng đỏ tại F4 (GD/009)
    const aw = at(F[3][0], F[3][1], F[3][2], 0, 0.6);
    tarp(lA, aw[0], aw[1], 2.6, 1.3, 2.5, 0.28, F[3][2], C.steelB);
    for (const s of [-0.9, 0.9]) {
      const lp = at(F[3][0], F[3][1], F[3][2], s, 1.05);
      lantern(lA, lp[0], lp[1], 2.42);
    }
    // xe đạp: hàng rong (RA/15) + chở hàng (RA/04) + dựng (RA/03)
    bike(lA, SW.vendor[0], SW.vendor[1], SW.vendor[2], 'vendor');
    bike(lA, SW.cargo[0], SW.cargo[1], SW.cargo[2], 'cargo');
    bike(lA, SW.plain[0], SW.plain[1], SW.plain[2], 'plain');
    // ghế nhựa + đẩu vàng vỉa hè góc tây (GD/009)
    stoolSet(lA, SW.stoolA[0], SW.stoolA[1], SW.stoolA[2], C.blue);
    stoolSet(lA, SW.stoolB[0], SW.stoolB[1], SW.stoolB[2], C.green);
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
    const out = [mk(dA, 'gx14-drying'), mk(lA, 'gx14-life')];
    out[0].userData.gx14 = { racks: 2 };
    out[1].userData.gx14 = { signs: ['QUÁN PHỞ GÀ', 'TATTOO MÈO ĐEN', 'TẠP HÓA HƯƠNG THU'], bikes: 3, lanterns: 2, stoolSets: 2 };
    return out;
  } catch (e) { console.warn('gx14NhtLife: ' + (e && e.message)); return []; }
}