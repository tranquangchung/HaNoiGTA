// gv_02.js — house template: modern flat-roof garden villa (2-3 storeys).
// Boxy white volume, full-width glass bands with a centre mullion per floor,
// entrance canopy, slab roof with optional roof pergola, iron balcony, low
// concrete garden wall with gate piers. Modern suburbia look.
//
// CONTRACT: identical to gv_01 — META {id,family,kind,style,widths,depths,
// floors,floorH,slots}; build(THREE, o={w?,d?,floors?,seed?,ring?,mats?})
// -> { geo, group, slots, tris, w, d, floors, h, width, depth, height } | null;
// never throws; local space origin=centre, FRONT=+z, y up; collider loader-side.
export const META = {
  id: 'gv_02', family: 'gv', kind: 'house',
  style: 'modern flat-roof villa: glass bands, canopy entrance, roof pergola, garden wall',
  widths: [10, 14], depths: [8, 11], floors: [2, 3], floorH: 3.2,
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

    const wallC = mul([0.90, 0.90, 0.88], 0.9 + rng() * 0.1);     // modern white
    const darkC = [0.16, 0.17, 0.19];
    const t = 0.24, zf = d / 2, zb = -d / 2, xb = w / 2;
    const A = acc();

    // plinth + shell
    box(A, 0, 0, -(d + 0.3) / 2, 1, 0, 0, 1, w + 0.3, 0.25, d + 0.3, P.conc);
    box(A, 0, 0, zf - t, 1, 0, 0, 1, w, H, t, wallC);
    box(A, 0, 0, zb + t, 1, 0, 0, -1, w, H, t, wallC);
    box(A, -xb + t, 0, 0, 0, 1, -1, 0, d - 2 * t, H, t, wallC);
    box(A, xb - t, 0, 0, 0, 1, 1, 0, d - 2 * t, H, t, wallC);

    // glass band per floor (front) + one window per floor per side
    const gw = w - 2.0;
    for (let f = 0; f < fl; f++) {
      const y0 = f * F + 0.85;
      q(A, [-gw / 2, y0, zf + 0.02], [gw / 2, y0, zf + 0.02], [gw / 2, y0 + 1.6, zf + 0.02], [-gw / 2, y0 + 1.6, zf + 0.02], 0, 0, 1, P.glass);
      box(A, 0, y0, zf + 0.02, 1, 0, 0, 1, 0.07, 1.6, 0.07, darkC);           // centre mullion
      for (const sx of [-1, 1])
        q(A, [sx * (xb + 0.02), y0 + 0.3, -d * 0.18 - 0.7], [sx * (xb + 0.02), y0 + 0.3, -d * 0.18 + 0.7], [sx * (xb + 0.02), y0 + 1.5, -d * 0.18 + 0.7], [sx * (xb + 0.02), y0 + 1.5, -d * 0.18 - 0.7], sx, 0, 0, P.glass);
    }

    // entrance: canopy + dark door + step (front edge <= zf+1.25)
    box(A, -w * 0.28, 2.62, zf + 0.05, 1, 0, 0, 1, 2.8, 0.14, 1.2, darkC);
    q(A, [-w * 0.28 - 0.95, 0.25, zf + 0.03], [-w * 0.28 + 0.95, 0.25, zf + 0.03], [-w * 0.28 + 0.95, 2.5, zf + 0.03], [-w * 0.28 - 0.95, 2.5, zf + 0.03], 0, 0, 1, darkC);
    box(A, -w * 0.28, 0, zf + 0.5, 1, 0, 0, 1, 2.0, 0.14, 0.5, P.conc);

    // slab roof + front fascia
    box(A, 0, H, -(d + 0.4) / 2, 1, 0, 0, 1, w + 0.4, 0.3, d + 0.4, P.trim);
    box(A, 0, H + 0.3, zf + 0.14, 1, 0, 0, 1, w + 0.4, 0.12, 0.12, darkC);

    // roof pergola (seed-gated): 2 posts + beam + 2 slats
    if (rng() < 0.55) {
      const py = H + 0.3, px = w * 0.22, pz = -d * 0.1;
      for (const sx of [-1, 1]) box(A, sx * px, py, pz, 1, 0, 0, 1, 0.12, 1.25, 0.12, darkC);
      box(A, 0, py + 1.25, pz, 1, 0, 0, 1, px * 2 + 0.3, 0.1, 0.12, darkC);
      for (const sx of [-1, 0, 1]) box(A, sx * px * 0.7, py + 1.35, pz - 0.25, 1, 0, 0, 1, 0.07, 0.06, 1.0, P.conc);
    }

    // iron balcony over the glass band (seed-gated)
    let balSlot = [];
    if (rng() < 0.7) {
      const bx = w * 0.2, by = F + 0.1;
      box(A, bx, by, zf + 0.45, 1, 0, 0, 1, 3.2, 0.14, 0.95, P.conc);
      q(A, [bx - 1.6, by + 0.14, zf + 1.34], [bx + 1.6, by + 0.14, zf + 1.34], [bx + 1.6, by + 0.85, zf + 1.34], [bx - 1.6, by + 0.85, zf + 1.34], 0, 0, 1, P.iron);
      for (const sx of [-1, 1])
        q(A, [bx + sx * 1.6, by + 0.14, zf + 0.45], [bx + sx * 1.6, by + 0.14, zf + 1.34], [bx + sx * 1.6, by + 0.85, zf + 1.34], [bx + sx * 1.6, by + 0.85, zf + 0.45], sx, 0, 0, P.iron);
      balSlot = [{ x: bx, y: by + 0.14, z: zf + 1.34, w: 3.2, depth: 0.95, n: [0, 0, 1] }];
    }

    // low garden wall + piers (front edge <= zf+1.4)
    const segW = Math.max(0.8, xb - 0.1 - 1.5), segCx = (1.5 + xb - 0.1) / 2;
    for (const sx of [-1, 1]) {
      box(A, sx * segCx, 0, zf + 1.2, 1, 0, 0, 1, segW, 0.6, 0.2, P.conc);
      box(A, sx * 1.33, 0, zf + 1.1, 1, 0, 0, 1, 0.3, 0.9, 0.3, P.conc);
    }
    // slim plaque beside the door
    q(A, [-w * 0.28 + 1.25, 1.5, zf + 0.03], [-w * 0.28 + 1.55, 1.5, zf + 0.03], [-w * 0.28 + 1.55, 2.3, zf + 0.03], [-w * 0.28 + 1.25, 2.3, zf + 0.03], 0, 0, 1, darkC);

    const geo = finish(THREE, A);
    const tris = geo.attributes.position.count / 3;
    const _pa = geo.attributes.position.array; let gMaxY = 0;
    for (let i = 1; i < _pa.length; i += 3) if (_pa[i] > gMaxY) gMaxY = _pa[i];
    const HH = Math.max(H + 0.42, gMaxY);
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
      geo, group, tris, w, d, floors: fl, h: HH,
      width: w, depth: d, height: HH,
      slots: {
        facadeSign: [{ x: -w * 0.28 + 1.4, y: 1.9, z: zf + 0.05, w: 0.3, h: 0.8, n: [0, 0, 1] }],
        balcony: balSlot,
        pavementFront: [{ x: w * 0.22, y: 0, z: zf + 2.2, w: 3.0, depth: 2.2, n: [0, 0, 1] }],
        roof: [{ x: 0, y: H + 0.35, z: 0, w: w * 0.8, d: d * 0.6, n: [0, 1, 0] }],
        wall: [{ x: -segCx, y: 0.3, z: zf + 1.31, w: segW, h: 0.6, n: [0, 0, 1] },
               { x: segCx, y: 0.3, z: zf + 1.31, w: segW, h: 0.6, n: [0, 0, 1] },
               { x: -xb - 0.02, y: H / 2, z: 0, w: d * 0.7, h: H * 0.7, n: [-1, 0, 0] },
               { x: xb + 0.02, y: H / 2, z: 0, w: d * 0.7, h: H * 0.7, n: [1, 0, 0] }],
      },
    };
  } catch (e) { return null; }
}
