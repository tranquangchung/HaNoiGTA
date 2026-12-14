// landmarks.js — iconic Hanoi landmarks for ?map=osm, modelled by hand and placed
// on their REAL OpenStreetMap footprints (assets/osm/landmarks.json, built by
// tools/osm/landmarks.mjs): centre, orientation and size come from the footprint,
// so Tháp Rùa sits on its islet, Thê Húc spans the real water gap, the cathedral
// faces its square, etc. The plain OSM box under each footprint is hidden
// (iconHide). Everything merges into one vertex-coloured mesh + one sign mesh.
// Map data (c) OpenStreetMap contributors, ODbL.

import { khueVanCac, doanMon, phuChuTich, quanThanh, metropole } from './landmarks2.js'; // HN05: gaHaNoi dropped (superseded by landmarks_x ga_hanoi_station); WL14: baoTangLS dropped (superseded by landmarks_x national_history_museum); PU08: motCot dropped (superseded by landmarks_x chua_mot_cot — kept in MODELLED so the Y01 hide-zone survives)
import { y10Forecourt } from './landmarks_y10.js'; // Y10: colonial forecourts
import { onCarriageway } from './trunk_guard.js'; // TR01: trunk-on-carriageway guard

let T = null;
let LM = null;          // landmarks.json
let HIDE = [];          // [{ring, bb}] footprints whose OSM box must not be drawn
import { y12Grounds } from './landmarks_y12.js'; // Y12: Hang Dau tower plot

const C = {
  stone: 0xa59f90, stoneDk: 0x77726a, moss: 0x5d6442, plaster: 0xc9bd98, ochre: 0xc9a65a,
  aged: 0xb7ab8a, dark: 0x1d1a17, lacquer: 0xb02a1e, lacquerDk: 0x7a1c14, gold: 0xd9a441,
  tile: 0x5b4e44, tileDk: 0x463c35, slate: 0x4c5056, grass: 0x5f8a43, grassDk: 0x4d7536,
  leafA: 0x3f7a35, leafB: 0x4f8a3c, leafC: 0x2f6a2e, trunk: 0x5a4330, white: 0xe9e4d6,
  church: 0x8f8f8a, churchDk: 0x77746c, cream: 0xe2d3a3, brick: 0x9c5038, granite: 0xaaa69c, // church: GH55 aged grey brick
  flag: 0xd8261c, post: 0xd2cbb8,
};

import { y14RoofCap, y14Garden } from './landmarks_y14.js'; // Y14: roof caps + garden
import { buildNightGlow } from './night_lights.js'; // HF06: landmark night glow (WAVE 15)
import { buildNhaSanGrounds } from './nha_san_grounds.js'; // PW03 (tho33, WAVE 26): lake + ke + terrace + palms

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
  // pt=1 → pointed ogee top (two quadratic curves meeting at the apex); default round (GA04)
  arch(w, h, x, y, zf, hex = C.dark, sx = 0, pt = 0) {
    const s = new T.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2);
    if (pt) {
      s.quadraticCurveTo(w / 2, h * 0.92, 0, h);
      s.quadraticCurveTo(-w / 2, h * 0.92, -w / 2, h - w / 2);
    } else {
      s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
    }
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
  'vanMieuMon', 'thuyTa', 'dongHo', 'muaRoi']; // Y04: +flower clock, +water-puppet theatre
export function setIconData(lm) {
  LM = lm && lm.items ? lm : null;
  HIDE = [];
  if (!LM) return;
  for (const k of MODELLED) {
    const it = LM.items[k];
    if (it && it.ring && it.ring.length > 3) HIDE.push({ ring: it.ring, bb: ringBB(it.ring) });
  }
  // Y01: One Pillar Pagoda precinct — hide OSM buildings inside the 44x44 m wall
  {
    const mc = LM.items && LM.items.motCot;
    if (mc && mc.ring && mc.ring.length > 3) {
      const b = ringBB(mc.ring), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, h = 22;
      HIDE.push({
        ring: [[cx - h, cz - h], [cx + h, cz - h], [cx + h, cz + h], [cx - h, cz + h]],
        bb: { x0: cx - h, x1: cx + h, z0: cz - h, z1: cz + h },
      });
    }
  }
  for (const r of LM.islands || []) HIDE.push({ ring: r, bb: ringBB(r) });
  // Y11: Đền Bạch Mã (lmx bach_ma_temple, META -156.5,-793.7 ry 0.232, 16.4x49.5)
  // has no landmarks.json item — without a hide ring, OSM blk buildings
  // (h 12.8 + 16 m) stand inside the 3 m-walled court. Authored ring =
  // footprint + 0.5 m margin (south 9.6 m blk stays: it is outside the wall).
  const bmt = [[-170.77, -816.27], [-153.84, -820.27], [-142.23, -771.13], [-159.16, -767.13]];
  HIDE.push({ ring: bmt, bb: ringBB(bmt) });
  // PV09 (tho32, 2026-12-12): Chợ Hàng Da + Chợ Cửa Nam are now hand-built
  // lmx modules, so setPlaces SKIPS their kit place buildings (lmxHit) and
  // placeHide stops hiding the OSM tile stand-ins beneath — these exact OSM
  // rings (way/28847036, way/704134615, live 2026-12-12; == landmarks.json
  // places[10]/[54], closing point stripped) keep the stand-ins hidden, the
  // same Y11 bach_ma pattern. (C) OpenStreetMap contributors, ODbL.
  const hd = [[-669.4, -310.1], [-666.2, -316.2], [-633.6, -329.0], [-628.0, -326.8],
    [-609.2, -278.8], [-612.1, -271.7], [-644.3, -258.6], [-650.6, -262.1]];
  HIDE.push({ ring: hd, bb: ringBB(hd) });
  const cn = [[-1128.2, 60.0], [-1127.5, 100.4], [-1119.8, 113.7], [-1098.1, 114.1],
    [-1099.9, 62.5], [-1104.3, 50.2], [-1110.0, 50.1], [-1110.2, 59.0]];
  HIDE.push({ ring: cn, bb: ringBB(cn) });
  // PV13: Hội quán Phúc Kiến (lmx phuc_kien_hall, META -409.1,-742.5 ry -0.0786,
  // 13 x 23 m) has no landmarks.json item — without a hide ring the OSM blk
  // buildings (h 9.6-16) stand inside the walled compound. Authored ring =
  // footprint + 0.5 m margin (east 1.0 m so bld 468's centroid is caught);
  // hides 465/466/468/470/471/480; kept neighbours 19/475/516/477 frame it.
  const pkh = [[-416.1, -730.5], [-401.6, -730.5], [-401.6, -754.5], [-416.1, -754.5]];
  HIDE.push({ ring: pkh, bb: ringBB(pkh) });
  // RE04 (perf-osm3, 2026-12-12): Chùa Pháp Bảo Tạng is now a kit temple +
  // sign (pho_co/re04.js, WAVE 52) — the OSM tile t_-2_-2 kind=temple grey
  // stand-in beneath it must not draw. This exact OSM-derived ring (closing
  // point stripped; Y11/PV09 pattern) hides it. (C) OpenStreetMap
  // contributors, ODbL.
  const pbt = [[-579.3, -968.6], [-568, -969.1], [-568, -960.7],
    [-576.9, -960.3], [-577.1, -964.4], [-579.3, -965.4]];
  HIDE.push({ ring: pbt, bb: ringBB(pbt) });
  // RM05 (WAVE 59, 2026-12-12): Chùa Vĩnh Trù (Hang Ma) is now a kit temple +
  // sign (pho_co/rm05.js) — it is NOT in landmarks.json places (260-cap), so
  // placeHide does not know it; the grey tile blk beneath (18x13, centroid on
  // the ring) would double-render. This exact OSM-derived ring (way/
  // 1507896803, closing point stripped; Y11/PV09 pattern) hides it — verified
  // it catches exactly that one building, neighbours stay. (C) OpenStreetMap
  // contributors, ODbL.
  const vtu = [[-422.2, -965.8], [-419.3, -959.5], [-417.6, -960.3],
    [-403.8, -966.7], [-405.0, -969.1], [-406.7, -972.9]];
  HIDE.push({ ring: vtu, bb: ringBB(vtu) });
  // GH79 (landmarks30c, 2026-12-12): Đền Hai Bà Trưng (lmx hai_ba_trung_temple,
  // META 269.2,1836.9 ry -2.993, 44.5x19.4) has no landmarks.json item — the
  // OSM tile t_0_3 blk stand-in (buildings[638], h 12.8, 4 levels, ring 44.49
  // x 19.42) drew over the hand-built temple: HN 1/10 "khối hộp hiện đại".
  // Ring = module FOOTPRINT_WORLD + 0.5 m margin (Y11/PV13 pattern), catches
  // exactly that building, neighbours stay. (C) OpenStreetMap contributors, ODbL.
  const hbt = [[290.12, 1823.73], [293.08, 1843.33], [248.18, 1850.07], [245.22, 1830.47]];
  HIDE.push({ ring: hbt, bb: ringBB(hbt) });
  // KM03 (ruling 12/12 code-only): Vincom Center Bà Triệu (lmx
  // vincom_ba_trieu, META -312.8,1937.8 ry -pi/2, 109x63x25.2) — the OSM tile
  // t_-1_3 blk stand-in (buildings[0], h 22.4, centroid -305.6,1937.1) drew
  // its wall signs THROUGH the mall facade (scout: "vat the mau do treo lo
  // leng tren tuong nha"). Ring = module FOOTPRINT_WORLD (exact OSM footprint,
  // 16 pts); pip-verified it catches exactly that one building (buildings[5]
  // -278.8,1915.8 stays). (C) OpenStreetMap contributors, ODbL.
  const vcb = [[-339.1, 1928.7], [-338.6, 1908.1], [-320.8, 1887.8], [-288.2, 1888.7],
    [-288.4, 1894], [-285.5, 1894.1], [-285.9, 1907.2], [-288.8, 1907.1],
    [-290.6, 1970.4], [-287.9, 1970.5], [-288.3, 1983.7], [-291.3, 1983.6],
    [-291.4, 1987.7], [-325.1, 1986.8], [-340.1, 1965.9], [-339.1, 1928.7]];
  HIDE.push({ ring: vcb, bb: ringBB(vcb) });
  // KX23 (ngo-hanoi3, 12/12): Ngan hang Nha nuoc Viet Nam (lmx state_bank,
  // META 263.1,790.1 ry 3.1416, 44 x 32 m) - landmarks.json places[25] kind
  // 'gov': setPlaces SKIPS the kit place (lmxHit on the module collider), so
  // placeHide stops hiding the OSM tile stand-in beneath - t_0_1
  // buildings[165] kind=government h 16 levels 5 (centroid 263.4,790.8) drew
  // over the hand-built module (PV09/GH79 pattern). This exact OSM-derived
  // ring (closing point stripped) hides it - verified it catches exactly that
  // one building, neighbours b129/b130/b131/b191 stay. (C) OpenStreetMap
  // contributors, ODbL.
  const sb = [[227, 795.9], [237.1, 763.6], [282.4, 777.8], [278.7, 789.8],
    [299.1, 796.1], [292.7, 816.5]];
  HIDE.push({ ring: sb, bb: ringBB(sb) });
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

// Tháp Rùa (ref: stock/anh_goc/GA 031/032/033/040/05 + MO_TA, GA04 WAVE 66): weathered
// grey-white stucco over a damp base, three tiers with POINTED ogee arches (3 per long
// side on tiers 1-2; tier 3 centre = dark round moon-window), balustrades, terracotta
// cornice bands, seedlings sprouting from the cornices, front steps, and a tiny pavilion
// crowned with a dragon-ridged dark-brown tile roof. Footprint = OSM ring (K=1.0),
// total ~7.6 m (photos 6-8 m); the islet itself stays bare grass — no tree on it.
// PW09 (WAVE 26, stock/THAM_VAN.md §Tháp Rùa): SUA1 cream/earthy walls, SUA2
// upswept đao tile roof, SUA3 moss colonies + waterline growth, SUA4 limb-and-
// foliage tree (tree() below), SUA5 mirrored ghost on the lake (thapRuaGhost).
function thapRua(P, W0, D0) {
  // GZ09 (WAVE 85, HN chấm 5/10 — SAI "tỉ lệ thu nhỏ/thô kệch", SUA1): footprint stays
  // the OSM ring (4.6 x 6.2 m — tiêu chí "đối tượng đúng toạ độ OSM"); HEIGHT moves to the
  // photo band: MO_TA 032 + 033 both "cao ~10-12 m", facade 4-6 m/tầng (036/039/040) ->
  // tiers 3.3/2.6/1.85 + mái 2 lớp = ~11.8 m (trước ~7.6 m). OSM tag h=16 = FINDING.
  const K = 1.0, W = W0 * K, D = D0 * K;
  // GZ09/SUA3 (HN SAI "khối màu phẳng, thiếu rêu phong cổ kính"): xám tro phong hóa theo
  // MO_TA 039 #8C8C8C..#A9A9A9, 036 #8C8878/#5A5A4A, 033 #D3D3D3/#A9A9A9; chỉ ngang
  // gạch đỏ 032 #8B4513; ngói âm dương 031 #4A3728 / 036 #3C3C30 (trước: beige ấm 0xc9c2ae).
  const GREY = 0xa9a9a1, GREY2 = 0x8c8c86, LIME = 0xc0c0b0, STAIN = 0x5a5a4e,
    DARK = 0x2a2824, ROOF = 0x4a3728, ROOF2 = 0x3c3c30, BRICK = 0x8b4513;
  // photo 040: three tiers + crowning pavilion, tier1 tallest with big central ogee arch
  const tiers = [[W, D, 3.3], [W * 0.86, D * 0.84, 2.6], [W * 0.60, D * 0.58, 1.85]];
  let y = 0;
  tiers.forEach(([w, d, h], i) => {
    P.box(w, h, d, 0, y, 0, i === 1 ? GREY2 : GREY);
    P.box(w + 0.06, 0.9, d + 0.06, 0, y, 0, STAIN);                    // damp base stain
    for (const k of [-0.38, -0.19, -0.02, 0.17, 0.35]) {               // GZ09/SUA3: 5 vệt mưa + vệt rêu
      for (const s2 of [-1, 1]) {
        P.box(0.42, h * 0.86, 0.06, k * w, y + h * 0.12, s2 * (d / 2 + 0.01), STAIN);
        P.box(0.3, 0.16, 0.07, k * w + 0.06, y + h * 0.9, s2 * (d / 2 + 0.015), C.moss); // vệt rêu chảy xuống chân mái
      }
    }
    const aw = w * 0.30, as = w * 0.16;                                // central + side arches
    if (i < 2) {                                                       // GA04: tier3 centre = moon-window, not arch
      P.arch(aw, h * 0.8, 0, y + 0.2, d / 2 + 0.02, DARK, 0, 1);
      P.arch(aw, h * 0.8, 0, y + 0.2, -d / 2 - 0.02, DARK, 0, 1);
    }
    for (const k of [-1, 1]) {
      P.arch(as, h * 0.62, k * w * 0.33, y + 0.25, d / 2 + 0.02, DARK, 0, 1);
      P.arch(as, h * 0.62, k * w * 0.33, y + 0.25, -d / 2 - 0.02, DARK, 0, 1);
      const g = P.arch(as * 0.9, h * 0.6, 0, 0, 0.001, DARK, 0, 1);    // end faces
      g.rotateY(Math.PI / 2); g.translate(k * (w / 2 + 0.02), y + 0.25, 0);
    }
    P.box(w + 0.5, 0.35, d + 0.5, 0, y + h, 0, BRICK);                 // cornice: terracotta band (photo 040)
    if (i === 1 || i === 2) {                                          // GA04: seedlings sprouting from cornice
      P.box(0.5, 0.4, 0.4, -w * 0.32, y + h + 0.42, d * 0.18, C.moss); // (MO_TA 73, photo 040)
      P.box(0.38, 0.3, 0.34, w * 0.36, y + h + 0.36, -d * 0.2, C.grassDk);
    }
    // PW09/SUA3: moss colonies + weathered patches (fixed layout, hug the walls)
    const MOSS = [[-0.38, 0.2, 0.62, 0.75], [0.27, 0.52, 0.44, 0.5], [-0.08, 0.05, 0.85, 0.32], [0.43, 0.3, 0.3, 0.62]];
    for (let mi = 0; mi < MOSS.length; mi++) {
      const [u, v, mw, mh] = MOSS[mi], mx = mi % 2 ? 1 : -1, mh2 = mi % 2 ? C.moss : C.grassDk;
      P.box(mw, mh, 0.05, u * w, y + v * h, mx * (d / 2 + 0.02), mh2);
      P.box(0.05, mh * 0.8, mw * 0.7, mx * (w / 2 + 0.02), y + (v + 0.12) * h, u * d * 0.55, mh2);
    }
    // GZ09/SUA3: vôi xi măng bong tróc thành mảng (MO_TA 036 "brick/xi măng pha vôi bong
    // tróc rêu dày", 040 "xám trắng rêu phong") — mảng xám nhạt #C0C0B0 (032) dán sát
    // tường, bố cục cố định, cùng bucket S nên +0 draw call.
    for (const [u, v, pw, ph] of [[-0.22, 0.6, 0.95, 0.5], [0.31, 0.32, 0.72, 0.44], [0.04, 0.76, 0.55, 0.3]]) {
      P.box(pw, ph, 0.04, u * w, y + v * h, d / 2 + 0.015, LIME);
      P.box(0.04, ph * 0.8, pw * 0.7, -(w / 2 + 0.015), y + (v + 0.1) * h, u * d * 0.5, LIME);
    }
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
  P.cyl(0.55, 0.55, 0.12, 12, 0, 0, 0, DARK).rotateX(Math.PI / 2)
    .translate(0, y - 0.35 - tiers[2][2] * 0.42, tiers[2][1] / 2 + 0.03); // GA04: dark moon-window (photo 040)
  // GZ09/SUA2 (HN SAI "mái = khối hộp vuông vức, thiếu chi tiết nóc"; SUA "tạo hình lại
  // mái + đầu dư/đầu hồi cho đúng kiến trúc cổ"): mái CHỒNG DIÊM 2 lớp theo MO_TA 032
  // ("mái bằng tầng 1-2 + chồng diêm trên đỉnh") + 031 ("mái chồng diêm 2 tầng ngói vảy
  // rồng nâu sẫm #4A3728, đầu hồi cong vút"): lớp skirt ngói #3C3C30 (036) nhô 0.75 m,
  // lớp trên ngói #4A3728, sống mái + 2 đầu dư, 4 đao góc cong vút 1.7 m, 4 rồng đắp nóc
  // hướng 4 phía (036 "rồng đắp nóc hướng 4 phía = chi tiết nhận diện"), bầu nóc.
  const y0 = y;
  const rw = tiers[2][0] + 1.5, rd = tiers[2][1] + 1.5;                // skirt: nhô 0.75 m/mặt
  P.hip(rw, rd, 0.75, 0, y0, 0, ROOF2);
  const uw = tiers[2][0] + 0.4, ud = tiers[2][1] + 0.4;
  P.hip(uw, ud, 1.25, 0, y0 + 0.75, 0, ROOF);
  P.box(uw * 0.82, 0.22, 0.3, 0, y0 + 1.92, 0, ROOF);                  // sống mái (ridge beam)
  for (const s2 of [-1, 1])                                            // đầu dư: board dọc 2 đầu hồi
    P.box(0.16, 0.8, 0.42, s2 * uw * 0.4, y0 + 1.5, 0, ROOF2);
  for (let q = 0; q < 4; q++) {                                        // 4 rồng đắp nóc (uốn cuốn kiểu scroll)
    const a = q * Math.PI / 2;
    const g = new T.TorusGeometry(0.95, 0.16, 5, 9, Math.PI * 0.85);
    g.rotateY(Math.PI / 2); g.rotateZ(0.5); g.rotateY(a);
    g.translate(Math.sin(a) * uw * 0.33, y0 + 2.0, Math.cos(a) * ud * 0.33);
    P.put(g, ROOF);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {                // 4 đao góc cong vút (đầu hồi)
    const g = new T.ConeGeometry(0.26, 1.7, 5);
    g.rotateX(0.8); g.rotateY(Math.atan2(sx * rw, sz * rd));
    g.translate(sx * rw * 0.45, y0 + 0.3, sz * rd * 0.45);
    P.put(g, ROOF2);
  }
  P.cyl(0.13, 0.19, 0.42, 6, 0, y0 + 1.98, 0, STAIN);                  // cổ trời
  P.ico(0.28, 0, y0 + 2.55, 0, STAIN, 1, 1.22, 1);                     // bầu nóc (thân)
  P.ico(0.15, 0, y0 + 2.92, 0, STAIN, 1, 1.1, 1);                      // bầu nóc (ngọn) -> đỉnh ~11.8 m
  P.box(W + 0.5, 0.7, D + 0.5, 0, -0.62, 0, C.stoneDk);                // plinth to water
  for (let st = 0; st < 3; st++)                                       // GA04: front steps (photo 040)
    P.box(1.5 + st * 0.3, 0.22, 0.4 + st * 0.2, 0, -0.12 - st * 0.22, D / 2 + 0.35 + st * 0.18, C.stoneDk);
  for (const s2 of [-1, 1]) {                                          // PW09/SUA3 waterline moss on plinth
    P.box(W * 0.46, 0.3, 0.06, -W * 0.2, -0.34, s2 * (D / 2 + 0.28), C.moss);
    P.box(W * 0.38, 0.26, 0.06, W * 0.24, -0.36, s2 * (D / 2 + 0.28), C.grassDk);
  }
}

// PW09/SUA5: fake mirror of the tower on the Hồ Gươm sheet. The jade water is
// opaque (scenery.js, y 0.06), so the mirrored ghost draws with depthTest off,
// renderOrder 3: a dark water-tinted copy squashed toward the waterline. +1 draw.
function thapRuaGhost(THREE, parts, fr, wy) {
  if (!parts || !parts.length) return null;
  const B = new Bkt();
  for (const [g, hex] of parts) {
    g.rotateY(fr.ry); g.translate(fr.x, fr.y || 0, fr.z);              // same frame as P.place
    const r = (hex >> 16) & 255, gg = (hex >> 8) & 255, b = hex & 255;
    const tint = (Math.min(255, Math.round(r * 0.34 + 12)) << 16) | (Math.min(255, Math.round(gg * 0.34 + 20)) << 8) | Math.min(255, Math.round(b * 0.34 + 14));
    B.add(g, tint);
  }
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: 0.32, roughness: 0.5, metalness: 0,
    side: THREE.DoubleSide, depthWrite: false, depthTest: false,
  });
  const mesh = B.mesh(mat);
  if (!mesh) return null;
  const K = 0.62;                                                      // squash toward waterline
  mesh.geometry.scale(1, -K, 1);
  mesh.geometry.translate(0, wy * (1 + K), 0);                         // mirror pivot = water plane wy
  mesh.name = 'pw09_thap_rua_reflection';
  mesh.renderOrder = 3;
  mesh.userData.noCast = true;
  return mesh;
}

// Ngọc Sơn temple: two parallel halls, grey-white plaster walls (photo: NOT
// ochre), heavy curved tile roofs, red columns
function ngocSon(P, W, D) {
  // GA05: rebuild per GA photos (backlog_claims/GA05/GA05_PHIEU.md) —
  // brick court, red-wood frontage, green carved frieze, white-stucco
  // ridge with flaming pearl + gold fish-dragons (010/052/054/059).
  // GY11 phase 2 (backlog_claims/GY11/GY11_PHIEU.md): porch eave roofs,
  // son-red frontage + diamond lanterns, ridge bird, court couplet pillars.
  P.box(W, 0.6, D, 0, 0, 0, C.brick);                                 // sân gạch nung đỏ
  P.box(W * 0.5, 0.24, 1.1, 0, 0.6, D / 2 + 0.55, C.granite);         // bậc đá tiền
  P.box(W * 0.44, 0.24, 0.8, 0, 0.36, D / 2 + 1.3, C.granite);
  const hall = (z, w, d, h) => {
    P.box(w, h, d, 0, 0.6, z, C.plaster);                              // tường vữa kem phai
    P.box(w - 0.5, h - 0.7, 0.14, 0, 0.95, z + d / 2 + 0.07, C.lacquer); // mặt gỗ đỏ son tươi (GY11: 054/052)
    for (let i = 0; i <= 5; i++) P.cyl(0.2, 0.24, h - 0.3, 8, -w / 2 + (i * w) / 5, 0.6, z + d / 2 + 0.55, C.lacquer);
    for (let i = 0; i < 5; i++) P.box(w / 5 - 0.75, h - 1.2, 0.1, -w / 2 + (i + 0.5) * w / 5, 0.75, z + d / 2 + 0.02, C.dark);
    P.gable(w + 1.4, 1.6, 0.8, 0, 0.6 + h - 2.3, z + d / 2 + 0.7, C.brick); // mái hiên thấp (GY11: 054/052 mái chồng)
    for (const sx of [-1, 1]) P.ico(0.16, sx * w * 0.28, 0.6 + h - 1.75, z + d / 2 + 0.4, C.gold, 0.7, 1.2, 0.7); // đèn lồng kim cương (054)
    P.box(w - 0.3, 0.95, 0.16, 0, 0.6 + h - 1.25, z + d / 2 + 0.12, C.leafC);   // diềm chạm xanh rêu
    P.box(0.9, 0.7, 0.1, 0, 0.6 + h - 1.1, z + d / 2 + 0.24, C.lacquerDk);   // phù điêu giữa đỏ son (GY11: 054)
    for (let i = 0; i < 4; i++) P.box(w / 5, 0.5, 0.08, -w / 2 + (i + 0.5) * (w - 1) / 3.6, 0.6 + h - 1.0, z + d / 2 + 0.22, C.white);
    P.box(w + 2.6, 0.25, d + 2.6, 0, 0.6 + h, z, C.brick);             // diềm mái
    P.gable(w + 2.2, d + 2.4, 3.2, 0, 0.6 + h + 0.2, z, C.brick);      // ngói đất nung phai
    P.box(w + 0.6, 0.4, 0.4, 0, 0.6 + h + 3.3, z, C.tileDk);           // nóc
    P.ico(0.5, 0, 0.6 + h + 3.95, z, C.white, 1, 1.5, 0.6);            // hoàn lửa vữa trắng
    for (const sx of [-1, 1]) {
      P.ico(0.3, sx * (w / 2 - 0.7), 0.6 + h + 3.8, z, C.gold, 1.6, 0.8, 0.8); // cá chim đầu ridge
      P.horn(sx * (w / 2 + 1.05), 0.6 + h + 3.35, z, C.white);         // đầu hồi cuộn rồng
    }
    P.ico(0.2, -(w / 2 - 1.6), 0.6 + h + 3.7, z, C.leafA, 1.5, 1, 0.8); // chim xanh trên ridge (GY11: 052)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.horn(sx * (w / 2 + 1.3), 0.6 + h + 0.5, z + sz * (d / 2 + 1.3), C.tileDk);
  };
  hall(D * 0.18, W * 0.72, D * 0.3, 4.2);
  hall(-D * 0.2, W * 0.62, D * 0.28, 4.8);
  const zf = D * 0.33;                                                 // trước điện chính
  for (const sx of [-1, 1]) {
    P.box(0.36, 2.6, 0.36, sx * (W / 2 - 0.6), 0.6, zf + 1.0, C.white);      // trụ câu đối đá trắng ría sân (GY11: 054/052)
    P.box(0.5, 0.16, 0.5, sx * (W / 2 - 0.6), 3.2, zf + 1.0, C.white);       // mũ đá đầu trụ
    P.box(0.12, 1.9, 0.06, sx * (W / 2 - 0.6), 0.9, zf + 1.2, C.dark);       // vạch chữ Hán Nôm
    P.cyl(0.42, 0.3, 0.5, 8, sx * W * 0.2, 0.6, zf + 1.6, C.white);   // chậu sứ
    P.ico(0.55, sx * W * 0.2, 1.5, zf + 1.6, C.leafC, 1, 1.2, 1);     // tán quất
    P.ico(0.12, sx * W * 0.2 + 0.3, 1.6, zf + 1.8, C.gold);           // trái cam
  }
  P.cyl(0.5, 0.62, 0.75, 10, 0, 0.6, zf + 2.2, C.gold);               // lư đồng
  for (const k of [-1, 0, 1]) P.cyl(0.03, 0.03, 0.8, 4, k * 0.12, 1.3, zf + 2.2, C.dark); // hương
  for (let i = 0; i < 7; i++) P.box(0.16, 0.75, 0.16, -W / 2 + 0.5 + i * (W - 1) / 6, 0.6, -D / 2 + 0.3, C.granite);
  P.box(W - 0.7, 0.14, 0.14, 0, 1.35, -D / 2 + 0.3, C.granite);       // lan can đá mép sau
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
// cầu Thê Húc (photo-verified: stone, not the red-wood pavilion).
// GY11 phase 2 (10.jpg): white carved band, turquoise mural + moon window,
// red plaque, white couplet pillars, white ridge dragons (no gold finial).
function stoneGate(P, s) {
  const w = 7.2 * s, d = 5.2 * s;
  P.box(w, 0.5, d, 0, 0, 0, C.granite);                                // stylobate
  P.box(w, 3.3, d, 0, 0.5, 0, 0xb3aea2);                               // stone body
  for (const zf of [d / 2 + 0.02, -d / 2 - 0.02]) P.arch(2.5, 2.9, 0, 0.5, zf, 0x2a2824);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])                  // corner pilasters
    P.box(0.55, 3.3, 0.55, sx * (w / 2 - 0.28), 0.5, sz * (d / 2 - 0.28), 0xa6a196);
  for (const sx of [-1, 1]) {                                          // trụ đá trắng câu đối hai bên cửa (GY11: 10/054)
    P.box(0.3, 2.7, 0.3, sx * (w / 2 + 0.4), 0.5, d / 2 + 0.1, C.white);
    P.box(0.1, 2.0, 0.06, sx * (w / 2 + 0.4), 0.9, d / 2 + 0.28, C.dark);
  }
  P.box(w + 0.5, 0.35, d + 0.5, 0, 3.8, 0, C.white);                   // dải phù điêu trắng chạm mây (GY11: 10.jpg)
  P.box(w - 1.7, 2.5, d - 1.7, 0, 4.15, 0, 0xbdb8ac);                  // upper storey
  for (const x of [-1.15, 1.15]) P.arch(0.85, 1.55, x, 4.6, -(d - 1.7) / 2 - 0.02, 0x33302b);
  const zf2 = (d - 1.7) / 2 + 0.02;                                    // mặt trước tầng trên (GY11: 10.jpg)
  P.box(w - 2.0, 1.5, 0.1, 0, 4.55, zf2, 0x8fb8c8);                    // bích họa rồng mây xanh lam
  P.ico(0.42, 0, 5.3, zf2 + 0.06, 0x2a2824, 1, 1, 0.35);               // cửa tròn moon window tối
  P.box(1.7, 0.5, 0.12, 0, 6.15, zf2 + 0.06, C.lacquer);               // biển hiệu đỏ chữ vàng
  P.box(1.3, 0.14, 0.06, 0, 6.32, zf2 + 0.13, C.gold);
  P.hip(w + 0.6, d + 0.6, 1.5, 0, 6.65, 0, C.tile);                    // tile roof
  P.box(w - 1.2, 0.3, 0.35, 0, 8.0, 0, C.tileDk);                      // ridge
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * (w / 2 + 0.1), 6.85, sz * (d / 2 + 0.1), C.tileDk);
  for (const sx of [-1, 1]) P.horn(sx * (w / 2 - 0.6), 8.05, 0, C.white); // đầu hồi cuộn rồng trắng (GY11: 10.jpg)
  P.ico(0.26, 0, 8.35, 0, C.white, 1, 1.3, 1);                         // nóc đắp trắng-vữa (KHÔNG vàng — 10.jpg)
}

// Tháp Bút on Núi Độc Tôn — fresh rebuild (PS19, WAVE 21): jagged boulder
// mound + 6-tier tapering grey-green stone shaft + pointed pen-tip spire.
// Photo-driven (stock/thamkhao/thap-but 2-3): angular boulders (not a smooth
// dome), solid antique stone with carved framed panels — NO white plaques on
// every face, NO gold, NO modern glass/signage/balconies — and taller, slimmer
// historical proportions than the old 5-tier block (top ~16.3 vs ~14.4).
// GX50 (WAVE 87) per stock/thamkhao/thap-but 2-3 + den-ngoc-son/3 (thap-but/1
// = MISLABELED bridge, skipped): red inscription bands on the shaft faces
// (2.jpg), ogee bud finial replacing the bare spike (3.jpg), Dinh Kon Son
// shrine hut on the mound shoulder (2.jpg + den-ngoc-son/3 left), curved
// stone planter rim at the mound foot (den-ngoc-son/3) and the canopy
// (great leaning tree + rear crowns + bamboo clump) that photos show wrapping
// the plot. Leaf/trunk hexes reuse tree() palette for GZ09 Thap Rua sync.
function thapBut(P) {
  let s = 0x7a1e9c;                                   // deterministic LCG
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const rock = (x, y, z, r, sx, sy, sz, hex) => {     // angular detail-0 boulder
    const g = new T.IcosahedronGeometry(r, 0);
    g.scale(sx * (0.85 + rnd() * 0.3), sy * (0.85 + rnd() * 0.3), sz * (0.85 + rnd() * 0.3));
    g.rotateY(rnd() * Math.PI);
    g.translate(x + (rnd() - 0.5) * 0.5, y + (rnd() - 0.5) * 0.3, z + (rnd() - 0.5) * 0.5);
    P.put(g, hex);
  };
  const RK = [0x82898a, 0x767d7c, 0x8d9494, 0x6e7876, 0x7d8582];   // grey/blue-green stone
  rock(0, 0, 0, 5.2, 1.25, 0.58, 1.25, RK[0]);                      // mound core
  for (let k = 0; k < 14; k++) {                                    // jagged boulder ring
    const a = k / 14 * Math.PI * 2 + rnd() * 0.4, rr = 3.2 + rnd() * 1.3;
    rock(Math.sin(a) * rr, 0.4 + rnd() * 0.7, Math.cos(a) * rr,
      0.9 + rnd() * 0.8, 1.2, 0.8, 1.2, RK[k % RK.length]);
  }
  for (const [ex, ez] of [[1.9, 1.6], [-2.0, 1.4], [1.5, -2.0], [-1.6, -1.8], [0.2, 2.4]])
    rock(ex, 2.3, ez, 0.85, 1.1, 0.8, 1.1, RK[ex > 0 ? 2 : 4]);     // crest boulders
  P.box(3.0, 0.9, 3.0, 0, 2.9, 0, 0x7f867f);                        // stone plinth
  let y = 3.8, w = 2.2;
  for (let i = 0; i < 6; i++) {
    P.box(w, 1.5, w, 0, y, 0, i % 2 ? 0x9a948a : 0x918b81);         // tier body (KR54 v2: warm grey stone)
    for (let k = 0; k < 4; k++) {                                   // carved stone panels
      const a = k * Math.PI / 2, sn = Math.sin(a), cs = Math.cos(a);
      P.box(w * 0.54, 1.05, 0.07, sn * (w / 2 + 0.02), y + 0.22, cs * (w / 2 + 0.02), 0x6f6a62, a);
      P.box(w * 0.42, 0.9, 0.07, sn * (w / 2 + 0.05), y + 0.3, cs * (w / 2 + 0.05), 0x8a847b, a);
      if (k === 0 || k === 2)                                       // KR54 v2: red inscription on EVERY tier
        P.box(w * 0.15, 0.82, 0.05, sn * (w / 2 + 0.09), y + 0.3, cs * (w / 2 + 0.09), 0x9e2b25, a);
    }
    P.box(w + 0.3, 0.18, w + 0.3, 0, y + 1.5, 0, C.stoneDk);        // cornice band
    y += 1.84; w *= 0.82;                                           // KR54 v2: stronger taper
  }
  const yTop = y - 0.18;                                            // 14.30: cornice top
  P.box(1.05, 0.34, 1.05, 0, yTop, 0, 0x767d78);                    // abacus
  // GX50 finial (thap-but/3): plinth + ogee bud + pen tip, not a bare spike
  P.box(0.9, 0.22, 0.9, 0, yTop + 0.11, 0, 0x7f867f);               // finial plinth
  P.cyl(0.30, 0.42, 0.34, 8, 0, yTop + 0.39, 0, 0x8d9494);          // bud base
  const fg = new T.IcosahedronGeometry(0.26, 1);                    // bud bulge
  fg.scale(1, 1.7, 1); fg.translate(0, yTop + 0.80, 0); P.put(fg, 0x939a94);
  P.cyl(0.02, 0.14, 0.55, 6, 0, yTop + 1.38, 0, 0x8d9494);          // pen tip
  // GX50 Dinh Kon Son shrine on the mound shoulder (thap-but/2 right of tower)
  const X0 = 4.4, Z0 = 2.6;
  P.box(2.6, 0.55, 2.1, X0, 1.05, Z0, 0x7f867f);                    // stone plinth
  P.box(2.0, 1.5, 1.5, X0, 2.05, Z0, 0x6b736f);                     // shrine body
  P.arch(0.9, 1.05, X0, 1.45, Z0 + 0.76);                           // arched niche mouth
  P.box(0.16, 1.1, 0.06, X0 - 0.75, 2.0, Z0 + 0.78, 0x868d87);      // jamb plaque L
  P.box(0.16, 1.1, 0.06, X0 + 0.75, 2.0, Z0 + 0.78, 0x868d87);      // jamb plaque R
  P.hip(2.7, 2.2, 0.75, X0, 2.8, Z0, C.tileDk);                     // curved tile cap
  P.box(2.9, 0.12, 0.3, X0, 3.55, Z0, C.stoneDk);                   // ridge
  P.horn(X0 - 1.3, 2.95, Z0 - 1.0, C.tileDk);                       // upturned eaves
  P.horn(X0 + 1.3, 2.95, Z0 + 1.0, C.tileDk);
  // GX50 curved stone planter rim at the mound foot (den-ngoc-son/3), gate gap
  for (let k = 0; k < 14; k++) {
    const a = k / 14 * Math.PI * 2 + 0.2;
    if (a > 1.2 && a < 2.2) continue;
    P.box(1.7, 0.5, 0.4, Math.sin(a) * 7.2, 0.25, Math.cos(a) * 7.2, 0x7f867f, a);
  }
  // KR54 v2: stone stair climbing through the gate gap up to the plinth
  for (let k = 0; k < 6; k++) {
    const rr = 10.4 - k * 1.45, sy2 = 0.26 + k * 0.52;
    P.box(2.4, 0.52, 1.5, Math.sin(1.7) * rr, sy2, Math.cos(1.7) * rr, k % 2 ? 0x8a847b : 0x918b81, 1.7);
  }
  // GX50 canopy: great leaning tree arching over the shaft (thap-but/2)
  const lt = new T.CylinderGeometry(0.22, 0.5, 7.5, 7);
  lt.rotateZ(-0.75); lt.translate(-6.0, 3.0, -1.0); P.put(lt, C.trunk);
  for (const [cx2, cy2, cz2, cr] of [[-3.4, 6.2, -0.8, 2.2], [-2.0, 7.0, -0.3, 1.7], [-4.6, 5.4, -1.4, 1.5], [-1.0, 6.2, -1.0, 1.2]])
    P.ico(cr, cx2, cy2, cz2, cr > 1.6 ? C.leafA : C.leafC, 1.15, 0.85, 1.15);
  for (const [tx2, tz2] of [[-5.6, -3.8], [4.6, -3.4]]) {           // rear round crowns (KR54 v2: smaller, closer)
    P.cyl(0.24, 0.32, 3.0, 6, tx2, 0, tz2, 0x6b4a32);
    P.ico(1.6, tx2, 3.9, tz2, C.leafC, 1, 0.9, 1);
  }
  for (let k = 0; k < 5; k++) {                                     // bamboo clump behind
    const bx = 2.2 + (k % 3) * 0.5, bz = -6.2 - (k % 2) * 0.6;
    P.cyl(0.05, 0.07, 6.5 + (k % 3), 5, bx, 0, bz, C.leafA);
    P.ico(0.55, bx, 6.6 + (k % 3), bz, C.leafC, 1, 1.3, 1);
  }
  // KR54: paved apron + curb ring at the plot foot (thap-but/2,3: stone base
  // around the mound, not open grass); gate gap kept open as the planter rim
  for (let k = 0; k < 22; k++) {
    const a = k / 22 * Math.PI * 2 + 0.2;
    if (a > 1.2 && a < 2.2) continue;
    P.box(2.9, 0.22, 0.5, Math.sin(a) * 9.6, 0, Math.cos(a) * 9.6, C.stoneDk, a);
    P.box(2.6, 0.14, 2.6, Math.sin(a) * 11.1, 0, Math.cos(a) * 11.1, C.granite, a);
  }
  // KR54: street trees hugging the plot (thap-but/2,3: dense canopy at the
  // tower base). Local space like the rear crowns above, palette hexes only.
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2 + 0.45;
    if (a > 1.1 && a < 2.3) continue;
    const tx3 = Math.sin(a) * 12.6, tz3 = Math.cos(a) * 12.6;
    P.cyl(0.24, 0.34, 3.6, 6, tx3, 0, tz3, 0x6b4a32);
    P.ico(1.9, tx3, 4.3, tz3, k % 2 ? C.leafA : C.leafC, 1.1, 0.9, 1.1);
    P.ico(1.3, tx3 + 0.9, 3.6, tz3 - 0.7, C.leafC, 1, 0.85, 1);
  }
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
// Photo-verified fixes (REF_NOTES_hoguom): brighter vermilion #c62d20, 13 pairs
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
  // GY02 (WAVE 71): X cross-braces between adjacent leg pairs on both side
  // faces — photo GA/065 (nearest night shot): the X/diagonal read between the
  // red piers was the strongest detail phase 1 lacked. Anchors sit ON the
  // leaning leg centrelines. Merged via S.add = +0 draw calls.
  const legOff = (s, t, y) => {
    const h = yAt(t) - 0.15, f = Math.max(0, Math.min(1, (y - 0.05) / h));
    return s * (zOut + (zIn - zOut) * f);
  };
  for (let i = 1; i < m - 1; i++) {
    const t1 = i / m, t2 = (i + 1) / m;
    const [px, pz] = pt(t1), [qx, qz] = pt(t2);
    const yu = Math.min(yAt(t1), yAt(t2)) - 0.30, yl = 0.40;
    for (const s of [-1, 1]) {
      const a1 = legOff(s, t1, yu), b1 = legOff(s, t1, yl);
      const a2 = legOff(s, t2, yu), b2 = legOff(s, t2, yl);
      beam([px + nx * a1, yu, pz + nz * a1], [qx + nx * b2, yl, qz + nz * b2], 0.07, VERD);
      beam([px + nx * b1, yl, pz + nz * b1], [qx + nx * a2, yu, qz + nz * a2], 0.07, VERD);
    }
  }
  // GY02: ONE pair of single warm-headed lamp posts at the shore-end foot
  // (photo GA/064: warm bank light; spec: 1-2 posts, NOT a row, none on deck).
  // 2.5 m off the walk axis so the approach stays clear; merged = +0 draws.
  // Returns the head centres so the call site can wire night glow (fr.huc).
  const heads = [];
  for (const s of [-1, 1]) {
    const lx = A[0] - ux * 2.0 + nx * s * 2.5, lz = A[1] - uz * 2.0 + nz * s * 2.5;
    const base = 0.15, H = 3.4;
    const post = new T.CylinderGeometry(0.055, 0.085, H, 6);
    post.translate(lx, base + H / 2, lz);
    S.add(post, 0x33383a);
    const ax = A[0] - lx, az = A[1] - lz, al = Math.hypot(ax, az) || 1;
    const ex = lx + (ax / al) * 0.45, ez = lz + (az / al) * 0.45;
    beam([lx, base + H - 0.08, lz], [ex, base + H - 0.08, ez], 0.05, 0x33383a);
    beam([ex, base + H - 0.08, ez], [ex, base + H - 0.22, ez], 0.04, 0x33383a);
    const head = new T.SphereGeometry(0.17, 8, 6);
    head.scale(1, 0.8, 1);
    head.translate(ex, base + H - 0.34, ez);
    S.add(head, 0xf3ead6);
    heads.push([ex, base + H - 0.34, ez]);
  }
  return heads;
}

// Nhà thờ Lớn (St Joseph): weathered dark stone, twin square towers, rose window
function church(P, W, D) {
  // ref: Commons "Hanoi St Joseph's cathedral.jpg" — towers take ~1/3 of the
  // facade each, flat crenellated tops, rows of lancet triplets
  const tw = Math.max(6.4, W * 0.36), tz = D / 2 - tw / 2, tx = W / 2 - tw / 2, TH = 31.5;
  // GH55: weathered aged-grey brick walls (photos GB/02, GB/013): dark rain streaks,
  // whitewash patches, grime skirt, moss at the base. Vertex-colour bucket -> +0 draws.
  const WST1 = 0x4a4a44, WST2 = 0x35352f, WPATCH = 0xc6c6bf, WGRIME = 0x5c5b54, WMOSS = 0x55603f;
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
    // GH55 tower weathering: grime skirt, front + outer-side rain streaks, limewash
    // patches, moss. Offsets +0.04..0.05 sit proud of the wall (no z-fight), behind
    // the +0.15 band cornices so streaks read as running under the string courses.
    const fx = s * tx, fz = tz + tw / 2, ox = s * (tx + tw / 2);
    P.box(tw + 0.08, 0.8, tw + 0.08, fx, 0, tz, WGRIME);
    for (const [dx, w, h, y0, col] of [
      [-0.40 * tw, 0.34, 27.5, 1.0, WST1], [-0.135 * tw, 0.42, 20.0, 8.6, WST2],
      [0.135 * tw, 0.30, 27.5, 1.0, WST1], [0.40 * tw, 0.40, 13.5, 15.6, WST2],
    ]) P.box(w, h, 0.08, fx + dx, y0, fz + 0.04, col);
    for (const [dz, w, h, y0, col] of [
      [-0.30 * tw, 0.36, 26.0, 1.2, WST1], [0.10 * tw, 0.30, 18.5, 8.8, WST2],
    ]) P.box(0.08, h, w, ox + s * 0.04, y0, tz + dz, col);
    P.box(1.2, 1.9, 0.06, fx - 0.27 * tw, 2.0, fz + 0.05, WPATCH);
    P.box(1.2, 1.6, 0.06, fx, 13.4, fz + 0.05, WPATCH);
    P.box(1.2, 1.5, 0.06, fx - 0.27 * tw, 20.3, fz + 0.05, WPATCH);
    P.box(0.06, 1.8, 1.3, ox + s * 0.05, 5.2, tz - 0.05 * tw, WPATCH);
    P.box(0.9, 1.2, 0.06, fx - 0.27 * tw, 0.15, fz + 0.05, WMOSS);
    P.box(0.06, 1.0, 0.8, ox + s * 0.05, 0.15, tz - 0.15 * tw, WMOSS);
  }
  // clock under the central gable + Regina Pacis statue in the forecourt
  // PV23: prominent round clock (white face, dark rim, hands) on the gable face
  P.cyl(1.5, 1.5, 0.16, 20, 0, 0, 0, C.churchDk).rotateX(Math.PI / 2).translate(0, 20.3, D / 2 + 0.02);
  P.cyl(1.3, 1.3, 0.16, 20, 0, 0, 0, 0xe8e4da).rotateX(Math.PI / 2).translate(0, 20.3, D / 2 + 0.08);
  P.box(0.14, 1.05, 0.06, 0, 20.3, D / 2 + 0.18, C.dark);            // minute hand
  P.put(new T.BoxGeometry(0.12, 0.75, 0.06).translate(0, 0.375, 0).rotateZ(-2.1).translate(0, 20.3, D / 2 + 0.18), C.dark); // hour hand
  P.box(1.2, 3.5, 1.2, 0, 0, D / 2 + 9, 0xd8d0bc);
  P.box(0.6, 1.9, 0.6, 0, 3.5, D / 2 + 9, C.gold);
  // forecourt: flush stone plaza on a border band, portal steps, kerb walls,
  // hedges, bowl planters, tree rows, low fence with gate posts (Y09 grounds)
  const fz2 = D / 2 + 14, fw2 = W * 1.15;
  P.box(fw2 + 2.4, 0.1, 28.4, 0, -0.08, fz2, 0x8f8a7e);
  P.box(fw2, 0.12, 26, 0, -0.06, fz2, 0xb6b0a2);
  P.box(6.5, 0.3, 1.1, 0, 0, D / 2 + 0.9, C.granite);            // portal steps
  P.box(5.5, 0.3, 0.8, 0, 0.3, D / 2 + 0.5, C.granite);
  for (const s of [-1, 1]) {
    P.box(0.5, 0.7, 26, s * fw2 / 2, 0, fz2, C.churchDk);
    P.box(3.4, 1.1, 1.2, s * W * 0.26, 0, D / 2 + 6.5, C.leafA);
    P.cyl(1.6, 1.2, 1.0, 10, s * W * 0.40, 0, D / 2 + 12.5, 0xd8d2c4);
    P.ico(1.3, s * W * 0.40, 1.5, D / 2 + 12.5, C.leafC, 1.1, 0.8, 1.1);
    for (let k = 0; k < 5; k++) {                                // tree row
      const tz2 = D / 2 + 5.5 + k * 5.0;
      P.cyl(0.28, 0.38, 3.0, 6, s * (fw2 / 2 - 1.7), 0, tz2, 0x6b4a32);
      P.ico(2.4, s * (fw2 / 2 - 1.7), 4.0, tz2, k % 2 ? C.leafC : C.leafA, 1, 0.9, 1); // PV23 big canopy
    }
    for (let k = 0; k < 7; k++) {                                // fence, gate gap mid
      if (k === 3) continue;
      P.box(fw2 / 7 - 0.6, 0.55, 0.2, -fw2 / 2 + (k + 0.5) * fw2 / 7, 0.35, D / 2 + 26.8, C.granite);
    }
    for (const k of [0, 1, 2, 5, 6, 7])
      P.box(0.5, 1.0, 0.5, -fw2 / 2 + k * fw2 / 7, 0, D / 2 + 26.8, C.churchDk);
    for (const k of [3, 4])
      P.box(0.7, 1.5, 0.7, -fw2 / 2 + k * fw2 / 7, 0, D / 2 + 26.8, C.churchDk);
  }
  const fw = W - 2 * tw;
  P.box(fw, 20, 2.2, 0, 0, D / 2 - 1.1, C.church);                   // central facade
  P.gable(2.2, fw, 4.5, 0, 20, D / 2 - 1.1, C.church, Math.PI / 2);
  // GH55 facade weathering: grime skirt, streaks under the flanking lancet sills,
  // limewash patches high on the wall, moss at the corners (positions relative to
  // fw so they stay on the wall for any footprint width).
  P.box(fw + 0.06, 0.8, 2.26, 0, 0, D / 2 - 1.1, WGRIME);
  for (const s of [-1, 1]) {
    P.box(0.5, 6.7, 0.08, s * 2.9, 0.9, D / 2 + 0.05, WST1);
    P.box(1.0, 1.4, 0.06, s * (fw / 2 - 0.8), 17.2, D / 2 + 0.05, WPATCH);
    P.box(0.7, 1.0, 0.06, s * (fw / 2 - 0.35), 0.15, D / 2 + 0.05, WMOSS);
  }
  P.box(0.35, 3.4, 0.35, 0, 24.3, D / 2 - 1.1, C.churchDk);           // cross
  P.box(1.8, 0.35, 0.35, 0, 26.3, D / 2 - 1.1, C.churchDk);
  // PV23: rose window with radial tracery (rim ring, dark glass, 8 spokes, hub)
  P.cyl(2.9, 2.9, 0.15, 20, 0, 0, 0, C.churchDk).rotateX(Math.PI / 2).translate(0, 13.5, D / 2);
  P.cyl(2.5, 2.5, 0.2, 20, 0, 0, 0, C.dark).rotateX(Math.PI / 2).translate(0, 13.5, D / 2 + 0.1);
  for (let k = 0; k < 8; k++)
    P.put(new T.BoxGeometry(0.12, 2.45, 0.1).rotateZ(k * Math.PI / 4).translate(0, 13.5, D / 2 + 0.16), C.churchDk);
  P.cyl(0.42, 0.42, 0.12, 10, 0, 0, 0, C.churchDk).rotateX(Math.PI / 2).translate(0, 13.5, D / 2 + 0.18);
  // PV23: niche of St Joseph (sill, pilasters, white robed statue + head)
  P.box(1.6, 0.3, 0.5, 0, 16.3, D / 2 + 0.14, C.churchDk);
  P.box(0.25, 2.3, 0.4, -0.85, 16.4, D / 2 + 0.14, C.churchDk);
  P.box(0.25, 2.3, 0.4, 0.85, 16.4, D / 2 + 0.14, C.churchDk);
  P.box(0.8, 1.9, 0.35, 0, 16.5, D / 2 + 0.16, 0xe8e4da);             // robe
  P.ico(0.28, 0, 18.55, D / 2 + 0.16, 0xe8e4da);                      // head
  // PV23: taller pointed main portal with archivolt + flanking lancets
  P.arch(5.2, 10.0, 0, 0.2, D / 2 + 0.02, C.churchDk);
  P.arch(4.2, 9.2, 0, 0.2, D / 2 + 0.04);
  for (const x of [-2.6, 2.6]) P.arch(1.4, 4.4, x, 8.0, D / 2 + 0.03);
  // nave + aisles + apse
  const nl = D - tw - 6;
  P.box(W - 6, 17, nl, 0, 0, tz - tw / 2 - nl / 2, C.church);
  P.gable(nl, W - 5, 5.5, 0, 17, tz - tw / 2 - nl / 2, C.slate, Math.PI / 2);
  for (const s of [-1, 1]) {
    P.box(3, 9, nl, s * (W / 2 - 1.5), 0, tz - tw / 2 - nl / 2, C.churchDk);
    // GH55 aisle weathering: grime skirt + two rain streaks on the outer face
    P.box(3.06, 0.7, nl + 0.06, s * (W / 2 - 1.5), 0, tz - tw / 2 - nl / 2, WGRIME);
    P.box(0.08, 7.6, 0.4, s * (W / 2 + 0.04), 0.7, tz - tw / 2 - nl * 0.30, WST2);
    P.box(0.08, 6.0, 0.32, s * (W / 2 + 0.04), 0.7, tz - tw / 2 - nl * 0.65, WST1);
    for (let i = 0; i < 6; i++) P.arch(1.3, 5, 0, 0, 0.001).rotateY(s * Math.PI / 2).translate(s * (W / 2 - 3) - s * 0.0, 9.5, tz - tw / 2 - 4 - i * (nl - 6) / 5);
  }
  P.cyl(W / 2 - 3, W / 2 - 3, 15, 12, 0, 0, -D / 2 + 6, C.churchDk);
  P.cyl(0.5, W / 2 - 2.5, 5, 12, 0, 15, -D / 2 + 6, C.slate);
  // L09: forecourt plaza — trees + urns (duplicate paving/side-wall boxes removed:
  // already drawn above at identical coords, coplanar z-fight)
  for (const s of [-1, 1]) {
    P.cyl(0.2, 0.26, 2.4, 6, s * W * 0.36, 0, D / 2 + 15, C.trunk);
    P.ico(2.1, s * W * 0.36, 3.2, D / 2 + 15, C.leafA, 1, 1.1, 1);    // PV23 big canopy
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

// Bưu điện Hà Nội: long cream colonial block (photo 2: pale stone, not ochre),
// arched bays with hoods + piano-nobile balconies, entrance portico with tam
// cấp steps / square columns / brown portal, sidewalk canopy, clock tower.
function postOffice(P, W, D) {
  const H = 17;
  const YL = 0xe6dcc2, YW = 0xf2efe4, BR = 0x6b4a2e, BRD = 0x4a3320;  // cream / trim / brown portal
  const SHUT = 0x2d4a38, SHUTD = 0x1f3327;                            // WL18 dark-green wooden louver shutters
  P.box(W, H, D, 0, 0, 0, YL);                                        // cream colonial body
  P.box(W + 0.2, 1.0, D + 0.2, 0, 0, 0, 0x8d8578);                    // rusticated base course
  const n = Math.floor(W / 3.2);
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * (W / n);
    if (Math.abs(x) < 7) continue;
    for (let f = 0; f < 3; f++) {
      P.arch(1.5, 3.0, x, 4.2 + f * 4.0, D / 2 + 0.03, 0x3c4650);
      P.box(1.9, 0.22, 0.12, x, 4.0 + f * 4.0, D / 2 + 0.05, YW);     // sill
      P.box(2.0, 0.16, 0.28, x, 7.25 + f * 4.0, D / 2 + 0.1, YW);     // window hood
      if (f === 1) {                                                  // piano-nobile balcony
        P.box(1.9, 0.1, 0.55, x, 7.95, D / 2 + 0.28, YW);
        P.box(1.7, 0.62, 0.08, x, 8.05, D / 2 + 0.5, YW);
      }
      for (const sx of [-1, 1]) {                                     // WL18: cửa chớp gỗ flanking each bay (photo 3)
        P.box(0.68, 3.0, 0.1, x + sx * 1.12, 4.2 + f * 4.0, D / 2 + 0.09, SHUT);
        P.box(0.68, 0.07, 0.16, x + sx * 1.12, 5.66 + f * 4.0, D / 2 + 0.11, SHUTD);
      }
    }
  }
  for (const y of [3.6, 7.6, 11.6]) P.box(W + 0.3, 0.3, D + 0.3, 0, y, 0, YW);
  P.box(W + 0.4, 0.6, D + 0.4, 0, H, 0, YW);
  P.box(W - 4, 3.0, 0.1, 0, 0, D / 2 + 0.03, 0x2f3540);               // ground glazing
  for (const s of [-1, 1]) {                                          // deep sidewalk eave, gap at portico
    P.box(46, 0.25, 1.6, s * 30, 4.02, D / 2 + 0.8, YW);
    P.box(46, 0.55, 0.25, s * 30, 4.27, D / 2 + 1.5, YW);             // fascia
  }
  // entrance portico on the tower front: podium + tam cấp steps, columns, portal
  P.box(13.2, 1.02, 1.4, 0, 0, D / 2 + 2.2, 0x9a9488);                // podium (columns stand on it)
  P.box(7.8, 0.78, 0.35, 0, 0, D / 2 + 3.075, 0x9a9488);              // tam cấp top tread
  P.box(8.4, 0.52, 0.35, 0, 0, D / 2 + 3.425, 0x9a9488);              // middle tread
  P.box(9.0, 0.26, 0.35, 0, 0, D / 2 + 3.775, 0x9a9488);              // bottom tread
  for (const cx of [-5.8, 5.8]) P.box(0.8, 4.02, 0.8, cx, 0, D / 2 + 2.0, BR);   // square columns
  P.box(13.2, 0.68, 1.2, 0, 4.02, D / 2 + 2.0, YW);                   // portico lintel
  P.box(6.4, 3.0, 0.2, 0, 1.02, D / 2 + 1.52, BRD);                   // portal recess on tower face
  for (const px of [-3.7, 3.7]) P.box(0.7, 3.0, 0.25, px, 1.02, D / 2 + 1.55, BR); // portal pilasters
  P.box(2.4, 2.6, 0.1, 0, 1.02, D / 2 + 1.63, 0x2a2018);              // door leaf
  P.box(8.0, 1.2, 0.2, 0, 5.0, D / 2 + 0.06, YW);                     // blank sign board (VNPT band, photo 2)
  // clock tower on the facade centre
  P.box(10, 33, 7, 0, 0, D / 2 - 2, YL);
  P.box(11.0, 0.5, 8.0, 0, 25.3, D / 2 - 2, YW);                      // clock-stage cornice
  P.box(10.6, 0.6, 7.6, 0, 33, D / 2 - 2, YW);
  P.hip(5.5, 5.5, 2.0, 0, 33.6, D / 2 - 2, 0x8a867c);                 // cupola cap
  P.cyl(2.3, 2.3, 0.2, 24, 0, 0, 0, C.white).rotateX(Math.PI / 2).translate(0, 28, D / 2 + 1.6);
  P.box(0.18, 1.7, 0.1, 0, 28.6, D / 2 + 1.75, C.dark);
  P.box(1.2, 0.18, 0.1, 0.5, 28, D / 2 + 1.75, C.dark);
  for (let k = 0; k < 4; k++) P.box(1.3, 18, 0.1, (k - 1.5) * 2.2, 6, D / 2 + 1.52, 0x3c4650);
}

// Tháp Hòa Phong (Báo Ân temple remnant, 1842) — PV06 rebuild from stock/thamkhao
// refs: pale weathered grey-tan brick (not dark monolith), tapering tiers to OSM
// h=10.5, TRUE tứ môn = 4 arched doors on tier 1 only (moulded surrounds, keystone,
// gate-name plaques Báo Ân/Báo Nghĩa/Báo Đức/Báo Phúc), tier 2 framed panel +
// sanskrit roundel + blind windows, tier 3 name panels (E/W "Hòa Phong", N/S
// "Báo Thiên tháp"), curved tile roof with upturned corner horns + gold lotus finial.
function hoaPhong(P, W) {
  const wall = [0xb0a289, 0xb8ab92, 0xc0b49b]; // weathered pale brick, lighter up the tiers
  const course = 0xc3b79e, trim = 0xc7bda6, panel = 0xd8cfb8, pilas = 0xa2947c, patch = 0xa9705a;
  // plinth: two steps
  P.box(W + 1.5, 0.3, W + 1.5, 0, 0, 0, 0x8f887a);
  P.box(W + 1.1, 0.26, W + 1.1, 0, 0.3, 0, 0xa39b8b);
  // ---- tier 1: four arched doors (tứ môn) ----
  const h1 = 3.9, y1 = 0.56;
  P.box(W, h1, W, 0, y1, 0, wall[0]);
  for (let c = 1; c <= 4; c++) P.box(W + 0.07, 0.08, W + 0.07, 0, y1 + (h1 * c) / 5 - 0.04, 0, course);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    P.box(0.34, h1 - 0.2, 0.34, sx * (W / 2 - 0.05), y1, sz * (W / 2 - 0.05), pilas);
    P.box(0.5, 0.16, 0.5, sx * (W / 2 - 0.05), y1 + h1 - 0.36, sz * (W / 2 - 0.05), C.stone); // capital
  }
  for (let k = 0; k < 4; k++) {
    const r = k * Math.PI / 2;
    P.box(1.85, 3.0, 0.14, 0, y1 + 0.1, W / 2 + 0.05, trim).rotateY(r);      // moulded door surround
    P.arch(1.45, 2.65, 0, y1 + 0.1, W / 2 + 0.13).rotateY(r);                // dark arched opening
    P.box(0.24, 0.32, 0.18, 0, y1 + 2.42, W / 2 + 0.14, panel).rotateY(r);   // keystone
    P.box(1.5, 0.55, 0.12, 0, y1 + 3.25, W / 2 + 0.06, panel).rotateY(r);    // gate-name plaque
    P.box(1.2, 0.32, 0.08, 0, y1 + 3.36, W / 2 + 0.1, C.dark).rotateY(r);    // inscription inset
    P.box(0.8, 0.45, 0.06, (k % 2 ? -1 : 1) * W * 0.32, y1 + 0.7 + (k % 3) * 0.9, W / 2 + 0.01, patch).rotateY(r);
  }
  P.box(W + 0.55, 0.28, W + 0.55, 0, y1 + h1, 0, trim);           // diềm band
  P.box(W + 0.8, 0.12, W + 0.8, 0, y1 + h1 + 0.28, 0, C.stone);   // projecting lip
  P.hip(W + 0.95, W + 0.95, 0.42, 0, y1 + h1 + 0.4, 0, 0x6b5d4f); // shallow tile eave
  // ---- tier 2: framed panel + sanskrit roundel + blind windows ----
  const w2 = W * 0.76, h2 = 2.2, y2 = y1 + h1 + 0.82;
  P.box(w2, h2, w2, 0, y2, 0, wall[1]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    P.box(0.28, h2 - 0.16, 0.28, sx * (w2 / 2 - 0.04), y2, sz * (w2 / 2 - 0.04), pilas);
    P.box(0.42, 0.14, 0.42, sx * (w2 / 2 - 0.04), y2 + h2 - 0.3, sz * (w2 / 2 - 0.04), C.stone);
  }
  for (let k = 0; k < 4; k++) {
    const r = k * Math.PI / 2;
    P.box(1.4, 1.65, 0.1, 0, y2 + 0.3, w2 / 2 + 0.04, trim).rotateY(r); // framed panel
    const md = P.cyl(0.44, 0.44, 0.14, 14, 0, -0.07, 0, panel);   // roundel
    md.rotateX(Math.PI / 2); md.translate(0, y2 + 1.12, w2 / 2 + 0.12); md.rotateY(r);
    const mi = P.cyl(0.3, 0.3, 0.16, 14, 0, -0.08, 0, 0x8a8272);  // carved sanskrit centre
    mi.rotateX(Math.PI / 2); mi.translate(0, y2 + 1.12, w2 / 2 + 0.14); mi.rotateY(r);
    for (const sx of [-1, 1]) P.box(0.3, 0.42, 0.07, sx * (w2 / 2 - 0.28), y2 + 0.5, w2 / 2 + 0.08, C.dark).rotateY(r);
  }
  P.box(w2 + 0.5, 0.24, w2 + 0.5, 0, y2 + h2, 0, trim);
  P.box(w2 + 0.72, 0.1, w2 + 0.72, 0, y2 + h2 + 0.24, 0, C.stone);
  P.hip(w2 + 0.85, w2 + 0.85, 0.36, 0, y2 + h2 + 0.34, 0, 0x6b5d4f);
  // ---- tier 3: name panels + cornice ----
  const w3 = W * 0.56, h3 = 1.4, y3 = y2 + h2 + 0.7;
  P.box(w3, h3, w3, 0, y3, 0, wall[2]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.box(0.22, h3 - 0.14, 0.22, sx * (w3 / 2 - 0.03), y3, sz * (w3 / 2 - 0.03), pilas);
  for (let k = 0; k < 4; k++) {
    const r = k * Math.PI / 2;
    P.box(1.15, 0.52, 0.1, 0, y3 + 0.5, w3 / 2 + 0.04, panel).rotateY(r);  // name panel
    P.box(0.92, 0.3, 0.07, 0, y3 + 0.6, w3 / 2 + 0.08, C.dark).rotateY(r); // inscription
  }
  P.box(w3 + 0.4, 0.16, w3 + 0.4, 0, y3 + h3, 0, C.stone); // cornice
  // ---- curved tile roof, upturned horns, gold lotus-bud finial ----
  const ty = y3 + h3 + 0.16;
  P.hip(w3 + 1.0, w3 + 1.0, 0.55, 0, ty, 0, C.tile);          // main tile roof (ridge ≈10.5 = OSM h)
  P.hip(w3 * 0.66, w3 * 0.66, 0.4, 0, ty + 0.42, 0, C.tileDk); // upper ridge cap
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * (w3 + 1.0) * 0.44, ty + 0.1, sz * (w3 + 1.0) * 0.44, C.tileDk); // đao corner horns
  P.cyl(0.05, 0.2, 0.6, 6, 0, ty + 0.6, 0, C.gold);           // finial spire
  P.ico(0.13, 0, ty + 1.28, 0, C.gold, 1, 1.35, 1);           // lotus-bud finial
}

// Chợ Đồng Xuân: big hall, 5-bay arched facade with pediments
function dongXuan(P, W, D) {
  // WL20: taller hall (scale remark), lattice-filled arches + French pediments
  // + red roofline sign (refs 1+2), mouldings, forecourt lamps/signs/trees.
  const HN = 13;
  P.box(W, HN, D, 0, 0, 0, 0xcfbf98);
  for (let i = 0; i < 6; i++) P.gable(W - 2, D / 6 + 1, 3.6, 0, HN, -D / 2 + (i + 0.5) * D / 6, 0x8f9498);  // sawtooth tôn roofs
  P.box(W + 0.4, 0.5, 0.5, 0, HN - 0.4, D / 2 + 0.1, 0xd4c290);
  P.box(W + 0.4, 0.5, 0.5, 0, HN - 0.4, -D / 2 - 0.1, 0xd4c290);
  P.box(0.5, 0.5, D + 0.4, W / 2 + 0.1, HN - 0.4, 0, 0xd4c290);
  P.box(0.5, 0.5, D + 0.4, -W / 2 - 0.1, HN - 0.4, 0, 0xd4c290);
  const bays = 5, bw = W / bays;
  for (let i = 0; i < bays; i++) {
    const x = -W / 2 + (i + 0.5) * bw, mid = i === 2;
    const h = mid ? 18 : 15;
    P.box(bw - 0.6, h, 1.6, x, 0, D / 2 + 0.6, 0xe3d3a5);
    P.gable(1.6, bw - 0.6, mid ? 4 : 3, x, h, D / 2 + 0.6, 0xe3d3a5, Math.PI / 2);
    const ah = mid ? 12 : 10;
    P.arch(bw * 0.55, ah, x, 0, D / 2 + 1.42);
    // perforated lattice panel filling the arch (old-photo refs)
    P.box(bw * 0.5, ah - 0.8, 0.16, x, 0.4, D / 2 + 1.3, 0xd8d2c2);
    for (let j = 0; j < 4; j++) P.box(0.16, ah - 1.4, 0.1, x + (j - 1.5) * bw * 0.11, 0.7, D / 2 + 1.42, 0x6b6558);
    for (let j = 0; j < 3; j++) P.box(bw * 0.46, 0.14, 0.1, x, 1.4 + j * (ah - 2.4) / 2, D / 2 + 1.42, 0x6b6558);
    // French stepped pediment on every bay (photo 2), bigger curved one mid (photo 1)
    P.box(bw * 0.62, 1.0, 0.6, x, h, D / 2 + 0.6, 0xe3d3a5);
    P.box(bw * (mid ? 0.46 : 0.4), 0.9, 0.5, x, h + 1.0, D / 2 + 0.6, 0xe3d3a5);
    P.box(bw * (mid ? 0.26 : 0.18), 0.8, 0.4, x, h + 1.9, D / 2 + 0.6, 0xe3d3a5);
    P.box(0.35, 1.1, 0.35, x, h + 2.7, D / 2 + 0.6, 0xd4c290);
    if (mid) { P.box(1.1, 1.1, 0.3, x, h + 1.4, D / 2 + 0.95, 0x7a5c32); }  // oculus
    P.box(bw * 0.35, 0.5, 0.2, x, mid ? 13.6 : 11.6, D / 2 + 1.45, 0x7a5c32);
  }
  for (let i = 0; i <= bays; i++) P.box(1.2, 16.5, 2.2, -W / 2 + i * bw, 0, D / 2 + 0.6, 0xd4c290);
  // red CHỢ ĐỒNG XUÂN roofline sign (photo 1)
  for (let i = 0; i < 12; i++)
    P.box(1.5, 2.0, 0.35, -18.2 + i * 3.3, HN + 1.6, D / 2 - 1.5, 0xb02a1e);
  // Y11 market square: paved forecourt, two rows of stall booths with awnings,
  // corner trees, low kerb walls — photo ct-29 shows the facade on bare ground
  P.box(W + 16, 0.12, 18, 0, 0, D / 2 + 10, 0xb0aa9c);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
    const x = -W / 2 + 1.5 + i * (W - 3) / 5, z = D / 2 + 6.5 + r * 6;
    P.box(2.6, 2.4, 2.2, x, 0, z, 0x8a6b4a);
    P.box(3.0, 0.12, 2.8, x, 2.4, z, (i + r) % 2 ? 0xc46a3a : 0x4a7a4a);
  }
  for (const s of [-1, 1]) {
    P.box(0.5, 0.5, 18, s * (W / 2 + 8), 0, D / 2 + 10, 0x9a958c);
    P.cyl(0.24, 0.32, 2.8, 6, s * (W / 2 + 5.5), 0, D / 2 + 16, C.trunk);
    P.ico(2.0, s * (W / 2 + 5.5), 3.6, D / 2 + 16, 0x5c8a42, 1, 1.1, 1);
    P.ico(1.3, s * (W / 2 + 6.4), 2.6, D / 2 + 15.3, 0x6f9c4c);
  }
  // WL20: forecourt life — street lamps, vertical signs, 2 street trees
  for (const [lx, lz] of [[-W / 2 - 4, D / 2 + 4], [W / 2 + 4, D / 2 + 4], [-W / 2 - 4, D / 2 + 16], [W / 2 + 4, D / 2 + 16]]) {
    P.cyl(0.12, 0.16, 4.5, 6, lx, 0, lz, 0x3a3a3a);
    P.ico(0.3, lx, 4.7, lz, 0xffe9a0, 1, 1, 1);
  }
  for (const s of [-1, 1]) {
    P.box(1.2, 3.6, 0.3, s * (W / 2 - 8), 0, D / 2 + 17.5, 0xb02a1e);
    P.box(1.0, 0.5, 0.34, s * (W / 2 - 8), 2.6, D / 2 + 17.5, 0xe9e4d6);
  }
  for (const s of [-1, 1]) {
    P.cyl(0.26, 0.34, 3.0, 6, s * W * 0.22, 0, D / 2 + 17, C.trunk);
    P.ico(2.2, s * W * 0.22, 4.0, D / 2 + 17, 0x4f8a3c, 1, 1.1, 1);
    P.ico(1.4, s * W * 0.22 + 0.8, 3.0, D / 2 + 16.4, 0x3f7a35);
  }
}

// Văn Miếu Môn (WL13, THAM_VAN 3/10): compact one-storey gate, NOT a big hall:
// grey stone lower storey with mouldings + stone columns, white-grey plaster
// upper storey with arched niches and red lacquer pilasters, THREE through
// arches (centre bigger), stacked shrinking dark-tile roofs with upturned
// ridge ends, in an old courtyard: stone paving, brick rim wall, steles, trees.
function vanMieuMon(P, W, D) {
  const w = Math.min(W, 9), d = Math.min(D, 9);
  const PL = 0xd3ccb8, STG = 0xb9b3a4, BRK = 0x8a5a40;
  P.box(w + 11, 0.1, d + 11, 0, 0, 0, 0xcfc8b8);                           // courtyard paving
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.box(3.0, 0.12, 2.6, sx * (w / 2 + 2.9), 0.05, sz * (d / 2 + 2.9), 0x6f9e4a); // lawn corners
  for (const s of [-1, 1]) {                                               // brick rim wall
    P.box(0.5, 1.1, d + 10.4, s * (w / 2 + 4.6), 0, 0, BRK);
    P.box(w + 9.7, 1.1, 0.5, 0, 0, s * (d / 2 + 4.6), BRK);
  }
  P.box(w + 2, 0.6, d + 2, 0, 0, 0, C.stoneDk);                            // stylobate
  P.box(w, 2.6, d, 0, 0.6, 0, STG);                                        // grey stone lower storey
  for (const jy of [1.4, 2.3]) P.box(w + 0.08, 0.08, d + 0.08, 0, jy, 0, C.stoneDk); // mouldings
  for (const sx of [-1, 1]) P.cyl(0.28, 0.32, 2.6, 8, sx * (w / 2 - 0.5), 0.6, d / 2 + 0.15, STG); // stone columns
  for (const [ax, aw, ah] of [[0, 2.6, 2.2], [-w * 0.3, 1.6, 1.9], [w * 0.3, 1.6, 1.9]]) {
    P.arch(aw, ah, ax, 0.7, d / 2 + 0.02, C.dark);                         // through arches, front
    P.arch(aw, ah, ax, 0.7, -d / 2 - 0.02, C.dark);                        // …and back (xuyên qua)
  }
  P.box(w, 2.6, d, 0, 3.2, 0, PL);                                         // white-grey upper storey
  for (const ax of [-w * 0.28, 0, w * 0.28]) P.arch(1.3, 1.7, ax, 3.6, d / 2 + 0.02, 0x8f887a); // niches
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.box(0.4, 2.6, 0.4, sx * (w / 2 - 0.2), 3.2, sz * (d / 2 - 0.2), C.lacquer); // red pilasters
  P.box(w + 1.4, 0.35, d + 1.4, 0, 5.8, 0, C.lacquerDk);                   // beam
  P.hip(w + 2.6, d + 2.6, 2.0, 0, 6.15, 0, C.tileDk);                      // roof tier 1
  P.hip(w * 0.52, d * 0.52, 1.3, 0, 7.5, 0, C.tileDk);                     // roof tier 2 (shrunk)
  P.box(w * 0.56, 0.28, 0.4, 0, 8.6, 0, C.tileDk);                         // main ridge
  P.horn(-w * 0.28, 8.7, 0, C.tileDk); P.horn(w * 0.28, 8.7, 0, C.tileDk); // upturned ridge ends
  for (const sx of [-1, 1]) {                                              // stele monuments
    const x = sx * (w / 2 + 2.6), z = d / 2 + 2.4;
    P.box(1.3, 0.7, 1.3, x, 0.1, z, C.stone);
    P.box(0.85, 1.7, 0.3, x, 0.8, z, C.stoneDk);
    P.box(1.05, 0.28, 0.45, x, 2.5, z, C.stone);
  }
  for (const [tx, tz] of [[-w / 2 - 3.4, -d / 2 - 3.0], [w / 2 + 3.4, -d / 2 - 3.0], [-w / 2 - 3.6, d / 2 + 3.4], [w / 2 + 3.6, d / 2 + 3.4]]) {
    P.cyl(0.2, 0.3, 3.0, 6, tx, 0.1, tz, C.trunk);
    P.ico(2.1, tx, 4.4, tz, 0x4f7040, 1.15, 0.9, 1.15);
    P.ico(1.3, tx + 0.9, 3.7, tz - 0.6, 0x5c8a42);
  }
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

// Cột cờ Hà Nội (GF05, photos thamkhao/cot-co-ha-noi/3.jpg): one continuous
// tapered brick frustum (sloped faces, not stacked boxes) on the balustraded
// platform, cream rosette windows, weathered plaster/stain/moss patches,
// closed octagonal top lantern with dark-red shutters + octagonal cap + flag.
function cotCo(P, W) {
  const BR = 0x96543a, BR2 = 0x8a4a33, BRD = 0x6e3a28, WIN = 0x241d18, RAIL = 0xb9ac97;
  const ROS = 0xcfc3ab, PATCH = 0xc9a084, MOSS = 0x55603c, SHUT = 0x7a2a1e, LANT = 0x6a5044;
  const S2R = Math.SQRT2;
  // square frustum tier: half-widths hb->ht, base at y (4-sided cone, faces on axes)
  const fr = (hb, ht, h, y, hex) => P.cyl(ht * S2R, hb * S2R, h, 4, 0, y, 0, hex, Math.PI / 4);
  // platform (single 4.5 m tier: night_lights glowCotCo niches sit at W/2)
  P.box(W, 4.5, W, 0, 0, 0, BR);
  P.box(W * 1.02, 0.35, W * 1.02, 0, 2.2, 0, BRD);        // mid band
  P.box(W * 0.95, 0.5, W * 0.95, 0, 4.5, 0, BRD);         // cornice lip
  const bTop = 5.0, bHalf = W * 0.45 - 0.3;                 // base parapet railing
  for (let s = -bHalf; s <= bHalf + 0.01; s += 2.6)
    for (const q of [[s, -bHalf], [s, bHalf], [-bHalf, s], [bHalf, s]])
      P.box(0.24, 0.95, 0.24, q[0], bTop, q[1], RAIL);
  for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
    P.box(0.8, 1.2, 0.8, q[0] * bHalf, bTop, q[1] * bHalf, BRD);   // corner piers
  P.box(bHalf * 2, 0.22, 0.2, 0, bTop + 0.95, -bHalf, RAIL);
  P.box(bHalf * 2, 0.22, 0.2, 0, bTop + 0.95, bHalf, RAIL);
  P.box(0.2, 0.22, bHalf * 2, -bHalf, bTop + 0.95, 0, RAIL);
  P.box(0.2, 0.22, bHalf * 2, bHalf, bTop + 0.95, 0, RAIL);
  // tower: three sloped frustum sections (top/foot ratio 0.62) + cornice bands
  // at 13.6 / 21.6 / 29.4 = night_lights glowCotCo reveal anchors
  fr(7.6, 6.8, 8.6, 5.0, BR);
  P.box(14.2, 0.45, 14.2, 0, 13.6, 0, BRD);
  fr(6.6, 5.7, 7.55, 14.05, BR2);
  P.box(12.0, 0.45, 12.0, 0, 21.6, 0, BRD);
  fr(5.5, 4.6, 7.35, 22.05, BR);
  const hw = (y) => (y < 14.05 ? 7.6 - (0.8 * (y - 5.0)) / 8.6
    : y < 22.05 ? 6.6 - (0.9 * (y - 14.05)) / 7.55 : 5.5 - (0.9 * (y - 22.05)) / 7.35);
  // cream rosette windows (ring + dark centre), two columns per row per face
  for (let f = 0; f < 4; f++) {
    const a = f * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), ax = f % 2;
    const at = (o, y, r, hex, flat) => {
      const d = hw(y) + 0.02;
      return P.ico(r, o * ca + d * sa, y, -o * sa + d * ca, hex, ax ? flat : 1, 1, ax ? 1 : flat);
    };
    for (const [o, y] of [[-3.4, 8.2], [3.4, 8.2], [-3.4, 11.4], [3.4, 11.4],
      [-3.0, 16.0], [3.0, 16.0], [-3.0, 19.2], [3.0, 19.2],
      [-2.6, 24.0], [2.6, 24.0], [-2.6, 27.0], [2.6, 27.0]]) {
      at(o, y, 0.62, ROS, 0.18);
      at(o, y, 0.26, WIN, 0.24);
    }
  }
  // weathering: pale plaster patches, rain stains, moss at the foot (photo 3.jpg)
  const WEAT = [[-2.6, 9.5, 1.8, 2.6, PATCH], [2.2, 17.0, 1.4, 2.0, PATCH], [-1.4, 25.0, 1.2, 1.6, PATCH],
    [0.8, 28.0, 1.0, 1.2, PATCH], [3.0, 7.0, 1.6, 1.2, MOSS], [-3.2, 6.2, 1.4, 1.0, MOSS],
    [-2.8, 15.5, 1.2, 1.0, MOSS], [1.8, 11.0, 1.0, 3.0, BRD], [-2.0, 20.0, 0.9, 2.2, BRD],
    [2.6, 26.5, 0.8, 1.8, BRD]];
  for (let f = 0; f < 4; f++) {
    const a = f * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), ax = f % 2;
    for (const [u, y, w, h, hex] of WEAT) {
      const d = hw(y);
      P.box(w, h, 0.12, u * ca + d * sa, y, -u * sa + d * ca, hex, ax ? Math.PI / 2 : 0);
    }
  }
  // top: closed octagonal lantern with dark-red shutters + octagonal cap + pole
  P.cyl(2.55 * S2R * 0.72, 2.75 * S2R * 0.72, 3.3, 8, 0, 29.4, 0, LANT, Math.PI / 8);
  for (const q of [[0, 1], [0, -1], [1, 0], [-1, 0]])
    P.box(1.5, 1.6, 0.14, q[0] * 2.58, 30.5, q[1] * 2.58, SHUT, q[0] ? Math.PI / 2 : 0);
  P.cyl(0.5, 2.6, 1.0, 8, 0, 32.7, 0, BRD, Math.PI / 8);  // cap
  P.cyl(0.07, 0.11, 6.0, 6, 0, 33.4, 0, 0xd0d0d0);        // flag pole
  P.box(0.06, 2.0, 3.2, 0, 37.4, 1.6, C.flag);
  if (typeof window !== 'undefined') window.__pv02 = { W, top: 39.4, discs: 24 };
}

// Lăng Bác: granite stepped base, colonnade, flat stepped roof
function lang(P, W, D) {
  const base = 0x9fa09a, grey = 0xb6b7b0;   // PW08 S1/S5: lighter grey granite (stock photos 2/3: sunlit pale granite)
  P.box(W, 4.9, D, 0, 0, 0, base);                                    // three solid granite steps
  P.box(W * 0.82, 1.9, D * 0.82, 0, 4.9, 0, 0xaba9a3);
  P.box(W * 0.66, 1.9, D * 0.66, 0, 6.8, 0, base);
  for (let k = 1; k < 5; k++) P.box(W + 0.06, 0.06, D + 0.06, 0, k, 0, 0x7e7f79);  // stone courses
  for (let i = 1; i < 9; i++) {   // GF04 W70: gờ dọc trên tường bệ (photo 010/04: panel vuông granite)
    const tv = -W / 2 + (i * W) / 9, uv = -D / 2 + (i * D) / 9;
    P.box(0.05, 4.9, 0.06, tv, 0, D / 2 + 0.01, 0x7e7f79);
    P.box(0.05, 4.9, 0.06, tv, 0, -(D / 2 + 0.01), 0x7e7f79);
    P.box(0.06, 4.9, 0.05, W / 2 + 0.01, 0, uv, 0x7e7f79);
    P.box(0.06, 4.9, 0.05, -(W / 2 + 0.01), 0, uv, 0x7e7f79);
  }
  const w = W * 0.58, d = D * 0.58;
  P.box(w - 3.4, 8.8, d - 3.4, 0, 8.7, 0, 0x98968e);                  // grey granite chamber (Y05 grey; PW08 lightened)
  const n = 6;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {              // square columns, 6 a side
    const t = -0.5 + i / (n - 1);
    P.box(1.25, 8.8, 1.25, t * (w - 1.3), 8.7, s * (d - 1.3) / 2, grey);
    if (i > 0 && i < n - 1) P.box(1.25, 8.8, 1.25, s * (w - 1.3) / 2, 8.7, t * (d - 1.3), grey);
    if (i < n - 1) {  // PW08: reddish recessed panel between piers, all four faces (photos 2/3)
      const tm = -0.5 + (i + 0.5) / (n - 1);
      const pw = (w - 1.3) / (n - 1) - 1.35;
      P.box(pw, 8.2, 0.12, tm * (w - 1.3), 9.0, s * (d / 2 - 1.68), 0x8b4513);
      P.box(0.12, 8.2, pw, s * (w / 2 - 1.68), 9.0, tm * (d - 1.3), 0x8b4513);
    }
  }
  for (const s of [-1, 1]) for (const te of [-0.4, 0.4]) {   // GF04 W70: kiếng tối 2 đầu hàng cột (photo 03/04)
    P.box(1.1, 8.2, 0.16, te * (w - 1.3), 9.0, s * (d / 2 - 1.68), 0x2a2622);
    P.box(0.16, 8.2, 1.1, s * (w / 2 - 1.68), 9.0, te * (d - 1.3), 0x2a2622);
  }
  for (const yy of [11.6, 14.6]) P.box(w - 3.1, 0.22, d - 3.1, 0, yy, 0, 0xc2c1b9);  // PW08 S3: string courses
  P.box(w + 0.7, 0.2, d + 0.7, 0, 17.3, 0, 0xc2c1b9);                 // PW08 S3: cornice line under entablature
  P.box(w + 0.5, 1.5, d + 0.5, 0, 17.5, 0, grey);                     // entablature
  P.box(w * 0.52, 0.85, 0.18, 0, 17.85, (d + 0.5) / 2 + 0.03, 0xb0afa2); // GF04: grey frieze panel — GF04 lettering drawn on its face (photo 010: chữ đỏ trên nền đá xám)
  P.box(w + 2.6, 1.2, d + 2.6, 0, 19.0, 0, 0xb0afa2);                 // flat slab roof, overhang
  P.box(w + 0.2, 0.45, d + 0.2, 0, 20.2, 0, 0xa5a496);                // roof coping
  P.box(w * 0.86, 0.5, d * 0.86, 0, 20.5, 0, 0x9c9b8e);              // GF04 W70: parapet setback bậc 1 (photo 017/01)
  P.box(w * 0.68, 0.45, d * 0.68, 0, 20.95, 0, 0xa5a496);             // GF04 W70: parapet setback bậc 2
  // PW08 S2: bigger recessed portal, bronze double doors (photos: dark bronze leaves centre)
  P.box(7.6, 4.8, 0.35, 0, 0, D / 2 + 0.08, 0x55564f);                // portal frame (GF04 W70: to hơn — THAM_VAN "cửa to hơn nữa")
  P.box(5.8, 4.2, 0.3, 0, 0, D / 2 + 0.16, 0x2e2620);                 // dark reveal
  for (const s of [-1, 1]) P.box(2.7, 3.9, 0.18, s * 1.4, 0.1, D / 2 + 0.3, 0x7a5a34);  // bronze leaves
  P.box(5.8, 0.45, 0.24, 0, 4.3, D / 2 + 0.28, 0x8a6a3a);             // bronze lintel
  for (const s of [-1, 1]) P.box(W * 0.36, 2.2, 4, s * W * 0.3, 0, D / 2 + 2, 0x888983);  // tribunes
  // Ba Đình square set: pale paving, low white banner wall + teal/red band, flagpoles
  P.box(W * 1.5, 0.12, 22, 0, -0.06, D / 2 + 13, 0xcfc9bc);
  for (const sx of [-1, 1]) {   // PW08 S4: lawn plots + flower strips in the square (photos: green lawn, not cold stone)
    P.box(W * 0.42, 0.14, 15, sx * W * 0.44, 0.02, D / 2 + 13, 0x5f8044);
    P.box(W * 0.40, 0.1, 13.5, sx * W * 0.44, 0.14, D / 2 + 13, 0x6a9150);
    for (let i = 0; i < 5; i++) P.box(0.7, 0.22, 0.7, sx * W * 0.44 - 5 + i * 2.5, 0.2, D / 2 + 7.2, i % 2 ? 0xdd7a22 : 0xd8b23a);  // GF04: hoa cam-vàng (photo 02: luống hoa #FFA500)
  }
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
      P.ico(0.28, sx * W * 0.42, 4.75, zz, 0xece8dc, 1, 1, 1);  // GF04:white globe on post (photo 04: đèn tròn màu trắng)
    }
  }
  // Y06: forecourt framing trees outside the bed/hedge set (reads bare from air)
  // PW08 S4: taller shade trees, two-ball canopies; palms outside the banner wall; pots at the portal
  for (const sx of [-1, 1]) for (const zz of [D / 2 + 3.5, D / 2 + 17]) {
    P.cyl(0.2, 0.3, 4.4, 6, sx * W * 0.55, 0, zz, 0x5a4632);
    P.ico(2.9, sx * W * 0.55, 6.6, zz, 0x4f7040, 1, 1.25, 1);
    P.ico(1.7, sx * W * 0.55 + 1.3, 5.4, zz + 0.9, 0x567a46, 1, 1.1, 1);
  }
  for (const sx of [-1, 1]) for (const zz of [D / 2 + 6, D / 2 + 20]) {
    P.cyl(0.14, 0.2, 8.6, 6, sx * W * 0.72, 0, zz, 0x8a7a5c);       // GF04: taller palm trunk (photo 03/08: cây cọ cao thân thẳng)
    P.cyl(0.22, 2.5, 1.15, 8, sx * W * 0.72, 8.35, zz, 0x4a6b3a);   // GF04: umbrella skirt (photo 03: tán lá hình dù)
    P.cyl(0.04, 0.5, 0.75, 6, sx * W * 0.72, 9.4, zz, 0x567a46);    // GF04: top tuft
  }
  for (const sx of [-1, 1]) {
    // GF04: pot cũ (đất nung + 1 khối cầu) → bonsai đúng ảnh: chậu trắng + tán nhiều tầng
    P.box(0.9, 0.5, 0.9, sx * 3.6, 0.25, D / 2 + 1.0, 0xe8e4da);          // photo 010: bonsai in white planters
    P.cyl(0.07, 0.1, 0.5, 5, sx * 3.6, 0.5, D / 2 + 1.0, 0x5a4632);       // thân bonsai
    P.ico(0.55, sx * 3.6, 1.15, D / 2 + 1.0, 0x4a5d23, 1, 0.5, 1);        // photo 02: bonsai tầng #4A5D23
    P.ico(0.4, sx * 3.6 + 0.12, 1.55, D / 2 + 1.0, 0x556b2f, 1, 0.5, 1);
    P.ico(0.28, sx * 3.6 - 0.1, 1.9, D / 2 + 1.0, 0x4a5d23, 1, 0.55, 1);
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
      P.ico(0.28, sx * W * 0.44, 5.15, D / 2 + zz, 0xece8dc, 1, 1, 1);  // GF04: white globe (photo 08: cột đèn trang trí màu trắng/bạc)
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
  // GF04 (WAVE 70): chữ 2 DÒNG trên frieze — photo 010/017/01: "CHỦ TỊCH" nhỏ +
  // "HỒ CHÍ MINH" to, đỏ, font không chân. Block-glyph 5x11 (mesh gộp vertex-colour
  // không vẽ được canvas texture — xem done.txt); dấu: grave+mũ trên Ồ, nặng dưới Ị, sắc trên Í.
  const FONT = {
    'C': '...../...../...../.###./#...#/#..../#..../#..../#...#/.###./.....',
    'H': '...../...../...../#...#/#...#/#...#/#####/#...#/#...#/#...#/.....',
    'Ủ': '.#..#/..##./...../#...#/#...#/#...#/#...#/#...#/#...#/.###./.....',
    'T': '...../...../...../#####/..#../..#../..#../..#../..#../..#../.....',
    'M': '...../...../...../#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#/.....',
    'I': '...../...../...../..#../..#../..#../..#../..#../..#../..#../.....',
    'N': '...../...../...../#...#/##..#/#.#.#/#..##/#...#/#...#/#...#/.....',
    '-': '...../...../...../...../...../...../#####/...../...../...../.....',
    'Ị': '...../...../...../..#../..#../..#../..#../..#../..#../..#../..#..',
    'Ồ': '.#.../..#../.#.#./.###./#...#/#...#/#...#/#...#/#...#/#...#/.###.',
    'Í': '..#../...../...../..#../..#../..#../..#../..#../..#../..#../.....',
    ' ': '...../...../...../...../...../...../...../...../...../...../.....',
  };
  const bw = w * 0.52, cw = bw * 0.92 / (11 * 6 - 1);   // cw theo dòng dài nhất (11 ký tự)
  const zt = (d + 0.5) / 2 + 0.17;
  const txtLine = (txt, rh, y0) => {
    const tw = (txt.length * 6 - 1) * cw;
    for (let i = 0; i < txt.length; i++) {
      const rows = (FONT[txt[i]] || FONT[' ']).split('/');
      for (let r = 0; r < 11; r++) for (let c = 0; c < 5; c++) {
        if (rows[r][c] !== '#') continue;
        P.box(cw * 0.85, rh * 0.85, 0.08, -tw / 2 + cw / 2 + (i * 6 + c) * cw, y0 + (5 - r) * rh, zt, 0x8b0000);
      }
    }
  };
  txtLine('HỒ CHÍ MINH', 0.06, 18.16);   // dòng to dưới (photo 010)
  txtLine('CHỦ TỊCH', 0.042, 18.58);     // dòng nhỏ trên
}

// Trấn Quốc: 13-tier terracotta pagoda with flared eaves and arched niches,
// yellow columned gate hall, coconut-palm row along the lake edge
// (photo 2/3: slender multi-tier tower, swept roofs, palms, balustrade)
function tranQuoc(P, W, D) {
  const TR = 0xa8563c, TRD = 0x8c4430, YL = 0xd9b64a, RED = 0x9c3323;
  P.box(W, 0.5, D, 0, 0, 0, C.stone);                                   // island terrace
  const bx = W / 2 - 0.3, bz = D / 2 - 0.3;
  for (let x = -bx; x <= bx; x += 1.7) for (const z of [-bz, bz])
    P.box(0.18, 1.0, 0.18, x, 0.5, z, 0xd8d4c8);                        // balustrade posts
  for (let z = -bz; z <= bz; z += 1.7) for (const x of [-bx, bx])
    P.box(0.18, 1.0, 0.18, x, 0.5, z, 0xd8d4c8);
  for (const z of [-bz, bz]) P.box(W - 0.4, 0.16, 0.24, 0, 1.5, z, 0xe2ded2);
  for (const x of [-bx, bx]) P.box(0.24, 0.16, D - 0.4, x, 1.5, 0, 0xe2ded2);
  // 13-tier slender pagoda: terracotta body, flared pyramid eave per tier,
  // arched niches front + back, corner horns on the lower tiers
  const sz = D * 0.1;
  P.box(6.0, 1.1, 6.0, 0, 0.5, sz, C.stoneDk);                          // stylobate
  let y = 1.6, w = 4.8;
  for (let i = 0; i < 13; i++) {
    P.box(w, 1.3, w, 0, y, sz, TR);                                      // tier body
    P.arch(0.8, 0.95, 0, y + 0.2, sz + w / 2 + 0.02, 0x2a2018);          // niche front
    P.arch(0.8, 0.95, 0, y + 0.2, sz - w / 2 - 0.02, 0x2a2018);          // niche back
    P.hip(w + 1.7, w + 1.7, 0.55, 0, y + 1.3, sz, TRD);                  // flared eave skirt
    if (i < 4) for (const [hx, hz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]])
      P.horn(hx * (w + 1.4) / 2, y + 1.36, sz + hz * (w + 1.4) / 2, TRD);
    y += 1.62; w *= 0.87;
  }
  P.cyl(0.06, 0.5, 3.0, 8, 0, y, sz, TRD);                               // spire
  P.ico(0.24, 0, y + 3.0, sz, C.gold, 1, 1.6, 1);
  // gate hall (nhà đường): yellow walls, red wood column row, swept hip roof
  const gz = -D * 0.3;
  P.box(W * 0.34, 3.3, 3.2, 0, 0.5, gz, YL);
  P.arch(2.3, 2.9, 0, 0.5, gz + 1.62, 0x2a2018);                         // centre bay
  for (let i = 0; i < 6; i++)
    P.cyl(0.19, 0.23, 3.1, 7, -W * 0.145 + i * W * 0.058, 0.5, gz + 1.78, RED);
  P.hip(W * 0.44, 4.9, 1.9, 0, 3.8, gz, C.tile);                         // hip roof
  P.box(W * 0.22, 0.3, 0.5, 0, 5.6, gz, C.tileDk);                       // ridge
  for (const sx of [-1, 1]) for (const sz2 of [-1, 1])
    P.horn(sx * (W * 0.21 + 0.5), 3.95, gz + sz2 * 2.2, C.tileDk);
  for (const s of [-1, 1]) P.box(W * 0.18, 2.3, 0.4, s * W * 0.34, 0.5, gz, C.ochre);
  // side hall: gable roof + ridge + red columns + end horns
  P.box(W * 0.3, 3.0, D * 0.22, -W * 0.3, 0.5, -D * 0.05, YL);
  P.gable(W * 0.34, D * 0.26, 1.8, -W * 0.3, 3.5, -D * 0.05, C.tile);
  P.box(W * 0.36, 0.26, 0.44, -W * 0.3, 5.25, -D * 0.05, C.tileDk);      // ridge
  for (let i = 0; i < 4; i++)
    P.cyl(0.16, 0.2, 2.8, 6, -W * 0.39 + i * W * 0.06, 0.5, -D * 0.05 + D * 0.11 + 0.1, RED);
  P.horn(-W * 0.3 - W * 0.19, 3.6, -D * 0.05, C.tileDk);
  P.horn(-W * 0.3 + W * 0.19, 3.6, -D * 0.05, C.tileDk);
  // Y07 grounds: paved walk loop inside the balustrade, lawn beds
  for (const s of [-1, 1]) {
    P.box(W - 7, 0.08, 2.2, 0, 0.5, s * (D / 2 - 4.2), 0xcac4b4);
    P.box(2.2, 0.08, D - 7, s * (W / 2 - 4.2), 0.5, 0, 0xcac4b4);
  }
  // coconut-palm row along the lake edge (+z): slim tall trunks, squashed crowns
  for (let i = 0; i < 6; i++) {
    const px = -W * 0.3 + i * (W * 0.6 / 5), pz = D / 2 - 2.6;
    const ph = 8.5 + (i % 3) * 1.3;
    P.cyl(0.13, 0.2, ph, 6, px, 0.5, pz, 0x9a8a68);                      // trunk
    P.ico(1.45, px, 0.5 + ph, pz, 0x4f8a3c, 1, 0.32, 1);                 // crown disc
    P.ico(0.95, px + 1.0, 0.5 + ph - 0.55, pz, 0x5c8a42, 1.25, 0.2, 1.25);
    P.ico(0.95, px, 0.5 + ph - 0.55, pz + 1.0, 0x3f6d33, 1.25, 0.2, 1.25);
  }
  // shade-tree ring, bigger canopies (remark: large shade trees); palm corridor kept clear
  const leafT = [0x6f9c4c, 0x5c8a42, 0x86aa58, 0x3f6d33];
  let ti = 0;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const tx = Math.cos(a) * (W / 2 - 2.6), tz = Math.sin(a) * (D / 2 - 2.6);
    if (tz < -D * 0.18 && Math.abs(tx) < W * 0.22) continue;             // gate forecourt
    if (tz > D * 0.3 && Math.abs(tx) < W * 0.34) continue;               // palm row
    const sc = 1.15 + ((i * 37) % 10) / 12;                              // deterministic variety
    P.cyl(0.22 * sc, 0.28 * sc, 2.6 * sc, 6, tx, 0.5, tz, 0x6b4a32);
    P.ico(1.8 * sc, tx, 0.5 + 3.3 * sc, tz, leafT[ti++ % 4], 1, 1.15, 1);
    if (i % 2 === 0) P.ico(1.2 * sc, tx + 0.9, 0.5 + 2.3 * sc, tz - 0.7, leafT[ti % 4], 1, 1, 1);
  }
  for (const [gx, gz2] of [[-W * 0.28, D * 0.28], [W * 0.3, D * 0.3], [-W * 0.3, -D * 0.32]])
    P.box(6, 0.1, 4, gx, 0.5, gz2, 0x6f9e4a);
}

// Nhà hát Lớn (PV05 rebuild from stock/thamkhao/nha-hat-lon): ivory-ochre French
// neoclassic, six-corinthian loggia, black slate mansards at the facade ends,
// roof colonnade + balustrade, roundabout island forecourt. All geometry lands in
// the caller's vertex-coloured buckets (same hexes as shipped layers -> ~+0 draws).
function opera(P, W, D) {
  const Y = 0xd9b452, YL = 0xc9a441, T_ = 0xece2c8, SL = 0x39404a;   // PV05: ground ochre, deep ochre, ivory trim, dark slate
  const YU = 0xe7d7a4, CW = 0xf2ecd9, GD = 0xc79a3a, RD = 0x7a1c14;  // PV05: upper cream wall, column ivory, gold, red frieze
  const H = Math.min(W, D) * 0.45, zf = D / 2, gh = H * 0.36, colH = H * 0.46, eY = gh + colH;  // ground floor / order / entablature (H keyed to the SHORT side: the 80x41 ring keeps its ~18 m silhouette when the facade runs on the long side)
  const pw = W * 0.23, lw = W - 2 * pw;
  // GH35: side-wall massing per real photos GJ/06, 023, 05, 07 (round pilaster
  // shafts with plinth + abacus over the old flat strips, alternating window
  // pediments, string courses, rusticated base band, modillion cornice) — pure
  // insertion before the auditorium boxes; Parts merge -> +0 draw calls.
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
    const z = -D * 0.46 + i * D * 0.07;
    const wx = i > 4 && i < 8 ? W / 2 : W * 0.4;
    const pz = z + D * 0.035;
    P.cyl(0.26, 0.3, H * 0.66, 10, s * (wx + 0.12), 0.4, pz, T_);             // round pilaster shaft
    P.box(0.62, 0.4, 1.0, s * (wx + 0.12), 0.4 + H * 0.66, pz, T_);           // capital abacus
    P.box(0.5, 0.45, 0.85, s * (wx + 0.12), 0.0, pz, 0xcfc5ab);               // plinth
    if (i > 2) {
      if (i % 2) P.gable(2.0, 0.4, 0.5, s * (wx + 0.1), gh + 5.0, z, T_, Math.PI / 2);  // window pediment
      else P.box(0.3, 0.35, 2.0, s * (wx + 0.1), gh + 5.0, z, T_);             // cornice hood
    }
  }
  for (const s of [-1, 1]) {
    P.box(0.14, 0.16, D * 0.92, s * (W * 0.4 + 0.03), gh - 0.1, 0, T_);        // string course mid-floor
    P.box(0.14, 0.16, D * 0.92, s * (W * 0.4 + 0.03), gh * 1.9, 0, T_);        // string course upper
    for (let k = 0; k < 3; k++) P.box(0.1, 0.12, D * 0.92, s * (W * 0.4 + 0.02), 0.35 + k * 0.35, 0, 0xb98d35);  // rusticated base
    for (let i = 0; i < 14; i++) P.box(0.45, 0.28, 0.3, s * (W * 0.4 + 0.15), H * 0.86 - 0.35, -D * 0.45 + i * D * 0.069, T_);  // modillions
  }
  // curved four-sided slate dome with stone lantern and spire (w = square side)
  const dome = (x, z, w, y, h) => {
    const pts = [[1, 0], [0.97, 0.2], [0.86, 0.45], [0.66, 0.7], [0.36, 0.9], [0.12, 1]]
      .map(([r, t]) => new T.Vector2(r * w * Math.SQRT1_2, t * h));
    const g = new T.LatheGeometry(pts, 4).toNonIndexed();
    g.rotateY(Math.PI / 4); g.computeVertexNormals(); g.translate(x, y, z);
    P.put(g, SL);
    P.cyl(w * 0.74, w * 0.8, 0.4, 8, x, y - 0.05, z, T_);            // PV05 stone curb at the mansard base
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
    if (i > 2) {
      P.box(0.12, 3.6, 1.5, s * (wx + 0.04), gh + 1.2, z, C.dark);
      P.box(0.12, 2.8, 1.5, s * (wx + 0.04), 1.2, z, C.dark);
      if (i > 4 && i < 8) { P.box(0.2, 0.2, 1.9, s * (wx + 0.06), gh + 4.84, z, T_); P.box(0.24, 0.16, 1.9, s * (wx + 0.06), gh + 1.0, z, T_); }  // GZ12 (SUA#2): lintel above + sill below the upper window (y = base)
    }
    P.box(0.35, H * 0.7, 0.8, s * wx, 0, z + D * 0.035, T_);
  }
  for (let i = 0; i < 7; i++) {                                       // GZ12 (SAI#1): rear wall bays, ref GJ/027.jpg side windows
    const x = -W * 0.32 + i * W * 0.1067, zb = -D * 0.5 - 0.05;        // auditorium rear face sits at -D*0.5
    P.box(1.9, 3.5, 0.14, x, gh + 1.1, zb, T_);
    P.box(1.5, 3.1, 0.18, x, gh + 1.3, zb - 0.02, C.dark);
    P.box(2.1, 0.24, 0.22, x, gh + 4.75, zb - 0.04, T_);
    P.box(1.5, 2.4, 0.18, x, 1.3, zb - 0.02, C.dark);
    P.box(1.9, 0.16, 0.2, x, 1.12, zb - 0.04, T_);
  }
  // front block: recessed five-bay loggia between two pavilions (PV05)
  const bd = 11;
  P.box(W, H - 0.5, bd - 3.6, 0, 0, zf - 3.6 - (bd - 3.6) / 2, YL);
  P.box(W + 0.06, H - gh - 1.0, bd - 3.4, 0, gh + 0.5, zf - 3.5 - (bd - 3.4) / 2, YU);  // PV05 upper storey: ivory-cream wall
  P.box(lw, gh, 3.6, 0, 0, zf - 1.8, Y);                              // loggia floor over the arcade
  for (let k = 1; k < 6; k++) P.box(W + 0.12, 0.1, 0.4, 0, k * gh / 6, zf - 0.14, 0xc7a144); // GZ12: subtle plaster channel (tham van SAI#5: 0xb98d35 read as wood grain)
  P.box(W + 0.6, 0.5, 4.6, 0, gh - 0.1, zf - 2, T_);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * lw / 5;
    P.arch(lw / 5 * 0.56, gh * 0.82, x, 0, zf + 0.04);                // street arcade
    P.box(0.55, 0.8, 0.35, x, gh * 0.82 - 0.15, zf + 0.12, T_);       // PV05 keystone over the arcade
    P.arch(lw / 5 * 0.5, colH * 0.6, x, gh + 0.6, zf - 3.55, 0x3a2a1c); // loggia doors
    P.arch(lw / 5 * 0.72, colH * 0.72, x, gh + 0.45, zf - 3.58, T_);
    P.box(0.1, colH * 0.42, 0.14, x, gh + 0.7, zf - 3.5, 0x3a2a1c);   // PV05 fanlight mullion
    P.gable(lw / 5 * 0.78, 0.25, 0.7, x, gh + 0.45 + colH * 0.72, zf - 3.52, T_);  // PV05 window pediment
    P.box(lw / 5 * 0.66, 0.35, 1.5, x, gh + 0.2, zf + 0.5, T_);       // balconies
    for (let b = 0; b < 6; b++) P.box(0.09, 0.6, 0.09, x - lw / 5 * 0.3 + (b + 0.5) * lw / 5 * 0.6 / 6, gh + 0.55, zf + 1.15, T_);  // PV05 balusters
    P.box(lw / 5 * 0.66, 0.12, 0.24, x, gh + 0.85, zf + 1.15, T_);    // PV05 rail cap
  }
  const column = (x) => {
    P.box(1.35, 1.1, 1.35, x, gh, zf + 0.2, T_);
    P.cyl(0.5, 0.58, colH - 2.6, 12, x, gh + 1.1, zf + 0.2, CW);
    // PV05 Corinthian capital: bell, acanthus leaves, volutes, abacus
    P.cyl(0.66, 0.5, 0.62, 12, x, eY - 1.5, zf + 0.2, CW);
    for (let l = 0; l < 6; l++) { const a = l * 1.0472; P.ico(0.17, x + Math.cos(a) * 0.52, eY - 1.42, zf + 0.2 + Math.sin(a) * 0.52, T_); }
    P.box(0.26, 0.2, 0.26, x + 0.56, eY - 1.12, zf + 0.2, CW);
    P.box(0.26, 0.2, 0.26, x - 0.56, eY - 1.12, zf + 0.2, CW);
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
  // entablature, dentil cornice, balustrade with ball finials (PV05)
  P.box(W + 0.5, H - eY - 0.6, 5, 0, eY, zf - 2.1, T_);
  for (let i = 0; i < 6; i++) {                                      // red-gold frieze panels
    const x = -lw / 2 + (i + 0.5) * lw / 6;
    P.box(lw / 6 * 0.62, 1.15, 0.14, x, eY + 0.5, zf + 0.42, RD);
    P.box(lw / 6 * 0.62, 0.12, 0.16, x, eY + 1.12, zf + 0.42, GD);
    P.box(lw / 6 * 0.62, 0.12, 0.16, x, eY + 0.44, zf + 0.42, GD);
    P.ico(0.24, x, eY + 1.07, zf + 0.46, GD);                        // PV05 gold rosette in the panel
  }
  P.box(lw * 0.56, 0.75, 0.12, 0, eY + (H - eY) * 0.28, zf + 0.45, GD);  // NHÀ HÁT LỚN HÀ NỘI
  P.box(W + 2.2, 0.75, bd + 1, 0, H - 0.6, zf - bd / 2 + 1, T_);
  P.box(W + 1.4, 0.3, 5.4, 0, H - 0.95, zf - 2, T_);                 // PV05 lower cornice
  for (let i = 0; i <= 40; i++) P.box(0.22, 0.26, 0.3, -W / 2 + 0.5 + i * (W - 1) / 40, H - 1.24, zf + 0.28, T_);  // PV05 dentils
  for (const zz of [zf - 0.3]) {
    P.box(W, 0.25, 0.4, 0, H + 1.05, zz, T_);
    for (let i = 0; i <= 44; i++) P.box(0.22, 0.95, 0.22, -W / 2 + 0.3 + i * (W - 0.6) / 44, H + 0.12, zz, T_);
    for (let i = 0; i <= 6; i++) { const x = -lw / 2 + i * lw / 6; P.box(0.8, 1.5, 0.8, x, H + 0.1, zz, T_);
      P.cyl(0.16, 0.3, 0.5, 8, x, H + 1.7, zz, T_); P.ico(0.3, x, H + 2.4, zz, T_); }   // urn finials
  }
  for (let i = 0; i <= 11; i++) {                                    // PV05 roof colonnade (small columns on the roof)
    const x = -lw / 2 + 0.8 + i * (lw - 1.6) / 11;
    P.cyl(0.11, 0.14, 1.5, 6, x, H + 0.15, zf - 1.5, CW);
    P.box(0.34, 0.12, 0.34, x, H + 1.65, zf - 1.5, CW);
  }
  for (const s of [-1, 1]) {
    const px = s * (W / 2 - pw / 2);
    P.box(pw, 1.5, pw, px, H + 0.1, zf - pw / 2 - 0.2, T_);
    const dw = Math.min(pw * 0.98, D * 0.25), dh = Math.min(pw * 0.66, D * 0.17);   // GZ12 (SUA#1): larger dome mass, still capped by depth
    dome(px, zf - pw / 2 - 0.2, dw, H + 1.6, dh);
    for (const a of [-1, 1]) P.ico(0.5, px + a * (pw / 2 - 0.4), H + 2.1, zf - 0.4, T_);
    dome(s * W * 0.33, -D * 0.05, Math.min(W * 0.11, D * 0.17), H * 0.86 + 0.8, Math.min(W * 0.075, D * 0.125));  // GZ12: side-wing mansard mass
  }
  dome(0, zf - bd * 0.9, Math.min(lw * 0.4, D * 0.26), H + 0.6, Math.min(lw * 0.26, D * 0.17));  // GZ12 (SUA#1): central dome mass
  P.cyl(0.07, 0.09, 8, 6, 0, H + 3, zf - 4, 0x8c8c88);
  P.box(2.6, 1.7, 0.06, 1.35, H + 9, zf - 4, C.flag);
  // forecourt steps + slim apron (no floating facade). The facade now fronts
  // Tràng Tiền ~25 m out: the old W*1.5 apron + kerb + rail posts + trees at
  // zf+10..17 landed in the carriageway (frame_check 2026-12-12: corners
  // 11-19 m north of the centreline), so they are gone — the street's own
  // kerb and tree rows (profile trees 0.8) do the edging and greenery.
  for (let k = 0; k < 4; k++) P.box(lw * 1.02, 0.18 * (4 - k), 0.5, 0, 0, zf + 1.4 + k * 0.5, C.granite);
  P.box(lw * 1.2, 0.12, 6, 0, -0.06, zf + 3, 0xb6b0a2);
  // PV05 forecourt (consultation fix 4): circular traffic island on the axis in
  // front of the steps, detour paving bands, dense arched tropical trees at the
  // sides, WL10 lamps kept. Inside the shipped y10 apron envelope (curb zf+13.7,
  // hedges |x|>13.6, >=16 m from drivable graph edges): island r 3.2 at (0, zf+8),
  // trees |x| 9.5 (canopy <= 11.8), bands |x| 3.2..4.8. Merged into the same
  // vertex-coloured bucket -> +0 draw calls; no colliders (y10 tree precedent).
  const PL = { curb: 0xd9d5cb, leaf: 0x3f7a35, leaf2: 0x4f8a3c, fl: 0xb02a1e, fl2: 0xd9a441, lamp: 0x26262a, globe: 0xf2eede, pave: 0xb0aa9c, paveB: 0x9f998c, path: 0xcac4b4, trunk: 0x5a4330, soil: 0x6b4a32 };
  P.box(4.2, 0.16, 6.4, 0, 0, zf + 8, PL.pave);                       // island paving over the mid path strip
  for (const s of [-1, 1]) P.box(1.6, 0.15, 6.4, s * 4.0, 0, zf + 8, PL.path);   // detour bands around the island
  for (const jz of [zf + 4.6, zf + 12.2]) P.box(22, 0.17, 0.5, 0, 0, jz, PL.paveB);  // paving joint bands (GZ12: 22 wide to clear the parterres)
  P.cyl(3.1, 3.2, 0.42, 20, 0, 0, zf + 8, PL.curb);                   // island curb ring
  P.cyl(2.8, 2.8, 0.52, 20, 0, 0, zf + 8, PL.soil);
  for (let k = 0; k < 6; k++) { const a = k * 1.0472; P.ico(0.72, Math.cos(a) * 1.7, 0.9, zf + 8 + Math.sin(a) * 1.7, k % 2 ? PL.leaf : PL.leaf2); }
  for (let k = 0; k < 8; k++) { const a = k * 0.7854 + 0.3; P.ico(0.22, Math.cos(a) * 2.45, 0.66, zf + 8 + Math.sin(a) * 2.45, k % 2 ? PL.fl : PL.fl2); }
  P.cyl(0.16, 0.26, 3.4, 7, 0, 0.4, zf + 8, PL.trunk);                // island palm
  for (let k = 0; k < 6; k++) { const a = k * 1.0472 + 0.26; P.ico(1.0, Math.cos(a) * 1.05, 3.95, zf + 8 + Math.sin(a) * 1.05, PL.leaf2, 1.5, 0.32, 0.6); }
  P.ico(0.5, 0, 4.35, zf + 8, PL.leaf);
  for (const s of [-1, 1]) {                                          // dense arched trees, both sides
    const tx = s * 9.5, tz = zf + 8.5;
    P.cyl(0.26, 0.36, 3.6, 6, tx, 0, tz, PL.trunk);
    P.ico(2.15, tx, 5.0, tz, PL.leaf, 1.05, 0.8, 1.05);
    P.ico(1.45, tx + s * 1.35, 4.25, tz + 0.65, PL.leaf2);
    P.ico(1.35, tx - s * 1.15, 4.5, tz - 0.75, PL.leaf2);
    P.ico(1.15, tx, 6.25, tz + 0.3, PL.leaf);
    P.ico(0.95, tx + s * 0.55, 5.55, tz - 0.45, PL.leaf2);              // GZ12 (SUA#3): extra blobs, rounder canopy
    P.ico(0.8, tx - s * 0.5, 4.05, tz + 0.85, PL.leaf);
    for (let k = 0; k < 5; k++) P.ico(0.26, tx + Math.cos(k * 1.2566) * 1.75, 0.55, tz + Math.sin(k * 1.2566) * 1.75, k % 2 ? PL.fl : PL.fl2);
  }
  for (const s of [-1, 1]) {
    const lx = s * 4.2;
    for (const lz of [zf + 5.5, zf + 11.5]) {
      P.cyl(0.07, 0.11, 3.6, 6, lx, 0, lz, PL.lamp);
      P.box(0.9, 0.06, 0.06, lx, 3.5, lz, PL.lamp);
      P.ico(0.16, lx, 3.62, lz, PL.globe);
      P.ico(0.14, lx - 0.45, 3.42, lz, PL.globe);
      P.ico(0.14, lx + 0.45, 3.42, lz, PL.globe);
      P.cyl(0.02, 0.1, 0.35, 6, lx, 3.72, lz, PL.lamp);
    }
  }
  // GZ12 (tham van v10 SAI#3 + SUA#5): black iron fence on ivory piers + grand
  // central gate on the axis — refs GJ/06.jpg (iron fence enclosing the grounds),
  // GJ/05.jpg, thamkhao/nha-hat-lon/1.jpg. OSM-current-state constraint (probe
  // roads3, tiles 1,0/1,1): service alleys — drivable per graph.json (service
  // edges in buildRoadSegs) — hug the building at lz 21.1..25.1 (front),
  // -25.6..-21.6 (rear) and lx -47.2..-43.8 (left); the right side is the
  // footway corridor lx 43.1..44.9 + the Trang Tien secondary chain. A full
  // rectangle would put iron through carriageways (PV05 trap class), so the
  // fence = front entrance system in the clear corridor (lz 33.35: east end
  // stops at lx 21, before the footway chord crosses at lx ~24.7, perp margin
  // >= 1.2 m) + a rear
  // segment at lz -26.3 (south of the rear alley edge); side returns omitted
  // where the alleys cross the plot boundary. Merged into the caller's
  // vertex-coloured bucket -> +0 draw calls; no colliders (y10/gj01 precedent).
  const IR = 0x23262a, ST = 0x94908a, FZ0 = -26.3, FZ1 = zf + 13;
  const pier = (x, z) => {
    P.box(0.5, 1.5, 0.5, x, 0, z, T_);
    P.box(0.66, 0.14, 0.66, x, 1.52, z, SL);
    P.box(0.6, 0.12, 0.6, x, 1.65, z, T_);
  };
  const bay = (x0, z0, x1, z1) => {                                    // bars + 2 rails between two piers (runs are axis-aligned: no rotateY — it orbits the world origin)
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(2, Math.round(len / 0.7));
    const ax = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    for (let i = 1; i < n; i++) {
      const t = i / n, bx = x0 + (x1 - x0) * t, bz = z0 + (z1 - z0) * t;
      P.box(0.06, 1.15, 0.06, bx, 0, bz, IR);
    }
    for (const ry of [0.55, 1.12]) {
      if (ax) P.box(len, 0.07, 0.07, (x0 + x1) / 2, ry, (z0 + z1) / 2, IR);
      else P.box(0.07, 0.07, len, (x0 + x1) / 2, ry, (z0 + z1) / 2, IR);
    }
  };
  const run = (x0, z0, x1, z1, n) => {
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n;
      pier(x, z);
      if (i < n) bay(x, z, x0 + (x1 - x0) * (i + 1) / n, z0 + (z1 - z0) * (i + 1) / n);
    }
  };
  run(-W / 2 - 5, FZ1, -5.5, FZ1, 18);                                 // front, left of the gate
  run(5.5, FZ1, 21, FZ1, 8);                                           // front, right: stops before the footway chord (crosses lz 33.35 at lx ~24.7, perp margin >= 1.2)
  run(-42.5, FZ0, 41.5, FZ0, 38);                                      // rear: south of the rear alley edge (-25.6), clear of both alley corridors
  for (const s of [-1, 1]) {                                           // grand gate piers + closed iron leaves on the axis
    const gx = s * 4.983;                                              // inside the 5.5 run ends; leaves span 0.15..4.55
    P.box(0.8, 2.4, 0.8, gx, 0, FZ1, T_);
    P.box(1.0, 0.16, 1.0, gx, 2.42, FZ1, SL);
    P.cyl(0.1, 0.34, 0.7, 8, gx, 2.56, FZ1, GD);
    for (const ry of [0.35, 0.9, 1.45]) P.box(4.4, 0.08, 0.08, s * 2.35, ry, FZ1, IR);
    for (let k = 0; k < 7; k++) P.box(0.06, 1.5, 0.06, s * (0.35 + k * 0.62), 0, FZ1, IR);
    P.ico(0.14, s * 2.35, 1.62, FZ1, GD);
  }
  // GZ12 (SAI#4 + SUA#3): planned flower parterres in the front garden, refs
  // GJ/027.jpg (lantana beds), GJ/025.jpg. Hedge rim + soil + flowers + shrubs.
  // One bed per side at cx +-19, width 10.5, cz = zf+9: clears the y10 flower
  // boxes (12.45/35.37, 29.95), the PV05 island + trees (|x| <= 11.8), the
  // lamps (4.2), the front alley edge (lz 25.1) and the footway chord — the
  // old +-31 beds at zf+10 sat on the chord and the y10 box at 35.37.
  for (const s of [-1, 1]) {
    const cx = s * 19, cz = zf + 9;
    P.box(10.5, 0.34, 0.35, cx, 0, cz - 2.5, PL.leaf2);
    P.box(10.5, 0.34, 0.35, cx, 0, cz + 2.5, PL.leaf2);
    P.box(0.35, 0.34, 5.35, cx - 5.075, 0, cz, PL.leaf2);
    P.box(0.35, 0.34, 5.35, cx + 5.075, 0, cz, PL.leaf2);
    P.box(10.1, 0.16, 4.6, cx, 0.1, cz, PL.soil);
    for (let k = 0; k < 10; k++) P.ico(0.26, cx - 4.5 + (k % 5) * 2.25, 0.42, cz + (k < 5 ? -1.1 : 1.1), k % 2 ? PL.fl : PL.fl2);
    P.ico(0.6, cx - 3.2, 0.5, cz, PL.leaf);
    P.ico(0.6, cx + 3.2, 0.5, cz, PL.leaf);
  }
  // GZ12 (SUA#5): stone benches flanking the gate axis, facing the facade
  // (backrest on +lz) — refs GJ/025.jpg (plaza furniture), GJ/05.jpg. Street
  // lamps already exist above (|x| 4.2); gj01 has the wing benches.
  for (const s of [-1, 1]) {
    const bx = s * 7.5, bz = 31.75;
    P.box(0.16, 0.42, 0.5, bx - 0.8, 0, bz, ST);
    P.box(0.16, 0.42, 0.5, bx + 0.8, 0, bz, ST);
    P.box(1.9, 0.1, 0.55, bx, 0.42, bz, ST);
    P.box(1.9, 0.55, 0.1, bx, 0.52, bz + 0.24, ST);
  }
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
    if (colliders && (y0 > 0.5 || y1 > 0.5)) { // [mp05] truss railing colliders: keep
      const cnx = -p.uz, cnz = p.ux;            // vehicles/peds on the elevated deck
      for (const side of [-1, 1]) {
        const off = side * (HW - 0.3);
        // BUG#4 (Long Bien invisible wall): the bridge runs ~24 deg off-axis and the
        // second drivable deck sits ~3.2 m off the landmark line, where roads.onRoad
        // is false, so the small-box exemption never applies. A plain AABB of a
        // diagonal ~7.5 m segment bulges ~3.4 m laterally and swallowed that deck
        // (426 m of pushout wall, walk+drive). Hand collideCircle the exact slab
        // footprint as a poly ring (same pattern as hucWalk in osm/index.js); the
        // AABB now only serves as the broad-phase bound. ta/tb overlap the next
        // sample so consecutive slabs leave no gap at the joints.
        const ta = -0.3, tb = seg + 0.3, ring = [];
        for (const [t, o] of [[ta, off - 0.6], [tb, off - 0.6], [tb, off + 0.6], [ta, off + 0.6]])
          ring.push([p.x + p.ux * t + cnx * o, p.z + p.uz * t + cnz * o]);
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (const r of ring) {
          if (r[0] < x0) x0 = r[0]; if (r[0] > x1) x1 = r[0];
          if (r[1] < z0) z0 = r[1]; if (r[1] > z1) z1 = r[1];
        }
        colliders.add([x0, Math.min(y0, y1) - 0.5, z0],
          [x1, Math.max(y0, y1) + 1.5, z1], ring);
      }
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
// PW07 (WAVE 26): repair per THAM_VAN 'Thap nuoc Hang Dau'. The real tower is
// grey cement/plaster over laterite (da ong) with bluestone (da xanh) trim at
// corners and window edges — NOT uniform red brick. Now: weathered grey drum
// (3 subtly different aged tones), exposed laterite patches, bluestone
// pilasters + string courses + cornice in contrasting stone, arched windows
// with stone frames/sills/keystones (not bare dark holes), drip streaks and a
// damp plinth. All merged into bucket S => +0 draw calls; the shared landmark
// material (roughness 0.86) already gives the low-sheen aged look.
function thapNuoc(P, R) {
  const GY = 0x9a948a, GY2 = 0x938d82, GY3 = 0x9d978c; // weathered plaster greys
  const ST = 0x70746f, STl = 0x8b8f8a, STd = 0x63675f; // da xanh bluestone trim
  const LO = 0x8a5a40, LO2 = 0x7d5238;                 // da ong laterite exposed
  const DK = 0x26241f;                                 // window recess
  // damp plinth + moss band at the base
  P.cyl(R + 1.0, R + 1.2, 1.1, 24, 0, 0, 0, 0x6f6a5c);
  P.cyl(R + 0.55, R + 0.65, 0.55, 24, 0, 1.1, 0, 0x66684f);
  // main drum: 3 stacked segments, subtly different aged greys (mottling)
  P.cyl(R, R * 1.02, 7.6, 24, 0, 1.65, 0, GY);
  P.cyl(R * 1.005, R * 1.015, 7.6, 24, 0, 9.25, 0, GY2);
  P.cyl(R * 1.01, R * 1.02, 6.6, 24, 0, 16.85, 0, GY3);
  // exposed laterite patches (partial-arc shells hugging the wall)
  for (const [a, y, h, tl, hex] of [
    [0.4, 2.2, 2.6, 0.7, LO], [2.1, 5.5, 1.8, 0.5, LO2], [3.6, 10.5, 2.2, 0.8, LO],
    [4.9, 14.0, 1.6, 0.55, LO2], [5.8, 19.5, 2.0, 0.65, LO], [1.2, 17.5, 1.4, 0.45, LO2],
  ]) {
    const g = new T.CylinderGeometry(R * 1.02 + 0.06, R * 1.03 + 0.06, h, 10, 1, true, a, tl);
    g.translate(0, y + h / 2, 0);
    P.put(g, hex);
  }
  // bluestone pilasters (edge/corner stone), offset from the window angles
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4 + Math.PI / 8;
    P.box(0.95, 21.4, 0.5, Math.sin(a) * (R + 0.12), 1.65, Math.cos(a) * (R + 0.12), ST, a);
  }
  // string courses (light top / dark underside) + drip streaks below
  for (const y of [5, 12, 19]) {
    P.cyl(R + 0.34, R + 0.34, 0.34, 24, 0, y, 0, STl);
    P.cyl(R + 0.28, R + 0.28, 0.14, 24, 0, y - 0.14, 0, STd);
    // streaks offset from the window angles (y5: windows every 60 deg+17 deg;
    // y12/y19: windows every 45 deg) so no streak crosses a frame
    const n = y === 5 ? 6 : 8, step = (y === 5 ? Math.PI / 3 : Math.PI / 4), off = y === 5 ? Math.PI / 6 : Math.PI / 8;
    for (let k = 0; k < n; k++) {
      const a = k * step + off;
      P.box(0.28, 1.5, 0.07, Math.sin(a) * (R + 0.04), y - 1.75, Math.cos(a) * (R + 0.04), 0x7c766c, a);
    }
  }
  // top cornice + weathered cap
  P.cyl(R + 0.5, R + 0.5, 0.3, 24, 0, 23.45, 0, STd);
  P.cyl(R + 0.85, R + 0.45, 1.1, 24, 0, 23.75, 0, 0x84888a);
  P.cyl(0.6, R + 0.4, 3.0, 24, 0, 24.85, 0, 0x55595c);
  // arched windows: stone frame + dark recess + sill + keystone
  const win = (w, h, y, a) => {
    P.arch(w + 0.55, h + 0.32, 0, y - 0.1, R + 0.03, 0xa9a59a).rotateY(a);
    P.arch(w, h, 0, y, R + 0.08, DK).rotateY(a);
    P.box(w + 0.8, 0.18, 0.5, Math.sin(a) * (R + 0.18), y - 0.18, Math.cos(a) * (R + 0.18), STl, a);
    P.box(0.36, 0.55, 0.34, Math.sin(a) * (R + 0.12), y + h - 0.1, Math.cos(a) * (R + 0.12), 0xb5b1a4, a);
  };
  for (let k = 0; k < 8; k++) win(1.4, 3.0, 14.5, k * Math.PI / 4);
  for (let k = 0; k < 6; k++) win(2.0, 3.6, 0.2, k * Math.PI / 3 + 0.3);
}

// Nhà tù Hỏa Lò: high ochre wall, gate block with dark lettering plaque
// L08: corner guard towers, facade pilasters + window rows, dressed gate with
// piers and hood, extra cell blocks + chimneys on the roof mass.
function hoaLo(P, W, D) {
  // WL17: perimeter-ring prison, not a solid slab (aerial refs: walled compound
  // + interior colonial cell blocks + tight tree courtyard).
  const YL = 0xd8c08a, YLd = 0xcdb680, CRN = 0x9a8a66, CH = 0x2b2723, DRK = 0x2f2a22;
  const T = 5.0, H = 5.5;
  P.box(W, H, T, 0, 0, D / 2 - T / 2, YL);
  P.box(W, H, T, 0, 0, -D / 2 + T / 2, YL);
  P.box(T, H, D - 2 * T, W / 2 - T / 2, 0, 0, YL);
  P.box(T, H, D - 2 * T, -W / 2 + T / 2, 0, 0, YL);
  // cornice band along the ring top
  P.box(W + 0.3, 0.5, 0.9, 0, H, D / 2 - 0.2, CRN);
  P.box(W + 0.3, 0.5, 0.9, 0, H, -D / 2 + 0.2, CRN);
  P.box(0.9, 0.5, D - 1.3, W / 2 - 0.2, H, 0, CRN);
  P.box(0.9, 0.5, D - 1.3, -W / 2 + 0.2, H, 0, CRN);
  P.box(W + 0.2, 0.25, 0.3, 0, 4.9, D / 2 + 0.05, CRN);
  P.box(W + 0.2, 0.25, 0.3, 0, 4.9, -D / 2 - 0.05, CRN);
  // gate pavilion + charcoal arch band w/ white MAISON CENTRALE lettering
  P.box(12, 9, 4, 0, 0, D / 2 - 1, 0xe2cc94);
  P.box(13, 0.6, 4.6, 0, 9, D / 2 - 1, 0xb8a272);
  P.arch(6.6, 7.0, 0, 0.4, D / 2 + 1.02, CH);
  P.arch(4.2, 5.2, 0, 0, D / 2 + 1.05, 0x2a241c);
  for (let i = 0; i < 13; i++) {
    const t = Math.PI * (0.92 - i * 0.84 / 12);
    P.box(0.5, 0.7, 0.16, Math.cos(t) * 2.7, 2.0 + Math.sin(t) * 2.7, D / 2 + 1.1, 0xe9e4d6);
  }
  // L08: gate piers + hood over the arch
  for (const sx of [-1, 1]) {
    P.box(1.8, 10.2, 1.8, sx * 7.2, 0, D / 2 - 1, YL);
    P.hip(2.3, 2.3, 0.9, sx * 7.2, 10.2, D / 2 - 1, 0x8a4a33);
  }
  P.box(6.0, 0.35, 1.9, 0, 5.9, D / 2 + 1.5, 0xb8a272);
  // L08: corner guard towers
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tx = sx * (W / 2 - 2.2), tz = sz * (D / 2 - 2.2);
    P.box(3.2, 8.6, 3.2, tx, 0, tz, YL);
    P.box(3.8, 0.4, 3.8, tx, 8.6, tz, CRN);
    P.hip(4.2, 4.2, 1.5, tx, 9.0, tz, 0x8a4a33);
    P.box(1.0, 1.3, 0.14, tx, 6.6, tz + sz * 1.62, DRK);
  }
  // L08: pilasters + window rows on front/back (gate zone clear)
  const nxf = Math.max(2, Math.round(W / 9));
  for (let k = 1; k < nxf; k++) {
    const x = -W / 2 + k * W / nxf;
    if (Math.abs(x) < 8.5) continue;
    P.box(0.7, 5.0, 0.35, x, 0, D / 2 + 0.16, YLd);
    P.box(0.7, 5.0, 0.35, x, 0, -D / 2 - 0.16, YLd);
    const x2 = -W / 2 + (k + 0.5) * W / nxf;
    P.box(1.2, 1.5, 0.12, x2, 1.7, D / 2 + 0.07, DRK);
    P.box(1.2, 1.5, 0.12, x2, 3.9, D / 2 + 0.07, DRK);
    P.box(1.2, 1.5, 0.12, x2, 3.9, -D / 2 - 0.07, DRK);
  }
  // WL17: courtyard — paving, crossing paths, lawn beds, low partitions
  const IW = W - 2 * T, ID = D - 2 * T;
  P.box(IW + 0.6, 0.1, ID + 0.6, 0, 0, 0, 0xb9b3a4);
  P.box(2.2, 0.14, ID, 0, 0, 0, 0xd6cfbe);
  P.box(IW, 0.14, 2.2, 0, 0, 0, 0xd6cfbe);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.box(IW * 0.3, 0.12, ID * 0.26, sx * IW * 0.28, 0, sz * ID * 0.3, C.grass);
  for (const sx of [-1, 1])
    P.box(IW * 0.36, 1.1, 0.5, sx * IW * 0.32, 0, D * 0.14, 0xb9b3a4);
  // interior colonial cell blocks (aerial ref: parallel gabled blocks)
  for (const sx of [-1, 1]) {
    const bx = sx * IW * 0.26, bz = -ID * 0.26;
    P.box(IW * 0.3, 4.6, 6.5, bx, 0, bz, YLd);
    P.gable(IW * 0.3 + 1.0, 7.3, 1.9, bx, 4.6, bz, 0x8a4a33);
    for (let k = 0; k < 4; k++)
      P.box(0.9, 1.3, 0.12, bx - IW * 0.11 + k * IW * 0.073, 1.6, bz + 3.3, DRK);
  }
  P.box(8, 4.2, 5, IW * 0.24, 0, ID * 0.3, YLd);
  P.gable(9, 5.8, 1.7, IW * 0.24, 4.2, ID * 0.3, 0x8a4a33);
  P.box(0.9, 1.4, 0.9, IW * 0.24 + 2.5, 5.0, ID * 0.3, 0x8a4b36);
  // octagonal structure at court centre (POW-camp aerial)
  P.cyl(1.4, 1.6, 2.6, 8, 0, 0, 0, 0x9a9488);
  P.hip(2.4, 2.4, 0.9, 0, 2.6, 0, 0x463c35);
  // court trees hugging the inner wall line
  for (const [tx, tz] of [[-IW * 0.42, -ID * 0.05], [IW * 0.42, ID * 0.02], [-IW * 0.3, ID * 0.4], [IW * 0.4, -ID * 0.42], [-IW * 0.44, ID * 0.3], [IW * 0.1, -ID * 0.44]]) {
    P.cyl(0.22, 0.3, 2.4, 6, tx, 0, tz, C.trunk);
    P.ico(1.5, tx, 3.2, tz, C.leafA, 1, 0.9, 1);
    P.ico(1.0, tx + 0.6, 2.6, tz - 0.4, C.leafB, 1, 0.9, 1);
  }
  // WL17: wall-top detail — barbed-wire posts + rails, glass shards, lamps
  const nfx = Math.max(3, Math.round(W / 10)), nfz = Math.max(4, Math.round(D / 10));
  for (let k = 0; k <= nfx; k++) {
    const x = -W / 2 + k * W / nfx;
    P.box(0.12, 0.9, 0.12, x, H + 0.5, D / 2 - 0.3, 0x4a4a4a);
    P.box(0.12, 0.9, 0.12, x, H + 0.5, -D / 2 + 0.3, 0x4a4a4a);
  }
  for (let k = 0; k <= nfz; k++) {
    const z = -D / 2 + k * D / nfz;
    P.box(0.12, 0.9, 0.12, W / 2 - 0.3, H + 0.5, z, 0x4a4a4a);
    P.box(0.12, 0.9, 0.12, -W / 2 + 0.3, H + 0.5, z, 0x4a4a4a);
  }
  P.box(W, 0.06, 0.06, 0, H + 1.3, D / 2 - 0.3, 0x555555);
  P.box(W, 0.06, 0.06, 0, H + 1.3, -D / 2 + 0.3, 0x555555);
  P.box(0.06, 0.06, D, W / 2 - 0.3, H + 1.3, 0, 0x555555);
  P.box(0.06, 0.06, D, -W / 2 + 0.3, H + 1.3, 0, 0x555555);
  for (const [gx, gz] of [[-W * 0.3, D / 2 - 0.5], [-W * 0.18, D / 2 - 0.42], [-W * 0.05, D / 2 - 0.55], [W * 0.12, D / 2 - 0.45], [W * 0.27, D / 2 - 0.52], [W * 0.36, D / 2 - 0.4]])
    P.box(0.3, 0.14, 0.3, gx, H + 0.55, gz, 0xcfd4d6);
  for (const [lx, lz] of [[-W / 2 + 1, D / 2 - 1], [W / 2 - 1, D / 2 - 1], [-W / 2 + 1, -D / 2 + 1], [W / 2 - 1, -D / 2 + 1]]) {
    P.cyl(0.08, 0.1, 1.4, 6, lx, H + 0.5, lz, 0x3a3a3a);
    P.ico(0.24, lx, H + 2.0, lz, 0xffe9a0, 1, 1, 1);
  }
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

// Nhà thờ Cửa Bắc (PW01, WAVE 26): repair per EVERY SỬA line of THAM_VAN
// 'Nhà thờ Cửa Bắc', photos stock/thamkhao/nha-tho-cua-bac 1-3. Golden-ochre
// Romanesque massing (pilasters + string courses), circular-tracery ROSE WINDOW
// centred on the facade, TALL tiered front-left bell tower with arched belfry
// openings + pyramidal tile cap, RED-TILE layered roofs with dormer canopies
// over the windows, forecourt garden with the Virgin statue. Kept: Y09 forecourt
// envelope (paving band, tree rows, fence with gate gap) so nothing new lands
// on rendered paths. Merged into the single landmark bucket -> +0 draw calls.
const CB_W = 0xd8a848, CB_W2 = 0xe0b45c, CB_RED = 0x9c5038, CB_DK = 0x2a2016;
function cuaBacChurch(P, W, D) {
  const zf = D / 2;                        // facade plane, local +z = front
  // nave, red-tile ridge roof, rear apse, crossing dome + finial cross
  P.box(24, 13, 38, 0, 0, -1, CB_W);
  P.gable(39, 25, 5.5, 0, 13, -1, CB_RED, Math.PI / 2);
  P.cyl(5.5, 5.5, 12, 12, 0, 0, -18, CB_W);
  { const g = new T.ConeGeometry(6.2, 4, 12); g.translate(0, 14, -18); P.put(g, CB_RED); }
  P.cyl(3.4, 3.8, 2.4, 8, 0, 15.2, -1, CB_W2);
  { const g = new T.SphereGeometry(3.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    g.translate(0, 17.6, -1); P.put(g, CB_RED); }
  P.box(0.22, 1.5, 0.22, 0, 20.9, -1, CB_DK); P.box(0.8, 0.22, 0.22, 0, 21.6, -1, CB_DK);
  // facade block: pilasters, two string courses, recessed portal archivolts,
  // flanking columns, centred rose window, blind-arcade pediment + cross
  P.box(24, 17, 7, 0, 0, zf - 3.5, CB_W2);
  for (const x of [-11.2, -5.6, 5.6, 11.2]) P.box(0.8, 16.4, 0.6, x, 0, zf + 0.1, CB_W2);
  P.box(24.6, 0.5, 0.6, 0, 9.2, zf + 0.1, C.cream);
  P.box(24.6, 0.5, 0.6, 0, 16.6, zf + 0.1, C.cream);
  P.arch(6.2, 8.6, 0, 0, zf + 0.15, C.cream);
  P.arch(5.3, 8.0, 0, 0, zf + 0.25, CB_W);
  P.arch(4.4, 7.2, 0, 0, zf + 0.35, CB_DK);
  for (const s of [-1, 1]) {
    P.cyl(0.42, 0.42, 7.4, 8, s * 3.6, 0, zf + 0.5, C.cream);
    P.box(1.0, 0.5, 1.0, s * 3.6, 7.4, zf + 0.5, C.cream);
    P.box(1.0, 0.6, 1.0, s * 3.6, 0, zf + 0.5, C.stone);
  }
  { const ring = new T.TorusGeometry(2.7, 0.3, 8, 24); ring.translate(0, 12.6, zf + 0.2); P.put(ring, C.cream);
    const disc = new T.CylinderGeometry(2.7, 2.7, 0.25, 20); disc.rotateX(Math.PI / 2);
    disc.translate(0, 12.6, zf + 0.1); P.put(disc, CB_DK);
    const c0 = new T.TorusGeometry(0.75, 0.13, 6, 16); c0.translate(0, 12.6, zf + 0.3); P.put(c0, C.cream);
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      const t = new T.TorusGeometry(1.0, 0.13, 6, 16);
      t.translate(Math.cos(a) * 1.8, 12.6 + Math.sin(a) * 1.8, zf + 0.3); P.put(t, C.cream);
    } }
  { const s = new T.Shape(); s.moveTo(-12, 0); s.lineTo(12, 0); s.lineTo(0, 5.5); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false });
    g.translate(0, 17.0, zf - 1.4); P.put(g, CB_W2); }
  for (let k = -3; k <= 3; k++) P.arch(1.0, 1.7, k * 3.0, 17.5, zf + 0.25, CB_DK);
  P.box(0.25, 1.7, 0.25, 0, 22.5, zf - 0.6, C.cream); P.box(0.9, 0.25, 0.25, 0, 23.3, zf - 0.6, C.cream);
  // facade lancets (2 rows) with small tile dormer canopies over the upper row
  for (const s of [-1, 1]) for (const y of [2.4, 6.4]) {
    P.arch(1.3, y > 4 ? 3.2 : 2.4, s * 8.6, y, zf + 0.15, CB_DK);
    if (y > 4) P.gable(2.4, 1.4, 0.8, s * 8.6, y + 3.4, zf + 0.5, CB_RED);
  }
  // bell tower front-left: 26 m shaft + corner pilasters + 3 cornices, arched
  // belfry on 4 faces, cornice, pyramidal tile cap, finial cross (~37.5 m)
  const tx = -14.5, tz = zf - 4.5;
  P.box(8, 26, 8, tx, 0, tz, CB_W2);
  for (const [dx, dz] of [[-3.8, -3.8], [3.8, -3.8], [-3.8, 3.8], [3.8, 3.8]])
    P.box(0.7, 26, 0.7, tx + dx, 0, tz + dz, CB_W);
  for (const y of [8.5, 16.5, 25.4]) P.box(8.9, 0.6, 8.9, tx, y, tz, C.cream);
  P.box(7.4, 5.0, 7.4, tx, 26, tz, CB_W2);
  P.arch(2.4, 3.6, tx, 26.6, tz + 3.75, CB_DK);
  { const g = P.arch(2.4, 3.6, tx, 26.6, tz - 3.75, CB_DK);   // -z face: flip in place
    g.rotateY(Math.PI); g.translate(2 * tx, 0, 2 * (tz - 3.75)); }
  P.arch(2.4, 3.6, tx + 3.75, 26.6, tz, CB_DK, 1);
  P.arch(2.4, 3.6, tx - 3.75, 26.6, tz, CB_DK, -1);
  for (const [dx, dz] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5]])
    P.box(0.6, 5.0, 0.6, tx + dx, 26, tz + dz, CB_W);
  P.box(8.4, 0.5, 8.4, tx, 31, tz, C.cream);
  P.hip(9.2, 9.2, 3.6, tx, 31.5, tz, CB_RED);
  P.cyl(0.1, 0.1, 1.4, 6, tx, 35.1, tz, CB_DK);
  P.box(0.22, 1.3, 0.22, tx, 36.5, tz, CB_DK); P.box(0.8, 0.22, 0.22, tx, 37.2, tz, CB_DK);
  P.box(8, 9, 9, tx + 7, 0, tz + 0.5, CB_W);   // linking wing tower -> facade
  // nave side lancets + tile canopies (ridge parallel to the wall)
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const z = -16 + k * 7;
    P.arch(1.2, 2.8, s * 12.1, 5.5, z, CB_DK, s);
    P.gable(2.0, 1.2, 0.7, s * 12.5, 8.5, z, CB_RED, Math.PI / 2);
  }
  // Y09 grounds (kept envelope): paved forecourt on a border band, portal step,
  // tree rows, low fence with a central gate gap
  const gw = W * 0.9, gd = D * 0.55, gfz = D / 2 + gd / 2 - 2;
  P.box(gw + 2, 0.1, gd + 2, 0, -0.08, gfz, 0x8f8a7e);
  P.box(gw, 0.12, gd, 0, -0.06, gfz, 0xb6b0a2);
  P.box(5, 0.3, 1.0, 0, 0, D / 2 - 0.6, C.granite);
  for (const s of [-1, 1]) {
    for (const f of [0.35, 0.75]) {
      P.cyl(0.22, 0.3, 2.2, 6, s * (gw / 2 - 1.4), 0, D / 2 + gd * f - 2, 0x6b4a32);
      P.ico(1.5, s * (gw / 2 - 1.4), 3.1, D / 2 + gd * f - 2, f < 0.5 ? C.leafA : C.leafC, 1, 0.85, 1);
    }
    for (let k = 1; k < 5; k++)
      P.box(gw / 10 - 0.5, 0.5, 0.18, s * (gw / 10) * (k + 0.5), 0.3, D / 2 + gd - 2, C.granite);
    P.box(0.5, 0.9, 0.5, s * gw / 2, 0, D / 2 + gd - 2, C.churchDk);
  }
  // PW01 landscape: Virgin statue on plinth in a shrub/flower bed, centre-left
  // of the forecourt (photo 2); extra tree row + hedges
  const vx = -5, vz = gfz - 2;
  P.box(2.4, 0.4, 2.4, vx, 0, vz, C.stone);
  P.box(1.8, 2.2, 1.8, vx, 0.4, vz, C.stoneDk);
  P.cyl(0.34, 0.62, 1.9, 8, vx, 2.6, vz, C.white);
  P.ico(0.26, vx, 4.75, vz, C.white, 1, 1.1, 1);
  P.box(1.0, 0.22, 0.22, vx, 4.15, vz, C.white);
  P.cyl(3.2, 3.2, 0.22, 14, vx, 0, vz, C.grass);
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    P.ico(0.5, vx + Math.cos(a) * 2.5, 0.45, vz + Math.sin(a) * 2.5, k % 2 ? C.leafB : C.leafC, 1, 0.8, 1);
    P.ico(0.2, vx + Math.cos(a + 0.5) * 2.9, 0.3, vz + Math.sin(a + 0.5) * 2.9, k % 2 ? 0xc43a2a : 0xd9a441);
  }
  for (const s of [-1, 1]) {
    P.cyl(0.22, 0.3, 2.2, 6, s * (gw / 2 - 1.4), 0, D / 2 + gd * 0.95 - 2, 0x6b4a32);
    P.ico(1.5, s * (gw / 2 - 1.4), 3.1, D / 2 + gd * 0.95 - 2, C.leafB, 1, 0.85, 1);
    P.box(5, 0.7, 0.8, s * 9, 0, gfz - 6, C.grassDk);
  }
}

// Hậu Lâu: nhà hậu của khu cung điện/chùa đình — GZ03 rebuild theo ảnh thật
// (stock/thamkhao/hau-lau/2.jpg mái ngói + đầu dư cong vút, 3.jpg tháp Hậu Lâu
// hai tầng chồng diêm wall vàng kem trong khuôn viênbrick) + THAM VAN v10:
// cao thanh thoát, wall vàng hoàng thành, mái chồng diêm ngói xám cổ, cửa vòm,
// hoa văn chạm, sân vườnbrick; trước là khối hộp thấp màu rêu (lm-23 play-v10).
function hauLau(P, W, D) {
  const WALL = 0xe3d49c, PANEL = 0xd9b96a, PIL = 0xd9c98f;
  const bw = W * 0.62, bd = D * 0.72; // thân tháp thu hẹp trên bệ (ảnh 3)
  P.box(W, 0.9, D, 0, 0, 0, C.stone); // bệ đá
  P.box(bw, 6.0, bd, 0, 0.9, 0, WALL); // tầng 1 cao 6 m
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.box(0.6, 6.0, 0.6, sx * (bw / 2 - 0.3), 0.9, sz * (bd / 2 - 0.3), PIL); // trụ góc
  P.arch(2.4, 4.2, 0, 0.9, bd / 2 + 0.02); // cửa vòm giữa mặt trước
  for (const s of [-1, 1]) P.arch(1.2, 2.6, s * bw * 0.28, 2.4, bd / 2 + 0.02);
  P.hip(bw + 2.6, bd + 2.6, 1.3, 0, 6.9, 0, C.tileDk); // mái chồng diêm lớp 1
  P.box(bw * 0.66, 4.2, bd * 0.66, 0, 8.2, 0, WALL); // tầng 2
  for (const x of [-2.6, -1.5, 1.5, 2.6]) P.box(1.0, 1.6, 0.16, x, 9.6, bd * 0.33 + 0.1, PANEL); // dải chạm
  P.arch(1.4, 2.4, 0, 9.4, bd * 0.33 + 0.02); // cửa vòm tầng 2
  P.hip(bw * 0.66 + 2.2, bd * 0.66 + 2.2, 1.5, 0, 12.4, 0, C.tileDk); // mái lớp 2
  P.hip(bw * 0.5, bd * 0.5, 1.8, 0, 13.9, 0, C.tile); // mái trên cùng
  P.box(bw * 0.5, 0.5, 0.9, 0, 15.4, 0, C.tileDk); // nóc
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * (bw * 0.33 + 1.1), 12.5, sz * (bd * 0.33 + 1.1), C.tileDk);
  for (const s of [-1, 1]) P.horn(s * bw * 0.25, 15.6, 0, C.tileDk); // đầu dư nóc
  // sân vườn (ảnh 3): wall brick cũ + hedge + 2 cây
  for (const s of [-1, 1]) P.box(W * 0.33, 1.5, 0.5, s * (W / 2 - W * 0.165), 0.9, D / 2 - 0.3, C.brick);
  P.box(W * 0.5, 0.7, 0.8, 0, 0.9, -(D / 2 - 1.2), C.grassDk);
  for (const sx of [-1, 1]) {
    P.cyl(0.25, 0.32, 3.0, 6, sx * (W / 2 - 2.6), 0.9, -(D / 2 - 2.6), C.trunk);
    P.ico(2.0, sx * (W / 2 - 2.6), 4.6, -(D / 2 - 2.6), C.leafB, 1, 1.15, 1);
  }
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
  // ref: stock/thamkhao/trang-tien-plaza photo 1 — cream slab, dark granite
  // arched ground colonnade, white pilasters + green glass (4 window rows),
  // flat cornice roofline; signature = CORNER TURRET: cream drum + white
  // scroll crown w/ dark sign band + dark dome (WL01, was central bay+dome)
  P.box(W, 5, D, 0, 0, 0, 0x77716a);                                   // granite base
  const n = Math.max(6, Math.floor(W / 4.2));
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * (W / n);
    P.arch(2.5, 3.6, x, 0.3, D / 2 + 0.02, 0x2e2a26);
    P.arch(2.5, 3.6, x, 0.3, -D / 2 - 0.02, 0x2e2a26);
  }
  P.box(W + 0.5, 0.7, D + 0.5, 0, 5, 0, 0xf5f2ea);                     // main cornice
  P.box(W, 19.3, D, 0, 5.7, 0, 0xe6dcc4);                              // cream body (4 window rows)
  for (let i = 0; i <= n; i++) {
    const x = -W / 2 + i * (W / n);
    P.box(0.7, 19.3, 0.4, x, 5.7, D / 2 + 0.05, 0xf7f4ec);             // pilasters
    P.box(0.7, 19.3, 0.4, x, 5.7, -D / 2 - 0.05, 0xf7f4ec);
  }
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * (W / n);
    for (let f = 0; f < 4; f++) {
      P.box(2.0, 2.5, 0.12, x, 7.4 + f * 4.3, D / 2 + 0.06, 0x7fa08f); // green glass
      P.box(2.0, 2.5, 0.12, x, 7.4 + f * 4.3, -D / 2 - 0.06, 0x7fa08f);
    }
  }
  P.box(W + 0.6, 0.8, D + 0.6, 0, 25.0, 0, 0xf7f4ec);                  // roof cornice
  P.box(W, 0.9, 0.3, 0, 25.8, D / 2 - 0.15, 0xf2efe6);                 // balustrade
  P.box(W, 0.9, 0.3, 0, 25.8, -D / 2 + 0.15, 0xf2efe6);
  // WL01: corner turret (photo 1) — cream drum, vertical glass strips, white
  // scroll crown w/ dark sign band, dark dome + finial; ends stay flat cornice
  const cx = W / 2 - 3.4, cz = D / 2 - 3.4;
  P.cyl(2.7, 2.9, 5.2, 12, cx, 25.0, cz, 0xe6dcc4);                    // drum 25.0→30.2
  for (const [dx, dz, w, d] of [[0, 2.72, 1.0, 0.14], [0, -2.72, 1.0, 0.14],
    [2.72, 0, 0.14, 1.0], [-2.72, 0, 0.14, 1.0]])
    P.box(w, 3.4, d, cx + dx, 26.2, cz + dz, 0x7fa08f);                // glass strips
  P.cyl(3.0, 3.0, 0.9, 12, cx, 30.2, cz, 0xf7f4ec);                    // crown band
  for (const s of [-1, 1]) P.box(0.6, 1.5, 1.3, cx + s * 2.9, 30.0, cz, 0xf7f4ec); // scroll volutes
  P.box(3.6, 0.8, 0.12, cx, 30.3, cz + 2.95, 0x39434d);                // sign band (front)
  P.cyl(0.5, 2.8, 2.6, 12, cx, 31.1, cz, 0x4a4f55);                    // dark dome
  P.cyl(0.06, 0.06, 1.4, 6, cx, 33.7, cz, 0xd8d4c8);                   // finial
}

// Nhà Quốc hội: 13-storey off-white stone hall, dark glass ribbons between
// white piers, flanked by two annex blocks on a paved Ba Dinh complex
function quocHoi(P, W, D) {
  // PT04 (BACKLOG score 2/10 fix list + photos stock/thamkhao/nha-quoc-hoi/
  // 1-3.jpg): the real house is a wide, low 13-storey block clad in natural
  // off-white/beige stone with white standing piers between horizontal dark
  // glazing bands and a stepped roof terrace; the complex front carries an
  // asphalt road, kerbs, walks, flag-pole rows, a perimeter fence, lawns and
  // old trees, with lower annex blocks (Presidency Office, Government Guest
  // House) flanking the hall. Was WL12: blue-grey box, 3 window bands, bare
  // grass front (game shots stock/play-v6/lm-13-nha-quoc-hoi-1..3.jpg).
  const ST = 0xe9e3d3, STP = 0xd8d1bf, FIN = 0xf5f1e5;               // stone / trim
  const GLS = 0x18222e, GLS_D = 0x111a24;                            // dark blue glass
  const ASPH = 0x3b3e41, WALK = 0xcac3b3, CURB = 0xbdb7a8, GRN = 0x4f7a3a;
  const FL = 3.05, NF = 13, h13 = FL * NF;                           // 13 storeys = 39.65 m
  const zM = -D * 0.10, dM = D * 0.50, zF = zM + dM / 2, zB = zM - dM / 2;
  const rib = (w, d, x, y, z, hex, h = 1.35) => P.box(w, h, d, x, y, z, hex || GLS);
  P.box(W * 0.98, 1.5, D * 0.62, 0, 0, zM, STP);                     // stone podium
  P.box(W * 0.46, h13, dM, 0, 1.5, zM, ST);                          // main 13-floor hall
  // GH43 (photo 2-3.jpg stock/thamkhao/nha-quoc-hoi): the real house reads as
  // dense white vertical fins over dark RECESSED glazing, not as a dark window
  // grid. Per-storey glass is now a thin band set back behind the fin faces;
  // the storey reads as off-white spandrel with a shadow gap.
  for (let i = 0; i < NF; i++) {
    const y = 1.5 + i * FL + 0.85;
    rib(W * 0.452, 0.24, 0, y, zF - 0.05);
    rib(W * 0.452, 0.24, 0, y, zB + 0.05);
    for (const s of [-1, 1]) P.box(0.24, 1.35, dM * 0.94, s * (W * 0.23 + 0.05), y, zM);
  }
  // signature vertical mullions: floor 1 -> cornice on front + back, 29 fins
  // (~1.5 m apart, 0.42 m wide) standing 0.55 m proud of the glazing; the
  // centre bay is left clear for the entrance portal.
  for (let i = 0; i <= 28; i++) {
    const x = (i / 28 - 0.5) * W * 0.452;
    if (Math.abs(x) < W * 0.075) continue;
    P.box(0.42, h13, 0.55, x, 1.5, zF + 0.30, FIN);
    P.box(0.42, h13, 0.55, x, 1.5, zB - 0.30, FIN);
  }
  // side faces carry the same fin field along their depth
  for (const s of [-1, 1]) for (let j = 0; j <= 9; j++)
    P.box(0.55, h13, 0.42, s * (W * 0.23 + 0.28), 1.5, zM + (j / 9 - 0.5) * dM * 0.94, FIN);
  // cornice, setback top volume with roof garden, mast + red flag
  P.box(W * 0.47, 0.8, dM + 0.5, 0, 1.5 + h13, zM, FIN);
  const zTs = zM + dM * 0.35;
  P.box(W * 0.30, 2.4, dM * 0.7, 0, 1.5 + h13 + 0.8, zM, STP);
  P.box(W * 0.29, 1.4, 0.2, 0, 1.5 + h13 + 1.3, zTs - 0.05);
  P.box(W * 0.27, 0.35, dM * 0.58, 0, 1.5 + h13 + 3.2, zM, GRN);
  P.cyl(0.1, 0.14, 8, 6, 0, 1.5 + h13 + 3.2, zM, 0xd8d8d2);
  P.box(2.6, 1.6, 0.08, 1.35, 1.5 + h13 + 9.3, zM, 0xcc2222);
  // annex blocks flanking the hall (8 storeys), glazed + pierced like the hall
  for (const s of [-1, 1]) {
    const xa = s * W * 0.35, wa = W * 0.20, da = dM * 0.90, za = zM - D * 0.02;
    const zAf = za + da / 2, zAb = za - da / 2;
    P.box(wa, FL * 8, da, xa, 1.5, za, ST);
    for (let i = 0; i < 8; i++) {
      const y = 1.5 + i * FL + 0.85;
      rib(wa * 0.90, 0.22, xa, y, zAf - 0.05);
      rib(wa * 0.90, 0.22, xa, y, zAb + 0.05);
      P.box(0.22, 1.35, da * 0.88, xa + s * (wa / 2 + 0.05), y, za);
    }
    // same vertical fin field on annex front + back (GH43)
    for (let i = 0; i <= 10; i++) {
      const xf = xa + (i / 10 - 0.5) * wa * 0.88;
      P.box(0.40, FL * 8, 0.50, xf, 1.5, zAf + 0.22, FIN);
      P.box(0.40, FL * 8, 0.50, xf, 1.5, zAb - 0.22, FIN);
    }
    P.box(wa + 0.5, 0.7, da + 0.5, xa, 1.5 + FL * 8, za, FIN);
  }
  // centre entrance: dark glass portal, 4 white columns, entablature, steps
  P.box(W * 0.13, 4.6, 0.45, 0, 1.5, zF + 0.28, GLS_D);
  for (const x of [-0.048, -0.016, 0.016, 0.048])
    P.cyl(0.40, 0.46, 4.6, 10, x * W, 1.5, zF + 0.62, FIN);
  P.box(W * 0.15, 0.7, 1.1, 0, 1.5 + 4.6, zF + 0.45, FIN);
  P.box(W * 0.17, 0.5, 1.2, 0, 1.0, zF + 0.95, WALK);
  P.box(W * 0.19, 0.5, 1.8, 0, 0.5, zF + 1.25, WALK);
  // gold five-point star emblem on a stone disc above the portal
  const sh = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.6 : 1.5;
    if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const star = new T.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: false });
  star.translate(0, 1.5 + 6.4, zF + 0.50);
  P.put(star, 0xd4af37);
  const disc = new T.CylinderGeometry(1.9, 1.9, 0.16, 20);
  disc.rotateX(Math.PI / 2); disc.translate(0, 1.5 + 6.4, zF + 0.40);
  P.put(disc, STP);
  // ---- grounds: paved plaza, asphalt road + kerbs + dashes, entrance walk
  P.box(W * 1.00, 0.10, D * 0.74, 0, 0, D * 0.53, WALK);
  P.box(W * 1.00, 0.10, D * 0.11, 0, 0.02, D * 0.635, ASPH);
  P.box(W * 1.00, 0.20, 0.45, 0, 0.02, D * 0.575, CURB);
  P.box(W * 1.00, 0.20, 0.45, 0, 0.02, D * 0.695, CURB);
  for (let i = 0; i < 6; i++) P.box(2.2, 0.02, 0.18, (i - 2.5) * W * 0.16, 0.12, D * 0.635, 0xd9d4c8);
  P.box(W * 0.30, 0.12, D * 0.40, 0, 0.02, D * 0.36, 0xdad4c6);
  // flag-pole row with red flags between walk and road
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * W * 0.10;
    P.cyl(0.08, 0.12, 10, 6, x, 0, D * 0.50, 0xd8d8d2);
    P.box(1.7, 1.05, 0.06, x + 0.9, 8.5, D * 0.50, 0xcc2222);
  }
  // perimeter fence along the complex front: posts + two rails
  for (let i = 0; i <= 18; i++) P.box(0.08, 1.15, 0.08, (i / 18 - 0.5) * W * 0.98, 0, D * 0.86, 0x8a8f8a);
  P.box(W * 0.98, 0.06, 0.06, 0, 1.05, D * 0.86, 0x8a8f8a);
  P.box(W * 0.98, 0.06, 0.06, 0, 0.60, D * 0.86, 0x8a8f8a);
  // side lawns + old-tree ring + guard house (grounds no longer bare grass)
  P.box(W * 0.14, 0.14, D * 0.26, -W * 0.40, 0.02, D * 0.36, GRN);
  P.box(W * 0.14, 0.14, D * 0.26, W * 0.40, 0.02, D * 0.36, GRN);
  const leafQ = [0x5c8a42, 0x4f8a3c, 0x6f9c4c, 0x3f6d33];
  let qi = 0;
  for (const [tx, tz, sc] of [
    [-W * 0.46, D * 0.30, 1.4], [W * 0.46, D * 0.30, 1.4],
    [-W * 0.46, D * 0.75, 1.3], [W * 0.46, D * 0.75, 1.3],
    [-W * 0.20, D * 0.80, 1.2], [W * 0.20, D * 0.80, 1.2]]) {
    P.cyl(0.26 * sc, 0.4 * sc, 3.4 * sc, 7, tx, 0, tz, 0x6b4a32);
    P.ico(1.7 * sc, tx, 4.2 * sc, tz, leafQ[qi++ % 4], 1, 0.95, 1);
    P.ico(1.0 * sc, tx - 1.0 * sc, 3.5 * sc, tz + 0.4 * sc, leafQ[qi % 4], 1, 0.9, 1);
    P.ico(0.8 * sc, tx + 0.9 * sc, 5.0 * sc, tz - 0.3 * sc, leafQ[(qi + 2) % 4], 1, 1.05, 1);
  }
  P.box(3.0, 2.6, 2.4, W * 0.36, 0.12, D * 0.78, ST);                // guard house
  P.box(3.6, 0.3, 3.0, W * 0.36, 2.72, D * 0.78, 0x8a8f8a);
  // debug hook for the PT04 gate (pattern of __ps12 / __pr08)
  if (typeof window !== 'undefined') {
    let top = 0;
    for (const [g] of P.list) {
      g.computeBoundingBox();
      if (g.boundingBox.max.y > top) top = g.boundingBox.max.y;
    }
    window.__pt04 = {
      floors: NF, FL, hallTop: +(1.5 + h13 + 0.8).toFixed(2), top: +top.toFixed(2),
      parts: P.list.length, W: +W.toFixed(1), D: +D.toFixed(1),
      pal: [ST, STP, FIN, GLS, GLS_D, ASPH, WALK, GRN],
    };
  }
}

// Bảo tàng Hồ Chí Minh (HN08): cream 2-storey block, pink-granite pilasters,
// centre bay with gold lotus screen over the name band + clerestory (stock photo);
// forecourt with axis path, flower beds, bronze Bác Hồ statue, tree rows.
function bthcm(P, W, D, S) {
  // WL11 (THAM_VAN 3/10): grey-white stone cladding with panel joints (not
  // plain white), glass ribbon bands with bronze louver fins, golden lotus
  // lattice screen + granite piers in the centre bay (facade photo 2), and a
  // ring of larger old trees (cay co thu) around the grounds.
  const podD = D * 0.62, zc = -D * 0.5 + podD / 2, wzf = zc + podD * 0.47;
  const STW = 0xd9d6ce, STJ = 0xbdb9ae, GRN = 0xc9bcb4, BRZ = 0x8a6f45, GLD = 0xc9a227;
  P.box(W * 0.99, 0.12, D * 0.99, 0, 0, 0, 0xb6b1a6);                       // plaza
  P.box(W * 0.98, 1.2, podD, 0, 0, zc, 0xb8b4aa);                           // podium
  P.box(W * 0.94, 11, podD * 0.94, 0, 1.2, zc, STW);                        // stone walls
  for (const jy of [4.2, 7.8, 11.0]) P.box(W * 0.95, 0.1, podD * 0.95, 0, jy, zc, STJ);
  P.box(W * 0.34, 13.5, podD * 0.94 + 1.2, 0, 1.2, zc + 0.6, 0xe2dfd7);     // centre bay
  const zf = zc + podD * 0.47 + 0.6;
  for (const by of [3.4, 7.0]) {                                            // glass ribbons + bronze louvers
    P.box(W * 0.88, 1.5, 0.14, 0, by, wzf + 0.02, 0x39434d);
    P.box(W * 0.88, 0.12, 0.2, 0, by - 0.8, wzf + 0.1, BRZ);
    P.box(W * 0.88, 0.12, 0.2, 0, by + 0.8, wzf + 0.1, BRZ);
    for (let i = 0; i < 19; i++) {
      const x = -W * 0.44 + (i + 0.5) * (W * 0.88) / 19;
      P.box(0.1, 1.7, 0.26, x, by - 0.85, wzf + 0.14, BRZ);
    }
  }
  for (const sx of [-1, 1]) {                                               // side ribbons + fins
    P.box(0.14, 1.5, podD * 0.9, sx * W * 0.47, 3.4, zc, 0x39434d);
    P.box(0.14, 1.5, podD * 0.9, sx * W * 0.47, 7.0, zc, 0x39434d);
    for (let i = 0; i < 7; i++) {
      const z = zc - podD * 0.45 + (i + 0.5) * (podD * 0.9) / 7;
      P.box(0.26, 1.7, 0.1, sx * (W * 0.47 + 0.04), 2.55, z, BRZ);
      P.box(0.26, 1.7, 0.1, sx * (W * 0.47 + 0.04), 6.15, z, BRZ);
    }
  }
  for (const x of [-W * 0.42, -W * 0.24, W * 0.24, W * 0.42])
    P.box(1.5, 11, 0.6, x, 1.2, wzf + 0.25, GRN);                           // granite pilasters
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.box(0.6, 11, 1.5, sx * W * 0.47, 1.2, zc + sz * podD * 0.4, GRN);
  for (const sx of [-1, 1]) P.box(2.2, 13.5, 0.9, sx * W * 0.185, 1.2, zf - 0.1, GRN);
  P.box(W * 0.30, 5.5, 0.16, 0, 7.6, zf + 0.05, 0x2f3a44);                  // glass behind lattice
  for (let i = 0; i <= 16; i++) P.box(0.09, 5.5, 0.12, -W * 0.15 + i * (W * 0.30) / 16, 7.6, zf + 0.16, GLD);
  for (let j = 0; j <= 4; j++) P.box(W * 0.30, 0.09, 0.12, 0, 4.85 + j * 1.375, zf + 0.16, GLD);
  for (const sy of [-1, 1]) P.box(W * 0.30 + 0.16, 0.16, 0.2, 0, 7.6 + sy * 2.75, zf + 0.16, GLD);
  for (const sx of [-1, 1]) P.box(0.16, 5.5, 0.2, sx * (W * 0.15 + 0.08), 7.6, zf + 0.16, GLD);
  // GH59: large bronze lotus relief at facade centre (photo GF/057: 8-petal
  // stylised bronze lotus on the centre bay above the name band); replaces
  // the small gold disc + 5 cones that read as absent from the street.
  const lz = zf + 0.45, ly = 7.9;
  const back = new T.CylinderGeometry(2.3, 2.3, 0.26, 24);
  back.rotateX(Math.PI / 2); back.translate(0, ly, lz);
  P.put(back, 0x8a6f45);                                                     // bronze backing disc
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    const g = new T.ConeGeometry(0.6, 2.1, 4);
    g.scale(1, 1, 0.32); g.rotateZ(a);
    g.translate(Math.sin(a) * 1.5, ly + Math.cos(a) * 1.5, lz + 0.1);
    P.put(g, 0xb89d5d);                                                      // outer 8 petals
  }
  for (let k = 0; k < 5; k++) {
    const a = k * 2 * Math.PI / 5 + 0.3;
    const g = new T.ConeGeometry(0.42, 1.4, 4);
    g.scale(1, 1, 0.35); g.rotateZ(a);
    g.translate(Math.sin(a) * 0.8, ly + Math.cos(a) * 0.8, lz + 0.16);
    P.put(g, 0xd8c07a);                                                      // inner lighter petals
  }
  const hub = new T.CylinderGeometry(0.5, 0.5, 0.3, 12);
  hub.rotateX(Math.PI / 2); hub.translate(0, ly, lz + 0.2);
  P.put(hub, 0xd8c07a);
  for (const s of [-1, 1]) {                                                 // stem scrolls
    const g = new T.TorusGeometry(0.9, 0.11, 6, 10, Math.PI * 0.9);
    g.rotateZ(s > 0 ? -0.5 : Math.PI + 0.5);
    g.translate(s * 1.0, ly - 2.4, lz);
    P.put(g, 0x8a6f45);
  }
  P.box(W * 0.30, 1.7, 0.5, 0, 5.5, zf + 0.1, 0xd8cfc0);                    // name band
  for (const sx of [-1, 1]) P.box(1.2, 1.7, 0.6, sx * W * 0.16, 5.5, zf + 0.15, 0xcfc4b2);
  P.box(W * 0.28, 1.0, 0.14, 0, 13.3, zf + 0.05, 0x39434d);                 // clerestory
  P.box(W * 0.96, 0.7, podD * 0.96, 0, 12.2, zc, 0xdcd8cf);                  // parapets
  P.box(W * 0.36, 0.8, podD * 0.94 + 1.3, 0, 14.7, zc + 0.6, 0xd8d4cb);
  P.box(7, 0.06, D * 0.36, 0, 0.12, D * 0.30, 0xd6d0c4);                     // axis path
  for (const sx of [-1, 1]) for (const zz of [D * 0.22, D * 0.40]) {
    P.box(5, 0.45, 2.6, sx * W * 0.28, 0.12, zz, 0x4a6b33);
    P.box(4.4, 0.12, 2.0, sx * W * 0.28, 0.57, zz, 0xa83226);                // flower beds
  }
  const bx = W * 0.18, bz = D * 0.34;                                        // bronze statue
  P.box(2.4, 2.4, 2.4, bx, 0.12, bz, 0x8a8578);
  P.cyl(0.42, 0.55, 1.5, 8, bx, 2.52, bz, 0x7a5c36);
  const hd = new T.IcosahedronGeometry(0.3, 1); hd.translate(bx, 4.25, bz); P.put(hd, 0x7a5c36);
  const arm = new T.CylinderGeometry(0.12, 0.14, 1.15, 6);
  arm.rotateZ(-0.45); arm.translate(bx + 0.45, 3.6, bz); P.put(arm, 0x7a5c36);
}

// Nhà sàn Bác Hồ: wooden stilt house. Y05: the real house is a 2-storey timber
// stilt house (~7.5 m to the ridge); the old model was a single-storey hut.
// Footprint W x D is kept; the wiring collider height goes 6 -> 9.
function nhaSan(P, W, D) {
  for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) P.cyl(0.16, 0.16, 2.2, 6, sx * (W / 2 - 0.4), 0, sz * (D / 2 - 0.4), 0x6b4a2f);
  P.box(W, 0.25, D, 0, 2.2, 0, 0x5d3f27);                             // floor slab on stilts
  P.box(W - 0.6, 2.5, D - 0.6, 0, 2.45, 0, 0xb08050);                 // storey 1 (PW03: light honey timber, photo 1.jpg)
  P.box(W + 0.5, 0.18, D + 0.5, 0, 4.95, 0, 0x5d3f27);                // slab / veranda band between floors
  P.box(W - 0.6, 2.3, D - 0.6, 0, 5.13, 0, 0xc09060);                 // storey 2, lighter timber (PW03)
  P.gable(W + 1.2, D + 1.2, 1.8, 0, 7.43, 0, 0x5a675c, Math.PI / 2);  // tiled gable roof (PW03: grey-green, lighter)
  for (let i = 0; i < 4; i++) P.box(1.8, 0.14, 0.55, W / 2 - 1.4, i * 0.55, D / 2 + 1.65 - i * 0.55, 0x6b4a2f); // front steps
}

// Ba Đình flagpole
function flagpole(P) {
  P.box(3, 0.6, 3, 0, 0, 0, C.granite);
  P.cyl(0.12, 0.2, 29, 8, 0, 0.6, 0, 0xd6d6d6);
  P.box(0.08, 3.2, 4.8, 0, 25.5, 2.4, C.flag);
  P.box(0.1, 0.8, 0.8, 0, 26.7, 2.4, 0xf7d24a);
}

// ---------- Y04: two Hồ Gươm-area icons that had footprint data but no builder ----------
// Flower clock ("Đồng hồ hoa" / Swiss-friendship monument): circular planted
// bed with a pedestal clock at the centre. Ring is ~11 m across; monument ~4 m.
function dongHo(P, W, D) {
  const r = Math.min(W, D) / 2;
  P.cyl(r, r + 0.1, 0.4, 20, 0, 0, 0, C.granite);             // stone curb
  P.cyl(r - 0.35, r - 0.35, 0.34, 16, 0, 0.12, 0, 0x4a3a28);  // soil
  for (let i = 0; i < 8; i++) {                                // flower ring
    const a = (i / 8) * Math.PI * 2 + 0.3;
    P.ico(0.42, Math.cos(a) * (r - 1.2), 0.66, Math.sin(a) * (r - 1.2),
      [C.flag, C.gold, C.white, 0xc96a9a][i % 4], 1, 0.8, 1);
  }
  P.box(1.9, 0.85, 1.9, 0, 0.4, 0, C.stone);                   // pedestal
  P.box(1.4, 0.5, 1.4, 0, 1.25, 0, C.stoneDk);
  const rim = new T.CylinderGeometry(1.05, 1.05, 0.3, 16);     // clock case, face to +z
  rim.rotateX(Math.PI / 2); rim.translate(0, 2.7, 0); P.put(rim, C.tileDk);
  const face = new T.CylinderGeometry(0.88, 0.88, 0.36, 16);
  face.rotateX(Math.PI / 2); face.translate(0, 2.7, 0); P.put(face, C.white);
  P.box(0.09, 0.6, 0.07, 0, 2.7, 0.21, C.dark);                // hands on the front face
  P.box(0.42, 0.09, 0.07, 0.16, 2.66, 0.22, C.dark);
  P.hip(1.1, 1.1, 0.5, 0, 3.7, 0, C.tileDk);                   // little cap roof
}
// Thang Long Water Puppet Theatre: lake-side hall — plaster walls on a brick
// plinth, lacquer entrance portal with tile canopy + gold sign band, dark
// window bays, tile hip roof with ridge horns. Footprint ~31 x 25 m, hall ~26 x 19.
function muaRoi(P, W, D) {
  const hw = Math.min(W, 26) / 2, hd = Math.min(D, 19) / 2;
  P.box(W - 2, 0.25, D - 2, 0, 0, 0, C.granite);               // forecourt slab
  P.box(hw * 2, 5.2, hd * 2, 0, 0.25, 0, C.plaster);           // walls
  P.box(hw * 2 + 0.3, 0.9, hd * 2 + 0.3, 0, 0.25, 0, C.brick); // plinth band
  P.box(8.5, 4.6, 0.7, 0, 0.25, hd + 0.1, C.lacquerDk);        // entrance portal
  P.arch(3.0, 3.6, 0, 0.25, hd + 0.5, C.dark);                 // door
  for (const s of [-1, 1]) P.cyl(0.24, 0.28, 3.4, 8, s * 3.4, 0.25, hd + 0.6, C.lacquer);
  P.box(9.5, 0.3, 2.2, 0, 3.9, hd + 1.1, C.tileDk);            // canopy slab
  P.box(6.5, 0.8, 0.16, 0, 4.5, hd + 0.5, C.gold);             // sign band
  P.box(10, 0.32, 2.6, 0, 0, hd + 1.6, C.stone);               // steps
  for (const s of [-1, 1]) for (const u of [0.42, 0.78])       // window bays
    P.arch(1.5, 2.1, s * hw * u, 1.3, hd + 0.16, C.dark);
  P.box(hw * 2 + 1.6, 0.28, hd * 2 + 1.6, 0, 5.45, 0, C.tile); // eave slab
  P.hip(hw * 2 + 1.2, hd * 2 + 1.2, 2.7, 0, 5.7, 0, C.tileDk); // hip roof
  P.box(hw * 1.3, 0.4, 0.7, 0, 8.2, 0, C.tile);                // ridge
  P.horn(hw * 0.62, 8.45, 0, C.tileDk); P.horn(-hw * 0.62, 8.45, 0, C.tileDk);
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
  if (onCarriageway(x, z)) return; // TR01: no trunks on the carriageway
  // PW09/SUA4: limb-and-foliage tree (was trunk + 4 leaf blobs): tapered trunk,
  // 3 tilted limbs with tip clusters, main crown + shoulder clusters, two-tone
  const dk = (h, k) => {
    const r = Math.min(255, Math.round(((h >> 16) & 255) * k)), g = Math.min(255, Math.round(((h >> 8) & 255) * k)), b = Math.min(255, Math.round((h & 255) * k));
    return (r << 16) | (g << 8) | b;
  };
  const LEAF2 = dk(hex, 0.66), LEAF3 = dk(hex, 1.22);
  const t = new T.CylinderGeometry(0.2 * s, 0.52 * s, 4.8 * s, 7);
  t.translate(x, 0.6 + 2.4 * s, z); S.add(t, C.trunk);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.6, th = 0.55 + 0.12 * (i % 2), bl = (1.6 + 0.4 * (i % 2)) * s;
    const bx = x + Math.cos(a) * 0.12 * s, bz = z - Math.sin(a) * 0.12 * s, by = 0.6 + (3.3 + 0.3 * (i % 2)) * s;
    const br = new T.CylinderGeometry(0.06 * s, 0.15 * s, bl, 5);
    br.translate(0, bl / 2, 0); br.rotateZ(th); br.rotateY(a); br.translate(bx, by, bz);
    S.add(br, C.trunk);
    // tip = same rotation chain applied to (0, bl, 0)
    const tip = new T.Vector3(0, bl, 0).applyAxisAngle(new T.Vector3(0, 0, 1), th).applyAxisAngle(new T.Vector3(0, 1, 0), a);
    const tx = bx + tip.x, ty = by + tip.y, tz = bz + tip.z;
    const r0 = (1.15 + 0.25 * (i % 2)) * s;
    const g1 = new T.IcosahedronGeometry(r0, 1); g1.scale(1.2, 0.85, 1.2); g1.translate(tx, ty, tz);
    S.add(g1, i % 2 ? LEAF2 : hex);
    const g2 = new T.IcosahedronGeometry(r0 * 0.6, 1);
    g2.translate(bx + (tx - bx) * 0.5, by + (ty - by) * 0.5 + 0.25 * s, bz + (tz - bz) * 0.5);
    S.add(g2, LEAF3);
  }
  const c0 = new T.IcosahedronGeometry(1.95 * s, 1); c0.scale(1.18, 0.82, 1.18);
  c0.translate(x, 0.6 + 5.15 * s, z); S.add(c0, hex);
  for (const [dx, dz, rr] of [[1.35, 0.5, 1.05], [-1.2, -0.9, 0.95], [0.2, -1.5, 0.85]]) {
    const c = new T.IcosahedronGeometry(rr * s, 1); c.scale(1.1, 0.9, 1.1);
    c.translate(x + dx * s, 0.6 + (4.4 + rr * 0.5) * s, z + dz * s); S.add(c, LEAF2);
  }
}

// GZ09/SUA4 (HN SAI "cây xanh dạng khối low-poly, không giống cổ thụ lớn quanh hồ"):
// cây cổ thụ lớn — thân to thuôn 0.34->0.72 m, 4 rễ lộ mặt, 3 cành nặng, tán
// nhiều lớp ~9-10 m qua (s=1) ba tông lá. Số liệu theo MO_TA 036/039 "cây đa/gạo thân
// to tán rộng", 031 "cây bóng mát tán rậm", 040 "tán rộng gấp 2-3 lần thân tháp".
// Đẩy vào bucket S dùng chung -> +0 draw call (cùng mesh với toàn bộ landmark).
function oldTree(S, x, z, s, hex) {
  const LEAF_D = C.leafC, LEAF_M = hex || C.leafA, LEAF_L = C.leafB;
  const y0 = 0.6;                                    // mặt gò đảo (như island tufts)
  const t = new T.CylinderGeometry(0.34 * s, 0.72 * s, 5.4 * s, 8);
  t.translate(x, y0 + 2.7 * s, z); S.add(t, C.trunk);
  for (let i = 0; i < 4; i++) {                       // rễ lộ mặt (cây đa)
    const a = i * 1.571 + 0.4;
    const r = new T.CylinderGeometry(0.1 * s, 0.3 * s, 1.5 * s, 5);
    r.translate(0, 0.75 * s, 0); r.rotateZ(0.5); r.rotateY(a);
    r.translate(x + Math.cos(a) * 0.55 * s, y0, z - Math.sin(a) * 0.55 * s);
    S.add(r, C.trunk);
  }
  for (let i = 0; i < 3; i++) {                       // 3 cành chính đỡ tán
    const a = i * 2.094 + 0.9, th = 0.7 + 0.1 * (i % 2), bl = (2.3 + 0.4 * (i % 2)) * s;
    const br = new T.CylinderGeometry(0.12 * s, 0.26 * s, bl, 5);
    br.translate(0, bl / 2, 0); br.rotateZ(th); br.rotateY(a);
    br.translate(x, y0 + (3.6 + 0.3 * (i % 2)) * s, z);
    S.add(br, C.trunk);
  }
  const c0 = new T.IcosahedronGeometry(3.0 * s, 1); c0.scale(1.25, 0.62, 1.25);
  c0.translate(x, y0 + 6.5 * s, z); S.add(c0, LEAF_M);                  // tán chính ~7.5 m
  for (const [dx, dz, rr, ty, hh] of [[2.5, 1.1, 1.9, 5.9, LEAF_D], [-2.3, -1.5, 1.75, 6.1, LEAF_L],
    [0.4, -2.6, 1.6, 5.7, LEAF_D], [-1.1, 2.4, 1.5, 6.3, LEAF_L], [1.5, -0.6, 1.3, 7.2, LEAF_M]]) {
    const c = new T.IcosahedronGeometry(rr * s, 1); c.scale(1.2, 0.6, 1.2);
    c.translate(x + dx * s, y0 + ty * s, z + dz * s); S.add(c, hh);
  }
}

// ---------- entry ----------
import { cv03Park } from './parks/cv03.js'; // CV03: Ba Mau park rim (import hoisted; anchor kept outside Y10/Y12/Y14 hook windows)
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
    fr.y = 0.6; thapRua(P, fr.W, fr.D);
    const ghostSrc = P.list.map(([g, hex]) => [g.clone(), hex]);       // PW09/SUA5 reflection source
    P.place(S, fr);
    const gh = thapRuaGhost(T, ghostSrc, fr, 0.06);
    if (gh) out.add(gh);
    const isl = (LM.islands || []).find((r) => pip(f.x, f.z, r));
    if (isl) {
      // GA04: photos 040/031/032 — the islet is a bare grass mound, NO tree on it (the big
      // trees and willows stand on the shore behind, MO_TA 14/40/59); low reed tufts only.
      const b = ringBB(isl);
      for (const [ux, uz, r, hx] of [[0.2, 0.25, 0.5, C.grassDk], [0.8, 0.3, 0.42, C.moss], [0.55, 0.8, 0.46, C.grassDk]]) {
        const g = new T.IcosahedronGeometry(r, 0); g.scale(1.35, 0.62, 1.35);
        g.translate(b.x0 + ux * (b.x1 - b.x0), 0.75, b.z0 + uz * (b.z1 - b.z0));
        S.add(g, hx);
      }
      // GZ09/SUA4 (HN SAI "cây low-poly khối"): 2 cây cổ thụ lớn (cây đa/gạo, MO_TA 036/039
      // "thân to tán rộng", 031 "tán rậm") đặt ở gò đảo, CÁCH THÁP ~8 m để tán không che
      // thân tháp (cao 11.8 m > tán 6-8 m). Gò đảo vẫn chủ yếu trống như GA04 (ảnh 040/032).
      // oldTree() ghi vào bucket S chung -> +0 draw call; KHÔNG collider (theo chính sách
      // cây bờ hồ hf07_shores.js / ghế đá lakeside.js).
      for (const [ux, uz, s] of [[0.24, 0.26, 0.9], [0.66, 0.18, 0.78]])
        oldTree(S, b.x0 + ux * (b.x1 - b.x0), b.z0 + uz * (b.z1 - b.z0), s, C.leafA);
    }
    if (colliders) colliders.add([f.x - 6, 0, f.z - 6], [f.x + 6, 18, f.z + 6]);
  }
  if ((f = F('ngocSon'))) {
    const fr = frame(f, true, [1, 0]);
    fr.y = 0.6; ngocSon(P, fr.W, fr.D); P.place(S, fr);
    // v11/F2: the old full-ring collider (addCol 'ngocSon') stood as an invisible
    // wall across the flat brick court — a scooter crossing the Huong Son bridge
    // pinned on the ring edge east of the halls (pz13 stuck sample). Realigned to
    // the two VISIBLE halls: court passable, hall walls solid. No hardcoded ids.
    if (colliders) {
      const cs = Math.cos(fr.ry), sn = Math.sin(fr.ry); // same transform as Parts.place
      const hallCol = (lz, w, d) => { // local hall rect (front=+z) -> world poly collider
        const hw = w / 2 + 0.25, hd = d / 2 + 0.25; // pad covers the lacquer facade
        const poly = [];
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (const [lx, lzz] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd], [-hw, -hd]]) {
          const px = fr.x + lx * cs + lzz * sn, pz = fr.z - lx * sn + lzz * cs;
          poly.push([Math.round(px * 100) / 100, Math.round(pz * 100) / 100]);
          if (px < x0) x0 = px; if (px > x1) x1 = px;
          if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
        }
        colliders.add([x0, 0, z0], [x1, 8, z1], poly);
      };
      hallCol(fr.D * 0.18, fr.W * 0.72, fr.D * 0.3);   // main hall (front, faces the bridge)
      hallCol(-fr.D * 0.2, fr.W * 0.62, fr.D * 0.28);  // rear hall
    }
    const isl = (LM.islands || []).find((r) => pip(f.x, f.z, r));
    if (isl) {
      const b = ringBB(isl);
      tree(S, b.x0 + 5, b.z0 + 6, 1.15, C.leafC); tree(S, b.x0 + 6, b.z1 - 7, 1.05, C.leafA);
      tree(S, b.x1 - 9, b.z1 - 5, 1.0, C.leafB);
    }
  }
  if ((f = F('tranBa'))) { const fr = frame(f, true, [0, 1]); fr.y = 0.6; dinh(P, 1); P.place(S, fr); }
  let hucLampHeads = null;                                            // GY02
  if (LM.theHuc && LM.theHuc.length > 1) {
    const A = LM.theHuc[0], B = LM.theHuc[LM.theHuc.length - 1];
    hucLampHeads = theHuc(S, A, B);
    // Đắc Nguyệt lâu grey-stone gate at the island end (bridge lands in its
    // arch), Đài Nghiên inkstone gate at the shore end
    const ux = (A[0] - B[0]), uz = (A[1] - B[1]), L = Math.hypot(ux, uz);
    stoneGate(P, 0.8); P.place(S, { x: B[0] - (ux / L) * 1.2, z: B[1] - (uz / L) * 1.2, y: 0.6, ry: Math.atan2(ux, uz) });
    daiNghien(P); P.place(S, { x: A[0] + (ux / L) * 9, z: A[1] + (uz / L) * 9, ry: Math.atan2(ux / L, uz / L) });
  }
  if ((f = F('thapBut'))) { thapBut(P); P.place(S, { x: f.x, z: f.z, ry: 0 }); addCol('thapBut', 16); }

  if ((f = F('church'))) { const fr = frame(f, false, [1, 0]); church(P, fr.W, fr.D); P.place(S, fr); addCol('church', 30); }
  if (false && (f = F('postOffice'))) { const fr = frame(f, true, [-1, 0]); postOffice(P, fr.W, fr.D); P.place(S, fr); y14RoofCap(S, T, fr, 'post'); addCol('postOffice', 18); } // PT01 (lead ruling 14): old stub suppressed — rebuilt by landmarks_x/pt01_buu_dien.js
  if ((f = F('hoaPhong'))) {
    hoaPhong(P, Math.min(f.len, f.wid)); P.place(S, { x: f.x, z: f.z, ry: Math.atan2(f.ux, f.uz) }); addCol('hoaPhong', 14);
    // PV06 fix 5: lake-side lotus pond apron. The footprint CANNOT move closer to the
    // water: t_0_0.json shows two 1.8 m footways (west lake-edge x≈71-74, east
    // promenade x≈78-81) filling every free strip around the tower. So the water is
    // brought to within ~3 m of the tower's west face (1900s sepia ref: tower at the
    // water edge with lotus). Pond spans z 272.9-288.2, x 75.3-78.8, clear of both
    // footways and the two cross-paths at z≈271 and z≈289.5.
    const Pw = new Parts();
    Pw.box(3.5, 0.06, 7.1, 77.05, 0.0, 276.45, 0x4a6a4a); // pond south basin (WATER_COL.lake)
    Pw.box(2.9, 0.06, 4.5, 76.75, 0.0, 282.25, 0x4a6a4a); // pond middle
    Pw.box(2.1, 0.06, 3.7, 76.35, 0.0, 286.35, 0x4a6a4a); // pond north arm
    Pw.box(0.3, 0.16, 15.9, 75.15, 0.0, 280.55, 0x9a9284); // west stone coping
    Pw.box(3.8, 0.16, 0.3, 76.9, 0.0, 272.75, 0x9a9284); // south coping
    for (const [lx, lz] of [[76.6, 275.5], [77.4, 278.5], [76.2, 281.5], [76.9, 284.5], [76.0, 287.2]])
      Pw.ico(0.3, lx, 0.07, lz, 0x4f7a3a, 1, 0.22, 1);    // lotus pads
    Pw.ico(0.09, 76.6, 0.16, 275.5, 0xd98aa0);             // lotus bloom
    Pw.place(S, { x: 0, y: 0, z: 0, ry: 0 });
  }
  if ((f = F('dongXuan'))) { const fr = frame(f, false, [-1, 0]); dongXuan(P, fr.W, fr.D); P.place(S, fr); addCol('dongXuan', 12); }
  if (false && (f = F('vanMieuMon'))) { const fr = frame(f, true, [1, 0]); vanMieuMon(P, fr.W, fr.D); P.place(S, fr); addCol('vanMieuMon', 10); } // PW04: replaced by landmarks_x/van_mieu_mon.js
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
  if (false && (f = F('tranQuoc'))) // PU09: 13-tier stand-in double-rendered the lmx tower; replaced by landmarks_x/tay_ho_pagoda.js
    { const fr = frame(f, false, [0, 1]); tranQuoc(P, fr.W, fr.D); P.place(S, fr); }
  if ((f = F('thapNuoc'))) { const R12 = Math.min(f.len, f.wid) / 2; thapNuoc(P, R12); y12Grounds(S, T, f.x, f.z, R12); P.place(S, { x: f.x, z: f.z, ry: 0 }); addCol('thapNuoc', 26); }
  if ((f = F('hoaLo'))) { const fr = frame(f, true, [0, 1]); hoaLo(P, fr.W, fr.D); P.place(S, fr); addCol('hoaLo', 6); }
  if ((f = F('cuaBac'))) { const fr = frame(f, true, [0, -1]); cuaBac(P, fr.W, fr.D); P.place(S, fr); }
  if ((f = F('nhaThoCuaBac'))) { const fr = frame(f, false, [0, 1]); cuaBacChurch(P, fr.W, fr.D); P.place(S, fr); addCol('nhaThoCuaBac', 14); }
  if ((f = F('hauLau'))) { const fr = frame(f, true, [0, 1]); hauLau(P, fr.W, fr.D); P.place(S, fr); addCol('hauLau', 10); }
  if ((f = F('kinhThien'))) { const fr = frame(f, true, [0, 1]); kinhThien(P, fr.W, fr.D); P.place(S, fr); addCol('kinhThien', 3); }
  if (false && (f = F('trangTienPlaza'))) { const fr = frame(f, true, [-1, 0]); trangTienPlaza(P, fr.W, fr.D); P.place(S, fr); y14RoofCap(S, T, fr, 'ttp'); addCol('trangTienPlaza', 26); } // PU07 (lead ruling): old stub suppressed — rebuilt by landmarks_x/pu07_trang_tien_plaza.js
  y14Garden(S, T); // Y14: Ly Thai To flower garden at POI anchor
  if ((f = F('quocHoi'))) { const fr = frame(f, true, [-1, 0]); quocHoi(P, fr.W, fr.D); P.place(S, fr); addCol('quocHoi', 46); } // PT04: 13-floor hall ~42 m + crown
  if ((f = F('bthcm'))) {
    const fr = frame(f, true, [1, 0]); bthcm(P, fr.W, fr.D, S); P.place(S, fr); addCol('bthcm', 22);
    // TR01: courtyard trees, world-transformed (rotateY(fr.ry) + translate).
    // WL11 x TR01 rebase merge: the 12-entry ring (original 6 kept/bumped + 6 new)
    // moved here from bthcm() in W/D-fraction form, so tree()'s onCarriageway
    // guard sees true world coords (old in-function emission used local coords).
    const bc = Math.cos(fr.ry), bs = Math.sin(fr.ry);
    for (const [lx, lz, s, hex] of [
      [-0.40, 0.30, 1.2, C.leafB], [0.40, 0.30, 1.2, C.leafC],
      [-0.40, 0.44, 1.0, C.leafC], [0.40, 0.44, 1.0, C.leafB],
      [-0.46, -0.30, 1.3, C.leafA], [0.46, -0.30, 1.3, C.leafA],
      [-0.46, 0.0, 1.35, C.leafA], [0.46, 0.0, 1.35, C.leafB],
      [-0.22, -0.44, 1.25, C.leafC], [0.22, -0.44, 1.25, C.leafC],
      [-0.30, 0.46, 1.1, C.leafB], [0.30, 0.46, 1.1, C.leafA]]) {
      const px = lx * fr.W, pz = lz * fr.D;
      tree(S, fr.x + px * bc + pz * bs, fr.z - px * bs + pz * bc, s, hex);
    }
  }
  if ((f = F('nhaSan'))) { const fr = frame(f, true, [0, 1]); nhaSan(P, fr.W, fr.D); P.place(S, fr); addCol('nhaSan', 9);
    // PW03 (tho33, WAVE 26): grounds — lake + stone ke + terrace + palm rows (+2 draws)
    const gnd = buildNhaSanGrounds(T); if (gnd && gnd.group) { gnd.group.position.set(fr.x, 0, fr.z); gnd.group.rotation.y = fr.ry; out.add(gnd.group); } }
  if ((f = F('lang'))) { flagpole(P); P.place(S, { x: f.x + 95, z: f.z, ry: Math.PI / 2 }); }
  // landmarks2.js models: [key, model, frontOnLongSide, front hint, collider height]
  for (const [k, fn, fl, hint, ch] of [
    // PU08: motCot dropped from the builder list (superseded by landmarks_x chua_mot_cot)
    ['khueVanCac', khueVanCac, true, [0, 1], 9], // KR48 v2: colH 8→9 (tháp ~8.7 m sau scale)
    ['doanMon', doanMon, true, [0, 1], 0],
    // HN05: gaHaNoi REMOVED — the old landmarks2 box (THAM_VAN 3/10) was
    // still built under the new landmarks_x ga_hanoi_station model. The new
    // build supersedes it (WAVE 11); MODELLED/iconHide keeps the OSM tile
    // stand-in suppressed either way (probe: iconHide=true on t_-3_0 h16).
    ['phuChuTich', phuChuTich, true, [1, 0], 16], ['quanThanh', quanThanh, false, [0, 1], 9],
    ['metropole', metropole, true, [-1, 0], 16], // WL14: baoTangLS REMOVED (HN05 pattern) - see forecourt block below
    ['dongHo', dongHo, true, [0, 1], 0], ['muaRoi', muaRoi, true, [-1, 0], 8]]) { // Y04
    if (!(f = F(k))) continue;
    const fr = frame(f, fl, hint);
    try { fn(P, fr.W, fr.D);
      // KR48 v2 (grader SỬA #1): scale đồng 1.10 quanh gốc footprint cho Khuê
      // Văn Các — tháp thật ~8.6 m, v1 7.9 m thiếu tỉ lệ; place sau nên an toàn
      if (k === 'khueVanCac') for (const [g] of P.list) g.scale(1.10, 1.10, 1.10);
      P.place(S, fr); } catch (e) { P.list = []; console.warn('osm_icons2', k, e && e.message); }
    if (ch) addCol(k, ch);
    if (k === 'metropole') y10Forecourt(S, T, fr); // WL14: baoTangLS forecourt re-placed on the NXM front below
  }
  // WL14 (WAVE 13): Bảo tàng Lịch sử Quốc gia grounds. The old landmarks2 box
  // (THAM_VAN baoTangLS 3/10: minimalist block, flat dark roof) was superseded
  // by the hand-modelled landmarks_x national_history_museum (same museum:
  // ochre L/U complex, terracotta hipped roof, white string course - hunt-a,
  // BACKLOG STRONG S14) yet play-v6 drew BOTH overlapping. HN05 pattern: drop
  // the box, keep 'baoTangLS' in MODELLED so the OSM stand-in stays hidden.
  // The shared y10 forecourt moves from the old west ring frame onto the NXM
  // front (META 758.8/496.3, ry 108 deg facing the primary road; mirror of
  // national_history_museum META - update together if WL16 moves it), plus a
  // lawn skirt and two large entrance trees for the THAM_VAN garden remark.
  // All geometry goes into bucket S: +0 draw calls. Removing the box also
  // drops its 16 m ring collider; the NXM META collider remains, so collision
  // strictly loosens and no new road blocking is introduced (forecourt + lawn
  // are flat, collider-free; the service road inside the old ring gains head-
  // room, the primary road keeps >= ~1.5 m edge clearance from the flat lawn).
  if ((f = F('baoTangLS'))) {
    const fr = frame(f, true, [-1, 0]);
    const NX = { x: 758.8, z: 496.3, ry: 1.885, W: fr.W, D: fr.D };
    y10Forecourt(S, T, NX);
    const D2 = NX.D / 2;
    const put = (g, hex) => { g.rotateY(NX.ry); g.translate(NX.x, 0, NX.z); S.add(g, hex); g.dispose(); };
    const lawn = new T.BoxGeometry(NX.W, 0.07, 18); // flat skirt, no collider
    lawn.translate(0, 0.035, D2 + 6); put(lawn, C.grass);
    for (const s of [-1, 1]) { // big entrance trees flanking the path
      const tx = s * 6.5, tz = D2 + 12;
      const tr = new T.CylinderGeometry(0.32, 0.55, 6.8, 6);
      tr.translate(tx, 3.4, tz); put(tr, C.trunk);
      for (const [dx, dy, dz, r] of [[0, 7.6, 0, 3.3], [2.3, 6.6, 1.1, 2.5], [-2.1, 6.9, -1.2, 2.3]]) {
        const b = new T.IcosahedronGeometry(r, 1);
        b.scale(1.2, 0.8, 1.2); b.translate(tx + dx, dy, tz + dz);
        put(b, s > 0 ? C.leafB : C.leafA);
      }
    }
  }
  // Khuê Văn Các temple-grounds set (PW05 repair, THAM_VAN 4/10): paved court,
  // brick wall stubs with a path gap, stone lanterns, and LARGE broad-canopy
  // old trees surrounding the pavilion (replaces the round topiary balls —
  // real photos show mature shade trees towering over the low building).
  if ((f = F('khueVanCac'))) {
    const fr = frame(f, true, [0, 1]);
    const Q = new Parts();
    Q.box(24, 0.12, 24, 0, -0.06, 0, 0xb8b2a4);                  // paved court
    Q.box(5, 0.14, 24, 0, -0.02, 0, 0xcac4b4);                   // path strip
    for (const s of [-1, 1]) {                                   // brick wall stubs
      Q.box(10, 2.2, 0.7, s * 10, 0, 11, 0x8a6a52);
      Q.box(10.4, 0.3, 0.9, s * 10, 2.2, 11, 0x6f5642);
    }
    for (const s of [-1, 1]) {                                   // stone lanterns
      Q.box(0.5, 0.9, 0.5, s * 4, 0, 7, 0x9a9488);
      Q.box(0.85, 0.28, 0.85, s * 4, 0.9, 7, 0x847e72);
      Q.hip(0.95, 0.95, 0.4, s * 4, 1.18, 7, 0x847e72);
    }
    Q.place(S, fr);
    const rx = fr.fz, rz = -fr.fx;                               // right vector
    const put = (t, u, s, hex) =>
      tree(S, fr.x + fr.fx * t + rx * u, fr.z + fr.fz * t + rz * u, s, hex);
    // corner old trees (upgraded from 1.3 → 2.0: broad canopy, tall trunk)
    for (const [t, u] of [[14, 10], [14, -10], [-14, 10], [-14, -10]])
      put(t, u, 2.0, C.leafA);
    // inner-court trees flanking the pavilion (replace the topiary balls)
    for (const [t, u] of [[11, 9], [11, -9], [-11, 9], [-11, -9]])
      put(t, u, 1.7, C.leafB);
    // outer belt (tree() skips anything on the carriageway — TR01 guard)
    for (const [t, u] of [[18, 15], [18, -15], [-18, 15], [-18, -15]])
      put(t, u, 1.9, C.leafC);
  }
  // Q05: facade on the LONG side facing NNE (0.27,-0.96) toward the Tràng Tiền
  // polyline it fronts (was: 41 m facade west, 80 m blank flank to the street)
  if ((f = F('opera'))) { const fr = frame(f, true, [0, -1]); opera(P, fr.W, fr.D); P.place(S, fr); addCol('opera', 20);  y10Forecourt(S, T, fr); }


  const G = new Bkt();
  if (LM.longBien && LM.longBien.length > 1 && opt.deckY && opt.isWater)
    longBien(G, S, LM.longBien, opt.deckY, opt.isWater, colliders);
    cv03Park(S, T); // CV03: Ba Mau park rim (land side; Z11 owns the water side)

  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02, side: T.DoubleSide });
  const m = S.mesh(mat);
  if (m) out.add(m);
  const steel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.35 });
  const gm = G.mesh(steel);
  if (gm) out.add(gm);
  // HF06: night glow for the modelled landmarks (emissive merged meshes,
  // +2 draw calls; night.js driveNight owns the intensity - no real-time lights)
  try {
    const fo = F('opera'), ft = F('thapRua'), fc = F('cotCo'), fk = F('khueVanCac');
    const fth = ft ? (() => { const r = frame(ft, true, [0, 1]); r.y = 0.6; return r; })() : null;
    const ng = buildNightGlow(T, LM, opt, {
      opera: fo ? frame(fo, true, [0, -1]) : null,
      thapRua: fth,
      cotCo: fc ? { x: fc.x, z: fc.z, ry: Math.atan2(fc.ux, fc.uz), W: Math.min(fc.len, fc.wid) } : null,
      // GG03: same frame the landmarks2.js khueVanCac builder uses (loop entry
      // ['khueVanCac', khueVanCac, true, [0, 1]]), so the glow dims match the model
      khueVanCac: fk ? frame(fk, true, [0, 1]) : null,
      // GY02 (WAVE 71): warm heads of the two single lamp posts at the shore-end
      // foot of Cầu Thê Húc (absolute world centres, or null when no bridge)
      huc: hucLampHeads,
    });
    if (ng) out.add(ng);
  } catch (e) { console.warn('[lm] HF06 night glow skipped:', e && e.message); }
  // Y07 test marker (no renderable children): grounds sites built
  const y07 = new T.Group();
  y07.name = 'y07-grounds';
  y07.userData = { sites: ['quanThanh', 'tranQuoc'] };
  out.add(y07);
  return out;
}
