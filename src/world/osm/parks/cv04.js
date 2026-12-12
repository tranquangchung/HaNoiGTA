// parks/cv04.js — WAVE 8 CV04: Công viên Hồ Xã Đàn park furniture.
// Provenance: PARK_RING / LAKE_RING below are copied verbatim from
// assets/osm/t_-5_3.json (green kind="park", 27 unique pts; water kind="lake",
// 23 unique pts), world metres. The park is a curved ribbon 6.4-16.1 m wide
// (median 11.2) wrapping the lake; OSM roads touch the boundary at all four
// gates (S 3.8 m, E 0.3 m, W 2.4 m, N 0.6 m) and 0 building centroids fall
// inside the park ring, so nothing had to be removed.
// Adds on top of the data.green lawn: lakeside promenade loop (2.6 m wide,
// adaptive shore offset), 4 entrance spurs, stone benches facing the lake
// every ~45 m, low water-edge railing (posts + top rail), park trees on the
// outer band, and a name board at the S gate. Everything merged or instanced:
// ~9 draw calls, ~15k tris. No colliders (low furniture; noted in done.txt).
// API: buildParkCv04(THREE) -> { group, tris }.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../../core/00_const.js';
import { onCarriageway } from '../trunk_guard.js'; // TR01: trunk-on-carriageway guard

const PARK_RING = [[-2304,1642],[-2298.4,1637],[-2291.2,1635.1],[-2273.3,1632.2],[-2248,1631.8],[-2234.1,1633.9],[-2228.3,1637.4],[-2210.9,1659.1],[-2188.1,1692.1],[-2189.7,1693.3],[-2172.4,1715.7],[-2153.7,1735.2],[-2116.3,1771.5],[-2115.9,1771.1],[-2094.1,1795],[-2100,1805.4],[-2107.7,1816.5],[-2226.3,1923.4],[-2229.2,1925],[-2232.3,1924.9],[-2236.3,1923.5],[-2258.8,1911.3],[-2395.1,1833.9],[-2399.4,1830.4],[-2401.6,1826.2],[-2401.2,1822.3],[-2398.6,1816.9]];
const LAKE_RING = [[-2236,1913.7],[-2379.9,1832.1],[-2381.4,1823.2],[-2355.5,1770.9],[-2336.1,1726],[-2326.8,1706.9],[-2299.9,1658],[-2287.4,1643.6],[-2281,1639.9],[-2252.3,1637.3],[-2241.2,1640.2],[-2234.2,1645.5],[-2224.5,1654.8],[-2211.9,1673.4],[-2205.7,1689.4],[-2195.8,1703.6],[-2184.9,1712.3],[-2158.5,1740.2],[-2141.6,1759.4],[-2119.6,1781.2],[-2117.7,1788.8],[-2117.1,1798.9],[-2126.3,1815.2]];

// gate targets: OSM road mouths at the four park corners (tile t_-5_3 roads)
const GATES = [[-2300, 1640], [-2098, 1795], [-2398, 1824], [-2230, 1922]];

// ---------- pure helpers (no THREE needed) ----------

function pip(px, pz, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}

function segDist(px, pz, ring) {
  let best = 1e9;
  for (let i = 0; i < ring.length; i++) {
    const ax = ring[i][0], az = ring[i][1];
    const bx = ring[(i + 1) % ring.length][0], bz = ring[(i + 1) % ring.length][1];
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
    const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L)) : 0;
    const d = Math.hypot(px - ax - t * dx, pz - az - t * dz);
    if (d < best) best = d;
  }
  return best;
}

// walk a closed ring emitting a point every ~step metres (open polyline out)
function resample(ring, step) {
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

// resampled ring + per-point unit outward normal (away from the water)
function shoreSamples(ring, step) {
  const pts = resample(ring, step);
  let cx = 0, cz = 0;
  for (const p of pts) { cx += p[0]; cz += p[1]; }
  cx /= pts.length; cz /= pts.length;
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length], r = pts[(i - 1 + pts.length) % pts.length];
    const dx = q[0] - r[0], dz = q[1] - r[1];
    const L = Math.hypot(dx, dz) || 1;
    let nx = -dz / L, nz = dx / L;
    if (nx * (p[0] - cx) + nz * (p[1] - cz) < 0) { nx = -nx; nz = -nz; }
    if (pip(p[0] + nx * 1.2, p[1] + nz * 1.2, ring)) { nx = -nx; nz = -nz; } // still inside: flip
    out.push({ x: p[0], z: p[1], nx, nz });
  }
  return out;
}

// ---------- THREE-dependent helpers (T = the THREE namespace) ----------

function geo(T, pos) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// flat ribbon of quads along an open polyline [[x,z],...], width 2*halfW at height y
function strip(T, pts, halfW, y) {
  const pos = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
    const dx = bx - ax, dz = bz - az;
    const L = Math.hypot(dx, dz) || 1;
    const nx = (-dz / L) * halfW, nz = (dx / L) * halfW;
    pos.push(
      ax + nx, y, az + nz, bx + nx, y, bz + nz, ax - nx, y, az - nz,
      bx + nx, y, bz + nz, bx - nx, y, bz - nz, ax - nx, y, az - nz);
  }
  return geo(T, pos);
}

function boxG(T, w, h, d, x, y, z, ry) {
  const g = new T.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

// ---------- the builder ----------

export function buildParkCv04(T) {
  const group = new T.Group();
  group.name = 'park-cv04';
  const Y = 0.075; // path surface sits just above the data.green lawn (0.035)
  const dummy = new T.Object3D();

  // promenade: adaptive offset from the lake shore, kept inside the green band
  const shore = shoreSamples(LAKE_RING, 4);
  const prom = shore.map((s) => {
    const dPark = segDist(s.x, s.z, PARK_RING);
    const off = Math.min(3.6, Math.max(2.4, dPark * 0.42));
    return { x: s.x + s.nx * off, z: s.z + s.nz * off, nx: s.nx, nz: s.nz };
  });
  const promPts = prom.map((p) => [p.x, p.z]);
  promPts.push([prom[0].x, prom[0].z]);

  // entrance spurs: prom -> road mouth at each of the 4 gates
  const gateProm = [];
  const pathGeos = [strip(T, promPts, 1.3, Y)];
  for (const g of GATES) {
    let bi = 0, bd = 1e9;
    for (let i = 0; i < prom.length; i++) {
      const d = Math.hypot(prom[i].x - g[0], prom[i].z - g[1]);
      if (d < bd) { bd = d; bi = i; }
    }
    const pp = prom[bi];
    gateProm.push([pp.x, pp.z]);
    let dx = g[0] - pp.x, dz = g[1] - pp.z;
    const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;
    pathGeos.push(strip(T, [[pp.x, pp.z], [g[0] + dx * 1.5, g[1] + dz * 1.5]], 1.5, Y));
  }
  const pathMat = new T.MeshStandardMaterial({ color: 0xab9d84, roughness: 1, metalness: 0, side: T.DoubleSide });
  group.add(new T.Mesh(mergeGeometries(pathGeos), pathMat));

  // stone benches every ~45 m along the promenade, facing the lake
  const benchGeo = mergeGeometries([
    boxG(T, 0.16, 0.42, 0.55, -0.78, 0.21, 0), boxG(T, 0.16, 0.42, 0.55, 0.78, 0.21, 0),
    boxG(T, 1.9, 0.1, 0.6, 0, 0.47, 0), boxG(T, 1.9, 0.42, 0.1, 0, 0.75, -0.27),
  ]);
  const benchXf = [];
  let acc = 0;
  for (let i = 1; i < prom.length; i++) {
    acc += Math.hypot(prom[i].x - prom[i - 1].x, prom[i].z - prom[i - 1].z);
    if (acc < 45) continue;
    acc = 0;
    const p = prom[i];
    if (gateProm.some((g) => Math.hypot(g[0] - p.x, g[1] - p.z) < 7)) continue;
    benchXf.push([p.x - p.nx * 1.15, p.z - p.nz * 1.15, Math.atan2(-p.nx, -p.nz)]);
  }
  const benchMat = new T.MeshStandardMaterial({ color: 0x9a968f, roughness: 0.9, metalness: 0 });
  const benches = new T.InstancedMesh(benchGeo, benchMat, benchXf.length);
  benchXf.forEach((b, i) => {
    dummy.position.set(b[0], Y, b[1]); dummy.rotation.set(0, b[2], 0); dummy.scale.setScalar(1);
    dummy.updateMatrix(); benches.setMatrixAt(i, dummy.matrix);
  });
  benches.instanceMatrix.needsUpdate = true;
  if (benches.computeBoundingSphere) benches.computeBoundingSphere();
  else benches.frustumCulled = false;
  group.add(benches);

  // park trees on the outer band (trunk instanced, canopy instanced + tinted)
  const rng = mulberry32(4071);
  const trees = [];
  for (const s of shoreSamples(LAKE_RING, 9)) {
    if (trees.length >= 110) break;
    const dPark = segDist(s.x, s.z, PARK_RING);
    // radial-only jitter clamped to the band: tangential jitter pushed points
    // across the park ring where the lake-shore band narrows (diag 2026-12-11)
    const off = Math.max(5.0, Math.min(Math.max(5.4, dPark * 0.62) + (rng() - 0.5) * 1.6, dPark - 0.5));
    if (off + 0.4 > dPark) continue;
    const x = s.x + s.nx * off, z = s.z + s.nz * off;
    if (onCarriageway(x, z)) continue; // TR01: no trunk on the carriageway
    if (!pip(x, z, PARK_RING) || segDist(x, z, LAKE_RING) < 4.5) continue;
    if (trees.some((t) => Math.hypot(t[0] - x, t[1] - z) < 8.5)) continue;
    trees.push([x, z, 0.8 + rng() * 0.5, rng() * Math.PI * 2]);
  }
  const trunkGeo = new T.CylinderGeometry(0.16, 0.26, 3.0, 5);
  trunkGeo.translate(0, 1.5, 0);
  const leafGeo = new T.IcosahedronGeometry(1.9, 1);
  leafGeo.translate(0, 3.6, 0);
  const trunks = new T.InstancedMesh(trunkGeo, new T.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1, metalness: 0 }), trees.length);
  const leaves = new T.InstancedMesh(leafGeo, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }), trees.length);
  const col = new T.Color();
  trees.forEach((t, i) => {
    dummy.position.set(t[0], Y, t[1]); dummy.rotation.set(0, t[3], 0); dummy.scale.setScalar(t[2]);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix); leaves.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.29 + rng() * 0.05, 0.42 + rng() * 0.14, 0.3 + rng() * 0.1);
    leaves.setColorAt(i, col);
  });
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  for (const im of [trunks, leaves]) {
    im.instanceMatrix.needsUpdate = true;
    if (im.computeBoundingSphere) im.computeBoundingSphere();
    else im.frustumCulled = false;
  }
  group.add(trunks, leaves);

  // water-edge railing: instanced posts + merged top rail following the shore
  const rail = shoreSamples(LAKE_RING, 3.2).map((s) => [s.x + s.nx * 0.9, s.z + s.nz * 0.9]);
  const postGeo = boxG(T, 0.09, 0.95, 0.09, 0, 0.475, 0);
  const railMat = new T.MeshStandardMaterial({ color: 0x2f4a38, roughness: 0.6, metalness: 0.2 });
  const posts = new T.InstancedMesh(postGeo, railMat, rail.length);
  const railGeos = [];
  for (let i = 0; i < rail.length; i++) {
    const a = rail[i], b = rail[(i + 1) % rail.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) + 0.06;
    dummy.position.set(a[0], Y, a[1]); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
    dummy.updateMatrix(); posts.setMatrixAt(i, dummy.matrix);
    railGeos.push(boxG(T, len, 0.07, 0.07, (a[0] + b[0]) / 2, Y + 0.92, (a[1] + b[1]) / 2, Math.atan2(-dz, dx)));
  }
  posts.instanceMatrix.needsUpdate = true;
  if (posts.computeBoundingSphere) posts.computeBoundingSphere();
  else posts.frustumCulled = false;
  group.add(posts, new T.Mesh(mergeGeometries(railGeos), railMat));

  // name board at the S gate, standing clear of the spur
  const sProm = prom.reduce((best, p) => {
    const d = Math.hypot(p.x - GATES[0][0], p.z - GATES[0][1]);
    return d < best.d ? { d, p } : best;
  }, { d: 1e9, p: prom[0] }).p;
  let sx = GATES[0][0] - sProm.x, sz = GATES[0][1] - sProm.z;
  const sL = Math.hypot(sx, sz) || 1; sx /= sL; sz /= sL;
  const cands = [0.55, -0.55, 0].map((side) => {
    const px = sProm.x + sx * sL * 0.55 - sz * side * 4.4;
    const pz = sProm.z + sz * sL * 0.55 + sx * side * 4.4;
    return [px, pz];
  }).concat([[sProm.x + sProm.nx * 2.2, sProm.z + sProm.nz * 2.2]]);
  const bp = cands.find((c) => pip(c[0], c[1], PARK_RING) && !pip(c[0], c[1], LAKE_RING) && segDist(c[0], c[1], LAKE_RING) > 2.4)
    || [sProm.x, sProm.z];
  const board = new T.Group();
  board.add(new T.Mesh(mergeGeometries([ // stone posts + base + cap
    boxG(T, 0.22, 1.5, 0.22, -1.15, 0.75, 0), boxG(T, 0.22, 1.5, 0.22, 1.15, 0.75, 0),
    boxG(T, 2.9, 0.18, 0.5, 0, 0.09, 0), boxG(T, 3.0, 0.1, 0.3, 0, 1.87, 0),
  ]), new T.MeshStandardMaterial({ color: 0x8f8b80, roughness: 0.95, metalness: 0 })));
  board.add(new T.Mesh(boxG(T, 2.6, 0.9, 0.1, 0, 1.32, 0),
    new T.MeshStandardMaterial({ color: 0x35513c, roughness: 0.8, metalness: 0 })));
  board.add(new T.Mesh(mergeGeometries([ // abstract white lettering (vincom style)
    boxG(T, 1.8, 0.17, 0.05, 0, 1.52, 0.075), boxG(T, 1.2, 0.13, 0.05, -0.25, 1.2, 0.075),
  ]), new T.MeshStandardMaterial({ color: 0xe9e7de, roughness: 0.7, metalness: 0 })));
  board.position.set(bp[0], Y, bp[1]);
  board.rotation.y = Math.atan2(-sx, -sz); // face the arriving visitor
  group.add(board);

  let tris = 0;
  group.traverse((o) => {
    if (o.isMesh && o.geometry && o.geometry.attributes.position) {
      const g = o.geometry;
      const c = g.index ? g.index.count : g.attributes.position.count;
      tris += (c / 3) * (o.isInstancedMesh ? o.count : 1);
    }
  });
  return { group, tris };
}