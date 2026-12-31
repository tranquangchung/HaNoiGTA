// life.js — Hanoi street life:
//   * famous eateries (real names) at street-side spots with signs, floating
//     labels, opening hours and time-of-day menus; food heals and gives buffs
//     (egg coffee = run faster, bún chả = damage reduction, bia hơi = tipsy:
//     camera sway + CSGT breath test raises police heat when riding near police)
//   * street job "Bán bánh mì": push a cart / carry a box, serve waving customers
//   * night event "Bắt trộm chó": chase the dog-thief scooter, ram or punch it
// Keys: B = food menu (only near one of these stalls), Y = start/stop the job
// at the Bánh mì 25 stall. Persistence: localStorage 'hanoi36_life'.
import { TUN, LAYOUT } from '../core/00_const.js';
import { buildScooter, buildCar } from '../world/36_scooter.js';
import { getLib } from '../world/35_chars.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { streetSellers, stallGeo } from './life_street.js';
import { PLACES, BUFFS, TUNE, CHECKPOINTS, CHECK_HOURS, CUSTOMER_LINES, VENDOR_SNACKS, INNS } from './life_data.js';
import { drawIcon, addSpots } from './mapicons.js';

const SAVE_KEY = 'hanoi36_life';
const HUNGER_RATE = 1 / 10.5, HUNGER_MIN = 0, FULL_FOR = 60;   // VIEC code51: belly can reach 0 (was floored at 20); 20→0 ≈ 3.5 min
// VIEC 2026-12-28 (lỗi 16 + luật mới): hunger NEVER drains HP. fed<=20: stamina
// stops refilling by itself; fed 0: stamina sinks slowly to 0 (30_player.js).
// The old stMax stamina ceiling is gone — HP_DRAIN_RATE / FED_REF / ST_CEIL_MIN deleted.
const FED_WEAK = 20;
const FED_MISSION = 5;                                          // belly never drops below this mid-mission (no faint)
// Hunger toasts: ONE line per milestone, lowest first, so a sudden drop says
// only the worst line. Wording follows the NEW rules (2026-12-28): the NO bar
// is its own bar under MÁU; it gates stamina REGEN, never HP, never sprint.
const HUNGER_SAY = [
  [0, 'Đói lả rồi! Thể lực đang tụt, kiếm gì ăn ngay đi.', 'Starving! Stamina is sinking — eat now or you will run out of breath.'],
  [20, 'Đói rồi! Thể lực không tự hồi nữa. Bấm B tìm quán ăn gần nhất.', 'Belly empty! Stamina stops refilling — press B to find the nearest eatery.'],
  [70, 'Bụng Minh kêu to hơn cả còi xe. Kiếm gì ăn đi!', 'Minh\'s belly is growling louder than a car horn. Go find something to eat!'],
];
// floating place labels: hidden past LAB_OUT, name-only inside LAB_IN, the
// "[B]" key line only inside the press radius; 2 m hysteresis on each border
const LAB_IN = 30, LAB_OUT = 32, LAB_JOB = 110, LAB_FADE = 6, LAB_MAX = 2;
const TAU = Math.PI * 2;
const fmtVND = (n) => Math.round(n || 0).toLocaleString('vi-VN') + '₫';
const pad2 = (n) => (n < 10 ? '0' : '') + n;
const fmtHours = (hs) => hs.map(([a, b]) => pad2(a % 24) + ':00–' + pad2(b % 24) + ':00').join(', ');
function inHours(hs, h) {
  for (const [a, b] of hs) if (a < b ? (h >= a && h < b) : (h >= a || h < b)) return true;
  return false;
}
function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function create(ctx) {
  const { THREE, scene } = ctx;
  const city = ctx.city;
  if (!city || !city.roads) return null;
  const roads = city.roads;
  const lib = getLib();
  const BASE_RUN = TUN.run, BASE_WALK = TUN.walk;

  const root = new THREE.Group();
  root.name = 'life';
  scene.add(root);

  // ---------------- shared materials / geometry ----------------
  const matCache = new Map();
  const nightMats = [];   // LOI 8d: glazing that must glow warm at night like the city shader windows
  const winMat = (c) => {
    let m = matCache.get('w' + c);
    if (!m) { m = new THREE.MeshLambertMaterial({ color: c, emissive: 0xffb45e, emissiveIntensity: 0 }); matCache.set('w' + c, m); nightMats.push(m); }
    return m;
  };
  const lam = (c) => {
    let m = matCache.get(c);
    if (!m) { m = new THREE.MeshLambertMaterial({ color: c }); matCache.set(c, m); }
    return m;
  };
  const gBox = new THREE.BoxGeometry(1, 1, 1);
  const gCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  const box = (parent, mat, sx, sy, sz, x, y, z) => {
    const m = new THREE.Mesh(gBox, mat);
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    m.userData.noCast = true;
    parent.add(m);
    return m;
  };

  // canvas label (name + status line) -> sprite
  function makeLabel(w, h) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    // depthTest off: shopfront labels sit at the facade plane and got culled by
    // awnings/walls (e.g. street food stalls embedded in a shop row)
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
    labelSprites.push(spr);
    return { cv, tex, spr };
  }
  // floating labels fade out right next to the camera, where a 3 m sprite
  // would otherwise cover half the screen (and the HUD behind it)
  const labelSprites = [];
  const _lp = new THREE.Vector3();
  function fadeLabels() {
    const cam = ctx.camera.position;
    for (const spr of labelSprites) {
      if (!spr.parent || spr.userData.noFade) continue;   // noFade: its owner decides (label budget, cheer)
      if (spr.userData.off) { spr.visible = false; continue; }   // hidden by its owner: never bring it back
      spr.getWorldPosition(_lp);
      const d = _lp.distanceTo(cam);
      const o = Math.min(1, Math.max(0, (d - 5) / 5));
      spr.material.opacity = o;
      spr.visible = o > 0.01 && !ctx.freeCam;
    }
  }
  function drawLabel(L, title, sub, subColor, border) {
    const g = L.cv.getContext('2d'), W = L.cv.width, H = L.cv.height;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(12,14,20,0.82)';
    g.strokeStyle = border || '#d4a537';
    g.lineWidth = 6;
    const r = 22;
    g.beginPath();
    g.moveTo(r, 3); g.lineTo(W - r, 3); g.quadraticCurveTo(W - 3, 3, W - 3, r);
    g.lineTo(W - 3, H - r); g.quadraticCurveTo(W - 3, H - 3, W - r, H - 3);
    g.lineTo(r, H - 3); g.quadraticCurveTo(3, H - 3, 3, H - r);
    g.lineTo(3, r); g.quadraticCurveTo(3, 3, r, 3);
    g.fill(); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffe9a8';
    let fs = 50;
    g.font = '800 ' + fs + 'px system-ui, sans-serif';
    while (g.measureText(title).width > W - 30 && fs > 24) { fs -= 2; g.font = '800 ' + fs + 'px system-ui, sans-serif'; }
    g.fillText(title, W / 2, sub ? H * 0.36 : H / 2);
    if (sub) {
      g.fillStyle = subColor || '#cfd8dc';
      g.font = '700 30px system-ui, sans-serif';
      g.fillText(sub, W / 2, H * 0.74);
    }
    L.tex.needsUpdate = true;
  }

  // ---------------- street-side placement ----------------
  const edges = roads.edges.filter((e) => !e.skip && e.y == null);
  const nodes = roads.nodes;
  const water = (x, z) => (typeof city.waterAt === 'function' ? city.waterAt(x, z) : false);
  function blocked(x, z, r) {
    const hits = city.colliders.query(x, z, r);
    for (const b of hits) {
      const y0 = b.miny === undefined ? 0 : b.miny, y1 = b.maxy === undefined ? 9 : b.maxy;
      if (y1 > 0.25 && y0 < 2.2) return true;
    }
    return false;
  }
  function segDist2(x, z, e) {
    const a = nodes[e.a], b = nodes[e.b];
    const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1;
    let t = ((x - a.x) * dx + (z - a.z) * dz) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = a.x + dx * t - x, pz = a.z + dz * t - z;
    return px * px + pz * pz;
  }
  function onRoad(x, z, pad) {
    for (const e of roads.edges) {
      if (e.y != null) continue;
      const hw = (e.w || 5) / 2 + 1.5 + pad;
      if (segDist2(x, z, e) < hw * hw) return true;
    }
    return false;
  }
  const taken = [];
  function farFromTaken(x, z, d) {
    for (const t of taken) if ((t.x - x) ** 2 + (t.z - z) ** 2 < d * d) return false;
    return true;
  }
  // nearest free spot next to a road, facing the road
  function snapRoadside(px, pz, clearR, minSep) {
    const order = edges.map((e) => [segDist2(px, pz, e), e]).sort((a, b) => a[0] - b[0]).slice(0, 8);
    for (const [, e] of order) {
      const a = nodes[e.a], b = nodes[e.b];
      const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
      const ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
      const t0 = ((px - a.x) * ux + (pz - a.z) * uz);
      const pref = ((px - a.x) * nx + (pz - a.z) * nz) >= 0 ? 1 : -1;
      const off = (e.w || 5) / 2 + 1.5 + clearR + 0.3;
      for (let k = 0; k <= 24; k++) {
        const s = (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 4;
        const t = t0 + s;
        if (t < 9 || t > L - 9) continue;
        for (const side of [pref, -pref]) {
          const x = a.x + ux * t + nx * side * off, z = a.z + uz * t + nz * side * off;
          if (water(x, z) || blocked(x, z, clearR) || onRoad(x, z, clearR - 0.2)) continue;
          if (!farFromTaken(x, z, minSep)) continue;
          return { x, z, heading: Math.atan2(-nx * side, -nz * side), ok: true };
        }
      }
    }
    return { x: px, z: pz, heading: 0, ok: false };
  }

  // ---------------- eatery stalls ----------------
  const places = [];
  const plastic = [0x1e63c8, 0xd32f2f, 0x1e63c8, 0x2e7d32];
  const vendorTpl = [7, 6, 8, 2, 0, 3];
  // VIEC code152 #1: one merged vertex-coloured mesh per eatery instead of
  // ~13 boxes/cylinders — same colours/positions, far fewer draw calls.
  const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const paint = (g, c) => {
    const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c);
    for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; }
    g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const pbox = (gs, c, sx, sy, sz, x, y, z) => gs.push(paint(new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z), c));
  const pcyl = (gs, c, r, h, x, y, z, seg) => gs.push(paint(new THREE.CylinderGeometry(r, r, h, seg).translate(x, y, z), c));
  function eateryGeo(d) {
    const gs = [], wood = 0x6b4a2f, steel = 0x8f959c;
    pbox(gs, d.color, 3.0, 0.08, 2.3, 0, 2.35, 0);                       // awning
    pbox(gs, d.color, 3.0, 0.32, 0.05, 0, 2.18, 1.15);
    for (const [sx, sz] of [[-1.4, 1.05], [1.4, 1.05], [-1.4, -1.05], [1.4, -1.05]])
      pcyl(gs, steel, 0.04, 2.35, sx, 1.17, sz, 6);                      // poles
    pbox(gs, wood, 1.4, 0.05, 0.7, 0.2, 0.45, 0.35);                     // low table
    for (let k = 0; k < 4; k++)
      pbox(gs, plastic[k], 0.3, 0.3, 0.3, -0.5 + k * 0.48, 0.15, k & 1 ? 0.95 : -0.25);
    if (d.pot) {
      pcyl(gs, steel, 0.275, 0.5, -1.0, 0.75, -0.5, 12);                 // pot
      pbox(gs, wood, 0.8, 0.5, 0.6, -1.0, 0.25, -0.5);
    } else pbox(gs, wood, 1.0, 0.8, 0.55, -0.9, 0.4, -0.6);              // counter
    return mergeGeometries(gs, false);
  }
  for (let i = 0; i < PLACES.length; i++) {
    const d = PLACES[i];
    const s = snapRoadside(d.at[0], d.at[1], 1.9, 12);
    taken.push(s);
    const g = new THREE.Group();
    g.position.set(s.x, city.groundY ? city.groundY(s.x, s.z) : 0, s.z);
    g.rotation.y = s.heading;           // local +z faces the road
    g.add(new THREE.Mesh(eateryGeo(d), vcMat));               // awning+poles+table+stools+pot/counter, 1 draw
    // sign board facing the road (front + back merged: one draw)
    const sign = makeLabel(512, 128);
    // code32 LOI: the signboard names the opening hours too — walking up to a
    // closed eatery must not be a surprise.
    drawLabel(sign, d.vi, d.hours ? 'mở cửa ' + fmtHours(d.hours) : null, '#9fd3a0', '#' + d.color.toString(16).padStart(6, '0'));
    const sfg = new THREE.PlaneGeometry(2.6, 0.65).translate(0, 2.75, 1.16);
    const sbg = new THREE.PlaneGeometry(2.6, 0.65).rotateY(Math.PI).translate(0, 2.75, 1.14);   // readable from behind
    g.add(new THREE.Mesh(mergeGeometries([sfg, sbg], false),
      new THREE.MeshBasicMaterial({ map: sign.tex, transparent: true })));
    // vendor (baked static pose: one draw call, no mixer)
    if (lib && lib.bake) {
      try {
        const vm = new THREE.Mesh(lib.bake(vendorTpl[i % vendorTpl.length], 'stand', i % 2 ? 1 : 0), lib.material);
        vm.position.set(-0.3, 0, -0.75);
        g.add(vm);
      } catch (e) { /* no vendor figure */ }
    }
    // floating label: name + open/closed line
    const lab = makeLabel(512, 160);
    lab.spr.scale.set(5.2, 1.62, 1);
    lab.spr.position.set(0, 4.1, 0);
    lab.spr.userData.noFade = true;              // the label budget below owns visibility
    g.add(lab.spr);
    root.add(g);
    places.push({ d, id: d.id, x: s.x, z: s.z, heading: s.heading, snapped: s.ok, g, lab, open: null,
      labOn: false, labKey: false, labSig: '', labWant: false });
  }
  // sellers of every street (life_street.js): the mesh is made the first time somebody
  // comes near, hidden outside their hours
  for (const q of streetSellers(roads, (x, z) => snapRoadside(x, z, 1.35, 14), (p) => taken.push(p)))
    places.push({ d: q.d, id: q.d.id, x: q.x, z: q.z, heading: q.heading, snapped: true, g: null, lab: null, open: null,
      labOn: false, labKey: false, labSig: '', labWant: false });
  const stallGeos = new Map(), signMats = new Map();
  function buildSeller(p) {
    const d = p.d, g = new THREE.Group();
    g.position.set(p.x, city.groundY ? city.groundY(p.x, p.z) : 0, p.z);
    g.rotation.y = p.heading;
    if (!stallGeos.has(d.type)) stallGeos.set(d.type, stallGeo(THREE, mergeGeometries, d.kind, d.color));
    const m = new THREE.Mesh(stallGeos.get(d.type), vcMat);
    m.castShadow = true; g.add(m);
    if (!signMats.has(d.type)) {
      const L = makeLabel(512, 128);
      drawLabel(L, d.sign.toUpperCase(), null, null, '#' + d.color.toString(16).padStart(6, '0'));
      signMats.set(d.type, new THREE.MeshBasicMaterial({ map: L.tex, transparent: true, side: THREE.DoubleSide }));
    }
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.33), signMats.get(d.type));
    sm.position.set(-0.55, 1.75, 0.45); g.add(sm);
    if (lib && lib.bake) {
      try {
        const n = p.id.length + Math.round(p.x);
        const vm = new THREE.Mesh(lib.bake(vendorTpl[Math.abs(n) % 3], 'stand', 1), lib.material);
        vm.position.set(-0.45, 0, -0.35); g.add(vm);
      } catch (e) { /* no figure */ }
    }
    p.lab = makeLabel(512, 160);
    p.lab.spr.scale.set(4.2, 1.05, 1); p.lab.spr.position.set(0, 3.5, 0);
    p.lab.spr.userData.noFade = true; p.lab.spr.visible = false;
    g.add(p.lab.spr); root.add(g); p.g = g;
  }
  // a seller comes and goes while nobody is looking closely
  const sellers = places.filter((p) => p.d.street);
  const there = (p) => !p.d.street || p.here !== false;
  // riders slip round the stalls (addons/softpole.js)
  if (city.polePts) for (const p of places) city.polePts.push({ x: p.x, z: p.z, r: p.d.street ? 0.8 : 1.2, dx: Math.sin(p.heading), dz: Math.cos(p.heading), off: () => !there(p) });
  const placeById = (id) => places.find((p) => p.id === id);
  const jobPlace = places.find((p) => p.d.job);

  // ---------------- CSGT checkpoints ----------------
  const checkpoints = [];
  for (const c of CHECKPOINTS) {
    const s = snapRoadside(c.at[0], c.at[1], 2.6, 20);
    taken.push(s);
    const g = new THREE.Group();
    g.position.set(s.x, 0, s.z);
    g.rotation.y = s.heading + Math.PI / 2;     // car parallel to the road
    const car = (window.__pcar ? window.__pcar() : buildCar(THREE, { color: 0xe8e8e8 }));   // code155: shared police pickup
    g.add(car);
    const mL = new THREE.MeshBasicMaterial({ color: 0xff2030 }), mR = new THREE.MeshBasicMaterial({ color: 0x2060ff });
    box(g, mL, 0.4, 0.12, 0.25, -0.25, 1.52, -0.4);
    box(g, mR, 0.4, 0.12, 0.25, 0.25, 1.52, -0.4);
    box(g, lam(0x1d2f6b), 1.66, 0.12, 2.2, 0, 0.66, 0).scale.y = 0.14;  // blue stripe
    if (lib && lib.bake) {
      try {
        const om = new THREE.Mesh(lib.bake(5, 'stand', 2, { shirt: 0xcfa23a, pants: 0xbd922f, shoes: 0x0e0e0e, hat: 0xf4f4f0 }), lib.material);
        om.position.set(1.6, 0, 0.4);
        om.rotation.y = -Math.PI / 2;
        g.add(om);
      } catch (e) { /* no officer */ }
    }
    const lab = makeLabel(512, 128);
    drawLabel(lab, 'CSGT · Kiểm tra nồng độ cồn', null, null, '#2060ff');
    lab.spr.scale.set(4.6, 1.15, 1);
    lab.spr.position.set(0, 2.9, 0);
    g.add(lab.spr);
    g.visible = false;
    root.add(g);
    checkpoints.push({ id: c.id, x: s.x, z: s.z, g, mL, mR, active: false });
  }

  // ---------------- VIEC code48 #5: nhà nghỉ (inns) ----------------
  // The only places you may sleep (phone.js enforces the 25 m rule). Snapped
  // like the eateries so the door faces a road; published as ctx.inns for
  // phone.js and drawn on the map layer below.
  // world-space AABB collider for a box at local (lx,lz) inside a roadside
  // group; snapRoadside headings are axis-aligned, so the AABB matches the shape
  function addColRect(s, lx, lz, sx, sz, h) {
    if (!city.colliders || !city.colliders.add) return;
    const c = Math.cos(s.heading), sn = Math.sin(s.heading);
    const wx = (x, z) => s.x + x * c + z * sn, wz = (x, z) => s.z - x * sn + z * c;
    const xs = [], zs = [];
    for (const dx of [-sx / 2, sx / 2]) for (const dz of [-sz / 2, sz / 2]) {
      xs.push(wx(lx + dx, lz + dz)); zs.push(wz(lx + dx, lz + dz));
    }
    try { city.colliders.add([Math.min.apply(null, xs), 0, Math.min.apply(null, zs)], [Math.max.apply(null, xs), h, Math.max.apply(null, zs)], h > 4 ? 'tòa nhà' : 'quầy hàng'); } catch (e) { /* no collider store */ }
  }
  const inns = [];
  // VIEC code96: vertical "NHÀ NGHỈ" sign canvas — MeshBasicMaterial ignores
  // scene light, so it glows at night; shared by all four inns
  function vsignTex() {
    const t = makeLabel(128, 512);
    const c = t.cv.getContext('2d');
    c.fillStyle = '#7a1f14'; c.fillRect(0, 0, 128, 512);
    c.strokeStyle = '#ffd166'; c.lineWidth = 8; c.strokeRect(6, 6, 116, 500);
    c.fillStyle = '#ffd166'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '800 62px system-ui, sans-serif';
    const txt = 'NHÀNGHỈ';
    for (let i = 0; i < txt.length; i++) c.fillText(txt[i], 64, 56 + i * 68);
    t.tex.needsUpdate = true;
    return t.tex;
  }
  // name plate above the door (same name as the map label — unchanged)
  function nameTex(vi) {
    const t = makeLabel(512, 96);
    const c = t.cv.getContext('2d');
    c.fillStyle = '#f3e9d2'; c.fillRect(0, 0, 512, 96);
    c.strokeStyle = '#7a1f14'; c.lineWidth = 6; c.strokeRect(3, 3, 506, 90);
    c.fillStyle = '#7a1f14'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '700 38px system-ui, sans-serif';
    c.fillText(vi, 256, 50);
    t.tex.needsUpdate = true;
    return t.tex;
  }
  for (const n of INNS) {
    if (n.id === 'ngha_phoco') {
      // VIEC code96 #1: no new block — dress the existing Old Quarter house at
      // x=513.9, facade plane z=-176.8 (faces the z=-184 street). Door, name
      // plate, vertical sign and wall lamps sit tight on that facade; the
      // sidewalk in front is clear and the house collider is reused as-is.
      const g = new THREE.Group();
      g.position.set(513.9, city.groundY ? city.groundY(513.9, -178.6) : 0, -176.8);
      const trim = lam(0x8c3b2e);
      box(g, lam(0x9fd4e8), 1.2, 2.1, 0.08, 0, 1.05, -0.06);     // glass door on the facade
      box(g, trim, 1.5, 0.12, 0.14, 0, 2.22, -0.08);             // door lintel
      const np = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.64),
        new THREE.MeshLambertMaterial({ map: nameTex(n.vi) }));
      np.position.set(0, 2.85, -0.05); np.rotation.y = Math.PI;  // name plate, faces -z
      g.add(np);
      box(g, trim, 1.15, 4.3, 0.12, 1.75, 5.6, -0.06);           // vertical sign board
      const vsm = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 4.2),
        new THREE.MeshBasicMaterial({ map: vsignTex() }));
      vsm.position.set(1.75, 5.6, -0.13); vsm.rotation.y = Math.PI;
      g.add(vsm);
      for (const lx of [-1.05, 1.05]) {                          // wall lamps, tight to facade
        box(g, lam(0x2b2b2b), 0.16, 0.3, 0.18, lx, 2.6, -0.1);
        box(g, new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), 0.1, 0.14, 0.1, lx, 2.42, -0.13);
      }
      const lab = makeLabel(512, 160);
      drawLabel(lab, n.vi, null, null, '#8fd16a');
      lab.spr.scale.set(4.8, 1.5, 1);
      lab.spr.position.set(0, 13.2, -0.4);
      g.add(lab.spr);
      root.add(g);
      // sleep point on the sidewalk in front of the door
      inns.push({ id: n.id, vi: n.vi, x: 513.9, z: -178.6, h: Math.PI, snapped: true });
      continue;
    }
    // VIEC code96 #2: substantial inn (3 storeys, yard, parking) set back behind
    // the sidewalk; lot centres and facings measured from the road ribbons so
    // nothing touches road or walkway except the flat entry path.
    // headings stay axis-aligned so the AABB collider matches the box exactly
    const lot = n.id === 'ngha_tayho' ? { x: -418, z: -60, nx: -1, nz: 0 }
      : n.id === 'ngha_gialam' ? { x: 265.0, z: 82.4, nx: -1, nz: 0 }
      : { x: 76.0, z: 233.5, nx: 0, nz: -1 };
    const s = { x: lot.x, z: lot.z, heading: Math.atan2(lot.nx, lot.nz), ok: true };
    taken.push(s);
    const g = new THREE.Group();
    g.position.set(s.x, city.groundY ? city.groundY(s.x, s.z) : 0, s.z);
    g.rotation.y = s.heading;           // local +z faces the road
    const wall = lam(0xe4cfa0), trim = lam(0x8c3b2e), brick = lam(0xa9603f);
    box(g, wall, 10.5, 10.2, 8, 0, 5.1, 0);                     // 3-storey shell
    box(g, trim, 11.1, 0.4, 8.6, 0, 10.35, 0);                  // parapet roof
    box(g, brick, 10.5, 1.1, 0.12, 0, 0.55, 4.02);              // ground brick band
    box(g, lam(0x9fd4e8), 1.8, 2.2, 0.08, 0, 1.1, 4.06);        // glass double door
    box(g, trim, 2.2, 0.14, 0.14, 0, 2.32, 4.06);               // door lintel
    box(g, trim, 3.0, 0.12, 1.2, 0, 2.62, 4.55);                // entry canopy
    for (const fy of [4.3, 7.5]) for (const wx of [-3.5, -1.2, 1.2, 3.5])
      box(g, winMat(0x7fb2d9), 1.1, 1.3, 0.08, wx, fy, 4.03);    // upper-floor windows
    for (const wz of [-2, 2]) for (const wx of [-5.26, 5.26])   // side windows
      box(g, winMat(0x7fb2d9), 0.08, 1.3, 1.1, wx, 4.3, wz);
    // Ho Tay: tree canopy covers the north end of the facade — sign goes south
    const sx = n.id === 'ngha_tayho' ? -3.9 : 3.9;
    box(g, trim, 1.15, 4.3, 0.12, sx, 6.4, 4.06);               // vertical sign board
    const vsm = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 4.2),
      new THREE.MeshBasicMaterial({ map: vsignTex() }));
    vsm.position.set(sx, 6.4, 4.13);
    g.add(vsm);
    const np = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.68),
      new THREE.MeshLambertMaterial({ map: nameTex(n.vi) }));
    np.position.set(0, 3.15, 4.12);
    g.add(np);
    box(g, brick, 2.4, 0.06, 2.4, 0, 0.03, 5.2);                // flat entry path
    box(g, lam(0x3f6b35), 1.0, 0.5, 1.0, -1.9, 0.25, 4.7);      // planters by the path
    box(g, lam(0x3f6b35), 1.0, 0.5, 1.0, 1.9, 0.25, 4.7);
    box(g, lam(0x55565a), 4.6, 0.05, 7, -7.9, 0.025, 0.5);      // parking pad, side yard
    const lab = makeLabel(512, 160);
    drawLabel(lab, n.vi, null, null, '#8fd16a');
    lab.spr.scale.set(4.8, 1.5, 1);
    lab.spr.position.set(0, 12.6, 0);
    g.add(lab.spr);
    root.add(g);
    addColRect(s, 0, 0, 10.5, 8, 10.2);
    // sleep point in front of the door, on the yard side
    inns.push({ id: n.id, vi: n.vi, x: s.x + 5.6 * lot.nx, z: s.z + 5.6 * lot.nz, h: s.heading, snapped: true });
  }
  ctx.inns = inns;

  // ---------------- VIEC code48 #4 + code51 #10: hospital (wake-up point) ----------------
  // A real hospital by the kerb: 3-storey cream building with blue windows,
  // entrance canopy, big readable "BỆNH VIỆN" sign, red cross, gate with
  // pillars, parked ambulance, benches and a guard on a brick yard. life.js
  // publishes the gate spot as ctx.hosp; 30_player.js wakes the player there.
  {
    let s = snapRoadside(LAYOUT.hosp.x, LAYOUT.hosp.z, 6.5, 25);
    if (!s.ok) s = snapRoadside(LAYOUT.hosp.x, LAYOUT.hosp.z, 4.0, 25);
    taken.push(s);
    const g = new THREE.Group();
    g.position.set(s.x, city.groundY ? city.groundY(s.x, s.z) : 0, s.z);
    g.rotation.y = s.heading;            // local +z faces the road; gate at z=0
    const cream = lam(0xf2ecdc), blue = lam(0x2f6bb0), trim = lam(0xd8d2c0);
    const brick = lam(0xa9603f), steel = lam(0x8f959c);
    // brick yard: gate (z=0) to building front (z=-6), plus a lip to the kerb
    box(g, brick, 11, 0.07, 7.0, 0, 0.035, -2.4);
    box(g, brick, 6, 0.06, 1.6, 0, 0.03, 2.2);
    // three-storey white/cream building behind the yard
    box(g, cream, 11, 9.6, 6, 0, 4.8, -9);
    box(g, trim, 11.6, 0.4, 6.6, 0, 9.75, -9);                  // roof band
    for (const fy of [2.0, 5.0, 8.0]) for (const fx of [-4.2, -1.4, 1.4, 4.2])  // blue windows
      box(g, winMat(0x2f6bb0), 1.7, 1.7, 0.08, fx, fy, -5.96);
    // entrance canopy over the glass doors
    box(g, blue, 4.6, 0.25, 2.2, 0, 3.3, -4.9);
    box(g, steel, 0.12, 3.2, 0.12, -2.1, 1.6, -4.0);
    box(g, steel, 0.12, 3.2, 0.12, 2.1, 1.6, -4.0);
    box(g, lam(0x9fd4e8), 2.2, 2.4, 0.1, 0, 1.2, -5.98);        // glass doors
    // red cross on the facade
    box(g, lam(0xd32f2f), 2.2, 0.7, 0.15, -3.4, 7.4, -5.92);
    box(g, lam(0xd32f2f), 0.7, 2.2, 0.15, -3.4, 7.4, -5.92);
    // BỆNH VIỆN sign — white board, red letters, readable from 40 m
    const hs = makeLabel(1024, 192);
    {
      const c = hs.cv.getContext('2d');
      c.fillStyle = '#f7f4ea'; c.fillRect(0, 0, 1024, 192);
      c.strokeStyle = '#d32f2f'; c.lineWidth = 10; c.strokeRect(5, 5, 1014, 182);
      c.fillStyle = '#d32f2f'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 128px system-ui, sans-serif';
      c.fillText('BỆNH VIỆN', 512, 100);
      hs.tex.needsUpdate = true;
    }
    box(g, lam(0xf7f4ea), 8.4, 1.7, 0.16, 0.8, 7.4, -5.86);     // sign board
    const hsm = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 1.55),
      new THREE.MeshBasicMaterial({ map: hs.tex, color: 0x9c9890 }));   // full white blooms unreadable at night
    hsm.position.set(0.8, 7.4, -5.76);
    g.add(hsm);
    // gate: two pillars + low brick wings, opening in the middle
    for (const px of [-3, 3]) {
      box(g, trim, 0.7, 2.6, 0.7, px, 1.3, 0);
      box(g, lam(0x9a9484), 0.95, 0.25, 0.95, px, 2.72, 0);
      box(g, brick, 2.2, 0.9, 0.4, px + (px < 0 ? -1.75 : 1.75), 0.45, 0);
    }
    // one parked ambulance in the yard, cab toward the gate
    {
      const amb = new THREE.Group();
      amb.position.set(3.2, 0, -3.6);
      const white = lam(0xf4f4f0), red = lam(0xd32f2f), dark = lam(0x22262b);
      box(amb, white, 2.2, 2.2, 4.6, 0, 1.5, 0);                // patient box
      box(amb, white, 2.2, 0.9, 1.2, 0, 0.85, 2.8);             // cab
      box(amb, dark, 2.0, 0.8, 0.1, 0, 1.75, 3.36);             // windscreen
      box(amb, red, 2.24, 0.35, 4.6, 0, 1.15, 0);               // red stripe
      for (const sx of [1.13, -1.13]) {                         // side red crosses
        box(amb, red, 0.14, 0.5, 0.16, sx, 2.0, -0.6);
        box(amb, red, 0.14, 0.16, 0.5, sx, 2.0, -0.6);
      }
      for (const [wx, wz] of [[-1.0, 1.6], [1.0, 1.6], [-1.0, -1.6], [1.0, -1.6]]) {
        const w = new THREE.Mesh(gCyl, dark); w.scale.set(0.7, 0.3, 0.7);
        w.rotation.z = Math.PI / 2; w.position.set(wx, 0.35, wz); amb.add(w);
      }
      g.add(amb);
    }
    // two benches inside the yard + a security guard by the gate
    for (const bx of [-1.6, 1.6]) {
      box(g, lam(0x6b4a2f), 1.5, 0.08, 0.5, bx, 0.45, -1.4);
      box(g, lam(0x6b4a2f), 1.5, 0.45, 0.08, bx, 0.68, -1.18);
    }
    if (lib && lib.bake) {
      try {
        const gm = new THREE.Mesh(lib.bake(5, 'stand', 3, { shirt: 0x2b3a55, pants: 0x1d2433, shoes: 0x0e0e0e, hat: 0xf4f4f0 }), lib.material);
        gm.position.set(-1.8, 0, 0.6);
        g.add(gm);
      } catch (e) { /* no guard figure */ }
    }
    root.add(g);
    addColRect(s, 0, -9, 11, 6, 9.8);                            // building
    addColRect(s, 3.2, -3.1, 2.3, 5.8, 2.6);                     // ambulance
    ctx.hosp = { x: s.x, z: s.z, h: s.heading };                 // wake spot: before the gate
  }

  // ---------------- persistent state ----------------
  const S = {
    buffs: { coffee: 0, bunCha: 0, tipsy: 0, cups: 0 },
    stats: { meals: 0, served: 0, earned: 0, tips: 0, bestDay: 0, dogs: 0, escaped: 0, breath: 0 },
    today: { served: 0, earned: 0, tips: 0, lost: 0 },
    fed: null,   // belly fullness (hunger level) survives a reload
  };
  try {
    const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (o && typeof o === 'object') {
      for (const k of ['buffs', 'stats', 'today'])
        if (o[k]) for (const kk of Object.keys(S[k])) if (typeof o[k][kk] === 'number' && isFinite(o[k][kk])) S[k][kk] = o[k][kk];
      if (typeof o.fed === 'number' && isFinite(o.fed)) S.fed = o.fed;
    }
  } catch (e) { /* fresh */ }
  let dirty = false, saveT = 0;
  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* private mode */ }
    dirty = false;
  }
  window.addEventListener('visibilitychange', () => { if (ctx.state.started) save(); });

  const ps = () => ctx.player && ctx.player.state;
  const clockH = () => (6 + ctx.state.dayT * 24) % 24;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  // Phây social feed (radio-phone addon): optional, guarded
  function feedPost(lines, vars, tag) {
    if (!(ctx.feed && ctx.feed.post)) return;
    const l = lines[Math.floor(Math.random() * lines.length)];
    const f = (s) => s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    ctx.feed.post(f(l[0]), f(l[1]), tag);
  }
  const FEED_DOG = [
    ['Cứu được chú chó khỏi tay bọn trộm ở phố cổ! Cả xóm góp tiền mua xương tặng anh hùng 🐕🦴', 'Dog rescued from thieves in the Old Quarter! The whole street is buying the hero a bone 🐕🦴'],
    ['Vàng ơi con về rồi! Cảm ơn người lạ đã tông đổ xe trộm chó 😭❤️', 'Goldie is home! Thank you, stranger, for knocking the dog thieves over 😭❤️'],
    ['Trộm chó gặp đúng người không nên gặp. Phố cổ hôm nay có siêu anh hùng 🦸', 'The dog thieves met the wrong person. The Old Quarter has a superhero today 🦸'],
  ];
  const FEED_DOG_LOST = [
    ['Bọn trộm chó chạy mất rồi, ai thấy xe máy chở lồng chó thì báo giúp em với 😢', 'The dog thieves got away — if you see a scooter with a dog cage, please tell me 😢'],
    ['Đuổi hụt trộm chó… Mai tôi mua khóa cổng loại xịn 🔒', 'Missed the dog thieves… buying a proper gate lock tomorrow 🔒'],
  ];
  const FEED_BREATH = [
    ['CSGT vừa mời một bạn thổi nồng độ cồn. Thổi xong máy kêu như còi xe cứu thương 🍺🚨', 'Traffic police just made someone blow into the breathalyzer. The machine screamed like an ambulance 🍺🚨'],
    ['"Em chỉ uống có một cốc bia hơi thôi anh ạ" — câu nói kinh điển của đêm nay 🍻', '"I only had one glass of draft beer, officer" — classic line of the night 🍻'],
    ['Đã uống rượu bia thì không lái xe nhé cả nhà. Có người vừa học bài học đắt giá 💸', 'Don\'t drink and ride, folks. Someone just learned an expensive lesson 💸'],
  ];
  const FEED_BANHMI = [
    ['Kỷ lục bán bánh mì: {money} trong một ngày! Chủ quán Hàng Cá đang tính tăng lương 🥖', 'Banh mi record: {money} in a day! The Hang Ca shop is thinking about a raise 🥖'],
    ['Có bạn bán được {money} tiền bánh mì hôm nay, nhanh hơn cả máy nướng bánh 🔥🥖', 'Someone sold {money} of banh mi today — faster than the oven 🔥🥖'],
  ];
  function newBestDay(earned) {
    if (earned > S.stats.bestDay) {
      if (earned > 0) feedPost(FEED_BANHMI, { money: fmtVND(earned) }, 'banhmi');
      S.stats.bestDay = earned;
    }
  }
  const playerPos = () => {
    const p = ps();
    if (!p) return { x: 0, z: 0 };
    if (!p.onFoot && p.vehicle) return { x: p.vehicle.state.x, z: p.vehicle.state.z };
    return { x: p.x, z: p.z };
  };

  // ---------------- HUD bits (buff icons, job / thief panel) ----------------
  const ui = { tl: null, buffRow: null, job: null, ok: false };
  function mountUI() {
    if (ui.ok) return;
    const tl = document.querySelector('#sh-root .sh-tl');
    if (!tl) return;
    ui.tl = tl;
    ui.buffRow = document.createElement('div');
    ui.buffRow.className = 'sh-panel';
    ui.buffRow.id = 'life-buffs';
    ui.buffRow.style.cssText = 'display:none;padding:4px 9px;font:800 12px system-ui;color:#fff;gap:8px;align-items:center';
    tl.appendChild(ui.buffRow);
    ui.job = document.createElement('div');
    ui.job.className = 'sh-panel';
    ui.job.id = 'life-job';
    ui.job.style.cssText = 'display:none;padding:5px 10px;font:700 12px system-ui;color:#ffe9a8;max-width:260px;line-height:1.35';
    tl.appendChild(ui.job);
    const mw = document.getElementById('sh-mapwrap');
    if (mw) {
    }
    const card = document.getElementById('sh-bigcard');
    if (card) {
      card.style.position = 'relative';
    }
    ui.ok = true;
  }
  let buffHTML = '', jobHTML = '';
  function refreshUI() {
    if (!ui.ok) mountUI();
    if (!ui.ok) return;
    let h = '';
    for (const k of ['coffee', 'bunCha', 'tipsy']) {
      const t = S.buffs[k];
      if (t > 0) h += '<span title="' + BUFFS[k].en + '" style="color:' + BUFFS[k].color + '">' +
        BUFFS[k].icon + ' ' + Math.ceil(t) + 's</span> ';
    }
    if (h !== buffHTML) {
      buffHTML = h;
      ui.buffRow.innerHTML = h;
      ui.buffRow.style.display = h ? 'flex' : 'none';
    }
    let j = '';
    if (job.on) {
      j += '<b>BÁN BÁNH MÌ</b> · còn ' + job.stock + ' ổ · khách chờ ' + job.custs.length +
        '<br><span style="opacity:.8">Hôm nay ' + fmtVND(S.today.earned) + ' (bo ' + fmtVND(S.today.tips) + ') · ' +
        S.today.served + ' ổ</span>';
      if (job.stock <= 0) j += '<br><span style="color:#ff9d5c">Hết bánh — về quầy Bánh mì 25 lấy thêm</span>';
    }
    if (thief.on) {
      const pp = playerPos();
      const dist = Math.hypot(thief.x - pp.x, thief.z - pp.z);
      j += (j ? '<br>' : '') + '<span style="color:#ff6b6b"><b>TRỘM CHÓ</b> · ' + Math.round(dist) + ' m · ' +
        Math.max(0, Math.ceil(thief.timeLeft)) + 's</span>';
    }
    if (j !== jobHTML) {
      jobHTML = j;
      ui.job.innerHTML = j;
      ui.job.style.display = j ? 'block' : 'none';
    }
  }

  // hint line for "near a place" used to live here (#life-hint); it now comes
  // from the central nearby.js manager (#nb-hint)

  // ---------------- food menu (reuses the HUD shop panel) ----------------
  let menuPlace = null, shopTitleEl = null, shopTitleOrig = null;
  function nearestPlace(r) {
    const pp = playerPos();
    let best = null, bd = r * r;
    for (const p of places) {
      if (!there(p)) continue;
      const d = (p.x - pp.x) ** 2 + (p.z - pp.z) ** 2;
      if (d <= bd) { bd = d; best = p; }
    }
    return best;
  }
  // tác dụng món ăn — tiếng Việt, hiện ngay cạnh tên + giá trong thực đơn
  function itemLabel(it) {
    let fx = '+' + it.hp + ' no · +' + it.hp + ' máu';   // eating fills the belly bar too
    if (it.st) fx += ' · +' + it.st + ' thể lực';
    if (it.buff === 'coffee') fx += ' · chạy nhanh 90 giây';
    if (it.buff === 'bunCha') fx += ' · bớt mất máu 40% trong 120 giây';
    if (it.buff === 'tipsy') fx += ' · ngà ngà say';
    return fx;
  }
  function openMenu(p) {
    if (!ctx.hud || !ctx.hud.shopOpen) return false;
    const items = p.d.items.map((it) => ({ id: it.id, vi: it.vi + ' (' + itemLabel(it) + ')', en: it.en, cost: it.cost, _it: it }));
    ctx.hud.shopOpen(items, (it) => buy(p, it._it));
    const shop = document.getElementById('sh-shop');
    if (shop && shop.firstChild) {
      shopTitleEl = shop.firstChild;
      if (shopTitleOrig === null) shopTitleOrig = shopTitleEl.textContent;
      shopTitleEl.textContent = ctx.hud.lang === 'en' ? p.d.en + ' · open ' + fmtHours(p.d.hours)
        : p.d.vi + ' · ' + (p.d.addr === p.d.vi ? '' : p.d.addr + ' · ') + 'mở ' + fmtHours(p.d.hours);
    }
    menuPlace = p;
    return true;
  }
  // hàng rong (xe bánh mì / quang gánh đứng yên): B mở được thực đơn ăn vặt
  let menuVendor = null;
  function nearestVendor(r) {
    const pp = playerPos();
    const vs = ctx.traffic && ctx.traffic.vendors;
    if (!vs) return null;
    let best = null, bd = r * r;
    for (const v of vs) {
      const d = (v.x - pp.x) ** 2 + (v.z - pp.z) ** 2;
      if (d <= bd) { bd = d; best = v; }
    }
    return best;
  }
  function openVendorMenu(v) {
    if (!ctx.hud || !ctx.hud.shopOpen) return false;
    const items = VENDOR_SNACKS.map((it) => ({ id: it.id, vi: it.vi + ' (' + itemLabel(it) + ')', en: it.en, cost: it.cost, _it: it }));
    ctx.hud.shopOpen(items, (it) => buyVendor(it._it));
    const shop = document.getElementById('sh-shop');
    if (shop && shop.firstChild) {
      shopTitleEl = shop.firstChild;
      if (shopTitleOrig === null) shopTitleOrig = shopTitleEl.textContent;
      shopTitleEl.textContent = ctx.hud.lang === 'en' ? 'Street vendor' : 'Hàng rong · ăn vặt vỉa hè';
    }
    menuVendor = v;
    return true;
  }
  function closeMenu() {
    if ((menuPlace || menuVendor) && ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) ctx.hud.shopClose();
    restoreTitle();
  }
  function restoreTitle() {
    if (shopTitleEl && shopTitleOrig !== null) shopTitleEl.textContent = shopTitleOrig;
    menuPlace = null;
    menuVendor = null;
  }
  // tiếng nhai/uống ngắn — dùng lại âm thanh có sẵn, không nạp file mới
  function eatSound() {
    if (ctx.audio && ctx.audio.impact) ctx.audio.impact('prop', 1.2);
  }
  // VIEC 2026-12-28 (lỗi 20): the hidden stMax ceiling is REMOVED everywhere —
  // food/drink adds stamina directly, clamped at 100 only. setStMax() deleted.
  // applyFood(item) -> 'ok' | 'money' | 'dead'
  function applyFood(it) {
    const st = ps();
    if (!st || st.dead) return 'dead';
    // VIEC code73 #4: hp + belly + stamina ALL full -> no sale, no charge.
    // Items with their own effect (beer/coffee/bun cha buffs, cool tea/chè/kem)
    // are exempt — they still do their thing when full.
    if (!(it.buff || it.cool) && (st.health || 0) >= 99.5 && (st.fed || 0) >= 99.5 && (st.stamina || 0) >= 99.5) {
      toast('No căng rồi, ăn nữa là lăn về nhà đấy.', 'Too full — one more bite and you will have to roll home.', '#ffb35c');
      return 'ok';
    }
    if ((st.money || 0) < it.cost) { toast('Không đủ tiền!', 'Not enough money for ' + it.en, '#ff5544'); return 'money'; }
    st.money -= it.cost;
    const hp0 = st.health || 0, st0 = typeof st.stamina === 'number' ? st.stamina : 0;
    const fed0 = typeof st.fed === 'number' ? st.fed : (st.health || 0);
    st.health = Math.min(100, hp0 + it.hp);
    st.fed = Math.min(100, fed0 + it.hp);
    S.fed = st.fed; dirty = true;                   // VIEC lỗi 12: sync NOW — hunger() is parked while the menu is open
    fullT = FULL_FOR;
    lastHp = st.health;
    if (it.st && typeof st.stamina === 'number') {
      st.stamina = Math.min(100, st.stamina + it.st);
      if (st.stamina >= 30) st.staminaLock = false;
    }
    S.stats.meals++;
    // VIEC 2026-12-28 (lỗi 12): the toast quotes the numbers ACTUALLY gained on
    // the three bars — "+X no, +Y thể lực" per the new rule (máu only when it moved)
    let vi = (it.cool ? 'Mát quá! ' : 'Ngon quá! ') + it.vi + ': +' + Math.round(st.fed - fed0) + ' no, +'
      + Math.round((typeof st.stamina === 'number' ? st.stamina - st0 : 0)) + ' thể lực'
      + (st.health > hp0 ? ', +' + Math.round(st.health - hp0) + ' máu' : ''), en = 'Delicious! ' + it.en;
    if (it.buff === 'coffee') { S.buffs.coffee = TUNE.coffeeDur; vi += ' · tỉnh như sáo!'; }
    if (it.buff === 'bunCha') { S.buffs.bunCha = TUNE.bunChaDur; vi += ' · no căng bụng'; }
    if (it.buff === 'tipsy') {
      S.buffs.tipsy = Math.min(TUNE.tipsyMax, S.buffs.tipsy + TUNE.tipsyPerCup);
      S.buffs.cups = Math.min(6, S.buffs.cups + 1);
      vi = 'Dzô! Cốc thứ ' + S.buffs.cups + ' — đừng lái xe khi say!';
      en = 'Cheers! Glass #' + S.buffs.cups + ' — don\'t ride drunk (police breath tests)';
    }
    toast(vi, en, '#8f8');
    eatSound();
    dirty = true;
    return 'ok';
  }
  // buy(place, item) -> 'ok' | 'closed' | 'money' | 'dead'
  function buy(p, it) {
    if (!inHours(p.d.hours, clockH())) {
      toast(p.d.vi + ' đã đóng cửa', 'Closed — opens ' + fmtHours(p.d.hours), '#ff9d5c');
      closeMenu();
      return 'closed';
    }
    return applyFood(it);
  }
  function buyVendor(it) { return applyFood(it); }
  // hospService() — VIEC code51 #10: B at the hospital gate, 50.000₫ full check-up
  const HOSP_FEE = 50000;
  function hospService() {
    const st = ps(), h = ctx.hosp;
    if (!st || st.dead || !h) return false;
    const pp = playerPos();
    if (Math.hypot(pp.x - h.x, pp.z - h.z) > 8) return false;
    if ((st.health || 0) >= 99.5) {
      toast('Khoẻ thế này thì về đi, nhường chỗ cho người khác.', 'You\'re healthy — let someone else have the bed.', '#9ad0ff');
      return true;
    }
    if ((st.money || 0) < HOSP_FEE) {
      toast('Không đủ tiền khám (' + fmtVND(HOSP_FEE) + ').', 'Not enough for the check-up (' + fmtVND(HOSP_FEE) + ').', '#ff5544');
      return true;
    }
    st.money -= HOSP_FEE;
    st.health = 100; st._prevHp = 100; st.lastHurtT = 0;
    st.stamina = 100;                              // VIEC 2026-12-28: stMax gone — full refill, cap 100
    toast('Truyền nước xong khoẻ re! Máu 100, tiền vào "khám" ' + fmtVND(HOSP_FEE) + '.', 'IV drip done — full health, ' + fmtVND(HOSP_FEE) + ' paid.', '#8f8');
    return true;
  }

  // ---------------- buffs ----------------
  let lastHp = null, swayT = 0, breathCd = 0, wasDead = false;
  // Hunger: st.fed sinks with time, food lifts it. VIEC 2026-12-28: it can reach
  // 0, but 0 no longer costs HP — only stamina (slowly sinks, 30_player.js).
  let fullT = 0, hungerSaid = 100, fedInit = false;
  // hunger holds still while a dialog / cutscene / table / map / phone / shop is
  // open, or the game is paused or asleep (pause already freezes step())
  let dlgEls = null;
  function domShown(el) { return !!el && el.style.display !== '' && el.style.display !== 'none'; }
  function menusOpen() {
    if (ctx.state.paused) return true;
    if (ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) return true;
    if (ctx.hud && ctx.hud.bigMapOpen) return true;
    if (ctx.mmenu && ctx.mmenu.isOpen) return true;
    const ph = (ctx.addons || []).find((a) => a && a.id === 'phone');
    if (ph && (ph.isOpen || ph.sleeping)) return true;
    // VIEC code51: story dialog + cutscene (intro) freeze the belly too.
    // Phase check is the reliable signal — st-intro stays 'flex' while it fades out.
    try {
      const sph = ctx.story.debug.info().phase;
      if (sph === 'intro' || sph === 'talk') return true;
    } catch (e) { /* story not ready — fall through */ }
    if (!dlgEls) dlgEls = ['st-dlg'].map((id) => document.getElementById(id));
    for (const el of dlgEls) if (domShown(el)) return true;
    return false;
  }
  // mid-mission the belly floors at 5 so you can never faint mid-mission; a newbie
  // (ch1m1 not done yet) keeps a 40 floor so early hunger is never a wipe-out
  let newbieT = 0, newbie = true;
  function refreshNewbie(h) {
    newbieT -= h;
    if (newbieT > 0) return;
    newbieT = 2;
    try { newbie = ctx.story.debug.info().done.indexOf('ch1m1') < 0; } catch (e) { /* keep last */ }
  }
  // VIEC code51 #5: the giver pre-warns when you accept a mission on an empty
  // belly (still accepts). story.js is not mine to edit, so life.js watches
  // story.debug.info().cur and says the line itself the moment it changes.
  let missionCur = null, missionInit = false;
  function giverWarn(st) {
    let cur = null;
    try { cur = ctx.story.debug.info().cur || null; } catch (e) { return; }
    if (!missionInit) { missionInit = true; missionCur = cur; return; }
    if (cur === missionCur) return;
    missionCur = cur;
    if (cur && st.fed < FED_WEAK)
      toast('Ăn gì đi đã, mặt xanh như tàu lá kia kìa.', 'Eat something first — you look pale as grass!', '#ffb35c');
  }
  function hunger(st, h) {
    if (st.dead || !(st.health > 0)) return;
    if (menusOpen()) return;
    if (!fedInit) {                                   // first tick: restore the saved hunger level
      fedInit = true;
      // VIEC 2026-12-28: old saves load as-is — hunger never touches HP anymore,
      // so a low fed on load can no longer faint anyone
      if (typeof S.fed === 'number' && isFinite(S.fed)) st.fed = Math.max(HUNGER_MIN, Math.min(100, S.fed));
      else st.fed = st.health;
    }
    refreshNewbie(h);
    const inMission = !!(ctx.story.isActive() || (ctx.missions && ctx.missions.active));
    const floor = newbie ? 40 : (inMission ? FED_MISSION : HUNGER_MIN);
    if (st.fed > 0 && fullT > 0) fullT -= h;
    else st.fed = Math.max(floor, st.fed - HUNGER_RATE * h);   // VIEC code51: sinks to 0
    if (st.fed < floor) st.fed = floor;
    // VIEC 2026-12-28 (lỗi 16): the old "fed 0 drains HP 100→0" line is REMOVED —
    // MÁU only drops from hits/falls/water. At fed 0 stamina slowly sinks instead
    // (30_player.js), and ANY food stops both.
    giverWarn(st);
    if (Math.abs((S.fed === null ? 101 : S.fed) - st.fed) >= 1) { S.fed = st.fed; dirty = true; }
    if (st.fed > hungerSaid + 5) hungerSaid = 100;
    for (const [lv, vi, en] of HUNGER_SAY) {
      if (st.fed <= lv && hungerSaid > lv) { hungerSaid = lv; toast(vi, en, lv <= 0 ? '#ff5544' : '#ffb35c'); break; }
    }
  }
  function applyBuffs(h) {
    const st = ps();
    if (!st) return;
    if (st.dead && !wasDead) {          // death sobers you up and empties the belly
      S.buffs.coffee = S.buffs.bunCha = S.buffs.tipsy = 0; S.buffs.cups = 0; dirty = true;
    }
    wasDead = !!st.dead;
    // bún chả: refund part of every HP loss this step (all systems ran already)
    if (lastHp !== null && S.buffs.bunCha > 0 && !st.dead && st.health < lastHp && st.health > 0)
      st.health = Math.min(100, st.health + (lastHp - st.health) * TUNE.bunChaCut);
    hunger(st, h);
    lastHp = st.health;
    for (const k of ['coffee', 'bunCha', 'tipsy']) {
      if (S.buffs[k] > 0) {
        S.buffs[k] = Math.max(0, S.buffs[k] - h);
        if (S.buffs[k] === 0) {
          dirty = true;
          if (k === 'tipsy') { S.buffs.cups = 0; toast('Đã tỉnh rượu', 'Sober again', '#9ad0ff'); }
          if (k === 'coffee') toast('Hết tác dụng cà phê', 'Caffeine wore off', '#9ad0ff');
          if (k === 'bunCha') toast('Đói bụng rồi', 'The bun cha boost has worn off', '#9ad0ff');
        }
      }
    }
    // egg coffee: TUN is shared by reference with the player module
    TUN.run = S.buffs.coffee > 0 ? BASE_RUN * TUNE.coffeeRun : BASE_RUN;
    TUN.walk = S.buffs.coffee > 0 ? BASE_WALK * TUNE.coffeeWalk : BASE_WALK;
    // tipsy riding: gentle steering wobble + CSGT breath test. Beer from the beer
    // corner (biahoi.js) counts here as well, and the fine is the same one.
    if (breathCd > 0) breathCd -= h;
    if (!st.onFoot && st.vehicle && !st.dead) {
      const vs = st.vehicle.state;
      const lvl = tipsyLevel();
      if (lvl > 0 && Math.abs(vs.speed || 0) > 2) vs.heading += Math.sin(swayT * 1.7) * 0.18 * lvl * h;
      if (breathCd <= 0 && !st.vehicle.onWater) {
        const bia = (ctx.addons || []).find((a) => a && a.id === 'biahoi');
        if (S.buffs.tipsy > 0 || (bia && bia.drunk >= 0.5)) {
          const post = checkpoints.find((c) => c.active && (c.x - vs.x) ** 2 + (c.z - vs.z) ** 2 < TUNE.postR ** 2);
          if (post && bia && bia.stopDrunk({ x: post.x, z: post.z, heading: post.g.rotation.y, cool: 0,
            park: [post.x + Math.sin(post.g.rotation.y) * 6, post.z + Math.cos(post.g.rotation.y) * 6] })) {
            breathCd = TUNE.breathCd; S.stats.breath++; dirty = true;
            feedPost(FEED_BREATH, {}, 'breathtest');
          } else if (!post && Math.abs(vs.speed || 0) > 3 && chaserNear(vs.x, vs.z, TUNE.breathR)) {
            breathCd = TUNE.breathCd; S.stats.breath++; dirty = true;
            if (ctx.police && ctx.police.addHeat) ctx.police.addHeat(TUNE.breathHeat, { witnessed: true });   // the officer behind him saw it
            if (ctx.audio && ctx.audio.horn) ctx.audio.horn('police');
            toast('Công an đuổi sau thấy bạn say mà vẫn lái: thêm một lỗi!', 'The police behind you saw you riding drunk: one more offence!', '#ff4d6d');
            feedPost(FEED_BREATH, {}, 'breathtest');
          }
        }
      }
    }
  }
  function tipsyLevel() {
    const t = S.buffs.tipsy;
    if (t <= 0) return 0;
    return Math.min(1, S.buffs.cups / 3) * Math.min(1, t / 20);
  }
  function chaserNear(x, z, r) {
    const r2 = r * r;
    const ch = ctx.police && ctx.police._chasers;
    if (ch) for (const c of ch) if (c.mode !== 'out' && (c.x - x) ** 2 + (c.z - z) ** 2 < r2) return true;
    return false;
  }

  // ---------------- street job: Bán bánh mì ----------------
  const job = { on: false, stock: 0, custs: [], spawnT: 0, cart: null };
  const custPool = [];
  function buildCart() {
    const g = new THREE.Group();
    const wood = lam(0x8d6e63), glass = new THREE.MeshLambertMaterial({ color: 0xcfe8f0, transparent: true, opacity: 0.5 });
    const foot = new THREE.Group(), boxG = new THREE.Group();
    // push cart (on foot)
    box(foot, wood, 0.8, 0.5, 1.1, 0, 0.75, 0);
    box(foot, glass, 0.78, 0.4, 1.0, 0, 1.2, 0);
    box(foot, lam(0xffca28), 0.82, 0.1, 1.12, 0, 1.45, 0);
    for (const sz of [-0.4, 0.4]) {
      const w = new THREE.Mesh(gCyl, lam(0x222222)); w.scale.set(0.36, 0.08, 0.36);
      w.rotation.z = Math.PI / 2; w.position.set(0.42, 0.2, sz); foot.add(w);
      const w2 = w.clone(); w2.position.x = -0.42; foot.add(w2);
    }
    box(foot, lam(0x444444), 0.6, 0.04, 0.04, 0, 1.0, -0.62);
    // delivery box (riding)
    box(boxG, lam(0xef6c00), 0.5, 0.42, 0.45, 0, 0, 0);
    box(boxG, lam(0xffe082), 0.52, 0.1, 0.47, 0, 0.12, 0);
    g.add(foot, boxG);
    g.userData = { foot, boxG };
    root.add(g);
    return g;
  }
  function startJob() {
    if (!job.cart) job.cart = buildCart();
    job.on = true; job.stock = TUNE.jobStock; job.spawnT = 2;
    job.cart.visible = true;
    toast('BẮT ĐẦU BÁN BÁNH MÌ — đi tìm khách đang vẫy tay (🥖 trên bản đồ)',
      'Banh mi job started — find waving customers (yellow dots), stop next to them', '#ffd54a');
    dirty = true;
  }
  function daySummary(reason) {
    const t = S.today;
    if (t.served > 0 || t.lost > 0) {
      toast('TỔNG KẾT NGÀY: ' + t.served + ' cái · ' + fmtVND(t.earned) + ' (khách bo ' + fmtVND(t.tips) + ')' +
        (t.lost ? ' · ' + t.lost + ' khách bỏ đi' : ''),
      'Day summary' + (reason ? ' (' + reason + ')' : '') + ': ' + t.served + ' sold, ' + fmtVND(t.earned) +
        ' incl. tips ' + fmtVND(t.tips), '#ffd54a');
      newBestDay(t.earned);
    }
  }
  function stopJob() {
    job.on = false;
    for (const c of job.custs) releaseCust(c);
    job.custs.length = 0;
    if (job.cart) job.cart.visible = false;
    daySummary('dừng / stopped');
    dirty = true;
  }
  function newCustVisual() {
    const g = new THREE.Group();
    let ch = null;
    if (lib) {
      try {
        ch = lib.spawn((Math.random() * 9) | 0, { pose: 'stand', hat: Math.random() < 0.5 ? 1 : 0 });
        g.add(ch.group);
      } catch (e) { ch = null; }
    }
    if (!ch) {
      box(g, lam(0x2980b9), 0.4, 0.7, 0.25, 0, 1.05, 0);
      box(g, lam(0x34495e), 0.35, 0.7, 0.22, 0, 0.35, 0);
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), lam(0xe8b48c)); hd.position.y = 1.55; g.add(hd);
    }
    const arm = ch ? { ua: ch.group.getObjectByName('UpperArmR'), la: ch.group.getObjectByName('LowerArmR') } : null;
    let fallbackArm = null;
    if (!ch) fallbackArm = box(g, lam(0xe8b48c), 0.09, 0.55, 0.09, 0.28, 1.6, 0);
    const lab = makeLabel(384, 112);
    lab.spr.scale.set(2.9, 0.85, 1);
    lab.spr.position.set(0, 2.35, 0);
    g.add(lab.spr);
    root.add(g);
    return { g, ch, arm, fallbackArm, lab };
  }
  function getCust() {
    const v = custPool.pop() || newCustVisual();
    v.g.visible = true;
    return v;
  }
  function releaseCust(c) { c.v.g.visible = false; custPool.push(c.v); }
  function spawnCustomer(nearX, nearZ, rMin, rMax) {
    const pool = edges.filter((e) => segDist2(nearX, nearZ, e) < rMax * rMax);
    if (!pool.length) return null;
    for (let tries = 0; tries < 60; tries++) {
      const e = pool[(Math.random() * pool.length) | 0];
      const a = nodes[e.a], b = nodes[e.b];
      const t = 0.1 + Math.random() * 0.8;
      const cx = a.x + (b.x - a.x) * t, cz = a.z + (b.z - a.z) * t;
      const d = Math.hypot(cx - nearX, cz - nearZ);
      if (d < rMin || d > rMax) continue;
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L, side = Math.random() < 0.5 ? -1 : 1;
      const off = (e.w || 5) / 2 + 1.2;
      const x = cx + nx * side * off, z = cz + nz * side * off;
      if (water(x, z) || blocked(x, z, 0.5)) continue;
      const v = getCust();
      const line = CUSTOMER_LINES[(Math.random() * CUSTOMER_LINES.length) | 0];
      drawLabel(v.lab, '🥖 ' + line[0], null, null, '#ffd54a');
      v.g.position.set(x, city.groundY ? city.groundY(x, z) : 0, z);
      const c = { x, z, wait: 0, v, line };
      job.custs.push(c);
      return c;
    }
    return null;
  }
  function updateJob(h) {
    const st = ps();
    if (!job.on || !st) return;
    const pp = playerPos();
    // restock at the stall
    if (jobPlace && job.stock < TUNE.jobStock && (jobPlace.x - pp.x) ** 2 + (jobPlace.z - pp.z) ** 2 < 64) {
      job.stock = TUNE.jobStock;
      toast('Đã lấy thêm ' + TUNE.jobStock + ' cái bánh mì', 'Restocked banh mi', '#8f8');
    }
    // spawn waving customers
    job.spawnT -= h;
    if (job.stock > job.custs.length && job.custs.length < TUNE.jobMaxCust && job.spawnT <= 0) {
      job.spawnT = 4 + Math.random() * 5;
      spawnCustomer(pp.x, pp.z, 25, 110);
    }
    const spd = st.onFoot ? (st.speed || 0) : Math.abs(st.vehicle ? st.vehicle.state.speed || 0 : 0);
    for (let i = job.custs.length - 1; i >= 0; i--) {
      const c = job.custs[i];
      c.wait += h;
      const d2 = (c.x - pp.x) ** 2 + (c.z - pp.z) ** 2;
      if (!st.dead && job.stock > 0 && d2 < TUNE.jobServeR * TUNE.jobServeR && spd < TUNE.jobServeSpeed) {
        const tip = c.wait < 15 ? 15000 : c.wait < 30 ? 8000 : c.wait < 45 ? 3000 : 0;
        const earn = TUNE.jobPrice + tip;
        st.money = (st.money || 0) + earn;
        job.stock--;
        S.today.served++; S.today.earned += earn; S.today.tips += tip;
        S.stats.served++; S.stats.earned += earn; S.stats.tips += tip;
        toast('Bán được 1 cái, thu ' + fmtVND(earn) + (tip ? ' (bo ' + fmtVND(tip) + ' — giao nhanh!)' : ''),
          'Sold one banh mi' + (tip ? ', fast-service tip ' + fmtVND(tip) : ''), '#8f8');
        if (ctx.audio && ctx.audio.bell) ctx.audio.bell();
        releaseCust(c); job.custs.splice(i, 1);
        dirty = true;
        continue;
      }
      if (c.wait > TUNE.jobPatience || d2 > 400 * 400) {
        S.today.lost++;
        toast('Khách chờ lâu quá nên bỏ đi', 'A customer gave up waiting', '#ff9d5c');
        releaseCust(c); job.custs.splice(i, 1);
        dirty = true;
      }
    }
  }

  // ---------------- night event: Bắt trộm chó ----------------
  const thief = { on: false, x: 0, z: 0, heading: 0, speed: 0, from: -1, to: -1, timeLeft: 0,
    g: null, body: null, chars: [], cage: null, dog: null, lab: null, farT: 0,
    caught: null, checkT: 0, gap: 60, outcome: null };
  const adj = new Map();
  for (const e of edges) {
    if (!adj.has(e.a)) adj.set(e.a, []);
    if (!adj.has(e.b)) adj.set(e.b, []);
    adj.get(e.a).push(e.b); adj.get(e.b).push(e.a);
  }
  const OQ = LAYOUT.oq;
  const oqNodes = [];
  for (const [i] of adj) {
    const n = nodes[i];
    if (n.x >= OQ.x0 - 1 && n.x <= OQ.x1 + 1 && n.z >= OQ.z0 - 1 && n.z <= OQ.z1 + 1) oqNodes.push(i);
  }
  function buildDog(g) {
    const brown = lam(0xb07a3c), dark = lam(0x4e342e);
    box(g, brown, 0.22, 0.2, 0.5, 0, 0.32, 0);
    box(g, brown, 0.18, 0.18, 0.2, 0, 0.45, 0.3);
    box(g, dark, 0.06, 0.08, 0.05, -0.06, 0.58, 0.28);
    box(g, dark, 0.06, 0.08, 0.05, 0.06, 0.58, 0.28);
    for (const [x, z] of [[-0.08, 0.18], [0.08, 0.18], [-0.08, -0.18], [0.08, -0.18]]) box(g, brown, 0.06, 0.22, 0.06, x, 0.11, z);
    const tail = box(g, brown, 0.04, 0.04, 0.22, 0, 0.42, -0.32);
    g.userData.tail = tail;
    return g;
  }
  function buildThief() {
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    body.add(buildScooter(THREE, { color: 0x2b2b2b, rider: !lib }));
    if (lib) {
      for (let k = 0; k < 2; k++) {
        try {
          const ch = lib.spawn(k ? 3 : 4, { pose: 'drive', hat: 2, hatColor: 0x111111, mask: true,
            palette: lib.randomColors(Math.random, { shirt: k ? 0x263238 : 0x37474f, pants: 0x212121 }) });
          ch.group.position.set(0, -0.03, k ? -0.72 : -0.3);
          body.add(ch.group);
          thief.chars.push(ch);
        } catch (e) { /* rider optional */ }
      }
    }
    const cage = new THREE.Group();
    const wire = new THREE.MeshBasicMaterial({ color: 0x9e9e9e, wireframe: true });
    const cm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.62, 3, 3, 3), wire);
    cm.position.y = 0.28;
    cage.add(cm);
    const dog = buildDog(new THREE.Group());
    dog.scale.setScalar(0.9);
    cage.add(dog);
    cage.position.set(0, 0.62, -1.15);
    body.add(cage);
    const lab = makeLabel(384, 96);
    drawLabel(lab, '🐕 TRỘM CHÓ!', null, null, '#ff4d6d');
    lab.spr.scale.set(3.2, 0.8, 1);
    lab.spr.position.set(0, 2.8, -0.4);
    g.add(lab.spr);
    g.visible = false;
    root.add(g);
    thief.g = g; thief.body = body; thief.cage = cage; thief.dog = dog; thief.lab = lab;
  }
  // villagers cheering + rescued dog (short scene after a catch)
  const cheer = { on: false, t: 0, figs: [], dog: null, dogT: 0, x: 0, z: 0 };
  function startCheer(x, z, noDog) {
    if (!cheer.figs.length) {
      for (let k = 0; k < 5; k++) {
        const g = new THREE.Group();
        if (lib && lib.bake) {
          try { g.add(new THREE.Mesh(lib.bake(k % 9, 'stand', k % 2), lib.material)); } catch (e) { /* skip */ }
        }
        if (!g.children.length) box(g, lam(0x8e44ad), 0.4, 1.6, 0.3, 0, 0.8, 0);
        root.add(g);
        cheer.figs.push(g);
      }
      const lab = makeLabel(384, 96);
      drawLabel(lab, '👏 Hoan hô!', null, null, '#8aff6a');
      lab.spr.scale.set(3, 0.75, 1);
      lab.spr.userData.noFade = true;   // fadeLabels() used to switch the shout back on forever
      cheer.lab = lab;
      root.add(lab.spr);
      cheer.dog = buildDog(new THREE.Group());
      root.add(cheer.dog);
    }
    cheer.on = true; cheer.t = 0; cheer.x = x; cheer.z = z;
    for (let k = 0; k < cheer.figs.length; k++) {
      const a = (k / cheer.figs.length) * TAU, r = 5 + (k % 2) * 1.5;
      let fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r;
      if (water(fx, fz) || blocked(fx, fz, 0.4)) { fx = x + Math.cos(a) * 2.5; fz = z + Math.sin(a) * 2.5; }
      const f = cheer.figs[k];
      f.position.set(fx, 0, fz);
      f.rotation.y = Math.atan2(x - fx, z - fz);
      f.visible = true;
    }
    cheer.lab.spr.position.set(x, 3.2, z);
    cheer.lab.spr.visible = true;
    cheer.dog.position.set(x, 0, z);
    cheer.dog.visible = !noDog;
  }
  function updateCheer(h) {
    if (!cheer.on) return;
    cheer.t += h;
    for (let k = 0; k < cheer.figs.length; k++)
      cheer.figs[k].position.y = Math.abs(Math.sin(cheer.t * 7 + k)) * 0.35;
    // the shout bounces with the crowd, drifts up and is gone after 4 s
    const ls = cheer.lab.spr, lt = cheer.t;
    ls.visible = lt < 4;
    ls.position.y = 3.2 + lt * 0.35 + Math.abs(Math.sin(lt * 7)) * 0.25;
    ls.material.opacity = Math.max(0, Math.min(1, (4 - lt) / 1.2));
    // the rescued dog trots after the player, tail wagging
    const pp = playerPos();
    const d = cheer.dog;
    const dx = pp.x - d.position.x, dz = pp.z - d.position.z, dist = Math.hypot(dx, dz);
    if (dist > 1.8 && dist < 60) {
      const sp = Math.min(dist, 7) * h;
      const nx = d.position.x + dx / dist * sp, nz = d.position.z + dz / dist * sp;
      if (!blocked(nx, nz, 0.25) && !water(nx, nz)) { d.position.x = nx; d.position.z = nz; }
      d.rotation.y = Math.atan2(dx, dz);
    }
    if (d.userData.tail) d.userData.tail.rotation.y = Math.sin(cheer.t * 18) * 0.6;
    if (cheer.t > 12) {
      cheer.on = false;
      for (const f of cheer.figs) f.visible = false;
      cheer.lab.spr.visible = false;
      d.visible = false;
    }
  }
  function nodeDist2(i, x, z) { const n = nodes[i]; return (n.x - x) ** 2 + (n.z - z) ** 2; }
  // spawn the thieves on an Old Quarter node (opts.near: 35..90 m from the player)
  function spawnThief(opts) {
    opts = opts || {};
    if (thief.on) return false;
    if (!thief.g) buildThief();
    const pp = playerPos();
    let cand = oqNodes.filter((i) => {
      const d2 = nodeDist2(i, pp.x, pp.z);
      return opts.near ? d2 > 35 * 35 && d2 < 90 * 90 : d2 > 80 * 80 && d2 < 220 * 220;
    });
    if (!cand.length) cand = oqNodes.slice();
    if (!cand.length) return false;
    const from = cand[(Math.random() * cand.length) | 0];
    const nb = adj.get(from);
    const to = nb[(Math.random() * nb.length) | 0];
    thief.on = true; thief.from = from; thief.to = to;
    thief.x = nodes[from].x; thief.z = nodes[from].z;
    thief.heading = Math.atan2(nodes[to].x - thief.x, nodes[to].z - thief.z);
    thief.speed = 0; thief.timeLeft = TUNE.thiefDur; thief.farT = 0; thief.caught = null; thief.outcome = null;
    thief.g.visible = true;
    thief.body.rotation.set(0, 0, 0);
    thief.cage.visible = true;
    for (const c of thief.chars) { c.group.visible = true; c.group.rotation.set(0, 0, 0); c.group.position.y = -0.03; }
    thief.lab.spr.visible = true; thief.lab.spr.userData.off = false;
    thief.g.position.set(thief.x, 0, thief.z);
    toast('🐕 CÓ TRỘM CHÓ Ở PHỐ CỔ! Đuổi theo xe máy chở lồng chó — tông hoặc đấm (F) để cứu',
      'Dog thieves in the Old Quarter! Chase the scooter with the cage — ram it or punch (F)', '#ff4d6d');
    if (ctx.audio && ctx.audio.horn) ctx.audio.horn('scooter');
    return true;
  }
  function pickNext(at, prev) {
    const nb = adj.get(at) || [];
    let opts = nb.filter((i) => i !== prev);
    if (!opts.length) opts = nb;
    const pp = playerPos();
    const near = nodeDist2(at, pp.x, pp.z) < 140 * 140;
    if (!near || Math.random() < 0.25) return opts[(Math.random() * opts.length) | 0];
    let best = opts[0], bd = -1;
    for (const i of opts) { const d = nodeDist2(i, pp.x, pp.z); if (d > bd) { bd = d; best = i; } }
    return best;
  }
  function endThief(outcome) {
    thief.outcome = outcome;
    if (outcome === 'escaped') {
      thief.on = false;
      thief.g.visible = false;
      S.stats.escaped++;
      toast('Bọn trộm chó đã tẩu thoát…', 'The dog thieves got away…', '#ff9d5c');
      feedPost(FEED_DOG_LOST, {}, 'dogthief');
    } else {
      // caught: scooter tips over, thieves sprawl; scene clears after a few seconds
      thief.caught = { t: 0 };
      thief.lab.spr.visible = false; thief.lab.spr.userData.off = true;
      thief.cage.visible = false;
      const st = ps();
      if (st) st.money = (st.money || 0) + TUNE.thiefReward;
      S.stats.dogs++;
      toast('BẮT ĐƯỢC TRỘM CHÓ! Cứu được chú chó — bà con thưởng ' + fmtVND(TUNE.thiefReward) + '.',
        'Dog thieves stopped! Dog rescued, villagers pay ' + fmtVND(TUNE.thiefReward), '#8aff6a'); // VIEC code48 #7
      feedPost(FEED_DOG, {}, 'dogrescue');
      if (ctx.audio && ctx.audio.bell) ctx.audio.bell();
      startCheer(thief.x, thief.z);
    }
    dirty = true;
  }
  function updateThief(h) {
    const st = ps();
    // night-time trigger
    const hr = clockH();
    const night = hr >= 20 || hr < 4;
    if (!thief.on) {
      thief.gap -= h;
      thief.checkT -= h;
      if (thief.checkT <= 0) {
        thief.checkT = TUNE.thiefCheckEvery;
        const busy = (ctx.race && ctx.race.state && ctx.race.state.phase !== 'idle') || (st && st.dead)
          || !!(ctx.story && ctx.story.isActive && ctx.story.isActive());   // no chase in the middle of a story mission
        if (night && !busy && thief.gap <= 0 && Math.random() < TUNE.thiefChance) {
          if (spawnThief()) thief.gap = TUNE.thiefGap;
        }
      }
      return;
    }
    if (thief.caught) {
      const c = thief.caught;
      c.t += h;
      thief.body.rotation.z = Math.min(1.35, c.t * 4);
      for (const ch of thief.chars) ch.group.position.y = -0.03 - Math.min(0.3, c.t);
      if (c.t > 6) { thief.on = false; thief.g.visible = false; thief.caught = null; }
      return;
    }
    thief.timeLeft -= h;
    const pp = playerPos();
    const dp = Math.hypot(thief.x - pp.x, thief.z - pp.z);
    // catch: ram with a vehicle, or punch/kick on foot when close
    if (st && !st.dead) {
      const vSpd = !st.onFoot && st.vehicle ? Math.abs(st.vehicle.state.speed || 0) : 0;
      if (!st.onFoot && dp < 2.6 && vSpd > 4) { endThief('caught'); return; }
      if (st.onFoot && dp < 2.4 && st.attackT > 0) { endThief('caught'); return; }
    }
    if (thief.timeLeft <= 0) { endThief('escaped'); return; }
    if (dp > 450) { thief.farT += h; if (thief.farT > 10) { endThief('escaped'); return; } } else thief.farT = 0;
    // drive along the road graph; slow at junctions so a sprinting hero on foot has a chance
    const tn = nodes[thief.to];
    const dx = tn.x - thief.x, dz = tn.z - thief.z, dn = Math.hypot(dx, dz);
    const want = (dp < 45 ? TUNE.thiefSprint : TUNE.thiefSpeed) * (dn < 10 ? 0.5 : 1);
    thief.speed += (want - thief.speed) * Math.min(1, h * 1.5);
    const stepLen = thief.speed * h;
    if (dn <= stepLen + 0.05) {
      thief.x = tn.x; thief.z = tn.z;
      const nxt = pickNext(thief.to, thief.from);
      thief.from = thief.to; thief.to = nxt;
    } else {
      thief.x += dx / dn * stepLen; thief.z += dz / dn * stepLen;
    }
    const want_h = Math.atan2(nodes[thief.to].x - thief.x, nodes[thief.to].z - thief.z);
    const dh = angDiff(thief.heading, want_h);
    thief.heading += dh * Math.min(1, h * 6);
    // keep right of the centre line (stays well inside the road ribbon)
    const rx = -Math.cos(thief.heading) * 0.9, rz = Math.sin(thief.heading) * 0.9;
    thief.g.position.set(thief.x + rx, 0, thief.z + rz);
    thief.g.rotation.y = thief.heading;
    thief.body.rotation.z = -dh * 0.5;
  }

  // ---------------- maps (minimap + big map overlays) ----------------
  // BUG_050301: Minh's house spot for the map marker — same formula as
  // phone.js minhHouse() / story_ch5.js SPOTS.nhaminh (oqCenter + 85,+55).
  const oqcMh = city && city.pois && city.pois.oqCenter;
  const minhSpot = { vi: 'Nhà Minh', x: oqcMh ? oqcMh.x + 85 : 684, z: oqcMh ? oqcMh.z + 55 : -284 };
  // one layer of the shared map, so the dots turn and shift with it
  function drawDots(g, W2M, S2, big, zoom) {
    const R0 = big ? S2 / 150 : 7, r = R0;
    const hr = clockH();
    // code53 VIEC #1: zoom 1 = dots only (closed = grey); shop names from 2x;
    // opening hours only on hover or at 4x, glued right below the name (the
    // hours ride the name as g.hoursLine — 50_hud.js places them as one block)
    const zm = zoom || 1;
    const hv = big && ctx.hud && ctx.hud.bigHoverPx ? ctx.hud.bigHoverPx() : null;
    g.font = '700 ' + Math.round(big ? S2 / 60 : 18) + 'px system-ui';
    g.textBaseline = 'middle';
    for (const p of places) {
      if (!there(p)) continue;
      const [x, y] = W2M(p.x, p.z), r = (p.d.street ? 0.65 : 1) * R0;
      if (x < -10 || y < -10 || x > S2 + 10 || y > S2 + 10) continue;
      // VIEC code97 l3 muc 5: closed bowls are hidden entirely (was a grey
      // bowl); the icon appears again once the shop reopens.
      if (!inHours(p.d.hours, hr)) continue;
      if (!big && g.miniOK && !g.miniOK('bowl', p.x, p.z)) continue;
      drawIcon(g, 'bowl', x, y, r, '#ff9f1c');
      if (g.note) g.note(x, y, r, p.d.vi);
      if (big) {
        const hov = hv && Math.hypot(x - hv[0], y - hv[1]) < S2 / 45;
        const showName = zm >= 1.9 || hov;      // 1.9: one wheel notch = 1.9986, not exactly 2
        const showHours = zm >= 3.9 || hov;
        if (hov) {                                   // hover ring around the dot
          g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2;
          g.beginPath(); g.arc(x, y, r * 1.7, 0, TAU); g.stroke();
        }
        if (showName) {
          // tên quán đầy đủ; eatName = ưu tiên dưới needName (Thuyền vịt/Độ xe/Vá Xe
          // bắt buộc sống sót ở zoom nhỏ) nhưng trên tên thường — xem 50_hud.js
          g.fillStyle = 'rgba(255,233,168,0.95)';
          g.eatName = true;
          g.imp = true;   // code53 VIEC #1: hover at 1x must still place the name
          if (showHours) {
            // code32 LOI: giờ mở cửa ngay dưới tên — đi tới quán đóng là hết bất ngờ
            // closed shops never reach here (hidden above), so always "mở"
            g.hoursLine = 'mở ' + fmtHours(p.d.hours);
            g.hoursCol = 'rgba(159,211,160,0.9)';
          }
          g.fillText(p.d.vi, x + r * 1.3, y);
          g.hoursLine = null; g.hoursCol = null;
          g.eatName = false;
          g.imp = false;
        }
      }
    }
    for (const k of checkpoints) {
      if (!k.active) continue;
      const [x, y] = W2M(k.x, k.z);
      g.fillStyle = '#2f6bff'; g.beginPath(); g.arc(x, y, r * 0.8, 0, TAU); g.fill();
    }
    // VIEC code48 #5/#4: inn beds (green) + hospital cross (white/red) on the map
    for (const n of inns) {
      const [x, y] = W2M(n.x, n.z);
      if (x < -10 || y < -10 || x > S2 + 10 || y > S2 + 10) continue;
      // VIEC code72: bed icon instead of a plain green dot
      if (!big && g.miniOK && !g.miniOK('bed', n.x, n.z)) continue;
      drawIcon(g, 'bed', x, y, r * 0.9);
      if (g.note) g.note(x, y, r * 0.9, n.vi);
      // code53 VIEC #1: guesthouses are on the "important at any zoom" list
      if (big) { g.fillStyle = 'rgba(190,240,170,0.95)'; g.imp = true; g.fillText(n.vi, x + r * 1.3, y); g.imp = false; }
    }
    // BUG_050301 (owner 28/12): nhà Minh không có biển hiệu cũng như không có
    // điểm nhận diện trên bản đồ -> thêm icon giường "Nhà Minh" (ngủ miễn phí,
    // xem phone.js). Toạ độ dùng đúng công thức minhHouse() của phone.js.
    if (minhSpot) {
      const [x, y] = W2M(minhSpot.x, minhSpot.z);
      if (x >= -10 && y >= -10 && x <= S2 + 10 && y <= S2 + 10 && (big || !g.miniOK || g.miniOK('bed', minhSpot.x, minhSpot.z))) {
        drawIcon(g, 'bed', x, y, r * 0.9);
        if (g.note) g.note(x, y, r * 0.9, minhSpot.vi);
        if (big) { g.fillStyle = 'rgba(190,240,170,0.95)'; g.imp = true; g.fillText(minhSpot.vi, x + r * 1.3, y); g.imp = false; }
      }
    }
    if (ctx.hosp) {
      const [x, y] = W2M(ctx.hosp.x, ctx.hosp.z);
      if (x > -10 && y > -10 && x < S2 + 10 && y < S2 + 10) {
        // VIEC code72: cross badge instead of a white dot + red bars
        drawIcon(g, 'cross', x, y, r * 1.1, '#f4f4f0', true);
        if (big) { g.fillStyle = 'rgba(255,220,220,0.95)'; g.imp = true; g.fillText('Bệnh viện', x + r * 1.6, y); g.imp = false; }
      }
    }
    if (job.on) for (const cu of job.custs) {
      const [x, y] = W2M(cu.x, cu.z);
      g.fillStyle = '#ffe14a'; g.strokeStyle = '#000';
      g.beginPath(); g.arc(Math.max(6, Math.min(S2 - 6, x)), Math.max(6, Math.min(S2 - 6, y)), r * 0.9, 0, TAU);
      g.fill(); g.stroke();
    }
    if (thief.on && !thief.caught && (performance.now() % 600) < 400) {
      const [x, y] = W2M(thief.x, thief.z);
      g.fillStyle = '#ff2d4a'; g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.beginPath(); g.arc(Math.max(8, Math.min(S2 - 8, x)), Math.max(8, Math.min(S2 - 8, y)), r * 1.3, 0, TAU);
      g.fill(); g.stroke();
    }
  }
  if (ctx.hud && ctx.hud.addMapLayer) {
    // VIEC code72: register static POIs so the minimap can cull to the nearest 6
    addSpots('bowl', places.map((p) => ({ x: p.x, z: p.z, name: p.d.vi })));
    // BUG_050301: Minh's house joins the bed POI list so the minimap can cull
    // to it like any inn (free sleep there — see phone.js sleep()).
    addSpots('bed', inns.map((n) => ({ x: n.x, z: n.z, name: n.vi })).concat([{ x: minhSpot.x, z: minhSpot.z, name: minhSpot.vi }]));
    ctx.hud.addMapLayer(drawDots);
  }

  // ---------------- per-frame visuals ----------------
  let visT = 0, prevDayN = ctx.state.dayN || 0;
  function updateVisuals() {
    const pp = playerPos();
    const hr = clockH();
    let built = false;                           // one new stall per pass: no hitch
    for (const p of places) {
      const d2 = (p.x - pp.x) ** 2 + (p.z - pp.z) ** 2;
      p.open = inHours(p.d.hours, hr);
      if (p.d.street) {
        if (p.here === undefined || d2 > 35 * 35) p.here = p.open;
        if (p.here && !p.g && d2 < 150 * 150 && !built) { buildSeller(p); built = true; }
        if (p.g) p.g.visible = p.here && d2 < 130 * 130;
        continue;
      }
      p.g.visible = d2 < 260 * 260;           // coordLabels redraws when the text changes
    }
    const active = inHours(CHECK_HOURS, hr);
    for (const k of checkpoints) {
      k.active = active;
      k.g.visible = active && (k.x - pp.x) ** 2 + (k.z - pp.z) ** 2 < 300 * 300;
    }
  }

  // ---------------- floating-label budget ----------------
  // At most LAB_MAX floating labels at once: nearest first, in front of the
  // camera, never overlapping on screen. Other addons hand over a provider
  // via registerLabels(); the coordinator is the ONLY writer of spr.visible
  // for managed labels, so nothing flickers between two update rhythms.
  const labReg = [];
  let labShown = 0;                             // managed labels visible this frame (debug)
  let labErr = '';                              // last provider error (debug)
  const _lc = new THREE.Vector3(), _ld = new THREE.Vector3();
  // tier per place label: 0 hidden, 1 name (fades in), 2 name + key line
  function updatePlaceLabel(p, pp) {
    const spr = p.lab.spr;
    const d = Math.hypot(p.x - pp.x, p.z - pp.z);
    const job = !!p.d.job;                       // mission stall keeps its old long view
    let tier;
    if (job) { p.labWant = d < LAB_JOB; p.labKey = true; tier = 2; }
    else {
      if (!p.labOn) { if (d <= LAB_IN) p.labOn = true; } else if (d > LAB_OUT) p.labOn = false;
      if (!p.labKey) { if (d <= TUNE.menuR) p.labKey = true; } else if (d > TUNE.menuR + 2) p.labKey = false;
      p.labWant = p.labOn;
      tier = p.labKey ? 2 : 1;
    }
    if (!p.labWant) return;
    const sig = tier + (p.open ? 'o' : 'c');
    if (sig !== p.labSig) {                      // redraw only when the text changes
      p.labSig = sig;
      if (tier === 2 && p.open) drawLabel(p.lab, p.d.vi, '[B] gọi món', '#8aff6a');
      else if (tier === 2) drawLabel(p.lab, p.d.vi, 'ĐÓNG CỬA · mở ' + fmtHours(p.d.hours), '#ff9d5c');
      else if (p.open) drawLabel(p.lab, p.d.vi, null);
      else drawLabel(p.lab, p.d.vi, 'ĐÓNG CỬA', '#ff9d5c');
    }
    const big = tier === 2;
    spr.scale.set(big ? 5.2 : 4.2, big ? 1.62 : 1.05, 1);
    spr.material.opacity = job || big ? 1 : Math.min(1, Math.max(0, (LAB_OUT - d) / LAB_FADE));
  }
  function coordLabels() {
    const cam = ctx.camera;
    const pp = playerPos();
    const cand = [];
    for (const p of places) {
      if (!p.lab || !there(p)) { if (p.lab) p.lab.spr.visible = false; continue; }
      updatePlaceLabel(p, pp);
      p.lab.spr.visible = false;
      if (p.labWant) cand.push({ spr: p.lab.spr, x: p.x, y: 4.1, z: p.z, pri: p.d.job ? 0 : 1 });
    }
    for (const fn of labReg) {
      let items = null;
      try { items = fn(); } catch (e) { items = null; labErr = String((e && e.message) || e); }   // a broken provider just hides its labels
      // hide all provider sprites first: the kept loop below is the only writer
      // that turns them back on (a dropped/overlapped label must not linger)
      if (items) for (const it of items) if (it && it.spr) { it.spr.visible = false; if (it.want) cand.push(it); }
    }
    if (ctx.freeCam) return;                     // mini-game camera: street signs would show through its scene
    cam.getWorldDirection(_ld);
    for (const c of cand) {
      _lc.set(c.x - cam.position.x, c.y - cam.position.y, c.z - cam.position.z);
      c.d = _lc.length();
      c.front = _lc.dot(_ld) > 0;
      _lc.project(cam);                          // NDC centre, for the overlap test
      c.nx = _lc.x; c.ny = _lc.y;
    }
    // mission labels first, then in-front nearest; behind-camera labels last
    cand.sort((a, b) => ((a.pri || 1) - (b.pri || 1)) || ((a.front ? 0 : 1) - (b.front ? 0 : 1)) || (a.d - b.d));
    const kept = [];
    for (const c of cand) {
      if (kept.length >= LAB_MAX) break;
      // rough on-screen box: managed labels are a few metres wide/tall
      if (kept.some((k) => Math.abs(k.nx - c.nx) < 0.22 && Math.abs(k.ny - c.ny) < 0.11)) continue;
      c.spr.visible = true;
      kept.push(c);
    }
    labShown = kept.length;
  }

  // ---------------- key handling ----------------
  function blockedInput(e) {
    if (!ctx.state.started || ctx.state.paused) return true;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return true;
    if (ctx.mmenu && ctx.mmenu.isOpen) return true;
    const st = ps();
    if (!st || st.dead) return true;
    return false;
  }
  function keyB() {
    const shopOpen = ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen();
    if (shopOpen) {
      if (menuPlace || menuVendor) { closeMenu(); return true; }
      return false;                     // the T street shop owns the panel
    }
    const p = nearestPlace(TUNE.menuR);
    if (p) {
      if (!inHours(p.d.hours, clockH())) {
        toast(p.d.vi + ' — ĐÓNG CỬA, mở ' + fmtHours(p.d.hours), p.d.en + ' is closed — opens ' + fmtHours(p.d.hours), '#ff9d5c');
        return true;
      }
      return openMenu(p);
    }
    const v = nearestVendor(TUNE.menuR);
    if (v) return openVendorMenu(v);
    return false;                       // not ours: let another addon use B
  }
  function keyY() {
    if (!jobPlace) return false;
    const pp = playerPos();
    const atStall = (jobPlace.x - pp.x) ** 2 + (jobPlace.z - pp.z) ** 2 < 8 * 8;
    if (!atStall) {
      if (job.on) {
        toast('Về quầy Bánh mì 25 (Hàng Cá) và nhấn Q để nghỉ bán', 'Go back to Banh Mi 25 and press Q to stop the job', '#ffd54a');
        return true;
      }
      return false;
    }
    if (job.on) stopJob(); else startJob();
    return true;
  }

  const addon = {
    id: 'life',
    cheer: startCheer,                         // nails.js: the street claps for that catch too
    helpTitle: ['Đời sống Hà Nội', 'Hanoi life'],
    help: [
      { key: 'B', vi: 'Mua đồ ăn khi đứng gần quán, hàng rong', en: 'Buy food near a restaurant or street vendor' },
      { key: 'Q', vi: 'Bắt đầu / dừng việc bán bánh mì (ở quầy Bánh mì 25)', en: 'Start / stop the bánh mì job (at the Bánh mì 25 stall)' },
    ],
    key(e) {
      // Esc đóng thực đơn ăn ngay tại chỗ (không chờ frame kế tiếp, không mở pause)
      if (e.code === 'Escape' && (menuPlace || menuVendor)) {
        if (e.repeat || blockedInput(e)) return false;
        closeMenu(); return true;
      }
      // the list says "press a number": food places, vendors and the T street shop alike
      const num = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (num && ctx.hud && ctx.hud.shopPick && ctx.hud.shopIsOpen()) return !e.repeat && !blockedInput(e) ? ctx.hud.shopPick(+num[1]) : true;
      if (e.code !== 'KeyB' && e.code !== 'KeyY') return false;
      if (e.repeat || blockedInput(e)) return false;
      return e.code === 'KeyB' ? keyB() : keyY();
    },
    start() { mountUI(); updateVisuals(); },
    // label bus: an addon hands over a provider returning [{spr, x, y, z, want}]
    // so life.js can budget the floating labels (LAB_MAX on screen at once)
    registerLabels(fn) {
      labReg.push(fn);
      return () => { const i = labReg.indexOf(fn); if (i >= 0) labReg.splice(i, 1); };
    },
    update(h) {
      if (!ctx.state.started) return;
      // LOI 8d: inn/hospital glazing glows warm from dusk on, dark by day (was flat daylight blue at night)
      const hr = clockH();
      const nk = hr < 6 || hr >= 19 ? 1 : hr < 7.5 ? (7.5 - hr) / 1.5 : hr < 17.5 ? 0 : (hr - 17.5) / 1.5;
      for (const m of nightMats) m.emissiveIntensity = nk * 0.9;
      swayT += h;
      applyBuffs(h);
      updateJob(h);
      updateThief(h);
      updateCheer(h);
      // new game day (06:00, or a sleep until morning): job summary + reset
      if ((ctx.state.dayN || 0) !== prevDayN) {
        if (job.on) daySummary('hết ngày / end of day');
        else newBestDay(S.today.earned);
        S.today = { served: 0, earned: 0, tips: 0, lost: 0 };
        dirty = true;
      }
      prevDayN = ctx.state.dayN || 0;
      saveT += h;
      if (dirty && saveT > 3) { saveT = 0; save(); }
    },
    frame(dt) {
      fadeLabels();
      coordLabels();                             // runs before start too: keeps labels hidden
      if (!ctx.state.started) return;
      // the shop panel was closed elsewhere (T / Esc / walking away) -> restore its title
      const anchor = menuPlace || menuVendor;
      if (anchor) {
        const open = ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen();
        const pp = playerPos();
        if (!open) restoreTitle();
        else if ((anchor.x - pp.x) ** 2 + (anchor.z - pp.z) ** 2 > 12 * 12) closeMenu();
      }
      visT += dt;
      if (visT > 0.25) { visT = 0; updateVisuals(); refreshUI(); }
      const st = ps();
      // cart / delivery box follows the player
      if (job.on && job.cart && st) {
        const u = job.cart.userData;
        if (st.onFoot) {
          u.foot.visible = true; u.boxG.visible = false;
          job.cart.position.set(st.x + Math.sin(st.heading) * 1.2, st.y || 0, st.z + Math.cos(st.heading) * 1.2);
          job.cart.rotation.y = st.heading;
        } else if (st.vehicle) {
          const vs = st.vehicle.state;
          u.foot.visible = false; u.boxG.visible = true;
          job.cart.position.set(vs.x - Math.sin(vs.heading) * 0.85, (vs.y || 0) + 0.95, vs.z - Math.cos(vs.heading) * 0.85);
          job.cart.rotation.y = vs.heading;
        }
      }
      // customers face the player and wave
      if (job.on) {
        const pp = playerPos();
        const tw = performance.now() / 1000;
        for (const c of job.custs) {
          c.v.g.rotation.y = Math.atan2(pp.x - c.x, pp.z - c.z);
          if (c.v.ch) {
            c.v.ch.update(dt);
            if (c.v.arm && c.v.arm.ua) { c.v.arm.ua.rotation.x = -2.6; c.v.arm.ua.rotation.z = Math.sin(tw * 7) * 0.35; }
            if (c.v.arm && c.v.arm.la) c.v.arm.la.rotation.x = -0.3;
          } else if (c.v.fallbackArm) c.v.fallbackArm.rotation.z = Math.sin(tw * 7) * 0.5;
        }
      }
      if (thief.on) {
        for (const ch of thief.chars) ch.update(dt);
        const dog = thief.dog;
        if (dog && dog.userData.tail) dog.userData.tail.rotation.y = Math.sin(performance.now() / 90) * 0.5;
      }
      // checkpoint light bars flash
      const on = Math.sin(performance.now() / 110) > 0;
      for (const k of checkpoints) if (k.g.visible) { k.mL.color.setHex(on ? 0xff2030 : 0x300408); k.mR.color.setHex(on ? 0x081030 : 0x2060ff); }
      // tipsy camera sway (camera was placed by the player rig this frame)
      const lvl = tipsyLevel();
      if (lvl > 0 && !ctx.state.paused && !ctx.freeCam) {
        const cam = ctx.camera;
        cam.rotateZ(Math.sin(swayT * 0.9) * 0.07 * lvl);
        cam.rotateY(Math.sin(swayT * 0.55 + 1) * 0.035 * lvl);
        cam.rotateX(Math.sin(swayT * 0.7 + 2) * 0.02 * lvl);
      }
    },
    tipsyLeft: () => S.buffs.tipsy,
    // ---- debug / test hooks ----
    debug: {
      get places() { return places.filter(there).map((p) => ({ id: p.id, vi: p.d.vi, x: p.x, z: p.z, heading: p.heading, snapped: p.snapped, open: inHours(p.d.hours, clockH()), hours: p.d.hours, job: !!p.d.job, minCost: Math.min.apply(null, p.d.items.map((i) => i.cost)), labVis: !!p.lab && p.lab.spr.visible, labTier: p.labWant ? (p.labKey ? 2 : 1) : 0,
        labOp: p.lab ? +p.lab.spr.material.opacity.toFixed(2) : 0, street: p.d.street ? p.d.addr : '' })); },
      get labelsShown() { return labShown; },
      get labErr() { return labErr; },
      get labRegs() { return labReg.length; },
      get checkpoints() { return checkpoints.map((k) => ({ id: k.id, x: k.x, z: k.z, active: k.active })); },
      get inns() { return inns.map((n) => ({ id: n.id, vi: n.vi, x: n.x, z: n.z, h: n.h })); },   // VIEC code48 #5
      get hosp() { return ctx.hosp || null; },                                              // VIEC code48 #4
      hospService,                                                                            // VIEC code51 #10
      get buffs() { return Object.assign({}, S.buffs); },
      get stats() { return JSON.parse(JSON.stringify(S)); },
      get job() { return { on: job.on, stock: job.stock, custs: job.custs.map((c) => ({ x: c.x, z: c.z, wait: c.wait })) }; },
      get thief() { return { on: thief.on, x: thief.x, z: thief.z, timeLeft: thief.timeLeft, caught: !!thief.caught, outcome: thief.outcome, speed: thief.speed }; },
      get menuOpen() { return !!menuPlace; },
      get menuVendorOpen() { return !!menuVendor; },
      vendorsNear(r) { const v = nearestVendor(r || 8); return v ? { x: v.x, z: v.z } : null; },
      get cheering() { return cheer.on; },
      get run() { return TUN.run; },
      tipsyLevel,
      clock: clockH,
      setHour(hh) { ctx.state.dayT = (((hh - 6) % 24) + 24) % 24 / 24; updateVisuals(); },
      buy(id, itemId) {
        const p = placeById(id); if (!p) return 'noplace';
        const it = p.d.items.find((i) => i.id === itemId) || p.d.items[0];
        return buy(p, it);
      },
      buySnack(itemId) {
        const it = VENDOR_SNACKS.find((i) => i.id === itemId) || VENDOR_SNACKS[0];
        return buyVendor(it);
      },
      get snacks() { return VENDOR_SNACKS.map((i) => ({ id: i.id, vi: i.vi, cost: i.cost, hp: i.hp, st: i.st })); },
      spawnThief, endThief,
      setThiefTime(t) { thief.timeLeft = t; },
      ageCustomers(s) { for (const c of job.custs) c.wait += s; },
      spawnCustomer(r0, r1) { const pp = playerPos(); return !!spawnCustomer(pp.x, pp.z, r0 || 6, r1 || 40); },
      setBuff(k, v) { S.buffs[k] = v; if (k === 'tipsy' && v > 0 && !S.buffs.cups) S.buffs.cups = 3; },
      save,
      blockedAt(x, z, r) { return blocked(x, z, r || 0.5); },
      onRoad(x, z) { return onRoad(x, z, 0); },
    },
  };
  return addon;
}
