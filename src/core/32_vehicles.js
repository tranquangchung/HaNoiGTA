// 32_vehicles.js — arcade vehicle types, physics, knockables.
// Five types per TUN.veh: scooter (nimble default), motor, car, cyclo (slow+funny
// wobble), bus. Everything procedural, deterministic, no top-level side effects.
import { KIT, TUN, clamp, lerp, damp } from './00_const.js';
import { upgradeScooter } from '../world/36_scooter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let _T = null;        // THREE captured by buildVehicleTypes()
let _world = null;    // { colliders } via setVehicleWorld()
let _knock = null;    // knockables via setKnockables()
let _skidPool = null; // pooled skid-mark quads, round-robin overwritten
let _skidIdx = 0;

function skidInit(T) {
  if (_skidPool || !_world || !_world.group || !_T) return;
  _skidPool = [];
  const g = new T.PlaneGeometry(0.26, 0.62);
  g.rotateX(-Math.PI / 2);   // lay flat, length along +z
  for (let i = 0; i < 96; i++) {
    const m = new T.Mesh(g, new T.MeshBasicMaterial({
      color: 0x1c1c1c, transparent: true, opacity: 0.42, depthWrite: false }));
    m.visible = false;
    m.position.y = 0.035;   // above road planes (0.02/0.03) — no z-fight
    m.renderOrder = 1;
    _world.group.add(m);
    _skidPool.push(m);
  }
}

function skidEmit(x, z, heading) {
  if (!_skidPool) return;
  _skidIdx = (_skidIdx + 1) % _skidPool.length;
  const m = _skidPool[_skidIdx];
  m.position.set(x, 0.035, z);
  m.rotation.y = heading;
  m.visible = true;
}
const _live = [];     // every spawned vehicle (vehiclesNear)

// Half extents (hx = width/2, hz = length/2), collision radius, seat anchor.
const VEH_DEFS = {
  scooter: { hx: 0.34, hz: 0.82, r: 0.55, seatY: 0.60, seatZ: -0.12 },
  motor:   { hx: 0.32, hz: 0.95, r: 0.55, seatY: 0.64, seatZ: -0.18 },
  car:     { hx: 0.84, hz: 1.90, r: 1.10, seatY: 0.52, seatZ:  0.15 },
  cyclo:   { hx: 0.58, hz: 1.30, r: 0.80, seatY: 0.72, seatZ: -0.72 },
  bus:     { hx: 1.10, hz: 4.40, r: 1.45, seatY: 0.85, seatZ:  3.10 },
};

// VF3 drive feel ("lái ô tô": heavy but planted). Only type 'car' reads it;
// TUN.veh stays untouched so the speed cap and crash math are unchanged.
const CAR_FEEL = {
  aMul: 0.62,        // smoother pull-away; fades out by 12 m/s, or drag would hold the car at 60 km/h
  steerMul: 0.55,    // slower yaw rate: heavy, not twitchy
  steerSmooth: 4.5,  // input lag before the wheels bite
  grip: 9.5,         // high grip: no sliding around in old-quarter alleys
  driftGrip: 2.6,    // still slides on brake+steer, but recoverable
  noKick: true,      // no tail-kick impulse while drifting
  pitchK: 0.011,     // stronger nose-dive under braking
  leanAmp: 0.11,     // gentle body roll in corners
};

function angDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Accepts THREE.Box3 or {x0,z0,x1,z1} or {minX,minZ,maxX,maxZ} or the
// SpatialHash item shape {minx,maxx,miny,maxy,minz,maxz} that 20_city.js
// colliders.query() actually returns. The lowercase branch is the ROOT FIX:
// without it every city static (building/pole/railing/lake-rim) normalised to
// null and collideCircle skipped them, so nothing ever blocked the player.
// y0/y1 are carried when present so callers can tell a tall wall from a prop.
function normAABB(a) {
  if (!a) return null;
  if (a.min && a.max) return { x0: a.min.x, z0: a.min.z, x1: a.max.x, z1: a.max.z,
    y0: a.min.y, y1: a.max.y };
  if (a.x0 !== undefined) return { x0: a.x0, z0: a.z0, x1: a.x1, z1: a.z1 };
  if (a.minX !== undefined) return { x0: a.minX, z0: a.minZ, x1: a.maxX, z1: a.maxZ,
    y0: a.miny, y1: a.maxy }; // aliasCol-stamped water boxes keep miny/maxy:
    // carry y so deck-height entities (Long Bien y≈9) pass OVER bank/rim walls
    // (y ≤1.5). A bare {minX..} without miny stays y-undefined => always blocks.
  if (a.minx !== undefined) return { x0: a.minx, z0: a.minz, x1: a.maxx, z1: a.maxz,
    y0: a.miny, y1: a.maxy };
  return null;
}

// Circle-vs-AABB pushout + bounce for a state {x,z,vx,vz}. Returns impact speed.
// Optional `out` ({kind,x,z,speed}) is filled with the WORST hit so the caller
// can classify wall (tall box, top >= 1.7 m) vs prop (pole/railing/kerb) and
// wire consequences. Existing callers that omit `out` are unaffected.
const SOFT_R = 0.38;   // half a bike's width: real contact with street clutter
export function collideCircle(st, radius, out) {
  if (!_world || !_world.colliders || typeof _world.colliders.query !== 'function') return 0;
  const boxes = _world.colliders.query(st.x, st.z, radius + 0.8) || [];
  // deck-follow (bridge fix): the entity occupies [st.y, st.y+1.7] vertically.
  // Boxes that do NOT overlap that span are skipped, so a vehicle ON the Long
  // Bien deck (y≈9) passes its piers (tops lowered to 8.7) and railings at
  // ground level stop being phantom walls under the ramps. Boxes with unknown
  // y (undefined) always block — back-compat for {x0..}/{minX..} shapes.
  const ey0 = st.y || 0, ey1 = ey0 + 1.7;
  let hit = 0;
  if (st.squeeze > 0) st.inSoft = false;
  for (let i = 0; i < boxes.length; i++) {
    const b = normAABB(boxes[i]);
    if (!b) continue;
    if (boxes[i].vis === 0) continue;   // q49 B: prop not drawn this step (LOD/density/quality) => no collision
    if (b.y0 !== undefined && b.y1 !== undefined &&
        (b.y1 < ey0 + 0.05 || b.y0 > ey1)) continue;
    // q49 C: low boxes (<25 cm, top near the feet) are climbed over with a
    // light drag instead of a crash — kerbs, steps, dropped litter.
    if (b.y0 !== undefined && b.y1 !== undefined &&
        b.y1 - b.y0 < 0.25 && b.y1 <= ey0 + 0.3) {
      st.vx *= 0.99; st.vz *= 0.99;
      continue;
    }
    const cx = clamp(st.x, b.x0, b.x1), cz = clamp(st.z, b.z0, b.z1);
    let dx = st.x - cx, dz = st.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;
    // Street clutter against a ridden bike. The bike's circle is as wide as the bike is
    // long, so clutter used to stop it from almost a metre away: an invisible wall.
    if (boxes[i].soft && radius > 0.5) {
      if (d2 >= SOFT_R * SOFT_R) continue;            // not touching yet
      if (b.y1 !== undefined && b.y1 - (b.y0 || 0) < 0.95) {   // stools, crates: ride through, a bit slower
        if (st.vx * st.vx + st.vz * st.vz > 16) { st.vx *= 0.985; st.vz *= 0.985; }
        continue;
      }
      if (!(st.squeeze > 0)) {                        // parked bikes: lean on them, no bounce
        let d = Math.sqrt(d2), nx, nz, out2 = SOFT_R - d;
        if (d < 1e-4) {
          const pl = st.x - b.x0, pr = b.x1 - st.x, pb = st.z - b.z0, pf = b.z1 - st.z, m = Math.min(pl, pr, pb, pf);
          nx = m === pl ? -1 : m === pr ? 1 : 0; nz = nx ? 0 : m === pb ? -1 : 1; out2 = SOFT_R + m;
        } else { nx = dx / d; nz = dz / d; }
        st.x += nx * out2; st.z += nz * out2;
        const vn = st.vx * nx + st.vz * nz;
        if (vn < 0) {
          st.vx -= nx * vn; st.vz -= nz * vn;
          if (-vn > hit) { hit = -vn; if (out) { out.kind = 'prop'; out.x = st.x; out.z = st.z; out.speed = hit; out.box = boxes[i]; } }
        }
        continue;
      }
    }
    // stuck among parked bikes and crates: they give way until the bike is clear
    if (st.squeeze > 0 && boxes[i].soft) { st.inSoft = true; continue; }
    let d = Math.sqrt(d2), nx, nz;
    if (d < 1e-4) { // centre inside the box: push along smallest penetration
      const pl = st.x - b.x0, pr = b.x1 - st.x, pb = st.z - b.z0, pf = b.z1 - st.z;
      const m = Math.min(pl, pr, pb, pf);
      nx = m === pl ? -1 : m === pr ? 1 : 0;
      nz = m === pb ? -1 : m === pf ? 1 : 0;
      d = 0;
    } else { nx = dx / d; nz = dz / d; }
    st.x += nx * (radius - d);
    st.z += nz * (radius - d);
    const vn = st.vx * nx + st.vz * nz;
    if (vn < 0) {
      st.vx -= nx * vn * 1.35; // restitution 0.35
      st.vz -= nz * vn * 1.35;
      st.vx *= 0.82; st.vz *= 0.82; // speed loss on crash
      const imp = -vn;
      if (imp > hit) {
        hit = imp;
        if (out) {
          out.kind = !boxes[i].soft && (b.y1 === undefined || b.y1 >= 1.7) ? 'wall' : 'prop';
          out.x = st.x; out.z = st.z; out.speed = imp; out.box = boxes[i];
        }
      }
    }
  }
  return hit;
}

// ---- shared material cache (Lambert, stylised flat look) ----
const _mats = new Map();
function M(color, key) {
  const k = color + '|' + (key || '');
  let m = _mats.get(k);
  if (!m) {
    m = new _T.MeshLambertMaterial({ color });
    if (key === 'glass') { m.transparent = true; m.opacity = 0.65; }
    _mats.set(k, m);
  }
  return m;
}
function box(w, h, d, color, key) {
  const g = new _T.BoxGeometry(w, h, d);
  const m = new _T.Mesh(g, M(color, key));
  return m;
}
function cyl(rt, rb, h, color, seg, key) {
  const g = new _T.CylinderGeometry(rt, rb, h, seg || 10);
  return new _T.Mesh(g, M(color, key));
}
// Wheel: cylinder with axis along x (left-right).
function wheel(r, w) {
  const g = new _T.CylinderGeometry(r, r, w, 12);
  const m = new _T.Mesh(g, M(KIT.steelDark));
  m.rotation.z = Math.PI / 2;
  return m;
}

// ---- VF electric rental car (assets/muon/car_vf.glb — see assets/CREDITS.md)
// Same model + shared muon_xe atlas bake as the traffic cars: the first spawn
// bakes the GLB ONCE into two merged geometries (everything except the paint
// body, and the paint body itself so each car can be tinted). The procedural
// boxes in buildTypeModel stay as the stand-in until the bake lands (or
// forever if the fetch fails). Wheels stay procedural cylinders so the shared
// spin/steer proxy code keeps working.
const VF3_COLORS = [0xd92b2b, 0xf2b705, 0x18a999];   // đỏ / vàng / xanh ngọc
let _vf3Bake = null;          // Promise<{rest,body}> once started; false = failed
let _vf3WheelGeo = null;
let _vf3LightMat = null;

function vf3WheelGeo() {
  if (!_vf3WheelGeo) {
    _vf3WheelGeo = new _T.CylinderGeometry(0.363, 0.363, 0.19, 14);
    _vf3WheelGeo.rotateZ(Math.PI / 2);   // axle along x, like wheel()
  }
  return _vf3WheelGeo;
}

// One-shot bake via the addon loader (dynamic import: no static core->addon
// coupling, zero boot bytes). Material names carry dots ('Material.001' =
// paint body, 'BANH' = wheels) — bake()'s `only` predicate receives the
// MATERIAL name, same convention as trafmuon's WANTS table. A failed bake
// resolves false and is re-tried cheaply on the next spawn (muon.get caches
// the failure, so no network hammering).
function vf3Bakes() {
  if (_vf3Bake) return _vf3Bake;
  const p = (async () => {
    const ctx = window.GH;
    if (!ctx || !ctx.THREE) return false;
    const { createMuon } = await import('../addons/muon_xe.js');
    const muon = createMuon(ctx);
    const root = await new Promise((res) => muon.get('car_vf', res));
    if (!root) return false;
    const rest = muon.bake(root, 0, (n) => n !== 'Material.001' && n !== 'BANH');
    const body = muon.bake(root, 0, (n) => n === 'Material.001');
    if (!rest || !body) return false;
    return { rest, body };
  })();
  p.catch(() => {});   // a failed bake keeps the box model, no unhandled reject
  _vf3Bake = p;
  return p;
}

// code145 VIEC: far LOD bake from car_vf_far2 (1027 tris vs ~10800 for the
// full bake) — same split so the paint body keeps its per-car tint.
let _vf3FarBake = null;
function vf3FarBakes() {
  if (_vf3FarBake) return _vf3FarBake;
  const p = (async () => {
    const ctx = window.GH;
    if (!ctx || !ctx.THREE) return false;
    const { createMuon } = await import('../addons/muon_xe.js');
    const muon = createMuon(ctx);
    const root = await new Promise((res) => muon.get('car_vf_far2', res));
    if (!root) return false;
    const rest = muon.bake(root, 0, (n) => n !== 'Material.001');
    const body = muon.bake(root, 0, (n) => n === 'Material.001');
    if (!rest || !body) return false;
    return { rest, body };
  })();
  p.catch(() => {});
  _vf3FarBake = p;
  return p;
}

// ---- city bus (assets/muon/bus.glb — same file the traffic buses use) -----
// One-shot bake, same pattern as vf3Bakes: the procedural boxes stay as the
// stand-in until the bake lands (or forever if the fetch fails).
let _busBake = null;
function busBakes() {
  if (_busBake) return _busBake;
  const p = (async () => {
    const ctx = window.GH;
    if (!ctx || !ctx.THREE) return false;
    const { createMuon } = await import('../addons/muon_xe.js');
    const muon = createMuon(ctx);
    const root = await new Promise((res) => muon.get('bus', res));
    if (!root) return false;
    const rest = muon.bake(root, 0, null);
    if (!rest) return false;
    return { rest };
  })();
  p.catch(() => {});
  _busBake = p;
  return p;
}

// ---- code155 VIEC: Hanoi cyclo (xe ích lô) parts --------------------------
// Static body parts fuse into ONE vertex-coloured mesh (1 draw), the curved
// canvas canopy and the spoked wheels stay separate so spin/steer still work.
let _vcMat = null;
function vcMat() {
  if (!_vcMat) _vcMat = new _T.MeshLambertMaterial({ vertexColors: true });
  return _vcMat;
}
// entries: { g: geometry, c: hex color, p: [x,y,z], r?: [rx,ry,rz] }
function fuseColored(entries) {
  const geos = entries.map((e) => {
    const g = e.g.toNonIndexed();
    if (e.r) g.applyQuaternion(new _T.Quaternion().setFromEuler(new _T.Euler(e.r[0], e.r[1], e.r[2])));
    g.translate(e.p[0], e.p[1], e.p[2]);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3), c = new _T.Color(e.c);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new _T.Float32BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    return g;
  });
  return mergeGeometries(geos);
}
// Thin spoked wheel: rim torus + hub + 8 spokes, axle baked along x.
let _spokeGeoCache = null;
export function spokeWheelGeo(r) {   // code155 r2: exported for bike-wheel swaps
  if (!_spokeGeoCache) _spokeGeoCache = {};
  if (_spokeGeoCache[r]) return _spokeGeoCache[r];
  const hub = new _T.CylinderGeometry(0.035, 0.035, 0.10, 8);
  hub.rotateX(Math.PI / 2);                        // axle along z (pre-rotate)
  const parts = [new _T.TorusGeometry(r - 0.02, 0.022, 6, 16).toNonIndexed(), hub.toNonIndexed()];
  for (let i = 0; i < 4; i++) {
    const s = new _T.BoxGeometry(0.014, (r - 0.03) * 2, 0.014);
    s.rotateZ(i * Math.PI / 4);
    parts.push(s.toNonIndexed());
  }
  const g = mergeGeometries(parts);
  g.deleteAttribute('uv');
  g.rotateY(Math.PI / 2);                          // axle along x, like wheel()
  _spokeGeoCache[r] = g;
  return g;
}

// One merged lamp mesh (front x2 + rear x2) with idle/brake COLOR arrays.
// Positions match the baked car_vf faces (body z ±1.69..1.70, y 0.34..1.73):
// compact strips sitting just proud of the front/rear panels, above the
// number plates (front plate y 0.39..0.50, rear y 0.47..0.65).
function vf3LightGeo() {
  const lamp = (w, h, d, x, y, z) => {
    const g = new _T.BoxGeometry(w, h, d).toNonIndexed();
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    g.translate(x, y, z);
    return g;
  };
  const geo = mergeGeometries([
    lamp(0.30, 0.09, 0.05, 0.58, 0.80, 1.625), lamp(0.30, 0.09, 0.05, -0.58, 0.80, 1.625),   // the nose is at 1.63 here, not 1.70
    lamp(0.26, 0.09, 0.05, 0.60, 0.82, -1.67), lamp(0.26, 0.09, 0.05, -0.60, 0.82, -1.67),
  ]);
  const n = geo.attributes.position.count;   // 4 boxes * 36 verts
  const idle = new Float32Array(n * 3), brake = new Float32Array(n * 3);
  const set = (arr, i0, rgb) => {
    for (let i = i0; i < i0 + 36; i++) { arr[i * 3] = rgb[0]; arr[i * 3 + 1] = rgb[1]; arr[i * 3 + 2] = rgb[2]; }
  };
  const HEAD = [1.0, 0.92, 0.72], TAILD = [0.42, 0.08, 0.08], TAILB = [1.0, 0.16, 0.16];
  for (const arr of [idle, brake]) {
    set(arr, 0, HEAD); set(arr, 36, HEAD); set(arr, 72, TAILD); set(arr, 108, TAILD);
  }
  set(brake, 72, TAILB); set(brake, 108, TAILB);
  geo.setAttribute('color', new _T.Float32BufferAttribute(idle, 3));
  return { geo, idle, brake };
}

// ---- vehicle factory ------------------------------------------------------
// vehicle = { type, group, state, update(dt,cmd), honk(), dims, seatLocal }
function buildVehicle(type, opts) {
  opts = opts || {};
  const def = VEH_DEFS[type] || VEH_DEFS.scooter;
  const tun = TUN.veh[type] || TUN.veh.scooter;
  const group = new _T.Group();
  const body = new _T.Group();          // rolls/pitches inside group
  group.add(body);
  const parts = buildTypeModel(type, opts, body); // { wheels:[], spin:[] }
  const colorIdx = opts.colorIdx !== undefined ? opts.colorIdx : (_live.length % KIT.scooter.length);

  const st = {
    x: opts.x || 0, z: opts.z || 0, y: 0,
    heading: opts.heading || 0,
    speed: 0, vx: 0, vz: 0,
    onFoot: false, vehicle: null, type,
    steer: 0, throttle: 0, brake: 0,
    lean: 0, pitch: 0, bobT: colorIdx * 1.7,
    occupied: false, hl: 0, skidT: 0,
    aabb: { minX: 0, minZ: 0, maxX: 0, maxZ: 0 },
  };

  // park in the scene at the spawn pose right away: un-driven vehicles are
  // never updated, so they must not wait for update() to become visible
  if (_world && _world.group) _world.group.add(group);
  group.position.set(st.x, 0, st.z);
  group.rotation.y = st.heading;
  {
    const ca0 = Math.abs(Math.cos(st.heading)), sa0 = Math.abs(Math.sin(st.heading));
    const ex0 = def.hx * ca0 + def.hz * sa0, ez0 = def.hx * sa0 + def.hz * ca0;
    st.aabb.minX = st.x - ex0; st.aabb.maxX = st.x + ex0;
    st.aabb.minZ = st.z - ez0; st.aabb.maxZ = st.z + ez0;
  }

  function update(dt, cmd) {
    cmd = cmd || {};
    const th = clamp(cmd.throttle || 0, -1, 1);
    const br = clamp(cmd.brake || 0, 0, 1);
    const sr = clamp(cmd.steer || 0, -1, 1);
    st.throttle = th; st.brake = br; st.steer = sr;
    // code141 loi 8 (extra): red road streak removed entirely
    const bK = (cmd && cmd.boost) ? 1.35 : 1;   // nitro (batch 2026-12-09)
    const feel = type === 'car' ? CAR_FEEL : null;   // VF3 heavy-but-planted feel

    // decompose velocity into forward / lateral
    const fx = Math.sin(st.heading), fz = Math.cos(st.heading);
    const rx = fz, rz = -fx;                       // right = up x forward
    let vl = st.vx * fx + st.vz * fz;
    let vt = st.vx * rx + st.vz * rz;
    const vlPrev = vl;

    // engine / brake / reverse (car: aM softens the pull-away, full power from 12 m/s)
    const aM = feel ? feel.aMul + (1 - feel.aMul) * clamp(vl / 12, 0, 1) : 1;
    if (th > 0) vl += tun.a * aM * bK * th * dt * (1 - 0.25 * clamp(vl / tun.v, 0, 1));  // nitro (batch 2026-12-09)
    else if (th < 0) vl += tun.a * aM * 0.5 * th * dt;
    if (br > 0) {
      if (vl > 0.4) vl -= tun.a * 2.4 * br * dt;
      else if (cmd.hold) vl = vl > 0 ? 0 : Math.min(0, vl + tun.a * 2.4 * br * dt);   // Space only stops the bike
      else vl -= tun.a * 0.45 * br * dt;           // slow reverse
    }
    vl -= vl * 0.18 * dt;                          // rolling drag
    vl = clamp(vl, -tun.v * 0.3, Math.min(tun.v * bK, TUN.vehMax));   // forward clamp raised by nitro (batch 2026-12-09)

    // speed-sensitive steering (car: smoothed input, reduced rate — heavy feel)
    const srI = feel ? (st._srS = damp(st._srS || 0, sr, feel.steerSmooth, dt)) : sr;
    const sf = clamp(Math.abs(vl) / 5, 0, 1) * (1 - 0.32 * clamp(Math.abs(vl) / tun.v, 0, 1));
    const drifting = br > 0.1 && Math.abs(srI) > 0.25 && Math.abs(vl) > 4;
    const steerK = tun.tr * (drifting ? 1.55 : 1) * (feel ? feel.steerMul : 1);
    st.heading += srI * steerK * sf * dt * (vl < -0.3 ? -1 : 1);

    // lateral grip: normal high, drifting low -> slide (drift feel)
    const gripK = drifting ? (feel ? feel.driftGrip : 1.3)
      : (feel ? feel.grip : (type === 'cyclo' ? 8 : 6.5));
    vt *= Math.exp(-gripK * dt);
    if (drifting && !(feel && feel.noKick)) vt += sr * Math.abs(vl) * 0.55 * dt; // kick the tail out

    const nfx = Math.sin(st.heading), nfz = Math.cos(st.heading);
    st.vx = nfx * vl + nfz * vt;
    st.vz = nfz * vl - nfx * vt;
    st.x += st.vx * dt;
    st.z += st.vz * dt;
    st.speed = Math.hypot(st.vx, st.vz);

    // drift / slide skid marks: pooled quads under the rear wheels
    st.skidT -= dt;
    if ((drifting || Math.abs(vt) > 2.2) && st.speed > 5 && st.skidT <= 0) {
      st.skidT = 0.06;
      const rx2 = nfz, rz2 = -nfx;
      for (const sgn of [-1, 1]) {
        skidEmit(st.x - nfx * def.hz * 0.7 + rx2 * sgn * def.hx * 0.55,
          st.z - nfz * def.hz * 0.7 + rz2 * sgn * def.hx * 0.55, st.heading);
      }
    }

    // collisions vs city colliders (surface worst hit for consequence wiring)
    // Q4 item 7: per-vehicle scratch — collideCircle fills hitInfo as an out
    // param and st._hit is consumed + nulled the same frame (30_player.js ride
    // branch), so a fresh literal every update was pure garbage. kind is never
    // rewritten; a stale _hit (unconsumed) now sees speed 0 from a later
    // brush-free update, which applyImpact's speed<=1.0 guard ignores.
    if (!st._hitInfo) st._hitInfo = { kind: 'wall', speed: 0, x: 0, z: 0 };
    const hitInfo = st._hitInfo;
    hitInfo.speed = 0; hitInfo.x = st.x; hitInfo.z = st.z;
    const impact = collideCircle(st, def.r, hitInfo);
    st._hit = impact > 0 ? hitInfo : null;
    if (impact > 6 && opts.onCrash) opts.onCrash(impact);

    // knockables (stools / fruit carts)
    if (_knock) _knock.checkCircle(st.x, st.z, def.r + 0.35, st.speed);

    // suspension bob + lean + pitch
    st.bobT += dt * (3 + st.speed * 0.55);
    // soft springs, about 2 waves a second at most: the bounce used to speed up with
    // the bike and turned into a 14-per-second rattle at 70 km/h
    st.rideT = (st.rideT || 0) + dt * (6 + Math.min(Math.abs(st.speed), 14) * 0.6);
    const bobA = Math.min(st.speed / 7, 1) * 0.016 + (th > 0 ? 0.003 : 0);
    // deck-follow (bridge fix): ride the surface under the wheels — 0 outside
    // the bridge corridors (city.groundY), so behaviour is unchanged elsewhere
    const gy = (_world && typeof _world.groundY === 'function') ? _world.groundY(st.x, st.z) : 0;
    // the asphalt is drawn 4-9 cm above the ground plane: ride on it, not in it
    const onRoad = gy < 0.3 && _world && _world.offRoad && _world.offRoad(st.x, st.z) < 0.3;
    st.lift = damp(st.lift || 0, onRoad ? 0.055 : 0, 6, dt);
    st.y = gy + st.lift + (0.5 - 0.5 * Math.cos(st.rideT)) * bobA;
    const leanA = feel ? feel.leanAmp : (type === 'bus' ? 0.12 : 0.34);
    const leanT = -srI * clamp(st.speed / tun.v, 0, 1) * leanA;
    st.lean = damp(st.lean, leanT, feel ? 4.5 : 6, dt);
    const accel = (vl - vlPrev) / Math.max(dt, 1e-4);
    st.pitch = damp(st.pitch, clamp(-accel * (feel ? feel.pitchK : 0.006), feel ? -0.05 : -0.07, 0.09), 5, dt);

    // cyclo funny wobble
    let wob = 0;
    if (type === 'cyclo') {
      wob = Math.sin(st.bobT * 5.3) * 0.07 * clamp(st.speed / 4, 0, 1);
      st.heading += Math.sin(st.bobT * 2.2) * 0.012 * clamp(st.speed / 5, 0, 1);
    }

    // apply to scene graph
    group.position.set(st.x, st.y, st.z);
    group.rotation.y = st.heading;
    body.rotation.z = st.lean + wob;
    body.rotation.x = st.pitch;
    body.position.y = Math.sin(st.rideT + 1) * 0.006;

    // wheels spin + front steer (car: proxies rewrite the instanced matrices)
    const spin = (vl / 0.32) * dt;
    for (let i = 0; i < parts.wheels.length; i++) parts.wheels[i].rotation.x += spin;
    if (parts.steerWheels) {
      for (let i = 0; i < parts.steerWheels.length; i++)
        parts.steerWheels[i].rotation.y = damp(parts.steerWheels[i].rotation.y, srI * 0.45, 10, dt);
    }
    if (parts.tick) parts.tick(dt, st);   // VF3 brake/reverse lamps

    // axis-aligned bounding box for traffic-agent collisions
    const ca = Math.abs(Math.cos(st.heading)), sa = Math.abs(Math.sin(st.heading));
    const ex = def.hx * ca + def.hz * sa, ez = def.hx * sa + def.hz * ca;
    st.aabb.minX = st.x - ex; st.aabb.maxX = st.x + ex;
    st.aabb.minZ = st.z - ez; st.aabb.maxZ = st.z + ez;
  }

  const veh = {
    type, group, state: st, update,
    honk() { if (veh.onHonk) veh.onHonk(type); },
    dims: def, colorIdx,
    seatLocal: new _T.Vector3(0, def.seatY, def.seatZ),
    dispose() {
      const i = _live.indexOf(veh);
      if (i >= 0) _live.splice(i, 1);
      if (group.parent) group.parent.remove(group);
      if (parts.dispose) parts.dispose();   // VF3: free the per-car lamp geo
    },
  };
  // code145 VIEC: far-LOD switch for the rental depot (no-op until bake lands)
  if (type === 'car') veh.setLod = (far) => { if (parts.lod) parts.lod(far); };
  _live.push(veh);

  // code108 L2: Minh's scooter = the "wave" xe-số GLB, not the box kit.
  // Async: the box model stays until the GLB is ready and stays forever if
  // loading fails (VIEC #6). keepMats: the box kit shares materials via _mats.
  if (type === 'scooter') {
    const colHex = KIT.scooter[colorIdx % KIT.scooter.length];
    upgradeScooter(_T, body, 'wave', { color: colHex, lod: '', keepMats: true, lights: true }).then((clone) => {
      if (!clone) return;                       // load failed — box kit kept
      const ud = body.userData;
      // Attach the static paint panels directly under body so the garage
      // picker (which scans body's DIRECT children for KIT-colour meshes)
      // can still repaint the GLB. Wheels/steer stay nested for animation.
      body.updateMatrixWorld(true);
      const paints = [];
      clone.traverse((o) => {
        if (!o.isMesh) return;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) if (m && m.name && m.name.indexOf('paint') === 0) { paints.push(o); break; }
      });
      for (const m of paints) body.attach(m);
      // rewire the per-frame spin + steer that update() drives
      parts.wheels.length = 0;
      for (const w of ud.wheels || []) parts.wheels.push(w);
      parts.steerWheels.length = 0;
      if (ud.steer) parts.steerWheels.push(ud.steer);
      veh.seatLocal.set(ud.seat.x, ud.seat.y, ud.seat.z);
      veh._g = null;                            // garage re-collects on next use
    });
  }

  // code154: the box "motor" was ugly (owner) — same async GLB swap as the
  // scooter: kind 'moto_to' = assets/muon/moto_to.glb (Kawasaki Z1000, CC BY,
  // rebuilt offline by tools/moto/build_moto.py: 0.55 MB, 8 draw calls).
  // On load failure the box kit stays forever, no error (VIEC #6 pattern).
  if (type === 'motor') {
    const colHex = KIT.scooter[colorIdx % KIT.scooter.length];
    upgradeScooter(_T, body, 'moto_to', { color: colHex, lod: '', keepMats: true, lights: true }).then((clone) => {
      if (!clone) return;                       // load failed — box kit kept
      const ud = body.userData;
      body.updateMatrixWorld(true);
      const paints = [];
      clone.traverse((o) => {
        if (!o.isMesh) return;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) if (m && m.name && m.name.indexOf('paint') === 0) { paints.push(o); break; }
      });
      for (const m of paints) body.attach(m);   // garage recolor scans direct children
      parts.wheels.length = 0;
      for (const w of ud.wheels || []) parts.wheels.push(w);
      parts.steerWheels.length = 0;
      if (ud.steer) parts.steerWheels.push(ud.steer);
      veh.seatLocal.set(ud.seat.x, ud.seat.y, ud.seat.z);
      veh._g = null;
    });
  }
  return veh;
}

// buildVehicleTypes(THREE) -> { scooter, motor, car, cyclo, bus } factory fns
export function buildVehicleTypes(THREE) {
  _T = THREE;
  skidInit(_T);            // world may already be set (createPlayer ran first)
  const f = (type) => (opts) => buildVehicle(type, opts);
  return {
    scooter: f('scooter'), motor: f('motor'), car: f('car'),
    cyclo: f('cyclo'), bus: f('bus'),
  };
}

// spawnVehicle(type, x, z, heading) — needs buildVehicleTypes() first.
export function spawnVehicle(type, x, z, heading, opts) {
  if (!_T) throw new Error('32_vehicles: call buildVehicleTypes(THREE) before spawnVehicle');
  return buildVehicle(type, Object.assign({ x, z, heading }, opts || {}));
}

export function vehiclesNear(x, z, r) {
  const out = [];
  for (const v of _live) {
    const dx = v.state.x - x, dz = v.state.z - z;
    if (dx * dx + dz * dz <= r * r && !v.state.occupied) out.push(v);
  }
  return out.sort((a, b) =>
    ((a.state.x - x) ** 2 + (a.state.z - z) ** 2) - ((b.state.x - x) ** 2 + (b.state.z - z) ** 2));
}

export function setVehicleWorld(world) { _world = world; skidInit(_T); }
export function setKnockables(k) { _knock = k; }
export function liveVehicles() { return _live.slice(); }

// ---- shared impact consequences -------------------------------------------
// kind: 'ped' | 'vehicle' | 'wall' | 'prop' | 'train'. ctx = GH (state/police/audio).
// ps = the PLAYER state (carries health). Throttled so one crash is not
// triple-counted when several systems report the same hit in one frame.
// fault: 'npc' | 'player' (LOI #53) — who caused the hit. Only the traffic-
// stream site in 25_traffic.js ever sets 'npc' (an NPC closing on the player
// faster than the player closes back); every other writer leaves info.fault
// unset ⇒ 'player'. Recorded on state.impact for law missions to consume
// (ch10 m47 excuses NPC-fault hits); camera/health/heat ignore it.
export const inAir = (ps) => !!(ps && !ps.onFoot && ps.vehicle && ps.vehicle.type === 'heli');
export function applyImpact(ctx, ps, info) {
  if (!ctx || !info) return;
  const speed = info.speed || 0;
  if (speed <= 1.0) return;                 // brushing contact: no consequence
  const kind = info.kind || 'wall';
  if (kind !== 'train' && inAir(ps)) return;   // the street below cannot touch a helicopter
  const fault = info.fault === 'npc' ? 'npc' : 'player';
  const st = ctx.state;
  const now = (st && typeof st.t === 'number') ? st.t : 0;
  if (st && now - (st._lastImpactT === undefined ? -9 : st._lastImpactT) < 0.12) return;
  if (st) st._lastImpactT = now;
  // camera-shake CONTRACT — the camera module consumes this; we never shake here
  if (st) st.impact = { t: now, speed, x: info.x, z: info.z, kind, fault };
  // train = instant death (user 2026-12-09: "tàu đâm không chết" — trains used
  // to have NO player collision; 25_traffic.js now reports kind:'train')
  // health loss on heavy impacts (player is the crasher; peds are the victims)
  if (ps && kind === 'train') {
    ps.health = 0; ps.hurtBy = 'train';
  } else if (ps && speed > 5.5 && kind !== 'ped') {
    // LOI ch41: same-place cluster (2.5 m within 5 s) only costs HP on the
    // first hit. code32: gate raised to ~20 km/h (5.5 m/s) — light scrapes are
    // free; medium hits (5.5–11 m/s) cost 2–3 HP; strong hits keep the old
    // curve. After ANY HP-losing crash, 1.5 s global immunity.
    const immune = st && st._lastHurtT !== undefined && now - st._lastHurtT < 1.5;
    const rep = st && st._hurtT !== undefined && now - st._hurtT < 5 &&
      (info.x - st._hurtX) * (info.x - st._hurtX) + (info.z - st._hurtZ) * (info.z - st._hurtZ) < 6.25;
    if (!rep && !immune) {
      // medium tier 2–3 HP, strong tier unchanged: (speed−5)×1.7
      let f = speed < 11 ? clamp(2 + (speed - 5.5) * 0.18, 2, 3) : clamp((speed - 5) * 1.7, 0, 38);
      // racing flat out in traffic: four knocks must not end the race
      const rc = ctx.race && ctx.race.state && ctx.race.state.phase === 'race';
      if (rc || (ctx.story && ctx.story.racing && ctx.story.racing())) f *= 0.5;
      if (ps.helmet) f *= 0.6;              // shop item: helmet absorbs 40%
      if (fault === 'npc') f *= 0.4;        // they ran into you
      else if (kind === 'prop') f *= 0.4;   // crates, stools, parked bikes: a scrape, not a wall
      ps.hurtBy = kind;
      if (f >= 2 && ctx.hud && ctx.hud.toast) {   // say why the bar went down
        const n = Math.round(f);
        // q49 F: name the REAL object ("Đâm vào gốc cây"), never a generic wall.
        // Unknown name => console.error once per collider so the sweep catches it.
        const CN = { tree: 'gốc cây', lamp: 'cột đèn', bike: 'xe máy', cart: 'xe đẩy', stool: 'ghế nhựa', table: 'cái bàn' };
        const EN = { tree: 'a tree trunk', lamp: 'a lamp post', bike: 'a parked motorbike', cart: 'a street cart', stool: 'a plastic stool', table: 'a table' };
        const NEN = { 'trụ cầu': 'a bridge pier', 'cột đường ray': 'a rail pillar', 'cầu thang ga': 'the station stairs', 'hàng rào': 'a fence', 'thùng xốp': 'a foam box', 'chậu cây': 'a plant pot', 'biển quảng cáo': 'a signboard', 'nhà chờ xe buýt': 'a bus shelter', 'quầy vé thuyền': 'a ticket booth', 'quầy hàng': 'a counter', 'bồn cây': 'a planter', 'cột mái che': 'a post', 'quầy thuê xe': 'the rental desk', 'tòa nhà': 'a building', 'thành cầu': 'a bridge parapet', 'bờ nước': 'the water edge', 'sạp hàng': 'a street stall', 'tường nhà': 'a house wall' };
        const box = info.box || null;
        let nm = null, nmEn = null;
        if (box && box.prop) { nm = CN[box.prop] || null; nmEn = EN[box.prop] || null; }
        else if (box && box.name) { nm = box.name; nmEn = NEN[box.name] || box.name; }
        if (!nm && kind !== 'ped' && kind !== 'vehicle' && fault !== 'npc') {
          const key = box ? (box.id === undefined ? String(box.prop || box) : box.id) : 'none';
          if (!applyImpact._bad) applyImpact._bad = new Set();
          if (!applyImpact._bad.has(key)) { applyImpact._bad.add(key); console.error('[q49] crash on unnamed collider — sweep should catch it:', key, box); }
        }
        const base = fault === 'npc' ? 'Bị xe khác tông' : kind === 'vehicle' ? 'Tông vào xe khác' : nm ? 'Đâm vào ' + nm : 'Đâm vào vật cản';
        const baseEn = fault === 'npc' ? 'Another vehicle hit you' : kind === 'vehicle' ? 'You hit a vehicle' : nmEn ? 'You hit ' + nmEn : 'You hit something';
        ctx.hud.toast(base + ': −' + n + ' máu', baseEn + ': −' + n + ' HP', '#ff8a7a', { corner: true });
      }
      ps.health = clamp((ps.health === undefined ? 100 : ps.health) - f, 0, 100);
      if (st) st._lastHurtT = now;          // 1.5 s no further HP loss
    }
    if (st) { st._hurtX = info.x; st._hurtZ = info.z; st._hurtT = now; }
  }
  // police heat rises on fast / reckless collisions (running someone over = worst)
  if (ctx.police && typeof ctx.police.addHeat === 'function' && speed > 5) {
    ctx.police.addHeat(clamp((speed - 5) * (kind === 'ped' ? 0.12 : 0.05), 0.02, 0.7), { ped: kind === 'ped' });
  }
  // crash sound (impact sounds only)
  if (ctx.audio && typeof ctx.audio.impact === 'function' && speed > 2) {
    ctx.audio.impact(kind, speed);
  }
}

// Resolve a driven vehicle state `st` (radius `radius`) against OTHER real
// vehicles in _live (spawned cars/bikes). Circle-vs-circle pushout + bounce.
// Returns the worst impact {kind:'vehicle',speed,x,z} or null. The traffic
// stream (lightweight records) is handled separately in 25_traffic.js.
// Q4 item 7: single shared return record — the one caller (30_player.js ride
// branch) consumes it synchronously via applyImpact, which copies the fields
// into state.impact; nothing retains the object across frames.
const _worst = { kind: 'vehicle', speed: 0, x: 0, z: 0 };
export function collideVehicleBodies(st, radius) {
  let worst = null;
  for (let i = 0; i < _live.length; i++) {
    const vs = _live[i].state;
    if (vs === st || vs.occupied) continue;        // skip self + the ridden vehicle
    const rr = radius + (_live[i].dims ? _live[i].dims.r : 0.6);
    const dx = st.x - vs.x, dz = st.z - vs.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= rr * rr) continue;
    let d = Math.sqrt(d2), nx, nz;
    if (d < 1e-4) { nx = 0; nz = -1; d = 1e-4; } else { nx = dx / d; nz = dz / d; }
    st.x += nx * (rr - d); st.z += nz * (rr - d);  // push self out of overlap
    const rvx = st.vx - (vs.vx || 0), rvz = st.vz - (vs.vz || 0);
    const vn = rvx * nx + rvz * nz, rel = Math.abs(vn);
    if (vn < 0) {
      st.vx -= nx * vn * 1.4; st.vz -= nz * vn * 1.4;  // restitution ~0.4
      st.vx *= 0.7; st.vz *= 0.7;                      // crash speed loss
      // No shove to `vs`: every body here is unridden (occupied ones are skipped
      // above) and an unridden body is never stepped — only the ridden vehicle is
      // integrated (30_player.js:882). Writing vx/vz/speed therefore moved nothing
      // and only stored latent momentum that fired the moment the player mounted
      // that vehicle later (ghost launch). Same rule as detachVehicle()/teleport.
    }
    if (!worst || rel > worst.speed) {
      _worst.speed = Math.max(rel, 1.2); _worst.x = st.x; _worst.z = st.z;
      worst = _worst;
    }
  }
  return worst;
}

// ---- type models (face +z, origin on ground, added to `body`) ------------
// returns { wheels:[Mesh], steerWheels:[Group] }
function buildTypeModel(type, opts, body) {
  const col = KIT.scooter[opts.colorIdx !== undefined ? opts.colorIdx
    : (_live.length % KIT.scooter.length)];
  const wheels = [], steerWheels = [];
  const parts = { wheels, steerWheels };   // car branch adds .tick/.dispose below
  const add = (m, x, y, z) => { m.position.set(x, y, z); body.add(m); return m; };
  const wheelAt = (r, w, x, y, z, steer) => {
    const g = new _T.Group();
    const wm = wheel(r, w);
    g.add(wm);
    add(g, x, y, z);
    wheels.push(wm);
    if (steer) steerWheels.push(g);
    return g;
  };

  if (type === 'scooter') {
    add(box(0.24, 0.30, 1.05, col), 0, 0.45, 0.02);            // frame
    add(box(0.26, 0.05, 0.70, KIT.steelDark), 0, 0.22, 0.08);  // floorboard
    add(box(0.20, 0.46, 0.07, col), 0, 0.62, 0.52);            // front shield
    add(box(0.26, 0.08, 0.50, KIT.steelDark), 0, 0.62, -0.14); // seat
    add(box(0.22, 0.20, 0.42, col), 0, 0.55, -0.44);           // rear cowl
    const bar = add(cyl(0.018, 0.018, 0.52, KIT.steelDark), 0, 0.93, 0.38);
    bar.rotation.z = Math.PI / 2;
    add(box(0.12, 0.05, 0.05, KIT.wire), 0.24, 0.93, 0.38);    // grips
    add(box(0.12, 0.05, 0.05, KIT.wire), -0.24, 0.93, 0.38);
    add(box(0.05, 0.22, 0.05, KIT.steelDark), 0, 0.85, 0.44).rotation.x = -0.6;   // stem
    add(cyl(0.05, 0.05, 0.05, KIT.lamp, 8), 0, 0.78, 0.58);    // headlight
    const ex = add(cyl(0.035, 0.045, 0.5, KIT.rail, 8), 0.15, 0.24, -0.35);
    ex.rotation.x = Math.PI / 2;
    wheelAt(0.26, 0.09, 0, 0.26, 0.60, true);
    wheelAt(0.26, 0.09, 0, 0.26, -0.55, false);
  } else if (type === 'motor') {
    add(box(0.30, 0.34, 0.90, col), 0, 0.55, 0.08);            // fairing
    add(box(0.24, 0.16, 0.42, col), 0, 0.78, 0.24);            // tank
    add(box(0.26, 0.07, 0.46, KIT.steelDark), 0, 0.68, -0.22); // seat
    add(box(0.20, 0.14, 0.36, col), 0, 0.74, -0.55);           // tail
    const ws = add(box(0.26, 0.20, 0.03, KIT.glass, 'glass'), 0, 0.94, 0.48);
    ws.rotation.x = -0.45;
    const bar = add(cyl(0.018, 0.018, 0.56, KIT.steelDark), 0, 0.96, 0.33);
    bar.rotation.z = Math.PI / 2;
    add(box(0.12, 0.05, 0.05, KIT.steelDark), 0.24, 0.96, 0.33);
    add(box(0.12, 0.05, 0.05, KIT.steelDark), -0.24, 0.96, 0.33);
    add(cyl(0.06, 0.06, 0.06, KIT.lamp, 8), 0, 0.72, 0.56);
    add(cyl(0.04, 0.05, 0.55, KIT.rail, 8), 0.16, 0.26, -0.30).rotation.x = Math.PI / 2;
    add(cyl(0.04, 0.05, 0.55, KIT.rail, 8), -0.16, 0.26, -0.30).rotation.x = Math.PI / 2;
    wheelAt(0.30, 0.12, 0, 0.30, 0.70, true);
    wheelAt(0.30, 0.12, 0, 0.30, -0.60, false);
  } else if (type === 'car') {
    // VF: box stand-in (3 paint colours) until the car_vf bake lands.
    const ci = (((opts.colorIdx !== undefined ? opts.colorIdx : 0) % 3) + 3) % 3;
    const cc = VF3_COLORS[ci];
    const fb = [];
    const fbAdd = (m, x, y, z) => { add(m, x, y, z); fb.push(m); return m; };
    fbAdd(box(1.68, 0.48, 3.70, cc), 0, 0.56, 0);              // lower body
    fbAdd(box(1.50, 0.46, 1.90, cc), 0, 1.02, -0.15);          // cabin
    fbAdd(box(1.56, 0.34, 1.70, KIT.glass, 'glass'), 0, 1.04, -0.15); // window band
    fbAdd(box(1.70, 0.12, 0.30, KIT.steelDark), 0, 0.36, 1.80); // bumpers
    fbAdd(box(1.70, 0.12, 0.30, KIT.steelDark), 0, 0.36, -1.80);
    fbAdd(box(0.30, 0.10, 0.06, KIT.lamp), 0.55, 0.62, 1.86);
    fbAdd(box(0.30, 0.10, 0.06, KIT.lamp), -0.55, 0.62, 1.86);
    fbAdd(box(0.26, 0.10, 0.06, KIT.uiRed), 0.58, 0.62, -1.86);
    fbAdd(box(0.26, 0.10, 0.06, KIT.uiRed), -0.58, 0.62, -1.86);
    // wheels: ONE InstancedMesh (1 draw) driven through rotation proxies, so
    // the shared spin/steer code in update() keeps working untouched. Positions
    // = baked car_vf tyre centres (r 0.363, track ±0.92, wheelbase ±1.16).
    const wpos = [[0.92, 0.363, 1.16, true], [-0.92, 0.363, 1.16, true],
      [0.92, 0.363, -1.16, false], [-0.92, 0.363, -1.16, false]];
    const im = new _T.InstancedMesh(vf3WheelGeo(), M(KIT.steelDark), wpos.length);
    im.instanceMatrix.setUsage(_T.DynamicDrawUsage);
    im.frustumCulled = false;
    body.add(im);
    const _wm = new _T.Matrix4(), _wq = new _T.Quaternion(), _wp = new _T.Vector3();
    const _we = new _T.Euler(0, 0, 0, 'YXZ'), _w1 = new _T.Vector3(1, 1, 1);
    wpos.forEach((p, i) => {
      const s = { x: 0, y: 0 };
      const write = () => {
        _we.set(s.x, s.y, 0);                    // Ry(steer) * Rx(spin)
        _wq.setFromEuler(_we);
        _wm.compose(_wp.set(p[0], p[1], p[2]), _wq, _w1);
        im.setMatrixAt(i, _wm);
        im.instanceMatrix.needsUpdate = true;
      };
      write();
      const rot = {};
      Object.defineProperty(rot, 'x', { get: () => s.x, set: (v) => { s.x = v; write(); } });
      Object.defineProperty(rot, 'y', { get: () => s.y, set: (v) => { s.y = v; write(); } });
      const proxy = { rotation: rot };
      wheels.push(proxy);
      if (p[3]) steerWheels.push(proxy);
    });
    // code180: wheel-well fillers. The baked car_vf arches open ~14 cm wider
    // than the tyres (arch inner edge ~0.51 from the axle vs 0.368 tyre), so
    // daylight showed through the arch slit (owner: "khe hở lạ"). One dark
    // half-shell per wheel, merged into a single draw; wheel positions and the
    // spin/steer proxies above are untouched, and the shell sits between tyre
    // and arch so it only ever shows inside the slit.
    const linerGeos = wpos.map((p) => {
      const lg = new _T.CylinderGeometry(0.48, 0.48, 0.17, 12, 1, true,
        -Math.PI * 0.05, Math.PI * 1.1);
      lg.rotateZ(Math.PI / 2);                  // axis along x
      lg.translate(p[0], p[1], p[2]);
      return lg;
    });
    const linerM = new _T.Mesh(mergeGeometries(linerGeos), M(0x101114, 'liner'));
    linerM.material.side = _T.DoubleSide;
    linerM.userData.noCast = true;
    body.add(linerM);
    // lazy GLB swap: baked rest + tinted body replace the boxes, lamp mesh
    // joins (4 draws/car, same split the traffic cars use).
    let lres = null, dead = false;
    let rest = null, bm = null, lampM = null;   // code145: near-LOD refs
    vf3Bakes().then((res) => {
      if (dead || !res) return;
      for (const m of fb) m.visible = false;
      rest = new _T.Mesh(res.rest.geometry, res.rest.material);
      rest.userData.noCast = true;
      body.add(rest);
      bm = new _T.Mesh(res.body.geometry, res.rest.material.clone());
      bm.material.color.setHex(VF3_COLORS[ci]);   // white body x tint = paint
      bm.userData.noCast = true;
      body.add(bm);
      if (!_vf3LightMat) _vf3LightMat = new _T.MeshBasicMaterial({ vertexColors: true });
      lres = vf3LightGeo();
      lampM = new _T.Mesh(lres.geo, _vf3LightMat);
      body.add(lampM);
      let brakeOn = false;
      parts.tick = (dt, st) => {                 // brake/reverse lamp state
        const on = st.brake > 0.05 || st.throttle < -0.05;
        if (on !== brakeOn) {
          brakeOn = on;
          lres.geo.setAttribute('color',
            new _T.Float32BufferAttribute(on ? lres.brake : lres.idle, 3));
        }
      };
    }).catch(() => { /* fetch failed: boxes stay, no lamp mesh */ });
    // code145 VIEC: far LOD — car_vf_far2 (1027 tris) replaces rest+body+
    // wheels+lamps when the caller (oto_dep) flags the car as far.
    vf3FarBakes().then((fr) => {
      if (dead || !fr) return;
      const fr1 = new _T.Mesh(fr.rest.geometry, fr.rest.material);
      const fr2 = new _T.Mesh(fr.body.geometry, fr.rest.material.clone());
      fr2.material.color.setHex(VF3_COLORS[ci]);
      fr1.visible = fr2.visible = false;
      body.add(fr1); body.add(fr2);
      parts.lod = (far) => {
        for (const m of [rest, bm, lampM, im, linerM]) if (m) m.visible = !far;
        for (const m of fb) m.visible = !far;
        fr1.visible = fr2.visible = far;
      };
    }).catch(() => { /* far bake failed: near model only */ });
    parts.dispose = () => { dead = true; if (lres) lres.geo.dispose(); };
  } else if (type === 'cyclo') {
    // code155 VIEC: Hanoi xe ích lô — passenger compartment up front (cushioned
    // seat + curved canvas canopy), pedaler high on the rear saddle over one
    // thin spoked rear wheel, two thin spoked front wheels. Body parts fuse
    // into one vertex-coloured mesh (5 draws total for the whole cyclo).
    const cc = KIT.neon[(_live.length + 2) % KIT.neon.length];
    const bodyG = fuseColored([
      { g: new _T.BoxGeometry(0.95, 0.34, 1.05), c: cc, p: [0, 0.66, 0.50] },       // passenger tub
      { g: new _T.BoxGeometry(0.80, 0.22, 0.16), c: cc, p: [0, 0.74, 1.08] },       // front cowl
      { g: new _T.BoxGeometry(0.78, 0.12, 0.60), c: 0x8c2f39, p: [0, 0.88, 0.44] }, // cushion
      { g: new _T.BoxGeometry(0.78, 0.42, 0.12), c: 0x8c2f39, p: [0, 1.02, 0.10] }, // backrest
      { g: new _T.BoxGeometry(0.70, 0.06, 0.28), c: KIT.line, p: [0, 0.52, 1.06] }, // footrest
      { g: new _T.BoxGeometry(0.14, 0.10, 1.90), c: KIT.steelDark, p: [0, 0.44, -0.10] },  // main beam
      { g: new _T.BoxGeometry(0.26, 0.08, 0.44), c: KIT.steelDark, p: [0, 0.72, -0.72] },  // saddle
      // code180: seat post was 30 cm (y 0.37..0.67) — 1 cm short of the saddle
      // underside (0.68) and floating over the beam; lengthened to span both
      { g: new _T.CylinderGeometry(0.03, 0.03, 0.40, 6), c: KIT.steelDark, p: [0, 0.55, -0.72] },
      // code180: main beam ended 12 cm short of the rear hub (beam z -1.05..0.85
      // at y 0.39..0.49, hub at y 0.30) — drop plate joins beam bottom to hub
      { g: new _T.BoxGeometry(0.06, 0.18, 0.10), c: KIT.steelDark, p: [0, 0.34, -1.05] },
      // code180: handlebar float: stem from beam top (0.49) up to the bar (1.00)
      { g: new _T.CylinderGeometry(0.025, 0.025, 0.56, 6), c: KIT.steelDark, p: [0, 0.73, -0.22] },
      { g: new _T.CylinderGeometry(0.02, 0.02, 0.52, 6), c: KIT.steelDark, p: [0.52, 0.52, 0.95], r: [0.12, 0, 0] },
      { g: new _T.CylinderGeometry(0.02, 0.02, 0.52, 6), c: KIT.steelDark, p: [-0.52, 0.52, 0.95], r: [0.12, 0, 0] },
      { g: new _T.CylinderGeometry(0.045, 0.045, 0.07, 8), c: KIT.lamp, p: [0, 0.76, 1.14], r: [Math.PI / 2, 0, 0] },
    ]);
    const bodyM = new _T.Mesh(bodyG, vcMat());
    bodyM.userData.noCast = true;
    body.add(bodyM);
    // curved canvas canopy: half-tube arch springing over the passenger seat
    const canM = M(0x2e5d46, 'cycloCanopy');
    canM.side = _T.DoubleSide;
    const can = new _T.Mesh(new _T.CylinderGeometry(0.60, 0.60, 1.05, 14, 1, true, Math.PI / 2, Math.PI), canM);
    can.rotation.x = Math.PI / 2;
    can.scale.z = 0.62;   // code155: squash the arch vertically (low hood, not a wagon top)
    can.position.set(0, 0.90, 0.44);
    body.add(can);
    const bar = add(cyl(0.016, 0.016, 0.50, KIT.steelDark), 0, 1.00, -0.22);
    bar.rotation.z = Math.PI / 2;
    add(box(0.10, 0.05, 0.05, KIT.wire), 0.25, 1.00, -0.22);   // grips
    add(box(0.10, 0.05, 0.05, KIT.wire), -0.25, 1.00, -0.22);
    // thin spoked wheels: two front (steer), one rear
    const wf = spokeWheelGeo(0.28), wr = spokeWheelGeo(0.30);
    const wAt = (geo, x, y, z, steer) => {
      const g = new _T.Group();
      const wm = new _T.Mesh(geo, M(KIT.steelDark));
      g.add(wm);
      add(g, x, y, z);
      wheels.push(wm);
      if (steer) steerWheels.push(g);
    };
    wAt(wf, 0.52, 0.28, 0.95, true);
    wAt(wf, -0.52, 0.28, 0.95, true);
    wAt(wr, 0, 0.30, -1.05, false);
  } else { // bus
    // Box stand-in until the bus.glb bake lands (code155 VIEC): same lazy
    // swap as the car — the baked mesh hides the boxes and their wheels.
    const fb = [];
    const fbAdd = (m, x, y, z) => { add(m, x, y, z); fb.push(m); return m; };
    fbAdd(box(2.10, 2.10, 8.60, KIT.shutter), 0, 1.50, 0);       // body
    fbAdd(box(2.14, 0.80, 7.60, KIT.glass, 'glass'), 0, 1.95, 0); // window band
    fbAdd(box(2.14, 0.18, 8.62, KIT.line), 0, 1.10, 0);          // stripe
    fbAdd(box(2.00, 0.12, 8.40, KIT.line), 0, 2.62, 0);          // roof
    fbAdd(box(1.20, 0.30, 0.90, KIT.steelDark), 0, 2.80, -1.5);  // roof box
    fbAdd(box(1.60, 0.50, 0.10, KIT.steelDark), 0, 2.30, 4.31);  // destination panel
    fbAdd(box(0.34, 0.12, 0.06, KIT.lamp), 0.70, 0.75, 4.31);
    fbAdd(box(0.34, 0.12, 0.06, KIT.lamp), -0.70, 0.75, 4.31);
    for (const w of [[1.00, 3.00, true], [-1.00, 3.00, true], [1.00, -2.10, false],
      [-1.00, -2.10, false], [1.00, -3.20, false], [-1.00, -3.20, false]])
      fb.push(wheelAt(0.50, 0.30, w[0], 0.50, w[1], w[2]));
    let dead = false;
    busBakes().then((res) => {
      if (dead || !res) return;
      // code155 r2: REMOVE (not hide) the fallback wheel groups — vehdetail.js
      // captures their cylinder geometry into its hub list at spawn (it does
      // not check visibility then) and the orphan hub stars popped out as a
      // "spare wheel" beside the baked bus's own wheels; its render-time
      // attachedTo() guard drops them once they leave the scene graph.
      for (const m of fb) { if (m.isGroup) body.remove(m); else m.visible = false; }
      wheels.length = 0; steerWheels.length = 0;
      const bm = new _T.Mesh(res.rest.geometry, res.rest.material);
      bm.userData.noCast = true;
      body.add(bm);
    }).catch(() => { /* fetch failed: boxes stay */ });
    parts.dispose = () => { dead = true; };
  }
  return parts;
}

// ---- knockables: plastic stools + fruit carts that topple ----------------
// createKnockables(THREE, city, opts) -> { group, items, checkCircle, update }
export function createKnockables(THREE, city, opts) {
  _T = THREE;
  opts = opts || {};
  const pois = (city && city.pois) || {};
  const stoolSpots = pois.stoolSpots || [];
  const cartSpots = pois.marketSpots || [];
  const group = new _T.Group();
  const items = [];
  const FRUIT = [0xff8c42, 0xd23c3c, 0x8aff6a, 0xffd166, 0xc77dff, 0x38e1ff];

  // perf/drawcalls: a stool was 5 meshes and a cart 11, each its own draw even
  // when a few pixels tall. Bake every prop into ONE vertex-coloured mesh; the
  // material stays per item because the topple fade animates its opacity.
  function fuse(root) {
    root.updateMatrixWorld(true);
    const inv = new _T.Matrix4().copy(root.matrixWorld).invert();
    const pos = [], nor = [], col = [], idx = [];
    const v = new _T.Vector3(), mx = new _T.Matrix4(), nm = new _T.Matrix3();
    let shadow = false;
    for (const o of root.children.slice()) {
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal;
      const base = pos.length / 3, c = o.material.color;
      mx.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(mx);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(mx); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        col.push(c.r, c.g, c.b);
      }
      for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
      shadow = shadow || o.castShadow;
      root.remove(o); g.dispose();
    }
    const geo = new _T.BufferGeometry();
    geo.setAttribute('position', new _T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new _T.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new _T.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    const mesh = new _T.Mesh(geo, new _T.MeshLambertMaterial({ vertexColors: true }));
    mesh.castShadow = shadow;
    root.add(mesh);
    return [mesh.material];
  }
  function setOpacity(it, v) {
    for (const m of it.mats) {
      if (v < 1 && !m.transparent) { m.transparent = true; m.needsUpdate = true; }
      m.opacity = v;
    }
  }
  function addStool(x, z, i) {
    const g = new _T.Group();
    const pc = [0xff6b4a, 0x38e1ff, 0xffd166, 0x8aff6a, 0xff8fb1][i % 5];
    const seat = new _T.Mesh(new _T.CylinderGeometry(0.17, 0.17, 0.05, 10), M(pc));
    seat.position.y = 0.33; g.add(seat);
    for (const [lx, lz] of [[0.11, 0.11], [-0.11, 0.11], [0.11, -0.11], [-0.11, -0.11]]) {
      const leg = new _T.Mesh(new _T.BoxGeometry(0.035, 0.33, 0.035), M(pc));
      leg.position.set(lx, 0.165, lz); g.add(leg);
    }
    g.position.set(x, 0, z);
    g.rotation.y = (i * 2.399) % (Math.PI * 2);
    group.add(g);
    items.push({ x, z, r: 0.22, kind: 'stool', group: g, mats: fuse(g),
      state: 'up', t: 0, vx: 0, vz: 0, ax: 0, ay: 0, az: 1, av: 0, ang: 0, wait: 0 });
  }
  function addCart(x, z, i) {
    const g = new _T.Group();
    const wood = M(KIT.trunk).clone();
    const bodyM = new _T.Mesh(new _T.BoxGeometry(1.05, 0.55, 0.62), wood);
    bodyM.position.y = 0.55; g.add(bodyM);
    for (const sx of [-0.55, 0.55]) {
      const w = new _T.Mesh(new _T.CylinderGeometry(0.30, 0.30, 0.06, 12), M(KIT.steelDark));
      w.rotation.z = Math.PI / 2; w.position.set(sx, 0.30, 0); g.add(w);
    }
    for (let f = 0; f < 6; f++) {
      const fr = new _T.Mesh(new _T.SphereGeometry(0.09, 8, 6),
        M(FRUIT[(i + f) % FRUIT.length]));
      fr.position.set(-0.35 + (f % 3) * 0.35, 0.88, f < 3 ? -0.14 : 0.14);
      g.add(fr);
    }
    const pole = new _T.Mesh(new _T.CylinderGeometry(0.02, 0.02, 1.1, 6), M(KIT.steelDark));
    pole.position.set(0.4, 1.35, 0); g.add(pole);
    const awn = new _T.Mesh(new _T.BoxGeometry(1.15, 0.04, 0.75), M(KIT.neon[i % 5]));
    awn.position.set(0, 1.85, 0); awn.rotation.z = 0.08; g.add(awn);
    g.position.set(x, 0, z);
    g.rotation.y = (i * 1.618) % (Math.PI * 2);
    group.add(g);
    items.push({ x, z, r: 0.75, kind: 'cart', group: g, mats: fuse(g),
      state: 'up', t: 0, vx: 0, vz: 0, ax: 0, ay: 0, az: 1, av: 0, ang: 0, wait: 0 });
  }

  const nStool = Math.min(stoolSpots.length, opts.maxStools || 60);
  for (let i = 0; i < nStool; i++) addStool(stoolSpots[i].x, stoolSpots[i].z, i);
  const nCart = Math.min(cartSpots.length, opts.maxCarts || 16);
  for (let i = 0; i < nCart; i++) addCart(cartSpots[i].x, cartSpots[i].z, i);

  function topple(it, dx, dz, impact) {
    it.state = 'fall'; it.t = 0; it.ang = 0;
    const d = Math.hypot(dx, dz) || 1;
    const nx = dx / d, nz = dz / d;
    const slide = clamp(impact * 0.35, 1.2, 6);
    it.vx = nx * slide; it.vz = nz * slide;
    it.ax = -nz; it.ay = 0; it.az = nx;               // tip over travel direction
    it.av = 5 + ((it.x * 13 + it.z * 7) % 10) * 0.4;  // deterministic spin
    if (opts.onKnock) opts.onKnock(it);
  }

  return {
    group, items,
    checkCircle(x, z, r, impact) {
      for (const it of items) {
        if (it.state !== 'up') continue;
        const dx = it.x - x, dz = it.z - z;
        const rr = r + it.r;
        if (dx * dx + dz * dz < rr * rr) topple(it, -dx, -dz, impact);
      }
    },
    update(dt, px, pz) {
      for (const it of items) {
        // a 0.3 m stool is sub-pixel past ~100 m: skip its draws entirely
        if (px !== undefined && it.state === 'up')
          it.group.visible = (it.x - px) * (it.x - px) + (it.z - pz) * (it.z - pz) < 110 * 110;
        if (it.state === 'fall') {
          it.t += dt;
          it.group.position.x += it.vx * dt;
          it.group.position.z += it.vz * dt;
          const k = Math.exp(-2.4 * dt);
          it.vx *= k; it.vz *= k;
          it.ang += it.av * dt;
          it.group.quaternion.setFromAxisAngle(
            new _T.Vector3(it.ax, it.ay, it.az), Math.min(it.ang, Math.PI * 0.55));
          if (it.ang > Math.PI * 0.5) { it.state = 'down'; it.t = 0; }
        } else if (it.state === 'down') {
          it.t += dt;
          setOpacity(it, 1 - clamp(it.t / 0.5, 0, 1));
          if (it.t > 0.5) {
            it.state = 'gone'; it.t = 0; it.group.visible = false;
            it.wait = 5 + ((it.x * 31 + it.z * 17) % 100) / 25; // 5..9 s
          }
        } else if (it.state === 'gone') {
          it.t += dt;
          if (it.t > it.wait) {
            it.state = 'rise'; it.t = 0;
            it.group.visible = true;
            it.group.position.set(it.x, 0, it.z);
            it.group.quaternion.identity();
          }
        } else if (it.state === 'rise') {
          it.t += dt;
          setOpacity(it, clamp(it.t / 0.4, 0, 1));
          if (it.t > 0.4) { it.state = 'up'; setOpacity(it, 1); }
        }
      }
    },
  };
}