// hinh_dapchuot.js — dep24: set pieces for the ch5m24 bun cha kitchen yard.
// Builders return THREE.Group in local space (+y up, origin on the floor);
// tro_dapchuot places them. Shared canvas textures + geometry cache, built once.
// No real lights here: glow comes from MeshBasicMaterial (sign, bulbs, coals).
// VIEC kho: yard props (shop row, crates, jar, gas bottles, chairs, table) come
// from assets/muon/kho via muon; the rat is merged vertex-coloured fur geometry.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createMuon } from './muon_xe.js';

// ---- kho models (KHO.md): clone per placement, bake to one draw when possible
let MUON = null;
function own(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry = o.geometry.clone();
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
  });
  return root;
}
// ctx is the game ctx; cb(root) fires with a deep-owned clone when the GLB lands
export function khoLoad(ctx, name, cb) {
  try {
    if (!MUON && ctx) MUON = createMuon(ctx);
    if (!MUON) return;
    MUON.get('kho/' + name, (root) => { if (root) cb(own(root)); });
  } catch (e) { /* no loader: prop simply does not appear */ }
}
// collapse a clone into ONE mesh on the shared atlas (1 draw); null = keep raw
export function khoBake(root, rotY) {
  try { if (MUON) return MUON.bake(root, rotY || 0); } catch (e) { /* raw clone */ }
  return null;
}
const LIM = 60;
function meshBox(T, root) {
  const b = new T.Box3(), t = new T.Box3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    t.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    if (Math.max(t.max.x - t.min.x, t.max.y - t.min.y, t.max.z - t.min.z) > LIM) return;
    b.union(t);
  });
  return b;
}
// world-space box of a placed/ready kho root (for stacking things on top)
export function khoBox(root, T) { return meshBox(T, root); }
// put a model on the ground at (x,z), bottom at y, centred on that spot
export function khoPlace(root, T, s, x, y, z) {
  const b = meshBox(T, root), k = s || 1;
  root.scale.setScalar(k);
  root.position.set((x || 0) - ((b.min.x + b.max.x) / 2) * k, (y || 0) - b.min.y * k, (z || 0) - ((b.min.z + b.max.z) / 2) * k);
  return root;
}
let H = null;
function prep(K) {
  if (H) return H;
  const T = K.THREE;
  H = {
    T, tex: {}, mat: {},
    sph: new T.SphereGeometry(0.5, 10, 8),
    cyl: new T.CylinderGeometry(0.5, 0.5, 1, 14),
    box: new T.BoxGeometry(1, 1, 1),
    disc: new T.CylinderGeometry(0.5, 0.5, 0.06, 20),
    circ: new T.CircleGeometry(0.5, 20),
  };
  return H;
}
function cv(K, w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new K.THREE.CanvasTexture(c);
  t.colorSpace = K.THREE.SRGBColorSpace;
  return t;
}
function lam(K, color) { const h = prep(K); return h.mat['l' + color] || (h.mat['l' + color] = new K.THREE.MeshLambertMaterial({ color })); }
// warm lambert for the night props: a small emissive keeps dark wood and fur readable
function glw(K, color) { const h = prep(K); return h.mat['g' + color] || (h.mat['g' + color] = new K.THREE.MeshLambertMaterial({ color, emissive: new K.THREE.Color(0.05, 0.03, 0.013) })); }
function bas(K, color) { const h = prep(K); return h.mat['b' + color] || (h.mat['b' + color] = new K.THREE.MeshBasicMaterial({ color })); }
function mesh(h, g, m, x, y, z) { const o = new h.T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); return o; }

// ------------------------------------------------------------------ textures
// lit by the stall bulbs: the map also glows warm, so the night yard stays readable without real lights
function glow(K, map, k) { return new K.THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: new K.THREE.Color(1, 0.8, 0.55).multiplyScalar(k) }); }
function texFloor(K) {
  const h = prep(K);
  return h.tex.floor || (h.tex.floor = (() => {
    const t = cv(K, 512, 512, (c) => {
      // worn night-market concrete: warm cement base, soot and oil patches, pale repairs
      c.fillStyle = '#7d6c52'; c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(52,40,26,' + (0.05 + Math.random() * 0.10) + ')'; c.beginPath(); c.ellipse(Math.random() * 512, Math.random() * 512, 10 + Math.random() * 44, 8 + Math.random() * 30, Math.random() * 3, 0, 7); c.fill(); }
      for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(186,158,112,' + (0.05 + Math.random() * 0.08) + ')'; c.beginPath(); c.ellipse(Math.random() * 512, Math.random() * 512, 20 + Math.random() * 70, 14 + Math.random() * 46, Math.random() * 3, 0, 7); c.fill(); }
      for (let i = 0; i < 60; i++) {   // small warm grit so the slab never reads flat
        c.fillStyle = 'rgba(' + (120 + Math.random() * 60 | 0) + ',' + (96 + Math.random() * 44 | 0) + ',60,0.10)';
        c.beginPath(); c.arc(Math.random() * 512, Math.random() * 512, 1.5 + Math.random() * 4, 0, 7); c.fill();
      }
      c.strokeStyle = 'rgba(64,50,34,0.55)'; c.lineWidth = 4;
      for (let i = 0; i <= 3; i++) { c.beginPath(); c.moveTo(i * 170 + 40, 0); c.lineTo(i * 170 + 40, 512); c.stroke(); c.beginPath(); c.moveTo(0, i * 170 + 60); c.lineTo(512, i * 170 + 60); c.stroke(); }
      c.strokeStyle = 'rgba(38,34,28,0.55)'; c.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) { c.beginPath(); let x = Math.random() * 512, y = Math.random() * 512; c.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; c.lineTo(x, y); } c.stroke(); }
    });
    t.wrapS = t.wrapT = K.THREE.RepeatWrapping; t.repeat.set(3.5, 3);
    return t;
  })());
}
function texWall(K) {
  const h = prep(K);
  return h.tex.wall || (h.tex.wall = cv(K, 512, 512, (c) => {
    c.fillStyle = '#d8b269'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(150,110,60,' + (0.08 + Math.random() * 0.12) + ')'; c.fillRect(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 90, 20 + Math.random() * 70); }
    for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(120,116,108,' + (0.1 + Math.random() * 0.15) + ')'; c.beginPath(); c.ellipse(Math.random() * 512, Math.random() * 512, 14 + Math.random() * 40, 8 + Math.random() * 22, 0, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(96,88,76,0.35)'; c.fillRect(0, 440, 512, 72);
    c.strokeStyle = 'rgba(80,66,44,0.6)'; c.lineWidth = 2;
    for (let i = 0; i < 6; i++) { c.beginPath(); let x = Math.random() * 512, y = 0; c.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (Math.random() - 0.5) * 40; y += 40 + Math.random() * 50; c.lineTo(x, y); } c.stroke(); }
  }));
}
function texSign(K) {
  const h = prep(K);
  return h.tex.sign || (h.tex.sign = cv(K, 1024, 256, (c) => {
    c.fillStyle = '#8e2426'; c.fillRect(0, 0, 1024, 256);
    c.strokeStyle = '#f4c542'; c.lineWidth = 10; c.strokeRect(14, 14, 996, 228);
    c.fillStyle = '#f4c542'; c.font = 'bold 92px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('BÚN CHẢ CÔ HẠNH', 512, 106);
    c.fillStyle = '#fff3d6'; c.font = 'bold 44px sans-serif';
    c.fillText('~ quán ăn đêm phố cổ ~', 512, 196);
  }));
}
function texLid(K) {
  const h = prep(K);
  return h.tex.lid || (h.tex.lid = cv(K, 512, 512, (c) => {
    // rusty warm cast iron so the lid pops against the warm cement floor
    c.fillStyle = '#4b3a2a'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(150,88,40,' + (0.08 + Math.random() * 0.16) + ')'; c.beginPath(); c.ellipse(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 40, 6 + Math.random() * 26, Math.random() * 3, 0, 7); c.fill(); }
    c.translate(256, 256);
    c.strokeStyle = '#a5763c'; c.lineWidth = 10;
    for (const r of [236, 196, 120]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
    c.lineWidth = 7;
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.moveTo(Math.cos(a) * 120, Math.sin(a) * 120); c.lineTo(Math.cos(a) * 196, Math.sin(a) * 196); c.stroke(); }
    c.strokeStyle = '#6e563a'; c.lineWidth = 3;
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12 + 0.13; c.beginPath(); c.moveTo(Math.cos(a) * 130, Math.sin(a) * 130); c.lineTo(Math.cos(a + 0.5) * 186, Math.sin(a + 0.5) * 186); c.stroke(); }
    c.fillStyle = '#33281d'; c.beginPath(); c.arc(0, 0, 66, 0, 7); c.fill();
    c.fillStyle = '#e8c46a'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('HÀ NỘI', 0, 2);
  }));
}
function texDep(K) {
  const h = prep(K);
  return h.tex.dep || (h.tex.dep = cv(K, 256, 256, (c) => {
    c.fillStyle = '#5d7a3e'; c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#42582c';
    for (let y = 16; y < 256; y += 32) for (let x = 16 + (y / 32 % 2) * 16; x < 256; x += 32) { c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); }
  }));
}
// corrugated tôn for the eave capping every wall
function texEave(K) {
  const h = prep(K);
  return h.tex.eave || (h.tex.eave = (() => {
    const t = cv(K, 256, 64, (c) => {
      for (let x = 0; x < 256; x += 16) { c.fillStyle = (x / 16) % 2 ? '#9b8a70' : '#8a7a62'; c.fillRect(x, 0, 16, 64); }
      c.fillStyle = 'rgba(70,55,38,0.6)';
      for (let x = 0; x < 256; x += 64) c.fillRect(x, 0, 3, 64);
      for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(140,84,44,' + (0.1 + Math.random() * 0.2) + ')'; c.beginPath(); c.ellipse(Math.random() * 256, Math.random() * 64, 3 + Math.random() * 9, 2 + Math.random() * 5, 0, 0, 7); c.fill(); }
    });
    t.wrapS = t.wrapT = K.THREE.RepeatWrapping; t.repeat.set(6, 1);
    return t;
  })());
}
// night-street row tucked against the wall: stall fronts, warm lit windows,
// tôn awning — kills the grass horizon and reads as a bun cha street at night
function texRow(K) {
  const h = prep(K);
  return h.tex.rowBase || (h.tex.rowBase = (() => {
    const t = cv(K, 1024, 256, (c) => {
      c.fillStyle = '#4a3826'; c.fillRect(0, 0, 1024, 256);
      for (let x = 0; x < 1024; x += 32) { c.fillStyle = (x / 32) % 2 ? '#8f7a5e' : '#7d6a50'; c.fillRect(x, 0, 32, 46); }
      c.fillStyle = 'rgba(40,30,20,0.55)'; c.fillRect(0, 46, 1024, 10);
      for (let i = 0; i < 16; i++) {   // bulbs slung under the awning
        c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(32 + i * 64, 62, 5, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,214,120,0.25)'; c.beginPath(); c.arc(32 + i * 64, 62, 12, 0, 7); c.fill();
      }
      for (let b = 0; b < 4; b++) {
        const x0 = b * 256;
        c.fillStyle = '#5d452c'; c.fillRect(x0 + 6, 56, 244, 200);
        c.strokeStyle = 'rgba(40,28,16,0.5)'; c.lineWidth = 3;
        for (let x = x0 + 26; x < x0 + 250; x += 24) { c.beginPath(); c.moveTo(x, 56); c.lineTo(x, 256); c.stroke(); }
        if (b % 2) {   // warm lit window with muntins
          c.fillStyle = '#3a2a18'; c.fillRect(x0 + 58, 96, 140, 96);
          const g = c.createLinearGradient(0, 100, 0, 180);
          g.addColorStop(0, '#ffd98a'); g.addColorStop(1, '#f2a93e');
          c.fillStyle = g; c.fillRect(x0 + 66, 104, 124, 80);
          c.strokeStyle = '#2a1c0e'; c.lineWidth = 6; c.strokeRect(x0 + 66, 104, 124, 80);
          c.beginPath(); c.moveTo(x0 + 128, 104); c.lineTo(x0 + 128, 184); c.stroke();
        } else {       // dark doorway with a shutter half down
          c.fillStyle = '#2c1f12'; c.fillRect(x0 + 84, 116, 88, 140);
          c.fillStyle = '#6e5638'; c.fillRect(x0 + 84, 116, 88, 52);
          c.strokeStyle = 'rgba(30,20,10,0.6)'; c.lineWidth = 2;
          for (let y = 124; y < 168; y += 10) { c.beginPath(); c.moveTo(x0 + 84, y); c.lineTo(x0 + 172, y); c.stroke(); }
        }
      }
      c.fillStyle = 'rgba(30,22,14,0.5)'; c.fillRect(0, 236, 1024, 20);
    });
    t.wrapS = t.wrapT = K.THREE.RepeatWrapping;
    return t;
  })());
}
// one merged string of warm bulbs + one merged dark wire, both faces of the wall
function bulbString(K, w, hgt, thick) {
  const T = K.THREE, bulbs = [], wires = [];
  const n = Math.max(4, Math.round(w / 1.6));
  // two strings: one under the eave on the open face, one in front of the stall
  // row, so whichever way the wall faces the camera, warm bulbs are in frame
  const zs = [thick / 2 + 0.15, -(thick / 2 + 0.85)];
  for (const z of zs) {
    const wg = new T.BoxGeometry(w - 0.5, 0.03, 0.03);
    wg.translate(0, hgt - 0.36, z); wires.push(wg);
    for (let i = 0; i < n; i++) {
      const sg = new T.SphereGeometry(0.095, 8, 6);
      sg.translate(-w / 2 + 0.5 + i * ((w - 1) / (n - 1)), hgt - 0.5, z); bulbs.push(sg);
    }
  }
  return { bulbs: mergeGeometries(bulbs, false), wires: mergeGeometries(wires, false) };
}

// ------------------------------------------------------------------ yard shell
export function ground(K, w, d) {
  const h = prep(K);
  const key = 'g' + w + 'x' + d;
  if (!h.tex[key]) h.tex[key] = { geo: new h.T.PlaneGeometry(w, d), mat: glow(K, texFloor(K), 0.62) };
  const m = new h.T.Mesh(h.tex[key].geo, h.tex[key].mat);
  m.rotation.x = -Math.PI / 2;
  return m;
}
export function wallRun(K, w, hgt, thick) {
  const h = prep(K), th = thick || 0.25, key = 'w' + w + 'x' + hgt + 'x' + th;
  if (!h.tex[key]) {
    const t = texWall(K).clone(); t.needsUpdate = true; t.wrapS = t.wrapT = K.THREE.RepeatWrapping; t.repeat.set(w / 3, hgt / 2.6);
    const rt = texRow(K).clone(); rt.needsUpdate = true; rt.wrapS = rt.wrapT = K.THREE.RepeatWrapping; rt.repeat.set(w / 8, 1);
    const bs = bulbString(K, w, hgt, th);
    h.tex[key] = {
      geo: new h.T.BoxGeometry(w, hgt, th), mat: glow(K, t, 0.5),
      eaveGeo: new h.T.BoxGeometry(w + 0.5, 0.12, 1.05), eaveMat: glow(K, texEave(K), 0.5),
      rowGeo: new h.T.BoxGeometry(w, 3.0, 0.4), rowMat: glow(K, rt, 0.8),
      bulbGeo: bs.bulbs, bulbMat: bas(K, 0xffc35a), wireGeo: bs.wires, wireMat: lam(K, 0x2a2118),
    };
  }
  const d = h.tex[key];
  const m = new h.T.Mesh(d.geo, d.mat);
  m.position.y = hgt / 2;
  const g = new h.T.Group(); g.add(m);
  // tôn eave capping the wall + night-stall row behind it + warm bulbs on both faces
  const e = mesh(h, d.eaveGeo, d.eaveMat, 0, hgt + 0.06, 0); g.add(e);
  const r = mesh(h, d.rowGeo, d.rowMat, 0, 1.5, -(th / 2 + 0.32)); g.add(r);
  g.add(mesh(h, d.bulbGeo, d.bulbMat, 0, 0, 0));
  g.add(mesh(h, d.wireGeo, d.wireMat, 0, 0, 0));
  return g;
}
export function signBoard(K, w) {
  const h = prep(K), ww = w || 4.6, hh = ww * 0.25;
  const g = new h.T.Group();
  g.add(mesh(h, new h.T.PlaneGeometry(ww, hh), new h.T.MeshBasicMaterial({ map: texSign(K) }), 0, 0, 0.05));
  g.add(mesh(h, h.box, lam(K, 0x5a3a20), 0, 0, 0));
  g.children[1].scale.set(ww + 0.12, hh + 0.12, 0.06);
  return g;
}
// ------------------------------------------------------------------ manhole
// dark hole + iron rim + patterned lid; userData.lid slides/tilts, eyes peek red
export function manhole(K) {
  const h = prep(K), g = new h.T.Group();
  if (!h.tex.mh) {
    h.tex.mh = {
      rim: new h.T.TorusGeometry(0.9, 0.07, 6, 24),
      disk: new h.T.CylinderGeometry(0.86, 0.86, 0.08, 20),
      top: glow(K, texLid(K), 0.7),
    };
  }
  const hole = mesh(h, h.circ, bas(K, 0x0b0d10), 0, 0.045, 0);
  hole.rotation.x = -Math.PI / 2; hole.scale.setScalar(1.72); g.add(hole);
  const rim = mesh(h, h.tex.mh.rim, lam(K, 0x8a6a44), 0, 0.07, 0);
  rim.rotation.x = -Math.PI / 2; g.add(rim);
  const lid = new h.T.Group();
  const disk = mesh(h, h.tex.mh.disk, [lam(K, 0x3a2d20), h.tex.mh.top, lam(K, 0x3a2d20)], 0, 0.05, 0);
  lid.add(disk);
  g.add(lid);
  const eyes = [];
  for (const s of [-1, 1]) { const e = mesh(h, h.sph, bas(K, 0xff2b2b), s * 0.16, 0.17, 0.4); e.scale.setScalar(0.1); e.visible = false; g.add(e); eyes.push(e); }
  g.userData = { lid, eyes, disk };
  return g;
}
export function depOng(K) {
  const h = prep(K);
  const m = new h.T.Mesh(h.sph, glow(K, texDep(K), 0.4));
  m.scale.set(0.4, 0.11, 0.66);
  const g = new h.T.Group(); g.add(m);
  g.userData.sole = m;
  return g;
}

// ------------------------------------------------------------------ kitchen gear
// charcoal brazier with glowing coals (basic material), the cha grill and sparks
export function stove(K) {
  const h = prep(K), g = new h.T.Group();
  const bowl = mesh(h, h.cyl, glw(K, 0x43464c), 0, 0.3, 0); bowl.scale.set(1.05, 0.62, 1.05); g.add(bowl);
  const coals = [];
  for (let i = 0; i < 4; i++) {
    const c = mesh(h, h.sph, bas(K, i % 2 ? 0xff5a1f : 0xd8341c), Math.cos(i * 1.9) * 0.26, 0.62, Math.sin(i * 1.9) * 0.26);
    c.scale.setScalar(0.2); g.add(c); coals.push(c);
  }
  const grill = mesh(h, h.box, glw(K, 0x23262b), 0, 0.68, 0); grill.scale.set(1.0, 0.05, 0.78); g.add(grill);
  const cha = [];
  for (let i = 0; i < 4; i++) {
    const p = mesh(h, h.sph, glw(K, 0x9a5a2a), -0.33 + i * 0.22, 0.74, 0);
    p.scale.set(0.15, 0.07, 0.2); g.add(p); cha.push(p);
  }
  const sparks = [];
  for (let i = 0; i < 3; i++) { const s = mesh(h, h.sph, bas(K, 0xffd23e), 0, 0.8, 0); s.scale.setScalar(0.04); g.add(s); sparks.push(s); }
  g.userData = { coals, cha, sparks };
  return g;
}
// bamboo fan leaning against the wall
export function fan(K) {
  const h = prep(K), g = new h.T.Group();
  const hd = mesh(h, h.cyl, glw(K, 0x8a6f42), 0, 0.25, 0); hd.scale.set(0.05, 0.5, 0.05); g.add(hd);
  const bl = mesh(h, h.circ, glw(K, 0xc9a86a), 0, 0.68, 0); bl.scale.set(0.62, 0.44, 1); g.add(bl);
  const bl2 = mesh(h, h.circ, glw(K, 0xa9854e), 0, 0.68, 0.012); bl2.scale.set(0.4, 0.28, 1); g.add(bl2);
  return g;
}
// rattan basket of greens
export function basket(K) {
  const h = prep(K), g = new h.T.Group();
  const b = mesh(h, h.cyl, glw(K, 0xb98d4f), 0, 0.17, 0); b.scale.set(0.55, 0.34, 0.55); g.add(b);
  for (let i = 0; i < 3; i++) { const l = mesh(h, h.sph, glw(K, i ? 0x4f8f3f : 0x6fae4f), Math.cos(i * 2.1) * 0.13, 0.36, Math.sin(i * 2.1) * 0.13); l.scale.set(0.2, 0.13, 0.2); g.add(l); }
  return g;
}
// stack of rice bowls: one InstancedMesh
export function bowls(K, n) {
  const h = prep(K), n2 = n || 6;
  const inst = new h.T.InstancedMesh(h.cyl, lam(K, 0xf2efe4), n2);
  const M = new h.T.Matrix4();
  for (let i = 0; i < n2; i++) { M.makeScale(0.3 - i * 0.008, 0.09, 0.3 - i * 0.008); M.setPosition(0, 0.06 + i * 0.075, 0); inst.setMatrixAt(i, M); }
  const g = new h.T.Group(); g.add(inst); return g;
}
// the plate of 10 cha: instanced, one piece hides per steal. Local to the group
// tro puts on the kho table top; keep = shared cached geometry, never disposed.
export function chaInst(K) {
  const h = prep(K);
  const inst = new h.T.InstancedMesh(h.sph, glw(K, 0x8a4a26), 10);
  const M = new h.T.Matrix4(), pos = [];
  for (let i = 0; i < 10; i++) {
    const p = [-0.28 + (i % 5) * 0.14, 0, i < 5 ? -0.1 : 0.1];
    pos.push(p); M.makeScale(0.15, 0.07, 0.15); M.setPosition(p[0], p[1], p[2]); inst.setMatrixAt(i, M);
  }
  inst.instanceMatrix.setUsage(h.T.DynamicDrawUsage);
  inst.userData.keep = 1;
  return { inst, pos };
}
// cutting board + knife for Cô Hạnh
export function board(K) {
  const h = prep(K), g = new h.T.Group();
  const b = mesh(h, h.box, glw(K, 0xd9b98c), 0, 0.03, 0); b.scale.set(0.52, 0.05, 0.36); g.add(b);
  const k = mesh(h, h.box, glw(K, 0xb8c0c8), 0.08, 0.07, 0.05); k.scale.set(0.24, 0.015, 0.07); g.add(k);
  const hd = mesh(h, h.box, glw(K, 0x5a3a20), 0.24, 0.07, 0.05); hd.scale.set(0.1, 0.02, 0.03); g.add(hd);
  return g;
}
// fat cat asleep on the chairs: belly heaves, nose bubble pumps, never wakes
export function catOnChairs(K) {
  const h = prep(K), g = new h.T.Group();
  const body = mesh(h, h.sph, lam(K, 0xd8a53c), 0, 0.16, 0); body.scale.set(0.5, 0.32, 0.72); g.add(body);
  const head = mesh(h, h.sph, lam(K, 0xd8a53c), 0, 0.24, 0.4); head.scale.setScalar(0.26); g.add(head);
  for (const s of [-1, 1]) { const e = mesh(h, h.sph, lam(K, 0xb8862c), s * 0.11, 0.4, 0.36); e.scale.set(0.1, 0.11, 0.06); g.add(e); }
  const mz = mesh(h, h.sph, lam(K, 0xf0e3c0), 0, 0.18, 0.52); mz.scale.set(0.1, 0.07, 0.08); g.add(mz);
  const bub = mesh(h, h.sph, new h.T.MeshLambertMaterial({ color: 0xfdf3f0, transparent: true, opacity: 0.8 }), 0, 0.2, 0.58);
  bub.scale.setScalar(0.07); g.add(bub);
  for (const s of [-1, 1]) { const p = mesh(h, h.sph, lam(K, 0xc29234), s * 0.16, 0.04, 0.34); p.scale.set(0.09, 0.06, 0.16); g.add(p); }
  const tails = [];
  for (let i = 0; i < 3; i++) { const t = mesh(h, h.sph, lam(K, 0xc29234), 0.16 + i * 0.12, 0.08 - i * 0.02, -0.36 - i * 0.14); t.scale.setScalar(0.1 - i * 0.022); g.add(t); tails.push(t); }
  g.userData = { body, bubble: bub, head, tails };
  return g;
}

// ------------------------------------------------------------------ the rat
// sewer rat in real-ish metres: merged vertex-coloured fur body (ONE draw),
// two bead eyes that spin when whacked, one merged waggling tail, a piece of
// cha in its mouth. Variants: 0 brown, 1 grey, 2 dark + red scarf. Geometry
// and material are module-cached per variant; userData drives pose().
function texFur(K) {
  const h = prep(K);
  return h.tex.fur || (h.tex.fur = (() => {
    const t = cv(K, 128, 128, (c) => {
      c.fillStyle = '#d8d2c6'; c.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 1100; i++) {
        const g = 168 + (Math.random() * 74 | 0);
        c.strokeStyle = 'rgba(' + g + ',' + (g - 10) + ',' + (g - 22) + ',0.55)';
        c.lineWidth = 1;
        const x = Math.random() * 128, y = Math.random() * 128, a = Math.random() * 3.14, l = 3 + Math.random() * 5;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
      }
    });
    t.wrapS = t.wrapT = K.THREE.RepeatWrapping; t.repeat.set(2, 2);
    return t;
  })());
}
// one fur-coloured ellipsoid part with a constant vertex colour, baked in place
function part(T, col, x, y, z, sx, sy, sz) {
  const g = new T.SphereGeometry(0.5, 10, 8);
  const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion(), new T.Vector3(sx, sy, sz));
  g.applyMatrix4(m);
  const n = g.attributes.position.count, c = new Float32Array(n * 3), cc = new T.Color(col);
  for (let i = 0; i < n; i++) { c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b; }
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  return g;
}
const RG = {};
function ratGeo(K, T, v) {
  if (RG['b' + v]) return RG['b' + v];
  const fur = v === 2 ? 0x4e3f30 : v === 1 ? 0x5f584c : 0x63503f;   // darker than the warm floor: reads at thumbnail size
  const parts = [
    part(T, fur, 0, 0.30, 0, 0.54, 0.46, 0.60),             // body
    part(T, 0x99887a, 0, 0.21, 0.20, 0.38, 0.30, 0.38),     // lighter chest
    part(T, fur, 0, 0.47, 0.30, 0.33, 0.31, 0.35),          // head
    part(T, 0x8a7563, 0, 0.41, 0.52, 0.15, 0.13, 0.20),     // snout
    part(T, 0x33231f, 0, 0.41, 0.63, 0.06, 0.05, 0.05),     // nose
  ];
  for (const s of [-1, 1]) {
    parts.push(part(T, 0x8f6a63, s * 0.16, 0.68, 0.24, 0.16, 0.18, 0.06));       // ear
    parts.push(part(T, 0xb08d84, s * 0.16, 0.66, 0.27, 0.09, 0.11, 0.04));       // inner ear
    parts.push(part(T, 0xf0ead8, s * 0.045, 0.30, 0.585, 0.05, 0.09, 0.05));     // buck teeth
    parts.push(part(T, 0xc9a0a0, s * 0.20, 0.05, 0.12, 0.11, 0.07, 0.15));       // feet
  }
  if (v === 2) {
    parts.push(part(T, 0xa83232, 0, 0.37, 0.16, 0.30, 0.10, 0.30));              // scarf ring
    parts.push(part(T, 0xa83232, 0.12, 0.23, 0.28, 0.08, 0.17, 0.04));           // scarf tail
  }
  const geo = mergeGeometries(parts, false);
  const mat = new T.MeshLambertMaterial({ map: texFur(K), vertexColors: true, emissive: new T.Color(0.022, 0.015, 0.008) });
  return (RG['b' + v] = { geo, mat });
}
function eyeGeo(T) {
  if (RG.eye) return RG.eye;
  const w = part(T, 0xf2eee2, 0, 0, 0, 0.11, 0.12, 0.10);
  const pu = part(T, 0x16110d, 0, 0.004, 0.042, 0.055, 0.06, 0.05);
  return (RG.eye = mergeGeometries([w, pu], false));
}
function tailGeo(T) {
  if (RG.tail) return RG.tail;
  const ts = [];
  for (let i = 0; i < 5; i++) ts.push(part(T, 0xbb867c, 0, -i * 0.045, -0.12 - i * 0.14, 0.085 - i * 0.013, 0.085 - i * 0.013, 0.16 - i * 0.02));
  return (RG.tail = mergeGeometries(ts, false));
}
export function makeRat(K, v) {
  const h = prep(K), T = h.T;
  const rg = ratGeo(K, T, v);
  const g = new T.Group();
  const body = new T.Mesh(rg.geo, rg.mat);
  g.add(body);
  const eyes = [];
  for (const s of [-1, 1]) {
    const eg = new T.Group(); eg.position.set(s * 0.115, 0.52, 0.485);
    eg.add(new T.Mesh(eyeGeo(T), rg.mat));
    g.add(eg); eyes.push(eg);
  }
  const tail = new T.Group(); tail.position.set(0, 0.24, -0.26);
  tail.add(new T.Mesh(tailGeo(T), rg.mat));
  g.add(tail);
  const cha = new T.Mesh(h.sph, glw(K, 0x9a5a2a));
  cha.scale.set(0.13, 0.06, 0.17); cha.position.set(0, 0.27, 0.68);
  g.add(cha);
  g.userData = { body, eyes, tail, cha, hat: null };
  return g;
}