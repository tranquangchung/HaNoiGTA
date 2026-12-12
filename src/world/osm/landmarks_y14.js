// Y14 (WAVE 7): three small fixes around the Trang Tien / Post Office /
// Ly Thai To garden cluster, all merged into the caller's vertex-coloured
// bucket S (+0 draw calls, deterministic, no rng):
//  1. y14RoofCap - the postOffice and trangTienPlaza bodies end in a flat
//     blank white roof cap (see stock cu/ct-58 and cu/ct-05, top views).
//     Adds a parapet ring, a darker roof deck tone and rooftop plant
//     (stair bulkhead, mech boxes, vents) so the slab reads built from above.
//  2. y14Garden - the Lu Thai To flower garden is only a flat landuse-green
//     polygon in the current scene (index.js GREEN_COL). The tile POI
//     "TNGo - Vuon hoa Ly Thai To" (t_0_0, x=217.7 z=173.1) anchors a real
//     garden: paved surround, lawn field, six hedged flower beds, crossing
//     paths and four corner trees.
// Heights are the builders' own constants: postOffice cap top 17.6,
// trangTienPlaza roof cornice top 21.5 (landmarks.js).

const Y14 = {
  deck: 0x8a8478, parapet: 0xd8d2c4, plant: 0xe8e2d2, dark: 0x5d5148,
  pave: 0xb0aa9c, lawn: 0x4f8a3c, hedge: 0x3f7a35, flower: 0xb02a1e,
  flowerB: 0xd9a441, trunk: 0x5a4330, leaf: 0x4f8a3c, path: 0xcac4b4,
};

function y14RoofCap(S, T, fr, kind) {
  const gs = [];
  const put = (g, hex) => gs.push([g, hex]);
  const box = (w, h, d, x, y, z, hex) => {
    const g = new T.BoxGeometry(w, h, d);
    g.translate(x, y + h / 2, z);
    put(g, hex);
  };
  const post = kind === 'post';
  const W = fr.W + (post ? 0.4 : 0.6), D = fr.D + (post ? 0.4 : 0.6);
  const y = post ? 17.6 : 25.8; // WL01: ttp body raised 21.5→25.8 (4 window rows)
  box(W - 2, 0.12, D - 2, 0, y, 0, Y14.deck);                       // roof deck
  box(W, 0.8, 0.28, 0, y, D / 2 - 0.14, Y14.parapet);               // parapet ring
  box(W, 0.8, 0.28, 0, y, -D / 2 + 0.14, Y14.parapet);
  box(0.28, 0.8, D - 0.56, W / 2 - 0.14, y, 0, Y14.parapet);
  box(0.28, 0.8, D - 0.56, -W / 2 + 0.14, y, 0, Y14.parapet);
  if (post) {
    box(4, 1.8, 2.6, -fr.W * 0.25, y + 0.12, 0, Y14.plant);         // mech block
    box(3, 1.4, 2.2, fr.W * 0.2, y + 0.12, fr.D * 0.15, Y14.plant);
    box(3.4, 2.6, 2.6, fr.W * 0.32, y + 0.12, -fr.D * 0.2, Y14.plant);
    box(3.6, 0.24, 2.8, fr.W * 0.32, y + 2.72, -fr.D * 0.2, Y14.dark);
  } else {
    box(7, 2.2, 4, 0, y + 0.12, -fr.D * 0.15, Y14.plant);           // plant room
    box(1.2, 0.9, 1.2, fr.W * 0.3, y + 0.12, fr.D * 0.2, Y14.dark); // vents
    box(1.2, 0.9, 1.2, -fr.W * 0.3, y + 0.12, fr.D * 0.2, Y14.dark);
  }
  for (const [g, hex] of gs) {
    g.rotateY(fr.ry);
    g.translate(fr.x, 0, fr.z);
    S.add(g, hex);
    g.dispose();
  }
  return gs.length;
}

function y14Garden(S, T) {
  const cx = 217.7, cz = 173.1; // POI t_0_0 "TNGo - Vuon hoa Ly Thai To"
  const gs = [];
  const put = (g, hex) => gs.push([g, hex]);
  const box = (w, h, d, x, y, z, hex) => {
    const g = new T.BoxGeometry(w, h, d);
    g.translate(cx + x, y + h / 2, cz + z);
    put(g, hex);
  };
  box(44, 0.12, 30, 0, 0, 0, Y14.pave);                            // paved surround
  box(40, 0.16, 26, 0, 0, 0, Y14.lawn);                            // lawn field
  let fi = 0;
  for (const bx of [-13, 0, 13]) for (const bz of [-7, 7]) {       // hedged flower beds
    box(10.6, 0.45, 5.6, bx, 0.16, bz, Y14.hedge);
    box(9.8, 0.5, 4.8, bx, 0.16, bz, fi++ % 2 ? Y14.flower : Y14.flowerB);
  }
  box(3, 0.14, 26, 0, 0.16, 0, Y14.path);                          // crossing paths
  box(40, 0.14, 3, 0, 0.16, 0, Y14.path);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {            // corner trees
    const x = sx * 19, z = sz * 12;
    const t = new T.CylinderGeometry(0.26, 0.46, 4.0, 6);
    t.translate(cx + x, 2.4, cz + z); put(t, Y14.trunk);
    for (const [dx, dy, dz, r] of [[0, 4.9, 0, 2.3], [1.4, 4.2, 0.8, 1.7], [-1.3, 4.4, -0.8, 1.8]]) {
      const g = new T.IcosahedronGeometry(r, 0);
      g.scale(1.15, 0.85, 1.15);
      g.translate(cx + x + dx, 0.5 + dy, cz + z + dz); put(g, Y14.leaf);
    }
  }
  for (const [g, hex] of gs) {
    S.add(g, hex);
    g.dispose();
  }
  return gs.length;
}

export { y14RoofCap, y14Garden };