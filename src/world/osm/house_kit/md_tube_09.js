// md_tube_09.js — house template: weathered terrace tube house (4.0–6.0 m).
// 3–5 floors of tired painted concrete: repaint patches, long stains, an
// occasionally boarded window; shop ground floor with awning; flat ROOF TERRACE
// with tall parapet, timber pergola and drying laundry.
//
// CONTRACT: identical to md_tube_01.js — META {id,family,kind,style,widths,
// depths,floors,floorH,slots}; build(THREE, o={w?,d?,floors?,seed?,ring?,mats?})
// -> { geo, group, slots, tris, w, d, floors, h, width, depth, height } | null;
// never throws; local space origin=centre, FRONT=+z, y up; vertex colours float
// rgb 0..1; collider = footprint AABB inset 0.25, height h (loader-side);
// slots: facadeSign[]/balcony[]/pavementFront[]/roof[]/wall[] always arrays.
export const META = {
  id: 'md_tube_09', family: 'md_tube', kind: 'house',
  style: 'weathered terrace tube: repaint patches, boarded window, roof-terrace pergola',
  widths: [4.0, 6.0], depths: [12, 20], floors: [3, 5], floorH: 3.3,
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

    const age = 0.70 + rng() * 0.25;           // heavy weathering
    const wallC = mul(pick(rng, P.walls), age);
    const wallD = mul(wallC, 0.82);
    const stainC = mul(wallC, 0.66);
    const trimC = mul(P.trim, 0.9);
    const shutC = pick(rng, P.shutters);
    const signC = mul(pick(rng, P.signs), 0.88);
    const doorC = pick(rng, P.doors);
    const plyC = mul(doorC, 0.8);
    const acC = pick(rng, P.ac);
    const gl = P.glass;
    const openShop = rng() < 0.6;
    const hasAwning = rng() < 0.45;
    const hasPerg = rng() < 0.85;
    const nPatch = 2 + ((rng() * 3) | 0);
    const grime = 4 + ((rng() * 4) | 0);

    const A = acc();
    const t = 0.24, zf = d / 2, zb = -d / 2, xb = w / 2;

    // shell + plinth + band
    box(A, 0, 0, zf - t, 1, 0, 0, 1, w, H, t, wallC);
    box(A, 0, 0, zb + t, 1, 0, 0, -1, w, H, t, wallC);
    box(A, -xb + t, 0, 0, 0, 1, -1, 0, d - 2 * t, H, t, wallC);
    box(A, xb - t, 0, 0, 0, 1, 1, 0, d - 2 * t, H, t, wallC);
    box(A, 0, 0, zf, 1, 0, 0, 1, w + 0.1, 0.24, 0.07, P.plinth);
    box(A, 0, F - 0.20, zf, 1, 0, 0, 1, w + 0.07, 0.14, 0.06, trimC);

    // ground floor: door + bay (glass or roller) + faded sign (+ awning)
    const dx0 = -xb + 0.95;
    const bayL = dx0 + 0.75, bayR = xb - 0.3, bayW = Math.max(0.9, bayR - bayL);
    const bcx = (bayL + bayR) / 2;
    box(A, dx0, 0, zf, 1, 0, 0, 1, 0.95, 2.1, 0.07, doorC);
    q(A, [dx0 - 0.45, 2.15, zf + 0.012], [dx0 + 0.45, 2.15, zf + 0.012], [dx0 + 0.45, 2.45, zf + 0.012], [dx0 - 0.45, 2.45, zf + 0.012], 0, 0, 1, gl);
    if (openShop) {
      q(A, [bcx - bayW / 2, 0.22, zf + 0.012], [bcx + bayW / 2, 0.22, zf + 0.012], [bcx + bayW / 2, 2.35, zf + 0.012], [bcx - bayW / 2, 2.35, zf + 0.012], 0, 0, 1, gl);
      box(A, bcx, 2.35, zf, 1, 0, 0, 1, bayW + 0.16, 0.14, 0.1, mul(doorC, 1.2));
      box(A, bcx, 0, zf, 1, 0, 0, 1, bayW + 0.16, 0.22, 0.13, P.conc);
    } else {
      q(A, [bcx - bayW / 2, 0.08, zf + 0.02], [bcx + bayW / 2, 0.08, zf + 0.02], [bcx + bayW / 2, 2.4, zf + 0.02], [bcx - bayW / 2, 2.4, zf + 0.02], 0, 0, 1, mul(shutC, 0.85));
      for (let g = 1; g <= 3; g++) q(A, [bcx - bayW / 2, 0.08 + g * 0.57, zf + 0.03], [bcx + bayW / 2, 0.08 + g * 0.57, zf + 0.03], [bcx + bayW / 2, 0.13 + g * 0.57, zf + 0.03], [bcx - bayW / 2, 0.13 + g * 0.57, zf + 0.03], 0, 0, 1, mul(shutC, 0.58));
    }
    box(A, 0, 2.6, zf, 1, 0, 0, 1, w - 0.3, 0.5, 0.12, signC);
    if (hasAwning) {
      q(A, [dx0 - 0.7, 2.4, zf + 0.06], [bayR + 0.1, 2.4, zf + 0.06], [bayR + 0.1, 2.12, zf + 0.85], [dx0 - 0.7, 2.12, zf + 0.85], 0, 0.3, 0.95, mul(signC, 1.35));
      q(A, [dx0 - 0.7, 2.12, zf + 0.85], [bayR + 0.1, 2.12, zf + 0.85], [bayR + 0.1, 1.98, zf + 0.85], [dx0 - 0.7, 1.98, zf + 0.85], 0, 0, 1, mul(signC, 1.05));
    }

    // upper floors: windows, one may be boarded; AC; side/back
    const nB = Math.max(1, Math.round((w - 1.2) / 2.4));
    const bw = w / nB, gw = Math.min(1.15, bw * 0.55), gh = 1.35;
    const boardF = 1 + ((rng() * Math.max(1, fl - 1)) | 0), boardI = (rng() * nB) | 0;
    for (let f = 1; f < fl; f++) {
      const y0 = f * F + 0.95;
      for (let i = 0; i < nB; i++) {
        const cx = -xb + (i + 0.5) * bw;
        q(A, [cx - gw / 2, y0, zf + 0.012], [cx + gw / 2, y0, zf + 0.012], [cx + gw / 2, y0 + gh, zf + 0.012], [cx - gw / 2, y0 + gh, zf + 0.012], 0, 0, 1, gl);
        const boarded = f === boardF && i === boardI && rng() < 0.75;
        if (boarded) {
          q(A, [cx - gw / 2 - 0.06, y0 - 0.06, zf + 0.05], [cx + gw / 2 + 0.06, y0 - 0.06, zf + 0.05], [cx + gw / 2 + 0.06, y0 + gh + 0.06, zf + 0.05], [cx - gw / 2 - 0.06, y0 + gh + 0.06, zf + 0.05], 0, 0, 1, plyC);
          q(A, [cx - gw / 2 - 0.06, y0 + gh * 0.5 - 0.04, zf + 0.06], [cx + gw / 2 + 0.06, y0 + gh * 0.5 - 0.04, zf + 0.06], [cx + gw / 2 + 0.06, y0 + gh * 0.5 + 0.04, zf + 0.06], [cx - gw / 2 - 0.06, y0 + gh * 0.5 + 0.04, zf + 0.06], 0, 0, 1, mul(plyC, 0.7));
        } else if (rng() < 0.5) {
          for (const s of [-1, 1]) q(A, [cx + s * (gw / 2 + 0.06) - 0.23, y0 - 0.05, zf + 0.05], [cx + s * (gw / 2 + 0.06) + 0.23, y0 - 0.05, zf + 0.05], [cx + s * (gw / 2 + 0.06) + 0.23, y0 + gh + 0.05, zf + 0.05], [cx + s * (gw / 2 + 0.06) - 0.23, y0 + gh + 0.05, zf + 0.05], 0, 0, 1, mul(shutC, 0.88));
        }
        q(A, [cx - gw / 2 - 0.1, y0 - 0.09, zf + 0.02], [cx + gw / 2 + 0.1, y0 - 0.09, zf + 0.02], [cx + gw / 2 + 0.1, y0 - 0.02, zf + 0.02], [cx - gw / 2 - 0.1, y0 - 0.02, zf + 0.02], 0, 0, 1, wallD);
      }
      if (rng() < 0.4) box(A, (rng() - 0.5) * (w - 1.5), y0 + gh + 0.15, zf, 1, 0, 0, 1, 0.6, 0.44, 0.25, acC);
      if (rng() < 0.45) {
        const s = rng() < 0.5 ? -1 : 1, cz = (rng() - 0.5) * (d - 4);
        q(A, [s * (xb + 0.012), y0 + 0.1, cz - 0.45], [s * (xb + 0.012), y0 + 0.1, cz + 0.45], [s * (xb + 0.012), y0 + 1.15, cz + 0.45], [s * (xb + 0.012), y0 + 1.15, cz - 0.45], s, 0, 0, gl);
      }
      if (rng() < 0.8)
        q(A, [-0.6, y0 + 0.15, zb - 0.012], [0.6, y0 + 0.15, zb - 0.012], [0.6, y0 + 1.15, zb - 0.012], [-0.6, y0 + 1.15, zb - 0.012], 0, 0, -1, gl);
    }

    // roof terrace: tall parapet + timber pergola + laundry
    q(A, [-xb, H + 0.01, zb], [xb, H + 0.01, zb], [xb, H + 0.01, zf], [-xb, H + 0.01, zf], 0, 1, 0, mul(P.conc, 0.9));
    box(A, 0, H, zf - 0.08, 1, 0, 0, 1, w, 0.9, 0.16, wallD);
    box(A, 0, H, zb + 0.08, 1, 0, 0, -1, w, 0.9, 0.16, wallD);
    box(A, xb - 0.08, H, 0, 0, 1, 1, 0, d - 0.32, 0.9, 0.16, wallD);
    box(A, -xb + 0.08, H, 0, 0, 1, -1, 0, d - 0.32, 0.9, 0.16, wallD);
    if (hasPerg) {
      const pw = Math.min(w - 1.6, 3.0), pd = Math.min(d - 4, 4.0), pz = -d * 0.05;
      const woodC = [0.42, 0.30, 0.20];
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        box(A, sx * (pw / 2 - 0.04), H + 0.9, pz + sz * (pd / 2 - 0.04), 1, 0, 0, 1, 0.08, 1.7, 0.08, woodC);
      for (const sz of [-1, 1])
        box(A, 0, H + 2.55, pz + sz * (pd / 2 - 0.04), 1, 0, 0, 1, pw, 0.08, 0.1, woodC);
      if (rng() < 0.6) {
        const lc = [P.leaf, doorC, signC, P.trim][(rng() * 4) | 0];
        for (let k = 0; k < 2; k++) {
          const lx = -pw / 2 + 0.5 + k * (pw - 1.0);
          q(A, [lx - 0.32, H + 1.5, pz + pd / 2 - 0.06], [lx + 0.32, H + 1.5, pz + pd / 2 - 0.06], [lx + 0.32, H + 2.45, pz + pd / 2 - 0.06], [lx - 0.32, H + 2.45, pz + pd / 2 - 0.06], 0, 0, 1, mul(lc, 1.1));
        }
      }
    }

    // repaint patches + long stain streaks (front + one side)
    for (let k = 0; k < nPatch; k++) {
      const cx = (rng() - 0.5) * (w - 1.2), yb = F + 0.4 + rng() * Math.max(1, H - F - 2);
      const pc = mul(pick(rng, P.walls), 0.85 + rng() * 0.15);
      q(A, [cx - 0.4, yb, zf + 0.015], [cx + 0.4, yb, zf + 0.015], [cx + 0.4, yb + 1.2, zf + 0.015], [cx - 0.4, yb + 1.2, zf + 0.015], 0, 0, 1, pc);
    }
    for (let k = 0; k < grime; k++) {
      const cx = (rng() - 0.5) * w * 0.85;
      const yb = 0.5 + rng() * Math.max(1, H - 2.5), sh = 0.9 + rng() * 1.3;
      q(A, [cx - 0.12, yb, zf + 0.02], [cx + 0.12, yb, zf + 0.02], [cx + 0.12, yb + sh, zf + 0.02], [cx - 0.12, yb + sh, zf + 0.02], 0, 0, 1, mul(stainC, 0.9 + rng() * 0.2));
      if (rng() < 0.35) {
        const s = rng() < 0.5 ? -1 : 1, cz = (rng() - 0.5) * (d - 3);
        q(A, [s * (xb + 0.02), yb, cz - 0.12], [s * (xb + 0.02), yb, cz + 0.12], [s * (xb + 0.02), yb + sh, cz + 0.12], [s * (xb + 0.02), yb + sh, cz - 0.12], s, 0, 0, mul(stainC, 0.9 + rng() * 0.2));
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
      geo, group, tris, w, d, floors: fl, h: Math.max(H + 0.9, gMaxY),
      width: w, depth: d, height: Math.max(H + 0.9 + (hasPerg ? 1.78 : 0), gMaxY),
      slots: {
        facadeSign: [{ x: 0, y: 2.85, z: zf + 0.09, w: Math.min(w - 0.3, 5.2), h: 0.5, n: [0, 0, 1] }],
        balcony: [],
        pavementFront: [{ x: 0, y: 0, z: zf, w: w + 1.0, depth: 1.7, n: [0, 0, 1] }],
        roof: [{ x: 0, y: H + 0.92, z: -d * 0.05, w: Math.min(w - 1.6, 3.0), d: Math.min(d - 4, 4.0), n: [0, 1, 0] }],
        wall: [{ x: xb + 0.03, y: 1.9, z: 0, w: d * 0.4, h: 2.4, n: [1, 0, 0] },
               { x: -xb - 0.03, y: 1.9, z: 0, w: d * 0.4, h: 2.4, n: [-1, 0, 0] }],
      },
    };
  } catch (e) { return null; }
}
