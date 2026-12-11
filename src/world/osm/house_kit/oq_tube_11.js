// house_kit/oq_tube_11.js — Old Quarter tube house, classic 2-5 storey shop.
// ROLE_SPLIT.md v2 §A contract: one file per template, fully self-contained
// (no game imports). Loader (house_kit/_index.js, hunt-a's) calls:
//   build(THREE, { seed, mats }) -> { group, tris, width, depth, height, floors, slots }
// group: local origin at footprint centre, +Z = street front, Y up, ground y=0.
// build() never throws on odd seeds; missing/bad template = loader falls back to
// the current generator (loader-side rule). Colliders: unchanged — the loader
// keeps adding the footprint AABB exactly as houses.js does; this kit is looks.
// Variants by seed: floors 2..5, Hanoi paint, balcony y/n, sign y/n, age
// (stains / exposed concrete), shutter colour. Two module-cached shared
// materials (body/roof, vertexColors, DoubleSide) so instances batch; opts.mats
// = { body, roof } can override with the game's shared materials.
// Decor slots (local coords, group.userData.slots): sign, balcony, pavement,
// roof, wall — plain descriptors {x,y,z,nx,nz,w,h} or null.
export const META = {
  id: 'oq_tube_11', family: 'oq_tube',
  width: [4.0, 5.6], depth: [14, 20], floors: [2, 5], height: [6.5, 18.5],
};

const FLOOR = 3.3, SHOP_H = 3.2;
const PAINT = [0xc2a44e, 0xdccfa8, 0xa8bd92, 0xd3aca4, 0xe4dcc4, 0x8f8a7d, 0x93aab6, 0xb89a68];
const SHUTTER = [0x2f6ea5, 0x57656d, 0x6a5648, 0x4a6a52, 0x7a4a3a];
const TILE = [0x8a5a42, 0x9a6a4a, 0x75685c, 0xa05840];
const WOOD = [0.21, 0.15, 0.1], GLASS = [0.1, 0.14, 0.18], IRON = [0.16, 0.18, 0.2];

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

// One upper-floor window: frame + glass + sill (+ shutters on the good floors).
function window2(A, cx, y0, ww, wh, zf, cFrame, cShut, shut) {
  box(A, cx, y0 - 0.06, zf, 1, 0, 0, 1, ww + 0.18, wh + 0.12, 0.07, cFrame);
  fq(A, cx - ww / 2, cx + ww / 2, y0, y0 + wh, zf + 0.075, 1, GLASS);
  box(A, cx, y0 - 0.14, zf, 1, 0, 0, 1, ww + 0.34, 0.09, 0.15, cFrame);
  if (shut) {
    const sw = Math.min(0.52, ww * 0.46);
    for (const s of [-1, 1]) {
      const sx = cx + s * (ww / 2 + 0.1 + sw / 2);
      fq(A, sx - sw / 2, sx + sw / 2, y0 - 0.05, y0 + wh + 0.05, zf + 0.03, 1, cShut);
      for (let k = 1; k <= 2; k++) {
        const yy = y0 - 0.05 + (wh + 0.1) * k / 3;
        fq(A, sx - sw / 2 + 0.04, sx + sw / 2 - 0.04, yy, yy + 0.05, zf + 0.045, 1, [cShut[0] * 0.5, cShut[1] * 0.5, cShut[2] * 0.5]);
      }
    }
  }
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
  const age = rng();                       // 0 fresh .. 1 weathered
  const mul = 1.0 - age * 0.18 + rng() * 0.1;
  const cPaint = rgb(PAINT[(rng() * PAINT.length) | 0], mul);
  const cGround = [cPaint[0] * 0.92, cPaint[1] * 0.92, cPaint[2] * 0.92];
  const cShut = rgb(SHUTTER[(rng() * SHUTTER.length) | 0], 1);
  const cTile = rgb(TILE[(rng() * TILE.length) | 0], 0.95 + rng() * 0.15);
  const hasBalcony = floors >= 3 && rng() < 0.65;
  const hasSign = rng() < 0.85;
  const B = arr(), R = arr();

  // side + back walls (party walls stay plain), interior cap plate on top
  for (const s of [-1, 1]) sq(B, zb, zf, 0, H, s * xs, s, cPaint);
  fq(B, -xs, xs, 0, H, zb, -1, [cPaint[0] * 0.9, cPaint[1] * 0.9, cPaint[2] * 0.9]);
  hq(B, -xs, xs, zb, zf, H - 0.05, 1, [0.2, 0.185, 0.165]);

  // front facade: ground band (shop wall) + per-floor bands
  fq(B, -xs, xs, 0, SHOP_H, zf, 1, cGround);
  for (let f = 0; f < floors - 1; f++) {
    const y0 = SHOP_H + f * FLOOR, y1 = y0 + FLOOR;
    const j = 1.0 + (rng() - 0.5) * 0.14;   // per-floor patchwork
    fq(B, -xs, xs, y0, y1, zf, 1, [cPaint[0] * j, cPaint[1] * j, cPaint[2] * j]);
  }

  // ground floor: door (right), roll-up shutter (left), stoop, transom
  const dw = Math.min(1.0, w * 0.24), dx0 = xs - dw - 0.35;
  fq(B, dx0, dx0 + dw, 0.05, 2.35, zf + 0.02, 1, WOOD);
  box(B, dx0 - 0.07, 0, zf, 1, 0, 0, 1, dw + 0.14, 2.5, 0.09, [0.3, 0.26, 0.2]);
  box(B, dx0 + dw / 2, 0, zf, 1, 0, 0, 1, dw + 0.5, 0.14, 0.45, [0.55, 0.53, 0.5]);
  const shx0 = -xs + 0.3, shx1 = dx0 - 0.35;
  if (shx1 - shx0 > 0.8) {
    fq(B, shx0, shx1, 0.05, 2.6, zf + 0.02, 1, cShut);
    for (let k = 1; k <= 3; k++) {
      const yy = 0.05 + 2.55 * k / 4;
      fq(B, shx0 + 0.05, shx1 - 0.05, yy, yy + 0.06, zf + 0.035, 1, [cShut[0] * 0.55, cShut[1] * 0.55, cShut[2] * 0.55]);
    }
  }

  // upper windows: two per floor, shutters on floor 1 (first upper) only
  const ww = Math.min(1.15, w * 0.26), wh = 1.5;
  for (let f = 0; f < floors - 1; f++) {
    const y0 = SHOP_H + f * FLOOR + 0.85;
    for (const s of [-1, 1])
      window2(B, s * w * 0.22, y0, ww, wh, zf, [0.82, 0.8, 0.74], cShut, f === 0 && rng() < 0.7);
  }

  // sign strip above the shop (decor slot 'sign' hangs here)
  if (hasSign) box(B, 0, SHOP_H + 0.12, zf, 1, 0, 0, 1, w * 0.82, 0.55, 0.14, [0.12, 0.12, 0.13]);

  // balcony in front of floor 1 (slab + iron rails)
  let balc = null;
  if (hasBalcony) {
    const by = SHOP_H + FLOOR - 0.15, bw = w * 0.8;
    box(B, 0, by, zf, 1, 0, 0, 1, bw, 0.12, 0.85, [0.5, 0.48, 0.45]);
    box(B, 0, by + 0.62, zf + 0.79, 1, 0, 0, 1, bw, 0.07, 0.07, IRON);  // top rail
    for (let k = 0; k <= 5; k++) {                                       // balusters
      const bx = -bw / 2 + bw * k / 5;
      fq(B, bx - 0.025, bx + 0.025, by + 0.12, by + 0.62, zf + 0.82, 1, IRON);
    }
    for (const s of [-1, 1]) box(B, s * bw / 2, by + 0.12, zf + 0.42, 0, 1, s, 0, 0.85, 0.55, 0.06, IRON);
    balc = { x: 0, y: by + 0.12, z: zf + 0.45, nx: 0, nz: 1, w: bw };
  }

  // downpipe on the front-left corner
  box(B, -xs + 0.12, 0, zf + 0.06, 1, 0, 0, 1, 0.12, H - 0.3, 0.1, [0.4, 0.42, 0.44]);

  // age: stain + exposed-concrete patches on the facade
  if (age > 0.35) {
    const n = 2 + ((age * 4) | 0);
    for (let i = 0; i < n; i++) {
      const px = (rng() - 0.5) * w * 0.9, py = 0.5 + rng() * (H - 1.5);
      const pw = 0.4 + rng() * 0.9, ph = 0.3 + rng() * 0.7;
      const dark = rng() < 0.6;
      const cc = dark ? [cPaint[0] * 0.62, cPaint[1] * 0.62, cPaint[2] * 0.6]
        : [0.42, 0.41, 0.39];
      fq(B, px - pw / 2, px + pw / 2, py, py + ph, zf + 0.012, 1, cc);
    }
  }

  // tiled gable roof: ridge along X, overhang all round, gable-end triangles
  const rise = 1.1 + rng() * 0.5, ov = 0.3;
  const x0 = -xs - ov, x1 = xs + ov, ze = zf + ov, yT = H, yR = H + rise;
  const L = Math.hypot(ze, rise);
  quad(R, [x0, yT, ze], [x1, yT, ze], [x1, yR, 0], [x0, yR, 0], [0, ze / L, rise / L], cTile);
  quad(R, [x0, yT, -ze], [x1, yT, -ze], [x1, yR, 0], [x0, yR, 0], [0, ze / L, -rise / L], [cTile[0] * 0.92, cTile[1] * 0.92, cTile[2] * 0.92]);
  for (const s of [-1, 1])
    tri(R, [s * xs, yT, ze], [s * xs, yT, -ze], [s * xs, yR, 0], [s, 0, 0], [cPaint[0] * 0.8, cPaint[1] * 0.8, cPaint[2] * 0.8]);
  hq(R, x0, x1, -0.13, 0.13, yR + 0.02, 1, [cTile[0] * 0.7, cTile[1] * 0.7, cTile[2] * 0.7]);

  // ---- assemble group -------------------------------------------------------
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
    sign: hasSign ? { x: 0, y: SHOP_H + 0.16, z: zf + 0.15, nx: 0, nz: 1, w: w * 0.8, h: 0.5 } : null,
    balcony: balc,
    pavement: { x: 0, y: 0, z: zf + 1.0, nx: 0, nz: 1, w: w },
    roof: { x: 0, y: yR + 0.1, z: 0, nx: 0, nz: 0, w: 0 },
    wall: { x: -xs - 0.02, y: 2.4, z: 0, nx: -1, nz: 0, w: d * 0.6, h: 2.6 },
  };
  g.userData.slots = slots;
  g.userData = Object.assign(g.userData, { id: META.id, seed: String(opts.seed != null ? opts.seed : 0), floors, tris });
  return { group: g, tris, width: w, depth: d, height: H + rise, floors, slots };
}