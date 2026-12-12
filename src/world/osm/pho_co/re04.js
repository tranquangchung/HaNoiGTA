// re04.js — RE04 (WAVE 52, 2026-12-12): Nguyễn Văn Tố — Hàng Cót — Chân Cam:
// small temples + trees matched to OSM.
//
// OSM survey 2026-12-12 (maps.mail.ru overpass, UA, 1 query/street, timeout 40):
//  * Chùa Pháp Bảo Tạng (buddhist, 13 m from Phố Hàng Cót): real footprint from
//    tile t_-2_-2 buildings kind=temple (OSM-derived; the h 12.8 grey stand-in
//    is hidden by the landmarks.js HIDE ring — Y11/PV09 pattern). Kit temple +
//    name sign (kit.js buildTemple, same template as the 17 named places).
//  * Đền Phù Ủng (buddhist, 23 m from Phố Chân Cam): OSM node 7176884224,
//    place_of_worship; OSM name carries the typo "Dền" -> displayed "Đền Phù
//    Ủng". The node has no footprint, so the ring is AUTHORED: 13x11x8 m
//    trapezoid centred on the node, unique longest (front) edge facing the
//    road (bach_ma Y11 authored-ring precedent); position is OSM-exact.
//  * Trees: 31 natural=tree on Hàng Cót (30 leaf_type=broadleaved), all in the
//    tower block. 20 of 31 fall inside the 7006 m2 kind=park ring at
//    (-636,-1251) which parks.js already furnishes with procedural trees ->
//    skipped. The other 11 (9 around Tháp nước Hàng Đậu, 2 at the park south
//    rim; 9.0-39.2 m from the road centreline, none on the carriageway) are
//    rendered here at their OSM positions, sấu-style (species untagged in OSM;
//    broadleaved -> existing scenery species pool). Card-crown geometry follows
//    the parks.js treeGeo B02 pattern.
//  * Kiosks: shop=kiosk / building=kiosk = 0 hits on all three streets (the
//    only marketplace hits are Chợ Hàng Da + Chợ Đồng Xuân, both already
//    covered elsewhere) -> no kiosk geometry; reported per the chairman
//    principle (unsure -> report, do not guess).
// Draws: temples merged 1 + sign atlas 1 + trees merged 1 = 3 (budget 6).
// Map data (c) OpenStreetMap contributors, ODbL.
import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildByKind } from '../kit.js';
import { applyWinLight } from '../house_kit_build.js';

const C = { built: 0, temples: 0, trees: 0, signs: 0, errs: 0, dbg: null };
if (typeof window !== 'undefined') window.__phocoRE04 = C;

// One area covering both clusters (tower/HCot north, Chân Cam south); r from
// the content bbox, LOAD_R 400 is measured from the area edge (PC02 r800
// precedent). Content is merged geometry, so the wide halo costs nothing.
const AREA = { x: -480, z: -725, r: 560 };

const TEMPLES = [
  { name: 'Chùa Pháp Bảo Tạng', // real OSM footprint (tile t_-2_-2, 6 pts)
    ring: [[-579.3, -968.6], [-568, -969.1], [-568, -960.7],
      [-576.9, -960.3], [-577.1, -964.4], [-579.3, -965.4]] },
  { name: 'Đền Phù Ủng', // authored ring on OSM node (-362.1,-178.8), front edge -> road NW
    ring: [[-369.7, -179.2], [-358.3, -185.4], [-355.4, -178.0], [-365.0, -172.7]] },
];

// 11 OSM tree positions outside the parks.js park ring (broadleaved, sấu-style)
const TREES = [
  [-531.9, -1264.9], [-538.8, -1263.6], [-533.6, -1238.2], [-543.7, -1259.4],
  [-544.6, -1252.2], [-543.6, -1244.1], [-541.4, -1239.1], [-519.0, -1262.5],
  [-526.1, -1263.5], [-584.4, -1219.9], [-592.5, -1218.4],
];

function ringBB(r) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of r) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
  return { x0, x1, z0, z1 };
}
function ringCentroid(r) {
  let x = 0, z = 0;
  for (const p of r) { x += p[0]; z += p[1]; }
  return [x / r.length, z / r.length];
}
// longest footprint edge = main facade; outward normal away from the centroid
// (same rule as places.js frontEdge / kit.js longestEdge)
function frontEdge(r) {
  const [cx, cz] = ringCentroid(r);
  let best = null;
  const n = r.length;
  for (let i = 0; i < n; i++) {
    const a = r[i], b = r[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz);
    if (L < 0.4 || (best && L <= best.L)) continue;
    const ux = dx / L, uz = dz / L;
    let nx = uz, nz = -ux;
    const mx = (a[0] + b[0]) / 2 - cx, mz = (a[1] + b[1]) / 2 - cz;
    if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
    best = { L, mx: mx + cx, mz: mz + cz, ux, uz, nx, nz };
  }
  return best;
}
function hashRing(r) { // FNV-1a — stable seed per footprint
  let h = 2166136261;
  for (const p of r) { h ^= (p[0] * 10 | 0) + 32768; h = (h * 16777619) | 0; h ^= (p[1] * 10 | 0) + 65536; h = (h * 16777619) | 0; }
  return (h >>> 0) % 100000;
}

// foliage cards filling an ellipsoid, grayscale shading the vertex tint
// multiplies (parks.js crownCards pattern, B02 card crown ~80 tri budget)
function crownCards(THREE, blobs, n, size, tint) {
  const pos = [], nrm = [], uv = [], col = [];
  let h = 99; const rnd = () => ((h = (h * 16807) % 2147483647) / 2147483647);
  const U = new THREE.Vector3(), V = new THREE.Vector3(), N = new THREE.Vector3(), o = new THREE.Vector3();
  for (const [bx, by, bz, rx, ry, rz, k = 1] of blobs) for (let i = 0; i < n * k; i++) {
    const cy = 1 - 1.75 * rnd(), a = rnd() * 6.283, sr = Math.sqrt(Math.max(0, 1 - cy * cy)), d = 0.6 + 0.4 * rnd();
    N.set(Math.cos(a) * sr, cy, Math.sin(a) * sr);
    o.set(bx + N.x * rx * d, by + N.y * ry * d, bz + N.z * rz * d);
    U.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    V.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(U).normalize();
    const s = size * (0.75 + rnd() * 0.5), L = (0.42 + 0.33 * (cy + 1) / 2) * (0.6 + 0.5 * d) * (0.85 + rnd() * 0.3);
    N.y += 0.35; N.normalize();
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [o.x + (U.x * u + V.x * v) * s, o.y + (U.y * u + V.y * v) * s, o.z + (U.z * u + V.z * v) * s, (u + 1) / 2, (v + 1) / 2]);
    for (const t of [0, 1, 2, 0, 2, 3]) {
      pos.push(c[t][0], c[t][1], c[t][2]); uv.push(c[t][3], c[t][4]);
      nrm.push(N.x, N.y, N.z); col.push(L * tint[0], L * tint[1], L * tint[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
function paint(THREE, g, fn) { // per-vertex colour attribute
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const c = fn(p.getX(i), p.getY(i), p.getZ(i)); col.push(c[0], c[1], c[2]); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

function build(ctx) {
  const { THREE, colliders, groundY } = ctx;
  const group = new THREE.Group();
  group.name = 'phoco-re04';
  const cols = [], geos = [];
  try {
    // ---- temples: kit.js buildTemple on the real/authored rings, merged ----
    const tgeos = [];
    for (const t of TEMPLES) {
      const g = buildByKind(THREE, 'temple', t.ring, { seed: hashRing(t.ring) });
      if (!g) { C.errs++; continue; }
      const [cx, cz] = ringCentroid(t.ring);
      const gy = groundY ? groundY(cx, cz) : 0;
      g.translate(0, gy, 0);
      tgeos.push(g);
      const bb = ringBB(t.ring);
      if (colliders && bb.x1 - bb.x0 > 1.5 && bb.z1 - bb.z0 > 1.5)
        cols.push(colliders.add([bb.x0 + 0.3, gy, bb.z0 + 0.3], [bb.x1 - 0.3, gy + 4, bb.z1 - 0.3], t.ring));
      C.temples++;
    }
    if (tgeos.length) {
      const merged = mergeGeometries(tgeos, false);
      for (const g of tgeos) g.dispose();
      if (merged) {
        geos.push(merged);
        const tm = new THREE.Mesh(merged, applyWinLight(new THREE.MeshStandardMaterial({
          vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide })));
        // buildings cast: the hidden grey tile stand-in did (prepTile convention)
        tm.castShadow = true; tm.receiveShadow = true;
        group.add(tm);
      }
    }
    // ---- name signs: places.js style, 256x48 cells, temple red/gold ----
    if (typeof document !== 'undefined' && tgeos.length) {
      const signs = [];
      for (const t of TEMPLES) {
        const e = frontEdge(t.ring);
        if (e && e.L > 3) {
          const [cx, cz] = ringCentroid(t.ring);
          signs.push({ name: t.name, e, y: (groundY ? groundY(cx, cz) : 0) + 3.2 });
        }
      }
      if (signs.length) {
        const COLS = signs.length, CW = 256, CH = 48;
        const cv = document.createElement('canvas');
        cv.width = COLS * CW; cv.height = CH;
        const g2 = cv.getContext('2d');
        g2.textAlign = 'center'; g2.textBaseline = 'middle';
        const A = { pos: [], nrm: [], uv: [], idx: [] };
        signs.forEach((s, i) => {
          const x0 = i * CW, y0 = 0;
          g2.fillStyle = '#8a1f14'; g2.fillRect(x0, y0, CW, CH);           // SIGN_STYLE.temple
          g2.strokeStyle = '#f6d27a'; g2.lineWidth = 2; g2.strokeRect(x0 + 3, y0 + 3, CW - 6, CH - 6);
          g2.fillStyle = '#f6d27a';
          const txt = s.name.toLocaleUpperCase('vi');
          let fs = 24;
          g2.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif';
          const w = g2.measureText(txt).width;
          if (w > CW - 14) { fs = Math.max(10, Math.floor(fs * (CW - 14) / w)); g2.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif'; }
          g2.fillText(txt, x0 + CW / 2, y0 + CH / 2 + 1);
          const u0 = i / COLS + 0.001, u1 = (i + 1) / COLS - 0.001;
          const e = s.e;
          const sw = Math.min(e.L * 0.8, 12), sh = sw * CH / CW;
          const cx = e.mx + e.nx * 0.35, cz = e.mz + e.nz * 0.35;
          const base = A.pos.length / 3;
          const rx = e.nz, rz = -e.nx;                    // screen-right for a viewer outside
          const lx = cx - rx * sw / 2, lz = cz - rz * sw / 2, qx = cx + rx * sw / 2, qz = cz + rz * sw / 2;
          A.pos.push(lx, s.y, lz, qx, s.y, qz, qx, s.y + sh, qz, lx, s.y + sh, lz);
          for (let k = 0; k < 4; k++) A.nrm.push(e.nx, 0, e.nz);
          A.uv.push(u0, 0, u1, 0, u1, 1, u0, 1);
          A.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
        geo.setIndex(A.idx);
        geo.computeBoundingSphere();
        geos.push(geo);
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
        const sm = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, side: THREE.DoubleSide, emissive: 0x222222 }));
        sm.userData.noCast = true;
        sm.castShadow = false; sm.receiveShadow = false;
        group.add(sm);
        C.signs = signs.length;
      }
    }
    // ---- trees: 11 OSM positions, sấu-style card crown, merged 1 draw ----
    const tparts = [];
    const UP = new THREE.Vector3(0, 1, 0);
    TREES.forEach(([x, z], i) => {
      const gy = groundY ? groundY(x, z) : 0;
      let h = 1234 + i * 77; const rnd = () => ((h = (h * 16807) % 2147483647) / 2147483647);
      const s = 0.85 + rnd() * 0.4, sy = 0.87 + rnd() * 0.26, yaw = rnd() * 6.283;
      const tint = [0.30 + rnd() * 0.08, 0.42 + rnd() * 0.08, 0.20 + rnd() * 0.06];
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(x, gy, z),
        new THREE.Quaternion().setFromAxisAngle(UP, yaw),
        new THREE.Vector3(s, sy, s));
      const trunk = new THREE.CylinderGeometry(0.15, 0.3, 3.0, 6).toNonIndexed();
      trunk.translate(0, 1.5, 0);
      paint(THREE, trunk, (px, py) => { const k = 0.75 + 0.25 * (py / 3); return [0.30 * k, 0.22 * k, 0.15 * k]; });
      trunk.applyMatrix4(m);
      const can = crownCards(THREE, [
        [0, 3.3, 0, 1.7, 0.95, 1.7, 1], [0, 4.25, 0, 1.15, 0.8, 1.15, 0.65],
      ], 22, 0.6, tint);
      can.applyMatrix4(m);
      tparts.push(trunk, can);
      C.trees++;
    });
    if (tparts.length) {
      const tm = mergeGeometries(tparts, false);
      for (const g of tparts) g.dispose();
      if (tm) {
        geos.push(tm);
        const tr = new THREE.Mesh(tm, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }));
        // street trees cast like the tile park/scenery trees (prepTile: !noCast)
        tr.castShadow = true; tr.receiveShadow = true;
        tr.userData.detail = 're04-trees';
        group.add(tr);
      }
    }
  } catch (e) {
    C.errs++;
    if (typeof console !== 'undefined') console.warn('RE04 build', String((e && e.message) || e).slice(0, 120));
  }
  C.built++;
  C.dbg = { group };
  return { group, cols, geos, draws: 3 };
}

// TDZ-safe registration exactly as pq06.js (hoisted bottom import in the
// registry runs this body before index.js consts exist)
try {
  registerPhoCo({ id: 'RE04', area: AREA, build });
} catch (e) {
  queueMicrotask(() => { try { registerPhoCo({ id: 'RE04', area: AREA, build }); } catch (e2) { setTimeout(() => registerPhoCo({ id: 'RE04', area: AREA, build }), 0); } });
}