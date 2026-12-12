// TR01: trunk-on-carriageway guard.
// A tree trunk must never stand on the drivable carriageway. The strict test
// mirrors city.roads.onRoad minus the 0.5 m kerb margin: distance from the
// point to the nearest road-segment axis < e.w/2.
// Wired once from index.js after the road graph loads (setRoadGraph); every
// tree emitter consults onCarriageway() before placing a trunk. Before the
// graph is set the guard is OPEN (returns false) so no emitter can be
// silently disabled by load order.
const CELL = 60;
let grid = null; // Map "ci,cj" -> [{ax,az,bx,bz,hw}]

export function setRoadGraph(graph) {
  if (!graph || !Array.isArray(graph.edges) || !Array.isArray(graph.nodes)) return;
  const nodes = graph.nodes, edges = graph.edges;
  const g = new Map();
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i], a = nodes[e.a], b = nodes[e.b];
    if (!a || !b) continue;
    const hw = (e.w || 0) / 2;
    if (hw <= 0) continue;
    const s = { ax: a.x, az: a.z, bx: b.x, bz: b.z, hw };
    const pad = hw + 2;
    const i0 = Math.floor((Math.min(a.x, b.x) - pad) / CELL), i1 = Math.floor((Math.max(a.x, b.x) + pad) / CELL);
    const j0 = Math.floor((Math.min(a.z, b.z) - pad) / CELL), j1 = Math.floor((Math.max(a.z, b.z) + pad) / CELL);
    for (let ci = i0; ci <= i1; ci++) for (let cj = j0; cj <= j1; cj++) {
      const k = ci + ',' + cj;
      let c = g.get(k); if (!c) g.set(k, c = []);
      c.push(s);
    }
  }
  grid = g;
}

function segDist(px, pz, s) {
  const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz;
  let t = L2 ? ((px - s.ax) * dx + (pz - s.az) * dz) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (s.ax + dx * t), pz - (s.az + dz * t));
}

// True when (x,z) is strictly inside any road's carriageway (d < w/2).
export function onCarriageway(x, z) {
  if (!grid) return false;
  const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
  for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
    const c = grid.get((ci + di) + ',' + (cj + dj));
    if (!c) continue;
    for (let i = 0; i < c.length; i++) if (segDist(x, z, c[i]) < c[i].hw) return true;
  }
  return false;
}