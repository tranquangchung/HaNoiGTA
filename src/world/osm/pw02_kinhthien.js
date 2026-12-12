// pw02_kinhthien.js — PW02 (WAVE 26): repair Điện Kính Thiên per stock/THAM_VAN.md
// section 'Điện Kính Thiên — 2/10' (all 5 SỬA lines). Base play-v9 (READ-ONLY);
// delivered as patch, module riêng under src/world/osm/, never edits play-*.
//
// SITE (assets/osm/landmarks.json items.kinhThien ring): x -1281.4..-1227.6,
// z -897.3..-865.4, centre CX=-1254.5 CZ=-881.35, tile "-3,-2". Base builder
// kinhThien() (landmarks.js:1389) draws ONLY the ruin platform + dragon stair
// + stone rails (the 1467 stepped terrace, Bảo vật quốc gia 2020) — those stay
// visible underneath this module (tu_lieu.txt: "phần còn lại ... gồm nền điện và
// các thềm bậc đá"). The circuit wall + brown box gate are landmarks_x/
// hoang_thang.js (gateMain at world -1256.8,-910.0, open=13); module-riêng rule
// forbids editing it, so pw02_gate below is an ochre chồng-diêm shell placed ON
// gateMain and sized to fully enclose it (half-extent 10.8 x 5.2 x h13.7 >=
// gateMain 9.8 x 4.7 x 13.65) — visual replacement, base geometry untouched.
//
// SỬA map:
//  1 gate  -> pw02_gate: 3-tier chồng diêm roof (dark tile slabs + upturned
//     tips), ochre weathered walls, carved relief panels, arched opening kept
//     at the base 13 m span so the two footways crossing the wall line at the
//     jambs (-1250.8 and -1264.1, belt ±1.4) stay exactly as covered as in
//     base (no new on-road conflict; pre-existing base condition, noted).
//  2 hall  -> pw02_hall: 9 bays E-W x 5 bays N-S (2026 excavation, tu_lieu
//     line 4) on the ruin platform: stylobate, 28 perimeter columns, cream
//     wall panels, two-tier tile roof. Lost-detail ornament levels are
//     DISPUTED (tu_lieu line 4) -> kept plain, reported in done.txt.
//  3 trees -> pw02_garden: 2 shade trees + 6 bonsai pots in courtyard.
//  4 court -> pw02_garden: red-tile paving over platform, 4 hedge beds,
//     incense burner, stone path from the base stair southward.
//  5 wall  -> circuit wall already earth-yellow via WL15 (hoang_thang.js:34);
//     this module adds the site's own low enclosure wall (cream + red coping)
//     on the platform south edge. Base OSM 1-level blocks west/east of the
//     site are base-owned renders; recolouring them is out of module scope
//     (reported, not guessed).
//
// BUDGET: 3 merged meshes -> +3 draw calls (cap +6). 0 colliders (hoang_thang
// colH=0 precedent: single-AABB registry contract; precinct stays enterable).
// Road check: /tmp/pw02/roadcheck.py vs tile t_-3_-2 (all neighbours footway
// w1.8): every feature edge_gap >= margin 0.6 + r; drops documented in done.txt.

const TILE = 500;
const CX = -1254.5, CZ = -881.35;   // kinhThien ring centre (world)
const PY = 3.0;                     // ruin platform top (base slab h2.6 + 0.4)
const GX = -1256.8, GZ = -910.0;    // gateMain centre (hoang_thang.js:229)
const COL = {
  ochre: 0xc9a86a, ochreDk: 0xa8854e, ochreLt: 0xdcc08a,
  cream: 0xe4d7b8, tile: 0x3a3d42, tileDk: 0x2c2f33,
  ridge: 0xb59a55, wood: 0x7a3a2a, woodDk: 0x5f2c20,
  stone: 0xb0a894, stoneDk: 0x8c8473, red: 0x9c4a32,
  leaf: 0x2f5c22, leafTop: 0x3d7029, trunk: 0x4a3624,
  soil: 0x6a4a33, bronze: 0x4e4436, pave: 0xa8705c,
};
let MAT = null; // module-cached vertex-colour material (PS09/PS13 pattern)

function M(THREE, x, y, z, sx, sy, sz, rx, ry, rz) {
  const q = new THREE.Quaternion();
  if (rz !== undefined) q.setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz, 'YZX'));
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
}

// merge consumed parts into one indexed vertex-coloured geometry (PS09 bake)
function bake(THREE, parts, name, noCast) {
  const pos = [], nrm = [], col = [], idx = [];
  let v = 0;
  for (const p of parts) {
    const g = p.g;
    if (p.m) g.applyMatrix4(p.m);
    const pa = g.getAttribute('position'), na = g.getAttribute('normal'), ix = g.getIndex();
    const cr = Math.pow(((p.col >> 16) & 255) / 255, 2.2),
      cg = Math.pow(((p.col >> 8) & 255) / 255, 2.2),
      cb = Math.pow((p.col & 255) / 255, 2.2);
    for (let i = 0; i < pa.count; i++) {
      let x = na.getX(i), y = na.getY(i), z = na.getZ(i);
      const l = Math.hypot(x, y, z) || 1;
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

const BOX = (w, h, d) => new THREE_G.BoxGeometry(w, h, d);
// box helper: push centred box (x, y0..y0+h, z)
function bx(out, x, y0, z, w, h, d, c, rx, ry, rz) {
  out.push({ g: BOX(w, h, d), m: M(THREE_G, x, y0 + h / 2, z, 1, 1, 1, rx, ry, rz), col: c });
}
let THREE_G = null; // set in export fn (helpers take no THREE arg)

// ---- SỬA 2: main hall, 9 bays E-W x 5 bays N-S on the ruin platform ----
function hall(out) {
  const W = 40, D = 22, NX = 10, NZ = 6;      // bay grid 4.444 x 4.4 m
  bx(out, CX, PY, CZ, W + 3, 0.6, D + 3, COL.stone);            // stylobate
  for (let i = 0; i < NX; i++) for (const s of [-1, 1]) {
    const x = CX - W / 2 + (i * W) / (NX - 1);
    bx(out, x, PY + 0.6, CZ + s * D / 2, 0.7, 6.0, 0.7, COL.wood);
  }
  for (let j = 1; j < NZ - 1; j++) for (const s of [-1, 1]) {
    const z = CZ - D / 2 + (j * D) / (NZ - 1);
    bx(out, CX + s * W / 2, PY + 0.6, z, 0.7, 6.0, 0.7, COL.wood);
  }
  for (const s of [-1, 1]) { // cream wall panels N/S with door recesses
    bx(out, CX, PY + 0.6, CZ + s * (D / 2 - 0.2), W - 1.4, 5.4, 0.4, COL.cream);
    for (const dx of [-13.3, 0, 13.3])
      bx(out, CX + dx, PY + 0.6, CZ + s * (D / 2 - 0.05), 3.2, 3.6, 0.5, COL.woodDk);
  }
  for (const s of [-1, 1]) // E/W panels
    bx(out, CX + s * (W / 2 - 0.2), PY + 0.6, CZ, 0.4, 5.4, D - 1.4, COL.cream);
  bx(out, CX, PY + 6.6, CZ, W + 1, 0.7, D + 1, COL.woodDk);     // architrave
  bx(out, CX, PY + 7.3, CZ, W + 5, 0.5, D + 5, COL.tile);       // eave tier 1
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    bx(out, CX + sx * (W / 2 + 2.2), PY + 7.55, CZ + sz * (D / 2 + 2.2), 1.6, 0.35, 1.6,
      COL.tileDk, 0, 0, sx * 0.4);                              // upturned tips
  bx(out, CX, PY + 7.8, CZ, W - 10, 1.8, D - 7, COL.cream);     // tier-2 wall
  bx(out, CX, PY + 9.6, CZ, W - 6, 0.45, D - 3, COL.tile);      // eave tier 2
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    bx(out, CX + sx * (W / 2 - 3.2), PY + 9.85, CZ + sz * (D / 2 - 1.7), 1.4, 0.3, 1.4,
      COL.tileDk, 0, 0, sx * 0.4);
  bx(out, CX, PY + 10.05, CZ, W - 14, 0.7, 1.2, COL.ridge);     // main ridge
  for (const s of [-1, 1])
    bx(out, CX + s * (W / 2 - 7.4), PY + 10.05, CZ, 1.0, 1.1, 1.2, COL.ridge); // owl tails
}

// ---- SỬA 1: gate shell enclosing base gateMain (ochre chồng diêm) ----
function gate(out) {
  const HW = 10.8, HD = 10.4, ARCH = 13, AH = 5.5, WH = 10.0;
  for (const s of [-1, 1]) { // solid side walls (hide base jambs)
    const w = HW - ARCH / 2;
    bx(out, GX + s * (ARCH / 2 + w / 2), 0, GZ, w, WH, HD, COL.ochre);
  }
  bx(out, GX, AH, GZ, ARCH, WH - AH, HD, COL.ochre);            // over-arch wall
  for (const s of [-1, 1]) // arch springing steps (round-arch suggestion)
    bx(out, GX + s * (ARCH / 2 - 0.5), AH - 0.9, GZ, 1.0, 0.9, HD, COL.ochreDk);
  for (const s of [-1, 1]) for (const dx of [-7.5, -2.5, 2.5, 7.5])
    bx(out, GX + dx, 6.2, GZ + s * (HD / 2 + 0.06), 2.6, 2.2, 0.12, COL.ochreDk); // reliefs
  bx(out, GX, WH, GZ, HW * 2, 0.5, HD + 1.0, COL.tile);         // eave tier 1
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    bx(out, GX + sx * (HW - 0.6), WH + 0.3, GZ + sz * (HD / 2 + 0.3), 1.5, 0.3, 1.2,
      COL.tileDk, 0, 0, sx * 0.45);
  bx(out, GX, WH + 0.5, GZ, ARCH + 1, 1.6, HD - 2.4, COL.ochre); // tier-2 wall
  for (const dx of [-4, 0, 4])
    bx(out, GX + dx, WH + 0.7, GZ + (HD - 2.4) / 2 + 0.06, 2.2, 1.2, 0.12, COL.ochreDk);
  bx(out, GX, WH + 2.1, GZ, ARCH + 4, 0.45, HD - 1.4, COL.tile); // eave tier 2
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    bx(out, GX + sx * (ARCH / 2 + 1.6), WH + 2.35, GZ + sz * (HD / 2 - 0.9), 1.3, 0.28, 1.1,
      COL.tileDk, 0, 0, sx * 0.45);
  bx(out, GX, WH + 2.55, GZ, ARCH - 1, 0.7, 1.0, COL.ridge);    // ridge (tops 13.7)
  for (const s of [-1, 1])
    bx(out, GX + s * (ARCH / 2 - 1.2), WH + 2.55, GZ, 0.9, 1.0, 1.0, COL.ridge);
}

// ---- SỬA 3+4: courtyard garden — paving, beds, trees, pots, burner, paths ----
function garden(out) {
  const Y = PY + 0.06; // paving top
  bx(out, CX, PY, CZ, 37, 0.06, 21, COL.pave, 0, 0, 0);         // red-tile paving
  // low enclosure wall on platform south edge, gate gap at CX (4 m), red coping
  for (const s of [-1, 1]) {
    const w = 17.75, cx = CX + s * (2 + w / 2);
    bx(out, cx, PY, -866.0, w, 2.2, 0.5, COL.cream);
    bx(out, cx, PY + 2.2, -866.0, w + 0.5, 0.25, 0.8, COL.red);
    bx(out, CX + s * 19.75, PY, -868.0, 0.5, 2.2, 4.0, COL.cream); // side returns
    bx(out, CX + s * 19.75, PY + 2.2, -868.0, 0.8, 0.25, 4.4, COL.red);
  }
  bx(out, CX, PY, -867.0, 3.0, 0.1, 2.6, COL.stone);            // path through gate gap
  for (const [bx0, bz] of [[-1270, -895.5], [-1241, -895.5]]) { // north hedge beds
    bx(out, bx0, Y, bz, 3, 0.5, 3, COL.leaf);
    bx(out, bx0, Y + 0.5, bz, 2.2, 0.3, 2.2, COL.leafTop);
  }
  for (const [tx, tz] of [[-1277.5, -881], [-1230.5, -881]]) {  // shade trees E/W
    bx(out, tx, PY, tz, 0.6, 3.2, 0.6, COL.trunk);
    bx(out, tx, PY + 3.2, tz, 3.6, 2.0, 3.6, COL.leaf);
    bx(out, tx, PY + 5.0, tz, 2.6, 1.4, 2.6, COL.leafTop);
  }
  for (const px of [-1272, -1265, -1258, -1251, -1244, -1237]) { // bonsai pots S
    bx(out, px, Y, -867.3, 0.9, 0.7, 0.9, COL.stoneDk);
    bx(out, px, Y + 0.7, -867.3, 1.3, 0.9, 1.3, COL.leaf);
  }
  bx(out, CX, Y, -867.3 + 0.0, 1.4, 0.9, 1.4, COL.bronze);      // incense burner
  bx(out, CX, Y + 0.9, -867.3, 1.0, 0.5, 1.0, COL.bronze);
  bx(out, CX, Y + 1.4, -867.3, 0.3, 0.6, 0.3, COL.trunk);       // lid knob
  // stone path from base dragon stair southward (stops 1.4 m short of footway belt)
  bx(out, CX, 0, -853.5, 3.0, 0.06, 9.0, COL.stoneDk);
}

export function pw02KinhThien(THREE, key) {
  if (!key) return [];
  const ci = key.indexOf(',');
  if (ci < 0) return [];
  const ti = Math.floor(+key.slice(0, ci)), tj = Math.floor(+key.slice(ci + 1));
  if (!Number.isFinite(ti) || !Number.isFinite(tj)) return [];
  if (ti !== -3 || tj !== -2) return [];                        // site tile only
  THREE_G = THREE;
  if (!MAT) MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const h = [], g = [], d = [];
  hall(h); gate(g); garden(d);
  const mh = bake(THREE, h, 'pw02_hall');
  const mg = bake(THREE, g, 'pw02_gate');
  const md = bake(THREE, d, 'pw02_garden', true);               // flat garden: no cast
  const tris = (mh.geometry.index.count + mg.geometry.index.count +
    md.geometry.index.count) / 3;
  window.__pw02 = { built: 1, tris, parts: h.length + g.length + d.length };
  return [mh, mg, md];
}