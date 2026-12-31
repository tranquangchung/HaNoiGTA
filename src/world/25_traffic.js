// 25_traffic.js — instanced traffic, pedestrians, vendors, trains, traffic lights.
// Exports buildTraffic(THREE, city, opts). No top-level side effects.
import { KIT, LAYOUT, TUN, mulberry32, clamp, angLerp, damp } from '../core/00_const.js';
import { applyImpact, inAir } from '../core/32_vehicles.js';

const LAMP_ON = [0xff0a12, 0xffb020, 0x3aff6e]; // red / amber / green
const LAMP_OFF = 0x15171c;
// s: green 10, amber 3, red 13. Two equal halves, so crossing roads alternate exactly.
const LIGHT_CYCLE = 26, GREEN = 10, AMBER = 3;   // the two roads never show the same colour
const mod = (a, n) => ((a % n) + n) % n;

// Minimal road graph used when city.roads is missing (standalone / stub safety).
function fallbackRoads() {
  const nodes = [], edges = [];
  const step = 200;
  for (let gx = -3; gx <= 4; gx++) for (let gz = -3; gz <= 3; gz++)
    nodes.push({ x: gx * step, z: gz * step, type: 'j' });
  const id = (ix, iz) => (ix + 3) * 7 + (iz + 3);
  for (let ix = -3; ix <= 4; ix++) for (let iz = -3; iz <= 3; iz++) {
    if (ix < 4) edges.push({ a: id(ix, iz), b: id(ix + 1, iz), kind: 'street', w: 8 });
    if (iz < 3) edges.push({ a: id(ix, iz), b: id(ix, iz + 1), kind: 'street', w: 8 });
  }
  return { nodes, edges, nearest: () => null, randomPoint: () => null, rings: [] };
}

export function buildTraffic(THREE, city, opts = {}) {
  const rng = mulberry32(opts.seed ?? 20261208);
  const group = new THREE.Group();
  group.name = 'traffic';

  // ---- scratch (never allocated per frame) ----
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const _v = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
  const _c = new THREE.Color(), _white = new THREE.Color(0xffffff);
  // deck-follow: worlds exposing city.groundY (OSM bridges, hand-city Long Bien /
  // The Huc corridors) lift ground-level instances so AI rides the deck, not under it
  const _gyf = (city && typeof city.groundY === 'function') ? city.groundY : null;
  function setInst(mesh, i, x, y, z, h) {
    if (_gyf && y < 6) y += _gyf(x, z);
    _e.set(0, h, 0); _q.setFromEuler(_e); _v.set(x, y, z);
    _m.compose(_v, _q, _one); mesh.setMatrixAt(i, _m);
  }
  // merge geos (position/normal/uv, +color when any part carries one) into one
  // non-indexed geometry; parts without color fall back to white
  function mergeGeos(list) {
    const parts = []; let n = 0, hasC = false;
    for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; parts.push(g); n += g.attributes.position.count; if (g.attributes.color) hasC = true; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const col = hasC ? new Float32Array(n * 3) : null;
    let o = 0;
    for (const g of parts) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      if (col) { if (g.attributes.color) col.set(g.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + c) * 3); }
      o += c;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  }
  // code148: vertex-colour helper for the near-LOD kit (white parts take the
  // per-instance tint, dark parts stay dark under any tint)
  const _pm = new THREE.Matrix4(), _pe = new THREE.Euler();
  function vc(g, hex) {
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    _c.setHex(hex);
    for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  }
  function put(g, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (rx || ry || rz) { _pe.set(rx, ry, rz); g.applyMatrix4(_pm.makeRotationFromEuler(_pe)); }
    g.translate(x, y, z);
    return vc(g, hex);
  }
  const PB = (w, h, d, hex, x, y, z, rx, ry, rz) => put(new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz);
  const PC = (rt, rb, h, seg, hex, x, y, z, rx, ry, rz, open, ts, tl) =>
    put(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!open, ts, tl), hex, x, y, z, rx, ry, rz);
  // Standard (not Lambert): slight emissive keeps the stylized flat look readable
  const lam = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.16, roughness: 0.55, metalness: 0.05 });
  function inst(geo, mat, count, colors) {
    const m = new THREE.InstancedMesh(geo, mat, count);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    if (colors) {
      m.userData.cols = colors;            // kept for the distance-cull rewrite
      for (let i = 0; i < count; i++) m.setColorAt(i, colors[i] || _white);
      m.instanceColor.needsUpdate = true;
    }
    return m;
  }
  // world position of a local offset (lx right, ly up, lz forward) under heading h at (px,pz)
  // writes into shared _lo (no per-call allocation)
  const _lo = [0, 0, 0];
  function localOff(px, pz, h, lx, ly, lz) {
    const cs = Math.cos(h), sn = Math.sin(h);
    _lo[0] = px + lx * cs + lz * sn; _lo[1] = ly; _lo[2] = pz - lx * sn + lz * cs;
    return _lo;
  }
  // task-4: place one muon instanced set (all its InstancedMeshes) on the road
  // deck — same groundY lift as setInst, y = 0 because the GLBs sit on their wheels
  function muPut(set, i, x, z, h) {
    let y = 0;
    if (_gyf) y += _gyf(x, z);
    _e.set(0, h, 0); _q.setFromEuler(_e); _v.set(x, y, z);
    _m.compose(_v, _q, _one);
    set.set(i, _m);
  }

  // ---- road graph ----
  const roads = (city && city.roads && city.roads.edges && city.roads.edges.length) ? city.roads : fallbackRoads();
  const nodes = roads.nodes;
  // Ground-level graph only: elevated edges (the Long Bien truss deck, y:9) are
  // drawn by the landmark builder, but AI vehicles render at y=0 and collide
  // y-blind (2D), so deck traffic was invisible under the bridge yet froze the
  // player scooter against it (deterministic deadlock @ x~1027 z~-160, 2026-12-09).
  const rawEdges = roads.edges.filter((e) => e.y == null);
  // rail flag: edges wholly inside the train-street corridor are OFF LIMITS to
  // every AI vehicle (cars/buses/police must never enter; scooters must not run
  // the rails). The player is unaffected — he rides by physics, not the graph.
  const inCorr = (p) => Math.abs(p.x - LAYOUT.trainSt.x) < 10 && p.z > -990 && p.z < -690;
  const E = rawEdges.map((e) => {
    const A = nodes[e.a], B = nodes[e.b];
    const dx = B.x - A.x, dz = B.z - A.z;
    const len = Math.max(1e-3, Math.hypot(dx, dz));
    return { a: e.a, b: e.b, kind: e.kind || 'street', w: e.w || 7, ax: A.x, az: A.z, ux: dx / len, uz: dz / len, len,
             rail: inCorr(A) && inCorr(B) };
  });
  const adj = nodes.map(() => []);
  for (let i = 0; i < E.length; i++) { adj[E[i].a].push(i); adj[E[i].b].push(i); }
  const eBuckets = E.map(() => []);   // item 4: per-edge car-following buckets (queues city-wide, not just near the player)
  // VIEC item 4: node -> outgoing edges, for the CROSS-EDGE pair pass below
  // (a queue backed up from the next junction is invisible same-edge only).
  const outE = nodes.map(() => []);
  for (let i = 0; i < E.length; i++) { outE[E[i].a].push({ e: i, fromA: true }); outE[E[i].b].push({ e: i, fromA: false }); }
  // VIEC round-2: some junctions have two graph nodes 1-2 m apart (OSM split).
  // A vehicle exiting one node can overlap a vehicle entering the neighbour's
  // edge — outE per-node misses that pair. Merge exits of nodes within 4 m.
  const outEPlus = nodes.map((nd, i) => {
    const seen = new Set(), out = [];
    for (let j = 0; j < nodes.length; j++) {
      const m = nodes[j], ddx = m.x - nd.x, ddz = m.z - nd.z;
      if (ddx * ddx + ddz * ddz > 16) continue;
      for (const o of outE[j]) { const key = o.e * 2 + (o.fromA ? 1 : 0); if (!seen.has(key)) { seen.add(key); out.push(o); } }
    }
    return out.length ? out : outE[i];
  });
  // lane offset with a narrow-alley floor: on w~2.6 m alleys the raw formula
  // put opposing lanes only ~0.87 m apart (head-on pair = passCrash under the
  // law); keep every lane >= 0.55 m off the centreline (oncoming >= 1.1 m).
  const laneLat = (w) => -Math.max(w * 0.22 * (0.7 + 0.6 * rng()), Math.min(0.55, w * 0.25));
  // is any same-direction vehicle within 14 m of this edge's entry at node n?
  // (fix10: was 6 m — a queue tail 7-13 m down the exit looked "clear", the
  // drawn exit was picked, and the car froze 6 m past the centre = midSamples)
  const entryBusy = (ei, n) => {
    const oe = E[ei], edir = oe.a === n ? 1 : -1, ob = eBuckets[ei];
    for (let bi = 0; bi < ob.length; bi++) {
      const w = ob[bi];
      if (w.dir !== edir || w.edge !== ei) continue;   // stale-bucket guard
      if ((edir > 0 ? w.t * oe.len : (1 - w.t) * oe.len) < 14) return true;
    }
    return false;
  };

  // ---- pois / vendor spots ----
  const pois = (city && city.pois) || {};
  const oq = LAYOUT.oq;
  const stoolSpots = (pois.stoolSpots && pois.stoolSpots.length) ? pois.stoolSpots : null;
  const marketSpots = (pois.marketSpots && pois.marketSpots.length) ? pois.marketSpots : null;

  // pedestrian target pool (pre-generated so update never allocates)
  const ptPool = [];
  if (typeof roads.randomPoint === 'function') {
    for (let i = 0; i < 240; i++) {
      const p = roads.randomPoint(rng);
      // train-street corridor is car- AND ped-free: keep stroll targets off the
      // rails (round-4: a ped capsule stood mid-track in the train-street shot)
      if (p && isFinite(p.x) && isFinite(p.z) &&
          !(Math.abs(p.x - LAYOUT.trainSt.x) < 10 && p.z > -990 && p.z < -690)) {
        ptPool.push({ x: p.x, z: p.z });
      }
    }
  }
  if (!ptPool.length) {
    for (let i = 0; i < 240; i++) {
      const e = E[(rng() * E.length) | 0], t = rng();
      ptPool.push({
        x: e.ax + e.ux * e.len * t + (rng() - 0.5) * e.w * 1.6,
        z: e.az + e.uz * e.len * t + (rng() - 0.5) * e.w * 1.6,
      });
    }
  }

  // ---- traffic lights: poles + lamp state machine ----
  let poles = (city && city.lightsPoles) || null;
  if (!poles || !poles.length) {
    poles = [];
    const js = [];
    for (let i = 0; i < nodes.length; i++) if (nodes[i].type === 'j') js.push(i);
    const stride = Math.max(1, Math.ceil(js.length / 48));
    for (let i = 0; i < js.length; i += stride) poles.push({ x: nodes[js[i]].x, z: nodes[js[i]].z });
  }
  if (poles.some((p) => p.sig)) poles = poles.filter((p) => !p.lampOnly);
  const P = poles.length;
  // where the heads stand: every corner of the junction (pole.sig, set by the
  // city), or the pole itself. All heads of one pole show the same phase.
  const heads = [], headOf = [], headJ = [];
  for (let j = 0; j < P; j++) {
    headOf.push([]);
    for (const s of poles[j].sig || [{ x: poles[j].x, z: poles[j].z, ry: 0 }]) {
      headOf[j].push(heads.length);
      headJ.push(j);
      heads.push(s);
    }
  }
  const NH = heads.length;
  const junctions = poles.map((p) => ({ x: p.x, z: p.z, cx: p.cx === undefined ? p.x : p.cx, cz: p.cz === undefined ? p.z : p.cz,
    dx: p.dx === undefined ? 0 : p.dx, dz: p.dz === undefined ? 1 : p.dz, off: rng() * LIGHT_CYCLE, st: ['', ''] }));
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 6.4, 6, 1, true);
  // signal head: a four-sided housing round the corner post. Each side speaks to the
  // road it faces: opposite sides agree, neighbouring sides never do.
  // One lamp instance = the two opposite sides that look along one road.
  const HEAD_Y = 4.95, LAMP_DY = 0.54;
  const plateGeo = mergeGeos([
    new THREE.BoxGeometry(0.62, 1.74, 0.62),
    new THREE.BoxGeometry(0.78, 0.06, 0.78).translate(0, 0.9, 0),     // cap
  ]);
  const lampGeo = mergeGeos([0, 1].map((k) => new THREE.CircleGeometry(0.21, 9).translate(0, 0, 0.325).rotateY(k * Math.PI)));
  const poleMesh = inst(poleGeo, lam(KIT.pole), NH);
  const plateMesh = inst(plateGeo, lam(0x23262c), NH);
  poleMesh.userData.thin = plateMesh.userData.thin = { k: 420 };   // 39_trim.js: only what the camera can see
  const lampCols = new Array(NH * 6).fill(null).map(() => new THREE.Color(LAMP_OFF));
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  lampMat.color.multiplyScalar(1.8);   // >1 → signal lamps bloom at night
  const lampMesh = inst(lampGeo, lampMat, NH * 6, lampCols);
  lampMesh.userData.noCast = true;      // flat discs on the housing, whose shadow covers theirs
  for (let j = 0; j < NH; j++) {
    const { x: px, z: pz, ry } = heads[j];
    setInst(poleMesh, j, px, 3.2, pz, 0);
    setInst(plateMesh, j, px, HEAD_Y, pz, ry || 0);
  }
  // the two face pairs of a head: ry (road the post was aligned to) and across it
  const faceAxis = heads.map(() => 0);
  headOf.forEach((l, j) => { for (const i of l) { const J = junctions[j], ry = heads[i].ry || 0, ux = Math.sin(ry), uz = Math.cos(ry);
    faceAxis[i] = Math.abs(ux * J.dx + uz * J.dz) >= Math.abs(ux * J.dz - uz * J.dx) ? 0 : 1; } });
  function setLamp(j, axis, which, on) {
    _c.setHex(on ? LAMP_ON[which] : LAMP_OFF);
    for (const i of headOf[j]) lampCols[i * 6 + axis * 3 + which].copy(_c);
  }
  // Only the lamps in view and within 450 m (under one pixel) are submitted.
  // The city has thousands; a street view shows about a tenth of them.
  let lampTrim = null;
  // the road axis the player is on (countdown chip, red-light check)
  let plX = NaN, plZ = NaN, plJ = -1, plAxis = 0;
  function packLamps() {
    const v = lampTrim && lampTrim.view;
    let n = 0;
    for (let j = 0; j < NH; j++) {
      const { x, z, ry } = heads[j];
      if (v && v.x < 1e8 && ((x - v.x) ** 2 + (z - v.z) ** 2 > 450 * 450 || !lampTrim.sees(x, z, 1))) continue;
      for (let a = 0; a < 2; a++) {           // its own road, then the road across it
        const ax = a ? 1 - faceAxis[j] : faceAxis[j], fy = (ry || 0) + a * Math.PI / 2;
        for (let k = 0; k < 3; k++, n++) {    // red, amber, green
          setInst(lampMesh, n, x, HEAD_Y + (1 - k) * LAMP_DY, z, fy);
          lampMesh.setColorAt(n, lampCols[j * 6 + ax * 3 + k]);
        }
      }
    }
    lampMesh.count = n;
    lampMesh.instanceMatrix.needsUpdate = lampMesh.instanceColor.needsUpdate = true;
  }
  function phaseAt(t, off, axis) { return mod(t + off + axis * LIGHT_CYCLE / 2, LIGHT_CYCLE); }
  // sets both lights of junction j for time t; true when one of them switched
  function setJunction(j, t) {
    const J = junctions[j];
    let changed = false;
    for (let a = 0; a < 2; a++) {
      const ph = phaseAt(t, J.off, a), st = ph < GREEN ? 'green' : ph < GREEN + AMBER ? 'amber' : 'red';
      if (st === J.st[a]) continue;
      J.st[a] = st; changed = true;
      setLamp(j, a, 0, st === 'red'); setLamp(j, a, 1, st === 'amber'); setLamp(j, a, 2, st === 'green');
    }
    return changed;
  }
  for (let j = 0; j < P; j++) setJunction(j, 0);
  packLamps();
  group.add(poleMesh, plateMesh, lampMesh);

  // Crossing roads take turns: while one shows green or amber, the other is red.
  // Axis 0 = the road along junction.(dx, dz), axis 1 = the road across it.
  function nearestLight(x, z, r) {
    let best = -1, bd = r * r;
    for (let j = 0; j < P; j++) {
      const J = junctions[j], dx = J.x - x, dz = J.z - z, d2 = dx * dx + dz * dz;
      if (d2 < bd) { bd = d2; best = j; }
    }
    return best;
  }
  const axisOf = (J, ux, uz) => (Math.abs(ux * J.dx + uz * J.dz) >= Math.abs(ux * J.dz - uz * J.dx) ? 0 : 1);
  // The light the player faces: the road they came in on, kept while they are
  // inside the junction so that turning there does not swap their light.
  function playerAxis(j) {
    if (j === plJ) return plAxis;
    const J = junctions[j];
    return plX === plX ? axisOf(J, plX - J.cx, plZ - J.cz) : 0;
  }
  function trackPlayer(p) {
    if (!p) return;
    plX = p.x; plZ = p.z;
    const near = (j, r) => (junctions[j].cx - p.x) ** 2 + (junctions[j].cz - p.z) ** 2 < r * r;
    if (plJ >= 0 && near(plJ, 14)) return;
    plJ = -1;
    for (let j = 0; j < P; j++) if (near(j, 13)) { plAxis = playerAxis(j); plJ = j; return; }
  }
  // (ux, uz) = direction of travel; without it the answer is for the player
  function lightsAt(x, z, r = 6, ux, uz) {
    const j = nearestLight(x, z, r);
    if (j < 0) return null;
    return junctions[j].st[ux === undefined ? playerAxis(j) : axisOf(junctions[j], ux, uz)];
  }
  const phaseLeft = (j, axis) => {
    const ph = phaseAt(simT, junctions[j].off, axis);
    return (ph < GREEN ? GREEN : ph < GREEN + AMBER ? GREEN + AMBER : LIGHT_CYCLE) - ph;
  };
  // seconds until the light nearest (x, z) switches; -1 when there is none
  function lightLeft(x, z, r = 6) {
    const j = nearestLight(x, z, r);
    return j < 0 ? -1 : phaseLeft(j, playerAxis(j));
  }
  // both roads of the junction nearest (x, z), for the countdown boards
  function lightPair(x, z, r = 6) {
    const j = nearestLight(x, z, r);
    if (j < 0) return null;
    const J = junctions[j];
    return { st: J.st, left: [phaseLeft(j, 0), phaseLeft(j, 1)], axisOf: (ux, uz) => axisOf(J, ux, uz) };
  }
  // item 4 (peds): at a signalized junction a ped only STARTS crossing a road
  // when the vehicles on THAT road are red; once in the carriageway it FINISHES
  // (no hold). Geometry mirrors the luat_den_test MUC4e check: the walk segment
  // p -> (tx,tz) crosses the road strip |l|<9 of axis a when the normal
  // coordinate flips sign within 16 m along the axis.
  function pedSignalHold(p) {
    if (!p.hop || p.flee > 0) return false;
    const j = nearestLight(p.x, p.z, 30);
    if (j < 0) return false;
    const J = junctions[j];
    const rx = p.x - J.cx, rz = p.z - J.cz;
    for (let a = 0; a < 2; a++) {
      const axx = a ? -J.dz : J.dx, azz = a ? J.dx : J.dz;
      const nx = -azz, nz = axx;
      const l1 = rx * nx + rz * nz, l2 = (p.tx - J.cx) * nx + (p.tz - J.cz) * nz;
      if (Math.sign(l1) === Math.sign(l2) || Math.abs(rx * axx + rz * azz) >= 16) continue;
      // finish-exemption scales with the ACTUAL kerb: narrow roads put the kerb
      // (e.w/2+1.2, often < 9 m) inside a fixed 9 m strip, so peds standing at
      // the kerb were exempt and crossed on green. "Past kerb + 1.5 m" = truly
      // in the carriageway -> finish; otherwise the kerb wait below applies.
      const fin = Math.min(9, Math.max(3, Math.abs(l2) - 1.5));
      if (Math.abs(l1) < fin) return false;        // already in the carriageway: finish
      if (J.st[a] !== 'red') return true;          // at the kerb, traffic not red: wait
      return phaseLeft(j, a) < 2;                  // red but nearly green: wait for the next red
    }
    return false;
  }
  // ---- vehicle + ped + vendor counts ----
  const TAU = Math.PI * 2;
  const N_SCOOT = opts.scooters ?? 300;
  const N_CAR = opts.cars ?? 60;
  const N_BUS = opts.buses ?? 8;
  const N_CYCLO = opts.cyclos ?? 12;
  const N_PED = opts.peds ?? 150;
  const N_VEND = opts.vendors ?? 20;

  // ---- geometry (local frame: +z forward, +x right, y up, origin on ground) ----
  const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.12, 10); wheelGeo.rotateZ(Math.PI / 2);
  // code155 task-2b: thin spoked wheel (rim + hub + 6 spokes), axle along x
  function cySpokeWheel(r, hex) {
    const rim = new THREE.TorusGeometry(r, 0.026, 5, 14); rim.rotateY(Math.PI / 2);
    const hub = new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8); hub.rotateZ(Math.PI / 2);
    const parts = [vc(rim, hex), vc(hub, hex)];
    for (let i = 0; i < 3; i++) parts.push(vc(new THREE.BoxGeometry(0.024, r * 2 - 0.05, 0.03).rotateX((i * Math.PI) / 3), hex));
    return mergeGeos(parts);
  }
  const cyWheelGeo = cySpokeWheel(0.3, 0x1a1c20);   // front wheels: 2 instances per cyclo
  const scBodyGeo = mergeGeos([
    new THREE.BoxGeometry(0.44, 0.2, 1.1).translate(0, 0.5, 0),
    new THREE.BoxGeometry(0.3, 0.34, 0.1).translate(0, 0.74, 0.42),
    new THREE.CylinderGeometry(0.03, 0.03, 0.58, 6).rotateZ(Math.PI / 2).translate(0, 1.0, 0.43),
    new THREE.BoxGeometry(0.08, 0.2, 0.08).translate(0, 0.94, 0.43),
  ]);
  // far riders: body plus two arms down to the bar (the pillion's arms go round the driver)
  const limb = (r, a, b) => {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), 5);
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
  };
  const torsoGeo = mergeGeos([new THREE.CapsuleGeometry(0.15, 0.4, 3, 8).translate(0, 0.95, 0),
    ...[-1, 1].flatMap((s) => [limb(0.045, [s * 0.15, 1.2, 0.02], [s * 0.27, 1.0, 0.18]), limb(0.04, [s * 0.27, 1.0, 0.18], [s * 0.23, 1.03, 0.41])])]);
  const rHeadGeo = new THREE.SphereGeometry(0.115, 8, 6); rHeadGeo.translate(0, 1.42, 0);
  const boxGeo = mergeGeos([
    new THREE.BoxGeometry(0.5, 0.34, 0.62).translate(0, 0.17, 0),
    new THREE.BoxGeometry(0.4, 0.28, 0.5).translate(0.03, 0.48, 0),
  ]);
  const basketGeo = new THREE.CylinderGeometry(0.3, 0.22, 0.3, 10); basketGeo.translate(0, 0.15, 0);
  const flowerGeo = mergeGeos([
    new THREE.SphereGeometry(0.1, 6, 5).translate(-0.1, 0.36, 0.05),
    new THREE.SphereGeometry(0.1, 6, 5).translate(0.1, 0.4, -0.06),
    new THREE.SphereGeometry(0.09, 6, 5).translate(0.0, 0.44, 0.1),
  ]);
  const matGeo = new THREE.BoxGeometry(0.62, 0.16, 1.5);
  const carBodyGeo = new THREE.BoxGeometry(1.7, 0.5, 3.6); carBodyGeo.translate(0, 0.62, 0);
  const carCabinGeo = new THREE.BoxGeometry(1.5, 0.42, 1.8); carCabinGeo.translate(0, 1.06, -0.15);
  const carSkirtGeo = new THREE.BoxGeometry(1.6, 0.3, 3.35); carSkirtGeo.translate(0, 0.28, 0);
  const busBodyGeo = new THREE.BoxGeometry(2.4, 2.4, 9.6); busBodyGeo.translate(0, 1.6, 0);
  const busWinGeo = new THREE.BoxGeometry(2.46, 0.75, 8.9); busWinGeo.translate(0, 2.15, 0);
  const busSkirtGeo = new THREE.BoxGeometry(2.3, 0.5, 9.4); busSkirtGeo.translate(0, 0.45, 0);
  // code155 task-2b: cyclo rebuilt — passenger tub + cushion + backrest up front,
  // pedaler saddle high at the back, rear spoked wheel merged into this mesh so
  // cyWheels keeps exactly 2 instances (the two front wheels). White parts take
  // the per-instance tint; dark parts (beam, saddle, wheel) stay dark under any tint.
  const cySeatGeo = mergeGeos([
    PB(0.62, 0.3, 0.92, 0xffffff, 0, 0.57, 0.28),          // passenger tub
    PB(0.56, 0.07, 0.8, 0x8c2f39, 0, 0.75, 0.28),          // cushion
    PB(0.62, 0.45, 0.09, 0xffffff, 0, 0.92, -0.16),        // backrest
    PB(0.55, 0.05, 0.3, 0xffffff, 0, 0.42, 0.92),          // footboard
    PB(0.12, 0.1, 1.9, 0x3a3f45, 0, 0.4, -0.12),           // main beam
    PB(0.09, 0.34, 0.09, 0x3a3f45, 0, 0.56, -0.72),        // saddle post
    PB(0.24, 0.07, 0.44, 0x2a2d31, 0, 0.74, -0.72),        // saddle
    PC(0.02, 0.02, 0.52, 6, 0x2a2d31, 0, 0.95, -0.4, 0, 0, Math.PI / 2),   // pedaler bars
    ...[-1, 1].map((s) => vc(limb(0.03, [s * 0.06, 0.42, 0.6], [s * 0.48, 0.32, 0.72]), 0x3a3f45)),   // front forks
    cySpokeWheel(0.3, 0x24262a).translate(0, 0.3, -0.72),  // rear wheel
  ]);
  // curved canopy: half-cylinder shell over the passenger + thin side panels
  const cyHoodGeo = mergeGeos([
    new THREE.CylinderGeometry(0.42, 0.42, 1.05, 12, 1, true, -Math.PI / 2, Math.PI)
      .scale(1, 1, 0.72).rotateX(-Math.PI / 2).translate(0, 0.88, 0.28),   // code155: low arch, not a wagon top
    new THREE.BoxGeometry(0.05, 0.5, 1).translate(-0.4, 0.63, 0.28),
    new THREE.BoxGeometry(0.05, 0.5, 1).translate(0.4, 0.63, 0.28),
  ]);
  // code155 task-2b: pedaler seated on the rear saddle, hands on the bars
  const cyPedGeo = mergeGeos([
    vc(new THREE.CapsuleGeometry(0.13, 0.34, 3, 8).rotateX(0.3).translate(0, 1.02, -0.64), 0xffffff),
    vc(new THREE.SphereGeometry(0.11, 8, 6).translate(0, 1.32, -0.58), 0xd9a066),
    vc(new THREE.ConeGeometry(0.21, 0.11, 10).translate(0, 1.41, -0.58), 0xd9c08a),   // nón lá
    ...[-1, 1].flatMap((s) => [
      vc(limb(0.04, [s * 0.14, 1.12, -0.6], [s * 0.2, 0.96, -0.4]), 0xffffff),        // arms to bars
      vc(limb(0.05, [s * 0.1, 0.8, -0.7], [s * 0.12, 0.6, -0.44]), 0x2c3a55),         // thigh
      vc(limb(0.045, [s * 0.12, 0.6, -0.44], [s * 0.12, 0.38, -0.56]), 0x2c3a55),     // shin to pedal
    ]),
  ]);
  const pedBodyGeo = new THREE.CapsuleGeometry(0.15, 0.75, 3, 8); pedBodyGeo.translate(0, 0.62, 0);
  const pedHeadGeo = new THREE.SphereGeometry(0.13, 8, 6); pedHeadGeo.translate(0, 1.28, 0);
  // BUG.md #2: simple peds must read as head + shirt + PANTS, never a white pill.
  // Slightly fatter capsule over the torso lower half = denim legs (single colour).
  const pedPantsGeo = new THREE.CapsuleGeometry(0.155, 0.34, 2, 8); pedPantsGeo.translate(0, 0.28, 0);
  // local ped/rider shirt palette: KIT.shirt contains pure white (1-in-6 pills);
  // keep every simple figure tinted so shirts never blend into fog/sky
  const PED_SHIRT = [0xff8fb1, 0x7fd8ff, 0xffe08a, 0x9dff9d, 0xff6b4a, 0x8ab4f8, 0xc792ea, 0x4dd0b1];
  const venBodyGeo = new THREE.CapsuleGeometry(0.17, 0.6, 3, 8); venBodyGeo.translate(0, 0.55, 0);
  const venHatGeo = new THREE.ConeGeometry(0.34, 0.24, 12); venHatGeo.translate(0, 1.32, 0);
  const venPoleGeo = new THREE.CylinderGeometry(0.025, 0.025, 2.0, 6);
  venPoleGeo.rotateZ(Math.PI / 2); venPoleGeo.translate(0, 1.3, 0);
  const venBasketGeo = new THREE.CylinderGeometry(0.24, 0.18, 0.24, 10);

  // ---- instance meshes ----
  const pick = (arr) => arr[(rng() * arr.length) | 0];
  const colArr = (n, fn) => { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = new THREE.Color(fn(i)); return a; };

  // scooter cargo split (fixed counts so instancing is exact)
  const nBox = Math.round(N_SCOOT * 0.14), nBas = Math.round(N_SCOOT * 0.10), nMat = Math.round(N_SCOOT * 0.06);
  let r2Count = 0;
  const r2Flag = new Array(N_SCOOT);
  for (let i = 0; i < N_SCOOT; i++) { r2Flag[i] = rng() < 0.45; if (r2Flag[i]) r2Count++; }

  const scWheels = inst(wheelGeo, lam(0x1a1c20), N_SCOOT * 2);
  const scBody = inst(scBodyGeo, lam(0xffffff), N_SCOOT, colArr(N_SCOOT, () => pick(KIT.scooter)));
  const scTorso = inst(torsoGeo, lam(0xffffff), N_SCOOT + r2Count, colArr(N_SCOOT + r2Count, () => pick(PED_SHIRT)));
  const scHead = inst(rHeadGeo, lam(0xffffff), N_SCOOT + r2Count, colArr(N_SCOOT + r2Count, () => pick(KIT.rider)));
  const cargoBox = inst(boxGeo, lam(0xffffff), Math.max(1, nBox), colArr(Math.max(1, nBox), () => 0xbf9455));
  const cargoBasket = inst(basketGeo, lam(0xc9a05a), Math.max(1, nBas));
  const cargoFlower = inst(flowerGeo, lam(0xffffff), Math.max(1, nBas), colArr(Math.max(1, nBas), () => pick(KIT.neon)));
  const cargoMatt = inst(matGeo, lam(0xffffff), Math.max(1, nMat), colArr(Math.max(1, nMat), () => 0xe8e4da));
  const carBody = inst(carBodyGeo, lam(0xffffff), N_CAR, colArr(N_CAR, () => pick([0xd8d8d8, 0x9aa2ab, 0xc23b3b, 0x2b2f36, 0x3f6ea5, 0xe0d8c0])));
  const carCabin = inst(carCabinGeo, new THREE.MeshStandardMaterial({
    color: 0x1c2733, roughness: 0.12, metalness: 0.65,   // dark glass, reflects the PMREM sky
  }), N_CAR);
  // emissive lights: scooter headlamp + car head/tail lamps (Basic, colour >1 so they bloom)
  const scLightGeo = new THREE.BoxGeometry(0.16, 0.12, 0.1);
  const scLightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2cc).multiplyScalar(1.6) });
  const scLight = inst(scLightGeo, scLightMat, N_SCOOT);

  // ---- code148: near LOD (within 30 m) — cub-style bike + detailed rider ----
  // vertex-coloured kit: white parts take the instance tint (bike paint, shirt,
  // skin, helmet), dark parts (tyres, seat, gloves, eyes) stay dark under it.
  // ~650 tris per bike+rider, 4 draw calls; >30 m keeps the old boxes.
  const PNT = 0xffffff, TIRE = 0x181a1e, CHR = 0x9aa0a6, DK = 0x23252a, SEA = 0x2b2420;
  const scNearGeo = mergeGeos([
    PC(0.28, 0.28, 0.09, 10, TIRE, 0, 0.3, 0.62, 0, 0, Math.PI / 2),          // front wheel
    PC(0.28, 0.28, 0.09, 10, TIRE, 0, 0.3, -0.62, 0, 0, Math.PI / 2),         // rear wheel
    PB(0.05, 0.55, 0.06, DK, 0, 0.6, 0.58, -0.25),                            // front fork
    PB(0.2, 0.05, 0.36, PNT, 0, 0.52, 0.62, -0.15),                           // front fender
    PC(0.24, 0.2, 0.6, 6, PNT, 0, 0.74, 0.4, 0.18, 0, 0, true, -1.0, 2.0),    // curved leg shield
    PB(0.09, 0.32, 0.09, PNT, 0, 0.92, 0.46, -0.2),                           // steering column
    PB(0.22, 0.14, 0.14, PNT, 0, 0.94, 0.54, -0.12),                          // headlamp cowl
    PB(0.14, 0.1, 0.03, 0xf2ecc8, 0, 0.93, 0.62),                             // headlamp lens
    PC(0.02, 0.02, 0.56, 6, DK, 0, 1.05, 0.44, 0, 0, Math.PI / 2),            // handlebar
    PB(0.02, 0.15, 0.02, DK, -0.21, 1.13, 0.43), PB(0.02, 0.15, 0.02, DK, 0.21, 1.13, 0.43),
    PB(0.09, 0.06, 0.02, DK, -0.21, 1.21, 0.43), PB(0.09, 0.06, 0.02, DK, 0.21, 1.21, 0.43),   // mirrors
    PB(0.26, 0.06, 0.5, DK, 0, 0.42, 0.1),                                    // floorboard
    PB(0.18, 0.18, 0.75, PNT, 0, 0.55, -0.1),                                 // frame spine
    PB(0.06, 0.24, 0.5, PNT, -0.16, 0.62, -0.35), PB(0.06, 0.24, 0.5, PNT, 0.16, 0.62, -0.35),
    PB(0.3, 0.16, 0.42, PNT, 0, 0.68, -0.5),                                  // rear cowl
    PB(0.3, 0.09, 0.62, SEA, 0, 0.84, -0.28),                                 // seat
    PB(0.2, 0.05, 0.3, PNT, 0, 0.62, -0.78, 0.12),                            // rear fender
    PB(0.12, 0.06, 0.03, 0xb01818, 0, 0.72, -0.86),                           // tail light
    PC(0.04, 0.045, 0.5, 6, CHR, 0.18, 0.34, -0.5, Math.PI / 2 - 0.1),        // exhaust
  ]);
  // rider: shirt = instance tint, arms end on the bar grips with dark gloves,
  // denim legs down to the floorboard, feet on the boards
  const scNearRiderGeo = mergeGeos([
    put(new THREE.CapsuleGeometry(0.15, 0.34, 3, 8), PNT, 0, 0.97, -0.02),
    ...[-1, 1].flatMap((s) => [
      vc(limb(0.045, [s * 0.15, 1.18, 0.0], [s * 0.28, 1.06, 0.2]), PNT),
      vc(limb(0.04, [s * 0.28, 1.06, 0.2], [s * 0.26, 1.04, 0.4]), PNT),
      put(new THREE.IcosahedronGeometry(0.05, 0), 0x26282c, s * 0.26, 1.04, 0.42),   // gloved hands
      vc(limb(0.06, [s * 0.1, 0.8, 0.02], [s * 0.13, 0.66, 0.28]), 0x2c3a55),   // thigh
      vc(limb(0.05, [s * 0.13, 0.66, 0.28], [s * 0.13, 0.42, 0.2]), 0x2c3a55),  // shin
      PB(0.09, 0.06, 0.2, DK, s * 0.13, 0.4, 0.24),                             // shoe
    ]),
  ]);
  // head: skin tint + static dark eyes (multiply keeps them dark under any tint)
  const scNearHeadGeo = mergeGeos([
    put(new THREE.SphereGeometry(0.115, 8, 6), PNT, 0, 1.42, 0),
    PB(0.028, 0.032, 0.02, 0x14161a, -0.045, 1.45, 0.112), PB(0.028, 0.032, 0.02, 0x14161a, 0.045, 1.45, 0.112),
    PB(0.06, 0.014, 0.02, 0x2a1e16, 0, 1.49, 0.1),                              // unibrow hint
  ]);
  // code148: rim raised above the eyes + band only round the back so the face
  // and eyes stay visible under the helmet
  const scNearHelmGeo = mergeGeos([
    put(new THREE.SphereGeometry(0.135, 10, 5, 0, TAU, 0, Math.PI / 2), PNT, 0, 1.47, -0.01),
    PC(0.137, 0.137, 0.05, 10, PNT, 0, 1.465, -0.01, 0, 0, 0, true, Math.PI / 2, Math.PI),
    PB(0.16, 0.02, 0.08, 0x2a2c30, 0, 1.485, 0.12),                             // peak
  ]);
  // helmet palette without touching the rng stream (deterministic by slot)
  const HELM = [0xd8402a, 0x2f6ea5, 0xe8e4da, 0x22242a, 0x3f9b57, 0xe0a52c, 0x8ab4f8];
  const triN = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;   // code148: tri budget hook
  const lamVC = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.6, metalness: 0.05 });
  const scNearBody = inst(scNearGeo, lamVC, N_SCOOT, scBody.userData.cols);
  const scNearRider = inst(scNearRiderGeo, lamVC, N_SCOOT + r2Count, scTorso.userData.cols);
  const scNearHead = inst(scNearHeadGeo, lamVC, N_SCOOT + r2Count, scHead.userData.cols);
  const scNearHelm = inst(scNearHelmGeo, lamVC, N_SCOOT + r2Count, colArr(N_SCOOT + r2Count, (i) => HELM[i % HELM.length]));
  const carLampGeo = new THREE.BoxGeometry(0.3, 0.1, 0.07);
  const carHeadMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff6dd).multiplyScalar(1.6) });
  const carTailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2211).multiplyScalar(2.0) });
  const carHead = inst(carLampGeo, carHeadMat, N_CAR * 2);
  const carTail = inst(carLampGeo, carTailMat, N_CAR * 2);
  const carSkirt = inst(carSkirtGeo, lam(0x1c1e22), N_CAR);
  const busBody = inst(busBodyGeo, lam(0xffffff), N_BUS, colArr(N_BUS, () => pick([0x2f6ea5, 0x3f9b57, 0xd23c3c, 0xe0a52c])));
  const busWin = inst(busWinGeo, lam(0x27323c), N_BUS);
  const busSkirt = inst(busSkirtGeo, lam(0x1c1e22), N_BUS);
  const cySeat = inst(cySeatGeo, lamVC, N_CYCLO, colArr(N_CYCLO, () => pick([0xa8322a, 0x2f6e4f, 0x2f6ea5])));
  const cyHoodMat = lam(0xffffff); cyHoodMat.side = THREE.DoubleSide;   // canopy shell reads from inside too
  const cyHood = inst(cyHoodGeo, cyHoodMat, N_CYCLO, colArr(N_CYCLO, () => pick([KIT.shutter, KIT.roofTile, 0x2f6e4f])));
  const cyWheels = inst(cyWheelGeo, lam(0x1a1c20), N_CYCLO * 2);
  const cyPed = inst(cyPedGeo, lamVC, N_CYCLO, colArr(N_CYCLO, () => pick([0xe8e4da, 0x4a6fa5, 0x8c6f4e, 0x3f6e5a])));
  const pedBody = inst(pedBodyGeo, lam(0xffffff), N_PED, colArr(N_PED, () => pick(PED_SHIRT)));
  const pedHead = inst(pedHeadGeo, lam(0xffffff), N_PED, colArr(N_PED, () => pick(KIT.rider)));
  const pedPants = inst(pedPantsGeo, lam(KIT.denim), N_PED);   // denim legs, one colour
  const venBody = inst(venBodyGeo, lam(0xffffff), N_VEND, colArr(N_VEND, () => pick(KIT.shirt)));
  const venHat = inst(venHatGeo, lam(0xd9c08a), N_VEND);
  const venPole = inst(venPoleGeo, lam(KIT.trunk), N_VEND);
  const venBasket = inst(venBasketGeo, lam(0xc9a05a), N_VEND * 2);
  const dynMeshes = [scWheels, scBody, scTorso, scHead, cargoBox, cargoBasket, cargoFlower, cargoMatt,
    scLight, carBody, carCabin, carSkirt, carHead, carTail,
    busBody, busWin, busSkirt, cySeat, cyHood, cyWheels, pedBody, pedHead, pedPants];
  // code148 near-LOD pools go AFTER this list: vehdetail.js binds the traffic
  // decoration block by child order (scWheels..cyWheels), indices must not shift
  for (const m of [scNearBody, scNearRider, scNearHead, scNearHelm]) dynMeshes.push(m);
  dynMeshes.push(cyPed);   // code155 task-2b: appended last — bound child order must not shift
  for (const m of dynMeshes) group.add(m);

  // ---- vehicle spawn ----
  // rail edges never host a spawn (one rng call kept: same stream shape)
  const spawnE = E.map((e, i) => (e.rail ? -1 : i)).filter((i) => i >= 0);
  const allV = [];
  function spawn(kind) {
    const ei = spawnE[(rng() * spawnE.length) | 0];
    const e = E[ei];
    const base = TUN.veh[kind].v * (0.45 + 0.45 * rng());
    const dir = rng() < 0.5 ? 1 : -1;
    let t = rng();
    const lat = laneLat(e.w);
    // VIEC item 4: keep spawns apart. Two vehicles born < 6 m apart on one
    // edge collapse into a stopped overlapping pair at the first red light
    // (the law's "xep hang khong de len nhau"), and the pair caps re-count
    // them every sample. Shift t by deterministic fractions of the edge
    // until clear — NO extra rng() calls, the random stream stays
    // bit-identical (draw order edge/base/dir/t/lat/obey is unchanged).
    for (const off of [0.5, 0.25, 0.75, 0.125, 0.625]) {
      let taken = false;
      // CIRCULAR gap: t=0.99 and t=0.01 are 1.2 m apart on the edge loop but
      // a raw |diff| reads 60 m — the pair behind then overlaps at birth.
      for (const o of allV) {
        if (o.edge !== ei) continue;
        let dd = Math.abs(o.t - t);
        dd = Math.min(dd, 1 - dd);
        if (dd * e.len < 6) { taken = true; break; }
      }
      if (!taken) break;
      t = (t + off) % 1;
    }
    const v = {
      kind, edge: ei, dir, t, lat,
      base, cur: base * 0.4, obey: rng() >= 0 /* all; the draw keeps the random stream */, gap: 7 + (allV.length % 5) * 2.2, x: 0, z: 0, h: 0,
      cargo: 0, cargoIdx: 0, r2: false, r2Idx: 0,
    };
    allV.push(v);
    return v;
  }
  const scooters = [], cars = [], buses = [], cyclos = [];
  for (let i = 0; i < N_SCOOT; i++) {
    const v = spawn('scooter');
    v.r2 = r2Flag[i]; v.r2Idx = v.r2 ? i : 0;
    if (i < nBox) { v.cargo = 1; v.cargoIdx = i; }
    else if (i < nBox + nBas) { v.cargo = 2; v.cargoIdx = i - nBox; }
    else if (i < nBox + nBas + nMat) { v.cargo = 3; v.cargoIdx = i - nBox - nBas; }
    scooters.push(v);
  }
  for (let i = 0; i < N_CAR; i++) cars.push(spawn('car'));
  // task-4 (VIEC code107 #4): GLB skin subtypes, index-based so the rng stream
  // and spawn order stay bit-identical. null = keep the procedural car mesh.
  const SUBS = ['vf', 'vf', 'vf', 'mail', 'vf', 'vf', 'vf', 'vf', 'mail', 'vf'];
  for (let i = 0; i < cars.length; i++) cars[i].sub = SUBS[i % 10];
  for (let i = 0; i < N_BUS; i++) buses.push(spawn('bus'));
  for (let i = 0; i < N_CYCLO; i++) cyclos.push(spawn('cyclo'));

  // ---- pedestrians ----
  // They keep to the pavement: along one side of a street to its corner, then
  // over to the next street. (They used to walk in a straight line across town,
  // through houses and down the middle of the road.)
  const offRoad = city && city.offRoad;
  const rows = E.map(() => [null, null]);
  function kerbRow(i, s) {              // both ends of the pavement on side s of edge i
    if (rows[i][s]) return rows[i][s];
    const e = E[i], sg = s ? 1 : -1, P = (t, o) => [e.ax + e.ux * t - e.uz * o * sg, e.az + e.uz * t + e.ux * o * sg];
    let o = e.w / 2 + 1.2;
    if (offRoad) for (o = 2; o < 14 && offRoad(...P(e.len / 2, o)) < 0.9; o += 0.4);
    const end = (from, dir) => {
      let t = from;
      if (offRoad) for (let k = 0; k < 40 && Math.abs(t - from) < e.len / 2 - 1 && offRoad(...P(t, o)) < 0.8; k++) t += dir * 0.5;
      return P(t, o);
    };
    return (rows[i][s] = [end(0, 1), end(e.len, -1)]);
  }
  const walkable = E.map((e) => e.len > 12 && !(Math.abs(e.ax - LAYOUT.trainSt.x) < 14 && e.az > -990 && e.az < -690));
  const walkE = E.map((e, i) => i).filter((i) => walkable[i]);
  function nextTarget(p) {
    if (p.lost) {                         // ran off somewhere: back to the nearest street
      p.lost = false;
      let bd = 1e18;
      for (const i of walkE) {
        const e = E[i], t = clamp((p.x - e.ax) * e.ux + (p.z - e.az) * e.uz, 0, e.len);
        const dx = e.ax + e.ux * t - p.x, dz = e.az + e.uz * t - p.z, d = dx * dx + dz * dz;
        if (d < bd) { bd = d; p.e = i; p.s = dx * e.uz - dz * e.ux > 0 ? 1 : 0; }
      }
      p.end = rng() < 0.5 ? 0 : 1;
    } else if (p.hop) p.hop = false;      // over the crossing: now down this street
    else {
      const node = p.end ? E[p.e].b : E[p.e].a, A = adj[node];
      let i = p.e;
      for (let k = 0; k < 6; k++) { const c = A[(rng() * A.length) | 0]; if (walkable[c] && (c !== p.e || k > 3)) { i = c; break; } }
      const from = E[i].a === node ? 0 : 1;
      if (i === p.e) p.end = 1 - from;    // dead end: back again
      else {
        let bs = 0, bd = 1e18;            // the nearer pavement of the new street
        for (let s = 0; s < 2; s++) { const q = kerbRow(i, s)[from], d = (q[0] - p.x) ** 2 + (q[1] - p.z) ** 2; if (d < bd) { bd = d; bs = s; } }
        if (rng() < 0.35) bs = 1 - bs;
        p.e = i; p.s = bs; p.end = 1 - from; p.hop = true;
        const q = kerbRow(i, bs)[from];
        p.tx = q[0]; p.tz = q[1];
        return;
      }
    }
    const q = kerbRow(p.e, p.s)[p.end];
    p.tx = q[0]; p.tz = q[1];
  }
  const peds = [];
  for (let i = 0; i < N_PED; i++) {
    const p0 = ptPool[(rng() * ptPool.length) | 0];
    const t0 = ptPool[(rng() * ptPool.length) | 0];
    peds.push({
      e: 0, s: 0, end: 0, hop: false, lost: true, mv: 0, rig: false,
      x: p0.x + (rng() - 0.5) * 10, z: p0.z + (rng() - 0.5) * 10,
      tx: t0.x, tz: t0.z, speed: 0.8 + rng() * 0.9, wait: rng() * 2,
      phase: rng() * TAU, h: rng() * TAU,
    });
  }

  if (walkE.length) for (const p of peds) {      // start somewhere along a pavement
    nextTarget(p);
    const r = kerbRow(p.e, p.s), t = rng();
    p.x = r[0][0] + (r[1][0] - r[0][0]) * t; p.z = r[0][1] + (r[1][1] - r[0][1]) * t;
  }

  // ---- street vendors (static) ----
  const spots = (stoolSpots && marketSpots) ? stoolSpots.concat(marketSpots)
    : (stoolSpots || marketSpots || null);
  const vendors = [];                        // shop proximity (main.js KeyT)
  for (let i = 0; i < N_VEND; i++) {
    let x, z;
    if (spots && spots.length) {
      const s = spots[i % spots.length];
      x = s.x + (rng() - 0.5) * 6; z = s.z + (rng() - 0.5) * 6;
    } else {
      x = oq.x0 + rng() * (oq.x1 - oq.x0); z = oq.z0 + rng() * (oq.z1 - oq.z0);
    }
    // LOI #33: keep vendors out of traffic lanes. Spot jitter can drop a vendor
    // into a street corridor (marketSpot [760,-202] sits 6 m off the Old Quarter
    // N-S lane; jitter of +-3 m can bring it to 2.2 m). Static vendors have no
    // collider and peds never dodge them, so a clipping vehicle passes straight
    // through the stall. Push any vendor closer than 4.9 m to a road edge back
    // out to 5.3 m on the same side (kerb 3.5 m + wheel track clear; house
    // fronts at 6.75 m). No rng() calls: the spawn stream stays bit-identical.
    if (E && E.length) {
      for (let pass = 0; pass < 3; pass++) {
        let bd = Infinity, bdx = 0, bdz = 0;
        for (let e = 0; e < E.length; e++) {
          const ed = E[e];
          let t = (x - ed.ax) * ed.ux + (z - ed.az) * ed.uz;
          if (t < 0) t = 0; else if (t > ed.len) t = ed.len;
          const dx = x - (ed.ax + ed.ux * t), dz = z - (ed.az + ed.uz * t);
          const d2 = dx * dx + dz * dz;
          if (d2 < bd) { bd = d2; bdx = dx; bdz = dz; }
        }
        const bdist = Math.sqrt(bd);
        if (bdist >= 4.9) break;
        if (bdist < 0.05) { x += 0.3; continue; }   // dead centre: nudge, re-resolve
        x += (bdx / bdist) * (5.3 - bdist);
        z += (bdz / bdist) * (5.3 - bdist);
      }
    }
    const h = rng() * TAU;
    vendors.push({ x, z, h });
    // LOI #33: physical presence for the stall so vehicles bounce off instead of
    // clipping through. The box hugs the stall VISUAL (pole span 2.1 m across,
    // ~0.7 m deep) rotated by the heading — the old fat 2.4x2.4 axis-aligned
    // box stuck ~0.9 m past the goods toward the walkway (ghostmap over soft).
    // Height 1.5: the drawn visual tops out at the vendor hat (y1.44) with the
    // pole beam at y1.3 — the old 2.1 floated 0.66 m above any geometry.
    if (city && city.colliders && typeof city.colliders.add === 'function') {
      const ch = Math.abs(Math.cos(h)), sh = Math.abs(Math.sin(h));
      const ex = 1.05 * ch + 0.4 * sh, ez = 1.05 * sh + 0.4 * ch;
      const it = city.colliders.add([x - ex, 0, z - ez], [x + ex, 1.5, z + ez]);
      it.soft = true;   // a stuck bike squeezes past
      it.name = 'sạp hàng';   // q49: crash toast should name the stall, not "vật cản"
    }
    setInst(venBody, i, x, 0, z, h);
    setInst(venHat, i, x, 0, z, h);
    setInst(venPole, i, x, 0, z, h);
    const [b1x, b1y, b1z] = localOff(x, z, h, -0.85, 0.98, 0);
    const [b2x, b2y, b2z] = localOff(x, z, h, 0.85, 0.98, 0);
    setInst(venBasket, i * 2, b1x, b1y, b1z, h);
    setInst(venBasket, i * 2 + 1, b2x, b2y, b2z, h);
  }
  group.add(venBody, venHat, venPole, venBasket);
  // ---- trains: periodic services on Long Bien bridge + Train Street ----
  const lb = pois.longBien || LAYOUT.longBien;
  const tSt = pois.trainSt || LAYOUT.trainSt;
  const TRAIN_LEN = 39;
  // shared detail materials for the train-street livery (dark trim + lamps)
  const trainDarkMat = lam(0x232830);
  const trainLampMat = new THREE.MeshBasicMaterial({ color: 0xffeec2 });
  const trainDefs = [
    { kind: 'longbien', x0: lb.x0, z0: lb.z, x1: lb.x1, z1: lb.z, y: 7, period: 50, dur: 16, off: 18 },
    { kind: 'trainst', x0: tSt.x, z0: tSt.z0, x1: tSt.x, z1: tSt.z1, y: 0.35, period: 35, dur: 11, off: 6 },
  ];
  for (const d of trainDefs) {
    const dx = d.x1 - d.x0, dz = d.z1 - d.z0;
    d.len = Math.max(1, Math.hypot(dx, dz));
    d.h = Math.atan2(dx / d.len, dz / d.len);
    d.travel = d.len + 2 * TRAIN_LEN;
    d.prevPh = 0;
    const body = mergeGeos([
      new THREE.BoxGeometry(2.9, 3.0, 11).translate(0, 1.9, 5.5),
      new THREE.BoxGeometry(2.5, 0.35, 10.6).translate(0, 3.55, 5.3),
      new THREE.BoxGeometry(2.7, 2.9, 9.5).translate(0, 1.85, -2.2),
      new THREE.BoxGeometry(2.7, 2.9, 9.5).translate(0, 1.85, -12.6),
      new THREE.BoxGeometry(2.7, 2.9, 9.5).translate(0, 1.85, -23.0),
    ]);
    const stripe = mergeGeos([
      new THREE.BoxGeometry(2.96, 0.5, 11.06).translate(0, 2.3, 5.5),
      new THREE.BoxGeometry(2.76, 0.45, 9.56).translate(0, 2.25, -2.2),
      new THREE.BoxGeometry(2.76, 0.45, 9.56).translate(0, 2.25, -12.6),
      new THREE.BoxGeometry(2.76, 0.45, 9.56).translate(0, 2.25, -23.0),
    ]);
    const g = new THREE.Group();
    const bm = new THREE.Mesh(body, lam(KIT.trainBody));
    const sm = new THREE.Mesh(stripe, lam(KIT.trainStripe));
    bm.frustumCulled = false; sm.frustumCulled = false;
    g.add(bm, sm); g.visible = false;
    // train street cab + carriage detail (the bridge train stays far away and
    // high: no detail there). Two merged meshes = +2 draws while visible:
    // dark glass/wheels/trim + warm headlamps.
    if (d.kind === 'trainst') {
      const det = mergeGeos([
        new THREE.BoxGeometry(2.3, 0.85, 0.12).translate(0, 2.55, 11.0),    // windscreen
        new THREE.BoxGeometry(1.3, 0.42, 0.1).translate(0, 1.45, 11.02),    // number board
        new THREE.BoxGeometry(2.7, 0.5, 0.7).translate(0, 0.5, 11.2),       // cowcatcher
        new THREE.BoxGeometry(0.06, 0.75, 2.6).translate(-1.46, 2.5, 7.4),  // cab side glass
        new THREE.BoxGeometry(0.06, 0.75, 2.6).translate(1.46, 2.5, 7.4),
        new THREE.BoxGeometry(0.22, 0.6, 1.0).translate(-1.28, 0.3, 2.0),   // cab wheels
        new THREE.BoxGeometry(0.22, 0.6, 1.0).translate(1.28, 0.3, 2.0),
        new THREE.BoxGeometry(0.22, 0.6, 1.0).translate(-1.28, 0.3, 9.0),
        new THREE.BoxGeometry(0.22, 0.6, 1.0).translate(1.28, 0.3, 9.0),
      ].concat([-2.2, -12.6, -23.0].flatMap((zc) => [
        new THREE.BoxGeometry(0.06, 0.75, 7.6).translate(-1.36, 2.35, zc),  // carriage windows
        new THREE.BoxGeometry(0.06, 0.75, 7.6).translate(1.36, 2.35, zc),
        new THREE.BoxGeometry(0.22, 0.6, 1.0).translate(-1.28, 0.3, zc - 3.1),
        new THREE.BoxGeometry(0.22, 0.6, 1.0).translate(1.28, 0.3, zc - 3.1),
        new THREE.BoxGeometry(0.22, 0.6, 1.0).translate(-1.28, 0.3, zc + 3.1),
        new THREE.BoxGeometry(0.22, 0.6, 1.0).translate(1.28, 0.3, zc + 3.1),
      ])));
      const hl = mergeGeos([
        new THREE.BoxGeometry(0.34, 0.3, 0.12).translate(-0.95, 2.95, 11.04),
        new THREE.BoxGeometry(0.34, 0.3, 0.12).translate(0.95, 2.95, 11.04),
      ]);
      const dm = new THREE.Mesh(det, trainDarkMat);
      const hm = new THREE.Mesh(hl, trainLampMat);
      dm.frustumCulled = false; hm.frustumCulled = false;
      g.add(dm, hm);
    }
    group.add(g);
    d.group = g;
  }
  function trainState(t) {
    const tt = (t === undefined || t === null) ? simT : t;
    for (let i = 0; i < trainDefs.length; i++) {
      const d = trainDefs[i];
      const ph = mod(tt + d.off, d.period);
      if (ph < d.dur) {
        const k = (-TRAIN_LEN + d.travel * (ph / d.dur)) / d.len;
        return { active: true, x: d.x0 + (d.x1 - d.x0) * k, z: d.z0 + (d.z1 - d.z0) * k, kind: d.kind, ph, eta: d.dur - ph };
      }
    }
    return { active: false, x: 0, z: 0, kind: null, ph: 0, eta: 0 };
  }
  // seconds until the next pass of `kind` (0 while one is on its span);
  // used by the crowd to edge back from the rails before the train arrives
  function trainNext(kind, t) {
    const tt = (t === undefined || t === null) ? simT : t;
    let best = 1e9;
    for (const d of trainDefs) {
      if (kind && d.kind !== kind) continue;
      const ph = mod(tt + d.off, d.period);
      best = Math.min(best, ph < d.dur ? 0 : d.period - ph);
    }
    return best;
  }

  // ---- vehicle motion along road-graph edges ----
  // People on the carriageway. Vehicles only ever looked at each other, so a bus
  // drove straight through whoever was crossing, the player included. Everybody
  // near the player is listed once per step; each driver brakes for the first
  // one inside the strip his body will sweep, and waits.
  const folk = [];
  let folkN = 0;
  const stood = new WeakMap();                 // person -> [x, z, sim time of the last step taken]
  function addFolk(x, z, o, me) {
    const f = folk[folkN] || (folk[folkN] = {}); folkN++;
    f.x = x; f.z = z; f.o = o; f.me = me; f.still = false;
    if (me) return;
    const w = stood.get(o);
    if (!w) stood.set(o, [x, z, simT]);
    else if (Math.abs(x - w[0]) + Math.abs(z - w[1]) > 0.15) { w[0] = x; w[1] = z; w[2] = simT; }
    else f.still = simT - w[2] > 0.8;           // waiting at the kerb, not crossing
  }
  function listFolk(pp, ctx) {
    folkN = 0;
    if (!pp) return;
    const R = 120;
    for (const p of peds) if (Math.abs(p.x - pp.x) < R && Math.abs(p.z - pp.z) < R) addFolk(p.x, p.z, p, false);
    const W = ctx && ctx.crowd && ctx.crowd.walkers;
    if (W) for (const w of W) if (w.cx !== undefined && Math.abs(w.cx - pp.x) < R && Math.abs(w.cz - pp.z) < R) addFolk(w.cx, w.cz, w, false);
    if (ctx && ctx.parade) for (const p of ctx.parade) if (Math.abs(p.x - pp.x) < R && Math.abs(p.z - pp.z) < R) addFolk(p.x, p.z, p, true);
    const ps = ctx && ctx.player && ctx.player.state;
    if (ps && ps.onFoot && !ps.dead && Math.abs(ps.y || 0) < 1.5) addFolk(ps.x, ps.z, ps, true);
  }
  // free metres in front of the bumper, Infinity when nobody is there
  function roomToFolk(v, e, dt) {
    const H = HALF[v.kind] || HALF.scooter, ux = e.ux * v.dir, uz = e.uz * v.dir;
    const see = H[1] + 3 + v.cur * v.cur / 9 + v.cur * 0.35;
    let best = 1e9, who = null;
    for (let i = 0; i < folkN; i++) {
      const f = folk[i], dx = f.x - v.x, dz = f.z - v.z, s = dx * ux + dz * uz;
      if (s < 0 || s > see || f.o === v.passBy) continue;
      if (Math.abs(dx * uz - dz * ux) > H[0] + (f.still ? 0.12 : 0.45)) continue;
      if (s < best) { best = s; who = f; }
    }
    if (!who) { v.waitT = 0; return 1e9; }
    // someone standing still (waiting for the lights, a stall keeper at the kerb line)
    // must not hold the street: after 2.5 s the driver steers past, 9 s for a slow walker. The player is always waited for.
    if (v.cur < 0.4) { v.waitT = (v.waitT || 0) + dt; if (v.waitT > (who.still ? 2.5 : 9) && !who.me) { v.passBy = who.o; v.waitT = 0; } }
    return best - H[1] - 0.9;
  }
  function moveVehicle(v, dt, pp) {
    // interpolation snapshot (item 6): pre-step pose; v.h is from the previous
    // writeVehicles (heading derives from edge tangent + dir, changes only at
    // junction transitions, so this spans the turn correctly)
    v.px = v.x; v.pz = v.z; v.ph = v.h;
    const e = E[v.edge];
    let px = e.ax + e.ux * e.len * v.t, pz = e.az + e.uz * e.len * v.t;
    const latE = v.lat * v.dir;
    px += e.uz * latE; pz -= e.ux * latE;
    v.x = px; v.z = pz;
    // code118: rear-end dodge — after a moving NPC is rear-ended it drifts to
    // the right edge of its lane and eases back over ~3 s (sin curve), and
    // ignores the player-repel slowdown so it really pulls away (ch3m14
    // death-loop fix). Stays inside the ±0.4 w lane clamp = still on roadway.
    let dodging = false;
    if (v.dodge > 0) {
      dodging = true;
      v.dodge -= dt;
      const s = Math.sin(Math.PI * clamp(1 - Math.max(v.dodge, 0) / 3, 0, 1));
      v.lat = clamp(v.dodgeLat0 - 1.1 * s, -e.w * 0.4, e.w * 0.4);
      // never drift across the centreline into the oncoming lane (head-on
      // pair = passCrash under the law's no-overlap rule)
      if (v.dodgeLat0 >= 0) v.lat = Math.max(v.lat, 0.2); else v.lat = Math.min(v.lat, -0.2);
      if (v.dodge <= 0) { v.dodge = 0; dodging = false; }
    }
    let target = v.base;
    // red/amber-far: kinematic envelope — target = sqrt(11*room) brakes smoothly
    // to ~0 at the stop point 14 m from the junction centre (before the ~12 m stop
    // line), so queues neither overlap nor creep into the junction. The leader
    // envelope (fcD = nearest same-lane leader distance, set by the car-following
    // pair pass) keeps queued cars >= 4.2 m apart — the speed cap alone lets them
    // close in while the leader brakes. At/past the line (red dNode<=12, amber
    // dNode<=14) keep speed and clear the junction instead of stopping in it.
    const dEnd = v.dir > 0 ? (1 - v.t) * e.len : v.t * e.len;
    let ndJ = null;
    if (v.obey && dEnd < 45) {
      const nd = nodes[v.dir > 0 ? e.b : e.a];
      if (nd.type === 'j') { ndJ = nd;
        const st = lightsAt(nd.x, nd.z, 30, e.ux, e.uz);
        const dNode = dEnd;
        // item 4: amber in the 12..14 m brake band — a car already slow
        // (cur <= 3) finishes its stop before the line; a fast one is
        // committed and keeps speed to CLEAR the junction (hard-braking
        // there would stop it inside the junction, also forbidden).
        const band = st === 'amber' && dNode > 12 && dNode <= 14 && v.cur <= 3;
        if ((st === 'red' && dNode > 12) || (st === 'amber' && (dNode > 14 || band))) {
          const room = dNode - 14;
          target = Math.min(target, room > 0 ? Math.sqrt(11 * room) : 0);
        }
        // VIEC item 4 anti-gridlock: a stopped queue within ~26 m ahead means
        // the box exit is blocked — hold BEFORE the line instead of entering
        // and stopping mid-junction (forbidden by the law). A greenBlocked test
        // sample can't see this hold as "blocked on green" because v.fc != null
        // (there IS a vehicle ahead), which matches 4d's own wording.
        if (v.fc != null && v.fc < 0.5 && dNode > 14 && dNode < 26) target = 0;
        // VIEC round-2 exit-occupancy hold: the anti-gridlock hold above only
        // fires on the pair-pass fc, which arrives too late (a queue tail 20 m
        // down the exit edge is invisible until the follower is already inside
        // the box, where stopping is forbidden — midSamples). Hold BEFORE the
        // line unless some exit can absorb the car: an exit counts BUSY when a
        // same-direction vehicle is slow (< 3 m/s) within 30 m of its entry —
        // a follower would then queue at < 10 m from the centre. fc=0 keeps
        // the hold invisible to 4d's greenBlocked check (v.fc != null there).
        if (dNode > 12 && dNode <= 30) {
          const nIdx = v.dir > 0 ? e.b : e.a;
          const outs = outEPlus[nIdx];
          let anyClear = false;
          // round-2 fix9: entry PRIORITY — a car closer to the line (or already
          // in/past the box) has the right of way; a farther same-direction car
          // yields instead of converging on it inside the box (OV overlap
          // pattern: follower at 14 m/s catching an exit car 2 m past the
          // centre). Only moving/committed cars count: a car waiting at a red
          // line 14 m out must NOT hold this car forever.
          let hotD = 1e9, hotE = 0;
          const al = adj[nIdx];
          for (let li = 0; li < al.length; li++) {
            const ei = al[li], ee = E[ei], ob2 = eBuckets[ei];
            for (let bi = 0; bi < ob2.length; bi++) {
              const w = ob2[bi];
              if (w === v || w.dir !== v.dir) continue;
              const wd2 = ee.a === nIdx ? w.t * ee.len : (1 - w.t) * ee.len;
              // fix10: radius 32 (>= hold zone) — a fast exit car (16 m/s) left
              // radius 20 before the enter car finished its 30->12 m run, so
              // both committed and converged on the box centre (OV pattern).
              if (wd2 < 32 && (wd2 < 12 || w.cur > 1) && wd2 < hotD) { hotD = wd2; hotE = ei; }
            }
          }
          // fix10 near-tie breaker: at equal distance the HIGHER edge index
          // goes first — deterministic, exactly one yields, no deadlock.
          const nodeHot = hotD < dNode - 0.5 || (hotD < dNode + 1.0 && hotE > v.edge);
          for (let oi = 0; oi < outs.length && !anyClear; oi++) {
            const o = outs[oi], oe = E[o.e], edir = o.fromA ? 1 : -1, ob = eBuckets[o.e];
            let busy = false;
            for (let bi = 0; bi < ob.length && !busy; bi++) {
              const w = ob[bi];
              if (w.dir !== edir || w.edge !== o.e) continue;   // stale-bucket guard
              const wd = edir > 0 ? w.t * oe.len : (1 - w.t) * oe.len;
              // round-2 fix8: BUSY depth 30 m — a backflow queue from the NEXT
              // junction reaching 30 m into this exit must hold entries out,
              // otherwise followers stop 2-5 m past the centre (midSamples).
              // fix10: slow threshold 3 -> 6 m/s — a discharge wave creeping at
              // 3-6 m/s still freezes a follower 6 m past the centre.
              if (wd < 30 && (w.cur < 6 || wd < 8)) busy = true;
            }
            if (!busy) anyClear = true;
          }
          if (!anyClear || nodeHot) {
            const room2 = dNode - 16;
            target = Math.min(target, room2 > 0 ? Math.sqrt(11 * room2) : 0);
            v.fc = 0;
          }
        }
      }
    }
    // VIEC item 4: leader-gap floor, CITY-WIDE. The pair cap's 0.9*leader
    // escape let followers match a MOVING leader at ~1 m mid-edge (bodies
    // overlap; law: "xep hang khong de len nhau"); the cap is now sqrt-braked
    // in the pair pass and this floor enforces the same physics on the
    // nearest leader. Skipped inside the box (dEnd<=14 at a junction): a
    // committed car must CLEAR the junction, never gap-stop in it.
    if (v.fcD != null && !(ndJ && dEnd <= 14)) {
      const r2 = v.fcD - 3.4;
      target = Math.min(target, r2 > 0 ? Math.sqrt(11 * r2) : 0);
    }
    // BUG_035001 #5: car-following cap — a leader within ~14 m ahead on the
    // same edge limits this vehicle's speed (set by the pair pass in update)
    if (v.fc != null && target > v.fc) target = v.fc;
    // slow-down repel so traffic parts around the player (skipped while
    // dodging: the rear-ended NPC must accelerate away, not brake again)
    if (pp && !dodging && !inAir(pp)) {
      const dx = px - pp.x, dz = pz - pp.z, d2 = dx * dx + dz * dz;
      if (d2 < 49) {
        const d = Math.sqrt(d2) || 0.001;
        target *= clamp((d - 1.4) / 5.6, 0.4, 1);         // floor 0.4 (was 0.1): a car right
                                                          // ahead must keep rolling, not become
                                                          // a dead-stop wall (freeze fix 2026-12-09)
        if (d2 < 36) {
          const dot = dx * e.uz - dz * e.ux;
          const push = clamp(1.6 * dt * (1 - d / 6), 0, 0.2) * (dot >= 0 ? 1 : -1) * v.dir;
          v.lat = clamp(v.lat + push, -e.w * 0.4, e.w * 0.4);
        }
      }
    }
    // VIEC round-2 fix9 floor: a vehicle INSIDE the box (committed, dEnd < 12)
    // or just PAST it (dBehind < 10) whose leader forces target ~0 must keep
    // crawling — stopping there is a midSamples violation, and bodies < 2.3 m
    // apart are an overlap. The pair-pass clamp (gap floor 2.6 m) keeps it off
    // its leader while it crawls at 1.2 m/s.
    const dBehind = e.len - dEnd;
    if (v.fc != null && v.fc < 0.3 && (dEnd < 12 || dBehind < 10) && target < 1.2) target = 1.2;
    const room = folkN && pp && Math.abs(v.x - pp.x) < 110 && Math.abs(v.z - pp.z) < 110 ? roomToFolk(v, e, dt) : 1e9;
    if (room < 1e9) target = Math.min(target, room > 0.15 ? Math.sqrt(9 * room) : 0);
    v.cur = damp(v.cur, target, target < v.cur ? 5 : 2.2, dt);
    if (room < 1e9) v.cur = Math.min(v.cur, Math.sqrt(16 * Math.max(0, room)));
    if (target === 0 && v.cur < 0.35) v.cur = 0;
    v.t += v.dir * v.cur * dt / e.len;
    let guard = 0;
    while (guard++ < 3) {
      const e2 = E[v.edge];
      let nodeIdx;
      if (v.t >= 1) { if (v.dir < 0) { v.t = 1; break; } nodeIdx = e2.b; }
      else if (v.t <= 0) { if (v.dir > 0) { v.t = 0; break; } nodeIdx = e2.a; }
      else break;
      const over = v.dir > 0 ? (v.t - 1) * e2.len : -v.t * e2.len;
      const list = adj[nodeIdx];
      let next = -1;
      if (list.length > 1) {
        const cand = [];
        // rail edges are never entered: a vehicle that reaches the street mouth
        // turns around instead of driving the tracks (cars must stay out; a car
        // mid-rail could also only leave at tsA/tsB, so blocking entry is enough)
        for (const ei of list) if (ei !== v.edge && !E[ei].rail) cand.push(ei);
        if (cand.length) {
          let ci = (rng() * cand.length) | 0;   // ONE rng call, stream unchanged
          // VIEC round-2: if the drawn exit's entry is occupied (a queue within
          // 6 m), prefer the first clear exit — entering behind it stops the
          // newcomer 1-3 m past the node (midSamples / overlap pile-ups).
          if (entryBusy(cand[ci], nodeIdx)) {
            for (let cj = 0; cj < cand.length; cj++) if (!entryBusy(cand[cj], nodeIdx)) { ci = cj; break; }
          }
          next = cand[ci];
        }
      }
      if (next < 0) { v.dir = -v.dir; v.t = nodeIdx === e2.b ? 1 : 0; break; }
      const ne = E[next];
      v.edge = next;
      v.dir = ne.a === nodeIdx ? 1 : -1;
      const frac = clamp(over / ne.len, 0, 1);
      v.t = v.dir > 0 ? frac : 1 - frac;
      v.lat = laneLat(ne.w);
      if (v.dodge > 0) v.dodge = 0;   // code118: dodge lat0 does not carry across edges
      // VIEC round-2: publish the newcomer into the new edge's bucket NOW so
      // movers processed later this same frame (box-yield, hold, entry clamp)
      // see it — buckets rebuild next frame, so this cannot go stale.
      eBuckets[next].push(v);
      // VIEC round-2 entry clamp: entering straight behind a queue, cap speed
      // so the same-edge pair pass never needs to brake below the 2.6 m gap.
      {
        const ob = eBuckets[next], s0 = v.dir > 0 ? v.t * ne.len : (1 - v.t) * ne.len;
        let g = 1e9;
        for (let bi = 0; bi < ob.length; bi++) {
          const w = ob[bi];
          if (w === v || w.dir !== v.dir || w.edge !== next) continue;   // stale-bucket guard
          const s = v.dir > 0 ? w.t * ne.len : (1 - w.t) * ne.len;
          if (s > s0 && s - s0 < g) g = s - s0;
        }
        if (g < 6) v.cur = Math.min(v.cur, Math.sqrt(11 * Math.max(0, g - 2.6)));
      }
    }
  }
  // ---- per-frame instance matrix writes ----
  // Distance cull: a vehicle farther than DRAW_R from the player is not written
  // at all; near vehicles are compacted into slots [0..count) so GPU vertex
  // work (main + shadow + AO passes) follows the player instead of the whole
  // city. DRAW_R covers the ±80 m shadow box + low-sun overhang (~37 m at
  // dayT 0.47) with wide margin; at 350 m FogExp2 already hides ~19 % and a
  // scooter is a few pixels, so the cull edge is not visible in practice.
  const DRAW_R2 = 350 * 350;
  // Q4 item 7: hoisted near-tests + impact scratch. The old isNear/isNearP
  // closures were rebuilt every writeVehicles()/update() call (once per frame);
  // these capture mutable state set at the top of each function instead.
  let wpx = 0, wpz = 0, wall = false, ppNear = null;
  const isNearW = (x, z) => wall || ((x - wpx) * (x - wpx) + (z - wpz) * (z - wpz) < DRAW_R2);
  const isNearP = (x, z) => !ppNear || ((x - ppNear.x) * (x - ppNear.x) + (z - ppNear.z) * (z - ppNear.z) < DRAW_R2);
  // applyImpact copies kind/speed/x/z/fault into state.impact synchronously;
  // the record itself is never retained, so one scratch serves both call
  // sites — every site must therefore set ALL fields (stale-scratch hazard).
  const _imp = { kind: 'wall', speed: 0, x: 0, z: 0, fault: 'player' };
  // instance colours are per-slot; compaction moves vehicles between slots, so
  // every written slot of a coloured pool re-stamps its colour each frame
  const setC = (mesh, slot, orig) => {
    const cs = mesh.userData.cols;
    if (cs) mesh.setColorAt(slot, cs[orig] || _white);
  };
  // task-4: GLB skins installed by addons/trafmuon.js via useMuon(); null keeps
  // every procedural path below bit-identical (headless __step included)
  let mu = null, muSets = null;
  const VF_COL = [0xf2f0ea, 0x37b3a4, 0xe39aa2, 0xc93636, 0x8f979e, 0xf0c33c, 0x4d7fb5].map((c) => new THREE.Color(c));   // body only
  const MU_FAR2 = 32 * 32;                       // near GLB set within, far beyond
  const SC_NEAR2 = 30 * 30;                      // code148: near-LOD scooter radius
  let nearOff = false;                           // code148: test hook — before/after shots
  const LAMP_Z = { vf: 1.71, mail: 2.61 };   // head/tail lamp z per sub
  function writeVehicles(px, pz, all) {
    wpx = px; wpz = pz; wall = !!all;
    // item 6 render interpolation: A<1 (set by main.js write()) draws each
    // vehicle between the previous and current physics snapshot. Culling and
    // colour stamping stay on physics values; A=1 fast path is unchanged.
    const A = renderAlpha, interp = A < 0.999;
    let n = 0, nr = 0, nBoxN = 0, nBasN = 0, nMatN = 0, cN = 0, cLN = 0, bN = 0, yN = 0;
    let nn = 0, nrn = 0;   // code148 near-LOD slot counters
    const muN = mu ? { vf: [0, 0], mail: [0, 0], bus: [0, 0] } : null;
    for (let i = 0; i < scooters.length; i++) {
      const v = scooters[i];
      if (!isNearW(v.x, v.z)) continue;
      const e = E[v.edge], fd = v.dir > 0 ? 1 : -1;
      const h = v.h = Math.atan2(e.ux * fd, e.uz * fd);
      let ix = v.x, iz = v.z, ih = h;
      if (interp) { ix = v.px + (v.x - v.px) * A; iz = v.pz + (v.z - v.pz) * A; ih = angLerp(v.ph, h, A); }
      // code148: near LOD within 30 m, 10 % hysteresis (stays near past 33.3 m);
      // a real figure (v.rig, 33_crowd.js) takes the place of the kit rider on the same bike
      const d2 = (v.x - px) * (v.x - px) + (v.z - pz) * (v.z - pz);
      const near = !nearOff && (v.nuf ? d2 <= SC_NEAR2 / 0.81 : d2 <= SC_NEAR2);
      v.nuf = near;
      const swap = near, ry = v.rig ? -60 : 0;
      if (swap) {
        setInst(scNearBody, nn, ix, 0, iz, ih); setC(scNearBody, nn, i);
        setInst(scNearRider, nn, ix, ry, iz, ih); setC(scNearRider, nn, i);
        setInst(scNearHead, nn, ix, ry, iz, ih); setC(scNearHead, nn, i);
        setInst(scNearHelm, nn, ix, ry, iz, ih); setC(scNearHelm, nn, i);
        nn++;
      }
      const hy = swap ? -60 : 0.3;              // hidden wheels: the near bike has its own
      localOff(ix, iz, ih, 0, 0, 0.62);
      setInst(scWheels, n * 2, _lo[0], hy, _lo[2], ih);
      localOff(ix, iz, ih, 0, 0, -0.62);
      setInst(scWheels, n * 2 + 1, _lo[0], hy, _lo[2], ih);
      setInst(scBody, n, ix, swap ? -60 : 0, iz, ih); setC(scBody, n, i);
      const ty = (v.rig || swap) ? -60 : 0;     // a real figure rides this one (33_crowd.js)
      setInst(scTorso, n, ix, ty, iz, ih); setC(scTorso, n, i);
      setInst(scHead, n, ix, ty, iz, ih); setC(scHead, n, i);
      localOff(ix, iz, ih, 0, 0, 0.55);
      setInst(scLight, n, _lo[0], swap ? 0.95 : 0.74, _lo[2], ih);
      const cz = v.r2 ? -1.0 : -0.72;           // behind the pillion, not through
      if (v.cargo === 1) {
        localOff(ix, iz, ih, 0, 0, cz);
        setInst(cargoBox, nBoxN, _lo[0], 0.6, _lo[2], ih); setC(cargoBox, nBoxN, v.cargoIdx);
        nBoxN++;
      } else if (v.cargo === 2) {
        localOff(ix, iz, ih, 0, 0, cz);
        setInst(cargoBasket, nBasN, _lo[0], 0.62, _lo[2], ih);
        setInst(cargoFlower, nBasN, _lo[0], 0.62, _lo[2], ih); setC(cargoFlower, nBasN, v.cargoIdx);
        nBasN++;
      } else if (v.cargo === 3) {
        localOff(ix, iz, ih, 0, 0, cz - 0.06);
        setInst(cargoMatt, nMatN, _lo[0], 0.72, _lo[2], ih); setC(cargoMatt, nMatN, v.cargoIdx);
        nMatN++;
      }
      n++;
    }
    // r2 (pillion) torsos/heads pack right after the scooter slots: an
    // InstancedMesh draws a contiguous prefix, they cannot keep old N_SCOOT+idx
    for (let i = 0; i < scooters.length; i++) {
      const v = scooters[i];
      if (!v.r2 || !isNearW(v.x, v.z)) continue;
      let ix = v.x, iz = v.z, ih = v.h;
      if (interp) { ix = v.px + (v.x - v.px) * A; iz = v.pz + (v.z - v.pz) * A; ih = angLerp(v.ph, v.h, A); }
      localOff(ix, iz, ih, 0, 0, -0.35);
      // code148: the pillion keeps the old torso (its arms/legs would clip the
      // driver) but gets the near head + helmet when the driver is near too
      const swap2 = v.nuf && !v.rig2;
      setInst(scTorso, n + nr, _lo[0], v.rig2 ? -60 : 0, _lo[2], ih); setC(scTorso, n + nr, N_SCOOT + v.r2Idx);
      setInst(scHead, n + nr, _lo[0], (v.rig2 || swap2) ? -60 : 0, _lo[2], ih); setC(scHead, n + nr, N_SCOOT + v.r2Idx);
      if (swap2) {
        setInst(scNearHead, nn + nrn, _lo[0], 0, _lo[2], ih); setC(scNearHead, nn + nrn, N_SCOOT + v.r2Idx);
        setInst(scNearHelm, nn + nrn, _lo[0], 0, _lo[2], ih); setC(scNearHelm, nn + nrn, N_SCOOT + v.r2Idx);
        nrn++;
      }
      nr++;
    }
    for (let i = 0; i < cars.length; i++) {
      const v = cars[i];
      if (!isNearW(v.x, v.z)) continue;
      const e = E[v.edge], fd = v.dir > 0 ? 1 : -1;
      const h = v.h = Math.atan2(e.ux * fd, e.uz * fd);
      let ix = v.x, iz = v.z, ih = h;
      if (interp) { ix = v.px + (v.x - v.px) * A; iz = v.pz + (v.z - v.pz) * A; ih = angLerp(v.ph, h, A); }
      // task-4: GLB skin when installed — near set within MU_FAR2, far beyond
      let gs = null, fi = 0;
      if (mu && v.sub && mu.car[v.sub]) {
        // code145: 10% hysteresis — far set only past 32 m, back to near only
        // inside 28.8 m, so cars crossing the boundary never flicker
        const d2 = (v.x - px) * (v.x - px) + (v.z - pz) * (v.z - pz);
        fi = v.muf ? (d2 > MU_FAR2 * 0.81 ? 1 : 0) : (d2 > MU_FAR2 ? 1 : 0);
        v.muf = fi === 1;
        gs = mu.car[v.sub][fi];
      }
      if (gs) {
        muPut(gs, muN[v.sub][fi], ix, iz, ih);
        if (gs.tint) gs.tint(muN[v.sub][fi], VF_COL[i % VF_COL.length]);
        muN[v.sub][fi]++;
        const lz = LAMP_Z[v.sub];               // lamps survive the skin swap (night readable)
        localOff(ix, iz, ih, -0.5, 0.62, lz);
        setInst(carHead, cLN * 2, _lo[0], _lo[1], _lo[2], ih);
        localOff(ix, iz, ih, 0.5, 0.62, lz);
        setInst(carHead, cLN * 2 + 1, _lo[0], _lo[1], _lo[2], ih);
        localOff(ix, iz, ih, -0.5, 0.66, -lz);
        setInst(carTail, cLN * 2, _lo[0], _lo[1], _lo[2], ih);
        localOff(ix, iz, ih, 0.5, 0.66, -lz);
        setInst(carTail, cLN * 2 + 1, _lo[0], _lo[1], _lo[2], ih);
        cLN++;
        continue;
      }
      setInst(carBody, cN, ix, 0, iz, ih); setC(carBody, cN, i);
      setInst(carCabin, cN, ix, 0, iz, ih);
      setInst(carSkirt, cN, ix, 0, iz, ih);
      localOff(ix, iz, ih, -0.55, 0.62, 1.81);
      setInst(carHead, cLN * 2, _lo[0], _lo[1], _lo[2], ih);
      localOff(ix, iz, ih, 0.55, 0.62, 1.81);
      setInst(carHead, cLN * 2 + 1, _lo[0], _lo[1], _lo[2], ih);
      localOff(ix, iz, ih, -0.6, 0.66, -1.81);
      setInst(carTail, cLN * 2, _lo[0], _lo[1], _lo[2], ih);
      localOff(ix, iz, ih, 0.6, 0.66, -1.81);
      setInst(carTail, cLN * 2 + 1, _lo[0], _lo[1], _lo[2], ih);
      cN++; cLN++;
    }
    for (let i = 0; i < buses.length; i++) {
      const v = buses[i];
      if (!isNearW(v.x, v.z)) continue;
      const e = E[v.edge], fd = v.dir > 0 ? 1 : -1;
      const h = v.h = Math.atan2(e.ux * fd, e.uz * fd);
      let ix = v.x, iz = v.z, ih = h;
      if (interp) { ix = v.px + (v.x - v.px) * A; iz = v.pz + (v.z - v.pz) * A; ih = angLerp(v.ph, h, A); }
      if (mu && mu.bus) {                        // task-4: GLB bus replaces body/win/skirt
        const fi = (v.x - px) * (v.x - px) + (v.z - pz) * (v.z - pz) > MU_FAR2 ? 1 : 0;
        muPut(mu.bus[fi], muN.bus[fi], ix, iz, ih);
        muN.bus[fi]++;
        continue;
      }
      setInst(busBody, bN, ix, 0, iz, ih); setC(busBody, bN, i);
      setInst(busWin, bN, ix, 0, iz, ih);
      setInst(busSkirt, bN, ix, 0, iz, ih);
      bN++;
    }
    for (let i = 0; i < cyclos.length; i++) {
      const v = cyclos[i];
      if (!isNearW(v.x, v.z)) continue;
      const e = E[v.edge], fd = v.dir > 0 ? 1 : -1;
      const h = v.h = Math.atan2(e.ux * fd, e.uz * fd);
      let ix = v.x, iz = v.z, ih = h;
      if (interp) { ix = v.px + (v.x - v.px) * A; iz = v.pz + (v.z - v.pz) * A; ih = angLerp(v.ph, h, A); }
      setInst(cySeat, yN, ix, 0, iz, ih); setC(cySeat, yN, i);
      setInst(cyHood, yN, ix, 0, iz, ih); setC(cyHood, yN, i);
      setInst(cyPed, yN, ix, v.rig ? -60 : 0, iz, ih);   // nguoi_that.js seats a real driver
      setC(cyPed, yN, i);
      localOff(ix, iz, ih, -0.48, 0.3, 0.72);
      setInst(cyWheels, yN * 2, _lo[0], 0.3, _lo[2], ih);
      localOff(ix, iz, ih, 0.48, 0.3, 0.72);
      setInst(cyWheels, yN * 2 + 1, _lo[0], 0.3, _lo[2], ih);
      yN++;
    }
    scWheels.count = n * 2; scBody.count = n; scLight.count = n;
    scTorso.count = n + nr; scHead.count = n + nr;
    scNearBody.count = nn; scNearRider.count = nn;   // code148 near-LOD pools
    scNearHead.count = nn + nrn; scNearHelm.count = nn + nrn;
    cargoBox.count = nBoxN; cargoBasket.count = nBasN;
    cargoFlower.count = nBasN; cargoMatt.count = nMatN;
    carBody.count = cN; carCabin.count = cN; carSkirt.count = cN;
    carHead.count = cLN * 2; carTail.count = cLN * 2;
    busBody.count = bN; busWin.count = bN; busSkirt.count = bN;
    cySeat.count = yN; cyHood.count = yN; cyPed.count = yN; cyWheels.count = yN * 2;
    if (mu) for (const s of muSets) {            // task-4: commit GLB prefix counts
      const nn = muN[s[2]][0], nf = muN[s[2]][1];
      s[0].count(nn); s[1].count(nf);
      s[0].group.visible = nn > 0; s[1].group.visible = nf > 0;
      if (nn) s[0].flush();
      if (nf) s[1].flush();
    }
  }

  // ---- state ----
  const HALF = { scooter: [0.35, 0.9], cyclo: [0.42, 1.05], car: [0.85, 1.8], bus: [1.2, 4.8] };   // half width, half length as drawn
  // task-4: collision halves matched to the GLB skins (half width, half length)
  const SUB_HALF = { vf: [0.95, 1.71], mail: [0.95, 2.61] };
  let simT = 0;
  let honkCd = 1;
  let honkCb = null;
  let vehHitCd = 0;
  // Render interpolation (Q4 item 6): main.js frame() calls write(pp, alpha)
  // with alpha = leftover-accumulator / H so instanced vehicles slide between
  // the last two physics steps on high-refresh displays. Default 1 keeps the
  // headless harnesses (__step only) bit-identical: writeVehicles takes the
  // fast path and never reads the px/pz/ph snapshots.
  let renderAlpha = 1;
  const stats = {
    scooters: N_SCOOT, cars: N_CAR, buses: N_BUS, cyclos: N_CYCLO,
    peds: N_PED, vendors: N_VEND, junctions: P, honks: 0,
  };

  function update(dt, ctx, playerPos) {
    if (!lampTrim && ctx && ctx.trim) { lampTrim = ctx.trim; lampTrim.onView(packLamps); }
    dt = clamp(dt, 0, 0.1);
    if (ctx && typeof ctx.t === 'number') simT = ctx.t; else simT += dt;
    const audio = ctx && ctx.audio;
    // BUG_035001-4: headlamps only glow after dark (game clock); daytime = off
    const nightOn = (ctx && ctx.night ? ctx.night : 0) > 0.15;
    if (scLight.visible !== nightOn) { scLight.visible = nightOn; carHead.visible = nightOn; }
    const pp = playerPos || (ctx && ctx.playerPos) || null;
    ppNear = pp;   // Q4 item 7: feeds the hoisted isNearP ped-cull test
    // BUG_035001 #3: the camera trails the player, so peds need keeping off
    // the CAMERA too, not just off pp (a ped at the lens = giant yellow hat)
    const camP = (ctx && ctx.camera && ctx.camera.position) || null;
    // BUG_035001 #5: car-following pair pass — traffic used to drive THROUGH
    // each other (junction pile-ups, ch8m37). Same edge + same dir + leader
    // within 14 m ahead caps the follower's speed. Nearby vehicles only.
    for (let i = 0; i < allV.length; i++) { allV[i].fc = null; allV[i].fcD = null; }
    // VIEC item 4: buckets per edge so queues form CITY-WIDE — must not
    // depend on player position (headless tests / far junctions had no fc).
    for (let i = 0; i < eBuckets.length; i++) eBuckets[i].length = 0;
    for (let i = 0; i < allV.length; i++) eBuckets[allV[i].edge].push(allV[i]);
    for (let k = 0; k < eBuckets.length; k++) {
      const bucket = eBuckets[k];
      if (bucket.length < 2) continue;
      for (let ii = 0; ii < bucket.length; ii++) {
        const a = bucket[ii];
        for (let jj = 0; jj < bucket.length; jj++) {
          if (ii === jj) continue;
          const b = bucket[jj];
          if (b.dir !== a.dir) continue;
          // t grows toward e.b; dir=-1 vehicles travel toward DECREASING t,
          // so their leader is the SMALLER-t one — multiply by dir (was
          // inverted for half the traffic: followers paired with followers)
          let d = (b.t - a.t) * E[k].len * a.dir;
          if (d <= 0 || d > 14) continue;
          if (Math.abs(b.lat * b.dir - a.lat * a.dir) > (a.jam && b.jam ? 1.05 : 2.5)) continue;  // other lane
          if (a.fcD == null || d < a.fcD) a.fcD = d;   // nearest leader: the gap rule below keeps >= 4.2 m
          // VIEC item 4: queue gap floor — a leader closer than 3 m with its
          // brakes on means bodies are squeezing together; ease the follower
          // back up to 0.6 m/frame until the gap is legal (rare, <1 m fixes).
          // NEVER inside the box: a committed car must clear the junction,
          // pushing it back stalls it mid-crossing (midSamples violations).
          const dEndA = a.dir > 0 ? (1 - a.t) * E[k].len : a.t * E[k].len;
          if (b.cur < 1.0 && d < 3.0 && dEndA > 14) a.t -= a.dir * Math.min(0.6, 3.0 - d) / E[k].len;
          // sqrt brake envelope to a 3.4 m gap, capped at the leader's own
          // speed: no more 0.9*leader escape that allowed ~1 m gaps. Round-2
          // fix8: NO +1 slack — slack let a follower trail a crawling leader
          // at ~1 m/s forever (never < 0.5 → "stopped" = false → creepFar).
          // Round-2: NO creep behind a stopped leader (cap 0 = full stop). A
          // queue tail that crawls for 10+ s never registers "stopped" under
          // the amber law (creepFar) and compresses the queue toward the line;
          // anti-gridlock holds keep entries out of the box instead.
          const cap = d < 4.5 ? 0 : Math.min(b.cur * 0.9, Math.sqrt(11 * (d - 3.4)) + 1);
          if (a.fc == null || cap < a.fc) a.fc = cap;
          // VIEC round-2 hard clamp: the cap alone relies on damp, whose lag
          // overshoots the sqrt envelope by ~cur/5 m and leaves 1-2 m gaps
          // (overlap). Clamp cur directly so the gap settles at >= 2.6 m.
          if (d < 6) a.cur = Math.min(a.cur, Math.sqrt(11 * Math.max(0, d - 2.6)));
        }
      }
    }
    // VIEC item 4 (midSamples): CROSS-EDGE pairing. A queue backed up from the
    // NEXT junction sits on the outgoing edge — the same-edge pass above cannot
    // see it, so a car crosses the box on green and stops 3-6 m past the centre
    // (counted as "stopped mid-junction"). Pair cars within 30 m of a node exit
    // with vehicles on the outgoing edge travelling AWAY from it, straight-ish
    // continuations only (dot > 0.7) so cross-street traffic never false-pairs.
    // Feeds the same fc/fcD caps; the anti-gridlock hold (fc<0.5, dNode 14-26)
    // then keeps cars BEFORE the line instead of inside the box. No pushback here.
    for (let k = 0; k < eBuckets.length; k++) {
      const ek = E[k];
      const ax = ek.ux, az = ek.uz;
      const bucket = eBuckets[k];
      for (let ii = 0; ii < bucket.length; ii++) {
        const a = bucket[ii];
        const dEnd = a.dir > 0 ? (1 - a.t) * ek.len : a.t * ek.len;
        if (dEnd > 30) continue;
        const outs = outEPlus[a.dir > 0 ? ek.b : ek.a];   // round-2: merged split-node exits
        const fax = a.dir > 0 ? ax : -ax, faz = a.dir > 0 ? az : -az;
        for (let oi = 0; oi < outs.length; oi++) {
          const o = outs[oi];
          if (o.e === k) continue;
          const ej = E[o.e];
          // b's travel direction when moving AWAY from the shared node
          const bx = o.fromA ? ej.ux : -ej.ux, bz = o.fromA ? ej.uz : -ej.uz;
          if (bx * fax + bz * faz < 0.7) continue;   // not the straight-through continuation
          const outBucket = eBuckets[o.e];
          for (let jj = 0; jj < outBucket.length; jj++) {
            const b = outBucket[jj];
            if (o.fromA ? b.dir !== 1 : b.dir !== -1) continue;   // must travel away from the node
            if (Math.abs(b.lat * b.dir - a.lat * a.dir) > (a.jam && b.jam ? 1.05 : 2.5)) continue;  // other lane
            const dJ = o.fromA ? b.t * ej.len : (1 - b.t) * ej.len;
            const d = dEnd + dJ;
            if (d > 30) continue;
            if (a.fcD == null || d < a.fcD) a.fcD = d;
            // VIEC round-2 fix8 committed-car rule: inside 12 m of the node the
            // car may NOT stop (midSamples) — the exit-occupancy hold keeps
            // unsafe entries before the line, so a car this close must clear
            // the box; the same-edge floor takes over once it is across. But
            // "must clear" is not "must ram": clamp with 0.8 m/s slack so a
            // caught-up follower creeps behind its leader instead of arriving
            // < 2.3 m into it (OV overlap pattern P1/P3).
            if (dEnd < 12) {
              if (d < 13) a.cur = Math.min(a.cur, Math.sqrt(11 * Math.max(0, d - 2.6)) + 0.8);
              continue;
            }
            const cap = d < 4.5 || b.cur < 1.5 ? 0 : Math.min(b.cur * 0.9, Math.sqrt(11 * (d - 3.4)));
            if (a.fc == null || cap < a.fc) a.fc = cap;
            // VIEC round-2 hard clamp (same physics as the same-edge pass):
            // path distance d spans the box, gap floor 2.6 m.
            if (d < 6) a.cur = Math.min(a.cur, Math.sqrt(11 * Math.max(0, d - 2.6)));
          }
        }
      }
    }
    // VIEC round-2 fix9: IN-BOX car-following for committed cars. The hold
    // decides entry; once a car is within 12 m of the node (committed) it must
    // still keep spacing to a car ahead on a straight exit, or it arrives
    // < 2.3 m into it (OV overlap pattern). Path distance spans the box:
    // d = dAhead + dBehindB. The clamp's 0.8 slack keeps the car creeping;
    // the moveVehicle floor (target >= 1.2) covers the cap-0 case so a
    // committed car never freezes inside the box.
    for (let k = 0; k < eBuckets.length; k++) {
      const ek = E[k];
      const bucket = eBuckets[k];
      for (let ii = 0; ii < bucket.length; ii++) {
        const a = bucket[ii];
        const dAhead = a.dir > 0 ? (1 - a.t) * ek.len : a.t * ek.len;
        if (dAhead > 12) continue;
        const outs = outEPlus[a.dir > 0 ? ek.b : ek.a];
        const fax = a.dir > 0 ? ek.ux : -ek.ux, faz = a.dir > 0 ? ek.uz : -ek.uz;
        for (let oi = 0; oi < outs.length; oi++) {
          const o = outs[oi];
          if (o.e === k) continue;
          const ej = E[o.e];
          const bx = o.fromA ? ej.ux : -ej.ux, bz = o.fromA ? ej.uz : -ej.uz;
          if (bx * fax + bz * faz < 0.7) continue;   // straight continuation only
          const outBucket = eBuckets[o.e];
          for (let jj = 0; jj < outBucket.length; jj++) {
            const b = outBucket[jj];
            if (o.fromA ? b.dir !== 1 : b.dir !== -1) continue;   // travelling away
            if (Math.abs(b.lat * b.dir - a.lat * a.dir) > (a.jam && b.jam ? 1.05 : 2.5)) continue;  // other lane
            const dJ = o.fromA ? b.t * ej.len : (1 - b.t) * ej.len;
            const d = dAhead + dJ;
            if (d > 13) continue;
            const cap = d < 4.5 || b.cur < 1.5 ? 0 : Math.min(b.cur * 0.9, Math.sqrt(11 * (d - 3.4)));
            if (a.fc == null || cap < a.fc) a.fc = cap;
            if (d < 7) a.cur = Math.min(a.cur, Math.sqrt(11 * Math.max(0, d - 2.6)) + 0.8);
          }
        }
      }
    }
    listFolk(pp, ctx);
    for (let i = 0; i < allV.length; i++) moveVehicle(allV[i], dt, pp);
    // --- player vehicle vs traffic stream: hard collision + reaction (gate 1) ---
    // traffic.update runs BEFORE player.update, so bouncing pp.vehicle.state here
    // is consumed by player.update's v.update() the same frame. The traffic stream
    // is lightweight records (not _live bodies), so this never double-counts with
    // collideVehicleBodies; applyImpact throttles the consequence regardless.
    vehHitCd -= dt;
    if (pp && pp.onFoot === false && pp.vehicle && pp.vehicle.state && !inAir(pp)) {
      const pv = pp.vehicle, pvs = pv.state, pr = pv.dims ? pv.dims.r : 0.6;
      for (let i = 0; i < allV.length; i++) {
        const v = allV[i];
        const dx = pvs.x - v.x, dz = pvs.z - v.z;
        if (dx * dx + dz * dz > 49) { v.hitLock = 0; continue; }   // code118: out of range → unlock
        // Contact follows the drawn shapes: the other vehicle is its real rectangle, the player's
        // is as wide and long as the bike (or car). Circles stopped you beside a bus without
        // touching it and let you ride into its nose.
        const e = E[v.edge], half = (v.sub && SUB_HALF[v.sub]) || HALF[v.kind] || HALF.scooter;
        const lat = dx * e.uz - dz * e.ux, lon = dx * e.ux + dz * e.uz;
        let ol = lat - clamp(lat, -half[0], half[0]), of = lon - clamp(lon, -half[1], half[1]);
        let d = Math.hypot(ol, of), push;
        if (d < 1e-4) { ol = lat < 0 ? -1 : 1; of = 0; push = half[0] - Math.abs(lat); d = 0; } else { ol /= d; of /= d; push = 0; }
        const nx = ol * e.uz + of * e.ux, nz = -ol * e.ux + of * e.uz;
        const along = Math.abs(Math.sin(pvs.heading) * nx + Math.cos(pvs.heading) * nz);
        const reach = pr < 1 ? 0.35 + 0.5 * along : 0.85 + 0.95 * along;
        // code118: one hit per contact — the same vehicle counts again only
        // after a real separation (> 1 m past contact reach). Push-out and
        // bounce below still run every frame so physics is unchanged.
        if (d >= reach) { if (v.hitLock && d - reach > 1) v.hitLock = 0; continue; }
        push += reach - d;
        pvs.x += nx * push; pvs.z += nz * push;           // push the player out
        const vn = pvs.vx * nx + pvs.vz * nz, rel = Math.abs(vn);
        if (vn < 0) {                                     // closing → bounce + slow
          pvs.vx -= nx * vn * 1.4; pvs.vz -= nz * vn * 1.4;
          pvs.vx *= 0.72; pvs.vz *= 0.72;
          pvs.speed = Math.hypot(pvs.vx, pvs.vz);
        }
        if (v.hitLock) continue;                          // already counted this contact
        v.hitLock = 1;
        // LOI #53: attribute fault so law missions can excuse NPC aggression.
        // NPC velocity is exact — moveVehicle integrates v.t along edge
        // E[v.edge] at rate v.dir * v.cur, so the vector is (ux, uz)*dir*cur.
        // n points NPC→player: vnpc > 0 = NPC closing on the player, -vn > 0 =
        // player closing on the NPC. An NPC closing faster than the player
        // closes back caused the hit ⇒ 'npc' (ch10 m47 excuses those). Every
        // other case — player rear-ends a stream, head-on where the player
        // closes harder, stopped NPC — keeps the conservative 'player'.
        // Computed BEFORE the honk/brake block below: v.cur is still the
        // pre-reaction speed there.
        const ev = E[v.edge];
        const vnpc = (ev.ux * v.dir * v.cur) * nx + (ev.uz * v.dir * v.cur) * nz;
        _imp.fault = (vnpc >= 1.0 && vnpc > -vn + 0.5) ? 'npc' : 'player';
        if (vehHitCd <= 0) {                              // honk + brake (throttled 0.4 s)
          vehHitCd = 0.4;
          // code118: rear-end, same direction — braking the NPC (old
          // v.cur *= 0.45) made it crawl and the player re-impact every
          // ~2.5 s (ch3m14 death loop). Now a MOVING same-direction NPC it
          // rear-ended honks, nudges its speed up and drifts right for ~3 s.
          // Stopped/slow NPCs, head-on and side hits keep the old brake.
          const nvx = ev.ux * v.dir, nvz = ev.uz * v.dir;
          const rearEnd = v.cur > 1.0 && vn < 0 &&
            Math.sin(pvs.heading) * nvx + Math.cos(pvs.heading) * nvz > 0.5 &&
            nx * nvx + nz * nvz < -0.5;
          if (rearEnd) {
            // faster than the chaser too, or a slow bus is caught again right after
            v.cur = Math.min(Math.max(v.cur + 2, v.base * 1.3, pvs.speed * 1.08), TUN.vehMax);
            v.dodge = 3.0; v.dodgeLat0 = v.lat;
          } else {
            v.cur *= 0.45;                               // slows / reacts — once per hit
          }
          if (audio && audio.horn) audio.horn(v.kind === 'car' ? 'car' : v.kind === 'bus' ? 'bus' : 'scooter');
          if (honkCb) honkCb(v.kind, v.x, v.z);
          stats.honks++;
        }
        _imp.kind = 'vehicle'; _imp.speed = rel; _imp.x = pvs.x; _imp.z = pvs.z;
        applyImpact(ctx, pp, _imp);
      }
    }
    writeVehicles(pp ? pp.x : 0, pp ? pp.z : 0, !pp);
    // pedestrians: stroll between pre-generated targets, pause at kerbs.
    // All peds simulate, but only ones within DRAW_R of the player are written
    // to the instance pools (compacted into slots [0..pn)) — same distance
    // cull as writeVehicles; far peds still flee/fall in sim so a punched ped
    // near the player is always correct.
    let pn = 0;
    for (let i = 0; i < N_PED; i++) {
      const p = peds[i];
      if (p.down > 0) {                       // knocked down (punched/kicked):
        p.down -= dt;                         // sink below kerb, lie still
        p.mv = 0;
        const sy = p.rig ? -60 : p.down > 0 ? -0.72 : 0;
        if (isNearP(p.x, p.z)) {
          setInst(pedBody, pn, p.x, sy, p.z, p.h); setC(pedBody, pn, i);
          setInst(pedHead, pn, p.x, sy, p.z, p.h); setC(pedHead, pn, i);
          setInst(pedPants, pn, p.x, sy, p.z, p.h);   // no setC: single denim colour
          pn++;
        }
        continue;
      }
      let moving = false;
      if (p.lost && !(p.flee > 0) && walkE.length) nextTarget(p);
      // GOPY: peds don't step in front of a closing vehicle. Probe ~2.5 m ahead
      // along the current heading; a vehicle within 13 m moving toward that spot
      // means hold at the kerb. After 6 s of continuous holding, cross anyway so
      // a dead-stopped jam never parks a ped in the carriageway forever.
      if (!(p.flee > 0) && walkE.length) {
        const dxh = p.tx - p.x, dzh = p.tz - p.z;
        const dh = Math.hypot(dxh, dzh);
        if (dh > 0.8) {
          const lx = p.x + dxh / dh * 2.5, lz = p.z + dzh / dh * 2.5;
          // item 4: a hop across a signalized road starts only on red for that
          // road — no 6 s override here (a ped must never step out on green)
          const sigHold = pedSignalHold(p);
          if (sigHold) {
            p.holdT = 0;
            p.wait = Math.max(p.wait, 0.3);
          } else {
            let hold = false;
            for (let vi = 0; vi < allV.length; vi++) {
              const v = allV[vi];
              if ((v.cur || 0) < 1.5) continue;
              const ax2 = lx - v.x, az2 = lz - v.z;
              if (ax2 * ax2 + az2 * az2 > 169) continue;
              const ev = E[v.edge];
              if (ax2 * ev.ux * v.dir + az2 * ev.uz * v.dir > 0) { hold = true; break; }
            }
            // BUG_035001 #3: hold at the kerb before the camera as well — the
            // lens trails ~6 m behind the player, so peds cross the view freely
            if (!hold && camP) {
              const hx = lx - camP.x, hz = lz - camP.z;
              if (hx * hx + hz * hz < 6.25) hold = true;   // probe within 2.5 m
            }
            if (hold) {
              p.holdT = (p.holdT || 0) + dt;
              if (p.holdT < 6) p.wait = Math.max(p.wait, 0.3);
            } else p.holdT = 0;
          }
        }
      }
      if (p.wait > 0 && !(p.flee > 0)) p.wait -= dt;
      else {
        const dx = p.tx - p.x, dz = p.tz - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.8) {
          if (!p.hop) p.wait = 0.8 + rng() * 3.2;
          nextTarget(p);
        } else {
          let sp = p.speed * (p.flee > 0 ? 2.6 : 1);   // a punched ped BOLTS
          // item 4: a ped crossing on red briskly finishes the carriageway inside the red phase
          if (p.hop && !(p.flee > 0)) sp = Math.max(sp, 1.8);
          if (p.flee > 0) p.flee -= dt;
          if (pp && !(p.flee > 0) && !inAir(pp)) { const ax = p.x - pp.x, az = p.z - pp.z; if (ax * ax + az * az < 9) sp *= 0.15; }
          // crossing the rails corridor: hurry across so captures never catch
          // a ped mid-track standing still
          if (Math.abs(p.x - LAYOUT.trainSt.x) < 6 && p.z > -985 && p.z < -695) sp *= 2.5;
          p.x += dx / d * sp * dt; p.z += dz / d * sp * dt;
          p.h = angLerp(p.h, Math.atan2(dx, dz), clamp(dt * 6, 0, 1));
          moving = true; p.mv = sp;
        }
      }
      // BUG_035001 #3: never let a ped end up inside the camera's near plane
      // (spawn-on-camera or walked-through) — slide it out to 1.6 m. Rigs read
      // p.x/p.z each frame (33_crowd.js), so this covers both draw paths.
      if (camP) {
        const kx = p.x - camP.x, kz = p.z - camP.z;
        const kd2 = kx * kx + kz * kz;
        if (kd2 < 2.56 && kd2 > 1e-6) {
          const kd = Math.sqrt(kd2);
          p.x = camP.x + (kx / kd) * 1.6; p.z = camP.z + (kz / kd) * 1.6;
        }
      }
      if (!moving) p.mv = 0;
      const bob = p.rig ? -60 : moving ? Math.sin(simT * 7 + p.phase) * 0.03 : 0;   // rig: drawn by 33_crowd.js
      if (isNearP(p.x, p.z)) {
        setInst(pedBody, pn, p.x, bob, p.z, p.h); setC(pedBody, pn, i);
        setInst(pedHead, pn, p.x, bob, p.z, p.h); setC(pedHead, pn, i);
        setInst(pedPants, pn, p.x, bob, p.z, p.h);   // no setC: single denim colour
        pn++;
      }
    }
    pedBody.count = pn; pedHead.count = pn; pedPants.count = pn;
    // honks: global throttle, max ~2/s
    honkCd -= dt;
    if (honkCd <= 0 && rng() < 0.06) {
      honkCd = 0.5 + rng() * 0.5;
      const v = allV[(rng() * allV.length) | 0];
      if (v && v.kind === 'scooter' && v.cur > 2.5) {
        if (audio && audio.horn) audio.horn('scooter');
        if (honkCb) honkCb('scooter', v.x, v.z);
        stats.honks++;
      }
    }
    // light state machine
    let switched = false;
    for (let j = 0; j < P; j++) if (setJunction(j, simT)) switched = true;
    if (switched) packLamps();
    trackPlayer(playerPos);
    // trains
    for (const d of trainDefs) {
      const ph = mod(simT + d.off, d.period);
      // Long Bien: rails and road share one deck, so riders have nowhere to go.
      // A run only starts while nobody is on the deck or its approaches.
      if (d.kind === 'longbien') {
        if (d.prevPh > ph || d.skip === undefined) d.skip = false;
        if (pp && Math.abs(pp.z - d.z0) < 22 && pp.x > d.x0 - 320 && pp.x < d.x1 + 320 && !(ph < d.dur && d.group.visible && Math.abs(pp.x - d.group.position.x) < 60)) d.skip = true;
      }
      if (ph < d.dur && !d.skip) {
        const k = (-TRAIN_LEN + d.travel * (ph / d.dur)) / d.len;
        d.group.visible = true;
        d.group.position.set(d.x0 + (d.x1 - d.x0) * k, d.y, d.z0 + (d.z1 - d.z0) * k);
        d.group.rotation.y = d.h;
        // player-vs-train: LETHAL (user 2026-12-09 "tàu đâm không chết"). The
        // body spans ~+11 m ahead to ~−27 m behind the head point, so sample
        // it as a box along the heading.
        if (pp) {
          const sh = Math.sin(d.h), ch2 = Math.cos(d.h);
          const gx = d.group.position.x, gz = d.group.position.z;
          if (Math.abs(pp.y - d.y) < 3.4) {
            // on or beside the rails with the train coming: shout before it hits
            const ax = pp.x - gx, az = pp.z - gz, ahead = ax * sh + az * ch2, side = Math.abs(ax * ch2 - az * sh);
            if (ahead > 0 && ahead < 170 && side < 3.2 && simT - (d.warnT === undefined ? -9 : d.warnT) > 2.5) {
              d.warnT = simT;
              if (audio && audio.horn) audio.horn('bus');
              if (ctx.hud && ctx.hud.toast) { if (side < 1.8) ctx.hud.toast('TÀU ĐANG TỚI! Tránh khỏi đường ray!', 'TRAIN COMING! Get off the rails!', '#ff5544'); else ctx.hud.toast('Tàu tới! Cứ đứng sát tường, đừng ra gần đường ray.', 'Train! Stay against the wall, off the rails.', '#ffd24a'); }
            }
            // the real carriage box, half-width 1.45 plus a shoulder: flat against a house front is safe
            if (ahead < 11.2 && ahead > -27.2 && side < 1.65) {
              _imp.kind = 'train'; _imp.speed = 40; _imp.x = pp.x; _imp.z = pp.z;
              _imp.fault = 'player';                    // shared scratch: never inherit the vehicle site's fault
              applyImpact(ctx, pp, _imp);
            }
          }
        }
        if (d.prevPh > ph) {
          // crossing gate: bell always, plus a whistle so the street hears the
          // train street service arrive even when the player is off to the side
          if (audio && audio.bell) audio.bell();
          if (d.kind === 'trainst' && audio && audio.horn) audio.horn('bus');
        }
      } else d.group.visible = false;
      d.prevPh = ph;
    }
    for (const m of dynMeshes) {
      m.instanceMatrix.needsUpdate = true;
      if (m.userData.cols && m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  // initial placement so the first frame is not a stack at the origin
  for (const v of allV) {
    const e = E[v.edge], latE = v.lat * v.dir, fd = v.dir > 0 ? 1 : -1;
    v.x = e.ax + e.ux * e.len * v.t + e.uz * latE;
    v.z = e.az + e.uz * e.len * v.t - e.ux * latE;
    v.h = Math.atan2(e.ux * fd, e.uz * fd);
    // interpolation snapshots (item 6): the very first frame can run with n=0
    // substeps at 144 Hz, and then write() would read undefined px/pz/ph -> NaN
    v.px = v.x; v.pz = v.z; v.ph = v.h;
  }
  writeVehicles(0, 0, true);   // no player yet: place everything
  for (let i = 0; i < N_PED; i++) {
    setInst(pedBody, i, peds[i].x, 0, peds[i].z, peds[i].h);
    setInst(pedHead, i, peds[i].x, 0, peds[i].z, peds[i].h);
  }
  for (const m of dynMeshes) m.instanceMatrix.needsUpdate = true;

  // test aid: how many vehicles sit near (x,z) within r (shot placement)
  function probe(x, z, r) {
    let n = 0, nd = 1e18;
    const r2 = r * r;
    for (const v of allV) {
      const d2 = (v.x - x) * (v.x - x) + (v.z - z) * (v.z - z);
      if (d2 < nd) nd = d2;
      if (d2 < r2) n++;
    }
    return { n, nearest: Math.sqrt(nd) };
  }

  // melee hit on a ped (30_player.js calls this on F=punch / G=kick): the ped
  // goes down briefly, then bolts to a far target. Returns true if it landed.
  function hitPed(i, px, pz, power) {
    const p = peds[i];
    if (!p || p.down > 0) return false;
    p.down = 0.9 + (power || 1) * 0.5;
    const dx = p.x - px, dz = p.z - pz;
    const d = Math.hypot(dx, dz) || 1;
    p.tx = p.x + (dx / d) * 30; p.tz = p.z + (dz / d) * 30;   // flee far away
    p.flee = 4 + (power || 1); p.lost = true;
    return true;
  }

  // on or beside the rails: the nearest street corner well away from them
  function offRails(x, z) {
    const gap = (px, pz) => {
      let m = 1e9;
      for (const d of trainDefs) {
        const dx = d.x1 - d.x0, dz = d.z1 - d.z0, t = clamp(((px - d.x0) * dx + (pz - d.z0) * dz) / (d.len * d.len), 0, 1);
        m = Math.min(m, Math.hypot(d.x0 + dx * t - px, d.z0 + dz * t - pz));
      }
      return m;
    };
    if (gap(x, z) > 9) return null;
    let best = null, bd = 1e18;
    for (const e of E) for (const i of [e.a, e.b]) {
      const n = nodes[i], d2 = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (d2 < bd && gap(n.x, n.z) > 14) { bd = d2; best = n; }
    }
    return best && { x: best.x, z: best.z };
  }

  return {
    offRails, scooters, cars, buses, cyclos,
    group, update, lightsAt, lightLeft, lightPair, trainState, trainNext,
    LIGHT_CYCLE, GREEN, AMBER,   // single source (item 5): other systems read the cycle from here
    dbgE: E, dbgN: nodes,   // test hooks: inspect the road graph around the corridor
    // code148 test hook: near-LOD pool state + triangle cost of one bike+rider
    dbgNear: () => ({ body: scNearBody.count, rider: scNearRider.count, head: scNearHead.count,
      helm: scNearHelm.count, bt: triN(scNearGeo), rt: triN(scNearRiderGeo),
      ht: triN(scNearHeadGeo), hm: triN(scNearHelmGeo),
      tris: triN(scNearGeo) + triN(scNearRiderGeo) + triN(scNearHeadGeo) + triN(scNearHelmGeo) }),
    setNearOff: (v) => { nearOff = !!v; },   // code148: force the old look for before shots
    // item 6: render-time matrix write with interpolation alpha. main.js
    // frame() calls this every rendered frame (including zero-step frames) so
    // instanced traffic slides between physics steps. update() keeps its own
    // writeVehicles call for headless flows; the stale-alpha intermediate write
    // there is harmless because this one overwrites it before the GPU reads.
    write(pp, alpha) {
      renderAlpha = alpha;
      writeVehicles(pp ? pp.x : 0, pp ? pp.z : 0, !pp);
      for (let mi = 0; mi < dynMeshes.length; mi++) {
        const m = dynMeshes[mi];
        m.instanceMatrix.needsUpdate = true;
        if (m.userData.cols && m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    },
    plainVendors: (on) => { venBody.visible = venHat.visible = on; },   // nguoi_that.js stands real people there
    peds, vendors, hitPed,          // melee + shop (2026-12-09 user features)
    honkHook(cb) { honkCb = cb; },
    // task-4 (VIEC code107 #4): addons/trafmuon.js installs the GLB skins.
    // api = { car: { vf: [nearSet, farSet], khach, mail, am }, bus: [near, far] }
    // — a missing entry keeps that vehicle procedural. null disables everything.
    useMuon(api) {
      if (!api && muSets) for (const s of muSets) {   // uninstall: hide the GLB groups
        s[0].group.visible = false; s[1].group.visible = false;
      }
      mu = api || null;
      muSets = [];
      if (mu) {
        for (const k in mu.car) muSets.push([mu.car[k][0], mu.car[k][1], k]);
        if (mu.bus) muSets.push([mu.bus[0], mu.bus[1], 'bus']);
      }
    },
    honkAt(x, z, r) {                 // player horn (batch 2026-12-09): peds flee, traffic honks back
      const R = r || 12;
      let n = 0;
      for (const p of peds) {
        if (p.down > 0) continue;
        const dx = p.x - x, dz = p.z - z;
        const d = Math.hypot(dx, dz);
        if (d < R) {
          const inv = 1 / (d || 1);   // same flee semantics as hitPed: far target + countdown
          p.tx = p.x + dx * inv * 30; p.tz = p.z + dz * inv * 30;
          p.lost = true; p.flee = 2.5 + (1 - d / R) * 1.5;   // 2.5 s far -> 4 s right next to the horn
          n++;
        }
      }
      // traffic response: single pass, each vehicle within R honks back once per call
      for (let i = 0; i < allV.length; i++) {
        const v = allV[i];
        if (Math.hypot(v.x - x, v.z - z) < R) {
          if (honkCb) honkCb(v.kind, v.x, v.z);
          stats.honks++;
        }
      }
      return n;
    },
    setTime(v) { simT = v; },
    get time() { return simT; },
    probe, stats,
  };
}