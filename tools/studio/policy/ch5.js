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
// ch5_dzo: hold Space until nearly out of breath, let go, repeat; arrows keep the glass at the mouth. bad = never lets go
let breathe = false;
pol.ch5_dzo = (c, o) => {
  const G = c.st.G; if (!G) return;
  if (G.phase !== 'uong') { P.hold('Space', !!o.bad); P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0); breathe = false; return; }
  if (G.breath > 0.82) breathe = true; else if (G.breath < 0.12) breathe = false;
  P.hold('Space', o.bad ? 1 : !breathe);
  P.hold('ArrowLeft', !o.bad && G.drift > 0.2); P.hold('ArrowRight', !o.bad && G.drift < -0.2);
};

// ch5_lao: same puff rhythm, plus the new wobble round — hold the arrow that
// counters the lean (bal>0 drifts right, ArrowLeft pushes it back) and Space is inert.
const lao = (c, o) => {
  if (riding()) { P.tapE(); return; }
  const s = c.st;
  if (o.bad) { P.tap('Space'); return; } // mash Space: drunk from early taps / tip-overs, fails
  if (s.round === 'can') {
    P.hold('ArrowLeft', s.bal > 0.05);
    P.hold('ArrowRight', s.bal < -0.05);
    return;
  }
  P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0);
  if (s.round === 'open') { P.tap('Space'); return; }
  const b = P.beacons()[0];
  if (b && dTo(b) > 3) P.drive(b, 3.2, 2);
};
pol.ch5_lao = lao;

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

// LOI #23: policy/ch9.js (loaded after this file on the QA base) wraps PILOT.uiTick as
// `(pick) => _uiTick(window.PICK || pick)`, and window.PICK answers 0 for any dialog whose
// choices lack .ok tags — ch5_home routes carry .route only, so EVERY "get home" question
// was forced to optsNow[0]: flaky (R3 FAILED on 'Tu lai ve', R4 won only because the
// shuffle put 'Goi xe om' first). Same defense as policy/ch8.js (LOI #17): wrap uiTick
// here, one layer below ch9's wrapper, so ch5_home dialogs get this policy's own o.pick
// (route === 'om', shuffle-proof). Other missions pass through untouched; with no ch9.js
// loaded this is a no-op (o.pick already reaches uiTick).
const _ui5 = P.uiTick;
P.uiTick = (pick) => {
  try {
    const c = window.__cur && window.__cur();
    const O = window.O;
    if (c && c.def && c.def.type === 'ch5_home' && O && typeof O.pick === 'function') {
      const u = P.ui();
      if (u && u.dlg && u.dlg.ch && u.dlg.ch.length) return _ui5.call(P, O.pick);
    }
  } catch (e) { /* fall through to the passed-in pick */ }
  return _ui5.call(P, pick);
};
})();