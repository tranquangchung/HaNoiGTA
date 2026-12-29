// citymuon.js — task-5 (VIEC code107 #5): bus stops on the sidewalk of big
// roads + wooden moored boats replacing the sampan boxes on the Red River.
// Each set is ONE baked InstancedMesh (1 draw call). Load fail / offline: the
// sampan boxes (20_city.js 'boatFB' mesh) stay visible and no stops appear —
// nothing errors, nothing blocks a road, shop or mission coordinate.
import { createMuon } from './muon_xe.js';

const MAX_STOPS = 6;        // at most six stops along the ring-road sidewalk
const BOAT_Y = -0.10;       // hull sits slightly under the waterline (y=0.02)
// rotY of each GLB so its length runs along the street / river (tuned in the
// studio test citymuon_test.py)
const STOP_ROT = 0;
const BOAT_ROT = Math.PI / 2;
const XS = [-560, -420, -260, -60, 140, 340, 540, 740, 940];
const SIDES = [1, -1, 1, -1, 1, -1, 1, -1, 1];

export function create(ctx) {
  const city = ctx.city;
  const THREE = ctx.THREE;
  if (!city || !city.roads) return {};
  const muon = createMuon(ctx);
  const stops = busStopSpots(city);
  window.CMUON_DEBUG = { stops, boats: (city.pois && city.pois.boatSpots) || [], info: stops.info };

  // ---- bus stops: sidewalk strip beside the ring road (z = 760) ----
  // The ring road is the big road with a real sidewalk on both sides:
  // 20_city.js ringRoad() + the west segment draw 2.1 m walkPave strips at
  // z = 760 +- 10.5. Candidates alternate sides; a spot whose sidewalk is
  // taken (collider within 1.5 m: pole, bench, shop front) is skipped, so
  // stops never block a path, a shop door or a mission coordinate.
  function busStopSpots(c) {
    const out = [];
    const info = { qhit: 0 };
    for (let i = 0; i < XS.length && out.length < MAX_STOPS; i++) {
      const x = XS[i], z = 760 + SIDES[i] * 10.5;
      if (c.colliders && c.colliders.query(x, z, 1.5).length) { info.qhit++; continue; }
      out.push({ x, z, ry: 0 });
    }
    info.n = out.length;
    out.info = info;
    return out;
  }

  const place = (set, spots, rotY, y, col) => {
    if (!set || !spots.length) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3(1, 1, 1);
    const up = new THREE.Vector3(0, 1, 0);
    spots.slice(0, col === 0 ? spots.length : col).forEach((s, i) => {
      p.set(s.x, y, s.z);
      q.setFromAxisAngle(up, rotY + (s.ry || 0));
      m.compose(p, q, sc);
      set.set(i, m);
    });
    set.count(Math.min(spots.length, col || spots.length));
    set.flush();
  };

  // code145: distance cull per instance — hidden with 10% hysteresis so the
  // swap never flickers at the boundary. Saves 35k (boats) + 17k (stops) tris
  // when the player is far from the river / ring road.
  function culler(set, spots, rotY, y, R) {
    if (!set) return () => {};
    const on = spots.map(() => true);
    const sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3();
    const R2 = R * R, R2o = R2 * 1.21;
    let n = 0;
    return () => {
      const pl = ctx.player && ctx.player.state;
      if (!pl || ((n++ & 7) !== 0)) return;             // ~8 Hz is plenty
      let px = 1e9, pz = 1e9;
      if (!pl.onFoot && pl.vehicle) { px = pl.vehicle.state.x; pz = pl.vehicle.state.z; }
      else { px = pl.x; pz = pl.z; }
      let dirty = false;
      for (let i = 0; i < spots.length; i++) {
        const s = spots[i];
        const dx = px - s.x, dz = pz - s.z, d2 = dx * dx + dz * dz;
        if (on[i] && d2 > R2o) { on[i] = false; dirty = true; }
        else if (!on[i] && d2 < R2) { on[i] = true; dirty = true; }
      }
      if (!dirty) return;
      // code145: pack visible spots into the instance prefix, count() the rest
      // away — scaled-0 degenerate instances still cost tris in the draw count
      let k = 0;
      for (let i = 0; i < spots.length; i++) {
        if (!on[i]) continue;
        const s = spots[i];
        p.set(s.x, y, s.z);
        q.setFromAxisAngle(up, rotY + (s.ry || 0));
        m.compose(p, q, sc);
        set.set(k++, m);
      }
      set.count(k);
      set.group.visible = k > 0;
      set.flush();
    };
  }
  let cullStops = () => {}, cullBoats = () => {};

  // ---- bus stops ----
  muon.inst('busstop', MAX_STOPS, {}).then((set) => {
    if (!set) return;
    place(set, stops, STOP_ROT, 0, 0);
    set.group.name = 'muon_stops';
    ctx.scene.add(set.group);
    cullStops = culler(set, stops, STOP_ROT, 0, 150);
    // solid footprint per stop (rotated AABB), like every other street prop
    if (city.colliders)
      for (const s of stops) {
        const c = Math.abs(Math.cos(s.ry)), sn = Math.abs(Math.sin(s.ry));
        const hx = 1.5 * c + 0.7 * sn, hz = 1.5 * sn + 0.7 * c;
        city.colliders.add([s.x - hx, 0, s.z - hz], [s.x + hx, 2.4, s.z + hz], 'nhà chờ xe buýt');
      }
  }).catch(() => {});

  // ---- wooden boats on the old sampan spots ----
  const bspots = (city.pois && city.pois.boatSpots) || [];
  muon.inst('boat', bspots.length || 5, {}).then((set) => {
    if (!set || !bspots.length) return;
    place(set, bspots, BOAT_ROT, BOAT_Y, 0);
    set.group.name = 'muon_boats';
    ctx.scene.add(set.group);
    cullBoats = culler(set, bspots, BOAT_ROT, BOAT_Y, 250);
    const fb = ctx.scene.getObjectByName('boatFB');   // fallback boxes: retired
    if (fb) fb.visible = false;
  }).catch(() => {});

  return { update: () => { cullStops(); cullBoats(); } };
}