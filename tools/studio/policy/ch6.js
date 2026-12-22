// Chapter 6: first live stream (ch6_live), solo deliveries (ch6_ship), the parcel chase
// (ch6_bom), internet-café faker (ch6_faker) and carrying the team (ch6_team).
(() => {
const P = window.PILOT, pol = P.policy;
const riding = () => { const s = GH.player.state; return s.vehicle && !s.onFoot; };
const curSt = () => ((window.__cur() || {}).st) || {};

pol.ch6_live = (c, o) => {
  if (riding()) { P.tapE(); return; } // on the scooter the stream makes no progress at all
  // good play replies with poolNow[0] (+5 viewers); careless play replies with poolNow[2] (-8)
  window.O.pick = () => {
    const s = curSt(), opts = s.optsNow || [], pool = s.poolNow || [];
    const i = opts.indexOf(pool[o.bad ? 2 : 0]);
    return i >= 0 ? i : 0;
  };
};

pol.ch6_ship = (c, o) => {
  if (o.bad) return; // careless: don't move — the 480s delivery timer runs out = fail
  if (!riding()) { P.mount(); return; } // deliveries need the scooter
  const b = P.beacons()[0]; if (!b) return;
  P.drive(b, 13, 6); // drop radius is 12m — ride through it; the beacon re-routes itself once per stop
};

pol.ch6_bom = (c, o) => {
  if (o.bad) return; // careless: don't move — the 300s timer runs out = fail
  if (!riding()) { P.mount(); return; } // asking witnesses and picking clues works from the scooter too
  const b = P.beacons()[0]; if (!b) return;
  const s = c.st;
  if (s.phase === 'duoi') P.drive(b, 13, 4); // catch her within 7m while riding (she moves 2.4 m/s)
  else P.drive(b, 6, 3); // ask within 6m of a witness, clue within 10m
};

pol.ch6_faker = (c, o) => {
  if (o.bad) return; // careless: don't move — mom arrives in 90s = fail
  const s = c.st, d = s.desks && s.desks[s.bro]; if (!d) return;
  const D = Math.hypot(d.x - P.pos().x, d.z - P.pos().z);
  // the café is a few hundred metres from the shop: ride there, then walk the last metres —
  // the desk check is a 4.5m proximity check and mom arrives in 90s
  if (riding()) { if (D > 8) P.drive(d, 13, 6); else P.tapE(); return; }
  if (D > 8) { P.mount(); return; } // on foot and far: the scooter waits at the shop — ride it there
  P.drive(d, 4, 3); // on foot and close: walk the desk check (4.5m radius)
};

pol.ch6_team = (c, o) => {
  if (riding()) { P.tapE(); return; } // on the scooter Space is the brake — dismount first
  const s = c.st;
  if (o.bad) { P.tap('Space'); return; } // careless: mash Space — every round counts as "too early", zero kills
  if (s.phase === 'open') P.tap('Space'); // tap exactly on the "GANK!" cue (0.32s window = 19 sim steps)
};

// LOI #22: policy/ch9.js (loaded after this file on the QA base) wraps PILOT.uiTick as
// `(pick) => _uiTick(window.PICK || pick)`, and window.PICK answers 0 for any dialog whose
// choices lack .ok tags — ch6_live comments carry .vi only, so EVERY live question was
// forced to option 1 (R1-R5: 32/32 picks ">>1", viewers drifting down, live dying; the
// ch6_live pick above never even reached uiTick). Same defense as policy/ch8.js (LOI #17):
// wrap uiTick here, one layer below ch9's wrapper, so for ch6_live with an open choice
// dialog the original uiTick gets this policy's own o.pick (poolNow[0] = the good line,
// shuffle-proof). Other missions pass through untouched; with no ch9.js loaded this is a
// no-op (o.pick already reaches uiTick).
const _ui6 = P.uiTick;
P.uiTick = (pick) => {
  try {
    const c = window.__cur && window.__cur();
    const O = window.O;
    if (c && c.def && c.def.type === 'ch6_live' && O && typeof O.pick === 'function') {
      const u = P.ui();
      if (u && u.dlg && u.dlg.ch && u.dlg.ch.length) return _ui6.call(P, O.pick);
    }
  } catch (e) { /* fall through to the passed-in pick */ }
  return _ui6.call(P, pick);
};
})();