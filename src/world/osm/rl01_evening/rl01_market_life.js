// rl01_market_life.js — RL01 (WAVE 58, fp4): Hang Ngang / Hang Duong evening
// market life. PC11 already fields the weekend night-market stalls (HN 42 +
// HU 48, one bulb each) and the base lamps light the lanes (RF11 walk: 0 dark
// spots), but the market had NO people and NO across-the-street light strings
// (PQ05 strings exist only on Hang Ma / Ta Hien). This module adds the missing
// evening layer:
//   D1 'rl01-crowd'   merged static figures — 10 vendors (lat +/-2.1..2.25,
//                     facing the centre = shop-owner look) + 22 shoppers in
//                     the walkable centre band (|lat| <= 1.0, PC11 min
//                     opposing-front gap 3.52 m keeps them clear of stalls)
//   D2 'rl01-strings' 17 catenary wires across the lanes (ends on facades at
//                     lat +/-2.7, y 3.6, sag 0.6, 7-point parabola), dark
//                     merged tubes — even ~20 m spacing over the full PC11
//                     market rows (generated offline, deterministic seed)
//   D3 'rl01-bulbs'   85 warm bulbs (InstancedMesh, emissive) hanging 0.10 m
//                     below the wires; min y 2.90 >= 2.7 airborne rule (PQ05)
// Draws: 3 (<= +6 budget). Colliders: NONE (people are cosmetic; wires/bulbs
// airborne above the 2.12 m canopy tops). Always visible (no clock gate —
// vendors read as shop owners by day, market crowd when PC11 opens).
// Figures: own copy of the RF10 blocky-figure recipe (RF10 branch is NOT
// merged into int/v10; RF10 streets are Ta Hien / Luong Ngoc Quyen — no
// overlap). Palettes from 35_chars.js (same source as the base crowd).
// Data: rl01_data.js (generated, deterministic seed 0x524C0DE).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SKIN_TONES, SHIRT_COLORS, PANTS_COLORS } from '../../35_chars.js';
import { VENDORS, SHOPPERS, STRINGS, BULBS } from './rl01_data.js';

let CACHE = null;

function paint(THREE, geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
function box(THREE, w, h, d, x, y, z, hex) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return paint(THREE, g, hex);
}
// one static figure, pose 0 stand / 1 walk, facing +z (~7 boxes, RF10 scale)
function figureGeo(THREE, pose, skin, shirt, pants) {
  const p = [];
  const sw = pose === 1 ? 0.10 : 0.0; // stride offset
  p.push(box(THREE, 0.12, 0.44, 0.13, -0.07, 0.22, sw, pants));
  p.push(box(THREE, 0.12, 0.44, 0.13, 0.07, 0.22, -sw, pants));
  p.push(box(THREE, 0.30, 0.52, 0.18, 0, 0.72, 0, shirt));
  p.push(box(THREE, 0.08, 0.42, 0.09, -0.19, 0.72, -sw * 0.6, shirt));
  p.push(box(THREE, 0.08, 0.42, 0.09, 0.19, 0.72, sw * 0.6, shirt));
  p.push(box(THREE, 0.17, 0.19, 0.17, 0, 1.09, 0, skin));
  const g = mergeGeometries(p.map((q) => q.toNonIndexed()), false);
  p.forEach((q) => q.dispose());
  return g;
}

export function createRl01Evening(THREE) {
  if (CACHE) return CACHE;
  const group = new THREE.Group();
  group.name = 'osm-rl01-evening';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(),
    eul = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3(1, 1, 1);

  // ---- D1 crowd: vendors + shoppers, one merged vertex-coloured mesh --------
  const figs = [];
  const people = VENDORS.map((v) => [v[0], v[1], v[2], 0])
    .concat(SHOPPERS.map((s, i) => [s[0], s[1], s[2], i % 3 === 2 ? 0 : 1]));
  people.forEach((f, i) => {
    const g = figureGeo(THREE, f[3],
      SKIN_TONES[i % SKIN_TONES.length],
      SHIRT_COLORS[(i * 7 + 3) % SHIRT_COLORS.length],
      PANTS_COLORS[(i * 5 + 1) % PANTS_COLORS.length]);
    eul.set(0, f[2], 0); q.setFromEuler(eul);
    pv.set(f[0], 0, f[1]);
    g.applyMatrix4(m4.compose(pv, q, sv));
    figs.push(g);
  });
  const cg = mergeGeometries(figs);
  figs.forEach((g) => g.dispose());
  const crowd = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.9, metalness: 0,
  }));
  crowd.name = 'rl01-crowd';
  crowd.frustumCulled = false;
  crowd.userData.noCast = true;
  group.add(crowd);

  // ---- D2 wires: dark catenary tubes merged ---------------------------------
  const tubes = [];
  for (const pts of STRINGS) {
    const vs = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(vs);
    tubes.push(new THREE.TubeGeometry(curve, 14, 0.014, 4, false));
  }
  const wg = mergeGeometries(tubes);
  tubes.forEach((g) => g.dispose());
  const wires = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({
    color: 0x191922, roughness: 0.9, metalness: 0,
  }));
  wires.name = 'rl01-strings';
  wires.frustumCulled = false;
  wires.userData.noCast = true;
  group.add(wires);

  // ---- D3 bulbs: warm emissive instanced spheres ----------------------------
  const bg = new THREE.SphereGeometry(0.055, 6, 5);
  const bulbs = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({
    color: 0xffe2ae, emissive: 0xffb45e, emissiveIntensity: 1.5, roughness: 0.5,
  }), BULBS.length);
  bulbs.name = 'rl01-bulbs';
  bulbs.frustumCulled = false;
  bulbs.userData.noCast = true;
  BULBS.forEach((b, i) => {
    pv.set(b[0], b[1], b[2]);
    q.identity();
    bulbs.setMatrixAt(i, m4.compose(pv, q, sv));
  });
  bulbs.instanceMatrix.needsUpdate = true;
  group.add(bulbs);

  CACHE = {
    group,
    counts: { vendors: VENDORS.length, shoppers: SHOPPERS.length, strings: STRINGS.length, bulbs: BULBS.length },
    draws: 3,
  };
  return CACHE;
}