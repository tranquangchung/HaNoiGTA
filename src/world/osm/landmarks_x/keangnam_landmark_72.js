// landmarks_x/keangnam_landmark_72.js — BACKLOG STRONG S02 (hunt-a).
// Keangnam Landmark 72, 72 Võ Nguyên Giáp, My Dinh 1 — modern glass office
// tower (~40 storeys, ~205 m, completed ~2019), one of the tallest buildings
// in the Tay Ho side of Hanoi.
//
// Contract: landmarks_x/index.js (landmarks30c, S00). META = { id, name, x, z,
// ry?, width, depth, height, colH? }; build(THREE, o) -> { group, tris } | null.
// Local coords: origin at footprint centre, +Z = front, Y up, ground y = 0.
// Vertex-coloured BufferGeometry, same class as the landmarks2.js models
// (self-contained, no imports, ~80 primitives).
//
// POSITION CAVEAT (flagged to lead in done.txt): built OFFLINE. Site lat/lon
// ~21.0146 N / 105.7983 E from memory, projected with the same transform as
// tools/osm/landmarks.mjs (LAT0 21.0288, LON0 105.8525; MPLON 111320·cos LAT0,
// MPLAT 110574). That point lies WEST of the current OSM bbox (lon0 105.805 →
// world x0 = −4936): x = −5632.8 is ~700 m outside the map extent, so the
// tower is only visible if/when the extract grows westward. Size (40×34×205 m)
// and orientation (ry = 0, front toward the street) are best-effort and need
// one OSM/photograph verification pass when network is available.

const C = {
  glass: 0x33454f, glassDk: 0x25313a, alu: 0x9aa2ab, aluLt: 0xbcc3ca,
  granite: 0x6e6a62, graniteDk: 0x55524b, mech: 0x878d94, cap: 0xd8d4c8,
  dark: 0x191d21,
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
// W/D = podium footprint (META width/depth); the shaft is inset on it.
function drawTower(P, W, D) {
  const HW = W / 2, HD = D / 2;          // 20 / 17
  const SW = 34, SD = 28;                // shaft 34 × 28
  const sHW = SW / 2, sHD = SD / 2;      // 17 / 14
  const POD_H = 9;                       // podium height
  const TOP = 190;                       // shaft top (mech crown above)

  // podium: two granite volumes + dark storefront glass strips
  P.box(W, POD_H, D, 0, 0, 0, C.granite);
  P.box(W + 0.6, 0.7, D + 0.6, 0, POD_H, 0, C.graniteDk);        // podium cap
  for (const sz of [1, -1]) {                                     // front/back glass
    P.box(W - 4, 4.6, 0.5, 0, 1.2, sz * (HD - 0.2), C.glassDk);
    P.box(W - 4, 2.4, 0.5, 0, 6.0, sz * (HD - 0.2), C.glassDk);
  }
  for (const sx of [1, -1]) {                                     // side glass
    P.box(0.5, 4.6, D - 4, sx * (HW - 0.2), 1.2, 0, C.glassDk);
    P.box(0.5, 2.4, D - 4, sx * (HW - 0.2), 6.0, 0, C.glassDk);
  }
  // entrance: dark recess + aluminium canopy + two steps (front, +z)
  P.box(10, 5.4, 0.7, 0, 0, HD - 0.25, C.dark);
  P.box(13, 0.45, 3.2, 0, 5.9, HD + 1.2, C.alu);
  P.box(14, 0.22, 1.6, 0, 0, HD + 1.0, C.graniteDk);
  P.box(16, 0.22, 2.4, 0, -0.0, HD + 1.8, C.graniteDk);

  // shaft: blue-grey glass box + one aluminium spandrel band per floor
  P.box(SW, TOP - POD_H, SD, 0, POD_H, 0, C.glass);
  const floorH = 4.0;
  for (let y = POD_H + 2.6; y < TOP - 2; y += floorH)
    P.box(SW + 0.34, 0.72, SD + 0.34, 0, y, 0, C.alu);
  // corner columns + vertical fins (front/back ×4, sides ×2 each)
  for (const sx of [1, -1]) for (const sz of [1, -1])
    P.box(0.8, TOP - POD_H, 0.8, sx * (sHW - 0.2), POD_H, sz * (sHD - 0.2), C.aluLt);
  for (const fx of [-12, -4, 4, 12]) for (const sz of [1, -1])
    P.box(0.44, TOP - POD_H, 0.44, fx, POD_H, sz * (sHD + 0.1), C.aluLt);
  for (const fz of [-8, 0, 8]) for (const sx of [1, -1])
    P.box(0.44, TOP - POD_H, 0.44, sx * (sHW + 0.1), POD_H, fz, C.aluLt);

  // mech crown: setback louvered block + cap + rooftop plant + mast
  P.box(SW - 4, 8.5, SD - 4, 0, TOP, 0, C.mech);
  for (let i = 0; i < 3; i++)
    P.box(SW - 3.4, 0.5, SD - 3.4, 0, TOP + 1.4 + i * 2.6, 0, C.alu);   // louvre lines
  P.box(SW - 2.6, 0.6, SD - 2.6, 0, TOP + 8.5, 0, C.cap);               // crown cap
  P.box(11, 3.6, 9, -4, TOP + 9.1, 0, C.mech);                          // plant room
  P.cyl(0.22, 0.34, 5.8, 6, 8, TOP + 9.1, 0, C.aluLt);                  // mast  (top 204.9)
  P.box(2.2, 6.2, 2.2, 0, TOP + 8.5, 0, C.mech);                        // core   (top 204.7)
}

export const META = {
  id: 'keangnam_landmark_72',
  name: 'Keangnam Landmark 72',
  x: -5632.8,   // 105.7983 E — best-estimate, OFFLINE (see header caveat)
  z: 1570.2,    // 21.0146 N
  ry: 0,        // front (+Z) toward the street — guessed
  width: 40,    // podium footprint, real metres (VERIFY)
  depth: 34,
  height: 205,  // ~40 storeys incl. crown + mast base (VERIFY)
};

// Contract: never throws; anything malformed -> null = loader skips this file.
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.Group || !THREE.BufferGeometry) return null;
    T = THREE;
    const P = new Parts();
    drawTower(P, META.width, META.depth);
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.55, metalness: 0.18, side: THREE.DoubleSide,
    });
    const mesh = bkt.mesh(mat);
    if (!mesh) return null;
    const group = new THREE.Group();
    group.name = 'lmx_keangnam_landmark_72';
    group.add(mesh);
    return { group, tris: bkt.idx.length / 3 };
  } catch (e) {
    return null;
  }
}