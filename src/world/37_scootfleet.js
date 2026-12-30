// 37_scootfleet.js — round 4 §2: near-detail scooters (36_scooter.js) with REAL
// CC0 riders (35_chars.js, pose 'drive' + helmet) circling the Hoan Kiem ring
// road plus a parked row by the Thê Húc approach. Far traffic keeps its
// instanced silhouettes; this fleet is what the camera sees up close.
import { getLib } from './35_chars.js';
import { buildScooter, upgradeScooter } from './36_scooter.js';
import { LAYOUT, mulberry32 } from '../core/00_const.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// perf/drawcalls: a buildScooter() is ~28 small meshes (each spoke, tube and
// panel its own draw, often with its own identical-looking material). Fleet
// scooters never get repainted, so merge each parent's direct static mesh
// children by material look (type/colour/emissive/opacity) into one mesh per
// look, in the parent's local frame. Wheel hubs stay their own groups (they
// spin), their tyre/hub/spokes merge inside. ~39 -> ~14 draws per scooter.
// (Not done in buildScooter itself: the player's scooter is repainted by the
// garage addon per part.)
function mergeStatic(THREE, parent) {
  for (const c of parent.children) if (c.isGroup) mergeStatic(THREE, c);
  const buckets = new Map();
  for (const c of parent.children) {
    if (!c.isMesh || c.isSkinnedMesh || c.isInstancedMesh || c.children.length || Array.isArray(c.material)) continue;
    const m = c.material;
    const k = m.type + '|' + (m.color ? m.color.getHex() : '') + '|' + (m.emissive ? m.emissive.getHex() : '') + '|' +
      (m.emissiveIntensity || 0) + '|' + m.opacity + '|' + m.transparent + '|' + m.side;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(c);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const gs = [];
    for (const c of list) {
      c.updateMatrix();
      let g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
      for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
      g.clearGroups();
      g.applyMatrix4(c.matrix);
      gs.push(g);
    }
    const merged = mergeGeometries(gs, false);
    for (const g of gs) g.dispose();
    if (!merged) continue;
    const m = new THREE.Mesh(merged, list[0].material);
    m.castShadow = list.some((c) => c.castShadow);
    m.receiveShadow = list.some((c) => c.receiveShadow);
    for (const c of list) { parent.remove(c); c.geometry.dispose(); }
    parent.add(m);
  }
}

// Rider arms: see aimArmsAtBars below (frozen clip + two-bone IK onto grips).
// UAL 'Driving_Loop' is a CAR clip: arms horizontal as if on a steering
// wheel, which reads as "holding a tray" on a scooter (round-4 review).
// The mixer re-writes bone quaternions every frame, so a build-time pose
// edit is erased; instead freeze the clip at a fixed time (action.paused)
// and solve the arms ONCE with analytic two-bone IK so each hand lands
// exactly on its bar grip. A frozen pose needs no per-frame re-aim.
function aimArmsAtBars(THREE, g, c) {
  const bars = g.userData.bars;
  if (!bars) return;
      // AnimationAction has .time but NO .duration — 0.3*action.duration
  // was NaN, poisoning mixer time (same fix as biker.js code155 r2)
  if (c.action) { c.update(0.3 * c.action.getClip().duration); c.action.paused = true; }
  g.updateMatrixWorld(true);
  const wpos = (o) => o.getWorldPosition(new THREE.Vector3());
  // rotate a bone in its parent frame so its world aim maps from -> to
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
    // the rig faces +z, so its LEFT arm is at +x: take the side from the shoulder
    // itself (fixed signs sent each hand to the far grip = crossed arms)
    const side = g.worldToLocal(S.clone()).x >= 0 ? 1 : -1;
    const T = g.localToWorld(new THREE.Vector3(
      side * 0.16, bars.y, bars.z + 0.02));
    const L1 = S.distanceTo(E0), L2 = E0.distanceTo(H0);
    const d = Math.min(Math.max(S.distanceTo(T), Math.abs(L1 - L2) + 1e-3),
      L1 + L2 - 1e-3);
    const dir = T.clone().sub(S).normalize();
    // elbow pole: out to the side and slightly back so elbows read natural
    const pole = g.localToWorld(new THREE.Vector3(
      side * 0.8, -0.25, -0.75))
      .sub(g.getWorldPosition(new THREE.Vector3())).normalize();
    const perp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
    if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1).sub(dir.clone().multiplyScalar(dir.z));
    perp.normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(L1 * L1 - a * a, 0));
    const E = S.clone().addScaledVector(dir, a).addScaledVector(perp, h);
    rotWorld(ua, E0.clone().sub(S).normalize(), E.clone().sub(S).normalize());
    rotWorld(la, wpos(hd).sub(wpos(la)).normalize(), T.clone().sub(wpos(la)).normalize());
    c.group.userData.aimErr = +wpos(hd).distanceTo(T).toFixed(3);
  }
  c.group.updateMatrixWorld(true);
}

// seat a spawned rider on g's current seat/bars (code108: called again after
// a GLB shape swap moves seat/bars to the new bike)
function seatRider(THREE, g, c) {
  // code108 L2: freeze the clip FIRST — the mixer rewrites bone positions, so
  // measuring Hips before c.update() put the rider floating above the saddle.
  if (c.action) { c.update(0.3 * c.action.getClip().duration); c.action.paused = true; }
  c.group.updateMatrixWorld(true);
  const hips = c.group.getObjectByName('Hips');
  const seat = g.userData.seat;
  const hipsY = hips ? hips.getWorldPosition(new THREE.Vector3()).y : 0.9;
  // +0.24 forward + 8.6 deg torso lean: the grips sit ~0.3 m beyond the
  // template arm reach at seat.z+0.18 (round-4 IK residual probe max 0.33)
  c.group.position.set(0, seat.y - hipsY + 0.02, seat.z + 0.24);
  c.group.rotation.x = 0.15;
  c.group.updateMatrixWorld(true);
  aimArmsAtBars(THREE, g, c);
}

// one bike with a real rider in the saddle, hands on the bar (race rivals in the story)
export function buildBiker(THREE, o) {
  const lib = getLib();
  if (!lib) return null;
  const g = buildScooter(THREE, { color: o.color });
  const c = lib.spawn(o.tpl || 0, { pose: 'drive', hat: 'helmet', hatColor: o.color, palette: lib.randomColors(Math.random, { shirt: o.shirt }) });
  c.group.traverse((q) => { if (q.isSkinnedMesh) q.frustumCulled = false; });
  g.add(c.group);
  seatRider(THREE, g, c);
  return g;
}

const SCOOT_COLORS = [0xc0392b, 0x1565c0, 0x2e7d32, 0xf9a825, 0x6a1b9a, 0x37474f];

export function buildScootFleet(THREE, opts = {}) {
  const lib = opts.lib || getLib();
  const rng = mulberry32(opts.seed || 41);
  const group = new THREE.Group();
  const movers = [], parked = [];
  const NC = lib ? lib.count : 1;   // template count (0 -> fleet builds riderless)

  // rider: seated char, hips level with the seat, hands toward the bars
  function addRider(g, tpl) {
    if (!lib) return null;
    const c = lib.spawn(tpl, {
      pose: 'drive', hat: 'helmet',
      hatColor: SCOOT_COLORS[(rng() * SCOOT_COLORS.length) | 0],
    });
    g.add(c.group);
    c.group.userData.bikeRider = true;   // survives a code108 GLB shape swap
    seatRider(THREE, g, c);
    return c;
  }

  // code108 kind mix: mostly xe số (wave/dau), some ga (air), few Cub,
  // very few Vespa. Road LOD '_r' (<=900 tris each, ~14 draws -> ~4).
  const KIND_MOVE = ['wave', 'wave', 'dau', 'air', 'wave', 'dau', 'air', 'cub'];
  // code119 VIEC#2: 'vespa' lite model failed close-up inspection (single-colour
  // plastic, body-coloured wheels) -> replaced by passing 'dau'.
  const KIND_PARK = ['air', 'wave', 'dau', 'wave', 'cub', 'air'];

  function makeScooter(x, z, yaw, moving, tpl, kind, a0) {
    const col = SCOOT_COLORS[(rng() * SCOOT_COLORS.length) | 0];
    const g = buildScooter(THREE, { color: col });
    mergeStatic(THREE, g);
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const wheels = g.children.filter((o) => o.isGroup);
    const rider = addRider(g, tpl);
    group.add(g);
      // v.a is the orbit angle update() drives — start each mover at
    // ITS spawn angle, or all 8 share a=0 and pile up at one point of the ring
    const v = { g, wheels, rider, a: a0 || 0, speed: moving ? 7.5 + rng() * 3 : 0 };
    (moving ? movers : parked).push(v);
    // code108 L2: lod '' — the '_r' decimated GLBs render as torn shards /
    // slabs at close range (round-2 screenshots); the full mesh is the only
    // kind that reads as a bike. Templates stay shared across the 14 bikes.
    // loaded on first approach (see cull), so opening the game downloads nothing more
    v.upgrade = () => upgradeScooter(THREE, g, kind || 'wave', {
      color: col, lod: '',
      onSwap: (gg) => {
        v.wheels = gg.userData.wheels || [];
        if (v.rider) seatRider(THREE, gg, v.rider);
      },
    });
    return v;
  }

  // circling movers on an ellipse hugging the lake ring road (promenade outer
  // edge is rx+18.5 / rz+18.5; +28 keeps the orbit on the road, not in blocks)
  const L = LAYOUT.lake;
  const AX = L.rx + 28, AZ = L.rz + 28;
  const N_MOVE = 8;
  for (let i = 0; i < N_MOVE; i++) {
    const a = (i / N_MOVE) * Math.PI * 2;
    const x = AX * Math.cos(a), z = AZ * Math.sin(a);
    // tangent heading (forward = +Z of the scooter)
    const tx = -AX * Math.sin(a), tz = AZ * Math.cos(a);
    makeScooter(x, z, Math.atan2(tx, tz), true, (i * 3) % NC, KIND_MOVE[i % KIND_MOVE.length], a);
  }
  // parked row on the promenade sidewalk just SOUTH of the Thê Húc causeway
  // landing (252,-20): promenade centreline ~x 258.8 at z -21, width 8.5, so
  // x 257 keeps the row on the walk, clear of the causeway colliders (x<=243)
  // and of the lamp at (257.8,-40.8) / bench at (247.5,-58). Facing -Z along
  // the promenade tangent.
  for (let i = 0; i < 4; i++) {   // four: a fifth and sixth stood inside the Pen Tower base (z -32)
    makeScooter(257.0, -21 - i * 2.4, Math.PI + 0.1, false, (i * 5 + 1) % NC, KIND_PARK[i % KIND_PARK.length]);
  }

  // distance cull (perf/drawcalls): beyond ~120 m a fleet scooter + rider is
  // a few pixels (the instanced traffic silhouettes cover the far view) but
  // still cost ~25 draws in each pass. Hysteresis 115/125 m; camPos optional.
  let introSeen = false, simT = 0;   // code119 VIEC#7 intro gate (see cull)
  function cull(v, camPos) {
    if (!camPos) return;
    const dx = v.g.position.x - camPos.x, dz = v.g.position.z - camPos.z;
    const d2 = dx * dx + dz * dz;
    if (v.upgrade && d2 < 115 * 115) {
      // code119 VIEC#7: the intro cinematic flies the camera past movers, so a
      // pure distance gate downloaded air/dau GLBs while the game "opened".
      // Hold fleet swaps until the story leaves the intro phase; Minh's own
      // wave.glb is the only model on the opening network log.
      const gh = window.GH;
      const ph = (gh && gh.story && gh.story.debug) ? gh.story.debug.info().phase : null;
      if (ph === 'intro') introSeen = true;
      // hold until the intro has actually played (or 2 min safety valve, in
      // case a skip path never reports the intro phase)
      if ((introSeen && ph !== 'intro') || simT > 120) { v.upgrade(); v.upgrade = null; }
    }
    if (v.g.visible && d2 > 125 * 125) v.g.visible = false;
    else if (!v.g.visible && d2 < 115 * 115) v.g.visible = true;
  }
  function update(dt, camPos) {
    simT += dt;
    for (const v of parked) cull(v, camPos);
    for (const v of movers) {
      cull(v, camPos);
      v.a += (v.speed / ((AX + AZ) / 2)) * dt;
      const x = AX * Math.cos(v.a), z = AZ * Math.sin(v.a);
      const tx = -AX * Math.sin(v.a), tz = AZ * Math.cos(v.a);
      v.g.position.set(x, 0, z);
      v.g.rotation.y = Math.atan2(tx, tz);
      const spin = (v.speed / (v.g.userData.wheelR || 0.33)) * dt;
      for (const w of v.wheels) {
        if (w.userData && w.userData.bikeWheel) w.rotation.x -= spin;   // GLB wheel node
        else {
          const hub = w.children[0];
          if (hub) hub.rotation.z -= spin;
        }
      }
      if (v.rider && v.g.visible) v.rider.update(dt);   // action paused: mixer holds frozen pose
    }
    for (const v of parked) if (v.rider && v.g.visible) v.rider.update(dt);
  }

  return { group, update, movers: movers.length, parked: parked.length };
}