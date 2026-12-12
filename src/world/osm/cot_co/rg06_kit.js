// rg06_kit.js — RG06 (tho37, WAVE 54): Cột Cờ Hà Nội flag-tower area — OSM walls,
// gates and trees. Geometry baked from live OSM in ./rg06_data.js (attribution inside).
// Budget: +3 draw calls = (1) merged wall/fence/hedge/gate mesh + (2) tree trunk IM
// + (3) tree canopy IM. Visual only, no colliders (ps08/hoang_thang precedent).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../../core/00_const.js';
import { onCarriageway } from '../trunk_guard.js'; // TR01: no trunks on carriageway
import { RG06 } from './rg06_data.js';

// [height, thickness] per OSM barrier kind; city_wall matches hoang_thang WH/T.
const KIND = { wall: [2.2, 0.35], fence: [1.5, 0.10], hedge: [1.0, 0.45], city_wall: [4.6, 1.0] };
// earth-yellow rammed earth / gray stone / hedge green, jittered per segment.
const COL = { wall: [0.58, 0.48, 0.32], city_wall: [0.52, 0.44, 0.34], fence: [0.46, 0.44, 0.40], hedge: [0.24, 0.40, 0.20] };

export function buildRg06CotCo(THREE, opts = {}) {
  const { isWater, groundY } = opts;
  const gy = (x, z) => (groundY ? groundY(x, z, 0) : 0);
  const rng = mulberry32(20261212);
  const group = new THREE.Group();
  group.name = 'rg06CotCo';

  // ---- draw 1: every wall/fence/hedge box + gate posts/lintel, merged ----
  const parts = [];
  const bake = (g, c) => {
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    parts.push(g);
  };
  const jit = (c) => c.map((v) => v * (1 + (rng() - 0.5) * 0.10));
  const box = (x0, z0, x1, z1, h, t, c) => {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
    if (L < 0.05) return;
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    if (isWater && isWater(mx, mz)) return; // walls never cross water
    const g = new THREE.BoxGeometry(L + t, h, t);
    g.rotateY(Math.atan2(-dz, dx));
    g.translate(mx, gy(mx, mz) + h / 2, mz);
    bake(g, c);
  };

  for (const w of RG06.walls) {
    const [h, t] = KIND[w.kind] || KIND.wall;
    const c = jit(COL[w.kind] || COL.wall);
    const P = w.segs; // [[x,z],[x,z], ...] — each consecutive pair is one wall segment
    for (let j = 0; j + 1 < P.length; j += 2) box(P[j][0], P[j][1], P[j + 1][0], P[j + 1][1], h, t, c);
  }
  // OSM gate way 1302800834: two wood posts + lintel beam across the span.
  for (const gt of RG06.gates) {
    const p0 = gt.pts[0], p1 = gt.pts[gt.pts.length - 1];
    for (const p of [p0, p1]) {
      const g = new THREE.BoxGeometry(0.5, 3.4, 0.5);
      g.translate(p[0], gy(p[0], p[1]) + 1.7, p[1]);
      bake(g, jit([0.40, 0.24, 0.16]));
    }
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz);
    const mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2;
    const lg = new THREE.BoxGeometry(L + 0.5, 0.6, 0.35);
    lg.rotateY(Math.atan2(-dz, dx));
    lg.translate(mx, gy(mx, mz) + 3.7, mz);
    bake(lg, jit([0.34, 0.20, 0.13]));
  }
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));
  mesh.name = 'rg06Walls';
  mesh.castShadow = false; // shadow pass +0 (ps08 idiom)
  mesh.receiveShadow = true;
  group.add(mesh);

  // ---- draws 2+3: tree trunks + canopies, instanced (2 per tree) ----
  const pts = [];
  for (const [x, z] of RG06.trees) {
    if (isWater && isWater(x, z)) continue;
    if (onCarriageway(x, z)) continue; // TR01
    pts.push([x, z]);
  }
  if (pts.length) {
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.10, 0.17, 2.0, 5),
      new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }), pts.length);
    const cans = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), pts.length);
    trunks.name = 'rg06Trunks'; cans.name = 'rg06Canopies';
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3();
    const S = new THREE.Vector3(), C = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    pts.forEach(([x, z], i) => {
      const y0 = gy(x, z), s = 0.85 + rng() * 0.45;
      Q.setFromAxisAngle(up, rng() * Math.PI * 2);
      P.set(x, y0 + s, z); M.compose(P, Q, S.set(s, s, s)); trunks.setMatrixAt(i, M);
      C.setHSL(0.07 + rng() * 0.03, 0.32, 0.15 + rng() * 0.07); trunks.setColorAt(i, C);
      const r = 1.5 + rng() * 1.1;
      P.set(x, y0 + 2.0 * s + r * 0.55, z);
      M.compose(P, Q, S.set(r, r * (0.72 + rng() * 0.3), r)); cans.setMatrixAt(i, M);
      C.setHSL(0.27 + rng() * 0.07, 0.40 + rng() * 0.18, 0.24 + rng() * 0.10); cans.setColorAt(i, C);
    });
    trunks.instanceMatrix.needsUpdate = true; cans.instanceMatrix.needsUpdate = true;
    if (trunks.instanceColor) trunks.instanceColor.needsUpdate = true;
    if (cans.instanceColor) cans.instanceColor.needsUpdate = true;
    for (const m of [trunks, cans]) { m.castShadow = false; m.receiveShadow = true; group.add(m); }
  }
  return group;
}