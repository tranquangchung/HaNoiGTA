// pm02_junctions.js — PM02 (WAVE 33, hunt-a 2026-12-12): real traffic lights,
// zebra crossings and one-way signs at 20 main junctions of Hoan Kiem and Ba
// Dinh, matched to the OSM extract. Placement tables derived OFFLINE from
// assets/osm/graph.json + assets/osm/streets.json (junction anchors verified
// against the served junc entries; generator kept with the claim). Data
// (c) OpenStreetMap contributors, ODbL. Static literals baked at build time —
// no runtime fetch, no per-frame work.
//
// Division of labour (verified overlap-free by the gate):
//  * Signals: R02 traffic_lights.js covers BOTH-class<=2 junctions dynamically.
//    PM02 adds static signals ONLY at the 7 selected junctions R02 skips
//    (major x tertiary), with R02's exact corner math (HALF_W+1.6 offsets,
//    diagonal pair) and pole/arm/head geometry, lenses facing the corner.
//  * Zebras + stop bars: street.js MP01 paints legs w >= (top40 ? 6 : 7).
//    PM02 paints the REMAINING vehicular legs (4 <= w < gate, non-bridge) at
//    the 20 junctions using street.js's exact stripe layout, colours and y,
//    so every crossing reads as one complete set.
//  * One-way signs: graph oneway=±1 legs whose flow ORIGINATES at the junction
//    (entry end); blue board + white up-arrow (direction of travel), board
//    faces the junction centre. Exit ends would need no-entry signs — out of
//    scope, reported (extract has no such tags).
//  * The extract carries NO traffic_signals / crossing:footway tags (checked):
//    junction selection is graph topology + road class — reported, not guessed.
// Draw budget: 2 merged vertex-coloured meshes = +2 draws (cap +6).

const POLE_H = 6.0, ARM_Y = 5.6, ARM_LEN = 4.2;        // R02 constants
const SIGN_POLE_H = 2.5, BOARD_Y = 2.15, BOARD_S = 0.62;

// ---- literal tables (generated offline — do not edit by hand) ----
// lights: [x, z, aC] — aC: corner->junction yaw; local +X points at centre
const LIGHTS = [
  [426.0, -274.67, -2.6702],
  [409.0, -283.33, 0.4714],
  [79.98, -281.64, 0.5036],
  [95.02, -273.36, -2.638],
  [127.67, 96.35, 2.5849],
  [114.33, 104.65, -0.5567],
  [-1435.48, -267.82, 1.022],
  [-1426.52, -253.18, -2.1196],
  [-1456.8, -99.19, -2.1126],
  [-1466.2, -114.81, 1.029],
  [-1904.96, -362.41, 1.0294],
  [-1896.04, -347.59, -2.1122],
  [-1263.85, -233.4, 1.0395],
  [-1255.15, -218.6, -2.1021],
];
// marks: [x, z, dx, dz, hs, y, kind, mul(, ax)] kind 0=stripe 1=stop bar
const MARKS = [
  [292.09, -566.68, -0.4156, -0.9095, 2.8, 0.098, 0, 0.989],
  [291.69, -567.55, -0.4156, -0.9095, 2.8, 0.098, 0, 0.989],
  [291.3, -568.41, -0.4156, -0.9095, 2.8, 0.098, 0, 0.989],
  [290.9, -569.28, -0.4156, -0.9095, 2.8, 0.098, 0, 0.989],
  [290.51, -570.14, -0.4156, -0.9095, 2.8, 0.098, 0, 0.989],
  [290.11, -571.0, -0.4156, -0.9095, 2.8, 0.098, 1, 1.0, 0.225],
  [290.86, -565.87, -0.6816, -0.7317, 1.5, 0.068, 0, 0.927],
  [290.22, -566.56, -0.6816, -0.7317, 1.5, 0.068, 0, 0.927],
  [289.57, -567.26, -0.6816, -0.7317, 1.5, 0.068, 0, 0.927],
  [288.92, -567.95, -0.6816, -0.7317, 1.5, 0.068, 0, 0.927],
  [288.27, -568.65, -0.6816, -0.7317, 1.5, 0.068, 0, 0.927],
  [287.63, -569.34, -0.6816, -0.7317, 1.5, 0.068, 1, 1.0, 0.225],
  [518.93, -35.97, -0.9934, 0.1145, 2.8, 0.093, 0, 0.94],
  [517.99, -35.86, -0.9934, 0.1145, 2.8, 0.093, 0, 0.94],
  [517.04, -35.76, -0.9934, 0.1145, 2.8, 0.093, 0, 0.94],
  [516.1, -35.65, -0.9934, 0.1145, 2.8, 0.093, 0, 0.94],
  [515.16, -35.54, -0.9934, 0.1145, 2.8, 0.093, 0, 0.94],
  [514.21, -35.43, -0.9934, 0.1145, 2.8, 0.093, 1, 1.0, 0.225],
  [-121.44, -327.96, -0.6386, 0.7695, 2.8, 0.093, 0, 0.998],
  [-122.04, -327.23, -0.6386, 0.7695, 2.8, 0.093, 0, 0.998],
  [-122.65, -326.5, -0.6386, 0.7695, 2.8, 0.093, 0, 0.998],
  [-123.26, -325.77, -0.6386, 0.7695, 2.8, 0.093, 0, 0.998],
  [-123.86, -325.04, -0.6386, 0.7695, 2.8, 0.093, 0, 0.998],
  [-124.47, -324.3, -0.6386, 0.7695, 2.8, 0.093, 1, 1.0, 0.225],
  [-119.35, -336.02, -0.1854, -0.9827, 2.8, 0.088, 0, 0.909],
  [-119.53, -336.95, -0.1854, -0.9827, 2.8, 0.088, 0, 0.909],
  [-119.71, -337.89, -0.1854, -0.9827, 2.8, 0.088, 0, 0.909],
  [-119.88, -338.82, -0.1854, -0.9827, 2.8, 0.088, 0, 0.909],
  [-120.06, -339.75, -0.1854, -0.9827, 2.8, 0.088, 0, 0.909],
  [-120.23, -340.69, -0.1854, -0.9827, 2.8, 0.088, 1, 1.0, 0.225],
  [92.0, -278.47, 0.9777, -0.2099, 2.8, 0.088, 0, 1.055],
  [92.93, -278.66, 0.9777, -0.2099, 2.8, 0.088, 0, 1.055],
  [93.86, -278.86, 0.9777, -0.2099, 2.8, 0.088, 0, 1.055],
  [94.78, -279.06, 0.9777, -0.2099, 2.8, 0.088, 0, 1.055],
  [95.71, -279.26, 0.9777, -0.2099, 2.8, 0.088, 0, 1.055],
  [96.64, -279.46, 0.9777, -0.2099, 2.8, 0.088, 1, 1.0, 0.225],
  [125.55, 101.17, 0.9895, 0.1449, 2.8, 0.088, 0, 1.061],
  [126.49, 101.3, 0.9895, 0.1449, 2.8, 0.088, 0, 1.061],
  [127.43, 101.44, 0.9895, 0.1449, 2.8, 0.088, 0, 1.061],
  [128.37, 101.58, 0.9895, 0.1449, 2.8, 0.088, 0, 1.061],
  [129.31, 101.72, 0.9895, 0.1449, 2.8, 0.088, 0, 1.061],
  [130.25, 101.85, 0.9895, 0.1449, 2.8, 0.088, 1, 1.0, 0.225],
  [73.08, 364.73, -0.9609, -0.2768, 2.8, 0.093, 0, 1.039],
  [72.17, 364.46, -0.9609, -0.2768, 2.8, 0.093, 0, 1.039],
  [71.25, 364.2, -0.9609, -0.2768, 2.8, 0.093, 0, 1.039],
  [70.34, 363.94, -0.9609, -0.2768, 2.8, 0.093, 0, 1.039],
  [69.43, 363.67, -0.9609, -0.2768, 2.8, 0.093, 0, 1.039],
  [68.52, 363.41, -0.9609, -0.2768, 2.8, 0.093, 1, 1.0, 0.225],
  [81.5, 368.27, 0.8697, 0.4936, 2.8, 0.093, 0, 1.042],
  [82.33, 368.74, 0.8697, 0.4936, 2.8, 0.093, 0, 1.042],
  [83.15, 369.21, 0.8697, 0.4936, 2.8, 0.093, 0, 1.042],
  [83.98, 369.68, 0.8697, 0.4936, 2.8, 0.093, 0, 1.042],
  [84.81, 370.15, 0.8697, 0.4936, 2.8, 0.093, 0, 1.042],
  [85.63, 370.62, 0.8697, 0.4936, 2.8, 0.093, 1, 1.0, 0.225],
  [-81.14, 316.95, 0.9487, 0.3162, 2.8, 0.093, 0, 1.017],
  [-80.23, 317.26, 0.9487, 0.3162, 2.8, 0.093, 0, 1.017],
  [-79.33, 317.56, 0.9487, 0.3162, 2.8, 0.093, 0, 1.017],
  [-78.43, 317.86, 0.9487, 0.3162, 2.8, 0.093, 0, 1.017],
  [-77.53, 318.16, 0.9487, 0.3162, 2.8, 0.093, 0, 1.017],
  [-76.63, 318.46, 0.9487, 0.3162, 2.8, 0.093, 1, 1.0, 0.225],
  [-87.33, 311.28, -0.3968, -0.9179, 2.8, 0.093, 0, 1.076],
  [-87.7, 310.41, -0.3968, -0.9179, 2.8, 0.093, 0, 1.076],
  [-88.08, 309.53, -0.3968, -0.9179, 2.8, 0.093, 0, 1.076],
  [-88.46, 308.66, -0.3968, -0.9179, 2.8, 0.093, 0, 1.076],
  [-88.83, 307.79, -0.3968, -0.9179, 2.8, 0.093, 0, 1.076],
  [-89.21, 306.92, -0.3968, -0.9179, 2.8, 0.093, 1, 1.0, 0.225],
  [-1632.07, -672.56, -0.9927, -0.121, 2.8, 0.083, 0, 1.099],
  [-1633.01, -672.67, -0.9927, -0.121, 2.8, 0.083, 0, 1.099],
  [-1633.95, -672.79, -0.9927, -0.121, 2.8, 0.083, 0, 1.099],
  [-1634.9, -672.9, -0.9927, -0.121, 2.8, 0.083, 0, 1.099],
  [-1635.84, -673.02, -0.9927, -0.121, 2.8, 0.083, 0, 1.099],
  [-1636.78, -673.13, -0.9927, -0.121, 2.8, 0.083, 1, 1.0, 0.225],
  [-1623.18, -673.57, 0.9401, -0.3409, 1.5, 0.068, 0, 1.1],
  [-1622.28, -673.89, 0.9401, -0.3409, 1.5, 0.068, 0, 1.1],
  [-1621.39, -674.22, 0.9401, -0.3409, 1.5, 0.068, 0, 1.1],
  [-1620.5, -674.54, 0.9401, -0.3409, 1.5, 0.068, 0, 1.1],
  [-1619.6, -674.86, 0.9401, -0.3409, 1.5, 0.068, 0, 1.1],
  [-1618.71, -675.19, 0.9401, -0.3409, 1.5, 0.068, 1, 1.0, 0.225],
  [-1623.18, -673.57, 0.9401, -0.3409, 1.5, 0.068, 0, 1.1],
  [-1622.28, -673.89, 0.9401, -0.3409, 1.5, 0.068, 0, 1.1],
  [-1621.39, -674.22, 0.9401, -0.3409, 1.5, 0.068, 0, 1.1],
  [-1620.5, -674.54, 0.9401, -0.3409, 1.5, 0.068, 0, 1.1],
  [-1619.6, -674.86, 0.9401, -0.3409, 1.5, 0.068, 0, 1.1],
  [-1618.71, -675.19, 0.9401, -0.3409, 1.5, 0.068, 1, 1.0, 0.225],
  [-1628.21, -667.46, -0.1544, 0.988, 2.8, 0.093, 0, 1.024],
  [-1628.36, -666.52, -0.1544, 0.988, 2.8, 0.093, 0, 1.024],
  [-1628.5, -665.58, -0.1544, 0.988, 2.8, 0.093, 0, 1.024],
  [-1628.65, -664.64, -0.1544, 0.988, 2.8, 0.093, 0, 1.024],
  [-1628.8, -663.7, -0.1544, 0.988, 2.8, 0.093, 0, 1.024],
  [-1628.94, -662.76, -0.1544, 0.988, 2.8, 0.093, 1, 1.0, 0.225],
  [-1678.55, -753.02, -0.2283, 0.9736, 2.75, 0.083, 0, 1.045],
  [-1678.77, -752.1, -0.2283, 0.9736, 2.75, 0.083, 0, 1.045],
  [-1678.98, -751.17, -0.2283, 0.9736, 2.75, 0.083, 0, 1.045],
  [-1679.2, -750.25, -0.2283, 0.9736, 2.75, 0.083, 0, 1.045],
  [-1679.42, -749.32, -0.2283, 0.9736, 2.75, 0.083, 0, 1.045],
  [-1679.63, -748.4, -0.2283, 0.9736, 2.75, 0.083, 1, 1.0, 0.225],
  [-1743.96, -1138.24, 0.9861, 0.1661, 2.8, 0.093, 0, 0.91],
  [-1743.03, -1138.08, 0.9861, 0.1661, 2.8, 0.093, 0, 0.91],
  [-1742.09, -1137.92, 0.9861, 0.1661, 2.8, 0.093, 0, 0.91],
  [-1741.15, -1137.76, 0.9861, 0.1661, 2.8, 0.093, 0, 0.91],
  [-1740.22, -1137.6, 0.9861, 0.1661, 2.8, 0.093, 0, 0.91],
  [-1739.28, -1137.45, 0.9861, 0.1661, 2.8, 0.093, 1, 1.0, 0.225],
  [-1753.03, -1139.78, -0.9854, -0.1703, 1.5, 0.068, 0, 1.113],
  [-1753.97, -1139.95, -0.9854, -0.1703, 1.5, 0.068, 0, 1.113],
  [-1754.91, -1140.11, -0.9854, -0.1703, 1.5, 0.068, 0, 1.113],
  [-1755.84, -1140.27, -0.9854, -0.1703, 1.5, 0.068, 0, 1.113],
  [-1756.78, -1140.43, -0.9854, -0.1703, 1.5, 0.068, 0, 1.113],
  [-1757.71, -1140.59, -0.9854, -0.1703, 1.5, 0.068, 1, 1.0, 0.225],
  [-1686.52, -307.93, -0.1123, 0.9937, 2.8, 0.093, 0, 0.938],
  [-1686.62, -306.99, -0.1123, 0.9937, 2.8, 0.093, 0, 0.938],
  [-1686.73, -306.04, -0.1123, 0.9937, 2.8, 0.093, 0, 0.938],
  [-1686.84, -305.1, -0.1123, 0.9937, 2.8, 0.093, 0, 0.938],
  [-1686.94, -304.15, -0.1123, 0.9937, 2.8, 0.093, 0, 0.938],
  [-1687.05, -303.21, -0.1123, 0.9937, 2.8, 0.093, 1, 1.0, 0.225],
  [-1461.19, -111.59, 0.0685, -0.9977, 2.8, 0.088, 0, 0.897],
  [-1461.12, -112.54, 0.0685, -0.9977, 2.8, 0.088, 0, 0.897],
  [-1461.05, -113.48, 0.0685, -0.9977, 2.8, 0.088, 0, 0.897],
  [-1460.99, -114.43, 0.0685, -0.9977, 2.8, 0.088, 0, 0.897],
  [-1460.92, -115.38, 0.0685, -0.9977, 2.8, 0.088, 0, 0.897],
  [-1462.27, -102.46, -0.1669, 0.986, 2.8, 0.078, 0, 1.071],
  [-1462.43, -101.53, -0.1669, 0.986, 2.8, 0.078, 0, 1.071],
  [-1462.58, -100.59, -0.1669, 0.986, 2.8, 0.078, 0, 1.071],
  [-1462.74, -99.65, -0.1669, 0.986, 2.8, 0.078, 0, 1.071],
  [-1462.9, -98.72, -0.1669, 0.986, 2.8, 0.078, 0, 1.071],
  [-1463.06, -97.78, -0.1669, 0.986, 2.8, 0.078, 1, 1.0, 0.225],
  [-1258.96, -230.57, 0.118, -0.993, 2.8, 0.088, 0, 0.909],
  [-1258.85, -231.51, 0.118, -0.993, 2.8, 0.088, 0, 0.909],
  [-1258.73, -232.45, 0.118, -0.993, 2.8, 0.088, 0, 0.909],
  [-1258.62, -233.4, 0.118, -0.993, 2.8, 0.088, 0, 0.909],
  [-1258.51, -234.34, 0.118, -0.993, 2.8, 0.088, 0, 0.909],
];
// signs: [x, z, nx, nz] — pole at (x,z); board faces (nx,nz)
const SIGNS = [
  [290.65, -565.39, 0.7576, 0.6527],
  [287.76, -556.39, 0.7145, -0.6996],
  [517.59, -30.07, 0.6768, -0.7362],
  [411.35, -272.8, 0.7041, -0.7101],
  [144.84, -4.09, -0.955, 0.2968],
  [-124.19, -332.32, 0.9897, 0.1428],
  [-114.24, -335.36, -0.7413, 0.6712],
  [91.51, -283.49, -0.5563, 0.831],
  [131.22, 99.22, -0.9922, 0.1244],
  [123.26, 105.78, -0.3931, -0.9195],
  [87.79, 365.72, -0.9996, 0.0269],
  [-86.34, 308.35, 0.1172, 0.9931],
  [-92.81, 320.27, 0.8373, -0.5467],
  [-130.22, 451.88, 0.9991, -0.043],
  [-1623.45, -669.64, -0.8637, -0.504],
  [-1682.91, -755.69, 0.9481, -0.318],
  [-1687.19, -319.6, 0.1657, 0.9862],
  [-1190.28, -218.2, 0.0394, 0.9992],
  [-1425.8, -262.94, -0.9053, 0.4248],
  [-1460.31, -99.89, -0.165, -0.9863],
  [-1714.58, -172.35, -0.1278, -0.9918],
  [-1721.25, -179.45, 1.0, -0.009],
  [-1902.11, -362.02, 0.2238, 0.9746],
  [-1261.08, -233.03, 0.2196, 0.9756],
];

export function create(ctx) {
  const THREE = ctx.THREE, city = ctx.city;
  if (!city || !city.group || city.group.name !== 'city-osm' || !THREE || !ctx.scene) return null;

  // ---------- accumulators ----------
  const hw = { pos: [], nrm: [], col: [] };   // hardware: signal + sign parts
  const mk = { pos: [], nrm: [], col: [] };   // markings: zebra stripes + bars
  const col = new THREE.Color();
  const M4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0),
    S1 = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), Q = new THREE.Quaternion();
  function lin(hex, mul) {                    // R02 convention: sRGB -> linear
    col.setHex(hex);   // setHex already sRGB->linear (ColorManagement on); no double convert
    return mul === undefined ? [col.r, col.g, col.b] : [col.r * mul, col.g * mul, col.b * mul];
  }
  function powc(hex, mul) {                   // street.js rgb(): pow(c/255,2.2)*mul
    const l = (x) => Math.min(1, Math.pow((x & 255) / 255, 2.2) * mul);
    return [l(hex >> 16), l(hex >> 8), l(hex)];
  }
  function addPart(A, geo, mat, c) {
    const g = geo.clone(); g.applyMatrix4(mat);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      A.pos.push(p[i], p[i + 1], p[i + 2]);
      A.nrm.push(n[i], n[i + 1], n[i + 2]);
      A.col.push(c[0], c[1], c[2]);
    }
    g.dispose();
  }
  function quad(A, a, b, c, d, e) {           // flat Y-quad, 2 tris, n=(0,1,0)
    const v = [a, b, c, d], t = [0, 1, 2, 0, 2, 3];
    for (const k of t) {
      A.pos.push(v[k][0], v[k][1], v[k][2]);
      A.nrm.push(0, 1, 0);
      A.col.push(e[0], e[1], e[2]);
    }
  }

  // ---------- shared geometries (non-indexed; R02 head + street.js dims) ----------
  const gPole = new THREE.CylinderGeometry(0.09, 0.12, POLE_H, 6).toNonIndexed();
  gPole.translate(0, POLE_H / 2, 0);
  const gArm = new THREE.BoxGeometry(ARM_LEN, 0.12, 0.12).toNonIndexed();
  gArm.translate(ARM_LEN / 2, 0, 0);
  const gShell = new THREE.BoxGeometry(0.34, 1.5, 0.3).toNonIndexed();
  gShell.translate(0, -0.81, 0);
  const gRed = new THREE.BoxGeometry(0.08, 0.2, 0.2).toNonIndexed();
  gRed.translate(-0.21, -0.36, 0);
  const gAmb = new THREE.BoxGeometry(0.08, 0.2, 0.2).toNonIndexed();
  gAmb.translate(-0.21, -0.81, 0);
  const gGrn = new THREE.BoxGeometry(0.08, 0.2, 0.2).toNonIndexed();
  gGrn.translate(-0.21, -1.26, 0);
  const gSPole = new THREE.CylinderGeometry(0.05, 0.065, SIGN_POLE_H, 6).toNonIndexed();
  gSPole.translate(0, SIGN_POLE_H / 2, 0);
  const gBoard = new THREE.BoxGeometry(BOARD_S, BOARD_S, 0.07).toNonIndexed();
  const arrow = new THREE.Shape();            // up-arrow, board-local XY plane
  arrow.moveTo(-0.05, -0.21); arrow.lineTo(0.05, -0.21); arrow.lineTo(0.05, 0.03);
  arrow.lineTo(0.16, 0.03); arrow.lineTo(0, 0.24); arrow.lineTo(-0.16, 0.03);
  arrow.lineTo(-0.05, 0.03); arrow.closePath();
  const gArrow = new THREE.ExtrudeGeometry(arrow, { depth: 0.02, bevelEnabled: false })
    .toNonIndexed();
  gArrow.translate(0, 0, 0.035);

  // ---------- (1) signals: R02 corner hardware, static ----------
  const steel = lin(0x4a4f55);
  for (const L of LIGHTS) {
    const x = L[0], z = L[1], aC = L[2];
    Q.setFromAxisAngle(UP, -aC);               // local +X points at junction centre
    M4.makeTranslation(x, 0, z); addPart(hw, gPole, M4, steel);
    P.set(x, ARM_Y, z); M4.compose(P, Q, S1); addPart(hw, gArm, M4, steel);
    P.set(x + Math.cos(aC) * ARM_LEN, ARM_Y - 0.06, z + Math.sin(aC) * ARM_LEN);
    M4.compose(P, Q, S1);
    addPart(hw, gShell, M4, lin(0x22262a));    // head hangs below arm tip,
    addPart(hw, gRed, M4, lin(0xd8261c));      // lenses on the corner side (-X)
    addPart(hw, gAmb, M4, lin(0xe8b21e));
    addPart(hw, gGrn, M4, lin(0x2fae4e));
  }

  // ---------- (2) one-way entry signs ----------
  for (const S of SIGNS) {
    const x = S[0], z = S[1], nx = S[2], nz = S[3];
    M4.makeTranslation(x, 0, z); addPart(hw, gSPole, M4, steel);
    // right-handed basis: local +Z = facing n, +X = (nz,0,-nx), +Y = up
    M4.makeBasis(new THREE.Vector3(nz, 0, -nx), UP, new THREE.Vector3(nx, 0, nz));
    M4.setPosition(x + nx * 0.04, BOARD_Y, z + nz * 0.04);
    addPart(hw, gBoard, M4, lin(0x14569e));    // blue board — code NOT verified
    addPart(hw, gArrow, M4, lin(0xa1a29e));    // vs QCVN41; white darkened (BUG2 b), not guessed
  }

  // ---------- (3) zebra stripes + stop bars (street.js geometry) ----------
  for (const q of MARKS) {
    const x = q[0], z = q[1], dx = q[2], dz = q[3], hs = q[4], y = q[5];
    if (q[6] === 0) {                          // stripe: 5 per leg, t=4.6+k*0.95
      const c = powc(0x969791, q[7]);          // P.zebra darkened (BUG2 b): albedo ~0.30 lin < bloom thr 1.05
      const nx = -dz, nz = dx, hl = 0.23;
      const ax1 = x - dx * hl, az1 = z - dz * hl, ax2 = x + dx * hl, az2 = z + dz * hl;
      quad(mk, [ax1 - nx * hs, y, az1 - nz * hs], [ax2 - nx * hs, y, az2 - nz * hs],
        [ax2 + nx * hs, y, az2 + nz * hs], [ax1 + nx * hs, y, az1 + nz * hs], c);
    } else {                                   // stop bar: t=9.35, centre->right kerb
      const c = powc(0x92928c, q[7]);          // P.lineW darkened (BUG2 b): < bloom thr 1.05
      const aX = q[8], rx = dz, rz = -dx;      // right of travel (-d), as street.js
      const b0 = [x - dx * aX, y, z - dz * aX], b1 = [x + dx * aX, y, z + dz * aX];
      quad(mk, b0, b1, [b1[0] + rx * hs, y, b1[2] + rz * hs],
        [b0[0] + rx * hs, y, b0[2] + rz * hs], c);
    }
  }

  // ---------- meshes ----------
  function toMesh(A, name, mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(A.col, 3));
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.frustumCulled = false;                         // R02 precedent: always +2 draws
    m.castShadow = false; m.receiveShadow = false;   // street.js marking rule
    m.userData.noCast = true; m.userData.pm02 = name;
    return m;
  }
  const hwMesh = toMesh(hw, 'pm02-hw', new THREE.MeshLambertMaterial({ vertexColors: true }));
  const mkMesh = toMesh(mk, 'pm02-marks', new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide,
  }));
  const group = new THREE.Group(); group.name = 'pm02-junctions';
  group.add(hwMesh, mkMesh);
  ctx.scene.add(group);
  const api = { group, count: () => LIGHTS.length + SIGNS.length + MARKS.length };
  ctx.osmPm02 = api;
  return { id: 'pm02j', group, count: api.count };
}