// house_kit/fr_villa_04.js — French colonial villa, 2 storeys + attic dormers.
// ROLE_SPLIT.md v2 §A contract: one file per template, fully self-contained
// (no game imports). Loader calls build(THREE, { seed, mats }) ->
// { group, tris, width, depth, height, floors, slots }. Origin at footprint
// centre, +Z = street front, Y up, ground y=0. Never throws; missing/bad =
// loader falls back to the current generator. Colliders unchanged (loader-side).
// Character: villa with 3 symmetric shuttered windows upstairs above a centre
// door, hipped tile roof with a small attic dormer breaking the front slope,
// string course + cornice. Seed variants: stucco/shutter colour, dormer y/n,
// sign y/n, age. Two module-cached shared materials.
export const META = {
  id: 'fr_villa_04', family: 'fr_villa',
  width: [5.5, 7.5], depth: [9, 13], floors: [2, 2], height: [7.6, 8.8],
};

const GROUND_H = 3.3, UP_H = 3.0;
const STUCCO = [0xe8e0cc, 0xdccfae, 0xd2d8c4, 0xe0ccc0, 0xd8d4c2];
const SHUT = [0x1f3a26, 0x1a2a4a, 0x4a2a1f, 0x26303a];
const TILE = [0x9a5a40, 0x8a5a42, 0xa06848];
const TRIM = [0.88, 0.86, 0.8], WOOD = [0.22, 0.15, 0.1], GLASS = [0.11, 0.15, 0.19];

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
    body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide }),
    roof: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }),
  };
  return _m;
}

function shutWin(A, cx, y0, ww, wh, zf, cShut) {
  box(A, cx, y0 - 0.07, zf, 1, 0, 0, 1, ww + 0.18, wh + 0.12, 0.06, TRIM);
  fq(A, cx - ww / 2, cx + ww / 2, y0, y0 + wh, zf + 0.065, 1, GLASS);
  for (let k = 1; k <= 2; k++)
    fq(A, cx - ww / 2, cx + ww / 2, y0 + wh * k / 3, y0 + wh * k / 3 + 0.04, zf + 0.075, 1, TRIM);
  box(A, cx, y0 - 0.15, zf, 1, 0, 0, 1, ww + 0.34, 0.09, 0.14, TRIM);
  box(A, cx, y0 + wh + 0.09, zf, 1, 0, 0, 1, ww + 0.44, 0.15, 0.1, TRIM);
  const sw = Math.min(0.48, ww * 0.45);
  for (const s of [-1, 1]) {
    const sx = cx + s * (ww / 2 + 0.1 + sw / 2);
    fq(A, sx - sw / 2, sx + sw / 2, y0 - 0.06, y0 + wh + 0.06, zf + 0.028, 1, cShut);
    for (let k = 1; k <= 4; k++) {
      const yy = y0 - 0.06 + (wh + 0.12) * k / 5;
      fq(A, sx - sw / 2 + 0.05, sx + sw / 2 - 0.05, yy, yy + 0.05, zf + 0.042, 1, [cShut[0] * 1.6, cShut[1] * 1.6, cShut[2] * 1.6]);
    }
  }
}

export function build(THREE, opts) {
  opts = opts || {};
  const rng = mulberry32(seedOf((opts.seed != null ? opts.seed : 0) + ':' + META.id));
  const [w0, w1] = META.width;
  const w = w0 + rng() * (w1 - w0);
  const d = META.depth[0] + rng() * (META.depth[1] - META.depth[0]);
  const floors = 2;
  const H = GROUND_H + UP_H;                       // 6.3
  const zf = d / 2, zb = -d / 2, xs = w / 2;
  const age = rng();
  const mul = 1.0 - age * 0.1 + rng() * 0.08;
  const cStu = rgb(STUCCO[(rng() * STUCCO.length) | 0], mul);
  const cShut = rgb(SHUT[(rng() * SHUT.length) | 0], 1);
  const cTile = rgb(TILE[(rng() * TILE.length) | 0], 0.95 + rng() * 0.15);
  const hasDormer = rng() < 0.8;
  const hasSign = rng() < 0.55;
  const B = arr(), R = arr();

  for (const s of [-1, 1]) sq(B, zb, zf, 0, H, s * xs, s, cStu);
  fq(B, -xs, xs, 0, H, zb, -1, [cStu[0] * 0.9, cStu[1] * 0.9, cStu[2] * 0.9]);
  fq(B, -xs, xs, 0, H, zf, 1, cStu);
  hq(B, -xs, xs, zb, zf, H - 0.05, 1, [0.3, 0.29, 0.27]);
  box(B, 0, GROUND_H - 0.12, zf, 1, 0, 0, 1, w + 0.1, 0.14, 0.09, TRIM);
  box(B, 0, H - 0.16, zf, 1, 0, 0, 1, w + 0.16, 0.16, 0.12, TRIM);
  for (const s of [-1, 1]) box(B, s * xs, H - 0.16, 0, 0, 1, s, 0, d, 0.16, 0.1, TRIM);

  // centre door + 2 ground windows flanking
  const dwW = 1.1, dTop = 2.45;
  fq(B, -dwW / 2, dwW / 2, 0.05, dTop, zf + 0.02, 1, WOOD);
  box(B, 0, 0, zf, 1, 0, 0, 1, dwW + 0.32, dTop + 0.18, 0.07, TRIM);
  box(B, 0, 0, zf + 0.3, 1, 0, 0, 1, dwW + 0.5, 0.1, 0.55, [0.52, 0.5, 0.47]);   // stoop
  const gww = Math.min(1.0, (w - dwW) / 4);
  for (const s of [-1, 1])
    shutWin(B, s * (dwW / 2 + 0.5 + gww / 2), 0.85, gww, 1.7, zf, cShut);

  // 3 symmetric upstairs windows (centre one above the door)
  const ww = Math.min(1.0, w * 0.17), wh = 1.85;
  for (const cx of [-w * 0.3, 0, w * 0.3])
    shutWin(B, cx, GROUND_H + 0.55, ww, wh, zf, cShut);

  if (hasSign) box(B, 0, GROUND_H - 0.5, zf, 1, 0, 0, 1, w * 0.5, 0.36, 0.08, [0.9, 0.88, 0.82]);

  // age stains
  if (age > 0.45) {
    const n = 2 + ((age * 3) | 0);
    for (let i = 0; i < n; i++) {
      const px = (rng() - 0.5) * w * 0.85, py = 1.0 + rng() * (H - 1.8);
      const pw = 0.3 + rng() * 0.6, ph = 0.3 + rng() * 0.5;
      fq(B, px - pw / 2, px + pw / 2, py, py + ph, zf + 0.012, 1, [cStu[0] * 0.72, cStu[1] * 0.72, cStu[2] * 0.7]);
    }
  }

  // hipped tile roof (same scheme as fr_villa_02)
  const rise = 1.5 + rng() * 0.5, ov = 0.42;
  const xo = xs + ov, ze = zf + ov, yT = H;
  const rx = Math.max(0.4, Math.min(xo - ze * 0.55, xo - 0.3));
  const yR = yT + rise;
  const L = Math.hypot(ze, rise);
  quad(R, [-xo, yT, ze], [xo, yT, ze], [rx, yR, 0], [-rx, yR, 0], [0, ze / L, rise / L], cTile);
  quad(R, [-xo, yT, -ze], [xo, yT, -ze], [rx, yR, 0], [-rx, yR, 0], [0, -ze / L, rise / L], [cTile[0] * 0.9, cTile[1] * 0.9, cTile[2] * 0.9]);
  const sl = Math.hypot(rise, xo - rx);
  for (const s of [-1, 1])
    tri(R, [s * xo, yT, ze], [s * xo, yT, -ze], [s * rx, yR, 0], [s * rise / sl, (xo - rx) / sl, 0], [cTile[0] * 0.95, cTile[1] * 0.95, cTile[2] * 0.95]);
  hq(R, -rx, rx, -0.14, 0.14, yR + 0.02, 1, [cTile[0] * 0.65, cTile[1] * 0.65, cTile[2] * 0.65]);
  fq(R, -xo, xo, yT - 0.18, yT, ze, 1, TRIM);
  fq(R, -xo, xo, yT - 0.18, yT, -ze, -1, TRIM);
  for (const s of [-1, 1]) sq(R, -ze, ze, yT - 0.18, yT, s * xo, s, TRIM);

  // attic dormer breaking the front slope: face + gable + window
  if (hasDormer) {
    const zD = ze - 0.55;                          // near the eave, slope is low here
    const yS = yT + rise * (ze - zD) / ze;         // slope height at zD
    const dw2 = 0.95, y0 = yS - 0.25, y1 = yS + 0.75;
    fq(R, -dw2 / 2, dw2 / 2, y0, y1, zD + 0.3, 1, cStu);            // dormer face
    tri(R, [-dw2 / 2 - 0.08, y1, zD + 0.3], [dw2 / 2 + 0.08, y1, zD + 0.3], [0, y1 + 0.42, zD + 0.3], [0, 0, 1], cTile);
    for (const s of [-1, 1]) sq(R, zD - 0.25, zD + 0.3, y0, y1, s * dw2 / 2, s, [cStu[0] * 0.85, cStu[1] * 0.85, cStu[2] * 0.85]);
    fq(R, -0.26, 0.26, y0 + 0.18, y0 + 0.66, zD + 0.315, 1, GLASS);  // dormer window
    box(R, 0, y0 + 0.1, zD + 0.3, 1, 0, 0, 1, 0.6, 0.07, 0.06, TRIM);
  }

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
    sign: hasSign ? { x: 0, y: GROUND_H - 0.46, z: zf + 0.09, nx: 0, nz: 1, w: w * 0.46, h: 0.32 } : null,
    balcony: null,
    pavement: { x: 0, y: 0, z: zf + 0.95, nx: 0, nz: 1, w: w },
    roof: { x: 0, y: yR + 0.1, z: 0, nx: 0, nz: 0, w: 0 },
    wall: { x: -xs - 0.02, y: 2.3, z: 0, nx: -1, nz: 0, w: d * 0.55, h: 2.3 },
  };
  g.userData.slots = slots;
  g.userData = Object.assign(g.userData, { id: META.id, seed: String(opts.seed != null ? opts.seed : 0), floors, tris });
  return { group: g, tris, width: w, depth: d, height: yR + 0.02, floors, slots };
}