// quan_su_pagoda.js — BACKLOG STRONG S11: Chùa Quán Sứ (Quán Sứ Pagoda,
// headquarters of the Vietnam Buddhist Sangha), hand-built for ?map=osm.
// Real OSM 704134588 (amenity/place_of_worship, 73 Phố Quán Sứ): Photon
// gives only a point, lon 105.8454189 lat 21.0244671 -> world x=-735.8
// z=479.1 in the tools/osm/build.mjs equirectangular projection (origin Hoan
// Kiem 21.0288/105.8525, x=east, z=south+). OSM maps it point-only (no
// building extent), so the 55 x 85 m walled compound is a knowledge-based
// estimate typical of an Old-Quarter temple block; ry=pi puts the front gate
// toward the street to the north.
// Local space: origin = compound centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws.
// WL04 fidelity pass (THAM_VAN "Chua Quan Su -- 2/10"): rebuilt the flat
// 2-pillar gate into a 3-tier tam quan with a central bell tower (lau chuong)
// + bronze bell + name plaque; dropped the guessed 19 m rear worship tower for
// a LOW rear range (the real pagoda is a low temple glimpsed among trees);
// turmeric (vang nghe) walls, red-brown tile roofs, brick court, ancient trees.
// Structure: turmeric wall + 3-tier tam quan gate; brick court with burner +
// lion plinths + ancient trees; main hall on a stepped platform (red body, 3
// door bays, couplet panels, tile roof); side ranges; low rear range.
// GZ16 fidelity pass (WAVE 85, THAM VAN v10 2/10 + 3 real photos chua-quan-su/
// 1-3.jpg + tu_lieu.txt, see backlog_claims/GZ16/GZ16_PHIEU.md): solid yellow
// facade with 3 ARCHED openings + white trim, bell chamber with round bell
// window (white + maroon rings), white name band + maroon HQ band, Quoc-ngu
// couplet strips, red lanterns, gold ridge/eave trim + tile-end eave courses,
// SQUARE main hall on an 11-step stair, hanh-lang column ranges east/west,
// blob-canopy ancient trees, ochre potted shrubs, stone forecourt slab.
export const META = {
  id: 'quan_su_pagoda',
  name: 'Chùa Quán Sứ',
  x: -735.8, z: 479.1, ry: 3.14,
  width: 55, depth: 85, height: 12,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
// GZ16: wall/tile re-tuned to the photos (mustart #DFA838, terracotta #A8502C).
const C = {
  wall: [0.87, 0.66, 0.22], tile: [0.66, 0.31, 0.17], tileHi: [0.75, 0.38, 0.22],
  ridge: [0.30, 0.16, 0.11], red: [0.55, 0.16, 0.12], wood: [0.35, 0.22, 0.14],
  stone: [0.66, 0.64, 0.60], cream: [0.78, 0.75, 0.68], bronze: [0.45, 0.36, 0.20],
  gold: [0.80, 0.65, 0.25], dark: [0.15, 0.10, 0.08], white: [0.93, 0.91, 0.86],
  brick: [0.56, 0.31, 0.23], maroon: [0.43, 0.12, 0.11], lantern: [0.76, 0.23, 0.23],
  green: [0.24, 0.42, 0.20], green2: [0.17, 0.33, 0.15], green3: [0.30, 0.50, 0.22],
  pot: [0.85, 0.66, 0.24], paving: [0.60, 0.60, 0.58],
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
// gable roof: eave rect w x d at y0 (+ov overhang), ridge along X at y0+rh;
// 2 tile slopes + 2 gable-end triangles in cR
function gable(A, cx, y0, cz, w, d, rh, ov, cT, cR) {
  const x0 = cx - w / 2 - ov, x1 = cx + w / 2 + ov, z0 = cz - d / 2 - ov, z1 = cz + d / 2 + ov;
  const yr = y0 + rh, L = Math.hypot(d / 2 + ov, rh) || 1;
  const ny = (d / 2 + ov) / L, nz = rh / L;
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, yr, cz], [x0, yr, cz], 0, ny, nz, cT);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, yr, cz], [x1, yr, cz], 0, ny, -nz, cT);
  tri(A, [x1, y0, z1], [x1, y0, z0], [x1, yr, cz], 1, 0, 0, cR);
  tri(A, [x0, y0, z0], [x0, y0, z1], [x0, yr, cz], -1, 0, 0, cR);
}
// GZ16 free-form helpers: face-normal quad/tri + low-poly ellipsoid + rings.
function qn(A, p0, p1, p2, p3, c) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
  const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  const L = Math.hypot(nx, ny, nz) || 1;
  q(A, p0, p1, p2, p3, nx / L, ny / L, nz / L, c);
}
function tn(A, p0, p1, p2, c) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
  const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  const L = Math.hypot(nx, ny, nz) || 1;
  tri(A, p0, p1, p2, nx / L, ny / L, nz / L, c);
}
// low-poly ellipsoid canopy: 8 segments x 3 rings, facets alternate cA/cB
function blob(A, cx, cy, cz, r, h, cA, cB) {
  const PHI = [0.5, 1.05, 1.6, 2.1], SEG = 8;
  const pt = (pi, si) => {
    const a = (si % SEG) / SEG * Math.PI * 2;
    return [cx + r * Math.sin(PHI[pi]) * Math.cos(a), cy + h * Math.cos(PHI[pi]), cz + r * Math.sin(PHI[pi]) * Math.sin(a)];
  };
  for (let pi = 0; pi < 3; pi++) for (let si = 0; si < SEG; si++)
    qn(A, pt(pi, si), pt(pi, si + 1), pt(pi + 1, si + 1), pt(pi + 1, si), (pi + si) % 2 ? cA : cB);
  for (let si = 0; si < SEG; si++) {
    tn(A, [cx, cy + h, cz], pt(0, si + 1), pt(0, si), cA);
    tn(A, [cx, cy + h * Math.cos(PHI[3]), cz], pt(3, si), pt(3, si + 1), cB);
  }
}
function ringF(A, cx, cy, cz, r0, r1, c) {
  const SEG = 12;
  for (let i = 0; i < SEG; i++) {
    const a0 = i / SEG * Math.PI * 2, a1 = (i + 1) / SEG * Math.PI * 2;
    qn(A, [cx + r0 * Math.cos(a0), cy + r0 * Math.sin(a0), cz], [cx + r1 * Math.cos(a0), cy + r1 * Math.sin(a0), cz],
      [cx + r1 * Math.cos(a1), cy + r1 * Math.sin(a1), cz], [cx + r0 * Math.cos(a1), cy + r0 * Math.sin(a1), cz], c);
  }
}
function disc(A, cx, cy, cz, r, c) {
  const SEG = 12;
  for (let i = 0; i < SEG; i++) {
    const a0 = i / SEG * Math.PI * 2, a1 = (i + 1) / SEG * Math.PI * 2;
    tn(A, [cx, cy, cz], [cx + r * Math.cos(a0), cy + r * Math.sin(a0), cz], [cx + r * Math.cos(a1), cy + r * Math.sin(a1), cz], c);
  }
}
// row of tile-end blocks along an eave line (pan-tile read from ground)
function eaveTiles(A, cx, w, y, z, c) {
  for (let x = cx - w / 2; x <= cx + w / 2 + 0.01; x += 0.55) boxT(A, x, y, z, 0.22, 0.16, 0.26, c);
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

    // ochre perimeter wall (compound 55 x 85), gate opening 7 m wide on +Z
    boxT(A, 0, 0, -42.2, 55, 3.0, 0.6, C.wall);
    for (const sx of [-1, 1]) boxT(A, sx * 27.2, 0, 0, 0.6, 3.0, 85, C.wall);
    for (const sx of [-1, 1]) boxT(A, sx * 15.5, 0, 42.2, 24, 3.0, 0.6, C.wall);

    // GZ16 tam quan (photos 1-2 + tu_lieu): SOLID mustard facade with 3 arched
    // openings (white trim, dark spindle doors), bell chamber with round bell
    // window (white + maroon rings, bronze bell), maroon HQ band + white name
    // band, Quoc-ngu couplet strips, red lanterns, gold ridge/eave trim +
    // upturned eave tips, 3 roof tiers, finial ~11.5 m. Openings: central
    // x0 w3.4 ys2.4 r1.7; sides xc+-6.2 w2.2 ys2.0 r1.1.
    boxT(A, 0, 0, 40.2, 17.0, 0.4, 4.0, C.stone);                    // stylobate
    for (const [px, pw] of [[-7.9, 1.2], [-3.4, 3.4], [3.4, 3.4], [7.9, 1.2]])
      boxT(A, px, 0, 40.2, pw, 5.0, 0.6, C.wall);                    // facade piers
    boxT(A, 0, 4.0, 40.2, 3.4, 1.0, 0.6, C.wall);                    // spandrels
    for (const sx of [-1, 1]) boxT(A, sx * 6.2, 3.0, 40.2, 2.2, 2.0, 0.6, C.wall);
    const archT = (cx, ys, w) => {                                   // white arch trim
      const r0 = w / 2, r1 = w / 2 + 0.22, SEG = 10;
      for (let i = 0; i < SEG; i++) {
        const a0 = Math.PI - i / SEG * Math.PI, a1 = Math.PI - (i + 1) / SEG * Math.PI;
        qn(A, [cx + r0 * Math.cos(a0), ys + r0 * Math.sin(a0), 40.52],
          [cx + r1 * Math.cos(a0), ys + r1 * Math.sin(a0), 40.52],
          [cx + r1 * Math.cos(a1), ys + r1 * Math.sin(a1), 40.52],
          [cx + r0 * Math.cos(a1), ys + r0 * Math.sin(a1), 40.52], C.white);
      }
      for (const s of [-1, 1]) boxT(A, cx + s * (w / 2 + 0.11), 0, 40.52, 0.22, ys, 0.14, C.white);
    };
    archT(0, 2.4, 3.4); for (const sx of [-1, 1]) archT(sx * 6.2, 2.0, 2.2);
    const door = (cx, w, ys) => {                                    // dark doors + spindles
      q(A, [cx - w / 2 + 0.1, 0.1, 39.95], [cx + w / 2 - 0.1, 0.1, 39.95],
        [cx + w / 2 - 0.1, ys, 39.95], [cx - w / 2 + 0.1, ys, 39.95], 0, 0, 1, C.dark);
      for (let i = -2; i <= 2; i++) boxT(A, cx + i * (w - 0.5) / 5, 0.1, 39.9, 0.07, ys - 0.2, 0.06, C.wood);
    };
    door(0, 3.4, 2.4); for (const sx of [-1, 1]) door(sx * 6.2, 2.2, 2.0);
    // bands: maroon HQ sign "TRỤ SỞ GIÁO HỘI PHẬT GIÁO VIỆT NAM / 73 QUAN SU"
    boxT(A, 0, 3.95, 40.56, 6.6, 0.55, 0.12, C.maroon);
    for (let i = -2; i <= 2; i++) boxT(A, i * 1.2, 4.1, 40.64, 0.8, 0.26, 0.05, C.gold);
    // white name band "CHÙA QUÁN SỨ" (red lettering marks)
    boxT(A, 0, 4.6, 40.56, 5.0, 0.42, 0.12, C.white);
    for (let i = -1; i <= 1; i++) boxT(A, i * 1.1, 4.7, 40.64, 0.7, 0.22, 0.05, C.red);
    // Quoc-ngu couplet strips (white + red text column) on the piers
    for (const cx of [-4.35, 4.35, -8.0, 8.0]) {
      boxT(A, cx, 0.7, 40.56, 0.5, 2.5, 0.1, C.white);
      boxT(A, cx, 0.9, 40.63, 0.26, 2.1, 0.05, C.red);
    }
    // red lanterns under the tier-1 eave (photo 1: ~6 round red lanterns)
    for (const cx of [-6.2, -3.0, 3.0, 6.2, -8.0, 8.0]) blob(A, cx, 4.35, 41.1, 0.2, 0.26, C.lantern, C.lantern);
    // roof tier 1: wide gable + gold ridge/eave trim + upturned eave tips
    gable(A, 0, 5.0, 40.2, 17.4, 4.6, 1.4, 0.9, C.tile, C.ridge);
    boxT(A, 0, 6.32, 40.2, 17.8, 0.26, 0.42, C.gold);
    for (const sz of [-1, 1]) {
      boxT(A, 0, 4.9, 40.2 + sz * 3.05, 17.8, 0.16, 0.3, C.gold);
      eaveTiles(A, 0, 17.4, 4.94, 40.2 + sz * 3.25, C.ridge);
      for (const sx of [-1, 1]) boxT(A, sx * 9.0, 4.98, 40.2 + sz * 3.2, 0.5, 0.34, 0.34, C.gold);
    }
    // bell chamber: mustard posts + back/bottom/top bands, open front
    for (const sx of [-1, 1]) boxT(A, sx * 1.9, 6.2, 40.6, 0.6, 2.2, 2.4, C.wall);
    boxT(A, 0, 6.2, 39.5, 4.4, 2.2, 0.3, C.wall);
    boxT(A, 0, 8.1, 40.6, 4.4, 0.3, 2.4, C.wall);
    // round bell window: dark disc + maroon ring + white ring + bronze bell
    disc(A, 0, 7.15, 41.79, 0.95, C.dark);
    ringF(A, 0, 7.15, 41.81, 0.95, 1.15, C.maroon);
    ringF(A, 0, 7.15, 41.83, 1.15, 1.35, C.white);
    boxT(A, 0, 7.9, 40.6, 3.6, 0.2, 0.35, C.wood);                   // bell beam
    boxT(A, 0, 7.5, 40.6, 0.4, 0.4, 0.4, C.bronze);                  // bell yoke
    boxT(A, 0, 6.85, 40.6, 0.85, 0.65, 0.85, C.bronze);              // bell body
    boxT(A, 0, 6.65, 40.6, 1.05, 0.2, 1.05, C.bronze);               // bell lip
    // roofs tier 2 + tier 3 + finials (3-tier silhouette, photo 1)
    gable(A, 0, 8.4, 40.6, 5.6, 3.2, 1.1, 0.7, C.tile, C.ridge);
    boxT(A, 0, 9.42, 40.6, 5.8, 0.22, 0.36, C.gold);
    boxT(A, 0, 9.5, 40.6, 1.4, 0.4, 1.4, C.red);                     // neck storey
    gable(A, 0, 9.9, 40.6, 3.6, 2.0, 0.9, 0.5, C.tile, C.ridge);
    boxT(A, 0, 10.72, 40.6, 3.8, 0.2, 0.3, C.gold);
    boxT(A, 0, 10.8, 40.6, 0.36, 0.45, 0.36, C.gold);                // finial
    boxT(A, 0, 11.25, 40.6, 0.22, 0.3, 0.22, C.bronze);              // finial tip

    // courtyard: bronze incense burner + 2 stone lion plinths
    boxT(A, 0, 0, 24, 2.2, 0.5, 2.2, C.stone);
    boxT(A, 0, 0.5, 24, 1.6, 0.9, 1.6, C.bronze);
    boxT(A, 0, 1.4, 24, 0.5, 0.6, 0.5, C.bronze);
    for (const sx of [-1, 1]) {
      boxT(A, sx * 4.5, 0, 40, 1.0, 1.2, 1.0, C.stone);
      boxT(A, sx * 4.5, 1.2, 40, 0.7, 0.8, 0.7, C.stone);
    }

    // GZ16 main hall: SQUARE body (tu_lieu + SUA "chanh hinh vuong") on a
    // 22x20 platform with an 11-step stair, red body, 3 dark door bays,
    // couplet panels, tile roof with tile-end eave courses.
    boxT(A, 0, 0, -5, 22, 1.65, 20, C.stone);
    for (let k = 0; k < 11; k++) boxT(A, 0, 0, 9.2 - k * 0.36, 8.0, 0.15 * (k + 1), 0.36, C.stone);
    boxT(A, 0, 1.65, -5, 16, 4.6, 16, C.red);
    for (const dx of [-4, 0, 4])
      q(A, [dx - 1.2, 1.85, 3.05], [dx + 1.2, 1.85, 3.05], [dx + 1.2, 4.9, 3.05], [dx - 1.2, 4.9, 3.05], 0, 0, 1, C.dark);
    for (const sx of [-1, 1]) {                       // doi (couplet) panels
      boxT(A, sx * 5.6, 1.9, 3.12, 0.7, 3.0, 0.14, C.red);
      boxT(A, sx * 5.6, 2.1, 3.21, 0.42, 2.6, 0.06, C.gold);
    }
    gable(A, 0, 6.25, -5, 16, 16, 2.6, 1.6, C.tile, C.wood);
    boxT(A, 0, 8.8, -5, 17.2, 0.45, 0.6, C.ridge);
    eaveTiles(A, 0, 16.6, 6.17, 4.6, C.ridge);
    eaveTiles(A, 0, 16.6, 6.17, -14.6, C.ridge);

    // GZ16 hanh lang ranges east/west (photo 3: ochre square columns + dark
    // beam + inward-shedding tile roof + white base band), replace WL04 boxes.
    for (const sx of [-1, 1]) {
      for (let z = -4; z <= 20; z += 3) boxT(A, sx * 17.5, 0, z, 0.45, 3.0, 0.45, C.wall);
      boxT(A, sx * 17.5, 3.0, 8, 0.5, 0.35, 26, C.wood);
      boxT(A, sx * 19.6, 0, 8, 0.5, 2.7, 26, C.wall);
      boxT(A, sx * 19.3, 0.25, 8, 0.62, 0.55, 26, C.white);
      qn(A, [sx * 17.2, 3.3, -5], [sx * 17.2, 3.3, 21], [sx * 20.0, 3.8, 21], [sx * 20.0, 3.8, -5], C.tile);
    }

    // WL04: LOW rear range (nha tho To / monk quarters) replaces the guessed
    // 19 m worship tower -- the real pagoda is a low temple glimpsed among
    // trees (THAM_VAN). Single storey, red body + tile roof, top y ~ 5.9.
    boxT(A, 0, 0, -31, 22.0, 0.5, 11.0, C.stone);            // stylobate
    boxT(A, 0, 0.5, -31, 18.0, 3.4, 8.0, C.red);             // red body
    for (const dx of [-6, -2, 2, 6])                         // door/window bays
      q(A, [dx - 1.0, 0.9, -26.9], [dx + 1.0, 0.9, -26.9], [dx + 1.0, 3.2, -26.9], [dx - 1.0, 3.2, -26.9], 0, 0, 1, C.dark);
    gable(A, 0, 3.9, -31, 18.0, 8.0, 1.6, 1.2, C.tile, C.wood);   // tile roof
    boxT(A, 0, 5.5, -31, 19.0, 0.4, 0.6, C.ridge);           // ridge band

    // WL04: brick-paved court (san gach rong) + six ANCIENT trees (cay co thu).
    // GZ16: canopies = low-poly blob ellipsoids (SAI: "khi khoi da giac tho
    // keh"); lot neighbours removed in t_-2_0.json. Tree top ~ 8.3 m.
    boxT(A, 0, 0.02, -2, 52, 0.12, 78, C.brick);
    const tree = (tx, tz, s) => {
      boxT(A, tx, 0, tz, 0.8 * s, 4.6 * s, 0.8 * s, C.wood);          // thick trunk
      boxT(A, tx + 0.8 * s, 3.6 * s, tz, 1.2 * s, 0.4 * s, 0.4 * s, C.wood); // branch stub
      blob(A, tx, 5.6 * s, tz, 3.5 * s, 1.7 * s, C.green, C.green2);
      blob(A, tx + 1.5 * s, 7.0 * s, tz - 1.0 * s, 2.5 * s, 1.3 * s, C.green2, C.green3);
      blob(A, tx - 1.3 * s, 6.8 * s, tz + 1.1 * s, 2.2 * s, 1.2 * s, C.green3, C.green);
    };
    tree(-11, 13, 1.0); tree(11, 13, 1.0);             // flank the front court
    tree(-16, 29, 1.1); tree(16, 29, 1.1);             // larger, near the gate
    tree(-13, -18, 0.95); tree(13, -18, 0.95);         // rear court flanks

    // GZ16 potted ornamental shrubs (photo 1: ochre glazed pots, clipped
    // round shrubs) front court + flanking the hall stair.
    const pot = (px, pz) => {
      boxT(A, px, 0, pz, 0.62, 0.5, 0.62, C.pot);
      boxT(A, px, 0.5, pz, 0.74, 0.12, 0.74, C.pot);
      blob(A, px, 0.95, pz, 0.5, 0.62, C.green3, C.green);
    };
    pot(-3.6, 36); pot(3.6, 36); pot(-7.0, 32); pot(7.0, 32);
    pot(-5.6, 6.8); pot(5.6, 6.8);
    // stone forecourt slab outside the gate (photo 1 foreground, #9A9A94)
    boxT(A, 0, 0.01, 45.8, 20, 0.1, 6.4, C.paving);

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