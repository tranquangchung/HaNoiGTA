// streetpolicy.js — shared street-event rules (code57 VIEC #1, 2026-12-26).
// Every spontaneous street event (events.js, nails.js, dogthief.js …) must:
//   - stay quiet while the player is in a mission, on a Grap order, in a
//     dialogue, shopping, dead or paused;
//   - never announce more than ONE event per 90 s across ALL modules
//     (claim/release: one holder at a time, plus a 90 s gap after each end);
//   - only report once the prop is actually built, visible and on a road the
//     player can reach (modules check their own spawn geometry).
// Player-initiated starts (Z key, phone apps, SOS posts) may skip the 90 s
// gap (force) but never skip missionBusy().
const GAP_S = 90;   // seconds between two street events, whatever the source

export function makePolicy(ctx) {
  // one slot for the whole game: every module's policy points at the same one
  const slot = ctx.streetSlot || (ctx.streetSlot = { holder: null, lastEnd: -1e9 });
  let mine = null;            // the name this module holds the slot under
  const now = () => performance.now() / 1000;

  // mission / Grap order / dialogue — the player is "taken", nothing may pop up
  function missionBusy() {
    try {
      if (ctx.story && ctx.story.busy && ctx.story.busy()) return true;
      if (ctx.story && ctx.story.debug && ctx.story.debug.info) {
        const i = ctx.story.debug.info();
        if (i && (i.phase === 'talk' || i.phase === 'post' || i.phase === 'intro' || i.phase === 'card')) return true;
      }
      if (ctx.missions && ctx.missions.active) return true;
      if (ctx.race && ctx.race.state && ctx.race.state.phase && ctx.race.state.phase !== 'idle') return true;
      const g = ctx.gig && ctx.gig.state;               // "Grap" delivery order
      if (g && (g.phase === 'offer' || g.phase === 'toPickup' || g.phase === 'toDrop')) return true;
      const gr = ctx.grab && ctx.grab.state;            // Grap ride hail
      if (gr && (gr.phase === 'coming' || gr.phase === 'waiting' || gr.phase === 'riding')) return true;
      if (ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) return true;
    } catch (e) { /* an absent addon never blocks */ }
    return false;
  }
  // missionBusy + not started / paused / dead
  function busyNow() {
    try {
      const st = ctx.state;
      if (!st || !st.started || st.paused) return true;
      const ps = ctx.player && ctx.player.state;
      if (!ps || ps.dead) return true;
    } catch (e) { return true; }
    return missionBusy();
  }

  function gapOk() { return now() - slot.lastEnd >= GAP_S; }

  // claim(name, force) — force=true skips the 90 s gap (player-initiated only)
  function claim(name, force) {
    if (slot.holder || (!force && !gapOk())) return false;
    slot.holder = mine = name;
    return true;
  }
  function unclaim() { if (mine && slot.holder === mine) slot.holder = null; mine = null; }              // claim failed — no gap stamp
  function release() { if (mine && slot.holder === mine) { slot.holder = null; slot.lastEnd = now(); } mine = null; }
  function heldBy() { return slot.holder; }

  return { missionBusy, busyNow, gapOk, claim, unclaim, release, heldBy, GAP_S };
}

// VIEC #1: clamp a map dot to the map edge, draw an outward arrow + the metre
// count, so the event stays findable when its dot falls off the small map.
// (mx,my) = dot in MAP coords from the layer's W2M; k = S/360 scale.
export function edgeMark(g, S, mx, my, col, k, distM) {
  const cx = S / 2, cy = S / 2, pad = 14 * k;
  const dx = mx - cx, dy = my - cy, rad = Math.hypot(dx, dy), rmax = S / 2 - pad;
  const edge = rad > rmax;
  let x = mx, y = my;
  if (edge) { x = cx + dx / rad * rmax; y = cy + dy / rad * rmax; }
  if (edge) {
    const a = Math.atan2(dy, dx);
    g.save();
    g.translate(cx + Math.cos(a) * (S / 2 - 7 * k), cy + Math.sin(a) * (S / 2 - 7 * k));
    g.rotate(a);
    g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 1.5 * k;
    g.beginPath();
    g.moveTo(9 * k, 0); g.lineTo(-6 * k, -6 * k); g.lineTo(-3 * k, 0); g.lineTo(-6 * k, 6 * k);
    g.closePath(); g.fill(); g.stroke();
    g.restore();
    const txt = distM >= 1000 ? (distM / 1000).toFixed(1) + 'km' : distM + 'm';
    const lx = Math.max(20 * k, Math.min(S - 20 * k, x + Math.cos(a) * 16 * k));
    const ly = Math.max(12 * k, Math.min(S - 12 * k, y + Math.sin(a) * 16 * k));
    g.font = 'bold ' + Math.round(10 * k) + 'px sans-serif';
    g.lineWidth = 3 * k; g.strokeStyle = 'rgba(0,0,0,0.85)';
    g.strokeText(txt, lx, ly);
    g.fillStyle = col; g.fillText(txt, lx, ly);
  }
  return { x, y, edge };
}