// rg07.js — RG07 (WAVE 54): Phố Huế bus-stop corridor. FIVE real bus stops,
// every coordinate + tag baked 12/12 from live OSM (maps.mail.ru overpass,
// node ids in comments). OSM says shelter=no bench=no bin=no at 4/5 stops and
// the 5th carries no such tags -> the kit is deliberately JUST pole + route
// board (no invented shelter/bench/bin). lit=yes at 2 stops is reported, not
// rendered (area lighting is pq05/night's domain). Two records split the 971 m
// corridor by the z-gap at the Trần Xuân Soạn junction; each record = ONE
// cylinder IM (shaft + foot) + ONE box IM (white panel + blue band) = 2 draws
// (budget 6). Stops named "…Trần Xuân Soạn" face Phố Trần Xuân Soạn (cls 3,
// 7-10 m from node) — the only other street in the corridor. Report-only
// facts live in backlog_claims/RG07/done.txt (Đại Cồ Việt absent from game
// data, no hospitals on either street, Hàng Bài metro node has no game
// alignment: T3 deck ends 1648 m away).
// Registration note (TDZ trap, see pq03): registry imports are hoisted ->
// try/catch + queueMicrotask retry around registerPhoCo().
import { registerPhoCo } from './index.js';

const C = { built: 0, poles: 0, boards: 0, colliders: 0, errs: 0 };
if (typeof window !== 'undefined') window.__phocoRG07 = C;

// Baked from live OSM 2026-12-12 (bake_rg07): world x,z; yaw = board +z faces
// the road; lit/shelter/bench/bin = OSM tags verbatim.
const STOPS = [
  { x: -74.0, z: 1098.1, yaw: -1.785, name: '25A-25B Phố Huế', lit: false, osm: 'node/5061383221' },
  { x: -53.1, z: 1318.8, yaw: -0.008, name: '76 Trần Xuân Soạn', lit: false, osm: 'node/11522073225' },
  { x: -78.8, z: 1335.6, yaw: 3.134, name: '83A Trần Xuân Soạn', lit: true, osm: 'node/11522294665' },
  { x: -75.1, z: 1602.6, yaw: -1.472, name: '149 Phố Huế', lit: false, osm: 'node/738815889' },
  { x: -91.4, z: 2069.3, yaw: -1.640, name: '319 Phố Huế', lit: true, osm: 'node/8807115915' },
];
const RECS = [
  { id: 'RG07-PHS', area: { x: -68.6, z: 1250.8, r: 193 }, stops: [0, 1, 2] },
  { id: 'RG07-PHN', area: { x: -83.3, z: 1836.0, r: 274 }, stops: [3, 4] },
];

// kit proportions (m): pole shaft r0.055 h2.7, foot disc r0.12 h0.1,
// white panel 0.72x0.50x0.05 centred 2.20 up, blue band 0.72x0.10x0.055 on top.
const POLE_C = 0x5a6268, PANEL_C = 0xf4f4f0, BAND_C = 0x1f5fa8;

function makeBuild(rec) {
  return (ctx) => {
    const { THREE, groundY } = ctx;
    const group = new THREE.Group();
    group.name = 'phoco-rg07-' + rec.id;
    const n = rec.stops.length;
    const gcyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
    const gbox = new THREE.BoxGeometry(1, 1, 1);
    const matPole = new THREE.MeshStandardMaterial({ color: POLE_C, roughness: 0.55, metalness: 0.35 });
    const matBoard = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0 });
    const ip = new THREE.InstancedMesh(gcyl, matPole, n * 2); // shaft + foot
    const ib = new THREE.InstancedMesh(gbox, matBoard, n * 2); // panel + band
    ip.frustumCulled = false; ib.frustumCulled = false;
    group.add(ip); group.add(ib);
    const cols = [];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const col = new THREE.Color();
    let np = 0, nb = 0;
    for (const si of rec.stops) {
      const s = STOPS[si];
      const gy = (() => { try { const y = groundY(s.x, s.z); return Number.isFinite(y) ? y : 0; } catch (e) { return 0; } })();
      // shaft (pole IM, yaw-free)
      pos.set(s.x, gy + 1.35, s.z); q.identity(); scl.set(0.11, 2.7, 0.11);
      m.compose(pos, q, scl); ip.setMatrixAt(np, m); np++;
      // foot disc (pole IM)
      pos.set(s.x, gy + 0.05, s.z); scl.set(0.24, 0.10, 0.24);
      m.compose(pos, q, scl); ip.setMatrixAt(np, m); np++;
      // panel + band (board IM, yaw faces the road)
      q.setFromAxisAngle(up, s.yaw);
      pos.set(s.x, gy + 2.20, s.z); scl.set(0.72, 0.50, 0.05);
      m.compose(pos, q, scl); ib.setMatrixAt(nb, m); ib.setColorAt(nb, col.set(PANEL_C)); nb++;
      pos.set(s.x, gy + 2.50, s.z); scl.set(0.72, 0.10, 0.055);
      m.compose(pos, q, scl); ib.setMatrixAt(nb, m); ib.setColorAt(nb, col.set(BAND_C)); nb++;
      // collider on the shaft only (thin AABB, visual-matched)
      const item = ctx.colliders.add([s.x - 0.09, gy, s.z - 0.09], [s.x + 0.09, gy + 2.7, s.z + 0.09]);
      if (item) { cols.push(item); C.colliders++; }
    }
    ip.count = np; ib.count = nb;
    ip.instanceMatrix.needsUpdate = true; ib.instanceMatrix.needsUpdate = true;
    if (ib.instanceColor) ib.instanceColor.needsUpdate = true;
    C.built++; C.poles += np; C.boards += nb;
    group.userData.stats = { poles: np, boards: nb, cols: cols.length, id: rec.id };
    return { group, cols, draws: 2, geos: [gcyl, gbox] };
  };
}

function regAll() {
  for (const rec of RECS) registerPhoCo({ id: rec.id, area: rec.area, build: makeBuild(rec) });
}
try { regAll(); } catch (e) {
  queueMicrotask(() => { try { regAll(); } catch (e2) { setTimeout(regAll, 0); } });
}