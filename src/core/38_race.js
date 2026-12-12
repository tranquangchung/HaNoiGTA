// 38_race.js — checkpoint racing mode: player + 3 AI scooter rivals, countdown
// 3-2-1-GO, 2 laps of the Hoan Kiem lake ring road, live rank/lap, prize money.
// createRace(ctx) -> race. ctx = {THREE, scene?, city, player, vehicleTypes, hud, audio}
// No top-level side effects; deterministic (seeded rng). Rivals are ghosts (no
// collisions). Circuit = the fleet's lake ellipse (37_scootfleet.js: AX = rx+28,
// AZ = rz+28); 10 checkpoints, cp[0] = start/finish line, race direction = fleet
// direction (angle increasing); cp[9] wraps back to cp[0] = one lap.

import { getLib } from '../world/35_chars.js';
import { buildScooter } from '../world/36_scooter.js';
import { LAYOUT, KIT, clamp, mulberry32 } from './00_const.js';

const N_CP = 10;            // checkpoints per lap
const CP_R = 14;            // trigger radius (m)
const LAPS = 2;
const TOTAL = 4;            // player + 3 rivals
const RIVAL_NAMES = ['Hùng', 'Lan', 'Tú'];
const RIVAL_COLORS = [0x1565c0, 0xf9a825, 0x6a1b9a];
const RIVAL_SPEED = 13;     // base target m/s
const TURN_MAX = 2.4;       // max heading change rad/s
const PRIZES = [500000, 200000, 80000, 0];
const DONE_HOLD = 15;       // s after finish before auto-cancel
const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';

export function createRace(ctx) {
  const THREE = ctx.THREE || null;
  const city = ctx.city || {};
  const rng = mulberry32(38038);

  function groundY(x, z, y0) {
    try {
      return (city && typeof city.groundY === 'function') ? city.groundY(x, z, y0) : 0; // DR13: forwards y (y-gate)
    } catch (e) { return 0; }
  }
  const pState = () => (ctx.player && ctx.player.state) ? ctx.player.state : null;
  function toast(vi, en, color) {
    try { if (ctx.hud && typeof ctx.hud.toast === 'function') ctx.hud.toast(vi, en, color); } catch (e) { /* hud */ }
  }
  function sfx(name) {
    try { if (ctx.audio && typeof ctx.audio[name] === 'function') ctx.audio[name](); } catch (e) { /* audio */ }
  }

  // ---- circuit: ellipse hugging the lake ring road (same orbit as the fleet) ----
  const L = LAYOUT.lake;
  const AX = L.rx + 28, AZ = L.rz + 28;
  const A0 = Math.PI / 2;                       // start/finish: south point
  const cps = [];
  for (let k = 0; k < N_CP; k++) {
    const a = A0 + (k / N_CP) * Math.PI * 2;    // direction = angle increasing
    const x = AX * Math.cos(a), z = AZ * Math.sin(a);
    cps.push({ x, z, r: CP_R, y: groundY(x, z) });
  }

  // ---- state (public contract) ----
  const state = {
    phase: 'idle', countdown: 0, lap: 1, laps: LAPS,
    pos: TOTAL, total: TOTAL, time: 0,
    cps, rivals: [], results: null,
  };
  let rivals = [];                              // live rival AI records
  let pProg = { x: cps[0].x, z: cps[0].z, cp: 0, lap: 1 };
  let cdLast = 4, doneT = 0;

  // ---- rival visuals: fleet scooter + CC0 rider (37_scootfleet pattern) ----
  let rivalGroup = null;
  function ensureGroup() {
    if (!THREE || !THREE.Group) return null;
    if (!rivalGroup) rivalGroup = new THREE.Group();
    const host = ctx.scene || city.group || null;
    if (host && !rivalGroup.parent) host.add(rivalGroup);
    return rivalGroup;
  }

  // seated char, hips level with the seat, hands toward the bars
  function addRider(g, tpl, hatColor) {
    const lib = getLib();
    if (!lib || !lib.count) return null;        // no charlib -> riderless rival
    const c = lib.spawn(tpl % lib.count, { pose: 'drive', hat: 'helmet', hatColor });
    c.group.updateMatrixWorld(true);
    const hips = c.group.getObjectByName('Hips');
    const seat = g.userData.seat;
    const hipsY = hips ? hips.getWorldPosition(new THREE.Vector3()).y : 0.9;
    // +0.24 forward + torso lean (fleet round-4: grips sit ~0.3 m past reach)
    c.group.position.set(0, seat.y - hipsY + 0.04, seat.z + 0.24);
    c.group.rotation.x = 0.15;
    c.group.updateMatrixWorld(true);
    g.add(c.group);
    aimArmsAtBars(g, c);
    return c;
  }

  // Frozen 'drive' clip + two-bone IK onto the grips (copied from the fleet:
  // the mixer rewrites bone quaternions every frame, so a build-time pose edit
  // would be erased; freeze the action + solve once = no per-frame cost)
  function aimArmsAtBars(g, c) {
    const bars = g.userData.bars;
    if (!bars) return;
    if (c.action) { c.update(0.3 * c.action.duration); c.action.paused = true; }
    g.updateMatrixWorld(true);
    const wpos = (o) => o.getWorldPosition(new THREE.Vector3());
    const rotWorld = (bone, from, to) => {
      bone.updateWorldMatrix(true, false);
      const Pw = bone.parent.getWorldQuaternion(new THREE.Quaternion());
      const rd = new THREE.Quaternion().setFromUnitVectors(from, to);
      bone.quaternion.premultiply(Pw.clone().invert().multiply(rd).multiply(Pw));
      bone.updateWorldMatrix(true, false);
    };
    for (const s of ['L', 'R']) {
      const ua = c.group.getObjectByName('UpperArm' + s);
      const la = c.group.getObjectByName('LowerArm' + s);
      const hd = c.group.getObjectByName('Hand' + s);
      if (!ua || !la || !hd) continue;
      const S = wpos(ua), E0 = wpos(la), H0 = wpos(hd);
      const T = g.localToWorld(new THREE.Vector3(s === 'L' ? -0.16 : 0.16, bars.y, bars.z + 0.02));
      const L1 = S.distanceTo(E0), L2 = E0.distanceTo(H0);
      const d = Math.min(Math.max(S.distanceTo(T), Math.abs(L1 - L2) + 1e-3), L1 + L2 - 1e-3);
      const dir = T.clone().sub(S).normalize();
      const pole = g.localToWorld(new THREE.Vector3(s === 'L' ? -0.8 : 0.8, -0.25, -0.75))
        .sub(g.getWorldPosition(new THREE.Vector3())).normalize();
      const perp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
      if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1).sub(dir.clone().multiplyScalar(dir.z));
      perp.normalize();
      const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(L1 * L1 - a * a, 0));
      const E = S.clone().addScaledVector(dir, a).addScaledVector(perp, h);
      rotWorld(ua, E0.clone().sub(S).normalize(), E.clone().sub(S).normalize());
      rotWorld(la, wpos(hd).sub(wpos(la)).normalize(), T.clone().sub(wpos(la)).normalize());
    }
    c.group.updateMatrixWorld(true);
  }

  // cheap stand-in rival (box body + 2 wheels + rider blob): visible, ~6 draws
  function cheapScooter(col) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 1.9),
      new THREE.MeshLambertMaterial({ color: col }));
    body.position.y = 0.75;
    const wm = new THREE.MeshLambertMaterial({ color: 0x22242a });
    const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 10), wm);
    w1.rotation.z = Math.PI / 2; w1.position.set(0, 0.34, 0.75);
    const w2 = w1.clone(); w2.position.z = -0.75;
    const rider = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshLambertMaterial({ color: KIT.skin }));
    rider.position.set(0, 1.5, -0.15);
    g.add(body, w1, w2, rider);
    g.scale.setScalar(1.4);
    return g;
  }

  let buildWarned = false;
  function makeRival(i, x, z, heading) {
    const col = RIVAL_COLORS[i % RIVAL_COLORS.length];
    const r = {
      name: RIVAL_NAMES[i % RIVAL_NAMES.length],
      x, z, y: groundY(x, z), heading, speed: 0,
      skill: 0.96 + rng() * 0.08,               // deterministic pace jitter
      lap: 1, cp: 0, g: null, wheels: [], rider: null,
    };
    try {
      const g = buildScooter(THREE, { color: col });
      g.position.set(x, r.y, z);
      g.rotation.y = heading;
      r.wheels = g.children.filter((o) => o.isGroup);
      try { r.rider = addRider(g, i, col); } catch (e) { r.rider = null; }
      r.g = g;
      const grp = ensureGroup();
      if (grp) grp.add(g);
      else throw new Error('no scene host for rival group');
    } catch (e) {
      // FIX race bug: a failed build used to leave the rival logic-only — an
      // invisible ghost with no console trace whatsoever ("the player sees no
      // opponents"). Fall back to a cheap visible scooter, and say so once.
      if (!buildWarned) {
        buildWarned = true;
        console.warn('[race] rival scooter build failed, using fallback mesh:',
          (e && e.message) || e);
      }
      try {
        const g = cheapScooter(col);
        g.position.set(x, r.y, z);
        g.rotation.y = heading;
        r.g = g;
        const grp = ensureGroup();
        if (grp) grp.add(g);
      } catch (e2) { r.g = null; }
    }
    if (r.g) r.g.userData.raceRival = true;   // tag: lets the headless test find rivals
    return r;
  }

  // ---- public: start the race (idle -> count) ----
  function start() {
    if (state.phase !== 'idle') return false;
    const ps = pState();
    if (!ps || ps.dead) return false;
    cancel();                                   // clear stale rivals (no-op idle)
    // start line cp[0], facing cp[1]; forward = (sin h, cos h) like 32_vehicles
    const s = cps[0], t1 = cps[1];
    const heading = Math.atan2(t1.x - s.x, t1.z - s.z);
    try {
      if (ps.vehicle && ctx.player.detachVehicle) ctx.player.detachVehicle();
      if (ctx.player.teleport) ctx.player.teleport(s.x, s.z, heading);
      if (ctx.vehicleTypes && typeof ctx.vehicleTypes.scooter === 'function' &&
          ctx.player.attachVehicle) {
        ctx.player.attachVehicle(ctx.vehicleTypes.scooter({ x: s.x, z: s.z, heading }));
      }
    } catch (e) { /* mount failed: race from the line on foot */ }
    // grid: 3 rivals ~4 m behind the line, lateral -1.5 / 0 / +1.5 m
    const fx = Math.sin(heading), fz = Math.cos(heading);   // forward
    const nx = -fz, nz = fx;                                // lateral
    rivals = [];
    for (let i = 0; i < 3; i++) {
      const lat = (i - 1) * 1.5;
      rivals.push(makeRival(i, s.x - fx * 4 + nx * lat, s.z - fz * 4 + nz * lat, heading));
    }
    state.rivals = rivals.map((r) => ({ x: r.x, z: r.z, name: r.name }));
    pProg = { x: s.x, z: s.z, cp: 0, lap: 1 };
    state.phase = 'count';
    state.countdown = 3;
    state.lap = 1; state.time = 0; state.results = null;
    cdLast = 4; doneT = 0;
    syncRank();
    toast('Đua xe hồ Hoàn Kiếm — 2 vòng!', 'Hoan Kiem race — 2 laps!', KIT.uiGold);
    return true;
  }

  // ---- public: cancel (any -> idle, rivals leave the scene) ----
  function cancel() {
    if (rivalGroup) {
      if (rivalGroup.parent) rivalGroup.parent.remove(rivalGroup);
      for (const c of rivalGroup.children.slice()) rivalGroup.remove(c);
    }
    rivals = [];
    pProg = { x: cps[0].x, z: cps[0].z, cp: 0, lap: 1 };
    state.phase = 'idle';
    state.rivals = [];
    state.results = null;
    state.countdown = 0;
    state.lap = 1;
    state.pos = TOTAL;
    state.time = 0;
    cdLast = 4; doneT = 0;
  }

  // ---- progress helpers ----
  const distNext = (x, z, cp) => {
    const t = cps[(cp + 1) % N_CP];
    return Math.hypot(x - t.x, z - t.z);
  };
  // advance cp when within r of the next one; true when the lap wrapped
  function hitCp(r) {
    const t = cps[(r.cp + 1) % N_CP];
    if (Math.hypot(r.x - t.x, r.z - t.z) < t.r) {
      r.cp = (r.cp + 1) % N_CP;
      return r.cp === 0;
    }
    return false;
  }

  function rankEntries() {
    const out = rivals.map((r) => ({ name: r.name, lap: r.lap, cp: r.cp, d: distNext(r.x, r.z, r.cp) }));
    out.push({ name: 'Bạn', lap: pProg.lap, cp: pProg.cp, d: distNext(pProg.x, pProg.z, pProg.cp), me: true });
    return out;
  }
  const byRank = (a, b) => (b.lap - a.lap) || (b.cp - a.cp) || (a.d - b.d);

  function syncRank() {
    const es = rankEntries().sort(byRank);
    const i = es.findIndex((e) => e.me);
    state.pos = i >= 0 ? i + 1 : TOTAL;
  }
  function syncRivals() {
    for (let i = 0; i < rivals.length && i < state.rivals.length; i++) {
      state.rivals[i].x = rivals[i].x;
      state.rivals[i].z = rivals[i].z;
    }
  }

  // ---- rival AI: chase the next cp, rubber-band vs the player ----
  function updateRivals(dt) {
    const pKey = pProg.lap * 1000 + pProg.cp;
    for (const r of rivals) {
      const t = cps[(r.cp + 1) % N_CP];
      const rKey = r.lap * 1000 + r.cp;
      const band = rKey < pKey ? 1.2 : rKey > pKey ? 0.85 : 1.0;
      const want = RIVAL_SPEED * band * r.skill;
      r.speed += clamp(want - r.speed, -9 * dt, 6 * dt);
      // lookahead steering: turn heading toward the target cp, max TURN_MAX
      const aim = Math.atan2(t.x - r.x, t.z - r.z);
      let dh = aim - r.heading;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      r.heading += clamp(dh, -TURN_MAX * dt, TURN_MAX * dt);
      r.x += Math.sin(r.heading) * r.speed * dt;
      r.z += Math.cos(r.heading) * r.speed * dt;
      if (hitCp(r)) r.lap++;                     // ghosts: no collisions
      if (!r.g) continue;
      r.y = groundY(r.x, r.z, r.y); // DR13: y-gate passes ghost height
      r.g.position.set(r.x, r.y, r.z);
      r.g.rotation.y = r.heading;
      const spin = (r.speed / 0.33) * dt;        // wheel radius, like the fleet
      for (const w of r.wheels) { const hub = w.children[0]; if (hub) hub.rotation.z -= spin; }
      if (r.rider && r.rider.update) r.rider.update(dt);
    }
  }

  // ---- player lap/finish logic ----
  function updatePlayerProgress() {
    const ps = pState();
    if (!ps) return;
    pProg.x = ps.x; pProg.z = ps.z;
    if (hitCp(pProg)) {                  // wrapped past start/finish
      pProg.lap++;
      if (pProg.lap > LAPS) { finish(); return; }
      state.lap = pProg.lap;
      toast('Vòng ' + pProg.lap + '/' + LAPS + '!', 'Lap ' + pProg.lap + '/' + LAPS + '!', KIT.uiGold);
    }
  }

  // ---- finish: standings, prize money, toast ----
  function finish() {
    state.phase = 'done';
    doneT = 0;
    const es = rankEntries().sort(byRank);
    const myPos = Math.max(1, es.findIndex((e) => e.me) + 1);
    state.results = es.map((e, i) => ({ name: e.name, pos: i + 1, money: PRIZES[i] || 0 }));
    state.pos = myPos;
    const prize = PRIZES[myPos - 1] || 0;
    const ps = pState();
    if (ps && typeof ps.money === 'number') ps.money += prize;
    const M = [
      ['VỀ NHẤT! +' + fmtVND(PRIZES[0]), 'You win! +' + fmtVND(PRIZES[0]), KIT.uiGold],
      ['VỀ NHÌ! +' + fmtVND(PRIZES[1]), 'Second place! +' + fmtVND(PRIZES[1]), KIT.uiGreen],
      ['VỀ BA! +' + fmtVND(PRIZES[2]), 'Third place! +' + fmtVND(PRIZES[2]), KIT.uiGreen],
      ['VỀ CUỐI — không tiền thưởng', 'Last place — no prize', KIT.uiRed],
    ];
    toast(M[myPos - 1][0], M[myPos - 1][1], M[myPos - 1][2]);
  }

  // ---- public: per-substep update ----
  function update(dt) {
    if (!(dt > 0) || state.phase === 'idle') return;
    if (state.phase === 'count') {
      state.countdown = Math.max(0, state.countdown - dt);
      const w = Math.ceil(state.countdown + 1e-9);
      if (w < cdLast) { cdLast = w; if (w >= 1) sfx('honk'); }
      if (state.countdown <= 0) {
        state.phase = 'race';
        state.time = 0;
        sfx('bell');
        toast('XUẤT PHÁ!', 'GO!', KIT.uiGreen);
      }
    } else if (state.phase === 'race') {
      state.time += dt;
    }
    if (state.phase === 'race' || state.phase === 'done') updateRivals(dt);
    if (state.phase === 'race') {
      updatePlayerProgress();
      if (state.phase === 'race') syncRank();   // finish() may have ended it
    }
    syncRivals();
    if (state.phase === 'done') {
      doneT += dt;
      if (doneT >= DONE_HOLD) cancel();
    }
  }

  return { state, start, cancel, update };
}