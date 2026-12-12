// kim_ngan_dinh.js — PV12 (WAVE 24, tho33) REBUILD-IN-PLACE of the PH02 hero:
// Đình Kim Ngân (Kim Ngân communal house), 42-44 Phố Hàng Bạc, Hoàn Kiếm —
// the landmark of the silver/jewellery street, built by the Châu Khê
// jewellers' community, worships Hùng King (Hiên Viên, tổ Bách nghệ);
// national architectural relic per Decision 4065/QĐ-BVHTTDL 24/10/2012.
// Sources (real, offline):
//   S1 stock/thamkhao/dinh-kim-ngan/1.jpg — real photo: GREY-STONE gate with
//      square pillars + tile cap, PAIR OF STONE GUARDIAN LIONS on YELLOW-BRICK
//      plinths, RED-BRICK forecourt paving, white/grey STONE INCENSE BURNER
//      (lư hương) in the court, DARK-WOOD front columns, ORANGE-RED (terracotta)
//      curved tile roof over the hall.
//   S2 stock/thamkhao/dinh-kim-ngan/tu_lieu.txt — address 42-44 Hàng Bạc;
//      founder community; worship; relic decision 2012; founded Hậu Lê,
//      expanded Gia Long, restored 2009-2011 (plaque facts use S2 only).
// Site UNCHANGED from PH02 (verified): free 12 x 10 m rect on the south side
// of the street, centre (-34, -581), front (+Z, ry=0) faces the road; the
// Hàng Bạc centreline near x=-34 computes to z ~= -565.8 (streets.json road
// with names index 2055) => 15.2 m from centre, matching PH02's scan.
// Deviations from PH02 (recorded for QA): upper storey REMOVED (photo S1 shows
// a single terracotta roof; the PH02 second storey was a knowledge guess);
// gate pillars red -> grey stone, roof dark -> terracotta, columns red ->
// dark wood, lions + brick paving + stone lư added per S1. Tier count of the
// real hall could NOT be verified offline — single storey per photo, caveat
// in done.txt. Plaque text via CanvasTexture (same pattern as addons/metro.js
// name boards) = +1 draw call (body mesh + plaque = 2, budget +6).
// Local space: origin = footprint centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry (+ optional plaque plane), never throws.
export const META = {
  id: 'kim_ngan_dinh',
  name: 'Đình Kim Ngân',
  x: -34, z: -581, ry: 0,
  width: 12, depth: 10, height: 7.5,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  plaster: [0.76, 0.68, 0.52], tile: [0.27, 0.30, 0.28], ridge: [0.20, 0.22, 0.21],
  red: [0.55, 0.16, 0.12], wood: [0.35, 0.22, 0.14], stone: [0.66, 0.64, 0.60],
  bronze: [0.45, 0.36, 0.20], gold: [0.80, 0.65, 0.25], dark: [0.15, 0.10, 0.08],
  // PV12 additions from photo S1:
  terra: [0.60, 0.29, 0.16], brick: [0.55, 0.27, 0.20], ybrick: [0.75, 0.57, 0.27],
  stonelite: [0.78, 0.77, 0.73], wood2: [0.26, 0.16, 0.10],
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
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}
// PV12 plaque: gold-framed dark board over the main door with the REAL-FACT
// label (S2): name, address, relic year. CanvasTexture text — same pattern as
// addons/metro.js name boards (bold sans-serif renders Vietnamese diacritics).
function plaqueMesh(THREE) {
  try {
    if (typeof document === 'undefined' || !THREE.CanvasTexture) return null;
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 196;
    const g = cv.getContext('2d'); if (!g) return null;
    g.fillStyle = '#171009'; g.fillRect(0, 0, 640, 196);
    g.strokeStyle = '#c9a44a'; g.lineWidth = 5; g.strokeRect(7, 7, 626, 182);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e6c565';
    g.font = 'bold 54px sans-serif'; g.fillText('ĐÌNH KIM NGÂN', 320, 56);
    g.font = 'bold 30px sans-serif'; g.fillText('42-44 Hàng Bạc', 320, 114);
    g.font = '26px sans-serif'; g.fillText('Di tích quốc gia 2012', 320, 156);
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({
      map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22,
      roughness: 0.6, metalness: 0.05,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.8), mat);
    m.name = 'kim_ngan_plaque';
    m.position.set(0, 3.475, 2.365);
    return m;
  } catch (e) { return null; }
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();

    // stone podium 12 x 10 (top y 0.5) + RED-BRICK forecourt paving (S1)
    boxT(A, 0, 0, 0, 12, 0.5, 10, C.stone);
    boxT(A, 0, 0.5, 2.4, 10.6, 0.06, 4.6, C.brick);

    // GREY-STONE gate (cổng, S1): square stone pillars + lintel + tile cap
    for (const sx of [-1, 1]) boxT(A, sx * 1.9, 0.56, 4.35, 0.55, 2.9, 0.55, C.stone);
    boxT(A, 0, 3.46, 4.35, 4.6, 0.4, 0.5, C.stone);
    gable(A, 0, 3.86, 4.35, 4.4, 1.0, 0.55, 0.4, C.tile, C.stone);

    // STONE GUARDIAN LION PAIR on YELLOW-BRICK plinths flanking the gate (S1)
    for (const sx of [-1, 1]) {
      const lx = sx * 3.05;
      boxT(A, lx, 0.56, 4.35, 0.75, 0.85, 0.75, C.ybrick);            // plinth
      boxT(A, lx, 1.41, 4.35, 0.50, 0.42, 0.62, C.stone);             // seated body
      boxT(A, lx, 1.41, 4.60, 0.44, 0.44, 0.16, C.stone);             // front legs
      boxT(A, lx, 1.83, 4.45, 0.42, 0.40, 0.42, C.stone);             // head
      boxT(A, lx, 2.23, 4.42, 0.18, 0.18, 0.36, C.stone);             // mane crest
    }

    // STONE INCENSE BURNER (lư hương, white-grey stone, S1) in the court
    boxT(A, 0, 0.56, 1.6, 1.0, 0.45, 1.0, C.stone);
    boxT(A, 0, 1.01, 1.6, 0.8, 0.75, 0.8, C.stonelite);
    boxT(A, 0, 1.76, 1.6, 0.92, 0.12, 0.92, C.stonelite);
    boxT(A, 0, 1.88, 1.6, 0.5, 0.28, 0.5, C.stonelite);
    boxT(A, 0, 2.16, 1.6, 0.16, 0.18, 0.16, C.bronze);

    // hall: grey-stone skirt + plaster body 9.6 x 6.2, y 1.05..4.1, z -4.0..2.2
    boxT(A, 0, 0.5, -0.9, 9.9, 0.55, 6.5, C.stone);
    boxT(A, 0, 1.05, -0.9, 9.6, 3.05, 6.2, C.plaster);
    // DARK-WOOD front columns proud of the facade (S1)
    for (const px of [-4.2, -2.5, 2.5, 4.2]) boxT(A, px, 0.5, 2.38, 0.45, 3.6, 0.45, C.wood2);
    // door bays on the front face: wide centre double door + 2 side doors
    q(A, [-0.9, 0.6, 2.21], [0.9, 0.6, 2.21], [0.9, 2.9, 2.21], [-0.9, 2.9, 2.21], 0, 0, 1, C.dark);
    for (const dx of [-1.75, 1.75])
      q(A, [dx - 0.55, 0.6, 2.21], [dx + 0.55, 0.6, 2.21], [dx + 0.55, 2.6, 2.21], [dx - 0.55, 2.6, 2.21], 0, 0, 1, C.dark);
    // side windows: 2 dark panes per side wall
    for (const sx of [-1, 1]) for (const wz of [-2.6, 0.2])
      q(A, [sx * 4.81, 1.7, wz - 0.6], [sx * 4.81, 1.7, wz + 0.6], [sx * 4.81, 2.9, wz + 0.6], [sx * 4.81, 2.9, wz - 0.6], sx, 0, 0, C.dark);

    // PLAQUE board over the centre door (S2 facts): gold frame + dark board
    boxT(A, 0, 3.0, 2.26, 2.9, 0.95, 0.10, C.gold);
    boxT(A, 0, 3.06, 2.30, 2.7, 0.83, 0.08, C.dark);

    // TERRACOTTA tile roof (S1): single storey, eaves y 4.1, ridge y 6.0
    // along X, upturned ridge-end blocks (photo: curved orange-red roof)
    gable(A, 0, 4.1, -0.9, 10.0, 6.6, 1.9, 1.0, C.terra, C.wood2);
    boxT(A, 0, 6.0, -0.9, 10.4, 0.3, 0.45, C.ridge);
    for (const sx of [-1, 1]) {
      boxT(A, sx * 5.2, 6.3, -0.9, 0.45, 0.5, 0.40, C.terra);
      boxT(A, sx * 5.5, 6.8, -0.9, 0.25, 0.4, 0.28, C.terra);
    }

    const geo = finish(THREE, A);
    const tris = geo.attributes.position.count / 3;
    let group = null;
    if (THREE.Mesh && THREE.Group) {
      group = new THREE.Group();
      group.name = META.id;
      group.add(new THREE.Mesh(geo, (o && o.mats && o.mats.body) || kitMat(THREE)));
      const pl = plaqueMesh(THREE);
      if (pl) group.add(pl);
    }
    return { group, tris: tris + (group && group.children.length > 1 ? 2 : 0) };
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