// rh01_kite_lacquer.js — RH01 [WAVE 55]: the kite & lacquer corner — Phố Hàng
// Điếu, Ngõ Hàng Hành and Phố Hàng Gai get their craft frontage: silk/lacquer
// shop displays on Hàng Gai (the extract's real silk street: Khải Silk, Kenly
// Silk, Sen, Binh Embroidery, Tanmy Design, Green Palm gallery), kite stands
// on Hàng Điếu (Ha Giang Majestic Tours, nhật linh, Chè Lộc Tài) and two
// nameless junction displays where Hàng Gai meets Ngõ Hàng Hành. Data =
// rh01_data.js baked verbatim from the OSM extract (tile pois + building
// rings + streets.json decoded per minimap.js dec()); names are the extract's
// own. No OSM POI in the extract carries kind kite/lacquer, so the goods are
// task-mandated props on REAL shopfronts — reported in done.txt, not guessed
// names.
//
// Budget: sign boards on ONE InstancedMesh + posts (only the 2 free-standing
// Khải Silk / Sen boards, PY11 pattern) + ALL props merged into ONE
// vertex-coloured mesh -> +3 draw calls (budget 6), no colliders, static.
// Placement bands follow QN04: props 0.24-0.55 m out from the facade plane
// (doorway apron), tallest ground piece 1.92 m — below the 2.6-3.3 m sign
// band; silk banners hang 1.3-3.0 m, clear of the 3.3 m board bottom. The two
// flying kites top out at y 7.0 with tails to 4.3 — airborne goods, under the
// 9 m float-probe gate. DETERMINISM: per-shop seeded mulberry32.
// Contract like the other osm/ modules: createRh01Corner(THREE) never throws,
// returns {group, count, signs, free, props, tris, tex} or null.
import { SIGNS, SHOPS, JPROPS } from './rh01_data.js';

// --------------------------------------------------------------- atlas ------
const COLS = 8, ROWS = 8, CW = 256, CH = 48;
const BOARD_W = 3.2, BOARD_H = 0.6, BOARD_D = 0.1;
const Y_FACADE = 3.6;          // board centre: 3.3..3.9, clear of the shop band
const Y_FREE = 2.9;            // free-standing board centre: 2.6..3.2
const POST_H = 2.6;
// craft palettes: L lacquer maroon/gold, K kite indigo, T tea green, A art
const CAT = {
  L: { bg: '#5e1414', fg: '#ffd94a', edge: '#f7d34a' },
  K: { bg: '#1c2f5e', fg: '#f2f2f2', edge: '#cdd6ee' },
  T: { bg: '#1e5e2a', fg: '#ffe9a8', edge: '#ffe9a8' },
  A: { bg: '#26262b', fg: '#e8c86a', edge: '#e8c86a' },
};
function styleOf(k) { return CAT[k] || CAT.L; }

function atlasCanvas() {
  if (typeof document === 'undefined' || !document.createElement) return null;
  try {
    const cv = document.createElement('canvas');
    cv.width = COLS * CW; cv.height = ROWS * CH;
    const g = cv.getContext('2d');
    if (!g) return null;
    for (let i = 0; i < COLS * ROWS; i++) {
      const x0 = (i % COLS) * CW, y0 = ((i / COLS) | 0) * CH;
      g.fillStyle = '#101418'; g.fillRect(x0, y0, CW, CH);
      const s = SIGNS[i];
      if (!s) continue;
      const st = styleOf(s.k);
      g.fillStyle = st.bg; g.fillRect(x0, y0, CW, CH);
      g.strokeStyle = st.edge; g.lineWidth = 2; g.strokeRect(x0 + 3, y0 + 3, CW - 6, CH - 6);
      g.fillStyle = st.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      const t = String(s.n).toLocaleUpperCase('vi');
      let fs = 24;
      g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif';
      const w = g.measureText(t).width;
      if (w > CW - 14) { fs = Math.max(10, Math.floor(fs * (CW - 14) / w)); g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif'; }
      g.fillText(t, x0 + CW / 2, y0 + CH / 2 + 1);
    }
    return cv;
  } catch (e) { return null; }
}

// board = thin box body + front/back atlas quads (PY11 buildBoardGeo)
function buildBoardGeo(THREE) {
  const box = new THREE.BoxGeometry(BOARD_W, BOARD_H, BOARD_D);
  const b = box.toNonIndexed();
  const P = Array.from(b.attributes.position.array);
  const N = Array.from(b.attributes.normal.array);
  const U = Array.from(b.attributes.uv.array);
  const I = [];
  for (let i = 0; i < P.length / 3; i++) I.push(i);
  const hw = BOARD_W / 2, hh = BOARD_H / 2, dz = BOARD_D / 2 + 0.006;
  const quad = (p0, p1, p2, p3, n) => {
    const base = P.length / 3;
    P.push(...p0, ...p1, ...p2, ...p3);
    for (let k = 0; k < 4; k++) N.push(...n);
    U.push(0, 0, 1, 0, 1, 1, 0, 1);
    I.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  quad([-hw, -hh, dz], [hw, -hh, dz], [hw, hh, dz], [-hw, hh, dz], [0, 0, 1]);
  quad([hw, -hh, -dz], [-hw, -hh, -dz], [-hw, hh, -dz], [hw, hh, -dz], [0, 0, -1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeBoundingSphere();
  box.dispose(); b.dispose();
  return g;
}
function buildPostGeo(THREE) {
  const P = [], N = [], U = [], I = [];
  for (const sg of [-1, 1]) {
    const b = new THREE.BoxGeometry(0.07, POST_H, 0.07).toNonIndexed();
    b.translate(sg * 1.35, POST_H / 2, 0);
    const off = P.length / 3;
    P.push(...b.attributes.position.array);
    N.push(...b.attributes.normal.array);
    U.push(...b.attributes.uv.array);
    for (let i = 0; i < b.attributes.position.count; i++) I.push(off + i);
    b.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeBoundingSphere();
  return g;
}
function signMaterial(THREE, tex) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0 });
  if (!tex) {
    m.color = new THREE.Color(0xd8d2c4);
    m.emissive = new THREE.Color(0xffe9c4);
    m.emissiveIntensity = 0.04;
    m.name = 'osm-rh01-plate-noatlas';
    return m;
  }
  const cs = 'vec2(' + (1 / COLS).toFixed(4) + ', ' + (1 / ROWS).toFixed(4) + ')';
  m.map = tex;
  m.emissive = new THREE.Color(0xffffff);
  m.emissiveMap = tex;
  m.emissiveIntensity = 0.25;
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec2 aCell;\n' + s.vertexShader.replace(
      '#include <uv_vertex>',
      '#include <uv_vertex>\n' +
      '#ifdef USE_MAP\n\tvMapUv = vMapUv * ' + cs + ' + aCell;\n#endif\n' +
      '#ifdef USE_EMISSIVEMAP\n\tvEmissiveMapUv = vEmissiveMapUv * ' + cs + ' + aCell;\n#endif');
  };
  m.customProgramCacheKey = () => 'osm-rh01-corner-atlas';
  m.name = 'osm-rh01-corner-sign';
  return m;
}

// --------------------------------------------------------------- props ------
const WOOD = [0.45, 0.32, 0.2], WOOD_D = [0.32, 0.22, 0.14], POLE = [0.55, 0.56, 0.58];
const LACQ = [[0.56, 0.11, 0.11], [0.09, 0.09, 0.11], [0.79, 0.64, 0.15], [0.29, 0.17, 0.09], [0.72, 0.3, 0.12]];
const SILK = [[0.78, 0.16, 0.2], [0.95, 0.72, 0.18], [0.12, 0.6, 0.62], [0.85, 0.3, 0.55], [0.2, 0.35, 0.75], [0.92, 0.88, 0.8], [0.55, 0.2, 0.62], [0.15, 0.62, 0.35]];
const KITEC = [[0.9, 0.55, 0.1], [0.75, 0.15, 0.12], [0.15, 0.45, 0.8], [0.2, 0.65, 0.3], [0.95, 0.85, 0.3]];
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function acc() { return { p: [], n: [], c: [], u: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); A.u.push(uv[i][0], uv[i][1]); }
}
// oriented box on the shop frame (QN04 obb): base-centre, y0 up, w along u,
// d along outward n, h tall; top + 4 sides = 10 tris
function obb(A, bx, y0, bz, s, w, h, d, c) {
  const P = (a, l, y) => [bx + s[2] * a + s[4] * l, y, bz + s[3] * a + s[5] * l];
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2, y1 = y0 + h;
  const ux = s[2], uz = s[3], nx = s[4], nz = s[5];
  q(A, P(x0, z0, y1), P(x1, z0, y1), P(x1, z1, y1), P(x0, z1, y1), 0, 1, 0, c);
  q(A, P(x0, z1, y0), P(x1, z1, y0), P(x1, z1, y1), P(x0, z1, y1), nx, 0, nz, c);
  q(A, P(x1, z0, y0), P(x0, z0, y0), P(x0, z0, y1), P(x1, z0, y1), -nx, 0, -nz, c);
  q(A, P(x1, z1, y0), P(x1, z0, y0), P(x1, z1, y1), P(x1, z1, y1), ux, 0, uz, c);
  q(A, P(x0, z0, y0), P(x0, z1, y0), P(x0, z1, y1), P(x0, z0, y1), -ux, 0, -uz, c);
}
const at = (s, a, l) => [s[0] + s[2] * a + s[4] * l, s[1] + s[3] * a + s[5] * l];
// point on the frame at (a along u, l out, y up)
const P3 = (s, a, l, y) => [s[0] + s[2] * a + s[4] * l, y, s[1] + s[3] * a + s[5] * l];

// lacquer shop (sơn mài): tray table + lacquer trays + nested box stacks
function lacquer(A, s, rnd) {
  const pick = () => LACQ[(rnd() * LACQ.length) | 0];
  const [tx, tz] = at(s, 0, 0.38);
  obb(A, tx, 0, tz, s, 0.95, 0.55, 0.45, WOOD_D);
  obb(A, tx, 0.55, tz, s, 1.0, 0.04, 0.5, [0.85, 0.83, 0.78]);
  const nt = 3 + ((rnd() * 2) | 0);
  for (let k = 0; k < nt; k++) {
    const [px, pz] = at(s, -0.34 + k * (0.68 / Math.max(1, nt - 1)) + (rnd() - 0.5) * 0.04, 0.38 + (rnd() - 0.5) * 0.1);
    obb(A, px, 0.59, pz, s, 0.26, 0.05, 0.26, pick());
    if (rnd() < 0.4) obb(A, px, 0.64, pz, s, 0.2, 0.04, 0.2, pick());
  }
  for (const e of [-1, 1]) {
    const [px, pz] = at(s, e * (0.78 + rnd() * 0.15), 0.3);
    const nb = 2 + ((rnd() * 2) | 0);
    for (let b = 0; b < nb; b++) obb(A, px, b * 0.11, pz, s, 0.32, 0.1, 0.3, pick());
  }
}
// silk shop: folded silk stacks + one hanging banner on a rod
function silk(A, s, rnd) {
  const pick = () => SILK[(rnd() * SILK.length) | 0];
  for (const e of [-1, 1]) {
    const [px, pz] = at(s, e * (0.62 + rnd() * 0.12), 0.28);
    const nb = 3 + ((rnd() * 2) | 0);
    for (let b = 0; b < nb; b++) obb(A, px, b * 0.095, pz, s, 0.36, 0.09, 0.28, pick());
  }
  const bw = 0.5 + rnd() * 0.12, y0 = 1.3 + rnd() * 0.15, y1 = 3.0;
  const [rx, rz] = at(s, 0, 0.16);
  obb(A, rx, y1, rz, s, bw + 0.12, 0.04, 0.04, WOOD);
  const c = pick();
  q(A, P3(s, -bw / 2, 0.17, y0), P3(s, bw / 2, 0.17, y0), P3(s, bw / 2, 0.17, y1), P3(s, -bw / 2, 0.17, y1), s[4], 0, s[5], c);
}
// kite shop (diều): kites leaning on the facade + spool + one flying kite
function kite(A, s, rnd) {
  const pick = () => KITEC[(rnd() * KITEC.length) | 0];
  // leaning kites: diamond quads tilted ~12 deg out from vertical
  for (const e of [-1, 1]) {
    if (rnd() < 0.15) continue;
    const a = e * (0.5 + rnd() * 0.2), lean = 0.16 + rnd() * 0.08;
    const top = P3(s, a, 0.3 + lean, 1.05 + rnd() * 0.15), bot = P3(s, a, 0.28, 0.12);
    const lef = P3(s, a - 0.34, 0.3 + lean * 0.55, 0.6), rig = P3(s, a + 0.34, 0.3 + lean * 0.55, 0.6);
    q(A, top, rig, bot, lef, s[4], 0.2, s[5], pick());
  }
  // spool of kite string
  { const [px, pz] = at(s, 0, 0.34); obb(A, px, 0, pz, s, 0.14, 0.2, 0.14, WOOD); }
  // flying kite over the apron: diamond at y ~6.4, tail ribbons to ~4.3
  const fy = 6.2 + rnd() * 0.5, fl = 1.0 + rnd() * 0.3, fa = (rnd() - 0.5) * 0.6;
  const c = pick();
  const top = P3(s, fa, fl, fy + 0.6), bot = P3(s, fa, fl, fy - 0.6);
  const lef = P3(s, fa - 0.42, fl, fy), rig = P3(s, fa + 0.42, fl, fy);
  q(A, top, rig, bot, lef, s[4], 0.25, s[5], c);
  // cross spars
  const sp = 0.03;
  q(A, P3(s, fa - sp, fl, fy - 0.6), P3(s, fa + sp, fl, fy - 0.6), P3(s, fa + sp, fl, fy + 0.6), P3(s, fa - sp, fl, fy + 0.6), s[4], 0.25, s[5], POLE);
  q(A, P3(s, fa - 0.42, fl, fy - sp), P3(s, fa + 0.42, fl, fy - sp), P3(s, fa + 0.42, fl, fy + sp), P3(s, fa - 0.42, fl, fy + sp), s[4], 0.25, s[5], POLE);
  // tail: 5 ribbons descending with a sine sway
  for (let k = 0; k < 5; k++) {
    const t0 = k / 4, yy = fy - 0.65 - t0 * 1.25;
    const sway = Math.sin(t0 * 5.2 + rnd()) * 0.22;
    const rc = KITEC[(k + 1) % KITEC.length];
    q(A, P3(s, fa + sway - 0.04, fl + sway * 0.4, yy), P3(s, fa + sway + 0.04, fl + sway * 0.4, yy),
      P3(s, fa + sway + 0.04, fl + sway * 0.4, yy - 0.22), P3(s, fa + sway - 0.04, fl + sway * 0.4, yy - 0.22), s[4], 0.25, s[5], rc);
  }
}
// embroidery shop: A-frame rail with hanging cloth + ground frame
function emb(A, s, rnd) {
  const pick = () => SILK[(rnd() * SILK.length) | 0];
  for (const e of [-1, 1]) { const [px, pz] = at(s, e * 0.5, 0.4); obb(A, px, 0, pz, s, 0.07, 1.5, 0.07, WOOD); }
  { const [px, pz] = at(s, 0, 0.4); obb(A, px, 1.44, pz, s, 1.06, 0.05, 0.05, WOOD); }
  const bw = 0.62 + rnd() * 0.1;
  q(A, P3(s, -bw / 2, 0.42, 0.55), P3(s, bw / 2, 0.42, 0.55), P3(s, bw / 2, 0.42, 1.42), P3(s, -bw / 2, 0.42, 1.42), s[4], 0, s[5], pick());
  const [fx, fz] = at(s, 0.78, 0.3);
  obb(A, fx, 0, fz, s, 0.3, 0.26, 0.04, WOOD_D);
  obb(A, fx, 0.03, fz + 0.0, s, 0.24, 0.2, 0.045, pick());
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
function propKind(A, s, rnd, cat) {
  if (cat === 0) lacquer(A, s, rnd);
  else if (cat === 1) silk(A, s, rnd);
  else if (cat === 2) kite(A, s, rnd);
  else emb(A, s, rnd);
}

// ---------------------------------------------------------------- build -----
let _C = null;
function build(THREE) {
  // signs: one InstancedMesh of atlas boards (+ posts for free-standing)
  const canvas = atlasCanvas();
  let tex = null;
  if (canvas) {
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
  }
  const boardGeo = buildBoardGeo(THREE);
  const cell = new Float32Array(SIGNS.length * 2);
  SIGNS.forEach((s, i) => {
    const r = (i / COLS) | 0, c = i % COLS;
    cell[i * 2] = c / COLS;
    cell[i * 2 + 1] = (ROWS - 1 - r) / ROWS;
  });
  boardGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2));
  const board = new THREE.InstancedMesh(boardGeo, signMaterial(THREE, tex), SIGNS.length);
  board.name = 'rh01-corner-boards';
  board.frustumCulled = false;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const PV = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  SIGNS.forEach((s, i) => {
    Q.setFromAxisAngle(UP, s.ry || 0);
    PV.set(s.x, s.m === 's' ? Y_FREE : Y_FACADE, s.z);
    M.compose(PV, Q, S);
    board.setMatrixAt(i, M);
  });
  board.instanceMatrix.needsUpdate = true;
  board.userData.noCast = true;
  const frees = SIGNS.filter((s) => s.m === 's');
  let post = null;
  if (frees.length) {
    post = new THREE.InstancedMesh(buildPostGeo(THREE),
      new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.6, metalness: 0.3 }), frees.length);
    post.name = 'rh01-corner-posts';
    post.frustumCulled = false;
    frees.forEach((s, i) => {
      Q.setFromAxisAngle(UP, s.ry || 0);
      PV.set(s.x, 0, s.z);
      M.compose(PV, Q, S);
      post.setMatrixAt(i, M);
    });
    post.instanceMatrix.needsUpdate = true;
    post.userData.noCast = true;
  }
  // props: ALL shops + junction displays in ONE merged mesh (+1 draw)
  const A = acc();
  const all = SHOPS.concat(JPROPS);
  for (let i = 0; i < all.length; i++) {
    const s = all[i], rnd = mulberry32(0x5248 + i * 7919);
    propKind(A, s, rnd, s[6]);
  }
  const props = new THREE.Mesh(finish(THREE, A), kitMat(THREE));
  props.name = 'rh01-corner-props';
  props.userData.noCast = true;
  const group = new THREE.Group();
  group.name = 'osm-rh01-corner';
  group.add(board);
  if (post) group.add(post);
  group.add(props);
  return { group, count: SIGNS.length + all.length, signs: SIGNS.length, free: frees.length,
    props: all.length, tris: A.p.length / 9, tex: !!tex };
}
export function createRh01Corner(THREE) {
  try {
    if (!_C) _C = build(THREE);
    return _C;
  } catch (e) { return null; }
}