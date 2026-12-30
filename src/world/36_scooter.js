// 36_scooter.js — round 4: hand-built vehicle meshes (no box piles).
// buildScooter(THREE, {color, rider}) — xemay: curved extruded body panels,
//   lathe-free rounded seat, spoked wheels, fork, bars + mirrors, emissive
//   head/tail light, exhaust, mudguards, optional simple rider figure.
// buildCar(THREE, {color}) — sedan: extruded body + glass greenhouse, 4 mag
//   wheels, lights. buildBus(THREE, {color}) — box body + window strip.
// Units METERS, origin at ground center between wheels, front toward +Z.
// userData = { seat:Vector3, bars:Vector3, wheelR, len } for rider/physics.
// code108: upgradeScooter() swaps the hand-built mesh for a Sketchfab-lite
//   GLB (assets/muon/) once loaded; see the BIKE section below buildScooter.
import * as T3 from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function MAT(THREE, color, extra) {
  return new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {}));
}
// cylinder tube between two points a,b (arrays [x,y,z])
function TUBE(THREE, a, b, r, m, seg) {
  const va = new THREE.Vector3(a[0], a[1], a[2]);
  const vb = new THREE.Vector3(b[0], b[1], b[2]);
  const d = vb.clone().sub(va);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg || 10);
  const mesh = new THREE.Mesh(g, m);
  mesh.position.copy(va).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return mesh;
}
// extruded side-profile panel: pts=[[z,y],...] CCW in side view, extruded
// across width (world X), beveled edges, facing +Z after rotation.
function PROF(THREE, pts, width, m, bev) {
  const b = bev === undefined ? 0.02 : bev;
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.001, width - 2 * b), bevelEnabled: b > 0,
    bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 6,
  });
  g.translate(0, 0, -(width - 2 * b) / 2);
  const mesh = new THREE.Mesh(g, m);
  mesh.rotation.y = -Math.PI / 2; // profile x->world z, depth->world x
  return mesh;
}
// wheel built in XY plane (spin axis = Z); caller sets rotation.y=PI/2.
// opts={R, tire, hub, spoke, n, mag} — mag>0 draws a disc instead of spokes.
function WHEEL(THREE, o) {
  const g = new THREE.Group();
  const ring = o.R - o.tire;
  g.add(new THREE.Mesh(new THREE.TorusGeometry(ring, o.tire, 10, 26), o.tireM || MAT(THREE, 0x1b1b1d)));
  // code108 L2: de-glare — hubs/spokes were near-white and flared in daylight
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(o.R * 0.16, o.R * 0.16, o.tire * 2.4, 10), o.hubM || MAT(THREE, 0x60656a))
    .rotateX(Math.PI / 2));
  if (o.mag > 0) {
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(o.mag, o.mag, o.tire * 1.5, 18), o.spokeM || MAT(THREE, 0x7e838a))
      .rotateX(Math.PI / 2));
  } else {
    const n = o.n || 8, r0 = o.R * 0.16, r1 = ring - o.tire * 0.4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const sp = new THREE.Mesh(
        new THREE.CylinderGeometry(o.R * 0.035, o.R * 0.035, r1 - r0, 6),
        o.spokeM || MAT(THREE, 0x7d8288));
      sp.position.set(Math.cos(a) * (r0 + r1) / 2, Math.sin(a) * (r0 + r1) / 2, 0);
      sp.rotation.z = a + Math.PI / 2;
      g.add(sp);
    }
  }
  return g;
}

export function buildScooter(THREE, opts) {
  opts = opts || {};
  const col = opts.color === undefined ? 0xc0392b : opts.color;
  const g = new THREE.Group();
  const mBody = MAT(THREE, col), mTrim = MAT(THREE, 0x3a3f45);
  const mSteel = MAT(THREE, 0x8f959c), mMuf = MAT(THREE, 0x62686e);
  const mSeat = MAT(THREE, 0x2b2118), mRub = MAT(THREE, 0x2e2e30);
  const mChr = MAT(THREE, 0xd7dbdf);
  const R = 0.33, WZ = 0.58; // wheelR, wheel center z
  // wheels + mudguards (wrapper rotated so spin axis = world X)
  for (const [z, fs, fa] of [[WZ, 1.2, 2.05], [-WZ, -0.55, 2.05]]) {
    const w = new THREE.Group();
    w.position.set(0, R, z);
    w.rotation.y = Math.PI / 2;
    w.add(WHEEL(THREE, { R, tire: 0.055, n: 8 }));
    const fen = new THREE.Mesh(
      new THREE.TorusGeometry(0.39, 0.045, 8, 14, fa), mBody);
    fen.rotation.z = fs;
    fen.scale.z = 2.6; // widen across the tire
    w.add(fen);
    g.add(w);
  }
  // under-seat tunnel + tail cowl (rear wheel stays visible, Wave-style)
  g.add(PROF(THREE, [[-0.48, 0.60], [-0.08, 0.68], [-0.06, 0.40], [-0.12, 0.16],
    [-0.44, 0.16]], 0.24, mBody, 0.06));
  g.add(PROF(THREE, [[-0.94, 0.46], [-0.86, 0.66], [-0.64, 0.72], [-0.62, 0.54],
    [-0.86, 0.40]], 0.20, mBody, 0.04));
  g.add(PROF(THREE, [[-0.50, 0.17], [0.36, 0.17], [0.42, 0.10], [-0.50, 0.10]],
    0.34, mRub, 0.02));
  const eng = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.15, 0.26), mTrim);
  eng.position.set(0, 0.135, 0.02);
  g.add(eng);
  // leg shield (curved leaning panel) + bar cowl
  g.add(PROF(THREE, [[0.30, 0.13], [0.52, 0.13], [0.50, 0.50], [0.44, 0.92],
    [0.30, 0.92]], 0.34, mBody, 0.05));
  g.add(PROF(THREE, [[0.33, 0.86], [0.50, 0.83], [0.47, 0.97], [0.33, 0.98]],
    0.22, mBody, 0.035));
  // seat: beveled pillow on the cowl
  g.add(PROF(THREE, [[-0.64, 0.64], [-0.14, 0.62], [-0.12, 0.74], [-0.62, 0.78]],
    0.28, mSeat, 0.06));
  // fork + steering column + handlebar + grips + mirrors
  for (const s of [-1, 1]) {
    g.add(TUBE(THREE, [s * 0.21, R, WZ], [s * 0.16, 0.90, 0.44], 0.022, mSteel));
    g.add(TUBE(THREE, [s * 0.28, 1.00, 0.31], [s * 0.17, 1.00, 0.31], 0.027, mRub));
    g.add(TUBE(THREE, [s * 0.235, 1.005, 0.315], [s * 0.30, 1.19, 0.28], 0.008, mTrim));
    const mh = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.075, 0.018), mTrim);
    mh.position.set(s * 0.31, 1.21, 0.28);
    mh.rotation.y = s * 0.35;
    g.add(mh);
    const mg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.006),
      MAT(THREE, 0xbfd4e2));
    mg.position.set(s * 0.315, 1.212, 0.29);
    mg.rotation.y = s * 0.35;
    g.add(mg);
  }
  g.add(TUBE(THREE, [-0.21, R, WZ], [0.21, R, WZ], 0.018, mSteel)); // front axle
  g.add(TUBE(THREE, [0, 0.86, 0.45], [0, 1.01, 0.32], 0.03, mTrim));
  g.add(TUBE(THREE, [-0.19, 1.00, 0.31], [0.19, 1.00, 0.31], 0.016, mChr));
  // headlight (chrome ring + emissive lens) on shield front, tail light
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.082, 0.07, 14), mChr);
  hl.rotation.x = Math.PI / 2;
  hl.position.set(0, 0.78, 0.48);
  g.add(hl);
  // code108 L2: lens was emissive 0.9 -> white flare in daylight; dim to a
  // soft glow that still reads as "on" at night
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.02, 14),
    MAT(THREE, 0x554d2a, { emissive: 0xffee9a, emissiveIntensity: 0.22 }));
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 0.78, 0.525);
  g.add(lens);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.035),
    MAT(THREE, 0x5a1410, { emissive: 0xff2a1a, emissiveIntensity: 0.3 }));   // L2: dim, no day flare
  tl.position.set(0, 0.56, -0.945);
  g.add(tl);
  // exhaust: header + muffler along right side
  g.add(TUBE(THREE, [0.09, 0.20, 0.10], [0.16, 0.17, -0.18], 0.026, mSteel));
  g.add(TUBE(THREE, [0.16, 0.17, -0.18], [0.17, 0.22, -0.84], 0.045, mMuf, 12));
  // optional simple rider
  if (opts.rider) {
    const mShirt = MAT(THREE, 0x3f6fb5), mPant = MAT(THREE, 0x33404f);
    const mSkin = MAT(THREE, 0xd99a5b), mHelm = MAT(THREE, 0xe8e4da);
    g.add(TUBE(THREE, [0, 0.84, -0.36], [0, 1.26, -0.26], 0.135, mShirt, 12));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), mSkin);
    head.position.set(0, 1.38, -0.20);
    g.add(head);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), mHelm);
    helm.position.set(0, 1.43, -0.25);
    helm.scale.y = 0.92;
    g.add(helm);
    for (const s of [-1, 1]) {
      g.add(TUBE(THREE, [s * 0.17, 1.22, -0.26], [s * 0.235, 1.02, 0.30], 0.05, mShirt));
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), mSkin);
      hand.position.set(s * 0.24, 1.01, 0.315);
      g.add(hand);
      g.add(TUBE(THREE, [s * 0.10, 0.84, -0.34], [s * 0.13, 0.66, 0.02], 0.075, mPant));
      g.add(TUBE(THREE, [s * 0.13, 0.66, 0.02], [s * 0.13, 0.24, 0.10], 0.06, mPant));
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.19), mRub);
      foot.position.set(s * 0.13, 0.20, 0.13);
      g.add(foot);
    }
  }
  g.userData = {
    seat: new THREE.Vector3(0, 0.78, -0.38),
    bars: new THREE.Vector3(0, 1.00, 0.31),
    wheelR: R, len: 1.85,
  };
  return g;
}

// ---- code108 BIKE: Sketchfab-lite shapes from assets/muon/ ----------------
// Lazy per-kind template cache + async swap onto an existing buildScooter
// group. The old hand-built mesh stays until the GLB is ready and stays
// forever if loading fails (never blank). userData is mutated IN PLACE so
// rider placement / arm IK / physics code keeps working; after a swap
// userData.wheels = [wheelFront, wheelRear] nodes (spin about local X, tagged
// userData.bikeWheel) and userData.steer (handlebar cluster, rotate about Y)
// appear for separated kinds. 'paint' materials are cloned per instance and
// tinted to opts.color; every other material stays shared with the cached
// template (LUẬT NẶNG NHẸ: old geometry disposed on swap, new geometry shared).
// kind: wave|air|dau|cub|r3|ninja|vespa. lod: '' player | '_r' road | '_f' far.
const BIKE_INFO = {
  // seat/bars measured off the built GLBs (see tools/release/moto_lite.py)
  wave:  { seat: [0, 0.73, -0.40], bars: [0, 0.98, 0.27], wheelR: 0.28 },
  air:   { seat: [0, 0.76, -0.48], bars: [0, 0.95, 0.33], wheelR: 0.24 },
  dau:   { seat: [0, 0.71, -0.28], bars: [0, 0.90, 0.34], wheelR: 0.28 },
  cub:   { seat: [0, 0.77, -0.31], bars: [0, 0.92, 0.35], wheelR: 0.25 },
  r3:    { seat: [0, 0.75, -0.26], bars: [0, 0.84, 0.58], wheelR: 0.28 },
  ninja: { seat: [0, 0.76, -0.18], bars: [0, 0.86, 0.46], wheelR: 0.245 },
  vespa: { seat: [0, 0.84, -0.30], bars: [0, 0.88, 0.30], wheelR: 0.24 },
  // code154: Kawasaki Z1000 (mau/z1000.glb, CC BY) — big-bike rental 'motor'.
  // seat/bars measured off the rebuilt GLB (tools/moto/build_moto.py prints).
  moto_to: { seat: [0, 0.674, -0.284], bars: [0, 1.003, 0.328], wheelR: 0.28 },
};
export const BIKE_KINDS = Object.keys(BIKE_INFO);
// distance -> lod name (VIEC: player '' / road '_r' <=900 tris / far '_f')
export function bikeLodFor(dist) {
  return dist < 45 ? '' : dist < 130 ? '_r' : '_f';
}

// The big bike's wheels were cut out of the source mesh with bites missing: the
// lost pieces stayed in the body, and a turning wheel showed half a rim. Drop
// those remains and hang complete wheels (tyre, rim, ten spokes, brake discs)
// on the same two hubs. One draw per wheel, as before.
function wholeWheels(s) {
  const HUB = [[0.71706, 0.30428], [-0.71706, 0.28975]];         // z, y of the axles, metres
  s.updateMatrixWorld(true);
  const v = new T3.Vector3();
  s.traverse((o) => {
    if (!o.isMesh || !/^(body|steer)_dark/.test(o.name) || !o.geometry.index) return;
    const P = o.geometry.attributes.position, ix = o.geometry.index, keep = [], R = [], X = [];
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
      const h = HUB[v.z > 0 ? 0 : 1]; R.push(Math.hypot(v.z - h[0], v.y - h[1])); X.push(Math.abs(v.x));
    }
    for (let i = 0; i < ix.count; i += 3) {
      const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
      if (t.every((k) => R[k] > 0.15 && R[k] < 0.36 && X[k] < 0.125)) continue;      // tyre or rim remains
      keep.push(t[0], t[1], t[2]);
    }
    o.geometry.setIndex(keep);
  });
  const c = new T3.Color(), m = new T3.Matrix4();
  const make = (fat) => {
    const pos = [], nor = [], col = [];
    const add = (g0, hex, mat) => {
      const g = g0.index ? g0.toNonIndexed() : g0; if (mat) g.applyMatrix4(mat);
      c.setHex(hex); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
      for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
    };
    const side = () => new T3.Matrix4().makeRotationY(Math.PI / 2);
    add(new T3.TorusGeometry(0.238, 0.056, 10, 36), 0x303237, side().premultiply(new T3.Matrix4().makeScale(fat, 1, 1)));
    add(new T3.TorusGeometry(0.19, 0.013, 6, 32), 0x3a3d43, side().premultiply(new T3.Matrix4().makeScale(fat * 3.2, 1, 1)));
    for (let k = 0; k < 10; k++) {
      const a = Math.floor(k / 2) / 5 * Math.PI * 2 + (k % 2 ? 0.16 : -0.16);
      add(new T3.BoxGeometry(0.03, 0.165, 0.018), 0x3a3d43, m.makeRotationX(a).multiply(new T3.Matrix4().makeTranslation(0, 0.105, 0)));
    }
    add(new T3.CylinderGeometry(0.034, 0.034, 0.12, 12), 0x55585e, new T3.Matrix4().makeRotationZ(Math.PI / 2));
    for (const x of [-0.062, 0.062]) add(new T3.RingGeometry(0.075, 0.125, 28), 0x9a9ea6, side().premultiply(new T3.Matrix4().makeTranslation(x, 0, 0)));
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return g;
  };
  const mat = new T3.MeshLambertMaterial({ vertexColors: true, side: T3.DoubleSide }); mat.name = 'wheel';
  for (const [n, fat] of [['wheelFront', 1.0], ['wheelRear', 1.5]]) {
    const w = s.getObjectByName(n); if (!w) continue;
    for (const ch of w.children.slice()) w.remove(ch);
    w.add(new T3.Mesh(make(fat), mat));
  }
}

let _bikeLoader = null;
const _bikeTpl = new Map();   // 'kind|lod' -> Promise<THREE.Group template>

// code156: exported so dressing.js can bake the same cached GLB templates
// into instanced near-swap meshes for parked bikes (no second fetch).
export function bikeTpl(kind, lod) {
  const key = kind + '|' + lod;
  let p = _bikeTpl.get(key);
  if (p) return p;
  if (!_bikeLoader) _bikeLoader = new GLTFLoader();
  const url = 'assets/muon/' + kind + lod + '.glb';
  p = (async () => {
    let last;
    for (let i = 0; i < 3; i++) {
      try {
        const gltf = await _bikeLoader.loadAsync(url);
        const s = gltf.scene;
        s.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
        // code108 L2: de-glare — wheel textures come back white/mirror-like and
        // blow out in daylight + night reflections. Force grey-black rubber,
        // kill maps/emissive on non-paint mats (lights in GLBs are non-emissive).
        const seen = new Set();
        s.traverse((o) => {
          if (!o.isMesh) return;
          const list = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of list) {
            if (!m || seen.has(m) || !m.name || m.name.indexOf('paint') === 0) continue;
            seen.add(m);
            if (m.name.indexOf('wheelTex') === 0) {
              m.map = null;
              m.color.setHex(0x26282b);          // grey-black tyre/rims
              if ('emissive' in m) m.emissive.setHex(0x000000);
              m.metalness = 0; m.roughness = 0.92;
            }
            if ('emissive' in m && m.emissive) m.emissive.setHex(0x000000);
          }
        });
        if (kind === 'moto_to') wholeWheels(s);
        return s;
      } catch (e) {
        last = e;
        if (i < 2) await new Promise((r) => setTimeout(r, 400 * (i + 1)));
      }
    }
    throw last;
  })();
  p.catch(() => { _bikeTpl.delete(key); });   // allow a later retry after a fail
  _bikeTpl.set(key, p);
  return p;
}

// Swap the mesh inside a buildScooter group `g` for the kind's GLB.
// opts = { color, lod, onSwap(g, kind) }. Resolves to the clone, or null when
// the old mesh was kept (load failed / group detached / already upgraded).
// Rider figures added by callers must be tagged userData.bikeRider = true so
// the swap keeps them (they are re-seated via opts.onSwap).
export function upgradeScooter(THREE, g, kind, opts) {
  opts = opts || {};
  const info = BIKE_INFO[kind];
  if (!info || !g || g.userData.bikeUpgraded) return Promise.resolve(null);
  g.userData.bikeUpgraded = true;
  return bikeTpl(kind, opts.lod || '').then((tpl) => {
    if (!g.parent) return null;                 // detached while loading
    const col = opts.color === undefined ? 0xc0392b : opts.color;
    const clone = tpl.clone(true);
    clone.traverse((o) => {
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      const out = list.map((m) => {
        if (m && typeof m.name === 'string' && m.name.indexOf('paint') === 0) {
          const c = m.clone();
          c.color.setHex(col);
          return c;
        }
        return m;
      });
      o.material = Array.isArray(o.material) ? out : out[0];
    });
    // drop + dispose the old hand-built mesh (keep tagged riders)
    const dead = new Set();
    for (const c of g.children.slice()) {
      if (c.userData && c.userData.bikeRider) continue;
      g.remove(c);
      c.traverse((o) => {
        if (!o.isMesh) return;
        if (o.geometry) o.geometry.dispose();
        // code108 L2: keepMats — 32_vehicles shares materials via its _mats
        // cache, so its callers must not let the swap dispose them.
        if (!opts.keepMats) {
          const mm = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mm) if (m && m.dispose && !dead.has(m)) { dead.add(m); m.dispose(); }
        }
      });
    }
    // code141 loi 8 (extra): the red road streak is gone entirely (owner
    // hates it); tail-light glow now comes only from vehdetail.js pooled
    // lamp instances. bikeLights group removed with it.
    g.add(clone);
    const wf = clone.getObjectByName('wheelFront');
    const wr = clone.getObjectByName('wheelRear');
    const st = clone.getObjectByName('steer');
    if (wf) wf.userData.bikeWheel = true;
    if (wr) wr.userData.bikeWheel = true;
    const ud = g.userData;
    if (!ud.seat) ud.seat = new THREE.Vector3();
    if (!ud.bars) ud.bars = new THREE.Vector3();
    ud.seat.set(info.seat[0], info.seat[1], info.seat[2]);
    ud.bars.set(info.bars[0], info.bars[1], info.bars[2]);
    ud.wheelR = info.wheelR;
    ud.len = 1.85;
    ud.wheels = [wf, wr].filter(Boolean);
    ud.steer = st || null;
    ud.bikeKind = kind;
    if (opts.onSwap) {
      try { opts.onSwap(g, kind); } catch (e) { console.warn('[bike] onSwap failed:', e && e.message); }
    }
    return clone;
  }).catch((e) => {
    // VIEC #6: load failed -> old mesh stays, game keeps running
    console.warn('[bike] ' + kind + (opts.lod || '') + ': load failed, keeping old mesh —',
      (e && e.message) || e);
    return null;
  });
}

export function buildCar(THREE, opts) {
  opts = opts || {};
  const g = new THREE.Group();
  const mBody = MAT(THREE, opts.color === undefined ? 0x37699e : opts.color);
  const mGlass = MAT(THREE, 0x1d2a33), mDark = MAT(THREE, 0x24262a);
  // lower body: sedan side profile, beveled -> rounded fenders/hood
  g.add(PROF(THREE, [[2.15, 0.62], [2.05, 0.32], [-1.95, 0.32], [-2.15, 0.46],
    [-2.15, 0.84], [-1.30, 0.92], [1.15, 0.92], [2.05, 0.76]], 1.62, mBody, 0.07));
  // greenhouse (windshield+side+rear glass) + body-color roof cap
  g.add(PROF(THREE, [[0.72, 0.90], [0.12, 1.36], [-1.02, 1.38], [-1.52, 0.92]],
    1.44, mGlass, 0.04));
  g.add(PROF(THREE, [[0.10, 1.34], [-1.00, 1.36], [-1.00, 1.44], [0.10, 1.42]],
    1.30, mBody, 0.03));
  // 4 mag wheels
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(sx * 0.80, 0.32, sz * 1.32);
    w.rotation.y = Math.PI / 2;
    w.add(WHEEL(THREE, { R: 0.32, tire: 0.075, mag: 0.19 }));
    g.add(w);
  }
  // bumpers, grille, lights
  for (const sz of [1, -1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.24, 0.14), mDark);
    b.position.set(0, 0.44, sz * 2.14);
    g.add(b);
  }
  const gr = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.13, 0.05), mDark);
  gr.position.set(0, 0.60, 2.16);
  g.add(gr);
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.11, 0.05),
      MAT(THREE, 0x6b6233, { emissive: 0xfff2b0, emissiveIntensity: 0.9 }));
    hl.position.set(s * 0.55, 0.68, 2.15);
    g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.05),
      MAT(THREE, 0x5a1410, { emissive: 0xff2a1a, emissiveIntensity: 0.8 }));
    tl.position.set(s * 0.58, 0.78, -2.15);
    g.add(tl);
  }
  g.userData = {
    seat: new THREE.Vector3(0, 0.95, -0.35),
    bars: new THREE.Vector3(0, 0.98, 0.62),
    wheelR: 0.32, len: 4.4,
  };
  return g;
}

export function buildBus(THREE, opts) {
  opts = opts || {};
  const g = new THREE.Group();
  const mBody = MAT(THREE, opts.color === undefined ? 0x3a7d44 : opts.color);
  const mGlass = MAT(THREE, 0x1d2a33), mDark = MAT(THREE, 0x24262a);
  const mCream = MAT(THREE, 0xe8e2d0);
  // rounded-rect cross-section extruded along Z (bus length)
  const w = 2.3, h = 2.5, r = 0.20, hw = w / 2, hh = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r); s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r); s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const bg = new THREE.ExtrudeGeometry(s, {
    depth: 7.9, bevelEnabled: true, bevelThickness: 0.03,
    bevelSize: 0.03, bevelSegments: 2, curveSegments: 4,
  });
  bg.translate(0, 0, -3.95);
  const body = new THREE.Mesh(bg, mBody);
  body.position.y = 0.45 + hh;
  g.add(body);
  // window strip both sides + windshield + destination sign
  const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.74, 6.3), mGlass);
  strip.position.set(0, 2.30, -0.35);
  g.add(strip);
  const ws = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 0.08), mGlass);
  ws.position.set(0, 2.25, 3.94);
  ws.rotation.x = -0.07;
  g.add(ws);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.24, 0.06),
    MAT(THREE, 0x6b5a1a, { emissive: 0xffc84a, emissiveIntensity: 0.85 }));
  sign.position.set(0, 2.80, 3.96);
  g.add(sign);
  // livery stripe + roof AC box
  const st = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.30, 7.5), mCream);
  st.position.set(0, 1.42, -0.2);
  g.add(st);
  const ac = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.17, 2.3), mCream);
  ac.position.set(0, 3.02, -0.6);
  g.add(ac);
  // 6 wheels (front axle + rear dual axle), mag discs
  for (const sx of [-1, 1]) for (const sz of [2.55, -1.75, -2.75]) {
    const wg = new THREE.Group();
    wg.position.set(sx * 1.18, 0.45, sz);
    wg.rotation.y = Math.PI / 2;
    wg.add(WHEEL(THREE, { R: 0.45, tire: 0.11, mag: 0.27 }));
    g.add(wg);
  }
  // bumpers + lights
  for (const sz of [1, -1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.32, 0.16), mDark);
    b.position.set(0, 0.55, sz * 3.98);
    g.add(b);
  }
  for (const s2 of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.06),
      MAT(THREE, 0x6b6233, { emissive: 0xfff2b0, emissiveIntensity: 0.9 }));
    hl.position.set(s2 * 0.78, 0.92, 3.99);
    g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.30, 0.06),
      MAT(THREE, 0x5a1410, { emissive: 0xff2a1a, emissiveIntensity: 0.8 }));
    tl.position.set(s2 * 0.85, 0.95, -3.99);
    g.add(tl);
  }
  g.userData = {
    seat: new THREE.Vector3(0, 1.55, 3.2),
    bars: new THREE.Vector3(0, 1.60, 3.85),
    wheelR: 0.45, len: 8.1,
  };
  return g;
}