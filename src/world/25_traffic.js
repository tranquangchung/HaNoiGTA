// 25_traffic.js — instanced traffic, pedestrians, vendors, trains, traffic lights.
// Exports buildTraffic(THREE, city, opts). No top-level side effects.
import { KIT, LAYOUT, TUN, mulberry32, clamp, angLerp, damp } from '../core/00_const.js';
import { applyImpact } from '../core/32_vehicles.js';
import { makePicker, laneLat } from './traffic_mix.js'; // Z10

const LAMP_ON = [0xff3a2a, 0xffb020, 0x3aff6e]; // red / amber / green
const LAMP_OFF = 0x15171c;
const LIGHT_CYCLE = 26;   // s: green 11, amber 3, red 12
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

// ---- PQ12 (WAVE 19): Old Quarter traffic realism ----
// PQ12_OQ: bounding box of the 32 'oq'-district streets in street_profiles (derived
// offline from assets/osm data; same-name roads elsewhere in the city excluded by a
// 400 m centroid filter). An edge whose midpoint is inside is "in the quarter".
const PQ12_OQ = { x0: -570, z0: -945, x1: 295, z1: -278 };
// PQ12_TOURIST: anchors on the five tourist streets (decoded from street_profiles
// names + roads half-metre delta encoding). The cyclo pool = nearest graph edge
// within 40 m of each anchor.
const PQ12_TOURIST = [
  { s: 'ta_hien', x: -35.5, z: -654.0 }, { s: 'ta_hien', x: -73.0, z: -784.0 },
  { s: 'ta_hien', x: -47.5, z: -567.0 },
  { s: 'ma_may', x: 30.5, z: -802.0 }, { s: 'ma_may', x: 46.5, z: -800.5 },
  { s: 'ma_may', x: 70.0, z: -793.0 }, { s: 'ma_may', x: 88.0, z: -770.0 },
  { s: 'ma_may', x: 98.5, z: -670.0 }, { s: 'ma_may', x: 93.0, z: -555.5 },
  { s: 'hang_buom', x: -257.5, z: -721.0 }, { s: 'hang_buom', x: -33.5, z: -797.5 },
  { s: 'hang_buom', x: -9.5, z: -802.0 },
  { s: 'hang_ma', x: -316.5, z: -894.0 }, { s: 'hang_ma', x: -417.0, z: -877.0 },
  { s: 'hang_ma', x: -562.0, z: -858.0 }, { s: 'hang_ma', x: -662.0, z: -870.5 },
  { s: 'hang_gai', x: -121.0, z: -387.0 }, { s: 'hang_gai', x: -172.0, z: -391.0 },
  { s: 'hang_gai', x: -187.0, z: -388.5 }, { s: 'hang_gai', x: -198.0, z: -383.5 },
  { s: 'hang_gai', x: -349.5, z: -278.0 },
];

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
  // merge geos (position/normal/uv) into one non-indexed geometry
  function mergeGeos(list) {
    const parts = []; let n = 0;
    for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; parts.push(g); n += g.attributes.position.count; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let o = 0;
    for (const g of parts) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      o += c;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return out;
  }
  // Standard (not Lambert): slight emissive keeps the stylized flat look readable
  const lam = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.16, roughness: 0.55, metalness: 0.05 });
  function inst(geo, mat, count, colors) {
    const m = new THREE.InstancedMesh(geo, mat, count);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    if (colors) {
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

  // ---- road graph ----
  const roads = (city && city.roads && city.roads.edges && city.roads.edges.length) ? city.roads : fallbackRoads();
  const nodes = roads.nodes;
  // Ground-level graph only: elevated edges (the Long Bien truss deck, y:9) are
  // drawn by the landmark builder, but AI vehicles render at y=0 and collide
  // y-blind (2D), so deck traffic was invisible under the bridge yet froze the
  // player scooter against it (deterministic deadlock @ x~1027 z~-160, 2026-12-09).
  const rawEdges = roads.edges.filter((e) => e.y == null);
  const E = rawEdges.map((e) => {
    const A = nodes[e.a], B = nodes[e.b];
    const dx = B.x - A.x, dz = B.z - A.z;
    const len = Math.max(1e-3, Math.hypot(dx, dz));
    const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;   // PQ12: midpoint for the OQ test
    // PQ12: oneway carried from the OSM graph (base dropped it; 3540/20380 edges are one-way)
    return {
      a: e.a, b: e.b, kind: e.kind || 'street', w: e.w || 7, oneway: e.oneway || 0,
      ax: A.x, az: A.z, ux: dx / len, uz: dz / len, len,
      oq: mx >= PQ12_OQ.x0 && mx <= PQ12_OQ.x1 && mz >= PQ12_OQ.z0 && mz <= PQ12_OQ.z1,
    };
  });
  const adj = nodes.map(() => []);
  for (let i = 0; i < E.length; i++) { adj[E[i].a].push(i); adj[E[i].b].push(i); }
  const picker = makePicker(E, rng);   // Z10: width-class-weighted edge mix

  // PQ12: cyclo pool — the edge nearest each tourist-street anchor (<40 m, deduped).
  // Cyclos spawn here instead of a random picker edge; one-time build cost ~21×|E|.
  const cycloPool = [];
  {
    const seen = new Set();
    for (const an of PQ12_TOURIST) {
      let best = -1, bd = 1600;                       // 40 m squared
      for (let i = 0; i < E.length; i++) {
        const e = E[i];
        const mx = e.ax + e.ux * e.len * 0.5, mz = e.az + e.uz * e.len * 0.5;
        const ddx = mx - an.x, ddz = mz - an.z;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 < bd) { bd = d2; best = i; }
      }
      if (best >= 0 && !seen.has(best)) { seen.add(best); cycloPool.push(best); }
    }
  }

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
  const P = poles.length;
  const junctions = poles.map((p) => ({ x: p.x, z: p.z, off: rng() * LIGHT_CYCLE, st: 'green' }));
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 5.4, 8);
  const plateGeo = new THREE.BoxGeometry(0.36, 1.05, 0.1);
  const lampGeo = new THREE.SphereGeometry(0.17, 10, 8);
  const poleMesh = inst(poleGeo, lam(KIT.pole), P);
  const plateMesh = inst(plateGeo, lam(0x23262c), P);
  const lampCols = new Array(P * 3).fill(null).map(() => new THREE.Color(LAMP_OFF));
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  lampMat.color.multiplyScalar(1.8);   // >1 → signal lamps bloom at night
  const lampMesh = inst(lampGeo, lampMat, P * 3, lampCols);
  for (let j = 0; j < P; j++) {
    const px = poles[j].x, pz = poles[j].z;
    setInst(poleMesh, j, px, 2.7, pz, 0);
    setInst(plateMesh, j, px, 4.6, pz - 0.2, 0);
  }
  function setLamp(j, which, on) {
    _c.setHex(on ? LAMP_ON[which] : LAMP_OFF);
    lampMesh.setColorAt(j * 3 + which, _c);
  }
  function junctionStateAt(t, off) {
    const ph = mod(t + off, LIGHT_CYCLE);
    return ph < 11 ? 'green' : ph < 14 ? 'amber' : 'red';
  }
  for (let j = 0; j < P; j++) {
    junctions[j].st = junctionStateAt(0, junctions[j].off);
    const st = junctions[j].st;
    setLamp(j, 0, st === 'red'); setLamp(j, 1, st === 'amber'); setLamp(j, 2, st === 'green');
  }
  lampMesh.instanceColor.needsUpdate = true;
  group.add(poleMesh, plateMesh, lampMesh);

  function lightsAt(x, z, r = 6) {
    let best = -1, bd = r * r;
    for (let j = 0; j < P; j++) {
      const J = junctions[j], dx = J.x - x, dz = J.z - z, d2 = dx * dx + dz * dz;
      if (d2 < bd) { bd = d2; best = j; }
    }
    return best < 0 ? null : junctions[best].st;
  }
  // ---- vehicle + ped + vendor counts ----
  const TAU = Math.PI * 2;
  // MP12: motorbikes most of the traffic, ~8:1 (800:100). Total 900 keeps
  // the Z10 density band (0.40 veh/km read as empty big roads; 900/958 km).
  const N_SCOOT = opts.scooters ?? 800;
  const N_CAR = opts.cars ?? 100;
  const N_BUS = opts.buses ?? 10;
  const N_CYCLO = opts.cyclos ?? 20;
  const N_PED = opts.peds ?? 150;
  const N_VEND = opts.vendors ?? 20;

  // ---- geometry (local frame: +z forward, +x right, y up, origin on ground) ----
  const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.12, 10); wheelGeo.rotateZ(Math.PI / 2);
  const cyWheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.1, 10); cyWheelGeo.rotateZ(Math.PI / 2);
  const scBodyGeo = mergeGeos([
    new THREE.BoxGeometry(0.44, 0.2, 1.1).translate(0, 0.5, 0),
    new THREE.BoxGeometry(0.3, 0.34, 0.1).translate(0, 0.74, 0.42),
    new THREE.CylinderGeometry(0.03, 0.03, 0.52, 6).rotateZ(Math.PI / 2).translate(0, 0.88, 0.46),
  ]);
  const torsoGeo = new THREE.CapsuleGeometry(0.15, 0.4, 3, 8); torsoGeo.translate(0, 0.95, 0);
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
  const cySeatGeo = new THREE.BoxGeometry(0.66, 0.16, 0.85); cySeatGeo.translate(0, 0.62, -0.1);
  const cyHoodGeo = mergeGeos([
    new THREE.BoxGeometry(0.82, 0.1, 1.2).translate(0, 1.34, 0.25),
    new THREE.BoxGeometry(0.06, 0.55, 1.15).translate(-0.38, 1.05, 0.25),
    new THREE.BoxGeometry(0.06, 0.55, 1.15).translate(0.38, 1.05, 0.25),
  ]);
  const pedBodyGeo = new THREE.CapsuleGeometry(0.15, 0.75, 3, 8); pedBodyGeo.translate(0, 0.62, 0);
  const pedHeadGeo = new THREE.SphereGeometry(0.13, 8, 6); pedHeadGeo.translate(0, 1.28, 0);
  const venBodyGeo = new THREE.CapsuleGeometry(0.17, 0.6, 3, 8); venBodyGeo.translate(0, 0.55, 0);
  const venHatGeo = new THREE.ConeGeometry(0.34, 0.24, 12); venHatGeo.translate(0, 1.32, 0);
  const venPoleGeo = new THREE.CylinderGeometry(0.025, 0.025, 2.0, 6);
  venPoleGeo.rotateZ(Math.PI / 2); venPoleGeo.translate(0, 1.3, 0);
  const venBasketGeo = new THREE.CylinderGeometry(0.24, 0.18, 0.24, 10);

  // ---- instance meshes ----
  const pick = (arr) => arr[(rng() * arr.length) | 0];
  const colArr = (n, fn) => { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = new THREE.Color(fn(i)); return a; };
  // KX41/KY36: muted traffic-shirt palette (copy of 33_crowd.js SHIRT) — KIT.shirt
  // candy pastels (pink/white/cyan) clashed with the street scene in scout shots.
  const SHIRT_MUTE = [0x767c85, 0x5a6a7c, 0x8f7f62, 0x665646, 0x7a8776, 0x9a8f7c,
    0x4a5665, 0x745844, 0x424d3f, 0xa89f8a, 0x363c44, 0x68745a, 0xbdb8aa,
    0x8499a6, 0x5a4e43, 0x77584a];

  // scooter cargo split (fixed counts so instancing is exact)
  const nBox = Math.round(N_SCOOT * 0.14), nBas = Math.round(N_SCOOT * 0.10), nMat = Math.round(N_SCOOT * 0.06);
  let r2Count = 0;
  const r2Flag = new Array(N_SCOOT);
  for (let i = 0; i < N_SCOOT; i++) { r2Flag[i] = rng() < 0.45; if (r2Flag[i]) r2Count++; }

  const scWheels = inst(wheelGeo, lam(0x1a1c20), N_SCOOT * 2);
  const scBody = inst(scBodyGeo, lam(0xffffff), N_SCOOT, colArr(N_SCOOT, () => pick(KIT.scooter)));
  const scTorso = inst(torsoGeo, lam(0xffffff), N_SCOOT + r2Count, colArr(N_SCOOT + r2Count, () => pick(SHIRT_MUTE)));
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
  const carLampGeo = new THREE.BoxGeometry(0.3, 0.1, 0.07);
  const carHeadMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff6dd).multiplyScalar(1.6) });
  const carTailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2211).multiplyScalar(2.0) });
  const carHead = inst(carLampGeo, carHeadMat, N_CAR * 2);
  const carTail = inst(carLampGeo, carTailMat, N_CAR * 2);
  const carSkirt = inst(carSkirtGeo, lam(0x1c1e22), N_CAR);
  const busBody = inst(busBodyGeo, lam(0xffffff), N_BUS, colArr(N_BUS, () => pick([0x2f6ea5, 0x3f9b57, 0xd23c3c, 0xe0a52c])));
  const busWin = inst(busWinGeo, lam(0x27323c), N_BUS);
  const busSkirt = inst(busSkirtGeo, lam(0x1c1e22), N_BUS);
  const cySeat = inst(cySeatGeo, lam(0xffffff), N_CYCLO, colArr(N_CYCLO, () => pick([0xa8322a, 0x2f6e4f, 0x2f6ea5])));
  const cyHood = inst(cyHoodGeo, lam(0xffffff), N_CYCLO, colArr(N_CYCLO, () => pick([KIT.shutter, KIT.roofTile, 0x2f6e4f])));
  const cyWheels = inst(cyWheelGeo, lam(0x1a1c20), N_CYCLO * 2);
  const pedBody = inst(pedBodyGeo, lam(0xffffff), N_PED, colArr(N_PED, () => pick(SHIRT_MUTE)));
  const pedHead = inst(pedHeadGeo, lam(0xffffff), N_PED, colArr(N_PED, () => pick(KIT.rider)));
  const venBody = inst(venBodyGeo, lam(0xffffff), N_VEND, colArr(N_VEND, () => pick(SHIRT_MUTE)));
  const venHat = inst(venHatGeo, lam(0xd9c08a), N_VEND);
  const venPole = inst(venPoleGeo, lam(KIT.trunk), N_VEND);
  const venBasket = inst(venBasketGeo, lam(0xc9a05a), N_VEND * 2);
  const dynMeshes = [scWheels, scBody, scTorso, scHead, cargoBox, cargoBasket, cargoFlower, cargoMatt,
    scLight, carBody, carCabin, carSkirt, carHead, carTail,
    busBody, busWin, busSkirt, cySeat, cyHood, cyWheels, pedBody, pedHead];
  for (const m of dynMeshes) group.add(m);

  // ---- vehicle spawn ----
  const allV = [];
  function spawn(kind, ei) {
    const idx = ei !== undefined ? ei : picker.pick();
    const e = E[idx];
    const base = TUN.veh[kind].v * (0.45 + 0.45 * rng());
    const lt = laneLat(e.w, rng);
    const dr = rng();                            // PQ12: draw kept for oneway edges too (stream stability)
    const v = {
      kind, edge: idx, dir: e.oneway ? 1 : (dr < 0.5 ? 1 : -1), t: rng(), lat: lt, lat0: lt,
      base, cur: base * 0.4, obey: rng() < 0.7, x: 0, z: 0, h: 0,
      cargo: 0, cargoIdx: 0, r2: false, r2Idx: 0,
      st: 0, filt: 0, turn: 0, flt: 0,           // MP12: still-time, filter flag, mid-transition, held gutter lat
      hcd: 0,                                    // PQ12: per-vehicle horn cooldown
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
  for (let i = 0; i < N_BUS; i++) buses.push(spawn('bus'));
  // PQ12: cyclos spawn on the tourist-street pool (fallback: random edge, stub mode)
  for (let i = 0; i < N_CYCLO; i++) {
    const ce = cycloPool.length ? cycloPool[(rng() * cycloPool.length) | 0] : undefined;
    cyclos.push(spawn('cyclo', ce));
  }

  // ---- pedestrians ----
  const peds = [];
  for (let i = 0; i < N_PED; i++) {
    const p0 = ptPool[(rng() * ptPool.length) | 0];
    const t0 = ptPool[(rng() * ptPool.length) | 0];
    peds.push({
      x: p0.x + (rng() - 0.5) * 10, z: p0.z + (rng() - 0.5) * 10,
      tx: t0.x, tz: t0.z, speed: 0.8 + rng() * 0.9, wait: rng() * 2,
      phase: rng() * TAU, h: rng() * TAU,
    });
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
    vendors.push({ x, z });
    const h = rng() * TAU;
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
  // BUG#6 (Long Bien train floating in mid-air): the derived pois.longBien box
  // keeps only x0/x1 plus the MIDPOINT of the bridge's z-extent (build.mjs:620),
  // so the diagonal alignment collapses to a chord up to ~300 m off the real
  // bridge road, and the constant y:7 floats above the deck (y_tau - y_ray = 7).
  // Recover the true endpoints from the road graph: bridge=1 edges touching the
  // box x0/x1, pair chosen by the build.mjs midpoint contract + river span.
  // Then ride the deck surface via city.groundY - the same follower vehicles and
  // peds already use - so y_tau - y_ray = 0 by construction. Legacy edges carry
  // no bridge flag -> the box fallback keeps the straight chord; groundY still
  // lifts the train onto the hand-city's 9 m deck instead of sinking into it.
  function bridgeEnds(box) {
    const roads = city && city.roads;
    if (!roads || !roads.nodes || !roads.edges) return null;
    const cA = [], cB = [];
    for (const e of roads.edges) {
      if (!e.bridge) continue;
      for (const idx of [e.a, e.b]) {
        const n = roads.nodes[idx];
        if (!n) continue;
        if (Math.abs(n.x - box.x0) <= 1.5) cA.push(n.z);
        else if (Math.abs(n.x - box.x1) <= 1.5) cB.push(n.z);
      }
    }
    let best = null;
    for (const z0 of cA) for (const z1 of cB) {
      if (Math.abs((z0 + z1) / 2 - box.z) > 10) continue; // midpoint contract
      if (Math.abs(z0 - z1) < 50) continue;               // must span a river
      if (!best || Math.abs(z0 - z1) > Math.abs(best[0] - best[1])) best = [z0, z1];
    }
    return best ? { x0: box.x0, z0: best[0], x1: box.x1, z1: best[1] } : null;
  }
  const lbFix = bridgeEnds(lb);
  const lbP = lbFix || { x0: lb.x0, z0: lb.z, x1: lb.x1, z1: lb.z };
  const lbY = (city && typeof city.groundY === 'function') ? (x, z) => city.groundY(x, z) : null;
  const trainDefs = [
    { kind: 'longbien', x0: lbP.x0, z0: lbP.z0, x1: lbP.x1, z1: lbP.z1, y: 7, yFn: lbY, period: 50, dur: 16, off: 18 },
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

  // MP12: per-frame edge buckets for follow/filter neighbour scans
  const buckets = new Array(E.length);
  const usedEdges = [];
  let mp12Frame = 0;

  // ---- vehicle motion along road-graph edges ----
  function moveVehicle(v, dt, pp) {
    v.turn = 0;
    if (v.hcd > 0) v.hcd -= dt;                  // PQ12: horn cooldown
    const e = E[v.edge];
    let px = e.ax + e.ux * e.len * v.t, pz = e.az + e.uz * e.len * v.t;
    // MP12 "ride right": world is x=east(+), z=south(+) (00_const.js:2), so the
    // right vector of heading f is (-fz, fx). The old (+uz*latE, -ux*latE) put
    // streams LEFT of travel; flipped so positive v.lat = right side, matching
    // the keep-right convention of grab.js (LANE 1.6) and life.js (thief).
    const latE = -v.lat * v.dir;
    px += e.uz * latE; pz -= e.ux * latE;
    v.x = px; v.z = pz;
    let target = v.base;
    // PQ12: slower traffic inside the Old Quarter (narrow one-way streets, dense
    // crowds, backpacker strip). Cyclos exempt: 6.5 m/s is their design speed.
    if (e.oq && v.kind !== 'cyclo') target *= 0.55;
    let redStop = false;                       // MP12: halted at a red stop line
    // obey lights ~70%: stop at red, creep through amber
    if (v.obey && ((v.dir > 0 && v.t > 0.55) || (v.dir < 0 && v.t < 0.45))) {
      const nd = nodes[v.dir > 0 ? e.b : e.a];
      if (nd.type === 'j') {
        const lst = lightsAt(nd.x, nd.z, 30);
        const dNode = v.dir > 0 ? (1 - v.t) * e.len : v.t * e.len;
        if (lst === 'red') { redStop = dNode < 18; target = redStop ? 0 : target * 0.5; }
        else if (lst === 'amber') target *= 0.35;
      }
    }
    // MP12 follow + filter: queue behind slower vehicles on the same edge and
    // direction; scooters filter to the front of a stopped queue via the gutter.
    const bucket = buckets[v.edge];
    if (bucket && bucket.length > 1) {
      const sgn = v.dir > 0 ? 1 : -1;
      let leader = null, bestGap = 1e9;
      for (const c of bucket) {
        if (c === v || c.dir !== v.dir) continue;
        const gap = (c.t - v.t) * e.len * sgn;
        if (gap > 0.5 && gap < bestGap) { bestGap = gap; leader = c; }
      }
      if (leader) {
        if (v.kind === 'scooter') {
          const fl = leader.lat + 1.5;         // car half 0.85 + scooter 0.35 + margin
          if (leader.cur < 4.5 && bestGap < 26 && fl <= e.w * 0.44) {
            v.flt = Math.max(fl, v.flt);      // hold the gutter line: the leader can switch (overtaking a filtering scooter) and collapse fl back onto it
            v.lat = damp(v.lat, v.flt, 2.5, dt);  // shift to the gutter (right side)
            // gutter lane is clear, so only ease off near the queue tail; far
            // out the scooter keeps its own speed (its red logic still stops it)
            if (bestGap < 12) target = Math.min(target, Math.max(4, leader.cur + 2));
            if (!v.filt) { v.filt = 1; stats.filters++; }
          } else {
            v.filt = 0;
            if (leader.cur < 4 && bestGap < 26) target = Math.min(target, Math.max(0, leader.cur * 0.7)); // narrow: creep
            else if (bestGap > 26) { v.flt = 0; v.lat = damp(v.lat, v.lat0, 0.35, dt); }  // clear of the queue: drift back to lane (holds the gutter line while beside a moving queue)
          }
        } else {
          v.filt = 0;
          if (bestGap < 12) target = Math.min(target, Math.max(leader.cur * 0.92, 0));
          if (bestGap < 4.5) target = 0;
        }
      }
    }
    // slow-down repel so traffic parts around the player
    if (pp) {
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
    // MP12 stuck bound: a full stop over 17 s that is NOT at a red line oozes
    // at 1 m/s — keeps every vehicle under the 20 s spec bound structurally.
    if (v.st > 17 && !redStop) target = Math.max(target, 1.0);
    v.cur = damp(v.cur, target, 2.2, dt);
    if (target === 0 && v.cur < 0.35) v.cur = 0;
    v.st = v.cur < 0.35 ? v.st + dt : 0;
    if (v.st > stats.maxSt) stats.maxSt = v.st;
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
        // PQ12: a one-way edge is enterable only from its a-end (dir +1 flow a->b)
        for (const ei of list) if (ei !== v.edge && !(E[ei].oneway && nodeIdx === E[ei].b)) cand.push(ei);
        // PQ12: cyclos prefer to stay inside the Old Quarter box at junctions
        if (v.kind === 'cyclo' && cand.length > 1) {
          let pref = 0;
          for (const ei of cand) if (E[ei].oq) cand[pref++] = ei;
          if (pref) cand.length = pref;
        }
        if (cand.length) next = picker.pickFrom(cand);
      }
      if (next < 0) {
        // PQ12: a U-turn on a one-way edge would mean wrong-way driving; on a
        // one-way dead-end stub the vehicle relocates to a fresh edge instead.
        if (e2.oneway) {
          const ni2 = picker.pick();
          const ne2 = E[ni2];
          const dr2 = rng();
          v.edge = ni2; v.dir = ne2.oneway ? 1 : (dr2 < 0.5 ? 1 : -1); v.t = rng();
          v.lat = v.lat0 = laneLat(ne2.w, rng);
          v.filt = 0; v.flt = 0; v.turn = 1;
        } else {
          v.dir = -v.dir; v.t = nodeIdx === e2.b ? 1 : 0; v.turn = 1;
        }
        break;
      }
      const ne = E[next];
      v.edge = next;
      v.dir = ne.a === nodeIdx ? 1 : -1;
      const frac = clamp(over / ne.len, 0, 1);
      v.t = v.dir > 0 ? frac : 1 - frac;
      v.lat = v.lat0 = laneLat(ne.w, rng);
      v.filt = 0; v.flt = 0;                   // MP12: fresh lane, stop filtering
      v.turn = 1;                              // MP12: mid-turn frame — skip the keep-right sample (pos still uses the old heading)
    }
  }
  // ---- per-frame instance matrix writes ----
  function writeVehicles() {
    for (let i = 0; i < scooters.length; i++) {
      const v = scooters[i], e = E[v.edge], fd = v.dir > 0 ? 1 : -1;
      const h = v.h = Math.atan2(e.ux * fd, e.uz * fd);
      localOff(v.x, v.z, h, 0, 0, 0.62);
      setInst(scWheels, i * 2, _lo[0], 0.3, _lo[2], h);
      localOff(v.x, v.z, h, 0, 0, -0.62);
      setInst(scWheels, i * 2 + 1, _lo[0], 0.3, _lo[2], h);
      setInst(scBody, i, v.x, 0, v.z, h);
      setInst(scTorso, i, v.x, 0, v.z, h);
      setInst(scHead, i, v.x, 0, v.z, h);
      localOff(v.x, v.z, h, 0, 0, 0.55);
      setInst(scLight, i, _lo[0], 0.74, _lo[2], h);
      if (v.r2) {
        localOff(v.x, v.z, h, 0, 0, -0.35);
        setInst(scTorso, N_SCOOT + v.r2Idx, _lo[0], 0, _lo[2], h);
        setInst(scHead, N_SCOOT + v.r2Idx, _lo[0], 0, _lo[2], h);
      }
      if (v.cargo === 1) {
        localOff(v.x, v.z, h, 0, 0, -0.72);
        setInst(cargoBox, v.cargoIdx, _lo[0], 0.6, _lo[2], h);
      } else if (v.cargo === 2) {
        localOff(v.x, v.z, h, 0, 0, -0.72);
        setInst(cargoBasket, v.cargoIdx, _lo[0], 0.62, _lo[2], h);
        setInst(cargoFlower, v.cargoIdx, _lo[0], 0.62, _lo[2], h);
      } else if (v.cargo === 3) {
        localOff(v.x, v.z, h, 0, 0, -0.78);
        setInst(cargoMatt, v.cargoIdx, _lo[0], 0.72, _lo[2], h);
      }
    }
    for (let i = 0; i < cars.length; i++) {
      const v = cars[i], e = E[v.edge], fd = v.dir > 0 ? 1 : -1;
      v.h = Math.atan2(e.ux * fd, e.uz * fd);
      setInst(carBody, i, v.x, 0, v.z, v.h);
      setInst(carCabin, i, v.x, 0, v.z, v.h);
      setInst(carSkirt, i, v.x, 0, v.z, v.h);
      localOff(v.x, v.z, v.h, -0.55, 0.62, 1.81);
      setInst(carHead, i * 2, _lo[0], _lo[1], _lo[2], v.h);
      localOff(v.x, v.z, v.h, 0.55, 0.62, 1.81);
      setInst(carHead, i * 2 + 1, _lo[0], _lo[1], _lo[2], v.h);
      localOff(v.x, v.z, v.h, -0.6, 0.66, -1.81);
      setInst(carTail, i * 2, _lo[0], _lo[1], _lo[2], v.h);
      localOff(v.x, v.z, v.h, 0.6, 0.66, -1.81);
      setInst(carTail, i * 2 + 1, _lo[0], _lo[1], _lo[2], v.h);
    }
    for (let i = 0; i < buses.length; i++) {
      const v = buses[i], e = E[v.edge], fd = v.dir > 0 ? 1 : -1;
      v.h = Math.atan2(e.ux * fd, e.uz * fd);
      setInst(busBody, i, v.x, 0, v.z, v.h);
      setInst(busWin, i, v.x, 0, v.z, v.h);
      setInst(busSkirt, i, v.x, 0, v.z, v.h);
    }
    for (let i = 0; i < cyclos.length; i++) {
      const v = cyclos[i], e = E[v.edge], fd = v.dir > 0 ? 1 : -1;
      const h = v.h = Math.atan2(e.ux * fd, e.uz * fd);
      setInst(cySeat, i, v.x, 0, v.z, h);
      setInst(cyHood, i, v.x, 0, v.z, h);
      localOff(v.x, v.z, h, 0, 0, 0.72);
      setInst(cyWheels, i * 2, _lo[0], 0.33, _lo[2], h);
      localOff(v.x, v.z, h, 0, 0, -0.62);
      setInst(cyWheels, i * 2 + 1, _lo[0], 0.33, _lo[2], h);
    }
  }

  // ---- state ----
  let simT = 0;
  let honkCd = 1;
  let honkCb = null;
  let vehHitCd = 0;
  const stats = {
    scooters: N_SCOOT, cars: N_CAR, buses: N_BUS, cyclos: N_CYCLO,
    peds: N_PED, vendors: N_VEND, junctions: P, honks: 0,
    filters: 0, maxSt: 0, sideBad: 0, sideN: 0, filtNow: 0,   // MP12 flow stats
  };

  function update(dt, ctx, playerPos) {
    dt = clamp(dt, 0, 0.1);
    if (ctx && typeof ctx.t === 'number') simT = ctx.t; else simT += dt;
    const audio = ctx && ctx.audio;
    const pp = playerPos || (ctx && ctx.playerPos) || null;
    // MP12: rebuild edge buckets once per frame for follow/filter neighbour scans
    for (const ei of usedEdges) buckets[ei].length = 0;
    usedEdges.length = 0;
    for (let i = 0; i < allV.length; i++) {
      const vv = allV[i];
      let b = buckets[vv.edge];
      if (b === undefined) { b = buckets[vv.edge] = []; usedEdges.push(vv.edge); }
      b.push(vv);
    }
    for (let i = 0; i < allV.length; i++) moveVehicle(allV[i], dt, pp);
    // MP12 stats: geometric keep-right check + filter census (every 30 frames,
    // ~24 samples: right vector of heading (sin h, cos h) is (-cos h, sin h))
    if ((mp12Frame++ % 30) === 0) {
      let sideBad = 0, filtNow = 0;
      const step = Math.max(1, (allV.length / 24) | 0);
      for (let i = 0; i < allV.length; i += step) {
        const v = allV[i];
        if (v.filt) filtNow++;
        const e = E[v.edge];
        const fd = v.dir > 0 ? 1 : -1;
        const h = Math.atan2(e.ux * fd, e.uz * fd);
        const lx = e.ax + e.ux * e.len * v.t, lz = e.az + e.uz * e.len * v.t;
        const side = -(v.x - lx) * Math.cos(h) + (v.z - lz) * Math.sin(h);
        if (!v.turn && side < -0.15) sideBad++;
      }
      stats.sideBad += sideBad;
      stats.sideN += Math.min(24, Math.ceil(allV.length / step));
      stats.filtNow = filtNow;
    }
    // --- player vehicle vs traffic stream: hard collision + reaction (gate 1) ---
    // traffic.update runs BEFORE player.update, so bouncing pp.vehicle.state here
    // is consumed by player.update's v.update() the same frame. The traffic stream
    // is lightweight records (not _live bodies), so this never double-counts with
    // collideVehicleBodies; applyImpact throttles the consequence regardless.
    vehHitCd -= dt;
    if (pp && pp.onFoot === false && pp.vehicle && pp.vehicle.state) {
      const pv = pp.vehicle, pvs = pv.state, pr = pv.dims ? pv.dims.r : 0.6;
      for (let i = 0; i < allV.length; i++) {
        const v = allV[i];
        const dx = pvs.x - v.x, dz = pvs.z - v.z;
        const rr = pr + (v.kind === 'bus' ? 1.5 : v.kind === 'car' ? 1.05 : 0.6);
        const d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr) continue;
        let d = Math.sqrt(d2), nx, nz;
        if (d < 1e-4) { nx = 0; nz = -1; d = 1e-4; } else { nx = dx / d; nz = dz / d; }
        pvs.x += nx * (rr - d); pvs.z += nz * (rr - d);   // push the player out
        const vn = pvs.vx * nx + pvs.vz * nz, rel = Math.abs(vn);
        if (vn < 0) {                                     // closing → bounce + slow
          pvs.vx -= nx * vn * 1.4; pvs.vz -= nz * vn * 1.4;
          pvs.vx *= 0.72; pvs.vz *= 0.72;
          pvs.speed = Math.hypot(pvs.vx, pvs.vz);
        }
        if (vehHitCd <= 0) {                              // honk + brake (throttled 0.4 s)
          vehHitCd = 0.4;
          v.cur *= 0.45;                                  // slows / reacts — once per hit:
                                                          // per-frame braking deadlocked the
                                                          // player behind a creeping AI car
          if (audio && audio.horn) audio.horn(v.kind === 'car' ? 'car' : v.kind === 'bus' ? 'bus' : 'scooter');
          if (honkCb) honkCb(v.kind, v.x, v.z);
          stats.honks++;
        }
        applyImpact(ctx, pp, { kind: 'vehicle', speed: rel, x: pvs.x, z: pvs.z });
      }
    }
    writeVehicles();
    // pedestrians: stroll between pre-generated targets, pause at kerbs
    for (let i = 0; i < N_PED; i++) {
      const p = peds[i];
      if (p.down > 0) {                       // knocked down (punched/kicked):
        p.down -= dt;                         // sink below kerb, lie still
        const sy = p.down > 0 ? -0.72 : 0;
        setInst(pedBody, i, p.x, sy, p.z, p.h);
        setInst(pedHead, i, p.x, sy, p.z, p.h);
        continue;
      }
      let moving = false;
      if (p.wait > 0) p.wait -= dt;
      else {
        const dx = p.tx - p.x, dz = p.tz - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.8) {
          p.wait = 0.8 + rng() * 3.2;
          const np = ptPool[(rng() * ptPool.length) | 0];
          p.tx = np.x; p.tz = np.z;
        } else {
          let sp = p.speed * (p.flee > 0 ? 2.6 : 1);   // a punched ped BOLTS
          if (p.flee > 0) p.flee -= dt;
          if (pp && !(p.flee > 0)) { const ax = p.x - pp.x, az = p.z - pp.z; if (ax * ax + az * az < 9) sp *= 0.15; }
          // crossing the rails corridor: hurry across so captures never catch
          // a ped mid-track standing still
          if (Math.abs(p.x - LAYOUT.trainSt.x) < 6 && p.z > -985 && p.z < -695) sp *= 2.5;
          p.x += dx / d * sp * dt; p.z += dz / d * sp * dt;
          p.h = angLerp(p.h, Math.atan2(dx, dz), clamp(dt * 6, 0, 1));
          moving = true;
        }
      }
      const bob = moving ? Math.sin(simT * 7 + p.phase) * 0.03 : 0;
      setInst(pedBody, i, p.x, bob, p.z, p.h);
      setInst(pedHead, i, p.x, bob, p.z, p.h);
    }
    // honks: global throttle, max ~2/s. PQ12: junction-biased — a scooter within
    // 16 m of the junction it is approaching honks (real Old Quarter behaviour);
    // per-vehicle cooldown hcd keeps it from spamming; random ambient honk as
    // fallback when no junction candidate is found in the sample.
    honkCd -= dt;
    if (honkCd <= 0 && rng() < 0.06) {
      honkCd = 0.35 + rng() * 0.45;
      let v = null;
      const stride = Math.max(1, (allV.length / 48) | 0);
      for (let i = (rng() * stride) | 0; i < allV.length; i += stride) {
        const c = allV[i];
        if (c.hcd > 0 || c.kind !== 'scooter' || c.cur <= 3.5) continue;
        const ce = E[c.edge];
        const dNode = c.dir > 0 ? (1 - c.t) * ce.len : c.t * ce.len;
        if (dNode > 16) continue;
        const nd = nodes[c.dir > 0 ? ce.b : ce.a];
        if (!nd || nd.type !== 'j') continue;
        v = c; break;
      }
      if (!v) {
        const r0 = allV[(rng() * allV.length) | 0];
        if (r0 && r0.kind === 'scooter' && r0.cur > 2.5) v = r0;
      }
      if (v) {
        if (audio && audio.horn) audio.horn('scooter');
        if (honkCb) honkCb('scooter', v.x, v.z);
        stats.honks++;
        v.hcd = 2.5 + rng() * 3.5;              // PQ12: this scooter is done honking for a while
      }
    }
    // light state machine
    for (let j = 0; j < P; j++) {
      const J = junctions[j];
      const st = junctionStateAt(simT, J.off);
      if (st !== J.st) {
        J.st = st;
        setLamp(j, 0, st === 'red'); setLamp(j, 1, st === 'amber'); setLamp(j, 2, st === 'green');
        lampMesh.instanceColor.needsUpdate = true;
      }
    }
    // trains
    for (const d of trainDefs) {
      const ph = mod(simT + d.off, d.period);
      if (ph < d.dur) {
        const k = (-TRAIN_LEN + d.travel * (ph / d.dur)) / d.len;
        const tX = d.x0 + (d.x1 - d.x0) * k, tZ = d.z0 + (d.z1 - d.z0) * k;
        const tY = d.yFn ? d.yFn(tX, tZ) : d.y; // BUG#6: ride the deck surface
        d.group.visible = true;
        d.group.position.set(tX, tY, tZ);
        d.group.rotation.y = d.h;
        // player-vs-train: LETHAL (user 2026-12-09 "tàu đâm không chết"). The
        // body spans ~+11 m ahead to ~−27 m behind the head point, so sample
        // it along the heading; r² 6.5 ≈ 2.55 m (half-width 1.45 + player .35).
        if (pp) {
          const sh = Math.sin(d.h), ch2 = Math.cos(d.h);
          const gx = d.group.position.x, gz = d.group.position.z;
          if (Math.abs(pp.y - tY) < 3.4) {
            for (let s = 8; s >= -26; s -= 8.5) {
              const cx2 = gx + sh * s, cz2 = gz + ch2 * s;
              const dx2 = pp.x - cx2, dz2 = pp.z - cz2;
              if (dx2 * dx2 + dz2 * dz2 < 6.5) {
                applyImpact(ctx, pp, { kind: 'train', speed: 40, x: cx2, z: cz2 });
                break;
              }
            }
          }
        }
        if (d.prevPh > ph && audio && audio.bell) audio.bell();
      } else d.group.visible = false;
      d.prevPh = ph;
    }
    for (const m of dynMeshes) m.instanceMatrix.needsUpdate = true;
  }

  // initial placement so the first frame is not a stack at the origin
  for (const v of allV) {
    const e = E[v.edge], latE = -v.lat * v.dir, fd = v.dir > 0 ? 1 : -1;  // MP12: keep right
    v.x = e.ax + e.ux * e.len * v.t + e.uz * latE;
    v.z = e.az + e.uz * e.len * v.t - e.ux * latE;
    v.h = Math.atan2(e.ux * fd, e.uz * fd);
  }
  writeVehicles();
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
    p.flee = 4 + (power || 1);
    return true;
  }

  return {
    group, update, lightsAt, trainState,
    peds, vendors, hitPed,          // melee + shop (2026-12-09 user features)
    honkHook(cb) { honkCb = cb; },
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
          p.flee = 2.5 + (1 - d / R) * 1.5;   // 2.5 s far -> 4 s right next to the horn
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
    dbg: () => allV, // MP11 gate: live vehicle list (read-only test aid)
  };
}