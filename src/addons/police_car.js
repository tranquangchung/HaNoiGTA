// police_car.js — code155 VÒNG 2 ("xe công an trắng bệch"): ONE shared police
// pickup for 4-5★ chaser cars (34_police buildCar), roadblock cars (pursuit)
// and breathalyzer checkpoints (life). Source: mau/ban_tai.glb (TSB3DMODELS,
// CC BY) copied UNMODIFIED to game/assets/muon/ban_tai.glb — original textures kept
// (glass, lights, grille, tyres, rims). At load we (a) kill the glTF
// emissiveFactor [1,1,1] so nothing self-glows, (b) repaint ONLY the red body
// paint to a light grey-white (max 0xe8) on a canvas, (c) split the 4 wheels
// out of the single mesh so they can roll. Fallback: plain box car, silently.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LEN = 4.6;                     // m — same footprint as the old box car
const FLIP = 0;                      // rotY once the front axis is confirmed
// wheel centres in the mesh's RAW local space (measured off mau/ban_tai.glb;
// render space is (x, z, -y) of raw, ground at y=-29.3, +y_raw = rear):
const WHEELS = [[32.6, -44.0, -18.5], [32.6, 58.0, -18.5], [-32.6, -44.0, -18.5], [-32.6, 58.0, -18.5]];
const WSPH = 11.7;                   // raw units — tyre radius 10.8 + margin
let _T = null, _load = null;

function warm() {
  if (!_load) _load = new GLTFLoader().loadAsync('assets/muon/ban_tai.glb')
    .then((g) => {
      fix(g.scene);
      const ms = [];                            // split wheels once, clones share
      g.scene.traverse((o) => { if (o.isMesh) ms.push(o); });
      for (const o of ms) for (const w of splitWheels(o)) w.__wheel = 1;
      return g.scene;
    })
    .catch(() => null);              // silent: fallback car stays
  return _load;
}

// canvas door skin on transparent, ONE atlas: word lines on top (v 0.4..1),
// blue band below (v 0..0.4). The four per-side decal patches (band + words,
// each raycast onto the door skin at its own height so nothing floats or
// clips) are baked into a single geometry — one draw call, not four (code155
// r2: gpucost budget vs round-1 after).
function doorAtlas() {
  const T = _T, cv = document.createElement('canvas');
  cv.width = 512; cv.height = 160;
  const c = cv.getContext('2d');
  c.clearRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#123f8f';
  c.fillRect(0, 96, 512, 64);
  c.font = 'bold 44px sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('CẢNH SÁT', 256, 26);
  c.fillText('GIAO THÔNG', 256, 70);
  const tx = new T.CanvasTexture(cv);
  tx.anisotropy = 4;
  return tx;
}

// one-time pass over the cached scene: no emissive, non-metal paint, red body
// repaint via canvas. Glass/tyres/rims/lights pixels are not red-dominant so
// they survive untouched.
function fix(root) {
  const T = _T, done = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (!m || done.has(m)) return;
    done.add(m);
    if (m.emissive) m.emissive.setHex(0x000000);   // glTF emissiveFactor [1,1,1]!
    m.metalness = 0.05; m.roughness = 0.9;
    const tx = m.map;
    if (!tx || !tx.image) return;
    const cv = document.createElement('canvas');
    cv.width = tx.image.width; cv.height = tx.image.height;
    const c = cv.getContext('2d');
    c.drawImage(tx.image, 0, 0);
    const im = c.getImageData(0, 0, cv.width, cv.height), d = im.data;
    for (let i = 0; i + 3 < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (r > 44 && r > g * 1.45 && r > b * 1.45) {   // body paint red
        const L = Math.min(232, (r * 1.9 + 30) | 0);  // never above 0xe8
        d[i] = L; d[i + 1] = (L * 0.99) | 0; d[i + 2] = (L * 0.97) | 0;
      }
    }
    c.putImageData(im, 0, 0);
    tx.image = cv; tx.needsUpdate = true;
  });
}

// pull the 4 wheel triangles out of the single mesh into their own meshes
// (geometry shifted to the wheel centre) so each can roll on its axle.
function splitWheels(o) {
  // code155 r2: glTF meshes are INDEXED — reading position triples straight
  // off an indexed buffer mixes unrelated vertices into every triangle (the
  // "exploded shards" car). De-index first so i,i+1,i+2 are real triangles.
  const T = _T, geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
  const P = geo.attributes.position;
  const N = geo.attributes.normal, U = geo.attributes.uv;
  const cnt = P.count;
  const B = { p: [], n: [], u: [] }, W = WHEELS.map(() => ({ p: [], n: [], u: [] }));
  for (let i = 0; i + 2 < cnt; i += 3) {
    const a = i, b = i + 1, c = i + 2;
    let k = -1;
    const cx = (P.getX(a) + P.getX(b) + P.getX(c)) / 3;
    const cy = (P.getY(a) + P.getY(b) + P.getY(c)) / 3;
    const cz = (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3;
    for (let j = 0; j < 4; j++) {
      const w = WHEELS[j], dx = cx - w[0], dy = cy - w[1], dz = cz - w[2];
      if (dx * dx + dy * dy + dz * dz < WSPH * WSPH) { k = j; break; }
    }
    const t = k < 0 ? B : W[k], ctr = k < 0 ? null : WHEELS[k];
    for (const v of [a, b, c]) {
      t.p.push(P.getX(v) - (ctr ? ctr[0] : 0), P.getY(v) - (ctr ? ctr[1] : 0), P.getZ(v) - (ctr ? ctr[2] : 0));
      if (N) t.n.push(N.getX(v), N.getY(v), N.getZ(v));
      if (U) t.u.push(U.getX(v), U.getY(v));
    }
  }
  const mk = (t) => {
    const g2 = new T.BufferGeometry();
    g2.setAttribute('position', new T.Float32BufferAttribute(t.p, 3));
    if (t.n.length) g2.setAttribute('normal', new T.Float32BufferAttribute(t.n, 3));
    if (t.u.length) g2.setAttribute('uv', new T.Float32BufferAttribute(t.u, 2));
    return g2;
  };
  // code155 r2: one mesh PER AXLE, not per wheel — the pair sits on the axle
  // line so roller() still spins both wheels in place, for 2 draw calls
  // instead of 4 (gpucost budget). Child of the MESH NODE, not o.parent —
  // the GLB carries a rotX(-90deg) node transform, so parent-space placement
  // put the wheels in the wrong frame and they exploded into shards.
  const out = [];
  for (const pair of [[0, 2], [1, 3]]) {
    const gs = [];
    for (const j of pair) {
      if (!W[j].p.length) continue;
      const g2 = mk(W[j]);
      g2.translate(WHEELS[j][0], 0, 0);       // both centres onto the axle line
      gs.push(g2);
    }
    if (!gs.length) continue;
    const m = new T.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], o.material);
    m.position.set(0, WHEELS[pair[0]][1], WHEELS[pair[0]][2]);
    m.castShadow = false; m.receiveShadow = false;
    o.add(m); out.push(m);
  }
  o.geometry = mk(B);
  return out;
}

// rolling: spin a wheel mesh around its world axle by ground speed
function roller(mesh, R) {
  const T = _T, prev = new T.Vector3(), dp = new T.Vector3(), ax = new T.Vector3(), q = new T.Quaternion();
  let has = false;
  mesh.onBeforeRender = () => {
    mesh.getWorldPosition(dp);
    if (has) {
      dp.sub(prev);
      mesh.getWorldQuaternion(q);
      ax.set(1, 0, 0).applyQuaternion(q);       // axle direction in world
      mesh.rotateOnWorldAxis(ax, -dp.dot(ax) / R);
    }
    prev.copy(dp); has = true;
  };
}

// normalise the cached scene to LEN metres, feet on y=0, centre at origin,
// then wrap with stripe / door words / light bar. Returns a fresh Group;
// the cached scene itself is cloned so several cars can share one load.
function decorate(root, matL, matR, deco) {
  const T = _T, g = new T.Group();
  const inst = root.clone(true);
  const bb = new T.Box3().setFromObject(inst);
  const s = bb.getSize(new T.Vector3());
  inst.scale.setScalar(LEN / Math.max(s.x, s.z));
  inst.updateMatrixWorld(true);
  const bb2 = new T.Box3().setFromObject(inst);
  const sz = bb2.getSize(new T.Vector3());
  const c = bb2.getCenter(new T.Vector3());
  inst.position.x -= c.x; inst.position.z -= c.z; inst.position.y -= bb2.min.y;
  inst.rotation.y = FLIP;
  inst.traverse((o) => {                        // no shadow cost, no glow
    if (!o.isMesh) return;
    o.castShadow = false; o.receiveShadow = false;
  });
  const R = 0.24;                               // m — tyre radius (measured)
  inst.traverse((o) => { if (o.isMesh && o.__wheel) roller(o, R); });
  g.add(inst);
  const decals = [];
  if (deco.stripe !== false) decals.push({ y: 0.34, h: 0.16, w: 0.55, stripe: true });
  if (deco.text !== false) decals.push({ y: 0.52, h: 0.24, w: 0.42, stripe: false });
  if (decals.length) {
    // the door skin is inset from the widest point (fender flares), so
    // raycast each decal's height and sit the plane 6 mm off the REAL skin
    inst.updateMatrixWorld(true);
    const rc = new T.Raycaster(), parts = [];
    for (const d of decals) {
      let skin = sz.x / 2;
      for (const sx of [-1, 1]) {
        rc.set(new T.Vector3(sx * (sz.x + 1), sz.y * d.y, 0), new T.Vector3(-sx, 0, 0));
        const hit = rc.intersectObject(inst, true)[0];
        if (hit) skin = Math.min(skin, Math.abs(hit.point.x));
      }
      for (const sx of [-1, 1]) {
        const pg = new T.PlaneGeometry(sz.z * d.w, sz.y * d.h);
        const uv = pg.attributes.uv;             // map onto this patch's atlas row
        const lo = d.stripe ? 0 : 0.4, hi = d.stripe ? 0.4 : 1;
        for (let i = 0; i < uv.count; i++) uv.setY(i, lo + uv.getY(i) * (hi - lo));
        const m4 = new T.Matrix4().makeRotationY(sx * Math.PI / 2);
        m4.setPosition(sx * (skin + 0.006), sz.y * d.y, 0);
        pg.applyMatrix4(m4);
        parts.push(pg);
      }
    }
    if (parts.length) {
      const dm = new T.MeshLambertMaterial({ map: doorAtlas(), transparent: true });
      const mesh = new T.Mesh(mergeGeometries(parts), dm);
      mesh.castShadow = false; g.add(mesh);      // ONE decal mesh, both sides
    }
  }
  if (deco.bar !== false) {                    // roof light bar + flash lens
    // ONE lens box, no base: the material alternates red/blue itself, so the
    // bar reads as a flashing light bar for a single draw call (code155 r2
    // gpucost budget)
    const lm = new T.MeshLambertMaterial({ color: 0xd42a2a, emissive: 0xff2020, emissiveIntensity: 0.9 });
    lm.onBeforeRender = () => {
      const red = (Math.floor(performance.now() / 330) % 2) === 0;
      lm.color.setHex(red ? 0xd42a2a : 0x2a6ad4);
      lm.emissive.setHex(red ? 0xff2020 : 0x2060ff);
      lm.emissiveIntensity = 1.0;
    };
    const lens = new T.Mesh(new T.BoxGeometry(0.92, 0.15, 0.3), lm);
    lens.position.set(0, sz.y + 0.075, sz.z * 0.06);
    lens.castShadow = false;
    g.add(lens);
  }
  return g;
}

// plain box pickup — fallback while the GLB loads and forever if it fails
function boxCar(matL, matR) {
  const T = _T, g = new T.Group();
  const white = new T.MeshLambertMaterial({ color: 0xeef1f4 });
  const navy = new T.MeshLambertMaterial({ color: 0x1b3a6b });
  const glass = new T.MeshLambertMaterial({ color: 0x27313d });
  const dark = new T.MeshLambertMaterial({ color: 0x14171a });
  const put = (m, w, h, d, x, y, z) => {
    const o = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z); o.castShadow = false; g.add(o); return o;
  };
  put(white, 1.8, 0.7, 4.3, 0, 0.62, 0);
  put(navy, 1.82, 0.22, 4.32, 0, 0.6, 0);
  put(glass, 1.6, 0.55, 2.1, 0, 1.24, -0.2);
  put(dark, 1.0, 0.08, 0.3, 0, 1.56, -0.2);
  put(matL, 0.42, 0.14, 0.28, -0.28, 1.65, -0.2);
  put(matR, 0.42, 0.14, 0.28, 0.28, 1.65, -0.2);
  const wg = new T.CylinderGeometry(0.32, 0.32, 0.24, 10);
  for (const [x, z] of [[-0.85, 1.4], [0.85, 1.4], [-0.85, -1.4], [0.85, -1.4]]) {
    const w = new T.Mesh(wg, dark);
    w.position.set(x, 0.32, z); w.rotation.z = Math.PI / 2; w.castShadow = false; g.add(w);
  }
  return g;
}

// One shared builder: fallback box car now, GLB pickup swapped in on load.
// fb(matL, matR) may override the fallback; deco = {stripe,text,bar} flags.
export function makeCar(fb, deco) {
  if (!_T) _T = (window.GH && window.GH.THREE) || null;
  const T = _T, g = new T.Group();
  const matL = new T.MeshLambertMaterial({ color: 0xd42a2a, emissive: 0xff2020, emissiveIntensity: 0.9 });
  const matR = new T.MeshLambertMaterial({ color: 0x2a6ad4, emissive: 0x2060ff, emissiveIntensity: 0.9 });
  // self-flashing lenses (square wave, per-car phase) so roadblock cars and
  // life.js checkpoints flash without an update loop of their own
  for (const [m, ph] of [[matL, Math.random() * 2], [matR, Math.random() * 2]]) {
    m.onBeforeRender = () => { m.emissiveIntensity = (Math.floor(performance.now() / 330 + ph) % 2) ? 1.0 : 0.12; };
  }
  g.userData.matL = matL; g.userData.matR = matR;
  const box = (fb || boxCar)(matL, matR);
  if (box) g.add(box);
  warm().then((root) => {
    if (!root) return;                        // failed: box car stays
    g.add(decorate(root, matL, matR, deco || {}));
    if (box) box.visible = false;
  });
  return g;
}

export function create(ctx) {
  _T = ctx.THREE;
  window.__pcar = (fb, deco) => makeCar(fb, deco);
  warm();
  return null;                                 // no update loop needed
}