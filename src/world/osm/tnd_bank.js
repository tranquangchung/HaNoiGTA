// GR06: P2 — loi dao bo song Tran Nhatuat: mo da cau Long Bien + diem nhin
// + den doi kieu Ha Noi. Theo PHIEU DOI CHIEU 6 anh GE (backlog_claims/GR06/
// tieu_chi.txt): tuong da mo 0x9c8f7a + mua da 0xb0b0a8 (GE/04, GE/016);
// thep ri 0x8b4513 + riDim 0x6b3410 (GE/01, GE/013); cot den thep 0x708090
// hai tay (GE/03); dam 0x808080. TOA DO OSM-only (streets.json + nav.json):
// mo = endpoint deck 8308 (-227,-1242) va 8309 (-258,-1305); diem nhin
// (-170,-1238) nam tren segment cuoi TND, cach tim duong 19.2 m phia tay;
// den offset 14.5 m (du 13.5 = nua luong 8 + lot lo 4.5 + le 2) phia tay.
// Moi hinh di qua S (Bkt matte, merge vertex-color) -> +0 draw call;
// cay di qua trees instancer (co guard onCarriageway TR01 tu dong skip).
let T = null; // THREE, assigned in buildTndBank

const C = {
  wallStone: 0x9c8f7a, // tuong da mo (GE/013)
  pierStone: 0xb0b0a8, // mua da + dai block (GE/04, GE/016)
  steel: 0x708090, // cot den + tang thep (GE/02, GE/03)
  rust: 0x8b4513, // ri tren thep (GE/01)
  rustD: 0x6b3410, // gam ri dam / mau gan (GE/013)
  beam: 0x808080, // dam thep dau span (GE/03)
  walk: 0xb8ad98, // nen diem nhin (cung palet riverbank)
  leafA: 0x2d5a1e, // la cay accent (phieu GE)
  leafB: 0x3a7d2c,
};

// deck Long Bien phi ben nay (OSM streets.json): start -> abutment
const DECK_S = [1374, -1911], DECK_E = [-227, -1242];
// mo = 2 endpoint deck; rw = huong ra song (chuan hoa, toi diem cat ring OSM)
const PIERS = [
  { x: -227, z: -1242, rw: [0.922, -0.386] }, // deck 8308; ring cat (320,-1471)
  { x: -258, z: -1305, rw: [0.963, -0.264] }, // deck 8309; ring cat (270,-1450)
];
const VIEW = [-170, -1238]; // diem nhin cau (OSM: tren hanh lang TND)
// segment cuoi TND (polyline OSM nameIdx 1741): v4 -> v5
const TND_A = [-134.5, -1225.5], TND_B = [-235.5, -1346.5];

// point-in-polygon tren moi ring nuoc cua nav — guard cay/khong dat trong nuoc
function inWater(nav, x, z) {
  const waters = (nav && nav.water) || [];
  for (const w of waters) {
    if (!w || !w.ring) continue;
    const r = w.ring;
    let ins = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const xi = r[i][0], zi = r[i][1], xj = r[j][0], zj = r[j][1];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
    }
    if (ins) return true;
  }
  return false;
}

function boxAt(S, w, h, d, x, y, z, hex, ang) {
  const g = new T.BoxGeometry(w, h, d);
  if (ang) g.rotateY(ang);
  g.translate(x, y, z);
  S.add(g, hex); g.dispose();
}
function postAt(S, r0, r1, h, x, y, z, hex) {
  const g = new T.CylinderGeometry(r0, r1, h, 6);
  g.translate(x, y, z);
  S.add(g, hex); g.dispose();
}

// mo da cau Long Bien tai endpoint deck: tuong + mua + tang thep + vet ri
// + dam dau span + mau gan ri huong ra song (GE/013)
function pier(S, p, ang) {
  boxAt(S, 9.0, 2.6, 3.2, p.x, 1.3, p.z, C.wallStone, ang); // tuong da
  boxAt(S, 9.8, 0.35, 3.9, p.x, 2.78, p.z, C.pierStone, ang); // mua da
  const px = Math.cos(ang), pz = -Math.sin(ang); // local X = truc deck (huong vao dat lien)
  const sx = Math.sin(ang), sz = Math.cos(ang); // local Z = huong ngang mo
  for (const s of [-2.2, 2.2]) {
    boxAt(S, 1.2, 0.5, 1.6, p.x + px * s, 3.2, p.z + pz * s, C.steel, ang); // tang thep
  }
  // vet ri + dam + mau gan: phia mat song = -localX (rw ~ -localX theo OSM deck)
  for (const s of [-0.8, 0.8]) {
    boxAt(S, 0.12, 1.6, 1.4, p.x - px * 4.56 + sx * s, 1.9, p.z - pz * 4.56 + sz * s, C.rustD, ang); // vet ri
  }
  boxAt(S, 14, 0.9, 1.1, p.x - px * 8, 2.15, p.z - pz * 8, C.beam, ang); // dam dau span
  boxAt(S, 6, 1.5, 0.5, p.x - px * 12, 3.3, p.z - pz * 12, C.rustD, ang); // mau gan ri (GE/013)
}

// den doi kieu Ha Noi (GE/02 cot rivet + GE/03 hai tay): be ri, than thep
// 7.2 m tren be 0.9 -> dinh ~8.2 m (tieu chi 8-10 m), tay ngang + 2 dau den
function lamp(S, x, z, ang) {
  boxAt(S, 0.55, 0.9, 0.55, x, 0.45, z, C.rust); // be thep ri
  postAt(S, 0.075, 0.11, 7.2, x, 4.5, z, C.steel); // than
  boxAt(S, 2.6, 0.08, 0.08, x, 7.95, z, C.steel, ang); // tay ngang
  const px = Math.cos(ang), pz = -Math.sin(ang);
  for (const s of [-1.3, 1.3]) {
    boxAt(S, 0.3, 0.42, 0.3, x + px * s, 7.7, z + pz * s, C.steel); // dau den
    boxAt(S, 0.34, 0.06, 0.34, x + px * s, 7.98, z + pz * s, C.rustD); // nap ri
  }
}

// diem nhin cau Long Biên: nen da + lan can ong thep ri (GE/03) + 2 den
function viewpoint(S) {
  const [vx, vz] = VIEW;
  const dx = PIERS[0].x - vx, dz = PIERS[0].z - vz;
  const L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L; // huong ve mo 8308
  const ang = Math.atan2(-uz, ux);
  const qx = -uz, qz = ux; // phuong vuong goc (ben phai khi nhin ra song)
  boxAt(S, 9.5, 0.18, 6.0, vx, 0.09, vz, C.walk, ang); // nen da
  const rx = vx + ux * 4.3, rz = vz + uz * 4.3; // tim lan can o mel nen
  for (const s of [-2.6, -0.87, 0.87, 2.6]) {
    postAt(S, 0.05, 0.06, 1.1, rx + qx * s, 0.73, rz + qz * s, C.steel); // cot ong thep
  }
  for (const y of [1.16, 0.74]) {
    boxAt(S, 5.6, 0.07, 0.07, rx, y, rz, C.rust, ang - Math.PI / 2); // ong ngang qua cot (GE/03)
  }
  for (const s of [-2.2, 2.2]) {
    lamp(S, vx - ux * 2.4 + qx * s, vz - uz * 2.4 + qz * s, ang + Math.PI / 2);
  }
}

// hang 4 den hai le TND: offset 14.5 m phia tay segment v4->v5 (parcel trong
// theo profile tran-nhat-duat.js), spacing ~30 m, khong de lut diem nhin
function tndLamps(S) {
  const dx = TND_B[0] - TND_A[0], dz = TND_B[1] - TND_A[1];
  const L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
  const lx = uz, lz = -ux; // normal phia tay (cung ben voi diem nhin)
  const ang = Math.atan2(-uz, ux) + Math.PI / 2; // tay den ngang duong
  for (const t of [22, 52, 82, 112]) {
    const x = TND_A[0] + ux * t + lx * 14.5, z = TND_A[1] + uz * t + lz * 14.5;
    if (Math.hypot(x - VIEW[0], z - VIEW[1]) < 6) continue;
    lamp(S, x, z, ang);
  }
}

// cay accent quanh mo + diem nhin: mix big (leafA/leafB theo phieu) + willow
function accentTrees(trees, nav, rng) {
  const spots = [];
  for (const p of PIERS) {
    for (let i = 0; i < 3; i++) spots.push([p.x + (rng() - 0.5) * 34, p.z + (rng() - 0.5) * 30, 1.0 + rng() * 0.5]);
  }
  for (let i = 0; i < 4; i++) spots.push([VIEW[0] + (rng() - 0.5) * 44, VIEW[1] + (rng() - 0.5) * 38, 0.9 + rng() * 0.5]);
  let bi = 0;
  for (const [x, z, s] of spots) {
    if (inWater(nav, x, z)) continue; // khong cay trong nuoc
    if (bi++ % 3 === 0) trees.addWil(x, z, s);
    else trees.addBig(x, z, s, bi % 2 ? C.leafA : C.leafB);
  }
}

export function buildTndBank(THREE, S, trees, nav, rng) {
  T = THREE;
  const ang = Math.atan2(-(DECK_E[1] - DECK_S[1]), DECK_E[0] - DECK_S[0]); // huong deck 8308
  for (const p of PIERS) pier(S, p, ang);
  viewpoint(S);
  tndLamps(S);
  accentTrees(trees, nav, rng);
}