// tro_anhphong.js — mission 40 dream: Minh naps in Anh Phong's shop and wakes
// up AS traffic police at a real Hàng Bạc junction. Whistle at violators.
// Story framework calls init/tick/hud/key/end; clock is frozen (clockRate=0),
// player is pinned to the junction centre and rotates with ← →.
import { getLib } from '../world/35_chars.js';
import { buildScooter, upgradeScooter } from '../world/36_scooter.js';
import { mulberry32 } from '../core/00_const.js';
import { seatRider, spokeBikeWheels, aimArmsAtBars } from './biker.js';

const GOAL = 10, TRUST0 = 5;
const BODY = [0xc0392b, 0x1565c0, 0x2e7d32, 0xf9a825, 0x6a1b9a, 0x37474f];
const BKIND = ['wave', 'air', 'dau', 'cub', 'moto_to'];
// round mixes: what fraction of spawns are each violation kind
const ROUNDS = [
  [['red', 0.8], ['clean', 0.2]],
  [['red', 0.44], ['nohelmet', 0.34], ['clean', 0.22]],
  [['red', 0.34], ['nohelmet', 0.26], ['threeup', 0.28], ['clean', 0.12]],
];
// VIEC vòng 2 mục 2: nội dung thẻ theo đúng nguyên văn
const CARDS = [
  { vi: 'Màn 1: thổi còi ai vượt đèn đỏ', en: 'Act 1: whistle at anyone who runs a red light' },
  { vi: 'Màn 2: bắt thêm người không đội mũ', en: 'Act 2: now also catch riders without helmets' },
  { vi: 'Màn 3: bắt thêm xe chở ba', en: 'Act 3: now also catch three-up bikes' },
];
const LINES = {
  red: ['Em có vượt đâu, tại cái đèn nó đỏ sớm!', 'I did not run it — the light turned red too early!'],
  nohelmet: ['Mũ em để ở nhà cho khỏi mất.', 'My helmet stays home so nobody steals it.'],
  threeup: ['Ba người đâu anh? Thằng giữa là hàng hóa.', 'Three of us, officer! The middle one is the goods.'],
  any: ['Anh biết bố em là ai không? ...Bố em bán phở.', 'You know who my dad is? ...My dad sells pho.'],
  wrong: ['Em đi đúng mà anh! Cả đời em mới đi đúng có một lần!', 'I was doing it RIGHT! Once in my whole life!'],
};

function held(st, code) {
  return st.phys.has(code) || (performance.now() - (st.lastSeen[code] || -1e9)) < 300;
}

// nearest junction with real traffic lights to the giver spot
function pickJunction(K, st) {
  const ctx = K.ctx, tr = ctx.traffic, home = st.home || { x: 0, z: 0 };
  let best = null, bd = 1e9;
  const nodes = (ctx.city && ctx.city.roads && ctx.city.roads.nodes) || [];
  for (const n of nodes) {
    if (n.type !== 'j') continue;
    const d = Math.hypot(n.x - home.x, n.z - home.z);
    if (d < 95 && d < bd && tr && tr.lightsAt && tr.lightsAt(n.x, n.z, 12)) { best = n; bd = d; }
  }
  if (!best && tr && ctx.city.lightsPoles) {
    for (const c of ctx.city.lightsPoles) {
      if (!tr.lightsAt || !tr.lightsAt(c.x, c.z, 12)) continue;
      const d = Math.hypot(c.x - home.x, c.z - home.z);
      if (d < bd) { best = c; bd = d; }
    }
  }
  return best || { x: home.x, z: home.z };
}

// one scooter + real rider(s); kind: red|clean|nohelmet|threeup|cargo
function makeBike(K, st, kind) {
  const THREE = K.THREE, ctx = K.ctx, lib = getLib(), rng = st.rng;
  const color = BODY[Math.floor(rng() * BODY.length)];
  const g = buildScooter(THREE, { color });
  const seat = g.userData.seat || { y: 0.78, z: -0.38 };
  const riders = [];
  const spawn = (tpl, opts) => {
    if (!lib) return null;
    const c = lib.spawn(tpl, opts);
    c.group.traverse((q) => { if (q.isSkinnedMesh) q.frustumCulled = false; });
    c.group.userData.bikeRider = true;           // survives upgradeScooter swap
    g.add(c.group);
    riders.push(c);
    return c;
  };
  const nTpl = lib ? lib.count : 1;
  const isCargo = kind === 'cargo';
  const pch = K.ctx.player && K.ctx.player.pchar;
  const pal = lib ? lib.randomColors(rng, isCargo && pch ? { shirt: K.KIT.shirt[1], pants: K.KIT.denim } : {}) : {};
  // the finale bike carries MINH's own face: the player's template and his everyday clothes
  const driver = spawn(isCargo && pch ? pch.tplIdx : Math.floor(rng() * nTpl), {
    pose: 'drive', hat: (kind === 'nohelmet' || isCargo) ? null : 'helmet', hatColor: color, palette: pal,
  });
  if (kind === 'threeup') {                      // two extra bodies, comic pile-up
    const p1 = spawn(Math.floor(rng() * nTpl), { pose: 'stand', hat: null, palette: lib ? lib.randomColors(rng, {}) : {} });
    const p2 = spawn(Math.floor(rng() * nTpl), { pose: 'stand', hat: null, palette: lib ? lib.randomColors(rng, {}) : {} });
    if (p1) { p1.group.position.set(0.2, seat.y - 0.1, seat.z - 0.55); p1.group.rotation.y = 0.5; }
    if (p2) { p2.group.position.set(-0.18, seat.y - 0.05, seat.z - 0.95); p2.group.rotation.y = -0.6; }
  }
  let cargo = null;
  if (kind === 'cargo') {                        // fridge + 2 pigs + kumquat tree
    cargo = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.6),
      new THREE.MeshLambertMaterial({ color: 0xdadfe2 }));
    box.position.set(0, seat.y + 0.28, seat.z - 0.75); cargo.add(box);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.02, 0.62), new THREE.MeshLambertMaterial({ color: 0x9aa4aa }));
    door.position.set(0, seat.y + 0.42, seat.z - 0.75); cargo.add(door);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.04), new THREE.MeshLambertMaterial({ color: 0x5b656b }));
    handle.position.set(0.29, seat.y + 0.2, seat.z - 0.55); cargo.add(handle);
    // two real pigs tied on either side of the fridge, noses forward
    const pink = new THREE.MeshLambertMaterial({ color: 0xf2a6b8 }), rose = new THREE.MeshLambertMaterial({ color: 0xd9788f });
    const dark = new THREE.MeshLambertMaterial({ color: 0x2a1c1c }), ball = new THREE.SphereGeometry(1, 14, 10);
    const leg = new THREE.CylinderGeometry(0.035, 0.03, 0.17, 6), snout = new THREE.CylinderGeometry(0.055, 0.065, 0.08, 10), ear = new THREE.ConeGeometry(0.05, 0.1, 5);
    for (const sx of [-1, 1]) {
      const pg = new THREE.Group(); pg.position.set(sx * 0.48, seat.y + 0.06, seat.z - 0.72); cargo.add(pg);
      const put = (geo, mat, x, y, z, k) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (k) m.scale.set(k[0], k[1], k[2]); pg.add(m); return m; };
      put(ball, pink, 0, 0, 0, [0.17, 0.17, 0.3]);
      put(ball, pink, 0, 0.09, 0.33, [0.125, 0.125, 0.13]);
      put(snout, rose, 0, 0.06, 0.47).rotation.x = Math.PI / 2;
      for (const e of [-1, 1]) {
        put(ear, rose, e * 0.08, 0.22, 0.31).rotation.z = -e * 0.45;
        put(ball, dark, e * 0.07, 0.13, 0.435, [0.016, 0.02, 0.012]);
        put(leg, rose, e * 0.09, -0.2, 0.16); put(leg, rose, e * 0.09, -0.2, -0.17);
      }
      put(ball, rose, 0, 0.07, -0.31, [0.02, 0.05, 0.02]);
    }
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.7, 6),
      new THREE.MeshLambertMaterial({ color: 0x6e4b2a }));
    trunk.position.set(0, seat.y + 0.9, seat.z - 0.75); cargo.add(trunk);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
      new THREE.MeshLambertMaterial({ color: 0x2e7d32 }));
    leaf.position.set(0, seat.y + 1.35, seat.z - 0.75); cargo.add(leaf);
    const fruit = new THREE.MeshLambertMaterial({ color: 0xf9a825 });
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), fruit);
      f.position.set((rng() - 0.5) * 0.5, seat.y + 1.2 + rng() * 0.3, seat.z - 0.75 + (rng() - 0.5) * 0.5);
      cargo.add(f);
    }
    cargo.userData.bikeRider = true;
    g.add(cargo);
  }
  if (driver) seatRider(THREE, g, driver);
  upgradeScooter(THREE, g, BKIND[Math.floor(rng() * BKIND.length)], {
    color, lod: '', keepMats: true,
    onSwap: (ng) => { if (driver) seatRider(THREE, ng, driver); spokeBikeWheels(THREE, ng); },
  });
  return { g, driver, kind, viol: kind !== 'clean' && kind !== 'cargo' };
}

function init(st, def, spot, K) {
  const ctx = K.ctx, s = ctx.player.state, P = def.params || {};
  st.over = false; st.stage = 'dream';
  st.caught = 0; st.trust = TRUST0; st.round = 0;
  st.envelope = false; st.envDone = false;
  st.rng = mulberry32(P.seed || 162);
  st.bikes = []; st.spawnT = 0.8; st.cardT = 0; st.finT = 0; st.closeT = 0;
  st.aimed = null; st.wrongCd = 0;
  st.pX = s.x; st.pZ = s.z; st.pH = s.heading;
  st.wasRiding = !s.onFoot && !!s.vehicle; st.veh = s.vehicle;
  if (st.wasRiding && st.veh) ctx.player.detachVehicle();
  ctx.state.clockRate = 0;                       // dream time stands still
  st.j = pickJunction(K, st);
  st.yaw = 0;
  // VIEC vòng 2 mục 4: áo vàng + quần vàng + mũ trắng như các CSGT khác trong
  // game. round 1 truyền policeStripe vào dressPlayer → shader splitKit vẽ nửa
  // thân màu stripe (loang lổ nửa xanh nửa vàng). stripe phải là undefined.
  st.undress = K.dressPlayer(K.KIT.copCloth, undefined, undefined, K.KIT.copPants);
  // mũ công an trắng (như hat 0xf4f4f0 của CSGT trong csgt.js): helmet của
  // player đang ẩn khi đi bộ — hiện ra và đổi màu trắng
  const pch = ctx.player.pchar;
  st.hatWas = null; st.hatHex = null;
  if (pch && pch.hat) {
    st.hatWas = pch.hat.visible;
    pch.hat.traverse((q) => {
      if (q.isMesh && q.material && q.material.color) {
        st.hatHex = st.hatHex == null ? q.material.color.getHex() : st.hatHex;
        q.material.color.setHex(0xf4f4f0);
      }
    });
    pch.hat.visible = true;
  }
  // VIEC vòng 2 mục 5: mũi tên vàng (chóp chúc xuống) + vòng vành nổi trên đầu người bị nhắm
  const marker = new K.THREE.Group();
  const cone = new K.THREE.Mesh(new K.THREE.ConeGeometry(0.24, 0.5, 12),
    new K.THREE.MeshBasicMaterial({ color: 0xffd54a }));
  cone.rotation.x = Math.PI; cone.position.y = -0.12;
  // (dạng ống mở thay vì torus — bộ stub THREE của smoke test chỉ có
  //  Box/Cylinder/Sphere/Circle/Cone)
  const rim = new K.THREE.Mesh(new K.THREE.CylinderGeometry(0.3, 0.3, 0.09, 22, 1, true),
    new K.THREE.MeshBasicMaterial({ color: 0xffb300, side: K.THREE.DoubleSide }));
  rim.position.y = 0.16;
  marker.add(cone, rim);
  marker.visible = false;
  st.marker = marker;
  K.addProp(marker, st.j.x, st.j.z);
  // T.key sees keydown only — rotation needs our own keyup tracking
  st.phys = new Set(); st.lastSeen = {};
  st.onDown = (e) => { st.phys.add(e.code); st.lastSeen[e.code] = performance.now(); };
  st.onUp = (e) => { st.phys.delete(e.code); };
  st.onBlur = () => st.phys.clear();
  window.addEventListener('keydown', st.onDown);
  window.addEventListener('keyup', st.onUp);
  window.addEventListener('blur', st.onBlur);
  ctx.player.teleport(st.j.x, st.j.z, st.yaw);
  // VIEC vòng 2 mục 1: bỏ chữ vàng khổng lồ giữa màn (K.cue) — mở đầu bằng hộp
  // thoại thường, xong hiện thẻ Màn 1 (toast nhỏ, không che cảnh)
  K.talk([{ sp: '', vi: 'Minh ngủ thật. Và mơ thấy mình mặc áo vàng.',
    en: 'Minh really fell asleep — and dreamed he wore a yellow shirt.' }], {
    after: () => {
      if (st.over) return;
      showCard(K, st, 0);
    },
  });
  // VIEC vòng 2 mục 3: gợi ý sai của tips.js («Nhấn ↑ ↓ ← → để đi bộ · Shift
  // chạy nhanh») bị ẩn trong nhiệm vụ; thay bằng gợi ý riêng đúng ngữ cảnh.
  if (typeof document !== 'undefined') {
    try {
    const css = document.createElement('style');
    css.textContent = '#tp-tip{display:none!important}';
    const head = document.head || document.body || document.documentElement;
    if (head && head.appendChild) head.appendChild(css);
    st.tipCss = css;
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;left:50%;bottom:20px;transform:translateX(-50%);z-index:25;pointer-events:none;background:rgba(10,16,32,.88);border:1px solid rgba(154,208,255,.55);border-radius:10px;padding:8px 14px;color:#eaf4ff;font:600 14px system-ui;max-width:min(440px,92vw);text-align:center;box-shadow:0 4px 18px rgba(0,0,0,.45)';
    el.innerHTML = '<div>← → quay nhìn · Space thổi còi</div>'
      + '<div style="opacity:.6;font-size:12px;margin-top:3px">← → look around · Space to whistle</div>';
    const anchor = document.getElementById('tp-tip');
    const host = (anchor && anchor.parentNode) || document.body;
    if (host && host.appendChild) host.appendChild(el);
    st.hintEl = el;
    } catch (e) { /* smoke headless: DOM thiếu — bỏ qua gợi ý */ }
  }
}
// ---- spawning: one bike at a time, timed so violations are visible ----
function spawnBike(K, st, def) {
  const ctx = K.ctx, j = st.j, rng = st.rng;
  const mix = ROUNDS[st.round] || ROUNDS[0];
  let r = rng(), kind = 'clean';
  for (const [k, w] of mix) { r -= w; if (r <= 0) { kind = k; break; } }
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const d = dirs[Math.floor(rng() * 4)];
  const fx = d[0], fz = d[1];
  // lane offset to the right of travel: right = (-fz, fx)
  const lane = 2.3 * (rng() < 0.5 ? 1 : -1);
  const pair = ctx.traffic && ctx.traffic.lightPair ? ctx.traffic.lightPair(j.x, j.z, 60) : null;
  const ax = pair ? pair.axisOf(fx, fz) : 0;
  // red-light runners must ARRIVE while it is red; law-abiders cross on green
  if (kind === 'red') {
    if (!pair || pair.st[ax] !== 'red' || pair.left[ax] < 2.0) return;   // try again later
  } else if (kind === 'clean') {
    if (!pair || pair.st[ax] !== 'green' || pair.left[ax] < 2.0) return;
  }
  const b = makeBike(K, st, kind);
  if (!b) return;
  b.fx = fx; b.fz = fz; b.lane = lane;
  b.d = 48;                                   // metres from the junction
  b.spd = kind === 'red' ? 11.5 + rng() * 1.5 : 9.5 + rng() * 1.5;
  b.state = 'run'; b.stopT = 0;
  b.g.position.set(j.x - fx * b.d - fz * b.lane, 0.02, j.z - fz * b.d + fx * b.lane);
  b.g.rotation.y = Math.atan2(fx, fz);
  if (ctx.scene) ctx.scene.add(b.g);
  st.bikes.push(b);
  st.spawned = (st.spawned || 0) + 1;
}

function removeBike(K, st, b) {
  const ctx = K.ctx;
  if (b.g.parent) b.g.parent.remove(b.g);
  const i = st.bikes.indexOf(b);
  if (i >= 0) st.bikes.splice(i, 1);
}

function stepBikes(K, st, h, def) {
  const j = st.j;
  for (const b of st.bikes.slice()) {
    if (b.state === 'run') {
      b.d -= b.spd * h;
      if (b.d < -50) {                         // slipped through: only violators cost trust
        if (b.viol && !b.caught) {
          st.trust--;
          st.slips = (st.slips || 0) + 1;
          K.toast('Để lọt một vụ sai phạm! Uy tín −1', 'Let a violator slip by! Trust −1', '#ff9d4d');
          if (st.trust <= 0) { st.over = true; K.fail(def.fail); return; }
        }
        removeBike(K, st, b);
        continue;
      }
    } else if (b.state === 'blared') {
      // VIEC vòng 2 mục 5: bị thổi còi → còn chạy thêm 2–3 bước nữa rồi mới tấp vào lề
      b.blareT -= h;
      b.d = Math.max(6, b.d - b.spd * h);
      if (b.blareT <= 0) b.state = 'stopping';
    } else if (b.state === 'stopping') {
      b.spd = Math.max(0, b.spd - 16 * h);
      b.d = Math.max(6, b.d - b.spd * h);      // pull over 6 m short of the centre
      if (b.spd <= 0.2) { b.state = 'stopped'; b.stopT = 0; }
    } else if (b.state === 'parked') {
      continue;                                 // finale bike: giữ nguyên chỗ đã đỗ
    } else if (b.state === 'stopped') {
      b.stopT += h;
      if (b.stopT > 2.4) { b.state = 'run'; b.spd = 7; }   // let go, rides off
    } else if (b.state === 'cargo') {          // finale bike rolls toward the player
      b.d -= b.spd * h;
      if (b.d < 9) { b.d = 9; b.spd = 0; }
      b.g.position.set(j.x, 0.02, j.z + b.d);
      continue;
    }
    b.g.position.set(j.x - b.fx * b.d - b.fz * b.lane, 0.02, j.z - b.fz * b.d + b.fx * b.lane);
  }
}

// nearest bike inside the view cone gets the gold cone marker
function aimBike(K, st) {
  const j = st.j;
  let best = null, bestA = 0.34;
  for (const b of st.bikes) {
    if (b.caught) continue;                       // no marker over someone already booked
    const dx = b.g.position.x - j.x, dz = b.g.position.z - j.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 50) continue;
    let da = Math.atan2(dx, dz) - st.yaw;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    if (Math.abs(da) < bestA) { bestA = Math.abs(da); best = b; }
  }
  st.aimed = best;
  if (st.marker) {
    st.marker.visible = !!best;
    if (best) {
      // nhấp nhô nhẹ cho dễ thấy (mục 5)
      const bob = Math.sin(performance.now() * 0.006) * 0.12;
      st.marker.position.set(best.g.position.x, 2.45 + bob, best.g.position.z);
    }
  }
}

const CATCH_LINES = [
  { k: 'red', vi: LINES.red[0], en: LINES.red[1] },
  { k: 'nohelmet', vi: LINES.nohelmet[0], en: LINES.nohelmet[1] },
  { k: 'threeup', vi: LINES.threeup[0], en: LINES.threeup[1] },
];

// VIEC vòng 2 mục 5: tiếng "toét" thật (oscillator vuông qua AudioContext của
// game) + giơ tay lên môi. Headless không có audio → try/catch im lặng.
function toot(K, st) {
  st.gestureT = 0.55;
  try {
    const A = K.ctx.audio; const ac = A && A.context;
    if (!ac || ac.state === 'closed') return;
    const o = ac.createOscillator(), g = ac.createGain();
    const t = ac.currentTime;
    o.type = 'square';
    o.frequency.setValueAtTime(2300, t);
    o.frequency.linearRampToValueAtTime(2650, t + 0.06);
    o.frequency.linearRampToValueAtTime(2450, t + 0.24);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    o.connect(g); g.connect(A.master || ac.destination);
    o.start(t); o.stop(t + 0.3);
  } catch (e) { /* headless / no audio: chỉ cần động tác tay */ }
}

function whistle(K, st, def) {
  toot(K, st);
  const b = st.aimed;
  if (!b) { K.toast('Toét! ...Không có ai cả. Mơ mà cũng mệt.', 'Toot! ...nobody around. Dreaming is tiring.', '#9ecbff'); return; }
  if (b.kind === 'cargo') {                    // the finale: it is Minh
    b.state = 'parked'; b.spd = 0; b.caught = true;
    // VIEC vòng 2 mục 1: thoại nhân vật dùng hộp thoại thường có tên người nói
    K.talk([
      { sp: 'Minh', vi: 'Đỗ lại! Thằng nào chở cả cái chợ thế kia?', en: 'Stop! Who is hauling a whole market like that?' },
      { sp: 'Người quen quen', vi: 'Em chào anh. Anh nhìn quen quen.', en: 'Hi officer. You look familiar.' },
    ], { after: () => { if (!st.over) { st.stage = 'closeup'; st.closeT = 2.6; poseFinale(K, st); } } });
    return;
  }
  if (b.state !== 'run' || b.caught) return;      // already caught & released: not billable again
  b.state = 'blared'; b.blareT = 0.32;          // còn lao thêm 2–3 bước rồi tấp lề (mục 5)
  b.caught = true;
  if (b.viol) {
    st.caught++;
    const pool = CATCH_LINES.filter((l) => l.k === b.kind);
    const line = (pool.length ? pool : CATCH_LINES)[Math.floor(st.rng() * (pool.length || CATCH_LINES.length))];
    // KHÔNG mở talk phong bì chồng lên talk bắt được — K.talk thứ hai sẽ
    // remember wasPaused=true của cái thứ nhất và để game pause vĩnh viễn.
    // Phong bì hiện sau khi câu excuse đóng (after).
    const envAt5 = st.caught === 5 && !st.envDone;
    K.talk([{ sp: 'Người bị thổi còi', vi: line.vi, en: line.en }], envAt5 ? {
      after: () => { if (!st.over && !st.envDone) offerEnvelope(K, st); },
    } : {});
    if (envAt5) return;
    if (st.caught === 4 && st.round === 0) { st.round = 1; showCard(K, st, 1); }
    else if (st.caught === 7 && st.round === 1) { st.round = 2; showCard(K, st, 2); }
    if (st.caught >= GOAL) { st.stage = 'finale'; st.finT = 1.0; }
  } else {
    st.trust--;
    st.wrongs = (st.wrongs || 0) + 1;
    if (st.trust <= 0) { st.over = true; K.fail(def.fail); return; }
    K.talk([{ sp: 'Người đi đúng luật', vi: LINES.wrong[0], en: LINES.wrong[1] }], {});
  }
}

// VIEC vòng 2 mục 1: thẻ màn = toast nhỏ của game (không che panels/cảnh)
function showCard(K, st, r) {
  st.stage = 'card'; st.cardT = 2.8;
  const c = CARDS[r] || CARDS[0];
  K.toast(c.vi, c.en, '#ffd54a');
}

function offerEnvelope(K, st) {
  st.stage = 'env';
  // VIEC vòng 2 mục 8: nguyên văn câu mời biếu
  K.talk([{ sp: 'Người bị thổi còi', vi: 'Anh thông cảm, em có chút quà cho anh uống nước.',
    en: 'Bear with me — a little gift so we can share a drink.' }], {
    closable: false,
    choices: [
      { vi: 'Cất đi. Ký vào đây.', en: 'Pocket it. Sign here.' },
      { vi: 'Ờ... để anh xem đã.', en: 'Yeah... let me have a look first.' },
    ],
    onPick: (c, i) => {
      if (st.envDone) return;
      st.envDone = true;
      if (i === 1) {
        st.envelope = true;
        st.trust = Math.min(7, st.trust + 2);
        K.toast('Nhận phong bì. Uy tín +2... nhưng mơ cũng có giá.', 'Took the envelope. Trust +2 ... but even dreams have a price.', '#ffd54a');
      } else {
        K.toast('Ký phạt cho sub. Ông ta đi mà vẫn cười.', 'Wrote the ticket. He rode off still grinning.', '#8aff6a');
      }
      st.stage = 'play';
    },
    after: () => { if (!st.envDone) { st.envDone = true; st.stage = 'play'; } },
  });
}

function spawnCargo(K, st) {
  const b = makeBike(K, st, 'cargo');
  if (!b) return null;
  const j = st.j, fx = 0, fz = 1;              // rolls in from +z toward the player
  b.fx = fx; b.fz = fz; b.lane = 0; b.d = 46; b.spd = 10.5;
  b.state = 'cargo'; b.kind = 'cargo'; b.viol = false;
  b.g.position.set(j.x, 0.02, j.z + b.d);
  b.g.rotation.y = Math.PI;                    // faces the player (-z)
  if (K.ctx.scene) K.ctx.scene.add(b.g);
  st.bikes.push(b);
  return b;
}
const WAKE = [
  // VIEC vòng 2 mục 7: bỏ câu «Minh choáng váng tỉnh dậy giữa tiệm vá xe của
  // ông Ba.» — thay bằng nguyên văn câu kể dưới đây
  { sp: '', vi: 'Có người lay vai. Minh mở mắt ra.', en: 'Someone shakes your shoulder. Minh opens his eyes.' },
  { sp: 'Anh Phong', vi: 'Ngủ gì mà mồm cứ "toét, toét" thế em?', en: 'What kind of sleep is it when your mouth keeps going "toot, toot"?' },
  { sp: 'Minh', vi: 'Anh Phong... nghề của anh mệt thật đấy.', en: 'Anh Phong... your job really is exhausting.' },
  { sp: 'Anh Phong', vi: 'Thế cái túi đinh kia là của ai?', en: 'Then whose bag of nails is that?' },
  { sp: 'Minh', vi: 'Dạ, em nhặt được. Em đem trả đồng nát ngay đây ạ.', en: 'Uh, I found it. I am returning it to the scrap dealer right away.' },
];

// VIEC vòng 2 mục 7: thấy Anh Phong ĐỨNG TRƯỚC MẶT Minh trước (cảnh wakescene
// ~3.2 s, camera qua vai Minh nhìn thẳng mặt anh Phong), rồi mới tới thoại.
function wake(K, st, def) {
  st.stage = 'wakescene'; st.wakeT = 3.2;
  if (st.marker) st.marker.visible = false;
  if (!st.wakeNpc && K.ctx.scene) {
    const npc = K.makeNpc(K.KIT.copCloth, null, 'anh Phong');
    const grp = npc && npc.group ? npc.group : npc;
    if (grp) {
      const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
      grp.position.set(st.j.x + fx * 1.75, 0, st.j.z + fz * 1.75);
      K.ctx.scene.add(grp);
      st.wakeNpc = npc;
    }
  }
}

function doWake(K, st, def) {
  st.over = true;
  dropWakeNpc(st);
  // the envelope choice is remembered in Anh Phong's file after the dream
  if (st.envelope) K.hoso('Nằm mơ làm công an mà vẫn nhận phong bì',
    'Played cop in a dream and still took the envelope', 'story');
  K.succeed(WAKE);
}

function dropWakeNpc(st) {
  const npc = st.wakeNpc;
  st.wakeNpc = null;
  if (!npc) return;
  const grp = npc.group ? npc.group : npc;
  if (grp && grp.parent) grp.parent.remove(grp);   // story_cast tự dispose người đã gỡ
}

function tick(h, st, def, K) {
  if (st.over || !st.j) return;
  const ctx = K.ctx, s = ctx.player.state, j = st.j;
  // pin Minh at the junction centre; ← → turn his head (and the camera)
  // (wakescene: freeze — Anh Phong đứng yên, quay sẽ quay NPC ra khỏi khung)
  const rot = st.stage === 'wakescene' ? 0
    : (held(st, 'ArrowLeft') ? 1 : 0) - (held(st, 'ArrowRight') ? 1 : 0);
  st.yaw += rot * 2.3 * h;
  s.x = j.x; s.z = j.z; s.heading = st.yaw; s.vx = 0; s.vz = 0;
  if (st.stage === 'play') {
    st.spawnT -= h;
    if (st.spawnT <= 0 && st.bikes.length < 2) {
      spawnBike(K, st, def);
      st.spawnT = 1.0 + st.rng() * 1.4;         // one by one, "từng xe một"
    }
    stepBikes(K, st, h, def);
    aimBike(K, st);
  } else if (st.stage === 'card') {
    st.cardT -= h;                              // round card: world frozen
    if (st.cardT <= 0) st.stage = 'play';
  } else if (st.stage === 'finale') {
    st.finT -= h;
    if (st.finT <= 0) {
      for (const b of st.bikes.slice()) removeBike(K, st, b);
      spawnCargo(K, st);
      st.stage = 'chase';
    }
  } else if (st.stage === 'chase') {
    stepBikes(K, st, h, def);
    aimBike(K, st);
  } else if (st.stage === 'closeup') {
    st.closeT -= h;
    if (st.closeT <= 0) wake(K, st, def);
  } else if (st.stage === 'wakescene') {
    st.wakeT -= h;
    if (st.wakeT <= 0) doWake(K, st, def);
  }
  // VIEC vòng 2 mục 5: động tác tay lên môi khi thổi còi (không có clip có sẵn —
  // xoay xương tay trực tiếp; player.update chạy trước addon tick nên pose giữ
  // tới hết frame). Best-effort: không kiểm chứng được trong headless.
  if (st.gestureT > 0) {
    st.gestureT -= h;
    const pch = ctx.player.pchar;
    const up = pch && pch.group && pch.group.getObjectByName('UpperArmR');
    const lo = pch && pch.group && pch.group.getObjectByName('LowerArmR');
    if (up) { up.rotation.x = -1.45; up.rotation.z = -0.25; }
    if (lo) { lo.rotation.x = -1.75; }
  } else if (st.gestureT > -1) {
    st.gestureT = -2;                            // chỉ reset một lần
    const pch = ctx.player.pchar;
    const up = pch && pch.group && pch.group.getObjectByName('UpperArmR');
    const lo = pch && pch.group && pch.group.getObjectByName('LowerArmR');
    if (up) { up.rotation.x = 0; up.rotation.z = 0; }
    if (lo) { lo.rotation.x = 0; }
  }
  if (!st.over) camera(K, st);   // wake() ends the mission (end() nulls freeCam) — don't recreate it
}

// VIEC vòng 2 mục 6: khoảnh khắc cận cảnh kết màn — seatRider đã gập cột sống
// Minh về trước 0.68 rad để hai tay với ghi-đông (biker.js), nên mặt Minh chúi
// xuống đất. Bật thẳng lưng + ngẩng đầu, IK lại tay lên ghi-đông và ẩn mũi tên
// mục tiêu để khung hình là MẶT Minh + toàn bộ gánh hàng.
function poseFinale(K, st) {
  const THREE = K.THREE;
  if (st.marker) st.marker.visible = false;
  const cb = st.bikes.filter((b) => b.kind === 'cargo')[0] || st.bikes[0];
  const d = cb && cb.driver;
  if (!d || !d.group) return;
  // smoke headless: group giả không có getObjectByName — bỏ qua posing
  if (typeof d.group.getObjectByName !== 'function') return;
  d.group.rotation.x = 0;
  d.group.rotation.y = -0.55;   // xoay nhẹ về phía camera để lộ mặt
  // clip 'drive' tự gập ~0.4 rad mỗi đốt → đặt giá trị TUYỆT ĐỐI cho thẳng lưng
  for (const [n, a] of [['Abdomen', 0.06], ['Torso', 0.06], ['Chest', 0.08],
    ['Neck', 0.0], ['Head', 0.0]]) {
    const b = d.group.getObjectByName(n);
    if (b) b.rotation.x = a;
  }
  d.group.updateMatrixWorld(true);
  try { aimArmsAtBars(THREE, cb.g, d); } catch (e) { /* headless: không có bars */ }
}

// over-the-shoulder while playing, face close-up during the finale
function camera(K, st) {
  const ctx = K.ctx, j = st.j;
  const cam = ctx.freeCam || (ctx.freeCam = { p: [0, 0, 0], l: [0, 0, 0] });
  if (st.stage === 'closeup' && st.bikes.length) {
    // VIEC vòng 2 mục 6: camera phải thấy MẶT Minh và TOÀN BỘ hàng (tủ lạnh,
    // 2 con lợn, cây quất) — round 1 dán sát phía sau nên chỉ thấy lưng.
    // Xe đỗ ở j.z + d (9 m), quay mặt về phía người chơi (-z): camera đặt
    // chếch 3/4 phía trước-bên phải xe, nhìn chéo xuống xe → thấy mặt nghiêng
    // và cả gánh hàng phía sau tài xế.
    const cb = st.bikes.filter((b) => b.kind === 'cargo')[0] || st.bikes[0];
    const p = cb.g.position;
    cam.p[0] = p.x + 1.6; cam.p[1] = 1.52; cam.p[2] = p.z - 1.75;
    cam.l[0] = p.x - 0.1; cam.l[1] = 1.40; cam.l[2] = p.z + 0.35;
    return;
  }
  if (st.stage === 'wakescene') {
    // VIEC vòng 2 mục 7: qua vai Minh, nhìn thẳng mặt Anh Phong đang đứng
    // trước (NPC tự quay về phía người chơi qua story_cast.tick)
    const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
    const rx = -fz, rz = fx;                       // right of travel
    cam.p[0] = j.x - fx * 1.35 - rx * 0.85; cam.p[1] = 1.8; cam.p[2] = j.z - fz * 1.35 - rz * 0.85;
    const npc = st.wakeNpc;
    const grp = npc && (npc.group || npc);
    if (grp && grp.position) { cam.l[0] = grp.position.x; cam.l[2] = grp.position.z; }
    else { cam.l[0] = j.x + fx * 1.75; cam.l[2] = j.z + fz * 1.75; }
    cam.l[1] = 1.42;
    return;
  }
  const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
  // right of travel = (-fz, 0, fx): camera sits back-left, looking past Minh
  cam.p[0] = j.x - fx * 3.1 - fz * 0.55; cam.p[1] = 1.78; cam.p[2] = j.z - fz * 3.1 + fx * 0.55;
  cam.l[0] = j.x + fx * 12; cam.l[1] = 1.3; cam.l[2] = j.z + fz * 12;
}

function hud(st, def, en) {
  if (st.stage === 'card') {
    const c = CARDS[st.round] || CARDS[0];
    return { prog: en ? c.en : c.vi, bar: -1 };
  }
  return {
    prog: en ? 'Caught ' + st.caught + '/' + GOAL + ' — trust ' + st.trust
      : 'Bắt đúng ' + st.caught + '/' + GOAL + ' — Uy tín ' + st.trust,
    bar: st.caught / GOAL,
  };
}

function key(e, st, def, K) {
  if (st.over) return false;
  const s = st.stage;
  if (s !== 'play' && s !== 'card' && s !== 'finale' && s !== 'chase' && s !== 'closeup' && s !== 'wakescene') return false;
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowDown') return true;
  if (e.code === 'Space') {
    if (s === 'play' || s === 'chase') whistle(K, st, def);
    return true;                                // swallow Space while the dream runs
  }
  return false;
}

// runs on every exit path (win, fail, abandon): keys, clothes, camera, body
function end(st, def, K) {
  const ctx = K.ctx;
  if (st.onDown) {
    window.removeEventListener('keydown', st.onDown);
    window.removeEventListener('keyup', st.onUp);
    window.removeEventListener('blur', st.onBlur);
    st.onDown = st.onUp = st.onBlur = null;
  }
  for (const b of st.bikes.slice()) removeBike(K, st, b);
  dropWakeNpc(st);
  // VIEC vòng 2 mục 3: trả gợi ý gốc của tips.js, gỡ gợi ý riêng
  if (st.hintEl && st.hintEl.parentNode) st.hintEl.parentNode.removeChild(st.hintEl);
  st.hintEl = null;
  if (st.tipCss && st.tipCss.parentNode) st.tipCss.parentNode.removeChild(st.tipCss);
  st.tipCss = null;
  if (st.undress) { try { st.undress(); } catch (e) { /* pchar already reset */ } st.undress = null; }
  // mục 4: trả mũ về như cũ (ẩn khi đi bộ + màu gốc)
  const pch = ctx.player.pchar;
  if (pch && pch.hat) {
    if (st.hatWas != null) pch.hat.visible = st.hatWas;
    if (st.hatHex != null) pch.hat.traverse((q) => {
      if (q.isMesh && q.material && q.material.color) q.material.color.setHex(st.hatHex);
    });
  }
  ctx.freeCam = null;
  if (st.marker && st.marker.parent) st.marker.parent.remove(st.marker);
  st.marker = null;
  if (st.pX != null) ctx.player.teleport(st.pX, st.pZ, st.pH);
  if (st.wasRiding && st.veh) ctx.player.attachVehicle(st.veh);
}

export const troAnhPhong = { init, tick, hud, key, end };