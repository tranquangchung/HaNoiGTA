// fr_villa_07.js — house template: colonial villa (biệt thự kiểu Pháp, nhà vườn phố).
// Stucco massing, columned porch + canopy (balcony above), tall shuttered French
// windows, tiled gable roof. Self-contained: no imports, never throws.
//
// CONTRACT (all house_kit templates; see oq_tube_11.js + tools/house_check.cjs):
//   META  = { id, family, width:[min,max], depth:[min,max], floors:[min,max], height:[min,max] }
//   build(THREE, o) -> { group, tris, width, depth, height, floors, slots } | null
//     o = { w?, d?, floors?, seed?, mats?, ring? } all optional; bad/missing values are
//     clamped or rng-defaulted from META; if o.ring (flat [[x,z],...]) is given, w/d come
//     from its bbox (longest edge = street front). Returns null instead of throwing, ever.
//   Local space: origin = footprint centre on ground; x = width (street front),
//   z = depth, FRONT = +z, y up. Loader places/rotates; collider = AABB of the
//   footprint, inset 0.25, height h (same rule as src/world/osm/houses.js).
//   Geometry uses vertex colours (float rgb 0..1) for the shared houseMats.
//   slots (local space, centres): facadeSign[] plane on front; balcony[] {y=floor,
//   depth}; pavementFront strip in front (z..z+depth); roof[] equipment zone;
//   wall[] side-wall zones. All five categories always present (may be []).
//
// Seed variants: wall colour x age, shutter/door colour, roof tile vs slate, floors
// (2..3), balcony (85%), grime patches.

export const META = {
  id: 'fr_villa_07', family: 'fr_villa',
  width: [9, 14], depth: [9, 13], floors: [2, 3], height: [9.2, 12.4],
};
const FH = 3.2; // floor height

// ---------------- palette (kit.js float convention) --------------------------------
const P = {
  walls: [[0.90, 0.88, 0.80], [0.87, 0.82, 0.72], [0.84, 0.85, 0.74], [0.91, 0.86, 0.76], [0.82, 0.83, 0.76]],
  trim: [0.93, 0.92, 0.88], shutters: [[0.15, 0.30, 0.46], [0.20, 0.42, 0.30], [0.35, 0.42, 0.46]],
  doors: [[0.28, 0.19, 0.12], [0.15, 0.27, 0.39], [0.22, 0.33, 0.23]],
  glass: [0.15, 0.21, 0.27], plinth: [0.45, 0.44, 0.40],
  roofs: [[0.44, 0.21, 0.15], [0.30, 0.20, 0.17], [0.36, 0.34, 0.33]],
};
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const pick = (rng, arr) => arr[(rng() * arr.length) | 0] || arr[0];
const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// ---------------- geometry writer (same conventions as ../kit.js) -------------------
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
  const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const g = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  if (g[0] * nx + g[1] * ny + g[2] * nz < 0) { const t = p1; p1 = p2; p2 = t; }
  A.p.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
  A.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  A.c.push(c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]);
  A.u.push(0, 0, 1, 0, 0.5, 1);
}
// Oriented box: base centre (ox,oy,oz), w along (dx,dz), h up, dp along (nx,nz).
// Front / top / two sides only (no back or bottom) = 8 tris.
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
// Vertical cylinder (columns), seg-gon sides + flat cap = 3*seg tris.
function cyl(A, x, y, z, r, h, c, seg) {
  seg = seg || 6;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const x0 = x + Math.cos(a0) * r, z0 = z + Math.sin(a0) * r;
    const x1 = x + Math.cos(a1) * r, z1 = z + Math.sin(a1) * r;
    q(A, [x0, y, z0], [x1, y, z1], [x1, y + h, z1], [x0, y + h, z0],
      (x0 + x1) / 2 - x, 0, (z0 + z1) / 2 - z, c);
  }
  const cy = y + h;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    tri(A, [x, cy, z],
      [x + Math.cos(a0) * r, cy, z + Math.sin(a0) * r],
      [x + Math.cos(a1) * r, cy, z + Math.sin(a1) * r], 0, 1, 0, c);
  }
}
function finish(THREE, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  const nv = A.p.length / 3, idx = [];
  for (let i = 0; i < nv; i++) idx.push(i);
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// shared materials (lazy, module-cached — same look as oq_tube_* / fr_villa_01..05)
let _m = null;
function kitMats(THREE) {
  if (_m) return _m;
  _m = {
    body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide }),
    roof: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }),
  };
  return _m;
}

// ---------------- builder -----------------------------------------------------------
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute || !THREE.Group || !THREE.Mesh) return null;
    o = o || {};
    const M = META;
    const seed = Number.isFinite(o.seed) ? (o.seed | 0) : 20261212;
    const rng = mulberry32(seed);
    const fin = (v, lo, hi, df) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : df);
    let w = fin(o.w, M.width[0], M.width[1], M.width[0] + rng() * (M.width[1] - M.width[0]));
    let d = fin(o.d, M.depth[0], M.depth[1], M.depth[0] + rng() * (M.depth[1] - M.depth[0]));
    if (Array.isArray(o.ring) && o.ring.length >= 3) {
      let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9;
      for (const pt of o.ring) { if (!Array.isArray(pt)) continue; const x = +pt[0], z = +pt[1];
        if (isFinite(x) && isFinite(z)) { mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mnz = Math.min(mnz, z); mxz = Math.max(mxz, z); } }
      if (mxx - mnx > 0.5 && mxz - mnz > 0.5) {
        const bw = mxx - mnx, bd = mxz - mnz;
        if (bw >= bd) { w = fin(bw, M.width[0], M.width[1], w); d = fin(bd, M.depth[0], M.depth[1], d); }
        else { w = fin(bd, M.width[0], M.width[1], w); d = fin(bw, M.depth[0], M.depth[1], d); }
      }
    }
    const fl = Number.isFinite(o.floors) ? Math.round(fin(o.floors, M.floors[0], M.floors[1], M.floors[0]))
      : M.floors[0] + ((rng() * (M.floors[1] - M.floors[0] + 1)) | 0);
    const F = FH, H = fl * F;

    const wallC = mul(pick(rng, P.walls), 0.82 + rng() * 0.18);
    const trimC = mul(P.trim, 0.92 + rng() * 0.08);
    const shutC = pick(rng, P.shutters);
    const doorC = pick(rng, P.doors);
    const roofC = pick(rng, P.roofs);
    const roofD = mul(roofC, 0.8);
    const gl = P.glass;
    const hasBalcony = fl >= 2 && rng() < 0.85;
    const grime = rng() < 0.4 ? 2 + ((rng() * 3) | 0) : 0;

    const A = acc();
    const t = 0.26, zf = d / 2, xb = w / 2;

    // shell + plinth + floor band + cornice
    box(A, 0, 0, zf - t, 1, 0, 0, 1, w, H, t, wallC);
    box(A, 0, 0, -zf + t, 1, 0, 0, -1, w, H, t, wallC);
    box(A, -xb + t, 0, 0, 0, 1, -1, 0, d - 2 * t, H, t, wallC);
    box(A, xb - t, 0, 0, 0, 1, 1, 0, d - 2 * t, H, t, wallC);
    box(A, 0, 0, zf, 1, 0, 0, 1, w + 0.14, 0.45, 0.09, P.plinth);
    box(A, 0, 0, -zf, 1, 0, 0, -1, w + 0.14, 0.45, 0.09, P.plinth);
    box(A, xb, 0, 0, 0, 1, 1, 0, d, 0.45, 0.09, P.plinth);
    box(A, -xb, 0, 0, 0, 1, -1, 0, d, 0.45, 0.09, P.plinth);
    box(A, 0, F - 0.18, zf, 1, 0, 0, 1, w + 0.10, 0.16, 0.10, trimC);
    box(A, 0, F - 0.18, -zf, 1, 0, 0, -1, w + 0.10, 0.16, 0.10, trimC);
    box(A, 0, H - 0.34, zf, 1, 0, 0, 1, w + 0.22, 0.34, 0.18, trimC);
    box(A, 0, H - 0.34, -zf, 1, 0, 0, -1, w + 0.22, 0.34, 0.18, trimC);
    q(A, [xb + 0.01, H - 0.34, -zf - 0.11], [xb + 0.01, H - 0.34, zf + 0.11], [xb + 0.01, H, zf + 0.11], [xb + 0.01, H, -zf - 0.11], 1, 0, 0, trimC);
    q(A, [-xb - 0.01, H - 0.34, -zf - 0.11], [-xb - 0.01, H - 0.34, zf + 0.11], [-xb - 0.01, H, zf + 0.11], [-xb - 0.01, H, -zf - 0.11], -1, 0, 0, trimC);

    // gable roof, ridge along x; eave overhang all round
    const ov = 0.50, Lr = xb + ov, Lz = zf + ov, rise = Math.min(d * 0.38, 2.6), ry = H + rise;
    q(A, [-Lr, ry, 0], [Lr, ry, 0], [Lr, H, Lz], [-Lr, H, Lz], ...nrm([0, Lz, rise]), roofC);
    q(A, [-Lr, H, -Lz], [Lr, H, -Lz], [Lr, ry, 0], [-Lr, ry, 0], ...nrm([0, Lz, -rise]), roofC);
    tri(A, [xb, H, -zf], [xb, H, zf], [xb, ry, 0], 1, 0, 0, wallC);
    tri(A, [-xb, H, -zf], [-xb, H, zf], [-xb, ry, 0], -1, 0, 0, wallC);
    q(A, [-Lr, ry + 0.12, 0], [Lr, ry + 0.12, 0], [Lr, ry - 0.10, 0.26], [-Lr, ry - 0.10, 0.26], 0, 0.82, 0.57, roofD);
    q(A, [-Lr, ry - 0.10, -0.26], [Lr, ry - 0.10, -0.26], [Lr, ry + 0.12, 0], [-Lr, ry + 0.12, 0], 0, 0.82, -0.57, roofD);

    // porch: platform + 2 columns + canopy (= balcony floor above); front overhang <= 1.40
    box(A, 0, 0, zf, 1, 0, 0, 1, 4.2, 0.45, 1.35, P.plinth);
    for (const sx of [-1.75, 1.75]) cyl(A, sx, 0.45, zf + 1.12, 0.13, 2.75, trimC, 6);
    box(A, 0, 3.20, zf, 1, 0, 0, 1, 4.4, 0.16, 1.40, trimC);
    box(A, 0, 0.45, zf, 1, 0, 0, 1, 1.5, 2.42, 0.08, doorC);           // double door
    q(A, [-0.70, 2.90, zf + 0.012], [0.70, 2.90, zf + 0.012], [0.70, 3.16, zf + 0.012], [-0.70, 3.16, zf + 0.012], 0, 0, 1, gl); // fanlight
    box(A, 0, 2.87, zf, 1, 0, 0, 1, 1.62, 0.09, 0.10, trimC);

    // balcony above the porch (canopy roof)
    let balSlot = [];
    if (hasBalcony) {
      q(A, [-2.10, 3.40, zf + 1.32], [2.10, 3.40, zf + 1.32], [2.10, 4.22, zf + 1.32], [-2.10, 4.22, zf + 1.32], 0, 0, 1, mul(trimC, 0.96));
      box(A, 0, 4.22, zf + 1.26, 1, 0, 0, 1, 4.36, 0.09, 0.12, trimC);
      box(A, 2.10, 3.40, zf + 0.55, 0, 1, 1, 0, 1.72, 0.82, 0.08, trimC);
      box(A, -2.10, 3.40, zf + 0.55, 0, 1, -1, 0, 1.72, 0.82, 0.08, trimC);
      q(A, [-0.70, F, zf + 0.012], [0.70, F, zf + 0.012], [0.70, F + 2.30, zf + 0.012], [-0.70, F + 2.30, zf + 0.012], 0, 0, 1, gl);
      balSlot = [{ x: 0, y: 3.36, z: zf, w: 4.4, depth: 1.40, n: [0, 0, 1] }];
    }

    // windows: ground floor flanking the porch, upper floors full grid; sides + back
    const nB = Math.max(2, Math.round((w - 1.2) / 2.8));
    const bw = w / nB, gw = 1.15;
    for (let f = 0; f < fl; f++) {
      const y0 = f === 0 ? 0.85 : F + f * F - F + 0.95, gh = f === 0 ? 2.15 : 1.6;
      const yy = f === 0 ? y0 : f * F + 0.95;
      for (let i = 0; i < nB; i++) {
        const cx = -xb + (i + 0.5) * bw;
        if (f === 0 && Math.abs(cx) < 2.35) continue;
        q(A, [cx - gw / 2, yy, zf + 0.012], [cx + gw / 2, yy, zf + 0.012], [cx + gw / 2, yy + gh, zf + 0.012], [cx - gw / 2, yy + gh, zf + 0.012], 0, 0, 1, gl);
        for (const s of [-1, 1]) {
          const sx = cx + s * (gw / 2 + 0.28);
          q(A, [sx - 0.22, yy - 0.06, zf + 0.02], [sx + 0.22, yy - 0.06, zf + 0.02], [sx + 0.22, yy + gh + 0.06, zf + 0.02], [sx - 0.22, yy + gh + 0.06, zf + 0.02], 0, 0, 1, shutC);
        }
        q(A, [cx - gw / 2 - 0.04, yy - 0.09, zf + 0.02], [cx + gw / 2 + 0.04, yy - 0.09, zf + 0.02], [cx + gw / 2 + 0.04, yy - 0.02, zf + 0.02], [cx - gw / 2 - 0.04, yy - 0.02, zf + 0.02], 0, 0, 1, trimC);
        if (f > 0) q(A, [cx - gw / 2, yy + 0.15, -zf - 0.012], [cx + gw / 2, yy + 0.15, -zf - 0.012], [cx + gw / 2, yy + gh - 0.2, -zf - 0.012], [cx - gw / 2, yy + gh - 0.2, -zf - 0.012], 0, 0, -1, gl);
      }
    }
    const nS = Math.max(1, Math.round((d - 2) / 3.2));
    for (let f = 1; f < fl; f++) {
      for (let i = 0; i < nS; i++) {
        const cz = -zf + (i + 0.5) * (d / nS), yy = f * F + 1.05;
        for (const s of [-1, 1]) {
          const x = s * (xb + 0.012);
          q(A, [x, yy, cz - 0.42], [x, yy, cz + 0.42], [x, yy + 1.4, cz + 0.42], [x, yy + 1.4, cz - 0.42], s, 0, 0, gl);
        }
      }
    }

    // grime patches under some front windows (age)
    for (let k = 0; k < grime; k++) {
      const cx = (rng() - 0.5) * w * 0.8, yy = F + 0.95 + ((rng() * Math.max(1, fl - 1)) | 0) * F;
      q(A, [cx - 0.09, yy - 0.95, zf + 0.02], [cx + 0.09, yy - 0.95, zf + 0.02], [cx + 0.09, yy - 0.05, zf + 0.02], [cx - 0.09, yy - 0.05, zf + 0.02], 0, 0, 1, mul(wallC, 0.70));
    }

    const geo = finish(THREE, A);
    const MAT = (o.mats && o.mats.body) ? o.mats : kitMats(THREE);
    const g = new THREE.Group();
    g.name = 'kit_' + META.id;
    const mesh = new THREE.Mesh(geo, MAT.body);
    mesh.name = 'kit_body';
    mesh.userData.kit = META.id;
    g.add(mesh);
    const tris = geo.attributes.position.count / 3;
    const slots = {
      facadeSign: [{ x: 0, y: 3.28, z: zf + 1.42, w: 1.6, h: 0.30, n: [0, 0, 1] }],
      balcony: balSlot,
      pavementFront: { x: 0, y: 0, z: zf + 1.40, w: 3.0, depth: 2.0, n: [0, 0, 1] },
      roof: [{ x: 0, y: ry, z: 0, w: w * 0.4, d: 1.4, n: [0, 1, 0] }],
      wall: [{ x: xb + 0.03, y: 1.9, z: 0, w: d * 0.45, h: 2.2, n: [1, 0, 0] },
             { x: -xb - 0.03, y: 1.9, z: 0, w: d * 0.45, h: 2.2, n: [-1, 0, 0] }],
    };
    g.userData.slots = slots;
    g.userData = Object.assign(g.userData, { id: META.id, seed: String(o.seed != null ? o.seed : 0), floors: fl, tris });
    return { group: g, tris, width: w, depth: d, height: H + rise + 0.2, floors: fl, slots };
  } catch (e) { return null; }
}