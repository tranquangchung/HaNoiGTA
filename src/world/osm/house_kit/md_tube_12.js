// md_tube_12.js — house template: glass stair-tower tube house (4.2–6.0 m).
// The left ~1 m strip of the facade is a full-height glazed slot (the stair
// tower): per-floor glass panels with floor-line mullions and dark steel frame;
// the rest is a normal tube front — shop with cantilever canopy + sign band,
// upper windows with optional French balcony; flat roof with parapet and
// optional bulkhead / tank / tilted solar array.
//
// CONTRACT: identical to md_tube_01.js — META {id,family,kind,style,widths,
// depths,floors,floorH,slots}; build(THREE, o={w?,d?,floors?,seed?,ring?,mats?})
// -> { geo, group, slots, tris, w, d, floors, h, width, depth, height } | null;
// never throws; local space origin=centre, FRONT=+z, y up; collider = footprint
// AABB inset 0.25, height h (loader-side); slots always arrays.
export const META = {
  id: 'md_tube_12', family: 'md_tube', kind: 'house',
  style: 'glass stair-tower tube: full-height glazed slot at left edge, cantilever canopy, flat roof + solar',
  widths: [4.2, 6.0], depths: [12, 20], floors: [4, 6], floorH: 3.3,
  slots: ['facadeSign', 'balcony', 'pavementFront', 'roof', 'wall'],
};
// ---------------- palette (kit.js float convention) ----------------
const P = {
  walls: [[0.86, 0.85, 0.80], [0.80, 0.84, 0.86], [0.88, 0.84, 0.72], [0.76, 0.80, 0.74], [0.86, 0.78, 0.76], [0.74, 0.76, 0.78]],
  shutters: [[0.26, 0.30, 0.34], [0.20, 0.30, 0.42], [0.24, 0.38, 0.28], [0.40, 0.28, 0.20], [0.48, 0.50, 0.52]],
  signs: [[0.10, 0.30, 0.22], [0.40, 0.10, 0.10], [0.12, 0.20, 0.40], [0.46, 0.32, 0.08], [0.18, 0.14, 0.28]],
  doors: [[0.18, 0.22, 0.26], [0.30, 0.20, 0.12], [0.14, 0.26, 0.22]],
  glass: [0.15, 0.21, 0.27], trim: [0.88, 0.87, 0.83], conc: [0.60, 0.58, 0.54],
  plinth: [0.38, 0.38, 0.36], iron: [0.20, 0.21, 0.23], leaf: [0.20, 0.38, 0.18],
  ac: [[0.78, 0.79, 0.80], [0.68, 0.70, 0.72]], tank: [0.82, 0.83, 0.85],
  solar: [0.10, 0.14, 0.24],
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
    const F = M.floorH, H = fl * F;

    const age = 0.84 + rng() * 0.16;
    const wallC = mul(pick(rng, P.walls), age);
    const wallD = mul(wallC, 0.84);
    const trimC = mul(P.trim, 0.94 + rng() * 0.06);
    const shutC = pick(rng, P.shutters);
    const signC = pick(rng, P.signs);
    const doorC = pick(rng, P.doors);
    const acC = pick(rng, P.ac);
    const gl = P.glass;
    const openShop = rng() < 0.6;
    const hasBal = rng() < 0.5;
    const hasSolar = rng() < 0.5;
    const hasTank = rng() < 0.45;
    const hasBulk = rng() < 0.35;

    const A = acc();
    const t = 0.24, zf = d / 2, zb = -d / 2, xb = w / 2;
    const tw = 1.05;                       // stair-tower glazed slot width (left edge)
    const fw = w - tw, cx0 = tw / 2;       // front wall span [−xb+tw, xb]

    // shell (front wall only right of the tower slot)
    box(A, cx0, 0, zf - t, 1, 0, 0, 1, fw, H, t, wallC);
    box(A, 0, 0, zb + t, 1, 0, 0, -1, w, H, t, wallC);
    box(A, -xb + t, 0, 0, 0, 1, -1, 0, d, H, t, wallC);
    box(A, xb - t, 0, 0, 0, 1, 1, 0, d, H, t, wallC);

    // stair tower: plinth, per-floor glass, floor-line mullions, steel frame, cap
    box(A, -xb + tw / 2, 0, zf, 1, 0, 0, 1, tw, 0.22, 0.1, P.plinth);
    for (let f = 0; f < fl; f++) {
      q(A, [-xb + 0.14, f * F + 0.22, zf + 0.02], [-xb + tw - 0.14, f * F + 0.22, zf + 0.02],
        [-xb + tw - 0.14, f * F + F - 0.28, zf + 0.02], [-xb + 0.14, f * F + F - 0.28, zf + 0.02], 0, 0, 1, gl);
    }
    for (let f = 1; f < fl; f++)
      q(A, [-xb + 0.06, f * F - 0.24, zf + 0.035], [-xb + tw - 0.06, f * F - 0.24, zf + 0.035],
        [-xb + tw - 0.06, f * F + 0.24, zf + 0.035], [-xb + 0.06, f * F + 0.24, zf + 0.035], 0, 0, 1, P.iron);
    box(A, -xb + 0.06, 0, zf, 1, 0, 0, 1, 0.12, H, 0.12, P.iron);
    box(A, -xb + tw - 0.06, 0, zf, 1, 0, 0, 1, 0.12, H, 0.12, P.iron);
    box(A, -xb + tw / 2, H, zf, 1, 0, 0, 1, tw + 0.08, 0.14, 0.16, P.iron);

    // ground floor: shop door at the right end + showcase bay (or roller),
    // sign band under a cantilever canopy
    const dx0 = xb - 0.85;
    const bayL = -xb + tw + 0.3, bayR = dx0 - 0.72, bayW = Math.max(1.0, bayR - bayL);
    const bcx = (bayL + bayR) / 2;
    box(A, dx0, 0, zf + 0.02, 1, 0, 0, 1, 1.0, 2.15, 0.07, doorC);
    q(A, [dx0 - 0.5, 2.2, zf + 0.09], [dx0 + 0.5, 2.2, zf + 0.09], [dx0 + 0.5, 2.55, zf + 0.09],
      [dx0 - 0.5, 2.55, zf + 0.09], 0, 0, 1, gl);
    if (openShop) {
      q(A, [bcx - bayW / 2, 0.45, zf + 0.07], [bcx + bayW / 2, 0.45, zf + 0.07], [bcx + bayW / 2, 2.38, zf + 0.07],
        [bcx - bayW / 2, 2.38, zf + 0.07], 0, 0, 1, gl);
      box(A, bcx, 2.38, zf + 0.02, 1, 0, 0, 1, bayW + 0.2, 0.16, 0.12, mul(doorC, 1.25));
      box(A, bcx, 0.28, zf + 0.02, 1, 0, 0, 1, bayW + 0.2, 0.17, 0.16, P.conc);
    } else {
      q(A, [bcx - bayW / 2, 0.45, zf + 0.08], [bcx + bayW / 2, 0.45, zf + 0.08], [bcx + bayW / 2, 2.42, zf + 0.08],
        [bcx - bayW / 2, 2.42, zf + 0.08], 0, 0, 1, mul(shutC, 0.9));
      for (let g = 1; g <= 3; g++) q(A, [bcx - bayW / 2, 0.45 + g * 0.6, zf + 0.09], [bcx + bayW / 2, 0.45 + g * 0.6, zf + 0.09],
        [bcx + bayW / 2, 0.5 + g * 0.6, zf + 0.09], [bcx - bayW / 2, 0.5 + g * 0.6, zf + 0.09], 0, 0, 1, mul(shutC, 0.6));
    }
    box(A, cx0, 2.62, zf + 0.02, 1, 0, 0, 1, fw - 0.3, 0.6, 0.14, signC);
    box(A, cx0, 2.54, zf + 0.02, 1, 0, 0, 1, fw - 0.3, 0.09, 0.17, trimC);
    box(A, cx0, 3.3, zf, 1, 0, 0, 1, fw - 0.1, 0.1, 0.95, P.iron);   // cantilever canopy

    // upper front windows (floors 1..fl−1), inset 0.45 m from the wall edges
    const ispan = Math.max(1.2, fw - 0.9);
    const nB = Math.max(1, Math.round(ispan / 2.6));
    const bw = ispan / nB, gw = Math.min(1.2, bw * 0.55), gh = 1.4;
    const balSlots = [];
    for (let f = 1; f <= fl - 1; f++) {
      const y0 = f * F + 0.95;
      for (let i = 0; i < nB; i++) {
        const cx = (-xb + tw) + 0.45 + (i + 0.5) * bw;
        q(A, [cx - gw / 2, y0, zf + 0.012], [cx + gw / 2, y0, zf + 0.012], [cx + gw / 2, y0 + gh, zf + 0.012],
          [cx - gw / 2, y0 + gh, zf + 0.012], 0, 0, 1, gl);
        if (rng() < 0.55) {
          for (const s of [-1, 1]) q(A, [cx + s * (gw / 2 + 0.05) - 0.2, y0 - 0.05, zf + 0.05], [cx + s * (gw / 2 + 0.05) + 0.2, y0 - 0.05, zf + 0.05],
            [cx + s * (gw / 2 + 0.05) + 0.2, y0 + gh + 0.05, zf + 0.05], [cx + s * (gw / 2 + 0.05) - 0.2, y0 + gh + 0.05, zf + 0.05], 0, 0, 1, mul(shutC, 0.92));
        }
        q(A, [cx - gw / 2 - 0.1, y0 - 0.09, zf + 0.02], [cx + gw / 2 + 0.1, y0 - 0.09, zf + 0.02],
          [cx + gw / 2 + 0.1, y0 - 0.02, zf + 0.02], [cx - gw / 2 - 0.1, y0 - 0.02, zf + 0.02], 0, 0, 1, trimC);
        if (hasBal && f === 1 && i === 0) {           // French balcony on one window
          const bwid = gw + 0.8;
          box(A, cx, F - 0.06, zf, 1, 0, 0, 1, bwid, 0.12, 0.62, P.conc);
          q(A, [cx - bwid / 2, F + 0.86, zf + 0.58], [cx + bwid / 2, F + 0.86, zf + 0.58],
            [cx + bwid / 2, F + 0.92, zf + 0.58], [cx - bwid / 2, F + 0.92, zf + 0.58], 0, 0, 1, P.iron);
          q(A, [cx - bwid / 2, F + 0.46, zf + 0.58], [cx + bwid / 2, F + 0.46, zf + 0.58],
            [cx + bwid / 2, F + 0.51, zf + 0.58], [cx - bwid / 2, F + 0.51, zf + 0.58], 0, 0, 1, P.iron);
          for (const px of [cx - bwid / 2 + 0.1, cx, cx + bwid / 2 - 0.1])
            q(A, [px - 0.03, F, zf + 0.58], [px + 0.03, F, zf + 0.58], [px + 0.03, F + 0.9, zf + 0.58],
              [px - 0.03, F + 0.9, zf + 0.58], 0, 0, 1, P.iron);
          balSlots.push({ x: cx, y: F, z: zf + 0.3, w: bwid, depth: 0.62, n: [0, 0, 1] });
        }
      }
    }
    // tower landing lights on the left wall + sides/back windows + AC
    for (let f = 1; f <= fl - 1; f++) {
      const y0 = f * F + 0.95;
      if (rng() < 0.4) {
        const cz = (rng() - 0.5) * (d - 5);
        q(A, [-xb - 0.012, y0 + 0.15, cz - 0.25], [-xb - 0.012, y0 + 0.15, cz + 0.25], [-xb - 0.012, y0 + 0.95, cz + 0.25],
          [-xb - 0.012, y0 + 0.95, cz - 0.25], -1, 0, 0, gl);
      }
      if (rng() < 0.4) {
        const cz = (rng() - 0.5) * (d - 4);
        q(A, [xb + 0.012, y0 + 0.1, cz - 0.45], [xb + 0.012, y0 + 0.1, cz + 0.45], [xb + 0.012, y0 + 1.2, cz + 0.45],
          [xb + 0.012, y0 + 1.2, cz - 0.45], 1, 0, 0, gl);
        if (rng() < 0.5) box(A, xb, y0 + 1.45, cz, 0, 1, 1, 0, 0.62, 0.45, 0.26, acC);
      }
      if (rng() < 0.75)
        q(A, [-0.7, y0 + 0.15, zb - 0.012], [0.7, y0 + 0.15, zb - 0.012], [0.7, y0 + 1.2, zb - 0.012],
          [-0.7, y0 + 1.2, zb - 0.012], 0, 0, -1, gl);
    }

    // flat roof: slab + parapet + optional bulkhead / tank / solar array
    q(A, [-xb, H + 0.01, zb], [xb, H + 0.01, zb], [xb, H + 0.01, zf], [-xb, H + 0.01, zf], 0, 1, 0, P.conc);
    box(A, 0, H, zf - 0.08, 1, 0, 0, 1, w, 0.45, 0.16, wallD);
    box(A, 0, H, zb + 0.08, 1, 0, 0, -1, w, 0.45, 0.16, wallD);
    box(A, -xb + 0.08, H, 0, 0, 1, -1, 0, d, 0.45, 0.16, wallD);
    box(A, xb - 0.08, H, 0, 0, 1, 1, 0, d, 0.45, 0.16, wallD);
    if (hasBulk) box(A, xb - 1.15, H, zb + 1.05, 1, 0, 0, 1, 1.7, 1.6, 1.4, wallD);
    if (hasTank) box(A, xb - 0.75, H + 0.03, zf - 1.5, 1, 0, 0, 1, 0.78, 0.82, 0.78, P.tank);
    if (hasSolar) {
      for (let i = 0; i < 4; i++) {
        const sx = -w / 2 + 0.4 + (i % 2) * 1.3, sz = zb + 1.6 + ((i / 2) | 0) * 0.9;
        q(A, [sx, H + 0.18, sz], [sx + 1.1, H + 0.18, sz], [sx + 1.1, H + 0.55, sz - 0.7],
          [sx, H + 0.55, sz - 0.7], 0, 0.884, 0.467, P.solar);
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
        facadeSign: [{ x: cx0, y: 2.92, z: zf + 0.17, w: Math.max(1.5, fw - 0.5), h: 0.6, n: [0, 0, 1] }],
        balcony: balSlots,
        pavementFront: [{ x: cx0, y: 0, z: zf, w: fw + 0.6, depth: 1.8, n: [0, 0, 1] },
                        { x: xb, y: 0, z: 0, w: 1.8, depth: d, n: [1, 0, 0] }],
        roof: [{ x: 0.3, y: H + 0.02, z: -d * 0.05, w: w * 0.5, d: d * 0.4, n: [0, 1, 0] }],
        wall: [{ x: -xb - 0.03, y: 1.9, z: 0, w: d * 0.4, h: 2.4, n: [-1, 0, 0] },
               { x: xb + 0.03, y: 1.9, z: -d * 0.15, w: d * 0.35, h: 2.4, n: [1, 0, 0] }],
      },
    };
  } catch (e) { return null; }
}