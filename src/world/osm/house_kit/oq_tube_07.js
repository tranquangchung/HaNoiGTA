// house_kit/oq_tube_07.js — Old Quarter tube house: painted ground, timber upper.
// The classic "sơn tầng một, gỗ tầng trên" mix: painted masonry shopfront below,
// dark timber plank banding above, timber balcony with slat rails, shutters on
// the first upper floor, tiled gable roof.
// ROLE_SPLIT.md v2 §A contract: one file per template, fully self-contained
// (no game imports). Loader (house_kit/_index.js) calls build(THREE, {seed, mats}).
// Origin at footprint centre, +Z = street front, Y up, ground y=0. build() never
// throws on odd seeds; missing/bad template = loader falls back to the current
// generator. Colliders: the loader keeps the generator footprint AABB — looks only.
// Variants by seed: floors 2..5, ground paint colour, timber tone, balcony y/n,
// sign y/n, age, shutter colour. Shared vertexColors materials.
// Slots (group.userData.slots): sign, balcony (nullable), pavement, roof, wall.
export const META = {
  id: 'oq_tube_07', family: 'oq_tube',
  width: [4.0, 5.2], depth: [13, 18], floors: [2, 5], height: [6.5, 17.5],
};

const FLOOR = 3.3, SHOP_H = 3.2;
const PAINT = [0xc4b898, 0xa8b4bc, 0xd0c2a8, 0xb0bcb4];
const WOOD = [0.2, 0.15, 0.1];        // door / frames
const TIMBER = 0x4a382a;              // upper-story plank base colour
const SHUTTER = [0x4a6a52, 0x3d5a72, 0x57656d];
const TILE = [0x8a5a42, 0x75685c, 0x9a6a4a];
const GLASS = [0.1, 0.14, 0.18], CONC = [0.52, 0.5, 0.47];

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
// Upper window set into timber: frame + glass + optional shutter panels.
function win(A, cx, y0, ww, wh, zf, cShut) {
  fq(A, cx - ww / 2 - 0.08, cx + ww / 2 + 0.08, y0 - 0.06, y0 + wh + 0.06, zf + 0.05, 1, WOOD);
  fq(A, cx - ww / 2, cx + ww / 2, y0, y0 + wh, zf + 0.065, 1, GLASS);
  fq(A, cx - 0.03, cx + 0.03, y0, y0 + wh, zf + 0.07, 1, WOOD);
  if (!cShut) return;
  for (const s of [-1, 1]) {
    const sx = cx + s * (ww / 2 + 0.1 + 0.21);
    fq(A, sx - 0.21, sx + 0.21, y0 - 0.04, y0 + wh + 0.04, zf + 0.055, 1, cShut);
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
  const age = 0.3 + rng() * 0.65;
  const mul = 1.04 - age * 0.2 + rng() * 0.08;
  const cPaint = rgb(PAINT[(rng() * PAINT.length) | 0], mul);
  const tMul = 0.9 + rng() * 0.3;
  const cTimber = rgb(TIMBER, tMul);
  const cShut = rgb(SHUTTER[(rng() * SHUTTER.length) | 0], 0.95 + rng() * 0.15);
  const cTile = rgb(TILE[(rng() * TILE.length) | 0], 0.9 + rng() * 0.2);
  const hasBalcony = floors >= 3 && rng() < 0.6;
  const hasSign = rng() < 0.75;
  const B = arr(), R = arr();

  // shell: sides + back + cap
  for (const s of [-1, 1]) sq(B, zb, zf, 0, H, s * xs, s, cPaint);
  fq(B, -xs, xs, 0, H, zb, -1, [cPaint[0] * 0.9, cPaint[1] * 0.9, cPaint[2] * 0.9]);
  hq(B, -xs, xs, zb, zf, H - 0.05, 1, [0.2, 0.185, 0.165]);

  // ground floor: painted masonry
  fq(B, -xs, xs, 0, SHOP_H, zf, 1, [cPaint[0] * 0.95, cPaint[1] * 0.95, cPaint[2] * 0.95]);
  fq(B, -xs, xs, 0, 0.4, zf + 0.012, 1, [0.3, 0.29, 0.27]);           // dark base strip
  const dw = Math.min(1.0, w * 0.24), dx0 = -dw / 2 - 0.15;
  fq(B, dx0, dx0 + dw, 0.05, 2.4, zf + 0.02, 1, WOOD);                 // door
  fq(B, dx0, dx0 + dw, 2.44, 2.72, zf + 0.02, 1, GLASS);               // fanlight
  box(B, dx0 + dw / 2, 0, zf, 1, 0, 0, 1, dw + 0.5, 0.15, 0.45, CONC); // stoop
  const shx0 = dx0 + dw + 0.35, shx1 = xs - 0.3;                       // shop shutter right
  if (shx1 - shx0 > 0.7) {
    fq(B, shx0, shx1, 0.05, 2.55, zf + 0.02, 1, cShut);
    fq(B, shx0 + 0.05, shx1 - 0.05, 1.3, 1.36, zf + 0.035, 1, [cShut[0] * 0.55, cShut[1] * 0.55, cShut[2] * 0.55]);
  } else {
    fq(B, xs - 1.3, xs - 0.3, 0.6, 2.2, zf + 0.02, 1, GLASS);          // display window
  }

  // upper floors: dark timber plank banding (3 planks per floor) + windows
  const ww = Math.min(0.95, w * 0.2), wh = 1.45;
  for (let f = 0; f < floors - 1; f++) {
    const y0 = SHOP_H + f * FLOOR;
    for (let k = 0; k < 3; k++) {
      const py = y0 + 0.15 + k * (FLOOR - 0.5) / 3, ph = (FLOOR - 0.5) / 3 - 0.12;
      const j = 0.92 + (rng() - 0.5) * 0.18;
      fq(B, -xs, xs, py, py + ph, zf + 0.012, 1, [cTimber[0] * j, cTimber[1] * j, cTimber[2] * j]);
    }
    fq(B, -xs, xs, y0 + FLOOR - 0.14, y0 + FLOOR - 0.02, zf + 0.02, 1, [cTimber[0] * 0.6, cTimber[1] * 0.6, cTimber[2] * 0.6]); // floor-line beam
    const wy = y0 + 0.9;
    for (const s of [-1, 1]) win(B, s * w * 0.24, wy, ww, wh, zf + 0.012, f === 0 && rng() < 0.7 ? cShut : null);
  }

  // sign strip above the shopfront
  if (hasSign) box(B, 0, SHOP_H + 0.1, zf + 0.03, 1, 0, 0, 1, w * 0.66, 0.46, 0.12, [0.16, 0.13, 0.1]);

  // timber balcony in front of floor 1
  let balc = null;
  if (hasBalcony) {
    const by = SHOP_H + FLOOR - 0.12, bw = w * 0.78;
    box(B, 0, by, zf, 1, 0, 0, 1, bw, 0.12, 0.7, [cTimber[0] * 1.25, cTimber[1] * 1.25, cTimber[2] * 1.25]);
    box(B, 0, by + 0.85, zf + 0.6, 1, 0, 0, 1, bw, 0.09, 0.1, [cTimber[0] * 1.15, cTimber[1] * 1.15, cTimber[2] * 1.15]);
    for (let k = 0; k <= 4; k++) {
      const px = -bw / 2 + 0.08 + (bw - 0.16) * k / 4;
      box(B, px, by + 0.12, zf + 0.6, 1, 0, 0, 1, 0.07, 0.73, 0.07, cTimber);
    }
    balc = { x: 0, y: by + 0.12, z: zf + 0.36, nx: 0, nz: 1, w: bw };
  }

  // downpipe + weathering patches on the timber
  box(B, -xs + 0.1, 0, zf + 0.06, 1, 0, 0, 1, 0.11, H - 0.3, 0.09, [0.36, 0.38, 0.4]);
  const n = 2 + ((age * 3) | 0);
  for (let i = 0; i < n; i++) {
    const px = (rng() - 0.5) * w * 0.86, py = SHOP_H + 0.5 + rng() * (H - SHOP_H - 1.4);
    const pw = 0.35 + rng() * 0.8, ph = 0.25 + rng() * 0.6;
    fq(B, px - pw / 2, px + pw / 2, py, py + ph, zf + 0.03, 1, [cTimber[0] * 0.5, cTimber[1] * 0.5, cTimber[2] * 0.5]);
  }

  // tiled gable roof
  const rise = 0.9 + rng() * 0.1, ov = 0.3;
  const x0 = -xs - ov, x1 = xs + ov, ze = zf + ov, yR = H + rise;
  const L = Math.hypot(ze, rise);
  quad(R, [x0, H, ze], [x1, H, ze], [x1, yR, 0], [x0, yR, 0], [0, ze / L, rise / L], cTile);
  quad(R, [x0, H, -ze], [x1, H, -ze], [x1, yR, 0], [x0, yR, 0], [0, ze / L, -rise / L], [cTile[0] * 0.92, cTile[1] * 0.92, cTile[2] * 0.92]);
  for (const s of [-1, 1])
    tri(R, [s * xs, H, ze], [s * xs, H, -ze], [s * xs, yR, 0], [s, 0, 0], [cTimber[0] * 1.2, cTimber[1] * 1.2, cTimber[2] * 1.2]);
  hq(R, x0, x1, -0.13, 0.13, yR + 0.02, 1, [cTile[0] * 0.7, cTile[1] * 0.7, cTile[2] * 0.7]);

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
    sign: hasSign ? { x: 0, y: SHOP_H + 0.14, z: zf + 0.1, nx: 0, nz: 1, w: w * 0.63, h: 0.42 } : null,
    balcony: balc,
    pavement: { x: 0, y: 0, z: zf + 1.0, nx: 0, nz: 1, w: w },
    roof: { x: 0, y: yR + 0.1, z: 0, nx: 0, nz: 0, w: 0 },
    wall: { x: -xs - 0.02, y: 2.4, z: 0, nx: -1, nz: 0, w: d * 0.6, h: 2.6 },
  };
  g.userData.slots = slots;
  g.userData = Object.assign(g.userData, { id: META.id, seed: String(opts.seed != null ? opts.seed : 0), floors, tris });
  return { group: g, tris, width: w, depth: d, height: H + rise, floors, slots };
}