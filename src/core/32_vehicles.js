// 32_vehicles.js — arcade vehicle types, physics, knockables.
// Five types per TUN.veh: scooter (nimble default), motor, car, cyclo (slow+funny
// wobble), bus. Everything procedural, deterministic, no top-level side effects.
import { KIT, TUN, clamp, lerp, damp } from './00_const.js';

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

// Nearest point of a footprint ring to (x,z): { x, z, inside }.
function ringNearest(ring, x, z) {
  let bx = x, bz = z, bd = Infinity, inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = ring[j][0], az = ring[j][1], ex = ring[i][0] - ax, ez = ring[i][1] - az;
    const L2 = ex * ex + ez * ez;
    const t = L2 > 0 ? clamp(((x - ax) * ex + (z - az) * ez) / L2, 0, 1) : 0;
    const px = ax + ex * t, pz = az + ez * t, d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (d2 < bd) { bd = d2; bx = px; bz = pz; }
    if ((ring[i][1] > z) !== (az > z) && x < (ax - ring[i][0]) * (z - ring[i][1]) / (az - ring[i][1]) + ring[i][0]) inside = !inside;
  }
  return { x: bx, z: bz, inside };
}

// Circle-vs-AABB pushout + bounce for a state {x,z,vx,vz}. Returns impact speed.
// Optional `out` ({kind,x,z,speed}) is filled with the WORST hit so the caller
// can classify wall (tall box, top >= 1.7 m) vs prop (pole/railing/kerb) and
// wire consequences. Existing callers that omit `out` are unaffected.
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
  let touch = 0;   // F4-W1: depth of a RESTING contact (pushed out, vn >= 0)
  // the carriageway is always passable: a building box must never block a road
  const roads = _world.roads;
  const onRoad = boxes.length > 0 && !!(roads && roads.onRoad && roads.onRoad(st.x, st.z));
  for (let i = 0; i < boxes.length; i++) {
    const b = normAABB(boxes[i]);
    if (!b) continue;
    if (onRoad && b.x1 - b.x0 < 1000 && b.z1 - b.z0 < 1000) continue; // (map-edge walls stay solid)
    if (b.y0 !== undefined && b.y1 !== undefined &&
        (b.y1 < ey0 + 0.05 || b.y0 > ey1)) continue;
    const poly = boxes[i].poly, near = poly ? ringNearest(poly, st.x, st.z) : null;
    const cx = near ? near.x : clamp(st.x, b.x0, b.x1), cz = near ? near.z : clamp(st.z, b.z0, b.z1);
    let dx = st.x - cx, dz = st.z - cz;
    const d2 = dx * dx + dz * dz;
    if (near && near.inside) {
      if (d2 > 9) continue;          // deep inside a footprint: let the player walk out
    } else if (d2 >= radius * radius) continue;
    let d = Math.sqrt(d2), nx, nz;
    if (near && near.inside && d >= 1e-4) { nx = -dx / d; nz = -dz / d; d = -d; }
    else if (d < 1e-4) { // centre inside the box: push along smallest penetration
      const pl = st.x - b.x0, pr = b.x1 - st.x, pb = st.z - b.z0, pf = b.z1 - st.z;
      const m = Math.min(pl, pr, pb, pf);
      if (m > 3 && b.x1 - b.x0 < 1000 && b.z1 - b.z0 < 1000) continue; // deep inside: no teleport pop
      nx = m === pl ? -1 : m === pr ? 1 : 0;
      nz = m === pb ? -1 : m === pf ? 1 : 0;
      d = 0;
    } else { nx = dx / d; nz = dz / d; }
    st.x += nx * (radius - d);
    st.z += nz * (radius - d);
    const vn = st.vx * nx + st.vz * nz;
    if (vn < 0) {
      // a real crash bounces and loses speed; light contact only slides along
      const crash = vn < -1.5, rest = crash ? 1.35 : 1, keep = crash ? 0.82 : 1;
      st.vx = (st.vx - nx * vn * rest) * keep;
      st.vz = (st.vz - nz * vn * rest) * keep;
      const imp = -vn;
      if (imp > hit) {
        hit = imp;
        if (out) {
          out.kind = (b.y1 === undefined || b.y1 >= 1.7) ? 'wall' : 'prop';
          out.x = st.x; out.z = st.z; out.speed = imp; out.nx = nx; out.nz = nz;
        }
      }
    } else {
      // F4-W1: resting contact - the box already pushed the rider out, so nothing is
      // moving INTO it (vn >= 0) and no impact is recorded. Deepest one wins; speed = 0
      // keeps every consequence path inert (applyImpact returns at speed <= 1.0).
      const pen = radius - d;
      if (pen > touch) {
        touch = pen;
        if (out) {
          out.kind = (b.y1 === undefined || b.y1 >= 1.7) ? 'wall' : 'prop';
          out.x = st.x; out.z = st.z; out.speed = 0; out.nx = nx; out.nz = nz;
          out.touch = pen;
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
    const bK = (cmd && cmd.boost) ? 1.35 : 1;   // nitro (batch 2026-12-09)

    // decompose velocity into forward / lateral
    const fx = Math.sin(st.heading), fz = Math.cos(st.heading);
    const rx = fz, rz = -fx;                       // right = up x forward
    let vl = st.vx * fx + st.vz * fz;
    let vt = st.vx * rx + st.vz * rz;
    const vlPrev = vl;

    // engine / brake / reverse
    if (th > 0) vl += tun.a * bK * th * dt * (1 - 0.25 * clamp(vl / tun.v, 0, 1));  // nitro (batch 2026-12-09)
    else if (th < 0) vl += tun.a * 0.5 * th * dt;
    if (br > 0) {
      if (vl > 0.4) vl -= tun.a * 2.4 * br * dt;
      else vl -= tun.a * 0.45 * br * dt;           // slow reverse
    }
    vl -= vl * 0.18 * dt;                          // rolling drag
    vl = clamp(vl, -tun.v * 0.3, tun.v * bK);   // forward clamp raised by nitro (batch 2026-12-09)

    // speed-sensitive steering
    const sf = clamp(Math.abs(vl) / 5, 0, 1) * (1 - 0.32 * clamp(Math.abs(vl) / tun.v, 0, 1));
    // nose against a wall: the bars can still be turned, and it swings along the wall
    const wall = st._hit && st._hit.kind === 'wall' && Math.abs(vl) < 4 ? st._hit : null;
    if (wall) st._sfwF = 0.15; else st._sfwF = Math.max(0, (st._sfwF || 0) - dt);
    const sfw = (st._sfwF > 0 || (wall && Math.abs(sr) > 0.1)) ? Math.max(sf, 0.4) : sf;
    if (wall && th > 0) {
      const hx = Math.sin(st.heading), hz = Math.cos(st.heading);
      const side = hz * wall.nx - hx * wall.nz;       // which way the wall runs
      if (Math.abs(vl) < 1.5) {
        // C1b (DP 17:22Z): low-speed wall crawl -> drop |side| dead-zone gate; swing
        // direction = sign(vt), stable per-wall-face hash when |vt| ~ 0 (F4 43e: a
        // position hash flips every 0.5 m cell -> heading wobble instead of escape).
        let dir = vt > 0.05 ? 1 : vt < -0.05 ? -1 : 0;
        if (dir === 0) dir = ((((Math.round(wall.nx * 1e3) * 73856093) ^ (Math.round(wall.nz * 1e3) * 19349663)) >>> 0) % 2) ? 1 : -1;
        st.heading += dir * (hx * wall.nx + hz * wall.nz < 0 ? 1.6 : 0) * dt;
      } else if (Math.abs(side) > 0.35) {
        st.heading += (side > 0 ? 1 : -1) * (hx * wall.nx + hz * wall.nz < 0 ? 1.6 : 0) * dt;
      }
    }
    const drifting = br > 0.1 && Math.abs(sr) > 0.25 && Math.abs(vl) > 4;
    const steerK = tun.tr * (drifting ? 1.55 : 1);
    st.heading += sr * steerK * sfw * dt * (vl < -0.3 ? -1 : 1);

    // lateral grip: normal high, drifting low -> slide (drift feel)
    const gripK = drifting ? 1.3 : (type === 'cyclo' ? 8 : 6.5);
    vt *= Math.exp(-gripK * dt);
    if (drifting) vt += sr * Math.abs(vl) * 0.55 * dt; // kick the tail out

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
    const hitInfo = { kind: 'wall', speed: 0, x: st.x, z: st.z };
    const impact = collideCircle(st, def.r, hitInfo);
    st._hit = impact > 0 ? hitInfo : null;
    // F4-W1 (wedge m272-487): a resting contact leaves impact == 0, so st._hit stays
    // null and the wall-crawl in the steering block above never arms - the rider holds
    // full throttle into the corner and creeps at 0.2-0.4 m/s (the probe's KET window).
    // That block cannot see this contact: st._hit is consumed and nulled by
    // 30_player.js at the end of the frame, and this frame's collision runs after it.
    // So escape from here, where the contact is fresh. st.heading is re-read at the top
    // of the next update(), which lands the swing in motion. Position and velocity are
    // untouched and the return value is unchanged, so the on-foot path, applyImpact()
    // and onCrash() all keep exactly the inputs they have today.
    if (th > 0 && (impact > 0 || hitInfo.touch > 0) && st.speed < 1.5) {
      // F4-W2: 0.35 s of continuous slow contact with the throttle held is a wedge,
      // not driving (30_player.js:1079 corner-pinball). Normal riding never gets here.
      const gt = st._grindT = (st._grindT || 0) + dt;
      if (gt > 0.35 && !(st._back > 0)) {
        const wx = Math.sin(st.heading), wz = Math.cos(st.heading);
        if (wx * hitInfo.nx + wz * hitInfo.nz < 0) {   // nose points into the box
          let dir = vt > 0.05 ? 1 : vt < -0.05 ? -1 : 0;
          if (dir === 0) dir = ((((Math.round(hitInfo.nx * 1e3) * 73856093) ^ (Math.round(hitInfo.nz * 1e3) * 19349663)) >>> 0) % 2) ? 1 : -1;
          st.heading += dir * 1.6 * dt;
        }
        st._sfwF = 0.15;   // bars stay effective at creeping speed (same latch as above)
        if (gt > 1.2) {
          // corner pin: sliding along this face does not free it, so back off along -n
          // for 0.35 s and retry - the nose has swung meanwhile, so the next approach
          // meets the wall on a different face.
          st.vx = -hitInfo.nx * 1.6; st.vz = -hitInfo.nz * 1.6;
          st._grindT = 0; st._back = 0.35;
        } else {
          // slide ALONG the wall face: the tangent is perpendicular to n, so the next
          // frame's vn stays ~0 and the push-out cannot eat it. 1.1 m/s clears both
          // probe thresholds (spd >= 0.5, movedW >= 2 m per 5 s window).
          const tx = -hitInfo.nz, tz = hitInfo.nx;
          const sg = (st.vx * tx + st.vz * tz) >= 0 ? 1 : -1;
          st.vx = tx * sg * 1.1; st.vz = tz * sg * 1.1;
        }
      }
    } else {
      st._grindT = 0; st._back = 0;
    }
    if (impact > 6 && opts.onCrash) opts.onCrash(impact);

    // knockables (stools / fruit carts)
    if (_knock) _knock.checkCircle(st.x, st.z, def.r + 0.35, st.speed);

    // suspension bob + lean + pitch
    st.bobT += dt * (3 + st.speed * 0.55);
    const bobA = Math.min(st.speed / 7, 1) * 0.02 + (th > 0 ? 0.004 : 0);
    // deck-follow (bridge fix): ride the surface under the wheels — 0 outside
    // the bridge corridors (city.groundY), so behaviour is unchanged elsewhere
    // DR13: y-gate passes prev-frame wheel height st.y - passing UNDER a
    // grade-crossing deck no longer snaps the vehicle up onto it
    const gy = (_world && typeof _world.groundY === 'function') ? _world.groundY(st.x, st.z, st.y) : 0;
    st.y = gy + Math.abs(Math.sin(st.bobT * 3.1)) * bobA;
    const leanT = -sr * clamp(st.speed / tun.v, 0, 1) * (type === 'bus' ? 0.12 : 0.34);
    st.lean = damp(st.lean, leanT, 6, dt);
    const accel = (vl - vlPrev) / Math.max(dt, 1e-4);
    st.pitch = damp(st.pitch, clamp(-accel * 0.006, -0.07, 0.09), 5, dt);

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
    body.position.y = Math.sin(st.bobT * 6.2) * 0.008;

    // wheels spin + front steer
    const spin = (vl / 0.32) * dt;
    for (let i = 0; i < parts.wheels.length; i++) parts.wheels[i].rotation.x += spin;
    if (parts.steerWheels) {
      for (let i = 0; i < parts.steerWheels.length; i++)
        parts.steerWheels[i].rotation.y = damp(parts.steerWheels[i].rotation.y, sr * 0.45, 10, dt);
    }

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
    },
  };
  _live.push(veh);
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
// kind: 'ped' | 'vehicle' | 'wall' | 'prop'. ctx = GH (state/police/audio).
// ps = the PLAYER state (carries health). Throttled so one crash is not
// triple-counted when several systems report the same hit in one frame.
export function applyImpact(ctx, ps, info) {
  if (!ctx || !info) return;
  const speed = info.speed || 0;
  if (speed <= 1.0) return;                 // brushing contact: no consequence
  const kind = info.kind || 'wall';
  const st = ctx.state;
  const now = (st && typeof st.t === 'number') ? st.t : 0;
  if (st && now - (st._lastImpactT === undefined ? -9 : st._lastImpactT) < 0.12) return;
  if (st) st._lastImpactT = now;
  // camera-shake CONTRACT — the camera module consumes this; we never shake here
  if (st) st.impact = { t: now, speed, x: info.x, z: info.z, kind };
  // train = instant death (user 2026-12-09: "tàu đâm không chết" — trains used
  // to have NO player collision; 25_traffic.js now reports kind:'train')
  // health loss on heavy impacts (player is the crasher; peds are the victims)
  if (ps && kind === 'train') {
    ps.health = 0;
  } else if (ps && speed > 5 && kind !== 'ped') {
    let f = clamp((speed - 5) * 1.7, 0, 38);
    if (ps.helmet) f *= 0.6;              // shop item: helmet absorbs 40%
    ps.health = clamp((ps.health === undefined ? 100 : ps.health) - f, 0, 100);
  }
  // police heat rises on fast / reckless collisions (running someone over = worst)
  if (ctx.police && typeof ctx.police.addHeat === 'function' && speed > 5) {
    ctx.police.addHeat(clamp((speed - 5) * (kind === 'ped' ? 0.12 : 0.05), 0.02, 0.7));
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
export function collideVehicleBodies(st, radius) {
  let worst = null;
  for (let i = 0; i < _live.length; i++) {
    const vs = _live[i].state;
    if (vs === st || vs.occupied || (_live[i].group && !_live[i].group.visible)) continue;        // skip self + the ridden vehicle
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
      vs.vx = (vs.vx || 0) + nx * vn * 0.5;            // shove the other body too
      vs.vz = (vs.vz || 0) + nz * vn * 0.5;
      vs.speed = Math.hypot(vs.vx, vs.vz);
    }
    if (!worst || rel > worst.speed)
      worst = { kind: 'vehicle', speed: Math.max(rel, 1.2), x: st.x, z: st.z };
  }
  return worst;
}

// ---- type models (face +z, origin on ground, added to `body`) ------------
// returns { wheels:[Mesh], steerWheels:[Group] }
function buildTypeModel(type, opts, body) {
  const col = KIT.scooter[opts.colorIdx !== undefined ? opts.colorIdx
    : (_live.length % KIT.scooter.length)];
  const wheels = [], steerWheels = [];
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
    const bar = add(cyl(0.018, 0.018, 0.52, KIT.steelDark), 0, 0.94, 0.50);
    bar.rotation.z = Math.PI / 2;
    add(box(0.05, 0.05, 0.10, KIT.wire), 0.24, 0.94, 0.50);
    add(box(0.05, 0.05, 0.10, KIT.wire), -0.24, 0.94, 0.50);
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
    const bar = add(cyl(0.018, 0.018, 0.56, KIT.steelDark), 0, 0.90, 0.42);
    bar.rotation.z = Math.PI / 2;
    add(cyl(0.06, 0.06, 0.06, KIT.lamp, 8), 0, 0.72, 0.56);
    add(cyl(0.04, 0.05, 0.55, KIT.rail, 8), 0.16, 0.26, -0.30).rotation.x = Math.PI / 2;
    add(cyl(0.04, 0.05, 0.55, KIT.rail, 8), -0.16, 0.26, -0.30).rotation.x = Math.PI / 2;
    wheelAt(0.30, 0.12, 0, 0.30, 0.70, true);
    wheelAt(0.30, 0.12, 0, 0.30, -0.60, false);
  } else if (type === 'car') {
    add(box(1.68, 0.48, 3.70, col), 0, 0.56, 0);               // lower body
    add(box(1.50, 0.46, 1.90, col), 0, 1.02, -0.15);           // cabin
    add(box(1.56, 0.34, 1.70, KIT.glass, 'glass'), 0, 1.04, -0.15); // window band
    add(box(1.70, 0.12, 0.30, KIT.steelDark), 0, 0.36, 1.80);  // bumpers
    add(box(1.70, 0.12, 0.30, KIT.steelDark), 0, 0.36, -1.80);
    add(box(0.30, 0.10, 0.06, KIT.lamp), 0.55, 0.62, 1.86);
    add(box(0.30, 0.10, 0.06, KIT.lamp), -0.55, 0.62, 1.86);
    add(box(0.26, 0.10, 0.06, KIT.uiRed), 0.58, 0.62, -1.86);
    add(box(0.26, 0.10, 0.06, KIT.uiRed), -0.58, 0.62, -1.86);
    wheelAt(0.34, 0.24, 0.82, 0.34, 1.22, true);
    wheelAt(0.34, 0.24, -0.82, 0.34, 1.22, true);
    wheelAt(0.34, 0.24, 0.82, 0.34, -1.22, false);
    wheelAt(0.34, 0.24, -0.82, 0.34, -1.22, false);
  } else if (type === 'cyclo') {
    const cc = KIT.neon[(_live.length + 2) % KIT.neon.length];
    add(box(1.00, 0.46, 1.00, cc), 0, 0.52, 0.55);             // passenger box
    add(box(0.90, 0.30, 0.28, cc), 0, 0.42, 1.10);             // front cowl
    add(box(1.06, 0.05, 1.15, KIT.line), 0, 1.38, 0.55);       // canopy
    add(box(0.80, 0.10, 0.55, KIT.steelDark), 0, 0.78, 0.45);  // passenger seat
    for (const sx of [-0.48, 0.48]) for (const sz of [0.05, 1.05])
      add(cyl(0.02, 0.02, 0.85, KIT.steelDark, 6), sx, 0.95, sz);
    add(box(0.14, 0.08, 1.10, KIT.steelDark), 0, 0.42, -0.55); // bike frame
    add(box(0.24, 0.07, 0.42, KIT.steelDark), 0, 0.80, -0.72); // saddle
    const bar = add(cyl(0.016, 0.016, 0.50, KIT.steelDark), 0, 1.02, -0.18);
    bar.rotation.z = Math.PI / 2;
    add(cyl(0.04, 0.04, 0.05, KIT.lamp, 8), 0, 0.62, 1.24);
    wheelAt(0.28, 0.10, 0.52, 0.28, 0.95, true);
    wheelAt(0.28, 0.10, -0.52, 0.28, 0.95, true);
    wheelAt(0.30, 0.10, 0, 0.30, -1.05, false);
  } else { // bus
    add(box(2.10, 2.10, 8.60, KIT.shutter), 0, 1.50, 0);       // body
    add(box(2.14, 0.80, 7.60, KIT.glass, 'glass'), 0, 1.95, 0); // window band
    add(box(2.14, 0.18, 8.62, KIT.line), 0, 1.10, 0);          // stripe
    add(box(2.00, 0.12, 8.40, KIT.line), 0, 2.62, 0);          // roof
    add(box(1.20, 0.30, 0.90, KIT.steelDark), 0, 2.80, -1.5);  // roof box
    add(box(1.60, 0.50, 0.10, KIT.steelDark), 0, 2.30, 4.31);  // destination panel
    add(box(0.34, 0.12, 0.06, KIT.lamp), 0.70, 0.75, 4.31);
    add(box(0.34, 0.12, 0.06, KIT.lamp), -0.70, 0.75, 4.31);
    wheelAt(0.50, 0.30, 1.00, 0.50, 3.00, true);
    wheelAt(0.50, 0.30, -1.00, 0.50, 3.00, true);
    wheelAt(0.50, 0.30, 1.00, 0.50, -2.10, false);
    wheelAt(0.50, 0.30, -1.00, 0.50, -2.10, false);
    wheelAt(0.50, 0.30, 1.00, 0.50, -3.20, false);
    wheelAt(0.50, 0.30, -1.00, 0.50, -3.20, false);
  }
  return { wheels, steerWheels };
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

  function cloneMats(root) {
    const mats = [];
    root.traverse((o) => {
      if (o.isMesh && mats.indexOf(o.material) < 0) {
        o.material = o.material.clone();
        mats.push(o.material);
      }
    });
    return mats;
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
    items.push({ x, z, r: 0.22, kind: 'stool', group: g, mats: cloneMats(g),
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
    items.push({ x, z, r: 0.75, kind: 'cart', group: g, mats: cloneMats(g),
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
    update(dt) {
      for (const it of items) {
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