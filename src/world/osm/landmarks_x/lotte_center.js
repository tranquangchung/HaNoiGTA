// landmarks_x/lotte_center.js — S01 Lotte Center Hanoi (BACKLOG STRONG).
//
// 263 m, 65 floors, 54 Lieu Giai, Cong Vi, Ba Dinh — completed 2015, the
// tallest building in Hanoi: one blue-green glass slab tower (offices +
// Lotte Mart + serviced apartments) rising from a 3-storey retail podium
// that fills the whole city block.
//
// Contract: landmarks_x/index.js registry loader (S00, landmarks30c) —
// META { id, name, x, z, ry?, width, depth, height, colH? }; the loader
// places the group at x/z/ry and emits colliders, so build() leaves the
// group at the origin. LOCAL coords: origin = footprint centre, ground
// y=0, FRONT faces +z, width along x, depth along z (metres, real OSM
// ring). opts {W, D} optional — override and the model scales in x/z
// (height stays true). No imports; vertex colours only.
//
// OSM ring "Lotte Center Hanoi" (assets/osm/landmarks.json, kind=market,
// area 7227 m2). fitRect over that ring -> centre (-4145.2, -373.9),
// long side 120.3 m along (0.966, 0.260), short side 80.3 m.
// => lat 21.0322, lon 105.8123 (Lieu Giai, Ba Dinh) — matches reality.

const C = {
  glass:   0x2e4f63,  // blue-green curtain wall
  glassDk: 0x22394a,
  glassLt: 0x48718b,
  retail:  0x35505e,  // podium shopfront glass
  fin:     0xbcc6cb,  // light steel mullion fins
  steel:   0x8a959b,
  steelDk: 0x5f6a70,
  stone:   0x9a948a,  // podium plinth / pilasters
  stoneDk: 0x6f6a62,
  conc:    0x8d8a84,  // podium roof deck
  white:   0xe3e6e4,  // crown band, parapets, canopy
  dark:    0x1a1e22,  // entrance portal, shadow gaps
  green:   0x46603f,  // podium planters
  silver:   0xc9ced2,  // GH75: light silver/metal-grey core band (GD/045, MM/008)
  silverDk: 0x9fa8ad,  // GH75: thin secondary seam stripe
};

export const META = {
  id: 'lotte_center',          // file-name slug (loader requirement)
  name: 'Lotte Center Hanoi',
  x: -4145.2, z: -373.9,       // fitRect centre of the OSM ring (lat 21.0322, lon 105.8123)
  ry: 2.8783,                  // front faces NNE: the ring's entrance notch is on that side
  width: 120.3, depth: 87,   // fitRect long / short sides (m)
  height: 263,                 // m, to the roof plant (real figure)
};

// nominal design footprint (== META W/D)
const NW = 120.3, ND = 80.3;

export function build(THREE, opts = {}) {
  const W = opts.W || opts.width || NW;
  const D = opts.D || opts.depth || ND;
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.8, metalness: 0.06,
  });
  const col = new THREE.Color();
  let tris = 0;

  function put(geom, hex, x, y, z) {
    col.set(hex);
    const n = geom.attributes.position.count;
    const ca = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      ca[i * 3] = col.r; ca[i * 3 + 1] = col.g; ca[i * 3 + 2] = col.b;
    }
    geom.setAttribute('color', new THREE.BufferAttribute(ca, 3));
    const m = new THREE.Mesh(geom, mat);
    m.position.set(x, y, z);
    group.add(m);
    tris += (geom.index ? geom.index.count : n) / 3;
    return m;
  }
  // y semantics = BASE of the piece (like landmarks2 Parts.box)
  const box = (w, h, d, x, y, z, hex) =>
    put(new THREE.BoxGeometry(w, h, d), hex, x, y + h / 2, z);
  const cyl = (r, h, x, y, z, hex, seg) =>
    put(new THREE.CylinderGeometry(r, r, h, seg || 8), hex, x, y + h / 2, z);

  // ---------------- podium: 3-storey retail block on the ring ----------
  const PW = NW - 2, PD = ND - 2;                 // 1 m inset from the ring
  box(PW, 1.2, PD, 0, 0, 0, C.stoneDk);           // plinth
  box(PW - 1.5, 9.8, PD - 1.5, 0, 1.2, 0, C.retail); // shopfront glass
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) // corner piers
    box(3, 9.8, 3, sx * (PW / 2 - 1.5), 1.2, sz * (PD / 2 - 1.5), C.stone);
  for (let i = -3; i <= 3; i++) {                 // pilasters, long faces
    box(1.6, 9.8, 1.2, i * (PW / 7.6), 1.2, PD / 2 - 0.6, C.stone);
    box(1.6, 9.8, 1.2, i * (PW / 7.6), 1.2, -(PD / 2 - 0.6), C.stone);
  }
  box(PW, 1.6, PD, 0, 11.0, 0, C.conc);           // deck slab (top y=12.6)
  box(PW, 1.2, 0.6, 0, 12.6, PD / 2 - 0.3, C.white);   // parapets
  box(PW, 1.2, 0.6, 0, 12.6, -(PD / 2 - 0.3), C.white);
  box(0.6, 1.2, PD - 1.2, PW / 2 - 0.3, 12.6, 0, C.white);
  box(0.6, 1.2, PD - 1.2, -(PW / 2 - 0.3), 12.6, 0, C.white);
  for (const px of [-40, -14, 14, 40])            // roof-garden planters
    box(9, 1.0, 2.4, px, 12.6, PD / 2 - 4.5, C.green);
  box(10, 2.6, 6, -42, 12.6, -PD / 2 + 8, C.conc); // deck plant rooms
  box(7, 2.2, 5, 46, 12.6, -PD / 2 + 7, C.conc);

  // entrance portal + canopy on the front (+z) face
  box(26, 7.5, 1.2, 0, 1.2, PD / 2 - 0.9, C.dark);
  box(32, 0.8, 9, 0, 8.8, PD / 2 + 3.6, C.white);
  cyl(0.5, 8.8, -13, 0, PD / 2 + 7.2, C.steel);
  cyl(0.5, 8.8, 13, 0, PD / 2 + 7.2, C.steel);

  // ---------------- tower: 88 x 34 slab, back-left of the deck ---------
  const TW = 88, TD = 34, TX = -6, TZ = -16;
  const TB = 12.6;                                // tower base y
  const TH = 232.4;                               // shaft top at y=245
  box(TW + 1.2, 1.8, TD + 1.2, TX, TB, TZ, C.steel); // base band
  box(TW, 77.6, TD, TX, TB + 1.8, TZ, C.glass);   // shaft, low section
  box(TW + 1.0, 2.2, TD + 1.0, TX, TB + 79.4, TZ, C.steelDk); // mech band 1
  box(TW, 74.0, TD, TX, TB + 81.6, TZ, C.glassDk); // shaft, mid section
  box(TW + 1.0, 2.2, TD + 1.0, TX, TB + 155.6, TZ, C.steelDk); // mech band 2
  box(TW, 76.8, TD, TX, TB + 157.8, TZ, C.glass); // shaft, high section
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) // corner piers
    box(2.2, TH, 2.2, TX + sx * (TW / 2 - 0.4), TB, TZ + sz * (TD / 2 - 0.4), C.fin);
  for (let i = 0; i < 8; i++) {                   // mullion fins, long faces
    const fx = TX - 38.5 + i * 11;
    box(1.1, TH, 1.7, fx, TB, TZ + TD / 2 + 0.5, C.fin);
    box(1.1, TH, 1.7, fx, TB, TZ - TD / 2 - 0.5, C.fin);
  }
  for (let j = 0; j < 3; j++) {                   // mullion fins, short faces
    const fz = TZ - 11 + j * 11;
    box(1.7, TH, 1.1, TX + TW / 2 + 0.5, TB, fz, C.fin);
    box(1.7, TH, 1.1, TX - TW / 2 - 0.5, TB, fz, C.fin);
  }
  // GH75 (photos GD/045 + MM/008): the real tower reads as blue-green glass
  // with light silver/metal-grey vertical core band mid-facade on the LONG
  // faces plus a thin secondary seam stripe; mullions stay light steel. Bands protrude 0.4 m
  // from the glass, stay inside the META footprint (colliders untouched) and
  // merge into the same single-material bucket (+0 draw calls after the
  // landmarks_x mergeByMaterial collapse). Logo at top NOT added: brand mark.
  for (const sz of [-1, 1]) {
    box(9, TH, 0.6, TX + 6, TB, TZ + sz * (TD / 2 + 0.1), C.silver);
    box(2.2, TH, 0.5, TX - 26, TB, TZ + sz * (TD / 2 + 0.05), C.silverDk);
  }

  // serviced-apartment wing, low block on the deck's right side
  box(20, 16, 44, 47, TB, -6, C.glassLt);
  box(21, 1.0, 45, 47, TB + 16, -6, C.white);

  // ---------------- crown: white louver band + plant (top y=263) -------
  box(TW + 1.2, 5.5, TD + 1.2, TX, 245, TZ, C.white);   // 245..250.5
  box(TW - 12, 8, TD - 10, TX, 250.5, TZ, C.steelDk);   // plant enclosure
  box(TW + 0.4, 1.5, TD + 0.4, TX, 258.5, TZ, C.white); // parapet rim
  box(8, 3.0, 6, TX - 24, 260, TZ, C.conc);             // roof plant A
  box(6, 2.6, 5, TX + 22, 260, TZ + 4, C.conc);         // roof plant B

  if (W !== NW || D !== ND) group.scale.set(W / NW, 1, D / ND);
  return { group, tris, width: W, depth: D, height: 263 };
}