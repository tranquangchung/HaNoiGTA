// hinh_m38.js — ch8m38 "Rồng rắn lên mây": the LOOK of the kindergarten yard, split out of
// tro_rongran.js so the rules file stays about rules. Everything is built in YARD-LOCAL space
// (x = u screen-right, z = c towards the camera, y up); tro_rongran places the returned group
// on the lake shore with one rotation. No lights: sunny morning is baked into colours.
// Geometries and canvas textures are cached at module level and shared across replays, so
// end() only drops the per-run meshes (the silk tail) and enter/exit cycles do not grow GPU.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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

// ---------------------------------------------------------------- the whole yard, one call
// Returns { g, update(t) }: g is yard-local, update animates swing/merry-go-round/seesaw/balloons.
export function yardScene(K, half, obst) {
  const T = K.THREE, g = new T.Group();
  const ground = new T.Mesh(new T.PlaneGeometry(half * 2 + 1.4, half * 2 + 1.4), new T.MeshLambertMaterial({ map: groundTex(K) }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.02; g.add(ground);
  const outer = new T.Mesh(new T.PlaneGeometry(half * 2 + 13, half * 2 + 13), new T.MeshLambertMaterial({ color: 0x86b45e }));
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
  // playground kit: static merged + three animated rigs
  const kit = batch(K);
  const tree = (u, c) => {
    put(kit, CY(K, 0.16, 0.24, 2.2, 7), u, 1.1, c, 0x6a4a30);
    put(kit, SP(K, 1.15, 9, 7), u, 2.7, c, 0x4d7a3a);
    put(kit, SP(K, 0.85, 8, 6), u + 0.7, 3.2, c - 0.2, 0x5d8a46);
    put(kit, SP(K, 0.75, 8, 6), u - 0.65, 3.3, c + 0.2, 0x436f33);
    put(kit, SP(K, 0.5, 7, 5), u + 0.15, 3.7, c + 0.35, 0xc25b3f);
    put(kit, CY(K, 0.5, 0.62, 0.22, 9), u, 0.1, c, 0x9a8a68);
  };
  tree(-half - 2.6, -half + 0.6); tree(half + 2.6, -half + 0.6); tree(-half - 2.8, half - 1.5);
  // slide (left)
  const sl = { u: -half - 2.2, c: -4.6 };
  for (const lx of [-0.5, 0.5]) put(kit, CY(K, 0.06, 0.06, 1.7, 6), sl.u + lx, 0.85, sl.c - 0.8, 0xd8483c);
  put(kit, B(K, 1.2, 0.1, 0.9), sl.u, 1.7, sl.c - 0.8, 0x3f8fd2);
  put(kit, B(K, 0.8, 0.08, 2.4), sl.u, 0.95, sl.c + 0.5, 0xf7d444, { rx: 0.62 });
  for (let i = 0; i < 3; i++) put(kit, B(K, 0.7, 0.05, 0.12), sl.u, 0.35 + i * 0.4, sl.c - 1.35, 0xf6ecd2);
  // flower beds hugging the inside of the fence
  for (let i = 0; i < 8; i++) {
    const u = -6.3 + i * 1.8;
    put(kit, B(K, 1.5, 0.24, 0.5), u, 0.12, half - 0.75, 0x8a5a30);
    for (let f = 0; f < 3; f++) put(kit, SP(K, 0.16, 6, 5), u - 0.45 + f * 0.45, 0.34, half - 0.75, [0xff6b81, 0xffd23f, 0xc77dff][f]);
  }
  for (const mm of kit.merge([])) g.add(mm);
  for (const o of obst) {   // benches on the four obstacle spots
    const m = new T.Mesh(benchGeo(K), vcMat(K));
    m.position.set(o.x, 0, o.z); m.rotation.y = Math.atan2(-o.x, -o.z); g.add(m);
  }
  // seesaw (bập bênh) on the left, merry-go-round (đu quay) and swing on the right
  const seesaw = new T.Group();
  const sb = batch(K);
  put(sb, CY(K, 0, 0.34, 0.5, 4), 0, 0.25, 0, 0x8a5a30, { ry: 0.785 });
  const plank = new T.Mesh(B(K, 2.6, 0.09, 0.34), vcMat(K));   // separate: it rocks
  const pb = batch(K);
  put(pb, B(K, 2.6, 0.09, 0.34), 0, 0, 0, 0xd8433b);
  for (const s of [-1, 1]) put(pb, B(K, 0.5, 0.06, 0.4), s * 0.95, 0.08, 0, 0xf7d444);
  plank.geometry = pb.merge([])[0].geometry; plank.position.y = 0.52; seesaw.add(plank);
  for (const mm of sb.merge([])) seesaw.add(mm);
  seesaw.position.set(-half - 2.4, 0, 3.4); seesaw.rotation.y = 0.5; g.add(seesaw);
  const merry = new T.Group();
  const mb = batch(K);
  put(mb, CY(K, 0.12, 0.16, 1.5, 8), 0, 0.75, 0, 0x3f8fd2);
  put(mb, CY(K, 0.5, 0.6, 0.12, 10), 0, 0.06, 0, 0x9a8a68);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    put(mb, B(K, 1.5, 0.07, 0.07), Math.cos(a) * 0.75, 1.1, Math.sin(a) * 0.75, PENCIL[i], { ry: -a });
    put(mb, CY(K, 0.035, 0.035, 0.7, 5), Math.cos(a) * 1.35, 0.75, Math.sin(a) * 1.35, 0x555a60);
  }
  put(mb, SP(K, 0.2, 8, 6), 0, 1.62, 0, 0xf7d444);
  for (const mm of mb.merge([])) merry.add(mm);
  merry.position.set(half + 2.5, 0, 3.6); g.add(merry);
  const swing = new T.Group();
  const fb = batch(K);
  for (const s of [-1, 1]) for (const d of [-1, 1]) put(fb, CY(K, 0.06, 0.06, 2.1, 6), s * 0.9, 1.0, d * 0.55, 0xd8483c, { rx: d * 0.5 });
  put(fb, CY(K, 0.05, 0.05, 2.0, 6), 0, 1.95, 0, 0x3f8fd2, { rz: Math.PI / 2 });
  for (const mm of fb.merge([])) swing.add(mm);
  swing.position.set(half + 2.4, 0, -3.2); swing.rotation.y = Math.PI / 2; g.add(swing);
  const seats = [];
  for (const s of [-1, 1]) {
    const piv = new T.Group(); piv.position.set(s * 0.5, 1.95, 0);
    const rb = batch(K);
    for (const rx of [-0.22, 0.22]) put(rb, CY(K, 0.02, 0.02, 1.5, 4), rx, -0.75, 0, 0xd9c08a);
    put(rb, B(K, 0.55, 0.06, 0.24), 0, -1.5, 0, [0xf7d444, 0x58b368][s > 0 ? 0 : 1]);
    piv.add(rb.merge([])[0]); swing.add(piv); seats.push(piv);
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
  return {
    g,
    update(t) {
      seats[0].rotation.x = Math.sin(t * 1.7) * 0.3;
      seats[1].rotation.x = Math.sin(t * 1.7 + 2.4) * 0.26;
      merry.rotation.y = t * 0.7;
      plank.rotation.z = Math.sin(t * 1.3) * 0.22;
      bunch.rotation.z = Math.sin(t * 1.1) * 0.06;
      bunch.position.y = Math.sin(t * 2.0) * 0.05;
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