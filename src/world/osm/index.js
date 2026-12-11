// osm/index.js — real-Hanoi city streamed from OpenStreetMap tiles (?map=osm).
// The ONLY entry point the rest of the game uses for the real map.
// buildOsmCity(THREE, opts) -> Promise<city> with the same contract as 20_city's
// buildCity: group, colliders, roads{nodes,edges,nearest,randomPoint}, pois,
// roadMat/shopMat, nightU, waterAt/groundY/shoreNear, update(h,t,camPos),
// plus createAddons(ctx) -> [addon] for the map UI (minimap.js, street_signs.js).
//
// Module layout (src/world/osm/):
//   index.js      tile streaming, roads, water, ground, bridges (this file)
//   houses.js     nhà ống facades, signs, balconies, roofs   shopfront.js / flags.js  street-front dressing
//   street.js     sidewalks, kerbs, poles + wires, sidewalk life
//   profiles.js   per-street look profiles (street_profiles/*.js), read by the modules above
//   landmarks.js / landmarks2.js  hand-modelled landmarks on real footprints
//   places.js + kit.js            tier-2 named places (generic kit + name sign)
//   scenery.js + lakeside.js      lakes, shore and street trees, Hồ Gươm promenade
//   lookup.js     place(id) / street(name) lookup for stories (no story logic in this folder)
//   minimap.js / street_signs.js  street minimap, street-name HUD, blue street plates
// Data: assets/osm/ (tools/osm/build.mjs, names.mjs, landmarks.mjs).
// Tiles (assets/osm/t_*.json, 500 m grid) stream around the camera; bridges,
// ground and the road graph are static. Data: (c) OpenStreetMap contributors, ODbL.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SpatialHash } from '../20_city.js';
import { mulberry32 } from '../../core/00_const.js';
import { makeTextures, makePBR } from '../21_textures.js';
import { buildHouseMeshes } from './houses.js';
import { buildDistrictHouses } from './district_houses.js';
import { buildScenery, hideSceneryBuilding, nearestRingTo } from './scenery.js';
import { setIconData, iconHide, iconPois, buildIcons } from './landmarks.js';
import { setPlaces, placeHide, buildPlaces } from './places.js';
import { buildAllLandmarkX } from './landmarks_x/index.js';
import { makeStreetKit } from './street.js';
import { makeDecorKit } from './decor.js';
import { makePlotsKit } from './plots.js'; // B02: JSON plot-fill dressing (yard/tree/alley_house), mirrors the decor kit lifecycle
import { setStreetIndex, roadWidthAt } from './profiles.js';
import { buildHouseKit, houseKitReady, setKitNightU } from './house_kit_build.js'; // I01: kit houses on vacant street lots
import { buildStreetLamps } from './lamps.js';
import { driveNight, nightGlobes } from './night.js';
import { createLookup } from './lookup.js';
import { create as createMinimap } from './minimap.js';
import { create as createStreetSigns } from './street_signs.js';
import { create as createTrafficLights } from './traffic_lights.js'; // R02
import { buildWaterSurface } from './water_surface.js'; // [qa17-water]
import { chunkGroup, createLod } from './lod.js'; // perf: spatial chunks + distance LOD
import { districtCivicPass } from './district_civic.js';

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
const WATER_COL = { lake: 0x4a6a4a, reservoir: 0x4a6a5a, river: 0x9a7a58, pond: 0x4f6b45 }; // Sông Hồng is silt-brown
const GREEN_COL = { park: 0x56753c, garden: 0x5d7d44, grass: 0x587a40, forest: 0x445f34 };
const RAIL_COL = 0x4a4b50;

// hex -> [r,g,b] 0..1, lerped toward white and multiplied by a variation factor
function tintCol(hex, lerpW, vary) {
  let [r, g, b] = [hex >> 16, hex >> 8, hex].map((x) => Math.pow((x & 255) / 255, 2.2)); // vertex colours are linear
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
    A.uv.push(u, 0, u, width / (uvScale || 6)); // square texels at any width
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


// Materials are DoubleSide, which flips the normal of back faces: a triangle wound
// against its own vertex normals renders unlit (dark brown). Rewind those.
function faceFront(m) {
  const g = m.geometry;
  if (!m.isMesh || m.isInstancedMesh || !g.index || !g.attributes.normal) return;
  const ix = g.index.array, P = g.attributes.position.array, N = g.attributes.normal.array;
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    if ((uy * vz - uz * vy) * N[a] + (uz * vx - ux * vz) * N[a + 1] + (ux * vy - uy * vx) * N[a + 2] < 0) {
      const k = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = k;
    }
  }
}

export function buildTileMeshes(THREE, mats, data, colliders, ctx) {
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
  const waterA = arr(), greenA = arr();
  const inLm = (ctx && ctx.inLm) || null; // B1: landmark footprint suppression
  for (const r of data.roads || []) {
    const y = ROAD_Y[r.cls] !== undefined ? ROAD_Y[r.cls] : 0.06;
    const A = RENDER_ONLY.has(r.cls) ? paveA : roadA;
    const w = r.width || 5;
    if (!inLm) { pushRibbon(A, r.pts, w, y, 6); continue; }
    // B1: run-split so quads whose midpoint falls under a landmark footprint
    // drop out (visual only — nav edges/colliders untouched); same pattern as
    // the rail-over-water split below
    let run = [];
    const flush = () => { if (run.length > 1) pushRibbon(A, run, w, y, 6); run = []; };
    for (let i = 0; i < r.pts.length; i++) {
      const p = r.pts[i];
      const q = run.length ? run[run.length - 1] : null;
      if (inLm(p[0], p[1]) || (q && inLm((p[0] + q[0]) / 2, (p[1] + q[1]) / 2))) {
        flush(); if (!inLm(p[0], p[1])) run.push(p); continue;
      }
      run.push(p);
    }
    flush();
  }
  for (const r of data.rail || []) { // ground track only on land (Long Biên deck is landmarks.js)
    let run = [];
    const flush = () => { if (run.length > 1) pushRibbon(railA, run, 4.5, 0.065, 6); run = []; };
    for (let i = 0; i < r.pts.length; i++) {
      const p = r.pts[i];
      const q = run.length ? run[run.length - 1] : null;
      if (ctx && ctx.isWater && (ctx.isWater(p[0], p[1]) ||
        (q && ctx.isWater((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)))) { flush(); if (!ctx.isWater(p[0], p[1])) run.push(p); continue; }
      run.push(p);
    }
    flush();
  }
  const cCol = {};
  const colOf = (hex) => cCol[hex] || (cCol[hex] = tintCol(hex, 0, 1));
  for (const w of data.water || []) pushRing(waterA, w.ring, 0.02, colOf(WATER_COL[w.kind] || WATER_COL.lake), THREE);
  for (const g of data.green || []) pushRing(greenA, g.ring, 0.035, colOf(GREEN_COL[g.kind] || GREEN_COL.park), THREE);
  // Nhà ống pass (houses.js): split walls into shopfront units, signs,
  // balconies, roofs; adds its own colliders. Landmark footprints are skipped
  // (scenery.js models them).
  const bData = { ...data, buildings: (data.buildings || []).filter((b) => !hideSceneryBuilding(b) && !iconHide(b) && !placeHide(b)) };
  districtCivicPass(THREE, group, meshes, bData, colliders); // D2: villa / civic / tower district pass
  const houses = buildHouseMeshes(THREE, mats, bData, colliders, ctx) || [];
  for (const m of houses) { faceFront(m); group.add(m); meshes.push(m); }
  for (const m of buildDistrictHouses(THREE, mats, bData, colliders, ctx) || []) { group.add(m); meshes.push(m); } // Đợt 3 D1: district housing overlays
  if (mats.__street) for (const m of mats.__street.tile(THREE, mats, data, ctx && ctx.key)) { faceFront(m); group.add(m); meshes.push(m); }
  if (mats.__decor) for (const m of mats.__decor.tile(THREE, mats, data, ctx && ctx.key)) { group.add(m); meshes.push(m); } // I02 street decor: per-instance yaw baked in, no faceFront
  if (mats.__plots) for (const m of mats.__plots.tile(THREE, mats, data, ctx && ctx.key)) { group.add(m); meshes.push(m); } // B02 plot fills: yard/tree/alley_house instanced per tile, yaw baked in, no faceFront
  add(roadA, mats.road, true); add(paveA, mats.pave, true); add(railA, mats.rail, true);
  add(waterA, mats.water, true); add(greenA, mats.green, true);
  // shared (module-cached) geometries must survive tile unloads
  return { group, geos: meshes.filter((m) => !m.userData.shared).map((m) => m.geometry) };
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

// drop boxes from a SpatialHash (20_city.js keeps no remove(); ids stay unique)
function removeColliders(hash, list) {
  if (!list.length) return;
  const gone = new Set(list);
  const c = hash.cell;
  const cells = new Set();
  for (const it of list) {
    const x0 = Math.floor(it.minx / c), x1 = Math.floor(it.maxx / c);
    const z0 = Math.floor(it.minz / c), z1 = Math.floor(it.maxz / c);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) cells.add(cx + ',' + cz);
    hash.items[it.id] = null;
  }
  for (const k of cells) {
    const a = hash.map.get(k);
    if (!a) continue;
    const kept = a.filter((it) => !gone.has(it));
    if (kept.length) hash.map.set(k, kept); else hash.map.delete(k);
  }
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
  const [index, graph, nav, lmData, stData] = await Promise.all([get('index.json'), get('graph.json'), get('nav.json'),
    get('landmarks.json').catch(() => null), get('streets.json').catch(() => null)]);
  setStreetIndex(stData); // street names -> per-street look profiles (profiles.js)
  setIconData(lmData); // real landmark footprints (tools/osm/landmarks.mjs)
  const lmx = await buildAllLandmarkX(THREE, opts); // I03: hand-built landmarks hide the stand-ins under them
  const lmxHit = (x, z) => lmx.placed.some((p) => {
    const c = p.collider;
    return x >= c[0][0] && x <= c[1][0] && z >= c[0][2] && z <= c[1][2];
  });
  setPlaces(lmData, (x, z) => iconHide({ ring: [[x, z]] }) || lmxHit(x, z)); // named places -> kit.js
  // I01: landmark footprints keep kit houses off landmark grounds
  const lmRings = lmData && lmData.items
    ? Object.values(lmData.items).filter((it) => it && it.ring).map((it) => it.ring) : [];
  // B1: landmark footprint rings (items + places) suppress the road ribbons
  // rendered under them. World coords, same space as the tile data.
  const lmAllRings = [];
  if (lmData) {
    for (const it of Object.values(lmData.items || {}))
      if (it && it.ring && it.ring.length > 2) lmAllRings.push(it.ring);
    for (const p of lmData.places || [])
      if (p && p.ring && p.ring.length > 2) lmAllRings.push(p.ring);
  }
  const lmGrid = new Map();
  for (const ring of lmAllRings) {
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (const p of ring) {
      if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0];
      if (p[1] < minz) minz = p[1]; if (p[1] > maxz) maxz = p[1];
    }
    if (maxx > minx) gridAdd(lmGrid, 250, minx, minz, maxx, maxz, ring);
  }
  function inLm(x, z) {
    const cell = gridGet(lmGrid, 250, x, z);
    if (!cell) return false;
    for (const r of cell) if (ptInRing(x, z, r)) return true;
    return false;
  }

  const TX = makeTextures(THREE);
  const PBR = makePBR(THREE);
  const pAsph = PBR.set('asphalt_proc'), pPave = PBR.set('brick_pavement_02'), pConc = PBR.set('concrete_floor_damaged_01');
  const DS = THREE.DoubleSide;
  // night uniforms: gfx.js writes winNight/wet/time here every frame (this
  // layer is ctx.city in main.js); the wall shader and update() read them back
  const nightU = { winNight: { value: 0 }, wet: { value: 0 }, time: { value: 0 } };
  setKitNightU(nightU); // E05: kit-window shader reads winNight through a getter (bakeMat outlives this build)
  const mats = {
    road: new THREE.MeshStandardMaterial({ map: pAsph.map, normalMap: pAsph.normalMap, roughnessMap: pAsph.roughnessMap, aoMap: pAsph.aoMap, color: 0x9a968f, roughness: 1, metalness: 0, side: DS }),
    // Hanoi sidewalks read grey (cement tiles), the brick set rendered dark brown
    pave: new THREE.MeshStandardMaterial({ map: pPave.map, normalMap: pPave.normalMap, roughness: 1, metalness: 0, color: new THREE.Color(2.9, 3.35, 3.9), side: DS }),
    wall: new THREE.MeshStandardMaterial({ map: TX.facadeAtlas, vertexColors: true, roughness: 1, metalness: 0, side: DS }),
    roof: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: DS }),
    water: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.05, side: DS }),
    green: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: DS }),
    rail: new THREE.MeshStandardMaterial({ color: RAIL_COL, roughness: 0.7, metalness: 0.3, side: DS }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 0.9, metalness: 0 }),
    // dense city: the filler between OSM features is worn concrete / pavement, not grass
    // paving bricks; the photo is dark brown, so the tint goes above 1 to reach Hanoi's grey
    ground: new THREE.MeshStandardMaterial({ map: pPave.map, normalMap: pPave.normalMap, color: new THREE.Color(2.5, 2.95, 3.6), roughness: 0.97, metalness: 0 }),
  };
  // Lit windows at night (MAP_QA top #1): the facade atlas window rows
  // (21_textures.js facadeCell, the same 2x4 grid 20_city.js lights) glow as
  // nightU.winNight rises. OSM walls bake atlas uv per quad (houses.js
  // unitWalls): u spans the 4 atlas columns (0.25 wide, 0.004 inset), v spans
  // 0.754..1.0 = ground band + 4 window rows. Recover the cell-local uv in the
  // fragment shader and reuse the city's window layout (20_city.js facadeMat);
  // the per-window seed comes from world position because the geometry is
  // merged per tile, not instanced.
  mats.wall.onBeforeCompile = (sh) => {
    sh.uniforms.uWinNight = nightU.winNight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWWv;\nvarying float vWSide;\nvarying vec3 vWWp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWWv = uv;
        vWSide = step(abs(normal.y), 0.5);
        vWWp = (modelMatrix * vec4(position, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uWinNight;
        varying vec2 vWWv;
        varying float vWSide;
        varying vec3 vWWp;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uWinNight > 0.001 && vWSide > 0.5) {
          float ucol = floor(vWWv.x / 0.25);
          float cx = (vWWv.x - ucol * 0.25) / 0.25;
          float cy = 1.0 - (vWWv.y - 0.754) / 0.244;
          if (cy > 0.0 && cy < 0.76) {
            float fl = floor(cy / 0.19);
            float col = cx < 0.5 ? 0.0 : 1.0;
            float rx = (cx - 0.17 - col * 0.42) / 0.24;
            float ry = ((cy - fl * 0.19) / 0.19 - 0.26) / 0.40;
            if (rx > 0.0 && rx < 1.0 && ry > 0.0 && ry < 1.0) {
              float sd = floor(vWWp.x * 2.0) * 12.9898 + floor(vWWp.z * 2.0) * 78.233
                + fl * 7.13 + col * 3.71;
              float h = fract(sin(sd) * 43758.5453);
              if (h < 0.44) {
                vec3 wc = h < 0.29 ? vec3(1.0, 0.60, 0.28)
                  : (h < 0.39 ? vec3(0.70, 0.86, 1.0) : vec3(1.0, 0.42, 0.40));
                totalEmissiveRadiance += wc * (uWinNight * (0.45 + 0.85 * fract(h * 17.0)));
              }
            }
          }
        }`);
  };
  const shopMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8, metalness: 0 });
  const group = new THREE.Group();
  group.name = 'city-osm';
  const colliders = new SpatialHash(24);

  // I03: landmark group + world-AABB colliders. KNOWN-OBB ids (keangnam, ncc,
  // hanoi_museum, my_dinh, military_museum) sit west of the ground edge by
  // design — real coords, documented in landmarks_x/index.js ENTRIES.
  if (lmx.group) group.add(lmx.group);
  for (const p of lmx.placed) colliders.add(p.collider[0], p.collider[1], p.collider[2]);

  // ground plane (world bounds + margin)
  const wb = index.world || { x0: -5000, z0: -5200, x1: 1900, z1: 2100 };
  const groundG = new THREE.PlaneGeometry(wb.x1 - wb.x0 + 800, wb.z1 - wb.z0 + 800);
  groundG.rotateX(-Math.PI / 2);
  {
    const uv = groundG.attributes.uv, sx = (wb.x1 - wb.x0 + 800) / 5, sz = (wb.z1 - wb.z0 + 800) / 5;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sz);
  }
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

  // ---- [qa17-water] static water sheet (Sông Hồng + Hồ Tây), tile-independent ----
  const waterStatic = buildWaterSurface(THREE, nav, wb);
  if (waterStatic) group.add(waterStatic);
  // ---- [/qa17-water] ----

  // Long river crossings (Long Biên, Chương Dương) come from OSM as flat ways:
  // lift them to a real deck height over the water, ramping down on land.
  const DECK_H = 8.5;
  for (const br of nav.bridges || []) {
    const P = br.pts || [];
    let L = 0, maxY = 0;
    for (let i = 0; i < P.length; i++) {
      if (i) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      maxY = Math.max(maxY, P[i][2] || 0);
    }
    if (L < 600 || maxY > 2) continue;
    const D = [];
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.ceil(l / 12));
      for (let k = 0; k < n; k++) D.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    D.push([P[P.length - 1][0], P[P.length - 1][1]]);
    const wet = D.map((p) => isWater(p[0], p[1]));
    if (!wet.some(Boolean)) continue;
    const dist = new Array(D.length).fill(1e9);
    for (let pass = 0; pass < 2; pass++) {  // along-path distance to the nearest wet sample
      let last = -1, acc = 0;
      const order = pass ? [...D.keys()].reverse() : [...D.keys()];
      for (let j = 0; j < order.length; j++) {
        const i = order[j];
        if (j) { const q = D[order[j - 1]]; acc += Math.hypot(D[i][0] - q[0], D[i][1] - q[1]); }
        if (wet[i]) { last = acc; dist[i] = 0; } else if (last >= 0) dist[i] = Math.min(dist[i], acc - last);
      }
    }
    br.pts = D.map((p, i) => {
      const t = Math.min(1, Math.max(0, 1 - (dist[i] - 40) / 120));
      return [p[0], p[1], Math.round(DECK_H * t * t * (3 - 2 * t) * 100) / 100];
    });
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
  // true on a carriageway (within half its width, plus the kerb)
  function onRoad(x, z) {
    const cell = edgeGrid.get(Math.floor(x / ECELL) + ',' + Math.floor(z / ECELL));
    if (!cell) return false;
    for (const i of cell) {
      const e = edges[i], a = nodes[e.a], b = nodes[e.b], hw = e.w / 2 + 0.5;
      if (segDist2(x, z, a.x, a.z, b.x, b.z).d2 < hw * hw) return true;
    }
    return false;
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
  iconPois(pois);        // ... using the real OSM footprints when available

  const street = makeStreetKit(THREE, mats, TX, { lowfx, pois, lmRings: lmAllRings });
  group.add(street.life);
  // I02/I06 runtime decor builder: placement is prebaked offline (tools/
  // bake_decor_tiles.mjs -> assets/osm/decor_tiles/<i>_<j>.json), so preload is
  // free and each tile fetches its one decor file as it streams in. Tiles built
  // before their data arrives get a defer() push-in below (props-only, no
  // teardown); tiles built after read decor synchronously via the buildTileMeshes hook.
  const decor = makeDecorKit(THREE);
  mats.__decor = decor;
  decor.preload().catch(() => { /* prebake kit never rejects; safety only */ });

  // B02 runtime plot-fill builder: same fire-and-forget pattern as decor. When preload
  // completes, fills are added in place to already-loaded tiles (props-only pop-in, no
  // teardown); tiles built after ready read plots synchronously via the buildTileMeshes
  // hook. Gated on ready && items so a missing/empty b02_fills.json is a clean no-op.
  const plots = makePlotsKit(THREE);
  mats.__plots = plots;
  plots.preload().then(() => {
    if (!plots.ready || !plots.stats.items) return;
    for (const key of Array.from(loadedKeys)) {
      const rec = tiles.get(key);
      if (!rec || !rec.loaded || !rec.group) continue;
      if (rec.group.children.some((c) => c.userData && c.userData.plots)) continue; // hook already added
      for (const m of plots.tile(THREE, mats, null, key)) {
        m.visible = rec.near !== false;
        rec.group.add(m);
      }
    }
  }).catch(() => { /* broken fills => no plots, never an exception */ });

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
  // perf (osm/lod.js): tiles and the global landmark passes are split into
  // CHUNK-metre pieces so frustum + shadow culling work; lod hides street dressing
  // / far chunks by distance. Level follows the graphics preset (setQuality).
  // opt-in with ?osmlod=1 until the chunking is a measured net win (draw calls/heap).
  const CHUNK = 125;
  const lodOn = typeof location !== 'undefined' && new URLSearchParams(location.search).get('osmlod') === '1';
  const lod = createLod(THREE, lowfx ? 'low' : 'med');
  const prepTile = (root) => { // streamed tiles get the same shadow flags shadowize() gives boot tiles
    root.traverse((o) => {
      if (!(o.isMesh || o.isInstancedMesh)) return;
      o.castShadow = !(o.userData && o.userData.noCast);
      o.receiveShadow = true;
    });
  };
  const buildMs = []; // per-tile build time (ms), read by tileStats() / perf benchmark
  let kitPending = 0; // E03: deferred kit builds in flight (tileStats; probe settle gates)
  let inflight = 0;
  async function loadTile(key) {
    const rec = tiles.get(key);
    if (!rec || rec.loaded || rec.loading || rec.dead) return;
    rec.loading = true; inflight++;
    try {
      const [data] = await Promise.all([get(rec.file), houseKitReady()]);
      for (const r of data.roads || []) { // real carriageway widths from the street profiles
        if (RENDER_ONLY.has(r.cls) || r.cls === 'service' || r.cls === 'pedestrian' || r.pts.length < 2) continue;
        const m = r.pts.length >> 1, a = r.pts[m - 1], b = r.pts[m];
        const w = roadWidthAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        if (w) r.width = w;
      }
      // one tile build per rendered frame: three fetches resolving together
      // used to build back-to-back in a single frame (a long hitch)
      if (!booting) await new Promise((r) => buildQ.push(r));
      const tb = performance.now();
      // record this tile's colliders so unloadTile can drop them (a reload used to
      // add every box again, growing the hash on each pass through a district)
      const cols = [];
      const tileCols = Object.create(colliders);
      // E03: the kit build may outlive this load (streaming defers it out of the
      // build window) — its collider adds must die with the tile: identity-check
      // rec.cols (null after unload, replaced on reload) plus the dead flag. Set
      // rec.cols before the mesh build so the check is live for every add.
      rec.cols = cols;
      tileCols.add = (a, b, poly) => {
        const r0 = tiles.get(key);
        if (!r0 || r0.dead || r0.cols !== cols) return null;
        const it = colliders.add(a, b, poly); cols.push(it); return it;
      };
      const built = buildTileMeshes(THREE, mats, data, tileCols, { oq: d.oqCenter, TX, isWater, key, inLm });
      // I01: kit houses on this tile's vacant street-front lots (async: template
      // builds are module-cached; meshes go in before prepTile/chunk bookkeeping)
      // E03: streaming tiles defer the kit out of the build window — the tile goes
      // live immediately and the houses attach when the kit resolves (tile-alive +
      // generation guards; boot tiles keep the awaited path so the spawn area is
      // complete at ready). buildMs then measures mesh+prep only.
      const gen = (rec.kitGen = (rec.kitGen || 0) + 1);
      const kitP = buildHouseKit(THREE, mats, data, tileCols, { key, lmRings });
      if (booting) {
        const kit = await kitP;
        if (kit && kit.meshes) for (const m of kit.meshes) built.group.add(m);
      } else {
        kitPending++;
        kitP.then((kit) => {
          kitPending--;
          const r0 = tiles.get(key);
          // stale (unloaded/reloaded/failed): cached geos stay shared, mesh GCs
          if (!r0 || r0.dead || !r0.loaded || !r0.group || r0.kitGen !== gen) return;
          if (kit && kit.meshes) for (const m of kit.meshes) {
            if (lodOn) { // prepTile + lod.mark parity for a late attach
              m.castShadow = !(m.userData && m.userData.noCast);
              m.receiveShadow = true;
              m.userData.lod = true;
            }
            r0.group.add(m);
          }
        }, (e) => { kitPending--; console.warn('osm_city: kit attach failed', key, e && e.message); });
      }
      const ch = lodOn ? chunkGroup(THREE, built.group, CHUNK) : { added: [], removed: [] };
      if (ch.removed.length) {
        const gone = new Set(ch.removed);
        built.geos = built.geos.filter((g) => !gone.has(g)).concat(ch.added);
        for (const g of ch.removed) g.dispose();
      }
      if (lodOn) { prepTile(built.group); lod.mark(built.group); lod.add(key, built.group); }
      buildMs.push(performance.now() - tb); // perf probe: main-thread hitch per tile build
      rec.group = built.group; rec.geos = built.geos;
      built.group.userData.tileKey = key; // I02 test/debug: per-tile decor checks (i02_decor_test)
      group.add(rec.group);
      rec.loaded = true; loadedKeys.add(key);
      // I06: this tile's baked decor file may still be in flight — defer() pushes
      // the meshes in when it lands (guards: tile still loaded, decor not added yet)
      if (mats.__decor) mats.__decor.defer(key, (ms) => {
        const r = tiles.get(key);
        if (!r || !r.loaded || !r.group) return;
        if (r.group.children.some((c) => c.userData && c.userData.decor)) return;
        for (const m of ms) { m.visible = r.near !== false; r.group.add(m); }
      });
    } catch (e) {
      console.warn('osm_city: tile load failed', key, e && e.message);
      rec.dead = true;
    }
    rec.loading = false; inflight--;
  }
  function unloadTile(key) {
    const rec = tiles.get(key);
    if (!rec || !rec.loaded) return;
    if (rec.group) {
      group.remove(rec.group);
      // instanced dressing owns per-tile instanceMatrix/instanceColor buffers
      rec.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    }
    lod.remove(key);
    for (const g of rec.geos || []) g.dispose();
    if (rec.cols) { removeColliders(colliders, rec.cols); rec.cols = null; }
    if (mats.__street) mats.__street.release(key);
    if (mats.__decor) mats.__decor.release(key); // I02: instance buffers freed by the traverse above
    if (mats.__plots) mats.__plots.release(key); // B02: instance buffers freed by the traverse above; shared geos survive
    rec.loaded = false; loadedKeys.delete(key); rec.group = null; rec.geos = null;
  }
  let lastCI = null, lastCJ = null; // [qa17-stream] previous streamed tile (teleport burst)
  function streamTo(cx, cz) {
    const ci = Math.floor(cx / TILE), cj = Math.floor(cz / TILE);
    const want = [];
    for (let di = -LOAD_R; di <= LOAD_R; di++) for (let dj = -LOAD_R; dj <= LOAD_R; dj++) {
      const k = (ci + di) + ',' + (cj + dj);
      const rec = tiles.get(k);
      if (rec && !rec.loaded && !rec.loading && !rec.dead) want.push({ k, d: di * di + dj * dj });
    }
    want.sort((a, b) => a.d - b.d);
    // [qa17-stream] QA 1.7 #2 (tiles 0/939 mid-Long-Bien): the old cap (3 inflight,
    // 1-3 queued per 0.35 s call) starved the region around the camera after a
    // teleport or a fast crossing, so the shot landed before tiles streamed.
    // inflight 3 -> 6; and when the camera jumped >= 3 tiles or rides over water
    // (bridge / lake zones — those tiles carry no buildings, builds are cheap)
    // queue the whole backlog at once. Builds stay throttled by buildQ and
    // LOAD_R/UNLOAD_R are untouched: resident tile count, draw calls and tris
    // do not change — only how fast the backlog drains.
    const jump = lastCI === null ? 0 : Math.max(Math.abs(ci - lastCI), Math.abs(cj - lastCJ));
    lastCI = ci; lastCJ = cj;
    const burst = jump >= 3 || isWater(cx, cz);
    let budget = burst ? want.length : Math.max(2, 6 - inflight);
    for (const w of want) { if (budget <= 0) break; budget--; loadTile(w.k); }
    for (const k of Array.from(loadedKeys)) {
      const rec = tiles.get(k);
      const dd = Math.max(Math.abs(rec.i - ci), Math.abs(rec.j - cj));
      if (dd > UNLOAD_R) { unloadTile(k); continue; }
      // street dressing (signs, shopfronts, balconies, tanks) only on the 3x3 tiles
      // around the camera: it is most of the triangles and invisible from afar
      const near = dd <= 1;
      if (rec.group && rec.near !== near) {
        rec.near = near;
        for (const m of rec.group.children) {
          if (m.userData.lod) continue; // distance LOD owns these (osm/lod.js)
          if (m.userData.detail) m.visible = near;
          // far tiles stay out of the shadow passes
          if (m.userData.cast0 === undefined) m.userData.cast0 = m.castShadow;
          m.castShadow = near && m.userData.cast0;
        }
      }
    }
  }
  // LOD off: the 3x3 near window is tile-granular (up to ~1 km at the corners),
  // so street dressing far from the camera still costs draw calls. Hide detail
  // meshes past DETAIL_R m per stream tick; nothing inside 60 m changes.
  const DETAIL_R = 200;
  function cullDetail(cx, cz) {
    for (const rec of tiles.values()) {
      if (!rec.loaded || !rec.group) continue;
      const near = rec.near !== false;
      for (const m of rec.group.children) {
        if (!m.userData.detail) continue;
        let vis = near;
        if (vis) {
          if (m.isInstancedMesh) {
            if (!m.boundingSphere && m.computeBoundingSphere) m.computeBoundingSphere();
          } else if (m.geometry && !m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
          const s = m.isInstancedMesh ? m.boundingSphere : (m.geometry ? m.geometry.boundingSphere : null);
          if (s) {
            const e = m.matrixWorld.elements;
            const wx = e[0] * s.center.x + e[4] * s.center.y + e[8] * s.center.z + e[12];
            const wz = e[1] * s.center.x + e[5] * s.center.y + e[9] * s.center.z + e[13];
            vis = Math.max(0, Math.hypot(wx - cx, wz - cz) - s.radius) < DETAIL_R;
          }
        }
        if (m.visible !== vis) m.visible = vis;
      }
    }
  }

  let lastStream = -99;
  let booting = true, lastBuild = 0;
  const buildQ = [];
  function update(h, t, camPos) {
    if (buildQ.length) { // release one queued tile build per ~frame (real time)
      const now = performance.now();
      // [qa17-stream] 30 ms hitch guard stays for heavy tiles; right after a cheap
      // build (< 12 ms — water/bridge tiles) catch up at 16 ms ≈ one 60 fps frame
      const gap = buildMs.length && buildMs[buildMs.length - 1] < 12 ? 16 : 30;
      if (now - lastBuild > gap) { lastBuild = now; buildQ.shift()(); }
    }
    if (!camPos || typeof t !== 'number') return;
    if (t - lastStream < 0.35) return;
    lastStream = t;
    streamTo(camPos.x, camPos.z);
    group.updateMatrixWorld();
    lod.update(camPos.x, camPos.z);
    if (!lodOn) cullDetail(camPos.x, camPos.z);
    if (mats.__street) mats.__street.tick(camPos.x, camPos.z, t);
    driveNight(nightU.winNight.value); // lamp globes follow the same night factor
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
    booting = false;
  }
  {
    const glob = new THREE.Group();
    glob.name = 'osm-global';
    glob.add(buildScenery({ THREE, TX, nav, colliders }));
    glob.add(buildIcons(THREE, colliders, { isWater, deckY: (x, z) => bridgeYAt(x, z) }));
    glob.add(buildPlaces(THREE, colliders));
    glob.add(buildStreetLamps(THREE, nearestRingTo(nav, -12, -206, 700, 30000)).group); // OQ + lake-ring lamps: 2 instanced meshes
    glob.updateMatrixWorld(true);
    if (lodOn) {
      const ch = chunkGroup(THREE, glob, CHUNK * 1.6); // global merged passes span the whole map
      for (const g of ch.removed) g.dispose();
      lod.mark(glob, { noFar: true }); // landmarks stay on the skyline
      lod.add('global', glob);
    }
    group.add(glob);
  }

  return {
    group, colliders, mats,
    osm: createLookup({ lm: lmData, st: stData, nearest, groundY }), // place()/street() lookup
    roads: { nodes, edges, rings: d.rings || [], nearest, randomPoint, onRoad },
    pois, poisAll: nav.pois || [],
    lightsPoles: [], oqFaces: [], roofSpots: [],
    roadMat: mats.road, shopMat,
    nightU,
    waterAt, groundY, shoreNear,
    update,
    attribution,
    lod,
    setQuality(q) { lod.setLevel(q === 'auto' ? (lowfx ? 'low' : 'med') : q); lastStream = -99; },
    tileStats: () => ({ loaded: loadedKeys.size, total: tiles.size, loading: inflight,
      colliders: colliders.items.reduce((n, it) => n + (it ? 1 : 0), 0),
      builds: buildMs.length, buildMsMax: Math.round(Math.max(0, ...buildMs)),
      buildMsAvg: buildMs.length ? Math.round(buildMs.reduce((a, b) => a + b, 0) / buildMs.length) : 0, kitPending }),
    // map UI addons (street minimap + HUD street name, then the blue plates that use it)
    createAddons(ctx) {
      const out = [];
      for (const [id, mk] of [['osmmap', createMinimap], ['osmsigns', createStreetSigns],
        ['osmtl', createTrafficLights]]) {
        try { const a = mk(ctx); if (a) { a.id = a.id || id; out.push(a); } }
        catch (e) { console.warn('[osm] addon off:', id, '-', e.message); }
      }
      return out;
    },
    dispose() {
      for (const k of Array.from(loadedKeys)) unloadTile(k);
      nightGlobes.length = 0; // lamps + lakeside globes die with the layer
    },
  };
}