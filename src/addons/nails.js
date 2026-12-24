// src/addons/nails.js — RẢI ĐINH (nail scatterers, flat tyres, vá xe stalls)
// Nail throwers ride through the streets dropping strips of nails. Drive over
// one and your tyre goes flat: the bike slows to a crawl and wobbles until you
// stop at a roadside "VÁ XE" stall and pay 30.000₫. Press X to hunt the nail
// gang, or (cheeky) to run your own patch stall — profits, but the police
// notice. NOTE: traffic vehicles are closed records inside 25_traffic.js, so
// the flat-tyre physics applies to the player's vehicle; passing pedestrians
// trip on the nails instead (traffic.peds is exposed) and honk for the comedy.
// State: localStorage hanoi36_nails {busts, escapes, patches, stallRuns, profit}.
import { getLib } from '../world/35_chars.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SAVE_KEY = 'hanoi36_nails';
const PATCH_COST = 30000;       // vá xe price
const BUST_REWARD = 60000;      // catching a scatterer
const CUSTOMER_PAY = 40000;     // per customer when you run the stall
const FLAT_V = 6.0;             // m/s cap with a flat tyre
const PATCH_LIFE = 75;          // seconds a nail strip stays dangerous
const AMBIENT_MIN = 95, AMBIENT_MAX = 165;   // random scatter cadence
const JOB_TIME = 75;            // scatterer escapes after this
const BIZ_TIME = 45;            // stall business session length

const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';

const FEED_BUST = [
  ['Tóm được thằng rải đinh! Trong túi nó có cả ký đinh. Cả con phố dễ thở hơn, cảm ơn đồng chí! Comment: "đi đường cẩn thận hơn nhé"',
    'A nail scatterer caught! He had a whole kilo of nails in his bag. The whole street can breathe again. Comments: "drive carefully out there"'],
];
const FEED_ESCAPE = [
  ['Thằng rải đinh chạy thoát, còn rơi lại nửa túi đinh dọc đường… Ai đi qua thì cẩn thận kẻo xẹp bánh!',
    'The nail scatterer escaped, dropping half a bag of nails along the way… whoever passes first, watch those tyres!'],
];
const FEED_STALL = (profit) => [
  'Mở tiệm vá xe đường phố một buổi: lời ' + fmtVND(profit) + '. Công an đi ngang lườm một cái rồi bỏ đi… Comment: "làm ăn lén, hộ khẩu thì to"',
  'Ran a roadside patch stall for one session: profit ' + fmtVND(profit) + '. A policeman walked by, gave me the look and left… Comments: "hustle hard, paperwork soft"',
];

export function create(ctx) {
  const { THREE } = ctx;
  const city = ctx.city, player = ctx.player;
  if (!city || !player || !city.roads) return null;
  const ps = player.state;
  const R = city.roads;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  const feed = (vi, en, tag) => {
    try { if (ctx.feed && typeof ctx.feed.post === 'function') ctx.feed.post(vi, en, tag); } catch { /* optional */ }
  };
  const charLib = getLib();

  // ---------------- persistence ----------------
  let save = { busts: 0, escapes: 0, patches: 0, stallRuns: 0, profit: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && typeof s === 'object') Object.assign(save, s);
  } catch { /* fresh save */ }
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* full */ } };

  const root = new THREE.Group();
  root.name = 'nails';
  ctx.scene.add(root);

  // ---------------- shared geometry / materials ----------------
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const sph = new THREE.SphereGeometry(0.5, 10, 8);
  const lam = (c, e, ei) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0, emissiveIntensity: ei || 0 });
  const M = {
    dark: lam(0x202326), grey: lam(0x80868e), skin: lam(0xd99a5b),
    gang: lam(0x4a2c5e), nail: lam(0x3a3f44), glint: lam(0xd8dce2, 0x9aa4b0, 0.8),
    roof: lam(0xb5453c), roof2: lam(0xe8c15a), wood: lam(0x7a5230),
    gold: lam(0xffd54a, 0xffd54a, 0.9), bag: lam(0x2f6db5),
  };
  function part(parent, geo, mat, sx, sy, sz, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function makeScooter(mat) {
    const g = new THREE.Group();
    part(g, box, mat, 0.32, 0.34, 1.1, 0, 0.48, 0);
    part(g, box, M.dark, 0.28, 0.08, 0.5, 0, 0.7, -0.15);
    part(g, box, mat, 0.24, 0.45, 0.07, 0, 0.66, 0.5);
    const w1 = part(g, cyl, M.dark, 0.5, 0.1, 0.5, 0, 0.25, 0.55); w1.rotation.z = Math.PI / 2;
    const w2 = part(g, cyl, M.dark, 0.5, 0.1, 0.5, 0, 0.25, -0.5); w2.rotation.z = Math.PI / 2;
    return g;
  }
  function makeFigure(shirt) {   // fallback person when the character lib is missing
    const g = new THREE.Group();
    part(g, box, M.dark, 0.3, 0.8, 0.2, 0, 0.4, 0);
    part(g, box, shirt || M.bag, 0.4, 0.55, 0.24, 0, 1.08, 0);
    part(g, sph, M.skin, 0.22, 0.22, 0.22, 0, 1.5, 0);
    return g;
  }
  function spawnPerson(pose, palette, hat) {
    const L = charLib;
    if (L && L.spawn) {
      try {
        const c = L.spawn(Math.floor(Math.random() * L.count), {
          pose, hat: hat || null, palette: L.randomColors(Math.random, palette || {}),
        });
        return { group: c.group, char: c };
      } catch (e) { /* fall through to the box figure */ }
    }
    return { group: makeFigure(), char: null };
  }
  function disposePerson(p) {
    if (!p) return;
    if (p.group.parent) p.group.parent.remove(p.group);
    if (p.char && p.char.dispose) p.char.dispose();
    const h = p.char && p.char.hat;
    if (h) h.traverse((o) => {
      if (o.isMesh && o.geometry) {
        o.geometry.dispose();
        if (o.material && o.material !== (charLib && charLib._coneMat)) o.material.dispose();
      }
    });
  }

  // ---------------- road graph helpers ----------------
  const adj = R.nodes.map(() => []);
  for (const e of R.edges) { if (adj[e.a] && adj[e.b]) { adj[e.a].push(e.b); adj[e.b].push(e.a); } }
  const freeAt = (x, z, r) => !(city.waterAt && city.waterAt(x, z)) &&
    !(city.colliders && city.colliders.query(x, z, r).length);
  function findSpot(minD, maxD, side) {
    const px = ps.x, pz = ps.z;
    const cand = [];
    for (const e of R.edges) {
      const a = R.nodes[e.a], b = R.nodes[e.b];
      if (!a || !b) continue;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 12) continue;
      const d = Math.hypot(mx - px, mz - pz);
      if (d > maxD + L / 2 || d < minD - L / 2) continue;
      cand.push(e);
    }
    for (let k = 0; k < 120 && cand.length; k++) {
      const e = cand[(Math.random() * cand.length) | 0];
      const a = R.nodes[e.a], b = R.nodes[e.b];
      const t = 0.2 + Math.random() * 0.6;
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < minD || d > maxD) continue;
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
      const off = side === 'kerb' ? (e.w || 5) / 2 + 1.2 : side === 'lane' ? Math.min(1.5, (e.w || 5) / 4) : 0;
      const sx = x - uz * off, sz = z + ux * off;
      if (!freeAt(x, z, 2) || !freeAt(sx, sz, 1.5)) continue;
      if (city.groundY && Math.abs(city.groundY(x, z) || 0) > 0.6) continue;
      return { x, z, sx, sz, heading: Math.atan2(ux, uz), edge: e, ia: e.a, ib: e.b };
    }
    return null;
  }

  // ---------------- nail patches (pooled) ----------------
  const patches = [];
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group();
    part(g, box, M.nail, 1.1, 0.03, 0.3, 0, 0.02, 0);          // the strip
    part(g, box, M.glint, 0.07, 0.05, 0.07, -0.3, 0.06, 0.05); // a few glints
    part(g, box, M.glint, 0.07, 0.05, 0.07, 0.1, 0.06, -0.06);
    part(g, box, M.glint, 0.07, 0.05, 0.07, 0.4, 0.06, 0.02);
    g.visible = false; root.add(g);
    patches.push({ g, live: false, x: 0, z: 0, h: 0, t: 0, hitP: 0 });
  }
  function dropPatch(x, z, h) {
    for (const p of patches) {
      if (p.live) continue;
      p.live = true; p.t = 0; p.hitP = 0;
      p.x = x; p.z = z; p.h = h;
      p.g.position.set(x, 0.01, z);
      p.g.rotation.y = h + (Math.random() - 0.5) * 0.6;
      p.g.visible = true;
      save.patches++;
      return true;
    }
    return false;
  }
  function clearPatches() {
    for (const p of patches) { p.live = false; p.g.visible = false; }
  }

  // ---------------- roadside vá-xe stalls ----------------
  function makeSignTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 96;
    const g2 = cv.getContext('2d');
    g2.fillStyle = '#c0392b'; g2.fillRect(0, 0, 256, 96);
    g2.strokeStyle = '#f1c40f'; g2.lineWidth = 6; g2.strokeRect(3, 3, 250, 90);
    g2.fillStyle = '#ffe9a8'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.font = 'bold 44px sans-serif';
    g2.fillText('VÁ XE', 128, 36);
    g2.font = 'bold 22px sans-serif';
    g2.fillText('vá bánh · bơm hơi', 128, 74);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const signTex = makeSignTexture();
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });

  // LOI #28: the 9 static parts of a stall (4 poles, roof, roof trim, counter,
  // 2 tyres) are merged ONCE into a single vertex-coloured template geometry,
  // so each stall draws its statics in 1 call instead of 9 (saves up to 24
  // calls with all 3 stalls in frustum). Vertex colour = the old material
  // colour, and applyMatrix4 bakes scale into positions AND normals, so
  // shading is unchanged. Each stall keeps its own Mesh → per-stall frustum
  // culling is preserved. The sign stays separate (it bobs per frame) and so
  // does the owner (charLib animation). NOTE: three's generateUUID draws
  // Math.random per Object3D/Geometry/Material, so ANY change in object count
  // shifts the seeded PRNG stream and moves stall placement — per-seed call
  // counts are only comparable within one code version (frozen 5-seed worst:
  // unmerged 435 → merged 429, budget 450).
  const stallGeo = (() => {
    const gs = [];
    const add = (geo, mat, sx, sy, sz, x, y, z) => {
      const gg = geo.clone().applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)));
      const n = gg.attributes.position.count, c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { c[i * 3] = mat.color.r; c[i * 3 + 1] = mat.color.g; c[i * 3 + 2] = mat.color.b; }
      gg.setAttribute('color', new THREE.BufferAttribute(c, 3));
      gs.push(gg);
    };
    for (const lx of [-0.95, 0.95]) for (const lz of [-0.6, 0.6]) add(cyl, M.wood, 0.09, 2.2, 0.09, lx, 1.1, lz);
    add(box, M.roof, 2.5, 0.1, 1.9, 0, 2.28, 0);
    add(box, M.roof2, 2.5, 0.11, 0.6, 0, 2.3, 0);
    add(box, M.wood, 1.9, 0.8, 0.55, 0, 0.4, 0.35);
    // decorative tyre stack
    add(cyl, M.dark, 0.6, 0.16, 0.6, -1.25, 0.08, 0.2);
    add(cyl, M.dark, 0.6, 0.16, 0.6, -1.25, 0.24, 0.2);
    return mergeGeometries(gs, false);
  })();
  const stallMat = new THREE.MeshLambertMaterial({ vertexColors: true });

  function makeStall(spot) {
    const g = new THREE.Group();
    g.position.set(spot.sx, 0, spot.sz);
    g.rotation.y = spot.heading;
    g.add(new THREE.Mesh(stallGeo, stallMat));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.64), signMat);
    sign.position.set(0, 1.85, 0.62);
    g.add(sign);
    root.add(g);
    const owner = spawnPerson('stand', { shirt: 0x2f6db5 });
    owner.group.position.set(0.65, 0, -0.15);
    owner.group.rotation.y = Math.PI;
    g.add(owner.group);
    return { g, sign, owner, x: spot.sx, z: spot.sz, heading: spot.heading };
  }
  const stalls = [];
  function placeStalls() {
    const cand = [];
    for (const e of R.edges) {
      const a = R.nodes[e.a], b = R.nodes[e.b];
      if (!a || !b) continue;
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 14) continue;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      if (Math.hypot(mx, mz) < 250) continue;   // keep off the lake
      cand.push({ e, mx, mz, L });
    }
    for (let i = cand.length - 1; i > 0; i--) {  // one-time shuffle
      const j = (Math.random() * (i + 1)) | 0;
      const t = cand[i]; cand[i] = cand[j]; cand[j] = t;
    }
    for (const c of cand) {
      if (stalls.length >= 3) break;
      let ok = true;
      for (const s of stalls) if (Math.hypot(s.x - c.mx, s.z - c.mz) < 80) { ok = false; break; }
      if (!ok) continue;
      const ux = (R.nodes[c.e.b].x - R.nodes[c.e.a].x) / c.L;
      const uz = (R.nodes[c.e.b].z - R.nodes[c.e.a].z) / c.L;
      const off = (c.e.w || 5) / 2 + 2.4;
      const sx = c.mx - uz * off, sz = c.mz + ux * off;
      if (!freeAt(c.mx, c.mz, 2.5) || !freeAt(sx, sz, 1.6)) continue;
      if (city.groundY && Math.abs(city.groundY(sx, sz) || 0) > 0.6) continue;
      stalls.push(makeStall({ sx, sz, heading: Math.atan2(ux, uz) }));
    }
  }
  placeStalls();
  function nearestStall(maxD) {
    let best = null, bd = maxD;
    for (const s of stalls) {
      const d = Math.hypot(s.x - ps.x, s.z - ps.z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  // ---------------- nail scatterer job ----------------
  let job = null;      // {sc, scooter, driver, bag, t, nextDrop}
  let cdT = 0, ambT = AMBIENT_MIN + Math.random() * (AMBIENT_MAX - AMBIENT_MIN);
  let flat = false, repairT = 0, noMoneyT = 0, pedT = 0, patchRR = 0, wt = 0;

  const pickNext = (sc) => {
    let best = -1, bd = -1;
    const list = adj[sc.to] || [];
    for (const n of list) {
      const nd = R.nodes[n];
      if (!nd) continue;
      const d = Math.hypot(nd.x - ps.x, nd.z - ps.z) + Math.random() * 30;
      if (d > bd) { bd = d; best = n; }
    }
    return best >= 0 ? best : sc.from;
  };
  function moveScatter(sc, dt) {
    const tn = R.nodes[sc.to];
    if (!tn) return;
    let dx = tn.x - sc.x, dz = tn.z - sc.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d < 2.2) { sc.from = sc.to; sc.to = pickNext(sc); return; }
    dx /= d; dz /= d;
    sc.h = Math.atan2(dx, dz);
    sc.x += dx * sc.v * dt; sc.z += dz * sc.v * dt;
  }
  function summonJob(manual) {
    if (job) return false;
    const spot = findSpot(16, 55, 'lane');
    if (!spot) {
      if (manual) toast('Đoạn phố này toàn đường một chiều — đổi chỗ khác đi đã!', 'No open road here — try somewhere else!', '#ffb74d');
      return false;
    }
    const scooter = makeScooter(M.gang);
    scooter.position.set(spot.x, 0, spot.z);
    scooter.rotation.y = spot.heading;
    root.add(scooter);
    const bag = part(scooter, box, M.bag, 0.42, 0.4, 0.34, 0, 0.85, -0.42);
    bag.rotation.x = 0.2;
    const driver = spawnPerson('drive', { shirt: 0x263238 });
    driver.group.position.set(spot.x, 0.42, spot.z);
    driver.group.rotation.y = spot.heading;
    root.add(driver.group);
    const na = R.nodes[spot.ia], nb = R.nodes[spot.ib];
    const far = Math.hypot(na.x - ps.x, na.z - ps.z) > Math.hypot(nb.x - ps.x, nb.z - ps.z) ? spot.ia : spot.ib;
    const near = far === spot.ia ? spot.ib : spot.ia;
    job = {
      sc: { x: spot.x, z: spot.z, h: spot.heading, v: 7.4, from: near, to: far },
      scooter, driver, bag, t: 0, nextDrop: 1.2, farT: 0,
    };
    if (manual) {
      toast('Có tên rải đinh vừa lộ diện ở gần đây — tóm hắn lại!', 'A nail scatterer was spotted nearby — catch him!', '#ff7043');
      if (ctx.audio && ctx.audio.honk) ctx.audio.honk();
    }
    return true;
  }
  function clearJob() {
    if (!job) return;
    root.remove(job.scooter);
    disposePerson(job.driver);
    job = null;
  }
  function endJob(bust) {
    if (!job) return;
    const sc = job.sc;
    if (bust) {
      ps.money += BUST_REWARD;
      save.busts++;
      if (ctx.hoso && ctx.hoso.add) ctx.hoso.add('nails', 'Vụ rải đinh — tóm được thằng rải đinh', 'Nail-scatterer job — scatterer caught');
      const f = FEED_BUST[(Math.random() * FEED_BUST.length) | 0];
      toast('Tóm được thằng rải đinh! Thưởng ' + fmtVND(BUST_REWARD), 'Nail scatterer caught! Reward ' + fmtVND(BUST_REWARD), '#ffd54a');
      feed(f[0], f[1], 'nails');
      // it drops its remaining nail bag on the spot as a last prank
      dropPatch(sc.x, sc.z, sc.h);
    } else {
      save.escapes++;
      const f = FEED_ESCAPE[(Math.random() * FEED_ESCAPE.length) | 0];
      toast('Thằng rải đinh chạy thoát rồi…', 'The nail scatterer got away…', '#ff8a65');
      feed(f[0], f[1], 'nails');
    }
    clearJob();
    persist();
    cdT = 22;
    ambT = AMBIENT_MIN + Math.random() * (AMBIENT_MAX - AMBIENT_MIN);
  }

  // ---------------- flat tyre: wrap player.update (fuel.js pattern) ----------------
  const origUpdate = player.update;
  player.update = function (dt, input, c) {
    const r = origUpdate.call(this, dt, input, c);
    if (flat && ps.vehicle && ps.vehicle.state && !ps.onFoot) {
      const vs = ps.vehicle.state;
      wt += dt;
      // FLAT_V caps the bike's ACTUAL speed. `state.speed` is derived: 32_vehicles.js:230
      // recomputes hypot(vx,vz) inside update() every frame and :228 integrates x/z from vx/vz,
      // so the old `if (vs.speed > FLAT_V) vs.speed = FLAT_V` never slowed anything - it only
      // made this frame's readers (HUD, main.js:467 engine audio, gfx.js:236) report 6.0 m/s
      // while the scooter kept rolling at full throttle (measured BASE: spdMax 6.00 vs actMax
      // 18.07, devMax 12.07 m/s, 38.51 m covered in 4 s where the cap allows <= 24 m). Scale the
      // velocity instead and keep the derived fields consistent for the rest of the frame; the
      // engine then re-accelerates against the cap every frame, i.e. "slows to a crawl".
      if (vs.speed > FLAT_V) {
        const k = FLAT_V / vs.speed;
        vs.vx *= k; vs.vz *= k;
        vs.speed = FLAT_V;
        ps.speed = FLAT_V;
      }
      if (vs.speed > 0.6) vs.heading += Math.sin(wt * 6.5) * 0.55 * dt;
    }
    return r;
  };

  // ---------------- run-your-own-stall business ----------------
  let biz = null;  // {stall, t, served, money, custs:[], nextCust, heatDone}
  function startBiz(stall) {
    biz = { stall, t: 0, served: 0, money: 0, custs: [], nextCust: 2.5, heatDone: false };
    save.stallRuns++;
    persist();
    toast('Mở tiệm vá xe lén ở mép đường… khách quen sắp tới!', 'Secret roadside patch stall open… regulars incoming!', '#ffd54a');
    if (ctx.audio && ctx.audio.bell) ctx.audio.bell();
  }
  function spawnCustomer(stall) {
    for (let k = 0; k < 5; k++) {
      const a = Math.random() * Math.PI * 2;
      const x = stall.x + Math.sin(a) * 24, z = stall.z + Math.cos(a) * 24;
      if (!freeAt(x, z, 1) || (city.waterAt && city.waterAt(x, z))) continue;
      const p = spawnPerson('walk', null);
      p.group.position.set(x, 0, z);
      root.add(p.group);
      const slot = biz.custs.length;
      biz.custs.push({
        p, phase: 'walk', t: 0,
        tx: stall.x + Math.sin(a + 1.2) * (2.6 + slot * 0.4),
        tz: stall.z + Math.cos(a + 1.2) * (2.6 + slot * 0.4),
        x, z, h: 0,
      });
      return true;
    }
    return false;
  }
  function endBiz(left) {
    if (!biz) return;
    for (const c of biz.custs) disposePerson(c.p);
    const money = biz.money;   // customers were already credited per payment
    if (money > 0) {
      save.profit += money;
      const f = FEED_STALL(money);
      toast('Đóng tiệm vá xe: lời ' + fmtVND(money) + '!', 'Closed the patch stall: profit ' + fmtVND(money) + '!', '#ffd54a');
      feed(f[0], f[1], 'nails');
    } else if (left) {
      toast('Bỏ tiệm giữa buổi — khách ngồi chờ hết trơn!', 'Abandoned the stall — customers kept waiting!', '#ff8a65');
    }
    biz = null;
    persist();
    cdT = 10;
  }

  // ---------------- update ----------------
  let ft = 0, hintT = 0, lastAttack = 0;
  // item 18 (story quiet): while a story mission is active the world-event addons
  // must neither spawn nor make noise — stalls/business freeze; a job that is live
  // at the story-start edge is CANCELLED instead of frozen (LOI #21, see wasStoryOn).
  // ctx.story.isActive() is true from startMission until the mission is cleaned up.
  const storyOn = () => { try { return !!(ctx.story && ctx.story.isActive && ctx.story.isActive()); } catch { return false; } };
  const missionBusy = () => {
    try {
      return storyOn() ||
        !!(ctx.missions && ctx.missions.active) ||
        !!(ctx.race && ctx.race.state && ctx.race.state.phase !== 'idle');
    } catch { return false; }
  };
  // LOI #21 (Q2 decision 22/12): a job that is LIVE when a story mission starts is
  // CANCELLED, not frozen — the parked scooter/driver sits mid-race as a physical
  // hazard (R6/R7 evidence: straight-line crashes + rescue fees driving straight
  // through the frozen scatterer). Freeze #15 still applies to jobs that have NOT
  // spawned yet: nothing new summons while a story runs. The cancel is silent: no
  // reward, no toast, no escapes stat. Live nail patches go with it — inert during
  // the story but red ghost dots on the race minimap otherwise.
  let wasStoryOn = false;

  function update(h) {
    const on = storyOn();
    if (on && !wasStoryOn) {
      if (job) clearJob();
      if (patches.some((p) => p.live)) clearPatches();
    }
    wasStoryOn = on;
    if (ctx.state.paused || on) return;   // item 18: quiet hold — patches, stalls, business freeze
    cdT -= h;
    noMoneyT -= h;
    hintT -= h;
    ft += h;

    // scatterer job
    if (job) {
      job.t += h;
      const sc = job.sc;
      sc.v = 7.4 + Math.min(2.0, job.t * 0.04);
      moveScatter(sc, h);
      job.scooter.position.set(sc.x, 0, sc.z);
      job.scooter.rotation.y = sc.h;
      job.scooter.rotation.z = Math.sin(job.t * 4.7) * 0.05;
      job.driver.group.position.set(sc.x - Math.sin(sc.h) * 0.06, 0.42, sc.z - Math.cos(sc.h) * 0.06);
      job.driver.group.rotation.y = sc.h;
      if (job.driver.char) job.driver.char.update(h);
      job.nextDrop -= h;
      if (job.nextDrop <= 0) {
        job.nextDrop = 2.2 + Math.random() * 2.2;
        const bx = sc.x - Math.sin(sc.h) * 2.4 + (Math.random() - 0.5) * 1.8;
        const bz = sc.z - Math.cos(sc.h) * 2.4 + (Math.random() - 0.5) * 1.8;
        dropPatch(bx, bz, sc.h);
      }
      const pd = Math.hypot(ps.x - sc.x, ps.z - sc.z);
      const pspd = ps.speed || 0;   // NOTE: ps.vx/vz are NOT synced while riding — speed is
      const swing = (ps.attackT || 0) > lastAttack + 0.05 && ps.onFoot;
      lastAttack = Math.max(lastAttack, ps.attackT || 0);
      if (pd < 2.6 && !ps.onFoot && pspd > 4.5) endJob(true);
      else if (pd < 2.3 && ps.onFoot && swing) endJob(true);
      else {
        if (pd > 170) job.farT += h; else job.farT = 0;
        if (job.t > JOB_TIME || job.farT > 6) endJob(false);
        if (hintT <= 0 && pd > 8) {
          hintT = 7;
          toast('Tên rải đinh còn cách ' + Math.round(pd) + 'm — tóm nó lại!',
            'The scatterer is ' + Math.round(pd) + 'm away — catch him!', '#ff7043');
        }
      }
    } else if (!biz && cdT <= 0 && ambT <= 0 && !missionBusy()) {
      summonJob(false);   // ambient scatterer appears on its own
    } else if (!job && !biz && cdT <= 0) {
      ambT -= h;
    }

    // nail patches: lifetime + player contact
    for (const p of patches) {
      if (!p.live) continue;
      p.t += h;
      if (p.t > PATCH_LIFE) { p.live = false; p.g.visible = false; continue; }
      p.hitP -= h;
      const d = Math.hypot(ps.x - p.x, ps.z - p.z);
      if (!flat && !ps.onFoot && ps.vehicle && d < 1.7) {
        flat = true;
        toast('BỐP! Dính đinh rồi — bánh xe xẹp pẹp. Ghé tiệm VÁ XE (30.000₫)!',
          'Flat tyre! Stop at a VÁ XE stall (30,000₫)!', '#ff5252');
        if (ctx.audio && ctx.audio.impact) ctx.audio.impact('ped', 4);
      } else if (ps.onFoot && d < 1.1 && p.hitP <= 0) {
        p.hitP = 3;
        ps.speed *= 0.55;
        toast('Giẫm phải đinh! Đau điếng chân…', 'Stepped on a nail! Ouch!', '#ff8a65');
      }
    }

    // pedestrians trip on nails (round-robin one patch per 0.5s — cheap)
    pedT -= h;
    if (pedT <= 0) {
      pedT = 0.5;
      patchRR = (patchRR + 1) % patches.length;
      const p = patches[patchRR];
      if (p.live && ctx.traffic && ctx.traffic.peds) {
        const list = ctx.traffic.peds;
        for (let i = 0; i < list.length; i++) {
          const q = list[i];
          if (q.down > 0) continue;
          if (Math.hypot(q.x - p.x, q.z - p.z) < 2.4) {
            q.down = 2.4;
            if (ctx.traffic.honkAt) ctx.traffic.honkAt(p.x, p.z, 5);
          }
        }
      }
    }

    // flat-tyre repair at a stall
    if (flat) {
      const st = nearestStall(3.5);
      const vs = ps.vehicle && ps.vehicle.state;
      if (st && vs && !ps.onFoot && vs.speed < 1.2) {
        repairT += h;
        if (repairT > 1.4) {
          if (ps.money >= PATCH_COST) {
            ps.money -= PATCH_COST;
            flat = false; repairT = 0;
            toast('Vá xong! Bánh xe khỏe re — 30.000₫ tiền công, đáng đồng tiền!',
              'Patched! Tyre healthy again — 30,000₫ well spent!', '#8bc34a');
          } else if (noMoneyT <= 0) {
            noMoneyT = 4;
            toast('Chủ tiệm: vá xe 30.000₫. Eo, không đủ tiền rồi…',
              'Stall owner: 30,000₫ for the patch. You are short on cash…', '#ff8a65');
          }
        }
      } else repairT = 0;
    }

    // your own stall business
    if (biz) {
      biz.t += h;
      const stall = biz.stall;
      if (Math.hypot(ps.x - stall.x, ps.z - stall.z) > 10) {
        endBiz(true);
      } else {
        biz.nextCust -= h;
        if (biz.nextCust <= 0 && biz.custs.length < (ctx.lowfx ? 2 : 4)) {
          biz.nextCust = 6 + Math.random() * 5;
          spawnCustomer(stall);
        }
        for (let i = biz.custs.length - 1; i >= 0; i--) {
          const c = biz.custs[i];
          if (c.p.char) c.p.char.update(h);
          const dx = c.tx - c.x, dz = c.tz - c.z;
          const d = Math.hypot(dx, dz) || 1;
          if (c.phase === 'walk') {
            if (d < 0.5) { c.phase = 'fix'; c.t = 3.5 + Math.random() * 3; }
            else {
              const sp = 1.7;
              c.x += dx / d * sp * h; c.z += dz / d * sp * h;
              c.h = Math.atan2(dx, dz);
              c.p.group.position.set(c.x, 0, c.z);
              c.p.group.rotation.y = c.h;
              if (c.p.char) c.p.char.setSpeed(sp);
            }
          } else if (c.phase === 'fix') {
            c.t -= h;
            if (c.p.char) c.p.char.setSpeed(0);
            if (c.t <= 0) {
              biz.money += CUSTOMER_PAY;
              ps.money += CUSTOMER_PAY;
              biz.served++;
              toast('Khách vá xong, trả ' + fmtVND(CUSTOMER_PAY) + '!',
                'Customer patched up and paid ' + fmtVND(CUSTOMER_PAY) + '!', '#ffd54a');
              c.phase = 'leave';
              c.tx = stall.x + (c.x - stall.x) * 9;
              c.tz = stall.z + (c.z - stall.z) * 9;
            }
          } else {
            const sp = 2.2;
            c.x += dx / d * sp * h; c.z += dz / d * sp * h;
            c.h = Math.atan2(dx, dz);
            c.p.group.position.set(c.x, 0, c.z);
            c.p.group.rotation.y = c.h;
            if (c.p.char) c.p.char.setSpeed(sp);
            if (d > 26) { disposePerson(c.p); biz.custs.splice(i, 1); }
          }
        }
        if (!biz.heatDone && biz.served >= 2) {
          biz.heatDone = true;
          if (ctx.police && ctx.police.addHeat) ctx.police.addHeat(0.9);
          toast('Ông công an đi ngang, liếc tiệm mình một cái dài…',
            'A policeman walked past and gave the stall a long look…', '#ff8a65');
        }
        if (biz.t > BIZ_TIME) endBiz(false);
      }
    }

    // stall owners idle
    for (const s of stalls) if (s.owner.char) s.owner.char.update(h);
  }

  function frame() {
    if (ctx.state.paused) return;
    for (let i = 0; i < stalls.length; i++) {
      stalls[i].sign.position.y = 1.85 + Math.sin(ft * 2.2 + i * 2.1) * 0.025;
    }
    if (job) job.bag.rotation.z = Math.sin(ft * 8.5) * 0.16;
  }

  // ---------------- map layer ----------------
  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    ctx.hud.addMapLayer((g, W2M, S, big) => {
      const k = S / 360;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const s of stalls) {
        const [x, y] = W2M(s.x, s.z);
        g.fillStyle = '#ffd54a';
        g.strokeStyle = '#000'; g.lineWidth = 1.5 * k;
        g.beginPath(); g.arc(x, y, (big ? 6 : 5) * k, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#000'; g.font = 'bold ' + Math.round(8 * k + 2) + 'px sans-serif';
        g.fillText('V', x, y + 0.5);
      }
      for (const p of patches) {
        if (!p.live) continue;
        const [x, y] = W2M(p.x, p.z);
        g.fillStyle = 'rgba(210,70,55,0.85)';
        g.beginPath(); g.arc(x, y, 2.2 * k + 1, 0, Math.PI * 2); g.fill();
      }
      if (job) {
        const [x, y] = W2M(job.sc.x, job.sc.z);
        const r = (big ? 7 : 6) * k * (1 + 0.25 * Math.sin(ft * 6));
        g.fillStyle = '#ff4433';
        g.strokeStyle = '#000'; g.lineWidth = 2 * k;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#000'; g.font = 'bold ' + Math.round(9 * k + 2) + 'px sans-serif';
        g.fillText('!', x, y + 0.5);
      }
      if (biz) {
        const [x, y] = W2M(biz.stall.x, biz.stall.z);
        const r = (big ? 8 : 6) * k * (1 + 0.2 * Math.sin(ft * 5));
        g.fillStyle = '#ffd54a';
        g.strokeStyle = '#000'; g.lineWidth = 2 * k;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#000'; g.font = 'bold ' + Math.round(9 * k + 2) + 'px sans-serif';
        g.fillText('$', x, y + 0.5);
      }
    });
  }

  // ---------------- key ----------------
  function key(e) {
    if (e.code !== 'KeyX' || e.repeat) return false;
    if (!ctx.state.started || ctx.state.paused) return false;
    if (biz) { endBiz(false); return true; }
    // item 18: no NEW nail business while a story mission runs (missionBusy/storyOn also
    // blocks the ambient summoner in update). Placed before the job branch so a frozen
    // job cannot spam distance toasts over the story HUD either.
    if (storyOn()) { toast('Đang làm nhiệm vụ cốt truyện — việc bắt đinh/mở tiệm để sau', 'Story mission in progress — nail busts and stalls can wait', '#ffb74d'); return true; }
    if (job) {
      const pd = Math.hypot(ps.x - job.sc.x, ps.z - job.sc.z);
      toast('Tên rải đinh còn cách ' + Math.round(pd) + 'm — tóm nó lại!',
        'The scatterer is ' + Math.round(pd) + 'm away — catch him!', '#ff7043');
      return true;
    }
    const st = nearestStall(6);
    if (st) {
      if (flat) {
        toast('Đang ở tiệm vá xe — dừng xe lại để vá (30.000₫)',
          'You are at the patch stall — stop to get patched (30,000₫)', '#ffd54a');
      } else {
        startBiz(st);
      }
      return true;
    }
    if (cdT > 0) { toast('Bình tĩnh đã… còn ' + Math.ceil(cdT) + 's', 'Hold on… ' + Math.ceil(cdT) + 's left', '#ffb74d'); return true; }
    if (missionBusy()) { toast('Đang có nhiệm vụ khác — xong việc rồi hẵng bắt đinh', 'Finish the current mission first', '#ffb74d'); return true; }
    return summonJob(true);
  }

  // small test/debug handle — GH === ctx
  ctx.nails = {
    get job() { return job ? { x: job.sc.x, z: job.sc.z } : null; },
    get livePatches() { let n = 0; for (const p of patches) if (p.live) n++; return n; },
    get patchList() { const r = []; for (const p of patches) if (p.live) r.push({ x: p.x, z: p.z }); return r; },
    get stalls() { return stalls.map((s) => ({ x: s.x, z: s.z })); },
    get flat() { return flat; },
    get biz() { return biz ? { served: biz.served, money: biz.money, t: biz.t } : null; },
    get busts() { return save.busts; },
  };

  return {
    id: 'nails',
    key,
    start() {
      clearJob();
      if (biz) { for (const c of biz.custs) disposePerson(c.p); biz = null; }
      flat = false; repairT = 0; noMoneyT = 0; cdT = 0;
      wasStoryOn = false;
      ambT = AMBIENT_MIN + Math.random() * (AMBIENT_MAX - AMBIENT_MIN);
      clearPatches();
    },
    update,
    frame,
    helpTitle: ['Rải đinh & tiệm vá xe', 'Nail scatterers & patch stalls'],
    help: [
      { key: 'X', vi: 'Triệu tên rải đinh để tóm; đứng gần tiệm VÁ XE thì X để MỞ TIỆM vá xe riêng (bị công an để ý)', en: 'Summon a nail scatterer to bust; stand near a VÁ XE stall and X opens YOUR patch stall (police notice)' },
      { key: 'F', vi: 'Đấm / húc xe vào tên rải đinh để tóm (thưởng 150.000₫)', en: 'Punch or ram the scatterer to bust him (150,000₫ reward)' },
      { key: '—', vi: 'Dính đinh? Xe chậm và chao đảo — dừng 1.5s ở tiệm vá xe, trả 30.000₫', en: 'Flat tyre? The bike crawls and wobbles — stop 1.5s at a patch stall, pay 30,000₫' },
    ],
  };
}