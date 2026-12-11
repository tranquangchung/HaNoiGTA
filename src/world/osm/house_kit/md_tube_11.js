// md_tube_11.js — house template: clad tube house with a setback top-floor
// terrace (4.5–6.5 m). Dark stone base band on the ground floor, timber louver
// screens flanking the first window of each upper floor, and the top floor set
// back 1.6 m from the front facade line, leaving a roof terrace with iron rails;
// penthouse flat roof with parapet + optional tank / solar array / bulkhead.
//
// CONTRACT: identical to md_tube_01.js — META {id,family,kind,style,widths,
// depths,floors,floorH,slots}; build(THREE, o={w?,d?,floors?,seed?,ring?,mats?})
// -> { geo, group, slots, tris, w, d, floors, h, width, depth, height } | null;
// never throws; local space origin=centre, FRONT=+z, y up; collider = footprint
// AABB inset 0.25, height h (loader-side); slots always arrays.
export const META = {
  id: 'md_tube_11', family: 'md_tube', kind: 'house',
  style: 'clad tube: stone base band, timber louvers, setback top floor with terrace rails',
  widths: [4.5, 6.5], depths: [12, 20], floors: [4, 6], floorH: 3.3,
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
  stone: [0.30, 0.29, 0.28], timber: [0.52, 0.38, 0.24], solar: [0.10, 0.14, 0.24],
};
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const pick = (rng, a) => a[(rng() * a.length) | 0] || a[0];

// ---------------- geometry writer (same conventions as md_tube_10 / kit.js) ---
function acc() { return { p: [], n: [], c: [], u: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); A.u.push(uv[i][0], uv[i][1]); }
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
        else { w = fin(bd, M.widths[0], M.widths[1], w); d = fin(bw, M.widths[0], M.widths[1], d); }
      }
    }
    const fl = Number.isFinite(o.floors) ? Math.round(fin(o.floors, M.floors[0], M.floors[1], M.floors[0]))
      : M.floors[0] + ((rng() * (M.floors[1] - M.floors[0] + 1)) | 0);
    const F = M.floorH, H = fl * F, Hm = (fl - 1) * F;

    const age = 0.84 + rng() * 0.16;
    const wallC = mul(pick(rng, P.walls), age);
    const wallD = mul(wallC, 0.84);
    const stoneC = mul(P.stone, 0.9 + rng() * 0.2);
    const timberC = mul(P.timber, 0.88 + rng() * 0.24);
    const trimC = mul(P.trim, 0.94 + rng() * 0.06);
    const shutC = pick(rng, P.shutters);
    const signC = pick(rng, P.signs);
    const doorC = pick(rng, P.doors);
    const acC = pick(rng, P.ac);
    const gl = P.glass;
    const openShop = rng() < 0.62;
    const hasSolar = rng() < 0.5;
    const hasTank = rng() < 0.45;
    const hasBulk = rng() < 0.35;

    const A = acc();
    const t = 0.24, zf = d / 2, zb = -d / 2, xb = w / 2;
    // penthouse (top floor) set back: 1.6 m from the front line, 0.8 m sides/back
    const pw = w - 1.6, pf = zf - 1.6, pb = zb + 0.8, pd = pf - pb;

    // main shell up to Hm + penthouse walls
    box(A, 0, 0, zf - t, 1, 0, 0, 1, w, Hm, t, wallC);
    box(A, 0, 0, zb + t, 1, 0, 0, -1, w, Hm, t, wallC);
    box(A, -xb + t, 0, 0, 0, 1, -1, 0, d, Hm, t, wallC);
    box(A, xb - t, 0, 0, 0, 1, 1, 0, d, Hm, t, wallC);
    box(A, 0, Hm, pf - t, 1, 0, 0, 1, pw, F, t, wallC);
    box(A, 0, Hm, pb + t, 1, 0, 0, -1, pw, F, t, wallC);
    box(A, -pw / 2 + t, Hm, (pb + pf) / 2, 0, 1, -1, 0, pd, F, t, wallC);
    box(A, pw / 2 - t, Hm, (pb + pf) / 2, 0, 1, 1, 0, pd, F, t, wallC);

    // main roof slab (the terrace floor) + front fascia
    q(A, [-xb, Hm + 0.01, zb], [xb, Hm + 0.01, zb], [xb, Hm + 0.01, zf], [-xb, Hm + 0.01, zf], 0, 1, 0, P.conc);
    box(A, 0, Hm - 0.14, zf, 1, 0, 0, 1, w + 0.04, 0.15, 0.05, trimC);

    // terrace rails: front top rail + mid rail + posts, side top rails
    box(A, 0, Hm + 0.86, zf - 0.07, 1, 0, 0, 1, w - 0.3, 0.07, 0.06, P.iron);
    q(A, [-(w - 0.3) / 2, Hm + 0.5, zf - 0.04], [(w - 0.3) / 2, Hm + 0.5, zf - 0.04],
      [(w - 0.3) / 2, Hm + 0.57, zf - 0.04], [-(w - 0.3) / 2, Hm + 0.57, zf - 0.04], 0, 0, 1, P.iron);
    for (const px of [-w / 2 + 0.35, -w / 6, w / 6, w / 2 - 0.35])
      q(A, [px - 0.035, Hm, zf - 0.04], [px + 0.035, Hm, zf - 0.04], [px + 0.035, Hm + 0.9, zf - 0.04],
        [px - 0.035, Hm + 0.9, zf - 0.04], 0, 0, 1, P.iron);
    box(A, -xb + 0.07, Hm + 0.86, (zb + pf) / 2, 0, 1, -1, 0, d - 1.8, 0.07, 0.06, P.iron);
    box(A, xb - 0.07, Hm + 0.86, (zb + pf) / 2, 0, 1, 1, 0, d - 1.8, 0.07, 0.06, P.iron);

    // dark stone base band on front + sides (ground-floor kit sits in front of it)
    box(A, 0, 0, zf, 1, 0, 0, 1, w + 0.06, 0.55, 0.05, stoneC);
    box(A, -xb, 0, 0, 0, 1, -1, 0, d + 0.06, 0.55, 0.05, stoneC);
    box(A, xb, 0, 0, 0, 1, 1, 0, d + 0.06, 0.55, 0.05, stoneC);

    // ground floor: door at the right end + showcase bay (or roller shutter)
    const dx0 = xb - 0.85;
    const bayL = -xb + 0.35, bayR = dx0 - 0.72, bayW = Math.max(1.2, bayR - bayL);
    const bcx = (bayL + bayR) / 2;
    box(A, dx0, 0, zf + 0.02, 1, 0, 0, 1, 1.0, 2.15, 0.07, doorC);
    q(A, [dx0 - 0.5, 2.2, zf + 0.09], [dx0 + 0.5, 2.2, zf + 0.09], [dx0 + 0.5, 2.55, zf + 0.09],
      [dx0 - 0.5, 2.55, zf + 0.09], 0, 0, 1, gl);
    if (openShop) {
      q(A, [bcx - bayW / 2, 0.62, zf + 0.07], [bcx + bayW / 2, 0.62, zf + 0.07], [bcx + bayW / 2, 2.38, zf + 0.07],
        [bcx - bayW / 2, 2.38, zf + 0.07], 0, 0, 1, gl);
      box(A, bcx, 2.38, zf + 0.02, 1, 0, 0, 1, bayW + 0.2, 0.16, 0.12, mul(doorC, 1.25));
      box(A, bcx, 0.5, zf + 0.02, 1, 0, 0, 1, bayW + 0.2, 0.14, 0.14, P.conc);
    } else {
      q(A, [bcx - bayW / 2, 0.62, zf + 0.08], [bcx + bayW / 2, 0.62, zf + 0.08], [bcx + bayW / 2, 2.42, zf + 0.08],
        [bcx - bayW / 2, 2.42, zf + 0.08], 0, 0, 1, mul(shutC, 0.9));
      for (let g = 1; g <= 3; g++) q(A, [bcx - bayW / 2, 0.62 + g * 0.55, zf + 0.09], [bcx + bayW / 2, 0.62 + g * 0.55, zf + 0.09],
        [bcx + bayW / 2, 0.67 + g * 0.55, zf + 0.09], [bcx - bayW / 2, 0.67 + g * 0.55, zf + 0.09], 0, 0, 1, mul(shutC, 0.6));
    }
    // sign band + trim under the first-floor fascia
    box(A, 0, 2.62, zf + 0.02, 1, 0, 0, 1, w - 0.4, 0.6, 0.14, signC);
    box(A, 0, 2.54, zf + 0.02, 1, 0, 0, 1, w - 0.4, 0.09, 0.17, trimC);

    // upper front windows (floors 1..fl-2); timber louvers flank the left window
    const nB = Math.max(2, Math.round((w - 1.0) / 2.6));
    const bw = w / nB, gw = Math.min(1.2, bw * 0.55), gh = 1.4;
    for (let f = 1; f <= fl - 2; f++) {
      const y0 = f * F + 0.95;
      for (let i = 0; i < nB; i++) {
        const cx = -xb + (i + 0.5) * bw;
        q(A, [cx - gw / 2, y0, zf + 0.012], [cx + gw / 2, y0, zf + 0.012], [cx + gw / 2, y0 + gh, zf + 0.012],
          [cx - gw / 2, y0 + gh, zf + 0.012], 0, 0, 1, gl);
        if (rng() < 0.55) {
          for (const s of [-1, 1]) q(A, [cx + s * (gw / 2 + 0.06) - 0.24, y0 - 0.05, zf + 0.05], [cx + s * (gw / 2 + 0.06) + 0.24, y0 - 0.05, zf + 0.05],
            [cx + s * (gw / 2 + 0.06) + 0.24, y0 + gh + 0.05, zf + 0.05], [cx + s * (gw / 2 + 0.06) - 0.24, y0 + gh + 0.05, zf + 0.05], 0, 0, 1, mul(shutC, 0.92));
        }
        q(A, [cx - gw / 2 - 0.1, y0 - 0.09, zf + 0.02], [cx + gw / 2 + 0.1, y0 - 0.09, zf + 0.02],
          [cx + gw / 2 + 0.1, y0 - 0.02, zf + 0.02], [cx - gw / 2 - 0.1, y0 - 0.02, zf + 0.02], 0, 0, 1, trimC);
        if (i === 0 && rng() < 0.6) {
          for (const s of [-1, 1]) {
            const lx = cx + s * (gw / 2 + 0.24);
            q(A, [lx - 0.08, y0 - 0.15, zf + 0.06], [lx + 0.08, y0 - 0.15, zf + 0.06], [lx + 0.08, y0 + gh + 0.2, zf + 0.06],
              [lx - 0.08, y0 + gh + 0.2, zf + 0.06], 0, 0, 1, timberC);
          }
        }
      }
    }
    // penthouse front windows (set-back face)
    const nP = pw >= 4.6 ? 2 : 1, pw2 = pw / nP, gw2 = Math.min(1.1, pw2 * 0.5);
    for (let i = 0; i < nP; i++) {
      const cx = -pw / 2 + (i + 0.5) * pw2, y0 = Hm + 0.95;
      q(A, [cx - gw2 / 2, y0, pf + 0.012], [cx + gw2 / 2, y0, pf + 0.012], [cx + gw2 / 2, y0 + 1.4, pf + 0.012],
        [cx - gw2 / 2, y0 + 1.4, pf + 0.012], 0, 0, 1, gl);
      q(A, [cx - gw2 / 2 - 0.1, y0 - 0.09, pf + 0.02], [cx + gw2 / 2 + 0.1, y0 - 0.09, pf + 0.02],
        [cx + gw2 / 2 + 0.1, y0 - 0.02, pf + 0.02], [cx - gw2 / 2 - 0.1, y0 - 0.02, pf + 0.02], 0, 0, 1, trimC);
    }
    // sides + back windows (main volume)
    for (let f = 1; f <= fl - 2; f++) {
      const y0 = f * F + 0.95;
      if (rng() < 0.4) {
        const cz = (rng() - 0.5) * (d - 4);
        q(A, [xb + 0.012, y0 + 0.1, cz - 0.45], [xb + 0.012, y0 + 0.1, cz + 0.45], [xb + 0.012, y0 + 1.2, cz + 0.45],
          [xb + 0.012, y0 + 1.2, cz - 0.45], 1, 0, 0, gl);
        if (rng() < 0.5) box(A, xb, y0 + 1.45, cz, 0, 1, 1, 0, 0.62, 0.45, 0.26, acC);
      }
      if (rng() < 0.35) {
        const cz = (rng() - 0.5) * (d - 4);
        q(A, [-xb - 0.012, y0 + 0.1, cz - 0.45], [-xb - 0.012, y0 + 0.1, cz + 0.45], [-xb - 0.012, y0 + 1.2, cz + 0.45],
          [-xb - 0.012, y0 + 1.2, cz - 0.45], -1, 0, 0, gl);
      }
      if (rng() < 0.75)
        q(A, [-0.7, y0 + 0.15, zb - 0.012], [0.7, y0 + 0.15, zb - 0.012], [0.7, y0 + 1.2, zb - 0.012],
          [-0.7, y0 + 1.2, zb - 0.012], 0, 0, -1, gl);
    }
    // penthouse back window + side AC
    if (rng() < 0.5)
      q(A, [-0.6, Hm + 1.1, pb - 0.012], [0.6, Hm + 1.1, pb - 0.012], [0.6, Hm + 2.1, pb - 0.012],
        [-0.6, Hm + 2.1, pb - 0.012], 0, 0, -1, gl);
    if (rng() < 0.3) box(A, pw / 2, Hm + 1.0, (pb + pf) / 2, 0, 1, 1, 0, 0.62, 0.45, 0.26, acC);

    // penthouse roof: slab + parapet + optional bulkhead / tank / solar array
    q(A, [-pw / 2, H + 0.01, pb], [pw / 2, H + 0.01, pb], [pw / 2, H + 0.01, pf], [-pw / 2, H + 0.01, pf], 0, 1, 0, P.conc);
    box(A, 0, H, pf - 0.08, 1, 0, 0, 1, pw, 0.45, 0.16, wallD);
    box(A, 0, H, pb + 0.08, 1, 0, 0, -1, pw, 0.45, 0.16, wallD);
    box(A, pw / 2 - 0.08, H, (pb + pf) / 2, 0, 1, 1, 0, pd, 0.45, 0.16, wallD);
    box(A, -pw / 2 + 0.08, H, (pb + pf) / 2, 0, 1, -1, 0, pd, 0.45, 0.16, wallD);
    if (hasBulk) box(A, -pw / 2 + 1.05, H, pb + 1.0, 1, 0, 0, 1, 1.7, 1.6, 1.4, wallD);
    if (hasTank) box(A, pw / 2 - 0.62, H + 0.03, pb + 0.62, 1, 0, 0, 1, 0.78, 0.82, 0.78, P.tank);
    if (hasSolar) {
      for (let i = 0; i < 4; i++) {
        const sx = -pw / 2 + 0.35 + (i % 2) * 1.25, sz = pf - 0.9 - ((i / 2) | 0) * 0.85;
        q(A, [sx, H + 0.18, sz], [sx + 1.1, H + 0.18, sz], [sx + 1.1, H + 0.55, sz - 0.7],
          [sx, H + 0.55, sz - 0.7], 0, 0.7071, 0.7071, P.solar);
      }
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
        facadeSign: [{ x: 0, y: 2.92, z: zf + 0.17, w: Math.max(1.5, w - 0.6), h: 0.6, n: [0, 0, 1] }],
        balcony: [{ x: 0, y: Hm, z: zf - 0.8, w: Math.max(1.5, w - 0.6), depth: 1.5, n: [0, 0, 1] }],
        pavementFront: [{ x: 0, y: 0, z: zf, w: w + 0.8, depth: 1.8, n: [0, 0, 1] },
                        { x: xb, y: 0, z: 0, w: 1.8, depth: d, n: [1, 0, 0] }],
        roof: [{ x: 0, y: H + 0.02, z: (pb + pf) / 2, w: pw * 0.55, d: pd * 0.45, n: [0, 1, 0] }],
        wall: [{ x: -xb - 0.03, y: 1.9, z: 0, w: d * 0.4, h: 2.4, n: [-1, 0, 0] },
               { x: xb + 0.03, y: 1.9, z: -d * 0.15, w: d * 0.35, h: 2.4, n: [1, 0, 0] }],
      },
    };
  } catch (e) { return null; }
}