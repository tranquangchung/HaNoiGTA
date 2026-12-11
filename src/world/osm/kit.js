// kit.js — shared landmark templates for ?map=osm (BRIEF_OSM_LOOK kit).
// Each build*(THREE, ring, opts) returns ONE merged, non-indexed BufferGeometry
// carrying vertex colours (position / normal / color / uv). No materials are
// created here and never per call: the caller assigns a single shared
// vertex-coloured material. Triangle counts stay in the low hundreds so dense
// tiles can afford landmarks next to the nhà ống pass.
//
// ring = [[x,z], ...] footprint polygon (world metres, x east / z south).
// opts = { seed, h, levels, paint } — all optional, deterministic defaults.

// ---------------- palette ---------------------------------------------------------

const CREAM = [0.87, 0.82, 0.72];
const WHITE = [0.92, 0.92, 0.90];
const STONE = [0.80, 0.78, 0.72];
const YELLOW = [0.88, 0.78, 0.35];
const RED = [0.48, 0.13, 0.10];          // cột đỏ / temple lacquer
const TILE_RED = [0.44, 0.21, 0.15];     // ngói đỏ nâu
const TILE_DK = [0.30, 0.20, 0.17];
const TON = [0.56, 0.59, 0.61];          // mái tôn
const TON_DK = [0.42, 0.45, 0.47];
const GLASS = [0.15, 0.21, 0.27];
const SHUT_BLUE = [0.15, 0.30, 0.46];    // cửa chớp xanh
const WOOD = [0.30, 0.20, 0.12];
const CONCRETE = [0.34, 0.33, 0.3];
const GREEN_TRIM = [0.20, 0.42, 0.30];

// ---------------- tiny geometry writer ---------------------------------------------

function acc() { return { p: [], n: [], c: [], u: [] }; }

// Quad a-b-c-d (triangulated a-b-c + a-c-d) oriented to face n; uv 0..1.
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { // always wind toward n (materials are DoubleSide: back faces render dark)
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; }
  }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) {
    A.p.push(t[i][0], t[i][1], t[i][2]);
    A.n.push(nx, ny, nz);
    A.c.push(c[0], c[1], c[2]);
    A.u.push(uv[i][0], uv[i][1]);
  }
}

// Cross product helper for winding orientation.
function xprod(e1, e2) {
  return [e1[1] * e2[2] - e1[2] * e2[1],
    e1[2] * e2[0] - e1[0] * e2[2],
    e1[0] * e2[1] - e1[1] * e2[0]];
}

// Triangle, re-ordered so the winding faces n.
function tri(A, p0, p1, p2, nx, ny, nz, c) {
  const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const g = xprod(e1, e2);
  if (g[0] * nx + g[1] * ny + g[2] * nz < 0) { const t = p1; p1 = p2; p2 = t; }
  A.p.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
  A.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  A.c.push(c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]);
  A.u.push(0, 0, 1, 0, 0.5, 1);
}

// Quad that re-orders p1/p2 when the raw winding faces away from n.
function qo(A, p0, p1, p2, p3, nx, ny, nz, c) {
  const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const g = xprod(e1, e2);
  // reversed winding keeps the quad whole (swapping only p1/p2 made a bow-tie)
  if (g[0] * nx + g[1] * ny + g[2] * nz < 0) q(A, p0, p3, p2, p1, nx, ny, nz, c);
  else q(A, p0, p1, p2, p3, nx, ny, nz, c);
}

// Oriented box: base centre (ox,oy,oz), w along (dx,dz), h up, dp along (nx,nz).
// Front / top / two sides; no back or bottom (hidden against walls anyway).
function box(A, ox, oy, oz, dx, dz, nx, nz, w, h, dp, c) {
  const ax = ox - dx * w / 2, az = oz - dz * w / 2;
  const bx = ox + dx * w / 2, bz = oz + dz * w / 2;
  const fx = ax + nx * dp, fz = az + nz * dp;
  const gx = bx + nx * dp, gz = bz + nz * dp;
  const ty = oy + h;
  q(A, [ax, oy, az], [bx, oy, bz], [gx, ty, gz], [fx, ty, fz], nx, 0, nz, c);
  q(A, [ax, ty, az], [bx, ty, bz], [gx, ty, gz], [fx, ty, fz], 0, 1, 0, c);
  q(A, [ax, oy, az], [fx, oy, fz], [fx, ty, fz], [ax, ty, az], -dx, 0, -dz, c);
  q(A, [bx, oy, bz], [gx, oy, gz], [gx, ty, gz], [bx, ty, bz], dx, 0, dz, c);
}

// Vertical cylinder (columns), seg-gon sides + flat cap.
function cyl(A, x, y, z, r, h, c, seg) {
  seg = seg || 6;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const x0 = x + Math.cos(a0) * r, z0 = z + Math.sin(a0) * r;
    const x1 = x + Math.cos(a1) * r, z1 = z + Math.sin(a1) * r;
    q(A, [x0, y, z0], [x1, y, z1], [x1, y + h, z1], [x0, y + h, z0],
      (x0 + x1) / 2 - x, 0, (z0 + z1) / 2 - z, c);
  }
  const cx = x, cy = y + h, cz = z;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    tri(A, [cx, cy, cz],
      [x + Math.cos(a0) * r, cy, z + Math.sin(a0) * r],
      [x + Math.cos(a1) * r, cy, z + Math.sin(a1) * r], 0, 1, 0, c);
  }
}

// Pyramid / spire over an oriented rect base (centre ox,oz at oy).
// w along (dx,dz), dp along (nx,nz), apex h above.
function pyramid(A, ox, oy, oz, dx, dz, nx, nz, w, dp, h, c) {
  const ax = ox - dx * w / 2, az = oz - dz * w / 2;
  const bx = ox + dx * w / 2, bz = oz + dz * w / 2;
  const gx = bx + nx * dp, gz = bz + nz * dp;
  const fx = ax + nx * dp, fz = az + nz * dp;
  const apex = [ox, oy + h, oz];
  tri(A, [ax, oy, az], [bx, oy, bz], apex, -nx, 0, -nz, c);
  tri(A, [bx, oy, bz], [gx, oy, gz], apex, dx, 0, dz, c);
  tri(A, [gx, oy, gz], [fx, oy, fz], apex, nx, 0, nz, c);
  tri(A, [fx, oy, fz], [ax, oy, az], apex, -dx, 0, -dz, c);
}

// ---------------- footprint helpers -------------------------------------------------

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

function ringCentroid(r) {
  let x = 0, z = 0;
  for (const p of r) { x += p[0]; z += p[1]; }
  return [x / r.length, z / r.length];
}

// Edge frames: midpoint, unit dir, outward normal (away from centroid), length.
function edgesOf(ring) {
  const [cx, cz] = ringCentroid(ring);
  const out = [];
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % n];
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.4) continue;
    const ux = dx / len, uz = dz / len;
    let nx = uz, nz = -ux;
    const mx = (p0[0] + p1[0]) / 2 - cx, mz = (p0[1] + p1[1]) / 2 - cz;
    if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
    out.push({
      mx: (p0[0] + p1[0]) / 2, mz: (p0[1] + p1[1]) / 2,
      ux, uz, nx, nz, len,
    });
  }
  return out;
}

function longestEdge(ring) {
  let best = null;
  for (const e of edgesOf(ring)) if (!best || e.len > best.len) best = e;
  return best;
}

// Perimeter wall quads y0..y1.
function walls(A, ring, y0, y1, c) {
  for (const e of edgesOf(ring)) {
    const p0 = [e.mx - e.ux * e.len / 2, y0, e.mz - e.uz * e.len / 2];
    const p1 = [e.mx + e.ux * e.len / 2, y0, e.mz + e.uz * e.len / 2];
    qo(A, p0, p1, [p1[0], y1, p1[2]], [p0[0], y1, p0[2]], e.nx, 0, e.nz, c);
  }
}

// Flat roof slab over the footprint (slightly inset-free; parapet optional).
function flatRoof(A, ring, y, c) {
  const r = closedOff(ring);
  const k = KT.ShapeUtils.triangulateShape(r.map((p) => new KT.Vector2(p[0], p[1])), []);
  for (const t of k) tri(A, [r[t[0]][0], y, r[t[0]][1]], [r[t[1]][0], y, r[t[1]][1]], [r[t[2]][0], y, r[t[2]][1]], 0, 1, 0, c);
}
let KT = null; // THREE, set by buildByKind
// earcut wants the ring without its repeated closing point
function closedOff(ring) {
  const a = ring[0], b = ring[ring.length - 1];
  return Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05 ? ring.slice(0, -1) : ring;
}

// Gable roof over the bbox, ridge along the long axis. curve=1 gives the
// concave (steep-at-ridge) temple profile; ends adds gable triangles.
// Roofs follow the longest wall, not the world axes: turn the footprint
// square, build the roof on its bounding box, turn the new vertices back.
function gable(A, ring, eave, rise, over, c, o) {
  let th = 0, best = 0;
  for (const e of edgesOf(ring)) if (e.len > best) { best = e.len; th = Math.atan2(e.uz, e.ux); }
  const cs = Math.cos(th), sn = Math.sin(th), n0 = A.p.length;
  gableBox(A, ring.map((p) => [p[0] * cs + p[1] * sn, -p[0] * sn + p[1] * cs]), eave, rise, over, c, o);
  for (const arr of [A.p, A.n]) for (let k = n0; k < arr.length; k += 3) {
    const x = arr[k], z = arr[k + 2];
    arr[k] = x * cs - z * sn; arr[k + 2] = x * sn + z * cs;
  }
}
function gableBox(A, ring, eave, rise, over, c, o) {
  o = o || {};
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  const longX = (mxx - mnx) >= (mxz - mnz);
  const cz = (mnz + mxz) / 2, cx = (mnx + mxx) / 2;
  const a0 = longX ? mnz : mnx, a1 = longX ? mxz : mxx;   // short-axis span
  const b0 = longX ? mnx : mnz, b1 = longX ? mxx : mxz;   // ridge span
  const TS = o.curve ? [0, 0.45, 0.78, 1] : [0, 1];
  const yOf = (t) => eave + rise * (o.curve ? 0.38 * t + 0.62 * t * t : t);
  const hOf = (t) => (1 - t) * (a1 - a0) / 2;             // horiz. dist from ridge
  for (const s of [1, -1]) {
    for (let i = 0; i < TS.length - 1; i++) {
      const t0 = TS[i], t1 = TS[i + 1];
      const mid = longX ? cz : cx;
      const z0 = mid + s * (hOf(t0) + over), z1 = mid + s * (hOf(t1) + over * (1 - t1));
      const y0 = yOf(t0), y1 = yOf(t1);
      const ry = z1 - z0, yy = y1 - y0;
      const nl = Math.hypot(ry, yy) || 1;
      // up and outward, whichever side of the ridge
      const ny = Math.abs(ry) / nl, nz = yy / nl * s;
      if (longX) {
        qo(A, [b0, y0, z0], [b1, y0, z0], [b1, y1, z1], [b0, y1, z1], 0, ny, nz, c);
      } else {
        qo(A, [z0, y0, b0], [z0, y0, b1], [z1, y1, b1], [z1, y1, b0], nz, ny, 0, c);
      }
    }
  }
  if (o.ends) {
    const yc = o.cEnd || c;
    if (longX) {
      tri(A, [mnx, eave, mnz], [mnx, eave, mxz], [mnx, eave + rise, cz], -1, 0, 0, yc);
      tri(A, [mxx, eave, mxz], [mxx, eave, mnz], [mxx, eave + rise, cz], 1, 0, 0, yc);
    } else {
      tri(A, [mnx, eave, mnz], [mxx, eave, mnz], [cx, eave + rise, mnz], 0, 0, -1, yc);
      tri(A, [mxx, eave, mxz], [mnx, eave, mxz], [cx, eave + rise, mxz], 0, 0, 1, yc);
    }
  }
  // ridge cap
  const rh = 0.22;
  if (longX) box(A, cx, eave + rise - 0.06, cz, 1, 0, 0, 1, mxx - mnx, rh, rh, o.cRidge || TILE_DK);
  else box(A, cx, eave + rise - 0.06, cz, 0, 1, 1, 0, mxz - mnz, rh, rh, o.cRidge || TILE_DK);
}

function finish(THREE, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  g.computeBoundingSphere();
  return g;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------- chùa / đền (temple, pagoda) ----------------------------------------
// Cream walls, red columns + beam, curved red-brown tile roof, tam quan gate.

function buildTemple(THREE, ring, opts) {
  const A = acc();
  const o = opts || {};
  const h = o.h || 3.8;
  const wall = o.paint || CREAM;
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  walls(A, ring, 0, h, wall);
  flatRoof(A, ring, h + 0.01, CONCRETE);
  const shortSpan = Math.min(mxx - mnx, mxz - mnz);
  const rise = Math.min(shortSpan * 0.42, 3.0) + 0.5;
  gable(A, ring, h + 0.15, rise, 0.9, TILE_RED,
    { curve: 1, ends: 1, cEnd: wall, cRidge: TILE_DK });
  const e = longestEdge(ring);
  if (e) {
    // red columns + beam along the front edge
    const nc = Math.max(2, Math.round(e.len / 3));
    for (let i = 0; i <= nc; i++) {
      const t = (i / nc - 0.5) * e.len * 0.92;
      cyl(A, e.mx + e.ux * t + e.nx * 0.35, 0, e.mz + e.uz * t + e.nz * 0.35,
        0.17, h + 0.1, RED, 6);
    }
    box(A, e.mx + e.nx * 0.35, h - 0.3, e.mz + e.nz * 0.35,
      e.ux, e.uz, e.nx, e.nz, e.len * 0.95, 0.32, 0.24, RED);
    // tam quan: posts, side bays, lintel, small curved gate roof
    const gw = Math.min(e.len * 0.42, 7);
    const gx = e.mx + e.nx * 2.2, gz = e.mz + e.nz * 2.2;
    for (const s of [-1, 1]) {
      box(A, gx + e.ux * s * gw / 2, 0, gz + e.uz * s * gw / 2,
        e.ux, e.uz, e.nx, e.nz, 0.42, h + 0.9, 0.42, RED);
      box(A, gx + e.ux * s * (gw / 2 + 1.05), 0, gz + e.uz * s * (gw / 2 + 1.05),
        e.ux, e.uz, e.nx, e.nz, 1.5, h * 0.6, 0.5, wall);
    }
    box(A, gx, h + 0.5, gz, e.ux, e.uz, e.nx, e.nz, gw + 1.2, 0.4, 0.5, RED);
    const yr = h + 1.5, ye = h + 0.95, gd = 1.15, W2 = (gw + 1.7) / 2;
    for (const s of [1, -1]) {
      const ex = s > 0 ? e.nx * gd : -e.nx * 0.15;
      const ez = s > 0 ? e.nz * gd : -e.nz * 0.15;
      qo(A, [gx - e.ux * W2, yr, gz - e.uz * W2], [gx + e.ux * W2, yr, gz + e.uz * W2],
        [gx + ex + e.ux * W2, ye, gz + ez + e.uz * W2],
        [gx + ex - e.ux * W2, ye, gz + ez - e.uz * W2],
        e.nx * s * 0.4, 0.85, e.nz * s * 0.4, TILE_RED);
    }
    box(A, gx, yr - 0.06, gz, e.ux, e.uz, e.nx, e.nz, gw + 1.8, 0.16, 0.16, TILE_DK);
    // incense burner in the yard
    box(A, e.mx + e.nx * 4.2, 0, e.mz + e.nz * 4.2,
      e.ux, e.uz, e.nx, e.nz, 1.1, 0.85, 0.7, [0.45, 0.34, 0.2]);
  }
  return finish(THREE, A);
}

// ---------------- biệt thự Pháp (French villa) ---------------------------------------
// Yellow walls, white plinth/cornice, blue shutters, dark tile roof, porch.

function buildVilla(THREE, ring, opts) {
  const A = acc();
  const o = opts || {};
  const F = 3.1;
  const lv = o.levels || 2;
  const h = F * lv;
  const wall = o.paint || YELLOW;
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  walls(A, ring, 0, h, wall);
  flatRoof(A, ring, h + 0.01, CONCRETE);
  for (const e of edgesOf(ring)) {
    box(A, e.mx, 0, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.5, 0.12, WHITE);
    box(A, e.mx, h - 0.35, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.35, 0.16, WHITE);
    if (lv >= 2) box(A, e.mx, F - 0.1, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.12, 0.1, WHITE);
  }
  // windows with blue shutters, one row per floor per edge
  for (const e of edgesOf(ring)) {
    const nw = Math.max(1, Math.floor(e.len / 3.6));
    for (let f = 0; f < lv; f++) {
      const wy = F * f + 1.05;
      for (let i = 0; i < nw; i++) {
        const t = ((i + 0.5) / nw - 0.5) * e.len * 0.84;
        const px = e.mx + e.ux * t + e.nx * 0.03;
        const pz = e.mz + e.uz * t + e.nz * 0.03;
        qo(A, [px - e.ux * 0.55, wy, pz - e.uz * 0.55],
          [px + e.ux * 0.55, wy, pz + e.uz * 0.55],
          [px + e.ux * 0.55, wy + 1.5, pz + e.uz * 0.55],
          [px - e.ux * 0.55, wy + 1.5, pz - e.uz * 0.55],
          e.nx, 0, e.nz, GLASS);
        for (const s of [-1, 1]) {
          box(A, px + e.ux * s * 0.8, wy - 0.05, pz + e.uz * s * 0.8,
            e.ux, e.uz, e.nx, e.nz, 0.44, 1.62, 0.08, SHUT_BLUE);
        }
      }
    }
  }
  // door + porch on the longest edge
  const e = longestEdge(ring);
  if (e) {
    box(A, e.mx + e.nx * 0.05, 0, e.mz + e.nz * 0.05,
      e.ux, e.uz, e.nx, e.nz, 1.3, 2.3, 0.1, WOOD);
    for (const s of [-1, 1]) {
      cyl(A, e.mx + e.ux * s * 1.7 + e.nx * 1.25, 0,
        e.mz + e.uz * s * 1.7 + e.nz * 1.25, 0.14, 2.9, WHITE, 6);
    }
    box(A, e.mx + e.nx * 0.7, 2.9, e.mz + e.nz * 0.7,
      e.ux, e.uz, e.nx, e.nz, 4.2, 0.18, 1.5, WHITE);
  }
  const shortSpan = Math.min(mxx - mnx, mxz - mnz);
  gable(A, ring, h + 0.05, Math.min(shortSpan * 0.4, 2.8) + 0.4, 0.55, TILE_DK,
    { ends: 1, cEnd: wall });
  return finish(THREE, A);
}

// ---------------- chợ (market) -------------------------------------------------------
// Pale concrete hall, big steep corrugated-tôn ( tôn ) roof, dark stall openings
// and an awning along the front.

function buildMarket(THREE, ring, opts) {
  const A = acc();
  const o = opts || {};
  const h = o.h || 4.6;
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  walls(A, ring, 0, h, CONCRETE);
  flatRoof(A, ring, h + 0.01, CONCRETE);
  const shortSpan = Math.min(mxx - mnx, mxz - mnz);
  gable(A, ring, h, Math.min(shortSpan * 0.55, 5.5), 0.7, TON,
    { ends: 1, cEnd: CONCRETE, cRidge: TON_DK });
  const e = longestEdge(ring);
  if (e) {
    // stall openings + awning
    const n = Math.max(2, Math.floor(e.len / 4));
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n - 0.5) * e.len * 0.9;
      const px = e.mx + e.ux * t + e.nx * 0.03;
      const pz = e.mz + e.uz * t + e.nz * 0.03;
      qo(A, [px - e.ux * 1.3, 0.25, pz - e.uz * 1.3],
        [px + e.ux * 1.3, 0.25, pz + e.uz * 1.3],
        [px + e.ux * 1.3, 2.9, pz + e.uz * 1.3],
        [px - e.ux * 1.3, 2.9, pz - e.uz * 1.3],
        e.nx, 0, e.nz, [0.11, 0.11, 0.12]);
    }
    // sloped awning: wall y3.5 -> outer y3.0, 1.4 m deep
    const ax = e.mx + e.nx * 1.4, az = e.mz + e.nz * 1.4;
    qo(A, [e.mx - e.ux * e.len / 2, 3.5, e.mz - e.uz * e.len / 2],
      [e.mx + e.ux * e.len / 2, 3.5, e.mz + e.uz * e.len / 2],
      [ax + e.ux * e.len / 2, 3.0, az + e.uz * e.len / 2],
      [ax - e.ux * e.len / 2, 3.0, az - e.uz * e.len / 2],
      e.nx * 0.3, 0.9, e.nz * 0.3, TON_DK);
    // valance strip under the awning edge
    qo(A, [ax - e.ux * e.len / 2, 2.82, az - e.uz * e.len / 2],
      [ax + e.ux * e.len / 2, 2.82, az + e.uz * e.len / 2],
      [ax + e.ux * e.len / 2, 3.0, az + e.uz * e.len / 2],
      [ax - e.ux * e.len / 2, 3.0, az - e.uz * e.len / 2],
      e.nx, 0, e.nz, TON);
  }
  return finish(THREE, A);
}

// ---------------- trường học (school) --------------------------------------------------
// Long two-storey yellow block, white trim, front corridor with columns.

function buildSchool(THREE, ring, opts) {
  const A = acc();
  const o = opts || {};
  const F = 3.2;
  const lv = o.levels || 2;
  const h = F * lv;
  const wall = o.paint || YELLOW;
  walls(A, ring, 0, h, wall);
  flatRoof(A, ring, h + 0.01, CONCRETE);
  for (const e of edgesOf(ring)) {
    box(A, e.mx, h - 0.3, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.3, 0.14, WHITE);
    if (lv >= 2) box(A, e.mx, F - 0.1, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.12, 0.1, WHITE);
    // window rows
    const nw = Math.max(1, Math.floor(e.len / 3.2));
    for (let f = 0; f < lv; f++) {
      const wy = F * f + 1.1;
      for (let i = 0; i < nw; i++) {
        const t = ((i + 0.5) / nw - 0.5) * e.len * 0.88;
        const px = e.mx + e.ux * t + e.nx * 0.03;
        const pz = e.mz + e.uz * t + e.nz * 0.03;
        qo(A, [px - e.ux * 0.7, wy, pz - e.uz * 0.7],
          [px + e.ux * 0.7, wy, pz + e.uz * 0.7],
          [px + e.ux * 0.7, wy + 1.3, pz + e.uz * 0.7],
          [px - e.ux * 0.7, wy + 1.3, pz - e.uz * 0.7],
          e.nx, 0, e.nz, GLASS);
      }
    }
  }
  // corridor along the longest edge: slab + columns + low wall
  const e = longestEdge(ring);
  if (e) {
    const cd = 2.0;
    box(A, e.mx + e.nx * cd / 2, F - 0.35, e.mz + e.nz * cd / 2,
      e.ux, e.uz, e.nx, e.nz, e.len, 0.18, cd, CONCRETE);
    const nc = Math.max(2, Math.floor(e.len / 3));
    for (let i = 0; i <= nc; i++) {
      const t = (i / nc - 0.5) * e.len * 0.96;
      box(A, e.mx + e.ux * t + e.nx * (cd - 0.2), 0, e.mz + e.uz * t + e.nz * (cd - 0.2),
        e.ux, e.uz, e.nx, e.nz, 0.22, F - 0.35, 0.22, WHITE);
    }
    // main door under the corridor
    box(A, e.mx + e.nx * 0.04, 0, e.mz + e.nz * 0.04,
      e.ux, e.uz, e.nx, e.nz, 1.8, 2.4, 0.08, GREEN_TRIM);
  }
  return finish(THREE, A);
}

// ---------------- bệnh viện (hospital) ------------------------------------------------
// White multi-storey block, continuous glazing bands per floor, red cross,
// flat roof with parapet, entrance canopy.

function buildHospital(THREE, ring, opts) {
  const A = acc();
  const o = opts || {};
  const F = 3.2;
  const lv = o.levels || 5;
  const h = F * lv;
  const wall = o.paint || WHITE;
  walls(A, ring, 0, h, wall);
  flatRoof(A, ring, h + 0.01, CONCRETE);
  for (const e of edgesOf(ring)) {
    // parapet
    box(A, e.mx, h, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.7, 0.2, wall);
    // glazing band per floor above ground
    for (let f = 1; f < lv; f++) {
      const wy = F * f + 1.0;
      qo(A, [e.mx - e.ux * e.len * 0.46, wy, e.mz - e.uz * e.len * 0.46],
        [e.mx + e.ux * e.len * 0.46, wy, e.mz + e.uz * e.len * 0.46],
        [e.mx + e.ux * e.len * 0.46, wy + 1.3, e.mz + e.uz * e.len * 0.46],
        [e.mx - e.ux * e.len * 0.46, wy + 1.3, e.mz - e.uz * e.len * 0.46],
        e.nx, 0, e.nz, GLASS);
    }
    // ground-floor shopline glass
    qo(A, [e.mx - e.ux * e.len * 0.44, 0.9, e.mz - e.uz * e.len * 0.44],
      [e.mx + e.ux * e.len * 0.44, 0.9, e.mz + e.uz * e.len * 0.44],
      [e.mx + e.ux * e.len * 0.44, 2.3, e.mz + e.uz * e.len * 0.44],
      [e.mx - e.ux * e.len * 0.44, 2.3, e.mz - e.uz * e.len * 0.44],
      e.nx, 0, e.nz, [0.2, 0.27, 0.33]);
  }
  const e = longestEdge(ring);
  if (e) {
    // red cross near the top of the front facade
    const cy = h - 2.6, cx = e.mx + e.nx * 0.06, cz = e.mz + e.nz * 0.06;
    box(A, cx, cy - 0.8, cz, e.ux, e.uz, e.nx, e.nz, 0.5, 1.7, 0.1, [0.72, 0.1, 0.1]);
    box(A, cx, cy - 0.15, cz, e.ux, e.uz, e.nx, e.nz, 1.7, 0.5, 0.1, [0.72, 0.1, 0.1]);
    // entrance canopy + doors
    box(A, e.mx + e.nx * 1.1, 2.7, e.mz + e.nz * 1.1,
      e.ux, e.uz, e.nx, e.nz, 5.0, 0.16, 2.2, [0.85, 0.85, 0.85]);
    box(A, e.mx + e.nx * 0.05, 0, e.mz + e.nz * 0.05,
      e.ux, e.uz, e.nx, e.nz, 2.6, 2.4, 0.08, GLASS);
  }
  // rooftop mechanical box
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  box(A, (mnx + mxx) / 2, h + 0.1, (mnz + mxz) / 2, 1, 0, 0, 1,
    Math.min(4, (mxx - mnx) * 0.3), 1.4, Math.min(3, (mxz - mnz) * 0.3), CONCRETE);
  return finish(THREE, A);
}

// ---------------- bảo tàng (museum) ---------------------------------------------------
// Stone block with a French-style portico: columns, entablature, pediment, steps.

function buildMuseum(THREE, ring, opts) {
  const A = acc();
  const o = opts || {};
  const F = 3.2;
  const h = o.h || F * 2;
  const wall = o.paint || STONE;
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  walls(A, ring, 0, h, wall);
  flatRoof(A, ring, h + 0.01, CONCRETE);
  const e = longestEdge(ring);
  // side/back windows
  for (const ed of edgesOf(ring)) {
    if (e && ed === e) continue;
    const nw = Math.max(1, Math.floor(ed.len / 3.4));
    for (let i = 0; i < nw; i++) {
      const t = ((i + 0.5) / nw - 0.5) * ed.len * 0.8;
      const px = ed.mx + ed.ux * t + ed.nx * 0.03;
      const pz = ed.mz + ed.uz * t + ed.nz * 0.03;
      qo(A, [px - ed.ux * 0.55, 1.4, pz - ed.uz * 0.55],
        [px + ed.ux * 0.55, 1.4, pz + ed.uz * 0.55],
        [px + ed.ux * 0.55, 3.4, pz + ed.uz * 0.55],
        [px - ed.ux * 0.55, 3.4, pz - ed.uz * 0.55],
        ed.nx, 0, ed.nz, GLASS);
    }
  }
  if (e) {
    const W = Math.min(e.len * 0.62, 12);       // portico width
    const d0 = 1.9;                             // portico depth
    const ch = 4.6;                             // column height
    const nc = 6;
    for (let i = 0; i < nc; i++) {
      const t = (i / (nc - 1) - 0.5) * W * 0.86;
      cyl(A, e.mx + e.ux * t + e.nx * d0, 0.6, e.mz + e.uz * t + e.nz * d0,
        0.34, ch, WHITE, 6);
    }
    // entablature
    box(A, e.mx + e.nx * d0 / 2, 0.6 + ch, e.mz + e.nz * d0 / 2,
      e.ux, e.uz, e.nx, e.nz, W, 0.75, d0 + 0.3, WHITE);
    // pediment: front + back triangles, two slope quads
    const y0 = 0.6 + ch + 0.75, ph = 1.7;
    const f1 = [e.mx - e.ux * W / 2 + e.nx * (d0 + 0.15), y0, e.mz - e.uz * W / 2 + e.nz * (d0 + 0.15)];
    const f2 = [e.mx + e.ux * W / 2 + e.nx * (d0 + 0.15), y0, e.mz + e.uz * W / 2 + e.nz * (d0 + 0.15)];
    const fa = [e.mx + e.nx * (d0 + 0.15), y0 + ph, e.mz + e.nz * (d0 + 0.15)];
    const b1 = [e.mx - e.ux * W / 2 - e.nx * 0.1, y0, e.mz - e.uz * W / 2 - e.nz * 0.1];
    const b2 = [e.mx + e.ux * W / 2 - e.nx * 0.1, y0, e.mz + e.uz * W / 2 - e.nz * 0.1];
    const ba = [e.mx - e.nx * 0.1, y0 + ph, e.mz - e.nz * 0.1];
    tri(A, f1, f2, fa, e.nx, 0, e.nz, wall);
    tri(A, b2, b1, ba, -e.nx, 0, -e.nz, wall);
    qo(A, f1, fa, ba, b1, -e.ux * 0.5, 0.8, -e.uz * 0.5, wall);
    qo(A, fa, f2, b2, ba, e.ux * 0.5, 0.8, e.uz * 0.5, wall);
    // steps
    box(A, e.mx + e.nx * (d0 + 0.7), 0, e.mz + e.nz * (d0 + 0.7),
      e.ux, e.uz, e.nx, e.nz, W + 1.2, 0.3, 1.4, STONE);
    box(A, e.mx + e.nx * (d0 + 0.2), 0.3, e.mz + e.nz * (d0 + 0.2),
      e.ux, e.uz, e.nx, e.nz, W + 0.6, 0.3, 0.8, STONE);
    // main door
    box(A, e.mx + e.nx * 0.04, 0.6, e.mz + e.nz * 0.04,
      e.ux, e.uz, e.nx, e.nz, 2.0, 2.8, 0.08, WOOD);
  }
  return finish(THREE, A);
}

// ---------------- khách sạn cao tầng (high-rise hotel) ----------------------------------
// Cream tower, glazing band + balcony slab per floor, parapet, roof plant.

function buildHotel(THREE, ring, opts) {
  const A = acc();
  const o = opts || {};
  const F = 3.0;
  const lv = o.levels || 12;
  const h = F * lv;
  const wall = o.paint || CREAM;
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  walls(A, ring, 0, h, wall);
  flatRoof(A, ring, h + 0.01, CONCRETE);
  for (const e of edgesOf(ring)) {
    box(A, e.mx, h, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.8, 0.22, wall);
    for (let f = 0; f < lv; f++) {
      const wy = F * f + 0.95;
      // glazing band
      qo(A, [e.mx - e.ux * e.len * 0.42, wy, e.mz - e.uz * e.len * 0.42],
        [e.mx + e.ux * e.len * 0.42, wy, e.mz + e.uz * e.len * 0.42],
        [e.mx + e.ux * e.len * 0.42, wy + 1.35, e.mz + e.uz * e.len * 0.42],
        [e.mx - e.ux * e.len * 0.42, wy + 1.35, e.mz - e.uz * e.len * 0.42],
        e.nx, 0, e.nz, f === 0 ? [0.2, 0.27, 0.33] : GLASS);
      // balcony slab
      box(A, e.mx + e.nx * 0.28, F * f + 0.1, e.mz + e.nz * 0.28,
        e.ux, e.uz, e.nx, e.nz, e.len * 0.88, 0.12, 0.56, WHITE);
    }
  }
  const e = longestEdge(ring);
  if (e) {
    // entrance canopy
    box(A, e.mx + e.nx * 1.3, 2.9, e.mz + e.nz * 1.3,
      e.ux, e.uz, e.nx, e.nz, 5.5, 0.16, 2.6, [0.35, 0.3, 0.28]);
    for (const s of [-1, 1]) {
      cyl(A, e.mx + e.ux * s * 2.2 + e.nx * 2.3, 0, e.mz + e.uz * s * 2.2 + e.nz * 2.3,
        0.12, 2.9, [0.5, 0.45, 0.4], 6);
    }
  }
  // roof plant + water tank
  box(A, (mnx + mxx) / 2, h + 0.1, (mnz + mxz) / 2, 1, 0, 0, 1,
    Math.min(5, (mxx - mnx) * 0.35), 1.6, Math.min(4, (mxz - mnz) * 0.35), CONCRETE);
  cyl(A, (mnx + mxx) / 2 + (mxx - mnx) * 0.25, h + 0.1, (mnz + mxz) / 2,
    0.8, 1.8, [0.55, 0.57, 0.6], 8);
  return finish(THREE, A);
}

// ---------------- nhà thờ nhỏ (small church) --------------------------------------------
// Cream nave with steep dark gable, corner bell tower + spire + cross,
// wooden door, side buttresses.

function buildChurch(THREE, ring, opts) {
  const A = acc();
  const o = opts || {};
  const h = o.h || 6.5;
  const wall = o.paint || CREAM;
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  walls(A, ring, 0, h, wall);
  flatRoof(A, ring, h + 0.01, CONCRETE);
  const shortSpan = Math.min(mxx - mnx, mxz - mnz);
  gable(A, ring, h, Math.min(shortSpan * 0.5, 4.2), 0.5, TILE_DK,
    { ends: 1, cEnd: wall });
  const e = longestEdge(ring);
  // buttresses on side edges
  for (const ed of edgesOf(ring)) {
    if (e && ed === e) continue;
    const nb = Math.max(1, Math.floor(ed.len / 4.5));
    for (let i = 0; i < nb; i++) {
      const t = ((i + 0.5) / nb - 0.5) * ed.len * 0.85;
      box(A, ed.mx + ed.ux * t + ed.nx * 0.22, 0, ed.mz + ed.uz * t + ed.nz * 0.22,
        ed.ux, ed.uz, ed.nx, ed.nz, 0.5, h * 0.75, 0.44, wall);
    }
  }
  if (e) {
    // door + round-ish window above (octagon disc, cheap)
    box(A, e.mx + e.nx * 0.05, 0, e.mz + e.nz * 0.05,
      e.ux, e.uz, e.nx, e.nz, 1.7, 3.0, 0.1, WOOD);
    const wy = h - 1.9;
    const wx = e.mx + e.nx * 0.05, wz = e.mz + e.nz * 0.05;
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2;
      tri(A, [wx, wy, wz],
        [wx + e.ux * Math.cos(a0) * 0.7, wy + Math.sin(a0) * 0.7, wz + e.uz * Math.cos(a0) * 0.7],
        [wx + e.ux * Math.cos(a1) * 0.7, wy + Math.sin(a1) * 0.7, wz + e.uz * Math.cos(a1) * 0.7],
        e.nx, 0, e.nz, [0.55, 0.45, 0.3]);
    }
    // bell tower at the front-left corner of the long edge
    const px = e.mx - e.ux * e.len / 2 + e.nx * 1.6 - e.ux * 1.6;
    const pz = e.mz - e.uz * e.len / 2 + e.nz * 1.6 - e.uz * 1.6;
    const tw = 3.0, th = h + 5.5;
    box(A, px, 0, pz, e.ux, e.uz, e.nx, e.nz, tw, th, tw, wall);
    box(A, px, th, pz, e.ux, e.uz, e.nx, e.nz, tw + 0.3, 0.3, tw + 0.3, WHITE);
    pyramid(A, px, th + 0.3, pz, e.ux, e.uz, e.nx, e.nz, tw + 0.1, tw + 0.1, 4.2, TILE_DK);
    // cross
    box(A, px, th + 4.4, pz, e.ux, e.uz, e.nx, e.nz, 0.12, 1.3, 0.12, [0.85, 0.8, 0.6]);
    box(A, px, th + 5.2, pz, e.ux, e.uz, e.nx, e.nz, 0.7, 0.12, 0.12, [0.85, 0.8, 0.6]);
    // belfret openings: two dark quads near the tower top
    for (const s of [1, -1]) {
      qo(A, [px + e.ux * s * 0.5 - e.nx * 0.02, th - 1.6, pz + e.uz * s * 0.5 - e.nz * 0.02],
        [px + e.ux * s * 0.5 + e.nx * (tw / 2 + 0.02), th - 1.6, pz + e.uz * s * 0.5 + e.nz * (tw / 2 + 0.02)],
        [px + e.ux * s * 0.5 + e.nx * (tw / 2 + 0.02), th - 0.4, pz + e.uz * s * 0.5 + e.nz * (tw / 2 + 0.02)],
        [px + e.ux * s * 0.5 - e.nx * 0.02, th - 0.4, pz + e.uz * s * 0.5 - e.nz * 0.02],
        e.nx, 0, e.nz, [0.12, 0.1, 0.09]);
    }
  }
  return finish(THREE, A);
}

// ---------------- dispatcher ------------------------------------------------------------

const OSM_KIT = {
  temple: buildTemple,
  villa: buildVilla,
  market: buildMarket,
  school: buildSchool,
  hospital: buildHospital,
  museum: buildMuseum,
  hotel: buildHotel,
  church: buildChurch,
};

// buildByKind(THREE, kind, ring, opts) -> BufferGeometry | null
export function buildByKind(THREE, kind, ring, opts) {
  KT = THREE;
  const f = OSM_KIT[kind];
  return f ? f(THREE, ring, opts) : null;
}