// van_mieu_mon.js — PW04 (WAVE 26) gate module; GG06 (WAVE 66, P3) REDO from
// real photos: stock/anh_goc/GG/02,03,04.jpg + stock/thamkhao/van-mieu-mon/2,3.jpg
// (PHIẾU ĐỐI CHIẾU /tmp/gg06/PHIEU_GG06.md). Supersedes the landmarks.js vanMieuMon
// block (disabled there with the oqc precedent); this module owns the gate + forecourt.
// Anchor: landmarks.json items.vanMieuMon ring (OSM-derived) south end (-1765.5, 128.7),
// campus axis north-south -> ry=0, FRONT=+Z (south, street side). GG06 changes vs PW04:
//  G1 lower storey raised to 3.8 m; centre arch = OPEN passage 3.0x2.9 (photo 04:
//     no door leaves in the centre), lim-wood doors painted red in the flanking
//     arches + wing fronts (photo 04: red round-top leaves).
//  G2 frieze row above the doors: centre dark plaque board (canvas face
//     "VĂN MIẾU MÔN" / back "THIẾN VINH", wording verbatim from THAM_VAN) + framed
//     relief panels at +-2.6 / +-3.8 (photo 04).
//  G3 vertical couplet boards (white ground, dark rim) on the two front pilasters
//     flanking the arch (photo 04 + crop): characters NOT legible at source
//     resolution -> blank board, reported as gap, nothing invented.
//  G4 upper storey 2.0 m: centre open arch + white openwork railings at the sides
//     (photo 04 lattice balustrade), relief band/cornice on top.
//  G5 ridge-end ornaments = weathered stone dragon scrolls (thamkhao/3.jpg),
//     replacing the PW04 cones; GG01's pilaster dragon reliefs REMOVED (photo 04
//     shows plain pilasters carrying the couplet boards; the reliefs belong to
//     Khuê Văn Các pillars — see PHIẾU finding 1).
//  G6 forecourt: hedge rows flanking the brick path + stone lanterns (đèn đá)
//     (photo 04); brick base band + weathering patches on the walls (photo 02).
//  R1-R4 (MO_TA.md GG/ arrived 12/12 13:3x, photo 011.jpg 10/10 = canonical
//     front): facade +-3.0 = square lattice panels not doors; bronze bell hung
//     in centre upper arch; plaque restyled weathered stone + grey chars;
//     flame-pearl crest at ridge centre. All merged geometry -> still +0 draws.
// Draw budget: one merged vertex-colour mesh (+0) + 2 canvas plaque faces
// (= 3 draws, unchanged vs PW04; limit +15). Never throws.
export const META = {
  id: 'van_mieu_mon', name: 'Văn Miếu Môn',
  x: -1765.5, z: 128.7, ry: 0,
  width: 10, depth: 10, height: 9.0, colH: 9.0,
};

// palette from PHIẾU: weathered grey stone + white-grey plaster + red lacquer
const C = {
  stg: 0xb9b3a4, stgDk: 0x8d877b, pl: 0xd3ccb8, plDk: 0xb5ae9c,
  brick: 0x8a5a40, brickDk: 0x6f4632, tile: 0x7d4a38, tileDk: 0x5a3628,  // GY05-RC terracotta weathered tile (GG/011,02)
  wood: 0x6e3b24, woodDk: 0x4a2717, red: 0x9c2418, redDk: 0x7a1c12,
  board: 0xe6e1d5, dark: 0x1d1a17, gold: 0xd9a441, grass: 0x5f8a43, bronze: 0x6b5a38,
  leaf: 0x3f7a35, leafDk: 0x2f6a2e, trunk: 0x5a4330, stone: 0xa59f90,
  pot: 0x9c5038, bulb: 0xffd9a0, iron: 0x2b2b2e, flower: 0xc4486a,
  niche: 0x6f685c, brickPath: 0xa8543c,   // GY05-RC wet fired-brick path (GG/04,011)
};
// GY05 re-cut (WAVE 71, fp6): phase-2 leftovers GG06 did not cover —
//  terracotta weathered roof hex + darker tileDk (GG/011,02 roof surface),
//  gold openwork band at the centre-arch crown on both faces (GG/011,04),
//  wet red-brick tone for the street path strip (GG/04,011 foreground),
//  clipped hedge/bush accents on the lawn plots (GG/04,016,023).
// NOT duplicated (GG06 already realised from the same photos): couplet
//  boards G3, upper white railings G4, bronze bell R2, path hedges + stone
//  lanterns G6, ridge dragons G5 + flame pearl R4, inner red doors G1;
//  black iron lamps kept per GG/011 (GY05 grey-lamp relight reverted).

function makeP(T) {
  const list = [];
  return {
    list,
    put(g, hex) { list.push([g, hex]); return g; },
    box(w, h, d, x, y, z, hex, ry = 0) {
      const g = new T.BoxGeometry(w, h, d);
      if (ry) g.rotateY(ry);
      g.translate(x, y + h / 2, z);
      return this.put(g, hex);
    },
    cyl(rt, rb, h, seg, x, y, z, hex) {
      const g = new T.CylinderGeometry(rt, rb, h, seg);
      g.translate(x, y + h / 2, z);
      return this.put(g, hex);
    },
    ico(r, x, y, z, hex, sx = 1, sy = 1, sz = 1) {
      const g = new T.IcosahedronGeometry(r, 1);
      g.scale(sx, sy, sz);
      g.translate(x, y, z);
      return this.put(g, hex);
    },
    // dark arched opening on the face z=zf (normal +-z)
    arch(w, h, x, y, zf, hex) {
      const s = new T.Shape();
      s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2);
      s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
      s.lineTo(-w / 2, 0);
      const g = new T.ShapeGeometry(s, 5);
      if (zf < 0) g.rotateY(Math.PI);
      g.translate(x, y, zf);
      return this.put(g, hex);
    },
    // curved roof slab: profile in (span z, rise y), extruded along x
    roof(S, H, L, y0, hex, up) {
      const s = new T.Shape();
      const ys = (t) => {
        const a = Math.abs(t) / (S / 2);
        let y = H * Math.pow(a, 1.7);
        if (a > 0.86) y += up * Math.pow((a - 0.86) / 0.14, 2);
        return y;
      };
      s.moveTo(-S / 2, ys(-1));
      for (const t of [-0.86, -0.5, 0, 0.5, 0.86, 1]) s.lineTo(t * S / 2, ys(t));
      s.lineTo(S / 2, -0.18); s.lineTo(-S / 2, -0.18); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: L, bevelEnabled: false });
      g.rotateY(Math.PI / 2);
      g.translate(-L / 2, y0, 0);
      return this.put(g, hex);
    },
  };
}

// broad flat-canopy street tree (S4): trunk + 3 wide flattened crowns
function tree(P, x, z, s) {
  P.cyl(0.2 * s, 0.3 * s, 3.2 * s, 6, x, 0.1, z, C.trunk);
  P.ico(2.0 * s, x, 4.5 * s, z, C.leaf, 1.5, 0.6, 1.5);
  P.ico(1.4 * s, x + 1.2 * s, 3.9 * s, z + 0.5 * s, C.leafDk, 1.4, 0.62, 1.4);
  P.ico(1.3 * s, x - 1.0 * s, 4.1 * s, z - 0.7 * s, C.leaf, 1.4, 0.6, 1.4);
}
// stylised black lamp (S5): pole + double arm + warm bulbs + cap
function lamp(P, x, z) {
  P.cyl(0.07, 0.12, 3.3, 6, x, 0, z, C.iron);
  P.box(1.1, 0.07, 0.07, x, 3.0, z, C.iron);
  for (const s of [-1, 1]) {
    P.ico(0.15, x + s * 0.5, 3.12, z, C.bulb);
    P.cyl(0.02, 0.1, 0.16, 5, x + s * 0.5, 3.2, z, C.iron);
  }
  P.cyl(0.0, 0.14, 0.3, 6, x, 3.3, z, C.iron);
}
// potted shrub (S5)
function pot(P, x, z) {
  P.cyl(0.26, 0.32, 0.46, 8, x, 0, z, C.pot);
  P.ico(0.42, x, 0.72, z, C.leafDk, 1.2, 0.9, 1.2);
}
// G1 red-lacquer lim-wood round-top leaf filling an arch opening (face +s*z)
function redDoor(P, cx, cz, s, aw, ah) {
  const zf = cz + s * 0.02;
  P.arch(aw + 0.16, ah + 0.14, cx, 0.6, zf, C.redDk);              // frame reveal
  P.arch(aw, ah, cx, 0.7, zf, C.red);                              // leaf
  for (const by of [1.1, 1.7, 2.3])
    if (by < 0.7 + ah - 0.25) P.box(aw - 0.14, 0.05, 0.02, cx, by, zf + s * 0.03, C.redDk);
  P.box(aw * 0.5 - 0.06, ah - 0.9, 0.02, cx - aw * 0.25, 1.0, zf + s * 0.03, C.redDk);
  P.box(aw * 0.5 - 0.06, ah - 0.9, 0.02, cx + aw * 0.25, 1.0, zf + s * 0.03, C.redDk);
  P.cyl(0.05, 0.05, 0.08, 6, cx, 1.5, zf + s * 0.07, C.gold);      // ring boss
  P.box(aw + 0.34, 0.14, 0.2, cx, 0.6, zf, C.stgDk);               // sill
}
// G4 white openwork railing panel (upper storey sides), face normal +s*z
function rail(P, cx, cz, s) {
  const zf = cz + s * 0.02;
  P.box(1.6, 0.12, 0.14, cx, 4.78, zf, C.pl);
  P.box(1.7, 0.1, 0.16, cx, 5.78, zf, C.pl);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++)
    P.box(0.36, 0.34, 0.1, cx - 0.5 + i * 0.5, 4.95 + j * 0.42, zf, C.niche);
  for (const k of [-1, 0, 1]) P.box(0.09, 0.95, 0.12, cx + k * 0.55, 4.8, zf, C.pl);
}
// openwork stone panel on a wing wall (S3)
function openwork(P, cx, cz) {
  P.box(2.2, 1.5, 0.34, cx, 0.75, cz, C.stgDk);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++)
    P.box(0.5, 0.5, 0.42, cx - 0.7 + i * 0.7, 0.85 + j * 0.62, cz, C.dark);
  P.box(2.4, 0.12, 0.44, cx, 2.25, cz, C.stgDk);
}
// G6 stone lantern (đèn đá): base + shaft + light box + pyramidal cap
function stoneLantern(P, x, z) {
  P.box(0.55, 0.25, 0.55, x, 0.05, z, C.stone);
  P.cyl(0.09, 0.12, 0.8, 6, x, 0.3, z, C.stgDk);
  P.box(0.5, 0.1, 0.5, x, 1.1, z, C.stone);
  P.box(0.4, 0.42, 0.4, x, 1.2, z, C.stg);
  P.box(0.2, 0.26, 0.44, x, 1.28, z, C.dark);
  P.box(0.44, 0.26, 0.2, x, 1.28, z, C.dark);
  P.cyl(0.0, 0.4, 0.3, 4, x, 1.62, z, C.stgDk);
  P.ico(0.08, x, 1.95, z, C.stone);
}
// G5 weathered stone dragon scroll at a ridge end (thamkhao/3.jpg)
function ridgeEnd(P, s, x) {
  P.box(0.5, 0.34, 0.3, s * (x - 0.1), 8.0, 0, C.tileDk);          // ridge foot
  P.box(0.42, 0.46, 0.26, s * x, 8.2, 0, C.stg);                   // head block
  P.box(0.3, 0.14, 0.22, s * (x + 0.2), 8.14, 0, C.stgDk);         // open jaw
  P.ico(0.2, s * (x - 0.12), 8.62, 0, C.stg, 0.9, 1.4, 0.9);       // crest curl
  P.box(0.12, 0.3, 0.18, s * (x - 0.28), 8.3, 0, C.stgDk);         // neck curl
}
// canvas plaque face (đại tự, S2); null without a DOM (headless-safe)
function plaqueFace(T, text, wM, hM) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 176;
  const c = cv.getContext('2d');
  // photo 011/033: weathered STONE plaque, dark-grey chars (not gold-on-lacquer)
  c.fillStyle = '#b6ae9c'; c.fillRect(0, 0, 512, 176);
  c.strokeStyle = '#8d877b'; c.lineWidth = 7; c.strokeRect(10, 10, 492, 156);
  c.fillStyle = '#3e3931'; c.font = 'bold 78px serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text, 256, 92);
  const tx = new T.CanvasTexture(cv);
  return new T.Mesh(new T.PlaneGeometry(wM, hM), new T.MeshBasicMaterial({ map: tx }));
}

let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const P = makeP(THREE);
    const w = 9, d = 9;                       // gate body footprint (OSM 10x10 blk)
    // ---- courtyard + garden (kept from PW04, S4/S5) ----
    P.box(w + 12, 0.12, d + 10, 0, 0, 1.5, 0xcfc8b8);            // brick paving
    for (const s of [-1, 1]) {                                    // brick ring path
      P.box(0.7, 0.07, d + 9.4, s * (w / 2 + 4.6), 0.12, 1.5, C.brick);
      P.box(w + 9.9, 0.07, 0.7, 0, 0.12, 1.5 + s * (d / 2 + 4.4), C.brick);
    }
    P.box(3.0, 0.09, 5.9, 0, 0.13, 7.7, C.brickPath);               // tile path to street
    for (const [lx, lz] of [[-w / 2 - 2.6, -d / 2 - 2.6], [w / 2 + 2.6, -d / 2 - 2.6], [-w / 2 - 2.6, d / 2 + 3.4], [w / 2 + 2.6, d / 2 + 3.4]]) {
      P.box(3.4, 0.14, 3.0, lx, 0.06, lz, C.grass);              // lawn plots
      P.box(3.7, 0.1, 3.3, lx, 0.02, lz, C.brick);               // bed rim
      P.ico(0.3, lx + 0.9, 0.32, lz + 0.7, C.flower);            // flowers
      P.ico(0.26, lx - 0.8, 0.3, lz - 0.6, C.gold);
      P.box(2.6, 0.5, 0.45, lx, 0.2, lz + 1.15, C.leafDk);       // GY05-RC square-clipped hedge (GG/04,016)
      P.ico(0.42, lx + 0.95, 0.44, lz + 0.1, C.leafDk);          // GY05-RC round-clipped bush (GG/016,023)
    }
    for (const s of [-1, 1]) {                                   // rim wall
      P.box(0.5, 1.1, d + 9.6, s * (w / 2 + 5.6), 0, 1.5, C.brick);
      const zw = 1.5 + s * (d / 2 + 4.9);
      if (s < 0) P.box(w + 11.7, 1.1, 0.5, 0, 0, zw, C.brick);
      else for (const t of [-1, 1])                              // front: gap for the path
        P.box((w + 8.1) / 2, 1.1, 0.5, t * (w + 11.7 + 3.6) / 4, 0, zw, C.brick);
    }
    tree(P, -w / 2 - 3.6, -d / 2 - 3.2, 1.1);
    tree(P, w / 2 + 3.6, -d / 2 - 3.2, 1.0);
    tree(P, -w / 2 - 3.8, d / 2 + 3.6, 1.2);
    tree(P, w / 2 + 3.8, d / 2 + 3.6, 1.15);
    lamp(P, -2.6, 9.5); lamp(P, 2.6, 9.5);
    for (const s of [-1, 1]) {                                   // đá dựng: leaning slabs
      const g = new THREE.BoxGeometry(0.62, 2.1, 0.22);
      g.rotateZ(0.1 * s); g.translate(s * (w / 2 + 4.2), 1.15, -d / 2 - 1.6);
      P.put(g, C.stone);
      P.box(1.0, 0.3, 0.7, s * (w / 2 + 4.2), 0.1, -d / 2 - 1.6, C.stone);
    }
    // G6 trimmed hedges flanking the brick path + stone lanterns (photo 04)
    for (const s of [-1, 1]) {
      P.box(0.55, 0.5, 4.6, s * 2.05, 0.1, 7.4, C.leaf);
      for (const hz of [5.7, 7.4, 9.1]) P.ico(0.3, s * 2.05, 0.62, hz, C.leafDk, 1, 0.7, 1);
      stoneLantern(P, s * 3.6, 9.2);
    }
    // ---- gate body, lower storey y0.6..4.4 (G1: 3.8 m tall per photo 04) ----
    P.box(w + 2, 0.6, d + 2, 0, 0, 0, C.stgDk);                  // stylobate
    P.box(w + 0.14, 0.5, d + 0.14, 0, 0.6, 0, C.brickDk);        // G6 brick base band
    P.box(w, 3.3, d, 0, 1.1, 0, C.stg);                          // plastered wall 1.1..4.4
    P.box(w + 0.5, 0.22, d + 0.5, 0, 4.24, 0, C.plDk);           // string course
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      P.box(0.42, 3.8, 0.42, sx * (w / 2 - 0.2), 0.6, sz * (d / 2 - 0.2), C.stgDk);
      P.box(0.6, 0.18, 0.6, sx * (w / 2 - 0.2), 4.28, sz * (d / 2 - 0.2), C.stgDk);
    }
    // G1 centre arch = OPEN passage 3.0x2.9, both faces, dark reveal (photo 04)
    for (const s of [-1, 1]) {
      P.arch(3.0, 2.9, 0, 0.7, s * (d / 2 + 0.03), C.dark);
      P.box(2.4, 0.55, 0.07, 0, 3.0, s * (d / 2 + 0.06), C.gold);   // GY05-RC gold openwork band at arch crown (GG/011,04)
      P.box(1.1, 0.28, 0.09, 0, 2.95, s * (d / 2 + 0.07), C.dark);  // GY05-RC darker core of the openwork
      P.box(3.3, 0.14, 0.3, 0, 3.62, s * (d / 2 + 0.02), C.stgDk);      // architrave
      // R1 (photo 011 10/10 front): square lattice panels +-3.0, NOT doors —
      // red lim doors only on the side wings (photo 011 wings + 04)
      for (const t of [-1, 1]) {
        const lx = t * 3.0, lz = s * (d / 2 + 0.02);
        P.box(0.84, 0.92, 0.06, lx, 1.43, lz - s * 0.02, C.niche);   // dark inset
        P.box(1.0, 0.08, 0.1, lx, 1.35, lz, C.plDk);
        P.box(1.0, 0.08, 0.1, lx, 2.35, lz, C.plDk);
        P.box(0.08, 1.08, 0.1, lx - 0.46, 1.35, lz, C.plDk);
        P.box(0.08, 1.08, 0.1, lx + 0.46, 1.35, lz, C.plDk);
        for (const k of [-0.21, 0.21]) {                              // hui-van bars
          P.box(0.06, 0.92, 0.08, lx + k, 1.43, lz, C.plDk);
          P.box(0.84, 0.06, 0.08, lx, 1.86 + k, lz, C.plDk);
        }
      }
      // G2 frieze row y3.65..4.2: framed relief panels either side (photo 04)
      for (const t of [-1, 1]) for (const fx of [2.6, 3.8]) {
        P.box(0.9, 0.5, 0.07, t * fx, 3.65, s * (d / 2 + 0.04), C.plDk);
        P.box(0.74, 0.36, 0.08, t * fx, 3.72, s * (d / 2 + 0.05), C.niche);
      }
      // G2 centre plaque board (đại tự) over the arch — canvas face added later
      P.box(2.5, 0.6, 0.13, 0, 3.62, s * (d / 2 + 0.05), C.stgDk);
      P.box(2.66, 0.1, 0.17, 0, 4.18, s * (d / 2 + 0.05), C.stgDk);
      // G3 vertical couplet boards on the front pilasters flanking the arch
      // (photo 04 + crop_lb): white ground + dark rim; text NOT legible at
      // source resolution -> left blank (reported as gap, nothing invented)
      if (s > 0) for (const t of [-1, 1]) {
        P.box(0.5, 2.7, 0.05, t * 1.95, 0.85, d / 2 + 0.03, C.dark);
        P.box(0.4, 2.58, 0.06, t * 1.95, 0.91, d / 2 + 0.05, C.board);
      }
    }
    // G6 weathering patches: peeling plaster (photo 02)
    P.box(1.2, 0.9, 0.06, -3.4, 1.7, d / 2 + 0.02, C.plDk);
    P.box(0.8, 1.3, 0.06, 4.05, 2.4, d / 2 + 0.02, C.plDk);
    P.box(1.0, 0.7, 0.06, -2.0, 2.9, -d / 2 - 0.02, C.plDk);
    // ---- front wings: photo 04 = red door on right wing, lattice panel left ----
    for (const s of [-1, 1]) {
      P.box(3.6, 2.6, 0.8, s * (w / 2 + 1.8), 0.6, d / 2 - 0.4, C.stg);
      P.box(3.7, 0.5, 0.9, s * (w / 2 + 1.8), 0.6, d / 2 - 0.4, C.brickDk);
      P.box(3.8, 0.16, 1.0, s * (w / 2 + 1.8), 3.2, d / 2 - 0.4, C.tileDk);
      if (s > 0) redDoor(P, s * 6.0, d / 2, 1, 1.1, 2.2);
      else openwork(P, s * 7.0, d / 2 + 0.02);
    }
    // ---- upper storey y4.4..6.4, inset (G4; photo 04) ----
    const uw = w - 0.3, ud = d - 0.3;
    P.box(uw, 2.0, ud, 0, 4.4, 0, C.pl);
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      P.box(0.36, 2.0, 0.36, sx * (uw / 2 - 0.18), 4.4, sz * (ud / 2 - 0.18), C.plDk);
    for (const s of [-1, 1]) {
      P.arch(1.4, 1.4, 0, 4.75, s * (ud / 2 + 0.03), C.dark);    // centre open arch
      P.box(1.6, 0.12, 0.2, 0, 6.1, s * (ud / 2 + 0.02), C.plDk); // lintel
      for (const t of [-1, 1]) rail(P, t * 2.55, s * ud / 2, s);  // white fret railings
      P.ico(0.17, -uw / 2 + 0.5, 5.9, s * (ud / 2 + 0.02), C.stgDk);  // corner stud
      P.ico(0.17, uw / 2 - 0.5, 5.9, s * (ud / 2 + 0.02), C.stgDk);
    }
    // R2 (photo 011): bronze bell hung inside the centre upper arch
    P.box(0.12, 0.3, 0.12, 0, 5.85, 0, C.dark);                  // hanger
    P.cyl(0.16, 0.34, 0.75, 10, 0, 5.05, 0, C.bronze);           // flared body
    P.cyl(0.36, 0.36, 0.08, 10, 0, 4.99, 0, C.bronze);           // lip
    P.cyl(0.05, 0.05, 0.22, 6, 0, 4.83, 0, C.dark);              // clapper
    P.box(uw + 0.5, 0.2, ud + 0.5, 0, 6.2, 0, C.plDk);           // cornice
    for (let i = 0; i < 9; i++)                                   // dentil band
      P.box(0.3, 0.14, 0.24, -uw / 2 + 0.35 + i * (uw - 0.7) / 8, 6.0, ud / 2 - 0.02, C.plDk);
    P.box(1.4, 0.6, 0.07, 1.6, 5.0, ud / 2 + 0.03, C.plDk);       // carved panel right
    // ---- curved tile roof, y6.4 ridge ~8.0 (PW04 profile kept; THAM_VAN S1 OK) ----
    P.roof(d + 3.0, 1.6, w + 2.6, 6.4, C.tile, 0.42);
    P.box(w + 2.7, 0.26, 0.6, 0, 7.92, 0, C.tileDk);              // ridge cap
    for (const s of [-1, 1]) ridgeEnd(P, s, w / 2 + 1.1);         // G5 stone dragons
    P.ico(0.24, 0, 8.26, 0, C.stg);                              // R4 flame pearl
    P.cyl(0.0, 0.1, 0.34, 6, 0, 8.4, 0, C.stgDk);                // R4 tip
    P.box(w + 3.0, 0.16, d + 3.0, 0, 6.28, 0, C.tileDk);          // eave fascia
    // ---- steles (kept from WL13) + pots ----
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + 2.6), z = d / 2 + 2.6;
      P.box(1.3, 0.7, 1.3, x, 0.1, z, C.stone);
      P.box(0.85, 1.7, 0.3, x, 0.8, z, C.stgDk);
      P.box(1.05, 0.28, 0.45, x, 2.5, z, C.stone);
      P.box(1.2, 0.14, 0.6, x, 2.78, z, C.tileDk);
    }
    pot(P, -3.2, d / 2 + 1.2); pot(P, 3.2, d / 2 + 1.2);
    pot(P, -w / 2 - 1.6, d / 2 + 4.6); pot(P, w / 2 + 1.6, d / 2 + 4.6);

    // ---- merge into ONE vertex-colour mesh (+0 draws) ----
    const pos = [], nrm = [], col = [], uv = [];
    for (const [g, hex] of P.list) {
      const gi = g.index ? g.toNonIndexed() : g;
      const p = gi.attributes.position, n = gi.attributes.normal, u = gi.attributes.uv;
      const r = ((hex >> 16) & 255) / 255, gg = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i));
        if (n) nrm.push(n.getX(i), n.getY(i), n.getZ(i)); else nrm.push(0, 1, 0);
        col.push(r, gg, b);
        if (u) uv.push(u.getX(i), u.getY(i)); else uv.push(0, 0);
      }
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    let tris = pos.length / 9;
    const group = new THREE.Group();
    group.name = META.id;
    group.add(new THREE.Mesh(geo, (o && o.mats && o.mats.body) || kitMat(THREE)));
    const pf = plaqueFace(THREE, 'VĂN MIẾU MÔN', 2.2, 0.45);
    if (pf) { pf.position.set(0, 3.92, d / 2 + 0.13); group.add(pf); tris += 2; }
    const pb = plaqueFace(THREE, 'THIẾN VINH', 2.2, 0.45);
    if (pb) { pb.position.set(0, 3.92, -d / 2 - 0.13); pb.rotation.y = Math.PI; group.add(pb); tris += 2; }
    return { group, tris };
  } catch (e) { return null; }
}