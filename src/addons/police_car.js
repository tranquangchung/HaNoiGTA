// police_car.js — code155 DOC_TRUOC ("xe ô tô công an xấu"): ONE shared
// white police pickup for 4-5★ chaser cars (34_police buildCar), roadblock
// cars (pursuit) and the breathalyzer checkpoint car (life). Source model:
// mau/ban_tai.glb (TSB3DMODELS, CC BY) repacked to game/models/ban_tai.glb
// (white paint, 574 KB). Load failure -> the plain box car stays, silently.
// Deco: blue side stripe, "CẢNH SÁT GIAO THÔNG" door words, red/blue roof
// light bar whose lens materials are handed out per car for the flash.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const LEN = 4.6;                     // m — same footprint as the old box car
const FLIP = 0;                      // rotY once the front axis is confirmed
let _T = null, _load = null;

function warm() {
  if (!_load) _load = new GLTFLoader().loadAsync('models/ban_tai.glb')
    .then((g) => g.scene).catch(() => null);   // silent: fallback car stays
  return _load;
}

// canvas door wording: blue on transparent, two short lines
function doorTexture() {
  const T = _T, cv = document.createElement('canvas');
  cv.width = 512; cv.height = 160;
  const c = cv.getContext('2d');
  c.clearRect(0, 0, 512, 160);
  c.fillStyle = '#123f8f';
  c.font = 'bold 62px sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('CẢNH SÁT', 256, 46);
  c.fillText('GIAO THÔNG', 256, 116);
  const tx = new T.CanvasTexture(cv);
  tx.anisotropy = 4;
  return tx;
}

// code155: ban_tai.glb is ONE mesh with ONE material, so a plain white repaint
// turns the tyres and glass white too (blob look). Split the triangles by
// centroid: low+cornered -> dark tyres, cab band -> dark glass, rest stays body.
function splitPaint(o, glassMat) {
  const T = _T, geo = o.geometry, P = geo.attributes.position;
  const N = geo.attributes.normal, U = geo.attributes.uv;
  const idx = geo.index ? geo.index.array : null;
  const cnt = idx ? idx.length : P.count;
  const bb = new T.Box3().setFromBufferAttribute(P);
  const h = bb.max.y - bb.min.y, w = bb.max.x - bb.min.x, l = bb.max.z - bb.min.z;
  const B = { p: [], n: [], u: [] }, GL = { p: [], n: [], u: [] };
  for (let i = 0; i + 2 < cnt; i += 3) {
    const a = idx ? idx[i] : i, b = idx ? idx[i + 1] : i + 1, c = idx ? idx[i + 2] : i + 2;
    const cx = (P.getX(a) + P.getX(b) + P.getX(c)) / 3 - (bb.min.x + bb.max.x) / 2;
    const cy = (P.getY(a) + P.getY(b) + P.getY(c)) / 3 - bb.min.y;
    const cz = (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3 - (bb.min.z + bb.max.z) / 2;
    const ax = Math.abs(cx), az = Math.abs(cz);
    let t = B;
    if (cy > 0.55 * h && cy < 0.85 * h && cz > 0.22 * l && ax <= 0.32 * w) t = GL;
    for (const v of [a, b, c]) {
      t.p.push(P.getX(v), P.getY(v), P.getZ(v));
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
  const add = (t, mat) => {
    if (!t.p.length) return;
    const m = new T.Mesh(mk(t), mat);
    m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale);
    m.castShadow = false; m.receiveShadow = false;
    o.parent.add(m);
  };
  o.geometry = mk(B);
  add(GL, glassMat);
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
  const sz = new T.Box3().setFromObject(inst).getSize(new T.Vector3());
  const bb2 = new T.Box3().setFromObject(inst);
  const c = bb2.getCenter(new T.Vector3());
  inst.position.x -= c.x; inst.position.z -= c.z; inst.position.y -= bb2.min.y;
  inst.rotation.y = FLIP;
  const darkM = new T.MeshLambertMaterial({ color: 0x14171a });
  const glassM = new T.MeshLambertMaterial({ color: 0x27313d });
  const meshes = [];
  inst.traverse((o) => {                       // paint fixups, no shadow cost
    if (!o.isMesh) return;
    meshes.push(o);                            // snapshot: splitPaint adds meshes
    o.castShadow = false; o.receiveShadow = false;
    const m = o.material;
    if (m) { m.metalness = 0.05; m.roughness = 0.85; if (m.emissive) m.emissive.setHex(0x000000); }
  });
  for (const o of meshes) splitPaint(o, glassM);
  // code155: the single-material repaint left the tyres white — cover them
  // with dark cylinders at the fender-arch spots measured off ban_tai.glb
  const wg = new T.CylinderGeometry(0.185 * sz.y, 0.185 * sz.y, 0.13 * sz.x, 12);
  for (const [x, z] of [[-0.375, 0.255], [0.375, 0.255], [-0.375, -0.375], [0.375, -0.375]]) {
    const wm = new T.Mesh(wg, darkM);
    wm.position.set(x * sz.x, 0.17 * sz.y, z * sz.z);
    wm.rotation.z = Math.PI / 2;
    wm.castShadow = false; wm.receiveShadow = false;
    g.add(wm);
  }
  g.add(inst);
  if (deco.stripe !== false) {                 // blue band along both sides
    const sm = new T.MeshLambertMaterial({ color: 0x1b4fa0 });
    for (const sx of [-1, 1]) {
      const st = new T.Mesh(new T.BoxGeometry(0.05, 0.26, sz.z * 0.6), sm);
      st.position.set(sx * (sz.x / 2 - 0.012), sz.y * 0.4, 0);   // code155: low band, clear of door words
      st.castShadow = false; g.add(st);
    }
  }
  if (deco.text !== false) {                   // door words, both sides
    const tm = new T.MeshLambertMaterial({ map: doorTexture(), transparent: true });
    for (const sx of [-1, 1]) {
      const p = new T.Mesh(new T.PlaneGeometry(sz.z * 0.46, 0.26), tm);
      p.position.set(sx * (sz.x / 2 + 0.006), sz.y * 0.72, 0);   // code155: above the stripe
      p.rotation.y = sx * Math.PI / 2;
      g.add(p);
    }
  }
  if (deco.bar !== false) {                    // roof light bar + flash lenses
    const bm = new T.MeshLambertMaterial({ color: 0x22262b });
    const base = new T.Mesh(new T.BoxGeometry(0.92, 0.09, 0.3), bm);
    base.position.set(0, sz.y + 0.045, -sz.z * 0.06);
    const l1 = new T.Mesh(new T.BoxGeometry(0.4, 0.15, 0.26), matL);
    l1.position.set(-0.24, sz.y + 0.13, -sz.z * 0.06);
    const l2 = new T.Mesh(new T.BoxGeometry(0.4, 0.15, 0.26), matR);
    l2.position.set(0.24, sz.y + 0.13, -sz.z * 0.06);
    base.castShadow = l1.castShadow = l2.castShadow = false;
    g.add(base, l1, l2);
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