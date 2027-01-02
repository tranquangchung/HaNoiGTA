// hinh_hungdo.js — ch4m19 "Hứng đồ chuyển nhà": the LOOK of the scene, split out of
// tro_hungdo.js so the rules file stays about rules. Everything here is geometry +
// canvas textures, built in SITE space (x = screen-right u, z = towards camera, y up);
// tro_hungdo places the groups on the plaza. No lights are added: warm afternoon is
// baked into material colours and unlit window glass. Geometries and canvas textures
// are cached at module level and shared across replays — end() only drops per-run
// meshes (the animated blanket), so enter/exit cycles do not grow GPU memory.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------- canvas textures
const TEX = {};
// geometries that are cached at module level and must survive end()
export function hdKeepGeo(g) { for (const k in GEO) if (GEO[k] === g) return true; return false; }
function makeTex(K, key, w, h, draw) {
  if (TEX[key]) return TEX[key];
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new K.THREE.CanvasTexture(cv);
  t.colorSpace = K.THREE.SRGBColorSpace; t.anisotropy = 4;
  TEX[key] = t; return t;
}
const rnd = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

// old Hanoi apartment wall: yellow lime wash, rain streaks, peeled patches of brick,
// floor bands. One 1024 sheet stretched over the 17x14 facade front.
export function facadeTex(K) {
  return makeTex(K, 'facade', 1024, 840, (c, W, H) => {
    const r = rnd(7);
    c.fillStyle = '#d2bc72'; c.fillRect(0, 0, W, H);
    // lime-wash blotches
    for (let i = 0; i < 150; i++) {
      const x = r() * W, y = r() * H, s = 14 + r() * 60;
      c.fillStyle = ['rgba(214,188,106,0.12)', 'rgba(236,220,152,0.12)', 'rgba(176,156,88,0.10)', 'rgba(206,186,116,0.10)'][i & 3];
      c.beginPath(); c.ellipse(x, y, s, s * (0.5 + r()), r() * 3, 0, 7); c.fill();
    }
    // floor bands (gờ sàn) — 5 floors over 14 m
    for (let f = 1; f < 5; f++) {
      const y = H - (f * 2.8 / 14) * H;
      c.fillStyle = 'rgba(146,132,98,0.55)'; c.fillRect(0, y - 3, W, 5);
      c.fillStyle = 'rgba(226,214,178,0.5)'; c.fillRect(0, y - 8, W, 4);
    }
    // rain streaks under bands and from the roof
    for (let i = 0; i < 46; i++) {
      const x = r() * W, top = r() < 0.5 ? 0 : (1 + ((r() * 4) | 0)) * (H / 5), len = 60 + r() * 260, w = 2 + r() * 7;
      const g = c.createLinearGradient(0, top, 0, top + len);
      g.addColorStop(0, 'rgba(122,106,74,0.30)'); g.addColorStop(1, 'rgba(122,106,74,0)');
      c.fillStyle = g; c.fillRect(x, top, w, len);
    }
    // peeled patches showing brick
    for (let i = 0; i < 7; i++) {
      const x = 50 + r() * (W - 100), y = 40 + r() * (H - 80), rw = 20 + r() * 30, rh = 14 + r() * 20;
      const blob = () => {
        c.beginPath();
        for (let a = 0; a < 14; a++) {
          const t = a / 14 * 6.283, k = 0.82 + r() * 0.36;
          const px = x + Math.cos(t) * rw * k, py = y + Math.sin(t) * rh * k;
          a ? c.lineTo(px, py) : c.moveTo(px, py);
        }
        c.closePath();
      };
      c.save(); blob(); c.clip();
      c.fillStyle = '#7d6a4e'; c.fillRect(x - rw - 4, y - rh - 4, rw * 2 + 8, rh * 2 + 8);
      for (let by = 0; by < rh * 2 + 8; by += 8) for (let bx = -((by / 8) & 1) * 7; bx < rw * 2 + 8; bx += 15) {
        c.fillStyle = r() < 0.5 ? '#a4553a' : '#96503b'; c.fillRect(x - rw - 4 + bx, y - rh - 4 + by, 13, 6);
      }
      c.restore();
      blob(); c.strokeStyle = 'rgba(96,82,56,0.65)'; c.lineWidth = 3; c.stroke();
    }
    // damp grime along the bottom
    const g2 = c.createLinearGradient(0, H - 90, 0, H);
    g2.addColorStop(0, 'rgba(104,92,64,0)'); g2.addColorStop(1, 'rgba(104,92,64,0.4)');
    c.fillStyle = g2; c.fillRect(0, H - 90, W, 90);
  });
}

// shop sign over the gate
export function signTex(K) {
  return makeTex(K, 'sign', 1024, 160, (c, W, H) => {
    const r = rnd(11);
    c.fillStyle = '#b8352c'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#e8d9b0'; c.lineWidth = 6; c.strokeRect(10, 10, W - 20, H - 20);
    c.fillStyle = '#ffe9a8'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 58px sans-serif'; c.fillText('KHU TẬP THỂ B4', W / 2, 52, W - 60);
    c.font = 'bold 44px sans-serif'; c.fillText('CHUYỂN NHÀ — BÁN THANH LÝ', W / 2, 116, W - 60);
    for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(90,40,30,0.25)'; c.beginPath(); c.ellipse(r() * W, r() * H, 4 + r() * 16, 3 + r() * 8, 0, 0, 7); c.fill(); }
  });
}

// the catch blanket: Hanoi floral print — peonies on deep red, cream border
export function blanketTex(K) {
  return makeTex(K, 'blanket', 512, 352, (c, W, H) => {
    const r = rnd(23);
    c.fillStyle = '#a83a40'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(140,44,50,0.35)'; c.beginPath(); c.ellipse(r() * W, r() * H, 10 + r() * 30, 8 + r() * 20, 0, 0, 7); c.fill(); }
    const flower = (x, y, s) => {
      for (let p = 0; p < 8; p++) {
        const a = p / 8 * 6.283;
        c.fillStyle = p & 1 ? '#f2b8c6' : '#e88fa4';
        c.beginPath(); c.ellipse(x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.62, s * 0.5, s * 0.34, a, 0, 7); c.fill();
      }
      c.fillStyle = '#f6d878'; c.beginPath(); c.arc(x, y, s * 0.3, 0, 7); c.fill();
      c.fillStyle = '#4d7a3a';
      c.beginPath(); c.ellipse(x + s * 1.1, y + s * 0.7, s * 0.55, s * 0.26, 0.7, 0, 7); c.fill();
      c.beginPath(); c.ellipse(x - s * 1.0, y - s * 0.6, s * 0.5, s * 0.24, -0.6, 0, 7); c.fill();
    };
    for (let i = 0; i < 9; i++) flower(46 + (i % 5) * 104 + r() * 30, 56 + ((i / 5) | 0) * 150 + r() * 40, 34 + r() * 12);
    c.strokeStyle = '#e8d9b0'; c.lineWidth = 10; c.strokeRect(8, 8, W - 16, H - 16);
    c.strokeStyle = '#7d2a30'; c.lineWidth = 3; c.strokeRect(20, 20, W - 40, H - 40);
  });
}

// yard: square concrete tiles with painted lines and stains
export function tileTex(K) {
  return makeTex(K, 'tile', 512, 512, (c, W, H) => {
    const r = rnd(31);
    c.fillStyle = '#9d8f7d'; c.fillRect(0, 0, W, H);
    const n = 8, s = W / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      c.fillStyle = ['#a89a86', '#9d8f7d', '#b0a28c', '#948672'][((i * 7 + j * 3) % 4)];
      c.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
      if (r() < 0.18) { c.fillStyle = 'rgba(120,104,80,0.3)'; c.beginPath(); c.ellipse(i * s + s / 2, j * s + s / 2, s * 0.4, s * 0.3, 0, 0, 7); c.fill(); }
    }
    c.strokeStyle = 'rgba(70,60,48,0.55)'; c.lineWidth = 3;
    for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, H); c.stroke(); c.beginPath(); c.moveTo(0, i * s); c.lineTo(W, i * s); c.stroke(); }
    c.strokeStyle = 'rgba(230,220,190,0.5)'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(0, s * 4); c.lineTo(W, s * 4); c.stroke();
  });
}

// soft round shadow blob
export function blobTex(K) {
  return makeTex(K, 'blob', 128, 128, (c, W) => {
    const g = c.createRadialGradient(W / 2, W / 2, 4, W / 2, W / 2, W / 2);
    g.addColorStop(0, 'rgba(24,18,12,0.55)'); g.addColorStop(0.6, 'rgba(24,18,12,0.32)'); g.addColorStop(1, 'rgba(24,18,12,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, W);
  });
}

// ---------------------------------------------------------------- merged vertex-coloured parts
const MAT = {};
export function vcMat(K) {   // lit vertex-coloured material for scenery
  if (!MAT.vc) MAT.vc = new K.THREE.MeshLambertMaterial({ vertexColors: true });
  return MAT.vc;
}
export function basicVcMat(K) {  // unlit: window glass that reads as "lit inside"
  if (!MAT.bvc) MAT.bvc = new K.THREE.MeshBasicMaterial({ vertexColors: true });
  return MAT.bvc;
}
// collect coloured primitives, merge into ONE geometry (one draw call per cluster)
function batch(K) {
  const col = new K.THREE.Color(), out = { lit: [], glass: [] };
  out.add = (g, hex, glass) => {
    if (!g.attributes.color) {
      const n = g.attributes.position.count, c = new Float32Array(n * 3);
      col.setHex(hex);
      for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
      g.setAttribute('color', new K.THREE.BufferAttribute(c, 3));
    }
    out[glass ? 'glass' : 'lit'].push(g);
    return out;
  };
  out.merge = (list) => {
    for (const key of ['lit', 'glass']) {
      const gs = out[key]; if (!gs.length) continue;
      const g = gs.length === 1 ? gs[0] : mergeGeometries(gs, false);
      if (gs.length > 1) for (const q of gs) q.dispose();
      list.push(new K.THREE.Mesh(g, key === 'glass' ? basicVcMat(K) : vcMat(K)));
    }
    return list;
  };
  return out;
}
// transform helper: place a primitive in site space
function put(bt, g, x, y, z, hex, opt) {
  const o = opt || {};
  if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz);
  if (o.s) g.scale(o.s[0], o.s[1], o.s[2]);
  g.translate(x, y, z);
  return bt.add(g, hex, o.glass);
}
const B = (K, w, h, d) => new K.THREE.BoxGeometry(w, h, d);
const CY = (K, rt, rb, h, s) => new K.THREE.CylinderGeometry(rt, rb, h, s || 10);
const SP = (K, r, a, b) => new K.THREE.SphereGeometry(r, a || 10, b || 8);
const TO = (K, r, t, a, b) => new K.THREE.TorusGeometry(r, t, a || 8, b || 16);
const LAM = {};
export function lam(K, hex) {   // cached plain lambert colour
  if (!LAM[hex]) LAM[hex] = new K.THREE.MeshLambertMaterial({ color: hex });
  return LAM[hex];
}

// ---------------------------------------------------------------- the yard
export function plaza(K) {
  const g = new K.THREE.Group(), bt = batch(K);
  const ground = new K.THREE.Mesh(new K.THREE.PlaneGeometry(19.5, 14), new K.THREE.MeshLambertMaterial({ map: tileTex(K) }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0.06, -0.5); ground.userData.hdPerRun = 1; g.add(ground);
  put(bt, B(K, 19.5, 0.12, 0.5), 0, 0.03, 6.1, 0x8a5a46);
  put(bt, B(K, 0.5, 0.12, 13.4), -9.3, 0.03, -0.5, 0x8a5a46);
  put(bt, B(K, 0.5, 0.12, 13.4), 9.3, 0.03, -0.5, 0x8a5a46);
  put(bt, B(K, 0.3, 0.55, 14), -9.6, 0.27, -0.5, 0xb9b2a4);
  put(bt, B(K, 0.3, 0.55, 14), 9.6, 0.27, -0.5, 0xb9b2a4);
  put(bt, B(K, 19.5, 0.55, 0.3), 0, 0.27, 6.45, 0xb9b2a4);
  // cardboard boxes + rope coil now come from the muon kho (see khoProps in tro_hungdo.js)
  for (const mm of bt.merge([])) g.add(mm);
  return g;
}

// ---------------------------------------------------------------- the old facade
export function facade(K) {
  const g = new K.THREE.Group(), bt = batch(K);
  const T = K.THREE;
  const wall = new T.Mesh(B(K, 17, 14, 3), lam(K, 0xd2bc72)); wall.position.set(0, 7, -5.6); g.add(wall);
  const front = new T.Mesh(new T.PlaneGeometry(17, 14), new T.MeshLambertMaterial({ map: facadeTex(K) }));
  front.position.set(0, 7, -4.06); front.userData.hdPerRun = 1; g.add(front);
  put(bt, B(K, 17.8, 0.4, 3.8), 0, 14.2, -5.6, 0x8a4a3a);                 // roof cap
  put(bt, B(K, 17.8, 0.5, 0.25), 0, 14.6, -3.8, 0x9a8a68);                // parapet
  // windows: green wood frames, open shutters, curtain, warm "lit" glass
  const COLS = [-6.3, -2.1, 2.1, 6.3], GLASS = [0xffe9ad, 0xf6d78f, 0xf9e3a0, 0xd9c08a];
  for (let f = 0; f < 5; f++) for (let ci = 0; ci < 4; ci++) {
    const u = COLS[ci], y = f * 2.8 + 1.7;
    put(bt, B(K, 1.24, 0.1, 0.12), u, y + 0.72, -3.98, 0x2e6b4f);
    put(bt, B(K, 1.24, 0.1, 0.12), u, y - 0.72, -3.98, 0x2e6b4f);
    put(bt, B(K, 0.1, 1.5, 0.12), u - 0.62, y, -3.98, 0x2e6b4f);
    put(bt, B(K, 0.1, 1.5, 0.12), u + 0.62, y, -3.98, 0x2e6b4f);
    put(bt, B(K, 1.0, 1.24, 0.04), u, y, -4.02, GLASS[(f * 7 + ci * 3) % 4], { glass: true });
    put(bt, B(K, 0.4, 1.2, 0.03), u - 0.32, y + 0.02, -3.99, 0xe8dcc0, { rz: 0.06 });   // curtain
    for (const s of [-1, 1]) {                                                                     // shutters swung open
      const sh = B(K, 0.52, 1.3, 0.05); sh.translate(0.26 * s, 0, 0); sh.rotateY(s * 2.1);
      put(bt, sh, u + 0.66 * s, y, -3.94, 0x2e6b4f);
    }
    put(bt, B(K, 1.4, 0.1, 0.4), u, y - 0.82, -3.9, 0x9a9a92);                                   // sill
  }
  for (let f = 1; f < 5; f++) put(bt, B(K, 17, 0.14, 3.1), 0, f * 2.8, -5.6, 0xa8905f);         // floor bands
  // chuồng cọp: steel bars on a few windows
  for (const fc of [[1, 2], [2, 0], [3, 3], [4, 2]]) for (const du of [-0.38, 0, 0.38])
    put(bt, CY(K, 0.035, 0.035, 1.7, 6), COLS[fc[1]] + du, fc[0] * 2.8 + 1.6, -3.9, 0x3a3d42);
  // AC units, drain pipes, tangled wires
  for (const ac of [[-4.2, 2 * 2.8 + 0.8], [4.2, 3 * 2.8 + 0.8], [-4.2, 4 * 2.8 + 0.8]]) {
    put(bt, B(K, 0.72, 0.5, 0.3), ac[0], ac[1], -3.86, 0xd8d8d2);
    put(bt, CY(K, 0.17, 0.17, 0.06, 12), ac[0], ac[1], -3.7, 0x555a60, { rx: Math.PI / 2 });
    put(bt, B(K, 0.06, 0.24, 0.06), ac[0] - 0.3, ac[1] - 0.34, -3.86, 0x555a60);
    put(bt, B(K, 0.06, 0.24, 0.06), ac[0] + 0.3, ac[1] - 0.34, -3.86, 0x555a60);
  }
  for (const u of [-8.2, 8.2]) {
    put(bt, CY(K, 0.09, 0.09, 13.6, 8), u, 7, -3.94, 0x7a8a80);
    put(bt, CY(K, 0.09, 0.09, 0.8, 8), u, 13.9, -4.3, 0x7a8a80, { rx: Math.PI / 2 });
  }
  const wire = (x0, y0, x1, y1, sag) => {
    for (const k of [0, 1]) {
      const ax = k ? (x0 + x1) / 2 : x0, ay = k ? (y0 + y1) / 2 - sag : y0;
      const bx = k ? x1 : (x0 + x1) / 2, by = k ? y1 : (y0 + y1) / 2 - sag;
      const len = Math.hypot(bx - ax, by - ay);
      const w = CY(K, 0.016, 0.016, len, 4);
      w.translate(0, len / 2, 0); w.rotateZ(Math.atan2(bx - ax, -(by - ay)));
      put(bt, w, ax, ay, -3.92, 0x22252a);
    }
  };
  wire(-8.5, 12.6, 8.5, 11.9, 0.5); wire(-8.5, 10.2, 8.5, 9.6, 0.4); wire(-6, 13.8, 6, 8.2, 0.8);
  put(bt, CY(K, 0.016, 0.016, 6.4, 4), 3.4, 10.6, -3.92, 0x22252a, { rz: 0.12 });
  // bougainvillea climbing the wall + balcony rail
  const bush = (u, y, n) => {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, rr = 0.16 + (i % 3) * 0.1;
      put(bt, SP(K, 0.16, 6, 5), u + Math.cos(a) * rr * 2, y + i * 0.28, -3.82, 0x3f7d3a);
      put(bt, SP(K, 0.1, 6, 5), u + Math.cos(a) * rr * 2.4, y + i * 0.28 + 0.1, -3.78, i % 2 ? 0xd84f8a : 0xe86aa0);
    }
  };
  bush(-7.5, 2.6, 9); bush(7.4, 5.4, 7); bush(1.3, 8.5, 4);
  // roof: inox water tank + antenna
  put(bt, CY(K, 0.55, 0.55, 0.95, 12), 5.5, 14.95, -5.6, 0xcfd6da);
  put(bt, CY(K, 0.58, 0.58, 0.08, 12), 5.5, 15.46, -5.6, 0xb8c0c4);
  for (const s of [-1, 1]) put(bt, B(K, 0.08, 0.5, 0.08), 5.5 + 0.4 * s, 14.6, -5.2, 0x555a60);
  put(bt, CY(K, 0.03, 0.03, 1.7, 5), -6.2, 15.2, -5.6, 0x555a60);
  put(bt, B(K, 0.9, 0.03, 0.03), -6.2, 15.8, -5.6, 0x555a60);
  // Bà's balcony: slab + railing
  put(bt, B(K, 3.2, 0.18, 1.5), 0, 8.31, -3.5, 0x9a9a92);
  put(bt, B(K, 3.2, 0.08, 0.08), 0, 9.35, -2.85, 0x6a6f78);
  for (const su of [-1.56, 1.56]) put(bt, B(K, 0.08, 0.08, 1.4), su, 9.35, -3.5, 0x6a6f78);
  for (let i = 0; i < 6; i++) put(bt, CY(K, 0.03, 0.03, 0.9, 5), -1.25 + i * 0.5, 8.88, -2.85, 0x6a6f78);
  // sills the throwers stand on + flower pots
  for (const fc of [[1, 3], [2, 2], [4, 1]]) {
    const u = COLS[fc[1]], y = fc[0] * 2.8 + 1.02;
    put(bt, B(K, 1.35, 0.12, 0.44), u, y, -3.88, 0x9a9a92);
    put(bt, CY(K, 0.15, 0.12, 0.26, 8), u + 0.38, y + 0.19, -3.88, 0xb5623b);
    put(bt, SP(K, 0.2, 7, 6), u + 0.38, y + 0.42, -3.88, 0x3f7d3a);
  }
  put(bt, B(K, 1.35, 0.12, 0.44), -2.1, 2 * 2.8 + 1.02, -3.88, 0x9a9a92);
  put(bt, B(K, 1.35, 0.12, 0.44), 2.1, 1 * 2.8 + 1.02, -3.88, 0x9a9a92);
  // ground floor: sliding steel gate, dark inside, concrete steps
  put(bt, B(K, 2.3, 2.2, 0.06), 0.8, 1.1, -4.0, 0x2a2622);                       // dark doorway
  put(bt, B(K, 4.8, 0.1, 0.1), 0.6, 2.32, -3.94, 0x6a7076);                      // gate rail
  for (let i = 0; i < 7; i++) put(bt, CY(K, 0.03, 0.03, 2.14, 5), -0.35 + i * 0.36, 1.1, -3.92, 0x6a7076);
  put(bt, B(K, 2.4, 0.08, 0.06), 0.73, 2.1, -3.92, 0x6a7076);
  put(bt, B(K, 2.4, 0.08, 0.06), 0.73, 0.12, -3.92, 0x6a7076);
  put(bt, B(K, 3.2, 0.16, 0.5), 0, 0.08, -3.55, 0xb0aca0);
  put(bt, B(K, 3.4, 0.16, 0.5), 0, 0.24, -3.95, 0xb8b4a8);
  // bicycles leaning on the wall
  const bike = (u, tilt) => {
    for (const wx of [0, 0.95]) {
      put(bt, TO(K, 0.3, 0.025, 6, 14), u + wx, 0.32, -3.72, 0x26262c, { rz: tilt });
      for (let s = 0; s < 4; s++) put(bt, B(K, 0.56, 0.015, 0.015), u + wx, 0.32, -3.72, 0x555a60, { rz: tilt + s * 0.785 });
    }
    put(bt, CY(K, 0.025, 0.025, 1.0, 5), u + 0.48, 0.62, -3.72, 0x8a2a2a, { rz: 1.35 });
    put(bt, CY(K, 0.025, 0.025, 0.5, 5), u + 0.86, 0.72, -3.72, 0x8a2a2a, { rz: 0.35 });
    put(bt, B(K, 0.22, 0.06, 0.1), u + 0.3, 0.86, -3.72, 0x26262c, { rz: tilt });
    put(bt, CY(K, 0.02, 0.02, 0.5, 5), u + 0.98, 0.95, -3.72, 0x555a60, { rz: -0.5 });
  };
  bike(-8.0, 0.16); bike(7.6, -0.14);
  for (const mm of bt.merge([])) g.add(mm);
  const sign = new T.Mesh(new T.PlaneGeometry(3.6, 0.62), new T.MeshBasicMaterial({ map: signTex(K) }));
  sign.position.set(0, 2.95, -3.9); sign.userData.hdPerRun = 1; g.add(sign);
  return g;
}

// ------------------------------------------------------- old block wings + trees
// Side faces are painted: 7 m x 14 m at 73 px/m, three bays per floor at u = -2.33,
// 0, 2.33. Iron cages, balconies, laundry, air-conditioner units, pot plants.
const SIDE_CLOTH = ['#d95f43', '#4f83c2', '#e8d9a0', '#79a86b', '#c46a8a', '#f2efe4'];
export function sideTex(K, seed) {
  return makeTex(K, 'side' + seed, 512, 1024, (c, W, H) => {
    const r = rnd(seed * 97 + 3), P = 73;
    c.fillStyle = seed & 1 ? '#c9b07a' : '#d3bb84'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) {                                   // lime-wash blotches
      c.fillStyle = r() < 0.5 ? 'rgba(200,176,110,0.16)' : 'rgba(236,220,160,0.12)';
      c.beginPath(); c.ellipse(r() * W, r() * H, 10 + r() * 40, 8 + r() * 30, r() * 3, 0, 7); c.fill();
    }
    for (let f = 1; f < 5; f++) { c.fillStyle = 'rgba(140,126,92,0.6)'; c.fillRect(0, H - f * 2.8 * P - 3, W, 5); }
    for (let i = 0; i < 18; i++) {                                   // rain streaks
      const x = r() * W, top = r() * H * 0.6, len = 80 + r() * 200;
      const g = c.createLinearGradient(0, top, 0, top + len);
      g.addColorStop(0, 'rgba(110,96,66,0.28)'); g.addColorStop(1, 'rgba(110,96,66,0)');
      c.fillStyle = g; c.fillRect(x, top, 3 + r() * 6, len);
    }
    c.fillStyle = '#8a4a3a'; c.fillRect(0, 0, W, 14);                // roof cap
    for (let f = 0; f < 5; f++) for (let b = 0; b < 3; b++) {
      const x = W / 2 + (b - 1) * 2.33 * P, yc = H - (1.7 + f * 2.8) * P;
      const ww = P, wh = 1.16 * P, bot = yc + wh / 2, bal = (f > 0) && ((f + b) % 2 === 0);
      c.fillStyle = '#2e6b4f'; c.fillRect(x - ww / 2 - 5, yc - wh / 2 - 5, ww + 10, wh + 10);
      c.fillStyle = ['#ffe9ad', '#f6d78f', '#f9e3a0', '#3d4048', '#e2c37c'][(f * 3 + b + seed) % 5];
      c.fillRect(x - ww / 2, yc - wh / 2, ww, wh);
      if (r() < 0.5) { c.fillStyle = 'rgba(244,232,200,0.85)'; c.fillRect(x - ww / 2, yc - wh / 2, ww, 16); }
      c.fillStyle = '#3a3d42';                                       // iron cage
      for (let k = 0; k <= 3; k++) c.fillRect(x - ww / 2 + k * ww / 3 - 1.5, yc - wh / 2, 3, wh);
      c.fillRect(x - ww / 2, yc - 2, ww, 3);
      if (bal) {                                                     // balcony slab + rail
        c.fillStyle = '#9a9a92'; c.fillRect(x - ww * 0.95, bot + 2, ww * 1.9, 8);
        c.fillStyle = '#6a6f78';
        for (let k = 0; k <= 8; k++) c.fillRect(x - ww * 0.95 + k * ww * 1.9 / 8 - 1, bot - 30, 2, 32);
        c.fillRect(x - ww * 0.95, bot - 30, ww * 1.9, 3);
        c.fillStyle = '#4f8a4a'; c.beginPath(); c.ellipse(x + ww * 0.7, bot - 2, 7, 5, 0, 0, 7); c.fill();
        if (r() < 0.7) {                                             // laundry on the rail
          c.fillStyle = SIDE_CLOTH[(f * 2 + b) % SIDE_CLOTH.length];
          c.fillRect(x - ww * 0.55, bot - 26, 22, 30);
          c.fillStyle = SIDE_CLOTH[(f + b * 3 + 2) % SIDE_CLOTH.length];
          c.fillRect(x + ww * 0.05, bot - 22, 18, 24);
        }
      } else if ((f + b) % 3 === 1) {                                // air-conditioner unit
        c.fillStyle = 'rgba(90,80,60,0.35)'; c.fillRect(x - 18, bot + 30, 40, 7);
        c.fillStyle = '#d8d8d2'; c.fillRect(x - 20, bot + 6, 44, 26);
        c.fillStyle = '#555a60'; c.beginPath(); c.arc(x - 6, bot + 19, 8, 0, 7); c.fill();
      }
    }
    c.fillStyle = '#7a8a80'; c.fillRect(W - 16, 14, 6, H - 14);      // drain pipe
    const g2 = c.createLinearGradient(0, H - 110, 0, H);            // damp grime at the foot
    g2.addColorStop(0, 'rgba(104,92,64,0)'); g2.addColorStop(1, 'rgba(104,92,64,0.45)');
    c.fillStyle = g2; c.fillRect(0, H - 110, W, 110);
  });
}
export function sideHouses(K) {
  const g = new K.THREE.Group(), bt = batch(K), T = K.THREE;
  // Wings and return walls stay at |u| >= 8.5: catch zone and falling items stay clear.
  const wing = (ux, tint, out, seed) => {
    const w = new T.Mesh(B(K, 7, 14, 3.2), lam(K, tint)); w.position.set(ux, 7, -5.6); g.add(w);
    const face = new T.Mesh(new T.PlaneGeometry(7, 14), new T.MeshLambertMaterial({ map: sideTex(K, seed) }));
    face.position.set(ux, 7, -4.03); face.userData.hdPerRun = 1; g.add(face);
    put(bt, B(K, 7.6, 0.3, 3.8), ux, 14.2, -5.6, 0x8a4a3a);            // roof cap
    put(bt, B(K, 7.6, 0.4, 0.22), ux, 14.55, -3.85, 0x9a8a68);         // parapet
    for (let f = 1; f < 5; f++) put(bt, B(K, 7, 0.14, 3.3), ux, f * 2.8, -5.6, 0xa8905f);
    for (let f = 1; f < 5; f++) for (let b = 0; b < 3; b++) {          // 3D balcony slabs, as painted
      if ((f + b) % 2) continue;
      const u = ux + (b - 1) * 2.33, y = 1.7 + f * 2.8;
      put(bt, B(K, 1.9, 0.12, 0.85), u, y - 0.62, -3.75, 0x9a9a92);
      put(bt, B(K, 1.9, 0.06, 0.06), u, y + 0.05, -3.4, 0x6a6f78);
    }
    put(bt, CY(K, 0.08, 0.08, 13.6, 8), ux + out * 3.4, 7, -3.95, 0x7a8a80);   // drain pipe
    put(bt, B(K, 7, 0.5, 0.24), ux, 0.25, -3.98, 0x8f9a84);                    // moss plinth
  };
  wing(-12.0, 0xc9b98e, -1, 1); wing(12.0, 0xd6c69a, 1, 2);
  wing(-19.0, 0xc2b282, -1, 3); wing(19.0, 0xcfbd8c, 1, 4);           // outer blocks reach the frame edge
  wing(26.0, 0xc2b282, 1, 6);
  for (const s of [-1, 1]) {                                          // return walls: kín khung
    put(bt, B(K, 0.5, 14, 10.6), s * 8.75, 7, -0.5, 0xbfae86);
    put(bt, B(K, 0.62, 0.3, 10.8), s * 8.75, 14.2, -0.5, 0x8a4a3a);
    const side = new T.Mesh(new T.PlaneGeometry(10.6, 14), new T.MeshLambertMaterial({ map: sideTex(K, 5 + (s > 0 ? 1 : 0)) }));
    side.position.set(s * 8.49, 7, -0.5); side.rotation.y = -s * Math.PI / 2;
    side.userData.hdPerRun = 1; g.add(side);
    put(bt, CY(K, 0.07, 0.07, 13.6, 6), s * 8.8, 7, 1.6, 0x7a8a80);
  }
  const tree = (u, c) => {
    put(bt, CY(K, 0.13, 0.18, 1.4, 7), u, 0.7, c, 0x6a4a30);
    put(bt, SP(K, 0.95, 8, 6), u, 1.9, c, 0x4d7a3a);
    put(bt, SP(K, 0.7, 8, 6), u + 0.55, 2.4, c - 0.2, 0x5d8a46);
    put(bt, SP(K, 0.6, 8, 6), u - 0.5, 2.5, c + 0.15, 0x436f33);
  };
  tree(-10.3, 3.7); tree(10.4, 4.4); tree(-10.5, -2.4);
  for (const mm of bt.merge([])) g.add(mm);
  return g;
}

// ---------------------------------------------------------------- swinging laundry
function tankTop(K, hex) {   // áo ba lỗ, hanging from y=0 downward
  const bt = batch(K);
  put(bt, B(K, 0.5, 0.62, 0.03), 0, -0.36, 0, hex);
  put(bt, B(K, 0.13, 0.16, 0.03), -0.17, -0.04, 0, hex);
  put(bt, B(K, 0.13, 0.16, 0.03), 0.17, -0.04, 0, hex);
  put(bt, B(K, 0.5, 0.05, 0.035), 0, -0.66, 0, 0xe8e2d2);
  return bt.merge([])[0].geometry;
}
function shorts(K, leg, waist, flower) {   // quần đùi; optional printed dots
  const bt = batch(K);
  put(bt, B(K, 0.44, 0.16, 0.03), 0, -0.09, 0, waist);
  for (const s of [-1, 1]) {
    const lg = B(K, 0.2, 0.36, 0.03); lg.translate(0, -0.18, 0); lg.rotateZ(s * 0.1);
    put(bt, lg, 0.11 * s, -0.17, 0, leg);
  }
  if (flower) for (let i = 0; i < 6; i++)
    put(bt, SP(K, 0.025, 5, 4), -0.14 + (i % 3) * 0.13, -0.26 - ((i / 3) | 0) * 0.14, 0.02, 0xf6ecd2);
  return bt.merge([])[0].geometry;
}
export function laundry(K) {
  const g = new K.THREE.Group(), T = K.THREE;
  const line = (y, u0, u1, geoAt) => {
    const w = new T.Mesh(CY(K, 0.018, 0.018, u1 - u0, 4), lam(K, 0x22252a));
    w.rotation.z = Math.PI / 2; w.position.set((u0 + u1) / 2, y, -3.9); g.add(w);
    geoAt.forEach((ge, i) => {
      const m = new T.Mesh(ge, vcMat(K));
      m.position.set(ge.userData.u, y - 0.02, -3.9);
      m.userData.sway = i * 1.37; g.add(m);
    });
  };
  const tag = (ge, u) => { ge.userData.u = u; return ge; };
  line(10.7, -8.3, -2.9, [tag(tankTop(K, 0xf2efe4), -7.2), tag(shorts(K, 0xf2c53d, 0xd8453b, true), -5.6), tag(tankTop(K, 0x6fa8dc), -4.0)]);
  line(8.6, 2.9, 8.3, [tag(shorts(K, 0x7fd08a, 0x3a6fb0, true), 3.9), tag(tankTop(K, 0xe86a5a), 5.5), tag(shorts(K, 0xf2c53d, 0x3a6fb0, false), 7.1)]);
  return g;
}
export function laundryUpdate(g, t) {
  for (const m of g.children) if (m.userData.sway !== undefined)
    m.rotation.x = Math.sin(t * 1.4 + m.userData.sway) * 0.13 + Math.sin(t * 0.53 + m.userData.sway * 2) * 0.05;
}

// ---------------------------------------------------------------- xe ba gác (parked, merged)
export function cart(K) {
  const g = new K.THREE.Group(), bt = batch(K), T = K.THREE;
  for (let i = 0; i < 5; i++)   // bed planks
    put(bt, B(K, 1.15, 0.05, 0.34), 0, 0.72, -0.72 + i * 0.36, i & 1 ? 0xa0754a : 0xb08050);
  for (const s of [-1, 1]) {    // frame, sides, posts
    put(bt, B(K, 0.08, 0.08, 2.1), 0.5 * s, 0.66, 0, 0x6a4a30);
    put(bt, B(K, 0.05, 0.12, 2.0), 0.56 * s, 0.92, 0, 0x8a6242);
    put(bt, B(K, 0.05, 0.12, 2.0), 0.56 * s, 1.08, 0, 0x8a6242);
    for (const pz of [-0.9, 0.9]) put(bt, B(K, 0.07, 0.48, 0.07), 0.56 * s, 0.95, pz, 0x6a4a30);
    const sh = CY(K, 0.035, 0.035, 1.7, 6); sh.translate(0, -0.85, 0); sh.rotateX(-1.45);
    put(bt, sh, 0.22 * s, 0.95, 0.95, 0x8a6242);   // shafts reaching forward-down
  }
  put(bt, B(K, 0.56, 0.06, 0.06), 0, 0.71, 2.6, 0x6a4a30);
  for (const s of [-1, 1]) put(bt, CY(K, 0.045, 0.045, 0.16, 6), 0.22 * s, 0.71, 2.6, 0x26262c, { rx: Math.PI / 2 });
  put(bt, CY(K, 0.03, 0.03, 0.42, 5), 0, 0.53, 0.95, 0x555a60);   // front fork
  put(bt, CY(K, 0.04, 0.04, 1.42, 6), 0, 0.38, -0.3, 0x555a60, { rx: Math.PI / 2 });  // axle
  const wheel = (u, z, r) => {
    const rim = TO(K, r, 0.04, 6, 18); rim.rotateY(Math.PI / 2); put(bt, rim, u, r + 0.04, z, 0x26262c);
    put(bt, CY(K, 0.05, 0.05, 0.1, 8), u, r + 0.04, z, 0xc03a30, { rx: Math.PI / 2 });
    for (let s = 0; s < 8; s++) {
      const sp = CY(K, 0.012, 0.012, r * 2 - 0.06, 4); sp.rotateX(s * Math.PI / 8);
      put(bt, sp, u, r + 0.04, z, 0x9aa0a8);
    }
  };
  wheel(-0.62, -0.3, 0.34); wheel(0.62, -0.3, 0.34); wheel(0, 0.95, 0.3);
  put(bt, CY(K, 0.03, 0.03, 0.6, 5), 0.3, 0.42, 0.35, 0x555a60, { rz: 0.5 });   // prop stand
  for (const mm of bt.merge([])) g.add(mm);
  return g;
}

// ---------------------------------------------------------------- catch blanket (per-run mesh)
export function blanket(K) {
  const T = K.THREE;
  const geo = new T.PlaneGeometry(1.9, 1.25, 20, 12);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, n = pos.count;
  const base = new Float32Array(n);
  for (let i = 0; i < n; i++) {   // baked sag + folded side edges
    const u = pos.getX(i) / 1.9 + 0.5, v = pos.getZ(i) / 1.25 + 0.5;
    base[i] = 0.1 * Math.sin(v * Math.PI * 6) * Math.pow(Math.abs(u - 0.5) * 2, 3)
      - 0.14 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
    pos.setY(i, base[i]);
  }
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ map: blanketTex(K), side: T.DoubleSide }));
  const api = {
    mesh,
    // dip < 0 sags the middle (catch impact), springs handled by caller easing dip to 0
    setDip(d, t) {
      for (let i = 0; i < n; i++) {
        const u = pos.getX(i) / 1.9 + 0.5, v = pos.getZ(i) / 1.25 + 0.5;
        pos.setY(i, base[i] + d * (-0.3 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v))
          + 0.018 * Math.sin(u * 9 + t * 1.8) * Math.sin(Math.PI * v));
      }
      pos.needsUpdate = true; geo.computeVertexNormals();
    },
    dispose() { geo.dispose(); mesh.material.map = null; mesh.material.dispose(); }
  };
  return api;
}

// soft round ground shadow that grows as the item nears the ground
export function shadow(K) {
  const T = K.THREE;
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
    map: blobTex(K), transparent: true, depthWrite: false, opacity: 0.9
  }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

// ---------------------------------------------------------------- the nine falling items
// Each kind is built ONCE from many small primitives into a single merged
// vertex-coloured geometry, cached at module level; tro_hungdo reuses the meshes.
const GEO = {};
export function itemGeo(K, kind) {
  if (GEO[kind]) return GEO[kind];
  const T = K.THREE, bt = batch(K);
  const lathe = (pts) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 12);
  if (kind === 'goi') {                                   // gối: viền + túi khí
    put(bt, SP(K, 0.5, 14, 10), 0, 0, 0, 0xf2efe4, { s: [1.25, 0.42, 0.88] });
    put(bt, SP(K, 0.4, 12, 8), 0, 0.09, 0, 0xf8f5ec, { s: [1.05, 0.3, 0.72] });
    const p = TO(K, 0.5, 0.05, 6, 22); p.rotateX(Math.PI / 2);
    put(bt, p, 0, 0.01, 0, 0xe0d8c2, { s: [1.25, 1, 0.88] });
  } else if (kind === 'chan') {                           // chăn bông gấp 3 lớp
    const cols = [0x4f7fd0, 0xe8e2d2, 0x4f7fd0];
    for (let i = 0; i < 3; i++) {
      put(bt, B(K, 0.62, 0.13, 0.46), 0, -0.14 + i * 0.14, 0, cols[i]);
      const roll = CY(K, 0.065, 0.065, 0.46, 8); roll.rotateX(Math.PI / 2);
      put(bt, roll, -0.31, -0.14 + i * 0.14, 0, i === 1 ? 0xf2ece0 : 0x6f9fe8);
    }
    for (let i = 0; i < 6; i++)   // peony dots on the top fold = "chăn bông gấp hoa"
      put(bt, SP(K, 0.045, 6, 5), -0.22 + (i % 3) * 0.22, 0.14, -0.12 + ((i / 3) | 0) * 0.24, i & 1 ? 0xe88fa4 : 0xd8607a, { s: [1, 0.5, 1] });
  } else if (kind === 'noi') {                            // nồi: quai + nắp
    put(bt, lathe([[0, 0], [0.2, 0], [0.25, 0.04], [0.27, 0.28], [0.24, 0.32], [0, 0.32]]), 0, -0.18, 0, 0xd8d8dc);
    put(bt, SP(K, 0.26, 12, 8), 0, 0.17, 0, 0xc4c8cc, { s: [1, 0.32, 1] });
    put(bt, SP(K, 0.05, 8, 6), 0, 0.26, 0, 0x33333a);
    for (const s of [-1, 1]) {
      const h = TO(K, 0.06, 0.018, 6, 10); h.rotateY(Math.PI / 2);
      put(bt, h, 0.29 * s, 0.0, 0, 0x33333a);
    }
  } else if (kind === 'quat') {                           // quạt cây: lồng + cánh + núm
    put(bt, CY(K, 0.14, 0.19, 0.06, 10), 0, -0.3, 0, 0x3a6fb0);
    put(bt, CY(K, 0.03, 0.03, 0.36, 6), 0, -0.11, 0, 0x3a6fb0);
    put(bt, CY(K, 0.09, 0.09, 0.2, 10), 0, 0.14, -0.1, 0x2f5c94, { rx: Math.PI / 2 });
    put(bt, TO(K, 0.24, 0.016, 6, 20), 0, 0.14, 0.05, 0xe8e8e8);
    put(bt, TO(K, 0.13, 0.013, 6, 16), 0, 0.14, 0.05, 0xe8e8e8);
    for (let s = 0; s < 8; s++) put(bt, B(K, 0.014, 0.46, 0.014), 0, 0.14, 0.05, 0xe8e8e8, { rz: s * Math.PI / 8 });
    for (let s = 0; s < 3; s++) {
      const bl = B(K, 0.1, 0.3, 0.014); bl.translate(0, 0.14, 0); bl.rotateZ(s * 2.094);
      put(bt, bl, 0, 0.14, 0.02, 0x9fb8d8);
    }
  } else if (kind === 'tivi') {                           // tivi lồi + ăng-ten + núm
    put(bt, B(K, 0.6, 0.5, 0.5), 0, 0, 0, 0x4a3b2c);
    put(bt, B(K, 0.52, 0.44, 0.03), -0.03, 0.02, 0.25, 0x2a2118);
    put(bt, SP(K, 0.21, 12, 10), -0.03, 0.02, 0.24, 0xcdeef8, { s: [1.0, 0.82, 0.42] });
    for (const ky of [0.12, -0.02]) put(bt, CY(K, 0.028, 0.028, 0.05, 8), 0.21, ky, 0.27, 0xe8d9b0, { rx: Math.PI / 2 });
    for (const s of [-1, 1]) {
      const an = CY(K, 0.011, 0.011, 0.44, 4); an.translate(0, 0.22, 0); an.rotateZ(s * 0.55);
      put(bt, an, 0.05 * s, 0.24, -0.08, 0x9aa0a8);
      put(bt, SP(K, 0.02, 5, 4), 0.05 * s + 0.23 * s, 0.62, -0.08, 0xd8453b);
    }
    for (const s of [-1, 1]) put(bt, B(K, 0.06, 0.06, 0.3), 0.2 * s, -0.28, 0, 0x2a2118);
  } else if (kind === 'cay') {                            // chậu cây lá
    put(bt, lathe([[0, 0], [0.13, 0], [0.16, 0.03], [0.19, 0.24], [0.22, 0.28], [0.22, 0.33]]), 0, -0.32, 0, 0xb5623b);
    put(bt, CY(K, 0.185, 0.185, 0.04, 10), 0, -0.01, 0, 0x4a3626);
    for (let s = 0; s < 7; s++) {
      const lf = SP(K, 0.16, 8, 6); lf.scale(0.42, 0.22, 1.15); lf.translate(0, 0.16, 0.14);
      lf.rotateX(-0.5); lf.rotateY(s * 0.897);
      put(bt, lf, 0, 0.02, 0, s & 1 ? 0x3f7d3a : 0x5d8a46);
    }
    put(bt, SP(K, 0.14, 8, 6), 0, 0.3, 0, 0x4d8a3f, { s: [0.5, 0.3, 0.5] });
  } else if (kind === 'vit') {                            // vịt con
    put(bt, SP(K, 0.26, 12, 10), 0, 0, 0, 0xf2c53d, { s: [0.8, 0.72, 1.05] });
    const tl = CY(K, 0, 0.09, 0.22, 6); tl.translate(0, 0.11, 0); tl.rotateX(-0.9);
    put(bt, tl, 0, 0.05, -0.2, 0xe8b52d);
    put(bt, SP(K, 0.13, 10, 8), 0, 0.26, 0.15, 0xf2c53d);
    put(bt, B(K, 0.09, 0.035, 0.12), 0, 0.23, 0.3, 0xe8752a);
    for (const s of [-1, 1]) {
      put(bt, SP(K, 0.022, 6, 5), 0.065 * s, 0.3, 0.24, 0x222222);
      put(bt, SP(K, 0.14, 8, 6), 0.19 * s, 0.02, -0.02, 0xe8b52d, { s: [0.3, 0.62, 0.95] });
    }
  } else if (kind === 'ghe') {                            // GHẾ NHỰA ĐỎ
    put(bt, B(K, 0.5, 0.05, 0.5), 0, 0, 0, 0xd8433b);
    put(bt, B(K, 0.5, 0.44, 0.045), 0, 0.26, -0.23, 0xd8433b, { rx: -0.1 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      put(bt, CY(K, 0.026, 0.03, 0.38, 6), 0.2 * sx, -0.2, 0.2 * sz, 0xc23a30, { rz: -0.09 * sx, rx: 0.09 * sz });
  } else if (kind === 'meo') {                            // mèo: chân xòe giữa không
    put(bt, SP(K, 0.22, 12, 10), 0, 0, 0, 0xe8955a, { s: [0.8, 0.72, 1.35] });
    for (const sz of [-0.1, 0.02, 0.14]) put(bt, B(K, 0.28, 0.05, 0.055), 0, 0.135, sz, 0xc07030);
    put(bt, SP(K, 0.14, 10, 8), 0, 0.13, 0.3, 0xe8955a);
    for (const s of [-1, 1]) {
      put(bt, CY(K, 0, 0.05, 0.12, 4), 0.075 * s, 0.27, 0.3, 0xd0824a);
      put(bt, SP(K, 0.02, 5, 4), 0.055 * s, 0.16, 0.42, 0x222222);
      for (const sz of [-1, 1])
        put(bt, CY(K, 0.035, 0.04, 0.24, 5), 0.1 * s, -0.13, 0.12 * sz, 0xd0824a, { rz: 0.5 * s, rx: 0.3 * sz });
    }
    put(bt, SP(K, 0.06, 8, 6), 0, 0.07, 0.42, 0xf6ecd2, { s: [1.2, 0.8, 0.8] });
    const tail = [[0, 0.05, -0.28], [0, 0.13, -0.36], [0, 0.23, -0.38], [0, 0.31, -0.32]];
    for (const p of tail) put(bt, SP(K, 0.035, 6, 5), p[0], p[1], p[2], 0xe8955a);
  } else throw new Error('hinh_hungdo: unknown item ' + kind);
  const geos = bt.merge([]);
  GEO[kind] = geos[0].geometry;
  return GEO[kind];
}
const HALO = {};
function haloMat(K) {
  if (!HALO.m) HALO.m = new K.THREE.MeshBasicMaterial({
    color: 0xffedb8, transparent: true, opacity: 0.18, side: K.THREE.BackSide, depthWrite: false
  });
  return HALO.m;
}
// one mesh per item, reused; halo child shows only while the item is airborne
export function makeItem(K, kind) {
  const mesh = new K.THREE.Mesh(itemGeo(K, kind), vcMat(K));
  const halo = new K.THREE.Mesh(itemGeo(K, kind), haloMat(K));
  halo.scale.setScalar(1.12); halo.visible = false;
  mesh.add(halo); mesh.userData.halo = halo;
  return mesh;
}
export const ITEM_KINDS = ['goi', 'chan', 'noi', 'quat', 'tivi', 'cay', 'vit', 'ghe', 'meo'];