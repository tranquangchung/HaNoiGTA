// qu05_surround.js — QU05 (WAVE 48): One Pillar Pagoda + Bao Tang Ho Chi Minh
// surroundings — ponds, lotus, paths matched to OSM.
// The pagoda's OWN 24x24 m lotus pond (Lien Hoa Dai) is already built by
// landmarks_x/chua_mot_cot.js (PU08), and the museum shell by landmarks_x/pt02.js
// (PT02) — this module dresses the water OUTSIDE both, computed at build time
// from the tile's own OSM water[] rings (no baked tables, no guessed shapes):
//   tile "-4,-2": lotus clusters in the two OSM ponds around the precinct
//     (park pond ~70 m north, south pond ~200 m);
//   tile "-5,-2": lotus in the museum basin (kind=basin — the constructed
//     fore-pond) + the south-west pond, plus a low stone kerb rim on the basin
//     whose segments are SKIPPED where a footway/path ribbon crosses the kerb
//     line (data.roads), so OSM paths stay clear.
// Deterministic seeded PRNG; one merged vertexColors mesh per tile (+1 draw),
// 0 colliders, no textures. Palette matches landmarks_x/chua_mot_cot.js.
let MAT = null;

const PAGODA = [-1962.35, -780.15]; // precinct origin (chua_mot_cot.js)
const ZONES = [
  { c: PAGODA, r: 250 },            // pagoda surroundings
  { c: [-2065.0, -755.2], r: 150 }, // HCM museum surroundings
];
const KEYS = { '-4,-2': 1, '-5,-2': 1 };
const PATH_CLS = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway']);
// chua_mot_cot.js palette (same greens/pink/stone so the two read as one family)
const C = {
  stone: [0.62, 0.60, 0.55], stoneDk: [0.45, 0.43, 0.40],
  lotus: [0.23, 0.45, 0.21], lotusFl: [0.83, 0.53, 0.60],
};
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// ---- geometry writer (landmarks_x conventions) -----------------------------
function acc() { return { p: [], n: [], c: [] }; }
function qN(A, p0, p1, p2, p3, c) {
  const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
  const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
  for (const p of [p0, p1, p2, p0, p2, p3]) { A.p.push(p[0], p[1], p[2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); }
}
function boxT(A, cx, y0, cz, w, h, d, c) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  qN(A, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], c);
  qN(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], shade(c, 0.88));
  qN(A, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], shade(c, 0.82));
  qN(A, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], shade(c, 0.9));
  qN(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], shade(c, 0.9));
}
function boxO(A, cx, y0, cz, ux, uz, w, h, len, c) { // oriented along (ux,uz)
  const px = -uz * w / 2, pz = ux * w / 2, hx = ux * len / 2, hz = uz * len / 2, y1 = y0 + h;
  const X = (a, b) => [cx + a, y0, cz + b], X1 = (a, b) => [cx + a, y1, cz + b];
  const c00 = X(-hx + px, -hz + pz), c10 = X(-hx - px, -hz - pz), c20 = X(hx - px, hz - pz), c30 = X(hx + px, hz + pz);
  const c01 = X1(-hx + px, -hz + pz), c11 = X1(-hx - px, -hz - pz), c21 = X1(hx - px, hz - pz), c31 = X1(hx + px, hz + pz);
  qN(A, c01, c31, c21, c11, c); // top
  qN(A, c10, c00, c01, c11, shade(c, 0.82));
  qN(A, c20, c30, c31, c21, shade(c, 0.82));
  qN(A, c30, c10, c11, c31, shade(c, 0.9));
  qN(A, c00, c20, c21, c01, shade(c, 0.9));
}
function cyl(A, cx, y0, cz, r, h, c, seg) {
  const y1 = y0 + h;
  for (let k = 0; k < seg; k++) {
    const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
    const x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
    qN(A, [x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], shade(c, 0.85 + 0.15 * (k % 2)));
    qN(A, [cx, y1, cz], [x1, y1, z1], [x0, y1, z0], [cx, y1, cz], shade(c, 1.06)); // top fan
  }
}

// ---- deterministic helpers --------------------------------------------------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hashC = (c, n) => ((Math.round(c[0] * 10) * 2654435761) ^ (Math.round(c[1] * 10) * 40503) ^ (n * 97)) >>> 0;
function normRing(r) {
  if (!Array.isArray(r) || r.length < 3) return null;
  if (Array.isArray(r[0])) return r.map((p) => [p[0], p[1]]);
  const p = [];
  for (let i = 0; i + 1 < r.length; i += 2) p.push([r[i], r[i + 1]]);
  return p.length >= 3 ? p : null;
}
function pip(ring, x, z) {
  let inn = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inn = !inn;
  }
  return inn;
}
const centroid = (ring) => ring.reduce((a, q) => [a[0] + q[0] / ring.length, a[1] + q[1] / ring.length], [0, 0]);

// ---- lotus: shore-hugging clusters inside the real OSM ring ----------------
function lotus(A, ring, per, seed) {
  const rnd = mulberry32(seed);
  const c = centroid(ring);
  const max = Math.max(4, Math.min(24, Math.round(per / 14)));
  const chosen = [];
  let guard = 0;
  while (chosen.length < max && guard++ < max * 40) {
    const i = Math.floor(rnd() * ring.length);
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const t = 0.1 + rnd() * 0.8;
    const px = a[0] + (b[0] - a[0]) * t, pz = a[1] + (b[1] - a[1]) * t;
    let nx = -(b[1] - a[1]), nz = b[0] - a[0];
    const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
    if ((c[0] - px) * nx + (c[1] - pz) * nz < 0) { nx = -nx; nz = -nz; }
    const inset = 1.2 + rnd() * 1.4;
    const qx = px + nx * inset, qz = pz + nz * inset;
    if (!pip(ring, qx, qz)) continue;
    let ok = true;
    for (const ch of chosen) if (Math.hypot(ch[0] - qx, ch[1] - qz) < 3.5) { ok = false; break; }
    if (!ok) continue;
    chosen.push([qx, qz]);
  }
  for (const [qx, qz] of chosen) {
    const n = 3 + Math.floor(rnd() * 4);
    for (let k = 0; k < n; k++) {
      const ang = rnd() * Math.PI * 2, rr = rnd() * 1.5;
      const x = qx + Math.cos(ang) * rr, z = qz + Math.sin(ang) * rr;
      if (!pip(ring, x, z)) continue;
      cyl(A, x, 0.05, z, 0.30 + rnd() * 0.22, 0.045, C.lotus, 7); // water y=0.02 (index.js:383)
      if (rnd() < 0.18) boxT(A, x + 0.15, 0.095, z - 0.1, 0.2, 0.14, 0.2, C.lotusFl);
    }
  }
}
// ---- basin kerb: low stone rim, skipped where a path ribbon crosses --------
function rim(A, ring, pathPts) {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 0.2) continue;
    const steps = Math.max(1, Math.round(L));
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const mx = a[0] + dx * t, mz = a[1] + dz * t;
      let skip = false;
      for (const p of pathPts) if (Math.abs(p[0] - mx) < 1.7 && Math.abs(p[1] - mz) < 1.7) { skip = true; break; }
      if (skip) continue;
      boxO(A, mx, 0.02, mz, dx / L, dz / L, 0.35, 0.30, L / steps + 0.06, s % 2 ? C.stone : C.stoneDk);
    }
  }
}

export function qu05Surround(THREE, data, key) {
  try {
    if (!KEYS[key] || !data || !Array.isArray(data.water) || !THREE || !THREE.BufferGeometry) return [];
    const pathPts = [];
    for (const r of data.roads || []) if (PATH_CLS.has(r.cls)) for (const p of r.pts || []) pathPts.push(p);
    const A = acc();
    let any = false;
    for (const w of data.water) {
      const ring = normRing(w.ring || w.pts);
      if (!ring || ring.length < 3) continue;
      const c = centroid(ring);
      let per = 0;
      for (let i = 1; i <= ring.length; i++) {
        const a = ring[i - 1], b = ring[i % ring.length];
        per += Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      if (per > 400 || w.kind === 'lake') continue;
      // precinct pond (chua_mot_cot.js) already carries its own lotus — skip it
      if (Math.hypot(c[0] - PAGODA[0], c[1] - PAGODA[1]) < 40) continue;
      let zone = false;
      for (const z of ZONES) if (Math.hypot(c[0] - z.c[0], c[1] - z.c[1]) <= z.r) zone = true;
      if (!zone) continue;
      any = true;
      lotus(A, ring, per, hashC(c, ring.length));
      if (w.kind === 'basin') rim(A, ring, pathPts);
    }
    if (!any || !A.p.length) return [];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
    geo.computeBoundingSphere();
    if (!MAT) MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, MAT);
    m.name = 'qu05_surround';
    return [m];
  } catch (e) {
    console.warn('[qu05] build skipped:', (e && e.message) || e);
    return [];
  }
}