// vehdetail.js — "xe như thật": per-vehicle detail layered on top of the existing
// vehicles WITHOUT touching 32_vehicles.js / 25_traffic.js:
//  * head/tail lamps; brake lights brighten when a vehicle slows or stands,
//    turn indicators blink while it steers hard
//  * at night: warm ground pool + soft light cone ahead, red glow behind
//  * spinning wheel hubs (spokes) on every nearby wheel; tyres for traffic cars/buses
//  * exhaust puffs from scooters (+ diesel buses), water spray from the wheels
//    in the rain, light dust when dry and fast
//  * rider/bike lean into corners for traffic scooters and the lake fleet
// Everything is pooled: 6 InstancedMeshes (≈6 draw calls) for all vehicles, only
// the N nearest to the camera are decorated (N, radius and particle budget follow
// the F4 quality preset), no allocation per frame.
// Data sources (read-only): the traffic InstancedMesh matrices, liveVehicles()
// of 32_vehicles.js (player / spawned bodies) and the lake scooter fleet group.
import { liveVehicles } from '../core/32_vehicles.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapA = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

// quality tiers: near-vehicle budget, decoration radius, particles, cones
const QUAL = {
  low: { K: 12, R: 40, smokeR: 24, part: 60, cones: false, lean: true },
  med: { K: 28, R: 60, smokeR: 34, part: 150, cones: true, lean: true },
  high: { K: 44, R: 80, smokeR: 45, part: 240, cones: true, lean: true },
};
const K_MAX = 44, PART_MAX = 240;

// ---- per-type layouts (local metres: +z forward, y up, x across; ± mirrored) ----
// head: overlay head lamps [x,y,z] (always = traffic models without lamps; otherwise night only)
// tail: tail lamps, ind: [front xyz, rear xyz] (x mirrored), exh: exhaust pipe,
// wheels (traffic only): [x,y,z,r,w], tyre: draw tyres too (instanced bodies without wheels),
// glow: [width, length, dz] ground pool ahead, cone: lamp origins for night cones
const TL = [
  { name: 'scooter', head: [], headAlways: false, tail: [[0, 0.56, -0.58]], tailS: [0.14, 0.08],
    ind: [0.19, 0.76, 0.47, 0.15, 0.56, -0.58], exh: [0.16, 0.25, -0.58], smoke: 1,
    wheels: [[0, 0.3, 0.62, 0.3, 0.12], [0, 0.3, -0.62, 0.3, 0.12]], tyre: false,
    glow: [2.4, 4.2, 3.4], cone: [[0, 0.74, 0.62]], coneS: [1.5, 11], len: 1.3, lean: true },
  { name: 'car', head: [], headAlways: false, tail: [[0.6, 0.66, -1.846], [-0.6, 0.66, -1.846]], tailS: [0.3, 0.1],
    ind: [0.8, 0.62, 1.8, 0.82, 0.66, -1.81], exh: null, smoke: 0,
    wheels: [[0.79, 0.33, 1.2, 0.33, 0.2], [-0.79, 0.33, 1.2, 0.33, 0.2], [0.79, 0.33, -1.2, 0.33, 0.2], [-0.79, 0.33, -1.2, 0.33, 0.2]], tyre: true,
    glow: [3.6, 6.5, 5.6], cone: [[0.55, 0.62, 1.86], [-0.55, 0.62, 1.86]], coneS: [1.8, 10], len: 3.7, lean: false },
  { name: 'bus', head: [[0.85, 0.75, 4.82], [-0.85, 0.75, 4.82]], headAlways: true, headS: [0.36, 0.14],
    tail: [[0.95, 0.85, -4.82], [-0.95, 0.85, -4.82]], tailS: [0.3, 0.14],
    ind: [1.12, 0.75, 4.81, 1.12, 0.85, -4.81], exh: [-0.8, 0.35, -4.85], smoke: 0.7,
    wheels: [[1.13, 0.5, 3.1, 0.5, 0.28], [-1.13, 0.5, 3.1, 0.5, 0.28], [1.13, 0.5, -3.0, 0.5, 0.28], [-1.13, 0.5, -3.0, 0.5, 0.28]], tyre: true,
    glow: [4.2, 7.5, 8.2], cone: [[0.85, 0.75, 4.85], [-0.85, 0.75, 4.85]], coneS: [2.0, 11], len: 9.6, lean: false },
  { name: 'cyclo', head: [[0, 0.62, 0.9]], headAlways: true, headS: [0.12, 0.1], tail: [[0, 0.5, -0.96]], tailS: [0.1, 0.07],
    ind: null, exh: null, smoke: 0,
    wheels: [[0, 0.33, 0.72, 0.33, 0.1], [0, 0.33, -0.62, 0.33, 0.1]], tyre: false,
    glow: [1.8, 2.6, 2.4], cone: [[0, 0.62, 0.92]], coneS: [1.1, 5], len: 2.0, lean: false },
];
const LL = {   // 32_vehicles.js box models (player / spawned)
  scooter: { head: [[0, 0.78, 0.61]], headS: [0.12, 0.1], tail: [[0, 0.6, -0.67]], tailS: [0.14, 0.08],
    ind: [0.29, 0.94, 0.5, 0.12, 0.6, -0.665], exh: [0.15, 0.24, -0.62], smoke: 1,
    glow: [2.4, 4.2, 3.4], cone: [[0, 0.78, 0.64]], coneS: [1.5, 11], len: 1.3 },
  motor: { head: [[0, 0.72, 0.6]], headS: [0.14, 0.12], tail: [[0, 0.76, -0.74]], tailS: [0.16, 0.08],
    ind: [0.31, 0.9, 0.42, 0.12, 0.74, -0.74], exh: [0.16, 0.26, -0.62], smoke: 0.8,
    glow: [2.4, 4.5, 3.6], cone: [[0, 0.72, 0.62]], coneS: [1.5, 9], len: 1.5 },
  car: { head: [[0.55, 0.62, 1.875], [-0.55, 0.62, 1.875]], headS: [0.3, 0.1], tail: [[0.58, 0.62, -1.875], [-0.58, 0.62, -1.875]], tailS: [0.27, 0.1],
    ind: [0.8, 0.62, 1.86, 0.8, 0.62, -1.87], exh: null, smoke: 0,
    glow: [3.6, 6.5, 5.6], cone: [[0.55, 0.62, 1.9], [-0.55, 0.62, 1.9]], coneS: [1.8, 10], len: 3.7 },
  cyclo: { head: [[0, 0.62, 1.27]], headS: [0.1, 0.1], tail: [[0, 0.82, -0.96]], tailS: [0.1, 0.07],
    ind: null, exh: null, smoke: 0,
    glow: [1.8, 2.6, 2.6], cone: [[0, 0.62, 1.29]], coneS: [1.1, 5], len: 2.4 },
  bus: { head: [[0.7, 0.75, 4.33], [-0.7, 0.75, 4.33]], headS: [0.36, 0.14], tail: [[0.8, 0.75, -4.32], [-0.8, 0.75, -4.32]], tailS: [0.3, 0.14],
    ind: [1.0, 0.75, 4.32, 1.0, 0.75, -4.32], exh: [-0.8, 0.3, -4.36], smoke: 0.7,
    glow: [4.2, 7.5, 7.8], cone: [[0.7, 0.75, 4.35], [-0.7, 0.75, 4.35]], coneS: [2.0, 11], len: 8.6 },
};
const FL = { head: [], tail: [], ind: null, exh: [0.16, 0.3, -0.72], smoke: 1,   // 36_scooter fleet, box model
  glow: [2.4, 4.2, 3.5], cone: [[0, 0.86, 0.84]], coneS: [1.5, 11], len: 1.85 };
// code122 loi 2/6/7/8: GLB scooter lamp anchors (vertex-cluster measurements of
// the Sketchfab-lite models, local metres). Overlays LL.scooter / FL whenever a
// live or fleet bike carries userData.bikeKind, so each swapped bike keeps
// exactly one head lamp and one tail lamp fitted to the new model.
const GB = {
  wave: { head: [[0, 0.66, 0.70]], headS: [0.13, 0.1], tail: [[0, 0.72, -0.87]], tailS: [0.13, 0.07],
    ind: [0.2, 0.72, 0.66, 0.14, 0.6, -0.86], exh: [0.15, 0.24, -0.8], smoke: 1,
    glow: [2.4, 4.2, 3.6], cone: [[0, 0.68, 0.72]], coneS: [1.5, 11], len: 1.5 },
  air: { head: [[0, 0.66, 0.67]], headS: [0.13, 0.1], tail: [[0, 0.67, -0.88]], tailS: [0.13, 0.07],
    ind: [0.2, 0.72, 0.63, 0.14, 0.6, -0.87], exh: [0.15, 0.24, -0.81], smoke: 1,
    glow: [2.4, 4.2, 3.6], cone: [[0, 0.68, 0.69]], coneS: [1.5, 11], len: 1.5 },
  cub: { head: [[0, 0.69, 0.73]], headS: [0.13, 0.1], tail: [[0, 0.62, -0.72]], tailS: [0.13, 0.07],
    ind: [0.2, 0.75, 0.69, 0.14, 0.56, -0.71], exh: [0.15, 0.24, -0.66], smoke: 1,
    glow: [2.4, 4.2, 3.4], cone: [[0, 0.71, 0.75]], coneS: [1.5, 11], len: 1.4 },
  dau: { head: [[0, 0.73, 0.64]], headS: [0.13, 0.1], tail: [[0, 0.65, -0.94]], tailS: [0.13, 0.07],
    ind: [0.2, 0.79, 0.6, 0.14, 0.6, -0.93], exh: [0.15, 0.24, -0.88], smoke: 1,
    glow: [2.4, 4.2, 3.8], cone: [[0, 0.75, 0.66]], coneS: [1.5, 11], len: 1.6 },
  // code154: Z1000 rental bike (moto_to). Anchors measured off the rebuilt GLB
  // (tools/moto/build_moto.py prints head/tail/exh); len = 2.05 m real size.
  moto_to: { head: [[0, 0.64, 0.72]], headS: [0.14, 0.1], tail: [[0, 0.70, -0.90]], tailS: [0.15, 0.08],
    ind: [0.2, 0.70, 0.62, 0.14, 0.62, -0.88], exh: [0.15, 0.28, 0.22], smoke: 1,
    glow: [2.6, 4.4, 3.8], cone: [[0, 0.66, 0.74]], coneS: [1.6, 12], len: 2.05 },
};

export function create(ctx) {
  const { THREE } = ctx;
  if (!THREE || !ctx.scene) return { id: 'vehdetail' };

  // ---------------- shared resources ----------------
  const root = new THREE.Group();
  root.name = 'vehdetail';
  ctx.scene.add(root);
  const owned = [];   // geometries / materials / textures to dispose
  const own = (o) => { owned.push(o); return o; };

  function radialTex(soft) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(soft, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    if ('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return own(t);
  }
  const glowTex = radialTex(0.35), puffTex = radialTex(0.55);

  function pool(geo, mat, n, name) {
    const m = new THREE.InstancedMesh(own(geo), own(mat), n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, new THREE.Color(1, 1, 1));
    if (m.instanceColor.setUsage) m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.count = 0; m.visible = false; m.frustumCulled = false; m.name = 'vd-' + name;
    m.castShadow = false; m.receiveShadow = false;
    root.add(m);
    return m;
  }

  // lamps: unit box, colour (×intensity, >1 blooms) per instance
  const lamp = pool(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), K_MAX * 8, 'lamp');
  // wheel hubs: unit wheel (axis x, radius 1, width 1) — silver disc, dark spokes, bright cap
  const hubGeo = (() => {
    const parts = [];
    const add = (g, col) => {
      const ng = g.index ? g.toNonIndexed() : g;
      const n = ng.attributes.position.count, c = new Float32Array(n * 3), cc = new THREE.Color(col);
      for (let i = 0; i < n; i++) { c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b; }
      ng.setAttribute('color', new THREE.BufferAttribute(c, 3));
      ng.deleteAttribute('uv');
      parts.push(ng);
    };
    add(new THREE.CylinderGeometry(0.64, 0.64, 1.04, 14).rotateZ(Math.PI / 2), 0xaeb4bb);
    for (let k = 0; k < 5; k++) add(new THREE.BoxGeometry(1.1, 0.13, 1.16).rotateX(k * Math.PI / 5), 0x2a2d32);
    add(new THREE.CylinderGeometry(0.2, 0.2, 1.14, 10).rotateZ(Math.PI / 2), 0xe4e8ec);
    let n = 0; for (const p of parts) n += p.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    for (const p of parts) {
      pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3);
      col.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; p.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  })();
  const hub = pool(hubGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), K_MAX * 4, 'hub');
  const tyre = pool(new THREE.CylinderGeometry(1, 1, 1, 14).rotateZ(Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0x1b1c1f }), K_MAX * 4, 'tyre');
  // night ground pools (additive, flat)
  const glow = pool(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false }), K_MAX * 2, 'glow');
  // headlight cones: apex at origin, opening along +z, brightness fades with length
  const coneGeo = (() => {
    const g = new THREE.CylinderGeometry(1, 0.03, 1, 16, 4, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const k = Math.pow(1 - clamp(p.getZ(i), 0, 1), 1.6); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  })();
  const coneMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.13, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const cone = pool(coneGeo, coneMat, K_MAX * 2, 'cone');
  // particles: camera-facing soft puffs (exhaust / spray / dust)
  const puff = pool(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0.2 }), PART_MAX, 'puff');
  const pools = [lamp, hub, tyre, glow, cone, puff];
  // small FX live on layer 5: the main camera sees them, the lake mirror pass does not
  for (const m of [glow, cone, puff]) m.layers.set(5);
  if (ctx.camera && ctx.camera.layers) ctx.camera.layers.enable(5);

  // ---------------- data sources ----------------
  let T = null;   // traffic instanced meshes + per-vehicle motion estimate
  function bindTraffic() {
    const tr = ctx.traffic;
    if (!tr || !tr.group) return null;
    // the vehicle meshes are added as one block (scooter wheels first); traffic-light
    // poles etc. may come before it, so locate the block by the scooter wheel geometry
    const all = tr.group.children;
    let b = -1;
    for (let k = 0; k < all.length && b < 0; k++) {
      const gp = all[k].isInstancedMesh && all[k].geometry && all[k].geometry.parameters;
      if (gp && all[k].geometry.type === 'CylinderGeometry' && gp.radiusTop === 0.3 && gp.height === 0.12) b = k;
    }
    const c = b >= 0 ? all.slice(b, b + 20) : [];
    const ok = c.length === 20 && c.every((m) => m.isInstancedMesh) && c[0].count === c[1].count * 2 &&
      c[12].count === c[9].count * 2 && c[19].count === c[17].count * 2 && c[2].count >= c[1].count &&
      c[9].geometry.parameters && c[9].geometry.parameters.depth === 3.6;
    if (!ok) { console.warn('[vehdetail] traffic layout not recognised — traffic decoration off'); return null; }
    const mk = (mesh, r) => {
      const n = mesh.instanceMatrix.count;   // capacity: count follows the player
      return { mesh, n, r, live: 0, init: false, ox: new Float32Array(n), oz: new Float32Array(n), oh: new Float32Array(n),
        spd: new Float32Array(n), acc: new Float32Array(n), yaw: new Float32Array(n), ang: new Float32Array(n),
        brakeT: new Float32Array(n), indT: new Float32Array(n), indS: new Int8Array(n) };
    };
    return { group: tr.group, sets: [mk(c[1], 0.3), mk(c[9], 0.33), mk(c[14], 0.5), mk(c[17], 0.33)],
      torso: c[2], head: c[3] };
  }
  function estimate(S, h) {
    const a = S.mesh.instanceMatrix.array, kS = Math.min(1, 6 * h), kA = Math.min(1, 4 * h), kY = Math.min(1, 4 * h);
    // traffic packs the vehicles near the player into slots [0..count); slots past
    // that keep the matrix of a vehicle that is no longer drawn, and decorating
    // those left bare tyres standing around the city
    const was = S.live;
    S.live = Math.min(S.n, S.mesh.count);
    for (let i = 0; i < S.live; i++) {
      const o = i * 16, x = a[o + 12], z = a[o + 14], hd = Math.atan2(a[o + 8], a[o + 10]);
      if (!S.init || i >= was) { S.ox[i] = x; S.oz[i] = z; S.oh[i] = hd; S.spd[i] = S.acc[i] = S.yaw[i] = S.brakeT[i] = S.indT[i] = 0; continue; }
      let v = Math.hypot(x - S.ox[i], z - S.oz[i]) / h;
      if (v > 40) v = S.spd[i];                       // edge switch / respawn jump
      const s0 = S.spd[i], s1 = s0 + (v - s0) * kS;
      S.acc[i] += ((s1 - s0) / h - S.acc[i]) * kA;
      S.spd[i] = s1;
      // traffic snaps its heading when it takes a junction: turn that jump into a
      // short turn (yaw pulse -> lean) and blink the indicator on that side
      const dh = wrapA(hd - S.oh[i]);
      if (Math.abs(dh) > 0.35 && s1 > 0.5) {
        S.yaw[i] = clamp(dh / 0.6, -1.5, 1.5);
        S.indT[i] = 1.6; S.indS[i] = dh > 0 ? 1 : -1;
      } else {
        S.yaw[i] += (clamp(dh / h, -1.5, 1.5) - S.yaw[i]) * kY;
        if (Math.abs(S.yaw[i]) > 0.22 && s1 > 1) { S.indT[i] = 1.1; S.indS[i] = S.yaw[i] > 0 ? 1 : -1; } else S.indT[i] -= h;
      }
      S.ang[i] = (S.ang[i] + s1 * h / S.r) % TAU;
      if (S.acc[i] < -0.7 || s1 < 0.35) S.brakeT[i] = 0.5; else S.brakeT[i] -= h;
      S.ox[i] = x; S.oz[i] = z; S.oh[i] = hd;
    }
    S.init = true;
  }

  // live 32_vehicles bodies (player's ride, spawned bikes): list refreshed 2×/s
  let live = [], liveT = 0;
  const liveInfo = new WeakMap();   // veh -> { wheels:[{m,r,w,rear}] , ang }
  function infoOf(v) {
    const body = v.group.children[0] || v.group;
    const bk = body.userData.bikeKind || '';
    let inf = liveInfo.get(v);
    // code141 loi 1: capture is rebuilt after the async GLB swap. The old
    // permanent cache kept the box-model wheel meshes that the swap detaches
    // and disposes; their frozen matrixWorld then drew hub instances lying
    // flat near spawn - the "loose wheel" in the owner's longbanh.jpg.
    if (inf && inf.bk === bk) return inf;
    inf = { wheels: [], bk };
    body.traverse((o) => {
      const g = o.geometry;
      if (o.isMesh && g && g.type === 'CylinderGeometry' && g.parameters.radialSegments === 12 &&
          o.parent && o.parent.isGroup && o.parent !== body) {
        inf.wheels.push({ m: o, r: g.parameters.radiusTop, w: g.parameters.height, rear: o.parent.position.z < 0 });
      }
    });
    liveInfo.set(v, inf);
    return inf;
  }
  // code141 loi 1: true only while the mesh is still in the vehicle's scene
  function attachedTo(o, root) {
    let p = o;
    while (p) { if (p === root) return true; p = p.parent; }
    return false;
  }

  // lake scooter fleet (36_scooter models with their own lamps / spoked wheels)
  const FN = 32;
  const F = { ox: new Float32Array(FN), oz: new Float32Array(FN), oh: new Float32Array(FN), spd: new Float32Array(FN),
    yaw: new Float32Array(FN), roll: new Float32Array(FN), init: false };
  const fleetKids = () => (ctx.fleet && ctx.fleet.group ? ctx.fleet.group.children : null);

  // ---------------- state ----------------
  let enabled = true, qName = 'high', Q = QUAL.high, qT = 0, simClock = 0, started = false;
  const stats = { near: 0, leaned: 0, emitted: [0, 0, 0], lastPlayer: null };
  const player = { brake: false, ind: 0, blink: false, hubs: 0, lampsOn: false, engine: false };

  function refreshQuality() {
    const perf = ctx.addons && ctx.addons.find((a) => a.id === 'perf');
    let q = perf ? perf.quality : (ctx.lowfx ? 'low' : 'high');
    if (q === 'auto') q = perf && perf.autoLevel >= 2 ? 'med' : 'high';
    if (ctx.lowfx && q !== 'low' && !perf) q = 'low';
    if (!QUAL[q]) q = 'high';
    qName = q; Q = QUAL[q];
  }

  // near list (sorted by distance): kind 0..3 = traffic sets, 4 = live, 5 = fleet
  const nD = new Float32Array(K_MAX), nK = new Int8Array(K_MAX), nI = new Int32Array(K_MAX);
  let nN = 0, cx = 0, cz = 0, R2 = 0, K = 0;
  function consider(kind, idx, x, z) {
    const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
    if (d2 > R2) return;
    if (nN === K && d2 >= nD[K - 1]) return;
    let j = nN < K ? nN++ : K - 1;
    while (j > 0 && nD[j - 1] > d2) { nD[j] = nD[j - 1]; nK[j] = nK[j - 1]; nI[j] = nI[j - 1]; j--; }
    nD[j] = d2; nK[j] = kind; nI[j] = idx;
  }

  // current basis (origin O, axes X Y Z) of the vehicle being decorated
  const B = new Float32Array(12);
  function basisYawRoll(x, y, z, h, roll) {
    const s = Math.sin(h), c = Math.cos(h), cr = Math.cos(roll), sr = Math.sin(roll);
    B[0] = x; B[1] = y; B[2] = z;
    B[3] = c * cr; B[4] = sr; B[5] = -s * cr;          // X = X0 cos r + Y0 sin r
    B[6] = -c * sr; B[7] = cr; B[8] = s * sr;          // Y = -X0 sin r + Y0 cos r
    B[9] = s; B[10] = 0; B[11] = c;
  }
  function basisFromMatrix(e) {
    B[0] = e[12]; B[1] = e[13]; B[2] = e[14];
    B[3] = e[0]; B[4] = e[1]; B[5] = e[2]; B[6] = e[4]; B[7] = e[5]; B[8] = e[6]; B[9] = e[8]; B[10] = e[9]; B[11] = e[10];
  }
  // world point of local (lx,ly,lz) -> P
  const P = new Float32Array(3);
  function loc(lx, ly, lz) {
    P[0] = B[0] + B[3] * lx + B[6] * ly + B[9] * lz;
    P[1] = B[1] + B[4] * lx + B[7] * ly + B[10] * lz;
    P[2] = B[2] + B[5] * lx + B[8] * ly + B[11] * lz;
  }
  function put(mesh, i, ax, ay, az, bx, by, bz, cx_, cy, cz_, px, py, pz) {
    const e = mesh.instanceMatrix.array, o = i * 16;
    e[o] = ax; e[o + 1] = ay; e[o + 2] = az; e[o + 3] = 0;
    e[o + 4] = bx; e[o + 5] = by; e[o + 6] = bz; e[o + 7] = 0;
    e[o + 8] = cx_; e[o + 9] = cy; e[o + 10] = cz_; e[o + 11] = 0;
    e[o + 12] = px; e[o + 13] = py; e[o + 14] = pz; e[o + 15] = 1;
  }
  function col(mesh, i, r, g, b) {
    const c = mesh.instanceColor.array, o = i * 3;
    c[o] = r; c[o + 1] = g; c[o + 2] = b;
  }
  let nLamp = 0, nHub = 0, nTyre = 0, nGlow = 0, nCone = 0;
  function addLamp(lx, ly, lz, sx, sy, r, g, b) {
    if (nLamp >= lamp.instanceMatrix.count) return;
    loc(lx, ly, lz);
    put(lamp, nLamp, B[3] * sx, B[4] * sx, B[5] * sx, B[6] * sy, B[7] * sy, B[8] * sy, B[9] * 0.05, B[10] * 0.05, B[11] * 0.05, P[0], P[1], P[2]);
    col(lamp, nLamp++, r, g, b);
  }
  function addHub(lx, ly, lz, r, w, a, withTyre) {
    loc(lx, ly, lz);
    const ca = Math.cos(a), sa = Math.sin(a);
    // spin about X: Y' = Y cos a + Z sin a, Z' = -Y sin a + Z cos a
    const yx = B[6] * ca + B[9] * sa, yy = B[7] * ca + B[10] * sa, yz = B[8] * ca + B[11] * sa;
    const zx = -B[6] * sa + B[9] * ca, zy = -B[7] * sa + B[10] * ca, zz = -B[8] * sa + B[11] * ca;
    if (nHub < hub.instanceMatrix.count) put(hub, nHub++, B[3] * w, B[4] * w, B[5] * w, yx * r, yy * r, yz * r, zx * r, zy * r, zz * r, P[0], P[1], P[2]);
    if (withTyre && nTyre < tyre.instanceMatrix.count) {
      put(tyre, nTyre++, B[3] * w, B[4] * w, B[5] * w, B[6] * r, B[7] * r, B[8] * r, B[9] * r, B[10] * r, B[11] * r, P[0], P[1], P[2]);
    }
  }
  function addGlow(w, l, dz, r, g, b) {
    if (nGlow >= glow.instanceMatrix.count) return;
    let fx = B[9], fz = B[11];
    const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    put(glow, nGlow, fz * w, 0, -fx * w, 0, 1, 0, fx * l, 0, fz * l, B[0] + fx * dz, B[1] + 0.04, B[2] + fz * dz);
    col(glow, nGlow++, r, g, b);
  }
  function addCone(lx, ly, lz, rad, len, k) {
    if (nCone >= cone.instanceMatrix.count) return;
    loc(lx, ly, lz);
    const t = 0.1, ct = Math.cos(t), st = Math.sin(t);   // aim slightly down
    const zx = B[9] * ct - B[6] * st, zy = B[10] * ct - B[7] * st, zz = B[11] * ct - B[8] * st;
    const yx = B[6] * ct + B[9] * st, yy = B[7] * ct + B[10] * st, yz = B[8] * ct + B[11] * st;
    put(cone, nCone, B[3] * rad, B[4] * rad, B[5] * rad, yx * rad * 0.55, yy * rad * 0.55, yz * rad * 0.55, zx * len, zy * len, zz * len, P[0], P[1], P[2]);
    col(cone, nCone++, 1.0 * k, 0.88 * k, 0.62 * k);
  }

  // ---------------- particles ----------------
  const pX = new Float32Array(PART_MAX), pY = new Float32Array(PART_MAX), pZ = new Float32Array(PART_MAX);
  const vX = new Float32Array(PART_MAX), vY = new Float32Array(PART_MAX), vZ = new Float32Array(PART_MAX);
  const pAge = new Float32Array(PART_MAX), pLife = new Float32Array(PART_MAX);
  const pS0 = new Float32Array(PART_MAX), pS1 = new Float32Array(PART_MAX), pKind = new Int8Array(PART_MAX);
  let nPart = 0;
  const KIND = [   // [r,g,b, life, s0, s1, buoyancy, drag]
    [0.66, 0.68, 0.7, 1.5, 0.12, 0.75, 0.35, 1.2],    // 0 exhaust
    [0.86, 0.91, 0.96, 0.5, 0.12, 0.55, -7.0, 0.6],   // 1 spray
    [0.74, 0.66, 0.52, 1.0, 0.2, 1.0, 0.1, 1.6],      // 2 dust
  ];
  let partLight = 1;
  function emit(kind, x, y, z, vx, vy, vz) {
    if (nPart >= Q.part) return;
    const k = KIND[kind], i = nPart++;
    pX[i] = x; pY[i] = y; pZ[i] = z; vX[i] = vx; vY[i] = vy; vZ[i] = vz;
    pAge[i] = 0; pLife[i] = k[3] * (0.8 + Math.random() * 0.4);
    pS0[i] = k[4]; pS1[i] = k[5] * (0.8 + Math.random() * 0.4); pKind[i] = kind;
    col(puff, i, k[0] * partLight, k[1] * partLight, k[2] * partLight);
    stats.emitted[kind]++;
  }
  function stepParticles(dt) {
    let i = 0;
    while (i < nPart) {
      pAge[i] += dt;
      if (pAge[i] >= pLife[i]) {   // swap-remove (copy last into i)
        const j = --nPart;
        if (i !== j) {
          pX[i] = pX[j]; pY[i] = pY[j]; pZ[i] = pZ[j]; vX[i] = vX[j]; vY[i] = vY[j]; vZ[i] = vZ[j];
          pAge[i] = pAge[j]; pLife[i] = pLife[j]; pS0[i] = pS0[j]; pS1[i] = pS1[j]; pKind[i] = pKind[j];
          const c = puff.instanceColor.array; c[i * 3] = c[j * 3]; c[i * 3 + 1] = c[j * 3 + 1]; c[i * 3 + 2] = c[j * 3 + 2];
        }
        continue;
      }
      const k = KIND[pKind[i]], dr = Math.max(0, 1 - k[7] * dt);
      vX[i] *= dr; vZ[i] *= dr; vY[i] = vY[i] * dr + k[6] * dt;
      pX[i] += vX[i] * dt; pY[i] += vY[i] * dt; pZ[i] += vZ[i] * dt;
      if (pY[i] < 0.02) { pY[i] = 0.02; vY[i] = 0; }
      i++;
    }
  }
  function writeParticles() {
    const e = ctx.camera.matrixWorld.elements;
    for (let i = 0; i < nPart; i++) {
      const t = pAge[i] / pLife[i];
      const s = (pS0[i] + (pS1[i] - pS0[i]) * Math.sqrt(t)) * (t < 0.12 ? t / 0.12 : 1) * (1 - t * t * 0.7);
      put(puff, i, e[0] * s, e[1] * s, e[2] * s, e[4] * s, e[5] * s, e[6] * s, e[8] * s, e[9] * s, e[10] * s, pX[i], pY[i], pZ[i]);
    }
    puff.count = nPart;
  }
  const rnd = () => Math.random() - 0.5;

  // ---------------- per-vehicle decoration ----------------
  // shared light colours (×intensity so the post bloom picks them up)
  const HEAD = [1.0, 0.92, 0.74], RED = [1.0, 0.07, 0.035], AMB = [1.0, 0.5, 0.04];
  let night = 0, wet = 0, blinkOn = false, emitOK = false;
  function decorate(L, spd, acc, brake, ind, engine, smokeD2) {
    // lamps
    if (engine) {
      const headK = L.headAlways ? 1.6 + night * 0.8 : night * 2.2;
      if (headK > 0.15 && L.head) for (const p of L.head) addLamp(p[0], p[1], p[2], L.headS[0], L.headS[1], HEAD[0] * headK, HEAD[1] * headK, HEAD[2] * headK);
      // code122 loi 6: tail lamp dim by day (was 0.6 -> a bright red sticker),
      // only truly bright at night / under braking
      // night gain kept <=1 so tone-mapping keeps the core RED (1.5 washed to orange)
      const tk = brake ? 3.4 : 0.22 + night * 0.8;
      if (L.tail) for (const p of L.tail) addLamp(p[0], p[1], p[2], L.tailS[0] * (brake ? 1.06 : 1), L.tailS[1] * (brake ? 1.1 : 1), RED[0] * tk, RED[1] * tk, RED[2] * tk);
      if (ind && blinkOn && L.ind) {
        const s = ind, q = L.ind, k = 2.8;
        addLamp(q[0] * s, q[1], q[2], 0.07, 0.06, AMB[0] * k, AMB[1] * k, AMB[2] * k);
        addLamp(q[3] * s, q[4], q[5], 0.07, 0.06, AMB[0] * k, AMB[1] * k, AMB[2] * k);
      }
      // night: ground pools + cones
      if (night > 0.2) {
        const gk = night * 0.55;
        // one lamp = ONE patch of light: the short pool plus the cone hitting the road further on
        // looked like two headlights, so single-lamp bikes get a longer pool and no cone
        const one = L.cone.length === 1;
        if (one) addGlow(L.glow[0] * 1.15, L.glow[1] * 1.8, L.glow[2] + L.glow[1] * 0.4, HEAD[0] * gk, HEAD[1] * gk, HEAD[2] * gk);
        else addGlow(L.glow[0], L.glow[1], L.glow[2], HEAD[0] * gk, HEAD[1] * gk, HEAD[2] * gk);
        const rk = night * (brake ? 0.55 : 0.22);
        addGlow(L.glow[0] * 0.5, 1.6, -L.len * 0.5 - 0.7, RED[0] * rk, RED[1] * rk * 2, RED[2] * rk * 2);
        if (Q.cones && !one) for (const p of L.cone) addCone(p[0], p[1], p[2], L.coneS[0], L.coneS[1], night);
      }
    }
    // particles (only close to the camera and while the sim runs)
    if (!emitOK || smokeD2 > Q.smokeR * Q.smokeR) return;
    const dt = frameDt;
    if (engine && L.exh && L.smoke) {
      const rate = (acc > 0.4 ? 7 : spd < 0.5 ? 2.4 : 3.2) * L.smoke * (Q.part / PART_MAX + 0.35);
      if (Math.random() < rate * dt) {
        loc(L.exh[0], L.exh[1], L.exh[2]);
        const back = spd * 0.12 - 0.7;
        emit(0, P[0], P[1], P[2], B[9] * back + rnd() * 0.3, 0.25 + Math.random() * 0.25, B[11] * back + rnd() * 0.3);
      }
    }
  }
  // spray / dust from a rear wheel contact point (P must hold the wheel centre)
  function wheelFx(spd, r) {
    if (!emitOK || spd < 3) return;
    const dt = frameDt;
    if (wet > 0.15) {
      const rate = 34 * wet * Math.min(1, spd / 14) * (Q.part / PART_MAX + 0.25);
      if (Math.random() < rate * dt) {
        const b = -spd * 0.22;
        emit(1, P[0] - B[9] * r, 0.06, P[2] - B[11] * r, B[9] * b + B[3] * rnd() * 2, 1.4 + Math.random() * 1.2, B[11] * b + B[5] * rnd() * 2);
      }
    } else if (wet < 0.03 && spd > 11) {
      if (Math.random() < 3.5 * dt) emit(2, P[0] - B[9] * r, 0.1, P[2] - B[11] * r, -B[9] * spd * 0.15 + rnd(), 0.35, -B[11] * spd * 0.15 + rnd());
    }
  }

  // ---------------- hooks ----------------
  let frameDt = 0;
  function update(h) {
    simClock += h;
    if (!T) T = bindTraffic();
    if (T) for (const S of T.sets) estimate(S, h);
    const kids = fleetKids();
    if (kids) {
      const n = Math.min(FN, kids.length), k = Math.min(1, 4 * h);
      for (let i = 0; i < n; i++) {
        const g = kids[i], x = g.position.x, z = g.position.z, hd = g.rotation.y;
        if (F.init) {
          F.spd[i] += (Math.min(30, Math.hypot(x - F.ox[i], z - F.oz[i]) / h) - F.spd[i]) * k;
          F.yaw[i] += (clamp(wrapA(hd - F.oh[i]) / h, -1.5, 1.5) - F.yaw[i]) * k;
        }
        F.ox[i] = x; F.oz[i] = z; F.oh[i] = hd;
      }
      F.init = true;
    }
  }

  const leanTouched = new Set();
  function frame(dt) {
    frameDt = dt;
    started = !!(ctx.state && ctx.state.started);
    const cam = ctx.camera;
    if (!enabled || !cam) { for (const m of pools) m.visible = false; return; }
    qT -= dt; if (qT <= 0) { qT = 1; refreshQuality(); }
    night = clamp(+ctx.night || 0, 0, 1);
    wet = ctx.weather ? clamp(+ctx.weather.wet || 0, 0, 1) : 0;
    blinkOn = (simClock * 1.5) % 1 < 0.55;
    emitOK = !(ctx.state && ctx.state.paused) && dt > 0;
    partLight = 0.35 + 0.65 * (1 - night);
    cx = cam.position.x; cz = cam.position.z; R2 = Q.R * Q.R; K = Q.K; nN = 0;
    nLamp = nHub = nTyre = nGlow = nCone = 0;
    if (!T) T = bindTraffic();

    // ---- candidates ----
    const trafficOn = T && T.group.visible !== false;
    if (trafficOn) for (let s = 0; s < 4; s++) {
      const S = T.sets[s]; if (!S.init) continue;
      for (let i = 0; i < Math.min(S.live, S.mesh.count); i++) consider(s, i, S.ox[i], S.oz[i]);
    }
    liveT -= dt;
    if (liveT <= 0) { liveT = 0.5; live = liveVehicles(); }
    for (let i = 0; i < live.length; i++) {
      const v = live[i];
      if (!v.group.parent || !v.group.visible) continue;
      consider(4, i, v.state.x, v.state.z);
    }
    const kids = fleetKids();
    if (kids && F.init && ctx.fleet.group.visible !== false) for (let i = 0; i < Math.min(FN, kids.length); i++) if (kids[i].visible) consider(5, i, F.ox[i], F.oz[i]);
    stats.near = nN;
    stats.lastPlayer = null;

    // ---- decorate nearest first ----
    let leaned = 0;
    const ps = ctx.player && ctx.player.state;
    for (let j = 0; j < nN; j++) {
      const kind = nK[j], i = nI[j], d2 = nD[j];
      if (kind < 4) {
        const S = T.sets[kind], L = TL[kind], spd = S.spd[i];
        const roll = (L.lean && Q.lean) ? -clamp(S.yaw[i] * spd * 0.055, -0.36, 0.36) : 0;
        basisYawRoll(S.ox[i], 0, S.oz[i], S.oh[i], roll);
        if (L.lean && Math.abs(roll) > 0.004) { leanScooter(i); leaned++; }
        const ind = S.indT[i] > 0 ? S.indS[i] : 0;
        decorate(L, spd, S.acc[i], S.brakeT[i] > 0, ind, true, d2);
        const fx = d2 < Q.smokeR * Q.smokeR;
        for (let k = 0; k < L.wheels.length; k++) {
          const w = L.wheels[k];
          addHub(w[0], w[1], w[2], w[3], w[4], S.ang[i] * (S.r / w[3]), L.tyre);
          if (fx && w[2] < 0) { loc(w[0], w[1], w[2]); wheelFx(spd, w[3]); }
        }
      } else if (kind === 4) {
        const v = live[i], st = v.state;
        v.group.updateMatrixWorld(true);
        const body = v.group.children[0] || v.group;
        // code122 loi 2/7: swapped bikes (GLB) use the per-kind GB anchors
        const bk = body.userData.bikeKind;
        const L = (bk && GB[bk]) || LL[v.type] || LL.scooter;
        basisFromMatrix(body.matrixWorld.elements);
        const engine = !!st.occupied || (ps && ps.vehicle === v);
        const spd = st.speed || 0;
        const brake = engine && ((st.brake || 0) > 0.05 || spd < 0.25);
        const ind = engine && spd > 1 && Math.abs(st.steer || 0) > 0.5 ? (st.steer > 0 ? 1 : -1) : 0;
        const inf = infoOf(v);
        decorate(L, spd, (st.throttle || 0) > 0.3 ? 1 : 0, brake, ind, engine, d2);
        {
          let n = 0;
          const fx = d2 < Q.smokeR * Q.smokeR;
          for (let k = 0; k < inf.wheels.length; k++) {
            const w = inf.wheels[k];
            const e = w.m.matrixWorld.elements;   // includes the body's own wheel spin
            // code141 loi 1: drop stale captures - detached mesh (GLB swap),
            // non-horizontal wheel axis (identity matrixWorld before first
            // scene update), or wheel not sitting on this vehicle.
            if (!attachedTo(w.m, v.group) || Math.abs(e[5]) > 0.5 ||
                Math.hypot(e[12] - st.x, e[14] - st.z) > 4) continue;
            // hub axis (x) = wheel axis (local y); right-handed: hub y -> wheel z, hub z -> wheel x
            if (nHub < hub.instanceMatrix.count) {
              put(hub, nHub++, e[4] * w.w, e[5] * w.w, e[6] * w.w, e[8] * w.r, e[9] * w.r, e[10] * w.r, e[0] * w.r, e[1] * w.r, e[2] * w.r, e[12], e[13], e[14]);
              n++;
            }
            if (fx && w.rear && engine) { P[0] = e[12]; P[1] = e[13]; P[2] = e[14]; wheelFx(spd, w.r); }
          }
          if (ps && ps.vehicle === v) player.hubs = n;
        }
        if (ps && ps.vehicle === v) {
          player.brake = brake; player.ind = ind; player.blink = !!ind && blinkOn; player.engine = engine;
          player.lampsOn = night > 0.2; stats.lastPlayer = j;
        }
      } else {
        const g = kids[i], spd = F.spd[i];
        if (!g.visible) continue;
        const roll = Q.lean ? -clamp(F.yaw[i] * spd * 0.055, -0.3, 0.3) : 0;
        F.roll[i] = roll; g.rotation.z = roll;
        basisYawRoll(F.ox[i], g.position.y, F.oz[i], F.oh[i], roll);
        // code122 loi 2/7: fleet bikes are GLB-swapped too (userData.bikeKind)
        const fbk = g.userData.bikeKind;
        decorate((fbk && GB[fbk]) || FL, spd, 0, false, 0, spd > 0.5, d2);
      }
    }
    stats.leaned = leaned;
    if (leaned) { T.sets[0].mesh.instanceMatrix.needsUpdate = true; T.torso.instanceMatrix.needsUpdate = true; T.head.instanceMatrix.needsUpdate = true; }
    if (stats.lastPlayer === null) { player.brake = false; player.ind = 0; player.blink = false; player.hubs = 0; player.engine = false; }

    if (emitOK) stepParticles(dt);
    writeParticles();
    lamp.count = nLamp; hub.count = nHub; tyre.count = nTyre; glow.count = nGlow; cone.count = nCone;
    coneMat.opacity = qName === 'high' ? 0.13 : 0.1;
    for (const m of pools) {
      m.visible = m.count > 0;
      if (m.visible) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
  }

  // copy the rolled basis axes into an instance matrix (position untouched)
  function write(arr, off) {
    arr[off] = B[3]; arr[off + 1] = B[4]; arr[off + 2] = B[5];
    arr[off + 4] = B[6]; arr[off + 5] = B[7]; arr[off + 6] = B[8];
    arr[off + 8] = B[9]; arr[off + 9] = B[10]; arr[off + 10] = B[11];
  }
  // rider + bike roll for traffic scooter i (current basis B already rolled)
  function leanScooter(i) {
    const sb = T.sets[0].mesh.instanceMatrix.array, o = i * 16;
    write(sb, o);
    write(T.torso.instanceMatrix.array, o);
    write(T.head.instanceMatrix.array, o);
    // pillions are packed right after the scooter slots, in no fixed relation to i
    for (let pj = T.sets[0].mesh.count; pj < T.torso.count; pj++) {
      const ta = T.torso.instanceMatrix.array, po = pj * 16;
      if (Math.hypot(ta[po + 12] - B[0], ta[po + 14] - B[2]) < 0.6) { write(ta, po); write(T.head.instanceMatrix.array, po); break; }
    }
  }

  function dispose() {
    if (root.parent) root.parent.remove(root);
    for (const o of owned) if (o && o.dispose) o.dispose();
    for (const m of pools) if (m.dispose) m.dispose();
    owned.length = 0;
  }

  return {
    id: 'vehdetail',
    helpTitle: ['Xe chi tiết', 'Vehicle detail'],
    help: [
      { key: '—', vi: 'Đèn phanh sáng khi giảm tốc/dừng, xi-nhan nháy khi đánh lái mạnh', en: 'Brake lights glow when slowing or stopped; indicators blink on hard steering' },
      { key: '—', vi: 'Ban đêm: đèn pha chiếu sáng mặt đường; trời mưa: bánh xe bắn nước', en: 'At night headlights light the road; in the rain wheels throw spray' },
      { key: 'F4', vi: 'Chất lượng đồ họa quyết định số xe được làm chi tiết', en: 'Graphics quality sets how many vehicles get the extra detail' },
    ],
    update, frame, dispose,
    get enabled() { return enabled; },
    set enabled(v) { enabled = !!v; if (!enabled) for (const m of pools) m.visible = false; },
    get quality() { return qName; },
    pools,
    // test aid: motion estimate of traffic vehicle (set 0..3 = scooter, car, bus, cyclo; index)
    sample(set, i) {
      const S = T && T.sets[set];
      if (!S || i < 0 || i >= S.n) return null;
      return { x: S.ox[i], z: S.oz[i], h: S.oh[i], spd: S.spd[i], acc: S.acc[i], yaw: S.yaw[i], ang: S.ang[i], brake: S.brakeT[i] > 0, ind: S.indT[i] > 0 ? S.indS[i] : 0 };
    },
    nearList() { const out = []; for (let j = 0; j < nN; j++) out.push([nK[j], nI[j], Math.sqrt(nD[j])]); return out; },
    debug() {
      return {
        quality: qName, Q: { K: Q.K, R: Q.R, part: Q.part, cones: Q.cones }, traffic: !!T,
        near: stats.near, leaned: stats.leaned, night: +night.toFixed(2), wet: +wet.toFixed(2),
        counts: { lamp: lamp.count, hub: hub.count, tyre: tyre.count, glow: glow.count, cone: cone.count, puff: puff.count },
        emitted: stats.emitted.slice(), player: Object.assign({}, player),
        live: live.length, fleet: (fleetKids() || []).length,
      };
    },
  };
}
