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
// ch1m4 redline5: stop at the white line on red. A GREEN light scores nothing — must stop at every light.
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
let stuck = 0, rev = 0, revS = false;
pol.redline5 = (c, o) => {
  if (!mounted()) return;
  const s = c.st, t = s.targets && s.targets[s.i]; if (!t) return;
  const p = P.pos();
  if (o.bad) {
    // Careless play: full throttle, no braking — crossing a red light at speed fails the mission.
    // On green we cross anyway, u-turn and cross again until a red comes around. Stuck -> reverse.
    if (Math.abs(p.s) < 0.6) stuck += 1 / 60; else stuck = 0;
    if (stuck > 1.5) { stuck = 0; rev = 1; revS = Math.random() < 0.5; }
    if (rev > 0) { rev -= 1 / 60; P.hold('ArrowUp', 0); P.hold('ArrowDown', 1); P.hold('ArrowLeft', revS); P.hold('ArrowRight', !revS); return; }
    const a = wrap(Math.atan2(t.x - p.x, t.z - p.z) - p.h);
    P.hold('ArrowUp', 1); P.hold('ArrowDown', 0); P.hold('ArrowLeft', a > 0.08); P.hold('ArrowRight', a < -0.08);
    return;
  }
  // Good play: slow to 2.5 m/s from 45m out (under the 5 m/s red-run speed), stop 7m short of the
  // line and hold still 0.8s — repeat at every light, green included.
  const D = Math.hypot(t.x - p.x, t.z - p.z);
  P.drive(t, D < 45 ? 2.5 : 9.5, 7);
};
})();
