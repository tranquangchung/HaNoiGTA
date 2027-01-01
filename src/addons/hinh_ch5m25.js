// hinh_ch5m25.js — visual-only props for ch5m25 "Đẩy Béo về nhà", rebuilt on the kho
// model library (muon). Rules, controls, difficulty, money and dialogue are untouched:
// this file only adds/changes what the camera sees. No real lights (DEP law): the warm
// Hanoi night reads through emissive bulbs, one shared glow-Points cloud, light pools
// and the wet-road ribbon. Geometry/texture caches are module level so repeated
// enter/exit cycles do not grow memory.
import { createMuon } from './muon_xe.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let mu = null;
export function arm(ctx) { if (!mu) mu = createMuon(ctx); return mu; }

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
  g.addColorStop(0, 'rgba(255,228,175,0.5)');
  g.addColorStop(0.35, 'rgba(255,205,130,0.15)');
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

// the snore bubble on Beo's nose: scale is pulsed by the caller in time with the belly
export function snoreBubble(T) {
  return new T.Mesh(geo('bubble', () => new T.SphereGeometry(0.085, 8, 6)), new T.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.4 }));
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

// stray dog that barks at the cart: merged body + head the caller bobs. The kho dog
// (shiba) has no head node, so the bark pose needs this procedural rig (see BAO_CAO).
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

// ------------------------------------------------------------------ street lamp
// Concrete pole from the kho (cot_dien) with a warm emissive head, additive glow and
// a light pool on the wet road. A procedural stub stands in until the GLB arrives.
export function lampPost(T, inX, inZ) {
  const g = new T.Group();
  const ang = Math.atan2(inX, inZ);
  const stub = geo('lampStub', () => mergeGeometries([
    new T.CylinderGeometry(0.055, 0.08, 3.4, 6).translate(0, 1.7, 0),
  ], false));
  const stubM = new T.Mesh(stub, lam(T, 'lampPost', 0x5a6068));
  g.add(stubM);
  const head = new T.Mesh(geo('lampHead', () => new T.BoxGeometry(0.3, 0.12, 0.5)), lam(T, 'lampHead', 0xffe1a8, 0xffd28a, 0.9));
  head.position.set(inX * 0.78, 3.28, inZ * 0.78); head.rotation.y = ang; g.add(head);
  const glow = glowSprite(T, 2.0, 0.5);
  glow.position.set(inX * 0.78, 3.2, inZ * 0.78); g.add(glow);
  const pool = new T.Mesh(geo('pool', () => new T.CircleGeometry(1.35, 14)), new T.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.14, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(inX * 0.78, 0.03, inZ * 0.78); g.add(pool);
  if (mu) mu.get('kho/cot_dien', (root) => {
    if (!root || !g.parent) return;
    root.traverse((o) => { o.castShadow = false; });
    const bb = new T.Box3().setFromObject(root);
    root.position.y = -bb.min.y;
    g.add(root); stubM.visible = false;
  });
  return g;
}

// ------------------------------------------------------------------ glow + smoke
// One THREE.Points cloud carries every warm bulb along the route (1 draw call);
// one more carries the cooking smoke rising off the food carts (also 1 draw call,
// drifted upward by anim()). Both lists are rebuilt by dress() on every mission
// enter, so exit/enter cycles leave nothing behind.
const GLOW = [], SMOKE = [], STRAND = [];
const glowAt = (x, y, z) => GLOW.push([x, y, z]);
const strandAt = (x, y, z) => STRAND.push([x, y, z]);
function glowCloud(T, size, opacity, list) {
  if (!list.length) return null;
  const n = list.length, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = list[i][0]; pos[i * 3 + 1] = list[i][1]; pos[i * 3 + 2] = list[i][2]; }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = new T.PointsMaterial({ map: glowTex(T), color: 0xffc27a, size: size || 0.55, sizeAttenuation: true, transparent: true, opacity: opacity == null ? 0.3 : opacity, depthWrite: false, blending: T.AdditiveBlending });
  const p = new T.Points(g, m); p.frustumCulled = false;
  return p;
}
const smokeTex = (T) => makeTex(T, 'smoke', 64, 64, (c, w, h) => {
  const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(210,205,195,0.5)');
  g.addColorStop(0.5, 'rgba(190,185,175,0.22)');
  g.addColorStop(1, 'rgba(180,175,165,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
});
function smokeAt(x, y, z) {
  const n = 6, ph = [], sp = [], off = [];
  for (let i = 0; i < n; i++) { ph.push(Math.random()); sp.push(0.10 + Math.random() * 0.08); off.push([(Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3]); }
  SMOKE.push({ x, y, z, n, ph, sp, off, pts: null });
}
function smokeCloud(T) {
  let n = 0;
  for (const s of SMOKE) n += s.n;
  if (!n) return null;
  const pos = new Float32Array(n * 3);
  let i = 0;
  for (const s of SMOKE) for (let k = 0; k < s.n; k++) { pos[i * 3] = s.x; pos[i * 3 + 1] = s.y; pos[i * 3 + 2] = s.z; i++; }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = new T.PointsMaterial({ map: smokeTex(T), color: 0xcfc8bc, size: 1.1, sizeAttenuation: true, transparent: true, opacity: 0.30, depthWrite: false });
  const p = new T.Points(g, m); p.frustumCulled = false;
  let i2 = 0;
  for (const s of SMOKE) { s.pts = p; s.base = i2; i2 += s.n; }
  return p;
}
// caller drives this from the mission tick: smoke keeps rising, nothing else moves
export function anim(t) {
  for (const s of SMOKE) {
    if (!s.pts || !s.pts.parent) continue;
    const a = s.pts.geometry.attributes.position;
    for (let k = 0; k < s.n; k++) {
      const u = (t * s.sp[k] + s.ph[k]) % 1;
      a.setX(s.base + k, s.x + s.off[k][0] * (0.4 + u));
      a.setY(s.base + k, s.y + u * 1.7);
      a.setZ(s.base + k, s.z + s.off[k][1] * (0.4 + u));
    }
    a.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ cart cargo
// Beer crates from the kho stacked on the cart front (the procedural boxes they
// replace read as coloured blocks). Async: the cart shows without them if loading
// ever fails.
export function cartCargo(T) {
  const g = new T.Group();
  if (!mu) return g;
  mu.get('kho/bom_bia', (root) => {
    if (!root || !g.parent) return;
    for (const [x, z, ry] of [[-0.26, 1.16, 0.12], [0.26, 1.14, -0.2]]) {
      const c = root.clone(true);
      c.position.set(x, 0.57, z); c.rotation.y = ry;
      g.add(c);
    }
  });
  mu.get('kho/coc_bia', (root) => {
    if (!root || !g.parent) return;
    root.position.set(-0.26, 1.17, 1.16);
    g.add(root);
  });
  return g;
}

// ------------------------------------------------------------------ Beo's house
// A tube house from the kho stands in for the door front: the caller positions the
// group so the facade sits just behind the procedural door frame. The kho's own
// chum + chair join at the doorstep so the front reads lived-in.
export function tubeHouse(T) {
  const g = new T.Group();
  if (!mu) return g;
  mu.get('kho/nha_ong3', (root) => {
    if (!root || !g.parent) return;
    const bb = new T.Box3().setFromObject(root);
    root.position.y = -bb.min.y;
    g.add(root);
    // doorstep props sit just in front of the facade; model front assumed +Z, verify in shots
    const fz = bb.max.z + 0.15;
    mu.get('kho/chum_cu', (jar) => {
      if (!jar || !g.parent) return;
      const a = jar.clone(true), b = jar.clone(true);
      a.position.set(-1.15, 0, fz + 0.55); a.rotation.y = 0.3;
      b.position.set(1.2, 0, fz + 0.5); b.rotation.y = -0.4;
      g.add(a, b);
    });
    mu.get('kho/ghe_do', (chair) => {
      if (!chair || !g.parent) return;
      chair.position.set(0.55, 0, fz + 0.65); chair.rotation.y = 2.6;
      g.add(chair);
    });
  });
  return g;
}

// ------------------------------------------------------------------ route dressing
// Everything the kho has that says "Hanoi alley at night", instanced along the route:
// string lights crossing overhead, tube-house power poles, food carts with cooking
// smoke, jars, plastic chairs, gas cylinders, crates. All async and guarded: if a
// load fails the route simply stays as it was.
export function dress(T, rt, y, K) {
  const M = arm(K.ctx);
  const G = new T.Group();
  GLOW.length = 0; SMOKE.length = 0; STRAND.length = 0;
  const L = rt.L;
  const right = (hd) => ({ x: -Math.cos(hd), z: Math.sin(hd) });
  const gy = (x, z) => { try { return (K.ctx.city && K.ctx.city.groundY(x, z)) || y; } catch (e) { return y; } };
  // instanced set: list of {s, lat, dy, ry, sc}; one draw call per name
  const put = (name, list, opts, fix) => {
    if (!list.length) return;
    M.inst(name, list.length, opts).then((set) => {
      if (!set || !G.parent) return;
      const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3();
      list.forEach((q, i) => {
        const p = rt.at(q.s), r = right(p.hd);
        const x = p.x + r.x * q.lat, z = p.z + r.z * q.lat;
        P.set(x, gy(x, z) + (q.dy || 0), z);
        E.set(0, q.ry, 0); Q.setFromEuler(E);
        S.setScalar(q.sc || 1);
        set.set(i, M4.compose(P, Q, S));
      });
      set.flush();
      if (fix) fix(set);
      G.add(set.group);
    });
  };
  // one unique prop by name at a few spots (gets, not insts)
  const one = (name, s, lat, ry, dy) => {
    M.get(name, (root) => {
      if (!root || !G.parent) return;
      const p = rt.at(s), r = right(p.hd);
      const x = p.x + r.x * lat, z = p.z + r.z * lat;
      const bb = new T.Box3().setFromObject(root);
      root.position.set(x, gy(x, z) + (dy || 0) - bb.min.y, z);
      root.rotation.y = ry;
      G.add(root);
    });
  };
  const slots = [];
  for (let s = 6, i = 0; s < L - 10; s += 7.5, i++) slots.push({ s, i, side: i % 2 ? 1 : -1 });
  const pick = (mod, rem) => slots.filter((q) => q.i % mod === rem);
  const chairRy = (q) => { const p = rt.at(q.s), r = right(p.hd); return Math.atan2(-r.x * q.side, -r.z * q.side); };
  const at = (q, lat, extra) => ({ s: q.s, lat: lat * q.side, ry: (extra || 0) + chairRy(q), dy: 0 });
  put('kho/ghe_do', pick(2, 0).map((q) => at(q, 3.1)), { bake: true });
  put('kho/ghe_tua', pick(4, 1).map((q) => at(q, 3.3, 0.7)), { bake: true });
  put('kho/chum_cu', pick(6, 2).map((q) => at(q, 3.5, 0.2)), { bake: true });
  put('kho/chum_lam', pick(6, 4).map((q) => at(q, 3.2, -0.3)), { bake: true });
  put('kho/binh_ga', pick(5, 3).map((q) => at(q, 3.0, 0.5)), { bake: true });
  put('kho/bom_bia', pick(4, 2).map((q) => at(q, 3.4, 0.1)), { bake: true });
  put('kho/thung_go', pick(8, 5).map((q) => at(q, 3.6, 0.4)), { bake: true });
  put('kho/thung_xop', pick(9, 7).map((q) => at(q, 3.3, -0.6)), { bake: true });
  put('kho/non_la', pick(11, 9).map((q) => at(q, 3.1, 0.9)), { bake: true });
  put('kho/gieng', pick(10, 6).slice(0, 3).map((q) => at(q, 3.8, 0.8)), { bake: true });
  // power poles: wires run ALONG the street, alternating sides
  const poles = [];
  for (let s = 20, i = 0; s < L - 12; s += 38, i++) {
    const p = rt.at(s), r = right(p.hd), side = i % 2 ? 1 : -1;
    const tx = Math.sin(p.hd), tz = Math.cos(p.hd);
    poles.push({ s, lat: side * 4.6, ry: Math.atan2(-tz, tx), dy: 0 });
  }
  put('kho/cot_dien', poles, { bake: true });
  // string lights: two 4 m strands per crossing span the road at awning height
  const lights = [];
  for (let s = 10; s < L - 6; s += 15) {
    for (const lat of [-2.0, 2.0]) {
      const p = rt.at(s), r = right(p.hd);
      lights.push({ s, lat, ry: Math.atan2(-r.z, r.x), dy: 3.6 });   // above eye line: passing
    }
    // warm points along the sag instead of the GLB bulbs: the GLB bulbs are
    // low-poly emissive spheres and fill the frame when the camera passes under
    const p0 = rt.at(s), r0 = right(p0.hd);
    for (let t = 0; t <= 4; t++) {
      const lat = -2.0 + t * 1.0, sag = 0.45 * Math.sin((Math.PI * t) / 4);
      const sx = p0.x + r0.x * lat, sz = p0.z + r0.z * lat;
      strandAt(sx, gy(sx, sz) + 3.6 - sag, sz);
    }
  }
  put('kho/den_day', lights, { bake: false }, (set) => {
    // hide the GLB emissive bulb meshes (up close they read as giant flat discs);
    // the strandAt points above carry the warm light instead, cable stays as wire
    set.group.traverse((o) => {
      const m = o.material;
      if (o.isInstancedMesh && m && m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.1) o.visible = false;
    });
  });
  // food carts with a cook's smoke rising off the pot
  const carts = [[L * 0.16, -3.7], [L * 0.47, 3.7], [L * 0.78, -3.7]];
  for (const [s, lat] of carts) {
    const p = rt.at(s), r = right(p.hd);
    const x = p.x + r.x * lat, z = p.z + r.z * lat;
    one('kho/xe_day_quan', s, lat, Math.atan2(-r.z, r.x) + (lat < 0 ? 0 : Math.PI), 0);
    smokeAt(x, gy(x, z) + 1.5, z);
    glowAt(x, gy(x, z) + 1.8, z);
  }
  one('kho/cho_rau', L * 0.33, 4.1, 0.4, 0);
  one('shiba', L * 0.28, 3.0, 2.2, 0);        // shiba lives in muon root, not kho/
  one('shiba', L * 0.64, -3.0, -0.9, 0);
  const gc = glowCloud(T, 0.55, 0.3, GLOW);
  if (gc) G.add(gc);
  const stc = glowCloud(T, 0.3, 0.8, STRAND);   // small warm dots riding the den_day cable
  if (stc) G.add(stc);
  const sc = smokeCloud(T);
  if (sc) G.add(sc);
  return G;
}