// fr_villa_08.js — house template: corner villa-shophouse (góc phố Pháp).
// Two-tone stucco (darker shop floor, lighter upper), corner shopfront + separate
// residential entrance, shuttered windows, baluster balcony, hipped tile roof.
// Self-contained: no imports, never throws.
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
//   wall[] side/back zones. All five categories always present (may be []).
//
// Seed variants: wall/sign/door/shutter colour x age, floors (2..3), balcony (75%),
// grime patches. Hip ridge follows the longer footprint axis automatically.

export const META = {
  id: 'fr_villa_08', family: 'fr_villa',
  width: [8, 13], depth: [8, 12], floors: [2, 3], height: [9.1, 12.35],
};
const FH = 3.25; // floor height

// ---------------- palette (kit.js float convention) --------------------------------
const P = {
  walls: [[0.88, 0.83, 0.70], [0.84, 0.80, 0.74], [0.86, 0.78, 0.62], [0.78, 0.80, 0.72], [0.90, 0.86, 0.78]],
  trim: [0.92, 0.91, 0.87], shutters: [[0.16, 0.31, 0.47], [0.22, 0.40, 0.30], [0.46, 0.26, 0.18]],
  signs: [[0.32, 0.17, 0.12], [0.14, 0.26, 0.40], [0.24, 0.32, 0.22], [0.42, 0.16, 0.13]],
  doors: [[0.30, 0.20, 0.12], [0.16, 0.28, 0.40]],
  glass: [0.15, 0.21, 0.27], plinth: [0.44, 0.43, 0.40],
  roofs: [[0.44, 0.21, 0.15], [0.30, 0.20, 0.17], [0.38, 0.30, 0.26]],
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

// shared materials (lazy, module-cached — same look as oq_tube_* / fr_villa_01..07)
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
    const seed = Number.isFinite(o.seed) ? (o.seed | 0) : 20261213;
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
    const wallLo = mul(wallC, 0.76);
    const trimC = mul(P.trim, 0.92 + rng() * 0.08);
    const shutC = pick(rng, P.shutters);
    const signC = pick(rng, P.signs);
    const doorC = pick(rng, P.doors);
    const roofC = pick(rng, P.roofs);
    const roofD = mul(roofC, 0.78);
    const gl = P.glass;
    const hasBalcony = fl >= 2 && rng() < 0.75;
    const grime = rng() < 0.45 ? 2 + ((rng() * 3) | 0) : 0;

    const A = acc();
    const t = 0.26, zf = d / 2, xb = w / 2;

    // shell: darker shop floor + lighter upper storeys
    for (const [y0, hh, cc] of [[0, F, wallLo], [F, H - F, wallC]]) {
      box(A, 0, y0, zf - t, 1, 0, 0, 1, w, hh, t, cc);
      box(A, 0, y0, -zf + t, 1, 0, 0, -1, w, hh, t, cc);
      box(A, -xb + t, y0, 0, 0, 1, -1, 0, d - 2 * t, hh, t, cc);
      box(A, xb - t, y0, 0, 0, 1, 1, 0, d - 2 * t, hh, t, cc);
    }
    // string course at floor line + plinth
    box(A, 0, F - 0.10, zf, 1, 0, 0, 1, w + 0.14, 0.20, 0.12, trimC);
    box(A, 0, F - 0.10, -zf, 1, 0, 0, -1, w + 0.14, 0.20, 0.12, trimC);
    box(A, xb, F - 0.10, 0, 0, 1, 1, 0, d, 0.20, 0.12, trimC);
    box(A, -xb, F - 0.10, 0, 0, 1, -1, 0, d, 0.20, 0.12, trimC);
    box(A, 0, 0, zf, 1, 0, 0, 1, w + 0.14, 0.28, 0.08, P.plinth);
    box(A, 0, 0, -zf, 1, 0, 0, -1, w + 0.14, 0.28, 0.08, P.plinth);
    box(A, xb, 0, 0, 0, 1, 1, 0, d, 0.28, 0.08, P.plinth);
    box(A, -xb, 0, 0, 0, 1, -1, 0, d, 0.28, 0.08, P.plinth);

    // hipped tile roof, ridge along the longer axis, eave fascia band
    const ov = 0.45, hx = xb + ov, hz = zf + ov; // eave+fascia overhang <= 0.51 (gate cap 0.55)
    const rise = Math.min(Math.min(w, d) * 0.38, 2.4), ry = H + rise;
    const swap = d > w;
    const R = (p) => (swap ? [p[2], p[1], p[0]] : p);
    const RN = (n) => (swap ? [n[2], n[1], n[0]] : n);
    const qq = (p0, p1, p2, p3, n, c) => { const nn = RN(n); q(A, R(p0), R(p1), R(p2), R(p3), nn[0], nn[1], nn[2], c); };
    const qt = (p0, p1, p2, n, c) => { const nn = RN(n); tri(A, R(p0), R(p1), R(p2), nn[0], nn[1], nn[2], c); };
    const rl = Math.max(Math.abs(w - d) / 2, 0.2);
    const HX = swap ? hz : hx, HZ = swap ? hx : hz; // roof-local eave extents; R() transposes them back to world when d>w
    box(A, 0, H - 0.16, zf, 1, 0, 0, 1, w + 2 * ov, 0.16, ov + 0.06, trimC);
    box(A, 0, H - 0.16, -zf, 1, 0, 0, -1, w + 2 * ov, 0.16, ov + 0.06, trimC);
    box(A, xb, H - 0.16, 0, 0, 1, 1, 0, d + 2 * ov, 0.16, ov + 0.06, trimC);
    box(A, -xb, H - 0.16, 0, 0, 1, -1, 0, d + 2 * ov, 0.16, ov + 0.06, trimC);
    qq([-HX, H, HZ], [HX, H, HZ], [rl, ry, 0], [-rl, ry, 0], nrm([0, HZ, rise]), roofC);
    qq([HX, H, -HZ], [-HX, H, -HZ], [-rl, ry, 0], [rl, ry, 0], nrm([0, HZ, -rise]), roofC);
    const en = nrm([HZ * rise, HZ * (HX - rl), 0]);
    qt([HX, H, HZ], [HX, H, -HZ], [rl, ry, 0], en, roofC);
    qt([-HX, H, -HZ], [-HX, H, HZ], [-rl, ry, 0], [-en[0], en[1], en[2]], roofC);
    qq([-rl, ry + 0.12, 0], [rl, ry + 0.12, 0], [rl, ry - 0.10, 0.26], [-rl, ry - 0.10, 0.26], nrm([0, 0.82, 0.57]), roofD);
    qq([-rl, ry - 0.10, -0.26], [rl, ry - 0.10, -0.26], [rl, ry + 0.12, 0], [-rl, ry + 0.12, 0], nrm([0, 0.82, -0.57]), roofD);

    // ground floor: corner shopfront (left) + residential entrance (right)
    const shW = Math.min(w * 0.52, w - 2.6);
    const shX = -xb + 0.6 + shW / 2;
    const doorCx = shX - shW / 2 + 0.8;
    const gL = doorCx + 0.65, gR = shX + shW / 2 - 0.25;
    if (gR - gL > 0.5) q(A, [gL, 0.30, zf + 0.012], [gR, 0.30, zf + 0.012], [gR, 2.35, zf + 0.012], [gL, 2.35, zf + 0.012], 0, 0, 1, gl);
    box(A, doorCx, 0, zf, 1, 0, 0, 1, 1.05, 2.25, 0.07, doorC);
    box(A, shX, 2.55, zf, 1, 0, 0, 1, shW + 0.3, 0.62, 0.15, signC);
    box(A, shX, 2.45, zf, 1, 0, 0, 1, shW + 0.3, 0.10, 0.18, trimC);
    const enCx = (shX + shW / 2 + xb) / 2;
    box(A, enCx, 0, zf, 1, 0, 0, 1, 1.0, 2.2, 0.07, doorC);
    box(A, enCx, 2.35, zf, 1, 0, 0, 1, 1.7, 0.10, 0.75, trimC);
    box(A, enCx, 0, zf, 1, 0, 0, 1, 1.4, 0.12, 0.40, P.plinth);

    // upper-floor windows: front (glass + shutters + sill), back, sides
    const nB = Math.max(2, Math.round((w - 1.4) / 2.6));
    const bw = w / nB, gw = 1.1;
    for (let f = 1; f < fl; f++) {
      const yy = f * F + 0.95, gh = 1.6;
      for (let i = 0; i < nB; i++) {
        const cx = -xb + (i + 0.5) * bw;
        q(A, [cx - gw / 2, yy, zf + 0.012], [cx + gw / 2, yy, zf + 0.012], [cx + gw / 2, yy + gh, zf + 0.012], [cx - gw / 2, yy + gh, zf + 0.012], 0, 0, 1, gl);
        for (const s of [-1, 1]) {
          const sx = cx + s * (gw / 2 + 0.28);
          q(A, [sx - 0.22, yy - 0.06, zf + 0.02], [sx + 0.22, yy - 0.06, zf + 0.02], [sx + 0.22, yy + gh + 0.06, zf + 0.02], [sx - 0.22, yy + gh + 0.06, zf + 0.02], 0, 0, 1, shutC);
        }
        q(A, [cx - gw / 2 - 0.04, yy - 0.09, zf + 0.02], [cx + gw / 2 + 0.04, yy - 0.09, zf + 0.02], [cx + gw / 2 + 0.04, yy - 0.02, zf + 0.02], [cx - gw / 2 - 0.04, yy - 0.02, zf + 0.02], 0, 0, 1, trimC);
        q(A, [cx - gw / 2, yy + 0.15, -zf - 0.012], [cx + gw / 2, yy + 0.15, -zf - 0.012], [cx + gw / 2, yy + gh - 0.2, -zf - 0.012], [cx - gw / 2, yy + gh - 0.2, -zf - 0.012], 0, 0, -1, gl);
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

    // baluster balcony across the front (distinct from fr_villa_06's solid panel)
    let balSlot = [];
    if (hasBalcony) {
      const bw2 = w - 1.2;
      box(A, 0, F - 0.13, zf, 1, 0, 0, 1, bw2, 0.13, 0.95, trimC);
      const nb = Math.max(4, Math.round(bw2 / 0.9));
      for (let i = 0; i <= nb; i++) {
        const bx = -bw2 / 2 + i * (bw2 / nb);
        q(A, [bx - 0.045, F + 0.05, zf + 0.90], [bx + 0.045, F + 0.05, zf + 0.90], [bx + 0.045, F + 0.88, zf + 0.90], [bx - 0.045, F + 0.88, zf + 0.90], 0, 0, 1, mul(trimC, 0.97));
      }
      box(A, 0, F + 0.88, zf + 0.84, 1, 0, 0, 1, bw2 + 0.10, 0.10, 0.14, trimC);
      box(A, bw2 / 2 - 0.05, F, zf + 0.47, 0, 1, 1, 0, 0.94, 0.88, 0.10, trimC);
      box(A, -bw2 / 2 + 0.05, F, zf + 0.47, 0, 1, -1, 0, 0.94, 0.88, 0.10, trimC);
      q(A, [-0.75, F, zf + 0.012], [0.75, F, zf + 0.012], [0.75, F + 2.30, zf + 0.012], [-0.75, F + 2.30, zf + 0.012], 0, 0, 1, gl);
      balSlot = [{ x: 0, y: F, z: zf, w: bw2, depth: 0.95, n: [0, 0, 1] }];
    }

    // grime patches (age)
    for (let k = 0; k < grime; k++) {
      const cx = (rng() - 0.5) * w * 0.8, yy = F + 0.95 + ((rng() * Math.max(1, fl - 1)) | 0) * F;
      q(A, [cx - 0.09, yy - 0.95, zf + 0.02], [cx + 0.09, yy - 0.95, zf + 0.02], [cx + 0.09, yy - 0.05, zf + 0.02], [cx - 0.09, yy - 0.05, zf + 0.02], 0, 0, 1, mul(wallC, 0.68));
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
      facadeSign: [{ x: shX, y: 2.86, z: zf + 0.08, w: Math.min(shW, 3.8), h: 0.60, n: [0, 0, 1] }],
      balcony: balSlot,
      pavementFront: { x: 0, y: 0, z: zf, w: w + 0.8, depth: 1.6, n: [0, 0, 1] },
      roof: [{ x: 0, y: ry, z: 0, w: Math.max(w, d) * 0.35, d: 1.4, n: [0, 1, 0] }],
      wall: [{ x: xb + 0.03, y: 1.9, z: 0, w: d * 0.45, h: 2.2, n: [1, 0, 0] },
             { x: -xb - 0.03, y: 1.9, z: 0, w: d * 0.45, h: 2.2, n: [-1, 0, 0] },
             { x: 0, y: 1.9, z: -zf - 0.03, w: w * 0.5, h: 2.2, n: [0, 0, -1] }],
    };
    g.userData.slots = slots;
    g.userData = Object.assign(g.userData, { id: META.id, seed: String(o.seed != null ? o.seed : 0), floors: fl, tris });
    return { group: g, tris, width: w, depth: d, height: H + rise + 0.2, floors: fl, slots };
  } catch (e) { return null; }
}