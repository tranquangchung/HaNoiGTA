// alley_04.js — house template: exposed-brick shophouse (2-3 storeys).
// Unplastered brick facade with concrete coping parapet, barred windows,
// steel-lintelled door under a concrete canopy, laundry line with hanging
// cloth (seed-gated), sign beside the door. Weathered old-quarter look.
//
// CONTRACT: META variant shape; build(THREE, o) -> { geo, group, slots, tris,
// w, d, floors, h, width, depth, height } | null; never throws; origin=centre,
// FRONT=+z, y up; collider loader-side.
export const META = {
  id: 'alley_04', family: 'alley', kind: 'house',
  style: 'exposed brick: barred windows, steel lintel + canopy, laundry line, coping parapet',
  widths: [2.8, 4.0], depths: [10, 15], floors: [2, 3], floorH: 3.1,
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

    const brickC = mul([0.56, 0.33, 0.25], 0.85 + rng() * 0.3);
    const t = 0.2, zf = d / 2, zb = -d / 2, xb = w / 2;
    const A = acc();

    // plinth + brick walls + coping parapet
    box(A, 0, 0, -(d + 0.2) / 2, 1, 0, 0, 1, w + 0.2, 0.22, d + 0.2, P.conc);
    box(A, 0, 0, zf - t, 1, 0, 0, 1, w, H, t, brickC);
    box(A, 0, 0, zb + t, 1, 0, 0, -1, w, H, t, brickC);
    box(A, -xb + t, 0, 0, 0, 1, -1, 0, d - 2 * t, H, t, brickC);
    box(A, xb - t, 0, 0, 0, 1, 1, 0, d - 2 * t, H, t, brickC);
    box(A, 0, H, zf - 0.14, 1, 0, 0, 1, w + 0.16, 0.35, 0.14, P.conc);
    box(A, 0, H, -zf + 0.14, 1, 0, 0, -1, w + 0.16, 0.35, 0.14, P.conc);
    for (const sx of [-1, 1]) box(A, sx * xb, H, 0, 0, 1, -sx, 0, d + 0.16, 0.35, 0.12, brickC);

    // door (left) + steel lintel + concrete canopy
    const doorW = 1.1, dx = -w * 0.24;
    q(A, [dx - doorW / 2, 0.22, zf + 0.02], [dx + doorW / 2, 0.22, zf + 0.02], [dx + doorW / 2, 2.52, zf + 0.02], [dx - doorW / 2, 2.52, zf + 0.02], 0, 0, 1, pick(rng, P.doors));
    box(A, dx, 2.52, zf + 0.02, 1, 0, 0, 1, doorW + 0.3, 0.1, 0.1, P.iron);
    const canH = Math.min(0.8, xb - Math.abs(dx) - 0.05);
    box(A, dx, 2.5, zf + 0.25, 1, 0, 0, 1, canH * 2, 0.1, 0.5, P.conc);

    // barred windows: glass + 2 vertical bars + 1 horizontal bar
    const wx = Math.min(w * 0.28, xb - 0.85);
    const barredAt = (cx, y0) => {
      q(A, [cx - 0.475, y0, zf + 0.02], [cx + 0.475, y0, zf + 0.02], [cx + 0.475, y0 + 1.35, zf + 0.02], [cx - 0.475, y0 + 1.35, zf + 0.02], 0, 0, 1, P.glass);
      for (const bx of [-0.24, 0.24])
        q(A, [cx + bx - 0.025, y0, zf + 0.05], [cx + bx + 0.025, y0, zf + 0.05], [cx + bx + 0.025, y0 + 1.35, zf + 0.05], [cx + bx - 0.025, y0 + 1.35, zf + 0.05], 0, 0, 1, P.iron);
      const ym = y0 + 0.62;
      q(A, [cx - 0.475, ym, zf + 0.05], [cx + 0.475, ym, zf + 0.05], [cx + 0.475, ym + 0.07, zf + 0.05], [cx - 0.475, ym + 0.07, zf + 0.05], 0, 0, 1, P.iron);
    };
    barredAt(wx, 0.85);
    for (let f = 1; f < fl; f++) {
      barredAt(wx, f * F + 0.85);
      if (rng() < 0.4) barredAt(-wx, f * F + 0.85);
    }

    // laundry line: 2 brackets + 2 hanging cloths (seed-gated, above canopy)
    if (rng() < 0.5) {
      const clothC = pick(rng, P.signs);
      for (const sx of [-1, 1]) {
        const lx = sx * w * 0.25;
        box(A, lx, 3.2, zf + 0.02, 1, 0, 0, 1, 0.06, 0.06, 0.35, P.iron);
        q(A, [lx - 0.22, 3.17, zf + 0.34], [lx + 0.22, 3.17, zf + 0.34], [lx + 0.22, 2.8, zf + 0.3], [lx - 0.22, 2.8, zf + 0.3], 0, 0, 1, clothC);
      }
    }

    // sign beside the door
    q(A, [dx + 0.7, 2.75, zf + 0.04], [dx + 1.1, 2.75, zf + 0.04], [dx + 1.1, 3.15, zf + 0.04], [dx + 0.7, 3.15, zf + 0.04], 0, 0, 1, pick(rng, P.signs));

    const geo = finish(THREE, A);
    const tris = geo.attributes.position.count / 3;
    const _pa = geo.attributes.position.array; let gMaxY = 0;
    for (let i = 1; i < _pa.length; i += 3) if (_pa[i] > gMaxY) gMaxY = _pa[i];
    const HH = Math.max(H + 0.35, gMaxY);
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
      geo, group, tris, w, d, floors: fl, h: HH,
      width: w, depth: d, height: HH,
      slots: {
        facadeSign: [{ x: dx + 0.9, y: 2.95, z: zf + 0.06, w: 0.4, h: 0.4, n: [0, 0, 1] }],
        balcony: [],
        pavementFront: [{ x: dx, y: 0, z: zf + 1.5, w: 1.4, depth: 1.2, n: [0, 0, 1] }],
        roof: [{ x: 0, y: H + 0.18, z: 0, w: w * 0.8, d: d * 0.85, n: [0, 1, 0] }],
        wall: [{ x: -xb - 0.02, y: H / 2, z: 0, w: d * 0.8, h: H * 0.8, n: [-1, 0, 0] },
               { x: xb + 0.02, y: H / 2, z: 0, w: d * 0.8, h: H * 0.8, n: [1, 0, 0] }],
      },
    };
  } catch (e) { return null; }
}
