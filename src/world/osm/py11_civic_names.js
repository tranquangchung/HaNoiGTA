// py11_civic_names.js — PY11 [WAVE 29]: real police posts, post offices and
// banks in the Hoan Kiem box get their OSM name boards, so the civic frontage
// finally reads like the street it is instead of only the shop-sign atlas
// incidental names. Data = assets/osm tile pois (kinds police / post_office /
// bank) baked verbatim into py11_sign_data.js (45 boards: 38 bank, 6 post,
// 1 police; web was blocked at build time — names are the extract's own).
//
// Look: one shared canvas atlas (8x8 cells of 256x48, uppercase, brand-
// coloured) on two InstancedMeshes — facade boards (36) hung at first-floor
// height over the shop band, free-standing boards (9, on two posts) where the
// extract has no building footprint (east-of-lake blocks). +2 draw calls,
// city-wide, always in the render list (frustumCulled=false, trivial count).
// Contract like the other osm/ modules: createPy11Civics(THREE) never throws,
// returns {group, count, free, tex} or null.
import { SIGNS } from './py11_sign_data.js';

const COLS = 8, ROWS = 8, CW = 256, CH = 48;
const BOARD_W = 3.2, BOARD_H = 0.6, BOARD_D = 0.1;
const Y_FACADE = 3.6;          // board centre: 3.3..3.9, clear of the 3.2 m shop band
const Y_FREE = 2.9;            // free-standing board centre: 2.6..3.2
const POST_H = 2.6;

// category plates: Cong an red/gold, VNPost blue/gold
const CAT = {
  P: { bg: '#a01f24', fg: '#ffd94a', edge: '#f7d34a' },
  O: { bg: '#0d4c92', fg: '#ffd94a', edge: '#ffd94a' },
};
// bank brand tints — approximate (no web at build time), flagged in done.txt
const BRANDS = [
  [/vietcombank|agribank|bac a bank|^mb\b/i, '#007a33', '#ffffff'],
  [/techcombank|sacombank/i, '#c8102e', '#ffffff'],
  [/vietinbank|bidv|eximbank/i, '#005baa', '#ffffff'],
];
function styleOf(k, n) {
  if (CAT[k]) return CAT[k];
  for (const [re, bg, fg] of BRANDS) if (re.test(n)) return { bg, fg, edge: fg };
  return { bg: '#1f3350', fg: '#ffffff', edge: '#ffffff' };
}

// --------------------------------------------------------------- atlas ------
function atlasCanvas() {
  if (typeof document === 'undefined' || !document.createElement) return null;
  try {
    const cv = document.createElement('canvas');
    cv.width = COLS * CW; cv.height = ROWS * CH;
    const g = cv.getContext('2d');
    if (!g) return null;
    for (let i = 0; i < COLS * ROWS; i++) {
      const x0 = (i % COLS) * CW, y0 = ((i / COLS) | 0) * CH;
      g.fillStyle = '#101418'; g.fillRect(x0, y0, CW, CH);   // unused cells: dark plate
      const s = SIGNS[i];
      if (!s) continue;
      const st = styleOf(s.k, String(s.n));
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
  } catch (e) { return null; }   // no DOM / no fonts: geometry-only fallback
}

// ------------------------------------------------------------ geometry ------
// board = thin box body + front quad (+z, atlas) + back quad (-z, atlas, u
// flipped so the name reads correctly from behind). All faces sample the same
// atlas cell, so the 10 cm rim shows the plate colour.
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
// two 7 cm posts, x = +-1.35, ground to POST_H (free-standing boards only)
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

// ------------------------------------------------------------ material ------
// per-instance atlas cell, same UV patch as shopfront.js (r152+ uv_vertex)
function signMaterial(THREE, tex) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0 });
  if (!tex) {   // node smoke / no DOM: plain warm plate, no map
    m.color = new THREE.Color(0xd8d2c4);
    m.emissive = new THREE.Color(0xffe9c4);
    m.emissiveIntensity = 0.04;
    m.name = 'osm-py11-plate-noatlas';
    return m;
  }
  const cs = 'vec2(' + (1 / COLS).toFixed(4) + ', ' + (1 / ROWS).toFixed(4) + ')';
  m.map = tex;
  m.emissive = new THREE.Color(0xffffff);
  m.emissiveMap = tex;
  m.emissiveIntensity = 0.25;   // night readability, same trick as shopfront
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec2 aCell;\n' + s.vertexShader.replace(
      '#include <uv_vertex>',
      '#include <uv_vertex>\n' +
      '#ifdef USE_MAP\n\tvMapUv = vMapUv * ' + cs + ' + aCell;\n#endif\n' +
      '#ifdef USE_EMISSIVEMAP\n\tvEmissiveMapUv = vEmissiveMapUv * ' + cs + ' + aCell;\n#endif');
  };
  m.customProgramCacheKey = () => 'osm-py11-civic-atlas';
  m.name = 'osm-py11-civic-sign';
  return m;
}

// ---------------------------------------------------------------- build -----
let _C = null;
function build(THREE) {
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
    cell[i * 2 + 1] = (ROWS - 1 - r) / ROWS;   // flipY: row 0 = canvas top
  });
  boardGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2));
  const board = new THREE.InstancedMesh(boardGeo, signMaterial(THREE, tex), SIGNS.length);
  board.name = 'py11-civic-boards';
  board.frustumCulled = false;                  // spans the map; 45 instances
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const PV = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  SIGNS.forEach((s, i) => {
    Q.setFromAxisAngle(UP, s.ry || 0);          // board front (+z) -> outward normal
    PV.set(s.x, s.m === 's' ? Y_FREE : Y_FACADE, s.z);
    M.compose(PV, Q, S);
    board.setMatrixAt(i, M);
  });
  board.instanceMatrix.needsUpdate = true;
  board.userData.noCast = true;
  const frees = SIGNS.filter((s) => s.m === 's');
  const post = new THREE.InstancedMesh(buildPostGeo(THREE),
    new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.6, metalness: 0.3 }), frees.length);
  post.name = 'py11-civic-posts';
  post.frustumCulled = false;
  frees.forEach((s, i) => {
    Q.setFromAxisAngle(UP, s.ry || 0);
    PV.set(s.x, 0, s.z);
    M.compose(PV, Q, S);
    post.setMatrixAt(i, M);
  });
  post.instanceMatrix.needsUpdate = true;
  post.userData.noCast = true;
  const group = new THREE.Group();
  group.name = 'osm-civic-signs';
  group.add(board);
  if (frees.length) group.add(post);
  return { group, count: SIGNS.length, free: frees.length, tex: !!tex };
}

export function createPy11Civics(THREE) {
  try {
    if (!_C) _C = build(THREE);
    return _C;
  } catch (e) { return null; }   // cosmetic module: never break the city build
}