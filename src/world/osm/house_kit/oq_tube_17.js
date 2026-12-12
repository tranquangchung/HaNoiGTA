// house_kit/oq_tube_17.js — Old Quarter tube house: MARKET-STALL SHOPHOUSE (PH11 Hàng Da).
// Ground floor: open-front market stall — wooden counter across the facade with
// produce crates on it, striped tarpaulin awning on two posts, goods hanging from
// the awning edge, side door in one pier. Above: plain painted residential wall,
// shuttered windows, AC units. Top: seed variant — single-slope tile roof, or
// flat roof with parapet + water tank. The street-market trade made architectural
// (Hàng Da market hint). ROLE_SPLIT.md v2 §A contract: one file per template,
// fully self-contained (no game imports). Loader (house_kit/_index.js) calls
// build(THREE, {seed, mats}). Origin at footprint centre, +Z = street front,
// Y up, ground y=0. build() never throws on odd seeds; missing/bad template =
// loader falls back to the current generator. Colliders: the loader keeps the
// generator footprint AABB — looks only.
// Variants by seed: floors 2..4, awning colour, produce colours, counter goods,
// AC units, sign y/n, wall paint, roof type (tile slope vs flat+tank), age.
// Shared vertexColors materials.
// Slots (group.userData.slots): sign, balcony (always null), pavement, roof, wall.
export const META = {
  id: 'oq_tube_17', family: 'oq_tube',
  width: [4.6, 6.0], depth: [12, 16], floors: [2, 4], height: [8.5, 15],
};

const FLOOR = 3.3, SHOP_H = 3.2;
const PAINT = [0xb8bcb4, 0xc9c2a4, 0xa8b0bc, 0xb0bcb4];
const AWNING = [0x2e6da4, 0xb03a2e, 0x3a7d44, 0xc7a03a]; // tarpaulin blue/red/green/ochre
const PRODUCE = [0x4a7c2f, 0xc0392b, 0xe67e22, 0x8e6b3a, 0x7d9c3a, 0xd4b03a];
const TILE = [0x9a4a32, 0x8a4030, 0xa5553a];
const SHUT = [0x3a5a78, 0x6b4a32, 0x4a6b52];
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
  const cAw = rgb(AWNING[(rng() * AWNING.length) | 0], 0.9 + rng() * 0.2);
  const cShut = rgb(SHUT[(rng() * SHUT.length) | 0], 0.95 + rng() * 0.15);
  const hasSign = rng() < 0.65;
  const B = arr(), R = arr();

  // shell
  for (const s of [-1, 1]) sq(B, zb, zf, 0, H, s * xs, s, cPaint);
  fq(B, -xs, xs, 0, H, zb, -1, [cPaint[0] * 0.9, cPaint[1] * 0.9, cPaint[2] * 0.9]);
  hq(B, -xs, xs, zb, zf, H - 0.05, 1, [0.2, 0.185, 0.165]);
  for (let f = 0; f < floors - 1; f++) {
    const y0 = SHOP_H + f * FLOOR;
    const j = 1.0 + (rng() - 0.5) * 0.1;
    fq(B, -xs, xs, y0, y0 + FLOOR, zf, 1, [cPaint[0] * j, cPaint[1] * j, cPaint[2] * j]);
  }

  // ground: OPEN stall front — facade in pieces around the opening, no wall across it
  const sw = w * 0.68;                          // stall opening width
  const gap = (w - sw) / 2;                     // pier width each side
  const cf = [cPaint[0] * 0.95, cPaint[1] * 0.95, cPaint[2] * 0.95];
  fq(B, -xs, -sw / 2, 0, SHOP_H, zf, 1, cf);    // left pier
  fq(B, sw / 2, xs, 0, SHOP_H, zf, 1, cf);      // right pier
  fq(B, -sw / 2, sw / 2, 2.7, SHOP_H, zf, 1, cf); // header over the stall
  // recess (stall interior, 0.35 m deep): back, sides, ceiling, floor
  fq(B, -sw / 2, sw / 2, 0.02, 2.7, zf - 0.35, 1, [0.09, 0.085, 0.08]);
  sq(B, zf - 0.35, zf, 0, 2.7, -sw / 2, 1, [0.16, 0.14, 0.12]);
  sq(B, zf - 0.35, zf, 0, 2.7, sw / 2, -1, [0.16, 0.14, 0.12]);
  hq(B, -sw / 2, sw / 2, zf - 0.35, zf, 2.7, -1, [0.18, 0.16, 0.14]);
  hq(B, -sw / 2, sw / 2, zf - 0.35, zf, 0.02, 1, [0.22, 0.2, 0.18]);

  // side door in one pier (back plane of the pier, facing the street)
  const dw = Math.min(0.8, gap - 0.24), dside = rng() < 0.5 ? -1 : 1;
  const dcx = dside * (sw / 2 + gap / 2);
  fq(B, dcx - dw / 2, dcx + dw / 2, 0.05, 2.45, zf + 0.02, 1, WOOD);
  box(B, dcx, 0, zf, 1, 0, 0, 1, dw + 0.3, 0.13, 0.3, CONC); // threshold
  fq(B, dcx + dw / 2 + 0.06, dcx + dw / 2 + 0.3, 1.9, 2.24, zf + 0.02, 1, [0.85, 0.82, 0.7]); // house-number plate

  // wooden counter across the stall front + produce crates on it
  const cw = sw * 0.92;
  box(B, 0, 0, zf, 1, 0, 0, 1, cw, 0.95, 0.55, WOOD);
  const nc = 3 + ((rng() * 3) | 0);
  let cx = -cw / 2 + 0.25;
  for (let i = 0; i < nc && cx < cw / 2 - 0.35; i++) {
    const bw = 0.32 + rng() * 0.2, bh = 0.22 + rng() * 0.14;
    const c = rgb(PRODUCE[(rng() * PRODUCE.length) | 0], 0.85 + rng() * 0.3);
    box(B, cx + bw / 2, 0.95, zf + 0.26, 1, 0, 0, 1, bw, bh, 0.3, c);
    cx += bw + 0.12 + rng() * 0.15;
  }
  if (rng() < 0.7) { // crates stacked on the ground beside the counter
    const gx = -dside * (sw / 2 + 0.32);
    box(B, gx, 0, zf + 0.3, 1, 0, 0, 1, 0.42, 0.34, 0.34, rgb(PRODUCE[(rng() * PRODUCE.length) | 0], 0.8));
    if (rng() < 0.5) box(B, gx, 0.34, zf + 0.3, 1, 0, 0, 1, 0.38, 0.3, 0.3, rgb(PRODUCE[(rng() * PRODUCE.length) | 0], 0.9));
  }

  // striped tarpaulin awning over the stall, on two posts
  const aw0 = -sw / 2 - 0.12, aw1 = sw / 2 + 0.12;
  const yA = 2.72, yB = 2.3, zA = zf + 0.02, zB = zf + 0.95;
  const LA = Math.hypot(zB - zA, yA - yB);
  const nA = [0, (zB - zA) / LA, (yA - yB) / LA];
  const stripes = Math.max(4, ((aw1 - aw0) / 0.5) | 0);
  for (let k = 0; k < stripes; k++) {
    const x0 = aw0 + (aw1 - aw0) * k / stripes, x1 = aw0 + (aw1 - aw0) * (k + 1) / stripes;
    const c = k % 2 ? [cAw[0] * 0.5, cAw[1] * 0.5, cAw[2] * 0.5] : cAw;
    quad(B, [x0, yA, zA], [x1, yA, zA], [x1, yB, zB], [x0, yB, zB], nA, c);
  }
  fq(B, aw0, aw1, yB - 0.2, yB, zB + 0.01, 1, [cAw[0] * 0.5, cAw[1] * 0.5, cAw[2] * 0.5]); // valance
  for (const s of [-1, 1])
    box(B, s * (aw1 - 0.05), 0, zB - 0.07, 1, 0, 0, 1, 0.07, yB - 0.04, 0.07, [0.3, 0.26, 0.2]); // posts
  const nh = 2 + ((rng() * 3) | 0); // goods hanging from the awning edge
  for (let i = 0; i < nh; i++) {
    const hx = aw0 + 0.2 + rng() * (aw1 - aw0 - 0.4);
    const hw = 0.18 + rng() * 0.22, hh = 0.4 + rng() * 0.5;
    fq(B, hx - hw / 2, hx + hw / 2, yB - 0.2 - hh, yB - 0.2, zB + 0.015, 1,
      rgb(PRODUCE[(rng() * PRODUCE.length) | 0], 0.7 + rng() * 0.4));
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

  // roof: seed variant — single-slope tile roof, or flat roof + parapet + water tank
  const ov = 0.28, x0 = -xs - ov, x1 = xs + ov;
  const flat = rng() < 0.45;
  let yTop;
  if (!flat) {
    const cTile = rgb(TILE[(rng() * TILE.length) | 0], 0.85 + rng() * 0.3);
    const yF = H + 0.5, yR = H + 0.06, zF = zf + ov, zB2 = zb - ov;
    const LR = Math.hypot(zF - zB2, yF - yR);
    quad(R, [x0, yF, zF], [x1, yF, zF], [x1, yR, zB2], [x0, yR, zB2], [0, (zF - zB2) / LR, (yF - yR) / LR], cTile);
    const rows = Math.max(5, ((zF - zB2) / 0.45) | 0); // tile courses down the slope
    for (let k = 1; k < rows; k++) {
      const f = k / rows;
      const zz = zF + (zB2 - zF) * f, yy = yF + (yR - yF) * f + 0.015;
      hq(R, x0, x1, zz - 0.02, zz + 0.02, yy, 1, [cTile[0] * 0.6, cTile[1] * 0.6, cTile[2] * 0.6]);
    }
    fq(R, x0, x1, H - 0.02, yF + 0.03, zF + 0.02, 1, [cTile[0] * 0.7, cTile[1] * 0.7, cTile[2] * 0.7]); // fascia
    for (const s of [-1, 1]) // side trapezoid fills (wall top -> roof slope)
      quad(R, [s * xs, H, zF], [s * xs, H, zB2], [s * xs, yR, zB2], [s * xs, yF, zF], [s, 0, 0],
        [cPaint[0] * 0.8, cPaint[1] * 0.8, cPaint[2] * 0.8]);
    yTop = yF + 0.03;
  } else {
    hq(R, x0, x1, zb - ov, zf + ov, H, 1, [0.45, 0.44, 0.42]); // slab
    fq(R, x0, x1, H, H + 0.35, zf + ov, 1, [cPaint[0] * 0.85, cPaint[1] * 0.85, cPaint[2] * 0.85]);
    fq(R, x0, x1, H, H + 0.3, zb - ov, -1, [cPaint[0] * 0.8, cPaint[1] * 0.8, cPaint[2] * 0.8]);
    for (const s of [-1, 1]) sq(R, zb - ov, zf + ov, H, H + 0.3, s * x1, s, [cPaint[0] * 0.8, cPaint[1] * 0.8, cPaint[2] * 0.8]);
    const tx = (rng() - 0.5) * w * 0.4;
    box(R, tx, H, zf - 1.3, 1, 0, 0, 1, 0.9, 0.75, 0.9, [0.72, 0.72, 0.7]); // water tank
    yTop = H + 0.35;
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
    sign: hasSign ? { x: 0, y: SHOP_H + 0.16, z: zf + 0.13, nx: 0, nz: 1, w: w * 0.67, h: 0.45 } : null,
    balcony: null,
    pavement: { x: 0, y: 0, z: zf + 1.0, nx: 0, nz: 1, w: w },
    roof: { x: 0, y: yTop + 0.1, z: flat ? 0 : (zf + zb) / 2, nx: 0, nz: 0, w: 0 },
    wall: { x: -xs - 0.02, y: 2.4, z: 0, nx: -1, nz: 0, w: d * 0.6, h: 2.6 },
  };
  g.userData.slots = slots;
  g.userData = Object.assign(g.userData, { id: META.id, seed: String(opts.seed != null ? opts.seed : 0), floors, tris });
  return { group: g, tris, width: w, depth: d, height: yTop, floors, slots };
}