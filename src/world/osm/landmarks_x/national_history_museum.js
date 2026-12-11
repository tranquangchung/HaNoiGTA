// landmarks_x/national_history_museum.js — BACKLOG STRONG S14 (hunt-a).
// National Museum of Vietnamese History (Bảo tàng Lịch sử Quốc gia Việt Nam),
// Hai Bà Trưng district: French-colonial ochre-yellow complex — two-storey
// main range with attic + hipped terracotta roof, white string course and
// cornice, central entrance bay, plus two lower west wings (an L/U-shaped
// campus building).
//
// Contract: landmarks_x/index.js (landmarks30c, S00). META = { id, name, x, z,
// ry?, width, depth, height, colH? }; build(THREE, o) -> { group, tris } | null.
// Local coords: origin at footprint centre, +Z = front, Y up, ground y = 0.
// Vertex-coloured BufferGeometry, self-contained, no imports.
//
// POSITION + SIZE PROVENANCE (all local OSM data, no network needed):
// - streets.json marks: "Bảo tàng Lịch sử Quốc gia Việt Nam" / "National
//   Museum of Vietnamese History", museum, (750, 504).
// - assets/osm/tiles/t_1_0.json building ring kind="museum", centroid
//   (759.9, 484.6), h=16, 29 pts; oriented-rect fit: 100.1 x 51.5 m at 72 deg,
//   centre (758.8, 496.3) -> META x/z/ry (ry = 108 deg so local +Z faces the
//   road side: the 16.5+13.2 m primary road runs at v ~ -47 in the fit frame,
//   vs residential streets at v ~ +98).
// - Massing read off the ring: main range 63 x 18.2 m (u -13..50), north-west
//   lobe 28 x 25 m, south-west lobe 30 x 16 m, connector 13.5 x 17 m; ridge
//   height 16 m = OSM building height.

const C = {
  wall: 0xcfa75e, wallLt: 0xd8b26c, trim: 0xefe9da, stone: 0x77726a,
  roof: 0x8c4a36, glass: 0x2c3a42, door: 0x54382a, step: 0x8a857c,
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

// window rows: dark recessed boxes on a facade band
function windows(P, xs, y, zFace, w, h, d) {
  for (const x of xs) P.box(w, h, d, x, y, zFace, C.glass);
}

// ---------- the model (local, front = +z, origin = ring centre) ----------
function drawMuseum(P) {
  const Y0 = 0.6;            // plinth top
  // ---- main range: x -50..13, z -2.8..15.4, two storeys + attic ----
  const mx0 = -50, mx1 = 13, mz0 = -2.8, mz1 = 15.4;
  const mcx = (mx0 + mx1) / 2, mcz = (mz0 + mz1) / 2;
  P.box(mx1 - mx0 + 0.8, Y0, mz1 - mz0 + 0.8, mcx, 0, mcz, C.stone);          // plinth
  P.box(mx1 - mx0, 10.5 - Y0, mz1 - mz0, mcx, Y0, mcz, C.wall);                // wall mass
  P.box(mx1 - mx0 + 0.3, 0.5, mz1 - mz0 + 0.3, mcx, 5.2, mcz, C.trim);         // string course
  P.box(mx1 - mx0 + 1.0, 0.8, mz1 - mz0 + 1.0, mcx, 10.5, mcz, C.trim);        // cornice
  P.hip(mx0 - 1.0, mx1 + 1.0, mz0 - 1.0, mz1 + 1.0, 11.3, 16, 15, C.roof);     // hipped roof, ridge 16
  // windows: 8 per row front/back (ground y 2.2..4.6, first y 6.6..9.0) + 2 per end
  const fx = [];
  for (let i = 0; i < 8; i++) fx.push(mx0 + 4 + i * 7.8);
  windows(P, fx, 2.2, mz1 + 0.05, 2.0, 2.4, 0.3);
  windows(P, fx, 6.6, mz1 + 0.05, 2.0, 2.4, 0.3);
  windows(P, fx, 2.2, mz0 - 0.05, 2.0, 2.4, 0.3);
  windows(P, fx, 6.6, mz0 - 0.05, 2.0, 2.4, 0.3);
  for (const ex of [mx0 - 0.05, mx1 + 0.05]) {
    for (const z of [mcz - 4, mcz + 4]) for (const y of [2.2, 6.6])
      P.box(0.3, 2.4, 2.0, ex, y, z, C.glass);
  }
  // ---- central entrance bay on the front face ----
  const bcx = mcx;
  P.box(11, 11.6, 1.6, bcx, Y0, mz1 + 0.6, C.wallLt);                           // projecting bay
  P.box(12, 0.7, 2.2, bcx, 12.2, mz1 + 0.7, C.trim);                            // bay cornice
  for (const px of [-4.6, 4.6]) P.box(1.1, 10.4, 0.5, bcx + px, Y0, mz1 + 1.5, C.trim); // pilasters
  P.box(3.4, 4.8, 0.4, bcx, Y0, mz1 + 1.45, C.door);                            // door
  P.box(4.6, 0.9, 0.5, bcx, 5.4, mz1 + 1.45, C.glass);                          // fanlight
  P.box(9.5, 0.4, 1.0, bcx, 0, mz1 + 2.2, C.step);                              // steps
  P.box(10.5, 0.2, 1.0, bcx, 0, mz1 + 3.0, C.step);
  // ---- north-west lobe: x 12.5..40.6, z -25.7..-0.5, two storeys ----
  const nx0 = 12.5, nx1 = 40.6, nz0 = -25.7, nz1 = -0.5;
  const ncx = (nx0 + nx1) / 2, ncz = (nz0 + nz1) / 2;
  P.box(nx1 - nx0 + 0.6, Y0, nz1 - nz0 + 0.6, ncx, 0, ncz, C.stone);
  P.box(nx1 - nx0, 9.6, nz1 - nz0, ncx, Y0, ncz, C.wall);
  P.box(nx1 - nx0 + 0.9, 0.8, nz1 - nz0 + 0.9, ncx, 10.2, ncz, C.trim);
  P.hip(nx0 - 0.8, nx1 + 0.8, nz0 - 0.8, nz1 + 0.8, 11.0, 13.6, 10, C.roof);
  const lx = [];
  for (let i = 0; i < 4; i++) lx.push(nx0 + 4 + i * 6.6);
  windows(P, lx, 2.2, nz0 - 0.05, 1.9, 2.3, 0.3);
  windows(P, lx, 6.4, nz0 - 0.05, 1.9, 2.3, 0.3);
  windows(P, lx, 2.2, nz1 + 0.05, 1.9, 2.3, 0.3);
  windows(P, lx, 6.4, nz1 + 0.05, 1.9, 2.3, 0.3);
  // ---- connector: x 12.5..26, z -5.5..11.6 (between lobes, mostly hidden) ----
  P.box(13.5, 9.6, 17.1, 19.25, Y0, 3.05, C.wall);
  P.box(14.3, 0.8, 17.9, 19.25, 10.2, 3.05, C.trim);
  // ---- south-west lobe: x 20..50.1, z 9.6..25.8, single storey ----
  const sx0 = 20, sx1 = 50.1, sz0 = 9.6, sz1 = 25.8;
  const scx = (sx0 + sx1) / 2, scz = (sz0 + sz1) / 2;
  P.box(sx1 - sx0 + 0.6, Y0, sz1 - sz0 + 0.6, scx, 0, scz, C.stone);
  P.box(sx1 - sx0, 6.6, sz1 - sz0, scx, Y0, scz, C.wall);
  P.box(sx1 - sx0 + 0.9, 0.7, sz1 - sz0 + 0.9, scx, 7.2, scz, C.trim);
  P.hip(sx0 - 0.8, sx1 + 0.8, sz0 - 0.8, sz1 + 0.8, 7.9, 9.8, 9, C.roof);
  const wx = [];
  for (let i = 0; i < 5; i++) wx.push(sx0 + 3.4 + i * 5.7);
  windows(P, wx, 2.4, sz1 + 0.05, 1.9, 2.5, 0.3);
  windows(P, wx, 2.4, sz0 - 0.05, 1.9, 2.5, 0.3);
}

export const META = {
  id: 'national_history_museum',
  name: 'National Museum of Vietnamese History',
  x: 758.8,     // OSM ring centre (streets.json mark 750,504; ring t_1_0 kind=museum)
  z: 496.3,
  ry: 1.885,    // 108 deg: local +Z faces the primary road (fit-frame v ~ -47)
  width: 103,   // oriented-rect fit of the OSM ring (100.1 x 51.5)
  depth: 54,
  height: 16,   // OSM building height; ridge of the main range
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
    group.name = 'lmx_national_history_museum';
    group.add(mesh);
    return { group, tris: bkt.idx.length / 3 };
  } catch (e) {
    return null;
  }
}