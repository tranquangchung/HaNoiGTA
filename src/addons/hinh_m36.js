// hinh_m36.js — ch8m36 "Kho báu Hồ Tây": the LOOK of the lake slice, split out of
// tro_khobau.js so the rules file stays about rules. Site space: x = screen-right,
// y = up from the lake bed, z = towards camera (water sheet at z=-1.3, items at z=0).
// Everything is geometry + canvas textures; NO real lights are added (unlit/emissive
// materials only). Geometries and textures are cached at module level and shared
// across replays, so enter/exit cycles do not grow GPU memory.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const GEO = {}, TEX = {};
const rnd = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
function makeTex(K, key, w, h, draw) {
  if (TEX[key]) return TEX[key];
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new K.THREE.CanvasTexture(cv);
  if (K.THREE.SRGBColorSpace) t.colorSpace = K.THREE.SRGBColorSpace;
  TEX[key] = t; return t;
}
function geo(key, make) { if (!GEO[key]) GEO[key] = make(); return GEO[key]; }
const lam = (T, col, glow, ei) => new T.MeshLambertMaterial({ color: col, emissive: glow === undefined ? col : glow, emissiveIntensity: ei == null ? 0.35 : ei });
const basic = (T, col, op, blend) => new T.MeshBasicMaterial({ color: col, transparent: op < 1, opacity: op, blending: blend || T.NormalBlending, depthWrite: op >= 1 });
// build a transformed copy of a geometry (so multi-part items merge into one draw)
function put2(g, x, y, z, rx, ry, rz) {
  if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
  g.translate(x, y, z); return g;
}

// ---------------------------------------------------------------- canvas sheets
// water: deep teal gradient with horizontal ripple streaks and a lighter top band
export function waterTex(K) {
  return makeTex(K, 'water', 64, 512, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#7fd9e4'); g.addColorStop(0.18, '#43b3c9'); g.addColorStop(0.55, '#1e7f9d'); g.addColorStop(1, '#0d3d55');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const r = rnd(11);
    for (let i = 0; i < 90; i++) {                       // ripple streaks, wider near the top
      const y = r() * H, w = 6 + r() * 40, x = r() * W, h = 1 + r() * 2.5;
      c.fillStyle = 'rgba(255,255,255,' + (0.05 + r() * 0.10) * (1 - y / H) + ')';
      c.fillRect(x, y, w, h);
      c.fillStyle = 'rgba(10,50,70,' + (0.04 + r() * 0.08) * (y / H) + ')';
      c.fillRect(r() * W, y + 3, 8 + r() * 30, 1.5);
    }
  });
}
// lake bed: wet sand, mud patches, pebbles, a few shards of tile
export function bedTex(K) {
  return makeTex(K, 'bed', 512, 128, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#8f7a4e'); g.addColorStop(0.4, '#a88a55'); g.addColorStop(1, '#6d5a38');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const r = rnd(23);
    for (let i = 0; i < 60; i++) {
      c.fillStyle = ['rgba(90,70,40,0.25)', 'rgba(190,160,100,0.20)', 'rgba(60,80,60,0.18)'][i % 3];
      c.beginPath(); c.ellipse(r() * W, r() * H, 8 + r() * 30, 3 + r() * 8, r(), 0, 7); c.fill();
    }
    for (let i = 0; i < 120; i++) {
      c.fillStyle = 'rgba(230,210,160,' + (0.15 + r() * 0.25) + ')';
      c.beginPath(); c.arc(r() * W, r() * H, 0.8 + r() * 2.2, 0, 7); c.fill();
    }
  });
}
// far backdrop band: Hanoi skyline silhouettes + tree line, drawn once over 1024x256
export function backTex(K) {
  return makeTex(K, 'back', 1024, 256, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    const r = rnd(31);
    c.fillStyle = 'rgba(120,150,170,0.55)';              // hazy far blocks
    for (let i = 0; i < 26; i++) {
      const w = 26 + r() * 60, h = 40 + r() * 110, x = r() * W;
      c.fillRect(x, H - 96 - h, w, h);
    }
    c.fillStyle = 'rgba(84,116,138,0.85)';               // nearer blocks with lit windows
    for (let i = 0; i < 22; i++) {
      const w = 30 + r() * 70, h = 30 + r() * 90, x = r() * W, top = H - 78 - h;
      c.fillRect(x, top, w, h + 78);
      c.fillStyle = 'rgba(255,224,130,0.5)';
      for (let wy = top + 8; wy < H - 84; wy += 12) for (let wx = x + 5; wx < x + w - 6; wx += 10) if (r() < 0.28) c.fillRect(wx, wy, 4, 5);
      c.fillStyle = 'rgba(84,116,138,0.85)';
    }
    for (let i = 0; i < 90; i++) {                       // tree line along the shore
      const x = r() * W, s = 8 + r() * 16;
      c.fillStyle = ['rgba(46,110,66,0.95)', 'rgba(62,130,78,0.95)', 'rgba(38,96,58,0.95)'][i % 3];
      c.beginPath(); c.arc(x, H - 60 - r() * 10, s, 0, 7); c.fill();
    }
    c.fillStyle = 'rgba(52,120,72,1)'; c.fillRect(0, H - 62, W, 62);
  });
}
// wood planks for the boat hull
export function woodTex(K) {
  return makeTex(K, 'wood', 256, 128, (c, W, H) => {
    c.fillStyle = '#8a5a32'; c.fillRect(0, 0, W, H);
    const r = rnd(41);
    for (let p = 0; p < 4; p++) {
      const y = p * 32;
      c.fillStyle = p % 2 ? '#7c4f2b' : '#916139'; c.fillRect(0, y, W, 32);
      c.fillStyle = 'rgba(40,22,10,0.55)'; c.fillRect(0, y + 30, W, 2);
      for (let i = 0; i < 14; i++) {                     // grain
        c.fillStyle = 'rgba(60,34,16,' + (0.10 + r() * 0.16) + ')';
        c.fillRect(r() * W, y + 3 + r() * 26, 20 + r() * 70, 1.4);
      }
      for (let i = 0; i < 5; i++) {                      // nail heads
        c.fillStyle = 'rgba(30,30,34,0.8)';
        c.beginPath(); c.arc(12 + r() * (W - 24), y + 6 + r() * 20, 1.6, 0, 7); c.fill();
      }
    }
  });
}

// ---------------------------------------------------------------- lake diorama
export function buildLake(T, K, root, SURF) {
  const L = {};
  const put = (m, x, y, z) => { m.position.set(x, y, z || 0); root.add(m); return m; };
  // backdrop: one wide hazy band closes the horizon at every screen edge
  const bk = put(new T.Mesh(new T.PlaneGeometry(96, 24), new T.MeshBasicMaterial({ map: backTex(K), transparent: true, depthWrite: false })), 0, SURF + 3.4, -9);
  bk.renderOrder = -2;
  // water sheet, wide enough that no city grass shows at the sides
  const wt = waterTex(K); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(3, 1);
  L.wt = wt;
  L.water = put(new T.Mesh(new T.PlaneGeometry(96, SURF), new T.MeshBasicMaterial({ map: wt })), 0, SURF / 2, -1.3);
  // two shimmer strips sliding along the surface line (additive so they read at play size)
  L.strips = [0.0, -0.5].map((dy, i) => {
    const s = put(new T.Mesh(new T.PlaneGeometry(30, 0.16), basic(T, 0xeaffff, 0.5, T.AdditiveBlending)), (i ? 8 : -6), SURF + 0.02, -1.25);
    s.renderOrder = 3; return s;
  });
  // bed + near shore
  const bt = bedTex(K);
  put(new T.Mesh(new T.BoxGeometry(96, 0.7, 3), lam(T, 0xb79a62, 0xb79a62, 0.3)), 0, 0.2, -0.2);
  put(new T.Mesh(new T.BoxGeometry(96, 0.5, 9), new T.MeshLambertMaterial({ map: bt })), 0, 0.02, 5.6);
  // stone quays capping both ends of the slice (merged: 1 call per layer)
  const qbox = (w, h, d, y) => [-24, 24].map((x) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, -0.4); return g; });
  put(new T.Mesh(mergeGeometries(qbox(7, 1.5, 2.4, 0.75), false), lam(T, 0x9aa0a8, 0x8d939b, 0.3)), 0, 0, 0);
  put(new T.Mesh(mergeGeometries(qbox(7.4, 0.22, 2.7, 1.6), false), lam(T, 0xb8bec6, 0xaeb4bc, 0.3)), 0, 0, 0);
  const m4 = new T.Matrix4();
  // near shore dressing: pebbles + wet stains — no flat empty sand band
  const peb = new T.InstancedMesh(geo('peb', () => { const g = new T.SphereGeometry(0.16, 7, 5); g.scale(1, 0.55, 0.8); return g; }), lam(T, 0x9a8f7d, 0x7d7361, 0.5), 10);
  for (let i = 0; i < 10; i++) { const s = 0.7 + (i % 4) * 0.3; m4.makeScale(s, s, s); m4.setPosition(-13 + i * 2.9 + (i % 3), 0.32, 2.2 + (i % 5) * 1.1); peb.setMatrixAt(i, m4); }
  root.add(peb);
  const shadTex = makeTex(K, 'shad', 64, 64, (c, W, H) => {
    const g = c.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, W / 2);
    g.addColorStop(0, 'rgba(24,32,22,0.62)'); g.addColorStop(1, 'rgba(24,32,22,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  });
  const stain = new T.InstancedMesh(geo('stain', () => { const g = new T.CircleGeometry(1, 12); g.rotateX(-Math.PI / 2); return g; }), new T.MeshBasicMaterial({ map: shadTex, transparent: true, depthWrite: false }), 3);
  [[-6.5, 3.1, 2.4, 1.4], [2.5, 4.6, 3.0, 1.7], [9.5, 3.3, 2.1, 1.2]].forEach((s, i) => {
    m4.makeScale(s[2], 1, s[3]); m4.setPosition(s[0], 0.3, s[1]); stain.setMatrixAt(i, m4);
  });
  root.add(stain);
  // reed clumps at both ends of the shore
  const rg = mergeGeometries([[-9.5, 3.4], [10.5, 2.8]].flatMap(([cx, cz]) => [0, 1, 2, 3, 4].map((j) => {
    const g = new T.ConeGeometry(0.045, 1.4 + (j % 3) * 0.4, 4);
    g.rotateZ((j - 2) * 0.13); g.translate(cx + (j - 2) * 0.17, 0.28 + (1.4 + (j % 3) * 0.4) / 2, cz + (j % 2) * 0.2);
    return g;
  })), false);
  put(new T.Mesh(rg, lam(T, 0x3d7a44, 0x2a5a32, 0.5)), 0, 0, 0);
  // weeds along the bed
  const weed = new T.InstancedMesh(geo('weed', () => new T.ConeGeometry(0.1, 1, 5)), lam(T, 0x2f8a4d, 0x1c5a30, 0.5), 44);
  for (let i = 0; i < 44; i++) { const hh = 0.5 + (i * 37 % 10) / 9; m4.makeScale(1, hh, 1); m4.setPosition(-21 + i * 0.98 + (i % 3) * 0.2, 0.5 + hh / 2, -0.9); weed.setMatrixAt(i, m4); }
  root.add(weed);
  // duckweed: squashed pads riding the surface line — flat circles are edge-on to this camera
  L.bei = new T.InstancedMesh(geo('bei', () => { const g = new T.SphereGeometry(0.3, 7, 5); g.scale(1.15, 0.3, 0.6); return g; }), lam(T, 0x4faf5e, 0x2c7a3c, 0.45), 16);
  for (let i = 0; i < 16; i++) { const s = 0.7 + (i % 4) * 0.25; m4.makeScale(s, s, s); m4.setPosition(-16 + i * 2.1 + (i % 5) * 0.7, SURF + 0.06, -0.55); L.bei.setMatrixAt(i, m4); }
  root.add(L.bei);
  // sunken light shafts (merged: static relative to each other, 1 call)
  L.rays = [put(new T.Mesh(mergeGeometries([-6, 1.5, 8].map((x, i) => {
    const g = new T.PlaneGeometry(1.6 + i * 0.5, SURF - 0.6);
    g.rotateZ(0.16 - i * 0.13); g.translate(x, SURF / 2 - 0.2, -0.5); return g;
  }), false), basic(T, 0xcfeef7, 0.07, T.AdditiveBlending)), 0, 0, 0)];
  L.rays[0].renderOrder = 4;
  // drifting motes in the water
  L.speck = new T.InstancedMesh(geo('speck', () => new T.SphereGeometry(0.035, 5, 4)), basic(T, 0xbfeaf2, 0.5), 26);
  L.speckD = [];
  for (let i = 0; i < 26; i++) L.speckD.push({ x: -14 + (i * 53 % 280) / 10, y: 0.8 + (i * 31 % 60) / 10, v: 0.12 + (i % 5) * 0.05 });
  root.add(L.speck);
  // murk: depth tint in front of the sunken junk, clear near the surface
  const mk = makeTex(K, 'murk', 8, 128, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(13,61,85,0)'); g.addColorStop(0.55, 'rgba(13,61,85,0.22)'); g.addColorStop(1, 'rgba(8,42,60,0.5)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  });
  const murk = put(new T.Mesh(new T.PlaneGeometry(96, SURF), new T.MeshBasicMaterial({ map: mk, transparent: true, depthWrite: false })), 0, SURF / 2, 0.62);
  murk.renderOrder = 6;
  // fish: ONE instanced mesh (per-instance colour) so 5 swimmers cost 1 draw call
  const fg = mergeGeometries([
    (() => { const s = new T.SphereGeometry(0.24, 10, 8); s.scale(1.5, 0.8, 0.5); return s; })(),
    (() => { const t = new T.ConeGeometry(0.18, 0.34, 4); t.rotateZ(-Math.PI / 2); t.translate(-0.45, 0, 0); return t; })(),
  ], false);
  const cols = [0xffa94d, 0xe8edf4, 0xff7f7f, 0xffd43b, 0x9fe8ff];
  L.fishIM = new T.InstancedMesh(fg, new T.MeshBasicMaterial({ color: 0xffffff }), 5);
  L.fishIM.frustumCulled = false; root.add(L.fishIM);
  const FD = cols.map((col, i) => ({ x: -9 + i * 5, y: 2.2 + (i % 3) * 1.35, v: (i % 2 ? -1 : 1) * (0.8 + i * 0.3), c: new T.Color(col) }));
  FD.forEach((d, i) => L.fishIM.setColorAt(i, d.c));
  const fm = new T.Matrix4(), fq = new T.Quaternion(), fe = new T.Euler(), fs = new T.Vector3(1, 1, 1), fp = new T.Vector3();
  L.stepFish = (time, h) => {
    FD.forEach((d, i) => {
      d.x += d.v * h; if (Math.abs(d.x) > 12) d.x = -Math.sign(d.v) * 12;
      d.y += Math.sin(time * 2 + d.v * 9) * 0.002;
      fe.set(0, d.v > 0 ? 0 : Math.PI, 0); fq.setFromEuler(fe); fp.set(d.x, d.y, -0.8);
      L.fishIM.setMatrixAt(i, fm.compose(fp, fq, fs));
    });
    L.fishIM.instanceMatrix.needsUpdate = true;
  };
  L.stepFish(0, 0);
  return L;
}

// ---------------------------------------------------------------- wooden boat + winch
export function buildBoat(T, K, root, SURF, PIV) {
  const B = {};
  const boat = B.boat = new T.Group(); boat.position.set(0, SURF, 0); root.add(boat);
  const wt = woodTex(K);
  // hull + raised bow/stern share the wood texture: merge into 1 call
  boat.add(new T.Mesh(mergeGeometries([
    (() => { const g = new T.BoxGeometry(5.4, 0.8, 1.5); g.translate(0, 0.16, 0); return g; })(),
    (() => { const g = new T.BoxGeometry(0.9, 0.62, 1.5); g.rotateZ(-0.35); g.translate(2.9, 0.5, 0); return g; })(),
    (() => { const g = new T.BoxGeometry(0.9, 0.62, 1.5); g.rotateZ(0.35); g.translate(-2.9, 0.5, 0); return g; })(),
  ], false), new T.MeshLambertMaterial({ map: wt })));
  // gunwales (both sides, same wood): 1 call
  boat.add(new T.Mesh(mergeGeometries([0.72, -0.72].map((z) => {
    const g = new T.BoxGeometry(5.4, 0.14, 0.12); g.translate(0, 0.6, z); return g;
  }), false), lam(T, 0x6d4423, 0x6d4423, 0.3)));
  const deck = new T.Mesh(geo('deck', () => new T.BoxGeometry(4.8, 0.08, 1.3)), lam(T, 0xc9a06a, 0xc9a06a, 0.35));
  deck.position.y = 0.56; boat.add(deck);
  // A-frame winch (tời): the drum sits at the rope pivot height and spins while the rope runs
  // A-frame legs + flag pole: one grey metal material, merged into 1 call
  boat.add(new T.Mesh(mergeGeometries([
    (() => { const g = new T.CylinderGeometry(0.06, 0.07, 1.7, 7); g.rotateZ(0.42); g.translate(0.5, 0.95, -0.2); return g; })(),
    (() => { const g = new T.CylinderGeometry(0.06, 0.07, 1.7, 7); g.rotateZ(-0.42); g.translate(-0.5, 0.95, -0.2); return g; })(),
    (() => { const g = new T.CylinderGeometry(0.03, 0.03, 1.5, 6); g.translate(-2.2, 1.3, 0); return g; })(),
  ], false), lam(T, 0x8d939b, 0x8d939b, 0.35)));
  const drum = B.drum = new T.Mesh(geo('drum', () => { const g = new T.CylinderGeometry(0.28, 0.28, 0.62, 12); g.rotateZ(Math.PI / 2); return g; }), lam(T, 0xd9480f, 0xd9480f, 0.4));
  drum.position.set(0, PIV.y - SURF, -0.1); boat.add(drum);
  const crank = new T.Mesh(geo('crank', () => new T.BoxGeometry(0.06, 0.44, 0.06)), lam(T, 0xc8ccd2, 0xc8ccd2, 0.4));
  crank.position.set(0.36, PIV.y - SURF, 0.2); B.crank = crank; boat.add(crank);
  // pennant on the stern: something moving in the background (pole merged above)
  const flag = B.flag = new T.Mesh(geo('flag', () => { const g = new T.BufferGeometry(); const p = new Float32Array([0, 0, 0, 0.85, 0.16, 0, 0, 0.34, 0]); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex([0, 1, 2]); g.computeVertexNormals(); return g; }), new T.MeshBasicMaterial({ color: 0xffd166, side: T.DoubleSide }));
  flag.position.set(-2.2, 1.75, 0); boat.add(flag);
  // soft shadow on the water under the hull
  const sh = new T.Mesh(geo('shad', () => { const g = new T.CircleGeometry(1, 18); g.scale(2.9, 0.5, 1); return g; }), basic(T, 0x0a2c3e, 0.3));
  sh.position.set(0, -0.28, -1.2); sh.renderOrder = 1; boat.add(sh);
  return B;
}

// rope + hook: thicker rope and a claw big enough to read at play size
export function makeHook(T, root) {
  const H = {};
  H.rope = new T.Mesh(geo('rope', () => new T.CylinderGeometry(0.05, 0.05, 1, 5)), lam(T, 0xE8C07A, 0xE8C07A, 0.45));
  root.add(H.rope);
  const hook = H.hook = new T.Group(); root.add(hook);
  // ball + claw + barb: one silver material, merged into 1 call
  hook.add(new T.Mesh(mergeGeometries([
    new T.SphereGeometry(0.15, 8, 6),
    (() => { const g = new T.TorusGeometry(0.3, 0.07, 8, 16, Math.PI * 1.35); g.rotateZ(Math.PI * 0.82); g.translate(0, -0.34, 0); return g; })(),
    (() => { const g = new T.ConeGeometry(0.09, 0.26, 6); g.rotateZ(-0.7); g.translate(0.22, -0.5, 0); return g; })(),
  ], false), lam(T, 0xE6ECF2, 0xE6ECF2, 0.5)));
  return H;
}

// ---------------------------------------------------------------- item field
// One InstancedMesh per (kind, material slot): every item of a kind shares one
// matrix, sub-parts are baked into the geometry. ~13 draw calls for the whole lake.
const MAXI = 34;
function itemGeos(T) {
  const G = GEO;
  if (G.iDep) return G;
  // dép: sole + strap
  G.iDep = [
    put2(new T.BoxGeometry(0.86, 0.09, 0.4), 0, 0, 0),
    put2(new T.TorusGeometry(0.3, 0.06, 6, 12, Math.PI), 0, 0.06, 0, 0, 0, 0),
  ];
  // lotô: tyre + valve
  G.iLot = [
    new T.TorusGeometry(0.55, 0.17, 8, 16),
    put2(new T.BoxGeometry(0.1, 0.22, 0.1), 0.55, 0.16, 0),
  ];
  // xe đạp: frame (red) / wheels+seat (dark) / bars+basket (grey)
  const fr = [];
  for (const a of [[0, 0.5, 0.9], [0.45, 0.75, -0.5], [-0.45, 0.75, 0.5]]) fr.push(put2(new T.CylinderGeometry(0.045, 0.045, a[2], 5), a[0], a[1], 0, 0, 0, Math.PI / 2 - a[2] * 0 + (a[0] > 0 ? -0.5 : 0.5)));
  const wh = [put2(new T.TorusGeometry(0.44, 0.05, 6, 16), -0.6, 0.44, 0), put2(new T.TorusGeometry(0.44, 0.05, 6, 16), 0.6, 0.44, 0), put2(new T.BoxGeometry(0.3, 0.09, 0.16), -0.15, 1.02, 0)];
  const br = [put2(new T.CylinderGeometry(0.04, 0.04, 0.5, 5), 0.78, 1.05, 0, 0, 0, 0.3), put2(new T.BoxGeometry(0.3, 0.24, 0.24), 0.86, 0.72, 0)];
  G.iXd = [mergeGeometries(fr, false), mergeGeometries(wh, false), mergeGeometries(br, false)];
  // điện thoại: body (dark) + screen (glow, flickers)
  G.iDt = [
    put2(new T.BoxGeometry(0.34, 0.62, 0.08), 0, 0, 0),
    put2(new T.BoxGeometry(0.27, 0.5, 0.03), 0, 0.02, 0.05),
  ];
  // thoi vàng: three ingots merged, one gold material
  const go = [];
  for (let i = 0; i < 3; i++) {
    const b = new T.BoxGeometry(0.7 - i * 0.12, 0.2, 0.34 - i * 0.05);
    go.push(put2(b, (i - 1) * 0.1, 0.1 + i * 0.2, 0, 0, (i - 1) * 0.4, 0));
  }
  G.iVang = [mergeGeometries(go, false)];
  // két: body+door (one dark green) + dial/handle (gold)
  G.iKet = [
    mergeGeometries([
      new T.BoxGeometry(1.1, 0.95, 0.7),
      put2(new T.CylinderGeometry(0.3, 0.3, 0.06, 12), 0, 0, 0.38, Math.PI / 2, 0, 0),
    ], false),
    mergeGeometries([
      put2(new T.CylinderGeometry(0.12, 0.12, 0.08, 10), 0, 0.18, 0.42, Math.PI / 2, 0, 0),
      put2(new T.BoxGeometry(0.34, 0.07, 0.07), 0, -0.3, 0.4),
    ], false),
  ];
  G.iDepMat = [lam(T, 0x6b4a2f, 0x6b4a2f, 0.35), lam(T, 0xd9480f, 0xd9480f, 0.4)];
  G.iLotMat = [lam(T, 0x23272e, 0x23272e, 0.4), lam(T, 0xffd166, 0xffd166, 0.5)];
  G.iXdMat = [lam(T, 0xe03131, 0xe03131, 0.45), lam(T, 0x2b3038, 0x2b3038, 0.4), lam(T, 0xaeb6c0, 0xaeb6c0, 0.45)];
  G.iDtMat = [lam(T, 0x1f2937, 0x1f2937, 0.4), new T.MeshLambertMaterial({ color: 0x9be8ff, emissive: 0x59d8ff, emissiveIntensity: 1.1 })];
  G.iVangMat = [lam(T, 0xffc53d, 0xffa800, 0.85)];
  G.iKetMat = [lam(T, 0x2f6e4e, 0x2f6e4e, 0.4), lam(T, 0xffc53d, 0xffa800, 0.8)];
  return G;
}
export function buildItems(T, root) {
  const G = itemGeos(T);
  const F = { mats: { dt: G.iDtMat[1] }, im: {} };
  const mk = (kind, geos, mats) => {
    F.im[kind] = geos.map((g, i) => {
      const m = new T.InstancedMesh(g, mats[i], MAXI);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.frustumCulled = false;
      root.add(m); return m;
    });
  };
  mk('dep', G.iDep, G.iDepMat); mk('lot', G.iLot, G.iLotMat); mk('xd', G.iXd, G.iXdMat);
  mk('dt', G.iDt, G.iDtMat); mk('vang', G.iVang, G.iVangMat); mk('ket', G.iKet, G.iKetMat);
  // sparkles over the precious stuff
  F.spark = new T.InstancedMesh(geo('spark', () => new T.OctahedronGeometry(0.09)), basic(T, 0xfff3b0, 0.95, T.AdditiveBlending), MAXI * 2);
  F.spark.frustumCulled = false; root.add(F.spark);
  const m4 = new T.Matrix4(), m0 = new T.Matrix4().makeScale(0, 0, 0), sm = new T.Matrix4();
  F.set = (items, t, hold) => {
    const cnt = {};
    F.mats.dt.emissiveIntensity = 0.7 + 0.5 * Math.sin(t * 9);      // screen flicker
    for (const it of items) cnt[it.k] = (cnt[it.k] || 0);          // items carry .k (see tro_khobau layout)
    for (const kind in F.im) cnt[kind] = cnt[kind] || 0;
    let sp = 0;
    for (const it of items) {
      const list = F.im[it.k]; if (!list) continue;
      const i = cnt[it.k]++;
      if (i >= MAXI) continue;
      if (it.got) { for (const m of list) m.setMatrixAt(i, m0); continue; }
      m4.makeTranslation(it.x, it.y, it === hold ? 0.3 : 0);
      for (const m of list) m.setMatrixAt(i, m4);
      if ((it.k === 'vang' || it.k === 'ket') && it !== hold && sp < MAXI * 2) {
        for (let s = 0; s < 2; s++) {
          const p = 0.7 + 0.5 * Math.sin(t * 3 + i * 2 + s * 3);
          sm.makeScale(p, p, p);
          sm.setPosition(it.x + (s ? 0.5 : -0.45), it.y + (s ? 0.75 : 0.35), 0.25);
          F.spark.setMatrixAt(sp++, sm);
        }
      }
    }
    for (const kind in F.im) {
      const n = Math.min(cnt[kind] || 0, MAXI);
      // count=0 alone still costs a draw call — hide the whole mesh when empty
      for (const m of F.im[kind]) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
    }
    F.spark.count = sp;
    F.spark.visible = sp > 0;
    F.spark.instanceMatrix.needsUpdate = true;
  };
  return F;
}

// ---------------------------------------------------------------- small props
// nón lá for Phế Lu, glued to the head bone
export function hatOn(T, qx) {
  const head = qx.getObjectByName('Head') || qx.getObjectByName('Neck');
  if (!head) return;
  const hat = new T.Group();
  const brim = new T.Mesh(geo('brim', () => new T.ConeGeometry(0.46, 0.14, 14)), lam(T, 0xd8b874, 0xd8b874, 0.4));
  hat.add(brim);
  const band = new T.Mesh(geo('band', () => new T.TorusGeometry(0.2, 0.03, 5, 12)), lam(T, 0xd9480f, 0xd9480f, 0.45));
  band.rotation.x = Math.PI / 2; band.position.y = -0.06; hat.add(band);
  // the head bone carries scale 100 (story_cast.js): compensate like the cast rings
  hat.scale.setScalar(0.01);
  hat.position.set(0, 0.0016, 0); hat.rotation.z = 0.06;
  head.add(hat);
}
// countdown clock floating above the boat; blinks red in the last 10s
export function makeClock(T, root, SURF) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 80;
  const c = cv.getContext('2d');
  const tex = new T.CanvasTexture(cv);
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(2.6, 1.6, 1); sp.position.set(0, SURF + 3.4, 0.6); sp.renderOrder = 8;
  root.add(sp);
  let shown = -1;
  return {
    sp,
    set(left, t) {
      const n = Math.max(0, Math.ceil(left));
      const red = left <= 10;
      const blink = red && Math.sin(t * 10) > 0;
      if (n === shown && !(red && blink)) return;
      shown = n;
      c.clearRect(0, 0, 128, 80);
      c.fillStyle = 'rgba(10,20,30,0.72)';
      c.beginPath(); c.roundRect(6, 8, 116, 56, 14); c.fill();
      c.strokeStyle = blink ? '#ff3b3b' : '#ffd166'; c.lineWidth = 4; c.stroke();
      c.fillStyle = blink ? '#ff5252' : '#fff';
      c.font = 'bold 40px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(n), 64, 38);
      tex.needsUpdate = true;
    },
  };
}
// splash rings when something breaks the surface
export function makeRings(T, root, SURF) {
  const R = { pool: [] };
  for (let i = 0; i < 6; i++) {
    const m = new T.Mesh(geo('ring', () => { const g = new T.RingGeometry(0.42, 0.56, 18); g.rotateX(-Math.PI / 2); return g; }), basic(T, 0xd8f6fb, 0.9));
    m.position.set(0, SURF + 0.06, 0); m.renderOrder = 5; m.visible = false;
    root.add(m); R.pool.push({ m, life: 0 });
  }
  R.at = (x) => {
    const p = R.pool.find(q => q.life <= 0) || R.pool[0];
    p.life = 1; p.m.visible = true; p.m.position.x = x;
  };
  R.update = (h) => {
    for (const p of R.pool) {
      if (p.life <= 0) continue;
      p.life -= h * 1.4;
      if (p.life <= 0) { p.m.visible = false; continue; }
      const s = 0.4 + (1 - p.life) * 2.4;
      p.m.scale.set(s, 1, s);
      p.m.material.opacity = p.life * 0.9;
    }
  };
  return R;
}

// small catch label floating above the boat — keeps hit feedback off the art
export function makePop(T, root, SURF) {
  const P = { pool: [] };
  for (let i = 0; i < 3; i++) {
    const cv = document.createElement('canvas'); cv.width = 192; cv.height = 56;
    const tex = new T.CanvasTexture(cv);
    const m = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    m.scale.set(1.9, 0.55, 1); m.visible = false; m.renderOrder = 6;
    root.add(m); P.pool.push({ cv, c: cv.getContext('2d'), tex, m, life: 0, x: 0 });
  }
  P.show = (text, col) => {
    const p = P.pool.find(q => q.life <= 0) || P.pool[0];
    const c = p.c; c.clearRect(0, 0, 192, 56);
    c.font = '800 30px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 6; c.strokeStyle = 'rgba(10,25,35,0.85)'; c.strokeText(text, 96, 28);
    c.fillStyle = col || '#ffe14a'; c.fillText(text, 96, 28);
    p.tex.needsUpdate = true;
    p.life = 1; p.m.visible = true;
  };
  P.step = (h, x) => {
    for (const p of P.pool) {
      if (p.life <= 0) continue;
      p.life -= h * 1.1;
      if (p.life <= 0) { p.m.visible = false; continue; }
      p.m.position.set(x, SURF + 1.9 + (1 - p.life) * 0.7, 0.6);
      p.m.material.opacity = Math.min(1, p.life * 2.2);
    }
  };
  return P;
}