// gx62_signs.js — GX62 (WAVE 92, BUG9230): street-name signs + zebra
// pedestrian-crossing signs for Phố Hàng Bồ & Phố Hàng Bông (systemic gap
// left by BUG9214/9215). Photo-derived design (stock/anh_goc):
//  * PHO_Hang_Bo/002.jpg — blue 2-line sign 'PHỐ / HÀNG BỒ', white border,
//    white caps, on a GREY CONCRETE pole ~2.4 m (name signs here: poletype 0).
//  * PHO_Hang_Bong/020.jpg — blue 'PHỐ / HÀNG BÔNG' sign on a RED-WHITE
//    STRIPED pole ~2.5 m (name signs here: poletype 1).
//  * PHO_Hang_Bong/006.jpg + 019.jpg — blue SQUARE zebra sign, white stripe
//    pattern, on a red-white striped pole ~1.6-2 m at the crossing.
// Placement tables derived OFFLINE from assets/osm/graph.json +
// assets/osm/streets.json (generator kept with the claim): each sign sits at
// a real junction of the named street (streets.json roads 8219 / 9094).
//  * NAME: pole 3 m along the street leg from the junction centre, right of
//    outward flow (pm02_junctions.js one-way convention), board faces the
//    junction centre so both crossing streets read it.
//  * ZEBRA: pole 12 m along the street leg BEFORE the junction (zebra stripes
//    of street.js / pm02 sit at t 4.6-8.4 + stop bar 9.35), right of travel,
//    just outside the kerb; board faces the approaching driver.
// Road-surface zebra stripes are NOT re-painted here (street.js + pm02 own
// that); this module adds the SIGNS only, per the BUG9230 dispatch.
// Draw budget: 2 merged meshes (vertex-colour hardware + canvas-atlas faces)
// = +2 draws (cap +15). frustumCulled = false. 0 colliders.
// Data (c) OpenStreetMap contributors, ODbL.

const NAME_W = 0.9, NAME_H = 0.45, NAME_T = 0.06;   // 2:1 board (photo 002/020)
const NAME_POLE_H = 2.6, NAME_Y = 2.32;             // board centre height
const ZEB_S = 0.62, ZEB_T = 0.05;                   // square board (pm02 BOARD_S)
const ZEB_POLE_H = 2.15, ZEB_Y = 1.82;

// ---- literal tables (generated offline — do not edit by hand) ----
// NAMES: [x, z, nx, nz, poletype, cell] — poletype 0=concrete (Hang Bo,
// photo 002) 1=red-white striped (Hang Bong, photo 020); cell = atlas text.
const NAMES = [
  // HBoE junc(-189.6,-583.7) leg13650 w6.6 — PHỐ HÀNG BỒ
  [-193.19, -588.18, 0.6253, 0.7804, 0, 0],
  // HBoW junc(-473.2,-552.5) leg13653 w6.6 — PHỐ HÀNG BỒ
  [-469.71, -547.94, -0.6073, -0.7944, 0, 0],
  // HBSE junc(-349.4,-278.2) leg13783 w6.6 — PHỐ HÀNG BÔNG
  [-354.41, -281.01, 0.8722, 0.4892, 1, 1],
  // HBNW junc(-884.8,23) leg11672 w6.6 — PHỐ HÀNG BÔNG
  [-879.66, 25.58, -0.8938, -0.4484, 1, 1],
];
// ZEBRAS: [x, z, nx, nz] — board faces the approaching driver (normal =
// street-inward direction d); red-white striped pole (photos 006/019).
const ZEBRAS = [
  // HBoE leg13650 — 12 m before junc on Phố Hàng Bồ
  [-200.96, -577.93, -0.9921, 0.1258],
  // HBoW leg13653 — 12 m before junc on Phố Hàng Bồ
  [-461.71, -558.01, 0.9947, -0.1032],
  // HBSE leg13783 — 12 m before junc on Phố Hàng Bông
  [-357.77, -268.59, -0.8726, 0.4884],
  // HBNW leg11672 — 12 m before junc on Phố Hàng Bông
  [-876.88, 13.01, 0.8492, -0.5281],
];
const SIGN_TEXT = ['PHỐ HÀNG BỒ', 'PHỐ HÀNG BÔNG'];

// canvas atlas 512x256: cell0 name0 (0,0,256,128), cell1 name1 (256,0,256,128),
// cell2 zebra stripes (0,128,128,128)
const CW = 512, CH = 256;
const CELLS = [[0, 0, 256, 128], [256, 0, 256, 128], [0, 128, 128, 128]];

export function create(ctx) {
  const THREE = ctx.THREE, city = ctx.city;
  if (!city || !city.group || city.group.name !== 'city-osm' || !THREE || !ctx.scene) return null;

  const hw = { pos: [], nrm: [], col: [] };   // hardware: poles + board boxes
  const fc = { pos: [], nrm: [], col: [], uv: [] }; // faces: canvas-atlas quads
  const col = new THREE.Color();
  const M4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0),
    S1 = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), Q = new THREE.Quaternion();
  function lin(hex, mul) {                    // pm02 convention: sRGB -> linear
    col.setHex(hex);   // setHex already sRGB->linear (ColorManagement on); no double convert
    return mul === undefined ? [col.r, col.g, col.b] : [col.r * mul, col.g * mul, col.b * mul];
  }
  function addPart(A, geo, mat, c) {
    const g = geo.clone(); g.applyMatrix4(mat);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      A.pos.push(p[i], p[i + 1], p[i + 2]);
      A.nrm.push(n[i], n[i + 1], n[i + 2]);
      A.col.push(c[0], c[1], c[2]);
    }
    g.dispose();
  }

  // ---------- canvas atlas (gi03_leduan_signs.js pattern) ----------
  let tex = null;
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = CW; cv.height = CH;
    const g = cv.getContext('2d');
    g.fillStyle = '#14569e'; g.fillRect(0, 0, CW, CH); // board blue everywhere
    for (let c = 0; c < 2; c++) {                 // name cells: border + 2 lines
      const [cx, cy, cw, ch] = CELLS[c];
      g.strokeStyle = '#f2f3ee'; g.lineWidth = 4;
      g.strokeRect(cx + 5, cy + 5, cw - 10, ch - 10);
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 26px "DejaVu Sans", sans-serif';
      g.fillText('PHỐ', cx + cw / 2, cy + 36);
      const nm = SIGN_TEXT[c];
      let fs = 44; g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif';
      const w = g.measureText(nm).width;
      if (w > cw - 30) { fs = Math.max(14, Math.floor(fs * (cw - 30) / w)); g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif'; }
      g.fillText(nm, cx + cw / 2, cy + 86);
    }
    {                                             // zebra cell: white border + 5 bars
      const [cx, cy] = CELLS[2];
      g.strokeStyle = '#f2f3ee'; g.lineWidth = 4;
      g.strokeRect(cx + 4, cy + 4, 120, 120);
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 5; i++) {               // trapezoid bars, narrower top
        const x0 = cx + 16 + i * 20;
        g.beginPath();
        g.moveTo(x0, cy + 106); g.lineTo(x0 + 14, cy + 106);
        g.lineTo(x0 + 12, cy + 22); g.lineTo(x0 + 2, cy + 22);
        g.closePath(); g.fill();
      }
    }
    tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
  }
  function facePart(geo, mat, cell) {             // quad + remapped UV -> fc
    const gg = geo.clone();
    const [cx, cy, cw, ch] = CELLS[cell];
    const u0 = cx / CW, uw = cw / CW;
    const vTop = 1 - cy / CH, vh = ch / CH;       // CanvasTexture flipY (gi03)
    const uv = gg.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * uw, vTop - vh + uv.getY(k) * vh);
    gg.applyMatrix4(mat);
    const p = gg.attributes.position.array, n = gg.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      fc.pos.push(p[i], p[i + 1], p[i + 2]);
      fc.nrm.push(n[i], n[i + 1], n[i + 2]);
      fc.col.push(1, 1, 1);
    }
    const au = gg.attributes.uv.array;
    for (let i = 0; i < au.length; i++) fc.uv.push(au[i]);
    gg.dispose();
  }

  // ---------- shared geometries ----------
  const gNameBoard = new THREE.BoxGeometry(NAME_W, NAME_H, NAME_T).toNonIndexed();
  const gZebBoard = new THREE.BoxGeometry(ZEB_S, ZEB_S, ZEB_T).toNonIndexed();
  const gNameFace = new THREE.PlaneGeometry(NAME_W, NAME_H).toNonIndexed();
  const gZebFace = new THREE.PlaneGeometry(ZEB_S, ZEB_S).toNonIndexed();
  const gConc = new THREE.CylinderGeometry(0.075, 0.09, NAME_POLE_H, 8).toNonIndexed();
  gConc.translate(0, NAME_POLE_H / 2, 0);
  const gStripe = new THREE.CylinderGeometry(0.06, 0.06, 0.26, 6).toNonIndexed();
  gStripe.translate(0, 0.13, 0);                  // bottom at origin, unit band
  const Q0 = new THREE.Quaternion();
  const blue = lin(0x14569e), white = lin(0xf2f3ee), red = lin(0xd8261c),
    conc = lin(0x9a9a92);
  function stripedPole(x, z, h) {                 // red/white bands (photos 006/020)
    const nSeg = Math.max(6, Math.round(h / 0.26)), segH = h / nSeg;
    const sc = new THREE.Vector3(1, segH / 0.26, 1);
    for (let i = 0; i < nSeg; i++) {
      P.set(x, segH * i, z); M4.compose(P, Q0, sc);
      addPart(hw, gStripe, M4, i % 2 === 0 ? red : white);
    }
  }

  // ---------- (1) street-name signs ----------
  for (const S of NAMES) {
    const [x, z, nx, nz, ptype, cell] = S;
    if (ptype === 0) { M4.makeTranslation(x, 0, z); addPart(hw, gConc, M4, conc); }
    else stripedPole(x, z, NAME_POLE_H);
    Q.setFromAxisAngle(UP, Math.atan2(nx, nz));   // local +Z = facing n (pm02)
    P.set(x, NAME_Y, z); M4.compose(P, Q, S1);
    addPart(hw, gNameBoard, M4, blue);
    P.set(x + nx * (NAME_T / 2 + 0.006), NAME_Y, z + nz * (NAME_T / 2 + 0.006));
    M4.compose(P, Q, S1);
    if (tex) facePart(gNameFace, M4, cell);
  }

  // ---------- (2) zebra pedestrian signs ----------
  for (const S of ZEBRAS) {
    const [x, z, nx, nz] = S;
    stripedPole(x, z, ZEB_POLE_H);
    Q.setFromAxisAngle(UP, Math.atan2(nx, nz));
    P.set(x, ZEB_Y, z); M4.compose(P, Q, S1);
    addPart(hw, gZebBoard, M4, blue);
    P.set(x + nx * (ZEB_T / 2 + 0.006), ZEB_Y, z + nz * (ZEB_T / 2 + 0.006));
    M4.compose(P, Q, S1);
    if (tex) facePart(gZebFace, M4, 2);
  }

  // ---------- meshes ----------
  function hwMesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(hw.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(hw.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(hw.col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.name = 'gx62-hw'; m.frustumCulled = false;
    m.castShadow = false; m.receiveShadow = false;
    m.userData.noCast = true; m.userData.gx62 = 'hw';
    return m;
  }
  const meshes = [hwMesh()];
  if (tex && fc.pos.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(fc.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(fc.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(fc.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(fc.col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
      map: tex, vertexColors: true, roughness: 0.9, metalness:0,
    }));
    m.name = 'gx62-faces'; m.frustumCulled = false;
    m.castShadow = false; m.receiveShadow = false;
    m.userData.noCast = true; m.userData.gx62 = 'faces';
    meshes.push(m);
  }
  const group = new THREE.Group(); group.name = 'gx62-signs';
  for (const m of meshes) group.add(m);
  ctx.scene.add(group);
  const api = { group, count: () => NAMES.length + ZEBRAS.length };
  ctx.osmGx62 = api;
  return { id: 'gx62signs', group, count: api.count };
}