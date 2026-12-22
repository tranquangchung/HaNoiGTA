// osm_city.js — real-Hanoi city streamed from OpenStreetMap tiles (?map=osm).
// buildOsmCity(THREE, opts) -> Promise<city> with the same contract as 20_city's
// buildCity: group, colliders, roads{nodes,edges,nearest,randomPoint}, pois,
// roadMat/shopMat, nightU, waterAt/groundY/shoreNear, update(h,t,camPos).
// Tiles (assets/osm/t_*.json, 500 m grid) stream around the camera; bridges,
// ground and the road graph are static. Data: (c) OpenStreetMap contributors, ODbL.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SpatialHash } from './20_city.js';
import { KIT, mulberry32 } from '../core/00_const.js';
import { makeTextures, makePBR } from './21_textures.js';

const TILE = 500;
// classes drawn as pavement ribbons instead of asphalt (narrow / non-motor)
const RENDER_ONLY = new Set(['footway', 'path', 'steps', 'cycleway', 'track', 'bridleway']);
// per-class deck height: keeps overlapping ribbons from z-fighting at junctions
const ROAD_Y = {
  motorway: 0.10, trunk: 0.095, primary: 0.09, secondary: 0.085, tertiary: 0.08,
  unclassified: 0.075, residential: 0.07, living_street: 0.065, service: 0.06,
  pedestrian: 0.055, cycleway: 0.048, track: 0.048, bridleway: 0.048,
  footway: 0.045, path: 0.042, steps: 0.042,
};
const WATER_COL = { lake: 0x3a7d6e, reservoir: 0x2e6f6a, river: 0x2e6f6a, pond: 0x3a7d6e };
const GREEN_COL = { park: 0x6fa050, garden: 0x7fae5e, grass: 0x77a556, forest: 0x4f7a3a };
const RAIL_COL = 0x4a4b50;

function hash01(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}

// hex -> [r,g,b] 0..1, lerped toward white and multiplied by a variation factor
function tintCol(hex, lerpW, vary) {
  let r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
  r = Math.min(1, (r + (1 - r) * lerpW) * vary);
  g = Math.min(1, (g + (1 - g) * lerpW) * vary);
  b = Math.min(1, (b + (1 - b) * lerpW) * vary);
  return [r, g, b];
}

const arr = () => ({ pos: [], nrm: [], uv: [], col: [], idx: [] });

// flat ribbon along a polyline; pts [[x,z]] or [[x,z,y]]; yAt number|fn(i,p)
function pushRibbon(A, pts, width, yAt, uvScale) {
  const n = pts.length;
  if (n < 2 || !(width > 0)) return;
  const hw = width / 2, base = A.pos.length / 3;
  let u = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[i > 0 ? i - 1 : 0], r = pts[i < n - 1 ? i + 1 : n - 1];
    let dx = r[0] - q[0], dz = r[1] - q[1];
    const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;
    if (i > 0) u += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) / (uvScale || 6);
    const y = typeof yAt === 'function' ? yAt(i, p) : yAt;
    const nx = -dz * hw, nz = dx * hw;
    A.pos.push(p[0] + nx, y, p[1] + nz, p[0] - nx, y, p[1] - nz);
    A.nrm.push(0, 1, 0, 0, 1, 0);
    A.uv.push(u, 0, u, 1);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = base + i * 2;
    // reversed winding: faces up (matches the +Y normal attribute) so
    // DoubleSide backface normal-flip keeps roads/water lit from above
    A.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
}

// triangulated flat polygon (water / green / roof); ring [[x,z],...], col [r,g,b]
function pushRing(A, ring, y, col, THREE) {
  if (!ring || ring.length < 3) return;
  const pts2 = [];
  for (const p of ring) pts2.push(new THREE.Vector2(p[0], p[1]));
  let tris;
  try { tris = THREE.ShapeUtils.triangulateShape(pts2, []); } catch (e) { return; }
  const base = A.pos.length / 3;
  for (const p of ring) {
    A.pos.push(p[0], y, p[1]);
    A.nrm.push(0, 1, 0);
    A.uv.push(0, 0);
    A.col.push(col[0], col[1], col[2]);
  }
  // earcut via triangulateShape emits winding that maps to -Y here: flip
  for (const t of tris) A.idx.push(base + t[0], base + t[2], base + t[1]);
}

// building walls: quads UV-mapped into facadeAtlas cells (4x4 grid, cells 0-3
// = tube-house facade with windows; cell = integer 0..15), vertex-colour tint
function pushWall(A, ring, h, ci, col) {
  const n = ring.length;
  if (n < 3 || !(h > 0.5)) return;
  const closed = Math.hypot(ring[0][0] - ring[n - 1][0], ring[0][1] - ring[n -1][1]) < 0.05;
  const m = Math.max(1, Math.round(h / 16)), bandH = h / m;
  const ucol = ci % 4, vrow = 3 - Math.floor(ci / 4), ins = 0.006;
  const u0 = ucol * 0.25 + ins, u1 = (ucol + 1) * 0.25 - ins;
  const v0 = vrow * 0.25 + ins, v1 = (vrow + 1) * 0.25 - ins;
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= n; cz /= n;
  let sa = 0; // signed area decides whether the raw quad winding faces outward
  for (let i = 0; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    sa += p[0] * q[1] - q[0] * p[1];
  }
  const rev = sa > 0;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % n];
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.3) continue;
    let nx = dz / len, nz = -dx / len;               // outward normal (away from centroid)
    if (nx * ((p0[0] + p1[0]) / 2 - cx) + nz * ((p0[1] + p1[1]) / 2 - cz) < 0) { nx = -nx; nz = -nz; }
    const ns = Math.max(1, Math.round(len / 10));    // keep window aspect ~constant
    for (let s = 0; s < ns; s++) {
      const t0 = s / ns, t1 = (s + 1) / ns;
      const xa = p0[0] + dx * t0, za = p0[1] + dz * t0;
      const xb = p0[0] + dx * t1, zb = p0[1] + dz * t1;
      for (let b = 0; b < m; b++) {
        const y0 = b * bandH, y1 = (b + 1) * bandH;
        const base = A.pos.length / 3;
        A.pos.push(xa, y0, za, xb, y0, zb, xb, y1, zb, xa, y1, za);
        for (let k = 0; k < 4; k++) A.nrm.push(nx, 0, nz);
        A.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
        for (let k = 0; k < 4; k++) A.col.push(col[0], col[1], col[2]);
        if (rev) A.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
        else A.idx.push(base, base + 1, base + 2, base, base + 1, base + 3);
      }
    }
  }
}

export function buildTileMeshes(THREE, mats, data, colliders) {
  const group = new THREE.Group();
  const meshes = [];
  const add = (A, mat, noCast) => {
    if (!A.idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
    if (A.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(A.col, 3));
    g.setIndex(A.idx);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.userData.noCast = !!noCast;
    group.add(m); meshes.push(m);
  };
  const roadA = arr(), paveA = arr(), railA = arr();
  const waterA = arr(), greenA = arr(), wallA = arr(), roofA = arr();
  for (const r of data.roads || []) {
    const y = ROAD_Y[r.cls] !== undefined ? ROAD_Y[r.cls] : 0.06;
    pushRibbon(RENDER_ONLY.has(r.cls) ? paveA : roadA, r.pts, r.width || 5, y, 6);
  }
  for (const r of data.rail || []) pushRibbon(railA, r.pts, 4.5, 0.065, 6);
  const cCol = {};
  const colOf = (hex) => cCol[hex] || (cCol[hex] = tintCol(hex, 0, 1));
  for (const w of data.water || []) pushRing(waterA, w.ring, 0.02, colOf(WATER_COL[w.kind] || WATER_COL.lake), THREE);
  for (const g of data.green || []) pushRing(greenA, g.ring, 0.035, colOf(GREEN_COL[g.kind] || GREEN_COL.park), THREE);
  const facades = KIT.facade || [0xc9b280];
  for (const b of data.buildings || []) {
    const h = Math.max(2, b.h || 10);
    const r0 = b.ring && b.ring[0] ? b.ring[0] : [0, 0];
    const h1 = hash01(r0[0].toFixed(1) + ':' + r0[1].toFixed(1) + ':' + h.toFixed(1));
    const h2 = hash01('r' + r0[0].toFixed(1) + ':' + r0[1].toFixed(1));
    const ci = Math.floor(h1 * 4) % 4;
    const tint = tintCol(facades[Math.floor(h2 * 997) % facades.length], 0.5, 0.9 + 0.2 * h1);
    pushWall(wallA, b.ring, h, ci, tint);
    const roofHex = h2 < 0.6 ? (KIT.roofGray || 0x6d6f74) : h2 < 0.85 ? (KIT.roofTile || 0xb3552f) : 0x55575c;
    pushRing(roofA, b.ring, h, tintCol(roofHex, 0, 0.9 + 0.2 * h1), THREE);
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (const p of b.ring || []) {
      if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0];
      if (p[1] < minz) minz = p[1]; if (p[1] > maxz) maxz = p[1];
    }
    if (colliders && maxx - minx > 1.5 && maxz - minz > 1.5)
      colliders.add([minx + 0.25, 0, minz + 0.25], [maxx - 0.25, h, maxz - 0.25]);
  }
  add(roadA, mats.road, true); add(paveA, mats.pave, true); add(railA, mats.rail, true);
  add(waterA, mats.water, true); add(greenA, mats.green, true);
  add(wallA, mats.wall, false); add(roofA, mats.roof, false);
  return { group, geos: meshes.map((m) => m.geometry) };
}

// ---------- geometry / query helpers ----------
function gridAdd(g, cell, x0, z0, x1, z1, val) {
  const i0 = Math.floor(x0 / cell), i1 = Math.floor(x1 / cell);
  const j0 = Math.floor(z0 / cell), j1 = Math.floor(z1 / cell);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const k = i + ',' + j;
    let a = g.get(k);
    if (!a) { a = []; g.set(k, a); }
    a.push(val);
  }
}
const gridGet = (g, cell, x, z) => g.get(Math.floor(x / cell) + ',' + Math.floor(z / cell));

function ptInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function segDist2(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const L2 = dx * dx + dz * dz;
  let t = L2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + dx * t - px, qz = az + dz * t - pz;
  return { d2: qx * qx + qz * qz, t };
}

function mkMesh(THREE, A, mat, noCast) {
  if (!A.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
  if (A.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(A.col, 3));
  g.setIndex(A.idx);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.userData.noCast = !!noCast;
  return m;
}

// ---------- main entry ----------
export async function buildOsmCity(THREE, opts) {
  opts = opts || {};
  const rng = opts.rng || mulberry32(11);
  const lowfx = typeof location !== 'undefined' && new URLSearchParams(location.search).has('lowfx');
  const LOAD_R = lowfx ? 1 : 2, UNLOAD_R = lowfx ? 2 : 3;
  const get = (f) => fetch('assets/osm/' + f).then((r) => {
    if (!r.ok) throw new Error('osm: cannot load ' + f + ' (HTTP ' + r.status + ')');
    return r.json();
  });
  const [index, graph, nav] = await Promise.all([get('index.json'), get('graph.json'), get('nav.json')]);

  const TX = makeTextures(THREE);
  const PBR = makePBR(THREE);
  const pAsph = PBR.set('asphalt_proc'), pPave = PBR.set('brick_pavement_02');
  const DS = THREE.DoubleSide;
  // LOI #51: flat tone until each jpg decodes; attachTo binds maps on load
  const mats = {
    road: new THREE.MeshStandardMaterial({ color: pAsph.flat, roughness: 1, metalness: 0, side: DS }),
    pave: new THREE.MeshStandardMaterial({ color: pPave.flat, roughness: 1, metalness: 0, side: DS }),
    wall: new THREE.MeshStandardMaterial({ map: TX.facadeAtlas, vertexColors: true, roughness: 1, metalness: 0, side: DS }),
    roof: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: DS }),
    water: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.05, side: DS }),
    green: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: DS }),
    rail: new THREE.MeshStandardMaterial({ color: RAIL_COL, roughness: 0.7, metalness: 0.3, side: DS }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 0.9, metalness: 0 }),
    ground: new THREE.MeshStandardMaterial({ color: 0x6f7d5a, roughness: 0.96, metalness: 0 }),
  };
  pAsph.attachTo(mats.road, 0xffffff);
  pPave.attachTo(mats.pave, 0xc4b8a4);   // warm lift: the paver map is dark
  const shopMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8, metalness: 0 });
  const group = new THREE.Group();
  group.name = 'city-osm';
  const colliders = new SpatialHash(24);

  // ground plane (world bounds + margin)
  const wb = index.world || { x0: -5000, z0: -5200, x1: 1900, z1: 2100 };
  const groundG = new THREE.PlaneGeometry(wb.x1 - wb.x0 + 800, wb.z1 - wb.z0 + 800);
  groundG.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundG, mats.ground);
  ground.position.set((wb.x0 + wb.x1) / 2, 0, (wb.z0 + wb.z1) / 2);
  ground.userData.noCast = true;
  group.add(ground);

  // water rings -> grid (also used for pier placement + shoreNear)
  const wGrid = new Map();
  for (const w of nav.water || []) {
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (const p of w.ring || []) {
      if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0];
      if (p[1] < minz) minz = p[1]; if (p[1] > maxz) maxz = p[1];
    }
    if (maxx > minx) gridAdd(wGrid, 250, minx, minz, maxx, maxz, w);
  }
  function isWater(x, z) {
    const cell = gridGet(wGrid, 250, x, z);
    if (!cell) return false;
    for (const w of cell) if (ptInRing(x, z, w.ring)) return true;
    return false;
  }

  // bridges (global, from nav.json — tiles exclude bridge ways)
  const bridgeSegs = [];
  const bRoadA = arr(), bPaveA = arr(), pierGeos = [];
  for (const br of nav.bridges || []) {
    pushRibbon(br.drivable ? bRoadA : bPaveA, br.pts, br.w || 6, (i, p) => p[2], 6);
    if (!br.drivable) continue;
    for (let i = 0; i < br.pts.length - 1; i++)
      bridgeSegs.push({ ax: br.pts[i][0], az: br.pts[i][1], bx: br.pts[i + 1][0], bz: br.pts[i + 1][1], ay: br.pts[i][2], by: br.pts[i + 1][2], w: br.w || 6 });
    let carried = 0, next = 45;
    for (let i = 0; i < br.pts.length - 1; i++) {
      const p = br.pts[i], q = br.pts[i + 1];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (L <= 0) continue;
      while (carried + L >= next) {
        const t = (next - carried) / L;
        const x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t;
        const y = p[2] + (q[2] - p[2]) * t;
        if (y > 2.5 && isWater(x, z)) {
          const g = new THREE.BoxGeometry(2.2, y + 0.5, 2.2);
          g.translate(x, (y + 0.5) / 2 - 0.5, z);
          pierGeos.push(g);
        }
        next += 45;
      }
      carried += L;
    }
  }
  const bGrid = new Map();
  bridgeSegs.forEach((s, i) => gridAdd(bGrid, 50,
    Math.min(s.ax, s.bx) - 8, Math.min(s.az, s.bz) - 8,
    Math.max(s.ax, s.bx) + 8, Math.max(s.az, s.bz) + 8, i));
  function bridgeYAt(x, z) {
    const cell = gridGet(bGrid, 50, x, z);
    if (!cell) return null;
    let best = null, bd = Infinity;
    for (const i of cell) {
      const s = bridgeSegs[i];
      const r = segDist2(x, z, s.ax, s.az, s.bx, s.bz);
      const lim = (s.w || 6) / 2 + 2;
      if (r.d2 <= lim * lim && r.d2 < bd) { bd = r.d2; best = s.ay + (s.by - s.ay) * r.t; }
    }
    return best;
  }
  for (const m of [mkMesh(THREE, bRoadA, mats.road, false), mkMesh(THREE, bPaveA, mats.pave, false)])
    if (m) group.add(m);
  if (pierGeos.length) {
    const pm = mergeGeometries(pierGeos, false);
    if (pm) group.add(new THREE.Mesh(pm, mats.concrete));
    for (const g of pierGeos) g.dispose();
  }

  // world-edge colliders (keep the player inside the map)
  colliders.add([wb.x0 - 60, 0, wb.z0 - 60], [wb.x0, 40, wb.z1 + 60]);
  colliders.add([wb.x1, 0, wb.z0 - 60], [wb.x1 + 60, 40, wb.z1 + 60]);
  colliders.add([wb.x0 - 60, 0, wb.z0 - 60], [wb.x1 + 60, 40, wb.z0]);
  colliders.add([wb.x0 - 60, 0, wb.z1], [wb.x1 + 60, 40, wb.z1 + 60]);

  // ---- road graph (traffic/pedestrian contract) ----
  const nodes = (graph.nodes || []).map((n) => ({ x: n.x, z: n.z, type: n.t || 'p' }));
  const edges = (graph.edges || []).map((e) => ({ a: e.a, b: e.b, kind: e.kind || 'street', w: e.w || 7, oneway: e.oneway, bridge: e.bridge }));
  const ECELL = 60;
  const edgeGrid = new Map();
  edges.forEach((e, i) => {
    const a = nodes[e.a], b = nodes[e.b];
    if (!a || !b) return;
    gridAdd(edgeGrid, ECELL, Math.min(a.x, b.x) - 1, Math.min(a.z, b.z) - 1, Math.max(a.x, b.x) + 1, Math.max(a.z, b.z) + 1, i);
  });
  function nearest(x, z) {
    let best = -1, bd = Infinity, bt = 0;
    const ci = Math.floor(x / ECELL), cj = Math.floor(z / ECELL);
    for (let ring = 0; ring <= 5 && best < 0; ring++) {
      for (let di = -ring; di <= ring; di++) for (let dj = -ring; dj <= ring; dj++) {
        if (ring && Math.max(Math.abs(di), Math.abs(dj)) !== ring) continue;
        const cell = edgeGrid.get((ci + di) + ',' + (cj + dj));
        if (!cell) continue;
        for (const i of cell) {
          const e = edges[i], a = nodes[e.a], b = nodes[e.b];
          const r = segDist2(x, z, a.x, a.z, b.x, b.z);
          if (r.d2 < bd) { bd = r.d2; best = i; bt = r.t; }
        }
      }
      if (best >= 0 && bd < (ring * ECELL) * (ring * ECELL)) break;
    }
    if (best < 0) return { x, z, d: 1e9, i: -1 };
    const e = edges[best], a = nodes[e.a], b = nodes[e.b];
    return { x: a.x + (b.x - a.x) * bt, z: a.z + (b.z - a.z) * bt, d: Math.sqrt(bd), i: best };
  }
  const cumLen = [];
  let totalLen = 0;
  edges.forEach((e) => {
    const a = nodes[e.a], b = nodes[e.b];
    if (a && b) totalLen += Math.hypot(b.x - a.x, b.z - a.z);
    cumLen.push(totalLen);
  });
  function randomPoint(r) {
    if (!totalLen) return null;
    const target = r() * totalLen;
    let lo = 0, hi = cumLen.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cumLen[mid] < target) lo = mid + 1; else hi = mid; }
    const e = edges[lo], a = nodes[e.a], b = nodes[e.b];
    if (!a || !b) return null;
    const t = r(), dx = b.x - a.x, dz = b.z - a.z;
    const L = Math.hypot(dx, dz) || 1;
    const j = (r() - 0.5) * (e.w || 7) * 0.6;
    return { x: a.x + dx * t + (-dz / L) * j, z: a.z + dz * t + (dx / L) * j };
  }

  // ---- water / ground queries ----
  function waterAt(x, z, y) {
    if (y !== undefined && y > 2.2 && bridgeYAt(x, z) !== null) return false; // standing on a deck
    return isWater(x, z);
  }
  function groundY(x, z) {
    const y = bridgeYAt(x, z);
    return y !== null ? y : 0;
  }
  function shoreNear(x, z) {
    const cell = gridGet(wGrid, 250, x, z);
    let bx = x, bz = z, bd = Infinity;
    if (cell) for (const w of cell) {
      const ring = w.ring || [];
      for (let i = 0; i < ring.length - 1; i++) {
        const r = segDist2(x, z, ring[i][0], ring[i][1], ring[i + 1][0], ring[i + 1][1]);
        if (r.d2 < bd) {
          bd = r.d2;
          bx = ring[i][0] + (ring[i + 1][0] - ring[i][0]) * r.t;
          bz = ring[i][1] + (ring[i + 1][1] - ring[i][1]) * r.t;
        }
      }
    }
    return { x: bx, z: bz };
  }

  // ---- pois (derived landmarks from build.mjs) ----
  const d = nav.derived || {};
  const pois = {
    start: nav.spawn
      ? { x: nav.spawn.x, z: nav.spawn.z, heading: nav.spawn.heading || 0 }
      : { x: 0, z: -260, heading: 0 },
    oqCenter: d.oqCenter || { x: 0, z: -420 },
    ngocSon: d.ngocSon || null,
    huc: d.huc || null,
    // Tháp Rùa: named OSM node, else the south-lake spot of the real islet
    turtle: d.turtle || (d.lake ? { x: d.lake.x, z: Math.round((d.lake.z + d.lake.rz * 0.45) * 10) / 10 } : null),
    trainSt: d.trainSt || null,
    tayLake: d.tayLake || null,
    longBien: d.longBien || null,
    baDinh: d.baDinh || null,
    lake: d.lake || null,
    lanterns: d.lanterns || [],
    marketSpots: d.marketSpots || [],
    stoolSpots: d.stoolSpots || [],
    trainCafes: d.trainCafes || [],
  };

  // ---- ODbL attribution, always on screen ----
  const attribution = index.attribution || '© OpenStreetMap contributors';
  if (typeof document !== 'undefined' && !document.getElementById('osmAttr')) {
    const el = document.createElement('div');
    el.id = 'osmAttr';
    el.textContent = attribution;
    el.style.cssText = 'position:fixed;left:10px;bottom:8px;z-index:30;pointer-events:none;' +
      'font:11px/1.4 system-ui,sans-serif;color:rgba(255,255,255,0.85);text-shadow:0 1px 3px rgba(0,0,0,0.9);';
    document.body.appendChild(el);
  }

  // ---- tile streaming ----
  const tiles = new Map();
  for (const t of index.tiles || [])
    tiles.set(t.i + ',' + t.j, { i: t.i, j: t.j, file: t.file, loaded: false, loading: false, dead: false, group: null, geos: null });
  const loadedKeys = new Set();
  let inflight = 0;
  async function loadTile(key) {
    const rec = tiles.get(key);
    if (!rec || rec.loaded || rec.loading || rec.dead) return;
    rec.loading = true; inflight++;
    try {
      const data = await get(rec.file);
      const built = buildTileMeshes(THREE, mats, data, colliders);
      rec.group = built.group; rec.geos = built.geos;
      group.add(rec.group);
      rec.loaded = true; loadedKeys.add(key);
    } catch (e) {
      console.warn('osm_city: tile load failed', key, e && e.message);
      rec.dead = true;
    }
    rec.loading = false; inflight--;
  }
  function unloadTile(key) {
    const rec = tiles.get(key);
    if (!rec || !rec.loaded) return;
    if (rec.group) group.remove(rec.group);
    for (const g of rec.geos || []) g.dispose();
    rec.loaded = false; loadedKeys.delete(key); rec.group = null; rec.geos = null;
  }
  function streamTo(cx, cz) {
    const ci = Math.floor(cx / TILE), cj = Math.floor(cz / TILE);
    const want = [];
    for (let di = -LOAD_R; di <= LOAD_R; di++) for (let dj = -LOAD_R; dj <= LOAD_R; dj++) {
      const k = (ci + di) + ',' + (cj + dj);
      const rec = tiles.get(k);
      if (rec && !rec.loaded && !rec.loading && !rec.dead) want.push({ k, d: di * di + dj * dj });
    }
    want.sort((a, b) => a.d - b.d);
    let budget = Math.max(1, 3 - inflight);
    for (const w of want) { if (budget <= 0) break; budget--; loadTile(w.k); }
    for (const k of Array.from(loadedKeys)) {
      const rec = tiles.get(k);
      if (Math.max(Math.abs(rec.i - ci), Math.abs(rec.j - cj)) > UNLOAD_R) unloadTile(k);
    }
  }
  let lastStream = -99;
  function update(h, t, camPos) {
    if (!camPos || typeof t !== 'number') return;
    if (t - lastStream < 0.35) return;
    lastStream = t;
    streamTo(camPos.x, camPos.z);
  }

  // boot: 3x3 tiles around the spawn point, then stream the rest
  {
    const si = Math.floor(pois.start.x / TILE), sj = Math.floor(pois.start.z / TILE);
    const boot = [];
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const k = (si + di) + ',' + (sj + dj);
      if (tiles.has(k)) boot.push(loadTile(k));
    }
    await Promise.all(boot);
  }

  return {
    group, colliders, mats,
    roads: { nodes, edges, rings: d.rings || [], nearest, randomPoint },
    pois, poisAll: nav.pois || [],
    lightsPoles: [], oqFaces: [], roofSpots: [],
    roadMat: mats.road, shopMat,
    nightU: { winNight: { value: 0 }, wet: { value: 0 }, time: { value: 0 } },
    waterAt, groundY, shoreNear,
    update,
    attribution,
    tileStats: () => ({ loaded: loadedKeys.size, total: tiles.size }),
    dispose() { for (const k of Array.from(loadedKeys)) unloadTile(k); },
  };
}