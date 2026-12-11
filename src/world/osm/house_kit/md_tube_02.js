// md_tube_02.js — house template: modern tube house, low-pitch tile-roof variant.
// Flat-ceilinged floors under a 2-slope tile roof (ridge parallel to the street),
// full-width iron balcony rails on (almost) every upper floor, open shopfront
// with awning + sign band, gable-end walls, roof tank / stair bulkhead poking
// through the back slope.
//
// CONTRACT: identical to md_tube_01.js — META {id,family,kind,style,widths,
// depths,floors,floorH,slots}; build(THREE, o={w?,d?,floors?,seed?,ring?,mats?})
// -> { geo, group, slots, tris, w, d, floors, h, width, depth, height } | null;
// never throws; local space origin=centre, FRONT=+z, y up; vertex colours float
// rgb 0..1; collider = footprint AABB inset 0.25, height h (loader-side);
// slots: facadeSign[]/balcony[]/pavementFront[]/roof[]/wall[] always arrays.
export const META = {
  id: 'md_tube_02', family: 'md_tube', kind: 'house',
  style: 'modern tube house: low-pitch tile roof, balcony rails every floor, awning shop',
  widths: [4.0, 6.0], depths: [12, 20], floors: [4, 5], floorH: 3.3,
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

const TILES = [[0.55, 0.28, 0.20], [0.48, 0.30, 0.24], [0.38, 0.38, 0.40], [0.52, 0.34, 0.26], [0.33, 0.34, 0.36]];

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

    const age = 0.80 + rng() * 0.20;
    const wallC = mul(pick(rng, P.walls), age);
    const wallD = mul(wallC, 0.82);
    const trimC = mul(P.trim, 0.94 + rng() * 0.06);
    const shutC = pick(rng, P.shutters);
    const signC = pick(rng, P.signs);
    const doorC = pick(rng, P.doors);
    const acC = pick(rng, P.ac);
    const tileC = mul(pick(rng, TILES), 0.92 + rng() * 0.16);
    const gl = P.glass;
    const openShop = rng() < 0.7;
    const hasAwning = rng() < 0.65;
    const hasSign = rng() < 0.9;
    const grime = rng() < 0.5 ? 2 + ((rng() * 3) | 0) : 0;
    const hasTank = rng() < 0.45;
    const hasBulk = rng() < 0.4;

    const A = acc();
    const t = 0.24, zf = d / 2, zb = -d / 2, xb = w / 2;

    // shell + plinth + floor bands
    box(A, 0, 0, zf - t, 1, 0, 0, 1, w, H, t, wallC);
    box(A, 0, 0, zb + t, 1, 0, 0, -1, w, H, t, wallC);
    box(A, -xb + t, 0, 0, 0, 1, -1, 0, d - 2 * t, H, t, wallC);
    box(A, xb - t, 0, 0, 0, 1, 1, 0, d - 2 * t, H, t, wallC);
    box(A, 0, 0, zf, 1, 0, 0, 1, w + 0.1, 0.24, 0.07, P.plinth);
    box(A, 0, F - 0.20, zf, 1, 0, 0, 1, w + 0.08, 0.15, 0.07, trimC);
    box(A, 0, F - 0.20, zb, 1, 0, 0, -1, w + 0.08, 0.15, 0.07, trimC);

    // ground floor: door right, shop bay left — open glass or roller shutter
    const dx0 = xb - 0.80;
    const bayL = -xb + 0.3, bayR = dx0 - 0.72, bayW = Math.max(0.6, bayR - bayL);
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
    if (hasSign) {
      box(A, 0, 2.62, zf, 1, 0, 0, 1, w - 0.3, 0.6, 0.14, signC);
      box(A, 0, 2.54, zf, 1, 0, 0, 1, w - 0.3, 0.09, 0.17, trimC);
    }
    if (hasAwning) {
      const aw = mul(signC, 1.5);
      q(A, [bayL - 0.1, 2.5, zf + 0.08], [bayR + 0.1, 2.5, zf + 0.08], [bayR + 0.1, 2.18, zf + 1.0], [bayL - 0.1, 2.18, zf + 1.0], 0, 0.30, 0.95, aw);
      q(A, [bayL - 0.1, 2.18, zf + 1.0], [bayR + 0.1, 2.18, zf + 1.0], [bayR + 0.1, 2.0, zf + 1.0], [bayL - 0.1, 2.0, zf + 1.0], 0, 0, 1, mul(aw, 0.8));
    }
    if (rng() < 0.4) {
      const px = xb - 0.55;
      box(A, px, 0, zf + 0.55, 1, 0, 0, 1, 0.32, 0.3, 0.32, [0.45, 0.30, 0.20]);
      box(A, px, 0.28, zf + 0.55, 1, 0, 0, 1, 0.5, 0.45 + rng() * 0.25, 0.5, P.leaf);
    }

    // full-width balcony rail strips on (almost) every upper floor
    const balSlots = [];
    const nB = Math.max(1, Math.round((w - 1.2) / 2.6));
    const bw = w / nB, gw = Math.min(1.15, bw * 0.52), gh = 1.4;
    for (let f = 1; f < fl; f++) {
      const y0 = f * F;
      const onRail = rng() < 0.9;
      // front windows (behind the rail when present)
      for (let i = 0; i < nB; i++) {
        const cx = -xb + (i + 0.5) * bw;
        if (onRail && nB === 1 && i === 0) {   // door glass instead of window
          q(A, [cx - 0.7, y0 + 0.07, zf + 0.012], [cx + 0.7, y0 + 0.07, zf + 0.012], [cx + 0.7, y0 + 2.3, zf + 0.012], [cx - 0.7, y0 + 2.3, zf + 0.012], 0, 0, 1, gl);
          continue;
        }
        q(A, [cx - gw / 2, y0 + 0.95, zf + 0.012], [cx + gw / 2, y0 + 0.95, zf + 0.012], [cx + gw / 2, y0 + 2.35, zf + 0.012], [cx - gw / 2, y0 + 2.35, zf + 0.012], 0, 0, 1, gl);
        const rs = rng();
        if (rs < 0.55) {
          for (const s of [-1, 1]) q(A, [cx + s * (gw / 2 + 0.06) - 0.24, y0 + 0.90, zf + 0.05], [cx + s * (gw / 2 + 0.06) + 0.24, y0 + 0.90, zf + 0.05], [cx + s * (gw / 2 + 0.06) + 0.24, y0 + 2.40, zf + 0.05], [cx + s * (gw / 2 + 0.06) - 0.24, y0 + 2.40, zf + 0.05], 0, 0, 1, mul(shutC, 0.92));
        } else if (rs < 0.8) {
          q(A, [cx - gw / 2 - 0.05, y0 + 0.90, zf + 0.03], [cx + gw / 2 + 0.05, y0 + 0.90, zf + 0.03], [cx + gw / 2 + 0.05, y0 + 2.40, zf + 0.03], [cx - gw / 2 - 0.05, y0 + 2.40, zf + 0.03], 0, 0, 1, P.iron);
        }
      }
      if (rng() < 0.4) {
        const cx = (rng() - 0.5) * (w - 1.4);
        box(A, cx, y0 + 2.55, zf, 1, 0, 0, 1, 0.62, 0.45, 0.26, acC);
      }
      if (rng() < 0.55) {
        for (const s of [-1, 1]) {
          if (rng() < 0.5) continue;
          const x = s * (xb + 0.012), cz = (rng() - 0.5) * (d - 4);
          q(A, [x, y0 + 1.05, cz - 0.45], [x, y0 + 1.05, cz + 0.45], [x, y0 + 2.2, cz + 0.45], [x, y0 + 2.2, cz - 0.45], s, 0, 0, gl);
        }
      }
      if (rng() < 0.85)
        q(A, [-0.6, y0 + 1.1, zb - 0.012], [0.6, y0 + 1.1, zb - 0.012], [0.6, y0 + 2.15, zb - 0.012], [-0.6, y0 + 2.15, zb - 0.012], 0, 0, -1, gl);
      if (!onRail) continue;
      const rw = w - 0.2;
      box(A, 0, y0 - 0.06, zf, 1, 0, 0, 1, rw, 0.13, 0.8, P.conc);
      for (const ry of [0.5, 0.82])
        q(A, [-rw / 2, y0 + ry, zf + 0.76], [rw / 2, y0 + ry, zf + 0.76], [rw / 2, y0 + ry + 0.07, zf + 0.76], [-rw / 2, y0 + ry + 0.07, zf + 0.76], 0, 0, 1, P.iron);
      const nb = Math.max(3, Math.round(rw / 0.9));
      for (let i = 0; i <= nb; i++) {
        const cx = -rw / 2 + 0.08 + i * ((rw - 0.16) / nb);
        q(A, [cx, y0 + 0.1, zf + 0.76], [cx + 0.06, y0 + 0.1, zf + 0.76], [cx + 0.06, y0 + 0.9, zf + 0.76], [cx, y0 + 0.9, zf + 0.76], 0, 0, 1, P.iron);
      }
      balSlots.push({ x: 0, y: y0, z: zf, w: rw, depth: 0.8, n: [0, 0, 1] });
    }

    // low-pitch tile roof: ridge along x, 2 slopes + 2 gable triangles + ridge cap
    const rise = Math.min(1.7, 0.95 + d * 0.045);
    const yR = H + 0.06;
    const ov = 0.28;
    q(A, [-xb - ov, yR, zb - ov], [xb + ov, yR, zb - ov], [xb + ov, yR + rise, 0], [-xb - ov, yR + rise, 0], 0, 0.92, -0.39, tileC);
    q(A, [-xb - ov, yR, zf + ov], [xb + ov, yR, zf + ov], [xb + ov, yR + rise, 0], [-xb - ov, yR + rise, 0], 0, 0.92, 0.39, mul(tileC, 1.06));
    tri(A, [xb, yR, zb], [xb, yR, zf], [xb, yR + rise, 0], 1, 0, 0, wallD);
    tri(A, [-xb, yR, zb], [-xb, yR, zf], [-xb, yR + rise, 0], -1, 0, 0, wallD);
    box(A, 0, yR + rise - 0.02, 0, 1, 0, 0, 1, w + 2 * ov, 0.12, 0.26, mul(tileC, 0.72));
    if (hasBulk) {
      const jx = -xb + 1.2, jz = zb + 1.35;
      box(A, jx, yR, jz, 1, 0, 0, 1, 1.7, rise + 0.9, 1.9, P.conc);
      box(A, jx, yR + rise + 0.9, jz, 1, 0, 0, 1, 1.9, 0.12, 2.1, mul(P.conc, 0.9));
    }
    if (hasTank) box(A, xb - 0.95, yR, zb + 1.0, 1, 0, 0, 1, 0.78, 0.82, 0.78, P.tank);

    // grime streaks under front windows (age)
    for (let k = 0; k < grime; k++) {
      const cx = (rng() - 0.5) * w * 0.8, y0 = F + 0.95 + ((rng() * Math.max(1, fl - 1)) | 0) * F;
      q(A, [cx - 0.1, y0 - 0.9, zf + 0.02], [cx + 0.1, y0 - 0.9, zf + 0.02], [cx + 0.1, y0 - 0.05, zf + 0.02], [cx - 0.1, y0 - 0.05, zf + 0.02], 0, 0, 1, mul(wallC, 0.72));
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
    const hR = H + rise;
    return {
      geo, group, tris, w, d, floors: fl, h: Math.max(hR, gMaxY),
      width: w, depth: d, height: Math.max(hR, gMaxY),
      slots: {
        facadeSign: [{ x: 0, y: 2.92, z: zf + 0.1, w: Math.min(w - 0.3, 4.8), h: 0.6, n: [0, 0, 1] }],
        balcony: balSlots,
        pavementFront: [{ x: 0, y: 0, z: zf, w: w + 1.0, depth: 1.8, n: [0, 0, 1] }],
        roof: [{ x: -w * 0.22, y: yR + rise * 0.6, z: -d * 0.12, w: w * 0.4, d: d * 0.22, n: [0, 0.92, -0.39] }],
        wall: [{ x: xb + 0.03, y: 1.9, z: 0, w: d * 0.4, h: 2.4, n: [1, 0, 0] },
               { x: -xb - 0.03, y: 1.9, z: 0, w: d * 0.4, h: 2.4, n: [-1, 0, 0] }],
      },
    };
  } catch (e) { return null; }
}
