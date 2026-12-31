// 30_player.js — third-person player: original courier character, procedural
// walk/run/jump, spring orbit camera, on-foot collision, enter/exit vehicles,
// autopilot hook for demo mode.
import { KIT, TUN, LAYOUT, clamp, lerp, damp, angLerp } from './00_const.js';
import { setVehicleWorld, setKnockables, vehiclesNear, createKnockables, collideCircle, applyImpact, collideVehicleBodies, liveVehicles } from './32_vehicles.js';
import { getLib } from '../world/35_chars.js';

const EMPTY_INPUT = { f: 0, b: 0, left: 0, right: 0, run: 0, brake: 0, jump: 0,
  enter: 0, mouseDx: 0, mouseDy: 0 };

// swap-in for quaternion._onChangeCallback around quaternion-driven writes:
// silences three.js's automatic rotation.x/y/z re-derivation (see main.js irp)
const NO_SYNC = () => {};

function angDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ---- original character: "Minh", young food courier -----------------------
// Helmet slung on the back (not worn), red scarf, gold delivery backpack.
// Rig: hips -> torso -> (head, armL/R); legs hang from hips. Faces +z.
function buildCharacter(THREE) {
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const mShirt = lam(KIT.shirt[1]), mPants = lam(KIT.denim), mSkin = lam(KIT.skin);
  const mHair = lam(KIT.hair), mShoe = lam(KIT.steelDark), mScarf = lam(KIT.uiRed);
  const mPack = lam(KIT.uiGold), mHelmet = lam(KIT.line), mStripe = lam(KIT.uiRed);
  const mEye = lam(0x201612), mBag = lam(KIT.shutter);
  const B = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

  const rig = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  rig.add(hips);

  const torso = new THREE.Group();
  hips.add(torso);
  const chest = B(0.34, 0.50, 0.22, mShirt); chest.position.y = 0.27; torso.add(chest);
  const shoulders = B(0.40, 0.12, 0.24, mShirt); shoulders.position.y = 0.50; torso.add(shoulders);
  const belt = B(0.35, 0.08, 0.23, mPants); belt.position.y = 0.02; torso.add(belt);

  const headG = new THREE.Group(); headG.position.y = 0.60; torso.add(headG);
  const neck = B(0.10, 0.08, 0.10, mSkin); neck.position.y = 0.02; headG.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), mSkin);
  head.position.y = 0.15; head.scale.set(0.92, 1.05, 0.98); headG.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mHair);
  hair.position.y = 0.165; hair.scale.set(0.95, 1.0, 1.0); headG.add(hair);
  const fringe = B(0.16, 0.03, 0.05, mHair); fringe.position.set(0, 0.21, 0.09); headG.add(fringe);
  const eyeL = B(0.025, 0.035, 0.02, mEye); eyeL.position.set(0.045, 0.15, 0.105); headG.add(eyeL);
  const eyeR = B(0.025, 0.035, 0.02, mEye); eyeR.position.set(-0.045, 0.15, 0.105); headG.add(eyeR);

  // delivery backpack + helmet slung on the back
  const pack = B(0.26, 0.30, 0.13, mPack); pack.position.set(0, 0.30, -0.19); torso.add(pack);
  const packFlap = B(0.27, 0.10, 0.14, mBag); packFlap.position.set(0, 0.40, -0.19); torso.add(packFlap);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), mHelmet);
  // helmet hooked on the pack's left side (courier carry); keeps the neck
  // area free so the scarf trail never tangles in it
  helmet.position.set(-0.20, 0.30, -0.26); helmet.scale.set(1, 0.82, 1); torso.add(helmet);
  const hStripe = B(0.05, 0.20, 0.26, mStripe); hStripe.position.set(-0.20, 0.31, -0.26); torso.add(hStripe);

  // worn on the head while riding (rider helmet must read in close-ups);
  // slung on the pack when on foot
  function wearHelmet() {
    helmet.position.set(0, 0.83, 0.01);          // torso-local: headG(0.60) + 0.23
    helmet.scale.set(1.12, 0.78, 1.1);
    hStripe.position.set(0, 0.835, 0.01);
  }
  function carryHelmet() {
    helmet.position.set(-0.20, 0.30, -0.26);
    helmet.scale.set(1, 0.82, 1);
    hStripe.position.set(-0.20, 0.31, -0.26);
  }

  // scarf: neck ring + 3 trailing segments (simulated in update)
  const scarfRing = B(0.16, 0.07, 0.16, mScarf); scarfRing.position.y = 0.56; torso.add(scarfRing);
  const scarfSegs = [];
  for (let i = 0; i < 3; i++) {
    const s = B(0.11 - i * 0.02, 0.05, 0.16, mScarf);
    s.position.set(0, 0.48 - i * 0.05, -0.16 - i * 0.09);
    torso.add(s);
    scarfSegs.push({ mesh: s, px: 0, py: 0.48 - i * 0.05, pz: -0.16 - i * 0.09 });
  }

  function makeArm(side) {
    const sh = new THREE.Group(); sh.position.set(0.21 * side, 0.47, 0); torso.add(sh);
    const up = B(0.09, 0.28, 0.09, mShirt); up.position.y = -0.14; sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.28; sh.add(el);
    const fo = B(0.08, 0.26, 0.08, mSkin); fo.position.y = -0.13; el.add(fo);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mSkin);
    hand.position.y = -0.28; el.add(hand);
    return { sh, el, hand };   // hand ref for rider arm IK (batch 2026-12-09)
  }
  function makeLeg(side) {
    const hip = new THREE.Group(); hip.position.set(0.10 * side, 0, 0); hips.add(hip);
    const th = B(0.12, 0.40, 0.12, mPants); th.position.y = -0.20; hip.add(th);
    const kn = new THREE.Group(); kn.position.y = -0.40; hip.add(kn);
    const sn = B(0.10, 0.38, 0.10, mPants); sn.position.y = -0.19; kn.add(sn);
    const ft = B(0.10, 0.07, 0.24, mShoe); ft.position.set(0, -0.40, 0.06); kn.add(ft);
    return { hip, kn };
  }
  const armL = makeArm(1), armR = makeArm(-1);
  const legL = makeLeg(1), legR = makeLeg(-1);

  return { rig, hips, torso, headG, armL, armR, legL, legR, scarfSegs, mScarf,
           helmet, hStripe, wearHelmet, carryHelmet };
}

// Procedural pose: walk/run cycle from `phase`, run blend, jump tuck, idle breath.
function poseCharacter(ch, o) {
  // o = { phase, amp, runF, air, breath, t, rider }
  const { phase, amp, runF, air, t } = o;
  if (o.rider) {
    ch.legL.hip.rotation.x = -1.15; ch.legR.hip.rotation.x = -1.15;
    ch.legL.kn.rotation.x = 1.25; ch.legR.kn.rotation.x = 1.25;
    ch.armL.sh.rotation.x = -0.95; ch.armR.sh.rotation.x = -0.95;
    ch.armL.el.rotation.x = -0.25; ch.armR.el.rotation.x = -0.25;
    ch.torso.rotation.x = 0.12;
    ch.hips.rotation.x = 0;
    return;
  }
  const swing = Math.sin(phase), swing2 = Math.sin(phase + Math.PI);
  if (air) {
    ch.legL.hip.rotation.x = -0.85; ch.legR.hip.rotation.x = -0.35;
    ch.legL.kn.rotation.x = 1.35; ch.legR.kn.rotation.x = 0.55;
    ch.armL.sh.rotation.x = -0.5; ch.armR.sh.rotation.x = 0.4;
    ch.torso.rotation.x = 0.1;
  } else {
    ch.legL.hip.rotation.x = -swing * amp;
    ch.legR.hip.rotation.x = -swing2 * amp;
    ch.legL.kn.rotation.x = clamp(Math.sin(phase + 2.1), 0, 1) * amp * 1.35 + 0.06;
    ch.legR.kn.rotation.x = clamp(Math.sin(phase + Math.PI + 2.1), 0, 1) * amp * 1.35 + 0.06;
    ch.armL.sh.rotation.x = swing * amp * 0.75;
    ch.armR.sh.rotation.x = swing2 * amp * 0.75;
    ch.armL.el.rotation.x = -0.35 - amp * 0.3;
    ch.armR.el.rotation.x = -0.35 - amp * 0.3;
    ch.torso.rotation.x = runF * 0.24;
    ch.torso.rotation.z = swing * 0.04;
  }
  // idle breath + head bob
  const br = o.rider ? 0 : Math.sin(t * 1.9) * 0.012;
  ch.torso.scale.y = 1 + br;
  ch.headG.rotation.y = o.rider ? 0 : Math.sin(t * 0.6) * 0.06;
  ch.headG.rotation.x = o.rider ? 0.05 : -runF * 0.1;
}

// q49 E: corner-jam auto-shove. collideCircle's push-out cancels the reverse
// velocity every frame when the car is wedged between two hard boxes, so
// holding S can oscillate forever (-418,491). After 2 s of pressed
// throttle/brake with no movement next to a blocker, march 16 directions and
// walk the car to the freest one. Heading convention: forward = (sin h, cos h).
function jamFreeDir(q, city, R) {
  let bestA = null, bestD = 0.8;                   // want > 0.8 m of clear march
  for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, sx = Math.sin(a), sz = Math.cos(a);
    let free = 0;
    for (let d = 0.4; d <= 3.2; d += 0.4) {
      const px = q.x + sx * d, pz = q.z + sz * d;
      const hits = city.colliders.query(px, pz, R * 0.75 + 0.25) || [];
      let blocked = false;
      for (const o of hits) {
        if (o.miny > 1.6 || o.maxy < 0.3 || o.vis === 0) continue;
        if (px > o.minx - R * 0.75 && px < o.maxx + R * 0.75 &&
            pz > o.minz - R * 0.75 && pz < o.maxz + R * 0.75) { blocked = true; break; }
      }
      if (blocked) break;
      free = d;
    }
    if (free > bestD) { bestD = free; bestA = a; }
  }
  // q49 E2: report the clear march length too — jamShove needs it to know how
  // far it can nudge in one shove
  return bestA === null ? null : { a: bestA, d: bestD };
}
function jamShove(q, city, v) {
  const R = v.dims.r || 0.9, R2 = R * 0.75;
  // q49 E3: boxes we are ALREADY touching must not veto the nudge — at
  // -418,491 the bike leans on 2104 reversing into it, and the first 0.2 m
  // probe still reads "blocked" by that same wall, so the shove never moved
  const touch = new Set(), T0 = R + 0.05;          // E4: slack, see trigger
  for (const o of (city.colliders.query(q.x, q.z, R + 0.6) || [])) {
    if (o.miny > 1.6 || o.maxy < 0.3 || o.vis === 0) continue;
    if (q.x > o.minx - T0 && q.x < o.maxx + T0 && q.z > o.minz - T0 && q.z < o.maxz + T0) touch.add(o.id);
  }
  const fd = jamFreeDir(q, city, R);
  if (fd !== null) {
    q.heading = fd.a;
    const sx = Math.sin(fd.a), sz = Math.cos(fd.a);
    // q49 E2: nudge as far as the free march allows (was capped at 1.0 m, too
    // short to clear the corner pocket at -418,491)
    // sua2 bug1: anchor the march to a FIXED origin. q.x/q.z move each probe,
    // so adding d each time accumulated quadratically: d=0.2..2.4 summed to
    // 15.6 m in ONE shove (watcher: single 1/60 s step of exactly 15.6 m).
    const ox = q.x, oz = q.z;
    const isWater = typeof city.waterAt === 'function';
    for (let d = 0.2; d <= Math.min(2.4, fd.d); d += 0.2) {
      const px = ox + sx * d, pz = oz + sz * d;
      // sua2 bug1: never march into the lake — stop at the water edge
      if (isWater && city.waterAt(px, pz, q.y || 0)) break;
      const hits = city.colliders.query(px, pz, R2 + 0.25) || [];
      let blocked = false;
      for (const o of hits) {
        if (o.miny > 1.6 || o.maxy < 0.3 || o.vis === 0 || touch.has(o.id)) continue;
        if (px > o.minx - R2 && px < o.maxx + R2 &&
            pz > o.minz - R2 && pz < o.maxz + R2) { blocked = true; break; }
      }
      if (blocked) break;
      q.x = px; q.z = pz;
    }
  } else {
    // q49 E2: wedged INSIDE a hard box — every march direction reads blocked at
    // the first probe, so the old code only flipped the heading and never moved
    // (heading pi at -418,491). Push out along the shallowest penetration axis.
    let best = null;
    for (const o of (city.colliders.query(q.x, q.z, R + 0.6) || [])) {
      if (o.miny > 1.6 || o.maxy < 0.3 || o.vis === 0) continue;
      if (!(q.x > o.minx - R2 && q.x < o.maxx + R2 && q.z > o.minz - R2 && q.z < o.maxz + R2)) continue;
      const pens = [[q.x - (o.minx - R2), 0], [(o.maxx + R2) - q.x, 1], [q.z - (o.minz - R2), 2], [(o.maxz + R2) - q.z, 3]];
      pens.sort((p, t) => p[0] - t[0]);
      if (!best || pens[0][0] < best.p) best = { p: pens[0][0], ax: pens[0][1], o };
    }
    if (best) {
      const m = R2 + 0.15;
      if (best.ax === 0) q.x = best.o.minx - m;
      else if (best.ax === 1) q.x = best.o.maxx + m;
      else if (best.ax === 2) q.z = best.o.minz - m;
      else q.z = best.o.maxz + m;
    }
    q.heading += Math.PI;                          // boxed in on all sides: flip
  }
  q.vx = 0; q.vz = 0; q.speed = 0;
}

// ---- createPlayer(THREE, city, opts) --------------------------------------
export function createPlayer(THREE, city, opts) {
  opts = opts || {};
  const ch = buildCharacter(THREE);
  const group = new THREE.Group();
  // YXZ: heading first, then local pitch/roll — body lean and landing squash
  // stay in the character's own frame (natural-movement)
  group.rotation.order = 'YXZ';
  group.add(ch.rig);
  // round 4: real rigged courier through 35_chars.js when the lib is loaded;
  // the boxy "Minh" above stays as the fallback rig (ch.rig hidden while used)
  const lib = opts.lib || getLib();
  let pchar = null;
  if (lib) {
    pchar = lib.spawn(5, {                    // Worker template = courier-ish build
      pose: 'stand',
      palette: { skin: KIT.skin, shirt: KIT.shirt[1], pants: KIT.denim,
        shoes: KIT.steelDark },
      hat: 'helmet', hatColor: KIT.line,
    });
    if (pchar.hat) pchar.hat.visible = false;  // helmet slung on the back on foot
    ch.rig.visible = false;
    group.add(pchar.group);
  }
  if (opts.start) {
    // pois.start = {x,z,heading}
  }

  const state = {
    x: 0, z: 0, y: 0, heading: 0, speed: 0,
    onFoot: true, vehicle: null,
    heat: 0, money: 0,
    health: 100,                     // HUD (gate 2) displays it; collision/water systems subtract, clamp 0..100
    dead: false, deadT: 0,           // death sequence: 0 HP -> 2 s dark -> hospital gate (VIEC code48 #4)
    weapon: null, helmet: false,     // shop items: 'stick' = melee x2 reach; helmet = crash dmg -40%
    stamina: 100, staminaLock: false, // sprint battery: lockout at ~0, unlock at 30
                                      // VIEC 2026-12-28: hidden stMax ceiling REMOVED (lỗi 20) —
                                      // food/drink adds stamina directly, up to 100 only
    combo: 0, comboT: -99,           // melee combo chain (batch 2026-12-09): 2.5 s window, +15%/hit
    lastHurtT: -99, _prevHp: 100,    // damage watchdog -> HP regen after 6 s calm (code54 #4)
    vx: 0, vz: 0, vy: 0, onGround: true,
    radius: 0.35,
    aabb: { minX: -0.35, minZ: -0.35, maxX: 0.35, maxZ: 0.35 },
  };

  // world for vehicle/on-foot collision (city.colliders via SpatialHash)
  setVehicleWorld(city || {});

  // knockables from city POIs (stools + fruit carts)
  let knock = opts.knockables || null;
  if (!knock && city && city.pois &&
      ((city.pois.stoolSpots || []).length || (city.pois.marketSpots || []).length)) {
    knock = createKnockables(THREE, city, {
      seed: opts.seed,
      onKnock(it) {
        state.knockHit = (state.knockHit || 0) + 1;
        if (player.knockablesHit.length < 60)
          player.knockablesHit.push({ x: it.x, z: it.z, kind: it.kind });
      },
    });
    setKnockables(knock);
    if (city.group) city.group.add(knock.group); // world-space, rides with city
  }

  // LOI #12: camera-boom obstacle boxes for characters/props (see update() below).
  // Module-scoped so the throttled scene scan reuses the same Box3.
  let propBlocks = [], _scanBox = null;
  // LOI #29: static-occluder index for the camera boom. City walls have
  // colliders, but visual-only geometry (corner posts, fences, tiles) and the
  // parked-scooter fleet do not, so solidCam cannot see them and the boom
  // used to lerp behind them (R9 ch6m28: screen fully black). A per-frame
  // THREE raycast against city.group costs ~15 ms (30 k instanced bricks/
  // tiles get sphere-tested one by one), so instead world-space AABBs of
  // city+fleet+props are indexed into an 8 m grid and the boom is clamped
  // with segment-vs-box tests (~50 µs/frame). The index holds ONLY static
  // content: knocked stools and _live vehicles (they move) are skipped, and
  // traffic AI vehicles are not indexed at all — a passing bus can still
  // briefly hide the player, accepted residual; walls/corners were the
  // reported bug. Rebuild is a safety net for story-spawned props: every 5 s.
  const OCC_CELL = 8;
  let occGrid = null, occGridT = -99, _occSeen = null;
  // The city's own instance batches (~30 k boxes) never move, so they are
  // indexed once into occFixed; re-indexing them every 5 s was a long hitch.
  const occFixed = new Map(), occDone = new WeakSet();
  const rebuildOcc = (tNow) => {
    occGridT = tNow;
    const cells = new Map();
    let into = cells;
    const put = (b) => {
      const cx0 = Math.floor(b.x0 / OCC_CELL), cx1 = Math.floor(b.x1 / OCC_CELL);
      const cz0 = Math.floor(b.z0 / OCC_CELL), cz1 = Math.floor(b.z1 / OCC_CELL);
      for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
        const k = cx * 4096 + cz;
        let a = into.get(k);
        if (!a) { a = []; into.set(k, a); }
        a.push(b);
      }
    };
    const liveSet = new Set();
    for (const v of liveVehicles()) if (v.group) liveSet.add(v.group);
    const bb = new THREE.Box3(), m4 = new THREE.Matrix4();
    const walk = (o) => {
      if (liveSet.has(o)) return;                  // spawned/driven vehicles move
      if (knock && o === knock.group) return;      // knocked stools move
      if (o.isInstancedMesh) {
        const g = o.geometry;
        if (!g.boundingBox) g.computeBoundingBox();
        const fixed = o.name.startsWith('LI.');
        if (fixed && occDone.has(o)) return;
        if (o.userData.trimmed) return;            // 39_trim.js: a view of batches already indexed
        if (fixed) { occDone.add(o); into = occFixed; }
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m4);
          m4.premultiply(o.matrixWorld);
          bb.copy(g.boundingBox).applyMatrix4(m4);
          if (bb.isEmpty()) continue;
          put({ x0: bb.min.x, x1: bb.max.x, y0: bb.min.y, y1: bb.max.y, z0: bb.min.z, z1: bb.max.z });
        }
        into = cells;
      } else if (o.isMesh) {
        bb.setFromObject(o);
        if (!bb.isEmpty())
          put({ x0: bb.min.x, x1: bb.max.x, y0: bb.min.y, y1: bb.max.y, z0: bb.min.z, z1: bb.max.z });
      }
      const cs = o.children;
      for (let i = 0; i < cs.length; i++) walk(cs[i]);
    };
    walk(city && city.group || new THREE.Group());
    const ghR = (typeof window !== 'undefined' && window.GH) || null;
    if (ghR) { walk(ghR.fleet && ghR.fleet.group || new THREE.Group());
      walk(ghR.props && ghR.props.group || new THREE.Group()); }
    // LOI #8a: static scene-level groups were missing from the index, so the
    // boom clipped through dressing trees / trade-shop stalls / story props.
    // 'life' is skipped (it holds a dog + moving vendors). Cheap: scene children only.
    const scn = (city && city.group && city.group.parent) || null;
    if (scn) for (const c of scn.children) {
      if (c.name === 'dressing' || c.name === 'trade-shops' || c.name === 'story-props') walk(c);
    }
    occGrid = cells;
  };

  const player = {
    group, state, ch, pchar,
    knockablesHit: [],
    knockables: knock,
    // autopilot for main's demo mode: player.autopilot.set({throttle,steer,brake})
    autopilot: {
      on: false,
      cmd: { throttle: 0, steer: 0, brake: 0 },
      set(cmd) { this.on = true; if (cmd) Object.assign(this.cmd, cmd); },
      stop() { this.on = false; this.cmd.throttle = 0; this.cmd.steer = 0; this.cmd.brake = 0; },
    },
    camera: {
      yaw: state.heading, pitch: 0.32, dist: 4.4,
      lookCur: new THREE.Vector3(0, 1.4, 0),
      snap: true, lastMouseT: -99, t: 0, propT: -99,
      fpv: false,                    // first-person view (V key, batch 2026-12-09)
      // gate-1 impact shake: transient offsets armed from state.impact, decay
      // to EXACTLY zero; this.yaw/this.pitch are never written by the shake,
      // so angles return to their deterministic values when it ends.
      shakeT: 0, shakeDur: 0, shakeAmp: 0, shakeSeed: 0, lastImpactT: -99,
      baseFov: 0, fovCur: 0, followY: null,
      update(cam, dt) {
        this.t += dt;
        // natural-movement: follow height is smoothed (soft on jumps, filters
        // vehicle suspension bob) but never lags a deck/ramp by much; the
        // look-at target keeps the exact xz so mouse orbit stays exact.
        const headTrue = state.y + (state.onFoot ? 1.45 : 1.02);
        if (this.followY === null || this.snap) this.followY = headTrue;
        else this.followY += (headTrue - this.followY) *
          (1 - Math.exp(-((state.onFoot && !state.onGround) ? 4.5 : 10) * dt));
        if (Math.abs(headTrue - this.followY) > 1.5) this.followY = headTrue;
        const headY = this.fpv ? headTrue : this.followY;
        // speed FOV: +5 deg sprinting on foot, up to +6 deg at vehicle top speed
        // (LOI code52 #1: was +10 — extra FOV shrank the rider further)
        if (!this.baseFov) this.baseFov = this.fovCur = cam.fov;
        const fovT = this.baseFov + (state.onFoot
          ? clamp((state.speed - TUN.walk) / (TUN.run - TUN.walk), 0, 1) * 5
          : clamp((state.speed - 4) / 24, 0, 1) * 6) * (this.fpv ? 0.6 : 1);
        this.fovCur += (fovT - this.fovCur) * (1 - Math.exp(-3 * dt));
        if (Math.abs(this.fovCur - cam.fov) > 1e-3) { cam.fov = this.fovCur; cam.updateProjectionMatrix(); }
        // auto-follow vehicle heading while driving, unless mouse used recently
        // (LOI code52 #1: rate 1.7 -> 3.2 so the chase cam keeps up when
        // accelerating instead of lagging behind the scooter)
        if (((!state.onFoot && state.speed > 2.5) || state.ride) && this.t - this.lastMouseT > 2.0)
          this.yaw += angDiff(this.yaw, state.heading) * (1 - Math.exp(-3.2 * dt));
        // boats: fixed chase rig ABOVE the canopy (the generic boom sank into
        // the swan roof / canoe motor and the water plane ate the view).
        // Pitch stays low (0.06..0.7), camera sits ~3.5 m up and 6 m behind,
        // looking slightly down at a point ahead of the boat — horizon stays
        // near screen centre, mouse orbit (yaw/pitch) fully intact.
        const bv0 = state.vehicle;
        if (bv0 && bv0.isBoat && !state.onFoot) {
          const bp = clamp(this.pitch, 0.06, 0.7);
          const by = state.y;
          const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
          const px = state.x - fx * Math.cos(bp) * 6.2;
          const pz = state.z - fz * Math.cos(bp) * 6.2;
          const py = by + 1.5 + Math.sin(bp) * 6.2;
          const lx = state.x + fx * 8, ly = by + 2.3, lz = state.z + fz * 8;
          let dx = lx - px, dy = ly - py, dz = lz - pz;
          const L = Math.hypot(dx, dy, dz) || 1;
          dx /= L; dy /= L; dz /= L;
          const tgt = this.lookCur;
          tgt.set(px + dx * 14, py + dy * 14, pz + dz * 14);
          if (this.snap) { cam.position.set(px, py, pz); this.snap = false; }
          else {
            const k = 1 - Math.exp(-8 * dt);
            cam.position.x += (px - cam.position.x) * k;
            cam.position.y += (py - cam.position.y) * k;
            cam.position.z += (pz - cam.position.z) * k;
          }
          cam.lookAt(tgt);
          if (cam.position.y < by + 1.2) cam.position.y = by + 1.2;
          return;
        }
        // LOI #12: character bodies are NOT city colliders, so the old boom
        // probe walked straight through NPCs — when a wall clamped the boom,
        // the coarse clamp could park the camera inside a torso (ch9m41 full
        // close-up in a seated NPC; half-sunk in a dark seated NPC).
        // Collect vertical boxes for characters near the player every frame:
        // the crowd registry covers walkers in both render modes, and in CH
        // mode the CharRenderer entry list adds seated NPCs and riders on top.
        const nb = [];
        const gh = (typeof window !== 'undefined' && window.GH) || null;
        const crw = gh && gh.crowd;
        if (crw) {
          const WL = crw.walkers || [];
          for (let i = 0; i < WL.length; i++) {
            const w = WL[i];
            if (w.cx === undefined) continue;
            const ax = w.cx - state.x, az = w.cz - state.z;
            if (ax * ax + az * az > 100) continue;
            const wy = w.y || 0;
            nb.push({ x0: w.cx - 0.42, x1: w.cx + 0.42, z0: w.cz - 0.42,
              z1: w.cz + 0.42, y0: wy, y1: wy + (w.h || 1.6) });
          }
          const EN = (crw.cr && crw.cr.entries) || [];
          for (let i = 0; i < EN.length; i++) {
            const e = EN[i];
            const ax = e.x - state.x, az = e.z - state.z;
            if (ax * ax + az * az > 100) continue;
            nb.push({ x0: e.x - 0.42, x1: e.x + 0.42, z0: e.z - 0.42,
              z1: e.z + 0.42, y0: e.y - 0.15, y1: e.y + 1.45 });
          }
        }
        // Story-placed props (NPC figures, crates) live as small grounded
        // top-level scene groups; rescan them at 2 Hz — too slow-moving to
        // need every frame, too many to test per sample.
        const scn = group.parent;
        if (scn && this.t - this.propT > 0.5) {
          this.propT = this.t;
          propBlocks.length = 0;
          // state.ride: the hired bike carrying us — its stale box sat right on the boom
          const skip = [group, state.ride, city && city.group, crw && crw.group,
            gh && gh.props && gh.props.group, gh && gh.fleet && gh.fleet.group,
            gh && gh.traffic && gh.traffic.group];
          if (!_scanBox) _scanBox = new THREE.Box3();
          for (let i = 0; i < scn.children.length; i++) {
            const c = scn.children[i];
            if (skip.indexOf(c) >= 0) continue;
            _scanBox.setFromObject(c);
            if (_scanBox.isEmpty()) continue;
            const sx = _scanBox.max.x - _scanBox.min.x;
            const sz = _scanBox.max.z - _scanBox.min.z;
            // human-height, grounded, small footprint: props/NPCs, not
            // buildings, decks or sky domes.
            if (_scanBox.max.y > 2.6 || _scanBox.max.y < 0.4) continue;
            if (_scanBox.min.y > 0.6 || sx > 3.5 || sz > 3.5) continue;
            propBlocks.push({ x0: _scanBox.min.x - 0.1, x1: _scanBox.max.x + 0.1,
              z0: _scanBox.min.z - 0.1, z1: _scanBox.max.z + 0.1,
              y0: _scanBox.min.y, y1: _scanBox.max.y });
          }
        }
        // Riding at speed: people, bikes and posts sweep past behind us all the time.
        // Pulling in for each of them made the view pump and jump (motion sickness).
        const cruise = !state.onFoot && !this.snap && Math.abs(state.speed) > 3;
        if (state.ride || cruise) nb.length = 0;   // carried past people: nobody stands still long enough to hide us
        else for (let i = 0; i < propBlocks.length; i++) nb.push(propBlocks[i]);
        // Q5-13: is (x,y,z) inside geometry? City colliders (y-aware) plus
        // anything below the walkable surface — city.groundY follows the Long
        // Bien / Thê Húc decks, so "under the surface" also means "under a deck".
        // LOI #12: plus the nearby character/prop boxes collected above (nb).
        const solidCam = (x, y, z) => {
          if (y < groundAt(x, z) + 0.25) return true;
          if (city && city.colliders && typeof city.colliders.query === 'function') {
            const bs = city.colliders.query(x, z, 0.2) || [];
            for (let i = 0; i < bs.length; i++) {
              const b = bs[i];
              if (b.miny !== undefined && b.maxy !== undefined &&
                  (b.maxy < y - 0.02 || b.miny > y + 0.02)) continue;
              if (x >= b.minx && x <= b.maxx && z >= b.minz && z <= b.maxz) return true;
            }
          }
          for (let i = 0; i < nb.length; i++) {
            const b = nb[i];
            if (y >= b.y0 && y <= b.y1 && x >= b.x0 && x <= b.x1 &&
                z >= b.z0 && z <= b.z1) return true;
          }
          return false;
        };
        // Render interpolation (Q4 item 6): rx/rz are the smoothed anchor main.js
        // irpApply() writes every frame (vehicle group while riding, body group
        // on foot). Fall back to raw physics state when absent -- headless
        // harnesses (__step/__demoStep) never run frame(), so rx/rz stay unset.
        const sx = state.rx !== undefined ? state.rx : state.x;
        const sz = state.rz !== undefined ? state.rz : state.z;
        if (this.fpv) {
          // first-person (batch 2026-12-09): camera at head + 42 cm forward,
          // look along yaw; pitch clamped to a sane eye range (orbit pitch
          // runs to 1.25 rad — way too steep for a POV). Shared shake/lookAt
          // below still applies.
          const p = clamp(this.pitch, 0.06, 0.55);
          const cpx = Math.cos(p), spx = Math.sin(p);
          const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
          cam.position.set(sx + fx * 0.42, headY + 0.05, sz + fz * 0.42);
          this.lookCur.set(cam.position.x + fx * cpx * 8, cam.position.y - spx * 8,
            cam.position.z + fz * cpx * 8);
        } else {
        // LOI code52 #1: speed pull-back capped at +25 % of the slow base (5.4 ->
        // 6.6 m) so the rider never shrinks to an ant at 64-70 km/h
        const distT = (state.onFoot && !state.ride ? 4.4 : 5.4) + clamp(state.speed / 22, 0, 1) * 1.2;
        this.dist = damp(this.dist, distT, 3, dt);
        const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
        // wall right behind the player: the boom swings to the side (see below)
        this.side = damp(this.side || 0, this.sideT || 0, 6, dt);
        const dx = Math.sin(this.yaw + this.side) * cp * this.dist;
        const dy = sp * this.dist;
        const dz = Math.cos(this.yaw + this.side) * cp * this.dist;
        // Q5-13: stop the boom before the first solid sample so the camera can
        // never end up inside a wall / under a deck (black screens). Sampled
        // from sx/sz so the clamp matches the anchor the camera renders from.
        let safe = 1;
        for (let i = 1; i <= 6; i++) {
          if (solidCam(sx - dx * (i / 6), headY + dy * (i / 6), sz - dz * (i / 6))) {
            // LOI #12: bisect the clear/solid segment instead of snapping to
            // the 1/6 grid — the old floor (0.12) parked the camera a fixed
            // 0.53 m out even when the blocker surface was metres away, and
            // inside torsos when it was close. 4 halvings resolve ~4.5 cm;
            // the 0.12 floor only guards the degenerate blocker-at-head case.
            // Sampled from sx/sz (render-interp anchor) so the clamp matches
            // the anchor the camera actually renders from (Q4 item 6).
            let lo = (i - 1) / 6, hi = i / 6;
            for (let k = 0; k < 4; k++) {
              const mid = (lo + hi) / 2;
              if (solidCam(sx - dx * mid, headY + dy * mid, sz - dz * mid)) hi = mid;
              else lo = mid;
            }
            safe = Math.max(lo, 0.12); break;
          }
        }
        // LOI #29 (occlusion-aware boom): solidCam only knows colliders and
        // the nearby character boxes, but visual-only posts / wall ends /
        // fences and the parked-scooter fleet have NO colliders — the boom
        // used to lerp straight through them and park the camera on the far
        // side of a wall end (R9 ch6m28: screen fully black behind a slab).
        // Segment-vs-box tests against the static occGrid (rebuildOcc above)
        // clamp the camera in front of the first blocker that really occludes.
        if (!occGrid || this.t - occGridT > 5) rebuildOcc(this.t);
        // first hit distance along o->e (e = end point) or -1; boxes that
        // contain the segment start are ignored (the rider's own scooter sits
        // under/around the head; a camera already inside a blocker must not
        // clamp itself every frame).
        const occFirst = (ox, oy, oz, ex, ey, ez) => {
          if (!occGrid) return -1;
          const vx = ex - ox, vy = ey - oy, vz = ez - oz;
          const vl = Math.sqrt(vx * vx + vy * vy + vz * vz);
          if (vl < 1e-4) return -1;
          if (!_occSeen) _occSeen = new Set();
          _occSeen.clear();
          let best = -1;
          const n = Math.max(2, Math.ceil(vl / (OCC_CELL * 0.25)));
          for (let s = 0; s <= n; s++) {
            const t = s / n;
            // same numeric key formula as put(): cx * 4096 + cz
            const k = Math.floor((ox + vx * t) / OCC_CELL) * 4096 +
              Math.floor((oz + vz * t) / OCC_CELL);
            for (let g = 0; g < 2; g++) {
            const arr = (g ? occFixed : occGrid).get(k);
            if (!arr) continue;
            for (let i = 0; i < arr.length; i++) {
              const b = arr[i];
              if (_occSeen.has(b)) continue;
              _occSeen.add(b);
              if (ox >= b.x0 && ox <= b.x1 && oy >= b.y0 && oy <= b.y1 &&
                  oz >= b.z0 && oz <= b.z1) continue;
              // slab test; t0/t1 are fractions of the segment. Divide by the
              // FULL vector (vx,vy,vz), not the unit dir: unit-dir quotients
              // are metres and comparing them against the 0..1 fractions
              // made every real hit look like a miss (LOI #29 first attempt).
              let t0 = 0, t1 = 1, miss = false;
              if (Math.abs(vx) < 1e-9) { if (ox < b.x0 || ox > b.x1) miss = true; }
              else {
                let a = (b.x0 - ox) / vx, c = (b.x1 - ox) / vx;
                if (a > c) { const tm = a; a = c; c = tm; }
                if (a > t0) t0 = a; if (c < t1) t1 = c;
                if (t0 > t1) miss = true;
              }
              if (!miss) {
                if (Math.abs(vy) < 1e-9) { if (oy < b.y0 || oy > b.y1) miss = true; }
                else {
                  let a = (b.y0 - oy) / vy, c = (b.y1 - oy) / vy;
                  if (a > c) { const tm = a; a = c; c = tm; }
                  if (a > t0) t0 = a; if (c < t1) t1 = c;
                  if (t0 > t1) miss = true;
                }
              }
              if (!miss) {
                if (Math.abs(vz) < 1e-9) { if (oz < b.z0 || oz > b.z1) miss = true; }
                else {
                  let a = (b.z0 - oz) / vz, c = (b.z1 - oz) / vz;
                  if (a > c) { const tm = a; a = c; c = tm; }
                  if (a > t0) t0 = a; if (c < t1) t1 = c;
                  if (t0 > t1) miss = true;
                }
              }
              if (miss || t1 < 0 || t0 > 1) continue;
              const h = Math.max(t0, 0) * vl;
              if (best < 0 || h < best) best = h;
            }
            }
          }
          return best;
        };
        {
          const dOcc = occFirst(sx, headY, sz,
            sx - dx, headY + dy, sz - dz);
          const occ = dOcc >= 0 ? clamp((dOcc - 0.25) / this.dist, 0.12, 1) : 1;
          // at speed only something that stays in the way counts, not a passing post
          this.occT = occ < 1 ? (this.occT || 0) + dt : 0;
          if (!cruise || this.occT > 0.6) safe = Math.min(safe, occ);
        }
        {
          // free boom length (m) with the camera swung by `off` radians
          const room = (off) => {
            const ax = Math.sin(this.yaw + off) * cp * this.dist, az = Math.cos(this.yaw + off) * cp * this.dist;
            let k = 1;
            for (let i = 1; i <= 8; i++) if (solidCam(sx - ax * i / 8, headY + dy * i / 8, sz - az * i / 8)) { k = (i - 1) / 8; break; }
            const o = occFirst(sx, headY, sz, sx - ax, headY + dy, sz - az);
            return Math.min(k * this.dist, o >= 0 ? Math.max(0, o - 0.25) : this.dist);
          };
          if (cruise) this.sideT = 0;
          else if (this.sideT || safe * this.dist < 1.8) {
            const mid = room(0);
            if (mid > 2.4) this.sideT = 0;
            else if (!this.sideT || room(this.sideT) < 1.8) {
              let best = mid + 0.6, to = 0;
              for (const off of [0.5, -0.5, 1, -1, 1.45, -1.45]) {
                const m = room(off);
                if (m > best + 0.4) { best = m; to = off; }
              }
              this.sideT = to;
            }
          }
        }
        // one gentle move in, a slower one out: never a pump
        if (cruise) {
          const c0 = this.safeCur === undefined ? safe : this.safeCur;
          safe = this.safeCur = damp(c0, safe, safe < c0 ? 5 : 1.2, dt);
        } else this.safeCur = safe;
        const px = sx - dx * safe, py = headY + dy * safe, pz = sz - dz * safe;
        // LOI #29 catch-up: after a teleport/respawn — or any stretch where the
        // camera simply was not updated (sim burst without a frame()) — the boom
        // target can sit hundreds of metres away and the ~0.5-per-frame lerp
        // leaves the player out of frame for seconds. Past 30 m of gap (normal
        // boom gap stays < 10 m) snap straight to the target instead.
        const gap = Math.hypot(cam.position.x - sx, cam.position.z - sz);
        if (this.snap || gap > 30) {
          cam.position.set(px, py, pz);
          this.lookCur.set(sx, headY - 0.1, sz);
          this.snap = false;
        } else {
          // LOI #29 corner-cut guard: the exponential lerp below moves in a
          // straight line and ignores solids mid-flight, so rounding a corner
          // could slice the camera through a wall end. If the direct segment
          // from the current position to the (already occlusion-clamped)
          // target is blocked, jump to the target instead of sliding through.
          let jump = false;
          {
            const tl = Math.sqrt((px - cam.position.x) ** 2 + (py - cam.position.y) ** 2 +
              (pz - cam.position.z) ** 2);
            const dTr = occFirst(cam.position.x, cam.position.y, cam.position.z, px, py, pz);
            // a hit strictly between the endpoints means the straight lerp
            // would cross a blocker; hits right at either end are ignored so
            // an ordinary arrival next to a wall never triggers a snap.
            jump = !cruise && dTr > 0.05 && dTr < tl - 0.05;
          }
          if (jump) {
            cam.position.set(px, py, pz);
            this.lookCur.set(sx, headY - 0.1, sz);
          } else {
            const k = 1 - Math.exp(-7 * dt);
            cam.position.x += (px - cam.position.x) * k;
            cam.position.y += (py - cam.position.y) * k;
            cam.position.z += (pz - cam.position.z) * k;
            const k2 = 1 - Math.exp(-12 * dt);
            this.lookCur.x += (sx - this.lookCur.x) * k2;
            this.lookCur.y += (headY - 0.1 - this.lookCur.y) * k2;
            this.lookCur.z += (sz - this.lookCur.z) * k2;
          }
        }
        }   // end of fpv/else branch (batch 2026-12-09)
        if (this.shakeT > 0 && this.shakeDur > 0) {
          // impact shake: additive jitter, envelope k^2 over shakeDur (<=0.5 s),
          // hits exactly 0 when shakeT runs out. lookCur itself is NOT modified.
          const k = this.shakeT / this.shakeDur;              // 1 -> 0
          const env = k * k;
          const w = this.shakeSeed + (this.shakeDur - this.shakeT) * 55;
          cam.position.x += Math.sin(w * 1.31) * this.shakeAmp * env;
          cam.position.y += Math.sin(w * 1.73 + 2.1) * this.shakeAmp * 0.6 * env;
          cam.position.z += Math.cos(w * 1.13 + 0.7) * this.shakeAmp * env;
          const jx = Math.sin(w * 2.17 + 0.4) * this.shakeAmp * 1.6 * env;
          const jy = Math.cos(w * 1.91 + 1.1) * this.shakeAmp * 1.2 * env;
          cam.lookAt(this.lookCur.x + jx, this.lookCur.y + jy, this.lookCur.z);
        } else {
          cam.lookAt(this.lookCur);
        }
        // Q5-13: smoothing can lag the clamped boom into a wall for a frame or
        // two; walk the lagged position back toward the head until it is clear.
        if (!this.fpv && solidCam(cam.position.x, cam.position.y, cam.position.z)) {
          let cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
          for (let i = 0; i < 10 && solidCam(cx, cy, cz); i++) {
            cx = (cx + state.x) / 2; cy = (cy + headY + 0.3) / 2; cz = (cz + state.z) / 2;
          }
          cam.position.set(cx, cy, cz);
        }
        // VIEC code50 #9: mounting from the side used to park the boom inside
        // the vehicle's own body (side anchor + wall clamp + lerp crossing the
        // scooter). If the camera ends up in the ridden vehicle's box, push it
        // out sideways, clear of the body.
        {
          const bv = state.vehicle;
          if (bv && bv.state && !state.onFoot) {
            const h = bv.state.heading || 0, sh = Math.sin(h), chs = Math.cos(h);
            const r = (bv.dims && bv.dims.r ? bv.dims.r : 0.6) + 0.4;
            const dx2 = cam.position.x - bv.state.x, dz2 = cam.position.z - bv.state.z;
            const along = dx2 * sh + dz2 * chs, lat = dx2 * chs - dz2 * sh;
            const vy = bv.state.y !== undefined ? bv.state.y : state.y;
            if (Math.abs(along) < 1.2 && Math.abs(lat) < r && cam.position.y < vy + 1.75) {
              const s = lat >= 0 ? 1 : -1;
              cam.position.x = bv.state.x + chs * s * r + sh * along;
              cam.position.z = bv.state.z - sh * s * r + chs * along;
            }
          }
        }
        if (cam.position.y < 0.35) cam.position.y = 0.35;
        // z-fighting fix (code35): with the boom pulled back >= 1.2 m the near
        // plane can rise 0.2 -> 0.45 (depth precision at 60 m improves ~2.2x on
        // real GPUs). Stay at 0.2 in fpv and whenever the boom is clamped close
        // to the head, so walls hugging the camera are never clipped away.
        {
          const bdist = Math.hypot(cam.position.x - sx, cam.position.y - headY, cam.position.z - sz);
          const wantNear = (!this.fpv && bdist >= 1.2) ? 0.45 : 0.2;
          if (cam.near !== wantNear) { cam.near = wantNear; cam.updateProjectionMatrix(); }
        }
      },
    },
  };

  let nosed = 0, wedged = 0;
  let stuckX = 0, stuckZ = 0, stuckT = 0, footX = 0, footZ = 0, footT = 0;
  let jamT = 0, jamX = 0, jamZ = 0, jamCd = 0;   // q49 E: corner-jam auto-shove
  let phase = 0, prevEnter = 0, prevJump = 0, jumpQueued = false;
  // natural-movement locomotion state: yaw rate (rad/s) for eased, rate-
  // limited turning; smoothed forward accel + roll for body lean; landing
  // squash timer; visual step-up offset (y snaps, the mesh eases after it)
  const loco = { yawRate: 0, accF: 0, prevSpd: 0, lean: 0, pitch: 0,
    landT: 0, landAmp: 0, yOff: 0, prevY: 0 };
  const LAND_DUR = 0.24;
  function resetMotion() {   // teleports / mount / dismount / respawn
    loco.yawRate = 0; loco.accF = 0; loco.prevSpd = 0; loco.lean = 0; loco.pitch = 0;
    loco.landT = 0; loco.yOff = 0; loco.prevY = state.y;
    riding.acc = 0; riding.pitch = 0; riding.roll = 0; leanOut.ok = false;
    riding.prevSpd = state.vehicle ? (state.vehicle.state.speed || 0) : 0;
    group.scale.set(1, 1, 1);
  }
  let prevPunch = 0, prevKick = 0;   // F/G edge triggers (melee, 2026-12-09)

  // deck-follow (bridge fix, 2026-12-09): surface height under a point — 0
  // everywhere except the bridge corridors (city.groundY). Worlds without
  // groundY fall back to flat, so behaviour is unchanged there.
  const groundAt = (x, z) => (city && typeof city.groundY === 'function') ? city.groundY(x, z) : 0;

  // ---- borrowed roadside scooter (code16) ---------------------------------
  // E beside a parked scooter hands over a DIFFERENT bike: its own tank (25–60%,
  // remembered per parking spot so re-borrowing does not refill it) and healthy
  // tyres. The player's own vehicle stays where it was left, fuel / flat / mods
  // untouched, and the map dot keeps pointing at it. At most one borrowed bike
  // at a time; it is cleaned up once > 60 m away AND out of sight.
  let borrowV = null;        // the borrowed vehicle while it exists
  let borrowFlat = false;    // own vehicle's flat tyre, parked while we borrow
  let borrowT = 0;           // cleanup tick (2 Hz)
  let bFuel = null, bNail = null;   // fuel / nails addon handles (set on borrow)
  const borrowSpots = [];    // { x, z, f } litres remembered per parking spot
  const _bf = new THREE.Frustum(), _bm = new THREE.Matrix4(), _bp = new THREE.Vector3();
  // is the borrowed bike still on screen? (called at 2 Hz, not per frame)
  function borrowInView(ctx) {
    const cam = ctx && ctx.camera;
    if (!cam || !borrowV || !borrowV.group || !borrowV.group.parent) return true;
    _bm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    _bf.setFromProjectionMatrix(_bm);
    return _bf.containsPoint(_bp.set(borrowV.state.x, (borrowV.state.y || 0) + 0.6, borrowV.state.z));
  }
  function cleanBorrow() {
    if (!borrowV || borrowV.state.occupied) return;   // never clean the ridden one
    endBorrow();
    borrowV.dispose();
    borrowV = null;
    borrowFlat = false;          // loan over: own vehicle's flat lives on in the flag
  }
  // the player's own scooter: the one handed over at start, else the nearest
  // standing one (borrowed bikes are never "own")
  function ownVehicle(ctx) {
    const sv = ctx && ctx.startVehicle;
    if (sv && sv.state && sv.type === 'scooter' && !sv._borrowed && sv.group && sv.group.parent) return sv;
    return liveVehicles().filter((v) => v.type === 'scooter' && v !== borrowV && !v._borrowed && !v.state.occupied && v.group.parent && v.group.visible)
      .sort((p, q) => Math.hypot(p.state.x - state.x, p.state.z - state.z) - Math.hypot(q.state.x - state.x, q.state.z - state.z))[0];
  }
  // leaving the borrowed bike: its tank stays with its spot, the flat tyre goes
  // back to OUR vehicle (the loan was taken on healthy rubber). borrowFlat is
  // KEPT while the loan lives — our flat stays suppressed only while we ride it,
  // so walking back onto the leftover bike does not hand the flat over.
  function endBorrow() {
    if (!borrowV) return;
    const v = borrowV;
    if (bFuel && v._borrowSpot) {
      const s = v._borrowSpot, f = bFuel.fuelOf(v);
      const rec = borrowSpots.find((q) => q.x === s.x && q.z === s.z) || s;
      rec.f = f;
    }
    if (bNail) { bNail.fixFlat(); if (borrowFlat) bNail.setFlat(true); }
  }
  // get on the borrowed bike: healthy tyres for the loan, the map dot stays on
  // OUR vehicle (50_hud.js)
  function mountBorrowed(ctx, taken) {
    const own = ownVehicle(ctx);
    attachVehicle(borrowV);
    if (own) player.ownRide = own;
    if (bNail && borrowFlat) bNail.fixFlat();
    const tank = bFuel ? bFuel.tankOf(borrowV) : 0;
    const pct = tank > 0 ? Math.round(bFuel.fuelOf(borrowV) / tank * 100) : 50;
    if (ctx.hud && ctx.hud.toast)
      ctx.hud.toast(taken ? 'Lấy xe không hỏi! Bị truy nã 3 sao. Xăng còn ' + pct + '%.' : 'Lại lên chiếc xe vừa lấy. Xăng còn ' + pct + '%.',
        taken ? 'Took it without asking: 3 stars! ' + pct + '% tank left.' : 'Back on the bike you took. ' + pct + '% tank left.', taken ? '#ff5252' : '#ffb74d');
    // the owner calls the police; getting back on the same bike costs nothing more
    if (taken && ctx.police && ctx.police.addHeat) ctx.police.addHeat(3, { steal: true, witnessed: true });
  }
  // arrested on somebody else's bike: it goes back to the owner, ours still waits
  player.returnBorrowed = function () {
    if (!borrowV || state.vehicle !== borrowV) return false;
    detachVehicle();
    cleanBorrow();
    return true;
  };
  function borrowParked(ctx) {
    const dr = ctx && ctx.addons && ctx.addons.find((a) => a.id === 'dressing');
    const say = (vi, en) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, '#ffb74d'); };
    const by = (dr && dr.nearScooter && dr.nearScooter(state.x, state.z, 2.2)) ||
      (ctx && ctx.crowd && ctx.crowd.nearScooter && ctx.crowd.nearScooter(state.x, state.z, 2.2));
    if (!by) {
      // VIEC code59 #3: E beside ANY occupied ride (scooter/car/bus/cyclo) must
      // say why it cannot be taken — was scooters-only, and only within ~2.2 m
      const tr = ctx && ctx.traffic;
      if (tr) for (const t of [tr.scooters, tr.cars, tr.buses, tr.cyclos]) {
        if (t && t.some((v) => (v.x - state.x) ** 2 + (v.z - state.z) ** 2 < 6.25)) {
          say('Xe này có người đang ngồi mà!', 'Somebody is sitting on this one!');
          return;
        }
      }
      return;
    }
    if (!bFuel) bFuel = ((ctx && ctx.addons) || []).find((a) => a && a.id === 'fuel' && a.fuelOf) || null;
    if (!bNail) bNail = ((ctx && ctx.addons) || []).find((a) => a && a.id === 'nails' && a.setFlat) || null;
    const own = ownVehicle(ctx);
    if (!own) { say('Xe này khoá cổ rồi.', 'This one is locked.'); return; }
    // their own one is a few steps away: get on that — old condition, untouched
    if (Math.hypot(own.state.x - state.x, own.state.z - state.z) < 6) { attachVehicle(own); return; }
    // one borrowed bike at a time: one left standing nearby is reused as-is
    // (one left streets away goes back to its owner, it must not pull us there)
    if (borrowV && borrowV.state && borrowV.group && borrowV.group.parent && !borrowV.state.occupied) {
      if (Math.hypot(borrowV.state.x - state.x, borrowV.state.z - state.z) < 6) { mountBorrowed(ctx); return; }
      cleanBorrow();
    }
    if (!ctx.vehicleTypes) { say('Xe này khoá cổ rồi.', 'This one is locked.'); return; }
    for (let r = 0; r <= 5; r += 0.5) for (let k = 0; k < 12; k++) {
      const x = state.x + Math.cos(k * Math.PI / 6) * r, z = state.z + Math.sin(k * Math.PI / 6) * r;
      if (city.colliders.query(x, z, 0.9).some((o) => x > o.minx - 0.8 && x < o.maxx + 0.8 && z > o.minz - 0.8 && z < o.maxz + 0.8 && o.miny < 1.6) ||
        (city.waterAt && city.waterAt(x, z))) continue;
      const v = ctx.vehicleTypes.scooter({ x, z, heading: clearHeading(x, z, state.heading) });
      v._borrowed = true;
      borrowV = v;
      // its own tank: remembered per parking spot (no refilling by re-borrowing),
      // otherwise 25–60% fresh
      let rec = null;
      if (bFuel) {
        for (const q of borrowSpots) if ((q.x - x) ** 2 + (q.z - z) ** 2 < 16) { rec = q; break; }
        if (!rec) { rec = { x, z, f: bFuel.tankOf(v) * (0.25 + 0.35 * Math.random()) }; borrowSpots.push(rec); if (borrowSpots.length > 40) borrowSpots.shift(); }
        bFuel.setFuel(v, rec.f);
      }
      v._borrowSpot = rec;
      // healthy tyres for the loan; our own flat tyre waits for us at home
      if (bNail) { borrowFlat = bNail.isFlat(); bNail.fixFlat(); }
      mountBorrowed(ctx, true);
      return;
    }
  }
  // the direction with the most free road in front (the wished one wins a tie)
  function clearHeading(x, z, want) {
    let best = want, far = -1;
    for (let k = 0; k < 16; k++) {
      const h = want + ((k + 1) >> 1) * (k & 1 ? 1 : -1) * Math.PI / 8, sx = Math.sin(h), sz = Math.cos(h);
      let d = 1.5;                       // touching a wall already: look beyond arm's length
      for (; d < 14; d += 1) {
        const X = x + sx * d, Z = z + sz * d;
        if ((city.waterAt && city.waterAt(X, Z)) || city.colliders.query(X, Z, 0.8).some((o) => X > o.minx - 0.6 && X < o.maxx + 0.6 && Z > o.minz - 0.6 && Z < o.maxz + 0.6 && o.miny < 1.6 && o.maxy > 0.25)) break;
      }
      if (d > far + 0.5) { far = d; best = h; }
    }
    return best;
  }
  // the town ends some 170 m past its last streets: beyond is bare grass
  let edgeBox = null, edgeSaid = -99;
  function townEdge(o, ctx) {
    if (!edgeBox) {
      const N = (city && city.roads && city.roads.nodes) || [];
      if (!N.length) return;
      edgeBox = [1e9, -1e9, 1e9, -1e9];
      for (const n of N) { edgeBox[0] = Math.min(edgeBox[0], n.x - 170); edgeBox[1] = Math.max(edgeBox[1], n.x + 170); edgeBox[2] = Math.min(edgeBox[2], n.z - 170); edgeBox[3] = Math.max(edgeBox[3], n.z + 170); }
    }
    const x = clamp(o.x, edgeBox[0], edgeBox[1]), z = clamp(o.z, edgeBox[2], edgeBox[3]);
    if (x === o.x && z === o.z) return;
    if (x !== o.x) o.vx = 0;
    if (z !== o.z) o.vz = 0;
    o.x = x; o.z = z;
    if (o.speed) o.speed *= 0.8;
    const now = player.camera.t || 0;
    if (Math.abs(now - edgeSaid) > 4) {
      edgeSaid = now;
      if (ctx && ctx.hud && ctx.hud.toast) ctx.hud.toast('Hết phố rồi — quay lại thành phố thôi', 'Edge of town — turn back', '#ffb74d');
    }
  }
  function attachVehicle(v, opts) {
    state.vehicle = v;
    player.ownRide = v;                       // the map shows where it was left (50_hud.js)
    v.state.occupied = true;
    state.onFoot = false;
    if (pchar) { if (pchar.hat) pchar.hat.visible = true; }
    else ch.wearHelmet();
    state.vx = state.vz = state.vy = 0;
    state.y = groundAt(state.x, state.z);   // deck-follow: mount at surface height
    state.radius = v.dims.r;
    player.camera.dist = Math.max(player.camera.dist, 5.0);
    // GOPY 23/12 (polish): vừa lên xe, máy quay phải ra sau xe ~1s để thấy
    // người/pax — orbit (:411) đặt camera sau anchor theo yaw, nên yaw = hướng
    // xe là camera ra sau đầu xe nhìn tới; snap để không bay qua. Trước đây
    // attach giữ nguyên góc orbit cũ, hay đứng trước đầu xe nên không thấy
    // khách. Chuột/auto-follow (:311) điều khiển lại bình thường ngay sau đó.
    // keepCam (LOI #70): startGame's spawn mount passes { keepCam: true } and
    // keeps the init orbit yaw — the perf gate budget was calibrated against
    // that spawn view, and it is the look the public build ships. Gameplay
    // mounts (KeyE, boats, phone, race, missions) keep the polish.
    if (!(opts && opts.keepCam)) {
      player.camera.yaw = v.state.heading;
      player.camera.snap = true;
    }
    resetMotion();
  }
  function detachVehicle() {
    const v = state.vehicle;
    if (!v) return;
    const h = v.state.heading;
    const lx = -Math.cos(h), lz = Math.sin(h);       // left of vehicle
    state.x = v.state.x + lx * (v.dims.r + 0.55);
    state.z = v.state.z + lz * (v.dims.r + 0.55);
    state.heading = h;
    state.onFoot = true;
    state.vehicle = null;
    if (pchar) { if (pchar.hat) pchar.hat.visible = false; }
    else ch.carryHelmet();
    state.radius = 0.35;
    v.state.occupied = false;
    // Dismount must leave the vehicle at rest: an unridden vehicle is never
    // stepped (only 30_player.js:882 calls v.update), so its vx/vz/speed would
    // stay frozen and resume the moment the player re-mounts -> a ghost glide.
    // Same reset as teleport (:410), death (:588) and the water net (:963).
    v.state.vx = v.state.vz = 0;
    v.state.speed = 0;
    state.vx = state.vz = state.vy = 0;
    state.y = groundAt(state.x, state.z);   // deck-follow: dismount at surface height
    resetMotion();
    player.camera.snap = true;
    state.noEnterT = 0.25;   // LOI code52 #4: 0.25 s before remount
    if (v === borrowV) endBorrow();         // code16: tank stays, flat goes home
  }

  // ---- riding visuals (natural-movement) ------------------------------------
  // The vehicle's model lives in group.children[0] ("body", 32_vehicles.js),
  // which rolls (turn lean), pitches (accel) and bobs (suspension).
  const _seatP = new THREE.Vector3();
  const riding = { acc: 0, prevSpd: 0, pitch: 0, roll: 0 };
  const vehicleBody = (v) => (v.group.children[0] && v.group.children[0].isObject3D) ? v.group.children[0] : v.group;
  const _lq = new THREE.Quaternion(), _lp = new THREE.Quaternion(), _lax = new THREE.Vector3();
  let leanBone = null;
  // Rotate `bone` by a world-space rotation (axis in vehicle frame), applied
  // in its parent's space so it works whatever the bone's local axes are.
  function rotBoneWorld(bone, axisLocalToVeh, ang, vq) {
    if (!bone || !bone.parent || Math.abs(ang) < 1e-5) return;
    _lax.copy(axisLocalToVeh).applyQuaternion(vq);
    _lq.setFromAxisAngle(_lax, ang);
    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(_lp);
    const inv = _qA.copy(_lp).invert();
    inv.multiply(_lq).multiply(_lp);
    bone.quaternion.premultiply(inv).normalize();
  }
  const AX_X = new THREE.Vector3(1, 0, 0), AX_Z = new THREE.Vector3(0, 0, 1);
  function riderLeanPose(v) {
    // upper body only (legs stay on the pegs): forward/back from accel,
    // extra roll into the turn. Runs after the mixer, before the arm IK.
    if (!pchar) {                       // boxy rig: torso Euler is ours
      ch.torso.rotation.set(0.12 + riding.pitch, 0, riding.roll);
      return;
    }
    if (!leanBone) leanBone = pchar.group.getObjectByName('Torso') ||
      pchar.group.getObjectByName('Spine') || pchar.group.getObjectByName('Chest');
    if (!leanBone) return;
    // a bone the clip does not key keeps our last write: restore its base
    // first so the overlay never accumulates frame over frame
    if (leanOut.ok && leanBone.quaternion.equals(leanOut.q)) leanBone.quaternion.copy(leanOut.base);
    leanOut.base.copy(leanBone.quaternion);
    const vb = vehicleBody(v);
    vb.getWorldQuaternion(_vq);
    // +X axis: +Y tips toward +Z (forward); +Z axis: + tips toward -X (rider's right)
    rotBoneWorld(leanBone, AX_X, riding.pitch, _vq);
    rotBoneWorld(leanBone, AX_Z, riding.roll, _vq);
    leanOut.q.copy(leanBone.quaternion); leanOut.ok = true;
  }
  const leanOut = { ok: false, q: new THREE.Quaternion(), base: new THREE.Quaternion() };

  player.attachVehicle = attachVehicle;
  player.detachVehicle = detachVehicle;
  player.teleport = function (x, z, heading) {
    state.x = x; state.z = z; state.y = groundAt(x, z);   // deck-follow
    if (heading !== undefined) state.heading = heading;
    state.vx = state.vz = state.vy = 0;
    state.onGround = true;
    const v = state.vehicle;
    if (v) {
      v.state.x = x; v.state.z = z;
      if (heading !== undefined) v.state.heading = state.heading;
      v.state.vx = v.state.vz = 0;
      v.state.speed = 0;
    }
    resetMotion();
    player.camera.snap = true;
    // State teleported but mesh not: the mesh would render one full frame
    // (the bust frame) far from state — up to ~140 m — before step() caught
    // up, and the interp snap guard could only fix it on the NEXT frame
    // (LOI #34, spin.py maxD 140.53). Write the same poses step() writes, so
    // render always sees mesh and state agree.
    if (player.group) {
      player.group.position.set(state.x, state.y, state.z);
      player.group.rotation.y = state.heading;
    }
    if (v && v.group) {
      v.group.position.set(v.state.x, v.state.y, v.state.z);
      v.group.rotation.y = v.state.heading;
    }
  };

  // ---- rider arm IK (user 2026-12-09: "tay không chạm vào tay lái xe") ------
  // The drive clip / boxy rider pose leaves the hands ~25-40 cm off the grip
  // tubes (measured: shoulder->grip 0.525 m vs arm reach 0.418 m). After the
  // mixer/pose writes arm rotations each frame, re-aim both arms with a
  // minimal-twist two-bone solve so the wrists land ON the grips (vehicle-
  // local ±0.225, 1.00, 0.31 — the 36_scooter.js TUBE() grip loop). Targets
  // beyond reach clamp to full extension: fingers still wrap the tube.
  const GRIPS = [new THREE.Vector3(-0.225, 1.00, 0.31), new THREE.Vector3(0.225, 1.00, 0.31)];
  // wrists for the two rideable bikes: above and behind their bars (32_vehicles.js), the palm lies on the grip
  const WRIST = { scooter: [0.98, 0.30], motor: [1.01, 0.25] };
  const _iw = [new THREE.Vector3(), new THREE.Vector3()];        // grips in world
  const _aS = new THREE.Vector3(), _aC = new THREE.Vector3(), _aH = new THREE.Vector3();
  const _aE = new THREE.Vector3(), _aD = new THREE.Vector3(), _aP = new THREE.Vector3();
  const _qA = new THREE.Quaternion(), _qB = new THREE.Quaternion(), _qC = new THREE.Quaternion();
  const _vq = new THREE.Quaternion();
  let ikBones = null;   // cached rig refs {up:[L,R], mid:[L,R], hand:[L,R]}
  // Q4 item 7: vehicle-command scratch — v.update() reads throttle/brake/
  // steer/boost synchronously and never retains the object, so one reusable
  // record replaces the per-frame literal in the ride branch below.
  const _cmd = { throttle: 0, brake: 0, steer: 0, boost: false };

  function aimBone(bone, childObj, dirW) {
    // Rotate `bone` so its (bone -> childObj) world axis points along dirW,
    // keeping the current twist: world-space delta conjugated into parent
    // space, premultiplied onto the local quaternion.
    bone.updateWorldMatrix(true, true);
    bone.getWorldPosition(_aS); childObj.getWorldPosition(_aC);
    _aC.sub(_aS);
    if (_aC.lengthSq() < 1e-10) return;
    _aC.normalize();
    _qB.setFromUnitVectors(_aC, dirW);                 // delta, world space
    bone.parent.getWorldQuaternion(_qC);               // Qp
    _qA.copy(_qC).invert();
    _qA.multiply(_qB).multiply(_qC);                   // Qp^-1 * delta * Qp
    bone.quaternion.premultiply(_qA).normalize();   // rounding error piles up frame after frame and swells the arm
  }

  function ikArm(upper, mid, handObj, gripW, side, vq) {
    // two-bone solve: shoulder S, elbow E, wrist H. Elbow on the pole side
    // (outward + down + back in vehicle space) so the arms bow like real
    // rider arms instead of folding backwards.
    upper.updateWorldMatrix(true, true);
    upper.getWorldPosition(_aS);
    mid.getWorldPosition(_aC);
    if (handObj) handObj.getWorldPosition(_aH);
    else { _aH.set(0, -0.28, 0); mid.localToWorld(_aH); }
    const L1 = _aS.distanceTo(_aC), L2 = _aC.distanceTo(_aH);
    if (L1 < 1e-4 || L2 < 1e-4) return;
    _aD.copy(gripW).sub(_aS);                          // shoulder -> grip
    const d = clamp(_aD.length(), Math.abs(L1 - L2) + 0.02, L1 + L2 - 0.02);
    _aD.normalize();
    _aP.set(0.8 * side, -0.45, -0.35).applyQuaternion(vq);   // pole direction
    _aP.addScaledVector(_aD, -_aP.dot(_aD));                  // make it ⟂ to dir
    if (_aP.lengthSq() < 1e-8) { _aP.set(0, 1, 0).cross(_aD); }  // degenerate
    _aP.normalize();
    const cosA = clamp((d * d + L1 * L1 - L2 * L2) / (2 * d * L1), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    _aE.copy(_aS).addScaledVector(_aD, L1 * cosA).addScaledVector(_aP, L1 * sinA);
    _aE.sub(_aS);
    if (_aE.lengthSq() < 1e-10) return;
    _aE.normalize();
    aimBone(upper, mid, _aE);                          // upper arm -> elbow
    // forearm -> grip, from the elbow's POST-aim world position
    mid.getWorldPosition(_aC);
    _aD.copy(gripW).sub(_aC);
    if (_aD.lengthSq() < 1e-10) return;
    _aD.normalize();
    aimBone(mid, handObj, _aD);
  }

  function riderArmIK(v) {
    if (!v || !v.group) return;
    const g = vehicleBody(v);         // body frame: grips lean with the bike
    v.group.updateMatrixWorld(true);  // stale-matrixWorld trap: refresh first
    group.updateMatrixWorld(true);    // rider pose was written earlier this frame
    g.getWorldQuaternion(_vq);
    const wr = pchar ? WRIST[v.type] : null;
    for (let i = 0; i < 2; i++) { _iw[i].copy(GRIPS[i]); if (wr) { _iw[i].x = i ? 0.24 : -0.24; _iw[i].y = wr[0]; _iw[i].z = wr[1]; } g.localToWorld(_iw[i]); }
    let up, mid, hand;
    if (pchar) {
      if (!ikBones) {
        const gb = (n) => pchar.group.getObjectByName(n);
        ikBones = { up: [gb('UpperArmL'), gb('UpperArmR')],
          mid: [gb('LowerArmL'), gb('LowerArmR')],
          hand: [gb('HandL'), gb('HandR')] };
      }
      up = ikBones.up; mid = ikBones.mid; hand = ikBones.hand;
    } else {
      if (!ikBones) ikBones = { up: [ch.armL.sh, ch.armR.sh],
        mid: [ch.armL.el, ch.armR.el], hand: [ch.armL.hand, ch.armR.hand] };
      up = ikBones.up; mid = ikBones.mid; hand = ikBones.hand;
    }
    if (!up[0] || !up[1] || !mid[0] || !mid[1]) return;
    for (let i = 0; i < 2; i++) {
      // nearest-grip assignment by the elbow's vehicle-local x sign: the
      // rig faces +Z (left = +X), but assignment-by-name broke when probes
      // mirrored sides — sign comparison is robust to either convention.
      mid[i].getWorldPosition(_aH); g.worldToLocal(_aH);
      const side = _aH.x >= 0 ? 1 : -1;
      ikArm(up[i], mid[i], hand[i], _iw[side > 0 ? 1 : 0], side, _vq);
      const fam = wr && lib && lib.driveHand && lib.driveHand[lib.templates[pchar.tplIdx].fam], keep = fam && fam[i ? 'R' : 'L'];
      if (keep && hand[i]) {                 // the palm stays flat on the bar whatever the arm did
        hand[i].parent.updateWorldMatrix(true, false);
        hand[i].parent.getWorldQuaternion(_qC).invert();
        hand[i].quaternion.copy(_qC).multiply(_vq).multiply(keep).normalize();
      }
    }
  }

  // ---- F/G visible swing overlay (user 2026-12-09 "bấm F/G → ko có hiện
  // tượng gì"): runs AFTER the mixer/pose writes so it wins the frame. Right
  // arm jab (punch) or right-leg kick with envelope k = sin(pi*progress) plus
  // a small forward lunge. pchar bones first, boxy rig fallback.
  let atkBones = null;
  function attackPose() {
    const kick = state.attackKind === 'kick';
    const dur = kick ? 0.38 : 0.26;
    const k = Math.sin(Math.PI * clamp(1 - state.attackT / dur, 0, 1));
    if (k <= 0.01) return;
    if (pchar) {
      if (!atkBones) {
        const gb = (n) => pchar.group.getObjectByName(n);
        atkBones = { ua: gb('UpperArmR'), la: gb('LowerArmR'), ua2: gb('UpperArmL'),
          torso: gb('Torso'), ul: gb('UpperLegR'), ll: gb('LowerLegR'), hips: gb('Hips') };
      }
      const b = atkBones;
      if (kick) {
        if (b.ul) b.ul.rotation.x = -1.15 * k;       // leg up + out front
        if (b.ll) b.ll.rotation.x = 0.30 * k;        // knee extends
        if (b.hips) b.hips.rotation.x = -0.18 * k;   // lean back a touch
        if (b.ua) { b.ua.rotation.x = 0.35 * k; }    // arms out for balance
        if (b.ua2) { b.ua2.rotation.x = 0.35 * k; }
      } else {
        if (b.ua) b.ua.rotation.x = -1.50 * k;       // right arm punches fwd
        if (b.la) b.la.rotation.x = -0.10 * k;       // elbow extends
        if (b.ua2) b.ua2.rotation.x = 0.45 * k;      // guard arm pulls back
        if (b.torso) b.torso.rotation.y = 0.30 * k;  // shoulder twirl
      }
    } else {
      if (kick) {
        ch.legR.hip.rotation.x = -1.15 * k;
        ch.legR.kn.rotation.x = 0.30 * k;
        ch.torso.rotation.x = -0.18 * k;
      } else {
        ch.armR.sh.rotation.x = -1.50 * k;
        ch.armR.el.rotation.x = -0.10 * k;
        ch.armL.sh.rotation.x = 0.45 * k;
        ch.torso.rotation.z = 0.30 * k;
      }
    }
    group.translateZ(0.10 * k);                      // small forward lunge
  }

  // ---- appearance swap (dual protagonists) ---------------------------------
  // player.setLook({ tpl, palette, hatColor }) replaces the rigged character
  // (35_chars template index + colours). Cached bone refs are dropped so IK,
  // attack and lean overlays re-resolve on the new skeleton. No-op without
  // the char lib (boxy fallback rig keeps its look). Returns true on success.
  player.setLook = function (look) {
    const lb = opts.lib || getLib();
    if (!lb || !look) return false;
    const nc = lb.spawn(look.tpl, { pose: 'stand', palette: look.palette,
      hat: 'helmet', hatColor: look.hatColor });
    if (pchar) { group.remove(pchar.group); pchar.mixer.stopAllAction(); pchar.dispose(); }
    pchar = nc;
    player.pchar = nc;
    nc.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    if (nc.hat) nc.hat.visible = !state.onFoot;
    ch.rig.visible = false;
    group.add(nc.group);
    ikBones = null; atkBones = null; leanBone = null; leanOut.ok = false;
    return true;
  };

  // ---- main update ---------------------------------------------------------
  player.update = function (dt, input, ctx) {
    input = input || EMPTY_INPUT;
    const cam = player.camera;
    const t = (cam.t += 0);
    // ---- death & respawn (user 2026-12-09: "Máu về 0 vẫn sống" was the bug) ----
    if (state.health <= 0 && !state.dead) {
      state.dead = true; state.deadT = 0;
      state.vx = state.vz = state.vy = 0;
      const v0 = state.vehicle;
      if (v0 && v0.state) { v0.state.speed = 0; v0.state.vx = v0.state.vz = 0; }
      const m0 = state.money || 0;
      // VIEC code48 #4: flat 45.000đ hospital fee, capped by what's in the wallet.
      const fee = Math.min(m0, 45000);
      state.money = m0 - fee;
      state._deathFee = fee;
      // VIEC 2026-12-28 (lỗi 16): hunger no longer drains HP — every collapse is
      // from a hit/fall/water, so the old "starved unconscious" wake line never fires
      state._deathHunger = false;
      // VIEC code48 #4: any job in progress fails through its normal fail path
      // (story failMission / missions finish(false)) — chapter progress untouched.
      let jobName = '';
      try {
        if (ctx && ctx.story && ctx.story.isActive && ctx.story.isActive()) {
          const inf = ctx.story.debug && ctx.story.debug.info ? ctx.story.debug.info() : null;
          jobName = (inf && inf.giverName) || '';
          // story api exposes giveUp() (phase active -> failMission); debug.fail
          // as fallback — there is no story.fail() on the public api.
          if (ctx.story.giveUp) ctx.story.giveUp();
          else if (ctx.story.debug && ctx.story.debug.fail) ctx.story.debug.fail();
        }
        if (ctx && ctx.missions && ctx.missions.active && ctx.missions.fail) ctx.missions.fail();
      } catch (e) { /* fail path must never block the death sequence */ }
      state._deathJob = jobName;
      // VIEC code48 #4: go down while wanted -> wake up with a clean record.
      try { if (ctx && ctx.police && ctx.police.clear) ctx.police.clear(); } catch (e) {}
      if (ctx && ctx.state) ctx.state.deaths = (ctx.state.deaths || 0) + 1;
      // VIEC code51 #11: fainting clears the screen — old toasts, the mission name
      // card and any running dialog/cutscene all go; the wake shows ONE merged notice.
      try { if (ctx && ctx.story && ctx.story.key) ctx.story.key({ code: 'Escape', repeat: false, target: document.body }); } catch (e) {}
      try { const c = document.getElementById('st-card'); if (c) c.style.display = 'none'; } catch (e) {}
      try { if (ctx && ctx.hud && ctx.hud.clearToasts) ctx.hud.clearToasts(); } catch (e) {}
      console.log('[death] health<=0 -> dead, fee', fee);
    }
    if (state.dead) {
      input.mouseDx = 0; input.mouseDy = 0;   // consume even while down
      state.deadT += dt;
      if (state.deadT > 2.0) {   // VIEC code48 #4: 2 s dark screen, then wake
        state.dead = false; state.health = 60;   // VIEC code48 #4: wake at 60
        // VIEC code51 #4: EVERY collapse wakes with belly >= 50 (keep if higher), so
        // a starving player can never faint-loop right at the hospital gate
        if (typeof state.fed !== 'number' || state.fed < 50) state.fed = 50;
        state.stamina = 100; state.staminaLock = false;
        // VIEC code48 #4: EVERY death wakes at the hospital gate by Hoan Kiem
        // lake (no shore/rail special cases any more) — it is open sidewalk, so
        // repeated knock-downs can never loop into a hazard.
        const hp = (ctx && ctx.hosp) || LAYOUT.hosp;
        const rv = state.vehicle;
        if (rv && rv.onWater) {
          // boat: leave it on the water, wake on foot at the gate
          try { player.detachVehicle(); } catch (e) {}
        }
        state.x = hp.x; state.z = hp.z;
        state.heading = Math.PI;   // face away from the gate, into the street
        if (city && typeof city.groundY === 'function') state.y = city.groundY(state.x, state.z);
        // park the vehicle beside the gate ("xe dựng cạnh"); DEATH_RIDE_SHORE_
        // OVERWRITE: the ride sync copies the vehicle pos onto the rider next
        // frame, so the offset below also decides where the player stands.
        if (rv && rv.state && !rv.onWater) {
          rv.state.x = hp.x + 3; rv.state.z = hp.z + 1.5; rv.state.y = 0;
          rv.state.vx = rv.state.vz = 0; rv.state.speed = 0;
          if (rv.group) rv.group.position.set(rv.state.x, 0, rv.state.z);
        }
        state.onGround = true; state.vy = 0;
        const fee = state._deathFee || 0;
        const job = state._deathJob;
        // VIEC code51 #4/#11: ONE merged two-line notice on waking — line 1 depends
        // on whether the collapse was hunger (a bowl of cháo, fee or free), line 2
        // reminds about the unfinished job when there was one.
        const vnd = (n) => n.toLocaleString('vi-VN') + '₫';
        let line1;
        if (state._deathHunger) {
          line1 = fee > 0
            ? 'Đói quá ngất xỉu. Bệnh viện cho bát cháo, tính vào viện phí ' + vnd(fee) + '.'
            : 'Đói quá ngất xỉu. Bệnh viện cho bát cháo miễn phí. Lần sau nhớ ăn sáng nhé.';
        } else {
          line1 = 'Tỉnh dậy ở bệnh viện. ' +
            (fee > 0 ? 'Viện phí ' + vnd(fee)
                     : 'Bệnh viện cho nợ lòng tốt, không cho nợ tiền. May là lần này miễn phí.');
        }
        if (ctx && ctx.hud && ctx.hud.toast) {
          const vi = job ? line1 + '\n' + 'Nhiệm vụ dở dang. Khoẻ lại thì tới gặp ' + job + ' làm lại nhé.' : line1;
          ctx.hud.toast(vi, 'Woke up at the hospital.', '#9cf');
        }
        resetMotion();
        player.camera.snap = true;
      }
      return;   // frozen while down: no movement, no melee, no water net
    }
    // GOPY E (#58): unpaid fine — the police hold the vehicle for 5 s
    // ("bị giữ xe thêm 5 giây"). Movement frozen while the hold ticks down.
    if (state.bustHold > 0) {
      state.bustHold = Math.max(0, state.bustHold - dt);
      state.speed = 0;
      const rv = state.vehicle;
      if (rv && rv.state) { rv.state.speed = 0; rv.state.vx = 0; rv.state.vz = 0; }
      return;   // held: no movement, no melee
    }
    // damage watchdog + slow regen (batch 2026-12-09): ANY hp drop stamps
    // lastHurtT — works for impacts/water/trains without touching those
    // modules. VIEC code54 #4: ONE rule for everyone — after 6 s of calm,
    // +2.5 HP/s whether walking, standing or riding (was 12 s: players read
    // "no heal on foot, fast heal in car").
    if (state.health !== state._prevHp) {
      if (state.health < state._prevHp) {
        state.lastHurtT = cam.t;
        // VIEC code54 #4: first drop under 30 gets ONE hint line; re-arms only
        // after healing back to 60 so a scrape-fest cannot spam the toast
        if (state.health < 30 && state._prevHp >= 30 && !(state._hurtHint || 0) && ctx && ctx.hud && ctx.hud.toast) {
          state._hurtHint = 1;
          ctx.hud.toast('Đau quá. Nghỉ tay một lúc cho máu hồi, hoặc bấm B tìm chỗ ăn.',
            'Ouch — rest a moment to heal, or press B to find food.', '#ffb74d');
        }
      }
      if (state.health >= 60) state._hurtHint = 0;
      state._prevHp = state.health;
    }
    // VIEC code51 #2: rest heals normally, but a weak belly (fed <= 20) stops regen entirely
    if (state.health > 0 && state.health < 100 && cam.t - state.lastHurtT > 6 && !(typeof state.fed === 'number' && state.fed <= 20))
      state.health = Math.min(100, state.health + 2.5 * dt);
    // an empty belly wears the rider out too, at the walking rate (the on-foot rule is below)
    if (!state.onFoot && !state.dead && typeof state.fed === 'number' && state.fed <= 0 && typeof state.stamina === 'number')
      state.stamina = Math.max(0, state.stamina - 4 * dt);
    // mouse orbit (consume deltas so main can pass raw movementX/Y — from
    // pointer lock OR drag-orbit). lastMouseT makes the vehicle auto-follow
    // below yield to the user IMMEDIATELY and never fight it.
    if (input.mouseDx !== 0 || input.mouseDy !== 0) {
      // sens / invertY: player settings (addons/settings.js), default 1 / false
      const sens = cam.sens > 0 ? cam.sens : 1;
      cam.yaw -= input.mouseDx * 0.0026 * sens * (cam.invertX ? -1 : 1);   // mouse right looks right (yaw grows to the left)
      cam.pitch = clamp(cam.pitch + input.mouseDy * 0.0022 * sens * (cam.invertY ? -1 : 1), 0.06, 1.25);
      cam.lastMouseT = cam.t;
      input.mouseDx = 0; input.mouseDy = 0;
    }
    // LOI code52 #2: hard pitch clamp every frame (an external tool can write
    // an out-of-range pitch, e.g. negative -> camera below head "stuck looking
    // up at rooftops") and, on foot, after 1.5 s of moving without mouse input
    // ease the pitch back to the standard chase angle so the view self-levels.
    cam.pitch = clamp(cam.pitch, 0.06, 1.25);
    if (state.onFoot && state.speed > 0.6 && cam.t - cam.lastMouseT > 1.5)
      cam.pitch += (0.32 - cam.pitch) * (1 - Math.exp(-1.4 * dt));
    if (input.zoom) cam.dist = clamp(cam.dist + input.zoom * 0.004, 2.4, 12);

    // gate-1 camera shake: collision code drops {t,speed,x,z,kind} into
    // state.impact on significant hits. A NEW t = a new impact (event-like);
    // arm a short damped shake, amplitude proportional to impact speed.
    // Decay runs on the fixed step, so it is deterministic under __demoStep.
    const imp = ctx && ctx.state ? ctx.state.impact : null;
    if (imp && imp.t !== cam.lastImpactT) {
      cam.lastImpactT = imp.t;
      const sp = Math.abs(imp.speed || 0);
      if (sp > 0.5) {
        cam.shakeDur = clamp(0.22 + sp * 0.012, 0.25, 0.5);    // <= 0.5 s
        cam.shakeT = cam.shakeDur;
        cam.shakeAmp = clamp(0.03 + sp * 0.016, 0.03, 0.3);    // metres
        cam.shakeSeed = Math.random() * 100;
      }
    }
    if (cam.shakeT > 0) cam.shakeT = Math.max(0, cam.shakeT - dt);

    const ap = player.autopilot;
    const apCmd = ap && ap.on ? ap.cmd : null;

    if (state.onFoot) {
      // --- movement relative to camera yaw ---
      let F, S, run;
      if (apCmd) {
        F = clamp(apCmd.throttle, -1, 1);
        S = clamp(apCmd.steer, -1, 1);
        run = apCmd.throttle > 0.7;
      } else {
        F = (input.f ? 1 : 0) - (input.b ? 1 : 0);
        S = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        run = !!input.run;
      }
      const cfx = Math.sin(cam.yaw), cfz = Math.cos(cam.yaw);
      // screen-RIGHT vector = (−cfz, cfx). (cfz,−cfx) pointed screen-LEFT —
      // that mirrored A/D strafe vs the camera (user report 2026-12-09).
      const rtx = -cfz, rtz = cfx;
      let mx = cfx * F + rtx * S, mz = cfz * F + rtz * S;
      const ml = Math.hypot(mx, mz);
      if (ml > 0.01) { mx /= ml; mz /= ml; }
      // stamina (batch 2026-12-09): sprinting drains, resting refills; an
      // empty battery locks the sprint out until 30 so the bar can't strobe
      // at the edge. Drain uses the PRE-lock intent, so holding Shift with an
      // empty bar keeps it pinned at 0 (no regen oscillation) — release to
      // recover. Autopilot (demo recordings) ignores stamina.
      if (!apCmd) {
        // VIEC 2026-12-28 (lỗi 14 + luật mới): NO hidden ceiling, NO belly block —
        // sprint works whenever stamina > 0. Drain while running; refill while
        // resting AND the belly (NO) is above 20; NO 1..20 holds steady; NO 0
        // sinks stamina slowly to 0. Empty bar -> one "hết hơi" line + lock until 30.
        const wantRun = run;
        const fedV = typeof state.fed === 'number' ? state.fed : 100;
        const moving = ml > 0.01 && state.onGround && Math.hypot(state.vx, state.vz) > 2.5;
        if (wantRun && moving) state.stamina = clamp(state.stamina - 10 * dt, 0, 100);
        else if (fedV > 20) state.stamina = clamp(state.stamina + 14 * dt, 0, 100);
        else if (fedV <= 0) state.stamina = Math.max(0, state.stamina - 4 * dt);
        if (state.stamina <= 0.5) {
          if (!state.staminaLock && ctx && ctx.hud && ctx.hud.toast)
            ctx.hud.toast(fedV > 20 ? 'Hết hơi rồi. Uống gì đó hoặc đứng nghỉ một lát.' : 'Hết hơi rồi, mà bụng đói thì nghỉ cũng không lại sức. Kiếm gì ăn đi.',
              fedV > 20 ? 'Out of breath — drink something or rest a while' : 'Out of breath, and resting will not help on an empty belly. Go eat something.', '#ffb35c');
          state.staminaLock = true;
        } else if (state.stamina >= 30) state.staminaLock = false;
        if (state.staminaLock) run = false;
      }
      const spd = ml > 0.01 ? (run ? TUN.run : TUN.walk) : 0;
      // natural-movement: acceleration-limited velocity (start/stop inertia)
      // instead of a near-instant exponential. Ground accel 16 m/s^2 (sprint
      // in ~0.3 s), braking 18 m/s^2, weak air control; the accel eases out
      // over the last ~1 m/s so arrival at cruise speed has no jerk.
      {
        const tvx = mx * spd, tvz = mz * spd;
        const dvx = tvx - state.vx, dvz = tvz - state.vz;
        const dl = Math.hypot(dvx, dvz);
        if (dl > 1e-6) {
          const gaining = spd > 0 && (tvx * state.vx + tvz * state.vz) >= -0.01;
          let A = !state.onGround ? 4 : gaining ? 16 : 18;
          A *= clamp(dl / 1.2 + 0.25, 0.25, 1);
          const k = Math.min(1, A * dt / dl);
          state.vx += dvx * k; state.vz += dvz * k;
        }
      }
      // rate-limited, eased turning: yaw rate chases a proportional target
      // (ease-in) and is capped (pivot fast at rest, wider arcs at a sprint)
      {
        let wantRate = 0;
        if (ml > 0.01) wantRate = angDiff(state.heading, Math.atan2(mx, mz)) * 7;   // critically damped w/ k=28
        const sp0 = Math.hypot(state.vx, state.vz);
        const maxRate = lerp(11.5, 7.5, clamp(sp0 / TUN.run, 0, 1));
        wantRate = clamp(wantRate, -maxRate, maxRate);
        loco.yawRate += (wantRate - loco.yawRate) * (1 - Math.exp(-28 * dt));
        state.heading += loco.yawRate * dt;
      }
      state.speed = Math.hypot(state.vx, state.vz);

      // jump
      const jumpNow = apCmd ? false : !!input.jump;
      if (jumpNow && !prevJump && state.onGround) { state.vy = TUN.jump; state.onGround = false; }
      prevJump = jumpNow;
      if (!state.onGround) {
        state.vy -= 16 * dt;
        state.y += state.vy * dt;
        // deck-follow: land on the surface underfoot (bridge decks), not 0
        const gyl = groundAt(state.x, state.z);
        if (state.y <= gyl) {
          // landing squash amplitude from impact speed (natural-movement)
          loco.landAmp = clamp(-state.vy / 9, 0.25, 1); loco.landT = LAND_DUR;
          state.y = gyl; state.vy = 0; state.onGround = true;
        }
      }

      state.x += state.vx * dt;
      state.z += state.vz * dt;
      townEdge(state, ctx);
      const hitInfo = { kind: 'wall', speed: 0, x: state.x, z: state.z };
      // walking on the spot for a second among crates and parked bikes: they give way
      if (!(input.f || input.b || input.left || input.right) || Math.hypot(state.x - footX, state.z - footZ) > 0.8) { footX = state.x; footZ = state.z; footT = 0; }
      else footT += dt;
      if (footT > 1) state.squeeze = 0.8;
      else if (state.squeeze > 0 && !state.inSoft) state.squeeze -= dt;
      const hit = collideCircle(state, 0.35, hitInfo);
      if (hit > 0) {
        state.vx *= 0.4; state.vz *= 0.4;
        if (hit > 1.2) applyImpact(ctx, state, hitInfo);   // bump: sound + camera contract
      }
      if (knock && state.speed > 3) knock.checkCircle(state.x, state.z, 0.5, state.speed);

      // ---- melee: F = punch, G = kick (user 2026-12-09 "đấm, đá... ra tiền") ----
      // Edge-triggered like E. Cone hit-test against traffic peds, aimed by
      // CAMERA forward (standing still: heading is stale, camera is truth).
      if ((input.punch && !prevPunch) || (input.kick && !prevKick)) {
        const kick = !!(input.kick && !prevKick);
        const mult = kick ? 1.6 : 1;
        const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
        // face the swing (user 2026-12-09 "F/G → không có hiện tượng gì"):
        // heading snaps to camera-forward so a whiff still SHOWS the aim
        state.heading = Math.atan2(fx, fz);
        loco.yawRate = 0;
        // arm the visible swing overlay (attackPose, end of update)
        state.attackT = kick ? 0.38 : 0.26;
        state.attackKind = kick ? 'kick' : 'punch';
        const reach = (state.weapon === 'stick' ? 3.0 : 2.1) * (kick ? 1.15 : 1);
        const pl = (ctx && ctx.traffic && ctx.traffic.peds) || null;
        let best = -1, bestD = 1e9;
        if (pl) for (let i = 0; i < pl.length; i++) {
          const q = pl[i];
          if (q.down > 0) continue;
          const dx = q.x - state.x, dz = q.z - state.z;
          const d = Math.hypot(dx, dz);
          if (d > reach || d >= bestD) continue;
          if (d > 0.01 && (dx * fx + dz * fz) / d < 0.15) continue;  // in front only
          best = i; bestD = d;
        }
        if (best >= 0 && ctx.traffic.hitPed(best, state.x, state.z, mult)) {
          // combo chain (batch 2026-12-09): hits within 2.5 s stack +15% each
          if (cam.t - state.comboT > 2.5) state.combo = 0;
          state.combo++; state.comboT = cam.t;
          const cmb = 1 + 0.15 * (state.combo - 1);
          let amt = 4000 + Math.floor(Math.random() * 12000);
          amt = Math.round(amt * mult * (state.weapon === 'stick' ? 2 : 1) * cmb / 1000) * 1000;
          state.money = (state.money || 0) + amt;
          if (ctx.police && ctx.police.addHeat) ctx.police.addHeat(0.08);  // assault!
          if (ctx.audio && ctx.audio.impact) ctx.audio.impact('ped', 9);
          if (ctx.hud && ctx.hud.toast) {
            const ctag = state.combo >= 2 ? 'COMBO ×' + state.combo + ' — ' : '';
            ctx.hud.toast(ctag + (kick ? 'Đá' : 'Đấm') + ' một người, giật được ví ' + amt.toLocaleString('en-US') + '₫.',
              ctag + (kick ? 'Kicked' : 'Punched') + ' a pedestrian, lifted ' + amt.toLocaleString('en-US') + 'đ.', '#ffd24a'); // VIEC code48 #7
          }
        } else {
          // whiff feedback (user 2026-12-09 "bấm F/G → ko có hiện tượng gì"):
          // whoosh + tiny cam shake; the heading snap above is the visible cue.
          if (ctx.audio && ctx.audio.impact) ctx.audio.impact('prop', 5);
          cam.shakeAmp = Math.max(cam.shakeAmp || 0, 0.015);
          cam.shakeDur = 0.12; cam.shakeT = 0.12;
        }
      }
      prevPunch = !!input.punch; prevKick = !!input.kick;

      // deck-follow (bridge fix): stay glued to the surface underfoot — walk
      // up ramps/decks, and step off edges (drop > 0.35 m) into a real fall
      if (state.onGround) {
        const gy = groundAt(state.x, state.z);
        if (gy >= state.y) state.y = gy;
        else if (state.y - gy > 0.35) state.onGround = false;
        else state.y = gy;
      }

      // walk cycle: real rig clips keyed by speed (playbackRate = mps/base
      // kills foot-slide); boxy rig keeps the procedural pose + bob
      const runF = clamp((state.speed - TUN.walk) / (TUN.run - TUN.walk), 0, 1);
      // body lean (natural-movement): roll into turns ~ yawRate*speed, pitch
      // forward when accelerating / back when braking; landing squash.
      loco.accF += ((state.speed - loco.prevSpd) / Math.max(dt, 1e-4) - loco.accF) * (1 - Math.exp(-10 * dt));
      loco.prevSpd = state.speed;
      const onG = state.onGround;
      loco.lean = damp(loco.lean, onG ? clamp(-loco.yawRate * state.speed * 0.022, -0.16, 0.16) : 0, 9, dt);
      loco.pitch = damp(loco.pitch, onG ? clamp(loco.accF * 0.011, -0.09, 0.11) + runF * 0.04 : 0, 8, dt);
      let sq = 0;
      if (loco.landT > 0) {
        loco.landT = Math.max(0, loco.landT - dt);
        const u = 1 - loco.landT / LAND_DUR;              // 0 -> 1
        sq = Math.sin(Math.PI * u) * 0.11 * loco.landAmp;  // exactly 0 at end
      }
      // step-up/down smoothing: y snaps (collision truth), mesh eases after
      if (onG && Math.abs(state.y - loco.prevY) > 0.04 && Math.abs(state.y - loco.prevY) < 0.6)
        loco.yOff -= state.y - loco.prevY;
      loco.prevY = state.y;
      loco.yOff = Math.abs(loco.yOff) < 1e-4 ? 0 : loco.yOff * Math.exp(-14 * dt);
      group.scale.set(1 + sq * 0.45, 1 - sq, 1 + sq * 0.45);
      group.rotation.set(loco.pitch, state.heading, loco.lean);
      if (pchar) {
        // hysteresis on clip choice so a speed hovering at a threshold does
        // not flicker between clips; 35_chars keeps foot phase on the switch
        const s0 = state.speed, cp = pchar.pose;
        let pose;
        if (s0 < (cp === 'stand' ? 0.3 : 0.15)) pose = 'stand';
        else if (s0 < (cp === 'jog' || cp === 'run' ? TUN.walk + 0.2 : TUN.walk + 0.5)) pose = 'walk';
        else if (s0 < (cp === 'run' ? TUN.run - 0.9 : TUN.run - 0.6)) pose = 'jog';
        else pose = 'run';
        pchar.setPose(pose);
        pchar.setSpeed(state.speed);
        group.position.set(state.x, state.y + loco.yOff, state.z);
      } else {
      const stride = lerp(0.85, 1.45, runF);
      phase += (state.speed / stride) * Math.PI * 2 * dt;
      const amp = state.speed > 0.05 ? lerp(0.5, 0.95, runF) : 0;
      poseCharacter(ch, {
        phase, amp, runF, air: !state.onGround, t: cam.t, rider: false,
      });
      // body bob + ground placement
      const bob = state.onGround ? Math.abs(Math.sin(phase)) * 0.045 * (amp / 0.95) : 0;
      group.position.set(state.x, state.y + bob + loco.yOff, state.z);
      }

      // enter vehicle (edge-triggered; LOI code52 #4: keydown taps counted so
      // quick double-presses register, and a 0.25 s cooldown after dismount
      // prevents an immediate remount)
      if (state.noEnterT > 0) state.noEnterT -= dt;
      const tapped = input.enterTap > 0, enterNow = !!input.enter || tapped;
      if (input.enterTap) input.enterTap = 0;
      if ((tapped || (enterNow && !prevEnter)) && !(state.noEnterT > 0)) {
        const near = vehiclesNear(state.x, state.z, 2.5);
        if (near.length) {
          attachVehicle(near[0]);
          // code16: walking onto the leftover borrowed bike keeps the loan's
          // healthy tyres (our flat stays suppressed only while we ride it)
          if (near[0] === borrowV && bNail && borrowFlat) bNail.fixFlat();
        } else {
          borrowParked(ctx);
        }
      }
      prevEnter = enterNow;
    } else {
      // --- in vehicle ---
      const v = state.vehicle;
      if (!v) {
        state.onFoot = true; state.vehicle = null;
        if (pchar) { if (pchar.hat) pchar.hat.visible = false; }
        else ch.carryHelmet();
      }
      else {
        if (apCmd) {
          // boost stays falsy here: the old literal had no boost key at all
          _cmd.throttle = apCmd.throttle; _cmd.steer = apCmd.steer;
          _cmd.brake = apCmd.brake; _cmd.boost = false; _cmd.hold = false;
        } else {
          _cmd.throttle = input.f ? 1 : 0;
          _cmd.brake = (input.b || input.brake) ? 1 : 0;
          _cmd.hold = !!input.brake && !input.b;
          // heading+ = screen-LEFT (forward=(sin h,cos h), cam behind looks
          // +Z, screen-right = −X). So input.left must drive steer +1 — the
          // old mapping mirrored the wheel (user report 2026-12-09).
          _cmd.steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
          _cmd.boost = !!input.run;   // nitro (batch 2026-12-09): Shift while riding
        }
        v.update(dt, _cmd);
        // wedged (a bike only steers while it rolls): the rider walks it round on the spot
        // once wedged, A/D alone turns it as well
        if (apCmd || Math.abs(v.state.speed) >= 0.6) wedged = 0;
        else if ((_cmd.throttle > 0 || _cmd.brake > 0) && !_cmd.hold) wedged += dt;
        if (wedged > 0.5 && _cmd.steer) v.state.heading += _cmd.steer * 1.3 * dt;
        // pushing for 1.4 s without leaving a 2.5 m circle: pavement clutter gives way,
        // at walking pace, until the bike stands clear of it (32_vehicles.js collideCircle)
        const q = v.state;
        if (!(_cmd.throttle > 0 || _cmd.brake > 0) || _cmd.hold || Math.hypot(q.x - stuckX, q.z - stuckZ) > 2.5) { stuckX = q.x; stuckZ = q.z; stuckT = 0; }
        else stuckT += dt;
        if (stuckT > 1.4) q.squeeze = 1.5;
        else if (q.squeeze > 0 && !q.inSoft) q.squeeze -= dt;
        // squeeze pace limit — LOI ch41: hold the whole squeeze window, not just
        // inSoft frames. The old clamp let the bike build ~8-10 m/s in the gap
        // right behind a stall box (no soft overlap in those frames) and slam
        // the next hard box: "kẹt mà vẫn mất máu oan".
        if (q.squeeze > 0) { const m = Math.hypot(q.vx, q.vz); if (m > 5) { q.vx *= 5 / m; q.vz *= 5 / m; } }
        // q49 E: corner jam — pressed throttle/brake, ~no movement, and a hard
        // blocker touching us: after 2 s shove the car toward free space.
        if (jamCd > 0) jamCd -= dt;
        const pressing = _cmd.throttle > 0 || (_cmd.brake > 0 && !_cmd.hold);
        if (pressing && Math.abs(q.speed) < 0.6) {
          if (Math.hypot(q.x - jamX, q.z - jamZ) > 0.6) { jamX = q.x; jamZ = q.z; jamT = 0; }
          else jamT += dt;
          if (jamT > 2 && jamCd <= 0) {
            const R = v.dims.r || 0.9;
            let touching = false;
            const hits = city.colliders.query(q.x, q.z, R + 0.6) || [];
            // q49 E4: +0.05 slack — the bike rests at EXACTLY R from the face
            // (collideCircle parks it there), so a strict > fails by epsilon
            // and the jam never fires (-418,491 heading pi)
            const T = R + 0.05;
            for (const o of hits) {
              if (o.miny > 1.6 || o.maxy < 0.3 || o.vis === 0) continue;
              if (q.x > o.minx - T && q.x < o.maxx + T && q.z > o.minz - T && q.z < o.maxz + T) { touching = true; break; }
            }
            if (touching) { jamShove(q, city, v); jamT = 0; jamCd = 1.5; }
            else jamT = 0;                          // stopped in the open (lights): leave it alone
          }
        } else jamT = 0;
        // nose against something and the throttle held: say how to get out
        nosed = _cmd.throttle > 0 && !apCmd && v.state.speed < 0.6 ? nosed + dt : 0;
        if (nosed > 1.5) {
          nosed = -12;
          if (ctx && ctx.hud && ctx.hud.toast) ctx.hud.toast('Vướng rồi — giữ ↓ để lùi, kèm ← → để quay đầu xe', 'Blocked — hold ↓ to back out, with ← → to turn round', '#ffb74d', { corner: true });
        }
        const vs = v.state;
        // vehicle-vs-vehicle (other REAL bodies): resolve before syncing to state
        const vhit = collideVehicleBodies(vs, v.dims.r);
        if (!v.onWater) townEdge(vs, ctx);
        state.x = vs.x; state.z = vs.z; state.y = vs.y;
        state.heading = vs.heading; state.speed = vs.speed;
        // vx/vz are NOT derived from position, so they have to be copied here
        // too. attachVehicle() zeroes them (:329) and nothing in this ride
        // branch integrates them (the walk controller that owns them lives in
        // the onFoot branch above), so they stay 0 for the entire ride.
        // Readers that treat ps.vx/ps.vz as the real velocity - 34_police.js
        // :231 -> chaserThink():159 lookahead target px + pvx*0.8,
        // addons/bulky.js:277 debris spawn - therefore saw a rider standing
        // still at 20 m/s and lost the whole 0.8 s intercept lead (~16 m).
        // pursuit.js:171 and 33_crowd.js:805 already dodge it by preferring
        // ps.vehicle.state.vx; addons/nails.js:446 carries a NOTE about this.
        state.vx = vs.vx; state.vz = vs.vz;
        state.radius = v.dims.r;
        state.aabb.minX = vs.aabb.minX; state.aabb.maxX = vs.aabb.maxX;
        state.aabb.minZ = vs.aabb.minZ; state.aabb.maxZ = vs.aabb.maxZ;
        // gate-1 consequences: static crash (vs._hit surfaced by vehicle.update)
        // + ramming another real vehicle. applyImpact throttles + writes the
        // GH.state.impact camera contract, health loss, police heat and sound.
        if (vs._hit) { applyImpact(ctx, state, vs._hit); vs._hit = null; }
        if (vhit) applyImpact(ctx, state, vhit);
        // Rider sits on the seat anchor. 35_chars.js retargets clips to
        // quaternion-only, so the drive clip's hips do NOT drop toward the
        // seat — compensate 0.81 below the seat anchor (hips land ~8cm on it).
        // If the lib restores root motion / applies DRIVE_DROP internally,
        // change back to 0.42.
        // Rider rides the vehicle BODY frame (natural-movement): the body
        // group carries the turn lean, accel pitch and suspension bob, so the
        // rider now leans/bobs with the bike instead of staying bolt upright.
        // Rider origin = seat anchor, 10 cm toward the bars (batch 2026-12-09:
        // the drive clip's arms are ~10 cm short; arm IK closes the rest) and
        // 0.81 below the seat (35_chars retargets quaternion-only, so the
        // drive clip's hips do not drop; boxy rig uses 0.78).
        const vb = vehicleBody(v);
        vb.updateWorldMatrix(true, false);
        _seatP.set(v.seatLocal.x, v.seatLocal.y - (pchar ? 0.81 : 0.78), v.seatLocal.z + 0.10);
        vb.localToWorld(_seatP);
        if (pchar) {
          pchar.setPose('drive');
          pchar.setSpeed(vs.speed);
        } else {
          poseCharacter(ch, { phase: 0, amp: 0, runF: 0, air: false, t: cam.t, rider: true });
        }
        group.position.copy(_seatP);
        // getWorldQuaternion writes the group's OWN quaternion, firing
        // onQuaternionChange -> rotation.setFromQuaternion: past 90 degrees of
        // body yaw that re-derives rotation.x/y/z as x = z = PI (same trap
        // main.js irpRestore documents). While mounted the group is
        // quaternion-driven and its Euler is vestigial, so suppress the
        // callback -- a poisoned Euler fed irpAdopt/r1 and mirrored every
        // rotation.y write stacked on top of it (LOI #35 rider-mesh mirror).
        const gq = group.quaternion, gcb = gq._onChangeCallback;
        gq._onChangeCallback = NO_SYNC;
        vb.getWorldQuaternion(gq);
        gq._onChangeCallback = gcb;
        group.scale.set(1, 1, 1);
        // torso lean drivers: smoothed longitudinal accel (forward on gas,
        // back on brake) and extra roll into the turn on top of the bike's
        riding.acc += ((vs.speed - riding.prevSpd) / Math.max(dt, 1e-4) - riding.acc) * (1 - Math.exp(-6 * dt));
        riding.prevSpd = vs.speed;
        riding.pitch = damp(riding.pitch, clamp(riding.acc * 0.028, -0.2, 0.16), 7, dt);
        riding.roll = damp(riding.roll, (vs.lean || 0) * 0.6, 8, dt);
        player.riderLean = riding.pitch;

        // engine audio hook (every frame while driving)
        if (ctx && ctx.audio && ctx.audio.engine)
          ctx.audio.engine(v.type, vs.speed, Math.max(vs.throttle, vs.brake ? -0.4 : 0));

        // exit vehicle (edge-triggered; tap-counted like mount, LOI code52 #4)
        const tapped = input.enterTap > 0, enterNow = !!input.enter || tapped;
        if (input.enterTap) input.enterTap = 0;
        if (tapped || (enterNow && !prevEnter)) detachVehicle();
        prevEnter = enterNow;
      }
    }

    // ---- borrowed-bike cleanup (code16): 2 Hz, only while one exists --------
    // Gone once the player is > 60 m away AND it is out of sight; the ridden
    // one (distance ~0) is never touched.
    if (borrowV) {
      borrowT += dt;
      if (borrowT > 0.5) {
        borrowT = 0;
        const bs = borrowV.state;
        if ((bs.x - state.x) ** 2 + (bs.z - state.z) ** 2 > 3600 && !borrowInView(ctx)) cleanBorrow();
      }
    }

    // ---- water safety net (water-fix, gate 1) ------------------------------
    // The player must NEVER stand on water. Shore colliders in 20_city.js
    // block normal movement; this net covers teleports/spawns/collision bugs
    // (and works even while the normAABB lowercase-key bug keeps colliders
    // dead). Teleport to the nearest shore (city.shoreNear), bail out on foot
    // — the vehicle is pushed ashore too so it is not left in the water —
    // and take drown damage. waterRespawns counts events for tests/HUD.
    { // waterRespawns starts at 0 (mandate); the net below increments it
      const gs0 = (ctx && ctx.state) ||
        (typeof window !== 'undefined' && window.GH ? window.GH.state : null);
      if (gs0 && gs0.waterRespawns === undefined) gs0.waterRespawns = 0;
    }
    // boats (addons/boats.js) are vehicles with onWater = true: riding one on
    // the water is not "falling in", so the net skips them.
    if (city && typeof city.waterAt === 'function' &&
        !(state.vehicle && state.vehicle.onWater) &&
        city.waterAt(state.x, state.z, state.y)) {
      const sh = typeof city.shoreNear === 'function'
        ? city.shoreNear(state.x, state.z) : null;
      const nx = sh ? sh.x : state.x, nz = sh ? sh.z : state.z;
      const v = state.vehicle;
      if (v) {                       // was riding: push the vehicle ashore, drop it
        v.state.x = nx; v.state.z = nz; v.state.y = 0;
        v.state.vx = v.state.vz = 0; v.state.speed = 0;
        v.state.occupied = false;
        if (v.group) v.group.position.set(nx, 0, nz);
      }
      state.vehicle = null;
      state.onFoot = true;
      if (pchar) { if (pchar.hat) pchar.hat.visible = false; }
      else ch.carryHelmet();
      state.x = nx; state.z = nz; state.y = 0;
      state.vx = state.vz = state.vy = 0;
      state.onGround = true;
      state.radius = 0.35;
      state.aabb.minX = nx - 0.35; state.aabb.maxX = nx + 0.35;
      state.aabb.minZ = nz - 0.35; state.aabb.maxZ = nz + 0.35;
      state.health = clamp((state.health === undefined ? 100 : state.health) - 10, 0, 100);
      const gs = (ctx && ctx.state) ||
        (typeof window !== 'undefined' && window.GH ? window.GH.state : null);
      if (gs) {
        if (gs.waterRespawns === undefined) gs.waterRespawns = 0;
        gs.waterRespawns++;
        // toast throttled to one per 3 s of cam time (a stuck respawn chain
        // must not spam the HUD); the console log fires on every event.
        if (!cam.waterToastT || cam.t - cam.waterToastT > 3) {
          cam.waterToastT = cam.t;
          if (ctx && ctx.hud && ctx.hud.toast)
            ctx.hud.toast('Rơi xuống nước! −10 máu', 'Fell into the water! −10 HP');
        }
      }
      console.log('[water] respawn -> shore', nx.toFixed(1), nz.toFixed(1),
        'health', state.health, 'waterRespawns', gs ? gs.waterRespawns : '?');
      resetMotion();
      group.position.set(state.x, state.y, state.z);
      group.rotation.set(0, state.heading, 0);
      player.camera.snap = true;
    }

    // scarf trail simulation (local space of torso; boxy rig only)
    if (!pchar) {
    const wind = clamp(state.speed / TUN.run, 0, 1);
    let prevX = 0, prevY = 0.52, prevZ = -0.12;
    for (let i = 0; i < ch.scarfSegs.length; i++) {
      const s = ch.scarfSegs[i];
      const tx = prevX + Math.sin(cam.t * 7 + i * 1.4) * 0.045 * (0.3 + wind);
      const ty = prevY - 0.045 - wind * 0.02;
      const tz = prevZ - 0.09 - wind * 0.22;   // hug the back; fly back when moving
      const k = 1 - Math.exp(-13 * dt);
      s.px += (tx - s.px) * k; s.py += (ty - s.py) * k; s.pz += (tz - s.pz) * k;
      s.mesh.position.set(s.px, s.py, s.pz);
      prevX = s.px; prevY = s.py; prevZ = s.pz;
    }
    }

    if (pchar) pchar.update(dt);   // step the player's AnimationMixer
    // hands ON the grips (batch 2026-12-09): runs after the mixer/pose so it
    // overrides the clip's arm rotations; both rigs (pchar bones, boxy sh/el).
    if (state.vehicle && !state.dead) {
      group.updateMatrixWorld(true);
      riderLeanPose(state.vehicle);
      riderArmIK(state.vehicle);
    }
    // F/G swing overlay: decays with dt, applied after mixer so it wins
    if (state.attackT > 0) {
      state.attackT = Math.max(0, state.attackT - dt);
      if (state.onFoot && !state.dead) attackPose();
    }
    if (knock) knock.update(dt, state.x, state.z);

    // first-person: hide the rider rig so the POV camera sits "in" the head
    // ... and also when a wall pushes the camera into the figure itself: the
    // screen was filled with the inside of a shirt
    const cp = ctx && ctx.camera ? ctx.camera.position : null;
    const inside = cp && Math.hypot(cp.x - state.x, cp.z - state.z) < 0.75 && cp.y - state.y < 2.3 && cp.y > state.y;
    const shut = state.vehicle && state.vehicle.closedCabin;    // sits inside: he stuck out through the rotor
    group.visible = (!player.camera.fpv || !!(ctx && ctx.freeCam)) && !inside && !shut;   // a game's own camera looks at him from outside

    // on-foot AABB for traffic-agent collisions
    if (state.onFoot) {
      state.aabb.minX = state.x - 0.35; state.aabb.maxX = state.x + 0.35;
      state.aabb.minZ = state.z - 0.35; state.aabb.maxZ = state.z + 0.35;
    }
  };

  // place at start (pois.start or origin)
  const st0 = (city && city.pois && city.pois.start) || null;
  if (st0) player.teleport(st0.x, st0.z, st0.heading || 0);
  return player;
}