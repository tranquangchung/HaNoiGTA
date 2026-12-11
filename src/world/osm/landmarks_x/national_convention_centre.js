// landmarks_x/national_convention_centre.js — BACKLOG STRONG S07 (hunt-a).
// National Convention Centre of Vietnam (Trung tâm Hội nghị Quốc gia),
// Vo Nguyen Giap st, Dich Vong Hau, Cau Giay — big modern slab convention
// centre (~2009), host of APEC 2017: long beige horizontal mass, dark glass
// ribbon windows, central glass atrium on the roof, columned entrance canopy.
// The site flagpole is NOT modelled (would dwarf the building height).
//
// Contract: landmarks_x/index.js (landmarks30c, S00). META = { id, name, x, z,
// ry?, width, depth, height, colH? }; build(THREE, o) -> { group, tris } | null.
// Local coords: origin at footprint centre, +Z = front, Y up, ground y = 0.
// Vertex-coloured BufferGeometry, self-contained, no imports, ~35 primitives.
//
// POSITION CAVEAT (flagged to lead in done.txt): built OFFLINE. Site lat/lon
// ~21.0125 N / 105.8020 E from memory, projected with the tools/osm/landmarks.mjs
// transform (LAT0 21.0288, LON0 105.8525; MPLON 111320·cos LAT0, MPLAT 110574).
// x = −5248.3 sits ~310 m WEST of the current bbox edge x0 = −4936 — borderline
// outside the extract, and the estimate carries ~±300 m uncertainty. Size
// (210×140×32 m) and orientation (ry = 0, front toward the street) are
// best-effort and need one OSM/photograph verification pass when online.

const C = {
  beige: 0xb5ac9a, beigeLt: 0xc4bca9, graniteDk: 0x55524b,
  glass: 0x33454f, glassDk: 0x25313a, alu: 0x9aa2ab, cap: 0xd8d4c8,
  mech: 0x878d94, dark: 0x191d21,
};

let T = null; // THREE, injected by build() — same pattern as landmarks.js

// ---------- vertex-colour bucket (merges every primitive into one mesh) ----------
class Bkt {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.uv = []; this.idx = []; this.v = 0; }
  add(geo, hex) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, ix = geo.index;
    const [r, g, b] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2));
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(r, g, b);
      this.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(ix.getX(i) + this.v);
    else for (let i = 0; i < p.count; i++) this.idx.push(i + this.v);
    this.v += p.count;
    geo.dispose();
  }
  mesh(mat) {
    if (!this.v) return null;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return new T.Mesh(g, mat);
  }
}

class Parts {
  constructor() { this.list = []; }
  put(g, hex) { this.list.push([g, hex]); return g; }
  box(w, h, d, x, y, z, hex, ry = 0) {
    const g = new T.BoxGeometry(w, h, d);
    if (ry) g.rotateY(ry);
    g.translate(x, y + h / 2, z);
    return this.put(g, hex);
  }
  cyl(rt, rb, h, seg, x, y, z, hex) {
    const g = new T.CylinderGeometry(rt, rb, h, seg);
    g.translate(x, y + h / 2, z);
    return this.put(g, hex);
  }
}

// ---------- the model (local, front = +z) ----------
// W/D = main-slab footprint (META width/depth); entrance canopy overhangs +Z.
function drawNcc(P, W, D) {
  const HW = W / 2, HD = D / 2;      // 105 / 70
  const SLAB_H = 26;                 // main mass 1.5..27.5

  // plinth + main slab + light cap band at the roof line
  P.box(W + 1, 1.5, D + 1, 0, 0, 0, C.graniteDk);
  P.box(W, SLAB_H, D, 0, 1.5, 0, C.beige);
  P.box(W + 1.4, 0.9, D + 1.4, 0, 26.6, 0, C.cap);

  // dark glass ribbon windows, two levels, all four facades (flush insets)
  for (const y of [8.5, 16.5]) {
    for (const sz of [1, -1]) P.box(W - 20, 3.2, 0.6, 0, y, sz * (HD - 0.3), C.glassDk);
    for (const sx of [1, -1]) P.box(0.6, 3.2, D - 20, sx * (HW - 0.3), y, 0, C.glassDk);
  }
  // facade piers between the ribbons (front) + corner piers
  for (const px of [-91, -65, -39, 39, 65, 91])
    P.box(1.6, SLAB_H, 0.5, px, 1.5, HD - 0.2, C.beigeLt);
  for (const sx of [1, -1]) for (const sz of [1, -1])
    P.box(3, SLAB_H, 3, sx * (HW - 1.6), 1.5, sz * (HD - 1.6), C.beigeLt);

  // central entrance: dark glass recess, canopy on 4 columns, two steps
  P.box(34, 11, 0.8, 0, 1.5, HD - 0.1, C.dark);
  P.box(44, 0.9, 11, 0, 10.5, HD + 4.5, C.alu);            // canopy -> z 80
  for (const cx of [-16.5, -5.5, 5.5, 16.5])
    P.cyl(0.55, 0.55, 10.5, 8, cx, 0, HD + 8.5, C.cap);
  P.box(40, 0.25, 2.0, 0, 0, HD + 1.6, C.graniteDk);
  P.box(44, 0.25, 2.6, 0, 0, HD + 3.4, C.graniteDk);

  // roof: central glass atrium block + cap, offset plant room
  P.box(48, 4.0, 32, 0, 27.5, -10, C.glass);
  P.box(49, 0.5, 33, 0, 31.5, -10, C.cap);                 // top = 32 = META.height
  P.box(36, 2.4, 22, 48, 27.5, -30, C.mech);
}

export const META = {
  id: 'national_convention_centre',
  name: 'National Convention Centre',
  x: -5248.3,   // 105.8020 E — best-estimate, OFFLINE (see header caveat)
  z: 1802.4,    // 21.0125 N
  ry: 0,        // front (+Z) toward the street — guessed
  width: 210,   // main slab footprint, real metres (VERIFY)
  depth: 140,
  height: 32,   // slab + roof atrium (VERIFY)
};

// Contract: never throws; anything malformed -> null = loader skips this file.
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.Group || !THREE.BufferGeometry) return null;
    T = THREE;
    const P = new Parts();
    drawNcc(P, META.width, META.depth);
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.7, metalness: 0.08, side: THREE.DoubleSide,
    });
    const mesh = bkt.mesh(mat);
    if (!mesh) return null;
    const group = new THREE.Group();
    group.name = 'lmx_national_convention_centre';
    group.add(mesh);
    return { group, tris: bkt.idx.length / 3 };
  } catch (e) {
    return null;
  }
}