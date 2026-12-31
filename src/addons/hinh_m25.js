// hinh_m25.js — visual-only props for ch5m25 "Đẩy Béo về nhà" (pushing Beo home).
// No rules, no lights (DEP law): everything reads as lit through emissive materials,
// sprites and canvas textures. Geometries/materials are cached at module level so
// repeated enter/exit cycles do not grow memory.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const GEO = {}, TEX = {}, MAT = {};
const geo = (key, make) => GEO[key] || (GEO[key] = make());
function lam(T, key, color, emissive, ei) {
  return MAT[key] || (MAT[key] = new T.MeshLambertMaterial({ color, emissive: emissive || 0, emissiveIntensity: ei || 0 }));
}
function makeTex(T, key, w, h, draw) {
  if (TEX[key]) return TEX[key];
  if (typeof document === 'undefined' || !document.createElement) return null;
  try {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    TEX[key] = t;
  } catch (e) { /* no canvas: plain material */ }
  return TEX[key] || null;
}
const glowTex = (T) => makeTex(T, 'glow', 64, 64, (c, w, h) => {
  const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,228,175,0.95)');
  g.addColorStop(0.4, 'rgba(255,205,130,0.35)');
  g.addColorStop(1, 'rgba(255,190,110,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
});
function glowSprite(T, sc, opacity) {
  const m = new T.SpriteMaterial({ map: glowTex(T), color: 0xffd9a0, transparent: true, opacity: opacity == null ? 0.5 : opacity, depthWrite: false, blending: T.AdditiveBlending });
  const s = new T.Sprite(m);
  s.scale.setScalar(sc);
  return s;
}

// wet road sheen: a ribbon laid along the route, dark base + warm lamp streaks
const wetTex = (T) => makeTex(T, 'wet', 256, 256, (c, w, h) => {
  c.fillStyle = 'rgba(10,12,18,0.62)'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    c.fillStyle = 'rgba(255,214,150,' + (0.08 + Math.random() * 0.16).toFixed(3) + ')';
    c.fillRect(Math.random() * w, 0, 2 + Math.random() * 7, h);
  }
  for (let i = 0; i < 10; i++) {
    c.fillStyle = 'rgba(150,190,255,0.07)';
    c.fillRect(0, Math.random() * h, w, 1 + Math.random() * 2);
  }
  // lamp reflections: soft warm blobs so the wet look survives at distance
  for (let i = 0; i < 8; i++) {
    const g = c.createRadialGradient(Math.random() * w, Math.random() * h, 2, Math.random() * w, Math.random() * h, 26);
    g.addColorStop(0, 'rgba(255,206,140,0.16)'); g.addColorStop(1, 'rgba(255,206,140,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
});
export function wetRibbon(T, rt, y) {
  const step = 3, half = 2.1, n = Math.max(2, Math.floor(rt.L / step) + 1);
  const key = 'ribbon' + Math.round(rt.L);
  const g = geo(key, () => {
    const pos = new Float32Array(n * 2 * 3), uv = new Float32Array(n * 2 * 2), idx = [];
    for (let i = 0; i < n; i++) {
      const s = Math.min(rt.L, i * step), p = rt.at(s);
      const rx = -Math.cos(p.hd), rz = Math.sin(p.hd), o = i * 6, u = i * 4;
      pos[o] = p.x - rx * half; pos[o + 1] = 0; pos[o + 2] = p.z - rz * half;
      pos[o + 3] = p.x + rx * half; pos[o + 4] = 0; pos[o + 5] = p.z + rz * half;
      uv[u] = 0; uv[u + 1] = s / 9; uv[u + 2] = 1; uv[u + 3] = s / 9;
      if (i < n - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const bg = new T.BufferGeometry();
    bg.setAttribute('position', new T.BufferAttribute(pos, 3));
    bg.setAttribute('uv', new T.BufferAttribute(uv, 2));
    bg.setIndex(idx);
    return bg;
  });
  const tex = wetTex(T);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: tex || undefined, color: tex ? 0xffffff : 0x232833, transparent: true, opacity: 0.95, depthWrite: false, side: T.DoubleSide }));
  m.position.y = y + 0.025;
  return m;
}

// street lamp: dark post with a curved arm, warm emissive head, additive glow, light pool
export function lampPost(T, inX, inZ) {
  const g = new T.Group();
  const ang = Math.atan2(inX, inZ);
  const kx = inX.toFixed(2) + ',' + inZ.toFixed(2);
  const post = geo('lampPost' + kx, () => mergeGeometries([
    new T.CylinderGeometry(0.055, 0.08, 3.4, 6).translate(0, 1.7, 0),
    new T.CylinderGeometry(0.035, 0.035, 0.85, 5).rotateX(Math.PI / 2).rotateY(ang).translate(inX * 0.4, 3.32, inZ * 0.4),
  ], false));
  g.add(new T.Mesh(post, lam(T, 'lampPost', 0x5a6068)));
  const head = new T.Mesh(geo('lampHead', () => new T.BoxGeometry(0.3, 0.12, 0.5)), lam(T, 'lampHead', 0xffe1a8, 0xffd28a, 0.9));
  head.position.set(inX * 0.78, 3.28, inZ * 0.78); head.rotation.y = ang; g.add(head);
  const glow = glowSprite(T, 2.0, 0.5);
  glow.position.set(inX * 0.78, 3.2, inZ * 0.78); g.add(glow);
  const pool = new T.Mesh(geo('pool', () => new T.CircleGeometry(1.35, 14)), new T.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.14, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(inX * 0.78, 0.03, inZ * 0.78); g.add(pool);
  return g;
}

// 8 beer bottles in a wooden crate on the cart ("bom bia"); half stand, half tilt
export function beerBottles(T) {
  const g = new T.Group();
  const im = new T.InstancedMesh(geo('bottle', () => new T.CylinderGeometry(0.032, 0.032, 0.22, 6)), lam(T, 'bottle', 0x2e6b34, 0x123a18, 0.35), 8);
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(1, 1, 1);
  let i = 0;
  for (const x of [-0.27, -0.09, 0.09, 0.27]) for (const z of [-0.08, 0.08]) {
    const stand = i % 2 === 0;
    E.set(stand ? 0 : 0.9 + Math.random() * 0.5, Math.random() * 3, stand ? 0 : (Math.random() - 0.5) * 0.8);
    Q.setFromEuler(E); P.set(x, stand ? 0.13 : 0.09, z);
    im.setMatrixAt(i++, M.compose(P, Q, S));
  }
  im.instanceMatrix.needsUpdate = true;
  g.add(im);
  const crate = geo('crate', () => mergeGeometries([
    new T.BoxGeometry(0.76, 0.02, 0.36).translate(0, 0.01, 0),
    new T.BoxGeometry(0.76, 0.16, 0.03).translate(0, 0.08, 0.165),
    new T.BoxGeometry(0.76, 0.16, 0.03).translate(0, 0.08, -0.165),
    new T.BoxGeometry(0.03, 0.16, 0.36).translate(0.365, 0.08, 0),
    new T.BoxGeometry(0.03, 0.16, 0.36).translate(-0.365, 0.08, 0),
  ], false));
  g.add(new T.Mesh(crate, lam(T, 'crate', 0x7a5a36)));
  return g;
}

// the snore bubble on Beo's nose: scale is pulsed by the caller in time with the belly
export function snoreBubble(T) {
  return new T.Mesh(geo('bubble', () => new T.SphereGeometry(0.085, 8, 6)), new T.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.4 }));
}

// stray dog: one merged body mesh + one head mesh the caller can bob when barking
export function dog(T, col) {
  const g = new T.Group();
  const body = geo('dogBody' + col, () => mergeGeometries([
    new T.SphereGeometry(0.26, 8, 6).scale(1.25, 0.85, 0.9).translate(0, 0.36, 0),
    new T.CylinderGeometry(0.045, 0.04, 0.3, 5).translate(-0.16, 0.15, 0.18),
    new T.CylinderGeometry(0.045, 0.04, 0.3, 5).translate(0.16, 0.15, 0.18),
    new T.CylinderGeometry(0.045, 0.04, 0.3, 5).translate(-0.16, 0.15, -0.18),
    new T.CylinderGeometry(0.045, 0.04, 0.3, 5).translate(0.16, 0.15, -0.18),
    new T.CylinderGeometry(0.02, 0.045, 0.34, 5).rotateX(1.1).translate(0, 0.44, -0.32),
  ], false));
  g.add(new T.Mesh(body, lam(T, 'dog' + col, col)));
  const head = new T.Mesh(geo('dogHead' + col, () => mergeGeometries([
    new T.SphereGeometry(0.15, 8, 6),
    new T.ConeGeometry(0.05, 0.14, 4).translate(-0.09, 0.16, 0).rotateZ(0.25),
    new T.ConeGeometry(0.05, 0.14, 4).translate(0.09, 0.16, 0).rotateZ(-0.25),
    new T.CylinderGeometry(0.05, 0.07, 0.14, 6).rotateX(Math.PI / 2).translate(0, -0.02, 0.16),
  ], false)), lam(T, 'dogH' + col, col === 0x9a6a3b ? 0x8a5a2b : 0x5a3d24));
  head.position.set(0, 0.5, 0.34);
  g.add(head);
  return { g, head };
}

// parked garbage truck (xe rác): merged body + merged wheels + one amber beacon
export function garbageTruck(T) {
  const g = new T.Group();
  const body = geo('truckBody', () => mergeGeometries([
    new T.BoxGeometry(1.9, 1.4, 3.4).translate(0, 1.15, -0.5),
    new T.BoxGeometry(1.75, 0.95, 1.25).translate(0, 0.9, 1.55),
  ], false));
  const btx = makeTex(T, 'truck', 128, 128, (c, w, h) => {
    c.fillStyle = '#5f7d5f'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      c.fillStyle = 'rgba(30,40,30,' + (0.06 + Math.random() * 0.14).toFixed(3) + ')';
      c.fillRect(Math.random() * w, 0, 2 + Math.random() * 6, h);
    }
    for (let i = 0; i < 14; i++) {
      c.fillStyle = 'rgba(122,74,42,' + (0.15 + Math.random() * 0.3).toFixed(3) + ')';
      c.beginPath(); c.arc(Math.random() * w, h * 0.4 + Math.random() * h * 0.6, 2 + Math.random() * 7, 0, 7); c.fill();
    }
    c.fillStyle = 'rgba(235,235,228,0.75)'; c.fillRect(0, h * 0.52, w, h * 0.07);
  });
  g.add(new T.Mesh(body, new T.MeshLambertMaterial({ map: btx || undefined, color: btx ? 0xffffff : 0x5f7d5f })));
  const wheels = geo('truckWheel', () => mergeGeometries([
    [-0.85, 1.1], [0.85, 1.1], [-0.85, -1.3], [0.85, -1.3],
  ].map(([x, z]) => new T.CylinderGeometry(0.34, 0.34, 0.2, 10).rotateZ(Math.PI / 2).translate(x, 0.34, z)), false));
  g.add(new T.Mesh(wheels, lam(T, 'truckWheel', 0x1c1e22)));
  const beacon = new T.Mesh(geo('beacon', () => new T.BoxGeometry(0.16, 0.1, 0.16)), new T.MeshBasicMaterial({ color: 0xffa030 }));
  beacon.position.set(0, 1.98, 1.5); g.add(beacon);
  return g;
}

// street gong on a wooden frame + a mallet the caller swings ("người gõ kẻng")
export function gong(T) {
  const g = new T.Group();
  const frame = geo('gongFrame', () => mergeGeometries([
    new T.CylinderGeometry(0.03, 0.03, 1.3, 5).translate(-0.45, 0.65, 0),
    new T.CylinderGeometry(0.03, 0.03, 1.3, 5).translate(0.45, 0.65, 0),
    new T.CylinderGeometry(0.03, 0.03, 1.0, 5).rotateZ(Math.PI / 2).translate(0, 1.28, 0),
  ], false));
  g.add(new T.Mesh(frame, lam(T, 'gongFrame', 0x6b4a2f)));
  const disc = new T.Mesh(geo('gongDisc', () => new T.CylinderGeometry(0.17, 0.17, 0.03, 12).rotateX(Math.PI / 2)), lam(T, 'gongDisc', 0xb08d3f, 0x5a4416, 0.4));
  disc.position.set(0, 1.05, 0); g.add(disc);
  const mallet = new T.Mesh(geo('mallet', () => mergeGeometries([
    new T.CylinderGeometry(0.015, 0.015, 0.3, 5).translate(0, -0.15, 0),
    new T.SphereGeometry(0.045, 6, 5).translate(0, -0.32, 0),
  ], false)), lam(T, 'mallet', 0x8f6a3a));
  mallet.position.set(0.1, 1.24, 0.08); g.add(mallet);
  return { g, mallet };
}

// neighbouring tube-house wall flanking the door: stained plaster, tiled wainscot,
// one warm lit window and a small awning
const wallTex = (T) => makeTex(T, 'wall', 256, 256, (c, w, h) => {
  c.fillStyle = '#7d6a52'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    c.fillStyle = 'rgba(50,40,30,' + (0.04 + Math.random() * 0.1).toFixed(3) + ')';
    c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 4 + Math.random() * 22, 0, 7); c.fill();
  }
  c.strokeStyle = 'rgba(40,32,24,0.5)'; c.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    let x = Math.random() * w, y = Math.random() * h * 0.6;
    c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 26; y += 10 + Math.random() * 18; c.lineTo(x, y); }
    c.stroke();
  }
  c.fillStyle = '#46586a'; c.fillRect(0, h * 0.68, w, h * 0.32);
  c.strokeStyle = 'rgba(20,26,34,0.8)'; c.lineWidth = 2;
  for (let x = 0; x <= w; x += 16) { c.beginPath(); c.moveTo(x, h * 0.68); c.lineTo(x, h); c.stroke(); }
  for (let y = h * 0.68; y <= h; y += 12) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
});
export function houseWall(T) {
  const g = new T.Group();
  const wall = new T.Mesh(geo('wall', () => new T.BoxGeometry(2.6, 3.0, 0.22)), new T.MeshLambertMaterial({ map: wallTex(T) || undefined, color: wallTex(T) ? 0xffffff : 0x7d6a52 }));
  wall.position.y = 1.5; g.add(wall);
  const win = new T.Mesh(geo('win', () => new T.PlaneGeometry(0.85, 0.9)), new T.MeshBasicMaterial({ color: 0xffb459 }));
  win.position.set(0.6, 1.7, -0.13); win.rotation.y = Math.PI; g.add(win);
  // window frame + cross so the lit pane reads as a real window, not a yellow sticker
  const frm = geo('winFrame', () => mergeGeometries([
    new T.BoxGeometry(0.95, 0.07, 0.05).translate(0.6, 2.18, -0.15),
    new T.BoxGeometry(0.95, 0.07, 0.05).translate(0.6, 1.22, -0.15),
    new T.BoxGeometry(0.07, 1.03, 0.05).translate(0.16, 1.7, -0.15),
    new T.BoxGeometry(0.07, 1.03, 0.05).translate(1.04, 1.7, -0.15),
    new T.BoxGeometry(0.04, 0.9, 0.04).translate(0.6, 1.7, -0.15),
    new T.BoxGeometry(0.85, 0.04, 0.04).translate(0.6, 1.7, -0.15),
  ], false));
  g.add(new T.Mesh(frm, lam(T, 'winFrame', 0x3a2c1c)));
  const roof = new T.Mesh(geo('wallRoof', () => new T.BoxGeometry(2.75, 0.06, 0.55)), lam(T, 'wallRoof', 0x8a8f96));
  roof.position.set(0, 3.03, -0.1); roof.rotation.x = 0.14; g.add(roof);
  const awn = new T.Mesh(geo('awn', () => new T.BoxGeometry(1.1, 0.05, 0.45)), lam(T, 'awn', 0xa03a30));
  awn.position.set(0.6, 2.32, -0.3); awn.rotation.x = 0.35; g.add(awn);
  return g;
}

// porch lamp over the door: dark until the caller ramps it with setI(0..1)
export function porchLamp(T) {
  const g = new T.Group();
  const headMat = new T.MeshLambertMaterial({ color: 0x2a2a2e, emissive: 0xffe1a8, emissiveIntensity: 0 });
  const head = new T.Mesh(geo('porchHead', () => new T.BoxGeometry(0.3, 0.14, 0.3)), headMat);
  g.add(head);
  const br = new T.Mesh(geo('porchBrk', () => new T.BoxGeometry(0.06, 0.06, 0.34)), lam(T, 'brk', 0x3a3a3e));
  br.position.set(0, 0.1, 0.2); g.add(br);
  const glow = glowSprite(T, 1.9, 0);
  g.add(glow);
  const setI = (v) => { headMat.emissiveIntensity = 1.1 * v; glow.material.opacity = 0.5 * v; };
  return { g, setI };
}