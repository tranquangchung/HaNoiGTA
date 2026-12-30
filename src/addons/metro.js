// metro.js — elevated metro line inspired by Hanoi's Cát Linh – Hà Đông line.
//   O  at a station entrance (on foot): open the ticket menu (8.000₫), digits pick
//      the destination; during the ride O / Esc skips to the arrival.
// A two-track viaduct (deck ~12 m up, so it clears the 7.5 m ring-road flyover)
// runs south from the Ba Đình area and then east along the ring road's south
// sidewalk. Pillars stand only where no road surface is (validated against the
// road graph, the ring road band and existing colliders) and get their own
// colliders. A 4-car train shuttles between the five stations with smooth
// accel/brake and dwell times. Riding = a short cinematic (ctx.freeCam) while
// the sim runs; the player is moved to the destination's street exit.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drawIcon, addSpots } from './mapicons.js';

const SAVE_KEY = 'hanoi36_metro';
const FARE = 8000;
const RAIL_Y = 12.0;          // top of rail
const DECK_W = 10;            // deck width (two tracks)
const TRACK_OFF = 2.1;        // track centre offset from the line centre
const PLAT_OFF = 5.6;         // platform centre offset (inner edge 0.45 m from the car side)
const PLAT_LEN = 80;
// car size matches the recoloured model cars in assets/muon (tau_*.glb, 16.34 m)
const CAR_LEN = 16.34, CAR_GAP = 0.5, CARS = 4;
const VMAX = 16, VMAX_RIDE = 28, ACC = 1.1, DEC = 1.2;
const ACC_E = 2.2, DEC_E = 2.4;          // express: one stop 25–35 s, longest < 75 s
const DWELL = 14, DWELL_END = 20;
const ENTRANCE_R = 10;             // VIEC code140: board shows within 10 m — no need to stand in one narrow spot
const PIER_STEP = 30;
// VIEC code140: procedural car interior (the borrowed toa.glb was dropped).
// Local y, origin = rail top: floor / ceiling / bench seat top / seated eye.
const CAB = { fl: 0.9, ce: 3.15, seat: 1.35, eye: 2.05 };

// route: straight south along x=-632, quarter turn, then east along z=772
// (ring road asphalt ends at z 768, its south sidewalk spans 768.4..772.6)
const ROUTE = { x0: -632, z0: 330, zTurn: 732, r: 40, zRing: 772, xEnd: 630 };
const STATIONS = [
  { vi: 'Cát Linh', en: 'Cat Linh', at: { z: 380 } },
  { vi: 'La Thành', en: 'La Thanh', at: { z: 640 } },
  { vi: 'Thái Hà', en: 'Thai Ha', at: { x: -330 } },
  { vi: 'Láng', en: 'Lang', at: { x: 110 } },
  { vi: 'Thượng Đình', en: 'Thuong Dinh', at: { x: 585 } },
];
// decorative flyover ramps of the ring road (20_city.js ringRoad) — no pillars on them
const RAMPS = [
  [[-200, 760], [-172, 776], [-134, 790], [-94, 792], [-58, 780], [-40, 760]],
  [[940, 760], [958, 742], [992, 728], [1032, 726], [1070, 738], [1100, 760]],
];

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
  let t = ((px - ax) * dx + (pz - az) * dz) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

export function create(ctx) {
  const THREE = ctx.THREE, gs = ctx.state, city = ctx.city;
  if (!city) return null;

  // ---------------- path (1 m samples) ----------------
  const PX = [], PZ = [], PH = [];      // x, z, heading (forward = (sin h, cos h))
  {
    const R = ROUTE;
    for (let z = R.z0; z < R.zTurn; z += 1) { PX.push(R.x0); PZ.push(z); PH.push(0); }
    const cx = R.x0 + R.r, cz = R.zTurn, arc = Math.PI / 2 * R.r;
    for (let d = 0; d < arc; d += 1) {
      const a = d / R.r;
      PX.push(cx - R.r * Math.cos(a)); PZ.push(cz + R.r * Math.sin(a)); PH.push(a);
    }
    for (let x = R.x0 + R.r; x <= R.xEnd; x += 1) { PX.push(x); PZ.push(R.zRing); PH.push(Math.PI / 2); }
  }
  const LEN = PX.length - 1;
  function at(s, off) {                 // position on the line (+ lateral offset); fresh object
    const _p = { x: 0, z: 0, h: 0 };
    s = s < 0 ? 0 : s > LEN ? LEN : s;
    const i = Math.min(LEN - 1, Math.floor(s)), f = s - i;
    let h0 = PH[i], h1 = PH[i + 1];
    _p.h = h0 + (h1 - h0) * f;
    _p.x = PX[i] + (PX[i + 1] - PX[i]) * f;
    _p.z = PZ[i] + (PZ[i + 1] - PZ[i]) * f;
    if (off) { _p.x += Math.cos(_p.h) * off; _p.z -= Math.sin(_p.h) * off; }
    return _p;
  }
  function sOf(stn) {                   // arc length of a station anchor
    let best = 0, bd = Infinity;
    for (let i = 0; i <= LEN; i++) {
      const d = stn.at.z != null ? (PX[i] === ROUTE.x0 ? Math.abs(PZ[i] - stn.at.z) : Infinity)
        : (PZ[i] === ROUTE.zRing ? Math.abs(PX[i] - stn.at.x) : Infinity);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  const stations = STATIONS.map((d, i) => ({ i, vi: d.vi, en: d.en, s: sOf(d) }));
  const STATIONS_S = stations.map((st) => st.s);

  // ---------------- ground clearance checks ----------------
  const roads = city.roads;
  function onRoad(x, z, margin) {
    if (Math.abs(z - 760) < 8 + margin && x > -625 && x < 1105) return true;    // ring road asphalt (half-width 8)
    if (roads) for (const e of roads.edges) {
      if (e.y) continue;                                                       // elevated decks
      const a = roads.nodes[e.a], b = roads.nodes[e.b];
      if (segDist(x, z, a.x, a.z, b.x, b.z) < e.w / 2 + 2.4 + margin) return true;
    }
    for (const r of RAMPS) for (let k = 0; k < r.length - 1; k++)
      if (segDist(x, z, r[k][0], r[k][1], r[k + 1][0], r[k + 1][1]) < 3.2 + margin) return true;
    return false;
  }
  function blocked(x, z, r) {
    if (city.waterAt && city.waterAt(x, z)) return true;
    if (city.colliders) for (const c of city.colliders.query(x, z, r)) if (c.miny < 3) return true;
    return false;
  }

  // ---------------- materials (shared) ----------------
  const M = {
    concrete: new THREE.MeshStandardMaterial({ color: 0xc9c5bc, roughness: 0.85 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x5c636b, roughness: 0.5, metalness: 0.6 }),
    rail: new THREE.MeshStandardMaterial({ color: 0x8d9298, roughness: 0.35, metalness: 0.8 }),
    sleeper: new THREE.MeshStandardMaterial({ color: 0x6f6a62, roughness: 0.9 }),
    roof: new THREE.MeshStandardMaterial({ color: 0xe8ecef, roughness: 0.4, metalness: 0.3 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x5f8fb0, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.75 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xfff0c8, emissiveIntensity: 0.2 }),
    entrance: new THREE.MeshStandardMaterial({ color: 0x1fa463, emissive: 0x29d17f, emissiveIntensity: 0.6 }),
    body: new THREE.MeshStandardMaterial({ color: 0xf2f4f5, roughness: 0.35, metalness: 0.25 }),
    stripe: new THREE.MeshStandardMaterial({ color: 0x18a058, roughness: 0.4 }),
    win: new THREE.MeshStandardMaterial({ color: 0x1c2833, roughness: 0.1, metalness: 0.5, emissive: 0xffe2a8, emissiveIntensity: 0 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.7 }),
    head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 0.4 }),
  };
  const group = new THREE.Group();
  group.name = 'metro';
  const owned = [];                     // geometries/materials/textures to dispose
  const meshes = {};
  function addMerged(name, geos, mat, opts) {
    if (!geos.length) return;
    const g = mergeGeometries(geos, false);
    for (const x of geos) x.dispose();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = !(opts && opts.noCast); m.receiveShadow = true;
    if (opts && opts.noCast) m.userData.noCast = true;
    group.add(m); owned.push(g); meshes[name] = m;
    return m;
  }
  // oriented box: w across, h tall, l along heading, centred at (x, y, z)
  function obox(w, h, l, x, y, z, head) {
    const g = new THREE.BoxGeometry(w, h, l);
    g.rotateY(head); g.translate(x, y, z);
    return g;
  }

  // ---------------- viaduct: deck, parapets, rails (merged), sleepers (instanced) ----------------
  const concreteG = [], steelG = [], railG = [], roofG = [], glassG = [], lampG = [], entG = [];
  const SEG = 4;
  for (let s = 0; s < LEN; s += SEG) {
    const l = Math.min(SEG, LEN - s), m = at(s + l / 2);
    const x = m.x, z = m.z, h = m.h;
    concreteG.push(obox(DECK_W, 1.0, l + 0.15, x, RAIL_Y - 0.75, z, h));                  // deck slab
    concreteG.push(obox(5.0, 0.9, l + 0.15, x, RAIL_Y - 1.65, z, h));                     // box girder belly
    const inStation = STATIONS_S.some((ss) => Math.abs(s + l / 2 - ss) < PLAT_LEN / 2 + 1);
    if (!inStation) for (const sd of [-1, 1]) {
      const q = at(s + l / 2, sd * (DECK_W / 2 - 0.15));
      concreteG.push(obox(0.3, 1.1, l + 0.15, q.x, RAIL_Y + 0.2, q.z, h));                // parapet
    }
    for (const t of [-TRACK_OFF, TRACK_OFF]) for (const rr of [-0.72, 0.72]) {
      const q = at(s + l / 2, t + rr);
      railG.push(obox(0.12, 0.16, l + 0.1, q.x, RAIL_Y - 0.08, q.z, h));
    }
  }
  // sleepers: one InstancedMesh for both tracks
  const SLP = 1.5, nSlp = Math.floor(LEN / SLP) * 2;
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 0.14, 0.32), M.sleeper, nSlp);
  owned.push(sleepers.geometry);
  {
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    let k = 0;
    for (let s = 0.75; s < LEN && k < nSlp; s += SLP) for (const t of [-TRACK_OFF, TRACK_OFF]) {
      const p = at(s, t);
      e.set(0, p.h, 0); q.setFromEuler(e); v.set(p.x, RAIL_Y - 0.2, p.z);
      mtx.compose(v, q, one); sleepers.setMatrixAt(k++, mtx);
    }
    sleepers.count = k;
    sleepers.instanceMatrix.needsUpdate = true;
  }
  sleepers.receiveShadow = true; sleepers.userData.noCast = true; sleepers.name = 'sleepers'; sleepers.userData.thin = { k: 420 };
  group.add(sleepers);

  // ---------------- pillars: validated positions, instanced ----------------
  const pillars = [];
  {
    const tryAt = (s) => {
      for (const d of [0, 3, -3, 6, -6, 9, -9, 12, -12]) {
        const ss = s + d;
        if (ss < 2 || ss > LEN - 2) continue;
        const p = at(ss);
        if (!onRoad(p.x, p.z, 1.0) && !blocked(p.x, p.z, 1.3)) return { s: ss, x: p.x, z: p.z, h: p.h };
      }
      return null;
    };
    for (let s = 4; s <= LEN - 4; s += PIER_STEP) { const p = tryAt(s); if (p) pillars.push(p); }
    const end = tryAt(LEN - 4); if (end && end.s - pillars[pillars.length - 1].s > 8) pillars.push(end);
  }
  const PH_ = RAIL_Y - 2.1;
  const pillarMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.85, 1.0, PH_, 10), M.concrete, pillars.length);
  const capMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(6.4, 1.1, 2.2), M.concrete, pillars.length);
  owned.push(pillarMesh.geometry, capMesh.geometry);
  {
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    pillars.forEach((p, i) => {
      e.set(0, p.h, 0); q.setFromEuler(e);
      v.set(p.x, PH_ / 2, p.z); mtx.compose(v, q, one); pillarMesh.setMatrixAt(i, mtx);
      v.set(p.x, PH_ - 0.2, p.z); mtx.compose(v, q, one); capMesh.setMatrixAt(i, mtx);
      if (city.colliders) p.col = city.colliders.add([p.x - 1.0, 0, p.z - 1.0], [p.x + 1.0, PH_, p.z + 1.0], 'cột đường ray');
    });
    pillarMesh.instanceMatrix.needsUpdate = true; capMesh.instanceMatrix.needsUpdate = true;
  }
  group.add(pillarMesh, capMesh);
  let maxSpan = 0;
  for (let i = 1; i < pillars.length; i++) maxSpan = Math.max(maxSpan, pillars[i].s - pillars[i - 1].s);

  // ---------------- stations ----------------
  // name boards share one canvas atlas (one material for all stations)
  const atlas = document.createElement('canvas');
  atlas.width = 512; atlas.height = 64 * STATIONS.length;
  {
    const g = atlas.getContext('2d');
    STATIONS.forEach((d, i) => {
      g.fillStyle = '#0d6e3f'; g.fillRect(0, i * 64, 512, 64);
      g.fillStyle = '#ffffff'; g.fillRect(8, i * 64 + 8, 48, 48);
      g.fillStyle = '#0d6e3f'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('M', 32, i * 64 + 34);
      g.fillStyle = '#ffffff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'left';
      g.fillText('Ga ' + d.vi, 70, i * 64 + 34);
    });
  }
  const atlasTex = new THREE.CanvasTexture(atlas);
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  M.board = new THREE.MeshStandardMaterial({ map: atlasTex, emissive: 0xffffff, emissiveMap: atlasTex, emissiveIntensity: 0.25, roughness: 0.6 });
  owned.push(atlasTex);
  const boardG = [];
  function nameBoard(stIdx, x, y, z, head) {
    const g = new THREE.PlaneGeometry(6, 0.75);
    const uv = g.attributes.uv, v0 = 1 - (stIdx + 1) / STATIONS.length, v1 = 1 - stIdx / STATIONS.length;
    for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) > 0.5 ? v1 : v0);
    g.rotateY(head); g.translate(x, y, z);
    boardG.push(g);
  }

  for (const st of stations) {
    const c = at(st.s), h = c.h;
    // pick the side away from the road for the stair/elevator tower
    let side = 1;
    {
      const a = at(st.s, 12), ax = a.x, az = a.z, b = at(st.s, -12);
      side = onRoad(ax, az, 0) && !onRoad(b.x, b.z, 0) ? -1 : 1;
      if (onRoad(ax, az, 0) === onRoad(b.x, b.z, 0)) {
        const ra = roads ? roads.nearest(ax, az) : null;
        const da = ra && ra.node ? Math.hypot(ra.node.x - ax, ra.node.z - az) : 0;
        const rb = roads ? roads.nearest(b.x, b.z) : null;
        const db = rb && rb.node ? Math.hypot(rb.node.x - b.x, rb.node.z - b.z) : 0;
        side = da >= db ? 1 : -1;
      }
    }
    st.side = side;
    // tower + entrance spot along the platform: first one clear of roads/colliders
    let so = 14;
    for (const cand of [14, 24, 4, 32, -6, -16, -26]) {
      const t = at(st.s + cand, side * (PLAT_OFF + 7.5)), en = at(st.s + cand, side * (PLAT_OFF + 13));
      const ex = at(st.s + cand, side * (PLAT_OFF + 16.5));
      if (!onRoad(t.x, t.z, 0.5) && !blocked(t.x, t.z, 4.2) && !onRoad(en.x, en.z, -1) && !blocked(en.x, en.z, 2.2) && !blocked(ex.x, ex.z, 1)) { so = cand; break; }
    }
    st.so = so;
    // platforms (both sides), canopy, posts, lamps, boards
    for (const sd of [-1, 1]) {
      const p = at(st.s, sd * PLAT_OFF);
      concreteG.push(obox(3.2, 2.0, PLAT_LEN, p.x, RAIL_Y - 0.1, p.z, h));
      const e = at(st.s, sd * (PLAT_OFF + 1.5));
      concreteG.push(obox(0.25, 1.1, PLAT_LEN, e.x, RAIL_Y + 1.45, e.z, h));            // platform rail wall
      const sc = at(st.s, sd * (PLAT_OFF - 1.45));
      lampG.push(obox(0.12, 0.05, PLAT_LEN - 4, sc.x, RAIL_Y + 0.92, sc.z, h));          // yellow edge strip
      for (let k = -30; k <= 30; k += 15) {
        const pp = at(st.s + k, sd * (PLAT_OFF + 1.2));
        steelG.push(obox(0.3, 4.4, 0.3, pp.x, RAIL_Y + 3.1, pp.z, h));
      }
      const bp = at(st.s + 12, sd * (PLAT_OFF + 1.25));
      nameBoard(st.i, bp.x, RAIL_Y + 3.2, bp.z, h + (sd > 0 ? -Math.PI / 2 : Math.PI / 2));
      const bp2 = at(st.s - 12, sd * (PLAT_OFF + 1.25));
      nameBoard(st.i, bp2.x, RAIL_Y + 3.2, bp2.z, h + (sd > 0 ? -Math.PI / 2 : Math.PI / 2));
    }
    roofG.push(obox(DECK_W + 8, 0.35, PLAT_LEN - 6, c.x, RAIL_Y + 5.4, c.z, h));
    for (const sd of [-1, 1]) {
      const lp = at(st.s, sd * PLAT_OFF);
      lampG.push(obox(0.3, 0.08, PLAT_LEN - 10, lp.x, RAIL_Y + 5.18, lp.z, h));
    }
    // stair + elevator tower at street level, skybridge to the platform
    const tw = at(st.s + so, side * (PLAT_OFF + 7.5));
    st.tower = { x: tw.x, z: tw.z };
    concreteG.push(obox(6, RAIL_Y + 1.0, 6, tw.x, (RAIL_Y + 1.0) / 2, tw.z, h));
    glassG.push(obox(6.2, RAIL_Y - 2, 6.2, tw.x, (RAIL_Y - 2) / 2 + 1.5, tw.z, h));
    roofG.push(obox(7, 0.4, 7, tw.x, RAIL_Y + 1.2, tw.z, h));
    const br = at(st.s + so, side * (PLAT_OFF + 3.2));
    concreteG.push(obox(3.4, 0.5, 3.0, br.x, RAIL_Y + 0.65, br.z, h));
    roofG.push(obox(3.4, 0.2, 3.0, br.x, RAIL_Y + 3.4, br.z, h));
    glassG.push(obox(3.2, 2.6, 2.9, br.x, RAIL_Y + 2.1, br.z, h));
    if (city.colliders) {
      const hw = 3.5;
      st.col = city.colliders.add([tw.x - hw, 0, tw.z - hw], [tw.x + hw, RAIL_Y + 1, tw.z + hw], 'cầu thang ga');
    }
    // street entrance in front of the tower (further out from the line)
    const en = at(st.s + so, side * (PLAT_OFF + 13));
    st.ex = en.x; st.ez = en.z;
    const out = at(st.s + so, side * (PLAT_OFF + 16.5));
    st.exitX = out.x; st.exitZ = out.z; st.exitH = Math.atan2(out.x - en.x, out.z - en.z);
    // VIEC code140: the station kiosk sits 8 m along the line beside the entrance
    // (not ON it) so the door, the menu cam and the arrival exit all stay clear.
    let kc = at(st.s + so + 8, side * (PLAT_OFF + 13));
    if (onRoad(kc.x, kc.z, 2)) {
      const kb = at(st.s + so - 8, side * (PLAT_OFF + 13));
      if (!onRoad(kb.x, kb.z, 2)) kc = kb;
    }
    st.kx = kc.x; st.kz = kc.z;
    // VIEC round 2: bỏ vòng tròn dưới lối vào ga — cột thép + hộp đèn trên cao đủ chỉ lối
    const py = at(st.s + so + 3.2, side * (PLAT_OFF + 13));
    steelG.push(obox(0.18, 3.2, 0.18, py.x, 1.6, py.z, h));
    entG.push(obox(0.9, 0.9, 0.9, py.x, 3.6, py.z, h));
  }
  addMerged('concrete', concreteG, M.concrete);
  addMerged('steel', steelG, M.steel);
  addMerged('rail', railG, M.rail, { noCast: true });
  addMerged('roof', roofG, M.roof);
  addMerged('glass', glassG, M.glass, { noCast: true });
  addMerged('lamp', lampG, M.lamp, { noCast: true });
  addMerged('entrance', entG, M.entrance, { noCast: true });
  addMerged('board', boardG, M.board, { noCast: true });
  // parapet lamps every 30 m (instanced, emissive at night)
  const nLamp = Math.floor(LEN / 30);
  const lampPosts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.25, 0.6), M.head, nLamp * 2);
  owned.push(lampPosts.geometry);
  {
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    let k = 0;
    for (let i = 0; i < nLamp; i++) for (const sd of [-1, 1]) {
      const p = at(15 + i * 30, sd * (DECK_W / 2 - 0.15));
      e.set(0, p.h, 0); q.setFromEuler(e); v.set(p.x, RAIL_Y + 0.85, p.z);
      mtx.compose(v, q, one); lampPosts.setMatrixAt(k++, mtx);
    }
    lampPosts.instanceMatrix.needsUpdate = true;
  }
  lampPosts.userData.noCast = true;
  group.add(lampPosts);

  // ---------------- train: 5 instanced parts x 4 cars ----------------
  const carParts = {
    body: [obox(2.9, 2.6, CAR_LEN, 0, 2.05, 0, 0)],
    // code140: side/end panels only — a solid ring would cap the cab interior
    // (its top/bottom faces read as fake floor/ceiling from the ride camera)
    // dark window band = one-sided planes (outward normal): dark skin outside,
    // culled from the ride camera so the street stays visible through the glass
    win: [new THREE.PlaneGeometry(CAR_LEN - 1.6, 0.95).rotateY(Math.PI / 2).translate(1.48, 2.55, 0),
      new THREE.PlaneGeometry(CAR_LEN - 1.6, 0.95).rotateY(-Math.PI / 2).translate(-1.48, 2.55, 0)],
    stripe: [obox(0.06, 0.28, CAR_LEN + 0.04, 1.46, 1.45, 0, 0), obox(0.06, 0.28, CAR_LEN + 0.04, -1.46, 1.45, 0, 0),
      obox(2.97, 0.28, 0.06, 0, 1.45, CAR_LEN / 2 + 0.02, 0), obox(2.97, 0.28, 0.06, 0, 1.45, -CAR_LEN / 2 - 0.02, 0),
      obox(0.06, 0.12, CAR_LEN + 0.04, 1.46, 3.15, 0, 0), obox(0.06, 0.12, CAR_LEN + 0.04, -1.46, 3.15, 0, 0),
      obox(2.97, 0.12, 0.06, 0, 3.15, CAR_LEN / 2 + 0.02, 0), obox(2.97, 0.12, 0.06, 0, 3.15, -CAR_LEN / 2 - 0.02, 0)],
    dark: [obox(2.5, 0.35, CAR_LEN - 1, 0, 3.5, 0, 0), obox(2.2, 0.55, 3.2, 0, 0.55, CAR_LEN / 2 - 3, 0), obox(2.2, 0.55, 3.2, 0, 0.55, -CAR_LEN / 2 + 3, 0)],
    head: [obox(0.35, 0.2, 0.08, -0.95, 1.1, CAR_LEN / 2 + 0.03, 0), obox(0.35, 0.2, 0.08, 0.95, 1.1, CAR_LEN / 2 + 0.03, 0),
      obox(0.35, 0.2, 0.08, -0.95, 1.1, -CAR_LEN / 2 - 0.03, 0), obox(0.35, 0.2, 0.08, 0.95, 1.1, -CAR_LEN / 2 - 0.03, 0)],
  };
  const trainMeshes = [];
  const trainByKey = {};                 // 'body' -> InstancedMesh, for metro_dep fallback swap
  for (const k in carParts) {
    const g = mergeGeometries(carParts[k], false);
    for (const x of carParts[k]) x.dispose();
    const im = new THREE.InstancedMesh(g, M[k], CARS);
    im.frustumCulled = false;            // instances move along a 1.7 km line
    if (k === 'head' || k === 'win') im.userData.noCast = true;
    owned.push(g); trainMeshes.push(im); group.add(im);
    trainByKey[k] = im;
  }

  // ---------------- VIEC code140: procedural car interior (3 instanced draws) ----------------
  // The borrowed toa.glb is gone, so the car body is built here from plain boxes:
  // grey floor, ivory walls + green band, big side windows, ceiling light strips,
  // blue benches, yellow handrails, sliding doors, next-station board. Vertex
  // colours + one emissive canvas (lights / sign) keep it to 3 draw calls, ~660
  // triangles per car. FrontSide culling hides the shell from the ride camera,
  // so the interior reads straight through the window openings.
  const vcol = (g, hex) => {
    const c = new THREE.Color(hex), n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const uvr = (g, u0, v0, u1, v1) => {          // remap every uv into one canvas region
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    return g;
  };
  const IV = 0xe8e2d4, GRN = 0x0d6e3f;
  const cabG = [];
  {
    const B = (w, h, l, x, y, z, col) => cabG.push(vcol(new THREE.BoxGeometry(w, h, l).translate(x, y, z), col));
    B(2.76, 0.10, 16.2, 0, 0.85, 0, 0x8f8f8c);                       // floor
    B(2.76, 0.10, 16.2, 0, 3.20, 0, 0xd8d4ca);                       // ceiling
    for (const sz of [-1, 1]) {                                      // end walls w/ window band 1.9..2.9
      B(2.76, 1.00, 0.08, 0, 1.40, sz * 8.11, IV);
      B(2.76, 0.25, 0.08, 0, 3.025, sz * 8.11, IV);
      B(0.28, 1.00, 0.08, -1.24, 2.40, sz * 8.11, IV);
      B(0.28, 1.00, 0.08, 1.24, 2.40, sz * 8.11, IV);
    }
    for (const sx of [-1, 1]) {                                      // side walls: window gap 1.80..2.60
      B(0.08, 0.70, 16.2, sx * 1.38, 1.25, 0, IV);
      B(0.08, 0.20, 16.2, sx * 1.38, 1.70, 0, GRN);
      B(0.08, 0.55, 16.2, sx * 1.38, 2.875, 0, IV);
      for (const z of [-6.72, -3.36, 0, 3.36, 6.72]) B(0.08, 0.80, 0.55, sx * 1.38, 2.20, z, IV);
      for (const sz of [-1, 1]) for (const dz of [-0.30, 0.30]) {    // sliding-door leaves + windows
        B(0.06, 1.85, 0.58, sx * 1.34, 1.825, sz * 7.5 + dz, 0xcfd4d8);
        B(0.03, 0.55, 0.42, sx * 1.30, 2.30, sz * 7.5 + dz, 0x2a3a44);
      }
      B(0.55, 0.10, 13.0, sx * 1.05, 1.30, 0, 0x2f6ea6);       // bench seat (top = CAB.seat)
      B(0.08, 0.55, 13.0, sx * 1.30, 1.625, 0, 0x27598a);      // bench back (top 1.90, below seated eye)
      for (const sz of [-1, 1]) B(0.06, 2.10, 0.06, sx * 0.75, 1.95, sz * 6.6, 0xd8b021);
      B(0.05, 0.05, 13.2, sx * 0.75, 3.00, 0, 0xd8b021);             // hand rail
    }
  }
  const cabGlassG = [];
  for (const sx of [-1, 1]) cabGlassG.push(new THREE.PlaneGeometry(13.4, 0.80).rotateY(sx * Math.PI / 2).translate(sx * 1.36, 2.20, 0));
  for (const sz of [-1, 1]) cabGlassG.push(new THREE.PlaneGeometry(2.2, 1.0).translate(0, 2.40, sz * 8.06));
  const trimCv = document.createElement('canvas');
  trimCv.width = trimCv.height = 256;
  const trimTex = new THREE.CanvasTexture(trimCv);
  trimTex.colorSpace = THREE.SRGBColorSpace;
  let trimTxt = 'GA ' + stations[0].vi;
  function drawTrim(t) {
    if (t) trimTxt = t;
    const g = trimCv.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 128);             // top half: ceiling light strips
    g.fillStyle = '#0d6e3f'; g.fillRect(0, 128, 256, 128);           // bottom half: next-station board
    g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(9, 137, 238, 110);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    // code145: shrink the font until the whole name fits the 238px panel —
    // long names ("GA THƯỢNG ĐÌNH") used to be clipped at the canvas edges
    const maxW = 224;
    let fs = 44;
    g.font = 'bold ' + fs + 'px sans-serif';
    const tw = g.measureText(trimTxt).width;
    if (tw > maxW) { fs = Math.max(15, Math.floor(fs * maxW / tw)); g.font = 'bold ' + fs + 'px sans-serif'; }
    g.fillText(trimTxt, 128, 194);
    trimTex.needsUpdate = true;
  }
  drawTrim();
  owned.push(trimTex);
  const trimG = [];
  for (const sx of [-1, 1]) trimG.push(uvr(new THREE.BoxGeometry(0.22, 0.05, 14.5).translate(sx * 0.55, 3.125, 0), 0.02, 0.56, 0.98, 0.94));
  trimG.push(uvr(new THREE.PlaneGeometry(2.0, 0.5).rotateY(Math.PI).translate(0, 2.55, 8.02), 0.02, 0.06, 0.98, 0.44));
  // DoubleSide: instanced cab boxes get culled as backfaces from the seated cam
  // under FrontSide; boxes are closed solids so double-sided is safe outside too
  M.cab = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05, side: THREE.DoubleSide });
  M.cabglass = new THREE.MeshStandardMaterial({ color: 0xbfd8e2, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
  M.cabtrim = new THREE.MeshStandardMaterial({ map: trimTex, emissive: 0xffffff, emissiveMap: trimTex, emissiveIntensity: 0.35, roughness: 0.5 });
  for (const [geos, mat, nm] of [[cabG, M.cab, 'cab'], [cabGlassG, M.cabglass, 'cabglass'], [trimG, M.cabtrim, 'cabtrim']]) {
    const g = mergeGeometries(geos, false);
    for (const x of geos) x.dispose();
    const im = new THREE.InstancedMesh(g, mat, CARS);
    im.frustumCulled = false; im.name = nm; im.userData.noCast = true;
    owned.push(g); group.add(im); trainMeshes.push(im);
  }
  ctx.scene.add(group);

  // ---------------- train state machine ----------------
  const train = { s: stations[0].s, v: 0, dir: 1, mode: 'dwell', t: 6, at: 0, target: 1, off: TRACK_OFF, express: false };
  const stopLog = [];                    // [station index, sim time] of every stop
  let simT = 0;
  function departFrom(idx) {
    let n = idx + train.dir;
    if (n < 0 || n >= stations.length) { train.dir = -train.dir; n = idx + train.dir; }
    train.target = n; train.mode = 'run'; train.express = false;
    train.off = train.dir > 0 ? TRACK_OFF : -TRACK_OFF;      // keep right: track per direction
  }
  function arrive(idx) {
    train.s = stations[idx].s; train.v = 0; train.at = idx; train.mode = 'dwell';
    train.t = (idx === 0 || idx === stations.length - 1) ? DWELL_END : DWELL;
    stopLog.push([idx, Math.round(simT * 10) / 10]);
    if (stopLog.length > 60) stopLog.shift();
    if (ride && ride.to === idx && ride.phase === 'run') finishRide();
  }
  function stepTrain(h) {
    if (train.mode === 'dwell') {
      train.t -= h;
      if (train.t <= 0) {
        if (ride && ride.phase === 'board') {
          train.dir = ride.to > ride.from ? 1 : -1;
          train.target = ride.to; train.mode = 'run'; train.express = true; ride.phase = 'run';
          train.off = train.dir > 0 ? TRACK_OFF : -TRACK_OFF;
        } else departFrom(train.at);
      }
      return;
    }
    const tgt = stations[train.target].s;
    const d = (tgt - train.s) * train.dir;
    if (d <= 0.02) { arrive(train.target); return; }
    const acc = train.express ? ACC_E : ACC, dec = train.express ? DEC_E : DEC;
    const vmax = train.express ? VMAX_RIDE : VMAX;
    const vb = Math.sqrt(2 * dec * Math.max(0, d - 0.01));
    train.v = Math.min(vmax, train.v + acc * h, vb);
    if (train.v < 0.4 && d > 0.05) train.v = Math.min(0.4, vb + 0.4);       // creep into the stop
    train.s += train.dir * Math.min(train.v * h, d);
  }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
  const carXf = [];                      // per-car {x, z, h} — shared with metro_dep
  for (let c = 0; c < CARS; c++) carXf.push({ x: 0, z: 0, h: 0 });
  let dep = null;                        // metro_dep.js (optional model dressing)
  function placeTrain() {
    for (let c = 0; c < CARS; c++) {
      const cs = train.s + train.dir * ((CARS - 1) / 2 - c) * (CAR_LEN + CAR_GAP);
      const p = at(cs, train.off);
      carXf[c].x = p.x; carXf[c].z = p.z;
      carXf[c].h = p.h + (train.dir < 0 ? Math.PI : 0);
      _e.set(0, carXf[c].h, 0); _q.setFromEuler(_e);
      _v.set(p.x, RAIL_Y, p.z); _m.compose(_v, _q, _one);
      for (const im of trainMeshes) im.setMatrixAt(c, _m);
    }
    for (const im of trainMeshes) im.instanceMatrix.needsUpdate = true;
  }
  placeTrain();

  // ---------------- save ----------------
  const save = { rides: 0, first: false };
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s) { save.rides = s.rides | 0; save.first = !!s.first; } } catch { /* fresh */ }
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private */ } };

  // ---------------- UI: prompt, ticket menu, ride banner ----------------
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';
  const css = document.createElement('style');
  css.textContent = '#mt-prompt,#mt-menu,#mt-ride{position:fixed;left:50%;transform:translateX(-50%);z-index:55;display:none;' +
    'font:600 13px/1.4 system-ui,sans-serif;color:#fff;background:rgba(8,40,26,.86);border:1px solid #29d17f;border-radius:12px;' +
    'box-shadow:0 6px 24px rgba(0,0,0,.45);text-shadow:0 1px 2px #000}' +
    '#mt-prompt{bottom:96px;padding:8px 16px;pointer-events:none}' +
    // code145: ride banner moved from top:14px (it covered the "? Hướng dẫn"
    // button in .sh-tr at 1280x800 and 900x560) to the clear bottom centre
    '#mt-ride{bottom:14px;padding:7px 16px;pointer-events:none}' +
    // VIEC code130: the ticket board is BIG (22 px title, 18 px rows, 440 px wide)
    '#mt-menu{bottom:96px;padding:18px 22px;min-width:440px}' +
    '#mt-menu .t{font-size:22px;font-weight:800;margin-bottom:10px}#mt-menu .o{padding:9px 12px;border-radius:10px;cursor:pointer;display:flex;justify-content:space-between;gap:16px;font-size:18px}' +
    '#mt-menu .o:hover{background:rgba(41,209,127,.25)}#mt-menu .o.sel{background:rgba(41,209,127,.38);outline:2px solid #29d17f}' +
    '#mt-menu .o.x{opacity:.4;cursor:default}#mt-menu .h{font-size:15px;opacity:.85;margin-top:10px}' +
    // METRO text badge (the 🚇 emoji rendered as a square box on some systems)
    '#mt-menu .bdg{display:inline-block;background:#29d17f;color:#05301c;font-weight:800;font-size:11px;' +
    'letter-spacing:1px;border-radius:6px;padding:2px 7px;margin-right:8px}' +
    // ride subtitles: station announcements + passenger chatter
    '#mt-sub{position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:56;display:none;' +
    'max-width:min(640px,86vw);padding:8px 18px;border-radius:12px;pointer-events:none;' +
    'font:600 15px/1.45 system-ui,sans-serif;color:#fff;background:rgba(8,10,14,.78);' +
    'border:1px solid rgba(255,255,255,.25);text-shadow:0 1px 2px #000;text-align:center}';
  document.head.appendChild(css);
  const mk = (id) => { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); return d; };
  const elPrompt = mk('mt-prompt'), elMenu = mk('mt-menu'), elRide = mk('mt-ride'), elSub = mk('mt-sub');
  let near = -1, menuAt = -1, ride = null, promptShown = false;
  let sel = 0;                    // VIEC code130: destination picked with ↑↓ in the ticket menu
  let brokeT = 0, vehHintT = 0;   // toasts: shortfall (no nagging) + arrival-by-vehicle hint

  // ---- ride subtitles: station announcements + ≤2 passenger lines per ride ----
  const CHATTER = [
    'Ngồi tàu nhìn xuống đường tắc, thấy đời mình lên hương hẳn.',
    'Con ơi đừng lắc tay nắm, tàu chứ có phải đu quay đâu.',
    'Tám nghìn mà có cả điều hòa. Quạt nhà tôi còn đắt hơn.',
    'Anh ơi tàu này có dừng trước cửa nhà em không?',
    'Lần đầu đi làm đúng giờ, sếp tưởng tôi ốm.',
    'Đứng giữa toa đi cháu, đứng cửa là bác lại phải xin lỗi.',
    'Trên này sóng khỏe, tôi họp xong hai cuộc rồi.',
    'Đi hết tuyến rồi đi về, coi như du lịch.',
  ];
  let lastChatter = [], subT = 0;
  function sub(text, secs) { elSub.textContent = text; elSub.style.display = 'block'; subT = secs; }
  function hideSub() { elSub.style.display = 'none'; subT = 0; }
  function pickChatter() {            // two distinct lines, avoiding the last ride's pair
    const pool = CHATTER.filter((s) => !lastChatter.includes(s));
    const one = () => pool.length ? pool.splice((Math.random() * pool.length) | 0, 1)[0]
      : CHATTER[(Math.random() * CHATTER.length) | 0];
    const a = one(), b = one();
    lastChatter = [a, b];
    return [a, b];
  }
  // ---- during a ride: hide the walk prompt, trade ads and mission arrows ----
  let hudSaved = null;
  let hudCss = null;
  function hudOff() {
    const hud = ctx.hud;
    hudSaved = { toast: hud && hud.toast ? hud.toast : null, way: [], els: [] };
    if (hudSaved.toast) hud.toast = () => {};
    for (const id of ['nb-hint', 'tr-panel', 'tp-tip', 'st-dest']) {
      const el = document.getElementById(id);
      if (el) { el.style.visibility = 'hidden'; hudSaved.els.push(el); }
    }
    // tips.js re-shows #tp-tip with an inline display AFTER metro.update runs,
    // so visibility alone flickers — a !important rule wins for the whole ride
    hudCss = document.createElement('style');
    hudCss.textContent = '#tp-tip{display:none!important}';
    document.head.appendChild(hudCss);
    ctx.scene.traverse((o) => {
      if (o.userData && o.userData.waymark) { hudSaved.way.push(o); o.visible = false; }
    });
  }
  function hudOn() {
    if (!hudSaved) return;
    if (ctx.hud && hudSaved.toast) ctx.hud.toast = hudSaved.toast;
    for (const id of ['nb-hint', 'tr-panel', 'tp-tip', 'st-dest']) {
      const el = document.getElementById(id);
      if (el) el.style.visibility = '';
    }
    for (const o of hudSaved.way) o.visible = true;
    if (hudCss) { hudCss.remove(); hudCss = null; }
    hudSaved = null;
  }
  const ting = () => { try { if (ctx.audio && ctx.audio.bell) ctx.audio.bell(); } catch (e) { /* silent */ } };
  elMenu.addEventListener('click', (e) => {
    const o = e.target.closest('[data-to]');
    if (o) board(+o.dataset.to);
  });
  // VIEC code130: arrows + E only. Press E at the entrance (1st press) -> this
  // board; ↑↓ pick the destination; E again (2nd press) -> buy + board the train.
  function renderMenu() {
    const i = menuAt;
    elMenu.innerHTML = `<div class="t"><span class="bdg">METRO</span> Ga ${stations[i].vi} — chọn ga đến</div>` +
      stations.map((s, k) => `<div class="o${k === i ? ' x' : k === sel ? ' sel' : ''}" ${k === i ? '' : `data-to="${k}"`}><span>${k === sel && k !== i ? '▶ ' : ''}${s.vi}</span><span>${k === i ? 'đang ở đây' : fmtVND(FARE)}</span></div>`).join('') +
      '<div class="h">↑↓ chọn ga · E lên tàu · Esc huỷ — vé ' + fmtVND(FARE) + ', ga nào cũng vậy</div>';
  }
  // VIEC code140: ticket-menu camera — stands on the street side of the entrance
  // so the player, the kiosk and the big sign are all in frame (no wall in camera).
  let menuCss = null;
  function menuCam() {
    const st = stations[menuAt]; if (!st) return;
    const hx = Math.sin(st.exitH), hz = Math.cos(st.exitH);
    ctx.freeCam = { menu: true, p: [st.ex + hx * 8, 2.4, st.ez + hz * 8], l: [(st.ex + st.kx) / 2, 2.2, (st.ez + st.kz) / 2] };
  }
  function openMenu(i) {
    menuAt = i;
    sel = (i + 1) % stations.length;
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    renderMenu();
    elMenu.style.display = 'block';
    // hide the walk prompt with a stylesheet rule (inline style stays untouched)
    menuCss = document.createElement('style');
    menuCss.textContent = '#nb-hint{display:none!important}';
    document.head.appendChild(menuCss);
    menuCam();
  }
  function closeMenu() {
    menuAt = -1; elMenu.style.display = 'none';
    if (menuCss) { menuCss.remove(); menuCss = null; }
    if (ctx.freeCam && ctx.freeCam.menu) ctx.freeCam = null;
  }

  const ps = () => (ctx.player ? ctx.player.state : null);
  function canBoardHere() {
    const p = ps();
    return p && p.onFoot && !p.dead && !ride && near >= 0;
  }
  function heat() { return ctx.police ? (ctx.police.heat || 0) : 0; }

  function board(to) {
    const p = ps();
    if (menuAt < 0 || ride || !p) return 'nomenu';
    const from = menuAt;
    if (to === from || !stations[to]) return 'same';
    if (heat() > 0) { closeMenu(); toast('Công an đang tìm bạn — không thể lên tàu', 'Police are looking for you — you cannot board', '#ff5544'); return 'heat'; }
    if ((p.money || 0) < FARE) {
      // say the shortfall once, then stay quiet for 4 s (no nagging)
      if (brokeT <= 0) {
        brokeT = 4;
        const lack = FARE - (p.money || 0);
        toast('Không đủ tiền mua vé (' + fmtVND(FARE) + ') — còn thiếu ' + fmtVND(lack),
          'Not enough for a ticket (' + fmtVND(FARE) + ') — short by ' + fmtVND(lack), '#ff5544');
      }
      return 'money';
    }
    p.money -= FARE;
    closeMenu();
    drawTrim('GA ' + stations[to].vi);      // next-station board shows the destination
    toast('Đã mua vé ' + fmtVND(FARE) + ' — tàu đang vào ga', 'Ticket bought — the train is arriving', '#29d17f');   // before hudOff() mutes toasts
    ride = { from, to, phase: 'board', t: 0, view: 0, yaw: 0, car: 1, lines: pickChatter(), l1: false, l2: false, ann: false };
    hudOff();
    ting();                              // "ting ting" — the doors are open
    // the train pulls in at the departure platform (cut), boards for 3 s
    train.dir = to > from ? 1 : -1;
    train.s = stations[from].s; train.v = 0; train.at = from; train.mode = 'dwell'; train.t = 3;
    train.off = train.dir > 0 ? TRACK_OFF : -TRACK_OFF;
    if (ctx.player.group) ctx.player.group.visible = false;
    save.rides++;
    if (!save.first) {
      save.first = true;
      if (ctx.feed && ctx.feed.post) {
        const L = [
          ['Lần đầu đi tàu điện trên cao Cát Linh – Hà Đông! Nhìn phố từ trên cao thấy Hà Nội đẹp lạ 🚇✨', 'First ride on the Cat Linh – Ha Dong skytrain! Hanoi looks different from up here 🚇✨'],
          ['Vé có ' + fmtVND(FARE) + ' mà được ngắm cả thành phố, lại không lo tắc đường. Đáng tiền 💯🚇', 'A ' + fmtVND(FARE) + ' ticket, a city view and zero traffic jams. Worth it 💯🚇'],
          ['Ai bảo Hà Nội không có metro? Vừa đi một chuyến êm ru, điều hòa mát rượi 😎', 'Who says Hanoi has no metro? Smooth ride, ice-cold AC 😎'],
        ];
        const l = L[Math.floor(Math.random() * L.length)];
        try { ctx.feed.post(l[0], l[1], 'metro'); } catch (e) { /* feed is optional */ }
      }
    }
    persist();
    elRide.textContent = `METRO · ${stations[from].vi} → ${stations[to].vi} · ← → nhìn quanh · V đổi góc nhìn · O / Esc: bỏ qua (skip)`;
    elRide.style.display = 'block';
    return 'ok';
  }
  function finishRide() {
    const r = ride; if (!r) return;
    ride = null;
    const st = stations[r.to];
    ctx.freeCam = null;
    hudOn(); hideSub();
    if (dep) dep.rideOff();
    drawTrim('GA ' + st.vi);              // board resets to the arrival station
    sub('Ga ' + st.vi + '.', 4);          // platform announcement, on screen
    ting();                              // arrival chime
    if (ctx.player) {
      ctx.player.teleport(st.exitX, st.exitZ, st.exitH);
      const p = ps(); if (p) { p.vx = p.vz = 0; }
      if (ctx.player.group) ctx.player.group.visible = true;
      if (ctx.player.camera) { ctx.player.camera.yaw = st.exitH; ctx.player.camera.snap = true; }   // look out at the street, not back at the station wall
    }
    elRide.style.display = 'none';
    toast('Đã tới ga ' + st.vi, 'Arrived at ' + st.en + ' station', '#29d17f');
  }
  function skipRide() {
    if (!ride) return;
    const to = ride.to;
    ride.phase = 'run';
    arrive(to);                  // train jumps to the platform; arrive() finishes the ride
  }
  function abortRide() {         // death / external interruption: restore control at the start
    if (!ride) return;
    const st = stations[ride.from];
    ride = null; ctx.freeCam = null;
    hudOn(); hideSub();
    if (dep) dep.rideOff();
    if (ctx.player) {
      if (ctx.player.group) ctx.player.group.visible = true;
      if (ctx.player.camera) ctx.player.camera.snap = true;
    }
    elRide.style.display = 'none';
    return st;
  }

  // ride camera: 0 = seated inside a car (default), 1 = head-car front, 2 = external. C cycles.
  const cam = { p: [0, 0, 0], l: [0, 0, 0] };
  function rideCam(h) {
    ride.t += h;
    const eye = RAIL_Y + CAB.eye;            // seated eye height inside the procedural cabin
    if (ride.view === 0) {        // mid-aisle at seated eye height; ←/→ swing the head ±2.8 rad
      const c = carXf[ride.car] || carXf[1];
      const sh = Math.sin(c.h), ch = Math.cos(c.h);
      const bx = 0.0, bz = -2.6;                   // cam mid-aisle at seated eye height (side views at 1.3 m)
      cam.p[0] = c.x + ch * bx + sh * bz; cam.p[1] = eye; cam.p[2] = c.z - sh * bx + ch * bz;
      const hh = c.h + ride.yaw;
      cam.l[0] = cam.p[0] + Math.sin(hh) * 8; cam.l[1] = eye - 0.3; cam.l[2] = cam.p[2] + Math.cos(hh) * 8;
    } else if (ride.view === 1) { // head car (empty): standing at the front window, down the line
      const c = carXf[0];
      const fz = 6.9;
      cam.p[0] = c.x + Math.sin(c.h) * fz; cam.p[1] = eye + 0.1; cam.p[2] = c.z + Math.cos(c.h) * fz;
      const hh = c.h + ride.yaw;
      cam.l[0] = cam.p[0] + Math.sin(hh) * 10; cam.l[1] = eye - 0.75; cam.l[2] = cam.p[2] + Math.cos(hh) * 10;
    } else {                      // external: side of the train running over the viaduct
      const a = at(train.s, train.off + 30);
      const b = at(train.s, train.off);
      cam.p[0] = a.x; cam.p[1] = RAIL_Y + 7; cam.p[2] = a.z;
      cam.l[0] = b.x; cam.l[1] = RAIL_Y + 1.8; cam.l[2] = b.z;
    }
    ctx.freeCam = cam;
    if (ctx.player && ctx.player.group) ctx.player.group.visible = false;   // player.update re-shows it
    // carry the (hidden) player along at street level so the minimap follows
    const g = at(train.s, train.off * 0.4);
    if (ctx.player) ctx.player.teleport(g.x, g.z, g.h);
  }

  // ---------------- night lighting ----------------
  let lastNight = -1;
  function applyNight() {
    const n = ctx.night || 0;
    if (Math.abs(n - lastNight) < 0.02) return;
    lastNight = n;
    M.lamp.emissiveIntensity = 0.15 + 1.6 * n;
    M.head.emissiveIntensity = 0.3 + 2.2 * n;
    M.win.emissiveIntensity = 0.05 + 0.9 * n;
    M.board.emissiveIntensity = 0.2 + 0.7 * n;
    M.entrance.emissiveIntensity = 0.5 + 1.3 * n;
    M.cabtrim.emissiveIntensity = 0.3 + 1.1 * n;   // cabin lights + station board glow at night
  }

  // ---------------- map layer ----------------
  if (ctx.hud && ctx.hud.addMapLayer) {
    addSpots('train', stations.map((st) => ({ x: PX[st.s], z: PZ[st.s], name: st.vi })));
    ctx.hud.addMapLayer((g, w2m, S, big) => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w, col] of [[Math.max(4, S / 70), 'rgba(255,255,255,.85)'], [Math.max(2, S / 130), '#18a058']]) {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath();
      for (let s = 0; s <= LEN; s += 10) { const [x, y] = w2m(PX[s], PZ[s]); if (s) g.lineTo(x, y); else g.moveTo(x, y); }
      const [x, y] = w2m(PX[LEN], PZ[LEN]); g.lineTo(x, y);
      g.stroke();
    }
    const r = Math.max(5, S / 70);
    const en = ctx.hud && ctx.hud.lang === 'en';
    for (const st of stations) {
      const [x, y] = w2m(PX[st.s], PZ[st.s]);
      // VIEC code72: train icon instead of a bare white dot
      if (!big && g.miniOK && !g.miniOK('train', PX[st.s], PZ[st.s])) continue;
      drawIcon(g, 'train', x, y, r);
      if (g.note) g.note(x, y, r, en ? st.en + ' station' : 'Ga ' + st.vi);
      if (big) {
        // full words: "Ga Cát Linh" instead of the old "M Cát Linh"
        g.fillStyle = '#d9ffe9'; g.font = `bold ${Math.max(11, S / 60)}px sans-serif`;
        g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText(en ? st.en + ' station' : 'Ga ' + st.vi, x + r * 1.6, y - r * 0.6);
      }
    }
    const tp = at(train.s, train.off), [tx, ty] = w2m(tp.x, tp.z);
    g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(tx, ty, r * 0.8, 0, 7); g.fill();
    });
  }

  // ---------------- hooks ----------------
  const RIDE_BLOCK = new Set(['ArrowUp', 'ArrowDown', 'Space',
    'ShiftLeft', 'ShiftRight', 'KeyE', 'KeyF', 'KeyG', 'KeyJ', 'KeyK', 'KeyH', 'KeyT', 'KeyR', 'KeyL', 'KeyQ', 'KeyI', 'KeyV']);
  const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
  function key(e) {
    if (typing(e)) return false;
    const c = e.code;
    if (ride) {
      if ((c === 'KeyO' || c === 'Escape') && !e.repeat) { skipRide(); return true; }
      if ((c === 'KeyV' || c === 'KeyC') && !e.repeat) { ride.view = (ride.view + 1) % 3; ride.yaw = 0; return true; }
      if (c === 'ArrowLeft') { ride.yaw = Math.min(2.8, ride.yaw + 0.1); return true; }
      if (c === 'ArrowRight') { ride.yaw = Math.max(-2.8, ride.yaw - 0.1); return true; }
      return RIDE_BLOCK.has(c);
    }
    if (menuAt >= 0) {
      // VIEC code130: ↑↓ pick the destination, E boards, Esc/O cancels — nothing else
      if (c === 'KeyO' || c === 'Escape') { closeMenu(); return true; }
      if (c === 'ArrowUp' || c === 'ArrowDown') {
        const d = c === 'ArrowUp' ? -1 : 1;
        do { sel = (sel + d + stations.length) % stations.length; } while (sel === menuAt);
        renderMenu();
        return true;
      }
      if (c === 'KeyE') { if (!e.repeat) board(sel); return true; }
      return true;
    }
    if (c !== 'KeyO' || e.repeat) return false;
    if (!gs.started || gs.paused || (ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) || (ctx.mmenu && ctx.mmenu.isOpen)) return false;
    if (!canBoardHere()) return false;                       // consume O only at an entrance
    if (heat() > 0) { toast('Công an đang tìm bạn — không thể lên tàu', 'Police are looking for you — you cannot board', '#ff5544'); return true; }
    openMenu(near);
    return true;
  }

  function update(h) {
    simT += h;
    stepTrain(h);
    if (menuAt >= 0) menuCam();       // ticket menu: camera stays outside the station wall
    // nearby.js may re-show its hint every frame — keep it hidden for the whole ride
    if (hudSaved) for (const el of hudSaved.els) el.style.visibility = 'hidden';
    const p = ps();
    if (ride) {
      if (!p || p.dead) abortRide();
      else {
        rideCam(h);
        // ride subtitles: passenger chatter, then the next-station announcement
        if (ride.phase === 'run') {
          if (!ride.l1 && ride.t > 5) { ride.l1 = true; sub(ride.lines[0], 5); }
          if (!ride.l2 && ride.t > 16) { ride.l2 = true; sub(ride.lines[1], 5); }
          const d0 = Math.abs(stations[ride.to].s - stations[ride.from].s);
          const d = Math.abs(stations[ride.to].s - train.s);
          if (!ride.ann && d < d0 * 0.35) {
            ride.ann = true;
            sub('Ga tiếp theo: ' + stations[ride.to].vi + '.', 4.5);
          }
        }
      }
    }
    if (subT > 0) { subT -= h; if (subT <= 0) hideSub(); }
    if (dep) dep.update(h);
    // nearest entrance (on foot)
    near = -1;
    if (p && p.onFoot && !p.dead && gs.started) {
      for (const st of stations) {
        const dx = p.x - st.ex, dz = p.z - st.ez;
        if (dx * dx + dz * dz < ENTRANCE_R * ENTRANCE_R) { near = st.i; break; }
      }
    }
    if (menuAt >= 0 && near !== menuAt) closeMenu();
    if (brokeT > 0) brokeT -= h;
    if (vehHintT > 0) vehHintT -= h;
    // arriving by vehicle (scooter/car) near an entrance: hint once per 12 s —
    // the O prompt only appears on foot, so riders got no reminder before
    if (p && !p.onFoot && p.vehicle && !p.dead && !ride && gs.started && vehHintT <= 0) {
      for (const st of stations) {
        if (Math.hypot(p.x - st.ex, p.z - st.ez) < 14) {
          vehHintT = 12;
          toast('Ga ' + st.vi + ' bên này — vé ' + fmtVND(FARE) + ', xuống xe rồi nhấn E',
            st.en + ' station nearby — ticket ' + fmtVND(FARE) + ', stop and press E', '#29d17f');
          break;
        }
      }
    }
  }
  let pulse = 0;
  function frame(dt) {
    placeTrain();
    applyNight();
    if (dep) dep.frame(dt);
    pulse += dt;
    if (meshes.entrance) M.entrance.emissiveIntensity = (0.5 + 1.3 * (ctx.night || 0)) * (0.75 + 0.25 * Math.sin(pulse * 3));
    // the entrance "press E" prompt now comes from nearby.js (#nb-hint)
  }

  // ---------------- model dressing (metro_dep.js, optional, streams in after boot) ----------------
  import('./metro_dep.js').then((m) => {
    if (dep) return;
    try {
      dep = m.create(ctx, {
        at, stations, LEN, RAIL_Y, PLAT_OFF, CARS,
        onRoad, blocked,
        getRide: () => ride,
        getCarXforms: () => carXf,
        cab: { floor: RAIL_Y + CAB.fl, seat: RAIL_Y + CAB.seat },  // cabin heights (world) for pax
      });
    } catch (e) { dep = null; console.warn('metro_dep unavailable:', e); }
  }).catch(() => { /* no models: the procedural train stays */ });

  return {
    id: 'metro',
    help: [
      { key: 'E', vi: 'Tàu điện trên cao (vé 8.000₫): E mở bảng, ↑↓ chọn ga đến, E lên tàu; khi đang đi: ← → nhìn quanh, V đổi góc, O/Esc bỏ qua', en: 'Skytrain (8,000₫ ticket): E opens the board, ↑↓ pick a station, E boards; mid-ride: arrows look, V cycles views, O/Esc skips' },
    ],
    key, update, frame,
    stations, train, pillars,
    get ride() { return ride; },
    get menuOpen() { return menuAt >= 0; },
    get near() { return near; },
    board, skipRide,
    debug() {
      return {
        len: LEN, stations: stations.map((s) => ({ vi: s.vi, s: s.s, ex: +s.ex.toFixed(1), ez: +s.ez.toFixed(1), side: s.side })),
        train: { s: +train.s.toFixed(2), v: +train.v.toFixed(2), t: +train.t.toFixed(2), dir: train.dir, mode: train.mode, at: train.at, target: train.target },
        stops: stopLog.slice(), simT: +simT.toFixed(2), pillars: pillars.length, maxSpan, groupChildren: group.children.length, ride: ride ? { ...ride } : null, menu: menuAt, near,
        rides: save.rides, first: save.first, sleepers: sleepers.count, meshes: group.children.length,
        dep: dep ? dep.info() : null,
      };
    },
    dispose() {
      hudOn(); hideSub();
      if (dep) { try { dep.dispose(); } catch (e) { /* optional */ } dep = null; }
      ctx.scene.remove(group);
      for (const o of owned) o.dispose();
      for (const k in M) M[k].dispose();
      css.remove(); elPrompt.remove(); elMenu.remove(); elRide.remove(); elSub.remove();
    },
  };
}
