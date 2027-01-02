// hinh_m38.js — ch8m38 "Rồng rắn lên mây": the LOOK of the kindergarten yard, split out of
// tro_rongran.js so the rules file stays about rules. Everything is built in YARD-LOCAL space
// (x = u screen-right, z = c towards the camera, y up); tro_rongran places the returned group
// on the lake shore with one rotation. No lights: sunny morning is baked into colours.
// Geometries and canvas textures are cached at module level and shared across replays, so
// end() only drops the per-run meshes (the silk tail) and enter/exit cycles do not grow GPU.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createMuon } from './muon_xe.js';

// ---------------------------------------------------------------- canvas textures
const TEX = {};
function makeTex(K, key, w, h, draw) {
  if (TEX[key]) return TEX[key];
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new K.THREE.CanvasTexture(cv);
  t.colorSpace = K.THREE.SRGBColorSpace; t.anisotropy = 4;
  TEX[key] = t; return t;
}
const rnd = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

// yard floor: painted concrete tiles with flower mosaics and a hopscotch strip
export function groundTex(K) {
  return makeTex(K, 'ground', 1024, 1024, (c, W, H) => {
    const r = rnd(7);
    c.fillStyle = '#cbb491'; c.fillRect(0, 0, W, H);
    const n = 10, s = W / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      c.fillStyle = ['#d3bd9a', '#c9b28c', '#dbc7a4', '#c4ac86'][(i * 5 + j * 3) % 4];
      c.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
      if (r() < 0.17) {   // flower mosaic tile
        const x = i * s + s / 2, y = j * s + s / 2, cols = ['#e0567a', '#f2c53d', '#4fa3e8', '#66c26a'];
        for (let p = 0; p < 6; p++) {
          const a = p / 6 * 6.283;
          c.fillStyle = cols[p % 4];
          c.beginPath(); c.ellipse(x + Math.cos(a) * s * 0.26, y + Math.sin(a) * s * 0.26, s * 0.15, s * 0.10, a, 0, 7); c.fill();
        }
        c.fillStyle = '#f6ecd2'; c.beginPath(); c.arc(x, y, s * 0.10, 0, 7); c.fill();
      }
    }
    c.strokeStyle = 'rgba(122,100,72,0.5)'; c.lineWidth = 3;
    for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, H); c.stroke(); c.beginPath(); c.moveTo(0, i * s); c.lineTo(W, i * s); c.stroke(); }
    // hopscotch strip
    c.strokeStyle = 'rgba(240,240,235,0.85)'; c.lineWidth = 5;
    for (let i = 0; i < 5; i++) { c.strokeRect(W * 0.62, H * 0.14 + i * s * 0.62, s * 0.8, s * 0.62); }
    // painted border band
    c.strokeStyle = '#e8e2d2'; c.lineWidth = 14; c.strokeRect(10, 10, W - 20, H - 20);
    for (let i = 0; i < 26; i++) {
      c.fillStyle = ['rgba(224,86,122,0.5)', 'rgba(242,197,61,0.5)', 'rgba(79,163,232,0.5)'][i % 3];
      const t = i / 26 * (W - 40) + 20;
      c.beginPath(); c.moveTo(t, 22); c.lineTo(t + 14, 22); c.lineTo(t + 7, 40); c.fill();
    }
    // painted centre circle — the class gathers here for roll-call
    c.strokeStyle = 'rgba(246,236,210,0.75)'; c.lineWidth = 10;
    c.beginPath(); c.arc(W * 0.42, H * 0.55, s * 1.5, 0, 7); c.stroke();
    c.strokeStyle = 'rgba(224,86,122,0.5)'; c.lineWidth = 6;
    c.beginPath(); c.arc(W * 0.42, H * 0.55, s * 1.1, 0, 7); c.stroke();
    for (let i = 0; i < 26; i++) {   // scattered paint dots so the empty middle is not blank
      c.fillStyle = ['rgba(224,86,122,0.35)', 'rgba(79,163,232,0.35)', 'rgba(242,197,61,0.4)'][i % 3];
      c.beginPath(); c.arc(r() * W, r() * H, 4 + r() * 7, 0, 7); c.fill();
    }
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(140,116,86,0.16)'; c.beginPath(); c.ellipse(r() * W, r() * H, 8 + r() * 30, 6 + r() * 20, 0, 0, 7); c.fill(); }
  });
}

// kindergarten facade: yellow wall, green shutters, windows full of painted pictures
export function classTex(K) {
  return makeTex(K, 'class', 1024, 512, (c, W, H) => {
    const r = rnd(23);
    c.fillStyle = '#f4d872'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(230,196,96,0.25)'; c.beginPath(); c.ellipse(r() * W, r() * H, 12 + r() * 40, 8 + r() * 24, 0, 0, 7); c.fill(); }
    c.fillStyle = '#e8b046'; c.fillRect(0, H - 60, W, 60);            // wainscot
    c.fillStyle = '#d8433b'; c.fillRect(0, 0, W, 26);                 // roof trim
    const pic = (x, y, w, h, kind) => {                                // painted picture pane
      c.fillStyle = '#fdf6e3'; c.fillRect(x, y, w, h);
      c.strokeStyle = '#2e6b4f'; c.lineWidth = 8; c.strokeRect(x, y, w, h);
      c.lineWidth = 6;
      if (kind === 0) {                                               // sun over house
        c.fillStyle = '#f2c53d'; c.beginPath(); c.arc(x + w * 0.25, y + h * 0.28, w * 0.11, 0, 7); c.fill();
        c.strokeStyle = '#d8433b'; c.strokeRect(x + w * 0.4, y + h * 0.45, w * 0.35, h * 0.35);
        c.beginPath(); c.moveTo(x + w * 0.35, y + h * 0.45); c.lineTo(x + w * 0.575, y + h * 0.22); c.lineTo(x + w * 0.8, y + h * 0.45); c.stroke();
      } else if (kind === 1) {                                        // tree + flowers
        c.strokeStyle = '#8a5a30'; c.beginPath(); c.moveTo(x + w * 0.5, y + h * 0.8); c.lineTo(x + w * 0.5, y + h * 0.45); c.stroke();
        c.fillStyle = '#66c26a'; c.beginPath(); c.arc(x + w * 0.5, y + h * 0.36, w * 0.18, 0, 7); c.fill();
        for (let p = 0; p < 4; p++) { c.fillStyle = ['#e0567a', '#4fa3e8', '#f2c53d', '#c77dff'][p]; c.beginPath(); c.arc(x + w * (0.2 + p * 0.2), y + h * 0.82, w * 0.05, 0, 7); c.fill(); }
      } else if (kind === 2) {                                        // smiling sun face
        c.fillStyle = '#f2c53d'; c.beginPath(); c.arc(x + w * 0.5, y + h * 0.5, w * 0.26, 0, 7); c.fill();
        c.strokeStyle = '#7a5a20'; c.beginPath(); c.arc(x + w * 0.5, y + h * 0.52, w * 0.13, 0.3, 2.84); c.stroke();
        c.fillStyle = '#7a5a20'; c.beginPath(); c.arc(x + w * 0.42, y + h * 0.44, w * 0.03, 0, 7); c.fill(); c.beginPath(); c.arc(x + w * 0.58, y + h * 0.44, w * 0.03, 0, 7); c.fill();
      } else {                                                        // boat on waves
        c.strokeStyle = '#4fa3e8'; for (let wv = 0; wv < 3; wv++) { c.beginPath(); c.moveTo(x + w * 0.1, y + h * (0.62 + wv * 0.1)); c.quadraticCurveTo(x + w * 0.3, y + h * (0.56 + wv * 0.1), x + w * 0.5, y + h * (0.62 + wv * 0.1)); c.quadraticCurveTo(x + w * 0.7, y + h * (0.68 + wv * 0.1), x + w * 0.9, y + h * (0.62 + wv * 0.1)); c.stroke(); }
        c.fillStyle = '#d8433b'; c.beginPath(); c.moveTo(x + w * 0.32, y + h * 0.5); c.lineTo(x + w * 0.68, y + h * 0.5); c.lineTo(x + w * 0.58, y + h * 0.62); c.lineTo(x + w * 0.42, y + h * 0.62); c.fill();
      }
    };
    for (let i = 0; i < 4; i++) pic(40 + i * 250, 90, 190, 150, i % 4);
    // centre double door
    c.fillStyle = '#2e6b4f'; c.fillRect(W / 2 - 70, H - 250, 140, 250);
    c.fillStyle = '#fdf6e3'; c.fillRect(W / 2 - 52, H - 232, 46, 90); c.fillRect(W / 2 + 6, H - 232, 46, 90);
    c.fillStyle = '#f2c53d'; c.beginPath(); c.arc(W / 2 - 12, H - 120, 6, 0, 7); c.fill(); c.beginPath(); c.arc(W / 2 + 12, H - 120, 6, 0, 7); c.fill();
  });
}

// gate board: MẦM NON HOA SEN
export function signTex(K) {
  return makeTex(K, 'sign', 1024, 256, (c, W, H) => {
    const r = rnd(11);
    c.fillStyle = '#d8433b'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#f6ecd2'; c.lineWidth = 10; c.strokeRect(12, 12, W - 24, H - 24);
    c.fillStyle = '#ffe9a8'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 92px sans-serif'; c.fillText('MẦM NON HOA SEN', W / 2, H / 2 - 18, W - 80);
    c.font = 'bold 44px sans-serif'; c.fillStyle = '#f6ecd2';
    for (let i = 0; i < 5; i++) {   // little lotus dots
      c.beginPath(); c.arc(W / 2 - 160 + i * 80, H - 52, 12, 0, 7); c.fill();
    }
    for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(120,40,30,0.22)'; c.beginPath(); c.ellipse(r() * W, r() * H, 5 + r() * 18, 4 + r() * 9, 0, 0, 7); c.fill(); }
  });
}

// soft round shadow blob
export function blobTex(K) {
  return makeTex(K, 'blob', 128, 128, (c, W) => {
    const g = c.createRadialGradient(W / 2, W / 2, 4, W / 2, W / 2, W / 2);
    g.addColorStop(0, 'rgba(24,18,12,0.62)'); g.addColorStop(0.6, 'rgba(24,18,12,0.36)'); g.addColorStop(1, 'rgba(24,18,12,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, W);
  });
}

// ---------------------------------------------------------------- merged vertex-coloured parts
const MAT = {};
export function vcMat(K) {
  if (!MAT.vc) MAT.vc = new K.THREE.MeshLambertMaterial({ vertexColors: true });
  return MAT.vc;
}
function batch(K) {
  const col = new K.THREE.Color(), out = { lit: [] };
  out.add = (g, hex) => {
    if (!g.attributes.color) {
      const n = g.attributes.position.count, c = new Float32Array(n * 3);
      col.setHex(hex);
      for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
      g.setAttribute('color', new K.THREE.BufferAttribute(c, 3));
    }
    out.lit.push(g); return out;
  };
  out.merge = (list) => {
    const gs = out.lit; if (!gs.length) return list;
    const g = gs.length === 1 ? gs[0] : mergeGeometries(gs, false);
    if (gs.length > 1) for (const q of gs) q.dispose();
    list.push(new K.THREE.Mesh(g, vcMat(K)));
    return list;
  };
  return out;
}
function put(bt, g, x, y, z, hex, opt) {
  const o = opt || {};
  if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz);
  if (o.s) g.scale(o.s[0], o.s[1], o.s[2]);
  g.translate(x, y, z);
  return bt.add(g, hex);
}
const B = (K, w, h, d) => new K.THREE.BoxGeometry(w, h, d);
const CY = (K, rt, rb, h, s) => new K.THREE.CylinderGeometry(rt, rb, h, s || 10);
const SP = (K, r, a, b) => new K.THREE.SphereGeometry(r, a || 10, b || 8);

// ---------------------------------------------------------------- the yard group
const GEO = {};   // module-cached merged geometries, reused by every replay
function cached(key, build) { if (!GEO[key]) GEO[key] = build(); return GEO[key]; }
const PENCIL = [0xe0685c, 0xe89a5a, 0xe8c95e, 0x74b57e, 0x6ba3d4, 0x9a86cf];   // soft pencil pastels

// fence with a gate gap at u=0 on the far side (c = -half): pencil-colour pickets
function fenceGeo(K, half) {
  return cached('fence', () => {
    const bt = batch(K);
    const e = half - 0.15;
    let i = 0;
    const run = (u, c) => {
      put(bt, B(K, 0.16, 0.95, 0.16), u, 0.48, c, PENCIL[i % 6]);
      put(bt, CY(K, 0, 0.11, 0.16, 4), u, 1.02, c, PENCIL[i % 6], { ry: 0.785 });
      i++;
    };
    // two long sides (c = ±e); the far side leaves the gate gap |u| < 1.5
    for (let u = -e + 0.4; u <= e - 0.4; u += 0.62) {
      if (Math.abs(u) > 1.5) run(u, -e);
      run(u, e);
    }
    // two short sides (u = ±e)
    for (let c = -e + 0.4; c <= e - 0.4; c += 0.62) { run(-e, c); run(e, c); }
    // rails, cream paint
    for (const sgn of [-1, 1]) {
      put(bt, B(K, half * 2 - 3.0, 0.09, 0.07), 0, 0.34, sgn * e, 0xf6ecd2);
      put(bt, B(K, half * 2 - 3.0, 0.09, 0.07), 0, 0.74, sgn * e, 0xf6ecd2);
      put(bt, B(K, 0.07, 0.09, half * 2), sgn * e, 0.34, 0, 0xf6ecd2);
      put(bt, B(K, 0.07, 0.09, half * 2), sgn * e, 0.74, 0, 0xf6ecd2);
    }
    // gate posts + lintel on the far side
    for (const s of [-1, 1]) put(bt, B(K, 0.26, 1.7, 0.26), s * 1.55, 0.85, -e, 0xd8433b);
    put(bt, B(K, 3.6, 0.22, 0.3), 0, 1.78, -e, 0xd8433b);
    put(bt, B(K, 3.9, 0.1, 0.42), 0, 1.94, -e, 0xf6ecd2);
    return bt.merge([])[0].geometry;
  });
}

// painted wooden bench (obstacle look-alike), centred at origin facing +z
function benchGeo(K) {
  return cached('bench', () => {
    const bt = batch(K);
    for (let i = 0; i < 3; i++) put(bt, B(K, 1.9, 0.07, 0.16), 0, 0.46, -0.2 + i * 0.2, i & 1 ? 0xe8b046 : 0xd9a03c);
    for (const lx of [-0.78, 0.78]) {
      put(bt, B(K, 0.12, 0.46, 0.5), lx, 0.23, 0, 0x3f8fd2);
      put(bt, B(K, 0.1, 0.62, 0.1), lx, 0.72, -0.26, 0x3f8fd2);
    }
    for (let i = 0; i < 2; i++) put(bt, B(K, 1.9, 0.14, 0.06), 0, 0.78 + i * 0.2, -0.28, 0xe8b046);
    put(bt, B(K, 1.9, 0.1, 0.1), 0, 1.06, -0.28, 0xd8433b);
    return bt.merge([])[0].geometry;
  });
}

// ---------------------------------------------------------------- kho props (muon_xe)
// Everything the model kho has comes from there; baked/instanced geometries are cached at
// module level so replays reuse them and end() only drops per-run meshes.
const BAKED = new Map();   // name|rotY -> {geo, mat}
const INSC = new Map();    // key -> instanced group
// The kho GLBs ship webp textures and three's GLTFLoader cannot decode
// EXT_texture_webp: m.map comes back null and bake() would paint every part
// white. Pull the webp images straight out of the GLB (Chrome decodes webp)
// and hand them to the shared materials before bake/inst; if that ever fails,
// paint flat colours per material name so props never read as white clay.
const GLBT = new Map();   // name -> Promise{material name -> texture}
function glbTextures(K, name) {
  if (GLBT.has(name)) return GLBT.get(name);
  const p = (async () => {
    const T = K.THREE, out = {};
    const buf = await (await fetch('assets/muon/' + name + '.glb')).arrayBuffer();
    const L = new DataView(buf).getUint32(12, true), bin = 28 + L;   // binary chunk data offset
    const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, L)));
    for (let i = 0; i < (j.images || []).length; i++) {
      const im = j.images[i], bv = j.bufferViews[im.bufferView] || {}, off = bv.byteOffset || 0;
      const bl = new Blob([buf.slice(bin + off, bin + off + bv.byteLength)], { type: im.mimeType || 'image/webp' });
      const tx = new T.Texture(await createImageBitmap(bl));
      tx.colorSpace = T.SRGBColorSpace; tx.needsUpdate = true;
      out['i' + i] = tx;
    }
    for (const m of j.materials || []) {
      const t = m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorTexture;
      if (t && out['i' + t.index]) out[m.name] = out['i' + t.index];
    }
    return out;
  })();
  GLBT.set(name, p);
  return p;
}
const PAINT = [[/yellow/i, 0xf2c53d], [/red/i, 0xd8433b], [/blue/i, 0x4fa3e8], [/green/i, 0x66c26a],
  [/black/i, 0x3a3f45], [/metal|gray|grey/i, 0x9aa4ad], [/plate|sand|wood/i, 0xd9c08a]];
function paint(K, src, map) {
  let n = 0;
  src.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m.userData.m38) continue;
      m.userData.m38 = true;
      const t = map && map[m.name];
      if (t) { m.map = t; m.color.setHex(0xffffff); }
      else { const h = PAINT.find((p) => p[0].test(m.name)); m.color.setHex(h ? h[1] : [0xf2c53d, 0x4fa3e8, 0xd8433b, 0x66c26a][n++ % 4]); }
      m.needsUpdate = true;
    }
  });
}
// muon's fetch queue is FIFO behind the world models: one timed-out world name
// (swan) burns 60 s of retries, longer than this mission lasts, so its get()
// callbacks never arrive in time. Parse the kho GLBs with our own loader and
// keep muon.bake only for the shared atlas merge.
const LOCAL = new Map();   // name -> Promise<scene root>
function localLoad(K, name) {
  if (!LOCAL.has(name)) LOCAL.set(name, new GLTFLoader().loadAsync('assets/muon/' + name + '.glb').then((x) => x.scene));
  return LOCAL.get(name);
}
function plant(K, muon, g, name, u, c, rotY) {
  const T = K.THREE, key = name + '|' + (rotY || 0);
  const place = (geo, mat) => { const m = new T.Mesh(geo, mat); m.position.set(u, 0, c); g.add(m); };
  if (BAKED.has(key)) { const b = BAKED.get(key); place(b.geo, b.mat); return; }
  Promise.all([localLoad(K, name), glbTextures(K, name).catch(() => ({}))]).then(([src, map]) => {
    paint(K, src, map);
    const m = muon.bake(src, rotY || 0);
    if (!m) { g.add(src); return; }        // atlas full: raw clone keeps its colours
    const bb = new T.Box3().setFromObject(m);
    m.geometry.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
    BAKED.set(key, { geo: m.geometry, mat: m.material });
    place(m.geometry, m.material);
  }, () => {});
}
function insts(K, muon, g, key, name, count, place) {
  if (INSC.has(key)) { g.add(INSC.get(key)); return; }
  Promise.all([localLoad(K, name), glbTextures(K, name).catch(() => ({}))]).then(([src, map]) => {
    paint(K, src, map);
    const T = K.THREE, baked = muon.bake(src, 0);
    let s;
    if (baked) {
      const im = new T.InstancedMesh(baked.geometry, baked.material, count);
      im.frustumCulled = false;
      const group = new T.Group(); group.add(im);
      const h = new T.Matrix4().makeScale(0, 0, 0);
      for (let i = 0; i < count; i++) im.setMatrixAt(i, h);
      s = { group, set: (i, m4) => im.setMatrixAt(i, m4), flush: () => { im.instanceMatrix.needsUpdate = true; } };
    } else {                                 // atlas full: plain clones, still coloured
      const group = new T.Group(), cls = [];
      for (let i = 0; i < count; i++) { const cl = src.clone(true); cls.push(cl); group.add(cl); }
      s = { group, set: (i, m4) => { cls[i].position.setFromMatrixPosition(m4); cls[i].quaternion.setFromRotationMatrix(m4); }, flush: () => {} };
    }
    place(s); s.flush();
    INSC.set(key, s.group); g.add(s.group);
  }, () => {});
}
const mtx = (K, u, y, c, ry) => new K.THREE.Matrix4().compose(
  new K.THREE.Vector3(u, y, c),
  new K.THREE.Quaternion().setFromEuler(new K.THREE.Euler(0, ry || 0, 0)),
  new K.THREE.Vector3(1, 1, 1));

// ---------------------------------------------------------------- canvas: outer ground, pennants, flag
// mottled grass + worn dirt so the area outside the fence never reads as flat paint
function outerTex(K) {
  const t = makeTex(K, 'outer', 512, 512, (c, W, H) => {
    const r = rnd(41);
    // dry-season yard: warm yellowed grass, not neon green
    c.fillStyle = '#a9a05c'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = ['rgba(150,140,74,0.5)', 'rgba(186,170,102,0.45)', 'rgba(198,166,100,0.30)', 'rgba(132,126,66,0.4)'][i % 4];
      c.beginPath(); c.ellipse(r() * W, r() * H, 10 + r() * 46, 8 + r() * 30, r() * 3, 0, 7); c.fill();
    }
    for (let i = 0; i < 44; i++) {   // worn dirt paths and dust patches
      c.fillStyle = 'rgba(188,152,102,' + (0.22 + r() * 0.2) + ')';
      c.beginPath(); c.ellipse(r() * W, r() * H, 14 + r() * 40, 10 + r() * 26, 0, 0, 7); c.fill();
    }
    for (let i = 0; i < 90; i++) {   // dry straw specks
      c.fillStyle = 'rgba(222,196,128,0.35)';
      c.beginPath(); c.ellipse(r() * W, r() * H, 3 + r() * 9, 1.5 + r() * 3, r() * 3, 0, 7); c.fill();
    }
  });
  t.wrapS = t.wrapT = K.THREE.RepeatWrapping; t.repeat.set(6, 6);
  return t;
}
function pennantTex(K) {
  return makeTex(K, 'penn', 512, 128, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    c.strokeStyle = '#f6ecd2'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(0, 10); c.lineTo(W, 10); c.stroke();
    const cols = ['#e0567a', '#f2c53d', '#4fa3e8', '#66c26a', '#c77dff', '#ff8c42'];
    for (let i = 0; i < 16; i++) {
      c.fillStyle = cols[i % 6];
      c.beginPath(); c.moveTo(i * 32 + 4, 10); c.lineTo(i * 32 + 30, 10); c.lineTo(i * 32 + 17, 96); c.closePath(); c.fill();
    }
  });
}
function flagTex(K) {
  return makeTex(K, 'flag', 256, 160, (c, W, H) => {
    c.fillStyle = '#da251d'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffde00';
    const cx = W / 2, cy = H / 2, R = 54, r2 = 22;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r2 : R;
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      if (i) c.lineTo(x, y); else c.moveTo(x, y);
    }
    c.closePath(); c.fill();
  });
}

// little kid face: bead eyes, big smile, rosy cheeks on a transparent plane
function kidFaceTex(K) {
  return makeTex(K, 'kidface', 128, 128, (c, W) => {
    c.clearRect(0, 0, W, W);
    c.fillStyle = '#2a1c10';
    c.beginPath(); c.arc(44, 48, 7, 0, 7); c.fill();
    c.beginPath(); c.arc(84, 48, 7, 0, 7); c.fill();
    c.strokeStyle = '#2a1c10'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.arc(64, 62, 22, 0.35, Math.PI - 0.35); c.stroke();
    c.fillStyle = 'rgba(240,120,110,0.55)';
    c.beginPath(); c.arc(32, 72, 8, 0, 7); c.fill();
    c.beginPath(); c.arc(96, 72, 8, 0, 7); c.fill();
  });
}
// nón lá + ba lô + smiley face for the three kids on the stools (shared geo/mat)
function kidGear(K) {
  const T = K.THREE;
  return cached('kidgear', () => ({
    hat: new T.ConeGeometry(0.2, 0.12, 10),
    bag: new T.BoxGeometry(0.17, 0.2, 0.1),
    face: new T.PlaneGeometry(0.17, 0.17),
    hatM: new T.MeshLambertMaterial({ color: 0xc8a860 }),
    bagM: new T.MeshLambertMaterial({ color: 0xd8433b }),
    faceM: new T.MeshBasicMaterial({ map: kidFaceTex(K), transparent: true }),
  }));
}

// flag garland: two sagging pennant spans from the gate posts to the fence corners
function garlandGeo(K, half) {
  return cached('gar' + half, () => {
    const T = K.THREE, pos = [], uv = [], idx = [];
    const span = (x0, y0, x1, y1, sag) => {
      const N = 20, base = pos.length / 3;
      for (let i = 0; i <= N; i++) {
        const s = i / N, dip = Math.sin(Math.PI * s) * sag;
        const x = x0 + (x1 - x0) * s, y = y0 + (y1 - y0) * s - dip;
        pos.push(x, y, -half + 0.15, x, y - 0.55, -half + 0.15);
        uv.push(s, 1, s, 0);
        if (i < N) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
    };
    const e = half - 0.15;
    span(-1.55, 1.94, -e + 0.3, 1.05, 0.42);
    span(1.55, 1.94, e - 0.3, 1.05, 0.42);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

// ---------------------------------------------------------------- the whole yard, one call
// Returns { g, update(t) }: g is yard-local, update sways the balloons and the flag.
// packed earth: warm dry dirt with pebbles and dust, tiled in metres (UV = shape xy)
function earthTex(K) {
  const t = makeTex(K, 'earth', 512, 512, (c, W, H) => {
    const r = rnd(53);
    c.fillStyle = '#9a7a52'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { c.fillStyle = r() < 0.5 ? 'rgba(110,84,52,0.35)' : 'rgba(184,152,104,0.3)'; c.beginPath(); c.ellipse(r() * W, r() * H, 10 + r() * 34, 6 + r() * 20, r() * 3, 0, 7); c.fill(); }
    for (let i = 0; i < 160; i++) { c.fillStyle = 'rgba(' + (96 + (r() * 60 | 0)) + ',' + (74 + (r() * 40 | 0)) + ',48,0.55)'; c.beginPath(); c.arc(r() * W, r() * H, 1.5 + r() * 3.5, 0, 7); c.fill(); }
    for (let i = 0; i < 20; i++) { c.fillStyle = 'rgba(70,52,34,0.25)'; c.fillRect(r() * W, r() * H, 20 + r() * 40, 2); }
  });
  t.wrapS = t.wrapT = K.THREE.RepeatWrapping; return t;
}
// brick path: terracotta bricks in pale mortar, tiled along its length
function brickPathTex(K) {
  return makeTex(K, 'brickpath', 256, 256, (c, W, H) => {
    const r = rnd(19);
    c.fillStyle = '#b9ab90'; c.fillRect(0, 0, W, H);
    for (let row = 0; row < 8; row++) for (let i = -1; i < 4; i++) {
      const x = i * 64 + (row % 2) * 32, y = row * 32;
      c.fillStyle = ['#b5603e', '#a85436', '#c06c44', '#9c4c30'][(i * 3 + row) % 4];
      c.fillRect(x + 2, y + 2, 60, 28);
      c.fillStyle = 'rgba(60,30,20,0.18)'; c.fillRect(x + 2, y + 24, 60, 6);
    }
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(70,40,24,0.12)'; c.beginPath(); c.arc(r() * W, r() * H, 2 + r() * 4, 0, 7); c.fill(); }
  });
}
// low school house: cream walls, red tile roof, door and window
function houseB(K, bt, u, c, w, d) {
  put(bt, B(K, w, 2.4, d), u, 1.2, c, 0xf2e6c8);
  put(bt, B(K, w + 0.5, 0.26, d + 0.5), u, 2.55, c, 0xc8553d);
  put(bt, B(K, 0.9, 1.7, 0.06), u, 0.85, c + d / 2 + 0.02, 0x6b4a2e);
  put(bt, B(K, 0.8, 0.8, 0.06), u + w * 0.3, 1.5, c + d / 2 + 0.02, 0x7fb7d6);
}
// the school boundary: trees ring, low wall, houses and the far school corners
function schoolGeo(K, half) {
  return cached('school', () => {
    const bt = batch(K), e = half;
    for (const [u, c] of [[-13.4, -8.0], [-14.8, -2.0], [-13.6, 4.2], [-12.6, 9.0], [14.6, -8.6], [15.6, -2.8], [15.8, 4.4], [-6.0, -14.6], [5.2, -14.8]]) {
      put(bt, CY(K, 0.14, 0.22, 2.3, 6), u, 1.15, c, 0x6b4a2e);
      for (const [dx, dy, dz, rr, col] of [[0, 3.3, 0, 1.6, 0x5e9a4a], [0.9, 2.9, 0.4, 1.1, 0x6fae56], [-0.8, 2.9, -0.5, 1.2, 0x4f8a3e]]) {
        put(bt, SP(K, rr, 10, 8), u + dx, dy, c + dz, col);
      }
    }
    // low cream school wall along both outer sides (kids at u≈11 stay clear of it)
    put(bt, B(K, 0.35, 1.2, 20), -11.0, 0.6, -0.6, 0xf4e4b8);
    put(bt, B(K, 0.42, 0.1, 20), -11.0, 1.25, -0.6, 0xd8c8a0);
    put(bt, B(K, 0.35, 1.2, 20), 12.6, 0.6, -0.6, 0xf4e4b8);
    put(bt, B(K, 0.42, 0.1, 20), 12.6, 1.25, -0.6, 0xd8c8a0);
    houseB(K, bt, -11.0, -12.6, 4.2, 3.0);
    houseB(K, bt, 11.6, -13.0, 4.2, 3.0);
    return bt.merge([])[0].geometry;
  });
}
export function yardScene(K, half, obst) {
  const T = K.THREE, g = new T.Group();
  const muon = createMuon(K.ctx);   // pump polls ctx.state.started; K itself has none
  const ground = new T.Mesh(new T.PlaneGeometry(half * 2 + 1.4, half * 2 + 1.4), new T.MeshLambertMaterial({ map: groundTex(K) }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.02; g.add(ground);
  const outer = new T.Mesh(new T.PlaneGeometry(half * 2 + 16, half * 2 + 16), new T.MeshLambertMaterial({ map: outerTex(K) }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.02; g.add(outer);
  g.add(new T.Mesh(fenceGeo(K, half), vcMat(K)));
  const sign = new T.Mesh(new T.PlaneGeometry(3.3, 0.82), new T.MeshBasicMaterial({ map: signTex(K) }));
  sign.position.set(0, 1.32, -(half - 0.32)); g.add(sign);
  // classroom row behind the far fence
  const cls = new T.Group();
  const wall = new T.Mesh(B(K, 15, 3.0, 2.6), new T.MeshLambertMaterial({ color: 0xf4d872 }));
  wall.position.set(0, 1.5, -half - 2.6); cls.add(wall);
  const front = new T.Mesh(new T.PlaneGeometry(15, 3.0), new T.MeshLambertMaterial({ map: classTex(K) }));
  front.position.set(0, 1.5, -half - 1.28); cls.add(front);
  const bt = batch(K);
  put(bt, B(K, 15.8, 0.22, 3.4), 0, 3.1, -half - 2.6, 0xd8433b);                 // roof
  put(bt, B(K, 15.8, 0.3, 0.24), 0, 3.3, -half - 1.0, 0xf6ecd2);                 // fascia
  put(bt, B(K, 1.1, 0.5, 1.1), 4.6, 3.5, -half - 2.6, 0xcfd6da);                 // water tank
  put(bt, CY(K, 0.04, 0.04, 1.6, 5), -6.4, 4.0, -half - 2.6, 0x555a60);          // flag pole
  for (const mm of bt.merge([])) cls.add(mm);
  g.add(cls);
  // national flag on the pole, waving
  const flag = new T.Mesh(cached('flagGeo', () => { const pg = new T.PlaneGeometry(1.05, 0.66); pg.translate(0.55, 0, 0); return pg; }),
    new T.MeshLambertMaterial({ map: flagTex(K), side: T.DoubleSide }));
  flag.position.set(-6.36, 4.42, -half - 2.6); g.add(flag);
  // cờ dây from the gate posts to the fence corners
  const gar = new T.Mesh(garlandGeo(K, half), new T.MeshLambertMaterial({ map: pennantTex(K), transparent: true, alphaTest: 0.35, side: T.DoubleSide }));
  g.add(gar);
  for (const o of obst) {   // benches on the four obstacle spots
    const m = new T.Mesh(benchGeo(K), vcMat(K));
    m.position.set(o.x, 0, o.z); m.rotation.y = Math.atan2(-o.x, -o.z); g.add(m);
  }
  // balloon bunch tied to the gate post
  const bunch = new T.Group();
  const bb = batch(K);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.256, u = Math.cos(a) * 0.34, c = Math.sin(a) * 0.3;
    put(bb, SP(K, 0.26, 8, 6), u, 2.5 + (i % 3) * 0.3, c, [0xff5d5d, 0x4fa3e8, 0xffd23f, 0x66c26a, 0xc77dff][i], { s: [0.9, 1.15, 0.9] });
    put(bb, CY(K, 0.012, 0.012, 1.5, 4), u, 1.6 + (i % 3) * 0.15, c, 0xf6ecd2, { rz: u * 0.25 });
  }
  bunch.add(bb.merge([])[0]); bunch.position.set(1.7, 0, -(half - 0.6)); g.add(bunch);
  // --- kho: playground kit, trees, lamps, pots, well, umbrella ---
  // cau_truot bỏ hẳn: GLB này bake ra trắng dù đã map texture + tô palette
  // (2 lượt chạy vẫn trắng) — theo fallback "bỏ hẳn" của yêu cầu.
  // packed-earth ring outside the fence only: covers the bare grass between fence and walls and the corners
  const rg = cached('earthRing', () => {
    const S = half + 4.2, I = half + 0.3;
    const sh = new T.Shape([new T.Vector2(-S, -S), new T.Vector2(S, -S), new T.Vector2(S, S), new T.Vector2(-S, S)]);
    sh.holes.push(new T.Path([new T.Vector2(-I, -I), new T.Vector2(-I, I), new T.Vector2(I, I), new T.Vector2(I, -I)]));
    const eg = new T.ShapeGeometry(sh); eg.rotateX(-Math.PI / 2); return eg;
  });
  const et = earthTex(K); et.repeat.set(0.3, 0.3);
  const ring = new T.Mesh(rg, cached('earthMat', () => new T.MeshLambertMaterial({ map: et })));
  ring.position.y = 0.03; g.add(ring);
  // outside scenery: school wall, bàng trees, low houses, brick paths (one merged mesh)
  g.add(new T.Mesh(schoolGeo(K, half), vcMat(K)));
  for (const [pw, pd, pc] of [[3.0, 1.5, -(half + 0.75)], [2.6, 5.0, half + 2.9]]) {   // gate path + near path
    const pm = new T.Mesh(cached('bp' + pw + 'x' + pd, () => new T.PlaneGeometry(pw, pd)), cached('brickMat', () => new T.MeshLambertMaterial({ map: brickPathTex(K) })));
    pm.rotation.x = -Math.PI / 2; pm.position.set(0, 0.04, pc); g.add(pm);
  }
  insts(K, muon, g, 'lamp|2', 'kho/den_day', 2, (s) => {
    s.set(0, mtx(K, -4.2, 2.72, -half - 1.15, 0));
    s.set(1, mtx(K, 4.2, 2.72, -half - 1.15, 0));
  });
  insts(K, muon, g, 'pots|3', 'kho/gom_moc', 3, (s) => {
    for (let i = 0; i < 3; i++) s.set(i, mtx(K, -4.6 + i * 4.6, 0, half - 0.75, 0));
  });
  // kids on red stools watching the snake, right side outside the fence
  const watch = [[10.6, 0.6, 0xff8fb3, 'Na'], [11.4, 1.8, 0x7fd0ff, 'Bin'], [10.8, 3.0, 0xffd23f, 'Cam']];
  insts(K, muon, g, 'stool|3', 'kho/ghe_do', 3, (s) => {
    watch.forEach((w, i) => s.set(i, mtx(K, w[0], 0, w[1], 0)));
  });
  for (const w of watch) {
    let p = null;
    try { p = K.realPerson && K.realPerson(w[2], 'Bạn ' + w[3]); } catch (e) { p = null; }
    if (!p) continue;
    p.position.set(w[0], 0.08, w[1]);              // stool top 0.4, sit pose drops root 0.32
    p.rotation.y = Math.atan2(-w[0], 1.5 - w[1]);
    g.add(p);
    // nón lá, ba lô and a happy face: sit pose drops the head ~0.32 from standing
    const kg = kidGear(K);
    const hat = new T.Mesh(kg.hat, kg.hatM); hat.position.set(0, 1.27, 0); p.add(hat);
    const bag = new T.Mesh(kg.bag, kg.bagM); bag.position.set(0, 0.92, -0.14); p.add(bag);
    const fc = new T.Mesh(kg.face, kg.faceM); fc.position.set(0, 1.16, 0.12); p.add(fc);
    const cs = K.ctx.storyCast, en = cs && cs.list.find((q) => q.g === p);
    if (en && en.char) {
      en.own = true;                               // cast keeps the sit pose
      const chr = en.char, os = chr.setPose.bind(chr);
      chr.setPose = (nm, f) => os('sit', f === undefined ? 0.5 : f);
      os('sit', 0.5);
    }
  }
  const sh = new T.Mesh(cached('watchShadow', () => {
    const gs = watch.map((w) => { const q = new T.PlaneGeometry(1.5, 1.5); q.rotateX(-Math.PI / 2); q.translate(w[0], 0.03, w[1]); return q; });
    const m = gs.length === 1 ? gs[0] : mergeGeometries(gs, false);
    if (gs.length > 1) for (const q of gs) q.dispose();
    return m;
  }), new T.MeshBasicMaterial({ map: blobTex(K), transparent: true, depthWrite: false }));
  g.add(sh);
  return {
    g,
    update(t) {
      bunch.rotation.z = Math.sin(t * 1.1) * 0.06;
      bunch.position.y = Math.sin(t * 2.0) * 0.05;
      flag.rotation.y = Math.sin(t * 1.8) * 0.22;
    },
  };
}

// ---------------------------------------------------------------- Minh's paper dragon head
// Merged into one geometry; tro_rongran hangs it on the player's Head bone (hold 0.01).
export function dragonHead(K) {
  return cached('dragon', () => {
    const bt = batch(K);
    put(bt, SP(K, 0.16, 10, 8), 0, 0.02, 0.05, 0xd8433b, { s: [1.0, 0.85, 1.1] });          // skull
    put(bt, CY(K, 0.02, 0.1, 0.22, 8), 0, -0.01, 0.2, 0xe8574a, { rx: Math.PI / 2 });        // snout
    put(bt, B(K, 0.16, 0.03, 0.2), 0, -0.07, 0.18, 0xf6ecd2);                                // paper jaw
    for (const s of [-1, 1]) {
      put(bt, SP(K, 0.045, 7, 6), s * 0.09, 0.06, 0.12, 0xf6ecd2);                           // eye white
      put(bt, SP(K, 0.02, 6, 5), s * 0.1, 0.06, 0.15, 0x22222a);                             // pupil
      put(bt, CY(K, 0, 0.05, 0.16, 5), s * 0.08, 0.16, -0.02, 0xf7d444, { rz: s * -0.4 });   // horn
      put(bt, CY(K, 0.008, 0.008, 0.2, 4), s * 0.06, -0.02, 0.26, 0xf7d444, { rx: 1.2, rz: s * 0.5 }); // whisker
    }
    for (let i = 0; i < 4; i++) put(bt, B(K, 0.02, 0.09 - i * 0.012, 0.07), 0, 0.13 - i * 0.005, -0.06 - i * 0.06, 0xf7d444, { rx: -0.4 }); // crest
    return bt.merge([])[0].geometry;
  });
}

// ---------------------------------------------------------------- silk tail (per-run: vertices animate)
export function silk(K) {
  const T = K.THREE;
  const geo = new T.PlaneGeometry(0.3, 2.2, 1, 16);
  geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -1.2);   // hangs behind the player, local -z
  const pos = geo.attributes.position, n = pos.count, base = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { base[i * 2] = pos.getX(i); base[i * 2 + 1] = pos.getZ(i); }
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ color: 0xe0567a, side: T.DoubleSide }));
  return {
    mesh,
    update(t, speed) {
      for (let i = 0; i < n; i++) {
        const z = base[i * 2 + 1], k = Math.min(1, -z / 2.4);          // 0 at body, 1 at tip
        pos.setX(i, base[i * 2] + Math.sin(t * 7 - k * 5) * 0.22 * k);
        pos.setY(i, Math.sin(t * 5.3 - k * 4) * 0.1 * k + k * 0.12 * Math.min(1, speed / 4));
      }
      pos.needsUpdate = true; geo.computeVertexNormals();
    },
    dispose() { geo.dispose(); mesh.material.dispose(); },
  };
}