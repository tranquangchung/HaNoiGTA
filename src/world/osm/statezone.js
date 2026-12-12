// statezone.js — HF08 (WAVE 15): state-zone (restricted area) mask.
// Inline frozen copy of the two STATE polygons from zones/zones.json (the game
// tree must stay self-contained, same convention as zones/API.md §1). Only the
// two `state` rule zones are listed; villa/temple/lake/ktt zones are NOT state.
// ba_dinh  — Ba Dinh political complex (Ho Chi Minh Museum, One Pillar side).
// citadel  — Hoai Imperial Citadel / Hoang Thanh circuit-wall grounds.
export const STATE_POLYS = [
  [[-2440, -1200], [-2080, -1330], [-1696, -1429], [-1293, -1348],
   [-1417, -460], [-1860, -579], [-2060, -610], [-2160, -640], [-2300, -900]],
  [[-1293, -1348], [-677, -1231], [-890, -148], [-1190, -211], [-1417, -460]]
];

// Even-odd raycast point-in-polygon; world x/z metres.
export function inStatePoly(x, z) {
  for (let p = 0; p < STATE_POLYS.length; p++) {
    const poly = STATE_POLYS[p];
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], zi = poly[i][1];
      const xj = poly[j][0], zj = poly[j][1];
      if ((zi > z) !== (zj > z) &&
          x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}