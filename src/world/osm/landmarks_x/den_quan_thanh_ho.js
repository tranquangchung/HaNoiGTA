// den_quan_thanh_ho.js — GH20 (WAVE GH, 12/12/2026): Đền Quán Thánh phần 2/3 —
// thêm hồ nước: nhập khoi Hồ Tây ôm góc TẤY-BẮC của đền (theo OSM: nuoc nam
// o tang x -1730..-1646, z -1668..-1581; mat tien den huong NAM = NGUOC ho,
// nen cho nuoc cham BE TAY-BAC — PHIEU_GH20 F2). Mieng ngoi cat qua ring
// lake0 (M1 trong ho 2.45 m, canh mieng cat 1 segment) => mat nuoc lien mach
// voi ho; day ven ho MP10 (ke/coping/duong/vo dao, scenery.js westShore) cat
// qua ngoi = doc dai de / long da ngan (chap nhan theo phieu S1, khong sua
// scenery.js — ha tang chung). Be thang da + lan can trang + bac thang xuong
// be theo postcard thamkhao/den-quan-thanh/3.jpg (P6). Mot BufferGeometry
// vertex-colour + 1 mesh kitMat => +1 draw. Khong dung landmarks2.js => 0
// chong hunk voi GH19 (tam quan) / GH21 ( mau sac).
// Local frame: tam footprint (-1688, -1624.4), ground y=0, metres.
// colH=0.3: nuoc di duoc nhu lake hien tai (index.js khong gan collider cho
// water) — tien lệ ly_thai_to_garden colH 0.6.
export const META = {
  id: 'den_quan_thanh_ho',
  name: 'Hồ Đền Quán Thánh',
  x: -1688, z: -1624.4,
  width: 84, depth: 88, height: 1.5, colH: 0.3,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  water: [0.290, 0.416, 0.290],  // 0x4a6a4a = WATER_COL.lake (index.js)
  keFace: [0.416, 0.396, 0.361], // tuong ke da 0x6a655c
  keTop: [0.478, 0.459, 0.416],  // dien ke 0x7a756a
  stone: [0.604, 0.580, 0.541],  // be thang 0x9a948a
  cope: [0.490, 0.471, 0.431],   // vien coping 0x7d786e
  white: [0.910, 0.894, 0.855],  // lan can trang 0xe8e4da ~ tuong trang den
  para: [0.541, 0.518, 0.478],   // taluy bac thang 0x8a847a
  wood: [0.290, 0.227, 0.165],   // cot thuyen 0x4a3a2a
};
function acc() { return { p: [], n: [], c: [], u: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); A.u.push(uv[i][0], uv[i][1]); }
}
function boxT(A, cx, y0, cz, w, h, d, c) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  q(A, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], 0, 1, 0, c);
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, c);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, c);
  q(A, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

// ---------------- water polygon (resampled 21 cross-sections, mouth->east) --
// U = ban TAY-BAC (tu mieng ngoi M1 den goc, sau do mat hoang BAC den khi
// be thang). D = ban DONG-NAM (tu mieng M2 theo bo doc den, ket thuc chai
// dong). Da kiem: khong tu cat (0 quad crosses), am 1206 m2, khong vo ring
// den (+1.5 m), building 'blk' (>=10 m), Mixue/Adam/Lotteria (4.1/8.6/38.7 m).
const SECS = [[-41.5,-37.65],[-37.12,-33.06],[-32.73,-28.47],[-28.87,-23.46],[-25.35,-18.17],[-21.93,-12.82],[-18.74,-7.34],[-15.54,-1.86],[-12.34,3.63],[-9.14,9.11],[-5.74,14.47],[-2.33,19.83],[0.95,25.27],[4.19,30.73],[7.03,36.4],[11.73,40.22],[18.05,40.45],[24.4,40.45],[30.75,40.45],[37.1,40.45],[41.5,37.35]];
const SECD = [[-33.5,-43.65],[-30.39,-39.09],[-27.28,-34.53],[-24.28,-29.9],[-21.36,-25.22],[-18.51,-20.49],[-15.67,-15.76],[-12.66,-11.14],[-9.6,-6.54],[-6.27,-2.14],[-2.88,2.22],[0.69,6.42],[4.32,10.57],[8.17,14.52],[12.08,18.42],[16.32,21.95],[21.08,24.63],[26.29,26.42],[31.6,27.88],[36.69,29.9],[41.0,33.35]];
const WY = 0.025; // cao hon nuoc lake 0.02 => khong Z-fight; duoi duong 0.045/vo dao 0.06

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();

    // 1. mat nuoc: 20 quad giua cac cross-section U[i] <-> D[i]
    for (let i = 0; i < SECS.length - 1; i++) {
      const u = SECS[i], u2 = SECS[i + 1], d = SECD[i], d2 = SECD[i + 1];
      q(A, [u[0], WY, u[1]], [u2[0], WY, u2[1]], [d2[0], WY, d2[1]], [d[0], WY, d[1]], 0, 1, 0, C.water);
    }

    // 2. ke đá 2 bo (top y 0.5): bo qua ~30 m dau ngoi (vung cat day ven ho
    // MP10) => chi tra giai tu idx 5..15. U: nuoc ben PHAI huong di (wn=(uz,-ux));
    // D: nuoc ben TRAI (wn=(-uz,ux)).
    for (const [ch, sgn] of [[SECS, 1], [SECD, -1]]) {
      for (let i = 5; i <= 14; i++) {
        const p = ch[i], p2 = ch[i + 1];
        const dx = p2[0] - p[0], dz = p2[1] - p[1], L = Math.hypot(dx, dz) || 1;
        const ux = dx / L, uz = dz / L;
        const wx = sgn * uz, wz = -sgn * ux; // phap tuyen nuoc (ben trai huong M->dong)
        q(A, [p[0] + 0.35 * wx, 0.5, p[1] + 0.35 * wz], [p2[0] + 0.35 * wx, 0.5, p2[1] + 0.35 * wz],
          [p2[0] - 0.15 * wx, 0.5, p2[1] - 0.15 * wz], [p[0] - 0.15 * wx, 0.5, p[1] - 0.15 * wz], 0, 1, 0, C.keTop);
        q(A, [p[0] + 0.35 * wx, 0.5, p[1] + 0.35 * wz], [p2[0] + 0.35 * wx, 0.5, p2[1] + 0.35 * wz],
          [p2[0] + 0.35 * wx, -0.15, p2[1] + 0.35 * wz], [p[0] + 0.35 * wx, -0.15, p[1] + 0.35 * wz], wx, 0, wz, C.keFace);
      }
    }

    // 3. be thang da sat canh BAC ring den (P6 "den tren be da cao hon mat
    // nuoc"): dai 19 m (lx 17..36), rong 3 m, mat y 0.55; cach ring 0.5 m,
    // cach mép nuoc 0.2 m (phieu S3 noi 1.5 m -> deviation ghi done.txt).
    boxT(A, 26.5, -0.1, 42.15, 19, 0.65, 3.0, C.stone);
    boxT(A, 26.5, 0.55, 40.95, 19, 0.09, 0.6, C.cope);   // coping mat nuoc
    boxT(A, 17.3, 0.55, 42.45, 0.6, 0.09, 2.4, C.cope);  // coping tay chien

    // 4. lan can trang khoet da (P4/P6): cot 0.16x0.16 cao 0.75 /1.5 m +
    // tay vao 0.2x0.09 top 1.48; bo trong o khe bac thang lx 31..34.
    for (const px of [18, 19.5, 21, 22.5, 24, 25.5, 27, 28.5, 30, 34.5, 35.5])
      boxT(A, px, 0.64, 40.95, 0.16, 0.75, 0.16, C.white);
    for (const pz of [40.95, 42.35, 43.55])
      boxT(A, 17.3, 0.64, pz, 0.16, 0.75, 0.16, C.white);
    boxT(A, 24, 1.39, 40.95, 12.2, 0.09, 0.2, C.white);   // ray chinh (bo khe thang)
    boxT(A, 35, 1.39, 40.95, 1.2, 0.09, 0.2, C.white);    // ray duoi khe thang
    boxT(A, 17.3, 1.39, 42.25, 0.2, 0.09, 2.8, C.white);  // ray chien tay

    // 5. bac thang rong 3 m xuong nuoc ben PHAI (P6, tu nuoc nhin vao), 6 buc
    // 0.08 m (0.56 -> 0.16), buoc 0.30 m; be thang 3.6x1.8 m mat nuoc +
    // 2 cot thuyen neo thuyen (P6 "thuyen neo duoi chan den").
    for (let k = 0; k < 6; k++) boxT(A, 32.5, -0.05, 40.5 - 0.3 * k, 3, 0.61 - 0.08 * k, 0.3, C.stone);
    boxT(A, 32.5, -0.05, 37.95, 3.6, 0.21, 1.8, C.stone);      // be thang
    boxT(A, 30.7, -0.05, 37.95, 0.3, 0.55, 1.8, C.para);       // taluy trai
    boxT(A, 34.3, -0.05, 37.95, 0.3, 0.55, 1.8, C.para);       // taluy phai
    boxT(A, 31.3, 0.16, 37.55, 0.18, 0.5, 0.18, C.wood);       // cot thuyen T
    boxT(A, 33.7, 0.16, 37.55, 0.18, 0.5, 0.18, C.wood);       // cot thuyen P

    const geo = finish(THREE, A);
    const tris = geo.attributes.position.count / 3;
    let group = null;
    if (THREE.Mesh && THREE.Group) {
      group = new THREE.Group();
      group.name = META.id;
      group.add(new THREE.Mesh(geo, (o && o.mats && o.mats.body) || kitMat(THREE)));
    }
    return { group, tris };
  } catch (e) { return null; }
}

function finish(THREE, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  g.computeBoundingSphere();
  return g;
}