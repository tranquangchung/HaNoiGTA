// 70_demo.js — scripted 30 s autopilot drive for gameplay.mp4 (?demo=1).
// Heading convention: heading h => forward = (sin h, 0, cos h).
// Phases teleport to a route start (video-cut style), then waypoint-follow.
import { LAYOUT, clamp, angLerp } from './00_const.js';

const L = LAYOUT;

function ring(cx, cz, rx, rz, n) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cz + Math.sin(a) * rz]);
  }
  return pts;
}

function buildRoutes() {
  const s = L.oqStreet;
  const gx = (k) => L.oq.x0 + s * k;   // N-S street centres (city lattice 320+62k)
  const gz = (k) => L.oq.z1 - s * k;   // E-W street centres (city lattice -60-62k)
  return {
    // Old Quarter: zig-zag along the tube-house street lattice
    oq: [
      [gx(2), gz(1)], [gx(8), gz(1)], [gx(8), gz(3)],
      [gx(1), gz(3)], [gx(1), gz(5)], [gx(7), gz(5)], [gx(7), gz(7)], [gx(3), gz(7)],
    ],
    // Hoan Kiem lake loop (ring road just outside the shore)
    lake: ring(L.lake.x, L.lake.z, L.lake.rx + 42, L.lake.rz + 42, 10),
    // Long Bien: approach from east shore, cross the truss, return
    lb: [
      [880, -140], [L.longBien.x0 + 30, L.longBien.z], [L.longBien.x1 - 40, L.longBien.z],
      [L.longBien.x1 - 40, L.longBien.z + 26], [L.longBien.x0 + 30, L.longBien.z + 26],
      [880, -140],
    ],
    // Train Street dash: straight down the strip
    ts: [[L.trainSt.x, L.trainSt.z0 + 20], [L.trainSt.x, L.trainSt.z1 - 20]],
    // Police tease: circle Ba Dinh square at speed
    chase: ring(L.baDinh.x, L.baDinh.z, 150, 150, 8),
  };
}

const PHASES = [
  { t0: 0, t1: 6, route: 'oq' },
  { t0: 6, t1: 13, route: 'lake' },
  { t0: 13, t1: 19, route: 'lb' },
  { t0: 19, t1: 25, route: 'ts' },
  { t0: 25, t1: 30, route: 'chase', heat: 2 },
];

export function createDemo(ctx) {
  let routes = null, t = 0, phase = -1, wp = 0;

  function reset() {
    routes = buildRoutes();
    t = 0; phase = -1; wp = 0;
  }
  reset();

  function enterPhase(i) {
    const r = routes[PHASES[i].route];
    const p = ctx.player;
    if (!p) return;
    const [x, z] = r[0];
    const [nx, nz] = r[1] || r[0];
    p.teleport(x, z, Math.atan2(nx - x, nz - z));
    wp = 1 % r.length;
    if (PHASES[i].heat && ctx.police) ctx.police.setHeat(PHASES[i].heat);
    if (!PHASES[i].heat && ctx.police) ctx.police.setHeat(0);
  }

  function update(h, player, ctx2) {
    if (!player || !ctx2.state.started) return;
    t += h;
    // phase select
    let ph = 0;
    for (let i = 0; i < PHASES.length; i++) if (t >= PHASES[i].t0) ph = i;
    if (t >= PHASES[PHASES.length - 1].t1) { t = PHASES[0].t0; ph = 0; }
    if (ph !== phase) { phase = ph; enterPhase(phase); }

    const r = routes[PHASES[phase].route];
    const st = player.state;
    const [tx, tz] = r[wp];
    const dx = tx - st.x, dz = tz - st.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 16) { wp = (wp + 1) % r.length; return; }
    const want = Math.atan2(dx, dz);
    let d = (want - st.heading) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    const steer = clamp(d * 1.8, -1, 1);
    // slow for sharp corners, full throttle otherwise
    const sharp = Math.abs(d);
    const throttle = sharp > 1.1 ? 0.25 : sharp > 0.6 ? 0.6 : 1;
    const brake = sharp > 1.5 && st.speed > 12 ? 1 : 0;
    if (player.autopilot) player.autopilot.set({ throttle, steer, brake });
  }

  return { update, reset, setRoutes(r) { routes = r; }, get t() { return t; } };
}