// ps09_square.js — PS09 (WAVE 21): Ba Dinh square EXTERIOR plaza layer.
// Base: play-v8 (READ-ONLY); delivered as a patch, never edits play-* trees.
//
// SCOPE — BACKLOG WAVE 21: "Ba Dinh square exterior: mausoleum shape, One
// Pillar Pagoda, wide square, guard-free, respectful, no interior."
//   * The mausoleum (lang) and One Pillar Pagoda (motCot) are ALREADY modelled
//     in the base: landmarks.js:824 lang() (grey granite, placed :1738 with
//     addCol('lang',15)) + flagpole :1768 (lands at f.x+95 ≈ -1755,-880);
//     landmarks2.js:36 motCot placed via landmarks.js:1771, incl. the 24x24 m
//     lotus pond (WL24). What the square lacked is the WIDE EXTERIOR PLAZA
//     east of the existing forecourt bands — that is this module.
//   * Guard-free: no guards, fences, bollards or barriers are added; nothing
//     blocks any approach. No interior, no people, no brands (WAVE 18-21 rules).
//
// REAL-WORLD BASIS (in-repo sources; network blocked at build time):
//   * stock/thamkhao/phu-chu-tich/tu_lieu.txt:2 — the Presidential Palace
//     compound lies "gần lăng Chủ tịch Hồ Chí Minh và quảng trường Ba Đình":
//     the square is the open paved forecourt between mausoleum and flagpole.
//   * landmarks.js:871-876 (base code) — existing L10 axis runs mausoleum
//     portal -> flagpole (0xd8d2c4 strip, hedges 0x8a8578 flanking). PS09
//     CONTINUES that axis east as a flush colour band (same hex) so the formal
//     axis reads mausoleum -> flagpole -> open square -> east edge.
//   * assets/osm/t_-4_-2.json (base OSM data) — the plaza area is crossed by
//     13 footway paths (all width 1.8 m) fanning out from the flagpole into a
//     ~12 m grid. The layout below was computed OFFLINE against EVERY road
//     segment of that tile (/tmp/ps09/layout.py, results in the claim's
//     done.txt): flat elements stay BELOW the footway ribbon (y 0.045) so the
//     existing paths render on top as inlaid lines; curbs are split into
//     segments at every path crossing (no curb blocks a path); the 25 trees
//     are the clearance-filtered (canopy r2.3 needs >= 3.0 m from any road
//     edge), 16 m-thinned pockets of that grid; the flagpole planter and the
//     four corner beds were DROPPED because footways pass 1.1 m / 1.8 m from
//     them (a solid prop there would obstruct a path).
//   * Respectful + low + symmetric: nothing solid above 0.39 m except trees;
//     muted granite palette lifted from the base square itself — paving
//     0xcfc9bc (landmarks.js:846), planters/hedges/curbs 0x8a8578 (:856,:876),
//     shrub greens 0x4f7040 / 0x567a46 / 0x4a6b3a (:868-870), trunk 0x5a4632
//     (:869). Layered canopies follow the PR16 G6 note (tán lớp, not sphere).
//   * HF04 interaction: the whole rect is inside the Lang 200 m clean radius
//     (farthest corner ≈ 187.7 m), so the HF04 fence band (r 200-245,
//     hf04_life.js:17) is untouched; this module adds no fence of its own.
//
// Y-LEVELS (ground ribbons index.js:186-222): water 0.02, green 0.035,
//   footway 0.045, pedestrian 0.055. Slab bottom -0.059 / top 0.041 (covers
//   grass + lawn spots; footways stay visible on top as inlays; existing
//   band1/band2/joints/axis at 0.058-0.075 protrude as raised inlays at the
//   west seam). Mosaic bands top 0.0425 (1.5 mm proud, still under 0.045).
//   Curbs top 0.390. No two coplanar faces anywhere -> no z-fighting.
//
// BUDGET: exactly 2 merged meshes -> +2..3 draw calls (cap +6). 0 colliders
//   (the hook passes no collider API; flat walkable ground by design).
//   Paving mesh userData.noCast = true (flat ground must not self-shadow);
//   trees cast shadows like the base framing trees (landmarks.js:868).
//   Tile gate: ctx.key "i,j" (index.js:837 + decor.js:50, TILE 500); the rect
//   lies fully inside tile "-4,-2"; every other tile returns [] immediately.

const TILE = 500;
// Plaza rect [x0, z0, x1, z1] — 90 x 154 m, east of the existing forecourt.
const R = [-1770, -956, -1680, -802];
// Offline-validated tree positions (layout.py): clearance >= 3.0 m from every
// road edge of t_-4_-2.json, >= 16 m apart, axis corridor z -886.5..-873.5
// (x >= -1757) kept clear, >= 10 m from the flagpole, clear of the existing
// lamp rows (z -898.5 / -861.5) and axis-hedge ends (x ≈ -1764.5).
const TREES = [
  [-1762, -948], [-1738, -948], [-1714, -940], [-1690, -936],
  [-1762, -932], [-1730, -932], [-1742, -920], [-1718, -916],
  [-1694, -912], [-1746, -900], [-1722, -892], [-1698, -888],
  [-1738, -872], [-1718, -868], [-1754, -864], [-1702, -864],
  [-1730, -856], [-1746, -848], [-1710, -840], [-1734, -832],
  [-1762, -828], [-1698, -828], [-1714, -816], [-1750, -812],
  [-1690, -812],
];
// Curb segments [x0, x1] — split at every footway crossing (layout.py).
const CURB_N = [[-1769.4, -1754.58], [-1739.82, -1731.64], [-1727.34, -1719.16],
  [-1715.37, -1706.69], [-1702.9, -1698.21]]; // z centre -955.1
const CURB_S = [[-1769.4, -1761.57], [-1757.77, -1749.6], [-1720.36, -1712.18],
  [-1707.89, -1699.21], [-1695.42, -1682.25]]; // z centre -802.9
const COL = {
  field: 0xcfc9bc, axis: 0xd8d2c4, band: 0xbdb7aa, curb: 0x8a8578,
  trunk: 0x5a4632, leaf: [0x4f7040, 0x567a46, 0x4a6b3a],
};
let MAT = null; // module-cached vertex-colour material (singleton; like :243)

// Compose matrix: translate + uniform/non-uniform scale (no rotation needed).
function M(THREE, x, y, z, sx, sy, sz) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion(),
    new THREE.Vector3(sx, sy, sz));
}

// Merge consumed parts into one indexed vertex-coloured geometry (Bkt pattern,
// landmarks.js:31-59: sRGB hex -> linear via pow 2.2; source geo disposed).
function bake(THREE, parts, name, noCast) {
  const pos = [], nrm = [], col = [], idx = [];
  let v = 0;
  for (const p of parts) {
    const g = p.g;
    g.applyMatrix4(p.m); // normals follow via normalMatrix (inverse transpose)
    const pa = g.getAttribute('position'), na = g.getAttribute('normal'), ix = g.getIndex();
    const cr = Math.pow(((p.col >> 16) & 255) / 255, 2.2), // sRGB hex -> linear (Bkt pattern)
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

export function ps09Square(THREE, key) {
  // Tile gate: rect lies fully inside tile "-4,-2"; cheap for every other tile.
  if (!key) return [];
  const ci = key.indexOf(',');
  if (ci < 0) return [];
  const ti = Math.floor(+key.slice(0, ci)), tj = Math.floor(+key.slice(ci + 1));
  if (!Number.isFinite(ti) || !Number.isFinite(tj)) return [];
  if (ti * TILE >= R[2] || (ti + 1) * TILE <= R[0]) return [];
  if (tj * TILE >= R[3] || (tj + 1) * TILE <= R[1]) return [];

  if (!MAT) MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });

  // ---- paving mesh (flat; noCast) ----
  const pav = [];
  const cx = (R[0] + R[2]) / 2, cz = (R[1] + R[3]) / 2;
  // slab field: 90 x 154 m, bottom -0.059, top 0.041
  pav.push({ g: new THREE.BoxGeometry(R[2] - R[0], 0.1, R[3] - R[1]), m: M(THREE, cx, -0.009, cz), col: COL.field });
  // flush mosaic (bottom 0.030, top 0.0425 — 1.5 mm proud, under footway 0.045)
  const MY = 0.03625;
  pav.push({ g: new THREE.BoxGeometry(74, 0.0125, 7), m: M(THREE, -1718, MY, -880), col: COL.axis }); // axis continuation flagpole -> east edge (matches landmarks.js:874 hex)
  pav.push({ g: new THREE.BoxGeometry(88.8, 0.0125, 1.5), m: M(THREE, -1725, MY, -953.65), col: COL.band }); // north border band
  pav.push({ g: new THREE.BoxGeometry(88.8, 0.0125, 1.5), m: M(THREE, -1725, MY, -804.35), col: COL.band }); // south border band
  pav.push({ g: new THREE.BoxGeometry(1.5, 0.0125, 147.8), m: M(THREE, -1768.65, MY, -879), col: COL.band }); // west edge band (joins N/S bands, no overlap)
  // curbs (bottom 0.030 embedded in slab, top 0.390), segmented at path crossings
  for (const [x0, x1] of CURB_N) pav.push({ g: new THREE.BoxGeometry(x1 - x0, 0.36, 0.6), m: M(THREE, (x0 + x1) / 2, 0.21, -955.1), col: COL.curb });
  for (const [x0, x1] of CURB_S) pav.push({ g: new THREE.BoxGeometry(x1 - x0, 0.36, 0.6), m: M(THREE, (x0 + x1) / 2, 0.21, -802.9), col: COL.curb });
  const paving = bake(THREE, pav, 'ps09_paving', true);

  // ---- tree mesh (casts shadow; layered canopies) ----
  const tre = [];
  TREES.forEach(([x, z], i) => {
    tre.push({ g: new THREE.CylinderGeometry(0.2, 0.28, 3.4, 6), m: M(THREE, x, 1.741, z), col: COL.trunk });
    tre.push({ g: new THREE.IcosahedronGeometry(2.0, 1), m: M(THREE, x, 4.4, z, 1, 0.85, 1), col: COL.leaf[i % 3] });
    tre.push({ g: new THREE.IcosahedronGeometry(1.35, 1), m: M(THREE, x, 6.0, z), col: COL.leaf[(i + 1) % 3] });
  });
  const trees = bake(THREE, tre, 'ps09_trees', false);

  if (typeof window !== 'undefined') {
    const s = window.__ps09 || (window.__ps09 = { built: 0, trees: 0, tris: 0 });
    s.built += 1;
    s.trees = TREES.length;
    s.tris = (paving.geometry.index.count + trees.geometry.index.count) / 3;
  }
  return [paving, trees];
}
