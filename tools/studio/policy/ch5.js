// Chapter 5: rhythm chug (ch5_dzo) / puff (ch5_lao), bet + lap of the Old Quarter (ch5_bet),
// the scripted dream-lottery (ch5_de, no fail branch) and getting home safe (ch5_home).
(() => {
const P = window.PILOT, pol = P.policy;
const riding = () => { const s = GH.player.state; return s.vehicle && !s.onFoot; };
const dTo = (pt) => { const p = P.pos(); return Math.hypot(pt.x - p.x, pt.z - p.z); };
const curSt = () => ((window.__cur() || {}).st) || {};

const rhythm = (c, o) => {
  if (riding()) { P.tapE(); return; } // on the scooter Space is the brake — dismount first
  const s = c.st;
  if (o.bad) { P.tap('Space'); return; } // careless: mash Space — every early press adds drunk, fail at 100%
  if (s.round === 'open') { P.tap('Space'); return; } // tap exactly on the "DZO!"/"RIT!" cue
  const b = P.beacons()[0];
  if (b && dTo(b) > 3) P.drive(b, 3.2, 2); // walk to the table (taps count from anywhere, but play it straight)
};
pol.ch5_dzo = rhythm;
pol.ch5_lao = rhythm;

pol.ch5_de = () => {}; // scripted dream sequence: no fail branch exists — let the dialogs run

pol.ch5_bet = (c, o) => {
  if (o.bad) return; // careless: rival shirt on, stand still — the 150s lap timer runs out = fail
  const s = c.st;
  if (!riding()) { P.mount(); return; } // walk to the parked scooter during ask/match, before the lap timer starts
  if (s.phase !== 'lap') return; // ask/match: the dialogs advance themselves, nothing to do
  const cp = s.cps && s.cps[s.cp]; if (!cp) return;
  P.drive(cp, 13, 8); // checkpoint radius is 15m — ride through it, no need to stop
};

pol.ch5_home = (c, o) => {
  window.O.pick = () => {
    const s = curSt(), opts = s.optsNow || [];
    const i = opts.findIndex((x) => x && x.route === (o.bad ? 'walk' : 'om'));
    return i >= 0 ? i : 0;
  };
  // careless: pick the walk route and never take a step — the 360s walk timer runs out = fail.
  // (NOT 'om': the driver spawns within boarding range of the start, so stalling there wins by accident.)
  if (o.bad) return;
  const s = c.st;
  if (s.phase === 'om') { // walk to the xe-om driver (boards within 7m), then the ride is automatic
    const b = P.beacons()[0];
    if (b && dTo(b) > 2) P.drive(b, 3.2, 2);
  }
  // ride: driver takes 9s and drops you home; home: arrival dialogs advance themselves
};
})();