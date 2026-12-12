// pc05.js — PC05 (WAVE 18): Old Quarter shop fronts, ground floor.
// Rolled steel shutters (half open / rolled up by day, shut at night by the
// game clock), hanging goods, glass display counters, step + shoe racks.
// Data: assets/osm/pho_co/PC05.json — baked world anchors (offline gen from
// streets.json chords + tile building facades; 0 items on roadways, >=1 m
// clear pavement, alley mouths kept clear). Schema:
//   streets:[{name,slug,center,radius,items:[[kind,x,z,yawDeg,w?],...]}]
//   kind 0 shutter (w = width m), 1 hanging, 2 counter, 3 step+shoe rack.
// Registry: pho_co/index.js (PC01 contract). ONE import line added there.
// Draws: 4 InstancedMeshes (one per kind) — within the 6-call budget.
// Atlas: 4 shared cells (shutter steel / hanging fabric / glass / wood).
import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const AREA = { x: -262, z: -572, r: 800 }; // bounding circle of old_quarter poly
const STREAM_R = 430; // instance-streaming radius inside the loaded module (m)
const MOVE_RE = 40;   // re-stream once the player has moved this far (m)
const OPEN_A = 0.02, OPEN_B = 0.54; // day = open window of dayT (0 rise .5 set)
const SHUT_OPEN = { h: 0.5, yc: 2.95 };  // rolled up under the lintel
const SHUT_SHUT = { h: 2.6, yc: 1.35 };  // pulled down over the shop front

const DBG = (typeof window !== 'undefined')
  ? (window.__pc05 = { state: 'init', errors: [], counts: null, active: null, shut: null, draws: 4 })
  : null;

// Deferred registration: pho_co/index.js imports THIS file and the bottom
// import lines are HOISTED (module body runs before the registry body). The
// registry is TDZ-safe since the 2026-12-11 lazy-modStore re-cut; queueMicrotask
// keeps this module working on BOTH registry revisions (const MODS / modStore).
const MOD = { id: 'PC05', area: AREA, build };
if (typeof queueMicrotask === 'function') queueMicrotask(() => { try { registerPhoCo(MOD); } catch (e) { if (DBG) DBG.errors.push('reg:' + e.message); } });
else if (typeof setTimeout === 'function') setTimeout(() => registerPhoCo(MOD), 0);

// ---- atlas cell art (256px canvases, registry-owned) -------------------------
function drawShutter(g, c) {
  g.fillStyle = '#77848d'; g.fillRect(0, 0, c, c);
  for (let y = 0; y < c; y += 16) { // corrugation
    g.fillStyle = (y / 16) % 2 ? '#8b979f' : '#65727b'; g.fillRect(0, y, c, 8);
    g.fillStyle = 'rgba(40,48,54,.55)'; g.fillRect(0, y + 14, c, 2);
  }
  g.fillStyle = 'rgba(122,74,44,.35)'; // rust spots (deterministic)
  for (let i = 0; i < 26; i++) { const x = (i * 97) % c, y = (i * 61) % c; g.fillRect(x, y, 3 + (i % 4), 2 + (i % 3)); }
}
function drawHanging(g, c) {
  const cols = ['#b3543f', '#d9c7a3', '#5a7d5a', '#c9a24b', '#8a4f6d'];
  for (let x = 0, i = 0; x < c; x += 32, i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(x, 0, 32, c); }
  g.fillStyle = 'rgba(30,26,20,.25)';
  for (let i = 0; i < 40; i++) g.fillRect((i * 53) % c, (i * 89) % c, 2, 6); // wear
}
function drawCounter(g, c) {
  g.fillStyle = '#6b4a32'; g.fillRect(0, 0, c, c); // wood frame
  g.fillStyle = '#9db9be'; g.fillRect(14, 14, c - 28, c - 28); // glass
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 10;
  g.beginPath(); g.moveTo(30, c - 30); g.lineTo(c - 30, 30); g.stroke(); // highlight
  g.fillStyle = 'rgba(60,44,30,.8)'; g.fillRect(0, c - 26, c, 26); // plinth
}
function drawWood(g, c) {
  g.fillStyle = '#8a6240'; g.fillRect(0, 0, c, c);
  for (let y = 0; y < c; y += 42) {
    g.fillStyle = 'rgba(58,38,22,.6)'; g.fillRect(0, y, c, 3);
    g.fillStyle = 'rgba(160,120,80,.25)'; g.fillRect(0, y + 20, c, 2);
  }
}
const CELL_DRAW = [drawShutter, drawHanging, drawCounter, drawWood];
const KIND_NAME = ['shutter', 'hanging', 'counter', 'rack'];

// ---- geometry helpers ---------------------------------------------------------
function white(THREE, geo) {
  const n = geo.attributes.position.count;
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  return geo;
}
function remapUV(geo, r) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    uv.setXY(i, r.u0 + u * (r.u1 - r.u0), r.v0 + v * (r.v1 - r.v0));
  }
  uv.needsUpdate = true;
  return geo;
}
// module-level cache: geometries + materials survive build/unload cycles
// (registry disposes InstancedMesh buffers and handle.geos, NOT these).
let CACHE = null;
function ensureCache(THREE, atlas) {
  if (CACHE) return CACHE;
  const cells = CELL_DRAW.map((fn) => atlas.alloc(fn)); // null => kind skipped
  const B = (w, h, d) => white(THREE, new THREE.BoxGeometry(w, h, d));
  const geos = [];
  if (cells[0]) { const g = B(1, 1, 0.1); g.translate(0, 0, 0.05); geos[0] = remapUV(g, cells[0]); }
  if (cells[1]) { const g = B(1, 1, 0.06); g.translate(0, 0, 0.03); geos[1] = remapUV(g, cells[1]); }
  if (cells[2]) { const g = B(1.3, 1.0, 0.5); g.translate(0, 0, 0.25); geos[2] = remapUV(g, cells[2]); }
  if (cells[3]) {
    const step = B(1.1, 0.16, 0.42); step.translate(-0.15, 0.08, 0.21);
    const shoe = B(0.5, 0.42, 0.34); shoe.translate(0.62, 0.21, 0.17);
    const g = mergeGeometries([step.toNonIndexed(), shoe.toNonIndexed()], false);
    geos[3] = remapUV(white(THREE, g), cells[3]);
  }
  const mats = geos.map((g) => (g ? atlas.material() : null));
  CACHE = { cells, geos, mats };
  return CACHE;
}

// ---- per-instance tint (seeded, faded old-quarter palette) --------------------
function tintFor(THREE, kind, i) {
  const h = (i * 2654435761) >>> 0;
  const c = new THREE.Color();
  if (kind === 0) c.setHSL(0.55 + ((h % 7) - 3) * 0.004, 0.06 + (h % 5) * 0.01, 0.5 + ((h >> 3) % 9) * 0.02);
  else if (kind === 1) { const pal = [0xb3543f, 0xd9c7a3, 0x5a7d5a, 0xc9a24b, 0x8a4f6d]; c.setHex(pal[(h >> 5) % pal.length]).multiplyScalar(0.85 + ((h >> 9) % 6) * 0.05); }
  else if (kind === 2) c.setHSL(0.09, 0.12, 0.72 + ((h >> 4) % 5) * 0.03);
  else c.setHSL(0.07 + ((h >> 6) % 5) * 0.004, 0.32, 0.4 + ((h >> 8) % 7) * 0.03);
  return c;
}

// ---- module state -------------------------------------------------------------
function build(ctx) {
  const { THREE, colliders } = ctx;
  const group = new THREE.Group();
  group.name = 'pc05-shopfronts';
  const cols = []; // returned BY REFERENCE — pushed when data lands; the
                   // registry snapshots h.cols but removes THIS array on unload
  const st = { data: null, items: [[], [], [], []], meshes: [null, null, null, null], lastX: 1e9, lastZ: 1e9, shut: null };
  let cache;
  try { cache = ensureCache(THREE, ctx.atlas); } catch (e) { if (DBG) DBG.errors.push('atlas:' + String((e && e.message) || e).slice(0, 160)); cache = { cells: [null, null, null, null], geos: [], mats: [] }; }

  ctx.load('pho_co/PC05.json').then((data) => {
    if (!group.parent) return; // unloaded before data landed — drop everything
    st.data = data;
    for (const s of data.streets) for (const it of s.items) {
      const k = it[0];
      if (k < 0 || k > 3 || !cache.geos[k]) continue;
      st.items[k].push({ x: it[1], z: it[2], yaw: (it[3] * Math.PI) / 180, w: it[4] || 2.6, i: st.items[k].length });
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
    for (let k = 0; k < 4; k++) {
      const items = st.items[k];
      if (!items.length || !cache.geos[k]) continue;
      const im = new THREE.InstancedMesh(cache.geos[k], cache.mats[k], items.length);
      im.name = 'pc05-' + KIND_NAME[k];
      im.frustumCulled = false;
      for (let i = 0; i < items.length; i++) {
        const o = items[i];
        eul.set(0, o.yaw, 0); q.setFromEuler(eul);
        const shut = k === 0 ? SHUT_SHUT : null;
        const h = k === 0 ? (st.shut ? shut.h : SHUT_OPEN.h) : 1;
        const yc = k === 0 ? (st.shut ? shut.yc : SHUT_OPEN.yc) : (k === 1 ? 2.4 : k === 2 ? 0.5 : 0);
        pv.set(o.x, yc, o.z);
        sv.set(k === 0 ? o.w : 1, k === 0 ? h : (k === 1 ? 1.2 : 1), 1);
        if (k === 1) { sv.x = 0.85; sv.y = 1.2; }
        m4.compose(pv, q, sv);
        im.setMatrixAt(i, m4);
        im.setColorAt(i, tintFor(THREE, k, o.i));
        if (k >= 2) { // solid ground items get colliders (conservative AABB)
          const he = k === 2 ? 0.72 : 0.78, hh = k === 2 ? 1.0 : 0.45;
          const col = colliders.add([o.x - he, 0, o.z - he], [o.x + he, hh, o.z + he]);
          if (col) cols.push(col);
        }
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      st.meshes[k] = im;
      group.add(im);
    }
    st.lastX = 1e9; st.lastZ = 1e9; // force a full stream on first tick
    if (DBG) { DBG.state = 'built'; DBG.counts = st.items.map((a) => a.length); }
  }).catch((e) => { if (DBG) { DBG.state = 'datafail'; DBG.errors.push(String((e && e.message) || e).slice(0, 120)); } });

  function writeAll(x, z) {
    const shutNow = st.shut;
    for (let k = 0; k < 4; k++) {
      const im = st.meshes[k]; if (!im) continue;
      const items = st.items[k];
      let n = 0;
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
      for (const o of items) {
        const dx = o.x - x, dz = o.z - z;
        if (dx * dx + dz * dz > STREAM_R * STREAM_R) continue;
        eul.set(0, o.yaw, 0); q.setFromEuler(eul);
        const h = k === 0 ? (shutNow ? SHUT_SHUT.h : SHUT_OPEN.h) : 1;
        const yc = k === 0 ? (shutNow ? SHUT_SHUT.yc : SHUT_OPEN.yc) : (k === 1 ? 2.4 : 0.5);
        pv.set(o.x, yc, o.z);
        sv.set(k === 0 ? o.w : (k === 1 ? 0.85 : 1), k === 0 ? h : (k === 1 ? 1.2 : 1), 1);
        m4.compose(pv, q, sv);
        im.setMatrixAt(n, m4);
        n++;
      }
      im.count = n;
      im.instanceMatrix.needsUpdate = true;
    }
    if (DBG) { DBG.active = st.meshes.map((m) => (m ? m.count : 0)); }
  }

  const tick = (t, x, z) => {
    if (!st.data || typeof x !== 'number') return;
    const GH = (typeof window !== 'undefined') ? window.GH : null;
    const dayT = (GH && GH.state && typeof GH.state.dayT === 'number') ? GH.state.dayT : ((t / 900) % 1);
    const shut = !(dayT >= OPEN_A && dayT <= OPEN_B);
    const moved = Math.hypot(x - st.lastX, z - st.lastZ) > MOVE_RE;
    if (st.shut !== shut || moved) {
      st.shut = shut; st.lastX = x; st.lastZ = z;
      if (DBG) DBG.shut = shut;
      writeAll(x, z);
    }
  };

  if (DBG) DBG.state = 'building';
  return { group, cols, draws: 4, geos: [], tick };
}