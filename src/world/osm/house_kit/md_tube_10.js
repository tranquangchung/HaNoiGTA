// md_tube_10.js — house template: corner-lot tube house with chamfered corner
// (5.0–7.0 m). The front-right corner is cut at 45°: diagonal glass showcase on
// the ground floor, chamfer window above, signs on BOTH street faces, optional
// wrap-around L balcony, rectangular roof with parapet + bulkhead + tank.
//
// CONTRACT: identical to md_tube_01.js — META {id,family,kind,style,widths,
// depths,floors,floorH,slots}; build(THREE, o={w?,d?,floors?,seed?,ring?,mats?})
// -> { geo, group, slots, tris, w, d, floors, h, width, depth, height } | null;
// never throws; local space origin=centre, FRONT=+z, y up; collider = footprint
// AABB inset 0.25, height h (loader-side); slots always arrays. NOTE: collider
// stays the full AABB (corner cut is visual only) — keeps generator colliders.
export const META = {
  id: 'md_tube_10', family: 'md_tube', kind: 'house',
  style: 'corner tube: 45° chamfered corner, showcase glass, two-face signs, L balcony',
  widths: [5.0, 7.0], depths: [12, 20], floors: [4, 6], floorH: 3.3,
  slots: ['facadeSign', 'balcony', 'pavementFront', 'roof', 'wall'],
};
// ---------------- palette (kit.js float convention) ----------------
const P = {
  walls: [[0.88, 0.87, 0.83], [0.82, 0.86, 0.88], [0.90, 0.86, 0.74], [0.80, 0.84, 0.78], [0.88, 0.80, 0.78], [0.78, 0.79, 0.81]],
  shutters: [[0.30, 0.36, 0.40], [0.24, 0.34, 0.46], [0.28, 0.42, 0.32], [0.44, 0.32, 0.24], [0.52, 0.54, 0.56]],
  signs: [[0.12, 0.35, 0.24], [0.45, 0.12, 0.12], [0.14, 0.22, 0.42], [0.50, 0.36, 0.10], [0.22, 0.17, 0.32]],
  doors: [[0.20, 0.24, 0.28], [0.34, 0.22, 0.14], [0.16, 0.30, 0.26]],
  glass: [0.16, 0.22, 0.28], trim: [0.90, 0.89, 0.85], conc: [0.62, 0.60, 0.56],
  plinth: [0.40, 0.40, 0.38], iron: [0.22, 0.23, 0.25], leaf: [0.20, 0.38, 0.18],
  ac: [[0.80, 0.81, 0.82], [0.70, 0.72, 0.74]], tank: [0.84, 0.85, 0.87],
};
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const pick = (rng, a) => a[(rng() * a.length) | 0] || a[0];

// ---------------- geometry writer (same conventions as fr_villa_06 / kit.js) ---
function acc() { return { p: [], n: [], c: [], u: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); A.u.push(uv[i][0], uv[i][1]); }
}
function tri(A, p0, p1, p2, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p2; p2 = t; } }
  for (const p of [p0, p1, p2]) { A.p.push(p[0], p[1], p[2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); }
  A.u.push(0, 0, 1, 0, 0.5, 1);
}
function box(A, ox, oy, oz, dx, dz, nx, nz, w, h, dp, c) {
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
  g.computeBoundingSphere();
  return g;
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}


// ---------------- builder ------------------------------------------------------
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    o = o || {};
    const M = META;
    const seed = Number.isFinite(o.seed) ? (o.seed | 0) : 20261211;
    const rng = mulberry32(seed);
    const fin = (v, lo, hi, df) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : df);
    let w = fin(o.w, M.widths[0], M.widths[1], (M.widths[0] + M.widths[1]) / 2);
    let d = fin(o.d, M.depths[0], M.depths[1], (M.depths[0] + M.depths[1]) / 2);
    if (Array.isArray(o.ring) && o.ring.length >= 3) {
      let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9;
      for (const pt of o.ring) {
        if (!Array.isArray(pt)) continue;
        const x = +pt[0], z = +pt[1];
        if (Number.isFinite(x) && Number.isFinite(z)) { mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mnz = Math.min(mnz, z); mxz = Math.max(mxz, z); }
      }
      if (mxx - mnx > 0.5 && mxz - mnz > 0.5) {
        const bw = mxx - mnx, bd = mxz - mnz;
        if (bw >= bd) { w = fin(bw, M.widths[0], M.widths[1], w); d = fin(bd, M.depths[0], M.depths[1], d); }
        else { w = fin(bd, M.widths[0], M.widths[1], w); d = fin(bw, M.depths[0], M.depths[1], d); }
      }
    }
    const fl = Number.isFinite(o.floors) ? Math.round(fin(o.floors, M.floors[0], M.floors[1], M.floors[0]))
      : M.floors[0] + ((rng() * (M.floors[1] - M.floors[0] + 1)) | 0);
    const F = M.floorH, H = fl * F;

    const age = 0.84 + rng() * 0.16;
    const wallC = mul(pick(rng, P.walls), age);
    const wallD = mul(wallC, 0.84);
    const trimC = mul(P.trim, 0.94 + rng() * 0.06);
    const shutC = pick(rng, P.shutters);
    const signC = pick(rng, P.signs);
    const signC2 = mul(pick(rng, P.signs), 0.92);
    const doorC = pick(rng, P.doors);
    const acC = pick(rng, P.ac);
    const gl = P.glass;
    const c = Math.min(1.4, w * 0.28);          // chamfer size
    const openShop = rng() < 0.65;
    const hasSideSign = rng() < 0.6;
    const hasBal = fl >= 4 && rng() < 0.7;
    const grime = rng() < 0.4 ? 1 + ((rng() * 3) | 0) : 0;
    const hasTank = rng() < 0.4;

    const A = acc();
    const t = 0.24, zf = d / 2, zb = -d / 2, xb = w / 2;
    // chamfer geometry: edge from (xb, zf-c) to (xb-c, zf); centre + unit vecs
    const ccx = xb - c / 2, ccz = zf - c / 2;   // chamfer centre
    const ux = -0.7071, uz = 0.7071;            // along the chamfer edge
    const nx2 = 0.7071, nz2 = 0.7071;           // outward normal

    // shell: front (w-c) + right (d-c) + chamfer wall + back + left
    box(A, -c / 2, 0, zf - t, 1, 0, 0, 1, w - c, H, t, wallC);
    box(A, xb - t, 0, -c / 2, 0, 1, 1, 0, d - c, H, t, wallC);
    box(A, ccx, 0, ccz, ux, uz, nx2, nz2, c * 1.4142, H, t, wallC);
    box(A, 0, 0, zb + t, 1, 0, 0, -1, w, H, t, wallC);
    box(A, -xb + t, 0, 0, 0, 1, -1, 0, d, H, t, wallC);
    // plinths: front + right + chamfer
    box(A, -c / 2, 0, zf, 1, 0, 0, 1, w - c + 0.05, 0.24, 0.07, P.plinth);
    box(A, xb, 0, -c / 2, 0, 1, 1, 0, d - c + 0.05, 0.24, 0.07, P.plinth);
    box(A, ccx, 0, ccz, ux, uz, nx2, nz2, c * 1.4142, 0.24, 0.07, P.plinth);
    // floor band on front + chamfer
    box(A, -c / 2, F - 0.20, zf, 1, 0, 0, 1, w - c + 0.04, 0.15, 0.06, trimC);
    box(A, ccx, F - 0.20, ccz, ux, uz, nx2, nz2, c * 1.4142, 0.15, 0.06, trimC);

    // ground floor: door at the end of the front wall + showcase bay (or roller)
    const dx0 = xb - c - 0.75;
    const bayL = -xb + 0.3, bayR = dx0 - 0.72, bayW = Math.max(1.2, bayR - bayL);
    const bcx = (bayL + bayR) / 2;
    box(A, dx0, 0, zf, 1, 0, 0, 1, 1.0, 2.15, 0.07, doorC);
    q(A, [dx0 - 0.5, 2.2, zf + 0.012], [dx0 + 0.5, 2.2, zf + 0.012], [dx0 + 0.5, 2.55, zf + 0.012], [dx0 - 0.5, 2.55, zf + 0.012], 0, 0, 1, gl);
    if (openShop) {
      q(A, [bcx - bayW / 2, 0.22, zf + 0.012], [bcx + bayW / 2, 0.22, zf + 0.012], [bcx + bayW / 2, 2.38, zf + 0.012], [bcx - bayW / 2, 2.38, zf + 0.012], 0, 0, 1, gl);
      box(A, bcx, 2.38, zf, 1, 0, 0, 1, bayW + 0.2, 0.16, 0.12, mul(doorC, 1.25));
      box(A, bcx, 0, zf, 1, 0, 0, 1, bayW + 0.2, 0.22, 0.14, P.conc);
    } else {
      q(A, [bcx - bayW / 2, 0.08, zf + 0.02], [bcx + bayW / 2, 0.08, zf + 0.02], [bcx + bayW / 2, 2.42, zf + 0.02], [bcx - bayW / 2, 2.42, zf + 0.02], 0, 0, 1, mul(shutC, 0.9));
      for (let g = 1; g <= 3; g++) q(A, [bcx - bayW / 2, 0.08 + g * 0.58, zf + 0.03], [bcx + bayW / 2, 0.08 + g * 0.58, zf + 0.03], [bcx + bayW / 2, 0.13 + g * 0.58, zf + 0.03], [bcx - bayW / 2, 0.13 + g * 0.58, zf + 0.03], 0, 0, 1, mul(shutC, 0.6));
    }
    // corner showcase glass on the chamfer (ground floor)
    const L2 = c * 1.4142 - 0.5;
    const e1x = ccx - ux * L2 / 2, e1z = ccz - uz * L2 / 2;
    const e2x = ccx + ux * L2 / 2, e2z = ccz + uz * L2 / 2;
    q(A, [e1x, 0.3, e1z], [e2x, 0.3, e2z], [e2x, 2.4, e2z], [e1x, 2.4, e1z], nx2, 0, nz2, gl);
    // signs on both faces
    box(A, -c / 2, 2.62, zf, 1, 0, 0, 1, w - c - 0.3, 0.6, 0.14, signC);
    box(A, -c / 2, 2.54, zf, 1, 0, 0, 1, w - c - 0.3, 0.09, 0.17, trimC);
    if (hasSideSign) {
      box(A, xb, 2.62, -c / 2 - 0.2, 0, 1, 1, 0, d - c - 0.8, 0.6, 0.14, signC2);
      box(A, xb, 2.54, -c / 2 - 0.2, 0, 1, 1, 0, d - c - 0.8, 0.09, 0.17, trimC);
    }

    // upper floors: front windows + chamfer window + AC + sides/back
    const fw = w - c;                            // front wall width
    const nB = Math.max(2, Math.round((fw - 1.0) / 2.5));
    const bw = fw / nB, gw = Math.min(1.2, bw * 0.52), gh = 1.4;
    for (let f = 1; f < fl; f++) {
      const y0 = f * F + 0.95;
      for (let i = 0; i < nB; i++) {
        const cx = -xb + (i + 0.5) * bw;
        q(A, [cx - gw / 2, y0, zf + 0.012], [cx + gw / 2, y0, zf + 0.012], [cx + gw / 2, y0 + gh, zf + 0.012], [cx - gw / 2, y0 + gh, zf + 0.012], 0, 0, 1, gl);
        if (rng() < 0.55) {
          for (const s of [-1, 1]) q(A, [cx + s * (gw / 2 + 0.06) - 0.24, y0 - 0.05, zf + 0.05], [cx + s * (gw / 2 + 0.06) + 0.24, y0 - 0.05, zf + 0.05], [cx + s * (gw / 2 + 0.06) + 0.24, y0 + gh + 0.05, zf + 0.05], [cx + s * (gw / 2 + 0.06) - 0.24, y0 + gh + 0.05, zf + 0.05], 0, 0, 1, mul(shutC, 0.92));
        }
        q(A, [cx - gw / 2 - 0.1, y0 - 0.09, zf + 0.02], [cx + gw / 2 + 0.1, y0 - 0.09, zf + 0.02], [cx + gw / 2 + 0.1, y0 - 0.02, zf + 0.02], [cx - gw / 2 - 0.1, y0 - 0.02, zf + 0.02], 0, 0, 1, trimC);
      }
      // chamfer window (upper floors)
      q(A, [ccx - ux * 0.45, y0 + 0.1, ccz - uz * 0.45], [ccx + ux * 0.45, y0 + 0.1, ccz + uz * 0.45], [ccx + ux * 0.45, y0 + 1.35, ccz + uz * 0.45], [ccx - ux * 0.45, y0 + 1.35, ccz - uz * 0.45], nx2, 0, nz2, gl);
      if (rng() < 0.4) box(A, -xb + bw * 0.5, y0 + gh + 0.15, zf, 1, 0, 0, 1, 0.62, 0.45, 0.26, acC);
      if (rng() < 0.5) {
        const cz = (rng() - 0.5) * (d - 5);
        q(A, [xb + 0.012, y0 + 0.1, cz - 0.45], [xb + 0.012, y0 + 0.1, cz + 0.45], [xb + 0.012, y0 + 1.2, cz + 0.45], [xb + 0.012, y0 + 1.2, cz - 0.45], 1, 0, 0, gl);
      }
      if (rng() < 0.4) {
        const cz = (rng() - 0.5) * (d - 4);
        q(A, [-xb - 0.012, y0 + 0.1, cz - 0.45], [-xb - 0.012, y0 + 0.1, cz + 0.45], [-xb - 0.012, y0 + 1.2, cz + 0.45], [-xb - 0.012, y0 + 1.2, cz - 0.45], -1, 0, 0, gl);
      }
      if (rng() < 0.85)
        q(A, [-0.7, y0 + 0.15, zb - 0.012], [0.7, y0 + 0.15, zb - 0.012], [0.7, y0 + 1.2, zb - 0.012], [-0.7, y0 + 1.2, zb - 0.012], 0, 0, -1, gl);
    }

    // wrap-around L balcony on floor 1 (front slab + side slab)
    const balSlots = [];
    if (hasBal) {
      const y0 = F;
      const fwB = fw - 0.4, sideB = Math.max(1.2, d - c - 1.6);
      box(A, -c / 2, y0 - 0.06, zf, 1, 0, 0, 1, fwB, 0.13, 0.8, P.conc);
      box(A, xb, y0 - 0.06, -c / 2 - 0.4, 0, 1, 1, 0, sideB, 0.13, 0.5, P.conc);
      for (const ry of [0.52, 0.84]) {
        q(A, [-c / 2 - fwB / 2, y0 + ry, zf + 0.76], [-c / 2 + fwB / 2, y0 + ry, zf + 0.76], [-c / 2 + fwB / 2, y0 + ry + 0.07, zf + 0.76], [-c / 2 - fwB / 2, y0 + ry + 0.07, zf + 0.76], 0, 0, 1, P.iron);
        q(A, [xb + 0.44, y0 + ry, -c / 2 - 0.4 - sideB / 2], [xb + 0.44, y0 + ry, -c / 2 - 0.4 + sideB / 2], [xb + 0.44, y0 + ry + 0.07, -c / 2 - 0.4 + sideB / 2], [xb + 0.44, y0 + ry + 0.07, -c / 2 - 0.4 - sideB / 2], 1, 0, 0, P.iron);
      }
      for (let i = 0; i < 3; i++) {
        const cx = -c / 2 - fwB / 2 + 0.15 + i * ((fwB - 0.3) / 2);
        q(A, [cx, y0 + 0.12, zf + 0.76], [cx + 0.06, y0 + 0.12, zf + 0.76], [cx + 0.06, y0 + 0.92, zf + 0.76], [cx, y0 + 0.92, zf + 0.76], 0, 0, 1, P.iron);
      }
      q(A, [-0.7, y0 + 0.07, zf + 0.012], [0.7, y0 + 0.07, zf + 0.012], [0.7, y0 + 2.3, zf + 0.012], [-0.7, y0 + 2.3, zf + 0.012], 0, 0, 1, gl);
      balSlots.push({ x: -c / 2, y: y0, z: zf, w: fwB, depth: 0.8, n: [0, 0, 1] });
      balSlots.push({ x: xb, y: y0, z: -c / 2 - 0.4, w: sideB, depth: 0.5, n: [1, 0, 0] });
    }

    // rectangular roof + parapet + bulkhead + tank
    q(A, [-xb, H + 0.01, zb], [xb, H + 0.01, zb], [xb, H + 0.01, zf], [-xb, H + 0.01, zf], 0, 1, 0, P.conc);
    box(A, 0, H, zf - 0.08, 1, 0, 0, 1, w, 0.5, 0.16, wallD);
    box(A, 0, H, zb + 0.08, 1, 0, 0, -1, w, 0.5, 0.16, wallD);
    box(A, xb - 0.08, H, 0, 0, 1, 1, 0, d, 0.5, 0.16, wallD);
    box(A, -xb + 0.08, H, 0, 0, 1, -1, 0, d, 0.5, 0.16, wallD);
    if (rng() < 0.5) box(A, -xb + 1.25, H, zb + 1.4, 1, 0, 0, 1, 1.8, 1.9, 1.6, wallD);
    if (hasTank) box(A, xb - 1.1, H + 0.03, zb + 1.1, 1, 0, 0, 1, 0.78, 0.82, 0.78, P.tank);

    // grime streaks
    for (let k = 0; k < grime; k++) {
      const cx = -xb + 0.5 + rng() * (fw - 1.0), y0 = F + 0.95 + ((rng() * Math.max(1, fl - 1)) | 0) * F;
      q(A, [cx - 0.1, y0 - 0.9, zf + 0.02], [cx + 0.1, y0 - 0.9, zf + 0.02], [cx + 0.1, y0 - 0.05, zf + 0.02], [cx - 0.1, y0 - 0.05, zf + 0.02], 0, 0, 1, mul(wallC, 0.74));
    }

    const geo = finish(THREE, A);
    const tris = geo.attributes.position.count / 3;
    const _pa = geo.attributes.position.array; let gMaxY = 0;
    for (let i = 1; i < _pa.length; i += 3) if (_pa[i] > gMaxY) gMaxY = _pa[i];
    let group = null;
    if (THREE.Mesh && THREE.Group) {
      group = new THREE.Group();
      group.name = 'kit_' + META.id;
      const mesh = new THREE.Mesh(geo, (o.mats && o.mats.body) || kitMat(THREE));
      mesh.name = 'kit_body';
      mesh.userData.kit = META.id;
      group.add(mesh);
    }
    return {
      geo, group, tris, w, d, floors: fl, h: Math.max(H + 0.5, gMaxY),
      width: w, depth: d, height: Math.max(H + 0.5, gMaxY),
      slots: {
        facadeSign: [{ x: -c / 2, y: 2.92, z: zf + 0.1, w: Math.max(1.5, fw - 0.3), h: 0.6, n: [0, 0, 1] },
                     ...(hasSideSign ? [{ x: xb + 0.1, y: 2.92, z: -c / 2 - 0.2, w: Math.max(1.5, d - c - 0.8), h: 0.6, n: [1, 0, 0] }] : [])],
        balcony: balSlots,
        pavementFront: [{ x: -c / 2, y: 0, z: zf, w: fw + 1.0, depth: 1.8, n: [0, 0, 1] },
                        { x: xb, y: 0, z: -c / 2, w: 1.8, depth: d - c, n: [1, 0, 0] }],
        roof: [{ x: 0.3, y: H + 0.02, z: -d * 0.08, w: w * 0.5, d: d * 0.45, n: [0, 1, 0] }],
        wall: [{ x: -xb - 0.03, y: 1.9, z: 0, w: d * 0.4, h: 2.4, n: [-1, 0, 0] },
               { x: ccx + nx2 * 0.5, y: 1.9, z: ccz + nz2 * 0.5, w: c, h: 2.4, n: [nx2, 0, nz2] }],
      },
    };
  } catch (e) { return null; }
}
