// dong_xuan_market.js — L04: Chợ Đồng Xuân (Dong Xuan market), hand-built landmark_x file.
// Old Quarter's covered market. GC04 (WAVE 66) redo from real photos
// (stock/thamkhao/cho-dong-xuan/1.jpg, 2.jpg + tu_lieu.txt): light ivory plaster
// walls (not dark), shallow corrugated-iron (tôn) roof with a red-tile west wing,
// FIVE white gable parapets on the front roofline (the 1890 five-arch bay rhythm),
// French curved pediment + honeycomb lattice screen over the portal, a row of small
// red flags along the facade and the red 3D "CHỢ ĐỒNG XUÂN" rooftop sign (canvas
// mesh, +1 draw). The FRONT (+Z, south-southeast face toward Phố Cầu Đông / Phố
// Đồng Xuân corner) carries a projecting portal bay with THREE REAL OPENINGS
// (walk-through gaps) so the interior hall is visible from the street.
// Secondary recessed entrance on the west-southwest face.
//
// LOCAL COORDS (landmarks_x contract): origin = footprint centre, +Z = front, Y up,
// ground y=0. Footprint = min-area OBB of the real OSM building (way/1255852379,
// (C) OpenStreetMap contributors, ODbL): 85.0 m (local X) x 76.7 m (local Z),
// world centre (-320.96, -1026.12), ry = +0.4145 rad maps local +Z -> (0.402, 0.916)
// (south-southeast = the Cầu Đông façade) and local +X -> (0.916, -0.402).
// The OSM ring is inside this OBB, so the tile stand-in (h=16, t_-1_-3) sits within the
// plinth/wall prism; hiding it needs the usual landmarks.json dongXuan ring (pipeline
// WANT already lists it) — see L04/done.txt.
//
// Palette mirrors the landmarks2/landmarks_x sRGB hex conventions; build() converts to
// linear vertex colours (pow 2.2) and merges every primitive into ONE vertex-coloured
// mesh (one draw call). No addon imports; build must never throw.

export const META = {
  id: 'dong_xuan_market',
  name: 'Chợ Đồng Xuân',
  x: -320.96,
  z: -1026.12,
  ry: 0.4145,          // +23.75 deg: front (local +Z) faces the Cầu Đông / Đồng Xuân corner
  width: 85.4,         // real OBB 85.0 along local X + 0.4 collider margin (ring touches the face)
  depth: 77.1,         // real OBB 76.7 along local Z + 0.4 collider margin
  height: 17.4,        // GC04: portal pediment finial + rooftop sign top
  colH: 12,            // collider height: main hall mass to just above the cornice
};

const C = {
  wall: 0xe9e4d6,    // GC04: light ivory plaster (photo 1 — NOT dark; THAM_VAN:53)
  wallDk: 0xd3ccb8,  // pilasters / recessed gable panels
  trim: 0xe8e2d2,    // white cornices / sign band / keystones
  stone: 0x8f8a80,   // plinth + entrance step
  redDk: 0x7c2d24,   // dark-red sign trims + portal lintel marks
  glass: 0x2c3a42,   // window glass (dark, recessed look)
  door: 0x54382a,    // shopfronts / doors
  roof: 0x8b8f8a,    // GC04: weathered corrugated-iron (tôn) hip — tu_lieu "LÓP MÁI TÔN"
  roofDk: 0x6d716e,  // ridge cap + canopy
  tileRed: 0xa8563a, // GC04: red-orange tile roof, west wing (photo 1 left block)
  flagRed: 0xc22b1e, // GC04: small red flags along the facade (photo 1)
  lattice: 0x8f8878, // GC04: honeycomb (tổ ong) screen squares in the portal band
  iron: 0x4a4f52,    // interior columns
  floor: 0x9a958c,   // interior concrete floor
  ceil: 0x2b2825,    // dark ceiling plane (hides the roof underside thru the portals)
  tarp: [0x8c3b2e, 0x3b5a72, 0x4a6b46, 0x7a5c3e], // stall tarps: red/blue/green/wood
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

// GC04: triangular prism (gable parapet / pediment): base w at y0, apex +h, depth d
function triPrism(P, cx, y0, w, h, d, hex, z) {
  const hw = w / 2, z1 = z + d;
  const F0 = [cx - hw, y0, z], F1 = [cx + hw, y0, z], FT = [cx, y0 + h, z];
  const B0 = [cx - hw, y0, z1], B1 = [cx + hw, y0, z1], BT = [cx, y0 + h, z1];
  const tris = [F0, FT, F1, B1, BT, B0, F0, F1, B1, F0, B1, B0,
    F1, FT, BT, F1, BT, B1, FT, F0, B0, FT, B0, BT];
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return P.put(g, hex);
}

// ---------- the model (local, front = +Z, origin = OBB centre) ----------
function drawMarket(P) {
  const HW = 42.5, HD = 38.35, WT = 0.6;   // half footprint (OBB), wall thickness
  const Y0 = 0.5, WTOP = 11.2;             // plinth top, wall top (eave line)
  const WH = WTOP - Y0;
  const fz = HD - WT / 2;                  // front wall centre z
  const bz = HD + 0.75;                    // portal bay front wall centre z (projects 1.5 m)

  // ---- plinth + wall mass (four walls; the front keeps three REAL gaps) ----
  P.box(87, Y0, 78.7, 0, 0, 0, C.stone);                       // plinth, 1 m lip all round
  P.box(2 * HW, WH, WT, 0, Y0, -fz, C.wall);                   // back wall
  P.box(WT, WH, 2 * HD - 2 * WT, -(HW - WT / 2), Y0, 0, C.wall); // west wall
  P.box(WT, WH, 2 * HD - 2 * WT, HW - WT / 2, Y0, 0, C.wall);  // east wall
  // front wall segments — openings x -35.9..-20.1, y Y0..6.9 stay EMPTY (see-through)
  P.box(6.6, WH, WT, -39.2, Y0, fz, C.wall);                   // left of the portals
  P.box(62.6, WH, WT, 11.2, Y0, fz, C.wall);                   // right of the portals
  P.box(15.8, WTOP - 6.9, WT, -28, 6.9, fz, C.wall);           // band above the portals

  // ---- portal bay: 4 piers + band over the openings + cornice + sign ----
  for (const [cx, w] of [[-36.7, 1.6], [-30.8, 1.0], [-25.2, 1.0], [-19.3, 1.6]])
    P.box(w, 12.5, 1.5, cx, Y0, bz, C.wall);                   // piers (openings between)
  P.box(15.8, 13.0 - 6.9, 1.5, -28, 6.9, bz, C.wall);          // bay band over openings
  P.box(19.8, 0.45, 2.1, -28, 13.0, bz, C.trim);               // bay cornice
  P.box(15.4, 1.7, 0.16, -28, 9.9, HD + 1.58, C.trim);         // sign band (white)
  P.box(15.8, 0.22, 0.18, -28, 9.66, HD + 1.59, C.redDk);      // sign trim, below
  P.box(15.8, 0.22, 0.18, -28, 11.62, HD + 1.59, C.redDk);     // sign trim, above
  for (const cx of [-33.6, -28, -22.4]) {                      // keystone + lintel mark
    P.box(0.7, 0.9, 0.3, cx, 6.45, HD + 1.62, C.trim);
    P.box(5.0, 0.4, 0.26, cx, 6.9, HD + 1.6, C.redDk);
  }
  // GC04: honeycomb (tổ ong) lattice screen in the portal band (tu_lieu 1890,
  // photo 2 perforated arch screens) — 7 x 3 squares below the sign band
  for (let lx = 0; lx < 7; lx++) for (let ly = 0; ly < 3; ly++)
    P.box(0.62, 0.62, 0.14, -34.3 + lx * 2.1, 7.3 + ly * 0.85, HD + 1.62, C.lattice);
  // GC04: French curved pediment + finial over the portal bay (photos 1 and 2)
  triPrism(P, -28, 13.45, 16.5, 2.5, 1.6, C.trim, HD + 0.75);
  P.box(1.0, 1.1, 1.0, -28, 15.9, HD + 1.5, C.trim);
  P.box(20, Y0, 1.8, -28, 0, HD + 2.35, C.stone);              // entrance step

  // ---- roof (GC04): shallow tôn hip + red-tile west wing; NO dark slate ----
  P.box(2 * HW + 0.6, 0.5, 2 * HD + 0.6, 0, WTOP, 0, C.trim);  // cornice y 11.2..11.7
  P.hip(-14, HW + 0.9, -HD - 0.9, HD + 0.9, 11.7, 14.4, 24, C.roof);      // tôn hip
  P.hip(-HW - 0.9, -14, -HD - 0.9, HD + 0.9, 11.7, 13.9, 18, C.tileRed);  // tile wing W
  P.box(18, 0.28, 0.9, 12, 14.32, 0, C.roofDk);                 // tôn ridge cap
  // five white gable parapets on the front roofline = the 1890 five-arch bays
  for (const cx of [-34, -17, 0, 17, 34]) {
    triPrism(P, cx, 11.7, 10, 2.9, 0.9, C.trim, HD - 0.7);
    P.box(5.6, 1.5, 0.12, cx, 12.15, HD + 0.24, C.wallDk);      // recessed panel
    P.box(0.9, 1.2, 0.16, cx, 12.5, HD + 0.3, C.glass);         // gable window
  }
  // row of small red flags along the facade above the ground floor (photo 1)
  for (let fx = -40; fx <= 40; fx += 3.2) {
    P.box(0.06, 0.9, 0.06, fx, 11.9, HD + 0.5, C.iron);         // pole
    P.box(0.62, 0.4, 0.05, fx + 0.34, 12.35, HD + 0.5, C.flagRed);
  }

  // ---- corner pilasters + string course ----
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.box(1.4, WH, 1.4, sx * (HW - 0.5), Y0, sz * (HD - 0.5), C.wallDk);
  P.box(2 * HW + 0.3, 0.4, 2 * HD + 0.3, 0, 4.6, 0, C.trim);

  // ---- front facade decor: shopfronts (ground) + window row (upper) ----
  const shopXs = [-17.2, -11.5, -5.8, -0.1, 5.6, 11.3, 17.0, 22.7, 28.4, 34.1, 39.8];
  for (const x of shopXs) {
    P.box(2.6, 3.4, 0.25, x, 0.7, HD + 0.1, C.door);           // shopfront
    P.box(1.7, 2.7, 0.22, x, 6.4, HD + 0.08, C.glass);         // upper window
    P.box(1.7, 2.2, 0.22, x, 8.6, HD + 0.08, C.glass);         // GC04: 3rd-storey row
  }
  P.box(2.6, 3.4, 0.25, -39.2, 0.7, HD + 0.1, C.door);         // left segment pair
  P.box(1.7, 2.7, 0.22, -39.2, 6.4, HD + 0.08, C.glass);
  P.box(1.7, 2.2, 0.22, -39.2, 8.6, HD + 0.08, C.glass);

  // ---- west face (-X): secondary recessed entrance + canopy + window row ----
  P.box(0.25, 5.2, 4.0, -(HW + 0.1), 0.7, 24, C.door);
  P.box(1.3, 0.3, 5.2, -(HW + 0.55), 6.0, 24, C.roofDk);
  for (const z of [-30, -22, -14, -6, 2, 10, 31])
    P.box(0.22, 2.7, 1.7, -(HW + 0.08), 6.4, z, C.glass);

  // ---- east face (+X): window row + service door ----
  for (const z of [-30, -22, -14, -6, 2, 10, 18, 26, 34])
    P.box(0.22, 2.7, 1.7, HW + 0.08, 6.4, z, C.glass);
  P.box(0.25, 3.2, 2.2, HW + 0.1, 0.7, -10, C.door);

  // ---- back face (-Z): small windows + service door ----
  for (const x of [-30, -15, 0, 15, 30])
    P.box(1.5, 2.0, 0.22, x, 6.6, -(HD + 0.08), C.glass);
  P.box(3.2, 3.6, 0.25, 10, 0.7, -(HD + 0.1), C.door);

  // ---- interior (visible through the three portals): floor, ceiling, columns, stalls ----
  P.box(2 * HW - 1.2, 0.14, 2 * HD - 1.2, 0, Y0, 0, C.floor);
  P.box(2 * HW - 1.2, 0.3, 2 * HD - 1.2, 0, 10.9, 0, C.ceil);
  for (const x of [-34, -17, 0, 17, 34]) for (const z of [-26, -9, 8, 25])
    P.box(0.8, 10.3, 0.8, x, 0.64, z, C.iron);                 // column grid
  let si = 0;                                                  // stalls; main aisle kept
  for (const x of [-8.5, 8.5, 25.5, 38.5]) {                   // clear at x -33.6..-17.4
    for (const z of [-31, -20, -2.5, 16.5, 30]) {
      if (x === 38.5 && (z === -31 || z === 30)) continue;     // keep corners clear
      P.box(3.0, 1.25, 1.6, x, 0.64, z, C.tarp[si++ % 4]);
    }
  }
}

// GC04: red 3D-letter rooftop sign "CHỢ ĐỒNG XUÂN" (photo 1) — canvas mesh, +1 draw
function signFace() {
  if (typeof document === 'undefined' || !T.CanvasTexture) return null;
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#c0392b'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 88px Georgia, serif';
  g.fillText('CHỢ ĐỒNG XUÂN', 512, 68);
  const tex = new T.CanvasTexture(cv);
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(30, 3.75),
    new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.DoubleSide }));
  m.position.set(-4, 15.1, 39.3);
  return m;
}

export function build(THREE, o) {
  T = THREE;
  if (!T || !T.BufferGeometry || !T.BoxGeometry || !T.Group) return null;
  try {
    const P = new Parts();
    drawMarket(P);
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02, side: T.DoubleSide });
    const mesh = bkt.mesh(mat);
    if (!mesh) return null;
    const group = new T.Group();
    group.add(mesh);
    const sm = signFace();
    if (sm) group.add(sm);
    return { group, tris: Math.round(mesh.geometry.index.count / 3) };
  } catch (e) {
    return null; // contract: a throwing build is skipped, never an exception
  }
}