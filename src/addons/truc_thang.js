// code114: sightseeing helicopter — buy a ticket at a pad, fly it yourself for 3 min.
// Pads: one by Ba Dinh square, one on the Red River bank by the canoe dock.
// Flight: arrows steer, Space climbs, Shift descends; auto-hover when hands off.
// No crash/damage: buildings push you out gently, map edge turns you back.
import { LAYOUT } from '../core/00_const.js';
import { drawIcon, addSpots } from './mapicons.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { people } from './nguoi_that.js';

const FEE = 200000;          // dong per ticket
const RIDE_S = 180;          // 3 minutes
const VMAX = 25;             // m/s horizontal cap
const AMIN = 8, AMAX = 160;  // altitude window
const PAD_R = 9;             // pad disc radius
const VHOME = 42;            // m/s on the way back by itself (was stuck at 5.4 = 20 km/h)
const LAND_R = 5.5;          // must be over the H to finish landing

const RADIO = [
  { id: 'guom', x: -30, z: 150, r: 140, vi: 'Bãi bay gọi: bên dưới là Hồ Gươm, tháp nhỏ giữa hồ là Tháp Rùa.' },
  { id: 'longbien', x: 1160, z: -160, r: 230, vi: 'Bãi bay gọi: bên dưới là cầu Long Biên. Cầu hơn trăm tuổi rồi, đừng bay sát quá.' },
  { id: 'tranquoc', x: -250, z: -430, r: 130, vi: 'Bãi bay gọi: bên dưới là chùa Trấn Quốc. Bay cao lên chút cho chùa đỡ ồn.' },
  { id: 'badinh', x: -620, z: 120, r: 210, vi: 'Bãi bay gọi: bên dưới là Ba Đình. Bay nghiêm chỉnh nhé.' },
];
const INVITE = 'Hai trăm nghìn, ba phút, không tắc đường. Cả Hà Nội chỉ có chỗ này hứa được câu đấy.';

const fmtVND = (n) => n.toLocaleString('vi-VN') + 'đ';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// merge non-indexed geometries with a flat vertex color into one draw call
function mergeColored(THREE, parts) {
  const pos = [], nor = [], col = [];
  for (const g of parts) {
    const ng = g.index ? g.toNonIndexed() : g;
    pos.push(ng.attributes.position.array);
    nor.push(ng.attributes.normal.array);
    const c = ng.attributes.color;
    col.push(c ? c.array : new Float32Array(ng.attributes.position.count * 3).fill(1));
  }
  const cat = (arr) => {
    let n = 0;
    for (const a of arr) n += a.length;
    const out = new Float32Array(n);
    let o = 0;
    for (const a of arr) { out.set(a, o); o += a.length; }
    return out;
  };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(cat(pos), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(cat(nor), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(cat(col), 3));
  return geo;
}

export function create(ctx) {
  const { THREE, scene, city, player, hud } = ctx;
  const ps = player.state;          // money/onFoot/x/z live on the player state (like boats.js)
  const toast = (vi, en, col) => { try { hud && hud.toast && hud.toast(vi, en || '', col || '#9ad0ff'); } catch { /* hud off */ } };

  // ---------------- pad placement: first clear spot on a ring around a landmark
  const clearSpot = (cx, cz, r0, r1) => {
    for (let r = r0; r <= r1; r += 6) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + r * 0.13;
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        let gy = 0;
        try { gy = city.groundY(x, z); } catch { gy = NaN; }
        if (!isFinite(gy) || gy > 6) continue;
        let wet = false;                             // dry under the whole pad and a few steps around it
        for (let k = 0; k < 9 && !wet; k++) {
          const q = k * Math.PI / 4, d = k < 8 ? PAD_R + 5 : 0;
          wet = !!(city.waterAt && city.waterAt(x + Math.cos(q) * d, z + Math.sin(q) * d));
        }
        if (wet) continue;
        const hits = city.colliders ? city.colliders.query(x, z, PAD_R + 4) : [];
        if (hits.some((b) => b.maxy > gy + 0.4 && b.miny < gy + 3)) continue;
        return { x, z, y: gy };
      }
    }
    return { x: cx, z: cz, y: 0 };
  };
  const bd = LAYOUT.baDinh || { x: -620, z: 120 };
  const pads = [
    Object.assign(clearSpot(bd.x + 150, bd.z, 40, 150), { name: 'Bãi Ba Đình' }),
    Object.assign(clearSpot(980, -300, 0, 90), { name: 'Bãi sông Hồng' }),
  ];
  addSpots('pad', pads.map((p) => ({ x: p.x, z: p.z, name: p.name })));
  if (hud && hud.addMapLayer) {
    hud.addMapLayer((g, W2M, S, big) => {
      const k = S / 360, name = hud.lang === 'en' ? 'Helipad' : 'Bãi trực thăng';
      for (const p of pads) {
        const [x, y] = W2M(p.x, p.z);
        if (x < -10 || y < -10 || x > S + 10 || y > S + 10) continue;
        if (!big && g.miniOK && !g.miniOK('pad', p.x, p.z)) continue;
        drawIcon(g, 'pad', x, y, (big ? 7 : 8) * k);
        if (g.note) g.note(x, y, 7 * k, name);
        if (big) {
          g.fillStyle = '#d9ccff'; g.font = '700 ' + Math.round(11 * k * 2.2) + 'px sans-serif';
          g.textAlign = 'left'; g.textBaseline = 'middle';
          g.needName = true; g.fillText(name, x + 8 * k, y); g.needName = false;
        }
      }
    });
  }

  // ---------------- pad visuals: 4 draws each (disc, windsock, lights, seller)
  const padGroup = new THREE.Group();
  scene.add(padGroup);
  const discTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#3a3d42'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#e8c832'; g.lineWidth = 14;
    g.beginPath(); g.arc(128, 128, 108, 0, 7); g.stroke();
    g.strokeStyle = '#f2f2f2'; g.lineWidth = 5;
    g.setLineDash([16, 12]);
    g.beginPath(); g.arc(128, 128, 88, 0, 7); g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#f2f2f2';                       // painted H
    g.fillRect(96, 78, 16, 100); g.fillRect(144, 78, 16, 100); g.fillRect(96, 120, 64, 16);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  })();
  const matVC = new THREE.MeshLambertMaterial({ vertexColors: true });
  const paint = (geo, rgb) => {
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = rgb[0]; arr[i * 3 + 1] = rgb[1]; arr[i * 3 + 2] = rgb[2]; }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  };
  const at = (geo, x, y, z) => { geo.translate(x, y, z); return geo; };
  const lightMat = new THREE.MeshLambertMaterial({ color: 0x552222, emissive: 0xff3322, emissiveIntensity: 0.15 });
  const sellers = [];                    // {g, p}: the real ticket seller of each pad
  const padsVis = pads.map((p) => {
    const g = new THREE.Group();
    g.position.set(p.x, p.y + 0.06, p.z);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(PAD_R, 40),
      new THREE.MeshLambertMaterial({ map: discTex }));
    disc.rotation.x = -Math.PI / 2;
    g.add(disc);
    // windsock: pole + tilted cone, one merged mesh
    const sock = paint(new THREE.ConeGeometry(0.5, 2.4, 10, 1, true), [0.95, 0.35, 0.1]);
    sock.rotateZ(Math.PI / 2 - 0.35);
    sock.translate(0.9, 4.6, 0);
    const pole = paint(new THREE.CylinderGeometry(0.09, 0.12, 4.8, 6), [0.8, 0.8, 0.82]);
    pole.translate(0, 2.4, 0);
    const wind = new THREE.Mesh(mergeColored(THREE, [pole, sock]), matVC);
    wind.position.set(-6.2, 0, -5.6);      // at the rim: in the middle it ran right through the helicopter
    g.add(wind);
    // night edge lights: 8 bulbs, one instanced draw
    const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 5), lightMat, 8);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      m4.makeTranslation(Math.cos(a) * (PAD_R - 0.6), 0.25, Math.sin(a) * (PAD_R - 0.6));
      inst.setMatrixAt(i, m4);
    }
    g.add(inst);
    // ticket seller: body + head + kiosk + sign board, one merged mesh
    const body = paint(new THREE.CylinderGeometry(0.26, 0.32, 1.05, 8), [0.92, 0.92, 0.95]);
    body.translate(0, 0.55, 0);
    const head = paint(new THREE.SphereGeometry(0.19, 8, 6), [0.87, 0.7, 0.55]);
    head.translate(0, 1.25, 0);
    const cap = paint(new THREE.CylinderGeometry(0.2, 0.21, 0.1, 8), [0.8, 0.12, 0.15]);
    cap.translate(0, 1.38, 0);
    const kiosk = paint(new THREE.BoxGeometry(1.5, 1.15, 0.9), [0.75, 0.14, 0.18]);
    const off = PAD_R - 1.4;               // the booth stands at the rim, clear of the rotor
    kiosk.translate(1.6, 0.58, -off);
    const sign = paint(new THREE.BoxGeometry(1.4, 0.5, 0.08), [0.95, 0.95, 0.9]);
    sign.translate(1.6, 1.5, -off);
    for (const q of [body, head, cap]) q.translate(0, 0, -off);
    g.add(new THREE.Mesh(mergeColored(THREE, [kiosk, sign]), matVC));
    const plain = new THREE.Mesh(mergeColored(THREE, [body, head, cap]), matVC);
    g.add(plain); sellers.push({ g, p: people(ctx).add({ shirt: 0xf4f2ec, pants: 0x25324a, tpl: 6 }, (on) => { plain.visible = !on; }) });
    g.visible = false;
    padGroup.add(g);
    sellers[sellers.length - 1].p.set(g.position.x - Math.sin(g.rotation.y) * (PAD_R - 1.4), g.position.y + 0.12, g.position.z - Math.cos(g.rotation.y) * (PAD_R - 1.4), g.rotation.y, 0);
    return { g, inst };
  });
  // painted target ring shown while flying near a pad
  const ring = new THREE.Mesh(new THREE.RingGeometry(LAND_R - 0.7, LAND_R, 32),
    new THREE.MeshBasicMaterial({ color: 0x7fff9f, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  scene.add(ring);

  // ---------------- flight state
  let phase = 'parked';        // parked | fly | return | land
  let rideT = 0;               // seconds flown
  let takeoffT = 0;            // seconds since leaving the pad (allow low hover)
  let camMode = 0;             // 0 chase, 1 cockpit, 2 top-down
  let autoLand = false;        // true when the game is flying home
  let radioDone = {};          // landmark lines fired this flight
  let loadTried = false;
  let heliMesh = null;         // loaded gltf scene root (or null -> fallback)
  let rotorMesh = null;        // spinning rotor (fallback only)
  let glbRotors = [];          // GLB rotor discs: { mesh, axis, speed } (VIEC code130)
  let hudSpd = 0;              // true ground speed for the HUD
  let camInit = false;
  const camPos = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0 };
  const wPrev = { seen: null, wit: null };
  let edgeSaid = false;

  const heliGroup = new THREE.Group();
  const tiltG = new THREE.Group();     // nose pitch / bank tilt inside heliGroup
  heliGroup.add(tiltG);
  heliGroup.visible = false;
  scene.add(heliGroup);

  // fallback low-poly helicopter (used until the GLB arrives, or if it fails)
  const fbParts = [];
  function buildFallback() {
    const white = [0.92, 0.92, 0.95], red = [0.78, 0.13, 0.17], dark = [0.2, 0.22, 0.25];
    const fus = paint(new THREE.CapsuleGeometry(1.0, 2.2, 4, 10), white);
    fus.rotateX(Math.PI / 2); fus.scale(1, 0.85, 1); fus.translate(0, 1.3, 0);
    const nose = paint(new THREE.SphereGeometry(0.82, 10, 8), dark);
    nose.translate(0, 1.42, 1.45);
    const tail = paint(new THREE.CylinderGeometry(0.16, 0.34, 3.4, 8), red);
    tail.rotateX(Math.PI / 2); tail.translate(0, 1.55, -2.7);
    const fin = paint(new THREE.BoxGeometry(0.12, 1.3, 0.8), red);
    fin.translate(0, 2.1, -4.3);
    const mast = paint(new THREE.CylinderGeometry(0.12, 0.16, 0.8, 6), dark);
    mast.translate(0, 2.4, 0.2);
    const mBody = new THREE.Mesh(mergeColored(THREE, [fus, nose, tail, fin, mast]), matVC);
    const sk1 = paint(new THREE.CylinderGeometry(0.07, 0.07, 3.4, 6), dark);
    sk1.rotateX(Math.PI / 2); sk1.translate(-0.9, 0.28, 0.2);
    const sk2 = sk1.clone(); sk2.translate(1.8, 0, 0);
    const mSkids = new THREE.Mesh(mergeColored(THREE, [sk1, sk2]), matVC);
    rotorMesh = new THREE.Mesh(mergeColored(THREE, [
      at(paint(new THREE.BoxGeometry(7.6, 0.06, 0.42), dark), 0, 0, 0),
      at(paint(new THREE.BoxGeometry(0.42, 0.06, 7.6), dark), 0, 0, 0),
    ]), matVC);
    rotorMesh.position.set(0, 2.82, 0.2);
    const tr = paint(new THREE.BoxGeometry(0.05, 1.5, 0.2), dark);
    tr.translate(0.22, 2.1, -4.3);
    const mTail = new THREE.Mesh(tr, matVC);
    fbParts.push(mBody, mSkids, rotorMesh, mTail);
    tiltG.add(mBody, mSkids, rotorMesh, mTail);
  }
  // load the painted model lazily: only within 200 m of a pad (perf rule)
  function tryLoadHeli() {
    if (loadTried) return;
    const p = nearestPad({ x: ps.x, z: ps.z });
    if (!p || Math.hypot(p.x - ps.x, p.z - ps.z) >= 200) return;
    loadTried = true;
    buildFallback();
    new GLTFLoader().load('assets/muon/tructhang.glb', (g) => {
      heliMesh = g.scene;
      heliMesh.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      // normalize: the source export is ~3x too big and off-origin. Scale to a
      // ~9.5 m rotor disc, centre x/z on the origin, skids ~1 m below it.
      // (still detached from the scene, so world == local here)
      heliMesh.updateWorldMatrix(true, true);
      const sz = new THREE.Box3().setFromObject(heliMesh).getSize(new THREE.Vector3());
      heliMesh.scale.setScalar(9.5 / Math.max(sz.x, sz.z, 0.001));
      heliMesh.updateWorldMatrix(true, true);
      const bb = new THREE.Box3().setFromObject(heliMesh);
      const c = bb.getCenter(new THREE.Vector3());
      heliMesh.position.set(-c.x, -bb.min.y - 1.0, -c.z);
      // VIEC code130: the GLB carries two flat discs (main + tail rotor). Find them
      // by shape — the thinnest bbox axis is the spin axis — and spin them in flight.
      glbRotors = [];
      heliMesh.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        const s = o.geometry.boundingBox.getSize(new THREE.Vector3());
        const w = o.getWorldScale(new THREE.Vector3());
        const ws = [Math.abs(s.x * w.x), Math.abs(s.y * w.y), Math.abs(s.z * w.z)];   // a mirrored part has a negative scale
        let mi = 0;
        if (ws[1] < ws[mi]) mi = 1;
        if (ws[2] < ws[mi]) mi = 2;
        const rest = ws.filter((_, i) => i !== mi);
        const big = Math.max(rest[0], rest[1]), mid = Math.min(rest[0], rest[1]);
        // a disc is thin AND about as wide as it is long; the long slim cabin is not one
        if (big > 0.5 && mid > big * 0.6 && ws[mi] < mid * 0.35) glbRotors.push({ mesh: o, axis: 'xyz'[mi], r: big, speed: 0 });
      });
      glbRotors.sort((a, b) => b.r - a.r);          // widest disc = main rotor
      if (glbRotors.length > 2) glbRotors.length = 2;
      if (glbRotors[0]) glbRotors[0].speed = 24;
      if (glbRotors[1]) glbRotors[1].speed = -38;   // tail rotor counter-spins
      // three blades: the box centre is not the hub, so hang each disc on a pivot at the hub
      for (const r of glbRotors) {
        const o = r.mesh, P = o.geometry.attributes.position, hub = new THREE.Vector3(), v = new THREE.Vector3();
        for (let i = 0; i < P.count; i++) hub.add(v.fromBufferAttribute(P, i));
        hub.divideScalar(P.count);
        const pv = new THREE.Group();
        pv.position.copy(hub).multiply(o.scale).applyQuaternion(o.quaternion).add(o.position);
        pv.quaternion.copy(o.quaternion); pv.scale.copy(o.scale);
        o.parent.add(pv); pv.add(o);
        o.position.copy(hub).negate(); o.quaternion.identity(); o.scale.set(1, 1, 1);
        r.body = o; r.mesh = pv;
      }
      tiltG.add(heliMesh);
      for (const m of fbParts) m.visible = false;   // GLB replaces the fallback
    }, undefined, () => { /* keep the fallback */ });
  }

  // ---------------- the vehicle the player rides (contract like boats.js)
  const heli = {
    type: 'heli',
    group: heliGroup,
    state: { x: pads[0].x, y: pads[0].y, z: pads[0].z, heading: 0, speed: 0, vx: 0, vy: 0, vz: 0, occupied: false,
      aabb: { minX: 0, minZ: 0, maxX: 0, maxZ: 0 } },   // player.update reads vs.aabb (30_player.js:1732)
    dims: { r: 2.6, seatY: 0.5, seatZ: 0.8 },
    seatLocal: new THREE.Vector3(0, 0.5, 0.8),
    closedCabin: true,        // the pilot is inside, not on the roof
    onWater: true,            // skip town-edge clamp and the water net
    honk() {}, idle() {}, dispose() {},
    update(dt, cmd) { heliPhysics(dt, cmd || {}); },
  };

  const nearestPad = (p) => {
    let best = null, bd2 = Infinity;
    for (const q of pads) {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < bd2) { bd2 = d; best = q; }
    }
    return best;
  };

  // town bounds from road nodes, for the turn-back-at-edge rule
  let edgeBox = null;
  function getEdge() {
    if (edgeBox) return edgeBox;
    try {
      const ns = city.roads.nodes;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const n of ns) {
        if (n.x < x0) x0 = n.x; if (n.x > x1) x1 = n.x;
        if (n.z < z0) z0 = n.z; if (n.z > z1) z1 = n.z;
      }
      edgeBox = [x0 - 150, x1 + 150, z0 - 150, z1 + 150];
    } catch { edgeBox = [-1500, 2600, -1500, 1500]; }
    return edgeBox;
  }

  // houses, bridges, trees: never enter the box, slide along the wall instead.
  // Holding forward against a wall lifts the aircraft over the roof.
  const HR = 2.0;
  const thin = (b) => b.maxx - b.minx < 0.8 && b.maxz - b.minz < 0.8;   // lamp posts, wires' poles, tree trunks: too small to stop it
  function solidTop(x, y, z) {                       // top of whatever is in the way, or null
    let top = null;
    for (const b of (city.colliders && city.colliders.query(x, z, HR + 3)) || []) {
      if (b.maxy < y - 1 || b.miny > y + 1.8) continue;   // above/below us
      if (thin(b)) continue;
      if (x <= b.minx - HR || x >= b.maxx + HR || z <= b.minz - HR || z >= b.maxz + HR) continue;
      if (top === null || b.maxy > top) top = b.maxy;
    }
    return top;
  }
  // roofs coming up within the next second and a half: climb before touching them.
  // Only what a short climb clears; a tower still has to be flown around.
  function roofAhead(s) {
    const sp = Math.hypot(s.vx, s.vz);
    if (sp < 2) return 0;
    let up = 0;
    for (let d = 3; d < sp * 1.5 + 4; d += 3) {
      const x = s.x + s.vx / sp * d, z = s.z + s.vz / sp * d;
      for (const b of (city.colliders && city.colliders.query(x, z, HR + 1)) || []) {
        const need = b.maxy + 2 - s.y;
        if (need <= up || need > 22 || b.miny > s.y + 1.8 || thin(b)) continue;
        if (x <= b.minx - HR || x >= b.maxx + HR || z <= b.minz - HR || z >= b.maxz + HR) continue;
        up = need;
      }
    }
    return up;
  }
  function moveBlocked(s, ox, oz, dt, push) {
    const top = solidTop(s.x, s.y, s.z);
    if (top === null) return;
    if (solidTop(ox, s.y, oz) !== null) {            // came down onto a roof: rest on top of it
      s.y = Math.min(s.y + 12 * dt, top + 1.05); s.vy = Math.max(0, s.vy);
      return;
    }
    if (solidTop(s.x, s.y, oz) === null) { s.z = oz; s.vz *= -0.25; }
    else if (solidTop(ox, s.y, s.z) === null) { s.x = ox; s.vx *= -0.25; }
    else { s.x = ox; s.z = oz; s.vx *= -0.25; s.vz *= -0.25; }
    if (push) { s.y += 7 * dt; s.vy = Math.max(s.vy, 0); }
  }

  const wrapAng = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

  // ---------------- physics: arrows steer, Space climbs, Shift descends, auto-hover
  function heliPhysics(dt, cmd) {
    const s = heli.state;
    const pad = nearestPad(s);
    const dPad = pad ? Math.hypot(pad.x - s.x, pad.z - s.z) : 999;
    const overPad = dPad < PAD_R + 2;

    // manual landing: Shift held low over a pad while descending
    if (phase === 'fly' && cmd.boost && dPad < LAND_R + 3 && s.y < pad.y + 12) {
      phase = 'land'; autoLand = false;
      toast('Đang hạ cánh…', 'Landing…', '#7fff9f');
    }

    let thr = clamp(cmd.throttle || 0, -1, 1);
    let steer = clamp(cmd.steer || 0, -1, 1);
    let vyA = null;
    if (phase === 'return') {
      // autopilot home: turn to the pad, climb out of the way, then descend
      const want = Math.atan2(pad.x - s.x, pad.z - s.z);
      const err = wrapAng(want - s.heading);
      steer = clamp(err * 2, -1, 1);
      thr = dPad > 15 ? 0.7 : 0;
      if (s.y < 62) { vyA = 11; } else if (dPad < 26) { phase = 'land'; autoLand = true; }
    } else if (phase === 'land') {
      vyA = s.y - pad.y > 40 ? -18 : s.y - pad.y > 14 ? -10 : -3.5;           // quick down, soft on the last metres
      // keep nudging toward the H until touchdown; a 0 threshold here could
      // stall the heli on the pad ground just outside LAND_R (never lands)
      thr = dPad > LAND_R ? 0.5 : 0;
      const want = Math.atan2(pad.x - s.x, pad.z - s.z);
      steer = clamp(wrapAng(want - s.heading) * 2, -1, 1);
      if (dPad < LAND_R && s.y - pad.y < 1.4) { touchdown(); return; }
      if (!autoLand && dPad > LAND_R + 5) { phase = 'fly'; toast('Hủy hạ cánh.', 'Landing aborted.', '#ffd27f'); }
    }

    // player controls (fly only)
    if (phase === 'fly') {
      s.heading += steer * 1.15 * dt;
      const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
      let acc = thr > 0 ? 9 * thr : -5 * thr;                 // forward / reverse
      const drag = acc === 0 ? 1.7 : 0.35;
      const k = Math.exp(-drag * dt);
      s.vx = s.vx * k + fx * acc * dt;
      s.vz = s.vz * k + fz * acc * dt;
      let vy = s.vy || 0;
      if (cmd.hold) vy += 14 * dt;                            // Space: climb
      else if (cmd.boost) vy -= 14 * dt;                      // Shift: descend
      else vy *= Math.exp(-2.4 * dt);                         // auto-hover
      const up = overPad ? 0 : roofAhead(s);
      if (up > 0) vy = Math.max(vy, Math.min(14, 4 + up * 1.4));   // over the roof by itself
      s.vy = clamp(vy, -14, 14);
      // altitude window AMIN..AMAX (pad altitude counts as ground)
      const lo = overPad || takeoffT < 4 ? pad.y : pad.y + AMIN;
      const gy = Math.max(lo, s.y + s.vy * dt);
      s.y = clamp(gy, lo, pad.y + AMAX);
      // edge of the map: gentle turn back + slow down
      const eb = getEdge();
      if (s.x < eb[0] || s.x > eb[1] || s.z < eb[2] || s.z > eb[3]) {
        const cx = (eb[0] + eb[1]) / 2, cz = (eb[2] + eb[3]) / 2;
        const want = Math.atan2(cx - s.x, cz - s.z);
        steer = clamp(wrapAng(want - s.heading), -1, 1);
        s.heading += steer * 1.2 * dt;
        s.vx *= Math.exp(-1.2 * dt); s.vz *= Math.exp(-1.2 * dt);
        if (!edgeSaid) { edgeSaid = true; toast('Hết địa bàn rồi, quay về thôi.', 'Map edge — turning back.', '#ffd27f'); }
      } else edgeSaid = false;
      const ox = s.x, oz = s.z;
      s.x += s.vx * dt; s.z += s.vz * dt;
      moveBlocked(s, ox, oz, dt, thr > 0);
    } else if (phase === 'return' || phase === 'land') {
      s.heading += steer * 1.15 * dt;
      // fly straight at the pad: fast when far and above the roofs, easing off near it
      const v = phase === 'land' ? Math.min(8, dPad * 0.8) : s.y < 45 ? Math.min(12, dPad * 0.8) : clamp(dPad * 0.6, 4, VHOME);
      const k = 1 - Math.exp(-1.6 * dt), ux = dPad > 0.1 ? (pad.x - s.x) / dPad : 0, uz = dPad > 0.1 ? (pad.z - s.z) / dPad : 0;
      s.vx += (ux * v - s.vx) * k; s.vz += (uz * v - s.vz) * k;
      s.vy = vyA === null ? (s.vy || 0) * Math.exp(-2.4 * dt) : vyA;
      const ox = s.x, oz = s.z;
      s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt;
      if (pad && s.y < pad.y + 1.2) s.y = pad.y + 1.2;
      moveBlocked(s, ox, oz, dt, true);
    }

    // clamp horizontal speed, store the true value for the HUD
    const sp = Math.hypot(s.vx, s.vz);
    const cap = phase === 'fly' ? VMAX : VHOME;
    if (sp > cap) { s.vx *= cap / sp; s.vz *= cap / sp; }
    hudSpd = sp;
    s.speed = phase === 'parked' ? 0 : Math.max(hudSpd, 2);   // lie: hides street hints
    s.occupied = phase !== 'parked';
    // keep the AABB player.update copies from (boats.js place() pattern)
    const er = heli.dims.r;
    s.aabb.minX = s.x - er; s.aabb.maxX = s.x + er;
    s.aabb.minZ = s.z - er; s.aabb.maxZ = s.z + er;

    // visuals: position, nose pitch, bank, rotor
    heliGroup.position.set(s.x, s.y - 0.4, s.z);
    heliGroup.rotation.y = s.heading;
    const fwd = s.vx * Math.sin(s.heading) + s.vz * Math.cos(s.heading);
    tiltG.rotation.x += (clamp(-fwd * 0.014, -0.3, 0.3) - tiltG.rotation.x) * Math.min(1, 3 * dt);
    tiltG.rotation.z += (clamp(-steer * 0.28, -0.42, 0.42) - tiltG.rotation.z) * Math.min(1, 3 * dt);
    if (rotorMesh) rotorMesh.rotation.y += (phase === 'parked' ? 0.6 : 26) * dt;
    const rK = phase === 'parked' ? 0.15 : 1;       // idle spin on the pad, full speed in flight
    for (const r of glbRotors) r.mesh.rotation[r.axis] += r.speed * rK * dt;
  }

  function touchdown() {
    const pad = nearestPad(heli.state);
    endFlight(pad, true);
  }

  // ---------------- wanted level: police must not chase a flying player
  function wantedApi() {
    try { return (ctx.addons || []).find((a) => a && a.id === 'wanted'); } catch { return null; }
  }
  let wActive = false;
  function wantedSet(on) {
    const w = wantedApi();
    if (!w || !('forceSeen' in w) || on === wActive) return;
    if (on) {
      wPrev.seen = w.forceSeen; wPrev.wit = w.forceWitness;
      w.forceSeen = false; w.forceWitness = false; wActive = true;
    } else {
      if (wPrev.seen !== null && wPrev.seen !== undefined) w.forceSeen = wPrev.seen;
      if (wPrev.wit !== null && wPrev.wit !== undefined) w.forceWitness = wPrev.wit;
      wPrev.seen = null; wPrev.wit = null; wActive = false;
    }
  }

  // ---------------- end of flight: player stands on the ground beside the pad
  function endFlight(p, landed) {
    if (!p) return;
    phase = 'parked'; autoLand = false; rideT = 0;
    const s = heli.state;
    s.occupied = false; s.vx = s.vy = s.vz = 0; s.speed = 0;
    s.x = p.x; s.z = p.z; s.y = p.y + 0.4; s.heading = 0.6;
    try { player.detachVehicle(); } catch { /* already off */ }
    try { player.teleport(p.x + 6.5, p.z + 2.0, Math.atan2(-6.5, -2.0)); } catch { /* teleport off */ }
    heliGroup.visible = false;
    ring.visible = false;
    try { ctx.freeCam = null; } catch { /* no freeCam */ }
    rotorStop();
    wantedSet(false);
    toast(landed ? 'Cảm ơn quý khách! Hẹn bay lại nhé.' : 'Đã về lại bãi đáp.',
      landed ? 'Thanks for flying with us!' : 'Back on the pad.', '#7fff9f');
  }

  // ---------------- ticket office
  function refuseReason() {
    try {
      if (ctx.police && (ctx.police.stars || 0) > 0) return 'Đang bị truy nã, trực thăng không cất cánh lúc này.';
      const story = (ctx.addons || []).find((a) => a && a.id === 'story');
      if (story && story.isActive && story.isActive()) return 'Đang làm nhiệm vụ cốt truyện, mua vé được khi xong nhiệm vụ.';
      const gig = (ctx.addons || []).find((a) => a && a.id === 'gig');
      if (gig && gig.state && gig.state.order) return 'Đang chạy Grap cho khách, chưa nhận bay được.';
      if (!ps.onFoot) return 'Đang trên xe, xuống xe rồi lại mua vé nhé.';
    } catch { /* apis missing */ }
    return null;
  }
  function board() {
    const r = refuseReason();
    if (r) { toast(r, '', '#ff8f8f'); return true; }
    if (ps.money < FEE) {
      toast('Không đủ tiền! Thiếu ' + fmtVND(FEE - ps.money) + ' để mua vé bay.', 'Not enough money.', '#ff8f8f');
      return true;
    }
    ps.money -= FEE;
    const p = nearestPad({ x: ps.x, z: ps.z }) || pads[0];
    const s = heli.state;
    s.x = p.x; s.z = p.z; s.y = p.y + 0.4; s.heading = 0.6;
    s.vx = s.vy = s.vz = 0; s.speed = 0;
    phase = 'fly'; lookT = 0; rideT = 0; takeoffT = 0; radioDone = {}; camInit = false; edgeSaid = false;
    heliGroup.visible = true;
    try { player.attachVehicle(heli); } catch { /* mount failed */ }
    wantedSet(true);
    rotorStart();
    toast('Vé 3 phút! Mũi tên điều hướng, Space lên cao, Shift hạ xuống.', 'Ticket OK — enjoy the view!', '#9ad0ff');
    toast('📻 ' + INVITE, '', '#ffd27f');
    return true;
  }

  // ticket seller hint at both pads (ride:true so the lie keeps street hints hidden)
  try {
    pads.forEach((p, i) => {
      ctx.nearby && ctx.nearby.register && ctx.nearby.register({
        id: 'truc_thang' + i, key: 'KeyE', r: PAD_R + 6, ride: true,
        pos: () => p,
        text: () => 'Bay trực thăng, ' + fmtVND(FEE) + ', 3 phút',
        usable: () => phase === 'parked',
        act: () => board(),
        greet: { name: 'Bán vé trực thăng', lines: [INVITE] },
      });
    });
  } catch { /* nearby addon off */ }

  // ---------------- keys: V camera, O/Esc return home, everything else belongs to flight
  function key(e) {
    if (phase === 'parked') return false;
    if (e.repeat) return false;          // one-shots only fire on the first press
    if (e.code === 'KeyV' || e.code === 'KeyC') {   // V everywhere, same as on foot
      camMode = (camMode + 1) % 3;
      toast(camMode === 0 ? 'Góc nhìn: sau lưng' : camMode === 1 ? 'Góc nhìn: buồng lái' : 'Góc nhìn: từ trên xuống',
        '', '#9ad0ff');
      return true;
    }
    if (e.code === 'Escape' && document.body.classList.contains('mm-open')) { hud.toggleBigMap(false); return true; }   // Esc shuts the map, not the flight
    if (e.code === 'KeyO' || e.code === 'Escape') {
      if (phase === 'fly') {
        phase = 'return'; autoLand = true;
        toast('Trở về bãi đáp gần nhất…', 'Returning to pad…', '#ffd27f');
      }
      return true;
    }
    if (e.code === 'KeyE') { toast('Đang bay! Nhấn O để về bãi đáp.', '', '#9ad0ff'); return true; }
    if (e.code === 'KeyB') { toast('Đang bay thì không mua bán được. Đáp xuống bãi đã.', 'No trading in mid-air — land first.', '#9ad0ff'); return true; }
    // bag, patch kit, dog hunt, Grap offers, wheelie, fuel call: all street business
    if (['KeyU', 'KeyX', 'KeyZ', 'KeyY', 'Slash', 'Digit9'].includes(e.code)) {
      toast('Đang bay thì không làm được việc này. Đáp xuống bãi đã.', 'Not in mid-air — land first.', '#9ad0ff');
      return true;
    }
    // swallow keys that must not fire mid-flight; arrows/Space/Shift pass through
    if (e.code === 'KeyK' || e.code === 'KeyT' || e.code === 'KeyB' || e.code === 'KeyL' ||
        e.code === 'KeyQ' || e.code === 'Tab') return true;
    return false;
  }

  // ---------------- per-frame logic hooks
  function update(h) {
    if (phase === 'parked') return;
    rideT += h; takeoffT += h;
    const s = heli.state;
    // landmark radio lines, once per flight
    for (const r of RADIO) {
      if (!radioDone[r.id] && Math.hypot(r.x - s.x, r.z - s.z) < r.r) {
        radioDone[r.id] = true;
        toast('📻 ' + r.vi, '', '#ffd27f');
      }
    }
    if (rideT >= RIDE_S && phase === 'fly') {
      phase = 'return'; autoLand = true;
      toast('Hết 3 phút! Tự động bay về bãi đáp.', 'Time is up — auto-landing.', '#ffd27f');
    }
  }

  // ---------------- HUD: one compact line, shown only while flying
  let hudEl = null;
  function showHud() {
    if (hudEl) return;
    hudEl = document.createElement('div');
    hudEl.id = 'heli-hud';
    hudEl.style.cssText = 'position:fixed;right:14px;bottom:200px;' +          // on top of the speed dial, where nothing covers it
      'z-index:40;padding:6px 12px;border-radius:8px;background:rgba(10,14,20,.72);' +
      'color:#eaf2ff;font:600 13px/1.35 system-ui;pointer-events:none;white-space:pre;text-align:right';
    ((document.getElementById('sh-root')) || document.body).appendChild(hudEl);
  }
  function hideHud() { if (hudEl) { hudEl.remove(); hudEl = null; } }
  const fmtT = (sec) => {
    sec = Math.max(0, Math.ceil(sec));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  };

  // ---------------- rotor sound: two oscillators through a lowpass into master
  let rotNodes = null;
  function rotorStart() {
    try {
      const ac = ctx.audio && ctx.audio.context, out = ctx.audio && ctx.audio.master;
      if (!ac || !out || rotNodes) return;
      const g = ac.createGain(); g.gain.value = 0;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340;
      const o1 = ac.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 24;
      const o2 = ac.createOscillator(); o2.type = 'square'; o2.frequency.value = 48;
      const g2 = ac.createGain(); g2.gain.value = 0.35;
      const lfo = ac.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 7;
      const lfoG = ac.createGain(); lfoG.gain.value = 0.05;
      o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(out);
      lfo.connect(lfoG); lfoG.connect(g.gain);
      o1.start(); o2.start(); lfo.start();
      g.gain.setTargetAtTime(0.3, ac.currentTime, 0.14);
      rotNodes = { g, o1, o2, lfo };
    } catch { rotNodes = null; }
  }
  function rotorStop() {
    if (!rotNodes) return;
    const { g, o1, o2, lfo } = rotNodes; rotNodes = null;
    try {
      const ac = ctx.audio && ctx.audio.context;
      g.gain.setTargetAtTime(0, ac.currentTime, 0.1);
      setTimeout(() => { try { o1.stop(); o2.stop(); lfo.stop(); g.disconnect(); } catch { /* gone */ } }, 600);
    } catch { /* audio gone */ }
  }

  // ---------------- camera: chase / cockpit / top-down, never inside a building
  function camBlocked(x, y, z) {
    try {
      const hits = city.colliders && city.colliders.query(x, z, 0.8) || [];
      return hits.some((b) => b.miny - 0.3 < y && b.maxy + 0.3 > y);
    } catch { return false; }
  }
  // a short look at something below (the turtle), then back to the flight
  let lookAt = null, lookT = 0;
  function look(x, y, z, sec) { lookAt = { x, y, z }; lookT = sec; }
  function flyCamera(dt) {
    const s = heli.state;
    const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
    let px, py, pz, lx, ly, lz;
    if (camMode === 1) {                      // cockpit: clear view ahead, no nose in frame
      px = s.x + fx * 1.1; py = s.y + 1.5; pz = s.z + fz * 1.1;
      lx = s.x + fx * 40; ly = s.y - 1.5; lz = s.z + fz * 40;
    } else if (camMode === 2) {               // top-down
      px = s.x; py = s.y + 55; pz = s.z + 6;
      lx = s.x; ly = s.y; lz = s.z;
    } else {                                  // chase
      px = s.x - fx * 11; py = s.y + 4.2; pz = s.z - fz * 11;
      lx = s.x + fx * 6; ly = s.y + 0.5; lz = s.z + fz * 6;
    }
    if (camMode !== 1 && camBlocked(px, py, pz)) {   // pull in toward the heli
      px += (s.x - px) * 0.7; py += (s.y + 2 - py) * 0.7; pz += (s.z - pz) * 0.7;
    }
    if (lookT > 0) {
      lookT -= dt;
      const dx = s.x - lookAt.x, dz = s.z - lookAt.z, d = Math.hypot(dx, dz) || 1;
      px = lookAt.x + dx / d * 11; py = lookAt.y + 6.5; pz = lookAt.z + dz / d * 11;
      lx = lookAt.x; ly = lookAt.y; lz = lookAt.z;
    }
    const k = !camInit ? 1 : Math.min(1, (lookT > 0 ? 3 : 6) * dt);
    camInit = true;
    camPos.x += (px - camPos.x) * k; camPos.y += (py - camPos.y) * k; camPos.z += (pz - camPos.z) * k;
    camPos.lx += (lx - camPos.lx) * k; camPos.ly += (ly - camPos.ly) * k; camPos.lz += (lz - camPos.lz) * k;
    try { ctx.freeCam = { p: [camPos.x, camPos.y, camPos.z], l: [camPos.lx, camPos.ly, camPos.lz] }; } catch { /* no freeCam */ }
  }

  // ---------------- frame: pad visibility, night lights, HUD, camera
  function frame(dt) {
    const s = heli.state;
    for (const v of padsVis) {
      const g = v.g;
      const d = Math.hypot(g.position.x - ps.x, g.position.z - ps.z);
      g.visible = d < 220;
    }
    lightMat.emissiveIntensity = 0.15 + (ctx.night || 0) * 1.5;
    if (phase === 'parked') {
      tryLoadHeli();
      const p = nearestPad({ x: ps.x, z: ps.z });
      if (p) {
        heliGroup.position.set(p.x, p.y + 0.8, p.z);
        heliGroup.rotation.y = 0.6;
        heliGroup.visible = Math.hypot(p.x - ps.x, p.z - ps.z) < 220;
      }
      hideHud();
      return;
    }
    // flying: landing ring + HUD line + camera
    const pad = nearestPad(s);
    const d = pad ? Math.hypot(pad.x - s.x, pad.z - s.z) : 999;
    ring.visible = d < 26 && !!pad;
    if (ring.visible) ring.position.set(pad.x, pad.y + 0.12, pad.z);
    heliGroup.visible = camMode !== 1;
    const alt = Math.max(0, Math.round(s.y - (pad ? pad.y : 0) - 1.2));
    const left = fmtT(RIDE_S - rideT);
    let line = Math.round(hudSpd * 3.6) + ' km/h · còn ' + left;
    if (phase === 'fly' && d < 14 && !cmdBoostHeld()) line += '\nGiữ Shift để hạ cánh';
    if (phase !== 'fly') line = 'Đang tự về bãi đáp\ncòn ' + left;
    showHud();
    if (hudEl) {
      if (!hudEl.firstChild) { const b = document.createElement('div'); b.style.fontSize = '22px'; hudEl.append(b, document.createElement('div')); }
      hudEl.firstChild.textContent = 'Độ cao ' + alt + ' m'; hudEl.lastChild.textContent = line;
    }
    flyCamera(dt);
  }
  // Shift held right now? (input is authoritative; cmd.boost is only passed on update)
  const cmdBoostHeld = () => { try { return !!ctx.input && !!ctx.input.run; } catch { return false; } };

  // VIEC code130: ONE line of key instructions (was six entries)
  const help = [
    ['E', 'Trực thăng 200.000đ/3 phút: ↑↓←→ bay · Space lên · Shift hạ · V đổi góc nhìn · O về bãi', 'Heli 200k/3 min: arrows fly · Space up · Shift down · V view · O return'],
  ];

  function debug() {
    const s = heli.state;
    return {
      phase, rideT: Math.round(rideT), alt: Math.round(s.y), spd: Math.round(hudSpd), cam: camMode,
      x: Math.round(s.x), z: Math.round(s.z), money: ps.money,
      model: (() => {   // diag: is the aircraft actually in the scene, and how big?
        const b = new THREE.Box3().setFromObject(heliGroup);
        const sz = b.getSize(new THREE.Vector3());
        return { vis: heliGroup.visible, kids: heliGroup.children.length, tk: tiltG.children.length,
          glb: !!heliMesh, fbVis: fbParts.filter((o) => o.visible).length,
          size: [Math.round(sz.x * 10) / 10, Math.round(sz.y * 10) / 10, Math.round(sz.z * 10) / 10],
          pos: [Math.round(heliGroup.position.x), Math.round(heliGroup.position.y), Math.round(heliGroup.position.z)],
          meshes: (() => {   // diag: why is nothing drawn?
            const a = [];
            if (heliMesh) heliMesh.traverse((o) => {
              if (!o.isMesh) return;
              const w = o.getWorldPosition(new THREE.Vector3());
              a.push({ v: o.visible, op: o.material ? o.material.opacity : -1,
                tr: !!(o.material && o.material.transparent), side: o.material ? o.material.side : -1,
                bs: o.geometry && o.geometry.boundingSphere ? +o.geometry.boundingSphere.radius.toFixed(1) : -1,
                wy: Math.round(w.y * 10) / 10, wz: Math.round(w.z * 10) / 10 });
            });
            return a;
          })(),
          wbox: (() => {   // diag: true world extents of the aircraft
            if (!heliMesh) return null;
            const b = new THREE.Box3().setFromObject(heliMesh);
            const r = (n) => Math.round(n * 10) / 10;
            return [r(b.min.x), r(b.min.y), r(b.min.z), r(b.max.x), r(b.max.y), r(b.max.z)];
          })() };
      })(),
      pads: pads.map((p) => ({ x: Math.round(p.x), z: Math.round(p.z), y: +p.y.toFixed(1), name: p.name })),
    };
  }
  function start() { camInit = false; }

  heli.debugRotors = () => glbRotors.map((r) => ({ name: r.body.name, speed: r.speed, axis: r.axis, r: +r.r.toFixed(1) }));
  return { id: 'truc_thang', look, key, start, update, frame, help, debug, _heli: heli };
}