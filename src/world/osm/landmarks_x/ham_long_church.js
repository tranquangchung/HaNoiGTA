// landmarks_x/ham_long_church.js — BACKLOG STRONG S20 (landmarks30c).
// Hand-built Nhà thờ Hàm Long (Ham Long church), Hai Ba Trung district, Hanoi:
// a French-colonial parish church — plastered nave under a gabled tile roof,
// centred front bell-tower with octagonal spire + cross, arched portal, rose
// window, side buttresses and arched windows, projecting rear apse.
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
  height: 22, colH: 13,                    // height bounds full top (spire+cross ~21.8); collider to main mass
};

// palette — same sRGB hex as landmarks2.js C
const C = {
  plaster: 0xc9bd98, cream: 0xe2d3a3, white: 0xe9e4d6, yellow: 0xe8c24a,
  tile: 0x5b4e44, tileDk: 0x463c35, stone: 0xa59f90, stoneDk: 0x77726a,
  wood: 0x8a4a32, woodDk: 0x6b3826, dark: 0x1d1a17, glass: 0x2c3a44,
  gold: 0xd9a441, red: 0xb02a1e,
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

  // front portal: arched doorway + steps + rose window
  arch(2.8, 4.6, 0, 0.8, zf + 0.05, C.dark);
  box(3.4, 0.35, 0.5, 0, 5.4, zf + 0.1, C.white);          // lintel
  box(5.6, 0.5, 2.2, 0, 0, zf + 1.1, C.stone);             // steps
  disc(1.5, 0, 7.3, zf + 0.05, C.white);                   // rose surround
  disc(1.05, 0, 7.3, zf + 0.11, C.glass);                  // rose glass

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

  // centred front bell-tower: shaft, cornices, belfry, spire, cross
  const tz = zf - 0.5;                                     // tower straddles façade
  box(6.2, 6.4, 6.2, 0, eave, tz, C.plaster);              // shaft y9.2..15.6
  box(6.9, 0.45, 6.9, 0, 15.6, tz, C.white);               // belfry cornice
  for (const s of [-1, 1]) {
    box(0.14, 2.4, 1.7, s * 3.13, 12.2, tz, C.dark);       // ±X belfry openings
    box(1.7, 2.4, 0.14, 0, 12.2, tz + s * 3.13, C.dark);   // ±Z belfry openings
  }
  box(6.5, 0.3, 6.5, 0, 16.05, tz, C.white);               // tower band
  cone(2.9, 3.6, 8, 0, 16.2, tz, C.tileDk);                // octagonal spire
  box(0.18, 2.0, 0.18, 0, 19.8, tz, C.gold);               // cross upright
  box(1.0, 0.18, 0.18, 0, 20.9, tz, C.gold);               // cross arms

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