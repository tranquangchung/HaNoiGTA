// hoang_thang.js — BACKLOG WAVE 4 L05: Hoàng thành Thăng Long — the Imperial
// Citadel enclosure (Đoàn Mon-style circuit walls + gates), hand-built for
// ?map=osm. doanMon exists in landmarks.js as a gate MODEL only (no circuit);
// this file adds the enclosure around the core precinct: Kinh Thiên palace
// (landmarks.json kinhThien c=-1256.8,-881.2), the royal garden (green
// polygon x -1349..-1214, z -700..-613) and the grass field between.
// World footprint x[-1360,-1212] z[-910,-535] (centre -1286,-722.5); theFlag
// Tower (cotCo z=-422) is deliberately OUTSIDE, south, in its open plaza.
// ROAD-DRIVEN CORNERS (graph-traced: point-to-segment + 1-hop edge probes,
// chain2/nscan/fscan): the enclosure follows the road graph, not a rectangle —
//  * NW = OPEN JUNCTION: e11506 cuts the corner diagonally (N local -71.4,
//    W -168.3) and e11504 crosses N at local -60.6 then runs SW INSIDE the
//    precinct to the W-wide gate; no tower/pier/W-10 gate — N wall starts
//    local -56.4, east of e11504's belt (-63.9..-57.3).
//  * W = short stub (-132..-103.2) + wide gate: e11506 runs ~parallel to the
//    W line for ~50 m and engulfs the old W-10 gate position.
//  * SE = OPEN JUNCTION: e12814 cuts diagonally (S opening local 71.7 -> E
//    opening 172.8); S wall ends at the S-b1 gate E jamb (66.9, 1.0 m clear
//    of the e12814 belt), E wall ends local 141 (its 172.8 crossing is beyond
//    the end -> no gate C; the road leaves through open space).
//  * NE keeps the only tower (no roads/buildings near that corner).
// Main gate sits on the kinhThien palace axis (N wall, local x=29.2). The E
// line jogs 12 m west (x=-1212 -> -1224, local z -115.5..20.5) around 3 tile
// buildings; SW = OPEN POSTERN (4 m service road at z≈-534, end piers).
// Every run is building-clean (fscan straddle: S/E lines empty) and every
// gate opening covers its road belt (centreline ±(w/2+0.5)) with >=0.7 m.
// colH=0 (deliberate): the registry gives ONE AABB per entry — a solid box
// would seal the whole precinct, eject teleports (POI "castle" -1251.5,-827.5
// is inside) and block the gates. colH=0 keeps it enterable/visual-only;
// wall collision is a known limitation of the single-AABB contract
// (per-run entries would mean ~15 registry slots — rejected; landmarks30c).
// Local space: origin = footprint centre, ground y=0, metres, ry=0.
// One vertex-coloured BufferGeometry, never throws, fully deterministic.
// WAVE 13 WL15 (THAM_VAN 3/10): wall recoloured to weathered earth-yellow /
// grey-stone strata with 4 courses + string course; added heritage sign
// boards, archaeological foundation traces and evergreen shade trees in the
// royal garden (all graph-checked off the road belts; colH stays 0).
export const META = {
  id: 'hoang_thang',
  name: 'Hoàng thành Thăng Long (circuit walls)',
  x: -1286, z: -722.5, ry: 0,
  width: 157, depth: 385, height: 14, colH: 0,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  // WL15 (THAM_VAN): weathered earth-yellow plaster / aged grey stone strata,
  // not uniform beige-brown (stock photos 2.jpg: ochre patches + grey brick)
  wall: [0.58, 0.48, 0.31], wallGray: [0.50, 0.48, 0.44],
  plinth: [0.46, 0.44, 0.41], coping: [0.40, 0.40, 0.38], string: [0.52, 0.50, 0.46],
  signBlue: [0.13, 0.24, 0.52], signTxt: [0.85, 0.85, 0.82], post: [0.45, 0.45, 0.44],
  trunk: [0.30, 0.22, 0.14], leaf: [0.15, 0.28, 0.11], leafTop: [0.20, 0.34, 0.13],
  ruin: [0.50, 0.49, 0.46],
  pier: [0.50, 0.46, 0.40], pierCap: [0.36, 0.34, 0.30],
  tower: [0.52, 0.47, 0.40], towerCap: [0.34, 0.32, 0.28],
  red: [0.60, 0.25, 0.18], redDk: [0.48, 0.20, 0.15], roof: [0.17, 0.18, 0.21],
  ridge: [0.52, 0.44, 0.22], stone: [0.52, 0.50, 0.45],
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
// axis-aligned solid: centred (cx,cz), from y0 up h; top + 4 sides (no bottom)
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

// ---------------- circuit data (local metres; lx = wx+1286, lz = wz+722.5) --
const WH = 4.6, T = 1.0;            // wall height / thickness
// wall runs: [axis, fixed coord, from, to]  (axis 'x' = runs along x at z=at)
export const RUNS = [
  ['x', -187.5, -56.4, 20.1],         // N west: east of e11504 belt -> main-gate W jamb
  ['x', -187.5, 38.3, 74],            // N east: main-gate E jamb -> NE tower
  ['z', 74, -187.5, -115.5],          // E north of jog
  ['x', -115.5, 62, 74],              // jog north leg
  ['z', 62, -115.5, 20.5],            // jog west leg (around 3 buildings)
  ['x', 20.5, 62, 74],                // jog south leg
  ['z', 74, 20.5, 98.1],              // E south: gate A z=103.1 span 10
  ['z', 74, 108.1, 120.6],            //              gate B z=125.1 span 9
  ['z', 74, 129.6, 141],              //              end: road z=172.8 beyond -> open SE
  ['x', 187.5, -69, -49.5],           // S west stub -> postern end
  ['x', 187.5, -36.5, 52.5],          // S main: S-9 gate, then S-b1 gate ends at jamb
  ['z', -74, -132, -103.2],           // W stub: e11506 engulfs everything north of it
  ['z', -74, -83.2, 10.6],            //     wide gate -103.2..-83.2, W-8 gate 10.6..18.6
  ['z', -74, 18.6, 182.5],            //     long run -> SW postern end pier
];
// piers [x, z] at gate jambs / jog corners / postern ends (the jambs of
// gateMain/gateSide/gateWide are the special blocks in build() — no piers
// duplicated there; wall ends at road junctions are left raw, no pier)
const PIERS = [
  [74, -115.5], [62, -115.5], [62, 20.5], [74, 20.5],     // jog corners
  [74, 98.1], [74, 108.1], [74, 120.6], [74, 129.6],      // E gates A + B
  [-49.5, 187.5], [-36.5, 187.5],                         // S-9 gate (span 13)
  [-69, 187.5], [-74, 182.5],                             // SW postern ends
  [-74, 10.6], [-74, 18.6],                               // W-8 gate (span 8)
];
// corner towers [x, z] — NE ONLY. NW corner = open road junction (e11506 +
// e11504), SE corner = open junction (e12814 diagonal), SW = postern by
// design: a tower at any of those would stand in a roadway.
const TOWERS = [[74, -187.5]];
// WL15 additions — all spots graph-checked (>= w/2 + 2.5 m from any edge):
// heritage sign boards (photo 1.jpg: blue panel, white bands, two posts),
// exposed archaeological foundation traces, evergreen shade trees (garden).
const SIGNS = [[66, -181], [-50, 180], [60, 110]];
const RUINS = [[0, -60, 12, 8], [15, -40, 9, 6], [-20, -100, 14, 5]];
const TREES = [[-50, 40], [-30, 90], [-10, 35], [20, 95], [40, 30], [0, 105]];

// ---------------- emitters ---------------------------------------------------
function mixc(a, b, f) {
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
// WL15: four weathered courses per run (ochre plaster -> grey stone shift per
// course and run = the stacked cultural strata of the relic) + a protruding
// string course (gờ chỉ) at mid height.
const COURSE_T = [0.25, 0.75, 0.45, 0.90];
function wallRun(A, axis, at, from, to, ri) {
  const len = to - from, mid = (from + to) / 2;
  const ch = (WH - 0.8) / 4;
  if (axis === 'x') {
    boxT(A, mid, 0, at, len, 0.8, T + 0.4, C.plinth);
    for (let k = 0; k < 4; k++) {
      const f = Math.min(1, Math.max(0, COURSE_T[k] - (ri % 3) * 0.08));
      boxT(A, mid, 0.8 + k * ch, at, len, ch, T, mixc(C.wall, C.wallGray, f));
    }
    boxT(A, mid, 2.55, at, len + 0.08, 0.18, T + 0.14, C.string);
    boxT(A, mid, WH, at, len + 0.15, 0.25, T + 0.35, C.coping);
  } else {
    boxT(A, at, 0, mid, T + 0.4, 0.8, len, C.plinth);
    for (let k = 0; k < 4; k++) {
      const f = Math.min(1, Math.max(0, COURSE_T[k] - (ri % 3) * 0.08));
      boxT(A, at, 0.8 + k * ch, mid, T, ch, len, mixc(C.wall, C.wallGray, f));
    }
    boxT(A, at, 2.55, mid, T + 0.14, 0.18, len + 0.08, C.string);
    boxT(A, at, WH, mid, T + 0.35, 0.25, len + 0.15, C.coping);
  }
}
function pier(A, x, z, w, h) {
  w = w || 1.4; h = h || 5.5;
  boxT(A, x, 0, z, w + 0.3, 0.6, w + 0.3, C.pierCap);      // foot
  boxT(A, x, 0.6, z, w, h - 0.9, w, C.pier);               // shaft
  boxT(A, x, h - 0.3, z, w + 0.4, 0.3, w + 0.4, C.pierCap); // cap
}
function tower(A, x, z) {
  boxT(A, x, 0, z, 7.6, 0.9, 7.6, C.plinth);
  boxT(A, x, 0.9, z, 7, 6.3, 7, C.tower);
  boxT(A, x, 7.2, z, 7.8, 0.45, 7.8, C.towerCap);
  boxT(A, x, 7.65, z, 4.2, 1.15, 4.2, C.tower);            // roof mass
  boxT(A, x, 8.8, z, 4.8, 0.3, 4.8, C.towerCap);
}
// main N gatehouse (Đoàn Mon style, two tiers) centred (gx, gz), span `open`
function gateMain(A, gx, gz, open) {
  const jw = 2.6, jd = 9;
  boxT(A, gx - open / 2 - jw / 2, 0, gz, jw, 6.2, jd, C.redDk);   // west jamb
  boxT(A, gx + open / 2 + jw / 2, 0, gz, jw, 6.2, jd, C.redDk);   // east jamb
  boxT(A, gx, 6.2, gz, open + 2 * jw + 1.4, 1.6, jd - 1, C.red);  // lintel
  boxT(A, gx, 7.8, gz, open - 0.5, 3.6, jd - 1.6, C.red);         // upper hall
  boxT(A, gx, 11.4, gz, open + 2.6, 0.5, jd + 0.4, C.roof);       // eave
  boxT(A, gx, 11.9, gz, open - 4, 1.3, jd - 3.6, C.roof);         // roof mass
  boxT(A, gx, 13.2, gz, open - 6, 0.45, 0.9, C.ridge);            // ridge
}
// secondary S gatehouse (single tier)
function gateSide(A, gx, gz, open) {
  const jw = 2.2, jd = 7.5;
  boxT(A, gx - open / 2 - jw / 2, 0, gz, jw, 5.6, jd, C.redDk);
  boxT(A, gx + open / 2 + jw / 2, 0, gz, jw, 5.6, jd, C.redDk);
  boxT(A, gx, 5.6, gz, open + 2 * jw + 1.2, 1.2, jd - 0.8, C.red);
  boxT(A, gx, 6.8, gz, open - 1.5, 3.0, jd - 1.4, C.red);
  boxT(A, gx, 9.8, gz, open + 1.8, 0.45, jd + 0.2, C.roof);
  boxT(A, gx, 10.25, gz, open - 5, 1.1, jd - 3, C.roof);
  boxT(A, gx, 11.35, gz, open - 7, 0.4, 0.8, C.ridge);
}
// wide W ceremonial gate: heavy jambs + architrave beam, no upper hall
function gateWide(A, x, gz, open) {
  const jw = 3, jd = 8;
  boxT(A, x, 0, gz - open / 2 - jw / 2, jd, 6.5, jw, C.redDk);
  boxT(A, x, 0, gz + open / 2 + jw / 2, jd, 6.5, jw, C.redDk);
  boxT(A, x, 6.5, gz, jd - 1.5, 1.2, open + 2 * jw + 1, C.red);
  boxT(A, x, 7.7, gz, jd + 0.5, 0.4, open + 2 * jw + 2, C.roof);
}

// heritage sign board (biển báo di tích), axis-aligned
function sign(A, x, z) {
  boxT(A, x - 1.0, 0, z, 0.12, 1.5, 0.12, C.post);
  boxT(A, x + 1.0, 0, z, 0.12, 1.5, 0.12, C.post);
  boxT(A, x, 0.9, z, 2.2, 1.1, 0.10, C.signBlue);
  boxT(A, x, 1.35, z, 1.7, 0.35, 0.12, C.signTxt);
  boxT(A, x, 1.05, z, 1.7, 0.2, 0.12, C.signTxt);
}
// exposed foundation trace: four low stone strips forming a rectangle outline
function ruin(A, x, z, w, d) {
  const h = 0.28, t = 0.5;
  boxT(A, x, 0, z - d / 2 + t / 2, w, h, t, C.ruin);
  boxT(A, x, 0, z + d / 2 - t / 2, w, h, t, C.ruin);
  boxT(A, x - w / 2 + t / 2, 0, z, t, h, d - 2 * t, C.ruin);
  boxT(A, x + w / 2 - t / 2, 0, z, t, h, d - 2 * t, C.ruin);
}
// evergreen shade tree: trunk + two canopy boxes (no purple flowers)
function tree(A, x, z) {
  boxT(A, x, 0, z, 0.45, 2.2, 0.45, C.trunk);
  boxT(A, x, 2.0, z, 3.4, 2.2, 3.4, C.leaf);
  boxT(A, x, 3.9, z, 2.4, 1.4, 2.4, C.leafTop);
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    RUNS.forEach((r, ri) => wallRun(A, r[0], r[1], r[2], r[3], ri));
    for (const s of SIGNS) sign(A, s[0], s[1]);
    for (const r of RUINS) ruin(A, r[0], r[1], r[2], r[3]);
    for (const t of TREES) tree(A, t[0], t[1]);
    for (const p of PIERS) pier(A, p[0], p[1]);
    for (const t of TOWERS) tower(A, t[0], t[1]);
    gateMain(A, 29.2, -187.5, 13);   // main N gate on the kinhThien palace axis
    gateSide(A, 59.7, 187.5, 10);    // S-b1 gate (road crossing local z=60.2)
    gateWide(A, -74, -93.2, 20);     // W wide ceremonial gate (3-road cluster)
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