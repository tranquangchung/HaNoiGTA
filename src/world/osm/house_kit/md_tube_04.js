// md_tube_04.js — house template: narrow tall modern tube house (3.4–4.2 m wide).
// 5–7 storeys of single-window floors with shutters, balcony rails on most floors,
// vertical blade sign + small fascia over a shop door, pitched corrugated-metal
// (tôn) roof with gables, roof tank.
//
// CONTRACT: identical to md_tube_01.js — META {id,family,kind,style,widths,
// depths,floors,floorH,slots}; build(THREE, o={w?,d?,floors?,seed?,ring?,mats?})
// -> { geo, group, slots, tris, w, d, floors, h, width, depth, height } | null;
// never throws; local space origin=centre, FRONT=+z, y up; vertex colours float
// rgb 0..1; collider = footprint AABB inset 0.25, height h (loader-side);
// slots: facadeSign[]/balcony[]/pavementFront[]/roof[]/wall[] always arrays.
export const META = {
  id: 'md_tube_04', family: 'md_tube', kind: 'house',
  style: 'narrow tall tube: vertical blade sign, rails every floor, pitched metal roof',
  widths: [3.4, 4.2], depths: [12, 20], floors: [5, 7], floorH: 3.3,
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

const METAL = [[0.42, 0.44, 0.46], [0.36, 0.38, 0.40], [0.48, 0.44, 0.40], [0.40, 0.42, 0.45], [0.50, 0.52, 0.54]];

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

    const age = 0.82 + rng() * 0.18;
    const wallC = mul(pick(rng, P.walls), age);
    const wallD = mul(wallC, 0.84);
    const trimC = mul(P.trim, 0.94 + rng() * 0.06);
    const shutC = pick(rng, P.shutters);
    const signC = pick(rng, P.signs);
    const doorC = pick(rng, P.doors);
    const acC = pick(rng, P.ac);
    const metalC = pick(rng, METAL);
    const gl = P.glass;
    const openShop = rng() < 0.5;
    const hasBlade = rng() < 0.6;
    const grime = rng() < 0.45 ? 1 + ((rng() * 3) | 0) : 0;
    const hasTank = rng() < 0.5;

    const A = acc();
    const t = 0.24, zf = d / 2, zb = -d / 2, xb = w / 2;

    // shell + plinth + first-floor band
    box(A, 0, 0, zf - t, 1, 0, 0, 1, w, H, t, wallC);
    box(A, 0, 0, zb + t, 1, 0, 0, -1, w, H, t, wallC);
    box(A, -xb + t, 0, 0, 0, 1, -1, 0, d - 2 * t, H, t, wallC);
    box(A, xb - t, 0, 0, 0, 1, 1, 0, d - 2 * t, H, t, wallC);
    box(A, 0, 0, zf, 1, 0, 0, 1, w + 0.08, 0.22, 0.07, P.plinth);
    box(A, 0, F - 0.20, zf, 1, 0, 0, 1, w + 0.06, 0.14, 0.06, trimC);

    // ground floor: shop door right + narrow display bay left (or roller)
    const dx0 = xb - 0.75;
    const bayL = -xb + 0.25, bayR = dx0 - 0.62, bayW = Math.max(0.8, bayR - bayL);
    const bcx = (bayL + bayR) / 2;
    box(A, dx0, 0, zf, 1, 0, 0, 1, 0.9, 2.1, 0.07, doorC);
    q(A, [dx0 - 0.45, 2.15, zf + 0.012], [dx0 + 0.45, 2.15, zf + 0.012], [dx0 + 0.45, 2.45, zf + 0.012], [dx0 - 0.45, 2.45, zf + 0.012], 0, 0, 1, gl);
    if (openShop) {
      q(A, [bcx - bayW / 2, 0.25, zf + 0.012], [bcx + bayW / 2, 0.25, zf + 0.012], [bcx + bayW / 2, 2.35, zf + 0.012], [bcx - bayW / 2, 2.35, zf + 0.012], 0, 0, 1, gl);
      box(A, bcx, 2.35, zf, 1, 0, 0, 1, bayW + 0.16, 0.14, 0.1, mul(doorC, 1.25));
      box(A, bcx, 0, zf, 1, 0, 0, 1, bayW + 0.16, 0.25, 0.12, P.conc);
    } else {
      q(A, [bcx - bayW / 2, 0.1, zf + 0.02], [bcx + bayW / 2, 0.1, zf + 0.02], [bcx + bayW / 2, 2.4, zf + 0.02], [bcx - bayW / 2, 2.4, zf + 0.02], 0, 0, 1, mul(shutC, 0.9));
      for (let g = 1; g <= 3; g++) q(A, [bcx - bayW / 2, 0.1 + g * 0.57, zf + 0.03], [bcx + bayW / 2, 0.1 + g * 0.57, zf + 0.03], [bcx + bayW / 2, 0.14 + g * 0.57, zf + 0.03], [bcx - bayW / 2, 0.14 + g * 0.57, zf + 0.03], 0, 0, 1, mul(shutC, 0.6));
    }
    // small fascia + vertical blade sign
    box(A, 0, 2.62, zf, 1, 0, 0, 1, w - 0.24, 0.5, 0.12, signC);
    if (hasBlade && H > 5.2) {
      const bh = Math.min(3.6, H - 4.2);
      box(A, xb - 0.16, 3.45, zf + 0.42, 0, 1, 1, 0, 0.55, bh, 0.12, signC);
    }

    // upper floors: one window each + optional shutters/AC/side/back
    for (let f = 1; f < fl; f++) {
      const y0 = f * F + 0.95;
      const gw = Math.min(1.1, (w - 1.0) * 0.62), gh = 1.4;
      q(A, [-gw / 2, y0, zf + 0.012], [gw / 2, y0, zf + 0.012], [gw / 2, y0 + gh, zf + 0.012], [-gw / 2, y0 + gh, zf + 0.012], 0, 0, 1, gl);
      q(A, [-gw / 2 - 0.1, y0 - 0.09, zf + 0.02], [gw / 2 + 0.1, y0 - 0.09, zf + 0.02], [gw / 2 + 0.1, y0 - 0.02, zf + 0.02], [-gw / 2 - 0.1, y0 - 0.02, zf + 0.02], 0, 0, 1, trimC);
      if (rng() < 0.6)
        for (const s of [-1, 1]) q(A, [s * (gw / 2 + 0.06) - 0.23, y0 - 0.05, zf + 0.05], [s * (gw / 2 + 0.06) + 0.23, y0 - 0.05, zf + 0.05], [s * (gw / 2 + 0.06) + 0.23, y0 + gh + 0.05, zf + 0.05], [s * (gw / 2 + 0.06) - 0.23, y0 + gh + 0.05, zf + 0.05], 0, 0, 1, mul(shutC, 0.92));
      if (rng() < 0.3) box(A, (rng() - 0.5) * (w - 1.4), y0 + gh + 0.15, zf, 1, 0, 0, 1, 0.58, 0.42, 0.24, acC);
      if (rng() < 0.4) {
        const s = rng() < 0.5 ? -1 : 1, cz = (rng() - 0.5) * (d - 4);
        q(A, [s * (xb + 0.012), y0 + 0.1, cz - 0.45], [s * (xb + 0.012), y0 + 0.1, cz + 0.45], [s * (xb + 0.012), y0 + 1.2, cz + 0.45], [s * (xb + 0.012), y0 + 1.2, cz - 0.45], s, 0, 0, gl);
      }
      if (rng() < 0.8)
        q(A, [-0.6, y0 + 0.15, zb - 0.012], [0.6, y0 + 0.15, zb - 0.012], [0.6, y0 + 1.15, zb - 0.012], [-0.6, y0 + 1.15, zb - 0.012], 0, 0, -1, gl);
    }

    // balcony rails on most upper floors
    const balSlots = [];
    for (let f = 1; f < fl; f++) {
      if (rng() >= 0.5) continue;
      const y0 = f * F, rw = w - 0.06;
      box(A, 0, y0 - 0.05, zf, 1, 0, 0, 1, rw, 0.11, 0.72, P.conc);
      for (const ry of [0.5, 0.8])
        q(A, [-rw / 2, y0 + ry, zf + 0.68], [rw / 2, y0 + ry, zf + 0.68], [rw / 2, y0 + ry + 0.06, zf + 0.68], [-rw / 2, y0 + ry + 0.06, zf + 0.68], 0, 0, 1, P.iron);
      for (let i = 0; i < 2; i++) {
        const cx = -rw / 2 + 0.2 + i * (rw - 0.4);
        q(A, [cx, y0 + 0.1, zf + 0.68], [cx + 0.06, y0 + 0.1, zf + 0.68], [cx + 0.06, y0 + 0.88, zf + 0.68], [cx, y0 + 0.88, zf + 0.68], 0, 0, 1, P.iron);
      }
      for (const s of [-1, 1])
        q(A, [s * rw / 2, y0 + 0.1, zf], [s * rw / 2, y0 + 0.1, zf + 0.7], [s * rw / 2, y0 + 0.88, zf + 0.7], [s * rw / 2, y0 + 0.88, zf], s, 0, 0, mul(P.iron, 1.25));
      balSlots.push({ x: 0, y: y0, z: zf, w: rw, depth: 0.72, n: [0, 0, 1] });
    }

    // pitched metal (tôn) roof: two slopes + gables + ridge cap
    const rise = Math.min(1.35, 0.85 + d * 0.026);
    const yR = H + 0.05, ov = 0.22;
    q(A, [-xb - ov, yR, zb - ov], [xb + ov, yR, zb - ov], [xb + ov, yR + rise, 0], [-xb - ov, yR + rise, 0], 0, 0.92, -0.39, metalC);
    q(A, [-xb - ov, yR, zf + ov], [xb + ov, yR, zf + ov], [xb + ov, yR + rise, 0], [-xb - ov, yR + rise, 0], 0, 0.92, 0.39, mul(metalC, 1.07));
    tri(A, [-xb, H, zb], [-xb, H, zf], [-xb, H + rise, 0], -1, 0, 0, wallD);
    tri(A, [xb, H, zb], [xb, H, zf], [xb, H + rise, 0], 1, 0, 0, mul(wallD, 0.94));
    box(A, 0, yR + rise - 0.02, 0, 1, 0, 0, 1, w + 2 * ov, 0.1, 0.24, mul(metalC, 0.72));
    q(A, [-xb, H + 0.01, zb], [xb, H + 0.01, zb], [xb, H + 0.01, zf], [-xb, H + 0.01, zf], 0, 1, 0, P.conc);
    if (rng() < 0.35) box(A, -xb + 1.0, yR, zb + 1.2, 1, 0, 0, 1, 1.4, rise + 0.7, 1.3, wallD);
    if (hasTank) box(A, xb - 0.9, yR, zb + 1.0, 1, 0, 0, 1, 0.72, 0.78, 0.72, P.tank);

    // grime streaks
    for (let k = 0; k < grime; k++) {
      const cx = (rng() - 0.5) * w * 0.7, y0 = F + 0.95 + ((rng() * Math.max(1, fl - 1)) | 0) * F;
      q(A, [cx - 0.09, y0 - 0.85, zf + 0.02], [cx + 0.09, y0 - 0.85, zf + 0.02], [cx + 0.09, y0 - 0.05, zf + 0.02], [cx - 0.09, y0 - 0.05, zf + 0.02], 0, 0, 1, mul(wallC, 0.74));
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
      geo, group, tris, w, d, floors: fl, h: Math.max(H + rise, gMaxY),
      width: w, depth: d, height: Math.max(H + rise, gMaxY),
      slots: {
        facadeSign: [{ x: 0, y: 2.87, z: zf + 0.09, w: Math.min(w - 0.24, 3.9), h: 0.5, n: [0, 0, 1] },
                     { x: xb - 0.16, y: 4.4, z: zf + 0.42, w: 0.55, h: 2.4, n: [1, 0, 0] }],
        balcony: balSlots,
        pavementFront: [{ x: 0, y: 0, z: zf, w: w + 0.9, depth: 1.6, n: [0, 0, 1] }],
        roof: [{ x: 0, y: yR + rise * 0.55, z: -d * 0.1, w: w * 0.4, d: d * 0.4, n: [0, 0.92, -0.39] }],
        wall: [{ x: xb + 0.03, y: 1.9, z: 0, w: d * 0.4, h: 2.4, n: [1, 0, 0] },
               { x: -xb - 0.03, y: 1.9, z: 0, w: d * 0.4, h: 2.4, n: [-1, 0, 0] }],
      },
    };
  } catch (e) { return null; }
}
