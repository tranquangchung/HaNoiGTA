// dong_xe.js — rush hour: the town's own vehicles are brought from far away onto the streets between two
// points, so those streets are packed while the number of vehicles drawn stays the same.
const WANT = { scooters: 190, cars: 34, buses: 4, cyclos: 6 };
const GAP = { scooter: 3.6, car: 7, bus: 12, cyclo: 5 };

export function rushHour(ctx, a, b) {
  const tr = ctx && ctx.traffic, E = tr && tr.dbgE;
  if (!E || !tr.scooters) return null;
  const lx = b.x - a.x, lz = b.z - a.z, L2 = lx * lx + lz * lz || 1, near = [], moved = new Map();
  let total = 0;
  E.forEach((e, i) => {
    if (e.rail || e.len < 14) return;
    const mx = e.ax + e.ux * e.len / 2, mz = e.az + e.uz * e.len / 2, t = Math.max(0, Math.min(1, ((mx - a.x) * lx + (mz - a.z) * lz) / L2));
    const d = Math.hypot(a.x + lx * t - mx, a.z + lz * t - mz);
    if (d < 75) {
      const main = d < 15 && Math.abs(e.ux * lx + e.uz * lz) > 0.86 * Math.sqrt(L2);
      total += e.len * (main ? 14 : 1); near.push({ i, e, upTo: total, main });
    }
  });
  if (!near.length) return null;
  const all = [...tr.scooters, ...tr.cars, ...tr.buses, ...tr.cyclos], here = new Set(near.filter((n) => n.main).map((n) => n.i));
  if (!here.size) return null;
  const L = Math.sqrt(L2), along = (x, z) => ((x - a.x) * lx + (z - a.z) * lz) / L;
  const me = () => ctx.player.state;
  function place(v, keep) {                   // a free spot at least `keep` metres from Minh, never behind him
    const m0 = along(me().x, me().z);
    for (let k = 0; k < 40; k++) {
      const r = Math.random() * total, n = near.find((q) => q.upTo >= r) || near[0], e = n.e, dir = (e.ux * lx + e.uz * lz >= 0 ? 1 : -1) * (Math.random() < 0.62 ? 1 : -1), s = 4 + Math.random() * (e.len - 8);
      const thin = v.kind === 'scooter' || v.kind === 'cyclo', in0 = thin ? 0.7 : 1.3;
      const room = e.w / 2 - (thin ? 0.8 : 1.4) - in0, same = (e.ux * lx + e.uz * lz) * dir >= 0,
        lat = -(in0 + Math.max(0, room) * (thin ? (same ? (Math.random() < 0.5 ? 0 : 1) : 0.8) : 0));      // two files with Minh, one against him: a gap stays in the middle
      const x = e.ax + e.ux * s, z = e.az + e.uz * s;
      if (Math.hypot(x - me().x, z - me().z) < keep || (n.main && along(x, z) < m0 - 20)) continue;
      if (all.some((o) => o !== v && o.edge === n.i && o.dir === dir && Math.abs(o.lat - lat) < (thin && o.jam ? 1.05 : 2.5) && Math.abs(o.t * e.len - s) < Math.max(GAP[v.kind] || 5, GAP[o.kind] || 5))) continue;
      if (!moved.has(v)) moved.set(v, { lat: v.lat, base: v.base });
      v.jam = thin;
      v.edge = n.i; v.dir = dir; v.t = s / e.len; v.lat = lat; v.cur = 0; v.base = Math.min(v.base, same ? 3.2 : 5.5);
      return true;
    }
    return false;
  }
  function fill(keep, most) {
    let left = most;
    const m0 = along(me().x, me().z), used = (v) => here.has(v.edge) && along(v.x, v.z) > m0 - 60;   // passed ones count as free
    for (const k in WANT) {
      let n = tr[k].reduce((c, v) => c + (used(v) ? 1 : 0), 0);
      for (const v of tr[k]) {
        if (n >= WANT[k] || left <= 0) break;
        if (used(v) || Math.hypot(v.x - me().x, v.z - me().z) < 60) continue;
        if (place(v, keep)) n++;
        left--;
      }
    }
  }
  fill(16, 1e9);
  let t = 0;
  return {
    count: () => all.reduce((c, v) => c + (here.has(v.edge) ? 1 : 0), 0),
    tick(h) { t += h; if (t > 1) { t = 0; fill(62, 16); } },      // those that turned off are replaced, out of sight
    end() { for (const [v, o] of moved) { v.base = o.base; v.jam = false; if (E[v.edge].w < 9) v.lat = o.lat; } moved.clear(); },
  };
}
