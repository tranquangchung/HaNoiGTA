// lb03_ngo62.js — LB03 "NGÕ 62 TRẦN QUÝ CAP": the service lane off the main
// street reads as a bare asphalt gap (scout 1/10: thiếu kết cấu, trống trải).
// OSM truth (assets/osm/t_-3_0.json, checked 12/12/2026):
//   main street  residential w=6.6  (-1312.4,264.1)->(-1314.1,354.6)
//  .ngo 62       service     w=4    A(-1313,306)->B(-1343.2,296.1)   len 32
//   continuation service     w=4    B(-1343.2,296.1)->C(-1396.4,431.6) len 146
//   nearest building ring c(-1371,346) h12.8 — edge ~3.3 m from the seg2
//   centreline at the bend (FINDING F2: geometry is OSM-correct, NOT moved).
// Neither decorateAlley tier fires for service w=4 (tier0 needs w<4, tier2 is
// residential-only) and street.js sidewalks only serve wider roads => no
// pavement, no gutter, no trees, nothing at the mouth. This module adds exactly
// that, per the 5 real alley photos (DOISONG 001/008/019/059/061):
//   narrow 1.1 m concrete pavement both sides + open drain strip at the kerb
//   (019), joint lines, 5 young street trees (001/008), gate posts + house
//   number plate "62" + plant pots at the mouth (059/061 — plates are wall-
//   mounted there, but OSM has no wall within 66 m of the mouth, so the plate
//   goes on a concrete gate post, a real Hanoi alley pattern).
// Draw budget: 1 merged vertex-colour mesh + 1 textured plate quad = +2 draws.
// Tris ~700. No colliders (pavement 0.10 m, posts at the kerb — decor
// precedent hf04/at12/gj01). Guards: tile gate {-3,0}, service-road drift
// anchor (gj03 pattern), building-ring pip reject per element, fail-safe [].
// Does NOT touch the shared ngo.js gate (KZ57 patches the same hunk).
const A = [-1313, 306], B = [-1343.2, 296.1], C = [-1396.4, 431.6];
const SEG = [[A, B], [B, C]];
const C_PAL = {
  pave: 0x9a9a94, paveB: 0x7d7d77, curb: 0x6f6b64, drain: 0x55564f,
  trunk: 0x5a4330, leaf: 0x4f8a3c, leafDk: 0x3f7a35,
  post: 0x8f8b82, pot: 0x8a8578, hedge: 0x3f7a35,
  flower: 0xb02a1e, flowerB: 0xd9a441,
};
const TILES = [[-3, 0]]; // all coords x -1397..-1311, z 296..432 -> one tile

// ---------- geometry helpers (gj03/gj01 convention) ----------
function box(T, w, h, d, x, y, z) {
  const g = new T.BoxGeometry(w, h, d);
  g.translate(x, y + h / 2, z);
  return g;
}
function cyl(T, rt, rb, h, x, y, z, seg) {
  const g = new T.CylinderGeometry(rt, rb, h, seg || 8);
  g.translate(x, y + h / 2, z);
  return g;
}
function blob(T, r, x, y, z, sx, sy, sz) {
  const g = new T.IcosahedronGeometry(r, 0);
  g.scale(sx || 1.1, sy || 0.85, sz || 1.1);
  g.translate(x, y, z);
  return g;
}
// slab along a segment direction: centred at (cx,cz), rotated to dir (dx,dz)
function segBox(T, len, h, d, cx, cz, dx, dz, yBase) {
  const g = new T.BoxGeometry(len, h, d);
  g.translate(0, (yBase || 0) + h / 2, 0);
  g.rotateY(Math.atan2(-dz, dx)); // local +x -> (dx,dz)/L
  g.translate(cx, 0, cz);
  return g;
}
function pt(g, col, px, pz) { return { g, col, px, pz }; }

// ---------- spatial helpers (gj01 verbatim) ----------
function segD2(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz;
  const t = L2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L2));
  const cx = ax + vx * t, cz = az + vz * t;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}
function polyD(pts, x, z) {
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const d2 = segD2(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d2 < best) best = d2;
  }
  return Math.sqrt(best);
}
function pip(x, z, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}

// ---------- parts ----------
// pavement + drain + joints for one segment, both sides
function laneParts(T, seg, withJoints) {
  const [p0, p1] = seg;
  const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
  const L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
  const px = -uz, pz = ux; // perpendicular
  const out = [];
  for (const s of [1, -1]) {
    // pavement 2.05..3.15 m off centreline (road half-width = 2.0)
    out.push(pt(segBox(T, L, 0.10, 1.1, (p0[0] + p1[0]) / 2 + s * 2.6 * px,
      (p0[1] + p1[1]) / 2 + s * 2.6 * pz, dx, dz, 0), C_PAL.pave, 0, 0));
    // open drain strip 1.80..2.05 m, sunken (DOISONG 019)
    out.push(pt(segBox(T, L, 0.085, 0.25, (p0[0] + p1[0]) / 2 + s * 1.925 * px,
      (p0[1] + p1[1]) / 2 + s * 1.925 * pz, dx, dz, 0), C_PAL.drain, 0, 0));
  }
  if (withJoints) {
    // paving joints every ~4 m on the near segment only (reads as concrete)
    for (let t = 0.12; t < 0.95; t += 0.125) {
      for (const s of [1, -1]) {
        const jx = p0[0] + dx * t + s * 2.6 * px, jz = p0[1] + dz * t + s * 2.6 * pz;
        out.push(pt(segBox(T, 0.1, 0.115, 1.1, jx, jz, dx, dz, 0), C_PAL.paveB, jx, jz));
      }
    }
  }
  return out;
}
// young street tree (~4 m): trunk + two icosahedron layers (gj01 canopy style)
function treeParts(T, tx, tz) {
  const out = [];
  out.push(pt(cyl(T, 0.09, 0.14, 2.4, tx, 0, tz, 7), C_PAL.trunk, tx, tz));
  out.push(pt(blob(T, 1.15, tx, 3.0, tz, 1.15, 0.85, 1.15), C_PAL.leaf, tx, tz));
  out.push(pt(blob(T, 0.8, tx + 0.35, 3.75, tz - 0.25, 1.1, 0.9, 1.1), C_PAL.leafDk, tx, tz));
  return out;
}
// concrete gate post with cap (alley-mouth pattern; plate mounts separately)
function postParts(T, px, pz) {
  const out = [];
  out.push(pt(box(T, 0.28, 1.5, 0.28, px, 0, pz), C_PAL.post, px, pz));
  out.push(pt(box(T, 0.38, 0.07, 0.38, px, 1.5, pz), C_PAL.curb, px, pz));
  return out;
}
// plant pot with hedge + two flower dots (DOISONG 061)
function potParts(T, px, pz) {
  const out = [];
  out.push(pt(box(T, 0.55, 0.4, 0.55, px, 0, pz), C_PAL.pot, px, pz));
  out.push(pt(box(T, 0.45, 0.28, 0.45, px, 0.4, pz), C_PAL.hedge, px, pz));
  out.push(pt(blob(T, 0.1, px - 0.14, 0.76, pz + 0.1, 1, 0.8, 1), C_PAL.flower, px, pz));
  out.push(pt(blob(T, 0.1, px + 0.12, 0.76, pz - 0.12, 1, 0.8, 1), C_PAL.flowerB, px, pz));
  return out;
}

// ---------- house-number plate "62" (canvas, gi03_leduan_signs pattern) ----------
let __plateTex = null, __plateMat = null;
function plateMat(T) {
  if (typeof document === 'undefined') return null; // node guard
  if (!__plateTex) {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 96;
    const g = cv.getContext('2d');
    g.fillStyle = '#f2efe6'; g.fillRect(0, 0, 128, 96);
    g.strokeStyle = '#20242a'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 90);
    g.fillStyle = '#14181e'; g.font = 'bold 58px "DejaVu Sans", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('62', 64, 52);
    __plateTex = new T.CanvasTexture(cv);
    __plateTex.colorSpace = T.SRGBColorSpace;
    __plateTex.anisotropy = 4;
  }
  if (!__plateMat) __plateMat = new T.MeshStandardMaterial({ map: __plateTex, roughness: 0.65, metalness: 0 });
  return __plateMat;
}

// ---------- bake (gj01 convention, verbatim shape) ----------
let MAT = null;
function bake(THREE, parts, name) {
  if (!parts.length) return null;
  let n = 0;
  for (const p of parts) { const g = p.g.index ? p.g.toNonIndexed() : p.g; n += g.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    const g = p.g.index ? p.g.toNonIndexed() : p.g;
    const cnt = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    const cr = Math.pow(((p.col >> 16) & 255) / 255, 2.2); // sRGB -> linear (in-tree census)
    const cg = Math.pow(((p.col >> 8) & 255) / 255, 2.2);
    const cb = Math.pow((p.col & 255) / 255, 2.2);
    for (let i = 0; i < cnt; i++) { col[(o + i) * 3] = cr; col[(o + i) * 3 + 1] = cg; col[(o + i) * 3 + 2] = cb; }
    o += cnt;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const na = geo.attributes.normal.array; // renormalise after transforms
  for (let i = 0; i < na.length; i += 3) {
    const l = Math.hypot(na[i], na[i + 1], na[i + 2]) || 1;
    na[i] /= l; na[i + 1] /= l; na[i + 2] /= l;
  }
  geo.computeBoundingSphere();
  if (!MAT) MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const mesh = new THREE.Mesh(geo, MAT);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------- export ----------
export function lb03Ngo62(THREE, data, key) {
  const out = [];
  const K = String(key || '');
  const pr = K.split(',').map(Number);
  if (pr.length !== 2 || !TILES.some((t) => t[0] === pr[0] && t[1] === pr[1])) return out;
  if (!data || !Array.isArray(data.roads)) return out;
  // drift guard: the two service-lane segments must still be where OSM says
  let road = false;
  for (const r of data.roads) {
    if (r.cls !== 'service') continue;
    if (Math.abs((r.width || 0) - 4.0) > 0.6) continue;
    if (polyD(r.pts, A[0], A[1]) <= 6 && polyD(r.pts, B[0], B[1]) <= 6) { road = true; break; }
  }
  if (!road) return out; // data drifted: fail safe
  const clear = (x, z) => { // pip reject: element must not sit inside a building
    for (const b of (data.buildings || [])) {
      if (b.ring && b.ring.length > 2 && pip(x, z, b.ring)) return false;
    }
    return true;
  };
  const parts = [];
  for (const s of SEG) parts.push(...laneParts(THREE, s, s[0] === A));
  // trees: 3 flanking the near segment (camera manifest stands on it),
  // 2 on the far segment away from the bend ring (t 0.10/0.42, -perp side)
  const treeSpots = [];
  {
    const [p0, p1] = SEG[0];
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz);
    const px = -dz / L, pz = dx / L;
    for (const [t, s] of [[0.3, 1], [0.58, -1], [0.86, 1]]) {
      treeSpots.push([p0[0] + dx * t + s * 2.62 * px, p0[1] + dz * t + s * 2.62 * pz]);
    }
    const [q0, q1] = SEG[1];
    const ex = q1[0] - q0[0], ez = q1[1] - q0[1], EL = Math.hypot(ex, ez);
    const qx = ez / EL, qz = -ex / EL; // -perp: away from the bend ring side
    for (const t of [0.1, 0.42]) treeSpots.push([q0[0] + ex * t + 2.62 * qx, q0[1] + ez * t + 2.62 * qz]);
  }
  for (const [tx, tz] of treeSpots) {
    if (!clear(tx, tz)) continue;
    parts.push(...treeParts(THREE, tx, tz));
  }
  // mouth: gate posts at the kerb line (west edge of the main street, x~-1316.3)
  // flanking the 4 m lane; plate on the north post's west face (faces the lane)
  const POST = [[-1316.3, 308.3], [-1316.3, 303.7]];
  for (const [px, pz] of POST) {
    if (!clear(px, pz)) continue;
    parts.push(...postParts(THREE, px, pz));
  }
  for (const [px, pz] of [[-1317.1, 309.2], [-1317.1, 302.8]]) {
    if (!clear(px, pz)) continue;
    parts.push(...potParts(THREE, px, pz));
  }
  const m = bake(THREE, parts, 'lb03-ngo62-' + K.replace(',', '_'));
  if (m) out.push(m);
  // plate quad (second draw): 0.42 x 0.30 m, normal -x, on the north post face
  const pm = plateMat(THREE);
  if (pm) {
    const pg = new THREE.PlaneGeometry(0.42, 0.3);
    pg.rotateY(-Math.PI / 2);
    pg.translate(-1316.3 - 0.155, 1.15, 308.3);
    const plate = new THREE.Mesh(pg, pm);
    plate.name = 'lb03-plate-62';
    out.push(plate);
  }
  if (typeof window !== 'undefined') {
    window.__lb03 = window.__lb03 || { draws: 0 };
    window.__lb03.draws += out.length;
  }
  return out;
}