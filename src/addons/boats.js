// boats.js — rentable boats as vehicle-like objects (no edits to 32_vehicles.js).
//   "Thuyền vịt" swan pedal boats on Hồ Tây (West Lake): slow (3 m/s), cute,
//   20.000₫ per ride.
//   "Ca nô" speedboat on the Red River by Long Biên bridge: fast (18 m/s),
//   planes nose-up and throws spray, 100.000₫ per ride.
// Rent at a dock: stand on the dock for 2 s (or press E there) — the fee is
// paid and you board. Leave with E next to a dock; leaving in open water is
// refused with a toast. Boats only move on their own water (lake ellipse /
// river band via city.waterAt) and bounce softly off shores and bridge piers.
// A boat is a plain vehicle object { type, group, state, update(dt,cmd), dims,
// seatLocal, onWater: true } handed to player.attachVehicle(); 30_player.js
// skips its water safety net for vehicles flagged onWater.
import { LAYOUT } from '../core/00_const.js';
import { vehiclesNear } from '../core/32_vehicles.js';
import { drawIcon, addSpots } from './mapicons.js';
import { createMuon } from './muon_xe.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SAVE_KEY = 'hanoi36_boats';
const BOARD_T = 2;                 // seconds standing on the dock to board
const DOCK_R = 3.2;                // on-foot board radius around the dock end
const EXIT_R = 14;                 // boat must be this close to its mooring to leave
const KINDS = {
  swan:  { vi: 'Thuyền vịt', en: 'Swan pedal boat', fee: 20000, vmax: 3, acc: 1.6, turn: 1.1,
    r: 1.1, hx: 0.9, hz: 1.5, seatY: 0.78, seatZ: -0.25, waterY: -0.4 },
  canoe: { vi: 'Ca nô', en: 'Speedboat', fee: 100000, vmax: 18, acc: 5.5, turn: 0.9,
    r: 1.4, hx: 1.05, hz: 2.15, seatY: 0.8, seatZ: -0.3, waterY: -0.08 },
};
const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function create(ctx) {
  const { THREE } = ctx;
  const city = ctx.city, player = ctx.player;
  if (!city || !player || typeof city.waterAt !== 'function') return null;
  const ps = player.state;
  const muon = createMuon(ctx);
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch { saved = {}; }

  // ---------------- water regions ----------------
  const TAY = LAYOUT.tayLake;
  const inTay = (x, z) => {
    const a = (x - TAY.x) / TAY.rx, b = (z - TAY.z) / TAY.rz;
    return a * a + b * b < 1;
  };
  const waterOf = (kind) => (x, z) => city.waterAt(x, z) && (kind === 'swan' ? inTay(x, z) : x > 950);

  // ---------------- dock placement (scan from water to shore) ----------------
  const freeLand = (x, z) => !city.waterAt(x, z) && !(city.colliders && city.colliders.query(x, z, 0.7).length);
  function dockFrom(kind, ox, oz, dx, dz) {
    // march from a water point (ox,oz) along (dx,dz) until land; d = first free land spot
    const L = Math.hypot(dx, dz); dx /= L; dz /= L;
    let sx = null, sz = null;
    for (let t = 0; t < 600; t += 0.5) {
      const x = ox + dx * t, z = oz + dz * t;
      if (!city.waterAt(x, z)) { sx = x; sz = z; break; }
    }
    if (sx === null) return null;
    let land = null;
    for (let t = 1.5; t < 25; t += 0.5) {
      const x = sx + dx * t, z = sz + dz * t;
      if (freeLand(x, z) && freeLand(x + dz * 1.2, z - dx * 1.2) && freeLand(x - dz * 1.2, z + dx * 1.2)) { land = { x, z }; break; }
    }
    if (!land) return null;
    // The bank-wall AABBs in 20_city.js are axis-aligned approximations of a
    // skewed wall and can reach past the visible waterline — a mooring inside
    // one gets the moored boat bulldozed every frame ("ca nô không chạy").
    // Keep the mooring clear of solid colliders: march further out until free.
    const rB = (KINDS[kind] && KINDS[kind].r) || 1.4;
    let moor = { x: sx - dx * 7, z: sz - dz * 7 };
    for (let t = 7; t < 30; t += 0.5) {
      const mx = sx - dx * t, mz = sz - dz * t;
      if (!waterOf(kind)(mx, mz)) break;
      moor = { x: mx, z: mz };
      const hits = city.colliders ? city.colliders.query(mx, mz, rB + 0.2) : [];
      if (!hits.length) break;
    }
    if (!waterOf(kind)(moor.x, moor.z)) return null;
    return { kind, land, moor, shore: { x: sx, z: sz }, out: { x: dx, z: dz },
      heading: Math.atan2(-dx, -dz) };   // boat faces the open water
  }
  const docks = [];
  {
    // swan dock: south-east shore of West Lake, towards the city
    const a = 0.5;
    const d1 = dockFrom('swan', TAY.x + Math.cos(a) * TAY.rx * 0.8, TAY.z + Math.sin(a) * TAY.rz * 0.8, Math.cos(a), Math.sin(a));
    if (d1) docks.push(d1);
    // speedboat dock: Red River west bank, ~140 m south of Long Biên bridge
    const lb = LAYOUT.longBien;
    const z = lb.z - 140;
    const d2 = dockFrom('canoe', 1150, z, -1, 0);
    if (d2) docks.push(d2);
  }

  // ---------------- shared materials / geometry ----------------
  const lam = (c, e, ei) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0, emissiveIntensity: ei || 0 });
  const M = {
    white: lam(0xf4f2ec), beak: lam(0xf08a24), black: lam(0x151515), pink: lam(0xf2a7b8),
    hull: lam(0xe9edf2), blue: lam(0x1d5fb3), red: lam(0xc62828),
    // was 0x2a2f38 — read as a pitch-black rectangle from the ride camera
    seat: lam(0x9a6b3f), motor: lam(0x4a5563),
    glass: new THREE.MeshLambertMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.45 }),
    wood: lam(0x7a5636), post: lam(0x4e3a26), sign: lam(0xffd54a, 0xffd54a, 0.2), lamp: lam(0xfff1c0, 0xffe0a0, 0.1),
    roof: lam(0x8a4632), skin: lam(0xd9a877), hair: lam(0x241a12),
    shirts: [lam(0x3f7fbf), lam(0xc0563c), lam(0x5d8f4a), lam(0xb8a03c)],
  };
  const box = new THREE.BoxGeometry(1, 1, 1);
  const sph = new THREE.SphereGeometry(0.5, 14, 10);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  const cone = new THREE.ConeGeometry(0.5, 1, 12);
  const torus = new THREE.TorusGeometry(0.16, 0.025, 6, 16);
  function part(parent, geo, mat, sx, sy, sz, x, y, z, rx, ry, rz) {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  // grips: 30_player.js aims the rider's hands at vehicle-local (±0.225, 1.0, 0.31)
  // parts tagged userData.shell are swapped out when assets/muon/swan.glb loads;
  // deck/bench/backrest/tiller stay (seat heights must not move — seatY is 0.78)
  function buildSwan(body) {
    const sh = (m) => { m.userData.shell = true; return m; };
    sh(part(body, sph, M.white, 1.8, 0.9, 3.0, 0, 0.2, 0));              // hull
    part(body, box, M.pink, 1.5, 0.12, 1.6, 0, 0.62, -0.25);            // deck seat area
    part(body, box, M.seat, 1.2, 0.18, 0.5, 0, 0.7, -0.4);              // bench
    part(body, box, M.seat, 1.2, 0.5, 0.12, 0, 0.92, -0.66);            // backrest
    // wings
    sh(part(body, sph, M.white, 0.35, 0.7, 1.9, 0.82, 0.75, -0.2, 0, 0, -0.35));
    sh(part(body, sph, M.white, 0.35, 0.7, 1.9, -0.82, 0.75, -0.2, 0, 0, 0.35));
    // curved neck: stacked segments leaning back then forward
    const neck = [[0, 0.8, 1.05], [0, 1.15, 1.2], [0, 1.5, 1.22], [0, 1.82, 1.12], [0, 2.05, 1.18]];
    for (const [x, y, z] of neck) sh(part(body, sph, M.white, 0.34, 0.42, 0.34, x, y, z));
    sh(part(body, sph, M.white, 0.42, 0.36, 0.5, 0, 2.22, 1.3));        // head
    sh(part(body, cone, M.beak, 0.16, 0.36, 0.16, 0, 2.18, 1.66, Math.PI / 2, 0, 0));
    sh(part(body, sph, M.black, 0.07, 0.07, 0.07, 0.17, 2.3, 1.38));
    sh(part(body, sph, M.black, 0.07, 0.07, 0.07, -0.17, 2.3, 1.38));
    // handlebar tiller at the grips
    part(body, box, M.seat, 0.08, 0.32, 0.08, 0, 0.84, 0.31);
    part(body, box, M.seat, 0.5, 0.05, 0.05, 0, 1.0, 0.31);
  }
  function buildCanoe(body) {
    part(body, box, M.hull, 2.0, 0.7, 4.0, 0, 0.15, -0.5);             // hull
    part(body, cone, M.hull, 1.42, 1.6, 0.7, 0, 0.15, 2.3, Math.PI / 2, Math.PI / 4, 0); // bow
    part(body, box, M.blue, 2.04, 0.16, 4.02, 0, 0.12, -0.5);          // stripe
    part(body, box, M.red, 2.04, 0.08, 4.02, 0, -0.12, -0.5);          // antifouling
    part(body, box, M.seat, 0.9, 0.35, 0.6, 0, 0.62, -0.35);           // seat
    part(body, box, M.seat, 0.9, 0.55, 0.14, 0, 0.9, -0.68);
    part(body, box, M.white, 1.6, 0.4, 0.6, 0, 0.6, 0.55);             // console
    part(body, box, M.glass, 1.5, 0.45, 0.05, 0, 1.05, 0.75, -0.35, 0, 0); // windshield
    part(body, torus, M.black, 1, 1, 1, 0, 1.0, 0.31, -0.6, 0, 0);      // wheel at the grips
    // outboard: was a 0.5×0.7 near-black box right under the ride camera
    part(body, box, M.motor, 0.42, 0.5, 0.36, 0, 0.4, -2.55);
    part(body, box, M.white, 0.44, 0.1, 0.38, 0, 0.62, -2.55);          // cowling cap
  }

  // ---------------- canoe GLB (assets/muon/canoe.glb), lazy within 200 m ----------------
  // Processed jet-cruiser: origin at hull-bottom centre, bow +Z, metres.
  // The box hull above is the fallback until / unless the file loads; the swap
  // replaces visuals only — physics, price and seat numbers stay untouched.
  // Offsets put the wheel rim on the FIXED grips (±0.225, 1.0, 0.31) of
  // 30_player.js and the seat cushion under the rider's hips.
  const CANOE_OFF = new THREE.Vector3(0, -0.12, 0.10);
  let canoeTpl = null, canoeTried = false;
  const canoeBoats = [];
  function applyCanoeTpl(b) {
    if (!canoeTpl || b.group.userData.canoeGlb) return;
    b.group.userData.canoeGlb = true;
    const m = canoeTpl.clone(true);
    m.position.copy(CANOE_OFF);
    b.group.children[0].add(m);
    // GLB seat cushion sits lower than the box fallback's: move the hip point
    b.seatLocal.set(0, 0.61, -0.6);
    if (b.dims) { b.dims.seatY = 0.61; b.dims.seatZ = -0.6; }
  }
  function wantCanoeTpl() {
    if (canoeTried) return;
    canoeTried = true;
    new GLTFLoader().loadAsync('assets/muon/canoe.glb').then((g) => {
      canoeTpl = g.scene;
      for (const b of canoeBoats) applyCanoeTpl(b);
    }).catch(() => { /* missing file: keep the box hull, no crash */ });
  }

  // ---------------- wake + spray (one InstancedMesh each, pooled) ----------------
  const WAKE_N = 64, SPRAY_N = 48;
  const quad = new THREE.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2);
  // Wake foam: two thin V strips off the stern + bow spray, NormalBlending and
  // a soft off-white — the old AdditiveBlending white read as glare at night.
  const WAKE_DAY = new THREE.Color(0xdfe9ec), WAKE_NIGHT = new THREE.Color(0x76888f);
  const wakeMat = new THREE.MeshBasicMaterial({ color: 0xdfe9ec, transparent: true, opacity: 0.34,
    depthWrite: false, blending: THREE.NormalBlending });
  const wakeIM = new THREE.InstancedMesh(quad, wakeMat, WAKE_N);
  const sprayMat = new THREE.MeshBasicMaterial({ color: 0xeef4f6, transparent: true, opacity: 0.5,
    depthWrite: false, blending: THREE.NormalBlending });
  const sprayIM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 5, 4), sprayMat, SPRAY_N);
  for (const im of [wakeIM, sprayIM]) {
    im.frustumCulled = false; im.userData.noCast = true; im.castShadow = false;
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(im.count * 3), 3);
    ctx.scene.add(im);
  }
  const wake = [], spray = [];
  for (let i = 0; i < WAKE_N; i++) wake.push({ x: 0, y: 0, z: 0, h: 0, age: 9, life: 1, s: 1 });
  for (let i = 0; i < SPRAY_N; i++) spray.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 9, life: 1 });
  let wakeI = 0, sprayI = 0;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(),
    _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
  function emitWake(x, y, z, h, size, life) {
    const w = wake[wakeI]; wakeI = (wakeI + 1) % WAKE_N;
    w.x = x; w.y = y; w.z = z; w.h = h; w.age = 0; w.life = life; w.s = size;
  }
  function emitSpray(x, y, z, vx, vy, vz) {
    const p = spray[sprayI]; sprayI = (sprayI + 1) % SPRAY_N;
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.age = 0; p.life = 0.7;
  }
  function drawFx(dt) {
    for (let i = 0; i < WAKE_N; i++) {
      const w = wake[i];
      w.age += dt;
      const k = w.age < w.life ? 1 - w.age / w.life : 0;
      const s = k > 0 ? w.s * (1 + w.age * 1.6) : 0;
      _q.setFromAxisAngle(_up, w.h);
      _p.set(w.x, w.y, w.z); _s.set(s * 0.9, 1, s * 1.6);
      _m.compose(_p, _q, _s); wakeIM.setMatrixAt(i, _m);
      _c.setScalar(k * k * 0.5); wakeIM.setColorAt(i, _c);
    }
    for (let i = 0; i < SPRAY_N; i++) {
      const p = spray[i];
      p.age += dt;
      const k = p.age < p.life ? 1 - p.age / p.life : 0;
      if (k > 0) { p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      _q.identity(); _p.set(p.x, p.y, p.z); _s.setScalar(k > 0 ? 0.25 + 0.3 * (1 - k) : 0);
      _m.compose(_p, _q, _s); sprayIM.setMatrixAt(i, _m);
      _c.setScalar(k * 0.65); sprayIM.setColorAt(i, _c);
    }
    wakeIM.instanceMatrix.needsUpdate = true; wakeIM.instanceColor.needsUpdate = true;
    sprayIM.instanceMatrix.needsUpdate = true; sprayIM.instanceColor.needsUpdate = true;
  }

  // ---------------- boat factory (vehicle interface) ----------------
  function makeBoat(dock) {
    const K = KINDS[dock.kind];
    const isWater = waterOf(dock.kind);
    const group = new THREE.Group(), body = new THREE.Group();
    group.add(body);
    if (dock.kind === 'swan') {
      buildSwan(body);
      // borrowed Sketchfab swan replaces the outer shell once it loads (never
      // at boot); on failure the procedural shell simply stays
      muon.get('swan', (root) => {
        if (!root) return;
        const kill = [];
        body.traverse((o) => { if (o.userData.shell) kill.push(o); });
        for (const o of kill) if (o.parent) o.parent.remove(o);   // shared geos/mats: no dispose
        root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        body.add(root);
      });
    } else buildCanoe(body);
    const st = {
      x: dock.moor.x, z: dock.moor.z, y: K.waterY, heading: dock.heading,
      speed: 0, vx: 0, vz: 0, steer: 0, throttle: 0, brake: 0, occupied: false,
      roll: 0, pitch: 0, t: Math.random() * 10, wakeT: 0, _hit: null, bounces: 0,
      aabb: { minX: 0, minZ: 0, maxX: 0, maxZ: 0 },
    };
    function place() {
      group.position.set(st.x, st.y, st.z);
      group.rotation.y = st.heading;
      const e = K.r;
      st.aabb.minX = st.x - e; st.aabb.maxX = st.x + e; st.aabb.minZ = st.z - e; st.aabb.maxZ = st.z + e;
    }
    function bob(dt, sp) {
      st.t += dt;
      st.y = K.waterY + Math.sin(st.t * 1.7) * 0.05 + Math.sin(st.t * 2.9 + 1) * 0.025;
      const planing = dock.kind === 'canoe' ? clamp((sp - 4) / 7, 0, 1) * (1 - 0.35 * clamp((sp - 12) / 6, 0, 1)) : 0;
      const pitchT = -0.16 * planing + Math.sin(st.t * 1.3) * 0.02;
      const rollT = -st.steer * clamp(sp / K.vmax, 0, 1) * (dock.kind === 'canoe' ? 0.16 : 0.06) + Math.sin(st.t * 1.1 + 2) * 0.03;
      st.pitch += (pitchT - st.pitch) * (1 - Math.exp(-4 * dt));
      st.roll += (rollT - st.roll) * (1 - Math.exp(-4 * dt));
      body.rotation.x = st.pitch; body.rotation.z = st.roll;
      body.position.y = planing * 0.18;
    }
    function update(dt, cmd) {
      cmd = cmd || {};
      const th = clamp(cmd.throttle || 0, -1, 1), br = clamp(cmd.brake || 0, 0, 1), sr = clamp(cmd.steer || 0, -1, 1);
      st.throttle = th; st.brake = br; st.steer = sr;
      const fx = Math.sin(st.heading), fz = Math.cos(st.heading);
      let vl = st.vx * fx + st.vz * fz, vt = st.vx * fz - st.vz * fx;
      // thrust fades only near top speed, so the boat really reaches vmax
      if (th > 0) { const f = clamp(vl / K.vmax, 0, 1); vl += K.acc * th * dt * (1 - f * f * f); }
      if (br > 0) vl -= K.acc * (vl > 0.3 ? 1.4 : 0.5) * br * dt;          // brake, then slow reverse
      vl = clamp(vl, -K.vmax * 0.3, K.vmax);
      if (th <= 0) vl -= vl * 0.35 * dt;                                  // water drag when coasting
      vt *= Math.exp(-1.6 * dt);                                          // boats slide sideways
      // rudder authority: a pedal swan steers even at standstill, more with speed
      const auth = (0.55 + 0.45 * clamp(Math.abs(vl) / (K.vmax * 0.4), 0, 1));
      st.heading += sr * K.turn * auth * dt * (vl < -0.2 ? -1 : 1);
      const nfx = Math.sin(st.heading), nfz = Math.cos(st.heading);
      let nvx = nfx * vl + nfz * vt, nvz = nfz * vl - nfx * vt;
      let nx = st.x + nvx * dt, nz = st.z + nvz * dt;
      // shore: hull centre and the LEADING end must stay on this boat's water.
      // Old code pinned the boat (nx=st.x, v*=-0.25) every frame: wedged 2 m
      // from the waterline with zero rudder authority = "không lái được".
      // Now: kill only the velocity into the obstacle, keep the slide, and
      // steer the leading end toward open water so W/S always escapes.
      const b0 = st.bounces;
      const lead = (th < 0 || vl < -0.2) ? -1 : 1;
      // Shared open-water scorer: the angle whose probe point (st.x/z + dir*reach)
      // is on water with the LARGEST gap to the nearest collider (99 = none within
      // reach). Picking merely "first water" made shore-escape and anti-wedge
      // steer to different targets and cancel out (boat pinned mid-river-bend).
      function openWater(ld, reach) {
        let ba = null, best = -1;
        for (let i = 1; i <= 12; i++) {
          for (const sgn of [1, -1]) {
            const a = st.heading + sgn * i * (Math.PI / 12);
            const qx = st.x + Math.sin(a) * ld * reach, qz = st.z + Math.cos(a) * ld * reach;
            if (!isWater(qx, qz)) continue;
            const hs = city.colliders ? city.colliders.query(qx, qz, reach) : [];
            let cl = 99;
            for (const o of hs) {
              // the physics skip rule already ignores boxes a floating hull
              // sits inside — score them as absent, else every angle at a
              // skewed-river-bend AABB ties at cl 0 and the boat oscillates
              if (st.x > o.minx && st.x < o.maxx && st.z > o.minz && st.z < o.maxz && isWater(st.x, st.z)) continue;
              const gx = Math.max(o.minx - qx, qx - o.maxx, 0), gz = Math.max(o.minz - qz, qz - o.maxz, 0);
              const gap = Math.hypot(gx, gz);
              if (gap < cl) cl = gap;
            }
            if (cl > best) { best = cl; ba = a; }   // inside a box → cl 0, never picked
          }
        }
        return ba;
      }
      let baShore = null;
      if (!isWater(nx, nz) || !isWater(nx + nfx * K.hz * lead, nz + nfz * K.hz * lead)) {
        const ba = openWater(lead, K.hz + K.r);
        baShore = ba;
        if (ba !== null) {
          // steer the leading end toward open water (≤ 2.4 rad/s) and clamp the
          // velocity component into the bank to a gentle 0.8 m/s OUTWARD push,
          // keeping the tangential slide — wedged boats escape under W alone.
          const diff = Math.atan2(Math.sin(ba - st.heading), Math.cos(ba - st.heading));
          st.heading += clamp(diff, -2.4 * dt, 2.4 * dt);
          const wx = Math.sin(ba) * lead, wz = Math.cos(ba) * lead;
          const into = nvx * wx + nvz * wz;
          const sp = Math.max(into, 0.8);
          nvx += wx * (sp - into); nvz += wz * (sp - into);
        } else { nvx *= -0.2; nvz *= -0.2; }   // hemmed in: soft stop
        if (!isWater(nx, nz)) {
          // centre on land: slide toward the water we just found instead of
          // freezing. A 1-frame step of nv*dt (≈0.013 m) never reaches water
          // when the hull sits 1–2 m up the beach — that froze hulls right at
          // the waterline (hover-oscillation). Slide at 2.5 m/s whenever open
          // water lies ahead in ba's direction.
          const la = K.hz + K.r + 2.0;
          const ahead = isWater(st.x + Math.sin(ba) * lead * la, st.z + Math.cos(ba) * lead * la);
          const ex = st.x + Math.sin(ba) * lead * 2.5 * dt, ez = st.z + Math.cos(ba) * lead * 2.5 * dt;
          if (isWater(ex, ez) || ahead) { nx = ex; nz = ez; } else { nx = st.x; nz = st.z; }
        }
        st.bounces++;
      }
      // bridge piers / anything solid at water level
      const hits = city.colliders ? city.colliders.query(nx, nz, K.r) : [];
      for (const b of hits) {
        if (b.miny > 1.5 || b.maxy < -0.5) continue;
        const cx = clamp(nx, b.minx, b.maxx), cz = clamp(nz, b.minz, b.maxz);
        let dx = nx - cx, dz = nz - cz, d = Math.hypot(dx, dz);
        if (d >= K.r) continue;
        if (d < 1e-4) {
          // centre inside the box: pushing out BEHIND the bow slingshots hulls
          // that surf the waterline (snap back every ~40 frames). Push toward
          // open water instead — the shore-escape target when we have one.
          const wd = baShore !== null ? baShore : st.heading;
          dx = Math.sin(wd); dz = Math.cos(wd); d = 1;
        }
        const px2 = cx + dx / d * K.r, pz2 = cz + dz / d * K.r;
        if (!isWater(px2, pz2)) {
          // Push-out lands on land. Bank walls are SKEW quads boxed as AABBs,
          // so their boxes swallow visible water; a floating hull whose centre
          // is already inside such a box would be frozen forever. Ignore that
          // box instead — the water check above still keeps the boat afloat.
          const inside = st.x > b.minx && st.x < b.maxx && st.z > b.minz && st.z < b.maxz;
          if (inside && isWater(st.x, st.z)) { st.bounces++; continue; }
          // hull beached inside a swallowed bank AABB while shore-escape pushes
          // it toward water: the revert + x0.4 kill froze it at the waterline
          // (hover-oscillation). Let it slide through while moving that way.
          const toward = baShore !== null && nvx * Math.sin(baShore) + nvz * Math.cos(baShore) > 0.15;
          if (inside && toward) { st.bounces++; continue; }
          nx = st.x; nz = st.z;
        } else { nx = px2; nz = pz2; }
        nvx *= 0.4; nvz *= 0.4; st.bounces++;
      }
      // anti-wedge: pressed against a solid with the throttle on (invisible
      // AABB bank walls, piers, beached hulls) → steer the bow toward the MOST
      // open water: score every angle by its clearance to the nearest collider.
      // Picking the nearest clear angle instead made the target flip
      // frame-to-frame (oscillation) and the boat never escaped. The streak
      // (≥15 consecutive bounce frames under throttle) also catches hulls that
      // wedge while jittering at speed, not just dead-stopped ones.
      st._stk = (th > 0 && st.bounces > b0) ? (st._stk || 0) + 1 : 0;
      if (st._stk > 15 && st.speed < 2.5) {
        const ba2 = openWater(1, K.hz + K.r + 2.5);
        if (ba2 !== null) {
          const diff = Math.atan2(Math.sin(ba2 - st.heading), Math.cos(ba2 - st.heading));
          st.heading += clamp(diff, -2.6 * dt, 2.6 * dt);
          // also nudge velocity outward: a hull surfing the waterline has its
          // thrust cancelled every frame, so heading alone never translates
          const wx = Math.sin(ba2), wz = Math.cos(ba2);
          const into = nvx * wx + nvz * wz;
          const sp = Math.max(into, 1.1);
          nvx += wx * (sp - into); nvz += wz * (sp - into);
        }
      }
      st.x = nx; st.z = nz; st.vx = nvx; st.vz = nvz;
      st.speed = Math.hypot(nvx, nvz);
      bob(dt, st.speed);
      place();
      // wake + spray
      st.wakeT -= dt;
      if (st.speed > 0.6 && st.wakeT <= 0) {
        st.wakeT = dock.kind === 'canoe' ? 0.05 : 0.18;
        // two thin strips off the stern corners, angled outward: a fading V
        const sx = st.x - nfx * K.hz * 0.85, sz = st.z - nfz * K.hz * 0.85;
        const wsz = dock.kind === 'canoe' ? 0.55 + st.speed * 0.06 : 0.4;
        const wlife = dock.kind === 'canoe' ? 2.2 : 1.8;
        const wy = dock.kind === 'canoe' ? 0.08 : K.waterY + 0.06;
        for (const sgn of [-1, 1]) {
          emitWake(sx + nfz * sgn * K.hx * 0.55, wy, sz - nfx * sgn * K.hx * 0.55,
            st.heading + sgn * 0.32, wsz, wlife);
        }
        if (dock.kind === 'canoe' && st.speed > 7) {
          for (const sgn of [-1, 1]) {
            const ox = nfz * sgn * K.hx, oz = -nfx * sgn * K.hx;
            emitSpray(st.x + nfx * K.hz * 0.5 + ox, K.waterY + 0.3, st.z + nfz * K.hz * 0.5 + oz,
              ox * 2.5 + (Math.random() - 0.5), 2 + Math.random() * 2.5, oz * 2.5 + (Math.random() - 0.5));
          }
        }
      }
    }
    const boat = {
      type: dock.kind, group, state: st, update, dims: { r: K.r, hx: K.hx, hz: K.hz, seatY: K.seatY, seatZ: K.seatZ },
      seatLocal: new THREE.Vector3(0, K.seatY, K.seatZ), onWater: true, isBoat: true, dock,
      honk() {},
      idle(dt) { bob(dt, 0); place(); },
      moor() {
        st.x = dock.moor.x; st.z = dock.moor.z; st.heading = dock.heading;
        st.vx = st.vz = st.speed = 0; st.steer = 0; st.occupied = false; place();
      },
      dispose() { if (group.parent) group.parent.remove(group); },
    };
    place();
    ctx.scene.add(group);
    if (dock.kind === 'canoe') { canoeBoats.push(boat); if (canoeTpl) applyCanoeTpl(boat); }
    return boat;
  }

  // ---------------- dock models ----------------
  // readable dock sign: canvas texture with the kind + price (item: signs must
  // be readable from the road; the old sign was a plain yellow box)
  function signMat(kind) {
    const K = KINDS[kind];
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 256;
    const c2 = cv.getContext('2d');
    c2.fillStyle = kind === 'swan' ? '#ffd9e2' : '#cde7ff';
    c2.fillRect(0, 0, 512, 256);
    c2.strokeStyle = '#222a3a'; c2.lineWidth = 14; c2.strokeRect(7, 7, 498, 242);
    c2.fillStyle = '#16233d'; c2.textAlign = 'center';
    c2.font = '800 72px sans-serif';
    c2.fillText(kind === 'swan' ? 'THUYỀN VỊT' : 'CA NÔ', 256, 100);
    c2.font = '800 88px sans-serif';
    c2.fillText(fmtVND(K.fee), 256, 208);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 });
  }
  function buildDock(d) {
    const g = new THREE.Group();
    const L = Math.hypot(d.moor.x - d.land.x, d.moor.z - d.land.z) - 2.5;
    const y = d.kind === 'swan' ? 0.15 : 0.45;
    const pier = new THREE.Group();
    // pier along local +z from the land spot towards the mooring
    part(pier, box, M.wood, 2.2, 0.18, L, 0, y, L / 2);
    for (let z = 0; z <= L; z += 2.5)
      for (const x of [-1.05, 1.05]) part(pier, cyl, M.post, 0.16, 1.6, 0.16, x, y - 0.7, z);
    // sign + lamp on the land end; sign faces the road (local -z), text on
    // both sides so it reads coming from either direction along the pier
    part(pier, box, M.post, 0.14, 3.1, 0.14, 1.35, 1.55, 0);
    const sm = signMat(d.kind);
    const pg = new THREE.PlaneGeometry(2.5, 1.25);
    const f1 = new THREE.Mesh(pg, sm); f1.position.set(1.35, 2.6, -0.055); f1.rotation.y = Math.PI;
    const f2 = new THREE.Mesh(pg, sm); f2.position.set(1.35, 2.6, 0.055);
    part(pier, box, M.post, 2.6, 1.35, 0.08, 1.35, 2.6, 0);
    pier.add(f1); pier.add(f2);
    part(pier, sph, M.lamp, 0.3, 0.3, 0.3, -1.3, 2.2, 0);
    part(pier, box, M.post, 0.1, 2.1, 0.1, -1.3, 1.05, 0);
    // canopy roof over the waiting spot + two passengers waiting on the pier
    const cz0 = clamp(L - 5.2, 1.2, 4.0);
    if (L > 6.5) {
      for (const cz of [cz0, cz0 + 2.6]) for (const cx of [-1.0, 1.0])
        part(pier, cyl, M.post, 0.12, 2.5, 0.12, cx, y + 1.3, cz);
      part(pier, box, M.roof, 2.9, 0.12, 3.2, 0, y + 2.62, cz0 + 1.3, 0.05, 0, 0);
    }
    [[-0.7, 1.3, 0], [0.75, 2.1, 1]].forEach(([nx, nz, si], i) => {
      const sh = M.shirts[(si + i + (d.kind === 'swan' ? 2 : 0)) % M.shirts.length];
      part(pier, cyl, M.black, 0.15, 0.5, 0.15, nx - 0.09, y + 0.34, nz);
      part(pier, cyl, M.black, 0.15, 0.5, 0.15, nx + 0.09, y + 0.34, nz);
      part(pier, cyl, sh, 0.44, 0.6, 0.3, nx, y + 0.88, nz);
      part(pier, sph, M.skin, 0.26, 0.3, 0.26, nx, y + 1.32, nz);
      part(pier, sph, M.hair, 0.27, 0.17, 0.27, nx, y + 1.42, nz - 0.02);
    });
    pier.position.set(d.land.x, 0, d.land.z);
    pier.rotation.y = Math.atan2(d.moor.x - d.land.x, d.moor.z - d.land.z);
    g.add(pier);
    ctx.scene.add(g);
    return g;
  }

  // ---------------- moored yacht beside the canoe dock ----------------
  // Free Low Poly Yacht, processed to assets/muon/yacht.glb (bow +Z, metres).
  // A box hull shows until the file loads; a shape-matching collider (AABB of
  // the rotated 9.2 x 2.9 m hull) goes in either way so boats bounce off it.
  let yachtTpl = null, yachtTried = false;
  const yachts = [];
  function wantYacht() {
    if (yachtTried) return;
    yachtTried = true;
    new GLTFLoader().loadAsync('assets/muon/yacht.glb').then((g) => {
      yachtTpl = g.scene;
      for (const y of yachts) if (y.userData.box) { y.remove(y.userData.box); y.add(yachtTpl.clone(true)); }
    }).catch(() => { /* missing file: keep the box hull, no crash */ });
  }
  function buildYacht(d) {
    const K = KINDS[d.kind];
    const ox = d.moor.x + d.out.z * (K.hx + 2.1), oz = d.moor.z - d.out.x * (K.hx + 2.1);
    const g = new THREE.Group();
    g.position.set(ox, -0.32, oz);
    g.rotation.y = d.heading;
    const fx = Math.abs(Math.sin(d.heading)), fz = Math.abs(Math.cos(d.heading));
    const hx = fx * 4.6 + fz * 1.45, hz = fz * 4.6 + fx * 1.45;
    if (city.colliders && city.colliders.add)
      try { city.colliders.add([ox - hx, 0, oz - hz], [ox + hx, 1.5, oz + hz], 'quầy vé thuyền'); } catch (e) { /* no collider store */ }
    const b = new THREE.Group();
    part(b, box, M.hull, 2.6, 0.9, 8.4, 0, 0.45, 0);
    part(b, box, M.white, 1.8, 0.7, 3.2, 0, 1.2, -0.6);
    g.add(b); g.userData.box = b;
    ctx.scene.add(g); yachts.push(g);
  }

  const boats = [];
  for (const d of docks) { buildDock(d); boats.push(makeBoat(d)); if (d.kind === 'canoe') buildYacht(d); }
  const boatOf = (v) => (v && v.isBoat && boats.includes(v) ? v : null);

  // ---------------- riding: wrap player.update (enter/exit + no mid-water exit) ----------------
  const origUpdate = player.update;
  const cut = {};
  let prevEnter = false, dockT = 0, dockNear = null, retCool = 0, brokeT = 0, hintT2 = 0;
  player.update = function (dt, input, c) {
    if (retCool > 0) retCool -= dt;
    if (brokeT > 0) brokeT -= dt;
    if (hintT2 > 0) hintT2 -= dt;
    const enter = !!input.enter, edge = enter && !prevEnter;
    prevEnter = enter;
    // Just returned a boat: the teleport drops the player next to their
    // parked scooter on the pier — swallow E for 1.2 s so a held E neither
    // re-charges the dock nor instantly mounts the scooter (item: E confusion).
    if (retCool > 0 && enter) {
      // enterTap rides along in the copy too — zero it or the player's own
      // tap-counted handlers fire anyway (LOI code100: mid-lake E ejected us)
      Object.assign(cut, input); cut.enter = 0; cut.enterTap = 0;
      const r0 = origUpdate.call(this, dt, cut, c);
      input.mouseDx = cut.mouseDx; input.mouseDy = cut.mouseDy;
      return r0;
    }
    const b = boatOf(ps.vehicle);
    if (b && !ps.dead) {
      // the player's own E handling would drop us into the water: intercept it
      if (enter) {
        Object.assign(cut, input); cut.enter = 0; cut.enterTap = 0;
        if (edge) tryExit(b);
        const r = origUpdate.call(this, dt, cut, c);
        input.mouseDx = cut.mouseDx; input.mouseDy = cut.mouseDy;
        return r;
      }
    } else if (edge && ps.onFoot && !ps.dead) {
      let d = nearDock();
      // VIEC code54 #6: standing near a dock WITH a nearer rideable vehicle —
      // E must mount the vehicle, not scold about the boat fee (player at
      // (1000,-306): wanted the scooter 19 m away, got "không đủ tiền thuê").
      if (d && vehiclesNear(ps.x, ps.z, 2.5).length) d = null;
      if (d) {
        board(d);
        Object.assign(cut, input); cut.enter = 0; cut.enterTap = 0;
        const r = origUpdate.call(this, dt, cut, c);
        input.mouseDx = cut.mouseDx; input.mouseDy = cut.mouseDy;
        return r;
      }
    }
    return origUpdate.call(this, dt, input, c);
  };
  function nearDock() {
    for (const d of docks) if (Math.hypot(ps.x - d.land.x, ps.z - d.land.z) < DOCK_R) return d;
    return null;
  }
  function board(d) {
    const b = boats[docks.indexOf(d)];
    const K = KINDS[d.kind];
    if (!b || b.state.occupied || !ps.onFoot) return false;
    if ((ps.money || 0) < K.fee) {
      // say the shortfall once, then stay quiet for 4 s (no nagging)
      if (brokeT <= 0) {
        brokeT = 4;
        const lack = K.fee - (ps.money || 0);
        toast('Không đủ tiền thuê ' + K.vi + ' (' + fmtVND(K.fee) + ') — còn thiếu ' + fmtVND(lack),
          'Not enough for the ' + K.en + ' (' + fmtVND(K.fee) + ') — short by ' + fmtVND(lack), '#ff5544');
      }
      return false;
    }
    ps.money -= K.fee;
    b.moor();
    player.attachVehicle(b);
    ps.x = b.state.x; ps.z = b.state.z; ps.heading = b.state.heading;
    toast('Thuê ' + K.vi + ', đã trả ' + fmtVND(K.fee) + ' · E ở bến để trả thuyền',
      'Rented the ' + K.en + ', paid ' + fmtVND(K.fee) + ' · E at the dock to return it', '#9ad0ff'); // VIEC code48 #7
    stats.rides++;
    if (!saved['rode_' + d.kind]) {
      saved['rode_' + d.kind] = 1;
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(saved)); } catch { /* private mode */ }
      try {
        if (ctx.feed && typeof ctx.feed.post === 'function')
          ctx.feed.post(d.kind === 'swan' ? 'Đạp vịt trên Hồ Tây chiều nay 🦢' : 'Phóng ca nô dưới chân cầu Long Biên 🚤',
            d.kind === 'swan' ? 'Swan boat on West Lake this afternoon 🦢' : 'Speedboat under Long Biên bridge 🚤');
      } catch { /* optional */ }
    }
    return true;
  }
  function tryExit(b) {
    const d = b.dock;
    if (Math.hypot(b.state.x - d.moor.x, b.state.z - d.moor.z) > EXIT_R) {
      toast('Không thể rời thuyền giữa dòng — về bến rồi nhấn E', "Can't leave the boat in open water — get back to the dock and press E", '#ff9d5c');
      stats.refused++;
      return false;
    }
    player.detachVehicle();
    player.teleport(d.land.x, d.land.z, Math.atan2(d.out.x, d.out.z));
    b.moor();
    dockT = 0; dockNear = d;      // standing on the dock again: don't re-board until the player steps off
    retCool = 1.2;                // held E must not mount the parked scooter (or re-charge) yet
    toast('Đã trả ' + KINDS[d.kind].vi + ' — đứng xa bến rồi mới nhấn E thuê lại',
      'Returned the ' + KINDS[d.kind].en + ' — step off the dock before pressing E to rent again', '#8f8');
    stats.exits++;
    return true;
  }

  // ---------------- per step ----------------
  const stats = { rides: 0, exits: 0, refused: 0, beached: 0 };
  let hintT = 0, prevPX = ps.x, prevPZ = ps.z;
  function update(h) {
    if (!ctx.state.started) return;
    // lazy model loads: only within 200 m of a dock, so no load stutter far away
    for (const d of docks) {
      if (d.kind === 'canoe' && Math.hypot(ps.x - d.land.x, ps.z - d.land.z) < 200) {
        wantCanoeTpl(); wantYacht();
      }
    }
    let riding = boatOf(ps.vehicle);
    // something teleported the player while boating (police bust, mission
    // start): a boat on dry land could never move or reach its dock again, so
    // drop the player there on foot and send the boat home.
    if (riding && !ps.dead && !waterOf(riding.type)(riding.state.x, riding.state.z)) {
      const x = riding.state.x, z = riding.state.z;
      player.detachVehicle();
      player.teleport(x, z, ps.heading);
      riding.moor();
      riding = null;
      stats.beached++;
      toast('Thuyền đã được đưa về bến', 'The boat was returned to its dock', '#9ad0ff');
    }
    for (const b of boats) {
      if (b === riding) continue;
      if (b.state.occupied) b.moor();              // dropped by something else (death etc.)
      else b.idle(h);
    }
    // arriving by vehicle (scooter/car, not a boat) near a dock: remind the
    // player the dock is here — before, boats gave no hint from the saddle
    if (ps.vehicle && !boatOf(ps.vehicle) && !ps.dead && hintT2 <= 0) {
      for (const d of docks) {
        if (Math.hypot(ps.x - d.land.x, ps.z - d.land.z) < 12) {
          hintT2 = 10;
          const K = KINDS[d.kind];
          toast('Bến ' + K.vi + ' bên này (' + fmtVND(K.fee) + ') — xuống xe rồi nhấn E để thuê',
            K.en + ' dock nearby (' + fmtVND(K.fee) + ') — stop and press E to rent', '#ffd54a');
          break;
        }
      }
    }
    // auto-board after standing on a dock end for 2 s — but only when the
    // player is actually standing still (< 0.6 m/s), so passers-by and
    // scooter riders rolling past the dock are never auto-charged.
    const movedNow = Math.hypot(ps.x - prevPX, ps.z - prevPZ);
    prevPX = ps.x; prevPZ = ps.z;
    const standing = movedNow < 0.6 * Math.max(h, 1e-4);
    if (!riding && ps.onFoot && !ps.dead) {
      const d = nearDock();
      if (d && d === dockNear) { /* stepped off the boat here: wait until they leave */ }
      else if (d) {
        if (!standing) { dockT = 0; return; }
        dockT += h;
        // item 6: the only dock key-hint is nearby.js #nb-hint — no second toast here
        if (dockT >= BOARD_T) { dockT = -3; board(d); }   // -3: no instant retry if broke
      } else { dockT = 0; dockNear = null; }
    }
  }
  // audio: pedal boats are silent; the speedboat borrows the car engine voice
  if (ctx.audio && typeof ctx.audio.engine === 'function') {
    const eng = ctx.audio.engine;
    ctx.audio.engine = function (type, speed, thr) {
      if (type === 'swan') { if (this.stopEngine) this.stopEngine(); return; }
      return eng.call(this, type === 'canoe' ? 'car' : type, type === 'canoe' ? speed * 1.3 : speed, thr);
    };
  }
  // on-boat key hints now come from nearby.js (#nb-hint)
  let night = 0;
  function frame(dt) {
    drawFx(Math.min(dt, 0.1));
    const n = ctx.night || 0;
    if (Math.abs(n - night) > 0.02) {
      night = n; M.lamp.emissiveIntensity = 0.1 + 1.8 * n; M.sign.emissiveIntensity = 0.2 + 0.8 * n;
      wakeMat.color.lerpColors(WAKE_DAY, WAKE_NIGHT, n);
      sprayMat.opacity = 0.5 - 0.22 * n;
    }
  }

  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    addSpots('boat', docks.map((d) => ({ x: d.land.x, z: d.land.z, name: KINDS[d.kind].vi })));
    ctx.hud.addMapLayer((g, W2M, S, big) => {
      const k = S / 360;
      const en = ctx.hud && ctx.hud.lang === 'en';
      for (const d of docks) {
        const [x, y] = W2M(d.land.x, d.land.z);
        if (x < -10 || y < -10 || x > S + 10 || y > S + 10) continue;
        // VIEC code72: boat icon; pink badge = swan boat, blue = speedboat
        if (!big && g.miniOK && !g.miniOK('boat', d.land.x, d.land.z)) continue;
        drawIcon(g, 'boat', x, y, (big ? 7 : 8) * k, d.kind === 'swan' ? '#f2a7b8' : '#38a0ff');
        if (g.note) g.note(x, y, 7 * k, KINDS[d.kind][en ? 'en' : 'vi']);
        // big map: full word next to the dot (legend shows what the colour means)
        if (big) {
          g.fillStyle = d.kind === 'swan' ? '#ffd3de' : '#bfe0ff';
          g.font = '700 ' + Math.round(11 * k * 2.2) + 'px sans-serif';
          g.textAlign = 'left'; g.textBaseline = 'middle';
          g.needName = true;
          g.fillText(KINDS[d.kind][en ? 'en' : 'vi'], x + 8 * k, y);
          g.needName = false;
        }
      }
    });
  }

  const api = {
    id: 'boats', update, frame,
    helpTitle: ['Thuyền', 'Boats'],
    help: [
      { key: 'E', vi: 'Ở bến thuyền: thuê thuyền (hoặc đứng yên 2 giây)', en: 'At a boat dock: rent a boat (or stand still 2 s)' },
      { key: 'E', vi: 'Trên thuyền, gần bến: trả thuyền (không thể rời thuyền giữa nước)', en: 'In a boat near its dock: return it (no leaving in open water)' },
      { key: '—', vi: 'Thuyền vịt Hồ Tây 20.000₫ · Ca nô sông Hồng (cầu Long Biên) 100.000₫', en: 'Swan boat on West Lake 20,000₫ · Speedboat on the Red River (Long Biên) 100,000₫' },
    ],
    docks, boats, stats, KINDS,
    fxActive() {   // tests: live wake / spray particles
      let w = 0, sp = 0;
      for (const p of wake) if (p.age < p.life) w++;
      for (const p of spray) if (p.age < p.life) sp++;
      return { wake: w, spray: sp };
    },
    board(kind) { const d = docks.find((x) => x.kind === kind); return d ? board(d) : false; },
    exit() { const b = boatOf(ps.vehicle); return b ? tryExit(b) : false; },
    get riding() { const b = boatOf(ps.vehicle); return b ? b.type : null; },
  };
  ctx.boats = api;
  return api;
}
