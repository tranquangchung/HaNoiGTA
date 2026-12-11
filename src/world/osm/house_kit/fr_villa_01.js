// house_kit/fr_villa_01.js — French colonial shophouse, 2 storeys, arched door.
// ROLE_SPLIT.md v2 §A contract: one file per template, fully self-contained
// (no game imports). Loader calls build(THREE, { seed, mats }) ->
// { group, tris, width, depth, height, floors, slots }. Origin at footprint
// centre, +Z = street front, Y up, ground y=0. Never throws; missing/bad =
// loader falls back to the current generator. Colliders unchanged (loader-side).
// Character: stucco box, rusticated ground band, arched door with fanlight
// (tri fan), 2 tall louvered-shutter windows upstairs, full-width iron balcony,
// string course + cornice, flat roof with parapet. Seed variants: stucco colour,
// shutter colour, balcony y/n, sign y/n, age. Two module-cached shared materials.
export const META = {
  id: 'fr_villa_01', family: 'fr_villa',
  width: [4.5, 6.0], depth: [12, 17], floors: [2, 2], height: [7.0, 7.6],
};

const GROUND_H = 3.6, UP_H = 3.2;
const STUCCO = [0xe8dfc8, 0xdccfae, 0xc9d4c2, 0xc4d2dc, 0xe2c8bc, 0xd8d2c0];
const SHUT = [0x1f3a26, 0x1a2a4a, 0x4a2a1f, 0x26303a];
const TRIM = [0.86, 0.84, 0.78], WOOD = [0.2, 0.14, 0.1], GLASS = [0.11, 0.15, 0.19], IRON = [0.15, 0.17, 0.19];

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

// tall window with louvered shutters + pediment
function tallWin(A, cx, y0, ww, wh, zf, cShut) {
  box(A, cx, y0 - 0.07, zf, 1, 0, 0, 1, ww + 0.18, wh + 0.12, 0.06, TRIM);
  fq(A, cx - ww / 2, cx + ww / 2, y0, y0 + wh, zf + 0.065, 1, GLASS);
  for (let k = 1; k <= 2; k++)
    fq(A, cx - ww / 2, cx + ww / 2, y0 + wh * k / 3, y0 + wh * k / 3 + 0.04, zf + 0.075, 1, TRIM); // glazing bars
  box(A, cx, y0 - 0.15, zf, 1, 0, 0, 1, ww + 0.34, 0.09, 0.14, TRIM);
  box(A, cx, y0 + wh + 0.09, zf, 1, 0, 0, 1, ww + 0.42, 0.16, 0.1, TRIM);   // pediment band
  const sw = Math.min(0.5, ww * 0.46);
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
  const H = GROUND_H + UP_H;                       // 6.8
  const zf = d / 2, zb = -d / 2, xs = w / 2;
  const age = rng();
  const mul = 1.0 - age * 0.1 + rng() * 0.08;
  const cStu = rgb(STUCCO[(rng() * STUCCO.length) | 0], mul);
  const cBase = [cStu[0] * 0.78, cStu[1] * 0.78, cStu[2] * 0.78];
  const cShut = rgb(SHUT[(rng() * SHUT.length) | 0], 1);
  const hasBalcony = rng() < 0.8;
  const hasSign = rng() < 0.85;
  const B = arr(), R = arr();

  // walls + rusticated ground band
  for (const s of [-1, 1]) {
    sq(B, zb, zf, 0, H, s * xs, s, cStu);
    box(B, s * xs, 0, 0, 0, 1, s, 0, d, 0.9, 0.05, cBase);
  }
  fq(B, -xs, xs, 0, H, zb, -1, [cStu[0] * 0.9, cStu[1] * 0.9, cStu[2] * 0.9]);
  fq(B, -xs, xs, 0, 0.9, zf, 1, cBase);            // ground band front
  fq(B, -xs, xs, 0.9, H, zf, 1, cStu);
  hq(B, -xs, xs, zb, zf, H - 0.05, 1, [0.3, 0.29, 0.27]);

  // string course between floors + cornice under parapet
  box(B, 0, GROUND_H - 0.12, zf, 1, 0, 0, 1, w + 0.1, 0.14, 0.09, TRIM);
  box(B, 0, H - 0.18, zf, 1, 0, 0, 1, w + 0.16, 0.18, 0.12, TRIM);

  // arched door: rectangle + tri-fan fanlight + keystone
  const dwW = Math.min(1.3, w * 0.26), dx0 = -dwW / 2, dx1 = dwW / 2, dTop = 2.45;
  fq(B, dx0, dx1, 0.05, dTop, zf + 0.02, 1, WOOD);
  fq(B, -0.025, 0.025, 0.08, dTop - 0.03, zf + 0.035, 1, [WOOD[0] * 0.5, WOOD[1] * 0.5, WOOD[2] * 0.5]);
  box(B, 0, 0, zf, 1, 0, 0, 1, dwW + 0.3, dTop + 0.18, 0.07, TRIM);
  const rArch = dwW / 2 + 0.12, yArch = dTop + 0.18;
  for (let k = 0; k < 3; k++) {                    // fan: half-circle approx (3 tris)
    const a0 = Math.PI * k / 3, a1 = Math.PI * (k + 1) / 3;
    tri(B, [0, yArch, zf + 0.03],
      [Math.cos(a0) * rArch, yArch + Math.sin(a0) * rArch, zf + 0.03],
      [Math.cos(a1) * rArch, yArch + Math.sin(a1) * rArch, zf + 0.03], [0, 0, 1], GLASS);
  }
  for (let k = 0; k <= 3; k++) {                   // arch spokes
    const a = Math.PI * k / 3;
    fq(B, Math.cos(a) * rArch - 0.03, Math.cos(a) * rArch + 0.03, yArch, yArch + Math.sin(a) * rArch, zf + 0.045, 1, TRIM);
  }
  box(B, 0, yArch + rArch - 0.1, zf, 1, 0, 0, 1, 0.22, 0.22, 0.1, TRIM);   // keystone

  // tall shuttered windows upstairs
  const ww = Math.min(1.05, w * 0.2), wh = 2.0;
  for (const s of [-1, 1]) tallWin(B, s * w * 0.26, GROUND_H + 0.55, ww, wh, zf, cShut);
  // ground-floor shop window flanking the door
  const gww = Math.max(0.7, (w - dwW) / 2 - 1.0);
  for (const s of [-1, 1]) {
    const cx = s * (dwW / 2 + 0.45 + gww / 2);
    if (Math.abs(cx) + gww / 2 < xs - 0.2) {
      box(B, cx, 0.85, zf, 1, 0, 0, 1, gww + 0.14, 1.75, 0.05, TRIM);
      fq(B, cx - gww / 2, cx + gww / 2, 0.95, 2.5, zf + 0.055, 1, GLASS);
    }
  }

  // full-width iron balcony
  let balc = null;
  if (hasBalcony) {
    const by = GROUND_H - 0.1, bw = w * 0.94;
    box(B, 0, by, zf, 1, 0, 0, 1, bw, 0.12, 0.85, [0.55, 0.53, 0.5]);
    box(B, 0, by + 0.68, zf + 0.8, 1, 0, 0, 1, bw, 0.07, 0.07, IRON);
    box(B, 0, by + 0.4, zf + 0.8, 1, 0, 0, 1, bw, 0.04, 0.04, IRON);
    const nb = Math.max(6, Math.round(bw / 0.35));
    for (let k = 0; k <= nb; k++) {
      const bx = -bw / 2 + bw * k / nb;
      fq(B, bx - 0.02, bx + 0.02, by + 0.12, by + 0.68, zf + 0.82, 1, IRON);
    }
    for (const s of [-1, 1]) box(B, s * bw / 2, by + 0.12, zf + 0.42, 0, 1, s, 0, 0.85, 0.6, 0.05, IRON);
    balc = { x: 0, y: by + 0.12, z: zf + 0.45, nx: 0, nz: 1, w: bw };
  }

  // sign band over the ground floor
  if (hasSign) box(B, 0, GROUND_H - 0.62, zf, 1, 0, 0, 1, w * 0.8, 0.42, 0.1, [0.9, 0.88, 0.82]);

  // age stains
  if (age > 0.4) {
    const n = 2 + ((age * 3) | 0);
    for (let i = 0; i < n; i++) {
      const px = (rng() - 0.5) * w * 0.85, py = 1.2 + rng() * (H - 2);
      const pw = 0.3 + rng() * 0.6, ph = 0.3 + rng() * 0.5;
      fq(B, px - pw / 2, px + pw / 2, py, py + ph, zf + 0.012, 1, [cStu[0] * 0.7, cStu[1] * 0.7, cStu[2] * 0.68]);
    }
  }

  // flat roof: parapet front/back/sides + cap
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
    sign: hasSign ? { x: 0, y: GROUND_H - 0.58, z: zf + 0.11, nx: 0, nz: 1, w: w * 0.76, h: 0.38 } : null,
    balcony: balc,
    pavement: { x: 0, y: 0, z: zf + 1.0, nx: 0, nz: 1, w: w },
    roof: { x: 0, y: H + pH + 0.05, z: 0, nx: 0, nz: 0, w: 0 },
    wall: { x: xs + 0.02, y: 2.6, z: 0, nx: 1, nz: 0, w: d * 0.55, h: 2.6 },
  };
  g.userData.slots = slots;
  g.userData = Object.assign(g.userData, { id: META.id, seed: String(opts.seed != null ? opts.seed : 0), floors, tris });
  return { group: g, tris, width: w, depth: d, height: H + pH, floors, slots };
}