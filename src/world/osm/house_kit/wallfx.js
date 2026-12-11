// wallfx.js — B01: side-wall weathering post-pass for house_kit variants.
// Kit templates build each side wall as ONE full-height single-colour quad
// (sq(B, zb, zf, 0, H, s*xs, s, cPaint)) -> flat grey/green slabs, while the
// front gets per-floor patchwork, windows and age stains. This pass runs
// inside variantFor() right after buildTemplate()/traverse and BEFORE parts
// are cached, so varCache AND bakeCache both see identical final geometry.
// It APPENDS vertex-colour quads to the same wall-bearing part geometry:
// no new parts/materials/meshes -> draw calls unchanged; bake keeps
// position/normal/color and folds the part matrix, so FX survive the merge.
// Wall detection: cluster triangles with vertical +-X normals (|nx|>=0.9,
// ny/nz ~ 0) by (side, x-plane bucket); keep clusters that reach the ground
// (bottom y <= 0.15) and are tall/wide enough (h >= 3 m, span >= 1 m). That
// excludes gable triangles (above eave), parapet sides, roof slopes, front/
// back walls and small prop boxes (downpipes, sign brackets, window frames).
// Per wall, in outward-offset order (all within the template-proven 10-35 mm):
//   1. patchwork cells ~3 m wide in per-floor rows, +/-5% seeded jitter
//      (mirrors the front-wall patchwork idiom)                 at +0.010 m
//   2. damp-rise strip along the bottom (colour x0.80)           at +0.013 m
//   3. 1-3 age stains: paint x0.62 or concrete grey (front idiom) at +0.016 m
//   4. side windows on upper floors (frame + sill + glass, kit
//      window2() constants), gated h >= 6.4 m && span >= 3 m,
//      1-2 per floor                                            at +0.022..0.034 m
// Vertex-colour ONLY (bake drops uv; uv is mirrored here just so the unbaked
// path keeps attribute counts consistent). Deterministic: own mulberry32
// seeded from the variant seed + wall index — no Math.random. Never throws:
// any anomaly degrades that part to its plain walls (kit_build contract).
// No game imports (house_kit contract); THREE is passed in by the caller.

const SHOP_H = 3.2;                 // kit-wide ground-floor height
const FLOOR = 3.3;                  // kit-wide upper-floor height
const GLASS = [0.10, 0.14, 0.18];   // window2() glass constant
const FRAME = [0.82, 0.80, 0.74];   // window2() frame constant
const CONC = [0.42, 0.41, 0.39];    // age-stain concrete constant

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function applyParts(parts, seed, THREE) {
  for (const part of parts) {
    try { fxGeo(part, seed, THREE); } catch (e) { /* degrade to plain walls */ }
  }
}

function fxGeo(part, seed, THREE) {
  const g = part.geo;
  if (!g || !g.attributes || !g.attributes.position || !g.attributes.normal) return;
  const posA = g.attributes.position, nrmA = g.attributes.normal;
  const pos = posA.array, nrm = nrmA.array;
  const vcount = posA.count;
  if (!vcount) return;
  // Colour attribute: the synth path may lack one; bake would fill mat.color —
  // fill it HERE (same value) so base + FX colours survive the bake identically.
  let col = g.attributes.color;
  if (!col) {
    const mc = (part.mat && part.mat.color) || null;
    const cr = mc ? mc.r : 1, cg = mc ? mc.g : 1, cb = mc ? mc.b : 1;
    const a = new Float32Array(vcount * 3);
    for (let i = 0; i < vcount; i++) { a[i * 3] = cr; a[i * 3 + 1] = cg; a[i * 3 + 2] = cb; }
    col = new THREE.BufferAttribute(a, 3);
    g.setAttribute('color', col);
  }
  const colArr = col.array;
  const hasUv = !!g.attributes.uv;
  const uvArr = hasUv ? g.attributes.uv.array : null;
  const indexed = !!g.index;
  // Cluster vertical +-X triangles by (side, x-plane bucket @2 cm).
  const idx = indexed ? g.index.array : null;
  const nTri = ((indexed ? idx.length : vcount) / 3) | 0;
  const clusters = new Map();
  for (let t = 0; t < nTri; t++) {
    const i0 = indexed ? idx[t * 3] : t * 3;
    const i1 = indexed ? idx[t * 3 + 1] : t * 3 + 1;
    const i2 = indexed ? idx[t * 3 + 2] : t * 3 + 2;
    let s = 0, ok = true;
    const tri = [i0, i1, i2];
    for (let k = 0; k < 3; k++) {
      const o = tri[k] * 3;
      if (Math.abs(nrm[o]) < 0.9 || Math.abs(nrm[o + 1]) > 0.05 || Math.abs(nrm[o + 2]) > 0.05) { ok = false; break; }
      const si = nrm[o] > 0 ? 1 : -1;
      if (s === 0) s = si; else if (si !== s) { ok = false; break; }
    }
    if (!ok) continue;
    const key = s + '|' + Math.round(pos[i0 * 3] * 50);
    let cl = clusters.get(key);
    if (!cl) {
      cl = { s: s, x: pos[i0 * 3], z0: 1e9, z1: -1e9, y0: 1e9, y1: -1e9, cr: 0, cg: 0, cb: 0, n: 0 };
      clusters.set(key, cl);
    }
    for (let k = 0; k < 3; k++) {
      const o = tri[k] * 3, y = pos[o + 1], z = pos[o + 2];
      if (z < cl.z0) cl.z0 = z;
      if (z > cl.z1) cl.z1 = z;
      if (y < cl.y0) cl.y0 = y;
      if (y > cl.y1) cl.y1 = y;
      cl.cr += colArr[o]; cl.cg += colArr[o + 1]; cl.cb += colArr[o + 2]; cl.n++;
    }
  }
  if (!clusters.size) return;
  // FX accumulator, template-local space (part matrix folded later by bake).
  const A = { pos: [], nrm: [], col: [], uv: hasUv ? [] : null, idx: [] };
  let wi = 0;
  for (const key of [...clusters.keys()].sort()) {
    const cl = clusters.get(key);
    const len = cl.z1 - cl.z0, hgt = cl.y1 - cl.y0;
    if (cl.y0 > 0.15 || hgt < 3.0 || len < 1.0) continue;  // ground-reaching side walls only
    fxWall(A, cl, (Math.imul(seed | 0, 31) + Math.imul(wi++, 7919) + 0xB01) | 0, hasUv);
  }
  if (!A.pos.length) return;
  if (indexed) {
    append(g, THREE, 'position', pos, A.pos, 3);
    append(g, THREE, 'normal', nrm, A.nrm, 3);
    append(g, THREE, 'color', colArr, A.col, 3);
    if (hasUv) append(g, THREE, 'uv', uvArr, A.uv, 2);
    const old = Array.prototype.slice.call(idx);
    for (let i = 0; i < A.idx.length; i++) old.push(A.idx[i] + vcount);
    g.setIndex(old);
  } else {
    // Non-indexed insurance: expand FX quads to sequential triangles.
    const ep = [], en = [], ec = [], eu = hasUv ? [] : null;
    for (let i = 0; i < A.idx.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = A.idx[i + k];
        ep.push(A.pos[v * 3], A.pos[v * 3 + 1], A.pos[v * 3 + 2]);
        en.push(A.nrm[v * 3], A.nrm[v * 3 + 1], A.nrm[v * 3 + 2]);
        ec.push(A.col[v * 3], A.col[v * 3 + 1], A.col[v * 3 + 2]);
        if (hasUv) eu.push(A.uv[v * 2], A.uv[v * 2 + 1]);
      }
    }
    append(g, THREE, 'position', pos, ep, 3);
    append(g, THREE, 'normal', nrm, en, 3);
    append(g, THREE, 'color', colArr, ec, 3);
    if (hasUv) append(g, THREE, 'uv', uvArr, eu, 2);
  }
}

function append(g, THREE, name, oldArr, addArr, item) {
  const na = new oldArr.constructor(oldArr.length + addArr.length);
  na.set(oldArr, 0);
  na.set(addArr, oldArr.length);
  g.setAttribute(name, new THREE.BufferAttribute(na, item));
}

function fxWall(A, cl, seed, hasUv) {
  const rng = mulberry32(seed);
  rng(); rng();  // warm-up discards
  const s = cl.s, x = cl.x;
  const z0 = cl.z0, z1 = cl.z1, len = z1 - z0;
  const y0 = Math.max(0, cl.y0), y1 = cl.y1, hgt = y1 - y0;
  const n = cl.n || 1;
  const c0 = cl.cr / n, c1 = cl.cg / n, c2 = cl.cb / n;
  // One quad on the wall plane, o metres outward; kit sq() vertex order +
  // runtime winding fix against the outward normal (s,0,0).
  function q(za, zb, ya, yb, o, r, g2, b) {
    const X = x + s * o;
    const b0 = A.pos.length / 3;
    const zz = [za, zb, zb, za], yy = [ya, ya, yb, yb];
    for (let i = 0; i < 4; i++) {
      A.pos.push(X, yy[i], zz[i]);
      A.nrm.push(s, 0, 0);
      A.col.push(r, g2, b);
      if (hasUv) A.uv.push(0, 0);
    }
    const p = (k) => k * 3;
    const u1x = A.pos[p(b0 + 1)] - A.pos[p(b0)], u1y = A.pos[p(b0 + 1) + 1] - A.pos[p(b0) + 1], u1z = A.pos[p(b0 + 1) + 2] - A.pos[p(b0) + 2];
    const u2x = A.pos[p(b0 + 2)] - A.pos[p(b0)], u2y = A.pos[p(b0 + 2) + 1] - A.pos[p(b0) + 1], u2z = A.pos[p(b0 + 2) + 2] - A.pos[p(b0) + 2];
    const cx = u1y * u2z - u1z * u2y;
    if (cx * s >= 0) A.idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
    else A.idx.push(b0, b0 + 2, b0 + 1, b0, b0 + 3, b0 + 2);
  }
  // 1. patchwork cells: ground row (SHOP_H tall, slightly darker) + FLOOR rows
  const rowH = [Math.min(SHOP_H, hgt)];
  let acc = rowH[0];
  while (acc < hgt - 0.4 && rowH.length < 6) {
    const h = Math.min(FLOOR, hgt - acc);
    if (h < 0.4) break;
    rowH.push(h); acc += h;
  }
  let ry = y0;
  for (let ri = 0; ri < rowH.length; ri++) {
    const ya = ry, yb = ry + rowH[ri];
    ry = yb;
    const cw = 2.8 + rng() * 1.0;
    const nc = Math.max(1, Math.min(8, Math.round(len / cw)));
    const step = len / nc;
    const rf = ri === 0 ? 0.965 : 1;
    for (let ci = 0; ci < nc; ci++) {
      const j = 0.95 + rng() * 0.10;
      q(z0 + ci * step, z0 + (ci + 1) * step, ya, yb, 0.010, c0 * j * rf, c1 * j * rf, c2 * j * rf);
    }
  }
  // 2. damp rise along the bottom
  const dh = Math.min(0.45 + rng() * 0.35, hgt * 0.3);
  q(z0, z1, y0, y0 + dh, 0.013, c0 * 0.80, c1 * 0.80, c2 * 0.80);
  // 3. age stains (front age-patch idiom: dark paint or concrete grey)
  const ns = 1 + ((rng() * 3) | 0);
  for (let i = 0; i < ns; i++) {
    const pw = 0.35 + rng() * 0.70, ph = 0.30 + rng() * 0.60;
    if (pw > len - 0.3 || ph > hgt * 0.5) continue;
    const za = z0 + 0.15 + rng() * (len - 0.3 - pw);
    const ya = y0 + 0.25 + rng() * rng() * Math.max(0, hgt - 0.9 - ph);
    if (rng() < 0.6) q(za, za + pw, ya, ya + ph, 0.016, c0 * 0.62, c1 * 0.62, c2 * 0.62);
    else q(za, za + pw, ya, ya + ph, 0.016, CONC[0], CONC[1], CONC[2]);
  }
  // 4. side windows on upper floors (needs one full upper floor + span)
  if (hgt >= 6.4 && len >= 3.0) {
    const nw = Math.max(1, Math.min(2, Math.floor(len / 5.0)));
    const ww = Math.min(0.95, (len / nw) * 0.38), wh = 1.35;
    for (let f = 0; f < 6; f++) {
      const yw = y0 + SHOP_H + f * FLOOR + 0.9;
      if (yw + wh > y1 - 0.35) break;
      for (let k = 0; k < nw; k++) {
        const zc = z0 + len * (k + 0.5) / nw;
        const fj = 0.90 + rng() * 0.15;
        q(zc - ww / 2 - 0.09, zc + ww / 2 + 0.09, yw - 0.06, yw + wh + 0.06, 0.022, FRAME[0] * fj, FRAME[1] * fj, FRAME[2] * fj);
        q(zc - ww / 2 - 0.14, zc + ww / 2 + 0.14, yw - 0.14, yw - 0.05, 0.026, FRAME[0] * 0.8, FRAME[1] * 0.8, FRAME[2] * 0.8);
        q(zc - ww / 2, zc + ww / 2, yw, yw + wh, 0.034, GLASS[0], GLASS[1], GLASS[2]);
      }
    }
  }
}