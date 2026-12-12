// rm05.js — RM05 (WAVE 59, 2026-12-12): Hang Ma - Hang Thung: old temple
// gates + communal houses (dinh) matched to OSM.
//
// OSM survey 2026-12-12 (maps.mail.ru overpass, UA, batch node queries,
// timeout 40): 15 named worship/folk-religion ways in the two street clusters.
// Coverage already in base (NOT rebuilt here):
//  * Dinh Thanh Ha / Den Nhan Noi / Dinh Dong Thanh / Dinh Duc Mon / Chua Thai
//    Cam — already landmarks.json `places` (kit temple + sign via places.js,
//    tile stand-ins hidden by placeHide).
//  * Chua Phap Bao Tang — RE04 (kit temple + HIDE ring). Hoi quan Phuc Kien —
//    PV13 lmx module. Den Ba Kieu — tile kind=temple (sacred render).
// These 3 are real gaps, rendered here at their exact OSM footprints:
//  * Den Hang Tre (way/700853412, place_of_worship vietnamese_folk, Hang
//    Thung): OSM way has NO building= tag -> landmarks.mjs places extraction
//    (requires t.building) skips it; no tile building at all -> pure gap.
//  * Den Tho Nam (way/1507906001, building=yes, amenity=place_of_worship,
//    addr 22 Hang Thung): passes the extraction filters (a=70 m2 > 60) but is
//    absent from the 260-place cap (centrality rank) -> no kit, no tile
//    building within 29 m -> pure gap.
//  * Chua Vinh Tu (way/1507896803, building=yes, heritage=2, Hang Ma):
//    building=yes but absent from places (cap rank ~1051 m from origin); the
//    grey tile blk (18x13, centroid on the ring) IS its footprint -> kit
//    temple + HIDE ring in landmarks.js (Y11/PV13 pattern; placeHide only
//    knows landmarks.json places, so the module cannot hide it alone).
// NOT delivered (chairman principle — unsure -> report, do not guess):
//  * Chua Cau Dong (heritage=2) / Dinh Tan Khai (heritage=2) / Chua Quan
//    Huyen Thien: OSM maps the whole precinct as ONE way (45x52 / 40x52 /
//    27x81 m rings), no building= tag and no separate main-hall footprint ->
//    a kit on the precinct ring would be a fabricated mega-hall. Candidates
//    for the places-extraction fix (drop the t.building requirement) + a
//    chairman reference for the main halls.
//  * Cam Tu Quan (way/700853410): historic=memorial war shrine 4.4x3.7 m —
//    out of this task's temple/dinh scope. Candidate.
//  * Two unnamed folk-religion ways (700853383, 1212915428): no name -> skip.
//  * "Hang Nan": street absent from streets.json AND from OSM (name query,
//    Greater Hanoi bbox) -> premise finding, reported in done.txt.
// If the places extraction is ever fixed (building-tag filter / cap), these
// three sites would double-render with places.js — drop them from SITES then.
// Draws: temples merged 1 + sign atlas 1 = 2 (budget 6).
// Map data (c) OpenStreetMap contributors, ODbL.
import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildByKind } from '../kit.js';
import { applyWinLight } from '../house_kit_build.js';

const C = { built: 0, temples: 0, signs: 0, errs: 0, dbg: null };
if (typeof window !== 'undefined') window.__phocoRM05 = C;

// One area circle over both clusters (Hang Thung NE, Hang Ma SW); r from the
// content bbox, LOAD_R 400 measured from the area edge (RE04 precedent).
// Content is merged geometry, so the wide halo costs nothing.
const AREA = { x: -93, z: -665, r: 470 };

// exact OSM footprints (closing point stripped, 0.1 m)
const SITES = [
  { name: 'Đền Hàng Tre', way: 700853412,
    ring: [[235.5, -359.4], [221.0, -357.4], [219.2, -370.4], [233.2, -374.5]] },
  { name: 'Đền Thọ Nam', way: 1507906001,
    ring: [[183.7, -393.1], [189.2, -393.3], [189.5, -380.5], [184.1, -380.4]] },
  { name: 'Chùa Vĩnh Trù', way: 1507896803, hide: true, // HIDE ring in landmarks.js
    ring: [[-422.2, -965.8], [-419.3, -959.5], [-417.6, -960.3],
      [-403.8, -966.7], [-405.0, -969.1], [-406.7, -972.9]] },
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

function build(ctx) {
  const { THREE, colliders, groundY } = ctx;
  const group = new THREE.Group();
  group.name = 'phoco-rm05';
  const cols = [], geos = [];
  try {
    // ---- temples: kit.js buildTemple on the exact OSM rings, merged ----
    const tgeos = [];
    for (const s of SITES) {
      const g = buildByKind(THREE, 'temple', s.ring, { seed: hashRing(s.ring) });
      if (!g) { C.errs++; continue; }
      const [cx, cz] = ringCentroid(s.ring);
      const gy = groundY ? groundY(cx, cz) : 0;
      g.translate(0, gy, 0);
      tgeos.push(g);
      const bb = ringBB(s.ring);
      if (colliders && bb.x1 - bb.x0 > 1.5 && bb.z1 - bb.z0 > 1.5)
        cols.push(colliders.add([bb.x0 + 0.3, gy, bb.z0 + 0.3], [bb.x1 - 0.3, gy + 4, bb.z1 - 0.3], s.ring));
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
      for (const s of SITES) {
        const e = frontEdge(s.ring);
        if (e && e.L > 3) {
          const [cx, cz] = ringCentroid(s.ring);
          signs.push({ name: s.name, e, y: (groundY ? groundY(cx, cz) : 0) + 3.2 });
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
  } catch (e) {
    C.errs++;
    if (typeof console !== 'undefined') console.warn('RM05 build', String((e && e.message) || e).slice(0, 120));
  }
  C.built++;
  C.dbg = { group };
  return { group, cols, geos, draws: 2 };
}

// TDZ-safe registration exactly as pq06.js / re04.js (hoisted bottom import in
// the registry runs this body before index.js consts exist)
try {
  registerPhoCo({ id: 'RM05', area: AREA, build });
} catch (e) {
  queueMicrotask(() => { try { registerPhoCo({ id: 'RM05', area: AREA, build }); } catch (e2) { setTimeout(() => registerPhoCo({ id: 'RM05', area: AREA, build }), 0); } });
}