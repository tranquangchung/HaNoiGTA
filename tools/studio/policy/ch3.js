// Q2 real-play policies — ch3: m13 "Sóng xanh" (ch3_wave) + m15 "Buổi hẹn đầu" (ch3_date).
// m13: gate line on the old-quarter street; crossing a RED light = instant fail, and
// a full stop (spd < stopSpd for stopHold) ANYWHERE = fail. Good play: track the light
// phase from hudS transitions (green 11 / amber 3 / red 12); cross on green/amber when
// we can beat the phase end, otherwise pace to arrive ~2 s into the next green. Speed
// floor 1.0 m/s — never a full stop, never a 180° turnaround (the old shuttle policy
// bled below stopSpd on U-turns and lost 3/3 at R1 — LOI #10).
// Bad play: charge every gate at 26 → run reds → instant fail (required by CHOI_THAT).
// m15: 16-waypoint ring around the lake; affection decays only while riding; a topic
// dialog every 30 s — always pick choice 0 (best, +12 affection). Mission cannot fail.
(() => {
  const P = window.PILOT, pol = P.policy;
  const mounted = () => { const s = GH.player.state; if (s.vehicle && !s.onFoot) return true; P.mount(); return false; };

  pol.ch3_wave = (c, o) => {
    if (!mounted()) return;
    const s = c.st, g = s.gates && s.gates[s.gate];
    if (!g) return;
    if (o.bad) { P.drive(g, 26, -1); return; }
    // self-tracked phase: 60 Hz ticks cannot miss an hudS transition; first sight of a
    // phase counts as its start, which over-estimates time left → late arrival → safe.
    pol._wT = (pol._wT || 0) + 1 / 60;
    if (s.hudS !== pol._wS) { pol._wS = s.hudS; pol._wT0 = pol._wT; }
    const dur = { green: 11, amber: 3, red: 12 }[s.hudS];
    const left = (dur === undefined) ? -1 : Math.max(0, dur - (pol._wT - (pol._wT0 || 0)));
    const d = g.x - P.pos().x;
    if (left < 0 || d < 0) { P.drive(g, 13, -1); return; } // no lights / gate behind: push on
    // cross now only if we beat the phase end; else pace to arrive ~2 s into next green
    if (s.hudS !== 'red' && d / 13 <= left - 1) { P.drive(g, 13, -1); return; }
    const toGreen = s.hudS === 'green' ? left + 15 : (s.hudS === 'amber' ? left + 12 : left);
    P.drive(g, Math.min(13, Math.max(1, (d - 1) / (toGreen + 2))), -1);
  };

  pol.ch3_date = (c, o) => {
    o.pick = (dlg) => Math.min(0, ((dlg && dlg.ch) || []).length - 1);
    if (!mounted()) return;
    const s = c.st, b = P.beacons();
    P.drive((s.wps && s.wps[s.i]) || b[0] || P.pos(), 10, -1);
  };
})();