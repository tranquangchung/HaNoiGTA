// landmarks_x/womens_museum.js — BACKLOG STRONG S23 (hunt-a).
// Vietnamese Women's Museum (Bảo tàng Phụ nữ Việt Nam), Hoàn Kiếm district:
// two-storey French-colonial ochre villa, dark-red hipped tile roof, white
// string course + cornice, central entrance porch with columns, set in a
// walled garden (hedges modelled, no trees — the city layer has those).
//
// Contract: landmarks_x/index.js (landmarks30c, S00). META = { id, name, x, z,
// ry?, width, depth, height, colH? }; build(THREE, o) -> { group, tris } | null.
// Local coords: origin at footprint centre, +Z = front, Y up, ground y = 0.
// Vertex-coloured BufferGeometry, self-contained, no imports.
//
// POSITION + SIZE PROVENANCE (all local OSM data, no network needed):
// - streets.json marks: "Bảo tàng Phụ nữ Việt Nam" / "Vietnamese Women's
//   Museum", museum, (-93, 597), pri 2 -> META x/z (canonical position).
// - No building ring within 260 m of the mark in the tile extract (only
//   generic blk/apartments 119-185 m east), so the footprint is NOT ring-fit.
//   Size is best-effort from memory of the real villa (~44 x 22 m, ridge
//   ~13.5 m) — flagged for one OSM/photo verification pass (S07 precedent).
// - Orientation: nearest roads are 99-142 m out (in-block site); the widest
//   is a 13.2 m tertiary running E-W with closest point (0, 670), i.e. the
//   mark sits ~73 m N and ~93 m W of it -> front (+Z) faces that road,
//   ry = atan2(93, 73) ~ 0.90 rad.
// - Sign memory says "34 Lý Thái Tổ" but the decoded Phố Lý Thái Tổ ways
//   (ni 1615) run 560 m NE at x 214-467; the mark stays authoritative.

const C = {
  wall: 0xcfa75e, wallLt: 0xd8b26c, trim: 0xefe9da, stone: 0x77726a,
  roof: 0x8c4a36, glass: 0x2c3a42, door: 0x54382a, step: 0x8a857c,
  hedge: 0x3f5d33, iron: 0x2e3236,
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
  // hipped roof: rect base (y0) shrinking to a ridge line at y1, ends inset by `ins`
  hip(x0, x1, z0, z1, y0, y1, ins, hex) {
    const zm = (z0 + z1) / 2;
    const A = [x0, y0, z0], B = [x1, y0, z0], Cc = [x1, y0, z1], D = [x0, y0, z1];
    const R1 = [x0 + ins, y1, zm], R2 = [x1 - ins, y1, zm];
    const tris = [A, B, R2, A, R2, R1, D, Cc, R2, D, R2, R1, B, Cc, R2, D, A, R1];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(tris.flat(), 3));
    g.computeVertexNormals();
    return this.put(g, hex);
  }
}

// window rows: dark recessed boxes with a white sill, on a facade band
function windows(P, xs, y, zFace, w, h, d) {
  for (const x of xs) {
    P.box(w, h, d, x, y, zFace, C.glass);
    P.box(w + 0.5, 0.25, d + 0.2, x, y - 0.25, zFace, C.trim);
  }
}

// ---------- the model (local, front = +z, origin = footprint centre) ----------
function drawMuseum(P) {
  const W = 44, D = 22;              // footprint (META width/depth)
  const x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2;
  const Y0 = 0.5;                    // plinth top
  const EAVE = 9.2, RIDGE = 13.5;    // wall head / ridge

  // plinth + wall mass + white bands
  P.box(W + 0.8, Y0, D + 0.8, 0, 0, 0, C.stone);
  P.box(W, EAVE - Y0, D, 0, Y0, 0, C.wall);
  P.box(W + 0.3, 0.4, D + 0.3, 0, 4.8, 0, C.trim);            // string course
  P.box(W + 1.0, 0.7, D + 1.0, 0, EAVE, 0, C.trim);           // cornice
  P.hip(x0 - 0.9, x1 + 0.9, z0 - 0.9, z1 + 0.9, EAVE + 0.7, RIDGE, 12, C.roof);

  // roof dormers on the front slope (two; roof surface there runs y 11.7->11.0,
  // so the boxes start buried at 9.9 and pierce it cleanly, caps stay < ridge)
  for (const dx of [-10, 10]) {
    P.box(2.6, 2.7, 2.2, dx, 9.9, 7.0, C.wallLt);
    P.hip(dx - 1.6, dx + 1.6, 5.9, 8.1, 12.6, 13.4, 1.2, C.roof);
    P.box(1.6, 1.6, 0.3, dx, 10.3, 8.15, C.glass);
  }

  // windows: 7 per row front/back (ground + first floor), 2 per row on ends
  const fx = [];
  for (let i = 0; i < 7; i++) fx.push(x0 + 4.4 + i * 5.9);
  const ex = [];
  for (let i = 0; i < 7; i++) ex.push(x0 + 4.4 + i * 5.9);
  windows(P, fx, 1.7, z1 + 0.05, 2.1, 2.5, 0.3);   // front ground (centre bay overrides below)
  windows(P, fx, 5.7, z1 + 0.05, 2.1, 2.5, 0.3);   // front first
  windows(P, ex, 1.7, z0 - 0.05, 2.1, 2.5, 0.3);   // back ground
  windows(P, ex, 5.7, z0 - 0.05, 2.1, 2.5, 0.3);   // back first
  for (const sx of [x0 - 0.05, x1 + 0.05]) {
    for (const z of [-4.5, 4.5]) for (const y of [1.7, 5.7])
      P.box(0.3, 2.5, 2.1, sx, y, z, C.glass);
  }

  // central entrance porch: projecting bay, 2 columns, pediment cornice, door
  P.box(9, 8.9, 2.0, 0, Y0, z1 + 0.8, C.wallLt);                 // bay
  P.box(10, 0.6, 2.8, 0, EAVE - 0.3, z1 + 1.0, C.trim);          // bay cornice
  P.hip(-5.4, 5.4, z1 - 0.2, z1 + 2.6, EAVE + 0.3, EAVE + 1.9, 4, C.roof); // bay roof
  for (const cx of [-3.4, 3.4]) P.cyl(0.42, 0.5, 8.4, 10, cx, Y0, z1 + 2.2, C.trim);
  P.box(3.2, 4.6, 0.4, 0, Y0, z1 + 1.85, C.door);                // door
  P.box(4.2, 0.8, 0.5, 0, 5.2, z1 + 1.85, C.glass);              // fanlight
  P.box(8.5, 0.3, 1.0, 0, 0, z1 + 2.6, C.step);                  // steps
  P.box(9.5, 0.25, 1.0, 0, 0, z1 + 3.4, C.step);

  // front garden: low hedge with a centre gate gap + stone posts
  for (const s of [-1, 1]) {
    P.box(W / 2 - 5.5, 0.9, 0.6, s * (W / 4 + 2.75), 0, z1 + 7.5, C.hedge);
    P.box(0.8, 1.6, 0.8, s * 5.5, 0, z1 + 7.5, C.stone);         // gate posts
  }
  for (const sx of [x0 - 8, x1 + 8]) P.box(0.6, 0.9, D + 16, sx, 0, 0, C.hedge); // side hedges

  // Y15: garden grounds — ct-66 shows the villa swallowed by bare ground;
  // 4 corner trees inside the hedge line + 2 flower beds flanking the steps.
  // Canopy 0x466b33 / flowers 0xb03a2e are unique probe colours (grep-verified).
  for (const sx of [-1, 1]) for (const zz of [z1 + 3.5, z0 - 3.5]) {
    P.cyl(0.25, 0.35, 3.2, 6, sx * 20, 0, zz, C.door);
    P.box(3.8, 3.4, 3.8, sx * 20, 3.2, zz, 0x466b33);
  }
  for (const sx of [-1, 1]) {
    P.box(4.2, 0.5, 2.6, sx * 9, 0, z1 + 4.6, C.stone);
    P.box(3.6, 0.4, 2.0, sx * 9, 0.5, z1 + 4.6, 0xb03a2e);
  }
}

export const META = {
  id: 'womens_museum',
  name: "Vietnamese Women's Museum",
  x: -93,      // streets.json mark (canonical OSM position)
  z: 597,
  ry: 0.90,    // front (+Z) toward the 13.2 m tertiary road S-SE of the mark
  width: 62,   // best-effort villa footprint (no OSM ring — see header)
  depth: 38.5,
  height: 13.5,
};

// Contract: never throws; anything malformed -> null = loader skips this file.
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.Group || !THREE.BufferGeometry) return null;
    T = THREE;
    const P = new Parts();
    drawMuseum(P);
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.85, metalness: 0.03, side: THREE.DoubleSide,
    });
    const mesh = bkt.mesh(mat);
    if (!mesh) return null;
    const group = new THREE.Group();
    group.name = 'lmx_womens_museum';
    group.add(mesh);
    return { group, tris: bkt.idx.length / 3 };
  } catch (e) {
    return null;
  }
}