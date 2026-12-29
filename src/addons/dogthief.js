// src/addons/dogthief.js — TRỘM CHÓ (dog-napping side mission, key Z)
// A thief on a scooter snatches a grandma's dog in the Old Quarter. Chase him
// through the alleys (he weaves and throws boxes), while the whole village
// comes after him with sticks and flying sandals. Tackle the thief, walk the
// dog back to its owner, get paid. Comedy only — nobody gets hurt, seriously.
// State: localStorage hanoi36_dogthief {runs, caught, failed, bestSec}.
import { getLib } from '../world/35_chars.js';
// VIEC 2026-12-26: hết cột sáng — điểm trả chó dùng cờ waymark.js chung
import { makeFlag, makePaint, kerbSpot } from './waymark.js';
import { makePolicy, edgeMark } from './streetpolicy.js';
// VIEC code72: roadside job colour + one-route/one-needle arbitration
import { GUIDE_COL, setGuide, clearGuide, isGuide } from './guide.js';
import { drawIcon } from './mapicons.js';
import { createMuon } from './muon_xe.js';
// VIEC code155 #3: real cub-style bike + seated thief instead of a floating
// box rider (same pattern as nails.js).
import { upgradeScooter } from '../world/36_scooter.js';
import { seatRider, spokeBikeWheels } from './biker.js';

const SAVE_KEY = 'hanoi36_dogthief';
const REWARD = 40000;           // base reward, + speed bonus up to +30k (below a story mission)
const CHASE_TIME = 110;         // seconds before the thief escapes
const FAR_TIME = 6;             // seconds the thief may stay >150 m away
const COOLDOWN = 75;            // seconds between runs
const THIEF_V = 8.6;            // thief scooter m/s (player scooter: 28)
const VILLAGER_V = 5.2;         // villagers are slower but numerous & angry

const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';

const FEED_CAUGHT = [
  'Bắt xong trộm chó phố cổ! Nó chạy chưa hết phố thì cả làng đã đuổi kịp, tay gậy tay dép tổ ong… Cún con về nhà, bà chủ thưởng ' + fmtVND(REWARD) + '. Bình luận: "dép tổ ong - vũ khí tối cao"',
  'Dog thief caught in the Old Quarter! He sped off on a scooter and the whole village chased him with sticks and sandals. Puppy home safe, grandma paid ' + fmtVND(REWARD) + '. Comments: "sandals, the ultimate weapon"',
];
const FEED_FAIL = [
  'Trộm chó chạy thoát mất rồi… Cún vẫn nằm trong lồng sau xe nó. Cả làng đi dép tổ ong về tay không. Lần sau chạy nhanh hơn nhé thằng em!',
  'The dog thief got away… the puppy is still in his scooter cage and the village went home empty-handed. Next time, drive faster!',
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
  const charLib = getLib();   // loaded by main.js before addons; null -> box figures
  const muon = createMuon(ctx);

  // ---------------- persistence ----------------
  let save = { runs: 0, caught: 0, failed: 0, bestSec: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && typeof s === 'object') Object.assign(save, s);
  } catch { /* fresh save */ }
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* full */ } };

  const root = new THREE.Group();
  root.name = 'dogthief';
  ctx.scene.add(root);

  // ---------------- shared geometry / materials ----------------
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const sph = new THREE.SphereGeometry(0.5, 10, 8);
  const lam = (c, e, ei) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0, emissiveIntensity: ei || 0 });
  const M = {
    dark: lam(0x202326), grey: lam(0x80868e), skin: lam(0xd99a5b),
    thief: lam(0x37474f), cage: lam(0x9aa0a6), dog: lam(0xa57130),
    dogDark: lam(0x6d4520), gold: lam(0xffd54a, 0xffd54a, 0.9),
    box: lam(0xc49a6c), sandal: lam(0x2f6db5), stick: lam(0x7a5230),
    red: lam(0xb5453c), white: lam(0xeeeeea),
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
  function makeDog() {
    const g = new THREE.Group();
    part(g, box, M.dog, 0.26, 0.24, 0.5, 0, 0.3, 0);            // body
    part(g, box, M.dogDark, 0.2, 0.18, 0.2, 0, 0.46, 0.28);     // head
    part(g, box, M.dogDark, 0.06, 0.1, 0.04, -0.07, 0.58, 0.28);// ears
    part(g, box, M.dogDark, 0.06, 0.1, 0.04, 0.07, 0.58, 0.28);
    const tail = part(g, box, M.dog, 0.05, 0.05, 0.22, 0, 0.4, -0.3);
    tail.name = 'tail';
    for (const [x, z] of [[-0.09, 0.16], [0.09, 0.16], [-0.09, -0.16], [0.09, -0.16]])
      part(g, box, M.dogDark, 0.07, 0.18, 0.07, x, 0.09, z);    // legs
    return g;
  }
  function makeCage() {
    const g = new THREE.Group();
    part(g, box, M.cage, 0.5, 0.04, 0.6, 0, 0, 0);              // floor
    for (let i = 0; i < 5; i++)
      part(g, box, M.cage, 0.03, 0.4, 0.03, -0.22 + i * 0.11, 0.2, 0.28);  // bars front
    for (let i = 0; i < 5; i++)
      part(g, box, M.cage, 0.03, 0.4, 0.03, -0.22 + i * 0.11, 0.2, -0.28);
    part(g, box, M.cage, 0.5, 0.03, 0.6, 0, 0.41, 0);           // top
    return g;
  }
  function makeFigure(shirt) {   // fallback person when the character lib is missing
    const g = new THREE.Group();
    part(g, box, M.dark, 0.3, 0.8, 0.2, 0, 0.4, 0);
    part(g, box, shirt || M.red, 0.4, 0.55, 0.24, 0, 1.08, 0);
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
    // char.dispose() frees per-char buffers; a hat adds fresh geometry per
    // spawn that would leak GPU-side, so free it here too.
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
  const idxOf = (n) => (n.i !== undefined ? n.i : R.nodes.indexOf(n));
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
      if (city.groundY && Math.abs(city.groundY(x, z) || 0) > 0.6) continue;   // no bridge decks
      return { x, z, sx, sz, heading: Math.atan2(ux, uz), edge: e, ia: e.a, ib: e.b };
    }
    return null;
  }

  // ---------------- mission state ----------------
  let m = null;            // active run
  let cdT = 0;             // cooldown seconds until the next run
  let ft = 0;              // frame clock (pulses, no per-frame allocs)
  let lastAttack = 0;
  let farT = 0;
  let hintT = 0;
  let tackleT = 0;

  // item 18 (story quiet): a running story mission must not be interrupted by
  // world events — no new runs, and any in-flight chase freezes until the story ends.
  const storyOn = () => { try { return !!(ctx.story && ctx.story.isActive && ctx.story.isActive()); } catch { return false; } };
  const pol = makePolicy(ctx);   // code57 VIEC #1: mission/Grap/dialog gate
  const missionBusy = () => storyOn() || pol.missionBusy();
  const busy = () => !!m || missionBusy() || ps.dead || cdT > 0;

  // thrown-box pool (obstacles) and sandal pool (village weapons) — built once
  const obstacles = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    part(g, box, M.box, 0.5, 0.4, 0.5, 0, 0.2, 0);
    g.visible = false; root.add(g);
    obstacles.push({ g, live: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rest: 0 });
  }
  const sandals = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    part(g, box, M.sandal, 0.13, 0.05, 0.3, 0, 0.03, 0);
    g.visible = false; root.add(g);
    sandals.push({ g, live: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0 });
  }
  // owner marker (return phase) — VIEC round 2: bỏ disc vàng, chỉ còn cờ waymark
  const beacon = new THREE.Group();
  let mark = null;   // cờ hoặc vạch sơn, thêm khi tóm được trộm
  beacon.visible = false; root.add(beacon);
  function clearMark() { if (mark) { root.remove(mark); mark = null; } }

  function throwBox(fromX, fromZ, tx, tz) {
    for (const o of obstacles) {
      if (o.live) continue;
      o.live = true; o.rest = 0;
      o.x = fromX; o.y = 1.1; o.z = fromZ;
      const dx = tx - fromX, dz = tz - fromZ;
      const d = Math.hypot(dx, dz) || 1;
      const v = Math.min(9, d * 1.4);
      o.vx = dx / d * v; o.vz = dz / d * v; o.vy = 2.6;
      o.g.visible = true;
      return;
    }
  }
  function throwSandal(fromX, fromZ, tx, tz) {
    for (const s of sandals) {
      if (s.live) continue;
      s.live = true; s.t = 0;
      s.x = fromX; s.y = 1.4; s.z = fromZ;
      const dx = tx - fromX, dz = tz - fromZ;
      const d = Math.hypot(dx, dz) || 1;
      const v = Math.min(11, 3 + d);
      s.vx = dx / d * v; s.vz = dz / d * v; s.vy = 3.2;
      s.g.visible = true;
      return;
    }
  }

  // ---------------- run lifecycle ----------------
  function clearRun() {
    if (!m) return;
    for (const p of m.people) disposePerson(p);
    for (const o of m.objs) if (o.parent) o.parent.remove(o);
    for (const o of obstacles) { o.live = false; o.g.visible = false; }
    for (const s of sandals) { s.live = false; s.g.visible = false; }
    beacon.visible = false;
    clearMark();
    m = null;
    pol.release();
  }
  function endRun(result) {
    if (!m) return;
    const tookSec = m.t;
    if (result === 'done') {
      const bonus = Math.max(0, Math.round((1 - tookSec / 60) * 30000));
      const total = REWARD + bonus;
      ps.money = (ps.money || 0) + total;
      toast('Cún con được về nhà! Bà chủ thưởng ' + fmtVND(total), 'Puppy home safe! Grandma pays ' + fmtVND(total), '#8f8');
      feed(FEED_CAUGHT[0], FEED_CAUGHT[1], 'dogthief');
      save.caught++;
      if (ctx.hoso && ctx.hoso.add) ctx.hoso.add('dog', 'Vụ trộm chó ở phố cổ — tóm được tên trộm, cún con về nhà', 'Old Quarter dog snatch — thief caught, puppy home safe');
      if (!save.bestSec || tookSec < save.bestSec) save.bestSec = Math.round(tookSec);
    } else {
      toast('Trộm chó chạy thoát rồi…', 'The dog thief got away…', '#ff9d5c');
      feed(FEED_FAIL[0], FEED_FAIL[1], 'dogthief');
      save.failed++;
    }
    clearRun();
    cdT = COOLDOWN;
    persist();
  }

  function startRun() {
    const spot = findSpot(14, 44, 'kerb');
    if (!spot) {
      toast('Ra gần đường phố đã thì mới đuổi kịp trộm chứ…', 'Stand near a street to catch the snatch in progress…', '#ff9d5c');
      return false;
    }
    if (!pol.claim('dogthief', true)) {
      toast('Xong vụ đang dở kia đã nhé.', 'Finish the one going on first.', '#ffb74d');
      return false;
    }
    const people = [], objs = [];
    // the victim's grandma, mid-protest at the kerb
    const owner = spawnPerson('stand', { shirt: 0x5a3d6e });
    owner.group.position.set(spot.sx, 0, spot.sz);
    owner.group.rotation.y = spot.heading + Math.PI;
    root.add(owner.group); people.push(owner);
    // thief on a scooter with the caged puppy, right where the snatch happened
    const tx = spot.x, tz = spot.z;
    const scoot = makeScooter(M.thief);
    scoot.position.set(tx, 0, tz);
    const cage = makeCage();
    cage.position.set(0, 0.66, -1.0);   // VIEC code155: behind the rear wheel of the cub clone
    cage.userData.bikeRider = true;     // survive the upgradeScooter swap
    scoot.add(cage);
    const dog = makeDog();
    dog.scale.setScalar(0.8);
    dog.position.set(0, 0.04, 0);
    cage.add(dog);
    // borrowed Shiba (assets/muon/shiba.glb) replaces the box puppy once it
    // loads; scale 0.6 keeps it inside the cage (0.4 m inner height) and the
    // trot bob below (return phase) is unchanged — no sliding
    muon.get('shiba', (sh) => {
      if (!sh) return;
      dog.clear();
      sh.scale.setScalar(0.6);
      sh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      dog.add(sh);
    });
    root.add(scoot); objs.push(scoot);
    // VIEC code155 #3: thief rides ON the scooter (local child, tagged so the
    // bike swap keeps him); 0.42/-0.20 is the box-bike seat fallback.
    const driver = spawnPerson('drive', { shirt: 0x263238 });
    driver.group.position.set(0, 0.42, -0.20);
    driver.group.userData.bikeRider = true;
    scoot.add(driver.group); people.push(driver);
    upgradeScooter(THREE, scoot, 'cub', {
      color: 0x37474f, lod: '', keepMats: true,
      onSwap: (g) => {
        seatRider(THREE, g, driver.char);
        spokeBikeWheels(THREE, g);   // code155 r2 #3: spoked wheels, not black blobs
      },
    });
    // the whole village answers the call (sticks in hand, sandals loaded)
    const nv = ctx.lowfx ? 4 : 8;
    const villagers = [];
    for (let i = 0; i < nv; i++) {
      const v = spawnPerson('run', null);
      const a = (i / nv) * Math.PI * 2;
      v.group.position.set(tx + Math.sin(a) * 9, 0, tz + Math.cos(a) * 9);
      root.add(v.group); people.push(v);
      const stick = new THREE.Mesh(box, M.stick);
      stick.scale.set(0.05, 1.1, 0.05);
      stick.position.set(0.3, 1.05, 0.1);
      stick.rotation.x = -0.5;
      v.group.add(stick);            // shared geo — removed together with the person
      villagers.push({ p: v, stick, ph: Math.random() * 6.28, nextFlip: 2 + Math.random() * 4 });
    }
    // thief road-graph state: he starts on the spot's own edge, riding away
    // from the player (from = nearer node, node = the one he flees toward)
    const a0 = R.nodes[spot.ia], b0 = R.nodes[spot.ib];
    const da = Math.hypot(a0.x - ps.x, a0.z - ps.z);
    const db = Math.hypot(b0.x - ps.x, b0.z - ps.z);
    const from = da < db ? spot.ia : spot.ib;
    const to = da < db ? spot.ib : spot.ia;
    const na = R.nodes[from], nb = R.nodes[to];
    const ex = nb.x - na.x, ez = nb.z - na.z;
    const L0 = (Math.hypot(ex, ez) || 1);
    const tt0 = Math.max(0.05, Math.min(0.95,
      ((spot.x - na.x) * ex + (spot.z - na.z) * ez) / (L0 * L0)));
    const awayH = Math.atan2(spot.x - ps.x, spot.z - ps.z);
    m = {
      phase: 'chase', t: 0, spot, people, objs, villagers,
      owner, driver, scooter: scoot, cage, dog,
      th: { x: tx, z: tz, h: awayH, v: THIEF_V, node: to, from, tt: tt0 },
      nextThrow: 2.5 + Math.random() * 2,
    };
    save.runs++; persist();
    toast('Trộm chó vừa bắt cún của bà Nga giữa phố! Đuổi theo mau!', 'A dog thief just grabbed grandma Nga\'s puppy!!! Chase him!', '#ff5544');
    if (ctx.audio && ctx.audio.honk) { try { ctx.audio.honk(); } catch { /* muted */ } }
    return true;
  }

  // ---------------- chase simulation ----------------
  function pickNextNode(th) {
    // flee toward the neighbour node farthest from the player (+ noise so the
    // route is never the same twice)
    const list = adj[th.node];
    if (!list || !list.length) return;
    let best = -1, bestScore = -1e9;
    for (const ni of list) {
      const n = R.nodes[ni];
      if (!n) continue;
      const dp = Math.hypot(n.x - ps.x, n.z - ps.z);
      const score = dp + Math.random() * 34;
      if (score > bestScore) { bestScore = score; best = ni; }
    }
    if (best >= 0 && best !== th.node) { th.from = th.node; th.node = best; th.tt = 0; }
  }
  function moveThief(th, dt) {
    const a = R.nodes[th.from], b = R.nodes[th.node];
    if (!a || !b) { pickNextNode(th); return; }
    const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    th.tt += th.v * dt / L;
    if (th.tt >= 1) { th.from = th.node; pickNextNode(th); th.tt = 0; return; }
    const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
    const weave = Math.sin(m.t * 2.3 + 1.7) * 1.25;      // lazy zigzag across the lane
    th.x = a.x + (b.x - a.x) * th.tt - uz * weave;
    th.z = a.z + (b.z - a.z) * th.tt + ux * weave;
    th.h = Math.atan2(ux, uz);
  }
  function doCatch(how) {
    const th = m.th;
    m.phase = 'return';
    // puppy freed: un-parent the cage, drop the dog on the road
    root.remove(m.scooter); m.objs.length = 0;
    m.cage.position.set(th.x + 1.2, 0.3, th.z + 0.6);
    m.cage.rotation.z = 0.4;
    root.add(m.cage); m.objs.push(m.cage);
    m.dog.position.set(th.x - 0.8, 0, th.z - 0.4);
    root.add(m.dog); m.objs.push(m.dog);
    // scooter on its side, driver sitting in the gutter contemplating life
    m.scooter.rotation.z = 1.35;
    m.scooter.position.set(th.x + 0.6, 0.1, th.z);
    root.add(m.driver.group);   // VIEC code155: un-parent from the fallen scooter
    m.driver.group.position.set(th.x - 0.6, 0.35, th.z + 0.8);
    m.driver.group.rotation.x = -1.25;
    if (how === 'village') toast('Cả làng ập tới tóm gọn tên trộm!', 'The whole village tackled him!', '#8f8');
    else toast('Tóm được trộm chó rồi! Cún con được tự do… giờ đưa bé về với bà chủ.', 'Dog thief caught! Puppy is free… now walk her home.', '#8f8');
    if (ctx.audio && ctx.audio.impact) { try { ctx.audio.impact('ped', 6); } catch { /* muted */ } }
    beacon.position.set(m.spot.sx, 0, m.spot.sz);
    beacon.visible = true;
    clearMark();
    // VIEC 2026-12-26: cờ bên lề (spot.sx/sz đã là mép đường); fallback vạch sơn
    // VIEC code72: dog-theft is a roadside job — cam đỏ, không vàng (vàng = nhiệm vụ)
    const ks = ctx.city ? kerbSpot(ctx.city, m.spot.sx, m.spot.sz) : null;
    if (ks) {
      mark = makeFlag(THREE, GUIDE_COL.side.hex);
      mark.position.set(ks.x, 0, ks.z);
    } else {
      mark = makePaint(THREE, GUIDE_COL.side.hex);
      mark.position.set(m.spot.sx, 0, m.spot.sz);
    }
    root.add(mark);
    hintT = 0;
  }
  function update(h) {
    // VIEC code72: an active dog run claims the roadside-job slot (prio 2)
    if (m) setGuide('dog'); else clearGuide('dog');
    if (storyOn()) return;   // item 18: quiet hold — chase and cooldown freeze during story missions
    if (cdT > 0) cdT -= h;
    if (!m) return;
    m.t += h;
    const th = m.th;
    // animate everyone once per step
    for (const p of m.people) if (p.char) p.char.update(h);
    if (m.phase === 'chase') {
      // thief ramps up slightly over the first minute, then gives up speed
      th.v = THIEF_V + Math.min(2.2, m.t * 0.05);
      moveThief(th, h);
      m.scooter.position.set(th.x, 0, th.z);
      m.scooter.rotation.y = th.h;
      m.scooter.rotation.z = Math.sin(m.t * 5.1) * 0.06;   // wobble on two wheels
      // VIEC code155 #3: driver is a local child of the scooter — no world placement
      // thrown obstacles
      m.nextThrow -= h;
      if (m.nextThrow <= 0 && Math.hypot(th.x - ps.x, th.z - ps.z) < 34) {
        const bx = th.x - Math.sin(th.h) * 2.5, bz = th.z - Math.cos(th.h) * 2.5;
        throwBox(bx, bz, bx - Math.sin(th.h) * 6, bz - Math.cos(th.h) * 6);
        m.nextThrow = 3.5 + Math.random() * 3;
      }
      // village: trail behind, or converge when the player corners him
      const pd = Math.hypot(ps.x - th.x, ps.z - th.z);
      const cornered = pd < 15;
      let near = 0;
      for (let i = 0; i < m.villagers.length; i++) {
        const v = m.villagers[i], g = v.p.group;
        let tx2, tz2, sp;
        if (cornered) {
          tx2 = th.x; tz2 = th.z; sp = 6.6;
        } else {
          const back = 3 + i * 1.5;
          const side = Math.sin(m.t * 1.4 + v.ph) * 2.2;
          tx2 = th.x - Math.sin(th.h) * back + Math.cos(th.h) * side;
          tz2 = th.z - Math.cos(th.h) * back - Math.sin(th.h) * side;
          sp = VILLAGER_V + (i % 3) * 0.4;
        }
        const dx = tx2 - g.position.x, dz = tz2 - g.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.4) {
          const step = Math.min(d, sp * h);
          g.position.x += dx / d * step;
          g.position.z += dz / d * step;
          g.rotation.y = Math.atan2(dx, dz);
        }
        if (v.p.char && v.p.char.setSpeed) v.p.char.setSpeed(sp);
        if (Math.hypot(g.position.x - th.x, g.position.z - th.z) < 2.1) near++;
        // sandals fly when the thief is in range
        v.nextFlip -= h;
        if (v.nextFlip <= 0) {
          if (Math.hypot(g.position.x - th.x, g.position.z - th.z) < 26)
            throwSandal(g.position.x, g.position.z, th.x, th.z);
          v.nextFlip = 4 + Math.random() * 6;
        }
      }
      // tackle: villagers swarm a cornered thief
      if (near >= 3 && cornered) {
        tackleT += h;
        if (tackleT > 1.1) { doCatch('village'); return; }
      } else tackleT = Math.max(0, tackleT - h * 2);
      // player catch: ram him or punch him
      const pspd = ps.speed || 0;   // NOTE: ps.vx/vz are NOT synced while riding — speed is
      const swing = (ps.attackT || 0) > lastAttack + 0.05 && ps.onFoot;
      lastAttack = ps.attackT || 0;   // attackT counts down: a running max swallowed every punch after the first
      if (pd < 2.6 && !ps.onFoot && pspd > 4.5) { doCatch('ram'); return; }
      if (pd < 2.3 && swing) { doCatch('punch'); return; }
      // fail conditions
      if (pd > 150) farT += h; else farT = 0;
      if (m.t > CHASE_TIME || farT > FAR_TIME || ps.dead) { endRun('fail'); return; }
      // periodic distance hints
      hintT -= h;
      if (hintT <= 0) {
        hintT = 7;
        toast('Tên trộm còn cách ' + Math.round(pd) + ' m — nó đang lạng lách!', 'Thief is ' + Math.round(pd) + ' m away — he is zigzagging!', '#ffd54a');
      }
    } else if (m.phase === 'return') {
      // puppy trots behind the player; walk her home
      const fx = Math.sin(ps.heading || 0), fz = Math.cos(ps.heading || 0);
      const gx = ps.x - fx * 1.4, gz = ps.z - fz * 1.4;
      const k = 1 - Math.exp(-5 * h);
      m.dog.position.x += (gx - m.dog.position.x) * k;
      m.dog.position.z += (gz - m.dog.position.z) * k;
      m.dog.position.y = Math.abs(Math.sin(m.t * 9)) * 0.12;
      m.dog.rotation.y = Math.atan2(ps.x - m.dog.position.x, ps.z - m.dog.position.z);
      const od = Math.hypot(ps.x - m.spot.sx, ps.z - m.spot.sz);
      if (od < 3.5) { endRun('done'); return; }
      if (ps.dead) { endRun('fail'); return; }
      hintT -= h;
      if (hintT <= 0) {
        hintT = 8;
        toast('Bà chủ còn cách ' + Math.round(od) + ' m — cún sủa không ngừng!', 'Grandma is ' + Math.round(od) + ' m away — the puppy won\'t stop barking!', '#ffd54a');
      }
    }
    // obstacles + sandals: shared ballistic update for both phases
    for (const o of obstacles) {
      if (!o.live) continue;
      if (o.rest > 0) {
        o.rest += h;
        if (o.rest > 7) { o.live = false; o.g.visible = false; continue; }
      } else {
        o.vy -= 14 * h;
        o.x += o.vx * h; o.y += o.vy * h; o.z += o.vz * h;
        o.g.rotation.y += 7 * h;
        if (o.y <= 0.2) { o.y = 0.2; o.rest = 0.01; o.vx = o.vz = 0; }
      }
      o.g.position.set(o.x, o.y, o.z);
      // a landed box is a trap for anyone moving fast
      if (m.phase === 'chase' && o.rest > 0 && o.rest < 6) {
        const d = Math.hypot(ps.x - o.x, ps.z - o.z);
        const pspd = ps.speed || 0;
        if (d < 1.5 && pspd > 1.5) {
          const v = ps.vehicle;
          if (v && v.state) v.state.speed *= 0.45;
          ps.speed = (ps.speed || 0) * 0.45;
          const ux = d > 0.01 ? (o.x - ps.x) / d : 1, uz = d > 0.01 ? (o.z - ps.z) / d : 0;
          o.vx = ux * 5; o.vz = uz * 5; o.vy = 2.2; o.rest = 0;
          toast('Vấp phải thùng bìa tên trộm ném lại!', 'Tripped over the thief\'s cardboard box!', '#ff9d5c');
          if (ctx.audio && ctx.audio.impact) { try { ctx.audio.impact('ped', 5); } catch { /* muted */ } }
        }
      }
    }
    for (const s of sandals) {
      if (!s.live) continue;
      s.t += h;
      s.vy -= 12 * h;
      s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
      s.g.rotation.x += 11 * h; s.g.rotation.z += 7 * h;
      if (s.y <= 0.05 || s.t > 4) { s.live = false; s.g.visible = false; continue; }
      s.g.position.set(s.x, s.y, s.z);
    }
  }

  // ---------------- frame: pure visuals, no allocation ----------------
  function frame(dt) {
    ft += dt;
    if (m && m.phase === 'chase') {
      for (const v of m.villagers)
        v.stick.rotation.x = -0.5 + Math.sin(ft * 9 + v.ph) * 0.7;   // brandish!
    }
    if (m && m.phase === 'return') {
      const tail = m.dog.getObjectByName('tail');
      if (tail) tail.rotation.y = Math.sin(ft * 14) * 0.7;   // happy tail
      // VIEC code107 #3: the borrowed Shiba's front legs swing while trotting
      // (split_shiba.py cuts leg_l/leg_r nodes pivoted at the shoulders)
      const swing = Math.sin(ft * 10) * 0.3;
      const ll = m.dog.getObjectByName('leg_l');
      const lr = m.dog.getObjectByName('leg_r');
      if (ll) ll.rotation.x = swing;
      if (lr) lr.rotation.x = -swing;
      // villagers cheer around the fallen thief
      for (const v of m.villagers) {
        const g = v.p.group;
        g.position.y = Math.abs(Math.sin(ft * 6 + v.ph)) * 0.25;
      }
    }
  }

  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    ctx.hud.addMapLayer((g, W2M, S, big) => {
      if (!m) return;
      g.save();                       // VIEC code72: alpha changes stay inside this layer
      const k = S / 360;
      if (m.phase === 'chase') {
        const [x0, y0] = W2M(m.th.x, m.th.z);
        // VIEC #1: edge-clamped dot + arrow + metres when it leaves the small map.
        // VIEC code72: arrow+metres only while this job wins the referee; colour = side job
        const em = isGuide('dog')
          ? edgeMark(g, S, x0, y0, GUIDE_COL.side.css, k,
            Math.round(Math.hypot(m.th.x - ps.x, m.th.z - ps.z)))
          : { x: x0, y: y0 };
        const x = em.x, y = em.y;
        const r = (big ? 6 : 7) * k * (1 + 0.25 * Math.sin(ft * 6));
        if (!isGuide('dog')) g.globalAlpha = 0.45;
        // VIEC code72: side-job "!" badge instead of a coloured dot
        drawIcon(g, 'side', x, y, r, null, true);
      } else if (m.phase === 'return') {
        const [x0, y0] = W2M(m.spot.sx, m.spot.sz);
        // VIEC code72: return guide takes the roadside-job orange-red;
        // arrow+metres only while this job wins, faint dot otherwise
        const em = isGuide('dog')
          ? edgeMark(g, S, x0, y0, GUIDE_COL.side.css, k,
            Math.round(Math.hypot(m.spot.sx - ps.x, m.spot.sz - ps.z)))
          : { x: x0, y: y0 };
        const x = em.x, y = em.y;
        const r = (big ? 6 : 7) * k * (1 + 0.25 * Math.sin(ft * 6));
        if (!isGuide('dog')) g.globalAlpha = 0.45;
        // VIEC code72: same side-job "!" badge on the way back
        drawIcon(g, 'side', x, y, r, null, true);
      }
      g.restore();
    });
  }

  // phím Z và app điện thoại dùng chung: không nhận được thì phải nói vì sao
  function take() {
    if (m) toast('Đang đuổi dở một vụ rồi, bắt cho xong đã', 'Finish the case you are on first', '#9ad0ff');
    else if (missionBusy()) toast('Đang dở nhiệm vụ, xong rồi hẵng đi bắt trộm chó', 'Finish the current mission first', '#9ad0ff');
    else if (cdT > 0) toast('Bình tĩnh đã… còn ' + Math.ceil(cdT) + ' giây nữa mới có vụ trộm mới', 'Hold on… a new snatch needs ' + Math.ceil(cdT) + ' s', '#9ad0ff');
    if (busy()) return true;
    return startRun();
  }
  function key(e) {
    if (e.code !== 'KeyZ' || e.repeat) return false;
    if (!ctx.state || !ctx.state.started || ctx.state.paused) return false;
    return take();
  }

  // small test/debug handle — GH === ctx (same idea as the wheelie addon's GH.wheelie)
  ctx.dogthief = {
    get active() { return !!m; },
    get phase() { return m ? m.phase : null; },
    get thief() { return m ? { x: m.th.x, z: m.th.z } : null; },
    get owner() { return m ? { x: m.owner.group.position.x, z: m.owner.group.position.z } : null; },
    get cdT() { return cdT; },
    get caught() { return save.caught; },
  };

  return {
    id: 'dogthief',
    key,
    start() {
      m = null; cdT = 0;
      // phone app — no street spot, so Q/E/B stay free (VIEC code12)
      const ph = (ctx.addons || []).find((a) => a.id === 'phone');
      if (ph && typeof ph.registerApp === 'function') {
        try { ph.registerApp({ id: 'dogthief', icon: '🐕', vi: 'Bắt trộm chó', en: 'Catch dog thieves', bg: 'linear-gradient(135deg,#6d4c41,#3e2723)', open: () => { take(); } }); } catch { /* optional */ }
      }
    },
    update, frame,
    helpTitle: ['Bắt trộm chó', 'Dog thief'],
    help: [
      // LOI: help said +300k but REWARD is 40k (+ up to 30k speed bonus) — tell the truth
      { key: 'Z', vi: 'Nhận vụ trộm chó: bắt tên trộm, đưa cún về bà chủ (+40.000₫, nhanh còn thưởng thêm)', en: 'Take the dog-theft case: catch the thief, walk the puppy home (+40,000₫, speed bonus)' },
      { key: 'F', vi: 'Tông xe hoặc đấm/đá tên trộm để tóm gọn — hoặc để cả làng xúm lại', en: 'Ram or punch/kick the thief — or let the whole village swarm him' },
    ],
  };
}