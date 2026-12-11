// md_tube_08.js — house template: glass-front shophouse tower (4.5–6.5 m).
// Double-height glazed ground floor with mullions + full-width fascia, a slim
// balcony strip on EVERY upper floor, glass-only windows behind, rooftop sign
// frame over a low parapet. Very "new-money" Hanoi shophouse look.
//
// CONTRACT: identical to md_tube_01.js — META {id,family,kind,style,widths,
// depths,floors,floorH,slots}; build(THREE, o={w?,d?,floors?,seed?,ring?,mats?})
// -> { geo, group, slots, tris, w, d, floors, h, width, depth, height } | null;
// never throws; local space origin=centre, FRONT=+z, y up; vertex colours float
// rgb 0..1; collider = footprint AABB inset 0.25, height h (loader-side);
// slots: facadeSign[]/balcony[]/pavementFront[]/roof[]/wall[] always arrays.
export const META = {
  id: 'md_tube_08', family: 'md_tube', kind: 'house',
  style: 'glass shophouse tower: glazed ground floor, balcony strip every floor, roof sign frame',
  widths: [4.5, 6.5], depths: [12, 18], floors: [5, 7], floorH: 3.3,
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

    const age = 0.9 + rng() * 0.1;             // new build, bright
    const wallC = mul(pick(rng, P.walls), age);
    const wallD = mul(wallC, 0.86);
    const trimC = [0.82, 0.83, 0.85];          // aluminium
    const frameC = [0.18, 0.19, 0.21];         // dark window frames
    const signC = pick(rng, P.signs);
    const gl = [0.20, 0.27, 0.33];             // bluer, cleaner glass
    const hasFrame = rng() < 0.6;

    const A = acc();
    const t = 0.24, zf = d / 2, zb = -d / 2, xb = w / 2;

    // shell + dark plinth
    box(A, 0, 0, zf - t, 1, 0, 0, 1, w, H, t, wallC);
    box(A, 0, 0, zb + t, 1, 0, 0, -1, w, H, t, wallC);
    box(A, -xb + t, 0, 0, 0, 1, -1, 0, d - 2 * t, H, t, wallC);
    box(A, xb - t, 0, 0, 0, 1, 1, 0, d - 2 * t, H, t, wallC);
    box(A, 0, 0, zf, 1, 0, 0, 1, w + 0.08, 0.18, 0.06, [0.30, 0.30, 0.32]);

    // double-height glazed ground floor: 3 panels + 2 mullions + door + fascia
    const gw = w - 0.7, gx = -0.15;            // glass band slightly left of centre
    q(A, [gx - gw / 2, 0.18, zf + 0.012], [gx + gw / 2, 0.18, zf + 0.012], [gx + gw / 2, 2.72, zf + 0.012], [gx - gw / 2, 2.72, zf + 0.012], 0, 0, 1, gl);
    for (const mx of [gx - gw / 6, gx + gw / 6])
      box(A, mx, 0.18, zf, 1, 0, 0, 1, 0.09, 2.54, 0.09, frameC);
    box(A, gx, 0.18, zf, 1, 0, 0, 1, gw + 0.16, 0.08, 0.1, frameC);   // sill rail
    // framed glass door right
    const dx0 = xb - 0.72;
    box(A, dx0 - 0.55, 0, zf + 0.005, 1, 0, 0, 1, 0.08, 2.5, 0.08, frameC);
    box(A, dx0 + 0.55, 0, zf + 0.005, 1, 0, 0, 1, 0.08, 2.5, 0.08, frameC);
    q(A, [dx0 - 0.5, 0.05, zf + 0.02], [dx0 + 0.5, 0.05, zf + 0.02], [dx0 + 0.5, 2.42, zf + 0.02], [dx0 - 0.5, 2.42, zf + 0.02], 0, 0, 1, mul(gl, 1.25));
    box(A, dx0 + 0.32, 0.9, zf + 0.05, 1, 0, 0, 1, 0.05, 0.7, 0.05, trimC);   // handle
    // full-width fascia + lip
    box(A, 0, 2.95, zf, 1, 0, 0, 1, w - 0.2, 0.7, 0.15, signC);
    box(A, 0, 2.86, zf, 1, 0, 0, 1, w - 0.2, 0.08, 0.18, trimC);

    // every upper floor: balcony strip + glass-only window + optional AC
    const balSlots = [];
    for (let f = 1; f < fl; f++) {
      const y0 = f * F;
      const slw = w - 0.3;
      box(A, 0, y0 - 0.06, zf, 1, 0, 0, 1, slw, 0.12, 0.7, P.conc);
      for (const ry of [0.5, 0.82])
        q(A, [-slw / 2, y0 + ry, zf + 0.66], [slw / 2, y0 + ry, zf + 0.66], [slw / 2, y0 + ry + 0.06, zf + 0.66], [-slw / 2, y0 + ry + 0.06, zf + 0.66], 0, 0, 1, frameC);
      for (let i = 0; i < 2; i++) {
        const cx = -slw / 2 + 0.12 + i * ((slw - 0.3) / 2);
        q(A, [cx, y0 + 0.1, zf + 0.66], [cx + 0.05, y0 + 0.1, zf + 0.66], [cx + 0.05, y0 + 0.9, zf + 0.66], [cx, y0 + 0.9, zf + 0.66], 0, 0, 1, frameC);
      }
      for (const s of [-1, 1])
        q(A, [s * slw / 2, y0 + 0.1, zf], [s * slw / 2, y0 + 0.1, zf + 0.68], [s * slw / 2, y0 + 0.9, zf + 0.68], [s * slw / 2, y0 + 0.9, zf], s, 0, 0, mul(frameC, 1.3));
      const wy = y0 + 0.9, wg = Math.min(1.5, (w - 1.4) * 0.55), wh = 1.5;
      q(A, [-wg / 2, wy, zf + 0.012], [wg / 2, wy, zf + 0.012], [wg / 2, wy + wh, zf + 0.012], [-wg / 2, wy + wh, zf + 0.012], 0, 0, 1, gl);
      q(A, [-wg / 2 - 0.06, wy - 0.06, zf + 0.02], [wg / 2 + 0.06, wy - 0.06, zf + 0.02], [wg / 2 + 0.06, wy + wh + 0.06, zf + 0.02], [-wg / 2 - 0.06, wy + wh + 0.06, zf + 0.02], 0, 0, 1, frameC);
      if (rng() < 0.25) box(A, (rng() - 0.5) * (w - 1.6), wy + wh + 0.2, zf, 1, 0, 0, 1, 0.58, 0.42, 0.24, P.ac[0]);
      balSlots.push({ x: 0, y: y0, z: zf, w: slw, depth: 0.7, n: [0, 0, 1] });
    }

    // back + side windows (sparse, framed)
    for (let f = 1; f < fl; f++) {
      const y0 = f * F + 1.0;
      if (rng() < 0.6)
        q(A, [-0.65, y0, zb - 0.012], [0.65, y0, zb - 0.012], [0.65, y0 + 1.2, zb - 0.012], [-0.65, y0 + 1.2, zb - 0.012], 0, 0, -1, gl);
      if (rng() < 0.4) {
        const s = rng() < 0.5 ? -1 : 1, cz = (rng() - 0.5) * (d - 4);
        q(A, [s * (xb + 0.012), y0, cz - 0.4], [s * (xb + 0.012), y0, cz + 0.4], [s * (xb + 0.012), y0 + 1.1, cz + 0.4], [s * (xb + 0.012), y0 + 1.1, cz - 0.4], s, 0, 0, gl);
      }
    }

    // low parapet + rooftop sign frame
    q(A, [-xb, H + 0.01, zb], [xb, H + 0.01, zb], [xb, H + 0.01, zf], [-xb, H + 0.01, zf], 0, 1, 0, P.conc);
    box(A, 0, H, zf - 0.08, 1, 0, 0, 1, w, 0.45, 0.16, wallD);
    box(A, 0, H, zb + 0.08, 1, 0, 0, -1, w, 0.45, 0.16, wallD);
    box(A, xb - 0.08, H, 0, 0, 1, 1, 0, d - 0.32, 0.45, 0.16, wallD);
    box(A, -xb + 0.08, H, 0, 0, 1, -1, 0, d - 0.32, 0.45, 0.16, wallD);
    if (hasFrame) {
      const fy = H + 0.45;
      box(A, -w / 2 + 0.7, fy, zf - 0.5, 1, 0, 0, 1, 0.08, 0.95, 0.08, frameC);
      box(A, w / 2 - 0.7, fy, zf - 0.5, 1, 0, 0, 1, 0.08, 0.95, 0.08, frameC);
      box(A, 0, fy + 0.95, zf - 0.5, 1, 0, 0, 1, w - 1.3, 0.08, 0.08, frameC);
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
      geo, group, tris, w, d, floors: fl, h: Math.max(H + 0.45, gMaxY),
      width: w, depth: d, height: Math.max(H + 0.45 + (hasFrame ? 1.03 : 0), gMaxY),
      slots: {
        facadeSign: [{ x: 0, y: 3.3, z: zf + 0.1, w: Math.min(w - 0.2, 6.0), h: 0.7, n: [0, 0, 1] }],
        balcony: balSlots,
        pavementFront: [{ x: 0, y: 0, z: zf, w: w + 1.0, depth: 1.8, n: [0, 0, 1] }],
        roof: [{ x: 0.3, y: H + 0.02, z: -d * 0.08, w: w * 0.5, d: d * 0.45, n: [0, 1, 0] }],
        wall: [{ x: xb + 0.03, y: 1.9, z: 0, w: d * 0.4, h: 2.4, n: [1, 0, 0] },
               { x: -xb - 0.03, y: 1.9, z: 0, w: d * 0.4, h: 2.4, n: [-1, 0, 0] }],
      },
    };
  } catch (e) { return null; }
}
