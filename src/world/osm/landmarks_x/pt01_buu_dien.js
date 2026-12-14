// pt01_buu_dien.js — PT01 (WAVE 22, consultation fix): Bưu điện Hà Nội rebuild.
// Replaces the old landmarks.js postOffice() stub (ochre 3-storey arched block +
// brick-ish tower, no clock) with the real building read off the task photos
// (stock/thamkhao/toa-nha-trung-tam-buu-dien-ha-noi/2.jpg + 3.jpg) and the OSM
// footprint ring (assets/osm/landmarks.json items.postOffice, fitRect
// 112.49 m x 40.73 m, centre (129.168, 253.595), front faces WEST — documented
// in landmarks_x/post_office_front.js header):
//   SỬA-1 model/size/floors/plan: long 4-level cream-white colonial range
//     (rusticated ground + 3 upper floors, 14.4 m to cornice) on the real
//     112.5 x 40.7 m footprint; regular rectangular bay rhythm (3.75 m) with
//     white frames + sills instead of the old arch+shutter bays; central bay =
//     dark screen wall with vertical fins (the photo's perforated centre);
//     roofline sign band on the parapet (blank — no brand lettering).
//   SỬA-2 big clock: central square clock tower (shaft 7.6 sq to 23.6 m, clock
//     stage with BLACK dial + white ticks/hands on all FOUR faces at 26.2 m,
//     clerestory cap + needle mast to 36.3 m) — clock on the roof centre line.
//   SỬA-3 windows/walls: white plaster walls (0xefe9da), grey rusticated base,
//     string courses at every floor, rectangular recessed glass, grey glass
//     0x2c3440 — matching photo 3's pale stone, not the old ochre.
//   SỬA-4 garden: forecourt re-laid on the facade strip (world x 106.3..108.8 /
//     local z 20.4..22.9, between the post_office_front.js plaza band and the
//     facade): central granite axis walk to the portico steps, 4 parterre beds
//     (soil + hedge rims + flower masses) and 4 pit trees symmetric about the
//     axis. The street tree row itself is scenery.js treeLines() — out of
//     contract to re-lay, left untouched (no duplication with it or with the
//     existing planters/benches/lamps of the forecourt module).
// SUPPRESSION of the old model (lead ruling 14 — RATIFIED landmarks.js exception,
// same approval as hunt-a/PT03, precedent HN05/WL14): the single postOffice call
// site in osm/landmarks.js (:1733) is gated `if (false && ...)` by this patch, so
// the old stub model / roof cap / collider no longer build, while the footprint
// ring keeps feeding lmAllRings / lmGrid / ZN00 landmark-yard suppression under
// the NEW building. Patch = this module + ONE osm/index.js registry line + the
// ONE-line landmarks.js gate (3 files, the sanctioned exception). The earlier
// globalThis.fetch-rename variant is WITHDRAWN per the same ruling.
// Self-registers into landmarks_x ENTRIES (the ONE osm/index.js line imports
// this file; buildAllLandmarkX then loads it by id like any landed landmark).
// GA07 (WAVE 66, 12/12) THAM_VAN 304-314 fixes: clock frame light gray + BLACK
//   dial w/ white ticks (photos toa-nha-2.jpg, frontage-0-km-stel/2.jpg; MO_TA 05
//   red-orange frame NOT seen in photos), arched heads over upper bays + pilasters
//   + ground-floor loggia column row (thamkhao .../TK3 arcade), gold parapet
//   lettering canvas 'BƯU ĐIỆN HÀ NỘI' (#D4A830) = +1 draw. C.blue now unused.
// GZ14 (WAVE 85, tham van v10 line 14 — 4/10 rework, photos frontage-0-km-stel/
//   2.jpg + GA/05 + GA/076 + play-v10 lm-03): blue 'VNPT HA NOI' canvas
//   lettering + logo disc on the parapet LEFT of the tower (photos 2.jpg/076;
//   MO_TA 05 gold 'BUU DIEN HA NOI' = older era, superseded per reviewer),
//   walls 0xf5f1e4 brighter off-white, 2x2 paned blue-framed windows in every
//   bay (grid chia ô, SUA-4), white lattice rows on the centre screen, clock
//   tower string courses + overhang cornice + stepped cap (SUA-3), denser
//   4-sphere tree crowns (SUA-5). +0 draws — same merged mesh + sign plane.
// Contract: landmarks_x/index.js — META + build(THREE, o) -> {group, tris};
// every primitive merged into ONE vertex-coloured mesh (one draw call);
// build never throws; all geometry literal (NaN-safe).

export const META = {
  id: 'pt01_buu_dien',
  name: 'Bưu điện Hà Nội',
  x: 129.168,
  z: 253.595,
  ry: -1.6108,        // local +Z (front) -> world west, same yaw as the old frame() call
  width: 113.3,       // 112.49 ring long axis + margin
  depth: 41.6,        // 40.73 ring short axis + margin
  height: 37.0,       // needle mast tip
  colH: 16,           // body+parapet; tower/clock sit above the collider box
};

// ---------- side effect: ENTRIES self-registration ----------
import { ENTRIES } from './index.js';
try { if (!ENTRIES.includes(META.id)) ENTRIES.push(META.id); } catch (e) { /* registry shape changed */ }
if (typeof window !== 'undefined') window.__pt01 = window.__pt01 || { v: 2, suppressedBy: 'landmarks.js:1733 if(false) (lead ruling 14)' };

// ---------- vertex-colour bucket (merges every primitive into one mesh) ----------
let T = null;
class Bkt {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.uv = []; this.idx = []; this.v = 0; }
  add(geo, hex) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, ix = geo.index;
    const [r, g, b] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2));
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(r, g, b);
      this.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getX(i) : 0);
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

const C = {
  wall: 0xf5f1e4, trim: 0xf8f5ec, base: 0x9a9488, rust: 0x8d8578, glass: 0x2a3d55,
  brown: 0x6b4a2e, brd: 0x3a2a1c, dark: 0x232830, stone: 0x9a958c, soil: 0x4a3628,
  hedge: 0x46703a, leaf: 0x4f7a3a, leaf2: 0x426832, trunk: 0x7a5a3a, clock: 0x101216,
  white: 0xf4f2ea, mast: 0x9a9a94, blue: 0x2b4d8c, vblue: 0x2255aa,
  // GA07 (WAVE 66): clock frame light gray + BLACK dial (photos toa-nha-2.jpg,
  // frontage-0-km-stel/2.jpg); gold sign per MO_TA 05.jpg
  cframe: 0xd9d7cd, gold: 0xd4a830,
  flow: [0xd94f4f, 0xe8c547, 0xe08fb0],
};

export function build(THREE, o) {
  try {
    T = THREE;
    const B = new Bkt();
    const bx = (w, h, d, x, yb, z, c, ry = 0) => { const g = new T.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, yb + h / 2, z); B.add(g, c); };
    const cyl = (r, h, x, yb, z, c, seg = 8) => { const g = new T.CylinderGeometry(r, r, h, seg); g.translate(x, yb + h / 2, z); B.add(g, c); };
    const sph = (r, x, y, z, c) => { const g = new T.SphereGeometry(r, 7, 5); g.translate(x, y, z); B.add(g, c); };
    const W = 112.5, D = 40.7, GH = 4.2, FH = 3.4, NF = 3, TOP = GH + NF * FH; // 14.4
    const FZ = D / 2;
    // body + rusticated base + string courses + cornice/parapet/sign band
    bx(W, TOP, D, 0, 0, 0, C.wall);
    bx(W + 0.24, 1.0, D + 0.24, 0, 0, 0, C.rust);
    for (const y of [GH, GH + FH, GH + 2 * FH]) bx(W + 0.34, 0.26, D + 0.34, 0, y - 0.13, 0, C.trim);
    bx(W - 0.5, 0.2, D - 0.5, 0, TOP + 0.02, 0, C.rust);           // roof slab
    bx(W + 0.9, 0.55, D + 0.9, 0, TOP, 0, C.trim);                 // main cornice
    bx(W + 0.2, 1.1, D + 0.2, 0, TOP + 0.55, 0, C.wall);           // parapet
    bx(W + 0.4, 0.18, D + 0.4, 0, TOP + 1.65, 0, C.trim);          // parapet cap
    bx(26, 1.0, 0.16, -19, TOP + 0.75, FZ + 0.14, C.white);        // sign band left of tower (photos 2.jpg/076)
    // GA07 SỬA-4: gold raised lettering on the parapet (MO_TA 05: 'BƯU ĐIỆN HÀ NỘI' #D4A830)
    let signMesh = null;
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = 1024; cv.height = 96;
      const g2 = cv.getContext('2d');
      g2.clearRect(0, 0, 1024, 96);
      g2.font = 'bold 64px sans-serif';
      g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.fillStyle = '#005baa';                                    // GZ14 SUA-1: blue VNPT lettering
      g2.fillText('VNPT HÀ NỘI', 560, 50);
      g2.beginPath(); g2.arc(150, 48, 34, 0, Math.PI * 2); g2.fill(); // logo disc left of text
      g2.strokeStyle = '#f4f2ea'; g2.lineWidth = 7;
      g2.beginPath(); g2.arc(150, 48, 20, -0.6, 2.2); g2.stroke();   // white swirl (VNPT mark)
      g2.beginPath(); g2.arc(150, 48, 9, 2.0, 4.6); g2.stroke();
      const tx = new T.CanvasTexture(cv);
      const sm = new T.MeshBasicMaterial({ map: tx, transparent: true });
      signMesh = new T.Mesh(new T.PlaneGeometry(24, 1.6), sm);
      signMesh.position.set(-19, TOP + 1.05, FZ + 0.26);
      signMesh.name = 'pt01-sign';
    }
    // rectangular bay rhythm on front/back + sides, 3 upper floors + ground row
    const bay = (x, y0, zf, dir) => {
      bx(1.7, 2.3, 0.1, x, y0, zf + dir * 0.05, C.trim);
      bx(1.5, 2.1, 0.07, x, y0 + 0.1, zf + dir * 0.09, C.vblue);   // GZ14 SUA-4 blue frame
      for (const ox of [-0.36, 0.36]) for (const oy of [-0.5, 0.5]) // 2x2 panes = grid
        bx(0.62, 0.92, 0.06, x + ox, y0 + 0.69 + oy, zf + dir * 0.13, C.glass);
      bx(1.9, 0.14, 0.18, x, y0 - 0.12, zf + dir * 0.12, C.trim);
    };
    const bayX = (z, y0, xf, dir) => {
      bx(0.1, 2.3, 1.7, xf + dir * 0.05, y0, z, C.trim);
      bx(0.07, 2.1, 1.5, xf + dir * 0.09, y0 + 0.1, z, C.vblue);
      for (const oz of [-0.36, 0.36]) for (const oy of [-0.5, 0.5])
        bx(0.06, 0.92, 0.62, xf + dir * 0.13, y0 + 0.69 + oy, z + oz, C.glass);
      bx(0.18, 0.14, 1.9, xf + dir * 0.12, y0 - 0.12, z, C.trim);
    };
    const nb = 30, ns = 10;
    for (let i = 0; i < nb; i++) {
      const x = -W / 2 + (i + 0.5) * (W / nb);
      if (Math.abs(x) < 8.2) continue;                             // central screen bay
      for (let f = 0; f < NF; f++) { const y0 = GH + f * FH + 0.6; bay(x, y0, FZ, 1); bay(x, y0, -FZ, -1); }
      bx(1.5, 1.9, 0.1, x, 1.3, FZ + 0.05, C.trim);                // ground-floor row
      bx(1.2, 1.6, 0.08, x, 1.45, FZ + 0.1, C.glass);
      bx(1.5, 1.9, 0.1, x, 1.3, -FZ - 0.05, C.trim);
      bx(1.2, 1.6, 0.08, x, 1.45, -FZ - 0.1, C.glass);
    }
    for (let i = 0; i < ns; i++) {
      const z = -D / 2 + (i + 0.5) * (D / ns);
      for (let f = 0; f < NF; f++) { const y0 = GH + f * FH + 0.6; bayX(z, y0, W / 2, 1); bayX(z, y0, -W / 2, -1); }
      bx(0.1, 1.9, 1.5, W / 2 + 0.05, 1.3, z, C.trim);
      bx(0.1, 1.9, 1.5, -W / 2 - 0.05, 1.3, z, C.trim);
    }
    // GA07 SỬA-1/SỬA-4: arched heads over every upper bay + pilasters between
    // bays + ground-floor loggia column row on the street face (TK3 arcade).
    const arch = (x, y, z, dir) => {
      const g = new T.CylinderGeometry(0.85, 0.85, 0.12, 10, 1, false, Math.PI / 2, Math.PI);
      g.rotateX(Math.PI / 2);
      g.translate(x, y, z + dir * 0.05);
      B.add(g, C.trim);
    };
    const archX = (z, y, x, dir) => {
      const g = new T.CylinderGeometry(0.85, 0.85, 0.12, 10, 1, false, 0, Math.PI);
      g.rotateZ(Math.PI / 2);
      g.translate(x + dir * 0.05, y, z);
      B.add(g, C.trim);
    };
    for (let i = 0; i < nb; i++) {
      const x = -W / 2 + (i + 0.5) * (W / nb);
      if (Math.abs(x) < 8.2) continue;
      for (let f = 0; f < NF; f++) {
        const ya = GH + f * FH + 0.6 + 2.3;
        arch(x, ya, FZ, 1); arch(x, ya, -FZ, -1);
      }
    }
    for (let i = 0; i < ns; i++) {
      const z = -D / 2 + (i + 0.5) * (D / ns);
      for (let f = 0; f < NF; f++) { const ya = GH + f * FH + 0.6 + 2.3; archX(z, ya, W / 2, 1); archX(z, ya, -W / 2, -1); }
    }
    for (let i = 0; i <= nb; i++) {
      const x = -W / 2 + i * (W / nb);
      if (Math.abs(x) < 8.2) continue;
      bx(0.45, TOP - GH, 0.16, x, GH, FZ + 0.08, C.trim);
      bx(0.45, TOP - GH, 0.16, x, GH, -FZ - 0.08, C.trim);
    }
    for (let i = 0; i <= ns; i++) {
      const z = -D / 2 + i * (D / ns);
      bx(0.16, TOP - GH, 0.45, W / 2 + 0.08, GH, z, C.trim);
      bx(0.16, TOP - GH, 0.45, -W / 2 - 0.08, GH, z, C.trim);
    }
    for (let i = 0; i < nb; i += 2) {
      const x = -W / 2 + (i + 0.5) * (W / nb);
      if (Math.abs(x) < 8.2) continue;
      bx(0.62, 0.18, 0.62, x, 0, FZ + 0.5, C.base);
      cyl(0.26, 3.4, x, 0.18, FZ + 0.5, C.trim, 8);
      bx(0.7, 0.25, 0.7, x, 3.58, FZ + 0.5, C.trim);
    }
    bx(W - 4, 0.5, 0.34, 0, 3.83, FZ + 0.5, C.trim);
    // central screen wall with vertical fins (photo 3 perforated centre bay)
    bx(15.6, 9.6, 0.12, 0, GH, FZ + 0.04, C.dark);
    for (let k = -3; k <= 3; k++) bx(0.35, 9.6, 0.24, k * 2.2, GH, FZ + 0.14, C.trim);
    for (let k = 1; k <= 4; k++) bx(15.6, 0.22, 0.24, 0, GH + k * 1.92, FZ + 0.14, C.trim); // GZ14: lattice rows (photo 2.jpg)
    // entrance portico: podium + treads + square columns + lintel + brown portal
    bx(11, 0.9, 1.6, 0, 0, FZ + 0.8, C.base);
    bx(9.0, 0.3, 0.45, 0, 0.6, FZ + 1.82, C.stone);
    bx(9.6, 0.3, 0.45, 0, 0.3, FZ + 2.27, C.stone);
    for (const cx of [-4.6, -1.6, 1.6, 4.6]) bx(0.7, 3.1, 0.7, cx, 0.9, FZ + 0.8, C.trim);
    bx(11, 0.7, 1.3, 0, 4.0, FZ + 0.8, C.trim);
    bx(6.4, 0.9, 0.5, 0, 4.7, FZ + 0.3, C.trim);                   // balcony slab over portal
    bx(5.4, 2.9, 0.12, 0, 0.9, FZ + 0.06, C.brd);
    bx(2.2, 2.5, 0.1, 0, 0.9, FZ + 0.13, C.brown);
    for (const px of [-3.0, 3.0]) bx(0.6, 2.9, 0.18, px, 0.9, FZ + 0.1, C.brown);
    // central clock tower: shaft -> clock stage (4 black dials) -> clerestory -> mast
    const TY = TOP;
    bx(7.6, 9.2, 7.6, 0, TY, 0, C.wall);
    bx(8.0, 0.22, 8.0, 0, TY + 3.0, 0, C.trim);                    // GZ14 SUA-3 string courses
    bx(8.0, 0.22, 8.0, 0, TY + 6.1, 0, C.trim);
    bx(8.2, 0.3, 8.2, 0, TY + 9.2, 0, C.trim);
    bx(9.0, 4.6, 9.0, 0, TY + 9.5, 0, C.wall);
    bx(10.2, 0.24, 10.2, 0, TY + 13.86, 0, C.trim);                // GZ14 overhang cornice
    bx(9.6, 0.3, 9.6, 0, TY + 14.1, 0, C.trim);
    const CY = TY + 11.8;                                          // dial centre height
    const face = (a) => {
      const put = (w, h, d, lx, ly, lz, c, rz = 0) => {
        const g = new T.BoxGeometry(w, h, d);
        if (rz) g.rotateZ(rz);
        g.translate(lx, CY + ly, lz);
        g.rotateY(a);
        B.add(g, c);
      };
      put(4.5, 4.5, 0.16, 0, 0, 4.52, C.cframe);                   // GA07: light-gray frame (photos)
      put(3.8, 3.8, 0.12, 0, 0, 4.62, C.clock);                    // GA07: BLACK dial (toa-nha-2.jpg)
      for (let k = 0; k < 12; k++) { const an = (k * Math.PI) / 6; put(0.1, 0.34, 0.06, Math.sin(an) * 1.32, Math.cos(an) * 1.32, 4.7, C.white, -an); }
      put(0.14, 1.1, 0.06, 0, 0.45, 4.74, C.white, 1.047);         // hour hand ~10
      put(0.12, 1.6, 0.06, 0, 0.7, 4.76, C.white, -1.047);         // minute hand ~2
    };
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) face(a);
    bx(6.4, 1.5, 6.4, 0, TY + 14.4, 0, C.wall);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(0.5, 1.5, 0.5, sx * 2.9, TY + 14.4, sz * 2.9, C.trim);
    bx(5.4, 0.35, 5.4, 0, TY + 15.9, 0, C.trim);
    bx(4.2, 0.5, 4.2, 0, TY + 16.25, 0, C.wall);                   // GZ14 SUA-3 stepped cap
    bx(3.0, 0.5, 3.0, 0, TY + 16.75, 0, C.trim);
    bx(1.8, 0.5, 1.8, 0, TY + 17.25, 0, C.wall);
    cyl(0.07, 4.6, 0, TY + 17.75, 0, C.mast, 6);
    // SỬA-4 forecourt garden: axis walk + parterre beds + pit trees
    bx(3.6, 0.06, 2.1, 0, 0.02, FZ + 3.4, C.stone);
    for (const sx of [-1, 1]) for (const bc of [15.5, 27.5]) {
      const cx = sx * bc;
      bx(9.6, 0.16, 1.7, cx, 0.06, FZ + 1.9, C.soil);
      bx(10, 0.5, 0.28, cx, 0, FZ + 1.0, C.hedge);
      bx(10, 0.5, 0.28, cx, 0, FZ + 2.8, C.hedge);
      bx(0.28, 0.5, 1.7, cx - 4.86, 0, FZ + 1.9, C.hedge);
      bx(0.28, 0.5, 1.7, cx + 4.86, 0, FZ + 1.9, C.hedge);
      for (let k = 0; k < 6; k++) bx(0.7, 0.22, 0.5, cx - 4 + k * 1.6, 0.2, FZ + 1.9, C.flow[k % 3]);
    }
    // KR36 SUA-A: 4 pit trees, 4 distinct crown shapes (scout: simple identical crowns).
    // k0 dense multi-sphere (kept), k1 tall tiered cone, k2 flat umbrella crown,
    // k3 asymmetric two-storey cluster. Same merged mesh -> +0 draws.
    const flat = (r, sy, x, y, z, c) => { const g = new T.SphereGeometry(r, 8, 5); g.scale(1, sy, 1); g.translate(x, y, z); B.add(g, c); };
    const cone = (rBot, rTop, h, x, yb, z, c) => { const g = new T.CylinderGeometry(rTop, rBot, h, 7); g.translate(x, yb + h / 2, z); B.add(g, c); };
    [-21.5, -9, 9, 21.5].forEach((tx, k) => {
      bx(1.5, 0.1, 1.5, tx, 0.02, FZ + 1.9, C.soil);
      if (k === 0) {                                                // dense multi-sphere
        cyl(0.2, 2.6, tx, 0.1, FZ + 1.9, C.trunk, 7);
        sph(1.9, tx, 3.9, FZ + 1.9, C.leaf);
        sph(1.45, tx + 0.9, 4.5, FZ + 1.5, C.leaf2);
        sph(1.35, tx - 0.9, 4.6, FZ + 2.3, C.leaf);
        sph(1.15, tx + 0.2, 5.4, FZ + 1.8, C.leaf2);
      } else if (k === 1) {                                         // tall tiered cone
        cyl(0.22, 3.4, tx, 0.1, FZ + 1.9, C.trunk, 7);
        cone(2.2, 1.5, 2.6, tx, 3.2, FZ + 1.9, C.leaf2);
        cone(1.6, 0.6, 2.2, tx, 5.4, FZ + 1.9, C.leaf);
        cone(0.9, 0.12, 1.6, tx, 7.2, FZ + 1.9, C.leaf2);
      } else if (k === 2) {                                         // flat umbrella crown
        cyl(0.24, 3.1, tx, 0.1, FZ + 1.9, C.trunk, 7);
        flat(2.7, 0.42, tx, 4.3, FZ + 1.9, C.leaf);
        flat(2.0, 0.40, tx + 1.2, 4.9, FZ + 1.5, C.leaf2);
        flat(1.7, 0.40, tx - 1.1, 5.0, FZ + 2.3, C.leaf);
      } else {                                                      // asymmetric cluster
        cyl(0.2, 2.2, tx, 0.1, FZ + 1.9, C.trunk, 7);
        sph(1.5, tx - 0.5, 3.4, FZ + 1.9, C.leaf2);
        sph(1.2, tx + 0.7, 4.4, FZ + 2.2, C.leaf);
        sph(0.95, tx - 0.2, 5.2, FZ + 1.6, C.leaf2);
        sph(0.7, tx + 0.4, 5.8, FZ + 2.0, C.leaf);
      }
    });
    // KR36 SUA-B: perimeter footway system (scout: missing surrounding sidewalks).
    // East/back run 4.0 m + north-end run 3.5 m, raised top 0.14 (precedent
    // post_office_front raised walk 0.15), curb rims + expansion joints.
    // South end = road-to-wall (tile t_0_0 service hw2 touches footprint edge);
    // front = post_office_front.js plaza band (different module, untouched).
    const SWB = 4.0, SWN = 3.5;
    bx(W + 2 * SWB, 0.14, SWB, 0, 0, -FZ - SWB / 2, C.stone);      // east/back run
    bx(SWN, 0.14, D, W / 2 + SWN / 2, 0, 0, C.stone);              // north-end run
    bx(W + 2 * SWB, 0.22, 0.24, 0, 0, -FZ - SWB + 0.12, C.trim);   // curb outer back
    bx(W, 0.22, 0.24, 0, 0, -FZ - 0.12, C.trim);                   // curb inner back
    bx(0.24, 0.22, D, W / 2 + SWN - 0.12, 0, 0, C.trim);           // curb outer north
    for (let k = 0; k < 14; k++) bx(0.12, 0.16, SWB - 0.3, -W / 2 - SWB + 1.5 + k * (W + 2 * SWB - 3) / 13, 0, -FZ - SWB / 2, C.trim);
    for (let k = 0; k < 5; k++) bx(SWN - 0.3, 0.16, 0.12, W / 2 + SWN / 2, 0, -D / 2 + 2 + k * (D - 4) / 4, C.trim);
    bx(46, 0.10, 1.6, 0, 0, FZ + 3.8, C.stone);                    // forecourt cross apron
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
    const mesh = B.mesh(mat);
    if (!mesh) return null;
    mesh.name = 'pt01-buu-dien';
    const group = new T.Group();
    group.name = 'pt01-buu-dien';
    group.add(mesh);
    if (signMesh) group.add(signMesh); // GA07: +1 draw (canvas lettering)
    if (typeof window !== 'undefined' && window.__pt01) window.__pt01.built = { tris: B.idx.length / 3, verts: B.v };
    return { group, tris: B.idx.length / 3 };
  } catch (e) {
    return null; // contract: never throws
  }
}