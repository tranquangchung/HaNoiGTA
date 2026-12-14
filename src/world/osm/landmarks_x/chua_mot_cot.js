// chua_mot_cot.js — WAVE 23 PU08: Chùa Một Cột (One Pillar Pagoda), rebuilt
// from the Hanoi consultation (BACKLOG.md WAVE 23 PU08, score 3/10). Fixes
// asked, verbatim scope: (1) detailed 3D model with the correct system of
// wooden columns + turned beams (cột gỗ, dầm con tiện); (2) tile roof with
// the characteristic sweeping curves (mái ngói cong vút); (3) dark-brown wood
// + red/black tile materials instead of beige walls; (4) balanced, slender
// proportions (cân đối, thanh thoát); (5) improved greenery + long môn /
// câu đối decorative details. Sources: stock/thamkhao/chua-mot-cot/
// {1,2,3}.jpg + tu_lieu.txt (Liên Hoa Đài, Lý Thái Tông 1049, rebuilt 1955
// Nguyễn-style); position from assets/osm/landmarks.json ring centre
// (-1962.35, -780.15). Local space: origin = lotus-pond centre, ground y=0,
// FRONT = +Z (bridge/stair side, same as legacy motCot), Y up, metres.
// One vertex-coloured BufferGeometry, never throws. Replaces the legacy
// landmarks2.js motCot model (suppressed in landmarks.js — HN05/WL14 pattern:
// dropped from the import list + builder list, KEPT in MODELLED so the Y01
// hide-zone + icon suppression survive).
export const META = {
  id: 'chua_mot_cot',
  name: 'Chùa Một Cột',
  x: -1962.35, z: -780.15, ry: 0,
  width: 7, depth: 7, height: 10,
};

// ---------------- palette + geometry writer (landmarks_x conventions) ------
// Consultation palette: dark-brown timber, red/black tile, stone, teal panels.
// NO beige anywhere (the 3/10 complaint was beige monolith walls).
const C = {
  woodDk: [0.23, 0.13, 0.07], woodMd: [0.34, 0.20, 0.11],
  // GH12 (part 3/3, fp7): near-black timber + weathered brown tile, per
  // photos GF/044-046 + thamkhao/1 (timber reads almost black, tile brown-grey)
  woodBlk: [0.13, 0.09, 0.07], tileBrn: [0.38, 0.24, 0.16],
  tileRed: [0.44, 0.12, 0.09], tileDk: [0.15, 0.10, 0.09],
  brick: [0.42, 0.21, 0.15],
  stone: [0.62, 0.60, 0.55], stoneDk: [0.45, 0.43, 0.40],
  white: [0.85, 0.83, 0.78], teal: [0.20, 0.44, 0.39],
  water: [0.15, 0.33, 0.32], lotus: [0.23, 0.45, 0.21],
  lotusFl: [0.83, 0.53, 0.60], gold: [0.78, 0.58, 0.16],
  leafA: [0.17, 0.37, 0.15], leafB: [0.24, 0.45, 0.18],
  trunk: [0.30, 0.20, 0.12], dark: [0.10, 0.09, 0.08],
};
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
function acc() { return { p: [], n: [], c: [], u: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.u.push(uv[i][0], uv[i][1]); }
}
// quad with auto normal (cross of first two edges) — for curved surfaces
function qN(A, p0, p1, p2, p3, c) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
  const bx = p3[0] - p0[0], by = p3[1] - p0[1], bz = p3[2] - p0[2];
  let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  const L = Math.hypot(nx, ny, nz);
  if (L < 1e-9) { A.p.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]); A.n.push(0, 1, 0, 0, 1, 0, 0, 1, 0); A.c.push(c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]); A.u.push(0, 0, 1, 0, 1, 1); return; }
  q(A, p0, p1, p2, p3, nx / L, ny / L, nz / L, c);
}
function tri(A, p0, p1, p2, c) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
  const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  const L = Math.hypot(nx, ny, nz); if (L > 1e-9) { nx /= L; ny /= L; nz /= L; } else { nx = 0; ny = 1; nz = 0; }
  A.p.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
  A.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  A.c.push(c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]);
  A.u.push(0, 0, 1, 0, 0.5, 1);
}
// axis-aligned solid: centred at (cx,cz), from y0 up h; top + 4 sides
function boxT(A, cx, y0, cz, w, h, d, c) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  q(A, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], 0, 1, 0, c);
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, c);
  q(A, [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x1, y1, z0], 0, 0, -1, c);
  q(A, [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
// vertical cylinder / cone (rTop=0), radial normals, optional top cap
function cyl(A, cx, y0, cz, r, h, c, seg = 8, rTop = null) {
  const rt = rTop == null ? r : rTop;
  const step = Math.PI * 2 / seg;
  for (let i = 0; i < seg; i++) {
    const a0 = i * step, a1 = a0 + step, am = a0 + step / 2;
    q(A, [cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r],
      [cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r],
      [cx + Math.cos(a1) * rt, y0 + h, cz + Math.sin(a1) * rt],
      [cx + Math.cos(a0) * rt, y0 + h, cz + Math.sin(a0) * rt],
      Math.cos(am), 0, Math.sin(am), c);
  }
  if (rt > 0.02) {
    for (let i = 0; i < seg; i++) {
      const a0 = i * step, a1 = a0 + step;
      tri(A, [cx, y0 + h, cz], [cx + Math.cos(a1) * rt, y0 + h, cz + Math.sin(a1) * rt], [cx + Math.cos(a0) * rt, y0 + h, cz + Math.sin(a0) * rt], c);
    }
  }
}
// Turned-timber segment helper: stacked bulge/ring/shaft profile for a post
function turnedPost(A, cx, y0, cz, r, h, c) {
  cyl(A, cx, y0, cz, r * 1.25, h * 0.10, c, 8);            // plinth band
  cyl(A, cx, y0 + h * 0.10, cz, r * 1.4, h * 0.14, c, 8, r * 1.1); // bulge
  cyl(A, cx, y0 + h * 0.24, cz, r * 0.85, h * 0.52, c, 8); // shaft
  cyl(A, cx, y0 + h * 0.76, cz, r * 1.15, h * 0.08, c, 8); // ring
  cyl(A, cx, y0 + h * 0.84, cz, r, h * 0.16, c, 8, r * 1.2); // capital
}
// Curved hip/pyramid roof "cong vút": eave rect (w x d) at y0 rising h to a
// ridge (rl = ridge fraction of w, 0 = pyramid). Concave slope y(v)=y0+h*v^1.8
// (steep near ridge, flattening to eave); eave corners kick up
// lift*|2u-1|^3, fading up-slope as (1-t)^1.6. Corner quads = dark ridge
// tile; eave band slightly darker (tile drip edge). NU x NV grid per slope.
function roofCurve(A, cx, y0, cz, w, d, h, c, lift, rl) {
  const NU = 8, NV = 4, p = 1.8;
  const hw = w / 2, hd = d / 2, y1 = y0 + h;
  const half = (rl == null ? 0 : rl) * w / 2;
  const T = (sx) => [cx + sx * half, y1, cz];
  const slopes = [
    [[cx - hw, y0, cz + hd], [cx + hw, y0, cz + hd], T(-1), T(1)], // S (+Z)
    [[cx + hw, y0, cz + hd], [cx + hw, y0, cz - hd], T(1), T(1)],  // E
    [[cx + hw, y0, cz - hd], [cx - hw, y0, cz - hd], T(-1), T(1)], // N
    [[cx - hw, y0, cz - hd], [cx - hw, y0, cz + hd], T(-1), T(-1)],// W
  ];
  for (const s of slopes) {
    let prev = null;
    for (let v = 0; v <= NV; v++) {
      const t = Math.pow(v / NV, p);
      const row = [];
      for (let u = 0; u <= NU; u++) {
        const uu = u / NU;
        const kick = lift * Math.pow(Math.abs(2 * uu - 1), 3);
        const ex = s[0][0] + (s[1][0] - s[0][0]) * uu;
        const ez = s[0][2] + (s[1][2] - s[0][2]) * uu;
        const tx = s[2][0] + (s[3][0] - s[2][0]) * uu;
        const tz = s[2][2] + (s[3][2] - s[2][2]) * uu;
        const x = ex + (tx - ex) * t;
        const z = ez + (tz - ez) * t;
        const y = y0 + (y1 - y0) * t + kick * Math.pow(1 - t, 1.6);
        row.push([x, y, z]);
      }
      if (prev) {
        for (let u = 0; u < NU; u++) {
          const corner = (u === 0 || u === NU - 1);
          const col = corner ? C.tileDk : (v === 0 ? shade(c, 0.82) : c);
          qN(A, row[u], row[u + 1], prev[u + 1], prev[u], col);
        }
      }
      prev = row;
    }
  }
  if (half > 0.05) boxT(A, cx, y1 - 0.10, cz, 2 * half + 0.5, 0.32, 0.42, C.tileDk); // ridge cap
}

// GH12: single-tier gable roof (mái hồi tiền phong) — ridge along Z so the
// bargeboard gable + medallion face front/back like photos GF/044-046 +
// thamkhao/1; concave slopes (v^1.8), eave-corner kick, end-slope fans,
// stone bargeboard triangle + two-ring octagon medallion, dragon-head finials.
function roofGable(A, y0, hw, hd, rz, h, c) {
  const NU = 6, NV = 3, p = 1.8, y1 = y0 + h, lift = 0.5;
  for (const sx of [1, -1]) {                                  // main slopes +/-X
    let prev = null;
    for (let v = 0; v <= NV; v++) {
      const t = Math.pow(v / NV, p);
      const row = [];
      for (let u = 0; u <= NU; u++) {
        const uu = u / NU;
        const kick = lift * Math.pow(Math.abs(2 * uu - 1), 3) * Math.pow(1 - t, 1.6);
        const ex = sx * hw, ez = -hd + 2 * hd * uu;
        const tx = 0, tz = -rz + 2 * rz * uu;
        row.push([ex + (tx - ex) * t, y0 + (y1 - y0) * t + kick, ez + (tz - ez) * t]);
      }
      if (prev) for (let u = 0; u < NU; u++) {
        const corner = (u === 0 || u === NU - 1);
        qN(A, row[u], row[u + 1], prev[u + 1], prev[u], corner ? C.tileDk : (v === 0 ? shade(c, 0.82) : c));
      }
      prev = row;
    }
  }
  for (const sz of [1, -1]) {                                  // end slopes (ridge end -> end eave)
    const R = [0, y1, sz * rz];
    const E = (x, y) => [x, y, sz * hd];
    tri(A, R, E(-hw, y0 + lift), E(-hw * 0.45, y0 + 0.10));
    tri(A, R, E(-hw * 0.45, y0 + 0.10), E(0, y0 + 0.06));
    tri(A, R, E(0, y0 + 0.06), E(hw * 0.45, y0 + 0.10));
    tri(A, R, E(hw * 0.45, y0 + 0.10), E(hw, y0 + lift));
  }
  for (const sz of [1, -1]) {                                  // bargeboard gable + medallion
    const zg = sz * (hd - 0.15), B0 = [-1.6, y0 + 0.55, zg], B1 = [1.6, y0 + 0.55, zg], AP = [0, y1 + 0.30, zg];
    q(A, B0, B1, AP, B0, 0, 0, sz, C.stone);
    q(A, [B0[0], B0[1], zg - sz * 0.10], [B1[0], B1[1], zg - sz * 0.10], [AP[0], AP[1], zg - sz * 0.10], [AP[0], AP[1], zg - sz * 0.10], 0, 0, -sz, C.stoneDk);
    const my = y0 + 1.15, mz = zg + sz * 0.06;
    for (let k = 0; k < 8; k++) {
      const a0 = k * Math.PI / 4, a1 = (k + 1) * Math.PI / 4;
      tri(A, [0, my, mz], [Math.cos(a0) * 0.34, my + Math.sin(a0) * 0.34, mz], [Math.cos(a1) * 0.34, my + Math.sin(a1) * 0.34, mz], C.stone);
      tri(A, [0, my, mz + sz * 0.03], [Math.cos(a0) * 0.24, my + Math.sin(a0) * 0.24, mz + sz * 0.03], [Math.cos(a1) * 0.24, my + Math.sin(a1) * 0.24, mz + sz * 0.03], C.dark);
    }
    dragonHead(A, 0, y1 + 0.22, zg, 0.8, sz);                  // gable apex finial
  }
  for (const sx of [1, -1]) for (const sz of [1, -1])          // eave-corner dragon heads
    dragonHead(A, sx * hw, y0 + lift - 0.10, sz * hd, 0.7, sz);
  boxT(A, 0, y1 - 0.08, 0, 0.42, 0.30, 2 * rz + 0.5, C.tileDk); // ridge cap (along Z)
}

// ---------------- feature builders -----------------------------------------
// Stone dragon head at the stair-parapet foot (long môn) — abstract skull +
// gold snout + horns; no real motif/text (no real people/brands rule).
function dragonHead(A, x, y, z, s, dir) {
  boxT(A, x, y, z, 0.30 * s, 0.34 * s, 0.44 * s, C.stone);
  boxT(A, x, y + 0.08 * s, z + dir * 0.30 * s, 0.16 * s, 0.14 * s, 0.20 * s, C.gold);
  boxT(A, x - 0.10 * s, y + 0.34 * s, z - dir * 0.08 * s, 0.06 * s, 0.18 * s, 0.06 * s, C.stoneDk);
  boxT(A, x + 0.10 * s, y + 0.34 * s, z - dir * 0.08 * s, 0.06 * s, 0.18 * s, 0.06 * s, C.stoneDk);
}
// Couplet plaque (câu đối) on a front column, facing +Z: dark-wood board +
// gold frame + 4 abstract gold "character" blocks (no real text).
function couplet(A, x, yTop, z) {
  boxT(A, x, yTop - 1.78, z, 0.40, 1.78, 0.05, C.gold);
  boxT(A, x, yTop - 1.72, z + 0.02, 0.32, 1.66, 0.06, C.woodDk);
  for (let i = 0; i < 4; i++) boxT(A, x, yTop - 0.42 - i * 0.38, z + 0.06, 0.15, 0.15, 0.03, C.gold);
}
// Layered-cone tree (improved greenery): trunk + 3 leaf cones, 2 greens.
function tree(A, x, z, s) {
  cyl(A, x, 0, z, 0.16 * s, 1.15 * s, C.trunk, 6, 0.13 * s);
  cyl(A, x, 1.0 * s, z, 1.05 * s, 1.5 * s, C.leafA, 7, 0);
  cyl(A, x, 2.05 * s, z, 0.85 * s, 1.35 * s, C.leafB, 7, 0);
  cyl(A, x, 2.95 * s, z, 0.60 * s, 1.15 * s, C.leafA, 7, 0);
}
// Brick precinct wall run with dark tile cap.
function wallRun(A, cx, cz, w, d, h) {
  boxT(A, cx, 0, cz, w, h, d, C.brick);
  boxT(A, cx, h, cz, w + 0.3, 0.28, d + 0.5, C.tileDk);
}
// Three-bay brick tam quan with curved tile roof (front = +Z).
function tamQuan(A, cx, cz) {
  const w = 7.6, d = 1.5, h = 3.4;
  boxT(A, cx, 0, cz, w, h, d, C.brick);
  for (const s of [1, -1]) {
    const zf = cz + s * (d / 2 + 0.02);
    for (const ax of [-2.4, 0, 2.4]) {
      const ah = ax === 0 ? 2.5 : 2.1;
      q(A, [cx + ax - 0.85, 0, zf], [cx + ax + 0.85, 0, zf], [cx + ax + 0.85, ah, zf], [cx + ax - 0.85, ah, zf], 0, 0, s, C.dark);
    }
  }
  roofCurve(A, cx, h, cz, w + 1.8, d + 2.6, 1.6, C.tileRed, 0.3, 0.55);
}

let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness:0.02, side: THREE.DoubleSide });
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
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    // ---- lotus pond 24 x 24 (Liên Hoa Đài): water, stone rim, lotus ----
    boxT(A, 0, 0.0, 0, 24, 0.10, 24, C.water);
    for (const s of [1, -1]) {
      boxT(A, 0, 0, s * 12.35, 25.4, 0.55, 0.7, C.stone);
      boxT(A, s * 12.35, 0, 0, 0.7, 0.55, 24, C.stone);
    }
    const pads = [[-8.5, 6.5], [-6, 9], [7.5, -8], [9, 5], [-9.5, -7], [5.5, 9.5], [-4.5, -9.5], [8.5, 9], [-9, 1], [6.5, -4]];
    for (const [px, pz] of pads) cyl(A, px, 0.10, pz, 0.42, 0.04, C.lotus, 7);
    for (const [px, pz] of [[-6, 9], [8.5, 9], [-9.5, -7]]) boxT(A, px + 0.2, 0.14, pz - 0.2, 0.22, 0.16, 0.22, C.lotusFl);
    // ---- the single stone pillar + plinth ("một cột") ----
    boxT(A, 0, 0.10, 0, 2.3, 0.5, 2.3, C.stoneDk);
    cyl(A, 0, 0.60, 0, 0.85, 1.4, C.stone, 10, 0.75);
    cyl(A, 0, 2.00, 0, 0.72, 1.25, C.stoneDk, 10, 0.66);
    // ---- platform slab + dark-wood shrine railing (GH12: photos GF/044-046 +
    // thamkhao/1 — pavilion railing is dark timber; white/teal stays on pond rim) ----
    boxT(A, 0, 3.25, 0, 4.6, 0.35, 4.6, C.stone);
    const BP = 3.60;
    const posts = [];
    for (const t of [-2.3, -1.15, 0, 1.15, 2.3]) { posts.push([t, 2.3]); posts.push([t, -2.3]); }
    posts.push([2.3, -1.15], [2.3, 1.15], [-2.3, -1.15], [-2.3, 1.15]);
    for (const [px, pz] of posts) {
      if (pz === 2.3 && px === 0) continue; // stair opening on +Z
      boxT(A, px, BP, pz, 0.09, 0.72, 0.09, C.woodDk);
    }
    for (const s of [1, -1]) { // rails + dark panels, +Z split for the stair
      if (s === 1) {
        for (const sx of [1, -1]) {
          boxT(A, sx * 1.55, BP + 0.62, 2.3, 1.5, 0.09, 0.13, C.woodDk);
          boxT(A, sx * 1.55, BP + 0.12, 2.3, 1.3, 0.44, 0.05, C.dark);
        }
      } else {
        boxT(A, 0, BP + 0.62, -2.3, 4.6, 0.09, 0.13, C.woodDk);
        boxT(A, 0, BP + 0.12, -2.3, 4.3, 0.44, 0.05, C.dark);
      }
      boxT(A, s * 2.3, BP + 0.62, 0, 0.13, 0.09, 4.6, C.woodDk);
      boxT(A, s * 2.3, BP + 0.12, 0, 0.05, 0.44, 4.3, C.dark);
    }
    // ---- steep stair (10 steps) + stepped white parapets ----
    for (let i = 0; i < 10; i++) {
      const yTop = 3.60 - i * 0.29;
      const zc = 2.5 + i * 0.39 + 0.195;
      boxT(A, 0, 0.40, zc, 1.7, yTop - 0.40, 0.39, C.stone);
      for (const sx of [1, -1]) boxT(A, sx * 0.94, yTop - 0.29, zc, 0.18, 1.04, 0.39, C.white);
    }
    dragonHead(A, -0.94, 0.70, 6.62, 1.0, 1);
    dragonHead(A, 0.94, 0.70, 6.62, 1.0, 1);
    // ---- landing (đài) + bridge to shore + shore platform ----
    boxT(A, 0, 0.35, 7.3, 3.6, 0.35, 2.2, C.stone);
    for (const sx of [1, -1]) boxT(A, sx * 1.4, 0.05, 7.3, 0.4, 0.35, 0.4, C.stoneDk);
    boxT(A, 0, 0.48, 10.2, 2.0, 0.22, 4.0, C.stone);
    for (const sx of [1, -1]) boxT(A, sx * 1.0, 0.70, 10.2, 0.10, 0.45, 4.0, C.white);
    for (const pz of [9.0, 10.4, 11.8]) for (const sx of [1, -1]) boxT(A, sx * 0.7, 0.05, pz, 0.3, 0.45, 0.3, C.stoneDk);
    boxT(A, 0, 0, 13.9, 7.5, 0.70, 3.8, C.stoneDk);
    // ---- precinct: brick walls (S leaves the axis gap) + tam quan ----
    wallRun(A, 0, -14, 28.6, 0.6, 1.8);
    wallRun(A, -14, 0, 0.6, 28.6, 1.8);
    wallRun(A, 14, 0, 0.6, 28.6, 1.8);
    wallRun(A, -8.7, 14, 10.6, 0.6, 1.8);
    wallRun(A, 8.7, 14, 10.6, 0.6, 1.8);
    tamQuan(A, 0, 17.6);
    // ---- GH12: dark X-braces pillar -> platform underside (GF/044-046 +
    // thamkhao/1: "giáng chéo chữ X" tối màu); anchored on the pillar axis so
    // GH11's pillar rebuild keeps them attached. q() quads (boxT is axis-aligned) ----
    for (const s of [1, -1]) for (const off of [0.10, -0.10]) {
      q(A, [s * 0.55, 2.10, off], [s * 1.75, 3.25, off], [s * 1.75, 3.05, off], [s * 0.55, 1.90, off], 0, 0, 1, C.woodBlk);
      q(A, [off, 2.10, s * 0.55], [off, 3.25, s * 1.75], [off, 3.05, s * 1.75], [off, 1.90, s * 0.55], 1, 0, 0, C.woodBlk);
    }
    // ---- wooden pavilion: 4 turned columns (cột gỗ) ----
    for (const sx of [1, -1]) for (const sz of [1, -1])
      turnedPost(A, sx * 1.5, 3.60, sz * 1.5, 0.13, 2.45, C.woodBlk);
    // ---- beam system (dầm con tiện): khan + architrave + brackets ----
    for (const s of [1, -1]) {
      boxT(A, 0, 5.83, s * 1.5, 3.34, 0.22, 0.16, C.woodDk);
      boxT(A, s * 1.5, 5.83, 0, 0.16, 0.22, 3.34, C.woodDk);
      boxT(A, 0, 5.45, s * 1.5, 3.2, 0.15, 0.12, C.woodDk);
      boxT(A, s * 1.5, 5.45, 0, 0.12, 0.15, 3.2, C.woodDk);
    }
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      boxT(A, sx * 1.5, 5.60, sz * 1.5, 0.32, 0.10, 0.32, C.woodDk);
      boxT(A, sx * 1.5, 5.70, sz * 1.5, 0.52, 0.09, 0.14, C.woodDk);
      boxT(A, sx * 1.5, 5.70, sz * 1.5, 0.14, 0.09, 0.52, C.woodDk);
    }
    // turned struts (con tiện) under the eave overhang, 8 positions
    for (const [ux, uz] of [[1.4, 2.15], [-1.4, 2.15], [1.4, -2.15], [-1.4, -2.15], [2.15, 1.4], [-2.15, 1.4], [2.15, -1.4], [-2.15, -1.4]]) {
      cyl(A, ux, 5.60, uz, 0.06, 0.24, C.woodDk, 6, 0.05);
      cyl(A, ux, 5.84, uz, 0.075, 0.06, C.woodMd, 6);
      cyl(A, ux, 5.90, uz, 0.055, 0.05, C.woodDk, 6, 0.04);
    }
    // soffit board (near-black underside, GH12) + couplet plaques on the front columns
    boxT(A, 0, 5.95, 0, 5.2, 0.08, 5.2, C.woodBlk);
    couplet(A, -1.5, 5.40, 1.68);
    couplet(A, 1.5, 5.40, 1.68);
    // ---- GH12: single-tier gable tile roof (mái hồi tiền phong) — replaces the
    // two-tier red roofCurve + clerestory; ridge along Z so gable + medallion
    // face front/back per GF/044-046 + thamkhao/1 ----
    roofGable(A, 6.03, 2.9, 3.1, 1.15, 2.05, C.tileBrn);
    cyl(A, 0, 8.28, 0, 0.14, 0.18, C.gold, 8);
    cyl(A, 0, 8.46, 0, 0.10, 0.30, C.gold, 8, 0.04);
    cyl(A, 0, 8.76, 0, 0.045, 0.22, C.gold, 6, 0);
    // garlands/banners under the front gable eave (GF/044 + thamkhao/1)
    for (let i = -2; i <= 2; i++) boxT(A, i * 0.55, 5.55, 2.55, 0.10, 0.35, 0.10, i % 2 ? C.lotusFl : C.gold);
    // ---- greenery: tree ring outside the precinct walls ----
    const trees = [[-16.5, -16.5, 1.2], [-16.5, -6, 1.0], [-16.5, 16.5, 1.05], [16.5, -16.5, 1.1], [16.5, 6, 1.25], [16.5, 16.5, 1.0], [0, -16.8, 1.1], [-8, -16.6, 0.95], [8, -16.6, 1.05], [-8.5, 19, 1.0], [8.5, 19, 1.2], [0, 20, 0.9]];
    for (const [tx, tz, ts] of trees) tree(A, tx, tz, ts);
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