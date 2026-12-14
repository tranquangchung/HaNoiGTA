// osm/pl08_pickup_spots.js — PL08 (WAVE 32): taxi / Grab motorbike-taxi pickup
// spots at 8 busy corners of the old-quarter -> lake -> opera walking route.
// Rows of parked green/white motorbike taxis on the kerb line (the way xe om
// drivers actually wait: nose along the kerb, tight row) plus one small
// functional bilingual pickup sign per corner.
// Draw calls: +3 total (1 InstancedMesh for ALL 33 bikes; 1 merged sign-panel
// mesh; 1 merged pole mesh — WAVE 32 budget +6).
// Colours: Grab-style green 0x00a651 mixed with white 0xf2f2ec per the task
// spec ("green/white bikes"). NO brand marks or slogans (no public photos this
// session; chairman rule: never guess) — sign carries functional wording only.
// Positions baked OFFLINE (spots.py) from the play-v9 road graph + streets.json,
// reusing hf04_life.js street-furniture conventions exactly: bike band
// lat = halfW + 0.8 m (engine bike_row band [halfW+0.3, halfW+1.25]), >= 10 m
// clear of every crossing street (junction-box rule, CJ 0.4), >= 31 m clear of
// all water rings; y = 0.15 = hf04 street level; yaw = street heading
// atan2(-dz, dx) so every bike noses along the kerb like a waiting row.
import { parkedScooter } from './parked.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';const BIKES = [
  [367.26, 165.81, 1.6555, 0],
  [367.18, 164.88, 1.6555, 0],
  [367.1, 163.94, 1.6555, 1],
  [367.02, 163.01, 1.6555, 0],
  [366.93, 162.07, 1.6555, 0],
  [-373.65, -18.96, 0.4636, 0],
  [-372.8, -19.4, 0.4636, 0],
  [-371.95, -19.83, 0.4636, 1],
  [-371.1, -20.27, 0.4636, 0],
  [-370.26, -20.7, 0.4636, 0],
  [-147.43, 88.53, -1.2453, 0],
  [-147.11, 89.44, -1.2453, 0],
  [-146.8, 90.36, -1.2453, 1],
  [-146.48, 91.26, -1.2453, 0],
  [147.42, -89.01, 1.5189, 0],
  [147.46, -89.97, 1.5189, 0],
  [147.5, -90.92, 1.5189, 1],
  [121.71, 152.62, 1.4168, 0],
  [121.85, 151.68, 1.4168, 0],
  [121.98, 150.75, 1.4168, 1],
  [65.82, 377.18, 1.3402, 0],
  [66.03, 376.25, 1.3402, 0],
  [66.25, 375.31, 1.3402, 1],
  [66.47, 374.37, 1.3402, 0],
  [-69.81, 312.74, 2.8412, 0],
  [-70.7, 312.46, 2.8412, 0],
  [-71.61, 312.18, 2.8412, 1],
  [-72.52, 311.9, 2.8412, 0],
  [-73.43, 311.61, 2.8412, 0],
  [-259.03, 276.87, 1.2657, 0],
  [-258.75, 275.98, 1.2657, 0],
  [-258.47, 275.09, 1.2657, 1],
  [-258.18, 274.19, 1.2657, 0],
];
const SIGNS = [
  [366.7, 159.57, -3.0569],
  [-368.06, -21.78, 2.0344],
  [-145.7, 93.58, 0.3255],
  [147.65, -93.36, 3.0897],
  [122.36, 148.32, 2.9876],
  [67.06, 371.97, 2.911],
  [-75.82, 310.86, -1.8712],
  [-257.41, 271.8, 2.8365],
];
const GREEN = 0x00a651, WHITE = 0xf2f2ec;

export function buildPl08PickupSpots(THREE) {
  const group = new THREE.Group();
  group.name = 'pl08-pickup-spots';
  const census = { spots: SIGNS.length, bikes: BIKES.length, verts: 0, tris: 0 };

  // ---- bikes: ONE InstancedMesh for all 33 (shared parkedScooter cache geo) ----
  const geo = parkedScooter(THREE);
  const bikeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 });
  const bikes = new THREE.InstancedMesh(geo, bikeMat, BIKES.length);
  bikes.name = 'pl08-bikes';
  const col = new THREE.Color();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const pos = new THREE.Vector3();
  BIKES.forEach((b, i) => {
    pos.set(b[0], 0.15, b[1]);
    q.setFromAxisAngle(up, b[2]);
    m4.compose(pos, q, one);
    bikes.setMatrixAt(i, m4);
    bikes.setColorAt(i, col.setHex(b[3] ? WHITE : GREEN));
  });
  if (bikes.instanceColor) bikes.instanceColor.needsUpdate = true;
  bikes.instanceMatrix.needsUpdate = true;
  // instance-aware bounds (lakeside.js:198 pattern): else far corners get culled wrongly
  if (bikes.computeBoundingSphere) bikes.computeBoundingSphere();
  else bikes.frustumCulled = false;
  group.add(bikes);

  // ---- signs: one merged pole mesh + one merged panel mesh, ONE shared canvas ----
  const panels = [];
  const poles = [];
  for (const [x, z, yaw] of SIGNS) {
    const poleG = new THREE.CylinderGeometry(0.03, 0.035, 1.7, 6);
    poleG.translate(x, 0.15 + 0.85, z);
    poles.push(poleG);
    const panG = new THREE.BoxGeometry(0.62, 0.4, 0.03);
    panG.rotateY(yaw); // face normal along the street: readable from both kerb ends
    panG.translate(x, 0.15 + 1.55, z);
    panels.push(panG);
  }

  if (panels.length) {
    // shared atlas: one 256x160 canvas cell, functional wording EN+VI
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 160;
    const c2 = cv.getContext('2d');
    c2.fillStyle = '#0e5a2a'; c2.fillRect(0, 0, 256, 160); // dark green plate
    c2.fillStyle = '#ffffff'; c2.fillRect(6, 6, 244, 148);
    c2.fillStyle = '#0e5a2a';
    c2.font = 'bold 34px sans-serif'; c2.textAlign = 'center';
    c2.fillText('ĐIỂM ĐÓN XE ÔM', 128, 62);
    c2.font = 'bold 26px sans-serif';
    c2.fillText('MOTORBIKE TAXI', 128, 104);
    c2.font = '20px sans-serif'; c2.fillStyle = '#444';
    c2.fillText('PICKUP', 128, 138);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    const mergedPan = mergeGeometries(panels, false);
    const mergedPol = mergeGeometries(poles, false);
    for (const g of panels.concat(poles)) g.dispose();
    const signMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.5, metalness: 0.4 });
    const signMesh = new THREE.Mesh(mergedPan, signMat);
    signMesh.name = 'pl08-signpanels';
    const poleMesh = new THREE.Mesh(mergedPol, poleMat);
    poleMesh.name = 'pl08-signpoles';
    group.add(signMesh, poleMesh);
    const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
    census.verts = mergedPan.attributes.position.count + mergedPol.attributes.position.count;
    census.tris = tri(mergedPan) + tri(mergedPol);
  }

  group.userData.pl08 = census;
  return { group, census };
}