/**
 * PY05 (sl2, WAVE 28, base play-v9, 2026-12-12) — Bến xe Kim Mã (Kim Mã bus station).
 *
 * SPEC (BACKLOG.md:589): "PY05 Bus stations Kim Ma, Giap Bat, My Dinh: bays,
 * buildings, signs matched to OSM". Giáp Bát and Mỹ Đình are OUT OF BOUNDS in
 * this dataset (Giáp Bát META z=5363 > world z1=2079 and BACKLOG.md:91 parks
 * the extraction pending a user order; Mỹ Đình anchor x=-9203 < world x0=-4936
 * with no tile within 1500 m) -> this module covers KIM MÃ only. See done.txt.
 *
 * SITE — assets/osm/tiles/t_-5_-1.json (absolute coords):
 *   - one `transportation` building, 43.06 x 10.28 m, h 9.6, lv 3, ring centre
 *     (-2394.1, -368.1) = the station hall. It is drawn and collided by the
 *     tile pipeline and is deliberately NOT hidden: there is no hide hook for
 *     tile buildings (lmxHit only hides named places) and its rooftop bulkhead
 *     renders at h+2.04 m, so an enclosure shell would contradict the data.
 *   - POI `bicycle_rental` "TNGo - Bến xe Kim Mã" (-2361.4, -361.2) confirms
 *     the name. 226 m from the Nhà hát Kim Mã anchor (kim_ma_theatre) -> inside
 *     the wave's "within 400 m".
 *   - forecourt bands in the hall frame (lx = 43 m long axis, lz = perpendicular,
 *     +lz = FRONT toward the street): hall wall <= +5.14 | platform +5.55..+9.00
 *     | EXISTING footway ribbon +9.0..+10.8 kept completely clear | verge
 *     +10.8..+13.2 = 4 kerbside bays | one-way 3-lane primary arterial,
 *     centreline +18.15. Behind the hall (lz < -5.14) only 1.2 m of verge is
 *     left before the 4 m service lane, so bays are impossible on that side.
 *
 * META = the ticket/office annex, the only SOLID new mass, so the loader's
 * collider covers exactly it: 14.0 x 6.0 x 5.2 m at hall-frame lx 21.6..35.6,
 * lz -3..+3 -> world centre (-2421.4, -376.6); 3.37 m clear of the nearest
 * service asphalt, no building or POI overlap. All geometry is authored in the
 * HALL frame inside `inner` (local-X offset -28.6) so a single frame describes
 * the whole site; the loader bakes nested transforms (mergeByMaterial walks
 * group.traverse and multiplies by matrixWorld).
 *
 * DRAWS: +2 — one merged vertex-colour body mesh + one canvas-atlas sign mesh.
 * The sign mesh is `document`-guarded, so offline builds degrade to +1 (the
 * backing panels stay, text does not). Canopy, platform, bay markings and
 * furniture are non-colliding scenery above the forecourt (keangnam_landmark_72
 * / national_convention_centre "structural overhang" precedent, index.js:30-35);
 * the hall keeps its own tile collider.
 * No invented facts: no route numbers, no operator brands, no real people. Sign
 * text is limited to "BẾN XE KIM MÃ", "BẾN 1..4", "BÁN VÉ",
 * "GỬI XE MÁY".
 */

let T = null;
let _kmb = null;

export const META = {
  id: 'kim_ma_bus_station',
  name: 'Bến xe Kim Mã',
  x: -2421.4, z: -376.6, ry: 2.8392,
  width: 14.0,   // annex: hall-frame lx 21.6 .. 35.6
  depth: 6.0,    // annex: hall-frame lz -3.0 .. +3.0
  height: 5.2,   // annex wall head + parapet
  colH: 5.2,     // solid box only; canopy/platform/bays are scenery
};

// ---- hall frame anchors (world) -------------------------------------------
const HALL = { lx: 21.53, lz: 5.14, h: 9.6 };  // half-length / half-depth / height
const ANNEX = { x0: 21.6, x1: 35.6, z0: -3.0, z1: 3.0, h: 5.2 };
const ANNEX_CX = (ANNEX.x0 + ANNEX.x1) / 2;    // 28.6 -> inner-group offset
const PLAT = { z0: 5.55, z1: 9.0, y: 0.16 };
const CAN = { z0: 5.3, z1: 9.1, y0: 4.55, y1: 4.8, x: 21.5 };
const BAY = { z0: 10.9, z1: 13.1, w: 10.0, xs: [-16.5, -5.5, 5.5, 16.5] };
const FOOT = { z0: 9.0, z1: 10.8 };            // existing footway: keep clear

const C = {
  wall: [0.80, 0.76, 0.66], wall2: [0.87, 0.85, 0.79], stone: [0.57, 0.56, 0.54],
  roof: [0.32, 0.33, 0.35], glass: [0.15, 0.20, 0.24], glass2: [0.27, 0.34, 0.38],
  dark: [0.10, 0.10, 0.10], iron: [0.50, 0.52, 0.54], steel: [0.66, 0.68, 0.70],
  conc: [0.62, 0.61, 0.59], conc2: [0.50, 0.49, 0.48], white: [0.90, 0.90, 0.88],
  yel: [0.85, 0.71, 0.16], green: [0.09, 0.36, 0.25], green2: [0.13, 0.44, 0.30],
  red: [0.60, 0.16, 0.13], wood: [0.52, 0.38, 0.24], wood2: [0.40, 0.28, 0.18],
  leaf: [0.21, 0.39, 0.19], leaf2: [0.27, 0.46, 0.22], trunk: [0.34, 0.26, 0.18],
  tyre: [0.13, 0.13, 0.14], lamp: [0.94, 0.92, 0.80], blue: [0.20, 0.34, 0.55],
};

function acc() { return { p: [], n: [], c: [], u: [] }; }
function sac() { return { p: [], n: [], u: [] }; }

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
  q(A, [x1, y0, z1], [x1, y0, z0], [x0, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}

function tri(A, p0, p1, p2, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p2; p2 = t; } }
  for (const p of [p0, p1, p2]) { A.p.push(p[0], p[1], p[2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); }
  A.u.push(0, 0, 1, 0, 0.5, 1);
}

// tapered cylinder (r0 at y0 -> r1 at y0+h); caps optional. seg >= 3.
function cyl(A, x, y0, z, r0, r1, h, seg, c, capT, capB) {
  seg = Math.max(3, seg | 0);
  const pt = (i, r, y) => { const a = (i / seg) * Math.PI * 2; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; };
  for (let i = 0; i < seg; i++) {
    const a0 = pt(i, r0, y0), a1 = pt(i + 1, r0, y0), b1 = pt(i + 1, r1, y0 + h), b0 = pt(i, r1, y0 + h);
    const am = ((i + 0.5) / seg) * Math.PI * 2;
    q(A, a0, a1, b1, b0, Math.cos(am), (r0 - r1) / Math.max(h, 1e-3), Math.sin(am), c);
    if (capT && r1 > 0) tri(A, [x, y0 + h, z], b0, b1, 0, 1, 0, c);
    if (capB && r0 > 0) tri(A, [x, y0, z], a1, a0, 0, -1, 0, c);
  }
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

function finishS(THREE, A) { // sign mesh: position/normal/uv only (no color attr)
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  g.computeBoundingSphere();
  return g;
}

function kitMat(THREE) {
  if (!_kmb) _kmb = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.04, side: THREE.DoubleSide });
  return _kmb;
}

// ---- sign quads: ONE 1024x512 atlas -> ONE mesh (alphaTest keeps the ground
// numerals' transparent background discarded, so they read as road paint) ----
const AW = 1024, AH = 512;
const RU = {
  name: [0, 0, 1024, 160],
  bay: [[0, 176, 248, 120], [256, 176, 248, 120], [512, 176, 248, 120], [768, 176, 248, 120]],
  ve: [0, 312, 512, 104], xemay: [528, 312, 496, 104],
  num: [[0, 424, 96, 88], [104, 424, 96, 88], [208, 424, 96, 88], [312, 424, 96, 88]],
};
function rUV(r) { return [r[0] / AW, 1 - (r[1] + r[3]) / AH, (r[0] + r[2]) / AW, 1 - r[1] / AH]; }

function sTri(A, p0, p1, p2, nx, ny, nz, t0, t1, t2) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) {
      const tp = p1; p1 = p2; p2 = tp; const tu = t1; t1 = t2; t2 = tu;
    } }
  const ps = [p0, p1, p2], us = [t0, t1, t2];
  for (let i = 0; i < 3; i++) { A.p.push(ps[i][0], ps[i][1], ps[i][2]); A.n.push(nx, ny, nz); A.u.push(us[i][0], us[i][1]); }
}

// vertical panel, centre (cx,cy,cz), w x h, facing ry (normal = sin ry,0,cos ry)
function signV(A, cx, cy, cz, w, h, ry, r) {
  const rx = Math.cos(ry), rz = -Math.sin(ry), nx = Math.sin(ry), nz = Math.cos(ry);
  const c = (i, j) => [cx + rx * (i - 0.5) * w, cy + (j - 0.5) * h, cz + rz * (i - 0.5) * w];
  const u = rUV(r);
  const t0 = [u[0], u[1]], t1 = [u[2], u[1]], t2 = [u[2], u[3]], t3 = [u[0], u[3]];
  sTri(A, c(0, 0), c(1, 0), c(1, 1), nx, 0, nz, t0, t1, t2);
  sTri(A, c(0, 0), c(1, 1), c(0, 1), nx, 0, nz, t0, t2, t3);
}

// flat ground panel, centre (cx,cy,cz), w along X x d along Z, normal +Y.
// v grows toward +Z so the text top points away from a viewer at smaller Z.
function signH(A, cx, cy, cz, w, d, r) {
  const c = (i, j) => [cx + (i - 0.5) * w, cy, cz + (j - 0.5) * d];
  const u = rUV(r);
  const t0 = [u[0], u[1]], t1 = [u[2], u[1]], t2 = [u[2], u[3]], t3 = [u[0], u[3]];
  sTri(A, c(0, 0), c(1, 0), c(1, 1), 0, 1, 0, t0, t1, t2);
  sTri(A, c(0, 0), c(1, 1), c(0, 1), 0, 1, 0, t0, t2, t3);
}

function signTex(THREE) {
  if (typeof document === 'undefined' || !THREE.CanvasTexture) return null; // offline: plain panels
  const cv = document.createElement('canvas');
  cv.width = AW; cv.height = AH;
  const g = cv.getContext('2d');
  if (!g) return null;
  const F = (px) => '700 ' + px + 'px "DejaVu Sans", system-ui, Arial, sans-serif';
  function fit(t, maxw, px) { let s = px; g.font = F(s); while (s > 9 && g.measureText(t).width > maxw) { s -= 2; g.font = F(s); } }
  function board(r, bg, bd, txt, tc, px) {
    g.fillStyle = bg; g.fillRect(r[0], r[1], r[2], r[3]);
    g.strokeStyle = bd; g.lineWidth = Math.max(3, r[3] * 0.05);
    g.strokeRect(r[0] + g.lineWidth / 2, r[1] + g.lineWidth / 2, r[2] - g.lineWidth, r[3] - g.lineWidth);
    g.fillStyle = tc; g.textAlign = 'center'; g.textBaseline = 'middle';
    fit(txt, r[2] - r[3] * 0.55, px);
    g.fillText(txt, r[0] + r[2] / 2, r[1] + r[3] / 2 + 1);
  }
  function paint(r, txt, tc, oc, px) { // transparent background + outlined text
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; fit(txt, r[2] * 0.86, px);
    g.strokeStyle = oc; g.lineWidth = Math.max(3, px * 0.09); g.strokeText(txt, r[0] + r[2] / 2, r[1] + r[3] / 2 + 1);
    g.fillStyle = tc; g.fillText(txt, r[0] + r[2] / 2, r[1] + r[3] / 2 + 1);
  }
  board(RU.name, '#0d5c3a', '#f3f5f0', 'BẾN XE KIM MÃ', '#f6f8f4', 104);
  for (let i = 0; i < 4; i++) board(RU.bay[i], '#0d5c3a', '#f3f5f0', 'BẾN ' + (i + 1), '#f6f8f4', 62);
  board(RU.ve, '#e8b52a', '#1a1a1a', 'BÁN VÉ', '#141414', 62);
  board(RU.xemay, '#1c4f8b', '#f3f5f0', 'GỬI XE MÁY', '#f6f8f4', 52);
  for (let i = 0; i < 4; i++) paint(RU.num[i], String(i + 1), '#f2f2ee', '#2b2b28', 74);
  const tex = new THREE.CanvasTexture(cv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---- hall facade (front = +lz). The tile renderer already draws this block's
// shop glass (y 0.25..3.0), a random sign band (y 3.1..4.1) and its own parapet
// at h+0.02 (houses.js:770-800, :961). Everything here sits >= 0.07 m proud of
// the wall and caps at y 3.06, so the painted sign band stays visible and
// nothing z-fights; upper window rows are NOT replicated (the atlas draws them).
function facade(A) {
  const W = HALL.lx, D = HALL.lz;
  boxT(A, 0, 0, 0, W * 2 + 0.44, 0.45, D * 2 + 0.44, C.stone);   // plinth
  for (const px of [-W + 0.8, W - 0.8])                           // corner piers
    boxT(A, px, 0.45, D + 0.16, 0.66, 2.45, 0.32, C.wall2);
  boxT(A, 0, 0.45, D + 0.13, W * 2 - 2.2, 2.45, 0.12, C.glass);    // curtain wall
  for (let x = -W + 1.9; x <= W - 1.85; x += 2.45)                // mullions
    boxT(A, x, 0.45, D + 0.21, 0.15, 2.45, 0.15, C.iron);
  boxT(A, 0, 2.90, D + 0.19, W * 2 - 2.0, 0.16, 0.26, C.stone);   // head band -> 3.06
  for (const jx of [-4.55, 1.55])                                 // entrance jambs
    boxT(A, jx, 0.45, D + 0.22, 0.8, 2.17, 0.44, C.wall2);
  boxT(A, -1.5, 2.62, D + 0.22, 6.9, 0.42, 0.44, C.wall2);         // lintel -> 3.04
  for (const dx of [-2.95, -0.05]) {                              // recessed leaves
    boxT(A, dx, 0.45, D + 0.02, 2.0, 2.09, 0.09, C.glass2);
    boxT(A, dx, 1.30, D + 0.09, 1.7, 0.09, 0.09, C.steel);
  }
  boxT(A, -1.5, 0, D + 0.30, 6.6, PLAT.y, 0.62, C.conc);          // threshold step
  boxT(A, -1.5, 5.10, D + 0.20, 11.9, 1.9, 0.40, C.green);        // name-board backing
}

const COLX = [-19, -13.6, -8.2, -2.8, 2.6, 8.0, 13.4, 18.8];

// ---- forecourt: platform, canopy, kerbside bays ---------------------------
// lz 9.0..10.8 is an EXISTING footway ribbon (probe: a `footway` w1.8 road
// crosses the forecourt there) -> nothing solid is placed in that band; the
// canopy only overhangs it overhead. Bays sit on the 2.4 m verge beyond it.
function forecourt(A) {
  const P = PLAT, cz = (P.z0 + P.z1) / 2;
  boxT(A, 0, 0, cz, CAN.x * 2, P.y, P.z1 - P.z0, C.conc);        // platform slab
  boxT(A, 0, P.y, P.z1 - 0.20, CAN.x * 2, 0.04, 0.40, C.yel);    // tactile edge strip
  boxT(A, 0, P.y, P.z0 + 0.07, CAN.x * 2, 0.03, 0.14, C.conc2);  // slab edge joint
  boxT(A, 0, CAN.y0, (CAN.z0 + CAN.z1) / 2, CAN.x * 2, CAN.y1 - CAN.y0, CAN.z1 - CAN.z0, C.wall2);
  boxT(A, 0, 4.35, CAN.z1 - 0.05, CAN.x * 2, 0.50, 0.12, C.green);  // fascia
  boxT(A, 0, CAN.y1, 7.35, CAN.x * 2, 0.16, 0.80, C.steel);         // roof rib
  for (let x = -18; x <= 18.01; x += 7.2)
    boxT(A, x, CAN.y0 - 0.09, 7.6, 0.62, 0.09, 0.30, C.lamp);       // canopy lights
  for (const x of COLX) {
    boxT(A, x, P.y, 8.78, 0.26, CAN.y0 - P.y, 0.26, C.steel);       // column
    boxT(A, x, P.y, 8.78, 0.46, 0.11, 0.46, C.conc2);               // base plate
  }
  for (const x of BAY.xs) {                                          // bay boards
    boxT(A, x, 3.50, 8.60, 1.30, 0.70, 0.10, C.green);
    for (const hx of [-0.5, 0.5]) boxT(A, x + hx, 3.85, 8.60, 0.06, CAN.y0 - 3.85, 0.06, C.iron);
  }
  // paved kerbside bay apron: OSM carries no bus-bay polygon here, the band
  // between the footway (lz 10.8) and the arterial asphalt (lz 13.2) is plain
  // ground. Flagged in done.txt REPORT.
  const bz = (BAY.z0 + 13.2) / 2, bd = 13.2 - BAY.z0;
  boxT(A, 0, 0, bz, 44.0, 0.05, bd, C.conc2);
  boxT(A, 0, 0.05, BAY.z0 - 0.06, 44.0, 0.10, 0.12, C.stone);        // kerb
  for (const x of BAY.xs)
    for (const s of [-1, 1]) boxT(A, x + s * BAY.w / 2, 0.05, (BAY.z0 + BAY.z1) / 2, 0.14, 0.04, BAY.z1 - BAY.z0, C.white);
  boxT(A, 0, 0.05, BAY.z0 + 0.10, 44.0, 0.04, 0.16, C.yel);          // bay-entry line
  boxT(A, 0, 0.05, BAY.z1 - 0.07, 44.0, 0.04, 0.14, C.white);        // outer line
}

// disc with its axis along Z (scooter wheels)
function cylZ(A, x, y, z, r, t, seg, c) {
  seg = Math.max(3, seg | 0);
  const pt = (i, zz) => { const a = (i / seg) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z + zz]; };
  for (let i = 0; i < seg; i++) {
    const am = ((i + 0.5) / seg) * Math.PI * 2, nx = Math.cos(am), ny = Math.sin(am);
    q(A, pt(i, -t / 2), pt(i + 1, -t / 2), pt(i + 1, t / 2), pt(i, t / 2), nx, ny, 0, c);
    tri(A, [x, y, z - t / 2], pt(i, -t / 2), pt(i + 1, -t / 2), 0, 0, -1, c);
    tri(A, [x, y, z + t / 2], pt(i + 1, t / 2), pt(i, t / 2), 0, 0, 1, c);
  }
}

// ---- ticket/office annex: the META mass (solid, collided by the loader) ----
// Not present in OSM (the tile has one `transportation` box only): an authored
// single-storey ticket office / waiting room on clear ground at the hall's
// +lx end. Flagged in done.txt REPORT.
function annex(A) {
  const x0 = ANNEX.x0, x1 = ANNEX.x1, z0 = ANNEX.z0, z1 = ANNEX.z1;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  boxT(A, cx, 0, cz, w + 0.24, 0.35, d + 0.24, C.stone);             // plinth
  boxT(A, cx, 0.35, cz, w, 4.50, d, C.wall);                         // walls -> 4.85
  boxT(A, cx, 4.85, cz, w + 0.30, 0.16, d + 0.30, C.conc);           // roof slab
  for (const s of [-1, 1]) {                                          // parapet -> 5.20
    boxT(A, cx + s * (w / 2 + 0.08), 5.01, cz, 0.14, 0.19, d + 0.30, C.wall2);
    boxT(A, cx, 5.01, cz + s * (d / 2 + 0.08), w + 0.30, 0.19, 0.14, C.wall2);
  }
  for (const px of [x0 + 0.22, x1 - 0.22])                            // downpipes
    cyl(A, px, 0, z1 - 0.22, 0.075, 0.075, 4.85, 6, C.iron, false, false);
  // front (+lz): door, ticket window + shelf + canopy, one window
  boxT(A, 28.5, 0.35, z1 + 0.09, 2.60, 2.60, 0.18, C.wall2);
  for (const dx of [-0.60, 0.60]) boxT(A, 28.5 + dx, 0.45, z1 + 0.21, 1.10, 2.30, 0.08, C.glass2);
  boxT(A, 28.5, 0, z1 + 0.30, 2.90, 0.12, 0.52, C.conc);
  boxT(A, 31.9, 1.15, z1 + 0.07, 2.60, 1.15, 0.14, C.glass);
  boxT(A, 31.9, 1.00, z1 + 0.24, 2.80, 0.14, 0.44, C.wall2);
  boxT(A, 31.9, 2.44, z1 + 0.26, 3.00, 0.12, 0.54, C.green);
  boxT(A, 31.9, 2.78, z1 + 0.09, 2.80, 0.60, 0.18, C.yel);
  boxT(A, 24.6, 1.35, z1 + 0.07, 2.20, 1.40, 0.12, C.glass);
  boxT(A, 24.6, 1.22, z1 + 0.16, 2.40, 0.12, 0.28, C.wall2);
  // back (-lz): service door + 2 windows; +lx end: 1 window
  boxT(A, 28.5, 0.35, z0 - 0.08, 1.30, 2.20, 0.14, C.wood2);
  for (const wx of [25.0, 32.0]) boxT(A, wx, 1.55, z0 - 0.07, 1.80, 1.30, 0.12, C.glass);
  boxT(A, x1 + 0.07, 1.55, cz - 0.9, 0.12, 1.30, 1.60, C.glass);
  boxT(A, x1 + 0.07, 2.60, 1.0, 0.14, 0.62, 2.00, C.blue);           // GỬI XE MÁY backing
}

// ---- motorbike parking in front of the annex (3 bikes, 1 bay left empty) ---
const BIKE = { x0: 30.2, x1: 35.4, z0: 4.3, z1: 7.6, bw: 1.30 };
function scooter(A, x, z, col) {
  cylZ(A, x, 0.30, z - 0.62, 0.30, 0.09, 8, C.tyre);
  cylZ(A, x, 0.30, z + 0.66, 0.30, 0.09, 8, C.tyre);
  boxT(A, x, 0.30, z + 0.05, 0.34, 0.11, 0.95, col);
  boxT(A, x, 0.41, z + 0.52, 0.36, 0.42, 0.55, col);
  boxT(A, x, 0.83, z + 0.28, 0.34, 0.13, 0.72, C.dark);
  boxT(A, x, 0.41, z - 0.52, 0.30, 0.74, 0.14, col);
  boxT(A, x, 1.08, z - 0.50, 0.62, 0.07, 0.07, C.steel);
  for (const s of [-1, 1]) boxT(A, x + s * 0.26, 1.15, z - 0.50, 0.05, 0.16, 0.05, C.steel);
}
function bikes(A) {
  const cz = 5.6;
  boxT(A, (BIKE.x0 + BIKE.x1) / 2, 0, (BIKE.z0 + BIKE.z1) / 2, BIKE.x1 - BIKE.x0, 0.05, BIKE.z1 - BIKE.z0, C.conc2);
  for (let i = 0; i <= 4; i++)
    boxT(A, BIKE.x0 + i * BIKE.bw, 0.05, (4.4 + 6.8) / 2, 0.10, 0.05, 6.8 - 4.4, C.white);
  boxT(A, (BIKE.x0 + BIKE.x1) / 2, 0.05, 6.85, BIKE.x1 - BIKE.x0, 0.05, 0.12, C.white);
  const cols = [C.red, C.dark, C.blue];
  [0, 1, 3].forEach((b, i) => scooter(A, BIKE.x0 + (b + 0.5) * BIKE.bw, cz, cols[i]));
}

// ---- street furniture ------------------------------------------------------
function bench(A, x, z) {
  for (const s of [-0.82, 0.82]) boxT(A, x + s, PLAT.y, z, 0.11, 0.42, 0.48, C.iron);
  for (let i = 0; i < 3; i++) boxT(A, x, PLAT.y + 0.42, z - 0.17 + i * 0.17, 1.90, 0.07, 0.14, C.wood);
  boxT(A, x, PLAT.y + 0.49, z - 0.28, 1.90, 0.44, 0.09, C.wood2);
}
function bin(A, x, z) {
  cyl(A, x, PLAT.y, z, 0.30, 0.26, 0.84, 8, C.green2, true, true);
  cyl(A, x, PLAT.y + 0.84, z, 0.32, 0.32, 0.07, 8, C.iron, true, true);
}
function lamp(A, x, z) {
  cyl(A, x, 0, z, 0.30, 0.30, 0.24, 8, C.conc2, true, true);
  cyl(A, x, 0.24, z, 0.15, 0.10, 5.20, 8, C.iron, false, false);
  boxT(A, x, 5.34, z + 0.52, 0.10, 0.10, 1.05, C.iron);
  boxT(A, x, 5.20, z + 1.02, 0.34, 0.14, 0.52, C.lamp);
}
function tree(A, x, z) {
  boxT(A, x, 0, z, 1.70, 0.50, 1.70, C.conc2);
  boxT(A, x, 0.50, z, 1.48, 0.07, 1.48, C.wood2);
  cyl(A, x, 0.55, z, 0.18, 0.13, 1.95, 7, C.trunk, false, false);
  cyl(A, x, 2.30, z, 0.55, 1.25, 0.70, 8, C.leaf, false, false);
  cyl(A, x, 3.00, z, 1.25, 1.45, 0.90, 8, C.leaf2, false, false);
  cyl(A, x, 3.90, z, 1.45, 0.85, 0.80, 8, C.leaf, false, false);
  cyl(A, x, 4.70, z, 0.85, 0.15, 0.60, 7, C.leaf2, false, false);
}
function furniture(A) {
  for (const x of [-16, -4, 8]) bench(A, x, 7.70);
  for (const x of [-10, 2]) bin(A, x, 8.30);
  for (const x of [-24.5, 24.5, 36.5]) lamp(A, x, 11.90);
  tree(A, -25.5, 6.2); tree(A, 25.5, 6.2); tree(A, 37.5, 4.5);
}

// ---- signs: all panels share ONE canvas atlas -> ONE extra draw ------------
function signs(S) {
  signV(S, -1.5, 6.05, HALL.lz + 0.41, 11.4, 1.78, 0, RU.name);        // over the entrance
  for (let i = 0; i < BAY.xs.length; i++)
    signV(S, BAY.xs[i], 3.50, 8.54, 1.20, 0.58, Math.PI, RU.bay[i]);   // face -lz: read walking to the bay
  signV(S, 31.9, 3.08, ANNEX.z1 + 0.22, 2.60, 0.53, 0, RU.ve);         // ticket window
  signV(S, ANNEX.x1 + 0.16, 2.91, 1.0, 1.90, 0.40, Math.PI / 2, RU.xemay);
  for (let i = 0; i < BAY.xs.length; i++)
    signH(S, BAY.xs[i], 0.10, 12.0, 1.80, 1.65, RU.num[i]);            // bay numbers on the apron
}

// ---- build -----------------------------------------------------------------
export function build(THREE, o) {
  if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
  try {
    T = THREE;
    const A = acc(), S = sac();
    facade(A); forecourt(A); annex(A); bikes(A); furniture(A); signs(S);
    const group = new THREE.Group();
    group.name = 'lmx_' + META.id;
    // everything is authored in the HALL frame (one frame describes the whole
    // site); the inner group shifts it so the annex lands on META.x/META.z,
    // which is where the loader centres the collider. mergeByMaterial bakes the
    // nested transform (landmarks_x/index.js:92-132), so this is draw-safe.
    const inner = new THREE.Group();
    inner.name = META.id + '_hall';
    inner.position.set(-ANNEX_CX, 0, 0);
    inner.add(new THREE.Mesh(finish(THREE, A), (o && o.mats && o.mats.body) || kitMat(THREE)));
    let tris = A.p.length / 9;
    const tex = signTex(THREE);
    if (tex) {                                   // +1 draw; offline (no document) -> plain panels
      inner.add(new THREE.Mesh(finishS(THREE, S), new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5 })));
      tris += S.p.length / 9;
    }
    group.add(inner);
    return { group, tris };
  } catch (e) { return null; }
}
