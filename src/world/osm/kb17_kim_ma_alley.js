// kb17_kim_ma_alley.js — KB17: Ngách 629/22 Phố Kim Mã (tile -10,0 only).
// Photo basis (phiếu KB17, 6 ảnh play-v10 ĐÃ XEM: p-ngach-629-22, -629-12,
// p-ngo-629, p-hem-14-ngach-22, p-ngach-1-ngo-575, p-ngach-27-ngo-575): mouths
// show a bare 4 m carriageway, ZERO kerb/sidewalk, ZERO trees, plain box
// facades repeating -> task SAI 'thiếu vỉa hè + cây xanh hai bên; cảnh đơn
// điệu'. OSM: t_-10_0 road #135 (names[1183] 'Ngách 629/22 Phố Kim Mã',
// service, width 4, pts (-4603.1,42.8)->(-4622.6,44.3)->(-4656.5,60.9));
// street.js W_WALK=8 / W_KERB=6.6 leave w=4 alleys bare; profiles matcher is
// exact-name so the kim-ma profile (street.trees 0.4) never reaches the ngách.
// Fix (street-life pattern gx14/GJ02/GY20, nothing global touched):
//   * paved shoulder 1.0 m BOTH sides (top y 0.16) + kerb face 0.16->0.06 +
//     0.18 m gutter strip at the outer edge (Hanoi ngách: gá vỉa + mương);
//   * 4 small street trees (trunk + 3-tier crown ~4.6 m) on the north shoulder
//     every ~12 m + potted plants on the south shoulder every ~7 m;
//   * variety props alternating every ~10 m: parked scooters, water jar,
//     drying rack with cloths, crate stack, low brick wall + gate;
//   * pavement tint varies per segment (3 concrete tones) = hết đơn điệu;
//   * mouth identification: post + blue 'NGÁCH 629/22' canvas sign (biển xanh
//     chữ trắng, precedent kim-ma.js notes 'biển xanh NGÕ 469') + '629/22'
//     number plate. FINDING F2: tile has NO OSM building footprint along the
//     ngách (nearest 157 m) and the stock has no real photo of 629/22, so the
//     real building form is NOT invented here - report only.
// Budget: 2 merged vertex-colour meshes (kb17-pave / kb17-life) + 2 canvas
// planes = +4 draws <= +15; 0 colliders; fail-safe [] when key != '-10,0'.
const TILE_KEY = '-10,0';
// OSM t_-10_0 #135 polyline (world m), width 4 -> half 2.0
const P = [[-4603.1, 42.8], [-4622.6, 44.3], [-4656.5, 60.9]];
const HW = 2.0, SH_IN = 2.08, SH_OUT = 3.08, GUT_OUT = 3.26;
const Y_ROAD = 0.06, Y_SH = 0.16;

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
// yawed solid box: centre (cx,cz), yaw ry, from y0 up h
function boxR(A, cx, y0, cz, w, h, d, ry, hex) {
  const c = lin(hex), s = Math.sin(ry), co = Math.cos(ry);
  const R = (x, z) => [cx + x * co + z * s, cz - x * s + z * co];
  const P2 = (x, z) => { const r = R(x, z); return [r[0], y0, r[1]]; };
  const hw = w / 2, hd = d / 2, y1 = y0 + h;
  const b00 = P2(-hw, -hd), b10 = P2(hw, -hd), b11 = P2(hw, hd), b01 = P2(-hw, hd);
  const t00 = [b00[0], y1, b00[2]], t10 = [b10[0], y1, b10[2]];
  const t11 = [b11[0], y1, b11[2]], t01 = [b01[0], y1, b01[2]];
  q(A, b00, b10, t10, t00, s, 0, co, c);
  q(A, b10, b11, t11, t10, co, 0, -s, c);
  q(A, b11, b01, t01, t11, -s, 0, -co, c);
  q(A, b01, b00, t00, t01, -co, 0, s, c);
  q(A, t00, t10, t11, t01, 0, 1, 0, c);
}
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
function h01(s) {
  let x = 7;
  for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0;
  return ((x >>> 0) % 1000) / 1000;
}
const C = {
  conc: [0xb9b4a6, 0xb2ada0, 0xc0bbae], kerb: 0x8b877b, gut: 0x3a3d40,
  leaf: 0x3a7d2c, leafDk: 0x2c5f20, trunk: 0x6b4a2f, pot: 0xa8552f,
  red: 0xc0392b, blue: 0x2255aa, blk: 0x1a1a1a, white: 0xf0ede4,
  steel: 0x8a8f96, tan: 0xc8a860, brick: 0x9a6b4f, cloth: [0xf0ede4, 0x2255aa, 0xe07020],
  signBlue: 0x1c3f73,
};
// frame helpers along the ngách polyline
function segFrame(i) {
  const a = P[i], b = P[i + 1];
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L = Math.hypot(dx, dz);
  return { a, dx: dx / L, dz: dz / L, L, nx: dz / L, nz: -dx / L, ry: Math.atan2(dx, dz) };
}
function pointAt(t) { // t = metres from mouth along polyline
  let acc2 = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const f = segFrame(i);
    if (t <= acc2 + f.L || i === P.length - 2) {
      const u = Math.min(t - acc2, f.L);
      return { x: f.a[0] + f.dx * u, z: f.a[1] + f.dz * u, f };
    }
    acc2 += f.L;
  }
  return { x: P[2][0], z: P[2][1], f: segFrame(P.length - 2) };
}
// pt = {x,z,f} tu pointAt() hoac mang [x,z] cua segment; f truyen them khi pt la mang
const atOut = (pt, sgn, off, f) => {
  const arr = Array.isArray(pt);
  const fr = arr ? f : pt.f;
  const x = arr ? pt[0] : pt.x;
  const z = arr ? pt[1] : pt.z;
  return [x + fr.nx * off * sgn, z + fr.nz * off * sgn];
};

export function kb17KimMaAlley(THREE, data, key) {
  if (key !== TILE_KEY) return [];
  const T = THREE;
  try {
    const pA = acc(), lA = acc();
    // --- paved shoulders + kerb + gutter, both sides, per-segment tint ---
    for (let i = 0; i < P.length - 1; i++) {
      const f = segFrame(i);
      const cc = lin(C.conc[Math.floor(h01('seg' + i) * 3) % 3]);
      for (const sgn of [1, -1]) {
        const a0 = atOut(f.a, sgn, SH_IN, f), a1 = atOut(f.a, sgn, SH_OUT, f);
        const b0 = atOut([f.a[0] + f.dx * f.L, f.a[1] + f.dz * f.L], sgn, SH_IN, f);
        const b1 = atOut([f.a[0] + f.dx * f.L, f.a[1] + f.dz * f.L], sgn, SH_OUT, f);
        q(pA, [a0[0], Y_SH, a0[1]], [a1[0], Y_SH, a1[1]], [b1[0], Y_SH, b1[1]], [b0[0], Y_SH, b0[1]], 0, 1, 0, cc);
        // kerb face (road side of shoulder)
        q(pA, [a0[0], Y_ROAD, a0[1]], [b0[0], Y_ROAD, b0[1]], [b0[0], Y_SH, b0[1]], [a0[0], Y_SH, a0[1]],
          -f.nx * sgn, 0, -f.nz * sgn, lin(C.kerb));
        // gutter strip at outer edge, sunk 0.06
        const g0 = atOut(f.a, sgn, SH_OUT, f), g1 = atOut(f.a, sgn, GUT_OUT, f);
        const h0 = atOut([f.a[0] + f.dx * f.L, f.a[1] + f.dz * f.L], sgn, SH_OUT, f);
        const h1 = atOut([f.a[0] + f.dx * f.L, f.a[1] + f.dz * f.L], sgn, GUT_OUT, f);
        q(pA, [g0[0], Y_SH - 0.06, g0[1]], [g1[0], Y_SH - 0.06, g1[1]], [h1[0], Y_SH - 0.06, h1[1]], [h0[0], Y_SH - 0.06, h0[1]],
          0, 1, 0, lin(C.gut));
        // outer face of shoulder down to ground
        q(pA, [g0[0], Y_SH - 0.06, g0[1]], [h0[0], Y_SH - 0.06, h0[1]], [h0[0], 0.0, h0[1]], [g0[0], 0.0, g0[1]],
          f.nx * sgn, 0, f.nz * sgn, lin(C.kerb));
      }
    }
    // --- street trees, north shoulder, every ~12 m ---
    for (const t of [6, 18, 30, 42, 54]) {
      const pt = pointAt(t), s = atOut(pt, 1, 2.62);
      boxR(lA, s[0], Y_SH, s[1], 0.34, 2.3, 0.34, pt.f.ry, C.trunk);
      boxR(lA, s[0], 2.3, s[1], 2.7, 0.95, 2.7, pt.f.ry + 0.2, C.leaf);
      boxR(lA, s[0], 3.2, s[1], 2.0, 0.8, 2.0, pt.f.ry - 0.3, C.leafDk);
      boxR(lA, s[0], 3.95, s[1], 1.2, 0.6, 1.2, pt.f.ry + 0.5, C.leaf);
    }
    // --- potted plants, south shoulder, every ~7 m ---
    for (const t of [3, 10, 17, 24, 31, 38, 45, 52]) {
      const pt = pointAt(t), s = atOut(pt, -1, 2.55);
      cyl8(lA, s[0], Y_SH, s[1], 0.21, 0.34, C.pot);
      boxR(lA, s[0], Y_SH + 0.32, s[1], 0.52, 0.46, 0.52, pt.f.ry + h01('pot' + t), C.leaf);
    }
    // --- variety props (hết đơn điệu), alternating sides ---
    { // parked scooters at t=4 (north)
      const pt = pointAt(4);
      for (let k = 0; k < 2; k++) {
        const s = atOut(pt, 1, 2.55 + k * 0.75);
        const hex = k ? C.blue : C.red;
        boxR(lA, s[0], 0.34, s[1], 0.42, 0.34, 1.5, pt.f.ry, hex);
        boxR(lA, s[0], 0.62, s[1] , 0.36, 0.22, 0.5, pt.f.ry, C.blk);
        cyl8(lA, s[0] + Math.sin(pt.f.ry) * 0.62, 0.0, s[1] + Math.cos(pt.f.ry) * 0.62, 0.24, 0.2, C.blk);
        cyl8(lA, s[0] - Math.sin(pt.f.ry) * 0.62, 0.0, s[1] - Math.cos(pt.f.ry) * 0.62, 0.24, 0.2, C.blk);
        boxR(lA, s[0], 0.68, s[1] + 0, 0.5, 0.06, 0.06, pt.f.ry, C.steel);
      }
    }
    { // water jar + crates at t=14 / t=34 (south)
      const p14 = pointAt(14), s14 = atOut(p14, -1, 2.6);
      cyl8(lA, s14[0], Y_SH, s14[1], 0.34, 0.78, 0x7a4a2a);
      cyl8(lA, s14[0], Y_SH + 0.78, s14[1], 0.36, 0.07, C.blk);
      const p34 = pointAt(34), s34 = atOut(p34, -1, 2.6);
      for (let k = 0; k < 3; k++)
        boxR(lA, s34[0] + (k % 2) * 0.12, Y_SH + k * 0.4, s34[1], 0.52, 0.38, 0.36, p34.f.ry + k * 0.3, k % 2 ? C.tan : 0x8a6238);
      cyl8(lA, s34[0] + 0.7, Y_SH, s34[1], 0.2, 0.24, C.tan);
    }
    { // drying rack with cloths at t=24 (north)
      const pt = pointAt(24), s = atOut(pt, 1, 2.6);
      for (const side of [-0.7, 0.7]) {
        const b = [s[0] + pt.f.dx * side, s[1] + pt.f.dz * side];
        boxR(lA, b[0], Y_SH, b[1], 0.07, 2.1, 0.07, pt.f.ry, C.tan);
      }
      boxR(lA, s[0], 2.1, s[1], 1.5, 0.06, 0.06, pt.f.ry, C.tan);
      C.cloth.forEach((hex, i) => {
        const side = -0.5 + i * 0.5;
        boxR(lA, s[0] + pt.f.dx * side, 1.45, s[1] + pt.f.dz * side, 0.44, 0.62, 0.035, pt.f.ry, hex);
      });
    }
    { // low brick wall + gate frame at t=46 (north)
      const pt = pointAt(46), s = atOut(pt, 1, 2.7);
      boxR(lA, s[0], 0, s[1], 3.2, 0.95, 0.24, pt.f.ry, C.brick);
      for (const side of [-1.5, 1.5]) {
        const b = [s[0] + pt.f.dx * side, s[1] + pt.f.dz * side];
        boxR(lA, b[0], 0, b[1], 0.18, 1.7, 0.18, pt.f.ry, C.brick);
      }
      boxR(lA, s[0], 1.7, s[1], 3.2, 0.14, 0.2, pt.f.ry, C.blk);
    }
    // --- mouth sign post (geometry part) ---
    const mouth = pointAt(1.6), ms = atOut(mouth, -1, 2.62);
    boxR(lA, ms[0], 0, ms[1], 0.12, 2.7, 0.12, mouth.f.ry, C.steel);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02, side: T.DoubleSide });
    const mk = (A, name) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(A.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(A.n, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(A.c, 3));
      const m = new T.Mesh(g, mat);
      m.name = name; m.frustumCulled = false;
      return m;
    };
    const out = [mk(pA, 'kb17-pave'), mk(lA, 'kb17-life')];
    // --- canvas signs (+2 draws), guarded for headless node ---
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 128;
      const g2 = cv.getContext('2d');
      g2.fillStyle = '#1c3f73'; g2.fillRect(0, 0, 512, 128);
      g2.fillStyle = '#f0ede4'; g2.font = 'bold 64px sans-serif';
      g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.fillText('NGÁCH 629/22', 256, 68);
      const tx1 = new T.CanvasTexture(cv);
      const m1 = new T.Mesh(new T.PlaneGeometry(2.6, 0.65),
        new T.MeshBasicMaterial({ map: tx1, side: T.DoubleSide }));
      m1.position.set(ms[0] + Math.sin(mouth.f.ry) * 0.09, 2.35, ms[1] + Math.cos(mouth.f.ry) * 0.09);
      m1.rotation.y = mouth.f.ry + Math.PI;
      m1.name = 'kb17-ngach-sign'; m1.frustumCulled = false;
      // F9 fix (uu tien 4, CLAUDE 06:13Z): canvas texture + material la moi per tile load;
      // unloadTile dispose geometry -> hook dispose theo pattern houses.js:274 de khong leak GPU mem
      m1.geometry.addEventListener('dispose', () => { tx1.dispose(); m1.material.dispose(); });
      out.push(m1);
      const cv2 = document.createElement('canvas');
      cv2.width = 256; cv2.height = 128;
      const g3 = cv2.getContext('2d');
      g3.fillStyle = '#f0ede4'; g3.fillRect(0, 0, 256, 128);
      g3.fillStyle = '#1c3f73'; g3.font = 'bold 72px sans-serif';
      g3.textAlign = 'center'; g3.textBaseline = 'middle';
      g3.fillText('629/22', 128, 68);
      const tx2 = new T.CanvasTexture(cv2);
      const m2 = new T.Mesh(new T.PlaneGeometry(0.72, 0.36),
        new T.MeshBasicMaterial({ map: tx2, side: T.DoubleSide }));
      m2.position.set(ms[0] + Math.sin(mouth.f.ry) * 0.09, 1.62, ms[1] + Math.cos(mouth.f.ry) * 0.09);
      m2.rotation.y = mouth.f.ry + Math.PI;
      m2.name = 'kb17-number-plate'; m2.frustumCulled = false;
      m2.geometry.addEventListener('dispose', () => { tx2.dispose(); m2.material.dispose(); });
      out.push(m2);
    }
    return out;
  } catch (e) {
    return [];
  }
}