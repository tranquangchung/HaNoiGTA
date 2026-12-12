// landmarks_x/phuc_kien_hall.js — BACKLOG WAVE 24 PV13 (tho37).
// Hội quán Phúc Kiến (Fujian assembly hall), Phố Lãn Ông, Hoàn Kiếm — the
// hall of Fujian (Phúc Kiến) merchants in Old Hanoi: walled compound with a
// gate building + plaque, incense courtyard (thiên tỉnh) with bronze burner
// and stone urns, and the main hall on a stone podium under a curved tile
// roof with upturned ridge ends. Red-ochre walls, dark grey-green ngói.
//
// Contract: landmarks_x/index.js. META = { id, name, x, z, ry?, width, depth,
// height, colH? }; build(THREE, o) -> { group, tris } | null. Local coords:
// origin at footprint centre, +Z = front (faces the roadway), Y up, ground
// y = 0. Vertex-coloured BufferGeometry, self-contained, no imports.
//
// POSITION + SIZE PROVENANCE (all local OSM data, no network):
// - Street: streets.json idx 1560 "Phố Lãn Ông"; tile t_-1_-2.json segment
//   (-441.5,-729.5)->(-322.6,-720.1) passes x=-409.1 at z=-726.7, roadway
//   w 5.5 (residential) -> south edge z=-729.45.
// - Site: south side mid-street, the tile building cluster 465/466/468/470/
//   471/480 (h 9.6-16, bbox x -418..-400, z -733..-762) occupies exactly this
//   deep-lot position. Verified offline (check_site.py, iconHide algorithm
//   replicated): the authored HIDE ring in landmarks.js (footprint + 0.5 m
//   margin, east 1.0 m to catch bld 468's centroid) hides those 6 buildings,
//   0 roads cross the footprint, 0 POIs within 2 m; kept neighbours 19
//   (party wall, 0.9 m overlap = shared-wall read) / 475 / 516 / 477 frame it.
//   Y11 bach_ma_temple is the precedent for a large lmx landmark in a dense
//   OQ block with an authored hide ring.
// - Front (+Z) faces the roadway (N): ry = -0.0786 (street slope atan(9.4/118.9)).
// - Compound 13 x 23 m, gate 1.55 m behind the roadway edge (sidewalk steps),
//   main hall ridge 7.2 m — lower than the kept 16 m neighbours, as real.
// - CONTENT CAVEAT (network BLOCKED, N08 precedent): the hall is widely cited
//   at 36B Phố Lãn Ông, built by Fujian merchants in the late 19th c., worshipping
//   Thiên Hậu (Mazu). Exact number/year/deity UNVERIFIABLE offline -> recorded
//   in done.txt; plaque carries the address + name only, gold-on-lacquer
//   lettering via guarded CanvasTexture (train_street signFace precedent).

const C = {
  wallRed: 0x9c4a38, wallMd: 0x8a4232, red: 0xa83c2c, woodRed: 0x7c3a28,
  woodDk: 0x5a3020, tileMd: 0x4c5450, tileDk: 0x3d4442,
  stone: 0x9a968c, stoneMd: 0x848076, stoneLt: 0xb0aca0,
  bronze: 0x7a6a42, bronzeDk: 0x5f5232, gold: 0xc8a84a,
  darkIn: 0x241c16, boardDk: 0x20242e,
  green: 0x4a6a3a, greenDk: 0x3a5530, terra: 0xa85e3a,
};

let T = null; // THREE, injected by build()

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

// tilted roof slab: (x,y,z) = slab CENTRE, rx = pitch about X (+ tips the +z end down)
function slab(P, w, th, len, x, y, z, rx, hex) {
  const g = new T.BoxGeometry(w, th, len);
  g.rotateX(rx);
  g.translate(x, y, z);
  return P.put(g, hex);
}
function ball(P, r, x, y, z, hex) {
  const g = new T.SphereGeometry(r, 7, 5);
  g.translate(x, y, z);
  return P.put(g, hex);
}

// ---------- ground + perimeter wall (local: front = +z, 13 x 23 compound) ----------
function drawGroundWalls(P) {
  P.box(12.9, 0.06, 22.9, 0, 0, 0, C.stoneMd);              // courtyard flagstones
  for (const sx of [-6.3, 6.3]) {                             // side walls + coping
    P.box(0.4, 3.2, 23, sx, 0, 0, C.wallRed);
    P.box(0.56, 0.12, 23.1, sx, 3.2, 0, C.tileDk);
  }
  for (const sx of [-4.7, 4.7]) {                             // front wall, gate gap between
    P.box(3.6, 3.2, 0.4, sx, 0, 11.3, C.wallMd);
    P.box(3.76, 0.12, 0.56, sx, 3.2, 11.3, C.tileDk);
  }
  P.box(13, 3.2, 0.4, 0, 0, -11.3, C.wallRed);                // rear wall
  P.box(13.16, 0.12, 0.56, 0, 3.2, -11.3, C.tileDk);
}

// ---------- gate building (cổng): posts, open doors, upper pavilion, plaque ----------
function drawGate(P) {
  for (const sx of [-2.65, 2.65])                             // jamb walls to front wall
    P.box(0.5, 3.3, 2.2, sx, 0, 10.4, C.wallRed);
  for (const sz of [11.15, 9.65]) for (const sx of [-1.9, 1.9])
    P.cyl(0.17, 0.19, 3.0, 8, sx, 0.06, sz, C.red);           // red lim posts
  P.box(5.8, 0.4, 2.4, 0, 3.06, 10.4, C.woodRed);             // lintel beam
  P.box(3.4, 3.0, 0.12, 0, 0.06, 9.75, C.darkIn);             // shadow plane inside
  for (const sx of [-1.55, 1.55])                             // open door leaves
    P.box(0.9, 2.7, 0.07, sx, 0.06, 10.35, C.woodRed, sx < 0 ? 0.9 : -0.9);
  P.box(4.6, 1.05, 1.9, 0, 3.46, 10.4, C.wallRed);            // upper pavilion
  for (const sx of [-1.75, 1.75])                             // lattice windows flank plaque
    P.box(0.7, 0.5, 0.06, sx, 3.72, 11.36, C.woodDk);
  P.box(2.6, 0.85, 0.08, 0, 3.55, 11.39, C.boardDk);          // plaque board (text = plane)
  // gate roof: ridge along X, eave y 4.51, ridge y 5.55, pitch ~0.657
  slab(P, 6.6, 0.14, 1.75, 0, 5.03, 11.07, 0.657, C.tileMd);
  slab(P, 6.6, 0.14, 1.75, 0, 5.03, 9.73, -0.657, C.tileMd);
  P.box(6.8, 0.24, 0.42, 0, 5.55, 10.4, C.tileDk);            // ridge beam
  for (const sx of [-3.3, 3.3])                               // upturned ridge ends
    P.box(0.26, 0.5, 0.34, sx, 5.72, 10.4, C.tileDk);
  P.cyl(0.05, 0.09, 0.3, 6, 0, 5.79, 10.4, C.gold);           // finial
  for (const sx of [-3.15, 3.15])                             // upturned eave corners
    P.box(0.42, 0.12, 0.3, sx, 4.55, 11.62, C.tileDk, sx < 0 ? 0.4 : -0.4);
}

// ---------- main hall (chính điện): podium, red posts, curved tile roof ----------
function drawHall(P) {
  P.box(10.2, 0.45, 7.4, 0, 0, -7.4, C.stoneMd);              // podium
  P.box(4.0, 0.15, 0.5, 0, 0, -3.45, C.stone);                // steps down to court
  P.box(4.0, 0.30, 0.5, 0, 0, -3.95, C.stone);
  for (const sx of [-3.7, -1.25, 1.25, 3.7])                  // front red posts
    P.cyl(0.18, 0.2, 3.4, 8, sx, 0.45, -4.75, C.red);
  for (const sx of [-3.0, 3.0])                               // front wall, door gap
    P.box(2.9, 3.4, 0.28, sx, 0.45, -4.62, C.wallMd);
  P.box(3.1, 3.0, 0.1, 0, 0.45, -5.0, C.darkIn);              // interior shadow
  P.box(1.6, 0.9, 0.5, 0, 0.45, -9.9, C.woodRed);             // altar table
  P.box(0.7, 0.9, 0.3, 0, 1.35, -10.0, C.gold);               // gilded shrine abstraction
  for (const sx of [-4.36, 4.36])                             // side walls
    P.box(0.28, 3.4, 6.1, sx, 0.45, -7.5, C.wallRed);
  P.box(9.0, 3.4, 0.28, 0, 0.45, -10.36, C.wallRed);          // rear wall
  P.box(3.5, 0.42, 0.34, 0, 3.42, -4.62, C.woodRed);          // door lintel
  P.box(9.3, 0.24, 6.4, 0, 3.85, -7.5, C.woodRed);            // eave plate
  for (const sx of [-4.5, 4.5])                               // gable infill boards
    P.box(0.22, 1.9, 5.2, sx, 4.1, -7.5, C.wallRed);
  // roof: ridge along X, eave y 4.09, ridge y 6.35, pitch ~0.562
  slab(P, 10.6, 0.16, 4.3, 0, 5.22, -5.7, 0.562, C.tileMd);
  slab(P, 10.6, 0.16, 4.3, 0, 5.22, -9.3, -0.562, C.tileMd);
  P.box(10.8, 0.3, 0.5, 0, 6.35, -7.5, C.tileDk);             // ridge beam
  for (const sx of [-5.25, 5.25])                             // upturned ridge ends
    P.box(0.3, 0.62, 0.42, sx, 6.58, -7.5, C.tileDk);
  P.cyl(0.07, 0.12, 0.34, 6, 0, 6.65, -7.5, C.gold);          // finial
  P.box(10.8, 0.18, 0.22, 0, 4.02, -3.86, C.woodRed);         // eave fascias
  P.box(10.8, 0.18, 0.22, 0, 4.02, -11.14, C.woodRed);
  for (const sz of [-4.05, -10.95]) for (const sx of [-5.1, 5.1])
    P.box(0.5, 0.13, 0.34, sx, 4.16, sz, C.tileDk, sx < 0 ? 0.45 : -0.45); // corners
}

// ---------- incense court: burner, urns, tree, pots, gate lions ----------
function drawCourt(P) {
  for (const [lx, lz] of [[0, 0.26], [-0.225, -0.13], [0.225, -0.13]])
    P.cyl(0.05, 0.065, 0.55, 6, lx, 0.06, 2.8 + lz, C.bronzeDk);   // burner legs
  P.cyl(0.44, 0.34, 0.8, 10, 0, 0.55, 2.8, C.bronze);              // body
  P.cyl(0.48, 0.48, 0.09, 10, 0, 1.35, 2.8, C.bronze);             // rim
  P.cyl(0.12, 0.42, 0.34, 8, 0, 1.44, 2.8, C.bronzeDk);            // lid
  for (const sx of [-2.6, 2.6]) {                                   // stone urns
    P.cyl(0.3, 0.25, 0.72, 8, sx, 0.06, 2.8, C.stoneMd);
    P.cyl(0.33, 0.33, 0.07, 8, sx, 0.78, 2.8, C.stone);
  }
  P.cyl(0.13, 0.17, 1.7, 6, 4.6, 0.06, 7.0, C.woodDk);             // tree trunk
  ball(P, 0.95, 4.6, 2.35, 7.0, C.green);
  ball(P, 0.6, 4.1, 1.95, 7.5, C.greenDk);
  ball(P, 0.55, 5.1, 2.0, 6.6, C.green);
  for (const sx of [-2.6, 2.6]) {                                   // flower pots
    P.cyl(0.22, 0.17, 0.3, 7, sx, 0.06, -3.0, C.terra);
    ball(P, 0.22, sx, 0.44, -3.0, C.greenDk);
  }
  for (const sx of [-4.0, 4.0]) {                                   // stone lions (sidewalk)
    P.box(0.44, 0.42, 0.44, sx, 0, 11.85, C.stone);
    P.box(0.3, 0.4, 0.42, sx, 0.42, 11.85, C.stoneLt);
    P.box(0.24, 0.24, 0.28, sx, 0.82, 11.88, C.stoneLt);
  }
}

// ---------- plaque lettering: gold on lacquer, guarded (train_street precedent) ----------
function plaqueFace() {
  if (typeof document === 'undefined' || !T.CanvasTexture) return null; // offline: plain board
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 160;
  const g = cv.getContext('2d');
  g.fillStyle = '#1c1a17'; g.fillRect(0, 0, 512, 160);
  g.strokeStyle = '#c8a84a'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 144);
  g.fillStyle = '#e6c86a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 52px sans-serif'; g.fillText('HỘI QUÁN PHÚC KIẾN', 256, 62);
  g.font = '26px sans-serif'; g.fillText('36B Phố Lãn Ông · Hà Nội', 256, 120);
  const tex = new T.CanvasTexture(cv);
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(2.4, 0.75), new T.MeshBasicMaterial({ map: tex }));
  m.position.set(0, 3.97, 11.44); // on the gate pavilion face, toward the roadway
  return m;
}

export const META = {
  id: 'phuc_kien_hall',
  name: 'Hội quán Phúc Kiến (Phố Lãn Ông, Hoàn Kiếm)',
  x: -409.1, z: -742.5, ry: -0.0786,
  width: 13,    // compound wall-to-wall, local x -6.5..+6.5
  depth: 23,    // gate face to rear wall, local z -11.5..+11.5
  height: 7.2,  // main-hall ridge-end top (gate ridge 6.2)
};

// Contract: never throws; anything malformed -> null = loader skips this file.
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.Group || !THREE.BufferGeometry) return null;
    T = THREE;
    const P = new Parts();
    drawGroundWalls(P);
    drawGate(P);
    drawHall(P);
    drawCourt(P);
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    const mat = new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.88, metalness: 0.02, side: T.DoubleSide,
    });
    const mesh = bkt.mesh(mat);
    if (!mesh) return null;
    const group = new T.Group();
    group.name = 'lmx_phuc_kien_hall';
    group.add(mesh);
    const face = plaqueFace(); // +1 draw when a DOM canvas exists; plain board offline
    if (face) group.add(face);
    return { group, tris: bkt.idx.length / 3 + (face ? 2 : 0) };
  } catch (e) { return null; }
}