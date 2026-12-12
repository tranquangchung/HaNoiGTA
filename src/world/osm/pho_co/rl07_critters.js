// rl07_critters.js — RL07 (WAVE 58): Old Quarter shopfront birdcages + pigeon
// flocks. Cages (26): bamboo stand — base disc, pole, arm, hanging cage built
// from bottom/top discs + 8 bars + cone roof — planted on the sidewalk band in
// front of REAL retail POIs (OSM shop kinds), each with a rotated-footprint
// AABB collider (the stands are solid). Pigeons (60): 24 kerb-side flocks of
// 3-6, animated (head-turn + bob), VISUAL ONLY per decor.js convention.
// Data: assets/osm/pho_co/RL07.json — offline-verified (gen_rl07.py +
// verify_rl07.py, BAD: NONE: cages >= 0.40 m asphalt clearance beyond body
// radius on REAL tile widths, out of building rings (0.20 m margin) + water,
// 1.0-14 m from their anchor retail POI, >= 0.8 m off every POI doorway,
// >= 1.2 m cage-cage / 0.14 m pigeon-pigeon spacing, kerb band on the chord
// road, all inside the 550x500 m old-quarter clip box, AREA r = 385 m <= 400).
// Draw budget 2: TWO InstancedMeshes (cage static, pigeon animated); tick(t)
// recomposes only the 60 pigeon matrices per frame; cages never animate.
// Registry contract: tick is called ONLY while the module is loaded.
// Atlas: ONE plain white cell (vertex colours carry all hue), module-cached
// so streaming rebuilds allocate 0 new cells. TINT: bamboo hues for cages,
// rock-pigeon greys for birds, per-instance like pc17.js.
// Async data: build() stays synchronous; IMs are created at CAP and filled
// when the fetch resolves; `if (!group.parent) return` guards unload-before-
// load. Registration deferred by ONE microtask (TDZ-safe — see pc10.js notes).

import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FILE = 'pho_co/RL07.json';
const AREA = { x: -119.4, z: -639.2, r: 385.2 }; // = gen AREA (old-quarter core)
const CAP = { cage: 30, pigeon: 80 };
let cellCache = null; // plain white cell rect, page-lifetime

const note = (m) => {
  const P = (typeof window !== 'undefined') && window.__phoco;
  if (P && P.errors && P.errors.length < 20) P.errors.push('rl07:' + String(m).slice(0, 110));
};

// One merged, non-indexed part: geometry + transform + flat colour + atlas rect
// (same shape as pc17.js part()).
function part(THREE, geo, m, c, rect) {
  const g = geo.toNonIndexed();
  if (m) g.applyMatrix4(m);
  const n = g.attributes.position.count;
  const suv = g.attributes.uv;
  const uvs = new Float32Array(n * 2), cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    const su = suv ? suv.getX(i) : 0, sv = suv ? suv.getY(i) : 0;
    if (rect) {
      uvs[i * 2] = rect[0] + su * (rect[2] - rect[0]);
      uvs[i * 2 + 1] = rect[1] + sv * (rect[3] - rect[1]);
    } else { uvs[i * 2] = 0.002; uvs[i * 2 + 1] = 0.002; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return g;
}

function drawPlain(g, cell, cx, cy) {
  g.fillStyle = '#ffffff'; g.fillRect(cx, cy, cell, cell);
}

// transform helper: rotate (local Y-then-X-then-Z) + translate (pc17.js xf)
function xf(THREE, x, y, z, rx, ry, rz) {
  const m = new THREE.Matrix4();
  if (ry) m.makeRotationY(ry);
  if (rx) m.multiply(new THREE.Matrix4().makeRotationX(rx));
  if (rz) m.multiply(new THREE.Matrix4().makeRotationZ(rz));
  m.setPosition(x, y, z);
  return m;
}

// -- cage: stand at local origin, +Z = arm direction (along the shopfront) --
// Parts baked white where the instance tint should show, darker baked hues for
// the fixed bits (base, hook, roof) so one tint hue varies each cage.
function geoCage(THREE, P, C) {
  const ps = [];
  ps.push(part(THREE, new THREE.CylinderGeometry(0.16, 0.18, 0.05, 8), xf(THREE, 0, 0.025, 0), C(0x8a7a5a), P)); // base disc
  ps.push(part(THREE, new THREE.CylinderGeometry(0.028, 0.035, 1.45, 6), xf(THREE, 0, 0.75, 0), C(0xffffff), P)); // pole
  ps.push(part(THREE, new THREE.BoxGeometry(0.035, 0.035, 0.24), xf(THREE, 0, 1.46, 0.12), C(0xffffff), P)); // arm
  ps.push(part(THREE, new THREE.BoxGeometry(0.018, 0.065, 0.018), xf(THREE, 0, 1.4275, 0.22), C(0x6a5a3a), P)); // hook
  ps.push(part(THREE, new THREE.ConeGeometry(0.17, 0.09, 8), xf(THREE, 0, 1.385, 0.22), C(0xb0a080), P)); // roof
  ps.push(part(THREE, new THREE.CylinderGeometry(0.145, 0.145, 0.02, 8), xf(THREE, 0, 1.325, 0.22), C(0xffffff), P)); // top disc
  ps.push(part(THREE, new THREE.CylinderGeometry(0.145, 0.145, 0.025, 8), xf(THREE, 0, 1.115, 0.22), C(0x9a8a6a), P)); // bottom disc
  for (let b = 0; b < 8; b++) { // bars between the discs
    const a = (b / 8) * Math.PI * 2;
    ps.push(part(THREE, new THREE.BoxGeometry(0.012, 0.19, 0.012),
      xf(THREE, 0.135 * Math.cos(a), 1.221, 0.22 + 0.135 * Math.sin(a)), C(0xffffff), P));
  }
  return mergeGeometries(ps, false);
}

// -- pigeon: ~0.23 m tall, +Z = facing; white body so the grey tint sets coat --
function geoPigeon(THREE, P, C) {
  const ps = [];
  for (const lx of [-0.025, 0.025]) {
    ps.push(part(THREE, new THREE.BoxGeometry(0.012, 0.05, 0.012), xf(THREE, lx, 0.025, 0.01), C(0x8a6a5a), P));
  }
  const body = new THREE.SphereGeometry(0.075, 6, 5);
  body.scale(1.0, 0.95, 1.5);
  ps.push(part(THREE, body, xf(THREE, 0, 0.115, 0), C(0xffffff), P));
  ps.push(part(THREE, new THREE.SphereGeometry(0.042, 6, 5), xf(THREE, 0, 0.185, 0.085), C(0xf0f0f0), P)); // head
  ps.push(part(THREE, new THREE.ConeGeometry(0.012, 0.04, 4), xf(THREE, 0, 0.18, 0.128, Math.PI / 2), C(0x5a4a3a), P)); // beak
  ps.push(part(THREE, new THREE.BoxGeometry(0.05, 0.014, 0.11), xf(THREE, 0, 0.13, -0.115, 0.3), C(0xe0e0e0), P)); // tail (tip up)
  for (const sx of [-1, 1]) {
    ps.push(part(THREE, new THREE.BoxGeometry(0.014, 0.06, 0.13), xf(THREE, sx * 0.066, 0.12, -0.01), C(0xd8d8d8), P)); // wings
  }
  return mergeGeometries(ps, false);
}

function build(ctx) {
  const { THREE, colliders, groundY, atlas, load } = ctx;
  const group = new THREE.Group();
  group.name = 'rl07-critters';
  const mat = atlas.material(); // ONE shared atlas material for both meshes
  const cols = [], geos = [];
  const gy = (x, z) => (typeof groundY === 'function' ? groundY(x, z) : 0);

  // Atlas cells (module-cached across rebuilds; null-safe if the atlas is full)
  if (!cellCache) {
    const plain = atlas.alloc(drawPlain);
    cellCache = plain ? { plain: [plain.u0, plain.v0, plain.u1, plain.v1] } : null;
  }
  const P = cellCache ? cellCache.plain : null;

  const m4 = new THREE.Matrix4();
  const sv = new THREE.Vector3(); // Matrix4.scale takes a Vector3 (NOT 3 numbers)
  const C = (hex) => new THREE.Color(hex);
  const mkIM = (name, geo, cap) => {
    const im = new THREE.InstancedMesh(geo, mat, cap);
    im.name = 'rl07-' + name;
    im.count = 0;
    im.castShadow = false; im.receiveShadow = false; // prepTile does NOT traverse pho_co (RE04)
    group.add(im); geos.push(geo);
    return im;
  };
  const IMS = {
    cage: mkIM('cage', geoCage(THREE, P, C), CAP.cage),
    pigeon: mkIM('pigeon', geoPigeon(THREE, P, C), CAP.pigeon),
  };

  const TINT = {
    cage: [0xb59a6a, 0x9a7a4a, 0xc9b18a, 0x8a6a3f, 0xd9c9a0], // bamboo hues
    pigeon: [0x8a8a92, 0x6a6a72, 0x9a9aa0, 0x5a5a66, 0x7a7a85, 0xa5a0a0], // rock-pigeon greys
  };
  // Cage-stand collider: local footprint x [-0.18, 0.18], z [-0.18, 0.40]
  // (pole base + hanging cage), height 1.5 m; world AABB = rotated corners.
  const CH = 1.5;
  const CCORNERS = [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.40], [0.18, 0.40]];

  // Animation records (pigeons only; cages are static)
  const rec = { pigeon: [] };
  let ready = false;

  function poseStatic(r) {
    m4.makeRotationY(r.ry);
    m4.setPosition(r.x, r.y0, r.z);
  }
  function posePigeon(r, t) {
    m4.makeRotationY(r.ry + 0.22 * Math.sin(1.1 * t + r.ph * 1.3)); // head-turn
    sv.set(r.sc, r.sc, r.sc);
    m4.scale(sv);
    m4.setPosition(r.x, r.y0 + 0.012 * Math.sin(2.7 * t + r.ph), r.z); // bob
  }

  function fill(d) {
    if (!group.parent) return; // unloaded before the fetch resolved
    try {
      const items = (d && d.items) || [];
      const B = { cage: [], pigeon: [] };
      for (const it of items) {
        if (B[it.k]) B[it.k].push(it);
        else note('unknown kind ' + it.k);
      }
      const put = (name, list) => {
        const im = IMS[name], cap = im.instanceMatrix.count;
        const n = Math.min(list.length, cap);
        if (list.length > cap) note('overflow ' + name + ' ' + list.length + '>' + cap);
        const tints = TINT[name];
        const c = new THREE.Color();
        for (let i = 0; i < n; i++) {
          const it = list[i];
          const r = {
            x: it.x, z: it.z, y0: gy(it.x, it.z), ry: it.ry || 0,
            ph: ((it.s % 997) / 997) * Math.PI * 2 + (it.x + it.z) * 0.13,
            sc: name === 'pigeon' ? 0.85 + ((it.s % 13) / 13) * 0.3 : 1,
          };
          if (name === 'pigeon') {
            rec.pigeon.push(r);
            posePigeon(r, 0);
          } else {
            poseStatic(r);
            // solid stand: world AABB of the rotated local footprint
            const cs = Math.cos(r.ry), sn = Math.sin(r.ry);
            let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
            for (const f of CCORNERS) {
              const wx = r.x + f[0] * cs + f[1] * sn;
              const wz = r.z - f[0] * sn + f[1] * cs;
              if (wx < x0) x0 = wx;
              if (wx > x1) x1 = wx;
              if (wz < z0) z0 = wz;
              if (wz > z1) z1 = wz;
            }
            const col = colliders.add([x0, r.y0, z0], [x1, r.y0 + CH, z1]);
            if (col) cols.push(col);
          }
          im.setMatrixAt(i, m4);
          if (tints) {
            c.setHex(tints[Math.abs((it.x * 7 + it.z * 13 + it.s) | 0) % tints.length]);
            im.setColorAt(i, c);
          }
        }
        im.count = n;
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
      };
      put('cage', B.cage);
      put('pigeon', B.pigeon);
      ready = true;
    } catch (e) { note((e && e.message) || e); }
  }

  const pr = load(FILE);
  if (pr && typeof pr.then === 'function') pr.then(fill, (e) => note('data: ' + ((e && e.message) || e)));
  else note('load() returned no promise');

  function tick(t) {
    if (!group.parent || !ready) return; // streaming contract: only while loaded
    const im = IMS.pigeon, rs = rec.pigeon;
    for (let i = 0; i < rs.length; i++) {
      posePigeon(rs[i], t);
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  }

  return { group, cols, draws: 2, geos, tick };
}

// Registration deferred by ONE microtask — same TDZ reasoning as pc10.js/pc17.js.
queueMicrotask(() => registerPhoCo({ id: 'RL07', area: AREA, build }));