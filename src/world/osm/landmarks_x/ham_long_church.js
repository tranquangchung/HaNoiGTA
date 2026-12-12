// landmarks_x/ham_long_church.js — BACKLOG STRONG S20 (landmarks30c).
// Hand-built Nhà thờ Hàm Long (Ham Long church), Hai Ba Trung district, Hanoi:
// a French-colonial parish church — plastered nave under a gabled tile roof,
// full-height gabled front facade with round clock + lancet belfry pair +
// statue niche, stone-framed Gothic portal, side buttresses and arched
// windows, projecting rear apse; black wrought-iron gate + stone pillars and
// large flanking trees (WAVE 13 WL22, ref stock/thamkhao/nha-tho-ham-long/2.jpg).
//
// Local coords (S00 contract): origin = footprint centre, +Z = front (façade),
// Y up, ground y=0. One vertex-coloured BufferGeometry / one Mesh, same class
// as the landmarks2.js models. Footprint from assets/osm/landmarks.json places
// "Nhà thờ Hàm Long" (ring n21, bbox 34.4 x 45.7 m); tile t_0_2 building
// h12.8/L4. Map data (c) OpenStreetMap contributors, ODbL.
//
// No addon imports (dynamic-import must never fail to resolve): the geometry
// accumulator below is a minimal port of landmarks.js Builder.add — sRGB hex is
// converted to linear vertex colour (pow 2.2) exactly as there.

const META = {
  id: 'ham_long_church', name: 'Nhà thờ Hàm Long',
  x: 103.40, z: 1119.15, ry: 0,           // façade faces +Z (south); see done.txt
  width: 34.4, depth: 45.7,                // OSM footprint bbox (X / Z), metres
  height: 22, colH: 13,                    // height bounds full top (facade gable+cross ~19.1); collider to main mass
};

// palette — same sRGB hex as landmarks2.js C
const C = {
  plaster: 0xc9bd98, cream: 0xe2d3a3, white: 0xe9e4d6, yellow: 0xe8c24a,
  tile: 0x5b4e44, tileDk: 0x463c35, stone: 0xa59f90, stoneDk: 0x77726a,
  wood: 0x8a4a32, woodDk: 0x6b3826, dark: 0x1d1a17, glass: 0x2c3a44,
  gold: 0xd9a441, red: 0xb02a1e, iron: 0x1a1c1e, glassRed: 0x71282e,
  pave: 0xb6b0a2, paveDk: 0x8f8a7e, leaf: 0x4a6b3a, leafDk: 0x3c5a2e,
};

export { META };

export function build(THREE, o) {
  const T = THREE;
  if (!T || !T.BufferGeometry || !T.BoxGeometry) return null;

  // ---- minimal geometry accumulator (port of landmarks.js Builder.add) ----
  const pos = [], nrm = [], col = [], uv = [], idx = [];
  let v = 0;
  function add(geo, hex) {
    const p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv, ix = geo.index;
    const lr = Math.pow(((hex >> 16) & 255) / 255, 2.2);
    const lg = Math.pow(((hex >> 8) & 255) / 255, 2.2);
    const lb = Math.pow((hex & 255) / 255, 2.2);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push(lr, lg, lb);
      uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
    }
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + v);
    else for (let i = 0; i < p.count; i++) idx.push(i + v);
    v += p.count;
    geo.dispose();
  }

  // ---- part helpers (y = base; +Z front) ----
  const box = (w, h, d, x, y, z, hex, ry = 0) => {
    const g = new T.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z); add(g, hex);
  };
  const cone = (r, h, seg, x, y, z, hex) => {
    const g = new T.ConeGeometry(r, h, seg); g.translate(x, y + h / 2, z); add(g, hex);
  };
  // gable roof prism: ridge along local Z, span w (X), rise h (Y), length d (Z)
  const gableZ = (w, d, h, x, y, z, hex) => {
    const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
    const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2); g.translate(x, y, z); add(g, hex);
  };
  // thin triangular gable-end wall (caps the roof prism ends in plaster)
  const gableEnd = (w, h, th, x, y, z, hex) => {
    const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
    const g = new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false });
    g.translate(0, 0, -th / 2); g.translate(x, y, z); add(g, hex);
  };
  // arch opening on a face (zf>0 -> +Z, zf<0 -> -Z; sx!=0 -> side face ±X), dark
  const arch = (w, h, x, y, zf, hex, sx = 0) => {
    const s = new T.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2);
    s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0);
    const g = new T.ShapeGeometry(s, 4);
    if (zf < 0) g.rotateY(Math.PI);
    if (sx) g.rotateY(sx > 0 ? Math.PI / 2 : -Math.PI / 2);
    g.translate(x, y, zf); add(g, hex);
  };
  // flat disc facing ±Z (rose window)
  const disc = (r, x, y, z, hex) => {
    const g = new T.CylinderGeometry(r, r, 0.12, 14); g.rotateX(Math.PI / 2); g.translate(x, y, z); add(g, hex);
  };

  // ---- dimensions (fit inside the 34.4 x 45.7 footprint) ----
  const Wn = 17, Ln = 38, zc = -1;         // nave width(X), length(Z), centre z
  const zf = zc + Ln / 2;                  // front (façade) plane  = +18
  const zb = zc - Ln / 2;                  // back plane            = -20
  const hx = Wn / 2;                       // side wall x = ±8.5
  const wallTop = 8.8, eave = 9.2, ridge = 13.0;
  const tz = zf - 0.5;                                     // facade straddles nave front
  const zff = tz + 2.8;                                   // facade front face plane (= zf + 2.3)

  // plinth + walls + cornice + string course
  box(Wn + 1.4, 0.8, Ln + 1.4, 0, 0, zc, C.stone);
  box(Wn, wallTop - 0.8, Ln, 0, 0.8, zc, C.plaster);
  box(Wn + 0.3, 0.25, Ln + 0.3, 0, 8.35, zc, C.white);
  box(Wn + 0.6, 0.4, Ln + 0.6, 0, wallTop, zc, C.white);

  // gabled tile roof + ridge + plaster gable-end caps
  gableZ(Wn + 1.2, Ln, ridge - eave, 0, eave, zc, C.tileDk);
  box(0.55, 0.3, Ln, 0, ridge - 0.05, zc, C.tile);
  gableEnd(Wn, ridge - eave, 0.3, 0, eave, zf + 0.06, C.plaster);
  gableEnd(Wn, ridge - eave, 0.3, 0, eave, zb - 0.06, C.plaster);

  // front portal: stone-framed doorway + jambs + keystone (WL22 remark #5;
  // forecourt steps stay in the grounds section below)
  arch(3.5, 5.3, 0, 0.8, zff + 0.03, C.stone);             // stone surround
  arch(2.7, 4.6, 0, 0.8, zff + 0.09, C.dark);              // doorway
  for (const s of [-1, 1]) box(0.42, 3.4, 0.4, s * 1.6, 0.8, zff + 0.12, C.stone); // jambs
  box(0.5, 0.62, 0.3, 0, 4.55, zff + 0.14, C.white);       // keystone

  // rear apse (projecting chancel) + its roof, cornice and window
  box(9.5, 7.2, 4.6, 0, 0.8, zb - 0.4, C.plaster);
  box(10.0, 0.35, 5.1, 0, 8.0, zb - 0.4, C.white);
  gableZ(10.0, 4.9, 2.4, 0, 8.35, zb - 0.4, C.tileDk);
  arch(1.5, 3.2, 0, 3.0, zb - 2.66, C.dark);

  // side buttresses (pilasters) + arched windows, both flanks
  const bz = [-17, -11.4, -5.8, -0.2, 5.4, 11, 16];
  for (const z of bz) for (const s of [-1, 1])
    box(0.7, 7.6, 0.9, s * (hx + 0.1), 0.8, z, C.plaster);
  const wz = [-14.2, -8.6, -3.0, 2.6, 8.2, 13.8];
  for (const z of wz) for (const s of [-1, 1])
    arch(1.3, 2.8, s * (hx + 0.04), 4.4, z, C.dark, s);

  // ---- full-height gabled front facade (WL22, 2.jpg: flat gable wall with
  // clock + lancet belfry pair + statue niche; the old octagonal spire tower
  // is replaced by the reference's flat gable facade) ----
  const fw = 7.6;                                          // facade width
  box(fw, 14.6, 5.6, 0, 0, tz, C.plaster);                 // facade wall y0..14.6
  for (const s of [-1, 1])                                 // corner quoin strips
    box(0.45, 14.6, 0.3, s * (fw / 2 - 0.12), 0, zff - 0.1, C.white);
  box(fw + 0.4, 0.22, 5.9, 0, 6.0, tz, C.white);           // string course, niche level
  box(fw + 0.4, 0.22, 5.9, 0, 9.2, tz, C.white);           // string course, belfry level
  box(fw + 0.6, 0.3, 0.6, 0, 14.5, tz + 2.6, C.white);     // gable-base cornice
  gableEnd(fw, 2.6, 0.5, 0, 14.6, tz + 2.55, C.plaster);   // pointed gable y14.6..17.2
  box(0.16, 1.9, 0.16, 0, 17.15, tz + 2.55, C.gold);       // cross upright
  box(0.9, 0.16, 0.16, 0, 18.25, tz + 2.55, C.gold);       // cross arms
  // blind arcade frieze under the gable slopes
  for (let k = -2; k <= 2; k++) arch(0.55, 0.85, k * 1.35, 13.35, zff + 0.04, C.stoneDk);
  // large round clock high on the facade (WL22 remark #1)
  disc(0.9, 0, 12.3, zff + 0.06, C.stoneDk);               // rim
  disc(0.76, 0, 12.3, zff + 0.12, C.white);                // face
  box(0.07, 0.58, 0.05, 0, 12.3, zff + 0.17, C.dark);      // minute hand
  box(0.36, 0.07, 0.05, 0.14, 12.26, zff + 0.17, C.dark);  // hour hand
  disc(0.08, 0, 12.3, zff + 0.18, C.dark);                 // centre
  // lancet belfry pair with white surrounds (WL22 SỬA: smaller facade windows)
  for (const s of [-1, 1]) {
    arch(1.3, 2.15, s * 1.5, 9.4, zff + 0.03, C.white);
    arch(1.0, 1.9, s * 1.5, 9.4, zff + 0.08, C.dark);
  }
  // statue niche + flanking lancets (WL22 remark #3)
  arch(1.5, 2.6, 0, 6.3, zff + 0.03, C.glassRed);
  box(0.5, 1.5, 0.28, 0, 6.35, zff + 0.12, C.white);       // statue body
  cone(0.32, 0.5, 6, 0, 7.85, zff + 0.12, C.white);        // hood
  for (const s of [-1, 1]) {
    arch(0.85, 2.0, s * 2.1, 6.3, zff + 0.03, C.white);
    arch(0.6, 1.75, s * 2.1, 6.3, zff + 0.08, C.glassRed);
  }

  // ---- Y09 grounds: paved apron on a border band, forecourt steps, black
  // wrought-iron boundary with ornamental gate + stone pillars (WL22 remark
  // #2), large trees flanking the nave (remark #4). Same accumulator = +0 calls.
  const gw = META.width + 10, gd = META.depth + 8;
  box(gw + 2, 0.1, gd + 2, 0, -0.08, 0, C.paveDk);
  box(gw, 0.12, gd, 0, -0.06, 0, C.pave);
  box(6.4, 0.3, 1.1, 0, 0, zf + 2.6, C.stone);
  box(5.4, 0.3, 0.8, 0, 0.3, zf + 2.0, C.stone);
  const fz = zf + 4.4;                                      // boundary line (unchanged)
  const pillar = (x, tall) => {                             // stone pillar + cap + ball
    box(tall ? 0.85 : 0.6, tall ? 2.6 : 2.1, tall ? 0.85 : 0.6, x, 0, fz, C.stone);
    box(tall ? 1.1 : 0.85, 0.22, tall ? 1.1 : 0.85, x, tall ? 2.6 : 2.1, fz, C.stoneDk);
    box(tall ? 0.62 : 0.45, 0.4, tall ? 0.62 : 0.45, x, tall ? 2.82 : 2.32, fz, C.tileDk);
    const s = new T.SphereGeometry(tall ? 0.24 : 0.18, 6, 4);
    s.translate(x, tall ? 3.46 : 2.94, fz); add(s, C.white);
  };
  const rail = (x0, x1) => {                                // iron railing bay
    const w = x1 - x0, xc = (x0 + x1) / 2;
    box(w, 0.1, 0.09, xc, 1.85, fz, C.iron);
    box(w, 0.08, 0.08, xc, 0.3, fz, C.iron);
    const nb = Math.max(2, Math.round(w / 0.75));
    for (let k = 0; k <= nb; k++) box(0.06, 1.7, 0.06, x0 + (k * w) / nb, 0.25, fz, C.iron);
  };
  for (const x of [-gw / 2, -gw / 4, gw / 4, gw / 2]) pillar(x, false);
  pillar(-3.1, true); pillar(3.1, true);                    // ornate gate pillars
  rail(-gw / 2, -gw / 4); rail(-gw / 4, -3.1); rail(3.1, gw / 4); rail(gw / 4, gw / 2);
  for (const s of [-1, 1]) {                                // gate leaves (closed)
    box(3.0, 0.12, 0.09, s * 1.5, 2.45, fz, C.iron);
    box(3.0, 0.1, 0.09, s * 1.5, 0.3, fz, C.iron);
    for (let k = 1; k <= 5; k++) box(0.07, 2.15, 0.07, s * k * 0.56, 0.3, fz, C.iron);
    const c = new T.SphereGeometry(0.15, 6, 4); c.translate(s * 1.5, 2.72, fz); add(c, C.gold);
  }
  box(6.2, 0.1, 0.09, 0, 3.05, fz, C.iron);                 // ornamental crest
  for (let k = -3; k <= 3; k++) box(0.06, 0.45, 0.06, k * 0.9, 3.05, fz, C.iron);
  disc(0.28, 0, 3.1, fz + 0.05, C.gold);                    // crest emblem
  // large leafy trees: 8 flanking the nave, 2 front corners, 2 behind the apse
  const tree = (x, z, s = 1) => {
    const t = new T.CylinderGeometry(0.3 * s, 0.42 * s, 3.4 * s, 6); t.translate(x, 1.7 * s, z); add(t, C.wood);
    const c1 = new T.SphereGeometry(2.6 * s, 8, 6); c1.translate(x, 5.2 * s, z); add(c1, C.leaf);
    const c2 = new T.SphereGeometry(1.8 * s, 7, 5); c2.translate(x + 1.3 * s, 4.1 * s, z + 0.7 * s); add(c2, C.leafDk);
    const c3 = new T.SphereGeometry(1.5 * s, 7, 5); c3.translate(x - 1.1 * s, 4.3 * s, z - 0.6 * s); add(c3, C.leaf);
  };
  for (const s of [-1, 1]) for (const dz of [6, 16, 26, 36]) tree(s * (gw / 2 - 2.4), zf - dz, 1.25);
  for (const s of [-1, 1]) tree(s * (gw / 2 - 2.4), zf + 1.6, 1.0);
  for (const s of [-1, 1]) tree(s * 12, zb - 4.5, 0.95);

  // ---- assemble one vertex-coloured mesh ----
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const mat = new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.86, metalness:0.02, side: T.DoubleSide,
  });
  const mesh = new T.Mesh(g, mat);
  mesh.name = 'ham_long_church';
  const group = new T.Group();
  group.add(mesh);
  return { group, tris: Math.round(idx.length / 3) };
}