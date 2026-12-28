// src/addons/coords.js — "Toạ độ x, z" under the minimap so a player can report
// where something is wrong. After a hard bump the spot stays on for 20 s.
export function create(ctx) {
  const ps = ctx.player && ctx.player.state;
  if (!ps || typeof document === 'undefined') return null;
  const el = document.createElement('div');
  el.id = 'coords';
  el.style.cssText = 'position:fixed;right:12px;top:256px;z-index:20;display:none;pointer-events:none;text-align:right;' +
    'font:600 11px/1.35 system-ui,sans-serif;color:#dfe6ee;background:rgba(12,14,20,.62);padding:3px 7px;border-radius:6px;white-space:pre';
  document.body.appendChild(el);
  // first letters of the bundle name (game.xxxxxxxx.js): tells which build a report comes from
  const build = (/game\.([0-9a-f]{4})/.exec(Array.from(document.scripts, (q) => q.src).join(' ')) || [])[1] || '';
  let t = 0, prev = 0, bump = null, bumpT = 0, shown = '';
  const at = (x, z) => Math.round(x) + ', ' + Math.round(z);
  return {
    id: 'coords',
    get bump() { return bump; },
    start() { el.style.display = ''; bump = null; prev = 0; },
    update(h) {
      const v = ps.vehicle && !ps.onFoot ? ps.vehicle.state : null;
      const sp = v ? Math.hypot(v.vx || 0, v.vz || 0) : 0;
      // brakes take well under 1 m/s per step; losing 3 at once is a wall
      // LOI: death zeroes the vehicle speed — that sudden stop is no crash
      if (v && !ps.dead && prev - sp > 3) { bump = { x: v.x, z: v.z }; bumpT = 20; }
      prev = sp;
      if (bumpT > 0 && (bumpT -= h) <= 0) bump = null;
      if ((t -= h) > 0) return;
      t = 0.2;
      // BUG_035001-2: sit just below the collect pill — it grows a 2nd line
      // ("Time m:ss i/j") during a trial and used to cover the coords label
      const pill = document.getElementById('collect-pill');
      if (pill) {
        const pr = pill.getBoundingClientRect();
        if (pr.height > 0) el.style.top = Math.round(pr.bottom + 4) + 'px';
      }
      const vi = !(ctx.hud && ctx.hud.lang === 'en');
      const s = (vi ? 'Toạ độ ' : 'Position ') + at(ps.x, ps.z) + (build ? ' · ' + build : '') + (bump ? (vi ? '\nVừa đâm ở ' : '\nBumped at ') + at(bump.x, bump.z) : '');
      if (s !== shown) { shown = s; el.textContent = s; }
    },
  };
}
