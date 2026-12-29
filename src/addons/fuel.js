// fuel.js — fuel tanks for ridden vehicles + roadside fuel stations.
// - Every motor vehicle the player rides gets a tank (scooter 4 L, motor 6 L,
//   car 45 L, bus 120 L; cyclos are pedal-powered and need none).
//   Consumption scales with throttle and speed; Shift-boost burns 60% more.
// - Empty tank: the vehicle coasts and cannot accelerate (the throttle and
//   boost the player passes to the vehicle are zeroed by wrapping
//   player.update — no core edits). Steering and brakes still work.
// - Stations at 12 roadside spots (6 spread wide + 6 in the busy
//   centre district, VIEC code31): within ~12 m and nearly stopped, press B
//   to refuel (23,000 ₫/L RON95); press B again or drive off to cancel.
// - Dry tank OR flat tyre (nails.js), stopped for 8 s with no cheaper option:
//   "gọi cứu hộ" — roadside rescue brings 1/4 tank and/or patches the tyre
//   (60.000₫; a countdown shows the price first so the player can ride off).
//   If the player is short the shortfall becomes a DEBT kept here (one shared
//   ledger, also used by nails.js patch stalls) and is paid off automatically
//   once money comes in — the wallet never goes negative (never soft-locked).
// - Fuel of the player's own vehicle (the scooter given at start) and the debt
//   persist in localStorage 'hanoi36_fuel'.
// VIEC code72 lượt 2: map icons
import { drawIcon, addSpots } from './mapicons.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SAVE_KEY = 'hanoi36_fuel';
const PRICE = 23000;                     // ₫ per litre, RON95
const TANK = { scooter: 4, motor: 6, car: 45, bus: 120 };
// litres per second at full throttle and top speed. VIEC code48 #3: scooter/motor
// burn halved — 4 L tank ≈ 16 min of hard riding (cruise throttle lasts longer).
const BURN = { scooter: 4 / 960, motor: 6 / 960, car: 45 / 720, bus: 120 / 900 };
const FILL_RATE = { scooter: 0.8, motor: 1.0, car: 5, bus: 8 };   // L/s at the pump
const BAY_R = 7.5;                       // refuel zone radius around the canopy centre
const HINT_R = 12;                       // "B: đổ xăng" hint radius (VIEC code12)
const RESCUE_WAIT = 8;                   // s stopped (dry tank or flat tyre) before rescue comes
const RESCUE_FEE = 50000;                // ₫ call-out fee on top of the fuel
const PATCH_RESCUE = 60000;              // ₫ roadside tyre patch (a VÁ XE stall charges 30.000₫)
const DEBT_CAP = 100000;                 // VIEC code50 #10: the ledger never grows past this
const FREE_TOW_L = 0.5;                  // VIEC code50 #10: litres the free tow pours in
const LOW = 0.15;                        // low-fuel warning threshold (fraction of tank)

const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';

export function create(ctx) {
  const { THREE } = ctx;
  const player = ctx.player;
  if (!player || !ctx.city) return null;
  const ps = player.state;
  const city = ctx.city;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  // Phây social feed (radio-phone addon): optional, guarded
  function feedPost(lines, vars, tag) {
    if (!(ctx.feed && ctx.feed.post)) return;
    const l = lines[Math.floor(Math.random() * lines.length)];
    const f = (s) => s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    ctx.feed.post(f(l[0]), f(l[1]), tag);
  }
  const FEED_RESCUE = [
    ['Có người hết xăng giữa đường, phải gọi cứu hộ {bill}. Bình xăng cũng cần được yêu thương ⛽💔', 'Someone ran dry mid-road and paid {bill} for a rescue. Fuel tanks need love too ⛽💔'],
    ['Xe đang phi bỗng tắt máy… hết xăng! Đội cứu hộ tới trong 1 nốt nhạc 🚛', 'Flying along, then silence… out of fuel! Rescue truck arrived in a flash 🚛'],
    ['Lời khuyên hôm nay: nhìn đồng hồ xăng trước khi đi đua. Có bạn vừa trả giá đắt rồi 😅', 'Tip of the day: check the fuel gauge before racing. Someone just learned the hard way 😅'],
  ];

  // ---------------- persistence ----------------
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { /* fresh */ }
  let debt = saved && saved.debt > 0 ? Math.min(DEBT_CAP, saved.debt) : 0;   // old saves went past the cap
  let ownV = null;                         // the player's own vehicle (start scooter)
  let dirty = false, saveT = 0;
  function save() {
    dirty = false;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        own: ownV ? +fuelOf(ownV).toFixed(3) : (saved ? saved.own : null), debt: Math.round(debt),
      }));
    } catch { /* private mode */ }
  }
  window.addEventListener('visibilitychange', () => { if (ctx.state.started) save(); });

  // ---------------- shared debt ledger ----------------
  // The debt lives HERE (one ledger for the whole game) so nails.js patch-stall
  // shortfalls and rescue bills all flow through the same number, the same
  // save and the same auto pay-back. Other addons record debt via addDebt().
  function addDebt(n) {
    n = Math.round(n || 0);
    debt = Math.min(DEBT_CAP, Math.max(0, debt + n));  // cap: VIEC code50 #10
    dirty = true; save();
    return debt;
  }
  // nails.js handle, looked up lazily (addon order is not guaranteed)
  let NAILS = null;
  const nailApi = () => (NAILS && NAILS.isFlat) ? NAILS
    : (NAILS = (ctx.addons || []).find((a) => a && a.id === 'nails' && a.isFlat) || null);

  // ---------------- tanks ----------------
  const fuel = new WeakMap();              // vehicle -> litres
  const tankOf = (v) => (v && TANK[v.type]) || 0;
  function fuelOf(v) {
    if (!tankOf(v)) return 0;
    let f = fuel.get(v);
    if (f === undefined) {
      // vehicles found in the street: 35..85% full
      f = tankOf(v) * (0.35 + 0.5 * Math.random());
      fuel.set(v, f);
    }
    return f;
  }
  function setFuel(v, f) {
    if (!tankOf(v)) return;
    fuel.set(v, Math.max(0, Math.min(tankOf(v), f)));
    if (v === ownV) dirty = true;
  }

  // ---------------- throttle cut when dry (wraps player.update) ----------------
  // main.js calls ctx.player.update(h, input, ctx) every fixed step. When the
  // ridden vehicle's tank is empty we hand it a copy of the input with the
  // throttle and boost released; mouse deltas consumed by the player are
  // written back so camera input keeps working.
  const origUpdate = player.update;
  const cut = {};
  player.update = function (dt, input, c) {
    const v = ps.vehicle;
    if (v && !ps.onFoot && tankOf(v) && fuelOf(v) <= 0 && (input.f || input.run || input.b)) {
      Object.assign(cut, input);
      cut.f = 0; cut.run = 0;
      // the down arrow still brakes a coasting bike, but a dry engine cannot reverse
      const st = v.state, fwd = (st.vx || 0) * Math.sin(st.heading || 0) + (st.vz || 0) * Math.cos(st.heading || 0);   // speed is unsigned
      if (input.b && fwd < 0.6) { cut.b = 0; cut.brake = 1; }
      const r = origUpdate.call(this, dt, cut, c);
      input.mouseDx = cut.mouseDx; input.mouseDy = cut.mouseDy;
      return r;
    }
    return origUpdate.call(this, dt, input, c);
  };

  // ------- stations: 6 spread-wide spots + 6 more in the busy centre (code31) -------
  const stations = [];
  (function placeStations() {
    const R = city.roads;
    if (!R || !R.edges) return;
    // busy districts: the start point and the old-quarter centre (VIEC code31:
    // ~12 stations total, roughly one every 350–450 m where people ride most)
    const hot = [
      (city.pois && city.pois.start) || { x: 506, z: -60 },
      (city.pois && city.pois.oqCenter) || { x: 599, z: -339 },
    ];
    const cand = [];      // long-road candidates — the original 6 spread-out spots
    const candC = [];     // tighter candidates near the busy districts — the extra 6
    const blocked = (x, z) => {
      if (city.waterAt && (city.waterAt(x, z) || city.waterAt(x, z + 9) || city.waterAt(x, z - 9) ||
          city.waterAt(x + 9, z) || city.waterAt(x - 9, z))) return true;
      const hits = city.colliders && city.colliders.query ? city.colliders.query(x, z, 7) : [];
      return hits.length > 0;
    };
    // mission anchors, market spots and lantern streets stay clear
    const keepOut = hot.map((h) => [h.x, h.z, 40])
      .concat(((city.pois && city.pois.marketSpots) || []).map((m) => [m.x, m.z, 18]))
      .concat(((city.pois && city.pois.lanterns) || []).map((l) => [l.x, l.z, 12]));
    const clearOfPois = (x, z) => keepOut.every(([px, pz, r]) => Math.hypot(px - x, pz - z) >= r);
    const nearHot = (x, z, r) => hot.some((h) => Math.hypot(h.x - x, h.z - z) <= r);
    const scan = (list, minLen, ts) => {
      for (const e of R.edges) {
        const a = R.nodes[e.a], b = R.nodes[e.b];
        if (!a || !b || e.kind === 'lane') continue;
        const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
        if (L < minLen) continue;
        const ux = dx / L, uz = dz / L;
        const off = (e.w || 5) / 2 + 7.5;           // canopy centre off the road edge
        for (const t of ts) {
          for (const side of [1, -1]) {
            const mx = a.x + dx * t, mz = a.z + dz * t;
            const x = mx - uz * off * side, z = mz + ux * off * side;   // perpendicular
            // the bay must not sit on another road either
            const nr = R.nearest(x, z);
            if (nr && nr.edge && nr.edge !== e) {
              const na = R.nodes[nr.edge.a], nb = R.nodes[nr.edge.b];
              const px = na.x + (nb.x - na.x) * nr.t, pz = na.z + (nb.z - na.z) * nr.t;
              if (Math.hypot(px - x, pz - z) < (nr.edge.w || 5) / 2 + 6) continue;
            }
            if (blocked(x, z)) continue;
            list.push({ x, z, rx: mx, rz: mz, heading: Math.atan2(ux, uz), side, len: L });
          }
        }
      }
    };
    scan(cand, 50, [0.35, 0.5, 0.65]);
    scan(candC, 30, [0.25, 0.4, 0.5, 0.6, 0.75]);
    // short streets right around the start too — riders set off from there
    const st = hot[0];
    const candS = [];
    scan(candS, 18, [0.5]);
    for (const c of candS) if (Math.hypot(c.x - st.x, c.z - st.z) < 160) cand.push(c);
    if (!cand.length) return;
    // first station: the one nearest the start point; then farthest-point sampling
    let first = cand[0], bd = Infinity;
    for (const c of cand) { const d = Math.hypot(c.x - st.x, c.z - st.z); if (d < bd) { bd = d; first = c; } }
    stations.push(first);
    while (stations.length < 6) {
      let best = null, bestD = -1;
      for (const c of cand) {
        let m = Infinity;
        for (const s of stations) m = Math.min(m, Math.hypot(c.x - s.x, c.z - s.z));
        if (m > bestD) { bestD = m; best = c; }
      }
      if (!best || bestD < 150) break;
      stations.push(best);
    }
    // the extra six: around the busy districts, ≥300 m from any existing station,
    // farthest-point style so they space out instead of clustering (deterministic)
    const pool = candC.filter((c) => nearHot(c.x, c.z, 700) && clearOfPois(c.x, c.z));
    while (stations.length < 12) {
      let best = null, bestD = -1;
      for (const c of pool) {
        let m = Infinity;
        for (const s of stations) m = Math.min(m, Math.hypot(c.x - s.x, c.z - s.z));
        if (m > bestD) { bestD = m; best = c; }
      }
      if (!best || bestD < 300) break;
      stations.push(best);
    }
  })();

  // ---------------- station meshes (InstancedMesh, shared geometry) ----------------
  const group = new THREE.Group();
  group.name = 'fuelstations';
  const box = new THREE.BoxGeometry(1, 1, 1);
  const mWhite = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.6 });
  const mBlue = new THREE.MeshStandardMaterial({ color: 0x1d4fa3, roughness: 0.5, emissive: 0x2a6cff, emissiveIntensity: 0 });
  const mGrey = new THREE.MeshStandardMaterial({ color: 0x5b6068, roughness: 0.8 });
  const mLight = new THREE.MeshStandardMaterial({ color: 0xfaf6e8, emissive: 0xfff3d0, emissiveIntensity: 0.1 });
  const mSlab = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.95 });
  // sign board: one shared canvas texture — generic wording, no real brand (VIEC code156 task3)
  let mSign = new THREE.MeshStandardMaterial({ color: 0xf07a1a, roughness: 0.55 });   // no-canvas fallback: plain orange board
  try {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    const g = cv.getContext('2d');
    g.fillStyle = '#1d4fa3'; g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#f07a1a'; g.fillRect(0, 50, 256, 14);
    g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('CÂY XĂNG', 128, 27);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    mSign = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.15 });
  } catch { /* no canvas: plain orange board */ }
  // parts in station-local space (x across, z along the road; +x away from the road)
  const PARTS = [
    // [material, sx, sy, sz, x, y, z]
    // tops sit on the shared >= 15 mm ladder: slab 0.086 clears a 0.068 pavement
    // by 18 mm (stations can land on a pavement strip); apron 0.072 clears the
    // 0.052 arterial by 20 mm up to the kerb line. Apron-to-slab 14 mm is
    // same-material (invisible), like the old 0.06/0.08 pair.
    [mSlab, 11, 0.086, 14, 0, 0.043, 0],                  // forecourt slab
    // code34 VIEC #4: asphalt apron from the road edge (local x −7.5) onto the
    // slab — before, ~2 m of bare grass sat between road and forecourt and the
    // station looked like it stood in a field; kerb strips edge the entrance.
    // code125 VIEC loi17: the apron and the white kerb strips used to lap 1.1-1.2 m
    // onto the asphalt (centres at -6.55). Pull every part back so the outer edge
    // sits exactly on the kerb line (local x -7.5): nothing sticks into the road.
    [mSlab, 4.1, 0.072, 5.0, -5.45, 0.036, 0],            // apron, edge on the kerb
    [mWhite, 4.3, 0.2, 0.2, -5.35, 0.1, -2.6],            // kerb, left of entrance
    [mWhite, 4.3, 0.2, 0.2, -5.35, 0.1, 2.6],             // kerb, right of entrance
    [mWhite, 10, 0.5, 13, 0, 5.0, 0],                     // canopy roof
    [mBlue, 10.1, 0.35, 13.1, 0, 4.75, 0],                // canopy band (blue)
    [mLight, 8.5, 0.04, 11.5, 0, 4.55, 0],                // underside light panel
    [mGrey, 0.35, 4.6, 0.35, -3.8, 2.3, -5.2], [mGrey, 0.35, 4.6, 0.35, 3.8, 2.3, -5.2],
    [mGrey, 0.35, 4.6, 0.35, -3.8, 2.3, 5.2], [mGrey, 0.35, 4.6, 0.35, 3.8, 2.3, 5.2],
    [mGrey, 0.9, 0.25, 4.2, 0, 0.12, -2.6], [mGrey, 0.9, 0.25, 4.2, 0, 0.12, 2.6], // pump islands
    // code156 VIEC task3: the old orange box pumps moved out of PARTS — they are
    // now proper pump geometry (buildPumps below), 2 draw calls total.
    [mGrey, 0.25, 6.5, 0.25, -4.6, 3.25, 7.6],                                         // sign pole
    [mSign, 0.3, 1.2, 4.8, -4.6, 7.0, 7.6],                                            // sign board
  ];
  if (stations.length) {
    const byMat = new Map();
    for (const p of PARTS) { if (!byMat.has(p[0])) byMat.set(p[0], []); byMat.get(p[0]).push(p); }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(),
      scl = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
    for (const [mat, parts] of byMat) {
      const im = new THREE.InstancedMesh(box, mat, parts.length * stations.length);
      let k = 0;
      for (const s of stations) {
        // local +x points away from the road; local z runs along the road
        const yaw = Math.atan2(s.x - s.rx, s.z - s.rz) - Math.PI / 2;
        q.setFromAxisAngle(up, yaw);
        for (const p of parts) {
          v.set(p[4], p[5], p[6]).applyQuaternion(q);
          pos.set(s.x + v.x, p[5], s.z + v.z);
          scl.set(p[1], p[2], p[3]);
          m4.compose(pos, q, scl);
          im.setMatrixAt(k++, m4);
        }
      }
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      if (mat === mSlab || mat === mLight) im.userData.noCast = true;
      im.castShadow = mat !== mSlab && mat !== mLight;
      im.receiveShadow = true;
      group.add(im);
    }
    ctx.scene.add(group);
  }

  // ------- code156 VIEC task3: modern generic fuel pumps -------
  // Rounded pillar body + orange band + dark crown, digital screen facing the
  // road, curved hose with nozzle in a side holster. All solid parts merge into
  // ONE vertex-coloured geometry -> a single InstancedMesh for every pump
  // (2 per station); the screen face is a second InstancedMesh with a canvas
  // texture. Net cost vs the old orange box pumps: +1 draw call.
  let matScreen = null;
  (function buildPumps() {
    if (!stations.length) return;
    const gs = [];
    const paint = (g, hex) => {
      const c = new THREE.Color(hex);
      const n = g.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      gs.push(g);
    };
    const box = (w, h, d, x, y, z, hex, rz) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (rz) g.applyMatrix4(new THREE.Matrix4().makeRotationZ(rz));
      g.translate(x, y, z);
      paint(g, hex);
    };
    const cyl = (rt, rb, h, seg, x, y, z, hex, sz) => {
      const g = new THREE.CylinderGeometry(rt, rb, h, seg);
      if (sz) g.scale(1, 1, sz);
      g.translate(x, y, z);
      paint(g, hex);
    };
    // pump-local space: base at y=0, -x faces the road
    box(0.62, 0.1, 0.88, 0, 0.05, 0, 0x3a3f46);                                  // plinth
    cyl(0.24, 0.30, 1.15, 14, 0, 0.675, 0, 0xf4f2ec, 0.82);                      // rounded body
    cyl(0.262, 0.262, 0.14, 14, 0, 1.02, 0, 0xf07a1a, 0.82);                     // orange band
    cyl(0.27, 0.245, 0.14, 14, 0, 1.32, 0, 0x2b2f36, 0.82);                      // dark cap
    box(0.26, 0.06, 0.30, 0, 1.42, 0, 0xf07a1a);                                 // crown light
    box(0.14, 0.36, 0.46, -0.235, 1.02, 0, 0x22262c);                            // screen housing
    const hose = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.22, 0.72, 0.14), new THREE.Vector3(0.46, 0.34, 0.26),
      new THREE.Vector3(0.42, 0.62, 0.30), new THREE.Vector3(0.33, 0.92, 0.24),
    ]);
    paint(new THREE.TubeGeometry(hose, 14, 0.026, 6, false), 0x17191d);          // curved hose
    box(0.10, 0.05, 0.12, 0.33, 0.88, 0.24, 0x2b2f36);                           // holster bracket
    box(0.07, 0.20, 0.10, 0.33, 1.00, 0.24, 0xb9bec6);                           // nozzle grip
    const spout = new THREE.CylinderGeometry(0.013, 0.02, 0.16, 6);
    spout.applyMatrix4(new THREE.Matrix4().makeRotationZ(0.45));
    spout.translate(0.37, 1.14, 0.24);
    paint(spout, 0xb9bec6);                                                       // nozzle spout
    const pumpGeo = mergeGeometries(gs, false);

    // digital screen face (generic: RON 95 + price, no brand)
    const faceGeo = new THREE.PlaneGeometry(0.38, 0.30);
    faceGeo.applyMatrix4(new THREE.Matrix4().makeRotationY(-Math.PI / 2));
    faceGeo.translate(-0.31, 1.02, 0);
    matScreen = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.35, emissive: 0xffffff, emissiveIntensity: 0.25 });
    try {
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96;
      const g2 = cv.getContext('2d');
      g2.fillStyle = '#0a1410'; g2.fillRect(0, 0, 128, 96);
      g2.strokeStyle = '#2c3a33'; g2.lineWidth = 4; g2.strokeRect(2, 2, 124, 92);
      g2.fillStyle = '#39d98a'; g2.textAlign = 'center';
      g2.font = 'bold 22px sans-serif'; g2.fillText('RON 95', 64, 28);
      g2.font = 'bold 26px sans-serif'; g2.fillText(PRICE.toLocaleString('vi-VN'), 64, 60);
      g2.font = '16px sans-serif'; g2.fillText('₫ / L', 64, 84);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      matScreen.map = tex; matScreen.emissiveMap = tex;
    } catch { /* no canvas: dark screen */ }

    const matPump = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.18 });
    const imP = new THREE.InstancedMesh(pumpGeo, matPump, stations.length * 2);
    const imS = new THREE.InstancedMesh(faceGeo, matScreen, stations.length * 2);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(),
      one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
    let k = 0;
    for (const s of stations) {
      // same yaw as the PARTS loop: local +x points away from the road
      const yaw = Math.atan2(s.x - s.rx, s.z - s.rz) - Math.PI / 2;
      q.setFromAxisAngle(up, yaw);
      for (const zc of [-2.6, 2.6]) {
        v.set(0, 0.245, zc).applyQuaternion(q);      // stands on the island top
        pos.set(s.x + v.x, v.y, s.z + v.z);
        m4.compose(pos, q, one);
        imP.setMatrixAt(k, m4);
        imS.setMatrixAt(k++, m4);
      }
    }
    imP.instanceMatrix.needsUpdate = true;
    imS.instanceMatrix.needsUpdate = true;
    imP.computeBoundingSphere(); imS.computeBoundingSphere();
    imP.castShadow = true; imP.receiveShadow = true;
    imS.castShadow = false; imS.receiveShadow = false;
    group.add(imP); group.add(imS);
  })();

  // minimap / big map: petrol-pump icon (VIEC code72 lượt 2 — no bare dots)
  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    addSpots('fuel', stations.map((s) => ({ x: s.x, z: s.z, name: 'Cây xăng' })));
    ctx.hud.addMapLayer((g, W2M, S, big) => {
      const r = (big ? 6 : 7) * (S / 360);
      for (const s of stations) {
        // VIEC code72: small map only keeps the 6 nearest useful places
        if (!big && g.miniOK && !g.miniOK('fuel', s.x, s.z)) continue;
        const [x, y] = W2M(s.x, s.z);
        if (x < -10 || y < -10 || x > S + 10 || y > S + 10) continue;
        drawIcon(g, 'fuel', x, y, r);
        if (big) {
          const en = ctx.hud && ctx.hud.lang === 'en';
          if (g.note) g.note(x, y, r, en ? 'Petrol' : 'Cây xăng');
          g.fillStyle = '#ffcf9e'; g.textAlign = 'left'; g.textBaseline = 'middle';
          g.fillText(en ? 'Petrol' : 'Cây xăng', x + r + 3, y);
        }
      }
    });
  }

  // ---------------- gauge (small DOM panel left of the speedometer) ----------------
  let gauge = null, gFill = null, gTxt = null;
  function buildGauge() {
    const root = document.getElementById('sh-root') || document.getElementById('ui') || document.body;
    const st = document.createElement('style');
    st.textContent =
      '#fu-gauge{position:absolute;right:166px;bottom:14px;width:44px;height:132px;padding:6px 5px;' +
      'display:none;flex-direction:column;align-items:center;gap:4px;box-sizing:border-box;font:700 10px system-ui;color:#fff}' +
      // LOI #25: 'N.LIỆU' label instead of the ⛽ emoji — headless QA fonts have
      // no emoji glyphs, so the icon rendered as a tofu box in 12/12 R10 shots.
      // LOI #41: label keeps full Vietnamese diacritics — the QA font renders
      // under-marks fine ('THỂ LỰC' in the same frame), only emoji were tofu.
      '#fu-gauge .ic{font-size:8px;line-height:1;letter-spacing:.3px;white-space:nowrap}' +
      '#fu-bar{flex:1;width:10px;border-radius:5px;background:rgba(255,255,255,.14);position:relative;overflow:hidden}' +
      '#fu-fill{position:absolute;left:0;right:0;bottom:0;height:100%;border-radius:5px;background:#39d98a}' +
      '#fu-gauge.low #fu-fill{background:#ff5544}' +
      '#fu-gauge.low{animation:fu-blink .8s steps(2,start) infinite}' +
      '@keyframes fu-blink{to{opacity:.35}}';
    document.head.appendChild(st);
    gauge = document.createElement('div');
    gauge.id = 'fu-gauge'; gauge.className = 'sh-panel';
    gauge.innerHTML = '<span class="ic">N.LIỆU</span><div id="fu-bar"><div id="fu-fill"></div></div><span id="fu-txt">0</span>';
    root.appendChild(gauge);
    gFill = gauge.querySelector('#fu-fill');
    gTxt = gauge.querySelector('#fu-txt');
  }
  let gT = 0, gShown = false, gPct = -1, gLow = false;
  function drawGauge() {
    if (!gauge) buildGauge();
    const v = ps.vehicle;
    const show = !!(ctx.state.started && v && !ps.onFoot && tankOf(v) && !ps.dead);
    if (show !== gShown) { gShown = show; gauge.style.display = show ? 'flex' : 'none'; }
    if (!show) return;
    const frac = fuelOf(v) / tankOf(v);
    const pct = Math.round(frac * 100);
    if (pct !== gPct) {
      gPct = pct;
      gFill.style.height = pct + '%';
      const L = fuelOf(v);
      gTxt.textContent = L >= 10 ? Math.round(L) + 'L' : L.toFixed(1) + 'L';
    }
    const low = frac < LOW;
    if (low !== gLow) { gLow = low; gauge.classList.toggle('low', low); }
  }

  // ---------------- per-step logic ----------------
  let lowWarned = false, dryWarned = false;
  let stopT = 0;                                   // seconds stopped (dry tank / flat tyre)
  let fill = null;                                 // active refuel session
  let payT = 0;
  let payAcc = 0, lastPayMsg = -99;                // aggregated "trừ nợ" reporting
  function stationAt(x, z) {
    for (const s of stations) {
      const dx = s.x - x, dz = s.z - z;
      if (dx * dx + dz * dz < BAY_R * BAY_R) return s;
    }
    return null;
  }
  function stationNear(x, z) {
    for (const s of stations) {
      const dx = s.x - x, dz = s.z - z;
      if (dx * dx + dz * dz < HINT_R * HINT_R) return s;
    }
    return null;
  }
  function endFill(reason) {
    if (!fill) return;
    const cost = Math.round(fill.cost);
    if (fill.litres > 0.01) {
      const vi = (reason === 'broke' ? 'Hết tiền — ' : reason === 'off' ? 'Dừng đổ xăng — ' : 'Đã đổ đầy — ') +
        fill.litres.toFixed(2) + ' L · ' + fmtVND(cost);
      const en = (reason === 'broke' ? 'Out of money — ' : reason === 'off' ? 'Refuel cancelled — ' : 'Tank full — ') +
        fill.litres.toFixed(2) + ' L RON95 · ' + fmtVND(cost);
      toast(vi, en, reason === 'broke' ? '#ff9d5c' : '#8f8');
    } else if (reason === 'broke') {
      toast('Không đủ tiền đổ xăng!', 'Not enough money for fuel!', '#ff5544');
    }
    fill = null;
    dirty = true;
  }
  // ---------------- rescue-call countdown (DOM hint under the crosshair) ----
  let callEl = null, callShown = false, callTxt = '';
  function setCall(txt) {
    if (!callEl) {
      const root = document.getElementById('sh-root') || document.getElementById('ui') || document.body;
      const st = document.createElement('style');
      st.textContent =
        // bottom:172px clears the fuelsos.js 'Hết xăng! [9]' prompt at bottom:120px
        '#fu-call{position:absolute;bottom:172px;left:50%;transform:translateX(-50%);display:none;' +
        'max-width:92vw;padding:7px 14px;box-sizing:border-box;text-align:center;' +
        'font:700 13px system-ui;color:#ffd166;background:rgba(10,12,16,.82);' +
        'border:1px solid rgba(255,209,102,.6);border-radius:8px;z-index:5}';
      document.head.appendChild(st);
      callEl = document.createElement('div');
      callEl.id = 'fu-call';
      root.appendChild(callEl);
    }
    const show = !!txt;
    if (show !== callShown) { callShown = show; callEl.style.display = show ? 'block' : 'none'; }
    if (show && txt !== callTxt) { callTxt = txt; callEl.textContent = txt; }
  }

  // VIEC code50 #10: once the ledger sits at the cap the rescue truck stops
  // billing — it only tows the rider to the nearest station with a free
  // splash of fuel, once per game day ("Lần này thôi nhé...").
  let towDay = 0, lastDayT = ctx.state.dayT || 0, freeTowDay = -1;
  function freeTow(v) {
    if (freeTowDay === towDay) {
      toast('Cứu hộ miễn phí hôm nay dùng rồi — lần sau dắt bộ đấy.',
        'The free tow is used up for today — walk it off', '#ffb74d');
      return;
    }
    freeTowDay = towDay;
    const nail = nailApi();
    let best = null, bd = Infinity;
    for (const s of stations) {
      const d = Math.hypot(s.rx - (v.state.x || 0), s.rz - (v.state.z || 0));
      if (d < bd) { bd = d; best = s; }
    }
    if (best) {
      v.state.x = best.rx; v.state.z = best.rz; v.state.heading = best.heading;
      v.state.vx = v.state.vz = v.state.speed = 0;
      ps.x = best.rx; ps.z = best.rz; ps.vx = ps.vz = 0;
      player.camera.snap = true;               // no flight across the map
      setFuel(v, fuelOf(v) + FREE_TOW_L);
    }
    const flat = !!(nail && nail.isFlat());
    if (flat) nail.fixFlat();
    toast('Lần này thôi nhé. Lần sau dắt bộ đấy. Cứu hộ kéo ra cây xăng gần nhất' +
      (best ? ' cách ' + Math.round(bd) + ' m' : '') + ', rót free ' + FREE_TOW_L + ' L' +
      (flat ? ' và vá bánh luôn' : '') + '.',
      'That is it for this time — next time you walk. Towed to the nearest station' +
      (best ? ', ' + Math.round(bd) + ' m away' : '') + ', with ' + FREE_TOW_L + ' L free' +
      (flat ? ' and a patched tyre' : '') + '.', '#9ad0ff');
  }

  // one rescue trip covers fuel AND a flat tyre; the bill is itemized so the
  // player always sees what was done, what it cost and what went on debt
  function rescue(v) {
    setCall('');
    if (debt >= DEBT_CAP) { freeTow(v); return; }   // cap reached: tow mode
    const nail = nailApi();
    const doFlat = !!(nail && nail.isFlat());
    const dry = fuelOf(v) <= 0;          // fuel is only billed when the tank is dry
    const items = [];
    let bill = 0;
    if (dry && tankOf(v) > 0) {
      const L = Math.max(1, tankOf(v) * 0.25);
      const cost = Math.round(RESCUE_FEE + L * PRICE);
      setFuel(v, fuelOf(v) + L);
      bill += cost;
      items.push({ vi: 'đổ ' + L.toFixed(1) + ' L xăng ' + fmtVND(cost), en: '+' + L.toFixed(1) + ' L fuel ' + fmtVND(cost) });
    }
    if (doFlat) {
      nail.fixFlat();
      bill += PATCH_RESCUE;
      items.push({ vi: 'vá bánh xe ' + fmtVND(PATCH_RESCUE), en: 'tyre patched ' + fmtVND(PATCH_RESCUE) });
    }
    if (!items.length) return;
    const money = Math.max(0, ps.money || 0);
    const paid = Math.min(money, bill);
    ps.money = money - paid;                 // wallet never goes negative
    const owed = bill - paid;
    if (owed > 0) { debt = Math.min(DEBT_CAP, debt + owed); }   // cap: #10
    dirty = true;
    const work = items.map((i) => i.vi).join(' + ');
    const workEn = items.map((i) => i.en).join(' + ');
    if (owed > 0) {
      toast('CỨU HỘ: ' + work + '. Đã trả ' + fmtVND(paid) +
        ', còn thiếu ' + fmtVND(owed) + '. Tổng nợ: ' + fmtVND(debt),
        'RESCUE: ' + workEn + ' — bill ' + fmtVND(bill) + ', paid ' + fmtVND(paid) +
        ', ' + fmtVND(owed) + ' on debt (total ' + fmtVND(debt) + ')', '#9ad0ff');
      feedPost(FEED_RESCUE, { bill: fmtVND(bill) + ' (ghi nợ / on credit)' }, 'fuel');
    } else {
      toast('CỨU HỘ: ' + work + ' — đã trả ' + fmtVND(paid),
        'RESCUE: ' + workEn + ' — paid ' + fmtVND(paid), '#9ad0ff');
      feedPost(FEED_RESCUE, { bill: fmtVND(bill) }, 'fuel');
    }
  }

  // refuelling: started/stopped with B (tryRefuel below; nearby.js shows the
  // hint at HINT_R but the nozzle only reaches inside BAY_R). Fuel only flows
  // while the vehicle stays within BAY_R of a station and is nearly stopped;
  // pressing B again or driving off cancels.
  function refuelStep(h) {
    const fv = fill.v, fs = fv.state || {};
    const speed = Math.abs(fs.speed || 0);
    const px = fs.x !== undefined ? fs.x : ps.x;
    const pz = fs.z !== undefined ? fs.z : ps.z;
    if (!stationAt(px, pz) || speed >= 0.5) { endFill('off'); return; }
    const tank = tankOf(fv);
    let f = fuelOf(fv);
    let add = Math.min(FILL_RATE[fv.type] * h, tank - f);
    // only buy what the wallet covers
    const afford = (ps.money || 0) / PRICE;
    if (add > afford) add = Math.max(0, afford);
    if (add > 0) {
      setFuel(fv, f + add);
      fill.litres += add;
      fill.cost += add * PRICE;
      const due = Math.round(fill.cost) - fill.charged;   // whole-dong charging
      if (due > 0) { ps.money -= Math.min(due, ps.money); fill.charged += due; }
    }
    if (fuelOf(fv) >= tank - 1e-6) endFill('full');
    else if (add <= 0 || (ps.money || 0) <= 0) endFill('broke');
  }

  // B key (via nearby.js): start or stop a fill session. Works on foot too —
  // it refuels the player's own vehicle when parked right next to them.
  function tryRefuel() {
    if (!ctx.state.started || ps.dead) return false;
    if (fill) { endFill('off'); return true; }
    if (!stationAt(ps.x, ps.z)) return false;   // nozzle reach = BAY_R, not the hint ring
    let v = (!ps.onFoot && ps.vehicle) ? ps.vehicle : null;
    if (!v && ownV && ownV.state) {
      const dx = (ownV.state.x || 0) - ps.x, dz = (ownV.state.z || 0) - ps.z;
      if (dx * dx + dz * dz < 36) v = ownV;   // own vehicle parked within 6 m
    }
    if (!v || !tankOf(v)) return false;
    if (Math.abs((v.state || {}).speed || 0) >= 3) return false;   // rolling past
    if (fuelOf(v) >= tankOf(v) - 0.02) {
      toast('Bình đầy rồi, đổ nữa là tràn ra đường!', 'Tank is already full — it would spill on the road', '#8f8');
      return true;
    }
    if ((ps.money || 0) < PRICE * 0.1) {
      toast('Còn ' + fmtVND(ps.money || 0) + ', chưa đủ một giọt xăng.',
        'Only ' + fmtVND(ps.money || 0) + ' left — not enough for a single drop of fuel', '#ff5544');
      return true;
    }
    fill = { v, litres: 0, cost: 0, charged: 0 };
    toast('Cây xăng — đang đổ xăng RON95 · ' + fmtVND(PRICE) + '/L (nhấn B lần nữa hoặc lái đi để dừng)',
      'Fuel station — refuelling RON95 · ' + fmtVND(PRICE) + '/L (press B again or drive off to stop)', '#f07a1a');
    return true;
  }

  function update(h) {
    if (fill && ps.dead) endFill('off');     // fainted at the pump: the hose must not run on
    if (!ctx.state.started || ps.dead) return;
    const dt0 = ctx.state.dayT || 0;         // day wrap -> free tow re-arms
    if (dt0 < lastDayT) towDay++;
    lastDayT = dt0;
    const v = ps.vehicle;
    // pay back rescue debt as soon as money comes in (checked twice a second).
    // Small deductions are AGGREGATED so the toast never spams every 0.5 s;
    // a big payment or a cleared ledger reports at once ("Trừ nợ ... còn nợ ...")
    // so money never seems to vanish on its own.
    payT += h;
    if (payT > 0.5) {
      payT = 0;
      if (debt > 0 && (ps.money || 0) > 0) {
        const pay = Math.min(debt, ps.money);
        ps.money -= pay; debt -= pay; payAcc += pay; dirty = true;
        const t = (ctx.state && ctx.state.t) || 0;
        if (debt <= 0 || payAcc >= 10000 || t - lastPayMsg > 6) {
          toast(debt <= 0
            ? 'Đã trả nốt nợ cứu hộ ' + fmtVND(payAcc) + ' — sạch nợ!'
            : 'Trừ nợ cứu hộ ' + fmtVND(payAcc) + ', còn nợ ' + fmtVND(debt),
            debt <= 0
              ? 'Rescue debt cleared (paid ' + fmtVND(payAcc) + ')'
              : 'Rescue debt: -' + fmtVND(payAcc) + ', ' + fmtVND(debt) + ' left', '#8f8');
          payAcc = 0; lastPayMsg = t;
        }
      }
    }
    saveT += h;
    if (dirty && saveT > 3) { saveT = 0; save(); }

    if (fill) refuelStep(h);   // runs even on foot — you can stand at the pump
    if (!v || ps.onFoot || !tankOf(v)) { stopT = 0; setCall(''); return; }
    const vs = v.state || {};
    const speed = Math.abs(vs.speed || 0);
    const tank = tankOf(v);
    let f = fuelOf(v);

    // consumption: idle trickle while rolling + throttle × speed load; boost burns 60% more
    const th = Math.max(0, vs.throttle || 0);
    const vmax = 22;
    // engine off when standing still without throttle (at the pump, at lights)
    if (f > 0 && !fill && (th > 0 || speed >= 0.5)) {
      const load = 0.04 + 0.96 * th * (0.35 + 0.65 * Math.min(1, speed / vmax));
      const boost = (ctx.input && ctx.input.run && th > 0) ? 1.6 : 1;
      f = Math.max(0, f - BURN[v.type] * load * boost * h);
      setFuel(v, f);
    }

    // warnings
    if (f / tank < LOW && f > 0 && !lowWarned) {
      lowWarned = true;
      toast('Sắp hết xăng! Tìm cây xăng gần nhất', 'Low fuel — find the nearest fuel station', '#ffb347');
    } else if (f / tank > LOW + 0.1) lowWarned = false;
    if (f <= 0 && !dryWarned) {
      dryWarned = true;
      toast('HẾT XĂNG! Xe trôi theo quán tính — dừng lại để gọi cứu hộ',
        'Out of fuel! Coasting — stop to call roadside rescue', '#ff5544');
    } else if (f > 0) dryWarned = false;

    // dry tank and/or flat tyre + stopped long enough -> roadside rescue
    // (ONE trip, itemized bill). Excluded: at a pump you can pay for, standing
    // at a patch stall (the stall does the job), or a live Phây SOS session
    // (fuelsos.js replaces the paid fuel rescue; it stays as fallback).
    // The countdown hint shows the price first so the player can ride off.
    const nail = nailApi();
    const dry = fuelOf(v) <= 0;
    // pump = within hint range, so B-refuel is offered instead of auto-rescue
    const atPump = !!(stationNear(vs.x !== undefined ? vs.x : ps.x, vs.z !== undefined ? vs.z : ps.z) &&
      (ps.money || 0) >= PRICE * 0.1);
    // dry counts only when the pump cannot serve you; a flat counts unless a
    // patch stall within reach will do the job for half price
    const need = (dry && !atPump) || !!(nail && nail.isFlat() && !nail.nearStall(4.5));
    if (need && speed < 0.5 && !fill &&
        !(ctx.fuelSos && ctx.fuelSos.busy && ctx.fuelSos.busy())) {
      stopT += h;
      const L = Math.max(1, tankOf(v) * 0.25);
      const fuelCost = Math.round(RESCUE_FEE + L * PRICE);
      const price = dry && nail && nail.isFlat()
        ? 'xăng ' + fmtVND(fuelCost) + ' + vá bánh ' + fmtVND(PATCH_RESCUE)
        : dry ? 'xăng ' + fmtVND(fuelCost) : 'vá bánh ' + fmtVND(PATCH_RESCUE);
      setCall('Cứu hộ tới sau ' + Math.ceil(RESCUE_WAIT - stopT) + ' giây: ' + price +
        '. Thiếu tiền thì ghi nợ. Không cần thì cứ chạy đi.');
      if (stopT > RESCUE_WAIT) { stopT = 0; rescue(v); }
    } else { stopT = 0; setCall(''); }
  }

  let frameT = 0;
  return {
    id: 'fuel',
    helpTitle: ['Xăng xe', 'Fuel'],
    help: [
      { key: '—', vi: 'Xăng giảm khi đi xe; hết xăng thì xe chỉ trôi, không tăng tốc được', en: 'Riding burns fuel; on an empty tank the vehicle only coasts' },
      { key: 'B', vi: 'Đổ xăng: dừng gần cây xăng (23.000 ₫/L) rồi bấm B; bấm B lần nữa hoặc lái đi để dừng', en: 'Refuel: stop near a fuel station (23,000 ₫/L) and press B; press B again or drive off to stop' },
      { key: '—', vi: 'Hết xăng hoặc xe dính đinh: đứng yên 8 giây gọi cứu hộ (xăng: 50.000₫ phí cộng tiền xăng; vá bánh: 60.000₫). Có đếm ngược trước khi gọi, không cần thì cứ chạy đi', en: 'Dry tank or flat tyre: stand still 8 s for roadside rescue (fuel 50,000₫ fee + fuel, tyre patch 60,000₫); a countdown shows first — ride off to handle it yourself' },
      { key: '—', vi: 'Không đủ tiền thì thiếu bao nhiêu ghi nợ bấy nhiêu (dòng đỏ dưới số tiền); có tiền là tự trừ dần, ví không bao giờ âm. Trần nợ 100.000₫ — chạm trần thì cứu hộ chỉ kéo xe ra cây xăng gần nhất, rót 0,5 L miễn phí một lần mỗi ngày', en: 'Short on cash? The shortfall goes on DEBT (red line under your money); it is auto-deducted as you earn — the wallet never goes negative. Debt caps at 100,000₫; past the cap rescue only tows you to the nearest station with 0.5 L free, once a day' },
    ],
    start() {
      // the vehicle handed over at game start is the player's own scooter
      // (ctx.startVehicle: another addon may already have dismounted the player)
      const sv = ctx.startVehicle || ps.vehicle;
      if (sv && tankOf(sv)) {
        ownV = sv;
        const L = saved && typeof saved.own === 'number' ? saved.own : tankOf(ownV);
        fuel.set(ownV, Math.max(0, Math.min(tankOf(ownV), L)));
      }
    },
    update,
    frame(dt) {
      frameT += dt;
      if (frameT < 0.2) return;            // gauge DOM at 5 Hz
      frameT = 0;
      drawGauge();
      // night lighting of canopies / signs
      const n = ctx.night || 0;
      mLight.emissiveIntensity = 0.1 + 1.6 * n;
      mBlue.emissiveIntensity = 0.5 * n;
      mSign.emissiveIntensity = 0.15 + 0.9 * n;
      if (matScreen) matScreen.emissiveIntensity = 0.25 + 0.9 * n;
    },
    // test / integration API — addDebt() is the shared ledger entry point
    // (nails.js records patch-stall shortfalls through it)
    stations, PRICE, TANK, PATCH_RESCUE,
    get debt() { return debt; },
    addDebt,
    get own() { return ownV; },
    get refuelling() { return !!fill; },
    get callHint() { return callShown ? callTxt : ''; },
    tryRefuel,                       // B key: start/stop a fill (nearby.js)
    fuelOf, setFuel, tankOf, save,
  };
}
