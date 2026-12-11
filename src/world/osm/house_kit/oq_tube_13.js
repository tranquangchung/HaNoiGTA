// house_kit/oq_tube_13.js — Old Quarter tube house, tall narrow "pipe" shop.
// ROLE_SPLIT.md v2 §A contract: one file per template, fully self-contained
// (no game imports). Loader (house_kit/_index.js, hunt-a's) calls:
//   build(THREE, { seed, mats }) -> { group, tris, width, depth, height, floors, slots }
// group: local origin at footprint centre, +Z = street front, Y up, ground y=0.
// build() never throws on odd seeds; missing/bad template = loader falls back to
// the current generator (loader-side rule). Colliders: unchanged — the loader
// keeps adding the footprint AABB exactly as houses.js does; this kit is looks.
// Character: very narrow (3.6-4.6 m), 4-5 storeys, tall thin windows, full
// iron balcony over the shop, vertical blade sign off the facade, steep tile
// gable roof. Variants by seed: floors, paint, balcony y/n, sign y/n, age.
// Two module-cached shared materials (body/roof, vertexColors, DoubleSide);
// opts.mats = { body, roof } can override with the game's shared materials.
export const META = {
  id: 'oq_tube_13', family: 'oq_tube',
  width: [3.6, 4.6], depth: [12, 18], floors: [4, 5], height: [13, 19],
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

function window2(A, cx, y0, ww, wh, zf, cFrame, cShut, shut) {
  box(A, cx, y0 - 0.06, zf, 1, 0, 0, 1, ww + 0.16, wh + 0.1, 0.06, cFrame);
  fq(A, cx - ww / 2, cx + ww / 2, y0, y0 + wh, zf + 0.065, 1, GLASS);
  box(A, cx, y0 - 0.13, zf, 1, 0, 0, 1, ww + 0.3, 0.08, 0.13, cFrame);
  if (shut) {
    const sw = Math.min(0.44, ww * 0.44);
    for (const s of [-1, 1]) {
      const sx = cx + s * (ww / 2 + 0.09 + sw / 2);
      fq(A, sx - sw / 2, sx + sw / 2, y0 - 0.05, y0 + wh + 0.05, zf + 0.028, 1, cShut);
      for (let k = 1; k <= 2; k++) {
        const yy = y0 - 0.05 + (wh + 0.1) * k / 3;
        fq(A, sx - sw / 2 + 0.04, sx + sw / 2 - 0.04, yy, yy + 0.05, zf + 0.042, 1, [cShut[0] * 0.5, cShut[1] * 0.5, cShut[2] * 0.5]);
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
  const age = rng();
  const mul = 1.0 - age * 0.16 + rng() * 0.1;
  const cPaint = rgb(PAINT[(rng() * PAINT.length) | 0], mul);
  const cGround = [cPaint[0] * 0.92, cPaint[1] * 0.92, cPaint[2] * 0.92];
  const cShut = rgb(SHUTTER[(rng() * SHUTTER.length) | 0], 1);
  const cTile = rgb(TILE[(rng() * TILE.length) | 0], 0.95 + rng() * 0.15);
  const hasBalcony = rng() < 0.75;
  const hasSign = rng() < 0.8;
  const B = arr(), R = arr();

  for (const s of [-1, 1]) sq(B, zb, zf, 0, H, s * xs, s, cPaint);
  fq(B, -xs, xs, 0, H, zb, -1, [cPaint[0] * 0.9, cPaint[1] * 0.9, cPaint[2] * 0.9]);
  hq(B, -xs, xs, zb, zf, H - 0.05, 1, [0.2, 0.185, 0.165]);

  fq(B, -xs, xs, 0, SHOP_H, zf, 1, cGround);
  for (let f = 0; f < floors - 1; f++) {
    const y0 = SHOP_H + f * FLOOR, y1 = y0 + FLOOR;
    const j = 1.0 + (rng() - 0.5) * 0.14;
    fq(B, -xs, xs, y0, y1, zf, 1, [cPaint[0] * j, cPaint[1] * j, cPaint[2] * j]);
  }

  // ground: narrow door + slim shutter
  const dw = Math.min(0.85, w * 0.26), dx0 = xs - dw - 0.25;
  fq(B, dx0, dx0 + dw, 0.05, 2.3, zf + 0.02, 1, WOOD);
  box(B, dx0 - 0.06, 0, zf, 1, 0, 0, 1, dw + 0.12, 2.44, 0.08, [0.3, 0.26, 0.2]);
  const shx0 = -xs + 0.22, shx1 = dx0 - 0.28;
  if (shx1 - shx0 > 0.6) {
    fq(B, shx0, shx1, 0.05, 2.55, zf + 0.02, 1, cShut);
    for (let k = 1; k <= 3; k++) {
      const yy = 0.05 + 2.5 * k / 4;
      fq(B, shx0 + 0.04, shx1 - 0.04, yy, yy + 0.05, zf + 0.035, 1, [cShut[0] * 0.55, cShut[1] * 0.55, cShut[2] * 0.55]);
    }
  }

  // tall thin windows, two per floor; shutters on the first upper floor
  const ww = Math.min(0.95, w * 0.24), wh = 1.85;
  for (let f = 0; f < floors - 1; f++) {
    const y0 = SHOP_H + f * FLOOR + 0.75;
    for (const s of [-1, 1])
      window2(B, s * w * 0.21, y0, ww, wh, zf, [0.82, 0.8, 0.74], cShut, f === 0 && rng() < 0.5);
  }

  // horizontal sign strip + vertical blade sign off the left pier
  if (hasSign) box(B, 0, SHOP_H + 0.12, zf, 1, 0, 0, 1, w * 0.9, 0.5, 0.13, [0.12, 0.12, 0.13]);
  const blade = rng() < 0.6;
  if (blade) {
    const bx = -xs + 0.34, by0 = SHOP_H + 0.9;
    box(B, bx, by0, zf, 1, 0, 0, 1, 0.5, 2.3, 0.85, [0.55, 0.2, 0.16]);      // blade body
    fq(B, bx - 0.21, bx + 0.21, by0 + 0.12, by0 + 2.18, zf + 0.86, 1, [0.9, 0.85, 0.6]); // lit face
  }

  // full-width iron balcony over the shop
  let balc = null;
  if (hasBalcony) {
    const by = SHOP_H + FLOOR - 0.15, bw = w * 0.88;
    box(B, 0, by, zf, 1, 0, 0, 1, bw, 0.11, 0.75, [0.5, 0.48, 0.45]);
    box(B, 0, by + 0.62, zf + 0.7, 1, 0, 0, 1, bw, 0.06, 0.06, IRON);
    box(B, 0, by + 0.36, zf + 0.7, 1, 0, 0, 1, bw, 0.04, 0.04, IRON);
    for (let k = 0; k <= 6; k++) {
      const bx = -bw / 2 + bw * k / 6;
      fq(B, bx - 0.02, bx + 0.02, by + 0.11, by + 0.62, zf + 0.72, 1, IRON);
    }
    for (const s of [-1, 1]) box(B, s * bw / 2, by + 0.11, zf + 0.37, 0, 1, s, 0, 0.75, 0.55, 0.05, IRON);
    balc = { x: 0, y: by + 0.11, z: zf + 0.4, nx: 0, nz: 1, w: bw };
  }

  // age patches
  if (age > 0.4) {
    const n = 2 + ((age * 3) | 0);
    for (let i = 0; i < n; i++) {
      const px = (rng() - 0.5) * w * 0.85, py = 0.5 + rng() * (H - 1.5);
      const pw = 0.35 + rng() * 0.7, ph = 0.3 + rng() * 0.6;
      const cc = rng() < 0.6 ? [cPaint[0] * 0.62, cPaint[1] * 0.62, cPaint[2] * 0.6] : [0.42, 0.41, 0.39];
      fq(B, px - pw / 2, px + pw / 2, py, py + ph, zf + 0.012, 1, cc);
    }
  }

  // steep tile gable roof
  const rise = 1.3 + rng() * 0.6, ov = 0.28;
  const x0 = -xs - ov, x1 = xs + ov, ze = zf + ov, yT = H, yR = H + rise;
  const L = Math.hypot(ze, rise);
  quad(R, [x0, yT, ze], [x1, yT, ze], [x1, yR, 0], [x0, yR, 0], [0, ze / L, rise / L], cTile);
  quad(R, [x0, yT, -ze], [x1, yT, -ze], [x1, yR, 0], [x0, yR, 0], [0, ze / L, -rise / L], [cTile[0] * 0.92, cTile[1] * 0.92, cTile[2] * 0.92]);
  for (const s of [-1, 1])
    tri(R, [s * xs, yT, ze], [s * xs, yT, -ze], [s * xs, yR, 0], [s, 0, 0], [cPaint[0] * 0.8, cPaint[1] * 0.8, cPaint[2] * 0.8]);
  hq(R, x0, x1, -0.12, 0.12, yR + 0.02, 1, [cTile[0] * 0.7, cTile[1] * 0.7, cTile[2] * 0.7]);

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
    sign: hasSign ? { x: 0, y: SHOP_H + 0.16, z: zf + 0.14, nx: 0, nz: 1, w: w * 0.86, h: 0.46 } : null,
    balcony: balc,
    pavement: { x: 0, y: 0, z: zf + 0.95, nx: 0, nz: 1, w: w },
    roof: { x: 0, y: yR + 0.1, z: 0, nx: 0, nz: 0, w: 0 },
    wall: { x: xs + 0.02, y: 2.6, z: 0, nx: 1, nz: 0, w: d * 0.6, h: 2.8 },
  };
  g.userData.slots = slots;
  g.userData = Object.assign(g.userData, { id: META.id, seed: String(opts.seed != null ? opts.seed : 0), floors, tris });
  return { group: g, tris, width: w, depth: d, height: H + rise, floors, slots };
}