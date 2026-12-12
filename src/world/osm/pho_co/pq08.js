// pq08.js — PQ08 (WAVE 19 OLD QUARTER ROUND 2): St Joseph cathedral forecourt.
// Lemon-tea street life in the Y09/L09 fenced forecourt: 4 enamel table sets
// (table + aluminium tea urn + 4 plastic stools each) and one wayfinding plate
// post at the gate gap — "Phố Ấu Triệu" plate faces WSW toward the Au Trieu
// junction, "Phố Nhà Chung" plate faces ENE toward Nha Chung.
// Data: assets/osm/pho_co/PQ08.json — 25 items, offline-verified
// (gen_pq08.py + verify_pq08.py: road clearance vs streets.json + graph.json,
// Y09/L09 exclusion radii, mutual spacing, plots, other-module items).
// Church frame: landmarks.js church() F=(-381.0,18.1), ry=2.1031, W=20.9,
// D=65.6; local +z = front (ESE); fence at lz = D/2+26.8 = 59.6.
// Draw budget 6, used 4: stool IM, table IM, urn IM, one merged hero mesh
// (post + 4 sign quads UV-mapping 2 atlas text cells; everything else maps a
// flat WHITE atlas cell so vertex colours show through unmodified).
// The urn IM is NOT tinted: instance tint multiplies the vertex colour, and
// the aluminium urn must stay 0xd9d9d9 while stools/tables take per-set tints.
// Colliders: NONE — furniture and the plate post are VISUAL ONLY (PC10
// precedent: its 'sign' hero has no collider either), so nothing blocks the
// forecourt and nothing can be knocked into the pedestrian corridor.
// Async data: build() stays synchronous (PC01 registry contract); the IMs are
// created at capacity and filled when the fetch resolves (count = 0 until
// then). A `parent` check guards unload-before-load. Atlas cells are cached
// module-wide (streaming in/out must not exhaust the 64-cell atlas).

import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FILE = 'pho_co/PQ08.json';
// Same values as gen_pq08.py AREA (single source: the generator).
const AREA = { x: -340.0, z: -8.0, r: 60.0 };
const CAP = { stool: 20, table: 6, urn: 6 };
let cellCache = null; // { plain:[u0,v0,u1,v1], signs:{ text:[...] } } — page-lifetime

const note = (m) => {
  const P = (typeof window !== 'undefined') && window.__phoco;
  if (P && P.errors && P.errors.length < 20) P.errors.push('pq08:' + String(m).slice(0, 110));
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
  const { THREE, groundY, atlas, load } = ctx;
  const group = new THREE.Group();
  group.name = 'pq08-forecourt';
  const mat = atlas.material(); // ONE shared atlas material for all four meshes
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

  // -- three instanced kinds (geometry built once per build; white base colours,
  //    per-instance tint via setColorAt where noted) --
  const m4 = new THREE.Matrix4();
  const mkIM = (name, geo, cap) => {
    const im = new THREE.InstancedMesh(geo, mat, cap);
    im.name = 'pq08-' + name;
    im.count = 0;
    im.castShadow = false; im.receiveShadow = false;
    group.add(im); geos.push(geo);
    return im;
  };
  // plastic stool: seat + tapered legs as one cylinder silhouette
  const imStool = mkIM('stool', part(THREE, new THREE.CylinderGeometry(0.135, 0.11, 0.30, 8),
    m4.clone().makeTranslation(0, 0.15, 0), WHITE, P), CAP.stool);
  // low enamel table: round top + pedestal + base
  const tableParts = [
    part(THREE, new THREE.CylinderGeometry(0.40, 0.40, 0.04, 12), m4.clone().makeTranslation(0, 0.46, 0), WHITE, P),
    part(THREE, new THREE.CylinderGeometry(0.045, 0.06, 0.44, 8), m4.clone().makeTranslation(0, 0.22, 0), WHITE, P),
    part(THREE, new THREE.CylinderGeometry(0.16, 0.18, 0.03, 10), m4.clone().makeTranslation(0, 0.015, 0), WHITE, P),
  ];
  const imTable = mkIM('table', mergeGeometries(tableParts, false), CAP.table);
  // aluminium tea urn (trà đá/chanh urn): body + lid + knob + 2 cups, UNTINTED
  const urnParts = [
    part(THREE, new THREE.CylinderGeometry(0.095, 0.115, 0.26, 10), m4.clone().makeTranslation(0, 0.13, 0), new THREE.Color(0xd9d9d9), P),
    part(THREE, new THREE.CylinderGeometry(0.12, 0.12, 0.025, 10), m4.clone().makeTranslation(0, 0.2725, 0), new THREE.Color(0xcfcfcf), P),
    part(THREE, new THREE.SphereGeometry(0.022, 6, 5), m4.clone().makeTranslation(0, 0.305, 0), new THREE.Color(0xb8b8b8), P),
  ];
  for (const sx of [-1, 1]) {
    urnParts.push(part(THREE, new THREE.CylinderGeometry(0.028, 0.022, 0.045, 6),
      m4.clone().makeTranslation(sx * 0.21, 0.0225, 0.06), new THREE.Color(0xe8e8e8), P));
  }
  const imUrn = mkIM('urn', mergeGeometries(urnParts, false), CAP.urn);
  const heroMesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); // filled async
  heroMesh.name = 'pq08-hero';
  heroMesh.castShadow = false; heroMesh.receiveShadow = false;
  group.add(heroMesh);

  // -- async fill: route items into the three IMs + merged hero mesh --
  const TINT = {
    stool: [0xc0392b, 0x2e6da0, 0x2f8f4e, 0xd4a017],   // plastic stools
    table: [0x3a6ea5, 0x4a7a5e, 0x7a4a3a],             // enamel/steel tables
  };

  function fill(d) {
    if (!group.parent) return; // unloaded before the fetch resolved
    try {
      const items = (d && d.items) || [];
      const B = { stool: [], table: [], urn: [] };
      const heroes = [];
      for (const it of items) {
        if (B[it.k]) B[it.k].push(it);
        else if (it.k === 'signpost') heroes.push(it);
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
      put(imUrn, B.urn, () => 0.48, null); // rides on the table top (top surface y=0.48)

      // merged hero: one wayfinding post, two double-sided name plates
      const parts = [];
      const colH = new THREE.Color();
      const add = (geo, mm, hex) => parts.push(part(THREE, geo, mm, colH.setHex(hex), P));
      const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
      const putM = (x, y, z, ry) => { m4.makeRotationY(ry || 0); m4.setPosition(x, y, z); return m4.clone(); };
      for (const it of heroes) {
        const y0 = gy(it.x, it.z), ry = it.ry || 0;
        add(box(0.07, 2.5, 0.07), putM(it.x, y0 + 1.25, it.z, ry), 0x2f4f3f);
        // plate A (Phố Ấu Triệu) high, faces WSW; plate B (Phố Nhà Chung) low,
        // faces ENE (ry+PI). Each plate gets a front + back quad (PC10 sign
        // pattern) so the text reads correctly from both sides of the post.
        const rectA = rectOf(it.txtA), rectB = rectOf(it.txtB);
        const addQ = (rect, y, qry) => {
          const q = new THREE.PlaneGeometry(1.15, 0.5);
          parts.push(part(THREE, q, putM(it.x, y0 + y, it.z, qry), colH.setHex(0xffffff), rect));
          q.dispose();
        };
        addQ(rectA, 2.20, ry);
        addQ(rectA, 2.20, ry + Math.PI);
        addQ(rectB, 1.60, ry + Math.PI);
        addQ(rectB, 1.60, ry);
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

  return { group, cols, draws: 4, geos };
}

// Registration deferred by ONE microtask (PC01 registry contract / TDZ note in
// pc10.js): the registry's bottom `import './pq08.js';` is hoisted, so this
// body evaluates before pho_co/index.js's own body; microtasks flush after the
// module graph evaluates and before main.js's buildOsmCity -> initPhoCo.
queueMicrotask(() => registerPhoCo({ id: 'PQ08', area: AREA, build }));