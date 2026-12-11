// kt_block_07.js — house template: stepped/setback collective block (3-4 storeys).
// Main volume (fl-1 floors) with an entrance portal under a sign lintel, a
// vertical accent stripe, and a top floor set back 2.0 m from the street line,
// leaving a usable roof terrace with railing over the setback strip. Tanks on
// the top roof, parapets at both roof levels.
// Self-contained: no imports, never throws.
//
// CONTRACT (all house_kit templates; see oq_tube_11.js + tools/house_check.cjs):
//   META  = { id, family, width:[min,max], depth:[min,max], floors:[min,max], height:[min,max] }
//   build(THREE, o) -> { group, tris, width, depth, height, floors, slots } | null
//     o = { w?, d?, floors?, seed?, ring? } all optional; bad/missing values are clamped
//     or defaulted; if o.ring (flat [[x,z],...]) is given, w/d come from its bbox
//     (longest edge = street front). Returns null instead of throwing, ever.
//   Local space: origin = footprint centre on ground; x = width (street front),
//   z = depth, FRONT = +z, y up. Collider = footprint AABB, generator rule.
//   Geometry uses vertex colours (float rgb 0..1) for the shared houseMats.
//   slots: facadeSign on the portal lintel; balcony [] (terrace is modelled);
//   pavementFront beyond the step; roof = top roof + terrace; wall sides + back.
//
// Seed variants: concrete tint x age, accent/stripe side, door colour, grime, tanks.

export const META = {
  id: 'kt_block_07', family: 'kt_block',
  width: [10, 14], depth: [10, 13], floors: [3, 4], height: [10.0, 13.0],
};
const FH = 3.0;

// ---------------- palette (kit.js float convention) --------------------------------
const P = {
  walls: [[0.72, 0.71, 0.66], [0.78, 0.76, 0.68], [0.66, 0.68, 0.64], [0.75, 0.72, 0.62], [0.68, 0.70, 0.72]],
  accents: [[0.20, 0.42, 0.30], [0.15, 0.30, 0.46], [0.55, 0.35, 0.15], [0.45, 0.18, 0.14]],
  glass: [0.15, 0.21, 0.27], doors: [[0.28, 0.20, 0.13], [0.20, 0.30, 0.42], [0.40, 0.20, 0.16]],
  concrete: [0.55, 0.55, 0.52], tank: [0.35, 0.38, 0.40],
};
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const pick = (rng, arr) => arr[(rng() * arr.length) | 0] || arr[0];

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
// Oriented box: back-face centre line (ox,oy,oz), w along (dx,dz), h up from oy,
// dp from the back line along (nx,nz) -> front at back + n*dp. 8 tris, no back/bottom.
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
// Open cylinder (no caps): r base radius, y = base, seg=6 -> 3*seg tris.
function cyl(A, x, y, z, r, h, c, seg) {
  seg = seg || 6;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const x0 = x + Math.cos(a0) * r, z0 = z + Math.sin(a0) * r;
    const x1 = x + Math.cos(a1) * r, z1 = z + Math.sin(a1) * r;
    const mx = (Math.cos(a0) + Math.cos(a1)) / 2, mz = (Math.sin(a0) + Math.sin(a1)) / 2;
    tri(A, [x0, y, z0], [x1, y, z1], [x1, y + h, z1], mx, 0, mz, c);
    tri(A, [x0, y, z0], [x1, y + h, z1], [x0, y + h, z0], mx, 0, mz, c);
  }
}
function finish(THREE, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  const nv = A.p.length / 3, idx = []; for (let i = 0; i < nv; i++) idx.push(i);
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
    const seed = Number.isFinite(o.seed) ? (o.seed | 0) : 20261220;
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
    const F = FH, H = fl * F, H1 = (fl - 1) * F;   // H1 = terrace level

    const wallC = mul(pick(rng, P.walls), 0.80 + rng() * 0.20);
    const accentC = pick(rng, P.accents);
    const doorC = pick(rng, P.doors);
    const concC = mul(P.concrete, 0.9 + rng() * 0.2);
    const gl = P.glass;
    const grime = rng() < 0.6 ? 2 + ((rng() * 3) | 0) : 0;
    const stripeS = rng() < 0.5 ? -1 : 1;

    const A = acc();
    const t = 0.28, zf = d / 2, xb = w / 2;
    const sb = 2.0, zt = zf - sb;          // top-floor front line (setback)
    const stripeCx = stripeS * (xb - 2.4); // vertical accent stripe

    // ---- main volume shell (H1) + full slab at terrace level
    box(A, 0, 0, zf - t, 1, 0, 0, 1, w, H1, t, wallC);
    box(A, 0, 0, -zf + t, 1, 0, 0, -1, w, H1, t, wallC);
    box(A, xb - t, 0, 0, 0, 1, 1, 0, d, H1, t, wallC);
    box(A, -xb + t, 0, 0, 0, 1, -1, 0, d, H1, t, wallC);
    box(A, 0, H1 - 0.14, -zf + t, 1, 0, 0, 1, w - 2 * t, 0.14, d - 2 * t, concC); // terrace / top-floor slab (inset; wall tops complete the floor)

    // ---- top volume (set back sb), roof + parapets at both levels
    box(A, 0, H1, zt - t, 1, 0, 0, 1, w, F, t, wallC);
    box(A, 0, H1, -zf + t, 1, 0, 0, -1, w, F, t, wallC);
    box(A, xb - t, H1, (-zf + zt) / 2, 0, 1, 1, 0, d - sb, F, t, wallC);
    box(A, -xb + t, H1, (-zf + zt) / 2, 0, 1, -1, 0, d - sb, F, t, wallC);
    q(A, [-xb, H + 0.01, zt], [xb, H + 0.01, zt], [xb, H + 0.01, -zf], [-xb, H + 0.01, -zf], 0, 1, 0, concC);
    box(A, 0, H, zt - 0.16, 1, 0, 0, 1, w, 0.6, 0.16, wallC);
    box(A, 0, H, -zf + 0.16, 1, 0, 0, -1, w, 0.6, 0.16, wallC);
    box(A, xb - 0.16, H, (-zf + zt) / 2, 0, 1, 1, 0, d - sb, 0.6, 0.16, wallC);
    box(A, -xb + 0.16, H, (-zf + zt) / 2, 0, 1, -1, 0, d - sb, 0.6, 0.16, wallC);

    // ---- terrace over the setback strip: railing + handrail + side returns
    q(A, [-xb + 0.1, H1 + 0.02, zf - 0.10], [xb - 0.1, H1 + 0.02, zf - 0.10],
      [xb - 0.1, H1 + 0.95, zf - 0.10], [-xb + 0.1, H1 + 0.95, zf - 0.10], 0, 0, 1, accentC);
    q(A, [-w / 2, H1 + 0.95, zf - 0.09], [w / 2, H1 + 0.95, zf - 0.09],
      [w / 2, H1 + 1.04, zf - 0.09], [-w / 2, H1 + 1.04, zf - 0.09], 0, 0, 1, mul(wallC, 0.85));
    for (const s of [-1, 1])
      q(A, [s * (xb - 0.10), H1 + 0.02, zt], [s * (xb - 0.10), H1 + 0.02, zf - 0.10],
        [s * (xb - 0.10), H1 + 0.95, zf - 0.10], [s * (xb - 0.10), H1 + 0.95, zt], s, 0, 0, accentC);

    // ---- entrance portal (jambs + sign lintel), door, step; accent stripe
    box(A, -1.425, 0, zf, 1, 0, 0, 1, 0.35, 2.60, 0.5, accentC);
    box(A, 1.425, 0, zf, 1, 0, 0, 1, 0.35, 2.60, 0.5, accentC);
    box(A, 0, 2.60, zf, 1, 0, 0, 1, 3.2, 0.70, 0.5, accentC);
    box(A, 0, 0, zf + 0.02, 1, 0, 0, 1, 2.2, 2.45, 0.08, doorC);
    box(A, 0, 0, zf + 0.5, 1, 0, 0, 1, 3.2, 0.12, 0.6, concC);
    box(A, stripeCx, 0, zf, 1, 0, 0, 1, 1.2, H1, 0.08, accentC);
    box(A, stripeCx, H1, zt, 1, 0, 0, 1, 1.2, F, 0.08, accentC);

    // ---- main front windows (skip the portal), upper floors + back
    const nB = Math.max(4, Math.round((w - 2) / 3.0));
    for (let i = 0; i < nB; i++) {
      const cx = -xb + 1 + (i + 0.5) * ((w - 2) / nB);
      if (Math.abs(cx) > 2.4)
        q(A, [cx - 0.65, 0.95, zf + 0.012], [cx + 0.65, 0.95, zf + 0.012], [cx + 0.65, 2.35, zf + 0.012], [cx - 0.65, 2.35, zf + 0.012], 0, 0, 1, gl);
      for (let f = 1; f < fl - 1; f++) {
        const y0 = f * F + 0.85;
        q(A, [cx - 0.70, y0, zf + 0.012], [cx + 0.70, y0, zf + 0.012], [cx + 0.70, y0 + 1.45, zf + 0.012], [cx - 0.70, y0 + 1.45, zf + 0.012], 0, 0, 1, gl);
      }
      q(A, [cx - 0.70, 0.95, -zf - 0.012], [cx + 0.70, 0.95, -zf - 0.012], [cx + 0.70, 2.25, -zf - 0.012], [cx - 0.70, 2.25, -zf - 0.012], 0, 0, -1, gl);
      for (let f = 1; f < fl; f++) {
        const y0 = f * F + 0.85;
        q(A, [cx - 0.70, y0, -zf - 0.012], [cx + 0.70, y0, -zf - 0.012], [cx + 0.70, y0 + 1.45, -zf - 0.012], [cx - 0.70, y0 + 1.45, -zf - 0.012], 0, 0, -1, gl);
      }
    }
    // ---- top-floor front: French door to the terrace + windows beside it
    q(A, [-0.85, H1, zt + 0.012], [0.85, H1, zt + 0.012], [0.85, H1 + 2.30, zt + 0.012], [-0.85, H1 + 2.30, zt + 0.012], 0, 0, 1, mul(gl, 1.4));
    for (let i = 0; i < nB; i++) {
      const cx = -xb + 1 + (i + 0.5) * ((w - 2) / nB);
      if (Math.abs(cx) < 1.4 || Math.abs(cx - stripeCx) < 1.2) continue;
      q(A, [cx - 0.70, H1 + 0.85, zt + 0.012], [cx + 0.70, H1 + 0.85, zt + 0.012], [cx + 0.70, H1 + 2.30, zt + 0.012], [cx - 0.70, H1 + 2.30, zt + 0.012], 0, 0, 1, gl);
    }
    // ---- sides: main volume all main floors + top floor, both faces
    const nS = Math.max(2, Math.round((d - 2) / 4.0));
    for (let f = 0; f < fl - 1; f++) {
      const y0 = f === 0 ? 0.95 : f * F + 0.85;
      for (let i = 0; i < nS; i++) {
        const cz = -zf + (i + 0.5) * (d / nS);
        q(A, [xb + 0.012, y0, cz - 0.60], [xb + 0.012, y0, cz + 0.60], [xb + 0.012, y0 + 1.35, cz + 0.60], [xb + 0.012, y0 + 1.35, cz - 0.60], 1, 0, 0, gl);
        q(A, [-xb - 0.012, y0, cz - 0.60], [-xb - 0.012, y0, cz + 0.60], [-xb - 0.012, y0 + 1.35, cz + 0.60], [-xb - 0.012, y0 + 1.35, cz - 0.60], -1, 0, 0, gl);
      }
    }
    for (let i = 0; i < nS; i++) {
      const cz = -zf + (i + 0.5) * (d / nS);
      if (cz > zt - 0.4) continue;                       // top volume is set back
      q(A, [xb + 0.012, H1 + 0.85, cz - 0.60], [xb + 0.012, H1 + 0.85, cz + 0.60], [xb + 0.012, H1 + 2.20, cz + 0.60], [xb + 0.012, H1 + 2.20, cz - 0.60], 1, 0, 0, gl);
      q(A, [-xb - 0.012, H1 + 0.85, cz - 0.60], [-xb - 0.012, H1 + 0.85, cz + 0.60], [-xb - 0.012, H1 + 2.20, cz + 0.60], [-xb - 0.012, H1 + 2.20, cz - 0.60], -1, 0, 0, gl);
    }
    // ---- tanks on the top roof + grime streaks on the main front
    const nTank = 2;
    for (let i = 0; i < nTank; i++) cyl(A, -xb + 3 + i * 3.4, H, (-zf + zt) / 2, 0.55, 1.0, P.tank, 6);
    for (let k = 0; k < grime; k++) {
      const cx = (rng() - 0.5) * (w - 4), f = 1 + ((rng() * Math.max(1, fl - 2)) | 0);
      q(A, [cx - 0.10, f * F + 0.1, zf + 0.02], [cx + 0.10, f * F + 0.1, zf + 0.02], [cx + 0.10, f * F + 0.8, zf + 0.02], [cx - 0.10, f * F + 0.8, zf + 0.02], 0, 0, 1, mul(wallC, 0.70));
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
      facadeSign: [{ x: 0, y: 2.95, z: zf + 0.54, w: 2.9, h: 0.5, n: [0, 0, 1] }],
      balcony: [],
      pavementFront: { x: 0, y: 0, z: zf + 1.1, w: w + 0.6, depth: 1.5, n: [0, 0, 1] },
      roof: [{ x: -xb + 4.1, y: H, z: (-zf + zt) / 2, w: Math.min(8, w * 0.3), d: 2.0, n: [0, 1, 0] },
             { x: 0, y: H1, z: zf - sb * 0.5, w: w * 0.5, d: sb * 0.8, n: [0, 1, 0] }],
      wall: [{ x: -xb - 0.03, y: H1 * 0.5, z: 0, w: d * 0.4, h: 2.4, n: [-1, 0, 0] },
             { x: xb + 0.03, y: H1 * 0.5, z: 0, w: d * 0.4, h: 2.4, n: [1, 0, 0] },
             { x: 0, y: H1 * 0.5, z: -zf - 0.03, w: w * 0.35, h: 2.4, n: [0, 0, -1] }],
    };
    g.userData.slots = slots;
    g.userData = Object.assign(g.userData, { id: META.id, seed: String(o.seed != null ? o.seed : 0), floors: fl, tris });
    return { group: g, tris, width: w, depth: d, height: H + 1.0, floors: fl, slots };
  } catch (e) { return null; }
}