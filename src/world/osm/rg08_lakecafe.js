// rg08_lakecafe.js — RG08 (WAVE 54): lakeside cafe / restaurant frontage on
// Pho Yen Phu (Ta Ho), matched to OSM.
//
// Gap this fills: along the on-street run of Pho Yen Phu (baked polyline cum
// s 794-1021, ~230 m), 13 OSM-named eateries ( bun cha, oc, nem nuong, pho,
// che, ca phe) already render their real names through the tile sign atlas
// (houses.js per-tile atlas), but the sidewalk in front is bare: no tables,
// stools, parasols, menu boards or parked scooters. The generic street.js
// 'tea'/'stools' items ignore shop identity, and westShore / hf07 / px08
// cover the lake promenade ~80 m away, not the street frontage.
//
// Anchors = tile POIs (assets/osm t_-4_-6 / t_-3_-6 / t_-3_-5) cross-checked
// against live OSM (maps.mail.ru overpass, per-street bbox query, 2026-12-12:
// 17 named cafes/restaurants fall inside the 400 m window of the street). The
// 13 below are the on-street ones (2.5-14.1 m from the centreline). Not
// built, reported in done.txt instead (chairman rule: khong doan): Tay Bac
// (40 m set-back), Lau nuong Tay Bac (40 m), nhac xua cafe (52 m), Huong
// banh xeo (s 588, outside the 400 m window), and the Quang An window (7
// names, 42 m from the water, 1630 m away — cannot share one 400 m scope).
//
// Per cluster (local +x = away from the road, toward the shop): plastic table
// + 2-4 stools, canvas parasol, post sign or menu stand, planter, and on
// every other cluster a parked scooter. Guards: roadAt keeps furniture off
// the carriageway and side streets; a 6 m spacing guard drops clusters that
// would collide (the s 891/895 pair on the same shoulder).
//
// Budget: ONE merged vertex-coloured Mesh inside Group 'rg08-lakecafe' =
// +1 draw call (ps10 precedent; limit +6). No colliders (HF07/Z11/PS10
// furniture precedent). Dedicated rng stream mulberry32(5408) so the
// buildScenery rng stays byte-identical to base.
import { mulberry32 } from '../../core/00_const.js';
import { roadAt } from './profiles.js';

let T = null; // THREE, assigned in buildRG08LakeCafe

const C = {
  top: 0xc9b68c, leg: 0x6e6255,
  stool: [0xc23b2e, 0x2e6fc2, 0x3f9e4d, 0xe8c33a, 0xd8752e],
  canopy: [0xd8452f, 0xe8b33a, 0x3a7bd5, 0xe9e3d5, 0x3f9e4d],
  pole: 0x8a8f94, board: 0x2f6db3, frame: 0xe9e3d5, light: 0xf3ead6,
  planter: 0xa8552f, shrub: 0x4f8a3c, tire: 0x1c1c1c, metal: 0x9aa0a6,
  scooter: [0x37474f, 0x8c1d18, 0x1d4e6b, 0x4a5d23], seat: 0x23262a,
};

const _rgb = {};
function rgb(hex) {
  return _rgb[hex] || (_rgb[hex] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2)));
}
class Bkt {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.idx = []; this.v = 0; }
  add(geo, hex) {
    const p = geo.attributes.position, n = geo.attributes.normal, ix = geo.index, c = rgb(hex);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c[0], c[1], c[2]);
    }
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(ix.getX(i) + this.v);
    else for (let i = 0; i < p.count; i++) this.idx.push(i + this.v);
    this.v += p.count;
    return this;
  }
}
// Bkt -> BufferGeometry (no material); ps10 copy
function bMeshGeo(b) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(b.nrm, 3));
  if (b.col.length) g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  g.computeBoundingSphere();
  return g;
}
// rotate so local +x lies along (ux, uz) — box-length convention (ps10/hf07)
const angX = (ux, uz) => Math.atan2(-uz, ux);
// keep furniture off drawn carriageways (profiles.roadAt, ps10 convention)
const roadClear = (x, z, m) => {
  const [dd, ww] = roadAt(x, z);
  return dd >= Math.max(ww, 5) / 2 + m;
};
// geometry already pre-rotated in local frame -> world via (rx,ry,rz) centre
function put(b, geo, rx, ry, rz, yaw, hex) {
  if (yaw) geo.rotateY(yaw);
  geo.translate(rx, ry, rz);
  b.add(geo, hex);
  geo.dispose();
}
// rotated box, ps10 rb copy (ry = rotateY, y = box centre)
function rb(b, w, h, d, x, y, z, ry, hex) {
  const g = new T.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  b.add(g, hex); g.dispose();
}

// Anchors generated from the tile POIs (script, not typed): name, kind,
// anchor x/z, road-centre projection cx/cz, cum s along the baked polyline,
// d = distance anchor->centreline. On-street run only (d <= 15, s >= 620).
const ANCHORS = [
  { n: 'Thắng Hằng (bún chả)', k: 'restaurant', x: -1559.5, z: -2626.2, cx: -1553.7, cz: -2631.8, s: 794, d: 8.0 },
  { n: 'You Gà ta Chicken', k: 'restaurant', x: -1518.9, z: -2605.5, cx: -1524.8, cz: -2600.3, s: 836, d: 7.8 },
  { n: 'Ốc 66', k: 'restaurant', x: -1525.4, z: -2595, cx: -1522.4, cz: -2597.7, s: 840, d: 4.0 },
  { n: 'Yên Béo - Cửa Hàng Nem Nướng Yên Phụ', k: 'restaurant', x: -1482.9, z: -2564.3, cx: -1488.4, cz: -2559.4, s: 891, d: 7.4 },
  { n: 'Bún Riêu Ổc Vy', k: 'restaurant', x: -1480.2, z: -2561.7, cx: -1485.9, cz: -2556.6, s: 895, d: 7.7 },
  { n: 'Lẩu Hơi Lãng Bạc', k: 'restaurant', x: -1493.6, z: -2544, cx: -1483.1, cz: -2553.4, s: 899, d: 14.1 },
  { n: 'Bà Loan', k: 'restaurant', x: -1466, z: -2538.1, cx: -1467.7, cz: -2536.3, s: 922, d: 2.5 },
  { n: 'Cô Lan', k: 'restaurant', x: -1466.5, z: -2530, cx: -1464.0, cz: -2532.6, s: 927, d: 3.7 },
  { n: 'Phở Gà - Hủ Tíu Gà', k: 'restaurant', x: -1449, z: -2528.4, cx: -1454.1, cz: -2523.1, s: 941, d: 7.3 },
  { n: 'Cà Phê Duy Trí', k: 'cafe', x: -1425, z: -2505.5, cx: -1430.1, cz: -2500.2, s: 974, d: 7.4 },
  { n: 'Bánh cuốn Hồ Tây', k: 'restaurant', x: -1428.6, z: -2492.3, cx: -1425.4, cz: -2495.6, s: 981, d: 4.6 },
  { n: 'Cửa Hàng Chè Xưa Và Nay', k: 'restaurant', x: -1413, z: -2475.7, cx: -1409.0, cz: -2479.9, s: 1003, d: 5.8 },
  { n: 'Bún chả 29', k: 'restaurant', x: -1391.3, z: -2472.3, cx: -1396.0, cz: -2467.4, s: 1021, d: 6.8 },
];

// one shop cluster; returns part counters. Local frame at (fx,fz): +x away
// from the road centre (ux,uz), +z along the tangent.
function cluster(b, a, fx, fz, ux, uz, ang, rng, ct) {
  const W = (lx, ly, lz) => [fx + lx * ux - lz * uz, ly, fz + lx * uz + lz * ux];
  const pick = (arr) => arr[Math.floor(rng() * arr.length) % arr.length];
  const isCafe = a.k === 'cafe';
  // table + stool ring (eateries almost always; a few cafes are takeaway-only)
  if (!isCafe || rng() < 0.8) {
    const tx = 1.05 + (rng() - 0.5) * 0.3, tz = (rng() - 0.5) * 0.5;
    const [wx, wy, wz] = W(tx, 0, tz);
    const top = new T.CylinderGeometry(0.42, 0.42, 0.06, 10);
    put(b, top, wx, 0.74, wz, 0, C.top);
    const leg = new T.CylinderGeometry(0.05, 0.05, 0.68, 6);
    put(b, leg, wx, 0.37, wz, 0, C.leg);
    const foot = new T.CylinderGeometry(0.24, 0.26, 0.05, 8);
    put(b, foot, wx, 0.03, wz, 0, C.leg);
    ct.tables++;
    const n = 2 + Math.floor(rng() * 3); // 2-4 stools
    for (let i = 0; i < n; i++) {
      const aa = (i / n) * Math.PI * 2 + rng() * 0.7;
      const sx = tx + Math.cos(aa) * 0.78, sz = tz + Math.sin(aa) * 0.78;
      const [px2, , pz2] = W(sx, 0, sz);
      const st = new T.CylinderGeometry(0.17, 0.14, 0.46, 8);
      put(b, st, px2, 0.23, pz2, 0, pick(C.stool));
    }
    // canvas parasol over the table
    if (isCafe ? rng() < 0.85 : rng() < 0.45) {
      const [qx, , qz] = W(tx, 0, tz);
      const pole = new T.CylinderGeometry(0.035, 0.045, 2.3, 6);
      put(b, pole, qx, 1.15, qz, 0, C.pole);
      const cv = new T.CylinderGeometry(0.06, 1.2, 0.42, 8);
      put(b, cv, qx, 2.34, qz, 0, pick(C.canopy));
      ct.parasols++;
    }
  }
  // sign: post sign or menu stand, on the road-side edge of the cluster
  const side = rng() < 0.5 ? -1 : 1;
  const sx0 = 0.15, sz0 = side * 1.05;
  const [bx, , bz] = W(sx0, 0, sz0);
  if (rng() < 0.5) {
    rb(b, 0.07, 1.5, 0.07, bx, 0.75, bz, ang, C.metal);           // post
    rb(b, 0.05, 0.45, 0.6, bx, 1.62, bz, ang, C.board);           // board faces road
    rb(b, 0.06, 0.1, 0.62, bx, 1.42, bz, ang, C.frame);           // trim
  } else {
    rb(b, 0.05, 0.75, 0.55, bx, 1.0, bz, ang, C.board);           // menu stand
    rb(b, 0.06, 0.85, 0.05, bx - 0.0, 0.42, bz - 0.22, ang, C.metal);
    rb(b, 0.06, 0.85, 0.05, bx - 0.0, 0.42, bz + 0.22, ang, C.metal);
    rb(b, 0.07, 0.26, 0.4, bx, 1.86, bz, ang, C.light);           // lightbox
  }
  ct.signs++;
  // planter on the opposite edge
  const [hx, , hz] = W(0.1, 0, -side * 1.35);
  rb(b, 0.34, 0.42, 0.8, hx, 0.21, hz, ang, C.planter);
  rb(b, 0.26, 0.36, 0.68, hx, 0.55, hz, ang, C.shrub);
  // parked scooter on alternate clusters, along the tangent
  if (ct.clusters % 2 === 0 || rng() < 0.3) {
    const [kx, , kz] = W(0.45, 0, -side * 1.75);
    const col = pick(C.scooter);
    for (const dz of [-0.62, 0.62]) {
      const [wx2, , wz2] = W(0.45, 0, -side * 1.75 + dz);
      const whl = new T.CylinderGeometry(0.28, 0.28, 0.07, 10);
      whl.rotateZ(Math.PI / 2); // axle along local x (across travel)
      put(b, whl, wx2, 0.28, wz2, ang, C.tire);
    }
    const [cx2, , cz2] = W(0.45, 0, -side * 1.75);
    rb(b, 0.16, 0.18, 1.15, cx2, 0.5, cz2, ang, col);             // frame
    rb(b, 0.3, 0.09, 0.55, cx2, 0.68, cz2 - 0.12, ang, C.seat);   // seat
    rb(b, 0.07, 0.55, 0.07, cx2, 0.62, cz2 + 0.55, ang, C.metal); // fork
    rb(b, 0.5, 0.06, 0.06, cx2, 0.92, cz2 + 0.55, ang, C.metal);  // handlebar
    ct.scooters++;
  }
}

export function buildRG08LakeCafe({ THREE }) {
  T = THREE;
  const rng = mulberry32(5408); // own stream: buildScenery rng stays base-identical
  const b = new Bkt();
  const placed = [];
  const ct = { clusters: 0, tables: 0, parasols: 0, signs: 0, scooters: 0 };
  for (const a of ANCHORS) {
    const dx = a.x - a.cx, dz = a.z - a.cz;
    const L = Math.hypot(dx, dz);
    if (L < 1.5) continue; // anchor sits on the centreline: nothing to face
    const ux = dx / L, uz = dz / L;
    const [, ww] = roadAt(a.cx, a.cz);
    const off = Math.max(ww, 5) / 2 + 1.7; // sidewalk band outside the carriageway
    const fx = a.cx + ux * off, fz = a.cz + uz * off;
    if (!roadClear(fx, fz, 1.0)) continue; // side street / junction: skip
    if (placed.some((p) => Math.hypot(p[0] - fx, p[1] - fz) < 6)) continue; // 6 m guard
    placed.push([fx, fz]);
    ct.clusters++;
    cluster(b, a, fx, fz, ux, uz, angX(ux, uz), rng, ct);
  }
  if (!b.idx.length) return null;
  const geo = bMeshGeo(b);
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 });
  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'rg08-mesh';
  const group = new T.Group();
  group.name = 'rg08-lakecafe';
  group.add(mesh);
  group.userData.rg08 = { ...ct, verts: geo.attributes.position.count };
  return group;
}