// riverbank.js — R05: Red River (sông Hồng) urban banks + Bãi Giữa islet roadside.
// The river water sheet already comes from nav.water (index.js pushRing); this adds
// the missing land-side content:
//   1. urban banks — stone kè revetment + coping, narrow walk, willows and shrubs
//      along the river ring section near the city (anchor = Hồ Gươm centre);
//   2. Bãi Giữa (Bai Giua) islet — bụi cây (scrub) rows flanking the Đường Bãi
//      Giữa corridor (road lives in streets.json; the islet polyline is frozen
//      here from that way, name idx 1842, to keep this module nav-only).
// Everything merges into the caller's matte bucket (S) + trees instancer:
// ~2 extra draw calls. API: buildRiverbank(THREE, S, trees, nav, rng) -> void.
let T = null; // THREE, assigned in buildRiverbank

const C = {
  stoneDark: 0x7d776b, stone: 0xa9a294, walk: 0xb8ad98, walkAlt: 0xaca18c,
  leafA: 0x6f9c4c, leafB: 0x5c8a42, leafC: 0x86aa58, willow: 0x93b85c,
  scrubA: 0x5c7a3e, scrubB: 0x6d8a48,
};
const ANCHOR = [0, -125];      // Hồ Gươm centre = world origin per scenery.js
const BANK_R = 2300;           // only this close to the city gets the kè walk
const CORRIDOR = [             // Đường Bãi Giữa polyline (world metres, /2-decoded)
  [-406, -2746.5], [-401, -2731.5], [-375, -2690], [-300.5, -2543], [-295.5, -2513.5],
  [-272.5, -2450.5], [-222.5, -2374], [-164.5, -2316.5], [-110, -2226.5], [-55.5, -2116.5],
  [1, -2015], [4.5, -2012], [9, -2012.5], [160.5, -2071.5], [245.5, -2108], [260.5, -2108.5],
  [268.5, -2102.5], [419.5, -1757.5], [506.5, -1570], [514.5, -1567.5], [567, -1591.5],
];

function pip(x, z, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
function ringCentroid(ring) {
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  return [cx / ring.length, cz / ring.length];
}
// the river ring nearest the city anchor among nav water rings.
// Score = distance from the anchor to the ring's bbox (0 = inside): the Red
// River is the only river whose bbox swallows the city centre; the far Sunga/
// Da polygons score >0 and lose even when one stray vertex comes close.
function pickRedRiver(nav, ax, az) {
  let best = null, bd = 1e9;
  for (const w of nav.water || []) {
    if (w.kind !== 'river' || !w.ring || w.ring.length < 8) continue;
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of w.ring) {
      if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
      if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
    }
    const dx = Math.max(x0 - ax, 0, ax - x1), dz = Math.max(z0 - az, 0, az - z1);
    const d = Math.hypot(dx, dz);
    if (d < bd) { bd = d; best = w.ring; }
  }
  return best ? { ring: best, dist: bd } : null;
}
// one shrub blob: icosahedron, flattened, sunk a little — ~20 tris each
function shrubAt(S, x, z, sc, hex, rng) {
  const g = new T.IcosahedronGeometry(0.55 * sc, 0);
  g.scale(1, 0.72, 1);
  g.translate(x, 0.3 * sc + rng() * 0.06, z);
  S.add(g, hex); g.dispose();
}
// walk slab across a ring segment: quad from offset o0 to o1 along the outward side
function slabSeg(S, a, b, nx, nz, o0, o1, hex) {
  const ax = a[0] + nx * o0, az = a[1] + nz * o0;
  const bx2 = a[0] + nx * o1, bz2 = a[1] + nz * o1;
  const cx = b[0] + nx * o1, cz = b[1] + nz * o1;
  const dx = b[0] + nx * o0, dz = b[1] + nz * o0;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(
    [ax, 0.07, az, bx2, 0.07, bz2, cx, 0.07, cz, dx, 0.07, dz], 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(
    [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  S.add(g, hex); g.dispose();
}

// ---------- 1. urban banks along the river ring near the city ----------
function urbanBanks(S, trees, ring, rng) {
  const [cx, cz] = ringCentroid(ring);
  const n = ring.length;
  const leafMix = [C.leafA, C.leafB, C.leafC];
  let bigNext = 0, wilNext = 0, shrubNext = 0;
  // cumulative arc length for the tree/walk cadence
  let total = 0;
  const segs = [];
  for (let i = 0; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    segs.push(L); total += L;
  }
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], L = segs[i];
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    const inCity = Math.hypot(mx - ANCHOR[0], mz - ANCHOR[1]) <= BANK_R;
    acc += L;
    if (!inCity || L < 1 || L > 400) continue;
    // outward normal per endpoint (away from ring centroid = land side)
    // outward normal: perpendicular to the segment, flipped away from the
    // ring centroid (lakeside.js ringWalker convention — exact, not centroid-ray)
    let nx2 = -(b[1] - a[1]) / L, nz2 = (b[0] - a[0]) / L;
    if (nx2 * (mx - cx) + nz2 * (mz - cz) < 0) { nx2 = -nx2; nz2 = -nz2; }
    const wall = new T.BoxGeometry(L + 0.6, 1.0, 0.7);
    wall.rotateY(Math.atan2(-(b[1] - a[1]), b[0] - a[0]));
    wall.translate(mx + nx2 * 0.35, 0.5, mz + nz2 * 0.35);
    S.add(wall, C.stoneDark); wall.dispose();
    const cop = new T.BoxGeometry(L + 0.6, 0.28, 1.3);
    cop.rotateY(Math.atan2(-(b[1] - a[1]), b[0] - a[0]));
    cop.translate(mx + nx2 * 0.85, 1.12, mz + nz2 * 0.85);
    S.add(cop, C.stone); cop.dispose();
    // narrow walk between kè and the bank crest (offset 2.2 .. 6.4 m)
    slabSeg(S, a, b, nx2, nz2, 2.2, 6.4, rng() < 0.5 ? C.walk : C.walkAlt);
    // willows at the water edge, big trees behind the walk, scrub on the crest
    const sMid = acc - L / 2;
    if (sMid >= wilNext) {
      wilNext = sMid + 14 + rng() * 6;
      const wx = mx + nx2 * (3.4 + rng() * 1.6), wz = mz + nz2 * (3.4 + rng() * 1.6);
      if (!pip(wx, wz, ring)) trees.addWil(wx, wz, (0.95 + rng() * 0.25));
    }
    if (sMid >= bigNext) {
      bigNext = sMid + 26 + rng() * 10;
      const bxp = mx + nx2 * (11 + rng() * 4), bzp = mz + nz2 * (11 + rng() * 4);
      if (!pip(bxp, bzp, ring)) trees.addBig(bxp, bzp, (1.35 + rng() * 0.4), leafMix[(rng() * 3) | 0]);
    }
    if (sMid >= shrubNext) {
      shrubNext = sMid + 6.5 + rng() * 3;
      const sx = mx + nx2 * (5.2 + rng() * 2.4) + (rng() - 0.5) * 2;
      const sz = mz + nz2 * (5.2 + rng() * 2.4) + (rng() - 0.5) * 2;
      if (!pip(sx, sz, ring)) shrubAt(S, sx, sz, 0.7 + rng() * 0.5, rng() < 0.5 ? C.leafA : C.leafB, rng);
    }
  }
}

// ---------- 2. Bãi Giữa islet: scrub rows flanking the road corridor ----------
function baiGiua(S, trees, rng) {
  const pts = CORRIDOR;
  let acc = 0, shrubNext = 0, treeNext = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 1) continue;
    const ux = dx / L, uz = dz / L;          // along-road unit
    const px = -uz, pz = ux;                  // perpendicular
    for (let s = 4; s < L; s += 8.5) {
      const t = s / L;
      const mx = a[0] + dx * t, mz = a[1] + dz * t;
      const gAcc = acc + s;
      if (gAcc >= shrubNext) {
        shrubNext = gAcc + 4 + rng() * 4;
        for (const side of [1, -1]) {
          if (rng() < 0.35) continue;         // gaps: the islet is not manicured
          const lat = 4.6 + rng() * 3.4;      // road is 7 m wide (profile) + shoulder
          const sx = mx + px * lat * side + (rng() - 0.5) * 1.6;
          const sz = mz + pz * lat * side + (rng() - 0.5) * 1.6;
          shrubAt(S, sx, sz, 0.55 + rng() * 0.5, rng() < 0.5 ? C.scrubA : C.scrubB, rng);
        }
      }
      if (gAcc >= treeNext) {
        treeNext = gAcc + 38 + rng() * 22;
        const side = rng() < 0.5 ? 1 : -1;
        const lat = 8 + rng() * 5;
        trees.addWil(mx + px * lat * side, mz + pz * lat * side, 0.8 + rng() * 0.3);
      }
    }
    acc += L;
  }
}

export function buildRiverbank(THREE, S, trees, nav, rng) {
  T = THREE;
  const pick = pickRedRiver(nav, ANCHOR[0], ANCHOR[1]);
  if (!pick) return 0;
  urbanBanks(S, trees, pick.ring, rng);
  baiGiua(S, trees, rng);
  return pick.ring.length;
}