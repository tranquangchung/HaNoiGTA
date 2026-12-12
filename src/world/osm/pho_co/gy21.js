// gy21.js - GY21 (WAVE 73): TA HIEN NIGHT, round 2 (weekend pedestrian street).
// Photo sources (fp7 viewed 12/12, stock/anh_goc/GD/): 05.jpg night main street
// (center crush of standers, seated rows both sides, multi-colour neon light
// boxes above floor 1), 030.jpg (moulded plastic chairs w/ backrest red/blue/
// yellow, paper + shell litter on asphalt, moderate), 02.jpg (quiet night edge,
// sodium pools), 009.jpg (lantern rows, blue plastic chairs), 020.jpg (night
// rain, stacked chairs). int/v10 already carries pq05 (12 neon signs + bulb
// strings + lanterns on Ta Hien) and baked decor stools/tables; GY21 adds ONLY
// the missing night layer: dense crowd (blocky figures, no faces), moulded
// chairs w/ backrest + sitters, next-morning litter (moderate), and neon glow
// panels at POI anchors pq05 does not cover (>=4.5 m from its signs).
// Data: assets/osm/pho_co/GY21.json (gen_gy21.py, seed 730221); anchors =
// streets.json "Pho Ta Hien" 2 segments + t_-1_-2.json shop POIs +
// decor_tiles/-1_-2.json tables/exclusion.
// Draw budget 15, used 5: crowdStand IM, crowdSit IM, chair IM, litter IM,
// glow IM (additive, day-dimmed in tick). Colliders: NONE (GD04 precedent).
// frustumCulled=false on every mesh (GP12 toggle-isolation).
import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FILE = 'pho_co/GY21.json';
const AREA = { x: -54.0, z: -675.0, r: 130.0 };
const CAP = { crowdStand: 320, crowdSit: 96, chair: 128, litter: 160, glow: 48 };
const OPEN_A = 0.02, OPEN_B = 0.54; // pq05 day window
// palettes in the SAME order as gen_gy21.py indices
const PAL = {
  cloth: [0x1d1d22, 0x26262c, 0x30303a, 0x3a3a44, 0x22303c, 0x40262a,
          0x1f3a34, 0x4a4a52, 0x6b1f2a, 0xb8862a, 0xcfc4b0, 0x27408b],
  chair: [0xc62828, 0x1565c0, 0xf9a825],
  litter: [0xe8e2d0, 0xd8d2c4, 0x2e5b3e, 0x8a6b42, 0xb8bcc2, 0xc9a227],
  glow: [[1.0, 0.31, 0.63], [0.35, 1.0, 0.43], [0.31, 0.66, 1.0],
         [1.0, 0.76, 0.31], [0.31, 1.0, 0.88]],
};

let MAT = null;
const note = (m) => {
  const P = (typeof window !== 'undefined') && window.__phoco;
  if (P && P.errors && P.errors.length < 20) P.errors.push('gy21:' + String(m).slice(0, 110));
};

function part(THREE, geo, m, c) {
  const g = geo.toNonIndexed();
  if (m) g.applyMatrix4(m);
  const n = g.attributes.position.count;
  const cols = new Float32Array(n * 3);
  const uvs = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return g;
}

function build(ctx) {
  const { THREE, groundY, load } = ctx;
  if (!MAT) MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
  const group = new THREE.Group();
  group.name = 'gy21-night';
  const geos = [];
  const gy = (x, z) => (typeof groundY === 'function' ? groundY(x, z) : 0);
  const m4 = new THREE.Matrix4();
  const WHITE = new THREE.Color(0xffffff);
  let glowIM = null, glowCol = null;

  const mkIM = (name, geo, cap, mat) => {
    const im = new THREE.InstancedMesh(geo, mat || MAT, cap);
    im.name = 'gy21-' + name;
    im.count = 0;
    im.castShadow = false; im.receiveShadow = false;
    im.frustumCulled = false;
    group.add(im); geos.push(geo);
    return im;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // blocky stander (gd04/at06 style, top ~1.65 m), no face detail
  const standGeo = mergeGeometries([
    part(THREE, box(0.30, 0.85, 0.18), m4.clone().makeTranslation(0, 0.425, 0), WHITE),
    part(THREE, box(0.34, 0.57, 0.20), m4.clone().makeTranslation(0, 1.135, 0), WHITE),
    part(THREE, new THREE.SphereGeometry(0.115, 8, 6), m4.clone().makeTranslation(0, 1.53, 0), WHITE),
  ], false);
  // blocky sitter on a 0.30 m seat (stool or moulded chair)
  const sitGeo = mergeGeometries([
    part(THREE, box(0.13, 0.40, 0.13), m4.clone().makeTranslation(-0.09, 0.20, 0.30), WHITE),
    part(THREE, box(0.13, 0.40, 0.13), m4.clone().makeTranslation(0.09, 0.20, 0.30), WHITE),
    part(THREE, box(0.30, 0.14, 0.42), m4.clone().makeTranslation(0, 0.44, 0.14), WHITE),
    part(THREE, box(0.32, 0.50, 0.18), m4.clone().makeTranslation(0, 0.76, 0), WHITE),
    part(THREE, new THREE.SphereGeometry(0.11, 8, 6), m4.clone().makeTranslation(0, 1.12, 0), WHITE),
  ], false);
  // moulded plastic chair w/ backrest + 4 legs (030/020/009)
  const chairGeo = mergeGeometries([
    part(THREE, box(0.36, 0.05, 0.36), m4.clone().makeTranslation(0, 0.30, 0), WHITE),
    part(THREE, box(0.36, 0.42, 0.05), m4.clone().makeTranslation(0, 0.55, -0.165), WHITE),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) =>
      part(THREE, box(0.035, 0.30, 0.035),
        m4.clone().makeTranslation(sx * 0.15, 0.15, sz * 0.15), WHITE)),
  ], false);
  // flat litter decal on the asphalt (030: paper, shells, cups)
  const litterGeo = part(THREE, new THREE.PlaneGeometry(0.26, 0.18).rotateX(-Math.PI / 2),
    m4.clone().makeTranslation(0, 0.02, 0), WHITE);
  const glowGeo = new THREE.PlaneGeometry(1, 1);
  // three r170: the fragment shader multiplies vColor ONLY under USE_COLOR, and
  // a program-declared attribute missing from the geometry binds to the GL
  // constant (0,0,0) -> black glow. White vertex colors let instanceColor
  // drive the hue (part()-processed geos carry colors; this raw plane did not).
  glowGeo.setAttribute('color', new THREE.BufferAttribute(
    new Float32Array(glowGeo.attributes.position.count * 3).fill(1), 3));

  const imStand = mkIM('crowdStand', standGeo, CAP.crowdStand);
  const imSit = mkIM('crowdSit', sitGeo, CAP.crowdSit);
  const imChair = mkIM('chair', chairGeo, CAP.chair);
  const imLitter = mkIM('litter', litterGeo, CAP.litter);
  const glowMat = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    // r170 renderObject draws transparent+DoubleSide materials TWICE (BackSide
    // then FrontSide pass) unless forceSinglePass; additive glow is
    // order-free, so one pass is pixel-identical and the IM costs 1 draw, not 2.
    forceSinglePass: true,
  });
  glowIM = mkIM('glow', glowGeo, CAP.glow, glowMat);
  glowIM.renderOrder = 5;

  function put(im, list, pal, stackStep) {
    const cap = im.instanceMatrix.count;
    let n = 0;
    const c = new THREE.Color();
    for (const it of list) {
      const stack = stackStep ? (it[4] || 1) : 1;
      for (let k = 0; k < stack && n < cap; k++) {
        m4.makeRotationY(it[2] || 0);
        m4.setPosition(it[0], gy(it[0], it[1]) + k * (stackStep || 0), it[1]);
        im.setMatrixAt(n, m4);
        c.setHex(pal[Math.abs(it[3] | 0) % pal.length]);
        im.setColorAt(n, c);
        n++;
      }
    }
    if (list.length && n < list.length) note('overflow ' + im.name);
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    return n;
  }

  function fill(d) {
    if (!group.parent) return; // unloaded before the fetch resolved
    try {
      const nS = put(imStand, d.crowdStand || [], PAL.cloth, 0);
      const nSi = put(imSit, d.crowdSit || [], PAL.cloth, 0);
      const nC = put(imChair, d.chairs || [], PAL.chair, 0.28);
      const nL = put(imLitter, d.litter || [], PAL.litter, 0);
      // neon glow panels: unit plane scaled per instance, base colours kept
      // for the day/night dim in tick()
      const gl = d.glow || [];
      glowCol = new Float32Array(gl.length * 3);
      const sc = new THREE.Vector3();
      gl.forEach((g, i) => {
        const [x, y, z, yaw, w, h] = g;
        const rgb = PAL.glow[Math.abs(g[6] | 0) % PAL.glow.length];
        m4.makeRotationY(yaw || 0);
        m4.scale(sc.set(w, h, 1));
        m4.setPosition(x, gy(x, z) + y, z);
        glowIM.setMatrixAt(i, m4);
        glowCol[i * 3] = rgb[0]; glowCol[i * 3 + 1] = rgb[1]; glowCol[i * 3 + 2] = rgb[2];
        glowIM.setColorAt(i, new THREE.Color(rgb[0], rgb[1], rgb[2]));
      });
      glowIM.count = gl.length;
      glowIM.instanceMatrix.needsUpdate = true;
      if (glowIM.instanceColor) glowIM.instanceColor.needsUpdate = true;
      glowIM.computeBoundingSphere();
      window.__gy21 = {
        crowdStand: nS, crowdSit: nSi, chair: nC, litter: nL,
        glow: gl.length, draws: 5,
      };
    } catch (e) { note((e && e.message) || e); }
  }

  const pr = load(FILE);
  if (pr && typeof pr.then === 'function') pr.then(fill, (e) => note('data: ' + ((e && e.message) || e)));
  else note('load() returned no promise');

  // night window = pq05 convention; day = additive base dimmed to ~black
  function tick(t) {
    if (!glowIM || !glowCol || !glowIM.count) return;
    const GH = (typeof window !== 'undefined') ? window.GH : null;
    const dayT = (GH && GH.state && typeof GH.state.dayT === 'number')
      ? GH.state.dayT : ((t / 900) % 1);
    const night = !(dayT >= OPEN_A && dayT <= OPEN_B);
    const arr = glowIM.instanceColor.array;
    for (let i = 0; i < glowIM.count; i++) {
      const k = night
        ? 0.78 + 0.22 * Math.sin(t * 1.7 + i * 2.13)
        : 0.05;
      arr[i * 3] = glowCol[i * 3] * k;
      arr[i * 3 + 1] = glowCol[i * 3 + 1] * k;
      arr[i * 3 + 2] = glowCol[i * 3 + 2] * k;
    }
    glowIM.instanceColor.needsUpdate = true;
  }

  return { group, cols: [], draws: 5, geos, tick };
}

// Registration deferred by ONE microtask (PC01 registry contract, pq08 note).
queueMicrotask(() => registerPhoCo({ id: 'GY21', area: AREA, build }));