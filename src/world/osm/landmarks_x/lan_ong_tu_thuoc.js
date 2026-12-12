// landmarks_x/lan_ong_tu_thuoc.js — BACKLOG PH04 (fp5).
// Phố Lãn Ông ("traditional medicine shops, sacks and drawers of herbs") —
// a sidewalk tủ thuốc bắc: a tall wooden herb cabinet with a grid of small
// labelled drawers, a weighing counter with a brass balance, and burlap herb
// sacks. Street furniture, not a building — footprint = the display itself.
//
// Contract: landmarks_x/index.js. META = { id, name, x, z, ry?, width, depth,
// height, colH? }; build(THREE, o) -> { group, tris } | null. Local coords:
// origin at footprint centre, +Z = front (faces the roadway), Y up, ground
// y = 0. Vertex-coloured BufferGeometry, self-contained, no imports.
//
// POSITION + SIZE PROVENANCE (all local OSM data, no network):
// - streets.json names idx 1560 = "Phố Lãn Ông"; decoded ways
//   ([-441.5,-729.5],[-277,-716.5],[-269,-716],[-257.5,-721]), L ~ 185.6 m,
//   single tile t_-1_-2.json (2016 buildings, 115 roads, 3 green, 0 rail).
// - Site scan (site_scan.cjs, segment-exact rect test vs every building/green
//   ring in the tile): no landmarks.json entry and no landmarks_x META within
//   40 m of the street -> no duplicate. Mid-street s=88, lateral -4 (south
//   side): centreline (-353.8,-722.6) -> footprint centre (-353.5,-726.6);
//   5 x 2.5 m rect: 0 ring hits, nearest building 1.9 m behind (h 12.8),
//   front edge 0.44 m clear of the roadway edge (RW 6 m narrow lane).
// - Front (+Z) faces the roadway (N): ry = atan2(-0.075, 0.997) ~ -0.075.
// - CONTENT CAVEAT (WAVE 9 rule): generic traditional-medicine shopfront.
//   No real brands, no real house numbers, no real people. The street is
//   named after the physician Lê Hữu Trác — he is NOT used as a shop name.
//   Sign board carries colour-block lettering abstraction only.
// - Size: cabinet 4.4 m wide x 2.15 m tall (typical tall herb cabinet),
//   sign top 3.2 m (street furniture heights, best-effort).

const C = {
  wood: 0x8a6242, woodDk: 0x5f4028, woodMd: 0x74513a,
  drawer: [0xa8794f, 0x9c6f47, 0xb5875a],           // warm wood variations
  label: 0xe8dcc0,                                    // paper drawer labels
  indigo: 0x2e4a6a, gold: 0xc8a84a,                   // sign board
  burlap: [0xc2a878, 0xb59a6a, 0xcbb088], burlapDk: 0x8f7a52,
  red: 0xa8453a, brass: 0xb8963a, iron: 0x4a4a4a, herb: 0x5a7a4a,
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

// ---------- the display (local: front = +z, origin = footprint centre) ----------
function drawCabinet(P) {
  // plinth + cabinet body + cornice
  P.box(4.6, 0.16, 1.4, 0, 0, -0.05, C.woodDk);
  P.box(4.4, 2.15, 0.66, 0, 0.16, -0.4, C.wood);
  P.box(4.7, 0.14, 0.8, 0, 2.31, -0.38, C.woodDk);
  // drawer grid 10 x 5 on the +Z face; deterministic tone variety,
  // paper labels on alternating drawers, every 5th drawer dark ("full")
  for (let k = 0; k < 10; k++) {
    for (let r = 0; r < 5; r++) {
      const x = -1.89 + k * 0.42, y = 0.3 + r * 0.38;
      const dark = (k + r) % 5 === 0;
      P.box(0.36, 0.34, 0.05, x, y, -0.045, dark ? C.woodDk : C.drawer[(k * 7 + r * 3) % 3]);
      if (!dark && (k + r) % 2 === 0)
        P.box(0.16, 0.1, 0.012, x, y + 0.12, -0.012, C.label);
    }
  }
  // sign board on two posts above the cornice (faces the roadway)
  for (const px of [-1.1, 1.1]) P.box(0.07, 0.3, 0.07, px, 2.45, -0.38, C.woodDk);
  P.box(2.9, 0.45, 0.06, 0, 2.72, -0.38, C.indigo);
  P.box(2.9, 0.06, 0.075, 0, 2.72, -0.38, C.gold);
  P.box(2.5, 0.16, 0.072, 0, 2.86, -0.38, C.gold); // lettering band abstraction
}

function drawCounter(P) {
  // weighing counter, front-left: top + 4 legs + front panel
  P.box(1.9, 0.08, 0.6, -1.25, 0.82, 0.32, C.wood);
  for (const lx of [-0.85, 0.85]) for (const lz of [-0.22, 0.22])
    P.box(0.07, 0.82, 0.07, -1.25 + lx, 0, 0.32 + lz, C.woodDk);
  P.box(1.8, 0.5, 0.05, -1.25, 0.28, 0.58, C.woodDk);
  // brass balance: base + post + arm + two pans
  P.box(0.3, 0.04, 0.2, -1.55, 0.9, 0.32, C.brass);
  P.cyl(0.022, 0.03, 0.45, 6, -1.55, 0.94, 0.32, C.brass);
  P.box(0.56, 0.03, 0.03, -1.55, 1.36, 0.32, C.brass);
  for (const sx of [-0.24, 0.24]) P.cyl(0.09, 0.06, 0.035, 8, -1.55 + sx, 1.14, 0.32, C.brass);
  // herb boxes + one open box of greens, counter right end
  P.box(0.28, 0.14, 0.22, -0.95, 0.9, 0.32, C.woodMd);
  P.box(0.26, 0.12, 0.2, -0.55, 0.9, 0.3, C.wood);
  P.box(0.3, 0.14, 0.22, -0.15, 0.9, 0.32, C.woodMd);
  P.box(0.24, 0.06, 0.16, -0.15, 1.02, 0.32, C.herb);
}

function drawSacks(P) {
  // burlap herb sacks, right of the counter on the plinth (deterministic ry)
  const S = [
    [1.05, 0.25, 0.5, 0.6, 0.4, 0.2, 0],
    [1.7, 0.15, 0.44, 0.5, 0.36, -0.35, 1],
    [2.05, 0.45, 0.38, 0.42, 0.32, 0.5, 2],
    [1.4, 0.42, 0.42, 0.55, 0.34, 0.1, 1],
  ];
  for (const [x, z, w, h, d, ry, ci] of S) {
    P.box(w, h, d, x, 0.16, z, C.burlap[ci], ry);
    P.box(w * 0.36, 0.13, d * 0.45, x, 0.16 + h, z, C.burlapDk, ry);
  }
  // red cord on the first sack
  P.box(0.52, 0.06, 0.42, 1.05, 0.62, 0.25, C.red, 0.2);
}

export const META = {
  id: 'lan_ong_tu_thuoc',
  name: 'Két thuốc Bắc (Phố Lãn Ông)',
  x: -353.5,   // mid-street s=88, lateral -4 (south side); see header
  z: -726.6,
  ry: -0.075,  // front (+Z) faces the roadway (N)
  width: 4.8,  // cabinet 4.4 + margins (collider box, META-centred)
  depth: 1.6,
  height: 3.25, // sign board top ~3.17
};

// Contract: never throws; anything malformed -> null = loader skips this file.
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.Group || !THREE.BufferGeometry) return null;
    T = THREE;
    const P = new Parts();
    drawCabinet(P);
    drawCounter(P);
    drawSacks(P);
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.85, metalness:0.03, side: THREE.DoubleSide,
    });
    const mesh = bkt.mesh(mat);
    if (!mesh) return null;
    const group = new THREE.Group();
    group.name = 'lmx_lan_ong_tu_thuoc';
    group.add(mesh);
    return { group, tris: bkt.idx.length / 3 };
  } catch (e) {
    return null;
  }
}