// gd04.js - GD04 (WAVE 66): TA HIEN BEER STREET, photo-measured redo layer.
// Sources: PHIEU DO-I CHIEU (fp7 draft, re-verified by fp4 12/12) from
// 05/01/013/016/026.jpg; geometry anchors decoded from assets/osm/streets.json
// roads[name "Pho Ta Hien"]
// (2 segments: (-35.5,-654)->(-73,-784) cls5 135 m, (-35.5,-654)->(-47.5,-567)
// cls4 88 m); sign anchors = shop POIs of assets/osm/t_-1_-2.json within 30 m;
// exclusion vs existing decor scatter of assets/osm/decor_tiles/-1_-2.json.
// Photo facts used: low plastic stools red/yellow/green/blue filling the kerb
// band and spilling over the sidewalk (05/013/016), low wood tables with
// sippers (05/026), stacked chairs (016/025), beer crates by frontages, green
// menu boards w/ yellow lines + black A-frames + blue lightboxes + yellow 3D
// letter blocks above floor 1 (05), white street-mgmt board "22:00-5:00" and
// green street-name plates at the ends (016). Central walking gap |lat|>=1.15
// kept (GD02 precedent). Blocky figures = at06/GD02 style, stander head ~1.66 m.
// Data: assets/osm/pho_co/GD04.json (gen script gen_gd04.py, seed 660404).
// Draw budget 15, used 6: stool IM, table IM, crate IM, figSit IM, figStand IM,
// one merged sign hero (boards + stripes + poles, vertex colours, no atlas).
// Colliders: NONE (pq08/pc10 precedent - kerb furniture must not block the
// pedestrian gap). frustumCulled=false on every mesh (GP12 toggle-isolation).

import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FILE = 'pho_co/GD04.json';
const AREA = { x: -54.0, z: -675.0, r: 130.0 };
const CAP = { stool: 220, table: 64, crate: 48, figSit: 64, figStand: 64 };
// palettes straight from the phieu (hex measured off the photos)
const PAL = {
  stool: [0xcc2222, 0xffd700, 0x2e8b57, 0x4169e1],   // 05 red/yellow/green/blue
  table: [0x8a5a3a, 0x9c6b42, 0x7a4a2e],             // low wood tables 05/026
  crate: [0x3a7a3a, 0xd4a017, 0x2e6da0],             // beer crates
  fig: [0x2b2b2b, 0x4a3b2b, 0x7a1f1f, 0x1f4e5a, 0xb8860b, 0xd9d9d9, 0x3a5a3a],
};
// sign type -> [board hex, stripe hex, stripe rows]
const SIGN = [
  [0x1b5e20, 0xffd700, 3], // 0 green menu board, yellow price lines (05)
  [0x1a1a1a, 0xf5f2e6, 3], // 1 black A-frame menu (026)
  [0x1565c0, 0xffffff, 2], // 2 blue lightbox w/ white lines (05)
  [0xffd700, 0x1a1a1a, 0], // 3 yellow 3D letter block (05)
  [0xf5f2e6, 0x1a1a1a, 4], // 4 white street-mgmt board, black lines (016)
  [0x14432e, 0xffd700, 2], // 5 green street-name plate, yellow line (016)
];

let MAT = null;
const note = (m) => {
  const P = (typeof window !== 'undefined') && window.__phoco;
  if (P && P.errors && P.errors.length < 20) P.errors.push('gd04:' + String(m).slice(0, 110));
};

// One merged, non-indexed part: geometry + transform + flat vertex colour.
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
  if (!MAT) MAT = new THREE.MeshLambertMaterial({ vertexColors: true }); // gp03 precedent
  const group = new THREE.Group();
  group.name = 'gd04-tahien';
  const geos = [];
  const gy = (x, z) => (typeof groundY === 'function' ? groundY(x, z) : 0);
  const m4 = new THREE.Matrix4();
  const WHITE = new THREE.Color(0xffffff);

  const mkIM = (name, geo, cap) => {
    const im = new THREE.InstancedMesh(geo, MAT, cap);
    im.name = 'gd04-' + name;
    im.count = 0;
    im.castShadow = false; im.receiveShadow = false;
    im.frustumCulled = false;
    group.add(im); geos.push(geo);
    return im;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // low plastic stool (05/013): seat cylinder ~0.30 m
  const stoolGeo = part(THREE, new THREE.CylinderGeometry(0.135, 0.11, 0.30, 8),
    m4.clone().makeTranslation(0, 0.15, 0), WHITE);
  // low wood table (05/026): slab + 4 legs
  const imTable = mkIM('table', mergeGeometries([
    part(THREE, box(0.62, 0.05, 0.62), m4.clone().makeTranslation(0, 0.40, 0), WHITE),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) =>
      part(THREE, box(0.045, 0.38, 0.045),
        m4.clone().makeTranslation(sx * 0.26, 0.19, sz * 0.26), WHITE)),
  ], false), CAP.table);
  // beer crate (frontage stacks)
  const crateGeo = part(THREE, box(0.40, 0.28, 0.30),
    m4.clone().makeTranslation(0, 0.14, 0), WHITE);
  // blocky stander: legs + torso + head, top ~1.66 m (GD02 y<=2.1 rule kept)
  const standGeo = mergeGeometries([
    part(THREE, box(0.30, 0.85, 0.18), m4.clone().makeTranslation(0, 0.425, 0), WHITE),
    part(THREE, box(0.34, 0.57, 0.20), m4.clone().makeTranslation(0, 1.135, 0), WHITE),
    part(THREE, new THREE.SphereGeometry(0.115, 8, 6), m4.clone().makeTranslation(0, 1.53, 0), WHITE),
  ], false);
  // blocky sitter on a 0.30 m stool: shins + thighs + torso + head
  const sitGeo = mergeGeometries([
    part(THREE, box(0.13, 0.40, 0.13), m4.clone().makeTranslation(-0.09, 0.20, 0.30), WHITE),
    part(THREE, box(0.13, 0.40, 0.13), m4.clone().makeTranslation(0.09, 0.20, 0.30), WHITE),
    part(THREE, box(0.30, 0.14, 0.42), m4.clone().makeTranslation(0, 0.44, 0.14), WHITE),
    part(THREE, box(0.32, 0.50, 0.18), m4.clone().makeTranslation(0, 0.76, 0), WHITE),
    part(THREE, new THREE.SphereGeometry(0.11, 8, 6), m4.clone().makeTranslation(0, 1.12, 0), WHITE),
  ], false);

  const imStool = mkIM('stool', stoolGeo, CAP.stool);
  const imCrate = mkIM('crate', crateGeo, CAP.crate);
  const imSit = mkIM('figSit', sitGeo, CAP.figSit);
  const imStand = mkIM('figStand', standGeo, CAP.figStand);
  const heroMesh = new THREE.Mesh(new THREE.BufferGeometry(), MAT);
  heroMesh.name = 'gd04-signs';
  heroMesh.castShadow = false; heroMesh.receiveShadow = false;
  heroMesh.frustumCulled = false;
  group.add(heroMesh);

  function put(im, list, lift, pal, stackStep) {
    const cap = im.instanceMatrix.count;
    let n = 0;
    const c = new THREE.Color();
    for (const it of list) {
      const stack = stackStep ? (it[4] || 1) : 1;
      for (let k = 0; k < stack && n < cap; k++) {
        m4.makeRotationY(it[2] || 0);
        m4.setPosition(it[0], gy(it[0], it[1]) + (lift || 0) + k * (stackStep || 0), it[1]);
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
      const nS = put(imStool, d.stools || [], 0, PAL.stool, 0.27);
      const nT = put(imTable, d.tables || [], 0, PAL.table, 0);
      const nC = put(imCrate, d.crates || [], 0, PAL.crate, 0.29);
      const nSi = put(imSit, d.figSit || [], 0, PAL.fig, 0);
      const nSt = put(imStand, d.figStand || [], 0, PAL.fig, 0);

      // merged sign hero: board + stripe rows (+ pole for plates type 4/5)
      const parts = [];
      const colH = new THREE.Color();
      const putM = (x, y, z, ry) => { m4.makeRotationY(ry || 0); m4.setPosition(x, y, z); return m4.clone(); };
      for (const s of (d.signs || [])) {
        const [x, y, z, yaw, w, h, ty] = s;
        const [bh, sh, rows] = SIGN[ty] || SIGN[0];
        const y0 = gy(x, z);
        parts.push(part(THREE, box(w, h, 0.06), putM(x, y0 + y, z, yaw), colH.setHex(bh)));
        for (let r = 0; r < rows; r++) {
          const oy = h / 2 - (r + 0.7) * (h / (rows + 0.4));
          parts.push(part(THREE, box(w * 0.78, Math.min(0.09, h * 0.12), 0.03),
            putM(x + Math.sin(yaw) * 0.045, y0 + y + oy, z + Math.cos(yaw) * 0.045, yaw),
            colH.setHex(sh)));
        }
        if (ty >= 4) { // plate posts down to the ground
          parts.push(part(THREE, new THREE.CylinderGeometry(0.045, 0.05, y, 6),
            putM(x, y0 + y / 2, z, yaw), colH.setHex(0x3a3a3a)));
        }
      }
      if (parts.length) {
        const merged = mergeGeometries(parts, false);
        for (const p of parts) p.dispose();
        heroMesh.geometry.dispose();
        heroMesh.geometry = merged;
        geos.push(merged);
      }
      const P = (typeof window !== 'undefined') && (window.__gd04 = {
        stool: nS, table: nT, crate: nC, figSit: nSi, figStand: nSt,
        signs: (d.signs || []).length, draws: 6,
      });
      void P;
    } catch (e) { note((e && e.message) || e); }
  }

  const pr = load(FILE);
  if (pr && typeof pr.then === 'function') pr.then(fill, (e) => note('data: ' + ((e && e.message) || e)));
  else note('load() returned no promise');

  return { group, cols: [], draws: 6, geos };
}

// Registration deferred by ONE microtask (PC01 registry contract, pq08 note).
queueMicrotask(() => registerPhoCo({ id: 'GD04', area: AREA, build }));