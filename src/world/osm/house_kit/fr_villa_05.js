// house_kit/fr_villa_05.js — French colonial shophouse block, 3 wide storeys.
// ROLE_SPLIT.md v2 §A contract: one file per template, fully self-contained
// (no game imports). Loader calls build(THREE, { seed, mats }) ->
// { group, tris, width, depth, height, floors, slots }. Origin at footprint
// centre, +Z = street front, Y up, ground y=0. Never throws; missing/bad =
// loader falls back to the current generator. Colliders unchanged (loader-side).
// Character: the wide one (8-11 m) — ground-floor loggia with 3 piers and
// 2 segmental-arch openings over a recessed shopfront, gallery balcony across
// floors 2-3, tall shuttered windows, sign band on the spandrel, cornice,
// flat roof with parapet. Seed variants: stucco/shutter colour, loggia pier
// count fixed 3, balcony y/n, sign y/n, age. Two cached shared materials.
export const META = {
  id: 'fr_villa_05', family: 'fr_villa',
  width: [8, 11], depth: [11, 16], floors: [3, 3], height: [10.0, 10.6],
};

const GROUND_H = 3.8, UP_H = 3.0;
const STUCCO = [0xe4d8b0, 0xdcc9a0, 0xe8e0c8, 0xd4cbb4, 0xe0d0bc];
const SHUT = [0x1f3a26, 0x1a2a4a, 0x4a2a1f, 0x26303a];
const TRIM = [0.88, 0.86, 0.8], WOOD = [0.2, 0.14, 0.1], GLASS = [0.11, 0.15, 0.19], IRON = [0.15, 0.17, 0.19];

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
    roof: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }),
  };
  return _m;
}

function tallWin(A, cx, y0, ww, wh, zf, cShut) {
  box(A, cx, y0 - 0.07, zf, 1, 0, 0, 1, ww + 0.18, wh + 0.12, 0.06, TRIM);
  fq(A, cx - ww / 2, cx + ww / 2, y0, y0 + wh, zf + 0.065, 1, GLASS);
  const sw = Math.min(0.46, ww * 0.44);
  for (const s of [-1, 1]) {
    const sx = cx + s * (ww / 2 + 0.1 + sw / 2);
    fq(A, sx - sw / 2, sx + sw / 2, y0 - 0.06, y0 + wh + 0.06, zf + 0.028, 1, cShut);
    for (let k = 1; k <= 2; k++) {
      const yy = y0 - 0.06 + (wh + 0.12) * k / 3;
      fq(A, sx - sw / 2 + 0.05, sx + sw / 2 - 0.05, yy, yy + 0.05, zf + 0.042, 1, [cShut[0] * 1.6, cShut[1] * 1.6, cShut[2] * 1.6]);
    }
  }
}

function gallery(A, y, bw, zf) {
  box(A, 0, y, zf, 1, 0, 0, 1, bw, 0.12, 0.85, [0.55, 0.53, 0.5]);
  box(A, 0, y + 0.7, zf + 0.8, 1, 0, 0, 1, bw, 0.07, 0.07, IRON);
  const nb = Math.max(8, Math.round(bw / 0.6));
  for (let k = 0; k <= nb; k++) {
    const bx = -bw / 2 + bw * k / nb;
    fq(A, bx - 0.02, bx + 0.02, y + 0.12, y + 0.7, zf + 0.82, 1, IRON);
  }
}

export function build(THREE, opts) {
  opts = opts || {};
  const rng = mulberry32(seedOf((opts.seed != null ? opts.seed : 0) + ':' + META.id));
  const [w0, w1] = META.width;
  const w = w0 + rng() * (w1 - w0);
  const d = META.depth[0] + rng() * (META.depth[1] - META.depth[0]);
  const floors = 3;
  const H = GROUND_H + 2 * UP_H;                    // 9.8
  const zf = d / 2, zb = -d / 2, xs = w / 2;
  const age = rng();
  const mul = 1.0 - age * 0.1 + rng() * 0.08;
  const cStu = rgb(STUCCO[(rng() * STUCCO.length) | 0], mul);
  const cBase = [cStu[0] * 0.78, cStu[1] * 0.78, cStu[2] * 0.78];
  const cShut = rgb(SHUT[(rng() * SHUT.length) | 0], 1);
  const hasB2 = rng() < 0.85, hasB3 = rng() < 0.8;
  const hasSign = rng() < 0.9;
  const B = arr(), R = arr();

  for (const s of [-1, 1]) {
    sq(B, zb, zf, 0, H, s * xs, s, cStu);
  }
  fq(B, -xs, xs, 0, H, zb, -1, [cStu[0] * 0.9, cStu[1] * 0.9, cStu[2] * 0.9]);
  hq(B, -xs, xs, zb, zf, H - 0.05, 1, [0.3, 0.29, 0.27]);
  box(B, 0, H - 0.16, zf, 1, 0, 0, 1, w + 0.16, 0.16, 0.12, TRIM);   // cornice

  // ---- ground floor: recessed shopfront + loggia (3 piers, 2 arch openings)
  const zr = zf - 1.35;                              // recessed shopfront plane
  fq(B, -xs, xs, 0, GROUND_H, zr, 1, [cStu[0] * 0.92, cStu[1] * 0.92, cStu[2] * 0.92]);
  fq(B, -xs, xs, 0, 0.7, zr + 0.01, 1, cBase);       // recessed plinth
  // shop glazing + 2 doors on the recessed plane
  const dwW = 1.1;
  for (const s of [-1, 1]) {
    const dcx = s * w * 0.16;
    fq(B, dcx - dwW / 2, dcx + dwW / 2, 0.7, 2.7, zr + 0.02, 1, WOOD);
    const g0 = s < 0 ? -xs + 0.5 : dcx + dwW / 2 + 0.35, g1 = s < 0 ? dcx - dwW / 2 - 0.35 : xs - 0.5;
    if (g1 - g0 > 0.8) {
      fq(B, g0, g1, 0.9, 2.6, zr + 0.03, 1, GLASS);
    }
  }
  fq(B, -xs + 0.3, xs - 0.3, 2.75, 2.95, zr + 0.015, 1, TRIM);       // recessed header band
  // loggia: soffit slab + 3 piers + spandrels with segmental arch rings
  const soY = GROUND_H - 0.16;
  hq(B, -xs, xs, zr, zf, soY, -1, [cStu[0] * 0.8, cStu[1] * 0.8, cStu[2] * 0.8]);   // soffit
  fq(B, -xs, xs, soY, GROUND_H, zf, 1, cStu);                                        // fascia
  const pierX = [-xs + 0.3, 0, xs - 0.3];
  for (const px of pierX) {
    box(B, px, 0, zf - 0.65, 1, 0, 0, 1, 0.6, soY, 1.3, cStu);
  }
  // spandrel + arch ring over each opening (between adjacent piers)
  const oY = 2.75;                             // springing line
  for (let k = 0; k < 2; k++) {
    const x0 = pierX[k] + 0.3, x1 = pierX[k + 1] - 0.3;
    const ocx = (x0 + x1) / 2, ow = x1 - x0;
    fq(B, x0, x1, oY, soY, zf, 1, cStu);                     // spandrel panel
    const r = ow / 2, th = 0.16, rise = 0.5;
    for (let j = 0; j < 4; j++) {                                 // arch ring: 4 band quads
      const a0 = Math.PI * (3 - j) / 4, a1 = Math.PI * (4 - j) / 4;
      const p = (a, rr) => [ocx + Math.cos(a) * rr, oY + Math.sin(a) * rise * (rr === r ? 1 : (r + th) / r), zf + 0.02];
      quad(B, p(a0, r), p(a1, r), p(a1, r + th), p(a0, r + th), [0, 0, 1], TRIM);
    }
  }
  // upper storeys facade above the loggia
  fq(B, -xs, xs, GROUND_H, H, zf, 1, cStu);

  // tall shuttered windows on floors 2-3: count scales with width
  const nWin = w > 9.2 ? 4 : 3;
  const ww = Math.min(1.1, (w - 1.2) / nWin - 0.7), wh = 1.9;
  for (let f = 0; f < 2; f++) {
    const y0 = GROUND_H + f * UP_H + 0.5;
    for (let k = 0; k < nWin; k++) {
      const cx = -w / 2 + (k + 0.5) * (w / nWin);
      tallWin(B, cx, y0, ww, wh, zf, cShut);
    }
  }

  // galleries on floors 2-3
  let balc = null;
  const bw = w * 0.96;
  if (hasB2) { gallery(B, GROUND_H - 0.1, bw, zf); balc = { x: 0, y: GROUND_H + 0.02, z: zf + 0.45, nx: 0, nz: 1, w: bw }; }
  if (hasB3) gallery(B, GROUND_H + UP_H - 0.1, bw, zf);

  // sign band behind the gallery rail (classic colonial placement)
  if (hasSign) box(B, 0, GROUND_H + 0.02, zf, 1, 0, 0, 1, w * 0.8, 0.34, 0.1, [0.9, 0.88, 0.82]);

  // age stains
  if (age > 0.4) {
    const n = 3 + ((age * 3) | 0);
    for (let i = 0; i < n; i++) {
      const px = (rng() - 0.5) * w * 0.9, py = 1.2 + rng() * (H - 2);
      const pw = 0.4 + rng() * 0.8, ph = 0.3 + rng() * 0.6;
      fq(B, px - pw / 2, px + pw / 2, py, py + ph, zf + 0.012, 1, [cStu[0] * 0.72, cStu[1] * 0.72, cStu[2] * 0.7]);
    }
  }

  // flat roof: parapet + cap
  const pH = 0.55;
  fq(R, -xs, xs, H, H + pH, zf, 1, cStu);
  fq(R, -xs, xs, H, H + pH, zb, -1, [cStu[0] * 0.9, cStu[1] * 0.9, cStu[2] * 0.9]);
  for (const s of [-1, 1]) sq(R, zb, zf, H, H + pH, s * xs, s, cStu);
  hq(R, -xs - 0.06, xs + 0.06, zb - 0.06, zf + 0.06, H + pH, 1, TRIM);
  hq(R, -xs, xs, zb, zf, H + 0.02, 1, [0.32, 0.31, 0.29]);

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
    sign: hasSign ? { x: 0, y: GROUND_H + 0.06, z: zf + 0.11, nx: 0, nz: 1, w: w * 0.76, h: 0.3 } : null,
    balcony: balc,
    pavement: { x: 0, y: 0, z: zf + 1.0, nx: 0, nz: 1, w: w },
    roof: { x: 0, y: H + pH + 0.05, z: 0, nx: 0, nz: 0, w: 0 },
    wall: { x: xs + 0.02, y: 3.0, z: 0, nx: 1, nz: 0, w: d * 0.5, h: 3.2 },
  };
  g.userData.slots = slots;
  g.userData = Object.assign(g.userData, { id: META.id, seed: String(opts.seed != null ? opts.seed : 0), floors, tris });
  return { group: g, tris, width: w, depth: d, height: H + pH, floors, slots };
}