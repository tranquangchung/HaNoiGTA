// house_kit/oq_tube_05.js — Old Quarter tube house: flat roof + water tank.
// Taller, narrower build with a walk-up flat roof: parapet with coping, roof
// access bulkhead, water tank, laundry lines, AC units bolted to the facade.
// Ground: roll-up shutter left + door right. Tiled gable roofs are the minority
// here — this is the "grows floors, stays flat" archetype.
// ROLE_SPLIT.md v2 §A contract: one file per template, fully self-contained
// (no game imports). Loader (house_kit/_index.js) calls build(THREE, {seed, mats}).
// Origin at footprint centre, +Z = street front, Y up, ground y=0. build() never
// throws on odd seeds; missing/bad template = loader falls back to the current
// generator. Colliders: the loader keeps the generator footprint AABB — looks only.
// Variants by seed: floors 3..6, paint colour, AC units, tank/bulkhead always,
// laundry lines y/n, balcony (floors>=4) y/n, sign y/n, age. Shared materials.
// Slots (group.userData.slots): sign, balcony (nullable), pavement, roof, wall.
export const META = {
  id: 'oq_tube_05', family: 'oq_tube',
  width: [3.8, 4.8], depth: [12, 17], floors: [3, 6], height: [9.5, 22.5],
};

const FLOOR = 3.3, SHOP_H = 3.2;
const PAINT = [0xbcc4ae, 0xc9c2a4, 0xd3c49a, 0xa8b4bc, 0xcbb4a8, 0xb4a898];
const SHUTTER = [0x4a6a52, 0x3d5a72, 0x57656d];
const CONC = [0.52, 0.5, 0.47], WOOD = [0.21, 0.15, 0.1], GLASS = [0.1, 0.14, 0.18];
const TANK = [0.16, 0.18, 0.2];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seedOf(s) {
  let h = 2166136261 >>> 0; s = String(s);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rgb(hex, mul) {
  const m = mul || 1;
  return [Math.pow(((hex >> 16) & 255) / 255 * m, 2.2), Math.pow(((hex >> 8) & 255) / 255 * m, 2.2),
    Math.pow((hex & 255) / 255 * m, 2.2)];
}
function arr() { return { pos: [], nrm: [], uv: [], col: [], idx: [] }; }
// One quad, explicit normal, winding fixed so face normal agrees with n.
function quad(A, p0, p1, p2, p3, n, c) {
  const b = A.pos.length / 3;
  A.pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
  A.nrm.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
  A.uv.push(0, 0, 1, 0, 1, 1, 0, 1);
  A.col.push(c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]);
  const e1x = p1[0] - p0[0], e1y = p1[1] - p0[1], e1z = p1[2] - p0[2];
  const e2x = p2[0] - p0[0], e2y = p2[1] - p0[1], e2z = p2[2] - p0[2];
  const gx = e1y * e2z - e1z * e2y, gy = e1z * e2x - e1x * e2z, gz = e1x * e2y - e1y * e2x;
  if (gx * n[0] + gy * n[1] + gz * n[2] < 0) A.idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  else A.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
function tri(A, p0, p1, p2, n, c) {
  const b = A.pos.length / 3;
  A.pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
  A.nrm.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
  A.uv.push(0, 0, 1, 0, 0.5, 1);
  A.col.push(c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]);
  const e1x = p1[0] - p0[0], e1y = p1[1] - p0[1], e1z = p1[2] - p0[2];
  const e2x = p2[0] - p0[0], e2y = p2[1] - p0[1], e2z = p2[2] - p0[2];
  const gx = e1y * e2z - e1z * e2y, gy = e1z * e2x - e1x * e2z, gz = e1x * e2y - e1y * e2x;
  if (gx * n[0] + gy * n[1] + gz * n[2] < 0) A.idx.push(b, b + 2, b + 1);
  else A.idx.push(b, b + 1, b + 2);
}
// Axis-aligned box protruding from a wall: base centre (ox,oy,oz), w along
// (dx,dz), h up, dp along outward normal (nx,nz). Front/top/2 sides only.
function box(A, ox, oy, oz, dx, dz, nx, nz, w, h, dp, c) {
  const ax = ox - dx * w / 2, az = oz - dz * w / 2;
  const bx = ox + dx * w / 2, bz = oz + dz * w / 2;
  const fx = ax + nx * dp, fz = az + nz * dp;
  const gx = bx + nx * dp, gz = bz + nz * dp;
  const ty = oy + h;
  quad(A, [ax, oy, az], [bx, oy, bz], [gx, ty, gz], [fx, ty, fz], [nx, 0, nz], c);
  quad(A, [ax, ty, az], [bx, ty, bz], [gx, ty, gz], [fx, ty, fz], [0, 1, 0], c);
  quad(A, [ax, oy, az], [fx, oy, fz], [fx, ty, fz], [ax, ty, az], [-dx, 0, -dz], c);
  quad(A, [bx, oy, bz], [gx, oy, gz], [gx, ty, gz], [bx, ty, bz], [dx, 0, dz], c);
}
// Flat wall pieces (all axis-aligned; +Z is the street front).
const fq = (A, x0, x1, y0, y1, z, nz, c) => quad(A, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, nz], c);
const sq = (A, z0, z1, y0, y1, x, nx, c) => quad(A, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [nx, 0, 0], c);
const hq = (A, x0, x1, z0, z1, y, ny, c) => quad(A, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, ny, 0], c);

let _m = null;
function kitMats(THREE) {
  if (!_m) _m = {
    body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide }),
    roof: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }),
  };
  return _m;
}

export function build(THREE, opts) {
  opts = opts || {};
  const rng = mulberry32(seedOf((opts.seed != null ? opts.seed : 0) + ':' + META.id));
  const [w0, w1] = META.width, [f0, f1] = META.floors;
  const w = w0 + rng() * (w1 - w0);
  const d = META.depth[0] + rng() * (META.depth[1] - META.depth[0]);
  const floors = f0 + ((rng() * (f1 - f0 + 0.999)) | 0);
  const H = SHOP_H + (floors - 1) * FLOOR;
  const zf = d / 2, zb = -d / 2, xs = w / 2;
  const age = 0.25 + rng() * 0.65;
  const mul = 1.04 - age * 0.2 + rng() * 0.08;
  const cPaint = rgb(PAINT[(rng() * PAINT.length) | 0], mul);
  const cShut = rgb(SHUTTER[(rng() * SHUTTER.length) | 0], 0.95 + rng() * 0.15);
  const hasLaundry = rng() < 0.7;
  const hasBalcony = floors >= 4 && rng() < 0.5;
  const hasSign = rng() < 0.8;
  const B = arr(), R = arr();

  // shell: sides + back, front per-floor with slight tone jitter
  for (const s of [-1, 1]) sq(B, zb, zf, 0, H, s * xs, s, cPaint);
  fq(B, -xs, xs, 0, H, zb, -1, [cPaint[0] * 0.9, cPaint[1] * 0.9, cPaint[2] * 0.9]);
  fq(B, -xs, xs, 0, SHOP_H, zf, 1, [cPaint[0] * 0.95, cPaint[1] * 0.95, cPaint[2] * 0.95]);
  for (let f = 0; f < floors - 1; f++) {
    const y0 = SHOP_H + f * FLOOR;
    const j = 1.0 + (rng() - 0.5) * 0.1;
    fq(B, -xs, xs, y0, y0 + FLOOR, zf, 1, [cPaint[0] * j, cPaint[1] * j, cPaint[2] * j]);
  }

  // ground: roll-up shutter left + door right + transom + stoop
  const dw = Math.min(0.95, w * 0.26), dx0 = xs - dw - 0.35;
  fq(B, dx0, dx0 + dw, 0.05, 2.4, zf + 0.02, 1, WOOD);
  fq(B, dx0, dx0 + dw, 2.44, 2.72, zf + 0.02, 1, GLASS);
  box(B, dx0 + dw / 2, 0, zf, 1, 0, 0, 1, dw + 0.5, 0.16, 0.45, CONC);
  const shx0 = -xs + 0.3, shx1 = dx0 - 0.4;
  if (shx1 - shx0 > 0.7) {
    fq(B, shx0, shx1, 0.05, 2.6, zf + 0.02, 1, cShut);
    for (let k = 1; k <= 2; k++) {
      const yy = 0.05 + 2.55 * k / 3;
      fq(B, shx0 + 0.05, shx1 - 0.05, yy, yy + 0.06, zf + 0.035, 1, [cShut[0] * 0.55, cShut[1] * 0.55, cShut[2] * 0.55]);
    }
  }

  // one window per upper floor, centred; shutters on floor 0
  const ww = Math.min(1.0, w * 0.26), wh = 1.5;
  for (let f = 0; f < floors - 1; f++) {
    const y0 = SHOP_H + f * FLOOR + 0.8;
    const cS = f === 0 && rng() < 0.65 ? cShut : null;
    fq(B, -ww / 2 - 0.08, ww / 2 + 0.08, y0 - 0.06, y0 + wh + 0.06, zf + 0.02, 1, [0.3, 0.28, 0.26]);
    fq(B, -ww / 2, ww / 2, y0, y0 + wh, zf + 0.035, 1, GLASS);
    box(B, 0, y0 - 0.16, zf, 1, 0, 0, 1, ww + 0.3, 0.08, 0.12, CONC);
    if (cS) for (const s of [-1, 1]) {
      const sx = s * (ww / 2 + 0.1 + 0.2);
      fq(B, sx - 0.2, sx + 0.2, y0 - 0.04, y0 + wh + 0.04, zf + 0.03, 1, cS);
    }
  }

  // AC units: one per upper floor, random side, ~half the houses per floor
  for (let f = 0; f < floors - 1; f++) {
    if (rng() >= 0.5) continue;
    const s = rng() < 0.5 ? -1 : 1;
    box(B, s * w * 0.28, SHOP_H + f * FLOOR + 0.25, zf, 1, 0, 0, 1, 0.55, 0.42, 0.28, [0.6, 0.6, 0.58]);
  }

  // sign strip
  if (hasSign) box(B, 0, SHOP_H + 0.12, zf, 1, 0, 0, 1, w * 0.8, 0.5, 0.12, [0.14, 0.13, 0.12]);

  // small balcony in front of floor 1
  let balc = null;
  if (hasBalcony) {
    const by = SHOP_H + FLOOR - 0.12, bw = w * 0.7;
    box(B, 0, by, zf, 1, 0, 0, 1, bw, 0.12, 0.6, CONC);
    box(B, 0, by + 0.12, zf + 0.5, 1, 0, 0, 1, bw, 0.08, 0.08, [0.2, 0.2, 0.21]);
    for (let k = 0; k <= 3; k++) {
      const px = -bw / 2 + 0.1 + (bw - 0.2) * k / 3;
      fq(B, px - 0.028, px + 0.028, by + 0.12, by + 0.6, zf + 0.52, 1, [0.2, 0.2, 0.21]);
    }
    balc = { x: 0, y: by + 0.12, z: zf + 0.32, nx: 0, nz: 1, w: bw };
  }

  // downpipe
  box(B, -xs + 0.1, 0, zf + 0.06, 1, 0, 0, 1, 0.11, H - 0.2, 0.09, [0.4, 0.42, 0.44]);

  // peeling paint
  const n = 2 + ((age * 4) | 0);
  for (let i = 0; i < n; i++) {
    const px = (rng() - 0.5) * w * 0.88, py = 0.5 + rng() * (H - 1.5);
    const pw = 0.35 + rng() * 0.9, ph = 0.3 + rng() * 0.7;
    fq(B, px - pw / 2, px + pw / 2, py, py + ph, zf + 0.012, 1,
      rng() < 0.5 ? [cPaint[0] * 0.6, cPaint[1] * 0.6, cPaint[2] * 0.58] : [0.42, 0.4, 0.38]);
  }

  // ---- flat roof (R array: everything at/above H) ------------------------------
  hq(R, -xs, xs, zb, zf, H + 0.01, 1, [0.24, 0.23, 0.21]);          // roof deck
  const par = 0.9;                                                   // parapet ring
  fq(R, -xs, xs, H, H + par, zf, 1, [cPaint[0] * 0.94, cPaint[1] * 0.94, cPaint[2] * 0.94]);
  fq(R, -xs, xs, H, H + par, zb, -1, [cPaint[0] * 0.86, cPaint[1] * 0.86, cPaint[2] * 0.86]);
  for (const s of [-1, 1]) sq(R, zb, zf, H, H + par, s * xs, s, cPaint);
  hq(R, -xs - 0.08, xs + 0.08, zf - 0.02, zf + 0.14, H + par, 1, CONC);   // front coping
  hq(R, -xs - 0.08, xs + 0.08, zb - 0.14, zb + 0.02, H + par, 1, CONC);   // back coping
  // roof access bulkhead at the back (top = H + 2.0 = r.height)
  box(R, 0, H, zb, 1, 0, 0, 1, Math.min(1.5, w * 0.4), 2.0, 1.5, [cPaint[0] * 0.88, cPaint[1] * 0.88, cPaint[2] * 0.88]);
  fq(R, -0.4, 0.4, H, H + 1.7, zb + 1.52, 1, [0.16, 0.14, 0.12]);          // bulkhead door
  // water tank near the front-right
  box(R, w * 0.26, H, zf - 1.3, 1, 0, 0, 1, 0.95, 0.85, 0.95, TANK);
  hq(R, w * 0.26 - 0.55, w * 0.26 + 0.55, zf - 1.85, zf - 0.75, H + 0.86, 1, [0.22, 0.24, 0.26]);
  // laundry lines across the roof
  if (hasLaundry) {
    fq(R, -xs + 0.12, xs - 0.12, H + 0.42, H + 0.46, zf - 2.6, 1, [0.36, 0.36, 0.38]);
    fq(R, -xs + 0.12, xs - 0.12, H + 0.42, H + 0.46, zf - 4.4, 1, [0.36, 0.36, 0.38]);
  }

  // ---- assemble ---------------------------------------------------------------
  const M = (opts.mats && opts.mats.body) ? opts.mats : kitMats(THREE);
  const g = new THREE.Group();
  g.name = 'kit_' + META.id;
  const mk = (A, mat, name) => {
    if (!A.idx.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(A.col, 3));
    geo.setIndex(A.idx);
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.userData.kit = META.id;
    g.add(m);
  };
  mk(B, M.body, 'kit_body');
  mk(R, (opts.mats && opts.mats.roof) || M.roof, 'kit_roof');
  const tris = (B.idx.length + R.idx.length) / 3;
  const slots = {
    sign: hasSign ? { x: 0, y: SHOP_H + 0.16, z: zf + 0.13, nx: 0, nz: 1, w: w * 0.77, h: 0.45 } : null,
    balcony: balc,
    pavement: { x: 0, y: 0, z: zf + 1.0, nx: 0, nz: 1, w: w },
    roof: { x: 0, y: H + par + 0.1, z: zf * 0.25, nx: 0, nz: 0, w: 0 },
    wall: { x: -xs - 0.02, y: 2.4, z: 0, nx: -1, nz: 0, w: d * 0.6, h: 2.6 },
  };
  g.userData.slots = slots;
  g.userData = Object.assign(g.userData, { id: META.id, seed: String(opts.seed != null ? opts.seed : 0), floors, tris });
  return { group: g, tris, width: w, depth: d, height: H + 2.0, floors, slots };
}