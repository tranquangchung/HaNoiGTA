// pc17.js — PC17 (WAVE 18): Old Quarter street life, ANIMATED.
// People: walkers/tourists, shoulder-pole carriers, sitters on stools,
// bicycle flower sellers, sidewalk barbers; vehicles: parked cyclos, loaded
// motorbikes; animals: cats and dogs. Six streets NOT covered by PC07-PC16:
// Hàng Giầy, Nguyễn Siêu, Chợ Gạo, Hàng Cân, Đào Duy Từ, Thanh Hà.
// Data: assets/osm/pho_co/PC17.json — 179 items, offline-verified
// (gen.py + verify.py, BAD: NONE: >= 0.30 m asphalt clearance beyond body
// radius on REAL tile widths, >= 6 m off PC07-16 street centrelines,
// >= 2.8 m off alley (Ngo*) centrelines, >= 5.5 m junctions, >= 1.5 m
// doorway POIs, >= 1.6 m PC10 items, out of building rings + water).
// Draw budget 6: FIVE animated InstancedMeshes (walk, carry, sit, flower,
// animal) + ONE merged static mesh (parked cyclos, loaded motorbikes, barber
// sets). tick(t,x,z) recomposes the 151 animated instance matrices per frame
// (bob / sway / pole tilt / look-around); statics never animate. Registry
// contract: tick is called ONLY while the module is loaded (streaming).
// Colliders: cyclos + motorbikes only (21 AABBs) — the solid things. People,
// animals, stools, barbers are VISUAL ONLY per decor.js convention.
// Atlas: ONE plain white cell (vertex colours carry all hue), module-cached
// so streaming rebuilds allocate 0 new cells.
// Async data: build() stays synchronous; IMs are created at CAP and filled
// when the fetch resolves; `if (!group.parent) return` guards unload-before-
// load. Registration deferred by ONE microtask (TDZ-safe on any registry
// generation — see pc10.js notes).

import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FILE = 'pho_co/PC17.json';
const AREA = { x: -100.0, z: -780.0, r: 250.0 }; // = gen.py AREA (all 6 streets inside)
const CAP = { walk: 64, carry: 28, sit: 33, flower: 13, animal: 28 };
const STATIC_K = { cyclo: 1, motor: 1, barber: 1 }; // merged-mesh kinds
let cellCache = null; // plain white cell rect, page-lifetime

const note = (m) => {
  const P = (typeof window !== 'undefined') && window.__phoco;
  if (P && P.errors && P.errors.length < 20) P.errors.push('pc17:' + String(m).slice(0, 110));
};

// One merged, non-indexed part: geometry + transform + flat colour + atlas rect
// (same shape as pc10.js part(): shared position/normal/uv/color attributes).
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

// transform helper: rotate (optional X/Y/Z order Y-then-X-then-Z local) + translate
function xf(THREE, x, y, z, rx, ry, rz) {
  const m = new THREE.Matrix4();
  if (ry) m.makeRotationY(ry);
  if (rx) m.multiply(new THREE.Matrix4().makeRotationX(rx));
  if (rz) m.multiply(new THREE.Matrix4().makeRotationZ(rz));
  m.setPosition(x, y, z);
  return m;
}

// -- animated-kind geometry builders (local space: +Z = facing, +X = right) --
function geoWalk(THREE, P, C) {
  const body = part(THREE, new THREE.CylinderGeometry(0.13, 0.17, 1.0, 6),
    xf(THREE, 0, 0.5, 0), C(0xffffff), P);
  const head = part(THREE, new THREE.SphereGeometry(0.105, 7, 5),
    xf(THREE, 0, 1.13, 0), C(0xffffff), P); // skin tone baked (not tinted away)
  return mergeGeometries([body, head], false);
}

function geoCarry(THREE, P, C) {
  const ps = [];
  ps.push(part(THREE, new THREE.CylinderGeometry(0.13, 0.17, 1.0, 6), xf(THREE, 0, 0.5, 0), C(0xffffff), P));
  ps.push(part(THREE, new THREE.SphereGeometry(0.105, 7, 5), xf(THREE, 0, 1.13, 0), C(0xc9a37e), P));
  ps.push(part(THREE, new THREE.ConeGeometry(0.24, 0.11, 8), xf(THREE, 0, 1.26, 0), C(0xd8c07a), P)); // nón lá
  ps.push(part(THREE, new THREE.BoxGeometry(2.3, 0.045, 0.045), xf(THREE, 0, 1.31, 0), C(0x8a6a3f), P)); // shoulder pole along X
  for (const sx of [-1, 1]) {
    ps.push(part(THREE, new THREE.BoxGeometry(0.02, 0.22, 0.02), xf(THREE, sx * 0.98, 1.18, 0), C(0x5a4a30), P));
    ps.push(part(THREE, new THREE.CylinderGeometry(0.17, 0.13, 0.2, 8), xf(THREE, sx * 0.98, 0.97, 0), C(0x9a7a4a), P));
  }
  return mergeGeometries(ps, false);
}

function geoSit(THREE, P, C) {
  const ps = [];
  ps.push(part(THREE, new THREE.BoxGeometry(0.24, 0.3, 0.24), xf(THREE, 0, 0.15, 0), C(0x5a3a2a), P));
  ps.push(part(THREE, new THREE.CylinderGeometry(0.12, 0.15, 0.55, 6), xf(THREE, 0, 0.575, 0), C(0xffffff), P));
  ps.push(part(THREE, new THREE.SphereGeometry(0.1, 7, 5), xf(THREE, 0, 0.98, 0), C(0xffffff), P));
  ps.push(part(THREE, new THREE.BoxGeometry(0.16, 0.09, 0.3), xf(THREE, 0, 0.32, 0.14), C(0x3a3a44), P)); // thighs
  return mergeGeometries(ps, false);
}

function geoFlower(THREE, P, C) {
  const ps = [];
  // seller (stands at local origin, faces +Z)
  ps.push(part(THREE, new THREE.CylinderGeometry(0.12, 0.16, 0.95, 6), xf(THREE, -0.35, 0.475, 0), C(0x7a4a5e), P));
  ps.push(part(THREE, new THREE.SphereGeometry(0.1, 7, 5), xf(THREE, -0.35, 1.08, 0), C(0xc9a37e), P));
  // bicycle along X: wheels (axis Z), frame, fork, bars, seat
  for (const wx of [-0.15, 0.85]) {
    ps.push(part(THREE, new THREE.CylinderGeometry(0.31, 0.31, 0.035, 10), xf(THREE, wx, 0.31, 0, Math.PI / 2), C(0x18181c), P));
    ps.push(part(THREE, new THREE.CylinderGeometry(0.24, 0.24, 0.02, 8), xf(THREE, wx, 0.31, 0, Math.PI / 2), C(0x3a3a42), P));
  }
  ps.push(part(THREE, new THREE.BoxGeometry(0.95, 0.04, 0.04), xf(THREE, 0.35, 0.52, 0), C(0x2a4a6a), P));
  ps.push(part(THREE, new THREE.BoxGeometry(0.04, 0.34, 0.04), xf(THREE, 0.72, 0.62, 0, 0, 0, 0.35), C(0x2a4a6a), P));
  ps.push(part(THREE, new THREE.BoxGeometry(0.04, 0.04, 0.36), xf(THREE, 0.85, 0.78, 0), C(0x2a2a30), P));
  ps.push(part(THREE, new THREE.BoxGeometry(0.14, 0.05, 0.1), xf(THREE, -0.05, 0.72, 0), C(0x1a1a20), P));
  // flower basket on the front + three colour clumps
  ps.push(part(THREE, new THREE.BoxGeometry(0.26, 0.18, 0.24), xf(THREE, 0.85, 0.62, 0), C(0x8a6a3f), P));
  ps.push(part(THREE, new THREE.SphereGeometry(0.09, 6, 4), xf(THREE, 0.8, 0.75, 0.05), C(0xd4568a), P));
  ps.push(part(THREE, new THREE.SphereGeometry(0.09, 6, 4), xf(THREE, 0.92, 0.74, -0.05), C(0xf2c14e), P));
  ps.push(part(THREE, new THREE.SphereGeometry(0.08, 6, 4), xf(THREE, 0.85, 0.78, 0), C(0xe86a8a), P));
  return mergeGeometries(ps, false);
}

function geoAnimal(THREE, P, C) {
  // generic quadruped, baked white so per-instance tint sets cat/dog coat
  const ps = [];
  ps.push(part(THREE, new THREE.BoxGeometry(0.46, 0.2, 0.16), xf(THREE, 0, 0.26, 0), C(0xffffff), P));
  ps.push(part(THREE, new THREE.BoxGeometry(0.14, 0.13, 0.13), xf(THREE, 0.29, 0.37, 0), C(0xffffff), P));
  ps.push(part(THREE, new THREE.BoxGeometry(0.05, 0.06, 0.03), xf(THREE, 0.3, 0.46, 0.045), C(0xffffff), P)); // ears
  ps.push(part(THREE, new THREE.BoxGeometry(0.05, 0.06, 0.03), xf(THREE, 0.3, 0.46, -0.045), C(0xffffff), P));
  for (const lx of [-0.17, 0.17]) for (const lz of [-0.05, 0.05]) {
    ps.push(part(THREE, new THREE.BoxGeometry(0.05, 0.18, 0.05), xf(THREE, lx, 0.09, lz), C(0xffffff), P));
  }
  ps.push(part(THREE, new THREE.BoxGeometry(0.16, 0.04, 0.04), xf(THREE, -0.29, 0.33, 0, 0, 0, 0.6), C(0xffffff), P)); // tail
  return mergeGeometries(ps, false);
}

function build(ctx) {
  const { THREE, colliders, groundY, atlas, load } = ctx;
  const group = new THREE.Group();
  group.name = 'pc17-streetlife';
  const mat = atlas.material(); // ONE shared atlas material for all six meshes
  const cols = [], geos = [];
  const gy = (x, z) => (typeof groundY === 'function' ? groundY(x, z) : 0);

  // Atlas cells (module-cached across rebuilds; null-safe if the atlas is full)
  if (!cellCache) {
    const plain = atlas.alloc(drawPlain);
    cellCache = plain ? { plain: [plain.u0, plain.v0, plain.u1, plain.v1] } : null;
  }
  const P = cellCache ? cellCache.plain : null;

  const m4 = new THREE.Matrix4();
  const mrx = new THREE.Matrix4(); // scratch for the carry pole-tilt
  const C = (hex) => new THREE.Color(hex);
  const mkIM = (name, geo, cap) => {
    const im = new THREE.InstancedMesh(geo, mat, cap);
    im.name = 'pc17-' + name;
    im.count = 0;
    im.castShadow = false; im.receiveShadow = false;
    group.add(im); geos.push(geo);
    return im;
  };
  const IMS = {
    walk: mkIM('walk', geoWalk(THREE, P, C), CAP.walk),
    carry: mkIM('carry', geoCarry(THREE, P, C), CAP.carry),
    sit: mkIM('sit', geoSit(THREE, P, C), CAP.sit),
    flower: mkIM('flower', geoFlower(THREE, P, C), CAP.flower),
    animal: mkIM('animal', geoAnimal(THREE, P, C), CAP.animal),
  };
  const ANAMES = ['walk', 'carry', 'sit', 'flower', 'animal'];
  const statMesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  statMesh.name = 'pc17-statics';
  statMesh.castShadow = false; statMesh.receiveShadow = false;
  group.add(statMesh);

  const TINT = {
    walk: [0x2b3a55, 0x7a3b30, 0x3a5a4a, 0x6a6252, 0x4a3a5a], // day clothing / tourists
    carry: [0x3a4a6a, 0x5a4a3a, 0x4a5a5a],
    sit: [0x54322e, 0x2e4a3a, 0x4a3a55, 0x3a3a42],
    animal: [0x3a3a3a, 0x8a6a4a, 0x6a6a6a, 0x7a5a3a, 0x4a3a2a, 0x9a8a6a], // cat + dog coats
  };
  // Vehicle collider half-extents [hx (local X, length), height, hz (local Z)]
  const VH = { cyclo: [0.98, 1.2, 0.45], motor: [0.88, 1.0, 0.36] };

  // Animation records (filled by put(); tick() recomposes matrices from these)
  const rec = { walk: [], carry: [], sit: [], flower: [], animal: [] };
  let ready = false;

  function pose(r, t, name) {
    switch (name) {
      case 'walk':
        m4.makeRotationY(r.ry + 0.14 * Math.sin(0.8 * t + r.ph * 1.7));
        m4.setPosition(r.x, r.y0 + 0.035 * Math.sin(2.1 * t + r.ph), r.z);
        break;
      case 'carry':
        m4.makeRotationY(r.ry);
        m4.multiply(mrx.makeRotationX(0.06 * Math.sin(1.2 * t + r.ph))); // pole seesaw
        m4.setPosition(r.x, r.y0 + 0.05 * Math.sin(2.6 * t + r.ph), r.z);
        break;
      case 'sit':
        m4.makeRotationY(r.ry);
        m4.setPosition(r.x, r.y0 + 0.014 * Math.sin(1.3 * t + r.ph), r.z);
        break;
      case 'flower':
        m4.makeRotationY(r.ry + 0.09 * Math.sin(0.7 * t + r.ph));
        m4.setPosition(r.x, r.y0, r.z);
        break;
      default: // animal: look-around wag + light bob; sc = cat 0.8 / dog 1.3
        m4.makeRotationY(r.ry + 0.4 * Math.sin(3.2 * t + r.ph));
        m4.scale(r.sc, r.sc, r.sc);
        m4.setPosition(r.x, r.y0 + 0.02 * Math.sin(3.2 * t + r.ph + 1), r.z);
    }
  }

  function fill(d) {
    if (!group.parent) return; // unloaded before the fetch resolved
    try {
      const items = (d && d.items) || [];
      const B = { walk: [], carry: [], sit: [], flower: [], animal: [] };
      const statics = [];
      for (const it of items) {
        if (B[it.k]) B[it.k].push(it);
        else if (it.k === 'cat' || it.k === 'dog') B.animal.push(it);
        else if (STATIC_K[it.k]) statics.push(it);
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
            sc: it.k === 'dog' ? 1.3 : (it.k === 'cat' ? 0.8 : 1),
          };
          rec[name].push(r);
          pose(r, 0, name);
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
      for (const name of ANAMES) put(name, B[name]);
      ready = true;

      // -- merged static mesh (one draw): parked cyclos, loaded motorbikes,
      //    sidewalk barber sets. Local space: +X = length (parked along the
      //    street, ry from data), +Z = right. Absolute parts, baked colours. --
      const parts = [];
      const colH = new THREE.Color();
      const add = (geo, base, lx, ly, lz, rx, rz, hex) =>
        parts.push(part(THREE, geo, base.clone().multiply(xf(THREE, lx, ly, lz, rx || 0, 0, rz || 0)), colH.setHex(hex), P));
      const box = (w, h, dd) => new THREE.BoxGeometry(w, h, dd);
      const wheel = (r, w) => new THREE.CylinderGeometry(r, r, w, 10);
      const putM = (x, y, z, ry) => { m4.makeRotationY(ry || 0); m4.setPosition(x, y, z); return m4.clone(); };
      for (const it of statics) {
        const y0 = gy(it.x, it.z), ry = it.ry || 0;
        const base = putM(it.x, y0, it.z, ry);
        if (it.k === 'cyclo') {
          add(wheel(0.33, 0.04), base, 0.75, 0.33, 0, Math.PI / 2, 0, 0x141418);
          add(wheel(0.33, 0.04), base, -0.85, 0.33, 0, Math.PI / 2, 0, 0x141418);
          add(box(1.7, 0.05, 0.05), base, -0.05, 0.55, 0, 0, 0, 0x2a2a30);
          add(box(0.42, 0.1, 0.4), base, -0.75, 0.62, 0, 0, 0, 0x1a1a20);
          add(box(0.08, 0.45, 0.4), base, -0.98, 0.85, 0, 0, 0, 0x1a1a20);
          add(box(0.55, 0.05, 0.62), base, -0.7, 1.32, 0, 0, 0, 0x2a4a6a); // canopy
          add(box(0.03, 0.5, 0.03), base, -0.5, 1.08, 0.26, 0, 0, 0x2a2a30);
          add(box(0.03, 0.5, 0.03), base, -0.9, 1.08, 0.26, 0, 0, 0x2a2a30);
          add(box(0.03, 0.5, 0.03), base, -0.5, 1.08, -0.26, 0, 0, 0x2a2a30);
          add(box(0.03, 0.5, 0.03), base, -0.9, 1.08, -0.26, 0, 0, 0x2a2a30);
          add(box(0.05, 0.05, 0.5), base, 0.72, 0.95, 0, 0, 0, 0x2a2a30); // handlebar
          add(box(0.05, 0.5, 0.05), base, 0.75, 0.6, 0, 0, 0, 0x2a2a30);  // fork
          add(box(0.5, 0.04, 0.45), base, -0.35, 0.28, 0, 0, 0, 0x3a3a42); // footboard
        } else if (it.k === 'motor') {
          add(wheel(0.28, 0.05), base, 0.62, 0.28, 0, Math.PI / 2, 0, 0x141418);
          add(wheel(0.28, 0.05), base, -0.62, 0.28, 0, Math.PI / 2, 0, 0x141418);
          const bodyHex = [0x7a2a2a, 0x2a3a5a, 0x3a3a3a][Math.abs(it.s) % 3];
          add(box(0.95, 0.24, 0.2), base, 0, 0.48, 0, 0, 0, bodyHex);
          add(box(0.3, 0.12, 0.18), base, 0.15, 0.62, 0, 0, 0, bodyHex);
          add(box(0.45, 0.08, 0.2), base, -0.2, 0.66, 0, 0, 0, 0x1a1a20);
          add(box(0.04, 0.04, 0.5), base, 0.55, 0.85, 0, 0, 0, 0x2a2a30); // handlebar
          add(box(0.5, 0.04, 0.32), base, -0.62, 0.62, 0, 0, 0, 0x3a3a42); // rear rack
          // loaded goods: crate + sack + side bag
          add(box(0.28, 0.24, 0.28), base, -0.7, 0.78, 0, 0, 0, 0x8a6a3f);
          add(new THREE.SphereGeometry(0.15, 6, 5), base, -0.45, 0.78, 0.12, 0, 0, 0x6a7a4a);
          add(box(0.24, 0.2, 0.12), base, -0.6, 0.55, -0.22, 0, 0, 0x9a7a4a);
        } else { // barber: standing barber + seated customer + mirror stand
          add(new THREE.CylinderGeometry(0.13, 0.16, 0.95, 6), base, -0.45, 0.475, 0, 0, 0, 0x4a5a6a);
          add(new THREE.SphereGeometry(0.1, 7, 5), base, -0.45, 1.08, 0, 0, 0, 0xc9a37e);
          add(box(0.2, 0.26, 0.2), base, 0.45, 0.13, 0, 0, 0, 0x5a3a2a);
          add(new THREE.CylinderGeometry(0.12, 0.15, 0.5, 6), base, 0.45, 0.51, 0, 0, 0, 0x6a5a4a);
          add(new THREE.SphereGeometry(0.095, 7, 5), base, 0.45, 0.88, 0, 0, 0, 0xc9a37e);
          add(box(0.04, 0.5, 0.04), base, -0.05, 0.25, -0.35, 0, 0, 0x3a3a42);
          add(box(0.05, 0.5, 0.4), base, -0.05, 0.75, -0.35, 0, 0, 0x8a9aaa); // mirror
          // no colliders: people + furniture are visual only (convention)
        }
        const vh = VH[it.k];
        if (vh) { // vehicles are solid: rotated-footprint world AABB
          const cs = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry));
          const ex = cs * vh[0] + sn * vh[2], ez = sn * vh[0] + cs * vh[2];
          const c = colliders.add([it.x - ex, y0, it.z - ez], [it.x + ex, y0 + vh[1], it.z + ez]);
          if (c) cols.push(c);
        }
      }
      if (parts.length) {
        const merged = mergeGeometries(parts, false);
        for (const p of parts) p.dispose();
        statMesh.geometry.dispose();
        statMesh.geometry = merged; // renderer computes boundingSphere lazily
        geos.push(merged);
      }
    } catch (e) { note((e && e.message) || e); }
  }

  const pr = load(FILE);
  if (pr && typeof pr.then === 'function') pr.then(fill, (e) => note('data: ' + ((e && e.message) || e)));
  else note('load() returned no promise');

  function tick(t) {
    if (!group.parent || !ready) return; // streaming contract: only while loaded
    for (const name of ANAMES) {
      const im = IMS[name], rs = rec[name];
      for (let i = 0; i < rs.length; i++) {
        pose(rs[i], t, name);
        im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
    }
  }

  return { group, cols, draws: 6, geos, tick };
}

// Registration deferred by ONE microtask — same TDZ reasoning as pc10.js:
// the registry's bottom `import './pc17.js';` is hoisted above the registry
// body; the current PC01 (f990958b) registry is TDZ-safe via lazy modStore(),
// but the deferral keeps the module safe on pre-fix registry generations too.
queueMicrotask(() => registerPhoCo({ id: 'PC17', area: AREA, build }));