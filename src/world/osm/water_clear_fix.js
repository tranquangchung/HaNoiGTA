// osm/water_clear_fix.js — AU08 (WAVE 16): building-vs-water clear rule.
// Census AU08 (cell x[131,1818] z[-2713,-317], row2col4, base play-v7) found
// 6 tile buildings fully inside DRAWN water rings (3 in the Long Bien river
// corridor tiles 0,-5 / 0,-6 and 3 pier-like strips in the 2,-4 river band;
// all confirmed inside both the tile waterA rings and the QA17 nav-water
// static sheet). Spec rule: fix the cause (code rule before data list).
// Rule: drop any tile building whose ring crosses a same-tile water ring or
// whose centroid / the water centroid lies inside the other ring. Same-tile
// comparison is sufficient: buildings and water rings are both clipped per
// tile at bake time and tiles are disjoint. Waterfront buildings that merely
// touch the bank are kept (edge-touch without crossing/containment passes).
// Wired in src/world/osm/index.js bData filter chain (AU08), before Z04.

function ringBBox(ring) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of ring) {
    if (p[0] < x0) x0 = p[0];
    if (p[0] > x1) x1 = p[0];
    if (p[1] < z0) z0 = p[1];
    if (p[1] > z1) z1 = p[1];
  }
  return [x0, z0, x1, z1];
}

function bboxHit(a, b) {
  return !(a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1]);
}

function centroid(ring) {
  let x = 0, z = 0;
  for (const p of ring) { x += p[0]; z += p[1]; }
  return [x / ring.length, z / ring.length];
}

function ptInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function cross(ox, oy, ax, ay, bx, by) {
  return (ax - ox) * (by - oy) - (ay - oy) * (bx - ox);
}

function segInt(a, b, c, d) {
  const d1 = cross(c[0], c[1], d[0], d[1], a[0], a[1]);
  const d2 = cross(c[0], c[1], d[0], d[1], b[0], b[1]);
  const d3 = cross(a[0], a[1], b[0], b[1], c[0], c[1]);
  const d4 = cross(a[0], a[1], b[0], b[1], d[0], d[1]);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function ringsCross(R, W) {
  for (let i = 0; i < R.length; i++) {
    const a = R[i], b = R[(i + 1) % R.length];
    for (let k = 0; k < W.length; k++) {
      if (segInt(a, b, W[k], W[(k + 1) % W.length])) return true;
    }
  }
  return false;
}

// water = tile data.water array of {kind, ring:[[x,z],...]}; returns
// predicate waterHide(b) -> true when building b must be dropped.
export function makeWaterHide(water) {
  const W = [];
  for (const w of water || []) {
    const r = w && w.ring;
    if (r && r.length > 2) W.push({ ring: r, bb: ringBBox(r), c: centroid(r) });
  }
  if (!W.length) return () => false;
  return function waterHide(b) {
    const R = b && b.ring;
    if (!R || R.length < 3) return false;
    const bbR = ringBBox(R), cR = centroid(R);
    for (const w of W) {
      if (!bboxHit(bbR, w.bb)) continue;
      if (ptInRing(cR[0], cR[1], w.ring)) return true; // building centroid in water
      if (ptInRing(w.c[0], w.c[1], R)) return true;    // water body inside building
      if (ringsCross(R, w.ring)) return true;          // rings cross (straddles shoreline)
    }
    return false;
  };
}