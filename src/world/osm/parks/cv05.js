// cv05.js - WAVE 8 CV05: four gardens (Lac Long Quan, Thung Lung Ho Tay,
// Dam Dong, Hoa Gia Vang) get lawn dressing: perimeter footpaths, tree rows,
// benches, lamps, waterfront railing, entrance paths and name boards.
// Ring data generated offline from play-v4 tile JSONs (see cv05_data.js).
// Helpers shared in shape with parks/cv02.js but self-contained on purpose
// so CV05.patch does not depend on CV02 file content.
import { GARDENS } from './cv05_data.js';
import { onCarriageway } from '../trunk_guard.js'; // TR01: trunk-on-carriageway guard

// ---- helpers (pip / normalsOf / ringWalk / band / seg / boxArr / arr) ----
function pip(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// building whose centroid lands in the park belt -> removed (WAVE 8 rule)
function normalsOf(ring) {
  const n = ring.length, out = [];
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= n; cz /= n;
  for (let i = 0; i < n; i++) {
    const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    let nx = dz, nz = -dx; // perp
    if ((ring[i][0] + nx - cx) * (ring[i][0] - cx) + (ring[i][1] + nz - cz) * (ring[i][1] - cz) < 0) { nx = -nx; nz = -nz; }
    out.push([nx, nz]);
  }
  return out;
}

// sample a closed ring at arc-length s with its normal
function ringWalk(ring, nrm, step) {
  const n = ring.length, pts = [];
  let acc = 0;
  const segL = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segL.push(L); total += L;
  }
  let s = 0, i = 0;
  while (s < total) {
    while (i < n && s > acc + segL[i]) { acc += segL[i]; i++; }
    if (i >= n) break;
    const t = segL[i] > 0 ? (s - acc) / segL[i] : 0;
    const a = ring[i], b = ring[(i + 1) % n], na = nrm[i], nb = nrm[(i + 1) % n];
    pts.push({
      x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t,
      nx: na[0] + (nb[0] - na[0]) * t, nz: na[1] + (nb[1] - na[1]) * t,
      tx: (b[0] - a[0]) / (segL[i] || 1), tz: (b[1] - a[1]) / (segL[i] || 1),
    });
    s += step;
  }
  return pts;
}

// horizontal band between ring offsets offA..offB (DoubleSide mats, +Y normals)
function band(A, ring, nrm, offA, offB, y) {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const p = ring[i], q = ring[j], na = nrm[i], nb = nrm[j];
    const ax = p[0] + na[0] * offA, az = p[1] + na[1] * offA;
    const bx = p[0] + na[0] * offB, bz = p[1] + na[1] * offB;
    const cx2 = q[0] + nb[0] * offB, cz2 = q[1] + nb[1] * offB;
    const dx2 = q[0] + nb[0] * offA, dz2 = q[1] + nb[1] * offA;
    // two tris, +Y normal, both windings covered by DoubleSide anyway
    A.pos.push(ax, y, az, bx, y, bz, cx2, y, cz2);
    A.pos.push(ax, y, az, cx2, y, cz2, dx2, y, dz2);
    for (let k = 0; k < 6; k++) A.nrm.push(0, 1, 0);
  }
}

// straight ribbon a->b, width w (entrance paths)
function seg(A, ax, az, bx, bz, w, y) {
  let dx = bx - ax, dz = bz - az;
  const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
  const nx = -dz * w / 2, nz = dx * w / 2;
  A.pos.push(ax - nx, y, az - nz, bx - nx, y, bz - nz, bx + nx, y, bz + nz);
  A.pos.push(ax - nx, y, az - nz, bx + nx, y, bz + nz, ax + nx, y, az + nz);
  for (let k = 0; k < 6; k++) A.nrm.push(0, 1, 0);
}

// axis-aligned box into a bucket (name board)
function boxArr(A, w, h, d, x, y, z) {
  const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
  const f = [[0, 3, 2, 1, 0, -1, 0], [4, 5, 6, 7, 0, 1, 0], [0, 1, 5, 4, 0, 0, -1], [2, 3, 7, 6, 0, 0, 1], [1, 2, 6, 5, 1, 0, 0], [3, 0, 4, 7, -1, 0, 0]];
  for (const [a, b, c, d2, nx, ny, nz] of f) {
    A.pos.push(...v[a], ...v[b], ...v[c]);
    A.pos.push(...v[a], ...v[c], ...v[d2]);
    for (let k = 0; k < 6; k++) A.nrm.push(nx, ny, nz);
  }
}

const arr = () => ({ pos: [], nrm: [] });
// ---- instancing + jitter ----
function inst(THREE, geo, mat, list) {
  if (!list.length) return null;
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3(), s = new THREE.Vector3();
  list.forEach((it, i) => {
    q.setFromAxisAngle(up, it.ry || 0);
    p.set(it.x, it.y, it.z);
    s.set(it.sx || 1, it.sy || 1, it.sz || 1);
    mm.compose(p, q, s);
    im.setMatrixAt(i, mm);
  });
  im.instanceMatrix.needsUpdate = true;
  im.userData.noCast = true;
  return im;
}

// hash jitter for tree/crown variety (deterministic)
const h1 = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
// ---- mesh from a position/normal bucket ----
function mesh(THREE, A, mat, name) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.name = name; m.userData.noCast = true;
  return m;
}
// ---- CV05 garden logic (WAVE 8): 4 parks, one global group, one patch ----
export function parkHide5(b) {
  const r = b.ring;
  if (!r || !r.length) return false;
  const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cz = r.reduce((s, p) => s + p[1], 0) / r.length;
  for (const g of GARDENS) for (const ring of g.g) if (pip(cx, cz, ring)) return true;
  return false;
}

let M5 = null;
function mats5(THREE) {
  if (M5) return M5;
  const std = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  M5 = {
    pave: std(0xcac4b4), rail: std(0xded8ca), trunk: std(0x5a4330), leaf: std(0x41782f),
    wood: std(0x7a5a38), post: std(0x3a3a3a), head: std(0xf2e6c0), board: std(0x2f6b33),
  };
  return M5;
}

export function buildParks5(THREE) {
  const M = mats5(THREE);
  const pathA = arr(), entA = arr(), railA = arr(), boardA = arr();
  const trunk = [], crown = [], rpost = [], bseat = [], bback = [], lpost = [], lhead = [];
  let seed = 7;
  for (const G of GARDENS) {
    const cx = G.c[0], cz = G.c[1];
    const gpts = [];
    for (const ring of G.g) for (const p of ring) gpts.push(p);
    for (const ring of G.g) {
      const nrm = normalsOf(ring);
      band(pathA, ring, nrm, -1.6, -4.6, 0.05); // perimeter footpath just inside the belt
      for (const w of ringWalk(ring, nrm, 14)) { // tree row inside
        const j = h1(seed++);
        const tx = w.x + w.nx * -9.5, tz = w.z + w.nz * -9.5;
        if (onCarriageway(tx, tz)) continue; // TR01: no trunk on the carriageway
        trunk.push({ x: tx, y: 1.3, z: tz, ry: j * 3.1 });
        crown.push({ x: tx, y: 2.6 + j * 0.9, z: tz, ry: j * 6.2, sx: 1 + j * 0.5, sy: 1 + j * 0.4, sz: 1 + j * 0.5 });
      }
      for (const w of ringWalk(ring, nrm, 30)) { // benches facing the park centre
        const bx = w.x + w.nx * -3.2, bz = w.z + w.nz * -3.2;
        const ry = Math.atan2(cx - bx, cz - bz);
        bseat.push({ x: bx, y: 0.42, z: bz, ry });
        bback.push({ x: bx - Math.sin(ry) * 0.26, y: 0.62, z: bz - Math.cos(ry) * 0.26, ry });
      }
      for (const w of ringWalk(ring, nrm, 26)) { // lamps inside
        const lx = w.x + w.nx * -6.8, lz = w.z + w.nz * -6.8;
        lpost.push({ x: lx, y: 1.5, z: lz });
        lhead.push({ x: lx, y: 3.1, z: lz, sx: 0.35, sy: 0.18, sz: 0.35 });
      }
    }
    // waterfront railing: water samples near the park, off tile-clip lines
    for (const wr of G.w) {
      const wpts = ringWalk(wr, normalsOf(wr), 6);
      const keep = wpts.map((w) => {
        if (Math.abs(w.x % 500) < 0.6 || Math.abs(w.z % 500) < 0.6) return null;
        let d2 = 1e9;
        for (const p of gpts) { const d = (p[0] - w.x) * (p[0] - w.x) + (p[1] - w.z) * (p[1] - w.z); if (d < d2) d2 = d; }
        return d2 < 900 ? w : null; // within 30 m of the park
      });
      for (let i = 0; i < keep.length; i++) {
        const w = keep[i];
        if (!w) continue;
        const L = Math.hypot(cx - w.x, cz - w.z) || 1;
        const ax = w.x + (cx - w.x) / L * 1.3, az = w.z + (cz - w.z) / L * 1.3;
        rpost.push({ x: ax, y: 0.52, z: az, sx: 0.12, sy: 1.05, sz: 0.12 });
        const b = keep[i + 1];
        if (!b) continue;
        const L2 = Math.hypot(cx - b.x, cz - b.z) || 1;
        seg(railA, ax, az, b.x + (cx - b.x) / L2 * 1.3, b.z + (cz - b.z) / L2 * 1.3, 0.14, 0.98);
      }
    }
    // entrances: nearest road point in 4 directions -> path to nearest green point
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    let ent0 = null;
    for (const dv of dirs) {
      const tx = cx + dv[0] * 70, tz = cz + dv[1] * 70;
      let rp = null, rd = 1e9;
      for (const p of G.r) { const d = (p[0] - tx) * (p[0] - tx) + (p[1] - tz) * (p[1] - tz); if (d < rd) { rd = d; rp = p; } }
      if (!rp) continue;
      let gp = null, gd = 1e9;
      for (const p of gpts) { const d = (p[0] - rp[0]) * (p[0] - rp[0]) + (p[1] - rp[1]) * (p[1] - rp[1]); if (d < gd) { gd = d; gp = p; } }
      if (!gp) continue;
      seg(entA, rp[0], rp[1], gp[0], gp[1], 2.5, 0.055);
      if (!ent0) ent0 = { rp, gp };
    }
    if (ent0) { // name board beside the first entrance
      const rp = ent0.rp;
      let px = -(ent0.gp[1] - rp[1]), pz = ent0.gp[0] - rp[0];
      const L = Math.hypot(px, pz) || 1; px /= L; pz /= L;
      const sx = rp[0] + px * 3.2, sz = rp[1] + pz * 3.2;
      boxArr(boardA, 0.14, 1.5, 0.14, sx - 1.6, 0, sz);
      boxArr(boardA, 0.14, 1.5, 0.14, sx + 1.6, 0, sz);
      boxArr(boardA, 3.4, 1.0, 0.1, sx, 1.25, sz);
    }
  }
  const grp = new THREE.Group();
  grp.name = "osm-cv05";
  if (pathA.pos.length) grp.add(mesh(THREE, pathA, M.pave, "cv05-path"));
  if (entA.pos.length) grp.add(mesh(THREE, entA, M.pave, "cv05-ent"));
  if (railA.pos.length) grp.add(mesh(THREE, railA, M.rail, "cv05-rail"));
  if (boardA.pos.length) grp.add(mesh(THREE, boardA, M.board, "cv05-board"));
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.14, 0.18, 2.6, 6);
  const ico = new THREE.IcosahedronGeometry(1.5, 0);
  const bseatG = new THREE.BoxGeometry(1.5, 0.09, 0.5);
  const bbackG = new THREE.BoxGeometry(1.5, 0.5, 0.09);
  const lpostG = new THREE.CylinderGeometry(0.07, 0.09, 3.0, 6);
  const im = (geo, mat, list) => { const o = inst(THREE, geo, mat, list); if (o) grp.add(o); };
  im(cyl, M.trunk, trunk);
  im(ico, M.leaf, crown);
  im(box, M.post, rpost);
  im(bseatG, M.wood, bseat);
  im(bbackG, M.wood, bback);
  im(lpostG, M.post, lpost);
  im(box, M.head, lhead);
  return grp;
}