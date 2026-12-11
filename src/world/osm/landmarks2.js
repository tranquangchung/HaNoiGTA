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
  stone: 0xa59f90, stoneDk: 0x77726a, granite: 0xaaa69c, plaster: 0xc9bd98,
  tile: 0x5b4e44, tileDk: 0x463c35, slate: 0x4c5056,
  red: 0xb02a1e, redDk: 0x7a1c14, gold: 0xd9a441,
  wood: 0x8a4a32, woodDk: 0x6b3826, lacquer: 0xb02a1e,
  white: 0xe9e4d6, cream: 0xe2d3a3, yellow: 0xe8c24a, ochre: 0xc9a65a,
  dark: 0x1d1a17, glass: 0x2c3a44, green: 0x2e4a3a, water: 0x3f7d6e,
  brick: 0x9c5038, grey: 0x8f8b82, leaf: 0x4f8a3c,
};

// ======================= models (local, front = +z) =======================

// Chùa Một Cột: 3x3 m wooden pagoda on one stone pillar, in a square
// lotus pond with stone rim and front stairs
function motCot(P, W, D) {
  // lotus pond: stone rim, jade water, front steps
  P.box(W, 0.45, 0.6, 0, 0, D / 2 - 0.3, C.stone);            // rim front…
  P.box(W, 0.45, 0.6, 0, 0, -D / 2 + 0.3, C.stone);           // …back…
  P.box(0.6, 0.45, D - 1.2, -W / 2 + 0.3, 0, 0, C.stone);     // …sides
  P.box(0.6, 0.45, D - 1.2, W / 2 - 0.3, 0, 0, C.stone);
  P.box(W - 1.2, 0.2, D - 1.2, 0, 0.06, 0, C.water);          // pond water
  for (let i = 0; i < 3; i++)                                  // front stairs
    P.box(2.4 - i * 0.3, 0.16, 0.5, 0, 0.02 + i * 0.15, D / 2 + 0.6 - i * 0.45, C.stoneDk);
  // the single pillar
  P.cyl(0.58, 0.66, 4.1, 12, 0, 0.2, 0, C.granite);
  P.box(3.7, 0.3, 3.7, 0, 4.3, 0, C.stoneDk);                 // platform on pillar
  P.box(3.9, 0.14, 3.9, 0, 4.6, 0, C.stone);
  // square wooden pagoda, red-brown wood
  const y0 = 4.74;
  P.box(3.0, 2.3, 3.0, 0, y0, 0, C.wood);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])          // corner posts
    P.box(0.26, 2.3, 0.26, sx * 1.5, y0, sz * 1.5, C.woodDk);
  P.arch(0.9, 1.7, 0, y0 + 0.15, 1.52);                        // dark doorway front
  P.box(0.8, 0.9, 0.1, -0.9, y0 + 0.8, 1.52, C.dark);          // lattice windows
  P.box(0.8, 0.9, 0.1, 0.9, y0 + 0.8, 1.52, C.dark);
  P.box(0.1, 0.9, 0.8, 1.52, y0 + 0.8, 0, C.dark);             // side windows
  P.box(0.1, 0.9, 0.8, -1.52, y0 + 0.8, 0, C.dark);
  P.box(3.4, 0.3, 3.4, 0, y0 + 2.3, 0, C.woodDk);              // eave beam
  // curved dark tile roof: flared lower eave + upper cone + horns
  const yr = y0 + 2.6;
  P.hip(5.6, 5.6, 0.75, 0, yr, 0, C.tileDk);
  P.hip(3.4, 3.4, 1.35, 0, yr + 0.55, 0, C.tile);
  P.cyl(0.12, 0.3, 0.7, 8, 0, yr + 1.8, 0, C.tileDk);          // ridge cap
  P.cyl(0.03, 0.1, 0.55, 6, 0, yr + 2.4, 0, C.gold);           // finial
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * 2.6, yr + 0.35, sz * 2.6, C.tileDk);            // upturned corners
}

// Khuê Văn Các: two-storey square pavilion, brick pillars below, red wood
// storey with round 'sun' windows, double tile roof with horns
function khueVanCac(P, W, D) {
  P.box(W + 0.8, 0.7, D + 0.8, 0, 0, 0, C.stone);              // stone base
  P.box(W + 0.3, 0.18, D + 0.3, 0, 0.7, 0, C.stoneDk);
  const y1 = 0.88;
  P.box(W - 0.6, 3.1, D - 0.6, 0, y1, 0, 0xcfc9ba);             // solid grey-stone gate mass
  for (const s of [1, -1]) for (const k of [-1, 1]) {           // carved relief panels
    P.box(1.5, 2.0, 0.08, k * W * 0.26, y1 + 0.5, s * (D / 2 - 0.26), 0xbdb7a8);
    P.box(0.08, 2.0, 1.5, s * (W / 2 - 0.26), y1 + 0.5, k * D * 0.26, 0xbdb7a8);
  }
  for (const s of [1, -1]) P.arch(2.3, 2.7, 0, y1, s * (D / 2 - 0.26), 0x2a2824);
  P.box(W + 0.5, 0.55, D + 0.5, 0, y1 + 3.1, 0, C.stone);       // lintel band
  // upper storey: red wood
  const y2 = y1 + 3.65;
  P.box(W - 1.7, 3.0, D - 1.7, 0, y2, 0, C.red);
  P.box(W - 1.5, 0.35, D - 1.5, 0, y2, 0, C.redDk);             // skirt beam
  // one big openwork moon-window per face (photo): framed disc + red lattice
  const zf = (D - 1.7) / 2 + 0.04, xf = (W - 1.7) / 2 + 0.04, ym = y2 + 1.6;
  for (const s of [1, -1]) {
    const a = P.cyl(1.2, 1.2, 0.1, 16, 0, 0, 0, C.white);
    a.rotateX(Math.PI / 2); a.translate(0, ym, s * zf);
    const b = P.cyl(1.0, 1.0, 0.12, 16, 0, 0, 0, 0x7a1c14);
    b.rotateX(Math.PI / 2); b.translate(0, ym, s * zf);
    const c = P.cyl(0.82, 0.82, 0.14, 16, 0, 0, 0, 0xe9e4d6);
    c.rotateX(Math.PI / 2); c.translate(0, ym, s * zf);
    for (const bar of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
      const g = P.box(0.1, 1.64, 0.1, 0, 0, 0, 0x7a1c14);
      g.rotateZ(bar); g.translate(0, ym, s * zf);
    }
  }
  for (const s of [1, -1]) {
    const a = P.cyl(1.2, 1.2, 0.1, 16, 0, 0, 0, C.white);
    a.rotateX(Math.PI / 2); a.rotateY(Math.PI / 2); a.translate(s * xf, ym, 0);
    const b = P.cyl(1.0, 1.0, 0.12, 16, 0, 0, 0, 0x7a1c14);
    b.rotateX(Math.PI / 2); b.rotateY(Math.PI / 2); b.translate(s * xf, ym, 0);
    const c = P.cyl(0.82, 0.82, 0.14, 16, 0, 0, 0, 0xe9e4d6);
    c.rotateX(Math.PI / 2); c.rotateY(Math.PI / 2); c.translate(s * xf, ym, 0);
    for (const bar of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
      const g = P.box(0.1, 1.64, 0.1, 0, 0, 0, 0x7a1c14);
      g.rotateZ(bar); g.rotateY(Math.PI / 2); g.translate(s * xf, ym, 0);
    }
  }
  // double tile roof with upturned horns
  const y3 = y2 + 3.0;
  P.box(W - 1.3, 0.4, D - 1.3, 0, y3, 0, C.redDk);              // top beam
  P.hip(W + 1.1, D + 1.1, 0.95, 0, y3 + 0.4, 0, C.tileDk);
  P.hip(W - 2.2, D - 2.2, 1.5, 0, y3 + 1.1, 0, C.tile);
  P.cyl(0.1, 0.26, 0.8, 8, 0, y3 + 2.5, 0, C.tileDk);
  P.cyl(0.03, 0.1, 0.5, 6, 0, y3 + 3.2, 0, C.gold);             // gold finial
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * (W / 2 + 0.3), y3 + 0.8, sz * (D / 2 + 0.3), C.tileDk);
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

// Phủ Chủ tịch: 3-storey bright yellow French palace, white columns and
// window trims, central projecting pavilion with pediment, grey slate
// mansard roof and a small dome
function phuChuTich(P, W, D) {
  // Chairman's palace per photo: grey stone base, 3 cream floors of ribbon
  // glass between piers with oval-lattice screens, flat roof with palm row,
  // recessed central pavilion under a thin canopy, fountain lawn in front.
  const CR = 0xe6dfcd, WH = 0xf2ede0, GL = 0x4a5258, ST = 0x8d8a80;
  P.box(W, 2.8, D, 0, 0, 0, ST);                                 // rusticated stone base
  P.box(W - 2.4, 1.5, 0.2, 0, 0.6, D / 2 + 0.03, 0x33383b);      // recessed loggia band
  for (let k = 0; k < 8; k++) P.box(1.0, 1.1, 0.16, -W / 2 + 2.4 + k * (W - 4.8) / 7, 0.9, D / 2 + 0.05, GL);
  P.box(W, 10.0, D, 0, 2.8, 0, CR);                              // cream slab, 3 floors
  const zf = D / 2 + 0.04;
  for (let f = 0; f < 3; f++) {
    const y = 3.5 + f * 3.2;
    P.box(W - 1.4, 1.6, 0.14, 0, y, zf, GL);                     // ribbon glazing
    P.box(W + 0.2, 0.4, D + 0.2, 0, y + 1.6, 0, WH);             // spandrel band
    P.box(W + 0.2, 0.4, D + 0.2, 0, y - 0.8, 0, WH);
  }
  for (let i = 0; i <= 12; i++) {                                // piers + oval lattice screens
    const x = -W / 2 + i * W / 12;
    P.box(1.05, 9.9, 0.34, x, 2.8, zf + 0.06, CR);
    for (let f = 0; f < 3; f++) for (const dy of [-0.55, 0.55])
      P.ico(0.3, x, 3.5 + f * 3.2 + dy, zf + 0.2, 0x5c6167, 1, 1.7, 0.35);
  }
  P.box(W + 0.6, 0.8, D + 0.6, 0, 12.8, 0, WH);                  // parapet band
  for (let i = 0; i < 9; i++) {                                  // roof-top palm row
    const x = -W / 2 + 2 + i * (W - 4) / 8;
    P.cyl(0.07, 0.1, 1.1, 6, x, 13.6, D / 2 - 0.7, 0x7a6a4e);
    P.ico(0.55, x, 14.8, D / 2 - 0.7, 0x4c7a3a, 1.3, 0.7, 1.3);
  }
  const pw = W * 0.26;
  P.box(pw, 2.4, D * 0.55, 0, 13.6, -D * 0.08, 0xd9d2c0);        // recessed pavilion
  P.box(pw - 1.2, 1.3, 0.16, 0, 14.2, -D * 0.08 + D * 0.275 + 0.03, GL);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])            // canopy columns
    P.cyl(0.12, 0.14, 2.6, 6, sx * pw * 0.42, 13.6, -D * 0.08 + sz * D * 0.3, WH);
  P.box(pw * 1.35, 0.35, D * 0.72, 0, 16.2, -D * 0.08, WH);      // thin flat canopy
  P.cyl(0.05, 0.06, 2.2, 6, 0, 16.55, -D * 0.08, 0xb9b4a6);      // flag mast
  P.box(1.1, 0.7, 0.06, 0.55, 18.3, -D * 0.08, 0xd8261c);        // flag
  // forecourt set: lawn, fountain, conical topiary, hedge, flag poles
  P.box(W * 1.25, 0.12, 16, 0, -0.06, D / 2 + 10, 0x6f9e4a);
  P.cyl(2.6, 2.9, 0.6, 12, 0, 0, D / 2 + 9, 0x9aa0a6);
  P.cyl(2.2, 2.2, 0.25, 12, 0, 0.5, D / 2 + 9, 0x7fb6c4);
  P.cyl(0.1, 0.16, 4.5, 6, 0, 0.6, D / 2 + 9, 0xdfe8ea);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++)
    P.cyl(0.03, 0.75, 1.7, 8, s * (5 + k * 4.5), 0, D / 2 + 14.5, 0x3f6d33);
  P.box(W * 0.55, 0.8, 0.6, 0, 0, D / 2 + 17, 0x3f6d33);
  for (const s of [-1, 1]) { P.cyl(0.07, 0.09, 5.5, 6, s * W * 0.42, 0, D / 2 + 4, 0xb9b4a6); P.box(0.9, 0.6, 0.05, s * W * 0.42 + 0.45, 5.2, D / 2 + 4, 0xd8261c); }
}

// Quan thanh (Vietnamese temple): 3-arch tam quan gate at front, courtyard,
// main hall with heavy curved dark tile roof, red columns, yellow walls
function quanThanh(P, W, D) {
  // courtyard wall with tile coping, gate gap in front
  const gw = Math.min(9, W * 0.36), wy = 2.3;
  for (const s of [-1, 1]) {
    const segW = (W - gw) / 2;
    P.box(segW, wy, 0.5, s * (gw / 2 + segW / 2), 0, D / 2 - 0.25, C.yellow);
    P.box(segW + 0.2, 0.3, 0.9, s * (gw / 2 + segW / 2), wy, D / 2 - 0.25, C.tileDk);
    P.box(0.5, wy, D - 1, s * (W / 2 - 0.25), 0, 0, C.yellow);   // side walls
    P.box(0.9, 0.3, D - 0.6, s * (W / 2 - 0.25), wy, 0, C.tileDk);
  }
  P.box(W, wy, 0.5, 0, 0, -D / 2 + 0.25, C.yellow);              // back wall
  P.box(W + 0.2, 0.3, 0.9, 0, wy, -D / 2 + 0.25, C.tileDk);
  // tam quan: 3-arch gate house
  const gz = D / 2 - 1.3, gh = 4.4;
  P.box(gw, gh, 2.6, 0, 0, gz, C.yellow);
  P.arch(1.9, 3.3, 0, 0, gz + 1.33);
  P.arch(1.25, 2.7, -gw * 0.3, 0, gz + 1.33);
  P.arch(1.25, 2.7, gw * 0.3, 0, gz + 1.33);
  P.arch(1.9, 3.3, 0, 0, gz - 1.33);
  P.box(gw + 0.5, 0.4, 3.0, 0, gh, gz, C.redDk);
  P.hip(gw + 2.0, 4.2, 1.5, 0, gh + 0.4, gz, C.tileDk);          // gate roof
  P.box(gw * 0.5, 0.26, 0.45, 0, gh + 1.8, gz, C.tile);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * (gw / 2 + 0.8), gh + 0.7, gz + sz * 1.9, C.tileDk);
  // main hall at the back: platform, yellow walls, red columns, heavy roof
  const hw = W * 0.56, hd = D * 0.36, hz = -D * 0.2;
  P.box(hw + 1.6, 0.85, hd + 1.6, 0, 0, hz, C.stone);
  P.box(hw, 4.4, hd, 0, 0.85, hz, C.yellow);
  for (let k = 0; k < 6; k++) {
    const x = (k - 2.5) * (hw / 6.2);
    P.cyl(0.28, 0.32, 4.4, 8, x, 0.85, hz + hd / 2 + 0.35, C.red);
  }
  P.arch(1.6, 3.0, 0, 0.85, hz + hd / 2 + 0.04);                 // dark doorway
  P.box(hw + 0.4, 0.4, hd + 0.4, 0, 5.25, hz, C.redDk);
  const yr = 5.65;                                               // curved roof: two hips
  P.hip(hw + 2.6, hd + 2.8, 1.05, 0, yr, hz, C.tileDk);
  P.hip(hw + 0.6, hd + 0.8, 1.5, 0, yr + 0.85, hz, C.tile);
  P.box(hw * 0.55, 0.3, 0.5, 0, yr + 2.25, hz, C.tileDk);        // ridge
  P.cyl(0.05, 0.14, 0.6, 6, 0, yr + 2.5, hz, C.gold);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * (hw / 2 + 1.1), yr + 0.45, hz + sz * (hd / 2 + 1.2), C.tileDk);
}

// Metropole: 4-storey white French colonial hotel, dark GREEN shutter rows,
// slate roof, iron awning over the entrance
function metropole(P, W, D) {
  const h = 15.6;
  P.box(W + 0.4, 1.0, D + 0.4, 0, 0, 0, C.grey);                // rusticated base
  P.box(W, h, D, 0, 1.0, 0, 0xf1ede2);                          // white block
  for (let f = 1; f < 4; f++)                                    // floor bands
    P.box(W + 0.2, 0.22, D + 0.2, 0, 1.0 + f * 3.6, 0, C.white);
  // dark green shutters: 4 floors x 7 bays front, 4 x 2 each side
  const zf = D / 2 + 0.06, xf = W / 2 + 0.06;
  for (let f = 0; f < 4; f++) for (let k = 0; k < 7; k++) {
    const x = (k - 3) * (W / 7.6), y = 2.0 + f * 3.6;
    P.box(1.05, 1.75, 0.16, x, y, zf, C.green);
    P.box(1.25, 0.14, 0.22, x, y + 1.75, zf + 0.02, C.white);
    if (f === 0 && k === 3) continue;                            // entrance bay
  }
  for (const s of [-1, 1]) for (let f = 0; f < 4; f++) for (let k = 0; k < 2; k++) {
    const z = (k - 0.5) * (D / 2.6), y = 2.0 + f * 3.6;
    P.box(0.16, 1.75, 1.05, s * xf, y, z, C.green);
  }
  // slate mansard roof + dormers
  P.box(W + 0.5, 0.4, D + 0.5, 0, h + 1.0, 0, C.white);
  P.hip(W + 0.9, D + 0.9, 2.1, 0, h + 1.4, 0, C.slate);
  for (let k = 0; k < 4; k++) {
    const x = (k - 1.5) * (W / 4.6);
    P.box(1.1, 1.0, 0.5, x, h + 1.6, D / 2 - 0.4, C.white);      // dormer
    P.box(0.7, 0.7, 0.2, x, h + 1.75, D / 2 - 0.1, C.glass);
  }
  // entrance: dark doorway + iron awning on slender posts
  P.arch(2.5, 3.3, 0, 1.0, zf + 0.02);
  P.box(6.4, 0.14, 2.6, 0, 4.3, D / 2 + 1.3, C.dark);
  P.box(6.6, 0.3, 0.2, 0, 4.44, D / 2 + 2.5, C.dark);            // valance
  for (const s of [-1, 1]) {
    P.cyl(0.07, 0.07, 3.3, 6, s * 2.9, 1.0, D / 2 + 2.4, C.dark);
    P.cyl(0.07, 0.07, 3.3, 6, s * 2.9, 1.0, D / 2 + 0.3, C.dark);
  }
  P.box(3.0, 0.5, 0.9, 0, 0.2, D / 2 + 0.7, C.stoneDk);          // step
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