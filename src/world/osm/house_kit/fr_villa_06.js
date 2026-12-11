// fr_villa_06.js — house template: French-quarter shophouse (biệt thự kiểu Pháp / nhà ống phố cũ).
// Ground-floor shopfront + sign band, shuttered upper windows, optional balcony,
// cornice + parapet flat roof. Self-contained: no imports, never throws.
//
// CONTRACT (ROLE_SPLIT.md v2 §A, per oq_tube_11.js / fr_villa_01.js):
//   META = { id, family, width:[min,max], depth:[min,max], floors:[min,max], height:[min,max] }
//   build(THREE, { seed, mats, w?, d?, floors?, ring? }) -> { group, tris, width,
//     depth, height, floors, slots } | null — never throws; loader falls back to
//     the current generator. Origin at footprint centre, +Z = street front, Y up,
//     ground y=0. Colliders stay loader-side (footprint AABB).
//   Geometry: vertex colours (float rgb 0..1), INDEXED, one mesh, module-cached
//   shared material (opts.mats = { body, roof } overrides).
//   slots (local space): facadeSign/balcony may be absent; pavementFront/roof/wall
//   always present; descriptors {x,y,z,n,w,h} (gate ignores n).
//
// Seed variants: wall colour x age, shutter colour, sign colour, roof/parapet tint,
// door colour, floors (2..3), balcony (70%), grime patches.

export const META = {
  id: 'fr_villa_06', family: 'fr_villa',
  width: [5, 9], depth: [8, 14], floors: [2, 3], height: [7.1, 10.4],
};
const FH = 3.3; // floor height

// ---------------- palette (kit.js float convention) --------------------------------
const P = {
  walls: [[0.87, 0.82, 0.72], [0.88, 0.84, 0.62], [0.72, 0.80, 0.70], [0.85, 0.74, 0.68], [0.90, 0.89, 0.84], [0.85, 0.72, 0.45]],
  trim: [0.91, 0.90, 0.86], shutters: [[0.15, 0.30, 0.46], [0.20, 0.42, 0.30], [0.42, 0.24, 0.16], [0.55, 0.57, 0.58]],
  signs: [[0.30, 0.16, 0.12], [0.14, 0.26, 0.40], [0.22, 0.34, 0.22], [0.45, 0.14, 0.12], [0.20, 0.18, 0.16]],
  doors: [[0.30, 0.20, 0.12], [0.16, 0.28, 0.40], [0.24, 0.34, 0.24]],
  glass: [0.15, 0.21, 0.27], plinth: [0.42, 0.41, 0.38], roof: [0.32, 0.31, 0.30],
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
let _m = null;
function kitMats(THREE) {
  if (!_m) _m = {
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
    const seed = Number.isFinite(o.seed) ? (o.seed | 0) : 20261211;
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

    const age = 0.80 + rng() * 0.20;
    const wallC = mul(pick(rng, P.walls), age);
    const wallD = mul(wallC, 0.86);
    const trimC = mul(P.trim, 0.92 + rng() * 0.08);
    const shutC = pick(rng, P.shutters);
    const signC = pick(rng, P.signs);
    const doorC = pick(rng, P.doors);
    const roofC = P.roof;
    const gl = P.glass;
    const hasBalcony = fl >= 2 && rng() < 0.7;
    const grime = rng() < 0.4 ? 2 + ((rng() * 3) | 0) : 0;

    const A = acc();
    const t = 0.24, zf = d / 2, xb = w / 2;

    // shell: 4 wall slabs (front +z, back, sides)
    box(A, 0, 0, zf - t, 1, 0, 0, 1, w, H, t, wallC);
    box(A, 0, 0, -zf + t, 1, 0, 0, -1, w, H, t, wallC);
    box(A, -xb + t, 0, 0, 0, 1, -1, 0, d - 2 * t, H, t, wallC);
    box(A, xb - t, 0, 0, 0, 1, 1, 0, d - 2 * t, H, t, wallC);
    // roof slab + parapet + cornice
    q(A, [-xb, H + 0.01, -zf], [xb, H + 0.01, -zf], [xb, H + 0.01, zf], [-xb, H + 0.01, zf], 0, 1, 0, roofC);
    box(A, 0, H, zf - 0.15, 1, 0, 0, 1, w, 0.5, 0.15, wallD);
    box(A, 0, H, -zf + 0.15, 1, 0, 0, -1, w, 0.5, 0.15, wallD);
    box(A, xb - 0.15, H, 0, 0, 1, 1, 0, d - 0.3, 0.5, 0.15, wallD);
    box(A, -xb + 0.15, H, 0, 0, 1, -1, 0, d - 0.3, 0.5, 0.15, wallD);
    box(A, 0, H - 0.38, zf, 1, 0, 0, 1, w + 0.24, 0.38, 0.20, trimC);
    box(A, 0, H - 0.38, -zf, 1, 0, 0, -1, w + 0.24, 0.38, 0.20, trimC);
    box(A, xb, H - 0.38, 0, 0, 1, 1, 0, d + 0.24, 0.38, 0.20, trimC);
    box(A, -xb, H - 0.38, 0, 0, 1, -1, 0, d + 0.24, 0.38, 0.20, trimC);
    // plinth
    box(A, 0, 0, zf, 1, 0, 0, 1, w + 0.12, 0.22, 0.08, P.plinth);
    box(A, 0, 0, -zf, 1, 0, 0, -1, w + 0.12, 0.40, 0.08, P.plinth);
    box(A, xb, 0, 0, 0, 1, 1, 0, d, 0.40, 0.08, P.plinth);
    box(A, -xb, 0, 0, 0, 1, -1, 0, d, 0.40, 0.08, P.plinth);
    // band between shop floor and upper floors (kept just below balcony slab line)
    box(A, 0, F - 0.20, zf, 1, 0, 0, 1, w + 0.10, 0.16, 0.09, trimC);
    box(A, 0, F - 0.20, -zf, 1, 0, 0, -1, w + 0.10, 0.16, 0.09, trimC);

    // ground floor: shopfront (door + display glass + sign band)
    const dz2 = (w - 1.15) / 2 - 0.35;
    if (dz2 > 0.4) {
      for (const s of [-1, 1]) {
        const cx = s * (1.15 / 2 + dz2 / 2 + 0.18);
        q(A, [cx - dz2 / 2, 0.25, zf + 0.012], [cx + dz2 / 2, 0.25, zf + 0.012], [cx + dz2 / 2, 2.40, zf + 0.012], [cx - dz2 / 2, 2.40, zf + 0.012], 0, 0, 1, gl);
      }
    }
    box(A, 0, 0, zf, 1, 0, 0, 1, 1.15, 2.30, 0.07, doorC);
    q(A, [-0.575, 2.32, zf + 0.012], [0.575, 2.32, zf + 0.012], [0.575, 2.62, zf + 0.012], [-0.575, 2.62, zf + 0.012], 0, 0, 1, gl);
    box(A, 0, 2.62, zf, 1, 0, 0, 1, w - 0.4, 0.62, 0.15, signC);
    box(A, 0, 2.52, zf, 1, 0, 0, 1, w - 0.4, 0.10, 0.18, trimC);

    // upper-floor windows: front (glass + shutters + sill), back (glass), sides (glass)
    const nB = Math.max(1, Math.round((w - 1.4) / 2.7));
    const bw = w / nB, gw = Math.min(1.15, bw * 0.45);
    for (let f = 1; f < fl; f++) {
      const y0 = f * F + 1.00, gh = 1.5;
      for (let i = 0; i < nB; i++) {
        const cx = -xb + (i + 0.5) * bw;
        q(A, [cx - gw / 2, y0, zf + 0.012], [cx + gw / 2, y0, zf + 0.012], [cx + gw / 2, y0 + gh, zf + 0.012], [cx - gw / 2, y0 + gh, zf + 0.012], 0, 0, 1, gl);
        for (const s of [-1, 1]) {
          const sx = cx + s * (gw / 2 + 0.28);
          q(A, [sx - 0.22, y0 - 0.06, zf + 0.02], [sx + 0.22, y0 - 0.06, zf + 0.02], [sx + 0.22, y0 + gh + 0.06, zf + 0.02], [sx - 0.22, y0 + gh + 0.06, zf + 0.02], 0, 0, 1, shutC);
        }
        box(A, cx, y0 - 0.07, zf, 1, 0, 0, 1, gw + 0.24, 0.07, 0.12, trimC);
        q(A, [cx - gw / 2, y0 + 0.15, -zf - 0.012], [cx + gw / 2, y0 + 0.15, -zf - 0.012], [cx + gw / 2, y0 + gh - 0.2, -zf - 0.012], [cx - gw / 2, y0 + gh - 0.2, -zf - 0.012], 0, 0, -1, gl);
      }
    }
    const nS = Math.max(1, Math.round((d - 2) / 3.2));
    for (let f = 1; f < fl; f++) {
      const y0 = f * F + 1.15;
      for (let i = 0; i < nS; i++) {
        const cz = -zf + (i + 0.5) * (d / nS);
        for (const s of [-1, 1]) {
          const x = s * (xb + 0.012);
          q(A, [x, y0, cz - 0.42], [x, y0, cz + 0.42], [x, y0 + 1.35, cz + 0.42], [x, y0 + 1.35, cz - 0.42], s, 0, 0, gl);
        }
      }
    }

    // balcony above the shopfront
    let balSlot = [];
    if (hasBalcony) {
      const bw2 = Math.min(w - 0.8, 4.2);
      box(A, 0, F - 0.13, zf, 1, 0, 0, 1, bw2, 0.13, 0.90, trimC);
      q(A, [-bw2 / 2, F + 0.02, zf + 0.86], [bw2 / 2, F + 0.02, zf + 0.86], [bw2 / 2, F + 0.92, zf + 0.86], [-bw2 / 2, F + 0.92, zf + 0.86], 0, 0, 1, mul(trimC, 0.96));
      box(A, 0, F + 0.92, zf + 0.82, 1, 0, 0, 1, bw2 + 0.08, 0.09, 0.10, trimC);
      box(A, bw2 / 2 - 0.04, F + 0.02, zf + 0.45, 0, 1, 1, 0, 0.90, 0.90, 0.08, trimC);
      box(A, -bw2 / 2 + 0.04, F + 0.02, zf + 0.45, 0, 1, -1, 0, 0.90, 0.90, 0.08, trimC);
      q(A, [-0.75, F, zf + 0.012], [0.75, F, zf + 0.012], [0.75, F + 2.25, zf + 0.012], [-0.75, F + 2.25, zf + 0.012], 0, 0, 1, gl);
      balSlot = [{ x: 0, y: F, z: zf, w: bw2, depth: 0.9, n: [0, 0, 1] }];
    }

    // grime patches under some front windows (age)
    for (let k = 0; k < grime; k++) {
      const cx = (rng() - 0.5) * w * 0.8, y0 = F + 1.0 + ((rng() * Math.max(1, fl - 1)) | 0) * F;
      q(A, [cx - 0.09, y0 - 0.95, zf + 0.02], [cx + 0.09, y0 - 0.95, zf + 0.02], [cx + 0.09, y0 - 0.05, zf + 0.02], [cx - 0.09, y0 - 0.05, zf + 0.02], 0, 0, 1, mul(wallC, 0.70));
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
      facadeSign: [{ x: 0, y: 2.93, z: zf + 0.08, w: Math.min(w - 0.4, 5.0), h: 0.62, n: [0, 0, 1] }],
      balcony: balSlot,
      pavementFront: { x: 0, y: 0, z: zf, w: w + 1.0, depth: 1.8, n: [0, 0, 1] },
      roof: [{ x: 0, y: H + 0.02, z: 0, w: w * 0.55, d: d * 0.5, n: [0, 1, 0] }],
      wall: [{ x: xb + 0.03, y: 1.9, z: 0, w: d * 0.45, h: 2.2, n: [1, 0, 0] },
             { x: -xb - 0.03, y: 1.9, z: 0, w: d * 0.45, h: 2.2, n: [-1, 0, 0] }],
    };
    g.userData.slots = slots;
    g.userData = Object.assign(g.userData, { id: META.id, seed: String(o.seed != null ? o.seed : 0), floors: fl, tris });
    return { group: g, tris, width: w, depth: d, height: H + 0.5, floors: fl, slots };
  } catch (e) { return null; }
}