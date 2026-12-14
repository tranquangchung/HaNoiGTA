// landmarks2.js — tier-1 hand-modelled Hanoi landmarks for ?map=osm.
// Each export draws ONE landmark in LOCAL coords through the Parts API
// (same class as landmarks.js): origin = footprint centre at ground y=0,
// FRONT faces +z, W = width along x, D = depth along z, all metres from
// the real OSM footprint. Vertex colours only (hex), no imports, each
// model stays under ~250 primitives.
//
// Parts recap: box(w,h,d,x,y,z,hex,ry)   y = BASE
//              cyl(rt,rb,h,seg,x,y,z,hex,ry)  y = BASE
//              hip(w,d,h,x,y,z,hex)      pyramid roof, y = eave base
//              gable(w,d,h,x,y,z,hex,ry) ridge along x, y = eave base
//              arch(w,h,x,y,zf,hex)      dark opening on face z=zf, y = base
//              ico(r,x,y,z,hex,sx,sy,sz) centre-based
//              horn(x,y,z,hex)           upturned roof corner

const C = {
  stone: 0xa59f90, stoneDk: 0x77726a, granite: 0xaaa69c, graniteA: 0x9a9488, plaster: 0xc9bd98,
  tile: 0x5b4e44, tileDk: 0x463c35, slate: 0x4c5056,
  red: 0xb02a1e, redDk: 0x7a1c14, gold: 0xd9a441,
  wood: 0x8a4a32, woodDk: 0x6b3826, lacquer: 0xb02a1e,
  white: 0xe9e4d6, cream: 0xe2d3a3, yellow: 0xe8c24a, ochre: 0xc9a65a,
  dark: 0x1d1a17, glass: 0x2c3a44, green: 0x2e4a3a, water: 0x3f7d6e,
  brick: 0x9c5038, grey: 0x8f8b82, leaf: 0x4f8a3c,
  // PW05 (Khuê Văn Các repair): moss-green stone, deep red lacquer,
  // warm charcoal-brown ngói tile (THAM_VAN: đá xanh rêu + sơn đỏ thẫm)
  stoneMoss: 0x8d948a, stoneMossDk: 0x6e766d, redDeep: 0xa8321c, // KR48 v2: gỗ son đỏ
  // GG05 (WAVE 66, ảnh thật khue-van-cac/2 + GG/05 + GG/08): terracotta ngói,
  // pale weathered pier stone with carved panels, grey-white ridge ornaments
  tileWarm: 0x9a6544, tileWarmDk: 0x7d4f33,
  // KR48 v2 (grader SỬA #3): cột đá trắng ngà (ivory), không xám xi măng
  pierStone: 0xd8d3c6, pierPanel: 0xcfc9bb, pierCarve: 0xbdb6a6, ridgeGray: 0xc9c5bb,
};

// ======================= models (local, front = +z) =======================

// Chùa Một Cột: open square pavilion (red posts + balustrade, no walls,
// photo 1) on one weathered stone pillar with plinth, in a 24x24 m square
// lotus pond; steep front stair over the water with carved teal parapet
// panels; flared two-tier tile roof with white gable ornaments + ridge-end
// curls. WL24: full precinct — landing + square bridge (cầu dẫn) over the
// water to a front walkway, three-bay tile-roofed tam quan gate, square
// open corridor (hành lang) around the pond, low plaster precinct wall,
// garden trees; everything inside the Y01 44x44 m hide zone (local ±21 m).
function motCot(P, W, D) {
  // lotus pond: stone rim, jade water (WL24: 24x24 m, was W x D ~ 7 m)
  P.box(24, 0.45, 0.6, 0, 0, 11.7, C.stone);
  P.box(24, 0.45, 0.6, 0, 0, -11.7, C.stone);
  P.box(0.6, 0.45, 22.8, -11.7, 0, 0, C.stone);
  P.box(0.6, 0.45, 22.8, 11.7, 0, 0, C.stone);
  P.box(22.8, 0.2, 22.8, 0, 0.06, 0, C.water);
  // steep front stair over the water up to the platform (photo 1)
  for (let i = 0; i < 12; i++)
    P.box(1.8, 0.36, 0.44, 0, 0.15 + i * 0.36, D / 2 + 0.9 - i * 0.3, C.stoneDk);
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {                              // stepped parapets
      P.box(0.24, 1.15, 1.0, s * 1.05, 0.3 + i * 1.06, D / 2 + 0.75 - i * 0.95, C.white);
      P.box(0.28, 0.5, 0.6, s * 1.05, 0.55 + i * 1.06, D / 2 + 0.75 - i * 0.95, 0x3f7d6e);
    }
  // the single pillar: plinth in water, tapered shaft, carved neck band
  P.cyl(0.82, 0.95, 0.5, 12, 0, 0.2, 0, C.stoneDk);
  P.cyl(0.55, 0.72, 3.55, 12, 0, 0.7, 0, C.graniteA);            // WL24: weathered stone shaft
  P.cyl(0.76, 0.76, 0.24, 12, 0, 4.25, 0, C.stone);
  P.box(3.6, 0.3, 3.6, 0, 4.49, 0, C.stoneDk);                 // platform slab
  for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) {     // carved panel band
    P.box(0.66, 0.44, 0.07, i * 1.05, 4.02, s * 1.78, 0x3f7d6e);
    P.box(0.07, 0.44, 0.66, s * 1.78, 4.02, i * 1.05, 0x3f7d6e);
  }
  // open pavilion: 8 red posts, low balustrade, dark floor + gold statue
  const y0 = 4.79;
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.box(0.24, 2.15, 0.24, sx * 1.42, y0, sz * 1.42, C.red);
  for (const s of [-1, 1]) {
    P.box(0.22, 2.15, 0.22, s * 1.42, y0, 0, C.red);
    P.box(0.22, 2.15, 0.22, 0, y0, s * 1.42, C.red);
  }
  for (const s of [-1, 1]) P.box(0.1, 0.5, 3.0, s * 1.5, y0, 0, C.redDk);
  P.box(3.0, 0.5, 0.1, 0, y0, -1.5, C.redDk);                  // back rail
  for (const s of [-1, 1]) P.box(1.0, 0.5, 0.1, s * 1.0, y0, 1.5, C.redDk); // front gap
  P.box(2.6, 0.12, 2.6, 0, y0, 0, C.woodDk);                   // floor
  P.ico(0.34, 0, y0 + 0.62, 0, C.gold, 1, 1.5, 1);             // statue
  P.box(3.3, 0.28, 3.3, 0, y0 + 2.15, 0, C.woodDk);            // eave beam ring
  P.box(3.42, 0.1, 3.42, 0, y0 + 2.06, 0, C.gold);              // WL24: gold trim band (son thep)
  for (const sx of [-1, 1]) for (const sz of [-1, 1])          // hanging pots
    P.box(0.16, 0.22, 0.16, sx * 1.62, y0 + 1.75, sz * 1.62, C.redDk);
  // flared two-tier tile roof, white gable swirls, ridge-end curls, horns
  const yr = y0 + 2.43;
  P.hip(5.7, 5.7, 0.8, 0, yr, 0, C.tileDk);
  P.hip(3.1, 3.1, 1.45, 0, yr + 0.62, 0, C.tile);
  P.box(1.5, 0.22, 0.34, 0, yr + 1.95, 0, C.tileDk);           // ridge
  for (const s of [-1, 1]) P.cyl(0.07, 0.12, 0.42, 6, s * 0.8, yr + 2.1, 0, C.tileDk);
  for (const s of [-1, 1]) {
    P.box(0.44, 0.62, 0.12, 0, yr + 0.85, s * 1.42, C.white);  // gable swirls
    P.box(0.26, 0.4, 0.1, 0, yr + 1.45, s * 1.05, C.white);
  }
  P.cyl(0.03, 0.1, 0.55, 6, 0, yr + 2.2, 0, C.gold);           // finial
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * 2.65, yr + 0.32, sz * 2.65, C.tileDk);
  // WL24 roof detail: tile-edge fascia on the lower eaves, rafter-end dots
  // under the upper eaves, đầu dư curls at the main-ridge ends
  for (const s of [-1, 1]) {
    P.box(5.86, 0.16, 0.2, 0, yr + 0.02, s * 2.86, C.tile);
    P.box(0.2, 0.16, 5.86, s * 2.86, yr + 0.02, 0, C.tile);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.box(0.18, 0.14, 0.18, sx * 1.5, yr + 0.6, sz * 1.5, C.woodDk);
  for (const s of [-1, 1]) P.box(0.18, 0.14, 0.18, s * 1.5, yr + 0.6, 0, C.woodDk);
  for (const s of [-1, 1]) {
    P.box(0.18, 0.14, 0.18, 0, yr + 0.6, s * 1.5, C.woodDk);
    P.box(0.2, 0.34, 0.36, s * 0.8, yr + 2.0, 0, C.tileDk);      // đầu dư
  }
  // WL24: topiaries relocated to the enlarged front rim (were mid-pond)
  for (const sx of [-1, 1]) {
    P.cyl(0.08, 0.11, 0.5, 6, sx * 10.8, 0.45, 11.7, C.wood);
    P.ico(0.55, sx * 10.8, 1.15, 11.7, C.leaf, 1, 1.2, 1);
  }
  // WL24 precinct: landing + square bridge over the lotus pond (cau dan)
  P.box(3.2, 0.36, 1.4, 0, 0.15, 5.2, C.stoneDk);                 // landing at stair foot
  P.box(2.6, 0.22, 6.9, 0, 0.29, 9.2, C.stoneDk);                 // deck z 5.75->12.65
  for (const sx of [-1, 1]) {
    P.box(0.18, 0.55, 6.9, sx * 1.25, 0.51, 9.2, C.white);        // parapets
    for (const pz of [7.0, 9.2, 11.4])
      P.box(0.22, 0.3, 1.5, sx * 1.25, 0.62, pz, C.water);        // teal panels
    for (const pz of [6.5, 9.2, 11.9])
      P.box(0.32, 0.6, 0.32, sx * 1.0, -0.31, pz, C.stoneDk);     // piers
  }
  P.box(3.0, 0.16, 6.4, 0, 0.02, 15.6, C.stone);                  // walkway bridge->gate
  // WL24: tam quan (3-bay gate) on the front wall line, centre bay open
  for (const px of [-4.4, -2.6, 2.6, 4.4])
    P.box(0.28, 3.2, 0.28, px, 0, 20.5, C.red);
  P.box(9.4, 0.3, 0.34, 0, 3.0, 20.5, C.redDk);                   // lintel
  for (const sx of [-1, 1]) {
    P.box(1.7, 2.3, 0.16, sx * 3.5, 0, 20.5, C.plaster);          // side screens
    P.arch(0.8, 1.5, sx * 3.5, 0.1, 20.41, C.dark);               // moon-gate inset
  }
  P.box(0.9, 0.5, 0.1, 0, 2.45, 20.32, C.gold);                   // plaque
  P.hip(4.8, 2.2, 1.0, 0, 3.32, 20.5, C.tileDk);                  // centre roof
  for (const sx of [-1, 1]) P.hip(2.4, 2.0, 0.7, sx * 3.9, 3.02, 20.5, C.tileDk);
  P.box(1.6, 0.24, 0.3, 0, 4.32, 20.5, C.tileDk);                 // ridge
  for (const sx of [-1, 1]) P.horn(sx * 0.8, 4.42, 20.5, C.tileDk);
  // WL24: square corridor (hanh lang) at +/-15.5, front opening for the bridge axis
  for (const s of [-1, 1]) {
    for (const cz of [-15.5, -10.33, -5.17, 0, 5.17, 10.33, 15.5])
      P.box(0.22, 2.5, 0.22, s * 15.5, 0, cz, C.red);
    P.box(1.5, 0.18, 31.6, s * 15.5, 2.5, 0, C.tileDk);           // side roofs
    P.box(0.24, 0.14, 31.6, s * 15.5, 2.68, 0, C.tileDk);
  }
  for (const cx of [-10.33, -5.17, 0, 5.17, 10.33])
    P.box(0.22, 2.5, 0.22, cx, 0, -15.5, C.red);
  P.box(31.6, 0.18, 1.5, 0, 2.5, -15.5, C.tileDk);                // back roof
  P.box(31.6, 0.14, 0.24, 0, 2.68, -15.5, C.tileDk);
  for (const s of [-1, 1]) for (const cx of [3.2, 8.4, 13.6])
    P.box(0.22, 2.5, 0.22, s * cx, 0, 15.5, C.red);
  for (const s of [-1, 1]) {
    P.box(13.3, 0.18, 1.5, s * 9.15, 2.5, 15.5, C.tileDk);        // front roofs
    P.box(13.3, 0.14, 0.24, s * 9.15, 2.68, 15.5, C.tileDk);      // open at |x|<2.5
  }
  // WL24: low plaster precinct wall with tile copings
  P.box(41.4, 1.1, 0.35, 0, 0, -20.5, C.plaster);
  P.box(0.35, 1.1, 41.4, -20.5, 0, 0, C.plaster);
  P.box(0.35, 1.1, 41.4, 20.5, 0, 0, C.plaster);
  for (const s of [-1, 1]) P.box(18.2, 1.1, 0.35, s * 11.6, 0, 20.5, C.plaster);
  P.box(41.4, 0.14, 0.55, 0, 1.1, -20.5, C.tileDk);
  P.box(0.55, 0.14, 41.4, -20.5, 1.1, 0, C.tileDk);
  P.box(0.55, 0.14, 41.4, 20.5, 1.1, 0, C.tileDk);
  for (const s of [-1, 1]) P.box(18.2, 0.14, 0.55, s * 11.6, 1.1, 20.5, C.tileDk);
  // WL24: garden trees (6) inside the wall
  const TREES = [[-18, -18, 1.6, C.leaf], [18, -18, 1.5, C.green], [-18, 18, 1.5, C.green],
    [18, 18, 1.6, C.leaf], [-5.5, 17.5, 1.3, C.leaf], [5.5, 17.5, 1.3, C.leaf]];
  for (const [tx, tz, r, col] of TREES) {
    P.cyl(0.18, 0.26, 2.2, 6, tx, 0, tz, C.wood);
    P.ico(r, tx, 2.9, tz, col, 1, 1.15, 1);
  }
}

// Khuê Văn Các: two-storey square pavilion, open stone-pier colonnade below,
// red wood storey with open moon-windows, terracotta double tile roof
function khueVanCac(P, W, D) {
  // PW05 (WAVE 26): low two-storey pavilion, carved piers, red wood storey,
  // balcony rail. GG05 (WAVE 66, THAM_VAN 278-289, photos khue-van-cac/2 +
  // GG/05 + GG/08): open colonnade (no wall mass), pale carved piers, lowered
  // ~0.8 m, terracotta ngói + grey-white ridge ornaments, open dark
  // moon-windows, front stair, carved frieze under the rail.
  // low two-step stone base (đá xanh rêu) + front stair (khue-van-cac/2)
  P.box(W + 1.6, 0.30, D + 1.6, 0, 0, 0, C.stoneMossDk);
  P.box(W + 1.0, 0.30, D + 1.0, 0, 0.30, 0, C.stoneMoss);
  P.box(W + 0.5, 0.16, D + 0.5, 0, 0.60, 0, C.stoneMossDk);
  for (let k = 0; k < 3; k++) // broad 3-step stair on the +z approach
    P.box(4.6, 0.26, 1.5 - k * 0.5, 0, k * 0.25, D / 2 + 1.55 - k * 0.5, C.stoneMoss);
  const y1 = 0.76; // base top
  // GG05 (photo khue-van-cac/2 + GG/05): OPEN colonnade — pale weathered
  // stone piers, no wall mass; see-through passages on all faces (photo:
  // square-head openings under red ring beams, not arched walls)
  const px = W / 2 - 1.05, pz = D / 2 - 0.85;
  const piers = [[px, pz, 0], [-px, pz, 0], [px, -pz, 0], [-px, -pz, 0],
                 [0, pz, 0], [0, -pz, 0], [px, 0, 1], [-px, 0, 1]];
  for (const [qx, qz, side] of piers) {
    const ox = side ? Math.sign(qx) : 0, oz = side ? 0 : Math.sign(qz);
    P.box(0.70, 0.30, 0.70, qx, y1, qz, C.stoneMossDk);         // foot
    for (const fx of [-1, 1]) for (const fz of [-1, 1])         // KR48 v2 SỬA #2: hoa sen chân cột
      P.box(0.18, 0.18, 0.18, qx + fx * 0.30, y1 + 0.30, qz + fz * 0.30, C.pierPanel);
    P.box(0.56, 1.98, 0.56, qx, y1 + 0.30, qz, C.pierStone);    // shaft (trắng ngà)
    P.box(side ? 0.10 : 0.44, 1.50, side ? 0.44 : 0.10,         // carved relief panel
      qx + ox * 0.28, y1 + 0.52, qz + oz * 0.28, C.pierPanel);
    for (const k of [0.35, 0.85, 1.35])                         // scroll motifs
      P.box(side ? 0.14 : 0.20, 0.16, side ? 0.20 : 0.14,
        qx + ox * 0.33, y1 + 0.62 + k, qz + oz * 0.33, C.pierCarve);
    for (const k of [0.62, 1.12])                               // KR48 v2 SỬA #2: dải chạm xếp chồng
      P.box(side ? 0.12 : 0.30, 0.10, side ? 0.30 : 0.12,
        qx + ox * 0.31, y1 + 0.48 + k, qz + oz * 0.31, C.pierCarve);
    P.box(0.66, 0.16, 0.66, qx, y1 + 2.28, qz, C.pierPanel);    // capital tier 1
    P.box(0.80, 0.14, 0.80, qx, y1 + 2.44, qz, C.pierStone);    // KR48 v2 SỬA #2: capital tier 2
  }
  // deep-red ring beams tying the piers + floor slab (photo: red wood band)
  for (const s of [1, -1]) {
    P.box(W + 0.2, 0.34, 0.42, 0, y1 + 2.50, s * pz, C.redDeep);
    P.box(0.42, 0.34, D + 0.2, s * px, y1 + 2.50, 0, C.redDeep);
  }
  P.box(W - 0.9, 0.36, D - 0.9, 0, y1 + 2.50, 0, C.redDk); // floor slab
  // upper storey: deep-red lacquered wood (sơn đỏ thẫm), GG05 2.05→1.85
  const y2 = y1 + 2.86;
  P.box(W - 2.3, 1.85, D - 2.3, 0, y2, 0, C.redDeep);
  P.box(W - 2.1, 0.30, D - 2.1, 0, y2, 0, 0x8a2418); // skirt beam (KR48 v2: cam đậm)
  // balcony rail ring (lan can) around the upper storey
  const rx = (W - 1.5) / 2, rz = (D - 1.5) / 2;
  for (const s of [1, -1]) {
    P.box(W - 1.3, 0.09, 0.09, 0, y2 + 0.62, s * rz, C.redDk);
    P.box(W - 1.3, 0.09, 0.09, 0, y2 + 0.16, s * rz, C.redDk);
    P.box(0.09, 0.09, D - 1.3, s * rx, y2 + 0.62, 0, C.redDk);
    P.box(0.09, 0.09, D - 1.3, s * rx, y2 + 0.16, 0, C.redDk);
    for (const k of [-1.75, -1.25, -0.75, -0.25, 0.25, 0.75, 1.25, 1.75]) { // GY34 GG/05: dense balusters
      P.box(0.08, 0.62, 0.08, k * (W - 2.6) / 4, y2, s * rz, C.redDk);
      P.box(0.08, 0.62, 0.08, s * rx, y2, k * (D - 2.6) / 4, C.redDk);
    }
  }
  // carved openwork frieze band under the rail (GG05, khue-van-cac/2)
  for (const s of [1, -1]) {
    P.box(W - 1.5, 0.26, 0.14, 0, y2 + 0.02, s * (rz + 0.02), C.redDk);
    for (let k = -3; k <= 3; k++)
      P.box(0.30, 0.14, 0.20, k * 0.60, y2 + 0.08, s * (rz + 0.06), 0x5e150e);
    P.box(0.14, 0.26, D - 1.5, s * (rx + 0.02), y2 + 0.02, 0, C.redDk);
    for (let k = -3; k <= 3; k++)
      P.box(0.20, 0.14, 0.30, s * (rx + 0.06), y2 + 0.08, k * 0.60, 0x5e150e);
  }
  // one openwork moon-window per face: red ring, OPEN dark centre + red lattice
  const zf = (D - 2.3) / 2 + 0.04, xf = (W - 2.3) / 2 + 0.04, ym = y2 + 0.98;
  for (const s of [1, -1]) {
    const a = P.cyl(0.86, 0.86, 0.10, 16, 0, 0, 0, C.redDeep);
    a.rotateX(Math.PI / 2); a.translate(0, ym, s * zf);
    const b = P.cyl(0.70, 0.70, 0.12, 16, 0, 0, 0, 0x24201c);
    b.rotateX(Math.PI / 2); b.translate(0, ym, s * zf);
    const c = P.cyl(0.56, 0.56, 0.14, 16, 0, 0, 0, 0x171512);
    c.rotateX(Math.PI / 2); c.translate(0, ym, s * zf);
    for (const bar of [0, Math.PI / 6, Math.PI / 3, Math.PI / 2, 2 * Math.PI / 3, 5 * Math.PI / 6]) { // GY34 GG/05,023: 12 radial spokes
      const g = P.box(0.09, 1.40, 0.09, 0, 0, 0, 0x7a1c14);
      g.rotateZ(bar); g.translate(0, ym, s * zf);
    }
  }
  for (const s of [1, -1]) {
    const a = P.cyl(0.86, 0.86, 0.10, 16, 0, 0, 0, C.redDeep);
    a.rotateX(Math.PI / 2); a.rotateY(Math.PI / 2); a.translate(s * xf, ym, 0);
    const b = P.cyl(0.70, 0.70, 0.12, 16, 0, 0, 0, 0x24201c);
    b.rotateX(Math.PI / 2); b.rotateY(Math.PI / 2); b.translate(s * xf, ym, 0);
    const c = P.cyl(0.56, 0.56, 0.14, 16, 0, 0, 0, 0x171512);
    c.rotateX(Math.PI / 2); c.rotateY(Math.PI / 2); c.translate(s * xf, ym, 0);
    for (const bar of [0, Math.PI / 6, Math.PI / 3, Math.PI / 2, 2 * Math.PI / 3, 5 * Math.PI / 6]) { // GY34 GG/05,023: 12 radial spokes
      const g = P.box(0.09, 1.40, 0.09, 0, 0, 0, 0x7a1c14);
      g.rotateZ(bar); g.rotateY(Math.PI / 2); g.translate(s * xf, ym, 0);
    }
  }
  // upper-storey corner columns on the skirt + đầu-dư bracket stacks
  const hx = (W - 2.3) / 2 + 0.06, hz = (D - 2.3) / 2 + 0.06;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    P.cyl(0.30, 0.34, 0.18, 8, sx * hx, y2, sz * hz, C.granite);
    P.cyl(0.17, 0.20, 1.85, 8, sx * hx, y2 + 0.18, sz * hz, C.redDeep);
    P.box(0.46, 0.14, 0.46, sx * hx, y2 + 1.85, sz * hz, C.redDk);
    P.box(0.72, 0.12, 0.26, sx * hx, y2 + 1.99, sz * hz, C.redDk);
    P.box(0.26, 0.12, 0.72, sx * hx, y2 + 1.99, sz * hz, C.redDk);
  }
  // couplet boards (câu đối) flanking each moon-window
  for (const s of [1, -1]) {
    P.box(2.2, 1.9, 0.09, 0, ym - 0.95, s * (zf - 0.03), C.redDk);
    for (const k of [-1, 1]) {
      P.box(0.36, 1.6, 0.09, k * 1.5, ym - 0.75, s * (zf + 0.04), C.redDk);
      P.box(0.22, 0.5, 0.05, k * 1.5, ym + 0.15, s * (zf + 0.09), C.gold);
      P.box(0.22, 0.5, 0.05, k * 1.5, ym - 0.5, s * (zf + 0.09), C.gold);
    }
  }
  for (const s of [1, -1]) {
    P.box(0.09, 1.9, 2.2, s * (xf - 0.03), ym - 0.95, 0, C.redDk);
    for (const k of [-1, 1]) {
      P.box(0.09, 1.6, 0.36, s * (xf + 0.04), ym - 0.75, k * 1.5, C.redDk);
      P.box(0.05, 0.5, 0.22, s * (xf + 0.09), ym + 0.15, k * 1.5, C.gold);
      P.box(0.05, 0.5, 0.22, s * (xf + 0.09), ym - 0.5, k * 1.5, C.gold);
    }
  }
  // roof: KR48 v2 (SỬA #4) — mái cong bằng 4 bậc hip thu dần + eave rộng
  // (thế cong truyền thống, khue-van-cac/2 + GG/023) thay mái bằng phẳng;
  // (SỬA #5) đầu hồi chồng khối 2 đầu nóc + đầu-dư 3 khối dưới khóe mái
  const y3 = y2 + 1.85;
  P.box(W - 1.7, 0.30, D - 1.7, 0, y3, 0, C.redDk);                // top beam
  P.hip(W + 2.3, D + 2.3, 0.30, 0, y3 + 0.30, 0, C.tileWarm);      // eave skirt rộng
  P.hip(W + 0.7, D + 0.7, 0.42, 0, y3 + 0.56, 0, C.tileWarm);      // bậc 1
  P.hip(W - 0.7, D - 0.7, 0.46, 0, y3 + 0.94, 0, C.tileWarm);      // bậc 2
  P.hip(W - 1.9, D - 1.9, 0.46, 0, y3 + 1.36, 0, C.tileWarmDk);    // bậc 3
  P.hip(W - 3.0, D - 3.0, 0.40, 0, y3 + 1.78, 0, C.tileWarmDk);    // bậc 4 (cap)
  P.box(1.3, 0.16, 1.3, 0, y3 + 2.14, 0, C.tileWarmDk);            // ridge cap
  P.cyl(0.10, 0.16, 0.30, 8, 0, y3 + 2.30, 0, C.ridgeGray);        // grey-white base
  P.cyl(0.03, 0.08, 0.34, 6, 0, y3 + 2.60, 0, C.gold);             // finial
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    P.horn(sx * (W / 2 + 1.0), y3 + 0.34, sz * (D / 2 + 1.0), C.ridgeGray);
    P.horn(sx * (W / 2 + 0.1), y3 + 0.98, sz * (D / 2 + 0.1), C.ridgeGray);
    // KR48 v2 SỬA #5: đầu-dư = 3 khối xếp chồng dưới khóe mái
    P.box(0.56, 0.14, 0.18, sx * (W / 2 - 0.6), y3 + 0.62, sz * (D / 2 - 0.6), C.ridgeGray);
    P.box(0.40, 0.12, 0.14, sx * (W / 2 - 0.85), y3 + 0.76, sz * (D / 2 - 0.85), C.ridgeGray);
    P.box(0.26, 0.10, 0.10, sx * (W / 2 - 1.05), y3 + 0.88, sz * (D / 2 - 1.05), C.ridgeGray);
  }
  for (const sx of [-1, 1]) { // KR48 v2 SỬA #5: đầu hồi — chồng khối 2 đầu nóc chính
    P.box(0.36, 0.42, 0.24, sx * (W / 2 - 2.1), y3 + 1.40, 0, C.ridgeGray);
    P.box(0.24, 0.28, 0.17, sx * (W / 2 - 2.1), y3 + 1.82, 0, C.pierPanel);
    P.box(0.13, 0.20, 0.11, sx * (W / 2 - 2.1), y3 + 2.10, 0, C.ridgeGray);
  }
}
// Đồn Môn: long grey-yellow gate wall with 5 arched passages (central
// biggest), two-tier red-columned wooden pavilion with dark tile roofs on top
function doanMon(P, W, D) {
  const wh = 4.6, yw = 0.8;
  P.box(W + 0.7, yw, D + 0.7, 0, 0, 0, C.stoneDk);             // plinth
  P.box(W, wh, D, 0, yw, 0, 0xbdb394);                         // grey-yellow wall
  P.box(W + 0.9, 0.4, D + 0.9, 0, yw + wh, 0, C.stone);        // cornice
  const y0 = yw;
  const gates = [[0, 3.4, 3.9], [-0.24, 2.5, 3.4], [0.24, 2.5, 3.4], [-0.4, 1.9, 2.9], [0.4, 1.9, 2.9]];
  for (const [fx, gw, gh] of gates) {                          // 5 arched passages
    P.arch(gw, gh, fx * W, y0, D / 2 + 0.03);
    P.arch(gw, gh, fx * W, y0, -D / 2 - 0.03);
  }
  // tier 1: red columns + plaster walkway, balcony roof
  const y1 = yw + wh + 0.4;
  P.box(W - 2.0, 2.5, D - 1.2, 0, y1, 0, C.plaster);
  for (let k = 0; k < 8; k++) {
    const x = (k - 3.5) * (W / 8);
    P.cyl(0.26, 0.3, 2.5, 8, x, y1, D / 2 - 0.35, C.red);
    P.cyl(0.26, 0.3, 2.5, 8, x, y1, -D / 2 + 0.35, C.red);
  }
  P.box(W + 0.6, 0.35, D + 0.6, 0, y1 + 2.5, 0, C.redDk);      // beam ring
  P.hip(W + 2.2, D + 3.0, 1.15, 0, y1 + 2.85, 0, C.tileDk);    // balcony roof
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * (W / 2 + 0.9), y1 + 3.1, sz * (D / 2 + 1.3), C.tileDk);
  // tier 2: smaller red-columned room, main dark tile roof
  const y2 = y1 + 3.9;
  P.box(W * 0.52, 2.2, D - 2.6, 0, y2, 0, C.plaster);
  for (let k = 0; k < 5; k++) {
    const x = (k - 2) * (W * 0.11);
    P.cyl(0.22, 0.26, 2.2, 8, x, y2, (D - 2.6) / 2 + 0.3, C.red);
    P.cyl(0.22, 0.26, 2.2, 8, x, y2, -((D - 2.6) / 2 + 0.3), C.red);
  }
  P.box(W * 0.52 + 0.5, 0.3, D - 2.1, 0, y2 + 2.2, 0, C.redDk);
  P.hip(W * 0.52 + 2.4, D - 0.4, 1.7, 0, y2 + 2.5, 0, C.tile);
  P.box(W * 0.3, 0.28, 0.5, 0, y2 + 4.1, 0, C.tileDk);         // ridge
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * (W * 0.26 + 1.0), y2 + 2.75, sz * (D / 2 - 1.4), C.tile);
}

// GA HÀ NỘI: central 1970s block (cream-yellow, flat roof, tall glass strip,
// sign band) flanked by two lower French wings with grey slate mansards
function gaHaNoi(P, W, D) {
  const cw = Math.min(14, W * 0.42), ch = 18.5, ww = (W - cw) / 2 - 0.4, wh = 9.5;
  const wx = cw / 2 + 0.4 + ww / 2;
  for (const s of [-1, 1]) {                                    // French wings
    P.box(ww, wh, D, s * wx, 0, 0, C.cream);
    P.box(ww + 0.4, 0.4, D + 0.4, s * wx, wh, 0, C.stone);
    P.hip(ww + 0.7, D + 0.7, 2.5, s * wx, wh + 0.4, 0, C.slate); // slate mansard
    for (let f = 0; f < 2; f++) for (let k = 0; k < 5; k++) {
      const x = s * wx + (k - 2) * (ww / 5.4);
      P.box(0.95, 1.5, 0.12, x, 2.2 + f * 3.4, D / 2 + 0.04, C.glass);
      P.box(1.15, 0.16, 0.2, x, 3.7 + f * 3.4, D / 2 + 0.06, C.white);
    }
  }
  // central 1970s block
  P.box(cw, ch, D, 0, 0, 0, 0xdccfa8);
  P.box(cw + 0.5, 0.55, D + 0.5, 0, ch, 0, C.stone);            // flat-roof cornice
  P.box(cw - 1.5, 0.5, D - 1.5, 0, ch + 0.55, 0, C.grey);       // roof deck lip
  // big vertical glass strip with dark frames
  const gz = D / 2 + 0.06;
  P.box(6.2, 14.6, 0.25, 0, 1.6, gz, C.glass);
  for (let k = -1; k <= 1; k++) P.box(0.18, 14.6, 0.34, k * 2.0, 1.6, gz + 0.02, C.dark);
  for (let f = 0; f < 5; f++) P.box(6.2, 0.18, 0.34, 0, 2.4 + f * 2.9, gz + 0.02, C.dark);
  // sign band across the top of the central block
  P.box(cw + 0.2, 1.7, 0.35, 0, ch - 2.6, gz + 0.05, C.white);
  P.box(cw + 0.2, 0.2, 0.4, 0, ch - 2.75, gz + 0.06, C.redDk);
  P.box(cw + 0.2, 0.2, 0.4, 0, ch - 0.95, gz + 0.06, C.redDk);
  // entrance canopy under the glass strip
  P.box(7.4, 0.3, 2.2, 0, 3.7, D / 2 + 1.1, C.stoneDk);
  for (const s of [-1, 1]) P.cyl(0.09, 0.09, 3.7, 6, s * 3.2, 0, D / 2 + 2.0, C.stoneDk);
  P.arch(4.2, 3.4, 0, 0, D / 2 + 0.1);                          // dark entry
}

// Phủ Chủ tịch: Italian-Renaissance French palace (WL02, THAM_VAN 1/10):
// symmetric plan — tall central block + two lower side wings with corner
// pavilions; rusticated stone base (tang de), yellow limewash walls, white
// string courses + quoins, arched piano-nobile windows with aedicules,
// classical column portico with BROKEN pediment at the centre, red tile hip
// roofs; forecourt with lawn, crossing paths, oval pond, topiary and mango
// trees (xoai per tu_lieu). Front = +z, origin = footprint centre.
function phuChuTich(P, W, D) {
  const YL = C.yellow, WH = C.white, ST = C.stone, STK = C.stoneDk, GL = C.glass;
  const wc = W * 0.40, ww = W * 0.30, cx = W / 2 - ww / 2;       // central + wing widths
  P.box(W, 2.6, D, 0, 0, 0, ST);                                 // rusticated base
  for (const jy of [0.85, 1.7]) P.box(W + 0.06, 0.07, D + 0.06, 0, jy, 0, STK);
  for (const s of [-1, 1]) P.box(ww, 6.6, D, s * cx, 2.6, 0, YL); // wings, 2 storeys
  P.box(wc, 9.9, D + 0.8, 0, 2.6, 0, YL);                        // central block, 3 storeys
  for (const sy of [2.6, 5.9, 9.2]) P.box(W + 0.3, 0.32, D + 0.3, 0, sy, 0, WH);
  P.box(wc + 0.9, 0.5, D + 1.7, 0, 12.5, 0, WH);                 // main cornice
  for (const sx of [-1, 1]) for (const sz of [-1, 1])            // quoins
    P.box(0.55, 9.9, 0.55, sx * (wc / 2 - 0.2), 2.6, sz * (D / 2 + 0.2), WH);
  const zf = D / 2 + 0.42;                                       // central front face
  for (let i = 0; i < 7; i++) {                                  // arched piano nobile
    const x = -wc / 2 + (i + 0.5) * wc / 7;
    const aed = i === 3 || Math.abs(i - 3) === 2;                // aedicule bays
    P.box(aed ? 2.0 : 1.7, aed ? 3.1 : 2.8, 0.14, x, 6.1, zf - 0.05, WH);
    // GH02 (part 2/3, fp7): moss-green frame ring behind each glass arch
    // (photo 030/032/033: all windows framed dark green #2F4F4F)
    P.arch((aed ? 1.3 : 1.1) + 0.24, (aed ? 2.5 : 2.2) + 0.14, x, 6.24, zf + 0.03, C.green);
    P.arch(aed ? 1.3 : 1.1, aed ? 2.5 : 2.2, x, 6.3, zf + 0.05, GL);
    if (aed) {                                                   // aedicule crown
      P.box(0.26, 0.5, 0.18, x, 8.72, zf + 0.04, WH);            // keystone
      P.box(2.0, 0.18, 0.26, x, 8.86, zf + 0.02, WH);            // crown step 1
      P.box(1.2, 0.16, 0.22, x, 9.02, zf + 0.02, WH);            // crown step 2
    }
    P.box(1.25, 1.8, 0.12, x, 9.7, zf - 0.05, WH);               // 3rd-floor sill
    P.box(1.16, 1.66, 0.06, x, 9.77, zf + 0.01, C.green);        // green border
    P.box(1.0, 1.5, 0.1, x, 9.85, zf + 0.05, GL);
  }
  P.box(7.6, 0.5, 1.6, 0, 0, zf + 0.6, ST);                      // portico platform
  for (const s of [-1, 1]) for (const k of [1, 2])
    P.cyl(0.26, 0.3, 8.5, 8, s * k * 1.6, 0.5, zf + 0.5, WH);    // classical columns
  P.box(7.2, 0.5, 1.2, 0, 9.0, zf + 0.5, WH);                    // entablature
  P.box(2.3, 0.42, 0.9, -2.3, 9.6, zf + 0.5, WH);                // broken pediment L
  P.box(2.3, 0.42, 0.9, 2.3, 9.6, zf + 0.5, WH);                 // broken pediment R
  P.box(1.1, 0.85, 0.8, 0, 9.7, zf + 0.5, WH);                   // central plaque
  P.arch(2.4, 2.3, 0, 0.15, D / 2 + 0.02, C.dark);               // main gate arch
  for (const s of [-1, 1]) {                                     // wing facades
    for (let i = 0; i < 4; i++) {
      const x = s * cx + (-ww / 2 + (i + 0.5) * ww / 4);
      // GH02: green frame ring on 1F arches; 2F rectangular windows ->
      // arched windows with white surround + green ring (photo 030/033)
      P.arch(1.24, 2.14, x, 3.04, D / 2 + 0.03, C.green);
      P.arch(1.0, 2.0, x, 3.1, D / 2 + 0.05, GL);
      P.box(1.35, 2.3, 0.12, x, 6.25, D / 2 + 0.02, WH);         // surround
      P.arch(1.16, 2.06, x, 6.32, D / 2 + 0.03, C.green);
      P.arch(0.94, 1.86, x, 6.42, D / 2 + 0.05, GL);
    }
    for (let i = 0; i < 3; i++) {
      const z = -D / 2 + (i + 0.5) * D / 3;
      P.box(0.1, 2.0, 1.0, s * (W / 2 + 0.02), 3.1, z, GL);      // outer side windows
    }
  }
  // GH02 (part 2/3, fp7): stone balustrade along piano nobile, centre
  // balcony, wing quoins (photos 030/032/033; tu_lieu: quoins/aedicules)
  const bal = (x0, x1, zz) => {
    P.box(x1 - x0, 0.1, 0.4, (x0 + x1) / 2, 6.22, zz + 0.1, WH); // slab
    P.box(x1 - x0, 0.09, 0.12, (x0 + x1) / 2, 6.84, zz + 0.24, WH); // handrail
    for (let k = 0; k <= Math.floor((x1 - x0) / 0.8); k++)
      P.box(0.07, 0.52, 0.07, x0 + 0.2 + k * 0.8, 6.32, zz + 0.24, WH); // posts
  };
  bal(-wc / 2, wc / 2, zf);                                      // centre block
  for (const s of [-1, 1]) bal(s * cx - ww / 2, s * cx + ww / 2, D / 2); // wings
  P.box(2.4, 0.14, 0.8, 0, 6.22, zf + 0.5, WH);                  // centre balcony
  P.box(2.4, 0.09, 0.1, 0, 6.84, zf + 0.85, WH);                 // rail front
  for (const s of [-1, 1]) {
    P.box(0.09, 0.52, 0.07, s * 1.1, 6.36, zf + 0.85, WH);
    P.box(0.07, 0.52, 0.07, s * 1.1, 6.36, zf + 0.5, WH);
    P.box(0.1, 0.09, 0.42, s * 1.15, 6.84, zf + 0.65, WH);       // side rail
  }
  for (const s of [-1, 1]) for (const sz of [-1, 1])             // wing quoins
    P.box(0.5, 6.6, 0.5, s * (W / 2 - 0.2), 2.6, sz * (D / 2 - 0.2), WH);
  for (const s of [-1, 1]) {                                     // corner pavilions
    P.box(3.4, 7.6, 3.4, s * (W / 2 - 1.7), 2.6, D / 2 - 1.5, YL);
    P.hip(3.9, 3.9, 1.7, s * (W / 2 - 1.7), 10.2, D / 2 - 1.5, C.red);
    P.cyl(0.05, 0.09, 1.3, 6, s * (W / 2 - 1.7), 11.9, D / 2 - 1.5, WH);
  }
  for (const s of [-1, 1]) P.hip(ww + 0.5, D + 0.5, 2.2, s * cx, 9.5, 0, C.red);
  P.hip(wc + 0.7, D + 1.5, 2.8, 0, 13.0, 0, C.red);              // red tile hip roofs
  P.cyl(0.06, 0.08, 2.6, 6, 0, 15.6, 0, 0xb9b4a6);               // flag mast at ridge
  P.box(1.2, 0.75, 0.06, 0.6, 17.2, 0, 0xd8261c);
  P.box(W * 1.3, 0.12, 18, 0, -0.06, D / 2 + 11, 0x6f9e4a);      // forecourt lawn
  P.box(2.4, 0.14, 18, 0, -0.02, D / 2 + 11, 0xcac4b4);          // crossing paths
  P.box(W * 1.3, 0.14, 2.4, 0, -0.02, D / 2 + 16.5, 0xcac4b4);
  P.cyl(4.6, 4.9, 0.5, 16, -W * 0.33, 0, D / 2 + 11.5, ST);      // oval pond
  P.cyl(4.1, 4.1, 0.3, 16, -W * 0.33, 0.34, D / 2 + 11.5, C.water);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++)
    P.cyl(0.03, 0.75, 1.7, 8, s * (6 + k * 4.5), 0, D / 2 + 14.2, 0x3f6d33);
  for (const sx of [-1, 1]) for (const zz of [D / 2 + 5, D / 2 + 16]) { // mango trees
    P.cyl(0.2, 0.3, 3.2, 6, sx * W * 0.55, 0, zz, 0x5a4632);
    P.ico(2.6, sx * W * 0.55, 5.0, zz, 0x4f7040, 1.1, 0.95, 1.1);
  }
}

// Quan Thanh (White Temple): limewash-white precinct on a stone base course,
// two-storey tam quan with square carved stone columns + qilin finials,
// wooden side doors, hoanh phi plaque + couplet boards, thin tile roofs with
// ridge-end curls and upturned horns (WL05: THAM_VAN remarks 1/2/4, photos 1+3)
function quanThanh(P, W, D) {
  const gw = Math.min(9, W * 0.36), wy = 2.3;
  const LIME = C.white, PATCH = C.plaster, ST = C.stone, STD = C.stoneDk;
  // courtyard wall: limewash over stone base, tile coping, pilasters, weather patches
  for (const s of [-1, 1]) {
    const segW = (W - gw) / 2;
    P.box(segW, 0.5, 0.56, s * (gw / 2 + segW / 2), 0, D / 2 - 0.25, ST);
    P.box(segW, wy - 0.5, 0.5, s * (gw / 2 + segW / 2), 0.5, D / 2 - 0.25, LIME);
    P.box(segW + 0.2, 0.3, 0.9, s * (gw / 2 + segW / 2), wy, D / 2 - 0.25, C.tileDk);
    P.box(segW * 0.45, 1.0, 0.54, s * (gw / 2 + segW / 2), 0, D / 2 - 0.25, PATCH);
    P.box(0.56, 0.5, D - 1, s * (W / 2 - 0.25), 0, 0, ST);        // side walls
    P.box(0.5, wy - 0.5, D - 1, s * (W / 2 - 0.25), 0.5, 0, LIME);
    P.box(0.9, 0.3, D - 0.6, s * (W / 2 - 0.25), wy, 0, C.tileDk);
    for (const t of [-0.28, 0, 0.28])
      P.box(0.62, wy, 0.5, s * (W / 2 - 0.25), 0, t * D, PATCH);  // pilasters
    // openwork lattice parapet on front + side wall tops (photo 3: hoa van dai;
    // back wall skipped - hidden behind the main hall, keeps model <= ~250 prims)
    P.box(segW, 0.5, 0.18, s * (gw / 2 + segW / 2), wy + 0.3, D / 2 - 0.25, 0x6f685c);
    {
      const n = Math.max(2, Math.round(segW / 1.2));
      for (let k = 0; k <= n; k++)
        P.box(0.22, 0.5, 0.24, s * (gw / 2 + segW / 2) - segW / 2 + k * segW / n, wy + 0.3, D / 2 - 0.25, C.white);
    }
    P.box(segW, 0.08, 0.22, s * (gw / 2 + segW / 2), wy + 0.8, D / 2 - 0.25, C.white);
    P.box(0.18, 0.5, D - 1.4, s * (W / 2 - 0.25), wy + 0.3, 0, 0x6f685c);
    {
      const n = Math.max(2, Math.round((D - 1.4) / 1.2));
      for (let k = 0; k <= n; k++)
        P.box(0.24, 0.5, 0.22, s * (W / 2 - 0.25), wy + 0.3, -(D - 1.4) / 2 + k * (D - 1.4) / n, C.white);
    }
    P.box(0.22, 0.08, D - 1.4, s * (W / 2 - 0.25), wy + 0.8, 0, C.white);
  }
  P.box(W, 0.5, 0.56, 0, 0, -D / 2 + 0.25, ST);                   // back wall
  P.box(W, wy - 0.5, 0.5, 0, 0.5, -D / 2 + 0.25, LIME);
  P.box(W + 0.2, 0.3, 0.9, 0, wy, -D / 2 + 0.25, C.tileDk);
  // tam quan lower storey: round-arch centre passage + boarded side bays
  const gz = D / 2 - 1.3, gh = 3.7;
  P.box(gw, gh, 2.6, 0, 0, gz, LIME);
  P.arch(2.2, 3.2, 0, 0, gz + 1.33);
  P.arch(2.2, 3.2, 0, 0, gz - 1.33);
  for (const s of [-1, 1]) {                                      // wooden doors
    P.box(1.5, 2.5, 0.16, s * gw * 0.3, 0, gz + 1.32, C.wood);
    P.box(1.7, 0.14, 0.2, s * gw * 0.3, 2.5, gz + 1.32, C.woodDk);
    P.box(0.1, 2.5, 0.2, s * gw * 0.3 - 0.75, 0, gz + 1.32, C.woodDk);
    P.box(0.1, 2.5, 0.2, s * gw * 0.3 + 0.75, 0, gz + 1.32, C.woodDk);
    P.box(0.34, 1.9, 0.1, s * 1.55, 1.0, gz + 1.36, 0x26221c);    // couplet boards
    P.box(0.4, 2.0, 0.06, s * 1.55, 0.95, gz + 1.34, C.gold);
  }
  // square stone columns: plinth, shaft, carved panel, capital, qilin figure
  for (const s of [-1, 1]) {
    const cx = s * (gw / 2 + 0.45), cz = gz + 1.15;
    P.box(1.0, 0.5, 1.0, cx, 0, cz, STD);
    P.box(0.72, gh + 0.6, 0.72, cx, 0.5, cz, ST);
    P.box(0.5, 1.7, 0.1, cx, 1.1, cz + 0.38, STD);
    P.box(0.07, 1.6, 0.34, cx + s * 0.4, 1.15, cz, 0x26221c);       // vertical inscription band
    P.box(0.95, 0.3, 0.95, cx, gh + 0.8, cz, STD);
    P.ico(0.3, cx, gh + 1.35, cz, ST, 1, 1.35, 1);
    P.ico(0.16, cx, gh + 1.78, cz, ST, 1, 1.2, 1);
  }
  // carved frieze band + terrace rail between storeys
  P.box(gw + 0.6, 0.45, 2.9, 0, gh, gz, PATCH);
  // terrace balustrade: dark-green lattice panel between white posts (photo 1)
  P.box(gw + 0.2, 0.6, 0.08, 0, gh + 0.45, gz + 1.4, 0x3d5c4a);
  {
    const nP = Math.max(4, Math.round(gw / 1.05));
    for (let k = 0; k <= nP; k++)
      P.box(0.12, 0.85, 0.12, -gw / 2 + 0.2 + k * (gw - 0.4) / nP, gh + 0.45, gz + 1.42, C.white);
    P.box(gw + 0.5, 0.1, 0.16, 0, gh + 1.3, gz + 1.46, C.white);
  }
  // upper storey: central arch + niches, hoanh phi plaque on gold frame
  const uy = gh + 0.45, tw = gw * 0.66;
  P.box(tw, 2.5, 2.3, 0, uy, gz, LIME);
  P.arch(1.4, 1.6, 0, uy + 0.5, gz + 1.17);
  for (const s of [-1, 1]) P.arch(0.6, 0.9, s * tw * 0.3, uy + 0.6, gz + 1.17);
  P.box(1.9, 0.95, 0.1, 0, uy + 1.35, gz + 1.18, C.gold);
  P.box(1.7, 0.75, 0.14, 0, uy + 1.45, gz + 1.2, 0x26221c);
  // bronze bell hung in the open central bay of the tower (photo 1: chuong);
  // sits IN FRONT of the flat dark arch plane (GY05 trap) and clear of the rail
  {
    const bz = gz + 1.18;
    P.box(0.07, 0.75, 0.07, 0, 5.5, gz + 1.27, 0x4a4038);           // hanger rod
    P.cyl(0.15, 0.2, 0.67, 10, 0, 4.88, bz, 0x6a5a30);              // bell body
    P.cyl(0.22, 0.22, 0.06, 10, 0, 4.83, bz, 0x4a4038);             // rim
    P.ico(0.07, 0, 4.77, bz, 0x4a4038);                             // clapper
  }
  for (const s of [-1, 1]) {                                        // seal medallions
    P.ico(0.27, s * gw * 0.3, 3.05, gz + 1.36, C.white, 1, 1, 0.3);
    P.ico(0.16, s * gw * 0.3, 3.05, gz + 1.45, 0x26221c, 1, 1, 0.22);
  }
  // roofs: thin hips, ridge with du-head curls, upturned corner horns
  P.hip(gw + 1.8, 3.6, 0.6, 0, uy, gz, C.tileDk);                 // wing roof
  P.hip(tw + 1.3, 3.1, 0.85, 0, uy + 2.5, gz, C.tile);            // tower roof
  P.box(tw * 0.5, 0.22, 0.4, 0, uy + 3.3, gz, C.tileDk);          // ridge
  for (const s of [-1, 1]) P.cyl(0.08, 0.14, 0.5, 6, s * tw * 0.25, uy + 3.45, gz, C.tileDk);
  P.cyl(0.05, 0.11, 0.42, 6, 0, uy + 3.5, gz, C.gold);            // centre finial
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * (gw / 2 + 0.7), uy + 0.3, gz + sz * 1.6, C.tileDk);
  for (const s of [-1, 1]) {                                        // white stacked gable scrolls (photo 1)
    P.box(0.42, 0.5, 2.3, s * (gw / 2 + 0.66), uy + 0.12, gz, C.white);
    P.horn(s * (gw / 2 + 0.66), uy + 0.62, gz + 0.95, C.white);
    P.horn(s * (gw / 2 + 0.66), uy + 0.62, gz - 0.95, C.white);
  }
  // roadside signpost (left) + stone stele on a red base (right), photo 1
  {
    const sz2 = D / 2 + 0.55;
    P.box(0.3, 2.3, 0.3, -gw / 2 - 1.5, 0, sz2, C.white);
    P.box(1.5, 0.72, 0.14, -gw / 2 - 1.5, 1.45, sz2 + 0.1, 0x26221c);
    for (const y0 of [1.58, 1.74, 1.9])
      P.box(1.15, 0.09, 0.05, -gw / 2 - 1.5, y0, sz2 + 0.19, C.gold);
    P.hip(1.9, 0.75, 0.3, -gw / 2 - 1.5, 2.24, sz2, C.tileDk);
    P.box(0.5, 0.16, 0.2, -gw / 2 - 1.5, 2.5, sz2, C.white);        // cap finial
    P.box(1.05, 0.5, 0.75, gw / 2 + 1.5, 0, sz2, 0x8a3a2a);         // stele: red base
    P.box(0.75, 1.2, 0.22, gw / 2 + 1.5, 0.5, sz2, STD);            // stele body
    P.ico(0.37, gw / 2 + 1.5, 1.66, sz2, STD, 1, 0.55, 0.5);        // rounded top
    P.box(0.9, 0.12, 0.36, gw / 2 + 1.5, 1.84, sz2, C.tileDk);      // cap
    P.box(0.4, 0.85, 0.06, gw / 2 + 1.5, 0.72, sz2 + 0.13, 0x26221c);
  }
  // main hall at the back: platform, plaster walls on stone base, red columns,
  // thinner two-hip tile roof with ridge curls + white gable swirls
  const hw = W * 0.56, hd = D * 0.36, hz = -D * 0.2;
  P.box(hw + 1.6, 0.85, hd + 1.6, 0, 0, hz, C.stone);
  P.box(hw + 0.2, 0.5, hd + 0.2, 0, 0.85, hz, ST);
  P.box(hw, 3.9, hd, 0, 1.35, hz, PATCH);
  for (let k = 0; k < 6; k++) {
    const x = (k - 2.5) * (hw / 6.2);
    P.cyl(0.28, 0.32, 4.4, 8, x, 0.85, hz + hd / 2 + 0.35, C.red);
  }
  P.arch(1.6, 3.0, 0, 0.85, hz + hd / 2 + 0.04);                 // dark doorway
  P.box(1.3, 0.65, 0.12, 0, 4.1, hz + hd / 2 + 0.08, 0x26221c);  // hall plaque
  P.box(1.42, 0.78, 0.08, 0, 4.04, hz + hd / 2 + 0.06, C.gold);
  P.box(hw + 0.4, 0.4, hd + 0.4, 0, 5.25, hz, C.redDk);
  const yr = 5.65;                                               // two thin hips
  P.hip(hw + 2.6, hd + 2.8, 0.7, 0, yr, hz, C.tileDk);
  P.hip(hw + 0.6, hd + 0.8, 1.0, 0, yr + 0.6, hz, C.tile);
  P.box(hw * 0.55, 0.26, 0.45, 0, yr + 1.55, hz, C.tileDk);      // ridge
  for (const s of [-1, 1]) P.cyl(0.08, 0.14, 0.48, 6, s * hw * 0.27, yr + 1.7, hz, C.tileDk);
  P.cyl(0.05, 0.14, 0.55, 6, 0, yr + 1.8, hz, C.gold);           // finial
  for (const s of [-1, 1]) {
    P.box(0.5, 0.7, 0.12, 0, yr + 0.35, hz + s * (hd / 2 + 0.5), C.white);  // swirls
    P.box(0.3, 0.45, 0.1, 0, yr + 0.95, hz + s * (hd / 2 + 0.1), C.white);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * (hw / 2 + 1.1), yr + 0.35, hz + sz * (hd / 2 + 1.2), C.tileDk);
  // Y07 grounds: paved court + centre path inside the wall, sidewalk ring
  // outside, corner/side trees, bronze burner in the court (photo ct-10:
  // bare lot + flat yellow slab -> needs precinct fabric)
  P.box(W - 1.2, 0.1, D - 1.2, 0, 0, 0, 0xb8b2a4);
  P.box(3.2, 0.12, D - 1.2, 0, 0.02, 0, 0xcac4b4);
  for (const s of [-1, 1]) {
    P.box(W + 5.6, 0.1, 2.4, 0, 0, s * (D / 2 + 1.4), 0xcac4b4);
    P.box(2.4, 0.1, D + 5.2, s * (W / 2 + 1.4), 0, 0, 0xcac4b4);
  }
  const leafQ = [0x6f9c4c, 0x5c8a42, 0x86aa58, 0x4f8a3c];
  let qi = 0;
  for (const [tx, tz, sc] of [
    [-W / 2 - 3.6, -D / 2 - 3.2, 1.5], [W / 2 + 3.6, -D / 2 - 3.2, 1.4],
    [-W / 2 - 3.6, D / 2 + 3.4, 1.3], [W / 2 + 3.6, D / 2 + 3.4, 1.5],
    [0, -D / 2 - 4.4, 1.6], [-W / 2 - 3.8, -2, 1.2], [W / 2 + 3.8, 2, 1.25]]) {
    P.cyl(0.24 * sc, 0.36 * sc, 2.9 * sc, 7, tx, 0, tz, 0x6b4a32);
    // KR43: fuller old-tree cluster — leaf skirt at the trunk head + two extra
    // crown lobes (was 3 smooth balls on a stick; scout: "tạo hình quá đơn giản").
    // leafQ index only, no rng draws; merged mesh -> +0 draw.
    const c0 = leafQ[qi++ % 4];
    P.ico(1.12 * sc, tx, 2.3 * sc, tz, leafQ[(qi + 1) % 4], 1, 0.78, 1);   // skirt
    P.ico(1.5 * sc, tx, 3.2 * sc, tz, c0, 1, 0.95, 1);                      // main crown
    P.ico(0.95 * sc, tx - 0.9 * sc, 2.7 * sc, tz + 0.35 * sc, leafQ[qi % 4], 1, 0.9, 1);
    P.ico(0.75 * sc, tx + 0.85 * sc, 3.85 * sc, tz - 0.3 * sc, leafQ[(qi + 2) % 4], 1, 1.05, 1);
    P.ico(0.82 * sc, tx + 0.4 * sc, 4.3 * sc, tz + 0.5 * sc, leafQ[(qi + 3) % 4], 1, 0.9, 1);
    P.ico(0.66 * sc, tx - 0.6 * sc, 3.55 * sc, tz - 0.75 * sc, leafQ[(qi + 1) % 4], 1, 0.95, 1);
  }
  // bronze tripod censer on a stone dais + pair of stone lanterns flanking the
  // axis (task scope: huong dinh; no photo -> stylised, not a claim)
  {
    const bz = D * 0.18;
    P.box(1.7, 0.4, 1.7, 0, 0.08, bz, C.stoneDk);
    for (const a of [1.57, 3.67, 5.77])
      P.cyl(0.08, 0.11, 0.42, 6, Math.cos(a) * 0.34, 0.46, bz + Math.sin(a) * 0.34, 0x4a4038);
    P.cyl(0.5, 0.4, 0.62, 10, 0, 0.82, bz, 0x6a5a30);               // body
    P.cyl(0.56, 0.53, 0.1, 10, 0, 1.44, bz, 0x4a4038);              // rim
    P.cyl(0.1, 0.48, 0.3, 10, 0, 1.54, bz, 0x6a5a30);               // domed lid
    P.ico(0.09, 0, 1.9, bz, 0x4a4038);                              // knob
    P.box(0.07, 0.28, 0.16, 0.52, 1.42, bz, 0x4a4038);              // handles
    P.box(0.07, 0.28, 0.16, -0.52, 1.42, bz, 0x4a4038);
    for (const s of [-1, 1]) {                                      // stone lanterns
      P.cyl(0.11, 0.15, 1.0, 6, s * 2.0, 0.1, bz - 0.5, ST);
      P.box(0.4, 0.34, 0.4, s * 2.0, 1.1, bz - 0.5, STD);
      P.box(0.52, 0.12, 0.52, s * 2.0, 1.44, bz - 0.5, ST);
      P.box(0.09, 0.12, 0.09, s * 2.0, 1.56, bz - 0.5, STD);
    }
  }
}

// Metropole (WL03): 4-storey white French colonial hotel. Facade block with
// pilasters / floor mouldings / balcony railings + flat roof and parapet
// (photo 1), white columned canopy with planters instead of the iron awning,
// side + rear wings around the open inner court, rectangular blue pool with
// deck, loungers and a thatched bar in the court (photo 3). All merged -> +0.
function metropole(P, W, D) {
  const wall = 0xf1ede2, hz = D / 2;
  const wing = (cx, cz, ww, dd, hh, ry = 0) => {
    P.box(ww + 0.4, 1.0, dd + 0.4, cx, 0, cz, C.grey, ry);                  // base
    P.box(ww, hh, dd, cx, 1.0, cz, wall, ry);                               // block
    for (let f = 1; f < 4; f++) P.box(ww + 0.2, 0.22, dd + 0.2, cx, 1.0 + f * 3.6, cz, C.white, ry);
    P.box(ww + 0.5, 0.45, dd + 0.5, cx, 1.0 + hh - 0.45, cz, C.white, ry);  // cornice
    P.box(ww + 0.7, 0.8, dd + 0.7, cx, 1.0 + hh, cz, C.white, ry);          // parapet
    P.box(ww - 0.6, 0.2, dd - 0.6, cx, 1.0 + hh, cz, C.grey, ry);           // flat roof
  };
  // ---- front facade block: x -59..30, z 24..46.6, faces the forecourt ----
  const fw = 89, fcx = -14.5, fd = 22.6, fcz = 35.3, fh = 15.6, zf = hz;
  wing(fcx, fcz, fw, fd, fh);
  for (let k = 0; k <= 7; k++)                                              // pilasters
    P.box(0.9, fh - 0.2, 0.5, fcx + (k - 3.5) * (fw / 7.6), 1.0, zf + 0.2, C.white);
  for (let f = 0; f < 4; f++) for (let k = 0; k < 7; k++) {                 // shutters+bays
    const x = fcx + (k - 3) * (fw / 7.6), y = 2.0 + f * 3.6;
    if (f === 0 && Math.abs(x) < 4) continue;                               // entrance bay
    P.box(1.05, 1.75, 0.16, x, y, zf + 0.06, C.green);
    P.box(1.25, 0.14, 0.22, x, y + 1.75, zf + 0.08, C.white);
    if (f === 1) {                                                           // balcony rail
      P.box(1.5, 0.72, 0.1, x, y - 0.82, zf + 0.25, C.white);
      P.box(1.5, 0.08, 0.16, x, y - 0.1, zf + 0.25, C.white);
    }
  }
  for (let f = 0; f < 3; f++) for (let k = 0; k < 6; k++)                    // court-side wins
    P.box(1.05, 1.75, 0.16, fcx + (k - 2.5) * (fw / 7.6), 2.0 + f * 3.6, fcz - fd / 2 - 0.06, C.green);
  // entrance: arch, pediment crown, WHITE canopy on columns + planters on top
  P.arch(2.5, 3.3, 0, 1.0, zf + 0.02);
  P.box(7.5, 1.5, 0.45, 0, 13.6, zf + 0.2, C.white);
  P.box(6.0, 0.9, 0.4, 0, 15.1, zf + 0.15, C.white);
  P.box(9.0, 0.35, 4.6, 0, 4.0, zf + 2.3, C.white);
  for (const s of [-1, 1]) for (const cz2 of [zf + 1.0, zf + 4.0])
    P.cyl(0.16, 0.2, 3.0, 6, s * 3.7, 1.0, cz2, C.white);
  P.box(8.6, 0.5, 0.9, 0, 4.35, zf + 4.1, 0x4f8a3c);                        // canopy hedge
  for (const s of [-1, 1]) {
    P.box(1.1, 0.55, 1.1, s * 3.4, 4.35, zf + 1.2, C.stoneDk);
    P.ico(0.55, s * 3.4, 5.2, zf + 1.2, 0x4f8a3c);
  }
  P.box(3.4, 0.5, 0.9, 0, 0.2, zf + 0.7, C.stoneDk);                        // step
  // ---- west wing (court side x=-43) + rear wing (court side z=-33) ----
  wing(-51, -4.5, 16, 57, 12.6);
  for (let f = 0; f < 3; f++) for (let k = 0; k < 8; k++)
    P.box(0.16, 1.75, 1.05, -42.94, 2.0 + f * 3.6, -4.5 + (k - 3.5) * 7.0, C.green);
  wing(-20.5, -39.8, 77, 13.6, 12.6);
  for (let f = 0; f < 3; f++) for (let k = 0; k < 10; k++)
    P.box(1.05, 1.75, 0.16, -20.5 + (k - 4.5) * 7.5, 2.0 + f * 3.6, -32.94, C.green);
  // ---- SE service arm along the ring diagonal (17,-46)->(59,15) ----
  wing(38.2, -15.75, 14, 74, 12.6, 0.594);
  // ---- inner court: rectangular pool + deck + loungers + thatched bar ----
  P.box(24, 0.16, 13, -8, 0, -5, C.stone);                                  // deck
  P.box(20, 0.1, 9, -8, 0.16, -5, 0x3a7ca8);                                // blue water
  P.box(0.7, 0.3, 1.9, 6, 0.16, -8, C.white);                               // loungers
  P.box(0.7, 0.3, 1.9, 6, 0.16, -5.5, C.white);
  P.box(3.6, 2.2, 2.8, -8, 0, 12, C.wood);                                  // bar hut
  P.hip(4.4, 3.6, 1.2, -8, 2.2, 12, C.tile);
  for (const [tx, tz] of [[-36, 16], [14, -26]]) {                          // court trees
    P.cyl(0.25, 0.4, 4.2, 6, tx, 0, tz, 0x5a4330);
    P.ico(2.4, tx, 5.4, tz, 0x4f8a3c, 1.15, 0.85, 1.15);
    P.ico(1.7, tx + 1.5, 4.6, tz + 0.8, 0x4f8a3c);
    P.ico(1.6, tx - 1.4, 4.8, tz - 0.7, 0x4f8a3c);
  }
}

// Bảo tàng Lịch sử: ochre-yellow Indochine building with an octagonal
// central tower topped by a tiered dark roof
function baoTangLS(P, W, D) {
  const h = 9.6;
  P.box(W + 0.5, 0.8, D + 0.5, 0, 0, 0, C.stoneDk);              // plinth
  P.box(W, h, D, 0, 0.8, 0, C.ochre);                             // main block
  P.box(W + 0.4, 0.5, D + 0.4, 0, h + 0.8, 0, C.white);           // cornice
  P.box(W - 1.2, 0.4, D - 1.2, 0, h + 1.3, 0, C.slate);           // flat roof lip
  const zf = D / 2 + 0.05;
  for (let k = 0; k < 5; k++) {                                   // arcade arches
    const x = (k - 2) * (W / 5.6);
    if (Math.abs(x) < W * 0.14) continue;                         // tower covers middle
    P.arch(1.5, 2.9, x, 0.8, zf);
  }
  for (let f = 0; f < 2; f++) for (let k = 0; k < 6; k++) {       // upper windows
    const x = (k - 2.5) * (W / 6.4);
    P.box(0.95, 1.25, 0.14, x, 5.0 + f * 2.6, zf, C.glass);
    P.box(1.15, 0.16, 0.2, x, 6.25 + f * 2.6, zf + 0.02, C.white);
  }
  // octagonal central tower
  const tr = Math.min(3.6, W * 0.17);
  P.cyl(tr, tr + 0.2, h + 4.4, 8, 0, 0, 0, C.ochre);
  for (const y of [4.6, 9.2]) P.cyl(tr + 0.14, tr + 0.14, 0.3, 8, 0, y, 0, C.white);
  P.arch(1.3, 2.6, 0, 5.2, tr - 0.05);                            // tower opening front
  P.arch(1.3, 2.6, 0, 1.2, tr + 0.16);
  // tiered dark roof: three stacked 8-sided cones + gold spire
  const yr = h + 5.2;
  P.cyl(0.7, tr + 1.15, 1.25, 8, 0, yr, 0, C.tileDk);
  P.cyl(0.5, tr + 0.1, 1.05, 8, 0, yr + 1.35, 0, C.tile);
  P.cyl(0.16, tr - 1.1, 0.95, 8, 0, yr + 2.5, 0, C.tileDk);
  P.cyl(0.04, 0.12, 1.15, 6, 0, yr + 3.4, 0, C.gold);             // spire
  for (let k = 0; k < 4; k++) {                                   // tiny corner horns
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    P.horn(Math.sin(a) * (tr + 0.9), yr + 0.55, Math.cos(a) * (tr + 0.9), C.tileDk);
  }
}

export { motCot, khueVanCac, doanMon, gaHaNoi, phuChuTich, quanThanh, metropole, baoTangLS };