// dressing.js — street dressing that makes Hanoi read as Hanoi at street level:
// tangled overhead cable bundles + "rat's nest" knots on the Old Quarter poles,
// rows of parked scooters (some with helmets), plastic stool + low table
// clusters, quang gánh baskets, bánh mì carts, potted plants, wall AC units,
// laundry racks, roller shutters, painted shop signs (canvas text atlas),
// boulevard trees with whitewashed trunks and sodium street lamps.
//
// Cost model: every prop kind is ONE InstancedMesh with a shared material
// (16-17 draws in the main pass; trees also cast shadows). All instances are bucketed into
// 48 m chunks at build time; when the camera crosses a chunk border the
// visible chunks within each layer's radius are copied to the front of the
// instance buffer (no allocation, no per-frame work otherwise). Quality preset
// (perf addon / ?lowfx=1) thins the instances via a per-instance rank.
// Ground props live on sidewalks, never on asphalt, water or inside building
// colliders (validated at build time). The solid ones (parked scooter rows,
// carts, stool+table clusters, tree trunks, lamp poles) get static AABB
// colliders registered ONCE at start() in city.colliders (no per-frame cost);
// see buildPropColliders() for the passability / crowd-route rules.
import { createTrim, decimate } from '../world/39_trim.js';
import { mulberry32, LAYOUT } from '../core/00_const.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// code156: cached GLB templates for near parked bikes
import { bikeTpl } from '../world/36_scooter.js';
// code156: banhmi cart GLB (task2)
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const TAU = Math.PI * 2;
const CS = 48;                       // chunk size (m)
const GX0 = -1600, GZ0 = -1300;      // chunk grid origin (covers the whole map)
const NCX = 76, NCZ = 56;
const NCH = NCX * NCZ;
const PROP_LAYER = 5;             // camera layer for non-reflected props

// Old Quarter lattice (must match 20_city.js OQX/OQZ)
const OQX = [], OQZ = [];
for (let i = 0; i <= 9; i++) OQX.push(320 + 62 * i);
for (let j = 0; j <= 9; j++) OQZ.push(-60 - 62 * j);

// generic shop words (no brands): horizontal boards + vertical blade signs
const H_WORDS = [
  ['PHỞ BÒ', 'GIA TRUYỀN'], ['CƠM BÌNH DÂN', 'CƠM VĂN PHÒNG'], ['SỬA XE', 'VÁ SĂM - THAY DẦU'],
  ['TẠP HOÁ', 'BÁN BUÔN - BÁN LẺ'], ['CAFE', 'GIẢI KHÁT'], ['KHOÁ', 'SỬA KHOÁ - ĐÁNH CHÌA'],
  ['BÚN CHẢ', 'NEM CUA BỂ'], ['BÁNH MÌ', 'PATE - TRỨNG'], ['NHÀ NGHỈ', 'PHÒNG ĐIỀU HOÀ'],
  ['THUỐC TÂY', 'NHÀ THUỐC'], ['VÀNG BẠC', 'ĐÁ QUÝ'], ['MAY ĐO', 'ÁO DÀI - VEST'],
  ['ĐIỆN THOẠI', 'SIM THẺ - PHỤ KIỆN'], ['GIẶT LÀ', 'LẤY NGAY'], ['BIA HƠI', 'MỒI NGON'],
  ['CẮT TÓC', 'GỘI ĐẦU'], ['PHOTO', 'IN ẤN - ÉP PLASTIC'], ['TRÀ ĐÁ', 'THUỐC LÀO'],
  ['BÚN BÒ', 'MIẾN LƯƠN'], ['ĐIỆN NƯỚC', 'SỬA CHỮA'], ['VĂN PHÒNG PHẨM', 'ĐỒ DÙNG HỌC SINH'],
  ['XÔI', 'XÔI XÉO - XÔI GÀ'], ['CHÈ', 'CHÈ THẬP CẨM'], ['ĐỒ CHƠI', 'TRẺ EM'],
  ['GIÀY DÉP', 'TÚI XÁCH'], ['KÍNH MẮT', 'ĐO MẮT'], ['HẢI SẢN', 'TƯƠI SỐNG'],
  ['LẨU', 'NƯỚNG'], ['BÁNH CUỐN', 'NÓNG'], ['ĐỒ NƯỚNG', 'QUÁN NHẬU'],
  ['ẢNH', 'CHỤP ẢNH THẺ'], ['RƯỢU', 'NGÂM'],
];
const V_WORDS = [
  ['PHỞ'], ['CƠM'], ['SỬA', 'XE'], ['TẠP', 'HOÁ'], ['CAFE'], ['KHOÁ'], ['NHÀ', 'NGHỈ'],
  ['BIA', 'HƠI'], ['CẮT', 'TÓC'], ['GIẶT', 'LÀ'],
];
const SCHEMES = [   // [bg, text, sub/border]
  ['#c8231e', '#ffe14a', '#fff3c0'], ['#1f4fa3', '#ffffff', '#ffe14a'], ['#f2c21b', '#c01818', '#5a1a10'],
  ['#1d7a3c', '#ffffff', '#ffe98a'], ['#f4f1e8', '#c8231e', '#1f4fa3'], ['#7a1f6e', '#ffffff', '#ffd2f0'],
  ['#202326', '#ffb43a', '#ffffff'], ['#e35d16', '#ffffff', '#2a1a0a'],
];

export function create(ctx) {
  const { THREE, camera } = ctx;
  const city = ctx.city;
  if (!city || !city.colliders || !city.roads) return null;
  const rng = mulberry32(0xD2E55A);
  const r01 = () => rng();
  const pick = (a) => a[(rng() * a.length) | 0];

  const group = new THREE.Group();
  group.name = 'dressing';
  camera.layers.enable(PROP_LAYER);
  // (The old GTAO pre-pass wrapper that hid props from the AO depth render is
  // gone: 28_post.js now feeds GTAOPass the main pass's DepthTexture, so there
  // is no second scene render to skip.)
  ctx.scene.add(group);

  // ===================== placement validity =====================
  // asphalt segments (edge graph + ribbon half-widths actually drawn by 20_city.js)
  const segs = [];       // [ax, az, bx, bz, hw]
  const plates = [];     // junction plates [x, z, half]
  {
    const { nodes, edges } = city.roads;
    const deg = new Array(nodes.length).fill(0);
    for (const e of edges) { deg[e.a]++; deg[e.b]++; }
    const inOQ = (n) => n.x >= 319 && n.x <= 879 && n.z <= -59 && n.z >= -619;
    for (const e of edges) {
      if (e.y != null) continue;                            // bridge deck, not ground
      const a = nodes[e.a], b = nodes[e.b];
      let hw = e.w / 2;
      if (inOQ(a) && inOQ(b)) hw = a.z === b.z ? 3.5 : 1.3;
      segs.push([a.x, a.z, b.x, b.z, hw]);
    }
    for (let i = 0; i < nodes.length; i++) {
      if (!(deg[i] >= 3 || i < 100)) continue;
      let mw = 0;
      for (const e of edges) if (e.a === i || e.b === i) mw = Math.max(mw, e.w);
      plates.push([nodes[i].x, nodes[i].z, mw / 2 + 3.5]);
    }
    // ribbons wider than their graph edge
    segs.push([LAYOUT.ring.x0 - 420, LAYOUT.ring.z, LAYOUT.ring.x1, LAYOUT.ring.z, 8]);   // ring road asphalt
    for (const z of OQZ) segs.push([312, z, 886, z, 3.5]);
    for (const x of OQX) segs.push([x, -54, x, -624, 1.3]);
    segs.push([560, -700, 560, -980, 7.5]);                  // train street strip
  }
  // bucket segments per chunk for fast queries
  const segGrid = new Map();
  segs.forEach((s, si) => {
    const pad = s[4] + 4;
    const x0 = Math.floor((Math.min(s[0], s[2]) - pad - GX0) / CS), x1 = Math.floor((Math.max(s[0], s[2]) + pad - GX0) / CS);
    const z0 = Math.floor((Math.min(s[1], s[3]) - pad - GZ0) / CS), z1 = Math.floor((Math.max(s[1], s[3]) + pad - GZ0) / CS);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const k = cz * NCX + cx;
      let a = segGrid.get(k); if (!a) segGrid.set(k, a = []);
      a.push(si);
    }
  });
  function roadDist(x, z) {           // distance past the asphalt edge (<0 = on asphalt)
    const k = Math.floor((z - GZ0) / CS) * NCX + Math.floor((x - GX0) / CS);
    let best = 1e9;
    const a = segGrid.get(k);
    if (a) for (const si of a) {
      const s = segs[si];
      const dx = s[2] - s[0], dz = s[3] - s[1];
      const L2 = dx * dx + dz * dz || 1;
      let t = ((x - s[0]) * dx + (z - s[1]) * dz) / L2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t) - s[4];
      if (d < best) best = d;
    }
    for (const p of plates) {
      const ex = Math.abs(x - p[0]) - p[2], ez = Math.abs(z - p[1]) - p[2];
      if (ex < 30 && ez < 30) best = Math.min(best, Math.max(ex, ez));
    }
    return best;
  }
  const flyover = (x, z) => x > -70 && x < 970 && Math.abs(z - LAYOUT.ring.z) < 10.5;
  function hitsCollider(x, z, r, yTop = 2) {
    const hits = city.colliders.query(x, z, r);
    for (const it of hits) if (it.maxy > 0.25 && it.miny < yTop) return true;
    return false;
  }
  // own occupancy (props must not overlap each other / existing poles / kept bikes)
  const occ = new Map();
  const OC = 4;
  function occFree(x, z, r) {
    const x0 = Math.floor((x - r - 1.5) / OC), x1 = Math.floor((x + r + 1.5) / OC);
    const z0 = Math.floor((z - r - 1.5) / OC), z1 = Math.floor((z + r + 1.5) / OC);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const a = occ.get(cx * 100003 + cz);
      if (!a) continue;
      for (let i = 0; i < a.length; i += 3) {
        const dx = a[i] - x, dz = a[i + 1] - z, rr = a[i + 2] + r;
        if (dx * dx + dz * dz < rr * rr) return false;
      }
    }
    return true;
  }
  function occAdd(x, z, r) {
    const k = Math.floor(x / OC) * 100003 + Math.floor(z / OC);
    let a = occ.get(k); if (!a) occ.set(k, a = []);
    a.push(x, z, r);
  }
  // ground-prop validity: sidewalk only, not water, not in a building, not overlapping
  function okGround(x, z, r, roadClear = 0.35) {
    if (city.waterAt(x, z)) return false;
    if (roadDist(x, z) < r + roadClear) return false;
    if (hitsCollider(x, z, r)) return false;
    return occFree(x, z, r);
  }
  // keep the existing OQ wire poles, lamp poles and kapoks clear
  for (let j = 0; j <= 9; j++) {
    for (let i = 0; i <= 9; i++) occAdd(OQX[i], OQZ[j] + 5.8, 0.45);
    for (let i = 0; i < 9; i++) { occAdd(OQX[i] + 31, OQZ[j] + 5.8, 0.45); occAdd(OQX[i] + 31, OQZ[j] - 5.8, 0.45); }
  }
  for (const p of city.lightsPoles || []) occAdd(p.x, p.z, 0.5);
  for (let j = 0; j <= 9; j += 3) for (let i = 0; i <= 9; i += 3) occAdd(OQX[i] + 3.2, OQZ[j] + 4.8, 1.2);
  for (const s of (city.pois && city.pois.stoolSpots) || []) occAdd(s.x, s.z, 0.6);
  const groundLog = [];   // [layerIdx, x, z, r] for tests

  // ===================== chunked instance layers =====================
  const layers = [];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  const _ax = new THREE.Vector3(1, 0, 0), _d = new THREE.Vector3();
  function layer(name, geo, mat, o = {}) {
    const L = { name, geo, mat, radius: o.radius || 120, color: !!o.color, uv: !!o.uv, points: !!o.points,
      cast: !!o.cast, low: o.low || 0, lowR: o.lowR || 40, mirror: !!o.mirror, nightOnly: !!o.nightOnly, ground: !!o.ground, solid: !!o.solid, dens: o.dens || 1,
      m: [], c: [], u: [], k: [], r: [], mesh: null, n: 0, vis: 0 };
    layers.push(L);
    return L;
  }
  const chunkOf = (x, z) => {
    let cx = Math.floor((x - GX0) / CS), cz = Math.floor((z - GZ0) / CS);
    cx = cx < 0 ? 0 : cx >= NCX ? NCX - 1 : cx; cz = cz < 0 ? 0 : cz >= NCZ ? NCZ - 1 : cz;
    return cz * NCX + cx;
  };
  // add an instance from a composed transform
  function addT(L, x, y, z, ry, sx, sy, sz, col, rank, rx = 0, rz = 0, uv = null) {
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
    _p.set(x, y, z); _s.set(sx, sy, sz);
    _m.compose(_p, _q, _s);
    pushM(L, _m, x, z, col, rank, uv);
  }
  function pushM(L, m, x, z, col, rank, uv) {
    const e = m.elements;
    for (let i = 0; i < 16; i++) L.m.push(e[i]);
    if (L.color) { _c.setHex(col == null ? 0xffffff : col); L.c.push(_c.r, _c.g, _c.b); }
    if (L.uv) L.u.push(uv[0], uv[1], uv[2], uv[3]);
    L.k.push(chunkOf(x, z));
    L.r.push(rank == null ? rng() : rank);
  }
  function addPt(L, x, y, z, rank) {
    L.m.push(x, y, z); L.k.push(chunkOf(x, z)); L.r.push(rank == null ? rng() : rank);
  }
  // segment instance: unit geometry along +X from P0 to P1, cross-section scale r
  function addSeg(L, x0, y0, z0, x1, y1, z1, r, rank) {
    _d.set(x1 - x0, y1 - y0, z1 - z0);
    const len = _d.length() || 1e-3;
    _d.multiplyScalar(1 / len);
    _q.setFromUnitVectors(_ax, _d);
    _p.set(x0, y0, z0); _s.set(len, r, r);
    _m.compose(_p, _q, _s);
    pushM(L, _m, (x0 + x1) / 2, (z0 + z1) / 2, null, rank, null);
  }
  function finalize(L) {
    const n = L.k.length;
    L.total = n;
    const ord = new Uint32Array(n);
    for (let i = 0; i < n; i++) ord[i] = i;
    ord.sort((a, b) => L.k[a] - L.k[b]);
    const stride = L.points ? 3 : 16;
    L.stride = stride;
    L.M = new Float32Array(n * stride);
    L.C = L.color ? new Float32Array(n * 3) : null;
    L.U = L.uv ? new Float32Array(n * 4) : null;
    L.R = new Float32Array(n);
    L.inv = new Int32Array(n);              // master index -> final (chunk-sorted) index
    // how far an instance can reach out of its chunk
    let reach = 0;
    if (!L.points) {
      L.geo.computeBoundingSphere();
      const s = L.geo.boundingSphere, gr = s.radius + s.center.length();
      for (let i = 0; i < n * 16; i += 16) reach = Math.max(reach, gr * Math.max(Math.hypot(L.m[i], L.m[i + 1], L.m[i + 2]), Math.hypot(L.m[i + 4], L.m[i + 5], L.m[i + 6]), Math.hypot(L.m[i + 8], L.m[i + 9], L.m[i + 10])));
    }
    L.reach = reach + CS * 0.71;
    L.start = new Int32Array(NCH + 1);
    const cnt = new Int32Array(NCH);
    for (let ii = 0; ii < n; ii++) {
      const i = ord[ii];
      L.inv[i] = ii;
      for (let q = 0; q < stride; q++) L.M[ii * stride + q] = L.m[i * stride + q];
      if (L.C) for (let q = 0; q < 3; q++) L.C[ii * 3 + q] = L.c[i * 3 + q];
      if (L.U) for (let q = 0; q < 4; q++) L.U[ii * 4 + q] = L.u[i * 4 + q];
      L.R[ii] = L.r[i];
      cnt[L.k[i]]++;
    }
    for (let c = 0; c < NCH; c++) L.start[c + 1] = L.start[c] + cnt[c];
    L.m = L.c = L.u = L.k = L.r = null;
    const cap = Math.max(n, 1);
    if (L.points) {
      const g = L.geo;
      L.dst = new THREE.BufferAttribute(new Float32Array(cap * 3), 3);
      L.dst.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', L.dst);
      g.setDrawRange(0, 0);
      L.mesh = new THREE.Points(g, L.mat);
    } else {
      L.mesh = new THREE.InstancedMesh(L.geo, L.mat, cap);
      L.dst = L.mesh.instanceMatrix;
      L.dst.setUsage(THREE.DynamicDrawUsage);
      if (L.C) {
        L.dstC = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
        L.dstC.setUsage(THREE.DynamicDrawUsage);
        L.mesh.instanceColor = L.dstC;
      }
      if (L.U) {
        L.dstU = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
        L.dstU.setUsage(THREE.DynamicDrawUsage);
        L.geo.setAttribute('aUvRect', L.dstU);
      }
      L.mesh.count = 0;
      L.mesh.castShadow = L.cast;
      L.mesh.receiveShadow = !L.nightOnly;
    }
    L.sphere = new THREE.Sphere(new THREE.Vector3(), L.radius + CS * 1.5);
    if (L.points) L.geo.boundingSphere = L.sphere; else L.mesh.boundingSphere = L.sphere;
    L.mesh.name = 'dressing_' + L.name;
    L.mesh.userData.noCast = !L.cast;
    // small street props live on their own layer so the Water.js mirror
    // cameras (lake / river reflections, default layer only) skip them —
    // otherwise every prop draw is paid twice whenever water is on screen
    if (!L.mirror) L.mesh.layers.set(PROP_LAYER);
    L.mesh.visible = false;
    group.add(L.mesh);
    // far half of the layer: same material, a low-polygon copy of the prop
    if (L.low) {
      const F = L.far = new THREE.InstancedMesh(decimate(L.geo, L.low), L.mat, cap);
      F.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (L.C) { F.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); F.instanceColor.setUsage(THREE.DynamicDrawUsage); }
      F.count = 0; F.visible = false; F.castShadow = L.cast; F.receiveShadow = true;
      F.boundingSphere = L.sphere; F.name = L.mesh.name + '_far';
      F.userData.noCast = !L.cast; F.layers.mask = L.mesh.layers.mask;
      group.add(F);
    }
  }
  const _near = [], _sorted = [], byNear = (a, b) => a.d - b.d, CAST_R2 = 170 * 170;
  // Props you can crash into are never thinned out this close: their colliders do
  // not thin, and a hidden bike row was an invisible wall on low settings.
  const SOLID_R2 = 60 * 60;
  function repack(L, px, pz, dens) {
    const rc = Math.ceil(L.radius / CS) + 1;
    const ccx = Math.floor((px - GX0) / CS), ccz = Math.floor((pz - GZ0) / CS);
    const lim = (L.radius + CS * 0.75) * (L.radius + CS * 0.75);
    const st = L.stride, D = L.dst.array, M = L.M, R = L.R, dd = dens * L.dens;
    const DC = L.dstC ? L.dstC.array : null, DU = L.dstU ? L.dstU.array : null;
    const F = L.far, FD = F ? F.instanceMatrix.array : null, FC = F && DC ? F.instanceColor.array : null, r2 = L.lowR * L.lowR;
    let n = 0, nf = 0, nq = 0;
    // q49 fix B: undrawn => must not collide. Clear the shared visibility flags
    // of every prop collider linked to this layer; the emit paths below set
    // vis=1 again for each instance actually written (near OR far copy).
    const CA = L.colAll;
    if (CA) {
      for (let k = 0; k < CA.length; k++) CA[k].vis = 0;
      if (!enabled) return;                 // dressing hidden entirely => nothing collides
    }
    // chunks in view, nearest first (hidden props are then rejected before
    // shading). Shadow casters stay all round: they shade the picture from
    // behind. Mirrored layers too: the water looks the other way.
    for (let cz = ccz - rc; cz <= ccz + rc; cz++) {
      if (cz < 0 || cz >= NCZ) continue;
      for (let cx = ccx - rc; cx <= ccx + rc; cx++) {
        if (cx < 0 || cx >= NCX) continue;
        const mx = GX0 + (cx + 0.5) * CS - px, mz = GZ0 + (cz + 0.5) * CS - pz;
        const d2 = mx * mx + mz * mz;
        if (d2 > lim) continue;
        const c = cz * NCX + cx;
        if (L.start[c] === L.start[c + 1]) continue;
        if (!L.mirror && !(L.cast && d2 < CAST_R2) && !trim.sees(px + mx, pz + mz, L.reach)) continue;
        const q = _near[nq] || (_near[nq] = { c: 0, d: 0 });
        q.c = c; q.d = d2; nq++;
      }
    }
    _sorted.length = nq;
    for (let i = 0; i < nq; i++) _sorted[i] = _near[i];
    _sorted.sort(byNear);
    {
      for (let k = 0; k < nq; k++) {
        const c = _sorted[k].c;
        for (let i = L.start[c], e = L.start[c + 1]; i < e; i++) {
          const so = i * st, d = n * st;
          if (R[i] >= dd && !(L.solid && (M[so + 12] - px) ** 2 + (M[so + 14] - pz) ** 2 < SOLID_R2)) continue;
          const ci = L.colI ? L.colI[i] : null;
          if (ci) ci.vis = 1;               // drawn (near copy below, or far copy next) => collider live
          if (F && (M[so + 12] - px) ** 2 + (M[so + 14] - pz) ** 2 > r2) {
            const fd = nf * 16;
            for (let q = 0; q < 16; q++) FD[fd + q] = M[so + q];
            if (FC) { FC[nf * 3] = L.C[i * 3]; FC[nf * 3 + 1] = L.C[i * 3 + 1]; FC[nf * 3 + 2] = L.C[i * 3 + 2]; }
            nf++;
            continue;
          }
          for (let q = 0; q < st; q++) D[d + q] = M[so + q];
          if (DC) { DC[n * 3] = L.C[i * 3]; DC[n * 3 + 1] = L.C[i * 3 + 1]; DC[n * 3 + 2] = L.C[i * 3 + 2]; }
          if (DU) { const u = i * 4, v = n * 4; DU[v] = L.U[u]; DU[v + 1] = L.U[u + 1]; DU[v + 2] = L.U[u + 2]; DU[v + 3] = L.U[u + 3]; }
          n++;
        }
      }
    }
    L.vis = n + nf; L.nNear = n; L.nFar = nf;
    if (nf > 0) {
      F.instanceMatrix.clearUpdateRanges(); F.instanceMatrix.addUpdateRange(0, nf * 16); F.instanceMatrix.needsUpdate = true;
      if (FC) { F.instanceColor.clearUpdateRanges(); F.instanceColor.addUpdateRange(0, nf * 3); F.instanceColor.needsUpdate = true; }
    }
    if (F) F.count = nf;
    if (n > 0) {
      L.dst.clearUpdateRanges(); L.dst.addUpdateRange(0, n * st); L.dst.needsUpdate = true;
      if (L.dstC) { L.dstC.clearUpdateRanges(); L.dstC.addUpdateRange(0, n * 3); L.dstC.needsUpdate = true; }
      if (L.dstU) { L.dstU.clearUpdateRanges(); L.dstU.addUpdateRange(0, n * 4); L.dstU.needsUpdate = true; }
    }
    if (L.points) L.geo.setDrawRange(0, n); else L.mesh.count = n;
    L.sphere.center.set(px, 4, pz);
  }

  // ===================== geometry kit (vertex coloured, merged) =====================
  function part(g, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    if (rx || ry || rz) { _e.set(rx, ry, rz); g.applyMatrix4(_m.makeRotationFromEuler(_e)); }
    g.translate(x, y, z);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    _c.setHex(hex);
    for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  }
  const B = (w, h, d, hex, x, y, z, rx, ry, rz) => part(new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz);
  const Cy = (rt, rb, h, seg, hex, x, y, z, rx, ry, rz) => part(new THREE.CylinderGeometry(rt, rb, h, seg), hex, x, y, z, rx, ry, rz);
  const merge = (gs) => mergeGeometries(gs, false);

  const matV = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05 });
  const matPlastic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.0 });
  const matCable = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.85, metalness: 0.1 });

  // ---- scooter (front = +z), white body parts take the instance colour ----
  const BODY = 0xffffff, DARK = 0x222222, TIRE = 0x161616, CHROME = 0x9a9ea3, SEAT = 0x2b2420;
  const scooterGeo = merge([
    B(0.40, 0.34, 0.78, BODY, 0, 0.64, -0.33),                          // rear cowl
    B(0.34, 0.16, 0.30, BODY, 0, 0.86, -0.62, -0.25),                   // tail
    B(0.30, 0.07, 0.52, 0x3a3a3a, 0, 0.38, 0.16),                       // floorboard
    // code108 L2: curved leg shield (open 6-seg shell, same 12 tris as the
    // flat box) + small grey-blue windscreen instead of pure boxes
    part(new THREE.CylinderGeometry(0.30, 0.25, 0.72, 6, 1, true, -1.05, 2.1), BODY, 0, 0.70, 0.42, 0.22),
    B(0.13, 0.42, 0.13, BODY, 0, 1.02, 0.55, -0.22),                    // steering column
    B(0.30, 0.16, 0.18, BODY, 0, 1.18, 0.60, -0.1),                     // headlight cowl
    B(0.26, 0.15, 0.02, 0x8fb0bc, 0, 1.30, 0.575, -0.4),                // windscreen
    B(0.16, 0.08, 0.03, 0xc9c3a2, 0, 1.17, 0.70),                       // headlight (dim lens, no night flare)
    B(0.70, 0.04, 0.04, DARK, 0, 1.24, 0.55),                           // handlebar
    B(0.04, 0.16, 0.04, DARK, -0.27, 1.34, 0.53), B(0.04, 0.16, 0.04, DARK, 0.27, 1.34, 0.53),
    B(0.10, 0.06, 0.03, DARK, -0.29, 1.43, 0.53), B(0.10, 0.06, 0.03, DARK, 0.29, 1.43, 0.53),  // mirrors
    B(0.35, 0.12, 0.66, SEAT, 0, 0.87, -0.30),                          // seat
    B(0.20, 0.06, 0.04, 0xb01818, 0, 0.84, -0.79),                      // tail light
    B(0.30, 0.04, 0.26, DARK, 0, 0.94, -0.72),                          // rear rack
    B(0.22, 0.10, 0.34, BODY, 0, 0.56, 0.62, 0.3),                      // front fender
    Cy(0.24, 0.24, 0.10, 12, TIRE, 0, 0.24, 0.63, 0, 0, Math.PI / 2),   // front wheel
    Cy(0.24, 0.24, 0.12, 12, TIRE, 0, 0.24, -0.58, 0, 0, Math.PI / 2),  // rear wheel
    Cy(0.11, 0.11, 0.13, 8, CHROME, 0, 0.24, 0.63, 0, 0, Math.PI / 2),
    Cy(0.11, 0.11, 0.14, 8, CHROME, 0, 0.24, -0.58, 0, 0, Math.PI / 2),
    Cy(0.045, 0.05, 0.55, 6, CHROME, 0.2, 0.32, -0.45, Math.PI / 2 - 0.12, 0, 0),  // exhaust
    B(0.05, 0.42, 0.05, DARK, 0, 0.45, 0.60, -0.22),                    // front fork
  ]);
  const helmetGeo = merge([
    part(new THREE.SphereGeometry(0.15, 10, 6, 0, TAU, 0, Math.PI / 2), 0xffffff, 0, 0, 0),
    part(new THREE.CylinderGeometry(0.152, 0.152, 0.05, 10, 1, true), 0xffffff, 0, -0.01, 0),
    B(0.2, 0.025, 0.07, 0x333333, 0, 0.0, 0.15),                        // visor / peak
  ]);
  // ---- plastic stool (square frustum) + low table ----
  const stoolGeo = merge([
    part(new THREE.CylinderGeometry(0.17, 0.21, 0.04, 4), 0xffffff, 0, 0.25, 0, 0, Math.PI / 4),
    part(new THREE.CylinderGeometry(0.19, 0.23, 0.23, 4, 1, true), 0xdddddd, 0, 0.115, 0, 0, Math.PI / 4),
  ]);
  const tableGeo = merge([
    B(0.62, 0.04, 0.62, 0xffffff, 0, 0.44, 0),
    B(0.58, 0.06, 0.58, 0xdddddd, 0, 0.40, 0),
    B(0.04, 0.40, 0.04, 0xcccccc, -0.26, 0.2, -0.26), B(0.04, 0.40, 0.04, 0xcccccc, 0.26, 0.2, -0.26),
    B(0.04, 0.40, 0.04, 0xcccccc, -0.26, 0.2, 0.26), B(0.04, 0.40, 0.04, 0xcccccc, 0.26, 0.2, 0.26),
    Cy(0.06, 0.05, 0.12, 8, 0xd8c8a0, -0.12, 0.52, 0.08),               // tea glass / chopstick tube
    Cy(0.03, 0.03, 0.10, 6, 0xc8462a, 0.14, 0.51, -0.1),                // chilli sauce
  ]);
  // ---- quang gánh: two round baskets + bamboo pole + produce ----
  const qgGeo = (function () {
    const gs = [];
    const BAMBOO = 0xb89a5a, WICKER = 0x9a7a48;
    for (const s of [-0.7, 0.7]) {
      gs.push(Cy(0.30, 0.24, 0.26, 10, WICKER, s, 0.13, 0));
      gs.push(Cy(0.33, 0.33, 0.03, 10, 0x7d6038, s, 0.27, 0));          // tray rim
      for (let k = 0; k < 5; k++) {
        const a = k * 1.3 + s, r = 0.12 * (k % 3);
        gs.push(part(new THREE.IcosahedronGeometry(0.09, 0), [0x7fb23a, 0xf0b428, 0xe86a1c, 0x5f9a2e, 0xd8402a][k],
          s + Math.cos(a) * r, 0.33, Math.sin(a) * r));
      }
      for (const a of [0, 2.1, 4.2]) {
        gs.push(Cy(0.008, 0.008, 0.95, 3, 0x5a4a30, s + Math.cos(a) * 0.14, 0.74, Math.sin(a) * 0.14,
          Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3));
      }
    }
    gs.push(Cy(0.03, 0.03, 2.1, 6, BAMBOO, 0, 0.32, 0.36, 0, 0, Math.PI / 2 + 0.05));   // pole on the ground beside
    gs.push(part(new THREE.ConeGeometry(0.24, 0.13, 12, 1, true), 0xe7dcae, 0.0, 0.07, 0.65, Math.PI));  // nón lá on the ground
    return merge(gs);
  })();
  // ---- glass-cabinet street cart (bánh mì / xôi), tinted frame ----
  const cartGeo = merge([
    B(1.30, 0.70, 0.62, 0xffffff, 0, 0.62, 0),                          // body (tinted)
    B(1.26, 0.48, 0.56, 0x9fc4cf, 0, 1.21, 0),                          // glass case
    B(1.32, 0.04, 0.64, 0xffffff, 0, 1.47, 0),                          // case lid
    B(1.0, 0.10, 0.36, 0xd9a050, 0, 1.03, 0),                           // bread / goods inside
    B(0.36, 0.06, 0.48, 0xaaaaaa, 0, 0.98, 0),
    Cy(0.20, 0.20, 0.05, 10, TIRE, -0.45, 0.2, 0.34, Math.PI / 2), Cy(0.20, 0.20, 0.05, 10, TIRE, 0.45, 0.2, 0.34, Math.PI / 2),
    Cy(0.20, 0.20, 0.05, 10, TIRE, -0.45, 0.2, -0.34, Math.PI / 2), Cy(0.20, 0.20, 0.05, 10, TIRE, 0.45, 0.2, -0.34, Math.PI / 2),
    B(0.04, 0.04, 0.7, DARK, 0.72, 0.9, 0),                             // push handle
    Cy(0.012, 0.012, 1.0, 4, DARK, -0.55, 1.95, 0.0), Cy(0.012, 0.012, 1.0, 4, DARK, 0.55, 1.95, 0.0),
    part(new THREE.ConeGeometry(0.95, 0.35, 8, 1, true), 0xd84a3a, 0, 2.55, 0),   // umbrella
  ]);
  // ---- potted plant: terracotta/glazed pot + foliage ----
  const plantGeo = merge([
    Cy(0.24, 0.17, 0.38, 10, 0xb0603a, 0, 0.19, 0),
    Cy(0.25, 0.25, 0.04, 10, 0x8a4a2c, 0, 0.38, 0),
    part(new THREE.IcosahedronGeometry(0.32, 1), 0x3f7a32, 0, 0.72, 0),
    part(new THREE.IcosahedronGeometry(0.22, 0), 0x4f8f3a, 0.16, 0.95, 0.05),
    part(new THREE.IcosahedronGeometry(0.2, 0), 0x2f6a2a, -0.14, 0.88, -0.1),
    Cy(0.02, 0.02, 0.4, 4, 0x5a4a30, 0, 0.5, 0),
  ]);
  // ---- AC condenser (front = +z, wall at -z) ----
  const acGeo = merge([
    B(0.80, 0.55, 0.28, 0xdedfd8, 0, 0, 0),
    Cy(0.2, 0.2, 0.02, 14, 0x3a3d40, -0.12, 0, 0.145, Math.PI / 2),
    Cy(0.04, 0.04, 0.03, 6, 0x8a8d90, -0.12, 0, 0.15, Math.PI / 2),
    B(0.16, 0.4, 0.01, 0xa8aaa6, 0.27, 0, 0.145),
    B(0.04, 0.04, 0.5, 0x4a4d50, -0.3, -0.3, -0.2), B(0.04, 0.04, 0.5, 0x4a4d50, 0.3, -0.3, -0.2),
    Cy(0.012, 0.012, 1.2, 4, 0xe8e8e0, 0.36, -0.75, -0.08),             // drain pipe hanging down
  ]);
  // ---- laundry rack: rod + hanging clothes (front = +z) ----
  const laundryGeo = (function () {
    const gs = [B(1.8, 0.03, 0.03, 0x5a5e62, 0, 0, 0),
      B(0.03, 0.03, 0.6, 0x5a5e62, -0.85, 0, -0.3), B(0.03, 0.03, 0.6, 0x5a5e62, 0.85, 0, -0.3)];
    const CL = [0xd03a3a, 0xf2f0ea, 0x3a62b0, 0xe8c040, 0xe07aa0, 0x4a9a5a, 0x7a5a9a, 0x2a2a30, 0x9ac8e8];
    let x = -0.8, k = 0;
    while (x < 0.75) {
      const w = 0.25 + ((k * 37) % 5) * 0.06, h = 0.4 + ((k * 53) % 4) * 0.13;
      if (x + w > 0.85) break;
      const shirt = k % 3 === 0;
      gs.push(B(w, h, 0.015, CL[(k * 5 + 2) % CL.length], x + w / 2, -h / 2 - 0.02, 0, 0, 0, ((k % 2) - 0.5) * 0.06));
      if (shirt) gs.push(B(w + 0.18, 0.12, 0.015, CL[(k * 5 + 2) % CL.length], x + w / 2, -0.1, 0.002));
      gs.push(part(new THREE.TorusGeometry(0.03, 0.006, 3, 6, Math.PI), 0x88888a, x + w / 2, 0.0, 0));  // hanger hook
      x += w + 0.06; k++;
    }
    return merge(gs);
  })();
  // ---- wall hardware: roller shutter panel (unit box, corrugated texture) ----
  const shutTex = (function () {
    const cv = document.createElement('canvas'); cv.width = 32; cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = '#c9cbc8'; g.fillRect(0, 0, 32, 128);
    for (let y = 0; y < 128; y += 4) {
      g.fillStyle = '#8f9290'; g.fillRect(0, y, 32, 1);
      g.fillStyle = '#e8e9e6'; g.fillRect(0, y + 2, 32, 1);
    }
    for (let i = 0; i < 40; i++) {   // rust / grime specks
      g.fillStyle = `rgba(${90 + (i * 7) % 60},${60 + (i * 3) % 30},40,0.25)`;
      g.fillRect((i * 13) % 32, (i * 29) % 128, 2, 3 + (i % 4));
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  const shutterGeo = new THREE.BoxGeometry(1, 1, 1);
  {   // tile the ribs vertically ~6 per metre regardless of scale (approx: unit uv * 2)
    const uv = shutterGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * 2);
  }
  const matShutter = new THREE.MeshStandardMaterial({ map: shutTex, roughness: 0.55, metalness: 0.45 });

  // ---- cables / knots ----
  const cableGeo = new THREE.CylinderGeometry(1, 1, 1, 3, 1, true);
  cableGeo.rotateZ(-Math.PI / 2); cableGeo.translate(0.5, 0, 0);       // unit length along +X from origin
  const knotGeo = (function () {
    const gs = [];
    const ico = new THREE.IcosahedronGeometry(0.42, 1);
    const p = ico.attributes.position;
    for (let i = 0; i < p.count; i++) {       // lumpy bundle
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const f = 0.75 + 0.35 * Math.abs(Math.sin(x * 9.1 + y * 5.3) * Math.cos(z * 7.7 - y * 3.1));
      p.setXYZ(i, x * f * 1.25, y * f * 0.75, z * f);
    }
    gs.push(part(ico, 0x1a1c1f));
    gs.push(part(new THREE.TorusGeometry(0.34, 0.035, 4, 12), 0x202226, 0.1, -0.35, 0.05, 0.3, 0.4, 0));
    gs.push(part(new THREE.TorusGeometry(0.26, 0.03, 4, 10), 0x18191c, -0.15, -0.42, -0.1, -0.4, 1.2, 0.2));
    gs.push(part(new THREE.TorusGeometry(0.22, 0.03, 4, 10), 0x1d1f22, 0.2, -0.55, 0.0, 0.1, 0.2, 0.5));
    gs.push(B(0.22, 0.3, 0.14, 0x8c9094, -0.05, 0.38, 0.22));          // junction box
    gs.push(B(0.16, 0.2, 0.12, 0x5d6268, 0.22, 0.2, -0.2));
    return merge(gs);
  })();

  // ---- trees + lamps ----
  const trunkGeo = merge([
    Cy(0.19, 0.24, 1.15, 7, 0xeae8e0, 0, 0.575, 0),                     // whitewash (vôi quét gốc)
    Cy(0.17, 0.19, 3.1, 7, 0x5b4632, 0, 2.7, 0),
    Cy(0.06, 0.1, 1.6, 5, 0x5b4632, 0.45, 4.4, 0.1, 0, 0, -0.6),
    Cy(0.06, 0.1, 1.5, 5, 0x5b4632, -0.4, 4.3, -0.2, 0.3, 0, 0.6),
    // code125 VIEC loi24: the old flat grey pit plate read as a floating
    // plinth. Real planter instead - stone rim block, soil bed proud of it,
    // two grass tufts - flush with the pavement (rim 0.22 m ≈ kerb height).
    // Only 4 boxes: this geo is instanced city-wide, tri budget is tight.
    B(1.2, 0.22, 1.2, 0xa8a294, 0, 0.11, 0),                             // planter rim block
    B(0.94, 0.12, 0.94, 0x4a3a28, 0, 0.24, 0),                           // soil bed proud of the rim
    B(0.16, 0.16, 0.16, 0x4f8a3a, 0.26, 0.32, 0.2),                      // grass tuft
    B(0.14, 0.18, 0.14, 0x457c33, -0.24, 0.33, -0.18),                   // grass tuft
  ]);
  const treeGeo = (function () {
    const gs = [trunkGeo];
    const blobs = [[0, 5.6, 0, 1.9], [1.3, 5.0, 0.6, 1.4], [-1.2, 5.1, -0.5, 1.45], [0.3, 4.8, -1.3, 1.25],
      [-0.4, 4.9, 1.25, 1.25], [0.2, 6.5, 0.2, 1.3]];
    blobs.forEach((b, i) => gs.push(part(new THREE.IcosahedronGeometry(b[3], 1),
      [0x3f7a34, 0x4c8a3c, 0x356b2e, 0x467f37, 0x3a7431, 0x5a9440][i], b[0], b[1], b[2])));
    return merge(gs);
  })();
  const LAMP_H = 8.6, ARM = 1.7;
  const lampPoleGeo = merge([
    Cy(0.08, 0.13, LAMP_H, 8, 0x58635c, 0, LAMP_H / 2, 0),
    Cy(0.18, 0.2, 0.9, 8, 0x4a524c, 0, 0.45, 0),                        // base
    B(0.05, 0.05, ARM, 0x58635c, 0, LAMP_H - 0.05, ARM / 2, 0.12),      // arm reaching +z
    B(0.04, 0.04, 0.9, 0x58635c, 0, LAMP_H - 0.45, 0.4, -0.75),         // brace
  ]);
  const lampHeadGeo = merge([
    B(0.26, 0.12, 0.62, 0x6a706c, 0, 0, 0),
    B(0.22, 0.04, 0.5, 0xffffff, 0, -0.07, 0),                          // lens
  ]);
  const matLampHead = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xffffff,
    emissive: 0xff9a3a, emissiveIntensity: 0.0, roughness: 0.4, metalness: 0.3 });
  const glowTex = (function () {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,220,170,0.55)');
    gr.addColorStop(1, 'rgba(255,160,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  })();
  const matGlow = new THREE.PointsMaterial({ map: glowTex, color: 0xffa548, size: 4.2, sizeAttenuation: true,
    transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });

  // ---- sign atlas (canvas text) ----
  const ATL = 1024, HW = 256, HH = 80, VW = 96, VH = 384, VY = 640;
  const signUV = { h: [], v: [] };
  const signTex = (function () {
    const cv = document.createElement('canvas'); cv.width = cv.height = ATL;
    const g = cv.getContext('2d');
    g.fillStyle = '#333'; g.fillRect(0, 0, ATL, ATL);
    const fit = (txt, maxW, size, weight) => {
      let s = size;
      do { g.font = `${weight} ${s}px "Arial Narrow", Arial, "Helvetica Neue", sans-serif`; s -= 2; }
      while (g.measureText(txt).width > maxW && s > 8);
    };
    const uv = (x, y, w, h) => [(x + 1) / ATL, 1 - (y + h - 1) / ATL, (w - 2) / ATL, (h - 2) / ATL];
    let k = 0;
    for (let row = 0; row < 8; row++) for (let col = 0; col < 4; col++) {
      const [main, sub] = H_WORDS[k % H_WORDS.length];
      const sc = SCHEMES[(k * 3 + row) % SCHEMES.length];
      const x = col * HW, y = row * HH;
      g.fillStyle = sc[0]; g.fillRect(x, y, HW, HH);
      g.strokeStyle = sc[2]; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, HW - 8, HH - 8);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = sc[1]; fit(main, HW - 24, 44, 'bold'); g.fillText(main, x + HW / 2, y + 32);
      g.fillStyle = sc[2]; fit(sub, HW - 30, 17, 'bold'); g.fillText(sub, x + HW / 2, y + 62);
      signUV.h.push(uv(x, y, HW, HH));
      k++;
    }
    for (let col = 0; col < 10; col++) {
      const words = V_WORDS[col];
      const sc = SCHEMES[(col * 5 + 1) % SCHEMES.length];
      const x = col * VW, y = VY;
      g.fillStyle = sc[0]; g.fillRect(x, y, VW, VH);
      g.strokeStyle = sc[2]; g.lineWidth = 4; g.strokeRect(x + 5, y + 5, VW - 10, VH - 10);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = sc[1];
      const lineH = Math.min(120, (VH - 40) / words.length);
      words.forEach((w, i) => {
        fit(w, VW - 18, Math.min(64, lineH * 0.8), 'bold');
        g.fillText(w, x + VW / 2, y + 20 + lineH * (i + 0.5) + (VH - 40 - lineH * words.length) / 2);
      });
      signUV.v.push(uv(x, y, VW, VH));
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  })();
  const signGeo = new THREE.BoxGeometry(1, 1, 1);
  const matSign = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex,
    emissiveIntensity: 0.06, roughness: 0.55, metalness: 0.0 });
  matSign.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aUvRect;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
  vMapUv = aUvRect.xy + vMapUv * aUvRect.zw;
#endif
#ifdef USE_EMISSIVEMAP
  vEmissiveMapUv = aUvRect.xy + vEmissiveMapUv * aUvRect.zw;
#endif`);
  };
  matSign.customProgramCacheKey = () => 'dressing-sign-atlas';

  // ===================== layers =====================
  const L_cable = layer('cable', cableGeo, matCable, { radius: 150 });
  const L_knot = layer('knot', knotGeo, matV, { radius: 130, low: 0.17, lowR: 34 });
  // parked scooters are the single heaviest dressing layer (~208k tris at the
  // perf.py probe point, 537 inst x 388): under lowfx the rank threshold drops
  // to 0.5*0.32=0.16, keeping ~1/5 of the rows (the kerb rows at rankBase 0.2
  // thin out first) — disclosed in BAO_CAO_Q4.md. Helmets carry their bike's
  // rank, so both layers clear the same threshold together — a helmet never
  // outlives its bike.
  const BIKE_DENS = ctx.lowfx ? 0.32 : 1;
  const L_bike = layer('scooter', scooterGeo, matV, { solid: true, radius: 140, color: true, ground: true, dens: BIKE_DENS, low: 0.19, lowR: 36 });
  const L_helm = layer('helmet', helmetGeo, matPlastic, { solid: true, radius: 80, color: true, dens: BIKE_DENS });
  const L_stool = layer('stool', stoolGeo, matPlastic, { solid: true, radius: 100, color: true, ground: true });
  const L_table = layer('table', tableGeo, matPlastic, { solid: true, radius: 100, color: true, ground: true });
  const L_qg = layer('quanggánh', qgGeo, matV, { radius: 110, ground: true, low: 0.1, lowR: 36 });
  const L_cart = layer('cart', cartGeo, matV, { solid: true, radius: 130, color: true, ground: true });
  const L_plant = layer('plant', plantGeo, matV, { radius: 90, color: true, ground: true, low: 0.1, lowR: 36 });
  const L_ac = layer('ac', acGeo, matV, { radius: 120, dens: ctx.lowfx ? 0.5 : 1, low: 0.16, lowR: 40 });
  const L_laundry = layer('laundry', laundryGeo, matV, { radius: 110, color: true, low: 0.14, lowR: 40 });
  const L_shut = layer('shutter', shutterGeo, matShutter, { radius: 120, color: true });
  const L_sign = layer('sign', signGeo, matSign, { radius: 180, uv: true });
  // VIEC code89: placed-sign log (tools/studio/bien_hieu_test.py) + skip table —
  // a random street sign must not claim a different trade next to a B buy point.
  // { x, z, r, keep }: within r of (x,z) only signs whose word includes one of
  // `keep` survive; keep = [] drops every random sign there. rng draws are never
  // skipped, so the rest of the seeded world stays byte-identical.
  const signLog = [];
  // VIEC code89 #3 audit (tools/studio/bien_hieu_test.py): 13 buy points had a
  // random sign of a DIFFERENT trade within 6 m. keep = food/repair words that
  // may still pass; everything else there is dropped (draws untouched).
  const FOOD = ['PHỞ', 'CƠM', 'BÚN', 'BÁNH', 'CHÈ', 'XÔI', 'LẨU', 'NƯỚNG', 'NHẬU',
    'GÀ', 'VỊT', 'HẢI SẢN', 'NEM', 'TRỨNG', 'PATE', 'RƯỢU', 'TRÀ', 'CAFÉ'];
  const signSkip = window.__VB_OFF__ ? [] : [   // __VB_OFF__: pre-fix world for before/after shots
    { x: 599, z: -178.4, r: 6, keep: [] },      // Hàng Bạc (tiệm vàng): biển TẠP HOÁ 3.7 m
    { x: 413, z: -116.4, r: 6, keep: [] },      // Hàng Gai: biển BIA HƠI 1.9 m
    { x: 537, z: -375.6, r: 6, keep: [] },      // Hàng Đường: biển CAFE 1.5 m
    { x: 661, z: -561.6, r: 6, keep: [] },      // cầm đồ: biển NHÀ NGHỈ 2.5 m
    { x: 348, z: -302.1, r: 6, keep: FOOD },    // Phở Bát Đàn: biển GIÀY DÉP 2.2 m
    { x: 458, z: -178.1, r: 6, keep: FOOD },    // Ốc luộc Đinh Liệt: biển GIẶT LÀ 1.9 m
    { x: 470, z: -189.4, r: 6, keep: FOOD },    // Cháo sườn bà Hợi: biển NHÀ NGHỈ 1.0 m
    { x: 466, z: -364.6, r: 6, keep: FOOD },    // Bún riêu chị Thu: biển TẠP HOÁ 4.1 m
    { x: 732, z: -437.4, r: 6, keep: FOOD },    // Chè chị Dung: biển ĐIỆN NƯỚC 5.7 m
    { x: 466, z: -550.6, r: 6, keep: FOOD },    // Bún đậu chị Huệ: biển GIẶT LÀ 1.9 m
    { x: 466, z: -612.6, r: 6, keep: FOOD },    // Cháo sườn cô Vân: biển TẠP HOÁ 4.0 m
    { x: 785, z: -303.4, r: 6, keep: ['SỬA', 'XE', 'KHOÁ', 'VÁ'] }, // quán vá xe: biển BIA HƠI 2.3 m
    { x: 613.8, z: -304.3, r: 6, keep: ['BIA'] },                   // quán bia hơi: biển TẠP HOÁ 3.4 m
    // wrong trade hanging right over a stall or a shop
    { x: 475, z: -251.6, r: 6, keep: [] },   // Hàng Đào
    { x: 723, z: -426.4, r: 6, keep: [] },   // Hàng Mã
    { x: 351, z: -302.4, r: 12, keep: [] },   // Hàng Quạt
    { x: 732, z: -65.4, r: 6, keep: [] },   // nem chua rán
    { x: 466, z: -116.6, r: 6, keep: [] },   // bún đậu
    { x: 474, z: -178.6, r: 6, keep: [] },   // cháo sườn
    { x: 466, z: -240.6, r: 6, keep: [] },   // cơm nắm
    { x: 732, z: -313.4, r: 6, keep: [] },   // nem chua rán
    { x: 732, z: -499.4, r: 6, keep: [] },   // bánh rán
    { x: 513.9, z: -178.6, r: 6, keep: [] },  // BUG_050301: nhà nghỉ An Bình — biển PHỞ BÒ
                                              // random đè tên "Nhà nghỉ An Bình" (code96 đã
                                              // dựng lại mặt tiền 513.9,-178.6); quán ăn khác
                                              // không nằm trong 6 m nên không bị ảnh hưởng.
  ];
  const signAllowed = (x, z, word) => {
    for (const s of signSkip)
      if ((x - s.x) * (x - s.x) + (z - s.z) * (z - s.z) < s.r * s.r)
        return s.keep.some((w) => word.includes(w));   // keep:[] drops every sign there
    return true;
  };
  const L_tree = layer('tree', treeGeo, matV, { solid: true, radius: 330, color: true, cast: true, ground: true, low: 0.95, lowR: 75 });
  const L_lamp = layer('lamp', lampPoleGeo, matV, { solid: true, radius: 330, ground: true });
  const L_head = layer('lamphead', lampHeadGeo, matLampHead, { solid: true, radius: 330 });
  const L_glow = layer('glow', new THREE.BufferGeometry(), matGlow, { radius: 480, mirror: true, points: true, nightOnly: true });
  // the light each lamp throws on the ground: without it the streets were black
  const poolGeo = new THREE.PlaneGeometry(13, 13); poolGeo.rotateX(-Math.PI / 2);
  const matPool = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffa548, transparent: true, opacity: 0.42,
    depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const L_pool = layer('lamppool', poolGeo, matPool, { radius: 230, nightOnly: true });
  const LI = (L) => layers.indexOf(L);
  function logG(L, x, z, r) { groundLog.push(LI(L), x, z, r); occAdd(x, z, r); }

  // solid prop footprints recorded during placement: [kind, x, z, halfW, halfL, ry, height]
  // (halfW across the local x axis, halfL along local z); turned into colliders at start()
  const solid = [];
  // one entry per placed bike (LOI code52 #3): solid idx + master instance idx of
  // the bike and its helmet, so the separation pass can move or hide them
  const bikeMeta = [];
  // stool+table clusters that scatter when a vehicle (or a running player) hits them
  const clusters = [];
  // ===================== Old Quarter: faces + existing props =====================
  // faces per (street j, side fs), sorted by x; open-shop widths read from the city shop mesh
  const shops = [];
  city.group.traverse((o) => {
    if (o.isInstancedMesh && o.material === city.shopMat) {
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, _m); _m.decompose(_p, _q, _s);
        shops.push([_p.x, _p.z, _s.x]);
      }
    }
  });
  const faceRows = new Map();
  for (const f of city.oqFaces || []) {
    const j = OQZ.indexOf(Math.round(f.row));
    if (j < 0) continue;
    const key = j * 2 + (f.fs > 0 ? 0 : 1);
    let a = faceRows.get(key); if (!a) faceRows.set(key, a = []);
    let open = false, w = 4.3;
    for (const s of shops) if (Math.abs(s[0] - f.x) < 0.01 && Math.abs(s[1] - f.z) < 0.4) { open = true; w = s[2] + 1.0; break; }
    a.push({ x: f.x, z: f.z, fs: f.fs, open, w, dist: Math.abs(f.z - OQZ[j]) });
  }
  for (const a of faceRows.values()) a.sort((p, q) => p.x - q.x);
  function faceNear(j, fs, x) {
    const a = faceRows.get(j * 2 + (fs > 0 ? 0 : 1));
    if (!a) return null;
    let best = null, bd = 1e9;
    for (const f of a) { const d = Math.abs(f.x - x); if (d < bd) { bd = d; best = f; } }
    return bd < 3.2 ? best : null;
  }

  // code108 L2: the three near-whites dimmed — at night the whole parked row
  // used to glare white under the lamp pools
  const BIKE_COLS = [0xb5453c, 0x3d6a96, 0x4a8a58, 0xc99a3e, 0x6d5590, 0x5a6068, 0xb9b5ab,
    0x1e1f22, 0xc9c7c1, 0x9b1d22, 0x2c4f8a, 0x8f9398, 0x7a2238, 0xcab596];
  const HELM_COLS = [0xf2f2ee, 0xd02a2a, 0xf0c020, 0xf28ab8, 0x2a5ab8, 0x1a1a1a, 0x7ad0e0, 0x8a5a2a];
  // existing low-poly parked bikes from 20_city.js: upgrade them to the detailed
  // model (same transforms + colours) and hide the old mesh(es). LI.motor may be
  // cell-split into LI.motor#cx,cz (perf), so match by name prefix, not one mesh.
  let upgradedBikes = 0;
  city.group.traverse((o) => {
    if (!o.isInstancedMesh || !o.instanceColor) return;
    if (o.name !== 'LI.motor' && !o.name.startsWith('LI.motor#')) return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, _m); _m.decompose(_p, _q, _s);
      o.getColorAt(i, _c);
      _e.setFromQuaternion(_q, 'YXZ');
      // the old rows were parked end-to-end along the kerb at 1 m pitch (overlapping);
      // real Hanoi rows stand side by side, nose to the kerb -> turn them 90 deg
      let x = _p.x, z = _p.z;
      let j = 0;
      for (let q = 1; q < OQZ.length; q++) if (Math.abs(z - OQZ[q]) < Math.abs(z - OQZ[j])) j = q;
      const sd = Math.sign(z - OQZ[j]) || 1;
      z = OQZ[j] + sd * Math.max(4.8, Math.abs(z - OQZ[j]));
      if (placeBike(x, z, Math.PI / 2 * (r01() < 0.5 ? 0 : 2) + (r01() - 0.5) * 0.2, 0, 1, _c.getHex(), r01() * 0.7)) upgradedBikes++;
    }
    o.visible = false;
  });
  // rank ties the helmet's survival to its bike's (same threshold -> they appear
  // and disappear together, no floating helmets when a layer thins)
  function addHelmet(x, z, ry, rank) {
    const onSeat = r01() < 0.7;
    const lx = onSeat ? 0 : (r01() < 0.5 ? -0.29 : 0.29), ly = onSeat ? 1.08 : 1.3, lz = onSeat ? -0.3 + (r01() - 0.5) * 0.2 : 0.5;
    const c = Math.cos(ry), s = Math.sin(ry);
    // draw order matches the pre-tie build exactly (ry, colour, tilt, then the
    // rank draw pushM used to make) so the rng stream — and every later
    // placement in the world — is byte-identical; the drawn value is used only
    // when no rank is given
    const ry2 = ry + r01() * TAU;
    const col = pick(HELM_COLS);
    const rx = onSeat ? (r01() - 0.5) * 0.4 : 0.5;
    const hr = rng();
    addT(L_helm, x + lx * c + lz * s, ly, z - lx * s + lz * c, ry2, 1, 1, 1, col, rank == null ? hr : rank, rx, 0);
  }
  // a row of parked bikes from (x0,z0) along the unit direction (dx,dz); bikes side by side
  // perpendicular=false -> bike axis along the row (parallel parking at the kerb)
  // one parked bike; (ax, az) = its long axis in the ground plane. Both ends are
  // checked (a bike is 1.8 m long) so no wheel pokes onto the asphalt.
  function placeBike(x, z, ryExtra, ax, az, col, rank) {
    const ex = ax * 0.72, ez = az * 0.72;
    if (!okGround(x + ex, z + ez, 0.36, 0.1) || !okGround(x - ex, z - ez, 0.36, 0.1)) return false;
    const ry = Math.atan2(ax, az) + ryExtra;
    const si = solid.length;
    solid.push(['bike', x, z, 0.30, 0.80, ry, 1.1]);
    const mi = L_bike.m.length / 16;
    addT(L_bike, x, 0.03, z, ry, 1, 1, 1, col, rank, 0, (r01() - 0.5) * 0.06);
    logG(L_bike, x + ex, z + ez, 0.36); logG(L_bike, x - ex, z - ez, 0.36);
    let hi = -1;
    if (r01() < 0.32) { hi = L_helm.m.length / 16; addHelmet(x, z, ry, rank); }
    bikeMeta.push({ x, z, ax, az, si, mi, hi });   // no rng draws here (LOI #3)
    return true;
  }
  // a row of bikes standing side by side along (dx,dz), each perpendicular to the row
  function bikeRow(x0, z0, dx, dz, n, along, rankBase) {
    let placed = 0, x = x0, z = z0;
    for (let b = 0; b < n; b++) {
      const nose = r01() < 0.75 ? Math.PI : 0;          // mostly nose-in toward the wall
      if (placeBike(x, z, nose + (r01() - 0.5) * 0.2, dz, -dx, pick(BIKE_COLS), rankBase + r01() * 0.3)) placed++;
      const step = along + r01() * 0.18;
      x += dx * step; z += dz * step;
    }
    return placed;
  }

  // ===================== Old Quarter street dressing =====================
  const POLES_S = [], POLES_N = [];   // per street: pole lists
  for (let j = 0; j <= 9; j++) {
    const zs = OQZ[j];
    const s = [], n = [];
    for (let i = 0; i <= 9; i++) { s.push(OQX[i]); if (i < 9) s.push(OQX[i] + 31); }
    // BUG_134541#2: the N row needs intersection poles too — without them its
    // spans are 62 m and the sag drops the bundle into the signal-head / sign band
    for (let i = 0; i <= 9; i++) { n.push(OQX[i]); if (i < 9) n.push(OQX[i] + 31); }
    POLES_S.push(s.map((x) => [x, zs + 5.8])); POLES_N.push(n.map((x) => [x, zs - 5.8]));
  }
  // ---- cables ----
  function catenary(ax, ay, az, bx, by, bz, sag, r, rank, segsN = 10) {
    let px = ax, py = ay, pz = az;
    for (let i = 1; i <= segsN; i++) {
      const t = i / segsN;
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const y = ay + (by - ay) * t - sag * 4 * t * (1 - t);
      addSeg(L_cable, px, py, pz, x, y, z, r, rank);
      px = x; py = y; pz = z;
    }
  }
  function bundle(ax, az, bx, bz, nStr, yBase, sagBase, lateral) {
    const len = Math.hypot(bx - ax, bz - az);
    const nx = -(bz - az) / len, nz = (bx - ax) / len;
    for (let s = 0; s < nStr; s++) {
      const o0 = (r01() - 0.5) * lateral, o1 = (r01() - 0.5) * lateral;
      const y0 = yBase + (r01() - 0.3) * 1.1, y1 = yBase + (r01() - 0.3) * 1.1;
      const sag = sagBase * (0.6 + r01() * 0.9) * (len / 30);
      const thick = s === 0 ? 0.055 : (r01() < 0.25 ? 0.032 : 0.018);   // one fat tied bundle + strands
      catenary(ax + nx * o0, y0, az + nz * o0, bx + nx * o1, y1, bz + nz * o1, sag, thick, s < 3 ? 0 : r01(),
        len > 25 ? 12 : 8);
    }
  }
  function knotAt(x, z) {
    const nK = 1 + (r01() < 0.6 ? 1 : 0) + (r01() < 0.25 ? 1 : 0);
    for (let k = 0; k < nK; k++) {
      const a = r01() * TAU, rr = 0.18 + r01() * 0.2;
      const s = 0.7 + r01() * 0.6;
      addT(L_knot, x + Math.cos(a) * rr, 5.0 + r01() * 1.4, z + Math.sin(a) * rr, r01() * TAU,
        s, s * (0.8 + r01() * 0.5), s, null, k === 0 ? 0 : r01(), (r01() - 0.5) * 0.4, (r01() - 0.5) * 0.4);
    }
  }
  for (let j = 0; j <= 9; j++) {
    const zs = OQZ[j];
    const S = POLES_S[j], Nn = POLES_N[j];
    for (let i = 0; i < S.length - 1; i++) bundle(S[i][0], S[i][1], S[i + 1][0], S[i + 1][1], 5 + ((r01() * 4) | 0), 5.6, 0.8, 0.5);
    for (let i = 0; i < Nn.length - 1; i++) bundle(Nn[i][0], Nn[i][1], Nn[i + 1][0], Nn[i + 1][1], 4 + ((r01() * 3) | 0), 5.5, 0.7, 0.45);
    // across the street at every block-centre pole pair + a few diagonals
    for (let i = 0; i < 9; i++) {
      const xc = OQX[i] + 31;
      bundle(xc, zs - 5.8, xc + (r01() - 0.5) * 3, zs + 5.8, 2 + ((r01() * 3) | 0), 5.8, 0.5, 0.3);
      if (r01() < 0.5) bundle(xc, zs - 5.8, xc + 10 + r01() * 12, zs + 5.8, 1 + ((r01() * 2) | 0), 5.6, 0.6, 0.2);
    }
    // service drops: pole -> facades (each house is fed from the nearest pole)
    for (const [P, fs] of [[S, -1], [Nn, 1]]) {
      for (const [px, pz] of P) {
        const nD = 2 + ((r01() * 4) | 0);
        for (let d = 0; d < nD; d++) {
          const sideFs = r01() < 0.75 ? fs : -fs;       // mostly own side, some cross the street
          const f = faceNear(j, sideFs, px + (r01() - 0.5) * 26);
          if (!f) continue;
          const hy = 3.6 + r01() * 3.2;
          catenary(px, 5.3 + r01() * 1.0, pz, f.x + (r01() - 0.5) * 2, hy, f.z + f.fs * 0.06,
            0.25 + r01() * 0.6, 0.016, r01(), 6);
        }
        knotAt(px, pz);
      }
    }
  }

  // ---- per-street sidewalk life ----
  const STOOL_COLS = [0x2f63b8, 0xc8302c, 0x2f63b8, 0xc8302c, 0x3a8acb, 0xd2452a];
  const TABLE_COLS = [0x2f63b8, 0xc8302c, 0xb9bec4, 0x3a8acb];
  const CART_COLS = [0x3f7fb5, 0xd84a3a, 0x3f9a62, 0xe8c040, 0xe6e6e0];
  function stoolCluster(cx, cz, dirX, dirZ) {
    // low table + 3..6 stools around it; skip quietly if it doesn't fit.
    // Master instance indices are recorded so the cluster can be scattered
    // (knocked away) at runtime and put back afterwards.
    if (!okGround(cx, cz, 0.55, 0.15)) return false;
    const cl = { x: cx, z: cz, hw: 0.85, ti: [], si: [], state: 0, awayT: 0, t2: 0, box: null };
    const tc = pick(TABLE_COLS), rk = r01();
    addT(L_table, cx, 0.03, cz, r01() * 0.4, 1, 1, 1, tc, rk);
    cl.ti.push(L_table.m.length / 16 - 1);
    logG(L_table, cx, cz, 0.45);
    const se = ['stool', cx, cz, 0.85, 0.85, 0, 0.6];
    se.__cl = cl;                       // link to the collider box (buildPropColliders)
    solid.push(se);
    const nS = 3 + ((r01() * 4) | 0);
    const sc = r01() < 0.6 ? pick(STOOL_COLS) : null;
    for (let s = 0; s < nS; s++) {
      const a = (s / nS) * TAU + r01() * 0.5, rr = 0.62 + r01() * 0.18;
      const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
      if (!okGround(x, z, 0.18, 0.1)) continue;
      addT(L_stool, x, 0.03, z, r01() * TAU, 1, 1, 1, sc ?? pick(STOOL_COLS), rk);
      cl.si.push(L_stool.m.length / 16 - 1);
      logG(L_stool, x, z, 0.2);
    }
    // a stack of spare stools against the wall side
    if (r01() < 0.4) {
      const x = cx + dirX * 1.4 + (r01() - 0.5), z = cz + dirZ * 1.4;
      if (okGround(x, z, 0.24, 0.1)) {
        const c = pick(STOOL_COLS);
        for (let h = 0; h < 3 + ((r01() * 4) | 0); h++) {
          addT(L_stool, x, 0.03 + h * 0.07, z, 0.1 * h, 1, 1, 1, c, rk);
          cl.si.push(L_stool.m.length / 16 - 1);
        }
        logG(L_stool, x, z, 0.24);
      }
    }
    clusters.push(cl);
    return true;
  }
  for (let j = 0; j <= 9; j++) {
    const zs = OQZ[j];
    for (const fs of [1, -1]) {             // fs=+1: houses north of the street (sidewalk at z < zs)
      const toWall = -fs;                    // sidewalk direction away from the road (z sign)
      for (let i = 0; i < 9; i++) {
        const xa = OQX[i] + 7, xb = OQX[i + 1] - 7;
        // extra kerb-side bikes filling gaps between the existing rows
        for (let t = 0; t < 2; t++) {
          const x0 = xa + r01() * (xb - xa - 6);
          // bug153 #2: pitch 0.78..0.96 < bike footprint 0.88 (bars+nose jitter) -> corners interpenetrated
          bikeRow(x0, zs + toWall * (4.8 + r01() * 0.25), 1, 0, 3 + ((r01() * 7) | 0), 1.05, t * 0.25);
        }
        // stool clusters (street food / trà đá)
        const nC = r01() < 0.7 ? 1 + ((r01() * 2) | 0) : 0;
        for (let c = 0; c < nC; c++) {
          const x = xa + 2 + r01() * (xb - xa - 4);
          const f = faceNear(j, fs, x);
          const maxD = f ? f.dist - (f.open ? 1.6 : 0.9) : 6.0;
          const d = Math.min(maxD, 4.6 + r01() * 1.2);
          stoolCluster(x, zs + toWall * d, 0, toWall);
        }
        // quang gánh / cart
        if (r01() < 0.45) {
          const x = xa + r01() * (xb - xa), z = zs + toWall * (4.3 + r01() * 0.6);
          if (okGround(x, z, 0.75, 0.15)) { addT(L_qg, x, 0.03, z, r01() * 0.4 - 0.2, 1, 1, 1, null, r01() * 0.8); logG(L_qg, x, z, 0.75); }
        }
        if (r01() < 0.35) {
          const x = xa + r01() * (xb - xa), z = zs + toWall * 4.55;
          if (okGround(x, z, 0.75, 0.15)) {
            const cry = (r01() < 0.5 ? 0 : Math.PI) + (r01() - 0.5) * 0.2;
            addT(L_cart, x, 0.03, z, cry, 1, 1, 1, pick(CART_COLS), r01() * 0.6);
            solid.push(['cart', x, z, 0.72, 0.34, cry, 1.5]);
            logG(L_cart, x, z, 0.75);
            if (r01() < 0.7) stoolCluster(x + (r01() < 0.5 ? -1.8 : 1.8), z + toWall * 0.4, 0, toWall);
          }
        }
      }
      // facade-mounted dressing for every house on this row
      const row = faceRows.get(j * 2 + (fs > 0 ? 0 : 1)) || [];
      for (const f of row) {
        const out = f.fs;                     // outward normal z sign
        const ryF = out > 0 ? 0 : Math.PI;    // +z local faces the street
        const half = f.w / 2;
        // potted plants at the wall edge between houses (never in front of the door)
        if (r01() < 0.45) {
          const s = 0.8 + r01() * 0.6;
          const x = f.x + (r01() < 0.5 ? -1 : 1) * (half - 0.05), z = f.z + out * (0.12 + 0.3 * s);
          if (okGround(x, z, 0.3 * s, 0.2)) {
            addT(L_plant, x, 0.03, z, r01() * TAU, s, s * (0.9 + r01() * 0.4), s, r01() < 0.3 ? 0x3a6ab0 : 0xffffff, r01());
            logG(L_plant, x, z, 0.3 * s);
          }
        }
        // roller shutter drum over every open shop; some shutters half down
        if (f.open) {
          addT(L_shut, f.x, 2.62, f.z + out * 0.22, ryF, f.w - 0.9, 0.34, 0.3, pick([0xb8bcbc, 0x8ca0b4, 0x9aa890, 0xc8c2b0]), r01() * 0.9 + 0.1);
          if (r01() < 0.22) {
            const hgt = 0.4 + r01() * 0.9;
            addT(L_shut, f.x, 2.45 - hgt / 2, f.z + out * 0.17, ryF, f.w - 1.0, hgt, 0.04, pick([0xb8bcbc, 0x8ca0b4, 0xc8c2b0]), r01());
          }
        }
        // AC units on the upper floors (1st & 2nd: every OQ house has >= 3 floors)
        const nAC = r01() < 0.75 ? 1 + (r01() < 0.4 ? 1 : 0) : 0;
        for (let a = 0; a < nAC; a++) {
          const fl = 1 + ((r01() * 2) | 0);
          addT(L_ac, f.x + (r01() - 0.5) * (f.w - 1.4), fl * 3.15 + 1.25 + r01() * 0.9, f.z + out * 0.42, ryF, 1, 1, 1, null, r01());
        }
        // laundry on balconies / window racks
        if (r01() < 0.32) {
          const fl = 1 + ((r01() * 2) | 0);
          addT(L_laundry, f.x + (r01() - 0.5) * 0.6, fl * 3.15 + 2.55, f.z + out * (0.75 + r01() * 0.4), ryF,
            Math.min(1.15, (f.w - 0.8) / 1.8), 1, 1, pick([0xffffff, 0xf0e8e0, 0xe8eef8]), r01());
        }
        // vertical blade sign projecting from the facade (reads down the street)
        if (r01() < 0.42) {
          const vi = (r01() * signUV.v.length) | 0;
          const side = r01() < 0.5 ? -1 : 1;
          const h = 1.7 + r01() * 0.8;
          const sy = 4.0 + h / 2 + r01() * 1.6;
          const srk = r01() * 0.9;
          const sx = f.x + side * (half - 0.25), sz = f.z + out * 0.5;
          if (signAllowed(sx, sz, V_WORDS[vi].join(' '))) {
            addT(L_sign, sx, sy, sz, Math.PI / 2, 0.62, h, 0.07, null, srk, 0, 0, signUV.v[vi]);
            // bracket rod into the wall
            addSeg(L_cable, sx, 4.2, f.z, sx, 4.2, f.z + out * 0.85, 0.025, 0);
            signLog.push({ k: 'v', x: sx, z: sz, y: sy, w: V_WORDS[vi].join(' ') });
          }
        }
        // horizontal board: over open shop (below the existing awning signs) or upper-floor banner
        if (r01() < (f.open ? 0.45 : 0.25)) {
          const hi = (r01() * signUV.h.length) | 0;
          const upper = !f.open || r01() < 0.4;
          const w = Math.min(f.w - 0.5, 3.6);
          const y = upper ? 3.15 + 1.9 + r01() * 2.8 : 2.95;
          const rk = r01();
          const hword = H_WORDS[hi % H_WORDS.length][0];
          if (signAllowed(f.x, f.z, hword)) {
            addT(L_sign, f.x, y, f.z + out * (upper ? 0.1 : 0.3), ryF, w, w * 0.3125, 0.06, null, rk, 0, 0, signUV.h[hi]);
            signLog.push({ k: 'h', x: f.x, z: f.z + out * (upper ? 0.1 : 0.3), y, w: hword });
          }
        }
      }
    }
  }
  // N-S lanes: bikes parked along both sides between the street sidewalks
  for (let i = 0; i <= 9; i++) {
    for (let j = 0; j < 9; j++) {
      for (const sd of [-1, 1]) {
        if (r01() < 0.35) continue;
        const z0 = OQZ[j] - 9 - r01() * 6;
        // bug153 #2: same overlap as the E-W kerb rows — widen the pitch;
        // okGround rejects shift, so the downstream rng stream moves (disclosed)
        bikeRow(OQX[i] + sd * (2.6 + r01() * 0.2), z0, 0, -1, 3 + ((r01() * 6) | 0), 1.05, 0.2);
      }
      if (r01() < 0.35) {   // trà đá corner in the lane
        stoolCluster(OQX[i] + (r01() < 0.5 ? -3.2 : 3.2), OQZ[j] - 12 - r01() * 10, 0, 0);
      }
    }
  }

  // LOI code52 #3 — parked-bike separation pass (pure post-pass: zero rng() draws,
  // so every placement above stays byte-identical and only these bikes change).
  // Rules: >= 0.25 m between any two bike footprints (capsules r 0.30, len 1.6 m),
  // none touching a wall / bench / pole / stool / cart, the 1.2 m kerb walkway of
  // every E-W street stays clear (bikes move to the shop side of it) and open
  // shop doorways stay reachable. A bike with no free spot nearby is hidden.
  let bikeSepStats = null;
  {
    const BW = 0.30, BL = 0.80, KEEP = 0.46;
    const GAPD = 2 * BW + 0.25;                       // 0.85: capsule centre distance
    const WALK0 = 3.5, WALK1 = 4.7;                   // 1.2 m kerb walkway, kept bike-free
    // distance between two 2-D segments (closest point, Ericson)
    const segDist = (p0x, p0z, p1x, p1z, p2x, p2z, p3x, p3z) => {
      const ux = p1x - p0x, uz = p1z - p0z, vx = p3x - p2x, vz = p3z - p2z;
      const wx = p0x - p2x, wz = p0z - p2z;
      const a = ux * ux + uz * uz, e = vx * vx + vz * vz, f = vx * wx + vz * wz;
      if (a <= 1e-9 && e <= 1e-9) return Math.hypot(wx, wz);
      const c = ux * wx + uz * wz, b = ux * vx + uz * vz;
      let s = 0, t = 0;
      if (a > 1e-9) {
        if (e > 1e-9) {
          const d = a * e - b * b;
          s = d > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / d)) : Math.min(1, Math.max(0, -c / a));
        } else s = Math.min(1, Math.max(0, -c / a));
      }
      if (e > 1e-9) {
        t = (f + s * b) / e;
        if (t < 0) { t = 0; if (a > 1e-9) s = Math.min(1, Math.max(0, -c / a)); }
        else if (t > 1) { t = 1; if (a > 1e-9) s = Math.min(1, Math.max(0, (b - c) / a)); }
      }
      return Math.hypot(wx + s * ux - t * vx, wz + s * uz - t * vz);
    };
    const occDel = (x, z, r) => {
      const k = Math.floor(x / OC) * 100003 + Math.floor(z / OC);
      const a = occ.get(k); if (!a) return;
      for (let i = 0; i < a.length; i += 3)
        if (a[i] === x && a[i + 1] === z && a[i + 2] === r) { a.splice(i, 3); return; }
    };
    // 4 m grid buckets for the nearby-entry queries (any violation spans < 4 m)
    const bkey = (x, z) => Math.floor(x / OC) * 100003 + Math.floor(z / OC);
    const bucket = (G, x, z, v) => {
      const k = bkey(x, z); let a = G.get(k); if (!a) G.set(k, a = []); a.push(v);
    };
    const nearBuf = [];
    const cellNear = (G, x, z) => {
      nearBuf.length = 0;
      const cx = Math.floor(x / OC), cz = Math.floor(z / OC);
      for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
        const a = G.get((cx + ix) * 100003 + (cz + iz));
        if (a) for (const v of a) nearBuf.push(v);
      }
      return nearBuf;
    };
    const accG = new Map();     // accepted bike capsules {x,z,ex,ez}
    const propG = new Map();    // solid non-bike footprints as AABBs
    for (const s of solid) {
      if (!s || s[0] === 'bike') continue;
      const p = footAABB(s);
      bucket(propG, (p.minx + p.maxx) / 2, (p.minz + p.maxz) / 2, p);
    }
    const faceG = new Map();    // open shop doors {x, hw, dz}
    for (const [fk, row] of faceRows) {
      const j = fk >> 1;
      for (const f of row) {
        if (!f.open) continue;
        const outN = Math.sign(OQZ[j] - f.z) || 1;
        bucket(faceG, f.x, f.z, { x: f.x, hw: f.w / 2 + 0.25, dz: f.z + outN * 0.75 });
      }
    }
    const liB = LI(L_bike);
    let nMoved = 0, nHidden = 0;
    const why = {};
    for (const m of bikeMeta) {
      const ex = m.ax * 0.72, ez = m.az * 0.72;
      const ox = m.x, oz = m.z;
      const o1x = ox + ex, o1z = oz + ez, o2x = ox - ex, o2z = oz - ez;
      occDel(o1x, o1z, 0.36); occDel(o2x, o2z, 0.36);   // re-validate from scratch
      const hxb = Math.abs(m.ax) * BL + Math.abs(m.az) * BW;   // bike AABB halves
      const hzb = Math.abs(m.az) * BL + Math.abs(m.ax) * BW;
      const bad = (x, z, rec) => {
        const no = (w) => { if (rec) rec.push(w); return true; };
        if (city.waterAt(x, z)) return no('water');
        if (roadDist(x + ex, z + ez) < KEEP || roadDist(x - ex, z - ez) < KEEP) return no('road');
        if (!occFree(x, z, 0.36)) return no('occ');
        // no touching walls / benches / poles: bike AABB vs collider boxes, >= 5 cm
        for (const it of city.colliders.query(x, z, 1.15)) {
          if (!(it.maxy > 0.25 && it.miny < 2)) continue;
          const gx = Math.max(0, it.minx - (x - hxb), (x - hxb) - it.maxx);
          const gz = Math.max(0, it.minz - (z - hzb), (z - hzb) - it.maxz);
          if (gx * gx + gz * gz < 0.0025) return no('wall');
        }
        // the 1.2 m kerb walkway of every E-W street stays clear
        if (x > OQX[0] - 3 && x < OQX[9] + 3) {
          for (let j = 0; j <= 9; j++) {
            const oc = Math.abs(z - OQZ[j]);
            if (oc > 7) continue;
            if (oc - hzb < WALK1 && oc + hzb > WALK0) return no('band');
          }
        }
        // open shop doorways stay reachable
        for (const f of cellNear(faceG, x, z))
          if (Math.abs(x - f.x) <= f.hw && Math.abs(z - f.dz) < 0.9) return no('door');
        // >= 0.25 m gap to every accepted bike
        for (const o of cellNear(accG, x, z))
          if (segDist(x - ex, z - ez, x + ex, z + ez, o.x - o.ex, o.z - o.ez, o.x + o.ex, o.z + o.ez) < GAPD) return no('bike');
        // solid props (carts, stool clusters, ...) keep their own gap
        for (const p of cellNear(propG, x, z))
          if (Math.hypot(Math.max(0, p.minx - (x - hxb), (x - hxb) - p.maxx),
                         Math.max(0, p.minz - (z - hzb), (z - hzb) - p.maxz)) < 0.25) return no('prop');
        return false;
      };
      const orec = [];
      const okOrig = !bad(ox, oz, orec);
      if (orec.length) why[orec[0]] = (why[orec[0]] || 0) + 1;
      if (okOrig) {
        const cap = { x: ox, z: oz, ex, ez };
        bucket(accG, ox, oz, cap);
        occAdd(o1x, o1z, 0.36); occAdd(o2x, o2z, 0.36);
        continue;
      }
      // candidate spots: first push out of the kerb walkway, then slide along the
      // row / along the bike axis, then a fixed spiral. All deterministic.
      let pushDy = 0;
      if (ox > OQX[0] - 3 && ox < OQX[9] + 3) {
        for (let j = 0; j <= 9; j++) {
          const oc = oz - OQZ[j], aoc = Math.abs(oc);
          if (aoc > 7) continue;
          if (aoc - hzb < WALK1 && aoc + hzb > WALK0) { pushDy = (Math.sign(oc) || 1) * (WALK1 + 0.05 + hzb - aoc); break; }
        }
      }
      const rx = -m.az, rz = m.ax;                    // row direction (perp. to axis)
      const bases = pushDy ? [[0, pushDy], [0, 0]] : [[0, 0]];
      const slides = [[0, 0], [rx * 0.5, rz * 0.5], [-rx * 0.5, -rz * 0.5], [rx, rz], [-rx, -rz],
        [rx * 1.5, rz * 1.5], [-rx * 1.5, -rz * 1.5], [m.ax * 0.5, m.az * 0.5], [-m.ax * 0.5, -m.az * 0.5],
        [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4],
        [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7], [2.1, 0], [-2.1, 0], [0, 2.1], [0, -2.1]];
      let spot = null;
      for (const [bx2, bz2] of bases) {
        for (const [sx, sz] of slides) {
          const nx = ox + bx2 + sx, nz = oz + bz2 + sz;
          if (!bad(nx, nz)) { spot = [nx, nz]; break; }
        }
        if (spot) break;
      }
      if (spot) {
        const [nx, nz] = spot;
        m.x = nx; m.z = nz;
        solid[m.si][1] = nx; solid[m.si][2] = nz;
        const o = m.mi * 16;
        L_bike.m[o + 12] = nx; L_bike.m[o + 14] = nz;
        L_bike.k[m.mi] = chunkOf(nx, nz);
        if (m.hi >= 0) {
          const h = m.hi * 16;
          L_helm.m[h + 12] += nx - ox; L_helm.m[h + 14] += nz - oz;
          L_helm.k[m.hi] = chunkOf(L_helm.m[h + 12], L_helm.m[h + 14]);
        }
        // keep occupancy + ground log in sync (later placements / tests read both)
        const n1x = nx + ex, n1z = nz + ez, n2x = nx - ex, n2z = nz - ez;
        occAdd(n1x, n1z, 0.36); occAdd(n2x, n2z, 0.36);
        bucket(accG, nx, nz, { x: nx, z: nz, ex, ez });
        for (let i = 0; i < groundLog.length; i += 4) {
          if (groundLog[i] !== liB) continue;
          if (groundLog[i + 1] === o1x && groundLog[i + 2] === o1z) { groundLog[i + 1] = n1x; groundLog[i + 2] = n1z; }
          else if (groundLog[i + 1] === o2x && groundLog[i + 2] === o2z) { groundLog[i + 1] = n2x; groundLog[i + 2] = n2z; }
        }
        nMoved++;
      } else {
        const o = m.mi * 16;
        for (const q of [0, 1, 2, 4, 5, 6, 8, 9, 10]) L_bike.m[o + q] = 0;   // hidden
        if (m.hi >= 0) { const h = m.hi * 16; for (const q of [0, 1, 2, 4, 5, 6, 8, 9, 10]) L_helm.m[h + q] = 0; }
        solid[m.si] = null; m.h = 1;
        nHidden++;
      }
    }
    bikeSepStats = { total: bikeMeta.length, moved: nMoved, hidden: nHidden, why };
  }

  // ===================== boulevards: trees + sodium lamps =====================
  const TREE_TINT = [0xffffff, 0xe8f0d8, 0xd8e8c8, 0xf0f4e0, 0xc8dcb8];
  // occX/occZ: optional override for the canopy occupancy footprint (BUG_165752
  // pushed trunks mirror their occ disc at the ORIGINAL spot so downstream
  // okGround/occFree checks see the same state as the unfixed code).
  function addTree(x, z, s, occX, occZ) {
    if (onBridge(x, z)) return;
    // BUG_150556: the first tree of the Hàng Bè connector lands mid-walk at
    // (311.9,-175.9) on the drawn pedestrian ribbon; drop it. Burn the 6 rng
    // draws it would have consumed so every prop after it stays in place.
    if (Math.hypot(x - 311.9, z + 175.9) < 2) { for (let q = 0; q < 6; q++) r01(); return; }
    addT(L_tree, x, 0.02, z, r01() * TAU, s * (0.9 + r01() * 0.2), s * (0.9 + r01() * 0.25), s * (0.9 + r01() * 0.2),
      pick(TREE_TINT), r01());
    logG(L_tree, x, z, 0.35);
    solid.push(['tree', x, z, 0.3, 0.3, 0, 3.0]);
    occAdd(occX !== undefined ? occX : x, occZ !== undefined ? occZ : z, 2.2 * s);   // canopy footprint keeps trees apart
  }
  // the ramps of Long Biên bridge: what stands on the ground there sticks out of the deck
  const onBridge = (x, z) => x > 895 && x < 1425 && Math.abs(z - LAYOUT.longBien.z) < 9.5;
  function addLamp(x, z, dirX, dirZ, rank) {
    if (onBridge(x, z)) return;
    const ry = Math.atan2(dirX, dirZ);
    addT(L_lamp, x, 0.02, z, ry, 1, 1, 1, null, rank);
    const hx = x + dirX * (ARM - 0.15), hz = z + dirZ * (ARM - 0.15);
    addT(L_head, hx, LAMP_H - 0.12, hz, ry, 1, 1, 1, null, rank);
    addPt(L_glow, hx, LAMP_H - 0.35, hz, rank);
    addT(L_pool, hx, 0.09, hz, 0, 1, 1, 1, null, rank);
    logG(L_lamp, x, z, 0.3);
    solid.push(['lamp', x, z, 0.16, 0.16, 0, LAMP_H]);
  }
  // road polylines with their asphalt half-width (outside the Old Quarter)
  const routes = [];
  {
    const { nodes, edges } = city.roads;
    const inOQ = (n) => n.x >= 319 && n.x <= 879 && n.z <= -59 && n.z >= -619;
    for (const e of edges) {
      if (e.y != null || e.kind === 'lane') continue;
      const a = nodes[e.a], b = nodes[e.b];
      if (inOQ(a) && inOQ(b)) continue;
      if (a.z === LAYOUT.ring.z && b.z === LAYOUT.ring.z) continue;   // ring handled below
      routes.push([a.x, a.z, b.x, b.z, e.w / 2, e.kind]);
    }
    routes.push([LAYOUT.ring.x0 - 420, LAYOUT.ring.z, LAYOUT.ring.x1, LAYOUT.ring.z, 8, 'ring']);
  }
  // BUG_165752: pedestrian ribbons drawn by 20_city.js walkG that are WIDER than
  // the boulevard tree offset hw+1.75 - trunks at hw+1.75 stand mid-pavement on
  // these. [ax,az,bx,bz,halfWidth]; kept in sync with tools/studio/trees_test.py.
  const WALK_RIBS = [
    [304, -178.1, 212.7, -144.6, 5.2],   // Hang Be connector walk (20_city.js walkG)
    [-120, -620, 304, -618.1, 5.2],      // SW connector walk
    [878, -54, 878, 409.9, 5.7],         // A1 arterial shoulder
    [1000, 752, 1000, -150, 5.7],        // A2 arterial shoulder
  ];
  // signed clearance of (x,z) past a ribbon edge: <0 = inside the paved band
  function ribOff(x, z, r) {
    const dx = r[2] - r[0], dz = r[3] - r[1], L2 = dx * dx + dz * dz;
    let t = ((x - r[0]) * dx + (z - r[1]) * dz) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(x - r[0] - dx * t, z - r[1] - dz * t) - r[4];
  }
  for (const [ax, az, bx, bz, hw, kind] of routes) {
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 24) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len, nx = -uz, nz = ux;
    const ring = kind === 'ring';
    const treeStep = ring ? 15 : 13, lampStep = ring ? 34 : 30;
    for (const side of [-1, 1]) {
      // trees on the shoulder / sidewalk
      for (let t = 10 + r01() * 4; t < len - 10; t += treeStep + r01() * 4) {
        const off0 = ring ? 12.0 : hw + 1.75;
        let off = off0, pushed = false;
        // BUG_165752: on streets whose drawn sidewalk ribbon is wider than hw+1.75
        // (the 5.2/5.7 bands in WALK_RIBS) the trunk stood mid-pavement - the
        // Hàng Bè connector defect class. Push such trunks out to the ribbon
        // edge + 0.6 m. Ring curb bands (2.1, tree line deliberately at the
        // outer edge) and park promenades (lake 7/9) are not in the table.
        if (!ring) for (const r of WALK_RIBS)
          if (ribOff(ax + ux * t + nx * side * off0, az + uz * t + nz * side * off0, r) < 0) { off = r[4] + 0.6; pushed = true; break; }
        const x = ax + ux * t + nx * side * off, z = az + uz * t + nz * side * off;
        if (ring && flyover(x, z)) continue;
        if (pushed) {
          // Stream discipline (as BUG_150556): draw consumption must match the
          // unfixed code EXACTLY - 7 draws when the ORIGINAL spot passed the
          // ground/collider checks (1 scale draw here + 6 inside addTree),
          // 0 draws when that spot was rejected. The canopy occ disc must also
          // stay at the ORIGINAL spot: lamp okGround/occFree tests read it, and
          // letting the disc cross an occ cell boundary silently flipped 8 lamp
          // placements on the A1 arterial (each lamp = 1 rng draw), shifting
          // every prop downstream. The disc still covers the pushed trunk
          // (it sits 1.05 m inside the old radius), so gameplay stays honest.
          const ox = ax + ux * t + nx * side * off0, oz = az + uz * t + nz * side * off0;
          if (!okGround(ox, oz, 0.6, 0.6) || hitsCollider(ox, oz, 2.4, 9)) continue;
          const s = 0.85 + r01() * 0.35;
          if (okGround(x, z, 0.6, 0.6) && !hitsCollider(x, z, 2.4, 9)) addTree(x, z, s, ox, oz);
          else { for (let q = 0; q < 6; q++) r01(); occAdd(ox, oz, 2.2 * s); }
          continue;
        }
        if (!okGround(x, z, 0.6, 0.6)) continue;
        if (hitsCollider(x, z, 2.4, 9)) continue;    // canopy clear of walls / piers
        addTree(x, z, ring ? 0.95 + r01() * 0.2 : 0.85 + r01() * 0.35);
      }
      // lamps at the kerb, arm over the road, staggered between the two sides
      for (let t = 8 + (side > 0 ? lampStep / 2 : 0); t < len - 6; t += lampStep) {
        const off = ring ? 9.0 : hw + 0.65;
        const x = ax + ux * t + nx * side * off, z = az + uz * t + nz * side * off;
        if (ring && flyover(x, z)) continue;
        if (!okGround(x, z, 0.3, 0.25)) continue;
        // BUG_015701: the post stood 0.65 m off the kerb - the brief wants >= 1 m.
        // The post now stands at hw+1.1, but EVERY gate above (flyover / ground /
        // occ / the r01 draw) is still judged at the ORIGINAL spot, so the rng
        // stream stays bit-identical. The bridge re-check inside addLamp cannot
        // flip either: no E-W boulevard near the Long Bien band has hw in
        // (8.4, 9.3), and the N-S ones sit far from the x 895/1425 edges.
        const off2 = ring ? 9.0 : hw + 1.1;
        addLamp(ax + ux * t + nx * side * off2, az + uz * t + nz * side * off2, -nx * side, -nz * side, r01() * 0.4);
      }
    }
  }
  // lake promenade: vendors + tea stools on the LAND-side verge (code125 VIEC
  // loi3: the ring used to sit at rx+10, dead centre of the 7 m promenade, so
  // tables and carts blocked the walk; rx+15.2 is the grass verge outside the
  // lamp ring, benches stay on the water-side edge and the path stays clear)
  {
    const lk = LAYOUT.lake;
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * TAU + 0.11 + r01() * 0.12;
      const ox = Math.cos(a), oz = Math.sin(a);
      const x = lk.x + ox * (lk.rx + 15.2), z = lk.z + oz * (lk.rz + 15.2);
      if (k % 2 === 0) {
        if (okGround(x, z, 0.75, 0.3)) { addT(L_qg, x, 0.03, z, -a, 1, 1, 1, null, r01() * 0.7); logG(L_qg, x, z, 0.75); }
      } else stoolCluster(x, z, ox, oz);
    }
  }
  // Train Street cafés: stools along the track edge (both sides, clear of the rails)
  for (let z = -712; z > -972; z -= 9 + r01() * 7) {
    const x = 560 + (r01() < 0.5 ? -1 : 1) * (5.2 + r01() * 0.5);
    if (!city.waterAt(x, z) && !hitsCollider(x, z, 0.5) && occFree(x, z, 0.5)) {
      const c = pick(STOOL_COLS);
      for (let s = 0; s < 3; s++) {
        const zz = z + (s - 1) * 0.55;
        addT(L_stool, x, 0.06, zz, r01() * TAU, 1, 1, 1, c, r01());
        logG(L_stool, x, zz, 0.2);
      }
    }
  }

  layers.forEach(finalize);

  // ===================== code156: near parked bikes -> GLB (wave/air/cub) =====================
  // Parked bikes beyond ~30 m stay the cheap merged boxes. The NEAR_MAX bikes
  // nearest the camera (<=27 m) swap to the real GLB templates (same cache as
  // 36_scooter), baked to two vertex-colour InstancedMeshes per kind: paint
  // parts stay white and take the box layer's per-instance colour, the rest
  // bake their material colour. The box matrix is zeroed but its POSITION kept,
  // so nearScooter()/E-borrow keep working; load failure keeps the boxes.
  // Hysteresis: enter 27 m / leave 33 m + 0.4 s dwell -> no flicker.
  // cub (5934 tri) dropped: at 24 nearby instances it alone could blow the
  // night triangle cap; wave+air still give two distinct silhouettes.
  const NB_KINDS = [['wave', 0.42], ['air', 0.58]];   // weight ~ 1/tris
  const NEAR_MAX = 24, NEAR_R2 = 27 * 27, EXIT_R2 = 33 * 33, NB_DWELL = 0.4;
  const ZERO9 = [0, 1, 2, 4, 5, 6, 8, 9, 10];
  const matNBP = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.28 });
  const matNBR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.12 });
  const swapMap = new Map();          // bikeIdx -> { K, mi, hi, slot, saved, hsaved }
  const dwellT = new Map();           // bikeIdx -> seconds continuously within NEAR_R2
  let nbReady = false, nbT = 0;
  const nbK = NB_KINDS.map(([kind, w]) => ({ kind, w, used: [], ok: false, mp: null, mr: null }));

  function bakeBike(tpl) {
    tpl.updateMatrixWorld(true);
    const paints = [], rests = [];
    tpl.traverse((o) => {
      if (!o.isMesh) return;
      const m0 = Array.isArray(o.material) ? o.material[0] : o.material;
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      const white = !!(m0 && typeof m0.name === 'string' && m0.name.indexOf('paint') === 0);
      const r = white ? 1 : (m0 ? m0.color.r : 1), gr = white ? 1 : (m0 ? m0.color.g : 1), b = white ? 1 : (m0 ? m0.color.b : 1);
      const col = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < col.length; i += 3) { col[i] = r; col[i + 1] = gr; col[i + 2] = b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      (white ? paints : rests).push(g);
    });
    return {
      mp: paints.length ? mergeGeometries(paints, false) : null,
      mr: rests.length ? mergeGeometries(rests, false) : null,
    };
  }

  {
    let nbLeft = nbK.length;
    for (const K of nbK) {
      bikeTpl(K.kind, '').then((tpl) => {
        const baked = bakeBike(tpl);
        const mk = (geo, mat, tint) => {
          const im = new THREE.InstancedMesh(geo, mat, NEAR_MAX);
          im.name = 'dressing_nearbike_' + K.kind + (tint ? '_p' : '_r');
          im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          if (tint) {
            im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NEAR_MAX * 3), 3);
            im.instanceColor.setUsage(THREE.DynamicDrawUsage);
          }
          im.count = 0; im.visible = false;
          im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false;
          im.layers.set(PROP_LAYER);
          group.add(im);
          return im;
        };
        if (baked.mp && baked.mr) { K.mp = mk(baked.mp, matNBP, true); K.mr = mk(baked.mr, matNBR, false); K.ok = true; }
        else console.warn('[dressing] near-bike ' + K.kind + ': bake incomplete, keeping boxes');
      }).catch((e) => {
        console.warn('[dressing] near-bike ' + K.kind + ' load failed, keeping boxes —', (e && e.message) || e);
      }).finally(() => {
        if (--nbLeft === 0) nbReady = nbK.some((K) => K.ok);
      });
    }
  }

  function nbRelease(bi) {
    const rec = swapMap.get(bi);
    if (!rec) return;
    const K = rec.K, u = K.used, at = u.indexOf(bi);
    if (at >= 0) {
      const last = u.pop();
      if (last !== bi) {
        if (at < u.length) {   // dense pack: move the last instance into the freed slot
          const lrec = swapMap.get(last);
          const a = K.mp.instanceMatrix.array, b2 = K.mr.instanceMatrix.array, ca = K.mp.instanceColor.array;
          for (let q = 0; q < 16; q++) { a[at * 16 + q] = a[lrec.slot * 16 + q]; b2[at * 16 + q] = b2[lrec.slot * 16 + q]; }
          for (let q = 0; q < 3; q++) ca[at * 3 + q] = ca[lrec.slot * 3 + q];
          lrec.slot = at;
          // the list must follow the move: splicing here dropped 'last' from the
          // list and shifted the rest, so bikes vanished but still blocked the way
          u[at] = last;
        }
      }
      K.mp.count = K.mr.count = u.length;
      if (!u.length) { K.mp.visible = false; K.mr.visible = false; }
      K.mp.instanceMatrix.needsUpdate = K.mr.instanceMatrix.needsUpdate = true;
      K.mp.instanceColor.needsUpdate = true;
    }
    swapMap.delete(bi);
  }

  function nbSwap(bi) {
    const m = bikeMeta[bi], M = L_bike.M;
    const fi = L_bike.inv[m.mi], o = fi * 16;
    const okK = nbK.filter((K) => K.ok);
    let h = (Math.sin(m.x * 12.9898 + m.z * 78.233) * 43758.5453) % 1;
    if (h < 0) h += 1;
    let acc = 0, K = okK[okK.length - 1];
    for (const k2 of okK) { acc += k2.w; if (h < acc) { K = k2; break; } }
    const slot = K.used.length;
    K.used.push(bi);
    const a = K.mp.instanceMatrix.array, b2 = K.mr.instanceMatrix.array, ca = K.mp.instanceColor.array;
    for (let q = 0; q < 16; q++) { a[slot * 16 + q] = M[o + q]; b2[slot * 16 + q] = M[o + q]; }
    ca[slot * 3] = L_bike.C[fi * 3]; ca[slot * 3 + 1] = L_bike.C[fi * 3 + 1]; ca[slot * 3 + 2] = L_bike.C[fi * 3 + 2];
    const saved = new Float32Array(16);
    for (let q = 0; q < 16; q++) saved[q] = M[o + q];
    for (const q of ZERO9) M[o + q] = 0;                 // hide box, keep position
    let hsaved = null;
    if (m.hi >= 0) {
      const HM = L_helm.M, ho = L_helm.inv[m.hi] * 16;
      hsaved = new Float32Array(16);
      for (let q = 0; q < 16; q++) hsaved[q] = HM[ho + q];
      for (const q of ZERO9) HM[ho + q] = 0;
    }
    swapMap.set(bi, { K, mi: m.mi, hi: m.hi, slot, saved, hsaved });
    K.mp.count = K.mr.count = K.used.length;
    K.mp.visible = K.mr.visible = true;
    K.mp.instanceMatrix.needsUpdate = K.mr.instanceMatrix.needsUpdate = K.mp.instanceColor.needsUpdate = true;
  }

  function nearBikeUpdate(dt) {
    nbT += dt;
    if (nbT < 0.2) return;
    const step = nbT; nbT = 0;
    if (!nbReady || !enabled) return;
    const ps = ctx.player && ctx.player.state;               // player, not camera:
    const px = ps ? ps.x : camera.position.x, pz = ps ? ps.z : camera.position.z;
    const M = L_bike.M;
    let changed = false;
    for (const [bi, rec] of swapMap) {                   // release far ones
      const o = L_bike.inv[rec.mi] * 16;
      const dx = M[o + 12] - px, dz = M[o + 14] - pz;
      if (dx * dx + dz * dz > EXIT_R2) {
        for (let q = 0; q < 16; q++) M[o + q] = rec.saved[q];
        if (rec.hsaved) { const HM = L_helm.M, ho = L_helm.inv[rec.hi] * 16; for (let q = 0; q < 16; q++) HM[ho + q] = rec.hsaved[q]; }
        nbRelease(bi);
        changed = true;
      }
    }
    if (swapMap.size < NEAR_MAX) {
      const cand = [];
      for (let bi = 0; bi < bikeMeta.length; bi++) {
        if (swapMap.has(bi)) { dwellT.delete(bi); continue; }
        const o = L_bike.inv[bikeMeta[bi].mi] * 16;
        if (M[o] === 0 && M[o + 1] === 0 && M[o + 2] === 0) { dwellT.delete(bi); continue; }   // hidden by bikeSep
        const dx = M[o + 12] - px, dz = M[o + 14] - pz, d2 = dx * dx + dz * dz;
        if (d2 > EXIT_R2) { dwellT.delete(bi); continue; }
        dwellT.set(bi, (dwellT.get(bi) || 0) + step);
        if (d2 <= NEAR_R2 && dwellT.get(bi) >= NB_DWELL) cand.push([d2, bi]);
      }
      if (cand.length) {
        cand.sort((a2, b2) => a2[0] - b2[0]);
        const room = NEAR_MAX - swapMap.size;
        for (let i = 0; i < cand.length && i < room; i++) { nbSwap(cand[i][1]); changed = true; }
      }
    }
    if (changed) refresh(true);
  }

  // ===================== code156 VIEC task2: near food carts -> banhmi GLB =====================
  // The city's 13 bánh mì carts (LI.cartBody + LI.cartCan) are a plain white
  // box + tinted umbrella disc. Within NEAR_R2 the box body and canopy hide
  // (position kept, same zero-basis trick as the bikes) and a baked banhmi.glb
  // instance stands in — textured, so uv/normal + the GLB material/map are
  // kept instead of baking to vertex colour. The requested second model
  // mau/xe_hang.glb is NOT in assets/muon, so "alternate two types" degrades
  // to banhmi-near / box-far; a load failure keeps the boxes, no error.
  // Same hysteresis as near-bikes: enter 27 m / leave 33 m + 0.4 s dwell.
  const NC_MAX = 6, NC_S = 2.3;   // 13 carts city-wide; model bbox 0.8x1.0x0.44 (h=umbrella top)
  const ncSwapMap = new Map();    // cartIdx -> { slot, bSaved, cSaved }
  const ncDwell = new Map();      // cartIdx -> seconds continuously within NEAR_R2
  const ncUsed = [];              // cartIdx per instance slot (dense)
  const ncParts = [];             // one InstancedMesh per banhmi material
  let ncReady = false, ncT = 0;
  const cartList = [];            // { x, z, ry, bIM, bI, cIM, cI }
  {
    const B = [], C = [];
    city.group.traverse((o) => {
      if (!o.isInstancedMesh) return;
      if (o.name === 'LI.cartBody' || o.name.startsWith('LI.cartBody#')) B.push(o);
      else if (o.name === 'LI.cartCan' || o.name.startsWith('LI.cartCan#')) C.push(o);
    });
    // body uses stripC(LI.cart), canopy LI.cart — same order; pair canopy by position
    const canAt = new Map();
    for (const im of C) for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, _m); _m.decompose(_p, _q, _s);
      canAt.set(_p.x.toFixed(2) + '|' + _p.z.toFixed(2), { im, i });
    }
    for (const im of B) for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, _m); _m.decompose(_p, _q, _s);
      _e.setFromQuaternion(_q, 'YXZ');
      const c = canAt.get(_p.x.toFixed(2) + '|' + _p.z.toFixed(2));
      cartList.push({ x: _p.x, z: _p.z, ry: _e.y, bIM: im, bI: i, cIM: c ? c.im : null, cI: c ? c.i : -1 });
    }
  }
  {
    const byMat = new Map();
    new GLTFLoader().loadAsync('assets/muon/banhmi.glb').then((g) => {
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        const m0 = Array.isArray(o.material) ? o.material[0] : o.material;
        let geo = o.geometry.clone();
        geo.applyMatrix4(o.matrixWorld);
        for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
        if (!byMat.has(m0.uuid)) byMat.set(m0.uuid, { mat: m0, gs: [] });
        byMat.get(m0.uuid).gs.push(geo.index ? geo.toNonIndexed() : geo);
      });
      for (const { mat, gs } of byMat.values()) {
        const geo = gs.length === 1 ? gs[0] : mergeGeometries(gs, false);
        const im = new THREE.InstancedMesh(geo, mat, NC_MAX);
        im.name = 'dressing_nearcart';
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.count = 0; im.visible = false;
        im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false;
        im.layers.set(PROP_LAYER);
        group.add(im);
        ncParts.push(im);
      }
      ncReady = ncParts.length > 0;
    }).catch((e) => {
      console.warn('[dressing] near-cart banhmi load failed, keeping boxes —', (e && e.message) || e);
    });
  }
  const _ncM = new THREE.Matrix4(), _ncP = new THREE.Vector3(), _ncQ = new THREE.Quaternion(), _ncS = new THREE.Vector3(NC_S, NC_S, NC_S);

  function ncHide(rec, on) {
    const pairs = [[rec.bIM, rec.bI, rec.bSaved], [rec.cIM, rec.cI, rec.cSaved]];
    for (const [im, i, saved] of pairs) {
      if (!im || i < 0) continue;
      const a = im.instanceMatrix.array, o = i * 16;
      if (on) {
        for (let q = 0; q < 16; q++) saved[q] = a[o + q];
        for (const z of ZERO9) a[o + z] = 0;            // hide box, keep position
      } else for (let q = 0; q < 16; q++) a[o + q] = saved[q];
      im.instanceMatrix.needsUpdate = true;
    }
  }

  function ncSwap(ci) {
    const c = cartList[ci];
    const slot = ncUsed.length;
    ncUsed.push(ci);
    _ncP.set(c.x, 0, c.z);
    _ncQ.setFromEuler(_e.set(0, c.ry, 0));
    _ncM.compose(_ncP, _ncQ, _ncS);
    const bSaved = new Float32Array(16), cSaved = new Float32Array(16);
    for (const im of ncParts) { im.setMatrixAt(slot, _ncM); im.instanceMatrix.needsUpdate = true; }
    const rec = { slot, bSaved, cSaved, bIM: c.bIM, bI: c.bI, cIM: c.cIM, cI: c.cI };
    ncHide(rec, true);
    ncSwapMap.set(ci, rec);
    for (const im of ncParts) { im.count = ncUsed.length; im.visible = true; }
  }

  function ncRelease(ci) {
    const rec = ncSwapMap.get(ci);
    if (!rec) return;
    ncHide(rec, false);
    const at = ncUsed.indexOf(ci);
    if (at >= 0) {
      const last = ncUsed.pop();
      if (last !== ci && at < ncUsed.length) {         // dense pack: move last into the freed slot
        const lrec = ncSwapMap.get(last);
        for (const im of ncParts) {
          const a = im.instanceMatrix.array;
          for (let q = 0; q < 16; q++) a[at * 16 + q] = a[lrec.slot * 16 + q];
          im.instanceMatrix.needsUpdate = true;
        }
        lrec.slot = at;
        ncUsed[at] = last;                             // same slip as the parked bikes: follow the move
      }
      for (const im of ncParts) {
        im.count = ncUsed.length;
        if (!ncUsed.length) im.visible = false;
      }
    }
    ncSwapMap.delete(ci);
  }

  function nearCartUpdate(dt) {
    ncT += dt;
    if (ncT < 0.2) return;
    const step = ncT; ncT = 0;
    if (!ncReady || !enabled) return;
    const ps = ctx.player && ctx.player.state;
    const px = ps ? ps.x : camera.position.x, pz = ps ? ps.z : camera.position.z;
    for (const ci of [...ncSwapMap.keys()]) {          // release far ones
      const c = cartList[ci];
      const dx = c.x - px, dz = c.z - pz;
      if (dx * dx + dz * dz > EXIT_R2) { ncRelease(ci); ncDwell.delete(ci); }
    }
    if (ncUsed.length < NC_MAX) {
      const cand = [];
      for (let ci = 0; ci < cartList.length; ci++) {
        if (ncSwapMap.has(ci)) { ncDwell.delete(ci); continue; }
        const c = cartList[ci];
        const dx = c.x - px, dz = c.z - pz, d2 = dx * dx + dz * dz;
        if (d2 > EXIT_R2) { ncDwell.delete(ci); continue; }
        ncDwell.set(ci, (ncDwell.get(ci) || 0) + step);
        if (d2 <= NEAR_R2 && ncDwell.get(ci) >= NB_DWELL) cand.push([d2, ci]);
      }
      if (cand.length) {
        cand.sort((a2, b2) => a2[0] - b2[0]);
        const room = NC_MAX - ncUsed.length;
        for (let i = 0; i < cand.length && i < room; i++) ncSwap(cand[i][1]);
      }
    }
  }

  // ===================== knock-away stools (light plastic flies when hit) =====================
  // Resolve each cluster's instance slots now that finalize() sorted the master
  // arrays, and snapshot the home matrices so a scattered cluster can be put
  // back once the player has wandered off (>80 m for >40 s).
  for (const cl of clusters) {
    cl.items = [];
    for (const fi of cl.ti) cl.items.push({ L: L_table, fi: L_table.inv[fi], m: null, cr: 1, cg: 1, cb: 1 });
    for (const fi of cl.si) cl.items.push({ L: L_stool, fi: L_stool.inv[fi], m: null, cr: 1, cg: 1, cb: 1 });
    delete cl.ti; delete cl.si;
    for (const it of cl.items) {
      const o = it.fi * 16;
      it.m = new Float32Array(16);
      for (let q = 0; q < 16; q++) it.m[q] = it.L.M[o + q];
      const c3 = it.fi * 3;
      it.cr = it.L.C[c3]; it.cg = it.L.C[c3 + 1]; it.cb = it.L.C[c3 + 2];
    }
  }
  // pooled flying props: two InstancedMeshes (stool / table), fixed 24 slots,
  // no per-frame allocation
  const FLY_MAX = 24;
  const flyMesh = {};
  for (const kind of ['stool', 'table']) {
    const im = new THREE.InstancedMesh(kind === 'stool' ? stoolGeo : tableGeo, matPlastic, FLY_MAX);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(FLY_MAX * 3), 3);
    im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    im.count = 0; im.visible = false; im.frustumCulled = false;
    im.receiveShadow = true; im.userData.noCast = true;
    im.layers.set(PROP_LAYER);
    im.name = 'dressing_fly_' + kind;
    group.add(im);
    flyMesh[kind] = im;
  }
  const flyers = [];
  for (let i = 0; i < FLY_MAX; i++) flyers.push({ on: false, rest: false, cl: null, it: null, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, m: new Float32Array(16) });
  let flyBusy = false;
  const SHOUTS = [
    ['Ơ kìa, ghế của người ta!', 'Hey! Those are my stools!'],
    ['Đi đứng kiểu gì đấy, ghế mới mua!', 'Watch it — those stools are brand new!'],
    ['Trời ơi, bộ trà đá của tôi!', 'Oh no, my iced-tea set!'],
    ['Ê, đi chậm thôi mà bà ơi!', 'Slow down, please!'],
    ['Ghế bay mất rồi kìa!', 'My stools are flying away!'],
  ];
  let lastShoutT = -99;
  function scatterCluster(cl, vx, vz, sp, vs) {
    cl.state = 1; cl.awayT = 0; cl.t2 = 0.16;   // second clatter when the props hit the ground
    if (cl.box) cl.box.maxy = 0.02;             // collider goes inert (32_vehicles.js y-skip)
    if (vs) { vs.vx *= 0.85; vs.vz *= 0.85; }   // slow ~15%, once per cluster; no HP loss
    const st = ctx.state;
    // camera-shake contract only (30_player.js): low speed = light shake, and
    // below story_ch4's minImp so delivery/cake missions do not punish it
    if (st) st.impact = { t: st.t, speed: 1.35, x: cl.x, z: cl.z, kind: 'prop', fault: 'none' };
    if (ctx.audio && ctx.audio.impact) ctx.audio.impact('prop', Math.min(2 + sp * 0.3, 8));
    const now = st && typeof st.t === 'number' ? st.t : 0;
    if (now - lastShoutT > 15 && Math.random() < 0.6) {
      lastShoutT = now;
      const s = SHOUTS[(Math.random() * SHOUTS.length) | 0];
      if (ctx.hud && ctx.hud.toast) ctx.hud.toast(s[0], s[1], '#ffd24a', { corner: true });
    }
    let n = 0;
    for (const it of cl.items) {
      let f = null;
      for (const g of flyers) if (!g.on) { f = g; break; }
      if (!f) break;                            // pool exhausted: the rest stay put
      f.on = true; f.rest = false; f.cl = cl; f.it = it; n++;
      const o = it.fi * 16, M = it.L.M;
      f.x = M[o + 12]; f.y = M[o + 13]; f.z = M[o + 14];
      f.rx = f.ry = f.rz = 0;
      const a = Math.atan2(f.z - cl.z, f.x - cl.x) + (Math.random() - 0.5) * 1.2;
      const out = 1.6 + sp * 0.22 + Math.random() * 0.8;
      f.vx = Math.cos(a) * out + vx * 0.35;
      f.vz = Math.sin(a) * out + vz * 0.35;
      f.vy = 2.6 + Math.random() * 2.4;
      f.wx = (Math.random() - 0.5) * 16; f.wy = (Math.random() - 0.5) * 10; f.wz = (Math.random() - 0.5) * 16;
      for (let q = 0; q < 16; q++) M[o + q] = 0;   // hide the home instance (zero matrix)
    }
    if (n > 0) {
      flyBusy = true;
      repack(L_stool, camera.position.x, camera.position.z, dens);
      repack(L_table, camera.position.x, camera.position.z, dens);
    }
  }
  function restoreCluster(cl) {
    cl.state = 0; cl.awayT = 0;
    let touched = false;
    for (const f of flyers) {
      if (!f.on || f.cl !== cl) continue;
      const it = f.it, o = it.fi * 16, M = it.L.M;
      for (let q = 0; q < 16; q++) M[o + q] = it.m[q];
      f.on = false; f.cl = null; f.it = null;
      touched = true;
    }
    if (cl.box) cl.box.maxy = 0.6;
    if (touched) {
      repack(L_stool, camera.position.x, camera.position.z, dens);
      repack(L_table, camera.position.x, camera.position.z, dens);
    }
  }
  const GRAV = 9.8;
  function flyUpdate(dt) {
    if (!flyBusy) return;
    let air = 0;
    for (const f of flyers) {
      if (!f.on || f.rest) continue;
      air++;
      f.vy -= GRAV * dt;
      f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
      f.rx += f.wx * dt; f.ry += f.wy * dt; f.rz += f.wz * dt;
      if (f.y <= 0.03 && f.vy < 0) {
        f.y = 0.03;
        if (f.vy < -1.1) {                      // bounce
          f.vy = -f.vy * 0.34; f.vx *= 0.72; f.vz *= 0.72;
          f.wx *= 0.55; f.wz *= 0.55;
        } else {                                // settle: roll to a stop on the ground
          f.vy = 0;
          const damp = Math.max(0, 1 - 3.2 * dt);
          f.vx *= damp; f.vz *= damp;
          f.rx += f.vz * 2.4 * dt; f.rz -= f.vx * 2.4 * dt;   // rolling approximation
          f.wx *= damp; f.wz *= damp; f.wy *= damp;
          if (f.vx * f.vx + f.vz * f.vz < 0.03) {
            f.rest = true; f.vx = f.vz = 0; f.wx = f.wy = f.wz = 0;
            f.rx = 0; f.rz = 0;                 // land flat-ish
          }
        }
      }
      _e.set(f.rx, f.ry, f.rz, 'YXZ'); _q.setFromEuler(_e);
      _p.set(f.x, f.y, f.z); _s.set(1, 1, 1);
      _m.compose(_p, _q, _s);
      f.m.set(_m.elements);
    }
    packFly();
    if (!air) flyBusy = false;
  }
  function packFly() {
    let n0 = 0, n1 = 0;
    const m0 = flyMesh.stool, m1 = flyMesh.table;
    const A0 = m0.instanceMatrix.array, C0 = m0.instanceColor.array;
    const A1 = m1.instanceMatrix.array, C1 = m1.instanceColor.array;
    for (const f of flyers) {
      if (!f.on) continue;
      const tbl = f.it && f.it.L === L_table;
      const A = tbl ? A1 : A0, C = tbl ? C1 : C0;
      const n = tbl ? n1 : n0, o = n * 16;
      for (let q = 0; q < 16; q++) A[o + q] = f.m[q];
      C[n * 3] = f.it.cr; C[n * 3 + 1] = f.it.cg; C[n * 3 + 2] = f.it.cb;
      if (tbl) n1 = n + 1; else n0 = n + 1;
    }
    m0.count = n0; m0.visible = n0 > 0;
    m1.count = n1; m1.visible = n1 > 0;
    if (n0) { m0.instanceMatrix.needsUpdate = true; m0.instanceColor.needsUpdate = true; }
    if (n1) { m1.instanceMatrix.needsUpdate = true; m1.instanceColor.needsUpdate = true; }
  }
  function stoolUpdate(dt) {
    flyUpdate(dt);
    const ps = ctx.player && ctx.player.state;
    const st = ctx.state;
    const px = ps ? ps.x : 1e9, pz = ps ? ps.z : 1e9;
    const riding = !!(ps && !ps.onFoot && ps.vehicle);
    const vx = ps ? (ps.vx || 0) : 0, vz = ps ? (ps.vz || 0) : 0;
    const sp2 = vx * vx + vz * vz;
    const thr = riding ? 3.24 : 4.84;           // 1.8 m/s on a vehicle, 2.2 m/s on foot
    for (const cl of clusters) {
      if (cl.state === 1) {
        if (cl.t2 > 0) {
          cl.t2 -= dt;
          if (cl.t2 <= 0 && ctx.audio && ctx.audio.impact) ctx.audio.impact('prop', 1.5);
        }
        const dx = cl.x - px, dz = cl.z - pz;
        if (dx * dx + dz * dz > 6400) {         // >80 m away …
          cl.awayT += dt;
          if (cl.awayT > 40) restoreCluster(cl); // … for >40 s: back to the original spot
        } else cl.awayT = 0;
      } else if (sp2 > thr) {
        const dx = Math.max(0, Math.abs(px - cl.x) - cl.hw), dz = Math.max(0, Math.abs(pz - cl.z) - cl.hw);
        if (dx * dx + dz * dz < 1.0) scatterCluster(cl, vx, vz, Math.sqrt(sp2), riding ? ps.vehicle.state : null);
      }
    }
  }

  // ===================== prop colliders (built once at start) =====================
  // Rules: (1) footprint fully off the asphalt; (2) no crowd route (33_crowd
  // walkers, incl. their per-walker lateral band) passes within 0.4 m;
  // (3) never leaves a slot narrower than PASS between the prop and a building /
  // static collider (touching a wall is fine: no slot) nor between two solid
  // props, so every sidewalk keeps >= PASS of walkable width; shop doorways are
  // covered by (3) since the shop front is part of the building collider;
  // (4) nothing within 8 m of the start point. Bikes of a row are merged into
  // one box first. Priority: lamps, trees, carts, scooter rows, stool clusters.
  const PASS = 1.2;
  const pcStats = { boxes: 0, bike: 0, tree: 0, lamp: 0, cart: 0, stool: 0,
    skipRoad: 0, skipRoute: 0, skipPinch: 0, skipPoi: 0 };
  const propBoxes = [];
  let propColsBuilt = false;
  function footAABB(e) {
    const c = Math.abs(Math.cos(e[5])), s = Math.abs(Math.sin(e[5]));
    const hx = e[3] * c + e[4] * s, hz = e[3] * s + e[4] * c;
    return { kind: e[0], minx: e[1] - hx, maxx: e[1] + hx, minz: e[2] - hz, maxz: e[2] + hz, h: e[6] };
  }
  function gapAABB(a, b) {
    const dx = Math.max(0, a.minx - b.maxx, b.minx - a.maxx);
    const dz = Math.max(0, a.minz - b.maxz, b.minz - a.maxz);
    return Math.hypot(dx, dz);
  }
  function mergeBikes(list) {
    // union-find over bikes whose boxes are < 0.45 m apart and share orientation
    const n = list.length, par = new Int32Array(n);
    for (let i = 0; i < n; i++) par[i] = i;
    const find = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    const along = (b) => (b.maxx - b.minx) > (b.maxz - b.minz);
    const H = new Map(), C = 4;
    for (let i = 0; i < n; i++) {
      const b = list[i], k = Math.floor(b.minx / C) + ',' + Math.floor(b.minz / C);
      let a = H.get(k); if (!a) H.set(k, a = []); a.push(i);
    }
    for (let i = 0; i < n; i++) {
      const b = list[i], cx = Math.floor(b.minx / C), cz = Math.floor(b.minz / C);
      for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
        const a = H.get((cx + ox) + ',' + (cz + oz));
        if (a) for (const j of a) if (j > i && along(list[j]) === along(b) && gapAABB(b, list[j]) < 0.45) par[find(j)] = find(i);
      }
    }
    const out = new Map();
    for (let i = 0; i < n; i++) {
      const r = find(i), b = list[i];
      const u = out.get(r);
      if (!u) out.set(r, { kind: 'bike', minx: b.minx, maxx: b.maxx, minz: b.minz, maxz: b.maxz, h: b.h });
      else { u.minx = Math.min(u.minx, b.minx); u.maxx = Math.max(u.maxx, b.maxx); u.minz = Math.min(u.minz, b.minz); u.maxz = Math.max(u.maxz, b.maxz); }
    }
    return [...out.values()];
  }
  function routeSegs() {
    // crowd walker paths: straight segments [x0,z0,x1,z1] + ring (lake ellipse) entries
    const segs = [], rings = [];
    const W = (ctx.crowd && ctx.crowd.walkers) || [];
    for (const w of W) {
      if (w.ring) { rings.push(w); continue; }
      const lo = Math.min(w.from, w.to, w.s ?? w.from), hi = Math.max(w.from, w.to, w.s ?? w.to);
      if (w.axis === 'z') segs.push([lo, w.fixed, hi, w.fixed]);
      else segs.push([w.fixed, lo, w.fixed, hi]);
    }
    return { segs, rings };
  }
  function onRoute(b, R) {
    const m = 0.4;
    for (const s of R.segs) {
      if (Math.max(s[0], s[2]) < b.minx - m || Math.min(s[0], s[2]) > b.maxx + m) continue;
      if (Math.max(s[1], s[3]) < b.minz - m || Math.min(s[1], s[3]) > b.maxz + m) continue;
      return true;
    }
    if (R.rings.length) {
      const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2;
      const hr = Math.hypot(b.maxx - b.minx, b.maxz - b.minz) / 2 + m;
      for (const w of R.rings) {
        const a = 260 + w.off, bb = 220 + w.off;
        const th = Math.atan2(cz / bb, cx / a);
        const d = Math.hypot(cx - Math.cos(th) * a, cz - Math.sin(th) * bb);
        if (d > hr + 1.5) continue;
        if (w.speed && !w.jogLoop && w.to - w.from < TAU) {
          const t = ((th - w.from) % TAU + TAU) % TAU;
          if (t > w.to - w.from + 0.02) continue;
        }
        if (d < hr) return true;
      }
    }
    return false;
  }
  function buildPropColliders() {
    if (propColsBuilt) return;
    propColsBuilt = true;
    const cols = city.colliders;
    if (!cols || typeof cols.add !== 'function') return;
    const R = routeSegs();
    const st = (city.pois && city.pois.start) || null;
    const bikes = [], rest = [];
    for (const e of solid) { if (!e) continue; const b = footAABB(e); b.src = e; (e[0] === 'bike' ? bikes : rest).push(b); }
    const ORDER = { lamp: 0, tree: 1, cart: 2, bike: 3, stool: 4 };
    const cand = rest.concat(mergeBikes(bikes)).sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
    const acc = new cols.constructor(16);       // accepted props (same SpatialHash class)
    for (const b of cand) {
      const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2;
      const hr = Math.hypot(b.maxx - b.minx, b.maxz - b.minz) / 2;
      if (st && Math.hypot(cx - st.x, cz - st.z) < 8 + hr) { pcStats.skipPoi++; continue; }
      if (roadDist(b.minx, b.minz) < 0 || roadDist(b.maxx, b.minz) < 0 || roadDist(b.minx, b.maxz) < 0 ||
          roadDist(b.maxx, b.maxz) < 0 || roadDist(cx, cz) < 0) { pcStats.skipRoad++; continue; }
      if (onRoute(b, R)) { pcStats.skipRoute++; continue; }
      let pinch = false;
      for (const o of cols.query(cx, cz, hr + PASS)) {
        if (o.miny > 1.6 || o.maxy < 0.3) continue;          // overhead / flat
        const g = gapAABB(b, o);
        if (g > 0 && g < PASS) { pinch = true; break; }
      }
      if (!pinch) for (const o of acc.query(cx, cz, hr + PASS)) if (gapAABB(b, o) < PASS) { pinch = true; break; }
      if (pinch) { pcStats.skipPinch++; continue; }
      acc.add([b.minx, 0, b.minz], [b.maxx, b.h, b.maxz]);
      propBoxes.push(b);
    }
    // q49 fix B: link each accepted prop collider to the ground-level instances
    // that DRAW it (solid layers, 0.4 m slack). repack() clears/sets it.vis per
    // half-chunk step and collideCircle() skips vis===0, so an undrawn prop
    // (LOD/density/quality cull) can never be an invisible wall again.
    const solidL = layers.filter((L) => L.solid && L.total);
    const bucket = new Map();                      // "gx,gz" (0.5 m) -> [{L,i,x,z}]
    for (const L of solidL) {
      const M = L.M, st2 = L.stride;
      for (let i = 0; i < L.total; i++) {
        if (M[i * st2 + 13] > 1.7) continue;       // lamp heads / canopies sit above the base
        const ix = M[i * st2 + 12], iz = M[i * st2 + 14];
        const k = Math.round(ix * 2) + ',' + Math.round(iz * 2);
        let a = bucket.get(k); if (!a) bucket.set(k, a = []);
        a.push({ L, i, x: ix, z: iz });
      }
    }
    for (const b of propBoxes) {
      // link the drawn instances FIRST (q49 fix B semantics): a box with no live
      // instance is never created at all — a collider without geometry is exactly
      // the "invisible wall" report class (BUG.md #1). acc.add above already ran,
      // so pinch semantics for later boxes are unchanged.
      const x0 = Math.floor((b.minx - 0.4) * 2), x1 = Math.floor((b.maxx + 0.4) * 2);
      const z0 = Math.floor((b.minz - 0.4) * 2), z1 = Math.floor((b.maxz + 0.4) * 2);
      const links = [];
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        const a = bucket.get(gx + ',' + gz);
        if (!a) continue;
        for (const e of a) {
          if (e.x < b.minx - 0.4 || e.x > b.maxx + 0.4 || e.z < b.minz - 0.4 || e.z > b.maxz + 0.4) continue;
          if (e.L.colI && e.L.colI[e.i]) continue;  // instance already claimed by another prop
          links.push(e);
        }
      }
      if (!links.length) { pcStats.orphan = (pcStats.orphan || 0) + 1; continue; }
      const it = cols.add([b.minx, 0, b.minz], [b.maxx, b.h, b.maxz]);
      if (it && b.h < 1.7) it.soft = true;          // a stuck bike may squeeze past (32_vehicles.js)
      it.prop = b.kind;
      if (it && b.src && b.src.__cl) b.src.__cl.box = it;   // stool cluster -> scatter can flatten it
      pcStats[b.kind]++; pcStats.boxes++;
      for (const e of links) {
        if (e.L.colI && e.L.colI[e.i]) continue;    // claimed while cols.add ran
        if (!e.L.colI) e.L.colI = new Array(e.L.total).fill(null);
        e.L.colI[e.i] = it;
      }
      it.vis = 1;                                   // at least one drawn instance is linked
    }
    for (const L of solidL) {
      if (!L.colI) continue;
      const all = [];
      for (let i = 0; i < L.total; i++) if (L.colI[i] && all.indexOf(L.colI[i]) < 0) all.push(L.colI[i]);
      L.colAll = all;
    }
    solid.length = 0;
  }

  // ===================== runtime =====================
  let perfRef = null;
  function densityNow() {
    let d = 1;
    if (!perfRef) perfRef = (ctx.addons || []).find((a) => a.id === 'perf') || null;
    const p = perfRef;
    if (p) d = p.quality === 'low' ? 0.5 : p.quality === 'med' ? 0.8 : 1;
    if (ctx.lowfx) d = Math.min(d, 0.5);
    return d;
  }
  const trim = ctx.trim = createTrim(ctx);   // distance trimming for the whole scene, driven from frame()
  let lastCX = -1e9, lastCZ = -1e9, lastDens = -1, enabled = true, dens = densityNow();
  let lastNight = -1;
  trim.onView(() => refresh(true));
  function refresh(force) {
    const px = camera.position.x, pz = camera.position.z;
    const cx = Math.floor(px / (CS / 2)), cz = Math.floor(pz / (CS / 2));   // half-chunk hysteresis-free step
    if (!force && cx === lastCX && cz === lastCZ && dens === lastDens) return;
    lastCX = cx; lastCZ = cz; lastDens = dens;
    for (const L of layers) repack(L, px, pz, dens);
    applyVis();
  }
  // VIEC code89: collapse sign instances within r of (x,z) to zero scale and
  // drop them from the audit log. nails.js places its stalls with UNSEEDED
  // Math.random after dressing is built, so a coordinate signSkip cannot cover
  // them — this runs once from frame() as soon as the stalls exist.
  function hideSignsNear(x, z, r) {
    const L = L_sign, M = L.M, r2 = r * r;
    let hit = 0;
    for (let i = 0; i < L.total; i++) {
      const o = i * 16, dx = M[o + 12] - x, dz = M[o + 14] - z;
      if (dx * dx + dz * dz < r2) { M[o] = 0; M[o + 5] = 0; M[o + 10] = 0; hit++; }
    }
    for (let i = signLog.length - 1; i >= 0; i--) {
      const s = signLog[i], dx = s.x - x, dz = s.z - z;
      if (dx * dx + dz * dz < r2) signLog.splice(i, 1);
    }
    return hit;
  }
  let nailSignDone = false;
  function applyVis() {
    const nk = ctx.night || 0;
    for (const L of layers) {
      L.mesh.visible = enabled && L.nNear > 0 && (!L.nightOnly || nk > 0.03);
      if (L.far) L.far.visible = enabled && L.nFar > 0;
    }
  }

  return {
    id: 'dressing',
    help: [],
    start() { buildPropColliders(); refresh(true); },
    frame(dt) {
      trim.frame(dt);
      dens = densityNow();   // two compares; a preset change applies on the next frame
      refresh(false);
      if (!window.__VB_OFF__ && !nailSignDone && ctx.nails && ctx.nails.stalls && ctx.nails.stalls.length) {
        nailSignDone = true;
        for (const s of ctx.nails.stalls) hideSignsNear(s.x, s.z, 6);
        refresh(true);
      }
      stoolUpdate(dt);
      nearBikeUpdate(dt);
      nearCartUpdate(dt);   // code156 task2
      const nk = ctx.night || 0;
      if (Math.abs(nk - lastNight) > 0.004) {
        lastNight = nk;
        matSign.emissiveIntensity = 0.06 + nk * 1.1;   // code122 loi 8: shop fronts light the sidewalk
        matLampHead.emissiveIntensity = nk * 3.2;
        matGlow.opacity = nk * 0.95;
        matPool.opacity = 0.42 + nk * 0.2;             // code122 loi 8: lamp pools on the pavement
        applyVis();
      }
    },
    // ---- debug / test API ----
    refresh() { const t0 = performance.now(); refresh(true); return performance.now() - t0; },
    setEnabled(on) { enabled = !!on; group.visible = enabled; applyVis(); },
    get enabled() { return enabled; },
    get density() { return dens; },
    upgradedBikes,
    bikeSep() { return bikeSepStats ? Object.assign({}, bikeSepStats) : null; },
    nbAt(x, z, r) {
      let n = 0;
      for (const [, rec] of swapMap) {
        const o = L_bike.inv[rec.mi] * 16;
        const dx = L_bike.M[o + 12] - x, dz = L_bike.M[o + 14] - z;
        if (dx * dx + dz * dz < r * r) n++;
      }
      return n;
    },
    nbInfo() {
      let inR = 0, minD2 = 1e18;
      const ps = ctx.player && ctx.player.state;
      const px = ps ? ps.x : camera.position.x, pz = ps ? ps.z : camera.position.z;
      for (let bi = 0; bi < bikeMeta.length; bi++) {
        const o = L_bike.inv[bikeMeta[bi].mi] * 16;
        const dx = L_bike.M[o + 12] - px, dz = L_bike.M[o + 14] - pz;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD2) minD2 = d2;
        if (d2 <= NEAR_R2 && !(L_bike.M[o] === 0 && L_bike.M[o + 1] === 0 && L_bike.M[o + 2] === 0)) inR++;
      }
      // centroid of the swapped (GLB) bikes — test harness aims cameras at it
      let cx = 0, cz = 0;
      for (const [, rec] of swapMap) { const o = L_bike.inv[rec.mi] * 16; cx += L_bike.M[o + 12]; cz += L_bike.M[o + 14]; }
      if (swapMap.size) { cx /= swapMap.size; cz /= swapMap.size; }
      return { ready: nbReady, active: swapMap.size, dwell: dwellT.size, inR, minD: Math.round(Math.sqrt(minD2)),
               kinds: nbK.map((K) => [K.kind, K.used.length]), cx: +cx.toFixed(2), cz: +cz.toFixed(2) };
    },
    bikes() { return bikeMeta.map((m) => [m.x, m.z, m.ax, m.az, m.h ? 0 : 1]); },
    // code156 task2 debug: near-cart swap state
    ncInfo() {
      let minD = 1e9;
      const ps = ctx.player && ctx.player.state;
      const px = ps ? ps.x : camera.position.x, pz = ps ? ps.z : camera.position.z;
      for (const c of cartList) { const d = Math.hypot(c.x - px, c.z - pz); if (d < minD) minD = d; }
      return { ready: ncReady, active: ncUsed.length, carts: cartList.length,
               parts: ncParts.length, minD: Math.round(minD) };
    },
    ncAt(x, z, r) {
      let n = 0;
      for (const [ci] of ncSwapMap) {
        const c = cartList[ci];
        if (Math.hypot(c.x - x, c.z - z) < r) n++;
      }
      return n;
    },
    // code156 debug: per swapped bike — position, helmet master idx, helmet hidden?
    nbDbg() {
      const out = [];
      for (const [bi, rec] of swapMap) {
        const o = L_bike.inv[rec.mi] * 16;
        const m = bikeMeta[bi];
        let hz = null;
        if (m.hi >= 0) { const ho = L_helm.inv[m.hi] * 16; hz = L_helm.M[ho] === 0 && L_helm.M[ho + 1] === 0 && L_helm.M[ho + 2] === 0; }
        out.push([+L_bike.M[o + 12].toFixed(1), +L_bike.M[o + 14].toFixed(1), m.hi, hz]);
      }
      return out;
    },
    propColliders() { return Object.assign({}, pcStats); },
    propBoxes() { return propBoxes.map((b) => [b.kind, b.minx, b.minz, b.maxx, b.maxz, b.h]); },
    stoolClusters() { return clusters.map((c) => [c.x, c.z, c.state, +c.awayT.toFixed(1), c.box ? c.box.maxy : -1]); },
    flyInfo() {
      let on = 0, rest = 0;
      for (const f of flyers) if (f.on) { on++; if (f.rest) rest++; }
      return { on, rest, busy: flyBusy, max: FLY_MAX };
    },
    stats() {
      const o = {};
      for (const L of layers) o[L.name] = [L.total, L.vis];
      return o;
    },
    drawLayers() { return layers.filter((L) => L.vis > 0 && (L.mesh.visible || (L.far && L.far.visible))).length; },
    groundPoints() {
      const out = [];
      for (let i = 0; i < groundLog.length; i += 4)
        out.push([layers[groundLog[i]].name, groundLog[i + 1], groundLog[i + 2], groundLog[i + 3]]);
      return out;
    },
    roadDist,
    signs() { return signLog.map((s) => [s.k, +s.x.toFixed(2), +s.z.toFixed(2), +s.y.toFixed(2), s.w]); },
    nearScooter(x, z, r) {
      const M = L_bike.M;
      for (let i = 0; i < M.length; i += 16) if ((M[i + 12] - x) ** 2 + (M[i + 14] - z) ** 2 < r * r) return true;
      return false;
    },
  };
}
