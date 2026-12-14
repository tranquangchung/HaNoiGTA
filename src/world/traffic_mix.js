// traffic_mix.js — BACKLOG WAVE 6 Z10: "Traffic: empty big roads, vehicles
// stuck or crossing houses". Evidence (offline, assets/osm/graph.json,
// 20380 edges / 958 km, probe an offline script):
//  * spawn was UNIFORM PER EDGE (25_traffic.js spawn + junction transition),
//    so per-km density fell with edge length and every class got the same
//    vehicle count: network mean 0.40 veh/km, w>=10 arterials BELOW average
//    (~0.3/km) — a 1 km avenue showed a car every ~2.5 km. CONFIRMED defect.
//  * lateral offset was w*0.22*(0.7+0.6rng) = 15..29% of w at EVERY width:
//    on 13-20 m avenues all vehicles hugged a 2-4 m centre band, outer
//    lanes stayed empty even when a car did appear.
//  * "stuck": no permanent-stuck path exists (red-light stop is bounded by
//    the 26 s LIGHT_CYCLE, dead ends U-turn, the t-clamps are unreachable);
//    walk-sim max continuous stop 11.6 s ≈ one red phase. Lone cars stopped
//    at lights in a near-empty network READ as stuck — fixed by density.
//  * "crossing houses": vehicles follow graph edges strictly; only 115/20380
//    edges (0.56%, 6.8/958 km, mostly w=4 service ways) pass through any of
//    the 32158 tile building rings — that is buildings-on-roads DATA overlap
//    (Z04 territory), not a traffic-behaviour defect. No traffic fix.
// Fix: weight edges by width-class boost x sqrt(len) for BOTH spawn and
// junction transitions (uniform transitions would mix the spawn bias out
// within minutes), and spread lanes on wide roads. Walk-sim (600 s, real
// graph, 880 vehicles, boosts below): w>=10 → 2.54 veh/km (~8x), 7-10 →
// 1.76, 5-7 → 0.97, alleys → 0.65; stopped fraction unchanged (6.3%), so no
// queuing is introduced. Draw calls unchanged (same instanced meshes, larger
// counts are fed by the bumped N_* defaults in 25_traffic.js).
// Pure module: no top-level side effects, no THREE import.

// density/km ∝ boost(w); thresholds on the graph's own width histogram
// (w=4 alleys/service 438 km, 5.5/6.6 local 396 km, 9.9/13.2+ avenues 68 km)
const BANDS = [[5, 0.5], [7, 1.0], [10, 2.2], [Infinity, 5.0]];

export function mixBoost(w) {
  for (let i = 0; i < BANDS.length; i++) if (w < BANDS[i][0]) return BANDS[i][1];
  return 5.0;
}

// Static cumulative-weight picker over the edge list. pick() samples the
// whole network (spawn); pickFrom(list) samples a junction's candidate list
// (transition). sqrt(len) favours long edges without over-focusing the
// 1.6 km outliers; binary search keeps both O(log E) per call.
export function makePicker(E, rng) {
  const n = E.length;
  const R = typeof rng === 'function' ? rng : Math.random;
  const cum = new Float64Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) {
    s += mixBoost(E[i].w) * Math.sqrt(Math.max(1e-3, E[i].len));
    cum[i] = s;
  }
  if (!(s > 0)) return { pick: () => 0, pickFrom: (l) => (l.length ? l[0] : 0), total: 0 };
  function upper(r) {
    let lo = 0, hi = n - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m; }
    return lo;
  }
  return {
    total: s,
    pick() { return upper(R() * s); },
    pickFrom(list) {
      if (!list || !list.length) return -1;
      let tot = 0;
      for (let i = 0; i < list.length; i++) tot += mixBoost(E[list[i]].w) * Math.sqrt(Math.max(1e-3, E[list[i]].len));
      let r = R() * tot;
      for (let i = 0; i < list.length; i++) {
        r -= mixBoost(E[list[i]].w) * Math.sqrt(Math.max(1e-3, E[list[i]].len));
        if (r <= 0) return list[i];
      }
      return list[list.length - 1];
    },
  };
}

// Lane lateral offset (m) from the edge centreline, signed by dir upstream.
// Narrow roads keep the old band; w>=7 spreads over 10..38% of w so avenues
// use their outer lanes (the player-push clamp is ±0.4 w — stay inside it).
export function laneLat(w, rng) {
  return w >= 7 ? w * (0.10 + 0.28 * rng()) : w * 0.22 * (0.7 + 0.6 * rng());
}
