// landmarks_x/book_market_19_12.js — BACKLOG WAVE 24 PV09 (tho32, 2026-12-12).
// "Book Market and Cafes" (chợ sách 19-12) — the café/book-stall cluster of
// OSM node/2290037023 (amenity=marketplace, name:en="Book Market and Cafes"),
// queried live 2026-12-12 from lz4.overpass-api.de; node world position
// (-472.1, 418.5). The 19-12 book STREET row itself is already built as
// lmx book_street_19_12 at (-490.1, 459.5); this module adds the node's own
// cafe cluster the task asks for ("19-12 markets ... stalls, awnings, crowds").
//
// Placement: node sits ~4-5 m south of tile building[145] (kind='roof', h=12.8,
// south edge z~418.6-421.9 near x -475.7, t_-1_0); the cluster centre is at
// (-472.8, 417.4), long axis along the building front (ry=-0.16), footprint
// 9.4 x 4.4 m — clear of that building, the footway (4.8 m west of the node)
// and the service roads (8.6-8.8 m east). Sidewalk-cafe idiom: awnings off the
// back edge, cafe tables, parasols, book crates, A-board, a few figures.
// STYLE PROVENANCE / UNCERTAINTY (chairman rule): position and the cluster's
// existence are real OSM data; layout, colours and furniture are the typical
// Hanoi book-street/cafe idiom, NOT photo-verified; recorded in done.txt.
// (C) OpenStreetMap contributors, ODbL.

const C = {
  canopy: [0xb3402f, 0xc9a227],   // red / ochre awnings off the building edge
  trim: 0xece6d6,
  wood: 0x8a6a44,                 // crates + table tops
  woodDk: 0x6e5232,
  metal: 0x4a4f52,                // parasol poles, table legs
  parasol: [0xb3402f, 0x2f6db3],  // red / blue parasols
  book: [0xa63d2f, 0x2f6db3, 0x3d7a45, 0xc9a227, 0xd8d2c2],
  board: 0x2b3440,                // A-board frame
  boardFace: 0xf0e8d2,
  shirts: [0xd8d2c2, 0x3b5a72, 0x77726a, 0x8c5a3b],
  pants: [0x3a3f44, 0x54483a],
  skin: 0xb08a68,
};

const META = {
  id: 'book_market_19_12',
  name: 'Book Market and Cafes (19-12)',
  x: -472.8,
  z: 417.4,
  ry: 2.98,      // long axis along the tile-building front; +Z (open side,
                 // tables/parasols) faces AWAY from the building, awnings on
                 // its edge (-0.16 + pi; building sits at world +Z of centre)
  width: 9.4,    // cluster extent incl. awnings/parasols
  depth: 4.4,
  height: 3.0,   // parasol top
};

let T = null; // THREE, injected by build()

// ---------- vertex-colour bucket (same pattern as dong_xuan_market.js) ----------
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
  cone(rt, rb, h, x, y, z, hex) { // parasol canopy: low-poly cone, base at y+h
    const g = new T.CylinderGeometry(rt, rb, h, 8, 1, false);
    g.translate(x, y + h / 2, z);
    return this.put(g, hex);
  }
  person(P, x, y, z, i) { // legs+torso+head boxes, 24 tris
    const shirt = C.shirts[i % C.shirts.length], pant = C.pants[(i * 2 + 1) % C.pants.length];
    P.box(0.34, 0.78, 0.2, x, y, z, pant);
    P.box(0.4, 0.62, 0.24, x, y + 0.78, z, shirt);
    P.box(0.2, 0.22, 0.2, x, y + 1.4, z, C.skin);
  }
}

// ---------- the model (local, front = +Z, origin = cluster centre) ----------
function drawCafe(P) {
  // ---- awnings off the back (building) edge ----
  for (let i = 0; i < 2; i++) {
    const cx = -2.2 + i * 4.4;
    P.box(4.0, 0.1, 1.7, cx, 2.42, -1.25, C.canopy[i]);
    P.box(4.0, 0.24, 0.05, cx, 2.26, -0.42, C.trim);
    for (const sx of [-1.8, 1.8])
      P.box(0.07, 0.7, 0.07, cx + sx, 1.78, -0.55, C.metal);
  }
  // banner strip on the back edge
  P.box(3.2, 0.5, 0.05, 0, 1.95, -2.0, C.canopy[0]);

  // ---- cafe tables + chairs (task: stalls-as-cafe) ----
  for (const cx of [-2.8, 0, 2.8]) {
    P.box(0.9, 0.06, 0.9, cx, 0.7, 0.75, C.wood);            // top
    P.box(0.1, 0.7, 0.1, cx, 0, 0.75, C.metal);              // leg
    P.box(0.5, 0.05, 0.5, cx, 0, 0.75, C.metal);             // foot
    for (const sx of [-0.85, 0.85]) {                        // chairs
      P.box(0.42, 0.44, 0.42, cx + sx, 0, 0.75, C.woodDk);
      P.box(0.42, 0.42, 0.07, cx + sx, 0.44, 0.75 + (sx < 0 ? -0.18 : 0.18), C.woodDk);
    }
  }

  // ---- parasols ----
  for (let i = 0; i < 2; i++) {
    const cx = -1.4 + i * 2.8;
    P.box(0.08, 2.4, 0.08, cx, 0, 0.35, C.metal);
    P.cone(0.06, 1.25, 0.55, cx, 2.4, 0.35, C.parasol[i]);   // top 2.95
  }

  // ---- book crates + stacked books (task: stalls) ----
  for (let i = 0; i < 3; i++) {
    const cx = 3.7 - (i % 2) * 0.1, cz = -1.5 + i * 0.62;
    P.box(0.55, 0.4, 0.55, cx, 0, cz, C.wood);
    P.box(0.45, 0.07, 0.45, cx, 0.4, cz, C.book[i % C.book.length]);
  }
  P.box(0.55, 0.4, 0.55, -3.9, 0, -1.3, C.woodDk);           // stacked pair, left end
  P.box(0.55, 0.4, 0.55, -3.9, 0.4, -1.3, C.wood);
  P.box(0.45, 0.07, 0.45, -3.9, 0.8, -1.3, C.book[3]);
  P.box(0.45, 0.07, 0.45, -3.86, 0.87, -1.28, C.book[1]);

  // ---- A-board sign at the west end ----
  P.box(0.06, 1.1, 0.5, -4.45, 0, 0.6, C.board, 0.25);
  P.box(0.05, 0.72, 0.4, -4.42, 0.18, 0.6, C.boardFace, 0.25);

  // ---- crowds (task: crowds): browsers + sitters-standers, deterministic ----
  const figs = [[-2.8, 1.7], [0.9, 1.65], [3.3, -0.9], [-4.0, 0.1], [-1.2, -0.6]];
  for (let i = 0; i < figs.length; i++)
    P.person(P, figs[i][0], 0, figs[i][1], i);
}

export { META };

// Contract: never throws; anything malformed -> null = loader skips this file.
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.Group || !THREE.BufferGeometry) return null;
    T = THREE;
    const P = new Parts();
    drawCafe(P);
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    const mat = new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.86, metalness:0.02, side: T.DoubleSide,
    });
    const mesh = bkt.mesh(mat);
    if (!mesh) return null;
    const group = new T.Group();
    group.name = 'lmx_book_market_19_12';
    group.add(mesh);
    return { group, tris: Math.round(bkt.idx.length / 3) };
  } catch (e) {
    return null;
  }
}