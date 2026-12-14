// landmarks_x/hang_da_market.js — BACKLOG WAVE 24 PV09 (tho32, 2026-12-12).
// "Chợ Hàng Da" (Hang Da market) — covered market hall on its REAL OSM outline.
// Source: OSM way/28847036 (amenity=marketplace, building=yes,
// name:en="Hang Da market"), queried live 2026-12-12 from lz4.overpass-api.de;
// ring == assets/osm/landmarks.json places[10] "Chợ Hàng Da" (verified identical
// 9-point ring) and == tile t_-2_-1 buildings[0] kind='blk' h=16 (the stand-in
// this module replaces; tile blk is suppressed via the HIDE ring added in
// landmarks.js, Y11 bach_ma pattern — see done.txt).
//
// OBB of the ring (min-area rect, an offline script): 61.65 x 44.64 m, centre
// (-639.03,-293.77); ring vertex centroid (-642.53,-295.93) is inside the OBB
// and inside the META collider AABB (lmxHit skips the kit place building).
// Front (+Z) faces the living_street 23.4 m to the WNW (nearest road, tile
// t_-2_-1); ry = -1.1975 rad. Polygon area 2693 m2 (places a=2693).
//
// STYLE PROVENANCE / UNCERTAINTY (chairman rule): outline, centre, orientation
// and area are real OSM data. The OSM tile records levels=5 / h=16 for the
// stand-in; the model is a two-storey covered-market hall mass to the cornice
// (11.7) under a dark-slate hip roof to 16.0 — the typical old covered-market
// idiom (cf. lmx dong_xuan_market), NOT photo-verified; recorded in done.txt.
// Stalls, tarpaulin awnings over the three portals and simple crowd figures
// are the task's "stalls, awnings, crowds" elements. (C) OpenStreetMap
// contributors, ODbL.

const C = {
  wall: 0xc2a878,    // weathered ochre plaster (old-market yellow)
  wallDk: 0xa08a5e,  // pilasters / piers
  trim: 0xe9e1cc,    // white cornices / sign band
  stone: 0x8f8a80,   // plinth + entrance steps
  redDk: 0x7c2d24,   // sign trims
  glass: 0x2c3a42,   // window glass
  door: 0x54382a,    // service doors
  roof: 0x4e4a45,    // dark slate hip roof
  roofDk: 0x3a3733,  // ridge cap
  iron: 0x4a4f52,    // interior columns
  floor: 0x9a958c,   // interior concrete floor
  ceil: 0x2b2825,    // dark ceiling plane
  tarp: [0x8c3b2e, 0x3b5a72, 0x4a6b46, 0xc9a227], // stall tarps red/blue/green/ochre
  awn: [0xb3402f, 0x2f6db3, 0x3d7a45],            // portal awnings red/blue/green
  shirts: [0xd8d2c2, 0x3b5a72, 0x77726a, 0x8c5a3b, 0x4a6b52, 0xa63d2f],
  pants: [0x3a3f44, 0x54483a, 0x2c3a42],
  skin: 0xb08a68,
};

const META = {
  id: 'hang_da_market',
  name: 'Chợ Hàng Da (Hang Da Market)',
  x: -639.03,
  z: -293.77,
  ry: -1.1975,   // local +X along OBB long axis, front (+Z) to the living_street
  width: 62.0,   // real OBB 61.65 + 0.35 margin
  depth: 45.0,   // real OBB 44.64 + 0.36 margin
  height: 16.0,  // ridge cap top
  colH: 11.7,    // collider: wall mass + cornice (roof underside stays open-air)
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
  // simple crowd figure: legs+torso box + head box (24 tris), base at y
  person(P, x, y, z, i) {
    const shirt = C.shirts[i % C.shirts.length], pant = C.pants[(i * 2 + 1) % C.pants.length];
    P.box(0.34, 0.78, 0.2, x, y, z, pant);
    P.box(0.4, 0.62, 0.24, x, y + 0.78, z, shirt);
    P.box(0.2, 0.22, 0.2, x, y + 1.4, z, C.skin);
  }
}

// ---------- the model (local, front = +Z, origin = OBB centre) ----------
function drawMarket(P) {
  const HW = 30.83, HD = 22.32, WT = 0.6; // half footprint (OBB), wall thickness
  const Y0 = 0.5, WTOP = 11.2;            // plinth top, wall top (eave line)
  const WH = WTOP - Y0;
  const fz = HD - WT / 2;                 // front wall centre z

  // ---- plinth + wall mass ----
  P.box(62.6, Y0, 45.6, 0, 0, 0, C.stone);                        // plinth, ~1 m lip
  P.box(2 * HW, WH, WT, 0, Y0, -(HD - WT / 2), C.wall);           // back wall
  P.box(WT, WH, 2 * HD - 2 * WT, -(HW - WT / 2), Y0, 0, C.wall);  // west wall
  P.box(WT, WH, 2 * HD - 2 * WT, HW - WT / 2, Y0, 0, C.wall);     // east wall
  // front wall: 4 full-height segments + band over the three portals
  // (openings x[-21.5,-14.5] [-3.5,3.5] [14.5,21.5], y Y0..6.5 stay EMPTY)
  P.box(9.33, WH, WT, -26.16, Y0, fz, C.wall);
  P.box(11.0, WH, WT, -9.0, Y0, fz, C.wall);
  P.box(11.0, WH, WT, 9.0, Y0, fz, C.wall);
  P.box(9.33, WH, WT, 26.16, Y0, fz, C.wall);
  for (const cx of [-18, 0, 18]) P.box(7.0, WTOP - 6.5, WT, cx, 6.5, fz, C.wall);

  // ---- portal piers + steps ----
  for (const px of [-21.5, -14.5, -3.5, 3.5, 14.5, 21.5])
    P.box(1.0, 6.2, 0.9, px, Y0, HD + 0.15, C.wallDk);
  for (const cx of [-18, 0, 18]) {
    P.box(8.0, 0.3, 1.6, cx, 0, HD + 0.9, C.stone);               // entrance step
    P.box(8.0, 0.2, 0.5, cx, 0.3, HD + 1.45, C.stone);
  }

  // ---- awnings over the three portals (task: awnings) ----
  for (let i = 0; i < 3; i++) {
    const cx = -18 + i * 18;
    P.box(8.6, 0.12, 2.4, cx, 6.62, HD + 1.15, C.awn[i]);         // canopy
    P.box(8.6, 0.3, 0.06, cx, 6.42, HD + 2.32, C.trim);           // valance
    for (const sx of [-4.1, 4.1])                                 // struts
      P.box(0.08, 0.9, 0.08, cx + sx, 5.85, HD + 2.1, C.iron);
  }

  // ---- sign band over the middle portal + cornice + roof ----
  P.box(14.0, 1.6, 0.16, 0, 8.1, HD + 0.16, C.trim);
  P.box(14.4, 0.22, 0.18, 0, 7.86, HD + 0.17, C.redDk);
  P.box(14.4, 0.22, 0.18, 0, 9.72, HD + 0.17, C.redDk);
  for (const cx of [-4.5, 0, 4.5]) P.box(0.7, 0.9, 0.3, cx, 8.5, HD + 0.2, C.trim);
  P.box(62.6, 0.5, 45.6, 0, WTOP, 0, C.trim);                     // cornice 11.2..11.7
  P.hip(-HW - 0.9, HW + 0.9, -HD - 0.9, HD + 0.9, 11.7, 15.7, 24, C.roof);
  P.box(16.6, 0.3, 0.9, 0, 15.62, 0, C.roofDk);                   // ridge cap (top 15.92)

  // ---- corner pilasters + string course (above the portals) ----
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.box(1.4, WH, 1.4, sx * (HW - 0.5), Y0, sz * (HD - 0.5), C.wallDk);
  P.box(2 * HW + 0.3, 0.4, 2 * HD + 0.3, 0, 6.9, 0, C.trim);

  // ---- window rows: front (upper storey), sides, back ----
  for (const cx of [-26.16, -9, 9, 26.16])
    for (const dx of [-2.6, 2.6]) P.box(1.7, 2.4, 0.22, cx + dx, 7.7, HD + 0.08, C.glass);
  for (const cx of [-18, 0, 18])
    for (const dx of [-1.8, 1.8]) P.box(1.7, 2.4, 0.22, cx + dx, 7.7, HD + 0.08, C.glass);
  for (const z of [-16, -9, -2, 5, 12, 18])
    for (const sx of [-1, 1]) P.box(0.22, 2.4, 1.7, sx * (HW + 0.08), 7.7, z, C.glass);
  for (const x of [-24, -12, 0, 12, 24]) P.box(1.5, 2.0, 0.22, x, 7.9, -(HD + 0.08), C.glass);
  P.box(3.2, 3.4, 0.25, -26, Y0, -(HD + 0.1), C.door);            // back service doors
  P.box(2.6, 3.0, 0.25, 26, Y0, -(HD + 0.1), C.door);
  P.box(0.25, 3.0, 2.4, -(HW + 0.1), Y0, -14, C.door);            // west service door
  P.box(1.6, 0.3, 3.4, -(HW + 0.5), 3.2, -14, C.roofDk);          // its awning

  // ---- interior: floor, ceiling, columns, stall rows (task: stalls) ----
  P.box(2 * HW - 1.2, 0.14, 2 * HD - 1.2, 0, Y0, 0, C.floor);
  P.box(2 * HW - 1.2, 0.3, 2 * HD - 1.2, 0, 10.6, 0, C.ceil);
  for (const x of [-25, -12.5, 12.5, 25]) for (const z of [-15, 0, 15])
    P.box(0.8, 10.0, 0.8, x, 0.64, z, C.iron);
  let si = 0;
  for (const z of [-17.5, -8, 8, 17.5])                            // rows; aisles at the portals
    for (const x of [-27, -20.5, -6.5, 6.5, 20.5, 27]) {
      if (Math.abs(x) > 20 && Math.abs(z) > 15) continue;          // keep corners clear
      P.box(3.0, 1.25, 1.6, x, 0.64, z, C.tarp[si++ % C.tarp.length]);
    }

  // ---- crowds (task: crowds): portal aisles + front apron, deterministic ----
  const figs = [[-18, 20.2], [-16.2, 20.8], [0, 19.8], [1.8, 20.6], [18, 20.2], [19.6, 20.9],
    [-18, 16.5], [0, 15.8], [18, 16.6], [-6.5, 4], [6.5, -6], [-20.5, -8], [20.5, 8], [0, -12]];
  for (let i = 0; i < figs.length; i++)
    P.person(P, figs[i][0], 0.64, figs[i][1], i);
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
    group.name = 'lmx_hang_da_market';
    group.add(mesh);
    return { group, tris: Math.round(bkt.idx.length / 3) };
  } catch (e) {
    return null;
  }
}