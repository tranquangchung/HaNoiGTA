// pu07_trang_tien_plaza.js — PU07 (WAVE 23, consultation fix): Tràng Tiền Plaza rebuild.
// Replaces the old landmarks.js trangTienPlaza() stub with the real building read
// off the task photos (stock/thamkhao/trang-tien-plaza/1.jpg street corner view,
// 2.jpg + 3.jpg interior through the glass) and the OSM footprint ring
// (assets/osm/landmarks.json items.trangTienPlaza, fitRect 116.71 m x 35.07 m,
// centre (88.49, 445.43), front faces WEST-NW — frame(f, true, [-1,0]) ry=-1.7745):
//   SỬA-1 4-5 tầng Pháp cổ: FIVE storeys — 5.2 m arched ground arcade + 4 upper
//     floors x 3.9 m (top 20.8 m) on the real 116.7 x 35.1 m footprint, white
//     cornice + parapet with scroll brackets, string course at every floor.
//   SỬA-2 mái vòm + cột trụ + ban công: central projecting pavilion with stepped
//     scroll parapet, cream drum and DARK dome + finial (photo 1 corner crown);
//     pilaster rhythm on ground + upper floors; balcony slab + railing band over
//     the pavilion portal.
//   SỬA-3 kính lớn + đá sáng: light cream plaster (0xe8e0cf) + white trim instead
//     of the old dark walls; tall green-tinted glass bays (0x3d5a52) in white
//     frames with sills; ground floor = arched openings with glass behind.
//   SỬA-4 biển hiệu + cửa hàng + nội thất nhìn từ ngoài: coloured shop-sign bands
//     over the arcade lintels, blank white fascia on the pavilion (no brand
//     lettering), and an interior read through the ground glass: floor slab,
//     column rows and display racks.
//   SỬA-5 tỉ lệ đồ sộ: 116.7 m long range, 20.8 m eaves, dome crown to ~30.5 m.
// SUPPRESSION of the old model (lead ruling — SAME single-line exception as PT01
// ruling 14, precedent HN05/WL14): the trangTienPlaza call site in
// osm/landmarks.js (:1755 on fixed v9) is gated `if (false && ...)` by this
// patch, so the old stub model / roof cap / collider no longer build, while the
// footprint ring keeps feeding lmAllRings / lmGrid / ZN00 landmark-yard
// suppression under the NEW building. Patch = this module + ONE osm/index.js
// registry line + the ONE-line landmarks.js gate (3 files, sanctioned exception).
// The earlier globalThis.fetch-rename variant is WITHDRAWN per the same ruling.
// Self-registers into landmarks_x ENTRIES (the ONE osm/index.js line imports
// this file; buildAllLandmarkX then loads it by id like any landed landmark).
// Contract: landmarks_x/index.js — META + build(THREE, o) -> {group, tris};
// every primitive merged into ONE vertex-coloured mesh (one draw call);
// build never throws; all geometry literal (NaN-safe).

export const META = {
  id: 'pu07_trang_tien_plaza',
  name: 'Tràng Tiền Plaza',
  x: 88.49,
  z: 445.427,
  ry: -1.7745,        // local +Z (front) -> world WNW, same yaw as the old frame() call
  width: 117.3,       // 116.71 ring long axis + margin
  depth: 36.1,        // 35.07 ring short axis + margin (pavilion projects 1.8 front)
  height: 30.5,       // dome finial tip
  colH: 21,           // eaves + parapet; pavilion/dome above the collider box
};

// ---------- side effect: ENTRIES self-registration ----------
import { ENTRIES } from './index.js';
try { if (!ENTRIES.includes(META.id)) ENTRIES.push(META.id); } catch (e) { /* registry shape changed */ }
if (typeof window !== 'undefined') window.__pu07 = window.__pu07 || { v: 2, suppressedBy: 'landmarks.js trangTienPlaza gate if(false) (lead ruling)' };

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
  wall: 0xe8e0cf, trim: 0xf6f2e8, stone: 0xcfc6b2, glass: 0x3d5a52, glassd: 0x22302c,
  dome: 0x2f3a40, dark: 0x2a2f33, ifloor: 0xd8d2c6, trunk: 0x7a5a3a,
  signs: [0x7a4a3a, 0x3a5a7a, 0x6a7a3a, 0x8a6a2a],
  // KR37 (12/12): SAI-2/SAI-3 — vung kien sau hien hang sang (anh that: vung
  // kien trang sang #D9CFBA, cua toi toi, ban che trang), mai dat xam mansard
  // #4A4E52 + chu hieu vang #C8A24A (thamkhao trang-tien/1.jpg, /3.jpg).
  archIn: 0xd9cfba, mansard: 0x4a4e52, gold: 0xc8a24a, canopy: 0xf2efe6,
};

export function build(THREE, o) {
  try {
    T = THREE;
    const B = new Bkt();
    const bx = (w, h, d, x, yb, z, c, ry = 0) => { const g = new T.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, yb + h / 2, z); B.add(g, c); };
    const cyl = (r, h, x, yb, z, c, seg = 10) => { const g = new T.CylinderGeometry(r, r, h, seg); g.translate(x, yb + h / 2, z); B.add(g, c); };
    const sph = (r, x, y, z, c) => { const g = new T.SphereGeometry(r, 10, 7); g.translate(x, y, z); B.add(g, c); };
    const W = 116.7, D = 35.1, GF = 5.2, UF = 3.9, NF = 4, TOP = GF + NF * UF; // 20.8
    const FZ = D / 2;
    // body, plinth, string courses, cornice, parapet + scroll brackets
    bx(W, TOP, D, 0, 0, 0, C.wall);
    bx(W + 0.3, 0.9, D + 0.3, 0, 0, 0, C.stone);
    for (let f = 0; f <= NF; f++) bx(W + 0.5, 0.3, D + 0.5, 0, GF + f * UF - 0.15, 0, C.trim);
    bx(W - 0.5, 0.2, D - 0.5, 0, TOP + 0.02, 0, C.stone);
    bx(W + 1.0, 0.7, D + 1.0, 0, TOP, 0, C.trim);
    bx(W + 0.3, 1.2, D + 0.3, 0, TOP + 0.7, 0, C.wall);
    bx(W + 0.5, 0.2, D + 0.5, 0, TOP + 1.9, 0, C.trim);
    const nb = 29, ns = 8, SX = W / nb;
    for (let i = 0; i <= nb; i += 2) { const x = -W / 2 + i * SX; bx(0.5, 0.7, 0.3, x, TOP + 0.9, FZ + 0.2, C.trim); bx(0.5, 0.7, 0.3, x, TOP + 0.9, -FZ - 0.2, C.trim); }
    // KR37 SAI-3: mai dat xam (mansard) 2 bac sau lam lan can bam trang +
    // cua so tum trang (anh that trang-tien/1.jpg: mai dat xam #4A4E52,
    // khong phai mai bang phang) — nhin loi tren duong chan tran trang.
    bx(W - 1.0, 1.5, D - 1.0, 0, TOP + 0.9, 0, C.mansard);
    bx(W - 5.0, 1.0, D - 5.0, 0, TOP + 2.2, 0, C.mansard);
    for (let i = 0; i < 8; i++) {
      const x = -W / 2 + 8 + i * 14;
      if (Math.abs(x) < 8) continue;
      for (const s of [1, -1]) {
        bx(1.3, 1.0, 0.7, x, TOP + 2.4, s * (FZ - 1.7), C.trim);
        bx(0.9, 0.7, 0.1, x, TOP + 2.5, s * (FZ - 1.32), C.dark);
      }
    }
    // ground arcade: arched openings (glass behind) + lintel band + keystone + pilasters
    // KR37 SAI-2: vung kien sau hien hang SANG (anh that trang-tien/1.jpg: vung
    // kien sang, cua ra vao toi, kinh trang tri hai ben) thay panel toi #22302c.
    const arch = (x, zf, dir) => {
      bx(2.6, 3.9, 0.12, x, 0.5, zf + dir * 0.05, C.archIn);
      bx(1.1, 2.6, 0.1, x, 0.5, zf + dir * 0.16, C.glassd);            // cua ra vao toi
      for (const s of [-1, 1]) bx(0.62, 1.7, 0.08, x + s * 0.92, 1.1, zf + dir * 0.14, C.glass);
      bx(3.2, 0.5, 0.2, x, 4.0, zf + dir * 0.12, C.trim);
      bx(0.4, 0.7, 0.24, x, 4.3, zf + dir * 0.16, C.trim);
    };
    for (let i = 0; i < nb; i++) {
      const x = -W / 2 + (i + 0.5) * SX;
      if (Math.abs(x) < 7.5) continue;
      arch(x, FZ, 1); arch(x, -FZ, -1);
      bx(2.2, 0.45, 0.12, x, 4.66, FZ + 0.18, C.signs[i % 4]);  // bien hien cua hang nho
      bx(2.2, 0.45, 0.12, x, 4.66, -FZ - 0.18, C.signs[i % 4]);
    }
    // KR37 SAI-3: ban che (canopy) trang ngang day duong chan tro hai mat tien
    bx(W + 0.6, 0.22, 1.7, 0, 4.98, FZ + 0.85, C.canopy);
    bx(W + 0.6, 0.22, 1.7, 0, 4.98, -FZ - 0.85, C.canopy);
    bx(W + 0.6, 0.3, 0.14, 0, 4.9, FZ + 1.7, C.trim);
    bx(W + 0.6, 0.3, 0.14, 0, 4.9, -FZ - 1.7, C.trim);
    for (let i = 0; i <= nb; i++) { const x = -W / 2 + i * SX; bx(0.8, 4.7, 0.35, x, 0.4, FZ + 0.15, C.trim); bx(0.8, 4.7, 0.35, x, 0.4, -FZ - 0.15, C.trim); }
    for (let i = 0; i < ns; i++) {
      const z = -D / 2 + (i + 0.5) * (D / ns);
      bx(0.12, 3.9, 2.6, W / 2 + 0.05, 0.5, z, C.archIn); bx(0.12, 3.9, 2.6, -W / 2 - 0.05, 0.5, z, C.archIn);
      bx(0.1, 2.6, 1.1, W / 2 + 0.16, 0.5, z, C.glassd); bx(0.1, 2.6, 1.1, -W / 2 - 0.16, 0.5, z, C.glassd);
      bx(0.2, 0.5, 3.2, W / 2 + 0.12, 4.0, z, C.trim); bx(0.2, 0.5, 3.2, -W / 2 - 0.12, 4.0, z, C.trim);
    }
    // upper floors: tall glass bays in white frames + sills, front/back + sides
    const bay = (x, y0, zf, dir) => {
      bx(2.6, 3.3, 0.1, x, y0, zf + dir * 0.05, C.trim);
      bx(2.2, 2.9, 0.08, x, y0 + 0.2, zf + dir * 0.1, C.glass);
      bx(2.9, 0.14, 0.18, x, y0 - 0.12, zf + dir * 0.12, C.trim);
    };
    const bayX = (z, y0, xf, dir) => {
      bx(0.1, 3.3, 2.6, xf + dir * 0.05, y0, z, C.trim);
      bx(0.08, 2.9, 2.2, xf + dir * 0.1, y0 + 0.2, z, C.glass);
      bx(0.18, 0.14, 2.9, xf + dir * 0.12, y0 - 0.12, z, C.trim);
    };
    for (let i = 0; i < nb; i++) {
      const x = -W / 2 + (i + 0.5) * SX;
      for (let f = 0; f < NF; f++) {
        const y0 = GF + f * UF + 0.35;
        if (Math.abs(x) > 7.5) {
          bay(x, y0, FZ, 1); bay(x, y0, -FZ, -1);
          // KR37 SAI-3: lan can bam (baluster) duoi cua so tang 2 — nhip
          //Phap (anh trang-tien/1.jpg: dam lan can trang duong day tang 2)
          if (f === 1) for (const s of [1, -1]) for (let k = -1; k <= 1; k++) bx(0.12, 0.55, 0.1, x + k * 0.9, y0 - 0.62, s * (FZ + 0.14), C.trim);
        }
      }
    }
    for (let i = 0; i < ns; i++) {
      const z = -D / 2 + (i + 0.5) * (D / ns);
      for (let f = 0; f < NF; f++) { const y0 = GF + f * UF + 0.35; bayX(z, y0, W / 2, 1); bayX(z, y0, -W / 2, -1); }
    }
    // central pavilion: projecting block, stepped scroll parapet, balcony, drum + dark dome
    const PD = D + 2.0, PZ = 0.8, PF = PZ + PD / 2; // pavilion front face local z
    bx(13, TOP + 0.6, PD, 0, 0, PZ, C.wall);
    bx(13.6, 0.5, PD + 0.6, 0, TOP + 0.6, PZ, C.trim);
    bx(11, 0.7, PD - 1.5, 0, TOP + 1.1, PZ, C.trim);
    bx(8, 0.8, PD - 4, 0, TOP + 1.8, PZ, C.trim);
    for (const s of [-1, 1]) cyl(0.7, 0.6, s * 4.6, TOP + 1.8, PZ, C.trim, 8);
    // KR37 SAI-3: chu hieu vang tren phan trang (anh that: 'TRANG TIEN PLAZA'
    // chu vang #C8A24A tren nen trang) thay fascia toi trong.
    bx(10.4, 1.5, 0.16, 0, TOP + 0.75, PF + 0.1, C.trim);
    for (let k = 0; k < 7; k++) bx(0.85, 0.75, 0.12, (k - 3) * 1.35, TOP + 1.15, PF + 0.16, C.gold);
    bx(6.6, 1.0, 0.5, 0, 5.4, PF - 0.2, C.trim);                   // balcony slab over portal
    bx(6.6, 0.8, 0.12, 0, 6.4, PF + 0.02, C.trim);                 // balcony railing
    bx(5.0, 3.4, 0.12, 0, 0.6, PF - 0.05, C.glassd);               // portal glass
    for (const px of [-2.8, 2.8]) cyl(0.35, 4.6, px, 0.6, PF - 0.3, C.trim, 8);
    cyl(3.2, 2.6, 0, TOP + 2.6, PZ, C.wall, 12);                   // drum
    sph(2.9, 0, TOP + 5.4, PZ, C.dome);                            // dark dome
    cyl(0.08, 2.2, 0, TOP + 7.6, PZ, C.trim, 6);                   // finial
    // interior read through the ground glass: floor slab + column rows + racks
    bx(W - 1.5, 0.25, D - 1.5, 0, 0.35, 0, C.ifloor);
    for (let i = 0; i < 13; i++) { const x = -W / 2 + 6 + i * 8.6; if (Math.abs(x) < 7) continue; cyl(0.35, 4.4, x, 0.6, D / 4, C.trim, 8); cyl(0.35, 4.4, x, 0.6, -D / 4, C.trim, 8); }
    for (let i = 0; i < 8; i++) { const x = -W / 2 + 12 + i * 13; if (Math.abs(x) < 8) continue; bx(2.4, 1.2, 0.8, x, 0.6, 4, C.stone); bx(2.4, 1.2, 0.8, x, 0.6, -4, C.stone); }
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
    const mesh = B.mesh(mat);
    if (!mesh) return null;
    mesh.name = 'pu07-trang-tien-plaza';
    const group = new T.Group();
    group.name = 'pu07-trang-tien-plaza';
    group.add(mesh);
    if (typeof window !== 'undefined' && window.__pu07) window.__pu07.built = { tris: B.idx.length / 3, verts: B.v };
    return { group, tris: B.idx.length / 3 };
  } catch (e) {
    return null; // contract: never throws
  }
}