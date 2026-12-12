// zone_ktt_decor.js — WAVE 16 ZP03: cage balconies + courtyard trees for the ktt
// slab blocks (ktt_giang_vo + ktt_thanh_cong). Rule text (zones.json rules.ktt):
// "long 4-5 storey slab blocks in parallel rows, cage balconies, ground-floor
// shops, courtyards with trees". The ktt handler (zone_rules.js) restyles
// untyped mass into 4-5 storey 'soviet' slabs and districtCivicPass builds them
// (walls + window bays; no balcony slots exist). This pass adds the two missing
// elements of the rule as ONE merged mesh per tile (+1 draw call, NO colliders —
// slab colliders are owned by districtCivicPass):
//   * cage balconies: per window bay of buildSoviet (same edgesOf + bay formula,
//     SOV_F floor height), floors 1..lv-1 (floor 0 = ground-floor shops), on
//     long facade edges (len >= 10 and >= 0.4 * longest edge): concrete balcony
//     slab protruding 1.05 m + steel grille bars + top rail + end panels.
//     Pure grid, no rng = fully deterministic.
//   * courtyard trees: scattered in the gaps between parallel slab rows (bbox
//     separation 6..45 m, overlap > 4 m on the other axis), seeded mulberry32
//     (corridor-centre hash, same convention as zone_ktt.js kttTemplateFor),
//     constrained: off-road (makeTileIndex.onRoad), outside every building bbox
//     +1 m, capped 60 trees/tile.
// Runs AFTER applyTileZoning (b.rule / b.forceStyle set) and BEFORE
// districtCivicPass (which pulls the restyled buildings out of bData.buildings).
// Merge order: ZN00 (zones.js) -> ZP03. Depends on: zones.js makeTileIndex,
// core/00_const.js mulberry32. Geometry helpers are local copies of the
// district_civic.js / zone_state.js idioms (those modules export no helpers).
import { makeTileIndex } from './zones.js';
import { mulberry32 } from '../../core/00_const.js';

const SOV_F = 3.1; // MUST match district_civic.js SOV_F (cage/window grid alignment)
const C = {
  concrete: [0.62, 0.6, 0.56], cage: [0.42, 0.44, 0.47],
  leaf: [0.2, 0.42, 0.3], leaf2: [0.27, 0.49, 0.32], trunk: [0.36, 0.27, 0.18],
};

// ---- tiny geometry writer (district_civic.js / zone_state.js idioms, local copy) ----
function acc() { return { p: [], n: [], c: [], u: [] }; }

// Quad a-b-c-d (triangulated a-b-c + a-c-d) re-ordered to face n; uv 0..1.
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; }
  }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) {
    A.p.push(t[i][0], t[i][1], t[i][2]);
    A.n.push(nx, ny, nz);
    A.c.push(c[0], c[1], c[2]);
    A.u.push(uv[i][0], uv[i][1]);
  }
}

// Oriented box: base centre (ox,oy,oz); w along (dx,dz), h up, dp along (nx,nz).
// 4 quads, no bottom face (8 tris). Copy of district_civic.js box().
function obox(A, ox, oy, oz, dx, dz, nx, nz, w, h, dp, c) {
  const ax = ox - dx * w / 2, az = oz - dz * w / 2;
  const bx = ox + dx * w / 2, bz = oz + dz * w / 2;
  const fx = ax + nx * dp, fz = az + nz * dp;
  const gx = bx + nx * dp, gz = bz + nz * dp;
  const ty = oy + h;
  q(A, [ax, oy, az], [bx, oy, bz], [gx, ty, gz], [fx, ty, fz], nx, 0, nz, c);
  q(A, [ax, ty, az], [bx, ty, bz], [gx, ty, gz], [fx, ty, fz], 0, 1, 0, c);
  q(A, [ax, oy, az], [fx, oy, fz], [fx, ty, fz], [ax, ty, az], -dx, 0, -dz, c);
  q(A, [bx, oy, bz], [gx, oy, gz], [gx, ty, gz], [bx, ty, bz], dx, 0, dz, c);
}

function finish(THREE, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  return g;
}

// ---- footprint helpers (copies of district_civic.js) ----
function ringBBox(r) {
  let mnx = 1e9, mnz = 1e9, mxx = -1e9, mxz = -1e9;
  for (const p of r) {
    if (p[0] < mnx) mnx = p[0];
    if (p[0] > mxx) mxx = p[0];
    if (p[1] < mnz) mnz = p[1];
    if (p[1] > mxz) mxz = p[1];
  }
  return [mnx, mxx, mnz, mxz];
}

function ringCentroid(r) {
  let x = 0, z = 0;
  for (const p of r) { x += p[0]; z += p[1]; }
  return [x / r.length, z / r.length];
}

// Edge frames: midpoint, unit dir, outward normal (away from centroid), length.
function edgesOf(ring) {
  const [cx, cz] = ringCentroid(ring);
  const out = [];
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % n];
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.4) continue;
    const ux = dx / len, uz = dz / len;
    let nx = uz, nz = -ux;
    const mx = (p0[0] + p1[0]) / 2 - cx, mz = (p0[1] + p1[1]) / 2 - cz;
    if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
    out.push({ mx: (p0[0] + p1[0]) / 2, mz: (p0[1] + p1[1]) / 2, ux, uz, nx, nz, len });
  }
  return out;
}

// ---- tree (copy of zone_state.js tree/blob; crown = 4x7-quad ellipsoid) ----
function blob(A, x, y, z, r, c) {
  const P = (i, j) => { const t = Math.PI * i / 4, f = Math.PI * 2 * j / 7; return [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)]; };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) {
    const v = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)], n = P(i + 0.5, j + 0.5), k = 0.85 + 0.2 * n[1];
    const w = v.map((p) => [x + p[0] * r, y + p[1] * r * 0.85, z + p[2] * r]);
    q(A, w[0], w[1], w[2], w[3], n[0], n[1], n[2], [c[0] * k, c[1] * k, c[2] * k]);
  }
}
function tree(A, x, z, s, rng) {
  const leaf = rng() < 0.5 ? C.leaf : C.leaf2;
  obox(A, x, 0, z, 1, 0, 0, 1, 0.26 * s, 1.5 * s, 0.26 * s, C.trunk);
  blob(A, x, 2.5 * s, z, 1.5 * s, leaf); blob(A, x + 0.7 * s, 3.2 * s, z + 0.4 * s, 1.0 * s, leaf);
}

let mat = null;
function decorMat(THREE) {
  if (!mat) mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  return mat;
}

// ktt slab records that districtCivicPass will build as 'soviet' (filter mirrors
// the zone_rules.js ktt handler GENERIC kinds + the FORCE_STYLES passthrough).
export function kttSlabs(bData) {
  return ((bData && bData.buildings) || []).filter(
    (b) => b && b.rule === 'ktt' && b.forceStyle === 'soviet' && b.ring && b.ring.length > 2);
}

// Cage balconies on the long facade edges; returns the cage count.
function kttCages(A, b) {
  const lv = Math.min(6, Math.max(1, b.levels || 3)); // same clamp as district_civic passthrough
  const edges = edgesOf(b.ring);
  if (lv < 2 || !edges.length) return 0;
  let maxLen = 0;
  for (const e of edges) if (e.len > maxLen) maxLen = e.len;
  let n = 0;
  for (const e of edges) {
    if (e.len < 10 || e.len < maxLen * 0.4) continue; // long facades only (street + court sides)
    const nb = Math.max(1, Math.floor(e.len / 3.4));  // buildSoviet window bays
    const cw = Math.min(2.4, (e.len / nb) * 0.72);    // cage width < bay pitch
    const nbars = Math.max(3, Math.round(cw / 0.5));
    for (let f = 1; f < lv; f++) {                    // f = 0: ground floor = shops, no cages
      const y = f * SOV_F;
      for (let i = 0; i < nb; i++) {
        const t = ((i + 0.5) / nb - 0.5) * e.len;
        const wx = e.mx + e.ux * t, wz = e.mz + e.uz * t; // wall point (facade line)
        // concrete balcony slab: 1.05 m deep out from the wall, 0.12 thick
        obox(A, wx, y, wz, e.ux, e.uz, e.nx, e.nz, cw, 0.12, 1.05, C.concrete);
        // steel grille: vertical bars across the front edge + top rail
        const yb = y + 0.12, rh = 1.0;
        for (let k = 0; k <= nbars; k++) {
          const s = (k / nbars - 0.5) * cw;
          const px = wx + e.ux * s + e.nx * 1.0, pz = wz + e.uz * s + e.nz * 1.0;
          q(A, [px - e.ux * 0.03, yb, pz - e.uz * 0.03], [px + e.ux * 0.03, yb, pz + e.uz * 0.03],
            [px + e.ux * 0.03, yb + rh, pz + e.uz * 0.03], [px - e.ux * 0.03, yb + rh, pz - e.uz * 0.03],
            e.nx, 0, e.nz, C.cage);
        }
        obox(A, wx + e.nx * 1.0, yb + rh, wz + e.nz * 1.0, e.ux, e.uz, e.nx, e.nz, cw + 0.06, 0.07, 0.07, C.cage);
        // end panels (side grilles)
        for (const sgn of [-1, 1]) {
          const sx = wx + e.ux * sgn * cw * 0.5, sz = wz + e.uz * sgn * cw * 0.5;
          q(A, [sx, yb, sz], [sx + e.nx * 1.0, yb, sz + e.nz * 1.0],
            [sx + e.nx * 1.0, yb + rh, sz + e.nz * 1.0], [sx, yb + rh, sz],
            e.ux * sgn, 0, e.uz * sgn, C.cage);
        }
        n++;
      }
    }
  }
  return n;
}

// Courtyard trees in the gaps between parallel slab rows; returns tree count.
const MAX_TREES = 60;
function kttTrees(A, slabs, bData, idx) {
  const boxes = ((bData && bData.buildings) || [])
    .filter((b) => b && b.ring && b.ring.length > 2).map((b) => ringBBox(b.ring));
  const sboxes = slabs.map((b) => ringBBox(b.ring));
  let n = 0;
  for (let i = 0; i < sboxes.length && n < MAX_TREES; i++) {
    for (let j = i + 1; j < sboxes.length && n < MAX_TREES; j++) {
      const [ax0, ax1, az0, az1] = sboxes[i], [bx0, bx1, bz0, bz1] = sboxes[j];
      const sepZ = Math.max(az0, bz0) - Math.min(az1, bz1); // > 0: rows separated along z
      const sepX = Math.max(ax0, bx0) - Math.min(ax1, bx1); // > 0: rows separated along x
      const ovlX = Math.min(ax1, bx1) - Math.max(ax0, bx0); // > 0: overlap along x
      const ovlZ = Math.min(az1, bz1) - Math.max(az0, bz0);
      let c0, c1, a0, a1, across; // corridor: across = separation axis [c0,c1], along = overlap axis
      if (sepZ >= 6 && sepZ <= 45 && ovlX > 4) { c0 = Math.min(az1, bz1); c1 = Math.max(az0, bz0); a0 = Math.max(ax0, bx0) + 2; a1 = Math.min(ax1, bx1) - 2; across = 'z'; }
      else if (sepX >= 6 && sepX <= 45 && ovlZ > 4) { c0 = Math.min(ax1, bx1); c1 = Math.max(ax0, bx0); a0 = Math.max(az0, bz0) + 2; a1 = Math.min(az1, bz1) - 2; across = 'x'; }
      else continue; // touching / far apart / not parallel rows: no courtyard corridor
      if (a1 - a0 < 6 || c1 - c0 < 6) continue;
      const cx = (a0 + a1) / 2, cz = (c0 + c1) / 2;
      const rng = mulberry32((((Math.round(cx) * 73856093) ^ (Math.round(cz) * 19349663)) >>> 0));
      const count = Math.min(4, 1 + Math.floor((c1 - c0) / 12));
      for (let k = 0; k < count && n < MAX_TREES; k++) {
        const along = a0 + ((k + 0.2 + 0.6 * rng()) / count) * (a1 - a0);
        const lat = c0 + (0.3 + 0.4 * rng()) * (c1 - c0);
        const x = across === 'x' ? lat : along;
        const z = across === 'x' ? along : lat;
        if (idx.onRoad(x, z)) continue;
        let blocked = false;
        for (const [x0, x1, z0, z1] of boxes)
          if (x > x0 - 1 && x < x1 + 1 && z > z0 - 1 && z < z1 + 1) { blocked = true; break; }
        if (blocked) continue;
        tree(A, x, z, 1.5 + rng() * 1.2, rng);
        n++;
      }
    }
  }
  return n;
}

// Pass entry (index.js tile flow, after applyTileZoning + lawnSpots, before
// districtCivicPass). Returns {slabs, cages, trees} stats, or null when the
// tile has no ktt slabs (no mesh, no draw call).
export function zoneKttDecorPass(THREE, group, meshes, bData, data) {
  const slabs = kttSlabs(bData);
  if (!slabs.length) return null;
  const A = acc();
  let cages = 0;
  for (const b of slabs) cages += kttCages(A, b);
  const trees = kttTrees(A, slabs, bData, makeTileIndex(data || {}));
  if (!A.p.length) return null;
  const g = finish(THREE, A);
  const me = new THREE.Mesh(g, decorMat(THREE));
  me.name = 'zone-ktt-decor';
  me.castShadow = true;
  me.receiveShadow = true;
  group.add(me);
  meshes.push(me);
  return { slabs: slabs.length, cages, trees };
}