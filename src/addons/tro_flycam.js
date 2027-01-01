// tro_flycam.js — ch8m37 "Flycam dây điện": one-button drone flight.
// A bird stole Phế Lu's gel wig and Minh chases it with the flycam: tap SPACE to
// lift, let go to drop, weave through 20 gaps between wire bundles on top and street
// junk below (tôn, bồn nước, dây phơi, biển hiệu, cành cây). The fat bird threads the
// gap centres 5-7 m ahead as a living guide, perches on the wires laughing after a
// crash, and gives the wig back at gap 20 for a 4 s win scene (Enter skips).
// Crash = big XẸT! + sparks, then respawn at the nearest checkpoint (gaps 0/5/10/15)
// — the mission never fails. Bald Phế Lu sprints below, one hand on his head.
import { chim, moc, mut, tim, chimDong, loa, phoi, dayChat, cot37, boDay37, cuon37, hopDen37, vien37, vatCan37, mat37, nhaGan37, nhaXa37, vest37, dienThoai } from './hinh_m37.js';
import { createMuon } from './muon_xe.js';

export const GAPS = 20;
const SPACING = 7, SPEED = 5.6, GRAV = -9.2, FLAP = 4.0, VYMIN = -6.5, RAD = 0.24, HW = 0.55;   // HW: half width of a gate, what you see is what you hit
const CEIL = 10.6, GND = 0.35;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- rules (no three.js, node-testable)
export function newGame(rnd) {
  const r = rnd || Math.random;
  const gaps = [];
  let y = 5.4;
  for (let i = 0; i < GAPS; i++) {
    if (i) y = clamp(y + (r() - 0.5) * 2.4, 3.6, 8.4);
    gaps.push({ u: 7 + i * SPACING, y, h: 3.7 - 0.8 * i / (GAPS - 1), passed: false });
  }
  return { rnd: r, gaps, u: -3, y: 5.4, vy: 0, passed: 0, cp: 0, spin: 0, t: 0, crashT: 0, wait: true, ev: [], over: '' };
}
export function press(G) {
  if (G.over || G.crashT > 0) return;
  G.wait = false; G.vy = FLAP; G.ev.push('bay');
}
export function step(G, h) {
  if (G.over) return;
  G.t += h; G.spin += h * 42;
  if (G.crashT > 0) {                                   // tumble down, then respawn at the checkpoint
    G.crashT -= h; G.vy = Math.max(VYMIN, G.vy + GRAV * h);
    G.y = Math.max(GND, G.y + G.vy * h); G.u += SPEED * 0.25 * h;
    if (G.crashT <= 0) respawn(G);
    return;
  }
  if (G.wait) { G.vy = 0; return; }                     // hovers until the first tap, so nobody dies while reading
  G.vy = Math.max(VYMIN, G.vy + GRAV * h);
  G.u += SPEED * h;
  G.y += G.vy * h;
  if (G.y > CEIL) { G.y = CEIL; G.vy = Math.min(G.vy, 0); }     // the wire web above stops the climb
  if (G.y < GND) { G.y = GND; crash(G); return; }
  for (let i = G.passed; i < GAPS && i <= G.passed + 1; i++) {
    const g = G.gaps[i];
    if (g.passed || G.u + RAD <= g.u - HW) continue;
    if (G.y < g.y - g.h / 2 + RAD || G.y > g.y + g.h / 2 - RAD) { crash(G); return; }
    if (G.u - RAD <= g.u + HW) continue;
    g.passed = true; G.passed++;
    if (i % 5 === 0) G.cp = i;
    G.ev.push(['qua', i]);
    if (G.passed >= GAPS) { G.over = 'win'; G.ev.push('win'); return; }
  }
}
function crash(G) { G.crashT = 1.05; G.vy = 1.6; G.ev.push('xet'); }
function respawn(G) {
  const i = Math.min(G.cp, GAPS - 1), g = G.gaps[i];
  G.u = g.u - 5.5; G.y = g.y; G.vy = 0; G.passed = i; G.crashT = 0; G.wait = true;
  for (let j = i; j < GAPS; j++) G.gaps[j].passed = false;
  G.ev.push('phuc');
}

// ---------------------------------------------------------------- sound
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

// ---------------------------------------------------------------- shared geometry + materials
const GC = {};
function sg(K) {
  if (!GC.b) {
    const T = K.THREE;
    GC.b = new T.BoxGeometry(1, 1, 1); GC.c = new T.CylinderGeometry(1, 1, 1, 8);
    GC.s = new T.SphereGeometry(1, 8, 6); GC.spk = new T.SphereGeometry(0.05, 5, 4); GC.t = new T.TorusGeometry(0.42, 0.07, 6, 14);
  }
  return GC;
}
const MC = {};
function sm(K, col) {
  if (!MC[col]) MC[col] = new K.THREE.MeshLambertMaterial({ color: col });
  return MC[col];
}
const atW = (st, u, c) => ({ x: st.f.x + st.f.ux * u + st.f.cx * c, z: st.f.z + st.f.uz * u + st.f.cz * c });
const bones = (g) => ({ ua: g && g.getObjectByName('UpperArmR'), hd: g && g.getObjectByName('Head') });

// ---------------------------------------------------------------- scene
export function init(st, def, spot, K) {
  st.mine = []; st.drops = []; st.tags = []; st.G = newGame(); st.time = 0; st.winT = 0;
  st.fall = 0; st.spinZ = 0; st.qxU = -4.7; st.poseT = 0; st.hinted = false; st.crashAt = null;
  st.chimS = 'fly'; st.chirpT = 0; st.hatI = -1; st.hatT = 0; st.inst = []; st.wigFree = null;
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  // open ground by the lake: a long brick yard, chase camera, low walls out of the way
  const lake = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 };
  // farther out and 55 m back, or the end of this long street runs into real houses
  const p0 = { x: lake.x + Math.cos(0.25) * 372 - Math.sin(0.25) * 55, z: lake.z + Math.sin(0.25) * 372 + Math.cos(0.25) * 55 };
  let y = 0; try { y = K.ctx.city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  const cx = Math.cos(0.25), cz = Math.sin(0.25);
  st.f = { x: p0.x, y, z: p0.z, cx, cz, ux: cz, uz: -cx };
  st.face = Math.atan2(cx, cz);
  const at = (u, c) => atW(st, u, c);
  const add = (g, u, c, ry, h) => { const p = at(u, c); g.position.set(p.x, y + (h || 0), p.z); g.rotation.order = 'YXZ'; g.rotation.y = ry || 0; K.ctx.scene.add(g); st.mine.push(g); return g; };
  // VIEC 37: fixed bright-daytime look at ANY hour — hide the weather sky dome, flat
  // bright sky + thin fog. weather.update runs BEFORE addon ticks each frame, so
  // skyBright() in tick() re-asserts it every frame; end() restores the saved state.
  st.sky = { dome: (K.ctx.weather && K.ctx.weather.sky) || null, bg: K.ctx.scene.background, fc: K.ctx.scene.fog ? K.ctx.scene.fog.color.clone() : null, fd: K.ctx.scene.fog ? K.ctx.scene.fog.density : 0, col: new T.Color(0xcfe8f5) };
  const G = sg(K);
  // local-frame helpers: +x = along the flight (u), +z = towards the camera (c)
  const mk = (par, geo, col, w, h, d, x, yy, z, rx, rz) => {
    const m = new T.Mesh(geo, sm(K, col));
    m.scale.set(w, h, d); m.position.set(x, yy, z);
    if (rx) m.rotation.x = rx; if (rz) m.rotation.z = rz;
    par.add(m); return m;
  };
  const bx = (par, col, w, h, d, x, yy, z, rx, rz) => mk(par, G.b, col, w, h, d, x, yy, z, rx, rz);
  const cy = (par, col, w, h, d, x, yy, z, rx, rz) => mk(par, G.c, col, w, h, d, x, yy, z, rx, rz);
  const sp = (par, col, w, h, d, x, yy, z) => mk(par, G.s, col, w, h, d, x, yy, z);
  // the street floor: asphalt road (top at 0.35 = GND), tiled sidewalks, curbs, parked
  // motorbikes, plastic stools, ice-tea tables, vendor carts, trash bins — one call per family
  const MT = mat37(K); add(MT.g, 0, 0, st.face); st.inst.push(...MT.inst);
  // 20 gates: concrete poles with crossarms, sagging wire bundles curving down to each gap
  // top, hanging coils, grey electric boxes, street lamps, thin pale-red hit edge, and
  // real street junk below (phở cart, cây bàng, đèn đường, biển NHÀ TRỌ, ô dù quà)
  for (const b of [boDay37(K, st.G.gaps), cuon37(K, st.G.gaps),
    hopDen37(K, st.G.gaps), vien37(K, st.G.gaps, HW), vatCan37(K, st.G.gaps)]) {
    add(b.g, 0, 0, st.face); st.inst.push(...b.inst);
  }
  // VIEC 37: poles from the kho (cot_dien, ONE instanced draw call for all 20);
  // procedural cot37 stays only as the fallback if the kho model fails to load
  st.muon = createMuon(K.ctx);
  polesKho(st, K, cot37(K, st.G.gaps), add);
  sceneryKho(st, K, add);
  // the flycam: kho quadrocopter, 1.5x bigger than before, flat bright orange so it
  // reads against wires and sky; rotor discs + blinking LED stay as children for pose()
  const dr = new T.Group();
  dr.scale.setScalar(1.7); dr.rotation.order = 'YXZ';
  K.ctx.scene.add(dr); st.mine.push(dr); st.drone = dr;
  droneKho(st, K, dr);
  st.hook = moc(K); dr.add(st.hook);                                       // grab hook: hidden until gap 20
  // the wig thief: fat round bird with the glossy black wig clamped under it,
  // flying a few metres ahead of the flycam as a living guide
  const B = chim(K); st.chim = B; B.g.rotation.order = 'YXZ';
  K.ctx.scene.add(B.g); st.mine.push(B.g);
  st.hearts = tim(K, 14); st.inst.push(st.hearts);                         // win-scene hearts
  K.ctx.scene.add(st.hearts); st.mine.push(st.hearts);
  // Phế Lu: bald star sprinting under the flight line, head shielded, one arm up
  st.qx = add((K.realPerson && K.realPerson(0x3ad5a0, 'Phế Lu')) || new T.Group(), -4.7, 1.7, Math.atan2(st.f.ux, st.f.uz));
  st.qx.scale.setScalar(1.95);  // the story's focus, 1.5x bigger than round 1: reads at chase distance
  st.qxB = bones(st.qx);
  // the cast mixer re-poses the arms/head every frame (jog clip) and runs AFTER the
  // mission tick — re-apply the run pose on top of it by wrapping char.update
  const chr = st.qx.children.map((c) => c.userData && c.userData.char).find(Boolean);
  if (chr && chr.update && !chr.__m37) {
    chr.__m37 = 1; const orig = chr.update.bind(chr);
    chr.update = (dt) => { orig(dt); qxPose(st); };
  }
  // world-space arm IK (biker.js seatRider pattern): bone bind conventions are
  // a trap, so aim bones in world space and re-aim every frame after the mixer
  st.T3 = T;
  st.vH = new T.Vector3(); st.vS = new T.Vector3(); st.vE0 = new T.Vector3();
  st.vT = new T.Vector3(); st.vD = new T.Vector3(); st.vP = new T.Vector3();
  st.vPerp = new T.Vector3(); st.vF = new T.Vector3(); st.vTo = new T.Vector3();
  st.vO = new T.Vector3(); st.qP = new T.Quaternion(); st.qR = new T.Quaternion(); st.qT = new T.Quaternion();
  st.bR = ['UpperArmR', 'LowerArmR', 'HandR'].map((n) => st.qx.getObjectByName(n));
  st.bL = ['UpperArmL', 'LowerArmL', 'HandL'].map((n) => st.qx.getObjectByName(n));
  st.sideR = st.bR[0] ? (st.qx.worldToLocal(st.bR[0].getWorldPosition(st.vO)).x >= 0 ? 1 : -1) : -1;
  st.sideL = st.bL[0] ? (st.qx.worldToLocal(st.bL[0].getWorldPosition(st.vO)).x >= 0 ? 1 : -1) : 1;
  // headgear wrapper in bone space (bones are 100x): one hat per flight segment
  st.hatW = new T.Group(); st.hatW.scale.setScalar(0.01); st.hatW.position.set(0, 0.00105, 0);   // bone units ×100 = metres: 0.00105 = 10.5 cm above the skull
  if (st.qxB.hd) st.qxB.hd.add(st.hatW);
  st.hats = ['non', 'ro', 'mu', 'noi'].map((k) => { const m = mut(K, k); m.visible = false; st.hatW.add(m); return m; });
  const gl = new T.Mesh(G.s, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }));
  gl.scale.set(0.055, 0.03, 0.045); gl.position.set(0.02, 0.05, 0.075); st.hatW.add(gl);   // shiny bald-head glare
  // floral vest + big gold chain: local props on the Chest bone (story_cast.js untouched),
  // wrapper in bone space like hatW — bone units ×100 ×0.01 ≈ metres
  const chest = st.qx.getObjectByName('Chest');
  if (chest) {
    const vw = new T.Group(); vw.scale.setScalar(0.0072);      // hugs the torso: 0.37 bone units ≈ 0.52 m across at qx 1.95
    chest.add(vw); vw.add(vest37(K)); st.vestW = vw; st.mine.push(vw);
  }
  // phone livestreaming the win scene: hidden until the close-up, screen faces the camera
  st.phone = dienThoai(K); K.ctx.scene.add(st.phone); st.mine.push(st.phone);
  // pigeons on the ground: they scatter when the flycam gets close, then settle back
  st.pigs = [];
  for (let i = 0; i < 6; i++) {
    const p = new T.Group();
    sp(p, 0x9aa0a8, 0.17, 0.14, 0.24, 0, 0.14, 0);
    sp(p, 0x767c86, 0.08, 0.08, 0.08, 0, 0.27, 0.17);
    const u = 16 + i * 21 + (i % 2) * 6, c = i % 2 ? 3.4 : -4.4;
    add(p, u, c, st.face + i * 1.3);
    p.position.y = 0.35;
    st.pigs.push({ g: p, u, fly: 0, t: 0, dir: i % 2 ? 1 : -1, hw: { x: p.position.x, z: p.position.z } });
  }
  // two layers of Hanoi tube houses: the near detailed row (peeling walls, iron balconies,
  // shop signs) and a hazy far row that drifts at 0.45x the camera speed (parallax)
  st.watch = []; st.watchF = []; st.watchU = []; st.farG = null;
  {
    const NG = nhaGan37(K); add(NG.g, 0, -13.5, st.face); st.inst.push(...NG.inst);
    const NX = nhaXa37(K); st.farG = NX.g; add(NX.g, 0, -34, st.face); st.inst.push(...NX.inst);
    st.far0 = { x: NX.g.position.x, z: NX.g.position.z };
  }
  [[45, 0xc9b489, 0xd8843c], [108, 0x9db3c4, 0x4fa36b]].forEach((w, j) => {
    const fa = new T.Group(); add(fa, w[0], -13.6, st.face);
    bx(fa, w[1], 7.5, 9.5, 3.6, 0, 4.75, 0);
    bx(fa, 0x8a4a3a, 7.9, 0.25, 4.0, 0, 9.6, 0);
    bx(fa, 0xb9b2a4, 3.6, 0.16, 1.3, 0, 5.0, 2.35);
    bx(fa, 0x3a4048, 3.6, 0.75, 0.09, 0, 5.45, 2.95);
    bx(fa, 0x4a6a8a, 1.2, 1.3, 0.1, -1.9, 7.3, 1.83);
    bx(fa, 0x4a6a8a, 1.2, 1.3, 0.1, 1.9, 7.3, 1.83);
    bx(fa, 0x6a4a2f, 1.0, 2.0, 0.1, 0, 6.1, 1.83);
    const on = (K.realPerson && K.realPerson(w[2], '')) || new T.Group();
    on.position.set(0.9, 5.08, 2.4); fa.add(on); st.watch.push(on); st.watchF.push(fa); st.watchU.push(w[0]);
  });
  // street dressing: birds on the wires, loa phường on poles, balcony laundry,
  // tangled diagonals between the poles — the street has to look lived in
  {
    const perch = [];
    for (let i = 0; i < 10; i++) {
      const u = 12 + i * 14, up = i % 2;
      perch.push({ x: u, y: up ? 10.85 : 11.25, z: up ? -1.6 : -3.2, ry: 0.4 + (i * 0.7) % 1.6, col: i % 3 ? 0x8a8272 : 0x6e675c });
    }
    const pg = chimDong(K, perch); add(pg, 0, 0, st.face); st.inst.push(...pg.children);
    const lp = [];
    for (let i = 0; i < 4; i++) lp.push({ x: 20 + i * 38, y: 1.45, z: -10.8, ry: (i % 2) - 0.5 });
    const lg = loa(K, lp); add(lg, 0, 0, st.face); st.inst.push(...lg.children);
    const cl = [0xe86a8a, 0x5ab4e8, 0xf2d24a, 0x7dc97f, 0xf5efe0, 0xc79a9a];
    const pl = [];
    for (let i = 0; i < 18; i++) pl.push({ x: 16 + i * 7, y: 8.75 - (i % 3) * 0.12, z: i % 2 ? -4.6 : -5.1, ry: 0.2 * ((i % 3) - 1), col: cl[i % 6], w: 0.3 + (i % 3) * 0.06, h: 0.46 + (i % 2) * 0.14 });
    const pg2 = phoi(K, pl); add(pg2, 0, 0, st.face); st.inst.push(...pg2.children);
    const sg2 = [];
    for (let i = 0; i < 10; i++) {
      const x0 = -10 + i * 21, up = i % 2;
      sg2.push({ a: [x0, up ? 11.35 : 10.95, up ? -3.2 : -1.6], b: [x0 + 14, up ? 10.95 : 11.35, up ? -1.6 : -3.2] });
    }
    const dg = dayChat(K, sg2); add(dg, 0, 0, st.face); st.inst.push(...dg.children);
  }
  // chase camera, softly following the drone from behind-right
  st.stand = at(-5.4, 1.2); st.ry = Math.atan2(st.f.ux, st.f.uz);   // off the chase-cam axis
  const c0 = at(-3 + CU, CD);
  const l0 = at(-3 + CU, 0);
  st.cam = { p: [c0.x, y + CH, c0.z], l: [l0.x, y + CH, l0.z], flycam: true };
  K.ctx.freeCam = st.cam;
  K.setBeacon([]);
  st.off = keys(st, K);
  place(st, K);
}
function place(st, K) {
  const s = K.ctx.player && K.ctx.player.state; if (!s || !st.stand) return;
  if (Math.hypot(s.x - st.stand.x, s.z - st.stand.z) > 0.02 || Math.abs(s.vx || 0) + Math.abs(s.vz || 0) > 0.05 || s.heading !== st.ry) { try { K.ctx.player.teleport(st.stand.x, st.stand.z, st.ry); } catch (e) { /* headless */ } }
}
// ---------------------------------------------------------------- keys (Space only, no panels)
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const live = () => !st.over && !(K.ctx.state && K.ctx.state.paused) && !K.dead();
  const kd = (e) => { if (e.code !== 'Space' || e.repeat || !live()) return; e.preventDefault(); e.stopPropagation(); press(st.G); };
  window.addEventListener('keydown', kd, true);
  return () => { window.removeEventListener('keydown', kd, true); };
}

// ---------------------------------------------------------------- VIEC 37: kho props + bright sky
// swap a loaded model to unlit self-lit materials (DEP: no real lights added; the
// mission must read bright at ANY hour). flatCol: solid color, else keep the atlas map.
function unlit37(T, grp, flatCol) {
  grp.traverse((o) => {
    if (!o.isMesh) return;
    o.material = flatCol != null
      ? new T.MeshBasicMaterial({ color: flatCol })
      : new T.MeshBasicMaterial({ map: o.material.map || null, vertexColors: true, side: T.DoubleSide });
  });
}
// the flycam body comes from the kho; rotor discs / LED / ground shadow are tiny
// parts (allowed), sized for the ~2.6 m span = 1.5x the old procedural drone
function droneKho(st, K, dr) {
  const T = K.THREE, G = sg(K);
  st.rotors = [];
  for (const q of [[0.72, 0.72], [0.72, -0.72], [-0.72, 0.72], [-0.72, -0.72]]) {
    const r = new T.Mesh(G.c, new T.MeshBasicMaterial({ color: 0xfff2dc }));
    r.scale.set(0.5, 0.03, 0.5); r.position.set(q[0], 0.16, q[1]);
    dr.add(r); st.rotors.push(r);
  }
  st.led = new T.Mesh(G.s, new T.MeshBasicMaterial({ color: 0xff3b30 }));
  st.led.scale.setScalar(0.09); st.led.position.set(-0.35, 0.22, 0); dr.add(st.led);
  // soft round shadow on the street that follows the drone (no real lights needed)
  st.shad = new T.Mesh(new T.CircleGeometry(1, 14), new T.MeshBasicMaterial({ color: 0x20242a, transparent: true, opacity: 0.3, depthWrite: false }));
  st.shad.rotation.x = -Math.PI / 2; K.ctx.scene.add(st.shad); st.mine.push(st.shad);
  st.muon.get('kho/flycam', (m) => {
    if (!m || st.over) return;
    const body = m.clone(true);
    const bb = new T.Box3().setFromObject(body);
    body.position.sub(bb.getCenter(new T.Vector3()));                  // center on origin
    body.scale.setScalar(2.6 / Math.max(bb.max.x - bb.min.x, 0.01));   // ~2.6 m span
    unlit37(T, body, 0xff7a1a);                                        // flat orange, self-lit
    dr.add(body);
    // snap the rotor discs onto the body's top corners (bbox is dr-local here)
    body.updateMatrixWorld(true);
    const b2 = new T.Box3().setFromObject(body);
    const rx = (b2.max.x - b2.min.x) * 0.34, rz = (b2.max.z - b2.min.z) * 0.34, ry = b2.max.y * 0.9;
    st.rotors.forEach((r, i) => {
      r.position.set(i % 2 ? rx : -rx, ry, i < 2 ? rz : -rz);
      r.scale.set(0.42, 0.03, 0.42);
    });
  });
}
// 20 poles from kho/cot_dien in ONE instanced draw call; procedural cot37 = fallback
function polesKho(st, K, cotB, add) {
  const T = K.THREE;
  st.muon.inst('kho/cot_dien', st.G.gaps.length).then((im) => {
    if (st.over || K.dead()) return;
    if (!im) { add(cotB.g, 0, 0, st.face); st.inst.push(...cotB.inst); return; }
    const m = new T.Matrix4();
    st.G.gaps.forEach((q, i) => { m.makeScale(0.52, 0.52, 0.52); m.setPosition(q.u, 10.45, -3.2); im.set(i, m); });
    im.flush();
    unlit37(T, im.group, null);
    add(im.group, 0, 0, st.face);
  });
}
// roadside scenery from the kho: rural houses (mái nhà + chuồng) behind the near row,
// chicken coops (chuồng chim) between road and houses — one instanced draw call each
function sceneryKho(st, K, add) {
  const T = K.THREE;
  const put = (im, n, xs, cs, s0) => {
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3();
    for (let i = 0; i < n; i++) {
      e.set(0, 0.3 + i * 1.31, 0); q.setFromEuler(e);
      p.set(xs(i), 0, cs(i)); s.setScalar(s0 + (i % 3) * 0.1);
      m.compose(p, q, s); im.set(i, m);
    }
    im.flush(); unlit37(T, im.group, null); add(im.group, 0, 0, st.face);
  };
  st.muon.inst('kho/nha_que', 5).then((im) => {
    if (st.over || K.dead() || !im) return;
    put(im, 5, (i) => 14 + i * 29, (i) => -19.5 - (i % 2) * 3, 0.9);
  });
  st.muon.inst('kho/chuong_ga', 4).then((im) => {
    if (st.over || K.dead() || !im) return;
    put(im, 4, (i) => 24 + i * 33, (i) => (i % 2 ? -6.4 : -7.6), 1.0);
  });
}
// re-assert the bright sky every frame (weather.update ran earlier this frame)
function skyBright(st, K) {
  const w = K.ctx.weather; if (w && w.sky) w.sky.visible = false;
  K.ctx.scene.background = st.sky.col;
  const f = K.ctx.scene.fog;
  if (f) { f.color.copy(st.sky.col); if (f.isFogExp2) f.density = 0.0009; }
}

// ---------------------------------------------------------------- feedback
function sparks(st, K) {
  const c = st.crashAt, w = atW(st, c.u, 0), G = sg(K);
  for (let i = 0; i < 30; i++) {
    const m = new K.THREE.Mesh(G.spk, sm(K, i % 5 === 4 ? 0xfff3c4 : i % 2 ? 0xffd166 : 0xff7a3c));
    m.scale.setScalar(1.2 + Math.random() * 1.5);
    m.position.set(w.x, st.f.y + c.y, w.z);
    const a = Math.random() * 6.3, b = Math.random() * 6.3;
    m.userData.v = [st.f.ux * Math.cos(a) * 3 + st.f.cx * Math.sin(b) * 2, 1.5 + Math.random() * 3, st.f.uz * Math.cos(a) * 3 + st.f.cz * Math.sin(b) * 2];
    m.userData.t = 0.7 + Math.random() * 0.3;
    K.ctx.scene.add(m); st.drops.push(m);
  }
}
function onEv(e, st, K) {
  const G = st.G;
  if (Array.isArray(e)) {
    if (e[0] === 'qua') snd(K, 600 + e[1] * 24, 950 + e[1] * 24, 0.1, 0.07, 'triangle');
    return;
  }
  if (e === 'bay') snd(K, 480, 700, 0.06, 0.04, 'sine');
  else if (e === 'xet') {
    st.crashAt = { u: G.u, y: G.y }; st.fall = 1;
    snd(K, 300, 55, 0.4, 0.2, 'sawtooth'); snd(K, 900, 200, 0.15, 0.09, 'square');
    sparks(st, K);
    if (st.chimS === 'fly') { st.chimS = 'perch'; st.perchU = G.u + 2.5; st.laughT = 0; }   // bird lands on a wire and laughs
    K.cue('XẸT!', 'ZAP!', '#ffd166', 0.8, 0.7);
  } else if (e === 'phuc') { st.fall = 0; if (st.chimS === 'perch') st.chimS = 'fly'; snd(K, 300, 540, 0.14, 0.07, 'sine'); }
  else if (e === 'win') {
    K.cue('TÓM ĐƯỢC RỒI!', 'CAUGHT IT!', '#7dff9a', 1.1, 0.8);
    snd(K, 520, 780, 0.16, 0.12, 'triangle'); snd(K, 660, 990, 0.3, 0.1, 'triangle');
    st.hook.visible = true; st.chimS = 'win'; st.wigFree = false;
  }
}

// ---------------------------------------------------------------- per-frame
const CU = 3.4, CD = 12.2, CH = 5.75;                     // straight from the side: every gap reads at a glance
export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G; st.time += h;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  if (st.sky) skyBright(st, K);                                    // VIEC 37: bright sky at ANY hour
  step(G, h);
  for (const e of G.ev.splice(0)) onEv(e, st, K);
  if (st.farG) {                                             // far house row drifts at 0.45x the camera: parallax layer
    const d = (G.u + 3) * 0.45;
    st.farG.position.x = st.far0.x + st.f.ux * d;
    st.farG.position.z = st.far0.z + st.f.uz * d;
  }
  pose(st, K, h);
  if (G.over === 'win') {
    st.winT += h;
    if (st.winT > 4.0) { st.over = true; if (st.off) st.off(); st.off = () => {}; K.succeed(); }   // 4 s win scene, Enter skips
  }
}
// Enter skips the win scene (story.js calls this before the generic key handling)
function key37(e, st, def, K) {
  if (!st || !st.G || st.G.over !== 'win') return false;
  if (e.code !== 'Enter' && e.code !== 'NumpadEnter') return false;
  st.winT = 4.0; return true;
}
// Phế Lu's run pose, re-applied after the cast mixer every frame: one hand shields
// the bald head, the other points at the bird; faceplant on a crash, arms up on win
function qxPose(st) {
  const G = st.G, b = st.qxB; if (!b || !G) return;
  const T = st.T3; if (!T || !st.bR[0] || !st.bL[0]) return;
  const up = G.over === 'win' && st.winT > 2.6;
  if (b.hd) b.hd.rotation.x = st.fall > 0.5 ? 1.0 : -1.0;   // chin up at the bird
  b.hd.updateWorldMatrix(true, false);
  const H = st.vH; b.hd.getWorldPosition(H);
  const fx = st.f.ux, fz = st.f.uz, sx = fz, sz = -fx;      // run dir + his left side
  // two-bone IK, copied from biker.js aimArmsAtBars: world-space, bind-safe
  const ikArm = (bone, side, tx, ty, tz) => {
    const S = st.vS, E0 = st.vE0, Tg = st.vT, dir = st.vD, P = st.vP, perp = st.vPerp;
    bone[0].getWorldPosition(S); bone[1].getWorldPosition(E0); bone[2].getWorldPosition(Tg);
    const L1 = S.distanceTo(E0), L2 = E0.distanceTo(Tg);
    Tg.set(tx, ty, tz);
    const d = Math.min(Math.max(S.distanceTo(Tg), Math.abs(L1 - L2) * 1.005), (L1 + L2) * 0.995);
    dir.copy(Tg).sub(S).normalize();
    // elbow pole: out to the side and slightly back, in world space (yaw-aware)
    const cy = Math.cos(st.qx.rotation.y), sy = Math.sin(st.qx.rotation.y);
    const lx = side * 0.8, lz = -0.75;
    P.set(lx * cy + lz * sy, -0.25, -lx * sy + lz * cy).normalize();
    perp.copy(P).addScaledVector(dir, -P.dot(dir));
    if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1).addScaledVector(dir, -dir.z);
    perp.normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const hh = Math.sqrt(Math.max(L1 * L1 - a * a, 0));
    const F = st.vF, To = st.vTo;
    F.copy(E0).sub(S).normalize();
    To.set(S.x + dir.x * a + perp.x * hh - S.x, S.y + dir.y * a + perp.y * hh - S.y, S.z + dir.z * a + perp.z * hh - S.z).normalize();
    rotWorld(st, bone[0], F, To);
    // refresh the elbow/hand chain: the upper-arm swing moved the pivot, so the
    // forearm aim below must use the NEW elbow or the hand lands far off target
    bone[1].updateWorldMatrix(true, true);
    bone[1].getWorldPosition(E0);
    F.copy(bone[2].getWorldPosition(st.vO)).sub(E0).normalize();
    To.copy(Tg).sub(E0).normalize();
    rotWorld(st, bone[1], F, To);
  };
  const rotWorld = (st, bone, from, to) => {
    bone.updateWorldMatrix(true, false);
    const Pw = bone.parent.getWorldQuaternion(st.qP);
    const rd = st.qR.setFromUnitVectors(from, to);
    bone.quaternion.premultiply(st.qT.copy(Pw).invert().multiply(rd).multiply(Pw));
  };
  if (st.fall > 0.5) {                                    // faceplant: arms brace ahead
    ikArm(st.bR, st.sideR, H.x + fx * 0.5, H.y - 1.0, H.z + fz * 0.5);
    ikArm(st.bL, st.sideL, H.x + fx * 0.5 - sx * 0.1, H.y - 1.0, H.z + fz * 0.5 - sz * 0.1);
  } else if (up) {                                        // win: both arms up, wig on
    ikArm(st.bR, st.sideR, H.x + sx * 0.28, H.y + 0.8, H.z + sz * 0.28);
    ikArm(st.bL, st.sideL, H.x - sx * 0.28, H.y + 0.8, H.z - sz * 0.28);
  } else {                                                // run: point at the bird, shield the scalp
    ikArm(st.bR, st.sideR, H.x + fx * 0.3, H.y + 0.78, H.z + fz * 0.3);
    ikArm(st.bL, st.sideL, H.x + fx * 0.14 + sx * 0.16, H.y - 0.02, H.z + fz * 0.14 + sz * 0.16);
  }
}
function pose(st, K, h) {
  const G = st.G, f = st.f, y = f.y;
  // drone: flies along u at height G.y, noses up when climbing, tumbles after a crash;
  // in the win scene it flies the 3-stage route (bird -> down to Phế Lu -> up again)
  let tu = G.u, ty = G.y, tc = 0;
  if (G.over === 'win') {
    const t = st.winT;
    if (t < 1.2) { tu = G.u + 5.0; tc = 0.5; ty = G.gaps[GAPS - 1].y + 1.0; }
    else if (t < 2.6) { tu = st.qxU + 0.8; tc = 1.2; ty = 3.0; }
    else { tu = st.qxU - 0.9; tc = 5.6; ty = 5.4; }                    // parks behind/above the close-up cam: out of frame
  }
  const k3 = G.over === 'win' ? Math.min(1, 3 * h) : 1;
  const dp = atW(st, tu, tc);
  st.drone.position.x += (dp.x - st.drone.position.x) * k3;
  st.drone.position.z += (dp.z - st.drone.position.z) * k3;
  st.drone.position.y += (y + ty + (G.wait && G.over !== 'win' ? Math.sin(st.time * 4) * 0.12 : 0) - st.drone.position.y) * k3;
  if (G.crashT > 0) { st.spinZ += 9 * h; st.drone.rotation.z = st.spinZ; }
  else { st.spinZ = 0; st.drone.rotation.z = clamp(G.vy * 0.085, -0.55, 0.55); }
  st.rotors.forEach((r, i) => { r.rotation.y += h * (30 + i * 4) * (i % 2 ? -1 : 1); });
  st.led.visible = ((st.time * 3) | 0) % 2 === 0;
  if (st.shad) {                                             // VIEC 37: ground shadow follows the drone
    st.shad.position.set(st.drone.position.x, st.f.y + 0.37, st.drone.position.z);
    const hs = clamp(1.5 - (st.drone.position.y - st.f.y) * 0.05, 0.55, 1.5);
    st.shad.scale.set(hs, hs, 1);
  }
  // Phế Lu: sprints below, one hand shielding his bald head, the other pointing at
  // the bird; faceplants on a crash; in the win scene he stops and throws his arms up
  const tgt = G.crashT > 0 || G.over === 'win' ? st.qxU : G.u + 2.6;
  st.qxU += (tgt - st.qxU) * Math.min(1, 6 * h);
  st.fall += ((G.crashT > 0 ? 1 : 0) - st.fall) * Math.min(1, 6 * h);
  const hop = Math.abs(Math.sin(st.time * 6.4)) * (G.over === 'win' ? 0.25 : 0.2) * (1 - st.fall);
  const qp = atW(st, st.qxU, 1.7);
  st.qx.position.set(qp.x, y + 0.35 + hop, qp.z);
  st.qx.rotation.x = -1.45 * st.fall;
  // arm/head bone pose lives in qxPose() — the cast mixer overwrites it after this tick
  // one piece of headgear per flight segment: nón lá, rổ, mũ bảo hiểm — the old one drops off
  if (G.over !== 'win' && G.cp !== st.hatSeg) {
    st.hatSeg = G.cp;
    const seg = clamp((G.cp / 5) | 0, 0, 3), old = st.hatI >= 0 ? st.hats[st.hatI] : null;
    st.hatI = seg; st.hatT = 0;
    st.hats[seg].visible = true; st.hats[seg].scale.setScalar(1.45);
    if (old && old.parent === st.hatW) {
      const TV = st.TV || (st.TV = new K.THREE.Vector3());
      st.hatW.getWorldPosition(TV);
      old.scale.setScalar(1); old.rotation.set(0, 0, 0); old.position.copy(TV);
      st.hatW.remove(old); K.ctx.scene.add(old); st.drops.push(old); st.mine.push(old);
      old.userData.v = [(Math.random() - 0.5) * 0.8, 1.2, (Math.random() - 0.5) * 0.8];
      old.userData.t = 2.2;
    }
  }
  if (st.hatI >= 0 && st.hats[st.hatI] && st.hats[st.hatI].parent === st.hatW) {
    st.hatT += h;
    st.hats[st.hatI].scale.setScalar(1 + 0.45 * Math.max(0, 1 - st.hatT * 3));      // pressed down on the head
  }
  // the wig-thief bird: threads the gap centres a few metres ahead as a living guide,
  // chirps looking back, perches on a wire laughing after a crash, hands the wig over at the end
  const B = st.chim;
  if (B) {
    const T3 = K.THREE;
    if (!st.chimInit) { st.chimInit = 1; const ip = atW(st, 2, 0); B.g.position.set(ip.x, y + 5.4, ip.z); }
    let tx = 0, ty2 = 0, tz = 0, flap = 0;
    if (st.chimS === 'fly') {
      const gu = G.u + (G.passed >= GAPS - 3 ? 3.6 : 6.0);                       // eases off near the last gaps
      const gi = clamp(Math.round((gu - 7) / SPACING), 0, GAPS - 1);
      const ip = atW(st, gu, 0);
      tx = ip.x; ty2 = y + G.gaps[gi].y + 0.15 + Math.sin(st.time * 5) * 0.12; tz = ip.z; flap = 0.55;
      st.chirpT += h;
      if (st.chirpT > 3.4) { st.chirpT = 0; st.chirp = 0.7; snd(K, 1500, 1050, 0.09, 0.03, 'sine'); }
      B.head.rotation.y = st.chirp > 0 ? 0.9 * Math.sin(clamp(st.chirp / 0.7, 0, 1) * Math.PI) : 0;
      if (st.chirp > 0) st.chirp -= h;
      B.head.rotation.x = 0;
    } else if (st.chimS === 'perch') {
      const pp = atW(st, st.perchU, -1.6);
      tx = pp.x; ty2 = y + 11.5; tz = pp.z;                  // feet (0.72 below origin) grip the line at 10.8
      st.laughT += h;
      B.head.rotation.x = Math.sin(st.laughT * 16) * 0.22;                        // laughing fit up on the wire
      B.head.rotation.y = 0;
      if (st.laughT > 0.4 && st.laughT - h <= 0.4) snd(K, 1300, 950, 0.1, 0.04, 'sine');
      if (st.laughT > 1.0 && st.laughT - h <= 1.0) snd(K, 1500, 1100, 0.1, 0.04, 'sine');
    } else if (st.chimS === 'win' && st.winT < 2.6) {
      const t = st.winT;
      if (t < 0.55) { const hp = atW(st, G.u + 5.0, 0.5); tx = hp.x; ty2 = y + G.gaps[GAPS - 1].y + 1.15; tz = hp.z; flap = 0.3; }
      else {                                                                       // wheels around the dangling wig
        const a = st.time * 3.2;
        tx = st.drone.position.x + Math.cos(a) * 0.85; tz = st.drone.position.z + Math.sin(a) * 0.85;
        ty2 = st.drone.position.y + 0.75 + Math.sin(st.time * 6) * 0.1; flap = 0.4;
      }
      B.head.rotation.set(0, 0, 0);
    }
    if (st.chimS !== 'wig' && !(G.over === 'win' && st.winT >= 2.6)) {
      const k4 = Math.min(1, (st.chimS === 'fly' ? 4 : 5) * h);
      B.g.position.x += (tx - B.g.position.x) * k4;
      B.g.position.y += (ty2 - B.g.position.y) * k4;
      B.g.position.z += (tz - B.g.position.z) * k4;
      B.g.rotation.y = Math.atan2(-f.uz, f.ux);
      const a2 = Math.sin(st.time * (st.chimS === 'fly' ? 13 : 20)) * flap;
      B.wingL.rotation.x = a2; B.wingR.rotation.x = -a2;
    }
    // win scene: the hook grabs the wig (t>0.55), carries it down, parks it on the head (t>2.6)
    if (G.over === 'win') {
      const t = st.winT, wig = B.wig;
      if (t > 0.55 && !st.wigFree) {
        st.wigFree = true; B.g.remove(wig); K.ctx.scene.add(wig); st.mine.push(wig);
        wig.rotation.set(0, 0, 0);
      }
      if (st.wigFree && !st.wigOn) {
        if (t < 2.6) {
          const k5 = Math.min(1, 6 * h);
          wig.position.x += (st.drone.position.x - wig.position.x) * k5;
          wig.position.z += (st.drone.position.z - wig.position.z) * k5;
          wig.position.y += (st.drone.position.y - 0.63 - wig.position.y) * k5;
          wig.rotation.z = Math.sin(st.time * 3) * 0.12;
        } else {
          st.wigOn = true; st.chimS = 'wig';
          const hw = new T3.Group(); hw.scale.setScalar(0.01); hw.position.set(0, 0.0021, 0); hw.rotation.set(-0.18, 0, 0.22);   // bone units: sits on the skull, face clear below
          st.qxB.hd.add(hw); st.mine.push(hw);
          hw.add(wig); wig.position.set(0, 0.16, 0); wig.rotation.set(0, 0, 0); wig.scale.setScalar(0.30);   // caps the skull, face clear below
          // the bird shrinks down onto the tilted wig, sitting in the hair and peeking out
          hw.add(B.g); B.g.position.set(0.1, 0.30, 0.03); B.g.scale.setScalar(0.15); B.g.rotation.set(0, -Math.PI / 2, 0.1);
          B.wingL.rotation.x = 0; B.wingR.rotation.x = 0; B.head.rotation.set(0.15, 0, 0);
          if (st.hats[st.hatI]) st.hats[st.hatI].visible = false;
          st.hearts.visible = true;
        }
      }
      if (st.wigOn) {                                                              // hearts rising over the happy head
        const TD = st.TD || (st.TD = new T3.Object3D()), TV = st.TV || (st.TV = new T3.Vector3());
        st.qxB.hd.getWorldPosition(TV);
        const cam = K.ctx.camera;                                        // the real THREE camera (player.camera is state)
        for (let i = 0; i < st.hearts.count; i++) {
          const t0 = (st.time * 0.55 + i * 0.19) % 1;
          TD.position.set(TV.x + Math.sin(i * 2.4) * 0.34, TV.y + 0.25 + t0 * 1.5, TV.z + Math.cos(i * 1.7) * 0.22);
          if (cam) TD.quaternion.copy(cam.quaternion);
          const sc = 0.35 + 0.3 * Math.sin(Math.PI * t0);
          TD.scale.setScalar(sc); TD.updateMatrix(); st.hearts.setMatrixAt(i, TD.matrix);
        }
        st.hearts.instanceMatrix.needsUpdate = true;
      }
    }
  }
  // balcony onlookers turn to watch the flycam go by
  for (let i = 0; i < st.watch.length; i++) {
    const on = st.watch[i], fa = st.watchF[i];
    if (G.crashT <= 0 && Math.abs(G.u - st.watchU[i]) < 26) {
      fa.updateWorldMatrix(true, false);
      const TV = st.TV || (st.TV = new K.THREE.Vector3());
      TV.copy(st.drone.position); fa.worldToLocal(TV);
      const ty = Math.atan2(TV.x - on.position.x, TV.z - on.position.z);
      on.rotation.y += (ty - on.rotation.y) * Math.min(1, 5 * h);
    } else on.rotation.y += (0 - on.rotation.y) * Math.min(1, 2 * h);
  }
  // pigeons scatter when the flycam passes low and near
  for (const p of st.pigs) {
    if (!p.fly && G.crashT <= 0 && G.y < 5 && Math.abs(G.u - p.u) < 2.4) { p.fly = 1; p.t = 0; snd(K, 900, 1500, 0.07, 0.025, 'sine'); }
    if (p.fly) {
      p.t += h;
      p.g.position.y = y + Math.min(3.4, p.t * p.t * 7);
      p.g.position.x += f.ux * 2.4 * h * p.dir;
      p.g.position.z += f.uz * 2.4 * h * p.dir;
      p.g.rotation.x = -0.4;
      if (p.t > 2.8) { p.fly = 0; p.g.position.set(p.hw.x, y + 0.35, p.hw.z); p.g.rotation.x = 0; }
    }
  }
  // side camera slides along with the flycam; once the wig is on his head it leans in close to the face
  if (st.wigOn) {
    const TV = st.TV || (st.TV = new K.THREE.Vector3());
    st.qxB.hd.getWorldPosition(TV);
    const fp = atW(st, st.qxU + 1.6, -1.2);                          // close 3/4 from the raised-arm side's opposite: face + wig + bird all in one read
    const kc = Math.min(1, 12 * h), kl = Math.min(1, 14 * h);   // quick swoop in: settled well before the story cuts to post
    st.cam.p[0] += (fp.x - st.cam.p[0]) * kc; st.cam.p[2] += (fp.z - st.cam.p[2]) * kc;
    st.cam.p[1] += (TV.y + 0.70 - st.cam.p[1]) * kc;
    st.cam.l[0] += (TV.x - st.cam.l[0]) * kl; st.cam.l[2] += (TV.z - st.cam.l[2]) * kl;
    st.cam.l[1] += (TV.y + 0.50 - st.cam.l[1]) * kl;
    if (st.phone) {                                                            // livestream rig: held up in front of the face, screen to the camera
      st.phone.visible = true;
      const cam = K.ctx.camera;
      if (cam) {
        const cd = st.vP || (st.vP = new K.THREE.Vector3());
        cd.copy(cam.position).sub(TV); cd.y = 0;
        if (cd.lengthSq() > 0.001) cd.normalize(); else cd.set(0, 0, 1);
        st.phone.position.set(TV.x + cd.x * 0.62, TV.y + 0.10, TV.z + cd.z * 0.62);
        st.phone.quaternion.copy(cam.quaternion);
      }
    }
  } else {
    const tp = atW(st, G.u + CU, CD), tl = atW(st, G.u + CU, 0);
    const k = st.snap ? 1 : Math.min(1, 9 * h), j = G.crashT > 0.75 ? (Math.random() - 0.5) * 0.25 : 0; st.snap = false;
    if (Math.abs(tp.x - st.cam.p[0]) + Math.abs(tp.z - st.cam.p[2]) > 9 && G.wait) st.snap = true;
    st.cam.p[0] += (tp.x - st.cam.p[0]) * k; st.cam.p[2] += (tp.z - st.cam.p[2]) * k;
    st.cam.l[0] += (tl.x - st.cam.l[0]) * k; st.cam.l[2] += (tl.z - st.cam.l[2]) * k;
    st.cam.p[1] = y + CH + j; st.cam.l[1] = y + CH + j;
    if (st.phone && st.phone.visible) st.phone.visible = false;
  }
  // XẸT! words float up and fade; sparks fall and die
  for (let i = st.tags.length - 1; i >= 0; i--) {
    const g = st.tags[i]; g.t += h;
    g.sp.position.y = g.y0 + g.t * 0.8;
    g.sp.material.opacity = clamp(1.7 - g.t * 1.5, 0, 1);
    if (g.t > 1.25) { if (g.sp.parent) g.sp.parent.remove(g.sp); st.tags.splice(i, 1); }
  }
  for (let i = st.drops.length - 1; i >= 0; i--) {
    const m = st.drops[i], v = m.userData.v; v[1] -= 7.5 * h; m.userData.t -= h;
    m.position.x += v[0] * h; m.position.y += v[1] * h; m.position.z += v[2] * h;
    if (m.userData.t <= 0 || m.position.y < 0.35) { if (m.parent) m.parent.remove(m); st.drops.splice(i, 1); }   // until street level, not drone altitude
  }
}

export function hud(st, def, en) {
  const G = st.G || { passed: 0 };
  return { prog: en ? 'Gaps ' + G.passed + '/' + GAPS : 'Qua ' + G.passed + '/' + GAPS, bar: G.passed / GAPS };
}
export function end(st, def, K) {
  st.over = true; if (st.off) st.off(); st.off = () => {};
  if (K.ctx.freeCam && K.ctx.freeCam.flycam) K.ctx.freeCam = null;
  if (st.sky) {                                            // VIEC 37: put the world sky/fog back
    const w = K.ctx.weather; if (st.sky.dome) st.sky.dome.visible = true;
    K.ctx.scene.background = st.sky.bg;
    if (st.sky.fc && K.ctx.scene.fog) { K.ctx.scene.fog.color.copy(st.sky.fc); if (st.sky.fd) K.ctx.scene.fog.density = st.sky.fd; }
    st.sky = null;
  }
  for (const m of [...(st.mine || []), ...(st.drops || [])]) if (m.parent) m.parent.remove(m);
  st.mine = []; st.drops = []; st.tags = [];
  for (const im of st.inst || []) im.dispose();                                  // free instanced buffers (geo/mat are module-cached)
  st.inst = [];
  const ps = K.ctx.player && K.ctx.player.state;
  if (st.back && ps && !ps.dead && st.stand && Math.hypot(ps.x - st.stand.x, ps.z - st.stand.z) < 3) { try { K.ctx.player.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troFlycam = { init, tick, hud, key: key37, end };