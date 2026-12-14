// long_bien_market.js — WAVE 7 K14: Chợ Long Biên (Long Bien market), built
// for ?map=osm. ANCHOR (local data only, per WAVE 7): streets.json marks
// entry ['Chợ Long Biên', 'Long Bien Market', 'market', -151.5, -1396.5, 1]
// — the mark sits inside tile t_-1_-3 buildings[15] (retail, h 3.2, ring
// 77.3 x 75.9, centroid (-156.3, -1374.4)) AND buildings[16] (retail, h 3.2,
// ring 74.3 x 73.6, centroid (-171.9, -1396.0)); together the two retail
// blocks form the market district (combined ~92 x 96 m). OSM carries no
// market floor plan, so this file replaces both stand-ins with one coherent
// covered-hall market. Service roads: two parallel cls-service 4 m strips run
// NNW->SSE on the WEST side, dir (69.5, -65.6) (=(-174.9,-1337)->(-105.4,
// -1402.6), 26 m NNE of the mark, and (-193.1,-1353.8)->(-123.7,-1421.5));
// a residential 5.5 m road runs south ((-105.4,-1402.6)->(-197.2,-1496.1)).
// ry = +0.758 (43.4 deg) turns local +X onto the SSE service-road direction
// AND local +Z (FRONT) NNE toward the nearer service road: hall + stall row
// face +Z, front plaza/kiosks beyond, rear yard wall at -Z. NOT EXISTS
// (checked 2026-12-11): landmarks.json items+places 0 hits; landmarks_x 34
// files, no long_bien id; ENTRIES has no long_bien_market; nearest landmarks_x
// 357 m (o_quan_chuong). Centre (-151.5,-1396.5) inside the MAP LIMIT
// (x -4935..1818, z -5108..2079). Layout knowledge-based (Vietnamese urban
// covered market: central gabled hall on posts, stall wings, plaza kiosks) —
// cited like kim_lien_pagoda. Warehouse buildings[23] (122 x 118, 80 m ESE)
// is a DIFFERENT structure and is left alone.
// Local space: origin = mark, ground y=0, FRONT=+Z (service road), Y up, m.
// NOTE for the registry integrator (vincom/K04 precedent): tile t_-1_-3
// buildings[15] and buildings[16] sit under/around this model — both must be
// suppressed (iconHide-style) or they z-fight. FOOTPRINT_WORLD below is the
// rotated META rect for wiring.
import { registerGlobe } from '../night.js'; // GE03 (WAVE 50 (c)): night glow list

export const META = {
  id: 'long_bien_market',
  name: 'Chợ Long Biên',
  x: -151.5, z: -1396.5, ry: 0.758,
  width: 62, depth: 48, height: 9.4,
};
export const FOOTPRINT_WORLD = [
  [-190.5, -1392.6], [-145.5, -1435.2], [-112.5, -1400.4], [-157.5, -1357.8],
];

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  conc: [0.68, 0.67, 0.62], concLt: [0.74, 0.73, 0.69], concDk: [0.52, 0.51, 0.48],
  roof: [0.36, 0.42, 0.44], roofDk: [0.27, 0.32, 0.34], dark: [0.12, 0.12, 0.13],
  wood: [0.44, 0.30, 0.20], woodDk: [0.33, 0.22, 0.15], iron: [0.24, 0.25, 0.26],
  lamp: [0.95, 0.86, 0.56], tan: [0.55, 0.44, 0.34], sage: [0.38, 0.44, 0.42],
  dusty: [0.48, 0.26, 0.20], sign: [0.16, 0.17, 0.18], cream: [0.85, 0.82, 0.72],
  leaf: [0.27, 0.45, 0.22], leafDk: [0.20, 0.34, 0.17], trunk: [0.35, 0.26, 0.18],
};
function acc() { return { p: [], n: [], c: [], u: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); A.u.push(uv[i][0], uv[i][1]); }
}
function tri(A, p0, p1, p2, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p2; p2 = t; } }
  for (const p of [p0, p1, p2]) { A.p.push(p[0], p[1], p[2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); }
  A.u.push(0, 0, 1, 0, 0.5, 1);
}
// axis-aligned solid: centred at (cx,cz), from y0 up h; top + 4 sides
function boxT(A, cx, y0, cz, w, h, d, c) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  q(A, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], 0, 1, 0, c);
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, c);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, c);
  q(A, [x1, y0, z1], [x1, y0, z0], [x0, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
// gable roof, ridge along X: eave rect w x d at y, ridge h above; gable-end
// triangles at cx +/- gx (default = roof edge; null gableC = open ends),
// optional ridge cap. Unit normals on the slopes.
function gableT(A, w, d, h, cx, y, cz, c, gableC, ridgeC, gx) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, ay = y + h;
  const L = Math.hypot(d / 2, h), ny = (d / 2) / L, nz = h / L;
  q(A, [x0, y, z1], [x1, y, z1], [x1, ay, cz], [x0, ay, cz], 0, ny, nz, c);    // +Z slope
  q(A, [x1, y, z0], [x0, y, z0], [x0, ay, cz], [x1, ay, cz], 0, ny, -nz, c);   // -Z slope
  if (gableC) {
    const g = gx == null ? w / 2 : gx;
    tri(A, [cx + g, y, z0], [cx + g, y, z1], [cx + g, ay, cz], 1, 0, 0, gableC);
    tri(A, [cx - g, y, z1], [cx - g, y, z0], [cx - g, ay, cz], -1, 0, 0, gableC);
  }
  if (ridgeC) boxT(A, cx, ay - 0.12, cz, w + 0.08, 0.24, 0.3, ridgeC);
}
// ---- GE03 (WAVE 50 (c)): name board + stall group signs + night glow ----
// Verifiable real name: "Chợ Long Biên" (streets.json marks + OSM). Stall /
// kiosk boards carry CATEGORY words only — no invented trade names (spec (c):
// real names if verifiable, no fabrication). Canvas atlas + auto-shrinking
// white text: px01_signs.js pattern (DejaVu Sans, VN diacritics).
const SCELLS = [
  'CHỢ LONG BIÊN', 'RAU QUẢ', 'THỊT', 'CÁ', 'GIA VỊ',
  'TRÁI CÂY', 'THỊT GÀ', 'CÁ KHÔ',
];
const SCOLS = 4, SCW = 256, SCH = 64;
const SROWS = Math.ceil(SCELLS.length / SCOLS);
let _atlasS = null, _matS = null;
function atlasS(T) {
  if (typeof document === 'undefined') return null; // node guard
  if (_atlasS) return _atlasS;
  const cv = document.createElement('canvas');
  cv.width = SCOLS * SCW; cv.height = SROWS * SCH;
  const g = cv.getContext('2d');
  g.fillStyle = '#141a1e'; g.fillRect(0, 0, cv.width, cv.height);
  for (let c = 0; c < SCELLS.length; c++) {
    const x0 = (c % SCOLS) * SCW, y0 = Math.floor(c / SCOLS) * SCH;
    g.fillStyle = c === 0 ? '#20262b' : '#2a3136';
    g.fillRect(x0, y0, SCW, SCH);
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3;
    g.strokeRect(x0 + 3, y0 + 3, SCW - 6, SCH - 6);
    let fs = 34; g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif';
    const w = g.measureText(SCELLS[c]).width;
    if (w > SCW - 20) {
      fs = Math.max(12, Math.floor(fs * (SCW - 20) / w));
      g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif';
    }
    g.fillStyle = '#f4f1e6'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(SCELLS[c], x0 + SCW / 2, y0 + SCH / 2 + 1);
  }
  _atlasS = new T.CanvasTexture(cv);
  _atlasS.colorSpace = T.SRGBColorSpace;
  _atlasS.anisotropy = 4;
  return _atlasS;
}
function signMat(T) {
  if (!_matS) _matS = new T.MeshStandardMaterial({ map: _atlasS, roughness: 0.85, metalness: 0 });
  return _matS;
}
// +Z-facing quad mapped to atlas cell `cell` (CanvasTexture flipY: row 0 = v top)
function sq(S, cell, cx, cy, cz, w, h) {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  const u0 = (cell % SCOLS) / SCOLS, uw = 1 / SCOLS;
  const vTop = 1 - Math.floor(cell / SCOLS) / SROWS, vh = 1 / SROWS;
  const P = [[x0, y0, cz], [x1, y0, cz], [x1, y1, cz], [x0, y1, cz]];
  const UV = [[u0, vTop - vh], [u0 + uw, vTop - vh], [u0 + uw, vTop], [u0, vTop]];
  const t = [0, 1, 2, 0, 2, 3];
  for (let i = 0; i < 6; i++) {
    S.p.push(P[t[i]][0], P[t[i]][1], P[t[i]][2]);
    S.n.push(0, 0, 1);
    S.c.push(1, 1, 1);
    S.u.push(UV[t[i]][0], UV[t[i]][1]);
  }
}

let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    const E = acc(); // GE03: emissive light fixtures (own mesh, nightGlobes)
    const S = acc(); // GE03: atlas sign quads (own mesh)
    // ---- ground slab (whole district) ----
    boxT(A, 0, 0, -0.5, 60, 0.12, 46, C.conc);
    // ---- central hall: plinth, dark floor, post-and-knee-wall arcade ----
    boxT(A, 0, 0.12, -4, 51.5, 0.25, 21.5, C.concDk);                  // plinth
    boxT(A, 0, 0.38, -4, 47, 0.05, 17, C.dark);                        // shaded floor
    for (const z of [5.6, -13.6]) {                                    // knee walls
      boxT(A, 0, 0.37, z, 48, 1.1, 0.25, C.conc);
      for (let i = 0; i < 9; i++)                                      // posts
        boxT(A, -22 + i * 5.5, 0.37, z, 0.42, 5.2, 0.42, C.concLt);
    }
    for (const s of [-1, 1]) {                                         // gable ends
      boxT(A, s * 24.7, 0.37, -4, 0.3, 5.2, 19.6, C.conc);
      boxT(A, s * 24.9, 6.3, -4, 0.25, 1.1, 4.2, C.dark);              // vent louvers
    }
    boxT(A, 0, 5.57, -4, 51, 0.3, 20.6, C.concLt);                     // eave band
    gableT(A, 54, 22.6, 3.2, 0, 5.87, -4, C.roof, C.conc, C.roofDk, 25);
    // ---- front portal (+Z centre): piers, cream frame, dark signboard ----
    for (const s of [-1, 1])
      boxT(A, s * 5.5, 0.12, 6.9, 1.1, 6.3, 1.1, C.concLt);
    boxT(A, 0, 6.42, 6.9, 11, 1.5, 0.3, C.cream);
    boxT(A, 0, 6.67, 6.9, 10.4, 1.0, 0.34, C.sign);
    boxT(A, 0, 0.13, 11.8, 44, 0.05, 0.5, C.concDk);                   // drain strip
    // ---- stall wing row in front (+Z): posts, counters, awnings, roof ----
    for (const z of [13.0, 21.0])
      for (let i = 0; i < 8; i++)
        boxT(A, -17.5 + i * 5, 0.12, z, 0.3, 3.5, 0.3, C.concLt);
    const awn = [C.tan, C.sage, C.dusty];
    for (let i = 0; i < 7; i++) {
      const x = -15 + i * 5;
      boxT(A, x, 0.12, 14.2, 5.6, 1.05, 0.9, i % 2 ? C.woodDk : C.wood);
      boxT(A, x, 3.3, 12.9, 6.2, 0.1, 1.5, awn[i % 3]);
    }
    boxT(A, 0, 0.12, 21.4, 41, 2.9, 0.2, C.conc);                      // back panel
    gableT(A, 41, 9.4, 1.15, 0, 3.62, 17, C.roof, null, C.roofDk);
    // ---- front plaza: kiosks + benches ----
    const kit = [[-21, 21.2, 0], [-10.5, 21.8, 1], [10.5, 21.8, 1], [21, 21.2, 0]];
    for (const [x, z, k] of kit) {
      boxT(A, x, 0.12, z, 2.6, 2.7, 2.6, k ? C.dusty : C.tan);
      gableT(A, 3.2, 3.2, 0.7, x, 2.82, z, C.roof, null, C.roofDk);
    }
    for (const s of [-1, 1])
      boxT(A, s * 5, 0.12, 22.2, 2.2, 0.42, 0.55, C.wood);
    // ---- trees + lamps ----
    tree(A, -27.5, 19.5, 2.6); tree(A, 27.5, 19.5, 2.6); tree(A, -27.5, 6, 2.2);
    lamp(A, E, -20, 10.5); lamp(A, E, 20, 10.5);
    lamp(A, E, -28, 17); lamp(A, E, 28, 17);
    // ---- rear yard (-Z): wall, two sheds, crates ----
    boxT(A, 0, 0.12, -23.3, 56, 1.9, 0.3, C.conc);
    boxT(A, 0, 2.02, -23.3, 56.4, 0.14, 0.5, C.concDk);
    boxT(A, -17, 0.12, -19.5, 8.4, 0.25, 5.4, C.concDk);
    boxT(A, -17, 0.37, -19.5, 8, 3.2, 5, C.conc);
    boxT(A, -17, 0.37, -16.94, 1.8, 2.4, 0.1, C.dark);
    boxT(A, -17, 3.57, -19.5, 8.4, 0.2, 5.4, C.concLt);
    gableT(A, 9, 6, 1.4, -17, 3.77, -19.5, C.roof, C.conc, C.roofDk, 4);
    boxT(A, 18, 0.12, -19.8, 7, 2.9, 4.6, C.concDk);
    boxT(A, 18, 3.02, -19.8, 7.4, 0.2, 5, C.conc);
    gableT(A, 8, 5.6, 1.3, 18, 3.22, -19.8, C.roof, C.concDk, C.roofDk, 3.5);
    const cr = [[-6, -17.5, 0], [-4.4, -18.2, 1], [-6.5, -19.3, 0], [5, -17.8, 1], [6.6, -18.6, 0], [4.8, -19.6, 1]];
    for (const [x, z, k] of cr)
      boxT(A, x, 0.12, z, 1.3, 1.1, 1.3, k ? C.woodDk : C.wood);
    // ---- GE03 (c): name board, stall/kiosk boards, night fixtures ----
    sq(S, 0, 0, 7.17, 7.1, 9.8, 0.8);                  // CHỢ LONG BIÊN on portal
    boxT(E, 0, 6.5, 7.05, 10.2, 0.12, 0.12, C.lamp);   // portal light strip
    for (let i = 0; i < 7; i++) {
      const x = -15 + i * 5;
      sq(S, 1 + i, x, 2.2, 14.72, 3.4, 0.8);           // stall category board
      boxT(E, x, 3.16, 13.7, 0.5, 0.1, 0.5, C.lamp);   // bulb under awning edge
    }
    const kit2 = [[-21, 21.2, 1], [-10.5, 21.8, 2], [10.5, 21.8, 3], [21, 21.2, 4]];
    for (const [x, z, cell] of kit2) {
      sq(S, cell, x, 1.6, z + 1.32, 1.8, 0.55);        // kiosk board
      boxT(E, x, 2.68, z + 1.35, 0.3, 0.12, 0.3, C.lamp);
    }
    return finish(A, E, S, THREE, o);
  } catch (e) { return null; }
}

function lamp(A, E, x, z) {
  boxT(A, x, 0.12, z, 0.16, 4.1, 0.16, C.iron);
  boxT(E, x, 4.22, z, 0.42, 0.5, 0.42, C.lamp); // GE03: head moved to glow mesh
  boxT(A, x, 4.72, z, 0.52, 0.08, 0.52, C.iron);
}
function tree(A, x, z, s) {
  boxT(A, x, 0.12, z, 0.5, 2.6 * s / 3.2, 0.5, C.trunk);
  boxT(A, x, 2.6 * s / 3.2, z, s, 1.3 * s / 3.2, s, C.leaf);
  boxT(A, x, (2.6 + 1.3) * s / 3.2, z, s * 0.7, 1.1 * s / 3.2, s * 0.7, C.leafDk);
}

function finish(A, E, S, THREE, o) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  g.computeBoundingSphere();
  const tris = g.attributes.position.count / 3;
  let group = null;
  if (THREE.Mesh && THREE.Group) {
    group = new THREE.Group();
    group.name = META.id;
    group.add(new THREE.Mesh(g, (o && o.mats && o.mats.body) || kitMat(THREE)));
    // GE03: emissive fixture mesh (light heads/strips/bulbs) — nightGlobes glow
    if (E && E.p.length) {
      const eg = new THREE.BufferGeometry();
      eg.setAttribute('position', new THREE.Float32BufferAttribute(E.p, 3));
      eg.setAttribute('normal', new THREE.Float32BufferAttribute(E.n, 3));
      eg.computeBoundingSphere();
      const em = new THREE.MeshStandardMaterial({
        color: 0xf3ead6, emissive: 0xffe2a0, emissiveIntensity: 0.04,
        roughness: 0.4, metalness: 0, // same tone as lamps.js globe material
      });
      registerGlobe(em); // re-registered each build: unload empties nightGlobes
      group.add(new THREE.Mesh(eg, em));
    }
    // GE03: atlas sign mesh (portal name + stall/kiosk category boards)
    const texS = atlasS(THREE);
    if (S && S.p.length && texS) {
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3));
      sg.setAttribute('normal', new THREE.Float32BufferAttribute(S.n, 3));
      sg.setAttribute('uv', new THREE.Float32BufferAttribute(S.u, 2));
      sg.computeBoundingSphere();
      group.add(new THREE.Mesh(sg, signMat(THREE)));
    }
  }
  return { group, tris };
}
