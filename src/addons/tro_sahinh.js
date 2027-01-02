// tro_sahinh.js — mission 34 "Thi sa hình": the motorbike licence test on a yard
// next to Thợ Cường's shop. One continuous painted lane: figure 8, narrow straight,
// cone slalom, bumps. Touch a line or a cone: -5. Under 80 points: start again.
// Everything comes from K; the visuals added by VIEC step 2 live in hinh_m34.js.
// Lengths in metres, local x east, z south.
import { HINH34 } from './hinh_m34.js';

const YARD = { x: -70, z: -556 };       // open ground 60 m east of the shop, no road, no water
const STEP = 0.25;                       // distance between two points of the centre line
const START = 100, MINUS = 5, PASS = 80;
const BUMP_V = 5.6;                      // m/s, about 20 km/h
const PARTS = [
  { vi: 'Vòng số 8', en: 'Figure 8', half: 1.25 },
  { vi: 'Đường hẹp', en: 'Narrow lane', half: 0.65 },
  { vi: 'Luồn cọc', en: 'Cones', half: 1.35 },
  { vi: 'Gồ ghề, đi chậm dưới 20 km/h', en: 'Bumps, under 20 km/h', half: 1.25 },
  { vi: 'Cầu ván', en: 'Plank bridge', half: 0.5 },
];
const LINK = 1.6;                        // half width between two parts
const SP = 'Loa sân thi';
const SAY = {
  line: { vi: 'Chạm vạch! Trừ năm điểm!', en: 'Touched the line! Minus five!' },
  cone: { vi: 'Đổ cọc rồi! Trừ năm điểm!', en: 'Cone down! Minus five!' },
  fast: { vi: 'Xóc bay cả mũ! Trừ năm điểm!', en: 'Too fast over the bumps! Minus five!' },
  lost: { vi: 'Thí sinh đi đâu đấy? Quay lại sân! Trừ năm điểm!', en: 'Where are you going? Back to the lane! Minus five!' },
  fall: { vi: 'Tắm luôn rồi! Trừ năm điểm!', en: 'Splash! Straight into the mud! Minus five!' },
};
const FAIL = { sp: SP, vi: 'Thí sinh Minh: trượt! Mời quay lại vạch xuất phát.', en: 'Minh: failed! Back to the start line, please.' };

// ---- the lane: a list of points {x, z, part (0-3 or -1), half} ----
function buildPath() {
  const P = [];
  const add = (x, z, part) => P.push({ x, z, part, half: part < 0 ? LINK : PARTS[part].half });
  const line = (x0, z0, x1, z1, part) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / STEP);
    for (let i = 0; i < n; i++) add(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, part);
  };
  // from angle a0, turning by da (radians) around (cx, cz)
  const arc = (cx, cz, r, a0, da, part) => {
    const n = Math.round(Math.abs(da) * r / STEP);
    for (let i = 0; i < n; i++) { const a = a0 + da * i / n; add(cx + Math.cos(a) * r, cz + Math.sin(a) * r, part); }
  };
  const H = Math.PI / 2, T = Math.PI * 2;
  line(-20, -12, -4, -12, -1);
  arc(-4, -18, 6, H, -T, 0);             // upper ring, then lower ring, through the same point
  arc(-4, -6, 6, -H, T, 0);
  line(-4, -12, 12, -12, -1);
  arc(12, -7, 5, -H, H, -1);
  line(17, -7, 17, 9, 1);
  arc(12, 9, 5, 0, H, -1);
  for (let x = 12; x > -16; x -= STEP) add(x, 14 + 1.4 * Math.sin((12 - x) * Math.PI / 7) * Math.min(1, (12 - x) / 2, (x + 16) / 2), 2);
  arc(-16, 19, 5, -H, -Math.PI, -1);
  line(-16, 24, -12, 24, -1);
  line(-12, 24, 6, 24, 3);
  line(6, 24, 11.5, 24, -1);
  line(11.5, 24, 20.5, 24, 4);        // plank bridge: 9 m of narrow wood over the mud
  line(20.5, 24, 22, 24, -1);         // run-out to the finish strip
  // a link narrows over its last 2.5 m into the next part, so the painted edge has no step
  const M = Math.round(2.5 / STEP), base = P.map((p) => p.half);
  P.forEach((p, i) => {
    if (p.part >= 0) return;
    for (let k = 1; k <= M; k++) for (const j of [i - k, i + k]) {
      if (!P[j] || P[j].part < 0) continue;
      const u = (k - 1) / M, h = base[j] + (LINK - base[j]) * u * u * (3 - 2 * u);
      if (h < p.half) p.half = h;
    }
  });
  return P;
}
const CONES = [8.5, 1.5, -5.5, -12.5].map((x) => ({ x, z: 14 }));   // the lane swings round each of them

// nearest point of the lane, looked for only around where the rider was
function nearest(P, i, x, z) {
  let best = i, bd = 1e9;
  for (let k = Math.max(0, i - 12); k <= Math.min(P.length - 1, i + 24); k++) {
    const d = Math.hypot(P[k].x - x, P[k].z - z);
    if (d < bd) { bd = d; best = k; }
  }
  return { i: best, d: bd };
}

// ---- drawing ----
function ribbon(THREE, pts, wide, y, mat) {   // pts: [{x,z,nx,nz}|null], null = gap
  const pos = [], idx = [];
  let prev = -1;
  for (const p of pts) {
    if (!p) { prev = -1; continue; }
    const b = pos.length / 3;
    pos.push(p.x + p.nx * wide, y, p.z + p.nz * wide, p.x - p.nx * wide, y, p.z - p.nz * wide);
    if (prev >= 0) idx.push(prev, prev + 1, b, prev + 1, b + 1, b);
    prev = b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}
const btx = [];                                                            // sign textures we own (disposed in end())
function board(THREE, text, w, h, bg) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * h / w);
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(12, 12, c.width - 24, c.height - 24);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let px = c.height * 0.5;
  do { g.font = '800 ' + px + 'px "Be Vietnam Pro",system-ui,sans-serif'; px -= 4; } while (g.measureText(text).width > c.width - 60 && px > 12);
  g.fillText(text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: t });
  const geo = new THREE.PlaneGeometry(w, h);
  btx.push(t, mat, geo);
  return new THREE.Mesh(geo, mat);
}
function draw(st, K) {
  const THREE = K.THREE, P = st.path, root = new THREE.Group();
  root.name = 'sahinh';
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const flat = (c, o) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: o < 1, opacity: o, depthWrite: o === 1 });
  const at = (m, x, y, z, ry) => { m.position.set(x, y, z); if (ry) m.rotation.y = ry; root.add(m); return m; };
  const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

  const h34tex = [];                                                     // canvas textures we own (disposed in end())
  const atex = HINH34.asphalt(THREE); h34tex.push(atex);
  at(box(46, 0.06, 56, new THREE.MeshLambertMaterial({ map: atex })), 0, 0, 0);   // worn tarmac, not a flat grey slab
  const kerb = lam(0xd8d4c8);
  at(box(46.5, 0.16, 0.25, kerb), 0, 0.02, -28); at(box(46.5, 0.16, 0.25, kerb), 0, 0.02, 28);
  at(box(0.25, 0.16, 56, kerb), 23, 0.02, 0);
  for (const s of [-1, 1]) at(box(0.25, 0.16, s < 0 ? 12 : 36, kerb), -23, 0.02, s < 0 ? -22 : 10);   // gate gap at the start

  const nrm = P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
    return { nx: -dz / L, nz: dx / L };
  });
  const white = flat(0xf4f4ee, 1);
  for (const side of [-1, 1]) {
    root.add(ribbon(THREE, P.map((p, i) => {
      if (p.part === 4 || p.part === 3) return null;   // no paint on the bridge or the bump pad (hinh_m34 paints its own)
      const x = p.x + nrm[i].nx * p.half * side, z = p.z + nrm[i].nz * p.half * side;
      // no paint inside another stretch of the lane (the middle of the 8)
      for (let k = 0; k < P.length; k += 2) if (Math.abs(k - i) > 16 && Math.hypot(P[k].x - x, P[k].z - z) < P[k].half - 0.05) return null;
      return { x, z, nx: nrm[i].nx, nz: nrm[i].nz };
    }), 0.07, 0.045, white));
  }
  st.guide = ribbon(THREE, P.map((p, i) => ({ x: p.x, z: p.z, ...nrm[i] })), 0.28, 0.04, flat(0xffd166, 0.55));
  root.add(st.guide);                    // only the next few metres are shown (drawRange)

  for (let i = 0; i < 6; i++) at(box(0.4, 0.02, 0.32, i % 2 ? white : flat(0x22252a, 1)), -20, 0.04, -13.2 + i * 0.4 + 0.2);
  for (let i = 0; i < 6; i++) at(box(0.4, 0.02, 0.32, i % 2 ? white : flat(0x22252a, 1)), 20.7, 0.04, 22.8 + i * 0.4 + 0.2);

  st.cones = CONES.map((c) => {
    const g = new THREE.Group();
    const a = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.62, 10), lam(0xf26b1d)); a.position.y = 0.36; g.add(a);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.125, 0.12, 10), lam(0xffffff)); b.position.y = 0.36; g.add(b);
    const f = box(0.4, 0.05, 0.4, lam(0xd4540f)); f.position.y = 0.05; g.add(f);
    at(g, c.x, 0, c.z);
    return { x: c.x, z: c.z, g, down: false };
  });
  // the bump stretch and the mud + plank bridge are built by HINH34.decorate below
  const signPost = lam(0x8d9299);
  for (const dz of [-1.7, 1.7]) at(box(0.09, 2.2, 0.09, signPost), 10.6, 1.1, 20.4 + dz);
  const b5 = board(THREE, 'BÀI 5 · CẦU VÁN', 3.6, 1.0, '#1d5fa8');
  b5.position.set(10.6, 2.3, 20.4); b5.rotation.y = -Math.PI / 2; root.add(b5);   // faces the rider (coming from -x)

  { // rows of old tyres — one instanced mesh instead of 17 separate draws
    const tm = new THREE.InstancedMesh(new THREE.TorusGeometry(0.28, 0.11, 6, 12), lam(0x1d1f22), 34);
    const dummy = new THREE.Object3D();
    let k = 0;
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
      if (s > 0 && i === 8) continue;                // gap: the plank bridge run-out ends here
      for (let t = 0; t < 2; t++) {                  // two-tyre stack: sidewall band + offset seam read as tyres
        dummy.position.set(s * 21.5 + t * 0.05, 0.10 + t * 0.19, -24 + i * 6 + (s < 0 && i === 2 ? 1.6 : 0) - t * 0.04);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.updateMatrix(); tm.setMatrixAt(k++, dummy.matrix);
      }
    }
    tm.count = k; tm.instanceMatrix.needsUpdate = true; tm.frustumCulled = false;
    root.add(tm);
  }
  const post = lam(0x8d9299);
  const sign = (text, x, z, ry) => { at(box(0.08, 1.9, 0.08, post), x, 0.95, z); at(box(0.42, 0.08, 0.42, lam(0x777c82)), x, 0.04, z); for (const b of [0, Math.PI]) at(board(THREE, text, 2.6, 0.7, '#1d5fa8'), x + Math.sin(ry + b) * 0.05, 2.1, z + Math.cos(ry + b) * 0.05, ry + b); };
  sign('1. VÒNG SỐ 8', -13, -20, -Math.PI / 2 + 0.3);
  sign('2. ĐƯỜNG HẸP', 20, -7, Math.PI);
  sign('3. LUỒN CỌC', 13, 17.4, Math.PI / 2);
  sign('4. GỒ GHỀ', -13.5, 21.2, -Math.PI / 2);
  for (const z of [-15, -9]) at(box(0.16, 3.0, 0.16, post), -23, 1.5, z);
  for (const b of [-1, 1]) at(board(THREE, 'SÂN SA HÌNH HỒ TÂY', 5.6, 0.7, '#b3261e'), -23 + b * 0.05, 2.42, -12, b * Math.PI / 2);
  // examiner's table and loudspeaker
  at(box(1.5, 0.06, 0.7, lam(0xc7a06a)), -15, 0.74, -8.4); for (const dx of [-0.65, 0.65]) at(box(0.06, 0.72, 0.6, post), -15 + dx, 0.37, -8.4);
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.08, 0.45, 12), lam(0xdadde2)); horn.rotation.z = Math.PI / 2;
  at(box(0.07, 2.5, 0.07, post), -13.8, 1.25, -8); at(horn, -13.6, 2.5, -8);

  HINH34.decorate(st, K, root, THREE, P, YARD, snd, h34tex);   // bump pad, bridge, yard scenery, crowd
  K.addProp(root, YARD.x, YARD.z);
  // people: the lady on the loudspeaker, and three waiting their turn
  const who = [['Chị giám thị', 0x2f6fb3, -15, -7.6, Math.PI], ['Anh thí sinh', 0xd9534f, -20.5, -20, 1.2], ['Cô thí sinh', 0x8aa6d6, -19.3, -20.8, 1.0], ['Chú thí sinh', 0x6b8f5a, -18.2, -21.4, 0.8]];
  for (const [name, shirt, x, z, yaw] of who) {
    const g = K.realPerson && K.realPerson(shirt, name);
    if (!g) continue;                    // no figure yet: nobody rather than a block
    K.addProp(g, YARD.x + x, YARD.z + z); g.rotation.y = yaw;
  }
}

// ---- sound (same little WebAudio helper as tro_dzo.js) ----
let AC = null;
function snd(K, f0, f1, t, v, type) {
  if (typeof AudioContext === 'undefined' || (K.ctx.audio && K.ctx.audio.muted)) return;
  try {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t);
    o.connect(g); g.connect(AC.destination); o.start(n); o.stop(n + t);
  } catch (e) { /* no audio */ }
}

// ---- playing ----
function say(K, L, col) {
  K.toast('📢 ' + L.vi, L.en, col || '#ff4d6d');
  const v = K.ctx && K.ctx.voice;
  if (v && v.say) v.say(SP, L.vi);
}
function lose(st, K, why) {
  st.pts -= MINUS; st.why = why; st.errs++;
  if (st.pts >= PASS) { say(K, SAY[why]); return; }
  st.phase = 'failed'; st.tries++;
  K.talk([{ sp: SP, vi: SAY[why].vi, en: SAY[why].en }, FAIL], { after: () => begin(st, K) });
}
function splash(st, K) {                 // mud water flying up when the bike falls off the plank
  const K3 = K.THREE;
  if (!st.spb) { st.spb = { g: new K3.SphereGeometry(0.07, 6, 5), m: new K3.MeshBasicMaterial({ color: 0x5f4c31 }) }; }
  const px = K.px(), pz = K.pz();
  for (let i = 0; i < 26; i++) {
    const d = new K3.Mesh(st.spb.g, st.spb.m);
    const a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * 2.2;
    d.position.set(px + (Math.random() - 0.5) * 0.8, 0.25 + Math.random() * 0.3, pz + (Math.random() - 0.5) * 0.6);
    d.userData = { v: { x: Math.cos(a) * r, y: 2.2 + Math.random() * 2.6, z: Math.sin(a) * r }, t: 0.9 + Math.random() * 0.5 };
    st.splash.push(d); K.ctx.scene.add(d);
  }
}
function dropStep(st, K, h) {            // splash drops fall and disappear; plank keeps creaking
  for (let i = st.splash.length - 1; i >= 0; i--) {
    const d = st.splash[i], u = d.userData;
    u.v.y -= 9.8 * h; u.t -= h;
    d.position.x += u.v.x * h; d.position.y += u.v.y * h; d.position.z += u.v.z * h;
    if (u.t <= 0 || d.position.y < 0.02) { K.ctx.scene.remove(d); st.splash.splice(i, 1); }
  }
}
function fall5(st, K) {                  // off the plank into the mud: -5, splash, back to the plank head
  st.pts -= MINUS; st.why = 'fall'; st.errs++;
  splash(st, K); snd(K, 520, 70, 0.3, 0.18, 'sawtooth');
  if (st.pts < PASS) {
    st.phase = 'failed'; st.tries++;
    K.talk([{ sp: SP, vi: SAY.fall.vi, en: SAY.fall.en }, FAIL], { after: () => begin(st, K) });
    return;
  }
  say(K, SAY.fall);
  const b = st.path[st.bri0], pl = K.ctx && K.ctx.player;
  if (pl && pl.teleport) pl.teleport(YARD.x + b.x, YARD.z + b.z, Math.PI / 2);
  st.i = st.bri0; st.out = false; st.outT = 0;
}
function begin(st, K) {                  // on the start line, nose down the lane
  const p = st.path[2], pl = K.ctx && K.ctx.player;
  st.phase = 'run'; st.pts = START; st.i = 2; st.out = false; st.outT = 0; st.fastT = 0; st.errs = 0;
  for (const c of st.cones || []) { c.down = false; c.g.rotation.set(0, 0, 0); c.g.position.y = 0; }
  if (pl && pl.teleport) pl.teleport(YARD.x + p.x, YARD.z + p.z, Math.PI / 2);
  K.setBeacon([]);
  guide(st);
}
function guide(st) {
  const a = st.path[Math.min(st.path.length - 1, st.i + 7)];
  st.aimX = YARD.x + a.x; st.aimZ = YARD.z + a.z;   // where to steer now (test riders read this)
  if (st.guide) st.guide.geometry.setDrawRange(Math.max(0, st.i + 3) * 6, 36 * 6);   // the next 9 m
}
function init(st, def, spot, K) {
  st.path = buildPath();
  st.phase = 'go'; st.pts = START; st.i = 0; st.tries = 1; st.errs = 0; st.nag = 0; st.cones = null; st.guide = null;
  st.time = 0; st.creak = 0; st.splash = []; st.spb = null; st.plank = null; st.hint5 = false;
  st.bri0 = st.path.findIndex((p) => p.part === 4);
  try { draw(st, K); } catch (e) { console.warn('sa hinh draw:', e && e.message); }
  if (!st.cones) st.cones = [];
  guide(st);
  K.setBeacon([{ x: YARD.x - 20, z: YARD.z - 12, color: K.KIT.uiGold, h: 20, label: 'Vạch xuất phát' }]);
}
function tick(h, st, def, K) {
  st.time += h; dropStep(st, K, h);
  HINH34.ambient(st, K, h);                       // dust, blink, grandstand (display only)
  if (st.phase === 'failed' || st.phase === 'won') return;
  const s = K.ctx.player.state, x = K.px() - YARD.x, z = K.pz() - YARD.z;
  if (s.onFoot || !s.vehicle) {
    st.nag -= h;
    if (st.nag <= 0 && (st.phase === 'run' || Math.hypot(x + 20, z + 12) < 12)) { st.nag = 7; K.toast('Thi lái xe thì phải ngồi trên xe chứ!', 'You need to be on the bike for a riding test!', '#ffd166'); }
    return;
  }
  if (st.phase === 'go') {
    if (Math.hypot(x + 20, z + 12) < 5) {
      begin(st, K);
      K.toast('Đi theo vệt vàng, đừng chạm vạch trắng. Trên ' + PASS + ' điểm là đỗ!', 'Follow the yellow strip, stay off the white lines. ' + PASS + ' points to pass!', '#8ad3ff');
    }
    return;
  }
  const n = nearest(st.path, st.i, x, z), P = st.path[n.i];
  if (n.d < P.half + 2) st.i = n.i;      // far off the lane: progress waits
  st.part = P.part;
  guide(st);
  HINH34.bumpTick(st, K, h, P.part === 3, x, z);  // display-only bike bounce over the cows
  const out = n.d > P.half + (st.out ? -0.1 : 0.05);
  st.outT = out ? st.outT + h : 0;
  if (out && !st.out) {
    st.out = true;
    if (P.part === 4) { fall5(st, K); return; }   // off the plank: into the mud
    lose(st, K, 'line'); return;
  }
  st.out = out;
  if (P.part === 4) {                             // on the bridge: it sags and creaks
    if (!st.hint5) {
      st.hint5 = true;
      K.toast('Cầu ván hẹp: đi chậm thôi, rơi là tắm bùn!', 'Narrow plank bridge — fall in and it is minus five!', '#ffd166');
    }
    st.creak -= h;
    if (st.creak <= 0) { st.creak = 0.55 + Math.random() * 0.5; snd(K, 150, 88, 0.22, 0.06, 'sawtooth'); }
    if (st.plank) {                             // the deck dips and quivers under the wheels
      const tgt = -0.035 - 0.012 * Math.sin(st.time * 17);
      st.plank.position.y += (tgt - st.plank.position.y) * Math.min(1, h * 10);
    }
  } else if (st.plank && st.plank.position.y !== 0) {
    st.plank.position.y *= Math.max(0, 1 - h * 6);
  }
  if (st.outT > 4) { st.outT = 0; lose(st, K, 'lost'); return; }
  for (const c of st.cones) if (!c.down && Math.hypot(c.x - x, c.z - z) < 0.5) {
    c.down = true; c.g.rotation.z = 1.45; c.g.position.y = 0.1;
    lose(st, K, 'cone'); return;
  }
  st.fastT -= h;
  if (P.part === 3 && Math.abs(K.speed()) > BUMP_V + 0.4 && st.fastT <= 0) { st.fastT = 3; lose(st, K, 'fast'); return; }
  if (st.i >= st.path.length - 6) {
    st.phase = 'won';
    K.cue && K.cue('ĐỖ RỒI! ' + st.pts + ' ĐIỂM', 'PASSED! ' + st.pts, '#8aff6a', 2, 0.6);
    K.succeed();
  }
}
function hud(st, def, en) {
  const obj = en ? 'Follow the yellow strip, stay off the white lines' : 'Đi theo vệt vàng, đừng chạm vạch trắng';
  if (st.phase === 'go') return { prog: en ? 'Ride to the yard next to the shop' : 'Phi xe sang sân sa hình ngay cạnh tiệm' };
  const k = st.part >= 0 ? st.part : -1;
  const name = k < 0 ? (en ? 'on to the next part' : 'sang phần sau') : (k + 1) + '/5 ' + (en ? PARTS[k].en : PARTS[k].vi);
  return { obj, prog: (en ? 'Points ' : 'Điểm ') + st.pts + ' · ' + name, bar: Math.min(1, st.i / (st.path.length - 6)) };
}
function end(st, def, K) {
  st.guide = null; st.cones = []; st.plank = null;
  if (K && K.ctx && st.splash) for (const d of st.splash) K.ctx.scene.remove(d);
  if (st.spb) { st.spb.g.dispose(); st.spb.m.dispose(); st.spb = null; }
  st.splash = [];
  for (const x of btx) x.dispose();               // sign textures, materials and planes
  btx.length = 0;
  HINH34.dispose(st, K);                          // our dust + canvas textures
}

export const SAHINH = { init, tick, hud, key: () => false, end, YARD, buildPath };
