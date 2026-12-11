// kt_block_03.js — house template: old collective block, low-rise gable-roof wing.
// Three storeys under a tiled gable roof (ridge along the street), open front
// gallery with columns + accent railing, wooden shutters on the upper bays,
// low front fence with a centre gate, garden path to the pavement.
// Self-contained: no imports, never throws.
//
// CONTRACT (all house_kit templates; see oq_tube_11.js + tools/house_check.cjs):
//   META  = { id, family, width:[min,max], depth:[min,max], floors:[min,max], height:[min,max] }
//   build(THREE, o) -> { group, tris, width, depth, height, floors, slots } | null
//     o = { w?, d?, floors?, seed?, ring? } all optional; bad/missing values are clamped
//     or defaulted; if o.ring (flat [[x,z],...]) is given, w/d come from its bbox
//     (longest edge = street front). Returns null instead of throwing, ever.
//   Local space: origin = footprint centre on ground; x = width (street front),
//   z = depth, FRONT = +z, y up. Loader places/rotates; collider = AABB of the
//   footprint, inset 0.25, height h (same rule as src/world/osm/houses.js).
//   Geometry uses vertex colours (float rgb 0..1) for the shared houseMats.
//   slots: facadeSign[] plane on front; balcony[]; pavementFront strip; roof[]
//   equipment zone; wall[] side/back zones. All five categories always present.
//
// Seed variants: concrete tint x age, accent colour, shutter coverage, grime.

export const META = {
  id: 'kt_block_03', family: 'kt_block',
  width: [10, 14], depth: [9, 12], floors: [3, 3], height: [10.8, 10.8],
};
const FH = 3.0;

// ---------------- palette (kit.js float convention) --------------------------------
const P = {
  walls: [[0.72, 0.71, 0.66], [0.78, 0.76, 0.68], [0.66, 0.68, 0.64], [0.75, 0.72, 0.62], [0.68, 0.70, 0.72]],
  accents: [[0.20, 0.42, 0.30], [0.15, 0.30, 0.46], [0.55, 0.35, 0.15], [0.45, 0.18, 0.14]],
  glass: [0.15, 0.21, 0.27], doors: [[0.28, 0.20, 0.13], [0.20, 0.30, 0.42], [0.40, 0.20, 0.16]],
  concrete: [0.55, 0.55, 0.52], wood: [0.30, 0.20, 0.12],
  tiles: [[0.44, 0.21, 0.15], [0.30, 0.20, 0.17], [0.38, 0.30, 0.26]],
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
  const nv = A.p.length / 3, idx = []; for (let i = 0; i < nv; i++) idx.push(i); g.setIndex(idx);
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
    const seed = Number.isFinite(o.seed) ? (o.seed | 0) : 20261216;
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

    const wallC = mul(pick(rng, P.walls), 0.80 + rng() * 0.20);
    const accentC = pick(rng, P.accents);
    const doorC = pick(rng, P.doors);
    const concC = mul(P.concrete, 0.9 + rng() * 0.2);
    const shutC = P.wood;
    const roofC = pick(rng, P.tiles);
    const roofD = mul(roofC, 0.78);
    const gl = P.glass;
    const grime = rng() < 0.6 ? 3 + ((rng() * 4) | 0) : 0;
    const shutProb = 0.45 + rng() * 0.4;

    const A = acc();
    const t = 0.28, zf = d / 2, xb = w / 2;
    const gd = 1.4;                       // gallery depth (front wall recessed)
    const zrf = zf - gd;

    // shell + recessed front
    box(A, 0, 0, -zf + t, 1, 0, 0, -1, w, H, t, wallC);
    box(A, -xb + t, 0, 0, 0, 1, -1, 0, d, H, t, wallC);
    box(A, xb - t, 0, 0, 0, 1, 1, 0, d, H, t, wallC);
    box(A, 0, 0, zrf - t, 1, 0, 0, 1, w - 2 * t, H, t, wallC);

    // tiled gable roof: ridge along x, eave overhang, gable-end wall triangles
    const ov = 0.5, Lx = xb + ov, Lz = zf + ov;
    const rise = Math.min(d * 0.20, 1.7), ry = H + rise;
    q(A, [-Lx, H, Lz], [Lx, H, Lz], [Lx, ry, 0], [-Lx, ry, 0], ...nrm([0, Lz, rise]), roofC);
    q(A, [Lx, H, -Lz], [-Lx, H, -Lz], [-Lx, ry, 0], [Lx, ry, 0], ...nrm([0, Lz, -rise]), roofC);
    tri(A, [xb, H, zf], [xb, H, -zf], [xb, ry, 0], 1, 0, 0, wallC);
    tri(A, [-xb, H, -zf], [-xb, H, zf], [-xb, ry, 0], -1, 0, 0, wallC);
    q(A, [-Lx, ry + 0.10, 0], [Lx, ry + 0.10, 0], [Lx, ry - 0.06, 0.24], [-Lx, ry - 0.06, 0.24], ...nrm([0, 0.83, 0.55]), roofD);
    q(A, [-Lx, ry - 0.06, -0.24], [Lx, ry - 0.06, -0.24], [Lx, ry + 0.10, 0], [-Lx, ry + 0.10, 0], ...nrm([0, 0.83, -0.55]), roofD);
    // eave fascia + soffit (closes the overhang underside)
    box(A, 0, H - 0.14, zf, 1, 0, 0, 1, w + 2 * ov, 0.14, ov + 0.04, concC);
    box(A, 0, H - 0.14, -zf, 1, 0, 0, -1, w + 2 * ov, 0.14, ov + 0.04, concC);
    box(A, xb, H - 0.14, 0, 0, 1, 1, 0, d, 0.14, ov + 0.04, concC);
    box(A, -xb, H - 0.14, 0, 0, 1, -1, 0, d, 0.14, ov + 0.04, concC);
    q(A, [-Lx, H - 0.02, Lz], [Lx, H - 0.02, Lz], [Lx, H - 0.02, zf], [-Lx, H - 0.02, zf], 0, -1, 0, mul(wallC, 0.9));
    q(A, [Lx, H - 0.02, -Lz], [-Lx, H - 0.02, -Lz], [-Lx, H - 0.02, -zf], [Lx, H - 0.02, -zf], 0, -1, 0, mul(wallC, 0.9));

    // front gallery: slabs, columns, accent railing panels
    const nCol = Math.max(3, Math.round(w / 3.2));
    for (let i = 0; i <= nCol; i++) {
      const cx = -xb + 0.25 + i * ((w - 0.5) / nCol);
      box(A, cx, 0, zf - 0.10, 1, 0, 0, 1, 0.16, H, 0.16, mul(wallC, 0.88));
    }
    for (let f = 1; f < fl; f++) {
      box(A, 0, f * F - 0.14, zf - gd / 2, 1, 0, 0, 1, w, 0.14, gd, concC);
      q(A, [-xb + 0.1, f * F + 0.02, zf - 0.08], [xb - 0.1, f * F + 0.02, zf - 0.08],
        [xb - 0.1, f * F + 0.95, zf - 0.08], [-xb + 0.1, f * F + 0.95, zf - 0.08], 0, 0, 1, accentC);
      q(A, [-w / 2, f * F + 0.95, zf - 0.02], [w / 2, f * F + 0.95, zf - 0.02],
        [w / 2, f * F + 1.04, zf - 0.02], [-w / 2, f * F + 1.04, zf - 0.02], 0, 0, 1, mul(wallC, 0.85));
    }
    box(A, 0, 0, zf - gd / 2, 1, 0, 0, 1, w, 0.10, gd, concC);

    // ground floor: doors + glazing on the recessed front
    const nDoor = Math.max(2, Math.round(w / 6.0));
    for (let i = 0; i < nDoor; i++) {
      const cx = -xb + (i + 0.5) * (w / nDoor);
      box(A, cx, 0, zrf, 1, 0, 0, 1, 1.1, 2.15, 0.07, doorC);
      const wx = cx + w / nDoor / 2;
      if (wx < xb - 1.0) q(A, [wx - 0.8, 0.95, zrf + 0.012], [wx + 0.8, 0.95, zrf + 0.012], [wx + 0.8, 2.35, zrf + 0.012], [wx - 0.8, 2.35, zrf + 0.012], 0, 0, 1, gl);
    }
    // upper bays: glazing + wood shutters (probability per seed); back + side windows
    const nB = Math.max(4, Math.round((w - 2) / 3.0));
    for (let f = 1; f < fl; f++) {
      for (let i = 0; i < nB; i++) {
        const cx = -xb + 1 + (i + 0.5) * ((w - 2) / nB), yy = f * F + 0.85;
        q(A, [cx - 0.70, yy, zrf + 0.012], [cx + 0.70, yy, zrf + 0.012], [cx + 0.70, yy + 1.45, zrf + 0.012], [cx - 0.70, yy + 1.45, zrf + 0.012], 0, 0, 1, gl);
        if (rng() < shutProb) for (const s of [-1, 1])
          q(A, [cx + s * 0.95 - 0.20, yy - 0.05, zrf + 0.06], [cx + s * 0.95 + 0.20, yy - 0.05, zrf + 0.06],
            [cx + s * 0.95 + 0.20, yy + 1.50, zrf + 0.06], [cx + s * 0.95 - 0.20, yy + 1.50, zrf + 0.06], 0, 0, 1, shutC);
        q(A, [cx - 0.65, yy + 0.15, -zf - 0.012], [cx + 0.65, yy + 0.15, -zf - 0.012], [cx + 0.65, yy + 1.30, -zf - 0.012], [cx - 0.65, yy + 1.30, -zf - 0.012], 0, 0, -1, gl);
      }
    }
    const nS = Math.max(1, Math.round((d - 2) / 3.0));
    for (let f = 0; f < fl; f++) {
      for (let i = 0; i < nS; i++) {
        const cz = -zf + (i + 0.5) * (d / nS), y0 = f * F + 0.95;
        q(A, [xb + 0.012, y0, cz - 0.55], [xb + 0.012, y0, cz + 0.55], [xb + 0.012, y0 + 1.3, cz + 0.55], [xb + 0.012, y0 + 1.3, cz - 0.55], 1, 0, 0, gl);
        q(A, [-xb - 0.012, y0, cz - 0.55], [-xb - 0.012, y0, cz + 0.55], [-xb - 0.012, y0 + 1.3, cz + 0.55], [-xb - 0.012, y0 + 1.3, cz - 0.55], -1, 0, 0, gl);
      }
    }

    // low front fence with a centre gate + garden path
    const fz = zf + 1.2, gateW = 2.4;
    const segLen = (w + 1.0) / 2 - gateW / 2;
    box(A, -(gateW / 2 + segLen / 2), 0, fz, 1, 0, 0, 1, segLen, 0.9, 0.22, mul(wallC, 0.92));
    box(A, gateW / 2 + segLen / 2, 0, fz, 1, 0, 0, 1, segLen, 0.9, 0.22, mul(wallC, 0.92));
    box(A, -gateW / 2 - 0.15, 0, fz, 1, 0, 0, 1, 0.3, 1.15, 0.22, concC);
    box(A, gateW / 2 + 0.15, 0, fz, 1, 0, 0, 1, 0.3, 1.15, 0.22, concC);
    // grime streaks (age)
    for (let k = 0; k < grime; k++) {
      const cx = (rng() - 0.5) * (w - 3), f = 1 + ((rng() * Math.max(1, fl - 1)) | 0);
      q(A, [cx - 0.10, f * F + 0.1, zrf + 0.02], [cx + 0.10, f * F + 0.1, zrf + 0.02], [cx + 0.10, f * F + 0.8, zrf + 0.02], [cx - 0.10, f * F + 0.8, zrf + 0.02], 0, 0, 1, mul(wallC, 0.70));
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
      facadeSign: [{ x: 0, y: 2.75, z: zrf + 0.04, w: 2.0, h: 0.42, n: [0, 0, 1] }],
      balcony: [],
      pavementFront: { x: 0, y: 0, z: fz + 0.22, w: 3.0, depth: 1.4, n: [0, 0, 1] },
      roof: [{ x: 0, y: ry, z: 0, w: Math.min(8, w * 0.3), d: 1.2, n: [0, 1, 0] }],
      wall: [{ x: xb + 0.03, y: H * 0.5, z: 0, w: d * 0.5, h: 2.4, n: [1, 0, 0] },
             { x: -xb - 0.03, y: H * 0.5, z: 0, w: d * 0.5, h: 2.4, n: [-1, 0, 0] },
             { x: 0, y: H * 0.5, z: -zf - 0.03, w: w * 0.4, h: 2.4, n: [0, 0, -1] }],
    };
    g.userData.slots = slots;
    g.userData = Object.assign(g.userData, { id: META.id, seed: String(o.seed != null ? o.seed : 0), floors: fl, tris });
    return { group: g, tris, width: w, depth: d, height: H + rise + 0.1, floors: fl, slots };
  } catch (e) { return null; }
}