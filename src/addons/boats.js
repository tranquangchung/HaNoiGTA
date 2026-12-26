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

const SAVE_KEY = 'hanoi36_boats';
const BOARD_T = 2;                 // seconds standing on the dock to board
const DOCK_R = 3.2;                // on-foot board radius around the dock end
const EXIT_R = 14;                 // boat must be this close to its mooring to leave
const KINDS = {
  swan:  { vi: 'Thuyền vịt', en: 'Swan pedal boat', fee: 20000, vmax: 3, acc: 1.6, turn: 1.1,
    r: 1.1, hx: 0.9, hz: 1.5, seatY: 0.78, seatZ: -0.25, waterY: -0.4 },
  canoe: { vi: 'Ca nô', en: 'Speedboat', fee: 100000, vmax: 18, acc: 5.5, turn: 0.9,
    r: 1.4, hx: 1.0, hz: 2.6, seatY: 0.8, seatZ: -0.3, waterY: 0.06 },
};
const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function create(ctx) {
  const { THREE } = ctx;
  const city = ctx.city, player = ctx.player;
  if (!city || !player || typeof city.waterAt !== 'function') return null;
  const ps = player.state;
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
    const moor = { x: sx - dx * 7, z: sz - dz * 7 };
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
    hull: lam(0xe9edf2), blue: lam(0x1d5fb3), red: lam(0xc62828), seat: lam(0x2a2f38),
    glass: new THREE.MeshLambertMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.45 }),
    wood: lam(0x7a5636), post: lam(0x4e3a26), sign: lam(0xffd54a, 0xffd54a, 0.2), lamp: lam(0xfff1c0, 0xffe0a0, 0.1),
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
  function buildSwan(body) {
    part(body, sph, M.white, 1.8, 0.9, 3.0, 0, 0.2, 0);                 // hull
    part(body, box, M.pink, 1.5, 0.12, 1.6, 0, 0.62, -0.25);            // deck seat area
    part(body, box, M.seat, 1.2, 0.18, 0.5, 0, 0.7, -0.4);              // bench
    part(body, box, M.seat, 1.2, 0.5, 0.12, 0, 0.92, -0.66);            // backrest
    // wings
    part(body, sph, M.white, 0.35, 0.7, 1.9, 0.82, 0.75, -0.2, 0, 0, -0.35);
    part(body, sph, M.white, 0.35, 0.7, 1.9, -0.82, 0.75, -0.2, 0, 0, 0.35);
    // curved neck: stacked segments leaning back then forward
    const neck = [[0, 0.8, 1.05], [0, 1.15, 1.2], [0, 1.5, 1.22], [0, 1.82, 1.12], [0, 2.05, 1.18]];
    for (const [x, y, z] of neck) part(body, sph, M.white, 0.34, 0.42, 0.34, x, y, z);
    part(body, sph, M.white, 0.42, 0.36, 0.5, 0, 2.22, 1.3);           // head
    part(body, cone, M.beak, 0.16, 0.36, 0.16, 0, 2.18, 1.66, Math.PI / 2, 0, 0);
    part(body, sph, M.black, 0.07, 0.07, 0.07, 0.17, 2.3, 1.38);
    part(body, sph, M.black, 0.07, 0.07, 0.07, -0.17, 2.3, 1.38);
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
    part(body, box, M.black, 0.5, 0.7, 0.45, 0, 0.45, -2.6);           // outboard
  }

  // ---------------- wake + spray (one InstancedMesh each, pooled) ----------------
  const WAKE_N = 64, SPRAY_N = 48;
  const quad = new THREE.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2);
  const wakeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55,
    depthWrite: false, blending: THREE.AdditiveBlending });
  const wakeIM = new THREE.InstancedMesh(quad, wakeMat, WAKE_N);
  const sprayIM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 5, 4),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }), SPRAY_N);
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
      _c.setScalar(k * 0.8); wakeIM.setColorAt(i, _c);
    }
    for (let i = 0; i < SPRAY_N; i++) {
      const p = spray[i];
      p.age += dt;
      const k = p.age < p.life ? 1 - p.age / p.life : 0;
      if (k > 0) { p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      _q.identity(); _p.set(p.x, p.y, p.z); _s.setScalar(k > 0 ? 0.25 + 0.3 * (1 - k) : 0);
      _m.compose(_p, _q, _s); sprayIM.setMatrixAt(i, _m);
      _c.setScalar(k); sprayIM.setColorAt(i, _c);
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
    if (dock.kind === 'swan') buildSwan(body); else buildCanoe(body);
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
      // rudder authority: some at standstill (pedal swan / idle thrust), more with speed
      const auth = (0.35 + 0.65 * clamp(Math.abs(vl) / (K.vmax * 0.4), 0, 1));
      st.heading += sr * K.turn * auth * dt * (vl < -0.2 ? -1 : 1);
      const nfx = Math.sin(st.heading), nfz = Math.cos(st.heading);
      let nvx = nfx * vl + nfz * vt, nvz = nfz * vl - nfx * vt;
      let nx = st.x + nvx * dt, nz = st.z + nvz * dt;
      // shore: hull centre and bow must stay on this boat's water; soft bounce otherwise
      const bx = nx + nfx * K.hz, bz = nz + nfz * K.hz, sx2 = nx - nfx * K.hz * 0.8, sz2 = nz - nfz * K.hz * 0.8;
      if (!isWater(nx, nz) || (vl > 0 ? !isWater(bx, bz) : !isWater(sx2, sz2))) {
        nvx *= -0.25; nvz *= -0.25; nx = st.x; nz = st.z; st.bounces++;
      }
      // bridge piers / anything solid at water level
      const hits = city.colliders ? city.colliders.query(nx, nz, K.r) : [];
      for (const b of hits) {
        if (b.miny > 1.5 || b.maxy < -0.5) continue;
        const cx = clamp(nx, b.minx, b.maxx), cz = clamp(nz, b.minz, b.maxz);
        let dx = nx - cx, dz = nz - cz, d = Math.hypot(dx, dz);
        if (d >= K.r) continue;
        if (d < 1e-4) { dx = -nfx; dz = -nfz; d = 1; }
        nx = cx + dx / d * K.r; nz = cz + dz / d * K.r;
        if (!isWater(nx, nz)) { nx = st.x; nz = st.z; }
        nvx *= 0.4; nvz *= 0.4; st.bounces++;
      }
      st.x = nx; st.z = nz; st.vx = nvx; st.vz = nvz;
      st.speed = Math.hypot(nvx, nvz);
      bob(dt, st.speed);
      place();
      // wake + spray
      st.wakeT -= dt;
      if (st.speed > 0.6 && st.wakeT <= 0) {
        st.wakeT = dock.kind === 'canoe' ? 0.05 : 0.18;
        const sx = st.x - nfx * K.hz * 0.95, sz = st.z - nfz * K.hz * 0.95;
        emitWake(sx, K.waterY + 0.08, sz, st.heading, dock.kind === 'canoe' ? 0.6 + st.speed * 0.08 : 0.7, dock.kind === 'canoe' ? 2.2 : 3);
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
    return boat;
  }

  // ---------------- dock models ----------------
  function buildDock(d) {
    const g = new THREE.Group();
    const L = Math.hypot(d.moor.x - d.land.x, d.moor.z - d.land.z) - 2.5;
    const y = d.kind === 'swan' ? 0.15 : 0.45;
    const pier = new THREE.Group();
    // pier along local +z from the land spot towards the mooring
    part(pier, box, M.wood, 2.2, 0.18, L, 0, y, L / 2);
    for (let z = 0; z <= L; z += 2.5)
      for (const x of [-1.05, 1.05]) part(pier, cyl, M.post, 0.16, 1.6, 0.16, x, y - 0.7, z);
    // sign + lamp on the land end
    part(pier, box, M.post, 0.12, 2.4, 0.12, 1.3, 1.2, 0);
    part(pier, box, M.sign, 1.4, 0.6, 0.06, 1.3, 2.3, 0);
    part(pier, sph, M.lamp, 0.3, 0.3, 0.3, -1.3, 2.2, 0);
    part(pier, box, M.post, 0.1, 2.1, 0.1, -1.3, 1.05, 0);
    pier.position.set(d.land.x, 0, d.land.z);
    pier.rotation.y = Math.atan2(d.moor.x - d.land.x, d.moor.z - d.land.z);
    g.add(pier);
    ctx.scene.add(g);
    return g;
  }

  const boats = [];
  for (const d of docks) { buildDock(d); boats.push(makeBoat(d)); }
  const boatOf = (v) => (v && v.isBoat && boats.includes(v) ? v : null);

  // ---------------- riding: wrap player.update (enter/exit + no mid-water exit) ----------------
  const origUpdate = player.update;
  const cut = {};
  let prevEnter = false, dockT = 0, dockNear = null;
  player.update = function (dt, input, c) {
    const enter = !!input.enter, edge = enter && !prevEnter;
    prevEnter = enter;
    const b = boatOf(ps.vehicle);
    if (b && !ps.dead) {
      // the player's own E handling would drop us into the water: intercept it
      if (enter) {
        Object.assign(cut, input); cut.enter = 0;
        if (edge) tryExit(b);
        const r = origUpdate.call(this, dt, cut, c);
        input.mouseDx = cut.mouseDx; input.mouseDy = cut.mouseDy;
        return r;
      }
    } else if (edge && ps.onFoot && !ps.dead) {
      const d = nearDock();
      if (d) {
        board(d);
        Object.assign(cut, input); cut.enter = 0;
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
      toast('Không đủ tiền thuê ' + K.vi + ' (' + fmtVND(K.fee) + ')', 'Not enough money to rent the ' + K.en + ' (' + fmtVND(K.fee) + ')', '#ff5544');
      return false;
    }
    ps.money -= K.fee;
    b.moor();
    player.attachVehicle(b);
    ps.x = b.state.x; ps.z = b.state.z; ps.heading = b.state.heading;
    toast('Thuê ' + K.vi + ': −' + fmtVND(K.fee) + ' · E ở bến để trả thuyền',
      'Rented the ' + K.en + ': −' + fmtVND(K.fee) + ' · E at the dock to return it', '#9ad0ff');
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
    toast('Đã trả ' + KINDS[d.kind].vi, 'Returned the ' + KINDS[d.kind].en, '#8f8');
    stats.exits++;
    return true;
  }

  // ---------------- per step ----------------
  const stats = { rides: 0, exits: 0, refused: 0, beached: 0 };
  let hintT = 0;
  function update(h) {
    if (!ctx.state.started) return;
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
    // auto-board after standing on a dock end for 2 s
    if (!riding && ps.onFoot && !ps.dead) {
      const d = nearDock();
      if (d && d === dockNear) { /* stepped off the boat here: wait until they leave */ }
      else if (d) {
        dockT += h;
        hintT -= h;
        if (hintT <= 0 && dockT < 0.1) {
          hintT = 6;
          const K = KINDS[d.kind];
          toast('Bến ' + K.vi + ' — đứng yên 2 giây hoặc nhấn E để thuê (' + fmtVND(K.fee) + ')',
            K.en + ' dock — stand still 2 s or press E to rent (' + fmtVND(K.fee) + ')', '#ffd54a');
        }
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
  let night = 0;
  function frame(dt) {
    drawFx(Math.min(dt, 0.1));
    const n = ctx.night || 0;
    if (Math.abs(n - night) > 0.02) { night = n; M.lamp.emissiveIntensity = 0.1 + 1.8 * n; M.sign.emissiveIntensity = 0.2 + 0.8 * n; }
  }

  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    ctx.hud.addMapLayer((g, W2M, S, big) => {
      const k = S / 360;
      const en = ctx.hud && ctx.hud.lang === 'en';
      for (const d of docks) {
        const [x, y] = W2M(d.land.x, d.land.z);
        if (x < -10 || y < -10 || x > S + 10 || y > S + 10) continue;
        g.fillStyle = d.kind === 'swan' ? '#f2a7b8' : '#38a0ff';
        g.strokeStyle = '#fff'; g.lineWidth = 2 * k;
        g.beginPath(); g.arc(x, y, 6 * k, 0, Math.PI * 2); g.fill(); g.stroke();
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
