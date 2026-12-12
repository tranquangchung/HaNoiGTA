// far_skyline.js — E02 (WAVE 6): cheap low-poly far-distance skyline past the loaded tiles.
// A static ring of merged boxes + landmark silhouettes at radius 1300-2100 m around the
// origin, clamped inside the MAP LIMIT (x -4935..1818, z -5108..2079) with an 80 m margin
// and inside the camera far plane (2600 m). Two vertexColors meshes -> ~2 draw calls, no
// shadow casting (userData.noCast), fog on so the silhouette fades into the haze band
// (FogExp2 ~93% at 1250 m; inner ring gets taller buildings for contrast). AABB colliders
// so a player who drives out to the belt meets solid buildings, not ghosts.
// Deterministic: mulberry32(4202), no Math.random.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../core/00_const.js';

const BX0 = -4855, BX1 = 1738, BZ0 = -5028, BZ1 = 1999; // MAP LIMIT - 80 m margin
const R_IN = 1300, R_OUT = 2100;
// muted Hanoi palette: concrete greys, beige, faded ochre, occasional near-white
const WALLS = [0x9aa0a0, 0xb0aca2, 0xc2b8a4, 0xa89e90, 0x8f979c, 0xbcb4a6, 0x9d8f80, 0xcac6bc];

export function buildFarSkyline(THREE, opts = {}) {
  const { isWater = () => false, groundY = () => 0, colliders = null, roadCheck = null } = opts;
  const rng = mulberry32(4202);
  const sky = [];   // skyline boxes
  const lms = [];   // landmark silhouettes

  function okSite(x, z, pad) {
    if (x < BX0 + pad || x > BX1 - pad || z < BZ0 + pad || z > BZ1 - pad) return false;
    return !(isWater(x, z) || isWater(x + pad, z) || isWater(x, z + pad));
  }

  // walls + darker top face (BoxGeometry: faces +x,-x,+y,-y,+z,-z, 4 verts each -> top = 8..11)
  function boxTop(g, hex) {
    const wr = ((hex >> 16) & 255) / 255, wg = ((hex >> 8) & 255) / 255, wb = (hex & 255) / 255;
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = (i >= 8 && i < 12) ? 0.78 : 1;
      arr[i * 3] = wr * k; arr[i * 3 + 1] = wg * k; arr[i * 3 + 2] = wb * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  }
  function paintU(g, hex) {
    const r = ((hex >> 16) & 255) / 255, gg = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = r; arr[i * 3 + 1] = gg; arr[i * 3 + 2] = b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  }

  function place(x, z, w, h, d, hex) {
    if (!okSite(x, z, 8)) return false;
    // AU10 (WAVE 16): the belt ring (R 1300-2100 m) overlaps streamed tile
    // territory in the west; okSite only avoided water/bounds, so belt boxes
    // landed on carriageways (census 2026-12-11: 4 on-road poly-less colliders
    // in cell AU10). roadCheck(x,z,half) rejects a site whose box could touch a
    // road (nearRoad semantics: hw + half + 2 m). rng draws are untouched.
    if (roadCheck && roadCheck(x, z, Math.max(w, d) / 2)) return false;
    const y = groundY(x, z) - 0.5;
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y + h / 2, z);
    sky.push(boxTop(g, hex));
    if (colliders) colliders.add([x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2]);
    return true;
  }

  // ---- cluster ring: 16 sectors, 2-3 clusters each, taller toward the inner (fog-band) edge
  const SECT = 16;
  for (let s = 0; s < SECT; s++) {
    const a0 = (s / SECT) * Math.PI * 2;
    const nCl = 2 + Math.floor(rng() * 2);
    for (let c = 0; c < nCl; c++) {
      const ang = a0 + (rng() - 0.5) * (Math.PI * 2 / SECT) * 0.8;
      const rad = R_IN + rng() * (R_OUT - R_IN);
      const cx = Math.cos(ang) * rad, cz = Math.sin(ang) * rad;
      const spread = 110 + rng() * 150;
      const nB = 5 + Math.floor(rng() * 10);
      for (let b = 0; b < nB; b++) {
        const x = cx + (rng() - 0.5) * 2 * spread;
        const z = cz + (rng() - 0.5) * 2 * spread;
        const r = Math.hypot(x, z);
        const fade = 1.35 - 0.6 * Math.min(1, Math.max(0, (r - R_IN) / (R_OUT - R_IN)));
        const w = 9 + rng() * 16, d = 9 + rng() * 16;
        let h = (10 + rng() * 30) * fade;
        if (rng() < 0.06) h *= 1.9 + rng(); // occasional tower
        place(x, z, w, Math.min(h, 120), d, WALLS[Math.floor(rng() * WALLS.length)]);
      }
    }
  }

  // ---- landmark silhouettes (generic; real landmarks live in landmarks_x/)
  function lmBox(x, y, z, w, h, d, hex) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y + h / 2, z);
    lms.push(boxTop(g, hex));
    if (colliders) colliders.add([x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2]);
  }
  function lmCyl(x, y, z, rt, rb, h, seg, hex) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    g.translate(x, y + h / 2, z);
    lms.push(paintU(g, hex));
  }
  function spire(x, z, h, w) {
    if (!okSite(x, z, 24)) return;
    const y = groundY(x, z) - 0.5;
    lmBox(x, y, z, w, h * 0.55, w, 0xd8d4cc);
    lmBox(x, y + h * 0.55, z, w * 0.62, h * 0.25, w * 0.62, 0xcfcbc2);
    const g = new THREE.CylinderGeometry(0.5, w * 0.3, h * 0.2, 6);
    g.translate(x, y + h * 0.8 + h * 0.1, z);
    lms.push(paintU(g, 0xb8b4ab));
    if (colliders) colliders.add([x - w / 2, y, z - w / 2], [x + w / 2, y + h * 0.8, z + w / 2]);
  }
  function dome(x, z, r) {
    if (!okSite(x, z, r + 8)) return;
    const y = groundY(x, z) - 0.5;
    lmCyl(x, y, z, r, r, 14, 12, 0xc8c2b4);
    const g = new THREE.SphereGeometry(r * 0.98, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    g.translate(x, y + 14, z);
    lms.push(paintU(g, 0x8fae9a)); // pale green roof
    if (colliders) colliders.add([x - r, y, z - r], [x + r, y + 14 + r * 0.98, z + r]);
  }
  function pagoda(x, z) {
    if (!okSite(x, z, 20)) return;
    const y = groundY(x, z) - 0.5;
    let yy = y, w = 20;
    for (let t = 0; t < 3; t++) {
      lmBox(x, yy, z, w, 6, w, 0xb5a894);
      lmCyl(x, yy + 6, z, w * 0.18, w * 0.62, 2.4, 4, 0x7a6a58); // eave slab
      yy += 8.4; w *= 0.74;
    }
    lmCyl(x, yy, z, 0.4, 1.6, 6, 5, 0x9a8a6a); // finial
    if (colliders) colliders.add([x - 10, y, z - 10], [x + 10, yy + 6, z + 10]);
  }

  const A = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
  let p = A(0.62, 1500); spire(p[0], p[1], 170, 24);
  p = A(2.55, 1620); spire(p[0], p[1], 140, 20);
  p = A(4.25, 1800); dome(p[0], p[1], 42);
  p = A(1.35, 1700); pagoda(p[0], p[1]);
  p = A(3.35, 1950); pagoda(p[0], p[1]);
  p = A(5.55, 1550); pagoda(p[0], p[1]);

  // ---- assemble: 2 merged vertexColors meshes, no shadows, fog on
  const grp = new THREE.Group();
  grp.name = 'osm-far-skyline';
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  if (sky.length) {
    const m = new THREE.Mesh(mergeGeometries(sky, false), mat);
    m.name = 'far-skyline-mesh';
    m.userData.noCast = true; m.castShadow = false; m.receiveShadow = false;
    grp.add(m);
  }
  if (lms.length) {
    const m = new THREE.Mesh(mergeGeometries(lms, false), mat);
    m.name = 'far-landmarks-mesh';
    m.userData.noCast = true; m.castShadow = false; m.receiveShadow = false;
    grp.add(m);
  }
  grp.userData.farSkyline = { buildings: sky.length, landmarks: lms.length };
  grp.updateMatrixWorld(true);
  return grp;
}