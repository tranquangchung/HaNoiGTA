// kim_lien_pagoda.js — BACKLOG WAVE 7 K02: "Kim Lien pagoda, Nghi Tam",
// hand-built for ?map=osm. ANCHOR: nav.json POI (kind place_of_worship,
// "Chùa Kim Liên") @ world (-2029.3, -3287), tile t_-5_-7 — a real worship
// feature in the data, so the position comes from local OSM data, not an
// invented address. Site = a lane parcel on the Nghi Tàm (West Lake) side:
// lake lobe 23 m south (water bbox x[-2073,-2000] z[-3356,-3289]), pond
// 28 m north-east, nearest residential road 45 m WEST (bearing ~N-S).
// DISAMBIGUATION: not Chùa Trấn Quốc (already tay_ho_pagoda.js, S17 ruling)
// and not Đình Nghi Tàm (nav POI (-2029.7,-3080.4), ~200 m north); the two
// are separate landmarks. OSM is point-only, so the 43 x 55 m compound and
// the ~12.5 m two-tier hall are knowledge-based estimates, ward-pagoda
// scale (much smaller than Trấn Quốc's 90 x 130 m). ry=-1.57 turns the
// three-bay gate (+Z front) toward the road to the west, lake side behind.
// Local space: origin = compound centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws.
// KP02 (scout SAI#1-3): white stone balustrade + brick steps (GF041), hipped
// gate roof instead of the flat slab (GF040), mid grey-brown tile (GF039),
// round tower window (GG019), 4 shade trees + wall coping + plaza weathering
// for foreground readability. Still ONE merged geometry => +0 draw calls.
// Structure: walled compound (plaza + lawn flanks), tam quan gate with tile
// roof, courtyard bronze burner, main hall on a stone platform with a
// two-tier hipped tile roof and wood clerestory band, small stele pavilion
// on 4 red columns (pond side), two-storey square tower with gold spire
// (lake side).
export const META = {
  id: 'kim_lien_pagoda',
  name: 'Chùa Kim Liên',
  x: -2029.3, z: -3287, ry: -1.57,
  width: 44, depth: 56, height: 13,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
// KP02 (F1c/F1a): tile lifted to a mid grey-brown so the roof reads against
// sky/dim light (phiếu GF039/040: ngói xám-nâu, không đen); stoneW/brick =
// white stone balustrade + brick steps of GF041; leaf/trunk = shade trees.
const C = {
  // KP02 v2 SỬA#5: tường ngả rêu phong cổ kính (thay vàng tươi 0.72/0.64/0.45)
  plaza: [0.62, 0.60, 0.56], lawn: [0.30, 0.45, 0.25], wall: [0.56, 0.52, 0.38],
  moss: [0.36, 0.44, 0.28], water: [0.16, 0.26, 0.34],
  tile: [0.40, 0.41, 0.38], red: [0.55, 0.16, 0.12], stone: [0.66, 0.64, 0.60],
  cream: [0.78, 0.75, 0.68], gold: [0.80, 0.65, 0.25], bronze: [0.45, 0.36, 0.20],
  dark: [0.15, 0.10, 0.08], wood: [0.35, 0.22, 0.14],
  stoneW: [0.85, 0.84, 0.80], brick: [0.60, 0.33, 0.26],
  leafA: [0.24, 0.38, 0.18], leafB: [0.30, 0.44, 0.20], leafC: [0.20, 0.33, 0.16],
  trunk: [0.34, 0.24, 0.16],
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
function tri(A, p0, p1, p2, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p2; p2 = t; } }
  for (const p of [p0, p1, p2]) { A.p.push(p[0], p[1], p[2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); }
  A.u.push(0, 0, 1, 0, 0.5, 1);
}
// axis-aligned solid: centred at (cx,cz), from y0 up h; top + 4 sides
function boxT(A, cx, y0, cz, w, h, d, c) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  q(A, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], 0, 1, 0, c);
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, c);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, c);
  q(A, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
// hipped roof: eave rect w x d at y0 (+ov overhang); ridge along X of
// half-length rx=(w/2+ov)*rf at y0+rh; 2 trapezoid slopes + 2 end triangles
function hip(A, cx, y0, cz, w, d, rh, rf, ov, cT) {
  const x0 = cx - w / 2 - ov, x1 = cx + w / 2 + ov, z0 = cz - d / 2 - ov, z1 = cz + d / 2 + ov;
  const yr = y0 + rh, rx = (w / 2 + ov) * rf;
  const Lz = Math.hypot(z1 - cz, rh) || 1, nyz = (z1 - cz) / Lz, nzz = rh / Lz;
  const Lx = Math.hypot(x1 - cx - rx, rh) || 1, nx = (x1 - cx - rx) / Lx, nyx = rh / Lx;
  q(A, [x0, y0, z1], [x1, y0, z1], [cx + rx, yr, cz], [cx - rx, yr, cz], 0, nyz, nzz, cT);
  q(A, [x1, y0, z0], [x0, y0, z0], [cx - rx, yr, cz], [cx + rx, yr, cz], 0, nyz, -nzz, cT);
  tri(A, [x1, y0, z1], [x1, y0, z0], [cx + rx, yr, cz], nx, nyx, 0, cT);
  tri(A, [x0, y0, z0], [x0, y0, z1], [cx - rx, yr, cz], -nx, nyx, 0, cT);
}
// KP02 F2: cone + squashed blob copied from landmarks_x/tay_ho_pagoda.js
// (big-canopy shade trees, same merged-geometry convention, +0 draw).
function cone(A, cx, y0, cz, r, h, seg, c) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
    const x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
    const mx = (x0 + x1) / 2 - cx, mz = (z0 + z1) / 2 - cz;
    const L = Math.hypot(mx, mz, h / 2) || 1;
    tri(A, [x0, y0, z0], [x1, y0, z1], [cx, y0 + h, cz], mx / L, (h / 2) / L, mz / L, c);
  }
}
function blob(A, cx, cy, cz, r, sy, c, seg, ring) {
  seg = seg || 8; ring = ring || 5;
  const pt = (la, lo) => {
    const y = Math.sin(la) * sy, rr = Math.cos(la);
    return [cx + Math.cos(lo) * rr * r, cy + y * r, cz + Math.sin(lo) * rr * r];
  };
  for (let i = 0; i < ring; i++) {
    const la0 = -Math.PI / 2 + (i / ring) * Math.PI, la1 = -Math.PI / 2 + ((i + 1) / ring) * Math.PI;
    for (let j = 0; j < seg; j++) {
      const lo0 = (j / seg) * Math.PI * 2, lo1 = ((j + 1) / seg) * Math.PI * 2;
      const p0 = pt(la0, lo0), p1 = pt(la0, lo1), p2 = pt(la1, lo1), p3 = pt(la1, lo0);
      const mx = (p0[0] + p2[0]) / 2 - cx, my = (p0[1] + p2[1]) / 2 - cy, mz = (p0[2] + p2[2]) / 2 - cz;
      const L = Math.hypot(mx, my, mz) || 1;
      q(A, p0, p1, p2, p3, mx / L, my / L, mz / L, c);
    }
  }
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness:0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();

    // compound: concrete plaza, two lawn flanks, ochre wall, front gate gap
    boxT(A, 0, 0, 0, 43, 0.3, 55, C.plaza);
    for (const sx of [-1, 1]) boxT(A, sx * 15.5, 0.3, -16, 8, 0.12, 16, C.lawn);
    boxT(A, 0, 0, -27.5, 43, 2.5, 0.6, C.wall);
    for (const sx of [-1, 1]) boxT(A, sx * 21.5, 0, 0, 0.6, 2.5, 55, C.wall);
    for (const sx of [-1, 1]) boxT(A, sx * 13.75, 0, 27.5, 15.5, 2.5, 0.6, C.wall);
    // KP02 F3: tile coping caps break the flat wall band into reads
    boxT(A, 0, 2.5, -27.5, 43.6, 0.22, 1.0, C.tile);
    for (const sx of [-1, 1]) boxT(A, sx * 21.5, 2.5, 0, 1.0, 0.22, 55.6, C.tile);
    for (const sx of [-1, 1]) boxT(A, sx * 13.75, 2.5, 27.5, 15.9, 0.22, 1.0, C.tile);
    // KP02 v2 SỬA#5: vệt rêu phong trên mặt tường (cả trong lẫn ngoài)
    for (const [mx, my, mz, mw, mh, ax] of [
      [-14, 0.6, -27.19, 3.2, 1.1, 0], [2, 1.2, -27.19, 2.4, 0.8, 0], [12, 0.5, -27.19, 2.8, 0.9, 0],
      [-21.19, 0.8, -12, 2.6, 1.0, 1], [-21.19, 1.4, 6, 2.2, 0.8, 1], [21.19, 0.7, -4, 2.8, 1.0, 1],
      [21.19, 1.3, 14, 2.4, 0.9, 1], [-8, 0.9, 27.19, 2.6, 1.0, 0], [16, 0.6, 27.19, 2.2, 0.8, 0],
    ]) {
      if (ax) q(A, [mx, my, mz - mw / 2], [mx, my, mz + mw / 2], [mx, my + mh, mz + mw / 2], [mx, my + mh, mz - mw / 2], -Math.sign(mx), 0, 0, C.moss);
      else q(A, [mx - mw / 2, my, mz], [mx + mw / 2, my, mz], [mx + mw / 2, my + mh, mz], [mx - mw / 2, my + mh, mz], 0, 0, Math.sign(mz) * -1, C.moss);
    }

    // tam quan gate: 4 red pillars = 3 lối đi (giữa rộng > 2 bên), beam +
    // 2 tầng mái ngói (KP02 v2 SỬA#1: cổng tam quan đúng kiến trúc 3 lối)
    for (const gx of [-6.8, -2.6, 2.6, 6.8]) boxT(A, gx, 0.3, 27.5, 0.9, 5.2, 0.9, C.red);
    for (const sx of [-1, 1]) boxT(A, sx * 4.7, 4.6, 27.5, 3.0, 0.42, 0.7, C.red); // side beams
    boxT(A, 0, 5.5, 27.5, 15.2, 0.55, 3.4, C.red);
    hip(A, 0, 6.05, 27.5, 15.6, 3.6, 1.15, 0.6, 0.95, C.tile);   // mái dưới
    boxT(A, 0, 7.0, 27.5, 9.0, 0.9, 2.2, C.red);
    hip(A, 0, 7.9, 27.5, 9.6, 2.6, 1.0, 0.5, 0.8, C.tile);       // mái trên
    boxT(A, 0, 8.9, 27.5, 5.4, 0.34, 0.62, C.dark);
    // KP02 v2 SỬA#1: bảng câu đối gỗ sẫm hai bên lối giữa (trên trụ giữa)
    for (const sx of [-1, 1]) {
      boxT(A, sx * 2.6, 1.4, 28.05, 0.62, 3.4, 0.12, C.wood);
      boxT(A, sx * 2.6, 4.8, 28.05, 0.74, 0.16, 0.16, C.stoneW);
    }

    // courtyard: bronze incense burner on a stone base
    boxT(A, 0, 0.3, 12, 2.2, 0.5, 2.2, C.stone);
    boxT(A, 0, 0.8, 12, 1.5, 1.0, 1.5, C.bronze);
    boxT(A, 0, 1.8, 12, 0.5, 0.7, 0.5, C.bronze);

    // KP02 v2 SỬA#2: hồ nước trước công trình (giữa sân và cổng): nước
    // flat quad + bờ đá; SỬA#4: cây/bụi quanh hồ
    boxT(A, 0, 0.02, 3, 16, 0.24, 9, C.dark);                    // lòng hồ
    q(A, [-8, 0.26, -1.5], [8, 0.26, -1.5], [8, 0.26, 7.5], [-8, 0.26, 7.5], 0, 1, 0, C.water);
    boxT(A, 0, 0.26, -1.7, 16.6, 0.14, 0.5, C.stone);            // bờ đá 4 cạnh
    boxT(A, 0, 0.26, 7.7, 16.6, 0.14, 0.5, C.stone);
    for (const sx of [-1, 1]) boxT(A, sx * 8.2, 0.26, 3, 0.5, 0.14, 9.4, C.stone);
    for (const [bx, bz, br] of [[-9.4, -2.6, 0.8], [9.4, -2.6, 0.7], [-9.4, 8.6, 0.75], [9.4, 8.6, 0.8],
      [-4, 9.2, 0.55], [4, 9.2, 0.6], [-9.6, 3, 0.5], [9.6, 3, 0.55]])
      blob(A, bx, 0.35 + br * 0.5, bz, br, 0.62, C.leafC);       // bụi quanh hồ
    for (const [tx, tz, s] of [[-11.5, -4.5, 0.62], [11.5, -4.5, 0.58]]) {
      cone(A, tx, 0.3, tz, 0.34 * s, 3.4 * s, 6, C.trunk);
      blob(A, tx, 4.1 * s, tz, 1.7 * s, 0.6, C.leafB);
      blob(A, tx + 0.8 * s, 3.6 * s, tz + 0.7 * s, 1.1 * s, 0.55, C.leafA);
    }

    // KP02 v2 SỬA#3: công trình phụ trong quần thể — 2 nhà tube sat tường bên
    // + 1 miếu nhỏ sát cổng trong + 1 nhà khách đối xứng bên hồ
    for (const sx of [-1, 1]) {
      boxT(A, sx * 17.6, 0.3, -8, 5.6, 2.6, 8, C.cream);
      hip(A, sx * 17.6, 2.9, -8, 6.2, 8.6, 1.1, 0.5, 0.7, C.tile);
      boxT(A, sx * 17.6, 1.1, -3.9, 1.6, 1.4, 0.12, C.dark);     // cửa
    }
    boxT(A, -10.5, 0.3, 19.5, 4.2, 2.2, 3.2, C.red);             // miếu nhỏ
    hip(A, -10.5, 2.5, 19.5, 4.8, 3.8, 0.9, 0.4, 0.6, C.tile);
    boxT(A, -10.5, 0.9, 17.85, 1.2, 1.2, 0.12, C.dark);
    boxT(A, 10.5, 0.3, 19.5, 4.2, 2.2, 3.2, C.cream);            // nhà khách
    hip(A, 10.5, 2.5, 19.5, 4.8, 3.8, 0.9, 0.4, 0.6, C.tile);
    boxT(A, 10.5, 0.9, 17.85, 1.2, 1.2, 0.12, C.dark);

    // main hall: stone platform, red body, dark door bays, two-tier tile roof
    boxT(A, 0, 0.3, -9, 22, 1.2, 14, C.stone);
    boxT(A, 0, 1.5, -9, 18, 4.2, 11, C.red);
    for (const dx of [-4.5, -1.5, 1.5, 4.5])
      q(A, [dx - 1.1, 1.7, -3.44], [dx + 1.1, 1.7, -3.44], [dx + 1.1, 4.8, -3.44], [dx - 1.1, 4.8, -3.44], 0, 0, 1, C.dark);
    // KP02 F1a: white stone balustrade + red brick steps (phiếu GF041)
    for (const px of [-10.7, -5.35, 0, 5.35, 10.7]) boxT(A, px, 1.5, -15.7, 0.26, 0.5, 0.26, C.stoneW);
    for (const pz of [-15.7, -9, -2.3]) for (const sx of [-1, 1]) boxT(A, sx * 10.7, 1.5, pz, 0.26, 0.5, 0.26, C.stoneW);
    boxT(A, 0, 2.0, -15.7, 21.6, 0.45, 0.28, C.stoneW);
    for (const sx of [-1, 1]) boxT(A, sx * 10.7, 2.0, -9, 0.28, 0.45, 13.2, C.stoneW);
    for (const sx of [-1, 1]) boxT(A, sx * 6.9, 2.0, -2.3, 7.4, 0.45, 0.28, C.stoneW);
    for (let i = 0; i < 4; i++) boxT(A, 0, 0.3, -1.75 + i * 0.5, 6, 0.3 * (i + 1), 0.5, C.brick);
    hip(A, 0, 5.7, -9, 18, 11, 2.4, 0.45, 1.4, C.tile);
    boxT(A, 0, 8.0, -9, 8.5, 1.5, 5, C.wood);
    hip(A, 0, 9.5, -9, 11, 7, 2.6, 0.32, 1.0, C.tile);
    boxT(A, 0, 12.1, -9, 8, 0.4, 0.7, C.dark);

    // stele pavilion (pond side): stone base, 4 red columns, hipped roof
    boxT(A, -14, 0.3, 8, 6, 0.5, 6, C.stone);
    for (const [px, pz] of [[-16, 6], [-12, 6], [-16, 10], [-12, 10]])
      boxT(A, px, 0.8, pz, 0.6, 3.4, 0.6, C.red);
    hip(A, -14, 4.2, 8, 5.5, 5.5, 1.8, 0.25, 0.9, C.tile);

    // two-storey square tower (lake side): cream bodies + tile bands + gold spire
    boxT(A, 15, 0.3, -17, 5.5, 1.0, 5.5, C.stone);
    boxT(A, 15, 1.3, -17, 4.2, 2.4, 4.2, C.cream);
    boxT(A, 15, 3.7, -17, 5.2, 0.3, 5.2, C.tile);
    boxT(A, 15, 4.0, -17, 3.4, 2.2, 3.4, C.cream);
    boxT(A, 15, 6.2, -17, 4.2, 0.3, 4.2, C.tile);
    boxT(A, 15, 6.5, -17, 0.9, 1.2, 0.9, C.gold);
    boxT(A, 15, 7.7, -17, 0.45, 0.9, 0.45, C.gold);
    // KP02 F1d: round window on the upper tower body (phiếu GG019)
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2;
      tri(A, [15 + Math.cos(a0) * 0.85, 5.1 + Math.sin(a0) * 0.85, -15.26],
        [15 + Math.cos(a1) * 0.85, 5.1 + Math.sin(a1) * 0.85, -15.26], [15, 5.1, -15.26], 0, 0, 1, C.stoneW);
      tri(A, [15 + Math.cos(a0) * 0.62, 5.1 + Math.sin(a0) * 0.62, -15.24],
        [15 + Math.cos(a1) * 0.62, 5.1 + Math.sin(a1) * 0.62, -15.24], [15, 5.1, -15.24], 0, 0, 1, C.dark);
    }

    // KP02 F2: 4 big-canopy shade trees flanking the gate + courtyard (same
    // merged-geometry precedent as tay_ho_pagoda.js, +0 draw calls)
    for (const [tx, tz, s] of [[-9.5, 23.5, 1], [9.5, 23.5, 0.9], [-16, 18, 0.8], [16, 18, 0.85]]) {
      cone(A, tx, 0.3, tz, 0.5 * s, 4.6 * s, 7, C.trunk);
      blob(A, tx, 5.6 * s, tz, 2.6 * s, 0.6, C.leafB);
      blob(A, tx - 1.2 * s, 4.9 * s, tz + 0.9 * s, 1.8 * s, 0.55, C.leafA);
      blob(A, tx + 1.3 * s, 5.1 * s, tz - 1.0 * s, 1.6 * s, 0.55, C.leafC);
    }
    // KP02 F3: weathering patches break the flat plaza/lawn single-tone
    for (const [px, pz, w, d] of [[-6, 20, 5, 3], [7, 16, 4, 4], [-2, 6, 6, 2.5], [12, 4, 3, 5], [-17, -4, 4, 3]])
      q(A, [px - w / 2, 0.31, pz - d / 2], [px + w / 2, 0.31, pz - d / 2], [px + w / 2, 0.31, pz + d / 2], [px - w / 2, 0.31, pz + d / 2], 0, 1, 0, C.stone);
    for (const sx of [-1, 1])
      q(A, [sx * 15.5 - 3.5, 0.43, -19.5], [sx * 15.5 + 3.5, 0.43, -19.5], [sx * 15.5 + 3.5, 0.43, -12.5], [sx * 15.5 - 3.5, 0.43, -12.5], 0, 1, 0, C.leafC);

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
