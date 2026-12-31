// hinh_m34.js — the visual layer of mission ch7m34 "Thi sa hình" (VIEC step 2).
// A real bump stretch (concrete cows, dirt mounds, potholes, gravel, ruts) and a
// yard that looks like a real test centre: hoarding fence, flag strings, trees,
// houses, grandstand, queue, examiner sheet, wooden plank bridge. tro_sahinh.js
// imports this statically. Nothing here touches the rules, speed, points or dialog.
// All lengths in metres, yard-local: x east, z south.

// ---- the bump stretch: lane at z=24, x from -12 to 6 ----
const BX0 = -12, BX1 = 6, BZ = 24;
const PAD_Y = 0.035;   // pad slab sits just above the tarmac top (0.03) so its relief reads
const COW_X = []; for (let x = -10.5; x <= 4.6; x += 1.5) COW_X.push(x);   // 11 cows, 1.5 m apart
const MOUNDS = [[-8.6, 24.6, 0.055], [-3.2, 23.4, 0.07], [0.6, 24.6, 0.05], [3.9, 23.5, 0.065]];
const HOLES = [[-6.2, 24.3, 0.5], [1.9, 23.65, 0.44]];

const c01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t);
// smooth bell: 1 at d=0, 0 at d>=r, cosine falloff
const bell = (d, r) => { const t = Math.abs(d) / r; return t >= 1 ? 0 : Math.cos(t * Math.PI * 0.5); };

// surface height of the bump pad at yard-local (x, z); 0 outside the pad
function S(x, z) {
  if (x < BX0 - 1.2 || x > BX1 + 1.2) return 0;
  const w = Math.min(
    c01((x - (BX0 - 0.6)) / 0.9) * c01(((BX1 + 0.6) - x) / 0.9),   // ramp up/down at both ends
    c01((1.5 - Math.abs(z - BZ)) / 0.4));                          // fade at the side edges
  if (w <= 0) return 0;
  let y = 0.07;                                                     // the pad itself, a lip over the tarmac
  for (const cx of COW_X) y += 0.10 * bell(x - cx, 0.62);           // concrete cows ~13 cm above the road
  for (const [mx, mz, mr] of MOUNDS) y += mr * bell(Math.hypot(x - mx, (z - mz) * 1.7), 0.8);
  for (const [hx, hz, hr] of HOLES) y -= 0.038 * bell(Math.hypot(x - hx, (z - hz) * 1.5), hr + 0.22);
  y += 0.006 * Math.sin(x * 3.1) * Math.sin(z * 2.3 + 1);           // small ripples
  return y * w;
}

// ---- canvas helpers ----
function tex(THREE, w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);

// worn asphalt for the whole yard slab: grain, patches, cracks, old paint flecks
function asphalt(THREE) {
  const t = tex(THREE, 512, 512, (g, w, h) => {
    g.fillStyle = '#565b61'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {                       // grain
      const v = rnd(-26, 26) | 0;
      g.fillStyle = 'rgba(' + (86 + v) + ',' + (91 + v) + ',' + (97 + v) + ',0.5)';
      g.fillRect(Math.random() * w, Math.random() * h, rnd(1, 2.4), rnd(1, 2.4));
    }
    for (let i = 0; i < 14; i++) {                         // dark oil patches
      g.fillStyle = 'rgba(30,32,36,' + rnd(0.08, 0.2) + ')';
      g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, rnd(14, 52), rnd(10, 34), Math.random() * 3, 0, 7); g.fill();
    }
    for (let i = 0; i < 9; i++) {                          // cracks
      g.strokeStyle = 'rgba(38,40,44,0.55)'; g.lineWidth = rnd(0.7, 1.6);
      let x = Math.random() * w, y = Math.random() * h;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 7; k++) { x += rnd(-34, 34); y += rnd(-34, 34); g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 26; i++) {                         // faded white paint flecks
      g.fillStyle = 'rgba(220,220,210,' + rnd(0.05, 0.14) + ')';
      g.fillRect(Math.random() * w, Math.random() * h, rnd(3, 14), rnd(2, 5));
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 4);
  return t;
}

// the bump pad surface: gravel, wheel ruts, painted cows, cracks, worn edge lines
function bumpTex(THREE) {
  return tex(THREE, 1024, 256, (g, w, h) => {
    const X = (x) => (x - (BX0 - 0.6)) / (BX1 - BX0 + 1.2) * w;      // yard-local x -> px
    const Z = (z) => (z - (BZ - 1.5)) / 3 * h;                      // yard-local z -> px
    g.fillStyle = '#8d897d'; g.fillRect(0, 0, w, h);                 // pale poured concrete
    for (let i = 0; i < 9000; i++) {                                 // gravel grain
      const v = rnd(-30, 34) | 0;
      g.fillStyle = 'rgba(' + (141 + v) + ',' + (137 + v) + ',' + (125 + v) + ',0.55)';
      g.fillRect(Math.random() * w, Math.random() * h, rnd(1, 3), rnd(1, 3));
    }
    for (let i = 0; i < 10; i++) {                                   // dirt blobs / stains
      g.fillStyle = 'rgba(58,50,38,' + rnd(0.12, 0.3) + ')';
      g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, rnd(18, 60), rnd(8, 26), Math.random() * 3, 0, 7); g.fill();
    }
    for (const rz of [23.65, 24.35]) {                               // wheel ruts, polished dark
      g.fillStyle = 'rgba(40,36,30,0.4)'; g.fillRect(0, Z(rz - 0.16), w, Z(rz + 0.16) - Z(rz - 0.16));
      g.fillStyle = 'rgba(196,190,174,0.25)'; g.fillRect(0, Z(rz - 0.05), w, Z(rz + 0.05) - Z(rz - 0.05));
    }
    COW_X.forEach((cx, i) => {                                       // the concrete cows
      const x0 = X(cx - 0.62), x1 = X(cx + 0.62);
      const gr = g.createLinearGradient(x0, 0, x1, 0);
      gr.addColorStop(0, 'rgba(206,201,189,0)'); gr.addColorStop(0.5, 'rgba(216,211,198,0.9)'); gr.addColorStop(1, 'rgba(206,201,189,0)');
      g.fillStyle = gr; g.fillRect(x0, Z(22.9), x1 - x0, Z(25.1) - Z(22.9));
      g.save();                                                      // worn yellow hazard stripes
      g.beginPath(); g.rect(x0, Z(23.2), x1 - x0, Z(24.8) - Z(23.2)); g.clip();
      g.strokeStyle = i % 2 ? 'rgba(214,178,60,0.5)' : 'rgba(43,46,51,0.45)'; g.lineWidth = 7;
      for (let s = x0 - 40; s < x1 + 40; s += 22) { g.beginPath(); g.moveTo(s, Z(24.9)); g.lineTo(s + 30, Z(23.1)); g.stroke(); }
      g.restore();
      g.fillStyle = 'rgba(30,28,24,0.35)';                           // rubber polish where wheels climb
      g.beginPath(); g.ellipse(X(cx), Z(24), 26, 30, 0, 0, 7); g.fill();
    });
    for (let i = 0; i < COW_X.length - 1; i++) {                     // shadowed valleys between cows
      const a = X(COW_X[i] + 0.55), b = X(COW_X[i + 1] - 0.55);
      g.fillStyle = 'rgba(38,34,28,0.26)'; g.fillRect(a, Z(22.9), b - a, Z(25.1) - Z(22.9));
    }
    for (const cx of COW_X) {                                        // worn bright crest line
      g.fillStyle = 'rgba(242,240,230,0.4)'; g.fillRect(X(cx) - 5, Z(23.1), 10, Z(24.9) - Z(23.1));
    }
    for (const [hx, hz] of HOLES) {                                  // potholes: dark bowl + wet rim
      const gr = g.createRadialGradient(X(hx), Z(hz), 2, X(hx), Z(hz), 34);
      gr.addColorStop(0, 'rgba(24,21,16,0.9)'); gr.addColorStop(0.7, 'rgba(44,38,28,0.55)'); gr.addColorStop(1, 'rgba(44,38,28,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(X(hx), Z(hz), 36, 26, 0.3, 0, 7); g.fill();
    }
    for (let i = 0; i < 16; i++) {                                   // cracks across the pad
      g.strokeStyle = 'rgba(35,32,26,0.5)'; g.lineWidth = rnd(0.8, 1.8);
      let x = Math.random() * w, y = Math.random() * h;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += rnd(-40, 40); y += rnd(-16, 16); g.lineTo(x, y); }
      g.stroke();
    }
    for (const ez of [22.78, 25.22]) {                               // worn white edge lines
      g.fillStyle = 'rgba(238,238,230,0.75)';
      for (let s = 0; s < w; s += rnd(14, 40)) g.fillRect(s, Z(ez - 0.06), rnd(8, 26), Z(ez + 0.06) - Z(ez - 0.06));
    }
    g.fillStyle = 'rgba(40,36,30,0.5)';                              // dirty border where pad meets tarmac
    g.fillRect(0, 0, w, 7); g.fillRect(0, h - 7, w, 7);
  });
}

// rough wood for the bridge planks
function woodTex(THREE) {
  return tex(THREE, 512, 128, (g, w, h) => {
    g.fillStyle = '#96693c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {                                   // grain
      g.strokeStyle = 'rgba(' + (rnd(90, 130) | 0) + ',' + (rnd(60, 88) | 0) + ',' + (rnd(30, 50) | 0) + ',' + rnd(0.25, 0.6) + ')';
      g.lineWidth = rnd(0.8, 2.6);
      const y0 = Math.random() * h;
      g.beginPath(); g.moveTo(0, y0);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y0 + Math.sin(x * 0.02 + i) * rnd(1, 4));
      g.stroke();
    }
    for (let i = 0; i < 5; i++) {                                    // knots
      const x = Math.random() * w, y = Math.random() * h;
      g.fillStyle = 'rgba(70,45,22,0.75)';
      g.beginPath(); g.ellipse(x, y, rnd(4, 8), rnd(3, 5), 0, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(50,32,16,0.5)'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);   // worn edges
    g.fillStyle = 'rgba(40,40,44,0.8)';                              // nail heads
    for (const x of [10, w - 10]) for (const y of [h * 0.25, h * 0.75]) { g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
  });
}

// plain corrugated hoarding (no text: panels stretch to very different lengths,
// painted words would smear; the gate banner carries the writing instead)
function fenceTex(THREE) {
  return tex(THREE, 512, 128, (g, w, h) => {
    for (let x = 0; x < w; x += 8) {                                 // corrugation
      const v = 150 + Math.sin(x * 0.78) * 26;
      g.fillStyle = 'rgb(' + (v | 0) + ',' + ((v * 0.98) | 0) + ',' + ((v * 0.92) | 0) + ')';
      g.fillRect(x, 0, 8, h);
    }
    g.fillStyle = 'rgba(120,70,40,0.28)';                            // rust streaks
    for (let i = 0; i < 14; i++) g.fillRect(Math.random() * w, 0, rnd(3, 9), rnd(20, h));
    g.fillStyle = 'rgba(60,60,55,0.25)';                             // dirt near the bottom
    for (let i = 0; i < 8; i++) g.fillRect(Math.random() * w, h - rnd(10, 40), rnd(20, 70), rnd(10, 40));
    g.fillStyle = 'rgba(40,40,40,0.35)'; g.fillRect(0, h - 8, w, 8);
  });
}

// the examiner's marking sheet: checkbox grid
function sheetTex(THREE) {
  return tex(THREE, 256, 192, (g, w, h) => {
    g.fillStyle = '#f2efe4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#22252a'; g.font = '800 19px "Be Vietnam Pro",system-ui,sans-serif';
    g.textAlign = 'center'; g.fillText('PHIẾU CHẤM', w / 2, 24);
    g.font = '600 12px system-ui,sans-serif'; g.textAlign = 'left';
    for (let r = 0; r < 6; r++) {
      const y = 44 + r * 24;
      g.strokeStyle = '#8a8f96'; g.lineWidth = 1; g.strokeRect(16, y, 14, 14);
      if (r % 3 !== 2) {                                             // some boxes ticked
        g.strokeStyle = '#1d4fa8'; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(18, y + 7); g.lineTo(22, y + 12); g.lineTo(28, y + 2); g.stroke();
      }
      g.fillStyle = '#5a5f66';
      for (let c = 0; c < 5; c++) g.fillRect(40 + c * 42, y + 6, rnd(16, 34), 3);   // handwriting squiggles
    }
    g.strokeStyle = '#b3261e'; g.lineWidth = 3;                      // red stamp
    g.beginPath(); g.arc(w - 44, h - 36, 24, 0, 7); g.stroke();
    g.fillStyle = '#b3261e'; g.font = '800 13px system-ui,sans-serif'; g.textAlign = 'center';
    g.fillText('CHẤM', w - 44, h - 32);
  });
}

// ---- instancing helper ----
function inst(THREE, geo, mat, n, fill) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.frustumCulled = false;
  const d = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
    fill(d, i); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
  }
  m.instanceMatrix.needsUpdate = true;
  return m;
}

function decorate(st, K, root, THREE, P, YARD, snd, texs) {
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const at = (m, x, y, z, ry) => { m.position.set(x, y, z); if (ry) m.rotation.y = ry; root.add(m); return m; };
  const d = st.h34 = { THREE, t: 0, lift: 0, pitch: 0, bobT: 0, ci2: -1, inHole: false, snd, yard: YARD, dust: [], crowd: [], texs: texs || [], blink: null };

  // the yellow guide ribbon rides over the pad instead of through it
  if (st.guide) {
    const pos = st.guide.geometry.getAttribute('position');
    for (let i = 0; i < P.length; i++) {
      if (P[i].part !== 3) continue;
      const y = S(P[i].x, P[i].z) + 0.045;
      pos.setY(i * 2, y); pos.setY(i * 2 + 1, y);
    }
    pos.needsUpdate = true;
  }

  // ---- the bump pad: a displaced strip that rises out of the tarmac ----
  const bw = BX1 - BX0 + 1.2, seg = 128;
  const pg = new THREE.PlaneGeometry(bw, 3, seg, 14);
  pg.rotateX(-Math.PI / 2);
  {
    const pos = pg.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const s = S(pos.getX(i) - 3, pos.getZ(i) + 24);
      pos.setY(i, s + PAD_Y);                                   // sit just above the tarmac top
      const k = 0.42 + 0.7 * Math.min(1, s / 0.15);             // AO: ruts dark, crest pale
      col[i * 3] = k; col[i * 3 + 1] = k; col[i * 3 + 2] = k;
    }
    pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    pg.computeVertexNormals();
  }
  const bt = bumpTex(THREE); texs.push(bt);
  at(new THREE.Mesh(pg, new THREE.MeshLambertMaterial({ map: bt, vertexColors: true })), -3, 0, 24);

  // water standing in the two potholes
  const wg = new THREE.CircleGeometry(1, 14); wg.rotateX(-Math.PI / 2);
  const water = inst(THREE, wg, new THREE.MeshBasicMaterial({ color: 0x39484f, transparent: true, opacity: 0.72 }), 2, (o, i) => {
    o.position.set(HOLES[i][0], S(HOLES[i][0], HOLES[i][1]) + PAD_Y + 0.014, HOLES[i][1]);
    o.scale.set(i ? 0.26 : 0.3, 1, i ? 0.2 : 0.24);
  });
  root.add(water);

  // loose gravel along the pad edges and around the holes
  const peb = inst(THREE, new THREE.DodecahedronGeometry(0.05, 0), lam(0x7d7668), 16, (o, i) => {
    const a = Math.random() * Math.PI * 2;
    const x = i < 10 ? rnd(BX0 - 0.4, BX1 + 0.4) : HOLES[i % 2][0] + Math.cos(a) * 0.6;
    const z = i < 10 ? (i % 2 ? 25.35 : 22.65) : HOLES[i % 2][1] + Math.sin(a) * 0.5;
    o.position.set(x, S(x, z) + PAD_Y + 0.02, z);
    o.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    o.scale.setScalar(rnd(0.6, 1.5));
  });
  root.add(peb);

  // ---- part 5: mud pool + a real wooden plank bridge ----
  const mud = new THREE.Mesh(new THREE.CircleGeometry(1, 22), lam(0x241a10));
  mud.rotation.x = -Math.PI / 2; mud.scale.set(5.2, 1.05, 1); at(mud, 16, 0.042, 24);
  root.add(inst(THREE, (() => { const g = new THREE.CircleGeometry(1, 12); g.rotateX(-Math.PI / 2); return g; })(),
    lam(0x1a120a), 3, (o, i) => { o.position.set(16 + [-2.6, 0.6, 2.6][i], 0.046, 24 + [0.25, -0.3, 0.2][i]); o.scale.set([0.9, 1.1, 0.8][i], [0.4, 0.5, 0.36][i], 1); }));
  // wet sheen puddles on the mud
  root.add(inst(THREE, (() => { const g = new THREE.CircleGeometry(1, 10); g.rotateX(-Math.PI / 2); return g; })(),
    new THREE.MeshBasicMaterial({ color: 0x2c3a40, transparent: true, opacity: 0.55 }), 3, (o, i) => {
      o.position.set(16 + [-1.6, 1.2, 3.4][i], 0.05, 24 + [0.4, -0.35, 0.1][i]); o.scale.set(0.5, 1, 0.22);
    }));
  // reed tufts around the pool
  root.add(inst(THREE, new THREE.ConeGeometry(0.05, 0.55, 4), lam(0x5f7038), 18, (o, i) => {
    const a = (i / 18) * Math.PI * 2;
    const x = 16 + Math.cos(a) * rnd(4.3, 5.3), z = 24 + Math.sin(a) * rnd(1.0, 1.35);
    o.position.set(x, 0.27, z); o.rotation.set(rnd(-0.2, 0.2), 0, rnd(-0.25, 0.25)); o.scale.setScalar(rnd(0.7, 1.4));
  }));

  st.plank = new THREE.Group();                                   // deck sags a little under the bike
  const wt = woodTex(THREE); texs.push(wt);
  const plankMat = new THREE.MeshLambertMaterial({ map: wt });
  const planks = inst(THREE, new THREE.BoxGeometry(0.42, 0.06, 1.0), plankMat, 19, (o, i) => {
    o.position.set(-4.32 + i * 0.48, 0.1 + rnd(-0.012, 0.012), rnd(-0.02, 0.02));
    o.rotation.set(rnd(-0.02, 0.02), rnd(-0.035, 0.035), rnd(-0.015, 0.015));
  });
  { const col = new THREE.Color();                                    // weathered boards vary
    for (let i = 0; i < 19; i++) planks.setColorAt(i, col.setScalar(rnd(0.78, 1.12)));
    if (planks.instanceColor) planks.instanceColor.needsUpdate = true;
  }
  st.plank.add(planks);
  const strMat = lam(0x7c5530);
  for (const gz of [-0.36, 0.36]) { const s = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.09, 0.1), strMat); s.position.set(0, 0.045, gz); st.plank.add(s); }
  st.plank.add(inst(THREE, new THREE.BoxGeometry(0.12, 0.07, 1.1), strMat, 6, (o, i) => { o.position.set(-3.8 + i * 1.52, 0.035, 0); }));
  st.plank.position.set(16, 0, 24); root.add(st.plank);
  // rails: posts + sagging rope, outside the sagging deck group
  const postMat = lam(0x6e4a28);
  root.add(inst(THREE, new THREE.BoxGeometry(0.09, 0.95, 0.09), postMat, 8, (o, i) => {
    o.position.set(11.8 + (i % 4) * 2.8, 0.47, 24 + (i < 4 ? -0.55 : 0.55));
  }));
  const ropeMat = lam(0xbfa06a);
  const ropeSeg = (ax, az, bx, bz, y) => {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    return { x: (ax + bx) / 2, y, z: (az + bz) / 2, ry: Math.atan2(dx, dz) - Math.PI / 2, L };
  };
  const segs = [];
  for (const side of [-0.55, 0.55]) {
    let px = 11.8;
    for (const nx of [14.6, 17.4, 20.2]) { segs.push(ropeSeg(px, 24 + side, nx, 24 + side, 0)); px = nx; }
  }
  root.add(inst(THREE, new THREE.BoxGeometry(1, 0.035, 0.035), ropeMat, segs.length, (o, i) => {
    const s = segs[i];
    o.position.set(s.x, 0.82 - (i % 3 === 1 ? 0.09 : 0.02), s.z);   // slight sag in the middle span
    o.rotation.y = s.ry; o.scale.x = s.L;
  }));

  yardDecor(st, K, root, THREE, YARD, d);
}

// small sign board (same look as tro_sahinh's board(), kept here to avoid a cycle)
function board34(THREE, text, w, h, bg) {
  const t = tex(THREE, 512, Math.round(512 * h / w), (g, cw, ch) => {
    g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(12, 12, cw - 24, ch - 24);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let px = ch * 0.5;
    do { g.font = '800 ' + px + 'px "Be Vietnam Pro",system-ui,sans-serif'; px -= 4; } while (g.measureText(text).width > cw - 60 && px > 12);
    g.fillText(text, cw / 2, ch / 2 + 4);
  });
  return t;
}

function yardDecor(st, K, root, THREE, YARD, d) {
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const at = (m, x, y, z, ry) => { m.position.set(x, y, z); if (ry) m.rotation.y = ry; root.add(m); return m; };
  const shadows = [];                                          // {x, z, r} yard-local, one instanced mesh at the end

  // 1) hoarding fence all round, gate gap at the start (west side, z -15.5..-8.5)
  const ft = fenceTex(THREE); d.texs.push(ft);
  const panels = [
    { x: 0, z: -28, L: 46, ry: 0 }, { x: 0, z: 28, L: 46, ry: 0 },
    { x: 23, z: 0, L: 56, ry: Math.PI / 2 },
    { x: -23, z: -21.75, L: 12.5, ry: Math.PI / 2 }, { x: -23, z: 9.75, L: 36.5, ry: Math.PI / 2 },
  ];
  root.add(inst(THREE, new THREE.BoxGeometry(1, 1.9, 0.08), new THREE.MeshLambertMaterial({ map: ft }), panels.length, (o, i) => {
    const p = panels[i]; o.position.set(p.x, 0.95, p.z); o.rotation.y = p.ry; o.scale.x = p.L;
  }));

  // 2) trees + houses beyond the fence close the horizon in every direction
  const treePos = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + rnd(-0.25, 0.25), r = rnd(40, 58);
    let x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (x < -36 && Math.abs(z) < 26) x -= 14;                  // keep the shop side clear
    treePos.push([x, z, rnd(0.8, 1.35)]);
  }
  root.add(inst(THREE, new THREE.CylinderGeometry(0.16, 0.24, 2.4, 6), lam(0x6b4a2f), 12, (o, i) => {
    o.position.set(treePos[i][0], 1.2, treePos[i][1]); o.scale.setScalar(treePos[i][2]);
  }));
  const crowns = inst(THREE, new THREE.ConeGeometry(1.5, 3.4, 7), lam(0x3f6b35), 12, (o, i) => {
    o.position.set(treePos[i][0], 2.4 + 1.7 * treePos[i][2], treePos[i][1]); o.scale.setScalar(treePos[i][2]);
  });
  { const col = new THREE.Color();
    for (let i = 0; i < 12; i++) crowns.setColorAt(i, col.setHSL(0.28 + rnd(-0.03, 0.03), rnd(0.35, 0.5), rnd(0.28, 0.4)));
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true; }
  root.add(crowns);
  const housePos = [];
  for (let i = 0; i < 6; i++) {
    const a = rnd(0, Math.PI * 2), r = rnd(46, 62);
    let x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (x < -38 && Math.abs(z) < 28) { x -= 16; }
    housePos.push([x, z, Math.atan2(-x, -z)]);
  }
  const walls = inst(THREE, new THREE.BoxGeometry(6, 3.2, 4.5), lam(0xffffff), 6, (o, i) => {
    o.position.set(housePos[i][0], 1.6, housePos[i][1]); o.rotation.y = housePos[i][2];
  });
  { const col = new THREE.Color();
    const pal = [0xd9c9a8, 0xc9b8a0, 0xb8c4cc, 0xd6b8a0, 0xc2ccb8, 0xcac2d2];
    for (let i = 0; i < 6; i++) walls.setColorAt(i, col.setHex(pal[i]));
    if (walls.instanceColor) walls.instanceColor.needsUpdate = true; }
  root.add(walls);
  root.add(inst(THREE, new THREE.ConeGeometry(4.5, 2.0, 4), lam(0x8a4a3a), 6, (o, i) => {
    o.position.set(housePos[i][0], 4.2, housePos[i][1]); o.rotation.y = housePos[i][2] + Math.PI / 4;
  }));

  // 3) two flag strings crossed over the yard, anchored on tall corner poles
  const anchors = [[-22.5, -27.5], [22.5, 27.5], [-22.5, 27.5], [22.5, -27.5]];
  root.add(inst(THREE, new THREE.BoxGeometry(0.12, 4.8, 0.12), lam(0x8d9299), 4, (o, i) => {
    o.position.set(anchors[i][0], 2.4, anchors[i][1]);
  }));
  for (const [x, z] of anchors) shadows.push({ x, z, r: 0.3 });
  const ropeY = (t) => 4.6 - 5.2 * t * (1 - t);                // parabolic sag, 4.6 at the ends, 3.3 mid
  const flagMat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const flagGeo = new THREE.PlaneGeometry(0.26, 0.2);
  const flagCols = [0xd43a3a, 0xf2c14e, 0x3a7bd5, 0x4a9a4a, 0xf07d2e];
  for (let s = 0; s < 2; s++) {
    const [ax, az] = anchors[s * 2], [bx, bz] = anchors[s * 2 + 1];
    const dir = new THREE.Vector3(bx - ax, ropeY(1) - ropeY(0), bz - az);
    // rope: 4 thin segments following the sag
    const segs = [];
    for (let i = 0; i < 4; i++) {
      const t0 = i / 4, t1 = (i + 1) / 4;
      const p0 = new THREE.Vector3(ax + (bx - ax) * t0, ropeY(t0), az + (bz - az) * t0);
      const p1 = new THREE.Vector3(ax + (bx - ax) * t1, ropeY(t1), az + (bz - az) * t1);
      segs.push([p0, p1]);
    }
    root.add(inst(THREE, new THREE.BoxGeometry(1, 0.03, 0.03), lam(0x5a5f66), 4, (o, i) => {
      const [p0, p1] = segs[i];
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      o.position.copy(mid);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), p1.clone().sub(p0).normalize());
      o.scale.x = p0.distanceTo(p1);
    }));
    const flags = inst(THREE, flagGeo, flagMat, 22, (o, i) => {
      const t = (i + 0.5) / 22;
      o.position.set(ax + (bx - ax) * t, ropeY(t) - 0.13, az + (bz - az) * t);
      o.rotation.set(0, Math.atan2(bx - ax, bz - az) + rnd(-0.5, 0.5), rnd(-0.15, 0.15));
    });
    { const col = new THREE.Color();
      for (let i = 0; i < 22; i++) flags.setColorAt(i, col.setHex(flagCols[i % 5]));
      if (flags.instanceColor) flags.instanceColor.needsUpdate = true; }
    root.add(flags);
    void dir;
  }

  // 4) grandstand south of the bumps: tiers, bench, roof, rail, three spectators
  const standMat = lam(0x9aa0a6);
  root.add(inst(THREE, new THREE.BoxGeometry(10, 0.36, 0.85), standMat, 3, (o, i) => {
    o.position.set(-3, 0.18 + i * 0.36, 26.25 + i * 0.78);
  }));
  root.add(inst(THREE, new THREE.BoxGeometry(9.4, 0.05, 0.3), lam(0x8d6b42), 3, (o, i) => {
    o.position.set(-3, 0.38 + i * 0.36, 26.5 + i * 0.78);
  }));
  const roof = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.1, 3.0), lam(0xb3261e));
  roof.position.set(-3, 2.72, 27.0); roof.rotation.x = -0.06; root.add(roof);
  root.add(inst(THREE, new THREE.BoxGeometry(0.1, 2.7, 0.1), lam(0x6f747a), 4, (o, i) => {
    o.position.set(i % 2 ? 1.7 : -7.7, 1.35, i < 2 ? 25.95 : 27.9);
  }));
  root.add(inst(THREE, new THREE.BoxGeometry(0.05, 1.0, 0.05), lam(0x6f747a), 5, (o, i) => {
    o.position.set(-7.6 + i * 2.3, 0.5, 25.85);
  }));
  const rail = new THREE.Mesh(new THREE.BoxGeometry(10, 0.05, 0.05), lam(0x8d9299));
  rail.position.set(-3, 1.0, 25.85); root.add(rail);
  const kb = board34(THREE, 'KHÁN GIẢ', 2.4, 0.5, '#1d5fa8'); d.texs.push(kb);
  const kbm = at(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), new THREE.MeshBasicMaterial({ map: kb })), -3, 2.42, 25.83, Math.PI);
  void kbm;
  const who = [[-5.5, 0.36, 26.3, 0x3a7bd5], [-1.0, 0.72, 27.05, 0xd9534f], [0.8, 1.08, 27.6, 0x6b8f5a]];
  for (const [x, ty, z, shirt] of who) {
    const g = K.realPerson && K.realPerson(shirt, 'Khán giả');
    if (!g) continue;
    K.addProp(g, YARD.x + x, YARD.z + z);
    g.position.y = ty; g.rotation.y = Math.PI + rnd(-0.3, 0.3);
    g.userData.base = ty; g.userData.ph = rnd(0, 6);
    d.crowd.push(g);
  }

  // 5) queue rope by the start + two more waiting examinees (three already stand there)
  const qPosts = [[-21.5, -17.6], [-19.8, -18.4], [-18.1, -19.2], [-16.4, -20.0]];
  root.add(inst(THREE, new THREE.BoxGeometry(0.07, 0.95, 0.07), lam(0x8d9299), 4, (o, i) => {
    o.position.set(qPosts[i][0], 0.475, qPosts[i][1]);
  }));
  const qsegs = [];
  for (let i = 0; i < 3; i++) {
    const [ax, az] = qPosts[i], [bx, bz] = qPosts[i + 1];
    qsegs.push({ x: (ax + bx) / 2, z: (az + bz) / 2, ry: Math.atan2(bx - ax, bz - az) - Math.PI / 2, L: Math.hypot(bx - ax, bz - az) });
  }
  root.add(inst(THREE, new THREE.BoxGeometry(1, 0.03, 0.03), lam(0xb3261e), 3, (o, i) => {
    const s = qsegs[i]; o.position.set(s.x, 0.82, s.z); o.rotation.y = s.ry; o.scale.x = s.L;
  }));
  const more = [[-21.0, -22.3, 0x2fa866, 'Anh shipper', 0.3], [-19.6, -22.9, 0x9a6bb0, 'Chị thí sinh', 0.2]];
  for (const [x, z, shirt, name, yaw] of more) {
    const g = K.realPerson && K.realPerson(shirt, name);
    if (!g) continue;
    K.addProp(g, YARD.x + x, YARD.z + z); g.rotation.y = yaw;
    shadows.push({ x, z, r: 0.42 });
  }

  // 6) examiner's desk: marking sheet, chair, a second loudspeaker with a blinking light
  const sht = sheetTex(THREE); d.texs.push(sht);
  const sheet = at(new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.38), new THREE.MeshBasicMaterial({ map: sht })), -15.25, 0.775, -8.45);
  sheet.rotation.x = -Math.PI / 2; sheet.rotation.z = 0.35;
  at(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), lam(0x7c5530)), -15, 0.44, -7.1);
  at(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), lam(0x6f747a)), -15, 0.21, -7.1);
  at(new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.6, 0.07), lam(0x8d9299)), -12.6, 1.3, 26.2);
  const horn2 = new THREE.Group();
  const hc = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.07, 0.42, 10), lam(0xdadde2));
  hc.rotation.z = Math.PI / 2; horn2.add(hc);
  horn2.position.set(-12.6, 2.55, 26.2); horn2.rotation.y = Math.atan2(9.6, -2.2) + Math.PI;  // aims at the bumps
  root.add(horn2);
  d.blink = at(new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3b30 })), -12.6, 2.78, 26.2);
  shadows.push({ x: -12.6, z: 26.2, r: 0.25 }, { x: -13.8, z: -8, r: 0.25 });

  // 7) finish gate over the checkered strip
  root.add(inst(THREE, new THREE.BoxGeometry(0.14, 3.0, 0.14), lam(0x8d9299), 2, (o, i) => {
    o.position.set(20.7, 1.5, i ? 25.6 : 22.4);
  }));
  const fb = board34(THREE, 'MINH ĐỖ — XUẤT SẮC!', 3.6, 0.72, '#1d7a3a'); d.texs.push(fb);
  at(new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.72), new THREE.MeshBasicMaterial({ map: fb })), 20.65, 2.7, 24, -Math.PI / 2);

  // 8) soft blob shadows under the people and posts (one instanced mesh)
  for (const [x, z] of [[-15, -7.6], [-20.5, -20], [-19.3, -20.8], [-18.2, -21.4],
    [-13, -20], [20, -7], [13, 17.4], [-13.5, 21.2], [20.7, 22.4], [20.7, 25.6],
    [-7.7, 25.95], [1.7, 25.95], [-7.7, 27.9], [1.7, 27.9], [-21.5, -17.6], [-19.8, -18.4], [-18.1, -19.2], [-16.4, -20.0]])
    shadows.push({ x, z, r: 0.42 });
  const sg = new THREE.CircleGeometry(1, 12); sg.rotateX(-Math.PI / 2);
  root.add(inst(THREE, sg, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false }), shadows.length, (o, i) => {
    o.position.set(shadows[i].x, 0.055, shadows[i].z); o.scale.set(shadows[i].r, 1, shadows[i].r * 0.8);
  }));
}
// ---- per-frame life: dust, blink, crowd ------------------------------------

function puff(d, K, x, y, z, n) {
  // small dust burst; positions are yard-local in, world space on screen
  const THREE = d.THREE, sc = K.ctx && K.ctx.scene;
  if (!THREE || !sc) return;
  if (!d.dg) {
    d.dg = new THREE.SphereGeometry(0.05, 6, 5);
    d.dm = new THREE.MeshBasicMaterial({ color: 0x9a8a6d, transparent: true, opacity: 0.85, depthWrite: false });
  }
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(d.dg, d.dm.clone());
    m.position.set(d.yard.x + x + rnd(-0.12, 0.12), y + rnd(0.02, 0.12), d.yard.z + z + rnd(-0.12, 0.12));
    m.userData.v = { x: rnd(-0.5, 0.5), y: rnd(0.7, 1.6), z: rnd(-0.5, 0.5) };
    m.userData.t = m.userData.t0 = rnd(0.35, 0.6);
    sc.add(m); d.dust.push(m);
  }
}

function ambient(st, K, h) {
  const d = st.h34; if (!d) return;
  d.t += h;
  const sc = K.ctx && K.ctx.scene;
  for (let i = d.dust.length - 1; i >= 0; i--) {
    const m = d.dust[i], u = m.userData;
    u.t -= h;
    if (u.t <= 0 || (sc && m.position.y < 0.02)) {
      if (sc) sc.remove(m);
      m.material.dispose();
      d.dust.splice(i, 1); continue;
    }
    u.v.y -= 2.2 * h;                       // dust hangs in the air, it does not fall like stone
    m.position.x += u.v.x * h; m.position.y += u.v.y * h; m.position.z += u.v.z * h;
    m.scale.setScalar(0.7 + 1.7 * (1 - u.t / u.t0));
    m.material.opacity = 0.85 * (u.t / u.t0);
  }
  if (d.blink) d.blink.visible = Math.sin(d.t * 6.5) > 0.15;
  // the grandstand hops a little when Minh rides past below
  const px = K.px() - d.yard.x, pz = K.pz() - d.yard.z;
  const near = Math.hypot(px + 3, pz - 26) < 18;
  for (const g of d.crowd) {
    const base = g.userData.base, tgt = base + (near ? Math.abs(Math.sin(d.t * 7 + g.userData.ph)) * 0.06 : 0);
    g.position.y += (tgt - g.position.y) * Math.min(1, h * 8);
  }
}

// display-only bump feel: the vehicle and player updates overwrite all of these
// on the next substep, so nothing leaks past part 3 (VIEC: only show height here)
function bumpTick(st, K, h, onBumps, x, z) {
  const d = st.h34; if (!d) return;
  const pl = K.ctx && K.ctx.player;
  const v = pl && pl.state && pl.state.vehicle;
  if (!onBumps || !v || !v.group) { d.lift = 0; d.pitch = 0; d.ci2 = -1; d.inHole = false; return; }
  const hd = v.state.heading, fx = Math.sin(hd), fz = Math.cos(hd);
  const spd = Math.abs(K.speed());
  const hF = S(x + fx * 0.72, z + fz * 0.72);          // front wheel, then rear a moment later
  const hR = S(x - fx * 0.62, z - fz * 0.62);
  const k = Math.min(1, h * 16);
  d.lift += ((hF + hR) * 0.5 + PAD_Y - d.lift) * k;   // wheel bottoms meet the pad top, not its base
  d.pitch += ((hF - hR) / 1.34 - d.pitch) * k;
  const fast = Math.max(0, spd - 3.6);
  d.bobT += h * (13 + fast * 7);
  const bob = fast > 0.05 ? Math.sin(d.bobT) * Math.min(0.075, fast * 0.05) : 0;
  v.group.position.y += d.lift + Math.max(0, bob);
  const body = v.group.children && v.group.children[0];
  if (body && body.isObject3D) { body.rotation.x -= d.pitch; body.position.y += Math.max(0, bob) * 0.4; }
  if (pl.group) pl.group.position.y += d.lift + bob * 0.75;
  // thock + dust as each concrete cow passes under the wheels
  const inPad = x > BX0 - 0.8 && x < BX1 + 0.8 && Math.abs(z - BZ) < 1.7;
  if (inPad) {
    const ci = Math.max(0, Math.min(COW_X.length - 1, Math.round((x - COW_X[0]) / 1.5)));
    if (ci !== d.ci2) {
      if (d.ci2 >= 0) {
        d.snd(K, 118 + Math.random() * 46, 54, 0.09, 0.045 + Math.min(0.1, spd * 0.013), 'triangle');
        puff(d, K, x - fx * 0.62, 0.06 + hR, z - fz * 0.62, fast > 0.05 ? 6 : 3);
        if (spd > 4.2 && pl.camera) {
          const cam = pl.camera;
          cam.shakeT = cam.shakeDur = 0.13;
          cam.shakeAmp = Math.min(0.05, 0.014 + fast * 0.012);
          cam.shakeSeed = Math.random() * 100;
        }
      }
      d.ci2 = ci;
    }
  } else d.ci2 = -1;
  // potholes: a wet blup and a little spray when a wheel drops into water
  let inHole = false;
  for (const [hx, hz, hr] of HOLES) if (Math.hypot(x - hx, (z - hz) * 1.5) < hr) inHole = true;
  if (inHole && !d.inHole && spd > 2.2) {
    d.snd(K, 320, 90, 0.13, 0.03 + Math.min(0.05, spd * 0.006), 'sine');
    puff(d, K, x, 0.08, z, 4);
  }
  d.inHole = inHole;
}

function dispose(st, K) {
  const d = st.h34; if (!d) return;
  const sc = K.ctx && K.ctx.scene;
  for (const m of d.dust) { if (sc) sc.remove(m); m.material.dispose(); }
  d.dust.length = 0;
  if (d.dg) d.dg.dispose();
  if (d.dm) d.dm.dispose();
  for (const t of d.texs) t.dispose();
  st.h34 = null;
}

// ---- exports ----------------------------------------------------------------
export const HINH34 = { S, asphalt, decorate, ambient, bumpTick, dispose };