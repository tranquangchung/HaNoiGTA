// kt_block_05.js — house template: L-shaped old collective block (4 storeys).
// Wing A runs along the street with an open front gallery (columns + accent
// railings) and private balconies every other bay; wing B wraps back on the -x
// side forming a courtyard. Two parapet roofs, water tanks on both.
// Self-contained: no imports, never throws.
//
// CONTRACT (all house_kit templates; see oq_tube_11.js + tools/house_check.cjs):
//   META  = { id, family, width:[min,max], depth:[min,max], floors:[min,max], height:[min,max] }
//   build(THREE, o) -> { group, tris, width, depth, height, floors, slots } | null
//     o = { w?, d?, floors?, seed?, ring? } all optional; bad/missing values are clamped
//     or defaulted; if o.ring (flat [[x,z],...]) is given, w/d come from its bbox
//     (longest edge = street front). Returns null instead of throwing, ever.
//   Local space: origin = footprint centre on ground; x = width (street front),
//   z = depth, FRONT = +z, y up. The L notch (courtyard) sits at -x/-z inside
//   the bbox; collider stays the footprint AABB (generator rule, unchanged).
//   Geometry uses vertex colours (float rgb 0..1) for the shared houseMats.
//   slots: facadeSign[] on wing-A front; balcony[] on wing A; pavementFront
//   strip; roof[] entries for BOTH wings; wall[] wing-B outer + wing-A end/back.
//
// Seed variants: concrete tint x age, accent colour, balcony pattern phase, grime.

export const META = {
  id: 'kt_block_05', family: 'kt_block',
  width: [12, 15], depth: [9, 12], floors: [4, 4], height: [13.0, 13.0],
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
    const seed = Number.isFinite(o.seed) ? (o.seed | 0) : 20261218;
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
    const gl = P.glass;
    const grime = rng() < 0.6 ? 2 + ((rng() * 3) | 0) : 0;
    const balPhase = rng() < 0.5 ? 0 : 1;

    const A = acc();
    const t = 0.3, zf = d / 2, xb = w / 2;
    // wing layout: A = street wing (full width), B = back wing on -x
    const da = fin(d * 0.55, 4.5, 7, 5.5);           // wing-A depth
    const lb = d - da;                               // wing-B length (z)
    const wb = fin(w * 0.28, 3.0, 4.5, 3.8);         // wing-B width (x)
    const zA0 = zf - da;                             // A/B junction line
    const gd = 1.5, zrfA = zf - gd;                  // gallery depth, recessed front

    // ---- wing A shell (front recessed for the gallery)
    box(A, 0, 0, zrfA - t, 1, 0, 0, 1, w, H, t, wallC);
    box(A, 0, 0, zA0, 1, 0, 0, -1, w, H, t, wallC);            // back (spans zA0-t..zA0)
    box(A, xb - t, 0, (zA0 + zf) / 2, 0, 1, 1, 0, da, H, t, wallC);
    box(A, -xb + t, 0, (zA0 + zf) / 2, 0, 1, -1, 0, da, H, t, wallC);
    // ---- wing B shell (front open onto wing A back wall)
    box(A, -xb + wb / 2, 0, -zf + t, 1, 0, 0, -1, wb, H, t, wallC);
    box(A, -xb + t, 0, (-zf + zA0) / 2, 0, 1, -1, 0, lb, H, t, wallC);
    box(A, -xb + wb - t, 0, (-zf + zA0) / 2, 0, 1, 1, 0, lb, H, t, wallC);

    // ---- roofs + parapets (junction line shared, no parapet there)
    q(A, [-xb, H + 0.01, zf], [xb, H + 0.01, zf], [xb, H + 0.01, zA0], [-xb, H + 0.01, zA0], 0, 1, 0, concC);
    q(A, [-xb, H + 0.01, zA0], [-xb + wb, H + 0.01, zA0], [-xb + wb, H + 0.01, -zf], [-xb, H + 0.01, -zf], 0, 1, 0, concC);
    box(A, 0, H, zf - 0.16, 1, 0, 0, 1, w, 0.6, 0.16, wallC);                       // A front (gallery edge)
    box(A, xb - 0.16, H, (zA0 + zf) / 2, 0, 1, 1, 0, da, 0.6, 0.16, wallC);          // A +x end
    box(A, -xb + 0.16, H, (zA0 + zf) / 2, 0, 1, -1, 0, da, 0.6, 0.16, wallC);        // A -x end
    box(A, -xb + wb / 2, H, -zf + 0.16, 1, 0, 0, -1, wb, 0.6, 0.16, wallC);          // B back
    box(A, -xb + 0.16, H, (-zf + zA0) / 2, 0, 1, -1, 0, lb, 0.6, 0.16, wallC);       // B -x side
    box(A, -xb + wb - 0.16, H, (-zf + zA0) / 2, 0, 1, 1, 0, lb, 0.6, 0.16, wallC);   // B +x side

    // ---- wing-A gallery: slabs, columns, accent railings, ground apron
    const nCol = Math.max(3, Math.round(w / 4.5));
    for (let i = 0; i <= nCol; i++) {
      const cx = -xb + 0.3 + i * ((w - 0.6) / nCol);
      box(A, cx, 0, zf - 0.12, 1, 0, 0, 1, 0.18, H, 0.18, mul(wallC, 0.88));
    }
    for (let f = 1; f < fl; f++) {
      box(A, 0, f * F - 0.14, zf - gd / 2, 1, 0, 0, 1, w, 0.14, gd, concC);
      q(A, [-xb + 0.1, f * F + 0.02, zf - 0.10], [xb - 0.1, f * F + 0.02, zf - 0.10],
        [xb - 0.1, f * F + 0.95, zf - 0.10], [-xb + 0.1, f * F + 0.95, zf - 0.10], 0, 0, 1, accentC);
      q(A, [-w / 2, f * F + 0.95, zf - 0.09], [w / 2, f * F + 0.95, zf - 0.09],
        [w / 2, f * F + 1.04, zf - 0.09], [-w / 2, f * F + 1.04, zf - 0.09], 0, 0, 1, mul(wallC, 0.85));
    }
    box(A, 0, 0, zf - gd / 2, 1, 0, 0, 1, w, 0.10, gd, concC);

    // ---- wing-A ground: doors + glazing; upper: glazing + private balconies
    const nDoor = Math.max(3, Math.round(w / 6.4));
    for (let i = 0; i < nDoor; i++) {
      const cx = -xb + (i + 0.5) * (w / nDoor);
      box(A, cx, 0, zrfA, 1, 0, 0, 1, 1.1, 2.15, 0.07, doorC);
      const wx = cx + w / nDoor / 2;
      if (wx < xb - 1.0) q(A, [wx - 0.8, 0.95, zrfA + 0.012], [wx + 0.8, 0.95, zrfA + 0.012], [wx + 0.8, 2.35, zrfA + 0.012], [wx - 0.8, 2.35, zrfA + 0.012], 0, 0, 1, gl);
    }
    const nB = Math.max(3, Math.round((w - 2) / 3.2));
    const balSlots = [];
    for (let f = 1; f < fl; f++) {
      for (let i = 0; i < nB; i++) {
        const cx = -xb + 1 + (i + 0.5) * ((w - 2) / nB), yy = f * F + 0.80;
        q(A, [cx - 0.75, yy, zrfA + 0.012], [cx + 0.75, yy, zrfA + 0.012], [cx + 0.75, yy + 1.5, zrfA + 0.012], [cx - 0.75, yy + 1.5, zrfA + 0.012], 0, 0, 1, gl);
        if ((i + balPhase) % 2 === 0) {
          const bw2 = Math.min(2.4, (w - 2) / nB - 0.4);
          box(A, cx, f * F - 0.12, zf, 1, 0, 0, 1, bw2, 0.12, 0.9, concC);
          q(A, [cx - bw2 / 2, f * F + 0.02, zf + 0.84], [cx + bw2 / 2, f * F + 0.02, zf + 0.84],
            [cx + bw2 / 2, f * F + 0.95, zf + 0.84], [cx - bw2 / 2, f * F + 0.95, zf + 0.84], 0, 0, 1, accentC);
          q(A, [cx - bw2 / 2 - 0.03, f * F + 0.95, zf + 0.86], [cx + bw2 / 2 + 0.03, f * F + 0.95, zf + 0.86],
            [cx + bw2 / 2 + 0.03, f * F + 1.03, zf + 0.86], [cx - bw2 / 2 - 0.03, f * F + 1.03, zf + 0.86], 0, 0, 1, mul(wallC, 0.85));
          balSlots.push({ x: cx, y: f * F, z: zf, w: bw2, depth: 0.9, n: [0, 0, 1] });
        }
        // wing-A back windows (not across the B junction)
        if (cx > -xb + wb + 0.6)
          q(A, [cx - 0.70, yy + 0.15, zA0 - t - 0.012], [cx + 0.70, yy + 0.15, zA0 - t - 0.012],
            [cx + 0.70, yy + 1.35, zA0 - t - 0.012], [cx - 0.70, yy + 1.35, zA0 - t - 0.012], 0, 0, -1, gl);
      }
    }
    // ---- wing B: back door + windows on back / both sides
    const bCx = -xb + wb / 2;
    box(A, bCx, 0, -zf, 1, 0, 0, -1, 1.2, 2.2, 0.07, doorC);
    const nBb = Math.max(1, Math.round(wb / 3.2));
    const nSb = Math.max(1, Math.round(lb / 3.2));
    for (let f = 0; f < fl; f++) {
      for (let i = 0; i < nBb; i++) {
        const cx = -xb + (i + 0.5) * (wb / nBb), y0 = f * F + 0.95;
        if (f === 0 && Math.abs(cx - bCx) < 1.2) continue;
        q(A, [cx - 0.6, y0, -zf - 0.012], [cx + 0.6, y0, -zf - 0.012], [cx + 0.6, y0 + 1.3, -zf - 0.012], [cx - 0.6, y0 + 1.3, -zf - 0.012], 0, 0, -1, gl);
      }
      if (f > 0)
        for (let i = 0; i < nSb; i++) {
          const cz = -zf + (i + 0.5) * (lb / nSb), y0 = f * F + 0.95;
          q(A, [-xb - 0.012, y0, cz - 0.55], [-xb - 0.012, y0, cz + 0.55], [-xb - 0.012, y0 + 1.3, cz + 0.55], [-xb - 0.012, y0 + 1.3, cz - 0.55], -1, 0, 0, gl);
          q(A, [-xb + wb + 0.012, y0, cz - 0.55], [-xb + wb + 0.012, y0, cz + 0.55], [-xb + wb + 0.012, y0 + 1.3, cz + 0.55], [-xb + wb + 0.012, y0 + 1.3, cz - 0.55], 1, 0, 0, gl);
        }
    }
    // ---- roof tanks (both wings) + grime streaks
    cyl(A, w * 0.28, H, zA0 + da * 0.55, 0.55, 1.0, P.tank, 6);
    cyl(A, bCx, H, (-zf + zA0) / 2, 0.55, 1.0, P.tank, 6);
    for (let k = 0; k < grime; k++) {
      const cx = (rng() - 0.5) * (w - 4), f = 1 + ((rng() * Math.max(1, fl - 1)) | 0);
      q(A, [cx - 0.10, f * F + 0.1, zrfA + 0.02], [cx + 0.10, f * F + 0.1, zrfA + 0.02], [cx + 0.10, f * F + 0.8, zrfA + 0.02], [cx - 0.10, f * F + 0.8, zrfA + 0.02], 0, 0, 1, mul(wallC, 0.70));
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
      facadeSign: [{ x: 0, y: 2.65, z: zrfA + 0.05, w: 2.4, h: 0.55, n: [0, 0, 1] }],
      balcony: balSlots,
      pavementFront: { x: 0, y: 0, z: zf, w: w + 0.6, depth: 1.4, n: [0, 0, 1] },
      roof: [{ x: w * 0.28, y: H, z: zA0 + da * 0.55, w: Math.min(9, w * 0.3), d: da * 0.5, n: [0, 1, 0] },
             { x: bCx, y: H, z: (-zf + zA0) / 2, w: wb * 0.6, d: lb * 0.5, n: [0, 1, 0] }],
      wall: [{ x: -xb - 0.03, y: H * 0.5, z: (-zf + zA0) / 2, w: lb * 0.6, h: 2.4, n: [-1, 0, 0] },
             { x: xb + 0.03, y: H * 0.5, z: (zA0 + zf) / 2, w: da * 0.5, h: 2.4, n: [1, 0, 0] },
             { x: bCx, y: H * 0.5, z: -zf - 0.03, w: wb * 0.5, h: 2.4, n: [0, 0, -1] }],
    };
    g.userData.slots = slots;
    g.userData = Object.assign(g.userData, { id: META.id, seed: String(o.seed != null ? o.seed : 0), floors: fl, tris });
    return { group: g, tris, width: w, depth: d, height: H + 1.0, floors: fl, slots };
  } catch (e) { return null; }
}