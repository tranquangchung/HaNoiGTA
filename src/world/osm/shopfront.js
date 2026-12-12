// shopfront.js — instanced Old Quarter shopfront dressing.
//
// buildShopfronts(THREE, facadeSegments, seed, opts?) -> { group }
//   facadeSegments: [{ ax, az, bx, bz, floors, nx?, nz? }] — wall segments that
//     face the street. Local frame per segment: +x along a→b, +y up, +z outward
//     from the wall. If nx/nz are omitted, outward = (-dz, dx). When a supplied
//     normal flips that basis (dx*nz - dz*nx < 0) the instance x-axis is
//     mirrored to keep the basis right-handed; pass the street-side normal to
//     avoid it (sign text would read mirrored otherwise).
//   seed: integer — deterministic layout (mulberry32).
//   opts: { radius = 140, px, pz } — when px/pz are finite, segments whose
//     midpoint is farther than `radius` from (px, pz) are skipped. The caller
//     owns the "near the player only" rule: pass the player position (or
//     pre-filter segments) on each rebuild.
//   Returns a THREE.Group with <= 6 InstancedMeshes (awning, sign, lantern,
//     laundry, plant, ac) → <= 6 draw calls whatever the segment count. Vertical
//     sign text comes from a self-contained canvas atlas (4x2 cells, Vietnamese
//     shop names) picked per instance by an `aCell` UV-offset attribute applied
//     through onBeforeCompile (only patched when the atlas texture exists).
//
// Heights match houses.js: SHOP_H = 3.2 (ground-floor band), FLOOR = 3.3.
// Nothing is wired automatically — the caller (e.g. the osm tile builder) adds
// the returned group to the scene and rebuilds it when the player moves.

import { mulberry32 } from '../../core/00_const.js';
import { parkedScooter } from './parked.js';
import { registerGlobe } from './night.js';

const SHOP_H = 3.2;
const FLOOR = 3.3;

// Palettes mirror houses.js and the SIGN_DEFS in 21_textures.js so the
// dressing reads as the same street furniture.
const AWNING_COLS = [0x2f6ea5, 0x3f7a52, 0xa8322a, 0xc9b280, 0x4a6fa5, 0x8a3a2e, 0xd9a441];
// muted scooter body colours seen on OQ kerbs (pho_12 / pho_03)
const SCOOT_COLS = [0xa83232, 0x2a4a8a, 0xd8d8d0, 0x2e2e32, 0x8c1f1f, 0x55606a];
const LAUNDRY_COLS = [0xd94f4f, 0x4f7fd9, 0xe8d9a0, 0x7fc98a, 0xc97fb0, 0xf0f0e8, 0x5fc9c0];
const PLANT_TINTS = [0xffffff, 0xf4f4ee, 0xe6eedd];
const AC_COLS = [0xc8c8c0, 0xb2b2aa, 0xd8d8d0];
const SIGN_CELLS = [
  ['PHỞ BÒ', '#b3402a', '#ffe9b0'],
  ['BÚN CHẢ', '#2c6e49', '#fff3d6'],
  ['CÀ PHÊ', '#4a2c17', '#e8c07a'],
  ['TẠP HÓA', '#1f5fa8', '#ffffff'],
  ['NEM CHẠ', '#b3541e', '#ffe9b0'],
  ['TRÀ ĐÁ', '#2e7d32', '#eaffea'],
  ['BIA HƠI', '#8a1f2d', '#ffd166'],
  ['QUẦN ÁO', '#5b3a8e', '#e8d9ff'],
  // PK01: paper-goods (vàng mã) trade cells — Hang Ma / Hàng Quat style streets
  ['VÀNG MÃ', '#8a1f2d', '#ffd166'],
  ['GIẤY LỄ', '#d9a441', '#7a1c14'],
  ['ĐỒ LỄ', '#b3402a', '#ffe9b0'],
  ['HOA GIẤY', '#c9527a', '#fff3d6'],
];
const FOOD_CELLS = 8; // first N cells are food/retail; the rest are trade-specific
const ATLAS_COLS = 4, ATLAS_ROWS = 3, CELL_W = 128, CELL_H = 384;
const MAX_INSTANCES = 6000; // soft budget across all six meshes

// ---------------------------------------------------------------- atlas ----
// 4x3 grid of vertical (tall) sign cells, canvas row 0 at the TOP. Because
// CanvasTexture flipY puts the canvas top at v=1, instance cell offsets use
// v = (ATLAS_ROWS - 1 - row) / ATLAS_ROWS. Returns null under node (no DOM);
// the sign mesh then renders untextured but everything else still works.
let _atlasCanvas = null, _atlasTried = false;
function atlasCanvas() {
  if (_atlasTried) return _atlasCanvas;
  _atlasTried = true;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = ATLAS_COLS * CELL_W;
  c.height = ATLAS_ROWS * CELL_H;
  const g = c.getContext('2d');
  g.fillStyle = '#141414';
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < SIGN_CELLS.length; i++) {
    const name = SIGN_CELLS[i][0], bg = SIGN_CELLS[i][1], fg = SIGN_CELLS[i][2];
    const cx = (i % ATLAS_COLS) * CELL_W, cy = ((i / ATLAS_COLS) | 0) * CELL_H;
    g.fillStyle = bg;
    g.fillRect(cx, cy, CELL_W, CELL_H);
    const gr = g.createLinearGradient(0, cy, 0, cy + CELL_H);
    gr.addColorStop(0, 'rgba(255,255,255,0.16)');
    gr.addColorStop(1, 'rgba(0,0,0,0.24)');
    g.fillStyle = gr;
    g.fillRect(cx, cy, CELL_W, CELL_H);
    g.strokeStyle = fg;
    g.lineWidth = 5;
    g.strokeRect(cx + 7, cy + 7, CELL_W - 14, CELL_H - 14);
    const chars = name.replace(/\s+/g, '');
    const pad = 26, lh = (CELL_H - pad * 2) / chars.length;
    const fs = Math.min(lh * 0.78, CELL_W * 0.7);
    g.font = 'bold ' + fs.toFixed(0) + 'px "DejaVu Sans", sans-serif';
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let k = 0; k < chars.length; k++) {
      g.fillText(chars[k], cx + CELL_W / 2, cy + pad + lh * (k + 0.5));
    }
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(cx + 7, cy + CELL_H - 15, CELL_W - 14, 8);
  }
  _atlasCanvas = c;
  return c;
}

// ----------------------------------------------------------- geometries ----
// Sloped awning slab: back edge at local z=0 (the wall), front edge hangs
// ~0.16 lower per metre of depth. Instance z-scale stretches the depth.
function buildAwningGeo(THREE) {
  const g = new THREE.BoxGeometry(1, 0.05, 1.1);
  g.rotateX(0.15);
  g.translate(0, 0, 0.55);
  return g;
}

// Vertical hanging sign: two back-to-back quads facing +/-x (readable from
// along the street, board itself sticking out along +z). Unit height 1 in y,
// 0.5 protrusion in z; per-instance scale sets height and protrusion. UVs run
// 0..1 per quad so the aCell offset picks one atlas cell. Quad A faces +x: a
// viewer there looks along -x with right = -z, so u runs z+ -> z-. Quad B is
// the mirror. v=1 (canvas top = first character) is the sign top.
function buildSignGeo(THREE) {
  const P = [], N = [], U = [], I = [];
  const w = 0.25, h = 1; // half-protrusion, full height
  const face = (nx, z0, z1) => {
    const b = P.length / 3;
    P.push(0, 0, z0, 0, 0, z1, 0, h, z1, 0, h, z0);
    for (let k = 0; k < 4; k++) N.push(nx, 0, 0);
    U.push(0, 0, 1, 0, 1, 1, 0, 1);
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  face(1, w, -w);
  face(-1, -w, w);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  return g;
}

function hexRGB(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2));
}

// Minimal merge for small vertex-colored parts (position/normal/uv/color);
// avoids importing BufferGeometryUtils so the module also loads under node.
function mergeSimple(THREE, parts) {
  let vc = 0, ic = 0;
  for (const p of parts) {
    const g = p.geo;
    vc += g.attributes.position.count;
    ic += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(vc * 3), nrm = new Float32Array(vc * 3);
  const uvs = new Float32Array(vc * 2), col = new Float32Array(vc * 3);
  const idx = vc > 65535 ? new Uint32Array(ic) : new Uint16Array(ic);
  let vo = 0, io = 0;
  for (const p of parts) {
    const g = p.geo, pc = g.attributes.position.count;
    pos.set(g.attributes.position.array, vo * 3);
    nrm.set(g.attributes.normal.array, vo * 3);
    if (g.attributes.uv) uvs.set(g.attributes.uv.array, vo * 2);
    for (let i = 0; i < pc; i++) {
      col[(vo + i) * 3] = p.color[0];
      col[(vo + i) * 3 + 1] = p.color[1];
      col[(vo + i) * 3 + 2] = p.color[2];
    }
    const ia = g.index ? g.index.array : null;
    if (ia) {
      for (let i = 0; i < ia.length; i++) idx[io + i] = ia[i] + vo;
      io += ia.length;
    } else {
      for (let i = 0; i < pc; i++) idx[io + i] = i + vo;
      io += pc;
    }
    vo += pc;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

// Potted plant: terracotta pot + squashed icosahedron foliage, vertex colors
// baked (instanceColor then tints near-white for variation). Base at y=0.
function buildPlantGeo(THREE) {
  const pot = new THREE.CylinderGeometry(0.15, 0.11, 0.24, 7);
  pot.translate(0, 0.12, 0);
  const fol = new THREE.IcosahedronGeometry(0.21, 0);
  fol.scale(1, 1.25, 1);
  fol.translate(0, 0.42, 0);
  return mergeSimple(THREE, [
    { geo: pot, color: hexRGB(0x8a4a30) },
    { geo: fol, color: hexRGB(0x3f7a3a) },
  ]);
}

// ----------------------------------------------------------- materials ----
// Sign material with the per-instance atlas-cell UV patch. uv_vertex sets
// vMapUv / vEmissiveMapUv (r152+ UV system); both get the same cell offset so
// the night glow shows the same characters as the albedo.
function signMaterial(THREE, tex) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0 });
  if (!tex) return m;
  const cs = 'vec2(' + (1 / ATLAS_COLS).toFixed(4) + ', ' + (1 / ATLAS_ROWS).toFixed(4) + ')';
  m.map = tex;
  m.emissive = new THREE.Color(0xffffff);
  m.emissiveMap = tex;
  m.emissiveIntensity = 0.18;
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec2 aCell;\n' + s.vertexShader.replace(
      '#include <uv_vertex>',
      '#include <uv_vertex>\n' +
      '#ifdef USE_MAP\n\tvMapUv = vMapUv * ' + cs + ' + aCell;\n#endif\n' +
      '#ifdef USE_EMISSIVEMAP\n\tvEmissiveMapUv = vEmissiveMapUv * ' + cs + ' + aCell;\n#endif');
  };
  m.customProgramCacheKey = () => 'osm-shopfront-sign-atlas';
  m.name = 'osm-shop-sign';
  if (!tex) { m.emissive = new THREE.Color(0xffe9c4); m.emissiveIntensity = 0.04; } // no atlas: warm plate still reads as a lit sign at night
  return m;
}

// Module-level cache: geometries + materials + atlas texture are built once
// per page (THREE is a singleton in the game; node harness passes the same).
let _C = null;
function cache(THREE) {
  if (_C) return _C;
  const canvas = atlasCanvas();
  let tex = null;
  if (canvas) {
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
  }
  const unit = new THREE.BoxGeometry(1, 1, 1);
  _C = {
    tex,
    awning: buildAwningGeo(THREE),
    sign: buildSignGeo(THREE),
    lantern: new THREE.IcosahedronGeometry(1, 0),
    unit,
    plant: buildPlantGeo(THREE),
    scooter: parkedScooter(THREE),
    matAwn: new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 }),
    matSign: signMaterial(THREE, tex),
    matLan: new THREE.MeshStandardMaterial({
      // loop-5: red emissive alone washed to pale pink in daylight (white
      // diffuse under sun) — give the base a red albedo so lanterns read red.
      // E05: driveNight() now owns emissiveIntensity (0.04 day -> 1.69 night),
      // the red albedo keeps the daytime read.
      color: 0xc9281a, roughness: 0.55, emissive: 0xff2a18, emissiveIntensity: 0.04, name: 'osm-shop-lantern',
    }),
    matLau: new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }),
    matPl: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }),
    matAC: new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.3 }),
    matSco: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 }),
    matWire: new THREE.LineBasicMaterial({ color: 0x232323 }),
  };
  return _C;
}

// ------------------------------------------------------------ instance ----
// Compose one instance matrix: columns = (wallDir*sgn*sx, up*sy, normal*sz),
// position, then an optional spin about local x (laundry swing). sgn flips the
// wall axis when a caller-supplied normal would make the basis left-handed.
function place(THREE, m, it) {
  const s = it.sgn;
  m.makeBasis(
    new THREE.Vector3(it.dx * s * it.sx, 0, it.dz * s * it.sx),
    new THREE.Vector3(0, it.sy, 0),
    new THREE.Vector3(it.nx * it.sz, 0, it.nz * it.sz));
  m.setPosition(it.x, it.y, it.z);
  if (it.spin) m.multiply(new THREE.Matrix4().makeRotationX(it.spin));
  return m;
}

// -------------------------------------------------------------- planning ----
// Per-segment decoration rules. All y values are world metres; heights tie to
// SHOP_H/FLOOR so the dressing lines up with houses.js tube houses.
function planSegment(lists, s, rng, budget) {
  const ax = +s.ax, az = +s.az, bx = +s.bx, bz = +s.bz;
  if (![ax, az, bx, bz].every(Number.isFinite)) return;
  const rx = bx - ax, rz = bz - az;
  const L = Math.hypot(rx, rz);
  if (L < 2.2) return;
  const dx = rx / L, dz = rz / L;
  let nx = +s.nx, nz = +s.nz;
  if (!Number.isFinite(nx) || !Number.isFinite(nz) || (nx === 0 && nz === 0)) {
    nx = -dz; nz = dx;
  } else {
    const nl = Math.hypot(nx, nz);
    nx /= nl; nz /= nl;
  }
  const sgn = dx * nz - dz * nx >= 0 ? 1 : -1;
  const floors = Math.max(1, Math.min(9, (s.floors | 0) || 3));
  // optional street profile (profiles.js): density knobs per street
  const P = s.P || null;
  const pAwn = P ? P.shops.awning : 0.88, pLan = P ? P.shops.lanterns : 0.42;
  const style = P ? P.shops.signStyle : 'both';
  const pLau = P ? 0.25 + P.house.plants * 0.5 : 0.45, pAC = P ? P.house.ac : 0.3;
  // PK01: paper-goods trade streets (Hang Ma, Hang Quat) get trade sign cells.
  // One rng() call either way, range 8 for non-paper -> other streets unchanged.
  const kinds = (P && P.shops && P.shops.kinds) || [];
  const paper = kinds.some((k) => /vàng mã|giấy lễ|đồ lễ|hoa giấy/i.test(k));
  const base = { dx, dz, nx, nz, sgn };
  const push = (arr, x, y, z, sx, sy, sz, c, spin, cell) => {
    if (budget.n >= MAX_INSTANCES) return;
    budget.n++;
    arr.push(Object.assign({ x, y, z, sx, sy, sz, c: c == null ? null : c, spin: spin || 0, cell: cell | 0 }, base));
  };

  // --- awnings over the ground-floor bays, lanterns under their front edge
  const bays = Math.max(1, Math.round(L / 4.2));
  for (let i = 0; i < bays; i++) {
    if (rng() > pAwn) continue;
    const t = (i + 0.5) / bays;
    const w = (L / bays) * (0.78 + rng() * 0.16);
    const dep = 0.85 + rng() * 0.5;
    const y = SHOP_H - 0.55 + rng() * 0.15;
    const px = ax + rx * t, pz = az + rz * t;
    // slight downward slope of the front edge, as in pho_12 (canvas awnings sag)
    let ci = (rng() * AWNING_COLS.length) | 0;
    // no two neighbouring awnings (next bay, next house) the same colour
    if (budget.lastAwn === ci)
      ci = (ci + 1 + ((rng() * (AWNING_COLS.length - 1)) | 0)) % AWNING_COLS.length;
    budget.lastAwn = ci;
    push(lists.awn, px + nx * 0.05, y, pz + nz * 0.05, w, 1, dep / 1.1,
      AWNING_COLS[ci], 0.12 + rng() * 0.12);
    if (rng() < pLan) {
      const side = rng() < 0.5 ? -1 : 1, lr = 0.13 + rng() * 0.05;
      push(lists.lan,
        px + nx * dep * 0.9 + dx * side * w * 0.32,
        y - dep * 0.15 - 0.26,
        pz + nz * dep * 0.9 + dz * side * w * 0.32,
        lr, lr * 1.3, lr, null); // ~0.3 m fabric lantern (unit icosahedron)
    }
  }

  // --- vertical blade signs, perpendicular to the street, hung in the
  // second-floor band; a lantern dangles from the bottom tip half the time
  let nSign = L > 7 ? (rng() < 0.75 ? 2 : 1) : (rng() < 0.5 ? 1 : 0);
  if (style === 'board-over-door') nSign = rng() < 0.15 ? 1 : 0;
  else if (style === 'hanging-vertical' && nSign === 0) nSign = 1;
  for (let k = 0; k < nSign; k++) {
    const t = nSign === 1 ? 0.3 + rng() * 0.4 : 0.12 + rng() * 0.76;
    const hgt = 1.25 + rng() * 0.75;
    const sz = 1.05 + rng() * 0.3;
    const off = 0.38 + rng() * 0.1 + 0.25 * sz; // centre: inner edge ~0.1m off wall
    const y = SHOP_H + 0.5 + hgt / 2 + rng() * 0.55;
    const px = ax + rx * t + nx * off, pz = az + rz * t + nz * off;
    push(lists.sign, px, y, pz, 1, hgt, sz, null, 0,
      paper ? FOOD_CELLS + ((rng() * (SIGN_CELLS.length - FOOD_CELLS)) | 0)
        : (rng() * FOOD_CELLS) | 0);
    if (rng() < 0.5) {
      const r = 0.12 + rng() * 0.04;
      push(lists.lan, px, y - hgt / 2 - r * 1.4, pz, r, r * 1.25, r, null);
    }
  }

  // --- balcony laundry on upper floors (thin panels, slight swing)
  for (let f = 1; f < floors; f++) {
    if (rng() > pLau) continue;
    const nCloth = 1 + ((rng() * 3) | 0);
    for (let k = 0; k < nCloth; k++) {
      const t = 0.15 + rng() * 0.7;
      const y = SHOP_H + (f - 1) * FLOOR + 0.9 + rng() * 1.2;
      push(lists.lau,
        ax + rx * t + nx * (0.3 + rng() * 0.18), y, az + rz * t + nz * (0.3 + rng() * 0.18),
        0.4 + rng() * 0.45, 0.55 + rng() * 0.5, 0.03 + rng() * 0.02,
        LAUNDRY_COLS[(rng() * LAUNDRY_COLS.length) | 0], (rng() - 0.5) * 0.36);
    }
  }

  // --- AC condensers high on the wall, at most two per upper floor
  for (let f = 1; f < floors; f++) {
    const nAC = rng() < pAC ? (rng() < 0.4 ? 2 : 1) : 0;
    for (let k = 0; k < nAC; k++) {
      const t = 0.1 + rng() * 0.8;
      const sz = 0.24 + rng() * 0.06;
      push(lists.ac,
        ax + rx * t + nx * (0.12 + sz / 2), SHOP_H + (f - 1) * FLOOR + 2.3 + rng() * 0.5,
        az + rz * t + nz * (0.12 + sz / 2),
        0.6 + rng() * 0.25, 0.4 + rng() * 0.08, sz,
        AC_COLS[(rng() * AC_COLS.length) | 0]);
    }
  }

  // --- potted plants flanking the shopfront at sidewalk level
  const nPlant = L > 5 ? 1 + ((rng() * 2) | 0) : (rng() < 0.5 ? 1 : 0);
  for (let k = 0; k < nPlant; k++) {
    const t = k === 0 ? 0.05 + rng() * 0.08 : 0.87 + rng() * 0.08;
    const sc = 0.55 + rng() * 0.3;
    push(lists.pl,
      ax + rx * t + nx * (0.3 + rng() * 0.12), 0, az + rz * t + nz * (0.3 + rng() * 0.12),
      sc, sc, sc, PLANT_TINTS[(rng() * PLANT_TINTS.length) | 0]);
  }

  // --- parked scooters on the kerb side (dense in the photos, ~every 3 m)
  const nSco = Math.min(4, Math.floor(L / 2.6));
  for (let k = 0; k < nSco; k++) {
    if (rng() > 0.6) continue;
    const t = (k + 0.25 + rng() * 0.5) / nSco;
    const off = 1.05 + rng() * 0.65;
    push(lists.sco, ax + rx * t + nx * off, 0, az + rz * t + nz * off,
      1, 1, 1, SCOOT_COLS[(rng() * SCOOT_COLS.length) | 0]);
  }
}

// ------------------------------------------------------------- assembly ----
function buildMeshes(THREE, C, lists) {
  const group = new THREE.Group();
  group.name = 'osm-shopfronts';
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  const mk = (name, geo, mat, list, cast, recv) => {
    if (!list.length) return;
    let g = geo;
    if (name === 'sign' && C.tex) {
      g = geo.clone();
      const cells = new Float32Array(list.length * 2);
      for (let i = 0; i < list.length; i++) {
        const cell = ((list[i].cell % (ATLAS_COLS * ATLAS_ROWS)) + ATLAS_COLS * ATLAS_ROWS) % (ATLAS_COLS * ATLAS_ROWS);
        cells[i * 2] = (cell % ATLAS_COLS) / ATLAS_COLS;
        cells[i * 2 + 1] = (ATLAS_ROWS - 1 - ((cell / ATLAS_COLS) | 0)) / ATLAS_ROWS;
      }
      g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
    }
    const im = new THREE.InstancedMesh(g, mat, list.length);
    for (let i = 0; i < list.length; i++) {
      im.setMatrixAt(i, place(THREE, m4, list[i]));
      if (list[i].c != null) im.setColorAt(i, col.setHex(list[i].c));
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.name = 'sf_' + name;
    // Instance-aware bounds so the renderer frustum-culls each per-tile mesh
    // (tiles behind the camera stop costing a draw call); falls back to
    // no-cull on three builds without InstancedMesh.computeBoundingSphere.
    if (im.computeBoundingSphere) im.computeBoundingSphere();
    else im.frustumCulled = false;
    im.castShadow = cast;
    im.receiveShadow = recv;
    group.add(im);
  };
  mk('awning', C.awning, C.matAwn, lists.awn, true, true);
  mk('sign', C.sign, C.matSign, lists.sign, true, false);
  mk('lantern', C.lantern, C.matLan, lists.lan, false, false);
  mk('laundry', C.unit, C.matLau, lists.lau, false, true);
  mk('plant', C.plant, C.matPl, lists.pl, false, false);
  mk('ac', C.unit, C.matAC, lists.ac, true, false);
  mk('scooter', C.scooter, C.matSco, lists.sco, true, true);
  return group;
}

// Wire bundles: the defining OQ streetscape detail. Per kept segment one
// sagging run along the facade plus up to two cross-street bundles to the
// nearest opposing facades (4-14 m apart). Returns flat xyz pairs for
// LineSegments; sag via one mid point per span.
function planWires(segs, rng, radius, px, pz) {
  const keep = [];
  for (const s of segs || []) {
    const ax = +s.ax, az = +s.az, bx = +s.bx, bz = +s.bz;
    if (![ax, az, bx, bz, +s.nx, +s.nz].every(Number.isFinite)) continue;
    if (px !== null) {
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (Math.hypot(mx - px, mz - pz) > radius) continue;
    }
    keep.push(s);
  }
  const V = [];
  const run = (x0, y0, z0, x1, y1, z1, sag) => {
    const N = 5; // a smooth parabola, not a kinked V
    for (let k = 0, a = [x0, y0, z0]; k < N; k++) {
      const t = (k + 1) / N, b = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 4 * sag * t * (1 - t), z0 + (z1 - z0) * t];
      V.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      a = b;
    }
  };
  for (const s of keep) {
    const ax = +s.ax, az = +s.az, bx = +s.bx, bz = +s.bz;
    const nx = +s.nx, nz = +s.nz;
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 2) continue;
    // wires stay under their own roof line: 3.2 m ground + 3.3 m per extra floor
    const roofY = 3.2 + (Math.max(1, Math.min(9, (+s.floors | 0) || 3)) - 1) * 3.3;
    const y = Math.min(5.5 + rng() * 0.4, roofY - 0.6); // bundles follow the fronts at one height
    const ox = nx * 0.22, oz = nz * 0.22;
    const sag = 0.3 + rng() * 0.35;
    for (let k = 0; k < 4; k++) run(ax + ox, y - k * 0.09, az + oz, bx + ox, y - k * 0.09, bz + oz, sag * (0.5 + k * 0.3));
    let cross = y >= 4.5 && rng() < 0.22 ? 1 : 2; // ~1 house in 5 drops a wire across; never from a low front
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    for (let j = 0; j < keep.length && cross < 2; j++) {
      const o = keep[j];
      if (o === s) continue;
      if (nx * (+o.nx) + nz * (+o.nz) > -0.7) continue; // need opposing facades
      const omx = ((+o.ax) + (+o.bx)) / 2, omz = ((+o.az) + (+o.bz)) / 2;
      const d = Math.hypot(omx - mx, omz - mz);
      if (d < 4 || d > 14) continue;
      const roofO = 3.2 + (Math.max(1, Math.min(9, (+o.floors | 0) || 3)) - 1) * 3.3;
      if (roofO < 5.5) continue; // far end needs a wall to land on above head height
      run(mx, y, mz, omx, Math.min(5.2 + rng() * 2.4, roofO - 0.6), omz, 0.35 + rng() * 0.4);
      cross++;
    }
  }
  return V;
}

export function buildShopfronts(THREE, facadeSegments, seed, opts) {
  const C = cache(THREE);
  registerGlobe(C.matSign); registerGlobe(C.matLan); // E05: build-time — dispose() empties nightGlobes, _C survives
  const rng = mulberry32(((seed >>> 0) || 1) + 0x9e3779b9);
  const radius = opts && Number.isFinite(opts.radius) ? opts.radius : 140;
  const px = opts && Number.isFinite(opts.px) ? opts.px : null;
  const pz = opts && Number.isFinite(opts.pz) ? opts.pz : null;
  const lists = { awn: [], sign: [], lan: [], lau: [], pl: [], ac: [], sco: [] };
  const budget = { n: 0 };
  for (const s of facadeSegments || []) {
    if (px !== null) {
      const mx = ((+s.ax || 0) + (+s.bx || 0)) / 2, mz = ((+s.az || 0) + (+s.bz || 0)) / 2;
      if (Math.hypot(mx - px, mz - pz) > radius) continue;
    }
    planSegment(lists, s, rng, budget);
  }
  const group = buildMeshes(THREE, C, lists);
  // wires are one LineSegments per tile (geometry is per-call → disposed with
  // the tile via osm_city's sf_wires hook)
  const wv = planWires(facadeSegments, rng, radius, px, pz);
  if (wv.length) {
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wv, 3));
    const ls = new THREE.LineSegments(wg, C.matWire);
    ls.name = 'sf_wires';
    group.add(ls);
  }
  return { group, counts: Object.fromEntries(
    Object.entries(lists).map(([k, v]) => [k, v.length])) };
}

export { SIGN_CELLS, AWNING_COLS };