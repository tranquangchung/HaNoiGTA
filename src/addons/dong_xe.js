// dong_xe.js — rush hour: the town's own vehicles are brought from far away onto the streets between two
// points, so those streets are packed while the number of vehicles drawn stays the same.
const WANT = { scooters: 215, cars: 34, buses: 4, cyclos: 6 };
const GAP = { scooter: 3.6, car: 7, bus: 12, cyclo: 5 };
// VIEC lỗi 3: nửa rộng/nửa dài mỗi loại xe, khớp HALF của 25_traffic.js — dùng khi kiểm chồng nhau
const DIM = { scooter: [0.35, 0.9], cyclo: [0.42, 1.05], car: [0.85, 1.8], bus: [1.2, 4.8] };
// VIEC ch3m11 b5: the main-edge crowd is SCOOTERS ONLY, in TWO FIXED SUB-LANES per direction.
// b4's two flowing bands (spacing 6.5, ~85 slots) topped out at ~74 vehicles -> FAN60 11.3 < 25.
// b5 splits each direction into two sub-lanes 1.1 m apart — above the engine's 1.05 m pair
// threshold, so sub-lane neighbours are never pair-capped — and spaces same-sub-lane neighbours
// 5.0 m apart (pair-cap sqrt(11*1.6)+1 = 5.2 m/s: rows still roll; dx8 proved even a stopped
// row is passable). Capacity ~248 slots; WANT 215 — dx10 measured fan 26.3 on the ride samples
// with 190, but the two open-U-turn samples read 0 and dragged the 30-sample average to 24.53,
// under the >= 25 bar; 215 lifts it clear. Direction banding is kept
// (with-the-route traffic on the right, oncoming on the left); per 70 m segment both rows shift
// 0.3 m, so the 1.5 m corridor between the rows' bodies swings +-0.15 m segment to segment —
// the rider weaves. Bodies stay inside |lat| <= 2.7 (road half-width 2.75). Cars/buses/cyclos
// go to the side streets only (a 5.5 m carriageway cannot fit a car lane beside two scooter
// rows); there they park clear of the junction mouths (>= 14 m from the edge ends, outside the
// engine's <12 m node-hot radius).
const SUB0 = { same: [-2.35, -1.25], on: [0.95, 2.05] };  // even segments: corridor latE -0.9..+0.6
const SUB1 = { same: [-2.05, -0.95], on: [1.25, 2.35] };  // odd segments:  corridor latE -0.6..+0.9
const SEG = 70;            // metres per section: the sub-lane shift flips every SEG m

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
      total += e.len * (main ? 38 : 1); near.push({ i, e, upTo: total, main });
    }
  });
  if (!near.length) return null;
  const all = [...tr.scooters, ...tr.cars, ...tr.buses, ...tr.cyclos], here = new Set(near.filter((n) => n.main).map((n) => n.i));
  if (!here.size) return null;
  const L = Math.sqrt(L2), along = (x, z) => ((x - a.x) * lx + (z - a.z) * lz) / L;
  const me = () => ctx.player.state;
  function place(v, keep) {                   // a free spot at least `keep` metres from Minh, never behind him
    const m0 = along(me().x, me().z);
    for (let k = 0; k < 300; k++) {                    // b5/b7: 215 scooters into ~248 slots — the random placement needs many tries
      const r = Math.random() * total, n = near.find((q) => q.upTo >= r) || near[0], e = n.e, dir = (e.ux * lx + e.uz * lz >= 0 ? 1 : -1) * (Math.random() < 0.62 ? 1 : -1);
      const thin = v.kind === 'scooter' || v.kind === 'cyclo', same = (e.ux * lx + e.uz * lz) * dir >= 0;
      // VIEC ch3m11 b4: cars/buses/cyclos never touch the MAIN edges (see the header note) —
      // on a 5.5 m carriageway they cannot fit beside two scooter rows, and the engine pairs
      // any same-dir |dlat|<2.5 vehicles, so a parked car freezes its whole follower chain.
      if (n.main && v.kind !== 'scooter') continue;
      // VIEC ch3m11 b5: 20 m clear zone at every junction on the MAIN edges (b4 used 26; the
      // rows roll at ~5.2 m/s so heads meet the hold window (12-30 m) but discharge through —
      // exits stay clear and node-hot is transient). 20 m also buys the slots b5 needs (~240).
      // Side streets keep 14 m so parked vehicles never sit inside the <12 m node-hot radius.
      let s;
      if (n.main) { if (e.len < 60) continue; s = 20 + Math.random() * (e.len - 40); }
      else { if (e.len < 30) continue; s = 14 + Math.random() * (e.len - 28); }
      let lat;
      if (n.main) {
        // VIEC ch3m11 b5: pick one of the two fixed sub-lanes of this direction in this
        // 70 m segment (see the header note). w is the EDGE-frame lateral of the sub-lane;
        // lat = w * dir makes the engine's latE = lat * dir equal w exactly, so every
        // scooter of a sub-lane rides the same line and the 1.1 m sub-lane gap (and the
        // >= 1.5 m central corridor) is exact, not random.
        const bx = e.ax + e.ux * s, bz = e.az + e.uz * s;
        const set = (Math.floor(along(bx, bz) / SEG) & 1) ? SUB1 : SUB0;
        const w = (same ? set.same : set.on)[(Math.random() * 2) | 0];
        lat = w * dir;
      } else {
        const in0 = thin ? 0.7 : 1.3, room = e.w / 2 - (thin ? 0.8 : 1.4) - in0;
        lat = -(in0 + Math.max(0, room) * (thin ? (same ? (Math.random() < 0.5 ? 0 : 1) : 0.8) : 0));      // two files with Minh, one against him: a gap stays in the middle
      }
      // VIEC lỗi 3: toạ độ THẬT của chỗ đặt, gồm cả lệch làn (25_traffic.js: +uz*lat*dir, -ux*lat*dir)
      const latE = lat * dir;
      const x = e.ax + e.ux * s + e.uz * latE, z = e.az + e.uz * s - e.ux * latE;
      if (Math.hypot(x - me().x, z - me().z) < keep || (n.main && along(x, z) < m0 - 20)) continue;
      // VIEC ch3m11 b5: spacing reflects the ENGINE's pair-pass (25_traffic.js): two vehicles
      // whose lateral offset differs by < 1.05 (both jam) / < 2.5 m count as the SAME lane and
      // the pair cap sqrt(11*(d-3.4))+1 applies. b5's sub-lanes sit exactly 1.1 m apart — the
      // >= 1.05 skip below means they are NEVER engine-paired (each sub-lane flows freely);
      // same-sub-lane neighbours keep 5.0 m -> pair cap 5.2 m/s, rows roll. (b4 used 6.5 m for
      // 6.84 m/s rows; dx8 showed even stopped rows are passable, so 5.0 m is safe and doubles
      // the slot count.)
      if (all.some((o) => {
        if (o === v || o.edge !== n.i || o.dir !== dir) return false;
        if (Math.abs(o.lat - lat) >= (thin && o.jam ? 1.05 : 2.5)) return false;
        return Math.abs(o.t * e.len - s) < (thin ? 5.0 : Math.max(GAP[v.kind] || 5, GAP[o.kind] || 5));
      })) continue;
      // VIEC lỗi 3: soi chồng nhau theo trục thế giới với MỌI xe — bất kể đoạn đường, chiều,
      // kể cả xe từ ngã tư ngang (kiểm cả hai đầu ngã tư): gần hơn (nửa dài hai xe + 1 m) dọc
      // đường VÀ (nửa rộng hai xe + 0,3 m) ngang thì bỏ chỗ này, chọn chỗ khác
      const dv = DIM[v.kind] || DIM.scooter;
      if (all.some((o) => {
        if (o === v) return false;
        const eo = E[o.edge], os = eo.len * o.t, ol = o.lat * o.dir;
        const dx = x - (eo.ax + eo.ux * os + eo.uz * ol), dz = z - (eo.az + eo.uz * os - eo.ux * ol);
        const dA = Math.abs(dx * e.ux + dz * e.uz), dN = Math.abs(dx * e.uz - dz * e.ux);
        const ohx = eo.ux * o.dir, ohz = eo.uz * o.dir, du = Math.abs(ohx * e.ux + ohz * e.uz), dn = Math.abs(ohx * e.uz - ohz * e.ux);
        const doh = DIM[o.kind] || DIM.scooter;
        return dA < dv[1] + du * doh[1] + dn * doh[0] + 1 && dN < dv[0] + dn * doh[1] + du * doh[0] + 0.3;
      })) continue;
      if (!moved.has(v)) moved.set(v, { lat: v.lat, base: v.base });
      v.jam = thin;
      // b5: the main rows FLOW (base 8.0/7.6 target, pair cap 5.2 m/s at 5 m spacing — above
      // dx7's 3.2 crawl that froze the chain); side-street scooters keep their natural (flowing)
      // speed so they cross the junction-hot radius quickly; side-street cars/buses/cyclos park
      // (base 0) >= 14 m from the edge ends, clear of the <12 m node-hot radius.
      v.edge = n.i; v.dir = dir; v.t = s / e.len; v.lat = lat; v.cur = 0;
      v.base = n.main ? Math.min(v.base, same ? 8.0 : 7.6) : (v.kind === 'scooter' ? v.base : 0);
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
  // VIEC ch3m11 b5: engine-side lateral drift (player-repel, dodging) can push my main-row
  // scooters off their sub-lanes until two ride < 1.05 m apart — the engine then pair-caps them
  // into a crawl side by side (dx8 saw exactly this pair), or worse, overlapping. Once per
  // tick, nudge same-edge pairs that drifted close apart laterally to 1.1 m (the sub-lane
  // gap), clamped inside the carriageway; the next tick repeats until they separate.
  function unstack() {
    const mine = all.filter((v) => v.jam && here.has(v.edge) && E[v.edge].main);
    for (let i = 0; i < mine.length; i++) for (let j = i + 1; j < mine.length; j++) {
      const A = mine[i], B = mine[j];
      if (A.edge !== B.edge) continue;
      const e = E[A.edge];
      if (Math.abs(e.len * (A.t - B.t)) > 3.0) continue;         // only side-by-side pairs matter
      const wa = A.lat * A.dir, wb = B.lat * B.dir, d = wb - wa;
      if (Math.abs(d) >= 1.05) continue;                          // engine-pair distance: fine
      const sg = d > 0 ? 1 : d < 0 ? -1 : (i & 1 ? 1 : -1);       // push apart (deterministic on a tie)
      const need = 1.1 - Math.abs(d), lim = e.w / 2 - 0.4;
      let na = wa - sg * need / 2, nb = wb + sg * need / 2;
      if (na < -lim || na > lim) { na = wa; nb = wb + sg * need; } // no room behind A: push B only
      if (nb < -lim || nb > lim) { nb = wb; na = wa - sg * need; }
      A.lat = na * A.dir; B.lat = nb * B.dir;
    }
  }
  fill(16, 1e9);
  let t = 0;
  return {
    count: () => all.reduce((c, v) => c + (here.has(v.edge) ? 1 : 0), 0),
    tick(h) { t += h; if (t > 1) { t = 0; fill(62, 16); unstack(); } },      // those that turned off are replaced, out of sight
    end() { for (const [v, o] of moved) { v.base = o.base; v.jam = false; if (E[v.edge].w < 9) v.lat = o.lat; } moved.clear(); },
  };
}
