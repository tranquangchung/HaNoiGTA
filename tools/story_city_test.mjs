// story_city_test.mjs — TICH HOP: chay story.js that tren ban do that, headless (Node 16, khong trinh duyet).
//
// Cach chay:
//   node --experimental-loader ./tools/three_loader.mjs tools/story_city_test.mjs
//
// Dung code THAT: three r170 (assets/three/build), src/core/00_const.js,
// buildCity() cua src/world/20_city.js, story.js + story_data.js.
// Khong dung code that (ghi trong bao cao):
//   - TextureLoader.load -> tra ve THREE.Texture bo TRONG (khong load anh PBR that).
//   - document.createElement('canvas') + 2D context gia (chi de bak texture).
//   - traffic.lightsAt gia: cot den gan nhat trong city.lightsPoles -> 'red'.
//   - player/hud/phay/hoso la stub; phay.post goi onDone dong bo.
//
// Test duyet DATA.CHAPTERS -> khi hop Chuong 3+4 tu chay khong can sua file nay.
import { fileURLToPath } from 'url';
import path from 'path';

const T0 = Date.now();
const el = () => ((Date.now() - T0) / 1000).toFixed(1) + 's';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');

const fails = [];
const warns = [];
function FAIL(msg) { fails.push(msg); console.log('  !! FAIL: ' + msg); }
function WARN(msg) { warns.push(msg); console.log('  ~~ WARN: ' + msg); }
function ok(cond, msg) { if (!cond) FAIL(msg); return cond; }

// ---------------------------------------------------------------- B1: story truoc khi co DOM -> hasDom=false
const STORY = await import(path.join(ROOT, 'src/addons/story.js'));
const DATA = await import(path.join(ROOT, 'src/addons/story_data.js'));
console.log('[1] story.js + story_data.js loaded headless (hasDom=false), ' + el());

// ---------------------------------------------------------------- B2: fake canvas 2D (chi de bak texture trong buildCity)
function fakeCtx() {
  const g = { addColorStop() {} };
  const ctx = {
    canvas: null,
    fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, globalCompositeOperation: 'source-over',
    lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', font: '10px sans-serif',
    textAlign: 'start', textBaseline: 'alphabetic', shadowBlur: 0, shadowColor: '#000', shadowOffsetX: 0, shadowOffsetY: 0,
    save() {}, restore() {}, beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, arc() {}, arcTo() {}, ellipse() {}, rect() {}, quadraticCurveTo() {}, bezierCurveTo() {},
    fill() {}, stroke() {}, clip() {},
    fillRect() {}, strokeRect() {}, clearRect() {}, fillText() {}, strokeText() {},
    translate() {}, rotate() {}, scale() {}, setTransform() {}, transform() {}, resetTransform() {},
    drawImage() {},
    createLinearGradient() { return g; }, createRadialGradient() { return g; }, createPattern() { return null; },
    measureText(s) { return { width: String(s).length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }; },
    createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
    getImageData(x, y, w, h) { return ctx.createImageData(w, h); },
    putImageData() {},
  };
  return ctx;
}
function fakeCanvas(w, h) {
  const c = { width: w || 300, height: h || 150, style: {} };
  c.getContext = () => fakeCtx();
  c.toDataURL = () => 'data:image/png;base64,';
  return c;
}
globalThis.document = {
  createElement(tag) {
    if (String(tag).toLowerCase() === 'canvas') return fakeCanvas();
    return { style: {}, appendChild() {}, addEventListener() {}, setAttribute() {} };
  },
  createElementNS(ns, tag) { return globalThis.document.createElement(tag); },
  body: { appendChild() {}, removeChild() {}, style: {} },
  addEventListener() {}, removeEventListener() {},
};
globalThis.window = globalThis;
// tro_anhphong (m40) đăng ký phím trên window — node không có sẵn
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});
globalThis.HTMLCanvasElement = function () {};
globalThis.OffscreenCanvas = undefined;
console.log('[2] fake canvas document installed, ' + el());

// ---------------------------------------------------------------- B3: three that + buildCity that
const THREE = await import('three');
const pbrLoads = [];
THREE.TextureLoader.prototype.load = function (url) {
  pbrLoads.push(String(url));
  return new THREE.Texture();
};
const CITYMOD = await import(path.join(ROOT, 'src/world/20_city.js'));
let city = null;
let cityErr = null;
const tb = Date.now();
try {
  city = CITYMOD.buildCity(THREE, {});
} catch (e) {
  cityErr = e;
}
console.log('[3] buildCity ' + (city ? 'OK in ' + ((Date.now() - tb) / 1000).toFixed(1) + 's' : 'FAILED: ' + (cityErr && cityErr.stack)), el());
if (!city) process.exit(2);

console.log('    roads: ' + city.roads.nodes.length + ' nodes / ' + city.roads.edges.length + ' edges');
console.log('    lightsPoles: ' + city.lightsPoles.length + ' · colliders: ' + (city.colliders && typeof city.colliders.query === 'function' ? 'ready' : 'MISSING'));
console.log('    TextureLoader.load stub: ' + pbrLoads.length + ' anh PBR (khong load that)');

// ---------------------------------------------------------------- Scene proxy + dem object
const realScene = new THREE.Scene();
const adds = [];
const removes = [];
const scene = new Proxy(realScene, {
  get(t, p) {
    if (p === 'add') return (o) => { adds.push(o); return t.add(o); };
    if (p === 'remove') return (o) => { removes.push(o); return t.remove(o); };
    const v = t[p];
    return typeof v === 'function' ? v.bind(t) : v;
  },
  set(t, p, v) { t[p] = v; return true; },
});
function countDesc(root) {
  let n = 0;
  root.traverse(() => { n++; });
  return n;
}
const baseCount = countDesc(scene);
console.log('[4] scene proxy ready, base objects: ' + baseCount + ', ' + el());

// ---------------------------------------------------------------- ctx + player stub
const pois = city.pois;
const pState = {
  x: pois.start.x, z: pois.start.z, heading: Math.PI,
  onFoot: true, speed: 0, dead: false,
  vehicle: null, money: 0,
};
const player = {
  state: pState,
  camera: { yaw: 0, pitch: -0.2 },
  position: { x: pois.start.x, y: 0, z: pois.start.z },
  teleport(x, z, hd) { pState.x = x; pState.z = z; if (hd != null) pState.heading = hd; },
  detachVehicle() { pState.vehicle = null; },
  attachVehicle(v) { pState.vehicle = v; },
};
const toastLog = [];
const hosoAddLog = [];
const phayPostLog = [];
const ctx = {
  THREE,
  scene,
  city,
  player,
  state: { paused: false, lang: 'vi', started: true },
  hud: { toast: (s) => toastLog.push(String(s)), toastVn: (s) => toastLog.push(String(s)) },
  hoso: { add: (id, info) => hosoAddLog.push(id) },
  phay: { post: (req) => { phayPostLog.push(req && req.id); if (req && typeof req.onDone === 'function') req.onDone(); return true; } },
  traffic: {
    lightsAt(x, z, r) {
      const rr = r == null ? 6 : r;
      for (const p of city.lightsPoles) {
        const dx = p.x - x, dz = p.z - z;
        if (dx * dx + dz * dz <= rr * rr) return 'red';
      }
      return null;
    },
  },
};

// ---------------------------------------------------------------- Dijkstra tren city.roads
const nodes = city.roads.nodes;
const edges = city.roads.edges;
const adj = nodes.map(() => []);
for (const e of edges) {
  const a = e.a, b = e.b;
  const na = nodes[a], nb = nodes[b];
  const w = Math.hypot(na.x - nb.x, na.z - nb.z);
  adj[a].push([b, w]);
  adj[b].push([a, w]);
}
function nearestNodeIdx(x, z) {
  let best = -1, bd = Infinity;
  for (let i = 0; i < nodes.length; i++) {
    const dx = nodes[i].x - x, dz = nodes[i].z - z;
    const d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
function roadDist(x1, z1, x2, z2) {
  const s = nearestNodeIdx(x1, z1), t = nearestNodeIdx(x2, z2);
  if (s < 0 || t < 0) return Infinity;
  const dist = new Float64Array(nodes.length).fill(Infinity);
  const done = new Uint8Array(nodes.length);
  dist[s] = 0;
  for (;;) {
    let u = -1, ud = Infinity;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < ud) { ud = dist[i]; u = i; }
    if (u < 0) break;
    if (u === t) break;
    done[u] = 1;
    for (const [v, w] of adj[u]) {
      const nd = ud + w;
      if (nd < dist[v]) dist[v] = nd;
    }
  }
  const straight = Math.hypot(nodes[s].x - nodes[t].x, nodes[s].z - nodes[t].z);
  return dist[t] === Infinity ? Infinity : dist[t] + straight;
}

// ---------------------------------------------------------------- Kiem tra dia diem
function waterNear(x, z) {
  for (const [dx, dz] of [[8, 0], [-8, 0], [0, 8], [0, -8], [5, 5], [-5, -5]]) {
    if (city.waterAt(x + dx, z + dz, 2)) return true;
  }
  return false;
}
function nodeDistMin(x, z) {
  let bd = Infinity;
  for (const n of nodes) {
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bd) bd = d;
  }
  return bd;
}
// khoang cach den duong (doan thang), khong chi den dinh node — waypoint cua
// story.js (roadWaypoint) chieu xuong giua doan duong nen cach node co the > 15m
// nhung van nam tren mat duong, xe chay den duoc thoi.
function segDistMin(x, z) {
  let bd = Infinity;
  for (const e of edges) {
    const na = nodes[e.a], nb = nodes[e.b];
    const dx = nb.x - na.x, dz = nb.z - na.z;
    const L2 = dx * dx + dz * dz || 1;
    let t = ((x - na.x) * dx + (z - na.z) * dz) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(na.x + dx * t - x, na.z + dz * t - z);
    if (d < bd) bd = d;
  }
  return bd;
}
function colliderHit(x, z) {
  // Giong semantics collideCircle (32_vehicles.js): thuc the chiem [groundY, groundY+1.7]
  // theo truc Y -> box khong trung khoang do se bi bo qua. Vi the cot chiu luc
  // cau Long Bien (top 8.7) KHONG chan xe dung tren san cau (y≈9).
  try {
    const gy = (city.groundY && city.groundY(x, z)) || 0;
    const ey0 = gy, ey1 = gy + 1.7;
    const boxes = city.colliders.query(x, z, 0) || [];
    for (const b of boxes) {
      const y0 = b.miny != null ? b.miny : b.y0;
      const y1 = b.maxy != null ? b.maxy : b.y1;
      if (y0 !== undefined && y1 !== undefined && (y1 < ey0 + 0.05 || y0 > ey1)) continue;
      return true;
    }
    return false;
  } catch (e) { return false; }
}
function checkPoint(label, x, z) {
  const dry = !city.waterAt(x, z, 0);
  const nd = nodeDistMin(x, z);
  const sd = segDistMin(x, z);
  const bldg = colliderHit(x, z) && !waterNear(x, z);
  const rim = colliderHit(x, z) && waterNear(x, z);
  if (!dry) FAIL(label + ': nam duoi nuoc (' + x.toFixed(1) + ',' + z.toFixed(1) + ')');
  // hop le khi gan node HOAC nam tren doan duong (waypoint story.js chieu xuong segment)
  if (!(nd <= 15 || sd <= 5)) FAIL(label + ': cach duong ' + nd.toFixed(1) + 'm (node) / ' + sd.toFixed(1) + 'm (segment) > 15m/5m');
  if (bldg) FAIL(label + ': nam TRONG building collider (' + x.toFixed(1) + ',' + z.toFixed(1) + ')');
  if (rim) WARN(label + ': nam tren rim bien (collider + nuoc gan) — co le hop le');
  return { dry, nd, sd, bldg, rim };
}

// ---------------------------------------------------------------- Tao api story
const api = STORY.create(ctx);
if (!api) { console.log('FATAL: story.create() tra ve null'); process.exit(2); }
api.start();
console.log('[5] story api created + started, ' + el());

// ---------------------------------------------------------------- Driver helpers
function scanBeacons() {
  const bs = [];
  scene.traverse((o) => { if (o.userData && o.userData.pulse) bs.push(o); });
  return bs;
}
function keyOf(x, z) { return x.toFixed(1) + ',' + z.toFixed(1); }
function addUnion(union, x, z) {
  const k = keyOf(x, z);
  if (!union.keys.has(k)) { union.keys.add(k); union.list.push({ x, z }); }
}
function deadlineOf(m) {
  const P = (m.def && m.def.params) || {};
  if (typeof P.time === 'number') return P.time;
  if (typeof P.timeLeft === 'number') return P.timeLeft;
  if (typeof P.heat0 === 'number' && typeof P.drain === 'number' && P.drain > 0) return P.heat0 / P.drain;
  return null;
}

const missions = [];
for (const ch of DATA.CHAPTERS) for (const m of ch.missions) missions.push({ ch: ch.id, m });

const rows = [];
let prevVehicle = null;

for (const { ch, m } of missions) {
  const id = m.id;
  const def = m.def || m;
  const dl = deadlineOf({ def });
  const row = { id, ch, type: def.type, giver: def.giver && def.giver.name ? def.giver.name : '?', spot: (def.giver && def.giver.spot) || '?', checks: [] };
  console.log('\n=== ' + id + ' (' + def.type + ') giver=' + row.giver + ' spot=' + row.spot + ' dl=' + (dl ? dl.toFixed(0) + 's' : '-') + ' ===');

  // -- reset ve trang thai sach
  pState.x = pois.start.x; pState.z = pois.start.z; pState.onFoot = true; pState.speed = 0; pState.dead = false;
  if (api.debug.info().phase !== 'idle') { api.debug.fail(); api.update(1 / 60); }
  api.update(1 / 60); // ensureGiver

  // -- giver check
  let info = api.debug.info();
  ok(info.next === id, id + ': nextMission() khong phai ' + id + ' (=' + info.next + ')');
  ok(info.giver === id, id + ': giver khong duoc dat (giver=' + info.giver + ')');
  const gp = info.giverPos;
  if (gp) {
    row.checks.push(checkPoint(id + '/giver', gp.x, gp.z));
    pState.x = gp.x; pState.z = gp.z;
  }

  // -- start mission
  const firstMark = adds.length;
  const started = api.debug.start(id);
  ok(started !== false, id + ': debug.start() tra ve false');
  info = api.debug.info();
  ok(info.cur === id && info.phase === 'active', id + ': sau start phase=' + info.phase + ' cur=' + info.cur);
  ok(info.done.indexOf(id) < 0, id + ': da trong done truoc khi chay');

  // -- first tick: khong thang ngay
  api.update(1 / 60);
  info = api.debug.info();
  ok(!(info.phase !== 'active'), id + ': WIN/FAIL ngay tick dau (phase=' + info.phase + ')');
  ok(info.done.indexOf(id) < 0, id + ': done sau tick dau');

  // -- beacons stage 0 + static checks
  const union = { keys: new Set(), list: [] };
  let bs = scanBeacons();
  for (const b of bs) addUnion(union, b.position.x, b.position.z);
  row.targets0 = bs.length;
  for (let i = 0; i < bs.length; i++) {
    row.checks.push(checkPoint(id + '/target' + i, bs[i].position.x, bs[i].position.z));
  }
  // overlap trong cung snapshot
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const d = Math.hypot(bs[i].position.x - bs[j].position.x, bs[i].position.z - bs[j].position.z);
    if (d < 0.5) FAIL(id + ': 2 target trung nhau (' + d.toFixed(2) + 'm)');
  }

  // -- 5s dung yen (boi duoi chan)
  let stillErr = null;
  const stillT0 = Date.now();
  for (let i = 0; i < 300; i++) {
    try { api.update(1 / 60); } catch (e) { stillErr = e; break; }
    if (api.debug.info().phase !== 'active') break;
  }
  ok(!stillErr, id + ': throw khi dung yen 5s: ' + (stillErr && stillErr.message));
  let info2 = api.debug.info();
  row.still = info2.phase === 'active' ? 'ok(5s, khong tu win)' : ('ket-thuc-som:' + info2.phase);
  if (info2.phase !== 'active') {
    if (info2.done.indexOf(id) >= 0) FAIL(id + ': TU WIN khi dung yen boi duoi chan 5s');
    else WARN(id + ': ket thuc som khi dung yen (phase=' + info2.phase + ') — co the do dialog headless');
  }

  // -- driver: xe may + teleport theo beacon, bat phase ket thuc
  if (api.debug.info().phase !== 'active') api.debug.start(id); // start lai sach se
  // Real group, so cargo that rides on the vehicle is attached and must be detached again.
  const veh = { state: { speed: 0, x: pState.x, y: 0, z: pState.z, heading: 0, steer: 0, brake: 0 }, group: new THREE.Group() };
  let carried = 0;
  const vehAdd = veh.group.add.bind(veh.group);
  veh.group.add = (...o) => { carried += o.length; return vehAdd(...o); };
  prevVehicle = veh;
  pState.onFoot = false; pState.vehicle = veh; pState.speed = 0;
  const H = 1 / 25;
  const cap = dl ? Math.min(dl * 1.3, 750) : 240;
  let simT = 0, driverErr = null, outcome = '?';
  let lastSig = '', lastProgressT = 0;
  const snapshots = [];
  try {
    for (;;) {
      info = api.debug.info();
      if (info.phase !== 'active') { outcome = info.done.indexOf(id) >= 0 ? 'won' : 'failed'; break; }
      if (simT > cap) { outcome = 'budget(' + cap.toFixed(0) + 's)'; break; }
      bs = scanBeacons();
      for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
        const d = Math.hypot(bs[i].position.x - bs[j].position.x, bs[i].position.z - bs[j].position.z);
        if (d < 0.5) FAIL(id + ': 2 target trung nhau luc driver (' + d.toFixed(2) + 'm)');
      }
      const before = union.list.length;
      const sigParts = [];
      for (const b of bs) { addUnion(union, b.position.x, b.position.z); sigParts.push(keyOf(b.position.x, b.position.z)); }
      sigParts.sort();
      const sig = sigParts.join('|');
      if (sig !== lastSig) { snapshots.push(sigParts.slice()); lastSig = sig; lastProgressT = simT; }
      if (union.list.length > before) lastProgressT = simT;
      if (simT - lastProgressT > 25) { outcome = 'stall(no progress 25s)'; break; }
      if (bs.length) { pState.x = bs[0].position.x; pState.z = bs[0].position.z; pState.speed = 0; veh.state.speed = 0; }
      api.update(H);
      simT += H;
    }
  } catch (e) {
    driverErr = e;
  }
  ok(!driverErr, id + ': throw luc driver: ' + (driverErr && driverErr.stack));
  row.driver = outcome + '@' + simT.toFixed(0) + 's';
  if (outcome === 'failed' && dl) WARN(id + ': driver het gio (time ' + dl + 's) — coop mode headless, khong bat buoc');

  // -- complete + ve idle
  api.debug.complete(id);
  let guard = 0;
  while (api.debug.info().phase !== 'idle' && guard < 900) {
    try { api.update(1 / 25); } catch (e) { FAIL(id + ': throw luc complete-tick: ' + e.message); break; }
    guard++;
  }
  info = api.debug.info();
  ok(info.phase === 'idle', id + ': sau complete phase=' + info.phase + ' (cap ' + (guard / 25).toFixed(0) + 's)');
  ok(info.done.indexOf(id) >= 0, id + ': KHONG nam trong done sau complete');

  // -- scene tra ve dung trang cu
  const finalCount = countDesc(scene);
  ok(finalCount === baseCount, id + ': scene con ' + finalCount + ' object (base ' + baseCount + ') — con prop son');
  // Ask the scene graph, not the remove() log: parent.remove(obj) bypasses the proxy.
  const inScene = (o) => { for (let p = o; p; p = p.parent) if (p === realScene) return true; return false; };
  const leftover = adds.slice(firstMark).filter(inScene);
  ok(leftover.length === 0, id + ': ' + leftover.length + ' object add trong mission khong bi remove');
  // -- khong con gui vao vehicle
  ok(pState.vehicle === prevVehicle, id + ': story.js doi vehicle object');
  ok(veh.group.children.length === 0, id + ': con ' + veh.group.children.length + ' object dinh tren xe');
  row.carried = carried;
  console.log('    ' + id + ': da gan len xe ' + carried + ' object, con lai ' + veh.group.children.length);
  pState.onFoot = true; pState.vehicle = null; pState.speed = 0;

  // -- route: Dijkstra giua giver va targets
  // Thu tu: neu toan bo union xuat hien cung 1 snapshot -> gan nhau nhat (greedy);
  // neu tang dan theo thoi gian -> thu tu xuat hien.
  let pts = [];
  if (union.list.length > 1) {
    const lastSnap = snapshots[snapshots.length - 1] || [];
    const allInLast = union.list.every((p) => lastSnap.indexOf(keyOf(p.x, p.z)) >= 0);
    if (allInLast) {
      // greedy nearest-neighbor tu giver
      const pool = union.list.slice();
      let cx = gp ? gp.x : pState.x, cz = gp ? gp.z : pState.z;
      while (pool.length) {
        let bi = 0, bd = Infinity;
        for (let i = 0; i < pool.length; i++) {
          const d = Math.hypot(pool[i].x - cx, pool[i].z - cz);
          if (d < bd) { bd = d; bi = i; }
        }
        pts.push(pool[bi]);
        cx = pool[bi].x; cz = pool[bi].z;
        pool.splice(bi, 1);
      }
    } else {
      pts = union.list.slice();
    }
  } else if (union.list.length === 1) {
    pts = union.list.slice();
  }
  let routeM = 0, flyM = 0, routeOk = true;
  if (gp) {
    let ax = gp.x, az = gp.z;
    for (const p of pts) {
      const d = roadDist(ax, az, p.x, p.z);
      if (!isFinite(d)) { routeOk = false; FAIL(id + ': KHONG co duong di tu (' + ax.toFixed(0) + ',' + az.toFixed(0) + ') den (' + p.x.toFixed(0) + ',' + p.z.toFixed(0) + ')'); }
      routeM += isFinite(d) ? d : 0;
      flyM += Math.hypot(p.x - ax, p.z - az);
      ax = p.x; az = p.z;
    }
  }
  const needMs = dl && routeOk && isFinite(routeM) ? routeM / dl : null;
  if (needMs != null && needMs > 12) WARN(id + ': can trung binh ' + needMs.toFixed(1) + ' m/s (' + routeM.toFixed(0) + 'm / ' + dl.toFixed(0) + 's) > 12 m/s');
  if (pts.length) {
    let far = 0;
    for (const p of pts) far = Math.max(far, Math.hypot(p.x - (gp ? gp.x : 0), p.z - (gp ? gp.z : 0)));
    if (far < 10) WARN(id + ': diem xa nhat chi ' + far.toFixed(1) + 'm khoi diem dau — nhiem vu tinh/tai cho (co le hop le)');
  }
  row.routeM = routeOk ? routeM : 'INF';
  row.flyM = flyM;
  row.needMs = needMs;
  row.targets = union.list.length;
  rows.push(row);
  console.log('    ' + id + ': targets=' + union.list.length + ' road=' + (routeOk ? routeM.toFixed(0) + 'm' : 'INF') + ' fly=' + flyM.toFixed(0) + 'm' + (needMs ? ' need=' + needMs.toFixed(1) + 'm/s' : '') + ' driver=' + row.driver);
}

// ---------------------------------------------------------------- Bang tong
console.log('\n================ BANG TONG (thuc thi ' + el() + ') ================');
console.log('id       ch  type          targets  road    fly     need(m/s)  driver              giver/spot');
for (const r of rows) {
  console.log(
    r.id.padEnd(9) + ' ' + String(r.ch).padEnd(4) + ' ' + String(r.type).padEnd(14) + ' ' +
    String(r.targets).padStart(4) + '   ' + (r.routeM === 'INF' ? 'INF' : r.routeM.toFixed(0).padStart(5) + 'm').padEnd(8) + ' ' +
    r.flyM.toFixed(0).padStart(5) + 'm  ' +
    (r.needMs != null ? (r.needMs.toFixed(1)).padStart(5) : '    -').padEnd(6) + '  ' +
    String(r.driver).padEnd(20) + ' ' + r.giver + '/' + r.spot
  );
}
console.log('--------------------------------------------------------------------------');
console.log('Missions chay xong: ' + rows.length + '/' + missions.length + ' · fails=' + fails.length + ' · warns=' + warns.length);
if (warns.length) {
  console.log('\nCANCE WARNINGS:');
  for (const w of warns) console.log('  - ' + w);
}
if (fails.length) {
  console.log('\nFAILURES:');
  for (const f of fails) console.log('  - ' + f);
  console.log('\nKET QUA: FAIL (' + fails.length + ')');
  process.exit(1);
}
console.log('\nKET QUA: PASS — ' + rows.length + ' missions, 0 fail, ' + warns.length + ' warn, ' + el());
process.exit(0);