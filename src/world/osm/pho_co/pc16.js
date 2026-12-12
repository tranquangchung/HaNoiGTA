// pc16.js — PC16 (WAVE 18): Old Quarter STREET FOOD on 5 real food streets:
// Phố Chả Cá + Phố Hàng Cá (grill carts: bún chả / chả cá, charcoal smoke),
// Phố Bát Đàn (phở carts, steam), Phố Nguyễn Hữu Huân (egg coffee + tra đá),
// Phố Hàng Đào (bánh mì). Low plastic tables + vendors; ONE shared Points
// mesh for all smoke/steam. Data: assets/osm/pho_co/PC16.json, emitted by
// the offline generator (gen_pc16.py) and re-verified by verify_pc16.py:
// 130 carts / 33 tables / 73 vendors / 58 smoke emitters, 0 items on any
// carriageway (min corner clearance +0.15 m), >= 1.0 m pavement gap to any
// building within 6.5 m, alleys/junction mouths clear (cross-road rule),
// carts >= 2.6 m and tables >= 1.9 m apart, nothing in water or in green.
// Draw budget: EXACTLY 6 = cart-pho IM + cart-grill IM + cart-snack IM +
// table IM + vendor IM + smoke Points. The registry's countMeshes cannot see
// THREE.Points, so draws is reported explicitly as 6 (honest count).
// 3 shared-atlas text cells (8x8 / 64 pool, PC01): PHỞ / BÚN CHẢ·CHẢ CÁ /
// BÁNH MÌ·CÀ PHÊ TRỨNG·TRÀ ĐÁ. Cells are allocated ONCE (module-level cache)
// so repeated load/unload cycles never burn the pool.
// Colliders: carts + tables are solid (AABB of the rotated footprint);
// vendors are pedestrians -> NO collider (noted in done.txt for the lead).
// build() is synchronous per the PC01 contract; the JSON fill lands
// asynchronously (PC04/PC07 pattern) and is guarded against post-unload
// races via group.parent. instanceColor tints: carts near-white (sign text
// must stay readable), tables/vendors full plastic-and-cloth palettes.
import { registerPhoCo } from './index.js';

// area = generator output (centroid of all items + 40 m); covers all 5 streets
const AREA = { x: -138.1, z: -564.8, r: 622.2 };

// table plastic + vendor cloth palettes (invented colors only, no brands)
const TABLE_COLS = [0xc23b2e, 0x3f7a46, 0x3a5f8a, 0xd9a441];
const VENDOR_COLS = [0x2f4a7a, 0x7a2f2f, 0x3a6e5a, 0x8a7a3a, 0x5a3a6e, 0xb0b0a8];

/** Minimal manual merge (no BufferGeometryUtils in the host bundle).
 *  parts = [{ g, m:Matrix4, c:[r,g,b], r?:{u0,v0,u1,v1} }] -> one
 *  non-indexed BufferGeometry with position/normal/uv/color. `r` remaps uv
 *  into an atlas cell rect. Sources are disposed; `out` is returned. */
function mergeParts(THREE, parts) {
  let n = 0;
  const pre = parts.map((p) => {
    const tmp = p.g.index ? p.g.toNonIndexed() : null;
    const g = tmp || p.g;
    n += g.attributes.position.count;
    return { p, g, tmp };
  });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3);
  const U = new Float32Array(n * 2), C = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  let o = 0;
  for (const { p, g, tmp } of pre) {
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    const cnt = pos.count;
    const nm = new THREE.Matrix3().getNormalMatrix(p.m);
    const cc = p.c || [1, 1, 1];
    for (let i = 0; i < cnt; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(p.m);
      P[(o + i) * 3] = v.x; P[(o + i) * 3 + 1] = v.y; P[(o + i) * 3 + 2] = v.z;
      if (nor) {
        v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
        N[(o + i) * 3] = v.x; N[(o + i) * 3 + 1] = v.y; N[(o + i) * 3 + 2] = v.z;
      }
      if (uv) {
        let u = uv.getX(i), w = uv.getY(i);
        if (p.r) { u = p.r.u0 + u * (p.r.u1 - p.r.u0); w = p.r.v0 + w * (p.r.v1 - p.r.v0); }
        U[(o + i) * 2] = u; U[(o + i) * 2 + 1] = w;
      }
      C[(o + i) * 3] = cc[0]; C[(o + i) * 3 + 1] = cc[1]; C[(o + i) * 3 + 2] = cc[2];
    }
    o += cnt;
    p.g.dispose();
    if (tmp) tmp.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return out;
}

/** M4 helper: translate (x,y,z) * optional rotY. */
function xform(THREE, x, y, z, ry) {
  const m = new THREE.Matrix4();
  if (ry) m.makeRotationY(ry);
  m.setPosition(x, y, z);
  return m;
}

const rgb = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

/** Sign board: two textured planes (front/back) on thin posts, uv -> cell.
 *  Board is W x H at height y; text is pre-squashed in the cell draw so it
 *  reads correctly on the compressed plane (see signCell). */
function signParts(THREE, cell, y, W, H) {
  const post = new THREE.BoxGeometry(0.04, 0.5, 0.04);
  const board = new THREE.PlaneGeometry(W, H);
  const wood = rgb(0x4a3524), white = [1, 1, 1];
  const parts = [
    { g: post, m: xform(THREE, -W * 0.38, y - H / 2 - 0.22, 0), c: wood },
    { g: post.clone(), m: xform(THREE, W * 0.38, y - H / 2 - 0.22, 0), c: wood },
    { g: board, m: xform(THREE, 0, y, 0.031), c: white, r: cell },
  ];
  const back = new THREE.PlaneGeometry(W, H);
  back.rotateY(Math.PI);
  parts.push({ g: back, m: xform(THREE, 0, y, -0.031), c: white, r: cell });
  return parts;
}

/** Draw one sign cell. Lines are pre-squashed vertically by k = H/W so the
 *  text reads true on the 0.95 x 0.55 board (cell is square). */
function signCell(g, cell, cx, cy, lines, bg, fg, k) {
  g.save();
  g.translate(cx, cy); // atlas.alloc clips to the cell but does NOT translate
  g.fillStyle = bg;
  g.fillRect(0, 0, cell, cell);
  g.translate(cell / 2, cell / 2);
  g.scale(1, k);
  const hh = cell * 0.42 / k; // board half-height in squashed space
  g.strokeStyle = fg;
  g.lineWidth = 5;
  g.strokeRect(-cell * 0.46, -hh, cell * 0.92, hh * 2);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const n = lines.length;
  for (let i = 0; i < n; i++) {
    let fs = n === 1 ? 150 : n === 2 ? 105 : 78;
    g.font = 'bold ' + fs + 'px sans-serif';
    const maxW = cell * 0.84;
    while (g.measureText(lines[i]).width > maxW && fs > 16) {
      fs -= 4;
      g.font = 'bold ' + fs + 'px sans-serif';
    }
    g.fillText(lines[i], 0, -hh + (hh * 2) * (i + 0.5) / n);
  }
  g.restore();
}

// ---- cart geometry builders (local axes: X = along street, Z = depth) ----
function cartBase(THREE, wood) {
  // body + skirt + 4 wheels; returns parts (caller adds top kit + sign)
  const body = new THREE.BoxGeometry(1.5, 0.62, 0.78);
  const skirt = new THREE.BoxGeometry(1.56, 0.1, 0.84);
  const wheel = new THREE.CylinderGeometry(0.3, 0.3, 0.06, 10);
  wheel.rotateX(Math.PI / 2);
  const dark = rgb(0x2e2a26);
  return [
    { g: body, m: xform(THREE, 0, 0.62, 0), c: rgb(wood) },
    { g: skirt, m: xform(THREE, 0, 0.28, 0), c: dark },
    { g: wheel, m: xform(THREE, -0.52, 0.3, 0.42), c: dark },
    { g: wheel.clone(), m: xform(THREE, 0.52, 0.3, 0.42), c: dark },
    { g: wheel.clone(), m: xform(THREE, -0.52, 0.3, -0.42), c: dark },
    { g: wheel.clone(), m: xform(THREE, 0.52, 0.3, -0.42), c: dark },
  ];
}

function cartPhoGeo(THREE, cell) {
  const steel = rgb(0x9aa0a0), broth = rgb(0x6e5a3a);
  const pot = new THREE.CylinderGeometry(0.34, 0.34, 0.3, 14);
  const lid = new THREE.CylinderGeometry(0.36, 0.36, 0.04, 14);
  const bowl = new THREE.CylinderGeometry(0.12, 0.09, 0.09, 8);
  const parts = cartBase(THREE, 0x6b4a2f);
  parts.push({ g: pot, m: xform(THREE, -0.3, 1.08, 0), c: steel });
  parts.push({ g: lid, m: xform(THREE, -0.3, 1.25, 0), c: broth });
  parts.push({ g: bowl, m: xform(THREE, 0.35, 0.97, 0.15), c: rgb(0xd8d2c4) });
  parts.push({ g: bowl.clone(), m: xform(THREE, 0.55, 0.97, -0.1), c: rgb(0xd8d2c4) });
  if (cell) parts.push(...signParts(THREE, cell, 1.72, 0.95, 0.55));
  return mergeParts(THREE, parts);
}

function cartGrillGeo(THREE, cell) {
  const grate = rgb(0x33302c), ember = rgb(0x7a3a1a), pan = rgb(0x8a8f8d);
  const box = new THREE.BoxGeometry(0.9, 0.22, 0.6);
  const grill = new THREE.BoxGeometry(0.84, 0.04, 0.54);
  const brazier = new THREE.CylinderGeometry(0.18, 0.14, 0.3, 10);
  const fishpan = new THREE.CylinderGeometry(0.26, 0.26, 0.08, 12);
  const parts = cartBase(THREE, 0x5f4630);
  parts.push({ g: box, m: xform(THREE, -0.25, 1.04, 0), c: grate });
  parts.push({ g: grill, m: xform(THREE, -0.25, 1.17, 0), c: ember });
  parts.push({ g: brazier, m: xform(THREE, 0.5, 0.98, 0), c: rgb(0x4a4a48) });
  parts.push({ g: fishpan, m: xform(THREE, 0.5, 1.16, 0), c: pan });
  if (cell) parts.push(...signParts(THREE, cell, 1.72, 0.95, 0.55));
  return mergeParts(THREE, parts);
}

function cartSnackGeo(THREE, cell) {
  const tray = rgb(0x8a6e4a), cup = rgb(0xe8e2d4), pole = rgb(0x4a3524);
  const box = new THREE.BoxGeometry(1.3, 0.55, 0.7);
  const trayG = new THREE.BoxGeometry(1.2, 0.05, 0.6);
  const cupG = new THREE.CylinderGeometry(0.05, 0.04, 0.09, 8);
  const poleG = new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6);
  const parasol = new THREE.ConeGeometry(0.85, 0.3, 8); // capped: visible from below
  const parts = cartBase(THREE, 0x7a5a3a);
  parts.push({ g: box, m: xform(THREE, 0, 0.95, 0), c: tray });
  parts.push({ g: trayG, m: xform(THREE, 0, 1.25, 0), c: rgb(0xa8895e) });
  parts.push({ g: cupG, m: xform(THREE, -0.4, 1.32, 0.1), c: cup });
  parts.push({ g: cupG.clone(), m: xform(THREE, -0.25, 1.32, -0.05), c: cup });
  parts.push({ g: cupG.clone(), m: xform(THREE, 0.1, 1.32, 0.12), c: cup });
  parts.push({ g: poleG, m: xform(THREE, 0.45, 1.6, 0), c: pole });
  parts.push({ g: parasol, m: xform(THREE, 0.45, 2.3, 0), c: rgb(0xb03a2e) });
  if (cell) parts.push(...signParts(THREE, cell, 1.62, 0.95, 0.55));
  return mergeParts(THREE, parts);
}

function tableGeo(THREE) {
  // low plastic table + 3 stools, baked WHITE (instanceColor = plastic hue)
  const top = new THREE.BoxGeometry(0.75, 0.05, 0.75);
  const leg = new THREE.BoxGeometry(0.06, 0.46, 0.06);
  const stool = new THREE.CylinderGeometry(0.16, 0.13, 0.3, 8);
  const w = [1, 1, 1], wg = [0.88, 0.88, 0.88];
  const parts = [{ g: top, m: xform(THREE, 0, 0.48, 0), c: w }];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    parts.push({ g: leg.clone(), m: xform(THREE, sx * 0.31, 0.23, sz * 0.31), c: wg });
  }
  // stools tucked INSIDE the verified 0.95 x 0.95 footprint (offset + r <= 0.46)
  parts.push({ g: stool, m: xform(THREE, 0.3, 0.15, 0.08), c: w });
  parts.push({ g: stool.clone(), m: xform(THREE, -0.26, 0.15, 0.18), c: w });
  parts.push({ g: stool.clone(), m: xform(THREE, 0.02, 0.15, -0.3), c: w });
  return mergeParts(THREE, parts);
}

function vendorGeo(THREE) {
  // torso (white -> instanceColor cloth), head + nón lá baked light so the
  // tint darkens rather than muddles them
  const torso = new THREE.CylinderGeometry(0.17, 0.2, 0.62, 8);
  const head = new THREE.SphereGeometry(0.11, 8, 6);
  const hat = new THREE.ConeGeometry(0.3, 0.14, 10);
  const arms = new THREE.BoxGeometry(0.5, 0.09, 0.09);
  const parts = [
    { g: torso, m: xform(THREE, 0, 1.02, 0), c: [1, 1, 1] },
    { g: arms, m: xform(THREE, 0, 1.18, 0.05), c: [0.95, 0.95, 0.95] },
    { g: head, m: xform(THREE, 0, 1.44, 0), c: rgb(0xd9b48f) },
    { g: hat, m: xform(THREE, 0, 1.55, 0), c: rgb(0xd8c090) },
  ];
  return mergeParts(THREE, parts);
}
// ---- shared caches (module level: survive unload/reload cycles) ----
let CELLS = null; // [{u0,v0,u1,v1,i} x3], allocated ONCE so reloads never burn the pool
let PUFF = null;  // radial-gradient sprite texture for the smoke Points

function puffTex(THREE) {
  if (PUFF) return PUFF;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  PUFF = new THREE.CanvasTexture(cv);
  return PUFF;
}

// test hook (PC07 convention): filled by the async populate; gate test polls it
const HOOK = { built: false, carts: 0, tables: 0, vendors: 0, smoke: 0, draws: 6, cells: 0, cols: 0, error: null };
if (typeof window !== 'undefined') window.__pc16 = HOOK;

const CART_TINTS = [0xf4efe8, 0xe9ddcd, 0xdcd0c2, 0xf8f3ea]; // near-white: sign text stays readable

function build(ctx) {
  const { THREE, atlas } = ctx;
  const group = new THREE.Group();
  group.name = 'pc16';
  const cols = []; // stable refs: registry keeps the array, we push on populate
  const geos = []; // ditto (registry disposes on unload)
  if (!CELLS) {
    const k = 0.55 / 0.95; // board aspect: text pre-squashed so it reads true
    CELLS = [
      atlas.alloc((g, c, cx, cy) => signCell(g, c, cx, cy, ['PHỞ'], '#8a1f1f', '#ffd75e', k)),
      atlas.alloc((g, c, cx, cy) => signCell(g, c, cx, cy, ['BÚN CHẢ', 'CHẢ CÁ'], '#27506e', '#ffe9b0', k)),
      atlas.alloc((g, c, cx, cy) => signCell(g, c, cx, cy, ['BÁNH MÌ', 'CÀ PHÊ TRỨNG', 'TRÀ ĐÁ'], '#2e5d3a', '#fff3d6', k)),
    ];
    HOOK.cells = CELLS.filter(Boolean).length;
  }
  const cells = CELLS;
  let tickFn = null;
  ctx.load('pho_co/PC16.json').then((D) => {
    if (!group.parent) return; // unloaded before the fill landed (PC04 race guard)
    try {
      tickFn = populate(ctx, group, cols, geos, D, cells);
      HOOK.built = true;
      HOOK.cols = cols.length;
      HOOK.carts = D.carts.length;
      HOOK.tables = D.tables.length;
      HOOK.vendors = D.vendors.length;
      HOOK.smoke = D.smoke.length;
    } catch (e) {
      HOOK.error = String((e && e.message) || e).slice(0, 160);
      console.warn('pc16 populate:', e);
    }
  }).catch((e) => { HOOK.error = 'load: ' + String((e && e.message) || e).slice(0, 120); });
  // draws: 3 cart IMs + table IM + vendor IM + 1 Points = 6 (countMeshes
  // cannot see Points, so the honest count is reported explicitly)
  return { group, cols, geos, draws: 6, tick: (t, x, z) => { if (tickFn) tickFn(t, x, z); } };
}

function populate(ctx, group, cols, geos, D, cells) {
  const { THREE, atlas, colliders } = ctx;
  const gy = typeof ctx.groundY === 'function' ? ctx.groundY : () => 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const pv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  const cartMat = atlas.material(); // ONE shared material for all three cart IMs
  const plainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  const add = (geo, mat, name) => {
    const im = new THREE.InstancedMesh(geo, mat, 1);
    im.name = name; im.count = 0; im.frustumCulled = false;
    group.add(im); geos.push(geo);
    return im;
  };
  const set = (im, i, it, y, tint) => {
    pv.set(it.x, y, it.z);
    q.setFromAxisAngle(up, it.r || 0); // rotY(r) maps local +X to (cos r, 0, -sin r) = street tangent
    m4.compose(pv, q, one);
    im.setMatrixAt(i, m4);
    im.setColorAt(i, col.setHex(tint));
  };
  const fin = (im) => {
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  };
  // --- carts: 3 kinds, one IM each (pho / grill / snack+drink)
  const byK = [[], [], []];
  for (const it of D.carts) byK[it.k % 3].push(it);
  const names = ['pho', 'grill', 'snack'];
  const cartGeos = [cartPhoGeo(THREE, cells[0]), cartGrillGeo(THREE, cells[1]), cartSnackGeo(THREE, cells[2])];
  cartGeos.forEach((g, kk) => {
    const im = add(g, cartMat, 'pc16-cart-' + names[kk]);
    im.count = byK[kk].length;
    byK[kk].forEach((it, i) => set(im, i, it, gy(it.x, it.z) || 0, CART_TINTS[it.c % 4]));
    fin(im);
  });
  // --- tables (plastic hues) + vendors (cloth hues; no collider: pedestrians)
  const tIM = add(tableGeo(THREE), plainMat, 'pc16-table');
  tIM.count = D.tables.length;
  D.tables.forEach((it, i) => set(tIM, i, it, gy(it.x, it.z) || 0, TABLE_COLS[it.c % 4]));
  fin(tIM);
  const vIM = add(vendorGeo(THREE), plainMat, 'pc16-vendor');
  vIM.count = D.vendors.length;
  D.vendors.forEach((it, i) => set(vIM, i, it, gy(it.x, it.z) || 0, VENDOR_COLS[it.c % 6]));
  fin(vIM);
  // --- colliders: AABB of the rotated footprint (carts solid, tables solid)
  const box = (it, L, Dp, h) => {
    const cs = Math.cos(it.r), sn = Math.sin(it.r);
    const ex = Math.abs(cs) * L / 2 + Math.abs(sn) * Dp / 2;
    const ez = Math.abs(sn) * L / 2 + Math.abs(cs) * Dp / 2;
    const y0 = gy(it.x, it.z) || 0;
    const ci = colliders.add([it.x - ex, y0, it.z - ez], [it.x + ex, y0 + h, it.z + ez]);
    if (ci) cols.push(ci);
  };
  for (const it of D.carts) box(it, 1.8, 0.95, 1.95);
  for (const it of D.tables) box(it, 0.95, 0.95, 0.6);
  // --- smoke/steam: ONE shared Points mesh (charcoal k=0 grey, steam k=1 white)
  const n = D.smoke.length;
  const pos = new Float32Array(n * 3), cg = new Float32Array(n * 3);
  const base = new Float32Array(n * 3), ph = new Float32Array(n), spd = new Float32Array(n), rise = new Float32Array(n);
  D.smoke.forEach((s, i) => {
    const y0 = (gy(s.x, s.z) || 0) + (s.k === 0 ? 1.35 : 1.05); // grill top / pho pot lid
    base[i * 3] = s.x; base[i * 3 + 1] = y0; base[i * 3 + 2] = s.z;
    ph[i] = (i * 0.6180339887) % 1; // golden-ratio phase: evenly spread, no clustering
    spd[i] = s.k === 0 ? 0.1 + 0.0125 * ((i * 7) % 5) : 0.13 + 0.0167 * ((i * 5) % 4);
    rise[i] = s.k === 0 ? 2.9 : 2.1;
    pos[i * 3] = s.x; pos[i * 3 + 1] = y0; pos[i * 3 + 2] = s.z;
    const c = s.k === 0 ? [0.45, 0.43, 0.41] : [0.86, 0.87, 0.89];
    cg[i * 3] = c[0]; cg[i * 3 + 1] = c[1]; cg[i * 3 + 2] = c[2];
  });
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sGeo.setAttribute('color', new THREE.BufferAttribute(cg, 3));
  const sMat = new THREE.PointsMaterial({
    size: 1.1, map: puffTex(THREE), transparent: true, opacity: 0.42,
    depthWrite: false, vertexColors: true, sizeAttenuation: true,
  });
  const pts = new THREE.Points(sGeo, sMat);
  pts.name = 'pc16-smoke'; pts.frustumCulled = false;
  group.add(pts); geos.push(sGeo);
  // tick: rise + widening drift + wrap; registry calls tick(t, x, z) while loaded
  return function tick(t) {
    for (let i = 0; i < n; i++) {
      const cyc = (t * spd[i] + ph[i]) % 1;
      const d = 0.4 * cyc; // drift grows with height (plume spreads as it rises)
      pos[i * 3] = base[i * 3] + Math.sin(t * 0.7 + ph[i] * 6.2832) * d;
      pos[i * 3 + 1] = base[i * 3 + 1] + cyc * rise[i];
      pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.6 + ph[i] * 6.2832) * d;
    }
    sGeo.attributes.position.needsUpdate = true;
  };
}

registerPhoCo({ id: 'PC16', area: AREA, build });