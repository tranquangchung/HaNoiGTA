// house_kit/oq_tube_16.js — Old Quarter tube house: TIN WORKSHOP (PH03 Hàng Thiếc).
// Ground floor: full-width ribbed roller shutter in galvanised/painted steel,
// corrugated sheets (tôn) leaning against the facade and stacked in bundles —
// the street trade made architectural. Above: plain painted wall, shuttered
// windows, AC units. Top: low single-slope corrugated shed roof (workshop).
// ROLE_SPLIT.md v2 §A contract: one file per template, fully self-contained
// (no game imports). Loader (house_kit/_index.js) calls build(THREE, {seed, mats}).
// Origin at footprint centre, +Z = street front, Y up, ground y=0. build() never
// throws on odd seeds; missing/bad template = loader falls back to the current
// generator. Colliders: the loader keeps the generator footprint AABB — looks only.
// Variants by seed: floors 2..4, shutter steel colour, sheet lean count/colours,
// AC units, sign y/n, wall paint, age/rust. Shared vertexColors materials.
// Slots (group.userData.slots): sign, balcony (always null), pavement, roof, wall.
export const META = {
  id: 'oq_tube_16', family: 'oq_tube',
  width: [4.6, 6.0], depth: [13, 17], floors: [2, 4], height: [8.5, 16],
};

const FLOOR = 3.3, SHOP_H = 3.2;
const PAINT = [0xb8bcb4, 0xc9c2a4, 0xa8b0bc, 0xb0bcb4];
const STEEL = [0x9aa4ab, 0x8b959c, 0xa9b1b5, 0x5b7d8a, 0x4f6e7a]; // zinc + painted sheet
const RUST = [0x8a5a3c, 0x7a4a30];
const GLASS = [0.1, 0.14, 0.18], WOOD = [0.22, 0.16, 0.1], CONC = [0.52, 0.5, 0.47];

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
// Upper window: frame strip + glass + muntin + sill, optional shutters.
function win(A, cx, y0, ww, wh, zf, cShut) {
  fq(A, cx - ww / 2 - 0.08, cx + ww / 2 + 0.08, y0 - 0.06, y0 + wh + 0.06, zf + 0.02, 1, [0.3, 0.28, 0.26]);
  fq(A, cx - ww / 2, cx + ww / 2, y0, y0 + wh, zf + 0.035, 1, GLASS);
  fq(A, cx - 0.03, cx + 0.03, y0, y0 + wh, zf + 0.04, 1, [0.3, 0.28, 0.26]);
  box(A, cx, y0 - 0.16, zf, 1, 0, 0, 1, ww + 0.3, 0.08, 0.12, CONC);
  if (!cShut) return;
  for (const s of [-1, 1]) {
    const sx = cx + s * (ww / 2 + 0.1 + 0.21);
    fq(A, sx - 0.21, sx + 0.21, y0 - 0.04, y0 + wh + 0.04, zf + 0.03, 1, cShut);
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
  const age = 0.3 + rng() * 0.6;
  const mul = 1.04 - age * 0.2 + rng() * 0.08;
  const cPaint = rgb(PAINT[(rng() * PAINT.length) | 0], mul);
  const cSteel = rgb(STEEL[(rng() * STEEL.length) | 0], 0.9 + rng() * 0.2);
  const cShut = rgb(STEEL[(rng() * STEEL.length) | 0], 0.95 + rng() * 0.15);
  const cRust = rgb(RUST[(rng() * RUST.length) | 0], 0.85 + rng() * 0.3);
  const hasSign = rng() < 0.65;
  const B = arr(), R = arr();

  // shell
  for (const s of [-1, 1]) sq(B, zb, zf, 0, H, s * xs, s, cPaint);
  fq(B, -xs, xs, 0, H, zb, -1, [cPaint[0] * 0.9, cPaint[1] * 0.9, cPaint[2] * 0.9]);
  hq(B, -xs, xs, zb, zf, H - 0.05, 1, [0.2, 0.185, 0.165]);
  fq(B, -xs, xs, 0, SHOP_H, zf, 1, [cPaint[0] * 0.95, cPaint[1] * 0.95, cPaint[2] * 0.95]);
  for (let f = 0; f < floors - 1; f++) {
    const y0 = SHOP_H + f * FLOOR;
    const j = 1.0 + (rng() - 0.5) * 0.1;
    fq(B, -xs, xs, y0, y0 + FLOOR, zf, 1, [cPaint[0] * j, cPaint[1] * j, cPaint[2] * j]);
  }

  // ground: full-width ribbed roller shutter (the workshop bay) + side door
  const dw = Math.min(1.0, w * 0.16), dcx = xs - dw / 2 - 0.35;
  const sx0 = -xs + 0.25, sx1 = dcx - dw / 2 - 0.3;                 // shutter opening
  if (sx1 - sx0 > 1.4) {
    box(B, (sx0 + sx1) / 2, 0, zf, 1, 0, 0, 1, sx1 - sx0 + 0.22, 2.85, 0.1, [0.4, 0.39, 0.37]);
    fq(B, sx0, sx1, 0.05, 2.66, zf + 0.05, 1, cSteel);
    const ribs = Math.max(6, ((sx1 - sx0) / 0.3) | 0);              // corrugation ribs
    for (let k = 1; k < ribs; k++) {
      const xx = sx0 + (sx1 - sx0) * k / ribs;
      fq(B, xx - 0.035, xx + 0.035, 0.08, 2.63, zf + 0.065, 1, [cSteel[0] * 0.62, cSteel[1] * 0.62, cSteel[2] * 0.62]);
    }
    fq(B, sx0, sx1, 2.3, 2.66, zf + 0.07, 1, [cSteel[0] * 0.8, cSteel[1] * 0.8, cSteel[2] * 0.8]); // head band
    hq(B, sx0, sx1, zf + 0.06, zf + 0.55, 0.02, 1, [0.3, 0.29, 0.28]); // apron
    if (rng() < 0.7) {                                               // rust blooms on the shutter
      const nr = 1 + ((age * 3) | 0);
      for (let i = 0; i < nr; i++) {
        const rx = sx0 + rng() * (sx1 - sx0 - 0.5), ry = 0.1 + rng() * 1.6, rw = 0.3 + rng() * 0.6, rh = 0.25 + rng() * 0.5;
        fq(B, rx, rx + rw, ry, ry + rh, zf + 0.055, 1, cRust);
      }
    }
  }
  fq(B, dcx - dw / 2, dcx + dw / 2, 0.05, 2.45, zf + 0.02, 1, WOOD); // side door
  box(B, dcx, 0, zf, 1, 0, 0, 1, dw + 0.4, 0.15, 0.4, CONC);
  fq(B, dcx + dw / 2 + 0.1, dcx + dw / 2 + 0.38, 1.9, 2.28, zf + 0.02, 1, [0.85, 0.82, 0.7]); // house number plate

  // tôn sheets leaning against the facade (left of the shutter) + stacked bundle
  const leanN = 2 + ((rng() * 3) | 0);
  let lx = -xs + 0.35;
  for (let i = 0; i < leanN && lx < sx0 - 0.3; i++) {
    const sw = 0.55 + rng() * 0.45, sh = 1.9 + rng() * 0.8;
    const c = rgb(STEEL[(rng() * STEEL.length) | 0], 0.85 + rng() * 0.35);
    const x0 = lx, x1 = lx + sw, zt = zf + 0.06, zb2 = zf + 0.42 + rng() * 0.2; // top at wall, foot out
    quad(B, [x0, 0.02, zb2], [x1, 0.02, zb2], [x1, sh, zt], [x0, sh, zt], [0, 0.3, 0.95], c);
    for (let k = 1; k < 4; k++) {                                     // corrugation lines on the sheet
      const xx = x0 + sw * k / 4;
      fq(B, xx - 0.02, xx + 0.02, 0.1, sh - 0.05, (zt + zb2) / 2 + 0.14, 1, [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7]);
    }
    lx += sw + 0.12 + rng() * 0.25;
  }
  if (rng() < 0.6) {                                                  // flat stacked bundle, right corner
    const bw = 0.9 + rng() * 0.5, bh = 0.35 + rng() * 0.3, bx = xs - bw / 2 - 0.2;
    box(B, bx, 0, zf + 0.35, 1, 0, 0, 1, bw, bh, 0.7, [cSteel[0] * 0.8, cSteel[1] * 0.8, cSteel[2] * 0.8]);
    for (let k = 1; k <= 3; k++)
      fq(B, bx - bw / 2 + 0.03, bx + bw / 2 - 0.03, bh * k / 4, bh * k / 4 + 0.04, zf + 0.71, 1, [cSteel[0] * 0.55, cSteel[1] * 0.55, cSteel[2] * 0.55]);
  }

  // upper windows + AC units
  const ww = Math.min(1.05, w * 0.18), wh = 1.5;
  for (let f = 0; f < floors - 1; f++) {
    const y0 = SHOP_H + f * FLOOR + 0.75;
    for (const s of [-1, 1]) win(B, s * w * 0.26, y0, ww, wh, zf, f === 0 || rng() < 0.3 ? cShut : null);
    if (rng() < 0.5) box(B, (rng() < 0.5 ? -1 : 1) * w * 0.32, y0 + 0.35, zf, 1, 0, 0, 1, 0.55, 0.42, 0.28, [0.6, 0.6, 0.58]);
  }

  // sign strip
  if (hasSign) box(B, 0, SHOP_H + 0.12, zf, 1, 0, 0, 1, w * 0.7, 0.5, 0.12, [0.14, 0.13, 0.12]);

  // downpipe + weathering
  box(B, xs - 0.1, 0, zf + 0.06, 1, 0, 0, 1, 0.12, H - 0.3, 0.1, [0.4, 0.42, 0.44]);
  const n = 2 + ((age * 4) | 0);
  for (let i = 0; i < n; i++) {
    const px = (rng() - 0.5) * w * 0.9, py = SHOP_H + 0.4 + rng() * (H - SHOP_H - 1.2);
    const pw = 0.4 + rng() * 1.0, ph = 0.3 + rng() * 0.7;
    fq(B, px - pw / 2, px + pw / 2, py, py + ph, zf + 0.012, 1,
      rng() < 0.5 ? [cPaint[0] * 0.6, cPaint[1] * 0.6, cPaint[2] * 0.58] : [0.42, 0.4, 0.38]);
  }

  // low single-slope corrugated shed roof (sheet steel, falls to the back)
  const ov = 0.28, x0 = -xs - ov, x1 = xs + ov;
  const yF = H + 0.55, yB = H + 0.08, zF = zf + ov, zB = zb - ov;
  const L = Math.hypot(zF - zB, yF - yB);
  quad(R, [x0, yF, zF], [x1, yF, zF], [x1, yB, zB], [x0, yB, zB], [0, (zF - zB) / L, (yF - yB) / L], cSteel);
  const rr = Math.max(8, ((x1 - x0) / 0.34) | 0);                     // corrugation ribs down the slope
  for (let k = 1; k < rr; k++) {
    const xx = x0 + (x1 - x0) * k / rr;
    quad(R, [xx - 0.04, yF + 0.015, zF], [xx + 0.04, yF + 0.015, zF], [xx + 0.04, yB + 0.015, zB], [xx - 0.04, yB + 0.015, zB],
      [0, (zF - zB) / L, (yF - yB) / L], [cSteel[0] * 0.66, cSteel[1] * 0.66, cSteel[2] * 0.66]);
  }
  fq(R, x0, x1, H - 0.02, yF + 0.03, zF + 0.02, 1, [cSteel[0] * 0.75, cSteel[1] * 0.75, cSteel[2] * 0.75]); // front fascia
  for (const s of [-1, 1])                                            // side trapezoid fills (wall top -> roof slope)
    quad(R, [s * xs, H, zF], [s * xs, H, zB], [s * xs, yB, zB], [s * xs, yF, zF], [s, 0, 0], [cPaint[0] * 0.8, cPaint[1] * 0.8, cPaint[2] * 0.8]);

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
    sign: hasSign ? { x: 0, y: SHOP_H + 0.16, z: zf + 0.13, nx: 0, nz: 1, w: w * 0.67, h: 0.45 } : null,
    balcony: null,
    pavement: { x: 0, y: 0, z: zf + 1.0, nx: 0, nz: 1, w: w },
    roof: { x: 0, y: yF + 0.1, z: (zF + zB) / 2, nx: 0, nz: 0, w: 0 },
    wall: { x: -xs - 0.02, y: 2.4, z: 0, nx: -1, nz: 0, w: d * 0.6, h: 2.6 },
  };
  g.userData.slots = slots;
  g.userData = Object.assign(g.userData, { id: META.id, seed: String(opts.seed != null ? opts.seed : 0), floors, tris });
  return { group: g, tris, width: w, depth: d, height: yF + 0.03, floors, slots };
}