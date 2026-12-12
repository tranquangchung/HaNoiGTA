// lake_shores.js — Z11: kè embankment + railing + walk + shore trees for every
// marked lake EXCEPT Hồ Gươm (lakeside.js promenade) and Hồ Tây (scenery.js
// westShore kè + đường ven hồ). Lake anchors = streets.json marks kind 'lake'
// (17 entries; the 2 treated ones excluded — coords below from the 2026-12-11
// decode). Each anchor matches at runtime to the nearest nav.water ring
// (centroid <= 350 m, area 1500 m²..60 ha, >= 8 pts, one ring per lake).
// All geometry merges into the caller's shared S bucket and Trees instance:
// ZERO extra draw calls. Self-contained ring helpers (small copies) so this
// file never conflicts with scenery.js internals; local rng seed keeps the
// base scene's rng stream — and thus base determinism — unchanged.
// API: lakeShores(THREE, S, trees, nav, out) -> marker Group (named, userData
// stats, no renderable children) added to `out`.
import { mulberry32 } from '../../core/00_const.js';

let T = null; // THREE, assigned in lakeShores

const C = {
  stoneDark: 0x7d776b, stone: 0xa9a294, walk: 0xb8ad98, iron: 0x2f343a,
  leafA: 0x6f9c4c, leafB: 0x5c8a42, leafC: 0x86aa58,
};

// [name, markX, markZ] — streets.json marks 'lake', treated lakes omitted
const LAKES = [
  ['Truc Bach', -1380, -1938.5], ['Thien Quang', -724.5, 1146.5],
  ['Giang Vo', -3427, 64], ['Xa Dan', -2232, 1735], ['Ba Mau', -1274, 1753],
  ['Ngoc Khanh', -4309.5, 122.5], ['Thanh Cong', -4021.5, 1072.5],
  ['Lang', -4784.5, 437.5], ['Quang Ba', -3046, -4818], ['Ao Chua', -3116, -3419.5],
  ['Ho Dong Da', -3289.5, 1257.5], ['Thu Le', -4641, -213], ['Bay Mau', -947.5, 1863.5],
  ['Tai Trau', 1692, -1958], ['Linh Quang', -1494.5, 706],
];

// ---------- ring helpers (copies of the scenery.js ones, same semantics) ----------
function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
    a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  return Math.abs(a / 2);
}
function ringCentroid(ring) {
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  return [cx / ring.length, cz / ring.length];
}
function pip(x, z, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
// offset a polygon ring outward (away from its centroid)
function offsetRing(ring, dist) {
  const [cx, cz] = ringCentroid(ring);
  return ring.map((p) => {
    const dx = p[0] - cx, dz = p[1] - cz, L = Math.hypot(dx, dz) || 1;
    return [p[0] + (dx / L) * dist, p[1] + (dz / L) * dist];
  });
}
function perimeter(ring) {
  let P = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    P += Math.hypot(q[0] - p[0], q[1] - p[1]);
  }
  return P;
}
// point on the polyline at arc length s (wraps)
function atLen(ring, s) {
  const n = ring.length;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (acc + L >= s || i === n - 1) {
      const t = L ? (s - acc) / L : 0;
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    }
    acc += L;
  }
  return [ring[0][0], ring[0][1]];
}
function wallSeg(b, ax, az, bx, bz, y, h, th, hex) {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
  if (L < 0.05) return;
  const g = new T.BoxGeometry(L + th, h, th);
  g.rotateY(Math.atan2(-dz, dx));
  g.translate((ax + bx) / 2, y + h / 2, (az + bz) / 2);
  b.add(g, hex); g.dispose();
}
function ringWall(b, ring, y, h, th, hex) {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    wallSeg(b, p[0], p[1], q[0], q[1], y, h, th, hex);
  }
}
// ribbon along a closed polyline (flat walk quad strip), width w at height y
function ribbon(b, pts, w, y, hex) {
  const n = pts.length;
  const P = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], c = pts[(i + 1) % n];
    let dx = c[0] - a[0], dz = c[1] - a[1];
    const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;
    P.push([p[0] - dz * (w / 2), p[1] + dx * (w / 2), p[0] + dz * (w / 2), p[1] - dx * (w / 2)]);
  }
  for (let i = 0; i < n; i++) {
    const a = P[i], c = P[(i + 1) % n];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(
      [a[0], y, a[1], a[2], y, a[3], c[2], y, c[3], c[0], y, c[1]], 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(
      [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    b.add(g, hex); g.dispose();
  }
}

// ---------- one lake shore ----------
function shore(S, trees, ring, rng) {
  const n = ring.length;
  const [cx, cz] = ringCentroid(ring);
  let tris = 0, planted = 0;
  // kè stone embankment + coping course (same recipe as the Hồ Tây shore)
  ringWall(S, offsetRing(ring, 1.6), 0, 0.95, 0.7, C.stoneDark);
  ringWall(S, offsetRing(ring, 2.3), 0.95, 0.28, 1.3, C.stone);
  tris += n * 24;
  // lakeside walk behind the kè
  ribbon(S, offsetRing(ring, 7.5), 2.2, 0.06, C.walk);
  tris += n * 2;
  // low water-edge railing on the coping: posts every ~10 m + top rail
  const P = perimeter(offsetRing(ring, 2.3));
  const posts = Math.max(8, Math.round(P / 10));
  const railR = offsetRing(ring, 2.3);
  for (let i = 0; i < posts; i++) {
    const [x, z] = atLen(railR, (i * perimeter(railR)) / posts);
    const g = new T.BoxGeometry(0.09, 0.85, 0.09);
    g.translate(x, 1.655, z); // stands on the coping (top y = 1.23)
    S.add(g, C.iron); g.dispose();
  }
  ribbon(S, railR, 0.14, 2.06, C.iron);
  tris += posts * 12 + n * 2;
  // shore trees: willows at the water edge, bigger trees behind the walk
  const total = perimeter(ring);
  const leafMix = [C.leafA, C.leafB, C.leafC, C.leafA];
  let bigNext = 0;
  for (let s = 6; s < total; s += 14) {
    const [x, z] = atLen(ring, s);
    let ox = x - cx, oz = z - cz;
    const ol = Math.hypot(ox, oz) || 1;
    ox /= ol; oz /= ol;
    const wx = x + ox * 4.5 + (rng() - 0.5) * 2, wz = z + oz * 4.5 + (rng() - 0.5) * 2;
    if (!pip(wx, wz, ring)) { trees.addWil(wx, wz, (1.0 + rng() * 0.2) * 0.95); planted++; }
    if (s >= bigNext) {
      bigNext = s + 24 + rng() * 10;
      const bxp = x + ox * 13 + (rng() - 0.5) * 3, bzp = z + oz * 13 + (rng() - 0.5) * 3;
      if (!pip(bxp, bzp, ring)) {
        const sB = (1.5 + rng() * 0.45) * 0.95;
        if (rng() < 0.42) trees.addBan(bxp, bzp, sB, rng() < 0.5 ? C.leafB : C.leafA);
        else trees.addBig(bxp, bzp, sB, leafMix[(rng() * 4) | 0]);
        planted++;
      }
    }
  }
  return { tris, planted };
}

// ---------- entry ----------
export function lakeShores(THREE, S, trees, nav, out) {
  T = THREE;
  const rng = mulberry32(20261211); // local seed: base rng stream untouched
  const marker = new T.Group();
  marker.name = 'z11-lake-shores';
  const rings = [];
  for (const w of nav.water || []) {
    const r = w.ring;
    if (!r || r.length < 8) continue;
    const a = ringArea(r);
    if (a < 1500 || a > 600000) continue; // skip river polys and specks
    const [cx, cz] = ringCentroid(r);
    rings.push({ r, cx, cz });
  }
  const used = new Set();
  let built = 0, tris = 0, planted = 0;
  for (const [name, mx, mz] of LAKES) {
    let best = -1, bd = 350;
    for (let i = 0; i < rings.length; i++) {
      if (used.has(i)) continue;
      const d = Math.hypot(rings[i].cx - mx, rings[i].cz - mz);
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) continue; // no ring near this mark: nothing to treat
    used.add(best);
    const r = shore(S, trees, rings[best].r, rng);
    tris += r.tris; planted += r.planted; built++;
  }
  marker.userData = { built, of: LAKES.length, tris, planted };
  if (out) out.add(marker);
  return marker;
}