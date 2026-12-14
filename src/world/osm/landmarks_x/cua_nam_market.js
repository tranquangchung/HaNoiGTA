// landmarks_x/cua_nam_market.js — BACKLOG WAVE 24 PV09 (tho32, 2026-12-12).
// "Chợ Cửa Nam" (Cua Nam market) — neighbourhood market on its REAL OSM outline.
// Source: OSM way/704134615 (building=retail, name "Chợ Cửa Nam"), queried
// live 2026-12-12 from lz4.overpass-api.de; ring == landmarks.json places[54]
// "Chợ Cửa Nam" (verified identical point list) and == the tile stand-in under
// it (t_-3_0); stand-in suppressed via the HIDE ring added in landmarks.js
// (Y11 bach_ma pattern — see done.txt).
//
// OBB of the ring (min-area rect, an offline script): 64.38 x 28.90 m, centre
// (-1113.67, 82.44); ring vertex centroid (-1114.02, 74.44) is inside the OBB
// and inside the META collider AABB (lmxHit skips the kit place building).
// Front (+Z) faces the primary road 22.9 m to the west (footway 17.3 m);
// ry = -1.5359 rad (local +Z ~ world -X). Polygon area 1577 m2 (places a=1577).
//
// STYLE PROVENANCE / UNCERTAINTY (chairman rule): outline, centre, orientation
// and area are real OSM data. The tile records h=16/levels=5 for the stand-in;
// the model is a one-and-a-half-storey open arcade market (ground arcade open
// to the stalls + shuttered upper band) under a low blue-grey hip roof to
// 11.5 — the typical neighbourhood-market idiom, NOT photo-verified; recorded
// in done.txt. Five striped awnings over the arcade bays (task: awnings),
// interior stall rows (task: stalls) and simple crowd figures (task: crowds).
// (C) OpenStreetMap contributors, ODbL.

const C = {
  wall: 0xd2c9ae,     // pale plaster
  wallDk: 0xb0a582,   // piers / pilasters
  trim: 0xece6d6,     // cornice / sign band
  stone: 0x8f8a80,    // plinth + steps
  redDk: 0x7c2d24,    // sign trims
  glass: 0x2c3a42,    // upper-band window glass
  shutter: 0x3d6b52,  // green shutters (neighbourhood-market idiom)
  door: 0x54382a,     // service doors
  roof: 0x49525c,     // blue-grey hip roof
  roofDk: 0x383f47,   // ridge cap
  iron: 0x4a4f52,     // columns + awning struts
  floor: 0x9a958c,    // interior floor
  ceil: 0x2b2825,     // ceiling plane
  tarp: [0x8c3b2e, 0x3b5a72, 0x4a6b46, 0xc9a227],
  awn: [0xb3402f, 0x3d7a45, 0x2f6db3, 0xc9a227, 0xb3402f], // per-bay awnings
  shirts: [0xd8d2c2, 0x3b5a72, 0x77726a, 0x8c5a3b, 0x4a6b52, 0xa63d2f],
  pants: [0x3a3f44, 0x54483a, 0x2c3a42],
  skin: 0xb08a68,
};

const META = {
  id: 'cua_nam_market',
  name: 'Chợ Cửa Nam (Cua Nam Market)',
  x: -1113.67,
  z: 82.44,
  ry: -1.5359,   // local +X along OBB long axis, front (+Z) to the primary road
  width: 64.8,   // real OBB 64.38 + 0.42 margin
  depth: 29.3,   // real OBB 28.90 + 0.40 margin
  height: 11.5,  // ridge cap top
  colH: 9.65,    // collider: wall mass + cornice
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
  person(P, x, y, z, i) { // legs+torso+head boxes, 24 tris
    const shirt = C.shirts[i % C.shirts.length], pant = C.pants[(i * 2 + 1) % C.pants.length];
    P.box(0.34, 0.78, 0.2, x, y, z, pant);
    P.box(0.4, 0.62, 0.24, x, y + 0.78, z, shirt);
    P.box(0.2, 0.22, 0.2, x, y + 1.4, z, C.skin);
  }
}

// ---------- the model (local, front = +Z, origin = OBB centre) ----------
function drawMarket(P) {
  const HW = 32.19, HD = 14.45, WT = 0.6; // half footprint (OBB), wall thickness
  const Y0 = 0.4, WTOP = 9.2;             // plinth top, wall top (eave line)
  const WH = WTOP - Y0;
  const fz = HD - WT / 2;                 // front wall centre z
  const BAY = [-24, -12, 0, 12, 24];      // five 6 m arcade bays, openings y Y0..5.2

  // ---- plinth + wall mass ----
  P.box(65.4, Y0, 29.9, 0, 0, 0, C.stone);                         // plinth
  P.box(2 * HW, WH, WT, 0, Y0, -(HD - WT / 2), C.wall);            // back wall
  P.box(WT, WH, 2 * HD - 2 * WT, -(HW - WT / 2), Y0, 0, C.wall);   // west wall
  P.box(WT, WH, 2 * HD - 2 * WT, HW - WT / 2, Y0, 0, C.wall);      // east wall
  // front wall: 6 full-height segments (piers) + band over the 5 bays
  for (const [c, w] of [[-29.6, 5.19], [-18, 6], [-6, 6], [6, 6], [18, 6], [29.6, 5.19]])
    P.box(w, WH, WT, c, Y0, fz, C.wall);
  for (const cx of BAY) P.box(6.0, WTOP - 5.2, WT, cx, 5.2, fz, C.wall);

  // ---- arcade piers + steps ----
  for (const px of [-27, -21, -15, -9, -3, 3, 9, 15, 21, 27])
    P.box(0.9, 5.0, 0.8, px, Y0, HD + 0.12, C.wallDk);
  for (const cx of BAY) P.box(6.6, 0.25, 1.4, cx, 0, HD + 0.85, C.stone);

  // ---- striped awnings over the five bays (task: awnings) ----
  for (let i = 0; i < 5; i++) {
    const cx = BAY[i];
    P.box(6.4, 0.1, 1.9, cx, 5.28, HD + 0.95, C.awn[i]);           // canopy
    P.box(6.4, 0.26, 0.05, cx, 5.1, HD + 1.88, C.trim);            // valance
    for (const sx of [-3.0, 3.0])
      P.box(0.07, 0.8, 0.07, cx + sx, 4.55, HD + 1.7, C.iron);     // struts
  }

  // ---- sign band over the middle bay + cornice + roof ----
  P.box(10.0, 1.4, 0.15, 0, 6.7, HD + 0.15, C.trim);
  P.box(10.4, 0.2, 0.17, 0, 6.48, HD + 0.16, C.redDk);
  P.box(10.4, 0.2, 0.17, 0, 8.12, HD + 0.16, C.redDk);
  P.box(65.0, 0.45, 29.4, 0, WTOP, 0, C.trim);                     // cornice 9.2..9.65
  P.hip(-HW - 0.8, HW + 0.8, -HD - 0.8, HD + 0.8, 9.65, 11.2, 18, C.roof);
  P.box(29.0, 0.3, 0.8, 0, 11.12, 0, C.roofDk);                    // ridge cap (top 11.42)

  // ---- corner pilasters ----
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.box(1.3, WH, 1.3, sx * (HW - 0.45), Y0, sz * (HD - 0.45), C.wallDk);

  // ---- upper-band windows (front) + shutters ----
  for (const cx of [-29.6, -18, -6, 6, 18, 29.6])
    for (const dx of [-1.4, 1.4]) {
      P.box(1.5, 2.2, 0.2, cx + dx, 5.95, HD + 0.07, C.glass);
      P.box(0.34, 2.2, 0.08, cx + dx - 0.95, 5.95, HD + 0.1, C.shutter);
      P.box(0.34, 2.2, 0.08, cx + dx + 0.95, 5.95, HD + 0.1, C.shutter);
    }
  for (const cx of BAY)
    for (const dx of [-1.4, 1.4]) P.box(1.5, 2.2, 0.2, cx + dx, 5.95, HD + 0.07, C.glass);
  // sides + back
  for (const z of [-8.5, -2.5, 3.5, 9])
    for (const sx of [-1, 1]) P.box(0.2, 2.0, 1.5, sx * (HW + 0.07), 6.05, z, C.glass);
  for (const x of [-26, -13, 0, 13, 26]) P.box(1.4, 1.8, 0.2, x, 6.15, -(HD + 0.07), C.glass);
  P.box(3.0, 3.2, 0.25, -24, Y0, -(HD + 0.1), C.door);             // back service doors
  P.box(2.4, 3.0, 0.25, 24, Y0, -(HD + 0.1), C.door);

  // ---- interior: floor, ceiling, columns, stall rows (task: stalls) ----
  P.box(2 * HW - 1.2, 0.14, 2 * HD - 1.2, 0, Y0, 0, C.floor);
  P.box(2 * HW - 1.2, 0.3, 2 * HD - 1.2, 0, 8.6, 0, C.ceil);
  for (const x of [-27, -13.5, 13.5, 27]) for (const z of [-6.5, 6.5])
    P.box(0.7, 8.06, 0.7, x, 0.54, z, C.iron);
  let si = 0;
  for (const z of [-10.5, 9.5])                                     // rows; centre aisle clear
    for (const x of [-29, -18, -6, 6, 18, 29]) {
      if (Math.abs(x) > 25 && z > 0) continue;                      // front corners stay open
      P.box(3.0, 1.2, 1.5, x, 0.54, z, C.tarp[si++ % C.tarp.length]);
    }

  // ---- crowds (task: crowds): front apron at the bays + a few inside ----
  const figs = [[-24, 12.4], [-22.4, 13.0], [-12, 12.2], [0, 12.8], [1.7, 12.2],
    [12, 12.5], [24, 12.3], [25.6, 12.9], [-6, -2], [18, 4], [-18, 4]];
  for (let i = 0; i < figs.length; i++)
    P.person(P, figs[i][0], 0.54, figs[i][1], i);
}

export { META };

// Contract: never throws; anything malformed -> null = loader skips this file.
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.Group || !THREE.BufferGeometry) return null;
    T = THREE;
    const P = new Parts();
    drawMarket(P);
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    const mat = new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.86, metalness: 0.02, side: T.DoubleSide,
    });
    const mesh = bkt.mesh(mat);
    if (!mesh) return null;
    const group = new T.Group();
    group.name = 'lmx_cua_nam_market';
    group.add(mesh);
    return { group, tris: Math.round(bkt.idx.length / 3) };
  } catch (e) {
    return null;
  }
}