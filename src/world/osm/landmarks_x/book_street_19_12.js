// landmarks_x/book_street_19_12.js — BACKLOG STRONG S19 (hunt-a).
// "19-12 book street" — the used-book street (phố sách) of Phố 19 Tháng 12,
// Hoàn Kiếm district: a row of sidewalk book stalls (canopy, shelves of
// standing books, a low table with flat stacks) plus a banner across the row.
// Street furniture, not a building — footprint = the stall row itself.
//
// Contract: landmarks_x/index.js (landmarks30c, S00). META = { id, name, x, z,
// ry?, width, depth, height, colH? }; build(THREE, o) -> { group, tris } | null.
// Local coords: origin at row centre, +Z = front (faces the roadway), Y up,
// ground y = 0. Vertex-coloured BufferGeometry, self-contained, no imports.
//
// POSITION + SIZE PROVENANCE (all local OSM data, no network):
// - Z16 re-anchor 2026-12-11: v1 anchored "Phố Nguyễn Hữu Huân" (194,-510) —
//   WRONG street; "19-12" = Phố 19 Tháng 12, streets.json names idx 1666,
//   road rec id 6 (DUPLICATED — match by nameIdx) (-506.5,512.0)->(-455.5,349.5),
//   L=170.3. Proof: "Cà Phê Sách" cafe POI (-482,459.5) sits 7.7 m off this
//   centreline vs 1025.7 m off the v1 NHH anchor (v1's nearest book POI was
//   146 m away) — identity now data-proven, caveat retired.
// - Row centre (-490.1,459.5) ON the rendered footway1 w1.8 centreline
//   (-500,491)->(-455.3,349.4, hugging the way), beside the café (8.1 m E);
//   ry = 1.2679 rad: local +X -> street dir (0.2994,0,-0.9542), front +Z ->
//   (0.9542,0,0.2994) ENE toward café/service road/hotel. Band
//   x[-496.6,-483.6] z[446.6,472.4] verified building-free (no bldg within
//   30 m of the way at s 43..70; hotel wall -479 ~5 m E of row). Sidewalk
//   book stalls on the footway per the header description.
// - Row: 8 stalls, 3.2 m pitch -> 25.6 m span + margins = 27 x 5 m, canopy
//   2.6 m, banner top 3.5 m (street furniture heights, best-effort).

const C = {
  wood: 0x8a6a48, woodDk: 0x6e5238, iron: 0x3a3f44, trim: 0xefe9da,
  canopy: [0x2f6db3, 0x3d7a45, 0xb3402f],          // blue / green / red
  books: [0xa63d2f, 0x2f5fa6, 0x3d7a45, 0xc9a227, 0x7a4f9e, 0xd8763a, 0x4a6b52, 0x8c2f4a],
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

// ---------- one stall (local: centre x = cx, front = +z) ----------
function stall(P, cx, i) {
  const can = C.canopy[i % 3];
  // posts + canopy + fascia
  for (const px of [-1.45, 1.45]) for (const pz of [-1.0, 1.0])
    P.box(0.09, 2.5, 0.09, cx + px, 0, pz, C.woodDk);
  P.box(3.2, 0.1, 2.5, cx, 2.5, 0, can);
  P.box(3.2, 0.28, 0.05, cx, 2.24, 1.24, C.trim);
  // back panel + side panels
  P.box(3.1, 2.0, 0.07, cx, 0.2, -1.05, C.woodDk);
  for (const sx of [-1.52, 1.52]) P.box(0.06, 1.7, 2.0, cx + sx, 0.25, -0.05, C.woodDk);
  // two shelf rows with standing books (deterministic variety)
  for (const sy of [0.95, 1.55]) {
    P.box(2.9, 0.06, 0.55, cx, sy, -0.78, C.wood);
    for (let k = 0; k < 6; k++) {
      const h = 0.3 + ((i * 7 + k * 13) % 3) * 0.05;
      P.box(0.26, h, 0.18, cx - 1.2 + k * 0.44, sy + 0.06, -0.76,
        C.books[(i * 5 + k * 3) % C.books.length]);
    }
  }
  // low table with flat stacks + legs
  P.box(2.7, 0.07, 0.95, cx, 0.8, 0.45, C.wood);
  for (const lx of [-1.25, 1.25]) for (const lz of [0.05, 0.85])
    P.box(0.07, 0.8, 0.07, cx + lx, 0, lz, C.woodDk);
  for (const sx of [-0.7, 0.7]) for (let j = 0; j < 3; j++)
    P.box(0.36, 0.05, 0.27, cx + sx, 0.87 + j * 0.055, 0.45,
      C.books[(i * 3 + j * 5 + 2) % C.books.length]);
  // stool (negative-x side: clears the table leg at +1.25)
  P.cyl(0.17, 0.19, 0.45, 8, cx - 1.05, 0, 0.75, C.woodDk);
}

// ---------- the whole row (local, front = +z, origin = row centre) ----------
function drawRow(P) {
  const N = 8, pitch = 3.2, x0 = -(N - 1) * pitch / 2;
  for (let i = 0; i < N; i++) stall(P, x0 + i * pitch, i);
  // banner across the middle two stalls
  for (const px of [-2.4, 2.4]) P.box(0.1, 3.6, 0.1, px, 0, 1.7, C.iron);
  P.box(5.4, 0.85, 0.05, 0, 2.6, 1.7, C.canopy[2]);
  P.box(5.6, 0.1, 0.07, 0, 2.52, 1.7, C.trim);
}

export const META = {
  id: 'book_street_19_12',
  name: '19-12 Book Street (Phố 19 Tháng 12)',
  x: -490.1,  // on footway1 centreline beside "Cà Phê Sách" (see header)
  z: 459.5,
  ry: 1.2679, // street-aligned: +X along street, front (+Z) ENE to café side
  width: 27,  // 8 stalls x 3.2 m pitch + margins (row length)
  depth: 5,   // stall depth + banner stand-off
  height: 3.6, // banner pole top (banner 3.45)
};

// Contract: never throws; anything malformed -> null = loader skips this file.
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.Group || !THREE.BufferGeometry) return null;
    T = THREE;
    const P = new Parts();
    drawRow(P);
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.85, metalness:0.03, side: THREE.DoubleSide,
    });
    const mesh = bkt.mesh(mat);
    if (!mesh) return null;
    const group = new THREE.Group();
    group.name = 'lmx_book_street_19_12';
    group.add(mesh);
    return { group, tris: bkt.idx.length / 3 };
  } catch (e) {
    return null;
  }
}