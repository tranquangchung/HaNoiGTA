// hinh_dapchuot.js — dep24: set pieces for the ch5m24 bun cha kitchen yard.
// Builders return THREE.Group in local space (+y up, origin on the floor);
// tro_dapchuot places them. Shared canvas textures + geometry cache, built once.
// No real lights here: glow comes from MeshBasicMaterial (sign, bulbs, coals).
let H = null;
function prep(K) {
  if (H) return H;
  const T = K.THREE;
  H = {
    T, tex: {}, mat: {},
    sph: new T.SphereGeometry(0.5, 10, 8),
    cyl: new T.CylinderGeometry(0.5, 0.5, 1, 14),
    box: new T.BoxGeometry(1, 1, 1),
    disc: new T.CylinderGeometry(0.5, 0.5, 0.06, 20),
    circ: new T.CircleGeometry(0.5, 20),
  };
  return H;
}
function cv(K, w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new K.THREE.CanvasTexture(c);
  t.colorSpace = K.THREE.SRGBColorSpace;
  return t;
}
function lam(K, color) { const h = prep(K); return h.mat['l' + color] || (h.mat['l' + color] = new K.THREE.MeshLambertMaterial({ color })); }
function bas(K, color) { const h = prep(K); return h.mat['b' + color] || (h.mat['b' + color] = new K.THREE.MeshBasicMaterial({ color })); }
function mesh(h, g, m, x, y, z) { const o = new h.T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); return o; }

// ------------------------------------------------------------------ textures
function texFloor(K) {
  const h = prep(K);
  return h.tex.floor || (h.tex.floor = (() => {
    const t = cv(K, 512, 512, (c) => {
      c.fillStyle = '#b3a893'; c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 260; i++) { c.fillStyle = 'rgba(90,80,66,' + (0.03 + Math.random() * 0.05) + ')'; c.beginPath(); c.ellipse(Math.random() * 512, Math.random() * 512, 6 + Math.random() * 26, 4 + Math.random() * 14, Math.random() * 3, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(70,62,50,0.55)'; c.lineWidth = 3;
      for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, 512); c.stroke(); c.beginPath(); c.moveTo(0, i * 128); c.lineTo(512, i * 128); c.stroke(); }
      c.strokeStyle = 'rgba(60,52,42,0.5)'; c.lineWidth = 1.5;
      for (let i = 0; i < 7; i++) { c.beginPath(); let x = Math.random() * 512, y = Math.random() * 512; c.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (Math.random() - 0.5) * 70; y += (Math.random() - 0.5) * 70; c.lineTo(x, y); } c.stroke(); }
    });
    t.wrapS = t.wrapT = K.THREE.RepeatWrapping; t.repeat.set(4, 3.5);
    return t;
  })());
}
function texWall(K) {
  const h = prep(K);
  return h.tex.wall || (h.tex.wall = cv(K, 512, 512, (c) => {
    c.fillStyle = '#d8b269'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(150,110,60,' + (0.08 + Math.random() * 0.12) + ')'; c.fillRect(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 90, 20 + Math.random() * 70); }
    for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(120,116,108,' + (0.1 + Math.random() * 0.15) + ')'; c.beginPath(); c.ellipse(Math.random() * 512, Math.random() * 512, 14 + Math.random() * 40, 8 + Math.random() * 22, 0, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(96,88,76,0.35)'; c.fillRect(0, 440, 512, 72);
    c.strokeStyle = 'rgba(80,66,44,0.6)'; c.lineWidth = 2;
    for (let i = 0; i < 6; i++) { c.beginPath(); let x = Math.random() * 512, y = 0; c.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (Math.random() - 0.5) * 40; y += 40 + Math.random() * 50; c.lineTo(x, y); } c.stroke(); }
  }));
}
function texSign(K) {
  const h = prep(K);
  return h.tex.sign || (h.tex.sign = cv(K, 1024, 256, (c) => {
    c.fillStyle = '#8e2426'; c.fillRect(0, 0, 1024, 256);
    c.strokeStyle = '#f4c542'; c.lineWidth = 10; c.strokeRect(14, 14, 996, 228);
    c.fillStyle = '#f4c542'; c.font = 'bold 92px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('BÚN CHẢ CÔ HẠNH', 512, 106);
    c.fillStyle = '#fff3d6'; c.font = 'bold 44px sans-serif';
    c.fillText('~ quán ăn đêm phố cổ ~', 512, 196);
  }));
}
function texLid(K) {
  const h = prep(K);
  return h.tex.lid || (h.tex.lid = cv(K, 512, 512, (c) => {
    c.fillStyle = '#3f444c'; c.fillRect(0, 0, 512, 512);
    c.translate(256, 256);
    c.strokeStyle = '#6a7078'; c.lineWidth = 10;
    for (const r of [236, 196, 120]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
    c.lineWidth = 7;
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.moveTo(Math.cos(a) * 120, Math.sin(a) * 120); c.lineTo(Math.cos(a) * 196, Math.sin(a) * 196); c.stroke(); }
    c.strokeStyle = '#565c64'; c.lineWidth = 3;
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12 + 0.13; c.beginPath(); c.moveTo(Math.cos(a) * 130, Math.sin(a) * 130); c.lineTo(Math.cos(a + 0.5) * 186, Math.sin(a + 0.5) * 186); c.stroke(); }
    c.fillStyle = '#2c3036'; c.beginPath(); c.arc(0, 0, 66, 0, 7); c.fill();
    c.fillStyle = '#767c85'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('HÀ NỘI', 0, 2);
  }));
}
function texDep(K) {
  const h = prep(K);
  return h.tex.dep || (h.tex.dep = cv(K, 256, 256, (c) => {
    c.fillStyle = '#2e8b57'; c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#1c5c39';
    for (let y = 16; y < 256; y += 32) for (let x = 16 + (y / 32 % 2) * 16; x < 256; x += 32) { c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); }
  }));
}

// ------------------------------------------------------------------ yard shell
export function ground(K, w, d) {
  const h = prep(K);
  const key = 'g' + w + 'x' + d;
  if (!h.tex[key]) h.tex[key] = { geo: new h.T.PlaneGeometry(w, d), mat: new h.T.MeshLambertMaterial({ map: texFloor(K) }) };
  const m = new h.T.Mesh(h.tex[key].geo, h.tex[key].mat);
  m.rotation.x = -Math.PI / 2;
  return m;
}
export function wallRun(K, w, hgt, thick) {
  const h = prep(K), key = 'w' + w + 'x' + hgt + 'x' + (thick || 0.25);
  if (!h.tex[key]) {
    const t = texWall(K).clone(); t.needsUpdate = true; t.wrapS = t.wrapT = K.THREE.RepeatWrapping; t.repeat.set(w / 3, hgt / 2.6);
    h.tex[key] = { geo: new h.T.BoxGeometry(w, hgt, thick || 0.25), mat: new h.T.MeshLambertMaterial({ map: t }) };
  }
  const m = new h.T.Mesh(h.tex[key].geo, h.tex[key].mat);
  m.position.y = hgt / 2;
  const g = new h.T.Group(); g.add(m); return g;
}
export function signBoard(K, w) {
  const h = prep(K), ww = w || 4.6, hh = ww * 0.25;
  const g = new h.T.Group();
  g.add(mesh(h, new h.T.PlaneGeometry(ww, hh), new h.T.MeshBasicMaterial({ map: texSign(K) }), 0, 0, 0.05));
  g.add(mesh(h, h.box, lam(K, 0x5a3a20), 0, 0, 0));
  g.children[1].scale.set(ww + 0.12, hh + 0.12, 0.06);
  return g;
}
// catenary of warm bulbs: one Line + one InstancedMesh = 2 draws
export function stringLights(K, a, b, sag, n) {
  const h = prep(K), g = new h.T.Group();
  const pts = [], N = 24;
  for (let i = 0; i <= N; i++) { const k = i / N; pts.push(new h.T.Vector3(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(Math.PI * k) * sag, a[2] + (b[2] - a[2]) * k)); }
  g.add(new h.T.Line(new h.T.BufferGeometry().setFromPoints(pts), new h.T.LineBasicMaterial({ color: 0x2a2a2a })));
  const inst = new h.T.InstancedMesh(h.sph, bas(K, 0xffd98a), n);
  const M = new h.T.Matrix4();
  for (let i = 0; i < n; i++) { const p = pts[Math.round((i + 0.5) / n * N)]; M.makeScale(0.11, 0.13, 0.11); M.setPosition(p.x, p.y - 0.07, p.z); inst.setMatrixAt(i, M); }
  g.add(inst);
  return g;
}

// ------------------------------------------------------------------ manhole
// dark hole + iron rim + patterned lid; userData.lid slides/tilts, eyes peek red
export function manhole(K) {
  const h = prep(K), g = new h.T.Group();
  if (!h.tex.mh) {
    h.tex.mh = {
      rim: new h.T.TorusGeometry(0.9, 0.07, 6, 24),
      disk: new h.T.CylinderGeometry(0.86, 0.86, 0.08, 20),
      top: new h.T.MeshLambertMaterial({ map: texLid(K) }),
    };
  }
  const hole = mesh(h, h.circ, bas(K, 0x0b0d10), 0, 0.045, 0);
  hole.rotation.x = -Math.PI / 2; hole.scale.setScalar(1.72); g.add(hole);
  const rim = mesh(h, h.tex.mh.rim, lam(K, 0x777d86), 0, 0.07, 0);
  rim.rotation.x = -Math.PI / 2; g.add(rim);
  const lid = new h.T.Group();
  const disk = mesh(h, h.tex.mh.disk, [lam(K, 0x2e3238), h.tex.mh.top, lam(K, 0x2e3238)], 0, 0.05, 0);
  lid.add(disk);
  g.add(lid);
  const eyes = [];
  for (const s of [-1, 1]) { const e = mesh(h, h.sph, bas(K, 0xff2b2b), s * 0.16, 0.17, 0.4); e.scale.setScalar(0.1); e.visible = false; g.add(e); eyes.push(e); }
  g.userData = { lid, eyes, disk };
  return g;
}
export function depOng(K) {
  const h = prep(K);
  const m = new h.T.Mesh(h.sph, new h.T.MeshLambertMaterial({ map: texDep(K) }));
  m.scale.set(0.4, 0.11, 0.66);
  const g = new h.T.Group(); g.add(m);
  g.userData.sole = m;
  return g;
}

// ------------------------------------------------------------------ kitchen gear
// charcoal brazier with glowing coals (basic material), the cha grill and sparks
export function stove(K) {
  const h = prep(K), g = new h.T.Group();
  const bowl = mesh(h, h.cyl, lam(K, 0x43464c), 0, 0.3, 0); bowl.scale.set(1.05, 0.62, 1.05); g.add(bowl);
  const coals = [];
  for (let i = 0; i < 4; i++) {
    const c = mesh(h, h.sph, bas(K, i % 2 ? 0xff5a1f : 0xd8341c), Math.cos(i * 1.9) * 0.26, 0.62, Math.sin(i * 1.9) * 0.26);
    c.scale.setScalar(0.2); g.add(c); coals.push(c);
  }
  const grill = mesh(h, h.box, lam(K, 0x23262b), 0, 0.68, 0); grill.scale.set(1.0, 0.05, 0.78); g.add(grill);
  const cha = [];
  for (let i = 0; i < 4; i++) {
    const p = mesh(h, h.sph, lam(K, 0x9a5a2a), -0.33 + i * 0.22, 0.74, 0);
    p.scale.set(0.15, 0.07, 0.2); g.add(p); cha.push(p);
  }
  const sparks = [];
  for (let i = 0; i < 3; i++) { const s = mesh(h, h.sph, bas(K, 0xffd23e), 0, 0.8, 0); s.scale.setScalar(0.04); g.add(s); sparks.push(s); }
  g.userData = { coals, cha, sparks };
  return g;
}
// bamboo fan leaning against the wall
export function fan(K) {
  const h = prep(K), g = new h.T.Group();
  const hd = mesh(h, h.cyl, lam(K, 0x8a6f42), 0, 0.25, 0); hd.scale.set(0.05, 0.5, 0.05); g.add(hd);
  const bl = mesh(h, h.circ, lam(K, 0xc9a86a), 0, 0.68, 0); bl.scale.set(0.62, 0.44, 1); g.add(bl);
  const bl2 = mesh(h, h.circ, lam(K, 0xa9854e), 0, 0.68, 0.012); bl2.scale.set(0.4, 0.28, 1); g.add(bl2);
  return g;
}
// rattan basket of greens
export function basket(K) {
  const h = prep(K), g = new h.T.Group();
  const b = mesh(h, h.cyl, lam(K, 0xb98d4f), 0, 0.17, 0); b.scale.set(0.55, 0.34, 0.55); g.add(b);
  for (let i = 0; i < 3; i++) { const l = mesh(h, h.sph, lam(K, i ? 0x4f8f3f : 0x6fae4f), Math.cos(i * 2.1) * 0.13, 0.36, Math.sin(i * 2.1) * 0.13); l.scale.set(0.2, 0.13, 0.2); g.add(l); }
  return g;
}
// stack of rice bowls: one InstancedMesh
export function bowls(K, n) {
  const h = prep(K), n2 = n || 6;
  const inst = new h.T.InstancedMesh(h.cyl, lam(K, 0xf2efe4), n2);
  const M = new h.T.Matrix4();
  for (let i = 0; i < n2; i++) { M.makeScale(0.3 - i * 0.008, 0.09, 0.3 - i * 0.008); M.setPosition(0, 0.06 + i * 0.075, 0); inst.setMatrixAt(i, M); }
  const g = new h.T.Group(); g.add(inst); return g;
}
// the table with the plate of 10 cha; instanced so each steal hides one
export function tablePlate(K) {
  const h = prep(K), g = new h.T.Group();
  const top = mesh(h, h.cyl, lam(K, 0x8a5a33), 0, 0.74, 0); top.scale.set(1.15, 0.07, 1.15); g.add(top);
  const leg = mesh(h, h.cyl, lam(K, 0x6b4426), 0, 0.36, 0); leg.scale.set(0.16, 0.72, 0.16); g.add(leg);
  const plate = mesh(h, h.cyl, lam(K, 0xf2efe4), 0, 0.8, 0); plate.scale.set(0.95, 0.05, 0.95); g.add(plate);
  const inst = new h.T.InstancedMesh(h.sph, lam(K, 0x8a4a26), 10);
  const M = new h.T.Matrix4(), pos = [];
  for (let i = 0; i < 10; i++) {
    const p = [-0.32 + (i % 5) * 0.16, 0.87, i < 5 ? -0.11 : 0.11];
    pos.push(p); M.makeScale(0.17, 0.08, 0.17); M.setPosition(p[0], p[1], p[2]); inst.setMatrixAt(i, M);
  }
  inst.instanceMatrix.setUsage(h.T.DynamicDrawUsage);
  g.add(inst);
  g.userData = { chaInst: inst, chaPos: pos };
  return g;
}
// cutting board + knife for Cô Hạnh
export function board(K) {
  const h = prep(K), g = new h.T.Group();
  const b = mesh(h, h.box, lam(K, 0xd9b98c), 0, 0.03, 0); b.scale.set(0.52, 0.05, 0.36); g.add(b);
  const k = mesh(h, h.box, lam(K, 0xb8c0c8), 0.08, 0.07, 0.05); k.scale.set(0.24, 0.015, 0.07); g.add(k);
  const hd = mesh(h, h.box, lam(K, 0x5a3a20), 0.24, 0.07, 0.05); hd.scale.set(0.1, 0.02, 0.03); g.add(hd);
  return g;
}
// stack of plastic stools for the cat: 3 InstancedMesh = 3 draws
export function chairStack(K) {
  const h = prep(K), g = new h.T.Group();
  const spots = [[0, 0, 0.12], [0, 0.535, 0.12], [-0.5, 0.05, 0.35]];
  const mk = (geo, col, n) => { const m = new h.T.InstancedMesh(geo, lam(K, col), n); const M = new h.T.Matrix4(); for (let i = 0; i < n; i++) { const s = spots[i]; M.identity(); M.setPosition(s[0], s[1], s[2]); m.setMatrixAt(i, M); } return m; };
  const seats = mk(h.cyl, 0x7a4fb8, 3);
  const S = new h.T.Matrix4();
  for (let i = 0; i < 3; i++) { S.makeScale(0.44, 0.07, 0.44); S.setPosition(spots[i][0], 0.5 + spots[i][1], spots[i][2]); seats.setMatrixAt(i, S); }
  const legs = new h.T.InstancedMesh(h.cyl, lam(K, 0x5d3d92), 12);
  let li = 0;
  const L = new h.T.Matrix4();
  for (let i = 0; i < 3; i++) for (const dx of [-0.14, 0.14]) for (const dz of [-0.14, 0.14]) { L.makeScale(0.05, 0.5, 0.05); L.setPosition(spots[i][0] + dx, 0.25 + spots[i][1], spots[i][2] + dz); legs.setMatrixAt(li++, L); }
  g.add(seats, legs);
  g.userData.topY = 0.56;
  return g;
}
// fat cat asleep on the chairs: belly heaves, nose bubble pumps, never wakes
export function catOnChairs(K) {
  const h = prep(K), g = new h.T.Group();
  const body = mesh(h, h.sph, lam(K, 0xd8a53c), 0, 0.16, 0); body.scale.set(0.5, 0.32, 0.72); g.add(body);
  const head = mesh(h, h.sph, lam(K, 0xd8a53c), 0, 0.24, 0.4); head.scale.setScalar(0.26); g.add(head);
  for (const s of [-1, 1]) { const e = mesh(h, h.sph, lam(K, 0xb8862c), s * 0.11, 0.4, 0.36); e.scale.set(0.1, 0.11, 0.06); g.add(e); }
  const mz = mesh(h, h.sph, lam(K, 0xf0e3c0), 0, 0.18, 0.52); mz.scale.set(0.1, 0.07, 0.08); g.add(mz);
  const bub = mesh(h, h.sph, new h.T.MeshLambertMaterial({ color: 0xfdf3f0, transparent: true, opacity: 0.8 }), 0, 0.2, 0.58);
  bub.scale.setScalar(0.07); g.add(bub);
  for (const s of [-1, 1]) { const p = mesh(h, h.sph, lam(K, 0xc29234), s * 0.16, 0.04, 0.34); p.scale.set(0.09, 0.06, 0.16); g.add(p); }
  const tails = [];
  for (let i = 0; i < 3; i++) { const t = mesh(h, h.sph, lam(K, 0xc29234), 0.16 + i * 0.12, 0.08 - i * 0.02, -0.36 - i * 0.14); t.scale.setScalar(0.1 - i * 0.022); g.add(t); tails.push(t); }
  g.userData = { body, bubble: bub, head, tails };
  return g;
}

// ------------------------------------------------------------------ the rat
// fat, funny sewer rat: big ears, buck teeth, long waggling tail, a piece of cha
// in its mouth. v1 wears a rice bowl as a hat, v2 a red scarf. userData drives pose().
export function makeRat(K, v) {
  const h = prep(K), g = new h.T.Group();
  const m = (c) => new h.T.Mesh(h.sph, lam(K, c));
  const body = m(0x6b5847); body.scale.set(0.56, 0.46, 0.62); body.position.y = 0.3; g.add(body);
  const head = m(0x7b6857); head.scale.set(0.34, 0.32, 0.36); head.position.set(0, 0.44, 0.36); g.add(head);
  const snout = m(0x9a8570); snout.scale.set(0.15, 0.13, 0.2); snout.position.set(0, 0.38, 0.55); g.add(snout);
  const nose = m(0xd8688a); nose.scale.setScalar(0.06); nose.position.set(0, 0.38, 0.66); g.add(nose);
  const eyes = [];
  for (const s of [-1, 1]) {
    const ear = m(0xd98f86); ear.scale.set(0.21, 0.21, 0.07); ear.position.set(s * 0.18, 0.66, 0.26); g.add(ear);
    const eg = new h.T.Group(); eg.position.set(s * 0.12, 0.5, 0.52);
    const w = m(0xf5f2e6); w.scale.setScalar(0.1); eg.add(w);
    const pu = m(0x111111); pu.scale.setScalar(0.05); pu.position.z = 0.05; eg.add(pu);
    g.add(eg); eyes.push(eg);
    const tooth = m(0xf5f2e6); tooth.scale.set(0.05, 0.08, 0.05); tooth.position.set(s * 0.04, 0.28, 0.64); g.add(tooth);
    const foot = m(0xc9a0a0); foot.scale.set(0.11, 0.07, 0.14); foot.position.set(s * 0.19, 0.05, 0.14); g.add(foot);
  }
  const tail = new h.T.Group(); tail.position.set(0, 0.22, -0.3);
  for (let i = 0; i < 4; i++) { const t = m(0xc98f86); t.scale.setScalar(0.09 - i * 0.017); t.position.set(0, -i * 0.04, -0.12 - i * 0.16); tail.add(t); }
  g.add(tail);
  const cha = m(0x9a5a2a); cha.scale.set(0.14, 0.07, 0.18); cha.position.set(0, 0.26, 0.72); g.add(cha);
  let hat = null;
  if (v === 1) { hat = mesh(h, h.cyl, lam(K, 0xf2efe4), 0, 0.74, 0.3); hat.scale.set(0.26, 0.16, 0.26); g.add(hat); }
  if (v === 2) {
    const sc = mesh(h, h.cyl, lam(K, 0xc23b3b), 0, 0.36, 0.1); sc.scale.set(0.34, 0.1, 0.34); g.add(sc);
    const sc2 = mesh(h, h.box, lam(K, 0xc23b3b), 0.14, 0.2, 0.3); sc2.scale.set(0.08, 0.2, 0.03); g.add(sc2);
  }
  g.userData = { body, head, eyes, tail, cha, hat };
  return g;
}