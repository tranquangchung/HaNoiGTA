// pc10.js — PC10 (WAVE 18): Old Quarter street life (Phố Cổ).
// Beer-street furniture (tables/stools/crates), planters, night crowd,
// street-name plates (atlas text cells), temple/housefront heroes (pillars,
// offering table, incense pots, a-frame board).
// Data: assets/osm/pho_co/PC10.json — 326 items, offline-verified (gen.py +
// verify.py: every item >= 0.32 m of asphalt clearance, out of building rings
// and water, inside the 210 m area).
// Draw budget 6: stool IM, table IM, crate IM, planter IM, crowd IM, one
// merged hero+sign mesh (sign quads UV-map 4 atlas text cells, everything
// else a flat WHITE atlas cell so vertex colours show through unmodified).
// Colliders: the 8 hero structures only — furniture is VISUAL ONLY, matching
// decor.js convention ("no colliders, no physics") so players clip through
// stools/tables exactly like existing street decor.
// Async data: build() must stay synchronous (PC01 registry contract), so the
// five InstancedMeshes are created at capacity and filled when the fetch
// resolves (count = 0 until then). A `parent` check guards unload-before-load.
// Atlas cells are cached module-wide: the player streaming in/out of the area
// rebuilds the module, and re-alloc()ing 5 cells per rebuild would exhaust the
// 64-cell atlas in ~12 round trips.

import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FILE = 'pho_co/PC10.json';
// Same values as gen.py AREA / gen.py CELLS (single source: the generator).
const AREA = { x: -32.5, z: -680.0, r: 210.0 };
const CAP = { stool: 220, table: 72, crate: 28, planter: 110, crowd: 80 };
let cellCache = null; // { plain:[u0,v0,u1,v1], signs:{ text:[...] } } — page-lifetime

const note = (m) => {
  const P = (typeof window !== 'undefined') && window.__phoco;
  if (P && P.errors && P.errors.length < 20) P.errors.push('pc10:' + String(m).slice(0, 110));
};

// One merged, non-indexed part: geometry + transform + flat colour + atlas rect.
// All parts share position/normal/uv/color attributes so mergeGeometries works.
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
  g.fillStyle = '#ffffff'; g.fillRect(cx, cy, cell, cell); // white: map must not tint vertex colours
}

// Street-name plate: deep-blue panel, white border, auto-fitted Vietnamese text.
// Square cell maps onto a ~2.3:1 quad, so text is drawn horizontally squeezed.
function drawSign(g, cell, cx, cy, txt) {
  g.fillStyle = '#12305e'; g.fillRect(cx, cy, cell, cell);
  g.strokeStyle = '#e8e4d8'; g.lineWidth = 12;
  g.strokeRect(cx + 16, cy + 16, cell - 32, cell - 32);
  const words = String(txt || '').split(' ').filter(Boolean);
  let lines = [words.join(' ')];
  if (words.length > 1 && words.join(' ').length > 9) {
    const h = Math.ceil(words.length / 2);
    lines = [words.slice(0, h).join(' '), words.slice(h).join(' ')];
  }
  g.save();
  g.beginPath(); g.rect(cx + 20, cy + 20, cell - 40, cell - 40); g.clip();
  g.translate(cx + cell / 2, cy + cell / 2);
  g.scale(0.5, 1); // undo the quad's horizontal stretch
  g.fillStyle = '#f5f2e6'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fs = lines.length > 1 ? 78 : 96;
  g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif';
  lines.forEach((ln, i) => {
    const y = (i - (lines.length - 1) / 2) * (fs + 14);
    g.fillText(ln, 0, y);
  });
  g.restore();
}

function build(ctx) {
  const { THREE, colliders, groundY, atlas, load } = ctx;
  const group = new THREE.Group();
  group.name = 'pc10-streetlife';
  const mat = atlas.material(); // ONE shared atlas material for all six meshes
  const cols = [], geos = [];
  const gy = (x, z) => (typeof groundY === 'function' ? groundY(x, z) : 0);
  const WHITE = new THREE.Color(0xffffff);

  // Atlas cells (cached across rebuilds; null-safe if the atlas is full)
  if (!cellCache) {
    const plain = atlas.alloc(drawPlain);
    cellCache = {
      plain: plain ? [plain.u0, plain.v0, plain.u1, plain.v1] : null,
      signs: {},
    };
  }
  const P = cellCache.plain;
  const rectOf = (txt) => {
    let s = cellCache.signs[txt];
    if (!s) {
      const c = atlas.alloc((g, cell, cx, cy) => drawSign(g, cell, cx, cy, txt));
      s = c ? [c.u0, c.v0, c.u1, c.v1] : P;
      cellCache.signs[txt] = s;
    }
    return s;
  };

  // -- five instanced kinds (geometry built once per build; white base colours,
  //    per-instance tint via setColorAt where noted) --
  const m4 = new THREE.Matrix4();
  const mkIM = (name, geo, cap) => {
    const im = new THREE.InstancedMesh(geo, mat, cap);
    im.name = 'pc10-' + name;
    im.count = 0;
    im.castShadow = false; im.receiveShadow = false;
    group.add(im); geos.push(geo);
    return im;
  };
  const imStool = mkIM('stool', part(THREE, new THREE.CylinderGeometry(0.17, 0.14, 0.45, 8), null, WHITE, P), CAP.stool);
  const tableParts = [part(THREE, new THREE.BoxGeometry(0.85, 0.05, 0.85), m4.clone().makeTranslation(0, 0.72, 0), WHITE, P)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    tableParts.push(part(THREE, new THREE.BoxGeometry(0.045, 0.7, 0.045),
      m4.clone().makeTranslation(sx * 0.36, 0.35, sz * 0.36), WHITE, P));
  }
  const imTable = mkIM('table', mergeGeometries(tableParts, false), CAP.table);
  const imCrate = mkIM('crate', part(THREE, new THREE.BoxGeometry(0.42, 0.28, 0.3), null, new THREE.Color(0x8a6a3f), P), CAP.crate);
  const potG = part(THREE, new THREE.CylinderGeometry(0.2, 0.15, 0.34, 8), m4.clone().makeTranslation(0, 0.17, 0), new THREE.Color(0xa5552f), P);
  const bushG = part(THREE, new THREE.SphereGeometry(0.26, 8, 6), m4.clone().makeTranslation(0, 0.52, 0), new THREE.Color(0x3f7a34), P);
  const imPlanter = mkIM('planter', mergeGeometries([potG, bushG], false), CAP.planter);
  const bodyG = part(THREE, new THREE.CylinderGeometry(0.13, 0.17, 1.05, 6), m4.clone().makeTranslation(0, 0.525, 0), WHITE, P);
  const headG = part(THREE, new THREE.SphereGeometry(0.105, 7, 5), m4.clone().makeTranslation(0, 1.16, 0), WHITE, P);
  const imCrowd = mkIM('crowd', mergeGeometries([bodyG, headG], false), CAP.crowd);
  const heroMesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); // filled async
  heroMesh.name = 'pc10-heroes';
  heroMesh.castShadow = false; heroMesh.receiveShadow = false;
  group.add(heroMesh);

  // -- async fill: route items into the five IMs + merged hero/sign mesh --
  const TINT = {
    stool: [0xc0392b, 0x2e6da0, 0x2f8f4e, 0xd07a2a],   // plastic stools
    table: [0x3a6ea5, 0x4a7a5e, 0x7a4a3a],             // enamel/steel tables
    crowd: [0x2b3a55, 0x3a3a42, 0x54322e, 0x2e4a3a, 0x4a3a55], // night clothing
  };
  const HERO_BOX = { pillar: [0.24, 2.45], offering: [0.72, 0.85], tpot: [0.32, 0.5], aframe: [0.34, 0.95] };

  function fill(d) {
    if (!group.parent) return; // unloaded before the fetch resolved
    try {
      const items = (d && d.items) || [];
      const B = { stool: [], table: [], crate: [], planter: [], crowd: [] };
      const heroes = [];
      for (const it of items) {
        if (B[it.k]) B[it.k].push(it);
        else if (HERO_BOX[it.k] || it.k === 'sign') heroes.push(it);
        else note('unknown kind ' + it.k);
      }
      const put = (im, list, lift, tints) => {
        const cap = im.instanceMatrix.count;
        const n = Math.min(list.length, cap);
        if (list.length > cap) note('overflow ' + im.name + ' ' + list.length + '>' + cap);
        const c = new THREE.Color();
        for (let i = 0; i < n; i++) {
          const it = list[i];
          m4.makeRotationY(it.ry || 0);
          m4.setPosition(it.x, gy(it.x, it.z) + (lift ? lift(it) : 0), it.z);
          im.setMatrixAt(i, m4);
          if (tints) {
            c.setHex(tints[Math.abs((it.x * 7 + it.z * 13) | 0) % tints.length]);
            im.setColorAt(i, c);
          }
        }
        im.count = n;
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
      };
      put(imStool, B.stool, null, TINT.stool);
      put(imTable, B.table, null, TINT.table);
      put(imCrate, B.crate, (it) => (it.on ? 0.885 : 0.14), null); // on=1: on the table top
      put(imPlanter, B.planter, null, null);
      put(imCrowd, B.crowd, null, TINT.crowd);

      // merged hero + sign mesh (one draw): stacked parts, absolute placement
      const parts = [];
      const colH = new THREE.Color();
      const add = (geo, mm, hex) => parts.push(part(THREE, geo, mm, colH.setHex(hex), P));
      const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
      const putM = (x, y, z, ry) => { m4.makeRotationY(ry || 0); m4.setPosition(x, y, z); return m4.clone(); };
      for (const it of heroes) {
        const y0 = gy(it.x, it.z), ry = it.ry || 0;
        if (it.k === 'pillar') {
          add(box(0.32, 2.3, 0.32), putM(it.x, y0 + 1.15, it.z, ry), 0x948e83);
          add(box(0.44, 0.1, 0.44), putM(it.x, y0 + 2.35, it.z, ry), 0x8a847a);
          add(box(0.42, 0.12, 0.42), putM(it.x, y0 + 0.06, it.z, ry), 0x8a847a);
        } else if (it.k === 'offering') {
          add(box(1.25, 0.72, 0.5), putM(it.x, y0 + 0.36, it.z, ry), 0x7d7a72);
          add(box(1.4, 0.07, 0.62), putM(it.x, y0 + 0.755, it.z, ry), 0x8d8a80);
        } else if (it.k === 'tpot') {
          add(new THREE.CylinderGeometry(0.26, 0.3, 0.4, 10), putM(it.x, y0 + 0.2, it.z, ry), 0x7a6234);
          add(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 10), putM(it.x, y0 + 0.435, it.z, ry), 0x6d5a33);
        } else if (it.k === 'aframe') {
          for (const s of [1, -1]) {
            const mm = putM(it.x, y0 + 0.45, it.z, ry);
            mm.multiply(new THREE.Matrix4().makeRotationX(s * 0.25));
            add(box(0.6, 0.9, 0.05), mm, 0x8a6a3f);
          }
          add(box(0.62, 0.06, 0.06), putM(it.x, y0 + 0.88, it.z, ry), 0x6e5430);
        } else if (it.k === 'sign') {
          const rect = rectOf(it.txt);
          add(box(0.06, 2.3, 0.06), putM(it.x, y0 + 1.15, it.z, ry), 0x2f4f3f);
          const q = new THREE.PlaneGeometry(1.15, 0.5);
          add(q, putM(it.x, y0 + 2.05, it.z, ry), 0xffffff);       // faces the road
          add(q.clone(), putM(it.x, y0 + 2.05, it.z, ry + Math.PI), 0xffffff); // + back face
          q.dispose();
        }
        const hx = HERO_BOX[it.k];
        if (hx) { // solid structures get AABB colliders; plates/crowd/furniture do not
          const c = colliders.add([it.x - hx[0], y0, it.z - hx[0]], [it.x + hx[0], y0 + hx[1], it.z + hx[0]]);
          if (c) cols.push(c);
        }
      }
      if (parts.length) {
        const merged = mergeGeometries(parts, false);
        for (const p of parts) p.dispose();
        heroMesh.geometry.dispose();
        heroMesh.geometry = merged;
        geos.push(merged);
      }
    } catch (e) { note((e && e.message) || e); }
  }

  const pr = load(FILE);
  if (pr && typeof pr.then === 'function') pr.then(fill, (e) => note('data: ' + ((e && e.message) || e)));
  else note('load() returned no promise');

  return { group, cols, draws: 6, geos };
}

// Registration deferred by ONE microtask. The registry's bottom `import
// './pc10.js';` is hoisted, so this body evaluates BEFORE pho_co/index.js's
// own body. The current registry (PC01 f990958b, 2026-12-11) is TDZ-safe via
// the lazy globalThis modStore(), so a direct top-level call would also work;
// the deferral is kept because pre-fix registry generations threw "Cannot
// access 'MODS' before initialization" (PC07 / PC16-gate1 landmine) and
// main.js swallows a failed osm import into a SILENT fallback city. Microtasks
// flush after the module graph evaluates and before main.js's `await import`
// continuation runs buildOsmCity -> initPhoCo, so PC10 is registered in time.
queueMicrotask(() => registerPhoCo({ id: 'PC10', area: AREA, build }));