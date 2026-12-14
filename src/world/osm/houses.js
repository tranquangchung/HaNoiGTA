// houses.js — nhà ống (tube-house) pass for ?map=osm (BRIEF_OSM_LOOK part A).
// Each OSM building footprint is split into 3.5–5 m street-facing units; every unit
// gets its own height (±1–2 floors, 3.3 m each), its own Hanoi paint tint, a weathered
// ground floor (open shopfront / roll-up shutter), a sign strip from a 16-cell
// Vietnamese atlas, balconies, AC boxes, plants, tiled gable roofs in the Old Quarter
// and flat roofs with parapets + instanced inox water tanks outside.
// Budget: merged per tile into 4 plain meshes (body/roof reuse mats.wall & mats.roof,
// sign/shop/trim are vertex-colour + atlas) + 1 InstancedMesh for tanks. Atlas and
// materials are module-cached (built once per page). Deterministic: all randomness
// comes from hash01-seeded mulberry32 per building/unit.
// Map data (c) OpenStreetMap contributors, ODbL.

import { mulberry32 } from '../../core/00_const.js';
import { buildShopfronts } from './shopfront.js';
import { buildFlags } from './flags.js';
import { profileAt, hexOf } from './profiles.js';
import { segAllowed } from './zones.js'; // ZN00: shop-sign / shopfront rule gate
import { createAccessIndex, alleyPlan } from './zone_alley_default.js'; // ZP01: alley_default access index + plan
import { tubePlan } from './zone_tube.js'; // ZP02: tube-zone restyle plan (WAVE 16; also registers the handler via index.js)

const FLOOR = 3.3;      // m per floor
const SHOP_H = 3.2;     // ground-floor shopfront band
// Old Quarter (Phố cổ) extent: Hàng Đậu..Hàng Bông (z), Phùng Hưng..Trần Quang Khải (x)
const OQ_BOX = { x0: -560, x1: 230, z0: -1130, z1: -240 };
const inOQ = (x, z) => x > OQ_BOX.x0 && x < OQ_BOX.x1 && z > OQ_BOX.z0 && z < OQ_BOX.z1;
const inGP12 = (x, z) => x >= -130 && x <= 300 && z >= -700 && z <= -545; // GP12: corner window Trần Quang Khải / Lương Ngọc Quyến (signs anchor to the same OSM buildings)
const BLOCK_AREA = 600; // m² above which a footprint stays a plain block

// Hanoi paints: imperial yellow, kem, pale green, pink, ivory, stained cement…
const PAINT = [0xd9b64a, 0xeee2c4, 0xb9cda4, 0xe9c3bd, 0xf1ecdc, 0x9d988b,
  0xa8c0cc, 0xc7a878, 0x93a68f, 0xd8cfae];
const PAINT_OQ = [0xc2a44e, 0xdccfa8, 0xa8bd92, 0xd3aca4, 0xe4dcc4, 0x8f8a7d,
  0x93aab6, 0xb89a68, 0x84977f, 0xc0a86e];
const SHUTTER_COLS = [0x2f6ea5, 0x57656d, 0x6a5648, 0x4a6a52, 0x7a4a3a, 0x3f5a7a];
const GOODS_COLS = [0x9c4a2f, 0x3f6b4a, 0x35608f, 0xb98d4f, 0xa8875a, 0xb5442e, 0x6b7a3f]; // crates / bottles / produce
const AWNING_COLS = [0x2f6ea5, 0x3f7a52, 0xa8322a, 0xc9b280, 0x4a6fa5, 0x8a3a2e];
const ROOF_TILE = [0x8a5a42, 0x9a6a4a, 0x75685c, 0xa05840]; // weathered OQ tiles
const ROOF_TON = [0x7a8288, 0x8a9298, 0x6e767c];            // corrugated patches
const FLAT_ROOF = [0x8f8b80, 0x84807a, 0x9a968a];           // concrete caps
const TANK_COLS = [0xb8bcc0, 0x9aa4ac, 0x3a5f8a, 0x2a2a2e, 0x8a5a3a];
const AC_COLS = [0xd8d8d0, 0xc4c8c4, 0xe4e4dc];
const IRON = [0.16, 0.18, 0.2];
const LEAF = [0x4c8a3f, 0x3f7a52, 0x5f9e4a];

// 16 sign cells (4×4 grid of 256×64): [name, bg, fg]
const SIGN_NAMES = [
  ['PHỞ BÒ', 0xb3402a, 0xffe9b0], ['BÚN CHẢ', 0x2c6e49, 0xfff3d6],
  ['CÀ PHÊ', 0x4a2c17, 0xe8c07a], ['TẠP HÓA', 0x1f5fa8, 0xffffff],
  ['BIA HƠI', 0x8a1f2d, 0xffd166], ['VÀNG BẠC', 0xd9a441, 0x4a2c17],
  ['ĐIỆN THOẠI', 0x123f7a, 0xcfe4ff], ['SỬA XE', 0x3a3f45, 0xffd166],
  ['NHÀ NGHỈ', 0x2e5c8a, 0xffffff], ['CẮT TÓC', 0x7a1f2d, 0xffe9b0],
  ['BÁNH MÌ', 0xc2410c, 0xfff3d6], ['QUẦN ÁO', 0x5b3a8e, 0xe8d9ff],
  ['HẢI SẢN', 0x0f6e6e, 0xeaffea], ['KARAOKE', 0x8e1f5b, 0xffd6ec],
  ['SỬA ĐỒNG HỒ', 0x37474f, 0xffe9b0], ['TRÀ ĐÁ', 0x2e7d32, 0xeaffea],
];

// ---------------- small helpers ----------------------------------------------

function hash01(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}

function arr() { return { pos: [], nrm: [], uv: [], col: [], idx: [] }; }

// One quad p0..p3, explicit normal, uv rect, rgb tint (materials are vertexColors).
function quad(A, p0, p1, p2, p3, nx, ny, nz, u0, v0, u1, v1, c) {
  const b = A.pos.length / 3;
  A.pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2],
    p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
  A.nrm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
  A.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
  A.col.push(c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]);
  // wind so the geometric face normal agrees with the shading normal: the
  // materials are DoubleSide, which flips normals on back faces (dark walls)
  const e1x = p1[0] - p0[0], e1y = p1[1] - p0[1], e1z = p1[2] - p0[2];
  const e2x = p2[0] - p0[0], e2y = p2[1] - p0[1], e2z = p2[2] - p0[2];
  const gx = e1y * e2z - e1z * e2y, gy = e1z * e2x - e1x * e2z, gz = e1x * e2y - e1y * e2x;
  if (gx * nx + gy * ny + gz * nz < 0) A.idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  else A.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
}

// Oriented box: base-centre (ox,oy,oz) on a wall face, w along wall dir (dx,dz),
// h up, dp deep along outward normal. Front/top/2 sides (no back/bottom).
function box(A, ox, oy, oz, dx, dz, nx, nz, w, h, dp, c) {
  const ax = ox - dx * w / 2, az = oz - dz * w / 2;
  const bx = ox + dx * w / 2, bz = oz + dz * w / 2;
  const fx = ax + nx * dp, fz = az + nz * dp;
  const gx = bx + nx * dp, gz = bz + nz * dp;
  const ty = oy + h;
  quad(A, [ax, oy, az], [bx, oy, bz], [gx, ty, gz], [fx, ty, fz], nx, 0, nz, 0, 0, 1, 1, c);
  quad(A, [ax, ty, az], [bx, ty, bz], [gx, ty, gz], [fx, ty, fz], 0, 1, 0, 0, 0, 1, 1, c);
  quad(A, [ax, oy, az], [fx, oy, fz], [fx, ty, fz], [ax, ty, az], -dx, 0, -dz, 0, 0, 1, 1, c);
  quad(A, [bx, oy, bz], [gx, oy, gz], [gx, ty, gz], [bx, ty, bz], dx, 0, dz, 0, 0, 1, 1, c);
}

function ringArea(r) {
  let s = 0;
  for (let i = 0, n = r.length; i < n; i++) {
    const a = r[i], b = r[(i + 1) % n];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s) / 2;
}

function ringBBox(r) {
  let mnx = 1e9, mnz = 1e9, mxx = -1e9, mxz = -1e9;
  for (const p of r) {
    if (p[0] < mnx) mnx = p[0];
    if (p[0] > mxx) mxx = p[0];
    if (p[1] < mnz) mnz = p[1];
    if (p[1] > mxz) mxz = p[1];
  }
  return [mnx, mxx, mnz, mxz];
}

// Hex paint -> vertex-colour multiplier for the cream facadeAtlas base.
function tint(hex, mul) {
  return [((hex >> 16) & 255) / 234 * mul, ((hex >> 8) & 255) / 234 * mul,
    (hex & 255) / 234 * mul];
}

// Sign atlas cell uv rect for cell i (4×4 of 256×64 in a 1024×256 canvas).
function signUV(i) {
  const c = i % 4, r = (i / 4) | 0;
  return [c * 0.25 + 0.004, 1 - (r + 1) * 0.25 + 0.01, (c + 1) * 0.25 - 0.004, 1 - r * 0.25 - 0.01];
}

// ---------------- shared atlas + materials (module-cached) -------------------

let signTex = null;
function signAtlas(THREE) {
  if (signTex) return signTex;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 16; i++) {
    const nm = SIGN_NAMES[i];
    const x0 = (i % 4) * 256, y0 = ((i / 4) | 0) * 64;
    const bg = '#' + nm[1].toString(16).padStart(6, '0');
    const fg = '#' + nm[2].toString(16).padStart(6, '0');
    g.fillStyle = bg; g.fillRect(x0, y0, 256, 64);
    const gr = g.createLinearGradient(0, y0, 0, y0 + 64);
    gr.addColorStop(0, 'rgba(255,255,255,0.20)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0)');
    gr.addColorStop(1, 'rgba(0,0,0,0.30)');
    g.fillStyle = gr; g.fillRect(x0, y0, 256, 64);
    g.strokeStyle = fg; g.lineWidth = 3;
    g.strokeRect(x0 + 5, y0 + 5, 246, 54);
    g.fillStyle = fg;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold ' + (nm[0].length > 10 ? 26 : nm[0].length > 8 ? 31 : 40) +
      'px "DejaVu Sans", sans-serif';
    g.fillText(nm[0], x0 + 128, y0 + 34);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0, y0 + 58, 256, 6); // grime line
  }
  signTex = new THREE.CanvasTexture(c);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = 4;
  return signTex;
}

let matCache = null;
function houseMats(THREE, TX) {
  if (matCache) return matCache;
  const hasShop = !!(TX && TX.shopfront);
  matCache = {
    sign: new THREE.MeshStandardMaterial({
      map: signAtlas(THREE), vertexColors: true, roughness: 0.5, metalness: 0,
      side: THREE.DoubleSide,
    }),
    shop: new THREE.MeshStandardMaterial({
      map: hasShop ? TX.shopfront : null, vertexColors: true,
      emissive: hasShop ? 0xffffff : 0x000000, emissiveMap: hasShop ? TX.shopfront : null,
      emissiveIntensity: hasShop ? 0.45 : 0, roughness: 0.9, metalness: 0,
    }),
    trim: new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide,
    }),
    tank: new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.35, metalness: 0.5,
    }),
  };
  return matCache;
}

// ---------------- main entry ---------------------------------------------------

// N05: the building loop is chunked + yielded so a dense tile (Old Quarter,
// up to ~2000 houses) can be sliced across frames instead of one multi-second
// synchronous block. RNG is per-building/per-unit seeded (mulberry32 of a ring
// hash) and poi.take() consumes in building order, so any chunking produces
// output identical to the one-shot loop. chunk <= 0 = one pass, no yields.
export function* houseMeshesGen(THREE, mats, data, colliders, ctx, chunk = 0) {
  ctx = ctx || {};
  const buildings = (data && data.buildings) || [];
  if (!buildings.length) return [];
  const oq = ctx.oq || { x: -376.1, z: -391.6 };
  const HM = houseMats(THREE, ctx.TX);
  const body = arr(), sign = arr(), shop = arr(), trim = arr(), roof = arr();
  const tanks = [];
  const n = buildings.length;
  // Adaptive decoration + unit width for the dense Old Quarter tiles (up to
  // ~2000 buildings) so the 40 ms/tile budget holds.
  // Only street-facing walls get shopfronts/signs/balconies (party and back
  // walls stay plain), so even the ~2000-house Old Quarter tiles keep full
  // detail within the 40 ms/tile budget.
  const D = 1;
  const uw = 3.6;
  const roadHit = roadIndex(data.roads || []);
  const znAcc = createAccessIndex(data.roads || []); // ZP01: main/alley access grid (built once per tile, <=1 ms densest)
  // real shop / café / hotel names (OSM POIs of this tile) -> per-tile sign atlas
  const poi = poiSigns(data.pois || []);
  const sign2 = arr();
  const segs = []; // street-facing house units -> shopfront.js dressing
  const pickCell = (x, z, ur, P) => {
    let k = poi.take(x, z);
    // street profile shop names where OSM has no POI here
    if (k < 0 && P && P.real && P.shops.names && P.shops.names.length && ur() < 0.75)
      k = poi.named(P.shops.names[(ur() * P.shops.names.length) | 0]);
    return k >= 0 ? -k - 1 : (ur() * 16) | 0;
  };

  if (chunk > 0) yield 0; // [F8-slice] cat sau prologue roadIndex/znAcc/poiSigns
  const S = { THREE, mats, HM, body, sign, sign2, shop, trim, roof, tanks, oq, D, uw, colliders, roadHit, znAcc, pickCell, poiUV: poi.uv, segs };
  if (chunk > 0) {
    // N05fix: TIME-BUDGET chunks (was: fixed count with post-hoc adaptation —
    // the first hc=32 chunk of a dense tile ran unbounded and logged the
    // 207-241 ms sliceMsMax). Each segment builds houses until ~24 ms of work
    // has elapsed (>= 1 house per yield), so no segment can overshoot by more
    // than a single buildOne. Yield position does not affect output (per-
    // building seeded RNG). `chunk` stays as the on/off switch.
    for (let i = 0; i < n; ) {
      const t0 = performance.now();
      let j = i;
      do { buildOne(buildings[j], S); j++; } while (j < n && performance.now() - t0 < 24);
      i = j;
      if (i < n) yield 'h';
    }
  } else {
    for (const b of buildings) buildOne(b, S);
  }

  const out = [];
  const mk = (A, mat, noCast, detail) => {
    if (!A.idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(A.col, 3));
    g.setIndex(A.idx);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.userData.noCast = !!noCast;
    m.userData.detail = !!detail; // street-level dressing: hidden on far tiles
    out.push(m);
  };
  mk(body, mats.wall, false);   // walls cast shadow (as before)
  if (chunk > 0) yield 0; // [F8-slice] cat sau merge body
  mk(roof, mats.roof, false);
  // N05fix: the epilogue used to run as ONE atomic segment (all bucket merges +
  // sign atlas + shopfront/flag dressing). Split it at stage boundaries so each
  // merge/dressing stage lands in its own slice segment (tagged for tileStats
  // .sliceTags). Guarded by chunk > 0: the sync drain never yields.
  if (chunk > 0) yield 'h_wall';
  mk(sign, HM.sign, true, true);
  if (sign2.idx.length) {
    poi.remap(sign2);
    const tex = poi.texture(THREE);
    const m2 = HM.sign.clone();
    m2.map = tex;
    mk(sign2, m2, true, true);
    // the tile's unload disposes geometries only: free the atlas with it
    out[out.length - 1].geometry.addEventListener('dispose', () => { tex.dispose(); m2.dispose(); });
  }
  if (chunk > 0) yield 'h_sign';
  mk(shop, HM.shop, true, true);
  if (chunk > 0) yield 0; // [F8-slice] cat sau merge shop (h_sign 180ms -> chia be)
  mk(trim, HM.trim, true, true);
  if (chunk > 0) yield 0; // [F8-slice] cat sau merge trim
  if (tanks.length) {
    // Per-tile geometry so unloadTile's dispose path frees it; the white vertex
    // colour keeps instanceColor tinting on every three version.
    const g = new THREE.CylinderGeometry(0.42, 0.42, 0.9, 10);
    g.translate(0, 0.45, 0);
    const vc = g.getAttribute('position').count;
    const wc = new Float32Array(vc * 3).fill(1);
    g.setAttribute('color', new THREE.Float32BufferAttribute(wc, 3));
    const im = new THREE.InstancedMesh(g, HM.tank, tanks.length);
    const M = new THREE.Matrix4(), C = new THREE.Color();
    for (let i = 0; i < tanks.length; i++) {
      const t = tanks[i];
      M.makeTranslation(t[0], t[1], t[2]);
      im.setMatrixAt(i, M);
      im.setColorAt(i, C.setHex(t[3]));
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    if (im.computeBoundingSphere) im.computeBoundingSphere();
    else im.frustumCulled = false;
    im.userData.noCast = true;
    im.userData.detail = true;
    out.push(im);
  }
  // vertical hanging signs, lanterns, laundry, AC, plants (instanced, shared geometry)
  if (chunk > 0) yield 'h_dress';
  if (segs.length) {
    try {
      const sf = buildShopfronts(THREE, segs, Math.floor(hash01(String(buildings[0].ring[0])) * 1e9));
      for (const m of sf.group.children.slice()) {
        m.userData.detail = true;
        // sign + wire geometries are built per call (owned, disposed on unload); the rest are module-cached
        m.userData.shared = !(m.name === 'sf_sign' || m.name === 'sf_wires');
        out.push(m);
      }
    } catch (e) { /* dressing is optional */ }
    if (chunk > 0) yield 0; // [F8-slice] cat sau shopfronts, truoc flags (h_dress 111ms)
    try { // national flags, fabric lanterns, lantern strings across the street (own geometry)
      const fg = buildFlags(THREE, segs, Math.floor(hash01('f' + String(buildings[0].ring[0])) * 1e9));
      for (const m of fg.children.slice()) {
        m.userData.detail = true; m.userData.noCast = true;
        const mt = m.material; m.geometry.addEventListener('dispose', () => mt.dispose()); // per-tile material
        out.push(m);
      }
    } catch (e) { /* optional */ }
  }
  return out;
}

// N05: sync drain (chunk 0 = one pass, no yields) — identical output to the
// old monolithic buildHouseMeshes; export name kept for compatibility.
export function buildHouseMeshes(THREE, mats, data, colliders, ctx) {
  const it = houseMeshesGen(THREE, mats, data, colliders, ctx, 0);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

// Road-segment grid for one tile: roadHit(x, z) = point lies on/next to a street
// (within half the road width + 2.5 m) -> the wall behind it faces that street.
function roadIndex(roads) {
  const CELL = 24, grid = new Map();
  const segs = [];
  for (const r of roads) {
    const pts = r.pts || [];
    const hw = (r.width || 5) / 2 + 2.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const k = segs.length;
      segs.push([a[0], a[1], b[0], b[1], hw]);
      const x0 = Math.floor((Math.min(a[0], b[0]) - hw) / CELL), x1 = Math.floor((Math.max(a[0], b[0]) + hw) / CELL);
      const z0 = Math.floor((Math.min(a[1], b[1]) - hw) / CELL), z1 = Math.floor((Math.max(a[1], b[1]) + hw) / CELL);
      for (let i2 = x0; i2 <= x1; i2++) for (let j = z0; j <= z1; j++) {
        const key = i2 * 73856 + j;
        let c = grid.get(key);
        if (!c) grid.set(key, (c = []));
        c.push(k);
      }
    }
  }
  return (x, z) => {
    const c = grid.get(Math.floor(x / CELL) * 73856 + Math.floor(z / CELL));
    if (!c) return false;
    for (const k of c) {
      const s = segs[k], dx = s[2] - s[0], dz = s[3] - s[1];
      const L2 = dx * dx + dz * dz;
      let t = L2 > 0 ? ((x - s[0]) * dx + (z - s[1]) * dz) / L2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = s[0] + dx * t - x, qz = s[1] + dz * t - z;
      if (qx * qx + qz * qz < s[4] * s[4]) return true;
    }
    return false;
  };
}

// Named POIs -> signs. take(x,z) claims the nearest unused POI within 14 m of a
// shopfront; texture() paints the claimed names into a 4-column atlas
// (256x64 cells, kind-coloured, Vietnamese uppercase like real signboards).
const POI_STYLE = {
  restaurant: ['#b3402a', '#ffe9b0'], fast_food: ['#c2410c', '#fff3d6'], food_court: ['#b3402a', '#ffe9b0'],
  cafe: ['#4a2c17', '#f0c27a'], tea: ['#2e7d32', '#eaffea'], bar: ['#5b1f6e', '#ffd6ff'], pub: ['#8a1f2d', '#ffd166'],
  hotel: ['#1f4e8a', '#ffffff'], hostel: ['#2e5c8a', '#ffffff'], guest_house: ['#2e5c8a', '#ffffff'],
  bank: ['#0f5e46', '#ffffff'], atm: ['#0f5e46', '#ffffff'], pharmacy: ['#1b7f3a', '#ffffff'],
  clothes: ['#5b3a8e', '#f3e8ff'], jewelry: ['#d9a441', '#3a2410'], travel_agency: ['#0f6e6e', '#ffffff'],
  convenience: ['#1f5fa8', '#ffffff'], bakery: ['#c2410c', '#fff3d6'], massage: ['#8e1f5b', '#ffd6ec'],
};
const NO_SIGN = new Set(['atm', 'place_of_worship', 'parking', 'toilets', 'post_box', 'bench', 'fountain',
  'artwork', 'memorial', 'monument', 'bicycle_rental', 'school', 'police', 'townhall', 'vending_machine']);
function poiSigns(pois) {
  const CELL = 16, grid = new Map(), list = [];
  for (const p of pois) {
    if (!p.name || NO_SIGN.has(p.kind) || p.name.length > 34) continue;
    const it = { x: p.x, z: p.z, name: p.name, kind: p.kind, slot: -1 };
    list.push(it);
    const k = Math.floor(p.x / CELL) * 73856 + Math.floor(p.z / CELL);
    let c = grid.get(k);
    if (!c) grid.set(k, (c = []));
    c.push(it);
  }
  const used = [];
  const MAX = 64;
  return {
    named(name) { // synthetic sign for a street-profile shop name (deduped)
      const it0 = used.find((it) => it.name === name);
      if (it0) return it0.slot;
      if (used.length >= MAX) return -1;
      const it = { x: 0, z: 0, name, kind: 'shop', slot: used.length };
      used.push(it);
      return it.slot;
    },
    take(x, z) {
      if (used.length >= MAX) return -1;
      const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
      let best = null, bd = 14 * 14;
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
        const c = grid.get(i * 73856 + j);
        if (c) for (const it of c) {
          if (it.slot >= 0) continue;
          const d = (it.x - x) * (it.x - x) + (it.z - z) * (it.z - z);
          if (d < bd) { bd = d; best = it; }
        }
      }
      if (!best) return -1;
      best.slot = used.length;
      used.push(best);
      return best.slot;
    },
    // v in "row units" (row r spans -(r+1)..-r); remap(A) converts once the
    // final row count is known: v' = 1 + v / rows (canvas flipped, row 0 on top)
    uv(slot) {
      const c = slot % 4, r = (slot / 4) | 0;
      return [c * 0.25 + 0.004, -(r + 1) + 0.03, (c + 1) * 0.25 - 0.004, -r - 0.03];
    },
    remap(A) {
      const rows = Math.max(1, Math.ceil(used.length / 4));
      for (let i = 1; i < A.uv.length; i += 2) A.uv[i] = 1 + A.uv[i] / rows;
    },
    texture(THREE) {
      const rows = Math.max(1, Math.ceil(used.length / 4));
      const cv = document.createElement('canvas');
      cv.width = 1024; cv.height = rows * 64;
      const g = cv.getContext('2d');
      g.textAlign = 'center'; g.textBaseline = 'middle';
      used.forEach((it, i) => {
        const x0 = (i % 4) * 256, y0 = ((i / 4) | 0) * 64;
        const st = POI_STYLE[it.kind] || ['#7a1f2d', '#ffe9b0'];
        g.fillStyle = st[0]; g.fillRect(x0, y0, 256, 64);
        const gr = g.createLinearGradient(0, y0, 0, y0 + 64);
        gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)');
        gr.addColorStop(1, 'rgba(0,0,0,0.3)');
        g.fillStyle = gr; g.fillRect(x0, y0, 256, 64);
        g.strokeStyle = st[1]; g.lineWidth = 2; g.strokeRect(x0 + 4, y0 + 4, 248, 56);
        g.fillStyle = st[1];
        const t = it.name.toLocaleUpperCase('vi');
        let fs = 34;
        g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif';
        const w = g.measureText(t).width;
        if (w > 236) { fs = Math.max(15, Math.floor(fs * 236 / w)); g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif'; }
        if (fs < 20 && t.indexOf(' ') > 0) { // two lines for long names
          const mid = t.length >> 1;
          let cut = t.lastIndexOf(' ', mid); if (cut < 0) cut = t.indexOf(' ');
          const a = t.slice(0, cut), b = t.slice(cut + 1);
          fs = 24; g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif';
          const w2 = Math.max(g.measureText(a).width, g.measureText(b).width);
          if (w2 > 236) { fs = Math.floor(fs * 236 / w2); g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif'; }
          g.fillText(a, x0 + 128, y0 + 20); g.fillText(b, x0 + 128, y0 + 45);
        } else g.fillText(t, x0 + 128, y0 + 34);
      });
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.flipY = true;
      return tex;
    },
  };
}

// ---------------- per building ---------------------------------------------------

function buildOne(b, S) {
  const ring = b.ring;
  if (!ring || ring.length < 4) return;
  const h = Math.max(2.2, b.h || 10);
  const kind = b.kind || 'yes';
  const area = ringArea(ring);
  const bb = ringBBox(ring);
  // v11/F2 (F4 FINDING A): kind=bridge = the wooden HuongSon bridge way — the deck
  // and railings come from landmarks.js; this tile collider was a solid 0..3m slab
  // spanning the whole deck (only 1 such building in 4277 tiles; player stuck
  // inside an invisible wall at the bridge end, y=1.8).
  if (S.colliders && kind !== 'bridge' && (bb[1] - bb[0]) > 1.5 && (bb[3] - bb[2]) > 1.5)
    S.colliders.add([bb[0] + 0.25, 0, bb[2] + 0.25], [bb[1] - 0.25, h, bb[3] - 0.25], ring);
  const cx = (bb[0] + bb[1]) / 2, cz = (bb[2] + bb[3]) / 2;
  if (inGP12(cx, cz) && b.levels) b.gp12 = 1; // GP12: keep the exact OSM levels inside the corner window
  const tp = b.forceStyle === 'tube' ? tubePlan(b) : null; // ZP02: tube-zone restyle plan (engine set forceStyle via TUBE_HANDLER.style)
  const isOQ = inOQ(cx, cz) || !!tp; // ZP02: whole old_quarter zone gets the OQ look (tiled gables, PAINT_OQ, dense decor)
  const sacred = kind === 'temple' || kind === 'church' || kind === 'cathedral' || kind === 'shrine';
  const shed = kind === 'shed' || kind === 'garage' || kind === 'roof' || kind === 'hut';
  // ZP01: alley_default consult — applies only to rule-'default' (unzoned) restyle-able houses.
  const zp = b.rule === 'default' ? alleyPlan(b, S.znAcc) : null;
  if (zp) b.zoned = true;
  const isBlock = !sacred && !shed && !tp && (area > BLOCK_AREA || (b.levels || 3) > 7); // ZP02: tube rule = wall-to-wall rows, never a block

  const seed = hash01(ring[0][0].toFixed(1) + ',' + ring[0][1].toFixed(1) +
    ':' + h.toFixed(1) + ':' + kind + ':' + area.toFixed(0));
  const rng = mulberry32((seed * 2147483647) | 0);
  const paintPal = isOQ ? PAINT_OQ : PAINT;
  const bPaint = paintPal[(rng() * paintPal.length) | 0];
  const greyPaint = 0x9a958c;

  const closed = Math.hypot(ring[0][0] - ring[ring.length - 1][0],
    ring[0][1] - ring[ring.length - 1][1]) < 0.05;
  const segs = closed ? ring.length - 1 : ring.length;
  const units = [];
  let minH = 1e9, maxH = 0;
  for (let e = 0; e < segs; e++) {
    const p0 = ring[e], p1 = ring[(e + 1) % ring.length];
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.9) continue;
    const ux = dx / len, uz = dz / len;
    let nx = uz, nz = -ux;                       // outward normal (away from centroid)
    const mx = (p0[0] + p1[0]) / 2 - cx, mz = (p0[1] + p1[1]) / 2 - cz;
    if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
    const facing = len > 2.2 && S.roadHit((p0[0] + p1[0]) / 2 + nx * 2.5, (p0[1] + p1[1]) / 2 + nz * 2.5);
    const P = facing ? profileAt((p0[0] + p1[0]) / 2 + nx * 4, (p0[1] + p1[1]) / 2 + nz * 4) : null;
    const house = !isBlock && !sacred && !shed;
    const wr = P && P.house.width;
    const uwE = tp ? 3 + rng() * 2 // ZP02: tube rule 3-5 m narrow fronts, wall to wall
      : !facing ? 6 : isBlock ? 5 : wr ? wr[0] + rng() * (wr[1] - wr[0]) : S.uw + rng() * 1.3;
    const nu = Math.max(1, Math.round(len / uwE));
    for (let u = 0; u < nu; u++) {
      const t0 = u / nu, t1 = (u + 1) / nu;
      const ur = mulberry32((hash01(seed + ':' + e + ':' + u) * 2147483647) | 0);
      const r0 = ur(); // ZP01: capture pickFloors' single draw — remap reuses it (zero extra draws, order preserved)
      let floors = pickFloors(b, r0, isOQ, isBlock, shed, sacred);
      const fr = P && P.house.floors;
      if (fr && house && !b.levels) floors = fr[0] + Math.floor(ur() * (fr[1] - fr[0] + 0.999));
      if (zp) floors = zp.mode === 'remap' ? zp.floors[0] + ((r0 * 3) | 0) : Math.min(floors, zp.floors[1]); // ZP01: plan wins, after profile override
      if (tp) floors = Math.max(2, Math.min(4, tp.floors + ((ur() * 3) | 0) - 1)); // ZP02: tube rule 2-4 storeys, roofline variety per unit
      const H = SHOP_H + (floors - 1) * FLOOR;
      if (H < minH) minH = H;
      if (H > maxH) maxH = H;
      const pal = P && P.house.palette;
      const hex = sacred || shed ? greyPaint
        : isBlock ? bPaint : pal && pal.length ? hexOf(pal[(ur() * pal.length) | 0]) : paintPal[(ur() * paintPal.length) | 0];
      let mul = 1.0 + ur() * 0.2;
      if (isOQ && !isBlock && !sacred) mul *= 0.9;   // older, muted OQ paint
      units.push({
        ax: p0[0] + dx * t0, az: p0[1] + dz * t0,
        bx: p0[0] + dx * t1, bz: p0[1] + dz * t1,
        w: len / nu, ux, uz, nx, nz, H, floors, ur, facing, P,
        tint: tint(hex, mul),
      });
    }
  }
  if (!units.length) return;

  // back / party walls: one plain wall at the lowest street-unit height
  let fMin = 1e9;
  for (const u of units) if (u.facing && u.H < fMin) fMin = u.H;
  if (fMin > 1e8) fMin = minH;
  const capY = isBlock ? maxH - 0.04 : fMin - 0.06;
  for (const u of units) {
    if (!u.facing) {
      u.H = fMin; u.floors = Math.max(1, Math.round((fMin - SHOP_H) / FLOOR) + 1);
      unitWalls(S, u);
      continue;
    }
    unitWalls(S, u);
    groundDecor(S, u, isOQ, isBlock, sacred, shed, zp); // ZP01: zp scales board/vert/open sign thresholds
    if (!isBlock && !sacred && !shed && S.segs && (!zp || !zp.quiet) && segAllowed((u.ax + u.bx) / 2, (u.az + u.bz) / 2)) S.segs.push({ ax: u.ax, az: u.az, bx: u.bx, bz: u.bz, floors: u.floors, nx: u.nx, nz: u.nz, P: u.P }); // ZN00: rule gate on street-facing segs; ZP01: quiet alley segs skipped
    upperDecor(S, u, isOQ);
    u.D = isBlock ? 0 : unitDepth(u, ring);
    if (u.D) unitBody(S, u, capY);
    roofUnit(S, u, isOQ, isBlock, shed);
  }
  // Interior cap: dark plate below the lowest roof for houses, concrete roof
  // slab for uniform blocks. Offset below the per-unit plates → no z-fighting.
  pushCap(S, ring, capY,
    isBlock ? [0.25, 0.235, 0.21] : [0.2, 0.185, 0.165]); // seen from above between unit roofs: weathered concrete, not black
  if (isBlock || (!shed && rng() < 0.2 * S.D + 0.05))
    if (ptIn(cx, cz, ring)) bulkhead(S, cx, cz, capY, rng);
}

function pickFloors(b, r, isOQ, isBlock, shed, sacred) {
  const lv = Math.max(1, Math.round(b.levels || (b.h || 10) / 3.2));
  if (shed) return 1;
  if (isBlock) return Math.max(2, Math.min(9, lv));
  if (sacred) return Math.max(2, Math.min(6, lv));
  if (b.gp12 && b.levels) return Math.max(2, Math.min(9, Math.round(b.levels))); // GP12: exact OSM building:levels (3-5 storeys) in the corner window
  if (lv <= 2) return Math.max(1, Math.min(3, lv + (r < 0.25 ? 1 : 0)));
  if (isOQ) return 2 + ((r * 4) | 0);   // 2..5 floors, mixed heights per unit
  return 4 + ((r * 4) | 0);             // 4..7 floors, modern nhà ống
}

// ---------------- facade + ground-floor decor ----------------------------------

function rgb(hex) { return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2)); }
const WOOD = [0.21, 0.15, 0.1];
const CONCRETE = [0.6, 0.58, 0.54];
// Facade tints are pre-divided by 234 for the atlas base, so bright paints can
// exceed 1.0 once the per-floor patchwork multiplier is applied; vertex colors
// above 1 blow out to white in sunlight. Uniform rescale keeps the hue.
const clamp1 = (c) => {
  const m = Math.max(c[0], c[1], c[2]);
  return m > 1 ? [c[0] / m, c[1] / m, c[2] / m] : c;
};

// facadeAtlas cell slices: ground band v 0..0.24, then one atlas window row
// (0.19 tall) per floor so windows never stretch; rows repeat every 4 floors.
function unitWalls(S, u) {
  const A = S.body;
  const ucol = (u.ur() * 4) | 0;
  const u0 = ucol * 0.25 + 0.004, u1 = (ucol + 1) * 0.25 - 0.004;
  const VG = 0.754, VS = 0.244;
  const vv = (vl) => VG + vl * VS;
  const t = u.tint;
  const cG = clamp1([t[0] * 0.95, t[1] * 0.95, t[2] * 0.95]); // ground band a touch darker
  quad(A, [u.ax, 0, u.az], [u.bx, 0, u.bz], [u.bx, SHOP_H, u.bz], [u.ax, SHOP_H, u.az],
    u.nx, 0, u.nz, u0, vv(0), u1, vv(0.24), cG);
  for (let f = 0; f < u.floors - 1; f++) {
    const y0 = SHOP_H + f * FLOOR, y1 = y0 + FLOOR;
    const v0 = 0.24 + (f % 4) * 0.19;
    const j = 1.02 + u.ur() * 0.16;                     // per-floor patchwork
    const cF = clamp1([t[0] * j, t[1] * j, t[2] * j]);
    quad(A, [u.ax, y0, u.az], [u.bx, y0, u.bz], [u.bx, y1, u.bz], [u.ax, y1, u.az],
      u.nx, 0, u.nz, u0, vv(v0), u1, vv(v0 + 0.19), cF);
  }
}

// Flat quad on the wall plane at depth dp, full shopfront texture uv.
function shopQuad(A, u, wx, wz, w, y0, y1, dp, c) {
  const ax = wx - u.ux * w / 2, az = wz - u.uz * w / 2;
  const bx = wx + u.ux * w / 2, bz = wz + u.uz * w / 2;
  quad(A, [ax + u.nx * dp, y0, az + u.nz * dp], [bx + u.nx * dp, y0, bz + u.nz * dp],
    [bx + u.nx * dp, y1, bz + u.nz * dp], [ax + u.nx * dp, y1, az + u.nz * dp],
    u.nx, 0, u.nz, 0, 0, 1, 1, c);
}

// Orient atlas UVs so text reads left-to-right for a viewer standing in front
// of the face. Viewer's right for face normal m is (m.z, -m.x); if the text
// direction t runs against that (depends on ring winding) swap the u pair.
function suv(rc, tx, tz, mx, mz) {
  return tx * mz - tz * mx < 0 ? [rc[2], rc[1], rc[0], rc[3]] : rc;
}

// Protruding sign strip: front face (atlas cell) + bottom lip.
function signBand(S, u, wx, wz, w, y0, y1, cell, c) {
  let rc = cell < 0 ? S.poiUV(-cell - 1) : signUV(cell);
  // u must grow toward the viewer's right (right = (nz, -nx) when facing the wall)
  if (u.ux * u.nz - u.uz * u.nx < 0) rc = [rc[2], rc[1], rc[0], rc[3]];
  const A = cell < 0 ? S.sign2 : S.sign, dp = 0.15;
  if (cell < 0) c = [1, 1, 1];
  const ax = wx - u.ux * w / 2, az = wz - u.uz * w / 2;
  const bx = wx + u.ux * w / 2, bz = wz + u.uz * w / 2;
  const fx = ax + u.nx * dp, fz = az + u.nz * dp;
  const gx = bx + u.nx * dp, gz = bz + u.nz * dp;
  quad(A, [ax, y0, az], [bx, y0, bz], [gx, y1, gz], [fx, y1, fz],
    u.nx, 0, u.nz, rc[0], rc[1], rc[2], rc[3], c);
  quad(A, [ax, y0, az], [bx, y0, bz], [gx, y0, gz], [fx, y0, fz],
    0, -1, 0, rc[0], rc[1], rc[2], rc[1] + (rc[3] - rc[1]) * 0.1, c);
}

// projecting blade sign (biển thò), readable from both sides
function bladeSign(S, u, wx, wz, cell) {
  const rc = cell < 0 ? S.poiUV(-cell - 1) : signUV(cell);
  const r1 = suv(rc, u.nx, u.nz, u.ux, u.uz);     // face towards +street dir
  const r2 = suv(rc, u.nx, u.nz, -u.ux, -u.uz);   // face towards -street dir
  const A = cell < 0 ? S.sign2 : S.sign, o = 0.03;
  const px = wx + u.nx * 0.03, pz = wz + u.nz * 0.03;
  const ex = px + u.nx * 0.85, ez = pz + u.nz * 0.85;
  const y0 = 3.5, y1 = 4.0;
  const c = [0.92, 0.92, 0.92];
  quad(A, [px + u.ux * o, y0, pz + u.uz * o], [ex + u.ux * o, y0, ez + u.uz * o],
    [ex + u.ux * o, y1, ez + u.uz * o], [px + u.ux * o, y1, pz + u.uz * o],
    u.ux, 0, u.uz, r1[0], r1[1], r1[2], r1[3], c);
  quad(A, [px - u.ux * o, y0, pz - u.uz * o], [ex - u.ux * o, y0, ez - u.uz * o],
    [ex - u.ux * o, y1, ez - u.uz * o], [px - u.ux * o, y1, pz - u.uz * o],
    -u.ux, 0, -u.uz, r2[0], r2[1], r2[2], r2[3], c);
  quad(A, [px - u.ux * o, y1, pz - u.uz * o], [ex - u.ux * o, y1, ez - u.uz * o],
    [ex + u.ux * o, y1, ez + u.uz * o], [px + u.ux * o, y1, pz + u.uz * o],
    0, 1, 0, 0, 0, 1, 1, c);
}

// sloped awning (mái hiên) + valance
function awning(S, u, wx, wz, w) {
  const c = rgb(AWNING_COLS[(u.ur() * AWNING_COLS.length) | 0]);
  const A = S.trim;
  const ax = wx - u.ux * w / 2, az = wz - u.uz * w / 2;
  const bx = wx + u.ux * w / 2, bz = wz + u.uz * w / 2;
  const ox = u.nx * 1.05, oz = u.nz * 1.05;
  const y0 = 2.52, y1 = 2.14;
  quad(A, [ax + u.nx * 0.1, y0, az + u.nz * 0.1], [bx + u.nx * 0.1, y0, bz + u.nz * 0.1],
    [bx + ox, y1, bz + oz], [ax + ox, y1, az + oz],
    u.nx * 0.34, 0.94, u.nz * 0.34, 0, 0, 1, 1, c);
  quad(A, [ax + ox, y1, az + oz], [bx + ox, y1, bz + oz],
    [bx + ox, y1 - 0.18, bz + oz], [ax + ox, y1 - 0.18, az + oz],
    u.nx, 0, u.nz, 0, 0, 1, 1, [c[0] * 0.85, c[1] * 0.85, c[2] * 0.85]);
}

// potted plants on the pavement
function plant(S, u, wx, wz, len) {
  const np = u.ur() < 0.4 ? 2 : 1;
  for (let i = 0; i < np; i++) {
    const off = (u.ur() - 0.5) * (len - 0.8);
    const px = wx + u.ux * off + u.nx * 0.5, pz = wz + u.uz * off + u.nz * 0.5;
    box(S.trim, px, 0, pz, u.ux, u.uz, u.nx, u.nz, 0.3, 0.3, 0.3, [0.45, 0.3, 0.2]);
    const lc = rgb(LEAF[(u.ur() * LEAF.length) | 0]);
    box(S.trim, px, 0.28, pz, u.ux, u.uz, u.nx, u.nz, 0.5, 0.42 + u.ur() * 0.25, 0.5, lc);
  }
}

// Shop goods display for open fronts: crates, bottles, produce on the pavement.
// Layout, counts and colours are seeded per unit so no two neighbours show the
// same thing (MAP_QA #7: endless identical shelf modules).
function shelfGoods(S, u, wx, wz, len) {
  const ur = u.ur;
  const lat = 0.5 + ur() * 0.3; // out from the facade, onto the pavement
  const at = (along) => [wx + u.ux * along + u.nx * lat, wz + u.uz * along + u.nz * lat];
  const goods = (along, y0, w, h, dp) => {
    const [px, pz] = at(along);
    box(S.trim, px, y0, pz, u.ux, u.uz, u.nx, u.nz, w, h, dp,
      rgb(GOODS_COLS[(ur() * GOODS_COLS.length) | 0]));
  };
  const lim = len / 2 - 0.85;
  const layout = (ur() * 3) | 0;
  if (layout === 0) {
    // row of crates, some stacked two-high
    let a = -lim + ur() * 0.5;
    const n = 3 + ((ur() * 3) | 0);
    for (let k = 0; k < n && a < lim; k++) {
      const w = 0.3 + ur() * 0.22, h = 0.24 + ur() * 0.2;
      goods(a + w / 2, 0, w, h, 0.3);
      if (ur() < 0.4) goods(a + w / 2, h, w * 0.8, 0.2, 0.24);
      a += w + 0.14 + ur() * 0.35;
    }
  } else if (layout === 1) {
    // two-tier timber rack at one end, goods on both shelves
    const side = ur() < 0.5 ? -1 : 1;
    const rw = Math.min(1.5, Math.max(0.8, len - 2.2));
    const c = side * (len / 2 - 0.5 - rw / 2);
    for (const e of [-1, 1]) {
      const [px, pz] = at(c + e * (rw / 2 - 0.05));
      box(S.trim, px, 0, pz, u.ux, u.uz, u.nx, u.nz, 0.09, 1.02, 0.4, WOOD);
    }
    for (const sy of [0.42, 0.94]) {
      const [px, pz] = at(c);
      box(S.trim, px, sy, pz, u.ux, u.uz, u.nx, u.nz, rw, 0.06, 0.42, WOOD);
    }
    for (let k = 0; k < 5; k++) {
      const g = 0.2 + ur() * 0.14;
      goods(c - rw / 2 + 0.22 + (k % 3) * ((rw - 0.44) / 2) + ur() * 0.08,
        k < 3 ? 0.48 : 1.0, g, g, 0.26);
    }
  } else {
    // low table with goods on top + a crate on the ground beside it
    const tw = Math.min(1.3, Math.max(0.7, len - 2.4));
    const c = (ur() - 0.5) * Math.max(0, len - tw - 1.2);
    for (const e of [-1, 1]) {
      const [px, pz] = at(c + e * (tw / 2 - 0.08));
      box(S.trim, px, 0, pz, u.ux, u.uz, u.nx, u.nz, 0.08, 0.62, 0.44, WOOD);
    }
    const [tx, tz] = at(c);
    box(S.trim, tx, 0.62, tz, u.ux, u.uz, u.nx, u.nz, tw, 0.06, 0.5, WOOD);
    for (let k = 0; k < 4; k++) {
      const g = 0.16 + ur() * 0.14;
      goods(c - tw / 2 + 0.18 + k * ((tw - 0.36) / 3), 0.68, g, g * 1.3, 0.24);
    }
    if (ur() < 0.6) goods(c + tw / 2 + 0.4, 0, 0.34, 0.28, 0.3);
  }
}

function groundDecor(S, u, isOQ, isBlock, sacred, shed, zp) { // ZP01: zp = alleyPlan result (null = untouched)
  const ur = u.ur;
  const wx = (u.ax + u.bx) / 2, wz = (u.az + u.bz) / 2;
  const len = u.w;
  if (sacred) {                                   // temple: dark wood doors only
    if (len > 2.2 && ur() < 0.6)
      shopQuad(S.trim, u, wx, wz, len * 0.5, 0.1, 2.6, 0.05, [0.36, 0.24, 0.15]);
    return;
  }
  if (shed) {                                     // garage / shutter gate
    if (len > 2.4 && ur() < 0.7)
      shopQuad(S.trim, u, wx, wz, len * 0.6, 0.1, 2.4, 0.05, [0.3, 0.32, 0.34]);
    return;
  }
  if (isBlock) {                                  // big sign + dark glass front
    if (len > 5 && ur() < 0.8)
      signBand(S, u, wx, wz, Math.min(len - 2, 11), 3.1, 4.1, S.pickCell(wx, wz, ur),
        [0.95, 0.95, 0.95]);
    if (len > 4 && ur() < 0.6)
      shopQuad(S.shop, u, wx, wz, len - 1.6, 0.25, 2.75, 0.06, [0.68, 0.72, 0.76]);
    return;
  }
  const r = ur();
  const P = u.P, sh = P ? P.shops : null;
  const ss = zp && zp.signScale || 1.0; // ZP01: signScale — alleys 0.2 (few signs), main streets 1.0 (thresholds only; draw order untouched)
  const vert = (sh ? (sh.signStyle === 'board-over-door' ? 0.04 : 0.36) : (isOQ ? 0.3 : 0.16) * S.D + 0.06) * ss;
  const board = (sh && sh.signStyle === 'hanging-vertical' ? 0.5 : 0.85) * ss;
  const pAwn = sh ? sh.awning : (isOQ ? 0.55 : 0.32) * S.D + 0.15;
  const pPlant = P ? P.house.plants * 0.8 : 0.13 * S.D + 0.02;
  // daytime Old Quarter: nearly every ground floor is trading
  const open = r < (sh ? Math.min(0.95, sh.open * (isOQ ? 1.35 : 1.1)) : (isOQ ? 0.8 : 0.5)) * (S.D < 1 ? 0.85 : 1) * ss; // ZP01
  const shut = !open && r < 0.85;
  if (open) {
    shopQuad(S.shop, u, wx, wz, len - 0.7, 0.15, 2.35, 0.06, [0.95, 0.95, 0.92]);
    const hw = (len - 0.7) / 2;
    box(S.trim, wx - u.ux * hw, 0, wz - u.uz * hw, u.ux, u.uz, u.nx, u.nz, 0.14, 2.4, 0.12, WOOD);
    box(S.trim, wx + u.ux * hw, 0, wz + u.uz * hw, u.ux, u.uz, u.nx, u.nz, 0.14, 2.4, 0.12, WOOD);
    box(S.trim, wx, 2.4, wz, u.ux, u.uz, u.nx, u.nz, len - 0.55, 0.16, 0.12, WOOD);
    if (len > 2.6 && ur() < 0.6) shelfGoods(S, u, wx, wz, len); // display goods on the pavement
    const cell = S.pickCell(wx, wz, ur, P);
    if (ur() < board) {
      const sv = 0.88 + ur() * 0.12;
      signBand(S, u, wx, wz, len - 0.3, 2.6, 3.3, cell, [sv, sv, sv]);
    }
    if (ur() < pAwn) awning(S, u, wx, wz, len - 0.2);
    if (ur() < vert) bladeSign(S, u, wx, wz, cell);
    if (ur() < pPlant) plant(S, u, wx, wz, len);
  } else if (shut) {
    let ci = (ur() * SHUTTER_COLS.length) | 0;
    // two neighbours in the same row never share a shutter colour
    // (S keeps the previous unit of this tile; cross-tile pairs are best-effort)
    if (S.__shutP && S.__shutP[2] === ci &&
      Math.hypot(wx - S.__shutP[0], wz - S.__shutP[1]) < 5.5)
      ci = (ci + 1 + ((ur() * (SHUTTER_COLS.length - 1)) | 0)) % SHUTTER_COLS.length;
    S.__shutP = [wx, wz, ci];
    const sc = rgb(SHUTTER_COLS[ci]);
    if (ur() < 0.3 && len > 2.0) {
      // half-open: shutter rolled to the top, dark shop interior below, steel rail
      shopQuad(S.shop, u, wx, wz, len - 0.5, 0.08, 1.35, 0.03, [0.1, 0.095, 0.09]);
      shopQuad(S.trim, u, wx, wz, len - 0.4, 1.3, 2.45, 0.05, [sc[0], sc[1], sc[2]]);
      const rx = wx + u.nx * 0.05, rz = wz + u.nz * 0.05;
      box(S.trim, rx, 1.2, rz, u.ux, u.uz, u.nx, u.nz, len - 0.4, 0.1, 0.06, IRON);
    } else {
      shopQuad(S.trim, u, wx, wz, len - 0.4, 0.08, 2.45, 0.05,
        [sc[0], sc[1], sc[2]]);
    }
    if (ur() < 0.45) {
      const sv = 0.88 + ur() * 0.12;
      signBand(S, u, wx, wz, len - 0.3, 2.6, 3.3, S.pickCell(wx, wz, ur, P), [sv, sv, sv]);
    }
    if (ur() < 0.3 * S.D + 0.1) awning(S, u, wx, wz, len - 0.2);
    if (ur() < 0.1 * S.D + 0.02) plant(S, u, wx, wz, len);
  }
  // else: plain residential ground floor — facadeAtlas art shows through
}

// ---------------- upper floors ---------------------------------------------------

function upperDecor(S, u, isOQ) {
  const wx = (u.ax + u.bx) / 2, wz = (u.az + u.bz) / 2;
  for (let f = 0; f < u.floors - 1; f++) {
    const y = SHOP_H + f * FLOOR;
    if (u.ur() < (u.P ? u.P.house.balcony : (isOQ ? 0.14 : 0.26) * S.D + 0.02)) balcony(S, u, wx, wz, y);
    if (u.ur() < (u.P ? u.P.house.ac * 0.5 : (isOQ ? 0.13 : 0.3) * S.D + 0.03))
      acUnit(S, u, wx, wz, y + 0.75, u.w - 1.2);
  }
}

function balcony(S, u, wx, wz, y) {
  const w = u.w - 0.4;
  const A = S.trim;
  box(A, wx, y + 0.05, wz, u.ux, u.uz, u.nx, u.nz, w, 0.12, 0.85, CONCRETE);   // slab
  if (u.ur() < 0.6) {
    box(A, wx, y + 0.17, wz, u.ux, u.uz, u.nx, u.nz, w, 0.7, 0.09, [0.66, 0.63, 0.58]);
  } else {                                        // iron railing: 2 rails + 4 bars
    const dp = 0.78, c = IRON;
    for (const ry of [0.55, 0.85]) {
      const x0 = wx - u.ux * w / 2 + u.nx * dp, z0 = wz - u.uz * w / 2 + u.nz * dp;
      const x1 = wx + u.ux * w / 2 + u.nx * dp, z1 = wz + u.uz * w / 2 + u.nz * dp;
      quad(A, [x0, y + ry, z0], [x1, y + ry, z1], [x1, y + ry + 0.06, z1], [x0, y + ry + 0.06, z0],
        u.nx, 0, u.nz, 0, 0, 1, 1, c);
    }
    for (let i = 0; i < 4; i++) {
      const off = (i / 3 - 0.5) * w * 0.92;
      const x0 = wx + u.ux * off + u.nx * dp, z0 = wz + u.uz * off + u.nz * dp;
      const x1 = wx + u.ux * (off + 0.05) + u.nx * dp, z1 = wz + u.uz * (off + 0.05) + u.nz * dp;
      quad(A, [x0, y + 0.17, z0], [x1, y + 0.17, z1], [x1, y + 0.91, z1], [x0, y + 0.91, z0],
        u.nx, 0, u.nz, 0, 0, 1, 1, c);
    }
  }
}

function acUnit(S, u, wx, wz, y, spread) {
  const off = (u.ur() - 0.5) * Math.max(0, spread);
  const px = wx + u.ux * off, pz = wz + u.uz * off;
  const c = rgb(AC_COLS[(u.ur() * AC_COLS.length) | 0]);
  box(S.trim, px, y, pz, u.ux, u.uz, u.nx, u.nz, 0.66, 0.44, 0.26, c);
}

// ---------------- roofs -----------------------------------------------------------

function ptIn(x, z, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
// how deep the house can go behind its front before leaving the footprint (m)
function unitDepth(u, ring) {
  let best = 14;
  for (const f of [0.15, 0.5, 0.85]) {
    const ox = u.ax + (u.bx - u.ax) * f, oz = u.az + (u.bz - u.az) * f;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const ex = ring[i][0] - ring[j][0], ez = ring[i][1] - ring[j][1];
      const wx = ring[j][0] - ox, wz = ring[j][1] - oz;
      // o + t * (-n) = j + s * e
      const den = -u.nx * ez + u.nz * ex;
      if (Math.abs(den) < 1e-6) continue;
      const t = (wx * ez - wz * ex) / den, s = (wz * u.nx - wx * u.nz) / den;
      if (t > 0.3 && s >= 0 && s <= 1 && t < best) best = t;
    }
  }
  return Math.max(1.2, best * 0.97);
}
// side + back walls of one tube house above the block's common roof level, so a
// taller neighbour reads as a whole house instead of a cardboard front
function unitBody(S, u, y0) {
  const y1 = u.H;
  if (y1 - y0 < 0.15) return;
  const A = S.roof, k = 0.4 + u.ur() * 0.15;
  const c = [u.tint[0] * k + 0.06, u.tint[1] * k + 0.06, u.tint[2] * k + 0.06]; // bare rendered party wall
  const p = (x, z, d, y) => [x - u.nx * d, y, z - u.nz * d];
  const side = (x, z, s) => quad(A, p(x, z, 0.02, y0), p(x, z, u.D, y0), p(x, z, u.D, y1), p(x, z, 0.02, y1),
    u.ux * s, 0, u.uz * s, 0.5, 0.5, 0.5, 0.5, c);
  side(u.ax, u.az, -1); side(u.bx, u.bz, 1);
  quad(A, p(u.ax, u.az, u.D, y0), p(u.bx, u.bz, u.D, y0), p(u.bx, u.bz, u.D, y1), p(u.ax, u.az, u.D, y1),
    -u.nx, 0, -u.nz, 0.5, 0.5, 0.5, 0.5, c);
}

function roofUnit(S, u, isOQ, isBlock, shed) {
  const wx = (u.ax + u.bx) / 2, wz = (u.az + u.bz) / 2;
  const H = u.H, A = S.roof;
  const ay = wx - u.ux * u.w / 2, az = wz - u.uz * u.w / 2;
  const by = wx + u.ux * u.w / 2, bz = wz + u.uz * u.w / 2;
  if (isOQ && !isBlock) {
    // Old Quarter: tight tiled gable (ridge along the street), ~20% tôn patches.
    // Inner slope y is jittered so equal-height neighbours never z-fight.
    const ton = u.ur() > 0.8;
    const rc = rgb(ton ? ROOF_TON[(u.ur() * 3) | 0] : ROOF_TILE[(u.ur() * 4) | 0]);
    const c2 = [rc[0] * 0.74, rc[1] * 0.74, rc[2] * 0.74];
    // tiled gable over the whole house: ridge along the street at mid depth
    const D = u.D || 2.6, half = D / 2, rise = Math.min(2.1, 0.5 + D * 0.14), ry = H + rise;
    const jy = u.ur() * 0.06, nl = Math.hypot(rise, half) || 1, sy = half / nl, sn = rise / nl;
    const at = (x, z, d, y) => [x - u.nx * d, y + jy, z - u.nz * d];
    quad(A, at(ay, az, half, ry), at(by, bz, half, ry), at(by, bz, -0.5, H - 0.15), at(ay, az, -0.5, H - 0.15),
      u.nx * sn, sy, u.nz * sn, 0, 0, 1, 1, rc);
    quad(A, at(ay, az, half, ry), at(by, bz, half, ry), at(by, bz, D, H - 0.02), at(ay, az, D, H - 0.02),
      -u.nx * sn, sy, -u.nz * sn, 0, 0, 1, 1, c2);
    const gw = [u.tint[0] * 0.8, u.tint[1] * 0.8, u.tint[2] * 0.8];
    for (const [x, z, s] of [[ay, az, -1], [by, bz, 1]]) // gable ends
      quad(A, at(x, z, 0, H - 0.05), at(x, z, D, H - 0.05), at(x, z, half + 0.01, ry - 0.02), at(x, z, half - 0.01, ry - 0.02),
        u.ux * s, 0, u.uz * s, 0.5, 0.5, 0.5, 0.5, gw);
    if (u.ur() < 0.3 * S.D + 0.08)
      tankAt(S, u, wx - u.nx * half, wz - u.nz * half, ry - 0.1);
  } else {
    // outside the OQ / blocks / sheds: flat roof. Per-unit plate depth AND y are
    // jittered so adjacent equal-height plates never land coplanar.
    const c = rgb(shed ? ROOF_TON[(u.ur() * 3) | 0] : FLAT_ROOF[(u.ur() * 3) | 0]);
    if (!isBlock) {
      const dep = u.D || 1.5 + u.ur() * 1.7;
      const py = H + 0.015 + u.ur() * 0.02;
      quad(A, [ay, py, az], [by, py, bz],
        [by - u.nx * dep, py, bz - u.nz * dep], [ay - u.nx * dep, py, az - u.nz * dep],
        0, 1, 0, 0, 0, 1, 1, c);
    }
    if (!shed) {   // painted parapet (blocks too — cap slab sits just below)
      box(A, wx, H + 0.02, wz, u.ux, u.uz, u.nx, u.nz, u.w, 0.55, 0.16,
        [u.tint[0] * 0.92, u.tint[1] * 0.92, u.tint[2] * 0.92]);
    }
    if (u.ur() < 0.42 * S.D + 0.1)
      tankAt(S, u, wx - u.nx * 0.9, wz - u.nz * 0.9, H + 0.04);
  }
}

function tankAt(S, u, px, pz, py) {
  S.tanks.push([px, py, pz, TANK_COLS[(u.ur() * TANK_COLS.length) | 0]]);
}

// Dark interior plate at the lowest unit height (fills gaps between roof strips).
function pushCap(S, ring, y, c) {
  const A = S.roof;
  let tris = null;
  try {
    const pts = ring.map((p) => new S.THREE.Vector2(p[0], p[1]));
    tris = S.THREE.ShapeUtils.triangulateShape(pts, []);
  } catch (e) { tris = null; }
  const b = A.pos.length / 3;
  for (const p of ring) {
    A.pos.push(p[0], y, p[1]);
    A.nrm.push(0, 1, 0);
    A.uv.push(0.5, 0.5);
    A.col.push(c[0], c[1], c[2]);
  }
  if (tris && tris.length) {
    for (const t of tris) A.idx.push(b + t[0], b + t[2], b + t[1]);
  } else {
    let cx = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cz += p[1]; }
    cx /= ring.length; cz /= ring.length;
    A.pos.push(cx, y, cz); A.nrm.push(0, 1, 0); A.uv.push(0.5, 0.5);
    A.col.push(c[0], c[1], c[2]);
    const ci = b + ring.length;
    for (let i = 0; i < ring.length; i++) A.idx.push(b + i, b + (i + 1) % ring.length, ci);
  }
}

// Roof stair bulkhead + occasional tank (blocks always, others occasionally).
function bulkhead(S, cx, cz, H, rng) {
  const jx = (rng() - 0.5) * 2, jz = (rng() - 0.5) * 2;
  box(S.roof, cx + jx, H, cz + jz, 1, 0, 0, 1, 2.4, 1.9, 2.0, [0.58, 0.56, 0.52]);
  box(S.roof, cx + jx, H + 1.9, cz + jz, 1, 0, 0, 1, 2.7, 0.14, 2.3, [0.5, 0.48, 0.45]);
  if (rng() < 0.5)
    S.tanks.push([cx + jx + 1.7, H, cz + jz, TANK_COLS[(rng() * TANK_COLS.length) | 0]]);
}