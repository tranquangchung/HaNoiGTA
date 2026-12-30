// How a competent player rides the chapter 1 missions. Return without driving = wait.
(() => {
const P = window.PILOT, pol = P.policy;
const mounted = () => { const s = GH.player.state; if (s.vehicle && !s.onFoot) return true; P.mount(); return false; };
pol.taxi_map = (c) => { if (!mounted()) return; const s = c.st; P.drive(s.pickPhase ? s.pick : (!s.final && s.waypoint) || s.dest, 11, 2); };
pol.taxi_chain5 = (c, o) => {
  if (!mounted()) return; const s = c.st, q = (c.def.quirks[s.idx] || {}).key, p = c.def.params, b = P.beacons()[0]; if (!b) return;
  const riding = s.stage !== 'pickup';
  const v = o.bad || !riding ? 13 : q === 'sick' ? p.slowCap - 1.5 : q === 'chatty' ? (p.steadyMin + p.steadyMax) / 2 : 15;
  P.drive(b, v, 2);
};
pol.ch3_flood = (c, o) => { if (!mounted()) return; P.drive(c.st.end, o.bad ? 14 : 5, 2); };
// ch1m4 kéo co: tap ← → on the drum beat (once per beat — the core ignores repeats in one window),
// hold ↓ while the other side shouts "Hò dô!". o.bad = mash keys -> slip -> lose the round.
let kcLast = 0;
pol.ch1_keoco = (c, o) => {
  const kc = c.st && c.st.kc, G = kc && kc.G; if (!G) return;
  if (G.phase !== 'pull') { P.relAll(); return; }
  if (o.bad) {
    if (G.t - kcLast > 0.05) { kcLast = G.t; P.tap(Math.random() < 0.5 ? 'ArrowLeft' : 'ArrowRight'); }
    return;
  }
  P.hold('ArrowDown', !!G.shout.on);
  if (G.beatT - G.t <= 0.05) P.tap(G.want === 'L' ? 'ArrowLeft' : 'ArrowRight');
};
})();
