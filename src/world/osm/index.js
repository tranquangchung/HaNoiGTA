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
import { createSolidRay } from './solidray.js';
import { mulberry32 } from '../../core/00_const.js';
import { makeTextures, makePBR } from '../21_textures.js';
import { houseMeshesGen } from './houses.js';
import { districtHousesGen } from './district_houses.js';
import { vanmieuMassingGen } from './vanmieu_massing.js'; // GG01: van mieu corner weathering
import { vanmieuStreetlifeGen } from './vanmieu_streetlife.js'; // GG02: QTG/Van Mieu street life
import { buildScenery, hideSceneryBuilding, nearestRingTo } from './scenery.js';
import { setIconData, iconHide, iconPois, buildIcons } from './landmarks.js';
import { buildMetro } from './metro.js';
import { initPhoCo } from './pho_co/index.js'; // PC01 (WAVE 18): Old Quarter registry root — missing in v9 assembly, ReferenceError killed every OSM boot
import { buildAt07LakeCafes } from './at07_lake_cafes.js'; // AT07 (WAVE 25): balcony-cafe row on Dinh Tien Hoang / Dong Kinh Nghia Thuc side, lake-facing
import { buildPl08PickupSpots } from './pl08_pickup_spots.js'; // PL08 (WAVE 32): taxi/Grab bike pickup spots — 8 busy corners
import { buildPn02CycloStands } from './pn02_cyclo_stands.js'; // PN02 (WAVE 34): parked cyclo stands — 4 Hoan Kiem kerb clusters
import { initAt02 } from './truc_bach/at02.js'; // AT02 (WAVE 25): Phở Cuốn Hương Mai, Phố Ngũ Xã — food-lane shopfront
import { setPlaces, placeHide, buildPlaces } from './places.js';
import { hf03SetSchools, hf03TakeSchools, hf03CivicExtra, hf03Colliders, hf03YardRings } from './hf03_schools.js'; // HF03: real primary schools around Hoan Kiem
import { buildPs08Citadel } from './ps08_citadel.js'; // PS08 (WAVE 21): Thang Long Citadel detail — Doan Mon plaque, flag-tower kerbs, Kinh Thien ruin course
import { parkHide, buildPark } from './parks/cv02.js'; // CV02 Indira Gandhi park grounds
import { parkHide5, buildParks5 } from './parks/cv05.js'; // CV05 four gardens grounds
import { parkHide1, buildPark1 } from './parks/cv01.js'; // CV01 Vườn bách thảo grounds
import { buildParkCv04 } from './parks/cv04.js'; // WAVE 8 CV04: park furniture
import { parkHide as parkHide6, buildPark as buildPark6 } from './parks/cv06.js'; // CV06 (fp3) WAVE 8: four flower gardens
import { parkHide as cv07ParkHide, buildPark as buildPark07 } from './parks/cv07.js'; // CV07: 4 hoa-vien parks (WAVE 8)
import { parkHide as cv09ParkHide, buildPark as buildPark09 } from './parks/cv09.js'; // CV09: Con Voi / Van Xuan / Cua Nam / Phung Hung gardens
import { parkHide as parkHide10, buildPark as buildPark10 } from './parks/cv10.js'; // CV10 (fp3) WAVE 8: four gardens
import { parkHide as parkHide11, buildPark as buildPark11 } from './parks/cv11.js'; // CV11 (fp3) WAVE 8: four flower gardens
import { parkHide as cv12ParkHide, buildPark as buildPark12 } from './parks/cv12.js'; // CV12: 4 hoa-vien parks (WAVE 8)
import { parkHide as parkHide13, buildPark as buildPark13 } from './parks/cv13.js'; // CV13 (fp3) WAVE 8: four flower gardens
import { parkHide as parkHide14, buildPark as buildPark14 } from './parks/cv14.js'; // CV14 (fp7) WAVE 8: Vườn hoa Yersin
import { buildPs04Cafes } from './ps04_cafes.js'; // PS04 (WAVE 21): cafe streets around St Joseph's Cathedral
import { buildRF02DongXuan } from './rf02_dong_xuan.js'; // RF02 (WAVE 53): Dong Xuan market stalls + tarps + motorbike rows
import { fixOverlaps } from './house_overlap_fix.js'; // Z04: worst-300 overlap fix list (drop/shrink)
import { makeWaterHide } from './water_clear_fix.js'; // AU08
import { buildRoadSegs, addAssetRoads, clearRoads, fixPlacesRings, makeIdx, depthIn } from './road_clear_fix.js'; // TR02: common road-clear check (a generated house must never land on a road)
import { buildRailway } from './railway.js'; // Z23: ballast + twin rails + sleepers + crossings
import { pw02KinhThien } from './pw02_kinhthien.js'; // PW02 (WAVE 26): Điện Kính Thiên repair — gate shell + 9x5-bay hall + courtyard garden on the ruin platform
import { buildAllLandmarkX } from './landmarks_x/index.js';
import './landmarks_x/pt02.js'; // PT02: Ho Chi Minh Museum consultation rebuild (self-registers into landmarks_x ENTRIES)
import './landmarks_x/pt01_buu_dien.js'; // PT01: Bưu điện rebuild — self-registers ENTRIES; old stub gated off at landmarks.js postOffice call site (lead ruling 14)
import './landmarks_x/pu07_trang_tien_plaza.js'; // PU07: Tràng Tiền Plaza rebuild — self-registers ENTRIES; old stub gated off at landmarks.js trangTienPlaza call site (lead ruling)
import { pu06 } from './landmarks_x/PU06.js'; // PU06: Hoa Lo consultation overlay (additive, tile "-2,0" only)
import { makeStreetKit } from './street.js';
import { makeDecorKit } from './decor.js';
import { hf04Wire } from './hf04_life.js'; // HF04: runtime pavement life merged into the decor kit
import { buildPt08 } from './pho_co/pt08.js'; // PT08 WAVE 22: Hàng Gai/Hàng Đào silk-strip props
import { buildGp03 } from './pho_co/gp03.js'; // GP03 WAVE 65: Hàng Gai street-life band (signs, giàn phơi, sấu, flags)
import { at12Wire } from './at12_breakfast.js'; // AT12: WAVE 25 Hang Ga / Hang Bong breakfast vendors (must run AFTER hf04Wire)
import { buildParkFurniture } from './parks.js'; // Z12: trees/benches/paths in OSM green parks
import { makePlotsKit } from './plots.js'; // B02: JSON plot-fill dressing (yard/tree/alley_house), mirrors the decor kit lifecycle
import { setStreetIndex, roadWidthAt } from './profiles.js';
import { setRoadGraph } from './trunk_guard.js'; // TR01: trunk-on-carriageway guard
import { buildHouseKit, houseKitReady, setKitNightU, recentPruneAll, recentPruneKey } from './house_kit_build.js'; // I01: kit houses on vacant street lots ([PU05-fix2] + RECENT prune API)
import { buildLotteApron, lottePodiumRing } from './lotte_apron.js'; // Z18: Lotte block apron + podium kit-ring
import { buildStreetLamps } from './lamps.js';
import { buildMainStreetLights } from './lamps_main.js'; // Z24: map-wide lamps + poles/cables
import { buildPr11Cables } from './pr11_cables.js'; // PR11 (WAVE 20): tangled cable bundles on the 20 busiest streets
import { buildRg06CotCo } from './cot_co/rg06_kit.js'; // RG06 (WAVE 54): Cột Cờ area walls/gates/trees from live OSM
import { driveNight, nightGlobes } from './night.js';
import { createLookup } from './lookup.js';
import { create as createMinimap } from './minimap.js';
import { create as createStreetSigns } from './street_signs.js';
import { create as createPs05Market } from './ps05_market.js'; // PS05 (WAVE 21): flower stalls + corner cafés
import { create as createPu12Food } from './pu12_food.js'; // PU12: OQ street food stalls
import { create as createTrafficLights } from './traffic_lights.js'; // R02
import { create as createPm02Junctions } from './pm02_junctions.js'; // PM02: static signals + zebras + one-way signs
import { create as createGx62Signs } from './gx62_signs.js'; // GX62: street-name + zebra signs (BUG9230)
import { create as createPw10Shophouses } from './pw10_shophouses.js'; // PW10: OQ trade-street facade identity
import { create as createPr12Signs } from './pr12_signs.js'; // PR12 (WAVE 20): shop signs round 2
import { create as createGi03Signs } from './gi03_leduan_signs.js'; // GI03 (WAVE 50): Le Duan signboards + lamps + night glow
import { create as createGq02VanMieu } from './gq02_vanmieu.js'; // GQ02 (WAVE 65): Văn Miếu district signs + wires
import { buildFarSkyline } from './far_skyline.js'; // E02: far-distance skyline
import { buildWaterSurface } from './water_surface.js'; // [qa17-water]
import { create as createAt06Cafe } from './at06_cafe.js'; // AT06: egg-coffee cafe, Nguyen Huu Huan
import { chunkGroup, createLod } from './lod.js'; // perf: spatial chunks + distance LOD
import { createPy11Civics } from './py11_civic_names.js'; // PY11: real bank/post/police name boards
import { createRh01Corner } from './rh01_corner/rh01_kite_lacquer.js'; // RH01: kite & lacquer corner shops (Hang Dieu / Hang Gai / Ngo Hang Hanh)
import { createRl01Evening } from './rl01_evening/rl01_market_life.js'; // RL01: Hang Ngang/Hang Duong evening crowd + light strings
import { createRp03Corner } from './rp03_corner/index.js'; // RP03: cafe/book/ATM frontage, Nguyen Huu Huan x Ly Thai To corner
import { flattenBridgeJunctions, addBridgeDetail } from './bridge_detail.js'; // [n08]
import { districtCivicPass } from './district_civic.js';
import { buildAt13 } from './at13_quan_an_ngon.js'; // AT13 (WAVE 25): Quan An Ngon French-villa restaurant, Phan Dinh Phung
import { applyTileZoning, applyFootprintClearance, setLandmarkRings } from './zones.js'; // ZN00: zoning engine (WAVE 14) + AU07 footprint clearance (WAVE 16)
import { zoneVillaPass } from './zone_villa.js'; // ZN02: villa rule (embassy + french)
import { zoneStatePass } from './zone_rules.js';
import { qs07RoofPass } from './qs07_osm_roofs.js'; // QS07: OSM roof:shape caps (wave 46 audit)
import { zoneKttDecorPass } from './zone_ktt_decor.js'; // ZP03: ktt cage balconies + courtyard trees
import './zone_tube.js'; // ZP02: tube rule handler self-registers into the ZN00 engine (WAVE 16)
import { ps09Square } from './ps09_square.js'; // PS09: Ba Dinh square exterior plaza (WAVE 21)
import { qk09Dknt } from './qk09_dknt.js'; // QK09: Dong Kinh Nghia Thuc square tiles + fountains + planters (WAVE 40)
import { qr03Dongxuan } from './dongxuan/qr03_stalls.js'; // QR03 (WAVE 45): Dong Xuan market wholesale frontage — sap stall rows, tarpaulins, push carts, sack stacks
import { qu05Surround } from './qu05_surround.js'; // QU05: pagoda + HCM museum surroundings, lotus + basin kerb on outer OSM waters (WAVE 48)
import { gy20Morning } from './dongxuan/gy20_morning.js'; // GY20 (WAVE 73): Dong Xuan morning market street life — kiosk row with tilted tarp roofs, stall clusters, delivery scooters, green bins (tile -1,-3 only)
import { gj01OperaPlaza } from './gj01_opera_plaza.js'; // GJ01 (WAVE 50 corner): Nha hat Lon plaza wings (S9 gap) - paving/curbs/planters/benches/big trees
import { gj02TrangTienLife } from './gj02_trang_tien_life.js'; // GJ02 (WAVE 50 corner): Trang Tien street life - scooters, stools, vendor carts, signs, poles+wires
import { gx14NhtLife } from './gx14_nht_life.js'; // GX14 (WAVE 76): Nguyen Huy Tu street life on real OSM facades - drying racks, vendor/cargo bikes, fictional uppercase signs, lanterns, stools
import { kb17KimMaAlley } from './kb17_kim_ma_alley.js'; // KB17: Ngách 629/22 Phố Kim Mã street life - paved shoulders + kerb + gutter, street trees, pots, variety props, mouth sign (tile -10,0 only)
import { lb03Ngo62 } from './lb03_ngo62.js'; // LB03: Ngo 62 Tran Quy Cap lane dressing - narrow pavement + open drain, street trees, gate posts + plate 62, pots (tile -3,0 only)

// ---- MP11 (WAVE 17): traffic-signal poles at real major junctions ----
// 25_traffic.js consumes city.lightsPoles for its pole + lamp state machine and
// the NPC stop-on-red behaviour; OSM mode returned [] so the fallback scattered
// ~48 poles at raw 'j' node centres, i.e. ON the carriageway. MP11 fills it from
// the OSM road graph: a 'j' node whose incident (non-bridge) arms are ALL major
// roads (motorway/trunk/primary/secondary incl. links) gets ONE signal pole on
// the kerb corner -- the diagonal pair R02's dynamic mast-arms do NOT use (MP11
// takes wedges (A,-B)/(-A,B); R02 uses (A,B)/(-A,-B)), so the two systems never
// share a pole spot. Clearance guard (v2): >= w/2 + 0.8 m from EVERY nearby edge
// (global 50 m grid; gate mp11gate1 found v1 poles inside an ADJACENT road's
// carriageway band -- incident-arms-only clearance missed those), >= 6 m from the
// junction centre, 15 m dedup. Pure data -- 25_traffic's
// three instanced meshes already exist (fallback capacity), draw calls unchanged.
const MP11_MAJOR = {
  motorway: 1, trunk: 1, primary: 1, secondary: 1,
  motorway_link: 1, trunk_link: 1, primary_link: 1, secondary_link: 1,
};
const MP11_MARGIN = 1.7;  // kerb offset past the carriageway edge (m)
const MP11_CLR = 0.8;     // extra clearance from any incident edge (m)
const MP11_SIN = 0.34;    // min |sin| between chosen arms (~20 deg skew)
const MP11_MINC = 6.0;    // min distance from the junction centre (m)
const MP11_DEDUP = 15.0;  // two junctions on one kerb: keep the first (m)

function mp11SignalPoles(nodes, edges) {
  const inc = nodes.map(() => []);
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (e.bridge) continue;
    if (e.a >= 0 && e.a < nodes.length) inc[e.a].push(i);
    if (e.b >= 0 && e.b < nodes.length) inc[e.b].push(i);
  }
  const poles = [];
  const segDist = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    let t = L2 < 1e-9 ? 0 : ((px - ax) * dx + (pz - az) * dz) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
  };
  const clearOf = (cx, cz, es) => {
    for (const i of es) {
      const e = edges[i];
      const a = nodes[e.a], b = nodes[e.b];
      if (segDist(cx, cz, a.x, a.z, b.x, b.z) < (e.w || 7) / 2 + MP11_CLR) return false;
    }
    return true;
  };
  // v2: global clearance -- bucket every non-bridge edge into 50 m grid cells by
  // bbox (padded 15 m >= max w/2 + CLR), so a candidate can be tested against ALL
  // roads near it, not just its own junction's arms.
  const CELL = 50, gk = (gx, gz) => (gx + 200) * 4096 + (gz + 200);
  const grid = new Map();
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (e.bridge) continue;
    const a = nodes[e.a], b = nodes[e.b];
    const pad = 15;
    const gx0 = Math.floor((Math.min(a.x, b.x) - pad) / CELL), gx1 = Math.floor((Math.max(a.x, b.x) + pad) / CELL);
    const gz0 = Math.floor((Math.min(a.z, b.z) - pad) / CELL), gz1 = Math.floor((Math.max(a.z, b.z) + pad) / CELL);
    for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
      const k = gk(gx, gz);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    }
  }
  const clearGlobal = (cx, cz, es) => {
    if (!clearOf(cx, cz, es)) return false;
    const gx = Math.floor(cx / CELL), gz = Math.floor(cz / CELL);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const arr = grid.get(gk(gx + dx, gz + dz));
      if (!arr) continue;
      for (const i of arr) {
        if (es.indexOf(i) >= 0) continue; // already covered by clearOf
        const e = edges[i];
        const a = nodes[e.a], b = nodes[e.b];
        if (segDist(cx, cz, a.x, a.z, b.x, b.z) < (e.w || 7) / 2 + MP11_CLR) return false;
      }
    }
    return true;
  };
  for (let n = 0; n < nodes.length; n++) {
    if (nodes[n].type !== 'j') continue;
    const es = inc[n];
    if (es.length < 2) continue;
    let allMajor = true;
    for (const i of es) if (!MP11_MAJOR[edges[i].kind]) { allMajor = false; break; }
    if (!allMajor) continue;
    // arm unit vectors (pointing away from the junction) + carriageway half widths
    const arms = [];
    for (const i of es) {
      const e = edges[i];
      const f = e.b === n ? e.a : e.b;
      const ux = nodes[f].x - nodes[n].x, uz = nodes[f].z - nodes[n].z;
      const L = Math.hypot(ux, uz);
      if (L < 0.5) continue;
      arms.push([ux / L, uz / L, (e.w || 7) / 2]);
    }
    if (arms.length < 2) continue;
    // most perpendicular valid arm pair (first wins ties -- deterministic)
    let best = null;
    for (let ai = 0; ai < arms.length; ai++) {
      for (let bi = ai + 1; bi < arms.length; bi++) {
        const A = arms[ai], B = arms[bi];
        const s = Math.abs(A[0] * B[1] - A[1] * B[0]);
        if (s >= MP11_SIN && (best === null || s > best[0])) best = [s, A, B];
      }
    }
    if (!best) continue;
    const A = best[1], B = best[2];
    const offA = A[2] + MP11_MARGIN, offB = B[2] + MP11_MARGIN;
    const x0 = nodes[n].x, z0 = nodes[n].z;
    const cands = [
      [x0 + A[0] * offB - B[0] * offA, z0 + A[1] * offB - B[1] * offA],
      [x0 - A[0] * offB + B[0] * offA, z0 - A[1] * offB + B[1] * offA],
    ];
    let chosen = null;
    for (const c of cands) {
      if (Math.hypot(c[0] - x0, c[1] - z0) < MP11_MINC) continue;
      if (clearGlobal(c[0], c[1], es)) { chosen = c; break; }
    }
    if (!chosen) {
      // push a candidate outward (max 3 m), re-checking centre + clearance
      for (const c of cands) {
        let px = c[0], pz = c[1];
        for (let k = 0; k < 4 && !chosen; k++) {
          const vx = px - x0, vz = pz - z0, L = Math.hypot(vx, vz) || 1;
          px += (vx / L) * 0.75; pz += (vz / L) * 0.75;
          if (Math.hypot(px - x0, pz - z0) < MP11_MINC) continue;
          if (clearGlobal(px, pz, es)) chosen = [px, pz];
        }
        if (chosen) break;
      }
    }
    if (!chosen) continue;
    let dup = false;
    for (const p of poles) {
      if (Math.abs(p.x - chosen[0]) < MP11_DEDUP && Math.abs(p.z - chosen[1]) < MP11_DEDUP) { dup = true; break; }
    }
    if (dup) continue;
    poles.push({ x: Math.round(chosen[0] * 100) / 100, z: Math.round(chosen[1] * 100) / 100 });
  }
  return poles;
}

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

// N05: generator form of the tile build. Every yield is a slice boundary the
// caller (sliceBuild/runSlices) can pause on; house/district builders take hc
// (initial chunk size) and self-chunk + yield between chunks. hc = 0 = fully
// synchronous single pass (boot path + compat wrapper below).
// v11/F2 r9: set by buildOsmCity to its islGrid (dry-land carve-out grid for
// isWater). Tile passes harvest kind=bridge deck rings into it: the Huc-bridge
// deck is an OSM building footprint (kind=bridge, tile 0,-1) lying on the lake
// ring, and the landmarks-islands carve-out masks only the first ~4 m of its
// 50.7 m span, so 11 deck points still read isWater()=true and the water-net
// can drown a rider standing on the deck (pz13). Boot tiles (3x3 around spawn)
// are awaited before the ready-gate, so probe-visible isWater() is
// deterministic; tiles streamed later top the grid up the same way.
let islGridRef = null;

function* buildTileMeshesGen(THREE, mats, data, colliders, ctx, hc = 0) {
  if (islGridRef) for (const b of data.buildings || []) { // v11/F2 r9: bridge-deck dry carve-out
    if (!b || b.kind !== 'bridge' || !Array.isArray(b.ring)) continue;
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (const p of b.ring) {
      if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0];
      if (p[1] < minz) minz = p[1]; if (p[1] > maxz) maxz = p[1];
    }
    if (maxx > minx) gridAdd(islGridRef, 250, minx, minz, maxx, maxz, b.ring);
  }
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
  const deckElev = (ctx && ctx.deckElev) || null; // [MP08] elevated-deck segs for flat-dup ribbon removal
  for (const r of data.roads || []) {
    // [MP08] skip flat ground ribbons duplicating an elevated flyover deck (road classes
    // only — footway/path sidewalks under a deck are kept). Chord test first->last pt;
    // deck-dup roads are straight. Visual only (traffic graph filtered separately above).
    if (deckElev && !r.bridge && r.pts && r.pts.length >= 2 && !RENDER_ONLY.has(r.cls) &&
        flatDupDeck(deckElev, r.pts[0][0], r.pts[0][1], r.pts[r.pts.length - 1][0], r.pts[r.pts.length - 1][1], 1.5)) continue;
    const y = (ROAD_Y[r.cls] !== undefined ? ROAD_Y[r.cls] : 0.06) + (r.dy || 0); // B04: per-record dy tiebreak (<=4mm) kills same-cls junction z-fight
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
  yield 0; // [F8-slice] cat diem sau vong roads (boot 266ms -> chia nho)
  // Z23: rail rendering moved to railway.js (buildRailway call after the add() line)
  const cCol = {};
  const colOf = (hex) => cCol[hex] || (cCol[hex] = tintCol(hex, 0, 1));
  for (const w of data.water || []) pushRing(waterA, w.ring, 0.02, colOf(WATER_COL[w.kind] || WATER_COL.lake), THREE);
  for (const g of data.green || []) pushRing(greenA, g.ring, 0.035, colOf(GREEN_COL[g.kind] || GREEN_COL.park), THREE);
  // Nhà ống pass (houses.js): split walls into shopfront units, signs,
  // balconies, roofs; adds its own colliders. Landmark footprints are skipped
  // (scenery.js models them).
  yield 0; // [F8-slice] sau vong water/green ring
  const waterHide = makeWaterHide(data.water); // AU08
  const bFil = (data.buildings || []).filter((b) => b.kind !== 'houseboat' && !waterHide(b) && !hideSceneryBuilding(b) && !iconHide(b) && !placeHide(b) && !parkHide1(b) && !parkHide(b) && !parkHide5(b) && !parkHide6(b) && !cv07ParkHide(b) && !cv09ParkHide(b) && !parkHide10(b) && !parkHide11(b) && !cv12ParkHide(b) && !parkHide13(b) && !parkHide14(b)); // N09: houseboats -> river_isle.js
  const bData = { ...data, buildings: clearRoads(fixOverlaps(bFil, ctx && ctx.key), data.roads, ctx).buildings }; // TR02: road-clear common check (shrink/shift/skip houses standing on a carriageway) AFTER Z04
  yield 0; // [F8-slice] sau bFil+bData (fixOverlaps/clearRoads)
  const hf03Plots = hf03TakeSchools(bData); // HF03: pull real school plots out of the civic/house passes
  const hf03Geos = hf03CivicExtra(THREE, hf03Plots, data, ctx && ctx.key);
  if (hf03Plots.length) hf03Colliders(colliders, hf03Plots);
  yield 0; // [F8-slice] sau hf03
  const zoning = applyTileZoning(bData, data); // ZN00: ONE zoning pass (annotate + global drop/lawn + handler actions) before civic/houses
  applyFootprintClearance(bData, data); // AU07: footprint-level road clearance (shrink-to-clear; deep-in-road drop) after the centroid pass
  for (const s of zoning.lawnSpots) { const lr = []; for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; lr.push([s.x + Math.cos(a) * s.r, s.z + Math.sin(a) * s.r]); } pushRing(greenA, lr, 0.04, colOf(GREEN_COL.park), THREE); } // ZN00 lawns reuse the green accumulator (no new materials/draw calls)
  yield 0; // [F8-slice] sau zoning+clearance+lawns
  zoneKttDecorPass(THREE, group, meshes, bData, data); // ZP03: cage balconies + courtyard trees (after zoning, before civic pulls slabs out)
  yield 'civic';
  yield* zoneStatePass(THREE, group, meshes, bData, colliders); // state zones: offices, gardens, lawns [F8-slice2: generator]
  yield 0; // [F8-slice] sau zoneStatePass (civic 425ms -> chia be)
  yield* districtCivicPass(THREE, group, meshes, bData, colliders, hf03Geos.length ? hf03Geos : null); // D2: villa / civic / tower district pass (+ HF03 extra) [F8-slice2: generator]
  yield 0; // [F8-slice] sau districtCivicPass
  yield* zoneVillaPass(THREE, group, meshes, bData, colliders); // ZN02: villa zones (embassy + french) before nhà ống [F8-slice2: generator]
  yield 0; // [F8-slice] sau zoneVillaPass
  yield* qs07RoofPass(THREE, group, meshes, bData); // QS07: pitched caps on OSM roof:shape buildings (1 draw/tile) before nhà ống [F8-slice2: generator]
  const houses = (yield* houseMeshesGen(THREE, mats, bData, colliders, ctx, hc)) || [];
  for (const m of houses) { faceFront(m); group.add(m); meshes.push(m); }
  for (const m of (yield* districtHousesGen(THREE, mats, bData, hc)) || []) { group.add(m); meshes.push(m); } // Đợt 3 D1: district housing overlays
  for (const m of (yield* vanmieuMassingGen(THREE, bData, hc)) || []) { group.add(m); meshes.push(m); } // GG01 (WAVE 50a): van mieu corner weathering, <=2 draws
  for (const m of (yield* vanmieuStreetlifeGen(THREE, bData, hc)) || []) { group.add(m); meshes.push(m); } // GG02 (WAVE 50b): QTG/Van Mieu street life, <=3 draws
  yield 'street';
  if (mats.__street) { // N05fix2: delegate to the per-section generator (yields stA..stH reach runSlices)
    const stOut = yield* mats.__street.tileGen(THREE, mats, data, ctx && ctx.key);
    for (const m of stOut) { faceFront(m); group.add(m); meshes.push(m); }
  }
  yield 'decor';
  if (mats.__decor) for (const m of mats.__decor.tile(THREE, mats, data, ctx && ctx.key)) { group.add(m); meshes.push(m); } // I02 street decor: per-instance yaw baked in, no faceFront
  for (const m of buildParkFurniture(THREE, data, ctx)) { group.add(m); meshes.push(m); } // Z12 park furniture (trees/benches/paths in OSM green parks; instanced + shared geo, no faceFront)
  yield 'plots';
  if (mats.__plots) for (const m of mats.__plots.tile(THREE, mats, data, ctx && ctx.key, ctx)) { group.add(m); meshes.push(m); } // B02 plot fills: yard/tree/alley_house instanced per tile, yaw baked in, no faceFront; TR02: ctx carries roadSegs for the alley-house road check
  yield 0; // [F8-slice] sau __plots.tile (plots 121ms -> chia be)
  for (const m of pu06(THREE, ctx && ctx.key)) { group.add(m); meshes.push(m); } // PU06: Hoa Lo consultation overlay (gate lettering, coils, HV poles, khu C/D + corridors, garden); additive meshes only, no colliders
  for (const m of ps09Square(THREE, ctx && ctx.key)) { group.add(m); meshes.push(m); } // PS09: Ba Dinh square plaza + tree grid; tile-gated to "-4,-2"; 2 merged meshes (+2..3 draws), 0 colliders, noCast paving
  for (const m of qk09Dknt(THREE, ctx && ctx.key)) { group.add(m); meshes.push(m); } // QK09: DKNT square granite tiles + 2 fountains + 8 planters; tile-gated to "0,0"; 2 merged meshes (+2 draws), 0 colliders, noCast tiles
  for (const m of qu05Surround(THREE, data, ctx && ctx.key)) { group.add(m); meshes.push(m); } // QU05: lotus clusters + basin kerb computed from the tile's own OSM water[] rings; tiles "-4,-2"/"-5,-2" only; 1 merged mesh (+1 draw per tile), 0 colliders
  yield 0; // [F8-slice] sau cluster overlay landmark
  add(roadA, mats.road, true); add(paveA, mats.pave, true); add(railA, mats.rail, true);
  if (data.rail && data.rail.length) for (const m of buildRailway(THREE, data, ctx)) { group.add(m); meshes.push(m); }
  yield 0; // [F8-slice] sau add+buildRailway
  for (const m of pw02KinhThien(THREE, ctx && ctx.key)) { group.add(m); meshes.push(m); } // PW02: Điện Kính Thiên (tile -3,-2 only)
  for (const m of qr03Dongxuan(THREE, data, ctx && ctx.key)) { group.add(m); meshes.push(m); } // QR03: Dong Xuan wholesale frontage (tile -1,-3 only); 4 merged meshes (+4 draws), 0 colliders
  for (const m of gy20Morning(THREE, data, ctx && ctx.key)) { group.add(m); meshes.push(m); } // GY20: Dong Xuan morning market life (tile -1,-3 only); 2 merged meshes (+2 draws), 0 colliders
  for (const m of gj01OperaPlaza(THREE, data, ctx && ctx.key)) { group.add(m); meshes.push(m); } // GJ01: opera plaza wings (tiles 1,0+1,1); <=2 merged meshes, 0 colliders
  for (const m of gj02TrangTienLife(THREE, data, ctx && ctx.key)) { group.add(m); meshes.push(m); } // GJ02: Trang Tien street life (tile 1,0); 4 merged meshes, 0 colliders
  for (const m of gx14NhtLife(THREE, data, ctx && ctx.key)) { group.add(m); meshes.push(m); } // GX14: Nguyen Huy Tu street life (tile 1,3 only); 2 merged meshes (+2 draws), 0 colliders
  for (const m of kb17KimMaAlley(THREE, data, ctx && ctx.key)) { group.add(m); meshes.push(m); } // KB17: Kim Ma ngach 629/22 life (tile -10,0 only); 2 merged meshes + 2 canvas signs (+4 draws), 0 colliders
  for (const m of lb03Ngo62(THREE, data, ctx && ctx.key)) { group.add(m); meshes.push(m); } // LB03: ngo 62 Tran Quy Cap lane dressing (tile -3,0 only); 1 merged mesh + 1 plate quad (+2 draws), 0 colliders
  yield 0; // [F8-slice] sau cluster landmark pw02..lb03
  add(waterA, mats.water, true); add(greenA, mats.green, true);
  // shared (module-cached) geometries must survive tile unloads
  return { group, geos: meshes.filter((m) => !m.userData.shared).map((m) => m.geometry) };
}

// N05: sync drain (hc = 0 => no yields fire) — identical output to the old
// monolithic buildTileMeshes; export kept for compatibility/other callers.
export function buildTileMeshes(THREE, mats, data, colliders, ctx) {
  const it = buildTileMeshesGen(THREE, mats, data, colliders, ctx, 0);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

// N05 slice runner: pulls the generator in ~50 ms work slices, yielding to the
// event loop between slices so the main thread never blocks longer than one
// slice (target: 50 ms per frame). sliceTail serializes concurrent tile
// builds — two tiles streaming at once must not stack their slices.
const SLICE_MS = 50;
let sliceMax = 0, sliceSlices = 0, sliceTail = Promise.resolve();
// N05fix: worst ms per phase tag — which segment blows the sliceMsMax cap.
// Tag = the yield value that STARTED the segment ('boot' = first segment;
// string yields: boot(prologue) civic h h_wall h_sign h_shop h_dress d
// street decor plots). Numeric yields keep the previous tag.
const sliceTags = {};
const sleep0 = () => new Promise((r) => setTimeout(r, 0));
function runSlices(it) {
  return (async () => {
    let work = 0, acc = 0, tag = 'boot';
    for (;;) {
      const t0 = performance.now();
      const r = it.next();
      const dt = performance.now() - t0;
      if (dt > sliceMax) sliceMax = dt;
      if (!(dt <= (sliceTags[tag] || 0))) sliceTags[tag] = dt;
      sliceSlices++;
      if (r.done) return { value: r.value, workMs: work };
      if (typeof r.value === 'string') tag = r.value;
      work += dt; acc += dt;
      if (acc >= SLICE_MS) { acc = 0; await sleep0(); }
    }
  })();
}
function sliceBuild(it) {
  const p = sliceTail.then(() => runSlices(it));
  sliceTail = p.then(() => {}, () => {});
  return p;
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

// [MP08] flat-duplicate-under-flyover removal (WAVE 17). A flat (non-bridge) road
// whose alignment runs along an ELEVATED drivable deck (>=60% of its length within
// halfW+1.5 m) is a phantom ground copy of the flyover: it siphons traffic off the
// deck (breaking "drivable with correct ramps") and z-fights beneath it. deckElev is
// the elevated-deck segment list (built from nav.bridges); flatDupDeck tests a straight
// chord against it. Cross-streets passing UNDER a deck (<60% overlap) are untouched.
// Census 2026-12-11: 4 graph edges + 8 tile road ribbons removed map-wide (footway
// sidewalks kept); net draw calls <=0 (ribbons only removed, none added).
function nearDeckAny(segs, x, z, rad) {
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i], lim = s.hw + rad;
    if (x < Math.min(s.ax, s.bx) - lim || x > Math.max(s.ax, s.bx) + lim ||
        z < Math.min(s.az, s.bz) - lim || z > Math.max(s.az, s.bz) + lim) continue;
    if (segDist2(x, z, s.ax, s.az, s.bx, s.bz).d2 <= lim * lim) return true;
  }
  return false;
}
function flatDupDeck(segs, x0, z0, x1, z1, rad) {
  const L = Math.hypot(x1 - x0, z1 - z0);
  if (L <= 0 || !segs.length) return false;
  const n = Math.max(2, Math.round(L / 3));
  let hit = 0;
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    if (nearDeckAny(segs, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, rad)) hit++;
  }
  return hit / n >= 0.6;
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
  // [F4/pz14] "dispose ô xa": the UNLOAD_R hysteresis keeps one extra ring resident on top of
  // the load window — ceiling 5x5=25 tiles at lowfx (window 9), 7x7=49 at full fx (window 25);
  // a 25-minute walk actually reaches ~12 and ~30-35, and the ring never shrinks afterwards, so
  // renderer.info grew with distance travelled while fps fell with it (pz14: geo +150%, tex +275%,
  // ~3000 calls over 25 min). The extra ring starts at 500 m, where FogExp2(0.0013) has washed
  // out ~34% of the silhouette, ~50% at 620 m and ~82% at 1 km: it buys little visibility for
  // up to 2.8x the resident set.
  // Cap the resident set by WORLD DISTANCE too: a tile outside the load window survives only while
  // the camera is within KEEP_EDGE m of its box, so tiles ahead of the walk stay loaded and the
  // ones left behind are disposed. KEEP_EDGE is below the guaranteed minimum box distance of the
  // first ring outside the window (dd == LOAD_R+1 => at least 500 m at lowfx, 1000 m at full fx),
  // so the rule disposes exactly that ring and nothing closer: the player can never be inside or
  // within 1 km of an evicted tile (no clip / no fall), and an evicted tile is outside `want`
  // (dd > LOAD_R) so it is never reloaded until the camera moves => no thrash. Pure function of
  // camera position (no wall clock) => the PU05 reload-determinism episode still sees the same
  // resident set for the same path; tiles inside the LOAD_R window are never evicted by this rule.
  const KEEP_EDGE = lowfx ? 620 : 900;
  const edgeDist = (rec, cx, cz) => {
    const dx = Math.max(rec.i * TILE - cx, 0, cx - (rec.i + 1) * TILE);
    const dz = Math.max(rec.j * TILE - cz, 0, cz - (rec.j + 1) * TILE);
    return Math.sqrt(dx * dx + dz * dz);
  };
  const get = (f) => fetch('assets/osm/' + f).then((r) => {
    if (!r.ok) throw new Error('osm: cannot load ' + f + ' (HTTP ' + r.status + ')');
    return r.json();
  });
  const [index, graph, nav, lmData, stData, hf03Data] = await Promise.all([get('index.json'), get('graph.json'), get('nav.json'),
    get('landmarks.json').catch(() => null), get('streets.json').catch(() => null), get('hf03_schools.json').catch(() => null)]); // HF03 data optional
  hf03SetSchools(hf03Data); // HF03: 18 real school plots (null-safe when the file is absent)
  // TR02: global carriageway network for the road-clear checks = graph.json PLUS the
  // tile-road asset (assets/osm/road_tile_segs.json, perf_bench/tr02_gen_road_segs.cjs).
  // A boundary road is recorded in only ONE tile's JSON, so the own-tile view misses it;
  // the asset makes the full network deterministic at startup. Asset is OPTIONAL
  // (missing/old tree => graph-only behaviour, never an error).
  let roadAsset = null;
  try { const ra = await fetch('assets/osm/road_tile_segs.json'); if (ra.ok) roadAsset = await ra.json(); } catch (e) { /* optional asset */ }
  const carrSegs = buildRoadSegs(graph);
  if (roadAsset) addAssetRoads(carrSegs, roadAsset);
  // QA91 (B5): asset-only index so onRoad() can consult the OSM-truth curved network
  // (graph.json chords alone miss bulging streets — see the fallback in onRoad below).
  const roadAssetIdx = roadAsset ? addAssetRoads(makeIdx(), roadAsset) : null;
  setStreetIndex(stData); // street names -> per-street look profiles (profiles.js)
  setRoadGraph(graph); // TR01: feed the road graph to the trunk guard (strict w/2 test)
  setIconData(lmData); // real landmark footprints (tools/osm/landmarks.mjs)
  // F7: spawn point lets buildAllLandmarkX place far landmarks from META now and
  // defer their GEOMETRY to idle slices (they are >300 m-culled at boot anyway).
  const _sp = nav && nav.spawn;
  const lmx = await buildAllLandmarkX(THREE, Object.assign({}, opts, {
    spawnX: _sp && Number.isFinite(_sp.x) ? _sp.x : 0,
    spawnZ: _sp && Number.isFinite(_sp.z) ? _sp.z : -260,
  })); // I03: hand-built landmarks hide the stand-ins under them
  const lmxHit = (x, z) => lmx.placed.some((p) => {
    const c = p.collider;
    return x >= c[0][0] && x <= c[1][0] && z >= c[0][2] && z <= c[1][2];
  });
  // TR02: named places standing on a carriageway are shrunk/shifted/skipped at the source
  // (COPY only — lmData stays original: B1 suppression + lmAllRings consume the untouched rings)
  const lmDataRC = lmData && Array.isArray(lmData.places)
    ? Object.assign({}, lmData, { places: fixPlacesRings(lmData.places, carrSegs).places }) : lmData;
  setPlaces(lmDataRC, (x, z) => iconHide({ ring: [[x, z]] }) || lmxHit(x, z)); // named places -> kit.js
  // I01: landmark footprints keep kit houses off landmark grounds
  const lmRings = lmData && lmData.items
    ? Object.values(lmData.items).filter((it) => it && it.ring).map((it) => it.ring) : [];
  // Z18: the Lotte ring lives in `places`, not `items`, so it never reached this
  // grid — its podium footprint does, via the landmark module's own META
  lmRings.push(lottePodiumRing());
  for (const r of hf03YardRings()) lmRings.push(r); // HF03: school yards keep kit houses off school grounds
  // B1: landmark footprint rings (items + places) suppress the road ribbons
  // rendered under them. World coords, same space as the tile data.
  const lmAllRings = [];
  if (lmData) {
    for (const it of Object.values(lmData.items || {}))
      if (it && it.ring && it.ring.length > 2) lmAllRings.push(it.ring);
    for (const p of lmData.places || [])
      if (p && p.ring && p.ring.length > 2) lmAllRings.push(p.ring);
  }
  setLandmarkRings(lmAllRings); // ZN00: landmark-yard rings for the zone engine's global rule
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

  // [F8/F3 v11fix] Luoi tam giac XZ cho co che chung camera-vs-mesh (CLAUDE
  // 14:02Z: khong loc ten/loai). [F8 Fix 2] InstancedMesh (kit + decor pool)
  // duoc expand theo instance vao luoi trong solidray.addGroup -> het Class B
  // sixSR=0 khi camera nam trong kit mesh.
  // srCell qua URL (?srCell=8) de probe A/B kich thuoc cell; srCell=0 = tat.
  // srAdd: microtask — bucketing (~50ms/20k tris) khong goc nhac frame khi stream.
  const solidRay = (() => {
    let c = 4;
    try { const m = /[?&]srCell=(\d*\.?\d+)/.exec(location.search); if (m) c = +m[1]; } catch (_) { /* node */ }
    if (!(c > 0)) return { cell: 0, stats: { queries: 0, queryMs: 0, hits: 0, buildMs: 0, meshes: 0, tris: 0, cells: 0 }, addGroup() {}, removeGroup() {}, compact() {}, rayHit() { return false; }, contains() { return false; } };
    // F3 bug#1 (chu tich 04:49Z; F7 solid list 05:05Z): open-foliage meshes
    // (gx17-trees / lm-tree-* / hf07-willow) are RAY-ONLY in the grid: parity
    // contains() on open leaf quads false-positives under canopies (corr=null
    // all 12 ENCL samples), but camera clearance (srClearAt/srRayClear, ruling
    // CLAUDE 14:02Z: khong loc ten/loai) MUST still see trunks via rayHit —
    // b281b6dd dropped them from the grid entirely and quick test f3_lt_c2
    // showed the orbit then lands inside a trunk (enclClip=1, mind=0.001).
    const NO_SR = /^(lm-tree-|gx17-trees$|hf07-willow$)/;
    return createSolidRay({ cell: c, rayOnly: (o) => NO_SR.test(o.name || '') });
  })();
  const srAdd = (g) => { if (g) queueMicrotask(() => { try { solidRay.addGroup(g); } catch (e) { console.warn('osm_city: solidRay add failed', e && e.message); } }); };

  // I03: landmark group + world-AABB colliders. KNOWN-OBB ids (keangnam, ncc,
  // hanoi_museum, my_dinh, military_museum) sit west of the ground edge by
  // design — real coords, documented in landmarks_x/index.js ENTRIES.
  if (lmx.group) { group.add(lmx.group); srAdd(lmx.group); }
  for (const p of lmx.placed) colliders.add(p.collider[0], p.collider[1], p.collider[2]);

  // MP07: metro viaducts 2A (Cat Linh–Ha Dong) + T3 (Nhon–Hanoi), visual only.
  { const mt = buildMetro(THREE); if (mt) { group.add(mt.group); srAdd(mt.group); } }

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
  // v11/F2: the Hoan Kiem islands are DRY land sitting inside the lake ring —
  // without this carve-out isWater() is true on the island (lake ring #107
  // fully contains isl0), so the water-net bleeds a rider standing on solid
  // ground at the Huc-bridge island end. Islands come from landmarks.json
  // top-level `islands` (same rings buildIcons draws as land).
  const islGrid = new Map();
  for (const r of (lmData && lmData.islands) || []) {
    if (!Array.isArray(r) || !Array.isArray(r[0])) continue;
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (const p of r) {
      if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0];
      if (p[1] < minz) minz = p[1]; if (p[1] > maxz) maxz = p[1];
    }
    if (maxx > minx) gridAdd(islGrid, 250, minx, minz, maxx, maxz, r);
  }
  islGridRef = islGrid; // v11/F2 r9: tile passes push kind=bridge deck rings in here
  function isWater(x, z) {
    const cell = gridGet(wGrid, 250, x, z);
    if (!cell) return false;
    for (const w of cell) if (ptInRing(x, z, w.ring)) {
      const ic = gridGet(islGrid, 250, x, z);
      if (ic) for (const r of ic) if (ptInRing(x, z, r)) return false; // dry island
      return true;
    }
    return false;
  }

  // ---- [qa17-water] static water sheet (Sông Hồng + Hồ Tây), tile-independent ----
  const waterStatic = buildWaterSurface(THREE, nav, wb);
  if (waterStatic) group.add(waterStatic);
  // ---- [/qa17-water] ----

  // Long river crossings (Long Biên, Chương Dương) come from OSM as flat ways:
  // lift them to a real deck height over the water, ramping down on land.
  const DECK_H = 8.5;
  const liftStats = { lifted: 0, skippedHigh: 0 }; // [mp05] lift-gate counters (probe discriminator)
  for (const br of nav.bridges || []) {
    const P = br.pts || [];
    let L = 0, maxY = 0;
    for (let i = 0; i < P.length; i++) {
      if (i) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      maxY = Math.max(maxY, P[i][2] || 0);
    }
    if (L < 600) continue;
    // [mp05] raw OSM elevation <=4 m on a >600 m river crossing is survey noise: Long
    // Bien's west footway arrived at maxY 2.4 and was skipped, leaving a flat ribbon
    // over the water beside the lifted 8.5 m deck. Real elevated structures start
    // higher (Bưởi viaduct maxY 7.0 -> still skipped here, that is MP08's scope).
    if (maxY > 4) { liftStats.skippedHigh++; continue; }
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
    // [mp05] arc length from each end (for the end fade below)
    const dA = new Array(D.length).fill(0), dB = new Array(D.length).fill(0);
    for (let i = 1; i < D.length; i++) dA[i] = dA[i - 1] + Math.hypot(D[i][0] - D[i - 1][0], D[i][1] - D[i - 1][1]);
    for (let i = D.length - 2; i >= 0; i--) dB[i] = dB[i + 1] + Math.hypot(D[i + 1][0] - D[i][0], D[i + 1][1] - D[i][1]);
    br.pts = D.map((p, i) => {
      const t = Math.min(1, Math.max(0, 1 - (dist[i] - 40) / 120));
      // [mp05] end fade: when a land approach is shorter than the 160 m water ramp the
      // smoothstep deck ends at y>0 at the way end and drops a cliff onto the road (Long
      // Bien east end: y 2.5 in base). Fade the last 100 m to 0 at both ends so the ramp
      // always meets the road at grade; mid-span is untouched (fade = 1 there).
      const f = Math.min(1, dA[i] / 100, dB[i] / 100);
      return [p[0], p[1], Math.round(DECK_H * t * t * (3 - 2 * t) * f * 100) / 100];
    });
    liftStats.lifted++; // [mp05]
  }

  // Z19: ground-road proximity for pier placement. Piers used to be water-only,
  // so land viaducts (e.g. the Cầu vượt B decks over the Bưởi ring, y≈7) had
  // no piers at all and floated over the road. Now piers also go where y>2.5
  // unless a ground road (non-bridge graph edge, w>=4) is within deckHalf+2 of
  // the pier point. Census 2026-12-11: +87 land piers map-wide (merged into the
  // existing single pier mesh — no new draw calls), 25 near-road samples
  // skipped; the Bưởi decks gain 7 piers (island + approaches).
  const roadSegs = [];
  {
    const gn = graph.nodes || [];
    for (const e of graph.edges || []) {
      if (e.bridge) continue;
      const a = gn[e.a], b = gn[e.b];
      if (!a || !b) continue;
      const w = e.w || 7;
      if (w < 4) continue;
      roadSegs.push([a.x, a.z, b.x, b.z, w / 2]);
    }
  }
  const nearRoad = (x, z, deckHalf) => {
    const m = deckHalf + 2;
    for (const s of roadSegs) {
      const hw = s[4];
      if (x < Math.min(s[0], s[2]) - hw - m || x > Math.max(s[0], s[2]) + hw + m ||
        z < Math.min(s[1], s[3]) - hw - m || z > Math.max(s[1], s[3]) + hw + m) continue;
      const r = segDist2(x, z, s[0], s[1], s[2], s[3]);
      if (r.d2 <= (hw + m) * (hw + m)) return true;
    }
    return false;
  };

  // [n08] flatten raw-ele ramp connectors + snap deck-way ends to road level
  flattenBridgeJunctions(nav);

  // bridges (global, from nav.json — tiles exclude bridge ways)
  const bridgeSegs = [];
  const bRoadA = arr(), bPaveA = arr(), pierGeos = [];
  // MP09: The Húc footbridge (Thê Húc, Hồ Gươm) becomes WALKABLE. landmarks.js
  // theHuc() draws an arched deck — yAt(t) = 0.55 + 2.4·sin(πt), peak 2.95 m,
  // walkway strip top +0.20, plan bow L·0.03 ≈ 1.39 m — but the nav pts are
  // flat y=0 and footbridges were excluded from bridgeSegs (drivable-only),
  // so the player walked at water level THROUGH the arch and drowned on the
  // low ends. Push arch-matched chord segments into bridgeSegs (max lateral
  // bow 1.39 + half-deck 1.3 < lim w/2+2 = 3.3) and add two bowed poly rail
  // strips (posts ±rl=1.2 about the bowed centreline; strip 1.05..1.35 out)
  // so the walkway is enclosed. Constants mirror landmarks.js theHuc().
  const HUC = { a: [52.3, -215.5], b: [6.3, -220] }; // shore end ↔ island end
  const hucIs = (br) => {
    if (!br || br.cls !== "footway" || !br.pts || br.pts.length < 2) return false;
    const p = br.pts[0], q = br.pts[br.pts.length - 1];
    return (Math.hypot(p[0] - HUC.a[0], p[1] - HUC.a[1]) < 6 &&
            Math.hypot(q[0] - HUC.b[0], q[1] - HUC.b[1]) < 6) ||
           (Math.hypot(p[0] - HUC.b[0], p[1] - HUC.b[1]) < 6 &&
            Math.hypot(q[0] - HUC.a[0], q[1] - HUC.a[1]) < 6);
  };
  const hucWalk = () => {
    const A = HUC.a, B = HUC.b;
    const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz);
    const nx = -(dz / L), nz = dx / L;
    const yAt = (t) => 0.55 + 2.4 * Math.sin(Math.PI * t) + 0.2; // walkway top
    const bow = L * 0.03;
    const off = (t) => bow * Math.sin(Math.PI * t);               // F2: bowed centreline — walkway segs must follow the SAME arc the rail colliders use, else the s=-1 rail crosses the vehicle band mid-span and a throttled scooter crawls 0.4-0.9 m/s for 46 m (pz13 STUCK)
    for (let i = 0; i < 12; i++) {                                // walkable arch
      const t0 = i / 12, t1 = (i + 1) / 12;
      const o0 = off(t0), o1 = off(t1);
      bridgeSegs.push({
        ax: A[0] + dx * t0 + nx * o0, az: A[1] + dz * t0 + nz * o0,
        bx: A[0] + dx * t1 + nx * o1, bz: A[1] + dz * t1 + nz * o1,
        ay: yAt(t0), by: yAt(t1), w: 2.6,
      });
    }
    for (const s of [-1, 1]) {                                    // rail colliders
      const ring = [];
      const rail = (t, off) => {
        const o = bow * Math.sin(Math.PI * t) + s * off;
        return [A[0] + dx * t + nx * o, A[1] + dz * t + nz * o];
      };
      for (let i = 0; i <= 16; i++) ring.push(rail(i / 16, 1.35));
      for (let i = 16; i >= 0; i--) ring.push(rail(i / 16, 1.05));
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const p of ring) {
        if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
        if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
      }
      colliders.add([x0, 0, z0], [x1, 5.5, z1], ring);
    }
  };
  for (const br of nav.bridges || []) {
    pushRibbon(br.drivable ? bRoadA : bPaveA, br.pts, br.w || 6, (i, p) => p[2], 6);
    if (!br.drivable) { if (hucIs(br)) hucWalk(); continue; }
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
        if (y > 2.5 && (isWater(x, z) || !nearRoad(x, z, (br.w || 6) / 2))) {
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
  // [n08] CD bridge detail — concrete folds into the pier merge below (+0 calls),
  // cables add exactly one merged mats.rail mesh (+1 call)
  // [mp05] pass colliders so the CD parapets also get AABBs (+0 draw calls)
  addBridgeDetail(THREE, nav, mats, isWater, pierGeos, group, colliders);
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
  // [MP08] elevated-deck segment list (drivable nav bridges, y>2.5 parts) — the
  // authoritative flyover alignments. Built once from nav.bridges (independent of
  // bridgeSegs so footbridge/ramp detail passes can't leak in).
  const deckElev = [];
  for (const br of (nav.bridges || [])) {
    if (!br.drivable) continue;
    const hw = (br.w || 6) / 2, bp = br.pts;
    for (let i = 0; i < bp.length - 1; i++) {
      const p = bp[i], q = bp[i + 1];
      if (p[2] > 2.5 || q[2] > 2.5) deckElev.push({ ax: p[0], az: p[1], bx: q[0], bz: q[1], hw });
    }
  }
  // drop flat ground roads duplicating an elevated deck; connectivity-guarded so no
  // node is orphaned (both endpoints keep >=1 other edge) and every deck stays reachable
  const nodeDeg = new Map();
  for (const e of (graph.edges || [])) { nodeDeg.set(e.a, (nodeDeg.get(e.a) || 0) + 1); nodeDeg.set(e.b, (nodeDeg.get(e.b) || 0) + 1); }
  const edges = (graph.edges || []).filter((e) => {
    if (e.bridge || RENDER_ONLY.has(e.cls)) return true;
    const a = (graph.nodes || [])[e.a], b = (graph.nodes || [])[e.b];
    if (!a || !b) return true;
    if ((nodeDeg.get(e.a) || 0) < 2 || (nodeDeg.get(e.b) || 0) < 2) return true; // never orphan
    return !flatDupDeck(deckElev, a.x, a.z, b.x, b.z, 1.5);
  }).map((e) => ({ a: e.a, b: e.b, kind: e.kind || 'street', w: e.w || 7, oneway: e.oneway, bridge: e.bridge }));
  // MP13 — alley-mouth mask for parked-scooter rows: a node with >= 3 incident
  // edges AND at least one narrow (< 6.6 m) incident edge is a place where an
  // alley/tube mouth meets another road; street.js keeps bike rows 4 m clear.
  const mouthNodes = [];
  {
    const deg = new Map(), narrowAt = new Map();
    for (const e of edges) {
      deg.set(e.a, (deg.get(e.a) || 0) + 1);
      deg.set(e.b, (deg.get(e.b) || 0) + 1);
      if (e.w < 6.6) { narrowAt.set(e.a, 1); narrowAt.set(e.b, 1); }
    }
    for (const [i, n] of nodes.entries())
      if ((deg.get(i) || 0) >= 3 && narrowAt.has(i)) mouthNodes.push([n.x, n.z]);
  }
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
  // DR01: edges are registered in every cell their bbox (+1 m) overlaps, but the
  // query used to read only the point's own cell -> an edge whose bbox lies in a
  // neighbouring cell was missed even when the point was well inside its hw (the
  // Tràng Tiền tail: samples 2-4 m from edge (436,477)-(468,478) reported off-road
  // because the edge bbox never entered the query cell). Max hw in graph.json is
  // 13.7 m << ECELL 60, so the 3x3 neighbourhood is exhaustive.
  function onRoad(x, z) {
    const ci = Math.floor(x / ECELL), cj = Math.floor(z / ECELL);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const cell = edgeGrid.get((ci + di) + ',' + (cj + dj));
      if (!cell) continue;
      for (const i of cell) {
        const e = edges[i], a = nodes[e.a], b = nodes[e.b], hw = e.w / 2 + 0.5;
        if (segDist2(x, z, a.x, a.z, b.x, b.z).d2 < hw * hw) return true;
      }
    }
    // QA91 (B5): graph.json stores several curving streets as ONE straight chord
    // (ma-may edge (46.5,-800.4)-(91.8,-742.7): the drawn road bulges 16.3 m off it),
    // so a pedestrian on the drawn carriageway reads off-road and loses the vehicle
    // exemption. road_tile_segs.json (TR02 asset, fetched above) carries the OSM-truth
    // curved network; consult it with the same +0.5 m kerb margin. OPTIONAL asset:
    // without it the behaviour is unchanged.
    if (roadAssetIdx && depthIn(roadAssetIdx, x, z).d >= -0.5) return true;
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
    // MP09: deck exemption is surface-relative. The Húc arch ENDS sit at y≈0.75
    // (below the old absolute 2.2 m floor), so a player on the deck near either
    // end would drown. On-deck = within 0.4 m above the surface underfoot;
    // wading in the water below (y≈0) stays water — no bridge deck is that low.
    if (y !== undefined) {
      const b = bridgeYAt(x, z);
      if (b !== null && (y > 2.2 || y > b - 0.4)) return false; // standing on a deck
    }
    return isWater(x, z);
  }
  function groundY(x, z, y0) {
    const y = bridgeYAt(x, z);
    // DR13: y-gated deck-follow - deck only when the caller's height is
    // undefined (placement/teleport semantics kept) or within 2.5 m of the
    // deck (ramp climbs are incremental, gate stays open); consumers passing
    // UNDER a grade-crossing deck stay on the ground instead of snapping up.
    if (y !== null && (y0 === undefined || Math.abs(y0 - y) <= 2.5)) return y;
    // BUG#3 longbien-sunk: the N09 islet dyke (river_isle.js) is drawn up to
    // 1.22 m but merged with no collider, so the player sank into it at Cau
    // Long Bien (611,-1611). Follow the drawn surface instead, same DR13 gate.
    if (nav && typeof nav.isleY === 'function') {
      const iy = nav.isleY(x, z);
      if (iy > 0 && (y0 === undefined || Math.abs(y0 - iy) <= 2.5)) return iy;
    }
    return 0;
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
    // GT04 (BUGS.md L9): the point found above sits ON the waterline, and
    // isWater() still counts it as water, so the player water net
    // (30_player.js:981-1005) re-fires every step: -10 hp each time, the
    // "push ashore" never leaves the water, death respawns back in the same
    // spot -> drowning loop + softlock. Hand back a DRY point instead:
    // nearest radius first, and the spot 1.5 m beyond it must be dry too so
    // the player is not left on a 0.5 m sliver. Water wider than 25 m keeps
    // the old behaviour (no dry spot within range).
    // F2/pz13 (2026-12-13): exactly ON the ring the crossing-number test is
    // ambiguous — isWater(bx,bz) can return FALSE, which skipped the fan and
    // handed back the input point itself (probe: shoreNear(81.03,-139.98) ->
    // (81.0,-140.0), 0.03 m away; the water net re-fired every frame ->
    // drown loop). Run the fan whenever the INPUT is water too, so a bail
    // from a waterline point still lands dry.
    if (isWater(x, z) || isWater(bx, bz)) {
      fan: for (const r of [1, 2, 3, 5, 8, 12, 18, 25]) {
        for (let a = 0; a < 16; a++) {
          const ang = (a * Math.PI) / 8;
          const cx = bx + Math.cos(ang) * r, cz = bz + Math.sin(ang) * r;
          if (!isWater(cx, cz) &&
            !isWater(cx + Math.cos(ang) * 1.5, cz + Math.sin(ang) * 1.5)) {
            bx = cx; bz = cz;
            break fan;
          }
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

  const street = makeStreetKit(THREE, mats, TX, { lowfx, pois, lmRings: lmAllRings, mouths: mouthNodes }); // MP13 mouths
  group.add(street.life);
  try { const civ = createPy11Civics(THREE); if (civ && civ.group) group.add(civ.group); } catch (e) { /* PY11 cosmetic */ }
  try { const rh = createRh01Corner(THREE); if (rh && rh.group) group.add(rh.group); } catch (e) { /* RH01 cosmetic */ }
  try { const rl = createRl01Evening(THREE); if (rl && rl.group) group.add(rl.group); } catch (e) { /* RL01 cosmetic */ }
  try { const rp3 = createRp03Corner(THREE); if (rp3 && rp3.group) group.add(rp3.group); } catch (e) { /* RP03 cosmetic */ }
  // I02/I06 runtime decor builder: placement is prebaked offline (tools/
  // bake_decor_tiles.mjs -> assets/osm/decor_tiles/<i>_<j>.json), so preload is
  // free and each tile fetches its one decor file as it streams in. Tiles built
  // before their data arrives get a defer() push-in below (props-only, no
  // teardown); tiles built after read decor synchronously via the buildTileMeshes hook.
  const decor = makeDecorKit(THREE, { roadAsset }); // AU11: baked ground decor standing on a wide carriageway is cleared at load (tile-road asset = render truth)
  mats.__decor = decor;
  group.add(decor.poolGroup); // N04: cross-tile decor pool (one InstancedMesh per kind, distance-culled)
  decor.preload().catch(() => { /* prebake kit never rejects; safety only */ });
  hf04Wire(decor, stData); // HF04: tea stalls/bike rows/pho carts (oq+alleys), fences+guards around Lăng; no-op if stData missing
  at12Wire(decor, stData); // AT12: morning breakfast vendors on Hang Ga / Hang Bông (gánh + bánh cuốn stall + xôi cart); no-op if stData missing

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
      // N05: boot keeps the synchronous build (ready-gate contract: spawn area
      // complete at ready); streamed tiles run as ~50 ms slices off the main
      // thread's long-task window. buildMs keeps work semantics either way.
      const tileCtx = { oq: d.oqCenter, TX, isWater, key, inLm, roadSegs: carrSegs, deckElev }; // TR02: ctx.roadSegs = global carriageway index (carrSegs; Z19 has its own local roadSegs for piers)
      let built, workMs = 0;
      if (booting) {
        built = buildTileMeshes(THREE, mats, data, tileCols, tileCtx);
      } else {
        const sb = await sliceBuild(buildTileMeshesGen(THREE, mats, data, tileCols, tileCtx, 32));
        built = sb.value; workMs = sb.workMs;
      }
      // I01: kit houses on this tile's vacant street-front lots (async: template
      // builds are module-cached; meshes go in before prepTile/chunk bookkeeping)
      // E03: streaming tiles defer the kit out of the build window — the tile goes
      // live immediately and the houses attach when the kit resolves (tile-alive +
      // generation guards; boot tiles keep the awaited path so the spawn area is
      // complete at ready). buildMs then measures mesh+prep only.
      const gen = (rec.kitGen = (rec.kitGen || 0) + 1);
      const kitP = buildHouseKit(THREE, mats, data, tileCols, { key, lmRings, graph });
      if (booting) {
        const kit = await kitP;
        rec.kit = kit; // [PU05-fix2] keep for the canonical rebuild episode
        if (kit && kit.meshes) for (const m of kit.meshes) { m.userData.pu05kit = true; built.group.add(m); }
        // HF05: the kit's merged per-tile geometry is NOT shared — register it for
        // unloadTile's dispose (rec.geos = built.geos below picks it up).
        if (kit && kit.geos) built.geos = built.geos.concat(kit.geos);
      // Z18: paved apron bands between the Lotte podium and its service ring (tile t_-9_-1 only)
      for (const m of buildLotteApron(THREE, mats, data, key)) built.group.add(m);
      } else {
        kitPending++;
        kitP.then((kit) => {
          kitPending--;
          const r0 = tiles.get(key);
          // stale (unloaded/reloaded/failed). HF05: the merged kit geometry is
          // PER-TILE, not module-cached, so no one else can dispose it — free it
          // here instead of leaking one geometry (+ its instance buffers) per
          // orphaned kit build. A newer load for the same key builds its own kit.
          if (!r0 || r0.dead || !r0.loaded || !r0.group || r0.kitGen !== gen) {
            if (kit && kit.meshes) for (const m of kit.meshes) { if (m.isInstancedMesh) m.dispose(); }
            if (kit && kit.geos) for (const g of kit.geos) g.dispose();
            return;
          }
          r0.kit = kit; // [PU05-fix2] keep for the canonical rebuild episode
          if (kit && kit.meshes) for (const m of kit.meshes) {
            m.userData.pu05kit = true;
            if (lodOn) { // prepTile + lod.mark parity for a late attach
              m.castShadow = !(m.userData && m.userData.noCast);
              m.receiveShadow = true;
              m.userData.lod = true;
            }
            r0.group.add(m);
          }
          srAdd(r0.group); // [F8/F3] kit den sau (streaming): chi index cac mesh moi
          // HF05: same dispose registration as the boot path — r0.geos is the
          // live rec.geos array (the LOD filter above may have replaced it, so
          // read it through the record, not from built).
          if (kit && kit.geos && r0.geos) r0.geos.push(...kit.geos);
        }, (e) => { kitPending--; console.warn('osm_city: kit attach failed', key, e && e.message); });
      }
      // F6: chunk ALWAYS (not only ?osmlod=1) — tile-spanning merged meshes (zn02-villa,
      // house merges) never frustum-cull, so every loaded tile costs its full triangle
      // count each frame. 125 m cells restore frustum culling; kit meshes stay whole
      // because the PU05 episode rebuilds them by identity (userData.pu05kit).
      const ch = chunkGroup(THREE, built.group, CHUNK, (m) => !!(m.userData && m.userData.pu05kit));
      if (ch.removed.length) {
        const gone = new Set(ch.removed);
        built.geos = built.geos.filter((g) => !gone.has(g)).concat(ch.added);
        for (const g of ch.removed) g.dispose();
      }
      if (lodOn) { prepTile(built.group); lod.mark(built.group); lod.add(key, built.group); }
      buildMs.push(booting ? performance.now() - tb : workMs); // perf probe: main-thread work per tile build (N05: sliced => work sum, not wall)
      rec.group = built.group; rec.geos = built.geos;
      built.group.userData.tileKey = key; // I02 test/debug: per-tile decor checks (i02_decor_test)
      group.add(rec.group);
      srAdd(rec.group); // [F8/F3] index tile meshes (kit-boot + LotteApron da trong built.group)
      rec.loaded = true; loadedKeys.add(key);
      // I06: this tile's baked decor file may still be in flight — defer() pushes
      // the meshes in when it lands (guards: tile still loaded, decor not added yet)
      if (mats.__decor) mats.__decor.defer(key, (ms) => {
        const r = tiles.get(key);
        if (!r || !r.loaded || !r.group) return;
        if (r.group.children.some((c) => c.userData && c.userData.decor)) return;
        for (const m of ms) { m.visible = r.near !== false; r.group.add(m); }
        srAdd(r.group); // [F8/F3] decor den sau: idempotent, chi mesh moi duoc index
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
      solidRay.removeGroup(rec.group); // [F8/F3] danh dau chet truoc khi dispose geometry
      // instanced dressing owns per-tile instanceMatrix/instanceColor buffers
      rec.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    }
    lod.remove(key);
    for (const g of rec.geos || []) g.dispose();
    if (rec.cols) { removeColliders(colliders, rec.cols); rec.cols = null; }
    if (mats.__street) mats.__street.release(key);
    if (mats.__decor) mats.__decor.release(key); // I02: instance buffers freed by the traverse above
    if (mats.__plots) mats.__plots.release(key); // B02: instance buffers freed by the traverse above; shared geos survive
    recentPruneKey(key); // [PU05-fix2] a dead tile must not leave Z06 seam entries behind
    rec.kit = null; rec.loaded = false; loadedKeys.delete(key); rec.group = null; rec.geos = null;
  }
  // [PU05-fix2] kit determinism. The Z06 seam memory in house_kit_build.js (RECENT)
  // accumulates in BUILD order: cold boot builds the 3x3 through nine concurrent
  // loadTile calls (interleaved at their await points), a teleport round trip rebuilds
  // in stream arrival order — the same resident set then yields different reroll/skip
  // outcomes (~110-collider delta + ±1 run-to-run jitter; test31 reload-deterministic).
  // Fix: a mass unload (>= 3 tiles in one streamTo call — the normalization ring flush
  // or a teleport) arms a one-shot episode; at the next quiescence it prunes RECENT and
  // rebuilds every resident kit in canonical tile-key order, so both paths converge on
  // identical placements. Old kit meshes/geos/colliders are dropped per tile by
  // identity (gate runs have lodOn=false, so no chunk re-parenting; osmlod=1 skips).
  // kitPending is held > 0 for the WHOLE episode so QUIET gates can't sample mid-run.
  let pu05Ep = false, pu05EpRun = false;
  let pu05EpFires = 0, pu05EpTiles = 0, pu05EpDrop = 0; // [PU05] episode diagnostics (tileStats)
  const pu05KeyCmp = (a, b) => {
    const p = a.split(','), q = b.split(',');
    return (+p[0] - +q[0]) || (+p[1] - +q[1]);
  };
  async function pu05Episode() {
    if (pu05EpRun || lodOn) return;
    pu05EpRun = true; kitPending++; pu05EpFires++;
    try {
      recentPruneAll();
      const keys = Array.from(loadedKeys).sort(pu05KeyCmp);
      pu05EpTiles = keys.length;
      for (const key of keys) {
        const rec = tiles.get(key);
        if (!rec || !rec.loaded || rec.dead || rec.loading) continue;
        const kit = rec.kit;
        rec.kit = null;
        if (kit) {
          for (const m of kit.meshes || []) {
            if (m.isInstancedMesh) m.dispose();
            if (m.parent) m.parent.remove(m);
          }
          if (kit.geos && rec.geos) {
            const ks = new Set(kit.geos);
            rec.geos = rec.geos.filter((g) => !ks.has(g));
            for (const g of kit.geos) g.dispose();
          }
          if (kit.cols && rec.cols) {
            const kset = new Set(kit.cols);
            // [PU05-fix2b] splice alone left the old kit colliders LIVE in the spatial
            // hash and non-null in colliders.items (tileStats().colliders counts those,
            // collision queries hash those) -> every episode leaked its whole kit set
            // (~2416 items over 25 tiles; gate pu05t31a9 measured it as the +2386 delta).
            // removeColliders is the unloadTile-proven removal (nulls items + clears cells).
            const drop = rec.cols.filter((c) => kset.has(c));
            pu05EpDrop += drop.length;
            removeColliders(colliders, drop);
            for (let x = rec.cols.length - 1; x >= 0; x--) if (kset.has(rec.cols[x])) rec.cols.splice(x, 1);
          }
        }
        const cols = rec.cols || [];
        rec.cols = cols;
        const tc = Object.create(colliders);
        tc.add = (a, b, poly) => {
          const r0 = tiles.get(key);
          if (!r0 || r0.dead || r0.cols !== cols) return null;
          const it = colliders.add(a, b, poly); cols.push(it); return it;
        };
        const [data] = await Promise.all([get(rec.file), houseKitReady()]);
        for (const r of data.roads || []) { // same road-width normalization loadTile applies pre-kit
          if (RENDER_ONLY.has(r.cls) || r.cls === 'service' || r.cls === 'pedestrian' || r.pts.length < 2) continue;
          const m = r.pts.length >> 1, a = r.pts[m - 1], b = r.pts[m];
          const w = roadWidthAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
          if (w) r.width = w;
        }
        const kit2 = await buildHouseKit(THREE, mats, data, tc, { key, lmRings, graph });
        if (rec.dead || !rec.loaded) continue; // unloaded mid-build: the wrapper nulled the adds
        if (kit2 && kit2.meshes) for (const m of kit2.meshes) { m.userData.pu05kit = true; rec.group.add(m); }
        if (kit2 && kit2.meshes) srAdd(rec.group); // [F8/F3] PU05 rebuild: index kit moi
        if (kit2 && kit2.geos && rec.geos) rec.geos.push(...kit2.geos);
        rec.kit = kit2;
      }
    } catch (e) {
      console.warn('osm_city: pu05 kit episode failed', e && e.message);
    } finally {
      kitPending--; pu05EpRun = false;
    }
  }
  let lastCI = null, lastCJ = null; // [qa17-stream] previous streamed tile (teleport burst)
  // [PU05] BUGS.md test31: cold boot streams the LOAD_R window around the BOOT camera
  // tile; when the camera attaches to the player it can sit in a DIFFERENT tile (spawn
  // (136,1): boot cam (0,3,10) -> tile (0,0), attached cam (137,-4) -> tile (0,-1)).
  // The boot window's far row then sits at dd=3 = UNLOAD_R, which never unloads
  // (3 > 3 is false) and is never reloaded after a teleport round trip (3 > LOAD_R),
  // so cold boot keeps 30 tiles/16723 colliders while the round trip settles at
  // 25/14341 — both deterministic, both stable, but different. Fix: after the first
  // camera-tile change (the boot->attach transition), keep unloading tiles outside
  // the canonical LOAD_R window until every queued/inflight load has landed, so all
  // states converge to the settled window. UNLOAD_R hysteresis is untouched for all
  // later movement; only the one-time boot residue is normalized away.
  let pu05Moved = false, pu05Norm = true;
  // [F11-jumpcut B] deferred unloads: a teleport used to dispose the whole ring
  // in ONE streamTo call (row-7 pass0 dt=8283 ms single frame, dLoad -21,
  // dCols -6042). Queue the tiles and drain UNLOAD_PER_FRAME per frame in
  // update(); the quiescence checks below wait for the queue, so the kit
  // episode never rebuilds a tile that is about to be disposed. A tile whose
  // distance verdict changed while queued (camera moved back inside the
  // window) is dropped from the queue and stays resident — no thrash.
  const unloadQ = new Set();
  const UNLOAD_PER_FRAME = 2;
  let lastCX = 0, lastCZ = 0;
  function drainUnloads() {
    if (!unloadQ.size) return false;
    let did = false, n = 0;
    for (const k of Array.from(unloadQ)) {
      if (n >= UNLOAD_PER_FRAME) break;
      const rec = tiles.get(k);
      if (!rec || !rec.loaded || rec.dead) { unloadQ.delete(k); continue; }
      const dd = Math.max(Math.abs(rec.i - lastCI), Math.abs(rec.j - lastCJ));
      const ringOut = dd > UNLOAD_R;
      const farOut = !ringOut && dd > LOAD_R && edgeDist(rec, lastCX, lastCZ) > KEEP_EDGE;
      unloadQ.delete(k);
      if (ringOut || farOut) { unloadTile(k); did = true; n++; } // else: keep resident (camera moved back)
    }
    return did;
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
    // [qa17-stream] QA 1.7 #2 (tiles 0/939 mid-Long-Bien): the old cap (3 inflight,
    // 1-3 queued per 0.35 s call) starved the region around the camera after a
    // teleport or a fast crossing, so the shot landed before tiles streamed.
    // inflight 3 -> 6; and when the camera jumped >= 3 tiles or rides over water
    // (bridge / lake zones — those tiles carry no buildings, builds are cheap)
    // queue the whole backlog at once. Builds stay throttled by buildQ and
    // LOAD_R/UNLOAD_R are untouched: resident tile count, draw calls and tris
    // do not change — only how fast the backlog drains.
    const jump = lastCI === null ? 0 : Math.max(Math.abs(ci - lastCI), Math.abs(cj - lastCJ));
    lastCI = ci; lastCJ = cj; lastCX = cx; lastCZ = cz; // [F11-jumpcut] drain re-checks distance vs these
    if (jump > 0) pu05Moved = true; // [PU05] camera changed tile (boot->attach or a teleport)
    if (jump >= 3) pu05Ep = true; // [PU05-fix3] teleport-scale jump arms the episode even when the far side loaded nothing: the gate tp-backs before the far window settles, so the pu05Un>=3 arm below never fires on the return leg and the reload keeps its inline (jittered) kits — gate pu05t31a9b measured -158 instead of the canonical -30; probe pu05aft9a BACK=14581=cold-30 proves the canonical rebuild is the target. Walking (jump=1/tick) never arms: UNLOAD_R hysteresis untouched.
    const burst = jump >= 3 || isWater(cx, cz);
    let budget = burst ? want.length : Math.max(2, 6 - inflight);
    let pu05Left = 0; // [PU05] want-items the budget did not start this call
    for (const w of want) { if (budget <= 0) { pu05Left++; continue; } budget--; loadTile(w.k); }
    let pu05Un = 0; // [PU05-fix2] ring unloads queued this call — a mass unload arms the kit episode
    for (const k of Array.from(loadedKeys)) {
      const rec = tiles.get(k);
      const dd = Math.max(Math.abs(rec.i - ci), Math.abs(rec.j - cj));
      // [F4] ring hysteresis (dd > UNLOAD_R), the one-shot boot->attach ring flush, OR: outside
      // the load window AND its box farther than KEEP_EDGE m => dispose instead of keep resident.
      // The distance rule is deliberately NOT counted in pu05Un: it fires a tile or two at a time
      // while walking, and >= 3 unloads in one call arms the canonical kit episode (prune RECENT +
      // rebuild every resident kit) — that would turn each tile crossing into a full-kit rebuild
      // hitch, the opposite of the perf goal. Mass unloads (ring flush, teleport) still count, so
      // the PU05 invariant "any mass unload => canonical rebuild" is untouched.
      const ringOut = dd > UNLOAD_R || (pu05Norm && pu05Moved && dd > LOAD_R);
      const farOut = !ringOut && dd > LOAD_R && edgeDist(rec, cx, cz) > KEEP_EDGE;
      if (ringOut || farOut) { unloadQ.add(k); if (ringOut) pu05Un++; continue; } // [F11-jumpcut] defer dispose to drainUnloads; pu05Un arming unchanged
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
    // [F8/RET_CAP] deterministic resident cap (DU YET DP 06:16Z/06:19Z, row-7 rescue):
    // UNLOAD_R hysteresis + farOut (TILE=500 => a ring-3 box is always >= 1000 m from the
    // camera window > KEEP_EDGE 900 m) already keep the steady-state resident set at the
    // LOAD_R window (25 tiles at full fx); this cap only fires on transient landings that
    // outlive a camera move (tiles that entered loadedKeys after the window left them).
    // Evict the farthest excess, never inside the window (F4 no-thrash invariant: an evicted
    // tile is outside `want`, so it is not reloaded until the camera moves), farOut-style:
    // NOT counted in pu05Un, so a cap trim never arms the kit episode.
    const RET_CAP = 26;
    if (loadedKeys.size > RET_CAP) {
      const excess = loadedKeys.size - RET_CAP;
      const over = [];
      for (const k of loadedKeys) {
        const rec = tiles.get(k);
        const dd = Math.max(Math.abs(rec.i - ci), Math.abs(rec.j - cj));
        if (dd > LOAD_R) over.push({ k, dd });
      }
      over.sort((a, b) => b.dd - a.dd);
      for (let n = 0; n < excess && n < over.length; n++) unloadQ.add(over[n].k); // [F11-jumpcut] cap trims defer too (still not counted in pu05Un)
    }
    // [PU05] normalization done once the camera has changed tile and every queued /
    // inflight load has landed: resident set = canonical LOAD_R window, both states equal.
    if (pu05Norm && pu05Moved && inflight === 0 && pu05Left === 0 && unloadQ.size === 0) { pu05Norm = false; pu05Ep = true; } // [PU05-fix2 + F11-jumpcut] norm completion also arms the episode: the full-fx boot block (3x3 at tile (0,0)) is a subset of the settled want window, so the ring flush unloads nothing and the pu05Un arm below would never fire on the cold path. unloadQ drain must finish first: norm must not complete over still-queued unloads
    if (pu05Un >= 3) pu05Ep = true; // [PU05-fix2] mass unload (ring flush / teleport) arms the episode
    if (pu05Ep && !pu05EpRun && !pu05Norm && inflight === 0 && kitPending === 0 && pu05Left === 0 && unloadQ.size === 0) { // [F11-jumpcut] never rebuild kits over tiles still queued for dispose
      pu05Ep = false; pu05Episode(); // fire-and-forget; holds kitPending for the whole run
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

  // [n03] landmarks_x: hard distance cull — hide lmx_* landmark groups beyond
  // LMX_R m (N03 task: cull landmarks beyond 300 m). Hysteresis band (show
  // < LMX_SHOW_R, hide > LMX_R) avoids per-frame flip-flop at the boundary.
  // F7: cull reads placed[i].group (null until geometry is built — far landmark
  // geometry is deferred to idle slices by buildAllLandmarkX/deferred());
  // placed[i].x/z are world coords (lmx group sits at the osm root origin).
  // Tradeoff: distant skyline silhouettes (>300 m) no longer render — N03
  // directive; colliders/physics unaffected.
  const LMX_R = 300, LMX_SHOW_R = 260;
  // F7: iterate placed[] via p.group (F7 defers far geometry, so group.children
  // is no longer order-aligned with placed; p.group is null until built).
  function cullLandmarkX(cx, cz) {
    if (!lmx.group) return;
    for (const p of lmx.placed) {
      const g = p.group;
      if (!g) continue;
      const dx = p.x - cx, dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (g.visible) { if (d2 > LMX_R * LMX_R) g.visible = false; }
      else if (d2 < LMX_SHOW_R * LMX_SHOW_R) g.visible = true;
    }
  }

  let lastStream = -99;
  let phoCo = null; // PC01: set in the global block below, streamed from update()
  let at02 = null; // AT02: fixed single shop, always registered (update() culls by distance)
  let booting = true, lastBuild = 0;
  const buildQ = [];
  function update(h, t, camPos) {
    const drained = drainUnloads(); // [F11-jumpcut B] deferred teleports: <=2 unloads/frame, every frame (not 0.35 s throttled)
    if (buildQ.length && !drained) { // release one queued tile build per ~frame (real time); [F11-jumpcut] pause builds on an unload frame so the two sync costs never stack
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
    if (phoCo) phoCo.update(camPos.x, camPos.z, t); // PC01: 400 m load / 550 m unload
    if (at02) at02.update(camPos.x, camPos.z, t); // AT02: proximity toast + 600 m visibility
    group.updateMatrixWorld();
    lod.update(camPos.x, camPos.z);
    if (!lodOn) cullDetail(camPos.x, camPos.z);
    cullLandmarkX(camPos.x, camPos.z); // [n03] 300 m landmark cull
    if (lmx.deferred) lmx.deferred(camPos.x, camPos.z, 30); // F7: build far landmark geometry in idle slices
    if (mats.__decor && mats.__decor.poolSync) mats.__decor.poolSync(camPos.x, camPos.z); // N04: pool membership = distance cull (both lod modes)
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
    glob.add(buildPark09(THREE)); // CV09: 4 gardens — paths, beds, trees, benches, boards
    glob.add(buildAt13(THREE, colliders)); // AT13 (WAVE 25): French-villa restaurant + garden terrace (static, 8 draws)
    glob.add(buildScenery({ THREE, TX, nav, colliders }));
    glob.add(buildIcons(THREE, colliders, { isWater, deckY: (x, z) => bridgeYAt(x, z) }));
    glob.add(buildPlaces(THREE, colliders));
    glob.add(buildStreetLamps(THREE, nearestRingTo(nav, -12, -206, 700, 30000)).group); // OQ + lake-ring lamps: 2 instanced meshes
    glob.add(buildPr11Cables(THREE, { isWater, groundY, colliders }).group); // PR11: 4 instanced meshes (poles / cables / xfmr / cabinets)
    glob.add(buildRg06CotCo(THREE, { isWater, groundY })); // RG06: 3 draws — walls mesh + trunk IM + canopy IM
    glob.add(buildPark(THREE)); // CV02: embankment, promenade, trees, benches, lamps, board
    glob.add(buildPark1(THREE)); // CV01: curbs, promenade, railing, trees, benches, board
    glob.add(buildParkCv04(THREE).group); // WAVE 8 CV04: Hồ Xã Đàn park furniture
    glob.add(buildPt08(THREE).group); // PT08: silk strip — awnings, fabric, mannequins, lanterns
    glob.add(buildGp03(THREE, { groundY }).group); // GP03 WAVE 65: sign band + giàn phơi + sấu + national flags
    glob.add(buildParks5(THREE)); // CV05: footpaths, trees, benches, lamps, railing, boards
    glob.add(buildPark6(THREE)); // CV06 (fp3) WAVE 8: four flower gardens
    glob.add(buildPark07(THREE)); // CV07: curb, promenade, entrance paths, trees, benches, lamps, boards
    glob.add(buildPark10(THREE)); // CV10 (fp3) WAVE 8: four gardens
    glob.add(buildPark11(THREE)); // CV11 (fp3) WAVE 8: four flower gardens
    glob.add(buildPark12(THREE)); // CV12: curb, promenade, entrance paths, trees, benches, lamps, boards
    glob.add(buildPark13(THREE)); // CV13 (fp3) WAVE 8: four flower gardens
    glob.add(buildPark14(THREE)); // CV14 (fp7) WAVE 8: Vườn hoa Yersin flower garden
    glob.add(buildPs04Cafes(THREE, { isWater, groundY, colliders }).group); // PS04: Nhà Thờ + Nhà Chung cafe rows (5 IMs, map-wide static)
    glob.add(buildRF02DongXuan(THREE, { isWater, groundY }).group); // RF02: Dong Xuan market surroundings (1 IM, map-wide static)
    glob.updateMatrixWorld(true);
    { // F6: chunk glob always (frustum culling for map-wide merges); distance culling stays opt-in
      const ch = chunkGroup(THREE, glob, CHUNK * 1.6); // global merged passes span the whole map
      for (const g of ch.removed) g.dispose();
      if (lodOn) {
        lod.mark(glob, { noFar: true }); // landmarks stay on the skyline
        lod.add('global', glob);
      }
    }
    group.add(glob);
    srAdd(glob); // [F8/F3] Fix 3a: osm-global (places/parks/scenery/icons/lamps/cables) truoc day BLIND voi solidray -> camera dat xuyen nha places khi walk (walkmstd2 214,788.3 osm-places 0.012m); microtask chay sau chunkGroup@1687, lod chi toggle visible (lod.js:157) nen khong stale; IM trong glob static tu boot
    group.add(buildFarSkyline(THREE, { isWater, groundY, colliders, roadCheck: (x, z, half) => nearRoad(x, z, half) })); // E02: past loaded tiles; AU10 roadCheck
    group.add(buildPs08Citadel(THREE, lmData)); // PS08 (WAVE 21): citadel detail on the OSM rings; static like E02; +<=3 draws, no colliders
    // PC01 (WAVE 18): Old Quarter registry root — NOT inside glob (dynamic, streamed)
    phoCo = initPhoCo({ THREE, colliders, isWater, groundY, removeColliders });
    group.add(phoCo.root);
    // AT07 (WAVE 25): static lake-side café balconies — merged, 3 draws, no colliders
    group.add(buildAt07LakeCafes(THREE).group);
    const pl08 = buildPl08PickupSpots(THREE); // PL08 (WAVE 32): pickup-spot kerb rows (static)
    group.add(pl08.group);
    const pn02 = buildPn02CycloStands(THREE); // PN02 (WAVE 34): parked cyclo rows (static)
    group.add(pn02.group);
    at02 = initAt02({ THREE, colliders, isWater, groundY }); // AT02 (WAVE 25): Ngu Xa food lane
    group.add(at02.root);
  }

  const lightsPoles = mp11SignalPoles(nodes, edges); // MP11 (WAVE 17)
  return {
    group, colliders, mats,
    solidRay, // [F8/F3] luoi tam giac XZ cho camera-vs-mesh (rayHit/contains/stats)
    liftStats, // [mp05] bridge lift-gate counters
    osm: createLookup({ lm: lmData, st: stData, nearest, groundY }), // place()/street() lookup
    roads: { nodes, edges, rings: d.rings || [], nearest, randomPoint, onRoad },
    pois, poisAll: nav.pois || [],
    lightsPoles, oqFaces: [], roofSpots: [],
    roadMat: mats.road, shopMat,
    nightU,
    waterAt, groundY, shoreNear,
    update,
    attribution,
    lod,
    setQuality(q) { lod.setLevel(q === 'auto' ? (lowfx ? 'low' : 'med') : q); lastStream = -99; },
    tileStats: () => ({ loaded: loadedKeys.size, total: tiles.size, loading: inflight,
      pu05Moved, pu05Norm, pu05EpFires, pu05EpTiles, pu05EpDrop, // PU05: normalization + episode state (probe gate)
      colliders: colliders.items.reduce((n, it) => n + (it ? 1 : 0), 0),
      builds: buildMs.length, buildMsMax: Math.round(Math.max(0, ...buildMs)),
      buildMsAvg: buildMs.length ? Math.round(buildMs.reduce((a, b) => a + b, 0) / buildMs.length) : 0, kitPending,
      sliceMsMax: Math.round(sliceMax), slices: sliceSlices,
      sliceTags: Object.fromEntries(Object.entries(sliceTags).map(([k, v]) => [k, Math.round(v)])) }), // N05: per-segment wall ms + segment count + N05fix per-phase worst ms
    // map UI addons (street minimap + HUD street name, then the blue plates that use it)
    createAddons(ctx) {
      const out = [];
      for (const [id, mk] of [['osmmap', createMinimap], ['osmsigns', createStreetSigns],
        ['pw10sh', createPw10Shophouses], ['pr12signs', createPr12Signs], ['ps05market', createPs05Market], ['pu12food', createPu12Food], ['osmtl', createTrafficLights], ['pm02j', createPm02Junctions], ['gi03signs', createGi03Signs], ['gq02vm', createGq02VanMieu], ['gx62signs', createGx62Signs]]) {
        try { const a = mk(ctx); if (a) { a.id = a.id || id; out.push(a); } }
        catch (e) { console.warn('[osm] addon off:', id, '-', e.message); }
      }
      for (const [id, mk] of [['at06cafe', createAt06Cafe]]) { // AT06
        try { const a = mk(ctx); if (a) { a.id = a.id || id; out.push(a); } }
        catch (e) { console.warn('[osm] addon off:', id, '-', e.message); }
      }
      return out;
    },
    dispose() {
      for (const k of Array.from(loadedKeys)) unloadTile(k);
      unloadQ.clear(); // [F11-jumpcut] teardown: no stale queue entries
      nightGlobes.length = 0; // lamps + lakeside globes die with the layer
    },
  };
}
