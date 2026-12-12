// rp03_corner/index.js — RP03 [WAVE 61]: the Nguyen Huu Huan x Ly Thai To x
// Lo Su corner (214.5,-293.5) finally reads like the cafe street it is. The
// OSM extract has 12 cafes, 2 ATM and 1 book-cafe POIs around this junction
// but none of them were physically rendered; PY11 only boards banks. Data =
// rp03_data.js (tile pois kinds cafe/coffee/books/bookstore/atm within 200 m,
// names verbatim, frontage frames + street furniture baked offline).
//
// Look: one shared canvas atlas (8x8 cells of 256x48) on ONE InstancedMesh —
// cafe boards in warm shop palettes, the book cafe in green/gold, the ATMs in
// their bank brand colours with a gold rim; posts, cafe tables + stools, ATM
// cabinets and the book rack merge into ONE vertex-coloured mesh. +2 draw
// calls, always in the render list (frustumCulled=false, trivial count).
// Contract like the other osm/ modules: createRp03Corner(THREE) never throws,
// returns {group, count, props, tex} or null.
import { PLATES, PROPS } from './rp03_data.js';

const COLS = 8, ROWS = 8, CW = 256, CH = 48;
const BOARD_W = 3.2, BOARD_H = 0.6, BOARD_D = 0.1;
const Y_FACADE = 3.6;          // board centre over the shop band (PY11 rule)
const Y_FREE = 2.9;            // free-standing board centre on two posts

// cafe palettes — warm old-quarter shopfronts, deterministic per name
const CAFE_PALETTES = [
  { bg: '#5b3a29', fg: '#f5e6c8' },  // coffee brown / cream
  { bg: '#274233', fg: '#e8d48b' },  // deep green / gold
  { bg: '#7a1f2b', fg: '#f2e3c2' },  // wine red / cream
  { bg: '#1f3a5f', fg: '#f0e6d0' },  // navy / ivory
  { bg: '#8a5a33', fg: '#fff3dd' },  // caramel / white
];
const BOOK = { bg: '#1e4d2b', fg: '#e8d48b' };
// ATM brand tints — same mapping PY11 uses for bank boards (approximate, no
// web at build time), gold rim marks the category
const BRANDS = [
  [/vietcombank|agribank|bac a bank|^mb\b/i, '#007a33'],
  [/techcombank|sacombank/i, '#c8102e'],
  [/vietinbank|bidv|eximbank/i, '#005baa'],
];
function styleOf(k, n) {
  if (k === 'B') return { ...BOOK, edge: '#e8d48b' };
  if (k === 'A') {
    for (const [re, bg] of BRANDS) if (re.test(n)) return { bg, fg: '#ffffff', edge: '#ffd94a' };
    return { bg: '#0d3f7a', fg: '#ffffff', edge: '#ffd94a' };
  }
  let h = 0;
  for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) | 0;
  const p = CAFE_PALETTES[Math.abs(h) % CAFE_PALETTES.length];
  return { ...p, edge: p.fg };
}

// --------------------------------------------------------------- atlas ------
function atlasCanvas() {
  if (typeof document === 'undefined' || !document.createElement) return null;
  try {
    const cv = document.createElement('canvas');
    cv.width = COLS * CW; cv.height = ROWS * CH;
    const g = cv.getContext('2d');
    if (!g) return null;
    const n = Math.min(PLATES.length, COLS * ROWS);
    for (let i = 0; i < COLS * ROWS; i++) {
      const x0 = (i % COLS) * CW, y0 = ((i / COLS) | 0) * CH;
      g.fillStyle = '#101418'; g.fillRect(x0, y0, CW, CH);   // unused cells: dark plate
      const s = i < n ? PLATES[i] : null;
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
// flipped so the name reads from behind) — same construction as PY11.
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

// one merged vertex-coloured mesh for all street furniture. Each part is a
// transformed non-indexed geometry appended into position/normal/color arrays.
function buildPropsMesh(THREE) {
  const P = [], N = [], C = [];
  const col = new THREE.Color();
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const PV = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);
  const push = (geo, hex) => {
    col.set(hex);
    const p = geo.attributes.position.array, n = geo.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); C.push(col.r, col.g, col.b); }
    geo.dispose();
  };
  const at = (geo, x, z, ry) => {           // rotate around Y then translate
    Q.setFromAxisAngle(UP, ry || 0);
    PV.set(x, 0, z);
    M.compose(PV, Q, S1);
    geo.applyMatrix4(M);
    return geo;
  };
  const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g.toNonIndexed(); };
  const cyl = (r, h, x, y, z, seg) => { const g = new THREE.CylinderGeometry(r, r, h, seg || 10); g.translate(x, y, z); return g.toNonIndexed(); };
  for (const p of PROPS) {
    if (p.t === 'table') {
      push(at(cyl(0.42, 0.05, 0, 0.75, 0, 12), p.x, p.z, p.ry), '#8a6a45');
      push(at(cyl(0.05, 0.72, 0, 0.37, 0), p.x, p.z, p.ry), '#3a3f45');
      push(at(cyl(0.24, 0.04, 0, 0.02, 0), p.x, p.z, p.ry), '#3a3f45');
    } else if (p.t === 'stool') {
      push(at(cyl(0.17, 0.06, 0, 0.46, 0), p.x, p.z, p.ry), '#6b5335');
      push(at(cyl(0.04, 0.43, 0, 0.22, 0), p.x, p.z, p.ry), '#3a3f45');
    } else if (p.t === 'cabinet') {
      push(at(box(0.9, 1.9, 0.5, 0, 0.95, 0), p.x, p.z, p.ry), '#123c6e');
      push(at(box(0.66, 0.44, 0.04, 0, 1.32, 0.26), p.x, p.z, p.ry), '#d8d2c4');
      push(at(box(0.5, 0.1, 0.04, 0, 0.95, 0.26), p.x, p.z, p.ry), '#8f9aa5');
    } else if (p.t === 'rack') {
      push(at(box(1.6, 1.2, 0.35, 0, 0.6, 0), p.x, p.z, p.ry), '#2c4a35');
      for (const y of [0.35, 0.7, 1.05]) push(at(box(1.5, 0.05, 0.3, 0, y, 0.03), p.x, p.z, p.ry), '#d8c9a3');
    }
  }
  // sign posts: two 7 cm posts at x = +-1.35 under every free-standing board
  for (const s of PLATES) {
    if (s.m !== 's') continue;
    for (const sg of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.07, Y_FREE + 0.1, 0.07);
      g.translate(sg * 1.35, (Y_FREE + 0.1) / 2, 0);
      push(at(g.toNonIndexed(), s.x, s.z, s.ry), '#2a2f36');
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeBoundingSphere();
  return g;
}

// ------------------------------------------------------------ material ------
// per-instance atlas cell, same UV patch as PY11 / shopfront.js (r152+ uv_vertex)
function signMaterial(THREE, tex) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0 });
  if (!tex) {   // node smoke / no DOM: plain warm plate, no map
    m.color = new THREE.Color(0xd8d2c4);
    m.emissive = new THREE.Color(0xffe9c4);
    m.emissiveIntensity = 0.04;
    m.name = 'osm-rp03-plate-noatlas';
    return m;
  }
  const cs = 'vec2(' + (1 / COLS).toFixed(4) + ', ' + (1 / ROWS).toFixed(4) + ')';
  m.map = tex;
  m.emissive = new THREE.Color(0xffffff);
  m.emissiveMap = tex;
  m.emissiveIntensity = 0.25;   // night readability, same trick as PY11
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec2 aCell;\n' + s.vertexShader.replace(
      '#include <uv_vertex>',
      '#include <uv_vertex>\n' +
      '#ifdef USE_MAP\n\tvMapUv = vMapUv * ' + cs + ' + aCell;\n#endif\n' +
      '#ifdef USE_EMISSIVEMAP\n\tvEmissiveMapUv = vEmissiveMapUv * ' + cs + ' + aCell;\n#endif');
  };
  m.customProgramCacheKey = () => 'osm-rp03-corner-atlas';
  m.name = 'osm-rp03-corner-sign';
  return m;
}

// ---------------------------------------------------------------- build -----
let _C = null;
function build(THREE) {
  const n = Math.min(PLATES.length, COLS * ROWS);
  const canvas = atlasCanvas();
  let tex = null;
  if (canvas) {
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
  }
  const boardGeo = buildBoardGeo(THREE);
  const cell = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const r = (i / COLS) | 0, c = i % COLS;
    cell[i * 2] = c / COLS;
    cell[i * 2 + 1] = (ROWS - 1 - r) / ROWS;   // flipY: row 0 = canvas top
  }
  boardGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2));
  const board = new THREE.InstancedMesh(boardGeo, signMaterial(THREE, tex), n);
  board.name = 'rp03-plates';
  board.frustumCulled = false;                  // corner content; 14 instances
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const PV = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < n; i++) {
    const s = PLATES[i];
    Q.setFromAxisAngle(UP, s.ry || 0);          // board front (+z) -> outward normal
    PV.set(s.x, s.m === 's' ? Y_FREE : Y_FACADE, s.z);
    M.compose(PV, Q, S);
    board.setMatrixAt(i, M);
  }
  board.instanceMatrix.needsUpdate = true;
  board.userData.noCast = true;
  const propsGeo = buildPropsMesh(THREE);
  const props = new THREE.Mesh(propsGeo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.7, metalness: 0.05, name: 'osm-rp03-props',
  }));
  props.name = 'rp03-props';
  props.frustumCulled = false;
  props.userData.noCast = true;
  const group = new THREE.Group();
  group.name = 'osm-rp03-corner';
  group.add(board);
  group.add(props);
  return { group, count: n, props: PROPS.length, tex: !!tex };
}

export function createRp03Corner(THREE) {
  try {
    if (!_C) _C = build(THREE);
    return _C;
  } catch (e) { return null; }   // cosmetic module: never break the city build
}