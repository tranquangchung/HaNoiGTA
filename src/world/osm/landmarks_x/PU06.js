// PU06 — Nhà tù Hỏa Lò (Maison Centrale) consultation rebuild — WAVE 23.
// Base play-v8 READ-ONLY. ADDITIVE overlay only: the base WL17 hoaLo model
// (landmarks.js:1226-1328) stays untouched; nothing here intersects it (every
// offset checked against its exact part list). 0 colliders added (base
// addCol('hoaLo',6) remains). 3 merged meshes => +3 draw calls (cap +6).
// Builds only for tile "-2,0" (footprint x -665.6..-597.9 z 315.9..436.9).
//
// Frame (replicated fitRect+frame, landmarks.js:134-161, over the 18-pt ring
// in assets/osm/landmarks.json items.hoaLo):
//   centre x=-631.753 z=376.407 | W=116.48 (len) D=32.76 (front) | ry=1.2515
//   front=(0.9495,0.3139). Local: origin=centre, +X=len axis, +Z=front(gate), y up.
//   Old wall T=5.0 H=5.5: outer faces x ±58.24 / z ±16.38, inner x ±53.24 / z ±11.38.
//
// Sources (in-repo): stock/thamkhao/nha-tu-hoa-lo/{1.jpg gate close-up,
//   3.jpg POW-camp map "HANOI PRISON HA LO PW CAMP N-43", tu_lieu.txt};
//   assets/osm/landmarks.json items.hoaLo; before shots stock/play-v8/lm-02-*.jpg.
//   tu_lieu.txt: stone perimeter wall + mảnh chai + dây điện áp cao thế; 4 khu
//   A/B/C/D with hành lang + phòng giam; 1896-1899; French "Maison Centrale".
//
// SỬA map (all four addressed, additive-only):
//  1 gate: dark-granite arch frame (jambs+header+arc ring, z 17.42..18.20) in
//    front of the old charcoal arch; 14 voxel letters MAISON CENTRALE on an arc
//    plate (z 19.14..19.30) covering the old hood; formwork mullion grid + dark
//    glass in the 4.2 m opening; dark-stone pier shafts/collars/caps sheathing
//    the old cream piers (±7.2) and hiding their terracotta hips.
//  2 khu: new gabled cell blocks C (x -13.5..-2) & D (x 2..13.5) at z 4.5..10.5
//    — clears old partitions (x>=14.9), SE bldg (x>=21.56), centre path (x±1.1),
//    octagon (r2.4), lawns (x>=13.84) and the in-court service stub
//    (local (-13.9,-2.0)->(-17.2,-3.1), t_-2_0.json); covered corridors
//    (hành lang) E-W z 2.8..4.4 + N-S x ±10.5 linking old blocks A/B to C/D;
//    cell-door rows y 0..1.5 on old block court faces (old windows y 1.6..2.9);
//    zone plates A/B (old gables) + C/D (new blocks).
//  3 wall: grey stone facing 0.10 thick on BOTH faces, y 0..5.5 (stops at the
//    old cornice; pilasters/bands protrude through it); concertina coils on the
//    cornice top (y 6.30, N/S span ±53.2, E/W ±11.2 — clear of corner towers
//    at x>=54.14 / z>=12.28); 4 HV poles h9.5 at (±51.5,±6.0) with crossarms,
//    insulators and 4 wire spans y 8.72 (clear of old trees, lawns, partitions,
//    gables <=6.9, tower hips y>=9.0). Wall height stays 5.5 (real 4.0 —
//    lowering it would edit landmarks.js, forbidden by the WAVE 22 SPEC).
//  4 garden: 6 new trees ((±48.5,±9.0) + (±16.5,8.8)) + 2 hedge runs
//    z 10.58..11.18, x ±(4..20), all inside the wall. Forecourt planting DROPPED:
//    road census of t_-2_0.json shows residential w5.5 + 2 footways + 2 service
//    roads crossing the forecourt — the gate opens straight onto the sidewalk.

const KEY = '-2,0';
const RY = 1.2515, CX = -631.753, CZ = 376.407;

// palette (sRGB; finalize() converts pow 2.2 per Bkt pattern, landmarks.js:31-59)
const STONE = 0x35312a, STONE2 = 0x443f37, WHITE = 0xe9e4d6, MULL = 0x9a9488,
  GLASS = 0x2e3438, FACE = 0x8f897c, COIL = 0x55524b, POLE = 0xb9b3a4,
  INSUL = 0xe8e4da, WIRE = 0x3a3a3a, WALLC = 0xcdb680, ROOF = 0x8a4a33,
  DOOR = 0x4a3a2c, PLATE = 0x2f2a22, POSTC = 0x8a8578, TRUNK = 0x5a4632,
  LEAF = [0x4f7040, 0x567a46, 0x4a6b3a], HEDGE = 0x4a6b3a;

// 3x5 voxel font, rows top->bottom
const FONT = {
  M: ['101', '111', '111', '101', '101'], A: ['010', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'], S: ['011', '100', '010', '001', '110'],
  O: ['010', '101', '101', '101', '010'], N: ['100', '110', '111', '011', '001'],
  C: ['011', '100', '100', '100', '011'], E: ['111', '100', '110', '100', '111'],
  T: ['111', '010', '010', '010', '010'], R: ['110', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'], D: ['110', '101', '101', '101', '110'],
  B: ['110', '101', '110', '101', '110'],
};

// box part: w,h,d centred (x, yBottom+h/2, z) in LOCAL coords
function B(P, THREE, w, h, d, x, yB, z, hex) {
  P.push({ g: new THREE.BoxGeometry(w, h, d).translate(x, yB + h / 2, z), hex });
}

// annular arc segment ring in the XY plane about (0, cy), extruded in z
function arcSeg(P, THREE, rIn, rOut, a0, a1, n, cy, zB, zD, hex) {
  const dl = (a1 - a0) / n, rM = (rIn + rOut) / 2;
  const chord = 2 * rM * Math.sin(dl / 2) * 1.12;
  for (let i = 0; i < n; i++) {
    const t = a0 + (i + 0.5) * dl;
    const g = new THREE.BoxGeometry(chord, rOut - rIn, zD)
      .rotateZ(t - Math.PI / 2)
      .translate(rM * Math.cos(t), cy + rM * Math.sin(t), zB + zD / 2);
    P.push({ g, hex });
  }
}

// one voxel glyph; rotZ rotates the letter about its own centre (arc placement)
function glyph(P, THREE, ch, cx, cy, cz, cell, dep, hex, rotZ) {
  const rows = FONT[ch];
  if (!rows) return 0;
  const s = cell * 0.92;
  let n = 0;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
    if (rows[r][c] !== '1') continue;
    const g = new THREE.BoxGeometry(s, s, dep)
      .translate((c - 1) * cell, (2 - r) * cell, 0)
      .rotateZ(rotZ)
      .translate(cx, cy, cz);
    P.push({ g, hex });
    n++;
  }
  return n;
}

// transform local->world, merge all parts into ONE non-indexed geometry
function finalize(THREE, P) {
  let total = 0;
  const list = [];
  for (const p of P) {
    p.g.rotateY(RY); p.g.translate(CX, 0, CZ);
    const g = p.g.index ? p.g.toNonIndexed() : p.g;
    if (g !== p.g) p.g.dispose();
    list.push({ g, hex: p.hex });
    total += g.attributes.position.count;
  }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3),
    col = new Float32Array(total * 3);
  let o = 0;
  for (const it of list) {
    const n = it.g.attributes.position.count;
    pos.set(it.g.attributes.position.array, o * 3);
    nor.set(it.g.attributes.normal.array, o * 3);
    const r = Math.pow(((it.hex >> 16) & 255) / 255, 2.2),
      gg = Math.pow(((it.hex >> 8) & 255) / 255, 2.2),
      b = Math.pow((it.hex & 255) / 255, 2.2);
    for (let i = 0; i < n; i++) { const k = (o + i) * 3; col[k] = r; col[k + 1] = gg; col[k + 2] = b; }
    o += n;
    it.g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return { geo: out, tris: total / 3 };
}

let MAT = null;
function mkMesh(THREE, geo, name) {
  if (!MAT) MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const m = new THREE.Mesh(geo, MAT);
  m.name = name; m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---- SỬA 1: gate — dark-stone arch frame + MAISON CENTRALE + piers ----
function gate(THREE) {
  const P = [];
  // frame: jambs x ±(2.1..3.95), header, arc ring about opening centre (0, 3.3)
  for (const sx of [-1, 1]) B(P, THREE, 1.85, 7.45, 0.78, sx * 3.025, 0, 17.81, STONE);
  B(P, THREE, 7.9, 0.2, 0.78, 0, 7.25, 17.81, STONE); // covers old arch top y7.4
  arcSeg(P, THREE, 2.1, 3.95, 0, Math.PI, 22, 3.3, 17.42, 0.78, STONE);
  // formwork glazing: dark glass + 5+5 mullion grid (old letters z<=17.56 hidden)
  B(P, THREE, 4.0, 4.9, 0.08, 0, 0.15, 17.58, GLASS);
  for (const mx of [-1.6, -0.8, 0, 0.8, 1.6]) B(P, THREE, 0.08, 4.9, 0.1, mx, 0.15, 17.67, MULL);
  for (const my of [0.95, 1.85, 2.75, 3.65, 4.55]) B(P, THREE, 4.0, 0.08, 0.1, 0, my, 17.67, MULL);
  // arc letter-plate (covers old hood z<=18.83 at y5.9..6.25) + 14 arc letters
  arcSeg(P, THREE, 2.55, 3.5, 0.06, Math.PI - 0.06, 16, 3.3, 18.2, 0.86, STONE2);
  B(P, THREE, 7.0, 1.3, 2.32, 0, 5.65, 17.96, STONE); // hood cover y5.65..6.95
  const TXT = 'MAISON CENTRALE';
  for (let i = 0; i < TXT.length; i++) {
    const th = (163.5 - i * 10.43) * Math.PI / 180;
    glyph(P, THREE, TXT[i], 3.0 * Math.cos(th), 3.3 + 3.0 * Math.sin(th), 19.22, 0.13, 0.16, WHITE, th - Math.PI / 2);
  }
  // dark pier shafts sheathing old cream piers (±7.2, y<=10.2) + collar over hips
  for (const sx of [-1, 1]) {
    B(P, THREE, 2.6, 4.7, 2.4, sx * 7.2, 5.4, 17.3, STONE);
    B(P, THREE, 4.9, 0.5, 5.7, sx * 7.2, 10.1, 15.95, STONE);
    B(P, THREE, 3.5, 0.35, 4.6, sx * 7.2, 10.6, 15.95, STONE2);
    B(P, THREE, 2.3, 0.3, 3.0, sx * 7.2, 10.95, 15.95, STONE2);
  }
  return P;
}

// ---- SỬA 3: perimeter wall — stone facing + concertina coils + HV poles ----
function wall(THREE) {
  const P = [];
  // outer facings (pilasters->16.715, band->16.58, windows->16.51 protrude through)
  for (const sz of [-1, 1]) {
    B(P, THREE, 116.7, 5.5, 0.1, 0, 0, sz * 16.44, FACE);
    B(P, THREE, 106.48, 5.5, 0.1, 0, 0, sz * 11.32, FACE);
  }
  for (const sx of [-1, 1]) {
    B(P, THREE, 0.1, 5.5, 32.76, sx * 58.3, 0, 0, FACE);
    B(P, THREE, 0.1, 5.5, 22.76, sx * 53.18, 0, 0, FACE);
  }
  // concertina coil tori on cornice tops (y 5.96..6.64); 84 x 90 tris
  const coil = new THREE.TorusGeometry(0.3, 0.045, 5, 9).rotateY(Math.PI / 2);
  const coilZ = new THREE.TorusGeometry(0.3, 0.045, 5, 9);
  for (const sz of [-1, 1]) {
    for (let x = -53.2; x <= 53.21; x += 3.2) {
      P.push({ g: coil.clone().translate(x, 6.3, sz * 16.18), hex: COIL });
    }
    for (let z = -11.2; z <= 11.21; z += 3.2) {
      P.push({ g: coilZ.clone().translate(sz * 58.04, 6.3, z), hex: COIL });
    }
  }
  coil.dispose(); coilZ.dispose();
  // 4 HV poles h9.5 at (±51.5, ±6.0): shaft + 2 crossarms + 5 insulators
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 51.5, z = sz * 6.0;
    P.push({ g: new THREE.CylinderGeometry(0.2, 0.28, 9.5, 8).translate(x, 4.75, z), hex: POLE });
    B(P, THREE, 2.6, 0.14, 0.14, x, 8.5, z, POLE);
    B(P, THREE, 0.14, 0.12, 2.0, x, 7.9, z, POLE);
    P.push({ g: new THREE.CylinderGeometry(0.07, 0.09, 0.2, 6).translate(x, 8.74, z), hex: INSUL });
    for (const ax of [-1.0, 1.0]) P.push({ g: new THREE.CylinderGeometry(0.06, 0.08, 0.18, 6).translate(x + ax, 8.73, z), hex: INSUL });
    for (const az of [-0.7, 0.7]) P.push({ g: new THREE.CylinderGeometry(0.06, 0.08, 0.18, 6).translate(x, 8.05, z + az), hex: INSUL });
  }
  // 4 wire spans y 8.72..8.77 (clear of trees, gables<=6.9, tower hips y>=9.0)
  for (const sz of [-1, 1]) B(P, THREE, 103, 0.05, 0.05, 0, 8.72, sz * 6.0, WIRE);
  for (const sx of [-1, 1]) B(P, THREE, 0.05, 0.05, 12, sx * 51.5, 8.72, 0, WIRE);
  // GH17 SUA-1 (WAVE 98): arched cell windows with DENSE iron bars on all four
  // perimeter-wall faces + mảnh chai shard row on the cornice. Source: P1
  // (stock/thamkhao/nha-tu-hoa-lo/1.jpg: dark stone arch ring + grille + glass),
  // tu_lieu.txt ("tường đá cao 4 m ... trên cắm mảnh chai"), play-v10 lm-02-1..4
  // (bare wall + small square holes = the 2/10 gap). Merged into pu06_stone => +0 draws.
  const IRON = 0x26262a, SHARD = 0x9fbfa8, WW = 0.9, WH = 1.5, WY = 2.5, rA = WW / 2;
  function winZ(xw, s) {
    const zo = s * 16.49;
    B(P, THREE, WW, WH, 0.06, xw, WY, s * 16.46, GLASS);
    for (let i = 0; i < 7; i++) B(P, THREE, 0.04, WH, 0.05, xw - 0.39 + i * 0.13, WY, zo, IRON);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (i + 0.5) / 6;
      P.push({ g: new THREE.BoxGeometry(WW / 5, 0.12, 0.09).rotateZ(a - Math.PI / 2)
        .translate(xw + rA * Math.cos(a), WY + WH + rA * Math.sin(a) * 0.7, zo), hex: STONE2 });
    }
  }
  function winX(zw, s) {
    const xo = s * 58.35;
    B(P, THREE, 0.06, WH, WW, s * 58.32, WY, zw, GLASS);
    for (let i = 0; i < 7; i++) B(P, THREE, 0.05, WH, 0.04, xo, WY, zw - 0.39 + i * 0.13, IRON);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (i + 0.5) / 6;
      P.push({ g: new THREE.BoxGeometry(0.09, 0.12, WW / 5).rotateX(Math.PI / 2 - a)
        .translate(xo, WY + WH + rA * Math.sin(a) * 0.7, zw + rA * Math.cos(a)), hex: STONE2 });
    }
  }
  for (let xw = -54; xw <= 54.01; xw += 4) if (Math.abs(xw) > 8) { winZ(xw, 1); winZ(xw, -1); }
  for (let zw = -11.2; zw <= 11.21; zw += 3.2) { winX(zw, 1); winX(zw, -1); }
  // mảnh chai: tilted glass shards on cornice top y5.5 (coils sit at 6.3, clear)
  const shZ = new THREE.BoxGeometry(0.1, 0.3, 0.03).rotateX(0.4);
  const shX = new THREE.BoxGeometry(0.03, 0.3, 0.1).rotateZ(0.4);
  for (let xw = -52.5; xw <= 52.51; xw += 2.5) {
    P.push({ g: shZ.clone().translate(xw, 5.65, 16.38), hex: SHARD });
    P.push({ g: shZ.clone().translate(xw, 5.65, -16.38), hex: SHARD });
  }
  for (let zw = -10; zw <= 10.01; zw += 2.5) {
    P.push({ g: shX.clone().translate(58.24, 5.65, zw), hex: SHARD });
    P.push({ g: shX.clone().translate(-58.24, 5.65, zw), hex: SHARD });
  }
  shZ.dispose(); shX.dispose();
  return P;
}

// ---- SỬA 2: khu A/B/C/D — new cell blocks + covered corridors + cell doors ----
function campP(THREE) {
  const P = [];
  for (const cx of [-7.75, 7.75]) {
    // block C (x -13.5..-2) / D (x 2..13.5), z 4.5..10.5, wall top y5.0
    B(P, THREE, 11.5, 5.0, 6.0, cx, 0, 7.5, WALLC);
    // gable roof: 2 slopes (pitch 0.548 rad) + ridge, eaves overhang 0.36
    for (const s of [-1, 1]) {
      P.push({ g: new THREE.BoxGeometry(12.1, 0.16, 3.95).rotateX(s * 0.548).translate(cx, 5.9, 7.5 + s * 1.675), hex: ROOF });
    }
    B(P, THREE, 12.2, 0.2, 0.34, cx, 6.82, 7.5, ROOF);
    // gable end triangles (match roof pitch, base dips into wall top)
    const shp = new THREE.Shape([new THREE.Vector2(-3.35, -0.09), new THREE.Vector2(3.35, -0.09), new THREE.Vector2(0, 1.94)]);
    for (const ex of [cx - 5.75, cx + 5.59]) {
      P.push({ g: new THREE.ExtrudeGeometry(shp, { depth: 0.16, bevelEnabled: false }).rotateY(Math.PI / 2).translate(ex, 5.0, 7.5), hex: WALLC });
    }
    // court-face (z=4.5) cell doors + windows + zone plate C/D
    for (let k = 0; k < 5; k++) {
      const dx = cx - 4.4 + k * 2.2;
      B(P, THREE, 0.7, 1.7, 0.12, dx, 0, 4.43, DOOR);
      B(P, THREE, 0.85, 1.0, 0.12, dx, 2.6, 4.43, GLASS);
    }
    B(P, THREE, 1.1, 1.5, 0.12, cx, 3.1, 4.43, PLATE);
    glyph(P, THREE, cx < 0 ? 'C' : 'D', cx, 3.85, 4.31, 0.24, 0.12, WHITE, 0);
  }
  // old block A/B court faces (z=-2.67): cell-door rows y 0..1.5 (old windows y>=1.6)
  for (const sx of [-1, 1]) for (let k = 0; k < 13; k++) {
    B(P, THREE, 0.75, 1.5, 0.12, sx * (13.0 + k * 2.4), 0, -2.6, DOOR);
  }
  // zone plates A/B above the door rows
  for (const sx of [-1, 1]) {
    B(P, THREE, 1.1, 1.5, 0.12, sx * 27.68, 3.1, -2.6, PLATE);
    glyph(P, THREE, sx < 0 ? 'A' : 'B', sx * 27.68, 3.85, -2.48, 0.24, 0.12, WHITE, 0);
  }
  // covered corridors (hành lang): E-W spine z 2.8..4.4 + N-S links x ±10.5
  B(P, THREE, 28, 0.14, 1.6, 0, 2.6, 3.6, ROOF);
  for (const sx of [-1, 1]) B(P, THREE, 1.5, 0.14, 6.7, sx * 10.5, 2.6, 1.15, ROOF);
  for (let k = 0; k < 9; k++) B(P, THREE, 0.16, 2.6, 0.16, -13 + k * 3.25, 0, 4.3, POSTC);
  for (const sx of [-1, 1]) for (const z of [-1.6, 0.4, 2.4, 4.2]) B(P, THREE, 0.16, 2.6, 0.16, sx * 11.15, 0, z, POSTC);
  return P;
}

// ---- SỬA 4: garden — 6 trees + 2 hedge runs inside the wall ----
function gardenP(THREE) {
  const P = [];
  const trees = [[-48.5, -9], [-48.5, 9], [48.5, -9], [48.5, 9], [-16.5, 8.8], [16.5, 8.8]];
  trees.forEach(([x, z], i) => {
    P.push({ g: new THREE.CylinderGeometry(0.22, 0.3, 3.2, 7).translate(x, 1.6, z), hex: TRUNK });
    P.push({ g: new THREE.IcosahedronGeometry(1.9, 0).translate(x, 4.3, z), hex: LEAF[i % 3] });
    P.push({ g: new THREE.IcosahedronGeometry(1.35, 0).translate(x + 0.5, 5.5, z - 0.3), hex: LEAF[(i + 1) % 3] });
  });
  for (const sx of [-1, 1]) B(P, THREE, 16, 0.55, 0.6, sx * 12, 0, 10.88, HEDGE);
  return P;
}

export function pu06(THREE, key) {
  if (key !== KEY || !THREE || !THREE.BoxGeometry) return [];
  try {
    const s = finalize(THREE, gate(THREE).concat(wall(THREE)));
    const c = finalize(THREE, campP(THREE));
    const g = finalize(THREE, gardenP(THREE));
    if (typeof window !== 'undefined') {
      window.__pu06 = {
        built: 1, tris: s.tris + c.tris + g.tris, trisStone: s.tris,
        trisCamp: c.tris, trisGarden: g.tris, coils: 84, trees: 6, letters: 14, poles: 4,
      };
    }
    return [mkMesh(THREE, s.geo, 'pu06_stone'), mkMesh(THREE, c.geo, 'pu06_camp'), mkMesh(THREE, g.geo, 'pu06_garden')];
  } catch (e) {
    if (typeof window !== 'undefined') window.__pu06 = { built: 0, err: String((e && e.message) || e) };
    return [];
  }
}
