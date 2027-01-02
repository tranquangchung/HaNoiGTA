// 00_const.js — shared palette, city layout, tunables, tiny utils.
// Every module imports from here. Coordinates: x = east(+), z = south(+), y = up.
// City spans ~1.5 x 1.5 km centred on Hoan Kiem lake at (0,0).

export const KIT = {
  skyDay: 0x9fd4ef, skyDusk: 0xf7b267, skyNight: 0x0a1226,
  fogDay: 0xbcc9c6, fogNight: 0x0a1226,
  water: 0x2e6f6a, waterLake: 0x3a7d6e, waterWet: 0x1d4b47,
  grass: 0x75975a, grassDark: 0x587a44, dirt: 0x9b8560,   // my1: yellow-green, not neon
  road: 0x3d4148, roadOld: 0x4a4640, line: 0xd8d8cf, curb: 0x8f8c82,
  sidewalk: 0x9aa0a6, concrete: 0xb9b4a8,
  // aged Hanoi plaster: mustard, cream, sage, grey, tan — no candy pastels
  facade: [0xc9b280, 0xb7a58c, 0x9aa88f, 0xc4c0b4, 0xa8927b, 0x8f9b93, 0xd3c39a, 0xb0977f, 0xa3a89b, 0xbfae94],
  roofTile: 0xb3552f, roofGray: 0x6d6f74, shutter: 0x2f6ea5,
  leaf: 0x55854a, leafDark: 0x3f6b38, trunk: 0x6b4a2f, willow: 0x87a058,   // my1: earthy foliage
  wire: 0x14161a, pole: 0x5a5e66,
  templeRed: 0xa8322a, templeGold: 0xd9a441, roofGreen: 0x2f6e4f,
  bridgeRed: 0xa03a2c, steelRust: 0x8a4a2e, steelDark: 0x3a3f45,
  neon: [0xff4d6d, 0x38e1ff, 0xffd166, 0x8aff6a, 0xc77dff],
  lantern: 0xff5a3c, lamp: 0xffd9a0,
  scooter: [0xb5453c, 0x3d6a96, 0x4a8a58, 0xc99a3e, 0x6d5590, 0x5a6068, 0xd8d4ca],
  rider: [0xe8b48c, 0xc98d5f, 0x8a5a3a, 0xf0c9a8],
  shirt: [0xff8fb1, 0x7fd8ff, 0xffe08a, 0x9dff9d, 0xffffff, 0xff6b4a],
  skin: 0xe8b48c, hair: 0x201612, denim: 0x33507a,
  copCloth: 0xcfa23a, copPants: 0xbd922f,   // CSGT uniform: sand yellow, white helmet
  police: 0x27408a, policeStripe: 0xe8e8e8,
  trainBody: 0x7a2e2a, trainStripe: 0xd9c9a8, rail: 0x9a9aa0, tie: 0x4a3a2c,
  glass: 0x9fc4d8, towerLit: 0xffe9b0,
  uiGold: 0xffd166, uiRed: 0xff4d6d, uiGreen: 0x8aff6a,
};

// City layout — single source of truth for every module.
export const LAYOUT = {
  extent: 750,                       // half-size of drivable map (1.5 km square)
  lake: { x: 0, z: 0, rx: 250, rz: 210 },        // Hoan Kiem lake ellipse
  islet: { x: 40, z: -30, r: 46 },               // Ngoc Son Temple islet
  hucBridge: { x0: 105, z0: -18, x1: 6, z1: -26 },// red bridge islet -> east shore
  turtle: { x: -30, z: 150, r: 22 },             // Turtle Tower islet
  oq: { x0: 320, z0: -618, x1: 878, z1: -60 },   // Old Quarter block field (62m lattice, matches city OQX/OQZ)
  oqStreet: 62,                       // narrow tube-house street spacing
  trainSt: { x: 560, z0: -700, z1: -980 },       // Train Street strip
  river: { x0: 980, x1: 1320, bend: 120 },       // Red River band (east), curved
  longBien: { z: -160, x0: 900, x1: 1420 },      // truss bridge across river
  baDinh: { x: -620, z: 120, sq: 260 },          // boulevard square centre
  tayLake: { x: -560, z: -620, rx: 400, rz: 330 },// West Lake
  tranQuoc: { x: -250, z: -430 },                // pagoda on SE shore
  modern: { x0: 380, z0: 420, x1: 980, z1: 980 },// glass towers district
  ring: { z: 760, x0: -200, x1: 1100 },          // ring road + flyovers (south)
  // VIEC code48 #4: wake-up point after going down — hospital gate on the east
  // shore of Hoan Kiem lake; life.js snaps the gate props to the kerb and
  // publishes the exact spot as ctx.hosp, this is the fallback.
  hosp: { x: 292, z: 60 },
};

export const TUN = {
  dayLen: 1200,                       // seconds per full day/night cycle (VIEC code48: 480 s made a 10–14 h lunch window last only 80 s)
  walk: 2.4, run: 5.0, jump: 5.4,
  veh: {                              // top speed m/s, accel, turn rate
    // 2026-12-26 user request: 80 km/h at most (vehMax, with Shift); 70 km/h without.
    // accel raised so drag (0.18/s) doesn't cap them below v. Traffic AI scales
    // off these (25_traffic.js 0.45-0.9x); cyclo/bus stay slow by design.
    scooter: { v: 19.5, a: 8, tr: 2.4 },
    motor:   { v: 19.5, a: 9, tr: 2.1 },
    car:     { v: 19.5, a: 7, tr: 1.5 },
    cyclo:   { v: 6.5, a: 3, tr: 2.0 },
    bus:     { v: 11, a: 3, tr: 1.1 },
  },
  vehMax: 80.4 / 3.6,                 // hard cap for every vehicle, nitro and garage parts included
  heatSpeed: 20,                      // on-foot fallback only; riding raises heat above speedLaw
  speedLaw: 72 / 3.6,                 // police notice a rider above this
  rainChance: 0.25,                   // showers per day cycle
};

// ---- tiny utils (seeded, deterministic) ----
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angLerp = (a, b, t) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};