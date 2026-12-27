// softpole.js — power poles and traffic-light posts. A hard box round a thin post is
// a crash nobody sees coming, no box at all lets the bike ride inside it. So: whoever
// heads for a post is eased to its side and goes on, without a bump or any damage.
const BIKE = 0.42, WIDE = 1.15, FOOT = 0.38;   // clear half-widths (m)

export function create(ctx) {
  let near = [], scanT = 0, sx = 1e9, sz = 1e9;
  function scan(x, z) {
    scanT = 0; sx = x; sz = z;
    near = ((ctx.city && ctx.city.polePts) || []).filter((p) => Math.abs(p.x - x) < 45 && Math.abs(p.z - z) < 45);
  }
  function update(h) {
    const s = ctx.player && ctx.player.state;
    if (!s || !ctx.city) return;
    const v = !s.onFoot && s.vehicle ? s.vehicle.state : null, o = v || s;
    scanT += h;
    if (scanT > 0.5 || Math.abs(o.x - sx) + Math.abs(o.z - sz) > 25) scan(o.x, o.z);
    for (const p of near) {
      const dx = p.x - o.x, dz = p.z - o.z;
      if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue;
      if (!v) {
        const d = Math.hypot(dx, dz);
        if (d < FOOT && d > 1e-4) { o.x -= dx / d * (FOOT - d); o.z -= dz / d * (FOOT - d); }
        continue;
      }
      const fx = Math.sin(v.heading || 0), fz = Math.cos(v.heading || 0);
      const sp = (v.vx || 0) * fx + (v.vz || 0) * fz;
      const along = dx * fx + dz * fz, side = dx * fz - dz * fx;     // where the post is, seen from the bike
      const car = /car|taxi|truck|bus|van/.test((s.vehicle.type || '') + '');
      const need = car ? WIDE : BIKE, len = car ? 2.3 : 1.05;
      const ahead = len + Math.max(0, sp) * 0.16, behind = len + Math.max(0, -sp) * 0.16;
      if (along > ahead || along < -behind || Math.abs(side) >= need) continue;
      const gap = need - Math.abs(side), dir = side > 0 ? -1 : 1;    // away from the post
      // eased while it is still ahead, complete by the time the wheel is there
      const inside = along < len && along > -len;
      const move = Math.min(gap, (inside ? 9 : 4.5) * h);
      o.x += fz * dir * move; o.z -= fx * dir * move;
    }
  }
  return { key: null, update };
}
