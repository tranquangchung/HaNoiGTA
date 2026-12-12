// qk09_dknt.js — QK09 (WAVE 40): Dong Kinh Nghia Thuc square — granite tile
// field, two fountains, flower planters. Base int/v10; pattern cloned from
// ps09_square.js (PS09, WAVE 21): tile gate, MAT singleton, M/bake merge,
// Y-level contract, budget.
//
// TASK: "Hanoi real fountains, flower beds and pavement tiles around Dong
// Kinh Nghia Thuc square matched to photos" (BACKLOG.md:758; no photo refs,
// no OSM ids on the task line).
//
// PLACEMENT (data-first, chairman principle "cang giong that cang tot"):
// the square wraps the post-office corner where Đinh Lễ street begins.
// Anchors: 0 KM marker POI (119.3, 235.6), L11 stele (104.7, 273.5),
// Đinh Lễ start (100.9, 304.9). Solver-proven open field (0.5 m grid,
// offline solver, scratch fp4): ~674 m2 north/east of the post-office band
// along Đinh Lễ + strips south of the street; bbox R below is entirely
// inside tile "0,0". Every tile cell is runtime-tested against FROZEN
// exclusion data (4 building rings ... 11 rings incl. neighbours, asphalt
// seg-dist >= w/2+0.35, no green rings in range) — tiles never cover a
// building, never enter carriageway, never block a footway.
//
// FOUNTAIN HONESTY NOTE: no fountain is documented in tiles/OSM/photos for
// this square; the task text demands fountains, so two are built in the
// two widest nodes of the field (east slot + west pocket between Đinh Lễ
// and the DTH junction), colonial-basin style. Flagged in done.txt per
// "khong chac thi bao, khong doan".
//
// Y-LEVELS (index.js ribbons): water 0.02, green 0.035, footway 0.045,
// pedestrian 0.055, asphalt per ROAD_Y. Tile slabs: bottom -0.059, top
// 0.041 (PS09 slab contract) — BELOW footway 0.045, so footway ribbons
// render on top as inlays; no two coplanar faces anywhere -> no z-fighting.
// Furniture stands on tile top 0.041 and casts shadow (separate mesh).
//
// BUDGET: exactly 2 merged meshes -> +2 draws (cap +6), 0 colliders
// (PS09/CV08 precedent), paving mesh userData.noCast = true. Deterministic:
// no runtime RNG (sin hash per tile index), no reads of tile JSON at build
// time beyond the frozen constants below.
//
// Tile gate: ctx.key "i,j" (index.js:837 + decor.js:50, TILE 500); R lies
// fully inside tile "0,0" — every other tile returns [] cheaply.

const TILE = 500;

const R = [97, 294, 170, 331]; // plaza bbox x0,z0,x1,z1 — entirely inside tile "0,0"
// Frozen from t_0_0.json by solver5.py (2026-12-12): roads/footways within bbox+25m,
// building rings within bbox+15m. Widths are FULL metres as stored in the tile JSON.
const ASPH = [
  [7.5, [
    [100.9,304.9], [284.5,372.2]
  ]],
  [16.5, [
    [82.1,349.3], [91.3,301.7], [99.9,234.9], [118.4,114.8], [127.8,61.1], [135.6,4]
  ]],
  [16.5, [
    [77.5,366.1], [82.1,349.3]
  ]],
  [7.5, [
    [91.3,301.7], [100.9,304.9]
  ]],
];
const FOOT = [
  [1.8, [
    [73,343.5], [92.7,348.1]
  ]],
  [1.8, [
    [205.4,348.5], [113.4,314], [106.7,313.8], [102.6,314.7], [100.5,317.3], [98.7,321.4], [92.3,360.9], [92.5,364.6],
    [93.7,367], [96.5,369.7], [102.8,372.5], [190.5,397.9]
  ]],
  [1.8, [
    [102,289.5], [101.8,293], [103,296.9], [105,299], [111.8,302.9], [279.9,365.4], [283.6,365.5], [285.5,363.1],
    [305.7,300.8], [334.9,203.9], [332.6,202.2], [239.9,186.8], [123.7,169.5], [121,169.9], [119.6,171.9], [119.2,174.7],
    [102,289.5]
  ]],
  [1.8, [
    [104.4,309.9], [107.3,302.5]
  ]],
  [1.8, [
    [81.4,267.5], [78,298.3]
  ]],
  [1.8, [
    [78,298.3], [69.1,339.2]
  ]],
  [1.8, [
    [70.4,292.7], [74.2,270.2]
  ]],
  [1.8, [
    [74.2,270.2], [84.9,192.1]
  ]],
  [1.8, [
    [74.2,270.6], [80.7,271.7]
  ]],
  [1.8, [
    [70.7,290.7], [78.9,289.2]
  ]],
  [1.5, [
    [164.3,327.9], [155.4,357.9]
  ]],
  [1.8, [
    [67.6,341.8], [73,343.5]
  ]],
  [1.8, [
    [92.7,348.1], [94.6,348.5]
  ]],
  [1.8, [
    [102.6,314.7], [104.4,309.9]
  ]],
  [1.8, [
    [107.3,302.5], [107.9,301]
  ]],
];
const BLD = [
  [
    [157.6,290.8], [155.1,299.2], [160,300.6], [158.8,305], [166,307.1], [167.3,302.7], [172.2,304.1], [174.6,295.7],
    [157.6,290.8]
  ],
  [
    [144.6,310.5], [111.8,298.9], [109.2,297.5], [107.2,293.3], [109.2,278.3], [107.9,278.1], [119,196.9], [137.3,199.5],
    [133.9,224.9], [131,224.5], [127.9,247.9], [130.3,248.2], [125.9,281], [121,280.2], [120.2,286.4], [123.8,293.6],
    [147.6,302.3], [144.6,310.5]
  ],
  [
    [121,280.2], [107.9,278.1], [119,196.9], [137.3,199.5], [133.9,224.9], [131,224.5], [127.9,247.9], [130.3,248.2],
    [125.9,281], [121,280.2]
  ],
  [
    [152.8,332.1], [161.2,334.7], [156.8,349.6], [148.2,347], [152.8,332.1]
  ],
  [
    [135,380.7], [151.4,330.2], [109.7,315.3], [100.3,320.8], [94.6,360.2], [103.2,371.2], [135,380.7]
  ],
  [
    [174.2,307.2], [169.8,319.6], [176.8,322.1], [179,316.2], [203,324.9], [205.3,318.2], [174.2,307.2]
  ],
  [
    [184.2,272.4], [181.9,287.1], [169.6,285.2], [171.6,272.5], [173.4,272.8], [173.7,270.8], [184.2,272.4]
  ],
  [
    [185,343.4], [199.7,347.9], [195.3,362.3], [180.6,357.9], [185,343.4]
  ],
  [
    [163.4,338], [175,341.5], [168.2,363.9], [156.6,360.4], [163.4,338]
  ],
  [
    [184.2,342.5], [178.2,362.1], [170.9,359.9], [176.9,340.3], [184.2,342.5]
  ],
  [
    [175.7,325.2], [179,316.2], [223.8,332.4], [224.5,330.5], [230.8,332.7], [226.9,343.8], [220.4,341.5], [221,339.8],
    [204,333.6], [203.5,335.4], [198.2,333.4], [198.8,331.6], [182,325.5], [181.3,327.3], [175.7,325.2]
  ],
];

let MAT = null; // module-cached vertex-colour material (singleton; PS09 :82)

// sRGB hex -> linear happens per part inside bake() (PS09 :101-103 pattern).
const COL = {
  field: 0xa9a59b, // light grey granite (Hanoi colonial-square palette)
  fieldAlt: 0x9d998f,
  worn: 0x96928a, // sparse worn patch
  edge: 0x807c72, // darker border band auto-drawn along every plaza edge
  stone: 0xb5b0a2, // fountain limestone
  stoneD: 0x8f8a7c, // fountain base / planter body
  water: 0x51807a,
  soil: 0x4a3b2c,
  flower: [0xc0392b, 0xd4a017, 0x8e6bab, 0xe8e4da],
};

// Compose matrix: translate + scale + optional yaw about Y (PS09 M + ry).
// A box whose long axis is X, yawed by ry, points along (cos ry, 0, -sin ry).
function M(THREE, x, y, z, sx, sy, sz, ry) {
  const q = new THREE.Quaternion();
  if (ry) q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
}

// Merge consumed parts into one indexed vertex-coloured geometry
// (clone of PS09 bake :94-126; sRGB->linear pow 2.2, renormalise normals,
// dispose sources).
function bake(THREE, parts, name, noCast) {
  const pos = [], nrm = [], col = [], idx = [];
  let v = 0;
  for (const p of parts) {
    const g = p.g;
    g.applyMatrix4(p.m); // normals follow via normalMatrix (inverse transpose)
    const pa = g.getAttribute('position'), na = g.getAttribute('normal'), ix = g.getIndex();
    const cr = Math.pow(((p.col >> 16) & 255) / 255, 2.2),
      cg = Math.pow(((p.col >> 8) & 255) / 255, 2.2),
      cb = Math.pow((p.col & 255) / 255, 2.2);
    for (let i = 0; i < pa.count; i++) {
      let x = na.getX(i), y = na.getY(i), z = na.getZ(i);
      const l = Math.hypot(x, y, z) || 1; // renormalise after non-uniform scale
      pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
      nrm.push(x / l, y / l, z / l);
      col.push(cr, cg, cb);
    }
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + v);
    else for (let i = 0; i < pa.count; i++) idx.push(i + v);
    v += pa.count;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, MAT);
  mesh.name = name;
  if (noCast) mesh.userData.noCast = true;
  return mesh;
}

// ---- frozen-data geometry predicates (solver5.py parity) ----
function inPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function segD(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
  if (L2 === 0) return Math.hypot(px - a[0], pz - a[1]);
  const u = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / L2));
  return Math.hypot(px - (a[0] + u * dx), pz - (a[1] + u * dz));
}
function openAt(x, z) {
  for (const r of BLD) if (inPoly(x, z, r)) return false;
  for (const rec of ASPH) {
    const pts = rec[1];
    for (let i = 0; i < pts.length - 1; i++)
      if (segD(x, z, pts[i], pts[i + 1]) < rec[0] / 2 + 0.35) return false;
  }
  return true; // no green rings within bbox+15 m (solver5: grn=0)
}
function footAt(x, z) {
  for (const rec of FOOT) {
    const pts = rec[1];
    for (let i = 0; i < pts.length - 1; i++)
      if (segD(x, z, pts[i], pts[i + 1]) < rec[0] / 2 + 0.3) return true;
  }
  return false;
}
function hash(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// ---- tile field: 1 m granite slabs over the solver-proven open ground ----
// 5-sample conservative openness (centre + 4 corners inset 0.44) so a slab
// never overhangs a building wall or carriageway edge. Border tiles (any
// 4-neighbour cell non-open) get the darker band -> automatic curb-line
// along every plaza edge. ~949 slabs, one merged mesh, noCast.
function buildTiles(THREE) {
  const parts = [];
  const nx = Math.round(R[2] - R[0]), nz = Math.round(R[3] - R[1]); // 73 x 37
  const CORN = [[0.44, 0.44], [0.44, -0.44], [-0.44, 0.44], [-0.44, -0.44]];
  const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const x = R[0] + ix + 0.5, z = R[1] + iz + 0.5;
    let ok = openAt(x, z);
    if (ok) for (const c of CORN) if (!openAt(x + c[0], z + c[1])) { ok = false; break; }
    if (!ok) continue;
    let border = false;
    for (const n of NB) if (!openAt(x + n[0], z + n[1])) { border = true; break; }
    const h = hash(ix * 15731 + iz * 789221);
    const col = border ? COL.edge : h < 0.05 ? COL.worn : h < 0.55 ? COL.field : COL.fieldAlt;
    parts.push({ g: new THREE.BoxGeometry(1, 0.1, 1), m: M(THREE, x, -0.009, z), col });
  }
  return bake(THREE, parts, 'qk09_tiles', true);
}

// ---- furniture: 2 fountains + 8 planters (all validated open, off-footway
// by solver5/solver6; positions frozen) ----
const TY = 0.041; // tile top — furniture base plane
// F1 main basin (east slot node), colonial style: floor, 4 walls (N/S full
// length, E/W butted between -> no overlapping faces), water, pedestal,
// upper basin, finial. Top ~1.3 m above paving.
function fountainMain(THREE, parts, x, z) {
  const s = 2.6, t = 0.28, wh = 0.55;
  parts.push({ g: new THREE.BoxGeometry(s, 0.12, s), m: M(THREE, x, TY + 0.06, z), col: COL.stoneD });
  for (const sz of [-1, 1]) parts.push({ g: new THREE.BoxGeometry(s, wh, t), m: M(THREE, x, TY + wh / 2, z + sz * (s / 2 - t / 2)), col: COL.stone });
  for (const sx of [-1, 1]) parts.push({ g: new THREE.BoxGeometry(t, wh, s - 2 * t), m: M(THREE, x + sx * (s / 2 - t / 2), TY + wh / 2, z), col: COL.stone });
  parts.push({ g: new THREE.BoxGeometry(s - 2 * t, 0.06, s - 2 * t), m: M(THREE, x, TY + 0.4, z), col: COL.water });
  parts.push({ g: new THREE.BoxGeometry(0.44, 0.75, 0.44), m: M(THREE, x, TY + 0.495, z), col: COL.stone });
  parts.push({ g: new THREE.BoxGeometry(1.1, 0.18, 1.1), m: M(THREE, x, TY + 0.96, z), col: COL.stoneD });
  parts.push({ g: new THREE.BoxGeometry(0.86, 0.05, 0.86), m: M(THREE, x, TY + 1.075, z), col: COL.water });
  parts.push({ g: new THREE.BoxGeometry(0.14, 0.28, 0.14), m: M(THREE, x, TY + 1.24, z), col: COL.stone });
}
// F2 small basin (west pocket between Đinh Lễ and the DTH junction).
function fountainSmall(THREE, parts, x, z) {
  const s = 1.6, t = 0.22, wh = 0.42;
  parts.push({ g: new THREE.BoxGeometry(s, 0.1, s), m: M(THREE, x, TY + 0.05, z), col: COL.stoneD });
  for (const sz of [-1, 1]) parts.push({ g: new THREE.BoxGeometry(s, wh, t), m: M(THREE, x, TY + wh / 2, z + sz * (s / 2 - t / 2)), col: COL.stone });
  for (const sx of [-1, 1]) parts.push({ g: new THREE.BoxGeometry(t, wh, s - 2 * t), m: M(THREE, x + sx * (s / 2 - t / 2), TY + wh / 2, z), col: COL.stone });
  parts.push({ g: new THREE.BoxGeometry(s - 2 * t, 0.05, s - 2 * t), m: M(THREE, x, TY + 0.3, z), col: COL.water });
  parts.push({ g: new THREE.BoxGeometry(0.16, 0.6, 0.16), m: M(THREE, x, TY + 0.4, z), col: COL.stone });
  parts.push({ g: new THREE.BoxGeometry(0.5, 0.1, 0.5), m: M(THREE, x, TY + 0.75, z), col: COL.stoneD });
  parts.push({ g: new THREE.BoxGeometry(0.34, 0.04, 0.34), m: M(THREE, x, TY + 0.82, z), col: COL.water });
}
// Planters: P1-P5 line the post-office band's south face (yaw -0.34 = the
// edge slope 0.3536), P6/P7 flank F1 diagonally, P8 marks the east-slot
// south end. Each = stone body + inset soil + 6 deterministic flower dots
// (rotated with the planter yaw).
const PLANTERS = [
  [116.0, 301.7, -0.34], [121.0, 303.5, -0.34], [126.0, 305.2, -0.34],
  [131.0, 307.0, -0.34], [136.0, 308.8, -0.34],
  [149.8, 304.2, 0], [155.2, 310.8, 0], [160.0, 315.0, 0],
];
function buildFurn(THREE) {
  const parts = [];
  fountainMain(THREE, parts, 152.5, 307.5);
  fountainSmall(THREE, parts, 101.2, 311.0);
  PLANTERS.forEach(([x, z, ry], i) => {
    const c = Math.cos(ry), sn = Math.sin(ry);
    parts.push({ g: new THREE.BoxGeometry(1.8, 0.45, 0.7), m: M(THREE, x, TY + 0.225, z, 1, 1, 1, ry), col: COL.stoneD });
    parts.push({ g: new THREE.BoxGeometry(1.56, 0.06, 0.46), m: M(THREE, x, TY + 0.4, z, 1, 1, 1, ry), col: COL.soil });
    for (let k = 0; k < 6; k++) {
      const fx = -0.65 + k * 0.26 + (hash(i * 97 + k * 13) - 0.5) * 0.1;
      const fz = (hash(i * 31 + k * 7) - 0.5) * 0.3;
      // rotate offset by ry (THREE yaw: x' = x cos + z sin, z' = -x sin + z cos)
      const wx = x + fx * c + fz * sn, wz = z - fx * sn + fz * c;
      parts.push({ g: new THREE.BoxGeometry(0.13, 0.13, 0.13), m: M(THREE, wx, TY + 0.49 + hash(i * 7 + k) * 0.05, wz), col: COL.flower[(i + k) % 4] });
    }
  });
  return bake(THREE, parts, 'qk09_furniture', false);
}

export function qk09Dknt(THREE, key) {
  // Tile gate: R lies fully inside tile "0,0"; cheap for every other tile.
  if (!key) return [];
  const ci = key.indexOf(',');
  if (ci < 0) return [];
  const ti = Math.floor(+key.slice(0, ci)), tj = Math.floor(+key.slice(ci + 1));
  if (!Number.isFinite(ti) || !Number.isFinite(tj)) return [];
  if (ti * TILE >= R[2] || (ti + 1) * TILE <= R[0]) return [];
  if (tj * TILE >= R[3] || (tj + 1) * TILE <= R[1]) return [];

  if (!MAT) MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });

  const tiles = buildTiles(THREE);
  const furn = buildFurn(THREE);

  if (typeof window !== 'undefined') {
    const s = window.__qk09 || (window.__qk09 = { built: 0, tileTris: 0, furnTris: 0 });
    s.built += 1;
    s.tileTris = tiles.geometry.index.count / 3;
    s.furnTris = furn.geometry.index.count / 3;
  }
  return [tiles, furn];
}