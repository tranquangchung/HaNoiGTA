// mua_roi.js — L20: Nhà hát Múa rối nước Thăng Long (Thăng Long water-puppet
// theatre), hand-built landmark_x file for ?map=osm. A traditional theatre:
// cream-plaster hall with red lacquer cornice/columns under a dark tiled
// hipped roof (ridge ornaments at the ends), a lower stage-annex wing at the
// back-left, a gable-roofed side wing, a red-and-gold entry facade with porch
// canopy + stone steps + lanterns, and a small reflecting pond at the entry
// (water-puppet theme; survey A2 "optionally the small pond/stage front").
//
// LOCAL COORDS (landmarks_x contract): origin = registry footprint centre,
// +Z = front, Y up, ground y=0, metres. Canon OSM ring (assets/osm/landmarks.
// json items.muaRoi, kind=yes, 12-pt ring, (C) OpenStreetMap contributors,
// ODbL): 31.1 x 25.0 m world bbox, centre (98.75,-321.3) == lead ruling
// (99,-321) BACKLOG.md:91; inside the map limit (x -4936..1818, z -5109..2079).
// Ring local shape (axes: +X = ring long edge A(88.5,-308.8)->B(114.3,-319.6)
// ESE, +Z = its NNE normal): main band X[-14.3,13.7] x Z[-7.8,7.6], plus a
// SW panel to Z=-11.5 (stage annex) and a W bulge to X=-16.9 (side wing).
// ry=0.396 aligns the model with that frame; the +Z entry facade faces the
// NNE road corridor (secondary/tertiary ~25-30 m north; nearest ring-edge
// road ~11-12 m at the NW corner). Porch slab/steps/pond overhang the ring
// north edge by <=2.8 m — structural overhang, keangnam_landmark_72 precedent
// (index.js header note); META width/depth = measured solid-massing span
// (X[-16.9,13.95]=30.9, Z[-11.75,7.7]=19.5), height = ridge ornaments 11.1.
// EXISTS verdict (ngo-hanoi3 handoff, re-verified 2026-12-11): no
// landmarks_x/mua_roi.js, no ENTRIES entry, no builder in landmarks.js/2.js,
// no patches/L20.patch; lookup.js PLACE_IDS muaRoi:'mua_roi' already wired;
// disambiguation: 'mua_roi' has 0 hits elsewhere in src. MERGE FLAG for
// landmarks30c: survey WAVE6_LANDMARK_CANDIDATES.md A2 lists "MODELLED/HIDE
// add" — 'muaRoi' is NOT in landmarks.js MODELLED (L19/dongHo also absent;
// out of scope here per WAVE 6 ruling "NEW FILE"), so a tile box stub under
// the ring may still draw until that one-word add lands. One vertex-coloured
// BufferGeometry, never throws.
export const META = {
  id: 'mua_roi',
  name: 'Nhà hát Múa rối nước Thăng Long',
  x: 98.75, z: -321.3, ry: 0.396,
  width: 30.9, depth: 19.5, height: 11.1,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  stone: [0.55, 0.53, 0.49], wall: [0.82, 0.74, 0.60], cream: [0.88, 0.84, 0.74],
  red: [0.52, 0.15, 0.11], wood: [0.30, 0.18, 0.10], dark: [0.12, 0.10, 0.09],
  tile: [0.27, 0.27, 0.28], tileDk: [0.18, 0.18, 0.19], gold: [0.78, 0.62, 0.24],
  water: [0.16, 0.30, 0.34],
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
// axis-aligned solid: centred (cx,cz), from y0 up h; top + 4 sides (no bottom)
function boxT(A, cx, y0, cz, w, h, d, c) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  q(A, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], 0, 1, 0, c);
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, c);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, c);
  q(A, [x1, y0, z1], [x1, y0, z0], [x0, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
// hipped roof, ridge along X: eave rect (w+2ov) x (d+2ov) at y0, ridge y0+rh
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
// gabled roof, ridge along Z (narrow N-S blocks): slopes cT, gable ends cW
function gableZ(A, cx, y0, cz, w, d, rh, ov, cT, cW) {
  const x0 = cx - w / 2 - ov, x1 = cx + w / 2 + ov, z0 = cz - d / 2 - ov, z1 = cz + d / 2 + ov;
  const yr = y0 + rh;
  const L = Math.hypot(x1 - cx, rh) || 1, nx = (x1 - cx) / L, ny = rh / L;
  q(A, [x1, y0, z0], [x1, y0, z1], [cx, yr, z1], [cx, yr, z0], nx, ny, 0, cT);
  q(A, [x0, y0, z1], [x0, y0, z0], [cx, yr, z0], [cx, yr, z1], -nx, ny, 0, cT);
  tri(A, [x0, y0, z1], [x1, y0, z1], [cx, yr, z1], 0, 0, 1, cW);
  tri(A, [x1, y0, z0], [x0, y0, z0], [cx, yr, z0], 0, 0, -1, cW);
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    const FZ = 7.03, BR = -7.03, EX = 13.28, WX = -16.63;

    // ---- plinths / porch slab / steps ----
    boxT(A, 0, 0, 0, 28.0, 0.45, 15.4, C.stone);        // main hall
    boxT(A, -3.25, 0, -9.15, 17.0, 0.45, 5.0, C.stone); // stage annex
    boxT(A, -14.9, 0, 0.15, 4.0, 0.45, 9.0, C.stone);   // side wing
    boxT(A, 0, 0, 8.3, 7.2, 0.45, 2.8, C.stone);        // porch slab
    boxT(A, 0, 0, 10.0, 4.4, 0.22, 0.7, C.stone);       // entry step

    // ---- main hall: walls, bands, cornice, hipped tile roof ----
    boxT(A, 0, 0.45, 0, 26.5, 6.05, 14.0, C.wall);
    boxT(A, 0, 6.28, 0, 26.7, 0.14, 14.2, C.gold);
    boxT(A, 0, 6.5, 0, 27.0, 0.35, 14.5, C.red);
    hip(A, 0, 6.85, 0, 26.5, 14.0, 3.4, 0.75, 0.7, C.tile);
    boxT(A, 0, 10.19, 0, 21.5, 0.28, 0.55, C.tileDk);          // ridge cap
    for (const sx of [-1, 1]) boxT(A, sx * 10.3, 10.25, 0, 0.5, 0.85, 0.6, C.gold); // ridge-end ornaments (on ridge ends ±10.46)

    // ---- stage annex (SW panel): walls, cornice, low hip, south windows ----
    boxT(A, -3.25, 0.45, -9.15, 16.5, 4.05, 4.5, C.wall);
    boxT(A, -3.25, 4.5, -9.15, 16.9, 0.28, 4.9, C.red);
    hip(A, -3.25, 4.78, -9.15, 16.5, 4.5, 1.5, 0.55, 0.35, C.tile);
    const AZ = -11.42; // annex south face -11.4 + 0.02 standoff
    for (const cx of [-8.5, -3.25, 2.0]) {
      q(A, [cx - 0.65, 1.5, AZ], [cx + 0.65, 1.5, AZ], [cx + 0.65, 3.1, AZ], [cx - 0.65, 3.1, AZ], 0, 0, -1, C.dark);
      q(A, [cx - 0.775, 1.35, AZ], [cx + 0.775, 1.35, AZ], [cx + 0.775, 1.5, AZ], [cx - 0.775, 1.5, AZ], 0, 0, -1, C.cream);
      q(A, [cx - 0.775, 3.1, AZ], [cx + 0.775, 3.1, AZ], [cx + 0.775, 3.25, AZ], [cx - 0.775, 3.25, AZ], 0, 0, -1, C.cream);
    }

    // ---- side wing (W bulge): walls, cornice, Z-ridge gable, west windows ----
    boxT(A, -14.8, 0.45, 0.15, 3.6, 3.55, 8.5, C.wall);
    boxT(A, -14.8, 4.0, 0.15, 3.9, 0.25, 8.8, C.red);
    gableZ(A, -14.8, 4.25, 0.15, 3.6, 8.5, 1.5, 0.25, C.tile, C.wall);
    boxT(A, -14.8, 5.69, 0.15, 0.42, 0.24, 9.1, C.tileDk);
    for (const cz of [-2.2, 2.2]) {
      q(A, [WX, 1.4, cz - 0.6], [WX, 1.4, cz + 0.6], [WX, 2.9, cz + 0.6], [WX, 2.9, cz - 0.6], -1, 0, 0, C.dark);
      q(A, [WX, 1.24, cz - 0.72], [WX, 1.24, cz + 0.72], [WX, 1.4, cz + 0.72], [WX, 1.4, cz - 0.72], -1, 0, 0, C.cream);
      q(A, [WX, 2.9, cz - 0.72], [WX, 2.9, cz + 0.72], [WX, 3.06, cz + 0.72], [WX, 3.06, cz - 0.72], -1, 0, 0, C.cream);
    }

    // ---- front facade (+Z): entry portal, sign, canopy, columns, windows ----
    for (const sx of [-1, 1])
      q(A, [sx * 2.05 - 0.25, 0.45, FZ], [sx * 2.05 + 0.25, 0.45, FZ], [sx * 2.05 + 0.25, 3.75, FZ], [sx * 2.05 - 0.25, 3.75, FZ], 0, 0, 1, C.red); // pilasters
    q(A, [-2.55, 3.75, FZ], [2.55, 3.75, FZ], [2.55, 4.15, FZ], [-2.55, 4.15, FZ], 0, 0, 1, C.red); // header
    q(A, [-1.7, 0.45, FZ], [1.7, 0.45, FZ], [1.7, 3.55, FZ], [-1.7, 3.55, FZ], 0, 0, 1, C.dark);   // doors
    q(A, [-1.7, 3.55, FZ], [1.7, 3.55, FZ], [1.7, 3.75, FZ], [-1.7, 3.75, FZ], 0, 0, 1, C.wood);   // transom
    for (const sx of [-1, 1])
      q(A, [sx * 0.3 - 0.05, 1.85, FZ + 0.01], [sx * 0.3 + 0.05, 1.85, FZ + 0.01], [sx * 0.3 + 0.05, 2.15, FZ + 0.01], [sx * 0.3 - 0.05, 2.15, FZ + 0.01], 0, 0, 1, C.gold); // pulls
    q(A, [-4.6, 4.45, FZ], [4.6, 4.45, FZ], [4.6, 5.45, FZ], [-4.6, 5.45, FZ], 0, 0, 1, C.red);    // sign board
    q(A, [-4.0, 4.7, FZ + 0.02], [4.0, 4.7, FZ + 0.02], [4.0, 5.2, FZ + 0.02], [-4.0, 5.2, FZ + 0.02], 0, 0, 1, C.gold); // gold lettering band
    boxT(A, 0, 3.95, 8.1, 6.4, 0.22, 2.6, C.tile);          // porch canopy
    boxT(A, 0, 3.83, 9.32, 6.5, 0.34, 0.16, C.red);         // canopy fascia
    for (const sx of [-1, 1]) boxT(A, sx * 2.9, 0.45, 9.0, 0.36, 3.5, 0.36, C.red); // canopy columns
    for (const cx of [-9.6, -5.6, 5.6, 9.6]) {              // ground + upper windows
      q(A, [cx - 0.75, 1.3, FZ], [cx + 0.75, 1.3, FZ], [cx + 0.75, 3.1, FZ], [cx - 0.75, 3.1, FZ], 0, 0, 1, C.dark);
      q(A, [cx - 0.875, 1.14, FZ], [cx + 0.875, 1.14, FZ], [cx + 0.875, 1.3, FZ], [cx - 0.875, 1.3, FZ], 0, 0, 1, C.cream);
      q(A, [cx - 0.875, 3.1, FZ], [cx + 0.875, 3.1, FZ], [cx + 0.875, 3.26, FZ], [cx - 0.875, 3.26, FZ], 0, 0, 1, C.cream);
      q(A, [cx - 0.65, 4.35, FZ], [cx + 0.65, 4.35, FZ], [cx + 0.65, 5.75, FZ], [cx - 0.65, 5.75, FZ], 0, 0, 1, C.dark);
      q(A, [cx - 0.775, 5.75, FZ], [cx + 0.775, 5.75, FZ], [cx + 0.775, 5.91, FZ], [cx - 0.775, 5.91, FZ], 0, 0, 1, C.cream);
      for (const sx of [-1, 1])
        q(A, [cx + sx * 0.81 - 0.16, 4.35, FZ], [cx + sx * 0.81 + 0.16, 4.35, FZ], [cx + sx * 0.81 + 0.16, 5.75, FZ], [cx + sx * 0.81 - 0.16, 5.75, FZ], 0, 0, 1, C.red); // shutters
    }
    for (const sx of [-1, 1]) {                             // puppet-motif relief panels
      q(A, [sx * 3.7 - 0.475, 1.3, FZ], [sx * 3.7 + 0.475, 1.3, FZ], [sx * 3.7 + 0.475, 3.15, FZ], [sx * 3.7 - 0.475, 3.15, FZ], 0, 0, 1, C.wood);
      q(A, [sx * 3.7 - 0.225, 2.0, FZ + 0.01], [sx * 3.7 + 0.225, 2.0, FZ + 0.01], [sx * 3.7 + 0.225, 2.45, FZ + 0.01], [sx * 3.7 - 0.225, 2.45, FZ + 0.01], 0, 0, 1, C.gold);
    }
    for (const sx of [-1, 1]) {                             // stone lanterns flanking the step
      boxT(A, sx * 4.2, 0, 9.9, 0.3, 1.1, 0.3, C.stone);
      boxT(A, sx * 4.2, 1.1, 9.9, 0.55, 0.18, 0.55, C.stone);
      boxT(A, sx * 4.2, 1.28, 9.9, 0.4, 0.35, 0.4, C.gold);
      boxT(A, sx * 4.2, 1.63, 9.9, 0.6, 0.14, 0.6, C.tileDk);
    }

    // ---- back wall (-Z): upper windows east of the annex ----
    for (const cx of [7.0, 10.5]) {
      q(A, [cx - 0.65, 1.5, BR], [cx + 0.65, 1.5, BR], [cx + 0.65, 3.3, BR], [cx - 0.65, 3.3, BR], 0, 0, -1, C.dark);
      q(A, [cx - 0.775, 1.34, BR], [cx + 0.775, 1.34, BR], [cx + 0.775, 1.5, BR], [cx - 0.775, 1.5, BR], 0, 0, -1, C.cream);
      q(A, [cx - 0.775, 3.3, BR], [cx + 0.775, 3.3, BR], [cx + 0.775, 3.46, BR], [cx - 0.775, 3.46, BR], 0, 0, -1, C.cream);
      q(A, [cx - 0.65, 4.3, BR], [cx + 0.65, 4.3, BR], [cx + 0.65, 5.7, BR], [cx - 0.65, 5.7, BR], 0, 0, -1, C.dark);
      q(A, [cx - 0.775, 5.7, BR], [cx + 0.775, 5.7, BR], [cx + 0.775, 5.86, BR], [cx - 0.775, 5.86, BR], 0, 0, -1, C.cream);
    }

    // ---- east end (+X): three bays, two floors ----
    for (const cz of [-4.5, 0, 4.5]) {
      q(A, [EX, 1.3, cz - 0.7], [EX, 1.3, cz + 0.7], [EX, 3.1, cz + 0.7], [EX, 3.1, cz - 0.7], 1, 0, 0, C.dark);
      q(A, [EX, 1.14, cz - 0.825], [EX, 1.14, cz + 0.825], [EX, 1.3, cz + 0.825], [EX, 1.3, cz - 0.825], 1, 0, 0, C.cream);
      q(A, [EX, 3.1, cz - 0.825], [EX, 3.1, cz + 0.825], [EX, 3.26, cz + 0.825], [EX, 3.26, cz - 0.825], 1, 0, 0, C.cream);
      q(A, [EX, 4.3, cz - 0.6], [EX, 4.3, cz + 0.6], [EX, 5.7, cz + 0.6], [EX, 5.7, cz - 0.6], 1, 0, 0, C.dark);
      q(A, [EX, 5.7, cz - 0.72], [EX, 5.7, cz + 0.72], [EX, 5.86, cz + 0.72], [EX, 5.86, cz - 0.72], 1, 0, 0, C.cream);
    }

    // ---- entry pond (water-puppet theme; overhangs the ring N edge) ----
    boxT(A, 7.3, 0, 8.02, 5.0, 0.5, 0.25, C.stone);
    boxT(A, 7.3, 0, 10.28, 5.0, 0.5, 0.25, C.stone);
    boxT(A, 4.92, 0, 9.15, 0.25, 0.5, 2.0, C.stone);
    boxT(A, 9.68, 0, 9.15, 0.25, 0.5, 2.0, C.stone);
    q(A, [5.05, 0.42, 8.15], [9.55, 0.42, 8.15], [9.55, 0.42, 10.15], [5.05, 0.42, 10.15], 0, 1, 0, C.water);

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
