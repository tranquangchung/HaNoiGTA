// Chapter 2: holding plastic chairs (ch2_ghenhe) and the GOAT debate (ch2_goat).
// Both are dialog-pick missions: the policy only sets which choice index the pilot taps.
// Good play picks the option flagged ok on st; careless play picks the worst one.
(() => {
const pol = window.PILOT.policy;
const curSt = () => ((window.__cur() || {}).st) || {};
const pickIdx = (field, fallback) => () => {
  const s = curSt();
  return s[field] != null ? s[field] : fallback;
};
const mounted = () => { const s = GH.player.state; if (s.vehicle && !s.onFoot) return true; window.PILOT.mount(); return false; };
pol.ch2_ghenhe = (c, o) => { window.O.pick = o.bad ? pickIdx('badIdx', 1) : pickIdx('okIdx', 0); };
pol.ch2_goat = (c, o) => { window.O.pick = o.bad ? pickIdx('worstIdx', 1) : pickIdx('okIdx', 0); };
// code133: m10 cãi nhau trên xe — ride to the shop beacon (default policy) and
// pick the peacemaker line (ok) or, on purpose, the worst one (bad)
pol.ch2_hoplop = (c, o) => {
  window.O.pick = o.bad ? pickIdx('worstIdx', 1) : pickIdx('okIdx', 0);
  window.PILOT.policy._(c, o);
};
// code133: m8 — good play rides the default policy (stops at each row, hold ticks);
// bad play never moves: the 90s timer runs out = fail with the mission's own reason.
pol.ch2_tratttu = (c, o) => {
  const P = window.PILOT;
  if (!mounted()) return;
  if (o.bad) { P.relAll(); return; }
  P.policy._(c, o);
};
})();