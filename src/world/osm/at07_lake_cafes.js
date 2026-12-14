// osm/at07_lake_cafes.js — AT07 (WAVE 25): balcony-cafe row, floors 3-4, facing
// Hoan Kiem lake on the Dinh Tien Hoang / Dong Kinh Nghia Thuc side.
// Contract (WAVE 22 + WAVE 25 SPEC): NEW module + ONE registry line in
// osm/index.js; NaN-safe; merged vertex-colour geometry; sign faces are the
// only extra draws. DRAW ACCOUNTING: main bucket 1 + bulb bucket 1 + sign
// atlas 1 = +3 draws total for 5 shops (WAVE 22 cap +6; WAVE 25 <= +2%/shop).
//
// Slots are attached to the WEST (lake/street-ward) facades of tile t_0_0
// buildings — the strip west of Dinh Tien Hoang is the lakeside.js promenade,
// so no free-standing footprint exists (design note in claim done.txt):
//   s1 Stamp Coffee  — b170 (4 lvl, h12.8) west tip, facade seg (125,178)->(124,188)
//   s2/s3/s4 generic — b8 (5 lvl, h16) long west facade (119,197)->(108,278)
//   s5 Starbucks     — b6 (5 lvl, h16) west end, facade seg (107,293)->(109,298)
// World metres (t_0_0 origin = 0,0). u = along facade (S->N), n = outward
// normal (-dz,dx)/len; rotY(atan2(-uz,ux)) maps local +x->u and +z->n exactly.
// DTH centreline (streets.json decode) runs x~92-109 through z 180-300, i.e.
// WEST of every facade: balconies look across the pavement + road toward the
// promenade and the lake NE shore (~25-40 m beyond).
//
// Real names: s1/s5 come from in-repo OSM POI data (assets/osm/t_0_0.json:
// cafe "Stamp Coffee" (129.4,179.6), cafe "Starbucks" (110,293.8)); the engine
// already renders their ground-floor name boards via houses.js poiSigns
// (poi.take() at :217, <=14 m), so this module adds NO competing name sign for
// them — balcony treatment + toast intro lines carry the shop. s2-s4 have no
// POI: generic functional wording boards ("Ca phe ban công / Balcony coffee"),
// no invented brands, no prices, no founding dates (AT08 precedent; details in
// done.txt). Sign atlas = one 768x96 canvas, 3 cells -> ONE MeshBasicMaterial
// mesh (K10 train_street signFace pattern, offline-guarded).
//
// Night light: every bulb (balcony strings, pavement strings, sign lamps) is
// merged into ONE geometry with ONE shared MeshStandardMaterial registered via
// night.js registerGlobe() -> driveNight() fades them in at night. Bulbs and
// main geometry never share a material, so the glow costs 1 extra draw.
// Motorbikes: parked.js parkedScooter() cached geometry, cloned + white-body
// vertices tinted per bike (AT08 pattern; cache is never mutated/disposed).
// Seated NPCs: blocky sit figures (lakeside.js figGeo proportions), merged.
// No colliders: entrances stay open/enterable (SPEC test), pavement furniture
// is decorative (same as lakeside.js sitters/props).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { registerGlobe } from './night.js';
import { parkedScooter } from './parked.js';

const C = {
  concrete: 0x9a938a, iron: 0x2e2c2a,
  wood: 0x8a5a33, woodDk: 0x5f3d22,
  pot: 0xa4552f, bush: 0x3f6b34,
  stools: [0x2f6db3, 0xc9a227, 0xb34a2f, 0x3f8f5f],
  awnings: [0x7a2f2a, 0x2f5f7a, 0x3f6b34, 0x8a6a2f, 0x5f3d6b],
  signBack: 0x24352c, frame: 0x3a3630,
  shirts: [0xc94f3d, 0x3d6fc9, 0xd9d2c2, 0x4a8f5f, 0x8a5aa5],
  skin: 0xc99a6a, pants: 0x35414f,
  bulbMat: { color: 0x2a2620, emissive: 0xffd9a0 },
  bikes: [0xb3402f, 0x2f5f8f, 0xd9d2c2, 0x3a3a3a, 0x7a8f3f, 0x8f7a2f, 0x5f8f8a],
};

// w = slot width along facade; sign = atlas cell index (undefined: engine POI
// sign already names the shop); fig3/fig4/figG = seated NPC counts.
const SLOTS = [
  { id: 's1', x: 124.5, z: 183.0, ux: -0.0995, uz: 0.9950, nx: -0.9950, nz: -0.0995, w: 5.5, name: 'Stamp Coffee' },
  { id: 's2', x: 115.9, z: 219.8, ux: -0.1346, uz: 0.9909, nx: -0.9909, nz: -0.1346, w: 6.0, sign: 0 },
  { id: 's3', x: 112.7, z: 243.6, ux: -0.1346, uz: 0.9909, nx: -0.9909, nz: -0.1346, w: 6.0, sign: 1 },
  { id: 's4', x: 109.4, z: 267.4, ux: -0.1346, uz: 0.9909, nx: -0.9909, nz: -0.1346, w: 6.0, sign: 2 },
  { id: 's5', x: 108.0, z: 295.5, ux: 0.3714, uz: 0.9285, nx: -0.9285, nz: 0.3714, w: 4.0, name: 'Starbucks' },
];
const FLOORS = [6.4, 9.6]; // floor-3 / floor-4 slab levels (FLOOR 3.2; all hosts >= 4 storeys)

class Bkt {
  constructor(T) { this.T = T; this.parts = []; }
  col(g, hex) { // bake a flat vertex colour; input geometry is never shared
    const n = g.index ? g.toNonIndexed() : g;
    const c = new this.T.Color(hex), k = n.attributes.position.count;
    const col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    n.setAttribute('color', new this.T.BufferAttribute(col, 3));
    this.parts.push(n);
    return n;
  }
  merge() { return this.parts.length ? mergeGeometries(this.parts, false) : null; }
}

// Box/centre-cylinder in the slot frame: (ox,oz) = along-facade / outward
// offset from the facade anchor, oy = centre height.
function boxU(b, s, ox, oy, oz, w, h, d, hex) {
  const g = new b.T.BoxGeometry(w, h, d);
  g.rotateY(Math.atan2(-s.uz, s.ux));
  g.translate(s.x + s.ux * ox + s.nx * oz, oy, s.z + s.uz * ox + s.nz * oz);
  b.col(g, hex);
}
function cylU(b, s, ox, oy, oz, rt, rb, h, seg, hex) {
  const g = new b.T.CylinderGeometry(rt, rb, h, seg);
  g.translate(s.x + s.ux * ox + s.nx * oz, oy, s.z + s.uz * ox + s.nz * oz);
  b.col(g, hex);
}
function bulb(bb, wx, wy, wz) {
  const g = new bb.T.IcosahedronGeometry(0.05, 0);
  g.translate(wx, wy, wz);
  bb.parts.push(g);
}
function at(s, ox, oz) { return [s.x + s.ux * ox + s.nx * oz, s.z + s.uz * ox + s.nz * oz]; }

// Blocky seated figure (lakeside.js figGeo(true) proportions, ~132 tris).
// Origin at seat-base level; faces outward (+n, toward the lake).
function sitFig(b, s, ox, oz, y, shirt) {
  const T = b.T;
  const phi = Math.atan2(s.nx, s.nz);
  const [px, pz] = at(s, ox, oz);
  const part = (g, lx, ly, lz, hex) => {
    g.translate(lx, ly, lz); g.rotateY(phi); g.translate(px, y, pz);
    b.col(g, hex);
  };
  part(new T.BoxGeometry(0.34, 0.5, 0.2), 0, 0.5, -0.04, shirt);      // torso
  part(new T.SphereGeometry(0.11, 6, 5), 0, 1.1, -0.04, C.skin);      // head
  part(new T.BoxGeometry(0.3, 0.14, 0.4), 0, 0.42, 0.16, C.pants);    // thighs
  part(new T.BoxGeometry(0.12, 0.4, 0.13), -0.09, 0.02, 0.32, C.pants); // shins
  part(new T.BoxGeometry(0.12, 0.4, 0.13), 0.09, 0.02, 0.32, C.pants);
  part(new T.BoxGeometry(0.09, 0.38, 0.09), -0.21, 0.54, 0.02, shirt);  // arms
  part(new T.BoxGeometry(0.09, 0.38, 0.09), 0.21, 0.54, 0.02, shirt);
}

// One cafe balcony: slab 1.4 m out, iron railing, table + 2 low plastic
// stools, seated NPCs (floor 3: two, floor 4: one), 6-bulb string light.
function balcony(b, bb, s, y0, k) {
  const slabTop = y0 + 0.12;
  boxU(b, s, 0, y0 + 0.06, 0.7, s.w, 0.12, 1.4, C.concrete);
  for (const ry of [0.55, 0.85])
    boxU(b, s, 0, y0 + ry, 1.32, s.w, 0.06, 0.06, C.iron);
  for (let i = 0; i < 6; i++)
    boxU(b, s, (i / 5 - 0.5) * (s.w - 0.3), y0 + 0.5, 1.32, 0.05, 0.78, 0.05, C.iron);
  for (const sgn of [-1, 1])
    boxU(b, s, sgn * (s.w / 2 - 0.03), y0 + 0.85, 0.68, 0.06, 0.06, 1.28, C.iron);
  boxU(b, s, 0, slabTop + 0.62, 0.72, 0.6, 0.05, 0.6, C.wood);          // table top
  for (const lx of [-0.24, 0.24]) for (const lz of [-0.24, 0.24])
    boxU(b, s, lx, slabTop + 0.3, 0.72 + lz, 0.05, 0.6, 0.05, C.woodDk);
  for (const sgn of [-1, 1])
    cylU(b, s, sgn * 0.78, slabTop + 0.21, 0.72, 0.16, 0.19, 0.42, 8, C.stools[(k + (sgn > 0 ? 1 : 0)) % 4]);
  const nFig = y0 < 8 ? 2 : 1;
  for (let i = 0; i < nFig; i++)
    sitFig(b, s, (i === 0 ? -1 : 1) * 0.78, 0.72, slabTop, C.shirts[(k * 2 + i) % C.shirts.length]);
  const x0 = -(s.w / 2 - 0.3), x1 = s.w / 2 - 0.3;
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const [wx, wz] = at(s, x0 + (x1 - x0) * t, 1.25);
    bulb(bb, wx, y0 + 1.02 - 0.6 * t * (1 - t), wz);
  }
}

// Ground floor: open entrance portal (frame only — enterable, no collider),
// awning canopy, pavement table + stools + seated NPC + planter, lamp post
// with string lights, wall lamp; generic slots also get the sign board.
function groundFloor(b, bb, s, k) {
  const aw = C.awnings[k % C.awnings.length];
  for (const sgn of [-1, 1])
    boxU(b, s, sgn * s.w * 0.26, 1.1, 0.07, 0.12, 2.2, 0.14, C.frame);
  boxU(b, s, 0, 2.27, 0.07, s.w * 0.62, 0.14, 0.16, C.frame);
  boxU(b, s, 0, 2.42, 0.62, s.w * 0.74, 0.07, 1.24, aw);
  const tx = s.w * 0.18;
  boxU(b, s, tx, 0.63, 2.3, 0.9, 0.06, 0.9, C.wood);
  for (const lx of [-0.38, 0.38]) for (const lz of [-0.38, 0.38])
    boxU(b, s, tx + lx, 0.3, 2.3 + lz, 0.06, 0.6, 0.06, C.woodDk);
  cylU(b, s, tx - 0.85, 0.21, 2.3, 0.16, 0.19, 0.42, 8, C.stools[k % 4]);
  cylU(b, s, tx + 0.85, 0.21, 2.62, 0.16, 0.19, 0.42, 8, C.stools[(k + 1) % 4]);
  cylU(b, s, tx + 0.2, 0.21, 1.55, 0.16, 0.19, 0.42, 8, C.stools[(k + 2) % 4]);
  sitFig(b, s, tx - 0.85, 2.3, 0, C.shirts[(k * 3 + 1) % C.shirts.length]);
  cylU(b, s, -(s.w / 2 - 0.45), 0.16, 1.7, 0.2, 0.26, 0.32, 8, C.pot);
  boxU(b, s, -(s.w / 2 - 0.45), 0.55, 1.7, 0.5, 0.5, 0.5, C.bush);
  boxU(b, s, s.w * 0.46, 1.25, 2.5, 0.09, 2.5, 0.09, C.iron);
  const x0 = -s.w * 0.3, x1 = s.w * 0.46;
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const [wx, wz] = at(s, x0 + (x1 - x0) * t, 1.18 + (2.5 - 1.18) * t);
    bulb(bb, wx, 2.36 + 0.1 * t - 0.8 * t * (1 - t), wz);
  }
  if (s.sign !== undefined) boxU(b, s, 0, 2.98, 0.09, 2.4, 0.9, 0.1, C.signBack);
  boxU(b, s, 0, 3.62, 0.14, 0.34, 0.12, 0.14, C.iron);
  const [lx, lz] = at(s, 0, 0.16);
  bulb(bb, lx, 3.52, lz);
}

// Parked motorbike: cached parkedScooter geometry, cloned; white body panels
// take the per-bike tint, baked-dark parts (tyres/seat/fork) survive.
function addBike(b, s, k) {
  const g = parkedScooter(b.T).clone();
  const col = g.attributes.color, tint = new b.T.Color(C.bikes[k % C.bikes.length]);
  for (let i = 0; i < col.count; i++)
    if (col.getX(i) > 0.98 && col.getY(i) > 0.98 && col.getZ(i) > 0.98) col.setXYZ(i, tint.r, tint.g, tint.b);
  g.rotateY(Math.atan2(-s.uz, s.ux) + 0.18);
  const [wx, wz] = at(s, -s.w * 0.32, 2.05);
  g.translate(wx, 0, wz);
  b.parts.push(g);
}

// Sign atlas for the generic slots: ONE canvas (3 cells of 256x96), ONE
// MeshBasicMaterial mesh. Functional wording only — no invented brands.
function signAtlas(T) {
  if (typeof document === 'undefined' || !T.CanvasTexture) return null; // offline
  const cv = document.createElement('canvas');
  cv.width = 768; cv.height = 96;
  const g = cv.getContext('2d');
  for (let i = 0; i < 3; i++) {
    const x0 = i * 256;
    g.fillStyle = '#efe6d0'; g.fillRect(x0, 0, 256, 96);
    g.strokeStyle = '#1d4a3a'; g.lineWidth = 5; g.strokeRect(x0 + 4, 4, 248, 88);
    g.fillStyle = '#1d4a3a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 27px sans-serif'; g.fillText('CÀ PHÊ BAN CÔNG', x0 + 128, 34);
    g.font = '15px sans-serif'; g.fillText('BALCONY COFFEE · DINH TIEN HOANG', x0 + 128, 68);
  }
  const tex = new T.CanvasTexture(cv);
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  const geos = [];
  for (const s of SLOTS) {
    if (s.sign === undefined) continue;
    const pg = new T.PlaneGeometry(2.4, 0.9);
    const uv = pg.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + s.sign) / 3);
    pg.rotateY(Math.atan2(s.nx, s.nz));
    const [wx, wz] = at(s, 0, 0.155);
    pg.translate(wx, 2.98, wz);
    geos.push(pg);
  }
  if (!geos.length) return null;
  const mesh = new T.Mesh(mergeGeometries(geos, false), new T.MeshBasicMaterial({ map: tex }));
  mesh.name = 'at07-signs';
  return mesh;
}

export function buildAt07LakeCafes(THREE) {
  const b = new Bkt(THREE), bb = new Bkt(THREE);
  let k = 0;
  for (const s of SLOTS) {
    FLOORS.forEach((y0, fi) => balcony(b, bb, s, y0, k * 2 + fi));
    groundFloor(b, bb, s, k);
    addBike(b, s, k);
    k++;
  }
  const group = new THREE.Group();
  group.name = 'at07-lake-cafes';
  const mg = b.merge(), bg = bb.merge();
  const main = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  main.name = 'at07-main';
  const bulbMat = new THREE.MeshStandardMaterial({
    color: C.bulbMat.color, emissive: C.bulbMat.emissive, emissiveIntensity: 0, roughness: 0.4,
  });
  registerGlobe(bulbMat); // night.js driveNight() fades the bulbs in after dark
  const bulbs = new THREE.Mesh(bg, bulbMat);
  bulbs.name = 'at07-bulbs';
  group.add(main, bulbs);
  const signs = signAtlas(THREE);
  if (signs) group.add(signs);
  const verts = mg.attributes.position.count + bg.attributes.position.count;
  const census = {
    slots: SLOTS.length, balconies: SLOTS.length * FLOORS.length,
    figures: SLOTS.length * 4, bikes: SLOTS.length, bulbs: bb.parts.length,
    signFaces: signs ? SLOTS.filter((s) => s.sign !== undefined).length : 0,
    verts, tris: Math.round(verts / 3),
  };
  group.userData.at07 = census;
  return { group, census };
}