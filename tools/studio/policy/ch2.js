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
pol.ch2_ghenhe = (c, o) => { window.O.pick = o.bad ? pickIdx('badIdx', 1) : pickIdx('okIdx', 0); };
pol.ch2_goat = (c, o) => { window.O.pick = o.bad ? pickIdx('worstIdx', 1) : pickIdx('okIdx', 0); };
})();