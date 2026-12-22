// Q2 real-play policies — ch3: m13 "Sóng xanh" (ch3_wave) + m15 "Buổi hẹn đầu" (ch3_date).
// m13: gate line on the old-quarter street; crossing a RED light = instant fail, and a
// full stop (>1 s below stopSpd) ANYWHERE = fail. Good play: approach gates at speed;
// when the next gate is red and close, shuttle back and forth in front of it (never
// cross, never fully stop — speed cap 2.7 m/s keeps stopT from ever reaching 1 s).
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
    if (pol._wGate === undefined || s.gate !== pol._wGate) { pol._wGate = s.gate; pol._wDir = 1; }
    const px = P.pos().x;
    if (s.hudS === 'red' && g.x - px < 45) {
      if (pol._wDir === 1 && px > g.x - 14) pol._wDir = -1;
      else if (pol._wDir === -1 && px < g.x - 38) pol._wDir = 1;
      P.drive({ x: pol._wDir === 1 ? g.x - 10 : g.x - 38, z: s.rowZ }, 2.7, -1);
      return;
    }
    P.drive(g, 13, -1);
  };

  pol.ch3_date = (c, o) => {
    o.pick = (dlg) => Math.min(0, ((dlg && dlg.ch) || []).length - 1);
    if (!mounted()) return;
    const s = c.st, b = P.beacons();
    P.drive((s.wps && s.wps[s.i]) || b[0] || P.pos(), 10, -1);
  };
})();