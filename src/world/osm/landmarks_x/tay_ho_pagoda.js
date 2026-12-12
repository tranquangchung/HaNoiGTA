// tay_ho_pagoda.js — PU09 (WAVE 23) rebuild of Chùa Trấn Quốc from the Hanoi
// consultation (score 2/10). Reference photos: stock/thamkhao/chua-tran-quoc/
// 1-3.jpg (night shot: 7-tier lit tower, ochre gate hall, palms, lake mirror;
// day shot: terracotta-red tier bodies, dark swept eaves, white balustrades per
// tier, spire, big-canopy shade trees, palm row, lotus bay in front) + the real
// site: 1 đê Thanh Niên, peninsula off the EAST shore of Hồ Tây (PS10 done.txt
// FACTS). The old build was a 5-storey cream box + a full-footprint grey slab
// that buried the front bay (the lake never showed) — hence 2/10.
// PU09 fixes, item by item:
//  1 "đầy đủ các tầng, tỉ lệ và mái ngói"  -> 7-tier tower, terracotta bodies,
//     flared dark-tile eave skirt + white balustrade per tier, corner horns on
//     the lower tiers, tapered spire with gold finial (top ~24 m).
//  2 "hồ nước phía trước + sen"            -> grey slab CUT BACK to the land
//     part (local z <= +22) so the base lake/jadeOverlay bay shows in front;
//     lotus pads+blossoms are PS10's delivered content (bay zone x -1645..-1555)
//     -> NOT duplicated here (WAVE 23 header: check against PS10 to avoid overlap).
//  3 "cổng tam quan, tường bao, điện tự nâu/đỏ" -> 3-bay tam quan (red columns,
//     ochre panels, swept tile roof + horns), ochre enclosing wall with tile
//     coping and a gate gap, red main hall + 2 ochre side halls.
//  4 "cây cổ thụ tán lá chi tiết"          -> 4 big-canopy shade trees (tapered
//     trunk + 3 squashed leaf blobs each) + 5-palm row on the lake edge.
//  5 "vật liệu ngói, gỗ, nước"             -> dark grey-green tile 0x3a4038,
//     terracotta/wood 0xa8563c/0x9c3323/0x6b4a32, water = base lake left visible.
// Displacement of the landmarks.js tranQuoc stand-in (13-tier double render):
// one-line `false &&` at landmarks.js:1739, the oqc precedent at :1729.
// Point lon 105.8368375 lat 21.0478837 -> world (-1627.6, -2110.2); ry=1.57
// puts the gate (+Z front) toward the đê Thanh Niên causeway to the east.
// Local space: origin = compound centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry = ONE draw call, never throws.
// KB03 (pane:8.3, 12/12): scout 1/10 — wall read as a plain band, tree canopies
// as flat blobs with no visible trunk, forecourt empty. Added: wall pilasters +
// gate piers, thicker/taller trunks with smaller raised canopies (tower
// silhouette clears the tree line), lake-edge stone balustrade, lawn hedges,
// tower-base shrubs, niches on tiers 4-5. Still ONE merged geometry (+0 draws).
// Round 3 (NT v2 SỬA): tower bodies dark red + curved eave sweep + horns on 5
// tiers, half-moon pond with stone rim at the tower foot, timber-tile gate on
// the tower approach, extra dừa xiêm row inside the front wall, quay promenade
// + shore band on the water edges.
// Round 4 (NT v3 SỬA): (1) lake band now ENCIRCLES the peninsula (W/N/S water
// + shore + lotus clusters) so the site reads as "giữa hồ sen"; (2) tower body
// tiers taller (2.6 m) + deeper curved eave sweep -> top ~24 m, cao chót vót;
// (3) tre bamboo grove (thin culms + light leaf tufts) + more ancient trees
// with root flares + extra lotus in the new water; (4) gác chuông (bell-gate
// on stilts) + nhà tăng row (monks' quarters) + winding stone paths = traditional
// compound layout. Still ONE merged geometry (+0 draws).
export const META = {
  id: 'tay_ho_pagoda',
  name: 'Chùa Trấn Quốc',
  x: -1627.6, z: -2110.2, ry: 1.57,
  width: 110, depth: 150, height: 30,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const hx = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const C = {
  plaza: hx(0xb9b2a2), lawn: hx(0x3f6d33), wall: hx(0xc8a04a), wallCap: hx(0x3a4038),
  tile: hx(0x3a4038), tileDk: hx(0x2b302b), red: hx(0x9c3323), wood: hx(0x6b4a32),
  terra: hx(0xa8563c), terraDk: hx(0x8c4430), stone: hx(0x9a958a), stoneDk: hx(0x7c776c),
  cream: hx(0xe2ded2), gold: hx(0xd9b64a), bronze: hx(0x453620), dark: hx(0x241a12),
  trunk: hx(0x9a8a68), leafA: hx(0x4f7a3a), leafB: hx(0x3f6d33), leafC: hx(0x5c8a42),
  moss: hx(0x44684f), pink: hx(0xe08fa5),
  redDk: hx(0x6e2418), water: hx(0x33525c), waterRim: hx(0x8f8a7c),
};
const PAL = [0xa8563c, 0xc8a04a, 0x3a4038, 0x9c3323];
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
// upturned corner horn (the swept eave tip): small tapered wedge
function horn(A, x, y, z, c) {
  tri(A, [x, y, z], [x + 0.5, y + 0.15, z], [x + 0.22, y + 0.85, z], 0, 0, 1, c);
  tri(A, [x, y, z], [x + 0.22, y + 0.85, z], [x - 0.05, y + 0.3, z + 0.4], 0, 0, -1, c);
}
// tapered cone (trunks, spire): seg side triangles + no bottom cap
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
// KB03 r2 (NT v1 SỬA 1): n-gon prism — side quads + top fan (octagon tiers)
function poly(A, cx, y0, cz, r, h, seg, c) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
    const x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
    const mx = (x0 + x1) / 2 - cx, mz = (z0 + z1) / 2 - cz;
    const L = Math.hypot(mx, mz) || 1;
    q(A, [x0, y0, z0], [x1, y0, z1], [x1, y0 + h, z1], [x0, y0 + h, z0], mx / L, 0, mz / L, c);
  }
  for (let i = 1; i < seg - 1; i++) {
    const a1 = (i / seg) * Math.PI * 2, a2 = ((i + 1) / seg) * Math.PI * 2;
    tri(A, [cx, y0 + h, cz],
      [cx + Math.cos(a1) * r, y0 + h, cz + Math.sin(a1) * r],
      [cx + Math.cos(a2) * r, y0 + h, cz + Math.sin(a2) * r], 0, 1, 0, c);
  }
}
// open cone frustum (eave skirt bands): r0 at y0 -> r1 at y0+dy, no caps
function frust(A, cx, y0, cz, r0, r1, dy, seg, c) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * r0, z0 = cz + Math.sin(a0) * r0;
    const x1 = cx + Math.cos(a1) * r0, z1 = cz + Math.sin(a1) * r0;
    const X0 = cx + Math.cos(a0) * r1, Z0 = cz + Math.sin(a0) * r1;
    const X1 = cx + Math.cos(a1) * r1, Z1 = cz + Math.sin(a1) * r1;
    const mx = (x0 + x1) / 2 - cx, mz = (z0 + z1) / 2 - cz;
    const L = Math.hypot(mx, mz) || 1;
    q(A, [x0, y0, z0], [x1, y0, z1], [X1, y0 + dy, Z1], [X0, y0 + dy, Z0], mx / L, 0.45, mz / L, c);
  }
}
// KB03 r2 (NT v1 SỬA 2): flat lotus pad — top fan + thin rim
function disc(A, cx, y, cz, r, seg, c) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
    const x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
    const mx = (x0 + x1) / 2 - cx, mz = (z0 + z1) / 2 - cz;
    const L = Math.hypot(mx, mz) || 1;
    q(A, [x0, y, z0], [x1, y, z1], [x1, y - 0.06, z1], [x0, y - 0.06, z0], mx / L, 0, mz / L, c);
    tri(A, [cx, y + 0.03, cz], [x0, y, z0], [x1, y, z1], 0, 1, 0, c);
  }
}
// squashed leaf blob: lat/long quads, per-quad outward normal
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
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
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

export function build(THREE, o) {
  try {
    const A = acc();
    let parts = 0;
    const put = (fn) => { fn(); parts++; };
    // ---- land terrace, L-shaped: front strip (lx 2.5..44, full depth) + back
    // strip (lx -44..2.5, lz -64..-17.9). The front-left bay (lx -44..2.5 x
    // lz -17.9..22 = world lotus zone x -1645..-1605 / z -2112..-2070) is left
    // OPEN so the base lake + PS10 lotus pads (y 0.075) show.
    put(() => {
      boxT(A, 23.25, 0, -21, 41.5, 0.35, 86, C.plaza);
      boxT(A, -20.75, 0, -40.95, 46.5, 0.35, 46.1, C.plaza);
      boxT(A, -20.75, 0.35, -18.15, 46.5, 0.5, 0.5, C.stone); // quay at bay edge
    });
    put(() => { boxT(A, 23, 0.35, -8, 12, 0.05, 10, C.lawn); boxT(A, -33, 0.35, -44, 12, 0.05, 10, C.lawn); });
    // ---- stone walks: gate->hall axis (lx 10) + cross axis in front of the hall
    put(() => { boxT(A, 10, 0.35, 1, 3, 0.07, 42, C.stone); boxT(A, 6, 0.35, -20, 56, 0.07, 3, C.stone); });
    // ---- enclosing wall (ochre) with tile coping; front wall only on the front
    // strip (lx >= 2.5), gate gap lx 7.6..12.4 at lz 22
    put(() => {
      const seg = (cx, cz, w, d) => { boxT(A, cx, 0.35, cz, w, 2.4, d, C.wall); boxT(A, cx, 2.75, cz, w + 0.2, 0.22, d + 0.2, C.wallCap); };
      seg(0, -64, 88, 0.5);
      seg(-44, -21, 0.5, 86); seg(44, -21, 0.5, 86);
      seg(5.05, 22, 5.1, 0.5); seg(28.2, 22, 31.6, 0.5);
      // KB03: pilasters ~8 m apart break the plain wall band; taller gate piers
      const pil = (px, pz) => { boxT(A, px, 0.35, pz, 0.7, 2.7, 0.7, C.wall); boxT(A, px, 3.05, pz, 0.86, 0.18, 0.86, C.wallCap); };
      for (let i = -40; i <= 40; i += 8) pil(i, -64);
      for (let i = -60; i <= 18; i += 8) { pil(-44, i); pil(44, i); }
      for (const px of [2.8, 20, 28, 36, 43]) pil(px, 22);
      for (const gx of [7.2, 12.8]) { boxT(A, gx, 0.35, 22, 0.9, 3.2, 0.9, C.wall); boxT(A, gx, 3.55, 22, 1.06, 0.2, 1.06, C.wallCap); }
    });
    // ---- tam quan (3-bay gate) at lx 10; NT v1 SỬA 4: stone column bases +
    // timber beam/brackets + two-layer swept tile roof (âm dương) + corner
    // horns; all geometry lx >= 2.0 (clear of the lotus bay)
    put(() => {
      for (const dx of [-7.0, -4.6, -2.2, 2.2, 4.6, 7.0]) {
        boxT(A, 10 + dx, 0.35, 22, 0.8, 0.4, 0.8, C.stone);            // stone base
        boxT(A, 10 + dx, 0.75, 22, 0.55, 4.0, 0.55, C.red);            // red column
        boxT(A, 10 + dx, 4.05, 22, 0.34, 0.34, 0.75, C.wood);          // bracket head
      }
      boxT(A, 3.9, 2.6, 22, 2.0, 1.5, 0.4, C.wall); boxT(A, 16.1, 2.6, 22, 2.0, 1.5, 0.4, C.wall);
      boxT(A, 10, 3.5, 22.35, 3.2, 1.0, 0.14, C.dark); // plaque
      boxT(A, 10, 4.4, 22, 15.4, 0.45, 0.6, C.wood); // timber lintel beam
      hip(A, 10, 4.3, 22, 11.6, 4.0, 0.7, 0.16, 0.9, C.tile);          // lower skirt roof
      hip(A, 10, 4.85, 22, 10.5, 3.4, 1.5, 0.22, 0.85, C.tile);        // main roof
      boxT(A, 10, 6.3, 22, 4.6, 0.26, 0.5, C.tileDk);
      hip(A, 3.9, 4.35, 22, 3.0, 2.6, 0.9, 0.2, 0.4, C.tile);
      hip(A, 16.1, 4.35, 22, 3.0, 2.6, 0.9, 0.2, 0.4, C.tile);
      for (const hx2 of [4.35, 15.65]) for (const hz of [20.5, 23.5]) horn(A, hx2, 4.9, hz, C.tileDk);
      for (const hx2 of [3.95, 16.05]) for (const hz of [19.5, 24.5]) horn(A, hx2, 4.9, hz, C.tileDk);
    });
    // ---- bronze incense burner in the fore court
    put(() => {
      boxT(A, 10, 0.42, 4, 3.4, 0.7, 3.4, C.stone);
      boxT(A, 10, 1.12, 4, 2.2, 1.0, 2.2, C.bronze);
      blob(A, 10, 2.35, 4, 1.15, 0.55, C.bronze);
    });
    // ---- main hall (Đại Hùng Bảo) at (6,-28): stone platform, red body, dark
    // door bays, hipped tile roof with corner horns
    put(() => {
      boxT(A, 6, 0.35, -28, 26, 1.0, 18, C.stone);
      boxT(A, 6, 0.35, -19.6, 6, 0.5, 1.4, C.stoneDk); // step
      boxT(A, 6, 1.35, -28, 22, 4.2, 14, C.red);
      for (const dx of [-6.5, 0, 6.5]) boxT(A, 6 + dx, 1.35, -20.95, 2.6, 3.0, 0.12, C.dark);
      boxT(A, 6, 4.35, -20.98, 20, 0.3, 0.3, C.wood); // door lintel
      for (const px of [-4.6, 16.6]) boxT(A, px, 1.35, -21.2, 0.6, 4.2, 0.6, C.red);
      hip(A, 6, 5.55, -28, 22, 14, 3.0, 0.35, 1.8, C.tile);
      boxT(A, 6, 8.5, -28, 8.0, 0.3, 0.5, C.tileDk);
      for (const hx2 of [-6.6, 18.6]) for (const hz of [-36.6, -19.4]) horn(A, hx2, 5.7, hz, C.tileDk);
    });
    // ---- two ochre side halls at (+-33,-28)
    put(() => {
      for (const sx of [-33, 33]) {
        boxT(A, sx, 0.35, -28, 10, 3.2, 9, C.wall);
        boxT(A, sx, 0.35, -23.4, 2.2, 2.4, 0.12, C.dark);
        hip(A, sx, 3.55, -28, 10, 9, 1.8, 0.3, 1.2, C.tile);
        boxT(A, sx, 5.3, -28, 3.6, 0.24, 0.4, C.tileDk);
        boxT(A, sx - 4.6, 0.35, -23.7, 0.4, 3.2, 0.4, C.wood); // timber front posts
        boxT(A, sx + 4.6, 0.35, -23.7, 0.4, 3.2, 0.4, C.wood);
      }
    });
    // ---- Tháp Trấn Quốc at (0,-46): NT v1 SỬA 1 -> 6 OCTAGONAL tiers (was 7
    // square boxes read as a dark block): tapered octagon bodies, white
    // balustrade ring, swept 2-band dark-tile eave per tier, corner horns,
    // niches on lower tiers, tapered spire + gold finial (top ~21 m)
    let top = 0;
    put(() => {
      boxT(A, 0, 0.35, -46, 9.5, 0.9, 9.5, C.stone);
      boxT(A, 0, 1.25, -46, 8.5, 0.5, 8.5, C.stoneDk);
      let y = 1.75;
      for (let i = 0; i < 6; i++) {
        const r = 3.3 * Math.pow(0.86, i);
        poly(A, 0, y, -46, r, 2.6, 8, C.redDk);                        // octagon body (NT v3: taller 2.6 m)
        if (i < 4) {                                                   // niche doors
          boxT(A, 0, y + 0.6, -46 + r * 0.93, 1.0, 1.5, 0.1, C.dark);
          boxT(A, 0, y + 0.6, -46 - r * 0.93, 1.0, 1.5, 0.1, C.dark);
        }
        poly(A, 0, y + 2.6, -46, r + 0.55, 0.42, 8, C.cream);          // balustrade ring
        frust(A, 0, y + 3.1, -46, r + 0.1, r + 1.05, -0.42, 8, C.tileDk);  // swept eave (NT v3: deeper curve)
        frust(A, 0, y + 2.68, -46, r + 1.05, r + 1.85, 0.62, 8, C.tileDk); // upturned tip (NT v3: curved sweep)
        if (i < 5) for (const sx of [-1, 1]) for (const sz of [-1, 1]) // eave-corner horns
          horn(A, sx * (r + 1.6), y + 2.9, -46 + sz * (r + 1.6), C.tileDk);
        y += 3.35;
      }
      cone(A, 0, y - 0.15, -46, 0.5, 1.0, 8, C.terraDk);
      cone(A, 0, y + 0.75, -46, 0.28, 1.6, 6, C.terraDk);
      blob(A, 0, y + 2.6, -46, 0.34, 1.0, C.gold);
      top = y + 2.95;
    });
    // ---- NT v2 SỬA 2: half-moon pond hugging the tower foot on the lake side,
    // stone rim blocks + two lotus clusters so the water reads at play distance
    put(() => {
      const cy = -46, R = 10.5;
      for (let k = 0; k < 18; k++) {
        const a0 = Math.PI * 0.5 + (k / 18) * Math.PI, a1 = Math.PI * 0.5 + ((k + 1) / 18) * Math.PI;
        const x0 = Math.cos(a0) * R, z0 = Math.sin(a0) * R, x1 = Math.cos(a1) * R, z1 = Math.sin(a1) * R;
        tri(A, [0, 0.37, cy], [x0, 0.37, cy + z0], [x1, 0.37, cy + z1], 0, 1, 0, C.water);
        const am = (a0 + a1) / 2;
        boxT(A, Math.cos(am) * (R + 0.3), 0.35, cy + Math.sin(am) * (R + 0.3), 0.9, 0.5, 0.9, C.waterRim);
      }
      for (const [px, pz] of [[-6.5, -49], [-4.5, -42]]) {
        disc(A, px, 0.45, pz, 0.8, 8, C.leafB);
        blob(A, px, 0.95, pz, 0.26, 0.7, C.pink);
      }
    });
    // ---- four big-canopy ancient trees; the (−37,−20) one leans over the bay
    put(() => {
      for (const [tx, tz] of [[-37, -36], [37, -36], [-37, -20], [37, 6]]) {
        cone(A, tx, 0.35, tz, 0.9, 6.0, 7, C.trunk);      // KB03: thick trunk, visible 0.35->~6 m
        blob(A, tx, 7.8, tz, 2.7, 0.66, C.leafB);         // KB03: smaller canopies raised off the trunk
        blob(A, tx - 1.3, 6.9, tz + 1.0, 1.9, 0.6, C.leafA);
        blob(A, tx + 1.5, 7.2, tz - 1.2, 1.8, 0.6, C.leafC);
      }
    });
    // ---- palm row on the lake edge (back/west side, lz -61)
    put(() => {
      for (let i = 0; i < 5; i++) {
        const px = -32 + i * 16, pz = -61, ph = 8.6 + (i % 2) * 0.9;
        cone(A, px, 0.35, pz, 0.22, ph, 6, C.trunk);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
          const tx = px + dx * 1.5, tz = pz + dz * 1.5, ty = 0.35 + ph + 0.35;
          q(A, [tx - dz * 0.35, ty, tz + dx * 0.35], [tx + dz * 0.35, ty, tz - dx * 0.35],
            [px + dx * 3.4, 0.35 + ph - 1.6, pz + dz * 3.4],
            [tx, ty, tz], 0, 1, 0, i % 2 ? C.leafA : C.leafC);
        }
      }
    });
    // ---- NT v1 SỬA 2: lotus bay — moss-green water tint + pads + blossoms
    // (bay zone lx -43..1.5 x lz -17..21; base water sits below, PS10 pads at
    // y 0.075 stay under the tint plane y 0.06->0.05 rim)
    put(() => {
      q(A, [-43, 0.06, -17], [1.5, 0.06, -17], [1.5, 0.06, 21], [-43, 0.06, 21], 0, 1, 0, C.moss);
      for (const [px, pz, pr] of [[-38, -12, 0.9], [-33, -6, 0.7], [-28, -14, 0.8], [-24, -4, 0.9],
        [-19, -11, 0.7], [-14, -5, 0.85], [-9, -13, 0.7], [-5, -7, 0.8], [-30, 2, 0.75],
        [-20, 6, 0.85], [-10, 3, 0.7], [-36, 8, 0.8]]) disc(A, px, 0.14, pz, pr, 8, C.leafB);
      for (const [px, pz] of [[-33, -6], [-24, -4], [-14, -5], [-20, 6]]) {
        cone(A, px, 0.14, pz, 0.06, 0.5, 5, C.leafB);       // stem
        blob(A, px, 0.72, pz, 0.3, 0.75, C.pink);           // blossom
        blob(A, px, 0.86, pz, 0.18, 0.7, C.cream);          // inner petals
      }
    });
    // ---- NT v1 SỬA 3: two more broad-canopy ancient trees on the lake side +
    // dừa xiêm row along the quay (behind the stone balustrade)
    put(() => {
      for (const [tx, tz, s] of [[-26, -22, 1.15], [-13, -23, 1.05]]) {
        cone(A, tx, 0.35, tz, 1.05 * s, 6.6, 8, C.trunk);
        blob(A, tx, 8.4, tz, 3.9 * s, 0.5, C.leafB);
        blob(A, tx - 2.0, 7.5, tz + 1.4, 2.6, 0.55, C.leafA);
        blob(A, tx + 2.2, 7.8, tz - 1.6, 2.5, 0.55, C.leafC);
        blob(A, tx + 0.4, 9.2, tz + 0.6, 2.2, 0.5, C.leafA);
      }
      for (let i = 0; i < 6; i++) {
        const px = -40 + i * 6.8, pz = -19.8, ph = 6.4 + (i % 2) * 0.7;
        cone(A, px, 0.35, pz, 0.17, ph, 6, C.trunk);
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
          const tx2 = px + dx * 1.2, tz2 = pz + dz * 1.2, ty = 0.35 + ph + 0.3;
          q(A, [tx2 - dz * 0.3, ty, tz2 + dx * 0.3], [tx2 + dz * 0.3, ty, tz2 - dx * 0.3],
            [px + dx * 3.0, 0.35 + ph - 1.9, pz + dz * 3.0], [tx2, ty, tz2], 0, 1, 0, i % 2 ? C.leafA : C.leafC);
        }
      }
    });
    // ---- KB03: lake-edge stone balustrade + lawn hedges + tower-base shrubs
    put(() => {
      for (let i = -43; i <= 1; i += 3) boxT(A, i, 0.85, -18.15, 0.16, 0.85, 0.16, C.stone);
      boxT(A, -20.75, 1.7, -18.15, 46.5, 0.12, 0.22, C.stoneDk);
      for (const [px, pz, pw, pd] of [[23, -13.2, 12.4, 0.5], [23, -2.8, 12.4, 0.5], [16.8, -8, 0.5, 10.4], [29.2, -8, 0.5, 10.4], [-33, -49.2, 12.4, 0.5], [-33, -38.8, 12.4, 0.5], [-39.2, -44, 0.5, 10.4], [-26.8, -44, 0.5, 10.4]]) boxT(A, px, 0.4, pz, pw, 0.55, pd, C.leafB);
      for (const sx of [-8, 8]) {                      // low shrubs at the tower foot (ref 3.jpg)
        cone(A, sx, 0.35, -40, 0.5, 3.4, 7, C.trunk);
        blob(A, sx, 4.6, -40, 3.2, 0.5, sx < 0 ? C.leafA : C.leafC);
      }
    });
    // ---- NT v2 SỬA 3/4/5: timber-and-tile gate on the tower approach, extra
    // dừa xiêm row inside the front wall, shore band + quay promenade
    put(() => {
      for (const gx of [-2.6, 2.6]) {
        boxT(A, gx, 0.35, -39.2, 0.7, 0.35, 0.7, C.stone);
        boxT(A, gx, 0.7, -39.2, 0.5, 3.4, 0.5, C.wood);
      }
      boxT(A, 0, 3.75, -39.2, 6.4, 0.4, 0.5, C.wood);
      hip(A, 0, 4.15, -39.2, 5.6, 2.4, 0.9, 0.18, 0.6, C.tile);
      for (const hx2 of [-2.9, 2.9]) horn(A, hx2, 4.2, -39.2, C.tileDk);
      for (let i = 0; i < 5; i++) {           // dừa xiêm inside the front wall
        const px = 6 + i * 8, pz = 20.2, ph = 6.2 + (i % 2) * 0.6;
        cone(A, px, 0.35, pz, 0.16, ph, 6, C.trunk);
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
          const tx2 = px + dx * 1.1, tz2 = pz + dz * 1.1, ty = 0.35 + ph + 0.3;
          q(A, [tx2 - dz * 0.3, ty, tz2 + dx * 0.3], [tx2 + dz * 0.3, ty, tz2 - dx * 0.3],
            [px + dx * 2.8, 0.35 + ph - 1.8, pz + dz * 2.8], [tx2, ty, tz2], 0, 1, 0, i % 2 ? C.leafA : C.leafC);
        }
      }
      boxT(A, -20.75, 0.36, -63.4, 46.5, 0.06, 1.2, C.stone);    // back quay promenade
      boxT(A, -43.4, 0.36, -40.95, 1.2, 0.06, 46.1, C.stone);    // west quay promenade
      boxT(A, -20.75, 0.36, -17.6, 46.5, 0.06, 1.1, C.stoneDk);  // shore band at bay edge
    });
    // ---- NT v3 SỬA 1: lake band ENCIRCLING the peninsula (west + north water,
    // shore rims at the wall feet, lotus clusters) so the compound reads as a
    // island "giữa hồ sen"; base lake outside stays untouched
    put(() => {
      q(A, [-62, 0.05, -70], [-45.5, 0.05, -70], [-45.5, 0.05, 23], [-62, 0.05, 23], 0, 1, 0, C.water);
      q(A, [-62, 0.05, -81], [45.5, 0.05, -81], [45.5, 0.05, -65.5], [-62, 0.05, -65.5], 0, 1, 0, C.water);
      boxT(A, -44.9, 0.05, -23.5, 1.2, 0.32, 93, C.stoneDk);   // west shore rim
      boxT(A, -8.25, 0.05, -64.9, 107.5, 0.32, 1.2, C.stoneDk); // north shore rim
      for (const [px, pz, pr] of [[-52, -60, 1.0], [-56, -40, 0.9], [-50, -18, 1.0], [-55, 4, 0.9],
        [-40, -72, 0.9], [-16, -74, 1.0], [8, -72, 0.9], [30, -74, 1.0]]) disc(A, px, 0.13, pz, pr, 8, C.leafB);
      for (const [px, pz] of [[-52, -40], [-16, -74], [30, -74]]) {
        cone(A, px, 0.13, pz, 0.06, 0.5, 5, C.leafB);
        blob(A, px, 0.7, pz, 0.3, 0.75, C.pink);
      }
    });
    // ---- NT v3 SỬA 3: tre bamboo grove (thin culms + light tufts) in the back
    // left corner + two more root-flared ancient trees on the compound edges
    put(() => {
      for (let i = 0; i < 10; i++) {
        const bx = -39 + (i % 5) * 1.6 + (i > 4 ? 0.8 : 0), bz = -58 + Math.floor(i / 5) * 1.8, bh = 5.2 + (i % 3) * 0.7;
        cone(A, bx, 0.35, bz, 0.09, bh, 5, i % 2 ? C.leafB : C.moss);
        blob(A, bx, 0.35 + bh, bz, 0.55, 0.5, C.leafA, 6, 3);
        blob(A, bx + 0.3, 0.35 + bh - 0.9, bz + 0.2, 0.4, 0.45, C.leafC, 6, 3);
      }
      for (const [tx, tz, s] of [[38, -52, 1.1], [20, -60, 0.95]]) {
        cone(A, tx, 0.35, tz, 1.15 * s, 7.0, 8, C.trunk);
        for (const [rx, rz] of [[0.9, 0.5], [-0.8, 0.6], [0.2, -0.9]]) // root flares
          cone(A, tx + rx, 0.35, tz + rz, 0.42, 0.9, 6, C.trunk);
        blob(A, tx, 9.0, tz, 4.1 * s, 0.5, C.leafB);
        blob(A, tx - 2.2, 8.1, tz + 1.5, 2.7, 0.55, C.leafA);
        blob(A, tx + 2.4, 8.4, tz - 1.7, 2.6, 0.55, C.leafC);
      }
    });
    // ---- NT v3 SỬA 5: gác chuông (bell-gate on stone stilts + bronze bell),
    // nhà tăng row along the east wall, stepping-stone side walks
    put(() => {
      for (const [px, pz] of [[30.6, 5.6], [35.4, 5.6], [30.6, 10.4], [35.4, 10.4]])
        boxT(A, px, 0.35, pz, 0.6, 2.8, 0.6, C.stone);
      boxT(A, 33, 3.15, 8, 5.6, 0.35, 5.6, C.stoneDk);
      for (const [px, pz] of [[31.2, 6.2], [34.8, 6.2], [31.2, 9.8], [34.8, 9.8]])
        boxT(A, px, 3.5, pz, 0.4, 2.2, 0.4, C.wood);
      cone(A, 33, 4.6, 8, 0.16, 0.9, 6, C.bronze);          // bell hanger
      blob(A, 33, 4.35, 8, 0.55, 0.8, C.bronze);            // bronze bell
      hip(A, 33, 5.7, 8, 5.4, 5.4, 1.6, 0.06, 0.8, C.tile); // pyramidal tile roof
      boxT(A, 33, 7.3, 8, 0.5, 0.5, 0.5, C.gold);
      for (const hx2 of [30.4, 35.6]) for (const hz of [5.4, 10.6]) horn(A, hx2, 5.85, hz, C.tileDk);
      for (const hz of [-10, -22, -34]) {                   // nhà tăng (monks' quarters)
        boxT(A, 39.5, 0.35, hz, 7, 2.8, 4.6, C.cream);
        boxT(A, 39.5, 0.35, hz + 2.35, 1.2, 2.0, 0.12, C.wood);
        boxT(A, 37.6, 1.2, hz + 2.35, 0.9, 0.9, 0.1, C.dark);
        hip(A, 39.5, 3.15, hz, 7, 4.6, 1.3, 0.24, 0.7, C.tile);
        boxT(A, 39.5, 4.4, hz, 2.6, 0.22, 0.36, C.tileDk);
      }
      for (const [px, pz, pw, pd] of [[16, -14, 6, 1.6], [22, -18, 1.6, 8], [-6, -34, 8, 1.6], [6, -40, 1.6, 6]])
        boxT(A, px, 0.35, pz, pw, 0.07, pd, C.stone);
    });
    // ---- single merged mesh (index.js mergeByMaterial keeps it at ONE draw)
    if (!A.p.length) return null;
    const tris = A.p.length / 3;
    const group = new THREE.Group();
    group.add(new THREE.Mesh(finish(THREE, A), (o && o.mats && o.mats.body) || kitMat(THREE)));
    if (typeof window !== 'undefined') window.__pu09 = { tiers: 6, top, parts, tris, pal: PAL };
    return { group, tris };
  } catch (e) { return null; }
}