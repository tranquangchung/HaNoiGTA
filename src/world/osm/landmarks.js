// landmarks.js — iconic Hanoi landmarks for ?map=osm, modelled by hand and placed
// on their REAL OpenStreetMap footprints (assets/osm/landmarks.json, built by
// tools/osm/landmarks.mjs): centre, orientation and size come from the footprint,
// so Tháp Rùa sits on its islet, Thê Húc spans the real water gap, the cathedral
// faces its square, etc. The plain OSM box under each footprint is hidden
// (iconHide). Everything merges into one vertex-coloured mesh + one sign mesh.
// Map data (c) OpenStreetMap contributors, ODbL.

import { motCot, khueVanCac, doanMon, gaHaNoi, phuChuTich, quanThanh, metropole, baoTangLS } from './landmarks2.js';

let T = null;
let LM = null;          // landmarks.json
let HIDE = [];          // [{ring, bb}] footprints whose OSM box must not be drawn

const C = {
  stone: 0xa59f90, stoneDk: 0x77726a, moss: 0x5d6442, plaster: 0xc9bd98, ochre: 0xc9a65a,
  aged: 0xb7ab8a, dark: 0x1d1a17, lacquer: 0xb02a1e, lacquerDk: 0x7a1c14, gold: 0xd9a441,
  tile: 0x5b4e44, tileDk: 0x463c35, slate: 0x4c5056, grass: 0x5f8a43, grassDk: 0x4d7536,
  leafA: 0x3f7a35, leafB: 0x4f8a3c, leafC: 0x2f6a2e, trunk: 0x5a4330, white: 0xe9e4d6,
  church: 0x96938a, churchDk: 0x77746c, cream: 0xe2d3a3, brick: 0x9c5038, granite: 0xaaa69c,
  flag: 0xd8261c, post: 0xd2cbb8,
};

// ---------- vertex-colour bucket ----------
class Bkt {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.uv = []; this.idx = []; this.v = 0; }
  add(geo, hex) {
    const g = geo.index ? geo : geo;
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, ix = g.index;
    const [r, gg, b] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2)); // sRGB hex -> linear vertex colour
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(r, gg, b);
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

// ---------- local-space part list (front = +z), placed with a frame ----------
class Parts {
  constructor() { this.list = []; }
  put(g, hex) { this.list.push([g, hex]); return g; }
  box(w, h, d, x, y, z, hex, ry = 0) {
    const g = new T.BoxGeometry(w, h, d);
    if (ry) g.rotateY(ry);
    g.translate(x, y + h / 2, z);
    return this.put(g, hex);
  }
  cyl(rt, rb, h, seg, x, y, z, hex, ry = 0) {
    const g = new T.CylinderGeometry(rt, rb, h, seg);
    if (ry) g.rotateY(ry);
    g.translate(x, y + h / 2, z);
    return this.put(g, hex);
  }
  // pyramid/hip roof over a w x d rectangle (4-sided cone scaled)
  hip(w, d, h, x, y, z, hex) {
    const g = new T.ConeGeometry(Math.SQRT1_2, 1, 4, 1);
    g.rotateY(Math.PI / 4);
    g.scale(w, h, d);
    g.translate(x, y + h / 2, z);
    return this.put(g, hex);
  }
  // gable roof, ridge along local x (length w), span d, rise h
  gable(w, d, h, x, y, z, hex, ry = 0) {
    const s = new T.Shape();
    s.moveTo(-d / 2 - 0.4, -0.15); s.lineTo(d / 2 + 0.4, -0.15); s.lineTo(0, h); s.lineTo(-d / 2 - 0.4, -0.15);
    const g = new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
    g.translate(0, 0, -w / 2);
    g.rotateY(Math.PI / 2);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return this.put(g, hex);
  }
  // pointed / round arch opening on the face at local z=zf (normal +z or -z), dark
  arch(w, h, x, y, zf, hex = C.dark, sx = 0) {
    const s = new T.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2);
    s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
    s.lineTo(-w / 2, 0);
    const g = new T.ShapeGeometry(s, 4);
    if (zf < 0) g.rotateY(Math.PI);
    if (sx) g.rotateY(sx > 0 ? Math.PI / 2 : -Math.PI / 2);
    g.translate(x, y, zf);
    return this.put(g, hex);
  }
  ico(r, x, y, z, hex, sx = 1, sy = 1, sz = 1) {
    const g = new T.IcosahedronGeometry(r, 1);
    g.scale(sx, sy, sz);
    g.translate(x, y, z);
    return this.put(g, hex);
  }
  // upturned roof-corner horn (Vietnamese đao), at corner (x,z) pointing outward
  horn(x, y, z, hex) {
    const g = new T.ConeGeometry(0.22, 1.3, 5);
    const a = Math.atan2(x, z);
    g.rotateX(0.75);
    g.rotateY(a);
    g.translate(x, y, z);
    return this.put(g, hex);
  }
  place(S, F) {
    for (const [g, hex] of this.list) {
      g.rotateY(F.ry);
      g.translate(F.x, F.y || 0, F.z);
      S.add(g, hex);
    }
    this.list = [];
  }
}

// ---------- footprint maths ----------
function fitRect(r) {
  let best = null;
  for (let i = 0; i < r.length - 1; i++) {
    const dx = r[i + 1][0] - r[i][0], dz = r[i + 1][1] - r[i][1], L = Math.hypot(dx, dz);
    if (L < 0.5) continue;
    const ux = dx / L, uz = dz / L;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const p of r) {
      const a = p[0] * ux + p[1] * uz, b = -p[0] * uz + p[1] * ux;
      if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b;
    }
    const area = (a1 - a0) * (b1 - b0);
    if (best && area >= best.area) continue;
    let la = a1 - a0, lb = b1 - b0, lux = ux, luz = uz;
    if (lb > la) { const t = la; la = lb; lb = t; lux = -uz; luz = ux; }
    const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2;
    best = { area, x: ca * ux - cb * uz, z: ca * uz + cb * ux, len: la, wid: lb, ux: lux, uz: luz };
  }
  return best;
}
// frame: local +z = front. frontLong: facade on a long side (W = len) else on a short side.
function frame(F, frontLong, hint) {
  let fx, fz, W, D;
  if (frontLong) { fx = -F.uz; fz = F.ux; W = F.len; D = F.wid; }
  else { fx = F.ux; fz = F.uz; W = F.wid; D = F.len; }
  if (fx * hint[0] + fz * hint[1] < 0) { fx = -fx; fz = -fz; }
  return { x: F.x, z: F.z, ry: Math.atan2(fx, fz), W, D, fx, fz };
}
function ringBB(r) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of r) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
  return { x0, x1, z0, z1 };
}
function pip(x, z, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}

// ---------- public: data + hide test ----------
const MODELLED = ['thapRua', 'ngocSon', 'tranBa', 'thapBut', 'church', 'opera', 'dongXuan', 'cotCo',
  'oqc', 'lang', 'tranQuoc', 'postOffice', 'hoaPhong', 'thapNuoc', 'hoaLo', 'cuaBac', 'nhaThoCuaBac',
  'hauLau', 'kinhThien', 'trangTienPlaza', 'quocHoi', 'bthcm', 'nhaSan',
  'motCot', 'khueVanCac', 'doanMon', 'gaHaNoi', 'phuChuTich', 'quanThanh', 'metropole', 'baoTangLS',
  'vanMieuMon', 'thuyTa'];
export function setIconData(lm) {
  LM = lm && lm.items ? lm : null;
  HIDE = [];
  if (!LM) return;
  for (const k of MODELLED) {
    const it = LM.items[k];
    if (it && it.ring && it.ring.length > 3) HIDE.push({ ring: it.ring, bb: ringBB(it.ring) });
  }
  for (const r of LM.islands || []) HIDE.push({ ring: r, bb: ringBB(r) });
}
// true if an OSM building is replaced by an icon (centroid inside a modelled footprint)
export function iconHide(b) {
  if (!HIDE.length || !b || !b.ring || !b.ring.length) return false;
  let x = 0, z = 0;
  for (const p of b.ring) { x += p[0]; z += p[1]; }
  x /= b.ring.length; z /= b.ring.length;
  for (const h of HIDE) {
    if (x < h.bb.x0 - 1 || x > h.bb.x1 + 1 || z < h.bb.z0 - 1 || z > h.bb.z1 + 1) continue;
    if (pip(x, z, h.ring)) return true;
  }
  return false;
}
export function iconPois(pois) {
  if (!LM || !pois) return;
  const c = (k) => { const it = LM.items[k]; if (!it) return null; const f = fitRect(it.ring); return { x: Math.round(f.x * 10) / 10, z: Math.round(f.z * 10) / 10 }; };
  const rua = c('thapRua'), ns = c('ngocSon'), lang = c('lang');
  if (rua) pois.turtle = rua;
  if (ns) pois.ngocSon = ns;
  if (LM.theHuc && LM.theHuc.length > 1) {
    const a = LM.theHuc[0], b = LM.theHuc[LM.theHuc.length - 1];
    pois.huc = { x: Math.round((a[0] + b[0]) * 5) / 10, z: Math.round((a[1] + b[1]) * 5) / 10 };
  }
  if (lang && pois.baDinh) pois.baDinh = { ...pois.baDinh, x: lang.x + 70, z: lang.z };
}

// ======================= models (local, front = +z) =======================

// Tháp Rùa (ref: Commons "Thap Rua.jpg"): weathered grey stucco, three nearly
// equal tiers with Gothic arches (3 per long side), balustrades, and a tiny
// pavilion crowned with a dragon-ridged roof. Scaled up ~1.35x over the OSM
// outline so it reads from the shore like it does in real life.
function thapRua(P, W0, D0) {
  const K = 1.35, W = W0 * K, D = D0 * K;
  const GREY = 0xb9b5aa, GREY2 = 0xaca89c, STAIN = 0x6f6b60, DARK = 0x2a2824;
  // photo proportions: tier1 h~0.72W (big central arch), tier2 h~0.55W, tier3 low
  const tiers = [[W, D, W * 0.72], [W * 0.88, D * 0.86, W * 0.55], [W * 0.60, D * 0.58, W * 0.36]];
  let y = 0;
  tiers.forEach(([w, d, h], i) => {
    P.box(w, h, d, 0, y, 0, i === 1 ? GREY2 : GREY);
    P.box(w + 0.06, 0.9, d + 0.06, 0, y, 0, STAIN);                    // damp base stain
    for (const k of [-0.34, -0.12, 0.14, 0.36])                        // rain streaks
      for (const s2 of [-1, 1]) P.box(0.35, h * 0.8, 0.06, k * w, y + h * 0.15, s2 * (d / 2 + 0.01), STAIN);
    const aw = w * 0.30, as = w * 0.16;                                // central + side arches
    P.arch(aw, h * 0.8, 0, y + 0.2, d / 2 + 0.02, DARK);
    P.arch(aw, h * 0.8, 0, y + 0.2, -d / 2 - 0.02, DARK);
    for (const k of [-1, 1]) {
      P.arch(as, h * 0.62, k * w * 0.33, y + 0.25, d / 2 + 0.02, DARK);
      P.arch(as, h * 0.62, k * w * 0.33, y + 0.25, -d / 2 - 0.02, DARK);
      const g = P.arch(as * 0.9, h * 0.6, 0, 0, 0.001, DARK);          // end faces
      g.rotateY(Math.PI / 2); g.translate(k * (w / 2 + 0.02), y + 0.25, 0);
    }
    P.box(w + 0.5, 0.35, d + 0.5, 0, y + h, 0, STAIN);                 // cornice
    if (i < 2) {                                                       // terrace balustrade
      const yb = y + h + 0.35;
      const nw2 = Math.max(3, Math.round(w / 0.8)), nd2 = Math.max(3, Math.round(d / 0.8));
      for (let k = 0; k <= nw2; k++) for (const s2 of [-1, 1]) P.box(0.13, 0.5, 0.13, -w / 2 + k * w / nw2, yb, s2 * d / 2, GREY);
      for (let k = 0; k <= nd2; k++) for (const s2 of [-1, 1]) P.box(0.13, 0.5, 0.13, s2 * w / 2, yb, -d / 2 + k * d / nd2, GREY);
      for (const s2 of [-1, 1]) { P.box(w, 0.1, 0.18, 0, yb + 0.5, s2 * d / 2, GREY); P.box(0.18, 0.1, d, s2 * w / 2, yb + 0.5, 0, GREY); }
      for (const sx of [-1, 1]) for (const sz of [-1, 1])              // corner pedestals
        P.box(0.5, 0.95, 0.5, sx * w / 2, yb, sz * d / 2, GREY2);
    }
    y += h + 0.35;
  });
  // crowning pavilion: tile roof, curved dragon-back ridge + seated statue
  P.cyl(0.55, 0.55, 0.12, 12, 0, 0, 0, GREY2).rotateX(Math.PI / 2)
    .translate(0, y - 0.35 - tiers[2][2] * 0.42, tiers[2][1] / 2 + 0.03); // medallion
  const rw = tiers[2][0] + 1.1, rd = tiers[2][1] + 1.1;
  P.hip(rw, rd, 1.35, 0, y, 0, C.tile);
  P.box(rw * 0.75, 0.28, 0.32, 0, y + 1.3, 0, STAIN);                  // ridge beam
  for (const s2 of [-1, 1]) {                                          // dragon backs
    const g = new T.TorusGeometry(0.85, 0.15, 5, 9, Math.PI * 0.85);
    g.rotateY(Math.PI / 2); g.rotateZ(s2 * 0.5);
    g.translate(s2 * rw * 0.36, y + 1.5, 0);
    P.put(g, STAIN);
  }
  P.cyl(0.16, 0.24, 0.6, 6, 0, y + 1.45, 0, STAIN);                    // statue
  P.ico(0.2, 0, y + 2.15, 0, STAIN, 1, 1.2, 1);
  P.box(W + 0.5, 0.7, D + 0.5, 0, -0.62, 0, C.stoneDk);                // plinth to water
}

// Ngọc Sơn temple: two parallel halls, grey-white plaster walls (photo: NOT
// ochre), heavy curved tile roofs, red columns
function ngocSon(P, W, D) {
  P.box(W, 0.6, D, 0, 0, 0, C.stone);                                 // stone platform
  const hall = (z, w, d, h) => {
    P.box(w, h, d, 0, 0.6, z, 0xd3ccb8);                               // grey plaster walls
    for (let i = 0; i <= 5; i++) P.cyl(0.22, 0.25, h, 8, -w / 2 + (i * w) / 5, 0.6, z + d / 2 + 0.9, C.lacquer);
    for (let i = 0; i < 5; i++) P.box(w / 5 - 0.6, h - 0.9, 0.08, -w / 2 + (i + 0.5) * w / 5, 0.6, z + d / 2 + 0.05, C.lacquerDk);
    P.box(w + 2.6, 0.25, d + 2.6, 0, 0.6 + h, z, C.tileDk);
    P.gable(w + 2.2, d + 2.4, 3.2, 0, 0.6 + h + 0.2, z, C.tile);
    P.box(w + 0.6, 0.45, 0.45, 0, 0.6 + h + 3.3, z, C.tileDk);         // ridge
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.horn(sx * (w / 2 + 1.3), 0.6 + h + 0.5, z + sz * (d / 2 + 1.3), C.tileDk);
    for (const sx of [-1, 1]) P.ico(0.35, sx * (w / 2 + 0.2), 0.6 + h + 3.7, z, C.tileDk, 1, 1.6, 1);
  };
  hall(D * 0.18, W * 0.72, D * 0.3, 4.2);
  hall(-D * 0.2, W * 0.62, D * 0.28, 4.8);
}

// Đắc Nguyệt lâu gate + Trấn Ba đình pavilion
function pavilion(P, s) {
  P.box(4.2 * s, 0.5, 4.2 * s, 0, 0, 0, C.stone);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.cyl(0.18, 0.2, 2.6, 8, sx * 1.5 * s, 0.5, sz * 1.5 * s, C.lacquer);
  P.hip(5.6 * s, 5.6 * s, 1.4, 0, 3.1, 0, C.tile);
  P.box(2.4 * s, 0.9, 2.4 * s, 0, 3.9, 0, C.lacquerDk);
  P.hip(3.6 * s, 3.6 * s, 1.3, 0, 4.8, 0, C.tile);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    P.horn(sx * 2.8 * s, 3.25, sz * 2.8 * s, C.tileDk);
    P.horn(sx * 1.8 * s, 4.95, sz * 1.8 * s, C.tileDk);
  }
  P.ico(0.3, 0, 6.2, 0, C.gold);
}

// Đình Trấn Ba: small communal house — rectangular hall, red columns on a
// stone stylobate, two-tier swept tile roof with corner horns
function dinh(P, s) {
  const w = 7 * s, d = 5 * s;
  P.box(w + 1.8, 0.6, d + 1.8, 0, 0, 0, C.granite);                     // stylobate
  P.box(w * 0.45, 0.3, 1.4, 0, 0, d / 2 + 1.5, C.granite);              // front step
  P.box(w - 1.4, 2.6, d - 1.4, 0, 0.6, 0, C.plaster);                   // inner cell
  P.arch(1.7, 2.2, 0, 0.6, d / 2 + 0.02, 0x2a2824);                     // dark portal
  for (const sx of [-1, 1]) for (let k = 0; k < 4; k++)                 // column rows
    P.cyl(0.16, 0.18, 2.7, 8, sx * (w / 2 - 0.35), 0.6, -d / 2 + 0.7 + k * (d - 1.4) / 3, C.lacquer);
  for (const sz of [-1, 1]) for (const k of [-1, 1])
    P.cyl(0.16, 0.18, 2.7, 8, k * w * 0.25, 0.6, sz * (d / 2 - 0.35), C.lacquer);
  P.hip(w + 2.2, d + 2.2, 1.5, 0, 3.2, 0, C.tile);                      // lower swept roof
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * (w / 2 + 0.9), 3.35, sz * (d / 2 + 0.9), C.tileDk);
  P.box(w * 0.55, 0.8, d * 0.5, 0, 4.5, 0, C.lacquerDk);                // upper drum
  P.gable(w * 0.7, d * 0.62, 1.2, 0, 5.2, 0, C.tile);                   // ridge roof
  P.box(w * 0.74, 0.24, 0.3, 0, 6.35, 0, C.tileDk);                     // main ridge
  for (const sx of [-1, 1]) P.horn(sx * w * 0.36, 6.3, 0, C.tileDk);
  P.ico(0.26, 0, 6.7, 0, C.gold);
}

// Đắc Nguyệt lâu: two-storey GREY STONE gate tower at the island end of
// cầu Thê Húc (photo-verified: stone, not the red-wood pavilion)
function stoneGate(P, s) {
  const w = 7.2 * s, d = 5.2 * s;
  P.box(w, 0.5, d, 0, 0, 0, C.granite);                                // stylobate
  P.box(w, 3.3, d, 0, 0.5, 0, 0xb3aea2);                               // stone body
  for (const zf of [d / 2 + 0.02, -d / 2 - 0.02]) P.arch(2.5, 2.9, 0, 0.5, zf, 0x2a2824);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])                  // corner pilasters
    P.box(0.55, 3.3, 0.55, sx * (w / 2 - 0.28), 0.5, sz * (d / 2 - 0.28), 0xa6a196);
  P.box(w + 0.5, 0.35, d + 0.5, 0, 3.8, 0, C.stoneDk);                 // string course
  P.box(w - 1.7, 2.5, d - 1.7, 0, 4.15, 0, 0xbdb8ac);                  // upper storey
  for (const zf of [(d - 1.7) / 2 + 0.02, -(d - 1.7) / 2 - 0.02])
    for (const x of [-1.15, 1.15]) P.arch(0.85, 1.55, x, 4.6, zf, 0x33302b);
  P.hip(w + 0.6, d + 0.6, 1.5, 0, 6.65, 0, C.tile);                    // tile roof
  P.box(w - 1.2, 0.3, 0.35, 0, 8.0, 0, C.tileDk);                      // ridge
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * (w / 2 + 0.1), 6.85, sz * (d / 2 + 0.1), C.tileDk);
  P.ico(0.26, 0, 8.35, 0, C.gold, 1, 1.3, 1);
}

// Tháp Bút on Núi Độc Tôn: rocky mound + 5-tier tapering stone brush
function thapBut(P) {
  // photo-verified (reference notes): angular boulder mound, blue-grey stone
  // ~#8d9494, white plaque on every face of every tier, lotus-bud finial
  P.ico(5.2, 0, 0.6, 0, 0x8d9494, 1.25, 0.7, 1.25);
  for (const [rx, rz, s, h] of [[3.4, 1.6, 1.6, 0.5], [-2.8, -2.2, 1.3, 0.45],
    [1.2, 3.0, 1.1, 0.4], [-1.6, 2.6, 0.9, 0.35]])
    P.ico(s, rx, 0.9, rz, 0x848b8b, 1.3, h, 1.15);                    // angular boulders
  P.box(2.6, 0.8, 2.6, 0, 3.4, 0, 0x8d9494);
  let y = 4.2, w = 1.9;
  for (let i = 0; i < 5; i++) {
    P.box(w, 1.6, w, 0, y, 0, 0x8d9494);
    for (let k = 0; k < 4; k++) {                                     // white plaques
      const a = k * Math.PI / 2;
      P.box(w * 0.5, 1.05, 0.08, Math.sin(a) * (w / 2 + 0.04), y + 0.3, Math.cos(a) * (w / 2 + 0.04), C.white, a);
    }
    P.box(w + 0.3, 0.18, w + 0.3, 0, y + 1.6, 0, C.stoneDk);
    y += 1.78; w *= 0.86;
  }
  P.cyl(0.05, 0.3, 0.7, 8, 0, y, 0, 0x8d9494);                        // lotus-bud finial
  P.ico(0.24, 0, y + 0.95, 0, 0x9aa1a1, 1, 1.5, 1);
}

// Đài Nghiên gate: arch with an ink-slab on three frogs
function daiNghien(P) {
  P.box(4.8, 3.6, 1.6, 0, 0, 0, C.stone);
  P.arch(1.8, 2.6, 0, 0, 0.82); P.arch(1.8, 2.6, 0, 0, -0.82);
  P.box(5.2, 0.3, 2.0, 0, 3.6, 0, C.stoneDk);
  for (const x of [-1.1, 0, 1.1]) P.ico(0.35, x, 4.1, 0, C.stoneDk, 1.2, 0.8, 1);
  P.box(2.9, 0.35, 1.5, 0, 4.4, 0, 0x55524c);
}

// cầu Thê Húc — gently bowed vermilion footbridge along A->B (world coords).
// Photo-verified fixes (reference notes): brighter vermilion #c62d20, 13 pairs
// of slim ROUND legs leaning inward, white band where they meet the water,
// X-cross rails ~1.05 m, narrow 2.6 m deck.
function theHuc(S, A, B) {
  const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz);
  const ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
  const n = 18, w = 2.6, rise = 2.4, y0 = 0.55, bow = L * 0.03;
  const ang = Math.atan2(-uz, ux), rl = w / 2 - 0.1;
  const yAt = (t) => y0 + rise * Math.sin(Math.PI * t);
  const off = (t) => bow * Math.sin(Math.PI * t);            // slight bow in plan
  const pt = (t) => { const o = off(t); return [A[0] + dx * t + nx * o, A[1] + dz * t + nz * o]; };
  const VER = 0xc62d20, VERD = 0x8f231a;
  // oriented box beam from p0 to p1
  const beam = (p0, p1, th, hex) => {
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    if (len < 0.05) return;
    const g = new T.BoxGeometry(len, th, th);
    g.rotateZ(Math.atan2(p1[1] - p0[1], Math.hypot(p1[0] - p0[0], p1[2] - p0[2])));
    g.rotateY(Math.atan2(-(p1[2] - p0[2]), p1[0] - p0[0]));
    g.translate((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2);
    S.add(g, hex);
  };
  for (let i = 0; i < n; i++) {                              // deck segments
    const t0 = i / n, t1 = (i + 1) / n, tm = (t0 + t1) / 2;
    const [mx, mz] = pt(tm), my = (yAt(t0) + yAt(t1)) / 2;
    const seg = Math.hypot(L / n, yAt(t1) - yAt(t0)) + 0.12;
    const pitch = Math.atan2(yAt(t1) - yAt(t0), L / n);
    const deck = new T.BoxGeometry(seg, 0.26, w);
    deck.rotateZ(pitch); deck.rotateY(ang); deck.translate(mx, my, mz);
    S.add(deck, VER);
    const walk = new T.BoxGeometry(seg, 0.1, w - 0.9);       // pale walkway strip
    walk.rotateZ(pitch); walk.rotateY(ang); walk.translate(mx, my + 0.15, mz);
    S.add(walk, 0xcabfa8);
  }
  for (let i = 0; i <= n; i++) {                             // posts, rails, X-cross
    const t = i / n, [px, pz] = pt(t), py = yAt(t);
    for (const s of [-1, 1]) {
      const post = new T.BoxGeometry(0.12, 1.12, 0.12);
      post.translate(px + nx * s * rl, py + 0.56, pz + nz * s * rl);
      S.add(post, VER);
    }
    if (i < n) {
      const t2 = (i + 1) / n, [qx, qz] = pt(t2), qy = yAt(t2);
      for (const s of [-1, 1]) {
        const a = [px + nx * s * rl, py + 1.06, pz + nz * s * rl];
        const b = [qx + nx * s * rl, qy + 1.06, qz + nz * s * rl];
        beam(a, b, 0.13, VER);
        beam([a[0], py + 0.18, a[2]], [b[0], qy + 1.0, b[2]], 0.07, VERD);
        beam([a[0], py + 1.0, a[2]], [b[0], qy + 0.18, b[2]], 0.07, VERD);
      }
    }
  }
  const zOut = w / 2 + 0.35, zIn = w / 2 - 0.15, m = 14;     // slim round legs
  for (let i = 1; i < m; i++) {
    const t = i / m, [px, pz] = pt(t), hLeg = yAt(t) - 0.15;
    for (const s of [-1, 1]) {
      const zm = s * (zOut + zIn) / 2;
      const g = new T.CylinderGeometry(0.09, 0.11, hLeg, 6);
      g.rotateX(Math.atan2(s * (zIn - zOut), hLeg));         // lean inward going up
      g.rotateY(ang);
      g.translate(px + nx * zm, 0.05 + hLeg / 2, pz + nz * zm);
      S.add(g, VER);
      const b = new T.CylinderGeometry(0.13, 0.13, 0.85, 6); // white waterline band
      b.translate(px + nx * zm, 0.5, pz + nz * zm);
      S.add(b, C.white);
    }
  }
}

// Nhà thờ Lớn (St Joseph): weathered dark stone, twin square towers, rose window
function church(P, W, D) {
  // ref: Commons "Hanoi St Joseph's cathedral.jpg" — towers take ~1/3 of the
  // facade each, flat crenellated tops, rows of lancet triplets
  const tw = Math.max(6.4, W * 0.36), tz = D / 2 - tw / 2, tx = W / 2 - tw / 2, TH = 31.5;
  for (const s of [-1, 1]) {
    P.box(tw, TH, tw, s * tx, 0, tz, C.church);
    for (const y of [7.5, 14.5, 21.5, 28.5]) P.box(tw + 0.3, 0.4, tw + 0.3, s * tx, y, tz, C.churchDk);
    for (const [y, h] of [[8.4, 4.6], [15.4, 4.6], [22.4, 5.2]])        // lancet triplets
      for (const k of [-1, 0, 1]) P.arch(0.85, h, s * tx + k * tw * 0.27, y, tz + tw / 2 + 0.03, 0x2b2e33);
    P.arch(2.0, 5.0, s * tx, 0.2, tz + tw / 2 + 0.03, 0x3a2a1e);       // side portals
    for (let k = 0; k < 7; k++) for (const e of [-1, 1])                  // crenellation
      P.box(0.45, 1.1, 0.45, s * tx - tw / 2 + 0.3 + k * (tw - 0.6) / 6, TH, tz + e * (tw / 2 - 0.25), C.churchDk);
    for (const cx of [-1, 1]) for (const cz of [-1, 1])
      P.box(0.7, 2.2, 0.7, s * tx + cx * (tw / 2 - 0.35), TH, tz + cz * (tw / 2 - 0.35), C.churchDk);
  }
  // clock under the central gable + Regina Pacis statue in the forecourt
  P.cyl(1.0, 1.0, 0.15, 16, 0, 0, 0, 0xe8e4da).rotateX(Math.PI / 2).translate(0, 19.4, D / 2 + 0.06);
  P.box(1.2, 3.5, 1.2, 0, 0, D / 2 + 9, 0xd8d0bc);
  P.box(0.6, 1.9, 0.6, 0, 3.5, D / 2 + 9, C.gold);
  // forecourt: flush stone paving, low kerb walls, clipped hedges, bowl planters
  P.box(W * 0.95, 0.12, 16, 0, -0.06, D / 2 + 10, 0xb6b0a2);
  for (const s of [-1, 1]) {
    P.box(0.5, 0.7, 16, s * W * 0.475, 0, D / 2 + 10, C.churchDk);
    P.box(3.4, 1.1, 1.2, s * W * 0.26, 0, D / 2 + 6.5, C.leafA);
    P.cyl(1.6, 1.2, 1.0, 10, s * W * 0.40, 0, D / 2 + 12.5, 0xd8d2c4);
    P.ico(1.3, s * W * 0.40, 1.5, D / 2 + 12.5, C.leafC, 1.1, 0.8, 1.1);
  }
  const fw = W - 2 * tw;
  P.box(fw, 20, 2.2, 0, 0, D / 2 - 1.1, C.church);                   // central facade
  P.gable(2.2, fw, 4.5, 0, 20, D / 2 - 1.1, C.church, Math.PI / 2);
  P.box(0.35, 3.4, 0.35, 0, 24.3, D / 2 - 1.1, C.churchDk);           // cross
  P.box(1.8, 0.35, 0.35, 0, 26.3, D / 2 - 1.1, C.churchDk);
  P.cyl(2.5, 2.5, 0.2, 20, 0, 0, 0, C.dark).rotateX(Math.PI / 2).translate(0, 13.5, D / 2 + 0.05);
  P.cyl(2.9, 2.9, 0.15, 20, 0, 0, 0, C.churchDk).rotateX(Math.PI / 2).translate(0, 13.5, D / 2);
  P.box(0.9, 2.3, 0.4, 0, 17.2, D / 2 + 0.12, 0xe8e4da);              // niche statue
  P.ico(0.3, 0, 18.5, D / 2 + 0.12, 0xe8e4da);
  P.arch(3.2, 7.0, 0, 0.2, D / 2 + 0.03);                             // main portal
  for (const x of [-2.6, 2.6]) P.arch(1.2, 3.8, x, 8.2, D / 2 + 0.03);
  // nave + aisles + apse
  const nl = D - tw - 6;
  P.box(W - 6, 17, nl, 0, 0, tz - tw / 2 - nl / 2, C.church);
  P.gable(nl, W - 5, 5.5, 0, 17, tz - tw / 2 - nl / 2, C.slate, Math.PI / 2);
  for (const s of [-1, 1]) {
    P.box(3, 9, nl, s * (W / 2 - 1.5), 0, tz - tw / 2 - nl / 2, C.churchDk);
    for (let i = 0; i < 6; i++) P.arch(1.3, 5, 0, 0, 0.001).rotateY(s * Math.PI / 2).translate(s * (W / 2 - 3) - s * 0.0, 9.5, tz - tw / 2 - 4 - i * (nl - 6) / 5);
  }
  P.cyl(W / 2 - 3, W / 2 - 3, 15, 12, 0, 0, -D / 2 + 6, C.churchDk);
  P.cyl(0.5, W / 2 - 2.5, 5, 12, 0, 15, -D / 2 + 6, C.slate);
  // L09: forecourt plaza — trees + urns (duplicate paving/side-wall boxes removed:
  // already drawn above at identical coords, coplanar z-fight)
  for (const s of [-1, 1]) {
    P.cyl(0.14, 0.2, 1.8, 6, s * W * 0.36, 0, D / 2 + 15, C.trunk);
    P.ico(1.5, s * W * 0.36, 2.6, D / 2 + 15, C.leafA, 1, 1.1, 1);
  }
  for (const s of [-1, 1]) {                                          // white urn planters
    P.cyl(0.45, 0.3, 1.0, 8, s * W * 0.16, 0, D / 2 + 6.5, 0xd9d4c8);
    P.cyl(1.15, 0.75, 0.55, 10, s * W * 0.16, 1.0, D / 2 + 6.5, 0xe2ddd2);
    P.ico(0.85, s * W * 0.16, 1.9, D / 2 + 6.5, C.leafB, 1, 0.75, 1);
  }
  // L09: square enrichment — paving joints, benches, lamp standards, gate piers
  P.box(0.6, 0.02, 16, 0, 0.055, D / 2 + 10, 0x9a948a);               // central axis strip
  for (const zj of [5, 15]) P.box(W * 0.95, 0.02, 0.18, 0, 0.055, D / 2 + zj, 0x9a948a);
  for (const s of [-1, 1]) {                                          // benches facing the axis
    P.box(0.55, 0.1, 1.9, s * W * 0.30, 0.4, D / 2 + 11.5, 0x7a4a30);
    P.box(0.5, 0.4, 0.16, s * W * 0.30, 0, D / 2 + 10.75, 0x55504a);
    P.box(0.5, 0.4, 0.16, s * W * 0.30, 0, D / 2 + 12.25, 0x55504a);
    P.box(0.08, 0.55, 1.9, s * (W * 0.30 + 0.24), 0.5, D / 2 + 11.5, 0x7a4a30);
  }
  for (const s of [-1, 1]) {                                          // lamp standards
    P.cyl(0.06, 0.09, 3.0, 6, s * W * 0.20, 0, D / 2 + 16.5, 0x2e2a26);
    P.box(0.34, 0.4, 0.34, s * W * 0.20, 3.0, D / 2 + 16.5, 0xd8cfa8);
    P.box(0.44, 0.08, 0.44, s * W * 0.20, 3.4, D / 2 + 16.5, 0x2e2a26);
  }
  for (const s of [-1, 1]) {                                          // entrance gate piers
    P.box(0.6, 1.4, 0.6, s * W * 0.44, 0, D / 2 + 17.3, 0xd8d0bc);
    P.box(0.78, 0.14, 0.78, s * W * 0.44, 1.4, D / 2 + 17.3, C.granite);
    P.ico(0.2, s * W * 0.44, 1.72, D / 2 + 17.3, C.granite);
  }
}

// Bưu điện Hà Nội: long modernist block, vertical window strips, clock tower
function postOffice(P, W, D) {
  const H = 17;
  P.box(W, H, D, 0, 0, 0, 0xc9a35a);                                   // ochre colonial body
  const n = Math.floor(W / 3.2);
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * (W / n);
    if (Math.abs(x) < 7) continue;
    for (let f = 0; f < 3; f++) {
      P.arch(1.5, 3.0, x, 4.2 + f * 4.0, D / 2 + 0.03, 0x3c4650);
      P.box(1.9, 0.22, 0.12, x, 4.0 + f * 4.0, D / 2 + 0.05, 0xf2efe4);
    }
  }
  for (const y of [3.6, 7.6, 11.6]) P.box(W + 0.3, 0.3, D + 0.3, 0, y, 0, 0xf2efe4);
  P.box(W + 0.4, 0.6, D + 0.4, 0, H, 0, 0xf2efe4);
  P.box(W - 4, 3.0, 0.1, 0, 0, D / 2 + 0.03, 0x2f3540);                // ground glazing
  // clock tower on the facade centre
  P.box(10, 33, 7, 0, 0, D / 2 - 2, 0xc9a35a);
  P.box(10.6, 0.6, 7.6, 0, 33, D / 2 - 2, 0xf2efe4);
  P.cyl(2.3, 2.3, 0.2, 24, 0, 0, 0, C.white).rotateX(Math.PI / 2).translate(0, 28, D / 2 + 1.6);
  P.box(0.18, 1.7, 0.1, 0, 28.6, D / 2 + 1.75, C.dark);
  P.box(1.2, 0.18, 0.1, 0.5, 28, D / 2 + 1.75, C.dark);
  for (let k = 0; k < 4; k++) P.box(1.3, 18, 0.1, (k - 1.5) * 2.2, 6, D / 2 + 1.52, 0x3c4650);
}

// Tháp Hòa Phong: 3-tier faded red-brick tower with arches
function hoaPhong(P, W) {
  let y = 0, w = W;
  for (let i = 0; i < 3; i++) {
    const h = i === 0 ? 5.5 : 3.6;
    P.box(w, h, w, 0, y, 0, i === 0 ? 0xa4603f : 0x9c5a3c);
    for (let k = 0; k < 4; k++) P.arch(w * 0.42, h * 0.7, 0, 0, 0.001).translate(0, y + 0.3, w / 2 + 0.02).rotateY(k * Math.PI / 2);
    P.box(w + 0.8, 0.35, w + 0.8, 0, y + h, 0, C.stoneDk);
    P.hip(w + 1.2, w + 1.2, 0.9, 0, y + h + 0.3, 0, C.tile);
    y += h + 1.1; w *= 0.8;
  }
  P.cyl(0.05, 0.25, 1.2, 6, 0, y, 0, C.gold);
}

// Chợ Đồng Xuân: big hall, 5-bay arched facade with pediments
function dongXuan(P, W, D) {
  P.box(W, 11, D, 0, 0, 0, 0xcfbf98);
  for (let i = 0; i < 6; i++) P.gable(W - 2, D / 6 + 1, 3.2, 0, 11, -D / 2 + (i + 0.5) * D / 6, 0x8f9498);  // sawtooth roofs
  const bays = 5, bw = W / bays;
  for (let i = 0; i < bays; i++) {
    const x = -W / 2 + (i + 0.5) * bw, mid = i === 2;
    const h = mid ? 16 : 13.5;
    P.box(bw - 0.6, h, 1.6, x, 0, D / 2 + 0.6, 0xe3d3a5);
    P.gable(1.6, bw - 0.6, mid ? 4 : 3, x, h, D / 2 + 0.6, 0xe3d3a5, Math.PI / 2);
    P.arch(bw * 0.55, mid ? 11 : 9, x, 0, D / 2 + 1.42);
    P.box(bw * 0.35, 0.5, 0.2, x, mid ? 12.2 : 10.2, D / 2 + 1.45, 0x7a5c32);
  }
  for (let i = 0; i <= bays; i++) P.box(1.2, 15, 2.2, -W / 2 + i * bw, 0, D / 2 + 0.6, 0xd4c290);
}

// Văn Miếu Môn: small brick temple hall on a stylobate, curved tile roofs
function vanMieuMon(P, W, D) {
  const w = Math.min(W, 9), d = Math.min(D, 9);
  P.box(w + 2.4, 0.9, d + 2.4, 0, 0, 0, C.stoneDk);
  P.box(w + 1.2, 0.5, d + 1.2, 0, 0.9, 0, C.brick);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.cyl(0.22, 0.26, 3.4, 8, sx * (w / 2 - 0.4), 1.4, sz * (d / 2 - 0.4), C.lacquer);
  for (const s of [-1, 1]) for (const k of [-1, 0, 1])
    P.cyl(0.2, 0.24, 3.4, 8, k * (w / 2 - 0.4), 1.4, s * (d / 2 - 0.4), C.lacquer);
  P.box(w, 3.4, d, 0, 1.4, 0, 0x8a4632);
  P.arch(2.2, 3.0, 0, 1.5, d / 2 + 0.02, 0x2a2018);
  P.box(w + 2.6, 0.5, d + 2.6, 0, 4.8, 0, C.lacquerDk);
  P.hip(w + 3.4, d + 3.4, 2.6, 0, 5.3, 0, C.tile);
  P.hip(w * 0.55, d * 0.55, 1.5, 0, 7.4, 0, C.tileDk);
  P.box(0.25, 1.1, 0.25, 0, 8.7, 0, C.gold);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * (w / 2 + 1.5), 5.4, sz * (d / 2 + 1.5), C.tileDk);
}

// Thủy Tạ: colonial lakeside villa, two storeys of arcades under a hip roof
function thuyTa(P, W, D) {
  P.box(W + 2, 1.2, D + 2, 0, 0, 0, 0x8d8a80);
  P.box(W, 7.2, D, 0, 1.2, 0, 0xe9dfc6);
  const n = Math.max(4, Math.floor(W / 4));
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * (W / n);
    for (let f = 0; f < 2; f++) {
      P.arch(2.4, 2.6, x, 1.8 + f * 3.4, D / 2 + 0.03, 0x37424a);
      P.arch(2.4, 2.6, x, 1.8 + f * 3.4, -D / 2 - 0.03, 0x37424a);
    }
  }
  P.box(W + 0.4, 0.5, D + 0.4, 0, 4.6, 0, 0xf4f0e4);
  P.box(W + 0.6, 0.6, D + 0.6, 0, 8.4, 0, 0xf4f0e4);
  P.hip(W + 1.4, D + 1.4, 2.4, 0, 9.0, 0, 0x5a4a3a);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = (i - 1) * (W / 4);
    P.box(1.2, 1.0, 0.6, x, 9.2, s * (D / 2 - 1.2), 0xf4f0e4);
    P.box(0.8, 0.7, 0.2, x, 9.3, s * (D / 2 - 0.85), 0x37424a);
  }
  P.box(W * 0.8, 0.12, 3, 0, 1.2, D / 2 + 2.5, 0xcfc9bc);            // lake terrace
  for (let i = 0; i <= 8; i++) P.box(0.12, 0.9, 0.12, -W * 0.4 + i * (W * 0.8) / 8, 1.32, D / 2 + 3.9, 0xf4f0e4);
  P.box(W * 0.8, 0.1, 0.14, 0, 2.15, D / 2 + 3.9, 0xf4f0e4);
}

// Ô Quan Chưởng: gate block with arched passage + upper watch-house
function oqc(P, W, D) {
  const pw = 3.6;
  for (const s of [-1, 1]) P.box(W / 2 - pw / 2, 5.2, D, s * (W / 4 + pw / 4), 0, 0, 0xa8946a);
  P.box(pw, 1.6, D, 0, 3.6, 0, 0xa8946a);
  P.arch(pw, 4.1, 0, 0, D / 2 + 0.02, 0x2a241c); P.arch(pw, 4.1, 0, 0, -D / 2 - 0.02, 0x2a241c);
  P.box(W + 0.4, 0.4, D + 0.4, 0, 5.2, 0, C.stoneDk);
  P.box(W * 0.55, 2.8, D * 0.7, 0, 5.6, 0, 0xb69f70);
  for (let k = -1; k <= 1; k++) P.box(1.0, 1.1, 0.1, k * 2.2, 6.6, D * 0.35 + 0.03, C.dark);
  P.gable(W * 0.55 + 1.4, D * 0.7 + 1.6, 2.2, 0, 8.4, 0, C.tile);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.horn(sx * (W * 0.275 + 0.6), 8.5, sz * (D * 0.35 + 0.7), C.tileDk);
  P.box(2.6, 0.8, 0.1, 0, 4.25, D / 2 + 0.05, 0x3a3226);              // name plaque
}

// Cột cờ Hà Nội: three stepped brick platforms + octagonal tower + flag
function cotCo(P, W) {
  // Hanoi Flag Tower: stepped brick pyramid, blind arches, round kiosk + pole
  const BR = 0xa8957a, BR2 = 0xb09e82;
  P.box(W, 4.6, W, 0, 0, 0, BR);                       // tier 1
  P.box(W * 0.74, 4.6, W * 0.74, 0, 4.6, 0, BR2);      // tier 2
  P.box(W * 0.52, 4.6, W * 0.52, 0, 9.2, 0, BR);       // tier 3
  P.box(W * 0.34, 4.2, W * 0.34, 0, 13.8, 0, BR2);     // tier 4
  P.box(W * 0.2, 1.7, W * 0.2, 0, 18.0, 0, BR);        // cap block
  for (let k = 0; k < 4; k++)                          // blind arch niches, tier 1
    P.arch(2.2, 3.4, 0, 0, 0.001).translate(0, 0.7, W * 0.5 + 0.02).rotateY(k * Math.PI / 2);
  P.box(W * 0.78, 0.35, W * 0.78, 0, 4.6, 0, C.stoneDk);   // cornice bands
  P.box(W * 0.56, 0.35, W * 0.56, 0, 9.2, 0, C.stoneDk);
  P.box(W * 0.37, 0.35, W * 0.37, 0, 13.8, 0, C.stoneDk);
  P.cyl(1.5, 1.7, 2.2, 10, 0, 19.7, 0, BR2, Math.PI / 10);   // round kiosk
  P.cyl(1.9, 1.9, 0.35, 10, 0, 21.9, 0, C.stoneDk, Math.PI / 10);
  P.cyl(0.1, 0.14, 7.5, 6, 0, 22.2, 0, 0xd0d0d0);
  P.box(0.06, 2.4, 3.6, 0, 27.4, 1.8, C.flag);
}

// Lăng Bác: granite stepped base, colonnade, flat stepped roof
function lang(P, W, D) {
  const base = 0x7f807b, grey = 0xa9aaa2, red = 0x8f5138;
  P.box(W, 4.9, D, 0, 0, 0, base);                                    // three solid granite steps
  P.box(W * 0.82, 1.9, D * 0.82, 0, 4.9, 0, 0x888983);
  P.box(W * 0.66, 1.9, D * 0.66, 0, 6.8, 0, base);
  for (let k = 1; k < 5; k++) P.box(W + 0.06, 0.06, D + 0.06, 0, k, 0, 0x646560);  // stone courses
  const w = W * 0.58, d = D * 0.58;
  P.box(w - 3.4, 8.8, d - 3.4, 0, 8.7, 0, red);                       // dark-red granite chamber
  const n = 6;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {              // square columns, 6 a side
    const t = -0.5 + i / (n - 1);
    P.box(1.25, 8.8, 1.25, t * (w - 1.3), 8.7, s * (d - 1.3) / 2, grey);
    if (i > 0 && i < n - 1) P.box(1.25, 8.8, 1.25, s * (w - 1.3) / 2, 8.7, t * (d - 1.3), grey);
  }
  P.box(w + 0.5, 1.5, d + 0.5, 0, 17.5, 0, grey);                     // entablature
  P.box(w * 0.52, 0.85, 0.18, 0, 17.85, (d + 0.5) / 2 + 0.03, 0x6d241a); // CHỦ TỊCH HỒ CHÍ MINH band
  P.box(w + 2.6, 1.2, d + 2.6, 0, 19.0, 0, 0x9a998c);                 // flat slab roof, overhang
  P.box(w + 0.2, 0.45, d + 0.2, 0, 20.2, 0, 0x8f8e82);                // roof coping
  P.box(4.4, 3.6, 0.3, 0, 0, D / 2 + 0.1, 0x5f605b);                  // portal
  P.box(2.6, 2.9, 0.3, 0, 0, D / 2 + 0.2, 0xa5581f);
  for (const s of [-1, 1]) P.box(W * 0.36, 2.2, 4, s * W * 0.3, 0, D / 2 + 2, 0x888983);  // tribunes
  // Ba Đình square set: pale paving, low white banner wall + teal/red band, flagpoles
  P.box(W * 1.5, 0.12, 22, 0, -0.06, D / 2 + 13, 0xcfc9bc);
  for (const sx of [-1, 1]) {  // banner wall split in two: the axis opens through the middle
    P.box(W * 0.56, 2.4, 0.5, sx * W * 0.37, 0, D / 2 + 22, C.white);
    P.box(W * 0.56, 0.95, 0.56, sx * W * 0.37, 1.35, D / 2 + 22, 0x8fd0c4);
    P.box(W * 0.54, 0.35, 0.6, sx * W * 0.37, 1.62, D / 2 + 22, 0xd8261c);
  }
  for (let i = 0; i < 6; i++) P.cyl(0.07, 0.09, 7, 6, -W * 0.5 + i * W * 0.2, 0, D / 2 + 24, 0xb9b4a6);
  // L10 forecourt: portal steps, flower beds, lamp standards
  for (let i = 0; i < 3; i++) P.box(W * 0.3, 0.16, 1.1, 0, i * 0.16, D / 2 + 1.0 - i * 0.4, 0x9a998c);
  for (const sx of [-1, 1]) {
    P.box(6.0, 0.5, 4.6, sx * 9.5, 0, D / 2 + 7.5, 0x8a8578);
    P.ico(1.5, sx * 9.5 - 1.6, 1.1, D / 2 + 7.5, 0x4f7040, 1, 0.85, 1);
    P.ico(1.3, sx * 9.5 + 1.7, 1.0, D / 2 + 6.6, 0x567a46, 1, 0.8, 1);
    P.ico(1.2, sx * 9.5 + 0.4, 1.0, D / 2 + 8.8, 0x4a6b3a, 1, 0.75, 1);
    for (const bx of [-1.8, 1.8]) P.box(0.5, 0.3, 0.5, sx * 9.5 + bx, 0.5, D / 2 + 7.5 + (bx > 0 ? 1.2 : -1.2), 0xc23a2e);
    for (const zz of [D / 2 + 6, D / 2 + 14]) {
      P.cyl(0.08, 0.11, 4.6, 6, sx * W * 0.42, 0, zz, 0x6a6f74);
      P.box(0.5, 0.34, 0.5, sx * W * 0.42, 4.6, zz, 0xd8cfa8);
    }
  }
  // L10 square axis toward the flagpole (local +z 95 = world f.x+95 where flagpole() lands)
  P.box(W * 1.15, 0.12, 66, 0, -0.062, D / 2 + 57, 0xc9c3b6);   // paving band 2: +24..+90
  for (const jz of [38, 52, 66, 80]) P.box(W * 1.15, 0.13, 0.3, 0, -0.055, D / 2 + jz, 0xb5afa0);
  P.box(7, 0.06, 93, 0, 0.01, D / 2 + 48.5, 0xd8d2c4);          // central axis strip +2..+95
  for (const sx of [-1, 1]) {
    P.box(1.8, 0.45, 56, sx * 5.5, 0, D / 2 + 58, 0x8a8578);    // hedges flanking the axis
    P.box(1.5, 0.55, 55, sx * 5.5, 0.4, D / 2 + 58, 0x4a6b3a);
    for (const zz of [34, 50, 66, 82]) {                        // square lamp rows
      P.cyl(0.08, 0.11, 5.0, 6, sx * W * 0.44, 0, D / 2 + zz, 0x6a6f74);
      P.box(0.5, 0.34, 0.5, sx * W * 0.44, 5.0, D / 2 + zz, 0xd8cfa8);
    }
    for (const zz of [42, 74]) {                                // trees on the grass margins
      P.cyl(0.18, 0.26, 2.6, 6, sx * W * 0.62, 0, D / 2 + zz, 0x5a4632);
      P.ico(2.6, sx * W * 0.62, 4.4, D / 2 + zz, 0x4f7040, 1, 1.15, 1);
    }
  }
  P.cyl(9.2, 9.2, 0.1, 20, 0, -0.05, 95, 0xbdb7a8);             // flagpole apron
  P.cyl(8.4, 8.4, 0.18, 20, 0, -0.03, 95, 0xd6d0c2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    P.cyl(0.11, 0.13, 0.85, 6, Math.cos(a) * 6.8, 0.15, 95 + Math.sin(a) * 6.8, 0x9a998c);
  }
}

// Trấn Quốc: 11-tier red-brown stupa + small hall
function tranQuoc(P, W, D) {
  // Trấn Quốc: golden 7-tier stupa on the lake island, white island
  // balustrade, yellow gate pavilion with swept roof (photo ref)
  const GX = 0xd9a441, GD = 0xb7862f, YL = 0xd9b64a;
  P.box(W, 0.5, D, 0, 0, 0, C.stone);                                   // island terrace
  const bx = W / 2 - 0.3, bz = D / 2 - 0.3;
  for (let x = -bx; x <= bx; x += 1.7) for (const z of [-bz, bz])
    P.box(0.18, 1.0, 0.18, x, 0.5, z, 0xd8d4c8);                        // balustrade posts
  for (let z = -bz; z <= bz; z += 1.7) for (const x of [-bx, bx])
    P.box(0.18, 1.0, 0.18, x, 0.5, z, 0xd8d4c8);
  for (const z of [-bz, bz]) P.box(W - 0.4, 0.16, 0.24, 0, 1.5, z, 0xe2ded2);
  for (const x of [-bx, bx]) P.box(0.24, 0.16, D - 0.4, x, 1.5, 0, 0xe2ded2);
  const sz = D * 0.1;
  P.box(5.4, 1.3, 5.4, 0, 0.5, sz, C.stoneDk);                          // stupa stylobate
  let y = 1.8, w = 4.2;
  for (let i = 0; i < 7; i++) {
    P.box(w, 1.5, w, 0, y, sz, GX);                                     // tier body
    P.box(w + 0.8, 0.22, w + 0.8, 0, y + 1.5, sz, GD);                  // eave slab
    P.box(w + 0.45, 0.34, w + 0.45, 0, y + 1.72, sz, GD);               // balcony rim
    y += 1.95; w *= 0.88;
  }
  P.cyl(0.06, 0.55, 3.2, 8, 0, y, sz, GX);                              // spire
  P.ico(0.26, 0, y + 3.2, sz, C.gold, 1, 1.6, 1);
  const gz = -D * 0.3;
  P.box(W * 0.34, 3.4, 3.2, 0, 0.5, gz, YL);                            // gate pavilion
  P.arch(2.2, 2.8, 0, 0.5, gz + 1.62, 0x2a2018);
  P.hip(W * 0.42, 4.8, 1.7, 0, 3.9, gz, C.tile);
  for (const sx of [-1, 1]) P.horn(sx * (W * 0.21 + 0.4), 4.0, gz, C.tileDk);
  for (const s of [-1, 1]) P.box(W * 0.2, 2.2, 0.4, s * W * 0.36, 0.5, gz, C.ochre);
  P.box(W * 0.3, 3.0, D * 0.22, -W * 0.3, 0.5, -D * 0.05, YL);          // side hall
  P.gable(W * 0.34, D * 0.26, 1.8, -W * 0.3, 3.5, -D * 0.05, C.tile);
}

// Nhà hát Lớn: cream opera house, arched loggia front, slate mansard + dome
function opera(P, W, D) {
  const Y = 0xe2d5b2, YL = 0xdccda6, T_ = 0xece2c8, SL = 0x474d57;   // cream stone (photo)
  const H = Math.min(W, D) * 0.45, zf = D / 2, gh = H * 0.36, colH = H * 0.46, eY = gh + colH;  // ground floor / order / entablature (H keyed to the SHORT side: the 80x41 ring keeps its ~18 m silhouette when the facade runs on the long side)
  const pw = W * 0.23, lw = W - 2 * pw;
  // curved four-sided slate dome with stone lantern and spire (w = square side)
  const dome = (x, z, w, y, h) => {
    const pts = [[1, 0], [0.97, 0.2], [0.86, 0.45], [0.66, 0.7], [0.36, 0.9], [0.12, 1]]
      .map(([r, t]) => new T.Vector2(r * w * Math.SQRT1_2, t * h));
    const g = new T.LatheGeometry(pts, 4).toNonIndexed();
    g.rotateY(Math.PI / 4); g.computeVertexNormals(); g.translate(x, y, z);
    P.put(g, SL);
    P.cyl(w * 0.1, w * 0.13, h * 0.3, 8, x, y + h, z, T_);
    P.cyl(0.06, w * 0.09, h * 0.35, 8, x, y + h * 1.3, z, SL);
    P.cyl(0.05, 0.05, h * 0.6, 5, x, y + h * 1.6, z, 0x8c8c88);
    P.cyl(w * 0.14, w * 0.14, 0.5, 12, 0, 0, 0, T_).rotateX(Math.PI / 2).translate(x, y + h * 0.38, z + w * 0.47);   // œil-de-boeuf
    P.cyl(w * 0.09, w * 0.09, 0.55, 12, 0, 0, 0, C.dark).rotateX(Math.PI / 2).translate(x, y + h * 0.38, z + w * 0.48);
  };
  // auditorium and stage behind the front block
  P.box(W * 0.8, H * 0.86, D * 0.94, 0, 0, -D * 0.03, YL);
  P.box(W, H * 0.7, D * 0.3, 0, 0, -D * 0.05, YL);
  P.box(W * 0.82, 0.8, D * 0.94, 0, H * 0.86, -D * 0.03, T_);
  P.hip(W * 0.8, D * 0.5, H * 0.34, 0, H * 0.86 + 0.8, D * 0.1, SL);  // auditorium roof
  P.box(W * 0.6, H * 1.15, D * 0.24, 0, 0, -D * 0.32, YL);            // fly tower
  P.hip(W * 0.64, D * 0.27, H * 0.3, 0, H * 1.15, -D * 0.32, SL);
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {             // side windows + pilasters, two floors
    const z = -D * 0.46 + i * D * 0.07;
    const wx = i > 4 && i < 8 ? W / 2 : W * 0.4;
    if (i > 2) { P.box(0.12, 3.6, 1.5, s * (wx + 0.04), gh + 1.2, z, C.dark); P.box(0.12, 2.8, 1.5, s * (wx + 0.04), 1.2, z, C.dark); }
    P.box(0.35, H * 0.7, 0.8, s * wx, 0, z + D * 0.035, T_);
  }
  // front block: recessed five-bay loggia between two pavilions
  const bd = 11;
  P.box(W, H - 0.5, bd - 3.6, 0, 0, zf - 3.6 - (bd - 3.6) / 2, YL);
  P.box(lw, gh, 3.6, 0, 0, zf - 1.8, Y);                              // loggia floor over the arcade
  for (let k = 1; k < 6; k++) P.box(W + 0.12, 0.1, 0.4, 0, k * gh / 6, zf - 0.14, 0xb98d35); // rustication
  P.box(W + 0.6, 0.5, 4.6, 0, gh - 0.1, zf - 2, T_);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * lw / 5;
    P.arch(lw / 5 * 0.56, gh * 0.82, x, 0, zf + 0.04);                // street arcade
    P.arch(lw / 5 * 0.5, colH * 0.6, x, gh + 0.6, zf - 3.55, 0x3a2a1c); // loggia doors
    P.arch(lw / 5 * 0.72, colH * 0.72, x, gh + 0.45, zf - 3.58, T_);
    P.box(lw / 5 * 0.66, 0.35, 1.5, x, gh + 0.2, zf + 0.5, T_);       // balconies
    P.box(lw / 5 * 0.66, 0.9, 0.15, x, gh + 0.5, zf + 1.2, 0x5c4a3a);
  }
  const column = (x) => {
    P.box(1.35, 1.1, 1.35, x, gh, zf + 0.2, T_);
    P.cyl(0.5, 0.58, colH - 1.9, 12, x, gh + 1.1, zf + 0.2, 0xf1ebdb);
    P.box(1.5, 0.85, 1.4, x, eY - 0.85, zf + 0.2, T_);
  };
  for (let i = 1; i < 5; i++) column((i - 2.5) * lw / 5);
  for (const s of [-1, 1]) {
    const px = s * (W / 2 - pw / 2);
    P.box(pw, H, 4, px, 0, zf - 2, Y);
    for (const o of [-1, 1]) { column(px + o * (pw / 2 - 0.8)); column(px + o * (pw / 2 - 2.1)); }
    P.box(pw * 0.34, colH * 0.62, 0.2, px, gh + 1.6, zf + 0.06, T_);
    P.box(pw * 0.24, colH * 0.5, 0.25, px, gh + 1.9, zf + 0.1, 0x1b1a18);
    P.box(pw * 0.3, gh * 0.5, 0.25, px, 0.6, zf + 0.08, T_);
  }
  // entablature, cornice, balustrade with ball finials
  P.box(W + 0.5, H - eY - 0.6, 5, 0, eY, zf - 2.1, T_);
  for (let i = 0; i < 6; i++) {                                      // red-gold frieze panels
    const x = -lw / 2 + (i + 0.5) * lw / 6;
    P.box(lw / 6 * 0.62, 1.15, 0.14, x, eY + 0.5, zf + 0.42, 0x7a1c14);
    P.box(lw / 6 * 0.62, 0.12, 0.16, x, eY + 1.12, zf + 0.42, 0xc79a3a);
    P.box(lw / 6 * 0.62, 0.12, 0.16, x, eY + 0.44, zf + 0.42, 0xc79a3a);
  }
  P.box(lw * 0.56, 0.75, 0.12, 0, eY + (H - eY) * 0.28, zf + 0.45, 0xc79a3a);  // NHÀ HÁT LỚN HÀ NỘI
  P.box(W + 2.2, 0.75, bd + 1, 0, H - 0.6, zf - bd / 2 + 1, T_);
  for (const zz of [zf - 0.3]) {
    P.box(W, 0.25, 0.4, 0, H + 1.05, zz, T_);
    for (let i = 0; i <= 44; i++) P.box(0.22, 0.95, 0.22, -W / 2 + 0.3 + i * (W - 0.6) / 44, H + 0.12, zz, T_);
    for (let i = 0; i <= 6; i++) { const x = -lw / 2 + i * lw / 6; P.box(0.8, 1.5, 0.8, x, H + 0.1, zz, T_);
      P.cyl(0.16, 0.3, 0.5, 8, x, H + 1.7, zz, T_); P.ico(0.3, x, H + 2.4, zz, T_); }   // urn finials
  }
  for (const s of [-1, 1]) {
    const px = s * (W / 2 - pw / 2);
    P.box(pw, 1.5, pw, px, H + 0.1, zf - pw / 2 - 0.2, T_);
    const dw = Math.min(pw * 0.92, D * 0.22), dh = Math.min(pw * 0.62, D * 0.15);   // dome capped by depth, not facade width
    dome(px, zf - pw / 2 - 0.2, dw, H + 1.6, dh);
    for (const a of [-1, 1]) P.ico(0.5, px + a * (pw / 2 - 0.4), H + 2.1, zf - 0.4, T_);
  }
  dome(0, zf - bd * 0.9, Math.min(lw * 0.34, D * 0.2), H + 0.6, Math.min(lw * 0.22, D * 0.13));
  P.cyl(0.07, 0.09, 8, 6, 0, H + 3, zf - 4, 0x8c8c88);
  P.box(2.6, 1.7, 0.06, 1.35, H + 9, zf - 4, C.flag);
  // forecourt steps + slim apron (no floating facade). The facade now fronts
  // Tràng Tiền ~25 m out: the old W*1.5 apron + kerb + rail posts + trees at
  // zf+10..17 landed in the carriageway (frame_check 2026-12-12: corners
  // 11-19 m north of the centreline), so they are gone — the street's own
  // kerb and tree rows (profile trees 0.8) do the edging and greenery.
  for (let k = 0; k < 4; k++) P.box(lw * 1.02, 0.18 * (4 - k), 0.5, 0, 0, zf + 1.4 + k * 0.5, C.granite);
  P.box(lw * 1.2, 0.12, 6, 0, -0.06, zf + 3, 0xb6b0a2);
}

// ---------- Cầu Long Biên: rusty cantilever truss over the river, brick-arch
// viaduct on land. pts = rail centreline; deckY(x,z) = lifted lane deck height.
function longBien(G, S, pts, deckY, isWater, colliders) {
  const smp = [];   // samples every ~7.5 m along the rail: x, z, ux, uz, y, wet
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.5) continue;
    const n = Math.max(1, Math.round(l / 7.5)), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    for (let k = 0; k < n; k++) {
      const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n;
      smp.push({ x, z, ux, uz, y: deckY(x, z) || 0, wet: isWater(x, z) });
    }
  }
  if (smp.length < 3) return;
  // truss only where the deck is up (over water + ramps' top)
  const HW = 6.3;                       // truss half-width: planes stand on/outside the deck edges (Q15)
  const member = (B, ax, ay, az, bx, by, bz, th, hex) => {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz);
    if (L < 0.05) return;
    const g = new T.BoxGeometry(th, th, L);
    g.lookAt(new T.Vector3(dx, dy, dz));
    g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    B.add(g, hex);
  };
  const RUST = 0x7b4a33, RUST2 = 0x5e3a2a;
  // spans: alternate long (arched) and short; span index from cumulative distance
  let s = 0;
  for (let i = 0; i < smp.length - 1; i++) {
    const p = smp[i], q = smp[i + 1];
    const seg = Math.hypot(q.x - p.x, q.z - p.z);
    const y0 = p.y, y1 = q.y;
    if (y0 > 0.5 || y1 > 0.5) {         // Q15: deck plate closes the open slot between the
      const pg = new T.BoxGeometry(5.0, 0.4, seg + 0.3);   // two roadways wherever the deck is up
      pg.lookAt(new T.Vector3(q.x - p.x, y1 - y0, q.z - p.z));
      pg.translate((p.x + q.x) / 2, (y0 + y1) / 2 - 0.26, (p.z + q.z) / 2);
      S.add(pg, 0x55504a);
    }
    if (y0 < 6 || y1 < 6) { // land viaduct: girder + brick arch piers every 2 samples
      if (y0 > 1.5) {
        member(S, p.x, y0 - 0.8, p.z, q.x, y1 - 0.8, q.z, 3.4, 0x6f655a);
        if (i % 2 === 0) {
          const g = new T.BoxGeometry(3.2, y0 - 1.2, 2.2);
          g.rotateY(Math.atan2(p.ux, p.uz)); g.translate(p.x, (y0 - 1.2) / 2, p.z);
          S.add(g, 0x8a4b36);
        }
      }
      s += seg; continue;
    }
    const SPAN = 120, sp = Math.floor(s / SPAN), t0 = (s % SPAN) / SPAN, t1 = t0 + seg / SPAN;
    const big = sp % 2 === 0;
    const top = (t, y) => y + 5.2 + (big ? 6.5 : 2.5) * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
    const nx = -p.uz, nz = p.ux;
    for (const side of [-1, 1]) {
      const ox = nx * side * HW, oz = nz * side * HW;
      const ax = p.x + ox, az = p.z + oz, bx = q.x + ox, bz = q.z + oz;
      member(G, ax, y0, az, bx, y1, bz, 0.5, RUST);                                   // bottom chord
      member(G, ax, top(t0, y0), az, bx, top(t1, y1), bz, 0.5, RUST);                 // top chord
      member(G, ax, y0, az, ax, top(t0, y0), az, 0.36, RUST2);                        // vertical
      if (i % 2) member(G, ax, y0, az, bx, top(t1, y1), bz, 0.28, RUST2);             // diagonals (X)
      else member(G, ax, top(t0, y0), az, bx, y1, bz, 0.28, RUST2);
    }
    member(G, p.x - nx * HW, top(t0, y0), p.z - nz * HW, p.x + nx * HW, top(t0, y0), p.z + nz * HW, 0.3, RUST2);
    if (i % 2 === 0) member(G, p.x - nx * HW, top(t0, y0), p.z - nz * HW, q.x + nx * HW, top(t1, y1), q.z + nz * HW, 0.18, RUST2);
    member(S, p.x, y0 - 0.25, p.z, q.x, y1 - 0.25, q.z, 0.5, 0x3a3532);              // rail deck / ties
    member(S, p.x, y0 - 1.1, p.z, q.x, y1 - 1.1, q.z, 1.2, 0x55504a);                 // deck girder
    // L07 detail: running rails (1.44 m gauge), edge stringers, timber sleepers
    const rnx = -p.uz * 0.72, rnz = p.ux * 0.72;
    member(G, p.x + rnx, y0 - 0.02, p.z + rnz, q.x + rnx, y1 - 0.02, q.z + rnz, 0.13, 0x767c83);
    member(G, p.x - rnx, y0 - 0.02, p.z - rnz, q.x - rnx, y1 - 0.02, q.z - rnz, 0.13, 0x767c83);
    member(S, p.x - p.uz * 1.15, y0 - 0.28, p.z + p.ux * 1.15, q.x - q.uz * 1.15, y1 - 0.28, q.z + q.ux * 1.15, 0.22, 0x44403a);
    member(S, p.x + p.uz * 1.15, y0 - 0.28, p.z - p.ux * 1.15, q.x + q.uz * 1.15, y1 - 0.28, q.z - q.ux * 1.15, 0.22, 0x44403a);
    if (i % 2 === 0) {
      const sl = new T.BoxGeometry(2.9, 0.14, 0.34);
      sl.rotateY(Math.atan2(p.ux, p.uz)); sl.translate(p.x, y0 - 0.14, p.z);
      S.add(sl, 0x4a3a2b);
    }
    if (p.wet && i % 8 === 0) {   // L07: lamp mast every ~60 m (Q15: on the west footway,
      const mx = p.x - nx * 5.9, mz = p.z - nz * 5.9;   // arm reaching over the roadway)
      member(G, mx, y0, mz, mx, y0 + 3.4, mz, 0.12, 0x3c4045);
      member(G, mx, y0 + 3.3, mz, mx + nx * 1.4, y0 + 3.3, mz + nz * 1.4, 0.09, 0x3c4045);
      const lg = new T.BoxGeometry(0.5, 0.18, 0.28);
      lg.rotateY(Math.atan2(p.ux, p.uz)); lg.translate(mx + nx * 1.25, y0 + 3.16, mz + nz * 1.25);
      S.add(lg, 0xd8cfa8);
    }
    // stone pier at each span joint
    if (Math.floor((s + seg) / SPAN) !== sp && p.wet) {
      const g = new T.BoxGeometry(12.5, y0 + 1.5, 3.6);
      g.rotateY(Math.atan2(p.ux, p.uz) + Math.PI / 2);
      g.translate(q.x, (y0 + 1.5) / 2 - 1.5, q.z);
      S.add(g, 0x8c8578);
      for (const e of [-1, 1]) {   // L07: diamond cutwaters at the pier ends
        const ch = Math.max(2.5, y0 * 0.55);
        const cw = new T.BoxGeometry(2.6, ch, 2.6);
        cw.rotateY(Math.atan2(p.ux, p.uz) + Math.PI * 0.75);
        cw.translate(q.x + p.ux * e * 6.2, ch / 2 - 1.2, q.z + p.uz * e * 6.2);
        S.add(cw, 0x7d7668);
      }
      if (colliders) colliders.add([q.x - 4, -1.5, q.z - 4], [q.x + 4, y0 - 1.6, q.z + 4]);
    }
    s += seg;
  }
  // L07: end abutments + wing walls where the deck meets the banks
  for (const ei of [0, smp.length - 1]) {
    const p = smp[ei];
    if (p.y > 4) continue;
    const ox = ei === 0 ? -p.ux : p.ux, oz = ei === 0 ? -p.uz : p.uz;
    const h = Math.max(3, p.y + 1.6);
    const ab = new T.BoxGeometry(9, h, 7.5);
    ab.rotateY(Math.atan2(p.ux, p.uz) + Math.PI / 2);
    ab.translate(p.x + ox * 4.0, h / 2 - 1.6, p.z + oz * 4.0);
    S.add(ab, 0x6f655a);
    for (const sd of [-1, 1]) {
      const wh = Math.max(2.2, p.y + 0.8);
      const w = new T.BoxGeometry(6.5, wh, 0.9);
      w.rotateY(Math.atan2(p.ux, p.uz) + Math.PI / 2 - sd * 0.5);
      w.translate(p.x + ox * 8.0 + p.uz * sd * 3.2, wh / 2 - 1.4, p.z + oz * 8.0 - p.ux * sd * 3.2);
      S.add(w, 0x7d7466);
    }
  }
}


// Tháp nước Hàng Đậu: round red-brick water tower with cornice bands
function thapNuoc(P, R) {
  P.cyl(R, R * 1.03, 24, 24, 0, 0, 0, 0x94503a);
  for (const y of [5, 12, 19]) P.cyl(R + 0.25, R + 0.25, 0.5, 24, 0, y, 0, 0xb37a5c);
  P.cyl(R + 0.7, R + 0.4, 1.2, 24, 0, 24, 0, 0xb37a5c);
  for (let k = 0; k < 8; k++) P.arch(1.4, 3.0, 0, 0, 0.001).translate(0, 14.5, R + 0.05).rotateY(k * Math.PI / 4);
  for (let k = 0; k < 6; k++) P.arch(2.0, 3.6, 0, 0, 0.001).translate(0, 0.2, R * 1.03 + 0.05).rotateY(k * Math.PI / 3 + 0.3);
  P.cyl(0.6, R + 0.4, 3.0, 24, 0, 25.2, 0, 0x5d5148);
}

// Nhà tù Hỏa Lò: high ochre wall, gate block with dark lettering plaque
// L08: corner guard towers, facade pilasters + window rows, dressed gate with
// piers and hood, extra cell blocks + chimneys on the roof mass.
function hoaLo(P, W, D) {
  P.box(W, 5.5, D, 0, 0, 0, 0xd8c08a);
  P.box(W + 0.3, 0.5, D + 0.3, 0, 5.5, 0, 0x9a8a66);
  P.box(12, 9, 4, 0, 0, D / 2 - 1, 0xe2cc94);
  P.box(13, 0.6, 4.6, 0, 9, D / 2 - 1, 0xb8a272);
  P.arch(4.2, 5.2, 0, 0, D / 2 + 1.03, 0x2a241c);
  P.box(9, 1.3, 0.12, 0, 6.6, D / 2 + 1.05, 0x2f2a22);
  // L08: gate piers + hood over the arch
  for (const sx of [-1, 1]) {
    P.box(1.8, 10.2, 1.8, sx * 7.2, 0, D / 2 - 1, 0xd8c08a);
    P.hip(2.3, 2.3, 0.9, sx * 7.2, 10.2, D / 2 - 1, 0x8a4a33);
  }
  P.box(6.0, 0.35, 1.9, 0, 5.9, D / 2 + 1.5, 0xb8a272);
  // L08: corner guard towers
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tx = sx * (W / 2 - 2.2), tz = sz * (D / 2 - 2.2);
    P.box(3.2, 8.6, 3.2, tx, 0, tz, 0xd8c08a);
    P.box(3.8, 0.4, 3.8, tx, 8.6, tz, 0x9a8a66);
    P.hip(4.2, 4.2, 1.5, tx, 9.0, tz, 0x8a4a33);
    P.box(1.0, 1.3, 0.14, tx, 6.6, tz + sz * 1.62, 0x2f2a22);
  }
  // L08: pilasters on front/back every ~9 m (gate zone clear) + sides
  const nxf = Math.max(2, Math.round(W / 9)), nxz = Math.max(2, Math.round(D / 9));
  for (let k = 1; k < nxf; k++) {
    const x = -W / 2 + k * W / nxf;
    if (Math.abs(x) < 8.5) continue;
    P.box(0.7, 5.0, 0.35, x, 0, D / 2 + 0.16, 0xcdb680);
    P.box(0.7, 5.0, 0.35, x, 0, -D / 2 - 0.16, 0xcdb680);
  }
  for (let k = 1; k < nxz; k++) {
    const z = -D / 2 + k * D / nxz;
    P.box(0.35, 5.0, 0.7, W / 2 + 0.16, 0, z, 0xcdb680);
    P.box(0.35, 5.0, 0.7, -W / 2 - 0.16, 0, z, 0xcdb680);
  }
  // L08: window rows (mid-bay so pilasters never cover them): front 2 rows,
  // back + sides 1 row
  for (let k = 1; k < nxf; k++) {
    const x = -W / 2 + (k + 0.5) * W / nxf;
    if (Math.abs(x) < 8.5) continue;
    P.box(1.2, 1.5, 0.12, x, 1.7, D / 2 + 0.07, 0x2f2a22);
    P.box(1.2, 1.5, 0.12, x, 3.9, D / 2 + 0.07, 0x2f2a22);
    P.box(1.2, 1.5, 0.12, x, 3.9, -D / 2 - 0.07, 0x2f2a22);
  }
  for (let k = 1; k < nxz; k++) {
    const z = -D / 2 + (k + 0.5) * D / nxz;
    P.box(0.12, 1.5, 1.2, W / 2 + 0.07, 3.9, z, 0x2f2a22);
    P.box(0.12, 1.5, 1.2, -W / 2 - 0.07, 3.9, z, 0x2f2a22);
  }
  P.box(W * 0.6, 3, D * 0.5, -W * 0.15, 5.5, -D * 0.1, 0xcdb680);
  P.gable(W * 0.6, D * 0.5 + 0.8, 2.2, -W * 0.15, 8.5, -D * 0.1, 0x8a4a33);
  // L08: two more cell-block wings on the roof mass + chimneys
  P.box(W * 0.34, 3.0, D * 0.24, W * 0.2, 5.5, D * 0.3, 0xc9b27c);
  P.gable(W * 0.34, D * 0.24 + 0.8, 2.0, W * 0.2, 8.5, D * 0.3, 0x8a4a33);
  P.box(W * 0.2, 2.6, D * 0.22, -W * 0.32, 5.5, D * 0.28, 0xcdb680);
  P.gable(W * 0.2, D * 0.22 + 0.8, 1.8, -W * 0.32, 8.1, D * 0.28, 0x8a4a33);
  P.box(0.9, 1.6, 0.9, W * 0.32, 9.6, D * 0.3, 0x8a4b36);
  P.box(0.9, 1.6, 0.9, -W * 0.35, 9.6, -D * 0.1, 0x8a4b36);
}

// Cửa Bắc: brick city gate with one arch and a small tiled watch-house
function cuaBac(P, W, D) {
  P.box(W, 9, D, 0, 0, 0, 0x8d8472);
  P.arch(4.6, 6.5, 0, 0, D / 2 + 0.02, 0x221d18); P.arch(4.6, 6.5, 0, 0, -D / 2 - 0.02, 0x221d18);
  P.box(W + 0.6, 0.6, D + 0.6, 0, 9, 0, 0x6f6758);
  P.box(W * 0.5, 2.6, D * 0.45, 0, 9.6, 0, 0xc3a46c);
  P.hip(W * 0.5 + 2, D * 0.45 + 2, 2.2, 0, 12.2, 0, C.tile);
  P.box(3, 1.4, 0.12, 0, 7.2, D / 2 + 0.06, 0x3a3024);
}

// Nhà thờ Cửa Bắc: ochre church, square front tower with octagonal lantern
function cuaBacChurch(P, W, D) {
  P.box(W * 0.6, 13, D * 0.8, 0, 0, -D * 0.08, 0xd9b46a);
  P.gable(D * 0.8, W * 0.6 + 1, 4, 0, 13, -D * 0.08, 0x7a4632, Math.PI / 2);
  P.box(9, 24, 9, 0, 0, D / 2 - 5, 0xe0bd72);
  for (const y of [8, 16]) P.box(9.4, 0.5, 9.4, 0, y, D / 2 - 5, 0xf2e4c0);
  P.arch(3.4, 6, 0, 0, D / 2 - 0.47, 0x2a2016);
  P.arch(1.6, 3.2, 0, 17.5, D / 2 - 0.47);
  P.cyl(3.2, 3.6, 5, 8, 0, 24, D / 2 - 5, 0xe0bd72, Math.PI / 8);
  P.cyl(0.3, 3.9, 4, 8, 0, 29, D / 2 - 5, 0x5a6066, Math.PI / 8);
  P.box(0.3, 2.6, 0.3, 0, 33, D / 2 - 5, 0x3a3a3a); P.box(1.4, 0.3, 0.3, 0, 34.4, D / 2 - 5, 0x3a3a3a);
}

// Hậu Lâu: two-storey Franco-Vietnamese pavilion, hipped tile roofs
function hauLau(P, W, D) {
  P.box(W, 0.8, D, 0, 0, 0, C.stone);
  P.box(W - 1, 4.2, D - 1, 0, 0.8, 0, 0xd7bf86);
  for (let k = 0; k < 5; k++) P.arch(1.6, 3.0, (k - 2) * (W - 2) / 5, 1.0, D / 2 - 0.47);
  P.hip(W + 1.2, D + 1.2, 1.6, 0, 5.0, 0, C.tile);
  P.box(W * 0.6, 3, D * 0.6, 0, 6.2, 0, 0xd7bf86);
  P.hip(W * 0.6 + 1.2, D * 0.6 + 1.2, 2.2, 0, 9.2, 0, C.tile);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.horn(sx * (W * 0.3 + 0.6), 9.3, sz * (D * 0.3 + 0.6), C.tileDk);
}

// Điện Kính Thiên: stone platform with the dragon stair (ruin)
function kinhThien(P, W, D) {
  P.box(W, 2.6, D, 0, 0, 0, 0xa9a08c);
  P.box(W + 1, 0.4, D + 1, 0, 2.6, 0, 0x8c8473);
  P.box(8, 2.6, 7, 0, 0, D / 2 + 3.5, 0x9a927f);
  for (const x of [-2.2, 2.2]) P.box(0.9, 2.2, 7, x, 2.6, D / 2 + 3.5, 0x847c6a);
  for (const x of [-2.2, 2.2]) P.ico(0.8, x, 4.9, D / 2 + 6.4, 0x847c6a, 1, 1.2, 1.4);
}

// Tràng Tiền Plaza: white French department store, arched ground floor
function trangTienPlaza(P, W, D) {
  // ref: Commons "Trang Tien Plaza.jpg" — cream slab, dark granite arched
  // ground colonnade, white pilasters + green glass, central bay with curved
  // pediment + sign + dark dome, balustrade roofline, domed end pavilions
  P.box(W, 5, D, 0, 0, 0, 0x77716a);                                   // granite base
  const n = Math.max(6, Math.floor(W / 4.2));
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * (W / n);
    P.arch(2.5, 3.6, x, 0.3, D / 2 + 0.02, 0x2e2a26);
    P.arch(2.5, 3.6, x, 0.3, -D / 2 - 0.02, 0x2e2a26);
  }
  P.box(W + 0.5, 0.7, D + 0.5, 0, 5, 0, 0xf5f2ea);                     // main cornice
  P.box(W, 15, D, 0, 5.7, 0, 0xe6dcc4);                                // cream body
  for (let i = 0; i <= n; i++) {
    const x = -W / 2 + i * (W / n);
    P.box(0.7, 15, 0.4, x, 5.7, D / 2 + 0.05, 0xf7f4ec);               // pilasters
    P.box(0.7, 15, 0.4, x, 5.7, -D / 2 - 0.05, 0xf7f4ec);
  }
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * (W / n);
    for (let f = 0; f < 3; f++) {
      P.box(2.0, 2.5, 0.12, x, 7.4 + f * 4.3, D / 2 + 0.06, 0x7fa08f); // green glass
      P.box(2.0, 2.5, 0.12, x, 7.4 + f * 4.3, -D / 2 - 0.06, 0x7fa08f);
    }
  }
  P.box(W + 0.6, 0.8, D + 0.6, 0, 20.7, 0, 0xf7f4ec);                  // roof cornice
  P.box(W, 0.9, 0.3, 0, 21.5, D / 2 - 0.15, 0xf2efe6);                 // balustrade
  P.box(W, 0.9, 0.3, 0, 21.5, -D / 2 + 0.15, 0xf2efe6);
  P.box(W * 0.2, 16.5, 2.2, 0, 5.7, D / 2 + 0.9, 0xe6dcc4);            // central bay
  P.box(W * 0.2 + 1, 0.6, 2.6, 0, 20.4, D / 2 + 0.9, 0xf7f4ec);
  P.box(W * 0.16, 2.6, 2.4, 0, 21.0, D / 2 + 0.9, 0xf2ead6);           // pediment
  P.box(W * 0.12, 0.8, 0.15, 0, 21.9, D / 2 + 2.15, 0xb08a3a);         // sign band
  P.box(W * 0.1, 0.5, 0.15, 0, 21.2, D / 2 + 2.15, 0xb08a3a);
  P.cyl(1.6, 3.0, 2.4, 10, 0, 22.2, D / 2 + 0.2, 0x4a4f55);            // dark dome
  P.cyl(0.06, 0.06, 1.6, 6, 0, 24.4, D / 2 + 0.2, 0xd8d4c8);
  for (const s of [-1, 1]) P.box(0.06, 2.6, 1.6, s * W * 0.05, 20.6, D / 2 + 2.0, 0xc22a1e);
  for (const s of [-1, 1]) {                                           // domed end pavilions
    P.box(W * 0.14, 3.2, D * 0.5, s * (W / 2 - W * 0.09), 20.7, 0, 0xe6dcc4);
    P.cyl(1.2, 2.2, 1.8, 10, s * (W / 2 - W * 0.09), 23.4, 0, 0x4a4f55);
  }
}

// Nhà Quốc hội: white-grey cube with a glass curtain wall and colonnade
function quocHoi(P, W, D) {
  P.box(W, 3, D, 0, 0, 0, 0xb9b6ae);
  P.box(W - 8, 33, D - 8, 0, 3, 0, 0x8c9aa6);
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = -W / 2 + 4 + i * (W - 8) / n;
    for (const s of [-1, 1]) { P.box(1.1, 33, 1.1, t, 3, s * (D / 2 - 3), 0xe8e6df); P.box(1.1, 33, 1.1, s * (W / 2 - 3), 3, t * (D / W), 0xe8e6df); }
  }
  P.box(W - 4, 1.6, D - 4, 0, 36, 0, 0xe8e6df);
  P.ico(9, 0, 37.6, 0, 0x7f93a3, 1.6, 0.6, 1.6);
}

// Bảo tàng Hồ Chí Minh: white block flaring outward at the top (lotus)
function bthcm(P, W, D) {
  P.box(W, 1.6, D, 0, 0, 0, 0xcfcac0);
  P.box(W * 0.55, 10, D * 0.55, 0, 1.6, 0, 0xecebe6);
  const g = new T.CylinderGeometry(W * 0.48, W * 0.3, 10, 4, 1);
  g.rotateY(Math.PI / 4); g.translate(0, 16.6, 0);
  P.put(g, 0xf1f0ec);
  P.box(W * 0.68, 1, D * 0.68, 0, 21.6, 0, 0xdcdad3);
  for (let k = 0; k < 4; k++) P.box(W * 0.3, 5, 0.1, 0, 0, 0, 0x4d5a66).translate(0, 14, W * 0.33).rotateY(k * Math.PI / 2);
}

// Nhà sàn Bác Hồ: wooden stilt house
function nhaSan(P, W, D) {
  for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) P.cyl(0.13, 0.13, 2.2, 6, sx * (W / 2 - 0.4), 0, sz * (D / 2 - 0.4), 0x6b4a2f);
  P.box(W, 0.2, D, 0, 2.2, 0, 0x5d3f27);
  P.box(W - 0.6, 2.4, D - 0.6, 0, 2.4, 0, 0x8a6440);
  P.gable(W + 1.2, D + 1.2, 1.8, 0, 4.8, 0, 0x3f4a3a, Math.PI / 2);
}

// Ba Đình flagpole
function flagpole(P) {
  P.box(3, 0.6, 3, 0, 0, 0, C.granite);
  P.cyl(0.12, 0.2, 29, 8, 0, 0.6, 0, 0xd6d6d6);
  P.box(0.08, 3.2, 4.8, 0, 25.5, 2.4, C.flag);
  P.box(0.1, 0.8, 0.8, 0, 26.7, 2.4, 0xf7d24a);
}

// ---------- islands of Hồ Gươm ----------
function island(S, ring) {
  const pts = ring.map((p) => new T.Vector2(p[0], -p[1]));
  const sh = new T.Shape(pts);
  const g = new T.ExtrudeGeometry(sh, { depth: 1.05, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -0.45, 0);
  S.add(g, C.grass);
  // stone rim
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i], b = ring[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.3) continue;
    const e = new T.BoxGeometry(L + 0.3, 0.95, 0.45);
    e.rotateY(Math.atan2(-(b[1] - a[1]), b[0] - a[0]));
    e.translate((a[0] + b[0]) / 2, 0.05, (a[1] + b[1]) / 2);
    S.add(e, C.stoneDk);
  }
}
function tree(S, x, z, s, hex) {
  const t = new T.CylinderGeometry(0.25 * s, 0.45 * s, 4.2 * s, 6);
  t.translate(x, 0.6 + 2.1 * s, z); S.add(t, C.trunk);
  for (const [dx, dy, dz, r] of [[0, 5.2, 0, 2.8], [1.7, 4.4, 1, 2.0], [-1.6, 4.6, -1, 2.1], [0.4, 6.4, -0.6, 1.8]]) {
    const g = new T.IcosahedronGeometry(r * s, 1);
    g.scale(1.15, 0.85, 1.15);
    g.translate(x + dx * s, 0.6 + dy * s, z + dz * s);
    S.add(g, hex);
  }
}

// ---------- entry ----------
export function buildIcons(THREE, colliders, opt) {
  opt = opt || {};
  T = THREE;
  const out = new T.Group();
  out.name = 'osm-icons';
  if (!LM) return out;
  const S = new Bkt();
  const P = new Parts();
  const I = LM.items;
  const F = (k) => (I[k] && I[k].ring ? fitRect(I[k].ring) : null);
  const addCol = (k, h, pad = 0) => {
    if (!colliders || !I[k]) return;
    const b = ringBB(I[k].ring);
    colliders.add([b.x0 - pad, 0, b.z0 - pad], [b.x1 + pad, h, b.z1 + pad], pad ? null : I[k].ring);
  };

  // Hồ Gươm islands + their landmarks
  for (const r of LM.islands || []) island(S, r);
  let f;
  if ((f = F('thapRua'))) {
    const fr = frame(f, true, [0, 1]);
    fr.y = 0.6; thapRua(P, fr.W, fr.D); P.place(S, fr);
    const isl = (LM.islands || []).find((r) => pip(f.x, f.z, r));
    if (isl) {
      const b = ringBB(isl);
      tree(S, b.x1 - 3, b.z1 - 3, 0.7, C.leafB);
    }
    if (colliders) colliders.add([f.x - 6, 0, f.z - 6], [f.x + 6, 18, f.z + 6]);
  }
  if ((f = F('ngocSon'))) {
    const fr = frame(f, true, [1, 0]);
    fr.y = 0.6; ngocSon(P, fr.W, fr.D); P.place(S, fr);
    addCol('ngocSon', 10);
    const isl = (LM.islands || []).find((r) => pip(f.x, f.z, r));
    if (isl) {
      const b = ringBB(isl);
      tree(S, b.x0 + 5, b.z0 + 6, 1.15, C.leafC); tree(S, b.x0 + 6, b.z1 - 7, 1.05, C.leafA);
      tree(S, b.x1 - 9, b.z1 - 5, 1.0, C.leafB);
    }
  }
  if ((f = F('tranBa'))) { const fr = frame(f, true, [0, 1]); fr.y = 0.6; dinh(P, 1); P.place(S, fr); }
  if (LM.theHuc && LM.theHuc.length > 1) {
    const A = LM.theHuc[0], B = LM.theHuc[LM.theHuc.length - 1];
    theHuc(S, A, B);
    // Đắc Nguyệt lâu grey-stone gate at the island end (bridge lands in its
    // arch), Đài Nghiên inkstone gate at the shore end
    const ux = (A[0] - B[0]), uz = (A[1] - B[1]), L = Math.hypot(ux, uz);
    stoneGate(P, 0.8); P.place(S, { x: B[0] - (ux / L) * 1.2, z: B[1] - (uz / L) * 1.2, y: 0.6, ry: Math.atan2(ux, uz) });
    daiNghien(P); P.place(S, { x: A[0] + (ux / L) * 9, z: A[1] + (uz / L) * 9, ry: Math.atan2(ux / L, uz / L) });
  }
  if ((f = F('thapBut'))) { thapBut(P); P.place(S, { x: f.x, z: f.z, ry: 0 }); addCol('thapBut', 14); }

  if ((f = F('church'))) { const fr = frame(f, false, [1, 0]); church(P, fr.W, fr.D); P.place(S, fr); addCol('church', 30); }
  if ((f = F('postOffice'))) { const fr = frame(f, true, [-1, 0]); postOffice(P, fr.W, fr.D); P.place(S, fr); addCol('postOffice', 18); }
  if ((f = F('hoaPhong'))) { hoaPhong(P, Math.min(f.len, f.wid)); P.place(S, { x: f.x, z: f.z, ry: Math.atan2(f.ux, f.uz) }); addCol('hoaPhong', 14); }
  if ((f = F('dongXuan'))) { const fr = frame(f, false, [-1, 0]); dongXuan(P, fr.W, fr.D); P.place(S, fr); addCol('dongXuan', 12); }
  if ((f = F('vanMieuMon'))) { const fr = frame(f, true, [1, 0]); vanMieuMon(P, fr.W, fr.D); P.place(S, fr); addCol('vanMieuMon', 10); }
  if ((f = F('thuyTa'))) { const fr = frame(f, true, [0, 1]); thuyTa(P, fr.W, fr.D); P.place(S, fr); addCol('thuyTa', 11); }
  if (false && (f = F('oqc'))) // replaced by landmarks_x/o_quan_chuong.js
  {
    const fr = frame(f, true, [1, 0]); oqc(P, fr.W, fr.D); P.place(S, fr);
    if (colliders) for (const s of [-1, 1]) {   // two piers, passage stays open
      const cx = f.x + f.ux * s * (fr.W / 4 + 0.9), cz = f.z + f.uz * s * (fr.W / 4 + 0.9);
      colliders.add([cx - 3, 0, cz - 3], [cx + 3, 6, cz + 3]);
    }
  }
  if ((f = F('cotCo'))) { cotCo(P, Math.min(f.len, f.wid)); P.place(S, { x: f.x, z: f.z, ry: Math.atan2(f.ux, f.uz) }); addCol('cotCo', 12); }
  if ((f = F('lang'))) { const fr = frame(f, true, [1, 0]); lang(P, fr.W, fr.D); P.place(S, fr); addCol('lang', 15); }
  if ((f = F('tranQuoc'))) { const fr = frame(f, false, [0, 1]); tranQuoc(P, fr.W, fr.D); P.place(S, fr); }
  if ((f = F('thapNuoc'))) { thapNuoc(P, Math.min(f.len, f.wid) / 2); P.place(S, { x: f.x, z: f.z, ry: 0 }); addCol('thapNuoc', 26); }
  if ((f = F('hoaLo'))) { const fr = frame(f, true, [0, 1]); hoaLo(P, fr.W, fr.D); P.place(S, fr); addCol('hoaLo', 6); }
  if ((f = F('cuaBac'))) { const fr = frame(f, true, [0, -1]); cuaBac(P, fr.W, fr.D); P.place(S, fr); }
  if ((f = F('nhaThoCuaBac'))) { const fr = frame(f, false, [0, 1]); cuaBacChurch(P, fr.W, fr.D); P.place(S, fr); addCol('nhaThoCuaBac', 14); }
  if ((f = F('hauLau'))) { const fr = frame(f, true, [0, 1]); hauLau(P, fr.W, fr.D); P.place(S, fr); addCol('hauLau', 10); }
  if ((f = F('kinhThien'))) { const fr = frame(f, true, [0, 1]); kinhThien(P, fr.W, fr.D); P.place(S, fr); addCol('kinhThien', 3); }
  if ((f = F('trangTienPlaza'))) { const fr = frame(f, true, [-1, 0]); trangTienPlaza(P, fr.W, fr.D); P.place(S, fr); addCol('trangTienPlaza', 26); }
  if ((f = F('quocHoi'))) { const fr = frame(f, true, [-1, 0]); quocHoi(P, fr.W, fr.D); P.place(S, fr); addCol('quocHoi', 36); }
  if ((f = F('bthcm'))) { const fr = frame(f, true, [1, 0]); bthcm(P, fr.W, fr.D); P.place(S, fr); addCol('bthcm', 22); }
  if ((f = F('nhaSan'))) { const fr = frame(f, true, [0, 1]); nhaSan(P, fr.W, fr.D); P.place(S, fr); addCol('nhaSan', 6); }
  if ((f = F('lang'))) { flagpole(P); P.place(S, { x: f.x + 95, z: f.z, ry: Math.PI / 2 }); }
  // landmarks2.js models: [key, model, frontOnLongSide, front hint, collider height]
  for (const [k, fn, fl, hint, ch] of [
    ['motCot', motCot, true, [0, 1], 8], ['khueVanCac', khueVanCac, true, [0, 1], 10],
    ['doanMon', doanMon, true, [0, 1], 0], ['gaHaNoi', gaHaNoi, true, [1, 0], 18],
    ['phuChuTich', phuChuTich, true, [1, 0], 16], ['quanThanh', quanThanh, false, [0, 1], 9],
    ['metropole', metropole, true, [-1, 0], 16], ['baoTangLS', baoTangLS, true, [-1, 0], 16]]) {
    if (!(f = F(k))) continue;
    const fr = frame(f, fl, hint);
    try { fn(P, fr.W, fr.D); P.place(S, fr); } catch (e) { P.list = []; console.warn('osm_icons2', k, e && e.message); }
    if (ch) addCol(k, ch);
  }
  // Khuê Văn Các temple-grounds set: paved court, brick wall stubs with a path
  // gap, topiary, stone lanterns, corner trees (void fix per MAP_QA #8)
  if ((f = F('khueVanCac'))) {
    const fr = frame(f, true, [0, 1]);
    const Q = new Parts();
    Q.box(24, 0.12, 24, 0, -0.06, 0, 0xb8b2a4);                  // paved court
    Q.box(5, 0.14, 24, 0, -0.02, 0, 0xcac4b4);                   // path strip
    for (const s of [-1, 1]) {                                   // brick wall stubs
      Q.box(10, 2.2, 0.7, s * 10, 0, 11, 0x8a6a52);
      Q.box(10.4, 0.3, 0.9, s * 10, 2.2, 11, 0x6f5642);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {        // topiary balls
      Q.cyl(0.1, 0.14, 0.5, 6, sx * 7, 0, sz * 6, C.trunk);
      Q.ico(0.9, sx * 7, 1.1, sz * 6, C.leafB, 1, 1.15, 1);
    }
    for (const s of [-1, 1]) {                                   // stone lanterns
      Q.box(0.5, 0.9, 0.5, s * 4, 0, 7, 0x9a9488);
      Q.box(0.85, 0.28, 0.85, s * 4, 0.9, 7, 0x847e72);
      Q.hip(0.95, 0.95, 0.4, s * 4, 1.18, 7, 0x847e72);
    }
    Q.place(S, fr);
    const rx = fr.fz, rz = -fr.fx;                               // right vector
    for (const [t, u] of [[14, 10], [14, -10], [-14, 10], [-14, -10]])
      tree(S, fr.x + fr.fx * t + rx * u, fr.z + fr.fz * t + rz * u, 1.3, C.leafA);
  }
  // Q05: facade on the LONG side facing NNE (0.27,-0.96) toward the Tràng Tiền
  // polyline it fronts (was: 41 m facade west, 80 m blank flank to the street)
  if ((f = F('opera'))) { const fr = frame(f, true, [0, -1]); opera(P, fr.W, fr.D); P.place(S, fr); addCol('opera', 20); }


  const G = new Bkt();
  if (LM.longBien && LM.longBien.length > 1 && opt.deckY && opt.isWater)
    longBien(G, S, LM.longBien, opt.deckY, opt.isWater, colliders);

  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02, side: T.DoubleSide });
  const m = S.mesh(mat);
  if (m) out.add(m);
  const steel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.35 });
  const gm = G.mesh(steel);
  if (gm) out.add(gm);
  return out;
}
