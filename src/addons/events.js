// events.js — random dynamic street events around the player (Hanoi flavour).
// At most one event at a time, spawned 40–160 m away on/next to a road
// (never in water or inside colliders), with an in-world marker, a minimap
// dot (hud.addMapLayer), a toast, a reward and a clean despawn:
//   snatch   "Cướp giật!"         chase the bag snatcher, knock him down (ram,
//                                 or F/G within 2.4 m), bring the bag back
//   crash    "Tai nạn giao thông" stay next to the injured rider 5 s (call 115)
//   stalled  "Xe chết máy"        stay next to the dead scooter at the kerb 4 s
//   puppet   "Múa rối nước"       19:00–22:00 on Hoàn Kiếm's north-east shore:
//                                 floating stage, puppets, drum + flute loop;
//                                 watch 20 s once per night: stamina + applause, no cash (code48 #6a)
// Ambient layer (not an event slot):
//   walking  "Phố đi bộ"          every 7th in-game day 19:00–24:00 the lake
//                                 promenade gets extra walkers + performers
// No events during an active mission or race, while dead or paused.
// ctx.events exposes debugSpawn(kind) etc. for tests.
import { getLib } from '../world/35_chars.js';
import { makePolicy } from './streetpolicy.js';
import { drawIcon } from './mapicons.js';

const LAKE = { x: 0, z: 0 };
const PROM = { rx: 261, rz: 221 };            // lakeside promenade (lake 250/210, ring road 272/232)
const THEATRE_A = -0.72;                      // NE shore angle (x+, z-)
const STAGE = { x: Math.cos(THEATRE_A) * 250 * 0.93, z: Math.sin(THEATRE_A) * 210 * 0.93 };
const VIEW = { x: Math.cos(THEATRE_A) * PROM.rx, z: Math.sin(THEATRE_A) * PROM.rz };
// VIEC code48 #6a: puppet show pays no cash (stamina + applause instead)
const REWARD = { snatch: 60000, crash: 50000, stalled: 40000, puppet: 0 };
const TIMEOUT = { snatch: 150, crash: 90, stalled: 120 };
const NAMES = {
  snatch: ['Cướp giật!', 'Bag snatcher!'],
  crash: ['Tai nạn giao thông', 'Traffic accident'],
  stalled: ['Xe chết máy', 'Stalled car'],
  puppet: ['Múa rối nước', 'Water puppet show'],
};
const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';
const hourOf = (dayT) => (6 + dayT * 24) % 24;

export function create(ctx) {
  const { THREE } = ctx;
  const city = ctx.city, player = ctx.player;
  if (!city || !player || !city.roads) return null;
  const ps = player.state;
  const R = city.roads;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  const feed = (vi, en) => {
    try { if (ctx.feed && typeof ctx.feed.post === 'function') ctx.feed.post(vi, en); } catch { /* optional */ }
  };
  const charLib = getLib();   // loaded by main.js before addons; null -> box figures

  const root = new THREE.Group();
  root.name = 'street-events';
  ctx.scene.add(root);

  // ---------------- shared geometry / materials ----------------
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const sph = new THREE.SphereGeometry(0.5, 10, 8);
  const cone4 = new THREE.ConeGeometry(0.75, 1, 4);
  const lam = (c, e, ei) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0, emissiveIntensity: ei || 0 });
  const M = {
    red: lam(0xb5453c), blue: lam(0x3d6a96), dark: lam(0x202326), grey: lam(0x80868e),
    white: lam(0xeeeeea), skin: lam(0xd99a5b), bag: lam(0xd02a5a, 0xd02a5a, 0.25),
    hazard: lam(0xffa020, 0xffa020, 0), gold: lam(0xffd54a, 0xffd54a, 0.9),
    lacq: lam(0x8e1b12), roof: lam(0x5a2a16), wood: lam(0x7a5230), dragon: lam(0xe0b020, 0xe0a010, 0.3),
    green: lam(0x2e7d32), lantern: lam(0xff4030, 0xff5030, 1.2), car: lam(0xc8ccd2),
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
    part(g, box, shirt || M.blue, 0.4, 0.55, 0.24, 0, 1.08, 0);
    part(g, sph, M.skin, 0.22, 0.22, 0.22, 0, 1.5, 0);
    return g;
  }
  const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), M.gold);
  marker.scale.set(1, 1.6, 1);
  marker.visible = false;
  root.add(marker);
  const bagMesh = new THREE.Mesh(box, M.bag);
  bagMesh.scale.set(0.38, 0.3, 0.16);
  // VIEC code50 #3: help-event progress bar (push the scooter / call 115),
  // bottom-centre where nothing else lives; hidden unless a help event runs
  const pwrap = document.createElement('div');
  pwrap.id = 'ev-prog';
  pwrap.style.cssText = 'position:fixed;left:50%;bottom:112px;transform:translateX(-50%);' +
    'width:230px;display:none;z-index:30;pointer-events:none;text-align:center;' +
    'font:600 13px system-ui,sans-serif;color:#ffd54a;text-shadow:0 1px 2px #000';
  const plabel = document.createElement('div');
  const ptrack = document.createElement('div');
  ptrack.style.cssText = 'height:8px;border-radius:4px;background:rgba(0,0,0,.5);overflow:hidden;margin-top:3px';
  const pfill = document.createElement('div');
  pfill.style.cssText = 'height:100%;width:0%;background:#ffd54a;transition:width .1s linear';
  ptrack.appendChild(pfill); pwrap.appendChild(plabel); pwrap.appendChild(ptrack);
  // VIEC code60: the bar was built but never added to the page, so it could
  // never show; append it right here.
  document.body.appendChild(pwrap);
  // VIEC code60: live event chip — the spawn toast number went stale the moment
  // the player moved; this one recomputes the metres and names the action every
  // frame (far: distance, near: what to do). Hidden when no event runs.
  const ehint = document.createElement('div');
  ehint.id = 'ev-hint';
  ehint.style.cssText = 'position:fixed;left:50%;bottom:152px;transform:translateX(-50%);' +
    'max-width:70vw;display:none;z-index:30;pointer-events:none;text-align:center;' +
    'background:rgba(0,0,0,.55);border-radius:6px;padding:4px 10px;' +
    'font:600 13px system-ui,sans-serif;color:#ffd54a;text-shadow:0 1px 2px #000';
  document.body.appendChild(ehint);

  // characters: skinned clones from the shared lib (few at a time), disposed on despawn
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
    // char.dispose() only frees the per-char skinned buffers; a hat adds a fresh
    // SphereGeometry (+ its own material) per spawn that would leak GPU-side.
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

  // ---------------- state ----------------
  let ev = null;                 // the active event
  let cd = 40;                   // seconds until the next random event
  let day = 0, lastDayN = null;
  let puppetPaidDay = -1;
  const stats = { spawned: 0, done: 0, failed: 0, timeout: 0, cancelled: 0 };
  let lastAttack = 0;

  // item 18 (story quiet): while a story mission is active no new street events spawn,
  // and a running event freezes quietly (it is NOT cancelled — see update()).
  const pol = makePolicy(ctx);   // code57 VIEC #1: mission/Grap/dialog gate + 90 s gap
  const storyOn = () => { try { return !!(ctx.story && ctx.story.isActive && ctx.story.isActive()); } catch { return false; } };
  const missionBusy = () => storyOn() || pol.missionBusy();
  const busy = () => missionBusy() || ps.dead;

  function end(result, msgVi, msgEn) {
    if (!ev) return;
    const e = ev;
    ev = null;
    stats[result === 'done' ? 'done' : result === 'timeout' ? 'timeout' : result === 'cancel' ? 'cancelled' : 'failed']++;
    if (result === 'done') {
      const r = e.reward;
      if (r > 0) ps.money = (ps.money || 0) + r;
      // VIEC code48 #7: money in plain sentences, no "+"/"−" symbols
      toast(msgVi + (r > 0 ? ' Thưởng ' + fmtVND(r) + ' đã vào ví.' : ''),
        msgEn + (r > 0 ? ' Reward ' + fmtVND(r) + ' added.' : ''), '#8f8');
      feed(msgVi, msgEn);
    } else if (msgVi) toast(msgVi, msgEn, result === 'cancel' ? '#9ad0ff' : '#ff9d5c');
    for (const p of e.people) disposePerson(p);
    for (const o of e.objs) if (o.parent) o.parent.remove(o);
    if (e.kind === 'puppet') stopPuppetAudio();
    marker.visible = false;
    pwrap.style.display = 'none';
    ehint.style.display = 'none';
    pol.release();                     // VIEC #1: stamps the 90 s shared gap
    cd = 90 + Math.random() * 60;      // VIEC #1: at most one event per 90 s
  }

  // ---------------- event builders ----------------
  function mkEvent(kind, x, z) {
    return { kind, x, z, t: 0, phase: 'start', people: [], objs: [], reward: REWARD[kind] || 0,
      timeout: TIMEOUT[kind] || 0, mx: x, mz: z, help: 0, minD: 1e9 };
  }
  function place(obj, x, z, h) { obj.position.set(x, 0, z); obj.rotation.set(0, h || 0, 0); root.add(obj); return obj; }

  const scooterA = makeScooter(M.red), scooterB = makeScooter(M.blue);
  function distTo(x, z) { return Math.round(Math.hypot(x - ps.x, z - ps.z)); }
  function spawnSnatch() {
    const s = findSpot(40, 160, 'kerb');   // VIEC #1: 40-160 m, on a reachable road
    if (!s) return null;
    const e = mkEvent('snatch', s.sx, s.sz);
    const victim = spawnPerson('stand', { shirt: 0xe91e63 }, null);
    place(victim.group, s.sx, s.sz, s.heading + Math.PI / 2);
    const bike = place(scooterA, s.x, s.z, s.heading);
    bike.rotation.z = 0;
    const thief = spawnPerson('drive', { shirt: 0x212121, pants: 0x212121 }, 'helmet');
    thief.group.position.set(0, -0.155, -0.12);
    bike.add(thief.group);
    bagMesh.position.set(0.3, 0.9, 0.1);
    bike.add(bagMesh);
    e.people.push(victim, thief); e.objs.push(victim.group, bike);
    e.victim = { x: s.sx, z: s.sz };
    e.th = { x: s.x, z: s.z, h: s.heading, speed: 0, from: s.ia, to: s.ib, bike };
    e.phase = 'flee';
    toast('CƯỚP GIẬT! Cách bạn ' + distTo(s.sx, s.sz) + ' m. Đuổi theo tông nó, hoặc xuống xe đấm (F/G)',
      'Bag snatcher! ' + distTo(s.sx, s.sz) + ' m away — chase him, ram or punch/kick (F/G)', '#ff5544');
    return e;
  }
  function spawnCrash() {
    const s = findSpot(40, 160, 'kerb');   // VIEC #1
    if (!s) return null;
    const e = mkEvent('crash', s.sx, s.sz);
    e.need = 5;
    const bike = place(scooterB, (s.x + s.sx) / 2, (s.z + s.sz) / 2, s.heading + 0.7);
    bike.rotation.z = Math.PI / 2 - 0.15;
    bike.position.y = 0.32;
    // VIEC code60: remember the fallen pose + help radius; frame() re-asserts the
    // pose every frame so the bike can never "stand back up" mid-event
    e.down = { obj: bike, rz: bike.rotation.z, ry: 0.32 };
    e.helpR = 3.5;
    const rider = spawnPerson('sit', { shirt: 0x2980b9 }, 'helmet');
    place(rider.group, s.sx, s.sz, s.heading - 1.2);
    e.people.push(rider); e.objs.push(bike, rider.group);
    toast('TAI NẠN GIAO THÔNG cách bạn ' + distTo(s.sx, s.sz) + ' m. Lại đứng cạnh người bị nạn 5 giây để gọi 115',
      'Traffic accident ' + distTo(s.sx, s.sz) + ' m away — stay with the injured rider 5 s to call 115', '#ffb347');
    return e;
  }
  function spawnStalled() {
    const s = findSpot(40, 160, 'kerb');   // VIEC #1
    if (!s) return null;
    const e = mkEvent('stalled', s.sx, s.sz);
    e.need = 4;
    // VIEC code50 #3: a dead scooter leaning on its side stand AT THE KERB with
    // its owner standing beside it waving (the old car-in-the-lane prop read as
    // broken scenery and the event never felt completable)
    const bike = place(scooterA, s.sx, s.sz, s.heading + 0.45);
    bike.rotation.z = 0.42;                            // leaning on the side stand
    e.down = { obj: bike, rz: 0.42, ry: 0 };           // VIEC code60: stay down
    e.helpR = 4.2;
    const L = Math.hypot(s.sx - s.x, s.sz - s.z) || 1;
    const ox = (s.sx - s.x) / L, oz = (s.sz - s.z) / L;   // kerb side = where the owner stands
    const owner = spawnPerson('stand', { shirt: 0x27ae60 }, null);
    place(owner.group, s.sx + ox * 1.5, s.sz + oz * 1.5, Math.atan2(-ox, -oz));
    e.wave = { p: owner, bones: null };
    e.people.push(owner); e.objs.push(bike, owner.group);
    toast('CÓ NGƯỜI HỎNG XE cách bạn ' + distTo(s.sx, s.sz) + ' m. Lại đứng cạnh xe 4 giây để đẩy giúp',
      'Dead scooter at the kerb, ' + distTo(s.sx, s.sz) + ' m away — help push (stay next to it 4 s)', '#ffb347');
    return e;
  }
  // VIEC code50 #3: wave for help — bone offsets applied AFTER char.update()
  // every frame (the mixer rewrites the pose, so offsets must not accumulate;
  // same trick as goat_scene.gesture). Falls back to no wave on box figures.
  const wvE = new THREE.Euler(), wvQ = new THREE.Quaternion();
  function waveStep(w, t) {
    if (!w.bones) {
      w.bones = {
        uaR: w.p.group.getObjectByName('UpperArmR'),
        laR: w.p.group.getObjectByName('LowerArmR'),
      };
      if (!w.bones.uaR) { w.bones = null; return; }
    }
    const b = w.bones;
    const up = -1.9 + Math.sin(t * 2.2) * 0.12;        // right arm raised, slight bob
    const sw = Math.sin(t * 7) * 0.5;                  // forearm swings while waving
    wvE.set(0, 0, up); wvQ.setFromEuler(wvE); b.uaR.quaternion.multiply(wvQ);
    if (b.laR) { wvE.set(sw, 0, 0); wvQ.setFromEuler(wvE); b.laR.quaternion.multiply(wvQ); }
  }

  // ---------------- water puppet stage ----------------
  let stage = null;
  const puppets = [];
  function buildStage() {
    stage = new THREE.Group();
    stage.name = 'water-puppets';
    // pavilion (thủy đình): platform, red lacquer pillars, double roof, bamboo screen
    part(stage, box, M.wood, 9, 0.4, 5, 0, 0.1, -3);
    for (const x of [-4, -1.4, 1.4, 4]) part(stage, box, M.lacq, 0.3, 3.2, 0.3, x, 1.9, -1);
    part(stage, box, M.roof, 10, 0.35, 6, 0, 3.6, -3);
    const r1 = part(stage, cone4, M.roof, 9, 1.4, 5.4, 0, 4.4, -3); r1.rotation.y = Math.PI / 4;
    part(stage, box, M.gold, 8, 1.6, 0.08, 0, 2.2, -0.6);   // bamboo screen (gold, lit)
    // puppets: farmers, a phoenix-ish bird and a dragon of spheres
    const cols = [M.red, M.green, M.blue, M.gold];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      part(g, box, cols[i], 0.5, 0.7, 0.35, 0, 0.35, 0);
      part(g, sph, M.skin, 0.36, 0.36, 0.36, 0, 0.9, 0);
      part(g, cone4, M.wood, 0.7, 0.25, 0.7, 0, 1.15, 0);
      stage.add(g);
      puppets.push({ g, kind: 'farmer', ph: i * 1.7 });
    }
    const dragon = new THREE.Group();
    for (let i = 0; i < 6; i++) part(dragon, sph, M.dragon, 0.55 - i * 0.05, 0.5 - i * 0.04, 0.6, 0, 0.3, -i * 0.45);
    stage.add(dragon);
    puppets.push({ g: dragon, kind: 'dragon', ph: 0 });
    stage.position.set(STAGE.x, 0, STAGE.z);
    // face the viewing promenade
    stage.rotation.y = Math.atan2(VIEW.x - STAGE.x, VIEW.z - STAGE.z);
  }
  function animPuppets(t) {
    for (const p of puppets) {
      if (p.kind === 'farmer') {
        p.g.position.set(-3 + ((t * 0.6 + p.ph) % 6), Math.abs(Math.sin(t * 3 + p.ph)) * 0.15 - 0.1, 2 + Math.sin(t * 0.8 + p.ph) * 1.2);
        p.g.rotation.y = Math.sin(t * 1.3 + p.ph) * 0.6;
      } else {
        p.g.position.set(Math.sin(t * 0.5) * 4, Math.sin(t * 2) * 0.15, 3.5 + Math.cos(t * 0.5) * 1.5);
        p.g.rotation.y = Math.atan2(Math.cos(t * 0.5) * 2, -Math.sin(t * 0.5) * 0.75);
      }
    }
  }
  function spawnPuppet() {
    if (!stage) buildStage();
    const e = mkEvent('puppet', VIEW.x, VIEW.z);
    root.add(stage);
    e.objs.push(stage);
    e.watch = 0;
    e.paid = puppetPaidDay === day;
    e.mx = STAGE.x; e.mz = STAGE.z;
    startPuppetAudio();
    toast('MÚA RỐI NƯỚC trên hồ Gươm — tới chấm vàng trên bản đồ nhỏ, đứng xem 20 giây',
      'Water puppets on Hoàn Kiếm lake — go to the yellow dot on the minimap, watch for 20 s', '#ffd54a');
    return e;
  }
  // procedural drum (trống) + flute (sáo) loop, own small audio graph
  let au = null, auFail = false;
  function startPuppetAudio() {
    if (au || auFail || !(ctx.audio && ctx.audio.running)) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ac = new AC();
      const out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
      au = { ac, out, next: ac.currentTime + 0.1, beat: 0 };
    } catch { au = null; auFail = true; }
  }
  function stopPuppetAudio() {
    if (!au) return;
    try { au.out.disconnect(); au.ac.close(); } catch { /* already closed */ }
    au = null;
  }
  const PENTA = [587.3, 659.3, 784, 880, 987.8, 1174.7];     // D pentatonic-ish (sáo)
  const MELODY = [0, 2, 3, 2, 4, 3, 2, 0, 1, 2, 4, 5, 4, 3, 2, -1];
  function tickPuppetAudio() {
    if (!au) return;
    const ac = au.ac;
    const muted = (ctx.audio && ctx.audio.muted) || ctx.state.muted;
    const d = Math.hypot(ps.x - STAGE.x, ps.z - STAGE.z);
    const vol = muted ? 0 : Math.max(0, 1 - d / 140) * 0.5;
    au.out.gain.setTargetAtTime(vol, ac.currentTime, 0.2);
    if (vol <= 0) { au.next = Math.max(au.next, ac.currentTime + 0.05); return; }
    while (au.next < ac.currentTime + 0.25) {
      const t = au.next, b = au.beat++;
      // drum: pitched-down sine thump on beats 0, 2, 3 of each 4
      if (b % 4 !== 1) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.22);
        g.gain.setValueAtTime(b % 4 === 0 ? 0.9 : 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        o.connect(g); g.connect(au.out); o.start(t); o.stop(t + 0.32);
      }
      // flute: one note every beat, soft attack + vibrato
      const n = MELODY[b % MELODY.length];
      if (n >= 0) {
        const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
        o.type = 'sine'; o.frequency.value = PENTA[n];
        lfo.frequency.value = 5.5; lg.gain.value = PENTA[n] * 0.012;
        lfo.connect(lg); lg.connect(o.frequency);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.06);
        g.gain.setTargetAtTime(0.0001, t + 0.32, 0.08);
        o.connect(g); g.connect(au.out);
        o.start(t); lfo.start(t); o.stop(t + 0.55); lfo.stop(t + 0.55);
      }
      au.next += 0.42;
    }
  }

  // ---------------- walking street (ambient) ----------------
  const walk = { on: false, force: null, group: null, rend: null, walkers: [], props: [] };
  function buildWalking() {
    walk.group = new THREE.Group();
    walk.group.name = 'pho-di-bo';
    const L = charLib;
    if (L && L.renderer) {
      walk.rend = L.renderer(walk.group);
      for (let i = 0; i < 36; i++) {
        const w = { a: Math.random() * Math.PI * 2, dir: Math.random() < 0.5 ? 1 : -1,
          v: 0.9 + Math.random() * 0.5, off: (Math.random() - 0.5) * 4 };
        // only 4 templates, no hats: few impostor combos = few draw calls
        w.e = walk.rend.add({ tpl: i % Math.min(4, L.count), pose: 'walk', hat: 0,
          palette: L.randomColors(Math.random) });
        walk.walkers.push(w);
      }
    }
    // performers at the north end (Đinh Tiên Hoàng side): standing figures + spinning lantern props
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i - 1) * 0.07;
      const x = Math.cos(a) * PROM.rx, z = Math.sin(a) * PROM.rz;
      if (walk.rend) {
        walk.rend.add({ tpl: i % Math.min(4, charLib.count), pose: 'stand', x, z,
          heading: Math.atan2(-x, -z) + Math.PI, palette: charLib.randomColors(Math.random, { shirt: 0xd35400 }) });
      } else {
        const f = makeFigure(M.red); f.position.set(x, 0, z); walk.group.add(f);
      }
      const prop = new THREE.Group();
      for (let k = 0; k < 3; k++) part(prop, sph, M.lantern, 0.22, 0.28, 0.22, Math.cos(k * 2.1) * 0.5, 0, Math.sin(k * 2.1) * 0.5);
      prop.position.set(x, 2.1, z);
      walk.group.add(prop);
      walk.props.push(prop);
    }
  }
  function walkingWanted() {
    if (walk.force !== null) return walk.force;
    const h = hourOf(ctx.state.dayT);
    return day % 7 === 6 && h >= 19 && Math.hypot(ps.x - LAKE.x, ps.z - LAKE.z) < 700;
  }
  function setWalking(on) {
    if (on === walk.on) return;
    walk.on = on;
    if (on) {
      if (!walk.group) buildWalking();
      root.add(walk.group);
      toast('PHỐ ĐI BỘ hồ Gươm tối cuối tuần — đông vui!', 'Weekend walking street around Hoàn Kiếm lake', '#ffd54a');
    } else if (walk.group) root.remove(walk.group);
  }
  function stepWalking(h) {
    for (const w of walk.walkers) {
      const rx = PROM.rx + w.off, rz = PROM.rz + w.off;
      w.a += w.dir * w.v * h / ((rx + rz) / 2);
      const x = Math.cos(w.a) * rx, z = Math.sin(w.a) * rz;
      const tx = -Math.sin(w.a) * rx * w.dir, tz = Math.cos(w.a) * rz * w.dir;
      walk.rend.set(w.e, x, 0, z, Math.atan2(tx, tz), w.v);
    }
  }

  // ---------------- per-event logic ----------------
  function nextNode(e) {
    const th = e.th;
    const nb = adj[th.to] || [];
    let best = -1, bestS = -Infinity;
    for (const n of nb) {
      if (n === th.from && nb.length > 1) continue;
      const nd = R.nodes[n];
      if (city.waterAt && city.waterAt(nd.x, nd.z)) continue;
      const s = Math.hypot(nd.x - ps.x, nd.z - ps.z) + Math.random() * 25;
      if (s > bestS) { bestS = s; best = n; }
    }
    if (best < 0) best = th.from;
    th.from = th.to; th.to = best;
  }
  function updSnatch(e, h) {
    const th = e.th;
    const pd = Math.hypot(ps.x - th.x, ps.z - th.z);
    if (e.phase === 'flee') {
      const target = R.nodes[th.to];
      const want = pd > 110 ? 8 : pd < 18 ? 14 : 11.5;
      th.speed += Math.max(-8 * h, Math.min(5 * h, want - th.speed));
      const dx = target.x - th.x, dz = target.z - th.z, d = Math.hypot(dx, dz);
      if (d < 2) nextNode(e);
      else {
        const hw = Math.atan2(dx, dz);
        let dh = hw - th.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        th.h += Math.max(-3 * h, Math.min(3 * h, dh));
        th.x += Math.sin(th.h) * th.speed * h; th.z += Math.cos(th.h) * th.speed * h;
      }
      th.bike.position.set(th.x, 0, th.z); th.bike.rotation.y = th.h;
      e.mx = th.x; e.mz = th.z;
      // knock-down: a fresh punch/kick within reach, or a ram while riding
      const swing = (ps.attackT || 0) > lastAttack + 0.05 && ps.onFoot;
      if ((swing && pd < 2.4) || (!ps.onFoot && pd < 2.4 && Math.abs(ps.speed || 0) > 4)) {
        e.phase = 'down';
        th.bike.rotation.z = Math.PI / 2 - 0.2; th.bike.position.y = 0.3;
        e.down = { obj: th.bike, rz: Math.PI / 2 - 0.2, ry: 0.3 };   // VIEC code60
        bagMesh.parent.remove(bagMesh);
        e.bag = { x: th.x + Math.cos(th.h) * 1.5, z: th.z - Math.sin(th.h) * 1.5 };
        bagMesh.position.set(e.bag.x, 0.15, e.bag.z);
        root.add(bagMesh); e.objs.push(bagMesh);
        e.mx = e.bag.x; e.mz = e.bag.z;
        if (ctx.audio && ctx.audio.impact) ctx.audio.impact('ped', 8);
        toast('Hạ gục tên cướp! Nhặt túi xách lên', 'Snatcher down! Pick up the bag', '#8f8');
      } else if (pd > 260) end('fail', 'Tên cướp đã chạy thoát…', 'The snatcher got away…');
    } else if (e.phase === 'down') {
      if (Math.hypot(ps.x - e.bag.x, ps.z - e.bag.z) < 2.2) {
        e.phase = 'carry';
        root.remove(bagMesh);
        e.mx = e.victim.x; e.mz = e.victim.z;
        // the chase may have led far away: measure the cut-off from here
        e.farD = Math.hypot(ps.x - e.mx, ps.z - e.mz) + 120;
        toast('Mang túi trả lại cho chị ấy', 'Bring the bag back to its owner', '#ffd54a');
      }
    } else if (e.phase === 'carry') {
      if (Math.hypot(ps.x - e.victim.x, ps.z - e.victim.z) < 3) {
        end('done', 'Đã trả lại túi xách — cảm ơn anh hùng!', 'Bag returned — thanks, hero!');
      }
    }
  }
  function updHelp(e, h, need, r, vi, en) {
    const d = Math.hypot(ps.x - e.x, ps.z - e.z);
    if (d < r && Math.abs(ps.speed || 0) < 1.5) e.help += h;
    else e.help = Math.max(0, e.help - h * 2);
    if (e.help >= need) end('done', vi, en);
  }
  function updPuppet(e, h) {
    const hr = hourOf(ctx.state.dayT);
    const d = Math.hypot(ps.x - STAGE.x, ps.z - STAGE.z);
    // somebody already watching sees it to the end
    if (!e.forced && (hr < 19 || hr >= 22) && !(d < 40 && !e.paid && e.watch > 0)) { end('cancel', 'Buổi múa rối đã kết thúc', 'The puppet show is over'); return; }
    if (d > 220) { end('cancel'); return; }   // VIEC #1: same 220 m cut-off
    if (!au) startPuppetAudio();   // the game audio may start after the show
    tickPuppetAudio();
    if (!e.paid && d < 40) {
      e.watch += h;
      if (e.watch >= 20) {
        e.paid = true; puppetPaidDay = day;
        // VIEC code48 #6a: no cash from a free show — a good night's rest instead
        if (typeof ps.stamina === 'number') ps.stamina = 100;   // VIEC 2026-12-28: stMax gone, full refill
        toast('Chú Tễu cúi chào. Xem ké mà vỗ tay to nhất đám!',
          'Chú Tễu bows — the loudest applause from the cheap seats!', '#8f8');
        feed('Vừa xem múa rối nước bên hồ Gươm 🎭', 'Just watched the water puppets at Hoàn Kiếm 🎭');
        stats.done++;
      }
    }
  }

  function spawn(kind, force) {
    if (ev || busy()) return null;
    if (!pol.claim('events', force)) return null;   // VIEC #1: one event per 90 s, all modules
    let e = null;
    if (kind === 'snatch') e = spawnSnatch();
    else if (kind === 'crash') e = spawnCrash();
    else if (kind === 'stalled') e = spawnStalled();
    else if (kind === 'puppet') e = spawnPuppet();
    if (!e) { pol.unclaim(); return null; }
    ev = e;
    stats.spawned++;
    marker.visible = true;
    return e;
  }

  function update(h) {
    if (!ctx.state.started) return;
    // in-game day counter (dayT wraps at 06:00)
    const dt0 = ctx.state.dayT;
    // dayN also counts sleeping through the afternoon, which is no big dayT drop
    const dn = ctx.state.dayN || 0;
    if (lastDayN !== null && dn > lastDayN) day += dn - lastDayN;
    lastDayN = dn;
    setWalking(walkingWanted());
    if (walk.on && walk.rend) stepWalking(h);

    if (ev) {
      // LOI #15: a running street event CANCELS when a story mission starts (Q3
      // fix 1285f26c). An earlier freeze (return before this line) hid that path,
      // kept e.t frozen and left physical obstacles (stalled cars) blocking story
      // routes; missionBusy() already covers storyOn(), so no freeze is needed.
      if (missionBusy()) { end('cancel', '', ''); return; }
      if (ps.dead) return;
      const e = ev;
      e.t += h;
      if (e.kind !== 'puppet') {   // closest approach, so a walk-away is told apart from a never-engaged event
        const d = Math.hypot(ps.x - e.mx, ps.z - e.mz);
        if (d < e.minD) e.minD = d;
      }
      if (e.timeout && e.t > e.timeout) {
        end('timeout', NAMES[e.kind][0] + ' — hết thời gian', NAMES[e.kind][1] + ' — time is up');
      } else if (e.kind !== 'puppet' && Math.hypot(ps.x - e.mx, ps.z - e.mz) > Math.max(220, e.farD || 0)) {
        // VIEC #1: gone at 220 m (was 450). code32: name the event that was
        // missed; if the player never came near (>130 m) it ends in silence.
        if (e.minD > 130) end('cancel', null, null);
        else end('fail', 'Đã bỏ lỡ: ' + NAMES[e.kind][0], 'Missed it: ' + NAMES[e.kind][1]);
      } else if (e.kind === 'snatch') updSnatch(e, h);
      else if (e.kind === 'crash') updHelp(e, h, 5, 3.5, 'Đã gọi 115 — người bị nạn an toàn. 📱 Facebook: "Người tốt việc tốt ở Hà Nội" · 1,2k ❤',
        'Called 115 — the rider is safe. 📱 Facebook: "Good Samaritan in Hanoi" · 1.2k ❤');
      else if (e.kind === 'stalled') updHelp(e, h, e.need || 4, 4.2, 'Đẩy giúp xe hỏng — anh bạn cảm ơn! 🙏', 'Pushed the dead scooter to the kerb — its owner thanks you! 🙏');
      else if (e.kind === 'puppet') updPuppet(e, h);
    } else if (!busy()) {
      const hr = hourOf(ctx.state.dayT);
      if (hr >= 19 && hr < 22 && Math.hypot(ps.x - STAGE.x, ps.z - STAGE.z) < 200) spawn('puppet');   // inside the 220 m cut-off, or it is announced and cancelled at once
      // VIEC code136: khuya 23:00-06:00 phố vắng — không sinh sự kiện đường phố
      // mới (nạn nhân đứng một mình 2 giờ đêm là vô lý); sự kiện đang chạy vẫn chạy hết
      else if (hr >= 6 && hr < 23) {
        cd -= h;
        if (cd <= 0) {
          cd = 15;   // retry soon if no valid spot was found
          const kinds = ps.onFoot ? ['crash', 'stalled'] : ['snatch', 'crash', 'stalled'];   // a thief on wheels needs a chaser on wheels
          spawn(kinds[(Math.random() * kinds.length) | 0]);
        }
      }
    }
    lastAttack = ps.attackT || 0;
  }

  let ft = 0;
  function frame(dt) {
    ft += dt;
    if (ev) {
      marker.position.set(ev.mx, 3.2 + Math.sin(ft * 3) * 0.25, ev.mz);
      marker.rotation.y = ft * 2;
      for (const p of ev.people) if (p.char) p.char.update(dt);
      if (ev.kind === 'stalled' && ev.wave) waveStep(ev.wave, ft);   // VIEC code50 #3
      // VIEC code60: the fallen pose is re-asserted every frame — bike and rider
      // stay down until the event ends (helped or timeout), never mid-event
      if (ev.down) { ev.down.obj.rotation.z = ev.down.rz; ev.down.obj.position.y = ev.down.ry; }
      // VIEC code60: live distance chip + clear action prompt (the spawn toast
      // number was frozen at spawn time; this one updates as the player moves)
      let dHint = 0;
      if (ev.kind !== 'puppet') {
        dHint = distTo(ev.mx, ev.mz);
        const near = ev.helpR ? dHint < ev.helpR + 2 : dHint < 4;
        if (ev.kind === 'crash') ehint.textContent = near
          ? 'Đứng yên cạnh người bị nạn — gọi 115'
          : 'TAI NẠN GIAO THÔNG · cách bạn ' + dHint + ' m';
        else if (ev.kind === 'stalled') ehint.textContent = near
          ? 'Đứng yên cạnh xe — đẩy giúp'
          : 'XE HỎNG · cách bạn ' + dHint + ' m · lại gần đẩy giúp';
        else ehint.textContent = near
          ? 'Tông hoặc xuống xe đấm (F/G)'
          : 'CƯỚP GIẬT · cách bạn ' + dHint + ' m · tông hoặc xuống xe đấm (F/G)';
        ehint.style.display = 'block';
      } else ehint.style.display = 'none';
      // VIEC code50 #3: progress bar for the help-type events (push / call 115);
      // VIEC code60: also shown while standing near, so the action reads before
      // any progress exists
      if (ev.need && (ev.help > 0 || (ev.helpR && dHint < ev.helpR + 2))) {
        plabel.textContent = ev.kind === 'stalled' ? 'Đang đẩy xe hỏng…' : 'Đang gọi 115…';
        pfill.style.width = Math.min(100, Math.round(ev.help / ev.need * 100)) + '%';
        pwrap.style.display = 'block';
      } else pwrap.style.display = 'none';
      if (ev.kind === 'puppet') {
        animPuppets(ft);
        M.gold.emissiveIntensity = 0.5 + 0.8 * (ctx.night || 0);
      }
    }
    if (walk.on) {
      for (const p of walk.props) p.rotation.y = ft * 3;
      if (walk.rend) walk.rend.update(dt, ctx.camera.position.x, ctx.camera.position.z, 6);
    }
  }

  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    ctx.hud.addMapLayer((g, W2M, S, big) => {
      if (!ev) return;
      const k = S / 360, r = (big ? 6 : 7) * k * (1 + 0.25 * Math.sin(ft * 6));
      // VIEC #1: dot clamped to the map edge + an outward arrow + metres, so the
      // event stays findable even when its dot falls off the small map.
      let [x, y] = W2M(ev.mx, ev.mz);
      const cx = S / 2, cy = S / 2, pad = 14 * k;
      const dx = x - cx, dy = y - cy, rad = Math.hypot(dx, dy), rmax = S / 2 - pad;
      const edge = rad > rmax;
      if (edge) { x = cx + dx / rad * rmax; y = cy + dy / rad * rmax; }
      const col = ev.kind === 'puppet' ? '#ffd54a' : ev.kind === 'snatch' ? '#ff4433' : '#ffb347';
      // VIEC code72: side-job "!" badge, tinted per event kind
      drawIcon(g, 'side', x, y, r, col, true);
      if (edge) {
        const a = Math.atan2(dy, dx);
        g.save();
        g.translate(cx + Math.cos(a) * (S / 2 - 7 * k), cy + Math.sin(a) * (S / 2 - 7 * k));
        g.rotate(a);
        g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 1.5 * k;
        g.beginPath();
        g.moveTo(9 * k, 0); g.lineTo(-6 * k, -6 * k); g.lineTo(-3 * k, 0); g.lineTo(-6 * k, 6 * k);
        g.closePath(); g.fill(); g.stroke();
        g.restore();
        const dm = Math.round(Math.hypot(ev.mx - ps.x, ev.mz - ps.z));
        const txt = dm >= 1000 ? (dm / 1000).toFixed(1) + 'km' : dm + 'm';
        const lx = Math.max(20 * k, Math.min(S - 20 * k, x + Math.cos(a) * 16 * k));
        const ly = Math.max(12 * k, Math.min(S - 12 * k, y + Math.sin(a) * 16 * k));
        g.font = 'bold ' + Math.round(10 * k) + 'px sans-serif';
        g.lineWidth = 3 * k; g.strokeStyle = 'rgba(0,0,0,0.85)';
        g.strokeText(txt, lx, ly);
        g.fillStyle = col; g.fillText(txt, lx, ly);
      }
    });
  }

  const api = {
    id: 'events', update, frame,
    helpTitle: ['Sự kiện đường phố', 'Street events'],
    help: [
      { key: '!', vi: 'Sự kiện ngẫu nhiên cách 40–160 m: chấm "!" + mũi tên + số mét trên bản đồ, đi quá 220 m là mất', en: 'Random events 40–160 m away: "!" dot + arrow + metres on the map; gone past 220 m' },
      // LOI: help promised 150/80/60k, REWARD pays 60/50/40k — match the code
      { key: 'F/G', vi: 'Cướp giật: tông hoặc đấm/đá tên cướp, nhặt túi trả lại (+60.000₫)', en: 'Bag snatcher: ram or punch/kick him, return the bag (+60,000₫)' },
      { key: '—', vi: 'Tai nạn: đứng cạnh người bị nạn 5 giây gọi 115 (+50.000₫)', en: 'Accident: stay with the injured rider 5 s to call 115 (+50,000₫)' },
      { key: '—', vi: 'Xe hỏng bên lề: đứng cạnh xe 4 giây để đẩy giúp (+40.000₫)', en: 'Dead scooter at the kerb: stay next to it 4 s to push (+40,000₫)' },
      { key: '—', vi: 'Múa rối nước 19–22h bờ đông bắc hồ Gươm: xem 20 giây (mỗi tối 1 lần)', en: 'Water puppets 19–22h, NE shore of Hoàn Kiếm: watch 20 s (once a night)' },
      { key: '—', vi: 'Phố đi bộ: tối cuối tuần (mỗi ngày thứ 7) quanh hồ Gươm', en: 'Walking street: weekend evenings (every 7th day) around the lake' },
    ],
    debugSpawn(kind, force) {
      const e = spawn(kind, force !== false);   // tests: force=true by default
      if (e && kind === 'puppet') e.forced = true;
      return e ? { kind: e.kind, x: e.x, z: e.z, mx: e.mx, mz: e.mz } : null;
    },
    cancel() { end('cancel'); },
    debugAge(sec) { if (ev) ev.t += sec; },   // tests: jump towards the timeout
    get active() {
      if (!ev) return null;
      const o = { kind: ev.kind, phase: ev.phase, t: ev.t, x: ev.x, z: ev.z, mx: ev.mx, mz: ev.mz, help: ev.help };
      if (ev.th) { o.thief = { x: ev.th.x, z: ev.th.z, speed: ev.th.speed }; o.victim = ev.victim; o.bag = ev.bag || null; }
      if (ev.kind === 'puppet') { o.watch = ev.watch; o.paid = ev.paid; o.audio = !!au; }
      return o;
    },
    get stats() { return stats; },
    get day() { return day; }, set day(v) { day = v | 0; },
    get walking() { return walk.on; },
    forceWalking(v) { walk.force = v === undefined ? null : v; },
    walkStats() { return walk.rend ? walk.rend.stats() : null; },
    get cooldown() { return cd; }, set cooldown(v) { cd = v; },
    stage: STAGE, view: VIEW,
    root,
  };
  ctx.events = api;
  return api;
}
